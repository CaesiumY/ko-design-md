import { describe, expect, it } from "vitest"
import { auditSourceCitations } from "./source-citations"

// Assemble a minimal design.md body: a prose line carrying inline citations,
// then a `## References` block with the given numbered lines.
function makeBody(citations: string, refLines: Array<string>): string {
  return [
    "# Demo — design.md",
    "",
    `본문 한 줄 ${citations}.`,
    "",
    "## References",
    "",
    ...refLines,
    "",
  ].join("\n")
}

const blocks = (issues: Array<{ severity: string }>) =>
  issues.filter((i) => i.severity === "block")

const hasRule = (
  issues: Array<{ severity: string; rule: string }>,
  severity: string,
  rule: string
) => issues.some((i) => i.severity === severity && i.rule === rule)

describe("auditSourceCitations", () => {
  it("blocks a label-only reference that is not an externally-accessible URL", () => {
    const body = makeBody("[src:2][src:3]", [
      "1. Claude Design 핸드오프 번들 (ephemeral; 공개 URL 없음)",
      "2. https://a.example — A 설명",
      "3. https://b.example — B 설명",
    ])
    const issues = auditSourceCitations("demo", body, "")
    expect(hasRule(issues, "block", "non-public-reference")).toBe(true)
  })

  it("passes when every reference is an external public URL", () => {
    const body = makeBody("[src:1][src:2]", [
      "1. https://a.example — A 설명",
      "2. https://b.example — B 설명",
    ])
    expect(blocks(auditSourceCitations("demo", body, ""))).toEqual([])
  })

  // References is the only list (docs/adr/0004-public-sources-listed-once.md):
  // without this an entry with no sources passes every numbering check.
  it("blocks a body whose References lists no public URL", () => {
    expect(
      hasRule(
        auditSourceCitations("demo", "# Demo\n\n본문.\n", ""),
        "block",
        "empty-references"
      )
    ).toBe(true)
    const labelOnly = makeBody("", ["1. 핸드오프 번들 (공개 URL 없음)"])
    expect(
      hasRule(
        auditSourceCitations("demo", labelOnly, ""),
        "block",
        "empty-references"
      )
    ).toBe(true)
  })

  it("blocks a dangling citation whose index exceeds the reference count", () => {
    const body = makeBody("[src:1][src:2]", ["1. https://a.example"])
    const issues = auditSourceCitations("demo", body, "")
    expect(hasRule(issues, "block", "citation-range")).toBe(true)
  })

  describe("a citation outside the References range", () => {
    const outOfRange = (citations: string, frontmatter: string) =>
      auditSourceCitations(
        "demo",
        makeBody(citations, ["1. https://a.example — A 설명"]),
        frontmatter
      )
        .filter((i) => i.rule === "citation-range")
        .map((i) => [i.severity, i.message])

    const tokenRow = (citation: string) =>
      `fonts:\n  font-sans: Pretendard   # OFL 1.1 ${citation}`

    it("blocks one written only in a token row's comment, saying so", () => {
      expect(outOfRange("[src:1]", tokenRow("[src:92]"))).toEqual([
        ["block", expect.stringContaining("[src:92] in the frontmatter is")],
      ])
    })

    it("names the body when only the body has it", () => {
      expect(outOfRange("[src:1][src:92]", "")).toEqual([
        ["block", expect.stringContaining("[src:92] in the body is")],
      ])
    })

    it("names both places in one message when both have it", () => {
      expect(outOfRange("[src:1][src:92]", tokenRow("[src:92]"))).toEqual([
        [
          "block",
          expect.stringContaining(
            "[src:92] in the body and the frontmatter is"
          ),
        ],
      ])
    })

    it("passes a token row's comment that cites a listed source", () => {
      expect(outOfRange("[src:1]", tokenRow("[src:1]"))).toEqual([])
    })
  })

  it("blocks references that are not numbered contiguously from 1", () => {
    const body = makeBody("[src:1]", [
      "1. https://a.example",
      "3. https://b.example",
    ])
    const issues = auditSourceCitations("demo", body, "")
    expect(hasRule(issues, "block", "references-numbering")).toBe(true)
  })

  // The handoff link is an https:// URL, so `non-public-reference` passes it;
  // nothing but this check catches it.
  it("blocks ephemeral handoff / cache / relative / file URLs placed in References", () => {
    for (const bad of [
      "https://api.anthropic.com/v1/design/h/abc123",
      ".claude/cache/design-md/x.md",
      "/logos/x.png",
      "file:///tmp/x",
    ]) {
      const body = makeBody("[src:1][src:2]", [
        "1. https://a.example — A 설명",
        `2. ${bad} — 설명`,
      ])
      const issues = auditSourceCitations("demo", body, "")
      expect(hasRule(issues, "block", "forbidden-url"), bad).toBe(true)
    }
  })

  // parseReferences skips a line without `N.`, so without this check the source
  // would vanish from every other one.
  it("blocks a URL line in References that lost its number", () => {
    const body = makeBody("[src:1]", [
      "1. https://a.example — A 설명",
      "https://b.example — 번호가 빠진 줄",
    ])
    const issues = auditSourceCitations("demo", body, "")
    expect(hasRule(issues, "block", "unnumbered-reference")).toBe(true)
  })

  // A numberless file:// / cache / site-relative line would otherwise skip both
  // checks.
  it("blocks numberless forbidden paths, not only http(s) lines", () => {
    for (const bad of [
      "file:///tmp/x",
      ".claude/cache/design-md/x.md — 캐시",
      "/logos/x.png",
      "- file:///tmp/y",
      "+ file:///tmp/z",
      "> .claude/cache/q.md",
      // Link syntax puts punctuation in front of the path.
      "[logo](/logos/x.png)",
      "<file:///tmp/x>",
      "(/logos/x.png)",
      '"file:///tmp/w"',
      // Raw HTML keeps the destination behind href=.
      '<a href="file:///tmp/x">local</a>',
      "<img src='/logos/x.png'>",
    ]) {
      const body = makeBody("[src:1]", ["1. https://a.example — A 설명", bad])
      expect(
        hasRule(
          auditSourceCitations("demo", body, ""),
          "block",
          "unnumbered-reference"
        ),
        bad
      ).toBe(true)
    }
  })

  // Markdown keeps the lines under an H3 in References, so a numbered file://
  // there would be published unaudited if the H3 ended the scan.
  it("blocks a subheading inside References and audits what sits under it", () => {
    const body = makeBody("[src:1]", [
      "1. https://a.example — A 설명",
      "",
      "### Additional sources",
      "",
      "2. file:///tmp/hidden — 숨은 출처",
    ])
    const issues = auditSourceCitations("demo", body, "")
    expect(hasRule(issues, "block", "references-subheading")).toBe(true)
    expect(hasRule(issues, "block", "unnumbered-reference")).toBe(true)
  })

  it("still ends References at the next H2", () => {
    const body = [
      makeBody("[src:1]", ["1. https://a.example — A 설명"]),
      "## Known Gaps",
      "",
      "- file:///not/a/reference 는 여기서 언급될 뿐이다",
      "",
    ].join("\n")
    expect(blocks(auditSourceCitations("demo", body, ""))).toEqual([])
  })

  it("treats an uppercase URL scheme as a URL", () => {
    const body = makeBody("[src:1]", [
      "1. https://a.example — A 설명",
      "HTTPS://b.example — 번호 없음",
    ])
    expect(
      hasRule(
        auditSourceCitations("demo", body, ""),
        "block",
        "unnumbered-reference"
      )
    ).toBe(true)
  })

  it("does not flag non-URL text inside References", () => {
    const body = makeBody("[src:1]", [
      "1. https://a.example — A 설명",
      "</content>",
    ])
    const issues = auditSourceCitations("demo", body, "")
    expect(hasRule(issues, "block", "unnumbered-reference")).toBe(false)
  })

  it("warns about a source that is never cited in the body", () => {
    const body = makeBody("[src:1]", [
      "1. https://a.example",
      "2. https://b.example",
    ])
    const issues = auditSourceCitations("demo", body, "")
    expect(hasRule(issues, "warn", "unused-source")).toBe(true)
    expect(blocks(issues)).toEqual([])
  })

  it("warns about a duplicate URL within References", () => {
    const body = makeBody("[src:1][src:2]", [
      "1. https://a.example — 첫 설명",
      "2. https://a.example — 둘째 설명",
    ])
    const issues = auditSourceCitations("demo", body, "")
    expect(hasRule(issues, "warn", "duplicate-source-url")).toBe(true)
  })

  it("ignores screenshot citations like [src:screenshot:home.png] when checking range", () => {
    const body = makeBody("[src:1][src:screenshot:home.png]", [
      "1. https://a.example",
    ])
    const issues = auditSourceCitations("demo", body, "")
    expect(blocks(issues)).toEqual([])
  })

  // A section keeps one audit note and a re-audit overwrites it, so a citation
  // that lives only there disappears with the next audit.
  describe("a source cited inside an audit note", () => {
    const NOTE =
      "> **글꼴 주소 추가(2026-12-01).** 라이선스는 OFL 1.1 이다 [src:2]."

    const auditTypography = (
      lines: Array<string>,
      { frontmatter = "", firstRefNote = "" } = {}
    ) =>
      auditSourceCitations(
        "demo",
        [
          "# Demo — design.md",
          "",
          "본문 한 줄 [src:1].",
          "",
          "## Typography",
          "",
          ...lines,
          "",
          "## References",
          "",
          `1. https://a.example — A 설명${firstRefNote}`,
          "2. https://b.example — B 설명",
          "",
        ].join("\n"),
        frontmatter
      )

    const ONLY_IN_NOTE = [["warn", "audit-note-only-source"]]
    const found = (issues: ReturnType<typeof auditSourceCitations>) =>
      issues.map((i) => [i.severity, i.rule])

    it("warns when nothing else cites it, naming the source", () => {
      const issues = auditTypography([NOTE, "", "본문 서체는 Pretendard 다."])
      expect(found(issues)).toEqual(ONLY_IN_NOTE)
      expect(issues[0]?.message).toContain("[src:2]")
    })

    it("passes when the section body cites it too", () => {
      expect(
        auditTypography([NOTE, "", "Pretendard 는 OFL 1.1 이다 [src:2]."])
      ).toEqual([])
    })

    it("passes when a token row's comment cites it too", () => {
      const frontmatter = "fonts:\n  font-sans: Pretendard   # OFL 1.1 [src:2]"
      expect(auditTypography([NOTE], { frontmatter })).toEqual([])
    })

    it("counts a token row's comment as a citation on its own", () => {
      const frontmatter = "fonts:\n  font-sans: Pretendard   # OFL 1.1 [src:2]"
      expect(auditTypography(["본문."], { frontmatter })).toEqual([])
    })

    // A References entry may point at another source; that backs no claim.
    it("warns when the only other mention is another References entry", () => {
      const firstRefNote = ", 값은 [src:2] 에 있다"
      expect(found(auditTypography([NOTE], { firstRefNote }))).toEqual(
        ONLY_IN_NOTE
      )
    })

    it("ends References at the next heading, indented or not", () => {
      const refs = [
        "  ## References",
        "",
        "1. https://a.example — 값은 [src:2] 에 있다",
        "2. https://b.example",
      ]
      const audit = (after: Array<string>) =>
        auditSourceCitations(
          "demo",
          ["본문 [src:1].", "", NOTE, "", ...refs, "", ...after].join("\n"),
          ""
        )
      expect(found(audit([]))).toEqual(ONLY_IN_NOTE)
      expect(audit(["## 부록", "", "서체는 OFL 1.1 이다 [src:2]."])).toEqual([])
    })

    it("reads the note to the end of its blockquote", () => {
      const first = "> **대조 결과(2026-12-01).** 값이 맞았다."
      expect(
        found(auditTypography([first, ">", "> 둘째 문단이다 [src:2]."]))
      ).toEqual(ONLY_IN_NOTE)
    })

    it("warns when two notes cite it and nothing else does", () => {
      expect(found(auditTypography([NOTE, "", "## Layout", "", NOTE]))).toEqual(
        ONLY_IN_NOTE
      )
    })

    it("does not take an undated blockquote for an audit note", () => {
      expect(
        auditTypography(["> **참고.** 라이선스는 OFL 1.1 이다 [src:2]."])
      ).toEqual([])
    })
  })
})
