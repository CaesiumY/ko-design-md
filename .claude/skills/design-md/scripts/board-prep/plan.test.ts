import { resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { defined } from "../../../../../src/lib/defined"
import {
  UsageError,
  checkFinishedNames,
  collectDir,
  doneMarker,
  doneTargets,
  entryCache,
  pageCaptures,
  pageName,
  parseCollectArgs,
  pendingTargets,
  planOf,
  recordFile,
} from "./plan"

// Which pages at which widths a collection still owes. The answer comes only
// from the marker the collector writes last, so a run cut off part-way has no
// marker for what it was doing and does it again, and a call that adds a page
// (a follow-up round needing a new address) collects just that page.

const plan = planOf(["https://a.test/", "https://b.test/x?y=1"], [375, 1440])

describe("board-prep collection plan", () => {
  it("owes every page at every width when nothing has finished", () => {
    expect(pendingTargets(null, plan)).toEqual([
      { name: "a-test", url: "https://a.test/", width: 375 },
      { name: "a-test", url: "https://a.test/", width: 1440 },
      { name: "b-test-x-y-1", url: "https://b.test/x?y=1", width: 375 },
      { name: "b-test-x-y-1", url: "https://b.test/x?y=1", width: 1440 },
    ])
  })

  it("skips a finished collection", () => {
    const marker = JSON.stringify(
      doneMarker(pendingTargets(null, plan), [], "2026-11-30T00:00:00Z")
    )
    expect(pendingTargets(marker, plan)).toEqual([])
  })

  it("owes only what a later call adds", () => {
    const marker = JSON.stringify(
      doneMarker(pendingTargets(null, plan), [], "2026-11-30T00:00:00Z")
    )
    const more = planOf(["https://a.test/", "https://c.test/"], [375, 1440])
    expect(pendingTargets(marker, more)).toEqual([
      { name: "c-test", url: "https://c.test/", width: 375 },
      { name: "c-test", url: "https://c.test/", width: 1440 },
    ])
    const wider = planOf(["https://a.test/"], [768])
    expect(pendingTargets(marker, wider)).toEqual([
      { name: "a-test", url: "https://a.test/", width: 768 },
    ])
  })

  it("does not open again a page set aside for an install prompt", () => {
    const [first, ...rest] = pendingTargets(null, plan)
    const shown = defined(first, "the first target")
    const marker = JSON.stringify(
      doneMarker(rest, [], "2026-11-30T00:00:00Z", null, [
        { ...shown, reason: "보안프로그램을 설치해 주십시오." },
      ])
    )
    expect(pendingTargets(marker, plan)).toEqual([])
    expect(doneTargets(marker)).toEqual(rest)
  })

  it("keeps the pages set aside by an earlier call", () => {
    const [shown, ...rest] = pendingTargets(null, plan)
    const aside = {
      ...defined(shown, "the first target"),
      reason: "보안 프로그램 설치가 필요합니다.",
    }
    const first = doneMarker(rest, [], "2026-11-30T00:00:00Z", null, [aside])
    const next = doneMarker(
      pendingTargets(null, planOf(["https://c.test/"], [375])),
      [],
      "2026-12-01T00:00:00Z",
      JSON.stringify(first)
    )
    expect(next.set_aside).toEqual([aside])
    expect(pendingTargets(JSON.stringify(next), plan)).toEqual([])
  })

  it("lists a finished page's captures at every width, and only those on disk", () => {
    const file = (path: string) => ({ path, bytes: 1, sha256: "0" })
    const marker = JSON.stringify(
      doneMarker(
        pendingTargets(null, plan),
        [
          file("a-test-1440.png"),
          file("a-test-375.json"),
          file("a-test-375.png"),
          file("b-test-x-y-1-375.json"),
          file("c-test-375.png"),
        ],
        "2026-12-25T00:00:00Z"
      )
    )
    expect(pageCaptures(marker, "a-test")).toEqual([
      "board-prep/collect/a-test-375.png",
      "board-prep/collect/a-test-1440.png",
    ])
    expect(pageCaptures(marker, "b-test-x-y-1")).toEqual([])
    expect(pageCaptures(marker, "c-test")).toEqual([])
    expect(pageCaptures(null, "a-test")).toEqual([])
  })

  it("does not trust a marker it cannot read", () => {
    expect(pendingTargets("{", plan)).toHaveLength(4)
    expect(pendingTargets('{"done":"yes"}', plan)).toHaveLength(4)
  })

  it("keeps the marker's earlier pages when a later call adds one", () => {
    const first = doneMarker(
      pendingTargets(null, plan),
      [],
      "2026-11-30T00:00:00Z"
    )
    const next = doneMarker(
      pendingTargets(null, planOf(["https://c.test/"], [375])),
      [],
      "2026-11-30T01:00:00Z",
      JSON.stringify(first)
    )
    expect(pendingTargets(JSON.stringify(next), plan)).toEqual([])
    expect(next.done).toContainEqual({
      name: "c-test",
      url: "https://c.test/",
      width: 375,
    })
  })

  it("names a page from its address", () => {
    expect(
      pageName("https://www.Example.co.kr/quics?page=C016505#loading")
    ).toBe("example-co-kr-quics-page-c016505")
    expect(() =>
      planOf(["https://a.test/x", "https://a.test/x/"], [375])
    ).toThrow(/same name/)
  })

  // A Korean letter in a path takes nine characters of the name, so an
  // ordinary address would pass the 255 bytes a file name may have, and the
  // record could not be written however often the call was repeated.
  it("keeps the record's file name short for a long address", () => {
    const long = "https://x.com/" + "상품안내카드혜택".repeat(4)
    const name = pageName(long)
    expect(name).toMatch(/^x-com-ec-83-81-[a-z0-9-]+-[0-9a-f]{8}$/)
    expect(Buffer.byteLength(`${name}-1440.json`)).toBeLessThanOrEqual(120)
    expect(pageName(long)).toBe(name)
    // The same beginning, another page.
    expect(pageName(`${long}?tab=2`)).not.toBe(name)
    expect(pageName(`${long}안내`)).not.toBe(name)
    // What made two short addresses one page still does.
    expect(pageName(`${long}/`)).toBe(name)
    expect(() => planOf([long, `${long}/`], [375])).toThrow(/same name/)
    // A short name is left as it was.
    expect(pageName("https://x.com/card")).toBe("x-com-card")
    // A cut that ends on a separator drops it: one "-" before the hash.
    const edge = `https://x.com/${"a".repeat(73)}/${"b".repeat(20)}`
    expect(pageName(edge)).toMatch(/^x-com-a{73}-[0-9a-f]{8}$/)
  })

  // A fragment that is a route ("#/card") is another screen of a single-page
  // site; an anchor ("#loading") is a place on the same page.
  it("names a hash route apart, and an anchor not", () => {
    expect(pageName("https://x.com/#/home")).toBe("x-com-home")
    expect(pageName("https://x.com/#!/card")).toBe("x-com-card")
    expect(
      planOf(["https://x.com/#/home", "https://x.com/#/card"], [375]).pages
    ).toHaveLength(2)
    expect(() =>
      planOf(["https://x.com/page", "https://x.com/page#top"], [375])
    ).toThrow(/same name/)
    // A hash route reads into the name as a path does.
    expect(() =>
      planOf(["https://x.com/#/home", "https://x.com/home"], [375])
    ).toThrow(/same name/)
  })

  // The name check within one call is not enough: a later call naming a page
  // whose name an earlier call already wrote would overwrite that record while
  // the marker kept both addresses as finished.
  it("refuses a page whose name an earlier call already finished", () => {
    const pairs: Array<[string, string]> = [
      ["https://a.test/x", "https://a.test/x/"],
      ["https://a.test/Products", "https://a.test/products"],
    ]
    for (const [earlier, later] of pairs) {
      const marker = JSON.stringify(
        doneMarker(
          pendingTargets(null, planOf([earlier], [375])),
          [],
          "2026-11-30T00:00:00Z"
        )
      )
      const next = planOf([later], [1440])
      expect(() => checkFinishedNames(marker, next)).toThrow(UsageError)
      expect(() => checkFinishedNames(marker, next)).toThrow(earlier)
      expect(() => checkFinishedNames(marker, next)).toThrow(later)
    }
    // The same address again is a resume, not a clash.
    const marker = JSON.stringify(
      doneMarker(pendingTargets(null, plan), [], "2026-11-30T00:00:00Z")
    )
    expect(() => checkFinishedNames(marker, plan)).not.toThrow()
    expect(() => checkFinishedNames(null, plan)).not.toThrow()
  })

  it("refuses a call that names no page", () => {
    const root = resolve("/repo")
    const cache = resolve(root, ".claude/cache/design-md/kb")
    for (const urls of [",", " ", " , "])
      expect(
        () => parseCollectArgs(["--cache", cache, "--urls", urls], root),
        JSON.stringify(urls)
      ).toThrow(UsageError)
    expect(
      parseCollectArgs(
        ["--cache", cache, "--urls", "https://a.test/, "],
        root
      ).plan.pages.map((page) => page.url)
    ).toEqual(["https://a.test/"])
  })

  // A width named twice would open every page twice at it, and the marker
  // would list the same page at the same width twice.
  it("refuses a width named twice", () => {
    const root = resolve("/repo")
    const cache = resolve(root, ".claude/cache/design-md/kb")
    const call = (widths: string) =>
      parseCollectArgs(
        ["--cache", cache, "--urls", "https://a.test/", "--widths", widths],
        root
      )
    for (const widths of ["375,375", "1440, 375 ,1440", "375,375.0"]) {
      expect(() => call(widths), widths).toThrow(UsageError)
      expect(() => call(widths), widths).toThrow(/--widths names \d+ twice/)
    }
    expect(call("375,1440").plan.widths).toEqual([375, 1440])
  })

  // The guard judges the path after `..` and relative parts are resolved, and
  // only a folder directly under this repository's own cache passes. `resolve`
  // builds the expectations so the test reads the same on Windows and Linux.
  it("writes only under the entry cache's board-prep folder", () => {
    const root = resolve("/repo")
    const cache = resolve(root, ".claude/cache/design-md/kb")
    const collect = resolve(cache, "board-prep/collect")
    expect(entryCache(cache, root)).toBe(cache)
    expect(collectDir(cache, root)).toBe(collect)
    expect(collectDir(`${cache}/`, root)).toBe(collect)
    expect(collectDir(".claude/cache/design-md/kb", root, root)).toBe(collect)
    expect(recordFile(cache, root, { name: "a-test", width: 375 })).toBe(
      resolve(collect, "a-test-375.json")
    )
    for (const bad of [
      "/repo/services",
      "/repo/public/preview/kb",
      "/repo/.claude/cache/design-md",
      "/repo/.claude/cache/design-md/..",
      "/repo/.claude/cache/design-md/kb/..",
      "/repo/.claude/cache/design-md/../../../public/.claude/cache/design-md/x",
      "/repo/public/.claude/cache/design-md/x",
      "/elsewhere/.claude/cache/design-md/kb",
      "/repo/.claude/cache/design-md/kb/inner",
      "public/.claude/cache/design-md/x",
    ])
      expect(() => collectDir(bad, root, root), bad).toThrow(
        /\.claude\/cache\/design-md\/\{slug\}/
      )
  })
})
