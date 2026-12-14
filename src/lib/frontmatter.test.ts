import { describe, expect, it } from "vitest"
import { readFrontmatter } from "./frontmatter"
import { defined } from "./defined"
import type { FrontmatterKey, FrontmatterRow } from "./frontmatter"

/** A document whose frontmatter is `lines`, so a line index in the test reads
 *  as a file line: `---` is line 1 and `lines[0]` is line 2. */
function doc(...lines: Array<string>): string {
  return ["---", ...lines, "---", "", "# Body"].join("\n")
}

function readOk(raw: string) {
  const result = readFrontmatter(raw)
  if (!result.ok)
    throw new Error(`expected a read, got ${result.errors[0]?.message}`)
  return result
}

describe("readFrontmatter", () => {
  it("returns each top-level key's value and its file line", () => {
    const fm = readOk(doc("name: 토스", "slug: toss", "estimated_tokens: 1200"))

    expect(fm.keys.map((k) => [k.key, k.value, k.line])).toEqual([
      ["name", "토스", 2],
      ["slug", "toss", 3],
      ["estimated_tokens", 1200, 4],
    ])
  })

  it("reports a YAML error and the file line it is on instead of values", () => {
    // An unquoted font stack: the second `"` follows a plain scalar's first
    // quoted run, which YAML refuses. Line 4 of the file.
    const result = readFrontmatter(
      doc("name: 토스", "slug: toss", 'font: "Pretendard", sans-serif')
    )

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.length).toBeGreaterThan(0)
    const first = defined(result.errors[0], "the first error")
    expect(first.line).toBe(4)
    expect(first.message).not.toBe("")
  })

  it("marks a bare `key:` empty and keeps `key: []` an empty list", () => {
    const fm = readOk(doc("name:", "logo: []", "lang: ~", "slug: toss"))

    expect(fm.keys.map((k) => [k.key, k.value, k.empty])).toEqual([
      ["name", null, true],
      ["logo", [], false],
      // Written, if only as YAML's null literal — not the same as nothing.
      ["lang", null, false],
      ["slug", "toss", false],
    ])
  })

  it("reads a value continued on the next line, as YAML does", () => {
    const fm = readOk(doc("name:", "  토스", "slug: toss"))

    expect(fm.keys.map((k) => [k.key, k.value, k.empty])).toEqual([
      ["name", "토스", false],
      ["slug", "toss", false],
    ])
  })

  it("returns the comment that ends a key's line, without its `#`", () => {
    const fm = readOk(
      doc(
        "name: 토스 # brand name",
        "logo: https://getdesign.kr/logos/toss.svg#mark",
        'tagline: "a # b" # quoted value',
        "colors: # palette",
        "  blue-500: oklch(0.620 0.191 258) # #3182F6",
        "slug: toss"
      )
    )

    expect(fm.keys.map((k) => [k.key, k.comment])).toEqual([
      ["name", "brand name"],
      ["logo", undefined],
      ["tagline", "quoted value"],
      ["colors", "palette"],
      ["slug", undefined],
    ])
    expect(fm.keys.find((k) => k.key === "tagline")?.value).toBe("a # b")
  })

  it("reads the comment on a value's own line when the value sits below its key", () => {
    // YAML reads `# #3182F6` as the value's comment wherever the value ends,
    // so the hex check, the audit and the sidecar note must all see it.
    const fm = readOk(
      doc(
        "colors:",
        "  next-line:",
        "    oklch(0.90 0.02 30)  # #3182F6",
        '  two-lines: "oklch(0.90',
        '    0.02 30)"  # #3182F6',
        "  key-wins: # on the key",
        "    oklch(0.90 0.02 30)  # on the value",
        "typography:",
        "  body:",
        "    fontSize: 16px # last row's own",
        "slug: toss"
      )
    )
    const rows = (key: string) =>
      fm.keys
        .find((k) => k.key === key)
        ?.rows?.map((r) =>
          r.kind === "entry" ? [r.key, r.value, r.comment, r.sourceLines] : r
        )

    expect(rows("colors")).toEqual([
      ["next-line", "oklch(0.90 0.02 30)", "#3182F6", [4, 4]],
      ["two-lines", "oklch(0.90 0.02 30)", "#3182F6", [5, 6]],
      ["key-wins", "oklch(0.90 0.02 30)", "on the key", [8, 8]],
    ])
    // A map's last line is its last row's, and that comment stays the row's.
    expect(rows("typography")).toEqual([
      ["body", { fontSize: "16px" }, undefined, undefined],
    ])
  })

  it("gives a comment ending a flow map's line to the map, not to each pair", () => {
    // One line, several keys: the comment is the node's that ends right
    // before it — here the map's, after its `}`.
    const fm = readOk(
      doc(
        "colors: { a: oklch(0.5 0 0), b: oklch(0.6 0 0) } # #3182F6",
        "typography:",
        "  title: { fontSize: 24px, lineHeight: 1.3 } # hero",
        "slug: toss"
      )
    )
    const comments = (key: FrontmatterKey | FrontmatterRow | undefined) =>
      key && "rows" in key
        ? key.rows?.map((r) =>
            r.kind === "entry" ? [r.key, r.comment] : r.label
          )
        : undefined
    const colors = fm.keys.find((k) => k.key === "colors")
    const title = fm.keys.find((k) => k.key === "typography")?.rows?.[0]

    expect(colors?.comment).toBe("#3182F6")
    expect(comments(colors)).toEqual([
      ["a", undefined],
      ["b", undefined],
    ])
    expect(title?.kind === "entry" ? title.comment : undefined).toBe("hero")
    expect(comments(title)).toEqual([
      ["fontSize", undefined],
      ["lineHeight", undefined],
    ])
  })

  it("gives the column a value starts at, so two pairs on one line stay apart", () => {
    const fm = readOk(
      doc(
        "colors: {",
        "  b: oklch(0.5 0 0), c: oklch(0.5 0 0),",
        "}",
        'quoted: "  x"',
        "block: |",
        "  x",
        "slug: toss"
      )
    )
    const at = (key: string) => fm.keys.find((k) => k.key === key)?.sourceColumn
    const rows = fm.keys.find((k) => k.key === "colors")?.rows ?? []

    expect(
      rows.map((r) => (r.kind === "entry" ? [r.key, r.sourceColumn] : r))
    ).toEqual([
      ["b", 5],
      ["c", 24],
    ])
    // The quote, and a block scalar's `|` header, open the value.
    expect([at("quoted"), at("block")]).toEqual([8, 7])
  })

  it("gives a comment after a pair's separating comma to that pair, in a flow map over several lines", () => {
    // The `,` only separates `a` from the next pair: the comment is still the
    // one that ends `a`'s line, as YAML reads it. A later pair on the line
    // takes it instead.
    const fm = readOk(
      doc(
        "colors: {",
        "  a: oklch(0.9 0.02 30),  # #ff0000",
        "  b: oklch(0.5 0 0), c: oklch(0.6 0 0),  # #00ff00",
        "  d: oklch(0.7 0 0)  # #0000ff",
        "}",
        "slug: toss"
      )
    )
    const colors = fm.keys.find((k) => k.key === "colors")

    expect(colors?.comment).toBeUndefined()
    expect(
      colors?.rows?.map((r) => (r.kind === "entry" ? [r.key, r.comment] : r))
    ).toEqual([
      ["a", "#ff0000"],
      ["b", undefined],
      ["c", "#00ff00"],
      ["d", "#0000ff"],
    ])
  })

  it("returns a token map's rows in source order, with the `## label` rows that open groups", () => {
    const fm = readOk(
      doc(
        "colors:",
        "  ## Brand",
        "  blue-500: oklch(0.620 0.191 258) # #3182F6",
        "  # plain commentary, not a group",
        '  blue-600: "oklch(0.522 0.176 257)"',
        "# flush-left comment keeps the map open",
        "  ## Gray",
        "  gray-50: oklch(0.980 0 0)",
        "slug: toss"
      )
    )
    const colors = fm.keys.find((k) => k.key === "colors")

    expect(colors?.rows).toEqual([
      { kind: "group", label: "Brand", line: 3 },
      {
        kind: "entry",
        key: "blue-500",
        value: "oklch(0.620 0.191 258)",
        source: "oklch(0.620 0.191 258)",
        sourceLines: [4, 4],
        sourceColumn: 12,
        line: 4,
        empty: false,
        comment: "#3182F6",
        group: "Brand",
      },
      {
        kind: "entry",
        key: "blue-600",
        value: "oklch(0.522 0.176 257)",
        source: '"oklch(0.522 0.176 257)"',
        sourceLines: [6, 6],
        sourceColumn: 12,
        line: 6,
        empty: false,
        group: "Brand",
      },
      { kind: "group", label: "Gray", line: 8 },
      {
        kind: "entry",
        key: "gray-50",
        value: "oklch(0.980 0 0)",
        source: "oklch(0.980 0 0)",
        sourceLines: [9, 9],
        sourceColumn: 11,
        line: 9,
        empty: false,
        group: "Gray",
      },
    ])
    expect(fm.keys.find((k) => k.key === "slug")?.rows).toBeUndefined()
  })

  it("returns a nested style's own rows, with the comment on its head line", () => {
    const fm = readOk(
      doc(
        "typography:",
        "  display-1: # hero headline",
        "    fontSize: 56px # 속성명은 스펙 그대로",
        "    fontWeight: 700",
        "  ## Body",
        "  body:",
        "    fontSize: 16px",
        "slug: toss"
      )
    )
    const rows = fm.keys.find((k) => k.key === "typography")?.rows ?? []

    expect(
      rows.map((r) =>
        r.kind === "group"
          ? ["group", r.label]
          : [r.key, r.comment, r.group, r.value]
      )
    ).toEqual([
      [
        "display-1",
        "hero headline",
        undefined,
        { fontSize: "56px", fontWeight: 700 },
      ],
      ["group", "Body"],
      ["body", undefined, "Body", { fontSize: "16px" }],
    ])
    const display = rows.find(
      (r) => r.kind === "entry" && r.key === "display-1"
    )
    expect(
      display?.kind === "entry" &&
        display.rows?.map((r) =>
          r.kind === "entry" ? [r.key, r.value, r.line, r.comment] : r.label
        )
    ).toEqual([
      ["fontSize", "56px", 4, "속성명은 스펙 그대로"],
      ["fontWeight", 700, 5, undefined],
    ])
  })

  it("names a key as it is written, unquoted — `1.0` stays `1.0`", () => {
    const fm = readOk(
      doc('"lang": ko', "spacing:", "  1.0: 4px", "  '050': 2px", "slug: toss")
    )

    expect(fm.keys.map((k) => k.key)).toEqual(["lang", "spacing", "slug"])
    expect(
      fm.keys
        .find((k) => k.key === "spacing")
        ?.rows?.map((r) => (r.kind === "entry" ? r.key : r.label))
    ).toEqual(["1.0", "050"])
  })

  it("names a key written through an alias by the key it resolves to", () => {
    // `? *k` is the key `lang` to YAML and to every consumer of the file.
    const fm = readOk(doc("other: &k lang", "? *k", ": ko"))

    expect(fm.keys.map((k) => [k.key, k.value])).toEqual([
      ["other", "lang"],
      ["lang", "ko"],
    ])
  })

  it("fails, at its second line, an alias key that repeats a key's name", () => {
    // YAML's own duplicate check compares scalar keys only, so `? *k` beside
    // `last_updated:` reads. The date check would take the first date and the
    // site the last; the block is refused instead.
    const result = readFrontmatter(
      doc(
        "holder: &k last_updated",
        "last_updated: 2026-10-20",
        "? *k",
        ": 2026-01-01"
      )
    )

    expect(result).toEqual({
      ok: false,
      reason: "yaml",
      errors: [{ message: expect.stringContaining("`last_updated`"), line: 4 }],
    })
  })

  it("fails a number key and its quoted spelling in one map, at any depth", () => {
    // `500` and `"500"` are two keys to YAML and one name to every reader here.
    const top = readFrontmatter(
      doc("colors:", "  500: oklch(0.5 0.1 10)", '  "500": oklch(0.6 0.1 10)')
    )
    const nested = readFrontmatter(
      doc("typography:", "  body:", "    500: 16px", '    "500": 18px')
    )
    const flow = readFrontmatter(doc('rounded: { true: 4px, "true": 8px }'))

    expect(top).toEqual({
      ok: false,
      reason: "yaml",
      errors: [{ message: expect.stringContaining("`500`"), line: 4 }],
    })
    expect(nested.ok ? null : nested.errors).toEqual([
      { message: expect.stringContaining("`500`"), line: 5 },
    ])
    expect(flow.ok ? null : flow.errors).toEqual([
      { message: expect.stringContaining("`true`"), line: 2 },
    ])
  })

  it("reads the same name in two different maps", () => {
    const fm = readOk(
      doc("spacing:", "  sm: 4px", "rounded:", "  sm: 4px", "  '050': 2px")
    )

    expect(fm.keys.map((k) => k.key)).toEqual(["spacing", "rounded"])
  })

  it("fails, at line 1, a document with no frontmatter block", () => {
    const result = readFrontmatter("# Just a body\n")

    expect(result).toEqual({
      ok: false,
      reason: "missing",
      errors: [{ message: expect.stringContaining("frontmatter"), line: 1 }],
    })
  })

  it("tells a block that never closes from one YAML cannot read", () => {
    // The token extractor reads no tokens from the first and refuses the
    // second; both are one failure to the draft validator.
    const unclosed = readFrontmatter(["---", "name: 토스", ""].join("\n"))
    const broken = readFrontmatter(doc("name: [토스"))

    expect(unclosed.ok ? null : unclosed.reason).toBe("missing")
    expect(broken.ok ? null : broken.reason).toBe("yaml")
  })

  it("fails a block that is not a map of keys", () => {
    const result = readFrontmatter(doc("- name", "- slug"))

    expect(result).toEqual({
      ok: false,
      reason: "yaml",
      errors: [{ message: expect.stringContaining("map"), line: 2 }],
    })
  })

  it("counts file lines the same when the file starts with a BOM", () => {
    const bom = String.fromCharCode(0xfeff)
    const fm = readOk(bom + doc("name: 토스", "slug: toss"))

    expect(fm.keys.map((k) => [k.key, k.line])).toEqual([
      ["name", 2],
      ["slug", 3],
    ])
  })

  it("fails, at its key, a value YAML cannot expand within its alias limit", () => {
    const aliases = Array.from({ length: 120 }, () => "*a").join(", ")
    const result = readFrontmatter(
      doc("name: 토스", "anchor: &a [x]", `grid: [${aliases}]`)
    )

    expect(result).toEqual({
      ok: false,
      reason: "yaml",
      errors: [{ message: expect.stringContaining("alias"), line: 4 }],
    })
  })

  it("keeps a scalar's exact text beside the value YAML resolves", () => {
    const fm = readOk(
      doc(
        "typography:",
        "  body:",
        "    lineHeight: 1.30 # ratio",
        '    fontFamily: "Pretendard"',
        "colors: # palette",
        "slug: toss"
      )
    )
    const body = fm.keys.find((k) => k.key === "typography")?.rows?.[0]
    const props =
      body?.kind === "entry"
        ? body.rows?.map((r) =>
            r.kind === "entry" ? [r.key, r.value, r.source] : r.label
          )
        : undefined

    expect(props).toEqual([
      ["lineHeight", 1.3, "1.30"],
      ["fontFamily", "Pretendard", '"Pretendard"'],
    ])
    expect(fm.keys.find((k) => k.key === "colors")?.source).toBeUndefined()
    expect(fm.keys.find((k) => k.key === "slug")?.source).toBe("toss")
  })

  it("keeps a date as the text written, not a Date", () => {
    const fm = readOk(doc("last_updated: 2026-10-19"))

    expect(defined(fm.keys[0], "the first key").value).toBe("2026-10-19")
  })
})
