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
// The second counts only when this input's focus makes the rule pick an
// element it does not pick anyway, other than the one right after the input:
// a rule on that next element still owes the mark. It
// is read from the rule's selector alone, not from what it draws, and only
// from top-level style rules (and those inside `@media` and the like), not
// from rules nested inside a style rule; a selector list is split at its
// top-level commas, counting parentheses only. A rule it cannot read counts
// for nothing, so the check fails a preview it cannot read rather than passing
// it.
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

/** Every element `selector` picks inside `root`, none for one jsdom cannot read. */
function pick(root: ParentNode, selector: string): Array<Element> {
  try {
    return [...root.querySelectorAll(selector)]
  } catch {
    return []
  }
}

/**
 * Whether `selector` is the preview's own ring for a drawing the frame cannot
 * reach. The rule is read as if this input alone had focus: every
 * `:focus-visible` in it is replaced by a probe set on this input only, and it
 * counts when it then picks an element it did not pick without the probe,
 * other than the input itself and the one right after it. A rule on that next
 * element is no excuse for a missing mark.
 */
function ringsBeyondNext(input: Element, selector: string): boolean {
  if (!selector.includes(":focus-visible")) return false
  const probe = selector.replaceAll(":focus-visible", "[data-focus-probe]")
  const document = input.ownerDocument
  // What the rule picks with no input focused is not this input's ring.
  const unfocused = new Set(pick(document, probe))
  input.setAttribute("data-focus-probe", "")
  const reached = pick(document, probe)
  input.removeAttribute("data-focus-probe")
  const next = input.nextElementSibling
  return reached.some((el) => !unfocused.has(el) && el !== input && el !== next)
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
    if (own.some((selector) => ringsBeyondNext(input, selector))) continue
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

  it("stops a :has rule keyed on another input", () => {
    expect(
      unringed(
        doc(
          '<label class="tile"><input class="i" type="radio" name="t"><span>t</span></label>',
          ".tile:has(.other:focus-visible) { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=t"])
  })

  it("stops a rule leading from another input", () => {
    expect(
      unringed(
        doc(
          '<input id="h1" type="radio" name="h"><div class="stage"><label for="h1" class="dot"></label></div>',
          ".other:focus-visible ~ .stage .dot { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=h"])
  })

  it("stops a rule of its own on the element right after the input, which owes the mark", () => {
    expect(
      unringed(
        doc(
          '<label><input class="i" type="checkbox" name="a"><span class="box"></span></label>',
          ".i:focus-visible + span { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=a"])
    expect(
      unringed(
        doc(
          '<label class="cb"><input type="checkbox" name="b"><span class="box"></span></label>',
          ".cb:has(input:focus-visible) .box { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=b"])
  })

  it("reads a sibling rule from this input, not from another one it also fits", () => {
    expect(
      unringed(
        doc(
          '<label><input class="i" type="checkbox" name="a"><span></span></label>' +
            '<label><input class="i" type="checkbox" name="b"><span></span></label>',
          ".i:focus-visible + span { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=a", "name=b"])
  })

  it("reads the whole rule, not its last part: an ancestor it does not have stops it", () => {
    expect(
      unringed(
        doc(
          '<label class="tile"><input class="i" type="radio" name="t"><span>t</span></label>',
          ".nope .tile:has(.i:focus-visible) { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=t"])
  })

  it("counts only what this input's focus adds, not what the rule picks anyway", () => {
    for (const css of [":is(.x, .i:focus-visible) .y { outline: 2px solid; }"])
      expect(
        unringed(
          doc(
            '<div class="x"><span class="y"></span></div><label><input class="i" type="radio" name="t"><span>t</span></label>',
            css
          )
        )
      ).toEqual(["name=t"])
    expect(
      unringed(
        doc(
          '<input class="i" type="radio" name="a"><input class="i" type="radio" name="b"><div class="x"><span class="y"></span></div>',
          ".i:not(:focus-visible) ~ .x .y { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=a", "name=b"])
  })

  it("reads each selector of a list apart, so one with no focus excuses nothing", () => {
    expect(
      unringed(
        doc(
          '<div class="x"><span class="y"></span></div><label><input class="i" type="radio" name="t"><span>t</span></label>',
          ".x .y, .zzz:focus-visible { outline: 2px solid; }"
        )
      )
    ).toEqual(["name=t"])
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
