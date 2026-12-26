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
`

describe("markedLines", () => {
  const lines = markedLines(DRAFT)

  it("finds the marked sentence, row or line, with where it stands", () => {
    expect(lines.map((l) => [l.line, l.section, l.text])).toEqual([
      [
        4,
        "frontmatter",
        "zone: oklch(0.4 0.1 254)   # 구역 색. 눌림 값은 관측되지 않음",
      ],
      [14, "## Components", "쪽 번호의 크기는 확인되지 않았다."],
      [
        18,
        "## Components",
        "- 라디오 크기: ≈ 20px (캡처에서 추정) 글자는 14px 다",
      ],
      [23, "## Components", "| 팝업 모서리 | 8px (가정) |"],
      [27, "## Components", "ease-out: 200ms   # 확인하지 못함"],
      [32, "## Known Gaps", "- 입력 오류 모습."],
    ])
  })

  it("lists a repeated line once", () => {
    const row = "| 칩 | ≈ 4px |"
    expect(markedLines(`## Shapes\n\n${row}\n${row}\n`)).toHaveLength(1)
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
    "1rem 은 10px 로 가정한 값이다",
    "굵기는 미확인이다",
    "무슨 서체인지 모른다",
    "(no published elevation system; observed shadows are minimal)",
  ])("takes as a mark: %s", (text) => {
    expect(one(text)).toBe(1)
  })

  it.each([
    "가정용 전기 요금 화면이다",
    "가정에서 쓰는 서비스다",
    "가정 간편식 카드다",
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
    ":root{--zone:#00508F}.pager a{width: 48px;height:48px}@media(max-width:768px){.crumb{background:var(--zone)}}",
}
const sheetText = (file: string) => TEXTS[file] ?? null
const SHEETS = {
  sheets: [
    { file: CSS, urls: ["https://a.test/a.css"], pages: ["https://a.test/"] },
  ],
  unread: [],
}
const FOUND = {
  value: "48px",
  rule: ".pager a { width: 48px; height: 48px }",
  file: CSS,
}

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
    ...over,
  })

describe("judge", () => {
  it("holds a draft with an unanswered line", () => {
    const { step, problems } = judged(filled([{ result: "없음" }, {}]))
    expect(step).toBe("blocked")
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("부품 1")
  })

  it("holds a draft with a marked line the file does not list", () => {
    const file = filled([{ result: "없음" }])
    const { step, problems } = judged(file, { draft: draftOf(2) })
    expect(step).toBe("blocked")
    expect(problems[0]).toContain("부품 1")
  })

  it("does not hold a draft for an answer to a line it no longer has", () => {
    const file = filled([{ result: "없음" }, {}])
    expect(judged(file, { draft: draftOf(1) }).step).toBe("go-on")
  })

  it("lets a draft with nothing marked go on", () => {
    expect(judged(filled([])).step).toBe("go-on")
  })

  it("sends a draft back when a value is in the originals, and names it", () => {
    const { step, found } = judged(
      filled([{ result: "찾음", found: [FOUND] }, { result: "없음" }])
    )
    expect(step).toBe("fix")
    expect(found.map((l) => l.text)).toEqual(["- 부품 0: 확인되지 않음"])
  })

  it("keeps asking for the same draft's fix, and sends no later draft back", () => {
    const file = filled([{ result: "찾음", found: [FOUND] }])
    expect(judged(file, { returnedFor: draftHash(draftOf(1)) }).step).toBe(
      "fix"
    )
    const later = judged(file, { returnedFor: "an earlier draft" })
    expect(later.step).toBe("go-on")
    expect(later.found).toHaveLength(1)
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
    expect(
      judged(filled([{ result: "읽지 못함", note: "b.css 가 404" }], unread))
        .step
    ).toBe("go-on")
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
    const before = filled([
      { result: "없음" },
      { result: "찾음", found: [FOUND] },
    ])
    const after = checkFile(
      "## Components\n\n- 부품 0: 확인되지 않음\n- 부품 2: 확인되지 않음\n",
      SHEETS,
      before
    )
    expect(after.lines.map((l) => l.result)).toEqual(["없음", ""])
  })

  it("asks again for what other originals did not have, and keeps what was found", () => {
    const before = filled([
      { result: "없음" },
      { result: "찾음", found: [FOUND] },
    ])
    const more = {
      ...SHEETS,
      sheets: [
        ...SHEETS.sheets,
        { file: "board-prep/styles/new.css", urls: [], pages: [] },
      ],
    }
    expect(
      checkFile(draftOf(2), more, before).lines.map((l) => l.result)
    ).toEqual(["", "찾음"])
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

  it("counts a page collected before sheets were kept as not read", () => {
    const { sheets, unread } = sheetsOfRecords([record("https://a.test/")])
    expect(sheets).toEqual([])
    expect(unread).toHaveLength(1)
  })
})

describe("returnReview", () => {
  it("gives the author one blocking issue per line, with value, rule and page", () => {
    const file = filled([{ result: "찾음", found: [FOUND] }])
    const review = returnReview(draftOf(1), judged(file).found, SHEETS)
    expect(review).toMatchObject({
      passed: false,
      draft_sha256: draftHash(draftOf(1)),
    })
    expect(review.issues).toHaveLength(1)
    const [issue] = review.issues
    expect(issue).toMatchObject({ severity: "block", section: "## Components" })
    for (const part of ["부품 0", FOUND.value, FOUND.rule, "https://a.test/"])
      expect(issue?.fix).toContain(part)
  })
})
