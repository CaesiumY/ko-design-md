import { describe, expect, it } from "vitest"
import {
  AUTHOR_MARKS,
  checkFile,
  draftHash,
  judge,
  markedLines,
  returnReview,
  sheetsOfRecords,
} from "./source-check"
import type {
  CheckFile,
  CheckLine,
  JudgeInput,
  Originals,
} from "./source-check"

const DRAFT = `---
name: 코레일
colors:
  zone: oklch(0.4 0.1 254)   # 구역 색. 눌림 값은 관측되지 않음
  plain: oklch(0.5 0.1 254)  # 버튼
---

# 코레일

## Components

### pagination

칸은 정사각형이다. 쪽 번호의 크기는 확인되지
않았다. 테두리는 없다.

- 고른 칸: 바탕이 채워진다
- 라디오 크기: ≈ 20px (캡처에서 추정)
  글자는 14px 다

| 부품 | 값 |
| --- | --- |
| 팝업 모서리 | 8px (가정) |
| 칩 | 4px |

\`\`\`text
ease-out: 200ms   # 확인하지 못함
\`\`\`

## Known Gaps

- 입력 오류 모습.
- \`button.radius\` — 키 미정(패키지 컴포넌트 토큰)
- 싣지 않은 색: \`oklch(0.628 0.258 29)\` — 앱 값은 면 색만 싣기로 했다 [src:3]
- 싣지 않은 색: \`oklch(0.452 0.313 264)\` — 쓰는 자리가 확인되지 않음
`

describe("markedLines", () => {
  const lines = markedLines(DRAFT)

  it("finds the marked sentence, row or line, with where it stands", () => {
    expect(lines.map((l) => [l.line, l.section, l.part, l.text])).toEqual([
      [
        4,
        "frontmatter",
        "colors:",
        "zone: oklch(0.4 0.1 254)   # 구역 색. 눌림 값은 관측되지 않음",
      ],
      [
        14,
        "## Components",
        "### pagination",
        "쪽 번호의 크기는 확인되지 않았다.",
      ],
      [
        18,
        "## Components",
        "### pagination",
        "- 라디오 크기: ≈ 20px (캡처에서 추정) 글자는 14px 다",
      ],
      [23, "## Components", "### pagination", "| 팝업 모서리 | 8px (가정) |"],
      [
        27,
        "## Components",
        "### pagination",
        "ease-out: 200ms   # 확인하지 못함",
      ],
      [32, "## Known Gaps", "", "- 입력 오류 모습."],
      [
        35,
        "## Known Gaps",
        "",
        "- 싣지 않은 색: `oklch(0.452 0.313 264)` — 쓰는 자리가 확인되지 않음",
      ],
    ])
  })

  it("lists the same words of two parts apart, in the body and in a map", () => {
    const same = "- hover: 관측되지 않음"
    const size = "    fontSize: 14px # 가정"
    const draft = `---\ntypography:\n  body:\n${size}\n  label:\n${size}\n---\n## Components\n### button\n${same}\n### input\n${same}\n`
    expect(markedLines(draft).map((l) => l.part)).toEqual([
      "body:",
      "label:",
      "### button",
      "### input",
    ])
  })

  it("reads a draft with Windows line ends the same", () => {
    expect(markedLines(DRAFT.replaceAll("\n", "\r\n"))).toEqual(lines)
  })

  const one = (text: string) => markedLines(`## Shapes\n\n${text}\n`).length

  it.each([
    ...AUTHOR_MARKS.map((mark) => `높이는 40px (${mark})`),
    "높이는 확인하지 못했다",
    "값을 확인할 수 없다",
    "호버는 관측되지 않았다",
    "호버는 관찰되지는 않았다",
    "따로 잡히지 않았다",
    "분기점은 찾지 못했다",
    "이 폭은 조사하지 않았다",
    "본 스택은 폴백 가정(≈)이다",
    "모서리 8px (가정 — 원본 없음)",
    "모서리 8px **가정**",
    "모서리 8px 가정 / 공개 출처 없음",
    "1rem 은 10px 로 가정한 값이다",
    "값은 가정된 것이다",
    "가정하면 16px",
    "가정하고 둔다",
    "가정해 둔 값",
    "가정됨",
    "가정입니다",
    "이 값은 가정이고 근거가 없다",
    "16px 로 가정돼 있다",
    "8px 로 가정하지만 근거는 없다",
    "확인되진 않았다",
    "확인이 안 돼 기본값을 썼다",
    "호버 색 확인 불가",
    "굵기 모름",
    "간격은 확실하지 않다",
    "호버는 확인 안 됨",
    "호버는 확인이 안 된다",
    "호버는 확인 못 했다",
    "굵기는 미확인이다",
    "포인트 색은 ≈ `oklch(0.62 0.18 250)`",
    "`#00508F` (≈ `oklch(0.42 0.13 250)`) 는 가정이다",
    "`#00508F` ≈ `oklch(0.42 0.13 250)` 보드 판독",
    "`#00508F` ≈ `oklch(0.42 0.13 250)`, 공개 출처 없음",
    "`#00508F` (≈ `oklch(0.42 0.13 250)`) 캡처에서 읽음",
    "primary: oklch(0.716 0.165 240)   # ≈ #00AEFF (렌더)",
    "`#00508F` (≈ `oklch(0.42 0.13 250)`), 높이 ≈ 48px",
    "무슨 서체인지 모른다",
    "(no published elevation system; observed shadows are minimal)",
  ])("takes as a mark: %s", (text) => {
    expect(one(text)).toBe(1)
  })

  it.each([
    "가정용 전기 요금 화면이다",
    "가정에서 쓰는 서비스다",
    "가정의 달 배너다",
    "가정을 위한 서비스다",
    "이 값을 다른 화면에도 가정하지 않는다",
    "확인 버튼은 파란색이다",
    "공개 출처는 브랜드 가이드다",
    "브랜드 블루 `#00508F` (≈ `oklch(0.42 0.13 250)`) [src:3]",
    "| hovered | #df751f27 ≈ `oklch(0.672 0.159 53 / 0.15)` |",
    "그늘은 `rgba(0, 0, 0, 0.1)` (≈ oklch(0 0 0 / 0.1))",
    "sky-600: oklch(0.716 0.165 240)   # ≈ #00AEFF",
    "내용을 확인하지만 닫지는 않는다",
    "화면에서 확인한 값이다",
    "관측한 폭은 375 다",
    "그림자는 발행되지 않는다",
    "선택하지 않은 칸은 회색이다",
  ])("does not take as a mark: %s", (text) => {
    expect(one(text)).toBe(0)
  })
})

const CSS = "board-prep/styles/a.css"
const TEXTS: Partial<Record<string, string>> = {
  [CSS]:
    ":root{--gap: 4px;--zone:#00508F;--top:9px}.pager a{width: 48px;height:48px}/* } */@media (max-width:768px){.first{gap:1px}.crumb{margin:0 6px;}}.crumb{margin:0 8px}.before\\:content-\\[\\'\\'\\]{gap:12px}.btn{line-height:32px;height:32px;&:hover{gap:3px}}.more:after{content:'…';gap:5px}.brace:after{content:\"{\";gap:6px}[accept='image/*']{gap:7px}/* x */.max-\\[70px\\]{gap:8px}@supports (display:grid){.grid{gap:11px}}.icon{background:url(\"data:,<svg style='fill:#0b4a7f;'>\")}.other{y:1}.last{width:9px}",
}
const sheetText = (file: string) => TEXTS[file] ?? null
const SHEETS = {
  sheets: [
    {
      file: CSS,
      urls: ["https://cdn.test/a.css"],
      published: ["https://cdn.test/a.css"],
      pages: ["https://a.test/"],
    },
  ],
  unread: [],
}
const FOUND = {
  value: "48px",
  rule: ".pager a { width: 48px; height: 48px }",
  file: CSS,
}

const NONE = { result: "없음" as const, note: "pager 로 찾음" }

const draftOf = (n: number) =>
  `## Components\n\n${Array.from({ length: n }, (_, i) => `- 부품 ${i}: 확인되지 않음\n`).join("")}`
const filled = (
  results: Array<Partial<CheckLine>>,
  originals: Originals = SHEETS
): CheckFile => {
  const made = checkFile(draftOf(results.length), originals, null)
  return {
    ...made,
    lines: made.lines.map((line, i) => ({ ...line, ...results[i] })),
  }
}
// Judged against the draft the file was made from, unless told otherwise.
const judged = (file: CheckFile, over: Partial<JudgeInput> = {}) =>
  judge(file, {
    draft: draftOf(file.lines.length),
    originals: { sheets: file.sheets, unread: file.unread },
    sheetText,
    returnedFor: null,
    reviewedSince: false,
    ...over,
  })

describe("judge", () => {
  it("holds a draft with an unanswered line", () => {
    const { step, problems } = judged(filled([NONE, {}]))
    expect(step).toBe("blocked")
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("부품 1")
  })

  it("holds a draft with a marked line the file does not list", () => {
    const file = filled([NONE])
    const { step, problems } = judged(file, { draft: draftOf(2) })
    expect(step).toBe("blocked")
    expect(problems[0]).toContain("부품 1")
  })

  it("does not hold a draft for an answer to a line it no longer has", () => {
    const file = filled([NONE, {}])
    expect(judged(file, { draft: draftOf(1) }).step).toBe("go-on")
  })

  it("lets a draft with nothing marked go on", () => {
    expect(judged(filled([])).step).toBe("go-on")
  })

  it("sends a draft back when a value is in the originals, and names it", () => {
    const { step, found } = judged(
      filled([{ result: "찾음", found: [FOUND] }, NONE])
    )
    expect(step).toBe("fix")
    expect(found.map((l) => l.text)).toEqual(["- 부품 0: 확인되지 않음"])
  })

  it("sends the same draft back until it was reviewed, and no later draft", () => {
    const file = filled([{ result: "찾음", found: [FOUND] }])
    expect(judged(file, { returnedFor: draftHash(draftOf(1)) }).step).toBe(
      "fix"
    )
    expect(
      judged(file, {
        returnedFor: draftHash(draftOf(1)),
        reviewedSince: true,
      }).step
    ).toBe("go-on")
    const later = judged(file, { returnedFor: "an earlier draft" })
    expect(later.step).toBe("go-on")
    expect(later.found).toHaveLength(1)
  })

  const WIDE = "@media (max-width: 768px)"
  const stepOf = (value: string, rule: string, media?: string) =>
    judged(
      filled([{ result: "찾음", found: [{ value, rule, media, file: CSS }] }])
    )

  it.each([
    ["a later rule of an @media", "0 6px", ".crumb { margin: 0 6px }", WIDE],
    ["the rule outside it", "0 8px", ".crumb{margin:0 8px}", undefined],
    ["a long rule cut with …", "#00508f", ":root{…--zone:#00508F…}", undefined],
    ["a long rule cut with ...", "9px", ":root{ ... --top:9px }", undefined],
    ["a cut rule's last line", "9px", ":root{… --top:9px}", undefined],
    [
      "a declaration another's name ends with",
      "32px",
      ".btn{…;height:32px…}",
      undefined,
    ],
    [
      "a rule that writes … itself",
      "5px",
      ".more:after{content:'…';gap:5px}",
      undefined,
    ],
    [
      "a rule with a brace in a string",
      "6px",
      `.brace:after{content:"{";gap:6px}`,
      undefined,
    ],
    [
      "a rule after /* in a string",
      "8px",
      ".max-\\[70px\\]{gap:8px}",
      undefined,
    ],
    [
      "a rule said with its @supports",
      "11px",
      ".grid{gap:11px}",
      "@supports (display:grid)",
    ],
    [
      "a value beside a ; in a string",
      "#0b4a7f",
      `.icon{background:url("data:,<svg style='fill:#0b4a7f;'>")}`,
      undefined,
    ],
    ["a nested rule by itself", "3px", "&:hover{gap:3px}", undefined],
    ["one declaration of a rule", "48px", ".pager a{…height:48px}", undefined],
  ])("takes %s", (_, value, rule, media) => {
    expect(stepOf(value, rule, media).problems).toEqual([])
  })

  it.each([
    ["a part of a number", "8px", ".pager a{…height:48px}", undefined],
    ["two values run together", "06px", ".crumb{margin:0 6px}", WIDE],
    [
      "a rule under @media said without it",
      "0 6px",
      ".crumb{margin:0 6px}",
      "",
    ],
    [
      "a rule under no @media said with one",
      "0 8px",
      ".crumb{margin:0 8px}",
      WIDE,
    ],
    [
      "a rule under another width",
      "0 6px",
      ".crumb{margin:0 6px}",
      "@media (max-width:480px)",
    ],
    ["a cut over the end of a rule", "48px", ":root{…width:48px…}", undefined],
    [
      "a cut that runs on into another rule",
      "9px",
      ".icon{…}.other{y:1}.last{width:9px}",
      undefined,
    ],
    [
      "a cut that runs on into an @media",
      "0 6px",
      `.pager a{…}${WIDE}{.first{gap:1px}.crumb{margin:0 6px}}`,
      undefined,
    ],
    [
      "an @media block given as the rule",
      "1px",
      `${WIDE}{.first{gap:1px}}`,
      undefined,
    ],
    [
      "a value only its selector has",
      "70px",
      ".max-\\[70px\\]{gap:8px}",
      undefined,
    ],
    [
      "a rule under @supports said without it",
      "11px",
      ".grid{gap:11px}",
      undefined,
    ],
    ["a cut inside a value", "#0050", ":root{…--zone:#0050…}", undefined],
    [
      "a narrower @media than the rule's",
      "0 6px",
      ".crumb{margin:0 6px}",
      `${WIDE} and (min-width:500px)`,
    ],
    ["a cut into a nested rule", "3px", ".btn{…gap:3px}", undefined],
    ["a rule that starts with the cut", "48px", "…{height:48px}", undefined],
    ["the tail of a selector", "48px", "a{width:48px;height:48px}", undefined],
    ["no selector", "48px", "width:48px", undefined],
  ])("holds %s", (_, value, rule, media) => {
    expect(stepOf(value, rule, media).step).toBe("blocked")
  })

  it("asks for the media a sheet was linked with", () => {
    const printed = {
      sheets: SHEETS.sheets.map((s) => ({ ...s, media: ["print"] })),
      unread: [],
    }
    const step = (media?: string) =>
      judged(
        filled([{ result: "찾음", found: [{ ...FOUND, media }] }], printed)
      ).step
    expect(step()).toBe("blocked")
    expect(step("print")).toBe("fix")
    expect(step("@media print")).toBe("fix")
  })

  it.each([
    ["no evidence", { result: "찾음" as const }],
    [
      "a rule the file does not hold",
      {
        result: "찾음" as const,
        found: [{ ...FOUND, rule: ".x{width:48px}" }],
      },
    ],
    [
      "a value its rule does not hold",
      { result: "찾음" as const, found: [{ ...FOUND, value: "40px" }] },
    ],
    [
      "an empty value",
      { result: "찾음" as const, found: [{ ...FOUND, value: " " }] },
    ],
    [
      "a file that is no kept original",
      { result: "찾음" as const, found: [{ ...FOUND, file: "research.md" }] },
    ],
    ["없음 and no note", { result: "없음" as const }],
    ["an unknown word", { result: "있음" as never }],
    [
      "읽지 못함 though every original was read",
      { result: "읽지 못함" as const, note: "큰 파일" },
    ],
  ])("holds an answer with %s", (_, answer) => {
    expect(judged(filled([answer])).step).toBe("blocked")
  })

  it("takes 읽지 못함 with its reason when an original could not be read", () => {
    const unread = {
      ...SHEETS,
      unread: [
        {
          page: "https://a.test/",
          url: "https://b.test/b.css",
          error: "HTTP 404",
        },
      ],
    }
    expect(judged(filled([{ result: "읽지 못함" }], unread)).step).toBe(
      "blocked"
    )
    const step = (note: string) =>
      judged(filled([{ result: "읽지 못함", note }], unread)).step
    expect(step("큰 파일")).toBe("blocked")
    expect(step("https://b.test/b.css.map 이 404")).toBe("blocked")
    expect(step("https://b.test/b.css 가 404")).toBe("go-on")
  })

  it("holds a hand-broken file instead of failing on it", () => {
    const file = filled([{ result: "찾음", found: {} as never }])
    expect(judged(file).step).toBe("blocked")
    expect(
      judged(filled([{ found: [null as never], result: "찾음" }])).step
    ).toBe("blocked")
  })
})

describe("checkFile", () => {
  it("keeps the answers of the lines a new draft still has", () => {
    const before = filled([NONE, { result: "찾음", found: [FOUND] }])
    const after = checkFile(
      "## Components\n\n- 부품 0: 확인되지 않음\n- 부품 2: 확인되지 않음\n",
      SHEETS,
      before
    )
    expect(after.lines.map((l) => l.result)).toEqual(["없음", ""])
  })

  it("asks again for what other originals did not have, and keeps what was found", () => {
    const before = filled([NONE, { result: "찾음", found: [FOUND] }])
    const more = {
      ...SHEETS,
      sheets: [
        ...SHEETS.sheets,
        {
          file: "board-prep/styles/new.css",
          urls: [],
          published: [],
          pages: [],
        },
      ],
    }
    expect(
      checkFile(draftOf(2), more, before).lines.map((l) => l.result)
    ).toEqual(["", "찾음"])
  })

  it("asks again when one of several equal lines is gone", () => {
    const same = (n: number) =>
      `## Shapes\n\n${"- 모서리: 확인되지 않음\n".repeat(n)}`
    const before = checkFile(same(2), SHEETS, null)
    before.lines[0]!.result = "없음"
    expect(
      checkFile(same(2), SHEETS, before).lines.map((l) => l.result)
    ).toEqual(["없음", ""])
    expect(
      checkFile(same(1), SHEETS, before).lines.map((l) => l.result)
    ).toEqual([""])
  })

  it("answers every line itself when there is no original at all", () => {
    const file = checkFile(draftOf(1), { sheets: [], unread: [] }, null)
    expect(file.lines[0]?.result).toBe("읽지 못함")
    expect(judged(file).step).toBe("go-on")
  })
})

describe("sheetsOfRecords", () => {
  const record = (page: string, stylesheets?: Array<unknown>) => ({
    requested_url: page,
    ...(stylesheets ? { stylesheets } : {}),
  })

  it("joins the pages of one file and keeps what could not be read", () => {
    const got = sheetsOfRecords([
      record("https://a.test/", [
        { kind: "file", url: "https://a.test/a.css", file: CSS },
        { kind: "file", url: "https://b.test/b.css", error: "HTTP 404" },
      ]),
      record("https://a.test/x", [
        { kind: "file", url: "https://a.test/a.css", file: CSS },
      ]),
    ])
    expect(got.sheets).toEqual([
      {
        file: CSS,
        urls: ["https://a.test/a.css"],
        published: ["https://a.test/a.css"],
        pages: ["https://a.test/", "https://a.test/x"],
      },
    ])
    expect(got.unread).toEqual([
      {
        page: "https://a.test/",
        url: "https://b.test/b.css",
        error: "HTTP 404",
      },
    ])
  })

  it("publishes only an address that serves the sheet's text", () => {
    const row = (kind: string, url: string) => ({ kind, url, file: CSS })
    const { sheets } = sheetsOfRecords([
      record("https://a.test/", [
        row("file", "data:text/css,a{gap:1px}"),
        row("style", "https://a.test/"),
        row("rules", "https://a.test/"),
        row("file", "https://a.test/a.css"),
      ]),
    ])
    expect(sheets[0]?.published).toEqual(["https://a.test/a.css"])
  })

  it("keeps a sheet's media only while every page narrows it", () => {
    const row = (media?: string) => ({
      kind: "file",
      url: "https://a.test/a.css",
      file: CSS,
      ...(media ? { media } : {}),
    })
    const mediaOf = (...rows: Array<unknown>) =>
      sheetsOfRecords([record("https://a.test/", rows)]).sheets[0]?.media
    expect(mediaOf(row("print"))).toEqual(["print"])
    expect(mediaOf(row("print"), row())).toBeUndefined()
    expect(mediaOf(row(), row("print"))).toBeUndefined()
  })

  it("counts a page collected before sheets were kept as not read", () => {
    const { sheets, unread } = sheetsOfRecords([record("https://a.test/")])
    expect(sheets).toEqual([])
    expect(unread).toHaveLength(1)
  })
})

describe("returnReview", () => {
  it("gives the author one blocking issue per line, with value, rule and address", () => {
    const file = filled([{ result: "찾음", found: [FOUND] }])
    const review = returnReview(draftOf(1), judged(file).found, SHEETS)
    expect(review).toMatchObject({
      passed: false,
      draft_sha256: draftHash(draftOf(1)),
    })
    expect(review.issues).toHaveLength(1)
    const [issue] = review.issues
    expect(issue).toMatchObject({ severity: "block", section: "## Components" })
    for (const part of [
      "부품 0",
      FOUND.value,
      FOUND.rule,
      "Cite the stylesheet https://cdn.test/a.css.",
    ])
      expect(issue?.fix).toContain(part)
  })

  it("has a value of a sheet with no address of its own cited to the page", () => {
    const page = "https://a.test/"
    const originals = sheetsOfRecords([
      {
        requested_url: page,
        stylesheets: [{ kind: "style", url: page, file: CSS }],
      },
    ])
    const file = filled([{ result: "찾음", found: [FOUND] }], originals)
    const review = returnReview(draftOf(1), judged(file).found, originals)
    expect(review.issues[0]?.fix).toContain(`Cite the page ${page}, and say`)
  })
})
