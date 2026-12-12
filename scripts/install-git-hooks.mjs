// pnpm install 의 prepare 단계에서 git 이 추적되는 훅 폴더(.githooks)를 쓰게 한다.
// git 저장소 밖(압축 파일로 받은 소스, git 이 없는 빌드 환경)에서는 아무것도 하지 않고 넘어간다.
// 값은 상대 경로여야 한다. 이 설정은 워크트리가 함께 쓰므로, 각 워크트리가 자기 .githooks 를 쓴다.

import { execFileSync } from "node:child_process"

try {
  execFileSync("git", ["rev-parse", "--is-inside-work-tree"], {
    stdio: "ignore",
  })
  execFileSync("git", ["config", "core.hooksPath", ".githooks"], {
    stdio: "ignore",
  })
} catch {
  // git 이 없거나 저장소 밖이다.
}
