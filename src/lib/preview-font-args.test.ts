import { describe, expect, it } from "vitest"
import {
  DEFAULT_WIDTHS,
  DEPLOYED_SITE,
  parseFontCheckArgs,
} from "./preview-font-args"
import type { FontCheckArgs } from "./preview-font-args"

const parsed = (...argv: Array<string>): FontCheckArgs => {
  const result = parseFontCheckArgs(argv)
  if (typeof result === "string") throw new Error(result)
  return result
}

describe("parseFontCheckArgs", () => {
  it("opens the deployed site at the four widths when given nothing", () => {
    expect(parsed()).toMatchObject({
      site: DEPLOYED_SITE,
      slugs: null,
      widths: [375, 768, 976, 1440],
      attempts: 3,
    })
    // Phone, tablet, the detail page's embed, desktop.
    expect(DEFAULT_WIDTHS).toEqual([375, 768, 976, 1440])
  })

  it("serves this checkout with --local", () => {
    expect(parsed("--local").site).toBeNull()
  })

  it("refuses --local together with --site, in either order", () => {
    expect(parseFontCheckArgs(["--local", "--site", "https://a.test"])).toMatch(
      /함께 쓸 수 없다/
    )
    expect(parseFontCheckArgs(["--site", "https://a.test", "--local"])).toMatch(
      /함께 쓸 수 없다/
    )
  })

  it("reads --site as an origin, dropping a trailing slash and the scheme's own port", () => {
    expect(parsed("--site", "https://a.test/").site).toBe("https://a.test")
    expect(parsed("--site", "https://a.test:443").site).toBe("https://a.test")
    expect(parsed("--site", "http://127.0.0.1:3000").site).toBe(
      "http://127.0.0.1:3000"
    )
  })

  it("refuses a --site that is not a bare origin", () => {
    for (const bad of [
      "a.test",
      "ftp://a.test",
      "https://a.test/preview",
      "https://a.test/?x=1",
      "https://user:pw@a.test",
      "https://a.test:0",
      "https://a.test\\",
      "",
    ])
      expect(parseFontCheckArgs(["--site", bad]), bad).toMatch(/--site/)
  })

  it("reads --slug as a list with no blanks and no repeats", () => {
    expect(parsed("--slug", "toss,baemin").slugs).toEqual(["toss", "baemin"])
    expect(parsed("--slug", "toss, toss ,,baemin").slugs).toEqual([
      "toss",
      "baemin",
    ])
  })

  it("refuses a --slug with no name in it", () => {
    expect(parseFontCheckArgs(["--slug", ","])).toMatch(/--slug/)
    expect(parseFontCheckArgs(["--slug", ""])).toMatch(/--slug/)
  })

  it("reads each width once", () => {
    expect(parsed("--widths", "375,375,1440").widths).toEqual([375, 1440])
  })

  it("refuses widths that are not whole pixel counts in range", () => {
    for (const bad of [
      "",
      "375,",
      "abc",
      "37.5",
      "100",
      "99999",
      "0x200",
      "0375",
      ",375",
      "375,,768",
      "375, 768",
      "1e3",
      " 375",
      "-375",
    ])
      expect(parseFontCheckArgs(["--widths", bad]), bad).toMatch(/--widths/)
  })

  it("takes the bounds themselves", () => {
    expect(parsed("--widths", "200,4000").widths).toEqual([200, 4000])
    expect(parsed("--attempts", "1", "--workers", "16")).toMatchObject({
      attempts: 1,
      workers: 16,
    })
  })

  it("reads the scheme and host of --site without regard to case", () => {
    expect(parsed("--site", "HTTPS://A.Test").site).toBe("https://a.test")
  })

  it("refuses a flag given twice instead of letting one silently win", () => {
    expect(
      parseFontCheckArgs([
        "--site",
        "https://a.test",
        "--site",
        "https://b.test",
      ])
    ).toMatch(/한 번만/)
    expect(parseFontCheckArgs(["--widths", "375", "--widths", "768"])).toMatch(
      /한 번만/
    )
  })

  it("bounds --attempts, --workers and --budget", () => {
    expect(
      parsed("--attempts", "5", "--workers", "2", "--budget", "7")
    ).toMatchObject({
      attempts: 5,
      workers: 2,
      budgetMinutes: 7,
    })
    // The default ends well before the workflow's 30 minute job limit.
    expect(parsed().budgetMinutes).toBe(18)
    expect(parseFontCheckArgs(["--budget", "26"])).toMatch(/1 이상 25 이하/)
    for (const flag of ["--attempts", "--workers", "--budget"])
      for (const bad of [
        "",
        "0",
        "-1",
        "1.5",
        "x",
        "1,2",
        "3,3",
        "0x3",
        "007",
        "1e0",
        " 3",
        "999",
      ])
        expect(parseFontCheckArgs([flag, bad]), `${flag} ${bad}`).toMatch(flag)
  })

  it("refuses a flag with no value, or one that swallowed the next flag", () => {
    expect(parseFontCheckArgs(["--site"])).toMatch(/값이 필요하다/)
    expect(parseFontCheckArgs(["--slug", "--local"])).toMatch(/값이 필요하다/)
  })

  it("refuses an argument it does not know", () => {
    expect(parseFontCheckArgs(["--nope"])).toMatch(/알 수 없는 인자/)
  })
})
