import { describe, expect, it } from "vitest"
import {
  BROWSER_INSTALL_COMMAND,
  BrowserMissingError,
  isAllowed,
  parseRobots,
} from "./fetch-page"

describe("parseRobots", () => {
  it("collects Disallow rules for the wildcard agent", () => {
    const rules = parseRobots(
      "User-agent: *\nDisallow: /private\nDisallow: /tmp"
    )
    expect(rules.disallow).toEqual(["/private", "/tmp"])
  })

  it("collects Allow rules for the wildcard agent", () => {
    const rules = parseRobots("User-agent: *\nDisallow: /\nAllow: /$")
    expect(rules).toEqual({ allow: ["/$"], disallow: ["/"] })
  })

  it("ignores rules that belong to other named agents", () => {
    const rules = parseRobots(
      "User-agent: BadBot\nDisallow: /\nAllow: /open\n\nUser-agent: *\nDisallow: /admin"
    )
    expect(rules).toEqual({ allow: [], disallow: ["/admin"] })
  })

  it("reads consecutive User-agent lines as one group", () => {
    const rules = parseRobots(
      "User-agent: *\nUser-agent: OtherBot\nDisallow: /a\n\nUser-agent: OtherBot\nDisallow: /b"
    )
    expect(rules.disallow).toEqual(["/a"])
  })

  // A site that slows everyone down and blocks one named bot: the named bot's
  // rules are not everyone's, whatever stands between the two groups.
  it.each([
    ["another record", "User-agent: *\nCrawl-delay: 10\nUser-agent: GPTBot"],
    [
      "a record and a blank line",
      "User-agent: *\nCrawl-delay: 10\n\nUser-agent: GPTBot",
    ],
    [
      "a sitemap line",
      "User-agent: *\nSitemap: https://x.com/s.xml\nUser-agent: AhrefsBot",
    ],
    ["a blank line", "User-agent: *\n\nUser-agent: AhrefsBot"],
  ])("does not join a named agent's group across %s", (_, head) => {
    const rules = parseRobots(`${head}\nDisallow: /`)
    expect(rules).toEqual({ allow: [], disallow: [] })
    expect(isAllowed("https://x.com/products", rules)).toBe(true)
  })

  it("keeps a group's rules after a blank line or a comment line", () => {
    expect(parseRobots("User-agent: *\n\nDisallow: /x").disallow).toEqual([
      "/x",
    ])
    expect(
      parseRobots(
        "User-agent: OtherBot\n# and everyone\nUser-agent: *\nDisallow: /y"
      ).disallow
    ).toEqual(["/y"])
  })

  it("strips comments and blank lines", () => {
    const rules = parseRobots("# header\nUser-agent: *\nDisallow: /x  # nope")
    expect(rules.disallow).toEqual(["/x"])
  })

  it("returns no rules for empty input", () => {
    expect(parseRobots("")).toEqual({ allow: [], disallow: [] })
  })
})

describe("isAllowed", () => {
  const allowed = (robots: string, path: string) =>
    isAllowed(`https://x.com${path}`, parseRobots(`User-agent: *\n${robots}`))

  it("blocks paths under a disallowed prefix", () => {
    expect(allowed("Disallow: /private", "/private/page")).toBe(false)
  })

  it("allows paths outside disallowed prefixes", () => {
    expect(allowed("Disallow: /private", "/public/page")).toBe(true)
  })

  it("allows everything when there are no rules", () => {
    expect(
      isAllowed("https://x.com/anything", { allow: [], disallow: [] })
    ).toBe(true)
  })

  it("reads * as any run of characters", () => {
    expect(allowed("Disallow: /*", "/")).toBe(false)
    expect(allowed("Disallow: /*", "/anything/at/all")).toBe(false)
    expect(allowed("Disallow: /*.do", "/main.do")).toBe(false)
    expect(allowed("Disallow: /*.do", "/a/b.do?x=1")).toBe(false)
    expect(allowed("Disallow: /*.do", "/main")).toBe(true)
    // The dot is a dot, not "any character".
    expect(allowed("Disallow: /*.do", "/xdo")).toBe(true)
  })

  it("reads a trailing $ as the end of the address", () => {
    expect(allowed("Disallow: /*.do$", "/main.do")).toBe(false)
    expect(allowed("Disallow: /*.do$", "/main.do?x=1")).toBe(true)
  })

  it("matches the query string along with the path", () => {
    expect(allowed("Disallow: /*?", "/list?page=2")).toBe(false)
    expect(allowed("Disallow: /*?", "/list")).toBe(true)
  })

  it("reads several stars without slowing down", () => {
    const rule = "Disallow: /*a*a*a*a*a*a*a*a*b"
    const started = Date.now()
    expect(allowed(rule, `/${"a".repeat(200)}`)).toBe(true)
    expect(allowed(rule, `/${"a".repeat(200)}b`)).toBe(false)
    expect(allowed("Disallow: /a*b*c$", "/a-b-c")).toBe(false)
    expect(allowed("Disallow: /a*b*c$", "/a-b-c-d")).toBe(true)
    expect(allowed("Disallow: /a*b$", "/ab")).toBe(false)
    expect(allowed("Disallow: /a*b$", "/a")).toBe(true)
    expect(Date.now() - started).toBeLessThan(1000)
  })

  it("compares a rule and an address written in different percent forms", () => {
    expect(allowed("Disallow: /검색", "/검색/결과")).toBe(false)
    expect(allowed("Disallow: /%ea%b2%80%ec%83%89", "/검색")).toBe(false)
    expect(allowed("Disallow: /검색", "/%EA%B2%80%EC%83%89")).toBe(false)
    expect(allowed("Disallow: /검색", "/검사")).toBe(true)
    expect(allowed("Disallow: /a b", "/a b")).toBe(false)
    expect(allowed("Disallow: /{x}", "/{x}")).toBe(false)
    expect(allowed('Disallow: /a"b', '/a"b')).toBe(false)
    expect(allowed("Disallow: /a^b", "/a^b")).toBe(false)
    expect(allowed("Disallow: /s?q='a", "/s?q='a")).toBe(false)
    // A rule the parser would turn into another path is read as written.
    expect(allowed("Disallow: /.", "/products")).toBe(true)
    expect(allowed("Disallow: /.", "/.well-known/x")).toBe(false)
    expect(allowed("Disallow: /a/../b", "/b")).toBe(true)
    // The same segments spelled with percent signs.
    expect(allowed("Disallow: /%2e", "/products")).toBe(true)
    expect(allowed("Disallow: /%2e", "/%2Ewell-known/x")).toBe(false)
    expect(allowed("Disallow: /%2E%2e/x", "/x")).toBe(true)
    expect(allowed("Disallow: /a/.%2e/b", "/b")).toBe(true)
    expect(allowed("Disallow: /a/%2e%2e/b", "/a/b")).toBe(true)
    // A percent sign that starts no escape is left alone.
    expect(allowed("Disallow: /100%", "/100%")).toBe(false)
    expect(allowed("Disallow: /100%", "/100")).toBe(true)
    // The rule's length is counted as encoded, however it was written.
    expect(allowed("Allow: /한글\nDisallow: /%ED%95%9C", "/한글")).toBe(true)
  })

  it("lets an Allow rule open what a shorter Disallow closes", () => {
    const homeOnly = "Disallow: /\nAllow: /$"
    expect(allowed(homeOnly, "/")).toBe(true)
    expect(allowed(homeOnly, "/products")).toBe(false)
    expect(allowed("Disallow: /a\nAllow: /a/b", "/a/b/c")).toBe(true)
  })

  it("lets the longer rule win, and Allow win a tie", () => {
    expect(allowed("Allow: /a/b\nDisallow: /a/b/c", "/a/b/c/d")).toBe(false)
    expect(allowed("Allow: /a/b\nDisallow: /a/b/c", "/a/b/x")).toBe(true)
    expect(allowed("Disallow: /page\nAllow: /page", "/page")).toBe(true)
  })
})

describe("BrowserMissingError", () => {
  // An installed browser that will not start (a missing system library) and
  // one that is not there both end here; the first line of what the launch
  // said is what tells them apart.
  it("says why the launch failed, in one line, beside the install command", () => {
    const error = new BrowserMissingError(
      new Error("error while loading shared libraries: libnss3.so\ncall log:")
    )
    expect(error.message).toContain(
      "(error while loading shared libraries: libnss3.so)"
    )
    expect(error.message).not.toContain("call log")
    expect(error.message).toContain(BROWSER_INSTALL_COMMAND)
  })

  it("skips a blank first line, and leaves the brackets out when nothing was said", () => {
    expect(
      new BrowserMissingError(new Error("\n  no sandbox\n")).message
    ).toContain("(no sandbox)")
    expect(new BrowserMissingError(new Error("")).message).toContain(
      "will not start. Install it with:"
    )
  })
})
