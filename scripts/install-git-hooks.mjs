// pnpm install 의 prepare 단계에서 git 이 추적되는 훅 폴더(.githooks)를 쓰게 한다.
// git 저장소 밖(압축 파일로 받은 소스, git 이 없는 빌드 환경)에서는 아무것도 하지 않고 넘어간다.
// 이 소스가 다른 저장소 안에 풀려 있으면 git 은 바깥 저장소를 찾는다. 그 설정을 바꾸지 않도록
// 저장소의 맨 위 폴더가 이 패키지의 폴더일 때만 설치한다.
// 값은 상대 경로여야 한다. 이 설정은 워크트리가 함께 쓰므로, 각 워크트리가 자기 .githooks 를 쓴다.
// 이 저장소에 이미 다른 훅 폴더를 정해 두었으면 덮지 않는다. 전역이나 시스템 설정의 훅 폴더가
// 있어도 설치를 건너뛰지 않고 알리기만 한다. 건너뛰면 설치한 클론에서 검사가 말없이 빠진다.

import { execFileSync } from "node:child_process"
import { readdirSync, realpathSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const HOOKS_PATH = ".githooks"
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

function git(args) {
  return execFileSync("git", args, {
    cwd: PACKAGE_ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim()
}

function samePath(a, b) {
  // native 는 subst 드라이브와 정션을 실제 경로로 푼다. git 이 돌려주는 맨 위 폴더도 실제 경로다.
  const [x, y] = [realpathSync.native(a), realpathSync.native(b)]
  return process.platform === "win32"
    ? x.toLowerCase() === y.toLowerCase()
    : x === y
}

function currentHooksPath() {
  try {
    return git(["config", "--local", "core.hooksPath"])
  } catch {
    return "" // 정해지지 않았다.
  }
}

// 이 설정으로 더는 돌지 않게 되는 훅. 기여자가 모르는 채 비밀 값 검사 같은 훅이 꺼지지 않게 알린다.
function hooksThatStopRunning() {
  try {
    // 저장소 값을 정하기 전이라 전역이나 시스템 설정의 값이 나온다. 그 값이 있으면 .git/hooks 는
    // 원래 돌지 않던 폴더다.
    if (git(["config", "core.hooksPath"])) {
      return ["전역이나 시스템 설정의 core.hooksPath 훅"]
    }
  } catch {
    // 정해진 값이 없다.
  }
  const found = []
  try {
    // --git-path hooks 는 전역 core.hooksPath 를 따르므로 저장소 폴더에서 직접 찾는다.
    const dir = resolve(
      PACKAGE_ROOT,
      git(["rev-parse", "--git-common-dir"]),
      "hooks"
    )
    const local = readdirSync(dir).filter((name) => !name.endsWith(".sample"))
    if (local.length > 0) found.push(`.git/hooks 의 ${local.join(", ")}`)
  } catch {
    // 훅 폴더가 없다.
  }
  return found
}

try {
  const top = git(["rev-parse", "--show-toplevel"])
  if (samePath(top, PACKAGE_ROOT) && currentHooksPath() === "") {
    const stopped = hooksThatStopRunning()
    git(["config", "core.hooksPath", HOOKS_PATH])
    if (stopped.length > 0) {
      console.warn(
        `git 훅 폴더를 ${HOOKS_PATH} 로 정했습니다. 이 저장소에서는 ${stopped.join(", ")} 이 더는 ` +
          "돌지 않습니다(CONTRIBUTING.md 5-1)."
      )
    }
  }
} catch {
  // git 이 없거나 저장소 밖이다.
}
