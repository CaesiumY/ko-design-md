export const meta = {
  name: "board-prep-review",
  description:
    "보드 준비 검수 한 회차: 원자료 대조, 값 정본 대조, 정책 대조, 화면 품질과 남은 지적 확인 가운데 인자의 목록이 부르는 갈래를 함께 돌리고 지적을 회차별 검수 파일 하나로 합친다",
  whenToUse:
    "아트보드를 다 그리고 캔버스에 놓은 뒤, 회차마다 한 번 돈다. 일감 목록은 pnpm board-prep:review-prep 이 쓴 board-prep/board-review/review-args.json 을 메인 대화가 읽어 args 로 넘긴다",
  phases: [
    {
      title: "원자료 대조",
      detail:
        "값 정본의 층마다 한 명. 보드 값을 원자료와 살아 있는 출처에 다시 대조",
      model: "sonnet",
    },
    {
      title: "값 정본 대조",
      detail:
        "장 몇 장마다 한 명. 스크립트가 뽑은 값을 보고 이름과 값의 짝을 본다",
      model: "sonnet",
    },
    {
      title: "정책 대조",
      detail: "한 명. 결정 후보와 보드를 카탈로그 정책 원문과 대조",
      model: "opus",
    },
    {
      title: "화면 품질",
      detail: "장 몇 장마다 한 명. 렌더 그림을 눈으로 본다",
      model: "sonnet",
    },
    {
      title: "남은 지적 확인",
      detail:
        "장에 속하지 않는 앞 회차의 막는 지적이 있을 때만 한 명. 고쳐졌는지 본다",
      model: "sonnet",
    },
    {
      title: "지적 합치기",
      detail: "한 명. 같은 원인끼리 묶어 회차별 검수 파일을 쓴다",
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

const FIND = {
  type: "object",
  properties: {
    id: { type: "string" },
    board: { type: "string" },
    severity: { type: "string", enum: ["block", "warn", "note"] },
    where: { type: "string" },
    problem: { type: "string" },
    evidence: { type: "string" },
    fix: { type: "string" },
    fix_owner: {
      type: "string",
      enum: ["board", "tokens", "research", "canvas", "main", "user-decision"],
    },
  },
  required: [
    "id",
    "board",
    "severity",
    "where",
    "problem",
    "evidence",
    "fix",
    "fix_owner",
  ],
}
const RET = {
  type: "object",
  properties: {
    checked: { type: "number" },
    confirmed: { type: "number" },
    findings: { type: "array", items: FIND },
    not_measured: { type: "array", items: { type: "string" } },
    settled: { type: "array", items: { type: "string" } },
    summary: { type: "string" },
  },
  required: [
    "checked",
    "confirmed",
    "findings",
    "not_measured",
    "settled",
    "summary",
  ],
}
// 선택지마다의 판정 어휘는 결정 후보 파일과 같다(board-list.ts 의 POLICY_VERDICTS).
const POLICY_RET = {
  type: "object",
  properties: {
    checked: { type: "number" },
    confirmed: { type: "number" },
    findings: { type: "array", items: FIND },
    decisions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          decision: { type: "string" },
          option: { type: "string" },
          verdict: {
            type: "string",
            enum: ["허용", "정책 위반", "정책이 말하지 않음"],
          },
          policy_quote: { type: "string" },
          policy_file: { type: "string" },
          same_as_decisions_json: { type: "boolean" },
          note: { type: "string" },
        },
        required: [
          "decision",
          "option",
          "verdict",
          "policy_quote",
          "policy_file",
          "same_as_decisions_json",
        ],
      },
    },
    missing_decisions: { type: "array", items: { type: "string" } },
    not_measured: { type: "array", items: { type: "string" } },
    settled: { type: "array", items: { type: "string" } },
    summary: { type: "string" },
  },
  required: [
    "checked",
    "confirmed",
    "findings",
    "decisions",
    "missing_decisions",
    "not_measured",
    "settled",
    "summary",
  ],
}
const REST_RET = {
  type: "object",
  properties: {
    settled: { type: "array", items: { type: "string" } },
    summary: { type: "string" },
  },
  required: ["settled", "summary"],
}
const MERGE_RET = {
  type: "object",
  properties: {
    file: { type: "string" },
    boards_with_blocks: { type: "array", items: { type: "string" } },
    conflicts: { type: "array", items: { type: "string" } },
  },
  required: ["file", "boards_with_blocks", "conflicts"],
}

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자). args.repo: 저장소 루트의 절대 경로.
// args.round: 검수 회차. args.extra: 이번 회차에만 덧붙이는 지시(없으면 빈 글).
// review-args.json 에서: args.source_parts([{ k, keys, sources }]), args.value_groups,
// args.visual_groups([[장 이름]]), args.policy_boards, args.summary_boards,
// args.screen_boards, args.interactive_boards([장 이름]),
// args.screen_captures({ 화면 재현 장 이름: [캡처의 캐시 기준 경로] }),
// args.policy(정책 대조를 돌릴지), args.recheck({ source, value, visual: { 층이나 장 이름: [지적 id] },
// policy: [지적 id], rest: [지적 id] }, 앞 회차에서 남아 이번에 다시 볼 지적).
const D = args.dir
const R = args.repo
const N = args.round
const SRC = `${D}/board-prep/board-src/project`
const OUT = `${D}/board-prep/board-render/out`
const EXTRA = args.extra
  ? `\n\n이번 회차에 덧붙이는 지시(위 글과 어긋나면 이쪽이 맞다):\n${args.extra}`
  : ""
const files = (names) => names.map((b) => `${SRC}/${b}.dc.html`).join(", ")
const has = (group, names) => group.some((b) => names.includes(b))

const COMMON = `공통 규칙:
- 너는 검수자다. 어떤 파일도 고치지 않고 결과 파일도 쓰지 않는다. 지적만 돌려준다.
- 아트보드는 ${SRC} 의 *.dc.html, 값 정본은 ${D}/board-prep/ledger/tokens.json (entries 의 key, label, value, props, detail, grade, layer, usage, ids, source_url), 보드 명세는 ${D}/board-prep/board-brief/brief.md, 결정 후보는 ${D}/board-prep/board-brief/decisions.json 이다.
- 지적은 네가 직접 확인한 것만 낸다. 지적마다 where(보드 글의 한 구절을 글자 그대로)와 evidence(무엇을 어디서 보았는지: 파일 경로와 그 안의 글자, 또는 잰 값)를 적는다.
- severity: block 은 이 지적이 남아 있으면 보드를 승인하지 못하는 것이다(값이 틀림, 등급이 틀림, 출처가 받치지 않는 주장, 정책 위반, 글자 겹침이나 잘림처럼 보고 오해할 결함). warn 은 고치면 나아지지만 오해는 없는 것, note 는 참고다.
- "값 정본에 없다"만으로는 결함이 아니다. (가정) 알약이나 (보드 명명) 알약이 붙은 자리는 보드가 정해 그린 것이라 표지가 있으면 정상이다. 표지 없이 지어낸 값만 지적한다.
- fix 는 고칠 사람이 그대로 따라 할 수 있게 적는다(어느 구절을 무엇으로). fix_owner: board(아트보드 글이나 그림), tokens(값 정본이 틀림), research(조사 주장 자체가 틀림), canvas(캔버스 배치), main(메인이 다시 재야 함), user-decision(사용자가 정할 일).
- id 는 "r${N}-<축 번호>-<머리글자>-<번호>" 꼴(예: r${N}-2-pub-03). 축 번호는 원자료 대조 1, 값 정본 대조 2, 정책 대조 3, 화면 품질 4.
- 한국어로 쓰고 가운뎃점 문자를 쓰지 않는다. 내장 브라우저는 쓰지 않는다.`

const recheck = args.recheck ?? {}
const LEFT = `${D}/board-prep/board-review/revise-${N - 1}.json`
// 앞 회차에서 남은 지적은 맡은 검수자가 고쳐졌다고 답할 때만 닫힌다. 지적이 다른 축이나
// 고치지 않은 장의 것이어도 사라지지 않게 하려는 것이다.
const recheckPart = (ids, finds = true) =>
  N === 1
    ? "앞 회차가 없으니 settled 는 빈 배열로 둔다."
    : `앞 회차에서 남은 지적: ${LEFT} 의 kept 와 carried 배열. 여기 있는 지적은 저절로 이어지므로, 남아 있어도 새 지적으로 다시 내지 않는다.${finds ? " axis 가 user 인 것(사용자가 한 말)만은 이어지지 않으니, 그 자리에 결함이 있으면 새 지적으로 낸다." : ""}
${
  ids.length > 0
    ? `그 가운데 네가 다시 볼 것: ${ids.join(", ")}. 지적마다 problem 과 fix 를 읽고 지금 파일에서 그 문제가 없어졌는지 직접 확인해, 없어진 것의 id 만 settled 에 넣는다. 남아 있거나 확인하지 못했으면 넣지 않는다.`
    : "네가 다시 볼 것은 없다. settled 는 빈 배열로 둔다."
}`
const ofBoards = (list, group) => group.flatMap((b) => list?.[b] ?? [])

const sourcePrompt = (part) =>
  `너는 디자인 보드 검수의 원자료 대조 담당이다. 맡은 층: ${part.k}. 검수 ${N}회차.

${COMMON}

대상: 값 정본에서 layer 가 "${part.k}" 인 항목 ${part.keys.length}개(${part.keys.join(", ")})와, 그 값을 싣은 아트보드의 자리.
원자료(주장 파일이 아니라 이것을 직접 연다):
- 근거 목록 ${D}/board-prep/ledger/sources.json 에서 항목의 ids 가 가리키는 근거의 글과 공개 주소.
- 화면 수집 기록 ${D}/board-prep/collect/ 의 파일(완료 표지 done.json 이 적은 것만), 캐시 파일 목록 ${D}/board-prep/inventory.json 이 적은 받아 둔 원자료.
- 살아 있는 출처: ${part.sources.join(", ")}. 지금 다시 받아, 받아 둔 사본과 달라졌으면 그것도 알린다.

하는 일:
1. 항목마다 보드에 적힌 값, 속성, 쓰임 설명, 등급 알약이 원자료에서 다시 읽은 것과 같은가. 값이 원자료 어딘가에 있기만 하고 그 선택자나 그 자리의 것이 아니면 block.
2. 그림 파일은 가로세로를 파일 머리에서 직접 읽고, 색은 그림을 열어 세 곳 이상 다시 잰다. 스크린샷에서 읽은 값은 채널당 2 이상 다르면 block, 1 차이는 note.
3. 발행 알약을 단 값 가운데 발행물에 없는 것, 원문보다 세게 쓴 것, 슬로건을 꾸밈 문구로 쓴 자리, 화면용 값이 없는 색에 값을 지어 넣은 자리.
4. 가이드 문장을 한 덩어리 200자 넘게 통째로 옮긴 자리는 warn.

${recheckPart(recheck.source?.[part.k] ?? [])}

돌려줄 것: checked(본 항목 수), confirmed(원자료와 맞은 수), findings, settled, not_measured(재지 못한 것과 이유), summary(두세 문장).${EXTRA}`

const valuePrompt = (group) =>
  `너는 디자인 보드 검수의 값 정본 대조 담당이다. 맡은 장: ${files(group)}. 검수 ${N}회차.

${COMMON}

스크립트가 이미 한 일: ${D}/board-prep/board-review/board-values.json 의 boards 에 장마다 keys(장이 이름을 적은 값 정본 key)와 not_in_ledger(장에 있는데 값 정본에도 보드 장식 색 목록에도 없는 색, 카드 제목 where, (가정) 표지가 있는 카드면 marked true)가 있다. 값 정본에 없는 값을 다시 찾지 않는다.
읽는다: 보드 명세의 (2)절(표지 어휘), (3)절, (6)절(공통 금지)과 (5)절의 맡은 장 명세, 맡은 장 파일 전부(길면 나누어 끝까지 읽는다).

하는 일:
1. not_in_ledger 가운데 marked 가 false 인 것: 카드를 열어 그 값이 지어낸 값인지(block), 적힌 값과 칠한 색이 다른 견본인지(block), 일부러 나란히 놓은 비교인지(정상) 가린다. marked 가 true 인 것은 표지의 글이 맞는지만 본다.
2. keys 의 key 마다 장의 카드에서 그 이름 옆에 적힌 값, 속성, 쓰임, 등급 알약이 tokens.json 의 그 항목의 value, props, detail, usage, grade 와 짝이 맞는가. 다른 항목의 값이 이 이름 옆에 놓였거나 숫자가 다르면 block. 견본이 칠한 색(style 의 background 등)이 적힌 값과 다른 것도 block.
3. 관측 값에 "대표색", "primary", "브랜드 컬러", "강조색", "1차", "보조" 같은 역할 이름을 붙인 자리는 block. 보드가 붙인 묶음 이름에는 (보드 명명), 가짜 이름과 금액에는 더미 데이터 이름표가 있어야 한다.
4. 한 화면, 한 선택자에서만 본 값을 "버튼 색", "기본 반경" 처럼 일반화한 자리. 보드 명세 (6)절의 금지를 어긴 자리, 명세가 요구했는데 빠진 절.
${
  has(group, args.summary_boards)
    ? `5. 맡은 장에 집계와 결정을 싣는 장(${args.summary_boards.join(", ")})이 있다. 집계 숫자는 tokens.json 의 totals 와 entries 수로 직접 세어 대조하고, 결정과 멈춤 조건은 decisions.json 과 글자로 대조한다(선택지가 빠지거나 추천이 바뀌지 않았는지).`
    : ""
}
${recheckPart(ofBoards(recheck.value, group))}

돌려줄 것: checked(본 key 수), confirmed(짝이 맞은 수), findings, settled, not_measured, summary.${EXTRA}`

const capturesOf = (name) => {
  const captures = args.screen_captures?.[name] ?? []
  return captures.length === 0
    ? `- ${name}: 캡처가 없다. 수집 기록과만 견준다.`
    : `- ${name}: ${captures.map((path) => D + "/" + path).join(", ")}`
}

const visualPrompt = (group) =>
  `너는 디자인 보드 검수의 화면 품질 담당이다. 맡은 장: ${group.join(", ")}. 검수 ${N}회차.

${COMMON}

그림: 장마다 ${OUT}/<장 이름>/<장 이름>.png (루트 크기 그대로)와 같은 폴더의 render-report.json(잘림, 겹침, 깨진 그림, 남은 구멍의 자리). 그림이 길면 나누어 끝까지 Read 로 본다. 하나도 건너뛰지 않는다.
읽는다: 보드 명세 (1)절과 (5)절의 맡은 장 명세(무엇이 실려야 하는지).
${
  has(group, args.screen_boards)
    ? `화면 재현 장(${args.screen_boards.join(", ")})은 ${D}/board-prep/collect/done.json 이 적은 그 화면의 수집 기록, 그리고 아래 실제 캡처와 나란히 본다(캡처는 폭마다 하나이고 Read 로 본다. 화면 끝까지 닿지 않았거나 늦게 나타나는 곳이 비어 있을 수 있으니, 캡처에 없다는 것만으로 실제에 없다고 지적하지 않고 수집 기록과 명세도 본다. 화면을 덮은 안내창을 그리지 않은 것은 정상이다. 캡처에서 본 것을 지적할 때는 evidence 에 그 경로를 적는다): 띠의 순서, 색이 놓인 자리, 모서리 모양, 글자 굵기의 차이를 닮았는가, 실제에 없는 것을 그렸는가, 눈에 띄는 요소를 빠뜨렸는가. 그림 자리(회색 점선 상자)로 둔 것은 정상이다.
${group
  .filter((name) => args.screen_boards.includes(name))
  .map(capturesOf)
  .join("\n")}`
    : ""
}
${
  has(group, args.interactive_boards)
    ? `동작하는 장(${args.interactive_boards.join(", ")})은 명세가 요구한 동작(탭 고르기, 버튼 hover, 입력 focus 등)이 아트보드의 상태와 처리기로 실제 있는지 파일에서 본다. 값 정본에 hover 값이 없는 컴포넌트가 hover 에 반응하지 않는 것은 정상이다. 선택 상태가 값으로 있는 컴포넌트가 눌러도 안 바뀌면 warn.`
    : ""
}
하는 일(그림마다):
1. 글자가 겹친 곳, 상자 밖으로 삐져나간 글, 잘린 글, 어색하게 꺾인 긴 key 나 주소.
2. 빈 카드, 내용 없이 제목만 있는 절, 아래쪽에 크게 남은 빈 자리.
3. 대비가 낮아 읽기 어려운 글, 지나치게 작은 글.
4. 찌그러지거나 흐릿하게 늘린 그림, 흰 바탕 위 흰 로고처럼 안 보이는 그림, 깨진 그림.
5. 이 장만 보고 브랜드의 이 부분을 알 수 있는가. 값 표만 있고 견본이 없는 절, 견본은 있는데 이름이 없는 절.
6. 명세가 요구한 절이 다 있는가. 빠진 것을 이름으로 적는다.
7. 가운뎃점, 이모지, 영어로 남은 설명 문장, 어색한 한국어.

${recheckPart(ofBoards(recheck.visual, group))}

돌려줄 것: checked(본 장 수), confirmed(문제없던 장 수), findings, settled, not_measured, summary(장마다 한 줄 평).${EXTRA}`

const policyPrompt = `너는 디자인 보드 검수의 정책 대조 담당이다. 검수 ${N}회차. 결정 후보는 사용자에게 묻기 전에 이 대조를 통과해야 한다. 사용자가 고른 선택지가 나중에 정책 위반으로 뒤집히지 않게 하려는 것이다.

${COMMON}

정책 원문(요약본이 아니라 이 파일들을 직접 끝까지 읽는다):
- ${R}/.claude/rules/catalog.md: 카탈로그 정책. 로고 필수와 고르는 순서, primary 를 지어내지 않음, spacing 과 rounded 를 지어내지 않음, "발행"의 뜻, 역할 계층, dark- 접두, 등록처 표.
- ${R}/.claude/skills/design-md/SKILL.md: Logo candidates 단락(로고 파생 금지, 앱 아이콘 예외 조건)과 디자인 보드 입력.
- ${R}/.claude/skills/design-md/references/stage-4-inputs.md: 로고 해석과 보드 단계의 멈춤 규칙.
- ${R}/.claude/skills/design-md/references/stitch-format.md: 한 줄 소개(슬로건 금지), 출처는 공개 주소만, 그림자, 글꼴 주소 키, components 맵, 다크 토큰 규칙.
- ${R}/.claude/skills/design-md/references/rubric-design.md 와 ${R}/.claude/skills/design-md/references/rubric-preview.md: 리뷰가 막는 것.
- ${R}/.claude/rules/preview.md: 프리뷰 규칙(두 테마 한 파일, 설명 캡션 금지, (가정) 표지).
- ${R}/.claude/agents/research-collector.md: 출처 규칙(위키백과, 제3자 추출 사이트 금지).
- ${R}/docs/TAKEDOWN.md 와 ${R}/src/lib/logo-takedowns.ts: 권리자 요청 이력에 이 브랜드가 있는지.
선례가 필요하면 ${R}/services/ 의 다른 항목을 직접 열어 보고, 연 파일 이름을 evidence 에 적는다.

검수 대상: ${D}/board-prep/board-brief/decisions.json (결정과 선택지별 policy, 멈춤 조건), ${files(args.policy_boards)}, 그리고 보드 전체가 정책을 어기는 자리.

하는 일:
1. 결정마다, 선택지마다 판정한다: 허용, 정책 위반, 정책이 말하지 않음 가운데 하나. 근거는 정책 파일의 구절을 글자 그대로 인용하고 파일 이름을 적는다. decisions.json 의 policy 가 네 판정과 다르면 block 이고 same_as_decisions_json 을 false 로 둔다. 추천안이 정책 위반이거나, 정책이 말하지 않는 것을 "허용"으로 단정했으면 block.
2. 정책 위반인 선택지는 지우라고 하지 않는다. 결정 장과 decisions.json 에 "정책 위반"으로 보여 사용자가 고를 수 없게 되어 있는지 본다.
3. 멈춤 조건의 판정(해당, 부분 해당, 해당 없음)이 증거와 맞는가. "해당"인 조건이 있는데도 진행을 권하는 근거가 정책에 맞는가.
4. 결정 목록에 빠진 결정: 정책상 사용자가 정해야 하는데 보드가 묻지 않은 것(예: 한 줄 소개 문구, category, 역할 표 의무 여부).
5. 보드 내용의 정책 위반: 금지된 사이트를 출처로 쓴 자리, 슬로건 사용, 로고를 자르거나 색을 바꾼 그림.

${recheckPart(recheck.policy ?? [])}

돌려줄 것: findings, settled, decisions(결정 id 와 선택지마다 verdict, policy_quote, policy_file, same_as_decisions_json), missing_decisions, not_measured, summary. checked 는 판정한 선택지 수, confirmed 는 decisions.json 과 같은 판정의 수.${EXTRA}`

const restPrompt = `너는 디자인 보드 검수의 남은 지적 확인 담당이다. 검수 ${N}회차. 새 지적은 내지 않는다.

${COMMON}

캔버스 배치는 ${SRC}/canvas.json 이다. 원자료는 값 정본 항목의 ids 가 가리키는 근거 목록 ${D}/board-prep/ledger/sources.json 의 글과 공개 주소다.
${recheckPart(recheck.rest ?? [], false)}

돌려줄 것: settled, summary(남은 것마다 무엇이 남았는지 한 줄).${EXTRA}`

// 답이 없거나 오류로 끝난 갈래도 실패한 갈래로 남긴다. 빠지면 재지 않은 축이 통과로 세어진다.
const tag = (axis, part) => (r) => ({ axis, part, ...(r || { failed: true }) })

// 돌릴 축을 한꺼번에 띄운다. 축마다 목록이 따로라 parallel 도 따로 부르고,
// 먼저 띄운 쪽을 기다리지 않고 나머지를 띄운 뒤에 모두를 기다린다.
const sourcing = parallel(
  args.source_parts.map(
    (part) => () =>
      agent(sourcePrompt(part), {
        label: "source:" + part.k,
        phase: "원자료 대조",
        ...TIER.read,
        agentType: "board-prep-web",
        schema: RET,
      })
        .catch(() => null)
        .then(tag(1, part.k))
  )
)
const valuing = parallel(
  args.value_groups.map(
    (group) => () =>
      agent(valuePrompt(group), {
        label: "value:" + group.join("+"),
        phase: "값 정본 대조",
        ...TIER.read,
        agentType: "board-prep-files",
        schema: RET,
      })
        .catch(() => null)
        .then(tag(2, group.join("+")))
  )
)
// 정책 대조를 돌릴지는 review-prep 이 정한다.
const policing =
  args.policy === false
    ? null
    : agent(policyPrompt, {
        label: "policy",
        phase: "정책 대조",
        ...TIER.deep,
        agentType: "board-prep-files",
        schema: POLICY_RET,
      })
        .catch(() => null)
        .then(tag(3, "policy"))
const viewing = parallel(
  args.visual_groups.map(
    (group) => () =>
      agent(visualPrompt(group), {
        label: "visual:" + group.join("+"),
        phase: "화면 품질",
        ...TIER.read,
        agentType: "board-prep-files",
        schema: RET,
      })
        .catch(() => null)
        .then(tag(4, group.join("+")))
  )
)
// 장에도, 이번에 보는 층에도 속하지 않는 막는 지적은 따로 한 명이 본다. 축이 아니라 0 으로 적는다.
const resting =
  (recheck.rest ?? []).length === 0
    ? null
    : agent(restPrompt, {
        label: "recheck",
        phase: "남은 지적 확인",
        ...TIER.read,
        agentType: "board-prep-web",
        schema: REST_RET,
      })
        .catch(() => null)
        .then(tag(0, "recheck"))
const sourced = await sourcing
const valued = await valuing
const policy = await policing
const viewed = await viewing
const rested = await resting

const results = [
  ...sourced,
  ...valued,
  ...(policy ? [policy] : []),
  ...viewed,
  ...(rested ? [rested] : []),
]
const all = results.flatMap((r) =>
  (r.findings || []).map((f) => ({ axis: r.axis, part: r.part, ...f }))
)
const brief = results.map((r) => ({
  axis: r.axis,
  part: r.part,
  failed: !!r.failed,
  checked: r.checked,
  confirmed: r.confirmed,
  findings: (r.findings || []).length,
  blocks: (r.findings || []).filter((f) => f.severity === "block").length,
  not_measured: r.not_measured,
  summary: r.summary,
}))

// 축별 수와 통과, 합계는 회차 파일에 남긴 이 목록으로 revise check 가 센다.
const parts = results.map((r) =>
  r.failed
    ? { axis: r.axis, part: r.part, failed: true }
    : {
        axis: r.axis,
        part: r.part,
        failed: false,
        checked: r.checked,
        confirmed: r.confirmed,
        not_measured: r.not_measured,
        findings: (r.findings || []).map(({ id, severity }) => ({
          id,
          severity,
        })),
        settled: r.settled || [],
        ...(r.axis === 3 && { rulings: (r.decisions || []).length }),
      }
)

const merged = await agent(
  `너는 디자인 보드 검수 ${N}회차의 지적을 하나의 목록으로 합치는 담당이다. 판정을 새로 하지 않는다. 같은 원인의 지적을 묶고, 고칠 장별로 정리해 파일로 쓴다.

갈래별 결과: ${JSON.stringify(parts)}

지적 전체(${all.length}건): ${JSON.stringify(all)}

정책 대조의 결정별 판정: ${JSON.stringify(policy && !policy.failed ? { decisions: policy.decisions, missing_decisions: policy.missing_decisions } : null)}

하는 일:
1. 같은 자리의 같은 문제를 여러 축이 지적했으면 하나로 묶는다(ids 에 원래 id 를 모두 남긴다). severity 는 가장 센 것을 따른다. 서로 반대되는 지적은 묶지 말고 conflict 에 상대 id 를 적는다.
2. 지적을 고칠 장(board)별로 모으고, 장마다 block, warn, note 순으로 놓는다. fix_owner 가 tokens, research, main, user-decision 인 것은 장 목록과 따로 other_owners 에 모은다.
3. 파일로 쓴다: ${D}/board-prep/board-review/board-review-${N}.json. 모양: {"round": ${N}, "by_board": {"<장 이름>": [{"id", "ids", "axis", "board", "severity", "where", "problem", "evidence", "fix", "fix_owner", "conflict"}]}, "other_owners": [같은 모양], "policy_decisions": [정책 대조의 decisions 그대로, 없으면 빈 배열], "missing_decisions": ${JSON.stringify(policy?.missing_decisions ?? [])}, "parts": [위의 갈래별 결과 그대로]}. 이 밖의 칸은 더하지 않고, 수를 세어 적지 않는다. 지적의 글(where, problem, evidence, fix)은 줄이지 말고 그대로 옮긴다. conflict 가 없으면 null.
쓴 뒤 다시 열어 JSON 으로 읽히는지 확인한다. 이 파일 밖에는 아무것도 쓰지 않는다. 가운뎃점 문자를 쓰지 않는다.${EXTRA}`,
  {
    label: "merge",
    phase: "지적 합치기",
    ...TIER.read_low,
    agentType: "board-prep-files",
    schema: MERGE_RET,
  }
)

return { round: N, agents: brief, merged }
