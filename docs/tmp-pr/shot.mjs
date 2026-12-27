import { chromium, open } from "./lib.mjs"
const tag = process.argv[2], file = process.argv[3]
const b = await chromium.launch()
const jobs = [false, true].flatMap((dark) => [375, 768, 976, 1440].map((width) => ({ dark, width })))
await Promise.all(jobs.map(async ({ dark, width }) => {
  const page = await open(b, { dark, width, height: 900, scale: width === 375 ? 1.5 : 1, file })
  const m = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, phone: document.querySelector(".phone").offsetWidth, key: document.querySelector(".key").offsetHeight }))
  await page.locator('[data-pv-zone="screens"]').screenshot({ path: `.claude/cache/toss-phones/${tag}-${dark ? "dark" : "light"}-${width}.png` })
  console.log(tag, dark ? "dark" : "light", width, JSON.stringify(m))
}))
await b.close()
