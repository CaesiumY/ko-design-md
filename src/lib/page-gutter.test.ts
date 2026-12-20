import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// A centred page container is a class list with `mx-auto` and a `max-w-*`
// width. Its side padding comes from `--page-gutter` (src/styles.css), so
// every page frame moves together when the value changes. A breakpoint may
// still override it (`sm:px-4` on the narrow reading pages).
const GUTTER = "px-(--page-gutter)"
const OWN_SIDE_PADDING = /^-?(px|pl|pr|ps|pe)-/

function findGutterViolations(source: string): Array<string> {
  const violations: Array<string> = []
  for (const [, classes = ""] of source.matchAll(/className="([^"]*)"/g)) {
    const tokens = classes.split(/\s+/)
    const centred =
      tokens.includes("mx-auto") && tokens.some((t) => t.startsWith("max-w-"))
    if (!centred) continue
    const own = tokens.filter((t) => OWN_SIDE_PADDING.test(t) && t !== GUTTER)
    if (!tokens.includes(GUTTER) || own.length > 0) violations.push(classes)
  }
  return violations
}

describe("findGutterViolations", () => {
  it("passes a centred container that reads the shared gutter", () => {
    const source = `<div className="mx-auto max-w-[1400px] ${GUTTER} pb-32">`
    expect(findGutterViolations(source)).toEqual([])
  })

  it("passes a breakpoint override of the shared gutter", () => {
    const source = `<section className="mx-auto max-w-2xl ${GUTTER} sm:px-4">`
    expect(findGutterViolations(source)).toEqual([])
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
  const files = execFileSync("git", ["ls-files", "src/**/*.tsx"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)

  it("finds the page containers it guards", () => {
    const withGutter = files.filter((f) =>
      readFileSync(f, "utf8").includes(GUTTER)
    )
    expect(withGutter.length).toBeGreaterThanOrEqual(5)
  })

  it.each(files)(
    "%s sets page side padding only through --page-gutter",
    (f) => {
      expect(findGutterViolations(readFileSync(f, "utf8"))).toEqual([])
    }
  )
})
