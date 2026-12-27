// usage: node shoot.cjs --root <dir containing public/> --slug a[,b] --out <dir> [--widths 375,1440] [--themes light,dark]
//        [--sel "<css>"] [--index N] [--pad 16] [--eval "<js expression>"] [--no-shot]
// Full-page PNG (or the --sel element crop) per slug/width/theme, plus a check line for each view.
// Run it from a worktree that has node_modules (playwright is resolved from cwd).
const { createRequire } = require("node:module")
const http = require("node:http"), fs = require("node:fs"), path = require("node:path")
const { chromium } = createRequire(path.join(process.cwd(), "package.json"))("playwright")
const a = {}; const v = process.argv.slice(2)
for (let i = 0; i < v.length; i++) if (v[i].startsWith("--")) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith("--") ? v[++i] : true
const pub = path.join(a.root, "public")
const T = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".ico": "image/x-icon" }
const srv = http.createServer((q, r) => {
  const f = path.join(pub, decodeURIComponent(q.url.split("?")[0]))
  if (!f.startsWith(path.normalize(pub)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() }
  r.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r)
})
srv.listen(0, "127.0.0.1", async () => {
  const base = `http://127.0.0.1:${srv.address().port}`
  const b = await chromium.launch(); let bad = 0
  try {
    if (a.out) fs.mkdirSync(a.out, { recursive: true })
    const jobs = []
    for (const slug of a.slug.split(",")) for (const w of (a.widths || "375,1440").split(",").map(Number)) for (const t of (a.themes || "light,dark").split(",")) jobs.push({ slug, w, t })
    const one = async ({ slug, w, t }) => {
      const p = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: a.sel ? 2 : 1 })
      const missing = []; p.on("response", (r) => { if (r.status() >= 400) missing.push(r.url().replace(base, "")) })
      const errs = []; p.on("pageerror", (e) => errs.push(e.message))
      // Same switch the site uses: the file is light; iframe.js reacts to data-theme on <html>.
      await p.goto(`${base}/preview/${slug}/preview.html`, { waitUntil: "load" })
      await p.evaluate((x) => { document.documentElement.setAttribute("data-theme", x) }, t)
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500)
      const c = await p.evaluate(() => {
        const d = document, ids = {}; d.querySelectorAll("[id]").forEach((e) => (ids[e.id] = (ids[e.id] || 0) + 1))
        return { theme: d.documentElement.dataset.theme, scrollW: d.documentElement.scrollWidth, h: d.documentElement.scrollHeight,
          dupIds: Object.keys(ids).filter((k) => ids[k] > 1),
          brokenUse: [...d.querySelectorAll("use")].map((u) => u.getAttribute("href") || u.getAttribute("xlink:href")).filter((h) => h && h[0] === "#" && !d.getElementById(h.slice(1))) }
      })
      const name = `${slug}-${w}-${t}`
      const problem = c.scrollW > w || c.dupIds.length || c.brokenUse.length || missing.length || errs.length || c.theme !== t
      if (problem) bad++
      console.log(problem ? "PROBLEM" : "ok", name, JSON.stringify({ ...c, missing, errs }))
      if (a.eval) console.log("eval", name, JSON.stringify(await p.evaluate(a.eval)))
      if (!a["no-shot"]) {
        const file = path.join(a.out, `${name}${a.sel ? "-crop" : ""}.png`)
        if (a.sel) {
          const l = p.locator(a.sel).nth(Number(a.index || 0)); await l.scrollIntoViewIfNeeded()
          const box = await l.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })
          const pad = Number(a.pad || 16), x = Math.max(0, box.x - pad), y = Math.max(0, box.y - pad)
          await p.screenshot({ path: file, fullPage: true, clip: { x, y, width: Math.min(w - x, box.width + pad * 2), height: box.height + pad * 2 } })
        } else await p.screenshot({ path: file, fullPage: true })
      }
      await p.close()
    }
    let i = 0; await Promise.all([0, 1, 2].map(async () => { while (i < jobs.length) await one(jobs[i++]) }))
  } catch (e) { console.error(e); bad++ } finally { await b.close(); srv.close(); process.exitCode = bad ? 1 : 0 }
})
