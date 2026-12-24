const KEEP_MS = 60_000
// Short, so one failed read does not blank the number for a whole minute, yet
// long enough that a dead source is not asked, and waited for, on every visit.
const KEEP_FAILURE_MS = 5_000

/**
 * Wraps `ask` so its answer is reused for about a minute, and one request
 * serves everyone who asks while it is under way. A failure is null.
 */
export function rememberAnswer<T>(
  ask: () => Promise<T | null>
): () => Promise<T | null> {
  let answer: Promise<T | null> | undefined
  let expiresAt = 0
  return () => {
    if (answer === undefined || Date.now() >= expiresAt) {
      // Good until it settles, however long that takes: `ask` has its own limit.
      expiresAt = Infinity
      answer = ask()
        .catch(() => null)
        .then((value) => {
          expiresAt = Date.now() + (value === null ? KEEP_FAILURE_MS : KEEP_MS)
          return value
        })
    }
    return answer
  }
}
