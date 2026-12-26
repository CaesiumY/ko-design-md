export const meta = {
  name: "board-prep-research-design",
  description:
    '보드 준비 조사 설계: 에이전트 하나가 수집 결과의 목록을 읽고 볼 각도와 다시 확인할 "없음" 주장을 파일로 남긴다',
  whenToUse:
    "화면 수집, 문서 사이트 크롤, 파일 목록 세기가 끝난 뒤, 사실 뽑기 전에 한 번 돈다",
  phases: [
    {
      title: "조사 설계",
      detail: "파일 목록을 읽고 각도 목록을 쓴다",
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
    angles: { type: "number" },
    agents: { type: "number" },
    absence_checks: { type: "number" },
    wrote: { type: "string" },
  },
  required: ["angles", "agents", "absence_checks", "wrote"],
}

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자).
// args.problems: 앞 목록이 경로 확인에서 막힌 줄(처음 부를 때는 빈 목록).
const D = args.dir
const BLOCKED = (args.problems ?? []).length
  ? `\n앞서 쓴 목록이 아래 이유로 막혔다. 고쳐서 다시 쓴다:\n${args.problems.map((p) => "- " + p).join("\n")}\n`
  : ""

phase("조사 설계")
return await agent(
  `너는 조사 설계 담당이다. 이 브랜드의 수집 결과를 보고 무엇을 볼지(각도)를 정해 목록을 파일로 남긴다.
각도마다 다른 에이전트 하나(두 번 읽을 각도는 둘)가 그 각도의 파일만 읽고 사실을 뽑는다. 너는 사실을 뽑지 않는다.
${BLOCKED}
입력(모든 경로는 항목별 캐시 ${D} 아래다):
- board-prep/inventory.json: 캐시에 모은 파일의 목록과 크기. 먼저 이것을 읽는다.
- board-prep/collect/done.json: 화면 수집의 완료 표지. 화면 기록(board-prep/collect/*.json)은 여기 done 에 적힌 화면과 폭의 것만 조사 재료다. 그 밖의 기록은 각도에 넣지 않는다.
- board-prep/styles/: 끝난 화면이 받은 스타일시트의 원본. 어느 화면의 것인지는 화면 기록의 stylesheets 칸에 있다. 크기가 커서 통째로 읽지 않는다. hover, 오류, 폭마다 바뀌는 모양처럼 화면 기록에 없는 것을 찾는 각도에만 그 화면의 파일을 넣는다.
- 판단에 필요한 파일은 열어 본다. 다 읽지 않아도 된다. 무엇이 있는지 알 만큼만 본다.

각도 견본(점검표다. 빠뜨리지 않게 돕는 목록이지 고르는 차림표가 아니다):
발행물 본문, 사용 규정, 글꼴, 화면의 색, 화면의 글자, 화면의 모양(반경, 그림자, 간격), 화면의 컴포넌트, 화면별 렌더, 앱 스토어 화면, 말투, 디자인 시스템 흔적, 다크 테마, 로고 후보.

정하는 법:
1. 볼 자료가 없는 각도는 목록에 넣지 않는다(앱이 없으면 앱 스토어 화면 각도는 없다).
2. 견본에 없는 각도라도 이 브랜드의 자료가 보여 주는 것이면 더한다.
3. 자료가 많은 각도는 나눈다. 화면이 여섯이면 화면별 렌더 각도가 여섯이다. 한 각도는 에이전트 하나가 끝까지 읽을 만한 양이어야 한다.
4. 그림을 눈으로 읽어 값을 내는 각도(스크린샷의 색 판독 같은 것)는 서로 보지 않는 두 번 읽기로 둔다. 글과 기계가 센 값을 읽는 각도는 한 번이다.
5. 층(layer)은 자료가 속한 자리의 이름이다(웹, 모바일 웹, 앱, 그룹 CI 처럼). 이 브랜드에 맞게 짓고, 같은 자리는 같은 이름으로 쓴다.
6. board-prep/logo/ 에 파일이 있으면(화면 수집이 페이지의 아이콘과 로고 그림을 받아 둔 곳) 로고 후보 각도가 그 폴더와 board-prep/logo/index.json 을 읽는다. 후보마다 심볼, 워드마크, 앱 아이콘, 웹 아이콘(파비콘, 매니페스트 아이콘, apple-touch-icon) 가운데 무엇인지와 어디서 서빙되었는지를 주장으로 남긴다. 그림을 눈으로 읽는 각도다.
7. 자료를 보고 "없다"고 말할 것 같은 것(다크 테마가 없다, 공개 디자인 시스템이 없다, 전용 글꼴이 없다 같은 것)은 다시 확인할 "없음" 주장으로 적는다. 무엇을 열어 보면 확인되는지 파일을 단다.

Write 로 ${D}/board-prep/research/design-draft.json 에 JSON 하나를 쓴다:
{"angles":[{"id":"소문자, 숫자, 하이픈. 파일 이름이 된다","focus":"이 각도에서 무엇을 찾는지 한두 문장","layer":"층 이름","files":["캐시 기준 상대 경로"],"double_read":false}],"absence_checks":[{"statement":"다시 확인할 없음 주장 한 문장","files":["캐시 기준 상대 경로"]}]}

- files 의 경로는 inventory.json 에 적힌 꼴 그대로(캐시 기준, 슬래시) 쓴다. 폴더 하나를 통째로 줄 때는 그 폴더의 경로를 쓴다. 지어낸 경로를 쓰지 않는다. 스크립트가 모든 경로를 확인하고, 없는 경로가 하나라도 있으면 목록 전체가 막힌다.
- 다시 확인할 것이 없으면 absence_checks 는 빈 목록이다.
- 쓴 파일을 다시 열어 JSON 으로 읽히는지 확인한다.

캐시 밖의 파일은 열지 않는다. 웹을 열지 않는다(볼 자료는 이미 수집한 것 안에 있다).
돌려줄 것: angles(각도 수), agents(뽑기 에이전트 수. 두 번 읽는 각도는 둘로 센다), absence_checks(수), wrote(쓴 파일의 경로).`,
  {
    label: "research-design",
    phase: "조사 설계",
    ...TIER.deep,
    agentType: "board-prep-files",
    schema: RET,
  }
)
