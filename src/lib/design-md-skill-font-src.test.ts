import { describe, expect, it } from "vitest"
import {
  DESIGN_MD_STITCH_FORMAT,
  USE_DESIGN_MD_APPLY_GUIDE,
  readRepoFile,
} from "./skill-asset-paths"

// Wiring between the webfont address rule and the preview runtime (#883).
// stitch-format.md 「Webfont source URLs」 names the two Pretendard builds an
// entry records. The Variable build's address must be the one the shared
// tokens.css imports, so an entry's address and the preview's load are the
// same file; the static build must sit on the same pinned release. The consumer
// skill's apply guide loads Pretendard for a stack that names it without an
// address, so it carries the same two addresses (#889).

const TOKENS_CSS = "public/preview/_runtime/tokens.css"

function section(path: string, heading: string): string {
  const text = readRepoFile(path)
  const start = text.indexOf(heading)
  expect(start, `「${heading}」 not found in ${path}`).toBeGreaterThanOrEqual(0)
  const end = text.indexOf("\n## ", start)
  return text.slice(start, end === -1 ? undefined : end)
}

const webfontSection = () =>
  section(DESIGN_MD_STITCH_FORMAT, "### Webfont source URLs")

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

describe("use-design-md apply guide Pretendard addresses", () => {
  it("names the same two builds as stitch-format", () => {
    const fonts = section(USE_DESIGN_MD_APPLY_GUIDE, "### Fonts")
    expect([...pretendardAddresses(fonts)].sort()).toEqual(
      [...pretendardAddresses(webfontSection())].sort()
    )
  })
})
