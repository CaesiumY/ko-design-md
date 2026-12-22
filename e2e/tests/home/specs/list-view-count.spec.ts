import { catalog } from "../../../support/catalog"
import { VIEWS, expect, test } from "../../../support/view-count-site"
import {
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
  })
}
