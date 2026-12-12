// Editorial Hangul OG tokens — mirror styles.css `:root` light-theme values.
// Hex equivalents are pre-computed so the card does not depend on how satori
// parses oklch.

export const CANVAS = { width: 1200, height: 630 } as const

export const PADDING_X = 80
export const PADDING_TOP = 60
export const PADDING_BOTTOM = 80

export const COLORS = {
  background: "#ffffff",
  foreground: "#1c1c1c", // oklch(0.12 0 0)
  muted: "#636363", // oklch(0.40 0 0)
  brand: "#d33523", // oklch(0.55 0.22 30) — vermillion
  hairline: "#c8c8c8", // oklch(0.12 0 0 / 0.30) over white
} as const

export const FONT_FAMILY = "SUIT"

export const TYPE = {
  metaCaps: {
    fontSize: 22,
    fontWeight: 500,
    letterSpacing: 4,
    color: COLORS.muted,
    textTransform: "uppercase" as const,
  },
  title: {
    fontSize: 140,
    fontWeight: 900,
    letterSpacing: -8,
    color: COLORS.foreground,
    lineHeight: 0.92,
  },
  titleCompact: {
    fontSize: 108,
    fontWeight: 900,
    letterSpacing: -6,
    color: COLORS.foreground,
    lineHeight: 0.92,
  },
  lede: {
    fontSize: 32,
    fontWeight: 500,
    letterSpacing: -0.5,
    color: COLORS.foreground,
    lineHeight: 1.4,
  },
} as const

// Korean glyphs render ~1.6x wider than lowercase Latin in SUIT Heavy, so CJK
// code points are weighted before the threshold check; otherwise a flat count
// lets titles like "야놀자모텔체크인" (≈ 13 Latin-equiv) overflow the 1040px column.
const TITLE_WIDTH_BUDGET = 14
// A logo beside the title (template.tsx) takes ~159px (mark + 40px gap) of the
// 1040px column, about 15%, so the budget drops by the same share (14 × 0.85 ≈ 12).
const TITLE_WIDTH_BUDGET_WITH_LOGO = 12
const CJK_WIDTH_FACTOR = 1.6

function titleWidthScore(rendered: string): number {
  let score = 0
  for (const ch of rendered) {
    score += /[ㄱ-ㆎ가-힣]/.test(ch) ? CJK_WIDTH_FACTOR : 1
  }
  return score
}

// Picks the compact title size when the weighted width would overflow at 140px.
// Pass `hasLogo` when the brand mark shares the title's row.
export function pickTitleStyle(rendered: string, hasLogo = false) {
  const budget = hasLogo ? TITLE_WIDTH_BUDGET_WITH_LOGO : TITLE_WIDTH_BUDGET
  return titleWidthScore(rendered) > budget ? TYPE.titleCompact : TYPE.title
}
