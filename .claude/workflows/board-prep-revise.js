export const meta = {
  name: "board-prep-revise",
  description:
    "보드 준비 수정 한 회차: 원문과 맞댄 뒤 남은 지적으로 값 정본과 결정 후보를 함께 고치고, 그 뒤 고를 아트보드를 장마다 함께 고친다",
  whenToUse:
    "검수 회차마다 pnpm board-prep:revise check 뒤에 한 번(값 정본과 결정), boards 뒤에 한 번(아트보드) 돈다. 인자는 그 명령이 쓴 board-prep/board-review/revise-{n}-values-args.json, revise-{n}-boards-args.json 을 메인 대화가 읽어 그대로 넘긴다",
  phases: [
    {
      title: "값 정본 고치기",
      detail:
        "남은 지적이 값 정본의 것일 때만 한 명. 층 파일을 고치고 다시 대조",
      model: "opus",
    },
    {
      title: "결정 고치기",
      detail: "남은 지적이 정책 대조의 것이거나 빠진 결정이 있을 때만 한 명",
      model: "opus",
    },
    {
      title: "아트보드 고치기(판단)",
      detail: "화면 재현, 컴포넌트, 결정 장 가운데 고를 장마다 한 명",
      model: "opus",
    },
    {
      title: "아트보드 고치기(읽기)",
      detail: "그 밖의 장 가운데 고를 장마다 한 명",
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

const NOT_DONE = {
  type: "array",
  items: {
    type: "object",
    properties: { finding: { type: "string" }, why: { type: "string" } },
    required: ["finding", "why"],
  },
}
const LEDGER_RET = {
  type: "object",
  properties: {
    changed: {
      type: "array",
      items: {
        type: "object",
        properties: {
          key: { type: "string" },
          finding: { type: "string" },
          field: { type: "string" },
          before: { type: "string" },
          after: { type: "string" },
        },
        required: ["key", "finding", "field", "before", "after"],
      },
    },
    not_applied: NOT_DONE,
    check_last_line: { type: "string" },
  },
  required: ["changed", "not_applied", "check_last_line"],
}
const DECISIONS_RET = {
  type: "object",
  properties: {
    changes: { type: "array", items: { type: "string" } },
    rejected: NOT_DONE,
    decisions: { type: "number" },
    check_last_line: { type: "string" },
  },
  required: ["changes", "rejected", "decisions", "check_last_line"],
}
const BOARD_RET = {
  type: "object",
  properties: {
    file: { type: "string" },
    w: { type: "number" },
    h: { type: "number" },
    fixed: { type: "array", items: { type: "string" } },
    not_fixed: NOT_DONE,
    self_check: {
      type: "object",
      properties: {
        check_blocks_left: { type: "number" },
        render_ok: { type: "boolean" },
        looked_at_png: { type: "boolean" },
        notes: { type: "string" },
      },
      required: ["check_blocks_left", "render_ok", "looked_at_png", "notes"],
    },
  },
  required: ["file", "w", "h", "fixed", "not_fixed", "self_check"],
}

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자). args.repo: 저장소 루트의 절대 경로.
// args.round: 회차. args.today: 오늘 날짜. args.fix_ledger, args.fix_decisions: 이번 호출에
// 값 정본과 결정을 고치는지. args.judge_boards, args.read_boards: 등급별로 고칠 장.
// 장마다 { name, n, title, tier, findings(지적 id), changed_keys, decisions_changed }.
// 지적의 글은 인자에 싣지 않는다. 에이전트가 회차의 확인 파일에서 id 로 찾아 읽는다.
const D = args.dir
const R = args.repo
const N = args.round
const REVIEW = `${D}/board-prep/board-review`
const CHECKED = `${REVIEW}/revise-${N}.json`
const SRC = `${D}/board-prep/board-src/project`
const OUT = `${D}/board-prep/board-render/out`
const cmd = (script, name) =>
  `cd "${R}" && pnpm board-prep:${script} --cache "${D}" --boards ${name}`

const COMMON = `공통 규칙:
- 지적 목록은 ${CHECKED} 의 kept 배열(이번 회차)과 carried 배열(앞 회차에서 남았고 고쳐졌다고 확인되지 않은 것)이다. 원문과 맞댄 뒤 남은 지적만 있다(dropped 는 오독으로 걸러진 것이라 고치지 않는다). 지적마다 id, board, severity, where, problem, evidence, fix, fix_owner 가 있다.
- 고치기 전에 지적의 evidence 를 원자료에서 직접 다시 확인한다. 지적이 틀렸으면 고치지 않고 그 id 와 이유를 돌려준다.
- 값 정본에 없는 값을 지어내지 않는다. 한국어로 쓰고 가운뎃점 문자를 쓰지 않는다. 내장 브라우저는 쓰지 않는다.
- 맡은 파일 밖은 고치지 않는다.`

const ledgerPrompt = `너는 디자인 보드의 값 정본을 고치는 담당이다. 검수 ${N}회차가 값 정본이나 그 근거가 틀렸다고 지적한 것을 고친다.

${COMMON}

맡은 지적: ${CHECKED} 의 ledger 배열에 적힌 id 의 지적.
값 정본은 층 파일 ${D}/board-prep/ledger/layer-*.json 을 합친 것이다. 층 파일을 고친다. ${D}/board-prep/ledger/tokens.json 은 합친 결과라 직접 고치지 않는다.
원자료: 근거 목록 ${D}/board-prep/ledger/sources.json (항목의 ids 가 가리키는 근거의 글과 공개 주소), 화면 수집 기록 ${D}/board-prep/collect/ (완료 표지 done.json 이 적은 것만), 캐시 파일 목록 ${D}/board-prep/inventory.json 이 적은 원자료.

지적마다 하는 일:
1. evidence 를 원자료에서 다시 확인한다.
2. 맞으면 그 항목의 틀린 칸만 Edit 로 고친다(label, value, props, detail, usage, grade, source_url). key 는 바꾸지 않고 항목을 지우지 않는다. 등급은 지적이 등급을 문제 삼을 때만 바꾼다.
3. 고친 값의 색과 치수는 그 항목의 ids 가 가리키는 근거의 글에 글자 그대로 있어야 한다. 근거 목록에 없는 값이면 고치지 않고 not_applied 에 "근거 목록에 없는 값" 과 원자료에서 본 것을 적는다(근거 없이 값을 바꾸면 기계 대조가 막는다).
4. 다 고친 뒤 Bash 로 실행: cd "${R}" && pnpm board-prep:ledger check --cache "${D}" --again
   BLOCK 줄이 있으면 그 줄이 말하는 칸을 고쳐 다시 돌린다. 막힌 채로 끝나면 tokens.json 은 고치기 전 그대로 남는다. 그 사실을 check_last_line 에 적는다.

돌려줄 것: 고친 칸마다 {key, finding, field, before, after}, 고치지 않은 지적과 이유, 대조의 마지막 출력 한 줄.`

const decisionsPrompt = `너는 디자인 보드의 결정 후보 파일을 고치는 담당이다. 검수 ${N}회차의 정책 대조가 결정 후보의 정책 판정을 뒤집었거나 빠진 결정을 찾았다. 사용자에게 묻기 전에 이 파일이 정책과 맞아야 한다.

${COMMON}

고칠 파일: ${D}/board-prep/board-brief/decisions.json. 먼저 전부 읽어 모양을 파악하고 같은 모양을 지킨다.
맡은 지적: ${CHECKED} 의 decisions 배열에 적힌 id 의 지적. 배열에 "missing_decisions" 가 있으면 같은 파일의 missing_decisions(빠진 결정)도 맡는다. 정책 대조의 선택지별 판정은 ${REVIEW}/board-review-${N}.json 의 policy_decisions 에 있다. 비어 있으면 이번 회차에 정책 대조가 돌지 않았거나 실패한 것이니, 그보다 앞선 board-review-*.json 가운데 비어 있지 않은 가장 뒤 회차의 것을 읽는다.
정책 원문(지적의 인용이 맞는지 직접 확인한다): ${R}/.claude/rules/catalog.md, ${R}/.claude/skills/design-md/SKILL.md, ${R}/.claude/skills/design-md/references/stage-4-inputs.md, ${R}/.claude/skills/design-md/references/stitch-format.md, ${R}/.claude/skills/design-md/references/rubric-design.md, ${R}/.claude/rules/preview.md, ${R}/.claude/agents/research-collector.md.

하는 일:
1. same_as_decisions_json 이 false 인 선택지의 판정을 정책 대조의 판정으로 고친다. policy_basis 에 정책 구절을 글자 그대로 인용하고 파일 이름을 적는다. 추천안이 정책 위반이 되면 허용인 선택지로 추천을 옮기고 why 를 고친다.
2. 빠진 결정은 같은 모양으로 더한다: 사용자가 겪는 장면으로 쓴 질문, 선택지 둘 이상과 선택지마다 정책 판정("허용", "정책 위반", "정책이 말하지 않음")과 인용, 추천 하나. 이 보드에서 정하지 않고 스킬의 뒤 단계가 묻는 것이면 더하지 않고 rejected 에 그 이유를 적는다.
3. 맨 위에 "revised": {"round": ${N}, "date": "${args.today}", "changes": [바꾼 것 한 줄씩]} 을 둔다(있으면 바꾼다).
4. 쓴 뒤 Bash 로 실행: cd "${R}" && pnpm board-prep:board-list --cache "${D}"
   BLOCK 줄이 있으면 그 줄이 말하는 대로 decisions.json 을 고쳐 다시 돌린다.

돌려줄 것: 바꾼 것 목록, 받아들이지 않은 지적과 이유(정책 원문과 대조해 지적이 틀렸을 때만), 결정 수, board-list 의 마지막 출력 한 줄.`

const boardPrompt = (board) =>
  `너는 디자인 보드의 아트보드 ${board.n}. ${board.name}.dc.html (${board.title}) 을 고치는 담당이다. 이 파일은 이미 쓰여 있다. 처음부터 다시 쓰지 않는다. 아래 고칠 것만 Edit 로 고치고, 무관한 곳은 글자 하나 바꾸지 않는다. 다른 장은 다른 담당이 동시에 고친다.

${COMMON}

먼저 읽는다:
1. ${R}/.claude/skills/design-md/references/board-prep-board.md 의 「아트보드 형식」 절: 어기면 오류 없이 조용히 안 보인다.
2. ${D}/board-prep/board-brief/brief.md 의 (2)절(표지 어휘), (3)절(보드 장식 색 허용 목록), (6)절(공통 금지)과 (5)절의 "### ${board.n}. ${board.name}.dc.html" 명세.
3. 고칠 파일 ${SRC}/${board.name}.dc.html 전부(길면 나누어 끝까지 읽는다).

고칠 것:
- 이 장의 지적: ${CHECKED} 의 kept 와 carried 에서 id 가 ${(board.findings ?? []).length > 0 ? board.findings.join(", ") : "(없음)"} 인 것. fix 대로 고치되 evidence 를 먼저 다시 확인한다.
- 값 정본에서 바뀐 값: ${board.changed_keys.length > 0 ? board.changed_keys.join(", ") : "(없음)"}. ${D}/board-prep/ledger/tokens.json 에서 이 key 를 찾아 장에 적힌 label, value, props, detail, usage, grade 와 칠한 색을 지금 값으로 글자 그대로 맞춘다. 무엇이 바뀌었는지는 ${REVIEW}/revise-${N}-boards.json 의 changed 에 있다.
- ${board.decisions_changed ? `결정 후보가 바뀌었다. ${D}/board-prep/board-brief/decisions.json 과 ${REVIEW}/revise-${N}-boards.json 의 decisions_changed 를 읽고, 장에 실린 결정, 선택지, 추천, 정책 판정을 파일과 글자로 맞춘다.` : "결정 후보는 이 장에서 맞출 것이 없다."}
값 정본에 없어 보드가 정해 그린 자리에는 (가정) 알약을 단다.

고친 뒤 스스로 확인한다(Bash 로 실행. 경로의 슬래시는 그대로 둔다):
A) ${cmd("check-boards", board.name)}  : 네 파일 줄의 BLOCK 이 0 이 될 때까지 고친다.
B) ${cmd("render", board.name)}
   출력의 taller, wider, clipped, overlaps, brokenImg, holes, err 를 보고, ${OUT}/${board.name}/${board.name}.png 를 Read 로 열어 고친 자리를 눈으로 본다. 내용 높이가 바뀌었으면 루트 div 의 height 와 data-props 의 $preview height 를 같은 값으로 맞춘다. 높이는 8000 을 넘을 수 없다. 렌더가 종료 코드 3(브라우저 없음)으로 끝나면 다시 시도하지 않고 render_ok 를 false 로, 그 메시지를 notes 에 적는다.

돌려줄 것: 파일 이름과 최종 w, h, 고친 지적과 맞춘 값마다 한 줄(fixed), 고치지 않은 지적과 이유(not_fixed), self_check.`

// 값 정본과 결정은 서로 기다리지 않고 함께 돈다. 인자가 고치라고 한 것만 띄운다.
const ledgerFixing = args.fix_ledger
  ? agent(ledgerPrompt, {
      label: "fix:ledger",
      phase: "값 정본 고치기",
      ...TIER.judge,
      agentType: "board-prep-files",
      schema: LEDGER_RET,
    })
  : null
const decisionsFixing = args.fix_decisions
  ? agent(decisionsPrompt, {
      label: "fix:decisions",
      phase: "결정 고치기",
      ...TIER.judge,
      agentType: "board-prep-files",
      schema: DECISIONS_RET,
    })
  : null
// 아트보드는 등급마다 목록이 따로라 parallel 도 따로 부르고, 둘을 먼저 띄운 뒤에 기다린다.
// 장의 목록은 값 정본과 결정을 고친 뒤 스크립트가 고른 것이라, 한 호출에 두 쪽이 함께 오지 않는다.
const judging = parallel(
  (args.judge_boards ?? []).map(
    (board) => () =>
      agent(boardPrompt(board), {
        label: "revise:" + board.name,
        phase: "아트보드 고치기(판단)",
        ...TIER.judge,
        agentType: "board-prep-files",
        schema: BOARD_RET,
      }).then((r) => ({ name: board.name, ...(r || { failed: true }) }))
  )
)
const reading = parallel(
  (args.read_boards ?? []).map(
    (board) => () =>
      agent(boardPrompt(board), {
        label: "revise:" + board.name,
        phase: "아트보드 고치기(읽기)",
        ...TIER.read,
        agentType: "board-prep-files",
        schema: BOARD_RET,
      }).then((r) => ({ name: board.name, ...(r || { failed: true }) }))
  )
)
const ledger = await ledgerFixing
const decisions = await decisionsFixing
const judged = await judging
const read = await reading

return { round: N, ledger, decisions, boards: [...judged, ...read] }
