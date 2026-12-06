// 프리뷰 한 장에서 "쓰이지 않는 코드"와 "되풀이 쓴 코드"를 대강 센다. 정규식 근사다.
import { readFileSync } from "node:fs"
import { brotliCompressSync } from "node:zlib"
const rows = []
for (const file of process.argv.slice(2)) {
  const src = readFileSync(file, "utf8")
  const styles = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n")
  const body = src.replace(/<style[^>]*>[\s\S]*?<\/style>/g, "").replace(/<script[^>]*>[\s\S]*?<\/script>/g, "")
  const css = styles.replace(/\/\*[\s\S]*?\*\//g, "")
  // 규칙 단위로 자르기(중첩 @media 는 안쪽 규칙까지 그대로 잡힌다)
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), decl: m[2].trim() }))
  const used = new Set()
  for (const m of body.matchAll(/class="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (c) used.add(c)
  const defined = new Set()
  for (const r of rules) for (const m of r.sel.matchAll(/\.([A-Za-z_][\w-]*)/g)) defined.add(m[1])
  const unused = [...defined].filter((c) => !used.has(c))
  // 클래스 선택자가 전부 안 쓰이는 규칙(죽은 규칙)
  let deadRules = 0, deadBytes = 0
  for (const r of rules) {
    const parts = r.sel.split(",").map((s) => s.trim()).filter(Boolean)
    if (!parts.length || r.sel.startsWith("@")) continue
    const dead = parts.every((p) => { const cs = [...p.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]); return cs.length > 0 && cs.some((c) => !used.has(c)) })
    if (dead) { deadRules++; deadBytes += r.sel.length + r.decl.length + 4 }
  }
  const inline = [...body.matchAll(/\sstyle="([^"]*)"/g)].map((m) => m[1].trim())
  const counts = new Map(); for (const s of inline) counts.set(s, (counts.get(s) ?? 0) + 1)
  const repeatedInline = [...counts.values()].filter((n) => n >= 3).reduce((a, n) => a + n, 0)
  const cssVarsDef = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))
  const cssVarsUse = new Set([...src.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]))
  const unusedVars = [...cssVarsDef].filter((v) => !cssVarsUse.has(v)).length
  rows.push({ slug: file.split("/").slice(-2, -1)[0], lines: src.split("\n").length, kib: +(src.length / 1024).toFixed(1), br: +(brotliCompressSync(Buffer.from(src)).length / 1024).toFixed(1), cssPct: Math.round((styles.length / src.length) * 100), rules: rules.length, deadRules, deadKib: +(deadBytes / 1024).toFixed(1), unusedClasses: unused.length, inline: inline.length, repeatedInline, varsDef: cssVarsDef.size, unusedVars })
}
console.table(rows)
const sum = (k) => rows.reduce((a, r) => a + r[k], 0)
console.log("합계", { files: rows.length, kib: sum("kib").toFixed(0), rules: sum("rules"), deadRules: sum("deadRules"), deadKib: sum("deadKib").toFixed(1), inline: sum("inline"), repeatedInline: sum("repeatedInline"), varsDef: sum("varsDef"), unusedVars: sum("unusedVars") })
