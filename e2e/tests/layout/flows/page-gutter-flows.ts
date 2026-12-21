// Page side gutters as a visitor sees them: where each frame's content starts,
// measured from the left edge of the viewport on the built page.
import { expect } from "../../../fixtures"
import { catalog } from "../../../support/catalog"
import type { Locator, Page } from "@playwright/test"
import type { Ui } from "../../../fixtures"

type LayoutContext = Pick<Ui, "page">
type NameClipContext = Pick<Ui, "page" | "navigation">

// Home frames (header, hero, list section). Below the sm breakpoint they start
// 20px in and a list row adds nothing; from sm up to lg, 32px and a row adds
// 16px. From lg the list switches to its desktop row, which these do not cover.
const SM = 640
const LG = 1024

function expectedStarts(width: number) {
  if (width >= LG) throw new Error(`no expected gutter for ${width}px (lg+)`)
  return width < SM ? { gutter: 20, rowInset: 0 } : { gutter: 32, rowInset: 16 }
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
  const { gutter, rowInset } = expectedStarts(width)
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
    gutter + rowInset,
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

const DAY_MS = 24 * 60 * 60 * 1000
// The home list promises an Updated badge on entries synced in the last week.
const UPDATED_WINDOW_MS = 7 * DAY_MS

// The badge sits beside the name and arrives a beat after hydration, so the
// clock is pinned to the newest sync and the check waits for every badge due
// before measuring. An entry whose name (with its badge) does not fit a 375px
// row fails here on purpose; .claude/rules/e2e.md holds that exception.
export async function 서비스_이름_안_잘림_확인({
  page,
  navigation,
}: NameClipContext) {
  const synced = catalog.map((doc) => Date.parse(doc.frontmatter.last_updated))
  const now = Math.max(...synced) + DAY_MS / 2
  const badgesDue = synced.filter((t) => now - t <= UPDATED_WINDOW_MS).length
  await page.clock.setFixedTime(now)
  await navigation.open("/")
  await expect(
    page.getByRole("main").getByText("Updated", { exact: true }).filter({
      visible: true,
    })
  ).toHaveCount(badgesDue)
  // The site font swaps in over a fallback of another width, so measure only
  // once it has loaded.
  const fontLoaded = await page.evaluate(async () => {
    await document.fonts.ready
    return document.fonts.check('16px "SUIT Variable"')
  })
  expect(fontLoaded, "the site font has loaded before measuring").toBe(true)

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
  expect(
    clipped.cut,
    "no entry name is cut off at phone width. Fix the list row first; " +
      "rename an entry only to a short name the brand itself uses"
  ).toEqual([])
}

// Reading pages at phone width. From 640px up they keep their own 16px
// (sm:px-4) while the header moves to 32px, so this check stays below it.
export async function 본문_여백_확인({ page }: LayoutContext, title: string) {
  const { gutter } = expectedStarts(SM - 1)
  // The title pins which page loaded: a redirect to home would also start 20px in.
  const heading = page.getByRole("heading", { level: 1, name: title })
  await expect(heading).toBeVisible()
  await expectLeft(headerHome(page), gutter, "the header")
  await expectLeft(heading, gutter, "the page title")
}
