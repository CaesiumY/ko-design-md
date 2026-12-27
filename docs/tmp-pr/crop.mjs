// node crop.mjs <outDir> [ref] : 바뀌는 자리만 2배로 찍는다. ref 를 주면 그 커밋의 프리뷰를 쓴다.
import { createRequire } from "node:module"
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"
const req = createRequire(path.join(process.cwd(), "package.json")); const { chromium } = req("playwright")
const [out, ref] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true })
const T = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp" }
const root = path.resolve("public")
const srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, "http://x").pathname); const f = path.join(root, u)
  if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end()
  r.writeHead(200, { "content-type": T[path.extname(f)] ?? "application/octet-stream" })
  r.end(ref && u.endsWith("preview.html") ? execFileSync("git", ["show", `${ref}:public${u}`], { maxBuffer: 1e8 }) : fs.readFileSync(f)) }).listen(0)
await new Promise((ok) => srv.once("listening", ok))
const base = `http://127.0.0.1:${srv.address().port}`
const spots = JSON.parse(fs.readFileSync(new URL("./spots.json", import.meta.url)))
const b = await chromium.launch()
await Promise.all(Object.entries(spots).map(async ([slug, sels]) => {
  for (const [width, theme] of [[1440, "light"], [1440, "dark"], [375, "light"], [375, "dark"]]) {
    const p = await b.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 2 })
    await p.goto(`${base}/preview/${slug}/preview.html`, { waitUntil: "networkidle" })
    await p.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme)
    await p.waitForTimeout(400); await p.evaluate(() => document.fonts.ready)
    for (const [name, sel] of sels) await p.locator(sel).first().screenshot({ path: `${out}/${slug}-${name}-${width}-${theme}.png` })
    await p.close()
  }
}))
await b.close(); srv.close()
