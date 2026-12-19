import type { DesignMdAgentEffort } from "./design-md-agent-models"

/** A model a saved workflow's agent call can run on. */
export type WorkflowModel = "haiku" | "sonnet" | "opus"

/** The model and effort one tier gives an agent call. */
export type WorkflowTier = { model: WorkflowModel; effort: DesignMdAgentEffort }

/**
 * The tier table every saved workflow script copies into its `TIER` constant.
 * A workflow script cannot import, so each script carries its own copy and the
 * wiring test holds every copy to this one. Keys are the names agent calls
 * spread (`...TIER.read`); changing a value here means changing every script.
 * `probe` is the environment check's tier, next to the four kinds of work
 * (`read_low` and `read` for reading, `judge`, `deep`).
 */
export const WORKFLOW_TIERS = {
  probe: { model: "haiku", effort: "low" },
  read_low: { model: "sonnet", effort: "low" },
  read: { model: "sonnet", effort: "medium" },
  judge: { model: "opus", effort: "medium" },
  deep: { model: "opus", effort: "high" },
} as const satisfies Record<string, WorkflowTier>

/** Strings that name a model; none may appear in a script outside its tiers. */
export const MODEL_NAME = /^(?:haiku|sonnet|opus|fable|claude-[\w.-]+)$/i
