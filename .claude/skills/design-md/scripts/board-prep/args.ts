// Board prep: the one reader of the `pnpm board-prep:*` commands' arguments.
// Each command says which modes and flags it takes; whatever else it is given
// is a bad call, which the commands exit 2 on.

import { BOARD_SUFFIX } from "./canvas"
import { DEFAULT_WIDTHS, UsageError, entryCache, planOf } from "./plan"
import type { CollectPlan } from "./plan"

// An artboard's name is its file name without the suffix; nothing that could
// leave the project folder.
const BOARD_NAME = /^[A-Za-z0-9_-]{1,80}$/

/** What a call, or one mode of it, takes besides `--cache`. */
export interface CallShape {
  /** Flags with a value that must be given. */
  needs?: Array<string>
  /** Flags with a value that may be given. */
  takes?: Array<string>
  /** Flags without a value. */
  switches?: Array<string>
  /** Those of `needs` and `takes` whose value is the user's words: it may start with dashes. */
  freeText?: Array<string>
  /** Arguments that are not flags: exactly one, or one and more. */
  operands?: "one" | "some"
}

export interface CallSpec<TMode extends string> extends CallShape {
  /** The first argument's choices, each with what it takes. */
  modes?: Record<TMode, CallShape>
  /** Said for a call of the wrong shape in place of what is wrong with it. */
  usage?: string
}

export interface BoardArgs<TMode extends string = never> {
  mode: TMode
  /** The entry cache, resolved. */
  cacheDir: string
  /** `--boards`: artboard names without `.dc.html`. */
  boards?: Array<string>
  operands: Array<string>
  /** A flag's value as it was given; undefined when it was not. */
  value: (flag: string) => string | undefined
  /** The value of a flag the shape `needs`. */
  required: (flag: string) => string
  has: (flag: string) => boolean
}

/**
 * Reads `[mode] --cache <entry cache>` and what `spec` adds to it. `repoRoot`
 * is the repository whose entry caches `--cache` may name. An unknown
 * argument, a flag without its value, a flag given twice and a folder that is
 * no entry cache each throw a `UsageError`.
 */
export function parseBoardArgs<TMode extends string = never>(
  argv: Array<string>,
  repoRoot: string,
  spec: CallSpec<TMode>
): BoardArgs<TMode> {
  const { modes, usage } = spec
  const bad = (reason: string) =>
    new UsageError(usage === undefined ? reason : `usage: ${usage}`)
  const mode = argv[0] ?? ""
  if (modes !== undefined && !Object.hasOwn(modes, mode))
    throw bad(`the first argument is ${Object.keys(modes).join(", ")}`)
  const shape: CallShape = modes === undefined ? spec : modes[mode as TMode]
  const { needs = [], takes = [], switches = [], freeText = [] } = shape
  const valued = ["--cache", ...needs, ...takes]

  const values = new Map<string, string>()
  const operands: Array<string> = []
  const rest = modes === undefined ? argv : argv.slice(1)
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i] ?? ""
    const isSwitch = switches.includes(arg)
    if (!isSwitch && !valued.includes(arg)) {
      const room =
        shape.operands === "some" ||
        (shape.operands === "one" && operands.length === 0)
      if (arg.startsWith("--") || !room) throw bad(`Unknown argument: ${arg}`)
      operands.push(arg)
      continue
    }
    if (values.has(arg)) throw bad(`${arg} is given twice`)
    if (isSwitch) {
      values.set(arg, "")
      continue
    }
    const value = rest.at(++i)
    // What the user said may start with dashes, unless it is another flag.
    const isFlag = freeText.includes(arg)
      ? [...valued, ...switches].includes(value ?? "")
      : value?.startsWith("--")
    if (value === undefined || isFlag) throw bad(`${arg} requires a value`)
    values.set(arg, value)
  }

  const missing = (what: string) =>
    bad(modes === undefined ? `${what} is required` : `${mode} needs ${what}`)
  for (const flag of ["--cache", ...needs])
    if (!values.has(flag)) throw missing(flag)
  if (shape.operands !== undefined && operands.length === 0)
    throw missing("an argument")

  const required = (flag: string) => {
    const value = values.get(flag)
    if (value === undefined) throw new Error(`${flag} is not a needed flag`)
    return value
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(required("--cache"), repoRoot)
  } catch (error) {
    throw new UsageError((error as Error).message)
  }
  const boards = values.get("--boards")
  return {
    mode: mode as TMode,
    cacheDir,
    ...(boards !== undefined && { boards: parseBoardNames(boards) }),
    operands,
    value: (flag) => values.get(flag),
    required,
    has: (flag) => values.has(flag),
  }
}

/**
 * `parseBoardArgs` on this process's arguments. A bad call is said on stderr
 * under `tag` and gives null: the command exits 2.
 */
export function readBoardArgs<TMode extends string = never>(
  tag: string,
  repoRoot: string,
  spec: CallSpec<TMode>
): BoardArgs<TMode> | null {
  try {
    return parseBoardArgs(process.argv.slice(2), repoRoot, spec)
  } catch (error) {
    if (!(error instanceof UsageError)) throw error
    console.error(`[${tag}] ${error.message}`)
    return null
  }
}

/**
 * The value of `--boards a,b`: one artboard name or more, each a name that
 * stays in the project folder and none named twice.
 */
function parseBoardNames(value: string): Array<string> {
  const names = value.split(",").map((name) => name.trim())
  for (const name of names)
    if (!BOARD_NAME.test(name))
      throw new UsageError(
        `--boards: "${name}" is not an artboard name (the file name without ${BOARD_SUFFIX})`
      )
  const twice = names.find((name, i) => names.indexOf(name) !== i)
  if (twice !== undefined) throw new UsageError(`--boards names ${twice} twice`)
  return names
}

export interface CollectArgs {
  /** The entry cache, resolved. */
  cacheDir: string
  plan: CollectPlan
}

/**
 * `--cache <entry cache> --urls <a,b> [--widths 375,1440]`. Every address must
 * be http(s), every width a positive integer. `repoRoot` is as in
 * `parseBoardArgs`.
 */
export function parseCollectArgs(
  argv: Array<string>,
  repoRoot: string
): CollectArgs {
  const args = parseBoardArgs(argv, repoRoot, {
    needs: ["--urls"],
    takes: ["--widths"],
  })
  const { cacheDir } = args
  const list = args
    .required("--urls")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean)
  // Without this an empty list reads as "nothing left to collect" and exits 0.
  if (list.length === 0) throw new UsageError("--urls names no address")
  for (const url of list) {
    let protocol = ""
    try {
      protocol = new URL(url).protocol
    } catch {
      // reported below
    }
    if (protocol !== "http:" && protocol !== "https:")
      throw new UsageError(`--urls: not an http(s) address: ${url}`)
  }
  const widthText = args.value("--widths")
  const widths =
    widthText === undefined
      ? [...DEFAULT_WIDTHS]
      : widthText.split(",").map((w) => Number(w.trim()))
  if (widths.length === 0 || widths.some((w) => !Number.isInteger(w) || w <= 0))
    throw new UsageError(
      `--widths must list positive integers, got ${widthText}`
    )
  // Named twice, a width would open every page twice at it, and the marker
  // would list the same page at the same width twice.
  const twice = widths.find((w, i) => widths.indexOf(w) !== i)
  if (twice !== undefined) throw new UsageError(`--widths names ${twice} twice`)
  try {
    return { cacheDir, plan: planOf(list, widths) }
  } catch (error) {
    throw new UsageError((error as Error).message)
  }
}
