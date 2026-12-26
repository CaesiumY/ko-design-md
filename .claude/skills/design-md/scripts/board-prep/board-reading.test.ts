import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { DESIGN_MD_BOARD_PREP_SAMPLE_BOARD } from "../../../../../src/lib/skill-asset-paths"
import { boardReading } from "./board-reading"

const board = (markup: string, logic = "return {};", props = "{}") => `
<!doctype html><html lang="ko"><head><script src="./support.js"></script></head>
<body><x-dc><helmet><style>a{color:#1B6DA6}</style></helmet>
<div style="width: 1440px; background: #F6F7F8">${markup}</div></x-dc>
<script type="text/x-dc" data-dc-script data-props='${props}'>
class Component extends DCLogic { renderVals() { ${logic} } }
</script></body></html>`

const screen = (markup: string) =>
  boardReading("Main.dc.html", board(markup)).split("## 화면 글\n\n")[1]

describe("boardReading", () => {
  it("keeps the sample board's words and written values, without its styles", () => {
    const copy = boardReading(
      "Sample.dc.html",
      readFileSync(DESIGN_MD_BOARD_PREP_SAMPLE_BOARD, "utf8")
    )
    expect(copy).toContain("# 보드 장: Sample.dc.html")
    for (const text of [
      "값 대조 견본",
      "#FFBC00",
      "color.group.kb-yellow-positive",
      "12px/19.8px",
      "관측(미발행)",
    ])
      expect(copy).toContain(text)
    expect(copy).not.toMatch(/border-radius|DCLogic|#1B6DA6|<\w/)
  })

  it("keeps what is drawn together as one item, in the order drawn", () => {
    expect(
      screen(`<h1>관측한 색</h1><section>
        <div><p>#FFE9A6</p><h2>누른 바탕</h2><span>(가정)</span><span>16</span><span>24</span></div>
        <a href="https://a.test/"><div>노랑</div><div>(보드 명명)</div></a>
        <div><p>홀로</p></div></section>`)
    ).toBe(`# 관측한 색
- - #FFE9A6
    ## 누른 바탕
    (가정) 16 24
  - 노랑
    (보드 명명)
    (https://a.test/)
  홀로
`)
  })

  it.each([
    [
      "a link's address",
      `<p>출처 <a href="https://a.test/x?b=1&amp;c=2">색 안내</a>를 본다</p>`,
      "출처 색 안내 (https://a.test/x?b=1&c=2)를 본다",
    ],
    [
      "an address broken for wrapping",
      `<p>https://a.test/<wbr>colors</p>`,
      "https://a.test/colors",
    ],
    [
      "a name or an address whole when part of it is styled",
      `<p>color.<b>kb-yellow</b> https://a.test/<b>colors</b> <b>12</b>px</p>`,
      "color.kb-yellow https://a.test/colors 12px",
    ],
    [
      "values a flex box sets apart",
      `<p style="display: flex; gap: 8px">16<span>24</span></p>`,
      "16 24",
    ],
    [
      "an address once when the link's text is that address",
      `<a href="https://a.test/">https://a.test/</a>`,
      "https://a.test/",
    ],
    ["a link that goes nowhere", `<a href="#">더 보기</a>`, "더 보기"],
    [
      "an address longer than the one the link shows",
      `<a href="https://a.test/">https://a.test/colors</a>`,
      "https://a.test/colors (https://a.test/)",
    ],
    [
      "an address the logic fills in",
      `<a href="{{ item.url }}">{{ item.name }}</a>`,
      "{{ item.name }} ({{ item.url }})",
    ],
    [
      "an address on another attribute",
      `<blockquote cite="https://a.test/voice">쉽게</blockquote>`,
      "쉽게 (https://a.test/voice)",
    ],
    [
      "no drawing namespace",
      `<svg xmlns="http://www.w3.org/2000/svg"><text>32px</text></svg>`,
      "32px",
    ],
    [
      "words that only an attribute holds",
      `<img src="/_blob/1" alt="홈 화면"><button aria-label="닫기"></button><input placeholder="검색" value="적금">`,
      "[alt: 홈 화면]\n[aria-label: 닫기]\n[placeholder: 검색] [value: 적금]",
    ],
    [
      "each choice of a list apart",
      `<select><option>16px</option><option>24px</option></select>`,
      "16px\n24px",
    ],
    ["a struck-out value as struck out", `<p><s>#FFF</s></p>`, "~~#FFF~~"],
    [
      "a struck-out value whole when part of it is styled",
      `<p><s><span>16</span>px</s> <s>color.<b>kb</b><sup>1</sup></s></p>`,
      "~~16px color.kb ^1~~",
    ],
    [
      "a struck-out link with its address once, and its words struck out",
      `<p><s><a href="https://a.test/">https://a.test/</a></s> 값 <s><a href="https://a.test/" title="옛 값">16px</a></s></p>`,
      "~~https://a.test/~~ 값 ~~16px [title: 옛 값] (https://a.test/)~~",
    ],
    [
      "the whole address of a link whose text is broken up",
      `<p><a href="https://a.test/a">https://a.test/<br>a</a> <a href="https://a.test/b"><i>https://a.test/</i><i>b</i></a></p>`,
      "https://a.test/\na (https://a.test/a) https://a.test/ b (https://a.test/b)",
    ],
    [
      "how far a branch goes inside a heading",
      `<h2><sc-if value="{{ a }}">열린</sc-if> 계좌</h2>`,
      "## [조건 {{ a }}: 열린] 계좌",
    ],
    [
      "how far a branch goes inside a cell",
      `<table><tr><td><sc-if value="{{ a }}"><p>관측</p><p>(가정)</p></sc-if><span>#FFBC00</span></td></tr></table>`,
      "| [조건 {{ a }}: 관측 / (가정)] #FFBC00 |",
    ],
    [
      "struck out each line of a struck-out value",
      `<div><s>16px<br>24px</s><p style="text-decoration:line-through"><b>#FFF</b></p></div>`,
      "~~16px~~\n~~24px~~\n~~#FFF~~",
    ],
    [
      "the order of words around a break inside a line",
      `<p>서체 <b>Pretendard<br>Variable</b> 발행</p>`,
      "서체 Pretendard\nVariable 발행",
    ],
    [
      "a mark some states show after the name it marks",
      `<p><span>노랑</span><span><sc-if value="{{ a }}">(가정)</sc-if></span></p>`,
      "노랑\n[조건 {{ a }}]\n  (가정)",
    ],
    [
      "the words of a loop inside a drawing",
      `<svg><sc-for list="{{ xs }}" as="x"><path d="M0 0"/><text>{{ x.w }}</text></sc-for></svg>`,
      "[반복 {{ xs }} 의 x]\n  {{ x.w }}",
    ],
    [
      "a note or a boxed value apart from the value before it",
      `<p>#FFBC00<sup>1</sup> 16<span style="display: block">24</span></p>`,
      "#FFBC00^1 16 24",
    ],
    [
      "a value a style strikes out",
      `<p style="text-decoration: line-through">#FFF</p>`,
      "~~#FFF~~",
    ],
    [
      "a table row by row, an empty cell in its place",
      `<table><tr><th>이름</th><th>값</th><th></th></tr>
        <tr title="(가정)" data-source="https://a.test/"><td rowspan="2">노랑</td><td><p>#FFBC00</p><p>발행</p></td><td></td></tr></table>`,
      "| 이름 | 값 | |\n| 노랑 [rowspan 2] | #FFBC00 / 발행 | | [title: (가정)] (https://a.test/)",
    ],
    [
      "what a loop repeats and a branch shows",
      `<sc-for list="{{ items }}" as="item"><p>{{ item.hex }}</p></sc-for><sc-if value="{{ open }}"><p>16px</p></sc-if>`,
      "[반복 {{ items }} 의 item]\n  {{ item.hex }}\n[조건 {{ open }}]\n  16px",
    ],
  ])("keeps %s", (_, markup, text) => {
    expect(screen(markup)).toBe(`${text}\n`)
  })

  it("keeps loops and branches where they sit in a table", () => {
    expect(
      screen(`<table><thead><tr><th>이름</th></tr></thead><tbody>
        <sc-if value="{{ on }}"><tr><td>16px</td></tr></sc-if>
        <tr><td>항상</td><sc-for list="{{ xs }}" as="x"><td>{{ x.a }}</td><td>끝</td></sc-for></tr>
        </tbody></table><p>표 밖</p>`)
    ).toBe(`- | 이름 |
  [조건 {{ on }}]
    | 16px |
  | 항상 | [반복 {{ xs }} 의 x: {{ x.a }} | 끝] |
표 밖
`)
  })

  const data = (logic: string, props?: string) =>
    boardReading("Main.dc.html", board("", logic, props)).split(
      "## 로직이 싣는 데이터\n\n"
    )[1]

  it("keeps the data the logic loads and how it reaches the markup", () => {
    const copy = data(`
      // 주석의 #123456
      const items = [
        { name: "노랑", hex: "#FFBC00", size: 14, note: "(가정)", url: "https://a.test/x" },
      ];
      const pick = (id) => { this.setState({ picked: id }); };
      return {
        items: items.map((x) => ({ ...x, on: x.id === this.state.id, pick: () => pick(x.id) })),
        close: () => this.setState({ open: false }),
        size: \`\${items[0].size}px\`,
      };`)
    expect(copy)
      .toBe(`items = [{ name: "노랑", hex: "#FFBC00", size: 14, note: "(가정)", url: "https://a.test/x" }]
items: items.map((x) => ({ ...x, on: x.id === this.state.id, pick: () => pick(x.id) }))
size: \`\${items[0].size}px\`
`)
  })

  it("keeps which name each value goes by, however it is assigned", () => {
    const copy = data(`
      function bg() { return "#FFBC00" }
      const vals = { published: T.filter((t) => t.pub), observed: T.filter((t) => !t.pub) };
      vals.main = C.y;
      this.state = { open: true };
      return vals;`)
    expect(copy).toBe(`function bg() { return "#FFBC00" }
vals = { published: T.filter((t) => t.pub), observed: T.filter((t) => !t.pub) }
vals.main = C.y;
this.state = { open: true };
return vals;
`)
  })

  it("keeps a function that names values, though a handler is in it", () => {
    const copy = data(`
      const row = (x) => ({ label: x.n, pick: () => this.setState({ picked: x.id }) });
      const load = () => { list = COLORS.map(row); this.setState({ list }) };
      return { toggle: () => this.setState((s) => ({ open: !s.open })) };`)
    expect(copy).toBe(`row = (x) => ({ label: x.n })
load = () => { list = COLORS.map(row); this.setState({ list }) }
`)
  })

  it.each([
    [
      "a handler's message",
      `const done = () => { this.say("복사함") }`,
      "복사함",
    ],
    ["a branch's value", `if (this.on) return { gap: "8px" }`, "8px"],
    ["a loop's value", `for (const w of [320, 768]) list.push(w)`, "768"],
    ["a default", `const { gap = "4px" } = this.props`, "4px"],
    ["a call's words", `list.push("관측")`, "관측"],
    ["an escaped word", `const t = "\\uBC1C\\uD589"`, "발행"],
    ["a quoted key", `return { "본문 12px": true }`, "본문 12px"],
    ["a quoted key of a handler", `return { "16px": () => go() }`, "16px"],
    ["a method's default", `return { f(a = "14px") { return a } }`, "14px"],
    ["a value whose logic does not parse", `const t = "#FFF`, "#FFF"],
  ])("keeps %s", (_, logic, value) => {
    expect(data(logic)).toContain(value)
  })

  it("keeps the state and data held outside renderVals", () => {
    const copy = boardReading(
      "Main.dc.html",
      `<x-dc></x-dc><script type="text/x-dc">
const SIZES = ["12px", "14px"]
class Component extends DCLogic {
  tone = "해요체"
  static { this.X = "#111111" }
  get gap() { return "20px" }
  toggle() { this.setState({ open: !this.state.open }) }
  constructor(p) { super(p); this.state = { tab: "발행" } }
  renderVals() { return {} }
}</script>`
    )
    for (const text of [
      `SIZES = ["12px", "14px"]`,
      `tone = "해요체"`,
      "발행",
      "#111111",
      `get gap() { return "20px" }`,
    ])
      expect(copy).toContain(text)
    expect(copy).not.toMatch(/class|renderVals|super|toggle/)
  })

  it("keeps the props a board is given, not the size of its frame", () => {
    const copy = data("return {}", `{"$preview":{"width":1440},"gap":"8px"}`)
    expect(copy).toBe(`data-props: {"gap":"8px"}\n`)
  })

  it.each(["null", "[1", `["8px"]`])("keeps props %s as written", (props) => {
    expect(data("return {}", props)).toBe(`data-props: ${props}\n`)
  })

  it("says nothing of a logic that loads nothing", () => {
    expect(data("return {};", `{"$preview":{"width":1440}}`)).toBeUndefined()
  })
})
