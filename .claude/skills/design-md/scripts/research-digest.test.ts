import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_RESEARCH_DIGEST_SCRIPT,
  DESIGN_MD_RESEARCH_DIGEST_TEST_CACHE,
  readRepoFile,
} from "../../../../src/lib/skill-asset-paths"

// The digest command, run as the skill runs it on an entry cache: it reads the
// written ledger and leaves the digest at the cache root, where Stage 5 hands
// it to the research agent.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_RESEARCH_DIGEST_TEST_CACHE)
const ledgerDir = join(cache, "board-prep/ledger")
const digest = join(cache, "research-digest.md")

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_RESEARCH_DIGEST_SCRIPT, ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(ledgerDir, { recursive: true })
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("research digest command", () => {
  it(
    "writes the digest from the ledger at the cache root",
    () => {
      writeFileSync(
        join(ledgerDir, "tokens.json"),
        readRepoFile(DESIGN_MD_BOARD_PREP_KB_LEDGER)
      )
      const r = run("--cache", cache)
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("DIGEST_DONE")
      const text = readFileSync(digest, "utf8")
      expect(text.match(/^Source: /gm)).toHaveLength(8)
    },
    CLI_TIMEOUT
  )

  // No ledger is the run where no screen finished; Stage 5 then passes "none".
  it(
    "exits 3 and writes nothing when there is no ledger",
    () => {
      const r = run("--cache", cache)
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain("NO_LEDGER")
      expect(existsSync(digest)).toBe(false)
    },
    CLI_TIMEOUT
  )

  it(
    "refuses a call without an entry cache",
    () => {
      expect(run().status).toBe(2)
      expect(run("--cache", "/tmp").status).toBe(2)
    },
    CLI_TIMEOUT
  )
})
