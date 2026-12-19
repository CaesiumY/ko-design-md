// How much a preview's dark says outside tokens, under ADR 0015's dark rule.
// When to raise or lower a number is in `.claude/rules/preview.md`.
//
// One record, per slug so previews edited in parallel PRs do not collide.
// `preview-dark-copy-corpus.test.ts` holds it to the shipped previews.

/**
 * How many dark rules each preview writes outside tokens. A slug that is not
 * here has none. What is counted is defined at `darkSheetReport`
 * (`preview-validator-dark-sheet.ts`). The number is exact both ways, so it
 * cannot be left as headroom: more or fewer fails `pnpm test`, and the failure
 * names the line.
 */
export const DARK_OVERRIDE_RULES: Readonly<Record<string, number>> = {
  "11st": 1,
  baemin: 1,
  bezier: 2,
  chzzk: 3,
  class101: 1,
  gmarket: 2,
  krds: 12,
  kyobobook: 13,
  likelion: 1,
  "line-design-system": 5,
  nol: 5,
  remember: 2,
  socar: 5,
  teamsparta: 1,
  toss: 2,
  "vapor-ui": 1,
  wanted: 1,
  zigbang: 2,
}
