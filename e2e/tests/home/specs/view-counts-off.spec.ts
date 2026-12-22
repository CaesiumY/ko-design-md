import { expect, test } from "../../../fixtures"
import { catalog } from "../../../support/catalog"
import {
  많이_본_순_고를_수_없음_확인,
  추가일_순_확인,
} from "../flows/list-sort-flows"
import { 모든_줄_숫자_없음_확인 } from "../flows/list-view-count-flows"

// On the common server, which runs without the store's address and key.
for (const { layout, width } of [
  { layout: "휴대폰", width: 375 },
  { layout: "데스크톱", width: 1280 },
]) {
  test.describe(`조회수 저장소에 연결하지 않은 사이트의 ${layout} 홈`, () => {
    test.use({ viewport: { width, height: 900 } })

    for (const path of ["/", "/?sort=views"]) {
      test(`${path} 는 추가일 순이고, 모든 줄이 – 이며, 많이 본 순을 고를 수 없다`, async ({
        ui,
      }) => {
        const errors: Array<string> = []
        ui.page.on("pageerror", (error) => errors.push(error.message))
        await ui.navigation.open(path)
        await 모든_줄_숫자_없음_확인(ui)
        await 추가일_순_확인(ui, catalog)
        await 많이_본_순_고를_수_없음_확인(
          ui,
          "조회수를 불러오지 못해 고를 수 없음"
        )
        expect(errors).toEqual([])
      })
    }
  })
}
