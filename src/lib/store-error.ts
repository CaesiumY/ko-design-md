/**
 * What went wrong with the view-count store, for a log: the kind of error, plus
 * the network's error code or the word Redis starts its refusal with.
 *
 * Never the message or the error itself. The client and `fetch` quote what they
 * were given, so those can hold the store's key or address.
 */
// eslint-disable-next-line no-restricted-syntax -- A catch clause hands over anything.
export function storeErrorKind(error: unknown): string {
  if (!(error instanceof Error)) return "unknown error"
  const cause = error.cause
  const code =
    cause instanceof Error && "code" in cause ? cause.code : undefined
  const detail =
    typeof code === "string"
      ? code
      : error.name === "UpstashError"
        ? /^[A-Z]+(?= )/.exec(error.message)?.[0]
        : undefined
  return detail ? `${error.name} ${detail}` : error.name
}
