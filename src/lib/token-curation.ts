import { defined } from "./defined"
import type { ColorToken } from "./content-types"

// Colors lead with a signature palette instead of an exhaustive dump: brand and accent hues stay
// visible while grayscale ramps, alpha overlays and non-anchor scale steps collapse behind a
// disclosure. The full palette stays intact in the sidecar / DESIGN.md.
const COLORS_CAP = 16
const COLORS_FALLBACK = 8
const NEUTRAL_CHROMA = 0.04

// An overflow of MIN_COLLAPSE or fewer isn't worth a disclosure — shown inline.
// Shared by color curation here and the flat type/spacing/radius collapse.
export const MIN_COLLAPSE = 6

/**
 * Chroma of a color value. oklch / lch carry chroma directly as the 2nd
 * component; oklab carries Cartesian a/b axes, so its chroma is hypot(a, b) —
 * the bare 2nd component (a) would misread a b-dominant hue as neutral. Non-LCh
 * values (hex, rgb, named) read as chromatic.
 */
export function colorChroma(value: string): number {
  const lch = value.match(/^(?:oklch|lch)\(\s*[\d.]+%?\s+([+-]?[\d.]+)/i)
  if (lch) return Number(lch[1])
  const lab = value.match(
    /^oklab\(\s*[\d.]+%?\s+([+-]?[\d.]+)\s+([+-]?[\d.]+)/i
  )
  if (lab) return Math.hypot(Number(lab[1]), Number(lab[2]))
  return 1
}

/**
 * Semi-transparent (`oklch(... / a)`) — an overlay/scrim, not a signature hue.
 *
 * Both CSS alpha spellings count: entries write `%` alpha (yeogi, class101), and an overlay
 * read as opaque takes a visible-palette slot a brand hue should have.
 */
export function isAlphaColor(value: string): boolean {
  return /\/\s*[\d.]+%?\s*\)/.test(value)
}

/**
 * A numbered scale step (`gray-100`, `blue-500`, `gray-1000`, `mint8`) → {family, step}.
 *
 * The unhyphenated form (baemin `mint8`, greeting `murkyBlue200`) is read too, or each step
 * would count as its own signature colour. Its family must be letters only, so a name that
 * merely ends in a digit after other parts stays out. The name alone does not make it a ramp —
 * `rampMembers` also asks the values.
 */
export function rampStep(
  name: string
): { family: string; step: number } | null {
  const m = name.match(HYPHENATED_STEP) ?? name.match(BARE_STEP)
  if (!m) return null
  return {
    family: defined(m[1], "a ramp step's family"),
    step: Number(defined(m[2], "a ramp step's number")),
  }
}

// \d{1,4} so 4-digit steps (gray-1000, carrot-1000) collapse with their ramp
// instead of reading as a standalone named token.
const HYPHENATED_STEP = /^(.*)-(\d{1,4})$/
const BARE_STEP = /^([a-z][a-zA-Z]*)(\d{1,4})$/
// A pair always moves one way, so the lightness test below says nothing about
// it: zigbang's `red1`/`red2` are an accent and its tint, not a ramp.
const MIN_BARE_RAMP = 3

const OKLCH_LIGHTNESS = /^oklch\(\s*([\d.]+)(%?)/i

function lightness(value: string): number | null {
  const m = value.match(OKLCH_LIGHTNESS)
  if (!m) return null
  return m[2] === "%" ? Number(m[1]) / 100 : Number(m[1])
}

/**
 * Which colours are steps of a numbered ramp, by name → {family, step}.
 *
 * A hyphenated step (`gray-100`) is a ramp step by its name. An unhyphenated one (`mint8`) is
 * one only when its family has at least MIN_BARE_RAMP steps whose lightness moves strictly one
 * way along the step numbers: zigbang numbers each hue's colours without ordering them
 * (`orange1` is its accent, `orange2` the near-white tint), and folding those to a median step
 * would hide the accent behind its tint. A family with an unreadable lightness is not a ramp.
 */
export function rampMembers(
  colors: Array<ColorToken>
): Map<string, { family: string; step: number }> {
  const out = new Map<string, { family: string; step: number }>()
  const bare = new Map<
    string,
    Array<{ name: string; step: number; l: number | null }>
  >()
  for (const c of colors) {
    const hyphenated = c.name.match(HYPHENATED_STEP)
    if (hyphenated) {
      out.set(c.name, {
        family: defined(hyphenated[1], "a ramp step's family"),
        step: Number(defined(hyphenated[2], "a ramp step's number")),
      })
      continue
    }
    const m = c.name.match(BARE_STEP)
    if (!m) continue
    const bareFamily = defined(m[1], "a bare ramp step's family")
    const arr = bare.get(bareFamily) ?? []
    arr.push({
      name: c.name,
      step: Number(defined(m[2], "a bare ramp step's number")),
      l: lightness(c.value),
    })
    bare.set(bareFamily, arr)
  }
  for (const [family, arr] of bare) {
    const ls = [...arr].sort((a, b) => a.step - b.step).map((x) => x.l)
    if (ls.length < MIN_BARE_RAMP || ls.some((l) => l === null)) continue
    const diffs = ls.slice(1).map((l, i) => (l as number) - (ls[i] as number))
    if (!diffs.every((d) => d > 0) && !diffs.every((d) => d < 0)) continue
    for (const x of arr) out.set(x.name, { family, step: x.step })
  }
  return out
}

/**
 * One representative step per numbered ramp family — the step nearest the
 * family's median (≈the 400–500 "base" of a 50→900 scale). The anchor stands in
 * for the whole hue in the signature palette; the rest of the ladder collapses.
 */
export function rampAnchors(colors: Array<ColorToken>): Set<string> {
  return anchorsOf(rampMembers(colors))
}

function anchorsOf(
  members: Map<string, { family: string; step: number }>
): Set<string> {
  const fams = new Map<string, Array<{ name: string; step: number }>>()
  for (const [name, r] of members) {
    const arr = fams.get(r.family) ?? []
    arr.push({ name, step: r.step })
    fams.set(r.family, arr)
  }
  const anchors = new Set<string>()
  for (const arr of fams.values()) {
    const steps = arr.map((x) => x.step).sort((a, b) => a - b)
    const mid = defined(
      steps[Math.floor((steps.length - 1) / 2)],
      "a ramp family's median step"
    )
    let best = defined(arr[0], "a ramp family's first member")
    let bestDist = Infinity
    for (const x of arr) {
      const d = Math.abs(x.step - mid)
      if (d < bestDist) {
        bestDist = d
        best = x
      }
    }
    anchors.add(best.name)
  }
  return anchors
}

/**
 * Split a palette into the signature set (shown) and the long tail (collapsed). A color is
 * signature when it's an opaque, chromatic hue that is either a named token or the single
 * anchor step of its ramp. The set is capped so hue-rich systems stay scannable; a fully
 * neutral palette falls back to its first few swatches so the card never opens empty.
 * Document order is preserved — curators list the hero token first.
 */
export function curateColors(colors: Array<ColorToken>): {
  visible: Array<ColorToken>
  hidden: Array<ColorToken>
} {
  const members = rampMembers(colors)
  const anchors = anchorsOf(members)
  const visible: Array<ColorToken> = []
  const hidden: Array<ColorToken> = []
  for (const c of colors) {
    const ramp = members.get(c.name)
    const signature =
      !isAlphaColor(c.value) &&
      colorChroma(c.value) >= NEUTRAL_CHROMA &&
      !(ramp && !anchors.has(c.name))
    if (signature && visible.length < COLORS_CAP) visible.push(c)
    else hidden.push(c)
  }
  if (visible.length === 0) {
    visible.push(...hidden.splice(0, Math.min(COLORS_FALLBACK, hidden.length)))
  }
  if (hidden.length <= MIN_COLLAPSE) visible.push(...hidden.splice(0))
  return { visible, hidden }
}

// The card filter recognises a dark-theme token two ways:
//   1. name prefix — `dark-` alone: codeit prefixes both palettes (`light-gray-00` /
//      `dark-gray-00`), and `light-` tokens have to survive.
//   2. group heading — a defence for a dark palette written without the prefix under a heading
//      like `## Dark palette`. Only a heading that OPENS with the theme counts: ridi's and
//      banksalad's light role headings mention their dark twins mid-text ("… — dark- 행은 …").
//      A heading that names the theme last (`Semantic alias — Dark`) relies on the prefix.
const DARK_NAME_PREFIX = /^dark-/
const DARK_GROUP = /^\s*(?:dark|다크)(?![a-z])/i

/**
 * The card view is light-only: the sidecar carries both themes (so a token copy reproduces dark
 * mode), but rendering every dark twin would double the list. The extractor stays faithful to
 * the source md; this render-layer filter does the split.
 *
 * The name test is a prefix, not a substring, so a light token that merely contains "dark"
 * (socar's `pressed-dark-regular`) is kept.
 *
 * Generic over the token shape because every category the light-fixed card renders has to come
 * through here: a dark shadow (seed-design `dark-s1`, authored for a dark canvas) on a light
 * tile is as wrong as a dark colour, and per-category copies drift. `group` is optional because
 * only ColorToken carries one.
 */
export function lightTokensOnly<T extends { name: string; group?: string }>(
  tokens: Array<T>
): Array<T> {
  return tokens.filter(
    (t) => !DARK_NAME_PREFIX.test(t.name) && !DARK_GROUP.test(t.group ?? "")
  )
}
