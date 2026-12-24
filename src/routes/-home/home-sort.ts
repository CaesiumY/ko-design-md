/** The order in the home's `?sort=`. Added order has no value: it is the default. */
export type HomeSort = "views"

/** Reads `?sort=`. Anything it does not know is added order. */
// eslint-disable-next-line no-restricted-syntax -- URL search params are untyped external input.
export function parseHomeSort(raw: unknown): HomeSort | undefined {
  return raw === "views" ? raw : undefined
}
