// The OG image's 32px lede has room for about 90 characters before line three
// pushes on the bottom padding. Unlike `truncateForMeta`, which packs as much as
// fits, the lede takes the FIRST clean sentence, so the two share no regex.
//
// The design-md format guide's tagline rule states this same limit;
// `design-md-skill-tagline.test.ts` holds the two together.

import { defined } from "./defined"

export const OG_LEDE_MAX_CHARS = 90

// What ends a sentence, as a regex source: a terminator the share card cuts
// after when whitespace or the end of the text follows it. The draft gate
// counts a tagline's sentences with the same judgement. Korean and ASCII
// terminators share one alternation so the lazy match stops at the earliest
// boundary; two regexes in turn would let `다.` jump past an earlier `?`.
export const SENTENCE_END = "(?:[다요죠함음네지야]\\.|[.!?？！])"

const FIRST_SENTENCE = new RegExp(
  `^(.{8,${OG_LEDE_MAX_CHARS}}?${SENTENCE_END})(?:\\s|$)`,
  "u"
)

/** Cuts a tagline to its first sentence, or to the OG lede's length. */
export function ogLede(tagline: string): string {
  const match = tagline.match(FIRST_SENTENCE)
  if (match) return defined(match[1], "the first sentence")
  if (tagline.length <= OG_LEDE_MAX_CHARS) return tagline
  return tagline.slice(0, OG_LEDE_MAX_CHARS - 3).trimEnd() + "…"
}
