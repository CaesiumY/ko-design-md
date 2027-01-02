// 임시: Chromium 판을 올리며 그림자 흐림이 닿는 거리를 잰다. 재고 나서 지운다.
import { expect, test } from "@playwright/test"

test("임시: 그림자 흐림이 닿는 거리", async ({ page, browser }) => {
  await page.setViewportSize({ width: 800, height: 800 })
  const rows: Array<string> = []
  for (const blur of [8, 20, 24, 40, 80]) {
    for (const inset of [false, true]) {
      await page.setContent(
        `<body style="margin:0;background:#fff"><div style="position:absolute;left:250px;top:250px;width:300px;height:300px;box-shadow:${inset ? "inset " : ""}0 0 ${blur}px 0 #000"></div>`
      )
      const shot = (await page.screenshot()).toString("base64")
      const reach = await page.evaluate(
        async ({ data, inside }) => {
          const image = new Image()
          image.src = `data:image/png;base64,${data}`
          await image.decode()
          const canvas = document.createElement("canvas")
          canvas.width = 800
          canvas.height = 800
          const ctx = canvas.getContext("2d")!
          ctx.drawImage(image, 0, 0)
          const row = ctx.getImageData(0, 400, 800, 1).data
          let far = 0
          for (let x = 0; x < 400; x++) {
            if (row[x * 4] === 255) continue
            far = Math.max(far, inside ? x - 250 + 1 : 250 - x)
          }
          return far
        },
        { data: shot, inside: inset }
      )
      rows.push(
        `blur ${blur} ${inset ? "inset" : "outer"}: ${reach}px, limit ${blur * 1.5}px`
      )
      expect.soft(reach).toBeLessThanOrEqual(blur * 1.5)
      expect.soft(reach).toBeGreaterThan(blur * 0.5)
    }
  }
  console.log(`PROBE Chromium ${browser.version()}\n${rows.join("\n")}`)
})
