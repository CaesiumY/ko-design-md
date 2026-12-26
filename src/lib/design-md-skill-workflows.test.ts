import { readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { POLICY_VERDICTS } from "../../.claude/skills/design-md/scripts/board-prep/board-list"
import { REFUTE_LENSES } from "../../.claude/skills/design-md/scripts/board-prep/bundles"
import { SCRATCH_DIR } from "../../.claude/skills/design-md/scripts/board-prep/inventory"
import { PICTURE_TABLE } from "../../.claude/skills/design-md/scripts/board-prep/pictures"
import {
  listedParts,
  reviewShards,
} from "../../.claude/skills/design-md/scripts/board-prep/review"
import { roundFindings } from "../../.claude/skills/design-md/scripts/board-prep/revise"
import { TERMS_FILE } from "../../.claude/skills/design-md/scripts/board-prep/usage-terms"
import {
  BOARD_PREP_AGENT_PATHS,
  BOARD_PREP_ARTBOARDS_WORKFLOW,
  BOARD_PREP_BRIEF_WORKFLOW,
  BOARD_PREP_ENV_CHECK_WORKFLOW,
  BOARD_PREP_EXTRACT_WORKFLOW,
  BOARD_PREP_GAPS_WORKFLOW,
  BOARD_PREP_REFUTE_WORKFLOW,
  BOARD_PREP_REPORT_WORKFLOW,
  BOARD_PREP_RESEARCH_DESIGN_WORKFLOW,
  BOARD_PREP_REVIEW_WORKFLOW,
  BOARD_PREP_REVISE_WORKFLOW,
  BOARD_PREP_VALUE_LEDGER_WORKFLOW,
  DESIGN_MD_BOARD_PREP_KB_REVIEW,
  DESIGN_MD_REFERENCES_DIR,
  DESIGN_MD_SKILL,
  WORKFLOWS_DIR,
  readRepoFile,
} from "./skill-asset-paths"
import {
  agentTypeProblems,
  brandNames,
  checkWorkflowScript,
  unnamedWorkflowCalls,
  workflowNamesIn,
  workflowScriptName,
} from "./workflow-script"
import { WORKFLOW_TIERS } from "./workflow-tiers"
import type { PartName } from "../../.claude/skills/design-md/scripts/board-prep/review"

// Contract tests for the saved workflows /design-md runs: each name its prose
// runs has a script that answers to it, and every saved script takes its models
// from the shared tier table and its work list from args. Wiring only.

const scripts = () =>
  readdirSync(join(process.cwd(), WORKFLOWS_DIR))
    .filter((f) => f.endsWith(".js"))
    .sort()
    .map((f) => ({ file: f, source: readRepoFile(`${WORKFLOWS_DIR}/${f}`) }))

const prose = () => [
  readRepoFile(DESIGN_MD_SKILL),
  ...readdirSync(join(process.cwd(), DESIGN_MD_REFERENCES_DIR))
    .filter((f) => f.endsWith(".md"))
    .map((f) => readRepoFile(`${DESIGN_MD_REFERENCES_DIR}/${f}`)),
]

// Plain English words a prompt may use that are also a slug or a design
// system's name; the entries' Korean names still count.
const WORD_SLUGS = ["bezier", "greeting", "remember", "wanted"]

// What people call a brand that no catalog file carries: short names, Latin
// spellings, the company behind it and the front of a name (교보 of 교보문고).
const NICKNAMES = [
  "배민",
  "우아한형제들",
  "Woowa",
  "멋사",
  "Samsung",
  "goorm",
  "Karrot",
  "Daangn",
  "야놀자",
  "Yanolja",
  "Naver",
  "네이버",
  "교보",
  "스파르타",
]

// Catalog slugs, the names their entries carry and the pieces of those names:
// what a script must not say.
const brands = () => [
  ...NICKNAMES,
  ...readdirSync(join(process.cwd(), "services"))
    .filter((f) => f.endsWith(".md"))
    .flatMap((f) => {
      const text = readRepoFile(`services/${f}`)
      const field = (key: string) =>
        new RegExp(`^${key}:\\s*(.+?)\\s*$`, "m").exec(text)?.[1]
      return [
        f.replace(/\.md$/, ""),
        ...[field("name"), field("design_system_name")].flatMap((n) =>
          n ? brandNames(n) : []
        ),
      ]
    })
    .filter((b) => !WORD_SLUGS.includes(b.toLowerCase())),
]

const agentTypes = () =>
  Object.fromEntries(
    BOARD_PREP_AGENT_PATHS.map((path) => {
      const frontmatter = /^---\n([\s\S]*?)\n---/.exec(readRepoFile(path))?.[1]
      const field = (key: string) =>
        new RegExp(`^${key}: (.+)$`, "m").exec(frontmatter ?? "")?.[1]
      return [
        field("name") ?? path,
        { path, frontmatter, tools: field("tools")?.split(", ") ?? [] },
      ]
    })
  )

describe("/design-md saved workflows", () => {
  it("has saved scripts to check", () => {
    expect(scripts().length).toBeGreaterThan(0)
  })

  it("names every script after its meta.name", () => {
    for (const { file, source } of scripts())
      expect(workflowScriptName(source), file).toBe(file.replace(/\.js$/, ""))
  })

  it("gives every name the skill runs a saved script", () => {
    // A call the name reader cannot read would slip past this check unseen.
    expect(prose().flatMap(unnamedWorkflowCalls)).toEqual([])
    const run = [...new Set(prose().flatMap(workflowNamesIn))]
    for (const path of [
      BOARD_PREP_ENV_CHECK_WORKFLOW,
      BOARD_PREP_RESEARCH_DESIGN_WORKFLOW,
      BOARD_PREP_EXTRACT_WORKFLOW,
      BOARD_PREP_REFUTE_WORKFLOW,
      BOARD_PREP_GAPS_WORKFLOW,
      BOARD_PREP_VALUE_LEDGER_WORKFLOW,
      BOARD_PREP_REPORT_WORKFLOW,
      BOARD_PREP_BRIEF_WORKFLOW,
      BOARD_PREP_ARTBOARDS_WORKFLOW,
      BOARD_PREP_REVIEW_WORKFLOW,
      BOARD_PREP_REVISE_WORKFLOW,
    ])
      expect(run).toContain(workflowScriptName(readRepoFile(path)))
    const saved = scripts().map(({ source }) => workflowScriptName(source))
    expect(run.filter((name) => !saved.includes(name))).toEqual([])
  })

  // Written from the adopted facts, the ledger copies rows the refuters
  // already judged, so it is reading work.
  it("writes the value ledger at the read tier", () => {
    const source = readRepoFile(BOARD_PREP_VALUE_LEDGER_WORKFLOW)
    const tiers = [...source.matchAll(/\.\.\.TIER\.(\w+)/g)].map((m) => m[1])
    expect(tiers.length).toBeGreaterThan(0)
    expect(new Set(tiers)).toEqual(new Set(["read"]))
  })

  // The gap check names the next round's tasks, the same judgement the
  // research design makes for the first round, so it runs at the same tier.
  it("runs the gap check as one deep-tier agent", () => {
    const source = readRepoFile(BOARD_PREP_GAPS_WORKFLOW)
    expect(workflowScriptName(source)).toBe("board-prep-gaps")
    const tiers = [...source.matchAll(/\.\.\.TIER\.(\w+)/g)].map((m) => m[1])
    expect(tiers).toEqual(["deep"])
  })

  // The report is written from every adopted fact at once, which is deep
  // judgement; checking its values against the adoption tables afterwards is
  // reading. The writer comes first because the checker reads its draft.
  it("writes the research report at the deep tier and checks it at the low read tier", () => {
    const source = readRepoFile(BOARD_PREP_REPORT_WORKFLOW)
    expect(workflowScriptName(source)).toBe("board-prep-report")
    const calls = [
      ...source.matchAll(/phase: ("[^"]+"),\s*\.\.\.TIER\.(\w+)/g),
    ].map((m) => [m[1], m[2]])
    expect(calls).toEqual([
      ['"조사 리포트"', "deep"],
      ['"리포트 값 검사"', "read_low"],
    ])
  })

  it("has the research design and extraction scripts under their names", () => {
    expect(
      workflowScriptName(readRepoFile(BOARD_PREP_RESEARCH_DESIGN_WORKFLOW))
    ).toBe("board-prep-research-design")
    expect(workflowScriptName(readRepoFile(BOARD_PREP_EXTRACT_WORKFLOW))).toBe(
      "board-prep-extract"
    )
  })

  // Clustering is cheap reading in front of the costly refuters, so the same
  // fact is not judged once per claim; refuting and re-checking absence are
  // the deep tier's work.
  it("clusters at the low read tier and refutes at the deep tier", () => {
    const source = readRepoFile(BOARD_PREP_REFUTE_WORKFLOW)
    expect(workflowScriptName(source)).toBe("board-prep-refute")
    const calls = [
      ...source.matchAll(/phase: ("[^"]+"|'[^']+'),\s*\.\.\.TIER\.(\w+)/g),
    ].map((m) => [m[1], m[2]])
    expect(calls).toEqual([
      ['"세 관점 반박"', "deep"],
      ['"같은 사실 묶기"', "read_low"],
      ["'\"없음\" 재확인'", "deep"],
    ])
  })

  // The lens list is an arg, so the keys the bundle script hands over must
  // be the ones the script has a title and method for.
  it("has a refute method for every lens the bundle script passes", () => {
    const source = readRepoFile(BOARD_PREP_REFUTE_WORKFLOW)
    const table = /const LENS = \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? ""
    const keys = [...table.matchAll(/^ {2}(\w+): \{/gm)].map((m) => m[1])
    expect(keys).toEqual([...REFUTE_LENSES])
  })

  it("has the board brief and artboard scripts under their names", () => {
    expect(workflowScriptName(readRepoFile(BOARD_PREP_BRIEF_WORKFLOW))).toBe(
      "board-prep-brief"
    )
    expect(
      workflowScriptName(readRepoFile(BOARD_PREP_ARTBOARDS_WORKFLOW))
    ).toBe("board-prep-artboards")
  })

  // Decisions and the board list are deep judgement; artboards are drawn at
  // the tier the board list gives each, so the script has one phase per tier
  // and takes each tier's boards from its own args list.
  it("writes the brief at the deep tier and draws artboards per tier from args", () => {
    const tiersIn = (source: string) =>
      new Set([...source.matchAll(/\.\.\.TIER\.(\w+)/g)].map((m) => m[1]))
    expect(tiersIn(readRepoFile(BOARD_PREP_BRIEF_WORKFLOW))).toEqual(
      new Set(["deep"])
    )
    const artboards = readRepoFile(BOARD_PREP_ARTBOARDS_WORKFLOW)
    expect(tiersIn(artboards)).toEqual(new Set(["judge", "read"]))
    expect(artboards).toContain("args.judge_boards")
    expect(artboards).toContain("args.read_boards")
  })

  // The four axes run side by side: sources, values and screens at the read
  // tier one agent per part the review-prep script split, policy one agent at
  // the deep tier; one low read agent merges the findings into the round file.
  it("reviews the board on four axes from the review-prep lists and merges cheaply", () => {
    const source = readRepoFile(BOARD_PREP_REVIEW_WORKFLOW)
    expect(workflowScriptName(source)).toBe("board-prep-review")
    const calls = [
      ...source.matchAll(/phase: ("[^"]+"),\s*\.\.\.TIER\.(\w+)/g),
    ].map((m) => [m[1], m[2]])
    expect(calls).toEqual([
      ['"원자료 대조"', "read"],
      ['"값 정본 대조"', "read"],
      ['"정책 대조"', "deep"],
      ['"화면 품질"', "read"],
      ['"남은 지적 확인"', "read"],
      ['"지적 합치기"', "read_low"],
    ])
    const lists = Object.keys(
      reviewShards({ title: "", intro: "", rows: [] }, { entries: [] }, null)
    ).filter((key) => key !== "agents")
    for (const key of lists) expect(source, key).toContain(`args.${key}`)
    expect(source).toContain("args.round")
    expect(source).toContain("board-review-${N}.json")
  })

  // One script for every round: the ledger and decision fixes at the judge
  // tier side by side, the artboards at their board-list tier, all from args.
  // No finding id or value of a round is written into it.
  it("fixes the values and then the picked artboards from the revision args", () => {
    const source = readRepoFile(BOARD_PREP_REVISE_WORKFLOW)
    expect(workflowScriptName(source)).toBe("board-prep-revise")
    const calls = [
      ...source.matchAll(/phase: ("[^"]+"),\s*\.\.\.TIER\.(\w+)/g),
    ].map((m) => [m[1], m[2]])
    expect(calls).toEqual([
      ['"값 정본 고치기"', "judge"],
      ['"결정 고치기"', "judge"],
      ['"아트보드 고치기(판단)"', "judge"],
      ['"아트보드 고치기(읽기)"', "read"],
    ])
    for (const key of [
      "round",
      "fix_ledger",
      "fix_decisions",
      "judge_boards",
      "read_boards",
    ])
      expect(source, key).toContain(`args.${key}`)
    expect(source).toContain("revise-${N}.json")
    const kb = JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_REVIEW))
    for (const f of roundFindings(kb)) expect(source).not.toContain(f.id)
    expect(source).not.toMatch(/#[0-9A-Fa-f]{6}\b/)
    expect(source).not.toMatch(/\br\d+-\d-[a-z]+-\d+/)
  })

  // Options the user would pick are ruled on before the user is asked, with
  // the same verdicts the decision candidates carry, from the policy text.
  it("rules on each option from the catalog policy files with the decisions' verdicts", () => {
    const source = readRepoFile(BOARD_PREP_REVIEW_WORKFLOW)
    const policy = /const policyPrompt = `([\s\S]*?)`\n/.exec(source)?.[1] ?? ""
    for (const file of [
      "/.claude/rules/catalog.md",
      "/.claude/skills/design-md/SKILL.md",
      "/.claude/skills/design-md/references/stitch-format.md",
    ])
      expect(policy, file).toContain(file)
    const verdicts = /verdict: \{[^}]*enum: \[([^\]]*)\]/.exec(source)?.[1]
    expect(verdicts?.split(",").map((v) => v.trim().replace(/"/g, ""))).toEqual(
      POLICY_VERDICTS
    )
  })

  // Run with a stand-in for `agent`, so what is held is the prompt each agent
  // gets, not the text of the script.
  type Call = {
    label: string
    phase: string
    agentType: string
    prompt: string
  }
  type Answer = object | null | ((label: string) => object | null)
  async function callsOf(path: string, args: object, answer: Answer) {
    const calls: Array<Call> = []
    const agent = (prompt: string, options: Omit<Call, "prompt">) => {
      calls.push({ ...options, prompt })
      return Promise.resolve().then(() =>
        typeof answer === "function" ? answer(options.label) : answer
      )
    }
    const pipeline = <TItem, TFirst, TSecond>(
      items: Array<TItem>,
      first: (item: TItem) => Promise<TFirst>,
      second: (value: TFirst, item: TItem) => Promise<TSecond>
    ) => Promise.all(items.map(async (i) => second(await first(i), i)))
    // As the runtime does, a job that throws leaves null in the list.
    const parallel = (jobs: Array<() => Promise<object | null>>) =>
      Promise.all(jobs.map((job) => job().catch(() => null)))
    const body = readRepoFile(path).replace(/^export const meta/m, "const meta")
    const run = new Function(
      "args",
      "agent",
      "parallel",
      "pipeline",
      "phase",
      `return (async () => {${body}\n})()`
    )
    await run(
      { dir: "/cache", repo: "/repo", ...args },
      agent,
      parallel,
      pipeline,
      () => {}
    )
    return calls
  }

  const promptsOf = async (path: string, args: object) =>
    Object.fromEntries(
      (await callsOf(path, args, null)).map((c) => [c.label, c.prompt])
    )

  it("points the artboard agents at the picture table the skill writes", async () => {
    const prompts = await promptsOf(BOARD_PREP_ARTBOARDS_WORKFLOW, {
      judge_boards: [{ name: "Home", n: 1, title: "홈", screen_captures: [] }],
      read_boards: [{ name: "Main", n: 2, title: "개요" }],
    })
    for (const board of ["board:Home", "board:Main"])
      expect(prompts[board]).toContain(`/cache/${PICTURE_TABLE} `)
  })

  const SHOT = "board-prep/collect/a-test-375.png"

  it("hands a screen board's captures to the agent that draws it", async () => {
    const prompts = await promptsOf(BOARD_PREP_ARTBOARDS_WORKFLOW, {
      judge_boards: [
        { name: "Home", n: 1, title: "홈", screen_captures: [SHOT] },
        { name: "Old", n: 2, title: "옛 수집", screen_captures: [] },
        { name: "Components", n: 3, title: "컴포넌트" },
      ],
      read_boards: [],
    })
    expect(prompts["board:Home"]).toContain(`/cache/${SHOT}`)
    // The fifth reading step is the captures' own: a screen board without any
    // still gets it, and a board of another kind does not.
    const captureStep = /\n5\. /
    expect(prompts["board:Old"]).toMatch(captureStep)
    expect(prompts["board:Old"]).not.toContain("/collect/")
    expect(prompts["board:Components"]).not.toMatch(captureStep)
    expect(prompts["board:Components"]).not.toContain("undefined")
  })

  it("hands a screen board's captures to the agent that looks at the screens", async () => {
    const prompts = await promptsOf(BOARD_PREP_REVIEW_WORKFLOW, {
      round: 1,
      source_parts: [],
      value_groups: [],
      visual_groups: [["Home", "Old"], ["Main"]],
      policy_boards: [],
      summary_boards: [],
      screen_boards: ["Home", "Old"],
      screen_captures: { Home: [SHOT], Old: [] },
      interactive_boards: [],
    })
    expect(prompts["visual:Home+Old"]).toContain(`Home: /cache/${SHOT}`)
    expect(prompts["visual:Home+Old"]).toMatch(/^- Old: (?!\/cache\/)/m)
    expect(prompts["visual:Main"]).not.toContain("/collect/")
  })

  // The merging agent groups and copies the parts as given; counting is the
  // revision command's.
  it("hands the merging agent every part and asks it for no count or pass", async () => {
    const lists = {
      round: 2,
      source_parts: [{ k: "ci", keys: ["a"], sources: [] }],
      value_groups: [["Main"]],
      visual_groups: [["Main"]],
      policy_boards: [],
      summary_boards: [],
      screen_boards: [],
      screen_captures: {},
      interactive_boards: [],
      policy: true,
      recheck: {
        source: { ci: ["r1-1-a"] },
        value: { Main: ["r1-3-b"], Open: ["r1-2-c"] },
        policy: [],
        visual: {},
        rest: ["r1-1-f"],
      },
    }
    const answer = {
      checked: 41,
      confirmed: 40,
      findings: [{ id: "x-01", severity: "warn", problem: "문제" }],
      not_measured: ["대비"],
      settled: ["r1-3-b"],
      summary: "",
      decisions: [{ id: "dark", same_as_decisions_json: true }],
      missing_decisions: ["category"],
    }
    const partsOf = async (given: Answer) => {
      const calls = await callsOf(BOARD_PREP_REVIEW_WORKFLOW, lists, given)
      const merge = calls.find((c) => c.label === "merge")?.prompt ?? ""
      const line = /^갈래별 결과: (.*)$/m.exec(merge)?.[1] ?? "null"
      return { merge, parts: JSON.parse(line) }
    }
    const { merge, parts } = await partsOf(answer)
    const seen = {
      failed: false,
      checked: 41,
      confirmed: 40,
      not_measured: ["대비"],
      findings: [{ id: "x-01", severity: "warn" }],
      settled: ["r1-3-b"],
    }
    expect(parts).toEqual([
      { axis: 1, part: "ci", ...seen },
      { axis: 2, part: "Main", ...seen },
      { axis: 3, part: "policy", ...seen, rulings: 1 },
      { axis: 4, part: "Main", ...seen },
      { axis: 0, part: "recheck", ...seen },
    ])
    // `revise check` looks for the parts of the axes by these names.
    const ofAxes = parts.filter(({ axis }: PartName) => axis !== 0)
    expect(ofAxes.map(({ axis, part }: PartName) => ({ axis, part }))).toEqual(
      listedParts(lists)
    )
    // The workflow runs the policy agent unless it is told not to.
    const untold: typeof lists = JSON.parse(
      JSON.stringify({ ...lists, policy: undefined })
    )
    expect(listedParts(untold)).toEqual(listedParts(lists))
    expect(merge).toContain('"missing_decisions": ["category"], "parts"')
    expect(merge).not.toMatch(/"totals"|"axes"|"pass"|통과/)
    const source = readRepoFile(BOARD_PREP_REVIEW_WORKFLOW)
    const shape = /const MERGE_RET = (\{[\s\S]*?\n\})/.exec(source)?.[1]
    expect(shape).toContain("boards_with_blocks")
    expect(shape).not.toMatch(/totals|axes|pass|number/)

    const lost = await partsOf(null)
    expect(lost.merge).toContain('"missing_decisions": [], "parts"')
    expect(lost.parts.map((p: { failed: boolean }) => p.failed)).toEqual([
      true,
      true,
      true,
      true,
      true,
    ])

    // An agent that threw is a failed part, not a missing one.
    const threw = await partsOf((label) => {
      if (label === "policy" || label.startsWith("value:"))
        throw new Error("agent stopped")
      return answer
    })
    expect(threw.parts).toEqual([
      parts[0],
      { axis: 2, part: "Main", failed: true },
      { axis: 3, part: "policy", failed: true },
      parts[3],
      parts[4],
    ])
  })

  it("names to each reviewer the left findings it looks at again", async () => {
    const lists = {
      round: 2,
      source_parts: [{ k: "ci", keys: ["a"], sources: [] }],
      value_groups: [["Main", "Open"], ["Shape"]],
      visual_groups: [["Main", "Open"]],
      policy_boards: [],
      summary_boards: [],
      screen_boards: [],
      interactive_boards: [],
      recheck: {
        source: { ci: ["r1-1-a"] },
        value: { Main: ["r1-3-b"], Open: ["r1-2-c"] },
        policy: ["r1-3-d"],
        visual: { Open: ["r1-4-e"] },
        rest: ["r1-1-f"],
      },
    }
    const calls = await callsOf(BOARD_PREP_REVIEW_WORKFLOW, lists, null)
    const named = calls
      .filter((c) => c.label !== "merge")
      .map((c) => [c.label, c.prompt.match(/r1-\d-[a-f]/g) ?? []])
    expect(Object.fromEntries(named)).toEqual({
      "source:ci": ["r1-1-a"],
      "value:Main+Open": ["r1-3-b", "r1-2-c"],
      "value:Shape": [],
      policy: ["r1-3-d"],
      "visual:Main+Open": ["r1-4-e"],
      recheck: ["r1-1-f"],
    })
  })

  it("runs no policy agent when the decisions did not change", async () => {
    const lists = reviewShards(
      { title: "", intro: "", rows: [] },
      { entries: [] },
      null,
      { boards: [], keys: [], policy: false }
    )
    const args = { round: 2, ...lists }
    const calls = await callsOf(BOARD_PREP_REVIEW_WORKFLOW, args, null)
    expect(calls.map((c) => c.label)).toEqual(["merge"])
  })

  // Everything a board script names in the entry cache sits under its
  // board-prep folder.
  it("keeps the board scripts' cache paths under board-prep", () => {
    for (const path of [
      BOARD_PREP_BRIEF_WORKFLOW,
      BOARD_PREP_ARTBOARDS_WORKFLOW,
      BOARD_PREP_REVIEW_WORKFLOW,
      BOARD_PREP_REVISE_WORKFLOW,
    ]) {
      const source = readRepoFile(path)
      const under = [...source.matchAll(/\$\{D\}\/([^\s`'"]+)/g)].map(
        (m) => m[1]
      )
      expect(under.length, path).toBeGreaterThan(0)
      // The usage terms record sits at the cache root: later stages read it.
      const outside = under.filter(
        (p) => p !== TERMS_FILE && !(p ?? "").startsWith("board-prep/")
      )
      expect(outside, path).toEqual([])
    }
  })

  it("holds every script to the tier table, args and the path rules", () => {
    const list = brands()
    const problems = scripts().flatMap(({ file, source }) =>
      checkWorkflowScript(source, { tiers: WORKFLOW_TIERS, brands: list }).map(
        (p) => `${file}: ${p}`
      )
    )
    expect(problems).toEqual([])
  })

  it("runs every agent as a type that lists its tools", () => {
    const types = Object.keys(agentTypes())
    expect(
      scripts().flatMap(({ file, source }) =>
        agentTypeProblems(source, types).map((p) => `${file}: ${p}`)
      )
    ).toEqual([])
  })

  // The tier table is where an agent's model and effort come from, so a type
  // that set its own would be a second place to change them.
  it("lists the tools of every type and leaves the model and effort to the tiers", () => {
    for (const { path, frontmatter, tools } of Object.values(agentTypes())) {
      expect(tools, path).not.toEqual([])
      expect(frontmatter, path).not.toMatch(/^(?:model|effort):/m)
    }
  })

  // The file list and the path check leave this folder out of the research
  // material, so a definition that names another would let working files in.
  it("sends every type's working files to the folder the scripts leave out", () => {
    for (const path of BOARD_PREP_AGENT_PATHS)
      expect(readRepoFile(path), path).toContain(`\`${SCRATCH_DIR}/\``)
  })

  const BOARD = { name: "Home", n: 1, title: "홈", changed_keys: ["a"] }
  const EVERY_ARG = {
    round: 1,
    today: "2026-01-01",
    angles: [
      { id: "a", focus: "색", layer: "웹", files: ["a.md"], double_read: true },
    ],
    bundles: [{ key: "b", title: "색", claims: 1, sources: [] }],
    absence: [true, false].map((browser) => ({
      bundle: "b",
      file: `b-${browser}.json`,
      claims: ["없다"],
      related: [],
      browser,
    })),
    lenses: REFUTE_LENSES,
    layer_names: ["웹"],
    layers: [{ name: "웹", task: "색" }],
    judge_boards: [BOARD],
    read_boards: [BOARD],
    source_parts: [{ k: "웹", keys: ["a"], sources: ["https://a.test"] }],
    value_groups: [["Home"]],
    visual_groups: [["Home"]],
    policy_boards: ["Home"],
    summary_boards: ["Home"],
    screen_boards: ["Home"],
    interactive_boards: ["Home"],
    recheck: {
      source: {},
      value: {},
      policy: [],
      visual: {},
      rest: ["r1-4-a"],
    },
    fix_ledger: true,
    fix_decisions: true,
  }
  const everyCall = async () =>
    (
      await Promise.all(
        scripts().map(({ file }) =>
          callsOf(`${WORKFLOWS_DIR}/${file}`, EVERY_ARG, {})
        )
      )
    ).flat()

  // Every phase has its own agent calls, so a phase the stand-in args do not
  // reach is a call the check below would pass over.
  it("reaches every phase with the stand-in args", async () => {
    const written = scripts().flatMap(({ source }) =>
      [...source.matchAll(/\bphase: (?:"([^"]+)"|'([^']+)'),/g)].map(
        (m) => m[1] ?? m[2]
      )
    )
    const reached = (await everyCall()).map((c) => c.phase)
    expect(written.length).toBeGreaterThan(0)
    expect(written.filter((phase) => !reached.includes(phase ?? ""))).toEqual(
      []
    )
  })

  // This compares names only. Whether a session serves the browser tools under
  // this server name, and expands the wildcard, shows only in a real run.
  it("gives every agent the tools its prompt names", async () => {
    const types = agentTypes()
    const missing = (await everyCall()).flatMap(
      ({ label, agentType, prompt }) => {
        const named: Array<string> =
          prompt.match(
            /\b(?:Read|Write|Edit|Bash|Grep|Glob|WebFetch|WebSearch)\b/g
          ) ?? []
        if (prompt.includes("resize_window"))
          named.push("mcp__Claude_Browser__*")
        return [...new Set(named)]
          .filter((tool) => !types[agentType]?.tools.includes(tool))
          .map((tool) => `${label}: ${agentType} has no ${tool}`)
      }
    )
    expect(missing).toEqual([])
  })

  // Some of these prompts ask for live pages without naming a web tool, which
  // the check above does not see, and none names ToolSearch. A session may hold
  // WebFetch and the browser tools back until ToolSearch loads them.
  it("lets the agents that open live pages again load and use the web tools", async () => {
    const types = agentTypes()
    const live = (await everyCall()).filter(({ label }) =>
      /^(?:refute|absence|source):/.test(label)
    )
    expect(new Set(live.map((c) => c.label.split(":")[0])).size).toBe(3)
    for (const { label, agentType } of live)
      expect(types[agentType]?.tools, label).toEqual(
        expect.arrayContaining(["ToolSearch", "WebFetch"])
      )
  })
})
