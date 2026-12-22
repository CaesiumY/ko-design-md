import { describe, expect, it } from "vitest"
import { installNotice } from "./install"

// A page whose text asks the visitor to install a security program shows the
// installer's prompt, not the brand's screen, so its record is kept out of the
// brand's values. A link or a menu label that only names the programs is not
// such a prompt: bank footers carry one on every page.

describe("board-prep install notice", () => {
  it.each([
    "안전한 금융거래를 위해 보안프로그램을 설치해 주십시오.",
    "보안 프로그램 설치가 필요합니다.",
    "필수 보안프로그램이 설치되어 있지 않습니다.",
    "키보드 보안 프로그램이 설치되지 않았습니다. 설치 후 이용해 주세요.",
    "원활한 서비스 이용을 위해 아래 프로그램을 설치하신 후 이용하시기 바랍니다.",
    "TouchEn nxKey 를 설치해 주세요",
    "통합설치 프로그램을 내려받아 설치하십시오.",
    "Please install the security program to continue.",
    "보안프로그램 설치가 필요하며 설치 후 다시 접속해 주세요",
    "보안 모듈이 설치되어있지 않습니다",
  ])("finds the prompt in %s", (line) => {
    expect(installNotice(`홈\n${line}\n고객센터`)).toBe(line)
  })

  it.each([
    "보안프로그램 설치",
    "보안센터 | 보안프로그램 설치 안내 | 개인정보처리방침",
    "공동인증서 발급, 보안프로그램 다운로드",
    "앱을 설치하면 더 편리합니다",
    "KB스타뱅킹 앱 설치하기",
    "설치형 가구 할인전",
    "Please install our app for a better experience.",
    "공인인증서 설치 필요 없이 간편하게 송금하세요",
    "별도 프로그램 설치가 필요 없어요",
    "보안프로그램 설치가 필요하지 않습니다",
    "보안 프로그램이 설치되어 있지 않아도 이용할 수 있어요",
    "키보드 보안이 설치되지 않아도 됩니다",
  ])("lets by %s", (line) => {
    expect(installNotice(line)).toBeNull()
  })

  it("names the first prompting line", () => {
    expect(
      installNotice(
        "보안프로그램을 설치해 주세요.\n프로그램 설치가 필요합니다."
      )
    ).toBe("보안프로그램을 설치해 주세요.")
  })
})
