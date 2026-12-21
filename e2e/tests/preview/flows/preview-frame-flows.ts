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
