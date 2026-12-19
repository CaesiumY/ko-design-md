// The local output folders under `.claude/` are listed three times: in
// `.gitignore`, in `eslint.config.js` `ignores`, and (in effect) in what
// `tsconfig.json` leaves out. Nothing ties the three together, so the test
// beside this file checks each `.gitignore` folder against what ESLint and tsc
// actually do with a file inside it, rather than comparing the lists as text:
// tsc skips most of these folders because its `**` globs never enter dot
// directories, not because `exclude` names them.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, relative, sep } from "node:path"
import ts from "typescript"
import type { ESLint } from "eslint"

const HERE = "src/lib/claude-ignore-lists.ts"

// A line naming a `.claude` path segment, wherever it sits (`.claude-plugin/`
// and `foo.claude/` are other folders). Whitespace counts as a boundary so a
// line whose leading space makes it a different name is refused, not skipped.
const NAMES_CLAUDE = /(^|[/!\s])\.claude(\/|$)/

// Only the pattern shapes the probe below can stand in for: non-empty folder
// segments with at most one `*` each and no escapes. Any other line that names
// `.claude` throws, so a new kind of entry is read here on purpose rather than
// skipped and passed. A pattern that reaches into `.claude/` without naming it
// (`*-workspace/`, `node_modules`) is not probed: those are repository-wide
// entries, not the `.claude/` local folders this checks.
const SUPPORTED = /^\.claude\/((?!\/)[^*?[\]!/\\\s]*\*?[^*?[\]!/\\\s]*\/)+$/

/** The `.claude/` folders `.gitignore` ignores, without the trailing slash. */
export function claudeIgnoredDirs(gitignore: string): Array<string> {
  return gitignore.split(/\r?\n/).flatMap((raw) => {
    // gitignore drops trailing spaces unless escaped, and nothing else.
    const line = raw.replace(/(?<!\\) +$/, "")
    if (line === "" || line.startsWith("#")) return []
    if (!NAMES_CLAUDE.test(line)) return []
    const path = line.startsWith("/") ? line.slice(1) : line
    if (!SUPPORTED.test(path)) {
      throw new Error(
        `.gitignore entry "${line}" is a shape ${HERE} cannot probe. ` +
          "Use a folder pattern ending in / with at most single * segments, " +
          `or teach ${HERE} the new shape.`
      )
    }
    return [path.slice(0, -1)]
  })
}

/** A file that would sit inside `dir`, its `*` segments filled in. */
function probeFile(dir: string): string {
  return `${dir.replaceAll("*", "probe")}/probe.ts`
}

// "No inputs were found": expected when every probe is left out.
const NO_INPUTS = 18003

/**
 * The repo-relative files tsc would take, out of `files`, under `tsconfig` (a
 * parsed tsconfig.json). The files are made empty in a scratch folder, so the
 * answer comes from tsc's own matching and not from reading the patterns.
 */
export function typecheckedFiles(
  tsconfig: object,
  files: Array<string>
): Array<string> {
  const root = mkdtempSync(join(tmpdir(), "claude-ignore-lists-"))
  try {
    for (const file of files) {
      mkdirSync(dirname(join(root, file)), { recursive: true })
      writeFileSync(join(root, file), "")
    }
    const parsed = ts.parseJsonConfigFileContent(tsconfig, ts.sys, root)
    const errors = parsed.errors.filter((e) => e.code !== NO_INPUTS)
    if (errors.length > 0) {
      const text = errors.map((e) =>
        ts.flattenDiagnosticMessageText(e.messageText, "\n")
      )
      throw new Error(`tsconfig.json did not parse: ${text.join("; ")}`)
    }
    return parsed.fileNames.map((f) => relative(root, f).split(sep).join("/"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

/**
 * One message per `.gitignore` folder that ESLint lints or tsc compiles, each
 * naming the entry to add and the file to add it to. Empty when all agree.
 */
export async function unlistedDirMessages(
  dirs: Array<string>,
  eslint: ESLint,
  tsconfig: object
): Promise<Array<string>> {
  const compiled = new Set(typecheckedFiles(tsconfig, dirs.map(probeFile)))
  const messages: Array<string> = []
  for (const dir of dirs) {
    const probe = probeFile(dir)
    if (!(await eslint.isPathIgnored(probe))) {
      messages.push(
        `.gitignore ignores ${dir}/ but ESLint lints ${probe}: ` +
          `add "${dir}/**" to \`ignores\` in eslint.config.js.`
      )
    }
    if (compiled.has(probe)) {
      messages.push(
        `.gitignore ignores ${dir}/ but tsc compiles ${probe}: ` +
          `add "${dir}" to \`exclude\` in tsconfig.json.`
      )
    }
  }
  return messages
}
