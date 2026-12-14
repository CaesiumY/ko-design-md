import { mkdtempSync, rmSync, symlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import {
  COMMIT_MARK,
  findOffendingLines,
  findUserFolderPath,
  formatReport,
  isEntryScript,
  newUtf16Lines,
  parseAddedLines,
  parseBinaryFiles,
  pushRanges,
  scanPush,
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
    ["AppData 아래(빗금)", `D:/profile/${APPDATA}/Roaming/Claude`],
    ["끝에 빗금이 없는 맥 홈 폴더", `cd /${USERS}/kim`],
    ["따옴표로 끝나는 맥 홈 폴더", `p = "/${USERS}/kim"`],
    ["콜론 뒤에 붙은 맥 경로", `cwd:/${USERS}/kim/x`],
    ["HTML 태그 바로 뒤의 맥 경로", `<code>/${USERS}/kim/x</code>`],
    ["마크다운 표 칸 안의 맥 경로", `|/${USERS}/kim/x|`],
    ["WSL 꼴", `/mnt/c/${USERS}/kim/x`],
    [
      "n 으로 시작하는 이름 아래 AppData",
      `C:${BS}${USERS}${BS}nobody${BS}${APPDATA}${BS}Local`,
    ],
    [
      "t 로 시작하는 이름 아래 AppData",
      `C:${BS}${USERS}${BS}tom${BS}${APPDATA}${BS}Local`,
    ],
    [
      "r 로 시작하는 이름 아래 AppData",
      `C:${BS}${USERS}${BS}rob${BS}${APPDATA}${BS}Local`,
    ],
    ["VS Code 링크의 맥 경로", `vscode://file/${USERS}/kim/x`],
    ["낱말 Users 뒤 이스케이프 다음 경로", `"${USERS}${BS}n/${USERS}/kim/x"`],
    ["붙은 낱말 Users 뒤 이스케이프 다음 경로", `x${USERS}${BS}n/${USERS}/kim`],
    [
      "로그 속 Users 뒤 탭 이스케이프 다음 경로",
      `log: ${USERS}${BS}t/${USERS}/kim/x`,
    ],
    [
      "VS Code Insiders 링크의 맥 경로",
      `vscode-insiders://file/${USERS}/kim/x:3`,
    ],
    ["Git Bash 꼴 소문자", `cd /c/${USERS.toLowerCase()}/kim/repo`],
    ["WSL 꼴 소문자", `/mnt/c/${USERS.toLowerCase()}/kim/x`],
    ["UNC 관리 공유", `${BS}${BS}localhost${BS}c$${BS}${USERS}${BS}kim${BS}x`],
    ["UNC 관리 공유(빗금)", `//host/c$/${USERS}/kim`],
    ["숫자로 끝나는 이름", `/${USERS}/kim42/x`],
    ["윈도 계정 Shared", `C:${BS}${USERS}${BS}Shared${BS}x`],
    ["Git Bash 꼴 윈도 계정 Shared", `/c/${USERS}/Shared/x`],
    ["파일 주소 속 Git Bash 꼴", `file:///c/${USERS}/kim`],
    ["git+file 주소 속 Git Bash 꼴", `git+file:///c/${USERS}/kim`],
    [
      "호스트를 적은 파일 주소 속 Git Bash 꼴",
      `file://localhost/c/${USERS}/kim`,
    ],
    ["VS Code 링크 속 Git Bash 꼴", `vscode://file/c/${USERS}/kim/x`],
    // 국내 제조사 PC 와 기본 설치 윈도는 계정 이름이 user 인 경우가 흔하다.
    [
      "계정 이름 user 의 임시 폴더",
      `C:${BS}${USERS}${BS}user${BS}${APPDATA}${BS}Local${BS}Temp${BS}x`,
    ],
    ["계정 이름 user", `C:${BS}${USERS}${BS}user${BS}Desktop${BS}x`],
    ["계정 이름 User", `C:${BS}${USERS}${BS}User${BS}Documents`],
    [
      "계정 이름 user 의 AppData(빗금)",
      `/${USERS}/user/${APPDATA}/Roaming/Code`,
    ],
    ["계정 이름 Me", `C:${BS}${USERS}${BS}Me${BS}x`],
    ["계정 이름 me", `/${USERS}/me/code`],
    ["계정 이름 you", `/${USERS}/you/x`],
    ["계정 이름 name", `/${USERS}/name/code`],
    ["계정 이름 username", `/${USERS}/username/x`],
    ["계정 이름 Username", `C:${BS}${USERS}${BS}Username${BS}x`],
    [
      "계정 이름 name 아래 AppData",
      `C:${BS}${USERS}${BS}name${BS}${APPDATA}${BS}Local`,
    ],
    // 맥 계정 이름은 admin 같은 낱말일 수 있어, 대문자 /Users/<낱말> 라우트도 경로로 본다.
    ["낱말 마디의 대문자 Users 라우트", `fetch("/${USERS}/profile")`],
    ["admin 계정의 맥 경로", `/${USERS}/admin/x`],
    [
      "숫자만인 윈도 계정",
      `C:${BS}${USERS}${BS}20231234${BS}Desktop${BS}a.png`,
    ],
    [
      "숫자만인 윈도 계정 아래 AppData",
      `C:${BS}${USERS}${BS}20231234${BS}${APPDATA}${BS}Local${BS}x`,
    ],
    [
      "숫자만인 윈도 계정(JSON)",
      `"C:${BS}${BS}${USERS}${BS}${BS}20231234${BS}${BS}x"`,
    ],
    ["숫자만인 계정의 Git Bash 꼴", `/c/${USERS}/1001/x`],
    ["숫자만인 계정의 WSL 꼴", `/mnt/c/${USERS.toLowerCase()}/1001/x`],
    [
      "숫자만인 계정의 UNC 관리 공유",
      `${BS}${BS}host${BS}c$${BS}${USERS}${BS}1001${BS}x`,
    ],
    [
      "$ 로 시작하는 실제 폴더 아래 AppData",
      `D:${BS}$work${BS}${APPDATA}${BS}x`,
    ],
    ["컴파일러 옵션에 붙은 맥 경로", `-I/${USERS}/kim/include`],
    ["링커 옵션에 붙은 맥 경로", `clang -L/${USERS}/kim/lib`],
    ["옵션에 붙은 윈도 경로", `-IC:${BS}${USERS}${BS}kim`],
    ["따옴표 안 옵션", `"-F/${USERS}/kim/Frameworks"`],
    [
      "실제 이름 아래 AppData",
      `C:${BS}${USERS}${BS}kim${BS}${APPDATA}${BS}Local`,
    ],
    [
      "자리표시와 앞이 같은 이름 아래 AppData",
      `/${USERS}/username2/${APPDATA}/x`,
    ],
    ["자리표시와 앞이 같은 실제 이름", `/${USERS}/username2/x`],
    ["자리표시와 앞이 같은 실제 이름(me)", `/${USERS}/meghan/x`],
    ["이름이 All 인 계정", `C:${BS}${USERS}${BS}All${BS}x`],
    ["드라이브 문자 뒤 빗금 둘", `C://${USERS}/kim/x`],
    [
      "주소와 한 줄에 있는 윈도 경로",
      `see https://x.dev/a and C:/${USERS}/kim/b`,
    ],
    ["표 칸에서 주소 옆 칸", `|https://x.dev|C:${BS}${USERS}${BS}kim${BS}x|`],
    ["쉼표로 주소에 이은 경로", `https://x/a,C:/${USERS}/kim`],
    ["주소 뒤에 띄어 쓰지 않은 경로", `https://x.dev/aC:/${USERS}/kim`],
    ["VS Code 파일 주소", `vscode-file://vscode-app/c:/${USERS}/kim/x`],
    ["git+file 주소", `git+file:///C:/${USERS}/kim/repo`],
    ["퍼센트 인코딩한 파일 주소", `file:///c%3A/${USERS}/kim/repo`],
    ["파일 주소 속 인코딩한 한글 이름", `file:///c%3A/${USERS}/%EA%B9%80/x`],
    ["호스트를 적은 맥 파일 주소", `file://localhost/${USERS}/john/x`],
    ["줄바꿈 이스케이프 뒤 맥 경로", `{"out":"$ pwd${BS}n/${USERS}/kim/proj"}`],
    [
      "줄바꿈 이스케이프 뒤 윈도 경로",
      `{"out":"cwd${BS}nC:${BS}${BS}${USERS}${BS}${BS}kim${BS}${BS}proj"}`,
    ],
    ["탭 이스케이프 뒤 맥 경로", `{"a":"x${BS}t/${USERS}/kim"}`],
    [
      "역슬래시 글자 뒤 줄바꿈 이스케이프 뒤 경로",
      `"a${BS}${BS}${BS}n/${USERS}/kim"`,
    ],
    ["깨진 인코딩이 섞인 파일 주소", `file:///c%3A/${USERS}/kim/100%/x`],
    ["빗금을 인코딩한 주소 경로", `file:///c%3A%2F${USERS}%2Fkim`],
    ["JSON 의 빗금 이스케이프", `"${BS}/${USERS}${BS}/kim${BS}/x"`],
    ["JSON 의 윈도 경로", `"C:${BS}${BS}${USERS}${BS}${BS}kim"`],
    ["주소 옆 칸의 AppData", `|https://x.dev|${APPDATA}${BS}Local${BS}x|`],
    [
      "주소 안의 AppData 뒤에 진짜 AppData 경로",
      `https://x.dev/${APPDATA}/Local D:${BS}x${BS}${APPDATA}${BS}Local`,
    ],
    ["파일 주소 안의 AppData", `file:///D:/x/${APPDATA}/Local/y`],
    ["git+file 주소 안의 AppData", `git+file:///D:/x/${APPDATA}/Local/y`],
    [
      "괄호로 끝나는 폴더 아래 AppData",
      `D:${BS}backup(1)${BS}${APPDATA}${BS}Local`,
    ],
  ])("걸린다: %s", (_name, line) => {
    expect(findUserFolderPath(line)).not.toBeNull()
  })

  it.each([
    ["https 주소", "https://example.com/services/zigbang.md"],
    ["드라이브 문자만", `D:${BS}work${BS}repo`],
    ["주소 경로 안의 Users", `https://api.example.com/${USERS}/kim/profile`],
    ["상대 경로 안의 Users", `src/${USERS}/kim/list.ts`],
    ["한글 폴더 아래 상대 경로", `디자인/${USERS}/kim`],
    ["한 글자 호스트 주소", `http://x/${USERS}/kim`],
    ["스킴 없는 주소의 한 글자 호스트", `"//c/${USERS}/kim"`],
    ["주소 안의 file/ 아래 Users", `https://example.com/file/${USERS}/kim`],
    ["다른 앱 링크의 file/ 아래 Users", `myvscode://file/${USERS}/kim`],
    ["상대 경로 안의 소문자 users", `src/${USERS.toLowerCase()}/kim/list.ts`],
    ["맥 꼴 소문자", `/${USERS.toLowerCase()}/kim`],
    ["자리표시 이름(꺾쇠)", `C:${BS}${USERS}${BS}<이름>${BS}`],
    ["자리표시 이름(맥)", `/${USERS}/<name>/`],
    ["환경 변수 자리표시", `%${APPDATA.toUpperCase()}%${BS}Claude`],
    ["AppData 낱말만", `${APPDATA} 폴더는 올리지 않는다`],
    ["Users 폴더 자체", `C:${BS}${USERS}${BS}`],
    ["공용 폴더", `C:${BS}${USERS}${BS}Public${BS}Documents`],
    ["기본 프로필 폴더", `C:${BS}${USERS}${BS}Default${BS}`],
    ["맥 공유 폴더", `/${USERS}/Shared/x`],
    ["이름 자리에 USERNAME", `C:${BS}${USERS}${BS}USERNAME${BS}`],
    ["이름 자리에 말줄임", `C:${BS}${USERS}${BS}...${BS}x`],
    ["PowerShell 환경 변수", `$env:${APPDATA.toUpperCase()}${BS}Claude`],
    ["셸 변수", `$${APPDATA.toUpperCase()}/x`],
    ["주소 경로 안의 Git Bash 꼴", `https://example.com/c/${USERS}/kim/`],
    ["API 경로 자리표시", `GET /${USERS}/:id`],
    ["괄호로 쓴 자리표시", `C:${BS}${USERS}${BS}(사용자 이름)${BS}x`],
    ["괄호로 쓴 자리표시(맥)", `/${USERS}/(name)/x`],
    ["공용 이름 뒤 괄호 풀이", `C:${BS}${USERS}${BS}Public(공용)${BS}x`],
    ["AppData 아래 자리표시", `${APPDATA}${BS}<user>${BS}x`],
    [
      "자리표시 사용자 폴더 아래 AppData",
      `C:/${USERS}/<name>/${APPDATA}/Local`,
    ],
    ["자리표시(중괄호) 아래 AppData", `/${USERS}/{user}/${APPDATA}/Roaming`],
    ["주소 경로 안의 AppData", `https://example.com/${APPDATA}/Local`],
    ["변수 자리표시 아래 AppData", `%USERPROFILE%${BS}${APPDATA}${BS}Local`],
    ["인코딩한 웹 주소 질의", `https://a.com/login?next=%2F${USERS}%2Fprofile`],
    ["글 속 인코딩한 빗금", `%2F${USERS}%2Fname 처럼 인코딩한다`],
    ["코드 속 정규식", `/^${BS}/${USERS}${BS}/[^/]+/`],
    ["코드 속 정규식(아무 글자)", `/${BS}/${USERS}${BS}/.+/`],
    ["코드 속 정규식(줄 끝까지)", `/^${BS}/${USERS}${BS}/.*$/`],
    [
      "인코딩한 파일 주소와 웹 질의가 한 줄에",
      `file:///c%3A/repo https://a.com/login?next=%2F${USERS}%2Fprofile`,
    ],
    ["웹 질의 값의 %3A", `https://a.com/?t=a%3Ab&next=%2F${USERS}%2Fx`],
    ["이름 자리에 말줄임표", `C:${BS}${USERS}${BS}…${BS}x`],
    ["모든 사용자 폴더", `C:${BS}${USERS}${BS}All ${USERS}${BS}x`],
    ["소문자 공용 폴더", `c:${BS}${USERS.toLowerCase()}${BS}public${BS}x`],
    ["소문자 기본 프로필", `C:${BS}${USERS}${BS}default${BS}x`],
    ["맥 꼴 소문자 공용 폴더", `/${USERS}/shared/x`],
    ["Git Bash 꼴 소문자 공용 폴더", `/c/${USERS.toLowerCase()}/public/x`],
    ["숫자 ID 를 쓴 API 경로", `GET /${USERS}/42/orders`],
    ["버전 붙은 API 경로의 숫자 ID", `GET /api/v1/${USERS.toLowerCase()}/42`],
    [
      "PowerShell 변수 아래 AppData",
      `$env:USERPROFILE${BS}${APPDATA}${BS}Local${BS}pnpm`,
    ],
    ["물결표 아래 AppData", `~${BS}${APPDATA}${BS}Roaming${BS}Code`],
    ["물결표 아래 AppData(빗금)", `~/${APPDATA}/Roaming`],
    ["셸 변수 아래 AppData", `$HOME/${APPDATA}/x`],
    ["셸 변수 아래 AppData(따옴표)", `"$USERPROFILE/${APPDATA}/x"`],
    ["변수 끝 $ 뒤 맥 꼴", `x$/${USERS}/kim`],
    ["낱말 속 -글자 뒤 상대 경로", `foo-I/${USERS}/kim`],
    ["긴 옵션 이름 뒤 상대 경로", `--Inc/${USERS}/kim`],
    ["정규식 끝 앵커 뒤", `re = /a$/${USERS}/kim/`],
    ["이스케이프 뒤 상대 경로", `"x${BS}nsrc/${USERS}/x"`],
    ["역슬래시를 이스케이프한 뒤의 상대 경로", `"a${BS}${BS}n/${USERS}/x"`],
    ["다른 이름의 호스트", `file://localhostx/${USERS}/kim`],
    ["포트를 적은 호스트", `file://localhost:8080/${USERS}/kim`],
    ["file 로 끝나는 다른 스킴", `profile://localhost/${USERS}/kim`],
    [
      "호스트를 적은 파일 주소 속 자리표시",
      `file://localhost/${USERS}/<name>/x`,
    ],
    ["문서 자리표시 YOUR_NAME", `/${USERS}/YOUR_NAME/x`],
    ["문서 자리표시 your-username", `/${USERS}/your-username/x`],
    ...["YOUR_NAME", "$USER", "...", "Public", "(사용자 이름)"].map((name) => [
      `자리표시 ${name} 아래 AppData`,
      `C:${BS}${USERS}${BS}${name}${BS}${APPDATA}${BS}Local`,
    ]),
    ["자리표시 아래 AppData(빗금)", `/${USERS}/<user>/${APPDATA}/Roaming/Code`],
  ])("걸리지 않는다: %s", (_name, line) => {
    expect(findUserFolderPath(line)).toBeNull()
  })

  it("걸린 부분은 경로부터 시작하고 앞의 따옴표나 공백을 넣지 않는다", () => {
    expect(findUserFolderPath(`cwd: "/${USERS}/kim/projects"`)).toBe(
      `/${USERS}/kim`
    )
  })

  it.each([
    ["닫는 괄호", `(경로: /${USERS}/kim)`, `/${USERS}/kim`],
    ["꺾쇠", `<code>/${USERS}/kim</code>`, `/${USERS}/kim`],
    ["표 칸 구분", `|/${USERS}/kim|`, `/${USERS}/kim`],
    ["콜론", `cwd /${USERS}/kim: not found`, `/${USERS}/kim`],
    ["닫는 대괄호", `[C:${BS}${USERS}${BS}kim]`, `C:${BS}${USERS}${BS}kim`],
    ["쉼표", `C:${BS}${USERS}${BS}kim,${BS}x`, `C:${BS}${USERS}${BS}kim`],
    [
      "AppData 뒤 닫는 괄호",
      `(${APPDATA}${BS}Roaming)`,
      `${APPDATA}${BS}Roaming`,
    ],
  ])("걸린 부분에 뒤따르는 %s 를 넣지 않는다", (_name, line, found) => {
    expect(findUserFolderPath(line)).toBe(found)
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

  it("이름에 공백이 든 파일의 머리 끝 탭을 경로에 넣지 않는다", () => {
    const spaced = [
      `${COMMIT_MARK}abab777 공백 이름`,
      "",
      "diff --git a/sp ace.md b/sp ace.md",
      "--- a/sp ace.md\t",
      "+++ b/sp ace.md\t",
      "@@ -0,0 +1 @@",
      "+줄",
      "",
    ].join("\n")
    expect(parseAddedLines(spaced).map((a) => a.file)).toEqual(["sp ace.md"])
  })

  it.each([
    ["따옴표", String.raw`"b/a\"b.md"`, 'a"b.md'],
    ["역슬래시", String.raw`"b/a\\b.md"`, "a\\b.md"],
    ["탭", String.raw`"b/t\tab.md"`, "t\tab.md"],
    ["줄바꿈", String.raw`"b/n\nl.md"`, "n\nl.md"],
    ["8진 바이트(UTF-8)", String.raw`"b/\355\225\234.md"`, "한.md"],
  ])(
    "git 이 따옴표로 감싼 파일 이름의 %s 이스케이프를 푼다",
    (_name, header, file) => {
      const quoted = [
        `${COMMIT_MARK}abab888 따옴표 이름`,
        "",
        "diff --git x y",
        "--- /dev/null",
        `+++ ${header}`,
        "@@ -0,0 +1 @@",
        "+줄",
        "",
      ].join("\n")
      expect(parseAddedLines(quoted).map((a) => a.file)).toEqual([file])
    }
  )

  it("끝 줄바꿈 없음 표시 줄은 줄 번호를 세지 않는다", () => {
    const noNewline = [
      `${COMMIT_MARK}ffff666 끝 줄을 바꾼다`,
      "",
      "diff --git a/n.txt b/n.txt",
      "--- a/n.txt",
      "+++ b/n.txt",
      "@@ -3 +3 @@",
      "-옛 끝 줄",
      "\\ No newline at end of file",
      "+새 끝 줄",
      "\\ No newline at end of file",
      "",
    ].join("\n")
    expect(parseAddedLines(noNewline).map((a) => a.line)).toEqual([3])
  })

  it("합치기 커밋은 어느 부모에도 없던 줄(합치며 새로 쓴 줄)만 낸다", () => {
    // git log -p --cc 가 합치기 커밋에 내는 꼴. 앞 두 칸이 부모마다의 표시다.
    // " +" 와 "+ " 는 한쪽 부모에서 온 줄이라 그 부모의 커밋에서 이미 본다.
    const merge = [
      `${COMMIT_MARK}eeee555 main 을 합친다`,
      "",
      "diff --cc f.txt",
      "index bec2106,460fe7d..3eacd84",
      "--- a/f.txt",
      "+++ b/f.txt",
      "@@@ -2,1 -2,1 +2,3 @@@",
      " -옆 가지 줄",
      " +main 에서 온 줄",
      "+ 옆 가지에서 온 줄",
      "++합치며 쓴 줄",
      "",
    ].join("\n")
    expect(parseAddedLines(merge)).toEqual([
      {
        commit: "eeee555",
        subject: "main 을 합친다",
        file: "f.txt",
        line: 4,
        text: "합치며 쓴 줄",
      },
    ])
  })
})

describe("parseBinaryFiles", () => {
  it("바이너리로 나온 파일을 커밋과 함께 낸다(공백, 따옴표 이름, 합치기 포함)", () => {
    const log = [
      `${COMMIT_MARK}aaaa111 합치기`,
      "",
      "diff --cc b/m.txt",
      "index 0000000,0000000..5403790",
      "new file mode 100644",
      "Binary files differ",
      `${COMMIT_MARK}bbbb222 기록`,
      "",
      "diff --git a/sp ace.txt b/sp ace.txt",
      "new file mode 100644",
      "Binary files /dev/null and b/sp ace.txt differ",
      String.raw`diff --git "a/a\"b.txt" "b/a\"b.txt"`,
      String.raw`Binary files "a/a\"b.txt" and "b/a\"b.txt" differ`,
      "diff --git a/gone.bin b/gone.bin",
      "Binary files a/gone.bin and /dev/null differ",
    ].join("\n")
    expect(parseBinaryFiles(log)).toEqual([
      { commit: "aaaa111", subject: "합치기", file: "b/m.txt" },
      { commit: "bbbb222", subject: "기록", file: "sp ace.txt" },
      { commit: "bbbb222", subject: "기록", file: 'a"b.txt' },
    ])
  })
})

describe("newUtf16Lines", () => {
  const utf16le = (text: string) =>
    Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")])
  const utf16be = (text: string) => {
    const le = Buffer.from(text, "utf16le")
    for (let i = 0; i < le.length; i += 2)
      [le[i], le[i + 1]] = [le[i + 1], le[i]]
    return Buffer.concat([Buffer.from([0xfe, 0xff]), le])
  }
  const pathLine = `C:${BS}${USERS}${BS}zed${BS}${APPDATA}${BS}Local${BS}Temp${BS}out.log`

  it("BOM 이 있는 UTF-16 의 줄을 줄 번호와 함께 낸다(CRLF 와 빅 엔디언 포함)", () => {
    expect(newUtf16Lines(utf16le(`첫 줄\r\n${pathLine}\r\n`), [])).toEqual([
      { line: 1, text: "첫 줄" },
      { line: 2, text: pathLine },
    ])
    expect(newUtf16Lines(utf16be(`a\n${pathLine}`), [])).toEqual([
      { line: 1, text: "a" },
      { line: 2, text: pathLine },
    ])
  })

  it("부모 어느 쪽에든 있던 줄은 내지 않는다", () => {
    const parent = utf16le(`${pathLine}\r\n`)
    expect(
      newUtf16Lines(utf16le(`${pathLine}\r\n새 줄\r\n`), [parent])
    ).toEqual([{ line: 2, text: "새 줄" }])
  })

  it("BOM 이 없는 바이너리는 보지 않는다", () => {
    expect(
      newUtf16Lines(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]), [])
    ).toEqual([])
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

  it("있던 가지를 올리면 원격 끝 뒤의 커밋 가운데 원격 추적 가지(main 을 합친 커밋 포함)에 없는 것만 본다", () => {
    expect(
      pushRanges(`refs/heads/x ${LOCAL} refs/heads/x ${REMOTE}\n`, has)
    ).toEqual([
      {
        ref: "refs/heads/x",
        revs: [LOCAL, `^${REMOTE}`, "--not", "--remotes"],
      },
    ])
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

describe("findOffendingLines 와 formatReport", () => {
  const pathLine = {
    commit: "c".repeat(40),
    subject: "경로를 넣은 커밋",
    file: "docs/note.md",
    line: 3,
    text: `결과: C:/${USERS}/kim/out.json`,
  }
  const cleanLine = { ...pathLine, line: 4, text: "결과: out.json" }

  it("두 가지가 같은 커밋을 나눠 가져 같은 줄이 두 번 와도 한 번만 낸다", () => {
    const hits = findOffendingLines([pathLine, cleanLine, pathLine])
    expect(hits.map((hit) => hit.line)).toEqual([3])
  })

  it("알림이 커밋, 파일과 줄, 걸린 경로, 고치는 법을 말한다", () => {
    const report = formatReport(findOffendingLines([pathLine]))
    expect(report).toContain("cccccccccc 경로를 넣은 커밋")
    expect(report).toContain(`docs/note.md:3  C:/${USERS}/kim`)
    expect(report).toContain("git commit --amend")
    expect(report).toContain("git rebase -i")
    expect(report).toContain("git rebase -i --rebase-merges")
    expect(report).toContain("git rebase -i --root")
  })
})

describe("scanPush", () => {
  const ZERO = "0".repeat(40)
  const shared = {
    commit: "d".repeat(40),
    subject: "두 가지가 나눠 가진 커밋",
    file: "a.txt",
    line: 1,
    text: `C:/${USERS}/kim/x`,
  }

  it("한 번에 올리는 두 가지가 같은 커밋을 가지면 그 줄을 한 번만 낸다", () => {
    const stdin = [
      `refs/heads/a ${"1".repeat(40)} refs/heads/a ${ZERO}`,
      `refs/heads/b ${"2".repeat(40)} refs/heads/b ${ZERO}`,
    ].join("\n")
    const hits = scanPush(stdin, {
      hasCommit: () => true,
      addedLinesIn: () => [shared],
    })
    expect(hits).toHaveLength(1)
  })
})

describe("isEntryScript", () => {
  const script = fileURLToPath(
    new URL("./pre-push-path-guard.mjs", import.meta.url)
  )

  it("훅이 스크립트 경로를 그대로 넘기면 직접 실행으로 본다", () => {
    expect(isEntryScript(script)).toBe(true)
  })

  it("링크(정션)를 거친 경로로 불러도 직접 실행으로 본다", () => {
    const temp = mkdtempSync(join(tmpdir(), "guard-entry-"))
    try {
      const linked = join(temp, "linked")
      symlinkSync(dirname(script), linked, "junction")
      expect(isEntryScript(join(linked, "pre-push-path-guard.mjs"))).toBe(true)
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  })

  it("다른 파일이나 빈 값은 직접 실행이 아니다", () => {
    expect(isEntryScript(join(dirname(script), "install-git-hooks.mjs"))).toBe(
      false
    )
    expect(isEntryScript(undefined)).toBe(false)
    expect(isEntryScript(join(dirname(script), "없는 파일.mjs"))).toBe(false)
  })
})
