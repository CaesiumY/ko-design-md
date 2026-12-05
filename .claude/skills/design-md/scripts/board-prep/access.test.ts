import { describe, expect, it } from "vitest"
import { accessNotice } from "./access"

// A page that says automated access is forbidden stops the collection where it
// stands (#790). The notice is read from the page's text; the email-harvesting
// refusal nearly every Korean site carries in its footer is about addresses,
// not about opening the page, and does not stop it.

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
    // Email addresses named among other things are not the email refusal.
    "이메일 주소를 포함한 모든 콘텐츠를 자동 수집 프로그램으로 수집하는 것을 금지하며, 무단 수집을 거부합니다.",
    "이메일 주소 수집 및 크롤링을 금지합니다.",
    "이메일 주소가 포함된 콘텐츠가 자동 수집 프로그램으로 수집되는 것을 금지합니다.",
    "Automated collection of email addresses and prices is prohibited.",
    // Something else is collected along with the addresses.
    "이메일 주소를 비롯한 본 사이트의 내용을 자동화된 수단으로 수집하는 것을 금지합니다.",
    "이메일 주소를 비롯해 화면 전체를 자동 프로그램으로 수집하는 것을 금지합니다.",
    "이메일 주소를 비롯하여 본 사이트를 자동화된 프로그램으로 수집하는 것을 금지합니다.",
    // The addresses are one item of a list, however the list is joined.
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
  ])("stops on %s", (sentence) => {
    expect(accessNotice(`머리말\n${sentence}\n꼬리말`)).toBe(sentence)
  })

  it.each([
    "이메일주소 무단수집거부",
    "본 웹사이트에 게시된 이메일 주소가 전자우편 수집 프로그램이나 그 밖의 기술적 장치를 이용하여 무단으로 수집되는 것을 거부합니다.",
    "본 사이트에 게시된 이메일 주소가 전자우편 수집 프로그램이나 그 밖의 기술적 장치를 이용하여 무단으로 수집되는 것을 거부하며",
    "이메일주소 무단수집거부 | 개인정보처리방침 | 이용약관",
    "We never sell your e-mail address; automated collection of e-mail addresses is prohibited.",
    // The same refusal worded as a ban ("금지", "prohibited") is still about
    // addresses, not about opening the page.
    "이메일 자동수집 금지",
    "이메일주소 자동수집 프로그램을 이용한 무단수집을 금지합니다.",
    "본 사이트에 게시된 이메일 주소가 전자우편 자동 수집 프로그램을 이용하여 무단으로 수집되는 것을 금지합니다.",
    "E-mail address harvesting by automated programs is strictly prohibited.",
    // The address as the object, with the means written between.
    "이메일 주소를 자동화된 수단으로 수집하는 것을 금지합니다.",
    "본 사이트의 메일주소를 자동 수집 프로그램으로 수집하는 것을 금지합니다.",
    "메일 주소 자동수집 금지",
    "게시된 이메일 주소를 정보통신망법에 따라 자동 수집하는 것을 금지합니다.",
    "이메일 주소가 자동 수집 프로그램을 이용하여 무단으로 수집되는 것을 금지합니다.",
    // The harvesting program's use is what is banned.
    "이메일 주소 자동 수집 프로그램 사용 금지",
    "이메일 무단 자동수집 금지",
    "본 사이트에 게시된 이메일 주소가 자동 수집 프로그램 등에 의해 무단으로 수집되는 것을 금지합니다.",
    "이메일주소 무단수집을 거부하며, 이메일 자동수집 프로그램 사용을 금지합니다.",
    // One item of a footer row.
    "이용약관 | 개인정보처리방침 | 이메일 자동수집 금지",
    "자동이체 신청은 영업점에서만 가능합니다.",
    "",
  ])("passes %s", (text) => {
    expect(accessNotice(text)).toBeNull()
  })
})
