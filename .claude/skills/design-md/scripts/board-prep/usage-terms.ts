// Usage terms: the record of what a brand's own terms say about using its
// logo, colours, text, pictures and fonts, read before anything is collected.
// The main session writes the rows as
// `.claude/skills/design-md/references/usage-terms.md` says; this module reads
// them, says whether collection may start, and keeps the user's answer. Pure,
// so the CLI, the collector and the tests share one reading.

import { createHash } from "node:crypto"

/** The record, at the entry cache root: later stages read it there. */
export const TERMS_FILE = "usage-terms.json"

/** Where to look. Each needs a row, a 찾지 못함 one included. */
export const TERMS_PLACES = [
  "이용약관",
  "저작권 안내",
  "상표와 CI 규정",
  "브랜드 사이트",
  "뉴스룸",
  "서체 이용 조건",
] as const

/** The mark a public institution puts on each page; owed only by one. */
export const KOGL_PLACE = "공공누리 표시"
/** The subjects whose own page carries that mark. */
export const KOGL_SUBJECTS = ["로고", "색", "서체"] as const

/** What to ask of each place. Each needs a row somewhere. */
export const TERMS_SUBJECTS = [
  "로고",
  "색",
  "문장",
  "그림",
  "서체",
  "자동 수집",
] as const

const COLLECTION = "자동 수집"
// An entry cannot be made without its logo and colours, and many steps open the
// brand's pages, so a user who leaves one out is stopping, not going on.
export const TERMS_NEEDED: ReadonlyArray<string> = ["로고", "색", COLLECTION]

const NOT_FOUND = "찾지 못함"
export const TERMS_VERDICTS = ["가능", "조건부", "금지", NOT_FOUND] as const
const FORBIDDEN = "금지"
const BLOCKING: ReadonlyArray<string> = ["조건부", FORBIDDEN]

export interface TermsRow {
  place: string
  about: Array<string>
  /** Empty only on a 찾지 못함 row. */
  url: string
  read_on: string
  verdict: string
  /** The brand's own words; empty only on a 찾지 못함 row. */
  quote: string
  /** On a 찾지 못함 row, where it was looked for. */
  note: string
}

export interface TermsAnswer {
  /** The user's own words. */
  said: string
  /** Blocked subjects the user chose to go on without; the rest they allowed. */
  without: Array<string>
  answered_at: string
}

export interface Terms {
  /**
   * `missing`: no record. `broken`: it does not read, or leaves something out
   * (`problems`). `ask`: rows forbid or condition a use, and the user has not
   * answered for them as they stand. `stop`: a row forbids automated
   * collection, which no answer opens (`rows` holds those). `settled`: collection may start.
   */
  status: "missing" | "broken" | "ask" | "stop" | "settled"
  problems: Array<string>
  rows: Array<TermsRow>
  /** The 금지 and 조건부 rows. */
  blocking: Array<TermsRow>
  /** Subjects no row found terms for: shown as such, never as allowed. */
  unknown: Array<string>
  answer: TermsAnswer | null
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)

const textOf = (v: unknown) => (typeof v === "string" ? v.trim() : "")

const isIn = (list: ReadonlyArray<string>, v: string) => list.includes(v)

const DAY_MS = 24 * 60 * 60 * 1000

/** A calendar day no later than now, with a day's room for time zones. */
function isPastDay(day: string, now: Date): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const date = new Date(`${day}T00:00:00Z`)
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === day &&
    date.getTime() <= now.getTime() + DAY_MS
  )
}

function isWebAddress(url: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(url).protocol)
  } catch {
    return false
  }
}

/** One row as read, with what is wrong with it. */
function readRow(
  raw: unknown,
  at: string,
  now: Date
): [TermsRow, Array<string>] {
  const r = isObject(raw) ? raw : {}
  const row: TermsRow = {
    place: textOf(r.place),
    about: Array.isArray(r.about) ? r.about.map(textOf) : [],
    url: textOf(r.url),
    read_on: textOf(r.read_on),
    verdict: textOf(r.verdict),
    quote: textOf(r.quote),
    note: textOf(r.note),
  }
  const problems: Array<string> = []
  const places = [...TERMS_PLACES, KOGL_PLACE]
  if (!isIn(places, row.place))
    problems.push(`${at}: place must be one of ${places.join(", ")}`)
  if (
    row.about.length === 0 ||
    !row.about.every((a) => isIn(TERMS_SUBJECTS, a))
  )
    problems.push(`${at}: about must list some of ${TERMS_SUBJECTS.join(", ")}`)
  if (!isIn(TERMS_VERDICTS, row.verdict))
    problems.push(`${at}: verdict must be one of ${TERMS_VERDICTS.join(", ")}`)
  if (!isPastDay(row.read_on, now))
    problems.push(
      `${at}: read_on must be the day it was read, YYYY-MM-DD, not a later one`
    )
  if (row.verdict === NOT_FOUND) {
    if (row.note === "")
      problems.push(`${at}: ${NOT_FOUND} needs a note saying where you looked`)
    if (row.url !== "" && !isWebAddress(row.url))
      problems.push(`${at}: url is not an http(s) address`)
  } else {
    if (!isWebAddress(row.url))
      problems.push(`${at}: url must be the http(s) address of the page read`)
    if (row.quote === "")
      problems.push(`${at}: quote must hold the brand's own words`)
  }
  return [row, problems]
}

function missingFrom(
  rows: Array<TermsRow>,
  publicInstitution: boolean
): Array<string> {
  const missing: Array<string> = []
  for (const place of TERMS_PLACES)
    if (!rows.some((r) => r.place === place))
      missing.push(`no row for the place ${place}`)
  for (const subject of TERMS_SUBJECTS)
    if (!rows.some((r) => r.about.includes(subject)))
      missing.push(`no row about ${subject}`)
  if (publicInstitution)
    for (const subject of KOGL_SUBJECTS)
      if (
        !rows.some((r) => r.place === KOGL_PLACE && r.about.includes(subject))
      )
        missing.push(`no ${KOGL_PLACE} row for the page about ${subject}`)
  return missing
}

// What the user answered for. Rows added or reworded after the answer change
// it, so they are asked about; a row that blocks nothing does not.
function askedHash(blocking: Array<TermsRow>): string {
  const rows = blocking
    .map((r) => JSON.stringify([r.place, r.about, r.url, r.verdict, r.quote]))
    .sort()
  return createHash("sha256").update(JSON.stringify(rows)).digest("hex")
}

const forbidsCollection = (r: TermsRow) =>
  r.verdict === FORBIDDEN && r.about.includes(COLLECTION)

/** What is wrong with leaving these subjects out; none when they may be. */
function withoutProblems(
  without: Array<string>,
  blocking: Array<TermsRow>
): Array<string> {
  return without.flatMap((subject, i) => {
    if (without.indexOf(subject) !== i) return [`${subject} is listed twice`]
    if (TERMS_NEEDED.includes(subject))
      return [`an entry cannot go without ${subject}; stop instead`]
    return blocking.some((r) => r.about.includes(subject))
      ? []
      : [`no row forbids or conditions ${subject}`]
  })
}

function keptAnswer(
  raw: unknown,
  blocking: Array<TermsRow>
): TermsAnswer | null {
  if (!isObject(raw) || !Array.isArray(raw.without)) return null
  const answer = {
    said: textOf(raw.said),
    without: raw.without.map(textOf),
    answered_at: textOf(raw.answered_at),
  }
  return blocking.length > 0 &&
    answer.said !== "" &&
    raw.asked === askedHash(blocking) &&
    withoutProblems(answer.without, blocking).length === 0
    ? answer
    : null
}

/** The record's text (null when there is no file), read and judged. */
export function readTerms(text: string | null, now = new Date()): Terms {
  const empty = { rows: [], blocking: [], unknown: [], answer: null }
  if (text === null) return { status: "missing", problems: [], ...empty }
  const broken = (problems: Array<string>): Terms => ({
    status: "broken",
    problems,
    ...empty,
  })
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (error) {
    return broken([`not JSON: ${(error as Error).message}`])
  }
  if (!isObject(json) || !Array.isArray(json.rows))
    return broken(["the record must be an object with a rows list"])

  const read = json.rows.map((raw, i) => readRow(raw, `rows[${i}]`, now))
  // Judged on what is written so far: the places still to look in are the
  // brand's pages, and terms that forbid collection end the looking.
  const banning = read
    .filter(([row, wrong]) => wrong.length === 0 && forbidsCollection(row))
    .map(([row]) => row)
  if (banning.length > 0)
    return { ...empty, status: "stop", problems: [], rows: banning }

  const rows = read.map(([row]) => row)
  const problems = read.flatMap(([, wrong]) => wrong)
  if (typeof json.public_institution !== "boolean")
    problems.push("public_institution must be true or false")
  problems.push(...missingFrom(rows, json.public_institution === true))
  if (problems.length > 0) return broken(problems)

  const blocking = rows.filter((r) => BLOCKING.includes(r.verdict))
  const unknown = TERMS_SUBJECTS.filter(
    (s) => !rows.some((r) => r.about.includes(s) && r.verdict !== NOT_FOUND)
  )
  const answer = keptAnswer(json.answer, blocking)
  return {
    status: blocking.length > 0 && answer === null ? "ask" : "settled",
    problems: [],
    rows,
    blocking,
    unknown,
    answer,
  }
}

/**
 * The record's text with the user's answer kept for the rows it blocks on.
 * Throws on an answer the record cannot take.
 */
export function termsWithAnswer(
  text: string | null,
  said: string,
  without: Array<string>,
  at: string
): string {
  const terms = readTerms(text)
  if (terms.status === "missing" || terms.status === "broken")
    throw new Error(`there is no readable record to answer (${terms.status})`)
  if (terms.status === "stop")
    throw new Error(`stop: the terms forbid ${COLLECTION}`)
  if (terms.blocking.length === 0)
    throw new Error("no row forbids or conditions a use; nothing to answer")
  if (said.trim() === "") throw new Error("the user's answer is empty")
  const problems = withoutProblems(without, terms.blocking)
  if (problems.length > 0) throw new Error(problems.join("; "))
  const json = JSON.parse(text as string) as Record<string, unknown>
  json.answer = {
    said: said.trim(),
    without,
    answered_at: at,
    asked: askedHash(terms.blocking),
  }
  return `${JSON.stringify(json, null, 2)}\n`
}

/** Why collection may not start on this record, or null when it may. */
export function termsStop(terms: Terms): string | null {
  if (terms.status === "settled") return null
  if (terms.status === "missing")
    return `there is no usage terms record (${TERMS_FILE})`
  if (terms.status === "broken")
    return `the usage terms record does not read: ${terms.problems.join("; ")}`
  if (terms.status === "stop")
    return `the brand's terms forbid ${COLLECTION}; no answer opens this`
  const rows = terms.blocking.map((r) => `${r.verdict} ${r.place} ${r.url}`)
  return `the user has not answered for: ${rows.join("; ")}`
}
