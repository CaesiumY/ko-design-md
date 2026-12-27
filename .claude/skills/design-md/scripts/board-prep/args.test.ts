import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { parseBoardArgs, parseCollectArgs } from "./args"
import { UsageError } from "./plan"

const root = resolve("/repo")
const cache = resolve(root, ".claude/cache/design-md/kb")
const C = ["--cache", cache]

const parse = (...argv: Array<string>) =>
  parseBoardArgs(argv, root, {
    modes: {
      show: {},
      add: { needs: ["--file"], takes: ["--note"], switches: ["--again"] },
      say: { needs: ["--words"], takes: ["--boards"], freeText: ["--words"] },
      answer: { operands: "one" },
      compare: { operands: "some" },
    },
  })

describe("parseBoardArgs, a command with modes", () => {
  it.each<[string, Array<string>, string]>([
    ["no argument at all", [], "the first argument is show, add"],
    ["an unknown mode", ["drop", ...C], "the first argument is show, add"],
    [
      "a mode named like an object's own method",
      ["toString", ...C],
      "the first argument is",
    ],
    ["the mode after the flags", [...C, "show"], "the first argument is"],
    ["an unknown flag", ["show", ...C, "--x", "1"], "Unknown argument: --x"],
    [
      "a flag of another mode",
      ["show", ...C, "--file", "a"],
      "Unknown argument: --file",
    ],
    [
      "a switch of another mode",
      ["show", ...C, "--again"],
      "Unknown argument: --again",
    ],
    ["a loose word", ["show", ...C, "extra"], "Unknown argument: extra"],
    ["a flag at the end", ["show", "--cache"], "--cache requires a value"],
    [
      "a flag in place of a value",
      ["add", "--file", ...C],
      "--file requires a value",
    ],
    [
      "a flag of the mode in place of the user's words",
      ["say", ...C, "--words", "--boards", "Main"],
      "--words requires a value",
    ],
    ["--cache twice", ["show", ...C, ...C], "--cache is given twice"],
    [
      "another flag twice",
      ["add", ...C, "--file", "a", "--file", "a"],
      "--file is given twice",
    ],
    [
      "a switch twice",
      ["add", ...C, "--file", "a", "--again", "--again"],
      "--again is given twice",
    ],
    ["no --cache", ["show"], "show needs --cache"],
    ["a needed flag left out", ["add", ...C], "add needs --file"],
    [
      "a folder that is no entry cache",
      ["show", "--cache", resolve(root, "services/kb")],
      "--cache must be this repository's entry cache",
    ],
    [
      "a path that climbs out of the entry caches",
      ["show", "--cache", `${cache}/../../../../services`],
      "--cache must be this repository's entry cache",
    ],
    ["an empty --cache", ["show", "--cache", ""], "--cache must be"],
    ["no operand", ["answer", ...C], "answer needs an argument"],
    ["no operand of several", ["compare", ...C], "compare needs an argument"],
    ["an operand too many", ["answer", "a", "b", ...C], "Unknown argument: b"],
  ])("refuses %s", (_, argv, message) => {
    expect(() => parse(...argv)).toThrow(UsageError)
    expect(() => parse(...argv)).toThrow(message)
  })

  it("reads the mode, the flags in any order, the switches and the operands", () => {
    const add = parse("add", "--again", "--file", "a.png", ...C)
    expect(add.mode).toBe("add")
    expect(add.cacheDir).toBe(cache)
    expect(add.required("--file")).toBe("a.png")
    expect(add.value("--note")).toBeUndefined()
    expect(add.has("--again")).toBe(true)
    expect(parse("add", ...C, "--file", "a").has("--again")).toBe(false)
    expect(parse("answer", "계속", ...C).operands).toEqual(["계속"])
    expect(parse("compare", ...C, "a", "b").operands).toEqual(["a", "b"])
  })

  it("takes the user's words though they start with dashes, and an empty value", () => {
    const say = parse("say", ...C, "--words", "--굵게 해 주세요")
    expect(say.required("--words")).toBe("--굵게 해 주세요")
    expect(parse("add", ...C, "--file", "").required("--file")).toBe("")
  })
})

describe("parseBoardArgs, a command without modes", () => {
  const read = (...argv: Array<string>) =>
    parseBoardArgs([...C, ...argv], root, {
      needs: ["--layout"],
      takes: ["--boards"],
    })

  it("reads the artboard names", () => {
    expect(read("--layout", "l.json").boards).toBeUndefined()
    expect(read("--layout", "l", "--boards", "Main, Logos").boards).toEqual([
      "Main",
      "Logos",
    ])
  })

  it.each([
    ["a board named twice", "Main,Logos,Main", "--boards names Main twice"],
    ...["../Main", "Main.dc.html", "a/b", ""].map((name) => [
      `the board name "${name}"`,
      name,
      "is not an artboard name",
    ]),
  ])("refuses %s", (_, boards, message) => {
    const call = () => read("--layout", "l", "--boards", boards)
    expect(call).toThrow(UsageError)
    expect(call).toThrow(message)
  })

  it("names the flag that is missing", () => {
    expect(() => read()).toThrow("--layout is required")
    expect(() => parseBoardArgs([], root, {})).toThrow("--cache is required")
  })

  // The command says how it is called, but why a folder is refused stays.
  it("says the usage for a call of the wrong shape alone", () => {
    const usage = "--cache <entry cache>"
    expect(() => parseBoardArgs([], root, { usage })).toThrow(`usage: ${usage}`)
    expect(() => parseBoardArgs(["--cache", "/tmp"], root, { usage })).toThrow(
      "--cache must be"
    )
  })
})

describe("parseCollectArgs", () => {
  it("refuses a call that names no page", () => {
    for (const urls of [",", " ", " , "])
      expect(
        () => parseCollectArgs(["--cache", cache, "--urls", urls], root),
        JSON.stringify(urls)
      ).toThrow(UsageError)
    expect(
      parseCollectArgs(
        ["--cache", cache, "--urls", "https://a.test/, "],
        root
      ).plan.pages.map((page) => page.url)
    ).toEqual(["https://a.test/"])
  })

  // A width named twice would open every page twice at it, and the marker
  // would list the same page at the same width twice.
  it("refuses a width named twice", () => {
    const call = (widths: string) =>
      parseCollectArgs(
        ["--cache", cache, "--urls", "https://a.test/", "--widths", widths],
        root
      )
    for (const widths of ["375,375", "1440, 375 ,1440", "375,375.0"]) {
      expect(() => call(widths), widths).toThrow(UsageError)
      expect(() => call(widths), widths).toThrow(/--widths names \d+ twice/)
    }
    expect(call("375,1440").plan.widths).toEqual([375, 1440])
  })

  it("refuses a flag given twice", () => {
    const urls = ["--urls", "https://a.test/"]
    expect(() => parseCollectArgs([...C, ...urls, ...urls], root)).toThrow(
      "--urls is given twice"
    )
  })
})
