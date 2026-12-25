// The shared preview frame, measured in the served preview document itself
// (`/preview/<slug>/preview.html`), at the widths the contrast job measures.
// What jsdom cannot tell: where a box ends up, and which focus style wins.
import { expect } from "@playwright/test"
import { bySlug } from "../../../support/catalog"
import type { Locator, Page } from "@playwright/test"

export async function 프리뷰_열기(page: Page, slug: string, width: number) {
  // An entry that is gone fails here with its slug, not as a missing element.
  bySlug(slug)
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/preview/${slug}/preview.html`)
}

/** The text fits its box: nothing is cut to an ellipsis. */
export async function 말줄임_없음(box: Locator) {
  await expect(box).toBeVisible()
  const { scroll, client } = await box.evaluate((el) => ({
    scroll: el.scrollWidth,
    client: el.clientWidth,
  }))
  expect(scroll, "the text is wider than its box").toBeLessThanOrEqual(client)
}

/** The block runs from the cell's left padding edge to its right one. */
export async function 칸_끝까지_폄(block: Locator) {
  const { width, cellInner } = await block.evaluate((el) => {
    const cell = el.closest(".pv-cell")
    if (cell === null) throw new Error("the block is in no cell")
    return {
      width: el.getBoundingClientRect().width,
      cellInner: cell.clientWidth,
    }
  })
  // A width can land on a fraction of a pixel; clientWidth is rounded.
  expect(Math.abs(width - cellInner)).toBeLessThanOrEqual(1)
}

/** Moves keyboard focus onto the input, so `:focus-visible` matches. */
export async function 키보드로_초점(page: Page, input: Locator) {
  await input.focus()
  await page.keyboard.press("Shift+Tab")
  await page.keyboard.press("Tab")
  await expect(input).toBeFocused()
}

/** The outline the drawn mark right after the input shows. */
export async function 표시_윤곽선(input: Locator) {
  return input.evaluate((el) => {
    const mark = el.nextElementSibling
    if (mark === null) throw new Error("the input has no drawn mark after it")
    const style = getComputedStyle(mark)
    const title = document.querySelector(".pv-zone-title")
    return {
      outline: style.outlineStyle,
      width: style.outlineWidth,
      colour: style.outlineColor,
      shadow: style.boxShadow,
      markColour: style.color,
      markOpacity: Number.parseFloat(style.opacity),
      ink: title === null ? "" : getComputedStyle(title).color,
    }
  })
}

/** Switch the preview's theme after it has loaded */
export async function 테마_바꾸기(page: Page, theme: "light" | "dark") {
  await page.evaluate((value) => {
    document.documentElement.dataset.theme = value
  }, theme)
}

/** Resolve a CSS colour variable to the string computed styles use */
export async function 토큰_색(page: Page, name: string) {
  return page.evaluate((token) => {
    const probe = document.createElement("span")
    probe.style.color = `var(${token})`
    document.body.append(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  }, name)
}

/**
 * Windows high contrast and the like: the browser erases every box-shadow.
 * The forced palette follows the system's scheme, not the preview's theme.
 */
export async function 강제_색상_모드(
  page: Page,
  colorScheme: "light" | "dark"
) {
  await page.emulateMedia({
    forcedColors: "active",
    colorScheme,
    // A track that eases into its fill would be read half way there.
    reducedMotion: "reduce",
  })
}

/**
 * Turns the control on or off without a press. A radio button turned off
 * leaves its whole group off, which is when Tab reaches one that is off.
 */
export async function 켬_상태로_두기(input: Locator, on: boolean) {
  await input.evaluate((el, checked) => {
    if (!(el instanceof HTMLInputElement)) throw new Error("not an input")
    if (el.type === "radio")
      for (const radio of document.querySelectorAll<HTMLInputElement>(
        `input[type="radio"][name="${CSS.escape(el.name)}"]`
      ))
        radio.checked = false
    el.checked = checked
  }, on)
}

/** The element drawn right after the input. */
export const 그린_모양 = (input: Locator): Locator =>
  input.locator("xpath=following-sibling::*[1]")

/**
 * The outline of a shape, and the background it is seen against: the shape's
 * own for an outline inside its edge, what lies behind the shape for one
 * outside it.
 */
export async function 모양_윤곽선(shape: Locator) {
  return shape.evaluate((el) => {
    const style = getComputedStyle(el)
    const offset = Number.parseFloat(style.outlineOffset)
    const width = Number.parseFloat(style.outlineWidth)
    const place =
      offset >= 0 ? "outside" : offset + width <= 0 ? "inside" : "across"
    const backdropOf = (from: Element | null): string => {
      const over: Array<Array<number>> = []
      for (let at = from; at !== null; at = at.parentElement) {
        const colour = getComputedStyle(at).backgroundColor
        const layer = (colour.match(/[\d.]+/g) ?? []).map(Number)
        // Forced colours keep the alpha and replace the rest. A background that
        // lets through what is behind it computes to rgba(), an opaque one to
        // rgb(), which is how the outline's own colour reads. The system
        // accent is one that lets some through.
        if (colour.startsWith("rgba(")) {
          over.push(layer)
          continue
        }
        const seen = over.reduceRight(
          (below, [r = 0, g = 0, b = 0, alpha = 0]) =>
            [r, g, b].map((c, i) =>
              Math.round(c * alpha + (below[i] ?? 0) * (1 - alpha))
            ),
          layer
        )
        return `rgb(${seen.join(", ")})`
      }
      throw new Error("no element behind the shape has a background")
    }
    return {
      style: style.outlineStyle,
      width,
      place,
      colour: style.outlineColor,
      backdrop: backdropOf(place === "outside" ? el.parentElement : el),
      shadow: style.boxShadow,
    }
  })
}

/** Every checkbox and radio whose drawn shape stands right after it, marked. */
export const 표시를_단_입력 = (page: Page): Locator =>
  page.locator(
    ":is(input[type=checkbox], input[type=radio]):has(+ [data-pv-mark])"
  )

/**
 * What a shape looks like on screen, read from its pixels: the share of it each
 * colour takes, and the colour a quarter of the way in from each side, where a
 * switch has its knob or its bare track.
 */
export async function 모양_화면(page: Page, shape: Locator) {
  const png = await shape.screenshot({ animations: "disabled" })
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const image = await createImageBitmap(new Blob([bytes]))
    const canvas = new OffscreenCanvas(image.width, image.height)
    const context = canvas.getContext("2d")
    if (context === null) throw new Error("no 2d context")
    context.drawImage(image, 0, 0)
    const { data, width } = context.getImageData(
      0,
      0,
      image.width,
      image.height
    )
    const counts = new Map<string, number>()
    const pixels: Array<string> = []
    for (let i = 0; i < data.length; i += 4) {
      const colour = data.slice(i, i + 3).join(",")
      pixels.push(colour)
      counts.set(colour, (counts.get(colour) ?? 0) + 1)
    }
    const at = (x: number): string =>
      pixels[Math.floor(image.height / 2) * width + Math.floor(width * x)] ?? ""
    return {
      shares: Object.fromEntries(
        [...counts].map(([colour, n]) => [colour, n / pixels.length])
      ),
      left: at(0.25),
      right: at(0.75),
      wide: width > image.height * 1.4,
    }
  }, png.toString("base64"))
}

/** The text colours in use in an element and everything inside it. */
export const 글자색 = (shape: Locator): Promise<Array<string>> =>
  shape.evaluate((el) => [
    ...new Set(
      [el, ...el.querySelectorAll("*")]
        .filter((at) =>
          [...at.childNodes].some(
            (n) => n.nodeType === Node.TEXT_NODE && n.nodeValue?.trim()
          )
        )
        .map((at) => getComputedStyle(at).color)
    ),
  ])
