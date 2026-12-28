// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"
import {
  clipsOnlyAfter,
  parseCompareArgs,
  readReferenceFaults,
} from "./preview-compare"

describe("parseCompareArgs", () => {
  it("reads the slug, the commit and every selector once, in order", () => {
    expect(
      parseCompareArgs([
        "--slug",
        "toss",
        "--selector",
        ".a, .b",
        "--base",
        "HEAD~2",
        "--selector",
        "#c",
        "--selector",
        ".a, .b",
      ])
    ).toEqual({ slug: "toss", base: "HEAD~2", selectors: [".a, .b", "#c"] })
  })

  it("leaves the commit open when none is given", () => {
    expect(parseCompareArgs(["--slug", "toss"])).toEqual({
      slug: "toss",
      base: null,
      selectors: [],
    })
  })

  it.each([
    ["nothing", [], "--slug"],
    ["no value", ["--slug"], "--slug"],
    ["an empty slug", ["--slug", ""], "--slug"],
    ["the next flag as the slug", ["--slug", "--base", "HEAD"], "--slug"],
    ["a path as the slug", ["--slug", "../toss"], "../toss"],
    ["a slug list", ["--slug", "toss,nol"], "toss,nol"],
    ["two slugs", ["--slug", "toss", "--slug", "nol"], "--slug"],
    ["an empty commit", ["--slug", "toss", "--base", ""], "--base"],
    ["two commits", ["--slug", "toss", "--base", "a", "--base", "b"], "--base"],
    ["a blank selector", ["--slug", "toss", "--selector", " "], "--selector"],
    ["a bare slug", ["toss"], "toss"],
    ["an unknown flag", ["--slug", "toss", "--sel", ".a"], "--sel"],
    ["an = form", ["--slug=toss"], "--slug=toss"],
  ])("refuses %s and names it", (_, argv, named) => {
    const parsed = parseCompareArgs(argv)
    expect(parsed).toHaveProperty("error")
    expect("error" in parsed ? parsed.error : "").toContain(named)
  })
})

describe("clipsOnlyAfter", () => {
  const clip = (key: string, shown: number, needed: number) => ({
    key,
    shown,
    needed,
  })

  it("keeps a box that is cut now and was not before", () => {
    expect(
      clipsOnlyAfter([
        { width: 360, before: [], after: [clip("menu", 100, 130)] },
        {
          width: 412,
          before: [clip("menu", 120, 130)],
          after: [clip("menu", 118, 130)],
        },
        { width: 500, before: [], after: [clip("menu", 129, 131)] },
      ])
    ).toEqual(["menu | 360px (130 in 100), 500px (131 in 129)"])
  })

  it("counts boxes that look the same instead of hiding one behind another", () => {
    expect(
      clipsOnlyAfter([
        {
          width: 360,
          before: [clip("card", 80, 90)],
          after: [clip("card", 80, 90), clip("card", 70, 90)],
        },
      ])
    ).toEqual(["card | 360px (90 in 70)"])
  })

  it("says nothing when a box is no longer cut", () => {
    expect(
      clipsOnlyAfter([{ width: 360, before: [clip("a", 1, 9)], after: [] }])
    ).toEqual([])
  })
})

describe("readReferenceFaults", () => {
  beforeEach(() => {
    document.body.innerHTML = ""
  })

  it("names each id used more than once, once", () => {
    document.body.innerHTML = `<i id="a"></i><i id="a"></i><i id="a"></i><i id="b"></i>`
    expect(readReferenceFaults().duplicateIds).toEqual(["a"])
  })

  it("does not count an id inside a template that is not drawn", () => {
    document.body.innerHTML = `<i id="a"></i><template><i id="a"></i></template>`
    expect(readReferenceFaults().duplicateIds).toEqual([])
  })

  it("does not take two empty ids for one name", () => {
    document.body.innerHTML = `<i id=""></i><i id=""></i>`
    expect(readReferenceFaults().duplicateIds).toEqual([])
  })

  it("names the use elements that point at nothing", () => {
    document.body.innerHTML = `<svg>
      <symbol id="있음"></symbol><symbol id="x"></symbol>
      <use href="#x"/><use xlink:href="#x"/><use href="#%EC%9E%88%EC%9D%8C"/>
      <g data-pv-zone="icons"><use href="#gone"/></g><use xlink:href="#lost"/><use/><use href="#"/>
      <use href="#%"/>
    </svg>`
    expect(readReferenceFaults().brokenUses).toEqual([
      "#gone (icons)",
      "#lost (outside the zones)",
      "(no href) (outside the zones)",
      "# (outside the zones)",
      "#% (outside the zones)",
    ])
  })
})
