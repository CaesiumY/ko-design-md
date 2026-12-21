import { expect } from "@playwright/test"
import { test } from "../../../fixtures"
import {
  말줄임_없음,
  칸_끝까지_폄,
  키보드로_초점,
  테마_바꾸기,
  토큰_색,
  표시_윤곽선,
  프리뷰_열기,
} from "../flows/preview-frame-flows"

test.describe("프리뷰 틀: 칸 여백 변수", () => {
  test("375 폭에서 KB국민은행 빠른조회의 계좌번호가 말줄임되지 않는다", async ({
    page,
  }) => {
    await 프리뷰_열기(page, "kbstar", 375)
    await 말줄임_없음(
      page
        .locator(".w-quick-screen .w-input")
        .filter({ hasText: "000000-00-000000" })
    )
  })

  for (const width of [375, 1440])
    test(`${width} 폭에서 LG전자 화면 재현이 칸 끝까지 펴진다`, async ({
      page,
    }) => {
      await 프리뷰_열기(page, "lg-electronics", width)
      const repros = await page.locator(".repro").all()
      expect(repros.length).toBeGreaterThan(0)
      for (const repro of repros) await 칸_끝까지_폄(repro)
    })
})

test.describe("프리뷰 틀: 숨긴 입력의 초점 윤곽선", () => {
  test("규정한 초점이 없으면 틀이 그린 모양에 틀의 글자색 윤곽선을 준다", async ({
    page,
  }) => {
    await 프리뷰_열기(page, "toss", 976)
    const input = page.locator(".ctrl-input").first()
    await 키보드로_초점(page, input)
    const ring = await 표시_윤곽선(input)
    expect(ring.outline).toBe("solid")
    expect(ring.width).toBe("2px")
    expect(ring.colour).toBe(ring.ink)
  })

  test("꺼진 동안 자기 색이 투명한 모양에도 틀의 글자색 윤곽선이 보인다", async ({
    page,
  }) => {
    // Codeit's checkbox mark is transparent while unticked and has no focus
    // rule of its own: a ring in currentColor would not show here. The mark
    // is drawn at half opacity while unticked, and the ring with it.
    await 프리뷰_열기(page, "codeit", 976)
    const input = page.locator('.opt-in[type="checkbox"]:not(:checked)').first()
    await 키보드로_초점(page, input)
    const ring = await 표시_윤곽선(input)
    expect(ring.markColour).toBe("rgba(0, 0, 0, 0)")
    expect(ring.outline).toBe("solid")
    expect(ring.colour).toBe(ring.ink)
    expect(ring.markOpacity).toBeGreaterThanOrEqual(0.5)
  })

  test("DESIGN.md 가 규정한 초점(원티드의 box-shadow 링)이 이기고 틀 윤곽선은 겹치지 않는다", async ({
    page,
  }) => {
    await 프리뷰_열기(page, "wanted", 976)
    const input = page.locator(".ctrl-pair:has(.checkbox) .ctrl-input").first()
    await 키보드로_초점(page, input)
    const ring = await 표시_윤곽선(input)
    expect(ring.outline).toBe("none")
    expect(ring.shadow).not.toBe("none")
  })

  // greeting's DESIGN.md (button-states): focus shows as an inner hairline, never an outer ring.
  // Exact box-shadow per shape fails when the line blends into the fill or the background.
  // The outline stays but transparent, so forced-colors mode (no box-shadow) still shows focus.
  // An unchecked radio is left out: its group already has a checked one, so Tab skips it.
  const 꺼진_모양 = [
    ["체크박스", ".ctl-in[type=checkbox]:not([role]):not(:checked)"],
    ["스위치", ".ctl-in[role=switch]:not(:checked)"],
  ] as const
  for (const theme of ["light", "dark"] as const) {
    test(`그리팅(${theme})의 꺼진 체크박스와 스위치는 초점에 바깥 링 없이 안쪽 brand 선만 그린다`, async ({
      page,
    }) => {
      await 프리뷰_열기(page, "greeting", 976)
      await 테마_바꾸기(page, theme)
      const brand = await 토큰_색(page, "--brand")
      for (const [, selector] of 꺼진_모양) {
        const input = page.locator(selector).first()
        await 키보드로_초점(page, input)
        const ring = await 표시_윤곽선(input)
        expect([ring.outline, ring.width, ring.colour]).toEqual([
          "solid",
          "2px",
          "rgba(0, 0, 0, 0)",
        ])
        expect(ring.shadow).toBe(`${brand} 0px 0px 0px 1px inset`)
      }
    })

    test(`그리팅(${theme})의 켜진 체크박스와 스위치는 brand 채움 안쪽에 on-color 선을, 켜진 라디오는 2px brand 선을 그린다`, async ({
      page,
    }) => {
      await 프리뷰_열기(page, "greeting", 976)
      await 테마_바꾸기(page, theme)
      const brand = await 토큰_색(page, "--brand")
      const on = await 토큰_색(page, "--on-color")
      const filled = `${brand} 0px 0px 0px 1px inset, ${on} 0px 0px 0px 2px inset`
      for (const [selector, shadow] of [
        [".ctl-in[type=checkbox]:not([role]):checked", filled],
        [".ctl-in[role=switch]:checked", filled],
        [".ctl-in[type=radio]:checked", `${brand} 0px 0px 0px 2px inset`],
      ] as const) {
        const input = page.locator(selector).first()
        await 키보드로_초점(page, input)
        const ring = await 표시_윤곽선(input)
        expect([ring.outline, ring.width, ring.colour]).toEqual([
          "solid",
          "2px",
          "rgba(0, 0, 0, 0)",
        ])
        expect(ring.shadow).toBe(shadow)
      }
    })
  }
})
