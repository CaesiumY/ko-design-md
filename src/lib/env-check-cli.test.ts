import { spawnSync } from "node:child_process"
import { readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import {
  ANSWER_FILE,
  ENV_CHECK_DIR,
  codeFileFor,
} from "../../.claude/skills/design-md/scripts/board-prep/env-check"
import { CACHE_ROOT } from "../../.claude/skills/design-md/scripts/board-prep/plan"
import { DESIGN_MD_ENV_CHECK_SCRIPT } from "./skill-asset-paths"

const cache = join(process.cwd(), CACHE_ROOT, `env-check-cli-${process.pid}`)
const answer = join(cache, ENV_CHECK_DIR, ANSWER_FILE)

const run = (mode: string) =>
  spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_ENV_CHECK_SCRIPT, mode, "--cache", cache],
    { encoding: "utf8" }
  ).status

const drawnCode = () =>
  (JSON.parse(readFileSync(codeFileFor(cache), "utf8")) as { code: string })
    .code

afterAll(() => {
  rmSync(cache, { recursive: true, force: true })
  rmSync(codeFileFor(cache), { force: true })
})

describe("env-check CLI", () => {
  it("passes the drawn code once, then asks for a new drawing", () => {
    expect(run("prepare")).toBe(0)
    writeFileSync(answer, JSON.stringify({ code: drawnCode() }))
    expect(run("verify")).toBe(0)
    expect(run("verify")).toBe(2)
  })

  it("clears an earlier answer when it draws again", () => {
    expect(run("prepare")).toBe(0)
    writeFileSync(answer, JSON.stringify({ code: drawnCode() }))
    expect(run("prepare")).toBe(0)
    expect(run("verify")).toBe(3)
  })

  it("fails a wrong answer", () => {
    expect(run("prepare")).toBe(0)
    writeFileSync(answer, JSON.stringify({ code: "0000" }))
    expect(run("verify")).toBe(3)
  })
})
