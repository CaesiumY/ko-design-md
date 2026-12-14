// @vitest-environment jsdom
import { describe, expect, it } from "vitest"
import { defined } from "../../../../../src/lib/defined"
import { runBoard } from "./standin"

const board = (body: string, script: string) =>
  new DOMParser().parseFromString(
    `<!doctype html><html><head><title>t</title></head><body>
<x-dc>
<helmet><style>body{margin:0}</style></helmet>
<div id="root" style="width: 400px; height: 300px">${body}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":400,"height":300}}'>
${script}
</script></body></html>`,
    "text/html"
  )
const logic = (vals: string, extra = "") =>
  `class Component extends DCLogic {\n${extra}\nrenderVals() { return ${vals} }\n}`
const text = (doc: Document) =>
  (doc.querySelector("#root")?.textContent ?? "").replace(/\s+/g, " ").trim()

describe("runBoard", () => {
  it("moves the helmet into the head and fills dot-path holes", () => {
    const doc = board(
      `<p title="{{ card.name }} card">{{ card.name }}: {{card.hex}}</p>`,
      logic(`{ card: { name: "Yellow", hex: "#FFBC00" } }`)
    )
    expect(runBoard(doc)).toEqual([])
    expect(doc.head.querySelector("style")?.textContent).toBe("body{margin:0}")
    expect(doc.querySelector("helmet")).toBeNull()
    expect(text(doc)).toBe("Yellow: #FFBC00")
    expect(doc.querySelector("p")?.getAttribute("title")).toBe("Yellow card")
  })

  it("leaves a hole it cannot fill as written, expressions included", () => {
    const doc = board(
      `<p>{{ missing.name }} {{ a+b }}</p>`,
      logic(`{ a: 1, b: 2 }`)
    )
    runBoard(doc)
    expect(text(doc)).toBe("{{ missing.name }} {{ a+b }}")
  })

  it("repeats sc-for children per item and keeps sc-if by its value", () => {
    const doc = board(
      `<ul><sc-for list="{{ items }}" as="item" hint-placeholder-count="3"><li>{{ item.label }}</li></sc-for></ul>
<sc-if value="{{ shown }}" hint-placeholder-val="{{ true }}"><b>shown</b></sc-if>
<sc-if value="{{ hidden }}"><i>hidden</i></sc-if>`,
      logic(
        `{ items: [{ label: "one" }, { label: "two" }], shown: true, hidden: false }`
      )
    )
    runBoard(doc)
    expect(
      Array.from(doc.querySelectorAll("ul > li")).map((li) => li.textContent)
    ).toEqual(["one", "two"])
    expect(doc.querySelector("sc-for, sc-if")).toBeNull()
    expect(doc.querySelector("b")?.textContent).toBe("shown")
    expect(doc.querySelector("i")).toBeNull()
  })

  it("binds whole-hole on-attributes and redraws on setState", () => {
    const doc = board(
      `<sc-for list="{{ tabs }}" as="tab"><button onClick="{{ tab.pick }}" style="color: {{ tab.color }}">{{ tab.id }}</button></sc-for><p>{{ picked }}</p>`,
      logic(
        `{ picked: this.state.picked, tabs: ["a", "b"].map((id) => ({ id, color: id === this.state.picked ? "red" : "gray", pick: () => this.setState({ picked: id }) })) }`,
        `state = { picked: "a" }`
      )
    )
    runBoard(doc)
    const second = defined(
      doc.querySelectorAll("button")[1],
      "the second button"
    )
    expect(second.hasAttribute("onclick")).toBe(false)
    second.click()
    expect(doc.querySelector("p")?.textContent).toBe("b")
    expect(
      defined(
        doc.querySelectorAll("button")[1],
        "the second button"
      ).getAttribute("style")
    ).toBe("color: red")
  })

  it("reports a script that throws or defines no Component", () => {
    expect(runBoard(board(`<p>x</p>`, `throw new Error("boom")`))[0]).toMatch(
      /the script threw: Error: boom/
    )
    expect(runBoard(board(`<p>x</p>`, `const x = 1`))).toEqual([
      "the script defines no class Component",
    ])
  })
})
