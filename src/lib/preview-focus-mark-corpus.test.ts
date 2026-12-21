import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"
import { isImageRole } from "./aria-role"
import { readPreviewHalves } from "./preview-halves"
import { FOCUS_MARK_ATTR } from "./preview-standard"

// A checkbox or radio a preview draws itself hides its real input, and the
// browser rings the input it hid, so a keyboard visitor sees no focus. Every
// shipped preview gives such an input one of two rings (ADR 0015, 직접 조작):
//
// - the frame's, by marking the element right after the input
//   `data-pv-mark` (`FOCUS_MARK_SELECTOR` in preview-standard.ts);
// - its own, for a drawing the frame cannot reach (a whole tile or row, a
//   mark reached by `for`): a `:focus-visible` rule keyed on that input,
//   either `.tile:has(.input:focus-visible)` on an ancestor of it or
//   `#input:focus-visible ~ …` leading from it to another element.
//
// The second is read from the rule's selector alone, not from what it draws.
// Hidden means one of the two ways the previews hide an input, measured with
// jsdom on both rendered halves: `opacity: 0`, or `position: absolute` at a
// width of 1px or less. An input hidden any other way, or by styles jsdom does
// not apply, is not checked. Inputs inside a picture (an image role) are a
// screen reproduction, not a control, and are left alone.

const ROOT = fileURLToPath(new URL("../..", import.meta.url))
const PREVIEW = join(ROOT, "public", "preview")

function slugs(): Array<string> {
  if (!existsSync(PREVIEW)) return []
  return readdirSync(PREVIEW, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
    .sort()
}

/** A selector list split at its top-level commas. */
function selectorsOf(list: string): Array<string> {
  const out: Array<string> = []
  let depth = 0
  let start = 0
  for (let i = 0; i < list.length; i++) {
    const c = list[i]
    if (c === "(") depth++
    else if (c === ")") depth--
    else if (c === "," && depth === 0) {
      out.push(list.slice(start, i).trim())
      start = i + 1
    }
  }
  out.push(list.slice(start).trim())
  return out
}

/** The last compound selector of `text`, after its last combinator. */
function lastCompound(text: string): string {
  const parts = text.split(/[\s>+~(]+/).filter((p) => p !== "")
  return parts.at(-1) ?? ""
}

/** Whether `el` matches `selector`, false for one jsdom cannot read. */
function matches(el: Element, selector: string): boolean {
  if (selector === "") return false
  try {
    return el.matches(selector)
  } catch {
    return false
  }
}

/** Whether `selector` rings a drawing for `input` on its focus (see above). */
function ringsFor(input: Element, selector: string): boolean {
  const has = /([^\s>+~,()]+):has\(([^()]*):focus-visible\)/.exec(selector)
  if (has !== null) {
    let ancestor: Element | null = null
    try {
      ancestor = input.parentElement?.closest(lastCompound(has[1])) ?? null
    } catch {
      ancestor = null
    }
    return ancestor !== null && matches(input, lastCompound(has[2]))
  }
  const at = selector.indexOf(":focus-visible")
  if (at < 0) return false
  const rest = selector.slice(at + ":focus-visible".length)
  return (
    /^\s*[~+]/.test(rest) && matches(input, lastCompound(selector.slice(0, at)))
  )
}

/** Every selector of the document's own style rules that names a focus. */
function focusSelectors(document: Document): Array<string> {
  const out: Array<string> = []
  const walk = (rules: CSSRuleList): void => {
    for (const rule of rules) {
      const text = (rule as CSSStyleRule).selectorText
      if (typeof text === "string") {
        if (text.includes(":focus-visible")) out.push(...selectorsOf(text))
      } else if ("cssRules" in rule) {
        walk((rule as CSSGroupingRule).cssRules)
      }
    }
  }
  for (const sheet of document.styleSheets) walk(sheet.cssRules)
  return out
}

/** Whether `el` or an ancestor of it is one picture. */
function inPicture(el: Element): boolean {
  for (let at: Element | null = el; at !== null; at = at.parentElement)
    if (isImageRole(at.getAttribute("role") ?? undefined)) return true
  return false
}

/** The hidden inputs of one rendered half that get neither ring. */
function unringed(html: string): Array<string> {
  const { window } = new JSDOM(html)
  const { document } = window
  const own = focusSelectors(document)
  const out: Array<string> = []
  const inputs = document.querySelectorAll<HTMLInputElement>(
    'body input[type="checkbox"], body input[type="radio"]'
  )
  for (const input of inputs) {
    if (inPicture(input)) continue
    const style = window.getComputedStyle(input)
    const hidden =
      style.opacity === "0" ||
      (style.position === "absolute" && Number.parseFloat(style.width) <= 1)
    if (!hidden) continue
    if (input.nextElementSibling?.hasAttribute(FOCUS_MARK_ATTR) === true)
      continue
    if (own.some((selector) => ringsFor(input, selector))) continue
    out.push(
      input.name !== "" ? `name=${input.name}` : `class=${input.className}`
    )
  }
  return out
}

describe("the focus ring of a hidden checkbox or radio — shipped previews", () => {
  const all = slugs()

  it("finds previews to check", () => {
    expect(all.length).toBeGreaterThan(0)
  })

  for (const slug of all)
    it(`${slug}: rings every hidden input, by ${FOCUS_MARK_ATTR} or a focus rule of its own`, () => {
      const halves = readPreviewHalves(join(PREVIEW, slug))
      if (halves === null) throw new Error(`${slug}: no usable preview layout`)
      const found = new Set(
        [halves.light, halves.dark].flatMap((half) => unringed(half))
      )
      expect([...found].sort()).toEqual([])
    }, 30_000)
})

describe("reading which ring a hidden input gets", () => {
  const doc = (body: string, css: string): string =>
    `<!doctype html><html><head><style>input { position: absolute; opacity: 0; } ${css}</style></head><body>${body}</body></html>`

  it("stops a hidden input with no mark and no rule of its own", () => {
    expect(
      unringed(
        doc('<label><input type="checkbox" name="a"><span></span></label>', "")
      )
    ).toEqual(["name=a"])
  })

  it("passes a mark right after the input", () => {
    expect(
      unringed(
        doc(
          '<label><input type="checkbox" name="a"><span data-pv-mark></span></label>',
          ""
        )
      )
    ).toEqual([])
  })

  it("passes a tile ringed by :has on an ancestor", () => {
    expect(
      unringed(
        doc(
          '<label class="tile"><input class="i" type="radio" name="t"><span>t</span></label>',
          ".tile:has(.i:focus-visible) { outline: 2px solid; }"
        )
      )
    ).toEqual([])
  })

  it("stops a :has rule whose ancestor does not hold the input", () => {
    expect(
      unringed(
        doc(
          '<div class="tile"></div><label><input class="i" type="radio" name="t"><span>t</span></label>',
          ".tile:has(.i:focus-visible) { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=t"])
  })

  it("passes a rule leading from the input to another element", () => {
    expect(
      unringed(
        doc(
          '<input id="h1" type="radio" name="h"><div class="stage"><label for="h1" class="dot"></label></div>',
          "#h1:focus-visible ~ .stage .dot { outline: 2px solid; }"
        )
      )
    ).toEqual([])
  })

  it("stops a rule that styles only the hidden input itself", () => {
    expect(
      unringed(
        doc(
          '<input id="h1" type="radio" name="h"><span></span>',
          "#h1:focus-visible { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=h"])
  })

  it("leaves an input inside a picture alone, by any image role", () => {
    expect(
      unringed(
        doc(
          '<div role="graphics-document image"><input type="checkbox" name="a"><span></span></div>',
          ""
        )
      )
    ).toEqual([])
  })
})
