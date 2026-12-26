// The built Nitro server (`.output/`) for the scripts that run it: `pnpm test:http`
// and `pnpm measure:bundle` start it with `withBuiltServer`, and the E2E server
// (scripts/e2e-server.ts) uses only the path and the freshness check.
import { spawn } from "node:child_process"
import { existsSync, readdirSync, statSync } from "node:fs"
import { createConnection } from "node:net"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import type { ChildProcess } from "node:child_process"

export const ROOT = fileURLToPath(new URL("..", import.meta.url))
export const SERVER_ENTRY = join(ROOT, ".output", "server", "index.mjs")

const HOST = "127.0.0.1"
const PORT = 4173
export const BASE_URL = `http://${HOST}:${PORT}`
const MAX_SERVER_LOG = 20_000

// The repo inputs of `pnpm build`: the app, the catalog and its public assets,
// the one file `src/` imports from outside itself (agent-skill-index.ts reads
// the use-design-md skill with `?raw`), the OG image script, the build and
// dependency configuration, and the env files Vite loads for a production
// build. A file missing here would let a stale build pass.
const SOURCE_PATHS = [
  "src",
  "services",
  "public",
  ".claude/skills/use-design-md/SKILL.md",
  "scripts/build-og.ts",
  "scripts/build-logo-copies.ts",
  "vite.config.ts",
  "tsconfig.json",
  "package.json",
  "pnpm-lock.yaml",
  ".env",
  ".env.local",
  ".env.production",
  ".env.production.local",
]

function newestMtime(path: string): number {
  const stat = statSync(path)
  if (!stat.isDirectory()) return stat.mtimeMs
  let newest = stat.mtimeMs
  for (const entry of readdirSync(path)) {
    newest = Math.max(newest, newestMtime(join(path, entry)))
  }
  return newest
}

export function buildIsStale(): boolean {
  if (!existsSync(SERVER_ENTRY)) return true
  const builtAt = statSync(SERVER_ENTRY).mtimeMs
  const sources = SOURCE_PATHS.map((name) => join(ROOT, name)).filter((path) =>
    existsSync(path)
  )
  return sources.some((path) => newestMtime(path) > builtAt)
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 10_000
): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timeout)
  }
}

/** Reads a site path of the running server; each path is requested once. */
export function cachedFetch(
  baseUrl: string
): (path: string) => Promise<string> {
  const cache = new Map<string, Promise<string>>()
  return (path) => {
    let body = cache.get(path)
    if (body === undefined) {
      body = fetch(`${baseUrl}${path}`, {
        headers: { Accept: "text/html" },
      }).then((response) => {
        if (!response.ok) {
          throw new Error(`GET ${path}: status ${response.status}`)
        }
        return response.text()
      })
      cache.set(path, body)
    }
    return body
  }
}

/** Return false when another process already owns the exact port. */
function isPortAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ host: HOST, port: PORT })
    let settled = false
    const finish = (available: boolean) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(available)
    }
    socket.once("connect", () => finish(false))
    socket.once("error", () => finish(true))
    socket.setTimeout(500, () => finish(false))
  })
}

function appendLog(current: string, chunk: Buffer | string): string {
  const next = current + chunk.toString()
  return next.length > MAX_SERVER_LOG ? next.slice(-MAX_SERVER_LOG) : next
}

function startServer(onLog: (chunk: Buffer | string) => void): ChildProcess {
  const child = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: ROOT,
    env: {
      ...process.env,
      NITRO_HOST: HOST,
      NITRO_PORT: String(PORT),
      // Every caller reads the site as it is without a view-count store, whatever
      // the shell has set.
      KV_REST_API_URL: "",
      KV_REST_API_TOKEN: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
    windowsHide: true,
  })
  child.stdout.on("data", onLog)
  child.stderr.on("data", onLog)
  return child
}

async function waitForServer(child: ChildProcess): Promise<void> {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`server exited before readiness (code ${child.exitCode})`)
    }
    try {
      const response = await fetchWithTimeout(
        `${BASE_URL}/`,
        { headers: { Accept: "text/markdown" } },
        1_000
      )
      await response.body?.cancel()
      return
    } catch {
      await wait(250)
    }
  }
  throw new Error("server did not become ready within 30 seconds")
}

async function stopServer(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) return
  await new Promise<void>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      resolve()
    }
    child.once("close", finish)
    child.once("error", finish)
    child.kill("SIGTERM")
    setTimeout(() => {
      if (!settled) {
        child.kill("SIGKILL")
        setTimeout(finish, 1_000)
      }
    }, 5_000)
  })
}

/**
 * Starts the built server, runs `use` against `BASE_URL` and stops the server
 * whatever happened. Prints the server's own log when `use` fails.
 */
export async function withBuiltServer(use: () => Promise<void>): Promise<void> {
  if (!existsSync(SERVER_ENTRY)) {
    throw new Error(".output/server/index.mjs is missing; run pnpm build first")
  }
  if (!(await isPortAvailable())) {
    throw new Error(`port ${PORT} is already in use`)
  }

  let serverOutput = ""
  const server = startServer((chunk) => {
    serverOutput = appendLog(serverOutput, chunk)
  })
  try {
    await waitForServer(server)
    await use()
  } catch (error) {
    console.error(serverOutput || "[server] no log output")
    throw error
  } finally {
    await stopServer(server)
  }
}
