import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  checkRuleCopies,
  checkedGroups,
  parseCopyTable,
  readCopyRegions,
  settleCheckedCopies,
} from "./rule-copies"
import { defined } from "./defined"
import type { PullRequestReads } from "./github-pull-reads"

const LOCATIONS = ["adr.md", "rules.md", "agent.md", "rubric.md", "guide.md"]

const TABLE = [
  "# 사본 묶음",
  "",
  "| 묶음 | 정본 | 사본 |",
  "| --- | --- | --- |",
  "| `focus` | `adr.md` 「절」 | " +
    LOCATIONS.slice(1)
      .map((f) => `\`${f}\` 「절」`)
      .join("<br>") +
    " |",
].join("\n")

const doc = (rule: string, rest = "나머지"): string =>
  `## 절\n\n- 앞 <!-- copy:focus -->${rule}<!-- /copy:focus --> 뒤\n\n${rest}\n`

/** Every location holding `rule`, with `over` replacing some of them. */
const files = (
  rule: string,
  over: Record<string, string> = {}
): Map<string, string> =>
  new Map(LOCATIONS.map((f) => [f, over[f] ?? doc(rule)]))

const check = (
  before: ReadonlyMap<string, string>,
  after: ReadonlyMap<string, string>,
  table = TABLE
) =>
  checkRuleCopies({
    table,
    files: after,
    baseText: (file) => before.get(file) ?? null,
  })

describe("checkRuleCopies", () => {
  it("fails a branch that changed one of five copies, naming the other four", () => {
    const { broken, partial } = check(
      files("옛 규칙"),
      files("옛 규칙", { "rules.md": doc("새 규칙") })
    )
    expect(broken).toEqual([])
    expect(partial).toEqual([
      {
        group: "focus",
        changed: ["`rules.md` 「절」"],
        unchanged: [
          "`adr.md` 「절」",
          "`agent.md` 「절」",
          "`rubric.md` 「절」",
          "`guide.md` 「절」",
        ],
        files: LOCATIONS,
      },
    ])
  })

  it.each([
    ["every copy changed", files("새 규칙")],
    ["no copy changed", files("옛 규칙")],
    [
      "only text outside the markers changed",
      files("옛 규칙", { "rules.md": doc("옛 규칙", "딴 글") }),
    ],
    [
      "a copy only wraps its lines elsewhere",
      files("옛 규칙", { "rules.md": doc("옛\r\n  규칙") }),
    ],
  ])("passes when %s", (_, after) => {
    expect(check(files("옛 규칙"), after)).toEqual({ broken: [], partial: [] })
  })

  it("does not count a copy the base had no markers for as changed", () => {
    const before = files("규칙", { "guide.md": "## 절\n\n- 앞 규칙 뒤\n" })
    expect(check(before, files("규칙"))).toEqual({ broken: [], partial: [] })
    expect(check(new Map(), files("규칙"))).toEqual({ broken: [], partial: [] })
    // The rest are still held to each other.
    expect(
      check(before, files("규칙", { "rules.md": doc("새 규칙") })).partial[0]
        ?.unchanged
    ).toEqual(["`adr.md` 「절」", "`agent.md` 「절」", "`rubric.md` 「절」"])
  })

  it.each([
    [
      "a listed file has no markers",
      files("규칙", { "guide.md": "## 절\n\n규칙\n" }),
      TABLE,
      /`focus`.*guide\.md.*표시가 없다/,
    ],
    [
      "a listed file is gone",
      new Map([...files("규칙")].filter(([f]) => f !== "guide.md")),
      TABLE,
      /guide\.md.*파일이 없다/,
    ],
    [
      "the listed section is not above the markers",
      files("규칙", { "guide.md": doc("규칙").replace("## 절", "## 딴 곳") }),
      TABLE,
      /guide\.md.*「절」/,
    ],
    [
      "a marked file is not listed",
      new Map([...files("규칙"), ["extra.md", doc("규칙")]]),
      TABLE,
      /extra\.md.*`focus`.*표에 없다/,
    ],
    [
      "a marked group is not listed",
      new Map([
        ...files("규칙"),
        ["x.md", "a <!-- copy:b -->c<!-- /copy:b -->"],
      ]),
      TABLE,
      /x\.md.*`b`.*표에 없다/,
    ],
    [
      "the table has no group",
      files("규칙"),
      "# 빈 표\n",
      /묶음이 하나도 없다/,
    ],
  ])("reports a broken table when %s", (_, after, table, message) => {
    expect(check(files("규칙"), after, table).broken.join("\n")).toMatch(
      message
    )
  })
})

describe("readCopyRegions", () => {
  it("reads each group's text, overlapping groups and spaced markers included", () => {
    const { regions, problems } = readCopyRegions(
      "a <!--copy: x -->b <!-- copy:y -->c<!-- /copy:x --> d<!-- /copy:y -->"
    )
    expect(problems).toEqual([])
    expect(regions.get("x")?.text).toBe("b c")
    expect(regions.get("y")?.text).toBe("c d")
  })

  it("joins the places one document marks for a group", () => {
    const { regions, problems } = readCopyRegions(
      "<!-- copy:x -->a<!-- /copy:x --> 딴 글 <!-- copy:x -->b<!-- /copy:x -->"
    )
    expect(problems).toEqual([])
    expect(regions.get("x")?.text).toBe("a\nb")
  })

  it("does not read a placeholder or another comment as a marker", () => {
    const text = "`<!-- copy:<묶음 이름> -->` <!-- copyright x --> <!-- a -->"
    expect(readCopyRegions(text)).toEqual({ regions: new Map(), problems: [] })
  })

  it.each([
    ["never closed", "<!-- copy:x -->a", /`x`.*닫는 표시가 없다/],
    ["closed without opening", "a<!-- /copy:x -->", /`x`.*여는 표시가 없다/],
    [
      "opened again before it closes",
      "<!-- copy:x -->a<!-- copy:x -->b<!-- /copy:x -->",
      /`x`.*닫기 전에 다시/,
    ],
    ["empty", "<!-- copy:x --> <!-- /copy:x -->", /`x`.*비어 있다/],
  ])("reports a group %s", (_, text, message) => {
    expect(readCopyRegions(text).problems.join("\n")).toMatch(message)
  })
})

describe("parseCopyTable", () => {
  it.each([
    ["no canonical location", "| `a` | 없음 | `b.md` 「절」 |"],
    ["no copy", "| `a` | `a.md` 「절」 | |"],
    ["a location without its section", "| `a` | `a.md` 「절」 | `b.md` |"],
    [
      "one readable copy and one without its section",
      "| `a` | `a.md` 「절」 | `b.md` 「절」<br>`c.md` |",
    ],
    [
      "a name that is no marker name",
      "| 초점 | `a.md` 「절」 | `b.md` 「절」 |",
    ],
    ["the same file twice", "| `a` | `a.md` 「절」 | `a.md` 「다른 절」 |"],
  ])("reports a row with %s", (_, row) => {
    expect(parseCopyTable(row).problems).toHaveLength(1)
  })

  it("reports a group listed twice", () => {
    const row = "| `a` | `a.md` 「절」 | `b.md` 「절」 |"
    expect(parseCopyTable(`${row}\n${row}`).problems.join()).toMatch(/두 번/)
  })
})

describe("checkedGroups", () => {
  it("reads one group a line, with an optional reason after it", () => {
    expect(
      checkedGroups(
        "docs: x\n\nCopies-Checked: focus\r\nCopies-Checked: tabs 뜻은 같다\n"
      )
    ).toEqual(["focus", "tabs"])
  })

  it.each([
    "본문에서 Copies-Checked: focus 를 설명한다",
    "Copies-Checked:",
    "Copies-Checked:\nfocus",
    "  Copies-Checked: focus",
    "Copies-Checked: focus, 이유",
    "Copies-Checked: focus(이유)",
    "Copies-Checked: `focus`",
  ])("reads none in %j", (message) => {
    expect(checkedGroups(message)).toEqual([])
  })
})

describe("settleCheckedCopies", () => {
  const { partial } = check(
    files("옛 규칙"),
    files("옛 규칙", { "rules.md": doc("새 규칙") })
  )
  const finding = defined(partial[0], "the partial finding")
  const TRAILER = "x\n\nCopies-Checked: focus"

  const reads = (messages: Array<string>): PullRequestReads => ({
    pullsOf: (sha) =>
      Promise.resolve([{ number: 7, merged: true, mergeCommit: sha }]),
    commitsOf: () =>
      Promise.resolve(
        messages.map((message, i) => ({ sha: `c${i}`, message, parents: 1 }))
      ),
    filesOf: () => Promise.reject(new Error("not read")),
  })
  const settle = (
    messages: Array<string>,
    pull: PullRequestReads | null = null,
    log: Array<string> = []
  ) =>
    settleCheckedCopies(
      [finding],
      messages.map((message, i) => ({ sha: `s${i}`, message })),
      () => ["s0"],
      pull,
      (line) => log.push(line)
    )

  it("waives a group a commit in range names, and only that group", async () => {
    expect(await settle(["feat: a", TRAILER])).toEqual({
      waived: [finding],
      failed: [],
    })
    expect(await settle(["x\n\nCopies-Checked: focus-other"])).toEqual({
      waived: [],
      failed: [finding],
    })
  })

  it("reads the trailer from the PR behind a squash commit that lost it", async () => {
    const log: Array<string> = []
    expect(await settle(["squash"], reads(["a", TRAILER]), log)).toEqual({
      waived: [finding],
      failed: [],
    })
    expect(log.join()).toContain("PR #7")
    expect((await settle(["squash"], reads(["a"]))).failed).toEqual([finding])
  })

  it("fails, saying why, when that PR cannot be read", async () => {
    const log: Array<string> = []
    const down = {
      ...reads([]),
      pullsOf: () => Promise.reject(new Error("HTTP 502")),
    }
    expect((await settle(["squash"], down, log)).failed).toEqual([finding])
    expect(log.join()).toContain("HTTP 502")
  })
})

describe("the table in docs/rule-copies.md", () => {
  it("lists the focus floor's five places", () => {
    const { groups, problems } = parseCopyTable(
      readFileSync("docs/rule-copies.md", "utf8")
    )
    expect(problems).toEqual([])
    const floor = groups.find((g) => g.name === "focus-floor")
    expect(floor?.locations.map((l) => l.file)).toEqual([
      "docs/adr/0015-preview-shows-screen-then-same-zones.md",
      ".claude/rules/preview.md",
      ".claude/agents/preview-html-author.md",
      ".claude/skills/design-md/references/rubric-preview.md",
      "CONTRIBUTING.md",
    ])
  })
})
