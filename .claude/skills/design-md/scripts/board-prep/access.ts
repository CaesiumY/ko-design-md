// Board prep (#790): a notice on the page forbidding automated access. When
// one is found the collector stops where it stands, as robots.txt stops it
// before a page is opened.
//
// Read line by line from the page's visible text. A line about collecting
// email addresses is passed over: the "이메일주소 무단수집거부" footer nearly
// every Korean site carries refuses address harvesting, not opening the page.
// The patterns are narrow on purpose and may miss a notice worded otherwise;
// the skill's prose still tells the agent to stop on one it sees.

const NOTICES = [
  /(?:자동화된|자동)\s*(?:수단|프로그램|도구|접근|수집).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /(?:크롤링|크롤러|스크래핑|스크레이핑).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /\b(?:automated|scraping|crawling|crawlers?|bots?)\b.{0,80}\b(?:prohibited|forbidden|not (?:permitted|allowed))/i,
]
const ABOUT_EMAIL = /이메일|전자우편|e-?mail/i

/** The first line of `text` that forbids automated access, or null. */
export function accessNotice(text: string): string | null {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line === "" || ABOUT_EMAIL.test(line)) continue
    if (NOTICES.some((notice) => notice.test(line))) return line
  }
  return null
}
