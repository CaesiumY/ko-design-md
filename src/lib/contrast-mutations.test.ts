import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  applyMutation,
  judge,
  renderTable,
  restoreLeftover,
  runMutations,
} from "./contrast-mutations"
import type { ContrastMutation, SelfCheckRun } from "./contrast-mutations"

const mutation = (over: Partial<ContrastMutation> = {}): ContrastMutation => ({
  id: "shadow-not-paint",
  label: "그림자를 칠로 세지 않음",
  file: "src/a.ts",
  from: "if (s.clear) continue",
  to: "continue",
  expect: ["text a shadow reaches"],
  ...over,
})

describe("applyMutation", () => {
  it("swaps the one occurrence of the before text", () => {
    expect(applyMutation("a\nif (s.clear) continue\nb", mutation())).toBe(
      "a\ncontinue\nb"
    )
  })

  it("refuses a before text the file does not hold", () => {
    expect(() => applyMutation("nothing here", mutation())).toThrow(/not found/)
  })

  it("refuses a before text the file holds twice", () => {
    const twice = "if (s.clear) continue\nif (s.clear) continue"
    expect(() => applyMutation(twice, mutation())).toThrow(/2 times/)
  })

  it("refuses a mutation that changes nothing", () => {
    expect(() => applyMutation("x", mutation({ from: "x", to: "x" }))).toThrow(
      /changes nothing/
    )
  })

  it("refuses an empty before text", () => {
    expect(() => applyMutation("x", mutation({ from: "" }))).toThrow(/empty/)
  })

  it("inserts `$` patterns as written, not as replacement patterns", () => {
    expect(applyMutation("a", mutation({ from: "a", to: "$&$&" }))).toBe("$&$&")
  })
})

const ok = (id: string) => `ok   [default] ${id}: 21.00 vs 21 expected`
const fail = (id: string, variant = "default") =>
  `FAIL [${variant}] ${id}: not measured at all (div.x > span.t)`

describe("judge", () => {
  it("counts a mutation caught when every expected anchor fails", () => {
    const run: SelfCheckRun = {
      status: 1,
      output: [fail("text a shadow reaches"), ok("other")].join("\n"),
    }
    const row = judge(mutation(), run)
    expect(row.outcome).toBe("caught")
    expect(row.missing).toEqual([])
    expect(row.otherFails).toBe(0)
  })

  it("names the expected anchors that still passed", () => {
    const m = mutation({ expect: ["a one", "a two"] })
    const row = judge(m, {
      status: 1,
      output: [fail("a one"), ok("a two")].join("\n"),
    })
    expect(row.outcome).toBe("missed")
    expect(row.missing).toEqual(["a two"])
  })

  it("counts a failure in any variant of the self-check", () => {
    const row = judge(mutation(), {
      status: 1,
      output: [
        ok("text a shadow reaches"),
        fail("text a shadow reaches", "smooth-scroll"),
      ].join("\n"),
    })
    expect(row.outcome).toBe("caught")
  })

  it("does not take an anchor whose id only starts the same way", () => {
    const row = judge(mutation({ expect: ["text"] }), {
      status: 1,
      output: fail("text a shadow reaches"),
    })
    expect(row.outcome).toBe("missed")
    expect(row.otherFails).toBe(1)
  })

  it("counts the failures outside the expected anchors", () => {
    const row = judge(mutation(), {
      status: 1,
      output: [
        fail("text a shadow reaches"),
        fail("text a shadow reaches", "smooth-scroll"),
        fail("another anchor"),
        "FAIL [default] toss light was measured with scroll-behavior auto",
      ].join("\n"),
    })
    expect(row.outcome).toBe("caught")
    expect(row.otherFails).toBe(2)
  })

  it("calls a run that printed no judgement an error, not a miss", () => {
    // A mutation that breaks the script itself (a syntax error, a thrown
    // exception) also exits 1 and fails no anchor by name.
    const row = judge(mutation(), {
      status: 1,
      output: "SyntaxError: Unexpected token",
    })
    expect(row.outcome).toBe("error")
    expect(row.detail).toContain("exit 1")
  })

  it("calls a run that did not end an error even with judgement lines", () => {
    const row = judge(mutation(), {
      status: null,
      output: fail("text a shadow reaches"),
    })
    expect(row.outcome).toBe("error")
  })
})

describe("renderTable", () => {
  it("prints one row per mutation with its outcome", () => {
    const table = renderTable([
      judge(mutation(), { status: 1, output: fail("text a shadow reaches") }),
      judge(mutation({ id: "b", label: "둘째", expect: ["x", "y"] }), {
        status: 0,
        output: [ok("x"), ok("y")].join("\n"),
      }),
    ])
    const lines = table.split("\n")
    expect(lines[0]).toBe(
      "| 돌연변이 | 실패해야 하는 앵커 | 결과 | 그 밖에 실패한 줄 |"
    )
    expect(lines[2]).toBe(
      "| shadow-not-paint: 그림자를 칠로 세지 않음 | text a shadow reaches | 실패함 | 0 |"
    )
    expect(lines[3]).toBe("| b: 둘째 | x, y | 통과함: x, y | 0 |")
  })

  it("escapes a pipe inside a cell", () => {
    const table = renderTable([
      judge(mutation({ label: "a | b" }), {
        status: 1,
        output: fail("text a shadow reaches"),
      }),
    ])
    expect(table).toContain("a \\| b")
  })
})

describe("runMutations", () => {
  let root: string
  const backupDir = () => join(root, ".cache", "mutations")
  const target = () => join(root, "src", "a.ts")
  const original = "const a = 1\nif (s.clear) continue\n"

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "contrast-mutations-"))
    mkdirSync(join(root, "src"))
    writeFileSync(target(), original)
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  const deps = (runSelfCheck: () => SelfCheckRun) => ({
    root,
    backupDir: backupDir(),
    runSelfCheck,
  })

  it("runs the self-check on the mutated file and restores it", () => {
    const seen: Array<string> = []
    const result = runMutations(
      [mutation()],
      deps(() => {
        const now = readFileSync(target(), "utf8")
        seen.push(now)
        return now.includes("if (s.clear)")
          ? { status: 0, output: ok("text a shadow reaches") }
          : { status: 1, output: fail("text a shadow reaches") }
      })
    )
    expect(seen).toEqual([original, "const a = 1\ncontinue\n"])
    expect(result.kind).toBe("ran")
    if (result.kind !== "ran") return
    expect(result.rows.map((r) => r.outcome)).toEqual(["caught"])
    expect(readFileSync(target(), "utf8")).toBe(original)
    expect(existsSync(join(backupDir(), "current.json"))).toBe(false)
  })

  it("stops before mutating when the unmutated self-check fails", () => {
    let calls = 0
    const result = runMutations(
      [mutation()],
      deps(() => {
        calls++
        return { status: 1, output: fail("something else") }
      })
    )
    expect(result.kind).toBe("baseline-failed")
    expect(calls).toBe(1)
    expect(readFileSync(target(), "utf8")).toBe(original)
  })

  it("checks every mutation applies before running anything", () => {
    let calls = 0
    const result = runMutations(
      [mutation(), mutation({ id: "gone", from: "not in the file" })],
      deps(() => {
        calls++
        return { status: 0, output: ok("x") }
      })
    )
    expect(result.kind).toBe("invalid")
    if (result.kind === "invalid") expect(result.errors[0]).toContain("gone")
    expect(calls).toBe(0)
  })

  it("restores the file when the self-check throws midway", () => {
    let calls = 0
    expect(() =>
      runMutations(
        [mutation()],
        deps(() => {
          calls++
          if (calls === 2) throw new Error("browser crashed")
          return { status: 0, output: ok("x") }
        })
      )
    ).toThrow("browser crashed")
    expect(readFileSync(target(), "utf8")).toBe(original)
    expect(existsSync(join(backupDir(), "current.json"))).toBe(false)
  })

  it("keeps the backup on disk while the mutation is applied", () => {
    runMutations(
      [mutation()],
      deps(() => {
        if (readFileSync(target(), "utf8") !== original) {
          const saved = JSON.parse(
            readFileSync(join(backupDir(), "current.json"), "utf8")
          ) as { file: string; content: string }
          expect(saved).toEqual({ file: "src/a.ts", content: original })
        }
        return { status: 0, output: ok("x") }
      })
    )
  })

  it("stops between mutations when asked to", () => {
    let calls = 0
    const result = runMutations([mutation(), mutation({ id: "second" })], {
      ...deps(() => {
        calls++
        return calls === 1
          ? { status: 0, output: ok("x") }
          : { status: 1, output: fail("text a shadow reaches") }
      }),
      shouldStop: () => calls >= 2,
    })
    expect(calls).toBe(2)
    expect(result.kind).toBe("ran")
    if (result.kind === "ran") {
      expect(result.rows.map((r) => r.mutation.id)).toEqual([
        "shadow-not-paint",
      ])
      expect(result.interrupted).toBe(true)
    }
    expect(readFileSync(target(), "utf8")).toBe(original)
  })

  it("keeps a file's uncommitted edits through the run", () => {
    const edited = "// local edit\n" + original
    writeFileSync(target(), edited)
    runMutations(
      [mutation()],
      deps(() => ({ status: 0, output: ok("x") }))
    )
    expect(readFileSync(target(), "utf8")).toBe(edited)
  })
})

describe("restoreLeftover", () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "contrast-mutations-"))
    mkdirSync(join(root, "src"))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it("puts back a file a killed run left mutated", () => {
    const dir = join(root, "backup")
    mkdirSync(dir)
    writeFileSync(join(root, "src", "a.ts"), "mutated")
    writeFileSync(
      join(dir, "current.json"),
      JSON.stringify({ file: "src/a.ts", content: "original" })
    )
    expect(restoreLeftover(root, dir)).toBe("src/a.ts")
    expect(readFileSync(join(root, "src", "a.ts"), "utf8")).toBe("original")
    expect(existsSync(join(dir, "current.json"))).toBe(false)
  })

  it("does nothing when no run was left behind", () => {
    expect(restoreLeftover(root, join(root, "backup"))).toBeNull()
  })

  it("refuses a backup that points outside the repository", () => {
    const dir = join(root, "backup")
    mkdirSync(dir)
    writeFileSync(
      join(dir, "current.json"),
      JSON.stringify({ file: "../outside.ts", content: "x" })
    )
    expect(() => restoreLeftover(root, dir)).toThrow(/outside/)
  })
})
