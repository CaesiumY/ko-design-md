/**
 * `value`, or a thrown error when it is undefined or null. For a value that
 * cannot be missing when the code is right (ADR 0022): the throw turns a
 * broken assumption into a failure that names `what`, where a silent default
 * would pass. In tests it stands in for `expect(x).toBeDefined()`, which does
 * not narrow the type.
 */
export function defined<T>(value: T, what = "a value"): NonNullable<T> {
  if (value === undefined || value === null) {
    throw new Error(`expected ${what}, got ${String(value)}`)
  }
  return value
}
