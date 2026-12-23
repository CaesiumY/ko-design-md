import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { parse } from "yaml"
import { defined } from "./defined"

interface Group {
  patterns?: Array<string>
  "exclude-patterns"?: Array<string>
  "dependency-type"?: "development" | "production"
}
type Groups = Record<string, Group>

const BULK = "dev-dependencies"

const LEFT_IN_BULK: Readonly<Record<string, string>> = {
  tanstack:
    "an update that fails a check of its own (a lint config that reports new " +
    "violations) would hold back the router updates the site ships",
}

const readRepoFile = (path: string): string =>
  readFileSync(join(process.cwd(), path), "utf8")

// Dependabot's pattern: `*` is any run of characters, the rest is literal.
function matches(pattern: string, name: string): boolean {
  const literal = pattern
    .split("*")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`))
  return new RegExp(`^${literal.join(".*")}$`).test(name)
}

// `update-types` and `applies-to` are not read, so a group limited to majors or
// to security updates counts as competing with the bulk group.
function takes(group: Group, name: string): boolean {
  if (group["dependency-type"] === "production") return false
  // No `patterns` means every dependency.
  return (
    (group.patterns ?? ["*"]).some((p) => matches(p, name)) &&
    !(group["exclude-patterns"] ?? []).some((p) => matches(p, name))
  )
}

function splitProblems(
  groups: Groups,
  devDependencies: ReadonlyArray<string>,
  leftInBulk: Readonly<Record<string, string>>
): Array<string> {
  const bulk = defined(groups[BULK], `the \`${BULK}\` group`)
  const named = Object.entries(groups).filter(([name]) => name !== BULK)
  if (named.length === 0) throw new Error(`no group but \`${BULK}\` to read`)
  if (devDependencies.length === 0)
    throw new Error("no devDependencies to read")

  const problems = named
    .filter(([group]) => !(group in leftInBulk))
    .flatMap(([group, rules]) =>
      devDependencies
        .filter((name) => takes(rules, name) && takes(bulk, name))
        .map(
          (name) =>
            `\`${name}\` is in the \`${group}\` group and in \`${BULK}\`, so ` +
            `dependabot updates it in the bulk PR: add "${name}" to ` +
            `\`${BULK}\`'s exclude-patterns, or \`${group}\` to LEFT_IN_BULK with the reason`
        )
    )
  for (const group of Object.keys(leftInBulk)) {
    const rules = groups[group]
    const kept = devDependencies.filter(
      (name) => rules && takes(rules, name) && takes(bulk, name)
    )
    if (kept.length === 0) {
      problems.push(
        `LEFT_IN_BULK lists \`${group}\`, but \`${BULK}\` takes no development dependency of that group: drop it`
      )
    }
  }
  return problems
}

describe("splitProblems", () => {
  const groups: Groups = {
    pair: { patterns: ["runner", "@runner/*"] },
    prod: { patterns: ["site"], "dependency-type": "production" },
    [BULK]: {
      "dependency-type": "development",
      "exclude-patterns": ["runner", "@runner/test"],
    },
  }
  const dev = ["runner", "@runner/test", "site", "other"]
  const withExcluded = (...patterns: Array<string>): Groups => ({
    ...groups,
    [BULK]: { ...groups[BULK], "exclude-patterns": patterns },
  })

  it("is empty when the bulk group leaves out what the other groups take", () => {
    expect(splitProblems(groups, dev, {})).toEqual([])
    expect(splitProblems(withExcluded("*runner*"), dev, {})).toEqual([])
  })

  it("names the dependency and the group when the bulk group takes it too", () => {
    const [problem, ...rest] = splitProblems(
      withExcluded("@runner/test"),
      dev,
      {}
    )
    expect(rest).toEqual([])
    expect(problem).toContain("`runner` is in the `pair` group")
  })

  it("sees a dependency its group takes only through a wildcard", () => {
    const [problem, ...rest] = splitProblems(withExcluded("runner"), dev, {})
    expect(rest).toEqual([])
    expect(problem).toContain("`@runner/test` is in the `pair` group")
  })

  it("reads `.` in a pattern as itself and matches the whole name", () => {
    const own = { own: { patterns: ["a.b"] }, [BULK]: {} }
    expect(splitProblems(own, ["axb", "a.b.c", "x-a.b"], {})).toEqual([])
    expect(splitProblems(own, ["a.b"], {})).toHaveLength(1)
  })

  it("lets a listed exception stay in the bulk group", () => {
    expect(splitProblems(withExcluded(), dev, { pair: "why" })).toEqual([])
  })

  it("refuses an exception that keeps nothing in the bulk group", () => {
    // `prod` takes no development dependency, `gone` is no group, and the bulk
    // group already leaves out all of `pair`.
    for (const stale of ["prod", "gone", "pair"]) {
      expect(splitProblems(groups, dev, { [stale]: "why" })).toEqual([
        expect.stringContaining(`LEFT_IN_BULK lists \`${stale}\``),
      ])
    }
  })

  it("throws rather than passing when it reads no groups or no dependencies", () => {
    expect(() => splitProblems({}, dev, {})).toThrow(BULK)
    expect(() => splitProblems({ [BULK]: {} }, dev, {})).toThrow(/no group/)
    expect(() => splitProblems(groups, [], {})).toThrow(/no devDependencies/)
  })
})

describe("dependabot groups ↔ package.json", () => {
  const config = parse(readRepoFile(".github/dependabot.yml")) as {
    updates: Array<{ "package-ecosystem": string; groups?: Groups }>
  }
  const pkg = JSON.parse(readRepoFile("package.json")) as {
    devDependencies: Record<string, string>
  }

  it("leaves development dependencies with a group of their own out of the bulk group", () => {
    const npm = config.updates.filter((u) => u["package-ecosystem"] === "npm")
    expect(npm).toHaveLength(1)
    expect(
      splitProblems(
        defined(npm[0]?.groups, "the npm groups"),
        Object.keys(pkg.devDependencies),
        LEFT_IN_BULK
      )
    ).toEqual([])
  })
})
