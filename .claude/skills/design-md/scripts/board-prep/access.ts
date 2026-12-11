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

// A notice is a word for the tool and a word for the ban, close together on
// one line. Korean names the tool first; English says it either way round.
// The two words being near each other is all that is checked, so a line that
// holds both for unrelated reasons stops the collector as well. The narrower
// conditions below keep the commonest such lines out; `access.test.ts` lists
// them beside the notices.
//
// "허용하지" bans however the sentence ends ("않습니다", "않는다", "아니한다").
// "허용되지" bans only where it ends a clause: "허용되지 않은 접근" and
// "허용되지 않는 시간" describe something else.
const BAN =
  /금지|금합니다|금하며|금함|금한다|불허|허용하지|허용되지\s*(?:않습니다|않으며|않고|않음|않는다|아니합니다|아니한다)/
const TOOLS = [
  /자동(?:화(?:된|한)?)?\s*(?:수단|프로그램|도구|툴|소프트웨어|스크립트|접근|수집)/,
  /자동화(?:된|한)?\s*(?:방법|방식|장치|기술|시스템)/,
  /크롤링|크롤러|스크래핑|스크레이핑|스크래퍼|스크레이퍼|매크로|스파이더/,
  // A robot as a crawler: named as one ("검색 로봇"), or said to be used to
  // reach or collect ("로봇을 이용한 수집", "봇(Bot)을 이용한 접근"). On its
  // own the word is also a product or a service, and "챗봇" and "로봇청소기"
  // only hold it.
  /(?:웹|검색|수집)\s*로봇/,
  /(?<![가-힣])(?:로봇|봇)(?:\([^)]*\))?\s*(?:을|를|등을|이나|및|또는)?\s*(?:이용|사용|활용|통한|통해).{0,20}(?:접근|접속|수집|크롤링|스크래핑)/,
]

// English says the ban before the tool as often as after it.
const BAN_FIRST =
  /\b(?:may not|must not|shall not|do not|agree not to|not permitted to|prohibited from)\b/
// "You may not scrape this site": the verb is the tool.
const SCRAPING =
  /\b(?:scrap(?:e|ing)|crawl(?:ing)?|harvest(?:ing)?|data[- ]min(?:e|ing))\b/
// "You may not use any robot, spider or other automatic device": a verb of
// using or reaching stands before the tool, so "must not share your password
// with bots" is not one. A lone "robot" is a product here too, so only
// "robots" or the head of a list counts.
const USING_A_TOOL =
  /\b(?:us(?:e|ing)|access(?:ed|ing)?|deploy(?:ing)?)\b.{0,60}\b(?:automated|automatic (?:device|means|tool|program|process|system)s?|robots|robot(?=,)|spiders?|scrapers?|crawlers?|bots?)\b/

const NOTICES = [
  ...TOOLS.map(
    (tool) => new RegExp(`(?:${tool.source}).{0,60}(?:${BAN.source})`)
  ),
  /\b(?:automated|scrap(?:e|es|ing|ers?)|crawl(?:s|ing|ers?)?|bots?|robots|spiders?)\b.{0,80}\b(?:prohibited|forbidden|not (?:permitted|allowed)|(?:may|must|shall) not be used)/i,
  new RegExp(`${BAN_FIRST.source}.{0,40}${SCRAPING.source}`, "i"),
  new RegExp(`${BAN_FIRST.source}.{0,40}${USING_A_TOOL.source}`, "i"),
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
