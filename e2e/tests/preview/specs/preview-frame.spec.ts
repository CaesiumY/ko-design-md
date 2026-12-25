import { expect } from "@playwright/test"
import { test } from "../../../fixtures"
import {
  강제_색상_모드,
  그린_모양,
  글자색,
  말줄임_없음,
  모양_윤곽선,
  모양_화면,
  칸_끝까지_폄,
  켬_상태로_두기,
  키보드로_초점,
  테마_바꾸기,
  토큰_색,
  표시_윤곽선,
  표시를_단_입력,
  프리뷰_열기,
} from "../flows/preview-frame-flows"
import type { Locator, Page } from "@playwright/test"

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
        expect(ring.outline).toBe("none")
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
        expect(ring.outline).toBe("none")
        expect(ring.shadow).toBe(shadow)
      }
    })
  }
})

// Forced colours erase box-shadow, and with it the focus the first three draw.
// toss is drawn by the frame alone: its ring must show around a filled shape too.
// `drawn`: the input is hidden and the shape after it shows the focus.
test.describe("프리뷰 틀: 강제 색상 모드의 초점 윤곽선", () => {
  const 대상 = [
    {
      slug: "greeting",
      drawn: true,
      place: "inside",
      controls: {
        체크박스: ".ctl-in[type=checkbox]:not([role])",
        라디오: ".ctl-in[type=radio]",
        스위치: ".ctl-in[role=switch]",
      },
    },
    {
      slug: "wanted",
      drawn: true,
      place: "outside",
      controls: {
        체크박스: ".ctrl-pair:has(.checkbox) .ctrl-input",
        라디오: ".ctrl-pair:has(.radio) .ctrl-input",
      },
    },
    {
      slug: "teamsparta",
      drawn: false,
      place: "outside",
      controls: {
        체크박스: ".check:not(.switch) input",
        라디오: ".radio input",
        스위치: ".switch input",
      },
    },
    {
      slug: "toss",
      drawn: true,
      place: "outside",
      controls: {
        체크박스: ".ctrl-input:has(+ .tds-check)",
        스위치: ".ctrl-input:has(+ .tds-switch)",
      },
    },
  ] as const

  for (const { slug, drawn, place, controls } of 대상)
    for (const theme of ["light", "dark"] as const)
      test(`${slug}(${theme})의 초점 윤곽선이 켜짐과 꺼짐 모두에서 모양 ${place === "inside" ? "안쪽" : "바깥"}에 보인다`, async ({
        page,
      }) => {
        await 강제_색상_모드(page, theme)
        await 프리뷰_열기(page, slug, 976)
        await 테마_바꾸기(page, theme)
        for (const [name, selector] of Object.entries(controls))
          for (const on of [true, false]) {
            const input = page.locator(selector).first()
            await 켬_상태로_두기(input, on)
            await 키보드로_초점(page, input)
            const ring = await 모양_윤곽선(drawn ? 그린_모양(input) : input)
            const what = `${name}, ${on ? "켜짐" : "꺼짐"}`
            expect(ring.shadow, what).toBe("none")
            expect(ring.style, what).toBe("solid")
            expect(ring.width, what).toBeGreaterThanOrEqual(2)
            expect(ring.place, what).toBe(place)
            expect(ring.colour, what).not.toBe(ring.backdrop)
          }
      })

  for (const theme of ["light", "dark"] as const)
    test(`평소 화면에서 팀스파르타(${theme})의 초점은 3px 바깥 링 그대로고 윤곽선이 없다`, async ({
      page,
    }) => {
      await 프리뷰_열기(page, "teamsparta", 976)
      await 테마_바꾸기(page, theme)
      const colour = await 토큰_색(page, "--sp-focus-ring")
      for (const selector of [
        ".check:not(.switch) input",
        ".radio input",
        ".switch input",
      ]) {
        const input = page.locator(selector).first()
        await 키보드로_초점(page, input)
        const ring = await 모양_윤곽선(input)
        expect(ring.style, selector).toBe("none")
        expect(ring.shadow, selector).toBe(`${colour} 0px 0px 0px 3px`)
      }
    })
})

// The entries whose controls had no shape, or no difference between on and off,
// under forced colours.
test.describe("프리뷰 틀: 강제 색상 모드의 모양과 켜짐", () => {
  const 틀이_그리는_항목 = [
    "11st",
    "bezier",
    "gmarket",
    "greeting",
    "krds",
    "likelion",
    "line-design-system",
    "nol",
    "samsung-one-ui",
    "toss",
    "vapor-ui",
    "wanted",
    "zigbang",
  ]

  async function 켜짐과_꺼짐이_보임(
    page: Page,
    input: Locator,
    shape: Locator,
    what: string
  ) {
    await 켬_상태로_두기(input, false)
    const off = await 모양_화면(page, shape)
    await 켬_상태로_두기(input, true)
    const on = await 모양_화면(page, shape)
    expect(Object.keys(off.shares).length, `${what}, 꺼짐`).toBeGreaterThan(1)
    // A fifth: more than a thicker line or a tick takes, less than a fill does.
    const filled = Object.entries(on.shares)
      .filter(([colour]) => !(colour in off.shares))
      .reduce((sum, [, share]) => sum + share, 0)
    expect(filled, `${what}, 켜짐의 채움`).toBeGreaterThan(0.2)
    return { off, on }
  }

  /** Reads the control as it was left: on. */
  async function 초점이_보임(
    page: Page,
    input: Locator,
    shape: Locator,
    what: string
  ) {
    await 키보드로_초점(page, input)
    const ring = await 모양_윤곽선(shape)
    expect(ring.style, `${what}, 초점`).toBe("solid")
    expect(ring.width, `${what}, 초점`).toBeGreaterThanOrEqual(2)
    expect(ring.colour, `${what}, 초점`).not.toBe(ring.backdrop)
  }

  for (const theme of ["light", "dark"] as const) {
    for (const slug of 틀이_그리는_항목)
      test(`${slug}(${theme})의 숨긴 입력마다 모양이 보이고 켜짐과 꺼짐이 구별된다`, async ({
        page,
      }) => {
        await 강제_색상_모드(page, theme)
        await 프리뷰_열기(page, slug, 976)
        await 테마_바꾸기(page, theme)
        const inputs = await 표시를_단_입력(page).all()
        expect(inputs.length).toBeGreaterThan(0)
        for (const [i, input] of inputs.entries()) {
          const what = `${i + 1}번째 입력`
          const { off, on } = await 켜짐과_꺼짐이_보임(
            page,
            input,
            그린_모양(input),
            what
          )
          if (await input.isEnabled())
            await 초점이_보임(page, input, 그린_모양(input), what)
          if (!off.wide) continue
          // Off: the knob on the left, the bare track on the right. On: the
          // other way round, and the track in a colour off does not have.
          expect(off.left, `${what}, 꺼진 손잡이`).not.toBe(off.right)
          expect(on.left in off.shares, `${what}, 켜진 채움`).toBe(false)
          expect(on.right, `${what}, 켜진 손잡이`).not.toBe(on.left)
        }
      })

    // The frame does not reach these: a styled real input, a whole card or
    // tile, a dot reached by `for`.
    for (const { slug, input, shape, ring } of [
      { slug: "teamsparta", input: ".check:not(.switch) input", shape: null },
      { slug: "teamsparta", input: ".radio input", shape: null },
      { slug: "teamsparta", input: ".switch input", shape: null },
      { slug: "socar", input: ".selbox-input", shape: ".selbox" },
      { slug: "zigbang", input: ".tile input", shape: ".tile:has(input)" },
      {
        slug: "banksalad",
        input: "#hv1",
        shape: '.hv-dot[for="hv1"] .hv-pip',
        ring: '.hv-dot[for="hv1"]',
      },
    ])
      test(`${slug}(${theme})의 ${shape ?? input} 도 모양이 보이고 켜짐과 꺼짐이 구별된다`, async ({
        page,
      }) => {
        await 강제_색상_모드(page, theme)
        await 프리뷰_열기(page, slug, 976)
        await 테마_바꾸기(page, theme)
        const controls = page.locator(input)
        const shapes = shape === null ? controls : page.locator(shape)
        expect(await controls.count()).toBe(await shapes.count())
        for (const [i, drawn] of (await shapes.all()).entries()) {
          const what = `${i + 1}번째 ${input}`
          await 켜짐과_꺼짐이_보임(page, controls.nth(i), drawn, what)
          // The dot's ring is drawn on the label around it.
          await 초점이_보임(
            page,
            controls.nth(i),
            ring === undefined ? drawn : page.locator(ring),
            what
          )
          // What is written on a filled card must all be in the colour that
          // goes with the fill, not the brand's.
          expect(
            (await 글자색(drawn)).length,
            `${what}, 켜진 글자`
          ).toBeLessThanOrEqual(1)
        }
      })
  }
})
