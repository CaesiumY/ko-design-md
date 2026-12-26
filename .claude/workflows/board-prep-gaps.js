export const meta = {
  name: "board-prep-gaps",
  description:
    "보드 준비 빈 곳 점검: 에이전트 하나가 한 라운드의 채택 표와 뽑기 담당이 남긴 더 볼 것을 읽고 다음 라운드의 일감 목록을 파일로 남긴다",
  whenToUse:
    "라운드마다 합치기와 채택이 끝난 뒤 한 번 돈다. 다음 라운드를 돌지는 이 목록을 읽는 스크립트가 정한다",
  phases: [
    {
      title: "빈 곳 점검",
      detail: "채택 표와 더 볼 것을 읽고 일감 목록을 쓴다",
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
    tasks: { type: "number" },
    urls: { type: "number" },
    wrote: { type: "string" },
  },
  required: ["tasks", "urls", "wrote"],
}

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자). args.round: 방금 채택이 끝난 라운드 번호.
// args.problems: 앞 목록이 경로 확인에서 막힌 줄(처음 부를 때는 빈 목록).
const D = args.dir
const R = `board-prep/research/round-${args.round}`
const BLOCKED = (args.problems ?? []).length
  ? `\n앞서 쓴 목록이 아래 이유로 막혔다. 고쳐서 다시 쓴다:\n${args.problems.map((p) => "- " + p).join("\n")}\n`
  : ""

phase("빈 곳 점검")
return await agent(
  `너는 빈 곳 점검 담당이다. 라운드 ${args.round} 의 조사 결과를 읽고, 아직 보지 않았거나 덜 본 것을 다음 라운드의 일감으로 정해 목록을 파일로 남긴다.
일감 하나는 사실 뽑기 담당 하나(두 번 읽을 일감은 둘)가 그 파일만 읽고 사실을 뽑는 각도다. 너는 사실을 뽑지 않는다. 다음 라운드를 돌지는 네 목록을 읽는 스크립트가 정한다.
${BLOCKED}
입력(모든 경로는 항목별 캐시 ${D} 아래다):
- ${R}/adopted.json: 이 라운드의 채택 표. 미확인과 반증이 된 사실, 정정이 많았던 곳이 빈 곳의 후보다.
- ${R}/claims/*.json: 뽑기 담당이 남긴 주장 파일. 각 파일의 more_to_see 가 맡은 각도 밖에서 본 것("밖")과 열지 못한 파일("못 염")이다.
- board-prep/research/design.json 과 board-prep/research/round-*/angles.json: 지금까지 돈 각도. 이미 본 것을 다시 일감으로 내지 않는다. 같은 id, 또는 같은 층과 같은 파일과 같은 찾을 것은 스크립트가 이미 본 것으로 빼 버린다.
- board-prep/inventory.json: 캐시에 모은 파일의 목록. board-prep/collect/done.json: 끝난 화면 기록의 목록.
- board-prep/styles/: 끝난 화면이 받은 스타일시트의 원본. 화면 기록의 stylesheets 칸이 어느 화면의 것인지 말한다. 화면 기록에 없는 모양(hover, 오류, 폭마다 바뀌는 것)이 빈 곳이면 그 파일을 일감의 files 에 넣는다. 통째로 읽지 않는다.

정하는 법:
1. 일감은 이미 수집한 자료 안에서 정한다. 그 일감의 파일을 inventory.json 에 적힌 꼴 그대로(캐시 기준, 슬래시) 적는다. 화면 기록은 done.json 에 적힌 것만 쓴다.
2. 아직 수집하지 않은 공개 화면이 꼭 필요하면 그 주소를 urls 에 적는다. 너는 그 주소를 열지 않는다. 메인 대화가 수집 스크립트를 돌린 뒤 그 기록이 일감의 파일로 더해진다. 로그인해야 보이는 화면, 문서 사이트, 내려받을 파일의 주소는 적지 않는다.
3. 볼 자료가 없는 빈 곳은 일감으로 내지 않는다.
4. 그림을 눈으로 읽어 값을 내는 일감은 double_read 를 true 로 둔다.
5. 새로 볼 것이 없으면 tasks 는 빈 목록이다. 일감을 지어내 채우지 않는다.

Write 로 ${D}/${R}/gaps-draft.json 에 JSON 하나를 쓴다:
{"tasks":[{"id":"소문자, 숫자, 하이픈. 지금까지 돈 각도와 다른 이름","focus":"이 일감에서 무엇을 찾는지 한두 문장","layer":"층 이름. 지금까지 쓴 이름을 그대로 쓴다","files":["캐시 기준 상대 경로"],"double_read":false,"urls":[]}]}

쓴 파일을 다시 열어 JSON 으로 읽히는지 확인한다.
캐시 밖의 파일은 열지 않는다. 웹과 브라우저를 열지 않는다.
돌려줄 것: tasks(일감 수), urls(수집이 필요한 주소 수), wrote(쓴 파일의 경로).`,
  {
    label: "gaps",
    phase: "빈 곳 점검",
    ...TIER.deep,
    agentType: "board-prep-files",
    schema: RET,
  }
)
