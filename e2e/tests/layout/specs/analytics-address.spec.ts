import { expect, test } from "../../../fixtures"

// Stands in for the script Vercel serves. Like it, this takes `beforeSend` from
// the queue the page filled and sends the page's address through it.
const SCRIPT = `
  const queued = (window.vaq ?? []).find(([name]) => name === "beforeSend")
  const event = { type: "pageview", url: location.href }
  const sent = queued ? queued[1](event) : event
  fetch("/_vercel/insights/view", { method: "POST", body: sent.url })
`

test("방문 통계로 가는 주소에는 홈의 카테고리, 검색어, 정렬이 없고 나머지는 그대로다", async ({
  ui,
  baseURL,
}) => {
  await ui.page.route("**/_vercel/insights/script.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: SCRIPT })
  )
  const sending = ui.page.waitForRequest("**/_vercel/insights/view")
  await ui.navigation.open(
    "/?cat=finance&utm_source=letter&q=toss&sort=views#top"
  )
  expect((await sending).postData()).toBe(`${baseURL}/?utm_source=letter#top`)
  await ui.navigation.expectSearchParam("q", "toss")
})
