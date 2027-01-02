import { expect, test } from "@playwright/test"

const OLD =
  "/*\n * ko/design.md \u2014 preview frame\n *\n * The frame every preview that follows the preview standard shares (ADR 0015,\n * ADR 0017): the page, the zones and their titles, the cell grid, a cell's\n * label and its stage, the foot. Layout only \u2014 spacing, sizes, the grid \u2014 but\n * for the drawn mark of a hidden input, below.\n *\n * No dark-theme rule, ever, and no colour value but the system colours that\n * draw that mark under forced colours. The preview validator reads\n * the CSS a preview document writes and nothing this link loads, so a colour\n * here is one no check sees. The frame takes its typeface and colours from\n * the entry, which sets these on :root as references to its own tokens:\n *\n *   --pv-font        the typeface of zone titles and labels\n *   --pv-ink         text\n *   --pv-ink-muted   label text\n *   --pv-canvas      the page behind the zones\n *   --pv-surface     a cell\n *   --pv-line        the rule between zones, a cell's border\n *   --pv-radius      a cell's corner (optional, square without it)\n *   --pv-title-weight  the weight of a zone title (optional, 700)\n *   --pv-tracking    letter-spacing of titles and labels (optional, 0)\n *\n * And it hands these to the entry. --pv-gutter, the page's side margin, set on\n * the page: the hero is the entry's to style, and reads it to line up with\n * the zones below. --pv-cell-pad, a cell's inner padding, set on the cell: a\n * demonstration that must run to the cell's edges (a screen frame, a bar\n * that spans the screen) reads it to cancel the padding, as\n * calc(-1 * var(--pv-cell-pad)).\n *\n * Past its own classes the frame reaches one element. A checkbox or radio an entry\n * draws itself hides its real input, and the browser rings the input it hid.\n * The entry marks the element it draws, right after the input, data-pv-mark,\n * and the frame rings that element on keyboard focus, in the frame's text\n * colour (--pv-ink): the mark's own colour can be transparent while it is\n * unticked.\n * That rule weighs nothing (:where), so a focus style the DESIGN.md defines\n * wins.\n *\n * Forced colours (Windows high contrast) erase box-shadow and paint every\n * background the page's colour, and with them a mark drawn by those. There,\n * and only there, the frame draws the marked element: an edge line, the system\n * accent when on, and what stands inside it (a switch's knob, a radio's dot)\n * in a colour that shows. !important, so a `border: 0` the entry wrote for the\n * ordinary colours does not take it back. The edge is an outline: a border\n * would take room and push the knob or the dot off centre. Focus draws its own\n * outline in place of it. A tick drawn as an svg is hidden while off: this mode\n * shows one that a transparent colour hid. The colour of the marked element\n * itself stays the page's text colour, which the focus ring around it needs.\n * What this does not reach, the entry draws itself.\n *\n * An entry's own <style> never names the frame in a selector (a .pv- class,\n * a #pv- id, a data-pv- attribute): the frame is styled here and nowhere else.\n * `src/lib/preview-frame.test.ts` holds this file to what it may select and\n * colour, `e2e/tests/preview/specs/preview-frame.spec.ts` to what the drawn\n * mark looks like, and `src/lib/preview-standard.ts` holds the previews to\n * not naming the frame.\n */\n\n.pv-page {\n  --pv-gutter: max(24px, calc((100% - 1200px) / 2));\n  display: block;\n  min-width: 0;\n  background: var(--pv-canvas);\n  color: var(--pv-ink);\n  font-family: var(--pv-font);\n}\n.pv-hero {\n  min-width: 0;\n}\n.pv-zone {\n  min-width: 0;\n  padding: 48px var(--pv-gutter);\n  border-top: 1px solid var(--pv-line);\n}\n.pv-zone-title {\n  margin: 0 0 24px;\n  font-family: var(--pv-font);\n  font-size: 22px;\n  font-weight: var(--pv-title-weight, 700);\n  line-height: 1.3;\n  letter-spacing: var(--pv-tracking, 0);\n  color: var(--pv-ink);\n}\n.pv-cells {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 16px;\n  min-width: 0;\n}\n.pv-cell {\n  --pv-cell-pad: 20px;\n  min-width: 0;\n  padding: var(--pv-cell-pad);\n  border: 1px solid var(--pv-line);\n  border-radius: var(--pv-radius, 0px);\n  background: var(--pv-surface);\n}\n.pv-cell--wide {\n  grid-column: 1 / -1;\n}\n.pv-label {\n  margin: 0 0 14px;\n  font-family: var(--pv-font);\n  font-size: 12px;\n  font-weight: 500;\n  line-height: 1.4;\n  letter-spacing: var(--pv-tracking, 0);\n  color: var(--pv-ink-muted);\n}\n.pv-stage {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 12px;\n  min-width: 0;\n  max-width: 100%;\n}\n.pv-stage--stack {\n  flex-direction: column;\n  flex-wrap: nowrap;\n  align-items: stretch;\n}\n:where(input:focus-visible + [data-pv-mark]) {\n  outline: 2px solid var(--pv-ink);\n  outline-offset: 2px;\n}\n@media (forced-colors: active) {\n  input + [data-pv-mark] {\n    border-color: ButtonText !important;\n    background: Canvas !important;\n  }\n  input:not(:focus-visible) + [data-pv-mark] {\n    outline: 1px solid ButtonText !important;\n    outline-offset: -1px !important;\n  }\n  input:checked + [data-pv-mark] {\n    border-color: Highlight !important;\n    background: Highlight !important;\n  }\n  input:checked:not(:focus-visible) + [data-pv-mark] {\n    outline-color: Highlight !important;\n  }\n  input:not(:checked) + [data-pv-mark]::before,\n  input:not(:checked) + [data-pv-mark]::after,\n  input:not(:checked) + [data-pv-mark] > :not(svg) {\n    background: ButtonText !important;\n  }\n  input:not(:checked) + [data-pv-mark] > svg {\n    visibility: hidden !important;\n  }\n  input:checked + [data-pv-mark]::before,\n  input:checked + [data-pv-mark]::after,\n  input:checked + [data-pv-mark] > * {\n    border-color: HighlightText !important;\n    color: HighlightText !important;\n  }\n  input:checked + [data-pv-mark] > svg,\n  input:checked + [data-pv-mark] > svg [stroke] {\n    stroke: HighlightText !important;\n  }\n}\n.pv-foot {\n  min-width: 0;\n  padding: 24px var(--pv-gutter) 48px;\n  border-top: 1px solid var(--pv-line);\n  font-family: var(--pv-font);\n  color: var(--pv-ink-muted);\n}\n@media (max-width: 899px) {\n  .pv-cells {\n    grid-template-columns: minmax(0, 1fr);\n  }\n}\n@media (max-width: 767px) {\n  .pv-page {\n    --pv-gutter: 16px;\n  }\n  .pv-zone {\n    padding-block: 32px;\n  }\n  .pv-foot {\n    padding-block: 20px 32px;\n  }\n}\n"
const SLUGS =
  "11st bezier codeit gmarket greeting korail krds likelion line-design-system nol samsung-one-ui socar toss vapor-ui wanted zigbang".split(
    " "
  )

for (const version of ["before", "after"])
  for (const slug of SLUGS)
    test(`measure ${slug} ${version}`, async ({ page, browser }) => {
      if (version === "before")
        await page.route("**/_runtime/frame.css*", (route) =>
          route.fulfill({ contentType: "text/css", body: OLD })
        )
      const out: Array<string> = []
      for (const theme of ["light", "dark"] as const) {
        await page.setViewportSize({ width: 976, height: 900 })
        await page.emulateMedia({
          forcedColors: "active",
          colorScheme: theme,
          reducedMotion: "reduce",
        })
        await page.goto(`/preview/${slug}/preview.html`)
        const [fixed, highlight, text] = await page.evaluate(async (value) => {
          document.documentElement.dataset.theme = value
          const probe = document.createElement("i")
          probe.style.cssText =
            "forced-color-adjust:none;background:Highlight;color:HighlightText"
          document.body.append(probe)
          const { backgroundColor, color } = getComputedStyle(probe)
          const sheet = await (
            await fetch("/preview/_runtime/frame.css")
          ).text()
          return [
            sheet.includes('[data-pv-mark="dot"]'),
            backgroundColor,
            color,
          ] as const
        }, theme)
        expect(fixed).toBe(version === "after")
        const marks = page.locator("input + [data-pv-mark]")
        const seen = new Set<string>()
        for (let i = 0; i < (await marks.count()); i++) {
          const mark = marks.nth(i)
          if (!(await mark.isVisible())) continue
          const key = await mark.evaluate((el) => {
            const input = el.previousElementSibling as HTMLInputElement
            return `${input.getAttribute("role") ?? input.type} .${el.className} in .${el.parentElement?.className}`
          })
          if (seen.has(key)) continue
          seen.add(key)
          await mark.evaluate((el) => {
            ;(el.previousElementSibling as HTMLInputElement).checked = true
          })
          const inside = await mark.evaluate((el) =>
            [
              ...["::before", "::after"]
                .map((name) => [name, getComputedStyle(el, name)] as const)
                .filter(
                  ([, s]) => s.content !== "none" && s.content !== "normal"
                )
                .map(([name, s]) => `${name} ${s.backgroundColor}`),
              ...[...el.children].map(
                (c) => `${c.tagName} ${getComputedStyle(c).backgroundColor}`
              ),
            ].join(", ")
          )
          const png = (
            await mark.screenshot({ animations: "disabled" })
          ).toString("base64")
          // "." is HighlightText walled in by the shape, " " the same colour reached
          // from the picture's edge (the page round a corner), "#" the fill.
          const drawn = await page.evaluate(
            async ([base64 = "", fill = "", ink = ""]) => {
              const image = await createImageBitmap(
                new Blob([
                  Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
                ])
              )
              const { width: w, height: h } = image
              const context = new OffscreenCanvas(w, h).getContext("2d")
              if (context === null) throw new Error("no 2d context")
              context.drawImage(image, 0, 0)
              const { data } = context.getImageData(0, 0, w, h)
              const rgb = (s: string) =>
                (s.match(/[\d.]+/g) ?? []).slice(0, 3).join(",")
              const fillAt = new Map<string, number>()
              const cells: Array<string> = []
              for (let p = 0; p < w * h; p++) {
                const colour = data.slice(p * 4, p * 4 + 3).join(",")
                fillAt.set(colour, (fillAt.get(colour) ?? 0) + 1)
                cells.push(colour === rgb(ink) ? "." : colour)
              }
              const top = [...fillAt]
                .filter(([c]) => c !== rgb(ink))
                .sort((a, b) => b[1] - a[1])[0]?.[0]
              const queue = cells.flatMap((_, p) =>
                p % w === 0 || p % w === w - 1 || p < w || p >= w * (h - 1)
                  ? [p]
                  : []
              )
              for (let p = queue.pop(); p !== undefined; p = queue.pop()) {
                if (cells[p] !== ".") continue
                cells[p] = " "
                if (p % w > 0) queue.push(p - 1)
                if (p % w < w - 1) queue.push(p + 1)
                if (p >= w) queue.push(p - w)
                if (p < w * (h - 1)) queue.push(p + w)
              }
              const art = cells.map((c) =>
                c === "." || c === " " ? c : c === top ? "#" : "+"
              )
              const rows = Array.from({ length: h }, (_, y) =>
                art.slice(y * w, y * w + w).join("")
              )
              const inner = art.filter((c) => c === ".").length / art.length
              return `top ${top} Highlight ${fill} inner ${(inner * 100).toFixed(1)}%\n${rows.filter((_, y) => y % 2 === 0).join("|\n")}|`
            },
            [png, highlight, text]
          )
          out.push(
            `@@ ${version} ${slug} ${theme} ${key} :: ${inside} :: ${drawn}`
          )
        }
        expect(seen.size).toBeGreaterThan(0)
      }
      console.log(`@@ browser ${browser.version()}\n${out.join("\n")}`)
    })
