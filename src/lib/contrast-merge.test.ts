import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { spawnSync } from "node:child_process"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest"
import { gitIn, judgeMerge } from "../../scripts/contrast-merge"

// Real repositories, because every answer here is git's: two branches change
// one entry each, main takes the first, and the second merges main and asks
// whether the run it already has still speaks for its entry.

const RUN = "222"
const PREVIEWS = ["baemin", "ridi", "toss"]

const workflow = (os: string, font: string): string =>
  `jobs:\n  contrast:\n    runs-on: ${os}\n    env:\n      NOTO_CJK_VERSION: "${font}"\n`
const lockfile = (playwright: string): string =>
  `packages:\n\n  playwright@${playwright}:\n    resolution: {}\n`
const baseline = (row: string): string =>
  [
    "export const BASELINE_WIDTHS = [375]",
    "export const BASELINE_TABLE = `\\",
    "| slug | theme | kind | measured | elements | fail | borderline | indeterminate |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    `${row}\``,
    "",
  ].join("\n")

const FILES: Record<string, string> = {
  ".github/workflows/ci.yml": workflow("ubuntu-24.04", "1"),
  "pnpm-lock.yaml": lockfile("1.65.1"),
  "src/lib/contrast-baseline.ts": baseline("| old |"),
  "src/lib/contrast.ts": "ratio\n",
  "public/preview/_runtime/frame.css": "frame\n",
  "public/logos/toss.svg": "<svg/>\n",
  "public/logos/ridi.svg": "<svg/>\n",
  "README.md": "readme\n",
  ...Object.fromEntries(
    PREVIEWS.flatMap((slug) => [
      [`services/${slug}.md`, `${slug}\n`],
      [
        `public/preview/${slug}/preview.html`,
        `<link href="/preview/_runtime/frame.css"><img src="/logos/${slug}.svg?v=1">\n`,
      ],
    ])
  ),
}

describe("judgeMerge", () => {
  // Made once and copied for each test: git is slow to start.
  let made: string
  let dir: string
  // The artifact's record of the run that measured the toss branch.
  let recordText: string

  const run = (...args: Array<string>): string => {
    const got = spawnSync(
      "git",
      [
        ...["-c", "user.name=t", "-c", "user.email=t@example.com"],
        ...["-c", "commit.gpgsign=false", "-c", "core.autocrlf=false"],
        ...args,
      ],
      { cwd: dir, encoding: "utf8" }
    )
    if (got.status !== 0) throw new Error(`git ${args[0]}: ${got.stderr}`)
    return got.stdout.trim()
  }
  const commit = (files: Record<string, string>): void => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(join(dir, dirname(path)), { recursive: true })
      writeFileSync(join(dir, path), text)
    }
    run("add", "-A")
    run("commit", "-q", "-m", "change")
  }
  const onMain = (files: Record<string, string>): void => {
    run("checkout", "-q", "main")
    commit(files)
    run("checkout", "-q", "toss-branch")
  }
  const mergeMain = (): void => {
    run("merge", "-q", "--no-edit", "main")
  }
  const judge = (
    over: {
      ref?: string
      recordText?: string | null
      previewSlugs?: Array<string>
    } = {}
  ) =>
    judgeMerge(gitIn(dir), {
      run: RUN,
      recordText,
      ref: "main",
      previewSlugs: PREVIEWS,
      ...over,
    })
  const reasons = (over?: Parameters<typeof judge>[0]): Array<string> => {
    const got = judge(over)
    expect(got.ok).toBe(false)
    return got.ok ? [] : got.reasons
  }

  beforeAll(() => {
    made = mkdtempSync(join(tmpdir(), "contrast-merge-"))
    dir = made
    run("init", "-q", "-b", "main")
    commit(FILES)
    run("checkout", "-q", "-b", "toss-branch")
    commit({ "services/toss.md": "toss, its colour changed\n" })
  })
  afterAll(() => {
    rmSync(made, { recursive: true, force: true })
  })
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "contrast-merge-"))
    cpSync(made, dir, { recursive: true })
    // What CI does for a pull request: measure the base and the head merged.
    // Here main has not moved yet, so that merge has the head's own tree.
    const [main, head, tree] = run(
      ...["rev-parse", "main", "HEAD", "HEAD^{tree}"]
    ).split("\n")
    recordText = JSON.stringify({
      event: "pull_request",
      commit: "c".repeat(40),
      tree,
      parents: [main, head],
    })
  })
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it("lets the later of two PRs keep its run after merging the first, for its own entry alone", () => {
    onMain({
      "services/baemin.md": "baemin, its colour changed\n",
      "src/lib/contrast-baseline.ts": baseline("| new |"),
      "README.md": "not measured\n",
    })
    mergeMain()
    expect(judge()).toEqual({
      ok: true,
      slugs: ["toss"],
      measurer: expect.stringMatching(/^[0-9a-f]{16}$/),
    })
  })

  it("makes the measured tree again when CI's merge of the two is not in the clone", () => {
    onMain({ "services/baemin.md": "baemin, first change\n" })
    const parents = [run("rev-parse", "main"), run("rev-parse", "HEAD")]
    // The tree's id from a second clone, so this one does not hold it.
    const other = mkdtempSync(join(tmpdir(), "contrast-merge-ci-"))
    let tree: string
    try {
      run("clone", "-q", "--no-hardlinks", dir, other)
      const merged = gitIn(other)("merge-tree", "--write-tree", ...parents)
      tree = (merged ?? "").trim()
    } finally {
      rmSync(other, { recursive: true, force: true })
    }
    expect(gitIn(dir)("cat-file", "-e", tree)).toBeNull()
    recordText = JSON.stringify({
      event: "pull_request",
      commit: "c".repeat(40),
      tree,
      parents,
    })
    onMain({ "services/baemin.md": "baemin, second change\n" })
    mergeMain()
    expect(judge()).toMatchObject({ ok: true, slugs: ["toss"] })
  })

  describe("refuses", () => {
    it("a ref that is not a commit", () => {
      expect(reasons({ ref: "nope" })).toEqual([
        "nope is not a commit in this clone",
      ])
    })

    it("a ref the branch has not merged", () => {
      onMain({ "services/baemin.md": "baemin, changed\n" })
      expect(reasons()).toEqual([
        expect.stringMatching(/^HEAD does not hold main: merge it/),
      ])
    })

    it("an artifact that does not say what it measured", () => {
      const said = "run 222's artifact does not say which commit it measured"
      expect(reasons({ recordText: null })).toEqual([said])
      expect(reasons({ recordText: "{}" })).toEqual([said])
    })

    it("a measured commit this clone lacks", () => {
      const gone = "d".repeat(40)
      const record = JSON.stringify({
        event: "pull_request",
        commit: "c".repeat(40),
        tree: "e".repeat(40),
        parents: [run("rev-parse", "main"), gone],
      })
      expect(reasons({ recordText: record })).toEqual([
        `this clone lacks ${gone}, which run 222 measured: git fetch origin ${gone}`,
      ])
    })

    it("a measured tree its parents do not make", () => {
      const record = JSON.stringify({
        ...JSON.parse(recordText),
        tree: "e".repeat(40),
      })
      expect(reasons({ recordText: record })).toEqual([
        expect.stringMatching(
          /^the tree run 222 measured \(e{40}\) is not in this clone/
        ),
      ])
    })

    it.each<[string, Record<string, string>, string]>([
      [
        "a measuring file main changed",
        { "src/lib/contrast.ts": "another ratio\n" },
        "src/lib/contrast.ts",
      ],
      [
        "the shared frame main changed",
        { "public/preview/_runtime/frame.css": "wider\n" },
        "public/preview/_runtime/frame.css",
      ],
      [
        "the font main changed",
        { ".github/workflows/ci.yml": workflow("ubuntu-24.04", "2") },
        "fonts-noto-cjk 1 → 2, the contrast job in .github/workflows/ci.yml",
      ],
      [
        "the runner's OS main changed",
        { ".github/workflows/ci.yml": workflow("ubuntu-26.04", "1") },
        "runner OS ubuntu-24.04 → ubuntu-26.04, the contrast job in .github/workflows/ci.yml",
      ],
      [
        "the Chromium main changed",
        { "pnpm-lock.yaml": lockfile("1.66.0") },
        "playwright 1.65.1 → 1.66.0",
      ],
    ])("%s", (_, files, what) => {
      onMain(files)
      mergeMain()
      expect(reasons()).toEqual([
        `the measuring code changed since run 222: ${what}`,
      ])
    })

    it("a measuring file the branch itself changed after the run", () => {
      commit({ "src/lib/contrast.ts": "another ratio\n" })
      expect(reasons()).toEqual([
        "the measuring code changed since run 222: src/lib/contrast.ts",
      ])
    })

    it.each<[string, Record<string, string>, string]>([
      [
        "document",
        { "services/toss.md": "toss, changed again\n" },
        "services/toss.md",
      ],
      [
        "preview",
        { "public/preview/toss/preview.html": "<p>new</p>\n" },
        "public/logos/toss.svg, public/preview/toss/preview.html",
      ],
      [
        "logo, which the preview names",
        { "public/logos/toss.svg": "<svg id='new'/>\n" },
        "public/logos/toss.svg",
      ],
    ])("an entry whose %s changed after the run", (_, files, what) => {
      commit(files)
      expect(reasons()).toEqual([`toss changed since run 222: ${what}`])
    })

    it("an entry main changed as well", () => {
      onMain({ "public/logos/toss.svg": "<svg id='main'/>\n" })
      mergeMain()
      expect(reasons()).toEqual([
        "toss changed since run 222: public/logos/toss.svg",
      ])
    })

    it("an entry the branch changed only after the run", () => {
      commit({ "services/ridi.md": "ridi, changed\n" })
      expect(reasons()).toEqual([
        "ridi changed since run 222: services/ridi.md",
      ])
    })

    it("a branch that changes no entry", () => {
      commit({ "services/toss.md": "toss\n" })
      expect(reasons()).toEqual([
        "this branch changes no entry against main, so main's record is already the one to keep",
      ])
    })

    it("a branch that only removes an entry, whose rows main still records", () => {
      commit({ "services/toss.md": "toss\n" })
      run("rm", "-q", "-r", "services/ridi.md", "public/preview/ridi")
      run("commit", "-q", "-m", "remove ridi")
      const previewSlugs = PREVIEWS.filter((slug) => slug !== "ridi")
      expect(reasons({ previewSlugs })).toEqual([
        "this branch only removes ridi against main, whose record still holds its rows",
      ])
    })

    it("a branch that changes only the measuring code", () => {
      commit({
        "services/toss.md": "toss\n",
        "src/lib/contrast.ts": "another ratio\n",
      })
      expect(reasons()).toEqual([
        "the measuring code changed since run 222: src/lib/contrast.ts",
      ])
    })

    it("a branch whose run already measured its own change to the measuring code", () => {
      commit({
        "services/toss.md": "toss\n",
        "src/lib/contrast.ts": "another ratio\n",
      })
      const [tree, main, head] = run(
        ...["rev-parse", "HEAD^{tree}", "main", "HEAD"]
      ).split("\n")
      const record = { ...JSON.parse(recordText), tree, parents: [main, head] }
      expect(reasons({ recordText: JSON.stringify(record) })).toEqual([
        "this branch changes the measuring code against main (src/lib/contrast.ts), so every entry has to be measured again",
      ])
    })

    it("a branch that changes an entry and the measuring code, all of it measured", () => {
      commit({ "src/lib/contrast.ts": "another ratio\n" })
      const [tree, main, head] = run(
        ...["rev-parse", "HEAD^{tree}", "main", "HEAD"]
      ).split("\n")
      const record = { ...JSON.parse(recordText), tree, parents: [main, head] }
      expect(reasons({ recordText: JSON.stringify(record) })).toEqual([
        "this branch changes the measuring code against main (src/lib/contrast.ts), so every entry has to be measured again",
      ])
    })

    it("everything at once, so one answer names all there is to fix", () => {
      onMain({ "src/lib/contrast.ts": "another ratio\n" })
      mergeMain()
      commit({ "services/toss.md": "toss, changed again\n" })
      expect(reasons()).toEqual([
        "the measuring code changed since run 222: src/lib/contrast.ts",
        "toss changed since run 222: services/toss.md",
      ])
    })
  })
})
