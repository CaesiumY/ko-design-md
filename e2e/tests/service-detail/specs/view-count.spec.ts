import { bySlug, catalog, servicePath } from "../../../support/catalog"
import { defined } from "../../../../src/lib/defined"
import { expect, test } from "../../../support/view-count-site"
import { DETAIL_TABS, 탭_상태_확인, 탭_전환 } from "../flows/detail-tabs-flows"
import {
  VIEWS,
  세는_요청_받기,
  조회수_확인,
  조회수만_숨음_확인,
  홈에서_링크에_올리기,
  홈에서_항목_열기,
} from "../flows/view-count-flows"

const TOSS = bySlug("toss")
const OTHER = defined(
  catalog.find((doc) => doc !== TOSS),
  "an entry other than toss"
)
const slugOf = (doc: typeof TOSS) => doc.frontmatter.slug

test.describe("상세 페이지 조회수", () => {
  test(
    "페이지를 열면 1 늘고, 늘어난 숫자가 쉼표와 함께 보인다",
    { tag: ["@smoke"] },
    async ({ ui, store }) => {
      store.seed(VIEWS, { toss: 12_021 })
      await ui.navigation.open(servicePath(TOSS))
      await 조회수_확인(ui, "12,022")
      expect(store.counts(VIEWS)).toEqual({ toss: 12_022 })

      await ui.navigation.reload()
      await 조회수_확인(ui, "12,023")
      expect(store.counts(VIEWS)).toEqual({ toss: 12_023 })
    }
  )

  test("홈에서 링크에 마우스만 올리면 늘지 않고, 눌러 열면 1 는다", async ({
    ui,
    store,
  }) => {
    await ui.navigation.open("/")
    await 홈에서_링크에_올리기(ui, TOSS)
    await 홈에서_링크에_올리기(ui, OTHER)
    await 홈에서_항목_열기(ui, TOSS)
    await 조회수_확인(ui, "1")
    expect(store.counts(VIEWS)).toEqual({ toss: 1 })
  })

  test("탭을 바꿔도 늘지 않고, 다른 항목으로 옮기거나 다시 열면 그 항목이 1 는다", async ({
    ui,
    store,
  }) => {
    await ui.navigation.open(servicePath(TOSS))
    await 조회수_확인(ui, "1")
    const [preview, tokens, markdown] = DETAIL_TABS
    for (const tab of [tokens, markdown, preview]) await 탭_전환(ui, tab)
    await 조회수_확인(ui, "1")

    await ui.page.getByRole("banner").getByRole("link").first().click()
    await 홈에서_항목_열기(ui, OTHER)
    await 조회수_확인(ui, "1")
    expect(store.counts(VIEWS)).toEqual({ toss: 1, [slugOf(OTHER)]: 1 })

    // From one detail page straight to another, without the home in between.
    await ui.navigation.open(servicePath(TOSS))
    await ui.page.evaluate((path) => {
      history.pushState(null, "", path)
    }, servicePath(OTHER))
    await 탭_상태_확인(ui, preview)
    await 조회수_확인(ui, "2")
    await expect
      .poll(() => store.counts(VIEWS))
      .toEqual({ toss: 2, [slugOf(OTHER)]: 2 })
  })

  test("카탈로그에 없는 슬러그로 온 요청은 저장소에 쓰지 않는다", async ({
    ui,
    store,
  }) => {
    const counted = await 세는_요청_받기(ui, TOSS)
    expect(counted.headers()["cache-control"]).toContain("no-store")
    const sent = counted.request()
    const body = defined(sent.postData(), "the counting request's body")
    expect(body).toContain('"toss"')

    const resend = (text: string) =>
      ui.page.evaluate(
        async ({ url, headers, data }) =>
          (await fetch(url, { method: "POST", headers, body: data })).status,
        { url: sent.url(), headers: sent.headers(), data: text }
      )
    // The same request does count, so the ones below are refused for the slug.
    expect(await resend(body)).toBe(200)
    expect(store.counts(VIEWS)).toEqual({ toss: 2 })
    for (const slug of [
      "not-a-brand",
      "TOSS",
      "",
      "__proto__",
      "constructor",
    ]) {
      await resend(body.replace('"toss"', JSON.stringify(slug)))
    }
    await resend("{}")
    expect(store.counts(VIEWS)).toEqual({ toss: 2 })
  })

  test("다른 사이트에서 온 세는 요청은 받지 않는다", async ({ ui, store }) => {
    const counted = await 세는_요청_받기(ui, TOSS)
    const sent = counted.request()
    const response = await fetch(sent.url(), {
      method: "POST",
      headers: { ...sent.headers(), "sec-fetch-site": "cross-site" },
      body: sent.postData(),
    })
    expect(response.status).toBe(403)
    expect(store.counts(VIEWS)).toEqual({ toss: 1 })
  })

  test("저장소가 실패하면 조회수만 숨는다", async ({ ui, store }) => {
    store.behave("error")
    await 세는_요청_받기(ui, TOSS)
    await 조회수만_숨음_확인(ui, TOSS)
  })

  test("저장소가 답하지 않으면 약 1초 뒤 조회수만 숨는다", async ({
    ui,
    store,
  }) => {
    store.behave("hang")
    const counted = await 세는_요청_받기(ui, TOSS)
    // The request alone, not the page load; the slack is for a busy machine.
    expect(counted.request().timing().responseStart).toBeLessThan(2_500)
    await 조회수만_숨음_확인(ui, TOSS)
  })

  test("응답이 끊겨 썼는지 알 수 없어도 두 번 더하지 않는다", async ({
    ui,
    store,
  }) => {
    store.behave("drop", 1)
    await 세는_요청_받기(ui, TOSS)
    await 조회수만_숨음_확인(ui, TOSS)
    expect(store.counts(VIEWS)).toEqual({ toss: 1 })
  })

  for (const width of [375, 1280]) {
    test(`${width}px 폭에서 숫자가 나타나도 주변이 밀리지 않는다`, async ({
      ui,
      store,
    }) => {
      await ui.page.setViewportSize({ width, height: 900 })
      const { page } = ui
      const neighbours = async () => ({
        added: await page.getByText(/^ADDED ·/).boundingBox(),
        updated: await page.getByText(/^UPDATED ·/).boundingBox(),
        title: await page.getByRole("heading", { level: 1 }).boundingBox(),
      })
      store.seed(VIEWS, { toss: 12_021 })
      // Hold the page's request rather than the store, which has a time limit.
      let release = () => {}
      const held = new Promise<void>((resolve) => (release = resolve))
      await page.route("**/_serverFn/**", async (route) => {
        await held
        await route.continue()
      })
      await ui.navigation.open(servicePath(TOSS))
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      await expect(page.getByText(/^VIEWS/)).toBeVisible()
      const waiting = await neighbours()
      release()
      await 조회수_확인(ui, "12,022")
      expect(await neighbours()).toEqual(waiting)
    })
  }
})
