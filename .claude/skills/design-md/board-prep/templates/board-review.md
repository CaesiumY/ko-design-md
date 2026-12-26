# 틀: 보드 검수 한 회차(네 축과 지적 합치기)

쓰는 티켓: #804

만든 보드를 네 축으로 나눠 병렬로 보고, 지적을 한 표로 합치는 워크플로의 뼈대다. 그대로는 돌지 않는다.
검수자는 아무것도 고치지 않는다. 지적만 돌려준다.

## 하는 일

| 축 | 무엇을 보는가 | 원본에서 남긴 것 |
| --- | --- | --- |
| 1. 원자료 대조 | 보드가 쓴 값을 원자료와 살아 있는 출처에 다시 대조한다 | 머리말만. 갈래마다의 일감은 전부 브랜드의 것이라 인자로 받는다 |
| 2. 보드와 값 정본 대조 | 보드 글, 값, 등급 표지, 이름이 값 정본과 같은가 | 거의 전부 |
| 3. 정책 대조 | 결정 후보와 보드 내용이 카탈로그 정책 원문과 맞는가 | 읽을 정책 파일 목록과 판정 방법. 이 브랜드에서 특히 볼 것은 인자로 받는다 |
| 4. 화면 품질과 분량 | 그려 낸 캡처 조각을 눈으로 본다 | 거의 전부 |
| 합치기 | 같은 원인의 지적을 묶고 고칠 장별로 정리한다. 판정을 새로 하지 않는다 | 전부 |

## 걷어 낸 것

| 원본에 박혀 있던 것 | 틀에서의 자리 |
| --- | --- |
| 축 1 의 갈래 다섯(로고, 글쓰기, 앱, 웹, 발행)과 그 안의 파일 이름, 주소, 항목 수, 조회일 | `args.source_parts` |
| 축 2 와 축 4 의 장 묶음(장 이름이 박힌 배열 둘) | `args.value_groups`, `args.visual_groups` |
| 축 2 의 "헷갈리는 값" 목록(한 글자 다른 색 값 두 쌍) | `args.confusables` |
| 축 2 에서 집계 숫자와 결정 목록을 대조하던 장 이름 | `args.summary_boards` |
| 축 3 의 "특히 볼 것" 여섯 가지, 선례로 열어 보던 다른 항목 둘, 검수 대상 장 이름 | `args.policy_focus`, `args.precedents`, `args.policy_boards` |
| 축 4 의 동작을 재는 장과 화면 재현 장의 이름, 나란히 볼 실제 캡처 파일 이름 | `args.interactive_boards`, `args.screen_boards`, `args.screen_refs` |
| 축 4 의 분량 비교 기준(다른 브랜드 보드의 경로) | `args.compare_note`. 없으면 그 줄을 뺀다 |
| 역슬래시로 경로를 잇던 코드 | `/` 로 잇는다 |
| 글자로 박은 모델 이름 | 맨 위 등급 상수 |

## 인자

| 이름 | 꼴 | 뜻 |
| --- | --- | --- |
| `dir`, `repo` | 글 | 캐시 폴더와 저장소 루트의 절대 경로. `/` 로 적는다 |
| `round` | 수 | 검수 회차 |
| `extra` | 글 | 이번 회차에만 덧붙이는 지시. 모든 에이전트의 글 끝에 붙는다 |
| `axes`, `boards` | `[수]`, `[장 이름]` | 일부 축이나 일부 장만 다시 볼 때 |
| `source_parts` | `[{ k, task }]` | 축 1 의 갈래. `task` 에 대상 항목, 직접 열 원자료, 하는 일을 적는다 |
| `value_groups`, `visual_groups` | `[[장 이름]]` | 축 2 와 축 4 에서 에이전트 하나가 함께 볼 장들 |
| `confusables` | 글 | 비슷해서 섞이기 쉬운 값의 쌍. 없으면 빈 글 |
| `summary_boards` | `[장 이름]` | 집계 숫자와 결정 목록을 싣는 장 |
| `policy_focus`, `precedents`, `policy_boards` | 글, 글, `[장 이름]` | 축 3 에서 이 브랜드에 특히 볼 것, 직접 열어 볼 선례, 검수 대상 장 |
| `interactive_boards`, `screen_boards` | `[장 이름]` | 동작을 재는 장, 화면을 재현한 장 |
| `screen_refs`, `compare_note` | 글 | 재현과 나란히 볼 실제 캡처, 분량을 견줄 기준 |

## 뼈대

```js
export const meta = {
  name: 'design-md-board-review',
  description: '디자인 보드 검수 한 회차: 네 축을 병렬로 보고 지적을 한 표로 합친다',
  phases: [
    { title: '축 1 출처 재확인', detail: '보드 값을 원자료와 지금 살아 있는 출처에 다시 대조' },
    { title: '축 2 값 대조', detail: '보드 글과 값 정본, 표지, 이름' },
    { title: '축 3 정책 대조', detail: '결정 후보와 보드를 카탈로그 정책 원문과 대조' },
    { title: '축 4 분량과 완성도', detail: '렌더 캡처 조각을 눈으로' },
    { title: '지적 합치기', detail: '같은 원인끼리 묶어 회차 기록을 쓴다' },
  ],
}

// 등급 표. 모든 agent 호출이 이 이름으로 받는다. 글자로 박은 모델 이름을 두지 않는다.
const TIER = {
  read_low: { model: 'sonnet', effort: 'low' },
  read: { model: 'sonnet', effort: 'medium' },
  judge: { model: 'opus', effort: 'medium' },
  deep: { model: 'opus', effort: 'high' },
}

const C = args.dir, R = args.repo, N = args.round
const EXTRA = args.extra ? `

이번 회차에 덧붙이는 지시(위 글과 어긋나면 이쪽이 맞다):
${args.extra}` : ''
const agentX = (prompt, opts) => agent(prompt + EXTRA, opts)
const p = (rel) => C + '/' + rel
const rp = (rel) => R + '/' + rel

const FIND = { type: 'object', properties: { id: { type: 'string' }, board: { type: 'string' }, severity: { type: 'string', enum: ['block', 'warn', 'note'] }, where: { type: 'string' }, problem: { type: 'string' }, evidence: { type: 'string' }, fix: { type: 'string' }, fix_owner: { type: 'string', enum: ['board', 'tokens', 'research', 'canvas', 'main', 'user-decision'] } }, required: ['id', 'board', 'severity', 'where', 'problem', 'evidence', 'fix', 'fix_owner'] }
const RET = { type: 'object', properties: { checked: { type: 'number' }, confirmed: { type: 'number' }, findings: { type: 'array', items: FIND }, not_measured: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' } }, required: ['checked', 'confirmed', 'findings', 'not_measured', 'summary'] }

const COMMON = `공통 규칙:
- 너는 검수자다. 어떤 파일도 고치지 않는다(지적만 돌려준다). 결과 파일도 쓰지 않는다.
- 작업 폴더(절대 경로): ${C}. 아트보드는 ${p('board-src/project')} 의 *.dc.html, 값 정본은 ${p('board-brief/tokens.json')} (entries 의 key, label, value, props, detail, grade, layer, usage, ids, source_url), 보드 명세는 ${p('board-brief/brief.md')}.
- 지적은 네가 직접 확인한 것만 낸다. "그럴 것 같다"는 지적이 아니다. 지적마다 where(보드 글의 한 구절을 글자 그대로), evidence(무엇을 어디서 보았는지: 파일 경로와 그 안의 글자, 또는 잰 값)를 적는다.
- severity: block = 값이 틀림, 등급이 틀림, 출처가 받치지 않는 주장, 정책 위반, 글자 겹침이나 잘림처럼 사용자가 보고 오해할 결함. warn = 고치면 나아지지만 오해는 없는 것. note = 참고.
- "값 정본에 없다"만으로는 결함이 아니다. (가정) 알약이나 (보드 명명) 알약이 붙은 자리는 값이 없어 보드가 정해 그린 것이라 표지가 있으면 정상이다. 표지 없이 지어낸 값만 지적한다.
- fix 는 고칠 사람이 그대로 따라 할 수 있게 적는다(어느 구절을 무엇으로). fix_owner: board(아트보드 글이나 그림을 고침), tokens(값 정본이 틀림), research(리서치 주장 자체가 틀림), canvas(캔버스 배치), main(메인이 다시 재야 함), user-decision(사용자가 정할 일).
- id 는 "${'r' + N}-축번호-머리글자-번호" 꼴(예: r${N}-2-comp-03).
- 한국어로 쓰고 가운뎃점 문자를 쓰지 않는다. 내장 브라우저는 쓰지 않는다.`

const want = (ax) => !args.axes || args.axes.includes(ax)
const only = (boards) => !args.boards || boards.some((b) => args.boards.includes(b))
const any = (group, names) => group.some((b) => (names || []).includes(b))

const jobs = []

// ---------- 축 1 ----------
if (want(1)) for (const a of args.source_parts) jobs.push(() => agentX(`너는 디자인 보드 검수의 축 1(보드가 쓴 값을 원자료와 살아 있는 출처에 다시 대조) 담당이다. 갈래: ${a.k}. 검수 ${N}회차.

${COMMON}

중요: 리서치 주장 파일(${p('deep-research/claims')}, ${p('deep-research/verify')})은 이미 한 번 판정된 글이다. 그 글과 보드를 견주는 것은 검증이 아니다. 아래 원자료를 직접 열어 값을 다시 읽거나 다시 잰다.

${a.task}

돌려줄 것: checked(본 항목 수), confirmed(원자료와 맞은 수), findings(어긋난 것), not_measured(재지 못한 것과 이유), summary(두세 문장).`, { label: 'a1:' + a.k, phase: '축 1 출처 재확인', ...TIER.read, schema: RET }).then((r) => ({ axis: 1, part: a.k, ...(r || { failed: true }) })))

// ---------- 축 2 ----------
if (want(2)) for (const g of args.value_groups) if (only(g)) jobs.push(() => agentX(`너는 디자인 보드 검수의 축 2(보드 글과 값 정본의 대조, 표지, 이름) 담당이다. 맡은 장: ${g.map((b) => b + '.dc.html').join(', ')}. 검수 ${N}회차.

${COMMON}

읽는다: 보드 명세의 (2)절(표지 어휘), (3)절, (6)절(공통 금지)과 (5)절의 맡은 장 명세. 맡은 장 파일 전부(길면 나누어 끝까지 읽는다. 일부만 읽고 판정하지 않는다). ${p('board-review/board-keys.json')} 에 장마다 적힌 값 정본 key 목록이 있다.
기계 검사가 낸 단서(판정이 아니다. 하나씩 직접 확인해 결함인지 가린다):
- ${p('board-render/check-pairing.json')}: 맡은 장의 leads. 카드 안의 색이나 등급 알약이 그 key 의 정본과 어긋나 보이는 자리다. 두 값을 일부러 나란히 놓은 비교 카드, (가정) 알약이 붙은 빌린 색은 정상이다.
- ${p('board-render/check-final.json')}: files 에서 맡은 장의 look(정본에 글자 그대로 없는 치수, 함수형 색, 헷갈리기 쉬운 색이 나온 자리).

하는 일:
1. 장에 적힌 key 마다(60개가 넘으면 단서가 걸린 것 전부와 나머지에서 고루 40개 이상) tokens.json 에서 그 key 를 Grep 으로 찾아, 보드 카드에 적힌 값, 속성, 쓰임 설명, 등급 알약이 항목의 value, props, detail, usage, grade 와 같은지 본다. 숫자나 색이 다르면 block. 견본이 칠한 색(style 의 background 등)이 적힌 값과 다른 것도 block.
2. 표지: 발행 알약은 grade 가 발행인 값에만. 관측 값에 "대표색", "primary", "브랜드 컬러", "강조색", "1차", "보조" 같은 역할 이름을 붙인 자리는 block(브랜드가 그렇게 발행하지 않았다). 보드가 붙인 묶음 이름에는 (보드 명명), 값 없이 그린 자리에는 (가정), 가짜 이름과 금액에는 더미 데이터 이름표가 있어야 한다.
3. ${args.confusables ? `헷갈리는 값: ${args.confusables} 같은 색처럼 놓거나 하나로 합쳐 부른 자리는 block.` : '헷갈리는 값: 이 브랜드에는 따로 적힌 쌍이 없다. 이 항목은 건너뛴다.'}
4. 지나친 일반화: 한 화면, 한 선택자에서만 본 값을 "버튼 색", "기본 반경" 처럼 적은 자리. CSS 규칙만 있고 렌더 표본이 없는 값을 화면에서 본 것처럼 적은 자리.
5. 보드 명세 (6)절의 금지를 어긴 자리, 명세가 요구했는데 빠진 절.
6. ${any(g, args.summary_boards) ? `맡은 장에 집계와 결정을 싣는 장이 있다: 집계 숫자(주장 수, 채택 수, 항목 수)를 ${p('board-brief/tokens-check.json')}, tokens.json 의 totals, ${p('deep-research/verify/adopted.json')} 의 길이로 직접 세어 대조한다. 결정 항목과 멈춤 조건은 ${p('board-brief/decisions.json')} 과 글자 대조(선택지가 빠지거나 추천이 바뀌지 않았는지).` : '(이 묶음에는 집계와 결정을 싣는 장이 없다.)'}

돌려줄 것: checked(본 key 수), confirmed(맞은 수), findings, not_measured, summary.`, { label: 'a2:' + g.join('+'), phase: '축 2 값 대조', ...TIER.read, schema: RET }).then((r) => ({ axis: 2, part: g.join('+'), ...(r || { failed: true }) })))

// ---------- 축 3 ----------
const POLICY_RET = { type: 'object', properties: { checked: { type: 'number' }, confirmed: { type: 'number' }, findings: { type: 'array', items: FIND }, decisions: { type: 'array', items: { type: 'object', properties: { decision: { type: 'string' }, option: { type: 'string' }, verdict: { type: 'string', enum: ['허용', '위반', '정책이 말하지 않음'] }, policy_quote: { type: 'string' }, policy_file: { type: 'string' }, same_as_decisions_json: { type: 'boolean' }, note: { type: 'string' } }, required: ['decision', 'option', 'verdict', 'policy_quote', 'policy_file', 'same_as_decisions_json'] } }, missing_decisions: { type: 'array', items: { type: 'string' } }, not_measured: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' } }, required: ['checked', 'confirmed', 'findings', 'decisions', 'missing_decisions', 'not_measured', 'summary'] }
if (want(3)) jobs.push(() => agentX(`너는 디자인 보드 검수의 축 3(보드의 결정 후보와 보드 내용을 카탈로그 정책 원문과 대조) 담당이다. 검수 ${N}회차. 이 축은 사용자에게 결정을 묻기 전에 통과해야 한다. 과거 온보딩에서 사용자가 고른 선택지가 나중에 정책 위반으로 뒤집힌 적이 있기 때문이다.

${COMMON}

정책 원문(요약본이 아니라 이 파일들을 직접 끝까지 읽는다):
- ${rp('.claude/rules/catalog.md')}: 로고 필수와 고르는 순서, primary 를 지어내지 않음, spacing 과 rounded 를 지어내지 않음, "발행"의 뜻, 역할 계층, dark- 접두, 등록처 표.
- ${rp('.claude/skills/design-md/SKILL.md')}: Logo candidates 단락(로고 파생 금지, 앱 아이콘 예외 조건), 디자인 보드 입력(Stage 2 질문).
- ${rp('.claude/skills/design-md/references/stage-4-inputs.md')}: Stage 4a 에서 4c 의 로고 해석, 보드 준비, 보드 승인 단계와 그 멈춤 규칙.
- ${rp('.claude/skills/design-md/references/stitch-format.md')}: 한 줄 소개(슬로건 금지), 출처는 공개 URL 만, 그림자는 elevation 맵, 글꼴 주소 키(스택 이름 뒤에 -src), components 맵, 다크 토큰 규칙.
- ${rp('.claude/skills/design-md/references/rubric-design.md')}, ${rp('.claude/skills/design-md/references/rubric-preview.md')}: 리뷰가 막는 것.
- ${rp('.claude/rules/preview.md')}: 프리뷰는 두 테마를 한 파일에, 설명 캡션 금지, (가정) 표지.
- ${rp('.claude/agents/research-collector.md')}: 출처 규칙(위키백과, 제3자 추출 사이트 금지).
- ${rp('docs/TAKEDOWN.md')} 와 ${rp('src/lib/logo-takedowns.ts')}: 권리자 요청 이력에 이 브랜드가 있는지.
선례 확인(주장하기 전에 직접 연다): ${args.precedents}

검수 대상: ${p('board-brief/decisions.json')} (결정과 선택지별 판정, 멈춤 조건. 개수는 파일에서 센다), ${args.policy_boards.map((b) => p('board-src/project/' + b + '.dc.html')).join(', ')}, 그리고 보드 전체가 정책을 어기는 자리.

하는 일:
1. 결정마다, 선택지마다 판정한다: 허용 / 위반 / 정책이 말하지 않음. 근거는 정책 파일의 구절을 글자 그대로 인용하고 파일 이름을 적는다. decisions.json 과 결정 장이 적은 판정이 네 판정과 다르면 block. 추천(A)이 위반이거나, 위반인 선택지가 "허용" 으로 적혀 있거나, 정책이 말하지 않는 것을 "허용" 이라 단정했으면 block.
2. 특히 본다: ${args.policy_focus}
3. 멈춤 조건의 판정(해당, 부분 해당, 해당 없음)이 증거와 맞는가. "해당" 인 조건이 있는데도 진행을 권하는 근거가 정책에 맞는가.
4. 결정 목록에 빠진 결정: 정책상 사용자가 정해야 하는데 보드가 묻지 않은 것(예: 한 줄 소개 문구, category, 역할 표 의무 여부).
5. 보드 내용의 정책 위반: 출처로 금지된 사이트를 쓴 자리, 슬로건 사용, 로고를 자르거나 색을 바꾼 그림.

돌려줄 것: findings(위 형식), decisions(결정 id 와 선택지마다 verdict 와 인용 근거, decisions.json 의 판정과 같은지), missing_decisions, summary. checked 는 판정한 선택지 수, confirmed 는 decisions.json 과 같은 판정 수.`, { label: 'a3:policy', phase: '축 3 정책 대조', ...TIER.deep, schema: POLICY_RET }).then((r) => ({ axis: 3, part: 'policy', ...(r || { failed: true }) })))

// ---------- 축 4 ----------
if (want(4)) for (const g of args.visual_groups) if (only(g)) jobs.push(() => agentX(`너는 디자인 보드 검수의 축 4(분량과 완성도를 렌더 캡처로 눈으로 본다) 담당이다. 맡은 장: ${g.join(', ')}. 검수 ${N}회차.

${COMMON}

캡처 조각: ${p('board-render/tiles')} 의 <장 이름>-01.png, -02.png … (장 전체 캡처를 세로 1500px 씩 자른 것. ${p('board-render/tiles/index.json')} 에 장마다 조각 목록). 맡은 장의 조각을 전부 Read 로 연다(하나도 건너뛰지 않는다).
읽는다: 보드 명세 (1)절과 (5)절의 맡은 장 명세(무엇이 실려야 하는지).
${any(g, [...(args.interactive_boards || []), ...(args.screen_boards || [])]) ? `동작 측정(메인이 Playwright 로 잼): ${p('board-render/probe.json')}. 장마다 컨트롤 수, hover 때 계산 스타일이 바뀐 수(hoverChanges), 포커스 윤곽이 보인 수(focusOutline), 클릭으로 화면이 바뀐 버튼 수(clickChanges), 24px 미만 컨트롤 수(smallTargets)와 컨트롤별 rows. 명세가 "동작" 을 요구한 컴포넌트(탭, 버튼 hover, 입력 focus 등)가 실제로 반응하는지 이 숫자로 판정한다. 값 정본에 hover 값이 없는 컴포넌트가 hover 에 반응하지 않는 것은 정상이다(값을 지어내면 안 된다). 탭처럼 선택 상태가 값으로 있는 컴포넌트가 눌러도 안 바뀌면 warn.` : ''}
${any(g, args.screen_boards) ? `화면 재현 장은 실제 캡처와 나란히 본다: ${args.screen_refs} 재현이 실제 화면의 구조(띠의 순서, 색이 놓인 자리, 모서리 모양, 글자 굵기의 차이)를 닮았는지, 실제에 없는 것을 그렸는지, 실제 화면의 눈에 띄는 요소를 빠뜨렸는지 본다. 그림 자리(회색 점선 상자)로 둔 것은 정상이다.` : ''}
${args.compare_note ? '분량 비교 기준: ' + args.compare_note : ''}

하는 일(조각마다):
1. 글자가 겹친 곳, 상자 밖으로 삐져나간 글, 잘린 글, 줄이 어색하게 꺾인 긴 영문 key 나 주소.
2. 빈 카드, 내용 없이 제목만 있는 절, 아래쪽에 크게 남은 빈 자리.
3. 대비가 낮아 읽기 어려운 글(밝은 견본 위 흰 글 등), 지나치게 작은 글.
4. 그림: 찌그러진 비율, 흐릿하게 늘린 작은 그림, 흰 바탕 위 흰 로고처럼 안 보이는 그림, 깨진 그림.
5. 사용자가 이 장만 보고 "이 브랜드의 이 부분은 이렇구나" 를 알 수 있는가. 값 표만 있고 눈으로 보이는 견본이 없는 절, 견본은 있는데 무엇인지 이름이 없는 절.
6. 명세가 요구한 절이 다 있는가. 빠진 것을 이름으로 적는다.
7. 가운뎃점, 이모지, 영어로 남은 설명 문장, 어색한 한국어.

돌려줄 것: checked(본 조각 수), confirmed(문제없던 조각 수), findings, not_measured, summary(장마다 한 줄 평).`, { label: 'a4:' + g.join('+'), phase: '축 4 분량과 완성도', ...TIER.read, schema: RET }).then((r) => ({ axis: 4, part: g.join('+'), ...(r || { failed: true }) })))

const results = (await parallel(jobs)).filter(Boolean)
const all = results.flatMap((r) => (r.findings || []).map((f) => ({ axis: r.axis, part: r.part, ...f })))
const policy = results.find((r) => r.axis === 3)

// ---------- 지적 합치기 ----------
const MERGE_RET = { type: 'object', properties: { file: { type: 'string' }, axes: { type: 'array', items: { type: 'object', properties: { axis: { type: 'number' }, pass: { type: 'string' }, blocks: { type: 'number' }, warns: { type: 'number' } }, required: ['axis', 'pass', 'blocks', 'warns'] } }, totals: { type: 'object', properties: { findings: { type: 'number' }, block: { type: 'number' }, warn: { type: 'number' }, note: { type: 'number' } }, required: ['findings', 'block', 'warn', 'note'] }, boards_with_blocks: { type: 'array', items: { type: 'string' } }, conflicts: { type: 'array', items: { type: 'string' } } }, required: ['file', 'axes', 'totals', 'boards_with_blocks', 'conflicts'] }
const merged = await agentX(`너는 디자인 보드 검수 ${N}회차의 지적을 한 표로 합치는 담당이다. 판정을 새로 하지 않는다. 같은 원인의 지적을 묶고, 고칠 장별로 정리해 파일로 쓴다.

축별 결과 요약: ${JSON.stringify(results.map((r) => ({ axis: r.axis, part: r.part, failed: !!r.failed, checked: r.checked, confirmed: r.confirmed, findings: (r.findings || []).length, blocks: (r.findings || []).filter((f) => f.severity === 'block').length, not_measured: r.not_measured, summary: r.summary })))}

지적 전체(${all.length}건): ${JSON.stringify(all)}

축 3 의 결정별 판정: ${JSON.stringify(policy ? { decisions: policy.decisions, missing_decisions: policy.missing_decisions } : null)}

하는 일:
1. 같은 자리의 같은 문제를 여러 축이 지적했으면 하나로 묶는다(ids 에 원래 id 를 모두 남긴다). severity 는 가장 센 것을 따른다. 서로 반대되는 지적(한쪽은 값이 틀렸다, 한쪽은 맞다)은 묶지 말고 conflict 로 표시한다.
2. 지적을 고칠 장(board)별로 모으고, 장마다 block, warn, note 순으로 놓는다. fix_owner 가 tokens, research, main, user-decision 인 것은 장 목록과 별도로 모은다.
3. 축별 통과 여부: 축 1 은 block 0 이고 실패한 갈래가 없으면 통과. 축 2 는 block 0 이면 통과. 축 3 은 block 0 이고 decisions 의 same_as_decisions_json 이 전부 true 면 통과. 축 4 는 block 0 이면 통과. 에이전트가 실패(failed)한 갈래가 있으면 그 축은 "재지 않음" 이지 통과가 아니다.
4. 파일로 쓴다: ${p('board-review/board-review-' + N + '.json')}. 모양: {"round": ${N}, "axes": [{"axis", "name", "pass", "checked", "confirmed", "blocks", "warns", "notes", "not_measured": []}], "by_board": {"<장 이름>": [{"id", "ids", "axis", "severity", "where", "problem", "evidence", "fix", "fix_owner", "conflict"}]}, "other_owners": [같은 모양], "policy_decisions": [축 3 의 decisions 그대로], "missing_decisions": [], "totals": {"findings", "block", "warn", "note"}}. 지적의 글(where, problem, evidence, fix)은 줄이지 말고 그대로 옮긴다.
쓴 뒤 다시 열어 JSON 으로 읽히는지 확인한다. 가운뎃점 문자를 쓰지 않는다.`, { label: 'merge', phase: '지적 합치기', ...TIER.read_low, schema: MERGE_RET })

return { round: N, agents: results.map((r) => ({ axis: r.axis, part: r.part, failed: !!r.failed, checked: r.checked, confirmed: r.confirmed, n: (r.findings || []).length, blocks: (r.findings || []).filter((f) => f.severity === 'block').length, summary: r.summary, not_measured: r.not_measured })), merged }
```

## 축 1 의 일감 글에 넣던 것

원본의 갈래 다섯에서 브랜드를 걷으면 아래가 남는다. `source_parts` 의 `task` 를 짓는 쪽이 참고한다.

- 대상(값 정본의 어느 key 머리, 몇 개 이상), 직접 열 원자료(주장 파일이 아니라 내려받은 파일, 그림, 살아 있는 주소), 하는 일을 차례로 적는다.
- 그림 파일의 가로세로는 파일 머리에서 직접 읽어 대조한다. 색은 그림을 열어 눈으로 보고, 픽셀 값은 세 곳 이상 다시 잰다.
- 보드에 올린 그림이 원본과 같은 파일인지 해시로 대조한다(가공 없음의 증거).
- 살아 있는 출처는 지금 다시 받아, 받아 둔 사본과 달라졌으면 그것도 알린다. 값이 파일 어딘가에 있기만 하고 그 선택자의 것이 아니면 block.
- 스크린샷에서 읽은 값은 채널당 2 이상 다르면 block, 1 차이는 note.
- 발행 표지를 단 것 가운데 발행물에 없는 것, 원문보다 세게 쓴 것, 슬로건을 꾸밈 문구로 쓴 자리, 화면용 값이 없는 색에 값을 지어 넣은 자리를 지적한다.
- 가이드 문장을 길게 통째로 옮긴 자리(한 덩어리 200자 이상)는 warn 으로 알린다.
- 검증자 한 명만 본 약한 검증에서 온 값은 대상에 반드시 넣는다.

## 맞는 기준 입력

| 무엇 | 기준 입력 |
| --- | --- |
| 합치기가 쓰는 회차 기록 | `fixtures/<브랜드>/review/board-review-1.json` |
| 장마다의 값 정본 key 목록 | `fixtures/<브랜드>/review/board-keys.json` |
| 회차 사이에 값 정본에서 바뀐 key | `fixtures/<브랜드>/review/changed-keys-r1.json` |
| 값 대조가 읽을 작은 아트보드 | `fixtures/sample-board/Sample.dc.html` |

## 원본과 스펙이 다른 곳

- 축 2: 원본은 에이전트가 값 정본에 없는 값까지 찾았다. 스펙(#783)은 값 정본에 없는 값을 스크립트가 먼저 뽑고 에이전트는 이름과 값의 짝만 보게 했다. 위 글의 "기계 검사가 낸 단서" 두 파일이 그 스크립트의 출력 자리다.
- 등급: 원본의 축 1, 2, 4 는 읽기 등급, 축 3 은 깊은 판단 등급, 합치기는 낮은 읽기 등급이었다. 스펙과 같다.
- 스펙은 지적을 원문과 맞대는 단계를 새로 두었다(#805). 이 틀에는 없다.
- 합치기: 원본은 에이전트가 축별 통과와 합계를 셌다. 지금은 갈래별 결과를 `parts` 로 남기기만 하고 `revise check` 가 센다.
