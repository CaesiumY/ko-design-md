import ts from "typescript"
import { MODEL_NAME } from "./workflow-tiers"
import type { WorkflowTier } from "./workflow-tiers"

/**
 * Wiring checks for a saved workflow script (`.claude/workflows/*.js`), read
 * with the TypeScript parser so a model name inside prompt prose is told apart
 * from one passed as a value. Each problem is one line saying what is wrong and
 * where, for the contract test to print.
 *
 * Scope: a safety net for scripts written in good faith, not a security
 * boundary. It catches what an author slips into by habit or by mistake (a
 * model name typed in place of a tier, a work list written out, a path from
 * this machine) and blocks the common ways around it, such as reaching
 * agent() under another name or running a string as code. A script built to
 * get past it can (a model name joined from pieces, a key assembled at run
 * time, a function reached through Reflect). Some rules name their known gaps
 * beside them; code review is what catches such forms.
 */

type Options = {
  /** The shared tier table every script's `TIER` constant must equal. */
  tiers: Readonly<Record<string, WorkflowTier>>
  /** Catalog slugs and brand names a script must not carry. */
  brands: ReadonlyArray<string>
}

const parse = (source: string) =>
  ts.createSourceFile("workflow.js", source, ts.ScriptTarget.Latest, true)

// Syntax errors, which the parser recovers from without telling. The runtime
// runs the body as an async function with `meta` exported, so it is read the
// same way: `export` is blanked and the body wrapped, one line above. The
// TypeScript parser names the line; the engine then compiles the body without
// running it, which also catches rules the parser lets by (`await` in a plain
// arrow, `break` outside a loop).
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
  body: string
) => () => Promise<void>
const syntaxErrors = (source: string): Array<string> => {
  const body = source.replace(/^export(?=\s)/m, "      ")
  const last = source.split("\n").length
  const parsed = (
    ts.transpileModule(`async function workflow() {\n${body}\n}`, {
      reportDiagnostics: true,
      fileName: "workflow.js",
    }).diagnostics ?? []
  ).map((d) => {
    const at =
      d.file && d.start !== undefined
        ? d.file.getLineAndCharacterOfPosition(d.start).line
        : last
    const message = ts.flattenDiagnosticMessageText(d.messageText, " ")
    return `line ${Math.min(Math.max(at, 1), last)}: syntax error: ${message}`
  })
  if (parsed.length > 0) return parsed
  try {
    new AsyncFunction(body)
    return []
  } catch (e) {
    return [`syntax error: ${e instanceof Error ? e.message : String(e)}`]
  }
}

const walk = (node: ts.Node, visit: (n: ts.Node) => void) => {
  visit(node)
  node.forEachChild((child) => walk(child, visit))
}

// Whether a node sits in no function: at the top of the script or in a block
// there (`if`, `try`, `{ }`), where a name holds one value for the whole run.
const outsideFunctions = (n: ts.Node): boolean =>
  !ts.findAncestor(n.parent, ts.isFunctionLike)

// Only a const outside functions carries a list from args: a let can be given
// another list later, and a name declared inside a function would also vouch
// for an outer name it shadows.
const isOuterConst = (d: ts.VariableDeclaration) =>
  ts.isVariableDeclarationList(d.parent) &&
  (d.parent.flags & ts.NodeFlags.Const) !== 0 &&
  outsideFunctions(d)

// A tier table as JSON with tiers and fields in key order, so the order the
// table is written in does not count.
const byKey = <T>([a]: [string, T], [b]: [string, T]) => (a < b ? -1 : 1)
const sorted = (table: Record<string, WorkflowTier>) =>
  JSON.stringify(
    Object.entries(table)
      .sort(byKey)
      .map(([name, tier]) => [name, Object.entries(tier).sort(byKey)])
  )

// The names a node binds, and whether it binds them at the top of the
// script: a parameter, a declaration, a catch variable, a function or class.
const boundNames = (n: ts.Node): { names: Array<string>; top: boolean } => {
  if (ts.isParameter(n)) return { names: bindingNames(n.name), top: false }
  if (ts.isVariableDeclaration(n))
    return {
      names: bindingNames(n.name),
      top:
        ts.isVariableDeclarationList(n.parent) &&
        ts.isVariableStatement(n.parent.parent) &&
        ts.isSourceFile(n.parent.parent.parent),
    }
  if (
    (ts.isFunctionDeclaration(n) ||
      ts.isFunctionExpression(n) ||
      ts.isClassDeclaration(n) ||
      ts.isClassExpression(n)) &&
    n.name
  )
    return { names: [n.name.text], top: ts.isSourceFile(n.parent) }
  return { names: [], top: false }
}

// Steps on one result, not on a list (agent(…).then(r => agent(…))).
const PROMISE_STEPS = ["then", "catch", "finally"]

// The names a declaration binds. With `plain`, a destructured name with a
// default (`{ a = ["x"] } = args`) is left out, since it may hold the default;
// an empty one (`{ a = [] } = args`) adds no items, so its name stays.
const bindingNames = (name: ts.BindingName, plain = false): Array<string> =>
  ts.isIdentifier(name)
    ? [name.text]
    : name.elements.flatMap((e) =>
        ts.isBindingElement(e) &&
        !(
          plain &&
          e.initializer &&
          !(
            ts.isArrayLiteralExpression(e.initializer) &&
            e.initializer.elements.length === 0
          )
        )
          ? bindingNames(e.name, plain)
          : []
      )

// `Array.from({ length: n }, …)` runs n times, so n is the list to judge.
const lengthOf = (e: ts.Expression): ts.Expression => {
  const length =
    ts.isObjectLiteralExpression(e) &&
    e.properties.find(
      (p) =>
        ts.isPropertyAssignment(p) &&
        ts.isIdentifier(p.name) &&
        p.name.text === "length"
    )
  return length && ts.isPropertyAssignment(length) ? length.initializer : e
}

// A function written in place, a name declared as one, or a member of an
// object literal (`h.run`), that calls agent() itself or through a function it
// calls the same ways. Brackets and casts are looked through and either branch
// of `?:` counts. Names are followed three deep.
const agentFunction = (file: ts.SourceFile, a: ts.Node, depth = 0): boolean => {
  let e = a
  while (
    ts.isParenthesizedExpression(e) ||
    ts.isAsExpression(e) ||
    ts.isSatisfiesExpression(e) ||
    ts.isNonNullExpression(e)
  )
    e = e.expression
  if (ts.isConditionalExpression(e))
    return [e.whenTrue, e.whenFalse].some((b) => agentFunction(file, b, depth))
  if (ts.isIdentifier(e)) {
    const found = depth < 3 ? declaredAs(file, e.text) : undefined
    return !!found && agentFunction(file, found, depth + 1)
  }
  if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression)) {
    const obj = depth < 3 ? declaredAs(file, e.expression.text) : undefined
    const member =
      obj && ts.isObjectLiteralExpression(obj)
        ? obj.properties.find((p) => propName(p) === e.name.text)
        : undefined
    const fn =
      member && ts.isPropertyAssignment(member)
        ? member.initializer
        : member && ts.isShorthandPropertyAssignment(member)
          ? member.name
          : member
    return !!fn && agentFunction(file, fn, depth + 1)
  }
  return (
    (ts.isArrowFunction(e) ||
      ts.isFunctionExpression(e) ||
      ts.isFunctionDeclaration(e) ||
      ts.isMethodDeclaration(e)) &&
    (callsAgent(e) || callsAgentFunction(file, e, depth))
  )
}

const callsAgentFunction = (
  file: ts.SourceFile,
  fn: ts.Node,
  depth: number
) => {
  let hit = false
  walk(fn, (n) => {
    if (
      !hit &&
      ts.isCallExpression(n) &&
      (ts.isIdentifier(n.expression) ||
        ts.isPropertyAccessExpression(n.expression))
    )
      hit = agentFunction(file, n.expression, depth)
  })
  return hit
}

// Whether a list starts from a parameter of a function around `at`.
const heldByParameter = (at: ts.Node, list: ts.Expression | undefined) => {
  const root = list && rootOf(list)
  if (!root) return false
  for (let f = ts.findAncestor(at.parent, ts.isFunctionLike); f;) {
    if (f.parameters.some((p) => bindingNames(p.name).includes(root)))
      return true
    f = ts.findAncestor(f.parent, ts.isFunctionLike)
  }
  return false
}

// Objects a script could reach the agent() hook through.
const GLOBALS = ["globalThis", "this", "window", "self", "global"]

// Names that run a string as code. `.constructor` (the way to AsyncFunction)
// and `import()` are judged where they are used.
const EVALUATORS = ["eval", "Function"]

// A property name (`x.agent`) or an object key (`{ agent: … }`), not a value.
const isKey = (n: ts.Identifier) =>
  (ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) ||
  (ts.isPropertyAssignment(n.parent) && n.parent.name === n)

// What a name is declared as: a variable's initializer or a function.
const declaredAs = (file: ts.SourceFile, name: string): ts.Node | undefined => {
  let found: ts.Node | undefined
  walk(file, (n) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === name) found = n
  })
  return found ?? constInit(file, name)
}

const constInit = (file: ts.SourceFile, name: string) => {
  let found: ts.Expression | undefined
  walk(file, (n) => {
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.name.text === name &&
      n.initializer
    )
      found = n.initializer
  })
  return found
}

const propName = (p: ts.ObjectLiteralElementLike) =>
  p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))
    ? p.name.text
    : undefined

const prop = (obj: ts.ObjectLiteralExpression, name: string) => {
  const p = obj.properties.find((q) => propName(q) === name)
  return p && ts.isPropertyAssignment(p) ? p.initializer : undefined
}

type Literal =
  string | number | undefined | Array<Literal> | { [key: string]: Literal }

// `literal` reads only plain members, so a table is held to its written
// values only when every member is a plain key with a string or a nested table.
const writtenOut = (e: ts.Expression): boolean =>
  ts.isStringLiteralLike(e) ||
  (ts.isObjectLiteralExpression(e) &&
    e.properties.every(
      (p) =>
        ts.isPropertyAssignment(p) &&
        (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) &&
        writtenOut(p.initializer)
    ))

// What the runtime takes as meta: strings (a template without `${…}`), numbers,
// booleans, null, and arrays and objects of them with plain keys.
const pureLiteral = (e: ts.Expression): boolean =>
  ts.isStringLiteralLike(e) ||
  ts.isNumericLiteral(e) ||
  [
    ts.SyntaxKind.TrueKeyword,
    ts.SyntaxKind.FalseKeyword,
    ts.SyntaxKind.NullKeyword,
  ].includes(e.kind) ||
  (ts.isArrayLiteralExpression(e) && e.elements.every(pureLiteral)) ||
  (ts.isObjectLiteralExpression(e) &&
    e.properties.every(
      (p) =>
        ts.isPropertyAssignment(p) &&
        (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) &&
        pureLiteral(p.initializer)
    ))

// The runtime needs the script to open with `export const meta = …`. Its value
// is read from there, so a `meta` declared further down does not count.
const exportedMeta = (file: ts.SourceFile) => {
  const first = file.statements[0]
  if (
    !first ||
    !ts.isVariableStatement(first) ||
    !first.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ||
    (first.declarationList.flags & ts.NodeFlags.Const) === 0
  )
    return undefined
  const d = first.declarationList.declarations[0]
  return d && ts.isIdentifier(d.name) && d.name.text === "meta"
    ? { value: d.initializer }
    : undefined
}

const META_NOT_LITERAL =
  "meta is not a plain literal: only strings (no `${…}`), non-negative numbers," +
  " true, false, null, and arrays and objects of them"

/** Turns a literal-only expression into a plain value, or `undefined`. */
const literal = (e: ts.Expression | undefined): Literal => {
  if (!e) return undefined
  if (ts.isStringLiteralLike(e)) return e.text
  if (ts.isNumericLiteral(e)) return Number(e.text)
  if (ts.isArrayLiteralExpression(e)) return e.elements.map(literal)
  if (ts.isObjectLiteralExpression(e))
    return Object.fromEntries(
      e.properties.map((p) => [
        propName(p) ?? "",
        ts.isPropertyAssignment(p) ? literal(p.initializer) : undefined,
      ])
    )
  return undefined
}

const within = (n: ts.Node, outer: ts.Node | undefined) =>
  !!outer && n.pos >= outer.pos && n.end <= outer.end

const calleeName = (call: ts.CallExpression) =>
  ts.isIdentifier(call.expression)
    ? call.expression.text
    : ts.isPropertyAccessExpression(call.expression) &&
        ts.isIdentifier(call.expression.expression)
      ? `${call.expression.expression.text}.${call.expression.name.text}`
      : undefined

const FAN_OUTS = [
  "parallel",
  "pipeline",
  "Promise.all",
  "Promise.allSettled",
  "Promise.any",
  "Promise.race",
]

const callsAgent = (node: ts.Node): boolean => {
  let found = false
  walk(node, (n) => {
    if (ts.isCallExpression(n) && calleeName(n) === "agent") found = true
  })
  return found
}

const MUTATORS = ["push", "unshift", "splice", "fill", "copyWithin"]

// Functions that change the object handed to them first.
const CHANGES_FIRST_ARGUMENT = [
  "Object.assign",
  "Object.defineProperty",
  "Object.defineProperties",
  "Object.setPrototypeOf",
  "Reflect.set",
  "Reflect.defineProperty",
  "Reflect.deleteProperty",
  "Reflect.setPrototypeOf",
]

const SAME_ITEMS = ["map", "flatMap", "filter", "slice", "sort", "toSorted"]

const LIST_OF = ["Object.keys", "Object.values", "Object.entries", "Array.from"]

/** The identifier an expression chain like `args.a.map(f)` starts from. */
const rootOf = (e: ts.Expression): string | undefined => {
  if (ts.isIdentifier(e)) return e.text
  if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e))
    return rootOf(e.expression)
  if (ts.isCallExpression(e)) {
    // Object.entries(args.a), Array.from(args.a): the list is the argument.
    const callee = calleeName(e)
    if (callee && LIST_OF.includes(callee) && e.arguments[0])
      return rootOf(lengthOf(e.arguments[0]))
    // A method that keeps to its own items (args.a.filter(…)) leads back to
    // its receiver; one that can take items in (concat) has no known source.
    // A map or flatMap that turns args' items into fixed words is not caught
    // here.
    return ts.isPropertyAccessExpression(e.expression) &&
      SAME_ITEMS.includes(e.expression.name.text)
      ? rootOf(e.expression.expression)
      : undefined
  }
  if (ts.isParenthesizedExpression(e)) return rootOf(e.expression)
  // A missing argument falling back to no items (`args.a ?? []`, or `?? {}`
  // for an object whose entries are read) adds none; a default with items in
  // it is a written list and has no known source.
  if (
    ts.isBinaryExpression(e) &&
    [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(
      e.operatorToken.kind
    ) &&
    ((ts.isArrayLiteralExpression(e.right) && e.right.elements.length === 0) ||
      (ts.isObjectLiteralExpression(e.right) &&
        e.right.properties.length === 0))
  )
    return rootOf(e.left)
  return undefined
}

const tierOf = (p: ts.SpreadAssignment) =>
  ts.isPropertyAccessExpression(p.expression) &&
  ts.isIdentifier(p.expression.expression) &&
  p.expression.expression.text === "TIER"
    ? p.expression.name.text
    : undefined

/** The script's `meta.name`, or `undefined` when meta has no literal name. */
export function workflowScriptName(source: string): string | undefined {
  const meta = exportedMeta(parse(source))?.value
  if (!meta || !ts.isObjectLiteralExpression(meta)) return undefined
  const name = literal(prop(meta, "name"))
  return typeof name === "string" ? name : undefined
}

const LOOPS = [
  ts.SyntaxKind.ForStatement,
  ts.SyntaxKind.ForOfStatement,
  ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.WhileStatement,
  ts.SyntaxKind.DoStatement,
]

// A backslash not starting an escape a prompt uses (\n \r \t \u \x, quotes).
const LONE_BACKSLASH = /\\(?![nrtux0'"`\\$\r\n{])/

// A path from the root (/a/…), home (~/…) or a network share (//host/…), not
// a URL (://) or a/b. From the root it takes two pieces, since one piece
// (/design-md) is a slash command; a share is not read after a colon.
const ABSOLUTE_PATH =
  /(?:^|[\s"'`([=,:])(?:~\/|\/[\w.-]+\/)|(?:^|[\s"'`([=,])\/\/[\w.-]+\//
const ABSOLUTE_INSIDE =
  /[\s"'`([=,:](?:~\/|\/[\w.-]+\/)|[\s"'`([=,]\/\/[\w.-]+\//

// Any way to write a home variable ($X, ${X}, $env:X, ${env:X}, %X%) with any
// home name; Windows ignores case in these names. Read in string values only,
// so a template's `${home}` (a script name) is not taken for one.
const HOME_VARIABLE =
  /(?:\$\{?(?:env:)?|%)(?:HOME|USERPROFILE|HOMEPATH|HOMEDRIVE)\b/i

const PATH_PATTERNS: Array<[string, RegExp]> = [
  ["a drive-letter path", /(?<![A-Za-z])[A-Za-z]:[\\/](?!\/)/],
  ["a home directory", /[\\/](?:Users|home)[\\/]/],
  ["a Git Bash drive path", /(?<![\w.:/}])\/[A-Za-z]\/(?=[\w-]+\/)/],
]

// A Korean name may run on into a particle or a longer name (토스에서,
// 토스뱅크), so only the start is bounded; that keeps 라인 out of 가이드라인.
// Plain words that start with a name are taken out before matching. A name
// that is itself a plain word (구름, 라인) still matches.
const PLAIN_WORDS = [
  "토스트",
  "라인업",
  "리디자인",
  "리디렉트",
  "리디렉션",
  "라인 높이",
  "라인 하이트",
]

// An all-caps name (LINE, SEED, KB) matches only in capitals, so the plain
// words it spells (line, seed) stay usable.
const brandPattern = (brand: string) => {
  const text = brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  if (!/^[\x20-\x7e]+$/.test(brand)) return new RegExp(`(?<![가-힣])${text}`)
  const flags = /^[A-Z0-9]+$/.test(brand) ? "" : "i"
  return new RegExp(`(?<![\\w-])${text}(?![\\w-])`, flags)
}

// Words in catalog names that say what a thing is, not whose it is.
const NAME_WORDS = [
  "design",
  "system",
  "ui",
  "one",
  "for",
  "global",
  "family",
  "service",
  "frame",
  "shop",
  "vibrant",
  "전자",
]

/**
 * The names a catalog name stands for: the whole name and each Latin or
 * Hangul run in it (삼성 One UI → 삼성, LG전자 → LG, Kyobo Design System (KDS)
 * → Kyobo, KDS), less the words in `NAME_WORDS` (a one-word name such as
 * Vibrant included).
 */
export const brandNames = (name: string): Array<string> =>
  [
    name,
    ...(
      name.match(/[0-9]*[A-Za-z][A-Za-z0-9]*|[0-9]*[가-힣][가-힣0-9]*/g) ?? []
    ).filter((w) => w !== name && w.length > 1),
  ].filter((w) => !NAME_WORDS.includes(w.toLowerCase()))

/** Every wiring problem in one saved workflow script; empty when it passes. */
export function checkWorkflowScript(
  source: string,
  opts: Options
): Array<string> {
  const broken = syntaxErrors(source)
  if (broken.length > 0) return broken
  const file = parse(source)
  const out: Array<string> = []
  // Names are looked up by text across the script, so a name declared twice
  // (two functions each with a local `run`) leaves it unclear which one is
  // meant. Only what the lookup reads counts: functions and names given a value
  // (not parameters, catch names or destructured names), and outside functions
  // every declared name, since a list is judged there by name. Top-level names
  // and args have their own rule.
  const declared: Array<{ name: string; at: number }> = []
  const line = (n: ts.Node) =>
    file.getLineAndCharacterOfPosition(n.getStart(file)).line + 1

  const tier = constInit(file, "TIER")
  const exported = exportedMeta(file)
  if (!exported)
    return ["the script does not open with `export const meta = { … }`"]
  const meta = exported.value
  if (!meta || !ts.isObjectLiteralExpression(meta) || !pureLiteral(meta))
    return [META_NOT_LITERAL]
  if (!tier || !ts.isObjectLiteralExpression(tier))
    return ["no literal `const TIER = { … }` tier constant"]

  const written = writtenOut(tier)
  if (!written)
    out.push(
      "the TIER tier constant is not written out: every tier and field needs" +
        " a plain key and a quoted value, with no spread or computed key"
    )
  const tierValue = literal(tier) as Record<string, WorkflowTier>
  const tierName = ts.isVariableDeclaration(tier.parent)
    ? tier.parent.name
    : undefined
  if (written && sorted(tierValue) !== sorted(opts.tiers))
    out.push(
      "the TIER tier constant differs from WORKFLOW_TIERS in src/lib/workflow-tiers.ts:" +
        ` ${JSON.stringify(tierValue)}`
    )

  // An entry that is not an object has no model, so it is named as one.
  const phases = (literal(prop(meta, "phases")) ?? []) as Array<
    { title?: string; model?: string } | undefined
  >
  // Required here, though Workflow takes a phase without one: it is what the
  // agent calls below are held to, so a phase and its agents cannot drift.
  for (const p of phases)
    if (!p?.model)
      out.push(
        `meta phase "${p?.title}" has no model; give the tier model its agents get`
      )
  // Agents are held to the first phase of a title, so a second one with the
  // same title could show any model.
  const titles = phases.map((p) => p?.title)
  for (const title of new Set(titles))
    if (
      title !== undefined &&
      titles.indexOf(title) !== titles.lastIndexOf(title)
    )
      out.push(`meta phase "${title}" appears more than once`)
  // A phase no agent uses is held to no tier, so it could show any model.
  // Skipped once an agent has no options, no literal phase, or a phase that
  // is not a meta title, since its phase is then unknown.
  const usedPhases = new Set<string>()
  const wrongPhases: Array<number> = []

  // Model names may appear only in TIER and anywhere in meta; each phase's
  // model is held to its agents' tier below.
  walk(file, (n) => {
    if (
      ts.isStringLiteralLike(n) &&
      MODEL_NAME.test(n.text) &&
      !within(n, tier) &&
      !within(n, meta)
    )
      out.push(`line ${line(n)}: model name "${n.text}" outside TIER and meta`)
  })

  // Names a list taken from args may travel under (`const list = args.a`,
  // `const { a } = args`). They are gathered before any fan-out is judged, so a
  // function may use a name declared below it.
  const fromArgs = new Set(["args"])
  const topLevel = new Set(
    file.statements.flatMap((st) =>
      ts.isVariableStatement(st)
        ? st.declarationList.declarations.flatMap((d) => bindingNames(d.name))
        : []
    )
  )
  // Names a list is judged by: those declared outside functions, top-level
  // ones and ones in a block there alike.
  const outer = new Set<string>()
  const outerConsts: Array<ts.VariableDeclaration> = []
  walk(file, (n) => {
    if (ts.isVariableDeclaration(n) && outsideFunctions(n)) {
      bindingNames(n.name).forEach((b) => outer.add(b))
      if (isOuterConst(n)) outerConsts.push(n)
    }
  })
  const overArgs = (e: ts.Expression | undefined) => {
    const root = e && rootOf(e)
    return !!root && fromArgs.has(root)
  }

  for (const d of outerConsts)
    if (overArgs(d.initializer))
      bindingNames(d.name, true).forEach((b) => fromArgs.add(b))

  let agents = 0
  walk(file, (n) => {
    // The checks read the first of two equal keys, JS the last, so an object
    // (meta, TIER, agent options) could say one thing and run another.
    if (ts.isObjectLiteralExpression(n)) {
      // A getter and setter pair shares its key by design.
      const keys = n.properties
        .filter((p) => !ts.isGetAccessor(p) && !ts.isSetAccessor(p))
        .map(propName)
        .filter((k) => k !== undefined)
      for (const k of new Set(keys))
        if (keys.indexOf(k) !== keys.lastIndexOf(k))
          out.push(`line ${line(n)}: key "${k}" written twice in one object`)
    }
    // The tier table is read from its literal, and options from agent() calls
    // by that name, so TIER is used only as `...TIER.<tier>` and agent only as
    // the callee; anything else (TIER.probe = …, const run = agent) could hand
    // an agent a model the checks never saw.
    if (
      ts.isIdentifier(n) &&
      n.text === "TIER" &&
      n !== tierName &&
      !isKey(n)
    ) {
      const p = n.parent
      if (!(
        ts.isPropertyAccessExpression(p) &&
        p.expression === n &&
        ts.isSpreadAssignment(p.parent)
      ))
        out.push(`line ${line(n)}: TIER used other than as ...TIER.<tier>`)
    }
    if (
      ts.isIdentifier(n) &&
      n.text === "agent" &&
      !(ts.isCallExpression(n.parent) && n.parent.expression === n) &&
      !isKey(n)
    )
      out.push(`line ${line(n)}: agent used other than by calling it`)
    if (
      (ts.isPropertyAccessExpression(n) &&
        n.name.text === "agent" &&
        GLOBALS.includes(n.expression.getText(file))) ||
      (ts.isElementAccessExpression(n) &&
        ts.isStringLiteralLike(n.argumentExpression) &&
        n.argumentExpression.text === "agent")
    )
      out.push(`line ${line(n)}: agent reached through an object`)
    // Code built from a string is a string to these checks, so an agent() call
    // inside it is never judged. Refused: eval and Function by name or off a
    // global, `.constructor` read or destructured, and import(). Not judged, so
    // review sees them: a key built at run time (`x["constr" + "uctor"]`),
    // Reflect.get or a property descriptor, require, vm, WebAssembly.
    const globalKey = (e: ts.Expression, key: ts.Node) =>
      GLOBALS.includes(e.getText(file)) &&
      (ts.isIdentifier(key) || ts.isStringLiteralLike(key)) &&
      EVALUATORS.includes(key.text)
    if (
      (ts.isIdentifier(n) &&
        EVALUATORS.includes(n.text) &&
        !isKey(n) &&
        !(ts.isMethodDeclaration(n.parent) && n.parent.name === n)) ||
      (ts.isPropertyAccessExpression(n) && globalKey(n.expression, n.name)) ||
      (ts.isElementAccessExpression(n) &&
        globalKey(n.expression, n.argumentExpression)) ||
      (ts.isBindingElement(n) &&
        n.propertyName !== undefined &&
        (ts.isIdentifier(n.propertyName) ||
          ts.isStringLiteralLike(n.propertyName)) &&
        n.propertyName.text === "constructor") ||
      (ts.isPropertyAccessExpression(n) && n.name.text === "constructor") ||
      (ts.isElementAccessExpression(n) &&
        ts.isStringLiteralLike(n.argumentExpression) &&
        n.argumentExpression.text === "constructor") ||
      (ts.isCallExpression(n) &&
        n.expression.kind === ts.SyntaxKind.ImportKeyword)
    )
      out.push(`line ${line(n)}: runs code built from a string`)
    // The work list is what the caller passed: args, and any name holding a
    // list from it, is read, never changed. Not judged here, so review sees
    // them: a changing function reached another way (`globalThis.Object.assign`,
    // `Object["assign"]`, `const { assign } = Object`), a spread first argument,
    // and a helper changing the parameter it was handed.
    if (
      (ts.isBinaryExpression(n) &&
        n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
        n.operatorToken.kind <= ts.SyntaxKind.LastAssignment &&
        fromArgs.has(rootOf(n.left) ?? "")) ||
      (ts.isCallExpression(n) &&
        ts.isPropertyAccessExpression(n.expression) &&
        MUTATORS.includes(n.expression.name.text) &&
        fromArgs.has(rootOf(n.expression.expression) ?? "")) ||
      (ts.isCallExpression(n) &&
        CHANGES_FIRST_ARGUMENT.includes(calleeName(n) ?? "") &&
        !!n.arguments[0] &&
        fromArgs.has(rootOf(n.arguments[0]) ?? "")) ||
      ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) &&
        [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(
          n.operator
        ) &&
        fromArgs.has(rootOf(n.operand) ?? ""))
    )
      out.push(`line ${line(n)}: args changed in the script`)
    // Sources are read by name, so a name that hides args or a top-level
    // name inside a function would let a written list pass as that name.
    const bound = boundNames(n)
    if (ts.isVariableDeclaration(n) && outsideFunctions(n))
      for (const name of bindingNames(n.name))
        declared.push({ name, at: line(n) })
    else if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.initializer
    )
      declared.push({ name: n.name.text, at: line(n) })
    if (ts.isFunctionDeclaration(n) && n.name)
      declared.push({ name: n.name.text, at: line(n) })
    for (const name of bound.names)
      if (name === "args" || (!bound.top && topLevel.has(name)))
        out.push(
          `line ${line(n)}: "${name}" declared again inside the script; give it another name`
        )
    // A var hoists out of its block, so a list kept in one would be judged
    // as a name declared inside a function.
    if (
      ts.isVariableDeclarationList(n) &&
      !(n.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let))
    )
      out.push(`line ${line(n)}: var declares a name; use const or let`)
    if (LOOPS.includes(n.kind))
      out.push(
        `line ${line(n)}: a loop; rounds are driven by the main conversation`
      )
    if (!ts.isCallExpression(n)) return
    const name = calleeName(n)
    // A list held by a parameter of any enclosing function is not judged, as
    // in the method rule below: a stage over args items may fan out over their
    // parts. So a written list a caller passes in (`go(["a"])`, or a
    // parameter's default) is not seen here; review sees it.
    if (
      name &&
      FAN_OUTS.includes(name) &&
      !overArgs(n.arguments[0]) &&
      !heldByParameter(n, n.arguments[0])
    )
      out.push(
        `line ${line(n)}: ${name}() fans out over a list not taken from args`
      )
    // Any method handed a function that calls agent() runs it over its list
    // (map, filter, some, Array.from({ length: 5 }, …)), so that list is held
    // to args when it can be read here: a literal (`[…]`, `"…".split()`,
    // `{ length: 5 }`) or a name declared outside functions. A
    // callback's parameter or a name inside a function is not judged, and
    // neither are recursion, reduce chains, a method reached another way
    // (`list["map"](…)`, `Array.prototype.map.call(…)`), or a callback reached
    // past one object literal (`h["run"]`, `h.a.run`, `this.run`, a class,
    // `.bind`, an object under another name); review sees those.
    const callee = calleeName(n) ?? ""
    if (
      !(
        ts.isCallExpression(n.parent) &&
        FAN_OUTS.includes(calleeName(n.parent) ?? "")
      ) &&
      ts.isPropertyAccessExpression(n.expression) &&
      !FAN_OUTS.includes(callee) &&
      !PROMISE_STEPS.includes(n.expression.name.text) &&
      n.arguments.some((a) => agentFunction(file, a))
    ) {
      const list = LIST_OF.includes(callee)
        ? n.arguments[0] && lengthOf(n.arguments[0])
        : n.expression.expression
      const root = list && rootOf(list)
      if (!root || (outer.has(root) && !fromArgs.has(root)))
        out.push(
          `line ${line(n)}: .${n.expression.name.text}() runs agents over a list not taken from args`
        )
    }
    if (name !== "agent") return
    agents++
    const opt = n.arguments[1]
    if (!opt || !ts.isObjectLiteralExpression(opt)) {
      wrongPhases.push(line(n))
      out.push(
        `line ${line(n)}: agent() has no options object with ...TIER.<tier>`
      )
      return
    }
    // Counted before the option checks below, which return early.
    const phase = literal(prop(opt, "phase"))
    if (typeof phase === "string") usedPhases.add(phase)
    else wrongPhases.push(line(n))
    // Any other way in (shorthand, a computed key, another spread) could set
    // the model or effort past the tier, so only plain keys and tiers pass.
    for (const p of opt.properties) {
      if (ts.isSpreadAssignment(p)) {
        if (!tierOf(p))
          out.push(
            `line ${line(n)}: agent() spreads something other than ...TIER.<tier>`
          )
        continue
      }
      if (ts.isComputedPropertyName(p.name)) {
        out.push(`line ${line(n)}: agent() options use a computed key`)
        continue
      }
      const key = ts.isShorthandPropertyAssignment(p)
        ? p.name.text
        : propName(p)
      if (key === "model" || key === "effort")
        out.push(
          `line ${line(n)}: agent() sets ${key} itself; spread ...TIER.<tier>`
        )
    }
    const tierKeys = opt.properties.flatMap((p) => {
      const key = ts.isSpreadAssignment(p) ? tierOf(p) : undefined
      return key ? [key] : []
    })
    if (tierKeys.length > 1)
      out.push(
        `line ${line(n)}: agent() spreads more than one tier; the last one wins`
      )
    const tierKey = tierKeys.at(-1)
    if (!tierKey || !(tierKey in tierValue)) {
      out.push(`line ${line(n)}: agent() does not spread a TIER tier`)
      return
    }
    const entry = phases.find((p) => p?.title === phase)
    if (typeof phase !== "string" || !entry) {
      wrongPhases.push(line(n))
      out.push(
        `line ${line(n)}: agent() phase "${String(phase)}" is not a meta phase title`
      )
    } else if (entry.model && entry.model !== tierValue[tierKey]?.model)
      out.push(
        `meta phase "${phase}" shows ${entry.model} but its agent gets TIER.${tierKey}`
      )
  })
  if (agents === 0) out.push("no agent() call")
  for (const p of phases)
    if (
      p?.title !== undefined &&
      agents > 0 &&
      wrongPhases.length === 0 &&
      !usedPhases.has(p.title)
    )
      out.push(`meta phase "${p.title}" has no agent() using it`)

  for (const [what, pattern] of PATH_PATTERNS)
    if (pattern.test(source)) out.push(`carries ${what}`)
  // Strings only, so regex literals pass. The value catches an escaped \\;
  // the source catches a lone \ before a letter, which JS folds away (\e -> e).
  walk(file, (n) => {
    if (
      !ts.isStringLiteralLike(n) &&
      !ts.isTemplateHead(n) &&
      !ts.isTemplateMiddle(n) &&
      !ts.isTemplateTail(n)
    )
      return
    if (n.text.includes("\\") || LONE_BACKSLASH.test(n.getText()))
      out.push(`line ${line(n)}: a string carries a backslash path separator`)
    // A path starting at / or ~/ inside a string. A piece joined after a value
    // (`${D}/x/y`, `D + "/x/y"`) may start with /; that is a path under D.
    const piece =
      ts.isTemplateMiddle(n) ||
      ts.isTemplateTail(n) ||
      (ts.isBinaryExpression(n.parent) &&
        n.parent.operatorToken.kind === ts.SyntaxKind.PlusToken &&
        n.parent.right === n &&
        !ts.isStringLiteralLike(n.parent.left))
    if ((piece ? ABSOLUTE_INSIDE : ABSOLUTE_PATH).test(n.text))
      out.push(`line ${line(n)}: a string carries an absolute path`)
    if (HOME_VARIABLE.test(n.text))
      out.push(`line ${line(n)}: a string carries a home variable`)
  })
  // A size after a number (500 KB) is a unit, not the brand KB.
  const prose = PLAIN_WORDS.reduce(
    (t, w) => t.replaceAll(w, ""),
    source.replace(/\d[ \t]*[KMGT]B\b/g, "")
  )
  for (const brand of opts.brands)
    if (brandPattern(brand).test(prose)) out.push(`names the brand "${brand}"`)

  for (const name of new Set(declared.map((d) => d.name))) {
    const lines = declared.filter((d) => d.name === name).map((d) => d.at)
    if (lines.length > 1 && name !== "args" && !topLevel.has(name))
      out.push(
        `lines ${lines.join(", ")}: "${name}" declared more than once; give each its own name`
      )
  }

  return out
}

// The strings an option can hold: its literal, or each branch of a `?:`.
// `undefined` stands for a branch that is not a literal.
const branches = (e: ts.Expression): Array<string | undefined> =>
  ts.isConditionalExpression(e)
    ? [...branches(e.whenTrue), ...branches(e.whenFalse)]
    : [ts.isStringLiteralLike(e) ? e.text : undefined]

/**
 * Agent calls that do not name one of `types`, the agent definitions that
 * list their tools, or that name a type twice, where the last one wins. An
 * agent without one starts with the description of every tool its session has.
 */
export function agentTypeProblems(
  source: string,
  types: ReadonlyArray<string>
): Array<string> {
  const file = parse(source)
  const out: Array<string> = []
  walk(file, (n) => {
    if (!ts.isCallExpression(n) || calleeName(n) !== "agent") return
    const at = file.getLineAndCharacterOfPosition(n.getStart(file)).line + 1
    const opt = n.arguments[1]
    const type =
      opt && ts.isObjectLiteralExpression(opt)
        ? prop(opt, "agentType")
        : undefined
    if (!type) {
      out.push(
        `line ${at}: agent() has no agentType; name one of ${types.join(", ")}`
      )
      return
    }
    if (
      opt &&
      ts.isObjectLiteralExpression(opt) &&
      opt.properties.filter((p) => propName(p) === "agentType").length > 1
    )
      out.push(
        `line ${at}: agent() names agentType more than once; the last one wins`
      )
    for (const name of branches(type))
      if (name === undefined)
        out.push(`line ${at}: agent() agentType is not written out as a string`)
      else if (!types.includes(name))
        out.push(
          `line ${at}: agentType "${name}" is not one of ${types.join(", ")}`
        )
  })
  return out
}

// The argument object of each `Workflow({ … })` call; the lazy body still
// spans a nested object, since it only stops at a brace closing the call.
const WORKFLOW_CALL = /Workflow\s*\(\s*\{([^]*?)\}\s*\)/g
const NAME_KEY = /(?<![\w.])name:\s*["']([\w-]+)["']/
const PATH_KEY = /scriptPath:\s*["'][^"']*\.claude\/workflows\/([\w-]+)\.js["']/

// An inline `script:` may carry its own meta name; it runs no saved script.
// Nested objects (`args: { name: … }`) are dropped so only a top-level name counts.
const topLevel = (body: string): string => {
  const flat = body.replace(/\{[^{}]*\}/g, "")
  return flat === body ? body : topLevel(flat)
}

const callName = (body = "") => {
  const top = topLevel(body)
  return (
    PATH_KEY.exec(top)?.[1] ??
    (/(?<![\w.])script:/.test(top) ? undefined : NAME_KEY.exec(top)?.[1])
  )
}

/**
 * Saved workflow names a skill's prose runs: `Workflow({ name: "x" … })` and
 * `Workflow({ scriptPath: "…/.claude/workflows/x.js" … })`, keys in any order
 * and either quote, in order, once each.
 */
export function workflowNamesIn(prose: string): Array<string> {
  const names = [...prose.matchAll(WORKFLOW_CALL)].map((m) => callName(m[1]))
  return [...new Set(names.filter((n): n is string => !!n))]
}

/** `Workflow({ … })` calls in prose that run no saved script by name or path. */
export function unnamedWorkflowCalls(prose: string): Array<string> {
  return [...prose.matchAll(WORKFLOW_CALL)]
    .filter((m) => !callName(m[1]))
    .map((m) => m[0])
}
