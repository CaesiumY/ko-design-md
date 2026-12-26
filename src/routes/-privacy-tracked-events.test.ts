import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"

// The privacy page tells readers which button presses go to analytics. Pinning
// the files that import `track` keeps a new sender from shipping without anyone
// rereading that page. It counts files only: a new event, property or
// `CopySurface` inside a file already listed passes here and is left to review,
// as does `track` reached by `require`, from a file that is not `.ts` or `.tsx`,
// or through a listed file that exports it again, and a direct `window.va` call.

const FILES_THAT_SEND_EVENTS = [
  "src/hooks/use-copy-feedback.ts",
  "src/routes/services/-components/download-button.tsx",
]

const isAnalytics = (node: ts.Node | undefined): boolean =>
  node !== undefined &&
  ts.isStringLiteralLike(node) &&
  /^@vercel\/analytics(\/|$)/.test(node.text)

// The package's default export is an object that carries `track`.
const namesTrack = (names: ts.NodeArray<ts.ImportOrExportSpecifier>) =>
  names.some(
    (n) =>
      !n.isTypeOnly &&
      ["track", "default"].includes((n.propertyName ?? n.name).text)
  )

// A whole-module form (`va`, `* as va`, `import()`) can reach `track` without naming
// it, so it counts too.
function canReachTrack(node: ts.Node): boolean {
  if (ts.isImportDeclaration(node) && isAnalytics(node.moduleSpecifier)) {
    const clause = node.importClause
    if (!clause || clause.phaseModifier === ts.SyntaxKind.TypeKeyword)
      return false
    if (clause.name) return true
    if (!clause.namedBindings) return false
    return (
      ts.isNamespaceImport(clause.namedBindings) ||
      namesTrack(clause.namedBindings.elements)
    )
  }
  if (ts.isExportDeclaration(node) && isAnalytics(node.moduleSpecifier)) {
    if (node.isTypeOnly) return false
    const clause = node.exportClause
    return (
      !clause || ts.isNamespaceExport(clause) || namesTrack(clause.elements)
    )
  }
  return (
    ts.isCallExpression(node) &&
    node.expression.kind === ts.SyntaxKind.ImportKeyword &&
    isAnalytics(node.arguments[0])
  )
}

function importsTrack(file: string, source: string): boolean {
  const visit = (node: ts.Node): boolean =>
    canReachTrack(node) || (ts.forEachChild(node, visit) ?? false)
  return visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true))
}

function filesThatImportTrack(): Array<string> {
  return readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((file) => join("src", file).replaceAll("\\", "/"))
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => {
      const source = readFileSync(file, "utf8")
      return source.includes("@vercel/analytics") && importsTrack(file, source)
    })
    .sort()
}

describe("the privacy page's account of analytics events", () => {
  it("is reread whenever the list of files that import `track` changes", () => {
    expect(
      filesThatImportTrack(),
      "분석 이벤트를 보내는(`track` 을 import 하는) 파일의 목록이 바뀌었습니다. " +
        "src/routes/privacy.tsx 의 「Vercel Analytics」 항목이 보내는 버튼과 속성을 " +
        "모두 적고 있는지 확인해 그 곁의 주석과 함께 고친 다음, 이 테스트의 " +
        "FILES_THAT_SEND_EVENTS 를 맞추세요."
    ).toEqual(FILES_THAT_SEND_EVENTS)
  })

  it.each([
    ['import { track } from "@vercel/analytics"', true],
    ['import { track as send } from "@vercel/analytics"', true],
    ['import { Analytics, track } from "@vercel/analytics/react"', true],
    ['import va from "@vercel/analytics"', true],
    ['import va, { Analytics } from "@vercel/analytics"', true],
    ['import { default as va } from "@vercel/analytics"', true],
    ['export { default } from "@vercel/analytics"', true],
    ['import type va from "@vercel/analytics"', false],
    ['import * as va from "@vercel/analytics"', true],
    ['const va = await import("@vercel/analytics")', true],
    ['export { track } from "@vercel/analytics"', true],
    ['export * from "@vercel/analytics"', true],
    ['import { Analytics } from "@vercel/analytics/react"', false],
    ['import type { track } from "@vercel/analytics"', false],
    ['import { track } from "./grid"', false],
    ['import { track } from "@vercel/analytics-extra"', false],
    ['const message = "import { track } from @vercel/analytics"', false],
  ])("reads %s as %s", (source, expected) => {
    expect(importsTrack("probe.tsx", source)).toBe(expected)
  })
})
