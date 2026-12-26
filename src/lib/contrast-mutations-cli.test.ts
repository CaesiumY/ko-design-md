import { spawn, spawnSync } from "node:child_process"
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { CONTRAST_MUTATIONS } from "../../scripts/audit-contrast-mutations"
import { defined } from "./defined"

// The command needs a browser for the self-check, which `pnpm test` does not
// have; these pin what shows without one: refused arguments, the copy made and
// removed, and a whole run with a stand-in for the self-check.

const ROOT = process.cwd()
const CLI_TIMEOUT = 60_000

function run(args: Array<string>): { status: number | null; out: string } {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/check-contrast-mutations.ts", ...args],
    { cwd: ROOT, encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

describe("contrast mutations CLI", () => {
  it("refuses an unknown argument", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--self-check"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("Unknown argument")
  })

  it("refuses --only with no id", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--only", "--only"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("requires a mutation id")
  })

  it("refuses an empty --only id", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--only", ""])
    expect(r.status).toBe(2)
    expect(r.out).toContain("requires a mutation id")
  })

  it(
    "refuses --restore, with nothing to put back",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(["--restore"])
      expect(r.status).toBe(2)
      expect(r.out).toContain("Unknown argument: --restore")
    }
  )

  it(
    "names the known ids for one it does not have",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(["--only", "no-such-mutation"])
      expect(r.status).toBe(2)
      expect(r.out).toContain("no mutation named no-such-mutation")
      expect(r.out).toContain("shadow-paints-nothing")
    }
  )
})

describe("contrast mutations CLI, in its temporary folder", () => {
  let temp: string
  beforeEach(() => {
    temp = mkdtempSync(join(tmpdir(), "contrast-mutations-cli-"))
  })
  afterEach(() => rmSync(temp, { recursive: true, force: true }))

  const start = (args: Array<string> = [], env: NodeJS.ProcessEnv = {}) =>
    spawn(
      process.execPath,
      ["--import", "tsx", "scripts/check-contrast-mutations.ts", ...args],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          TMPDIR: temp,
          TEMP: temp,
          TMP: temp,
          // A folder with no browser, so the self-check fails where one exists.
          PLAYWRIGHT_BROWSERS_PATH: temp,
          ...env,
        },
        stdio: ["ignore", "ignore", "pipe"],
      }
    )
  const copies = () =>
    readdirSync(temp).filter((name) => name.startsWith("ko-design-md-copy-"))

  // `onReady` runs once the copy is made.
  const finish = (child: ReturnType<typeof start>, onReady: () => void) =>
    new Promise<{ status: number | null; err: string }>((done) => {
      let err = ""
      let ready = false
      child.stderr.setEncoding("utf8").on("data", (text: string) => {
        err += text
        if (ready || !err.includes("Self-check, unmutated")) return
        ready = true
        onReady()
      })
      child.on("close", (status) => done({ status, err }))
    })

  it(
    "works in a copy, removes it at the end, and removes one a killed run left",
    { timeout: CLI_TIMEOUT },
    async () => {
      const dead = spawnSync(process.execPath, ["-e", ""]).pid
      const left = `ko-design-md-copy-${dead}-abcdef`
      mkdirSync(join(temp, left))
      let during: Array<string> = []
      const { status, err } = await finish(start(), () => {
        during = copies()
      })
      expect(during).toHaveLength(1)
      expect(during).not.toContain(left)
      expect(status).toBe(2)
      expect(err).toContain("fails before any mutation")
      expect(copies()).toEqual([])
    }
  )

  it(
    "breaks the copy and runs the self-check there, while the tree stays whole",
    { timeout: CLI_TIMEOUT },
    async () => {
      const m = defined(CONTRAST_MUTATIONS[0], "a mutation")
      const treeFile = () => readFileSync(join(ROOT, m.file), "utf8")
      const before = treeFile()
      // Stands in for the self-check: judges the tree it runs in by the text
      // the mutation takes out, and prints nothing once the real tree lost it.
      const stub = join(temp, "stub.mjs")
      writeFileSync(
        stub,
        `import { readFileSync } from "node:fs"
         if (process.argv[1]?.endsWith("audit-contrast.ts")) {
           const holds = (root) =>
             readFileSync(root + "/" + ${JSON.stringify(m.file)}, "utf8")
               .includes(${JSON.stringify(m.from)})
           const ok = holds(process.cwd())
           if (holds(${JSON.stringify(ROOT)}))
             for (const id of ${JSON.stringify(m.expect)})
               console.log((ok ? "ok  " : "FAIL") + " [default] " + id + ": x")
           process.exit(ok ? 0 : 1)
         }`
      )
      const { status, err } = await finish(
        start(["--only", m.id], {
          NODE_OPTIONS: `--import=${pathToFileURL(stub).href}`,
        }),
        () => {}
      )
      expect(err).toContain(`${m.id}: caught`)
      expect(treeFile()).toBe(before)
      expect(status).toBe(0)
      expect(copies()).toEqual([])
    }
  )

  // Windows ends a process on a signal without asking it.
  it.skipIf(process.platform === "win32")(
    "removes the copy when a signal stops it",
    { timeout: CLI_TIMEOUT },
    async () => {
      const child = start()
      const { status } = await finish(child, () => child.kill("SIGTERM"))
      expect(status).toBe(130)
      expect(copies()).toEqual([])
    }
  )
})
