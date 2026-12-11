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
      output: [fail("text a shadow reaches"), ok("text")].join("\n"),
    })
    expect(row.outcome).toBe("missed")
    expect(row.otherFails).toBe(1)
  })

  it("calls an anchor the run never reached an error, not a miss", () => {
    // A break can crash the self-check after some lines are out.
    const m = mutation({ expect: ["a one", "a two"] })
    const row = judge(m, { status: 1, output: fail("a one") })
    expect(row.outcome).toBe("error")
    expect(row.detail).toBe("no line for a two")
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
    runSelfCheck: () => Promise.resolve().then(runSelfCheck),
  })
  const passes = () => ({ status: 0, output: ok("x") })

  it("runs the self-check on the mutated file and restores it", async () => {
    const seen: Array<string> = []
    const result = await runMutations(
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

  it("stops before mutating when the unmutated self-check fails", async () => {
    let calls = 0
    const result = await runMutations(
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

  it("checks every mutation applies before running anything", async () => {
    let calls = 0
    const result = await runMutations(
      [mutation(), mutation({ id: "gone", from: "not in the file" })],
      deps(() => {
        calls++
        return passes()
      })
    )
    expect(result.kind).toBe("invalid")
    if (result.kind === "invalid") expect(result.errors[0]).toContain("gone")
    expect(calls).toBe(0)
  })

  it.each([
    ["an id used twice", [mutation(), mutation()], "id used twice"],
    ["no expected anchor", [mutation({ expect: [] })], "expects no anchor"],
    [
      "a file that does not exist",
      [mutation({ file: "src/missing.ts" })],
      "does not exist",
    ],
    [
      "a file outside the repository",
      [mutation({ file: "../a.ts" })],
      "outside",
    ],
  ])("refuses a list with %s", async (_, list, message) => {
    const result = await runMutations(list, deps(passes))
    expect(result.kind).toBe("invalid")
    if (result.kind === "invalid") {
      expect(result.errors.join("\n")).toContain(message)
    }
  })

  it("refuses to start while a backup is left over", async () => {
    mkdirSync(backupDir(), { recursive: true })
    writeFileSync(join(backupDir(), "current.json"), "{}")
    await expect(runMutations([mutation()], deps(passes))).rejects.toThrow(
      /backup is still/
    )
  })

  it("restores the file when the self-check throws midway", async () => {
    let calls = 0
    await expect(
      runMutations(
        [mutation()],
        deps(() => {
          calls++
          if (calls === 2) throw new Error("browser crashed")
          return passes()
        })
      )
    ).rejects.toThrow("browser crashed")
    expect(readFileSync(target(), "utf8")).toBe(original)
    expect(existsSync(join(backupDir(), "current.json"))).toBe(false)
  })

  it("keeps the backup on disk while the mutation is applied", async () => {
    let checked = false
    await runMutations(
      [mutation()],
      deps(() => {
        if (readFileSync(target(), "utf8") !== original) {
          const saved = JSON.parse(
            readFileSync(join(backupDir(), "current.json"), "utf8")
          ) as { file: string; content: string }
          expect(saved).toEqual({ file: "src/a.ts", content: original })
          checked = true
        }
        return passes()
      })
    )
    expect(checked).toBe(true)
  })

  it("drops the run a stop cut short and restores the file", async () => {
    let calls = 0
    const result = await runMutations(
      [mutation(), mutation({ id: "second" }), mutation({ id: "third" })],
      {
        ...deps(() => {
          calls++
          return calls === 1
            ? passes()
            : { status: 1, output: fail("text a shadow reaches") }
        }),
        shouldStop: () => calls >= 3,
      }
    )
    expect(calls).toBe(3)
    expect(result.kind).toBe("ran")
    if (result.kind === "ran") {
      expect(result.rows.map((r) => r.mutation.id)).toEqual([
        "shadow-not-paint",
      ])
      expect(result.interrupted).toBe(true)
    }
    expect(readFileSync(target(), "utf8")).toBe(original)
    expect(existsSync(join(backupDir(), "current.json"))).toBe(false)
  })

  it("reads a stop during the unmutated run as a stop", async () => {
    let calls = 0
    const result = await runMutations([mutation()], {
      ...deps(() => {
        calls++
        return { status: null, output: "" }
      }),
      shouldStop: () => calls >= 1,
    })
    expect(result).toEqual({ kind: "ran", rows: [], interrupted: true })
  })

  it("keeps a file's uncommitted edits through the run", async () => {
    const edited = "// local edit\n" + original
    writeFileSync(target(), edited)
    await runMutations([mutation()], deps(passes))
    expect(readFileSync(target(), "utf8")).toBe(edited)
  })
})

describe("restoreLeftover", () => {
  let root: string
  const dir = () => join(root, "backup")
  const leave = (content: string) => {
    mkdirSync(dir(), { recursive: true })
    writeFileSync(join(dir(), "current.json"), content)
  }
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "contrast-mutations-"))
    mkdirSync(join(root, "src"))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it("puts back a file a killed run left mutated", () => {
    writeFileSync(join(root, "src", "a.ts"), "mutated")
    leave(JSON.stringify({ file: "src/a.ts", content: "original" }))
    expect(restoreLeftover(root, dir())).toBe("src/a.ts")
    expect(readFileSync(join(root, "src", "a.ts"), "utf8")).toBe("original")
    expect(existsSync(join(dir(), "current.json"))).toBe(false)
  })

  it("does nothing when no run was left behind", () => {
    expect(restoreLeftover(root, dir())).toBeNull()
  })

  it.each([
    ["../outside.ts", /outside/],
    ["/etc/outside.ts", /outside/],
    ["", /outside/],
  ])("refuses a backup that names %j", (file, error) => {
    leave(JSON.stringify({ file, content: "x" }))
    expect(() => restoreLeftover(root, dir())).toThrow(error)
  })

  it.each([
    ["cut-off JSON", '{"file": "src/a.ts", "cont'],
    ["the wrong shape", JSON.stringify({ file: "src/a.ts" })],
    ["no object", "null"],
  ])("refuses a backup with %s and leaves it", (_, content) => {
    writeFileSync(join(root, "src", "a.ts"), "mutated")
    leave(content)
    expect(() => restoreLeftover(root, dir())).toThrow(/not a backup/)
    expect(existsSync(join(dir(), "current.json"))).toBe(true)
    expect(readFileSync(join(root, "src", "a.ts"), "utf8")).toBe("mutated")
  })

  it("takes a file whose name starts with two dots", () => {
    writeFileSync(join(root, "..a.ts"), "mutated")
    leave(JSON.stringify({ file: "..a.ts", content: "original" }))
    expect(restoreLeftover(root, dir())).toBe("..a.ts")
    expect(readFileSync(join(root, "..a.ts"), "utf8")).toBe("original")
  })
})
