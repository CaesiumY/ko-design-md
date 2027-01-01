import { html as markup, parse } from "parse5"
import { captured } from "./defined"
import { DISCLAIMER_CLASS } from "./preview-marks"
import type { DefaultTreeAdapterTypes } from "parse5"

// Whether NOTICE's stand-in art list and the previews say the same thing, and whether a
// preview says it in the one place the rule gives (`standInLabelProblems`).
//
// Read: the list's rows; the stand-in label wherever a preview's text says it, in both
// themes and in an SVG's `<title>`, but not in the document's own; how the text of the
// first element with the disclosure strip's class ends; and the HTML comments of a
// preview. Not seen, so review looks: which set a shape came from, so a copied set with
// neither a row nor a comment passes when the preview has no label or another row;
// whether a row's licence is the set's real one; a copyright line the row gives only the
// start of; a second set named inside another set's comment, since a comment speaks for
// the first address in it; a label written in an attribute (`alt`, `aria-label`) or in
// CSS `content`, which is not the page's text, or run into the next word as `LABEL`
// says; whether a label is shown, since text in a hidden element counts like any other;
// whether the kinds a label names are the ones replaced; and a preview with a set's row
// and no label.

const LIST_START = "Stand-in art —"
/** Stands in the text where an element starts or ends. No page writes it. */
const EDGE = "\uE000"
// An edge may fall anywhere in the label, but one after it ends the word: "그림자"
// (shadow) is another word, and a next element that opens with "자" is not part of it.
// "대체 그림자리" written without a space is missed with it.
const LABEL = /대\uE000*체[\s\uE000]*그\uE000*림(?!자)/
// What the strip ends with when the label is in its place: the fixed text's last words,
// one space, and one of the sentences .claude/rules/preview.md lists. Whether the kinds
// it names are the ones the preview replaced is for review.
const STRIP_END =
  /더미 데이터입니다\. (?:일부 )?(?:아이콘|그림|아이콘과 그림)은 대체 그림입니다\.$/
const HAND_DRAWN = "drawn for this preview"
const SET_ROW =
  /^([\w-]+): ((?:(?!\/\/)\S)(?:(?!\/\/).)*?) (https:\/\/[^\s,]+), (MIT|ISC|Apache-2\.0|CC0)(?:, (.*?))??(, modified)?$/
/** A copyright line: the word or its sign, and a holder or a year after it. A licence's
 *  own "copyright notice" and an unfilled "<copyright holders>" or "[name of copyright
 *  owner]" are none. */
const COPYRIGHT =
  /(?:©|\(c\)|\bcopyright\b(?! (?:notice|holders?|owners?)\b))(?:\(c\)|[\s©:,])*[\p{L}\d@]/iu
const HAND_DRAWN_ROW = new RegExp(`^([\\w-]+): ${HAND_DRAWN}$`)
const ROW_SHAPE =
  '"<slug>: <set> <https address>, <MIT|ISC|Apache-2.0|CC0>, <copyright lines, joined by "; ">[, modified]"'

// Wording from each clause of a licence: a text that ends early or lacks a clause is
// seen, a line missing between two of these is not. A set's own small variations
// (quotes, line breaks, letter case) pass.
const LICENCE_CLAUSES: Record<string, ReadonlyArray<string>> = {
  MIT: [
    "permission is hereby granted, free of charge, to any person obtaining a copy",
    "to use, copy, modify, merge, publish, distribute, sublicense, and/or sell",
    "furnished to do so, subject to the following conditions",
    "permission notice shall be included in all copies or substantial portions",
    "without warranty of any kind, express or implied",
    "in no event shall the authors or copyright holders be liable",
    "the use or other dealings in the software",
  ],
  ISC: [
    "permission to use, copy, modify, and",
    "above copyright notice and this permission notice appear in all copies",
    "disclaims all warranties with regard to this software",
    "in no event shall",
    "be liable for any special, direct, indirect",
    "in connection with the use or performance of this software",
  ],
  "Apache-2.0": [
    "apache license version 2.0, january 2004",
    "1. definitions.",
    "2. grant of copyright license.",
    "3. grant of patent license.",
    "4. redistribution.",
    "5. submission of contributions.",
    "6. trademarks.",
    "7. disclaimer of warranty.",
    "8. limitation of liability.",
    "9. accepting warranty or additional liability.",
    "end of terms and conditions",
  ],
}
/**
 * What marks a comment as a licence notice, whole or cut short: a licence's name or
 * opening words, or a copyright line. Wide on purpose, so a comment about something else
 * that holds one of these ("copyright notice") is read as a notice too; reword it. Only
 * these wordings are known: a notice that uses none of them goes unseen, for review.
 */
const NOTICE_COMMENT = [
  /\b(?:MIT|ISC)\b/,
  /\b(?:mit|isc) licen[cs]e|\bcc0\b|\bapache(?:[- ](?:version )?2\.0| licen[cs]e)/i,
  /©|\(c\) ?\d|\bcopyright[:,]? [\p{L}\d(@]/iu,
  /permission (?:is hereby granted|to use, copy)/i,
]

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim()
const plainAddress = (address: string) =>
  address.replace(/(?:\.git)?[/.,:;)]*$/, "").toLowerCase()

interface Comment {
  text: string
  inHead: boolean
  /** The first address written in it: the set it speaks for. */
  address: string | undefined
}

function readPreview(html: string): {
  text: string
  /** The text of the first disclosure strip, without the edges. */
  strip: string
  notices: Array<Comment>
} {
  const notices: Array<Comment> = []
  let text = ""
  let strip = ""
  let stripMet = false
  const walk = (node: DefaultTreeAdapterTypes.Node, inHead: boolean) => {
    if (node.nodeName === "#text" && "value" in node) text += node.value
    if (node.nodeName === "#comment" && "data" in node) {
      const comment = oneLine(node.data)
      if (NOTICE_COMMENT.some((mark) => mark.test(comment))) {
        const address = /https?:\/\/[^\s<>"']+/.exec(node.data)?.[0]
        notices.push({
          text: comment,
          inHead,
          address: address === undefined ? undefined : plainAddress(address),
        })
      }
    }
    if (["style", "script"].includes(node.nodeName)) return
    // The document's title is not on the page; an SVG's is, as a tooltip.
    if (
      node.nodeName === "title" &&
      "namespaceURI" in node &&
      node.namespaceURI === markup.NS.HTML
    )
      return
    // A theme's variant sits in a <template>, whose markup hangs off `content`.
    const children =
      "content" in node
        ? node.content.childNodes
        : "childNodes" in node
          ? node.childNodes
          : []
    const classes =
      "attrs" in node
        ? node.attrs.find((attr) => attr.name === "class")?.value.split(/\s+/)
        : undefined
    // Settled before the children, so a strip inside the first one is not taken for it.
    const isFirstStrip =
      !stripMet && classes?.includes(DISCLAIMER_CLASS) === true
    stripMet ||= isFirstStrip
    const start = text.length
    text += EDGE
    for (const child of children)
      walk(child, inHead || node.nodeName === "head")
    text += EDGE
    if (isFirstStrip) strip = oneLine(text.slice(start).replaceAll(EDGE, ""))
  }
  walk(parse(html), false)
  return { text, strip, notices }
}

interface SetRow {
  slug: string
  address: string
  licence: string
  copyrights: Array<string>
  modified: boolean
}

/** What is wrong with the comment that should carry a listed set's licence. */
function commentProblem(
  row: SetRow,
  notices: Array<Comment>
): string | undefined {
  const clauses = LICENCE_CLAUSES[row.licence]
  if (clauses === undefined) return undefined
  const file = `public/preview/${row.slug}/preview.html`
  // The longest: a short mention of the set may stand beside the comment with its text.
  // What the short one says, "modified" included, is not compared.
  const comment = notices
    .filter(
      (notice) => notice.inHead && notice.address === plainAddress(row.address)
    )
    .sort((a, b) => b.text.length - a.text.length)[0]
  if (comment === undefined)
    return `${file} has no licence comment for a set NOTICE lists. Put one HTML comment in its <head> that names the set and this address first, then the whole licence text: ${row.address}`
  const text = comment.text.toLowerCase()
  const missing = clauses.filter((clause) => !text.includes(clause))
  if (missing.length > 0)
    return `${file} holds a comment for ${row.address} without the full ${row.licence} text. Copy the set's licence file whole. Not found: ${missing.map((clause) => `"${clause}"`).join(", ")}`
  const lost = row.copyrights.filter((line) => !comment.text.includes(line))
  if (lost.length > 0)
    return `The comment for ${row.address} in ${file} lacks a copyright line NOTICE gives the set: ${lost.join("; ")}`
  // The licence text may say "modified" itself, so only what stands before it counts.
  const starts = clauses.map((clause) => text.indexOf(clause))
  const heading = text.slice(0, Math.min(...starts))
  if (/\bmodified\b/.test(heading) !== row.modified)
    return `NOTICE and the comment for ${row.address} in ${file} disagree on whether the shapes were changed. Write "modified" in both or in neither.`
  return undefined
}

/**
 * The previews that say the stand-in label in any way but one: once, in the wording of
 * `STRIP_END`, at the end of the first disclosure strip. A preview with no label passes:
 * whether it needs one is the NOTICE list's side and review's. "대체 그림" in any other
 * sentence counts as a label.
 */
export function standInLabelProblems(
  previews: ReadonlyMap<string, string>
): Array<string> {
  const problems: Array<string> = []
  for (const [slug, html] of previews) {
    const { text, strip } = readPreview(html)
    const said = text.match(new RegExp(LABEL, "g"))?.length ?? 0
    if (said === 0 || (said === 1 && STRIP_END.test(strip))) continue
    problems.push(
      `public/preview/${slug}/ says "대체 그림" in some way other than the one allowed: once on the page, in a set wording, at the end of its first <div class="${DISCLAIMER_CLASS}">. If it draws stand-in art, say so there only: after "더미 데이터입니다." and a space, "아이콘은 대체 그림입니다.", "그림은 대체 그림입니다." or "아이콘과 그림은 대체 그림입니다.", with "일부 " in front when the brand's originals are among them. Take "대체 그림" out of every other place, and out of the page if it draws none.`
    )
  }
  return problems
}

/**
 * Where NOTICE's stand-in art list and the previews disagree, each as a message that
 * says what to change. `previews` maps a directory under public/preview/ to its HTML.
 */
export function standInArtProblems(
  notice: string,
  previews: ReadonlyMap<string, string>
): Array<string> {
  const lines = notice.split(/\r?\n/)
  const start = lines.findIndex((line) => line.startsWith(LIST_START))
  if (start === -1)
    return [
      `NOTICE must carry the list headed "${LIST_START} …" as its last section.`,
    ]

  const problems: Array<string> = []
  const sets = new Map<string, SetRow>()
  const handDrawn = new Map<string, string>()
  // The section is NOTICE's last. Its prose starts at column 0 and holds no "//", so
  // whatever else is written there is meant as a row.
  for (const line of lines.slice(start + 1)) {
    if (!/^(?:\s+\S|[\w-]+:)/.test(line) && !line.includes("//")) continue
    const drawn = HAND_DRAWN_ROW.exec(line)
    const match = SET_ROW.exec(line)
    const copyrights = match?.[5]?.split("; ").map(oneLine) ?? []
    const repeated = `NOTICE's stand-in art list writes this preview and set more than once. Delete one of them:\n${line}`
    if (drawn) {
      const slug = captured(drawn, 1)
      if (handDrawn.has(slug)) problems.push(repeated)
      handDrawn.set(slug, line)
    } else if (
      match &&
      copyrights.every((held) => COPYRIGHT.test(held)) &&
      (copyrights.length > 0 ||
        /^(?:CC0|Apache-2\.0)$/.test(captured(match, 4)))
    ) {
      const row: SetRow = {
        slug: captured(match, 1),
        address: captured(match, 3),
        licence: captured(match, 4),
        copyrights,
        modified: match[6] !== undefined,
      }
      const key = `${row.slug} ${plainAddress(row.address)}`
      if (sets.has(key)) problems.push(repeated)
      sets.set(key, row)
    } else {
      problems.push(
        `NOTICE's stand-in art list reads a line that is indented, starts with "<word>:" or holds "//" as a row, and this one is outside the row shape, so nothing checks it. Write a set as ${ROW_SHAPE} and a preview whose stand-ins are all hand-drawn as "<slug>: ${HAND_DRAWN}":\n${line}`
      )
    }
  }

  const rowSlugs = new Set([...sets.values()].map((row) => row.slug))
  for (const slug of new Set([...rowSlugs, ...handDrawn.keys()])) {
    if (!previews.has(slug))
      problems.push(
        `NOTICE's stand-in art list names a preview that does not exist: public/preview/${slug}/. Delete its lines.`
      )
  }

  for (const [slug, html] of previews) {
    const { text: shown, notices } = readPreview(html)
    const labelled = LABEL.test(shown)
    const drawn = handDrawn.get(slug)
    if (labelled && !rowSlugs.has(slug) && drawn === undefined)
      problems.push(
        `public/preview/${slug}/ says it holds stand-in art and NOTICE does not list it. Under "${LIST_START} …", add one line per set as ${ROW_SHAPE}, or this line when every stand-in is hand-drawn:\n${slug}: ${HAND_DRAWN}`
      )
    if (drawn !== undefined && rowSlugs.has(slug))
      problems.push(
        `NOTICE's stand-in art list takes "${HAND_DRAWN}" only when the preview copies from no set. Delete this line:\n${drawn}`
      )
    else if (drawn !== undefined && !labelled)
      problems.push(
        `public/preview/${slug}/ carries no stand-in label. Delete this line from NOTICE, or put the label back:\n${drawn}`
      )
    for (const row of sets.values()) {
      if (row.slug !== slug) continue
      const problem = commentProblem(row, notices)
      if (problem !== undefined) problems.push(problem)
    }
    for (const { address, text } of notices) {
      if (address !== undefined && sets.has(`${slug} ${address}`)) continue
      problems.push(
        `public/preview/${slug}/ holds a licence comment for a set NOTICE does not list. Name the set's address first in the comment, and add a line to NOTICE under "${LIST_START} …" as ${ROW_SHAPE}, or delete the comment when the preview no longer uses the set:\n${address ?? text.slice(0, 80)}`
      )
    }
  }
  return problems
}
