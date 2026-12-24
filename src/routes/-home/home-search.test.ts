import { describe, expect, it } from "vitest"
import { withoutHomeSearch } from "./home-search"

const SITE = "https://www.getdesign.kr"

describe("withoutHomeSearch", () => {
  it.each([
    ["all three", "/?cat=finance&q=%ED%86%A0%EC%8A%A4&sort=views", "/"],
    ["only one", "/?sort=views", "/"],
    ["one given twice", "/?q=toss&q=krds", "/"],
    ["one with no value", "/?q", "/"],
    ["a name written percent-encoded", "/?%71=toss", "/"],
    [
      "one between others, which stay",
      "/?utm_source=x&q=toss&utm_medium=y",
      "/?utm_source=x&utm_medium=y",
    ],
    ["one before a hash, which stays", "/?q=toss#top", "/#top"],
    ["none", "/", "/"],
    ["none among others", "/?utm_source=a%20b#top", "/?utm_source=a%20b#top"],
    [
      "names that only look alike",
      "/services/toss?tab=q&query=a&Q=b&sorted=c",
      "/services/toss?tab=q&query=a&Q=b&sorted=c",
    ],
  ])("%s", (_name, given, expected) => {
    expect(withoutHomeSearch(SITE + given)).toBe(SITE + expected)
  })
})
