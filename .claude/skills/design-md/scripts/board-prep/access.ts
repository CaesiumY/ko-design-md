// Board prep (#790): a notice on the page forbidding automated access. When
// one is found the collector stops where it stands, as robots.txt stops it
// before a page is opened.
//
// Read line by line from the page's visible text. The refusal of email
// address harvesting that nearly every Korean site carries in its footer
// ("이메일주소 무단수집거부") is about addresses, not about opening the page.
// So the phrase where email addresses are what is collected is cut out of the
// line, and the rest of the line is judged. A notice needs a word that starts
// it ("자동", "크롤링", "automated"); once the email phrase is gone, the email
// refusal has none left, whether it ends in "거부" or "금지". A crawling ban
// beside it keeps its own starting word and still stops the collector: a
// terms paragraph comes out of innerText as one line, so the email phrase must
// not hide what stands next to it. Email addresses named among other things
// ("이메일 주소를 포함한 모든 콘텐츠") are not cut.
// The patterns are narrow on purpose and may miss a notice worded otherwise;
// nothing after the collector reads the page's text, so a missed notice is
// not caught later.

const NOTICES = [
  /(?:자동화된|자동)\s*(?:수단|프로그램|도구|접근|수집).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /(?:크롤링|크롤러|스크래핑|스크레이핑).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /\b(?:automated|scraping|crawling|crawlers?|bots?)\b.{0,80}\b(?:prohibited|forbidden|not (?:permitted|allowed))/i,
]

// The phrase where email addresses are the thing collected. Only the phrase
// is cut, not the word that refuses it.
const BY_AUTOMATED_MEANS =
  "(?:\\s+by\\s+(?:automated\\s+)?(?:programs?|means|tools?|software|bots?))?"
// Between the address and "수집" the means may be written ("자동화된 수단으로"),
// within 60 characters, but not another thing being collected, a crawling
// ban, a comma, or a sentence end: those mean the line is about more than
// addresses. "정보통신망법" is the law the refusal cites, not a thing collected.
const KO_GAP =
  "(?:(?!포함|콘텐츠|컨텐츠|데이터|자료|게시물|페이지|정보(?!통신망)|크롤|스크래|스크레)[^.。,]){0,60}?"
const EMAIL_COLLECTION = [
  // "이메일주소 무단수집", "메일 주소 자동수집", "이메일 주소의 무단 수집"
  /(?:이메일|전자우편|메일|e-?mail)\s*(?:주소)?\s*(?:의|를|을|에\s*대한)?\s*(?:무단|자동|불법)?\s*수집/gi,
  // "이메일 주소가 … 수집되는 것을", "이메일 주소를 자동화된 수단으로 수집"
  new RegExp(`(?:이메일|전자우편|메일)\\s*주소[가는이]${KO_GAP}수집되`, "g"),
  new RegExp(`(?:이메일|전자우편|메일)\\s*주소[를을]${KO_GAP}수집`, "g"),
  new RegExp(
    `e-?mail\\s+address(?:es)?\\s+(?:harvesting|collection|gathering|scraping)${BY_AUTOMATED_MEANS}`,
    "gi"
  ),
  // Not when the addresses are one item of a list ("… addresses and prices").
  new RegExp(
    `(?:automated\\s+)?(?:harvesting|collection|gathering|collecting)\\s+of\\s+e-?mail\\s+address(?:es)?\\b(?!\\s*(?:,|&|and\\b|or\\b))${BY_AUTOMATED_MEANS}`,
    "gi"
  ),
]

/** The first line of `text` that forbids automated access, or null. */
export function accessNotice(text: string): string | null {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line === "") continue
    const rest = EMAIL_COLLECTION.reduce(
      (left, phrase) => left.replace(phrase, " "),
      line
    )
    if (NOTICES.some((notice) => notice.test(rest))) return line
  }
  return null
}
