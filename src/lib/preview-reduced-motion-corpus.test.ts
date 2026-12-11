import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import {
  hasCssMotion,
  normalizeCss,
  reducedMotionBlock,
  reducedMotionViolations,
} from "./reduced-motion-block"
import { PREVIEW_HTML_AUTHOR_AGENT, readRepoFile } from "./skill-asset-paths"

// This test holds every shipped preview that moves to the one reduced-motion form the author
// prompt prescribes. The form is not restated here. It is read from the prompt's fence, so the
// skill and the catalogue cannot drift apart: change the prompt and every preview has to
// follow, change a preview and it has to match the prompt.

const ROOT = fileURLToPath(new URL("../..", import.meta.url))
const PREVIEW = join(ROOT, "public", "preview")

function slugs(): Array<string> {
  return readdirSync(PREVIEW, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
    .sort()
}

// What counts as motion is `hasCssMotion`, the same definition the preview validator's warn
// uses, so the two cannot disagree about a file.

describe("preview reduced motion", () => {
  const form = normalizeCss(
    reducedMotionBlock(
      readRepoFile(PREVIEW_HTML_AUTHOR_AGENT),
      "preview-html-author.md"
    )
  )
  const moving = slugs().filter((slug) =>
    hasCssMotion(readFileSync(join(PREVIEW, slug, "preview.html"), "utf8"))
  )

  it("finds the previews that move", () => {
    // A trigger that matched nothing would pass every assertion below.
    expect(moving.length).toBeGreaterThan(15)
  })

  it.each(moving)(
    "%s carries the author prompt's block, once, in the page sheet",
    (slug) => {
      // The page sheet is the first `<style>`, the position the author
      // prompt names; a preview may hold more than two sheets. Every other
      // place a reduced-motion branch could be written — the dark sheet above
      // all, where under the `[data-theme="dark"]` prefix a copy stops nothing
      // in light — is closed by the condition appearing once.
      expect(
        reducedMotionViolations(
          readFileSync(join(PREVIEW, slug, "preview.html"), "utf8"),
          form
        )
      ).toEqual([])
    }
  )
})
