import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { JSDOM, VirtualConsole } from "jsdom"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import { TOGGLE_STATES } from "./preview-standard"

// The shipped runtime, executed rather than read. `preview-halves.ts` performs
// the same two moves for the build-time gates, and the pair only stays honest
// if both are exercised — the merged layout's whole promise is that the file a
// browser runs and the file the validator reconstructs say the same thing.
const RUNTIME = readFileSync(
  fileURLToPath(
    new URL("../../public/preview/_runtime/iframe.js", import.meta.url)
  ),
  "utf8"
)

function open(body: string): {
  doc: JSDOM["window"]["document"]
  theme: (t: string) => void
} {
  const dom = new JSDOM(
    `<!doctype html><html data-theme="light"><head><script>${RUNTIME}</script></head>` +
      `<body>${body}</body></html>`,
    { runScripts: "dangerously" }
  )
  const doc = dom.window.document
  return {
    doc,
    theme: (t: string) => {
      doc.documentElement.setAttribute("data-theme", t)
    },
  }
}

// The runtime reacts through a MutationObserver, whose callback is a microtask;
// reading the DOM in the same turn would be reading it before the swap.
const text = (doc: JSDOM["window"]["document"]) =>
  doc.body.textContent.replace(/\s+/g, " ").trim()

async function settle(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0))
}

describe("the preview iframe runtime", () => {
  // A <template> is inert as content but is still an element, so leaving one in
  // the flow breaks a `+`/`~` chain and shifts `:nth-child` — baemin's
  // `.section + .section { border-top }` is the case that surfaced it.
  it("leaves no <template> in the sibling chain", async () => {
    const { doc } = open(
      `<p>라이트</p><template data-theme-variant="dark" data-theme-op="swap"><p>다크</p></template>`
    )
    await settle()
    expect(doc.querySelectorAll("template").length).toBe(0)
  })

  it("shows one theme's prose at a time when ops share an anchor", async () => {
    const { doc, theme } = open(
      `<p>라이트</p>` +
        `<template data-theme-variant="dark" data-theme-op="swap"><p>다크</p></template>` +
        `<template data-theme-variant="dark" data-theme-op="insert"><section>다크 전용</section></template>` +
        `<div>공유</div>`
    )
    expect(text(doc)).toBe("라이트공유")

    theme("dark")
    await settle()
    expect(text(doc)).toBe("다크다크 전용공유")

    theme("light")
    await settle()
    expect(text(doc)).toBe("라이트공유")
  })

  it("survives indentation around and inside a template", async () => {
    const { doc, theme } = open(`
  <p>라이트</p>
  <template data-theme-variant="dark" data-theme-op="swap">
    <p>다크</p>
  </template>
  <div>공유</div>
`)
    expect(text(doc)).toBe("라이트 공유")

    theme("dark")
    await settle()
    expect(text(doc)).toBe("다크 공유")
  })

  it("moves every node a template holds", async () => {
    const { doc, theme } = open(
      `<div>공유</div>` +
        `<template data-theme-variant="dark" data-theme-op="insert"><p>하나</p><p>둘</p></template>`
    )
    theme("dark")
    await settle()
    expect(text(doc)).toBe("공유하나둘")
  })

  // Swapping is a move, not a hide: the theme that is not showing must not be
  // in the document at all, or find-in-page and a selection copy would pick it
  // up. That property is the reason the format uses <template> in the first
  // place, and it has to survive the swap too.
  it("keeps the hidden theme out of the document", async () => {
    const { doc, theme } = open(
      `<p>라이트</p><template data-theme-variant="dark" data-theme-op="swap"><p>다크</p></template>`
    )
    expect(text(doc)).not.toContain("다크")

    theme("dark")
    await settle()
    expect(text(doc)).not.toContain("라이트")
  })

  it("is idempotent across a theme cycle", async () => {
    const markup =
      `<p>라이트</p>` +
      `<template data-theme-variant="dark" data-theme-op="swap"><p>다크</p></template>` +
      `<template data-theme-variant="dark" data-theme-op="insert"><section>다크 전용</section></template>` +
      `<div>공유</div>`
    const once = open(markup)
    once.theme("dark")
    await settle()

    const cycled = open(markup)
    for (const t of ["dark", "light", "dark", "light", "dark"]) {
      cycled.theme(t)
      await settle()
    }
    expect(cycled.doc.body.innerHTML).toBe(once.doc.body.innerHTML)
  })
})

// Choosing one of a set (tabs, a segmented control, chips that take one), the
// only thing a preview does on a click besides what the browser does itself.
// The shared script moves the chosen state and nothing else: no panel is
// swapped in, so the document never carries text that is not on screen.
describe("the preview iframe runtime — choosing one of a set", () => {
  const TABS =
    `<div role="tablist" data-pv-toggle="aria-selected">` +
    `<button role="tab" data-pv-option aria-selected="true">추천</button>` +
    `<button role="tab" data-pv-option aria-selected="false"><span class="ico">★</span>인기</button>` +
    `<button role="tab" data-pv-option aria-selected="false">최신</button>` +
    `</div><p class="panel">추천 목록</p>`

  const chosen = (
    doc: JSDOM["window"]["document"],
    attr = "aria-selected"
  ): Array<string | null> =>
    [...doc.querySelectorAll("[data-pv-option]")].map((el) =>
      el.getAttribute(attr)
    )

  /** Every element with every attribute but the chosen state, and the text. */
  const rest = (doc: JSDOM["window"]["document"], attr: string): string =>
    [...doc.body.querySelectorAll("*")]
      .map(
        (el) =>
          `${el.tagName} ${[...el.attributes]
            .filter((a) => a.name !== attr)
            .map((a) => `${a.name}=${a.value}`)
            .join(" ")}`
      )
      .join("|") +
    "#" +
    text(doc)

  it("chooses the option that was pressed, and only that one", () => {
    const { doc } = open(TABS)
    defined(doc.querySelectorAll("button")[2], "button 2").click()
    expect(chosen(doc)).toEqual(["false", "false", "true"])
  })

  it("takes a press on something inside the option", () => {
    const { doc } = open(TABS)
    doc.querySelector<HTMLElement>(".ico")!.click()
    expect(chosen(doc)).toEqual(["false", "true", "false"])
  })

  it("shows and hides nothing", () => {
    const { doc } = open(TABS)
    const before = rest(doc, "aria-selected")
    defined(doc.querySelectorAll("button")[1], "button 1").click()
    expect(rest(doc, "aria-selected")).toBe(before)
    expect(text(doc)).toContain("추천 목록")
  })

  it.each(["aria-pressed", "aria-checked"])("moves %s as well", (attr) => {
    const { doc } = open(
      `<div data-pv-toggle="${attr}">` +
        `<button data-pv-option ${attr}="true">가</button>` +
        `<button data-pv-option ${attr}="false">나</button></div>`
    )
    defined(doc.querySelectorAll("button")[1], "button 1").click()
    expect(chosen(doc, attr)).toEqual(["false", "true"])
  })

  // The attribute's name comes from the document. Taken as written, a group
  // marked `hidden` would let a press hide every other option: the one thing
  // this must never do.
  it.each(["hidden", "class", "style", "", "aria-expanded"])(
    'does nothing for a group marked "%s"',
    (attr) => {
      const { doc } = open(
        `<div data-pv-toggle="${attr}">` +
          `<button data-pv-option>가</button><button data-pv-option>나</button></div>`
      )
      const before = doc.body.innerHTML
      defined(doc.querySelectorAll("button")[1], "button 1").click()
      expect(doc.body.innerHTML).toBe(before)
    }
  )

  it("does nothing for an option that is disabled", () => {
    const { doc } = open(
      `<div data-pv-toggle="aria-pressed">` +
        `<button data-pv-option aria-pressed="true">가</button>` +
        `<button data-pv-option aria-pressed="false" aria-disabled="true">나</button></div>`
    )
    defined(doc.querySelectorAll("button")[1], "button 1").click()
    expect(chosen(doc, "aria-pressed")).toEqual(["true", "false"])
  })

  it("does nothing for a press outside every group", () => {
    const { doc } = open(
      `${TABS}<button class="more" data-pv-option>더 보기</button>`
    )
    const before = doc.body.innerHTML
    doc.querySelector<HTMLElement>(".more")!.click()
    expect(doc.body.innerHTML).toBe(before)
  })

  it("keeps a group inside another group apart from it", () => {
    const { doc } = open(
      `<div id="outer" data-pv-toggle="aria-selected">` +
        `<button data-pv-option aria-selected="true">바깥 가</button>` +
        `<div data-pv-option aria-selected="false">` +
        `<span id="inner" data-pv-toggle="aria-pressed">` +
        `<button data-pv-option aria-pressed="true">안 가</button>` +
        `<button id="target" data-pv-option aria-pressed="false">안 나</button>` +
        `</span></div></div>`
    )
    doc.querySelector<HTMLElement>("#target")!.click()
    const inner = [...doc.querySelectorAll("#inner > [data-pv-option]")]
    expect(inner.map((el) => el.getAttribute("aria-pressed"))).toEqual([
      "false",
      "true",
    ])
    const outer = [...doc.querySelectorAll("#outer > [data-pv-option]")]
    expect(outer.map((el) => el.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
    ])
    expect(outer.map((el) => el.hasAttribute("aria-pressed"))).toEqual([
      false,
      false,
    ])
  })

  // The other way round: a press on the outer group's option. The inner
  // group's options are descendants of the outer group too, and are not its.
  it.each([
    ["another state", "aria-pressed"],
    ["the same state", "aria-selected"],
  ])(
    "leaves the options of a group inside alone when the outer group is pressed, with %s",
    (_which, innerState) => {
      const { doc } = open(
        `<div id="outer" data-pv-toggle="aria-selected">` +
          `<button id="first" data-pv-option aria-selected="false">바깥 가</button>` +
          `<div data-pv-option aria-selected="true">` +
          `<span id="inner" data-pv-toggle="${innerState}">` +
          `<button data-pv-option ${innerState}="true">안 가</button>` +
          `<button data-pv-option ${innerState}="false">안 나</button>` +
          `</span></div></div>`
      )
      const innerBefore = doc.querySelector("#inner")!.outerHTML
      doc.querySelector<HTMLElement>("#first")!.click()
      const outer = [...doc.querySelectorAll("#outer > [data-pv-option]")]
      expect(outer.map((el) => el.getAttribute("aria-selected"))).toEqual([
        "true",
        "false",
      ])
      expect(doc.querySelector("#inner")!.outerHTML).toBe(innerBefore)
    }
  )

  // A group can be written once for each theme. The dark one is not in the
  // document until the theme asks for it, so the listener cannot be bound to
  // the groups that exist at load.
  it("works on a group the dark theme brings in, and the choice stays with it", async () => {
    const group = (name: string) =>
      `<div class="${name}" data-pv-toggle="aria-pressed">` +
      `<button data-pv-option aria-pressed="true">가</button>` +
      `<button data-pv-option aria-pressed="false">나</button></div>`
    const { doc, theme } = open(
      `${group("light")}<template data-theme-variant="dark" data-theme-op="swap">${group("dark")}</template>`
    )
    theme("dark")
    await settle()
    defined(
      doc.querySelectorAll<HTMLElement>(".dark button")[1],
      "button 1"
    ).click()
    expect(chosen(doc, "aria-pressed")).toEqual(["false", "true"])

    theme("light")
    await settle()
    expect(chosen(doc, "aria-pressed")).toEqual(["true", "false"])

    theme("dark")
    await settle()
    expect(chosen(doc, "aria-pressed")).toEqual(["false", "true"])
  })
})

// A brand's stylesheet that writes no `font-display` leaves the browser on
// `auto`, which hides the text until the file arrives. The brand's file cannot
// be edited, and a preview has no script of its own, so the shared script moves
// the face to `swap`. jsdom has no `document.fonts`; the stand-in has the one
// method the script reads.
describe("the preview iframe runtime — fonts that arrive late", () => {
  type Face = { family: string; display: string }

  function openWithFonts(displays: Array<string>): Array<Face> {
    const faces = displays.map((display, i) => ({ family: `F${i}`, display }))
    new JSDOM(
      `<!doctype html><html data-theme="light"><head><script>${RUNTIME}</script></head><body></body></html>`,
      {
        runScripts: "dangerously",
        beforeParse(window) {
          Object.defineProperty(window.document, "fonts", {
            value: {
              forEach: (cb: (face: Face) => void) =>
                faces.forEach((f) => cb(f)),
            },
          })
        },
      }
    )
    return faces
  }

  it("turns a face that wrote no display into swap", () => {
    const [face] = openWithFonts(["auto"])
    expect(face?.display).toBe("swap")
  })

  it.each(["block", "fallback", "optional"])(
    "leaves a display the brand wrote (%s) as it is",
    (display) => {
      const [face] = openWithFonts([display])
      expect(face?.display).toBe(display)
    }
  )

  it("changes only the faces that wrote nothing", () => {
    const faces = openWithFonts(["auto", "block", "auto", "optional"])
    expect(faces.map((f) => f.display)).toEqual([
      "swap",
      "block",
      "swap",
      "optional",
    ])
  })

  // A script that throws in the middle stops there and says nothing but a
  // console line, so the error itself is what is read.
  it.each([
    ["has no font set", undefined],
    ["has a font set that cannot be walked", {}],
  ])("raises no error in a browser that %s", (_name, fonts) => {
    const errors: Array<Error> = []
    const virtualConsole = new VirtualConsole()
    virtualConsole.on("jsdomError", (e) => errors.push(e))
    new JSDOM(
      `<!doctype html><html data-theme="light"><head><script>${RUNTIME}</script></head><body></body></html>`,
      {
        runScripts: "dangerously",
        virtualConsole,
        beforeParse(window) {
          if (fonts !== undefined) {
            Object.defineProperty(window.document, "fonts", { value: fonts })
          }
        },
      }
    )
    expect(errors).toEqual([])
  })
})

// A link that goes nowhere is written `href="#"`, so a press would otherwise
// carry the visitor to the top of the document. A link with a fragment goes
// where it says.
describe("the preview iframe runtime — links that go nowhere", () => {
  const URL = "https://preview.test/"

  function openLinks(body: string) {
    const dom = new JSDOM(
      `<!doctype html><html data-theme="light"><head><script>${RUNTIME}</script></head><body>${body}</body></html>`,
      {
        runScripts: "dangerously",
        url: URL,
        // jsdom cannot navigate away; a press on a real link reports that here.
        virtualConsole: new VirtualConsole(),
      }
    )
    const { window } = dom
    let prevented = false
    // Added after the script's own listener, so it sees what that listener did.
    window.document.addEventListener("click", (e) => {
      prevented = e.defaultPrevented
    })
    /** Presses the match; true when the script cancelled the default move. */
    const press = async (selector: string): Promise<boolean> => {
      defined(
        window.document.querySelector<HTMLElement>(selector),
        selector
      ).click()
      await new Promise((r) => setTimeout(r, 0))
      return prevented
    }
    return { window, press }
  }

  it('stops a press on href="#" and stays where it is', async () => {
    const { window, press } = openLinks(`<a href="#">더 보기</a>`)
    expect(await press("a")).toBe(true)
    expect(window.location.href).toBe(URL)
  })

  it("stops a press on something inside the link", async () => {
    const { window, press } = openLinks(`<a href="#"><span>더 보기</span></a>`)
    expect(await press("span")).toBe(true)
    expect(window.location.href).toBe(URL)
  })

  it("leaves a checkbox inside such a link to toggle", async () => {
    const { window, press } = openLinks(
      `<a href="#"><label><input type="checkbox" /> 알림</label></a>`
    )
    expect(await press("input")).toBe(false)
    expect(window.document.querySelector("input")?.checked).toBe(true)
  })

  it("leaves a button inside such a link alone", async () => {
    const { press } = openLinks(
      `<a href="#"><button type="button">더 보기</button></a>`
    )
    expect(await press("button")).toBe(false)
  })

  it("lets a link with a fragment go to it", async () => {
    const { window, press } = openLinks(
      `<a href="#section">구역</a><h2 id="section">구역</h2>`
    )
    expect(await press("a")).toBe(false)
    expect(window.location.hash).toBe("#section")
  })

  it("lets any other link do what it does", async () => {
    const { press } = openLinks(`<a href="/other">다른 곳</a>`)
    expect(await press("a")).toBe(false)
  })

  it("lets a press on something that is not a link do what it does", async () => {
    const { press } = openLinks(`<button type="button">누름</button>`)
    expect(await press("button")).toBe(false)
  })

  it("still chooses the option when the option is such a link", async () => {
    const { window, press } = openLinks(
      `<div data-pv-toggle="aria-selected">` +
        `<a href="#" data-pv-option aria-selected="true">가</a>` +
        `<a href="#" data-pv-option aria-selected="false">나</a></div>`
    )
    expect(await press("a:nth-child(2)")).toBe(true)
    expect(
      [...window.document.querySelectorAll("a")].map((a) =>
        a.getAttribute("aria-selected")
      )
    ).toEqual(["false", "true"])
  })
})

describe("the preview iframe runtime — and the standard that checks previews against it", () => {
  // The script is a file no module can import, so the states it moves are
  // written twice. A group the standard lets through and the script passes
  // over would be a control that does nothing, with every check green.
  it("moves exactly the states the preview standard allows a group to name", () => {
    const written = /var TOGGLE_STATES = \[([^\]]*)\]/.exec(RUNTIME)?.[1] ?? ""
    const states = [...written.matchAll(/"([^"]+)"/g)].map((m) => m[1])
    expect(states.length).toBeGreaterThan(0)
    expect(states).toEqual([...TOGGLE_STATES])
  })
})
