import { chromium } from "@playwright/test"
import fs from "node:fs"
import path from "node:path"
const pub = path.resolve("public")
const types = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html", ".webp": "image/webp" }
export async function open(browser, { width = 1440, height = 900, dark = false, scale = 2, file } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
  await page.route("http://pv.test/**", (r) => {
    const p = path.join(pub, decodeURIComponent(new URL(r.request().url()).pathname))
    const f = file && p.endsWith("preview.html") ? file : p
    if (!fs.existsSync(f)) return r.fulfill({ status: 404 })
    r.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] ?? "application/octet-stream" })
  })
  await page.goto("http://pv.test/preview/toss/preview.html", { waitUntil: "networkidle" })
  if (dark) await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"))
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
  return page
}
export { chromium }
