export const meta = {
  name: "board-prep-report",
  description:
    "조사 리포트: 에이전트 하나가 채택된 사실로 사람이 읽을 조사 리포트 초안을 쓰고, 다른 하나가 그 값을 채택 표와 맞댄다",
  whenToUse:
    "온보딩 스킬(/design-md)의 보드 준비에서, 마지막 라운드의 채택 뒤 pnpm board-prep:ledger sources 가 근거 목록을 쓰고 pnpm board-prep:report check 가 NO_DRAFT 나 BLOCK 을 내면 값 정본 워크플로와 같은 때에 부른다",
  phases: [
    {
      title: "조사 리포트",
      detail: "채택된 사실로 리포트 초안을 쓴다",
      model: "opus",
    },
    {
      title: "리포트 값 검사",
      detail: "초안의 값을 채택 표와 맞댄다",
      model: "sonnet",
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

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자).
// args.problems: 앞 검사가 막은 줄(BLOCK 줄을 이은 글). 처음이면 빈 글.
const D = args.dir
const R = D + "/board-prep/report"

const FACTS = `채택된 사실(절대 경로): ${D}/board-prep/ledger/sources.json
- evidence 배열의 한 줄이 조사가 채택한 사실 하나다(세 관점의 반박을 거쳐 채택이나 정정 채택이 된 묶음). id 는 그 묶음의 cluster_id 다(둘째 라운드부터는 "round-{n}/" 이 앞에 붙는다). text 는 그 사실의 문장, 값, 근거, 고치기 전 것, 관점별 확인 내용을 이은 것이고, kinds 는 그 사실의 종류(발행, 관측, 스크린샷 판독, 해석), urls 는 공개 주소다. layers 배열은 층마다 그 층의 사실 id 목록이다.
- 이 목록에 없는 것(반증되거나 미확인으로 남은 사실, 값 정본, 수집 폴더의 기록, 캐시의 다른 파일)은 읽지 않는다. 값 정본(board-prep/ledger/ 의 다른 파일)은 같은 때에 따로 적히고 있으므로 열지 않는다.`

const WRITE_RET = {
  type: "object",
  properties: {
    file: { type: "string" },
    facts_cited: { type: "number" },
    leftover: { type: "number" },
    concerns: { type: "array", items: { type: "string" } },
  },
  required: ["file", "facts_cited", "leftover", "concerns"],
}

const CHECK_RET = {
  type: "object",
  properties: {
    file: { type: "string" },
    checked: { type: "number" },
    findings: { type: "number" },
  },
  required: ["file", "checked", "findings"],
}

phase("조사 리포트")
const written = await agent(
  `너는 조사 리포트를 쓰는 담당이다. 조사가 채택한 사실로, 사람이 승인 전에 글로 훑어볼 리포트를 쓴다. 디자인 보드의 결정 후보를 쓰는 에이전트도 이 리포트를 읽는다.

${FACTS}

남은 일감(있을 때만): ${D}/board-prep/research/leftover.json
- 후속 라운드가 한도에 걸려 보지 못한 일감이다. angles 배열의 한 줄이 일감 하나이고 id 와 focus 가 있다. 이 파일이 없으면 이 절을 쓰지 않는다.

리포트의 절(이 차례로, "## " 머리글):
1. 요약: 이 브랜드의 디자인 언어를 다섯 줄 안팎으로. 무엇이 발행값이고 무엇이 화면에서 잰 값인지 가른다.
2. 층마다 한 절: layers 의 층 이름을 머리글로 쓰고, 그 층의 사실을 구획(색, 글자, 모양, 컴포넌트, 말투 등)으로 모아 적는다.
3. 서로 다른 층이 갈리는 곳: 같은 것을 층마다 다르게 쓰는 곳이 있으면 적는다. 없으면 없다고 한 줄.
4. 남은 것: 남은 일감 파일이 있을 때만. 일감마다 한 줄로 id 와 focus 를 적고, 그 일감을 보지 못했으므로 리포트가 그 부분을 다 보았다고 말하지 않는다는 것을 적는다.

규칙:
- 사실에 없는 값을 지어내거나 바꾸지 않는다. 색과 치수는 사실의 text 에 적힌 글자 그대로 옮기고, 그 문장 끝에 괄호로 사실 id 를 단다.
- 값마다 등급을 함께 적는다. 사실의 종류가 발행이면 발행, 관측이면 관측, 스크린샷 판독이면 스크린샷 판독이다. 해석만 받치는 것은 미확인으로 적는다.
- 관측 값에 역할 이름(대표색, 강조색, primary 같은 것)을 붙이지 않는다. 브랜드가 그렇게 이름 붙인 발행 사실이 있을 때만 그 이름을 쓴다.
- 자리표시 글(TODO, 작성 예정 같은 것)을 남기지 않는다. 쓸 사실이 없는 구획은 머리글째 뺀다.
- 한국어로 쓰고 가운뎃점 문자는 쓰지 않는다(나열은 쉼표). 내장 브라우저와 웹 검색은 쓰지 않는다.
${args.problems ? "\n앞 초안을 스크립트가 막았다. 아래 줄을 모두 고쳐 다시 쓴다:\n" + args.problems + "\n" : ""}
저장: ${R}/draft.md (Write 로, 있으면 덮어쓴다)
끝나면 저장한 파일 경로, 인용한 사실 수, 남은 일감 수, 걱정되는 점을 돌려준다.`,
  {
    label: "report:write",
    phase: "조사 리포트",
    ...TIER.deep,
    agentType: "board-prep-files",
    schema: WRITE_RET,
  }
)

// 쓰기가 실패하면 맞댈 초안이 없으므로 검사를 건너뛴다. 메인 대화는 NO_DRAFT 길로 간다.
if (!written) return { written: null, checked: null }

phase("리포트 값 검사")
const checked = await agent(
  `너는 조사 리포트의 값을 채택 표와 맞대는 담당이다. 리포트를 고치지 않는다. 어긋난 곳만 적는다.

리포트 초안: ${R}/draft.md
${FACTS}

볼 것: 리포트가 적은 값(색, 치수, 글꼴 이름, 비율, 횟수)마다 옆에 단 사실 id 의 text 를 연다.
- 그 값이 단 사실의 text 에 없다.
- 단 사실 id 가 evidence 에 없거나, 값에 사실 id 가 달려 있지 않다.
- 값과 이름의 짝이 사실과 다르다(사실은 바탕색이라는데 리포트는 글자색이라 한다, 다른 층의 값을 이 층의 것이라 한다).
- 적은 등급이 사실의 종류와 다르다(관측 사실을 발행이라 한다).
색과 치수가 채택된 사실 어디에도 없는지는 스크립트가 따로 세므로, 너는 짝과 등급과 id 를 본다. 맞는 값은 적지 않는다.

저장: ${R}/value-check.json (Write 로, 있으면 덮어쓴다)
꼴: {"findings":[{"value":"리포트에 적힌 값","problem":"무엇이 어긋나는지 한 줄"}]}. 어긋난 곳이 없으면 findings 는 빈 배열이다.
한국어로 쓰고 가운뎃점 문자는 쓰지 않는다.
끝나면 파일 경로, 맞대 본 값의 수, 어긋난 곳의 수를 돌려준다.`,
  {
    label: "report:check",
    phase: "리포트 값 검사",
    ...TIER.read_low,
    agentType: "board-prep-files",
    schema: CHECK_RET,
  }
)

return { written, checked }
