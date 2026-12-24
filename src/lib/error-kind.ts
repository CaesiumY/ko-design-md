/**
 * What kind of error this is, for a log: its name, plus the network's error code
 * or the upper-case code its message opens with (`WRONGPASS …`).
 *
 * Never the rest of the message or the error itself. HTTP clients and `fetch`
 * quote what they were given, so those can hold a key or an address.
 */
// eslint-disable-next-line no-restricted-syntax -- A catch clause hands over anything.
export function errorKind(error: unknown): string {
  if (!(error instanceof Error)) return "unknown error"
  const cause = error.cause
  const code =
    cause instanceof Error && "code" in cause ? cause.code : undefined
  const detail =
    typeof code === "string" ? code : /^[A-Z]+(?= )/.exec(error.message)?.[0]
  return detail ? `${error.name} ${detail}` : error.name
}
