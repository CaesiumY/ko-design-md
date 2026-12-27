import { runInNewContext } from "node:vm"
import { describe, expect, it } from "vitest"
import { clipRules, evaluateWithClipRules } from "./clip-rules"
import type { ClipRules } from "./clip-rules"

const styleOf = (values: Record<string, string>) => ({
  getPropertyValue: (name: string) => values[name] ?? "",
})

describe("containsPaint", () => {
  it.each([
    [{ contain: "paint" }, true],
    [{ contain: "strict" }, true],
    [{ contain: "content" }, true],
    [{ contain: "layout paint" }, true],
    [{ contain: "none" }, false],
    [{ contain: "layout" }, false],
    [{ contain: "size style" }, false],
    [{ "content-visibility": "auto" }, true],
    [{ "content-visibility": "hidden" }, true],
    [{ "content-visibility": "visible" }, false],
    [{}, false],
  ])("%o is %s", (values, contains) => {
    expect(clipRules().containsPaint(styleOf(values))).toBe(contains)
  })
})

describe("cutsOverflow", () => {
  it.each([
    [{ "overflow-x": "hidden", "overflow-y": "hidden" }, true],
    [{ "overflow-x": "clip", "overflow-y": "visible" }, true],
    [{ "overflow-x": "visible", "overflow-y": "clip" }, true],
    [{ "overflow-x": "auto", "overflow-y": "scroll" }, true],
    [{ "overflow-x": "visible", "overflow-y": "visible" }, false],
    [{}, false],
  ])("%o is %s", (values, cuts) => {
    expect(clipRules().cutsOverflow(styleOf(values))).toBe(cuts)
  })
})

describe("placesBox", () => {
  const places = (
    values: Record<string, string>,
    position: string,
    options = {}
  ) => clipRules(options).placesBox(styleOf(values), position)

  it.each(["static", "relative", "sticky"])(
    "a %s box is placed in its parent, whatever the parent is",
    (position) => {
      expect(places({}, position)).toBe(true)
    }
  )

  it.each(["relative", "absolute", "sticky"])(
    "a %s ancestor places an absolute box and not a fixed one",
    (position) => {
      expect(places({ position }, "absolute")).toBe(true)
      expect(places({ position }, "fixed")).toBe(false)
    }
  )

  it.each<Record<string, string>>([
    { transform: "matrix(1, 0, 0, 1, 0, 0)" },
    { translate: "0px" },
    { rotate: "10deg" },
    { scale: "2" },
    { filter: "blur(1px)" },
    { "backdrop-filter": "blur(1px)" },
    { perspective: "10px" },
    { "transform-style": "preserve-3d" },
    { contain: "paint" },
    { contain: "strict" },
    { contain: "content" },
    { contain: "layout" },
    { "content-visibility": "auto" },
    { "will-change": "transform" },
    { "will-change": "opacity, translate" },
    { "will-change": "rotate" },
    { "will-change": "scale" },
    { "will-change": "filter" },
    { "will-change": "perspective" },
    { "will-change": "contain" },
    { "will-change": "backdrop-filter" },
    { "will-change": "transform-style" },
    { "will-change": "-webkit-transform" },
  ])("%o places absolute and fixed boxes", (values) => {
    expect(places(values, "absolute")).toBe(true)
    expect(places(values, "fixed")).toBe(true)
  })

  it.each<Record<string, string>>([
    {},
    { position: "static" },
    {
      transform: "none",
      translate: "none",
      rotate: "none",
      scale: "none",
      filter: "none",
      "backdrop-filter": "none",
      perspective: "none",
    },
    { "transform-style": "flat" },
    { contain: "size" },
    { contain: "style" },
    { "content-visibility": "visible" },
    { "will-change": "opacity" },
    { "will-change": "transform-origin" },
    { "will-change": "opacity, perspective-origin" },
    { "will-change": "contain-intrinsic-size" },
    { "overflow-x": "hidden", "overflow-y": "hidden" },
  ])("%o places neither", (values) => {
    expect(places(values, "absolute")).toBe(false)
    expect(places(values, "fixed")).toBe(false)
  })

  it.each<[Record<string, string>, boolean]>([
    [{ "container-type": "size" }, true],
    [{ "container-type": "inline-size" }, true],
    [{ "container-type": "normal" }, false],
    [{ "will-change": "transform-origin" }, true],
    [{ "will-change": "container-type" }, true],
    [{ "will-change": "opacity" }, false],
  ])("%o counts only with the loose rules: %s", (values, whenLoose) => {
    expect(places(values, "fixed")).toBe(false)
    expect(places(values, "fixed", { loose: true })).toBe(whenLoose)
  })
})

describe("evaluateWithClipRules", () => {
  // The bare context has nothing of this module in it, as a page has not.
  const page = {
    evaluate: <T>(source: string): Promise<T> =>
      Promise.resolve(
        runInNewContext(source, { __name: <TFn>(fn: TFn): TFn => fn }) as T
      ),
  }

  it("runs the function with every rule, from source text alone", async () => {
    const read = (rules: ClipRules) => {
      const style = {
        getPropertyValue: (name: string) =>
          name === "contain" ? "paint" : "visible",
      }
      return [
        rules.containsPaint(style),
        rules.cutsOverflow(style),
        rules.placesBox(style, "fixed"),
      ]
    }
    expect(await evaluateWithClipRules(page, read)).toEqual([true, false, true])
  })

  it("carries the options along", async () => {
    const read = (rules: ClipRules) =>
      rules.placesBox(
        {
          getPropertyValue: (name: string) =>
            name === "container-type" ? "size" : "",
        },
        "fixed"
      )
    expect(await evaluateWithClipRules(page, read)).toBe(false)
    expect(await evaluateWithClipRules(page, read, { loose: true })).toBe(true)
  })
})
