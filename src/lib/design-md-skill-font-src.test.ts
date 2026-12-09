import { describe, expect, it } from "vitest"
import { DESIGN_MD_STITCH_FORMAT, readRepoFile } from "./skill-asset-paths"

// Wiring between the webfont address rule and the preview runtime (#883).
// stitch-format.md 「Webfont source URLs」 names the two Pretendard builds an
// entry records. The Variable build's address must be the one the shared
// tokens.css imports, so an entry's address and the preview's load are the
// same file; the static build must sit on the same pinned release.

const TOKENS_CSS = "public/preview/_runtime/tokens.css"

function webfontSection(): string {
  const text = readRepoFile(DESIGN_MD_STITCH_FORMAT)
  const start = text.indexOf("### Webfont source URLs")
  expect(
    start,
    "「Webfont source URLs」 heading not found"
  ).toBeGreaterThanOrEqual(0)
  const end = text.indexOf("\n## ", start)
  return text.slice(start, end === -1 ? undefined : end)
}

function runtimePretendardImport(): string {
  const css = readRepoFile(TOKENS_CSS)
  const m = css.match(/@import url\("([^"]*pretendard[^"]*)"\)/i)
  expect(m, "tokens.css no longer imports Pretendard").not.toBeNull()
  return m![1]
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
