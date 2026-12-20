import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// A centred page container is a class list with `mx-auto` and a `max-w-*`
// width. Its base side padding comes only from `--page-gutter`
// (src/styles.css). The one breakpoint override allowed, on any frame, is
// `sm:px-4`; today the standing pages and 404 use it to stay at 16px from
// 640px up, so they do not follow a change to the variable's sm value.
// Not checked: classes outside `className="…"` literals (`cn(…)`, `{"…"}`,
// template literals) and paddings that are not px/pl/pr/ps/pe, such as `p-4`,
// `!px-4` or `[padding-inline:1rem]`.
const GUTTER = "px-(--page-gutter)"
const ALLOWED_OVERRIDES = new Set(["sm:px-4"])
const SIDE_PADDING = /^-?(px|pl|pr|ps|pe)-/

function findGutterViolations(source: string): Array<string> {
  const violations: Array<string> = []
  for (const [, classes = ""] of source.matchAll(/className="([^"]*)"/g)) {
    const tokens = classes.split(/\s+/)
    const centred =
      tokens.includes("mx-auto") && tokens.some((t) => t.startsWith("max-w-"))
    if (!centred) continue
    const stray = tokens.filter((t) => {
      const base = t.slice(t.lastIndexOf(":") + 1)
      if (!SIDE_PADDING.test(base) || t === GUTTER) return false
      return !ALLOWED_OVERRIDES.has(t)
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

  it("passes the one allowed override, sm:px-4", () => {
    const source = `<section className="mx-auto max-w-2xl ${GUTTER} sm:px-4">`
    expect(findGutterViolations(source)).toEqual([])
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
