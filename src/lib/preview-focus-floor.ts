import { JSDOM } from "jsdom"
import { isImageRole } from "./aria-role"
import { FOCUS_MARK_ATTR } from "./preview-standard"

// A checkbox or radio a preview draws itself hides its real input, and the
// browser rings the input it hid, so a keyboard visitor sees no focus. Such an
// input needs one of two rings (ADR 0015, 직접 조작):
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
// a rule on that next element still owes the mark. It is read from the rule's
// selector alone, not from what it draws, and only from top-level style rules
// (and those inside `@media` and the like), not from rules nested inside a
// style rule; a selector list is split at its top-level commas, counting
// parentheses only. A rule it cannot read counts for nothing, so the check
// fails a preview it cannot read rather than passing it.
// Rules under a media list that holds in forced colours only are left out,
// since they give the ordinary screen no focus. A query with a `not` in it is
// taken to reach the ordinary screen, whatever it negates.
// Hidden means one of the two ways the previews hide an input, measured with
// jsdom on both rendered halves: `opacity: 0`, or `position: absolute` at a
// width of 1px or less. An input hidden any other way, or by styles jsdom does
// not apply, is not checked. Inputs inside a picture (an image role) are a
// screen reproduction, not a control, and are left alone.
//
// The preview standard reports what this finds (`standard-focus-floor`).
// `preview-halves.ts` calls it, because it needs jsdom, which the validator's
// own modules keep out.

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

// Whether a media list holds in forced colours only, so that the ordinary screen
// never gets its rules.
const onlyForcedColours = (media: MediaList): boolean =>
  media.mediaText
    .split(",")
    .every(
      (query) =>
        /\(\s*forced-colors\s*(?::\s*active\s*)?\)/i.test(query) &&
        !/\bnot\b/i.test(query)
    )

function focusSelectors(document: Document): Array<string> {
  const out: Array<string> = []
  const walk = (rules: CSSRuleList): void => {
    for (const rule of rules) {
      const text = (rule as CSSStyleRule).selectorText
      if (typeof text === "string") {
        if (text.includes(":focus-visible")) out.push(...selectorsOf(text))
      } else if ("cssRules" in rule) {
        if ("media" in rule && onlyForcedColours(rule.media as MediaList))
          continue
        walk((rule as CSSGroupingRule).cssRules)
      }
    }
  }
  for (const sheet of document.styleSheets)
    if (!onlyForcedColours(sheet.media)) walk(sheet.cssRules)
  return out
}

function inPicture(el: Element): boolean {
  for (let at: Element | null = el; at !== null; at = at.parentElement)
    if (isImageRole(at.getAttribute("role") ?? undefined)) return true
  return false
}

function labelOf(input: HTMLInputElement): string {
  if (input.name !== "") return `name=${input.name}`
  if (input.id !== "") return `id=${input.id}`
  if (input.className !== "") return `class=${input.className}`
  return `type=${input.type}`
}

/** The hidden inputs of one rendered half that get neither ring. */
export function unringedInputs(html: string): Array<string> {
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
    out.push(labelOf(input))
  }
  return out
}
