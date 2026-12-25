import { describe, expect, it } from "vitest"
import {
  BOARD_KINDS,
  artboardArgs,
  canvasPlanOf,
  checkBoardList,
  checkDecisions,
} from "./board-list"
import { readPlan } from "./canvas"

// The board list the brief agent writes: which artboards the board has, in
// which rows, and the tier each is drawn at. The script holds it to the fixed
// boards, one screen board per collected page, and the tier each kind takes,
// then hands the artboard workflow its per-tier lists and the canvas placer
// its rows.

const DONE = JSON.stringify({
  done: [
    { name: "a-test", url: "https://a.test/", width: 375 },
    { name: "a-test", url: "https://a.test/", width: 1440 },
    { name: "a-test-card", url: "https://a.test/card", width: 1440 },
  ],
  set_aside: [
    {
      name: "a-test-login",
      url: "https://a.test/login",
      width: 1440,
      reason: "설치 안내",
    },
  ],
  files: ["a-test-375.png", "a-test-1440.png", "a-test-card-1440.png"].map(
    (path) => ({ path, bytes: 1, sha256: "0" })
  ),
})

const b = (name: string, n: number, kind: string, tier: string, more = {}) => ({
  name,
  n,
  title: `${name} 장`,
  kind,
  tier,
  ...more,
})

const list = (over: Record<string, unknown> = {}) => ({
  title: "견본 디자인 보드",
  intro: "보드를 읽는 법",
  rows: [
    { boards: [b("Main", 1, "main", "read")] },
    {
      title: "발행 값",
      boards: [
        b("Published", 2, "published", "read"),
        b("Logo", 3, "logo", "read"),
      ],
    },
    {
      title: "관측 값",
      boards: [
        b("ObservedColors", 4, "observed-colors", "read"),
        b("Typography", 5, "typography", "read"),
        b("Shape", 6, "shape", "read"),
        b("Components", 7, "components", "judge", { is_interactive: true }),
        b("Voice", 8, "voice", "read"),
      ],
    },
    {
      title: "화면",
      boards: [
        b("ScreenHome", 9, "screen", "judge", { screen: "a-test" }),
        b("ScreenCard", 10, "screen", "judge", { screen: "a-test-card" }),
        b("Captures", 11, "captures", "read"),
      ],
    },
    { title: "결정", boards: [b("Decisions", 12, "decisions", "judge")] },
  ],
  ...over,
})

const check = (json: unknown) => checkBoardList(JSON.stringify(json), DONE)

describe("board list check", () => {
  it("passes a list with every fixed board and one screen board per page", () => {
    expect(check(list()).problems).toEqual([])
  })

  it("gives screen, component and decision boards the judge tier, the rest read", () => {
    const judged = Object.entries(BOARD_KINDS)
      .filter(([, k]) => k.tier === "judge")
      .map(([kind]) => kind)
    expect(judged.sort()).toEqual(["components", "decisions", "screen"])
  })

  it("finds a fixed board missing", () => {
    const short = list()
    short.rows[2]!.boards = short.rows[2]!.boards.filter(
      (x) => x.kind !== "voice"
    )
    expect(check(short).problems).toEqual([
      'no board of kind "voice" (말투); every board has one',
    ])
  })

  it("finds a board whose tier is not the one its kind takes", () => {
    const wrong = list()
    wrong.rows[4]!.boards[0]!.tier = "read"
    expect(check(wrong).problems).toEqual([
      'Decisions: kind "decisions" is drawn at the judge tier, not read',
    ])
  })

  it("asks for one screen board per collected page, and none for a page set aside", () => {
    const missing = list()
    missing.rows[3]!.boards = missing.rows[3]!.boards.filter(
      (x) => x.name !== "ScreenCard"
    )
    expect(check(missing).problems).toEqual([
      'no screen board for the collected page "a-test-card"',
    ])
    const aside = list()
    aside.rows[3]!.boards.push(
      b("ScreenLogin", 13, "screen", "judge", { screen: "a-test-login" })
    )
    expect(check(aside).problems).toEqual([
      'ScreenLogin: "a-test-login" is not a collected page in done.json',
    ])
  })

  it("finds names and numbers used twice and a first row that is not Main alone", () => {
    const twice = list()
    twice.rows[1]!.boards[1]!.n = 2
    twice.rows[1]!.boards[1]!.name = "Published"
    expect(check(twice).problems).toEqual([
      "Published: the name is used twice",
      "Published: the number 2 is used twice",
    ])
    const first = list()
    first.rows[0]!.boards.push(b("Extra", 20, "extra", "read"))
    expect(check(first).problems).toEqual(["the first row is not Main alone"])
  })

  it("rejects a name that could leave the project folder and a kind it does not know", () => {
    const bad = list()
    bad.rows[1]!.boards.push(b("../x", 30, "extra", "read"))
    bad.rows[1]!.boards.push(b("Odd", 31, "mood", "read"))
    expect(check(bad).problems).toEqual([
      '../x: not an artboard name (letters, digits, "-" and "_")',
      'Odd: kind "mood" is not one of ' + Object.keys(BOARD_KINDS).join(", "),
    ])
  })

  it("names what is missing in a list that does not read as one", () => {
    expect(checkBoardList("{", DONE).problems).toEqual([
      "boards.json is not JSON",
    ])
    expect(check({ title: "t", intro: "i" }).problems).toEqual([
      "boards.json has no rows",
    ])
  })
})

describe("what the board list hands on", () => {
  it("splits the boards by tier for the artboard workflow, in number order", () => {
    const { list: read } = check(list())
    const args = artboardArgs(read!, DONE)
    expect(args.judge_boards.map((x) => x.name)).toEqual([
      "Components",
      "ScreenHome",
      "ScreenCard",
      "Decisions",
    ])
    expect(args.read_boards.map((x) => x.name)).toEqual([
      "Main",
      "Published",
      "Logo",
      "ObservedColors",
      "Typography",
      "Shape",
      "Voice",
      "Captures",
    ])
    expect(args.read_boards[0]).toEqual({
      name: "Main",
      n: 1,
      title: "Main 장",
    })
  })

  it("gives each screen board the captures of its own page", () => {
    const { list: read } = check(list())
    const { judge_boards } = artboardArgs(read!, DONE)
    const captures = Object.fromEntries(
      judge_boards.map((x) => [x.name, x.screen_captures])
    )
    expect(captures).toEqual({
      Components: undefined,
      ScreenHome: [
        "board-prep/collect/a-test-375.png",
        "board-prep/collect/a-test-1440.png",
      ],
      ScreenCard: ["board-prep/collect/a-test-card-1440.png"],
      Decisions: undefined,
    })
  })

  it("gives the canvas placer a plan it reads, with file names and rows kept", () => {
    const { list: read } = check(list())
    const plan = readPlan(JSON.parse(JSON.stringify(canvasPlanOf(read!))))
    expect(plan.title).toBe("견본 디자인 보드")
    expect(plan.rows.map((r) => r.boards.map((x) => x.file))).toEqual([
      ["Main.dc.html"],
      ["Published.dc.html", "Logo.dc.html"],
      [
        "ObservedColors.dc.html",
        "Typography.dc.html",
        "Shape.dc.html",
        "Components.dc.html",
        "Voice.dc.html",
      ],
      ["ScreenHome.dc.html", "ScreenCard.dc.html", "Captures.dc.html"],
      ["Decisions.dc.html"],
    ])
    expect(plan.rows[2]!.boards[3]).toEqual({
      file: "Components.dc.html",
      n: 7,
      title: "Components 장",
      is_interactive: true,
    })
    expect(plan.rows[1]!.title).toBe("발행 값")
  })
})

const decision = (over: Record<string, unknown> = {}) => ({
  id: "brand-color",
  question: "버튼과 강조 글자는 어느 노랑으로 칠해 보일까요?",
  options: [
    {
      key: "A",
      label: "발행 노랑",
      what: "버튼이 CI 의 노랑으로 칠해진다",
      evidence_ids: ["color.group.kb-yellow-positive"],
      policy: "허용",
      policy_basis: "catalog.md 발행 값 우선",
    },
    {
      key: "B",
      label: "화면 노랑",
      what: "버튼이 화면에서 잰 노랑으로 칠해진다",
      evidence_ids: [],
      policy: "정책이 말하지 않음",
      policy_basis: "",
    },
  ],
  recommendation: "A",
  why: "발행 값이 있다",
  board_assumption: "보드는 A 로 그렸다",
  ...over,
})

describe("decision candidates check", () => {
  it("passes decisions that each have options and a recommendation among them", () => {
    expect(
      checkDecisions(
        JSON.stringify({ decisions: [decision()], stop_conditions: [] })
      )
    ).toEqual([])
  })

  it("finds a recommendation that is not one of the options, and too few options", () => {
    expect(
      checkDecisions(
        JSON.stringify({
          decisions: [
            decision({ recommendation: "C" }),
            decision({ id: "dark", options: [decision().options[0]] }),
          ],
          stop_conditions: [],
        })
      )
    ).toEqual([
      'brand-color: the recommendation "C" is not one of its options (A, B)',
      "dark: a decision needs two options or more",
    ])
  })

  it("lets the logo decision offer one candidate when only one was found", () => {
    expect(
      checkDecisions(
        JSON.stringify({
          decisions: [
            decision({
              id: "logo",
              options: [decision().options[0]],
              recommendation: "A",
            }),
          ],
          stop_conditions: [],
        })
      )
    ).toEqual([])
  })

  it("finds a policy verdict outside the three the board uses", () => {
    const off = decision()
    off.options[1]!.policy = "아마 괜찮음"
    expect(
      checkDecisions(JSON.stringify({ decisions: [off], stop_conditions: [] }))
    ).toEqual([
      'brand-color option B: policy "아마 괜찮음" is not 허용, 정책 위반 or 정책이 말하지 않음',
    ])
  })

  it("names a file that does not read as decisions", () => {
    expect(checkDecisions("[]")).toEqual([
      "decisions.json has no decisions list",
    ])
  })
})
