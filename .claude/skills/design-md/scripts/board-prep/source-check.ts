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
// cannot answer it; the English "no published" stays in, as the author writes
// it for any gap. 가정 is also a household, so it counts as a verb (but for
// 가정하지, which denies one), before 이다 or standing alone, which takes in
// "가정 간편식" too, and not before a particle such as 의 or 에서.
const MARKS: ReadonlyArray<RegExp> = [
  /≈/,
  /추정|판독|캡처에서|공개\s*출처\s*없/,
  /(?<![가-힣])가정(?=$|[^가-힣]|값|치|으로|이[가-힣]|[인일임입]|하(?!지(?!만))|[한할함합해했]|[되된될됨됐돼])/,
  /확인(?:되|하)(?:지는|지도|지|진)\s*(?:않|못)|확인할\s*수\s*없/,
  /(?:관측|관찰|발견|측정|조사|추출|특정)(?:되|하)(?:지는|지도|지|진)\s*(?:않|못)/,
  /(?:찾지|재지|얻지|읽지|열어\s*보지)(?:는|도)?\s*못/,
  /(?:드러나|잡히)지(?:는|도)?\s*않/,
  /(?:확인|관측|측정)(?:이|은)?\s*(?:안|못)\s*[되된될됨됐돼하한할함해했]|확인\s*불가/,
  /미확인|미관측|미측정/,
  /알\s*수\s*없|모른다|모름|불명|확실(?:하지|치)\s*않/,
  /\bno (?:published|public|observed)\b|\bnot (?:observed|confirmed|surfaced)\b/i,
]
// A colour written beside its conversion, `#00508F` (≈ `oklch(…)`), as the
// catalog asks, or a token with nothing but its hex after it: there ≈ is about
// the rounding, not the value.
const CONVERTED =
  /oklch\([^)]*\)[`*)]*\s*[#(]?\s*≈\s*`?#[0-9a-f]{3,8}[`)]*$|(?:#[0-9a-f]{3,8}|\b(?:rgb|hsl)a?\([^)]*\))[`*)]*\s*\(?\s*≈\s*`?oklch\([^)]*\)/gi
const isMarked = (text: string) => {
  const said = text.replace(CONVERTED, "")
  return MARKS.some((mark) => mark.test(said))
}

// The section that lists what is not known: each of its items counts with or
// without a mark. A package token whose key is undecided is listed there too,
// and its value is known; so is a colour the entry leaves out on purpose.
const GAPS = "## Known Gaps"
const UNDECIDED_KEY = "키 미정(패키지 컴포넌트 토큰)"
/** How a Known Gaps item starts that gives colours left out on purpose. */
export const OMITTED_COLOUR = "싣지 않은 색:"

export interface MarkedLine {
  /** Where its text starts in the draft, from 1. */
  line: number
  /** The `## ` heading it stands under, or `frontmatter`. */
  section: string
  /**
   * The `###` heading it stands under, or in the frontmatter the line that
   * opens its map; empty for neither. Two parts often say the same words.
   */
  part: string
  text: string
}

const FRONTMATTER = "frontmatter"

const FENCE = /^\s*(`{3,}|~{3,})/
const ITEM = /^\s*(?:[-*+]|\d+[.)])\s/

/**
 * The draft's lines that say a value is not known: a line of the frontmatter,
 * of a fence or of a table, a list item, or a sentence of a paragraph, with
 * wrapped lines joined.
 */
export function markedLines(draft: string): Array<MarkedLine> {
  const lines = draft.split(/\r?\n/)
  const found: Array<MarkedLine> = []
  let section = ""
  let part = ""
  let fence: string | null = null
  // The paragraph or list item being joined, with where each part starts.
  let open: {
    item: boolean
    parts: Array<{ line: number; text: string }>
  } | null = null

  const add = (line: number, text: string) => {
    if (text.includes(UNDECIDED_KEY)) return
    const isGap =
      section === GAPS &&
      ITEM.test(text) &&
      !text.replace(ITEM, "").startsWith(OMITTED_COLOUR)
    if (!isMarked(text) && !isGap) return
    found.push({ line, section, part, text })
  }
  const close = () => {
    if (!open) return
    const { item, parts } = open
    open = null
    const whole = parts.map((piece) => piece.text).join(" ")
    if (item) return add(parts[0]?.line ?? 0, whole)
    let from = 0
    for (const sentence of whole.split(/(?<=[.!?])\s+/)) {
      const at = whole.indexOf(sentence, from)
      from = at + sentence.length
      // The line the sentence starts in.
      let offset = 0
      let line = parts[0]?.line ?? 0
      for (const piece of parts) {
        if (offset > at) break
        line = piece.line
        offset += piece.text.length + 1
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
      if (/^[^\s#][^:]*:\s*(?:#.*)?$/.test(text)) part = text
      if (i === frontEnd) part = ""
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
      if (text.startsWith("## ")) {
        section = text
        part = ""
      } else if (text.startsWith("### ")) part = text
      if (text !== "") add(line, text)
      return
    }
    if (ITEM.test(raw)) close()
    open ??= { item: ITEM.test(raw), parts: [] }
    open.parts.push({ line, text })
  })
  close()
  return found
}

/**
 * The answer to each of these lines: the one an answered line with the same
 * place and words has. Equal lines pair up in order, and only while there are
 * as many as were answered, or one could take the answer of another.
 */
function answersTo(
  lines: Array<MarkedLine>,
  answered: Array<CheckLine>
): Array<CheckLine | undefined> {
  const grouped = <T extends MarkedLine>(all: Array<T>) => {
    const groups = new Map<string, Array<T>>()
    for (const line of all) {
      const key = JSON.stringify([line.section, line.part, line.text])
      groups.set(key, [...(groups.get(key) ?? []), line])
    }
    return groups
  }
  const answers = grouped(answered)
  const paired = new Map<MarkedLine, CheckLine | undefined>()
  for (const [key, same] of grouped(lines)) {
    const given = answers.get(key)
    if (given?.length === same.length)
      same.forEach((line, i) => paired.set(line, given[i]))
  }
  return lines.map((line) => paired.get(line))
}

export const RESULTS = ["찾음", "없음", "읽지 못함"] as const
export type Result = (typeof RESULTS)[number]

/** One value of a line, as an original has it. */
export interface Evidence {
  /** The value as the rule writes it. */
  value: string
  /**
   * The rule that holds the value, copied with its selector. `…` stands for
   * declarations left out of a long one.
   */
  rule: string
  /** The `@media`, `@container` or `@supports` it stands under, if any. */
  media?: string
  /** The kept original it stands in, relative to the entry cache. */
  file: string
}

export interface CheckLine extends MarkedLine {
  /** Empty until the main session looked the line up. */
  result: Result | ""
  /** For 찾음, every value of the line the originals have. */
  found: Array<Evidence>
  /** Why, for 읽지 못함; what was searched, `chosen:` or `not unknown:`, for 없음. */
  note: string
}

/** One kept original: the addresses it was served at and the pages it is of. */
export interface Original {
  file: string
  urls: Array<string>
  /** Of those, the ones that serve this very text: what a draft may cite. */
  published: Array<string>
  pages: Array<string>
  /** The `media` attributes it was linked with, when it always had one. */
  media?: Array<string>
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
  const always = new Set<string>()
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
        published: [],
        pages: [],
      }
      if (!sheet.urls.includes(row.url)) sheet.urls.push(row.url)
      if (
        row.kind === "file" &&
        /^https?:/.test(row.url) &&
        !sheet.published.includes(row.url)
      )
        sheet.published.push(row.url)
      if (!sheet.pages.includes(page)) sheet.pages.push(page)
      if (row.media === undefined) always.add(row.file)
      else sheet.media = [...new Set([...(sheet.media ?? []), row.media])]
      sheets.set(row.file, sheet)
    }
  }
  for (const file of always) delete sheets.get(file)?.media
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
  const lines = markedLines(draft)
  const answers = answersTo(lines, before?.lines ?? [])
  const blank = (): Pick<CheckLine, "result" | "found" | "note"> =>
    originals.sheets.length === 0
      ? { result: "읽지 못함", found: [], note: NO_ORIGINALS }
      : { result: "", found: [], note: "" }
  return {
    ...originals,
    lines: lines.map((line, i) => {
      const earlier = answers[i]
      const kept = sameOriginals || earlier?.result === "찾음"
      const { result, found, note } = (kept && earlier) || blank()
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
  /** Whether a reviewer has scored the draft since that review was sent. */
  reviewedSince: boolean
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

// Minified and written-out CSS differ in white space, in a last semicolon and
// in the case of a hex; a cut may be written with a semicolon beside it.
const tidy = (css: string) =>
  css
    // What a string or an escape holds is no quote, comment, brace or cut.
    .replace(
      /(\\.|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\/\*[\s\S]*?\*\//g,
      (_, kept?: string) => kept?.replace(/[{};…]|\.{3}/g, "§") ?? ""
    )
    .replace(/\.{3}/g, "…")
    .replace(/\s+/g, " ")
    .replace(/ ?([{}();:,>!…]) ?/g, "$1")
    .replace(/;+}/g, "}")
    .replace(/;*…;*/g, "…")
    .trim()
    .toLowerCase()

/** Whether the value stands in the rule whole: `8px` is not in `48px`. */
function holdsValue(rule: string, value: string): boolean {
  for (let at = rule.indexOf(value); at !== -1;) {
    const before = rule[at - 1] ?? ""
    const after = rule[at + value.length] ?? ""
    if (!/[\w.#-]/.test(before) && !/[\w.%-]/.test(after)) return true
    at = rule.indexOf(value, at + 1)
  }
  return false
}

/**
 * Where the rule stands in the text, both tidied, from its selector on. Every
 * piece around a `…` starts and ends where a declaration does, and what was
 * left out holds no brace, so it is of the same rule.
 */
function placesOf(text: string, rule: string): Array<number> {
  // A `…` at the end says only that the rule goes on.
  const [head = "", ...rest] = rule.replace(/…}?$/, "").split("…")
  if (head === "") return []
  const cut = (at: number) =>
    /[{};]/.test(text[at - 1] ?? "}") || /[{};]/.test(text[at] ?? "}")
  const next = (piece: string, from: number): number => {
    let at = text.indexOf(piece, from)
    while (at !== -1 && !(cut(at) && cut(at + piece.length)))
      at = text.indexOf(piece, at + 1)
    return at === -1 || /[{}]/.test(text.slice(from, at)) ? -1 : at
  }
  const places: Array<number> = []
  for (
    let at = text.indexOf(head);
    at !== -1;
    at = text.indexOf(head, at + 1)
  ) {
    if (!/[{},;]/.test(text[at - 1] ?? "}")) continue
    let end = at + head.length
    if (!cut(end)) continue
    const whole = rest.every((piece) => {
      const found = next(piece, end)
      end = found + piece.length
      return found !== -1
    })
    if (whole) places.push(at)
  }
  return places
}

/**
 * The `@media`, `@container` and `@supports` conditions the text at this place
 * stands under.
 */
function conditionsAt(text: string, at: number): Array<string> {
  const open: Array<string> = []
  let from = 0
  for (let i = 0; i < at; i++) {
    const c = text[i]
    if (c === "{") open.push(text.slice(from, i))
    if (c === "}") open.pop()
    if (c === "{" || c === "}" || c === ";") from = i + 1
  }
  return open.filter((prelude) =>
    /^@(?:media|container|supports)\b/.test(prelude)
  )
}

const isText = (v: unknown): v is string =>
  typeof v === "string" && v.trim() !== ""

function evidenceProblem(
  given: Partial<Evidence> | null,
  { originals, sheetText }: JudgeInput
): string | null {
  if (!isText(given?.value) || !isText(given.rule) || !isText(given.file))
    return "found needs value, rule and file"
  const { value, rule, file } = given
  const sheet = originals.sheets.find((original) => original.file === file)
  if (!sheet) return `${file} is not a kept original`
  const css = sheetText(file)
  if (css === null) return `${file} is gone from the cache`
  if (!rule.includes("{")) return `the rule ${rule} needs its selector`
  // A second rule in it would lend the first one's selector and conditions to
  // a value that stands under others.
  if (!/^[^{}]*\{[^{}]*\}?$/.test(tidy(rule)))
    return `${rule} is more than one rule; give the one that holds the value, and its @media in media`
  // Not in its selector, as `.max-[768px]` has one.
  const declared = tidy(rule).replace(/^[^{]*/, "")
  if (!holdsValue(declared, tidy(value)))
    return `the rule ${rule} does not hold the value ${value}`
  const text = tidy(css)
  const places = placesOf(text, tidy(rule))
  if (places.length === 0) return `${file} does not hold the rule ${rule}`
  const media = isText(given.media) ? tidy(given.media) : ""
  const conditions = places.map((at) => [
    ...(sheet.media ? [sheet.media.join(" or ")] : []),
    ...conditionsAt(text, at),
  ])
  // The conditions, each named, and nothing narrower beside them.
  const fits = (needed: Array<string>) => {
    let left = media
    for (const condition of needed.map(tidy)) {
      if (!left.includes(condition)) return false
      left = left.replace(condition, "")
    }
    return /^(?:[\s,;/]|and|@media)*$/.test(left)
  }
  if (conditions.some(fits)) return null
  const stands = conditions
    .map((needed) => needed.join(" ") || "no condition")
    .join(", or ")
  return `the rule ${rule} stands under ${stands}; write that in media`
}

/** Whether the note gives this address, not a longer one it starts. */
const namesAddress = (note: string, url: string) =>
  note
    .split(url)
    .slice(1)
    .some((after) => /^(?:$|[^\w/?#=&%.~-]|\.(?:\s|$))/.test(after))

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
      if (!isText(line.note)) return "읽지 못함 needs its reason in note"
      return sheets.length === 0 ||
        unread.some(({ url }) => namesAddress(line.note, url))
        ? null
        : "읽지 못함 needs in note the address, from unread, that would have it"
    }
    case "없음":
      return isText(line.note)
        ? null
        : "없음 needs in note what you searched for, or chosen: or not unknown: and why"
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
  const marked = markedLines(input.draft)
  const answers = answersTo(marked, file.lines)
  const problems: Array<string> = []
  const lines: Array<CheckLine> = []
  // Read off the draft again, so a line missing from the file is seen.
  marked.forEach(({ line, text }, i) => {
    const answer = answers[i]
    const problem = answer
      ? answerProblem(answer, input)
      : "not listed; call list again"
    if (problem !== null) problems.push(`line ${line} "${text}": ${problem}`)
    if (answer) lines.push({ ...answer, line })
  })
  const found = lines.filter((line) => line.result === "찾음")
  const unread = lines.filter((line) => line.result === "읽지 못함")
  // One return: once the author and the reviewer have had it, a value still
  // found is shown, not sent back. The same draft before that is a run that
  // stopped in between.
  const mayReturn =
    input.returnedFor === null ||
    (input.returnedFor === draftHash(input.draft) && !input.reviewedSince)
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
  // Cited by the address whose text has the value: a page that links to its
  // stylesheet does not have it.
  const source = (file: string) => {
    const sheet = sheets.find((original) => original.file === file)
    const [address] = sheet?.published ?? []
    return address === undefined
      ? `Cite the page ${sheet?.pages[0] ?? ""}, and say in its References line that the value is in a stylesheet of that page.`
      : `Cite the stylesheet ${address}.`
  }
  return {
    passed: false,
    draft_sha256: draftHash(draft),
    issues: found.map((line) => ({
      severity: "block" as const,
      section: line.section,
      fix: [
        `Line ${line.line}${line.part && ` (${line.part})`} says "${line.text}", but the site's own stylesheet has it.`,
        ...line.found.map(
          ({ value, rule, media, file }) =>
            `Value \`${value}\`${isText(media) ? `, only under \`${media}\`,` : ""} in the rule \`${rule}\` (${file}). ${source(file)}`
        ),
        ...(isText(line.note) ? [`Note: ${line.note}`] : []),
        "Write the value and drop the mark on what it settles; keep the mark on what is still not known.",
      ].join(" "),
      values: line.found.map(({ value }) => value),
    })),
    verdict: `${found.length} lines say a value is not known that the kept stylesheets have`,
  }
}

/** The values a written return review gives, one a line, for the colour table. */
export const returnedValues = (review: string): string =>
  (JSON.parse(review) as ReturnType<typeof returnReview>).issues
    .flatMap(({ values }) => values)
    .join("\n")
