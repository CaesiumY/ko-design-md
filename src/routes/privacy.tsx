import { createFileRoute } from "@tanstack/react-router"
import { buildStaticPageSeo } from "@/lib/seo"
import { GITHUB_REPO_URL } from "@/lib/site-config"
import { ExternalLink, Section, StaticPage } from "./-static-page"

const DESCRIPTION =
  "getdesign.kr 은 계정도 로그인도 폼도 없습니다. 이 문서는 사이트가 무엇을 수집하지 않는지, 그리고 페이지를 열거나 복사, 내려받기 버튼을 누를 때 어떤 외부 요청이 나가는지를 설명합니다."

export const Route = createFileRoute("/privacy")({
  head: () =>
    buildStaticPageSeo({
      path: "/privacy",
      title: "개인정보 처리방침",
      description: DESCRIPTION,
    }),
  component: PrivacyPage,
})

function PrivacyPage() {
  return (
    <StaticPage eyebrow="PRIVACY" title="개인정보 처리방침">
      <Section heading="수집하지 않는 것">
        <p>
          이 사이트에는 계정도, 로그인도, 입력 폼도 없습니다.
          이름·이메일·전화번호 같은 개인정보를 받는 자리가 아예 없으므로
          수집하지 않습니다. 결제 수단을 다루지 않고, 광고 네트워크나 리타게팅
          픽셀을 심지 않으며, 방문자를 식별하는 쿠키를 설정하지 않습니다.
        </p>
        {/* 검색어가 "어디에도 남지 않는다"고 쓰지 않는다. `?q=` 는 URL 의 일부라
            그 주소로 직접 들어오거나 새로고침하면 서버 로그와 브라우저 방문
            기록에 남는다. 개인정보 문서의 절대 표현은 지킬 수 있는 범위로만 쓴다. */}
        <p>
          카테고리 필터, 검색어, 정렬은 주소창의{" "}
          <code className="font-mono">?cat=</code>,{" "}
          <code className="font-mono">?q=</code>,{" "}
          <code className="font-mono">?sort=</code> 에 담깁니다. 이 값을 따로
          수집하거나 저장하지 않고, 분석 도구에 보내는 주소에서는 지우며, 다른
          사이트로도 보내지 않습니다.
        </p>
        <p>
          다만 URL 의 일부이므로, 그 주소로 직접 들어오거나 새로고침하면 요청에
          함께 실리고, 그 화면에서 이 사이트의 서버로 가는 다른 요청에도
          브라우저가 보던 주소로 붙여 보냅니다. 그래서 아래에 적은 서버 로그에
          남을 수 있고, 브라우저 방문 기록에도 남습니다. 검색창은 브랜드 이름을
          찾는 용도이니 민감한 내용을 입력하지 마세요.
        </p>
      </Section>

      <Section heading="사이트를 쓰면 나가는 요청">
        <p>
          정직하게 말하면, 아무것도 나가지 않는 것은 아닙니다. 네 가지가
          있습니다.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>호스팅(Vercel).</strong> 사이트가 Vercel 에서 서빙되므로,
            다른 웹사이트와 마찬가지로 요청이 서버 로그에
            남습니다(IP·User-Agent·요청 경로 등). 이 로그는 Vercel 이 보유하며
            이 프로젝트가 따로 내려받거나 보관하지 않습니다.
          </li>
          <li>
            {/* 여기 적힌 범위가 코드가 보내는 범위보다 좁으면 안 된다. 커스텀
                이벤트는 복사할 때 `useCopyFeedback` 이, 다운로드할 때
                `DownloadButton` 이 `track()` 으로 보낸다. 복사 버튼
                종류(`CopySurface`)나 이벤트, 속성을 늘리면 이 문단도 함께 고칠 것.
                `-privacy-tracked-events.test.ts` 는 `track` 을 import 하는 파일의
                목록이 바뀔 때만 알린다. */}
            <strong>Vercel Analytics.</strong> 어떤 항목이 읽히는지 파악하기
            위해 페이지뷰를 집계합니다. 또 복사 버튼을 누르면 어떤 버튼이었는지
            (DESIGN.md 전체·토큰 사이드카·색상 토큰·스킬 설치 명령)와, 항목
            페이지에서 누른 경우 그 항목의 슬러그를 이벤트로 보냅니다. 복사한
            내용 자체는 보내지 않습니다. 항목 페이지에서 DESIGN.md 를 내려받을
            때도 그 항목의 슬러그를 이벤트로 보냅니다. 쿠키를 쓰지 않고 개인을
            식별하지 않는 방식입니다.
          </li>
          <li>
            <strong>조회수.</strong> 항목 상세 페이지를 열면 브라우저가 이
            사이트의 서버에 알리고, 서버는 그 항목의 조회수를 1 올립니다. 숫자는
            이 프로젝트가 관리하는 저장소(Upstash Redis)에 항목별 합계로만
            쌓입니다. 누가 열었는지는 구별하지 않으며, IP 주소를 비롯한 방문자
            정보를 저장소에 보내거나 저장하지 않습니다. 홈 목록의 숫자도
            브라우저가 이 사이트의 서버에서 받습니다.
          </li>
          <li>
            <strong>프리뷰의 글꼴.</strong> 항목 상세 페이지의 프리뷰는 글꼴을
            글꼴 배포 서비스(jsDelivr, Google Fonts)나 그 브랜드의 서버에서
            받습니다. 그때 브라우저가 그 서버에 직접 요청하므로 IP 주소와
            User-Agent 가 전달됩니다.
          </li>
        </ul>
      </Section>

      <Section heading="브라우저에 남는 것">
        <p>
          프리뷰의 라이트/다크 전환 같은 화면 상태는 브라우저 안에만 저장되며
          서버로 전송되지 않습니다. 브라우저 저장소를 비우면 함께 사라집니다.
        </p>
      </Section>

      <Section heading="문서 바깥의 링크">
        <p>
          각 항목은 공개 출처를 인용하고 그 URL 로 링크합니다. 그 링크를
          따라가면 해당 사이트의 방침이 적용되며, 이 문서가 미치지 않습니다.
        </p>
      </Section>

      <Section heading="변경과 문의">
        <p>
          이 문서가 바뀌면 저장소 커밋 기록에 남습니다. 내용에 대한 질문이나
          정정 요청은{" "}
          <ExternalLink href={`${GITHUB_REPO_URL}/issues`}>
            GitHub 이슈
          </ExternalLink>{" "}
          로 보내 주세요.
        </p>
      </Section>
    </StaticPage>
  )
}
