import { describe, expect, it } from "vitest"

import {
  COMMIT_MARK,
  findUserFolderPath,
  parseAddedLines,
  pushRanges,
} from "./pre-push-path-guard.mjs"

// 걸려야 하는 문자열은 조각을 이어 붙여 만든다. 그대로 적으면 이 파일을 더하는
// 커밋이 이 검사에 막힌다.
const USERS = "Us" + "ers"
const APPDATA = "App" + "Data"
const BS = "\\"

describe("findUserFolderPath", () => {
  it.each([
    ["윈도 역슬래시", `log: C:${BS}${USERS}${BS}kim${BS}repo${BS}a.txt`],
    ["윈도 빗금", `C:/${USERS}/kim/repo`],
    [
      "JSON 안의 두 겹 역슬래시",
      `"path": "C:${BS}${BS}${USERS}${BS}${BS}kim${BS}${BS}x"`,
    ],
    ["소문자 드라이브와 폴더", `c:${BS}${USERS.toLowerCase()}${BS}kim${BS}`],
    ["file 주소의 윈도 경로", `file:///C:/${USERS}/kim/a.html`],
    ["Git Bash 꼴", `cd /c/${USERS}/kim/repo`],
    ["맥 홈 폴더", `/${USERS}/kim/projects/a.md`],
    ["따옴표 안의 맥 홈 폴더", `cwd: "/${USERS}/kim/projects"`],
    [
      "마크다운 코드 안의 맥 홈 폴더",
      "결과는 `/" + USERS + "/kim/out` 에 있다",
    ],
    ["file 주소의 맥 경로", `file:///${USERS}/kim/a.html`],
    ["AppData 아래(역슬래시)", `${APPDATA}${BS}Local${BS}Temp${BS}x`],
    ["AppData 아래(빗금)", `~/${APPDATA}/Roaming/Claude`],
  ])("걸린다: %s", (_name, line) => {
    expect(findUserFolderPath(line)).not.toBeNull()
  })

  it.each([
    ["https 주소", "https://example.com/services/zigbang.md"],
    ["드라이브 문자만", `D:${BS}work${BS}repo`],
    ["주소 경로 안의 Users", `https://api.example.com/${USERS}/kim/profile`],
    ["상대 경로 안의 Users", `src/${USERS}/kim/list.ts`],
    ["자리표시 이름(꺾쇠)", `C:${BS}${USERS}${BS}<이름>${BS}`],
    ["자리표시 이름(맥)", `/${USERS}/<name>/`],
    ["환경 변수 자리표시", `%${APPDATA.toUpperCase()}%${BS}Claude`],
    ["AppData 낱말만", `${APPDATA} 폴더는 올리지 않는다`],
    ["Users 폴더 자체", `C:${BS}${USERS}${BS}`],
  ])("걸리지 않는다: %s", (_name, line) => {
    expect(findUserFolderPath(line)).toBeNull()
  })
})

describe("parseAddedLines", () => {
  // git log --format=<COMMIT_MARK>%H %s -p --unified=0 이 내는 꼴.
  const log = [
    `${COMMIT_MARK}aaaa111 첫 커밋`,
    "",
    "diff --git a/docs/a.md b/docs/a.md",
    "index 1111111..2222222 100644",
    "--- a/docs/a.md",
    "+++ b/docs/a.md",
    "@@ -3,0 +4,2 @@ 제목",
    "+넷째 줄",
    "+++ 더하기 셋으로 시작하는 다섯째 줄",
    "@@ -10 +12 @@",
    "-지운 줄",
    "+열두째 줄",
    "diff --git a/old.txt b/old.txt",
    "deleted file mode 100644",
    "--- a/old.txt",
    "+++ /dev/null",
    "@@ -1 +0,0 @@",
    "-사라진 줄",
    `${COMMIT_MARK}bbbb222 둘째 커밋`,
    "",
    "diff --git a/새 폴더/b.txt b/새 폴더/b.txt",
    "new file mode 100644",
    "--- /dev/null",
    "+++ b/새 폴더/b.txt",
    "@@ -0,0 +1 @@",
    "+첫 줄",
    "\\ No newline at end of file",
    "",
  ].join("\n")

  it("커밋마다 더한 줄을 파일과 새 줄 번호와 함께 낸다", () => {
    expect(parseAddedLines(log)).toEqual([
      {
        commit: "aaaa111",
        subject: "첫 커밋",
        file: "docs/a.md",
        line: 4,
        text: "넷째 줄",
      },
      {
        commit: "aaaa111",
        subject: "첫 커밋",
        file: "docs/a.md",
        line: 5,
        text: "++ 더하기 셋으로 시작하는 다섯째 줄",
      },
      {
        commit: "aaaa111",
        subject: "첫 커밋",
        file: "docs/a.md",
        line: 12,
        text: "열두째 줄",
      },
      {
        commit: "bbbb222",
        subject: "둘째 커밋",
        file: "새 폴더/b.txt",
        line: 1,
        text: "첫 줄",
      },
    ])
  })
})

describe("pushRanges", () => {
  const ZERO = "0".repeat(40)
  const LOCAL = "1".repeat(40)
  const REMOTE = "2".repeat(40)
  const has = () => true

  it("가지를 새로 올리면 어느 원격 추적 가지에도 없는 커밋만 본다", () => {
    expect(
      pushRanges(`refs/heads/x ${LOCAL} refs/heads/x ${ZERO}\n`, has)
    ).toEqual([{ ref: "refs/heads/x", revs: [LOCAL, "--not", "--remotes"] }])
  })

  it("있던 가지를 올리면 원격 끝에서 로컬 끝까지 본다", () => {
    expect(
      pushRanges(`refs/heads/x ${LOCAL} refs/heads/x ${REMOTE}\n`, has)
    ).toEqual([{ ref: "refs/heads/x", revs: [LOCAL, `^${REMOTE}`] }])
  })

  it("원격 끝 커밋이 로컬에 없으면(남이 올린 뒤 강제로 올릴 때) 어느 원격 추적 가지에도 없는 커밋을 본다", () => {
    expect(
      pushRanges(`refs/heads/x ${LOCAL} refs/heads/x ${REMOTE}\n`, () => false)
    ).toEqual([{ ref: "refs/heads/x", revs: [LOCAL, "--not", "--remotes"] }])
  })

  it("가지를 지우는 줄과 빈 줄은 건너뛴다", () => {
    expect(
      pushRanges(`(delete) ${ZERO} refs/heads/x ${REMOTE}\n\n`, has)
    ).toEqual([])
  })

  it("여러 가지를 한 번에 올리면 가지마다 범위를 낸다", () => {
    const stdin = [
      `refs/heads/a ${LOCAL} refs/heads/a ${REMOTE}`,
      `refs/heads/b ${LOCAL} refs/heads/b ${ZERO}`,
    ].join("\n")
    expect(pushRanges(stdin, has).map((r) => r.ref)).toEqual([
      "refs/heads/a",
      "refs/heads/b",
    ])
  })
})

describe("findUserFolderPath 가 돌려주는 부분", () => {
  it("경로 앞의 따옴표나 공백은 넣지 않는다", () => {
    expect(findUserFolderPath(`cwd: "/${USERS}/kim/projects"`)).toBe(
      `/${USERS}/kim/`
    )
  })
})
