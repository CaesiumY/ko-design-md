declare module "virtual:entry-summaries" {
  import type { ServiceSummary, ServiceTokens } from "@/lib/content-types"
  /** Every entry's summary in catalog order, built at build time
   *  (`entry-modules-plugin.ts`, docs/adr/0018). */
  export const entrySummaries: Array<ServiceSummary>
  /** Each entry's `/services/{file}.md` path, keyed by its slug. */
  export const entryPaths: Readonly<Partial<Record<string, string>>>
  /** What `/services/{file}.md?entry` holds: one entry's DESIGN.md as written,
   *  its LLM token count and its checked token sidecar, if it has one. */
  export interface EntryFile {
    raw: string
    estimatedTokens: number
    tokens?: ServiceTokens
  }
}
