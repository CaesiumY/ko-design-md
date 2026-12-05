// Board prep (#790): a notice on the page forbidding automated access. When
// one is found the collector stops where it stands, as robots.txt stops it
// before a page is opened.
//
// Read line by line from the page's visible text. The refusal of email
// address harvesting that nearly every Korean site carries in its footer
// ("이메일주소 무단수집거부") is about addresses, not about opening the page,
// so that clause alone is cut out of the line before the line is judged. The
// rest of the line is still judged: a terms paragraph comes out of innerText
// as one line, and an email clause beside a crawling ban must not hide it.
// The patterns are narrow on purpose and may miss a notice worded otherwise;
// nothing after the collector reads the page's text, so a missed notice is
// not caught later.

const NOTICES = [
  /(?:자동화된|자동)\s*(?:수단|프로그램|도구|접근|수집).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /(?:크롤링|크롤러|스크래핑|스크레이핑).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /\b(?:automated|scraping|crawling|crawlers?|bots?)\b.{0,80}\b(?:prohibited|forbidden|not (?:permitted|allowed))/i,
]

// The email-harvesting refusal, as a clause. The gap may not run across a
// word that starts another notice, so cutting the clause never swallows a
// crawling ban written beside it.
const EMAIL_REFUSALS = [
  /(?:이메일|전자우편)\s*주소(?:(?!크롤|스크래|스크레|자동화)[^.。]){0,100}?수집(?:(?!크롤|스크래|스크레|자동화)[^.。]){0,100}?거부/g,
  /(?:automated\s+)?(?:collection|harvesting|gathering)\s+of\s+e-?mail\s+addresses(?:(?!scrap|crawl|bot)[^.;]){0,40}?\b(?:prohibited|forbidden|not (?:permitted|allowed))/gi,
]

/** The first line of `text` that forbids automated access, or null. */
export function accessNotice(text: string): string | null {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line === "") continue
    const rest = EMAIL_REFUSALS.reduce(
      (left, refusal) => left.replace(refusal, " "),
      line
    )
    if (NOTICES.some((notice) => notice.test(rest))) return line
  }
  return null
}
