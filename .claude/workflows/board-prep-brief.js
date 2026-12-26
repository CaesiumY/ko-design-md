export const meta = {
  name: "board-prep-brief",
  description:
    "보드 준비 보드 명세: 에이전트 하나가 값 정본(조사 리포트가 있으면 함께)을 보고 결정 후보, 보드 명세, 장 목록을 쓴다",
  whenToUse:
    "값 정본(board-prep/ledger/tokens.json)이 기계 대조를 통과한 뒤, 아트보드를 그리기 전에 한 번 돈다",
  phases: [
    {
      title: "보드 명세",
      detail: "결정 후보와 보드 명세와 장 목록을 쓴다",
      model: "opus",
    },
  ],
}

// 등급 표. 모든 agent 호출이 이 이름으로 받는다. 글자로 박은 모델 이름을 두지 않는다.
// 값은 src/lib/workflow-tiers.ts 의 WORKFLOW_TIERS 와 같아야 한다(배선 테스트가 본다).
const TIER = {
  probe: { model: "haiku", effort: "low" },
  read_low: { model: "sonnet", effort: "low" },
  read: { model: "sonnet", effort: "medium" },
  judge: { model: "opus", effort: "medium" },
  deep: { model: "opus", effort: "high" },
}

const RET = {
  type: "object",
  properties: {
    decisions: { type: "number" },
    boards: { type: "number" },
    judge_boards: { type: "number" },
    check_last_line: { type: "string" },
  },
  required: ["decisions", "boards", "judge_boards", "check_last_line"],
}

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자). args.repo: 저장소 루트의 절대 경로.
// args.report: 조사 리포트의 캐시 기준 경로. 없으면 빈 글.
const D = args.dir
const R = args.repo
const check = `cd "${R}" && pnpm board-prep:board-list --cache "${D}"`

phase("보드 명세")
return await agent(
  `너는 디자인 보드의 명세 담당이다. 값 정본을 보고 사용자가 정할 갈림길(결정 후보)과 보드에 그릴 장의 목록과 장마다의 명세를 쓴다.
장마다 다른 에이전트가 네 명세만 보고 아트보드 한 장을 그린다. 너는 아트보드를 그리지 않는다.

먼저 읽는다(모든 캐시 경로는 항목별 캐시 ${D} 아래다):
- ${D}/board-prep/ledger/tokens.json: 값 정본. 보드에 실리는 모든 값의 정본이다. 전부 읽는다(길면 나누어 읽는다).
- ${D}/board-prep/collect/done.json: 화면 수집의 완료 표지. done 에 적힌 화면(name)마다 화면 재현 장이 하나 있어야 한다. set_aside 의 화면은 보드에 싣지 않는다.
${args.report ? "- " + D + "/" + args.report + ": 조사 리포트. 값 정본에 없는 사실(말투, 결정의 근거)을 볼 때 쓴다.\n" : ""}- ${R}/.claude/skills/design-md/references/board-prep-board.md 의 「아트보드 형식」 절: 아트보드가 지킬 형식. 명세가 이 형식과 어긋나지 않게 쓴다.
- ${R}/.claude/skills/design-md/board-prep/templates/artboard-author-and-revise.md 의 「보드 명세가 갖출 절」: 명세의 절 번호와 결정 후보 파일의 꼴.
- ${D}/usage-terms.json 은 이용 조건 기록이다. answer.without 에 든 대상은 사용자가 빼고 이어 가기로 한 것이다. "그림"이 있으면 어느 장에도 화면 캡처를 쓸 그림으로 지목하지 않고, "문장"이 있으면 브랜드 문구를 그대로 싣지 않는다. 조건부 행은 quote 의 조건을 결정의 선택지에 적는다.
- 정책: ${R}/.claude/rules/catalog.md, ${R}/.claude/skills/design-md/SKILL.md. 결정의 선택지마다 정책 판정을 단다.

쓴다(셋 다 ${D}/board-prep/board-brief/ 아래. 그 밖에는 아무것도 쓰지 않는다):

1. ${D}/board-prep/board-brief/decisions.json: 결정 후보. 위 틀의 꼴 그대로({"decisions": [...], "stop_conditions": [...]}).
   - 결정마다 선택지가 둘 이상이고(아래 logo 결정은 하나여도 된다) recommendation 은 그 가운데 하나의 key 다. 질문은 사용자가 화면에서 겪는 장면으로 쓴다(대표색, 다크 지원처럼).
   - policy 는 "허용", "정책 위반", "정책이 말하지 않음" 가운데 하나. 정책 위반인 선택지도 숨기지 않고 그대로 둔다. policy_basis 에 정책 파일과 그 문장 요지를 적는다.
   - evidence_ids 는 값 정본의 key 나 근거 id 다. 지어내지 않는다.
   - ${D}/board-prep/logo/deferred.json 이 있으면 로고를 이 표에서 고른다. id 가 "logo" 인 결정을 넣고, 선택지마다 file 칸에 ${D}/board-prep/logo/index.json 이 적은 후보 파일의 경로(캐시 기준, 그 파일에 적힌 꼴 그대로)를 단다. 후보가 하나뿐이면 선택지도 하나다. 어느 후보가 심볼인지, 워드마크인지, 앱 아이콘인지는 로고 각도의 주장을 보고, 정책 판정은 SKILL.md 의 Logo candidates 단락(심볼 먼저, 웹 아이콘만 있으면 앱 아이콘 예외, 워드마크는 앱 아이콘도 없을 때만 경고와 함께, 자르거나 색을 바꾼 그림은 정책 위반)대로 단다.

2. ${D}/board-prep/board-brief/boards.json: 장 목록. 캔버스의 줄 순서대로 적는다.
   {"title": "<브랜드 이름> 디자인 보드", "intro": "Main 옆 메모. 보드가 무엇인지, 값 옆 표지의 뜻, 결정할 것을 모은 장이 어디인지 여섯 줄 안팎", "rows": [{"title": "줄 제목(장이 둘 이상인 줄만)", "boards": [{"name": "파일 이름에서 .dc.html 을 뗀 것(영문자, 숫자, -, _)", "n": 1, "title": "장 제목", "kind": "종류", "tier": "등급", "screen": "화면 재현 장만. done.json 의 name", "is_interactive": false}]}]}
   - 첫 줄은 kind "main" 인 Main 한 장뿐이다.
   - 고정 장(kind 하나에 한 장씩, 빠짐없이): main(대표), published(발행값), observed-colors(관측한 색), typography(글자), shape(모양), components(컴포넌트), voice(말투), decisions(결정), captures(캡처), logo(로고).
   - 브랜드별 장: done.json 의 화면마다 kind "screen" 한 장(폭이 여럿이면 한 장에 함께). 그 밖에 이 브랜드에 꼭 필요한 장이 있으면 kind "extra" 로 더한다.
   - tier: screen, components, decisions 는 "judge", 나머지는 "read". 그리는 에이전트와 고치는 에이전트가 이 열을 읽는다.
   - 값이 하나도 없는 고정 장도 빼지 않는다. 그 장은 "없음"과 무엇을 보았는지를 보이는 장이 된다.

3. ${D}/board-prep/board-brief/brief.md: 보드 명세. 위 틀의 절 (1)~(7)을 그 번호로 쓴다.
   - (2) 표지 어휘: 발행, 관측(미발행), 스크린샷 판독, (보드 명명), (가정), 미확인. 보드가 지은 이름에는 (보드 명명), 값 정본에 없는데 보드가 정해 그린 값에는 (가정)을 단다고 적는다.
   - (3) 보드 장식 색 허용 목록은 중립 회색 계열로 정한다. 브랜드 색을 보드 장식에 쓰지 않는다.
   - (4) 대체 서체는 구글 폰트에서 고른다. 브랜드가 서빙하는 폰트 파일은 보드에 걸지 않는다.
   - (5) 장마다 "### N. 이름.dc.html" 제목 아래 등급, 권장 크기(폭 1440 기본), 말하려는 것 한 문장, 구획별 내용(쓸 값은 값 정본의 key 로 지목), 쓸 그림, 동작, 하지 말 것. boards.json 의 장과 이름, 번호, 등급이 같아야 한다.
   - (6) 공통 금지에 틀의 목록을 빠짐없이 싣는다.

쓴 뒤 Bash 로 실행한다: ${check}
BLOCK 줄이 있으면 그 줄이 말하는 대로 boards.json 이나 decisions.json 을 고치고 다시 돌린다(최대 3번). 통과하면 같은 폴더에 artboards.json 과 layout.json 이 생긴다.
한국어로 쓰고 가운뎃점 문자를 쓰지 않는다. 웹, 내장 브라우저는 열지 않는다. 값 정본은 고치지 않는다.
돌려줄 것: decisions(결정 수), boards(장 수), judge_boards(판단 등급 장 수), check_last_line(마지막 실행의 마지막 출력 줄).`,
  {
    label: "board-brief",
    phase: "보드 명세",
    ...TIER.deep,
    agentType: "board-prep-files",
    schema: RET,
  }
)
