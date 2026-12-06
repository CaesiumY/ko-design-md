// node verify.mjs [slug...] — renders today.html and parts.html at the same width
// (1280) in light and dark, pairs each cell's controls in order and diffs their
// computed styles and box sizes, and screenshots every cell on both sides.
import { writeFileSync, mkdirSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { SPIKE, requireMain } from "./lib/repo.mjs"

const { chromium } = requireMain("playwright")
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : ["toss", "krds", "chzzk"]
const PARTS_CTL = ".pb, .pf-input, .ps, .pa, .pk-box, .pg-item"
const PROPS = [
  "backgroundColor", "backgroundImage", "color", "borderTopWidth", "borderTopColor", "borderBottomWidth",
  "borderBottomColor", "borderTopLeftRadius", "fontSize", "fontWeight", "fontFamily", "paddingLeft",
  "paddingTop", "boxShadow", "opacity", "filter", "outlineStyle", "outlineColor",
]

function snapshot(els, props, cell) {
  const cr = cell.getBoundingClientRect()
  return els.map((el) => {
    const cs = getComputedStyle(el)
    const after = getComputedStyle(el, "::after")
    const r = el.getBoundingClientRect()
    const o = { tag: el.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left - cr.left), y: Math.round(r.top - cr.top), text: el.textContent.trim().slice(0, 30) }
    for (const p of props) o[p] = cs[p]
    o.after = after.content !== "none" ? `${after.backgroundColor} ${after.transform} ${after.width}x${after.height}` : null
    return o
  })
}

// Every word a visitor can read in the cell, in order (input values and placeholders included).
function cellWords(c) {
  const out = []
  const walk = (n) => {
    if (n.nodeType === 3) { const t = n.data.trim(); if (t) out.push(t); return }
    if (n.nodeType !== 1) return
    const tag = n.tagName
    if (tag === "INPUT" && (n.type === "checkbox" || n.type === "radio")) return
    if (tag === "INPUT" || tag === "TEXTAREA") { out.push(n.value || n.placeholder || ""); return }
    if (tag === "SELECT") { out.push(n.options[n.selectedIndex]?.text ?? ""); return }
    if (tag === "SVG" || tag === "svg" || tag === "TEMPLATE") return
    for (const k of n.childNodes) walk(k)
  }
  walk(c)
  return out.join(" ").replace(/\s+/g, " ").trim()
}

const browser = await chromium.launch()
const report = {}
for (const slug of slugs) {
  const { groups, cellSel } = await import(pathToFileURL(`${SPIKE}/today/${slug}.mjs`).href)
  const inv = groups.flatMap((g) => g.cells)
  mkdirSync(`${SPIKE}/out/${slug}/shots`, { recursive: true })
  report[slug] = {}
  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const url = (f) => pathToFileURL(`${SPIKE}/out/${slug}/${f}.html`).href + (theme === "dark" ? "#dark" : "")
    await page.goto(url("today"), { waitUntil: "load" })
    await page.waitForTimeout(400)
    const todayCells = await page.$$(cellSel)
    if (todayCells.length !== inv.length) throw new Error(`${slug}: ${todayCells.length} today cells, ${inv.length} in inventory`)
    const todaySnaps = []
    for (let i = 0; i < inv.length; i++) {
      await todayCells[i].screenshot({ path: `${SPIKE}/out/${slug}/shots/${inv[i].id}-${theme}-today.png` })
      inv[i]["box_" + theme] = await todayCells[i].evaluate((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })
      inv[i]["words_" + theme] = await todayCells[i].evaluate((c, fn) => new Function("return " + fn)()(c), cellWords.toString())
      todaySnaps.push(await todayCells[i].evaluate((c, [sel, props, fn]) => {
        const f = new Function("return " + fn)()
        return f([...c.querySelectorAll(sel)], props, c)
      }, [inv[i].ctl, PROPS, snapshot.toString()]))
    }
    await page.goto(url("parts"), { waitUntil: "load" })
    await page.waitForTimeout(400)
    for (let i = 0; i < inv.length; i++) {
      const cell = await page.$(`[data-cell="${inv[i].id}"]`)
      if (!cell) { report[slug][`${inv[i].id}-${theme}`] = { missing: true }; continue }
      await cell.screenshot({ path: `${SPIKE}/out/${slug}/shots/${inv[i].id}-${theme}-parts.png` })
      const ps = await cell.evaluate((c, [sel, props, fn]) => {
        const f = new Function("return " + fn)()
        return f([...c.querySelectorAll(sel)], props, c)
      }, [PARTS_CTL, PROPS, snapshot.toString()])
      const ts = todaySnaps[i]
      const pw = await cell.evaluate((c, fn) => new Function("return " + fn)()(c), cellWords.toString())
      const tw = inv[i]["words_" + theme]
      const diffs = []
      const pb = await cell.evaluate((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] })
      const tb = inv[i]["box_" + theme]
      if (Math.abs(pb[0] - tb[0]) > 2 || Math.abs(pb[1] - tb[1]) > 2) diffs.push(`CELL box ${tb.join("x")} -> ${pb.join("x")}`)
      if (ts.length !== ps.length) diffs.push(`count today ${ts.length} parts ${ps.length}`)
      for (let k = 0; k < Math.min(ts.length, ps.length); k++) {
        for (const key of ["w", "h", "x", "y", ...PROPS, "after"]) {
          const a = ts[k][key], b = ps[k][key]
          if (key === "x" || key === "y") { if (Math.abs(a - b) > 2) diffs.push(`#${k} "${ts[k].text}" ${key}: ${a} -> ${b}`) }
          else if (key === "w" || key === "h") { if (Math.abs(a - b) > 1) diffs.push(`#${k} "${ts[k].text}" ${key}: ${a} -> ${b}`) }
          else if (a !== b) diffs.push(`#${k} "${ts[k].text}" ${key}: ${a} -> ${b}`)
        }
      }
      if (pw.replace(/ /g, "") !== tw.replace(/ /g, "")) diffs.push(`WORDS today: ${tw}
      WORDS parts: ${pw}`)
      report[slug][`${inv[i].id}-${theme}`] = { controls: ts.length, diffs }
    }
    await page.close()
  }
}
await browser.close()
writeFileSync(`${SPIKE}/out/verify-report.json`, JSON.stringify(report, null, 2))
for (const [slug, r] of Object.entries(report)) {
  for (const [k, v] of Object.entries(r)) {
    console.log(`${slug} ${k}: ${v.missing ? "MISSING" : `${v.controls} controls, ${v.diffs.length} diffs`}`)
    for (const d of (v.diffs ?? []).slice(0, 12)) console.log("    " + d)
  }
}
