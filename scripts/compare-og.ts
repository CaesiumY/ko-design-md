// Draws every link preview card as it was at a commit and as it is in the
// working tree, and puts the cards that changed side by side:
//
//   pnpm compare:og
//   pnpm compare:og --base HEAD~1
//
// Without --base it is where this branch left origin/main. The commit's cards
// are drawn in a temporary folder with the packages of its own lockfile, which
// pnpm may have to download; the working tree's with the packages installed here.
//
// Each changed card goes to .claude/cache/compare-og/, emptied once the two
// sides are compared: before, now, and where they differ. Nothing is written to
// public/og/.
//
// Exit 0 whether or not cards changed: whether a changed card looks right is for
// a person to say. Exit 1: no whole comparison was made. Exit 2: a bad call.
// Exit 130: stopped by a signal, whichever it was.

import { spawnSync } from "node:child_process"
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import {
  COMPARE_OG_USAGE,
  compareCards,
  parseCompareOgArgs,
} from "../src/lib/og-compare"
import { sideBySide, sizedPicture } from "./compare-preview-images"
import { comparedCommit, unpackCommit } from "./compared-commit"
import type { Cards, ChangedCard } from "../src/lib/og-compare"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const OUT = join(ROOT, ".claude/cache/compare-og")

function badCall(message: string): never {
  console.error(`Error: ${message}\n${COMPARE_OG_USAGE}`)
  process.exit(2)
}

function readCommit(): string {
  const args = parseCompareOgArgs(process.argv.slice(2))
  if ("error" in args) badCall(args.error)
  const found = comparedCommit(args.base)
  if ("error" in found) badCall(found.error)
  return found.commit
}

/** Runs `command` in `dir`; its warnings are shown, its output when it fails. */
function runIn(
  dir: string,
  command: string,
  args: Array<string>,
  { shell = false } = {}
): void {
  const r = spawnSync(command, args, {
    cwd: dir,
    shell,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    maxBuffer: 64 << 20,
  })
  if (r.status === 0) return
  const why = r.error?.message ?? r.stdout
  throw new Error(
    `\`${[command, ...args].join(" ")}\` failed in ${dir}:\n${why}`
  )
}

/** Draws the cards of the tree at `root` with the packages installed there. */
function drawCards(root: string, drawn: string, args: Array<string>): Cards {
  runIn(root, process.execPath, [
    "--import",
    "tsx",
    "scripts/build-og.ts",
    ...args,
  ])
  return new Map(
    readdirSync(drawn)
      .filter((file) => file.endsWith(".png"))
      .map((file) => [file, readFileSync(join(drawn, file))])
  )
}

/** The version installed under `dir`, whatever its lockfile says. */
function satoriIn(dir: string): string {
  const file = join(dir, "node_modules/satori/package.json")
  const { version } = JSON.parse(readFileSync(file, "utf8")) as {
    version: string
  }
  return version
}

async function savePicture(card: ChangedCard, commit: string): Promise<string> {
  const { png } = await sideBySide([
    { label: `before, ${commit}`, picture: await sizedPicture(card.before) },
    { label: "now", picture: await sizedPicture(card.after) },
    { label: "changed, in red", picture: await sizedPicture(card.marked) },
  ])
  const file = join(OUT, card.name)
  writeFileSync(file, png)
  return relative(ROOT, file)
}

async function main(): Promise<number> {
  const commit = readCommit()
  const short = commit.slice(0, 8)
  const temp = mkdtempSync(join(tmpdir(), "compare-og-"))
  const base = join(temp, "base")
  const now = join(temp, "now")
  // On exit rather than in a finally, so that a signal leaves nothing either. A
  // signal to this process alone is answered once both sides are drawn.
  process.on("exit", () => rmSync(temp, { recursive: true, force: true }))
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.on(signal, () => process.exit(130))
  }
  try {
    console.log(`Installing the packages of ${short} and drawing its cards…`)
    unpackCommit(ROOT, commit, base)
    // `pnpm` is `pnpm.cmd` on Windows, which only a shell resolves.
    runIn(base, "pnpm install --frozen-lockfile --ignore-scripts", [], {
      shell: true,
    })
    // No folder is named to the commit's script, which may not take one yet.
    const before = drawCards(base, join(base, "public/og"), [])
    const after = drawCards(ROOT, now, [now])
    console.log(
      `before: ${short}, satori ${satoriIn(base)}\nnow: the working tree, satori ${satoriIn(ROOT)}`
    )
    const found = await compareCards(before, after)
    console.log(
      `\n${found.same.length} the same, ${found.changed.length} changed`
    )
    rmSync(OUT, { recursive: true, force: true })
    if (found.changed.length > 0) mkdirSync(OUT, { recursive: true })
    for (const card of found.changed) {
      console.log(`  ${card.name}: ${await savePicture(card, short)}`)
    }
    for (const name of found.onlyBefore) console.log(`  ${name}: only before`)
    for (const name of found.onlyAfter) console.log(`  ${name}: only now`)
    return 0
  } catch (e) {
    console.error(
      `FAIL no whole comparison was made: ${e instanceof Error ? e.message : String(e)}`
    )
    return 1
  }
}

process.exitCode = await main()
