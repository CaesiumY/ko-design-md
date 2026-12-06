// Where each in-scope cell sits in today's toss preview. Spike plumbing, not
// something a brand would supply. `needle` is a unique string inside the cell,
// `open` the opening tag of the cell element; `ctl` lists the controls to pair
// with the parts' controls in verify.mjs.
const S = (cls) => [`<section class="${cls}"><div class="container">`, `</div></section>`]
const G = (cls, grid) => [`<section class="${cls}"><div class="container"><div class="${grid}">`, `</div></div></section>`]
const ROW = '<div class="palette-row">'
export const cellSel = ".container > .palette-row, .two-up > .card, .comp-grid > .comp-card, .full-grid > .ftile"
export const groups = [
  { zone: "buttons", wrap: S("section canvas"), cells: [
    { id: "T1", needle: "SIZE · XL 56", open: ROW, ctl: "button.btn" },
    { id: "T2", needle: "VARIANT · primary / neutral", open: ROW, ctl: "button.btn" },
    { id: "T3", needle: "<span data-theme-text=\"\">STATE · default / pressed (검정", open: ROW, ctl: "button.btn" },
    { id: "T4", needle: "TEXT-BUTTON ·", open: ROW, ctl: "button.text-btn" },
  ] },
  { zone: "inputs", wrap: G("section", "two-up"), cells: [
    { id: "T6", needle: "TEXT FIELD — idle", open: '<div class="card">', ctl: ".input" },
  ] },
  { zone: "inputs", wrap: G("section", "comp-grid"), cells: [
    { id: "T9", needle: "<h4>Search Field</h4>", open: '<div class="comp-card">', ctl: ".search-field" },
  ] },
  { zone: "selection", wrap: S("section canvas"), cells: [
    { id: "T5", needle: "CHIP · resting", open: ROW, ctl: ".chip" },
  ] },
  { zone: "selection", wrap: G("section", "two-up"), cells: [
    { id: "T7", needle: "SWITCH · CHECKBOX", open: '<div class="card">', ctl: ".tds-switch, .tds-check" },
  ] },
  { zone: "selection", wrap: G("section", "comp-grid"), cells: [
    { id: "T8", needle: "<h4>Segmented Control</h4>", open: '<div class="comp-card">', ctl: ".it" },
    { id: "T10", needle: "<h4>Filter Chips", open: '<div class="comp-card">', ctl: ".chip" },
  ] },
  { zone: "selection", wrap: G("section canvas", "full-grid"), cells: [
    { id: "T11", needle: '<span class="text-meta-caps">TAB</span>', open: '<div class="ftile">', ctl: ".ti" },
  ] },
]
