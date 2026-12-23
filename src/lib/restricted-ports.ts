// The ports Chromium and Node's `fetch` refuse to connect to, and the rule for a
// loopback server that was handed one.
//
// `listen(0)` can be handed one of these where the OS's dynamic range reaches
// this low (Windows can start at 1024). The page load then dies with
// `net::ERR_UNSAFE_PORT`, which says nothing about the page being loaded, and a
// `fetch` with "fetch failed", its cause "bad port".

/**
 * `kRestrictedPorts` of Chromium's `net/base/port_util.cc`, in its order:
 * https://chromium.googlesource.com/chromium/src/+/main/net/base/port_util.cc
 * Copied whole, the ports no server is handed included, so that a later copy
 * can be laid over this one.
 */
export const CHROMIUM_RESTRICTED_PORTS: ReadonlySet<number> = new Set([
  0, 1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77,
  79, 87, 95, 101, 102, 103, 104, 109, 110, 111, 113, 115, 117, 119, 123, 135,
  137, 139, 143, 161, 179, 389, 427, 465, 512, 513, 514, 515, 526, 530, 531,
  532, 540, 548, 554, 556, 563, 587, 601, 636, 989, 990, 993, 995, 1719, 1720,
  1723, 2049, 3659, 4045, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669,
  6697, 10080,
])

/**
 * The "bad ports" Chromium's list does not have. Node's `fetch` refuses them too:
 * https://fetch.spec.whatwg.org/#port-blocking
 */
const FETCH_ONLY_RESTRICTED_PORTS: ReadonlySet<number> = new Set([4190, 6679])

export function isRestrictedPort(port: number): boolean {
  return (
    CHROMIUM_RESTRICTED_PORTS.has(port) || FETCH_ONLY_RESTRICTED_PORTS.has(port)
  )
}

/** How many ports are drawn before giving up. */
export const PORT_DRAW_LIMIT = 10

/**
 * Call `open` until what it returns sits on a port that is not restricted.
 *
 * A refused one stays open until the draw is over: a port that is let go is free
 * again, and the next call could be handed the very same one.
 */
export async function openOnAllowedPort<
  T extends { port: number; close: () => Promise<void> },
>(open: () => Promise<T>): Promise<T> {
  const refused: Array<T> = []
  try {
    while (refused.length < PORT_DRAW_LIMIT) {
      const opened = await open()
      if (!isRestrictedPort(opened.port)) return opened
      refused.push(opened)
    }
    throw new Error(
      `${PORT_DRAW_LIMIT} draws in a row landed on restricted ports: ${refused.map((r) => r.port).join(", ")}`
    )
  } finally {
    await Promise.all(refused.map((r) => r.close()))
  }
}
