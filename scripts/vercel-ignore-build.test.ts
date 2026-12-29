import { execFileSync, spawnSync } from "node:child_process"
import {
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, posix, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import ts from "typescript"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { decide, isSkippable } from "./vercel-ignore-build.mjs"

const ROOT = resolve(import.meta.dirname, "..")
const SCRIPT = join(ROOT, "scripts/vercel-ignore-build.mjs")

describe("isSkippable", () => {
  it.each([
    "docs/adr/0001-korean-design-md-only.md",
    "docs/한글 이름.md",
    ".claude/rules/catalog.md",
    ".claude/skills/design-md/SKILL.md",
    ".claude/skills/use-design-md-helper/SKILL.md",
    ".github/workflows/ci.yml",
    "e2e/tests/home/specs/list-sort.spec.ts",
    "scripts/gates.ts",
    "src/lib/seo.test.ts",
    "src/routes/-privacy-tracked-events.test.ts",
    "README.md",
    "LICENSE",
  ])("%s 만 바뀌면 건너뛴다", (path) => {
    expect(isSkippable(path)).toBe(true)
  })

  it.each([
    "src/styles.css",
    "src/lib/seo.ts",
    "src/lib/test.ts",
    "src/lib/latest.tsx",
    "services/toss.md",
    "services/toss.tokens.json",
    "public/preview/toss/preview.html",
    "public/preview/toss/README.md",
    "public/logos/toss.webp",
    "package.json",
    "pnpm-lock.yaml",
    "vite.config.ts",
    "tsconfig.json",
    "vercel.json",
    ".npmrc",
    ".nvmrc",
    ".gitattributes",
    ".gitignore",
    ".claude/skills/use-design-md/SKILL.md",
    "scripts/build-og.ts",
    "scripts/build-logo-copies.ts",
    "scripts/install-git-hooks.mjs",
    "scripts/vercel-ignore-build.mjs",
    "new-folder/readme.md",
    "docs-site/index.html",
    "unknown-root-file",
  ])("%s 가 바뀌면 빌드한다", (path) => {
    expect(isSkippable(path)).toBe(false)
  })
})

const NOT_IN_HISTORY =
  "앞선 배포가 받아 온 이력에 없다(rebase 했거나 커밋이 많다)"

const PREVIEW = "c\n\nVercel-Preview: 화면 확인"
const NO_PREVIEW_MARK =
  "마지막 커밋의 메시지에 `Vercel-Preview: <이유>` 줄이 없다(미리보기는 이 줄이 있을 때만 만든다)"

describe("decide", () => {
  let dir: string
  let origin: string
  let repoUrl: string

  const git = (cwd: string, ...args: Array<string>) =>
    execFileSync(
      "git",
      [
        ...["-c", "user.name=t", "-c", "user.email=t@example.com"],
        ...["-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null"],
        ...args,
      ],
      { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
    ).trim()

  const commit = (files: Record<string, string>, message = "c") => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(origin, path)), { recursive: true })
      writeFileSync(join(origin, path), text)
    }
    git(origin, "add", "-A")
    git(origin, "commit", "-q", "--allow-empty", "-m", message)
    return git(origin, "rev-parse", "HEAD")
  }

  const shallowClone = (branch = "main", depth = 2) => {
    const clone = join(dir, "clone")
    git(dir, "clone", "-q", `--depth=${depth}`, "-b", branch, repoUrl, clone)
    return clone
  }

  const run = (
    cwd: string,
    previous: string | undefined,
    vercelEnv = "production"
  ) =>
    decide({
      env: { VERCEL_GIT_PREVIOUS_SHA: previous, VERCEL_ENV: vercelEnv },
      cwd,
      repoUrl,
    })

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "vercel-ignore-"))
    origin = join(dir, "origin")
    mkdirSync(origin)
    git(origin, "init", "-q", "-b", "main")
    repoUrl = pathToFileURL(origin).href
    // 부모가 없는 커밋은 다른 갈래를 보기 전에 빌드로 끝난다.
    commit({ "README.md": "1" })
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))

  it("사이트와 무관한 파일만 바뀌면 건너뛴다", () => {
    const base = commit({ "src/a.ts": "1" })
    commit({ "docs/한글 이름.md": "1" })
    expect(run(origin, base).build).toBe(false)
  })

  it("앞 커밋이 사이트를 바꾸고 마지막 커밋이 문서만 바꾸면 빌드한다", () => {
    const base = commit({ "src/a.ts": "1" })
    commit({ "src/a.ts": "2" })
    commit({ "docs/a.md": "1" })
    expect(run(origin, base).build).toBe(true)
  })

  it("합치기 커밋으로 들어온 사이트 변경을 본다", () => {
    const base = commit({ "src/a.ts": "1" })
    git(origin, "switch", "-q", "-c", "side")
    commit({ "services/toss.md": "1" })
    git(origin, "switch", "-q", "main")
    commit({ "docs/a.md": "1" })
    git(origin, "merge", "-q", "--no-ff", "-m", "m", "side")
    expect(run(origin, base).build).toBe(true)
  })

  it("문서만 바뀐 main 을 합치면 건너뛴다", () => {
    commit({ "src/a.ts": "1" })
    git(origin, "switch", "-q", "-c", "work")
    const base = commit({ "src/a.ts": "2" })
    git(origin, "switch", "-q", "main")
    commit({ "docs/a.md": "1" })
    git(origin, "switch", "-q", "work")
    git(origin, "merge", "-q", "--no-ff", "-m", "m", "main")
    expect(run(origin, base).build).toBe(false)
  })

  it("합치기가 배포된 사이트 변경을 버리면 빌드한다", () => {
    commit({ "src/a.ts": "1" })
    git(origin, "switch", "-q", "-c", "work")
    commit({ "docs/a.md": "1" })
    git(origin, "switch", "-q", "main")
    const base = commit({ "src/a.ts": "2" })
    git(origin, "switch", "-q", "work")
    git(origin, "merge", "-q", "-s", "ours", "-m", "m", "main")
    commit({ "docs/a.md": "2" })
    expect(run(origin, base).build).toBe(true)
  })

  it("합치기가 빌드되는 중일 수 있는 사이트 변경을 버려도 빌드한다", () => {
    const base = commit({ "src/a.ts": "1" })
    git(origin, "switch", "-q", "-c", "work")
    commit({ "docs/a.md": "1" })
    git(origin, "switch", "-q", "main")
    commit({ "src/a.ts": "2" })
    git(origin, "switch", "-q", "work")
    git(origin, "merge", "-q", "-s", "ours", "-m", "m", "main")
    commit({ "docs/a.md": "2" })
    expect(run(origin, base).build).toBe(true)
  })

  it("rebase 로 앞선 배포가 이력에서 사라졌으면 빌드한다", () => {
    commit({ "src/a.ts": "1" })
    git(origin, "switch", "-q", "-c", "work")
    const old = commit({ "docs/a.md": "1" })
    git(origin, "reset", "-q", "--hard", "main")
    commit({ "docs/a.md": "2" })
    expect(run(origin, old)).toEqual({ build: true, reason: NOT_IN_HISTORY })
  })

  it("사이트 파일을 무관한 폴더로 옮기면 빌드한다", () => {
    const base = commit({ "src/a.ts": "같은 내용\n".repeat(20) })
    mkdirSync(join(origin, "docs"))
    git(origin, "mv", "src/a.ts", "docs/a.md")
    commit({})
    expect(run(origin, base).build).toBe(true)
  })

  it("사이트 파일을 지우면 빌드한다", () => {
    const base = commit({ "src/a.ts": "1", "docs/a.md": "1" })
    git(origin, "rm", "-q", "src/a.ts")
    commit({})
    expect(run(origin, base).build).toBe(true)
  })

  it("얕은 복제의 이력 안에 있는 앞선 배포와 비교한다", () => {
    const base = commit({ "src/a.ts": "1" })
    commit({ "docs/a.md": "1" })
    commit({ "docs/a.md": "2" })
    expect(run(shallowClone("main", 3), base).build).toBe(false)
  })

  it("얕은 복제에 앞선 배포가 없으면 빌드한다", () => {
    const base = commit({ "src/a.ts": "1" })
    commit({ "docs/a.md": "1" })
    commit({ "docs/a.md": "2" })
    expect(run(shallowClone("main", 2), base)).toEqual({
      build: true,
      reason: NOT_IN_HISTORY,
    })
  })

  it("main 을 받지 못하면 빌드한다", () => {
    commit({ "docs/a.md": "1" }, PREVIEW)
    const result = decide({
      env: { VERCEL_GIT_PREVIOUS_SHA: "", VERCEL_ENV: "preview" },
      cwd: origin,
      repoUrl: pathToFileURL(join(dir, "missing")).href,
    })
    expect(result.build).toBe(true)
    expect(result.reason).toMatch(/판정하지 못했다: Command failed: git fetch/)
  })

  it("이미 배포한 커밋을 다시 배포하면 빌드한다", () => {
    const head = commit({ "docs/a.md": "1" })
    expect(run(origin, head)).toEqual({
      build: true,
      reason: "이미 배포한 커밋을 다시 배포한다",
    })
  })

  it("건너뛴 커밋 뒤에 올린 빈 커밋은 빌드한다", () => {
    const base = commit({ "src/a.ts": "1" })
    commit({ "docs/a.md": "1" })
    expect(run(origin, base).build).toBe(false)
    commit({})
    expect(run(origin, base)).toEqual({
      build: true,
      reason: "마지막 커밋이 빈 커밋이다",
    })
    commit({ "docs/a.md": "2" })
    expect(run(origin, base).build).toBe(false)
  })

  it("얕은 복제에 부모 커밋이 없으면 빌드한다", () => {
    const base = commit({ "src/a.ts": "1" })
    commit({ "docs/a.md": "1" })
    const result = run(shallowClone("main", 1), base)
    expect(result.build).toBe(true)
    expect(result.reason).toContain("HEAD^1")
  })

  it("배포 뒤에 사이트 변경을 되돌리고 문서를 고친 커밋은 빌드한다", () => {
    const base = commit({ "src/a.ts": "1" })
    commit({ "src/a.ts": "2" })
    commit({ "src/a.ts": "1", "docs/a.md": "1" })
    expect(run(origin, base).build).toBe(true)
  })

  it("되돌린 커밋 뒤에 문서 커밋을 함께 올려도 빌드한다", () => {
    const base = commit({ "src/a.ts": "1" })
    commit({ "src/a.ts": "2" })
    commit({ "src/a.ts": "1" })
    commit({ "docs/a.md": "1" })
    expect(run(origin, base).build).toBe(true)
  })

  it("문서만 고쳤다가 되돌리면 건너뛴다", () => {
    const base = commit({ "docs/a.md": "1" })
    commit({ "docs/a.md": "2" })
    commit({ "docs/a.md": "1" })
    expect(run(origin, base).build).toBe(false)
  })

  it.each(["--output=x", "abc", "main"])(
    "기준 값이 커밋 SHA 가 아니면(%s) 빌드한다",
    (previous) => {
      commit({ "docs/a.md": "1" })
      expect(run(origin, previous)).toEqual({
        build: true,
        reason: "앞선 배포의 커밋 값을 읽지 못했다",
      })
    }
  )

  it("git 저장소가 아니면 빌드한다", () => {
    const plain = join(dir, "plain")
    mkdirSync(plain)
    expect(run(plain, "a".repeat(40)).build).toBe(true)
  })

  describe("앞선 배포가 없을 때", () => {
    it.each([undefined, ""])("운영 배포는 빌드한다(%s)", (previous) => {
      commit({ "docs/a.md": "1" })
      expect(run(origin, previous)).toEqual({
        build: true,
        reason: "비교할 앞선 배포가 없다",
      })
    })

    it("미리보기는 main 과 비교해 문서만 다르면 건너뛴다", () => {
      commit({ "src/a.ts": "1" })
      git(origin, "switch", "-q", "-c", "work")
      commit({ "docs/a.md": "1" }, PREVIEW)
      const result = run(shallowClone("work"), "", "preview")
      expect(result.build).toBe(false)
      expect(result.reason).toContain("모두 사이트와 무관하다")
    })

    it("미리보기의 마지막 커밋이 사이트 변경을 되돌리면 빌드한다", () => {
      commit({ "src/a.ts": "1" })
      git(origin, "switch", "-q", "-c", "work")
      commit({ "src/a.ts": "2" })
      commit({ "src/a.ts": "1", "docs/a.md": "1" }, PREVIEW)
      expect(run(shallowClone("work"), "", "preview").build).toBe(true)
    })

    it("미리보기는 main 과 사이트 파일이 다르면 빌드한다", () => {
      commit({ "src/a.ts": "1" })
      git(origin, "switch", "-q", "-c", "work")
      commit({ "src/a.ts": "2" })
      commit({ "docs/a.md": "1" }, PREVIEW)
      expect(run(shallowClone("work"), "", "preview").build).toBe(true)
    })
  })

  describe("미리보기 표시", () => {
    it.each([
      ["표시 없음", "c"],
      ["dependabot", "build(deps): bump a from 1 to 2\n\nBumps a.\n\n---\n..."],
      [
        "본문이 표시를 설명함",
        "c\n\n본문에서 Vercel-Preview: 화면 을 설명한다",
      ],
      ["앞을 띄움", "c\n\n  Vercel-Preview: 화면"],
      ["이유 없음", "c\n\nVercel-Preview:\nSigned-off-by: a <a@b>"],
      ["이름이 이어짐", "c\n\nVercel-Preview-Off: 화면"],
      ["소문자", "c\n\nvercel-preview: 화면"],
    ])("없으면 사이트 파일이 바뀌어도 건너뛴다(%s)", (_, message) => {
      const base = commit({ "src/a.ts": "1" })
      commit({ "src/a.ts": "2" }, message)
      expect(run(origin, base, "preview")).toEqual({
        build: false,
        reason: NO_PREVIEW_MARK,
      })
    })

    it.each([
      ["끝줄", PREVIEW],
      ["다른 줄 앞", "c\n\nVercel-Preview: 화면\n\nSigned-off-by: a <a@b>"],
      ["긴 메시지의 끝", `c\n\n${"가".repeat(3000)}\n\nVercel-Preview: 화면`],
    ])("있고 사이트 파일이 바뀌면 빌드한다(%s)", (_, message) => {
      const base = commit({ "src/a.ts": "1" })
      commit({ "src/a.ts": "2" }, message)
      expect(run(origin, base, "preview").build).toBe(true)
    })

    it("앞 커밋에만 있으면 건너뛴다", () => {
      const base = commit({ "src/a.ts": "1" })
      commit({ "src/a.ts": "2" }, PREVIEW)
      commit({ "src/a.ts": "3" })
      expect(run(origin, base, "preview").build).toBe(false)
    })

    it("표시 없이 올린 사이트 변경을 뒤의 문서 커밋이나 빈 커밋으로 빌드한다", () => {
      const base = commit({ "src/a.ts": "1" })
      commit({ "src/a.ts": "2" })
      commit({ "docs/a.md": "1" }, PREVIEW)
      expect(run(origin, base, "preview").build).toBe(true)
      commit({}, PREVIEW)
      expect(run(origin, base, "preview").build).toBe(true)
    })

    it("빈 커밋도 표시가 없으면 건너뛴다", () => {
      const base = commit({ "src/a.ts": "1" })
      commit({})
      expect(run(origin, base, "preview").build).toBe(false)
    })

    it.each(["production", undefined])(
      "미리보기가 아니면(%s) 표시가 없어도 빌드한다",
      (vercelEnv) => {
        const base = commit({ "src/a.ts": "1" })
        commit({ "src/a.ts": "2" })
        const env = { VERCEL_GIT_PREVIOUS_SHA: base, VERCEL_ENV: vercelEnv }
        expect(decide({ env, cwd: origin, repoUrl }).build).toBe(true)
      }
    )

    it("메시지를 읽지 못하면 빌드한다", () => {
      const plain = join(dir, "plain")
      mkdirSync(plain)
      expect(run(plain, "", "preview").build).toBe(true)
    })
  })

  it("명령으로 부르면 건너뜀은 0, 빌드는 1 로 끝난다", () => {
    const base = commit({ "src/a.ts": "1" })
    const head = commit({ "docs/a.md": "1" })
    const status = (previous: string) =>
      spawnSync(process.execPath, [SCRIPT], {
        cwd: origin,
        env: {
          ...process.env,
          VERCEL_ENV: "production",
          VERCEL_GIT_PREVIOUS_SHA: previous,
        },
      }).status
    expect(status(base)).toBe(0)
    expect(status(head)).toBe(1)
  })
})

describe("건너뛰는 목록과 실제 빌드", () => {
  it("vercel.json 이 이 판정을 부른다", () => {
    const config = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8"))
    expect(config.ignoreCommand).toBe("node scripts/vercel-ignore-build.mjs")
  })

  it("Tailwind 는 src 의 테스트 아닌 파일만 훑는다", () => {
    const css = readFileSync(join(ROOT, "src/styles.css"), "utf8")
    expect(css).toMatch(/^@import "tailwindcss" source\("\."\);$/m)
    expect(css).toMatch(/^@source not "\.\/\*\*\/\*\.test\.\{ts,tsx\}";$/m)
    expect(css.match(/^@source /gm)).toHaveLength(1)
  })

  // 파일을 직접 읽는 코드(readFileSync 등), CSS 의 @import 와 url(), 큰따옴표 문자열로 바로 적지
  // 않았거나 @/ 로 시작하는 glob 패턴은 보지 못한다.
  it("빌드가 import 나 import.meta.glob 으로 불러오는 파일은 건너뛰는 목록에 없다", () => {
    const sources = readdirSync(join(ROOT, "src"), {
      recursive: true,
      encoding: "utf8",
    })
      .map((path) => posix.join("src", path.replaceAll("\\", "/")))
      .filter((path) => /\.tsx?$/.test(path) && !isSkippable(path))
    const entries = [
      ...sources,
      "vite.config.ts",
      "scripts/build-og.ts",
      "scripts/build-logo-copies.ts",
    ]
    const imported = entries.flatMap((file) => {
      const text = readFileSync(join(ROOT, file), "utf8")
      const imports = ts
        .preProcessFile(text)
        .importedFiles.flatMap(({ fileName }) => {
          const target = resolveImport(file, fileName)
          return target ? [target] : []
        })
      return [...imports, ...globbedFiles(file, text)].map((target) => ({
        file,
        target,
      }))
    })
    expect(imported.map(({ target }) => target)).toContain(
      ".claude/skills/use-design-md/SKILL.md"
    )
    expect(imported.map(({ target }) => target)).toContain("services/toss.md")
    expect(imported.filter(({ target }) => isSkippable(target))).toEqual([])
  })
})

function globbedFiles(from: string, text: string): Array<string> {
  const calls = text.matchAll(
    /import\.meta\.glob(?:<[^(]*>)?\(\s*(\[[^\]]*\]|"[^"]*")/g
  )
  return [...calls].flatMap(([, patterns = ""]) =>
    [...patterns.matchAll(/"([^"!][^"]*)"/g)].flatMap(([, pattern = ""]) => {
      const path = pattern.startsWith("/")
        ? pattern.slice(1)
        : posix.join(posix.dirname(from), pattern)
      return globSync(path, { cwd: ROOT }).map((f) => f.replaceAll("\\", "/"))
    })
  )
}

function resolveImport(from: string, specifier: string): string | null {
  const name = specifier.replace(/\?.*$/, "")
  let path: string
  if (name.startsWith("@/")) path = posix.join("src", name.slice(2))
  else if (name.startsWith("/")) path = name.slice(1)
  else if (name.startsWith(".")) path = posix.join(posix.dirname(from), name)
  else return null
  return (
    [path, `${path}.ts`, `${path}.tsx`, `${path}/index.ts`].find(
      (candidate) =>
        /\.\w+$/.test(candidate) && existsSync(join(ROOT, candidate))
    ) ?? path
  )
}
