import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"
import { readPreviewHalves } from "./preview-halves"
import { FOCUS_MARK_ATTR } from "./preview-standard"

// A checkbox or radio a preview draws itself hides its real input, and the
// browser rings the input it hid, so a keyboard visitor sees no focus. The
// frame rings the element marked as the drawn mark instead
// (`FOCUS_MARK_SELECTOR` in preview-standard.ts), and only where the preview
// marks it: this holds every shipped preview to marking it. Whether an input
// is hidden is read from the styles a browser would apply, measured with
// jsdom on both rendered halves.

const ROOT = fileURLToPath(new URL("../..", import.meta.url))
const PREVIEW = join(ROOT, "public", "preview")

/**
 * The hidden inputs that need no mark, by `slug: name` or `slug: class`, with
 * the reason. Each draws its control as more than the element right after
 * the input (the whole label, a dot elsewhere in the cell) and gives that
 * drawing a focus style of its own. Held exactly: a key that matches no
 * hidden input fails too.
 */
const UNMARKED: ReadonlyMap<string, string> = new Map([
  [
    "banksalad: name=hv",
    "the dots that stand for the inputs are labels after the whole set, ringed by the preview's own focus rule",
  ],
  [
    "zigbang: name=tile",
    "the whole tile is the control and the preview rings it on focus",
  ],
  [
    "zigbang: name=sort",
    "the whole list row is the control and the preview rings it on focus",
  ],
])

function slugs(): Array<string> {
  if (!existsSync(PREVIEW)) return []
  return readdirSync(PREVIEW, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
    .sort()
}

/** The hidden inputs of one rendered half whose next element has no mark. */
function unmarked(html: string): Array<string> {
  const { window } = new JSDOM(html)
  const out: Array<string> = []
  const inputs = window.document.querySelectorAll<HTMLInputElement>(
    'body input[type="checkbox"], body input[type="radio"]'
  )
  for (const input of inputs) {
    if (input.closest('[role="img"]') !== null) continue
    const style = window.getComputedStyle(input)
    const hidden =
      style.opacity === "0" ||
      (style.position === "absolute" && Number.parseFloat(style.width) <= 1)
    if (!hidden) continue
    if (input.nextElementSibling?.hasAttribute(FOCUS_MARK_ATTR) === true)
      continue
    out.push(
      input.name !== "" ? `name=${input.name}` : `class=${input.className}`
    )
  }
  return out
}

describe("the drawn mark of a hidden checkbox or radio — shipped previews", () => {
  const all = slugs()

  it("finds previews to check", () => {
    expect(all.length).toBeGreaterThan(0)
  })

  for (const slug of all)
    it(`${slug}: marks the element right after every hidden input ${FOCUS_MARK_ATTR}, but the listed ones`, () => {
      const halves = readPreviewHalves(join(PREVIEW, slug))
      if (halves === null) throw new Error(`${slug}: no usable preview layout`)
      const found = new Set(
        [halves.light, halves.dark].flatMap((half) =>
          unmarked(half).map((id) => `${slug}: ${id}`)
        )
      )
      const listed = [...UNMARKED.keys()].filter((key) =>
        key.startsWith(`${slug}: `)
      )
      expect([...found].sort()).toEqual(listed.sort())
    }, 30_000)

  it("lists only previews that exist", () => {
    const stale = [...UNMARKED.keys()].filter(
      (key) => !all.includes(key.slice(0, key.indexOf(":")))
    )
    expect(stale).toEqual([])
  })
})
