import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { readFrontmatter } from "./frontmatter"

// A value quoted in the body fence and quoted again on its way into the
// frontmatter keeps a literal quote at each end — `"…"` where the CSS wants
// `…`. Nothing else catches it: the result is still valid YAML, `fontFamily` is
// not a sidecar field, and the spec linter does not judge font-stack contents.

const QUOTE = String.fromCharCode(34)
const SERVICES = path.resolve(process.cwd(), "services")

// eslint-disable-next-line no-restricted-syntax -- Parsed YAML is untyped at this boundary.
function scalars(value: unknown, out: Array<string>): void {
  if (typeof value === "string") {
    out.push(value)
    return
  }
  if (value && typeof value === "object") {
    for (const inner of Object.values(value)) scalars(inner, out)
  }
}

// A quote at each end marks a value wrapped twice, unless the value is a CSS
// font stack whose first and last families are both quoted names.
const FONT_STACK = /^"[^"]+"(?:\s*,\s*(?:"[^"]+"|[^",]+))+$/

function isDoublyWrapped(value: string): boolean {
  return (
    value.length > 1 &&
    value.startsWith(QUOTE) &&
    value.endsWith(QUOTE) &&
    !FONT_STACK.test(value)
  )
}

describe("isDoublyWrapped", () => {
  it.each([
    [`"Pretendard"`, true],
    [`"Pretendard, sans-serif"`, true],
    [`""Pretendard Variable", sans-serif"`, true],
    [`""Pretendard Variable", "Noto Color Emoji""`, true],
    [`"Pretendard Variable", sans-serif`, false],
    [`"Pretendard Variable", Roboto, "Noto Color Emoji"`, false],
    [`Pretendard`, false],
  ])("reads %s as %s", (value, expected) => {
    expect(isDoublyWrapped(value)).toBe(expected)
  })
})

describe("committed frontmatter values", () => {
  const files = fs
    .readdirSync(SERVICES)
    .filter((f) => f.endsWith(".md"))
    .sort()

  it.each(files)("%s carries no doubly-wrapped scalar", (file) => {
    const raw = fs.readFileSync(path.join(SERVICES, file), "utf-8")
    const read = readFrontmatter(raw)
    expect(read.ok, `${file} does not read`).toBe(true)
    const values: Array<string> = []
    for (const key of read.ok ? read.keys : []) scalars(key.value, values)
    expect(values.filter(isDoublyWrapped)).toEqual([])
  })
})
