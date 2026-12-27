// 저장소 루트에서: node icons-check.mjs <lucide-static, @phosphor-icons/core 를 lucide/, phosphor/ 아래에 푼 폴더>
import fs from "node:fs"; import path from "node:path"
const S = process.argv[2]
const norm = (e) => { const t = e.match(/^<(\w+)/)[1]; const a = [...e.matchAll(/\s([a-z-]+[0-9]?)="([^"]*)"/g)].filter(([, k]) => /^(d|cx|cy|r|rx|ry|x|y|x1|x2|y1|y2|width|height|points)$/.test(k)).map(([, k, v]) => k + "=" + v.trim()).sort().join("|"); return t + ":" + a }
const shapes = (s) => (s.match(/<(path|circle|rect|line|polyline|polygon|ellipse)\b[^>]*>/g) ?? []).map(norm)
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".svg") ? [path.join(d, e.name)] : [])
const load = (d) => { const m = new Map(); for (const f of walk(d)) for (const s of shapes(fs.readFileSync(f, "utf8"))) m.has(s) || m.set(s, path.relative(d, f)); return m }
const luc = load(S + "/lucide/package/icons"), pho = load(S + "/phosphor/package/assets")
for (const [slug, set] of [["socar", luc], ["toss", luc], ["baemin", luc], ["11st", luc], ["gmarket", pho]]) {
  const h = fs.readFileSync(`public/preview/${slug}/preview.html`, "utf8")
  const miss = []
  for (const m of h.matchAll(/<(symbol|svg)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    if (/<symbol/.test(m[3])) { for (const n of m[3].matchAll(/<symbol\b([^>]*)>([\s\S]*?)<\/symbol>/g)) { const b = shapes(n[2]).filter((x) => !set.has(x)); if (b.length) miss.push([n[1].trim().slice(0, 60), b.length + "/" + shapes(n[2]).length]) } continue }
    const b = shapes(m[3]).filter((x) => !set.has(x)); if (b.length) miss.push([m[2].trim().slice(0, 80) + " @" + h.slice(0, m.index).split("\n").length, b.length + "/" + shapes(m[3]).length])
  }
  console.log("==", slug); for (const x of miss) console.log("  not in set:", ...x)
}
