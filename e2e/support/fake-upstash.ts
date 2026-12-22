// An in-memory stand-in for Upstash Redis, spoken to over its REST protocol, so
// the site and scripts run their real client (@upstash/redis) with only the
// address changed. It answers one command per POST, as the site sends them
// (auto-pipelining off), and refuses any command not listed in COMMANDS, so
// code that needs another one fails here instead of passing on a made-up reply.
import { createServer } from "node:http"
import type { IncomingMessage, ServerResponse } from "node:http"
import type { AddressInfo } from "node:net"

type Reply = string | number | null | Array<Reply>
type Hashes = Map<string, Map<string, string>>

/**
 * How the store answers:
 * - `answer`: normally.
 * - `error`: HTTP 500, without running the command.
 * - `hang`: no reply, without running the command, until `behave` is called
 *   again; the waiting commands are then answered that way.
 * - `drop`: runs the command, then cuts the connection before replying, so the
 *   caller cannot tell whether it was written.
 */
export type Behaviour = "answer" | "error" | "hang" | "drop"

export interface FakeUpstash {
  url: string
  token: string
  /** One hash's fields as numbers; `{}` when the key does not exist. */
  counts: (key: string) => Record<string, number>
  seed: (key: string, fields: Record<string, number>) => void
  /** `times` limits it to that many commands, then back to `answer`. */
  behave: (behaviour: Behaviour, times?: number) => void
  /** `behave`, starting after the next `skip` commands. */
  behaveAfter: (skip: number, behaviour: Behaviour, times?: number) => void
  close: () => Promise<void>
}

class RedisError extends Error {}

function integer(text: string): number {
  if (!/^-?\d+$/.test(text)) {
    throw new RedisError("ERR value is not an integer or out of range")
  }
  return Number(text)
}

const COMMANDS: Partial<
  Record<string, (hashes: Hashes, args: Array<string>) => Reply>
> = {
  HINCRBY(hashes, [key = "", field = "", by = ""]) {
    const hash = hashes.get(key) ?? new Map<string, string>()
    const next = integer(hash.get(field) ?? "0") + integer(by)
    hashes.set(key, hash.set(field, String(next)))
    return next
  },
  HGETALL(hashes, [key = ""]) {
    return [...(hashes.get(key) ?? [])].flat()
  },
  HGET(hashes, [key = "", field = ""]) {
    return hashes.get(key)?.get(field) ?? null
  },
  HSET(hashes, [key = "", field = "", value = ""]) {
    const hash = hashes.get(key) ?? new Map<string, string>()
    const added = hash.has(field) ? 0 : 1
    hashes.set(key, hash.set(field, value))
    return added
  },
  EVAL(hashes, [script = "", keyCount = "", ...rest]) {
    const keys = rest.slice(0, integer(keyCount))
    return runLua(hashes, script, keys, rest.slice(keys.length))
  },
}

function runCommand(hashes: Hashes, command: Array<string>): Reply {
  const [name = "", ...args] = command
  const run = COMMANDS[name.toUpperCase()]
  if (!run) throw new RedisError(`ERR fake Upstash has no command '${name}'`)
  return run(hashes, args)
}

/**
 * Runs a Lua script's own text by rewriting it to JavaScript, so a mistake in
 * the script shows up here. It covers `local`, `if … then … end`, `return`,
 * `redis.call`, `==`, `KEYS[n]`, `ARGV[n]` and `{…}` lists. As in Redis, a nil reply
 * is `false`, and commands before a failing one stay applied.
 */
function runLua(
  hashes: Hashes,
  script: string,
  keys: Array<string>,
  argv: Array<string>
): Reply {
  const body = script
    .replaceAll("{", "[")
    .replaceAll("}", "]")
    .replace(/\blocal\b/g, "const")
    .replace(/\bif\b(.*?)\bthen\b/g, "if ($1) {")
    .replace(/\bend\b/g, "}")
    .replaceAll("==", "===")
  const call = (...command: Array<string | number>) =>
    runCommand(hashes, command.map(String)) ?? false
  // Lua lists start at 1.
  const run = new Function("redis", "KEYS", "ARGV", body)
  return run({ call }, [null, ...keys], [null, ...argv]) as Reply
}

function encode(reply: Reply): Reply {
  if (Array.isArray(reply)) return reply.map(encode)
  return typeof reply === "string"
    ? Buffer.from(reply).toString("base64")
    : reply
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Array<Buffer> = []
  for await (const chunk of request) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString("utf8")
}

export async function startFakeUpstash(): Promise<FakeUpstash> {
  const token = "fake-token"
  const hashes: Hashes = new Map()
  let behaviour: Behaviour = "answer"
  let remaining = Infinity
  let skipped = 0
  let released: Array<() => void> = []

  function nextBehaviour(): Behaviour {
    if (skipped > 0) {
      skipped -= 1
      return "answer"
    }
    const now = behaviour
    remaining -= 1
    if (remaining <= 0) behaviour = "answer"
    return now
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    const send = (
      status: number,
      body: { result: Reply } | { error: string }
    ) =>
      response
        .writeHead(status, { "content-type": "application/json" })
        .end(JSON.stringify(body))

    const body = await readBody(request)
    if (request.headers.authorization !== `Bearer ${token}`) {
      send(401, { error: "WRONGPASS invalid or missing auth token" })
      return
    }
    if (request.method !== "POST" || request.url !== "/") {
      send(404, {
        error: `fake Upstash has no ${request.method} ${request.url}`,
      })
      return
    }

    let now = nextBehaviour()
    while (now === "hang") {
      await new Promise<void>((resolve) => released.push(resolve))
      // The caller gave up while waiting, so its command never runs.
      if (response.destroyed) return
      now = nextBehaviour()
    }
    if (now === "error") {
      send(500, { error: "ERR fake Upstash was told to fail" })
      return
    }

    const command = (JSON.parse(body) as Array<string | number>).map(String)
    try {
      const reply = runCommand(hashes, command)
      if (now === "drop") {
        request.socket.destroy()
        return
      }
      const base64 = request.headers["upstash-encoding"] === "base64"
      send(200, { result: base64 ? encode(reply) : reply })
    } catch (error) {
      send(400, { error: error instanceof Error ? error.message : "ERR" })
    }
  }

  const server = createServer((request, response) => {
    void handle(request, response)
  })
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve())
  )
  const { port } = server.address() as AddressInfo

  function behaveAfter(skip: number, next: Behaviour, times = Infinity): void {
    skipped = skip
    behaviour = next
    remaining = times
    const waiting = released
    released = []
    for (const release of waiting) release()
  }

  return {
    url: `http://127.0.0.1:${port}`,
    token,
    counts: (key) =>
      Object.fromEntries(
        [...(hashes.get(key) ?? [])].map(([field, value]) => [
          field,
          Number(value),
        ])
      ),
    seed: (key, fields) => {
      hashes.set(
        key,
        new Map(
          Object.entries(fields).map(([field, value]) => [field, String(value)])
        )
      )
    },
    behave: (next, times) => behaveAfter(0, next, times),
    behaveAfter,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      }),
  }
}
