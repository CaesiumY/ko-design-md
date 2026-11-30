import { describe, expect, it } from "vitest"
import {
  collectDir,
  doneMarker,
  pageName,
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

  it("writes only under the entry cache's board-prep folder", () => {
    const cache = "/repo/.claude/cache/design-md/kb"
    expect(collectDir(cache)).toBe(
      "/repo/.claude/cache/design-md/kb/board-prep/collect"
    )
    expect(recordFile(cache, { name: "a-test", width: 375 })).toBe(
      "/repo/.claude/cache/design-md/kb/board-prep/collect/a-test-375.json"
    )
    for (const bad of [
      "/repo/services",
      "/repo/public/preview/kb",
      "/repo/.claude/cache/design-md",
    ])
      expect(() => collectDir(bad), bad).toThrow(
        /\.claude\/cache\/design-md\/\{slug\}/
      )
  })
})
