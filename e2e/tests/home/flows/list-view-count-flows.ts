// The view counts in the home list. Expected numbers come from what the test
// put in the fake store, never from the site.
import { expect } from "../../../fixtures"
import { catalog, servicePath } from "../../../support/catalog"
import type { Locator, Page } from "@playwright/test"
import type { Ui } from "../../../fixtures"
import type { ServiceDoc } from "../../../../src/lib/content-types"

type PageContext = Pick<Ui, "page">

export function withCommas(count: number): string {
  return String(count).replace(/\B(?=(\d{3})+$)/g, ",")
}

export function row(page: Page, doc: ServiceDoc): Locator {
  return page.getByRole("main").locator(`a[href="${servicePath(doc)}"]`)
}

/** A row holds both the desktop and the phone layout; one of them is shown. */
function shownText(line: Locator, text: string | RegExp): Locator {
  return line.getByText(text, { exact: true }).filter({ visible: true })
}

// The label before the number, by layout (lg and up is the desktop row).
function visibleText(page: Page, value: string): string {
  const desktop = (page.viewportSize()?.width ?? 0) >= 1024
  return desktop ? value : `조회 ${value}`
}

/** Every row shows its number from `counts`, or 0 when it has none there. */
export async function 줄마다_조회수_확인(
  { page }: PageContext,
  counts: Record<string, number>
) {
  for (const doc of catalog) {
    const value = withCommas(counts[doc.frontmatter.slug] ?? 0)
    const line = row(page, doc)
    await expect(shownText(line, visibleText(page, value))).toBeVisible()
    await expect(shownText(line, `조회수 ${value}`)).toHaveCount(1)
  }
}

export async function 모든_줄_숫자_없음_확인({ page }: PageContext) {
  for (const doc of catalog) {
    const line = row(page, doc)
    await expect(shownText(line, visibleText(page, "–"))).toBeVisible()
    await expect(shownText(line, "조회수를 불러오지 못함")).toHaveCount(1)
  }
}

export async function 모든_줄_기다림_확인({ page }: PageContext) {
  for (const doc of catalog) {
    const line = row(page, doc)
    await expect(line).toBeVisible()
    await expect(shownText(line, "조회수 불러오는 중")).toHaveCount(1)
  }
}

export async function 토큰_수_없음_확인({ page }: PageContext) {
  const main = page.getByRole("main")
  await expect(main.getByText(/LLM Tokens/i)).toHaveCount(0)
  // The compact form the token count had, e.g. "18.4K".
  await expect(main.locator("a").getByText(/^\d+(\.\d)?K$/)).toHaveCount(0)
}

/**
 * Goes home through the header link, so the browser itself asks for the
 * counts, and holds that request until the returned function is called.
 */
export async function 숫자를_붙잡고_홈으로({ page }: PageContext) {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route("**/_serverFn/**", async (route) => {
    if (route.request().method() === "GET") await held
    await route.continue()
  })
  await page
    .getByRole("banner")
    .getByRole("link", { name: "ko/design.md" })
    .click()
  await expect(page.getByLabel("Search designs")).toBeVisible()
  return () => release()
}

/**
 * Where everything around the numbers sits: each row, and in it every shown
 * text except the count's own.
 */
export async function 목록_자리({ page }: PageContext) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  return page.getByRole("main").evaluate((main) =>
    [...main.querySelectorAll<HTMLElement>("a")].map((line) => {
      const box = (el: Element) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return [x, y, width, height].map((n) => Math.round(n * 100) / 100)
      }
      const isCount = (el: Element) =>
        [...(el.parentElement?.children ?? [])].some(
          (sibling) =>
            sibling.childElementCount === 0 &&
            sibling.textContent.startsWith("조회수")
        )
      const around = [...line.querySelectorAll<HTMLElement>("span, p")].filter(
        (el) =>
          el.offsetParent !== null && el.childElementCount === 0 && !isCount(el)
      )
      return {
        row: box(line),
        around: around.map((el) => [el.textContent, ...box(el)]),
      }
    })
  )
}

/** The durations of the CSS animations in a row's shown layout. */
export async function 숫자_움직임({ page }: PageContext, doc: ServiceDoc) {
  return row(page, doc).evaluate((line) =>
    [...line.querySelectorAll<HTMLElement>("*")]
      .filter((el) => el.offsetParent !== null)
      .map((el) => getComputedStyle(el))
      .filter((style) => style.animationName !== "none")
      .map((style) => style.animationDuration)
  )
}
