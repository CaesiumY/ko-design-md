import { markName } from "./component-values"
import { captured } from "./defined"
import { entriesOf, findKey } from "./frontmatter"
import { markdownLines } from "./markdown-section"
import type { FrontmatterRead } from "./frontmatter"

/** A colour of a component token the brand's package publishes under a path. */
interface PackageColour {
  path: string
  /** The path without its last step, which names the property. */
  component: Array<string>
  prop: string
  hover: boolean
  /** The table row's cells after the path. */
  cells: string
}

interface ComponentsBody {
  /** Each `###` name with the text under it. */
  entries: Map<string, string>
  packageColours: Array<PackageColour>
  /** Every package token's path without its last step, whatever that names. */
  packageComponents: Array<Array<string>>
}

const TABLE_ROW = /^\s*\|\s*`([\w-]+(?:\.[\w-]+)+)`\s*\|(.*)$/
const COLOUR_STEP = /^(background|text)(Hover)?$/

function packageColour(line: string): PackageColour | undefined {
  const row = TABLE_ROW.exec(line)
  if (!row) return undefined
  const path = captured(row, 1)
  const component = path.split(".")
  const step = COLOUR_STEP.exec(component.pop() ?? "")
  if (!step) return undefined
  return {
    path,
    component,
    prop: `${captured(step, 1)}Color`,
    hover: step[2] !== undefined,
    cells: captured(row, 2),
  }
}

/** Citations and link targets: their numbers and names are not the entry's. */
const SOURCES = /\[src:[^\]]*\]|(?<=\])\([^)]*\)|https?:[^\s)]+/g

/** Takes a code fence and a code span whole, so a `<!--` in one opens no
 *  comment. */
const COMMENT =
  /(^[ \t]*(`{3,}(?!.*`)|~{3,}(?!~))[^\n]*\n(?:[^\n]*\n)*?[ \t]*\2[`~]*[ \t\r]*$|(?<!`)(`+)(?!`).*?(?<!`)\3(?!`))|<!--[\s\S]*?-->/gm

/** Undefined when the body has no `## Components`. */
function readComponents(body: string): ComponentsBody | undefined {
  const entries = new Map<string, string>()
  const packageColours: Array<PackageColour> = []
  const packageComponents: Array<Array<string>> = []
  let found = false
  let inside = false
  let name: string | undefined
  for (const { line: written, prose } of markdownLines(
    body.replace(COMMENT, (_, code?: string) => code ?? " ")
  )) {
    const line = written.replace(SOURCES, " ").trimEnd()
    if (prose && /^#{1,2}\s/.test(line)) {
      inside = /^##\s+Components$/.test(line)
      found ||= inside
      name = undefined
    }
    if (!inside) continue
    const heading = prose ? /^###\s+(.+)$/.exec(line)?.[1] : undefined
    const colour = prose ? packageColour(line) : undefined
    if (colour) packageColours.push(colour)
    const path = prose ? TABLE_ROW.exec(line)?.[1] : undefined
    if (path !== undefined) packageComponents.push(path.split(".").slice(0, -1))
    if (heading !== undefined) name = markName(heading)
    if (name !== undefined)
      entries.set(
        name,
        heading === undefined
          ? `${entries.get(name) ?? ""}${line}\n`
          : (entries.get(name) ?? "")
      )
  }
  return found ? { entries, packageColours, packageComponents } : undefined
}

const REFERENCE = /^\{(\w+\.(.+))\}$/

const DIMENSION = /^(-?\d*\.?\d+)[a-z]+$/
/** What holds digits that are no value: a list item's number, a date, a
 *  reference, a colour, and a name (`gray-900`, `04_Symbol.png`). A name in
 *  letters does not start right after a digit, so the units in `48px-60px` and
 *  `48x32` stay. */
const NOT_VALUES =
  /^[\s>#*-]*\d+[.)](?=\*{0,2}[ \t]+\S)|(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)|\{[^{}\s]+\}|(?<!\w)(?:oklch|rgba?|hsla?)\s*\([^)]*\)|(?<![\w.])\d+(?:_|[\w-]*\.[a-z])[\w.-]*|(?<!\w)[A-Za-z#][\w.-]*/gim
/** A minus is a sign unless it runs on from a letter, a digit, `%` or a closing
 *  bracket (`16-20`, `너비-20`, `100%-20`, `(폭)-20`). */
const NUMBER =
  /(?<![\d.])(?:(?<![\p{L}\p{N}_%)\]}])[-\u2212])?(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?|\.\d+)(?!\d|\.\d|x[ls])/gu

/** A token as a whole name, alone or after its map: `brand` is in
 *  `{colors.brand}` and `brand다`, not in `brand-strong`, `dark-brand`,
 *  `brand.hover`, `{colors.dark.brand}` or `{rounded.brand}`. */
function givesToken(text: string, names: ReadonlyArray<string>): boolean {
  const name = names
    .map((one) => one.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")
  return new RegExp(
    `(?<![A-Za-z0-9_-]|[\\p{L}\\p{N}_-]\\.)(?:${name})(?![A-Za-z0-9_-]|\\.[A-Za-z0-9])`,
    "u"
  ).test(text)
}

/** The number itself, not part of a longer one. Units are not compared: a body
 *  writes `48`, `48px` and `48 × 48` for one height. */
function givesNumber(text: string, number: number): boolean {
  return (text.replace(NOT_VALUES, " ").match(NUMBER) ?? []).some(
    (found) =>
      Number(found.replace("\u2212", "-").replaceAll(",", "")) === number
  )
}

/** Whether `text` gives a map value; undefined for one that is neither a
 *  reference nor a number with a unit in letters. Which units the map takes is
 *  `component-value-form`'s to say. */
function gives(text: string, value: string): boolean | undefined {
  const reference = REFERENCE.exec(value)
  if (reference) {
    const path = captured(reference, 1)
    const token = captured(reference, 2)
    // `16` alone is any number, so a token of that name counts with its map.
    return givesToken(text, /^[\d.]+$/.test(token) ? [path] : [path, token])
  }
  const number = DIMENSION.exec(value)?.[1]
  return number === undefined ? undefined : givesNumber(text, Number(number))
}

/** `solidPrimary` and `solid-primary` alike, so a path and the key it folds to
 *  compare without knowing how each word was cut. */
const joined = (words: ReadonlyArray<string>): string =>
  words.join("").replace(/-/g, "").toLowerCase()

/** Whether dropping steps after the first turns `steps` into `key`. */
function dropsTo(steps: ReadonlyArray<string>, key: string): boolean {
  const [first = "", ...rest] = steps.map((step) => joined([step]))
  const reach = (left: string, from: number): boolean =>
    left === "" ||
    rest.some(
      (step, i) =>
        i >= from &&
        left.startsWith(step) &&
        reach(left.slice(step.length), i + 1)
    )
  return key.startsWith(first) && reach(key.slice(first.length), 0)
}

/** The package colours a map row carries; empty for any other component's row. */
function packageColoursOf(
  name: string,
  rowNames: ReadonlyArray<string>,
  { entries, packageColours }: ComponentsBody
): Array<PackageColour> {
  const folded = ({ component, hover }: PackageColour): string =>
    joined([...component, hover ? "hover" : ""])
  const key = joined([name])
  const exact = packageColours.filter((colour) => folded(colour) === key)
  if (exact.length > 0 || entries.has(name)) return exact
  // The entry may drop a step it names in its text. Which one is the
  // reviewer's to read, so every path that comes to this key is taken, except
  // one that is another row's in full.
  const others = new Set(rowNames.map((row) => joined([row])))
  return packageColours.filter(
    (colour) =>
      !others.has(folded(colour)) &&
      (colour.hover
        ? key.endsWith("hover") &&
          dropsTo(colour.component, key.slice(0, -"hover".length))
        : dropsTo(colour.component, key))
  )
}

/** The component a row keyed by a package path belongs to, found from a path of
 *  any last step: a package may publish only a border for it, or only the plain
 *  colour of a `-hover` row. */
function ownerOf(
  name: string,
  { packageComponents }: ComponentsBody
): string | undefined {
  const key = joined([name])
  const plain = key.replace(/hover$/, "")
  return packageComponents.find(
    (steps) => dropsTo(steps, key) || dropsTo(steps, plain)
  )?.[0]
}

/** The text of the path's component: the entries whose name, or one of the names
 *  its heading lists, is the component's, as `### Button` and `### Card, button`
 *  for `button.solidPrimary`. `### button-ghost` and `### Button group` are other
 *  components. */
function entriesOfPath(
  entries: ReadonlyMap<string, string>,
  component: string
): string | undefined {
  const texts = [...entries].flatMap(([name, text]) => {
    const listedNames = name
      .split(/[,/·&()]/)
      .flatMap((part) => [part, ...part.split(/\band\b/)])
    const named = listedNames.some(
      (listed) =>
        joined(listed.split(/[^\p{L}\p{N}]+/u)) === joined([component])
    )
    return named ? [text] : []
  })
  return texts.length === 0 ? undefined : texts.join("\n")
}

const notGiven = (row: string, value: string, where: string) =>
  `\`${row}\` in the frontmatter \`components:\` map is \`${value}\`, but ${where} does not give it. Write the value there, or take it out of the map.`

/**
 * Names each `components:` map value the body does not give where the authoring
 * rule pairs the two (stitch-format.md, "Component tokens in the frontmatter
 * `components:` map"): the `###` entry of the row's name, or, for a row keyed by
 * a package path, the package token table for its colours and, for the rest, the
 * entry of its own name or else its component's.
 *
 * It finds the token's name or the number, not what it is said of. So it passes
 * a value the body gives to another part, property or theme (the token table's
 * dark column), the same number in another unit (`100%` for `100px`), the last
 * step of a path written without dots (`checkbox/brand`) and, where a key drops
 * a step, the colour of any path that comes to it and has no row of its own. It
 * names one the body writes another way (흰색 for `{colors.white}`, `16px` for a
 * radius token, `1rem` for `16px`, `h-48` for `48px`). A row whose key drops a
 * step and that has an entry of its own is read against that entry alone, so a
 * colour only the table gives is named too. Whether a row is missing, and
 * whether a value is its representative part's, are the reviewer's.
 */
export function valuesNotInBody(
  read: FrontmatterRead,
  body: string
): Array<string> {
  const map = findKey(read.keys, "components")
  const components = readComponents(body)
  // `missing-section` names an absent section.
  if (!map || !components) return []
  const { entries } = components
  const rowNames = entriesOf(map).map(({ key }) => key)
  return entriesOf(map).flatMap((component) => {
    const name = component.key
    const values = entriesOf(component)
      .map(({ key, value }) => ({ prop: key, value: String(value) }))
      .filter(({ value }) => gives("", value) !== undefined)

    const colours = packageColoursOf(name, rowNames, components)
    const missing: Array<string> = []
    const rest = values.filter(({ prop, value }) => {
      const paired = colours.filter((colour) => colour.prop === prop)
      if (paired.length === 0) return true
      if (!paired.some((colour) => gives(colour.cells, value)))
        missing.push(
          notGiven(
            `${name}.${prop}`,
            value,
            `the package token table's ${paired.map(({ path }) => `\`${path}\``).join(", ")} row`
          )
        )
      return false
    })
    if (rest.length === 0) return missing

    const owner = colours[0]?.component[0] ?? ownerOf(name, components)
    const own = entries.get(name)
    const text =
      own ?? (owner === undefined ? undefined : entriesOfPath(entries, owner))
    if (text === undefined)
      return [
        ...missing,
        owner === undefined
          ? `\`${name}\` is a row of the frontmatter \`components:\` map, but \`## Components\` has no \`### ${name}\` entry to read its values against. Give the row and the entry one name, or take the row out of the map.`
          : `\`${name}\` carries ${rest.map(({ prop }) => `\`${prop}\``).join(", ")}, which the package token table does not list, and \`## Components\` has no \`###\` entry for \`${owner}\` to read it against. Add the entry, or take the value out of the map.`,
      ]
    const where =
      own !== undefined || owner === undefined
        ? `the body's \`### ${name}\` entry`
        : `the body's \`###\` entry for \`${owner}\``
    return [
      ...missing,
      ...rest
        .filter(({ value }) => !gives(text, value))
        .map(({ prop, value }) => notGiven(`${name}.${prop}`, value, where)),
    ]
  })
}
