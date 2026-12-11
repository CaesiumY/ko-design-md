// How close an authored OKLCH has to be to its annotated hex to count as
// agreeing. The draft validator (new entries) and `./oklch-audit` (behind
// `scripts/audit-oklch.ts`, the whole catalogue) both import these, so neither can
// accept what the other rejects.

// Separate L, C and H bounds mis-scale with chroma: at C=0.02 a 4° hue swing moves
// the rendered pixel by ~6/255, at C=0.21 by ~37/255. One Oklab distance scales
// automatically, so one number covers both ends of a ramp.
//
// 0.010 is calibrated against the catalog, not picked from theory: tokens whose
// rendered pixel lands within 2/255 of their hex score ΔE ≤ 0.0092, so this bound
// accepts honest 2–3 decimal rounding without false positives.
export const DELTA_E_TOLERANCE = 0.01

// 1/255 ≈ 0.004 per hex step, so this is ~5 steps of slack. Authors write round
// percentages (3%, 10%) against a byte-quantized hex alpha, and the two only
// land on each other exactly at a few values — a tighter bound would flag
// correct pairs like `/ 3%` ↔ `08` (3.1%).
export const ALPHA_TOLERANCE = 0.02
