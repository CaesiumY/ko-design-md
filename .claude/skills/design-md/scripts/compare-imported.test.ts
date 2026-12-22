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
  DESIGN_MD_COMPARE_IMPORTED_SCRIPT,
  DESIGN_MD_COMPARE_IMPORTED_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"

// The comparison run as Stage 4c runs it: an entry cache with a written value
// ledger, and the brought board's files saved in the cache's `board/`.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_COMPARE_IMPORTED_TEST_CACHE)
const ledgerDir = join(cache, "board-prep/ledger")
const board = join(cache, "board")
const out = join(cache, "board-prep/imported-diff.json")

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_COMPARE_IMPORTED_SCRIPT, ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

const entry = (key: string, value: string) => ({
  key,
  section: "color",
  label: key,
  value,
  grade: "관측",
  layer: "web",
  usage: "",
  ids: ["home-1440/color"],
  source_url: "https://example.com/",
})

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(ledgerDir, { recursive: true })
  mkdirSync(join(board, "components"), { recursive: true })
  writeFileSync(
    join(ledgerDir, "tokens.json"),
    JSON.stringify({ entries: [entry("web.color.surface", "#F2F2F2")] })
  )
})

afterAll(() => {
  rmSync(cache, { recursive: true, force: true })
})

describe("board-prep compare-imported command", () => {
  it(
    "prints nothing for the approval when the board agrees",
    { timeout: CLI_TIMEOUT },
    () => {
      writeFileSync(
        join(board, "colors_and_type.css"),
        ":root{--surface:#f2f2f2}"
      )
      // A frame image is not text; its bytes are not read for colours.
      writeFileSync(
        join(board, "frame.png"),
        Buffer.from([0, 35, 70, 70, 48, 48, 48, 48])
      )
      const r = run("--cache", cache, board)
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("IMPORTED_SAME")
      expect(r.out).not.toContain("|")
      expect(JSON.parse(readFileSync(out, "utf8"))).toEqual({
        changed: [],
        imported_only: [],
        ledger_only: [],
      })
    }
  )

  it(
    "prints the differences, reading a directory's files",
    { timeout: CLI_TIMEOUT },
    () => {
      writeFileSync(
        join(board, "components", "Button.jsx"),
        "const bg = '#00FF00'"
      )
      const r = run("--cache", cache, board)
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("IMPORTED_DIFF")
      expect(r.out).toContain(
        "| (이름 없음) | #00FF00 | components/Button.jsx |"
      )
      expect(r.out).toContain(
        "| `web.color.surface` | web.color.surface | #F2F2F2 |"
      )
    }
  )

  it("stops when no ledger was written", { timeout: CLI_TIMEOUT }, () => {
    rmSync(join(ledgerDir, "tokens.json"))
    writeFileSync(
      join(board, "colors_and_type.css"),
      ":root{--surface:#f2f2f2}"
    )
    const r = run("--cache", cache, board)
    expect(r.status, r.out).toBe(3)
    expect(r.out).toContain("NO_LEDGER")
    expect(existsSync(out)).toBe(false)
  })

  it("refuses a path that does not exist", { timeout: CLI_TIMEOUT }, () => {
    const r = run("--cache", cache, join(board, "missing.css"))
    expect(r.status, r.out).toBe(2)
  })
})
