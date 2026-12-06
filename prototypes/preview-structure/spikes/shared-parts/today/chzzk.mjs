// Where each in-scope cell sits in today's chzzk preview (spike plumbing).
const W = [`<div class="doc"><section class="dsec"><div class="cells">`, `</div></section></div>`]
export const cellSel = ".cells > .cell"
export const groups = [
  { zone: "buttons", wrap: W, cells: [
    { id: "C1", needle: '<p class="cell-k">button, 변형과 상태</p>', open: '<div class="cell wide">', ctl: ".btn" },
  ] },
  { zone: "inputs", wrap: W, cells: [
    { id: "C2", needle: '<p class="cell-k">search-field</p>', open: '<div class="cell">', ctl: ".field" },
    { id: "C4", needle: '<p class="cell-k">chat-input, 라이트 색', open: '<div class="cell">', ctl: ".in-stack .chat-in" },
  ] },
  { zone: "selection", wrap: W, cells: [
    { id: "C3", needle: '<p class="cell-k">상단 탭</p>', open: '<div class="cell">', ctl: ".ttab" },
  ] },
]
