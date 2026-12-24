import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { rememberAnswer } from "./remember-answer"

const SECOND = 1_000

/** A source whose answers the test hands out one by one. */
function source() {
  const waiting: Array<{
    answer: (value: string | null) => void
    fail: () => void
  }> = []
  const ask = vi.fn(
    () =>
      new Promise<string | null>((resolve, reject) => {
        waiting.push({ answer: resolve, fail: () => reject(new Error("down")) })
      })
  )
  const next = () => {
    const first = waiting.shift()
    if (first === undefined) throw new Error("nothing was asked")
    return first
  }
  return { ask, next }
}

describe("rememberAnswer", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("repeats an answer for a minute, then asks again", async () => {
    const { ask, next } = source()
    const read = rememberAnswer(ask)
    const first = read()
    next().answer("old")
    expect(await first).toBe("old")

    vi.advanceTimersByTime(59 * SECOND)
    expect(await read()).toBe("old")
    expect(ask).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1 * SECOND)
    const later = read()
    next().answer("new")
    expect(await later).toBe("new")
    expect(ask).toHaveBeenCalledTimes(2)
  })

  it("lets everyone who asks at the same time share one request", async () => {
    const { ask, next } = source()
    const read = rememberAnswer(ask)
    const all = Promise.all([read(), read(), read()])
    next().answer("shared")
    expect(await all).toEqual(["shared", "shared", "shared"])
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it("counts the minute from when the answer came", async () => {
    const { ask, next } = source()
    const read = rememberAnswer(ask)
    const first = read()
    vi.advanceTimersByTime(90 * SECOND)
    next().answer("slow")
    await first
    vi.advanceTimersByTime(30 * SECOND)
    expect(await read()).toBe("slow")
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it.each(["null", "a rejection"])(
    "keeps a failure (%s) only a few seconds, as null",
    async (kind) => {
      const { ask, next } = source()
      const read = rememberAnswer(ask)
      const first = read()
      const { answer, fail } = next()
      if (kind === "null") answer(null)
      else fail()
      expect(await first).toBeNull()

      vi.advanceTimersByTime(4 * SECOND)
      expect(await read()).toBeNull()
      expect(ask).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(1 * SECOND)
      const later = read()
      next().answer("back")
      expect(await later).toBe("back")
    }
  )
})
