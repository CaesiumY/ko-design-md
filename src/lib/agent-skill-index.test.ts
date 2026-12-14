import { createHash } from "node:crypto"
import { describe, expect, it, vi } from "vitest"
import {
  SKILL_MARKDOWN,
  agentSkillsIndexResponse,
  buildAgentSkillsIndex,
  isBlockScalarIndicator,
} from "./agent-skill-index"
import { AGENT_SKILL_MD_PATH } from "./site-config"
import { USE_DESIGN_MD_SKILL, readRepoFile } from "./skill-asset-paths"
import { defined } from "./defined"

const ORIGIN = "https://ko-design.example"

// The fields these tests read. `JSON.parse` is untyped, so the shape is named
// here rather than letting the rest of the file read through `any`.
interface AgentSkillsIndexDoc {
  $schema: string
  skills: Array<{
    name: string
    type: string
    description: string
    url: string
    digest: string
  }>
}

async function index(): Promise<AgentSkillsIndexDoc> {
  return JSON.parse(await buildAgentSkillsIndex(ORIGIN))
}

describe("buildAgentSkillsIndex", () => {
  // Not a schema check: see the comment on `buildAgentSkillsIndex`.
  it("keeps the discovery shape is-agentic.com publishes", async () => {
    const doc = await index()
    expect(doc.$schema).toBe(
      "https://schemas.agentskills.io/discovery/0.2.0/schema.json"
    )
    expect(doc.skills).toHaveLength(1)
    expect(defined(doc.skills[0], "the first skill").type).toBe("skill-md")
  })

  it("points at the url this site actually serves the skill from", async () => {
    const doc = await index()
    expect(defined(doc.skills[0], "the first skill").url).toBe(
      `${ORIGIN}${AGENT_SKILL_MD_PATH}`
    )
  })

  it("digests the exact bytes it serves", async () => {
    const expected = createHash("sha256").update(SKILL_MARKDOWN).digest("hex")
    const doc = await index()
    expect(defined(doc.skills[0], "the first skill").digest).toBe(
      `sha256:${expected}`
    )
  })

  it("takes name and description from the skill's own frontmatter", async () => {
    const doc = await index()
    const skill = defined(doc.skills[0], "the first skill")
    expect(skill.name).toBe("use-design-md")
    expect(SKILL_MARKDOWN).toContain(`name: ${skill.name}`)
    expect(SKILL_MARKDOWN).toContain(skill.description)
    expect(skill.description.length).toBeGreaterThan(50)
  })
})

describe("SKILL_MARKDOWN", () => {
  it("is the file skill-asset-paths.ts declares for use-design-md", () => {
    // `?raw` takes only a literal, so the import spells the path out again.
    expect(SKILL_MARKDOWN).toBe(readRepoFile(USE_DESIGN_MD_SKILL))
  })
})

describe("skillMeta guards", () => {
  it("keeps the frontmatter values on one line", () => {
    // The reader throws on a block scalar; failing here names the cause.
    const frontmatter = SKILL_MARKDOWN.split("---")[1] ?? ""
    for (const key of ["name", "description"]) {
      const line = frontmatter
        .split("\n")
        .find((candidate) => candidate.startsWith(`${key}:`))
      expect(line, key).toBeDefined()
      const value = line!.slice(key.length + 1).trim()
      expect(value, key).not.toBe("")
      expect(
        isBlockScalarIndicator(value),
        `${key} must not be a YAML block scalar`
      ).toBe(false)
    }
  })
})

describe("isBlockScalarIndicator", () => {
  // Each of these is a valid YAML block scalar header.
  it.each([
    ">",
    "|",
    ">-",
    ">+",
    "|-",
    "|+",
    ">2",
    "|9",
    ">2-",
    "|-2",
    "> # folded",
    "|+ # kept",
  ])("treats %j as a block scalar header", (value) => {
    expect(isBlockScalarIndicator(value)).toBe(true)
  })

  // Ordinary single-line values, including ones that merely start with the
  // indicator characters. None of these may throw.
  it.each([
    "use-design-md",
    "Pull a Korean brand's design.md and apply it",
    "> quoted text on the same line",
    ">>",
    "|pipe-prefixed",
    ">0",
    ">-+",
    "",
  ])("leaves %j alone", (value) => {
    expect(isBlockScalarIndicator(value)).toBe(false)
  })
})

describe("agentSkillsIndexResponse", () => {
  it("serves the index as json on the agent cache terms", async () => {
    const response = await agentSkillsIndexResponse(ORIGIN)
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe(
      "application/json; charset=utf-8"
    )
    expect(response.headers.get("cache-control")).toContain("s-maxage")
    expect(response.headers.get("access-control-allow-origin")).toBe("*")
    const doc: AgentSkillsIndexDoc = JSON.parse(await response.text())
    expect(defined(doc.skills[0], "the first skill").name).toBe("use-design-md")
  })

  it("turns a failed build into a 500 no shared cache keeps", async () => {
    const report = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      const response = await agentSkillsIndexResponse(ORIGIN, () =>
        Promise.reject(new Error("description is a YAML block scalar"))
      )
      expect(response.status).toBe(500)
      const cacheControl = response.headers.get("cache-control") ?? ""
      expect(cacheControl).not.toContain("s-maxage")
      expect(cacheControl).toContain("must-revalidate")
      expect(response.headers.get("access-control-allow-origin")).toBe("*")
      expect(report).toHaveBeenCalledTimes(1)
    } finally {
      report.mockRestore()
    }
  })
})
