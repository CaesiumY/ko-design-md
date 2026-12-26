import { describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_BOARD_KEYS,
  DESIGN_MD_BOARD_PREP_KB_CHANGED_KEYS,
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_BOARD_PREP_KB_REVIEW,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import {
  MAX_ROUNDS,
  boardTargets,
  carriedFindings,
  changedDecisions,
  changedKeys,
  checkFindings,
  nextStep,
  recheckLists,
  roundFindings,
  valueTargets,
} from "./revise"
import type { ListedBoard } from "./board-list"
import type { ReviewScope } from "./review"
import type { ReviewFinding, ReviewRound, RoundState } from "./revise"

// A review agent can misread what it checks. Before anything is fixed, each
// finding is held against the board it quotes, the value ledger and the files
// it cites; one that does not match what is there is set aside, not fixed.

const kbLedger = () => JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_LEDGER))
const kbReview = (): ReviewRound & { totals: { findings: number } } =>
  JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_REVIEW))

const finding = (more: Partial<ReviewFinding>): ReviewFinding => ({
  id: "r1-2-x-01",
  axis: 2,
  board: "Published",
  severity: "block",
  where: "",
  problem: "값이 틀리다",
  evidence: "",
  fix: "고친다",
  fix_owner: "board",
  ...more,
})

const round = (findings: Array<ReviewFinding>): ReviewRound => ({
  round: 1,
  by_board: findings.reduce<Record<string, Array<ReviewFinding>>>(
    (all, f) => ({ ...all, [f.board]: [...(all[f.board] ?? []), f] }),
    {}
  ),
  other_owners: [],
})

const PUBLISHED = `<!doctype html><html><body><x-dc><div>
<article><h3>KB Yellow Positive</h3><p>#FFBC00</p>
<p>color.group.kb-yellow-positive</p><p>R255 G188 B0</p></article>
<article><h3>모서리</h3><p>반경 3px</p></article>
</div></x-dc></body></html>`

const sources = () => ({
  boards: { Published: PUBLISHED },
  ledger: kbLedger(),
  files: [
    "board-prep/ledger/tokens.json",
    "board-prep/board-src/project/Published.dc.html",
    "board-assets/ci-color-main.jpg",
  ],
})

const ids = (list: Array<{ id: string }>) => list.map((f) => f.id)

describe("checkFindings", () => {
  it("keeps a finding that quotes the board and sets aside one that does not", () => {
    const quoted = finding({ id: "a", where: "KB Yellow Positive" })
    const misread = finding({ id: "b", where: "KB Yellow Negative" })
    const { kept, dropped } = checkFindings(round([quoted, misread]), sources())
    expect(ids(kept)).toEqual(["a"])
    expect(dropped.map((d) => d.finding.id)).toEqual(["b"])
    expect(dropped[0]?.reasons.join(" ")).toContain("KB Yellow Negative")
  })

  // A where that describes the place instead of quoting it still matches
  // when every value it names is on the board.
  it("takes a described place when every value it names is on the board", () => {
    const described = finding({ id: "a", where: "모서리 카드의 반경 3px" })
    const wrong = finding({ id: "b", where: "모서리 카드의 반경 4px" })
    const { kept } = checkFindings(round([described, wrong]), sources())
    expect(ids(kept)).toEqual(["a"])
  })

  // A finding filed under a layer or a key, not an artboard, may quote any
  // artboard or the ledger itself.
  it("holds a finding on no artboard to every artboard and the ledger", () => {
    const inLedger = finding({
      id: "a",
      board: "group-ci",
      where: "Pantone 130 C",
    })
    const nowhere = finding({
      id: "b",
      board: "group-ci",
      where: "Pantone 131 C",
    })
    const { kept } = checkFindings(round([inLedger, nowhere]), sources())
    expect(ids(kept)).toEqual(["a"])
  })

  it("sets aside a finding that names a ledger key the ledger lacks", () => {
    const known = finding({
      id: "a",
      where: "KB Yellow Positive",
      evidence:
        "tokens.json 의 color.group.kb-yellow-positive 와 web.desktop.* 항목",
    })
    const unknown = finding({
      id: "b",
      where: "KB Yellow Positive",
      evidence: "tokens.json 의 color.group.kb-yellow-negative",
    })
    const { kept, dropped } = checkFindings(round([known, unknown]), sources())
    expect(ids(kept)).toEqual(["a"])
    expect(dropped[0]?.reasons.join(" ")).toContain(
      "color.group.kb-yellow-negative"
    )
  })

  // The earlier onboarding's misreads were of this kind: the reviewer quoted
  // the ledger with words the entry does not hold.
  it("sets aside a finding that quotes a ledger field with other words", () => {
    const right = finding({
      id: "a",
      where: "KB Yellow Positive",
      evidence:
        "tokens.json color.group.kb-yellow-positive value='#FFBC00', props.RGB='R255 G188 B0'",
    })
    const misread = finding({
      id: "b",
      where: "KB Yellow Positive",
      evidence: "tokens.json color.group.kb-yellow-positive value='#FFBC01'",
    })
    const { kept, dropped } = checkFindings(round([right, misread]), sources())
    expect(ids(kept)).toEqual(["a"])
    expect(dropped[0]?.reasons.join(" ")).toContain("#FFBC01")
  })

  it("sets aside a finding whose evidence cites a file the cache lacks", () => {
    const there = finding({
      id: "a",
      where: "KB Yellow Positive",
      evidence: "board-assets/ci-color-main.jpg 의 첫 칸에서 #FFBC01",
    })
    const missing = finding({
      id: "b",
      where: "KB Yellow Positive",
      evidence: "board-assets/ci-color-sub.jpg 의 첫 칸에서 #FFBC01",
    })
    const { kept, dropped } = checkFindings(round([there, missing]), sources())
    expect(ids(kept)).toEqual(["a"])
    expect(dropped[0]?.reasons.join(" ")).toContain("ci-color-sub.jpg")
  })

  describe("with Korean in the names", () => {
    const entry = (
      key: string,
      value: string,
      props?: Record<string, string>
    ) => ({ key, value, props })
    const korean = (evidence: string) =>
      checkFindings(round([finding({ evidence })]), {
        boards: { Published: PUBLISHED },
        ledger: {
          entries: [
            entry("color.본문", "#222222"),
            entry("color.gray-본문", "#333333"),
            entry("color.gray-500", "#555555"),
            entry("font.본문.size", "14px", {
              굵기: "보통",
              굵기는: "그대로",
              "줄.높이": "20px",
            }),
            entry("색.본문", "#444444"),
            entry("color.메인 파랑", "#0000FF"),
          ],
        },
        files: [
          "board-assets/로고-a.png",
          "board-assets/logo.png",
          "board-assets/color.logo.png",
          "board-assets/메인 화면.png",
          "board-assets/logo.png복사.png",
          `board-assets/${"캡처.png".normalize("NFD")}`,
        ],
      })
    const reasons = (evidence: string) =>
      korean(evidence).dropped.flatMap((d) => d.reasons)

    it.each([
      "color.gray-본문 과 다르다",
      "color.gray-500과 다르다",
      "color.본문과 다르다",
      "color.본문",
      "font.본문 의 크기",
      "font.본문.*과 다르다",
      "color.gray-500이다.다음 줄은 맞다",
      "color.gray-500.다음 줄은 맞다",
      "font.본문.다음 줄은 맞다",
      "color.gray-500과color.본문 이 겹친다",
      "color.gray-500은100%다",
      "color.메인 파랑과 다르다",
      "(`color.gray-500`) 과 다르다",
      "색.본문과 다르다",
      "color.본문".normalize("NFD"),
    ])("keeps a finding that names a key the ledger holds: %s", (evidence) => {
      expect(reasons(evidence)).toEqual([])
    })

    it.each([
      "color.본문색-2 와 다르다",
      "color.gray-500@dark 와 다르다",
      "color.gray-500(진한) 과 다르다",
      "color.gray-500'진한' 과 다르다",
      "color.gray-500·본문 과 다르다",
      "색.없음",
      "맞다.다음 줄을 본다",
    ])(
      "keeps a finding whose key cannot be told from the sentence: %s",
      (evidence) => {
        expect(reasons(evidence)).toEqual([])
      }
    )

    it.each([
      "board-assets/color.gray-600 을 본다",
      "color.logo.png 를 본다",
      "color.logo.png를 본다",
    ])("reads no key in a path or a file name: %s", (evidence) => {
      expect(reasons(evidence)).toEqual([])
    })

    it.each([
      ["color.없는이름 을 든다", "color.없는이름"],
      ["color.gray-600과 다르다", "color.gray-600과"],
      ["color.gray-본문-진한 과 다르다", "color.gray-본문-진한"],
      ["color.gray-본 과 다르다", "color.gray-본"],
      ["토큰color.gray-600 과 다르다", "토큰color.gray-600"],
      ["GNB의color.gray-600 과 다르다", "GNB의color.gray-600"],
      ["color.gray-600과logo.png 를 본다", "color.gray-600과logo.png"],
      ["color.bg밝은-1 과 다르다", "color.bg밝은-1"],
      [
        "color.gray-500과color.gray-600 이 겹친다",
        "color.gray-500과color.gray-600",
      ],
    ])(
      "sets aside a finding that names no ledger key: %s",
      (evidence, name) => {
        expect(reasons(evidence)).toEqual([
          `값 정본에 없는 key 를 든다: ${name} (띄어 쓴 이름이면 더 길다)`,
        ])
      }
    )

    // Only a space can hide where a name starts or ends, so a reason tells the
    // whole word and says so.
    it.each([
      ["다른 화면.png 를 본다", "화면.png"],
      ["로고·a.png 를 본다", "로고·a.png"],
      ["로고@2x.png 를 본다", "로고@2x.png"],
      ["McDonald's-logo.png 를 본다", "McDonald's-logo.png"],
      ["없는.png.bak 를 본다", "없는.png.bak"],
      ["그림(`없는.png`)이다", "그림(`없는.png`)이다"],
      ["그림은 `없는.png`.", "`없는.png`."],
      ["(2)목록.png 를 본다", "(2)목록.png"],
      ["로고-a.png 와 a.png 를 본다", "a.png"],
    ])("tells the whole word a missing file is in: %s", (evidence, word) => {
      expect(reasons(evidence)).toEqual([
        `근거로 든 파일이 캐시에 없다: ${word} (띄어 쓴 이름이면 더 길다)`,
      ])
    })

    it.each([
      ["color.없는 이름 을 든다", "color.없는"],
      ["color.gray·본문 과 다르다", "color.gray·본문"],
      ["color.men's-blue 와 다르다", "color.men's-blue"],
      ["color.brand>primary 와 다르다", "color.brand>primary"],
      ["`color.없는이름`, 표의 key", "`color.없는이름`,"],
      ["color.없는이름.", "color.없는이름."],
    ])("tells the whole word an unknown key is in: %s", (evidence, word) => {
      expect(reasons(evidence)).toEqual([
        `값 정본에 없는 key 를 든다: ${word} (띄어 쓴 이름이면 더 길다)`,
      ])
    })

    it.each([
      "color.gray-500은 value='#555555'",
      "color.gray-500의value='#555555'",
      "color.gray-500 value=''",
      `color.gray-500 value='"Pretendard", serif'`,
      "font.본문.size props.없음=''",
      "font.본문.size props.줄 간격='20px'",
      "font.본문.size props.굵기='보통'",
      "font.본문.size props.굵기가='보통'",
      "font.본문.size props.굵기는='그대로'",
      "color.본문 대신 GNB의color.gray-500 value='#555555'",
      "font.본문.size props.줄.높이='20px'",
      "font.본문.size props.굵기='보통'".normalize("NFD"),
    ])("keeps a finding that quotes the field's words: %s", (evidence) => {
      expect(reasons(evidence)).toEqual([])
    })

    it.each([
      ["color.본문 value='#999999'", "color.본문 value"],
      ["color.gray-본문의 value='#999999'", "color.gray-본문 value"],
      ["color.gray-500의 value='#999999'", "color.gray-500 value"],
      ["color.gray-500의value='#999999'", "color.gray-500 value"],
      ["font.본문.size value='15px'", "font.본문.size value"],
      ["색.본문은 value='#999999'", "색.본문 value"],
      ["색.없음과color.gray-500 value='#999999'", "color.gray-500 value"],
      ["font.본문.size props.굵기='굵게'", "font.본문.size props.굵기"],
      ["font.본문.size props.굵기2='보통'", "font.본문.size props.굵기2"],
      ["font.본문.size props.굵='보통'", "font.본문.size props.굵"],
      ["color.메인 파랑 value='#999999'", "color.메인 파랑 value"],
      ["color.gray-500·본문 value='#999999'", "color.gray-500 value"],
      ["color.본문색-2 value='#999999'", "color.본문 value"],
    ])("sets aside a finding that quotes other words: %s", (evidence, name) => {
      expect(reasons(evidence)).toEqual([
        expect.stringContaining(`값 정본의 ${name} 에 그 글이 없다`),
      ])
    })

    it.each([
      ["color.gray-500·본문 value='#999999'", "color.gray-500·본문"],
      ["color.본문색-2 value='#999999'", "color.본문색-2"],
      ["`color.gray-500`의 value='#999999'", "`color.gray-500`의"],
      ["색은 color.메인 파랑의 value='#999999'", "color.메인 파랑의"],
    ])(
      "tells the whole word a quoted key was read in: %s",
      (evidence, word) => {
        expect(reasons(evidence)).toEqual([
          expect.stringContaining(
            `: #999999, 인용한 이름은 ${word} (띄어 쓴 이름이면 더 길다)`
          ),
        ])
      }
    )

    it.each([
      "로고-a.png 를 본다",
      "logo.png를 본다",
      "board-assets/로고-a.png를 본다",
      "메인 화면.png 를 본다",
      "캡처.png를 본다",
      "캐시의logo.png 를 본다",
      "틀리다.logo.png 를 본다",
      "logo.png.다음 줄은 맞다",
      "로고-a.png와logo.png를 본다",
      "logo.png복사.png 를 본다",
      "그림(logo.png)을 본다",
    ])("keeps a finding that cites a file the cache holds: %s", (evidence) => {
      expect(reasons(evidence)).toEqual([])
    })

    it.each([
      "홈메인 화면.png 를 본다",
      "로고·logo.png 를 본다",
      "로고@logo.png 를 본다",
      "logo.png-2 를 본다",
      "logo.png.bak 를 본다",
      "없는.png2 를 본다",
    ])(
      "keeps a finding whose file name cannot be told from the sentence: %s",
      (evidence) => {
        expect(reasons(evidence)).toEqual([])
      }
    )

    it.each([
      ["없는.png를 본다", "없는.png를"],
      ["없는.png 와 없는.png", "없는.png"],
      ["로고-b.png 를 본다", "로고-b.png"],
      ["새-logo.png 를 본다", "새-logo.png"],
      ["xlogo.png 를 본다", "xlogo.png"],
      ["2logo.png 를 본다", "2logo.png"],
      ["_logo.png 를 본다", "_logo.png"],
      ["없는.png와logo.png를 본다", "없는.png와logo.png를"],
      ["logo.png.svg 를 본다", "logo.png.svg"],
      ["logo.png.SVG 를 본다", "logo.png.SVG"],
      ["logo.png.Jpg 를 본다", "logo.png.Jpg"],
      ["a.logo.png 를 본다", "a.logo.png"],
    ])(
      "sets aside a finding that cites a missing file: %s",
      (evidence, name) => {
        expect(reasons(evidence)).toEqual([
          `근거로 든 파일이 캐시에 없다: ${name} (띄어 쓴 이름이면 더 길다)`,
        ])
      }
    )
  })

  // The user's own corrections are not a reading to check.
  it("keeps every finding of a round the user's corrections made", () => {
    const said = {
      ...round([finding({ id: "u2-01", axis: "user", where: "없는 구절" })]),
      from: "user" as const,
    }
    expect(ids(checkFindings(said, sources()).kept)).toEqual(["u2-01"])
  })

  it("reads the earlier onboarding's round file", () => {
    const { kept, dropped } = checkFindings(kbReview(), {
      boards: {},
      ledger: kbLedger(),
      files: [],
    })
    expect(kept.length + dropped.length).toBe(kbReview().totals.findings)
  })
})

// What gets fixed is picked by a script: the ledger and the decisions only
// when a kept finding is theirs; an artboard when a kept finding is on it or
// when it shows a value the ledger or decision fix changed.

const listed = (name: string, n: number, kind: string): ListedBoard => ({
  name,
  n,
  title: name,
  kind,
  tier: ["components", "decisions", "screen"].includes(kind) ? "judge" : "read",
})
// The thirteen boards of the earlier onboarding.
const KB_BOARDS = [
  listed("Main", 1, "main"),
  listed("Published", 2, "published"),
  listed("Logos", 3, "logo"),
  listed("ObservedColors", 4, "observed-colors"),
  listed("Typography", 5, "typography"),
  listed("Shape", 6, "shape"),
  listed("Components", 7, "components"),
  listed("ScreenDesktop", 8, "screen"),
  listed("ScreenMobile", 9, "screen"),
  listed("Voice", 10, "voice"),
  listed("Captures", 11, "captures"),
  listed("Open", 12, "decisions"),
  listed("OpenNotes", 13, "extra"),
]
const kbBoardKeys = (): Record<string, Array<string>> =>
  JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_BOARD_KEYS))
const kbChanged = () =>
  JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_CHANGED_KEYS))
const names = (list: Array<{ name: string }>) => list.map((b) => b.name)

describe("valueTargets", () => {
  it("fixes the ledger only for findings it owns and the decisions for policy findings", () => {
    const kept = roundFindings(kbReview())
    expect(valueTargets(kbReview(), kept)).toEqual({
      ledger: ["r1-1-app-01", "r1-2-typo-01+r1-4-typ-02"],
      decisions: ["r1-3-dark-02", "missing_decisions"],
    })
    const none = { ...kbReview(), missing_decisions: [] }
    const boardsOnly = kept.filter(
      (f) => f.fix_owner === "board" && f.axis !== 3
    )
    expect(valueTargets(none, boardsOnly)).toEqual({
      ledger: [],
      decisions: [],
    })
  })

  it("fixes the decisions when the review found a missing decision", () => {
    const missing = { ...kbReview(), missing_decisions: ["한 줄 소개 문구"] }
    expect(valueTargets(missing, []).decisions).toEqual(["missing_decisions"])
  })
})

describe("changedKeys", () => {
  it("lists the keys and fields the ledger fix changed", () => {
    const before = kbLedger()
    const after = kbLedger()
    const mix = after.entries.find(
      (e: { key: string }) => e.key === "web.desktop.font.mix"
    )
    mix.detail = `${mix.detail} 고쳤다.`
    mix.ids = [...mix.ids, "rev1-01"]
    expect(changedKeys(before, after)).toEqual(kbChanged())
    expect(changedKeys(before, kbLedger())).toEqual({ changed: [] })
  })

  it("lists the decisions the decision fix changed, added or removed", () => {
    const before = {
      decisions: [
        { id: "dark", recommendation: "A" },
        { id: "logo", recommendation: "A" },
      ],
    }
    const after = {
      revised: { round: 1 },
      decisions: [
        { id: "dark", recommendation: "B" },
        { id: "logo", recommendation: "A" },
        { id: "tagline", recommendation: "A" },
      ],
    }
    expect(changedDecisions(before, after)).toEqual(["dark", "tagline"])
  })
})

describe("boardTargets", () => {
  // From the second round on a finding that does not block sends no board back.
  describe("in a later round", () => {
    const later = (more: Partial<Parameters<typeof boardTargets>[0]> = {}) =>
      boardTargets({
        boards: KB_BOARDS,
        kept: [],
        boardKeys: kbBoardKeys(),
        changed: { changed: [] },
        decisionsChanged: false,
        blockingOnly: true,
        ...more,
      })
    const on = (board: string, severity: "block" | "warn" | "note") =>
      finding({ id: `${board}-${severity}`, board, severity })

    it.each([
      ["there is no finding", [], []],
      ["it has only a warn and a note", ["warn", "note"], []],
      ["it has a blocking finding", ["block"], ["Shape"]],
    ] as const)("fixes a board when %s", (_, severities, picked) => {
      const kept = severities.map((severity) => on("Shape", severity))
      expect(names(later({ kept }))).toEqual(picked)
    })

    it("fixes only the boards that show a changed value", () => {
      const changed = {
        changed: [{ key: "web.desktop.color.surface.f2", f: ["value"] }],
      }
      const kept = [on("Shape", "warn")]
      expect(names(later({ kept, changed }))).toEqual([
        "ObservedColors",
        "ScreenDesktop",
      ])
    })

    it("fixes only the boards that carry a changed decision", () => {
      const kept = [on("Shape", "warn")]
      expect(names(later({ kept, decisionsChanged: true }))).toEqual([
        "Main",
        "Open",
      ])
    })

    it("hands a board it fixes every finding left on it", () => {
      const kept = [on("Shape", "note"), on("Shape", "block")]
      expect(later({ kept })[0]?.findings).toEqual([
        "Shape-note",
        "Shape-block",
      ])
    })
  })

  it("leaves out only the boards with no finding that show no changed value", () => {
    const picked = boardTargets({
      boards: KB_BOARDS,
      kept: roundFindings(kbReview()),
      boardKeys: kbBoardKeys(),
      changed: kbChanged(),
      decisionsChanged: false,
    })
    expect(names(picked)).toEqual([
      "Main",
      "Published",
      "Typography",
      "Shape",
      "Open",
    ])
  })

  it("takes a board that shows a changed value though no finding is on it", () => {
    const picked = boardTargets({
      boards: KB_BOARDS,
      kept: [],
      boardKeys: kbBoardKeys(),
      changed: {
        changed: [{ key: "web.desktop.color.surface.f2", f: ["value"] }],
      },
      decisionsChanged: false,
    })
    expect(names(picked)).toEqual(["ObservedColors", "ScreenDesktop"])
    expect(picked[0]).toMatchObject({
      n: 4,
      tier: "read",
      findings: [],
      changed_keys: ["web.desktop.color.surface.f2"],
      decisions_changed: false,
    })
  })

  it("takes the boards that carry the decisions when the decisions changed", () => {
    const picked = boardTargets({
      boards: KB_BOARDS,
      kept: [],
      boardKeys: kbBoardKeys(),
      changed: { changed: [] },
      decisionsChanged: true,
    })
    expect(names(picked)).toEqual(["Main", "Open"])
  })

  it("names each board's kept findings by id", () => {
    const picked = boardTargets({
      boards: KB_BOARDS,
      kept: roundFindings(kbReview()),
      boardKeys: kbBoardKeys(),
      changed: { changed: [] },
      decisionsChanged: false,
    })
    expect(picked.find((b) => b.name === "Shape")?.findings).toEqual([
      "r1-2-shape-01",
      "r1-4-shape-01",
    ])
  })
})

// Each step leaves a file, so a call that finds a round's files skips what
// that round already did and goes on from where the run stopped.
describe("nextStep", () => {
  const reviewed = (n: number, more: Partial<RoundState> = {}): RoundState => ({
    round: n,
    user: false,
    blocks: null,
    valuesFixed: false,
    boardsPicked: false,
    fixed: false,
    more: false,
    ...more,
  })

  it("starts with the first review", () => {
    expect(nextStep([])).toEqual({ step: "review", round: 1 })
  })

  it("goes on from the step the round's files have not reached", () => {
    expect(nextStep([reviewed(1)])).toEqual({ step: "check", round: 1 })
    expect(nextStep([reviewed(1, { blocks: 4 })])).toEqual({
      step: "fix-values",
      round: 1,
    })
    expect(nextStep([reviewed(1, { blocks: 4, valuesFixed: true })])).toEqual({
      step: "pick-boards",
      round: 1,
    })
    expect(nextStep([reviewed(1, { blocks: 4, boardsPicked: true })])).toEqual({
      step: "fix-boards",
      round: 1,
    })
    expect(
      nextStep([reviewed(1, { blocks: 4, boardsPicked: true, fixed: true })])
    ).toEqual({ step: "review", round: 2 })
  })

  it("skips finished rounds and ends when a round has no blocking finding", () => {
    const done = { blocks: 13, boardsPicked: true, fixed: true }
    expect(nextStep([reviewed(1, done), reviewed(2, { blocks: 0 })])).toEqual({
      step: "clean",
      round: 2,
    })
  })

  it(`asks the user once ${MAX_ROUNDS} reviews still leave a blocking finding`, () => {
    const done = { blocks: 5, boardsPicked: true, fixed: true }
    const three = [
      reviewed(1, done),
      reviewed(2, done),
      reviewed(3, { blocks: 1 }),
    ]
    expect(nextStep(three)).toEqual({ step: "ask", round: 3 })
    three[2] = reviewed(3, { blocks: 1, more: true })
    expect(nextStep(three)).toEqual({ step: "fix-values", round: 3 })
    three[2] = reviewed(3, { blocks: 1, more: true, valuesFixed: true })
    expect(nextStep(three)).toEqual({ step: "pick-boards", round: 3 })
  })

  it.each([
    ["as many", 4, "ask"],
    ["more", 5, "ask"],
    ["fewer", 3, "fix-values"],
  ])("goes by whether a round left %s blocking findings", (_, blocks, step) => {
    const done = { blocks: 4, boardsPicked: true, fixed: true }
    const rounds = [reviewed(1, done), reviewed(2, { blocks })]
    expect(nextStep(rounds)).toEqual({ step, round: 2 })
    const more = [reviewed(1, done), reviewed(2, { blocks, more: true })]
    expect(nextStep(more)).toEqual({ step: "fix-values", round: 2 })
  })

  // 고치고 다시 at the approval: the user's corrections make a round of their
  // own, and the reviews after it count again from none.
  it("counts the reviews after the user's corrections afresh", () => {
    const done = { blocks: 5, boardsPicked: true, fixed: true }
    const rounds = [
      reviewed(1, done),
      reviewed(2, done),
      reviewed(3, { blocks: 0 }),
      reviewed(4, { ...done, user: true }),
      reviewed(5, { blocks: 6 }),
    ]
    expect(nextStep(rounds)).toEqual({ step: "fix-values", round: 5 })
    expect(nextStep(rounds.slice(0, 4))).toEqual({ step: "review", round: 5 })
  })
})

// A later review looks only at what the last fixes touched; what it does not
// look at stands as the round before left it.
describe("recheckLists", () => {
  const scope = (more: Partial<ReviewScope> = {}): ReviewScope => ({
    boards: [],
    keys: [],
    policy: false,
    ...more,
  })
  const lists = (more: Partial<ReviewFinding>, seen: ReviewScope | null) =>
    recheckLists([finding({ id: "x", ...more })], seen, {
      boards: KB_BOARDS.map((b) => b.name),
      ledger: kbLedger(),
    })
  const none = { source: {}, value: {}, policy: [], visual: {}, rest: [] }

  it("has nothing to look at again in a review of everything", () => {
    expect(lists({ board: "Shape" }, null)).toEqual(none)
  })

  it("gives a finding to the agent that looks at its board", () => {
    const seen = scope({ boards: ["Main"] })
    const main = { ...none, value: { Main: ["x"] } }
    expect(lists({ board: "Main" }, seen)).toEqual(main)
    expect(lists({ board: "Main", axis: 1 }, seen)).toEqual(main)
    expect(lists({ board: "Main", axis: [2, 4] }, seen)).toEqual(main)
    expect(lists({ board: "Main", axis: 4 }, seen)).toEqual({
      ...none,
      visual: { Main: ["x"] },
    })
    expect(lists({ board: "Shape" }, seen)).toEqual(none)
  })

  // A cropped logo breaks policy on the board, and fixing it changes no
  // decision, so the policy axis may not run again.
  it("gives a policy finding to the policy axis, or to its fixed board", () => {
    const policy = { axis: 3, board: "Open" }
    const open = scope({ boards: ["Open"] })
    expect(lists(policy, open)).toEqual({ ...none, value: { Open: ["x"] } })
    expect(lists(policy, scope({ policy: true }))).toEqual({
      ...none,
      policy: ["x"],
    })
    const decision = { ...policy, board: "decisions" }
    expect(lists(decision, open)).toEqual({ ...none, rest: ["x"] })
  })

  it.each([
    ["a key of the layer", "color.group.kb-yellow-positive 의 값"],
    ["no key", "Pantone 130 C"],
  ])("gives a finding that names %s to its layer's agent", (_, where) => {
    const layer = { board: "group-ci", axis: 1, where, evidence: "" }
    const seen = scope({ keys: ["color.group.kb-yellow-positive"] })
    expect(lists(layer, seen)).toEqual({
      ...none,
      source: { "group-ci": ["x"] },
    })
  })

  it("gives a block on no artboard that no agent looks at to one of its own", () => {
    const seen = scope({ boards: ["Main"] })
    for (const board of ["canvas", "group-ci"]) {
      const left = { board, where: "Pantone 130 C" }
      expect(lists(left, seen)).toEqual({ ...none, rest: ["x"] })
      expect(lists({ ...left, severity: "warn" }, seen)).toEqual(none)
    }
  })
})

describe("carriedFindings", () => {
  const left = ["a", "b", "c"].map((id) => finding({ id }))
  const recheck = {
    source: {},
    value: { Main: ["a"], Open: ["b"] },
    policy: [],
    visual: {},
    rest: ["c"],
  }
  const carried = (parts?: ReviewRound["parts"]) =>
    ids(carriedFindings(left, { parts }, recheck))

  it("carries what the agent it was given to did not see fixed", () => {
    const pair = { axis: 2, part: "Main+Open", failed: false }
    const rest = { axis: 0, part: "recheck", failed: false }
    expect(carried([{ ...pair, settled: ["a"] }, rest])).toEqual(["b", "c"])
    expect(carried([pair, { ...rest, settled: ["c"] }])).toEqual(["a", "b"])
  })

  // Two agents of one axis can give their findings the same id.
  it("carries an id two agents share until both saw theirs fixed", () => {
    const shared = { ...recheck, value: { Main: ["a"], Open: ["a"] } }
    const on = (part: string, settled: Array<string>) => ({
      axis: 2,
      part,
      failed: false,
      settled,
    })
    const after = (parts: ReviewRound["parts"]) =>
      ids(carriedFindings([finding({ id: "a" })], { parts }, shared))
    expect(after([on("Main", ["a"]), on("Open", [])])).toEqual(["a"])
    expect(after([on("Main", ["a"]), on("Open", ["a"])])).toEqual([])
  })

  it("takes no word of an agent the finding was not given to", () => {
    const other = { axis: 4, part: "Main", failed: false, settled: ["a", "b"] }
    expect(carried([other])).toEqual(["a", "b", "c"])
  })

  it("carries everything when no agent answered", () => {
    expect(carried([{ axis: 2, part: "Main", failed: true }])).toHaveLength(3)
    expect(carried()).toHaveLength(3)
  })
})
