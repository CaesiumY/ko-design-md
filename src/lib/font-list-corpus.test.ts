import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { checkFontLists } from "./draft-validator"
import { readFrontmatter } from "./frontmatter"

// `validate:catalog` judges the entries in CI; this makes `pnpm test` judge their font lists too.

const SERVICES = fileURLToPath(new URL("../../services", import.meta.url))

const FILES = readdirSync(SERVICES).filter((f) => f.endsWith(".md"))

describe("the catalogue's font lists", () => {
  it.each(FILES)("%s: a browser takes every list", (file) => {
    const read = readFrontmatter(readFileSync(join(SERVICES, file), "utf8"))
    if (!read.ok) throw new Error(JSON.stringify(read.errors))
    expect(checkFontLists(read).map((issue) => issue.fix)).toEqual([])
  })
})
