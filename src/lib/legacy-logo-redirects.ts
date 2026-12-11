// Catalog logos whose files are lossless WebP converted from PNG, kept under the
// same name (docs/adr/0020). DESIGN.md copies outside this site still point at
// `/logos/{name}.png`, so each of these addresses answers 301 with its WebP.
// The list does not grow: a new raster logo is WebP from the start. A name
// leaves it only when its logo is taken down (docs/TAKEDOWN.md). A PNG address
// outside the list stays 404.
export const LEGACY_PNG_LOGOS = [
  "11st-logotype",
  "11st",
  "banksalad-logotype-dark",
  "banksalad-logotype",
  "banksalad",
  "bezier",
  "chzzk",
  "class101",
  "codeit-logotype",
  "codeit",
  "gmarket-logotype",
  "gmarket",
  "goorm",
  "gs-retail-logotype",
  "gs-retail",
  "gs-shop",
  "kbstar-logotype-dark",
  "kbstar-logotype",
  "kbstar",
  "kyobobook-logotype",
  "kyobobook",
  "laftel",
  "lg-electronics",
  "line-design-system",
  "nol-logotype",
  "nol",
  "ridi",
  "samsung-one-ui",
  "seed-design-symbol",
  "socar",
  "teamsparta-favicon",
  "toss-logotype",
  "toss",
  "wanted",
  "yeogi-logotype",
  "yeogi",
  "zigbang",
] as const

// Fed to nitro `routeRules` beside the cache rules, so the redirects land in
// the build output of whichever host the build targets. 301, not the default
// 307: the move is permanent.
export const legacyLogoRedirectRouteRules = Object.fromEntries(
  LEGACY_PNG_LOGOS.map((name) => [
    `/logos/${name}.png`,
    { redirect: { to: `/logos/${name}.webp`, status: 301 } },
  ])
)
