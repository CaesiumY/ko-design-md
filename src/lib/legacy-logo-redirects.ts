// Logo names whose old `/logos/{name}.png` address redirects to `.webp`: docs/adr/0020.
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
