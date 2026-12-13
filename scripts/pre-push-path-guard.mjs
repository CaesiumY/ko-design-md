// 올라갈 커밋들이 파일에 더한 줄에서 작업한 PC 의 사용자 폴더 경로를 찾는다.
// .githooks/pre-push 가 부른다. 훅은 node_modules 가 없는 워크트리에서도 돌아야 하므로
// Node 기본 모듈만 쓴다(tsx 도, 패키지도 쓰지 않는다).

import { execFileSync } from "node:child_process"
import { readFileSync, realpathSync } from "node:fs"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

// 경로 한 마디를 끊는 글자. 괄호, 꺾쇠, 표 칸 구분, 콜론, 쉼표는 글 속에서 경로를 둘러싸거나
// 뒤따른다. 윈도 계정 이름에는 쉼표와 대괄호를 쓸 수 없다.
// 문서는 (사용자 이름) 처럼 괄호로 자리표시를 쓰므로, 괄호로 시작하는 계정 이름은 놓친다.
const SEGMENT_STOP = String.raw`\\/\s"'()<>|:,\]` + "`"
const SEGMENT_CHAR = `[^${SEGMENT_STOP}]`
const SEGMENT_END = `(?:[${SEGMENT_STOP}]|$)`
// 윈도와 맥(기본 APFS)은 폴더 이름의 대소문자를 가리지 않으므로 소문자 꼴도 같은 폴더다.
function anyCase(word) {
  return word.replace(
    /[a-z]/gi,
    (c) => `[${c.toUpperCase()}${c.toLowerCase()}]`
  )
}
// 사람이 아닌 윈도 공용 프로필. 맥의 공용 폴더 Shared 는 맥 꼴에서만 뺀다(윈도 계정일 수 있다).
const SHARED_PROFILES = ["Public", "Default", "All Users"]
  .map(anyCase)
  .join("|")
// 문서가 예시 경로에 쓰는 영어 자리표시. your 로 시작하는 꼴은 대소문자를 가리지 않고, 마이크로
// 소프트 문서의 USERNAME 은 대문자만 본다. user, me, name, 소문자 username 같은 맨 낱말은 실제
// 계정 이름(국내 PC 의 기본 계정 user 등)일 수 있어 건다.
const DOC_PLACEHOLDERS = [
  ...["your[-_]?name", "your[-_]?user(?:[-_]?name)?"].map((word) =>
    word.replace(/[a-z]/g, (c) => `[${c}${c.toUpperCase()}]`)
  ),
  "USERNAME",
].join("|")
// 이름 자리가 <이름>, {user}, $USER, %USERNAME%, :id 같은 자리표시이거나, 사람이 아닌 공용
// 프로필이거나, 문서가 흔히 쓰는 자리표시와 말줄임이면 실제 경로가 아니다. 정규식 기호([, ., ^,
// *, +, ?)로 시작하는 것도 이름이 아니다. 윈도 계정 이름에는 [ 를 쓸 수 없다. 그래서 <, {, $, %,
// :, ., ^, *, +, ? 로 시작하는 실제 계정 이름은 놓친다.
function nameExcept(extra) {
  return (
    String.raw`(?![<{[$%:.^*+?])(?!(?:${SHARED_PROFILES}|${DOC_PLACEHOLDERS}${extra}|\.\.\.|…)` +
    SEGMENT_END +
    ")" +
    SEGMENT_CHAR +
    "+"
  )
}
const NAME = nameExcept("")
// 맥 꼴(/Users/<이름>)에서만 공용 폴더 Shared 와, API 경로의 ID(/Users/42)로 보는 숫자만으로
// 된 마디를 이름에서 뺀다. 그래서 숫자만으로 된 맥 계정 이름은 놓친다. 드라이브 문자와 /c/Users 꼴은 숫자도 건다.
// 낱말 마디는 맥 계정 이름(admin 등)과 가를 수 없어, 대문자 /Users/<낱말> 라우트도 건다.
const MAC_NAME = nameExcept(`|${anyCase("Shared")}|\\d+`)

// 마디 하나 전체가 실제 계정 이름인지. AppData 앞의 Users 다음 마디에도 같은 제외를 쓴다.
const WHOLE_NAME = new RegExp(`^${NAME}$`)
// AppData 바로 앞이 Users 다음 마디인 꼴(…/Users/<마디>/AppData)에서 그 마디를 꺼낸다.
const USERS_SEGMENT_BEFORE = /Users[\\/]+([^\\/]*)[\\/]+$/i
// AppData 바로 앞 마디가 홈 폴더 변수(~, $HOME, $env:USERPROFILE, ${HOME}, %USERPROFILE%)인 꼴.
// 마디 앞이 줄 머리, 공백, 따옴표, 괄호, = 일 때만 본다. D:\$work\AppData 는 실제 폴더다.
const HOME_VARIABLE_BEFORE =
  /(?:^|[\s"'`(=])(?:~|\$(?:env:)?\w+|\$\{\w+\}|%\w+%)[\\/]+$/i

// 컴파일러와 링커 옵션(-I, -L, -F 등) 바로 뒤에 붙은 경로. 옵션 글자는 낱말 글자지만 경계로 본다.
// 한 글자 옵션만 받으므로 -isystem/Users/... 처럼 글자가 여럿인 옵션에 붙인 경로는 놓친다.
const AFTER_OPTION = String.raw`(?<=(?:^|[\s"'=])-[A-Za-z])`

const USER_FOLDER_PATTERNS = [
  // 드라이브 문자(C:) 또는 UNC 관리 공유(\\host\c$) 뒤의 Users 폴더. 드라이브 문자만 찾으면
  // https:// 의 "s:/" 에 걸린다.
  new RegExp(
    String.raw`(?:(?:${AFTER_OPTION}|(?<![A-Za-z0-9]))[A-Za-z]:|(?:\\\\|//)[^\\/\s]+[\\/]+[A-Za-z]\$)` +
      // 이름 쪽은 대소문자를 가려야 대문자 USERNAME 만 자리표시로 볼 수 있다.
      String.raw`[\\/]+[Uu][Ss][Ee][Rr][Ss][\\/]+` +
      NAME
  ),
  // 맥 홈 폴더, Git Bash 의 /c/Users, WSL 의 /mnt/c/Users. 앞 글자가 글자나 숫자(한글 포함)
  // 이거나 "낱말/" 이면 주소나 상대 경로의 한 마디라 보지 않는다. file:/// 의 빗금 셋은 통과한다.
  // http://x 와 //x 처럼 빗금 둘 바로 뒤 마디는 주소의 호스트라 드라이브 마디로 보지 않는다.
  // file:///c 처럼 빗금이 셋이면 경로다.
  // 그래서 /cygdrive/c/Users, /Volumes/<디스크>/Users 처럼 더 깊은 접두사가 붙은 꼴은 놓친다.
  // 드라이브 마디(/c) 뒤의 users 는 NTFS 처럼 대소문자를 가리지 않는다. 맥의 /Users 는 대문자만 본다.
  new RegExp(
    String.raw`(?:${AFTER_OPTION}|(?<![\p{L}\p{N}_.~$%-]|[\p{L}\p{N}_.-]/))(?:/mnt)?(?:(?<!(?<!/)/)/[A-Za-z]/[Uu][Ss][Ee][Rr][Ss]/` +
      NAME +
      "|/Users/" +
      MAC_NAME +
      ")",
    "u"
  ),
]

// $env:APPDATA, $APPDATA, %APPDATA% 같은 변수 이름은 경로가 아니다. <name>/AppData,
// {user}/AppData, %USERPROFILE%/AppData 처럼 바로 앞 마디가 자리표시인 꼴도 실제 경로가 아니다.
const APPDATA_PATTERN = new RegExp(
  String.raw`(?<![\w$%:.-]|[>}%][\\/]+)AppData[\\/]+[^${SEGMENT_STOP}%]+`,
  "gi"
)

// file 이 아닌 주소. 주소 경로 안의 AppData 는 PC 의 폴더가 아니다. 이름이 두 글자 이상인
// 것만 주소로 본다(C:// 는 드라이브 문자다). 표 칸(|)이나 쉼표, 세미콜론에서 주소가 끝난다.
// 그래서 경로에 쉼표가 든 주소 안의 AppData 는 걸린다. 경로를 놓치는 것보다 낫다.
const URL_PATTERN =
  /\b(?![a-z0-9+.-]*file:)[a-z][a-z0-9+.-]+:\/\/[^\s"'<>()`|,;]*/gi

/**
 * 줄에서 사용자 폴더 경로를 찾아 그 부분을 돌려준다. 없으면 null.
 * @param {string} line
 * @returns {string | null}
 */
export function findUserFolderPath(line) {
  const found = findInLine(line)
  if (found !== null) return found
  const decoded = decodePathMarks(line)
  return decoded === line ? null : findInLine(decoded)
}

/**
 * JSON 의 빗금 이스케이프(\\/)를 풀고, file 주소 안의 퍼센트 인코딩을 푼다.
 * 호스트를 적은 file://localhost/ 는 file:/// 와 같다.
 * 문자열 이스케이프 \n, \t, \r 는 공백으로 바꾼다. 여러 줄 출력은 그 바로 뒤에 경로를 둔다.
 * VS Code 는 윈도 경로를 file:///c%3A/... 로 적는다. 웹 주소 질의의 %2FUsers%2F... 는 풀지
 * 않는다. 그래서 file 주소 밖에서 빗금만 인코딩한 꼴(?path=C:%5CUsers%5C...)은 놓친다.
 */
function decodePathMarks(line) {
  return (
    line
      // 역슬래시가 홀수 개일 때만 마지막 하나가 이스케이프를 연다. 경로 마디인
      // \Users, /Users 바로 뒤는 이름 마디(\Users\name)라 풀지 않는다. 풀면 자리표시 이름이 지워져 그 아래 AppData 가 걸린다.
      .replace(
        /(?<!\\)(?<![\\/][Uu][Ss][Ee][Rr][Ss])(\\+)[ntr]/g,
        (run, slashes) =>
          slashes.length % 2 === 1 ? `${slashes.slice(1)} ` : run
      )
      .replaceAll("\\/", "/")
      .replace(/(?<![\w+.-])file:\/\/localhost\//gi, "file:///")
      // VS Code 가 터미널과 에디터에 내는 파일 링크.
      .replace(/(?<![\w+.-])vscode(?:-insiders)?:\/\/file\//gi, "file:///")
      .replace(/file:[^\s"'<>`|]*/gi, decodeFileUrl)
  )
}

// 한글 같은 계정 이름도 인코딩되므로 주소 전체를 푼다. 깨진 인코딩이면 경로 기호만 푼다.
function decodeFileUrl(url) {
  try {
    return decodeURIComponent(url)
  } catch {
    return url
      .replace(/%3A/gi, ":")
      .replace(/%2F/gi, "/")
      .replace(/%5C/gi, "\\")
  }
}

function findInLine(line) {
  for (const pattern of USER_FOLDER_PATTERNS) {
    const match = pattern.exec(line)
    if (match) return match[0]
  }
  const urls = [...line.matchAll(URL_PATTERN)].map((u) => [
    u.index,
    u.index + u[0].length,
  ])
  for (const match of line.matchAll(APPDATA_PATTERN)) {
    const inUrl = urls.some(
      ([start, end]) => match.index >= start && match.index < end
    )
    const owner = USERS_SEGMENT_BEFORE.exec(line.slice(0, match.index))
    const before = line.slice(0, match.index)
    const placeholder =
      (owner !== null && !WHOLE_NAME.test(owner[1])) ||
      HOME_VARIABLE_BEFORE.test(before)
    if (!inUrl && !placeholder) return match[0]
  }
  return null
}

/** git log 출력에서 커밋이 시작하는 줄의 머리. diff 의 내용 줄은 +, -, 공백, \ 로 시작해 겹치지 않는다. */
export const COMMIT_MARK = "\x1e"

/**
 * 덩이 머리 `@@ -옛 시작[,줄 수] +새 시작[,줄 수] @@`. 새 시작이 더한 첫 줄의 번호다.
 * 합치기 커밋의 결합 diff(--cc)는 부모마다 `-옛 시작` 이 붙고 `@` 가 부모 수보다 하나 많다.
 */
const HUNK_HEADER = /^(@{2,}) (?:-\d+(?:,\d+)? )+\+(\d+)(?:,\d+)? \1/

/**
 * `git log --format=<COMMIT_MARK>%H %s -p --cc --unified=0` 출력에서 커밋마다 더한 줄을 뽑는다.
 * @param {string} log
 * @returns {{ commit: string, subject: string, file: string, line: number, text: string }[]}
 */
export function parseAddedLines(log) {
  const added = []
  let commit = ""
  let subject = ""
  let file = null
  let nextLine = 0
  let inHunk = false
  // 줄 머리에서 부모마다 한 칸씩 쓰는 표시의 칸 수. 보통 커밋은 1, 합치기 커밋은 부모 수.
  let parents = 1
  for (const raw of log.split("\n")) {
    if (raw.startsWith(COMMIT_MARK)) {
      const head = raw.slice(COMMIT_MARK.length)
      const space = head.indexOf(" ")
      commit = space === -1 ? head : head.slice(0, space)
      subject = space === -1 ? "" : head.slice(space + 1)
      file = null
      inHunk = false
      continue
    }
    if (raw.startsWith("diff ")) {
      file = null
      inHunk = false
      continue
    }
    const hunk = HUNK_HEADER.exec(raw)
    if (hunk) {
      inHunk = true
      parents = hunk[1].length - 1
      nextLine = Number(hunk[2])
      continue
    }
    if (!inHunk) {
      if (raw.startsWith("+++ ")) file = targetPath(raw.slice(4))
      continue
    }
    // "\ No newline at end of file" 은 앞 줄에 붙는 표시라 줄 번호를 세지 않는다.
    if (raw.startsWith("\\")) continue
    const marks = raw.slice(0, parents)
    // "-" 가 든 줄은 결과에 없는 줄이다. 결과에 있는 줄 가운데 모든 부모에 대해 "+" 인 줄만
    // 이 커밋이 새로 쓴 줄이다. 한쪽 부모에서 온 줄은 그 부모의 커밋에서 본다.
    if (file === null || marks.includes("-") || marks.length < parents) continue
    if (/^\+*$/.test(marks)) {
      added.push({
        commit,
        subject,
        file,
        line: nextLine,
        text: raw.slice(parents).replace(/\r$/, ""),
      })
    }
    nextLine += 1
  }
  return added
}

/**
 * git log -p 에서 내용 줄 없이 바이너리로 나온 파일. 지운 파일은 뺀다. 윈도 PowerShell 5.1 의
 * > 와 Out-File 은 UTF-16 으로 쓰는데, git 은 NUL 바이트 때문에 그 글 파일을 바이너리로 본다.
 * @param {string} log
 * @returns {{ commit: string, subject: string, file: string }[]}
 */
export function parseBinaryFiles(log) {
  const files = []
  let commit = ""
  let subject = ""
  let combinedName = null
  for (const raw of log.split("\n")) {
    if (raw.startsWith(COMMIT_MARK)) {
      const head = raw.slice(COMMIT_MARK.length)
      const space = head.indexOf(" ")
      commit = space === -1 ? head : head.slice(0, space)
      subject = space === -1 ? "" : head.slice(space + 1)
      combinedName = null
      continue
    }
    if (raw.startsWith("diff --cc ")) {
      // 합치기 커밋의 머리는 a/, b/ 없이 이름만 적는다.
      combinedName = targetPath(raw.slice("diff --cc ".length), "")
      continue
    }
    if (raw.startsWith("diff ")) {
      combinedName = null
      continue
    }
    // 합치기 커밋은 이름 없이 "Binary files differ" 만 낸다.
    const file =
      raw === "Binary files differ" ? combinedName : binaryTarget(raw)
    if (file) files.push({ commit, subject, file })
  }
  return files
}

// "Binary files <앞> and <뒤> differ" 의 뒤 이름. 이름에 " and " 가 들 수 있으므로 이름을 바꾸지
// 않는 출력(--no-renames)에서 앞뒤 이름이 같아지는 자리로 가른다.
function binaryTarget(raw) {
  const match = /^Binary files (.+) differ$/.exec(raw)
  if (!match) return null
  const inner = match[1]
  for (
    let at = inner.indexOf(" and ");
    at !== -1;
    at = inner.indexOf(" and ", at + 1)
  ) {
    const before = inner.slice(0, at)
    const after = inner.slice(at + " and ".length)
    if (
      before === "/dev/null" ||
      targetPath(before, "a/") === targetPath(after)
    ) {
      return targetPath(after)
    }
  }
  return null
}

/**
 * BOM 으로 시작하는 UTF-16 내용의 줄 가운데 어느 부모에도 없던 줄. BOM 이 없으면 빈 목록이다.
 * @param {Buffer} blob
 * @param {Buffer[]} parents
 * @returns {{ line: number, text: string }[]}
 */
export function newUtf16Lines(blob, parents) {
  const lines = utf16Lines(blob)
  if (lines === null) return []
  const before = parents.map(
    (parent) =>
      new Set(utf16Lines(parent) ?? textLines(parent.toString("utf8")))
  )
  return lines.flatMap((text, index) =>
    before.some((seen) => seen.has(text)) ? [] : [{ line: index + 1, text }]
  )
}

function utf16Lines(blob) {
  if (blob[0] === 0xff && blob[1] === 0xfe) {
    return textLines(blob.subarray(2).toString("utf16le"))
  }
  if (blob[0] === 0xfe && blob[1] === 0xff) {
    const body = Buffer.from(blob.subarray(2, 2 + ((blob.length - 2) & ~1)))
    return textLines(body.swap16().toString("utf16le"))
  }
  return null
}

function textLines(text) {
  const lines = text.split(/\r?\n/)
  if (lines.at(-1) === "") lines.pop()
  return lines
}

/** `+++ b/경로` 의 경로. 지운 파일(/dev/null)은 null. */
function targetPath(spec, prefix = "b/") {
  // 이름에 공백이 든 파일은 git 이 머리 끝에 탭을 붙인다.
  const bare = spec.replace(/\t$/, "")
  const unquoted =
    bare.startsWith('"') && bare.endsWith('"')
      ? unquoteC(bare.slice(1, -1))
      : bare
  if (unquoted === "/dev/null") return null
  return unquoted.startsWith(prefix) ? unquoted.slice(prefix.length) : unquoted
}

// 따옴표, 역슬래시, 제어 문자가 든 파일 이름을 git 은 C 문자열처럼 감싸고 이스케이프한다.
// 8진 이스케이프는 UTF-8 바이트 하나씩이므로 바이트로 모아 푼다.
const C_ESCAPES = {
  a: 7,
  b: 8,
  t: 9,
  n: 10,
  v: 11,
  f: 12,
  r: 13,
  '"': 34,
  "\\": 92,
}
function unquoteC(text) {
  const bytes = []
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch !== "\\") {
      bytes.push(...Buffer.from(ch, "utf8"))
      continue
    }
    const next = text[i + 1]
    const octal = /^[0-7]{3}/.exec(text.slice(i + 1))
    if (octal) {
      bytes.push(parseInt(octal[0], 8))
      i += 3
    } else if (next in C_ESCAPES) {
      bytes.push(C_ESCAPES[next])
      i += 1
    } else {
      bytes.push(92)
    }
  }
  return Buffer.from(bytes).toString("utf8")
}

const ZERO_SHA = /^0+$/

/**
 * pre-push 훅이 표준 입력으로 받는 줄(`<로컬 ref> <로컬 sha> <원격 ref> <원격 sha>`)에서
 * 가지마다 올라갈 커밋을 고르는 git rev-list 인자를 낸다.
 * 어느 원격이든 추적 가지에 이미 있는 커밋은 다시 보지 않는다. 그 원격이 비공개여도 같다.
 * @param {string} stdin
 * @param {(sha: string) => boolean} hasCommit 원격 끝 커밋이 로컬에 있는지
 * @returns {{ ref: string, revs: string[] }[]}
 */
export function pushRanges(stdin, hasCommit) {
  const ranges = []
  for (const line of stdin.split(/\r?\n/)) {
    const [localRef, localSha, , remoteSha] = line.trim().split(/\s+/)
    if (!localSha || !remoteSha || ZERO_SHA.test(localSha)) continue
    const revs =
      ZERO_SHA.test(remoteSha) || !hasCommit(remoteSha)
        ? [localSha, "--not", "--remotes"]
        : [localSha, `^${remoteSha}`, "--not", "--remotes"]
    ranges.push({ ref: localRef, revs })
  }
  return ranges
}

/**
 * 더한 줄 가운데 사용자 폴더 경로가 든 것을 걸린 부분과 함께 낸다.
 * @param {ReturnType<typeof parseAddedLines>} addedLines
 */
export function findOffendingLines(addedLines) {
  // 한 번에 올리는 가지 둘이 같은 커밋을 나눠 가지면 같은 줄이 두 번 온다.
  const seen = new Set()
  return addedLines.flatMap((added) => {
    const found = findUserFolderPath(added.text)
    const key = `${added.commit}\0${added.file}\0${added.line}`
    if (found === null || seen.has(key)) return []
    seen.add(key)
    return [{ ...added, found }]
  })
}

/** @param {ReturnType<typeof findOffendingLines>} hits */
export function formatReport(hits) {
  const lines = [
    "올리기를 멈췄습니다: 올라갈 커밋이 작업한 PC 의 사용자 폴더 경로를 파일에 더합니다.",
    "공개 저장소라 한번 올라간 커밋은 가지를 지워도 받아 간 사본에 남습니다.",
    "",
  ]
  for (const hit of hits) {
    lines.push(`  ${hit.commit.slice(0, 10)} ${hit.subject}`)
    lines.push(`    ${hit.file}:${hit.line}  ${hit.found}`)
  }
  lines.push(
    "",
    "고치는 법: 그 줄에서 경로를 지우거나 저장소 기준 상대 경로로 바꾸고, 그 커밋을 다시 만듭니다.",
    "  마지막 커밋이면 고친 뒤 git commit --amend, 더 앞 커밋이면 git rebase -i 로 그 커밋을 edit 합니다.",
    "  합치기 커밋이면 git rebase -i --rebase-merges 를 쓰고, 그 merge 줄 뒤에 break 를 넣어 멈춘 곳에서 amend 합니다.",
    "  걸린 커밋이 저장소의 첫 커밋이면 git rebase -i --root 로 그 커밋을 edit 합니다.",
    "  뒤 커밋에서 지운 줄이어도 앞 커밋이 남아 있으면 이력에 실려 올라갑니다.",
    "경로가 아닌데 걸렸다면 scripts/pre-push-path-guard.test.ts 의 표에 그 줄을 더하고 판정을 고칩니다."
  )
  return lines.join("\n")
}

function git(args) {
  return execFileSync("git", ["-c", "core.quotePath=false", ...args], {
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  })
}

function commitExists(sha) {
  try {
    git(["cat-file", "-e", `${sha}^{commit}`])
    return true
  } catch {
    return false
  }
}

function addedLinesIn(revs) {
  const log = git([
    "log",
    `--format=${COMMIT_MARK}%H %s`,
    "-p",
    "--unified=0",
    "--no-color",
    "--no-ext-diff",
    // 바이너리(속성의 binary, -diff 포함)는 --text 로 풀지 않는다. 이미지와 글꼴을 올릴 때마다
    // 큰 내용을 글로 읽게 되기 때문이다. 그래서 속성으로 바이너리가 된 글 파일은 보지 않는다.
    // 바이너리 가운데 BOM 이 있는 UTF-16 글 파일만 따로 꺼내 본다(utf16AddedLines).
    "--no-textconv",
    "--no-renames",
    // diff.noprefix, diff.mnemonicPrefix 설정이 있어도 이름 앞머리를 a/, b/ 로 고정한다.
    "--src-prefix=a/",
    "--dst-prefix=b/",
    "--cc",
    // log.showRoot=false 설정이 있어도 첫 커밋의 내용을 빠뜨리지 않는다.
    "--root",
    ...revs,
    "--",
  ])
  return [...parseAddedLines(log), ...utf16AddedLines(log)]
}

// 바이너리로 나온 파일 가운데 UTF-16 글 파일의 새 줄.
function utf16AddedLines(log) {
  return parseBinaryFiles(log).flatMap(({ commit, subject, file }) => {
    const blob = blobAt(commit, file)
    if (blob === null) return []
    const parents = git(["rev-list", "--parents", "-n", "1", commit])
      .trim()
      .split(" ")
      .slice(1)
    const before = parents
      .map((parent) => blobAt(parent, file))
      .filter((parentBlob) => parentBlob !== null)
    return newUtf16Lines(blob, before).map(({ line, text }) => ({
      commit,
      subject,
      file,
      line,
      text,
    }))
  })
}

function blobAt(rev, file) {
  try {
    return execFileSync("git", ["cat-file", "blob", `${rev}:${file}`], {
      maxBuffer: 1024 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    })
  } catch {
    return null // 그 커밋에 없는 파일이다.
  }
}

/**
 * 올라갈 가지 전부의 더한 줄을 모아 걸린 줄을 낸다. 가지마다 따로 거르면 두 가지가 나눠 가진
 * 커밋의 줄이 두 번 나오므로, 모은 뒤 한 번에 거른다.
 * @param {string} stdin
 * @param {{ hasCommit: (sha: string) => boolean,
 *   addedLinesIn: (revs: string[]) => ReturnType<typeof parseAddedLines> }} git
 */
export function scanPush(stdin, { hasCommit, addedLinesIn: readAdded }) {
  const added = pushRanges(stdin, hasCommit).flatMap(({ revs }) =>
    readAdded(revs)
  )
  return findOffendingLines(added)
}

function main() {
  const stdin = readFileSync(0, "utf8")
  let hits
  try {
    hits = scanPush(stdin, { hasCommit: commitExists, addedLinesIn })
  } catch (error) {
    console.error("사용자 폴더 경로 검사를 돌리지 못해 올리기를 멈췄습니다.")
    console.error(String(error instanceof Error ? error.message : error))
    console.error(
      "검사 없이 올려야 하면 원인을 확인한 뒤 git push --no-verify 로 올립니다."
    )
    return 1
  }
  if (hits.length === 0) return 0
  console.error(formatReport(hits))
  return 1
}

/**
 * 이 파일이 node 로 직접 실행됐는지. 훅이 넘긴 경로는 링크나 정션을 거칠 수 있고
 * import.meta.url 은 실제 경로라, 둘 다 실제 경로로 풀어 비교한다. 틀리게 false 가 나면
 * 검사가 말없이 건너뛰어진다.
 * @param {string | undefined} argvPath
 * @returns {boolean}
 */
export function isEntryScript(argvPath) {
  if (!argvPath) return false
  const run = actualPath(argvPath)
  const self = actualPath(fileURLToPath(import.meta.url))
  return process.platform === "win32"
    ? run.toLowerCase() === self.toLowerCase()
    : run === self
}

// 실제 경로로 풀지 못하는 드라이브(일부 가상, 네트워크 드라이브)에서는 글자 그대로의
// 절대 경로로 비교한다.
function actualPath(path) {
  try {
    return realpathSync.native(path)
  } catch {
    return resolve(path)
  }
}

if (isEntryScript(process.argv[1])) {
  process.exitCode = main()
}
