import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_ADOPTED,
  DESIGN_MD_BOARD_PREP_KB_CLAIMS,
  DESIGN_MD_BOARD_PREP_KB_VERIFY,
  DESIGN_MD_RESEARCH_SCRIPT,
  DESIGN_MD_RESEARCH_TEST_CACHE,
  readRepoFile,
} from "../../../../src/lib/skill-asset-paths"
import { REFUTE_LENSES } from "./board-prep/bundles"

// The research steps as the skill runs them on an entry cache: the path check
// of the design, the bundle plan after extraction, and merging and adoption
// after the refute round. Each writes its file last, and a call that finds the
// file skips the step, which is how a run broken off resumes in a new session.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_RESEARCH_TEST_CACHE)
const research = join(cache, "board-prep/research")
const round1 = join(research, "round-1")

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_RESEARCH_SCRIPT, ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}
const step = (name: string, ...more: Array<string>) =>
  run(name, "--cache", cache, ...more)
const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"))
const putJson = (path: string, value: unknown) => {
  mkdirSync(join(path, ".."), { recursive: true })
  writeFileSync(path, JSON.stringify(value))
}

const angle = (id: string, file: string, double_read: boolean) => ({
  id,
  focus: `${file} 의 색과 글자`,
  layer: "web",
  files: [file],
  double_read,
})
const draft = (file = "raw/b.css") => ({
  angles: [angle("css", "raw/a.css", true), angle("more-css", file, false)],
  absence_checks: [{ statement: "웹폰트가 없다", files: ["raw/a.css"] }],
})
const claims = (angleId: string, n: number) => ({
  angle: angleId,
  claims: Array.from({ length: n }, (_, i) => ({
    id: `${angleId}-${i + 1}`,
    statement: `${angleId} 의 사실 ${i + 1}`,
    absence: false,
  })),
})

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(join(cache, "raw"), { recursive: true })
  writeFileSync(join(cache, "raw/a.css"), "body{}")
  writeFileSync(join(cache, "raw/b.css"), "a{}")
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("research design and bundle plan", () => {
  it(
    "checks the draft's paths, writes the design, then skips",
    { timeout: CLI_TIMEOUT },
    () => {
      expect(step("design").out).toContain("NO_DRAFT")

      putJson(join(research, "design-draft.json"), draft("raw/none.css"))
      const bad = step("design")
      expect(bad.status, bad.out).toBe(3)
      expect(bad.out).toContain("raw/none.css is not in the entry cache")
      expect(existsSync(join(research, "design.json"))).toBe(false)

      putJson(join(research, "design-draft.json"), draft())
      const good = step("design")
      expect(good.status, good.out).toBe(0)
      expect(good.out).toContain("DESIGN_DONE")
      expect(good.out).toContain("이번 라운드: 각도 2개, 뽑기 에이전트 3개")
      expect(readJson(join(research, "design.json")).angles).toHaveLength(2)

      // A later draft does not replace the checked design.
      putJson(join(research, "design-draft.json"), draft("raw/none.css"))
      const again = step("design")
      expect(again.status, again.out).toBe(0)
      expect(again.out).toContain("DESIGN_SKIPPED")
      expect(again.out).toContain("이번 라운드: 각도 2개, 뽑기 에이전트 3개")
    }
  )

  it(
    "names the claim files extraction has not left, then plans the bundles",
    { timeout: CLI_TIMEOUT },
    () => {
      putJson(join(research, "design-draft.json"), draft())
      expect(step("design").status).toBe(0)
      expect(step("bundles", "--round", "1").out).toContain("NO_CLAIMS")

      putJson(join(round1, "claims/css.json"), claims("css", 2))
      putJson(join(round1, "claims/more-css.json"), claims("more-css", 1))
      const short = step("bundles", "--round", "1")
      expect(short.status, short.out).toBe(3)
      expect(short.out).toContain("MISSING_CLAIMS: claims/css.read2.json")
      expect(short.out).toContain("RERUN_ANGLES: css")
      expect(existsSync(join(round1, "bundles.json"))).toBe(false)

      putJson(join(round1, "claims/css.read2.json"), claims("css", 1))
      const done = step("bundles", "--round", "1")
      expect(done.status, done.out).toBe(0)
      expect(done.out).toContain("BUNDLES_DONE")
      const plan = readJson(join(round1, "bundles.json"))
      expect(plan.round).toBe(1)
      expect(plan.lenses).toEqual([...REFUTE_LENSES])
      expect(plan.bundles).toMatchObject([{ key: "web", claims: 4 }])
      expect(plan.absence).toMatchObject([
        { bundle: "web", file: "web-absence.json" },
      ])

      rmSync(join(round1, "claims/css.read2.json"))
      const again = step("bundles", "--round", "1")
      expect(again.status, again.out).toBe(0)
      expect(again.out).toContain("BUNDLES_SKIPPED")
    }
  )
})

describe("merging and adoption", () => {
  // The KB reference input laid out as round 1, with the bundle plan its
  // verify files answer.
  const layOut = () => {
    cpSync(
      join(process.cwd(), DESIGN_MD_BOARD_PREP_KB_CLAIMS),
      join(round1, "claims"),
      { recursive: true }
    )
    cpSync(
      join(process.cwd(), DESIGN_MD_BOARD_PREP_KB_VERIFY),
      join(round1, "verify"),
      { recursive: true }
    )
    rmSync(join(round1, "verify/adopted.json"))
    putJson(join(round1, "bundles.json"), {
      round: 1,
      lenses: [...REFUTE_LENSES],
      bundles: ["published", "type", "web-render"].map((key) => ({
        key,
        title: key,
        layer: key,
        sources: [],
        claims: 0,
      })),
      absence: [
        {
          bundle: "type",
          file: "absence-font.json",
          related: [],
          claims: [],
          browser: false,
        },
      ],
    })
  }

  it("waits for the bundle plan", { timeout: CLI_TIMEOUT }, () => {
    const r = step("adopt", "--round", "1")
    expect(r.status, r.out).toBe(3)
    expect(r.out).toContain("NO_BUNDLES")
  })

  it(
    "names a verdict file the refute round has not left",
    { timeout: CLI_TIMEOUT },
    () => {
      layOut()
      rmSync(join(round1, "verify/type-reach.json"))
      const r = step("adopt", "--round", "1")
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain("MISSING_VERIFY: verify/type-reach.json")
      expect(r.out).toContain("RERUN_BUNDLES: type")
      expect(existsSync(join(round1, "adopted.json"))).toBe(false)
    }
  )

  it(
    "writes the KB adoption table, then skips",
    { timeout: CLI_TIMEOUT },
    () => {
      layOut()
      const r = step("adopt", "--round", "1")
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("ADOPTED: 채택 7, 정정 채택 7, 반증 2, 미확인 1")
      expect(readJson(join(round1, "adopted.json"))).toEqual(
        JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_ADOPTED))
      )

      rmSync(join(round1, "verify/type-value.json"))
      const again = step("adopt", "--round", "1")
      expect(again.status, again.out).toBe(0)
      expect(again.out).toContain("ADOPT_SKIPPED")
    }
  )

  it("refuses a bad call", { timeout: CLI_TIMEOUT }, () => {
    expect(step("adopt").status).toBe(2)
    expect(step("adopt", "--round", "0").status).toBe(2)
    expect(run("adopt", "--cache", "/tmp", "--round", "1").status).toBe(2)
    expect(step("refute").status).toBe(2)
  })
})
