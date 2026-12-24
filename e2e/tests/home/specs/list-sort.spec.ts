import { defined } from "../../../../src/lib/defined"
import {
  bySlug,
  catalog,
  largestCategory,
  searchMatches,
  servicePath,
} from "../../../support/catalog"
import {
  asksForCounts,
  holdCounts,
  logoLink,
  row,
} from "../../../support/home-page"
import { VIEWS, expect, test } from "../../../support/view-count-site"
import {
  addedButton,
  byAdded,
  byViews,
  viewsButton,
  누른_직후,
  많이_본_순_고를_수_없음_확인,
  많이_본_순_고를_수_있음_확인,
  많이_본_순_확인,
  서버_응답,
  조회수_요청_세기,
  추가일_순_확인,
} from "../flows/list-sort-flows"
import {
  withCommas,
  숫자를_붙잡고_홈으로,
} from "../flows/list-view-count-flows"
import type { Page } from "@playwright/test"
import type { Ui } from "../../../fixtures"

// Neighbours in added order share a number, one entry has a stored 0 and the
// newest has none, so ties and missing entries decide part of the order. The
// numbers also sort differently as text ("980" after "12022").
const PATTERN = [5, 980, 980, 12022, 73, 73, 12022, 0]
const COUNTS = Object.fromEntries(
  byAdded(catalog)
    .slice(1)
    .map((doc, i) => [
      doc.frontmatter.slug,
      defined(PATTERN[i % PATTERN.length], "a number for every entry") +
        (i >= PATTERN.length * 2 ? i * 311 : 0),
    ])
)

const LOADING = "조회수를 불러오는 중이라 아직 고를 수 없음"
const FAILED = "조회수를 불러오지 못해 고를 수 없음"
const PHONE = { width: 375, height: 900 }
const DESKTOP = { width: 1280, height: 900 }

for (const { layout, viewport } of [
  { layout: "휴대폰", viewport: PHONE },
  { layout: "데스크톱", viewport: DESKTOP },
]) {
  test.describe(`${layout} 홈 목록의 정렬`, () => {
    test.use({ viewport })

    test(
      "추가일 순으로 열리고, 많이 본 순으로 바꿨다가 되돌릴 수 있으며, 주소에는 많이 본 순만 담긴다",
      { tag: ["@smoke"] },
      async ({ ui, store }) => {
        store.seed(VIEWS, COUNTS)
        await ui.navigation.open("/")
        await 추가일_순_확인(ui, catalog)
        await ui.navigation.expectSearchParam("sort", null)
        await 많이_본_순_고를_수_있음_확인(ui)

        const back =
          layout === "휴대폰" ? addedButton(ui.page) : viewsButton(ui.page)
        for (const [button, expected] of [
          [viewsButton(ui.page), "views"],
          [back, null],
        ] as const) {
          expect(await 누른_직후(ui, button)).toEqual({
            motions: [],
            waiting: false,
            scrolled: 0,
          })
          await ui.navigation.expectSearchParam("sort", expected)
          if (expected) await 많이_본_순_확인(ui, catalog, COUNTS)
          else await 추가일_순_확인(ui, catalog)
        }
      }
    )

    test("많이 본 순 주소로 열면 서버가 보낸 첫 화면부터 그 순서다", async ({
      ui,
      store,
      baseURL,
    }) => {
      const errors: Array<string> = []
      ui.page.on("pageerror", (error) => errors.push(error.message))
      ui.page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text())
      })
      store.seed(VIEWS, COUNTS)
      const site = defined(baseURL, "the site's address")
      const { html, paths, pressed } = await 서버_응답(
        site,
        "/?sort=views",
        catalog
      )
      expect(paths).toEqual(byViews(catalog, COUNTS).map(servicePath))
      expect(pressed.join()).not.toContain("추가일 순")
      expect(pressed.join()).toContain("많이 본 순")
      expect(html).not.toContain("조회수 불러오는 중")

      await ui.navigation.open("/?sort=views")
      await 많이_본_순_확인(ui, catalog, COUNTS)
      // The host has no Vercel to serve the analytics script.
      expect(
        errors.filter((text) => !/_vercel|404|MIME/.test(text)),
        "no hydration or runtime error"
      ).toEqual([])
    })

    for (const behaviour of ["error", "hang"] as const) {
      test(`저장소가 답하지 못하면(${behaviour}) 많이 본 순 주소도 추가일 순으로 보이고, 많이 본 순을 고를 수 없다`, async ({
        ui,
        store,
        baseURL,
      }) => {
        store.behave(behaviour)
        const { paths, pressed } = await 서버_응답(
          defined(baseURL, "the site's address"),
          "/?sort=views",
          catalog
        )
        expect(paths).toEqual(byAdded(catalog).map(servicePath))
        expect(pressed.join()).not.toContain("많이 본 순")

        await ui.navigation.open("/?sort=views")
        await 추가일_순_확인(ui, catalog)
        await 많이_본_순_고를_수_없음_확인(ui, FAILED)
      })
    }

    test("숫자가 늦게 오면 그동안 고를 수 없고, 와도 줄은 그대로이며 초점을 잃지 않는다", async ({
      ui,
      store,
    }) => {
      store.seed(VIEWS, COUNTS)
      await ui.navigation.open("/about")
      const release = await 숫자를_붙잡고_홈으로(ui)
      await 추가일_순_확인(ui, catalog)
      await 많이_본_순_고를_수_없음_확인(ui, LOADING)
      release()
      await 많이_본_순_고를_수_있음_확인(ui)
      await expect(viewsButton(ui.page)).toBeFocused()
      await 추가일_순_확인(ui, catalog)
      for (const key of ["Enter", "Space"]) {
        if (key === "Space" && layout === "휴대폰") {
          await ui.page.keyboard.press("Shift+Tab")
          await expect(addedButton(ui.page)).toBeFocused()
        }
        await ui.page.keyboard.press(key)
        if (key === "Enter") await 많이_본_순_확인(ui, catalog, COUNTS)
        else await 추가일_순_확인(ui, catalog)
      }
    })
  })
}

test.describe("정렬과 거르기", () => {
  test.use({ viewport: DESKTOP })

  test("카테고리와 검색어는 정렬과 서로를 지우지 않고, 순위는 남은 줄 안에서 매기며, 숫자를 다시 묻지 않는다", async ({
    ui,
    store,
  }) => {
    const facet = largestCategory()
    const query = bySlug("toss").frontmatter.name
    const categories = {
      within: ui.page.getByRole("navigation", { name: "카테고리" }),
    }
    store.seed(VIEWS, COUNTS)
    await ui.navigation.open("/")
    await 많이_본_순_고를_수_있음_확인(ui)
    const asked = 조회수_요청_세기(ui)

    await ui.toggle.press(facet.buttonName, categories)
    await 추가일_순_확인(ui, facet.docs)
    await viewsButton(ui.page).click()
    await 많이_본_순_확인(ui, facet.docs, COUNTS)
    await ui.navigation.expectSearchParam("cat", facet.category)

    await ui.toggle.press(/^전체 /, categories)
    await 많이_본_순_확인(ui, catalog, COUNTS)
    await ui.navigation.expectSearchParam("sort", "views")

    await ui.form.fillFields({ "Search designs": query })
    await 많이_본_순_확인(ui, searchMatches(query), COUNTS)
    await ui.navigation.expectSearchParam("sort", "views")
    await viewsButton(ui.page).click()
    await 추가일_순_확인(ui, searchMatches(query))
    await ui.navigation.expectSearchParam("q", query)

    expect(asked()).toBe(0)
  })

  test("정렬 버튼이 화면 밖에 있을 때 키보드로 바꿔도 화면이 다른 곳으로 튀지 않는다", async ({
    ui,
    store,
  }) => {
    store.seed(VIEWS, COUNTS)
    await ui.navigation.open("/")
    await 많이_본_순_고를_수_있음_확인(ui)
    await viewsButton(ui.page).focus()
    await ui.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(viewsButton(ui.page)).not.toBeInViewport()
    const scrolled = await ui.page.evaluate(() => window.scrollY)
    await ui.page.keyboard.press("Enter")
    await 많이_본_순_확인(ui, catalog, COUNTS)
    expect(await ui.page.evaluate(() => window.scrollY)).toBe(scrolled)
  })

  test("카테고리와 정렬이 함께 든 주소를 바로 열어도 그 안의 순위다", async ({
    ui,
    store,
  }) => {
    const facet = largestCategory()
    store.seed(VIEWS, COUNTS)
    await ui.navigation.open(`/?cat=${facet.category}&sort=views`)
    await 많이_본_순_확인(ui, facet.docs, COUNTS)
  })

  test("알 수 없는 정렬 값은 추가일 순이고, 정렬만 든 주소는 색인을 막지 않는다", async ({
    store,
    baseURL,
  }) => {
    store.seed(VIEWS, COUNTS)
    const site = defined(baseURL, "the site's address")
    for (const query of [
      "sort=",
      "sort=added",
      "sort=VIEWS",
      "sort=1",
      "sort=views&sort=views",
      "sort=%5B%22views%22%5D",
      "sort=views",
    ]) {
      const { html, paths } = await 서버_응답(site, `/?${query}`, catalog)
      const expected =
        query === "sort=views" ? byViews(catalog, COUNTS) : byAdded(catalog)
      expect(paths, query).toEqual(expected.map(servicePath))
      expect(html, query).not.toContain("noindex")
    }
  })
})

test.describe("많이 본 순 목록을 떠났다가 돌아올 때", () => {
  test.use({ viewport: DESKTOP })
  const first = defined(byViews(catalog, COUNTS)[0], "the most viewed entry")
  const firstCount = defined(COUNTS[first.frontmatter.slug], "its number")

  async function openFirstEntry(page: Page) {
    await row(page, first).click()
    await expect(page.getByRole("tab", { name: "DESIGN.md" })).toBeVisible()
  }

  test("새 숫자가 와도 보던 순서와 숫자가 그대로이고, 정렬을 다시 고르면 새 숫자를 쓴다", async ({
    ui,
    store,
  }) => {
    store.seed(VIEWS, COUNTS)
    await ui.navigation.open("/")
    await 많이_본_순_고를_수_있음_확인(ui)
    await viewsButton(ui.page).click()
    await 많이_본_순_확인(ui, catalog, COUNTS)
    await openFirstEntry(ui.page)

    // The most viewed entry falls to 1. The server remembers its answer for a
    // minute, so the new one is written here.
    const later = { ...COUNTS, [first.frontmatter.slug]: 1 }
    await ui.page.route("**/_serverFn/**", async (route) => {
      if (!asksForCounts(route.request())) return route.continue()
      const response = await route.fetch()
      const body = await response.text()
      expect(
        body.split(String(firstCount)),
        "one number to change"
      ).toHaveLength(2)
      await route.fulfill({
        response,
        body: body.replace(String(firstCount), "1"),
      })
    })
    const answer = ui.page.waitForResponse((response) =>
      asksForCounts(response.request())
    )
    await ui.page.goBack()
    await 많이_본_순_확인(ui, catalog, COUNTS)
    await (await answer).finished()
    // Nothing on the page tells that the answer was taken in, so give a list
    // that would move the time to do so.
    await ui.page.waitForTimeout(500)
    await 많이_본_순_확인(ui, catalog, COUNTS)
    await expect(
      row(ui.page, first)
        .getByText(withCommas(firstCount), { exact: true })
        .filter({ visible: true })
    ).toBeVisible()

    await viewsButton(ui.page).click()
    await 추가일_순_확인(ui, catalog)
    await viewsButton(ui.page).click()
    await 많이_본_순_확인(ui, catalog, later)
  })

  test("저장된 목록이 없으면 숫자를 기다려 그 순서로 보이고, 너무 늦으면 추가일 순으로 보인 뒤 그대로 둔다", async ({
    ui,
    store,
  }) => {
    store.seed(VIEWS, COUNTS)
    await ui.navigation.open("/?sort=views")
    await openFirstEntry(ui.page)
    await ui.navigation.reload()
    await ui.page.goBack()
    await 많이_본_순_확인(ui, catalog, COUNTS)

    await openFirstEntry(ui.page)
    await ui.navigation.reload()
    const release = await holdCounts(ui.page)
    await ui.page.goBack()
    await 추가일_순_확인(ui, catalog)
    await 많이_본_순_고를_수_없음_확인(ui, LOADING)
    release()
    await 많이_본_순_고를_수_있음_확인(ui)
    await 추가일_순_확인(ui, catalog)
    // The address already says by-views, and the button still has to work.
    await viewsButton(ui.page).click()
    await 많이_본_순_확인(ui, catalog, COUNTS)
  })

  // Hovering the logo makes the router load `/`, the same home without a sort.
  // The wait is longer than the router's delay before it acts on a hover.
  const hoverLogo = async (page: Page) => {
    await logoLink(page).hover()
    await page.waitForTimeout(200)
  }

  for (const { direction, leave, comeBack } of [
    {
      direction: "뒤로",
      leave: (ui: Ui) => openFirstEntry(ui.page),
      comeBack: (page: Page) => page.goBack(),
    },
    {
      direction: "앞으로",
      leave: async (ui: Ui) => {
        await ui.page.goBack()
        await expect(ui.page.getByLabel("Search designs")).toHaveCount(0)
      },
      comeBack: (page: Page) => page.goForward(),
    },
  ]) {
    test(`머리글의 로고에 마우스를 올렸다가 ${direction} 가도, 새 숫자를 기다리지 않고 본 숫자로 많이 본 순이다`, async ({
      ui,
      store,
    }) => {
      store.seed(VIEWS, COUNTS)
      await ui.navigation.open("/about")
      await logoLink(ui.page).click()
      await 많이_본_순_고를_수_있음_확인(ui)
      await viewsButton(ui.page).click()
      await 많이_본_순_확인(ui, catalog, COUNTS)

      await leave(ui)
      const release = await holdCounts(ui.page)
      await hoverLogo(ui.page)
      await comeBack(ui.page)
      await 많이_본_순_확인(ui, catalog, COUNTS)
      // The filters answer at once too, with those new numbers still held.
      const query = bySlug("toss").frontmatter.name
      await ui.form.fillFields({ "Search designs": query })
      await expect(row(ui.page, first)).toHaveCount(
        searchMatches(query).includes(first) ? 1 : 0,
        { timeout: 1_000 }
      )
      await 많이_본_순_확인(ui, searchMatches(query), COUNTS)
      release()
    })
  }

  for (const late of [false, true]) {
    test(`본 숫자가 없는데 로고에 마우스를 올렸다가 돌아오면, ${late ? "너무 늦은 숫자는 기다리지 않고 추가일 순으로 보인 뒤 그대로 둔다" : "오는 중인 숫자를 기다려 많이 본 순으로 보인다"}`, async ({
      ui,
      store,
    }) => {
      store.seed(VIEWS, COUNTS)
      await ui.navigation.open("/?sort=views")
      await openFirstEntry(ui.page)
      await ui.navigation.reload()
      const release = await holdCounts(ui.page)
      const asked = ui.page.waitForRequest(asksForCounts)
      await hoverLogo(ui.page)
      await asked
      await ui.page.goBack()
      if (late) {
        await 추가일_순_확인(ui, catalog)
        release()
        await 많이_본_순_고를_수_있음_확인(ui)
        await 추가일_순_확인(ui, catalog)
      } else {
        // Long enough for a list that does not wait to come up.
        await ui.page.waitForTimeout(300)
        release()
        await 많이_본_순_확인(ui, catalog, COUNTS)
      }
    })
  }
})

test.describe("휴대폰의 정렬 버튼과 강조", () => {
  test.use({ viewport: PHONE })

  test("버튼은 44px 이상이고, 누르는 순간 배경이 바뀌며, 고른 기준의 값이 진하다", async ({
    ui,
    store,
  }) => {
    store.seed(VIEWS, COUNTS)
    await ui.navigation.open("/")
    await 많이_본_순_고를_수_있음_확인(ui)

    const background = (button: ReturnType<typeof viewsButton>) =>
      button.evaluate((el) => getComputedStyle(el).backgroundColor)
    for (const button of [viewsButton(ui.page), addedButton(ui.page)]) {
      const box = defined(await button.boundingBox(), "the button's box")
      expect(box.height).toBeGreaterThanOrEqual(44)
      const resting = await background(button)
      await button.hover()
      await ui.page.mouse.down()
      expect(await background(button)).not.toBe(resting)
      const transition = await button.evaluate(
        (el) => getComputedStyle(el).transitionDuration
      )
      expect(transition, "the background does not fade in").toBe("0s")
      await ui.page.mouse.up()
    }

    const toss = bySlug("toss")
    const count = row(ui.page, toss)
      .getByText(/^조회 [\d,]+$/)
      .filter({ visible: true })
    const date = row(ui.page, toss)
      .getByText(/^\d\d\/\d\d\/\d\d$/)
      .filter({ visible: true })
    const weight = async (value: typeof count) =>
      Number(await value.evaluate((el) => getComputedStyle(el).fontWeight))
    await 추가일_순_확인(ui, catalog)
    expect(await weight(date)).toBeGreaterThan(await weight(count))
    await viewsButton(ui.page).click()
    await 많이_본_순_확인(ui, catalog, COUNTS)
    expect(await weight(count)).toBeGreaterThan(await weight(date))
  })
})
