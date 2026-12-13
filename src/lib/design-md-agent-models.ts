import {
  DESIGN_MD_AUTHOR_AGENT,
  DESIGN_MD_REVIEWER_AGENT,
  PREVIEW_HTML_AUTHOR_AGENT,
  PREVIEW_HTML_REVIEWER_AGENT,
  RESEARCH_COLLECTOR_AGENT,
} from "./skill-asset-paths"
import type { DESIGN_MD_AGENT_PATHS } from "./skill-asset-paths"

/** A model an agent definition can pin in its `model:` frontmatter line. */
export type DesignMdAgentModel = "opus" | "sonnet"

/**
 * The values Claude Code accepts in an agent's `effort:` frontmatter line, as
 * the `effort` field of https://code.claude.com/docs/en/sub-agents lists them.
 */
export type DesignMdAgentEffort = "low" | "medium" | "high" | "xhigh" | "max"

/** The model and effort one agent definition pins. */
export type DesignMdAgentTier = {
  model: DesignMdAgentModel
  effort: DesignMdAgentEffort
}

/**
 * The model and effort each /design-md pipeline agent pins in its frontmatter.
 * The tier is fixed per stage, so switching the session model or effort never
 * moves a stage to a different tier. The machine-gate contract test holds every
 * agent file to this table, and the Record type makes a new agent path fail to
 * compile until it has a row here.
 */
export const DESIGN_MD_AGENT_TIERS: Record<
  (typeof DESIGN_MD_AGENT_PATHS)[number],
  DesignMdAgentTier
> = {
  [RESEARCH_COLLECTOR_AGENT]: { model: "opus", effort: "medium" },
  [DESIGN_MD_AUTHOR_AGENT]: { model: "opus", effort: "medium" },
  [DESIGN_MD_REVIEWER_AGENT]: { model: "opus", effort: "medium" },
  [PREVIEW_HTML_AUTHOR_AGENT]: { model: "opus", effort: "medium" },
  [PREVIEW_HTML_REVIEWER_AGENT]: { model: "sonnet", effort: "medium" },
}
