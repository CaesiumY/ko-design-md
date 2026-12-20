import { describe, expect, it } from "vitest"
import { MAX_FOLLOW_UPS, decideFollowUp } from "./rounds"

// After a round is adopted, the gap check's tasks decide whether one more
// round of extraction, clustering and refuting runs.

const task = (
  id: string,
  files = [`raw/${id}.css`],
  focus = `${id} 을 본다`
) => ({
  id,
  focus,
  layer: "web",
  files,
  double_read: false,
})

describe("deciding a follow-up round", () => {
  it("allows two follow-up rounds after the first", () => {
    expect(MAX_FOLLOW_UPS).toBe(2)
  })

  // The last round's tasks are not path-checked, so a malformed one reaches
  // the decision and is kept as left over.
  it("keeps a malformed task of the last round as left over", () => {
    const bad = { id: "voice", layer: "web" } as unknown as ReturnType<
      typeof task
    >
    const d = decideFollowUp({ round: 3, tasks: [bad], seen: [task("css")] })
    expect(d.stop).toBe("limit")
    expect(d.left).toEqual([bad])
  })

  it("stops when the gap check names no task", () => {
    expect(decideFollowUp({ round: 1, tasks: [], seen: [] })).toEqual({
      next: null,
      stop: "no-tasks",
      tasks: [],
      repeated: [],
      left: [],
    })
  })

  it("runs the next round on the new tasks", () => {
    const d = decideFollowUp({
      round: 1,
      tasks: [task("logo")],
      seen: [task("css")],
    })
    expect(d.next).toBe(2)
    expect(d.stop).toBeNull()
    expect(d.tasks.map((t) => t.id)).toEqual(["logo"])
  })

  it("stops when every task was seen in an earlier round", () => {
    const d = decideFollowUp({
      round: 2,
      tasks: [task("css"), task("css-again", ["raw/css.css"], "css 을 본다")],
      seen: [task("css")],
    })
    expect(d).toMatchObject({ next: null, stop: "all-seen", tasks: [] })
    expect(d.repeated.map((t) => t.id)).toEqual(["css", "css-again"])
  })

  it("counts a task with the same files but a new focus as new", () => {
    const d = decideFollowUp({
      round: 1,
      tasks: [task("css-motion", ["raw/css.css"], "전환을 본다")],
      seen: [task("css")],
    })
    expect(d.next).toBe(2)
  })

  it("stops after the second follow-up round and keeps what is left", () => {
    const d = decideFollowUp({
      round: 3,
      tasks: [task("logo"), task("css")],
      seen: [task("css")],
    })
    expect(d.next).toBeNull()
    expect(d.stop).toBe("limit")
    expect(d.left.map((t) => t.id)).toEqual(["logo"])
    expect(d.repeated.map((t) => t.id)).toEqual(["css"])
  })

  it("stops at the limit with nothing left when no task is new", () => {
    const d = decideFollowUp({ round: 3, tasks: [], seen: [] })
    expect(d).toMatchObject({ next: null, stop: "no-tasks", left: [] })
  })
})
