import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import { OUT_OF_SCALE_FONT_NOTE } from "./draft-validator"
import {
  DESIGN_MD_STITCH_FORMAT,
  USE_DESIGN_MD_APPLY_GUIDE,
  readRepoFile,
} from "./skill-asset-paths"

// Wiring between the webfont address rule and the preview runtime.
// stitch-format.md 「Webfont source URLs」 names the two Pretendard builds an
// entry records. The Variable build's address must be the one the shared
// tokens.css imports, so an entry's address and the preview's load are the
// same file; the static build must sit on the same pinned release. The consumer
// skill's apply guide loads Pretendard for a stack that names it without an
// address, so it pairs the same two family names with the same two addresses.

const TOKENS_CSS = "public/preview/_runtime/tokens.css"

// The text under `heading` up to the next heading of the same or a higher level.
function section(path: string, heading: string): string {
  const text = readRepoFile(path)
  const start = text.indexOf(heading)
  expect(start, `「${heading}」 not found in ${path}`).toBeGreaterThanOrEqual(0)
  const level = heading.indexOf(" ")
  const next = new RegExp(`\\n#{1,${level}} `).exec(text.slice(start + 1))
  return text.slice(start, next ? start + 1 + next.index : undefined)
}

function webfontSection(): string {
  return section(DESIGN_MD_STITCH_FORMAT, "### Webfont source URLs")
}

function runtimePretendardImport(): string {
  const css = readRepoFile(TOKENS_CSS)
  const m = css.match(/@import url\("([^"]*pretendard[^"]*)"\)/i)
  return defined(m?.[1], "the Pretendard import in tokens.css")
}

const pretendardAddresses = (text: string) => [
  ...new Set(
    [
      ...text.matchAll(
        /https:\/\/cdn\.jsdelivr\.net\/gh\/orioncactus\/pretendard@[^\s`)]+/g
      ),
    ].map((m) => m[0])
  ),
]

describe("stitch-format Pretendard addresses", () => {
  it("names the Variable build at the address tokens.css imports", () => {
    const runtime = runtimePretendardImport()
    expect(pretendardAddresses(webfontSection())).toContain(runtime)
  })

  it("names the static build on the same pinned release as the runtime", () => {
    const runtime = runtimePretendardImport()
    const release = runtime.slice(0, runtime.indexOf("/dist/"))
    const others = pretendardAddresses(webfontSection()).filter(
      (a) => a !== runtime
    )
    expect(others).toEqual([
      `${release}/dist/web/static/pretendard-dynamic-subset.min.css`,
    ])
  })
})

// Each Pretendard family name with the address written after its arrow, as
// both documents write it: `Pretendard Variable` → <address>.
const pretendardBuilds = (text: string) =>
  Object.fromEntries(
    [
      ...text.matchAll(
        /`(Pretendard(?: Variable)?)` →\s*`?(https:\/\/cdn\.jsdelivr\.net\/gh\/orioncactus\/pretendard@[^\s`)]+)/g
      ),
    ].map((m) => [m[1], m[2]])
  )

describe("use-design-md apply guide Pretendard addresses", () => {
  it("pairs each Pretendard name with the address stitch-format gives it", () => {
    const rule = pretendardBuilds(webfontSection())
    expect(Object.keys(rule).sort()).toEqual([
      "Pretendard",
      "Pretendard Variable",
    ])
    expect(
      pretendardBuilds(section(USE_DESIGN_MD_APPLY_GUIDE, "### Fonts"))
    ).toEqual(rule)
  })
})

// The note an author writes on a loaded face the type scale does not use is the
// phrase the draft gate looks for, so the guide and the gate cannot drift apart.
describe("stitch-format out-of-scale font note", () => {
  it("tells the author the phrase and the rules the draft gate uses", () => {
    const text = webfontSection()
    expect(text).toContain(`\`${OUT_OF_SCALE_FONT_NOTE}\``)
    expect(text).toContain("`loaded-font-unused`")
    expect(text).toContain("`out-of-scale-font-used`")
  })
})
