import { test } from "../../../fixtures"
import {
  가로_스크롤_없음_확인,
  본문_여백_확인,
  서비스_이름_안_잘림_확인,
  홈_여백_확인,
} from "../flows/page-gutter-flows"

// 375px is a common phone; 639px and 640px sit on either side of the sm
// breakpoint where the gutter steps from 20px to 32px.
for (const width of [375, 639, 640]) {
  test.describe(`${width}px 폭의 페이지 여백`, () => {
    test.use({ viewport: { width, height: 900 } })

    test(
      "홈의 머리글, 히어로, 검색창, 칩, 목록 줄이 같은 여백에서 시작하고 가로로 넘치지 않는다",
      { tag: ["@smoke"] },
      async ({ ui }) => {
        await ui.navigation.open("/")
        await 홈_여백_확인(ui, width)
        await 가로_스크롤_없음_확인(ui)
      }
    )
  })
}

// 375px is the width the rule holds names to; wider phone rows (below lg) give
// the name more room. Narrower phones and the desktop row are not checked.
test.describe("375px 폭의 목록 이름", () => {
  test.use({ viewport: { width: 375, height: 900 } })

  test("목록의 서비스 이름이 하나도 잘리지 않는다", async ({ ui }) => {
    await 서비스_이름_안_잘림_확인(ui)
  })
})

test.describe("375px 폭의 읽기 페이지 여백", () => {
  test.use({ viewport: { width: 375, height: 900 } })

  const pages = [
    { path: "/privacy", title: "개인정보 처리방침" },
    { path: "/e2e-없는-주소", title: "Page not found." },
  ]
  for (const { path, title } of pages) {
    test(`${path} 의 본문이 머리글과 같은 여백에서 시작한다`, async ({
      ui,
    }) => {
      await ui.navigation.open(path)
      await 본문_여백_확인(ui, title)
      await 가로_스크롤_없음_확인(ui)
    })
  }
})
