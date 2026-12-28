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
  DESIGN_MD_APPROVE_SCRIPT,
  DESIGN_MD_APPROVE_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"
import { TERMS_FILE } from "./board-prep/usage-terms"
import { answeredPictures } from "./board-prep/usage-terms-fixture"
import { CLI_TIMEOUT, loadScript, spawnScript } from "./script-fixture"

// The board approval on an entry cache holding a built board of one artboard
// and two decisions.

const cache = join(process.cwd(), DESIGN_MD_APPROVE_TEST_CACHE)
const project = join(cache, "board-prep/board-src/project")
const doc = join(cache, "approved-decisions.md")

const run = (...args: Array<string>) =>
  loadScript(() => import("./approve"), ...args)
const spawnRun = (...args: Array<string>) =>
  spawnScript(DESIGN_MD_APPROVE_SCRIPT, ...args)

const option = (key: string, label: string, policy: string) => ({
  key,
  label,
  what: `${label} 을 쓴다`,
  evidence_ids: [],
  policy,
  policy_basis: "catalog.md",
})

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(project, { recursive: true })
  mkdirSync(join(cache, "board-prep/board-brief"), { recursive: true })
  writeFileSync(join(project, "Main.dc.html"), "<main>보드</main>\n")
  writeFileSync(join(project, "canvas.json"), "{}\n")
  writeFileSync(
    join(cache, "board-prep/board-brief/decisions.json"),
    JSON.stringify({
      decisions: [
        {
          id: "대표색",
          question: "어느 노랑을 쓸까요",
          options: [
            option("A", "발행한 노랑", "허용"),
            option("B", "화면의 노랑", "허용"),
          ],
          recommendation: "A",
          why: "발행값이 있다",
          board_assumption: "A 로 그렸다",
        },
        {
          id: "다크",
          question: "어두운 화면을 실을까요",
          options: [
            option("A", "지어 싣기", "정책 위반"),
            option("B", "밝은 화면만", "허용"),
          ],
          recommendation: "B",
          why: "다크를 보지 못했다",
          board_assumption: "밝은 화면만 그렸다",
        },
      ],
      stop_conditions: [],
    })
  )
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("approve.ts", () => {
  it(
    "asks with the table, approves, and asks again once the board changes",
    async () => {
      const first = await run("ask", "--cache", cache)
      expect(first.status).toBe(4)
      expect(first.out).toMatch(/OPTION 다크 A \[정책 위반, 고를 수 없음\]/)
      expect(existsSync(doc)).toBe(false)

      const approved = await run(
        "answer",
        "--cache",
        cache,
        "--change",
        "대표색=B"
      )
      expect(approved.status).toBe(0)
      expect(readFileSync(doc, "utf8")).toContain("화면의 노랑")
      expect((await run("ask", "--cache", cache)).status).toBe(0)

      writeFileSync(join(project, "Main.dc.html"), "<main>고친 보드</main>\n")
      const again = await run("ask", "--cache", cache)
      expect(again.status).toBe(4)
      expect(again.out).toContain("STALE")
    },
    CLI_TIMEOUT
  )

  it(
    "says the page captures were left out, not lost, when the terms are why",
    async () => {
      writeFileSync(join(cache, TERMS_FILE), answeredPictures(["그림"]))
      expect((await run("ask", "--cache", cache)).out).not.toContain("LEFT_OUT")

      const collect = join(cache, "board-prep/collect")
      mkdirSync(collect, { recursive: true })
      const target = { name: "home", url: "https://brand.test/", width: 375 }
      writeFileSync(
        join(collect, "done.json"),
        JSON.stringify({ done: [target], files: [{ path: "home-375.png" }] })
      )
      writeFileSync(join(collect, "home-375.png"), "x")
      const asked = (await run("ask", "--cache", cache)).out
      expect(asked).toContain("LEFT_OUT")
      expect(asked).not.toContain("NO_PICTURE")
      rmSync(join(cache, TERMS_FILE))
      expect((await run("ask", "--cache", cache)).out).not.toContain("LEFT_OUT")
    },
    CLI_TIMEOUT
  )

  it(
    "names each picture the board was drawn without",
    async () => {
      const dir = join(cache, "board-prep/logo")
      mkdirSync(dir, { recursive: true })
      const files = ["icon-aaaa.svg", "icon-bbbb.svg"]
      for (const file of files) writeFileSync(join(dir, file), "<svg/>\n")
      writeFileSync(
        join(dir, "index.json"),
        JSON.stringify({
          candidates: files.map((file) => ({
            file: `board-prep/logo/${file}`,
          })),
        })
      )
      writeFileSync(
        join(cache, "board-prep/board-brief/assets.md"),
        "| board-prep/logo/icon-aaaa.svg | /_blob/aa11 |\n"
      )
      const asked = await run("ask", "--cache", cache)
      expect(asked.status).toBe(4)
      expect(asked.out).toContain("NO_PICTURE board-prep/logo/icon-bbbb.svg")
      expect(asked.out).not.toContain("NO_PICTURE board-prep/logo/icon-aaaa")
    },
    CLI_TIMEOUT
  )

  it(
    "approves nothing when the user picks an option that breaks policy",
    () => {
      const refused = spawnRun("answer", "--cache", cache, "--change", "다크=A")
      expect(refused.status).toBe(4)
      expect(existsSync(doc)).toBe(false)
      expect(existsSync(join(cache, "board-prep/approval.json"))).toBe(false)
    },
    CLI_TIMEOUT
  )

  it(
    "says whether the published files are the local board byte for byte",
    async () => {
      const copy = join(cache, "published")
      cpSync(project, copy, { recursive: true })
      expect(
        (await run("published", "--cache", cache, "--from", copy)).status
      ).toBe(0)
      writeFileSync(join(copy, "canvas.json"), "{ }\n")
      const differs = await run("published", "--cache", cache, "--from", copy)
      expect(differs.status).toBe(4)
      expect(differs.out).toMatch(/DIFFERS canvas\.json/)
    },
    CLI_TIMEOUT
  )

  // An entry whose logo was answered with 후보 찾기 picks it in the table;
  // the approval names the picked file so Stage 4a places it only then.
  const deferLogo = (withDecision: boolean) => {
    const logoDir = join(cache, "board-prep/logo")
    mkdirSync(logoDir, { recursive: true })
    writeFileSync(join(logoDir, "deferred.json"), "{}\n")
    writeFileSync(join(logoDir, "icon-aaaa.svg"), "<svg/>\n")
    writeFileSync(
      join(logoDir, "index.json"),
      JSON.stringify({
        candidates: [
          {
            file: "board-prep/logo/icon-aaaa.svg",
            kind: "icon",
            url: "https://a.test/icon.svg",
            page: "https://a.test/",
          },
        ],
      })
    )
    if (!withDecision) return
    const path = join(cache, "board-prep/board-brief/decisions.json")
    const json = JSON.parse(readFileSync(path, "utf8")) as {
      decisions: Array<unknown>
    }
    json.decisions.push({
      id: "logo",
      question: "카탈로그에 어느 로고를 놓을까요",
      options: [
        {
          ...option("A", "파비콘의 심볼", "허용"),
          file: "board-prep/logo/icon-aaaa.svg",
        },
      ],
      recommendation: "A",
      why: "브랜드 도메인이 서빙하는 심볼",
      board_assumption: "A 를 그렸다",
    })
    writeFileSync(path, JSON.stringify(json))
  }

  it(
    "names the picked logo file once the board is approved",
    () => {
      deferLogo(true)
      const approved = spawnRun("answer", "--cache", cache)
      expect(approved.status).toBe(0)
      expect(approved.out).toContain(
        `LOGO ${join(cache, "board-prep/logo/icon-aaaa.svg")}`
      )
    },
    CLI_TIMEOUT
  )

  it(
    "refuses a table that leaves out the logo pick it waits for",
    async () => {
      deferLogo(false)
      const asked = await run("ask", "--cache", cache)
      expect(asked.status).toBe(2)
      expect(asked.out).toContain('no "logo" decision')
      expect((await run("answer", "--cache", cache)).status).toBe(2)
      expect(existsSync(doc)).toBe(false)
    },
    CLI_TIMEOUT
  )

  // When the review rounds end with blocking findings left, the approval
  // screen names them at the top before the decision table.
  it(
    "names the blocking findings the last review round left",
    async () => {
      const review = join(cache, "board-prep/board-review")
      mkdirSync(review, { recursive: true })
      const block = {
        id: "r3-1-app-01",
        axis: 1,
        board: "Main",
        severity: "block",
        where: "보드",
        problem: "막대 끝 색이 다르다",
        evidence: "",
        fix: "",
        fix_owner: "tokens",
      }
      writeFileSync(
        join(review, "board-review-3.json"),
        JSON.stringify({
          round: 3,
          by_board: { Main: [block] },
          other_owners: [],
        })
      )
      const checked = {
        round: 3,
        kept: [block],
        carried: [
          { ...block, id: "r1-4-main-02", severity: "warn", problem: "좁다" },
        ],
        dropped: [],
        blocks: 1,
        review_agents: 5,
        missing_decisions: ["카테고리 고르기"],
      }
      const check = join(review, "revise-3.json")
      writeFileSync(check, JSON.stringify(checked))
      const asked = await run("ask", "--cache", cache)
      expect(asked.status).toBe(4)
      expect(asked.out).toContain(
        "BLOCKING r3-1-app-01 Main: 막대 끝 색이 다르다"
      )
      expect(asked.out.indexOf("BLOCKING")).toBeLessThan(
        asked.out.indexOf("DECISION")
      )
      expect(asked.out).toContain("한 바퀴 더 / 이대로 승인 / 취소")
      expect(asked.out).toContain("LEFT warn r1-4-main-02 Main: 좁다")
      expect(asked.out).toContain("AGENTS 5 (review 5, fix 0)")
      expect(asked.out).toContain("MISSING_DECISION 카테고리 고르기")

      // A check written before the count was kept.
      const uncounted = { ...checked, review_agents: undefined }
      writeFileSync(check, JSON.stringify(uncounted))
      expect((await run("ask", "--cache", cache)).out).toContain(
        "AGENTS unknown"
      )

      const unasked = await run("answer", "--cache", cache)
      expect(unasked.status).toBe(4)
      expect(unasked.out).toContain("BLOCKING r3-1-app-01 Main")
      expect(existsSync(doc)).toBe(false)

      const kept = await run("answer", "--cache", cache, "--with-blocking")
      expect(kept.status).toBe(0)
      expect(existsSync(doc)).toBe(true)
    },
    CLI_TIMEOUT
  )
})
