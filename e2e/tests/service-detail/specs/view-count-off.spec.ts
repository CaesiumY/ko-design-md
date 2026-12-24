import { expect, test } from "../../../fixtures"
import { bySlug } from "../../../support/catalog"
import { 세는_요청_받기, 조회수만_숨음_확인 } from "../flows/view-count-flows"

// On the common server, which runs without the store's address and key.
test("조회수 저장소에 연결하지 않은 사이트의 상세 페이지는 조회수만 숨긴다", async ({
  ui,
}) => {
  const toss = bySlug("toss")
  const counted = await 세는_요청_받기(ui, toss)
  expect(counted.status()).toBe(200)
  await 조회수만_숨음_확인(ui, toss)
})
