import { describe, expect, it } from "vitest"
import { DEFAULT_WIDTHS } from "../../.claude/skills/design-md/scripts/board-prep/plan"
import {
  COMPONENT_ROLES,
  SCHEME,
  TALLY_KINDS,
} from "../../.claude/skills/design-md/scripts/board-prep/tally"
import {
  DESIGN_MD_BOARD_PREP_PLAN_SOURCE,
  DESIGN_MD_BOARD_PREP_RESEARCH,
  DESIGN_MD_CHECK_BROWSER_SCRIPT,
  DESIGN_MD_COLLECT_SCREENS_SCRIPT,
  DESIGN_MD_LIST_CACHE_FILES_SCRIPT,
  DESIGN_MD_SKILL,
  readRepoFile,
} from "./skill-asset-paths"

// Contract tests for board prep's wiring into /design-md (#790): the stage it
// adds, the package scripts the skill and its reference doc run, and the
// facts the reference doc states about the collector. Wiring only, as in the
// other design-md-skill tests; wording is free to change.

const skill = () => readRepoFile(DESIGN_MD_SKILL)
const research = () => readRepoFile(DESIGN_MD_BOARD_PREP_RESEARCH)
const pkgScripts = () =>
  (
    JSON.parse(readRepoFile("package.json")) as {
      scripts: Record<string, string>
    }
  ).scripts

const BOARD_PREP_SCRIPTS = [
  DESIGN_MD_CHECK_BROWSER_SCRIPT,
  DESIGN_MD_COLLECT_SCREENS_SCRIPT,
  DESIGN_MD_LIST_CACHE_FILES_SCRIPT,
]

// The text from one heading to the next heading of the same or a higher level.
function section(text: string, heading: string): string {
  const start = text.indexOf(heading)
  expect(start, `${heading} must exist`).toBeGreaterThan(-1)
  const level = /^#+/.exec(heading)?.[0] ?? "##"
  const next = new RegExp(`\\n#{1,${level.length}} `, "g")
  next.lastIndex = start + heading.length
  const end = next.exec(text)?.index ?? text.length
  return text.slice(start, end)
}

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

  it("points 4b2 at the research reference", () => {
    expect(section(skill(), "### Stage 4b2 —")).toContain(
      DESIGN_MD_BOARD_PREP_RESEARCH
    )
  })

  it("runs the browser check before the crawl", () => {
    const stage = section(skill(), "### Stage 4b —")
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
    const prose = `${skill()}\n${research()}`
    const named = [...new Set(prose.match(/pnpm (board-prep:[a-z-]+)/g))].map(
      (m) => m.slice("pnpm ".length)
    )
    expect(named.length).toBeGreaterThan(0)
    for (const name of named) {
      expect(
        scripts[name],
        `package.json has no "${name}" script`
      ).toBeDefined()
      const file = /tsx (\S+\.ts)/.exec(scripts[name])?.[1]
      expect(BOARD_PREP_SCRIPTS, `"${name}" runs ${file}`).toContain(file)
    }
    const defined = Object.keys(scripts).filter((s) =>
      s.startsWith("board-prep:")
    )
    expect([...named].sort()).toEqual([...defined].sort())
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
    ].join("\n")
    const flags = [...new Set(research().match(/--[a-z][a-z-]*/g) ?? [])]
    expect(flags).toContain("--widths")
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

    const collect = section(doc, "## 화면 수집")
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
