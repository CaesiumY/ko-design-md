// A preview wider than its viewport: what the CI contrast job prints and fails
// on. Why a single one fails the job, and why on any run:
// `docs/adr/0024-contrast-job-blocks-page-overflow.md`. The browser side is
// `scripts/audit-contrast-overflow.ts`.
//
// Everything here is pure, so the contract can be tested where no browser is
// installed.

import type { Theme } from "./contrast-report"

/** One place a page ran past the viewport. */
export interface PageOverflow {
  theme: Theme
  width: number
  overflowPx: number
  /** The first few elements past the viewport's right edge; can be empty. */
  culprits: Array<string>
}

/** The same, on a sweep of more than one preview. */
export interface PreviewOverflow extends PageOverflow {
  slug: string
}

/** The elements to look at, or where to look when no element's box shows it. */
export function describeCulprits(culprits: ReadonlyArray<string>): string {
  // Text that spills out of its own box widens the page while every element's
  // box stays inside it, and so does a pseudo-element.
  return culprits.length > 0
    ? culprits.join(", ")
    : "no element's own box passes the edge, so look for text that cannot wrap (`white-space: nowrap`, a long unbroken string), a positioned element inside a clipped box, or a pseudo-element"
}

/**
 * What a run prints about page overflow. Never nothing: a run that read no
 * screen says so by its count.
 */
export function renderPageOverflow(
  overflows: ReadonlyArray<PreviewOverflow>,
  screens: number
): Array<string> {
  if (overflows.length === 0) {
    return [`page overflow — none on ${screens} screen(s).`]
  }
  return [
    `FAIL page overflow — ${overflows.length} of ${screens} screen(s) are wider than the viewport, so the page scrolls sideways.`,
    "  Fix the layout in the preview; there is no list to add it to. The usual cause is",
    "  a bare 1fr grid track or a control group that cannot shrink (「프리뷰 HTML」 in",
    "  .claude/rules/preview.md).",
    "",
    ...overflows.map(
      (o) =>
        `    ${o.slug} | ${o.theme} @${o.width}px | ${o.overflowPx}px over | ${describeCulprits(o.culprits)}`
    ),
    "",
  ]
}

/** What `--check-baseline` holds a whole sweep to, each true when it holds. */
export interface GateJudgement {
  baseline: boolean
  fonts: boolean
}

/**
 * The exit code of a sweep. `gate` is null on a run without
 * `--check-baseline`.
 *
 * Page overflow fails either way: one screen that overflowed is proof on its
 * own, where a moved number or an unused font needs the whole sweep.
 */
export function sweepExitCode(
  overflows: ReadonlyArray<PreviewOverflow>,
  gate: GateJudgement | null
): 0 | 3 {
  if (overflows.length > 0) return 3
  if (gate === null) return 0
  return gate.baseline && gate.fonts ? 0 : 3
}
