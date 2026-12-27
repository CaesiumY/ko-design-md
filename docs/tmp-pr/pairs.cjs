// node pairs.cjs <worktree root> <out> : before|after sheets, one per slug x width x theme
const { createRequire } = require("node:module"), http = require("node:http"), fs = require("node:fs"), path = require("node:path")
const req = createRequire(path.join(process.cwd(), "package.json")), { chromium } = req("playwright"), sharp = req("sharp")
const [root, out, only] = process.argv.slice(2), base = path.join(__dirname, "..", "base")
const Z = (z, i) => [`[data-pv-zone=${z}] .pv-cell`, i]
const C = {
  krds: [[".hero-search", 0], Z("screens", 0), Z("buttons", 2), Z("inputs", 1), Z("navigation", 1), Z("navigation", 2), Z("navigation", 3), Z("navigation", 4), Z("navigation", 6), [".footer", 0], [".modal-stage", 0]],
  korail: [Z("screens", 0), Z("navigation", 2), Z("navigation", 3)],
  "samsung-one-ui": [Z("buttons", 0), Z("feedback", 0)],
  "lg-electronics": [[".kr-site", 0], [".us-site", 0], [".states:has(.us-outline:disabled)", 0], [".states:has(.kr-search.is-off)", 0], [".states:has(.us-arrow:disabled)", 0], [".us-promo", 1], [".ei-footer", 0]],
  "gs-retail": [[".phone", 0], [".demo:has(.cat-grid)", 0], [".dots", 1]],
  "gs-shop": [[".bottom-nav", 0]],
  "seed-design": [Z("screens", 0), ["div.sd-tabs", 0], [".status-demo", 0], [".badge-row", 0], [".avatar-row", 0], [".manner-card", 0], [".button-demo", 0], [".feedback-demo", 0]],
  "line-design-system": [Z("buttons", 1), [".pdmenu", 0], [".drawer-stage", 0], [".bnav", 0], [".screen-mock", 0], Z("feedback", 0)],
  "vapor-ui": [[".mock-frame", 0], [".table-wrap", 0], Z("feedback", 0), Z("feedback", 1), Z("inputs", 0)],
  kyobobook: [[".hero-logo", 0], [".phone", 0], [".app-top", 1], Z("navigation", 0), [".kds-input.focused", 0]],
  laftel: [[".dk-top", 0], [".phone", 0], Z("selection", 0), Z("navigation", 0)],
  chzzk: [[".screen-home", 0], ["[data-pv-zone=content] .specs", 0], ["[data-pv-zone=content] .specs", 1]],
  ridi: [[".dk-head", 0], [".dh-head", 0], Z("navigation", 0)],
}
const T = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" }
const serve = (r) => new Promise((ok) => { const pub = path.join(r, "public"); const s = http.createServer((q, w) => { const f = path.join(pub, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { w.writeHead(404); return w.end() } w.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(w) }); s.listen(0, "127.0.0.1", () => ok(s)) })
;(async () => {
  fs.mkdirSync(out, { recursive: true }); const sb = await serve(base), sa = await serve(root), b = await chromium.launch(); let bad = 0
  const jobs = []; for (const s of only ? only.split(",") : Object.keys(C)) for (const w of [1440, 375]) for (const t of ["light", "dark"]) jobs.push([s, w, t])
  const shots = async (srv, s, w, t) => { const p = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: w === 375 ? 1.5 : 1 }); await p.goto(`http://127.0.0.1:${srv.address().port}/preview/${s}/preview.html`, { waitUntil: "load" }); await p.evaluate((x) => document.documentElement.setAttribute("data-theme", x), t); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500)
    const r = []; for (const [sel, i] of C[s]) { const l = p.locator(sel).nth(i); if (!(await l.count()) || !(await l.isVisible())) { r.push(null); continue } const x = await l.evaluate((e) => { const q = e.getBoundingClientRect(); return { x: Math.max(0, q.x + scrollX - 10), y: Math.max(0, q.y + scrollY - 18), width: Math.min(q.width + 20, innerWidth), height: Math.min(q.height + 36, 1500) } }); r.push(await p.screenshot({ fullPage: true, clip: x })) } await p.close(); return r }
  const one = async ([s, w, t]) => { const [x, y] = await Promise.all([shots(sb, s, w, t), shots(sa, s, w, t)]); const rows = []; let W = 0
    for (let i = 0; i < x.length; i++) { if (!x[i] || !y[i]) { console.log("MISSING", s, w, t, C[s][i], !!x[i], !!y[i]); if (!y[i] && !x[i]) { bad++; continue } }
      const m = await Promise.all([x[i], y[i]].map(async (k) => k ? { k, ...(({ width, height }) => ({ width, height }))(await sharp(k).metadata()) } : null)); rows.push(m); W = Math.max(W, ...m.map((q) => q ? q.width : 0)) }
    let top = 0; const comp = []; for (const m of rows) { if (m[0]) comp.push({ input: m[0].k, left: 0, top }); if (m[1]) comp.push({ input: m[1].k, left: W + 24, top }); top += Math.max(...m.map((q) => q ? q.height : 0)) + 16 }
    const f = path.join(out, `${s}-${w === 1440 ? "pc" : "375"}-${t}.png`); const buf = await sharp({ create: { width: W * 2 + 24, height: top, channels: 3, background: "#808080" } }).composite(comp).png({ palette: true, colours: 128 }).toBuffer(); fs.writeFileSync(f, buf)
    await sharp(buf).resize({ width: w === 1440 ? 600 : 340 }).extract({ left: 0, top: 0, width: w === 1440 ? 600 : 340, height: Math.min(700, Math.floor(top * (w === 1440 ? 600 : 340) / (W * 2 + 24))) }).png({ palette: true }).toFile(path.join(out, `t-${path.basename(f)}`)) }
  let i = 0; await Promise.all([0, 1, 2].map(async () => { while (i < jobs.length) { const j = jobs[i++]; try { await one(j) } catch (e) { bad++; console.log("ERR", j, e.message) } } }))
  await b.close(); sb.close(); sa.close(); console.log("done bad=" + bad)
})()
