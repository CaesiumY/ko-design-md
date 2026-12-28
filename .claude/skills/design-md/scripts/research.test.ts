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
import { LEFTOVER_FILE, leftoverIds } from "./board-prep/report"
import { CLI_TIMEOUT, loadScript, spawnScript } from "./script-fixture"

// The research steps on an entry cache: the path check
// of the design, the bundle plan after extraction, and merging and adoption
// after the refute round. Each writes its file last, and a call that finds the
// file skips the step, which is how a run broken off resumes in a new session.

const cache = join(process.cwd(), DESIGN_MD_RESEARCH_TEST_CACHE)
const research = join(cache, "board-prep/research")
const round1 = join(research, "round-1")

const run = (...args: Array<string>) =>
  loadScript(() => import("./research"), ...args)
const step = (name: string, ...more: Array<string>) =>
  run(name, "--cache", cache, ...more)
const spawnStep = (name: string, ...more: Array<string>) =>
  spawnScript(DESIGN_MD_RESEARCH_SCRIPT, name, "--cache", cache, ...more)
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
    async () => {
      expect((await step("design")).out).toContain("NO_DRAFT")

      putJson(join(research, "design-draft.json"), draft("raw/none.css"))
      const bad = await step("design")
      expect(bad.status, bad.out).toBe(3)
      expect(bad.out).toContain("raw/none.css is not in the entry cache")
      expect(existsSync(join(research, "design.json"))).toBe(false)

      putJson(join(research, "design-draft.json"), draft())
      const good = await step("design")
      expect(good.status, good.out).toBe(0)
      expect(good.out).toContain("DESIGN_DONE")
      expect(good.out).toContain("이번 라운드: 각도 2개, 뽑기 에이전트 3개")
      expect(readJson(join(research, "design.json")).angles).toHaveLength(2)

      // A later draft does not replace the checked design.
      putJson(join(research, "design-draft.json"), draft("raw/none.css"))
      const again = await step("design")
      expect(again.status, again.out).toBe(0)
      expect(again.out).toContain("DESIGN_SKIPPED")
      expect(again.out).toContain("이번 라운드: 각도 2개, 뽑기 에이전트 3개")
    }
  )

  it(
    "names the claim files extraction has not left, then plans the bundles",
    { timeout: CLI_TIMEOUT },
    async () => {
      putJson(join(research, "design-draft.json"), draft())
      expect((await step("design")).status).toBe(0)
      expect((await step("bundles", "--round", "1")).out).toContain("NO_CLAIMS")

      putJson(join(round1, "claims/css.json"), claims("css", 2))
      putJson(join(round1, "claims/more-css.json"), claims("more-css", 1))
      const short = await step("bundles", "--round", "1")
      expect(short.status, short.out).toBe(3)
      expect(short.out).toContain("MISSING_CLAIMS: claims/css.read2.json")
      expect(short.out).toContain("RERUN_ANGLES: css")
      expect(existsSync(join(round1, "bundles.json"))).toBe(false)

      putJson(join(round1, "claims/css.read2.json"), claims("css", 1))
      const done = await step("bundles", "--round", "1")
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
      const again = await step("bundles", "--round", "1")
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
    const r = spawnStep("adopt", "--round", "1")
    expect(r.status, r.out).toBe(3)
    expect(r.out).toContain("NO_BUNDLES")
  })

  it(
    "names a verdict file the refute round has not left",
    { timeout: CLI_TIMEOUT },
    async () => {
      layOut()
      rmSync(join(round1, "verify/type-reach.json"))
      const r = await step("adopt", "--round", "1")
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain("MISSING_VERIFY: verify/type-reach.json")
      expect(r.out).toContain("RERUN_BUNDLES: type")
      expect(existsSync(join(round1, "adopted.json"))).toBe(false)
    }
  )

  it(
    "sends back a bundle whose cluster file lacks a cluster's members",
    { timeout: CLI_TIMEOUT },
    async () => {
      layOut()
      const file = join(round1, "verify/type-clusters.json")
      const written = readJson(file)
      delete written.clusters[0].member_ids
      putJson(file, written)
      const r = await step("adopt", "--round", "1")
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain("[research] PROBLEM verify/type-clusters.json")
      expect(r.out).toContain("RERUN_BUNDLES: type")
      expect(existsSync(join(round1, "adopted.json"))).toBe(false)
    }
  )

  it(
    "sends back a bundle whose verdict file has no verdict list",
    { timeout: CLI_TIMEOUT },
    async () => {
      layOut()
      putJson(join(round1, "verify/type-reach.json"), { verdict: [] })
      const r = await step("adopt", "--round", "1")
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain(
        "[research] PROBLEM verify/type-reach.json has no verdicts list"
      )
      expect(r.out).toContain("RERUN_BUNDLES: type")
      expect(existsSync(join(round1, "adopted.json"))).toBe(false)
    }
  )

  it(
    "sends back a bundle whose verdict is none of the five words",
    { timeout: CLI_TIMEOUT },
    async () => {
      layOut()
      const file = join(round1, "verify/type-reach.json")
      const written = readJson(file)
      written.verdicts[0].verdict = "확인되지 않음"
      putJson(file, written)
      const r = await step("adopt", "--round", "1")
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain(
        "[research] PROBLEM verify/type-reach.json: entry 1 needs a cluster_id and a verdict of 확인, 정정, 반증, 미확인 or 미검토"
      )
      expect(r.out).toContain("RERUN_BUNDLES: type")
      expect(existsSync(join(round1, "adopted.json"))).toBe(false)
    }
  )

  it(
    "writes the KB adoption table, then skips",
    { timeout: CLI_TIMEOUT },
    async () => {
      layOut()
      const r = await step("adopt", "--round", "1")
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("ADOPTED: 채택 7, 정정 채택 7, 반증 2, 미확인 1")
      expect(readJson(join(round1, "adopted.json"))).toEqual(
        JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_ADOPTED))
      )

      rmSync(join(round1, "verify/type-value.json"))
      const again = await step("adopt", "--round", "1")
      expect(again.status, again.out).toBe(0)
      expect(again.out).toContain("ADOPT_SKIPPED")
    }
  )

  it("refuses a bad call", { timeout: CLI_TIMEOUT }, async () => {
    expect((await step("adopt")).status).toBe(2)
    expect((await step("gaps")).status).toBe(2)
    expect((await step("adopt", "--round", "0")).status).toBe(2)
    expect((await run("adopt", "--cache", "/tmp", "--round", "1")).status).toBe(
      2
    )
    expect((await step("refute")).status).toBe(2)
    expect((await step("adopt", "--round", "1", "--round", "2")).status).toBe(2)
    expect((await step("design", "--cache", cache)).status).toBe(2)
  })
})

describe("the gap check and the follow-up rounds", () => {
  const gapsDraft = (round: number, tasks: Array<unknown>) =>
    putJson(join(research, `round-${round}/gaps-draft.json`), { tasks })
  const adopted = (round: number) =>
    putJson(join(research, `round-${round}/adopted.json`), { rows: [] })
  const designed = async () => {
    putJson(join(research, "design-draft.json"), draft())
    expect((await step("design")).status).toBe(0)
  }
  const gaps = (round: number) => step("gaps", "--round", String(round))

  it(
    "waits for the round's adoption table",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      const r = await gaps(1)
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain("NO_ADOPTED")
    }
  )

  it(
    "asks for the gap check, then opens the next round on its new tasks",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      adopted(1)
      expect((await gaps(1)).out).toContain("NO_DRAFT")

      gapsDraft(1, [
        angle("css", "raw/a.css", false),
        { ...angle("logo", "raw/b.css", true), focus: "로고 파일과 색" },
      ])
      const r = await gaps(1)
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("NEXT_ROUND: 2")
      expect(r.out).toContain("이번 라운드: 각도 1개, 뽑기 에이전트 2개")
      expect(r.out).toContain("SEEN: css")
      expect(readJson(join(research, "round-2/angles.json")).angles).toEqual([
        { ...angle("logo", "raw/b.css", true), focus: "로고 파일과 색" },
      ])
      expect(readJson(join(round1, "gaps.json"))).toMatchObject({
        round: 1,
        next: 2,
        stop: null,
      })

      // The next round's bundle step reads the angles the check wrote.
      putJson(join(research, "round-2/claims/logo.json"), claims("logo", 1))
      putJson(
        join(research, "round-2/claims/logo.read2.json"),
        claims("logo", 1)
      )
      expect((await step("bundles", "--round", "2")).out).toContain(
        "BUNDLES_DONE"
      )

      // Called again in another session, the decided round is skipped.
      gapsDraft(1, [])
      const again = await gaps(1)
      expect(again.status, again.out).toBe(0)
      expect(again.out).toContain("GAPS_SKIPPED")
      expect(again.out).toContain("NEXT_ROUND: 2")
    }
  )

  it(
    "stops when the check names no task",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      adopted(1)
      gapsDraft(1, [])
      const r = spawnStep("gaps", "--round", "1")
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("STOP: no-tasks")
      expect(existsSync(join(research, "round-2"))).toBe(false)
      expect(existsSync(join(cache, LEFTOVER_FILE))).toBe(false)
    }
  )

  it(
    "blocks a task whose file is not in the cache",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      adopted(1)
      gapsDraft(1, [angle("logo", "raw/none.svg", false)])
      const r = await gaps(1)
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain("GAPS_BLOCKED")
      expect(r.out).toContain("raw/none.svg is not in the entry cache")
      expect(existsSync(join(round1, "gaps.json"))).toBe(false)
    }
  )

  it(
    "has an address collected before the round that needs it starts",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      adopted(1)
      const url = "https://example.com/app"
      gapsDraft(1, [
        { ...angle("app", "raw/a.css", false), focus: "앱 화면", urls: [url] },
      ])
      const first = await gaps(1)
      expect(first.status, first.out).toBe(3)
      expect(first.out).toContain(`COLLECT_FIRST: ${url}`)
      expect(existsSync(join(research, "round-2"))).toBe(false)

      const collect = join(cache, "board-prep/collect")
      putJson(join(collect, "example-com-app-375.json"), { ok: true })
      putJson(join(collect, "done.json"), {
        done: [{ url, name: "example-com-app", width: 375 }],
        set_aside: [],
      })
      const r = await gaps(1)
      expect(r.status, r.out).toBe(0)
      const [task] = readJson(join(research, "round-2/angles.json")).angles
      expect(task.files).toEqual([
        "raw/a.css",
        "board-prep/collect/example-com-app-375.json",
      ])
      expect(task.urls).toBeUndefined()
    }
  )

  it(
    "drops an address the collector did not finish or set aside",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      adopted(1)
      const shut = "https://example.com/shut"
      const aside = "https://example.com/aside"
      gapsDraft(1, [
        {
          ...angle("shut", "raw/a.css", false),
          focus: "닫힌 화면",
          urls: [shut],
        },
        {
          ...angle("aside", "raw/b.css", false),
          focus: "설치 화면",
          urls: [aside],
        },
      ])
      const collect = join(cache, "board-prep/collect")
      putJson(join(collect, "example-com-shut-375.json"), {
        ok: false,
        status: 403,
      })
      putJson(join(collect, "done.json"), {
        done: [],
        set_aside: [
          { url: aside, name: "example-com-aside", width: 375, reason: "설치" },
        ],
      })
      const r = await gaps(1)
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain(`UNOPENED: ${shut}`)
      expect(r.out).toContain(`UNOPENED: ${aside}`)
      expect(
        readJson(join(research, "round-2/angles.json")).angles.map(
          (a: { files: Array<string> }) => a.files
        )
      ).toEqual([["raw/a.css"], ["raw/b.css"]])
    }
  )

  // The last round opens no next round, so a task's uncollected address or
  // missing file holds nothing back: the task is kept as left over.
  it(
    "neither collects nor checks paths for tasks the last round leaves",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      adopted(3)
      gapsDraft(3, [
        {
          ...angle("app", "raw/none.svg", false),
          focus: "앱 화면",
          urls: ["https://example.com/app"],
        },
      ])
      const r = await gaps(3)
      expect(r.status, r.out).toBe(0)
      expect(r.out).not.toContain("COLLECT_FIRST")
      expect(r.out).toContain("STOP: limit")
      expect(r.out).toContain("LEFT: app")
      expect(
        leftoverIds(readFileSync(join(cache, LEFTOVER_FILE), "utf8"))
      ).toEqual(["app"])
    }
  )

  it(
    "blocks a malformed task the last round leaves before writing it",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      adopted(3)
      for (const bad of [
        null,
        { ...angle("app", "raw/b.css", false), files: "raw/b.css" },
        { ...angle("app", "raw/b.css", false), id: undefined },
        { ...angle("app", "raw/b.css", false), focus: "" },
      ]) {
        gapsDraft(3, [bad])
        const r = await gaps(3)
        expect(r.status, r.out).toBe(3)
        expect(r.out).toContain("GAPS_BLOCKED")
        expect(existsSync(join(cache, LEFTOVER_FILE))).toBe(false)
        expect(existsSync(join(research, "round-3/gaps.json"))).toBe(false)
      }
    }
  )

  it(
    "blocks a malformed task of a round that opens the next",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      adopted(1)
      for (const bad of [
        null,
        { ...angle("app", "raw/b.css", false), urls: "https://a.test/" },
        { ...angle("app", "raw/b.css", false), urls: ["/pricing"] },
        { ...angle("app", "raw/b.css", false), urls: ["ftp://a.test/x"] },
      ]) {
        gapsDraft(1, [bad])
        const r = await gaps(1)
        expect(r.status, r.out).toBe(3)
        expect(r.out).toContain("GAPS_BLOCKED")
        expect(r.out).not.toContain("COLLECT_FIRST")
        expect(existsSync(join(research, "round-1/gaps.json"))).toBe(false)
      }
    }
  )

  it(
    "stops after the second follow-up round and keeps what is left",
    { timeout: CLI_TIMEOUT },
    async () => {
      await designed()
      adopted(3)
      gapsDraft(3, [
        { ...angle("voice", "raw/b.css", false), focus: "말투 안내" },
      ])
      const r = await gaps(3)
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("STOP: limit")
      expect(r.out).toContain("LEFT: voice")
      expect(readJson(join(research, "round-3/gaps.json"))).toMatchObject({
        round: 3,
        next: null,
        stop: "limit",
        left: [{ id: "voice" }],
      })
      expect(existsSync(join(research, "round-4"))).toBe(false)
      // The research report's 남은 것 section is checked against this file.
      const leftover = readFileSync(join(cache, LEFTOVER_FILE), "utf8")
      expect(leftoverIds(leftover)).toEqual(["voice"])
      expect(JSON.parse(leftover).angles).toMatchObject([
        { id: "voice", focus: "말투 안내" },
      ])
    }
  )
})
