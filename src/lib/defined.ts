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

/**
 * Group `group` (a number, or a name) of a regular-expression match, or a
 * thrown error when the match did not take part in it. For a group the
 * pattern cannot match without; an optional group the input may skip is a
 * normal case, read as `match[i]` and handled there.
 */
export function captured(
  match: RegExpMatchArray,
  group: number | string,
  what = `capture group ${group} of ${match[0]}`
): string {
  return defined(
    typeof group === "number" ? match[group] : match.groups?.[group],
    what
  )
}
