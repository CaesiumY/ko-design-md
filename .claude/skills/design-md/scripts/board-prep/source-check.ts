// The check of a finished draft against the stylesheets the screen collection
// kept (`sheets.ts`): which lines say a value is not known, and whether every
// one of them was looked up in the originals. Pure, so the CLI
// (`source-check.ts` one folder up) only reads and writes files.
//
// The script gathers the lines and holds the answers; the main session looks
// each line up and writes its answer. Whether a rule is the one a line speaks
// of is a judgment, so the script only holds an answer to its evidence: the
// rule stands in a kept original, and the value stands in the rule.

import { createHash } from "node:crypto"
import { splitFrontmatter } from "../../../../../src/lib/frontmatter-fence"
import type { SheetRow } from "./sheets"

/** The lines and their answers, relative to the entry cache. */
export const CHECK_FILE = "board-prep/source-check.json"
/** The values found, shaped as a review the draft author reads. */
export const RETURN_FILE = "review-source.json"

/** The marks the draft author is told to write; `design-md-author.md` lists them. */
export const AUTHOR_MARKS = [
  "가정",
  "확인되지 않음",
  "관측되지 않음",
  "≈",
] as const

// Every wording read as "this value is not known", the author's marks and the
// ones drafts slip into. What a brand did not publish (발행되지 않았다,
// 공개되지 않았다) is no mark: that is about its documents, and a stylesheet
// cannot answer it. 가정 is also a household, so it counts only as a verb or
// standing alone beside punctuation.
const MARKS: ReadonlyArray<RegExp> = [
  /≈/,
  /추정/,
  /(?<![가-힣])가정(?=$|[)\].,:;|`(]|값|이다|이며|했|하였|한(?![가-힣])|한다|으로)/,
  /확인(?:되지|하지)(?:는|도)?\s*(?:않|못)|확인할\s*수\s*없/,
  /(?:관측|관찰|발견|측정|조사|추출|특정)(?:되지|하지)(?:는|도)?\s*(?:않|못)/,
  /(?:찾지|재지|얻지|읽지|열어\s*보지)(?:는|도)?\s*못/,
  /(?:드러나|잡히)지(?:는|도)?\s*않/,
  /미확인|미관측|미측정/,
  /알\s*수\s*없|모른다/,
  /\bno (?:published|public|observed)\b|\bnot (?:observed|confirmed|surfaced)\b/i,
]
const isMarked = (text: string) => MARKS.some((mark) => mark.test(text))

// The section that lists what is not known: each of its items counts with or
// without a mark. A package token whose key is undecided is listed there too,
// and its value is known.
const GAPS = "## Known Gaps"
const UNDECIDED_KEY = "키 미정(패키지 컴포넌트 토큰)"

export interface MarkedLine {
  /** Where its text starts in the draft, from 1. */
  line: number
  /** The `## ` heading it stands under, or `frontmatter`. */
  section: string
  text: string
}

const FRONTMATTER = "frontmatter"

const FENCE = /^\s*(`{3,}|~{3,})/
const ITEM = /^\s*(?:[-*+]|\d+[.)])\s/

/**
 * The draft's lines that say a value is not known: a line of the frontmatter,
 * of a fence or of a table, a list item, or a sentence of a paragraph, with
 * wrapped lines joined. Equal lines of one section are listed once.
 */
export function markedLines(draft: string): Array<MarkedLine> {
  const lines = draft.split(/\r?\n/)
  const found = new Map<string, MarkedLine>()
  let section = ""
  let fence: string | null = null
  // The paragraph or list item being joined, with where each part starts.
  let open: {
    item: boolean
    parts: Array<{ line: number; text: string }>
  } | null = null

  const add = (line: number, text: string) => {
    if (text.includes(UNDECIDED_KEY)) return
    if (!isMarked(text) && !(section === GAPS && ITEM.test(text))) return
    const key = lineKey({ section, text })
    if (!found.has(key)) found.set(key, { line, section, text })
  }
  const close = () => {
    if (!open) return
    const { item, parts } = open
    open = null
    const whole = parts.map((part) => part.text).join(" ")
    if (item) return add(parts[0]?.line ?? 0, whole)
    let from = 0
    for (const sentence of whole.split(/(?<=[.!?])\s+/)) {
      const at = whole.indexOf(sentence, from)
      from = at + sentence.length
      // The part the sentence starts in.
      let offset = 0
      let line = parts[0]?.line ?? 0
      for (const part of parts) {
        if (offset > at) break
        line = part.line
        offset += part.text.length + 1
      }
      add(line, sentence)
    }
  }

  const front = splitFrontmatter(draft)?.frontmatter
  // The index of the line that closes the frontmatter; -1 without one.
  const frontEnd = front === undefined ? -1 : front.split("\n").length + 1
  lines.forEach((raw, i) => {
    const line = i + 1
    const text = raw.trim()
    if (i <= frontEnd) {
      section = i < frontEnd ? FRONTMATTER : ""
      add(line, text)
      return
    }
    const mark = FENCE.exec(raw)?.[1]
    if (fence !== null) {
      if (mark?.startsWith(fence) && text === mark) fence = null
      else add(line, text)
      return
    }
    if (mark !== undefined) {
      close()
      fence = mark
      return
    }
    if (text === "" || /^#{1,6}\s/.test(text) || text.startsWith("|")) {
      close()
      if (text.startsWith("## ")) section = text
      if (text !== "") add(line, text)
      return
    }
    if (ITEM.test(raw)) close()
    open ??= { item: ITEM.test(raw), parts: [] }
    open.parts.push({ line, text })
  })
  close()
  return [...found.values()]
}

const lineKey = ({ section, text }: Pick<MarkedLine, "section" | "text">) =>
  JSON.stringify([section, text])

export const RESULTS = ["찾음", "없음", "읽지 못함"] as const
export type Result = (typeof RESULTS)[number]

/** One value of a line, as an original has it. */
export interface Evidence {
  /** The value as the rule writes it. */
  value: string
  /** The rule or the part of it that holds the value, copied. */
  rule: string
  /** The kept original it stands in, relative to the entry cache. */
  file: string
}

export interface CheckLine extends MarkedLine {
  /** Empty until the main session looked the line up. */
  result: Result | ""
  /** For 찾음, every value of the line the originals have. */
  found: Array<Evidence>
  /** Why, for 읽지 못함; free for the others. */
  note: string
}

/** One kept original: the addresses it was served at and the pages it is of. */
export interface Original {
  file: string
  urls: Array<string>
  pages: Array<string>
}

export interface Unread {
  page: string
  url: string
  error: string
}

export interface Originals {
  sheets: Array<Original>
  unread: Array<Unread>
}

export interface CheckFile extends Originals {
  lines: Array<CheckLine>
}

/**
 * The originals the finished pages' records name, and what they say could not
 * be read. A record made before stylesheets were kept names none, which is not
 * the same as a page without one.
 */
export function sheetsOfRecords(
  records: Array<{ requested_url: string; stylesheets?: Array<unknown> }>
): Originals {
  const sheets = new Map<string, Original>()
  const unread: Array<Unread> = []
  for (const { requested_url: page, stylesheets } of records) {
    if (!stylesheets) {
      unread.push({
        page,
        url: page,
        error: "collected before stylesheets were kept",
      })
      continue
    }
    for (const row of stylesheets as Array<SheetRow>) {
      if ("error" in row) {
        unread.push({ page, url: row.url, error: row.error })
        continue
      }
      const sheet = sheets.get(row.file) ?? {
        file: row.file,
        urls: [],
        pages: [],
      }
      if (!sheet.urls.includes(row.url)) sheet.urls.push(row.url)
      if (!sheet.pages.includes(page)) sheet.pages.push(page)
      sheets.set(row.file, sheet)
    }
  }
  return { sheets: [...sheets.values()], unread }
}

const NO_ORIGINALS = "저장한 스타일시트 원본이 없다"

/**
 * The file to fill in for this draft. A line an earlier file (`before`)
 * already answered keeps its answer, unless the originals are other ones now
 * and the answer was that they do not have the value.
 */
export function checkFile(
  draft: string,
  originals: Originals,
  before: Pick<CheckFile, "lines" | "sheets"> | null
): CheckFile {
  const filesOf = (sheets: Array<Original>) =>
    JSON.stringify(sheets.map((sheet) => sheet.file).sort())
  const sameOriginals =
    before !== null && filesOf(before.sheets) === filesOf(originals.sheets)
  const answered = new Map(
    before?.lines
      .filter((line) => sameOriginals || line.result === "찾음")
      .map((line) => [lineKey(line), line])
  )
  const blank = (): Pick<CheckLine, "result" | "found" | "note"> =>
    originals.sheets.length === 0
      ? { result: "읽지 못함", found: [], note: NO_ORIGINALS }
      : { result: "", found: [], note: "" }
  return {
    ...originals,
    lines: markedLines(draft).map((line) => {
      const { result, found, note } = answered.get(lineKey(line)) ?? blank()
      return { ...line, result, found, note }
    }),
  }
}

export interface JudgeInput {
  draft: string
  originals: Originals
  /** A kept original's text, or null when the file is gone. */
  sheetText: (file: string) => string | null
  /** `draft_sha256` of the review the check last sent back; null for none. */
  returnedFor: string | null
}

export interface Judgment {
  /**
   * `blocked`: a line is not answered, or its answer does not hold. `fix`: the
   * draft goes back to its author with the values found. `go-on`: the draft
   * may be shown for approval.
   */
  step: "blocked" | "fix" | "go-on"
  problems: Array<string>
  /** The draft's lines whose value the originals have. */
  found: Array<CheckLine>
  /** The draft's lines whose originals could not be read. */
  unread: Array<CheckLine>
}

export const draftHash = (draft: string): string =>
  createHash("sha256").update(draft).digest("hex")

// Minified and written-out CSS differ in white space and in the case of a hex.
const squash = (text: string) => text.replace(/\s+/g, "").toLowerCase()

const isText = (v: unknown): v is string =>
  typeof v === "string" && v.trim() !== ""

function evidenceProblem(
  given: Partial<Evidence> | null,
  { originals, sheetText }: JudgeInput
): string | null {
  if (!isText(given?.value) || !isText(given.rule) || !isText(given.file))
    return "found needs value, rule and file"
  const { value, rule, file } = given
  if (!originals.sheets.some((sheet) => sheet.file === file))
    return `${file} is not a kept original`
  const text = sheetText(file)
  if (text === null) return `${file} is gone from the cache`
  if (!squash(text).includes(squash(rule)))
    return `${file} does not hold the rule ${rule}`
  if (!squash(rule).includes(squash(value)))
    return `the rule ${rule} does not hold the value ${value}`
  return null
}

function answerProblem(line: CheckLine, input: JudgeInput): string | null {
  switch (line.result) {
    case "찾음": {
      const found: unknown = line.found
      if (!Array.isArray(found) || found.length === 0)
        return "찾음 needs the values in found"
      for (const given of found as Array<Partial<Evidence> | null>) {
        const problem = evidenceProblem(given, input)
        if (problem !== null) return problem
      }
      return null
    }
    case "읽지 못함": {
      const { sheets, unread } = input.originals
      if (sheets.length > 0 && unread.length === 0)
        return "every original was read; answer 찾음 or 없음"
      return isText(line.note) ? null : "읽지 못함 needs its reason in note"
    }
    case "없음":
      return null
    case "":
      return "no result"
    default:
      return `result must be ${RESULTS.join(", ")}`
  }
}

/** Whether the draft may go on to approval, judged on the file as filled in. */
export function judge(
  file: Pick<CheckFile, "lines">,
  input: JudgeInput
): Judgment {
  const answers = new Map(file.lines.map((line) => [lineKey(line), line]))
  const problems: Array<string> = []
  const lines: Array<CheckLine> = []
  // Read off the draft again, so a line missing from the file is seen.
  for (const marked of markedLines(input.draft)) {
    const answer = answers.get(lineKey(marked))
    const problem = answer
      ? answerProblem(answer, input)
      : "not listed; call list again"
    if (problem !== null)
      problems.push(`line ${marked.line} "${marked.text}": ${problem}`)
    if (answer) lines.push({ ...answer, line: marked.line })
  }
  const found = lines.filter((line) => line.result === "찾음")
  const unread = lines.filter((line) => line.result === "읽지 못함")
  // One return: a later draft with a value still found is shown, not sent back.
  const mayReturn =
    input.returnedFor === null || input.returnedFor === draftHash(input.draft)
  const step =
    problems.length > 0
      ? "blocked"
      : found.length > 0 && mayReturn
        ? "fix"
        : "go-on"
  return { step, problems, found, unread }
}

/** The found values as the review the draft author revises by. */
export function returnReview(
  draft: string,
  found: Array<CheckLine>,
  { sheets }: Originals
) {
  const pagesOf = (file: string) =>
    sheets.find((sheet) => sheet.file === file)?.pages ?? []
  return {
    passed: false,
    draft_sha256: draftHash(draft),
    issues: found.map((line) => ({
      severity: "block" as const,
      section: line.section,
      fix: [
        `Line ${line.line} says "${line.text}", but the site's own stylesheet has it.`,
        ...line.found.map(
          ({ value, rule, file }) =>
            `Value \`${value}\` in the rule \`${rule}\` (${file}), served with ${pagesOf(file).join(", ")}.`
        ),
        ...(isText(line.note) ? [`Note: ${line.note}`] : []),
        "Write the value and drop the mark on what it settles; keep the mark on what is still not known.",
      ].join(" "),
    })),
    verdict: `${found.length} lines say a value is not known that the kept stylesheets have`,
  }
}
