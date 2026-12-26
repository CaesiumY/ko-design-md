import { readFileSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import { captured, defined } from "./defined"

describe("defined", () => {
  it("returns a present value, falsy ones included", () => {
    expect(defined(["a"][0])).toBe("a")
    expect(defined([0][0])).toBe(0)
    expect(defined([""][0])).toBe("")
  })

  it("throws on undefined, saying what was missing", () => {
    expect(() => defined([][0], "the first list item")).toThrow(
      "expected the first list item, got undefined"
    )
  })

  it("throws on null, as querySelector returns for no match", () => {
    expect(() => defined(null)).toThrow("expected a value, got null")
  })
})

describe("captured", () => {
  it("returns a numbered group, an empty one included", () => {
    const match = defined(/^(\w+)=(\d*)$/.exec("width="))
    expect(captured(match, 1)).toBe("width")
    expect(captured(match, 2)).toBe("")
  })

  it("returns a named group", () => {
    const match = defined(/^(?<key>\w+)=/.exec("width=4"))
    expect(captured(match, "key")).toBe("width")
  })

  it("throws on a group the match did not take part in, naming it and the match", () => {
    const match = defined(/^(\w+)(?:=(\d+))?$/.exec("width"))
    expect(() => captured(match, 2)).toThrow(
      "expected capture group 2 of width, got undefined"
    )
    expect(() => captured(match, "key")).toThrow(
      "expected capture group key of width, got undefined"
    )
  })

  it("names what the group holds when told", () => {
    const match = defined(/^(\w+)(?:=(\d+))?$/.exec("width"))
    expect(() => captured(match, 2, "the width's value")).toThrow(
      "expected the width's value, got undefined"
    )
  })
})

const DEFINED = "src/lib/defined.ts"
const COLLECTOR = "scripts/audit-contrast-collector.ts"

function functionNamed(file: string, name: string): ts.FunctionDeclaration {
  const source = ts.createSourceFile(
    file,
    readFileSync(join(process.cwd(), file), "utf8"),
    ts.ScriptTarget.Latest,
    true
  )
  const found: Array<ts.FunctionDeclaration> = []
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) {
      found.push(node)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  expect(found, `functions named ${name} in ${file}`).toHaveLength(1)
  return defined(found[0])
}

type Shape = string | Array<Shape>

// The shape leaves out comments and layout but keeps a line break that ends a
// statement, and a parameter reads as its position, so the two functions
// may name their parameters differently.
function bodyShape(fn: ts.FunctionDeclaration): Shape {
  const params = fn.parameters.map((p) => p.name.getText())
  const shape = (node: ts.Node): Shape => {
    const children = node.getChildren().filter((child) => !ts.isJSDoc(child))
    if (children.length > 0) {
      return [defined(ts.SyntaxKind[node.kind]), ...children.map(shape)]
    }
    const at = ts.isIdentifier(node) ? params.indexOf(node.text) : -1
    return at === -1 ? node.getText() : `<parameter ${at + 1}>`
  }
  return shape(defined(fn.body, "a function body"))
}

describe("present, the copy of defined in the contrast collector", () => {
  it("has the same body as defined", () => {
    expect(
      bodyShape(functionNamed(COLLECTOR, "present")),
      `the body of present in ${COLLECTOR} differs from defined in ${DEFINED}: ` +
        "make present match defined"
    ).toEqual(bodyShape(functionNamed(DEFINED, "defined")))
  })
})
