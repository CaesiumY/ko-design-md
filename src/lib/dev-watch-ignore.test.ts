import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, relative } from "node:path"
import { createServer } from "vite"
import { afterEach, describe, expect, it, vi } from "vitest"
import viteConfig from "../../vite.config"
import { agentFolderIgnores } from "./dev-watch-ignore"
import type { ViteDevServer } from "vite"

const cleanups: Array<() => void | Promise<void>> = []

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

// A real watcher, because Vite's chokidar rewrites patterns before matching them:
// matching the strings with a glob library would pass a pattern that fails there.
async function watch(root: string) {
  const server: ViteDevServer = await createServer({
    root,
    configFile: false,
    logLevel: "silent",
    server: {
      middlewareMode: true,
      ws: false,
      watch: { ignored: agentFolderIgnores(root) },
    },
  })
  cleanups.push(() => server.close())
  const seen: Array<string> = []
  server.watcher.on("all", (_event, file) => {
    seen.push(relative(root, file).replaceAll("\\", "/"))
  })
  return seen
}

function write(root: string, file: string) {
  const path = join(root, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${Math.random()}`)
}

function tempDir(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "dev-watch-ignore-")))
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const SOURCE = "src/icons.tsx"
const IN_WORKTREE = ".claude/worktrees/other/src/icons.tsx"
// As deep as the ignored files and next to them, so its report shows the watcher
// has reached that depth.
const NEIGHBOUR = ".claude/skills/some/skill/notes.md"
const IN_CACHE = ".claude/cache/design-md/acme/preview.html"

describe("agentFolderIgnores", () => {
  it.each([
    ["the main checkout", "repo"],
    ["a worktree", "repo/.claude/worktrees/task"],
    ["a path with glob characters", "a (b) [c] {d,e} +(f) !(g)/repo"],
  ])(
    "from %s, reports source edits and not agent folders",
    async (_name, folder) => {
      const root = join(tempDir(), folder)
      const files = [IN_WORKTREE, IN_CACHE, NEIGHBOUR, SOURCE]
      for (const file of files) write(root, file)
      const seen = await watch(root)
      const editUntilReported = () =>
        vi.waitFor(
          () => {
            for (const file of files) write(root, file)
            expect(seen).toEqual(expect.arrayContaining([SOURCE, NEIGHBOUR]))
          },
          { timeout: 10_000, interval: 200 }
        )

      // Twice: the first round may start before the watcher has scanned the tree.
      await editUntilReported()
      seen.length = 0
      await editUntilReported()
      expect(seen).not.toContain(IN_WORKTREE)
      expect(seen).not.toContain(IN_CACHE)
    },
    30_000
  )

  it("writes a Windows root with forward slashes", () => {
    expect(agentFolderIgnores("D:\\code (work)\\repo")).toEqual([
      "D:/code [(]work[)]/repo/.claude/worktrees/**",
      "D:/code [(]work[)]/repo/.claude/cache/**",
    ])
  })
})

describe("vite.config.ts", () => {
  it("ignores the agent folders of the checkout it runs in", () => {
    expect(viteConfig.server?.watch?.ignored).toEqual(
      agentFolderIgnores(process.cwd())
    )
  })
})
