// Board prep, design board: a stand-in for the Design canvas runtime
// (`support.js`), which is not in this repository. It does what the artboard
// format promises and nothing more, so a board can be drawn and measured
// locally:
//
// - `<helmet>` children move into `<head>`.
// - The `data-dc-script` script's `class Component extends DCLogic` is run;
//   `renderVals()` gives the values, `this.state` and `this.setState` redraw.
// - `{{ a.b }}` in text and attributes is a dot-path lookup in those values.
//   An attribute that is one hole and starts with `on` binds the function.
// - `<sc-for list as>` repeats its children per item and `<sc-if value>`
//   keeps them when the value is truthy; both leave no element of their own.
//
// A hole whose path finds nothing is left as written, so the measurement
// counts it. Where the real runtime differs (wrapper elements, placeholder
// rows from `hint-placeholder-*`), the local render differs too.
//
// `runBoard` is shipped to the page as source text, so it is self-contained.

/** Draws the artboard in `doc` in place. Returns what stopped it, if anything. */
export function runBoard(doc: Document): Array<string> {
  const errors: Array<string> = []
  const HOLE = /\{\{\s*([^{}]*?)\s*\}\}/g
  const WHOLE_HOLE = /^\s*\{\{\s*([^{}]*?)\s*\}\}\s*$/
  const PATH = /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/

  type Scope = Record<string, unknown>
  const lookup = (scope: Scope, path: string): unknown => {
    if (!PATH.test(path)) return undefined
    let value: unknown = scope
    for (const key of path.split(".")) {
      if (value === null || value === undefined) return undefined
      value = (value as Record<string, unknown>)[key]
    }
    return value
  }
  const fill = (text: string, scope: Scope) =>
    text.replace(HOLE, (hole, path: string) => {
      const value = lookup(scope, path)
      return value === undefined || value === null ? hole : String(value)
    })

  const root = doc.querySelector("x-dc")
  if (!root) return ["no <x-dc> element"]
  const helmet = root.querySelector(":scope > helmet")
  if (helmet) {
    for (const node of Array.from(helmet.childNodes)) doc.head.appendChild(node)
    helmet.remove()
  }
  const template = Array.from(root.childNodes).map((node) =>
    node.cloneNode(true)
  )

  const draw = (node: Node, scope: Scope): Array<Node> => {
    if (node.nodeType === 3) {
      node.textContent = fill(node.textContent ?? "", scope)
      return [node]
    }
    if (node.nodeType !== 1) return [node]
    const el = node as Element
    const tag = el.tagName.toLowerCase()
    const holeIn = (name: string) =>
      WHOLE_HOLE.exec(el.getAttribute(name) ?? "")
    const children = (extra: Scope) =>
      Array.from(el.childNodes).flatMap((child) =>
        draw(child, { ...scope, ...extra })
      )
    // `runBoard` is shipped to the page as source, so it cannot import
    // `defined`; WHOLE_HOLE has one group, so a match always carries a name.
    const lookupHole = (hole: RegExpExecArray | null): unknown => {
      if (!hole) return undefined
      const name = hole[1]
      if (name === undefined) throw new Error("a hole matched without a name")
      return lookup(scope, name)
    }
    if (tag === "sc-for") {
      const hole = holeIn("list")
      const list = lookupHole(hole)
      if (!Array.isArray(list)) return [el]
      const as = el.getAttribute("as") || "item"
      return list.flatMap((item, index) =>
        Array.from(el.cloneNode(true).childNodes).flatMap((child) =>
          draw(child, { ...scope, [as]: item, [`${as}Index`]: index })
        )
      )
    }
    if (tag === "sc-if") {
      const hole = holeIn("value")
      const value = lookupHole(hole)
      if (value === undefined) return [el]
      return value ? children({}) : []
    }
    for (const attr of Array.from(el.attributes)) {
      const hole = WHOLE_HOLE.exec(attr.value)
      const value = lookupHole(hole)
      if (attr.name.startsWith("on") && hole && typeof value === "function") {
        el.removeAttribute(attr.name)
        el.addEventListener(attr.name.slice(2).toLowerCase(), (event) =>
          (value as (e: Event) => void)(event)
        )
      } else if (attr.value.includes("{{"))
        el.setAttribute(attr.name, fill(attr.value, scope))
    }
    const drawn = children({})
    el.replaceChildren(...drawn)
    return [el]
  }

  let component: { state?: unknown; renderVals?: () => unknown } | null = null
  const redraw = () => {
    let vals: unknown = {}
    try {
      vals = component?.renderVals?.() ?? {}
    } catch (error) {
      errors.push(`renderVals threw: ${String(error)}`)
    }
    const scope = { ...(vals as Scope) }
    root.replaceChildren(
      ...template.flatMap((node) => draw(node.cloneNode(true), scope))
    )
  }

  class DCLogic {
    state: Record<string, unknown> = {}
    props: Record<string, unknown>
    constructor(props: Record<string, unknown>) {
      this.props = props
    }
    setState(change: Record<string, unknown>) {
      this.state = { ...this.state, ...change }
      redraw()
    }
  }
  const script = doc.querySelector("script[data-dc-script]")
  let props: Record<string, unknown> = {}
  try {
    props = JSON.parse(script?.getAttribute("data-props") ?? "{}")
  } catch {
    errors.push("data-props is not JSON")
  }
  try {
    const make = new Function(
      "DCLogic",
      `${script?.textContent ?? ""}\nreturn typeof Component === "undefined" ? null : Component`
    ) as (base: typeof DCLogic) => (new (p: unknown) => DCLogic) | null
    const Component = make(DCLogic)
    if (Component) component = new Component(props)
    else errors.push("the script defines no class Component")
  } catch (error) {
    errors.push(`the script threw: ${String(error)}`)
  }
  redraw()
  return errors
}
