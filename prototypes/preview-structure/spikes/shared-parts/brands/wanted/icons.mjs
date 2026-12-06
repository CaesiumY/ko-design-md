// Brand-supplied markup: icon SVGs. wanted.md gives no glyphs; it says the bundle
// links Lucide as the stand-in for the production icon package and describes a
// 24 grid, 2px stroke, round caps and joins, currentColor. These are Lucide's
// search, bookmark and bell, written from memory, not copied from a source file.
const svg = (body) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`
export default {
  search: svg(`<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>`),
  bookmark: svg(`<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>`),
  bell: svg(`<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>`),
}
