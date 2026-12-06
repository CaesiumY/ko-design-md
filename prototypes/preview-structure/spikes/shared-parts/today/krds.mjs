// Where each in-scope cell sits in today's krds preview (spike plumbing).
const S = [`<section class="section"><div class="container">`, `</div></section>`]
const ROW = '<div class="palette-row">'
export const cellSel = ".container > .palette-row"
export const groups = [
  { zone: "buttons", wrap: S, cells: [
    { id: "K1", needle: "SIZE · L 56px", open: ROW, ctl: "button.btn" },
    { id: "K2", needle: "VARIANT · primary / secondary / tertiary", open: ROW, ctl: "button.btn" },
    { id: "K3", needle: "STATE · default / hover / disabled", open: ROW, ctl: "button.btn" },
  ] },
  { zone: "inputs", wrap: S, cells: [
    { id: "K4", needle: "TEXT INPUT · default", open: ROW, ctl: "input" },
    { id: "K5", needle: "SELECT · TEXTAREA", open: ROW, ctl: "select, textarea" },
  ] },
  { zone: "selection", wrap: S, cells: [
    { id: "K6", needle: "RADIO · CHECKBOX · TOGGLE", open: ROW, ctl: ".radio, .check, .toggle" },
    { id: "K7", needle: "TABS · underline", open: ROW, ctl: ".tabs-underline a" },
    { id: "K8", needle: "TABS · pill", open: ROW, ctl: ".tabs-pill a" },
  ] },
]
