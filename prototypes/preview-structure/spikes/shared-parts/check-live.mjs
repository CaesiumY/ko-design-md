// node check-live.mjs [slug] — real hover, press, keyboard focus and click on a few
// wanted controls, compared with the static specimen beside them; plus a 375 shot.
import { pathToFileURL } from "node:url"
import { SPIKE, requireMain } from "./lib/repo.mjs"

const { chromium } = requireMain("playwright")
const slug = process.argv[2] ?? "wanted"
const url = pathToFileURL(`${SPIKE}/out/${slug}/parts.html`).href
const b = await chromium.launch()
const style = (p, sel) => p.$eval(sel, (e) => { const c = getComputedStyle(e); return `bg ${c.backgroundColor} | shadow ${c.boxShadow} | border ${c.borderTopColor} | color ${c.color}` })
for (const theme of ["light", "dark"]) {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } })
  await p.goto(url + (theme === "dark" ? "#dark" : ""), { waitUntil: "networkidle" })
  const pairs = [
    ["primary", '[data-cell="button-primary"] .pb >> nth=0', '[data-cell="button-primary"] .pb[data-state="hover"]', '[data-cell="button-primary"] .pb[data-state="active"]'],
    ["secondary", '[data-cell="button-secondary"] .pb >> nth=0', '[data-cell="button-secondary"] .pb[data-state="hover"]'],
    ["input", '#w-in-1', '[data-cell="input"] .pf[data-state="hover"] .pf-input', '[data-cell="input"] .pf[data-state="focus"] .pf-input'],
    ["chip", '[data-cell="chip"] .pg-item >> nth=0', '[data-cell="chip"] .pg-item[data-state="hover"]'],
  ]
  for (const [name, live, hoverSpec, thirdSpec] of pairs) {
    await p.hover(live); await p.waitForTimeout(250)
    const h = await style(p, live), hs = await style(p, hoverSpec)
    console.log(theme, name, "hover live == specimen:", h === hs, h === hs ? "" : `\n  live ${h}\n  spec ${hs}`)
    if (name === "primary") {
      await p.mouse.down(); await p.waitForTimeout(250)
      const a = await style(p, live), as = await style(p, thirdSpec)
      console.log(theme, name, "press live == active specimen:", a === as, a === as ? "" : `\n  live ${a}\n  spec ${as}`)
      await p.mouse.up()
    }
    if (name === "input") {
      await p.click(live); await p.mouse.move(0, 0); await p.waitForTimeout(250)
      const f = await style(p, live), fs = await style(p, thirdSpec)
      console.log(theme, name, "focus live == focus specimen:", f === fs, f === fs ? "" : `\n  live ${f}\n  spec ${fs}`)
    }
  }
  // keyboard focus on a button: compare with the focus specimen
  await p.mouse.move(0, 0)
  await p.focus('[data-cell="button-primary"] .pb >> nth=0'); await p.keyboard.press("Shift+Tab"); await p.keyboard.press("Tab"); await p.waitForTimeout(250)
  const fk = await style(p, '[data-cell="button-primary"] .pb >> nth=0'), fks = await style(p, '[data-cell="button-primary"] .pb[data-state="focus"]')
  console.log(theme, "button Tab focus == focus specimen:", fk === fks, fk === fks ? "" : `\n  live ${fk}\n  spec ${fks}`)
  // switch knob after the transition
  await p.click('[data-cell="toggle"] .pk >> nth=0'); await p.waitForTimeout(400)
  console.log(theme, "switch on, knob left:", await p.$eval('[data-cell="toggle"] .pk-box', (e) => getComputedStyle(e, "::after").left))
  console.log(theme, "disabled input text:", await p.$eval("#w-in-5", (e) => getComputedStyle(e).color))
  await p.close()
}
const p = await b.newPage({ viewport: { width: 375, height: 900 } })
await p.goto(url, { waitUntil: "networkidle" })
await p.screenshot({ path: `${SPIKE}/out/${slug}/shots/light-375.png`, fullPage: true })
await b.close()
