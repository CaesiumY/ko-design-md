// Board prep (#790): a notice on the page forbidding automated access. When
// one is found the collector stops where it stands, as robots.txt stops it
// before a page is opened.
//
// Read line by line from the page's visible text. The refusal of email
// address harvesting that Korean sites carry in their footer is about
// addresses, not about opening the page. Its usual wording ("이메일주소
// 무단수집거부", and the statutory sentence that refuses with "거부") has no
// word a notice starts with, so no pattern below matches it. The variant
// worded as a ban ("이메일 자동수집 금지") would match, so it is set aside,
// but only as a label standing alone: the whole line, or one item of a footer
// row split by "|". The label is the few words of EMAIL_LABEL and nothing
// more, ended or not ("이메일주소 자동수집을 금지합니다."). Nothing is cut out
// of a longer sentence. A sentence can join a ban on the whole site to the
// email refusal in more ways than a list of shapes can tell apart, so prose
// is judged as written, and an email refusal that spells out the means or
// the object ("이메일 주소를 자동화된 수단으로 수집하는 것을 금지합니다")
// stops the collector. So does the label in a footer row split by anything
// other than "|".
// The notice patterns themselves are narrow and may miss a notice worded
// otherwise; nothing after the collector reads the page's text, so a missed
// notice is not caught later.

const NOTICES = [
  /자동(?:화(?:된|한)?)?\s*(?:수단|프로그램|도구|툴|소프트웨어|스크립트|접근|수집).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  // A robot only as a crawler ("검색 로봇"): on its own it is also a product.
  /(?:크롤링|크롤러|스크래핑|스크레이핑|스크래퍼|스크레이퍼|매크로|스파이더|(?:웹|검색|수집)\s*로봇).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /\b(?:automated|automation|scrap(?:e|es|ing|ers?)|crawl(?:s|ing|ers?)?|bots?|robots|spiders?)\b.{0,80}\b(?:prohibited|forbidden|not (?:permitted|allowed))/i,
]

// "이메일 자동수집 금지", "이메일주소 무단 자동수집 금지", "이메일 주소 자동
// 수집 프로그램 사용 금지": the whole item, start to end.
const EMAIL_LABEL =
  /^(?:이메일|전자우편|메일|e-?mail)\s*(?:주소)?\s*(?:(?:무단|자동|불법)\s*){0,2}수집\s*(?:프로그램\s*사용\s*)?(?:을\s*)?(?:거부|금지)(?:합니다)?\.?$/i

const forbids = (text: string) => NOTICES.some((notice) => notice.test(text))

/** The first line of `text` that forbids automated access, or null. */
export function accessNotice(text: string): string | null {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    const rest = line
      .split("|")
      .filter((item) => !EMAIL_LABEL.test(item.trim()))
      .join(" | ")
    if (forbids(rest)) return line
  }
  return null
}
