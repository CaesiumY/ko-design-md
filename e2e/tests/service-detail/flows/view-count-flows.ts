// The view count in a detail page's header. Expected numbers come from what the
// test put in the fake store, never from the site.
import { expect } from "../../../fixtures"
import { servicePath } from "../../../support/catalog"
import type { Locator, Page } from "@playwright/test"
import type { Ui } from "../../../fixtures"
import type { ServiceDoc } from "../../../../src/lib/content-types"

type PageContext = Pick<Ui, "page">

/** The Redis hash the site keeps its counts in. */
export const VIEWS = "views"

/** What a screen reader reads out; the visible text is hidden from it. */
function viewCount(page: Page): Locator {
  return page.getByRole("main").getByText(/^조회수 /)
}

export async function 조회수_확인({ page }: PageContext, shown: string) {
  await expect(viewCount(page)).toHaveText(`조회수 ${shown}`)
  await expect(
    page.getByRole("main").getByText(`VIEWS · ${shown}`)
  ).toBeVisible()
}

export async function 조회수만_숨음_확인(
  { page }: PageContext,
  doc: ServiceDoc
) {
  await expect(page.getByText(/^VIEWS/)).toBeHidden()
  await expect(viewCount(page)).toHaveCount(0)
  await expect(
    page.getByRole("heading", { level: 1, name: doc.frontmatter.name })
  ).toBeVisible()
  await expect(
    page.getByText(`UPDATED · ${doc.frontmatter.last_updated}`)
  ).toBeVisible()
  await expect(page.getByRole("tab", { name: "DESIGN.md" })).toBeVisible()
}

function row(page: Page, doc: ServiceDoc): Locator {
  return page.getByRole("main").locator(`a[href="${servicePath(doc)}"]`)
}

/** Hovers a home row until the router has preloaded that entry's file. */
export async function 홈에서_링크에_올리기(
  { page }: PageContext,
  doc: ServiceDoc
) {
  const { slug } = doc.frontmatter
  const preloaded = page.waitForResponse((response) =>
    new URL(response.url()).pathname.startsWith(`/assets/${slug}-`)
  )
  await row(page, doc).hover()
  await preloaded
}

export async function 홈에서_항목_열기({ page }: PageContext, doc: ServiceDoc) {
  await row(page, doc).click()
  await expect(
    page.getByRole("heading", { level: 1, name: doc.frontmatter.name })
  ).toBeVisible()
}

/**
 * Opens an entry and returns the request the page sent to count it, so a test
 * can send the same one again with another slug.
 */
export async function 세는_요청_받기(
  { page, navigation }: Pick<Ui, "page" | "navigation">,
  doc: ServiceDoc
) {
  const counted = page.waitForResponse(
    (response) => response.request().method() === "POST"
  )
  await navigation.open(servicePath(doc))
  return counted
}
