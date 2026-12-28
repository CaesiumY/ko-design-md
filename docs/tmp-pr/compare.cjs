// usage: node compare.cjs --before <root> --after <root> --slug a,b --out <dir>
// Per slug and view: pairs div.pv-cell by index, keeps the changed ones, trims each to the changed band,
// and stacks "before | after" rows into <out>/<slug>-<pc|375>-<light|dark>.png.
const { createRequire } = require("node:module")
const http = require("node:http"), fs = require("node:fs"), path = require("node:path")
const req = createRequire(path.join(process.cwd(), "package.json"))
const { chromium } = req("playwright"); const sharp = req("sharp")
const a = {}; const v = process.argv.slice(2); for (let i = 0; i < v.length; i += 2) a[v[i].slice(2)] = v[i + 1]
const T = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png" }
const serve = (root) => new Promise((ok) => { const pub = path.normalize(path.join(root, "public")); const s = http.createServer((q, r) => { const f = path.join(pub, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(pub) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() } r.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r) }); s.listen(0, "127.0.0.1", () => ok(s)) })
const cells = async (b, port, slug, w, t) => {
  const p = await b.newPage({ viewport: { width: w, height: 900 } })
  await p.goto(`http://127.0.0.1:${port}/preview/${slug}/preview.html`, { waitUntil: "load" })
  await p.evaluate((x) => document.documentElement.setAttribute("data-theme", x), t)
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400)
  await p.evaluate(() => { for (const e of document.querySelectorAll(".pv-cell > .pv-stage")) { const y = e.getBoundingClientRect().y + scrollY, f = Math.ceil(y) - y; if (f > 0.001) e.style.marginTop = parseFloat(getComputedStyle(e).marginTop) + f + "px" } })
  const boxes = await p.$$eval(".pv-hero, .pv-cell > .pv-stage", (es) => es.map((e) => { const r = e.getBoundingClientRect(); return { left: Math.floor(r.x + scrollX), top: Math.floor(r.y + scrollY), width: Math.ceil(r.width), height: Math.ceil(r.height) } }))
  const png = await p.screenshot({ fullPage: true }); await p.close()
  const m = await sharp(png).metadata()
  return Promise.all(boxes.map((q) => sharp(png).extract({ left: Math.max(0, q.left), top: q.top, width: Math.min(q.width, m.width - Math.max(0, q.left)), height: Math.min(q.height, m.height - q.top) }).removeAlpha().raw().toBuffer({ resolveWithObject: true })))
}
const px = (d, i, e, j) => Math.abs(d[i] - e[j]) + Math.abs(d[i + 1] - e[j + 1]) + Math.abs(d[i + 2] - e[j + 2]) > 24
const content = (q) => { const W = q.info.width, H = q.info.height, d = q.data; let l = W, r = 0; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x++) if (px(d, (y * W + x) * 3, d, 0)) { if (x < l) l = x; if (x > r) r = x } return l > r ? [0, W] : [l, r + 1] }
const bands = (x, y) => { // [top, bottom, left, right] of what changed; the whole content when sizes differ
  const W = x.info.width, H = x.info.height
  if (W !== y.info.width || Math.abs(H - y.info.height) > 1) { const p = content(x), q = content(y); return [[0, Math.max(H, y.info.height), Math.max(0, Math.min(p[0], q[0]) - 24), Math.min(Math.max(W, y.info.width), Math.max(p[1], q[1]) + 24)]] }
  let best = null
  for (const dy of [0, -1, 1]) { const out = []; let total = 0
    for (let r = 2; r < Math.min(H, y.info.height) - 2; r++) { let n = 0, l = W, m = 0; for (let c = 0; c < W; c++) if (px(x.data, (r * W + c) * 3, y.data, ((r + dy) * W + c) * 3)) { n++; if (c < l) l = c; m = c }
      if (n > 1) { total += n; const s = Math.max(0, r - 40), e = Math.min(H, r + 40), o = out[out.length - 1]; if (o && s <= o[1] + 60) { o[1] = e; o[2] = Math.min(o[2], l); o[3] = Math.max(o[3], m); o[4] += n } else out.push([s, e, l, m, n]) } }
    if (!best || total < best.total) best = { total, out } }
  return best.out.filter((o) => o[4] > 60).map(([s, e, l, r]) => { l = Math.max(0, l - 60); r = Math.min(W, r + 60); const want = Math.min(W, 520); if (r - l < want) { l = Math.max(0, Math.min(l, W - want)); r = l + want } return [s, e, l, r] })
}
;(async () => {
  const [sb, sa] = await Promise.all([serve(a.before), serve(a.after)]); const b = await chromium.launch(); fs.mkdirSync(a.out, { recursive: true })
  const jobs = []; for (const slug of a.slug.split(",")) for (const w of [1440, 375]) for (const t of ["light", "dark"]) jobs.push([slug, w, t])
  let i = 0; await Promise.all([0, 1, 2].map(async () => { while (i < jobs.length) { const [slug, w, t] = jobs[i++]
    const [x, y] = await Promise.all([cells(b, sb.address().port, slug, w, t), cells(b, sa.address().port, slug, w, t)])
    if (x.length !== y.length) { console.log("CELL COUNT", slug, x.length, y.length); process.exitCode = 1 }
    const rows = []; for (let k = 0; k < Math.min(x.length, y.length); k++) if (!(a["skip-" + slug] || "").split(",").includes(String(k))) for (const [s, e, l, r] of bands(x[k], y[k])) rows.push({ k, s, e, l, r, p: [x[k], y[k]] })
    const gap = 16, cw = Math.max(1, ...rows.map((r) => r.r - r.l)); let top = gap; const comp = []
    for (const r of rows) { for (const n of [0, 1]) { const q = r.p[n], h = Math.min(r.e, q.info.height) - r.s; if (h > 0) comp.push({ input: await sharp(q.data, { raw: { width: q.info.width, height: q.info.height, channels: 3 } }).extract({ left: r.l, top: r.s, width: Math.min(r.r, q.info.width) - r.l, height: h }).png().toBuffer(), left: gap + n * (cw + gap), top }) } top += r.e - r.s + gap }
    const name = `${slug}-${w === 375 ? "375" : "pc"}-${t}`
    if (rows.length) await sharp({ create: { width: cw * 2 + gap * 3, height: top, channels: 3, background: "#8a8f98" } }).composite(comp).png({ compressionLevel: 9 }).toFile(path.join(a.out, name + ".png"))
    console.log(name, "cells", [...new Set(rows.map((r) => r.k))].join(","), `${cw * 2 + gap * 3}x${top}`) } }))
  await b.close(); sb.close(); sa.close()
})()
