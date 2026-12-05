// How much a preview's dark is allowed to say outside tokens, under ADR 0015's
// dark rule — "the dark sheet says only what dark changes".
//
// One record, per slug so previews edited in parallel PRs do not collide.
// `preview-dark-copy-corpus.test.ts` holds it to the shipped previews. The
// other half of the rule needs no record: a dark rule that restates light is
// blocked in every preview (`dark-sheet-copy`, `preview-validator.ts`).

/**
 * How much each preview's dark says outside tokens that light does not — a
 * colour written straight onto a component, almost always. A slug that is not
 * here has none. What exactly is counted is defined in one place, the comment
 * on `darkSheetReport` (`preview-validator.ts`); in short, dark rules that set
 * a property other than a custom property to a value light does not give it,
 * wherever they are written, and dark-only `@keyframes` / `@font-face` blocks.
 * A rule that only restates light is not in the number: that is a copy, and
 * `dark-sheet-copy` reports it.
 *
 * Token redefinition is the default way to write dark, but it is not the only
 * one allowed: some changes a token cannot carry (a logo inverted with
 * `filter`, a surface that swaps to an image). So these rules are not blocked;
 * their number is pinned instead, exactly. More than recorded fails — move the
 * colour into a token, or raise the number in the PR that needs the rule and
 * say why. Fewer fails too, so the record follows a preview down when a rule
 * leaves it and cannot be left as headroom.
 *
 * A new entry starts with no line: a preview whose dark is written in tokens
 * alone has nothing to record. One that does write such a rule fails
 * `pnpm test`, and the failure names the line to add; the PR that onboards the
 * entry adds it and says what the rule is for.
 */
export const DARK_OVERRIDE_RULES: Readonly<Record<string, number>> = {
  "11st": 2,
  baemin: 1,
  bezier: 2,
  chzzk: 3,
  class101: 1,
  gmarket: 2,
  krds: 12,
  kyobobook: 13,
  likelion: 1,
  "line-design-system": 6,
  nol: 5,
  remember: 3,
  socar: 5,
  teamsparta: 1,
  toss: 2,
  "vapor-ui": 1,
  wanted: 1,
  zigbang: 2,
}
