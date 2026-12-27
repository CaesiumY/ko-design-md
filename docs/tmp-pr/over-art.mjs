// 저장소 루트에서: node over-art.mjs <slug>…
// 그림(가로세로 40px 이상의 aria-hidden svg) 위에 놓인 글자를 모두 찾아, 글자를 숨긴 화면의 픽셀과 글자색의 대비를 잰다.
import { createRequire } from "node:module"
import http from "node:http"
import fs from "node:fs"
import path from "node:path"
const req = createRequire(path.resolve("package.json"))
const { chromium } = req("playwright"), sharp = req("sharp")
const type = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".svg": "image/svg+xml" }
const srv = http.createServer((q, r) => {
  const f = path.join("public", new URL(q.url, "http://x").pathname)
  fs.existsSync(f) ? r.writeHead(200, { "content-type": type[path.extname(f)] ?? "" }).end(fs.readFileSync(f)) : r.writeHead(404).end()
}).listen(0)
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
const browser = await chromium.launch()
await Promise.all(process.argv.slice(2).map(async (slug) => {
  const worst = new Map()
  for (const width of [375, 768, 976, 1440]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await page.goto(`http://127.0.0.1:${srv.address().port}/preview/${slug}/preview.html`, { waitUntil: "networkidle" })
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme)
    await page.evaluate(() => document.fonts.ready)
    await page.setViewportSize({ width, height: await page.evaluate(() => document.documentElement.scrollHeight) })
    await page.waitForTimeout(400)
    const texts = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
      const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data] }
      const arts = [...document.querySelectorAll("svg[aria-hidden]")].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width >= 40 && r.height >= 40)
      const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      while (w.nextNode()) {
        const el = w.currentNode.parentElement
        if (!w.currentNode.data.trim() || el.closest("svg, style, script")) continue
        const range = document.createRange(); range.selectNodeContents(w.currentNode)
        let alpha = 1; for (let e = el; e; e = e.parentElement) alpha *= +getComputedStyle(e).opacity
        for (const r of range.getClientRects()) {
          const x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y)
          if (!hit || !(el.contains(hit) || hit.contains(el))) continue
          if (!arts.some(([, a]) => x > a.left && x < a.right && y > a.top && y < a.bottom)) continue
          const c = rgba(getComputedStyle(el).color)
          out.push({ key: `${el.className || el.tagName.toLowerCase()} "${w.currentNode.data.trim().slice(0, 16)}"`, x: r.x, y: r.y, w: r.width, h: r.height, c, a: (alpha * c[3]) / 255 })
        }
      }
      return out
    })
    await page.addStyleTag({ content: "*, *::before, *::after { -webkit-text-fill-color: transparent !important; text-shadow: none !important }" })
    const { data, info } = await sharp(await page.screenshot({ animations: "disabled" })).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    for (const t of texts) {
      const rs = []
      for (let y = Math.max(0, Math.floor(t.y)); y < Math.min(info.height, t.y + t.h); y++) for (let x = Math.max(0, Math.floor(t.x)); x < Math.min(info.width, t.x + t.w); x++) {
        const i = (y * info.width + x) * 3, bg = [data[i], data[i + 1], data[i + 2]]
        const a = lum(bg), b = lum(bg.map((v, k) => v * (1 - t.a) + t.c[k] * t.a))
        rs.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05))
      }
      rs.sort((p, q) => p - q)
      const p5 = rs[Math.floor(rs.length * 0.05)], old = worst.get(t.key)
      if (rs.length && (!old || p5 < old.p5)) worst.set(t.key, { p5, min: rs[0], mid: rs[rs.length >> 1], at: `${width} ${theme}` })
    }
    await page.close()
  }
  const rows = [...worst].sort((a, b) => a[1].p5 - b[1].p5)
  console.log([`${slug}: 그림 위 글자 ${rows.length}종`, ...rows.slice(0, 10).map(([k, v]) => `  ${k}  5% ${v.p5.toFixed(2)}  최저 ${v.min.toFixed(2)}  중앙 ${v.mid.toFixed(2)}  (${v.at})`)].join("\n"))
}))
await browser.close(); srv.close()
