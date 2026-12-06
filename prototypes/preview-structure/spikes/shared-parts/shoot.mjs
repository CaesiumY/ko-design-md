// node shoot.mjs <slug> — full-page screenshots of out/<slug>/parts.html in both
// themes at 1280, per-zone clips into out/<slug>/shots/, an overflow check at the
// four checking widths, and the computed style of a few controls.
import { mkdirSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { SPIKE, requireMain } from "./lib/repo.mjs"

const { chromium } = requireMain("playwright")
const slug = process.argv[2] ?? "laftel"
// selectors whose computed style is printed at 1280; brand-specific
const PROBES = {
  laftel: ['.pb[data-variant="cta"]', '.pb[data-variant="secondary"]', ".ps", ".pg-item[data-on]", ".pg-item:not([data-on])"],
  wanted: [
    '[data-cell="button"] .pb[data-size="xs"]', '[data-cell="button"] .pb[data-size="xl"]',
    '[data-cell="button-primary"] .pb[data-state="hover"]', '[data-cell="button-secondary"] .pb',
    '[data-cell="button-disabled"] .pb', '.pb[data-variant="icon-header"]', '.pb[data-variant="hero-cta"]',
    '[data-cell="input"] .pf[data-state="focus"] .pf-input', '[data-cell="input"] .pf[data-state="disabled"] .pf-input',
    ".ps", '.pg-item[data-on]', '.pg[data-kind="tabs"] .pg-item[data-on]',
    '.pk[data-kind="switch"] .pk-box', '.pk[data-kind="checkbox"] .pk-box',
  ],
}
const out = `${SPIKE}/out/${slug}`
mkdirSync(`${out}/shots`, { recursive: true })
const browser = await chromium.launch()
for (const theme of ["light", "dark"]) {
  for (const width of [1280, 375, 768, 976, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await page.goto(pathToFileURL(`${out}/parts.html`).href + (theme === "dark" ? "#dark" : ""), { waitUntil: "networkidle" })
    await page.waitForTimeout(400)
    if (width === 1280) {
      await page.screenshot({ path: `${out}/${theme}.png`, fullPage: true })
      for (const z of await page.$$("section.pz")) {
        const id = await z.getAttribute("id")
        await z.screenshot({ path: `${out}/shots/${theme}-${id}.png` })
      }
    }
    const info = await page.evaluate((probes) => {
      const cs = (s) => {
        const e = document.querySelector(s); if (!e) return null
        const c = getComputedStyle(e); const r = e.getBoundingClientRect()
        return { bg: c.backgroundColor, img: c.backgroundImage === "none" ? undefined : c.backgroundImage.slice(0, 60), color: c.color, font: `${c.fontSize} ${c.fontWeight} ${c.fontFamily.split(",")[0]}`, radius: c.borderTopLeftRadius, box: `${Math.round(r.width * 10) / 10}x${Math.round(r.height * 10) / 10}`, shadow: c.boxShadow === "none" ? undefined : c.boxShadow, border: c.borderTopWidth === "0px" ? undefined : `${c.borderTopWidth} ${c.borderTopColor}` }
      }
      const wide = [...document.querySelectorAll(".pc *")].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5).map((e) => e.className).slice(0, 5)
      return {
        scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, wide,
        fontsLoaded: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family + " " + f.weight).slice(0, 6),
        probes: Object.fromEntries(probes.map((p) => [p, cs(p)])),
      }
    }, PROBES[slug] ?? [])
    if (width === 1280) console.log(theme, width, JSON.stringify(info, null, 1))
    else console.log(theme, width, `scrollW ${info.scrollW}/${info.clientW}`, info.wide.length ? `overflow: ${info.wide.join(" | ")}` : "", `fonts ${info.fontsLoaded.join(", ")}`)
    await page.close()
  }
}
await browser.close()
