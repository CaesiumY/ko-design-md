// Same file as `USE_DESIGN_MD_SKILL` in skill-asset-paths.ts. A `?raw` import
// only takes a string literal, so the path cannot come from that constant;
// `agent-skill-index.test.ts` checks that both still name the same bytes.
import {
  AGENT_ERROR_CACHE_CONTROL,
  AGENT_TEXT_HEADERS,
} from "./agent-representation"
import skillMarkdown from "/.claude/skills/use-design-md/SKILL.md?raw"
import { splitFrontmatter } from "./frontmatter-fence"
import { AGENT_SKILL_MD_PATH } from "./site-config"

/**
 * The `use-design-md` skill, served so an agent holding only the domain can
 * find it.
 *
 * The bytes are imported from the same file skills.sh clones and the plugin
 * marketplace points at, so there is no copy under `public/` to drift.
 */
export const SKILL_MARKDOWN = skillMarkdown

interface SkillMeta {
  name: string
  description: string
}

// Computed once, lazily: `skillMeta` throws on malformed frontmatter, and at
// module scope that throw would hit the whole server bundle instead of the one
// endpoint that needs it. A failed attempt leaves the slot empty for a retry.
let cachedMeta: SkillMeta | undefined
let cachedDigest: string | undefined

function skillMeta(): SkillMeta {
  cachedMeta ??= parseSkillMeta()
  return cachedMeta
}

/**
 * Whether a frontmatter value is a YAML block scalar header rather than text.
 *
 * Not just `>` and `|`. The header may carry a chomping indicator (`+` or `-`)
 * and an indentation indicator (a digit 1-9), in either order, and a trailing
 * comment - `>-`, `|+`, `>2`, `|2-`, `>-2 # folded` are all valid.
 */
export function isBlockScalarIndicator(value: string): boolean {
  return /^[|>](?:[1-9][+-]?|[+-][1-9]?)?(?:\s+#.*)?$/.test(value)
}

/**
 * Skill name and description, read out of the skill's own frontmatter.
 *
 * Not restated here: the copy agents install is the one in the file.
 */
function parseSkillMeta(): SkillMeta {
  const split = splitFrontmatter(skillMarkdown)
  if (!split) {
    // A build-time import with no frontmatter is a broken checkout, not a
    // runtime condition to degrade through.
    throw new Error(
      "[agent-skill-index] use-design-md SKILL.md has no frontmatter block"
    )
  }
  const { frontmatter } = split
  // A line scan rather than a RegExp built from a template literal, where `\s`
  // silently reads as a literal `s`.
  const read = (key: string): string => {
    const prefix = `${key}:`
    const line = frontmatter
      .split("\n")
      .find((candidate) => candidate.startsWith(prefix))
    const value = line === undefined ? "" : line.slice(prefix.length).trim()
    // Throw rather than publish a blank or a block scalar's fold indicator as
    // the whole description. The throw costs one endpoint: `pnpm build` still
    // passes, index.json answers 500 (`agentSkillsIndexResponse`), and every
    // other route, the SKILL.md one included, keeps answering. `pnpm test` stops
    // it before production. A degraded index would be a quiet wrong answer on
    // the field agents read to decide whether to install.
    if (value === "" || isBlockScalarIndicator(value)) {
      throw new Error(
        `[agent-skill-index] use-design-md SKILL.md: "${key}" is empty or uses a YAML ` +
          `block scalar, which this reader does not parse. Keep it on one line.`
      )
    }
    return value
  }
  return { name: read("name"), description: read("description") }
}

/**
 * SHA-256 of the bytes this site actually serves.
 *
 * Not precomputed at build time: the digest and the file would disagree when
 * line endings differ between the building and the serving machine (Windows
 * checkouts can be CRLF). Hashing the served string keeps them in agreement.
 *
 * Web Crypto rather than `node:crypto` so the route works on any runtime Nitro
 * targets.
 */
async function skillDigest(): Promise<string> {
  // Two concurrent first requests may both compute it: idempotent, and cheaper
  // than caching a promise that would also cache a rejection.
  cachedDigest ??= await sha256Hex(SKILL_MARKDOWN)
  return cachedDigest
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  )
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
}

/**
 * The skill discovery index served at `/.well-known/agent-skills/index.json`.
 *
 * Its shape copies one published implementation - the index is-agentic.com
 * serves at the same path - not a specification: the declared `$schema` host,
 * schemas.agentskills.io, does not resolve, and agentskills.io defines the
 * SKILL.md format but no HTTP discovery index (checked 2026-09-13). The
 * `$schema` value is kept verbatim. Re-check the field names when a real
 * specification appears.
 */
export async function buildAgentSkillsIndex(origin: string): Promise<string> {
  const { name, description } = skillMeta()
  return `${JSON.stringify(
    {
      $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
      skills: [
        {
          name,
          type: "skill-md",
          description,
          url: `${origin}${AGENT_SKILL_MD_PATH}`,
          digest: `sha256:${await skillDigest()}`,
        },
      ],
    },
    null,
    2
  )}\n`
}

/**
 * The HTTP answer for `/.well-known/agent-skills/index.json`.
 *
 * Malformed skill frontmatter makes `buildAgentSkillsIndex` throw, which stays
 * a loud failure on this one endpoint (see `parseSkillMeta`). This answers the
 * 500 on the error cache terms, so no shared cache keeps it after the fix.
 * `build` is a parameter so the failure path is testable.
 */
export async function agentSkillsIndexResponse(
  origin: string,
  build: (origin: string) => Promise<string> = buildAgentSkillsIndex
): Promise<Response> {
  try {
    return new Response(await build(origin), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        ...AGENT_TEXT_HEADERS,
      },
    })
  } catch (error) {
    console.error(
      "[agent-skill-index] could not build /.well-known/agent-skills/index.json",
      error
    )
    return new Response("Agent skills index unavailable\n", {
      status: 500,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        // The success headers, CORS included so a browser-side agent reads a
        // 500 rather than an opaque CORS failure, with only the cache policy
        // swapped. Spread rather than restated, so none is left behind.
        ...AGENT_TEXT_HEADERS,
        "cache-control": AGENT_ERROR_CACHE_CONTROL,
      },
    })
  }
}
