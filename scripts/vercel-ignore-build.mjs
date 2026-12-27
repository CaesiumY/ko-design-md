// Vercel 이 빌드하기 전에 부르는 판정(vercel.json 의 ignoreCommand).
// 종료 코드 0 은 이 배포를 건너뛰고, 1 은 빌드한다. 확인하지 못하거나 오류가 나면 빌드한다.
// 의존성을 설치하기 전에 돌므로 Node 기본 모듈만 쓴다.

import { execFileSync } from "node:child_process"
import { realpathSync } from "node:fs"
import { fileURLToPath } from "node:url"

const REPO_URL = "https://github.com/CaesiumY/ko-design-md.git"
const FETCH_TIMEOUT_MS = 20_000

// 건너뛰어도 되는 경로만 적는다. 목록에 없는 경로는 모두 빌드한다.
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
  /** @param {string} ref */
  const fetchCommit = (ref) => {
    git("fetch", "--quiet", "--no-tags", "--depth=1", repoUrl, ref)
    return git("rev-parse", "--verify", "FETCH_HEAD^{commit}").trim()
  }

  try {
    const head = git("rev-parse", "--verify", "HEAD^{commit}").trim()
    // 빈 커밋은 일부러 다시 배포하려고 올리는 일이 많다. 앞에 건너뛴 커밋이 있으면 앞선 배포와는
    // 파일이 다르므로 부모와 비교한다.
    /** @param {string} rev */
    const treeOf = (rev) => git("rev-parse", "--verify", `${rev}^{tree}`)
    if (treeOf("HEAD") === treeOf("HEAD^1")) {
      return { build: true, reason: "마지막 커밋이 빈 커밋이다" }
    }

    // 이 브랜치에서 마지막으로 성공한 배포. 건너뛴 배포는 이 값을 옮기지 않으므로 그 사이의
    // 커밋이 모두 비교에 든다. 다만 앞 배포가 빌드되는 중이면 아직 그 앞의 배포를 가리킨다. 그 사이에
    // 사이트 변경을 되돌리며 무관한 파일을 함께 고친 커밋은 건너뛰어, 되돌리기 전 내용이 남는다.
    const previous = env.VERCEL_GIT_PREVIOUS_SHA ?? ""

    let base
    if (previous === "") {
      if (env.VERCEL_ENV !== "preview") {
        return { build: true, reason: "비교할 앞선 배포가 없다" }
      }
      base = fetchCommit("refs/heads/main")
    } else if (!/^[0-9a-f]{40}$/.test(previous)) {
      return { build: true, reason: "앞선 배포의 커밋 값을 읽지 못했다" }
    } else if (previous === head) {
      // 환경 변수를 바꾼 뒤의 재배포처럼, 커밋은 같아도 결과가 달라질 수 있다.
      return { build: true, reason: "이미 배포한 커밋을 다시 배포한다" }
    } else {
      base = hasCommit(git, previous) ? previous : fetchCommit(previous)
    }

    // 이력이 아니라 두 커밋의 파일을 바로 비교하므로 얕은 복제, 합치기, rebase 에도 맞는다.
    // 이름 바꿈으로 묶지 않아야 옮긴 파일의 옛 경로도 목록에 남는다.
    const changed = git(
      "diff-tree",
      "-r",
      "-z",
      "--no-renames",
      "--name-only",
      base,
      head
    )
      .split("\0")
      .filter(Boolean)
    if (changed.length === 0) {
      // 되돌리기 전의 배포가 아직 빌드되는 중일 수 있다. 건너뛰면 그 내용이 남는다.
      return { build: true, reason: "앞선 배포와 파일이 같다" }
    }
    const site = changed.filter((path) => !isSkippable(path))
    const range = `${base.slice(0, 8)}..${head.slice(0, 8)}`
    if (site.length > 0) {
      return {
        build: true,
        reason: `${range} 에서 사이트에 쓰이는 파일 ${site.length}개가 바뀌었다(${site[0]} 등)`,
      }
    }
    return {
      build: false,
      reason: `${range} 에서 바뀐 파일 ${changed.length}개가 모두 사이트와 무관하다`,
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
function hasCommit(git, sha) {
  try {
    git("cat-file", "-e", `${sha}^{commit}`)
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
