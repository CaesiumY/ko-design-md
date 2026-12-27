// node pair.mjs <base public dir> <out> : 바뀐 자리의 요소를 전과 후로 나란히 찍는다
import { createRequire } from "node:module"
import http from "node:http"; import fs from "node:fs"; import path from "node:path"
const req = createRequire(path.join(process.cwd(), "package.json"))
const { chromium } = req("playwright"); const sharp = req("sharp")
const [baseDir, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true })
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp" }
const serve = async (dir) => { const root = path.resolve(dir); const s = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end(); r.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); r.end(fs.readFileSync(f)) }).listen(0); await new Promise((k) => s.once("listening", k)); return s }
const A = await serve(baseDir), B = await serve("public")
// [슬러그, 선택자, 몇 번째]
const T = { codeit: [[".pg", 0]], remember: [[".cmty-card:has(.cmty-topic)", 0]], likelion: [[".datepicker-pop", 0]], teamsparta: [[".cal", 0]], nol: [[".counter", 0], [".m-banner", 0], [".signup-t >> xpath=..", 0], [".d-loc", 0], [".d-sec", 0], [".ccr:not(.d-coupon)", 0], [".row:has(> button.btn-banner)", 0]] }
const b = await chromium.launch(); const jobs = []
for (const [slug, targets] of Object.entries(T)) for (const theme of ["light", "dark"]) for (const width of [1440, 375]) jobs.push(async () => {
  const sides = []
  for (const s of [A, B]) {
    const p = await b.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 2 })
    await p.goto(`http://127.0.0.1:${s.address().port}/preview/${slug}/preview.html`, { waitUntil: "networkidle" })
    await p.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme)
    await p.waitForTimeout(400); await p.evaluate(() => document.fonts.ready)
    const shots = []
    for (const [sel, n] of targets) { const l = p.locator(sel).nth(n); if (await l.isVisible().catch(() => false)) shots.push(await l.screenshot()); else console.log(slug, theme, width, "안 보임", sel) }
    sides.push(shots); await p.close()
  }
  const g = 24, col = async (shots) => { const m = await Promise.all(shots.map((s) => sharp(s).metadata())); return { shots, m, w: Math.max(...m.map((x) => x.width)), h: m.reduce((a, x) => a + x.height + g, -g) } }
  const [x, y] = [await col(sides[0]), await col(sides[1])]
  const comp = []; for (const [c, left] of [[x, g], [y, x.w + 3 * g]]) { let top = g; c.shots.forEach((input, i) => { comp.push({ input, left, top }); top += c.m[i].height + g }) }
  await sharp({ create: { width: x.w + y.w + 4 * g, height: Math.max(x.h, y.h) + 2 * g, channels: 3, background: theme === "dark" ? "#3a3a3a" : "#d9d9d9" } }).composite(comp).png().toFile(`${out}/${slug}-${width}-${theme}.png`)
})
await Promise.all(Array.from({ length: 5 }, async () => { while (jobs.length) await jobs.shift()() }))
await b.close(); A.close(); B.close()
