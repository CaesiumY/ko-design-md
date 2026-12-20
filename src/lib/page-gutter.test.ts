import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// A centred page container is a class list with `mx-auto` and a `max-w-*`
// width. Its base side padding comes only from `--page-gutter`
// (src/styles.css). The one breakpoint override allowed is `sm:px-4`, and
// only on frames whose every width is listed below (`max-w-2xl` standing
// pages, `max-w-6xl` 404): they stay at 16px from 640px up and do not follow
// the variable's sm value. Any other frame taking it drifts from the rest.
// Not checked: classes outside `className="…"` literals (`cn(…)`, `{"…"}`,
// template literals) and paddings that are not px/pl/pr/ps/pe, such as `p-4`,
// `!px-4` or `[padding-inline:1rem]`.
const GUTTER = "px-(--page-gutter)"
const SM_OVERRIDE = "sm:px-4"
const SM_OVERRIDE_WIDTHS = new Set(["max-w-2xl", "max-w-6xl"])
const SIDE_PADDING = /^-?(px|pl|pr|ps|pe)-/

function findGutterViolations(source: string): Array<string> {
  const violations: Array<string> = []
  for (const [, classes = ""] of source.matchAll(/className="([^"]*)"/g)) {
    const tokens = classes.split(/\s+/)
    const widths = tokens
      .map((t) => t.slice(t.lastIndexOf(":") + 1))
      .filter((t) => t.startsWith("max-w-"))
    if (!tokens.includes("mx-auto") || widths.length === 0) continue
    const overridable = widths.every((w) => SM_OVERRIDE_WIDTHS.has(w))
    const stray = tokens.filter((t) => {
      const base = t.slice(t.lastIndexOf(":") + 1)
      if (!SIDE_PADDING.test(base) || t === GUTTER) return false
      return !(overridable && t === SM_OVERRIDE)
    })
    if (!tokens.includes(GUTTER) || stray.length > 0) violations.push(classes)
  }
  return violations
}

describe("findGutterViolations", () => {
  it("passes a centred container that reads the shared gutter", () => {
    const source = `<div className="mx-auto max-w-[1400px] ${GUTTER} pb-32">`
    expect(findGutterViolations(source)).toEqual([])
  })

  it("passes sm:px-4 on the standing page and 404 widths", () => {
    const source = [
      `<section className="mx-auto max-w-2xl ${GUTTER} sm:px-4">`,
      `<section className="mx-auto max-w-6xl ${GUTTER} sm:px-4">`,
    ].join("\n")
    expect(findGutterViolations(source)).toEqual([])
  })

  it("blocks sm:px-4 on any other width, such as a 1400px site frame", () => {
    const source = `<div className="mx-auto max-w-[1400px] ${GUTTER} sm:px-4">`
    expect(findGutterViolations(source)).toHaveLength(1)
  })

  it("blocks sm:px-4 on a frame that widens at a breakpoint", () => {
    const source = `<section className="mx-auto max-w-2xl lg:max-w-[1400px] ${GUTTER} sm:px-4">`
    expect(findGutterViolations(source)).toHaveLength(1)
  })

  it("blocks any other breakpoint override of the side padding", () => {
    const source = [
      `<section className="mx-auto max-w-2xl ${GUTTER} sm:px-12">`,
      `<div className="mx-auto max-w-6xl ${GUTTER} lg:pl-0">`,
    ].join("\n")
    expect(findGutterViolations(source)).toHaveLength(2)
  })

  it("blocks a centred container with its own side padding", () => {
    const source = `<section className="mx-auto max-w-6xl px-4 py-24">`
    expect(findGutterViolations(source)).toEqual([
      "mx-auto max-w-6xl px-4 py-24",
    ])
  })

  it("blocks own padding next to the shared gutter", () => {
    const source = `<div className="mx-auto max-w-[1400px] ${GUTTER} pl-2">`
    expect(findGutterViolations(source)).toHaveLength(1)
  })

  it("ignores containers that are not centred page frames", () => {
    const source = `<div className="mx-auto px-4"><p className="max-w-md px-3">`
    expect(findGutterViolations(source)).toEqual([])
  })
})

describe("page containers in src/", () => {
  // `:(glob)` makes `**` match zero or more directories; a plain pathspec
  // would skip files directly under src/.
  const files = execFileSync("git", ["ls-files", ":(glob)src/**/*.tsx"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)

  it("reads files directly under src/ as well as nested ones", () => {
    expect(files).toContain("src/router.tsx")
    expect(files).toContain("src/routes/__root.tsx")
  })

  it("finds the page containers it guards", () => {
    const withGutter = files.filter((f) =>
      readFileSync(f, "utf8").includes(GUTTER)
    )
    expect(withGutter.length).toBeGreaterThanOrEqual(5)
  })

  it.each(files)(
    "%s gives page frames their base side padding through --page-gutter",
    (f) => {
      expect(findGutterViolations(readFileSync(f, "utf8"))).toEqual([])
    }
  )
})
