import { defined } from "../../../../src/lib/defined"
import { bySlug, catalog, servicePath } from "../../../support/catalog"
import { VIEWS, expect, test } from "../../../support/view-count-site"
import {
  row,
  withCommas,
  모든_줄_기다림_확인,
  모든_줄_숫자_없음_확인,
  목록_자리,
  숫자_움직임,
  숫자를_붙잡고_홈으로,
  줄마다_조회수_확인,
  토큰_수_없음_확인,
} from "../flows/list-view-count-flows"

// Numbers of every length a row may show, from one digit to six. The last entry
// is left out: the store has no field for an entry nobody has opened.
const COUNTS = Object.fromEntries(
  catalog
    .slice(0, -1)
    .map((doc, i) => [
      doc.frontmatter.slug,
      Number("123456".slice(0, 1 + (i % 6))) + i,
    ])
)

const LAYOUTS = [
  { layout: "휴대폰", width: 375 },
  { layout: "데스크톱", width: 1280 },
]

for (const { layout, width } of LAYOUTS) {
  test.describe(`${layout} 홈 목록의 조회수`, () => {
    test.use({ viewport: { width, height: 900 } })

    test(
      "줄마다 누적 조회수가 쉼표와 함께 보이고, 저장소에 없는 항목은 0 이며, LLM 토큰 수는 없다",
      { tag: ["@smoke"] },
      async ({ ui, store }) => {
        const errors: Array<string> = []
        ui.page.on("pageerror", (error) => errors.push(error.message))
        store.seed(VIEWS, COUNTS)
        await ui.navigation.open("/")
        await 줄마다_조회수_확인(ui, COUNTS)
        await 토큰_수_없음_확인(ui)
        expect(errors, "no hydration or runtime error").toEqual([])
      }
    )

    test("저장소가 실패하면 목록은 뜨고 모든 줄이 – 다", async ({
      ui,
      store,
    }) => {
      store.seed(VIEWS, COUNTS)
      store.behave("error")
      await ui.navigation.open("/")
      await 모든_줄_숫자_없음_확인(ui)
    })

    test("사이트 안에서 홈으로 옮겨도 목록은 숫자를 기다리지 않고, 숫자가 와도 아무것도 밀리지 않는다", async ({
      ui,
      store,
    }) => {
      store.seed(VIEWS, COUNTS)
      await ui.navigation.open("/about")
      const release = await 숫자를_붙잡고_홈으로(ui)
      await 모든_줄_기다림_확인(ui)
      const waiting = await 목록_자리(ui)
      release()
      await 줄마다_조회수_확인(ui, COUNTS)
      expect(await 목록_자리(ui)).toEqual(waiting)
    })

    test("숫자를 받지 못해도 줄과 칸의 자리는 기다릴 때와 같다", async ({
      ui,
      store,
    }) => {
      store.behave("error")
      await ui.navigation.open("/about")
      const release = await 숫자를_붙잡고_홈으로(ui)
      await 모든_줄_기다림_확인(ui)
      const waiting = await 목록_자리(ui)
      release()
      await 모든_줄_숫자_없음_확인(ui)
      expect(await 목록_자리(ui)).toEqual(waiting)
    })
  })
}

test.describe("홈 목록의 조회수가 오는 때", () => {
  const TOSS = bySlug("toss")
  const tossCount = withCommas(defined(COUNTS.toss, "the count of toss"))

  test("홈의 응답은 목록을 먼저 보내고, 같은 응답에 숫자를 이어 보낸다", async ({
    baseURL,
    store,
  }) => {
    store.seed(VIEWS, COUNTS)
    store.behave("hang")
    const response = await fetch(defined(baseURL, "the site's address"), {
      // A crawler gets the finished page in one piece.
      headers: { accept: "text/html", "user-agent": "Mozilla/5.0 Chrome/140" },
    })
    // A cached page would freeze the numbers in it.
    expect(response.headers.get("cache-control")).toBeNull()

    const hasNumber = (html: string) => html.includes(`조회수 ${tossCount}<`)
    const hasEveryRow = (html: string) =>
      catalog.every((doc) => html.includes(`href="${servicePath(doc)}"`))
    let html = ""
    let answered = false
    for await (const chunk of defined(response.body, "the response's body")) {
      html += Buffer.from(chunk).toString("utf8")
      if (!answered && hasEveryRow(html)) {
        expect(hasNumber(html), "the list came without numbers").toBe(false)
        answered = true
        store.behave("answer")
      }
    }
    expect(answered, "the whole list came before the store answered").toBe(true)
    expect(hasNumber(html), "the numbers followed").toBe(true)
  })

  test("저장소가 답하지 않으면 목록은 바로 뜨고 숫자는 – 가 된다", async ({
    ui,
    store,
  }) => {
    store.behave("hang")
    await ui.page.goto("/", { waitUntil: "commit" })
    await expect(row(ui.page, TOSS)).toBeVisible()
    await 모든_줄_숫자_없음_확인(ui)
  })

  test("홈을 다시 열거나 다른 페이지에서 돌아와도 서버가 기억한 숫자를 보인다", async ({
    ui,
    store,
  }) => {
    store.seed(VIEWS, COUNTS)
    await ui.navigation.open("/")
    await 줄마다_조회수_확인(ui, COUNTS)

    // Were the store asked again, every row would become 0.
    store.seed(VIEWS, {})
    await ui.navigation.reload()
    await 줄마다_조회수_확인(ui, COUNTS)

    await ui.navigation.open("/about")
    const release = await 숫자를_붙잡고_홈으로(ui)
    const answer = ui.page.waitForResponse("**/_serverFn/**")
    release()
    expect((await answer).headers()["cache-control"]).toBe("no-store")
    await 줄마다_조회수_확인(ui, COUNTS)
  })

  test("항목을 열었다가 돌아오면 새 숫자를 기다리는 동안에도 본 숫자가 남아 있다", async ({
    ui,
    store,
  }) => {
    store.seed(VIEWS, COUNTS)
    await ui.navigation.open("/")
    await 줄마다_조회수_확인(ui, COUNTS)
    await row(ui.page, TOSS).click()
    await expect(ui.page.getByRole("tab", { name: "DESIGN.md" })).toBeVisible()

    const asked = ui.page.waitForRequest(
      (request) =>
        request.method() === "GET" && request.url().includes("/_serverFn/")
    )
    const release = await 숫자를_붙잡고_홈으로(ui)
    await asked
    await 줄마다_조회수_확인(ui, COUNTS)
    release()
    await 줄마다_조회수_확인(ui, COUNTS)
  })

  test("회색 막대는 움직이지 않고, 숫자는 0.15초 동안 나타나며, 움직임을 줄이면 바로 나타난다", async ({
    ui,
    store,
  }) => {
    store.seed(VIEWS, COUNTS)
    for (const { reducedMotion, expected } of [
      { reducedMotion: "no-preference", expected: ["0.15s"] },
      { reducedMotion: "reduce", expected: [] },
    ] as const) {
      await ui.page.emulateMedia({ reducedMotion })
      await ui.navigation.open("/about")
      const release = await 숫자를_붙잡고_홈으로(ui)
      await 모든_줄_기다림_확인(ui)
      expect(await 숫자_움직임(ui, TOSS)).toEqual([])
      release()
      await 줄마다_조회수_확인(ui, COUNTS)
      expect(await 숫자_움직임(ui, TOSS)).toEqual(expected)
      await ui.page.unrouteAll()
    }
  })
})
