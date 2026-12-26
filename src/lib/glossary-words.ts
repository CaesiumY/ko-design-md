import ts from "typescript"
import { commentRanges, parseCode } from "./comment-lint"

/** A glossary entry with the English words its code must not use for it. */
export type Concept = {
  /** The entry's Korean name, which finds it in `GLOSSARY.md`. */
  term: string
  /** Its English name, which code uses instead. */
  name: string
  avoid: Array<string>
}

const ENTRY = /^\*\*/
const NAMED_ENTRY = /^\*\*(.+) \(([^()]+)\)\*\*:/
// Read from the label alone, so `_Avoid_: source code` stays a plain line.
const CODE_LABEL = /^[^a-z]*avoid[^:]*code/i
const CODE_WORDS = /^_Avoid \(code\)_: ([a-z]+(?:, [a-z]+)*)$/

/**
 * The entries of `GLOSSARY.md` with an `_Avoid (code)_` line. A line meant as
 * one but not readable as one throws, since it would switch its check off.
 */
export function readConcepts(glossary: string): Array<Concept> {
  const concepts: Array<Concept> = []
  let entry: { term: string; name: string } | null = null
  for (const line of glossary.split(/\r?\n/)) {
    if (line.startsWith("#")) entry = null
    if (ENTRY.test(line)) {
      const [, term, name] = NAMED_ENTRY.exec(line) ?? []
      entry = term && name ? { term, name } : null
    }
    if (!CODE_LABEL.test(line)) continue
    const words = CODE_WORDS.exec(line)?.[1]
    if (words === undefined) {
      throw new Error(
        `GLOSSARY.md: \`${line}\` is not \`_Avoid (code)_: word, word\` in ` +
          "lower-case English words"
      )
    }
    if (entry === null) {
      throw new Error(
        `GLOSSARY.md: \`${line}\` is not under an entry with an English name`
      )
    }
    concepts.push({ ...entry, avoid: words.split(", ") })
  }
  return concepts
}

// `logoCopySrc`, `LOGO_COPY` and "logo copy" all read as the same words.
function wordsOf(text: string): Array<string> {
  const spaced = text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
  return spaced.toLowerCase().match(/[a-z]+/g) ?? []
}

const singular = (word: string) => word.replace(/ies$/, "y").replace(/s$/, "")

/** Whether a file's text holds the concept's English name, in any case or plural. */
export function namesConcept(text: string, concept: Concept): boolean {
  const all = ` ${wordsOf(text).map(singular).join(" ")} `
  return all.includes(` ${wordsOf(concept.name).map(singular).join(" ")} `)
}

// Names this file gives. A name it only uses belongs to whoever declared it:
// `file.thumbnail`, a JSX attribute, an import or export under its own name, and
// an object key, which a type or another API usually sets. So a key of an object
// with no declared type passes too. A destructured `{ thumbnail }` is reported:
// it makes a variable, and `{ thumbnail: copy }` renames it.
function declaredNames(
  source: ts.SourceFile
): Array<ts.Node & { text: string }> {
  const found: Array<ts.Node & { text: string }> = []
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) {
      const { parent } = node
      if (
        "name" in parent &&
        parent.name === node &&
        !ts.isPropertyAccessExpression(parent) &&
        !ts.isJsxAttribute(parent) &&
        !ts.isObjectLiteralExpression(parent.parent) &&
        !(ts.isImportOrExportSpecifier(parent) && !parent.propertyName)
      ) {
        found.push(node)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/** The lines whose comments or declared names use a word the concept avoids. */
export function findAvoidedWords(
  file: string,
  text: string,
  concept: Concept
): Array<{ line: number; word: string }> {
  const source = parseCode(file, text)
  const lineOf = (pos: number) => text.slice(0, pos).split("\n").length
  const pieces = [
    ...commentRanges(source).flatMap(({ pos, end }) =>
      text
        .slice(pos, end)
        .split("\n")
        .map((words, i) => ({ line: lineOf(pos) + i, words }))
    ),
    ...declaredNames(source).map((node) => ({
      line: lineOf(node.getStart(source)),
      words: node.text,
    })),
  ]
  const lines = new Map<number, Set<string>>()
  for (const { line, words } of pieces) {
    const seen = lines.get(line) ?? new Set()
    for (const word of wordsOf(words)) seen.add(singular(word))
    lines.set(line, seen)
  }
  return [...lines]
    .sort(([a], [b]) => a - b)
    .flatMap(([line, seen]) =>
      concept.avoid
        .filter((word) => seen.has(singular(word)))
        .map((word) => ({ line, word }))
    )
}
