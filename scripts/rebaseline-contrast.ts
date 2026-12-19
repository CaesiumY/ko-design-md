// Rewrite the recorded contrast baseline from one CI run's artifact.
//
//   pnpm audit:contrast:rebaseline <run id>               asks, then downloads
//   pnpm audit:contrast:rebaseline <run id> --from <dir>  reads a folder
//                                                          already downloaded
//   … --base origin/<branch>   a branch stacked on another (default origin/main)
//
// First it refuses unless HEAD holds the base; why and the messages live in
// `src/lib/rebaseline-base.ts`, what the check cannot see in
// docs/preview-contrast-baseline.md (슬러그별 총계).
//
// Without `--from` it asks before running `gh run download <run id> -n
// contrast-report` into a new temporary folder, and refuses outside a terminal
// rather than download unasked. `--from` reads `contrast-findings.json` from a
// folder that command already filled. The artifact carries no run id, so
// whether that folder really is `<run id>`'s is not checked: the id given is
// what the record will name, and passing another run's folder writes that
// run's numbers under it.
//
// One run's findings rewrite every place the record holds them: the totals
// table in `src/lib/contrast-baseline.ts` and its copy in
// `docs/preview-contrast-baseline.md`, the two published-pair tables and the
// totals their prose states, the hold-reason table, the classified-run record
// (`src/lib/contrast-classified-run.json`, with the fingerprint of each
// palette the classification read), and the borderline section's
// "입력은 run" id. With the day the run was created (`gh run view`, in KST) it
// also writes the totals sentence, the three dated headings, and the run into
// the dated recount lists when the tolerance bands held the shape they state.
// The rewrite itself is `rebaseline` in `src/lib/contrast-rebaseline.ts`; this
// file only reads, downloads and writes. It then prints the ratchet rows that
// moved, the rows that differ from the base's record (a PR body's evidence),
// and the judgement prose it left for a person.
//
// Exit 2 for a bad invocation, a base origin does not have, a branch that does
// not hold its base, unreadable input, or an artifact this checkout cannot take
// (the reasons are printed and nothing is written); exit 1 when git cannot
// answer the base check (ls-remote, fetch or merge-base fails), or the download
// is declined (at the prompt, or for want of a terminal to ask in) or fails.

import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createInterface } from "node:readline/promises"
import { rebaseline } from "../src/lib/contrast-rebaseline"
import { measuredSlugs } from "../src/lib/contrast-report"
import {
  checkBaseMerged,
  parseRebaselineArgs,
} from "../src/lib/rebaseline-base"
import { defined } from "../src/lib/defined"
import { readPreviewSlugs } from "./audit-contrast-slugs"
import { ROOT, fail, readEntries, readFindings } from "./contrast-artifact-io"
import type { RecordFiles } from "../src/lib/contrast-rebaseline"
import type { BaseCheckIo } from "../src/lib/rebaseline-base"

const PATHS: Record<keyof RecordFiles, string> = {
  doc: "docs/preview-contrast-baseline.md",
  baseline: "src/lib/contrast-baseline.ts",
  classifiedRun: "src/lib/contrast-classified-run.json",
}

/** The base check's git, each answer read from the command's exit status. */
const GIT: BaseCheckIo = {
  fetch: (branch) =>
    spawnSync("git", ["fetch", "origin", `refs/heads/${branch}`], {
      stdio: "inherit",
    }).status === 0,
  lsRemote: (branch) => {
    const got = spawnSync(
      "git",
      ["ls-remote", "origin", `refs/heads/${branch}`],
      { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }
    )
    return got.status === 0 ? got.stdout : null
  },
  contains: (sha) => {
    const { status } = spawnSync(
      "git",
      ["merge-base", "--is-ancestor", sha, "HEAD"],
      { stdio: "inherit" }
    )
    return status === 0 ? true : status === 1 ? false : null
  },
}

/**
 * The day the run was created, in KST, as `YYYY-MM-DD`; null when `gh` cannot
 * say, which leaves the dated places for a person.
 */
function measuredOn(run: string): string | null {
  const got = spawnSync(
    "gh",
    ["run", "view", run, "--json", "createdAt", "--jq", ".createdAt"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
  )
  // Checked before stdout: without gh on PATH the status is null and stdout
  // is missing, whatever its type says.
  if (got.status !== 0) return null
  const at = Date.parse(got.stdout.trim())
  if (Number.isNaN(at)) return null
  return new Date(at + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

/** The base's constant file at the commit the base check asked origin for. */
function baseBaseline(sha: string): string | undefined {
  const got = spawnSync("git", ["show", `${sha}:${PATHS.baseline}`], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  })
  return got.status === 0 ? got.stdout.replace(/\r\n/g, "\n") : undefined
}

/** Ask, then download the run's artifact into a new folder. */
async function download(run: string): Promise<string> {
  const command = (dir: string): Array<string> => [
    "gh",
    "run",
    "download",
    run,
    "-n",
    "contrast-report",
    "-D",
    dir,
  ]
  if (!process.stdin.isTTY) {
    // No terminal to say yes in is a declined download, not a bad invocation.
    fail(
      `Error: downloading needs a yes from a terminal. Run it there, or download it yourself (${command("<folder>").join(" ")}) and pass --from <folder>.`,
      1
    )
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(
    `Download the contrast-report artifact of CI run ${run} into a new temporary folder?\n  ${command("<folder>").join(" ")}\n[y/N] `
  )
  rl.close()
  if (answer.trim().toLowerCase() !== "y") {
    fail("Not downloaded; nothing written.", 1)
  }
  const dir = mkdtempSync(join(tmpdir(), `contrast-report-${run}-`))
  const [program, ...programArgs] = command(dir)
  const got = spawnSync(defined(program, "the download program"), programArgs, {
    stdio: "inherit",
  })
  if (got.status !== 0) fail(`Error: ${command(dir).join(" ")} failed`, 1)
  return dir
}

async function main(): Promise<void> {
  const args = parseRebaselineArgs(process.argv.slice(2))
  if ("error" in args) fail(args.error)
  // Before the download, so a branch that may not write is told so first.
  const check = checkBaseMerged(args.base, GIT)
  if (!check.ok) {
    for (const line of check.lines) console.error(line)
    process.exit(check.code)
  }
  const dir = args.from ?? (await download(args.run))
  const findings = readFindings(join(dir, "contrast-findings.json"))

  const previewSlugs = readPreviewSlugs(join(ROOT, "public", "preview")).slugs
  const entries = readEntries([...previewSlugs, ...measuredSlugs(findings)])

  // Edited as LF and written back in the file's own line endings, so a
  // `w/crlf` checkout (CLAUDE.md, Windows) is not rewritten line by line.
  const crlf = new Set<keyof RecordFiles>()
  const read = (k: keyof RecordFiles): string => {
    const text = readFileSync(join(ROOT, PATHS[k]), "utf8")
    if (text.includes("\r\n")) crlf.add(k)
    return text.replace(/\r\n/g, "\n")
  }
  const files: RecordFiles = {
    doc: read("doc"),
    baseline: read("baseline"),
    classifiedRun: read("classifiedRun"),
  }

  const day = measuredOn(args.run)
  if (day === null) {
    console.error(
      `Note: gh could not say when run ${args.run} was created; the dated places are left for a person.`
    )
  }
  const base = baseBaseline(check.sha)
  const got = rebaseline({
    run: args.run,
    findings,
    previewSlugs,
    entries,
    files,
    ...(day === null ? {} : { measuredOn: day }),
    ...(base === undefined ? {} : { baseBaseline: base }),
  })
  if (!got.ok) {
    console.error(
      `Nothing written — run ${args.run} does not fit this checkout:`
    )
    for (const reason of got.reasons) console.error(`  ${reason}`)
    process.exit(2)
  }
  // The classification command's notes, from the same reading of the palettes.
  for (const note of got.notes) console.error(note)

  const changed = (Object.keys(PATHS) as Array<keyof RecordFiles>).filter(
    (k) => got.files[k] !== files[k]
  )
  for (const k of changed) {
    const text = got.files[k]
    writeFileSync(
      join(ROOT, PATHS[k]),
      crlf.has(k) ? text.replace(/\n/g, "\r\n") : text,
      "utf8"
    )
  }
  console.log(
    changed.length === 0
      ? `Nothing changed: the record already holds run ${args.run}.`
      : `Wrote run ${args.run} into ${changed.map((k) => PATHS[k]).join(", ")}.`
  )
  console.log("")
  for (const line of got.moved) console.log(line)
  if (got.movedFromBase.length > 0) {
    console.log("")
    console.log(`Against ${args.base.ref} (what the PR moves):`)
    for (const line of got.movedFromBase) console.log(line)
  }
  if (got.remaining.length > 0) {
    console.log("")
    console.log("Left for a person (prose this did not write):")
    for (const item of got.remaining) console.log(`  - ${item}`)
  }
}

await main()
