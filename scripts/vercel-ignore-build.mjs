// Vercel 이 빌드하기 전에 부르는 판정(vercel.json 의 ignoreCommand).
// 종료 코드 0 은 이 배포를 건너뛰고, 1 은 빌드한다. 확인하지 못하거나 오류가 나면 빌드한다.
// 의존성을 설치하기 전에 돌므로 Node 기본 모듈만 쓴다.

import { execFileSync } from "node:child_process"
import { realpathSync } from "node:fs"
import { fileURLToPath } from "node:url"

const REPO_URL = "https://github.com/CaesiumY/ko-design-md.git"
const FETCH_TIMEOUT_MS = 20_000
const PREVIEW_MARK = /^Vercel-Preview:[ \t]*\S/m

// 건너뛰어도 되는 경로만 적는다. 목록에 없는 경로는 모두 빌드한다(표시 없는 미리보기는 경로를 보지 않는다).
// src/styles.css 가 Tailwind 의 범위를 좁혀 두어야 이 목록이 맞는다(이유는 그 파일의 @source 주석).
const SKIPPABLE_FOLDERS = [
  ".agents/",
  ".claude-plugin/",
  ".claude/",
  ".githooks/",
  ".github/",
  "docs/",
  "e2e/",
  "evals/",
  "scripts/",
]
const SKIPPABLE_ROOT_FILES = new Set([
  ".cta.json",
  ".prettierignore",
  ".prettierrc",
  "LICENSE",
  "LICENSE-CONTENT",
  "NOTICE",
  "components.json",
  "eslint.config.js",
  "playwright.config.ts",
])
// 위 폴더 안에 있지만 설치나 빌드가 쓰는 것, 그리고 이 판정 자신.
const BUILD_INPUTS = [
  ".claude/skills/use-design-md/",
  "scripts/build-logo-copies.ts",
  "scripts/build-og.ts",
  "scripts/install-git-hooks.mjs",
  "scripts/vercel-ignore-build.mjs",
]

/**
 * 이 경로만 바뀌었다면 사이트 산출물이 그대로인가.
 * @param {string} path 저장소 기준 경로(`/` 구분)
 * @returns {boolean}
 */
export function isSkippable(path) {
  if (BUILD_INPUTS.some((input) => path.startsWith(input))) return false
  if (SKIPPABLE_FOLDERS.some((folder) => path.startsWith(folder))) return true
  if (/^src\/.+\.test\.tsx?$/.test(path)) return true
  return SKIPPABLE_ROOT_FILES.has(path) || /^[^/]+\.md$/.test(path)
}

/**
 * @param {{
 *   env: Record<string, string | undefined>,
 *   cwd?: string,
 *   repoUrl?: string,
 * }} options
 * @returns {{ build: boolean, reason: string }}
 */
export function decide({ env, cwd = process.cwd(), repoUrl = REPO_URL }) {
  /** @param {Array<string>} args */
  const git = (...args) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      maxBuffer: 64 << 20,
      stdio: ["ignore", "pipe", "pipe"],
      timeout: FETCH_TIMEOUT_MS,
    })
  /** @param {Array<string>} args */
  const paths = (...args) =>
    git(...args, "-z", "--no-renames", "--name-only")
      .split("\0")
      .filter(Boolean)

  try {
    const head = git("rev-parse", "--verify", "HEAD^{commit}").trim()
    // 마지막 커밋만 본다. 표시한 커밋 뒤에 올리는 수정까지 빌드하지 않으려는 것이다.
    if (
      env.VERCEL_ENV === "preview" &&
      !PREVIEW_MARK.test(git("log", "-1", "--format=%B", "HEAD"))
    ) {
      return {
        build: false,
        reason:
          "마지막 커밋의 메시지에 `Vercel-Preview: <이유>` 줄이 없다(미리보기는 이 줄이 있을 때만 만든다)",
      }
    }
    const lastCommit = paths("diff-tree", "-r", "HEAD^1", "HEAD")
    if (lastCommit.length === 0) {
      // 빈 커밋은 일부러 다시 배포하려고 올리는 일이 많다.
      return { build: true, reason: "마지막 커밋이 빈 커밋이다" }
    }

    // 이 브랜치에서 마지막으로 성공한 배포. 건너뛴 배포는 이 값을 옮기지 않는다.
    const previous = env.VERCEL_GIT_PREVIOUS_SHA ?? ""

    let base = previous
    let touched = lastCommit
    if (previous === "") {
      if (env.VERCEL_ENV !== "preview") {
        return { build: true, reason: "비교할 앞선 배포가 없다" }
      }
      git("fetch", "--quiet", "--no-tags", "--depth=1", repoUrl, "main")
      // 브랜치의 첫 배포가 빌드되는 중에, 그 사이트 변경을 되돌린 커밋과 무관한 커밋을 한 번에 올리면
      // 되돌린 것을 보지 못한다. 미리보기에만 생기고, 다음 배포가 바로잡는다.
      base = "FETCH_HEAD"
    } else if (!/^[0-9a-f]{40}$/.test(previous)) {
      return { build: true, reason: "앞선 배포의 커밋 값을 읽지 못했다" }
    } else if (previous === head) {
      // 환경 변수를 바꾼 뒤의 재배포처럼, 커밋은 같아도 결과가 달라질 수 있다.
      return { build: true, reason: "이미 배포한 커밋을 다시 배포한다" }
    } else if (!isAncestor(git, previous)) {
      return {
        build: true,
        reason: "앞선 배포가 받아 온 이력에 없다(rebase 했거나 커밋이 많다)",
      }
    } else {
      // 두 시점의 파일만 비교하면 바꿨다가 되돌린 사이트 변경이 보이지 않는다. 되돌리기 전의 배포가
      // 아직 빌드되는 중이면 그 내용이 남으므로, 사이의 커밋이 건드린 파일을 모두 본다. 빌드되는 중인
      // 커밋을 amend 나 rebase 로 지우고 강제로 올리면 이력에 없어 보지 못한다.
      touched = paths("log", "--format=", "--no-merges", `${previous}..HEAD`)
    }

    // 합치며 버린 배포된 변경은 그 뒤의 어느 커밋에도 나오지 않고 두 시점의 차이에만 나온다.
    const files = [
      ...new Set([...touched, ...paths("diff-tree", "-r", base, "HEAD")]),
    ]
    const site = files.filter((path) => !isSkippable(path))
    const range = `${previous.slice(0, 8) || "main"} 뒤로 ${head.slice(0, 8)} 까지`
    if (site.length > 0) {
      return {
        build: true,
        reason: `${range} 사이트에 쓰이는 파일 ${site.length}개가 바뀌었다(${site[0]} 등)`,
      }
    }
    return {
      build: false,
      reason: `${range} 바뀐 파일 ${files.length}개가 모두 사이트와 무관하다`,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { build: true, reason: `판정하지 못했다: ${message}` }
  }
}

/**
 * @param {(...args: Array<string>) => string} git
 * @param {string} sha
 */
function isAncestor(git, sha) {
  try {
    git("merge-base", "--is-ancestor", sha, "HEAD")
    return true
  } catch {
    return false
  }
}

const entry = process.argv[1]
if (
  entry &&
  realpathSync.native(entry) ===
    realpathSync.native(fileURLToPath(import.meta.url))
) {
  const { build, reason } = decide({ env: process.env })
  console.log(`[vercel-ignore-build] ${build ? "빌드" : "건너뜀"}: ${reason}`)
  process.exitCode = build ? 1 : 0
}
