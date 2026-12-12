// Slugs whose logo was removed at the rights holder's request
// (docs/TAKEDOWN.md 「로고만 제거」). Every other entry must carry a logo
// (`validate:draft` blocks `missing-logo`), so this list is the only way an entry
// ships without one. Onboarding never adds to it: a brand with no usable mark is
// not onboarded.
//
// `design-md-skill-logo-policy.test.ts` fails a listed slug that still declares a
// logo (also `takedown-logo-declared` in `validate:draft`) or whose entry is gone.
//
// Each slug maps to the request it answers: a public issue reference or a private
// Security Advisory (`GHSA-xxxx-xxxx-xxxx`), docs/TAKEDOWN.md's two intake
// channels; the test checks the shape against `TAKEDOWN_REF`. A row without a
// real request is a review failure.
export const TAKEDOWN_REF =
  /^(?:#[1-9]\d*|GHSA(?:-[23456789cfghjmpqrvwx]{4}){3})$/
export const LOGO_TAKEDOWNS: ReadonlyMap<string, string> = new Map<
  string,
  string
>([])
