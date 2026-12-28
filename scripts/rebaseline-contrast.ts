// Rewrite the recorded contrast baseline from one CI run's artifact.
//
//   pnpm audit:contrast:rebaseline <run id>               asks, then downloads
//   pnpm audit:contrast:rebaseline <run id> --from <dir>  reads a folder
//                                                          already downloaded
//
// It refuses unless the run measured the tree HEAD has, read from the
// artifact's own record; why and the messages live in
// `src/lib/rebaseline-run.ts`, what the check cannot see in
// docs/preview-contrast-baseline.md (슬러그별 총계).
//
// Without `--from` it asks before running `gh run download <run id> -n
// contrast-report` into a new temporary folder, and refuses outside a terminal
// rather than download unasked. `--from` reads a folder that command already
// filled, and the check needs no network. The artifact carries no run id, so
// whether that folder really is `<run id>`'s is not checked: the id given is
// what the record will name.
//
// One run's findings rewrite every place the record holds them: the totals
// table in `src/lib/contrast-baseline.ts` and its copy in
// `docs/preview-contrast-baseline.md`, the two published-pair tables and the
// totals their prose states, the hold-reason table, the classified-run record
// (`src/lib/contrast-classified-run.json`, with the fingerprint of each
// palette the classification read), and the borderline section's
// "입력은 run" id. With the day the run was created (`gh run view`, in KST) it
// also writes the totals sentence, the three dated headings, and the run into
// the dated recount list when the tolerance bands held the shape it states.
// The rewrite itself is `rebaseline` in `src/lib/contrast-rebaseline.ts`; this
// file only reads, downloads and writes. It then prints the ratchet rows that
// moved, the rows that differ from the record of the base the run merged (a PR
// body's evidence), the day the run was created with the `readings …` lines of
// both tables, and the judgement prose it left for a person.
//
// Exit 2 for a bad invocation, a run that did not measure HEAD's tree,
// unreadable input, or an artifact this checkout cannot take (the reasons are
// printed and nothing is written); exit 1 when git cannot say what HEAD is, or
// the download is declined (at the prompt, or for want of a terminal to ask in)
// or fails.

import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createInterface } from "node:readline/promises"
import { rebaseline } from "../src/lib/contrast-rebaseline"
import { measuredSlugs } from "../src/lib/contrast-report"
import {
  COMMIT_FILE,
  judgeRun,
  parseRebaselineArgs,
} from "../src/lib/rebaseline-run"
import { defined } from "../src/lib/defined"
import { readPreviewSlugs } from "./audit-contrast-slugs"
import { ROOT, fail, readEntries, readFindings } from "./contrast-artifact-io"
import type { RecordFiles } from "../src/lib/contrast-rebaseline"

const PATHS: Record<keyof RecordFiles, string> = {
  doc: "docs/preview-contrast-baseline.md",
  baseline: "src/lib/contrast-baseline.ts",
  classifiedRun: "src/lib/contrast-classified-run.json",
}

/** HEAD's commit and tree. */
function readHead(): { commit: string; tree: string } {
  const got = spawnSync("git", ["rev-parse", "HEAD", "HEAD^{tree}"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  })
  if (got.status !== 0) {
    fail("Nothing written — git rev-parse HEAD failed; git says why above.", 1)
  }
  const [commit, tree] = got.stdout.trim().split("\n")
  return { commit: defined(commit, "HEAD"), tree: defined(tree, "its tree") }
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

/** The constant file at the base the run merged, when this clone has it. */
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
  const dir = args.from ?? (await download(args.run))
  const recordPath = join(dir, COMMIT_FILE)
  const check = judgeRun(
    args.run,
    existsSync(recordPath) ? readFileSync(recordPath, "utf8") : null,
    readHead()
  )
  if (!check.ok) fail(check.lines.join("\n"))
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
  const base = check.base === null ? undefined : baseBaseline(check.base)
  if (check.base !== null && base === undefined) {
    console.error(
      `Note: this clone has no ${check.base}, the base the run merged, so the rows the PR moves are not printed. git fetch origin ${check.base} brings it.`
    )
  }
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
    console.log(
      `Against the base the run merged, ${check.base} (what the PR moves):`
    )
    for (const line of got.movedFromBase) console.log(line)
  }
  console.log("")
  for (const line of got.evidence) console.log(line)
  if (got.remaining.length > 0) {
    console.log("")
    console.log("Left for a person (prose this did not write):")
    for (const item of got.remaining) console.log(`  - ${item}`)
  }
}

await main()
