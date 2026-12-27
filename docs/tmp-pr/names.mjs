import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"
const { chromium } = createRequire(path.resolve("package.json"))("playwright")
const srv = http.createServer((q, r) => { const f = "public" + new URL(q.url, "http://x").pathname; fs.existsSync(f) ? r.writeHead(200, { "content-type": { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" }[path.extname(f)] ?? "" }).end(fs.readFileSync(f)) : r.writeHead(404).end() }).listen(0)
const b = await chromium.launch()
await Promise.all(process.argv.slice(2).flatMap((s) => ["light", "dark"].map(async (t) => {
  const p = await b.newPage(); await p.goto(`http://127.0.0.1:${srv.address().port}/preview/${s}/preview.html`)
  await p.evaluate((t) => document.documentElement.setAttribute("data-theme", t), t); await p.waitForTimeout(300)
  const all = await p.getByRole("button", { includeHidden: false }).count(), named = await p.getByRole("button", { name: /\S/ }).count()
  const svg = await p.evaluate(() => [...document.querySelectorAll("main svg")].filter((e) => !e.closest('[aria-hidden="true"], [role="img"]')).length)
  console.log(`${s} ${t}: 버튼 ${all}, 이름 있는 버튼 ${named}, 숨기지 않은 svg ${svg}`)
})))
await b.close(); srv.close()
