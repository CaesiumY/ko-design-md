import { describe, expect, it } from "vitest"
import { accessNotice } from "./access"

// A page that says automated access is forbidden stops the collection where it
// stands (#790). The notice is read from the page's text. The email-harvesting
// refusal in a Korean site's footer is about addresses, not about opening the
// page: its usual wording matches no notice, and its "금지" variant is set
// aside only as a label standing alone, a few fixed words long. Anything
// longer is prose and is judged as written.

describe("board-prep access notice", () => {
  it.each([
    "본 사이트는 자동화된 수단을 이용한 접근 및 정보 수집을 금지합니다.",
    "크롤링, 스크래핑 등 자동 수집 행위를 금합니다.",
    "Automated access to this site is prohibited.",
    "Scraping or crawling this website is not permitted.",
    // An email word on the same line does not hide the notice beside it.
    "본 사이트의 콘텐츠를 크롤링 등 자동화된 수단으로 수집하는 것을 금지하며, 이메일 주소의 무단 수집도 거부합니다.",
    "Automated access, including scraping of pages and e-mail addresses, is prohibited.",
    "본 사이트를 자동화된 수단으로 접근하는 것을 금지하며, 이메일 주소의 무단 수집도 거부합니다.",
    // Email addresses named among other things, however the list is joined.
    "이메일 주소를 포함한 모든 콘텐츠를 자동 수집 프로그램으로 수집하는 것을 금지하며, 무단 수집을 거부합니다.",
    "이메일 주소 수집 및 크롤링을 금지합니다.",
    "이메일 주소가 포함된 콘텐츠가 자동 수집 프로그램으로 수집되는 것을 금지합니다.",
    "Automated collection of email addresses and prices is prohibited.",
    "이메일 주소를 비롯한 본 사이트의 내용을 자동화된 수단으로 수집하는 것을 금지합니다.",
    "이메일 주소를 비롯해 화면 전체를 자동 프로그램으로 수집하는 것을 금지합니다.",
    "이메일 주소를 비롯하여 본 사이트를 자동화된 프로그램으로 수집하는 것을 금지합니다.",
    "콘텐츠 및 이메일 주소의 자동 수집을 금지합니다.",
    "이메일 자동 수집 및 화면 수집을 금지합니다.",
    "본 사이트의 콘텐츠, 이메일 주소를 자동화된 수단으로 수집하는 것을 금지합니다.",
    "본 사이트의 콘텐츠·이메일 주소를 자동화된 수단으로 수집하는 것을 금지합니다.",
    "본 사이트의 콘텐츠/이메일 주소를 자동화된 수단으로 수집하는 것을 금지합니다.",
    "본 사이트의 콘텐츠 혹은 이메일 주소를 자동화된 수단으로 수집하는 것을 금지합니다.",
    "본 사이트의 게시물 그리고 이메일 주소를 자동 수집 프로그램으로 수집하는 것을 금지합니다.",
    "The automated collection of email addresses from this site, or of any other content, is prohibited.",
    "Automated collection of email addresses as well as any site content is prohibited.",
    "Automated collection of email addresses (or any other data) is prohibited.",
    "Automated collection of email addresses/content is prohibited.",
    // What is banned is access, or more than the collecting of addresses.
    "메일 자동 수집 프로그램을 이용한 사이트 접근을 금지합니다.",
    "이메일 주소 자동 수집 프로그램 이용을 통한 사이트 접근을 금지합니다.",
    "이메일 주소를 자동화된 수단으로 수집하거나 본 사이트의 정보를 수집하는 것을 금지합니다.",
    "이메일 주소 수집을 거부하며, 자동화된 수단의 이용을 금지합니다.",
    "본 사이트를 크롤링하며 이메일 주소를 자동화된 수단으로 수집하는 것을 금지합니다.",
    // A ban on the whole site joined to the email refusal.
    "자동화된 프로그램 사용을 금지하며 이메일 주소 무단 수집을 거부합니다.",
    "자동 수집을 금지하며 이메일 무단 수집도 거부합니다.",
    "자동화된 프로그램 사용을 금지합니다 이메일 무단 수집도 거부합니다",
    "자동화된 수단 이용 금지 (이메일 주소 무단수집 거부)",
    "Automated access (incl. e-mail harvesting) is prohibited.",
    "Automated tools (e.g. e-mail harvesting tools) are not permitted.",
    "이것을 자동화된 도구로 수집하는 것을 금지합니다 이메일도",
    // "자동화" without "된", and the other names the tools go by.
    "자동화 프로그램을 이용하여 정보를 수집하는 행위를 금지합니다",
    "자동화 도구를 사용한 무단 접근을 금지합니다",
    "매크로 프로그램을 이용한 예매를 금지합니다.",
    "검색 로봇, 스파이더 등을 이용한 정보 수집을 금지합니다.",
    "Use of robots, spiders or scrapers is strictly prohibited.",
    "You may not scrape this site; doing so is prohibited.",
    "자동화된 방법으로 접근하는 것을 금지합니다",
    "자동화된 방식으로 수집하는 행위는 금지",
    "자동화된 수단을 이용한 접근은 허용되지 않습니다.",
    // The plain style terms are written in.
    "자동화된 수단을 이용한 접근을 허용하지 않는다.",
    "자동화된 수단을 이용한 접근을 허용하지 아니한다.",
    "자동화된 수단을 이용한 접근을 허용하지 않을 수 있습니다.",
    "자동화된 수단을 이용한 접근은 허용되지 않는다.",
    "자동화된 수단을 이용한 접근을 금한다.",
    "로봇을 이용한 무단 수집을 금지합니다",
    "봇(Bot)을 이용한 접근은 금지됩니다",
    // The ban said first, the tools after it.
    "You may not use any robot, spider or other automatic device to access the site.",
    "This site must not be accessed by bots.",
    "Do not use robots or scrapers.",
    "Automated bots may not be used to book tickets.",
    // The label beside a notice, in one footer row.
    "이메일 자동수집 금지 | 본 사이트의 크롤링을 금지합니다",
  ])("stops on %s", (sentence) => {
    expect(accessNotice(`머리말\n${sentence}\n꼬리말`)).toBe(sentence)
  })

  // Prose is not taken apart: a sentence that only bans the harvesting of
  // addresses but spells out the means or the object stops the collector as
  // well. A wrong stop is told to the user; a wrong pass would not be seen by
  // anyone.
  it.each([
    "이메일 주소를 자동화된 수단으로 수집하는 것을 금지합니다.",
    "이메일주소 자동수집 프로그램을 이용한 무단수집을 금지합니다.",
    "본 웹사이트에 게시된 이메일 주소가 전자우편 자동수집 프로그램이나 그 밖의 기술적 장치를 이용하여 무단으로 수집되는 것을 금지하며, 이를 위반시 정보통신망법에 의해 형사 처벌됨을 유념하시기 바랍니다.",
    "E-mail address harvesting by automated programs is strictly prohibited.",
    // The label in a row split by something other than "|".
    "이용약관 / 개인정보처리방침 / 이메일 자동수집 금지",
    "이메일 자동 수집 금지 · 개인정보처리방침 · 이용약관",
  ])("stops on an email refusal written as %s", (sentence) => {
    expect(accessNotice(sentence)).toBe(sentence)
  })

  it.each([
    // The usual wording has no word a notice starts with.
    "이메일주소 무단수집거부",
    "본 웹사이트에 게시된 이메일 주소가 전자우편 수집 프로그램이나 그 밖의 기술적 장치를 이용하여 무단으로 수집되는 것을 거부하며, 이를 위반시 정보통신망법에 의해 형사 처벌됨을 유념하시기 바랍니다.",
    "본 사이트에 게시된 이메일 주소가 전자우편 수집 프로그램이나 그 밖의 기술적 장치를 이용하여 무단으로 수집되는 것을 거부하며",
    "이메일주소 무단수집거부 | 개인정보처리방침 | 이용약관",
    // The same refusal worded as a ban, as a label standing alone.
    "이메일 자동수집 금지",
    "메일 주소 자동수집 금지",
    "이메일 무단 자동수집 금지",
    "이메일주소 자동수집을 금지합니다.",
    "이메일 주소 자동 수집 프로그램 사용 금지",
    "이용약관 | 개인정보처리방침 | 이메일 자동수집 금지",
    "자동이체 신청은 영업점에서만 가능합니다.",
    // A robot that is a product, not a crawler.
    "로봇청소기 물걸레에 세제를 쓰는 것은 금지합니다.",
    "로봇청소기를 사용할 때 물걸레에 세제를 쓰는 것은 금지합니다.",
    // Words that only hold a tool's name inside them.
    "챗봇을 이용한 상담은 평일에만 가능하며 주말 상담은 허용하지 않습니다.",
    "자바스크립트를 허용하지 않으면 일부 기능을 쓸 수 없습니다.",
    "You must not leave the robot vacuum unattended near stairs.",
    "You must not leave the robot, charger or cable on the stairs.",
    // A tool word and a ban word on one line that have nothing to do with
    // each other.
    "자동 접근 방지 문자를 입력하세요. 허용되지 않은 접근은 차단됩니다.",
    "AI 봇을 통해 상담하세요. 상담원 연결이 허용되지 않는 시간이 있습니다.",
    "로봇을 이용한 배송 서비스, 반려동물 반입은 금지됩니다.",
    "You must not share your password with bots.",
    "You may not return items purchased through automated kiosks.",
    "Gift cards may not be redeemed with automated teller machines.",
    "Orders must not exceed 10 items; automated emails will confirm.",
    "Our automation tools make it easy; prohibited items are listed here.",
    "",
  ])("passes %s", (text) => {
    expect(accessNotice(text)).toBeNull()
  })
})
