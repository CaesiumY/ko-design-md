import { describe, expect, it } from "vitest"
import { readTerms, termsStop, termsWithAnswer } from "./usage-terms"

const AT = "2026-12-26T02:00:00.000Z"

const found = (place: string, about: Array<string>, verdict = "가능") => ({
  place,
  about,
  url: "https://brand.example/terms",
  read_on: "2026-12-26",
  verdict,
  quote: "로고는 원형 그대로 사용할 수 있습니다.",
})
const absent = (place: string, about: Array<string>) => ({
  place,
  about,
  read_on: "2026-12-26",
  verdict: "찾지 못함",
  note: "바닥글과 사이트맵을 봤으나 없음",
})

const ALL = ["로고", "색", "문장", "그림", "서체", "자동 수집"]
const PLACES = [
  "이용약관",
  "저작권 안내",
  "상표와 CI 규정",
  "브랜드 사이트",
  "뉴스룸",
  "서체 이용 조건",
]

type Row = Record<string, unknown>
const nothingFound = (): Array<Row> => PLACES.map((p) => absent(p, ALL))
const text = (rows: Array<Row>, more: object = {}) =>
  JSON.stringify({ public_institution: false, rows, ...more })
const swap = (place: string, row: Row) =>
  nothingFound().map((r) => (r.place === place ? row : r))

describe("readTerms", () => {
  it("says there is no record", () => {
    expect(readTerms(null).status).toBe("missing")
  })

  it("asks the user about a forbidden or conditional row nobody answered", () => {
    for (const verdict of ["금지", "조건부"]) {
      const row = found("브랜드 사이트", ["로고"], verdict)
      const terms = readTerms(text(swap("브랜드 사이트", row)))
      expect(terms.status, verdict).toBe("ask")
      expect(terms.blocking.map((r) => r.place)).toEqual(["브랜드 사이트"])
    }
  })

  it("is settled once the user's answer is kept, and keeps their words", () => {
    const asked = text(
      swap("브랜드 사이트", found("브랜드 사이트", ["로고"], "금지"))
    )
    const answered = termsWithAnswer(asked, "식별용이니 이어 가 주세요", [], AT)
    const terms = readTerms(answered)
    expect(terms.status).toBe("settled")
    expect(terms.answer).toEqual({
      said: "식별용이니 이어 가 주세요",
      without: [],
      answered_at: AT,
    })
  })

  it("asks again when a blocking row is added or changed after the answer", () => {
    const rows = swap(
      "브랜드 사이트",
      found("브랜드 사이트", ["로고"], "조건부")
    )
    const answered = JSON.parse(
      termsWithAnswer(text(rows), "이어 가기", [], AT)
    ) as { rows: Array<Row> }
    const added = structuredClone(answered)
    added.rows.push(found("이용약관", ["그림"], "금지"))
    expect(readTerms(JSON.stringify(added)).status).toBe("ask")
    const reworded = structuredClone(answered)
    for (const row of reworded.rows)
      if (row.verdict === "조건부") row.quote = "사전 승인 없이는 쓸 수 없다."
    expect(readTerms(JSON.stringify(reworded)).status).toBe("ask")
    const unrelated = structuredClone(answered)
    unrelated.rows.push(found("이용약관", ["문장"], "가능"))
    expect(readTerms(JSON.stringify(unrelated)).status).toBe("settled")
  })

  it("does not stop on 찾지 못함 alone, and never counts it as 가능", () => {
    const terms = readTerms(text(nothingFound()))
    expect(terms.status).toBe("settled")
    expect(terms.rows.map((r) => r.verdict)).not.toContain("가능")
    expect(terms.unknown).toEqual(ALL)
  })

  it("lists as unknown only the subjects no row found terms for", () => {
    const row = found("상표와 CI 규정", ["로고", "색"])
    expect(readTerms(text(swap("상표와 CI 규정", row))).unknown).toEqual([
      "문장",
      "그림",
      "서체",
      "자동 수집",
    ])
  })

  it("refuses a record that leaves out a place or a subject", () => {
    const noSite = nothingFound().filter((r) => r.place !== "브랜드 사이트")
    expect(readTerms(text(noSite))).toMatchObject({ status: "broken" })
    expect(readTerms(text(noSite)).problems.join()).toContain("브랜드 사이트")

    const noFonts = PLACES.map((p) => absent(p, ALL.slice(0, 4)))
    const { status, problems } = readTerms(text(noFonts))
    expect(status).toBe("broken")
    expect(problems.join()).toContain("서체")
    expect(problems.join()).toContain("자동 수집")
  })

  it("holds a public institution to the KOGL mark of its logo, colour and font pages", () => {
    const pub = { public_institution: true }
    const missing = readTerms(text(nothingFound(), pub))
    expect(missing.status).toBe("broken")
    expect(missing.problems).toHaveLength(3)

    const marked = [
      ...nothingFound(),
      found("공공누리 표시", ["로고"], "조건부"),
      found("공공누리 표시", ["색"], "조건부"),
      absent("공공누리 표시", ["서체"]),
    ]
    expect(readTerms(text(marked, pub)).status).toBe("ask")

    // One page can carry the mark for all three.
    const together = found("공공누리 표시", ["로고", "색", "서체"], "조건부")
    const one = text([...nothingFound(), together], pub)
    expect(readTerms(one).status).toBe("ask")
  })

  it.each([
    ["not JSON", "{"],
    ["null", "null"],
    ["a list", "[]"],
    ["no rows", JSON.stringify({ public_institution: false })],
    ["empty rows", text([])],
    ["no institution answer", JSON.stringify({ rows: nothingFound() })],
    ["a row that is null", text([...nothingFound(), null as unknown as Row])],
    ["an unknown place", text([...nothingFound(), found("블로그", ["로고"])])],
    ["an unknown subject", text([...nothingFound(), found("뉴스룸", ["말"])])],
    ["no subject", text([...nothingFound(), found("뉴스룸", [])])],
    [
      "an unknown verdict",
      text([...nothingFound(), found("뉴스룸", ["로고"], "허용")]),
    ],
    [
      "no address",
      text([...nothingFound(), { ...found("뉴스룸", ["로고"]), url: "" }]),
    ],
    [
      "an address that is not http(s)",
      text([
        ...nothingFound(),
        { ...found("뉴스룸", ["로고"]), url: "file:///a" },
      ]),
    ],
    [
      "no quoted text",
      text([...nothingFound(), { ...found("뉴스룸", ["로고"]), quote: " " }]),
    ],
    [
      "a day that does not exist",
      text([
        ...nothingFound(),
        { ...found("뉴스룸", ["로고"]), read_on: "2026-02-30" },
      ]),
    ],
    [
      "찾지 못함 without where it looked",
      text([...nothingFound(), { ...absent("뉴스룸", ["로고"]), note: "" }]),
    ],
  ])("does not take a record with %s", (_what, record) => {
    const terms = readTerms(record)
    expect(terms.status).toBe("broken")
    expect(terms.problems.length).toBeGreaterThan(0)
  })
})

describe("termsWithAnswer", () => {
  it("keeps the uses the user left out, only ones a blocking row is about", () => {
    const asked = text([
      ...nothingFound(),
      found("이용약관", ["그림", "로고"], "금지"),
    ])
    const kept = readTerms(termsWithAnswer(asked, "그림은 빼고", ["그림"], AT))
    expect(kept.answer?.without).toEqual(["그림"])
    expect(() => termsWithAnswer(asked, "네", ["서체"], AT)).toThrow("서체")
    expect(() => termsWithAnswer(asked, "네", ["말"], AT)).toThrow("말")
    expect(() => termsWithAnswer(asked, "네", ["그림", "그림"], AT)).toThrow(
      "twice"
    )
  })

  it("stops at terms that forbid automated collection, whatever the user says", () => {
    const row = found("이용약관", ["그림", "자동 수집"], "금지")
    const banned = text([...nothingFound(), row])
    const terms = readTerms(banned)
    expect(terms.status).toBe("stop")
    expect(termsStop(terms)).toContain("자동 수집")
    expect(() => termsWithAnswer(banned, "이어 가기", [], AT)).toThrow("stop")

    // An answer kept while the row was conditional opens nothing either.
    const asked = text([...nothingFound(), { ...row, verdict: "조건부" }])
    const kept = termsWithAnswer(asked, "승인을 받았어요", [], AT)
    expect(readTerms(kept).status).toBe("settled")
    const worse = kept.replace('"조건부"', '"금지"')
    expect(readTerms(worse).status).toBe("stop")
  })

  it("stops before the other places are looked in, on a row that reads", () => {
    const row = found("이용약관", ["자동 수집"], "금지")
    expect(readTerms(text([row])).status).toBe("stop")
    expect(readTerms(text([{ ...row, quote: "" }])).status).toBe("broken")
  })

  it("refuses a day that has not come yet, with a day's room for time zones", () => {
    const now = new Date("2026-12-26T23:00:00Z")
    const read = (read_on: string) =>
      readTerms(
        text(swap("뉴스룸", { ...absent("뉴스룸", ["로고"]), read_on })),
        now
      ).status
    expect(read("2026-12-27")).toBe("settled")
    expect(read("2026-12-28")).toBe("broken")
  })

  it("lets nobody leave out what an entry cannot be made without", () => {
    const needed = ["로고", "색", "자동 수집"]
    const asked = text([...nothingFound(), found("이용약관", needed, "조건부")])
    for (const subject of needed)
      expect(() => termsWithAnswer(asked, "네", [subject], AT)).toThrow(subject)
  })

  it("asks again when the kept answer's left-out uses do not read", () => {
    const asked = text(swap("뉴스룸", found("뉴스룸", ["그림"], "금지")))
    const kept = JSON.parse(termsWithAnswer(asked, "네", ["그림"], AT)) as {
      answer: Record<string, unknown>
    }
    for (const without of [undefined, "그림", [1], ["서체"]]) {
      kept.answer.without = without
      expect(readTerms(JSON.stringify(kept)).status).toBe("ask")
    }
  })

  it("takes no empty answer, and none where there is nothing to ask", () => {
    const asked = text(swap("뉴스룸", found("뉴스룸", ["그림"], "금지")))
    expect(() => termsWithAnswer(asked, "  ", [], AT)).toThrow()
    expect(() => termsWithAnswer(text(nothingFound()), "네", [], AT)).toThrow()
    expect(() => termsWithAnswer("{", "네", [], AT)).toThrow()
  })
})
