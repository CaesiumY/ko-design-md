import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
const root = process.argv[2]
const src = readFileSync(`${root}/public/preview/chzzk/preview.html`, "utf8")
const lines = src.split("\n")
const starts = lines.map((l, i) => (/^  <section class="pv-zone"/.test(l) ? i : -1)).filter((i) => i >= 0)
const zoneOf = (i) => /data-pv-zone="([^"]+)"/.exec(lines[i])[1]
console.log("구역 순서:", starts.map(zoneOf).join(", "))
const out = (name, text) => { mkdirSync(`${root}/public/preview/${name}`, { recursive: true }); writeFileSync(`${root}/public/preview/${name}/preview.html`, text) }
// 1. 버튼 구역과 입력 구역의 자리를 바꾼다
const b = starts.findIndex((i) => zoneOf(i) === "buttons")
const [s1, s2, s3] = [starts[b], starts[b + 1], starts[b + 2]]
out("f-order", [...lines.slice(0, s1), ...lines.slice(s2, s3), ...lines.slice(s1, s2), ...lines.slice(s3)].join("\n"))
// 2. 이름표 한 줄을 지운다
const li = lines.findIndex((l) => l.includes('<p class="pv-label">button, 변형과 상태</p>'))
out("f-label", lines.filter((_, i) => i !== li).join("\n"))
// 3. 구역 제목을 바꿔 쓴다
out("f-title", src.replace('id="pv-buttons">버튼</h2>', 'id="pv-buttons">Buttons</h2>'))
// 4. 칸 안의 시연을 비운다
const st = lines.findIndex((l, i) => i > li && l.includes('class="pv-stage'))
let depth = 0, end = st
for (let i = st; i < lines.length; i++) { depth += (lines[i].match(/<div\b/g) || []).length - (lines[i].match(/<\/div>/g) || []).length; if (depth === 0) { end = i; break } }
out("f-empty", [...lines.slice(0, st), lines[st].replace(/>.*$/, "></div>"), ...lines.slice(end + 1)].join("\n"))
console.log("label line", li + 1, "stage", st + 1, "-", end + 1)
