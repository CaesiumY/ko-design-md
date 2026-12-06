// 구역 블록(<section class="pv-zone" …> … </section>)을 주어진 순서로 다시 놓는다.
import { readFileSync, writeFileSync } from "node:fs"
const [order, ...files] = process.argv.slice(2)
const rank = order.split(",")
for (const file of files) {
  const src = readFileSync(file, "utf8")
  const re = /^  <section class="pv-zone" data-pv-zone="([a-z]+)"[\s\S]*?^  <\/section>\r?\n/gm
  const blocks = [...src.matchAll(re)]
  const sorted = [...blocks].sort((a, b) => rank.indexOf(a[1]) - rank.indexOf(b[1]))
  let i = 0
  const out = src.replace(re, () => sorted[i++][0])
  writeFileSync(file, out)
  console.log(file, blocks.map((b) => b[1]).join(" ") + "  ->  " + sorted.map((b) => b[1]).join(" "))
}
