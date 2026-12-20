// Board prep, research digest: the value ledger spelled out as Markdown for the
// research agent, which reads it in its own field after the board and before
// the crawl corpus. One block per entry, each with its grade and a `Source:`
// line, so the agent cites the block's public address the way it cites a
// corpus page and never mistakes an observed value for a published one.

import type { LedgerEntry } from "./ledger"

/** The file the digest is written to, at the root of the entry cache. */
export const DIGEST_FILE = "research-digest.md"

// The reference ledger keeps the grade name of the run it came from; the
// digest speaks the four grades of the spec only.
const gradeOf = (grade: string) => (grade === "관측(미발행)" ? "관측" : grade)

// One line per field: a break inside a value would end the block's line.
const flat = (text: string) => text.replace(/\s*\n\s*/g, " ").trim()

// A code span wide enough for the backticks inside it.
function code(text: string): string {
  const value = flat(text)
  const longest = Math.max(
    0,
    ...[...value.matchAll(/`+/g)].map((m) => m[0].length)
  )
  const fence = "`".repeat(longest + 1)
  return `${fence}${value}${fence}`
}

function block(e: LedgerEntry): string {
  const lines = [
    `### ${flat(e.label)} (${code(e.key)})`,
    "",
    `- 등급: ${gradeOf(e.grade)}`,
    `- 층: ${e.layer}`,
    `- 값: ${code(e.value)}`,
  ]
  const props = Object.entries(e.props ?? {})
  if (props.length > 0)
    lines.push(
      `- 속성: ${props.map(([k, v]) => `${flat(k)} ${code(v)}`).join(", ")}`
    )
  lines.push(`- 쓰임: ${flat(e.usage)}`)
  if (e.count) lines.push(`- 빈도: ${flat(e.count)}`)
  if (e.detail) lines.push(`- 설명: ${flat(e.detail)}`)
  lines.push(`- 근거 id: ${e.ids.map(code).join(", ")}`)
  lines.push(`Source: ${e.source_url}`)
  return lines.join("\n")
}

const HEAD = [
  "# 조사 묶음 (값 정본을 글로 펼친 것)",
  "",
  "보드 준비가 적은 값 정본을 조사 에이전트가 읽도록 펼쳤다. 크롤 코퍼스가 아니다. 브랜드 발행물을 옮긴 글이 아니라,",
  "값마다 등급(발행, 관측, 스크린샷 판독, 미확인)이 붙은 조사 결과다. 관측 값은 화면에서 잰 것이라 브랜드가 붙인 이름이",
  "아니다. 블록의 값을 쓸 때는 그 블록의 `Source:` 주소를 `## Sources` 에 번호로 올려 `[src:N]` 으로 달고, 등급을 함께 적는다.",
]

/** The digest of a merged ledger: blocks grouped by section, in ledger order. */
export function buildResearchDigest(ledger: {
  entries: Array<LedgerEntry>
}): string {
  const sections = new Map<string, Array<LedgerEntry>>()
  for (const e of ledger.entries) {
    const list = sections.get(e.section) ?? []
    list.push(e)
    sections.set(e.section, list)
  }
  const body = [...sections].map(([section, entries]) =>
    [`## ${section}`, "", ...entries.map((e) => `${block(e)}\n`)].join("\n")
  )
  return `${[...HEAD, "", ...body].join("\n").trimEnd()}\n`
}
