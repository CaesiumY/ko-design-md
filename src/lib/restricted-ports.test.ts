import { describe, expect, it } from "vitest"
import {
  CHROMIUM_RESTRICTED_PORTS,
  PORT_DRAW_LIMIT,
  isRestrictedPort,
  openOnAllowedPort,
} from "./restricted-ports"
import { defined } from "./defined"

describe("isRestrictedPort", () => {
  it.each([
    1719, 1720, 1723, 2049, 3659, 4045, 5060, 5061, 6000, 6566, 6665, 6666,
    6667, 6668, 6669, 6697, 10080,
  ])("refuses %i", (port) => {
    expect(isRestrictedPort(port)).toBe(true)
  })

  // The neighbours of refused ports, and both ends of the range a loopback
  // server can be handed.
  it.each([
    1024, 1718, 1721, 1722, 1724, 4046, 5062, 5999, 6001, 6664, 6670, 10079,
    10081, 15000, 49152, 65535,
  ])("lets %i through", (port) => {
    expect(isRestrictedPort(port)).toBe(false)
  })
})

describe("openOnAllowedPort", () => {
  /** An opener that hands out `ports` in order and records what happens. */
  function opener(ports: Array<number>) {
    const log: Array<string> = []
    let next = 0
    const open = () => {
      if (next >= ports.length) return Promise.reject(new Error("bind failed"))
      const port = defined(ports[next++], "the next port to hand out")
      log.push(`open ${port}`)
      return Promise.resolve({
        port,
        close: () => {
          log.push(`close ${port}`)
          return Promise.resolve()
        },
      })
    }
    return { open, log }
  }

  it("keeps the first port when Chromium will open it", async () => {
    const { open, log } = opener([5000])
    expect((await openOnAllowedPort(open)).port).toBe(5000)
    expect(log).toEqual(["open 5000"])
  })

  // Holding the refused ones until the draw is over is what stops the
  // operating system handing the same port straight back.
  it("draws again past refused ports, and lets them go only afterwards", async () => {
    const { open, log } = opener([1720, 1723, 1724])
    expect((await openOnAllowedPort(open)).port).toBe(1724)
    expect(log).toEqual([
      "open 1720",
      "open 1723",
      "open 1724",
      "close 1720",
      "close 1723",
    ])
  })

  it("gives up after the limit, naming the ports it drew", async () => {
    // One more refused port than the limit, so that a draw past it would show.
    const ports = [...CHROMIUM_RESTRICTED_PORTS]
      .filter((port) => port >= 1024)
      .slice(0, PORT_DRAW_LIMIT + 1)
    expect(ports).toHaveLength(PORT_DRAW_LIMIT + 1)
    const { open, log } = opener(ports)
    const drawn = ports.slice(0, PORT_DRAW_LIMIT)
    await expect(openOnAllowedPort(open)).rejects.toThrow(
      `${PORT_DRAW_LIMIT} draws in a row landed on ports Chromium refuses to open: ${drawn.join(", ")}`
    )
    expect(log).toEqual([
      ...drawn.map((p) => `open ${p}`),
      ...drawn.map((p) => `close ${p}`),
    ])
  })

  it("lets the refused ports go when a later draw fails to open", async () => {
    const { open, log } = opener([6000])
    await expect(openOnAllowedPort(open)).rejects.toThrow("bind failed")
    expect(log).toEqual(["open 6000", "close 6000"])
  })

  // A system that hands ports out in order walks through a run of refused ones
  // one by one, so the limit has to outlast the longest run on the list.
  it("allows more draws than the longest run of refused ports", () => {
    let longest = 0
    for (const port of CHROMIUM_RESTRICTED_PORTS) {
      let run = 1
      while (CHROMIUM_RESTRICTED_PORTS.has(port + run)) run++
      longest = Math.max(longest, run)
    }
    expect(PORT_DRAW_LIMIT).toBeGreaterThan(longest)
  })
})
