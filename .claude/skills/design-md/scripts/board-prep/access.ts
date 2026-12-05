// Board prep (#790): a notice on the page forbidding automated access. When
// one is found the collector stops where it stands, as robots.txt stops it
// before a page is opened.
//
// Read line by line from the page's visible text. The refusal of email
// address harvesting that nearly every Korean site carries in its footer
// ("이메일주소 무단수집거부") is about addresses, not about opening the page,
// whether it ends in "거부" or "금지". So a sentence that is about collecting
// email addresses and nothing else is set aside, and the rest of the line is
// judged. A terms paragraph comes out of innerText as one line, so only the
// sentence is set aside, never the line.
//
// "Nothing else" is decided by a closed word list: a sentence is set aside
// only when it names email and every word in it is on the list (the address,
// collecting, the means, the refusal). One word from outside, such as another
// thing collected ("콘텐츠, 이메일 주소를 …", "… and prices") or something
// other than collecting ("… 프로그램을 이용한 사이트 접근"), keeps the whole
// sentence in. So an email refusal worded with a word the list does not know
// stops the collector rather than passing.
// The notice patterns themselves are narrow and may miss a notice worded
// otherwise; nothing after the collector reads the page's text, so a missed
// notice is not caught later.

const NOTICES = [
  /(?:자동화된|자동)\s*(?:수단|프로그램|도구|접근|수집).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /(?:크롤링|크롤러|스크래핑|스크레이핑).{0,60}(?:금지|금합니다|금하며|불허|허용하지)/,
  /\b(?:automated|scraping|crawling|crawlers?|bots?)\b.{0,80}\b(?:prohibited|forbidden|not (?:permitted|allowed))/i,
]

// Where one sentence ends, and one item of a footer row ("이용약관 | …").
// Not a comma or a slash: those also join the things a notice lists.
const SENTENCE_END = /[.。!?;|]+/

const EMAIL = /이메일|전자우편|메일|e-?mail/i
const EMAIL_NEXT = "(?=이메일|전자우편|메일|e-?mail)"

// Word groups that count only in this shape.
const PHRASES = [
  // The site, only as where the addresses are: "본 사이트에 게시된 이메일 …".
  `(?:(?:본|당)\\s*)?(?:웹\\s*)?(?:사이트|홈페이지)(?:에서|에|의)\\s*(?:(?:게시된|게재된|기재된|공개된|있는)\\s*)?${EMAIL_NEXT}`,
  `(?:게시된|게재된|기재된|공개된)\\s*${EMAIL_NEXT}`,
  // A second clause, only when it starts with the addresses again.
  `(?:하며|하고),?\\s*${EMAIL_NEXT}`,
  // The means, as the refusal lists them: "프로그램이나 그 밖의 기술적 장치".
  "(?:프로그램|도구|장치|소프트웨어)(?:이나|\\s*또는|\\s*및)\\s*(?:그\\s*밖의|기타)",
  "(?:프로그램|도구|장치|소프트웨어|수단|방법)\\s*등",
  // The law the refusal cites.
  "(?:정보통신망\\s*법|관(?:련|계)\\s*법령?)에\\s*(?:따라|의해|의하여|의거하여|의거)",
  "에\\s*(?:의해|의하여)",
  "허용하지\\s*않습니다",
  "e-?mail",
]
// Longest first: the reader takes the first word that fits and does not go
// back, so "이메일" must be tried before "이".
const WORDS = [
  ...["이메일", "전자우편", "메일", "주소"],
  ...["무단", "불법적", "불법", "임의", "자동화된", "자동", "기술적", "기계적"],
  ...["수집", "수단", "방법", "프로그램", "도구", "장치", "소프트웨어"],
  ...["이용하여", "이용해", "이용한", "이용", "사용하여", "사용해", "사용한"],
  ...["사용", "통하여", "통해", "통한", "행위", "것"],
  ...["금지", "금합니다", "거부", "불허", "엄격히", "절대"],
  ...["으로", "합니다", "됩니다", "되는", "하는"],
  ...["을", "를", "이", "가", "은", "는", "의", "도", "로"],
].sort((a, b) => b.length - a.length)
// No "and" or "or": they join the things a notice lists.
const ENGLISH = [
  ...["the", "automated", "automatic", "unauthorized", "unauthorised"],
  ...["harvesting", "collection", "collecting", "gathering", "of"],
  ...["addresses", "address", "by", "using", "programs", "program", "means"],
  ...["tools", "tool", "software", "bots", "bot", "is", "are", "strictly"],
  ...["prohibited", "forbidden", "not", "permitted", "allowed"],
]
const LISTED = new RegExp(
  `(?:[\\s'"“”‘’()\\[\\]]+|${PHRASES.join("|")}|${WORDS.join("|")}|\\b(?:${ENGLISH.join("|")})\\b)`,
  "iy"
)

/** True when `sentence` names email and is made only of the listed words. */
function onlyAboutEmailCollection(sentence: string): boolean {
  if (!EMAIL.test(sentence)) return false
  let at = 0
  while (at < sentence.length) {
    LISTED.lastIndex = at
    const word = LISTED.exec(sentence)
    if (word === null || word[0] === "") return false
    at += word[0].length
  }
  return true
}

const forbids = (text: string) => NOTICES.some((notice) => notice.test(text))

/** The first line of `text` that forbids automated access, or null. */
export function accessNotice(text: string): string | null {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!forbids(line)) continue
    const rest = line
      .split(SENTENCE_END)
      .filter((sentence) => !onlyAboutEmailCollection(sentence))
      .join(". ")
    if (forbids(rest)) return line
  }
  return null
}
