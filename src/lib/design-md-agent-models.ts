import {
  DESIGN_MD_AUTHOR_AGENT,
  DESIGN_MD_REVIEWER_AGENT,
  PREVIEW_HTML_AUTHOR_AGENT,
  PREVIEW_HTML_REVIEWER_AGENT,
  RESEARCH_COLLECTOR_AGENT,
} from "./skill-asset-paths"
import type { DESIGN_MD_AGENT_PATHS } from "./skill-asset-paths"

/**
 * The model each /design-md pipeline agent pins in its frontmatter. The tier is
 * fixed per stage, so switching the session model never moves a stage to a
 * different tier. The machine-gate contract test holds every agent file to this
 * table, and the Record type makes a new agent path fail to compile until it
 * has a row here.
 */
export const DESIGN_MD_AGENT_MODELS: Record<
  (typeof DESIGN_MD_AGENT_PATHS)[number],
  "opus" | "sonnet"
> = {
  [RESEARCH_COLLECTOR_AGENT]: "opus",
  [DESIGN_MD_AUTHOR_AGENT]: "opus",
  [DESIGN_MD_REVIEWER_AGENT]: "opus",
  [PREVIEW_HTML_AUTHOR_AGENT]: "opus",
  [PREVIEW_HTML_REVIEWER_AGENT]: "sonnet",
}
