// Replays the CI review bot on a past PR head, to measure a prompt change
// before it merges:
//
//   pnpm replay:review --head <sha> [--base <sha>] [--label new] [--runs 4]
//     [--workflow <ref>] [--standards <ref>] [--strip 851,893]
//     [--answers answers.json] [--model <id>] [--effort <level>] [--out <dir>]
//
// The bot runs as CI runs it (the workflow's prompt, --model and --effort) in a
// clone that holds history up to --head only, so later fix commits, other
// branches and this machine's memory cannot leak the answers. gh is blocked;
// the diff and commit log come from git, named in the system prompt. The tree is
// --head's, not CI's merge with main, so CLAUDE.md and .claude/rules are as the
// branch had them; only the standards file is replaced.
//
// --base defaults to the merge base of --head and origin/main and must be an
// ancestor of --head. --model and --effort replace the workflow's, to compare
// models on one prompt; the workflow's model is an alias, so name a version.
// --label names the output folder of these runs. --workflow and --standards are
// git refs to read those files from: the working tree when --workflow is
// omitted (the prompt being measured), origin/main for the standards; a PR that
// edits the standards needs --standards at its head.
// --strip drops the standards' evidence bullets for those PRs,
// which can quote the replayed PR's later findings.
//
// Run once per prompt with a different --label into the same --out; each run
// rescores every label there against --answers ([{ "id", "pattern" }]).
// Output: <out>/<label>/review-<n>.md and a score table on stdout. The clone
// sits outside this repository by default, because Claude Code also loads the
// CLAUDE.md of every parent folder.
import { spawn, spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseArgs } from "node:util"
import {
  extractReviewStep,
  formatScore,
  harnessNote,
  parseAnswers,
  parseLabel,
  parseRuns,
  parseStrip,
  scoreReviews,
  stripEvidence,
  strippedNumbersLeft,
} from "../src/lib/replay-review"

const WORKFLOW_PATH = ".github/workflows/claude-code-review.yml"
const STANDARDS_PATH = "CODING_STANDARDS.md"

const { values } = parseArgs({
  options: {
    head: { type: "string" },
    base: { type: "string" },
    label: { type: "string", default: "run" },
    runs: { type: "string", default: "4" },
    workflow: { type: "string" },
    standards: { type: "string", default: "origin/main" },
    strip: { type: "string", default: "" },
    answers: { type: "string" },
    model: { type: "string" },
    effort: { type: "string" },
    out: { type: "string" },
  },
})

function git(args: Array<string>, cwd?: string): string {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
  if (result.status !== 0)
    throw new Error(`git ${args.join(" ")} failed:\n${result.stderr}`)
  return result.stdout
}

function fail(message: string): never {
  console.error(message)
  process.exit(2)
}

if (!values.head)
  fail("--head <sha> is required: the PR head the past review saw")
const head = git(["rev-parse", "--verify", `${values.head}^{commit}`]).trim()
const base = git([
  "rev-parse",
  "--verify",
  `${values.base ?? git(["merge-base", head, "origin/main"]).trim()}^{commit}`,
]).trim()
// The clone keeps only the history of --head, so a base outside it is gone there.
if (spawnSync("git", ["merge-base", "--is-ancestor", base, head]).status !== 0)
  fail(`--base ${base.slice(0, 8)} is not an ancestor of --head`)
// A head already in origin/main is its own merge base, which leaves nothing to review.
if (base === head) fail("--head is its own base; pass the PR's --base")
const outDir =
  values.out ?? join(tmpdir(), "ko-design-md-replay", head.slice(0, 8))
const repo = join(outDir, "repo")

const workflowYaml = values.workflow
  ? git(["show", `${values.workflow}:${WORKFLOW_PATH}`])
  : readFileSync(WORKFLOW_PATH, "utf8")
const ciStep = extractReviewStep(workflowYaml)
const step = {
  ...ciStep,
  model: values.model ?? ciStep.model,
  effort: values.effort ?? ciStep.effort,
}
let label = ""
let runs = 0
let strip: Array<number> = []
let answers: ReturnType<typeof parseAnswers> | undefined
try {
  label = parseLabel(values.label)
  runs = parseRuns(values.runs)
  strip = parseStrip(values.strip)
  // Read before the runs, so a bad file stops the replay before it costs anything.
  if (values.answers)
    answers = parseAnswers(JSON.parse(readFileSync(values.answers, "utf8")))
} catch (error) {
  fail((error as Error).message)
}
// The bot reads the standards on disk as the PR left them, so a PR that edits them
// replays only on its own head's copy.
const standardsRef = git([
  "rev-parse",
  "--verify",
  `${values.standards}^{commit}`,
]).trim()
if (
  standardsRef !== head &&
  git([
    "diff",
    "--name-only",
    `${base}...${head}`,
    "--",
    STANDARDS_PATH,
  ]).trim() !== ""
)
  fail(`--head changes ${STANDARDS_PATH}; pass --standards ${head.slice(0, 8)}`)
const standards = stripEvidence(
  git(["show", `${values.standards}:${STANDARDS_PATH}`]),
  strip
)
const missed = strip.filter((n) => !standards.removed.includes(n))
if (missed.length > 0)
  fail(`no evidence bullet for PR ${missed.join(", ")} in ${values.standards}`)

// The clone keeps only the detached head: no remote, refs or reflog, so
// `git log --all` cannot reach a commit made after the replayed review.
if (!existsSync(repo)) {
  mkdirSync(outDir, { recursive: true })
  git([
    "-c",
    "core.longpaths=true",
    "clone",
    "-q",
    "--no-checkout",
    git(["rev-parse", "--path-format=absolute", "--git-common-dir"]).trim(),
    repo,
  ])
  git(["config", "core.longpaths", "true"], repo)
  git(["checkout", "-q", "--detach", head], repo)
  git(["remote", "remove", "origin"], repo)
  for (const ref of git(["for-each-ref", "--format=%(refname)"], repo)
    .split("\n")
    .filter(Boolean)) {
    git(["update-ref", "-d", ref], repo)
  }
  git(["reflog", "expire", "--expire=now", "--all"], repo)
  git(["gc", "-q", "--prune=now"], repo)
}
if (git(["rev-parse", "HEAD"], repo).trim() !== head)
  fail(`${repo} is not at ${head}; pick another --out`)
// A clone whose setup stopped halfway is reused as it is, so check it every time.
const leftover = [
  git(["for-each-ref"], repo),
  git(["remote"], repo),
  git(["reflog", "show", "--all"], repo),
]
  .join("")
  .trim()
if (leftover !== "")
  fail(`${repo} still has refs, remotes or reflog; delete it and run again`)
// A clone whose gc stopped halfway still holds the later commits in its objects,
// and the commit-graph hardlinked from this repository outlives gc.
for (const graph of ["commit-graph", "commit-graphs"])
  rmSync(join(repo, ".git", "objects", "info", graph), {
    recursive: true,
    force: true,
  })
git(["gc", "-q", "--prune=now"], repo)

// The bot is told the working tree may hold uncommitted edits and then reads
// the committed standards instead; skip-worktree hides the overlay from git.
git(["update-index", "--no-skip-worktree", STANDARDS_PATH], repo)
git(["checkout", "-q", "--", STANDARDS_PATH], repo)
writeFileSync(join(repo, STANDARDS_PATH), standards.text)
git(["update-index", "--skip-worktree", STANDARDS_PATH], repo)
if (git(["status", "--porcelain"], repo).trim() !== "")
  fail(`${repo} shows changes to git; the bot would see them`)

// Reviews left by an earlier run of this label would be scored with this one.
const labelDir = join(outDir, label)
rmSync(labelDir, { recursive: true, force: true })
mkdirSync(labelDir, { recursive: true })
writeFileSync(join(labelDir, "prompt.txt"), step.prompt)

const claudeArgs = [
  "-p",
  step.prompt,
  "--model",
  step.model,
  "--effort",
  step.effort,
  "--setting-sources",
  "project",
  "--disable-slash-commands",
  "--strict-mcp-config",
  "--no-session-persistence",
  "--append-system-prompt",
  harnessNote(base, head),
  "--allowedTools",
  "Read",
  "Grep",
  "Glob",
  "Bash(git diff:*)",
  "Bash(git log:*)",
  "Bash(git show:*)",
  "--disallowedTools",
  "Bash(gh:*)",
  "WebFetch",
  "WebSearch",
  "Agent",
  "Write",
  "Edit",
  "NotebookEdit",
  "--output-format",
  "json",
]

function replay(n: number): Promise<void> {
  return new Promise((resolve) => {
    const child = spawn("claude", claudeArgs, {
      cwd: repo,
      env: { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    })
    // A child that cannot start emits error and then close; report it once.
    let failedToStart = false
    child.on("error", (error) => {
      failedToStart = true
      writeFileSync(join(labelDir, `error-${n}.txt`), error.message)
      console.log(`${label} ${n}: could not start claude (${error.message})`)
      process.exitCode = 1
      resolve()
    })
    let stdout = ""
    let stderr = ""
    child.stdout.on(
      "data",
      (chunk: Buffer) => (stdout += chunk.toString("utf8"))
    )
    child.stderr.on(
      "data",
      (chunk: Buffer) => (stderr += chunk.toString("utf8"))
    )
    child.on("close", (code) => {
      if (failedToStart) return
      try {
        const out = JSON.parse(stdout) as {
          result?: string
          num_turns?: number
          duration_ms?: number
          is_error?: boolean
          modelUsage?: Record<string, unknown>
        }
        if (code !== 0 || out.is_error) throw new Error("the run failed")
        writeFileSync(join(labelDir, `review-${n}.md`), out.result ?? "")
        const seconds = Math.round((out.duration_ms ?? 0) / 1000)
        // The workflow names an alias, so the version that ran is read back.
        const ran = Object.keys(out.modelUsage ?? {}).join(", ")
        console.log(
          `${label} ${n}: ${ran}, ${out.num_turns} turns, ${seconds}s`
        )
      } catch {
        writeFileSync(
          join(labelDir, `error-${n}.txt`),
          `exit ${code}\n${stderr}\n${stdout}`
        )
        console.log(`${label} ${n}: failed (exit ${code}), see error-${n}.txt`)
        process.exitCode = 1
      }
      resolve()
    })
  })
}

console.log(
  `replaying ${head.slice(0, 8)} (base ${base.slice(0, 8)}) as ${label}, ${runs} runs, ${step.model} ${step.effort}`
)
if (standards.removed.length > 0)
  console.log(
    `standards from ${values.standards} without evidence for PR ${standards.removed.join(", ")}`
  )
const left = strippedNumbersLeft(standards.text, strip)
if (left.length > 0)
  console.log(
    `warning: the standards still mention #${left.join(", #")} outside evidence bullets`
  )
await Promise.all(Array.from({ length: runs }, (_, i) => replay(i + 1)))

const runNumber = (file: string): number => Number(/\d+/.exec(file)?.[0])

if (answers) {
  const reviews = readdirSync(outDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "repo")
    .flatMap((dir) =>
      readdirSync(join(outDir, dir.name))
        .filter((file) => /^review-\d+\.md$/.test(file))
        .sort((a, b) => runNumber(a) - runNumber(b))
        .map((file) => ({
          name: `${dir.name}-${runNumber(file)}`,
          text: readFileSync(join(outDir, dir.name, file), "utf8"),
        }))
    )
  console.log(`\n${formatScore(scoreReviews(reviews, answers), answers)}`)
}
console.log(`\nreviews in ${outDir}`)
