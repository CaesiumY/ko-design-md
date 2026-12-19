// Board prep: the environment check around the one-agent check workflow.
// `prepare` draws a fresh code into the entry cache for the agent to read;
// `verify` holds the agent's answer file to that code.
//
// Usage: tsx env-check.ts prepare|verify --cache <repo>/.claude/cache/design-md/{slug}
//
// `--cache` must resolve to a folder directly under this repository's
// `.claude/cache/design-md` (the root is found from this file, not the cwd).
//
// Exit codes: 0 done (prepare) or the answer holds the code (verify), 3 the
// answer is missing or wrong, 2 a bad call, 1 failed.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  ANSWER_FILE,
  ENV_CHECK_DIR,
  PROBE_FILE,
  codeFileFor,
  drawCode,
  judgeAnswer,
  newCode,
} from "./board-prep/env-check"
import { entryCache } from "./board-prep/plan"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

function main(): number {
  const [mode, flag, given, ...rest] = process.argv.slice(2)
  if (
    (mode !== "prepare" && mode !== "verify") ||
    flag !== "--cache" ||
    given === undefined ||
    rest.length > 0
  ) {
    console.error("[env-check] usage: prepare|verify --cache <entry cache>")
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(given, REPO_ROOT) // refuses anything but an entry cache
  } catch (error) {
    console.error(`[env-check] ${(error as Error).message}`)
    return 2
  }
  const dir = join(cacheDir, ENV_CHECK_DIR)
  const codeFile = codeFileFor(cacheDir)
  const answerFile = join(dir, ANSWER_FILE)

  if (mode === "prepare") {
    const code = newCode()
    mkdirSync(dir, { recursive: true })
    mkdirSync(dirname(codeFile), { recursive: true })
    writeFileSync(join(dir, PROBE_FILE), drawCode(code))
    writeFileSync(codeFile, `${JSON.stringify({ code })}\n`)
    // A stale answer would pass the next verify. Removed, not emptied: Write
    // refuses to overwrite a file the agent has not read first.
    rmSync(answerFile, { force: true })
    console.log(`[env-check] PREPARED ${join(dir, PROBE_FILE)}`)
    return 0
  }

  if (!existsSync(codeFile)) {
    console.error(
      "[env-check] no code drawn since the last verify: run prepare first"
    )
    return 2
  }
  const { code } = JSON.parse(readFileSync(codeFile, "utf8")) as {
    code: string
  }
  // One verify per drawing: a later verify with no new prepare cannot pass on
  // an earlier run's answer.
  rmSync(codeFile, { force: true })
  const text = existsSync(answerFile) ? readFileSync(answerFile, "utf8") : ""
  const verdict = judgeAnswer(code, text.trim() === "" ? undefined : text)
  if (verdict.ok) {
    console.log(
      "[env-check] ENV_OK the agent read the picture and wrote its answer"
    )
    return 0
  }
  console.error(`[env-check] ENV_FAILED ${verdict.reason}`)
  return 3
}

try {
  process.exit(main())
} catch (error) {
  console.error("[env-check] failed:", error)
  process.exit(1)
}
