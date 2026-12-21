// Font addresses a preview may load although its design.md records them neither
// under a `<stack>-src` key nor in its `## Typography` section. Which loads may
// stay: `.claude/rules/preview.md` 「프리뷰 HTML」 and the `UNLISTED_FONT_LOADS`
// row of `.claude/rules/catalog.md` 「카탈로그 정책」.
//
// One record, per slug so previews edited in parallel PRs do not collide, and
// exact in both directions, the same shape as `DARK_OVERRIDE_RULES`: a line the
// preview does not load, or that the design.md records, is blocked too. The
// shared base sheet's face needs none (`checkFontLoadsRecorded` leaves it out).
//
// Write each address as the preview writes it (HTML character references
// decoded), which is how NOTICE's external font list writes it.

/** Where this register lives, for the messages that point at it. */
export const UNLISTED_FONT_LOADS_FILE = "src/lib/unlisted-font-loads.ts"

export const UNLISTED_FONT_LOADS: Readonly<
  Record<string, ReadonlyArray<string>>
> = {
  // Substitute (Paperlogy) for the Sandoll Nemony2 display face, which has no address.
  chzzk: [
    "https://cdn.jsdelivr.net/gh/Freesentation/paperlogy@8ef35f53b318c7ca914c52b1b382b9a8bad07a61/woff2/Paperlogy-8ExtraBold.woff2",
  ],
  // Substitute (static Pretendard) for the proprietary KBText face.
  kbstar: [
    "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/web/static/woff2-subset/Pretendard-Light.subset.woff2",
    "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/web/static/woff2-subset/Pretendard-SemiBold.subset.woff2",
    "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/web/static/woff2-subset/Pretendard-Bold.subset.woff2",
    "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/web/static/woff2-subset/Pretendard-ExtraBold.subset.woff2",
  ],
  // LG EI Headline and Text: named in the design.md, redistribution not allowed.
  "lg-electronics": [
    "https://www.lg.com/us/static-resources/fonts/LGEIHeadline-Semibold.woff2",
    "https://www.lg.com/us/static-resources/fonts/LGEIText-Light.woff2",
    "https://www.lg.com/us/static-resources/fonts/LGEIText-Regular.woff2",
    "https://www.lg.com/us/static-resources/fonts/LGEIText-SemiBold.woff2",
    "https://www.lg.com/us/static-resources/fonts/LGEIText-Bold.woff2",
  ],
  // Toss Product Sans, named in the design.md prose with no public terms of use.
  toss: [
    "https://static.toss.im/tps/main.css",
    "https://static.toss.im/tps/others.css",
  ],
}
