// Font addresses a preview may load although its design.md records them neither
// under a `<stack>-src` key nor in its `## Typography` section.
//
// The preview validator blocks such a load (`font-load-unlisted`), because the
// page then shows a face the document never says the brand uses. Two kinds of
// load stay, each named here with the slug it belongs to:
//
// - A face the design.md names but records no address for: a proprietary face
//   served from the brand's own server, or a substitute for one (the design.md
//   skill's preview author may load these, and NOTICE lists them).
// - A known gap, which the preview should stop loading. It stays only until the
//   change that takes the load out of the preview.
//
// One record, per slug so previews edited in parallel PRs do not collide, and
// exact in both directions, the same shape as `DARK_OVERRIDE_RULES`. A load
// that is unrecorded and not here is blocked. A line whose address the preview
// does not load, or that the design.md records, is blocked too, so the record
// follows a preview down when a load leaves it and cannot sit as headroom. A new
// entry starts with no line, and the failure names the address to add if the
// face is one of the first kind.
//
// Write each address as the preview writes it (HTML character references
// decoded), which is how NOTICE's external font list writes it.
//
// The shared base sheet's face (`/preview/_runtime/tokens.css` imports it for
// every preview) needs no line: `checkFontLoadsRecorded` leaves out what that
// sheet loads.

/** Where this register lives, for the messages that point at it. */
export const UNLISTED_FONT_LOADS_FILE = "src/lib/unlisted-font-loads.ts"

export const UNLISTED_FONT_LOADS: Readonly<
  Record<string, ReadonlyArray<string>>
> = {
  // Known gap: the design.md says no address is loaded for BM HANNA Air.
  baemin: [
    "https://cdn.jsdelivr.net/gh/fonts-archive/BMHANNAAir@e20aba74f42fcab03d7f743cb282a69dfe8f7077/subsets/BMHANNAAir-dynamic-subset.css",
  ],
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
