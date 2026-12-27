import { describe, expect, it } from "vitest"
import {
  GAP_X,
  INTRO_W,
  MAX_SIZE,
  MIN_ROW_GAP,
  MIN_SIZE,
  MIN_TITLED_ROW_GAP,
  MIN_TITLE_ABOVE_ROW,
  ROW_GAP,
  TITLED_ROW_GAP,
  TITLE_ABOVE_ROW,
} from "../../.claude/skills/design-md/scripts/board-prep/canvas"
import { DEFAULT_WIDTHS } from "../../.claude/skills/design-md/scripts/board-prep/plan"
import {
  judgeRender,
  summaryLine,
} from "../../.claude/skills/design-md/scripts/board-prep/render-report"
import {
  KOGL_PLACE,
  TERMS_FILE,
  TERMS_NEEDED,
  TERMS_PLACES,
  TERMS_SUBJECTS,
  TERMS_VERDICTS,
} from "../../.claude/skills/design-md/scripts/board-prep/usage-terms"
import {
  AUTHOR_MARKS,
  CHECK_FILE,
  RESULTS,
  RETURN_FILE,
} from "../../.claude/skills/design-md/scripts/board-prep/source-check"
import {
  COMPONENT_ROLES,
  SCHEME,
  TALLY_KINDS,
} from "../../.claude/skills/design-md/scripts/board-prep/tally"
import { BROWSER_INSTALL_COMMAND } from "../../.claude/skills/docs-crawler/scripts/crawl/fetch-page"
import { defined } from "./defined"
import { stageSection } from "./stage-refs"
import {
  BOARD_PREP_BRIEF_WORKFLOW,
  DESIGN_MD_AFTER_RESEARCH_SCRIPT,
  DESIGN_MD_APPROVE_SCRIPT,
  DESIGN_MD_AUTHOR_AGENT,
  DESIGN_MD_BOARD_LIST_SCRIPT,
  DESIGN_MD_BOARD_PREP_BOARD,
  DESIGN_MD_BOARD_PREP_BOARD_FILES_SOURCE,
  DESIGN_MD_BOARD_PREP_PLAN_SOURCE,
  DESIGN_MD_BOARD_PREP_RESEARCH,
  DESIGN_MD_CHECK_BOARDS_SCRIPT,
  DESIGN_MD_CHECK_BROWSER_SCRIPT,
  DESIGN_MD_COLLECT_SCREENS_SCRIPT,
  DESIGN_MD_COMPARE_IMPORTED_SCRIPT,
  DESIGN_MD_COPY_SCRIPT,
  DESIGN_MD_DIGEST_SCRIPT,
  DESIGN_MD_ENV_CHECK_SCRIPT,
  DESIGN_MD_LEDGER_SCRIPT,
  DESIGN_MD_LIST_CACHE_FILES_SCRIPT,
  DESIGN_MD_LOGO_SCRIPT,
  DESIGN_MD_PICTURES_SCRIPT,
  DESIGN_MD_PLACE_CANVAS_SCRIPT,
  DESIGN_MD_RENDER_BOARD_SCRIPT,
  DESIGN_MD_REPORT_SCRIPT,
  DESIGN_MD_RESEARCH_SCRIPT,
  DESIGN_MD_REVIEWER_AGENT,
  DESIGN_MD_REVIEW_PREP_SCRIPT,
  DESIGN_MD_REVISE_SCRIPT,
  DESIGN_MD_SKILL,
  DESIGN_MD_SKILL_DIR,
  DESIGN_MD_SOURCE_CHECK_SCRIPT,
  DESIGN_MD_STAGE_6_SOURCE_CHECK,
  DESIGN_MD_USAGE_TERMS,
  DESIGN_MD_USAGE_TERMS_SCRIPT,
  PREVIEW_HTML_AUTHOR_AGENT,
  PREVIEW_HTML_REVIEWER_AGENT,
  PREVIEW_RULES,
  RESEARCH_COLLECTOR_AGENT,
  markdownIntro,
  markdownSection,
  readAsAgentReads,
  readRepoFile,
} from "./skill-asset-paths"

// Contract tests for board prep's wiring into /design-md: the stage it adds,
// the package scripts the skill and its reference doc run, and the facts the
// reference doc states about the collector. Wiring only, as in the other
// design-md-skill tests; wording is free to change.

const skill = () => readAsAgentReads(DESIGN_MD_SKILL)
const research = () => readRepoFile(DESIGN_MD_BOARD_PREP_RESEARCH)
const usageTerms = () => readRepoFile(DESIGN_MD_USAGE_TERMS)
const board = () => readRepoFile(DESIGN_MD_BOARD_PREP_BOARD)
const pkgScripts = () =>
  (
    JSON.parse(readRepoFile("package.json")) as {
      scripts: Record<string, string>
    }
  ).scripts

const BOARD_PREP_SCRIPTS = [
  DESIGN_MD_USAGE_TERMS_SCRIPT,
  DESIGN_MD_CHECK_BROWSER_SCRIPT,
  DESIGN_MD_COLLECT_SCREENS_SCRIPT,
  DESIGN_MD_ENV_CHECK_SCRIPT,
  DESIGN_MD_LIST_CACHE_FILES_SCRIPT,
  DESIGN_MD_RENDER_BOARD_SCRIPT,
  DESIGN_MD_PLACE_CANVAS_SCRIPT,
  DESIGN_MD_LEDGER_SCRIPT,
  DESIGN_MD_RESEARCH_SCRIPT,
  DESIGN_MD_DIGEST_SCRIPT,
  DESIGN_MD_AFTER_RESEARCH_SCRIPT,
  DESIGN_MD_REPORT_SCRIPT,
  DESIGN_MD_BOARD_LIST_SCRIPT,
  DESIGN_MD_PICTURES_SCRIPT,
  DESIGN_MD_CHECK_BOARDS_SCRIPT,
  DESIGN_MD_COMPARE_IMPORTED_SCRIPT,
  DESIGN_MD_APPROVE_SCRIPT,
  DESIGN_MD_COPY_SCRIPT,
  DESIGN_MD_LOGO_SCRIPT,
  DESIGN_MD_REVIEW_PREP_SCRIPT,
  DESIGN_MD_REVISE_SCRIPT,
  DESIGN_MD_SOURCE_CHECK_SCRIPT,
]

describe("/design-md board prep wiring", () => {
  it("keeps the stage numbers and puts 4b2 between 4b and 4c", () => {
    const text = skill()
    const stages = [...text.matchAll(/^## Stage (\d+) —/gm)].map((m) => m[1])
    expect(stages).toEqual(Array.from({ length: 13 }, (_, i) => String(i + 1)))
    const sub = [...text.matchAll(/^### Stage (4\w*) —/gm)].map((m) => m[1])
    expect(sub).toEqual(["4a", "4b", "4b2", "4c"])
    const at = (h: string) => text.indexOf(h)
    expect(at("## Stage 4 —")).toBeLessThan(at("### Stage 4b2 —"))
    expect(at("### Stage 4b2 —")).toBeLessThan(at("## Stage 5 —"))
  })

  // The comparison has to run before the approval question, or the user
  // approves a brought board without seeing where research disagrees.
  it("compares a brought board with the ledger before 4c asks for approval", () => {
    const stage = markdownSection(skill(), "### Stage 4c —")
    const compare = stage.indexOf("pnpm board-prep:compare-imported")
    const ask = stage.indexOf("디자인 보드를 확인해 주세요")
    expect(compare, "4c must run the comparison").toBeGreaterThan(-1)
    expect(compare).toBeLessThan(ask)
    expect(stage).toContain(DESIGN_MD_BOARD_PREP_RESEARCH)
  })

  // A board the skill built is approved from the local files: the table and
  // the approval come from the approval script, run before the question, and
  // the stage never fetches that board back from the artifact.
  it("asks for a built board's approval through the approval script", () => {
    const stage = markdownSection(skill(), "### Stage 4c —")
    const table = stage.indexOf("pnpm board-prep:approve ask")
    const ask = stage.indexOf("추천대로 / 몇 개만 바꾸기 / 고치고 다시 / 취소")
    const answer = stage.indexOf("pnpm board-prep:approve answer")
    expect(table, "4c must print the decision table").toBeGreaterThan(-1)
    expect(ask, "4c must ask the one approval question").toBeGreaterThan(table)
    expect(answer, "4c must keep the answer").toBeGreaterThan(ask)
    expect(stage).toContain(DESIGN_MD_BOARD_PREP_BOARD)
  })

  it("hands research the reading copies of a built board, after its approval", () => {
    const built = markdownSection(skill(), "#### A board board prep built")
    const copy = built.indexOf("pnpm board-prep:copy")
    expect(copy).toBeGreaterThan(
      built.indexOf("pnpm board-prep:approve answer")
    )
    expect(built.indexOf("Set `board_source_paths` to")).toBeGreaterThan(copy)
    const brought = markdownSection(skill(), "#### A board the user brought")
    expect(brought).toContain("`board_source_paths`")
    expect(brought).not.toContain("board-prep:copy")
  })

  // A value the draft calls unknown is looked up in the kept stylesheets
  // after the review loop and before anyone is asked to approve. The marks the
  // look-up reads are the ones the author is told to write, and what it found
  // reaches the author and the reviewer by one field.
  it("looks up the draft's unknown values before Stage 7 asks for approval", () => {
    const body = skill()
    const at = (text: string) => body.indexOf(text)
    expect(at("### 6c. Loop decision")).toBeGreaterThan(-1)
    expect(at("### 6d. Source check")).toBeGreaterThan(
      at("### 6c. Loop decision")
    )
    expect(at("pnpm board-prep:source-check check")).toBeGreaterThan(
      at("pnpm board-prep:source-check list")
    )
    expect(at("## Stage 7 —")).toBeGreaterThan(
      at("pnpm board-prep:source-check check")
    )
    expect(markdownSection(body, "### 6c.")).not.toContain("go to Stage 7")

    const step = readRepoFile(DESIGN_MD_STAGE_6_SOURCE_CHECK)
    for (const word of [CHECK_FILE, RETURN_FILE, ...RESULTS, ...AUTHOR_MARKS])
      expect(step, word).toContain(word)
    const marks = markdownSection(
      readRepoFile(DESIGN_MD_AUTHOR_AGENT),
      "### Values you do not know"
    )
    expect(
      [...marks.matchAll(/^- `([^`]+)` —/gm)].map((m) => m[1]).sort()
    ).toEqual([...AUTHOR_MARKS].sort())

    for (const dispatch of ["### 6a. Dispatch", "### 6b. Dispatch"])
      expect(markdownSection(body, dispatch), dispatch).toMatch(
        /^source_check_path: .*review-source\.json/m
      )
    for (const agent of [DESIGN_MD_AUTHOR_AGENT, DESIGN_MD_REVIEWER_AGENT])
      expect(readRepoFile(agent), agent).toContain("`source_check_path`")
    // New research makes the old look-up's answers stale.
    const stage5 = markdownSection(body, "## Stage 5 —")
    for (const file of [CHECK_FILE, RETURN_FILE])
      expect(stage5, file).toContain(`/{slug}/${file}"`)
  })

  // The exceptions have no single core module to match, but for `usage-terms`,
  // which has the name of the core module it shares with the collector.
  it("names each command's script after the command", () => {
    const namedOtherwise: Record<string, string> = {
      terms: "usage-terms",
      collect: "collect-screens",
      "list-files": "list-cache-files",
      render: "render-board",
    }
    const commands = Object.entries(pkgScripts()).flatMap(([name, run]) => {
      const command = /^board-prep:(.+)$/.exec(name)?.[1]
      return command === undefined ? [] : [{ command, run }]
    })
    expect(commands).not.toEqual([])
    for (const { command, run } of commands)
      expect(run, command).toBe(
        `tsx ${DESIGN_MD_SKILL_DIR}/scripts/${namedOtherwise[command] ?? command}.ts`
      )
  })

  it("points 4b2 at both board prep references", () => {
    expect(markdownSection(skill(), "### Stage 4b2 —")).toContain(
      DESIGN_MD_BOARD_PREP_BOARD
    )
  })

  it("points 4b2 at the research reference", () => {
    expect(markdownSection(skill(), "### Stage 4b2 —")).toContain(
      DESIGN_MD_BOARD_PREP_RESEARCH
    )
  })

  it("checks the browser in Stage 1, with the install command the preview rules give", () => {
    const stage = stageSection(skill(), "1")
    expect(stage).toContain("pnpm board-prep:check-browser")
    const installs = (text: string): Array<string> => [
      ...new Set(text.match(/pnpm exec playwright install [a-z-]+/g)),
    ]
    expect(installs(stage)).toEqual([BROWSER_INSTALL_COMMAND])
    expect(installs(readRepoFile(PREVIEW_RULES))).toEqual([
      BROWSER_INSTALL_COMMAND,
    ])
  })

  it("runs the browser check before the crawl", () => {
    const stage = markdownSection(skill(), "### Stage 4b —")
    const check = stage.indexOf("pnpm board-prep:check-browser")
    const crawl = stage.indexOf("pnpm crawl:docs")
    expect(check, "4b must run the browser check").toBeGreaterThan(-1)
    expect(crawl, "4b must run the crawl").toBeGreaterThan(-1)
    expect(check).toBeLessThan(crawl)
  })

  // Both directions: every command the prose runs is a package script running
  // one of board prep's files, and every such script is run by the prose.
  it("names the board-prep package scripts the prose runs", () => {
    const scripts = pkgScripts()
    const prose = `${skill()}\n${usageTerms()}\n${research()}\n${board()}`
    const named = [...new Set(prose.match(/pnpm (board-prep:[a-z-]+)/g))].map(
      (m) => m.slice("pnpm ".length)
    )
    expect(named.length).toBeGreaterThan(0)
    for (const name of named) {
      expect(
        scripts[name],
        `package.json has no "${name}" script`
      ).toBeDefined()
      const file = /tsx (\S+\.ts)/.exec(
        defined(scripts[name], `script ${name}`)
      )?.[1]
      expect(BOARD_PREP_SCRIPTS, `"${name}" runs ${file}`).toContain(file)
    }
    const declared = Object.keys(scripts).filter((s) =>
      s.startsWith("board-prep:")
    )
    expect([...named].sort()).toEqual([...declared].sort())
  })

  // Every flag the reference writes anywhere, command line or prose, is one
  // board prep's scripts parse. A flag lives in the script's own file or, for
  // the collector, in the argument parser it calls.
  it("passes only flags the scripts parse", () => {
    const scripts = pkgScripts()
    const sources = Object.entries(scripts)
      .filter(([name]) => name.startsWith("board-prep:"))
      .map(([name, command]) => {
        const file = /tsx (\S+\.ts)/.exec(command)?.[1]
        expect(BOARD_PREP_SCRIPTS, `"${name}" runs ${file}`).toContain(file)
        return readRepoFile(file as string)
      })
    const parsed = [
      ...sources,
      readRepoFile(DESIGN_MD_BOARD_PREP_PLAN_SOURCE),
      readRepoFile(DESIGN_MD_BOARD_PREP_BOARD_FILES_SOURCE),
    ].join("\n")
    const flags = [
      ...new Set(
        `${usageTerms()}\n${research()}\n${board()}`.match(/--[a-z][a-z-]*/g) ??
          []
      ),
    ]
    expect(flags).toContain("--widths")
    expect(flags).toContain("--layout")
    for (const flag of flags)
      expect(parsed, `no board-prep script parses ${flag}`).toContain(
        `"${flag}"`
      )
  })

  it("states the collector's defaults and exit codes as the script has them", () => {
    const doc = research()
    const widths = /각 화면을 (\d+) 와 (\d+) 폭으로/
      .exec(doc)
      ?.slice(1)
      .map(Number)
    expect(widths).toEqual([...DEFAULT_WIDTHS])

    const collect = markdownSection(doc, "## 화면 수집")
    const stated = [...collect.matchAll(/^- \*\*(\d)\*\* —/gm)].map((m) =>
      Number(m[1])
    )
    const header = readRepoFile(DESIGN_MD_COLLECT_SCREENS_SCRIPT)
    const declared = [...header.matchAll(/^\/\/ {3}(\d) {2}/gm)].map((m) =>
      Number(m[1])
    )
    expect(declared.length).toBeGreaterThan(0)
    expect([...stated].sort()).toEqual([...declared].sort())
  })

  // The env check, the research steps, the value ledger and the
  // after-research check declare their codes in the header's "Exit codes:"
  // sentence, read up to its full stop across comment lines
  // ("0 …, 3 …, 2 …, 1 failed."), and return them from main, or exit 1 on a
  // throw. The research reference states them in the section that runs them.
  it.each([
    [DESIGN_MD_USAGE_TERMS_SCRIPT, "## 확인과 질문", DESIGN_MD_USAGE_TERMS],
    [DESIGN_MD_ENV_CHECK_SCRIPT, "## 환경 시험"],
    [DESIGN_MD_RESEARCH_SCRIPT, "## 깊은 조사"],
    [DESIGN_MD_LEDGER_SCRIPT, "## 값 정본"],
    [DESIGN_MD_REPORT_SCRIPT, "## 조사 리포트"],
    [DESIGN_MD_AFTER_RESEARCH_SCRIPT, "## 조사 뒤 확인"],
    [DESIGN_MD_COMPARE_IMPORTED_SCRIPT, "## 가져온 보드와 값 정본의 차이"],
    [
      DESIGN_MD_SOURCE_CHECK_SCRIPT,
      "### 6d. Source check",
      DESIGN_MD_STAGE_6_SOURCE_CHECK,
    ],
  ])(
    "states the exit codes of %s as the script has them",
    (path, section, doc = DESIGN_MD_BOARD_PREP_RESEARCH) => {
      const script = readRepoFile(path)
      const header =
        /^\/\/ Exit codes:[\s\S]*?\.\n(?!\/\/ {2})/m.exec(script)?.[0] ?? ""
      expect(header).not.toBe("")
      const declared = [...header.matchAll(/(?:^|[:,] |\/\/ )(\d) /gm)].map(
        (m) => Number(m[1])
      )
      const returned = [
        ...script.matchAll(/\breturn (\d)\b|process\.exit\((\d)\)/g),
      ].map((m) => Number(m[1] ?? m[2]))
      expect(declared.length).toBeGreaterThan(0)
      expect(returned.length).toBeGreaterThan(0)
      expect([...new Set(declared)].sort()).toEqual(
        [...new Set(returned)].sort()
      )

      const stated = [
        ...markdownSection(readRepoFile(doc), section).matchAll(
          /^- \*\*(\d)\*\* —/gm
        ),
      ].map((m) => Number(m[1]))
      expect([...stated].sort()).toEqual([...new Set(declared)].sort())
    }
  )

  // The check runs in Stage 4 before the logo step, as the agent reads the
  // body with its stage references taken in, and its steps live in the
  // research reference's section that runs the script.
  it("runs the workflow check in Stage 4 before Stage 4a, from the research reference", () => {
    const body = skill()
    const stage4 = body.search(/^## Stage 4\b/m)
    const check = body.indexOf("### Workflow check, before Stage 4a")
    const logo = body.indexOf("### Stage 4a")
    expect(stage4).toBeGreaterThan(-1)
    expect(check).toBeGreaterThan(stage4)
    expect(logo).toBeGreaterThan(check)
    const section = markdownSection(body, "### Workflow check, before Stage 4a")
    expect(section).toContain(`\`${DESIGN_MD_BOARD_PREP_RESEARCH}\``)
    expect(section).toContain("「환경 시험」")
    expect(markdownSection(research(), "## 환경 시험")).toContain(
      "pnpm board-prep:env-check"
    )
  })

  // Nothing of the brand's is fetched, placed or researched before its terms
  // are checked: the check and the question it raises come before every step
  // of the prose that collects.
  it("checks the usage terms before anything is collected or placed", () => {
    const body = skill()
    const heading = body.indexOf("### Usage terms check, before Stage 4a")
    expect(heading).toBeGreaterThan(body.search(/^## Stage 4\b/m))
    const check = body.indexOf("pnpm board-prep:terms check", heading)
    expect(check, "the section must run the check").toBeGreaterThan(-1)
    for (const later of [
      "### Stage 4a —",
      "pnpm crawl:docs",
      "### Stage 4b2 —",
      "## Stage 5 —",
    ])
      expect(check, later).toBeLessThan(body.indexOf(later))
    expect(body.indexOf("pnpm board-prep:collect")).toBe(-1)
    expect(
      markdownSection(body, "### Usage terms check, before Stage 4a")
    ).toContain(`\`${DESIGN_MD_USAGE_TERMS}\``)

    const order = markdownSection(research(), "## 순서")
    const settled = order.indexOf("pnpm board-prep:terms check")
    expect(settled, "the collection order must name the check").toBeGreaterThan(
      -1
    )
    expect(settled).toBeLessThan(order.indexOf("run_in_background"))
  })

  it("names the usage terms' places, subjects and verdicts as the record check does", () => {
    const rows = [
      ...markdownSection(usageTerms(), "## 볼 자리").matchAll(/^\| (.+?) \|/gm),
    ].map((m) => m[1])
    expect(rows.slice(2)).toEqual([...TERMS_PLACES, KOGL_PLACE])
    const record = markdownSection(usageTerms(), "## 기록")
    expect(record).toContain(TERMS_FILE)
    expect(record).toContain(`\`about\` 은 ${TERMS_SUBJECTS.join(", ")} `)
    expect(record).toContain(`\`verdict\` 는 ${TERMS_VERDICTS.join(", ")} `)
    // Copied without the flag, the command would allow what the user left out.
    const leaving = usageTerms().split("- 막힌 사용은 빼고 이어 가기:")[1] ?? ""
    expect(leaving.split("```")[1]).toContain(
      `--said '<사용자의 답>' --without `
    )
    const optional = TERMS_SUBJECTS.filter((s) => !TERMS_NEEDED.includes(s))
    expect(usageTerms()).toContain(
      `뺄 수 있는 대상은 ${optional.join(", ")}뿐이다`
    )
  })

  it("hands the usage terms to every agent that writes or reviews from the brand's material", () => {
    // Each dispatch comes ahead of any subsection, so none of theirs counts.
    for (const [from, path] of [
      ["## Stage 5 —", RESEARCH_COLLECTOR_AGENT],
      ["### 6a. Dispatch", DESIGN_MD_AUTHOR_AGENT],
      ["### 6b. Dispatch", DESIGN_MD_REVIEWER_AGENT],
      ["### 9a. Dispatch", PREVIEW_HTML_AUTHOR_AGENT],
      ["### 9b. Dispatch", PREVIEW_HTML_REVIEWER_AGENT],
    ] as const) {
      expect(markdownIntro(skill(), from), from).toMatch(
        new RegExp(`^usage_terms_path: .+/${TERMS_FILE}$`, "m")
      )
      expect(
        markdownSection(readRepoFile(path), "## What you receive"),
        path
      ).toContain("`usage_terms_path`")
    }
    expect(readRepoFile(BOARD_PREP_BRIEF_WORKFLOW)).toContain(
      `\${D}/${TERMS_FILE}`
    )
  })

  it("sends a brand recommendation to the same usage terms reference", () => {
    const intake = markdownSection(skill(), "## Stage 2 —")
    for (const prose of [intake, readRepoFile("CLAUDE.md")])
      expect(prose).toContain(`\`${DESIGN_MD_USAGE_TERMS}\``)
  })

  it("names the record's counted kinds and component roles as the tally does", () => {
    const record = /\*\*기록\.\*\*[\s\S]*?(?=\n## )/.exec(research())?.[0] ?? ""
    expect(record).not.toBe("")
    const kinds = /센 칸: (.+?)\. /.exec(record)?.[1] ?? ""
    expect(kinds.match(/`[a-z]+`/g)?.map((k) => k.slice(1, -1))).toEqual([
      ...TALLY_KINDS,
    ])
    const roles = /역할\(([^)]+)\)마다/.exec(record)?.[1] ?? ""
    expect(roles.split(", ")).toEqual([...COMPONENT_ROLES])
    expect(record).toContain(`(늘 \`${SCHEME}\`)`)
  })
})

// The board reference is where the artboard and canvas formats live.
// What it states about the two board commands and the placement rules is
// held to the scripts that act on them.
describe("/design-md board prep board reference", () => {
  // Exit codes are stated as "- **N** —" under each command's heading.
  it("states each board command's exit codes as its script declares them", () => {
    const doc = board()
    for (const [heading, script] of [
      ["## 캔버스에 자리 놓기", DESIGN_MD_PLACE_CANVAS_SCRIPT],
      ["## 보드를 로컬에서 그려 재기", DESIGN_MD_RENDER_BOARD_SCRIPT],
      ["## 장 목록 검사", DESIGN_MD_BOARD_LIST_SCRIPT],
      ["## 아트보드 형식 검사", DESIGN_MD_CHECK_BOARDS_SCRIPT],
      ["## 그림 올리기", DESIGN_MD_PICTURES_SCRIPT],
    ] as const) {
      const stated = [
        ...markdownSection(doc, heading).matchAll(/^- \*\*(\d)\*\* —/gm),
      ].map((m) => Number(m[1]))
      const declared = [
        ...readRepoFile(script).matchAll(/^\/\/ {3}(\d) {2}/gm),
      ].map((m) => Number(m[1]))
      expect(declared.length).toBeGreaterThan(0)
      expect([...stated].sort(), heading).toEqual([...declared].sort())
    }
  })

  it("uploads the pictures after the board list check and before the artboards", () => {
    const order = markdownSection(board(), "## 보드 만들기")
    const steps = [
      "pnpm board-prep:board-list",
      "「그림 올리기」",
      "`board-prep-artboards`",
    ].map((name) => order.indexOf(name))
    expect(steps).not.toContain(-1)
    expect(steps).toEqual([...steps].sort((a, b) => a - b))
  })

  // These two scripts declare their codes in an "Exit codes:" sentence, as
  // the research-side scripts do; the board reference states them.
  it.each([
    ["## 보드 승인", DESIGN_MD_APPROVE_SCRIPT],
    ["## 읽기용 사본", DESIGN_MD_COPY_SCRIPT],
  ])("states the exit codes under %s as %s declares them", (heading, path) => {
    const script = readRepoFile(path)
    const header =
      /^\/\/ Exit codes:[\s\S]*?\.\n(?!\/\/ {2})/m.exec(script)?.[0] ?? ""
    const declared = [...header.matchAll(/(?:^|[:,;] |\/\/ |\) )(\d) /gm)].map(
      (m) => Number(m[1])
    )
    const returned = [
      ...script.matchAll(/\breturn (\d)\b|process\.exit\((\d)\)/g),
    ].map((m) => Number(m[1] ?? m[2]))
    expect(declared.length).toBeGreaterThan(0)
    expect([...new Set(declared)].sort()).toEqual([...new Set(returned)].sort())
    const stated = [
      ...markdownSection(board(), heading).matchAll(/^- \*\*(\d)\*\* —/gm),
    ].map((m) => Number(m[1]))
    expect([...stated].sort()).toEqual([...new Set(declared)].sort())
  })

  it("states the placement numbers the placer uses", () => {
    const rules = markdownSection(board(), "## 캔버스 색인 형식")
    const num = (pattern: RegExp) => Number(pattern.exec(rules)?.[1])
    expect(num(/같은 줄의 프레임 사이 가로 (\d+)px\. 줄의 높이/)).toBe(GAP_X)
    expect(num(/줄 제목이 붙는 줄은 위 줄 끝에서 (\d+)px/)).toBe(TITLED_ROW_GAP)
    expect(num(/제목 메모는 그 줄 `y` 보다 (\d+)px 위/)).toBe(TITLE_ABOVE_ROW)
    expect(num(/제목이 없는 줄은 위 줄 끝에서 (\d+)px/)).toBe(ROW_GAP)
    expect(num(/스티키 메모 하나\(`w` (\d+),/)).toBe(INTRO_W)
    expect(num(/줄과 줄 사이 세로 (\d+)px 이상/)).toBe(MIN_ROW_GAP)
    expect(num(/(\d+)px 이상 위/)).toBe(MIN_TITLE_ABOVE_ROW)
    expect(num(new RegExp(`${MIN_ROW_GAP} 이 아니라 (\\d+)px 이상`))).toBe(
      MIN_TITLED_ROW_GAP
    )
    const sizes = /같아야 한다\((\d+)~(\d+)\)/.exec(rules)
    expect([Number(sizes?.[1]), Number(sizes?.[2])]).toEqual([
      MIN_SIZE,
      MAX_SIZE,
    ])
  })

  it("explains every field of the render's summary line", () => {
    const render = markdownSection(board(), "## 보드를 로컬에서 그려 재기")
    const line = summaryLine(
      "Main",
      judgeRender({
        declared: { w: 40, h: 40 },
        root: { x: 0, y: 0, w: 40, h: 40 },
        scroll: { w: 40, h: 40 },
        texts: [],
        boxes: [],
        images: [],
        holes: [],
        errors: [],
      })
    )
    const fields = [...line.matchAll(/ ([a-zA-Z]+)=/g)].map((m) => m[1])
    expect(fields.length).toBeGreaterThan(0)
    expect(render).toContain(line)
    for (const field of fields) expect(render).toContain(`- \`${field}\``)
  })
})
