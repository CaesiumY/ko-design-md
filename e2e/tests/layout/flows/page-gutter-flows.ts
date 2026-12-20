// Page side gutters as a visitor sees them: where each frame's content starts,
// measured from the left edge of the viewport on the built page.
import { expect } from "@playwright/test"
import { catalog } from "../../../support/catalog"
import type { Locator, Page } from "@playwright/test"
import type { Ui } from "../../../fixtures"

type LayoutContext = Pick<Ui, "page">

/** Below 640px every page frame starts 20px in; from 640px up, 32px. */
export function pageGutter(viewportWidth: number): number {
  return viewportWidth < 640 ? 20 : 32
}

/** From 640px up a list row adds its own 16px on top of the page gutter. */
export function listRowInset(viewportWidth: number): number {
  return viewportWidth < 640 ? 0 : 16
}

async function leftOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox()
  expect(box, "the element is laid out").not.toBeNull()
  return Math.round(box?.x ?? Number.NaN)
}

async function expectLeft(locator: Locator, expected: number, what: string) {
  expect(await leftOf(locator), `${what} starts ${expected}px in`).toBe(
    expected
  )
}

function headerHome(page: Page): Locator {
  return page.getByRole("banner").getByRole("link", { name: "ko/design.md" })
}

export async function 홈_여백_확인({ page }: LayoutContext, width: number) {
  const gutter = pageGutter(width)
  const main = page.getByRole("main")
  const firstRow = main.getByRole("link").first()

  await expectLeft(headerHome(page), gutter, "the header")
  await expectLeft(
    page.getByRole("heading", { level: 1 }),
    gutter,
    "the hero title"
  )
  await expectLeft(page.getByLabel("Search designs"), gutter, "the search box")
  await expectLeft(
    page
      .getByRole("navigation", { name: "카테고리" })
      .getByRole("button")
      .first(),
    gutter,
    "the first category chip"
  )
  // The logo is the row's first visible decorative element.
  await expectLeft(
    firstRow.locator("[aria-hidden]:visible").first(),
    gutter + listRowInset(width),
    "the first row's logo"
  )
}

export async function 가로_스크롤_없음_확인({ page }: LayoutContext) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  )
  expect(
    overflow,
    "the page is no wider than the viewport"
  ).toBeLessThanOrEqual(0)
}

export async function 서비스_이름_안_잘림_확인({ page }: LayoutContext) {
  const names = catalog.map((doc) => doc.frontmatter.name)
  const clipped = await page.getByRole("main").evaluate((main, all) => {
    const wanted = new Set(all)
    const seen = new Set<string>()
    const cut: Array<string> = []
    for (const el of main.querySelectorAll<HTMLElement>("a span")) {
      const text = el.textContent.trim()
      if (!wanted.has(text) || el.offsetParent === null) continue
      seen.add(text)
      if (el.scrollWidth > el.clientWidth) cut.push(text)
    }
    return { cut, missing: all.filter((name) => !seen.has(name)) }
  }, names)
  expect(clipped.missing, "every entry name is on screen").toEqual([])
  expect(clipped.cut, "no entry name is cut off").toEqual([])
}

export async function 본문_여백_확인({ page }: LayoutContext, width: number) {
  const gutter = pageGutter(width)
  await expectLeft(headerHome(page), gutter, "the header")
  await expectLeft(
    page.getByRole("heading", { level: 1 }),
    gutter,
    "the page title"
  )
}
