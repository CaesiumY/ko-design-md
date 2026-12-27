import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import { splitMergedPreview } from "./preview-halves"
import { STANDARD_RULES } from "./preview-standard"
import { validatePreviewPair } from "./preview-validator"
import { PREVIEW_ZONES } from "./preview-zones"
import type { ValidationIssue } from "./draft-validator"

// The preview standard (ADR 0015) as the preview validator holds it, seen from
// outside: one served HTML document goes in, findings come out. Every rule has
// a document it must stop and the conforming document it must leave alone, and
// the conforming document is held to the whole validator, not to the new rules
// alone, so the frame cannot buy its own pass by tripping an older rule.

const DESIGN_MD = [
  "---",
  "name: 데모",
  "slug: demo",
  "category: finance",
  'last_updated: "2026-07-03"',
  "lang: ko",
  "logo: https://getdesign.kr/logos/demo.png",
  "colors:",
  "  primary: oklch(0.62 0.18 250)",
  "  surface: oklch(0.98 0.005 250)",
  "fonts:",
  "  sans: Pretendard Variable, sans-serif",
  "---",
  "",
  "# 데모",
  "",
  "## Colors",
  "",
  "## Typography",
  "",
  "## Components",
  "",
  "버튼과 입력창이 있다.",
].join("\n")

const DISCLAIMER =
  '<div class="catalog-disclaimer" role="note">이 카탈로그는 어떤 브랜드와도 ' +
  "제휴·후원 관계가 없습니다. 표시된 정보는 레이아웃 시연용 더미 데이터입니다.</div>"

const HEAD = `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>데모 preview</title>
<link rel="stylesheet" href="/preview/_runtime/tokens.css">
<link rel="stylesheet" href="/preview/_runtime/frame.css">
<script src="/preview/_runtime/iframe.js" defer></script>`

// Element names only below the variables: a rule for a class would be left
// selecting nothing by every test that takes that class's element out.
const PAGE_STYLE = `
  :root {
    --font: "Pretendard Variable", sans-serif;
    --primary: oklch(0.62 0.18 250);
    --ink: oklch(0.2 0 0);
    --ink-muted: oklch(0.45 0 0);
    --surface: oklch(0.98 0.005 250);
    --line: oklch(0.9 0 0);
    --radius: 12px;
    --pv-font: var(--font);
    --pv-ink: var(--ink);
    --pv-ink-muted: var(--ink-muted);
    --pv-canvas: var(--surface);
    --pv-surface: var(--surface);
    --pv-line: var(--line);
    --pv-radius: var(--radius);
  }
  header > div { padding: 48px var(--pv-gutter); }
  button { background: var(--primary); color: var(--surface); }
`

const DARK_STYLE = `
  [data-theme="dark"] {
    --ink: oklch(0.95 0 0);
    --ink-muted: oklch(0.7 0 0);
    --surface: oklch(0.22 0.01 250);
    --line: oklch(0.35 0 0);
  }
`

const HERO = `<header class="pv-hero" data-pv-zone="hero">
    <div class="hero-wrap"><img src="/logos/demo.png" alt="데모"><h1>데모</h1></div>
  </header>`

function cell(label: string, stage: string): string {
  return `<div class="pv-cell">
        <p class="pv-label">${label}</p>
        <div class="pv-stage">${stage}</div>
      </div>`
}

function zone(id: string, title: string, cells: string): string {
  return `<section class="pv-zone" data-pv-zone="${id}" aria-labelledby="pv-${id}">
    <h2 class="pv-zone-title" id="pv-${id}">${title}</h2>
    <div class="pv-cells">
      ${cells}
    </div>
  </section>`
}

const SCREENS = zone(
  "screens",
  "화면",
  cell("홈, 모바일", '<div class="screen"><p>홈</p></div>')
)
const BUTTONS = zone(
  "buttons",
  "버튼",
  cell("button-primary", '<button class="btn" type="button">확인</button>')
)
const INPUTS = zone(
  "inputs",
  "입력",
  cell("text-field", '<input class="field" type="text" aria-label="이름">')
)

interface DocParts {
  head?: string
  pageStyle?: string
  /** Everything inside `<main class="pv-page">`. */
  main?: string
  /** Replaces `<main>` and all it holds. */
  body?: string
  afterMain?: string
}

function preview(parts: DocParts = {}): string {
  const main = parts.main ?? [HERO, SCREENS, BUTTONS, INPUTS].join("\n  ")
  const body =
    parts.body ??
    `<main class="pv-page">\n  ${main}\n</main>${parts.afterMain ?? ""}`
  return `<!doctype html>
<html lang="ko" data-theme="light">
<head>
${parts.head ?? HEAD}
<style>${parts.pageStyle ?? PAGE_STYLE}</style>
<style>${DARK_STYLE}</style>
</head>
<body>
${DISCLAIMER}
${body}
</body>
</html>
`
}

function validated(html: string, slug = "demo") {
  const halves = splitMergedPreview(html, Buffer.byteLength(html))
  return validatePreviewPair({
    slug,
    lightRaw: halves.light,
    darkRaw: halves.dark,
    lightBytes: halves.lightBytes,
    darkBytes: halves.darkBytes,
    served: halves.served,
    variantAnchors: halves.variantAnchors,
    unringedInputs: halves.unringedInputs,
    designMdRaw: DESIGN_MD,
    readSheet: (path) =>
      readFileSync(
        fileURLToPath(new URL(`../../public${path}`, import.meta.url)),
        "utf8"
      ),
  })
}

function issuesOf(html: string): Array<ValidationIssue> {
  return validated(html).issues
}

function standardRules(html: string): Array<string> {
  const standard: ReadonlyArray<string> = STANDARD_RULES
  return issuesOf(html)
    .map((i) => i.rule)
    .filter((rule) => standard.includes(rule))
}

function finding(html: string, rule: string): ValidationIssue {
  const found = issuesOf(html).filter((i) => i.rule === rule)
  expect(found, `expected exactly one ${rule}`).toHaveLength(1)
  return defined(found[0], `the ${rule} finding`)
}

// Not built on the frame.
const LEGACY_BODY = `<section class="hero"><img src="/logos/demo.png" alt="데모"><h1>데모</h1></section>
<section class="section"><h2>Button</h2><button class="btn" type="button">확인</button></section>`

describe("the preview standard — who is held to it", () => {
  it("blocks a preview that does not follow the standard", () => {
    const issue = finding(preview({ body: LEGACY_BODY }), "standard-page")
    expect(issue.severity).toBe("block")
    expect(issue.fix).toContain('<main class="pv-page">')
  })

  // Nothing the caller passes, the slug included, softens the standard: an
  // entry written before it and one added today are stopped alike.
  for (const slug of ["toss", "a-new-entry"]) {
    it(`fails "${slug}" when its preview does not follow the standard`, () => {
      const result = validated(preview({ body: LEGACY_BODY }), slug)
      const found = result.issues.filter((i) => i.rule === "standard-page")
      expect(found.map((i) => i.severity)).toEqual(["block"])
      expect(result.passed).toBe(false)
    })
  }

  it("leaves a preview that follows the standard alone, under every rule of the validator", () => {
    const result = validated(preview())
    expect(result.issues).toEqual([])
    expect(result.passed).toBe(true)
  })

  it("warns about a variable nothing reads, and never fails for it", () => {
    const result = validated(
      preview({ pageStyle: `${PAGE_STYLE} :root { --demo-unread: red; }` })
    )
    expect(result.issues.map((i) => [i.rule, i.severity])).toEqual([
      ["unused-custom-property", "warn"],
    ])
    expect(result.passed).toBe(true)
  })

  it("reports a finding both files of a split pair carry once", () => {
    const light = preview({ body: LEGACY_BODY })
    const dark = light.replace('data-theme="light"', 'data-theme="dark"')
    const rules = validatePreviewPair({
      slug: "demo",
      lightRaw: light,
      darkRaw: dark,
      lightBytes: Buffer.byteLength(light),
      darkBytes: Buffer.byteLength(dark),
      variantAnchors: [],
      unringedInputs: [],
      designMdRaw: DESIGN_MD,
    }).issues.map((i) => i.rule)
    expect(rules.filter((rule) => rule === "standard-page")).toHaveLength(1)
  })
})

const GALLERY = zone("gallery", "갤러리", cell("gallery", "<p>사진</p>"))

describe("the preview standard — zones", () => {
  it("stops a page whose first element is not the hero", () => {
    const issue = finding(
      preview({ main: [SCREENS, BUTTONS].join("\n") }),
      "standard-hero"
    )
    expect(issue.fix).toContain('data-pv-zone="hero"')
  })

  it("stops a hero that carries no <h1>", () => {
    const hero = HERO.replace("<h1>데모</h1>", "<p>데모</p>")
    expect(
      standardRules(preview({ main: [hero, SCREENS].join("\n") }))
    ).toEqual(["standard-hero"])
  })

  it("stops a zone the zone list does not know, and names the ones it does", () => {
    const issue = finding(
      preview({ main: [HERO, SCREENS, GALLERY].join("\n") }),
      "standard-zone-unknown"
    )
    expect(issue.fix).toContain('"gallery"')
    expect(issue.fix).toContain(
      "screens, buttons, inputs, selection, navigation, content, feedback, brand"
    )
  })

  it("stops zones written out of order, and says which to move in front of which", () => {
    const issue = finding(
      preview({ main: [HERO, SCREENS, INPUTS, BUTTONS].join("\n") }),
      "standard-zone-order"
    )
    expect(issue.fix).toContain('"buttons"')
    expect(issue.fix).toContain('"inputs"')
  })

  it("stops a zone that appears twice", () => {
    expect(
      standardRules(
        preview({ main: [HERO, SCREENS, BUTTONS, BUTTONS].join("\n") })
      )
    ).toEqual(["standard-zone-duplicate"])
  })

  it("stops a zone title that is not the one its identifier has, and gives the title", () => {
    const renamed = BUTTONS.replace(">버튼</h2>", ">Button — XL / L</h2>")
    const issue = finding(
      preview({ main: [HERO, SCREENS, renamed].join("\n") }),
      "standard-zone-title"
    )
    expect(issue.fix).toContain('"buttons"')
    expect(issue.fix).toContain('"버튼"')
    expect(issue.fix).toContain("Button — XL / L")
  })

  it("stops a preview that leaves out a zone every preview has", () => {
    const issue = finding(
      preview({ main: [HERO, BUTTONS].join("\n") }),
      "standard-zone-missing"
    )
    expect(issue.fix).toContain('data-pv-zone="screens"')
    expect(issue.fix).toContain(
      '<h2 class="pv-zone-title" id="pv-screens">화면</h2>'
    )
  })

  it("stops a screens zone that is not right after the hero, as one finding", () => {
    expect(
      standardRules(preview({ main: [HERO, BUTTONS, SCREENS].join("\n") }))
    ).toEqual(["standard-screens"])
  })

  it("stops an element in the page that is neither the hero nor a zone", () => {
    const issue = finding(
      preview({
        main: [HERO, SCREENS, '<div class="promo">이벤트</div>', BUTTONS].join(
          "\n"
        ),
      }),
      "standard-zone-shape"
    )
    expect(issue.fix).toContain('<div class="promo">')
  })

  it("stops a zone that is not named by its own title", () => {
    const unlabelled = BUTTONS.replace(' aria-labelledby="pv-buttons"', "")
    const issue = finding(
      preview({ main: [HERO, SCREENS, unlabelled].join("\n") }),
      "standard-zone-shape"
    )
    expect(issue.fix).toContain('aria-labelledby="pv-buttons"')
  })

  it("leaves out no finding when a zone is simply absent", () => {
    // 없는 구역은 뺀다: a preview with the hero and the screens zone alone is
    // whole. Whether a zone was right to be left out is the rubric's question.
    expect(
      standardRules(preview({ main: [HERO, SCREENS].join("\n") }))
    ).toEqual([])
  })
})

function buttonsWith(cells: string): string {
  return preview({
    main: [HERO, SCREENS, zone("buttons", "버튼", cells)].join("\n"),
  })
}

describe("the preview standard — cells", () => {
  it("stops a zone that holds no cell", () => {
    const issue = finding(buttonsWith(""), "standard-zone-empty")
    expect(issue.fix).toContain('"buttons"')
  })

  it("stops something in the cell grid that is not a cell", () => {
    const issue = finding(
      buttonsWith('<button class="btn" type="button">확인</button>'),
      "standard-cell-shape"
    )
    expect(issue.fix).toContain('"buttons"')
    expect(issue.fix).toContain('<div class="pv-cell">')
  })

  it("stops a cell with no label, and says which cell of which zone", () => {
    const bare = `${cell("button-primary", "<b>확인</b>")}
      <div class="pv-cell"><div class="pv-stage"><b>취소</b></div></div>`
    const issue = finding(buttonsWith(bare), "standard-cell-label")
    expect(issue.fix).toContain('cell 2 of the "buttons" zone')
    expect(issue.fix).toContain('<p class="pv-label">')
  })

  it("stops a cell whose label is empty", () => {
    expect(
      standardRules(buttonsWith(cell(" <!-- todo --> ", "<b>확인</b>")))
    ).toEqual(["standard-cell-label"])
  })

  it("stops a cell with two labels of its own", () => {
    const twice = `<div class="pv-cell">
        <p class="pv-label">button-primary</p>
        <p class="pv-label">48 / 44 / 40</p>
        <div class="pv-stage"><b>확인</b></div>
      </div>`
    const issue = finding(buttonsWith(twice), "standard-cell-label")
    expect(issue.fix).toContain('"button-primary"')
  })

  it("stops a cell with no stage", () => {
    const issue = finding(
      buttonsWith(
        '<div class="pv-cell"><p class="pv-label">button-primary</p><b>확인</b></div>'
      ),
      "standard-cell-stage"
    )
    expect(issue.fix).toContain('"button-primary"')
    expect(issue.fix).toContain('<div class="pv-stage">')
  })

  it.each([
    ["nothing", ""],
    ["white space and a comment", "\n  <!-- 시연 -->\n"],
    ["a template alone", "<template><b>확인</b></template>"],
  ])("stops a cell whose stage holds %s", (_what, stage) => {
    expect(standardRules(buttonsWith(cell("button-primary", stage)))).toEqual([
      "standard-cell-stage",
    ])
  })

  it("stops a cell with two stages", () => {
    const two = `<div class="pv-cell">
        <p class="pv-label">button-primary</p>
        <div class="pv-stage"><b>확인</b></div>
        <div class="pv-stage"><b>취소</b></div>
      </div>`
    expect(standardRules(buttonsWith(two))).toEqual(["standard-cell-stage"])
  })

  it("leaves alone the other writing a cell may carry between its label and its stage", () => {
    // ADR 0015 fixes the cell's one label; where the dark label, the dummy-data
    // mark and a cell's own attribution line sit is not decided, so it is not
    // held.
    const full = `<div class="pv-cell pv-cell--wide">
        <p class="pv-label">button-primary (라이트 색 가정)</p>
        <template data-theme-variant="dark"><p class="pv-label">button-primary</p></template>
        <p class="catalog-dummy">버튼 글자는 레이아웃 시연용 더미 데이터입니다.</p>
        <p class="catalog-attribution">문구는 공식 문서의 원문이다.</p>
        <div class="pv-stage pv-stage--stack">
          <button class="btn" type="button">확인</button>
          <p class="state">기본</p>
        </div>
      </div>`
    expect(issuesOf(buttonsWith(full))).toEqual([])
  })
})

const FRAME_LINK = '<link rel="stylesheet" href="/preview/_runtime/frame.css">'

describe("the preview standard — the frame", () => {
  it("stops a preview that does not load the frame's stylesheet", () => {
    const issue = finding(
      preview({ head: HEAD.replace(`${FRAME_LINK}\n`, "") }),
      "standard-frame-link"
    )
    expect(issue.fix).toContain(FRAME_LINK)
  })

  it("stops a preview that loads the frame's stylesheet twice", () => {
    expect(standardRules(preview({ head: `${HEAD}\n${FRAME_LINK}` }))).toEqual([
      "standard-frame-link",
    ])
  })

  it.each([
    ["commented out", `<!-- ${FRAME_LINK} -->`],
    [
      "a preload and no stylesheet",
      '<link rel="preload" as="style" href="/preview/_runtime/frame.css">',
    ],
    [
      "inside a <template>, where it loads nothing",
      `<template data-theme-variant="dark">${FRAME_LINK}</template>`,
    ],
    [
      "an alternate stylesheet, off until picked",
      '<link rel="alternate stylesheet" title="틀" href="/preview/_runtime/frame.css">',
    ],
  ])("does not count a link that is %s", (_what, link) => {
    expect(
      standardRules(preview({ head: HEAD.replace(FRAME_LINK, link) }))
    ).toEqual(["standard-frame-link"])
  })

  it.each([
    [
      "in capitals and without quotes",
      "<LINK REL=stylesheet HREF=/preview/_runtime/frame.css>",
    ],
    [
      "with its attributes the other way round",
      "<link href='/preview/_runtime/frame.css' rel='stylesheet'>",
    ],
    [
      "between an empty comment and a full one",
      `<!-->${FRAME_LINK}<!-- the frame -->`,
    ],
  ])("counts the frame's link written %s", (_how, link) => {
    expect(
      standardRules(preview({ head: HEAD.replace(FRAME_LINK, link) }))
    ).toEqual([])
  })

  it("counts the frame's link after an element whose name only begins with template", () => {
    // Only a link in <body> can follow such an element: one in <head> would
    // end the head and leave the document unreadable.
    const stage = `<template-card><b>확인</b></template-card>${FRAME_LINK}<template><b>다크</b></template>`
    const html = preview({
      head: HEAD.replace(`${FRAME_LINK}\n`, ""),
      main: [
        HERO,
        SCREENS,
        zone("buttons", "버튼", cell("button-primary", stage)),
      ].join("\n"),
    })
    expect(html).toContain(stage)
    expect(standardRules(html)).toEqual([])
  })

  // An element of the entry's own whose name only begins with `link` or
  // `script` is neither. It can stand in <body> alone, as above.
  const buttonsHolding = (inStage: string): string =>
    [
      HERO,
      SCREENS,
      zone("buttons", "버튼", cell("button-primary", inStage)),
    ].join("\n")

  it("does not count an element whose name only begins with link as the frame's link", () => {
    const card =
      '<link-card rel="stylesheet" href="/preview/_runtime/frame.css"><b>확인</b></link-card>'
    const html = preview({
      head: HEAD.replace(`${FRAME_LINK}\n`, ""),
      main: buttonsHolding(card),
    })
    expect(html).toContain(card)
    expect(standardRules(html)).toEqual(["standard-frame-link"])
  })

  it("does not take an element whose name only begins with script for a script", () => {
    const demo = "<script-demo><b>확인</b></script-demo>"
    const html = preview({ main: buttonsHolding(demo) })
    expect(html).toContain(demo)
    expect(standardRules(html)).toEqual([])
  })

  // The frame's link written where a browser makes no element of it: the
  // preview loads no frame, whatever the text says.
  const NO_LINK = HEAD.replace(`${FRAME_LINK}\n`, "")

  it.each([
    [
      "in a CSS comment",
      preview({ head: NO_LINK, pageStyle: `${PAGE_STYLE}/* ${FRAME_LINK} */` }),
    ],
    [
      "in the <title>",
      preview({
        head: NO_LINK.replace("데모 preview", `데모 ${FRAME_LINK}`),
      }),
    ],
    [
      "in a <noscript>, which a page that runs scripts reads as text",
      preview({ head: `${NO_LINK}\n<noscript>${FRAME_LINK}</noscript>` }),
    ],
    [
      "in the value of another tag's attribute",
      preview({
        head: `${NO_LINK}\n<meta name="note" content='${FRAME_LINK}'>`,
      }),
    ],
    [
      "in a <textarea>",
      preview({
        head: NO_LINK,
        main: buttonsHolding(
          `<textarea aria-label="코드">${FRAME_LINK}</textarea>`
        ),
      }),
    ],
    [
      "in a <template> behind a <template> it holds",
      preview({
        head: NO_LINK,
        main: buttonsHolding(
          `<b>확인</b><template><template></template>${FRAME_LINK}</template>`
        ),
      }),
    ],
    [
      "behind a <plaintext>, after which nothing is markup",
      preview({
        head: NO_LINK,
        main: buttonsHolding(`<plaintext>${FRAME_LINK}`),
      }),
    ],
    [
      "with the frame's address in the value of another attribute",
      preview({
        head: HEAD.replace(
          FRAME_LINK,
          `<link rel="stylesheet" data-note=' href="/preview/_runtime/frame.css"' href="/preview/_runtime/tokens.css">`
        ),
      }),
    ],
  ])("does not count the frame's link written %s", (_where, html) => {
    expect(html).toContain("/preview/_runtime/frame.css")
    expect(standardRules(html)).toEqual(["standard-frame-link"])
  })

  it("counts the frame's link when a quoted value in front of its address holds a >", () => {
    const link =
      '<link data-note="a > b" rel="stylesheet" href="/preview/_runtime/frame.css">'
    expect(
      standardRules(preview({ head: HEAD.replace(FRAME_LINK, link) }))
    ).toEqual([])
  })

  it.each([
    [
      "in a <textarea>",
      {
        main: buttonsHolding(
          '<textarea aria-label="코드"><script>document.title = "데모"</script></textarea>'
        ),
      },
    ],
    [
      "in the value of an attribute",
      {
        main: buttonsHolding(
          '<button class="btn" type="button" title="<script>">확인</button>'
        ),
      },
    ],
    ["in a CSS comment", { pageStyle: `${PAGE_STYLE}/* <script> */` }],
  ])(
    "does not take the word <script> written %s for a script",
    (_where, parts) => {
      expect(preview(parts)).toContain("<script>")
      expect(standardRules(preview(parts))).toEqual([])
    }
  )

  it("does not take the shared script for one of the preview's own when a quoted value in front of its address holds a >", () => {
    const shared =
      '<script data-note="a > b" src="/preview/_runtime/iframe.js" defer></script>'
    const html = preview({
      head: HEAD.replace(
        '<script src="/preview/_runtime/iframe.js" defer></script>',
        shared
      ),
    })
    expect(html).toContain(shared)
    expect(standardRules(html)).toEqual([])
  })

  it("stops a script of the preview's own that writes src= in the value of another attribute", () => {
    expect(
      standardRules(
        preview({
          afterMain:
            '\n<script data-note=" src=shared.js">document.title = "데모"</script>',
        })
      )
    ).toEqual(["standard-own-script"])
  })

  // A script of the preview's own in all but the element: a handler written
  // on a tag, and an address that is a script.
  // A browser drops a tab or a line break anywhere in an address, and the
  // spaces and control characters in front of it.
  const TAB = String.fromCharCode(9)
  const CONTROL = String.fromCharCode(1)
  const NO_BREAK_SPACE = String.fromCharCode(160)
  it.each([
    [
      "onclick on <button>",
      '<button class="btn" type="button" onclick="this.remove()">확인</button>',
    ],
    [
      "onsubmit on <form>",
      '<form ONSUBMIT="return false"><button class="btn">확인</button></form>',
    ],
    [
      "onload on <svg>",
      '<svg onload="document.title = 1" viewBox="0 0 1 1"><path d="M0 0"/></svg>',
    ],
    [
      "onclick on <b>",
      '<b>확인</b><template data-theme-variant="dark"><b onclick="this.remove()">다크</b></template>',
    ],
    ["onclick on <b>", "<b onclick>확인</b>"],
    ["href on <a>", '<a class="btn" href="javascript:void(0)">확인</a>'],
    ["href on <a>", '<a class="btn" href=" JavaScript:void(0)">확인</a>'],
    ["href on <a>", `<a class="btn" href="java${TAB}script:void(0)">확인</a>`],
    [
      "href on <a>",
      `<a class="btn" href="${CONTROL}javascript:void(0)">확인</a>`,
    ],
    [
      "formaction on <button>",
      '<form><button class="btn" formaction="javascript:void(0)">확인</button></form>',
    ],
    [
      "action on <form>",
      '<form action="javascript:void(0)"><button class="btn">확인</button></form>',
    ],
    [
      "src on <iframe>",
      '<iframe title="틀" src="javascript:void(0)"></iframe>',
    ],
    [
      "xlink:href on <a>",
      '<svg viewBox="0 0 1 1"><a xlink:href="javascript:void(0)"><path d="M0 0"/></a></svg>',
    ],
  ])("stops the %s for a script of the preview's own", (named, inStage) => {
    const html = preview({ main: buttonsHolding(inStage) })
    expect(standardRules(html)).toEqual(["standard-own-script"])
    const { fix } = finding(html, "standard-own-script")
    expect(fix).toContain(named)
    expect(fix).toContain("/preview/_runtime/iframe.js")
  })

  it.each([
    [
      "an attribute whose name only holds the letters",
      '<button class="btn" type="button" data-onclick="none">확인</button>',
    ],
    [
      "a handler's name in the value of another attribute",
      '<button class="btn" type="button" title="onclick=alert(1)">확인</button>',
    ],
    [
      "an address that only holds the word",
      '<a class="btn" href="#javascript:void(0)">확인</a>',
    ],
    ["a link that goes nowhere", '<a class="btn" href="#">확인</a>'],
    [
      "an attribute whose name is on and something that is no letter",
      '<button class="btn" type="button" on-press="none">확인</button>',
    ],
    [
      "an address behind a space a browser keeps",
      `<a class="btn" href="${NO_BREAK_SPACE}javascript:void(0)">확인</a>`,
    ],
  ])("does not take %s for a script", (_what, inStage) => {
    expect(standardRules(preview({ main: buttonsHolding(inStage) }))).toEqual(
      []
    )
  })

  // A script with a `src` that is not the shared one is no finding of the
  // standard's: the validator's older rule stops it, however the tag is
  // written. Pinned here because the standard's own count leaves it to that
  // rule.
  it.each([
    ["quoted", '<script src="./own.js"></script>'],
    ["unquoted", "<script src=./own.js></script>"],
    ["with spaces round the =", '<script src = "./own.js"></script>'],
    ["after a > in a value", '<script data-x="a>b" src="./own.js"></script>'],
    ["in capitals", '<SCRIPT SRC="./own.js"></SCRIPT>'],
    ["from a data: address", '<script src="data:text/javascript,1"></script>'],
  ])(
    "leaves a script brought in by a src written %s to the older rule, which stops it",
    (_how, tag) => {
      const html = preview({ main: buttonsHolding(`<b>확인</b>${tag}`) })
      const rules = issuesOf(html)
        .filter((i) => i.severity === "block")
        .map((i) => i.rule)
      expect([...new Set(rules)]).toEqual(["foreign-script"])
    }
  )

  // An element of the frame stands in one place. The checks of the page, the
  // zones and the cells walk down to the stage and no further, so a frame
  // element put anywhere else is one they never meet.
  it.each([
    [
      "a zone in a stage",
      "pv-zone",
      buttonsHolding(zone("screens", "화면", cell("둘째", "<b>홈</b>"))),
    ],
    [
      "a page in a stage",
      "pv-page",
      buttonsHolding('<main class="pv-page"><b>확인</b></main>'),
    ],
    [
      "a foot in a stage",
      "pv-foot",
      buttonsHolding('<footer class="pv-foot"><b>확인</b></footer>'),
    ],
    [
      "a zone title in a stage",
      "pv-zone-title",
      buttonsHolding('<h2 class="pv-zone-title">피드백</h2>'),
    ],
    [
      "a cell in a stage",
      "pv-cell",
      buttonsHolding(
        '<div class="pv-cell"><p class="pv-label">가</p><p class="pv-label">나</p></div>'
      ),
    ],
    [
      "a label in the hero",
      "pv-label",
      [
        '<header class="pv-hero" data-pv-zone="hero"><div class="hero-wrap"><h1>데모</h1><p class="pv-label">이름표</p></div></header>',
        SCREENS,
        BUTTONS,
      ].join("\n"),
    ],
    [
      "a stage in a label",
      "pv-stage",
      [
        HERO,
        SCREENS,
        zone(
          "buttons",
          "버튼",
          cell(
            '기본 <span class="pv-stage">둘째</span>',
            '<button class="btn" type="button">확인</button>'
          )
        ),
      ].join("\n"),
    ],
    [
      "a label in a wrapper of the entry's own in a cell",
      "pv-label",
      [
        HERO,
        SCREENS,
        zone(
          "buttons",
          "버튼",
          '<div class="pv-cell"><p class="pv-label">기본</p><div><p class="pv-label">둘째</p></div><div class="pv-stage"><b>확인</b></div></div>'
        ),
      ].join("\n"),
    ],
    [
      "a second stage written as another element",
      "pv-stage",
      [
        HERO,
        SCREENS,
        zone(
          "buttons",
          "버튼",
          '<div class="pv-cell"><p class="pv-label">기본</p><div class="pv-stage"><b>확인</b></div><span class="pv-stage">둘째</span></div>'
        ),
      ].join("\n"),
    ],
    [
      "a second label written as another element",
      "pv-label",
      [
        HERO,
        SCREENS,
        zone(
          "buttons",
          "버튼",
          '<div class="pv-cell"><p class="pv-label">기본</p><div class="pv-label">둘째</div><div class="pv-stage"><b>확인</b></div></div>'
        ),
      ].join("\n"),
    ],
    [
      "the wide cell's class alone in a stage",
      "pv-cell--wide",
      buttonsHolding('<div class="pv-cell--wide"><b>확인</b></div>'),
    ],
    [
      "the stacking stage's class alone in a stage",
      "pv-stage--stack",
      buttonsHolding('<div class="pv-stage--stack"><b>확인</b></div>'),
    ],
  ])(
    "stops %s for an element of the frame out of its place",
    (_what, named, main) => {
      const html = preview({ main })
      expect(standardRules(html)).toEqual(["standard-frame-class"])
      const { fix } = finding(html, "standard-frame-class")
      expect(fix).toContain(`class="${named}"`)
      // One element, the outermost: what stands rightly inside it is not
      // named again.
      expect(fix).toContain("1 element(s) carry")
      expect(fix).toContain("in its place")
    }
  )

  it("takes the frame's two variants in their places for the frame's", () => {
    const main = [
      HERO,
      SCREENS,
      zone(
        "buttons",
        "버튼",
        '<div class="pv-cell pv-cell--wide"><p class="pv-label">기본</p><div class="pv-stage pv-stage--stack"><b>확인</b></div></div>'
      ),
    ].join("\n")
    expect(standardRules(preview({ main }))).toEqual([])
  })

  it("stops a script of the preview's own behind a comment that --!> closes", () => {
    expect(
      standardRules(
        preview({
          afterMain:
            '\n<!-- 메모 --!><script>document.title = "데모"</script><!-- 끝 -->',
        })
      )
    ).toEqual(["standard-own-script"])
  })

  // A browser closes these at the first `>`, a quote or not: `<!` that opens
  // no `<!--`, `<?`, and `</` that a letter does not follow.
  it.each([
    ["<!", '<!x a="> <script>document.title = 1</script> ">'],
    ["<!doctype", '<!doctype x "> <script>document.title = 1</script> ">'],
    ["<?", '<?x "> <script>document.title = 1</script> ">'],
    ["</ and no letter", '</ "> <img src="x.png" onerror="this.remove()"> ">'],
    [
      "</ and no letter, before an unquoted handler",
      '</ "> <img src=x onerror=this.remove()> ">',
    ],
  ])(
    "stops a script of the preview's own after a %s that a browser closes at the first >",
    (_opens, afterMain) => {
      expect(standardRules(preview({ afterMain: `\n${afterMain}` }))).toEqual([
        "standard-own-script",
      ])
    }
  )

  it("reads past a quoted > in a close tag, as a browser does", () => {
    expect(
      standardRules(
        preview({
          main: buttonsHolding(
            '<b>확인</b a="> <script>document.title = 1</script> ">'
          ),
        })
      )
    ).toEqual([])
  })

  it("does not take a script that is commented out for one of the preview's own", () => {
    expect(
      issuesOf(
        preview({
          afterMain: '\n<!-- <script>document.title = "데모"</script> -->',
        })
      )
    ).toEqual([])
  })

  it.each([
    [
      "in <head>",
      { head: `${HEAD}\n<script>document.title = "데모"</script>` },
    ],
    ["in <body>", { afterMain: '\n<script>document.title = "데모"</script>' }],
    [
      "in a <template>, where it runs once the content is put in the page",
      {
        main: buttonsHolding(
          '<b>확인</b><template data-theme-variant="dark"><script>document.title = "데모"</script></template>'
        ),
      },
    ],
  ])("stops a script of the preview's own %s", (_where, parts) => {
    const issue = finding(preview(parts), "standard-own-script")
    expect(issue.fix).toContain("/preview/_runtime/iframe.js")
    expect(standardRules(preview(parts))).toEqual(["standard-own-script"])
  })

  it.each([
    [".pv-label", ".pv-label { letter-spacing: 0; }"],
    [".pv-cell", ".screen .pv-cell > .btn { margin: 0; }"],
    [
      '[data-pv-zone="buttons"]',
      '[data-pv-zone="buttons"] .btn { margin: 0; }',
    ],
    [".pv-cells", "@media (max-width: 600px) { .pv-cells { gap: 0; } }"],
  ])("stops an entry style that names the frame's %s", (named, rule) => {
    const issue = finding(
      preview({ pageStyle: `${PAGE_STYLE}\n  ${rule}\n` }),
      "standard-frame-selector"
    )
    expect(issue.fix).toContain(named)
    expect(issue.fix).toContain("--pv-")
  })

  // The frame's names reached by a test of the attribute they are written
  // in, and not by `.` or `#`.
  it.each([
    ["[class~=pv-cell]", "[class~=pv-cell] { border: 0; }"],
    ['[class~="pv-zone-title"]', '[class~="pv-zone-title"] { margin: 0; }'],
    ["[CLASS*='pv-ce']", "div[CLASS*='pv-ce'] > .btn { margin: 0; }"],
    ['[id^="pv-"]', '[id^="pv-"] { margin: 0; }'],
    ["[class|=pv]", "[class|=pv] { margin: 0; }"],
    ["[class ^= 'pv' i]", ".screen, [class ^= 'pv' i] { margin: 0; }"],
    [
      '[aria-labelledby="pv-buttons"]',
      '[aria-labelledby="pv-buttons"] .btn { margin: 0; }',
    ],
    ["[*|class~=pv-cell]", "[*|class~=pv-cell] { margin: 0; }"],
    ["[|id=pv-buttons]", "[|id=pv-buttons] { margin: 0; }"],
    ["[class~=pv-label]", ".btn:not([class~=pv-label]) { margin: 0; }"],
    ['[class="card pv-cell"]', '[class="card pv-cell"] { margin: 0; }'],
    ["[ class ~= pv-cell ]", "[\n    class ~= pv-cell\n  ] { margin: 0; }"],
  ])(
    "stops an entry style that names the frame by the attribute test %s",
    (named, rule) => {
      const html = preview({ pageStyle: `${PAGE_STYLE}\n  ${rule}\n` })
      expect(standardRules(html)).toEqual(["standard-frame-selector"])
      expect(finding(html, "standard-frame-selector").fix).toContain(named)
    }
  )

  // The frame's name written where a rule's own selector does not carry it:
  // the prelude of an @scope the rule sits under, and a rule nested in
  // another rule's body.
  it.each([
    [".pv-cell", "@scope (.pv-cell) { :scope { padding: 0; } }"],
    [".pv-stage", "@scope (.screen) to (.pv-stage) { p { margin: 0; } }"],
    [
      "#pv-buttons",
      "@media (min-width: 600px) { @scope (#pv-buttons) { button { margin: 0; } } }",
    ],
    [".pv-label", "button { &.pv-label { margin: 0; } }"],
    [
      ".pv-stage",
      "button { margin: 0; span { .pv-stage:has(&) { padding: 0; } } }",
    ],
    [
      ".pv-cell",
      "button { @media (min-width: 600px) { .pv-cell & { margin: 0; } } }",
    ],
    ["[class~=pv-cell]", "button { [class~=pv-cell] & { margin: 0; } }"],
    // Declarations written straight in an @scope style its root, and no rule
    // stands under the prelude.
    [".pv-cell", "@scope (.pv-cell) { padding: 0; }"],
    [
      ".pv-cell",
      "@scope (.pv-cell) { @media (min-width: 600px) { padding: 0; } }",
    ],
    [".pv-cell", '@scope ([title="a / b"] .pv-cell) { p { margin: 0; } }'],
    [".pv-cell", '@scope ([title="{;}"] .pv-cell) { p { margin: 0; } }'],
  ])(
    "stops an entry style that names the frame %s outside a rule's own selector",
    (named, rule) => {
      const html = preview({ pageStyle: `${PAGE_STYLE}\n  ${rule}\n` })
      expect(standardRules(html)).toEqual(["standard-frame-selector"])
      expect(finding(html, "standard-frame-selector").fix).toContain(named)
    }
  )

  it.each([
    ["an @scope of the entry's own", "@scope (.screen) { p { margin: 0; } }"],
    [
      "a question about the frame's name that styles nothing",
      "@supports selector(.pv-cell) { button { margin: 0; } }",
    ],
    [
      "a container named like the frame",
      "@container pv-card (min-width: 1px) { button { margin: 0; } }",
    ],
    [
      "a nested rule of the entry's own",
      "button { &:hover { opacity: 0.9; } }",
    ],
    [
      "a value that only holds the letters",
      "button { background-image: url(/logos/a.pv-b.png); }",
    ],
    [
      "a value in front of a nested rule that holds them",
      "button { background-image: url(#pv-grad); span { margin: 0; } }",
    ],
  ])("leaves alone %s", (_what, rule) => {
    const html = preview({ pageStyle: `${PAGE_STYLE}\n  ${rule}\n` })
    expect(standardRules(html)).toEqual([])
  })

  it.each([
    ["another attribute", '.btn[title="pv-x"] { margin: 0; }'],
    [
      "an attribute of the entry's own",
      ".btn[data-state=pv-on] { margin: 0; }",
    ],
    [
      "a class that only holds the letters",
      '[class~="spv-cell"] { margin: 0; }',
    ],
  ])(
    "leaves alone an attribute test that names the frame in %s",
    (_what, rule) => {
      expect(
        standardRules(preview({ pageStyle: `${PAGE_STYLE}\n  ${rule}\n` }))
      ).toEqual([])
    }
  )

  it("leaves alone a class that only looks like the frame's, and the variables the frame takes", () => {
    const own = `${PAGE_STYLE}
  .screen { border: 1px solid var(--pv-line); padding: var(--pv-gutter); }
  .field[data-private] { border-radius: var(--radius); }
`
    expect(issuesOf(preview({ pageStyle: own }))).toEqual([])
  })

  it("stops a pv- class the frame does not have", () => {
    const issue = finding(
      buttonsWith(
        cell("button-primary", '<div class="pv-card"><b>확인</b></div>')
      ),
      "standard-frame-class"
    )
    expect(issue.fix).toContain('"pv-card"')
  })

  it("stops a brand class on an element of the frame", () => {
    const branded = `<div class="pv-cell">
        <p class="pv-label">button-primary</p>
        <div class="pv-stage plate-dark"><b>확인</b></div>
      </div>`
    const issue = finding(buttonsWith(branded), "standard-frame-class")
    expect(issue.fix).toContain('"plate-dark"')
    expect(issue.fix).toContain('<div class="pv-stage plate-dark">')
  })

  it("stops an inline style on an element of the frame", () => {
    const wideByHand = `<div class="pv-cell" style="grid-column: 1 / -1">
        <p class="pv-label">button-primary</p>
        <div class="pv-stage"><b>확인</b></div>
      </div>`
    const issue = finding(buttonsWith(wideByHand), "standard-frame-class")
    expect(issue.fix).toContain("pv-cell--wide")
  })

  it("stops an element beside the page", () => {
    const issue = finding(
      preview({
        afterMain: '\n<section class="more"><p>더 보기</p></section>',
      }),
      "standard-outside-page"
    )
    expect(issue.fix).toContain('<section class="more">')
  })

  it.each([
    [
      "symbols",
      '<svg width="0" height="0" aria-hidden="true"><symbol id="i-check" viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></symbol></svg>',
    ],
    [
      "definitions",
      '<svg aria-hidden="true" focusable="false"><defs><symbol id="i-check" viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></symbol></defs></svg>',
    ],
  ])("leaves alone an icon sprite of %s beside the page", (_of, sprite) => {
    const html = preview().replace("<main", `${sprite}\n<main`)
    expect(html).toContain(sprite)
    expect(issuesOf(html)).toEqual([])
  })

  it.each([
    ["text", '<svg viewBox="0 0 200 40"><text x="0" y="20">배너</text></svg>'],
    [
      "a shape beside its symbols",
      '<svg viewBox="0 0 24 24"><symbol id="i-check"><path d="M4 12l5 5L20 6"/></symbol><rect width="24" height="24"/></svg>',
    ],
  ])("stops an <svg> beside the page that draws %s", (_what, drawn) => {
    const issue = finding(
      preview({ afterMain: `\n${drawn}` }),
      "standard-outside-page"
    )
    expect(issue.fix).toContain("<svg")
    expect(issue.fix).toContain("<symbol>")
  })

  it("stops a second disclaimer strip beside the page", () => {
    expect(
      standardRules(
        preview({
          afterMain: '\n<div class="catalog-disclaimer">아무 글</div>',
        })
      )
    ).toEqual(["standard-outside-page"])
  })

  it.each([
    [
      "adds to the page",
      '<template data-theme-variant="dark" data-theme-op="insert"><section class="promo"><p>다크 전용</p></section></template>',
    ],
    [
      "puts in place of the page",
      '<template data-theme-variant="dark"><main class="pv-page"><p>다크 전용</p></main></template>',
    ],
  ])(
    "stops a dark variant beside the page, which the shared script %s",
    (_how, variant) => {
      const issue = finding(
        preview({ afterMain: `\n${variant}` }),
        "standard-outside-page"
      )
      expect(issue.fix).toContain("data-theme-variant")
    }
  )

  it("leaves alone a <template> beside the page that no script puts on screen", () => {
    expect(
      standardRules(
        preview({ afterMain: "\n<template><p>보관</p></template>" })
      )
    ).toEqual([])
  })
})

const FOOT = `<footer class="pv-foot">
    <p class="catalog-attribution">문구는 데모의 공개 문서에서 옮겼다.</p>
  </footer>`

function pageWith(...children: Array<string>): string {
  return preview({ main: children.join("\n  ") })
}

describe("the preview standard — the attribution line at the end", () => {
  it("leaves alone a foot of attribution lines after the last zone", () => {
    expect(issuesOf(pageWith(HERO, SCREENS, BUTTONS, FOOT))).toEqual([])
  })

  it("stops a foot that is not the page's last element", () => {
    const issue = finding(
      pageWith(HERO, SCREENS, FOOT, BUTTONS),
      "standard-foot"
    )
    expect(issue.fix).toContain('<footer class="pv-foot">')
  })

  it("stops a second foot", () => {
    expect(standardRules(pageWith(HERO, SCREENS, FOOT, FOOT))).toEqual([
      "standard-foot",
    ])
  })

  it.each([
    ["nothing", '<footer class="pv-foot"></footer>'],
    [
      "something that is no attribution line",
      '<footer class="pv-foot"><p class="catalog-attribution">문구는 공개 문서에서 옮겼다.</p><p>더 보기</p></footer>',
    ],
  ])("stops a foot that holds %s", (_what, foot) => {
    expect(standardRules(pageWith(HERO, SCREENS, foot))).toEqual([
      "standard-foot",
    ])
  })
})

// The frame's wrappers hold elements of the frame and nothing else. Text
// written straight in one is in no cell and under no label.
describe("the preview standard — text written straight in the frame", () => {
  const SAID = "이 구역은 버튼을 보여 준다"

  it.each([
    [
      "in <body>, in front of the page",
      preview().replace("<main", `${SAID}\n<main`),
      "standard-outside-page",
    ],
    [
      "in <body>, behind the page",
      preview({ afterMain: `\n${SAID}` }),
      "standard-outside-page",
    ],
    [
      "in the page, in front of the hero",
      pageWith(SAID, HERO, SCREENS, BUTTONS),
      "standard-zone-shape",
    ],
    [
      "in the page, behind the last zone",
      pageWith(HERO, SCREENS, BUTTONS, SAID),
      "standard-zone-shape",
    ],
    [
      "in a zone, between its title and its cells",
      pageWith(HERO, SCREENS, BUTTONS.replace("</h2>", `</h2>${SAID}`)),
      "standard-zone-shape",
    ],
    [
      "in a zone's cell grid, beside the cells",
      pageWith(
        HERO,
        SCREENS,
        BUTTONS.replace(
          '<div class="pv-cells">',
          `<div class="pv-cells">${SAID}`
        )
      ),
      "standard-cell-shape",
    ],
    [
      "in the foot, beside the attribution lines",
      pageWith(HERO, SCREENS, FOOT.replace("</footer>", `${SAID}</footer>`)),
      "standard-foot",
    ],
  ])("stops text %s", (_where, html, rule) => {
    expect(html).toContain(SAID)
    expect(standardRules(html)).toEqual([rule])
    expect(finding(html, rule).fix).toContain(SAID)
  })

  it.each([
    ["an HTML comment", "<!-- 구역은 여기부터 -->"],
    ["a space written as an entity", "&nbsp;"],
  ])("passes by %s between the frame's elements", (_what, between) => {
    const html = pageWith(
      between,
      HERO,
      between,
      SCREENS,
      BUTTONS.replace("</h2>", `</h2>${between}`).replace(
        '<div class="pv-cells">',
        `<div class="pv-cells">${between}`
      ),
      FOOT.replace("</footer>", `${between}</footer>`)
    ).replace("<main", `${between}\n<main`)
    expect(standardRules(html)).toEqual([])
  })
})

// The government-identifier rule asks whether a dummy-data mark shares a
// container with the identifier. The frame wraps every cell of a preview in
// one page, one zone and one cell grid; none of those is a container in that
// sense, or a mark in any cell would cover an identifier in every other.
describe("the frame's wrappers and the government-identifier rule", () => {
  const MASTHEAD = '<div class="masthead"><span>대한민국정부</span></div>'
  const MARK =
    '<p class="catalog-dummy">표시된 기관 표기는 레이아웃 시연용 더미 데이터입니다.</p>'
  const marked = (
    label: string,
    stage: string
  ): string => `<div class="pv-cell">
        <p class="pv-label">${label}</p>
        ${MARK}
        <div class="pv-stage">${stage}</div>
      </div>`
  // The rule reports once for each theme's half of the document.
  const rules = (html: string): Array<string> => [
    ...new Set(issuesOf(html).map((i) => i.rule)),
  ]

  it("leaves alone an identifier whose cell carries the mark", () => {
    const html = pageWith(
      HERO,
      SCREENS,
      zone("navigation", "내비게이션", marked("masthead", MASTHEAD))
    )
    expect(issuesOf(html)).toEqual([])
  })

  it("stops an identifier whose mark sits in another cell of the same zone", () => {
    const html = pageWith(
      HERO,
      SCREENS,
      zone(
        "navigation",
        "내비게이션",
        `${cell("masthead", MASTHEAD)}
      ${marked("footer", "<p>누리집 바닥글</p>")}`
      )
    )
    expect(rules(html)).toEqual(["government-identifier-unlabelled"])
  })

  it("stops an identifier whose mark sits in another zone", () => {
    const html = pageWith(
      HERO,
      SCREENS,
      zone("navigation", "내비게이션", cell("masthead", MASTHEAD)),
      zone("content", "콘텐츠", marked("card", "<p>공지</p>"))
    )
    expect(rules(html)).toEqual(["government-identifier-unlabelled"])
  })
})

// Built from its code: a backslash typed into a test string does not survive
// every tool that writes this file.
const BACKSLASH = String.fromCharCode(92)

function styled(rule: string): string {
  return preview({ pageStyle: `${PAGE_STYLE}\n  ${rule}\n` })
}

describe("the preview standard — the focus of a hidden input", () => {
  const HIDE = ".box-in { position: absolute; opacity: 0; }"
  const box = (mark: string) =>
    zone(
      "selection",
      "선택",
      cell(
        "checkbox",
        `<label><input class="box-in" type="checkbox" name="agree"><span class="box"${mark}></span></label>`
      )
    )
  const withBox = (mark: string, css = "") =>
    preview({
      main: [HERO, SCREENS, box(mark)].join("\n"),
      pageStyle: `${PAGE_STYLE}\n  ${HIDE}\n  .box { width: 20px; }\n${css}`,
    })
  const floor = (html: string) =>
    issuesOf(html).filter((i) => i.rule === "standard-focus-floor")

  it("stops a drawn checkbox whose keyboard focus nothing shows, naming the input", () => {
    const found = floor(withBox(""))
    expect(found).toHaveLength(1)
    expect(found[0]?.severity).toBe("block")
    expect(found[0]?.fix).toContain("name=agree")
    expect(found[0]?.fix).toContain("data-pv-mark")
    expect(found[0]?.fix).toContain(":focus-visible")
  })

  it("counts the inputs one label stands for, and not once per theme", () => {
    const two = withBox("").replace(
      /<label><input class="box-in".*?<\/label>/,
      (label) => (label + label).replaceAll(' name="agree"', "")
    )
    expect(floor(two)[0]?.fix).toContain("class=box-in (2)")
    expect(floor(withBox(""))[0]?.fix).toContain("name=agree.")
  })

  it("passes one the frame rings, and one the preview rings itself", () => {
    expect(floor(withBox(" data-pv-mark"))).toEqual([])
    expect(
      floor(
        withBox(
          "",
          "  label:has(.box-in:focus-visible) { outline: 2px solid; }"
        )
      )
    ).toEqual([])
  })

  it("stops one hidden only in the dark theme", () => {
    const html = withBox("")
      .replace(HIDE, ".box-in { width: 20px; }")
      .replace(
        DARK_STYLE,
        `${DARK_STYLE}\n  [data-theme="dark"] .box-in { opacity: 0; }`
      )
    expect(floor(html)).toHaveLength(1)
  })
})

describe("the preview standard — no leftover code", () => {
  it("stops a style rule that selects nothing in the document", () => {
    const issue = finding(
      styled(".ghost { margin: 0; }"),
      "standard-unused-rule"
    )
    expect(issue.severity).toBe("block")
    expect(issue.fix).toContain("`.ghost`")
    expect(issue.fix).toContain('"ghost"')
  })

  it("does not take a class written only in a comment as carried", () => {
    const html = styled(".ghost { margin: 0; }").replace(
      "</main>",
      '<!-- <i class="ghost"></i> --></main>'
    )
    expect(standardRules(html)).toEqual(["standard-unused-rule"])
  })

  it.each([
    [
      "in the value of another attribute",
      `<button class="btn" type="button" title='class="ghost"'>확인</button>`,
    ],
    [
      "in a <textarea>",
      '<textarea aria-label="코드"><i class="ghost"></i></textarea>',
    ],
  ])("does not take a class written only %s as carried", (_where, inStage) => {
    const html = preview({
      pageStyle: `${PAGE_STYLE}\n  .ghost { margin: 0; }\n`,
      main: [
        HERO,
        SCREENS,
        zone("buttons", "버튼", cell("button-primary", inStage)),
      ].join("\n"),
    })
    expect(html).toContain('class="ghost"')
    expect(standardRules(html)).toEqual(["standard-unused-rule"])
  })

  it("names the first three and counts the rest", () => {
    const issue = finding(
      styled(
        ".g1 { margin: 0; } .g2 { margin: 0; } #g3 { margin: 0; } .screen .g4 { margin: 0; } @media (max-width: 600px) { .g5 { margin: 0; } }"
      ),
      "standard-unused-rule"
    )
    expect(issue.fix).toContain("5 style rule(s)")
    expect(issue.fix).toContain("`.g1`, `.g2`, `#g3` and 2 more")
  })

  it.each([
    [
      "a list one selector of which selects something",
      ".ghost, .btn { margin: 0; }",
    ],
    ["a class it only excludes", ".btn:not(.ghost) { margin: 0; }"],
    ["a class inside :is()", ".screen :is(.ghost, p) { margin: 0; }"],
    ["an attribute it tests", '.btn[data-state="ghost"] { margin: 0; }'],
    ["an element name", "details > summary { margin: 0; }"],
    ["an escaped class name", `.sm${BACKSLASH}:ghost { margin: 0; }`],
    ["the frame, which another rule holds", ".pv-ghost { margin: 0; }"],
  ])("leaves alone a rule that names %s", (_what, rule) => {
    expect(standardRules(styled(rule))).not.toContain("standard-unused-rule")
  })

  it("leaves alone a rule for a class only the dark half of a cell carries", () => {
    const html = preview({
      pageStyle: `${PAGE_STYLE}\n  .mark-dark { opacity: 0.9; }\n`,
      main: [
        HERO,
        SCREENS,
        zone(
          "brand",
          "브랜드 고유",
          cell(
            "logo",
            '<img class="mark" src="/logos/demo.png" alt="데모"><template data-theme-variant="dark"><img class="mark mark-dark" src="/logos/demo.png" alt="데모"></template>'
          )
        ),
      ].join("\n"),
    })
    expect(standardRules(html)).toEqual([])
  })

  const spaced = (times: number): string =>
    buttonsWith(
      cell(
        "button-primary",
        Array.from(
          { length: times },
          (_, i) => `<p style="margin-top: 8px">${i}번</p>`
        ).join("")
      )
    )

  it("warns about a style written on three elements, and never fails for it", () => {
    const result = validated(spaced(3))
    expect(result.issues.map((i) => [i.rule, i.severity])).toEqual([
      ["standard-inline-style-repeat", "warn"],
    ])
    expect(result.issues[0]?.fix).toContain('style="margin-top: 8px"')
    expect(result.issues[0]?.fix).toContain("3 times")
    expect(result.passed).toBe(true)
  })

  it("reads the same declarations the same however they are spaced", () => {
    const html = buttonsWith(
      cell(
        "button-primary",
        '<p style="margin-top: 8px">가</p><p style="margin-top:8px;">나</p><p style=" margin-top : 8px ; ">다</p>'
      )
    )
    expect(standardRules(html)).toEqual(["standard-inline-style-repeat"])
  })

  it("leaves alone a style written on two elements", () => {
    expect(issuesOf(spaced(2))).toEqual([])
  })
})

// What the shared script does on a press is fixed (preview-runtime.test.ts):
// it moves one of three aria states inside a marked group. A group marked any
// other way is one the script passes over without a word, so the standard
// says it.
describe("the preview standard — choosing one of a set", () => {
  const tabs = (state: string): string =>
    `<div role="tablist" data-pv-toggle="${state}">
          <button role="tab" type="button" data-pv-option aria-selected="true">추천</button>
          <button role="tab" type="button" data-pv-option aria-selected="false">인기</button>
        </div>`
  const inNavigation = (stage: string): string =>
    pageWith(
      HERO,
      SCREENS,
      zone("navigation", "내비게이션", cell("tabs", stage))
    )

  it("leaves alone a group that names the state the shared script moves", () => {
    expect(issuesOf(inNavigation(tabs("aria-selected")))).toEqual([])
  })

  it.each(["hidden", "", "aria-expanded"])(
    'stops a group marked data-pv-toggle="%s"',
    (state) => {
      const issue = finding(inNavigation(tabs(state)), "standard-toggle")
      expect(issue.fix).toContain("aria-selected, aria-pressed, aria-checked")
    }
  )

  it("stops an option that is in no group", () => {
    const issue = finding(
      inNavigation('<button type="button" data-pv-option>추천</button>'),
      "standard-toggle"
    )
    expect(issue.fix).toContain("data-pv-toggle")
  })
})

// Choosing one of a set is the shared script's to do (the rules' 「직접 조작
// 범위」): a tab bar or a segmented control written any other way passes the
// toggle check above, which reads only the groups that are marked.
describe("the preview standard — a choice group the shared script does not run", () => {
  const inNavigation = (stage: string): string =>
    pageWith(
      HERO,
      SCREENS,
      zone("navigation", "내비게이션", cell("tabs", stage))
    )
  const inSelection = (stage: string): string =>
    pageWith(HERO, SCREENS, zone("selection", "선택", cell("radio", stage)))
  const radios = (label: string, wrap: string): string =>
    `<div class="${wrap}">
          <label class="${label}"><input class="sr" type="radio" name="kind" checked><span class="mark">추천</span></label>
          <label class="${label}"><input class="sr" type="radio" name="kind"><span class="mark">인기</span></label>
        </div>`

  it.each([
    [
      "a tab list",
      `<div role="tablist"><button role="tab" type="button" aria-selected="true">추천</button><button role="tab" type="button" aria-selected="false">인기</button></div>`,
    ],
    [
      "a radio group of buttons",
      `<div role="radiogroup"><button role="radio" type="button" aria-checked="true">월</button><button role="radio" type="button" aria-checked="false">년</button></div>`,
    ],
  ])("stops %s that is not marked data-pv-toggle", (_what, stage) => {
    const issue = finding(inNavigation(stage), "standard-choice-group")
    expect(issue.fix).toContain('data-pv-toggle="aria-selected"')
    expect(issue.fix).toContain("data-pv-option")
  })

  it.each([
    [
      "a tab list whose role is written in capitals",
      `<div role="Tablist"><button role="tab" type="button" aria-selected="true">추천</button></div>`,
    ],
    [
      "a tab list whose role is the first of two",
      `<div role="tablist navigation"><button role="tab" type="button" aria-selected="true">추천</button></div>`,
    ],
    [
      "radio buttons whose own class names a segment",
      `<div class="opts"><input class="seg-radio" type="radio" name="kind" checked><input class="seg-radio" type="radio" name="kind"></div>`,
    ],
    [
      "radio buttons whose <label for> names a tab",
      `<div class="opts"><input id="k1" class="sr" type="radio" name="kind" checked><label for="k1" class="tab-item">추천</label><input id="k2" class="sr" type="radio" name="kind"><label for="k2" class="tab-item">인기</label></div>`,
    ],
    [
      "radio buttons whose drawn shape right after the input names a segment",
      `<div class="opts"><label><input class="sr" type="radio" name="kind" checked><span class="seg-item">월</span></label><label><input class="sr" type="radio" name="kind"><span class="seg-item">년</span></label></div>`,
    ],
  ])("stops %s, as a browser reads it", (_what, stage) => {
    finding(inNavigation(stage), "standard-choice-group")
  })

  it.each([
    [
      "a tab list inside a mark that has no options",
      `<div data-pv-toggle="aria-selected"><div class="tabs" role="tablist"><span class="tab">추천</span><span class="tab">인기</span></div></div>`,
    ],
    [
      "a tab list marked data-pv-toggle with no options",
      `<div role="tablist" data-pv-toggle="aria-selected"><span>추천</span><span>인기</span></div>`,
    ],
    [
      "a tab list marked data-pv-toggle with one option",
      `<div role="tablist" data-pv-toggle="aria-selected"><button type="button" data-pv-option aria-selected="true">추천</button><span>인기</span></div>`,
    ],
    [
      "a tab list under a mark whose options all sit under an inner mark",
      `<div data-pv-toggle="aria-selected"><div data-pv-toggle="aria-pressed"><button type="button" data-pv-option aria-pressed="true">월</button><button type="button" data-pv-option aria-pressed="false">년</button></div><div role="tablist"><span>추천</span><span>인기</span></div></div>`,
    ],
  ])("stops %s, which the shared script cannot move", (_what, stage) => {
    finding(inNavigation(stage), "standard-choice-group")
  })

  it("passes a tab list the shared script runs, with its options", () => {
    expect(
      issuesOf(
        inNavigation(
          `<div role="tablist" data-pv-toggle="aria-selected"><button role="tab" type="button" data-pv-option aria-selected="true">추천</button><button role="tab" type="button" data-pv-option aria-selected="false">인기</button></div>`
        )
      )
    ).toEqual([])
  })

  it.each([
    ["a tab bar", "tab", "tabs"],
    ["a segmented control", "seg-item", "seg"],
  ])("stops %s drawn with radio buttons of one name", (_what, label, wrap) => {
    const issue = finding(
      inNavigation(radios(label, wrap)),
      "standard-choice-group"
    )
    expect(issue.fix).toContain('name="kind"')
    expect(issue.fix).toContain("data-pv-toggle")
  })

  it("leaves alone radio buttons drawn as radio buttons, in a radio group or not", () => {
    expect(issuesOf(inSelection(radios("opt", "opts")))).toEqual([])
    expect(
      issuesOf(
        inSelection(
          `<div role="radiogroup" aria-label="결제">${radios("opt", "opts")}</div>`
        )
      )
    ).toEqual([])
  })

  it.each(["tab-panel", "tab_content", "tab-pane", "tab-panels"])(
    "leaves alone radio buttons drawn as radio buttons inside a tab's panel (%s)",
    (panel) => {
      expect(
        issuesOf(
          inSelection(`<div class="${panel}">${radios("opt", "opts")}</div>`)
        )
      ).toEqual([])
    }
  )

  it("leaves alone radio buttons followed by a tab's panel", () => {
    expect(
      issuesOf(
        inSelection(
          `<div class="opts"><input type="radio" name="kind" checked><div class="tab-panel">추천</div><input type="radio" name="kind"><div class="tab-panel">인기</div></div>`
        )
      )
    ).toEqual([])
  })

  it.each([
    [
      "the shared script runs",
      `<div class="tabs" data-pv-toggle="aria-selected"><button type="button" data-pv-option aria-selected="true">추천</button><button type="button" data-pv-option aria-selected="false">인기</button></div>`,
    ],
    [
      "of links",
      `<nav class="tab-bar"><a href="#">요금</a><a href="#">혜택</a></nav>`,
    ],
    [
      "drawn as a picture",
      `<div class="tabs" role="img" aria-label="탭"><span>추천</span></div>`,
    ],
  ])("leaves alone radio buttons followed by a tab bar %s", (_what, bar) => {
    const radio = '<input type="radio" name="kind">'
    expect(issuesOf(inSelection(`${radio}${radio}${bar}`))).toEqual([])
    expect(issuesOf(inSelection(`${radio}${bar}`))).toEqual([])
  })

  it.each([
    [
      "a picture",
      `<div class="tabs" role="img" aria-label="탭"><span>추천</span></div>`,
    ],
    [
      "a group the shared script runs",
      `<div class="seg" data-pv-toggle="aria-pressed"><button type="button" data-pv-option aria-pressed="true">월</button><button type="button" data-pv-option aria-pressed="false">년</button></div>`,
    ],
  ])("leaves alone radio buttons each followed by %s", (_what, after) => {
    const radio = '<input type="radio" name="kind">'
    expect(issuesOf(inSelection(`${radio}${after}${radio}${after}`))).toEqual(
      []
    )
  })

  it("does not read the name of <body> for a group right under it", () => {
    const groupUnder = (body: string, group = radios("opt", "opts")): string =>
      pageWith(HERO, SCREENS, BUTTONS)
        .replace("<body>", body)
        .replace("</body>", `${group}</body>`)
    expect(standardRules(groupUnder('<body class="tabs">'))).not.toContain(
      "standard-choice-group"
    )
    expect(
      standardRules(groupUnder("<body>", radios("tab", "tabs")))
    ).toContain("standard-choice-group")
  })

  it("still stops a tab bar of radio buttons whose name holds a panel word elsewhere", () => {
    finding(inNavigation(radios("tab", "tab-body")), "standard-choice-group")
  })

  it.each(["table", "stab-row", "tablet", "segue"])(
    "does not take %s, which only holds the letters of a tab or a segment, for one",
    (wrap) => {
      expect(issuesOf(inSelection(radios("opt", wrap)))).toEqual([])
    }
  )

  it.each(["image", "img presentation"])(
    'leaves alone a tab bar drawn inside a screen reproduction marked role="%s"',
    (role) => {
      const screen = `<div class="phone" role="${role}" aria-label="홈 화면"><div role="tablist"><span role="tab" aria-selected="true">추천</span></div></div>`
      expect(
        standardRules(
          pageWith(
            HERO,
            zone("screens", "화면", cell("홈, 모바일", screen)),
            BUTTONS
          )
        )
      ).toEqual([])
    }
  )

  it("leaves alone a tab bar drawn inside a screen reproduction", () => {
    const screen = `<div class="phone" role="img" aria-label="홈 화면"><div role="tablist"><span role="tab" aria-selected="true">추천</span><span role="tab" aria-selected="false">인기</span></div><div class="seg"><span class="seg-item">월</span><span class="seg-item">년</span></div></div>`
    expect(
      issuesOf(
        pageWith(
          HERO,
          zone("screens", "화면", cell("홈, 모바일", screen)),
          zone(
            "buttons",
            "버튼",
            cell(
              "button-primary",
              '<button class="btn" type="button">확인</button>'
            )
          )
        )
      )
    ).toEqual([])
  })
})

// The example a new preview is copied from. The documents above are built in
// this file, with their zone names typed in, so that they do not share the
// zone list with the code they test; this one is the other way round on
// purpose: it is held to the list, so the example cannot fall behind it.
describe("the preview standard — the neutral example", () => {
  const EXAMPLE = readFileSync(
    fileURLToPath(
      new URL("../../docs/preview-standard-example.html", import.meta.url)
    ),
    "utf8"
  )

  it("follows the standard, under every rule of the validator", () => {
    expect(issuesOf(EXAMPLE)).toEqual([])
  })

  it("shows every zone, in the order of the zone list", () => {
    const shown = [...EXAMPLE.matchAll(/data-pv-zone="([a-z-]+)"/g)].map(
      (m) => m[1]
    )
    expect(shown).toEqual(PREVIEW_ZONES.map((listed) => listed.id))
  })
})
