import { createServer } from "node:http"
import { openOnAllowedPort } from "../../src/lib/restricted-ports"
import type { RequestListener } from "node:http"
import type { AddressInfo } from "node:net"

export interface LoopbackServer {
  port: number
  url: string
  /** Cuts open connections too. */
  close: () => Promise<void>
}

/**
 * Serves `listener` on a free port of this machine. Never on a port browsers
 * refuse: Node's `fetch` refuses those as well, with nothing but "fetch failed".
 */
export function serveOnLoopback(
  listener: RequestListener
): Promise<LoopbackServer> {
  return openOnAllowedPort(async () => {
    const server = createServer(listener)
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject)
      // eslint-disable-next-line no-restricted-syntax -- openOnAllowedPort redraws refused ports.
      server.listen(0, "127.0.0.1", () => resolve())
    })
    const { port } = server.address() as AddressInfo
    return {
      port,
      url: `http://127.0.0.1:${port}`,
      close: () =>
        new Promise<void>((resolve) => {
          server.close(() => resolve())
          server.closeAllConnections()
        }),
    }
  })
}
