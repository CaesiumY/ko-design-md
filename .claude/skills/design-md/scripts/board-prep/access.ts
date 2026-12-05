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
// not hide what stands next to it.
//
// What is cut is a closed list of shapes. Between the address and "수집" only
// words for the means may stand (see KO_MEANS); any other word there, such as
// another thing being collected ("이메일 주소를 비롯한 본 사이트의 내용을"),
// leaves the line uncut. So does an address written as one item of a list
// ("콘텐츠 및 이메일 주소의 …", "… 수집 및 화면 수집"), and a harvesting
// program named as the means of something other than collecting ("… 프로그램을
// 이용한 사이트 접근"). A wording the list does not know is therefore judged
// whole, and an email refusal worded in an unknown way stops the collector
// rather than passing.
// The notice patterns themselves are narrow and may miss a notice worded
// otherwise; nothing after the collector reads the page's text, so a missed
// notice is not caught later.

const NOTICES = [
  /(?:자동화된|자동)\s*(?:수단|프로그램|도구|접근|수집).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /(?:크롤링|크롤러|스크래핑|스크레이핑).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /\b(?:automated|scraping|crawling|crawlers?|bots?)\b.{0,80}\b(?:prohibited|forbidden|not (?:permitted|allowed))/i,
]

// The phrase where email addresses are the thing collected. Only the phrase
// is cut, not the word that refuses it.
const BY_AUTOMATED_MEANS =
  "(?:\\s+by\\s+(?:automated\\s+)?(?:programs?|means|tools?|software|bots?))?"
const MEANS_NOUN = "(?:프로그램|도구|장치|소프트웨어)"
// The only words that may stand between the address and "수집": the means
// ("자동화된 수단으로", "전자우편 수집 프로그램이나 그 밖의 기술적 장치를
// 이용하여"), how ("무단으로"), and the law the refusal cites.
const KO_MEANS = [
  "정보통신망\\s*법에\\s*(?:따라|의해|의하여|의거하여|의거)",
  "관(?:련|계)\\s*법령?에\\s*(?:따라|의해|의하여|의거하여|의거)",
  "(?:전자우편|이메일|메일)(?:\\s*주소)?",
  `수집(?=\\s*${MEANS_NOUN})`,
  "자동화된|자동으로|자동|기술적|기계적|그\\s*밖의|기타",
  `수단|방법|${MEANS_NOUN}`,
  "이용하여|이용해|이용한|사용하여|사용해|사용한|통하여|통해|통한",
  "무단으로|무단|불법적으로|불법으로|불법|임의로",
  "이나|또는|및|등|으로|로|을|를",
]
const KO_GAP = `\\s*(?:(?:${KO_MEANS.join("|")})\\s*){0,16}?`
// The email word, not as a later item of a list ("콘텐츠 및 이메일 …") and
// not as the tail of another word ("이메일" is not read as "메일").
const KO_EMAIL =
  "(?<!(?:및|또는|이나|[과와나])\\s*)(?<![가-힣A-Za-z])(?:이메일|전자우편|메일)"
// "수집" as what is done to the addresses: not the first word of "수집
// 프로그램", and not the first item of a list ("수집 및 …").
const KO_COLLECT = `수집(?!\\s*(?:${MEANS_NOUN}|및|또는|이나|[과와]\\s|등(?:의|\\s)))`
const EMAIL_COLLECTION = [
  // "이메일 주소가 … 수집되는 것을", "이메일 주소를 자동화된 수단으로 수집"
  new RegExp(`${KO_EMAIL}\\s*주소[가는이]${KO_GAP}수집되`, "g"),
  new RegExp(`${KO_EMAIL}\\s*주소[를을]${KO_GAP}${KO_COLLECT}`, "g"),
  // "이메일주소 자동수집 프로그램을 이용한 무단수집"
  new RegExp(
    `${KO_EMAIL}\\s*(?:주소)?\\s*(?:자동\\s*)?수집\\s*${MEANS_NOUN}${KO_GAP}${KO_COLLECT}`,
    "g"
  ),
  // "이메일 주소 자동 수집 프로그램 사용 금지": the program's use is what is
  // banned. Not "… 프로그램을 이용한 사이트 접근", where it is the means.
  new RegExp(
    `${KO_EMAIL}\\s*(?:주소)?\\s*(?:자동\\s*)?수집\\s*${MEANS_NOUN}\\s*(?:의|을|를)?\\s*(?:사용|이용)(?![하한해])`,
    "g"
  ),
  // "이메일주소 무단수집", "메일 주소 자동수집", "이메일 주소의 무단 수집"
  new RegExp(
    `(?:${KO_EMAIL}|(?<![A-Za-z])e-?mail)\\s*(?:주소)?\\s*(?:의|를|을|에\\s*대한)?\\s*(?:무단|자동|불법)?\\s*${KO_COLLECT}`,
    "gi"
  ),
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
