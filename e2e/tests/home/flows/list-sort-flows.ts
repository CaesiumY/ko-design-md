// The order of the home list and the controls that change it. The expected
// order is worked out here from the entry documents and the numbers the test
// put in the fake store, never with the site's own sorting code.
import { expect } from "../../../fixtures"
import { servicePath } from "../../../support/catalog"
import type { Locator, Page } from "@playwright/test"
import type { Ui } from "../../../fixtures"
import type { ServiceDoc } from "../../../../src/lib/content-types"

type PageContext = Pick<Ui, "page">

export function byAdded(docs: Array<ServiceDoc>): Array<ServiceDoc> {
  return [...docs].sort(
    (a, b) =>
      Date.parse(b.frontmatter.created_at) -
        Date.parse(a.frontmatter.created_at) ||
      a.frontmatter.name.localeCompare(b.frontmatter.name)
  )
}

/** Ties, and entries the store has no number for (0), fall back to added order. */
export function byViews(
  docs: Array<ServiceDoc>,
  counts: Record<string, number>
): Array<ServiceDoc> {
  const levels = new Map<number, Array<ServiceDoc>>()
  for (const doc of byAdded(docs)) {
    const count = counts[doc.frontmatter.slug] ?? 0
    levels.set(count, [...(levels.get(count) ?? []), doc])
  }
  return [...levels.keys()]
    .sort((a, b) => b - a)
    .flatMap((count) => levels.get(count) ?? [])
}

function padded(numbers: Array<number>): Array<string> {
  const width = Math.max(2, String(numbers.length).length)
  return numbers.map((n) => String(n).padStart(width, "0"))
}

function rowNumbers(length: number, order: "views" | "added"): Array<string> {
  const upwards = Array.from({ length }, (_, i) => i + 1)
  return padded(order === "views" ? upwards : upwards.reverse())
}

function isDesktop(page: Page): boolean {
  return (page.viewportSize()?.width ?? 0) >= 1024
}

/** The rows top to bottom; on desktop each with the number it starts with. */
function readList(page: Page) {
  return page.getByRole("main").evaluate((main) =>
    [...main.querySelectorAll<HTMLElement>("a")].map((line) => {
      const first = [...line.querySelectorAll<HTMLElement>("span")].find(
        (el) => el.offsetParent !== null && /^\d+$/.test(el.textContent.trim())
      )
      return [line.getAttribute("href"), first?.textContent.trim()] as const
    })
  )
}

export function viewsButton(page: Page): Locator {
  return page.getByRole("button", { name: /많이 본 순/ })
}

export function addedButton(page: Page): Locator {
  return page.getByRole("button", { name: "추가일 순" })
}

export async function 많이_본_순_확인(
  { page }: PageContext,
  docs: Array<ServiceDoc>,
  counts: Record<string, number>
) {
  await expectList(page, byViews(docs, counts), "views")
}

export async function 추가일_순_확인(
  { page }: PageContext,
  docs: Array<ServiceDoc>
) {
  await expectList(page, byAdded(docs), "added")
}

/** Rows, their numbers and the controls all have to tell the same order. */
async function expectList(
  page: Page,
  docs: Array<ServiceDoc>,
  order: "views" | "added"
) {
  const paths = docs.map(servicePath)
  if (isDesktop(page)) {
    const numbers = rowNumbers(docs.length, order)
    await expect
      .poll(() => readList(page))
      .toEqual(paths.map((path, i) => [path, numbers[i]]))
  } else {
    await expect
      .poll(async () => (await readList(page)).map(([path]) => path))
      .toEqual(paths)
    await expect(addedButton(page)).toHaveAttribute(
      "aria-pressed",
      String(order === "added")
    )
  }
  await expect(viewsButton(page)).toHaveAttribute(
    "aria-pressed",
    String(order === "views")
  )
}

/** The button stays reachable, says it cannot be used and why, and does nothing. */
export async function 많이_본_순_고를_수_없음_확인(
  { page }: PageContext,
  reason: string
) {
  const button = viewsButton(page)
  await expect(button).toHaveAttribute("aria-disabled", "true")
  await expect(button).toHaveAccessibleDescription(reason)
  const before = await readList(page)
  const url = page.url()
  await button.focus()
  await expect(button).toBeFocused()
  await page.keyboard.press("Enter")
  await button.click({ force: true })
  expect(await readList(page)).toEqual(before)
  expect(page.url()).toBe(url)
}

export async function 많이_본_순_고를_수_있음_확인({ page }: PageContext) {
  await expect(viewsButton(page)).toHaveAttribute("aria-disabled", "false")
  await expect(viewsButton(page)).toHaveAccessibleDescription("")
}

/** The home as the server sent it, before any script runs. */
export async function 서버_응답(
  baseURL: string,
  path: string,
  docs: Array<ServiceDoc>
) {
  const response = await fetch(`${baseURL}${path}`, {
    headers: { accept: "text/html", "user-agent": "Mozilla/5.0 Chrome/140" },
  })
  const html = await response.text()
  const wanted = new Set(docs.map(servicePath))
  return {
    html,
    paths: [...html.matchAll(/<a [^>]*?href="([^"]+)"/g)]
      .map((match) => match[1] ?? "")
      .filter((path_) => wanted.has(path_)),
    pressed: [
      ...html.matchAll(/<button[^>]*aria-pressed="true"[^>]*>(.*?)<\/button>/g),
    ]
      .map((match) => match[1] ?? "")
      .filter((text) => /(많이 본|추가일) 순/.test(text)),
  }
}

/** Requests the page makes for the counts, from now on. */
export function 조회수_요청_세기({ page }: PageContext) {
  let count = 0
  page.on("request", (request) => {
    if (request.method() === "GET" && request.url().includes("/_serverFn/")) {
      count += 1
    }
  })
  return () => count
}

/**
 * Presses `button` and reports what the first frames after it showed: motion
 * inside a row, an empty number, or the page scrolling.
 */
export async function 누른_직후({ page }: PageContext, button: Locator) {
  await button.scrollIntoViewIfNeeded()
  const seen = page.evaluate(async () => {
    const main = document.querySelector("main")
    const scrollY = window.scrollY
    const hrefs = () =>
      [...(main?.querySelectorAll("a") ?? [])]
        .map((a) => a.getAttribute("href"))
        .join()
    const before = hrefs()
    const motions = new Set<string>()
    let waiting = false
    let moved = false
    let framesAfterMove = 0
    // Frames, not a clock: a slow machine draws fewer in the same time.
    while (framesAfterMove < 10) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      moved ||= hrefs() !== before
      if (moved) framesAfterMove += 1
      for (const animation of document.getAnimations()) {
        const effect = animation.effect
        const target = effect instanceof KeyframeEffect ? effect.target : null
        if (moved && target?.closest("main a")) {
          motions.add(target.outerHTML.slice(0, 120))
        }
      }
      waiting ||= main?.textContent.includes("조회수 불러오는 중") ?? false
    }
    return {
      motions: [...motions],
      waiting,
      scrolled: window.scrollY - scrollY,
    }
  })
  await button.click()
  return seen
}
