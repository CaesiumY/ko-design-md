// Board prep, reading copy: what an approved artboard says, without how it is
// drawn. The research agent reads the copy in place of the artboard, so what
// the board states in writing has to be in it: the words on screen, the data
// the logic loads, the source addresses and the marks beside a value. A value
// only a style holds is not in it.

import { JSDOM } from "jsdom"
import { logicData } from "./board-data"
import { SKIP } from "./review"

// Elements that sit in a line of text, unless they hold a block.
const INLINE = new Set(
  "A ABBR B BDI BDO CITE CODE DATA DEL DFN EM I INS KBD LABEL MARK Q S SAMP SMALL SPAN STRONG SUB SUP SVG TEXT TIME TSPAN U VAR".split(
    " "
  )
)
const HEADING = "h1, h2, h3, h4, h5, h6"
const BLOCK = `address, article, aside, blockquote, button, dd, details, div, dl, dt, figcaption, figure, footer, form, header, hr, li, main, nav, ol, p, pre, section, table, ul, ${HEADING}`
// Attributes a reader sees or hears as words.
const SPOKEN = ["alt", "aria-label", "title", "placeholder", "label", "value"]

const squeeze = (text: string) => text.replace(/\s+/g, " ").trim()
const indent = (lines: Array<string>) => lines.map((line) => `  ${line}`)
const attr = (el: Element, name: string) => squeeze(el.getAttribute(name) ?? "")
const styled = (el: Element, pattern: RegExp) => pattern.test(attr(el, "style"))
const isElement = (node: Node): node is Element =>
  node.nodeType === node.ELEMENT_NODE
const isStruck = (el: Element) =>
  /^(del|s)$/i.test(el.tagName) || styled(el, /line-through/)
// Struck text is marked piece by piece, and pieces that meet read as one.
// The marks are two code points Unicode keeps out of text.
const [STRUCK, UNSTRUCK] = ["\uFDD0", "\uFDD1"]
const strike = (text: string) =>
  text.replace(/\S(?:[^]*\S)?/, `${STRUCK}$&${UNSTRUCK}`)
const plain = (text: string) => squeeze(text.replace(/[\uFDD0\uFDD1]/g, ""))
const finished = (text: string) =>
  squeeze(text)
    .replace(/\uFDD1( ?)\uFDD0/g, "$1")
    .replace(/[\uFDD0\uFDD1]/g, "~~")
// A box or a gap a style gives an inline element sets it apart from its line.
const isApart = (node: Node) =>
  isElement(node) && styled(node, /display|margin|padding/)

// The HTML parser moves an unknown element out of a table or a list of
// choices, but leaves a template where it is written.
const parsable = (html: string) =>
  html
    .replace(/<sc-(for|if)(?=[\s>])/gi, '<template data-sc="$1"')
    .replace(/<\/sc-(for|if)\s*>/gi, "</template>")

/** A loop or a branch of the markup, and what the copy calls it. */
function scopeOf(el: Element): { mark: string; content: ParentNode } | null {
  const kind = attr(el, "data-sc").toLowerCase()
  if (kind === "") return null
  const mark =
    kind === "for"
      ? `반복 ${attr(el, "list")} 의 ${attr(el, "as")}`
      : `조건 ${attr(el, "value")}`
  // Inside a drawing a template is a plain element, without a content of its own.
  const { content } = el as Partial<HTMLTemplateElement>
  return { mark, content: content ?? el }
}

/**
 * What an element's attributes say: its words, then the addresses it names,
 * but for one `shown` already reads as.
 */
function attributeText(el: Element, shown = ""): string {
  if (scopeOf(el) !== null) return ""
  const words = SPOKEN.filter((name) => attr(el, name) !== "").map(
    (name) => `[${name}: ${attr(el, name)}]`
  )
  const addresses = [...el.attributes]
    .filter(({ name, value }) => {
      if (name === "href" && el.tagName.toUpperCase() === "A")
        return !/^\s*(#|$)/.test(value)
      return (
        /https?:\/\//i.test(value) &&
        !/^(style$|xmlns)/.test(name) &&
        !SPOKEN.includes(name)
      )
    })
    .map(({ value }) => squeeze(value))
    .filter((address) => address !== shown)
    .map((address) => `(${address})`)
  return [...words, ...addresses].join(" ")
}

/** Lines one child gave; `item` when they were drawn together in a box. */
interface Part {
  lines: Array<string>
  item: boolean
}

/**
 * The lines the content of `root` reads as, in the order drawn. `struck` says
 * that something around `root` strikes it out, `joined` that its lines end up
 * on one line, where only brackets can show how far a loop or a branch goes.
 */
function contentLines(
  root: ParentNode,
  struck = false,
  joined = false
): Array<string> {
  const parts: Array<Part> = []
  let line = ""
  const add = (part: Part) => {
    if (squeeze(line) !== "")
      parts.push({ lines: [finished(line)], item: false })
    line = ""
    if (part.lines.length > 0) parts.push(part)
  }
  const visit = (parent: ParentNode, out: boolean) => {
    const before = { parts: parts.length, length: line.length }
    const boxes = isElement(parent) && styled(parent, /flex|grid/)
    let last: ChildNode | null = null
    for (const node of parent.childNodes) {
      const isText = node.nodeType === node.TEXT_NODE
      if (!isText && !isElement(node)) continue
      // Two values drawn side by side must not read as one.
      const beside =
        last !== null &&
        (boxes ||
          isApart(last) ||
          isApart(node) ||
          (isElement(last) && isElement(node))) &&
        last.nodeName !== "WBR" &&
        node.nodeName !== "WBR"
      if (beside) line += " "
      const text = node.textContent ?? ""
      if (isText) line += out ? strike(text) : text
      else visitElement(node as Element, out)
      last = node
    }
    if (!isElement(parent)) return
    // An address broken over lines or pieces is not shown whole.
    const whole = parts.length === before.parts
    const said = attributeText(
      parent,
      whole ? plain(line.slice(before.length)) : ""
    )
    if (said !== "") line += ` ${out ? strike(said) : said}`
  }
  const visitElement = (el: Element, around: boolean) => {
    const tag = el.tagName.toUpperCase()
    const scope = scopeOf(el)
    const out = around || isStruck(el)
    if (scope !== null) {
      const inside = contentLines(scope.content, out, joined)
      if (joined) line += ` [${scope.mark}: ${inside.join(" / ")}] `
      else add({ lines: [`[${scope.mark}]`, ...indent(inside)], item: false })
    } else if (SKIP.has(tag)) {
      return
    } else if (tag !== "WBR" && (!INLINE.has(tag) || el.querySelector(BLOCK))) {
      add({
        lines: blockLines(el, out, joined),
        item: !/^T(HEAD|BODY|FOOT)$/.test(tag),
      })
    } else {
      // A raised note beside a value is not a digit of it.
      if (tag === "SUP" || tag === "SUB") {
        const raised = tag === "SUP" ? "^" : "_"
        line += out ? strike(raised) : raised
      }
      visit(el, out)
    }
  }
  visit(root, struck)
  add({ lines: [], item: false })
  return parts.flatMap(({ lines, item }) =>
    parts.length === 1 || !item || lines.length < 2
      ? lines
      : lines.map((text, i) => `${i === 0 ? "- " : "  "}${text}`)
  )
}

function blockLines(
  el: Element,
  struck: boolean,
  joined: boolean
): Array<string> {
  if (el.tagName === "TR")
    return [
      squeeze(`| ${cellTexts(el, struck).join(" | ")} | ${attributeText(el)}`),
    ]
  if (el.matches(HEADING)) {
    const level = "#".repeat(Number(el.tagName[1]))
    return [`${level} ${contentLines(el, struck, true).join(" ")}`]
  }
  return contentLines(el, struck, joined)
}

/** A row's cells, those of a loop or a branch in brackets under its mark. */
const cellTexts = (row: ParentNode, struck: boolean): Array<string> =>
  [...row.children].map((cell) => {
    const scope = scopeOf(cell)
    if (scope !== null)
      return `[${scope.mark}: ${cellTexts(scope.content, struck).join(" | ")}]`
    const spans = ["rowspan", "colspan"]
      .filter((name) => Number(attr(cell, name)) > 1)
      .map((name) => `[${name} ${attr(cell, name)}]`)
    const lines = contentLines(cell, struck || isStruck(cell), true)
    return [lines.join(" / "), ...spans].join(" ")
  })

/** The props given to the artboard, but for `$preview`, its frame's size. */
function propsData(text: string | null): Array<string> {
  if (text === null) return []
  let given: unknown
  try {
    given = JSON.parse(text)
  } catch {
    given = null
  }
  if (typeof given !== "object" || given === null || Array.isArray(given))
    return [`data-props: ${text}`]
  const { $preview, ...props } = given as Record<string, unknown>
  return Object.keys(props).length > 0
    ? [`data-props: ${JSON.stringify(props)}`]
    : []
}

/** The reading copy of the artboard `file`, as Markdown. */
export function boardReading(file: string, html: string): string {
  const { document } = new JSDOM(parsable(html)).window
  const data = [...document.querySelectorAll("script:not([src])")].flatMap(
    (script) => [
      ...propsData(script.getAttribute("data-props")),
      ...logicData(script.textContent),
    ]
  )
  const sections = [
    `# 보드 장: ${file}

승인된 보드의 이 장에서 읽을 글만 추린 사본이다. 인용은 \`[src:board:${file}]\` 로 적는다.`,
    `## 화면 글\n\n${contentLines(document.body).join("\n")}`,
    ...(data.length > 0 ? [`## 로직이 싣는 데이터\n\n${data.join("\n")}`] : []),
  ]
  return `${sections.join("\n\n")}\n`
}
