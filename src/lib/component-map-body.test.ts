import { describe, expect, it } from "vitest"
import { validateDraft } from "./draft-validator"

const RULE = "component-value-not-in-body"

const draft = (map: string, components: string): string =>
  [
    "---",
    "name: 데모",
    "slug: demo",
    "colors:",
    "  brand: oklch(0.62 0.19 258)",
    "components:",
    map,
    "---",
    "",
    "# 데모",
    "",
    "## Components",
    "",
    components,
    "",
    "## Do's and Don'ts",
    "",
    "brand 48",
  ].join("\n")

const found = (map: string, components: string) =>
  validateDraft(draft(map, components), {
    filePath: "services/demo.md",
  }).issues.filter((i) => i.rule === RULE)

describe("a components map value the body's entry does not give", () => {
  it("warns, naming the row, the property, the value and the entry", () => {
    const issues = found(
      '  pill:\n    backgroundColor: "{colors.brand}"',
      "### pill\n\n바탕은 흰색이다."
    )
    expect(issues).toHaveLength(1)
    expect(issues[0]?.severity).toBe("warn")
    expect(issues[0]?.fix).toContain("`pill.backgroundColor`")
    expect(issues[0]?.fix).toContain("{colors.brand}")
    expect(issues[0]?.fix).toContain("`### pill`")
  })
  // [the map value, what the entry says, whether that gives the value]
  it.each<[string, string, boolean]>([
    // a reference: the token's whole name, however the body writes it
    ['"{colors.brand}"', "바탕 `{colors.brand}`", true],
    ['"{colors.brand}"', "bg: brand", true],
    ['"{colors.brand}"', "바탕은 brand다", true],
    ['"{colors.brand}"', "`brand`", true],
    ['"{colors.brand}"', "{colors.brand-strong}", false],
    ['"{colors.brand}"', "{colors.dark-brand}", false],
    ['"{colors.brand}"', "{colors.brand_2}", false],
    ['"{colors.brand}"', "{colors.dark_brand}", false],
    ['"{colors.brand}"', "{colors.brand.hover}", false],
    // the last step of another path is another name
    ['"{colors.brand}"', "바탕 colors.brand", true],
    ['"{colors.brand}"', "바탕 `{colors.dark.brand}`", false],
    ['"{colors.brand}"', "바탕 colors.dark.brand", false],
    ['"{colors.brand}"', "`checkbox.unchecked.brand`", false],
    ['"{colors.brand}"', "`neutral.brand`", false],
    ['"{colors.brand}"', "`{colors.진한.brand}`", false],
    ['"{colors.brand}"', "`my-colors.brand`", false],
    ['"{colors.brand}"', "`dark.colors.brand`", false],
    ['"{colors.brand}"', "`{rounded.brand}`", false],
    ['"{rounded.md}"', "README.md 를 보라", false],
    ['"{colors.dark.brand}"', "`{colors.dark.brand}`", true],
    ['"{colors.dark.brand}"', "dark.brand", true],
    ['"{colors.brand}"', "글자는 ...brand", true],
    ['"{colors.brand}"', "글자는 brand.", true],
    ['"{colors.brand}"', "rebrand", false],
    ['"{colors.brand}"', "Brand", false],
    ['"{spacing.1.5}"', "{spacing.1x5}", false],
    ['"{spacing.1.5}"', "{spacing.1.5}", true],
    ['"{colors.빨강}"', "빨강은 바탕이다", true],
    // a token named with a number: only its reference, not a bare number
    ['"{spacing.16}"', "패딩 `{spacing.16}`", true],
    ['"{spacing.16}"', "패딩 spacing.16", true],
    ['"{spacing.16}"', "패딩 `{spacing.160}`", false],
    ['"{spacing.16}"', "반경 `{rounded.16}`", false],
    ['"{spacing.16}"', "항목 16개", false],
    ['"{spacing.1.5}"', "행간 1.5", false],
    ['"{rounded.2xl}"', "반경 2xl", true],
    ['"{spacing.16}"', "패딩 8px [src:16]", false],
    ['"{colors.brand}"', "화면 [src:screenshot:brand.png]", false],
    ['"{colors.brand}"', "[화면](/img/brand.png)", false],
    // a dimension: the number, whatever the unit
    ["48px", "높이 48px", true],
    ["48px", "높이 48", true],
    ["48px", "48×48", true],
    ["48px", "높이는 48.", true],
    ["48px", "48.0px", true],
    ["48px", "148px", false],
    ["48px", "480px", false],
    ["48px", "48.5px", false],
    ["48px", "1.48px", false],
    ["0.5em", ".5em", true],
    [".5em", "0.5em", true],
    ["0.5em", "5em", false],
    ["-4px", "-4px", true],
    ["-4px", "-8px", false],
    ["-4px", "여백 4px", false],
    ["4px", "여백 -4px", false],
    ["-4px", "여백 \u22124px", true],
    ["-4px", "0 -4px", true],
    ["20px", "16px-20px", true],
    ["20px", "폭 100%-20px", true],
    ["20px", "(Screen width)-20px", true],
    ["20px", "[폭]-20px", true],
    ["20px", "너비-20px", true],
    // a number inside a name is not a value
    ["16px", "글자 `{typography.body-16}`", false],
    ["900px", "글자색 `gray-900`", false],
    ["900px", "글자색 `gray_900`", false],
    ["1.5px", "간격 `{spacing.1.5}`", false],
    ["48px", "근거 [src:screenshot:home-48.png]", false],
    ["48px", "근거 home48.png", false],
    ["2px", "그림자 2xl", false],
    ["2px", "그림자 2xs", false],
    ["148px", "바탕 #148", false],
    ["258px", "바탕 oklch(0.62 0.19 258)", false],
    ["258px", "바탕 OKLCH(0.62 0.19 258)", false],
    ["258px", "바탕 oklch (0.62 0.19 258)", false],
    ["4px", "로고 04_Symbol.png", false],
    ["4px", "로고 04-symbol.png", false],
    ["4px", "로고 4.svg", false],
    ["48px", "sRGB (48px)", true],
    ["48px", "높이 48px.", true],
    ["48.5px", "높이 48.5px", true],
    ["48px", "[안내](https://example.com/48)", false],
    ["48px", "https://example.com/48 를 보라", false],
    ["48px", "[그림](/img/48.png)", false],
    ["1200px", "폭 1,200px", true],
    ["200px", "폭 1,200px", false],
    ["16px", "여백 8,16", true],
    ["48px", "height:48px", true],
    ["48px", "pill { height: 48px }", true],
    ["900px", "`{색.회색900}`", false],
    ["48px", "`button.48`", false],
    ["-4px", "`space-4`", false],
    ["48px", "48x32", true],
    ["32px", "48x32", true],
    ["48px", "높이48px", true],
    ["1rem", "2rem", false],
    // neither a list's numbers nor a date's
    ["2px", "1. 바탕\n2. 글자", false],
    ["2px", "- 바탕\n  2) 글자", false],
    ["2px", "> 2. 글자", false],
    ["2px", "#### 2. 글자", false],
    ["2px", "- 2. 글자", false],
    ["2px", "**2. 글자**", false],
    ["2px", "**2.** 글자", false],
    ["48px", "**48.** 끝", false],
    ["48px", "**48** 높이", true],
    ["48px", "2. 높이 48px", true],
    ["48px", "높이는\n48.\n끝", true],
    ["48.5px", "48.5 높이", true],
    ["10px", "2026-11-10 확인", false],
    ["-10px", "2026-11-10 확인", false],
    ["10px", "2026-11-10 확인, 높이 10px", true],
    ["48px", "높이 <!-- 48px --> 미정", false],
    ["48px", "높이 <!-- 전에는\n48px --> 미정", false],
    // a version number's parts are not values
    ["1.2px", "판 1.2.48", false],
    ["2.48px", "판 1.2.48", false],
    ["4px", "판 48.5.2", false],
    ["20px", "16-20px", true],
    ["0px", "반경 0", true],
    ["0px", "10px", false],
    // a citation's number is not a value
    ["48px", "높이는 [src:48] 에서 쟀다", false],
    ["48px", "높이는 48px 다 [src:4]", true],
  ])("%s against %j: given %s", (value, text, given) => {
    expect(
      found(`  pill:\n    height: ${value}`, `### pill\n\n${text}`)
    ).toHaveLength(given ? 0 : 1)
  })
})

describe("the entry a components map row is read against", () => {
  const PILL = "  pill:\n    height: 48px\n    width: 90px"

  it("says once that the body has no entry of the row's name", () => {
    const issues = found(PILL, "### chip\n\n48 × 90")
    expect(issues).toHaveLength(1)
    expect(issues[0]?.fix).toContain("no `### pill` entry")
  })

  it.each([
    ["backticks around the name", "### `pill`\n\n48 × 90"],
    ["spaces after the name", "### pill  \n\n48 × 90"],
    ["a value in a fence", "### pill\n\n```text\nsize 48 × 90\n```"],
    ["a `###` line in a fence", "### pill\n\n```md\n### chip\n```\n\n48 × 90"],
    ["a value under a `####`", "### pill\n\n#### 크기\n\n48 × 90"],
    ["two entries of one name", "### pill\n\n48\n\n### pill\n\n90"],
    ["Windows line ends", "### pill\r\n\r\n48 × 90"],
  ])("reads %s", (_, components) => {
    expect(found(PILL, components)).toEqual([])
  })

  it.each([
    ["the next entry", "### pill\n\n### chip\n\n48 × 90"],
    ["the text before the first entry", "48 × 90\n\n### pill\n\n알약"],
    ["the text after a `#` heading", "### pill\n\n# 부록\n\n48 × 90"],
    [
      "a longer-named section",
      "### pill\n\n## Components 2\n\n### pill\n\n48 × 90",
    ],
  ])("does not read %s", (_, components) => {
    expect(found(PILL, components)).toHaveLength(2)
  })

  it("leaves the entries out of it when a value is no form the map takes", () => {
    expect(found("  pill:\n    height: auto", "### chip")).toEqual([])
    expect(found("  pill:", "### chip")).toEqual([])
    expect(found("  pill: 48px", "### chip")).toEqual([])
  })

  it.each([
    "`<!--` 라는 글",
    "`` <!-- ` `` 라는 글",
    "```html\n<button><!-- 아이콘\n```",
    "```html\r\n<button><!-- 아이콘\r\n```\r",
    "~~~~\n~~~\n<!--\n~~~~",
    "<!-- ``` --> 글",
  ])("does not lose the section to a comment it misreads in %j", (before) => {
    const body = draft(PILL, "### pill\n\n흰색 -->").replace(
      "# 데모",
      `# 데모\n\n${before}`
    )
    const { issues } = validateDraft(body, { filePath: "services/demo.md" })
    expect(issues.filter((i) => i.rule === RULE)).toHaveLength(2)
  })

  it("keeps two entries apart when a fence in the first holds a `<!--`", () => {
    const issues = found(
      "  a:\n    height: 12px\n  b:\n    height: 40px",
      "### a\n\n```html\n<button><!-- 자리\n```\n\n48px\n\n### b\n\n<!-- 메모 -->\n\n12px, 40px"
    )
    expect(issues).toHaveLength(1)
    expect(issues[0]?.fix).toContain("`a.height`")
  })

  // The section check reads these headings, so this one has to as well.
  it.each([
    ["##  Components", "##  Colors"],
    ["##\tComponents", "##\tColors"],
  ])("reads the section under %j and stops at %j", (heading, next) => {
    const read = (body: string) =>
      validateDraft(draft(PILL, body).replace("## Components", heading), {
        filePath: "services/demo.md",
      }).issues.filter((i) => i.rule === RULE)
    expect(read("###  pill\n\n48 × 90")).toEqual([])
    expect(read(`### pill\n\n${next}\n\n48 × 90`)).toHaveLength(2)
  })

  it("stays quiet when the section or its end cannot be read", () => {
    const noSection = draft(PILL, "").replace("## Components", "## 부품")
    const openFence = draft(PILL, "```text\n### pill")
    for (const raw of [noSection, openFence]) {
      const rules = validateDraft(raw, {
        filePath: "services/demo.md",
      }).issues.map((i) => i.rule)
      expect(rules).not.toContain(RULE)
      expect(rules.length).toBeGreaterThan(0)
    }
  })
})

describe("a row keyed by a package path", () => {
  const table = (...rows: Array<string>) =>
    ["| 토큰 | 라이트 | 다크 |", "| --- | --- | --- |", ...rows].join("\n")
  const SOLID = table(
    "| `button.solidPrimary.background` | `{colors.brand}` | `{colors.dark-brand}` |",
    "| `button.solidPrimary.backgroundHover` | `{colors.strong}` | `{colors.brand}` |",
    "| `button.solidPrimary.text` | `{colors.white}` | `{colors.white}` |"
  )
  const row = (name: string, prop: string, value: string) =>
    `  ${name}:\n    ${prop}: ${value}`

  it("reads its colours from the table rows its key folds", () => {
    const map = [
      row("button-solid-primary", "backgroundColor", '"{colors.brand}"'),
      '    textColor: "{colors.white}"',
      row("button-solid-primary-hover", "backgroundColor", '"{colors.strong}"'),
    ].join("\n")
    expect(found(map, SOLID)).toEqual([])
  })

  it("names the table row that does not give a colour", () => {
    const issues = found(
      row("button-solid-primary", "backgroundColor", '"{colors.strong}"'),
      SOLID
    )
    expect(issues).toHaveLength(1)
    expect(issues[0]?.fix).toContain("`button.solidPrimary.background`")
  })

  it("does not take the token's own path for its value", () => {
    expect(
      found(
        row("chip-brand", "backgroundColor", '"{colors.brand}"'),
        table("| `chip.brand.background` | `{colors.white}` | |")
      )
    ).toHaveLength(1)
  })

  it.each([
    ["the component's own heading", "### Button"],
    ["a heading that lists it first", "### button, link"],
    ["the row's own name", "### button-solid-primary"],
    ["a heading that lists it after a comma", "### Card, button, link"],
    ["a heading that lists it after `and`", "### Pill and button"],
    ["a heading that lists it after a slash", "### card / button"],
    ["a heading that lists it after a middle dot", "### card · button"],
    ["a heading that lists it after `&`", "### Card & button"],
    ["a heading with a note in brackets", "### Button (버튼, 링크)"],
    [
      "a heading that lists it in brackets",
      "### Form controls (radio, button)",
    ],
  ])("reads its other values from %s", (_, heading) => {
    const map = row("button-solid-primary", "rounded", "12px")
    expect(found(map, `${SOLID}\n\n${heading}\n\n반경 12px`)).toEqual([])
    expect(found(map, `${SOLID}\n\n${heading}\n\n반경 8px`)).toHaveLength(1)
  })

  it.each(["Drag and drop", "Card, drag and drop"])(
    "reads `### %s`, whose name holds `and`",
    (heading) => {
      const map = row("drag-and-drop-on", "rounded", "12px")
      const cells = table(
        "| `dragAndDrop.on.background` | `{colors.brand}` | |"
      )
      expect(found(map, `${cells}\n\n### ${heading}\n\n반경 12px`)).toEqual([])
    }
  )

  it.each([
    [
      "a variant of it",
      "### Button\n\n반경 8px\n\n### button-ghost\n\n반경 12px",
    ],
    [
      "a component whose name opens with it",
      "### Button\n\n반경 8px\n\n### Button group\n\n반경 12px",
    ],
    [
      "a component whose note only mentions it",
      "### Button\n\n반경 8px\n\n### Card (button 포함)\n\n반경 12px",
    ],
    [
      "its component, when the row has an entry of its own",
      "### Button\n\n반경 12px\n\n### button-solid-primary\n\n반경 8px",
    ],
  ])("does not read its other values from the entry of %s", (_, entries) => {
    expect(
      found(
        row("button-solid-primary", "rounded", "12px"),
        `${SOLID}\n\n${entries}`
      )
    ).toHaveLength(1)
  })

  it("does not join two names a heading lists into one", () => {
    const map = row("card-button-on", "rounded", "12px")
    const cells = table("| `cardButton.on.background` | `{colors.brand}` | |")
    const issues = found(map, `${cells}\n\n### Card, button\n\n반경 12px`)
    expect(issues[0]?.fix).toContain("no `###` entry for `cardButton`")
  })

  it("says once that its component has no entry for the other values", () => {
    const issues = found(
      `${row("radio-group-on", "rounded", "12px")}\n    height: 20px`,
      `${table("| `radioGroup.on.background` | `{colors.brand}` | |")}\n\n### Buttons, Bandradio group\n\n12 20`
    )
    expect(issues).toHaveLength(1)
    expect(issues[0]?.fix).toContain("`radioGroup`")
  })

  // calendar.dateCell.default → calendar-date-cell: the entry may drop a step.
  it("finds a row whose key drops a step of the path", () => {
    const cells = table(
      "| `calendar.dateCell.default.text` | `{colors.brand}` | |",
      "| `calendar.dateCell.selected.text` | `{colors.white}` | |"
    )
    const selected = row(
      "calendar-date-cell-selected",
      "textColor",
      '"{colors.white}"'
    )
    const cell = (value: string) =>
      `${row("calendar-date-cell", "textColor", value)}\n${selected}`
    expect(found(cell('"{colors.brand}"'), cells)).toEqual([])
    // `selected` has a row of its own, so its colour is not this one's.
    expect(found(cell('"{colors.white}"'), cells)).toHaveLength(1)
  })

  it("finds a hover row whose key drops a step of the path", () => {
    const hover = (value: string) =>
      row("button-solid-hover", "backgroundColor", value)
    const cells = table(
      "| `button.size.solid.backgroundHover` | `{colors.strong}` | |"
    )
    expect(found(hover('"{colors.strong}"'), cells)).toEqual([])
    expect(found(hover('"{colors.brand}"'), cells)).toHaveLength(1)
  })

  // `background` and `backgroundHover` fold to two rows even when a step drops.
  it("does not give a plain row a hover colour, nor a hover row a plain one", () => {
    const cells = table(
      "| `calendar.header.navButton.background` | `{colors.brand}` | |",
      "| `calendar.header.navButton.backgroundHover` | `{colors.strong}` | |"
    )
    const issues = (name: string, token: string) =>
      found(row(name, "backgroundColor", `"{colors.${token}}"`), cells)
    expect(issues("calendar-nav-button", "brand")).toEqual([])
    expect(issues("calendar-nav-button", "strong")).toHaveLength(1)
    expect(issues("calendar-nav-button-hover", "strong")).toEqual([])
    expect(issues("calendar-nav-button-hover", "brand")).toHaveLength(1)
  })

  it.each([
    ["another component", "`banner.size.solid.icon.background`"],
    ["a step the key does not have", "`button.ghost.background`"],
    ["the key's steps in another order", "`button.icon.solid.background`"],
    [
      "a final step the rules leave undecided",
      "`button.solid.icon.backgroundPressed`",
    ],
    ["a final step that only ends in one", "`button.solid.icon.mybackground`"],
  ])("does not read the row of %s", (_, path) => {
    const issues = found(
      row("button-solid-icon", "backgroundColor", '"{colors.brand}"'),
      table(`| ${path} | \`{colors.brand}\` | |`)
    )
    expect(issues).toHaveLength(1)
  })

  it.each([
    ["button-solid", "`button.solid.border`"],
    ["button-solid", "`button.size.solid.icon`"],
    ["button-solid-hover", "`button.solid.background`"],
  ])(
    "reads `%s` against its component when the table has only %s",
    (name, path) => {
      const cells = table(`| ${path} | \`{colors.white}\` | |`)
      const map = row(name, "rounded", "12px")
      expect(found(map, `${cells}\n\n### Button\n\n반경 12px`)).toEqual([])
      expect(found(map, `${cells}\n\n### Button\n\n반경 8px`)).toHaveLength(1)
    }
  )

  it("reads an indented table", () => {
    expect(
      found(
        row("chip-on", "backgroundColor", '"{colors.brand}"'),
        table("  | `chip.on.background` | `{colors.brand}` | |")
      )
    ).toEqual([])
  })

  it("keeps a row with its own entry to that entry when a path only nears it", () => {
    expect(
      found(
        row("button-primary", "backgroundColor", '"{colors.brand}"'),
        `${table("| `button.solid.primary.background` | `{colors.brand}` | |")}\n\n### button-primary\n\n바탕은 흰색이다.`
      )
    ).toHaveLength(1)
  })

  it.each([
    ["in a fence", "```text\n" + SOLID + "\n```"],
    ["outside the section", `알약\n\n## Known Gaps\n\n${SOLID}`],
  ])("does not read a table %s", (_, components) => {
    const issues = found(
      row("button-solid-primary", "backgroundColor", '"{colors.brand}"'),
      components
    )
    expect(issues[0]?.fix).toContain("no `### button-solid-primary` entry")
  })
})
