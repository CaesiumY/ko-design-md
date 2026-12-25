# 틀: 아트보드 저자와 수정

쓰는 티켓: #800, #805

아트보드를 장마다 한 명이 쓰고, 검수 뒤에는 지적된 곳만 고치는 워크플로의 뼈대다. 그대로는 돌지 않는다.

## 하는 일

1. 장마다 에이전트 하나가 보드 명세와 값 정본을 읽고 아트보드 한 장을 쓴다. 서로 보지 않는다.
2. 쓴 사람이 스스로 형식 검사와 로컬 렌더를 돌리고, 그려진 그림을 열어 눈으로 본다. 문제가 있으면 세 번까지 고친다.
3. 수정 모드에서는 이미 쓰인 파일에서 지적된 곳만 고친다. 처음부터 다시 쓰지 않는다.

## 걷어 낸 것

| 원본에 박혀 있던 것 | 틀에서의 자리 |
| --- | --- |
| 장 12개의 이름, 번호, 모델과 노력 수준 | `args.boards`. 등급은 보드 명세의 등급 열에서 온다 |
| 형식 예시로 가리키던 다른 브랜드 보드의 경로 | `args.example_note`. 없으면 그 줄을 뺀다 |
| 형식 검사와 렌더 스크립트의 캐시 안 경로, 런타임 파일 경로 | `args.check_cmd`, `args.render_cmd` |
| 값 정본을 층 네 개의 파일 이름으로 부르던 줄 | `args.ledger_files` |
| 캔버스 조립 에이전트: 줄 다섯 개의 장 이름, 줄 제목, 스티키 메모 문구, 보드 제목 | 뺐다. 자리 계산은 스크립트로 내려갔다(`../references/board-prep-board.md`, #799) |
| 수정 스크립트 셋에 박혀 있던 지적 번호와 고칠 값 | `args.revise` 의 `instruction`. 회차마다 스크립트를 따로 쓰지 않는다 |
| 역슬래시로 경로를 잇던 코드, 슬래시 경로를 따로 만들던 줄 | `/` 로 잇는 한 벌 |
| 글자로 박은 모델 이름, 수정 때 장 정보가 없으면 쓰던 기본 모델 | 맨 위 등급 상수. 기본값을 두지 않는다 |

## 인자

| 이름 | 꼴 | 뜻 |
| --- | --- | --- |
| `dir` | 글 | 캐시 폴더의 절대 경로. `/` 로 적는다 |
| `boards` | `{ 장 이름: { n, tier } }` | 장 번호와 등급. `tier` 는 등급 상수의 이름 |
| `files` | `[장 이름]` | 이번에 새로 쓸 장 |
| `revise` | `{ 장 이름: { instruction, files } }` | 이번에 고칠 장과 고칠 것. `files` 는 함께 다시 그려 볼 장(없으면 그 장 하나) |
| `ledger_files` | `[글]` | 값 정본 파일 이름 |
| `check_cmd` | 글 | 형식 검사 명령 한 줄 |
| `render_cmd` | 글 | 렌더 명령 한 줄. 장 이름 자리는 `{name}` 으로 적는다 |
| `example_note` | 글 | 형식 예시가 있으면 그것을 가리키는 한 줄 |

## 뼈대

```js
export const meta = {
  name: 'design-md-artboards',
  description: '아트보드를 장마다 한 명이 쓰거나 지적된 곳만 고치고, 쓴 사람이 로컬 렌더로 스스로 확인한다',
  phases: [{ title: '아트보드 작성', detail: '장마다 한 명. 등급은 보드 명세의 등급 열대로' }],
}

// 등급 표. 모든 agent 호출이 이 이름으로 받는다. 글자로 박은 모델 이름을 두지 않는다.
const TIER = {
  read_low: { model: 'sonnet', effort: 'low' },
  read: { model: 'sonnet', effort: 'medium' },
  judge: { model: 'opus', effort: 'medium' },
  deep: { model: 'opus', effort: 'high' },
}

const C = args.dir
const p = (rel) => C + '/' + rel
const render = (name) => args.render_cmd.split('{name}').join(name)
const tierOf = (name) => {
  const b = args.boards[name]
  if (!b || !TIER[b.tier]) throw new Error('장 목록에 없거나 등급이 없는 장: ' + name)
  return TIER[b.tier]
}

const RET = { type: 'object', properties: { file: { type: 'string' }, w: { type: 'number' }, h: { type: 'number' }, is_interactive: { type: 'boolean' }, token_keys: { type: 'array', items: { type: 'string' } }, images: { type: 'array', items: { type: 'string' } }, image_requests: { type: 'array', items: { type: 'object', properties: { what: { type: 'string' }, why: { type: 'string' } }, required: ['what', 'why'] } }, assumptions: { type: 'array', items: { type: 'string' } }, self_check: { type: 'object', properties: { check_blocks_left: { type: 'number' }, render_ok: { type: 'boolean' }, clipped_left: { type: 'number' }, overlaps_left: { type: 'number' }, broken_images: { type: 'number' }, looked_at_png: { type: 'boolean' }, notes: { type: 'string' } }, required: ['check_blocks_left', 'render_ok', 'clipped_left', 'overlaps_left', 'broken_images', 'looked_at_png', 'notes'] } }, required: ['file', 'w', 'h', 'is_interactive', 'token_keys', 'images', 'image_requests', 'assumptions', 'self_check'] }

const author = (name) => {
  const b = args.boards[name]
  return agent(`너는 디자인 보드의 아트보드 한 장을 쓰는 작성자다. 맡은 장: ${b.n}. ${name}.dc.html. 다른 장은 다른 작성자가 동시에 쓴다. 네 파일 하나만 쓴다.

작업 폴더(절대 경로): ${C}
먼저 읽는다(이 순서로, 전부):
1. ${p('board-brief/dc-format.md')}: 파일 형식 규칙. 어기면 오류 없이 조용히 안 보인다.
2. ${p('board-brief/brief.md')}: (1)~(4)절, (6)절, (7)절 전부와 (5)절 가운데 "### ${b.n}. ${name}.dc.html" 명세. 다른 장의 명세는 읽지 않아도 된다.
3. ${p('board-brief/assets.md')}: 그림 주소 표. 그림을 쓸 때는 로컬 사본(「그림」 칸의 경로, 항목별 캐시 기준)을 Read 로 열어 무엇이 그려져 있는지 확인하고 쓴다.
4. 명세가 지목한 값: ${args.ledger_files.map((f) => p('board-brief/' + f)).join(', ')} 가운데 명세가 부른 파일. 명세가 key 머리로 부르면 그 머리의 항목을 Grep 으로 찾아 전부 읽는다. 값은 항목의 value, props, detail, usage, grade 를 글자 그대로 옮긴다.
${args.example_note ? '5. 형식 예시(구조와 밀도만 참고, 내용과 색은 가져오지 않는다): ' + args.example_note : ''}

쓴다: ${p('board-src/project/' + name + '.dc.html')}
- 한 파일에 뼈대 전체. 루트 div 의 width, height(px)와 data-props 의 $preview 가 같아야 한다.
- 보드에 실리는 모든 값은 값 정본에 있어야 하고, 값 옆에 그 항목의 등급 알약을 단다. 값 정본에 없는 색을 쓰면 기계 검사에서 반려된다(보드 장식 색 허용 목록의 색, 값 정본의 색, (가정) 알약을 단 자리의 색만 통과한다).
- 사용자가 이 보드를 보고 DESIGN.md 와 프리뷰를 만들지 결정한다. 그러니 값만 나열하지 말고 눈으로 보이게 한다(견본, 실제 크기 글자, 동작하는 컴포넌트, 실물 그림). 설명 글은 짧게.
- 내용이 잘리지 않게 높이를 넉넉히 잡되, 아래에 큰 빈 자리가 남으면 줄인다.

쓴 뒤 스스로 확인한다(Bash 로 실행. 경로의 슬래시는 그대로 둔다):
A) 형식 검사: ${args.check_cmd}
   출력에서 "${name}.dc.html" 줄과 그 아래 BLOCK 줄을 본다(다른 파일의 줄은 다른 작성자 몫이라 무시한다). BLOCK 이 0 이 될 때까지 고친다.
B) 렌더: ${render(name)}
   출력 한 줄을 본다: taller, wider(내용이 루트보다 큼), clipped(잘린 요소), overlaps(글자 겹침), brokenImg(깨진 그림), holes(안 풀린 구멍), err(콘솔 오류). 자세한 것은 ${p('board-render/out/' + name + '/render-report.json')}.
   그리고 ${p('board-render/out/' + name + '/' + name + '.png')} 를 Read 로 열어 눈으로 본다: 글자가 겹치거나 잘린 곳, 빈 카드, 깨진 그림, 지나치게 빈 아래쪽, 읽기 어려운 대비.
   문제가 있으면 고치고 A, B 를 다시 돌린다(최대 3번). 의도한 겹침(예: 배지가 카드 모서리에 걸침)이나 화면 재현에서 일부러 자른 것은 남겨도 되고 self_check.notes 에 적는다.
한국어로 쓰고 가운뎃점 문자를 쓰지 않는다. 내장 브라우저와 웹 검색은 쓰지 않는다. 다른 장의 파일, 값 정본, 명세를 고치지 않는다.

돌려줄 것: brief.md (7)절의 모양에 self_check 를 더한다.`, { label: 'board:' + name, phase: '아트보드 작성', ...tierOf(name), schema: RET }).then((r) => ({ name, ...(r || { failed: true }) }))
}

// 고쳐 쓰기 모드: 있는 파일에서 지적된 곳만 고친다(처음부터 다시 쓰지 않는다)
const REVISE_RET = { type: 'object', properties: { files: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, w: { type: 'number' }, h: { type: 'number' }, is_interactive: { type: 'boolean' } }, required: ['file', 'w', 'h'] } }, fixed: { type: 'array', items: { type: 'string' } }, not_fixed: { type: 'array', items: { type: 'object', properties: { finding: { type: 'string' }, why: { type: 'string' } }, required: ['finding', 'why'] } }, self_check: { type: 'object', properties: { check_blocks_left: { type: 'number' }, render_ok: { type: 'boolean' }, clipped_left: { type: 'number' }, overlaps_left: { type: 'number' }, looked_at_png: { type: 'boolean' }, notes: { type: 'string' } }, required: ['check_blocks_left', 'render_ok', 'looked_at_png', 'notes'] } }, required: ['files', 'fixed', 'not_fixed', 'self_check'] }

const reviser = (name, job) => agent(`너는 디자인 보드의 아트보드 ${name}.dc.html 을 고치는 담당이다. 이 파일은 이미 쓰여 있다. **처음부터 다시 쓰지 않는다.** 아래 지적된 곳만 Edit 로 고치고, 지적과 무관한 곳은 글자 하나 바꾸지 않는다.

작업 폴더(절대 경로): ${C}
먼저 읽는다:
1. ${p('board-brief/dc-format.md')}: 파일 형식 규칙. 어기면 오류 없이 조용히 안 보인다.
2. ${p('board-brief/brief.md')} 의 (2)절(표지 어휘), (3)절(보드 장식 색 허용 목록, 글꼴, 공통 머리), (6)절(공통 금지)와 (5)절의 "${name}.dc.html" 명세.
3. 고칠 파일: ${p('board-src/project/' + name + '.dc.html')} (전부 읽는다. 길면 나누어 읽는다)
4. 값을 고쳐야 하면 ${p('board-brief/tokens.json')} 에서 해당 key 를 Grep 으로 찾아 value, props, detail, usage, grade 를 글자 그대로 옮긴다. 값 정본에 없는 값을 지어내지 않는다. 값이 없어 보드가 정해 그린 자리는 (가정) 알약을 단다.
5. 그림을 바꾸거나 더하면 ${p('board-brief/assets.md')} 의 주소를 글자 그대로 복사한다.

고칠 것:
${job.instruction}

고친 뒤 스스로 확인한다(Bash 로 실행. 경로의 슬래시는 그대로 둔다):
A) ${args.check_cmd}  : 네 파일 줄의 BLOCK 이 0 이어야 한다(다른 파일 줄은 무시).
B) ${(job.files || [name]).map((n) => render(n)).join('\n   ')}
   출력의 taller, wider, clipped, overlaps, brokenImg, holes, err 를 보고, PNG(${p('board-render/out/' + name + '/' + name + '.png')})를 Read 로 열어 고친 자리를 눈으로 본다. 내용 높이가 바뀌었으면 루트 div 의 height 와 data-props 의 $preview height 를 같은 값으로 맞춘다(내용이 잘리지 않고 아래 빈 자리가 크게 남지 않게). **높이는 8000 을 넘을 수 없다.**
한국어로 쓰고 가운뎃점 문자를 쓰지 않는다. 내장 브라우저와 웹 검색은 쓰지 않는다. 지시받지 않은 다른 장의 파일, 값 정본, 명세를 고치지 않는다.

돌려줄 것: 고친 지적마다 한 줄(fixed: 지적 id 또는 요약, 무엇을 어떻게), 고치지 않은 지적과 이유(not_fixed), 파일별 최종 크기.`, { label: 'revise:' + name, phase: '아트보드 작성', ...tierOf(name), schema: REVISE_RET }).then((r) => ({ name, ...(r || { failed: true }) }))

const names = args.files || []
const reviseJobs = Object.entries(args.revise || {})
const written = (await parallel([...names.map((n) => () => author(n)), ...reviseJobs.map(([n, job]) => () => reviser(n, job))])).filter(Boolean)
return { written }
```

## 보드 명세가 갖출 절

저자와 수정 담당의 지시문은 보드 명세(`brief.md`)의 절을 번호로 부른다. 명세를 쓰는 쪽(#800)이 이 번호를 지켜야 위 글이 맞는다.
원본의 명세에서 장 12개의 내용과 결정 후보 일곱은 걷었고 절의 뼈대만 남긴다.

| 절 | 내용 |
| --- | --- |
| (1) | 보드가 말하려는 것. 다섯 문장 이내 |
| (2) | 표지 어휘: 발행, 관측(미발행), 스크린샷 판독, (보드 명명), (가정), 미확인. 언제 다는지와 표지의 모양(작은 알약 꼴 이름표). 값 옆에는 항상 등급 표지가 붙는다 |
| (3) | 보드 자체의 꾸밈. 바탕, 카드, 구분선, 설명 글자색을 중립 회색 계열로 정한 색 목록이 "보드 장식 색 허용 목록"이다. 브랜드 색을 보드 장식에 쓰지 않는다. 보드 글꼴, 제목과 본문과 캡션의 크기와 굵기, 카드 반경과 여백, 공통 머리의 마크업 예시 한 벌 |
| (4) | 대체 서체. 불러올 수 없는 브랜드 서체를 무엇으로 그리는지와 "대체 서체로 렌더" 표지 |
| (5) | 장마다의 명세. 파일 이름, 제목, 등급, 권장 크기(폭 1440 기본), 말하려는 것 한 문장, 구획별 내용(쓸 값은 값 정본의 파일과 key 로 지목), 쓸 그림(`board-prep/logo/index.json` 의 로고 후보와 화면 캡처 가운데, 항목별 캐시 기준의 파일 경로로 지목. 주소 표는 이 경로로 찾는다), 동작, 하지 말 것. 장 제목 줄은 "### N. 이름.dc.html" 꼴 |
| (6) | 모든 장에 공통인 금지. 값 지어내기, 관측 값에 역할 이름 붙이기, 슬로건을 소개 문구로 쓰기, 브랜드가 서빙하는 폰트 파일 걸기, 그림 가공, 관측되지 않은 테마의 값을 관측한 것처럼 싣기, 위키나 제3자 사이트를 출처로 쓰기, 가운뎃점 문자 |
| (7) | 작성자가 돌려줄 것. 파일 이름, w, h, is_interactive, 쓴 값 정본 key 목록, 쓴 그림의 파일 경로 목록, image_requests, 가정한 것 |

결정 후보 파일의 꼴은 원본 그대로 남긴다. 항목 일곱 개와 멈춤 조건 여섯 개의 내용은 걷었다.

```json
{
  "decisions": [
    {
      "id": "<결정 이름>",
      "question": "사용자가 겪는 장면으로 쓴 질문",
      "options": [
        {
          "key": "A",
          "label": "짧은 이름",
          "what": "고르면 무엇이 달라지는지",
          "evidence_ids": ["<주장 id>"],
          "policy": "허용 | 정책 위반 | 정책이 말하지 않음",
          "policy_basis": "정책 파일과 그 문장 요지"
        }
      ],
      "recommendation": "A",
      "why": "한두 문장",
      "board_assumption": "사용자 결정 전까지 보드는 어떻게 그렸는지"
    }
  ],
  "stop_conditions": [{ "condition": "…", "status": "해당 | 해당 없음 | 부분 해당", "note": "…" }]
}
```

정책 위반인 선택지는 숨기지 않고 "정책 위반"으로 표시해 둔다. 사용자에게 묻기 전에 걸러 내기 위해서다.

## 값 정본과 결정 후보를 먼저 고친다

검수 뒤의 수정은 값 정본과 결정 후보가 먼저고 아트보드가 나중이다. 아트보드는 값 정본을 글자 그대로 옮기기 때문이다.
원본은 이 둘을 회차마다 따로 쓴 스크립트로 돌렸고, 글의 대부분이 그 회차의 지적 번호와 고칠 값이었다.
그것을 걷으면 아래 두 뼈대가 남는다. 지적 목록은 `args.findings_note` 로, 회차는 `args.round` 로 받는다.

```js
const C = args.dir, R = args.repo, N = args.round
const p = (rel) => C + '/' + rel
const rp = (rel) => R + '/' + rel

const LEDGER_FIX_RET = { type: 'object', properties: { changed: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, finding: { type: 'string' }, field: { type: 'string' }, before: { type: 'string' }, after: { type: 'string' } }, required: ['key', 'finding', 'field', 'before', 'after'] } }, not_applied: { type: 'array', items: { type: 'object', properties: { finding: { type: 'string' }, why: { type: 'string' } }, required: ['finding', 'why'] } }, rows_added: { type: 'number' }, check_last_line: { type: 'string' } }, required: ['changed', 'not_applied', 'rows_added', 'check_last_line'] }
const DECISION_FIX_RET = { type: 'object', properties: { changes: { type: 'array', items: { type: 'string' } }, decisions: { type: 'number' }, stop_conditions: { type: 'number' }, rejected: { type: 'array', items: { type: 'object', properties: { finding: { type: 'string' }, why: { type: 'string' } }, required: ['finding', 'why'] } }, new_decisions: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, recommended: { type: 'string' }, verdicts: { type: 'string' } }, required: ['id', 'recommended', 'verdicts'] } } }, required: ['changes', 'decisions', 'stop_conditions', 'rejected', 'new_decisions'] }

const [ledgerFix, decisionFix] = await parallel([
  () => agent(`너는 디자인 보드의 값 정본을 고치는 담당이다. 검수 ${N}회차가 "값 정본이 틀렸다"고 지적한 것을 원자료에서 다시 확인하고 고친다.

작업 폴더(절대 경로): ${C}
지적 목록: ${p('board-review/board-review-' + N + '.json')} 의 other_owners 배열에서 fix_owner 가 "tokens" 또는 "research" 인 것 전부와, by_board 안의 지적 가운데 fix 가 값 정본을 고치라고 한 것. 지적마다 where, problem, evidence, fix 가 있다.
${args.findings_note}
값 정본 파일: ${args.ledger_files.map((f) => p('board-brief/' + f)).join(', ')}. **${p('board-brief/tokens.json')} 은 이것들을 합쳐 만드는 파일이라 직접 고치지 않는다.**
원자료: ${args.sources_note}

지적마다 하는 일:
1. 지적의 evidence 를 원자료에서 직접 다시 확인한다(Grep 으로 그 규칙을 찾거나 픽셀을 다시 잰다). 지적이 틀렸으면 고치지 않고 not_applied 에 이유와 함께 적는다.
2. 근거 행을 남긴다. ${p('deep-research/verify/review-adopted.json')} 을 {"note": "검수에서 원자료를 다시 보고 확인한 값. 값 정본의 근거 행으로 쓴다", "rows": [...]} 모양으로 쓴다. 행: {"id": "rev${N}-01" 부터 차례로, "from_finding": 지적 id, "status": "채택", "statement": 무엇이 어떤 값인지 한두 문장, "value": 값, "kind": 주장 표와 같은 값, "layer": 주장 표와 같은 값, "source_url": 공개 주소, "evidence": 원자료에서 본 글자 그대로, "how_checked": "검수 ${N}회차 재확인, ${args.today}"}. 고친 값에 들어가는 모든 #색 값과 px 값은 이 행의 statement, value, evidence 어딘가에 글자 그대로 있어야 한다(기계 대조가 그렇게 본다).
3. 해당 값 정본 항목을 Edit 로 고친다: value, props, detail, usage, source_url 가운데 틀린 칸만. ids 배열 끝에 새 근거 행 id 를 더한다. key 는 바꾸지 않는다. 항목을 지우지 않는다. 등급(grade)은 지적이 등급을 문제 삼을 때만 바꾼다.
4. 다 고친 뒤 Bash 로 실행: ${args.ledger_check_cmd} . 출력의 blocks 가 0 이 될 때까지 고친다(BLOCK 줄이 무엇이 근거 행에 없는지 알려 준다). 원래 있던 warns 는 그대로 둔다.
한국어로 쓰고 가운뎃점 문자를 쓰지 않는다. 아트보드, 보드 명세, 결정 후보는 건드리지 않는다. 내장 브라우저는 쓰지 않는다.

돌려줄 것: 고친 항목마다 {key, finding, field, before, after}, 고치지 않은 지적과 이유, 기계 대조의 마지막 출력 한 줄.`, { label: 'fix:tokens', phase: '값 정본 고치기', ...TIER.judge, schema: LEDGER_FIX_RET }),
  () => agent(`너는 디자인 보드의 결정 후보 파일을 고치는 담당이다. 검수 ${N}회차의 축 3(정책 대조)이 결정 후보의 정책 판정을 뒤집었거나 빠진 결정을 찾았다. 사용자에게 묻기 전에 이 파일이 정책과 맞아야 한다.

고칠 파일: ${p('board-brief/decisions.json')}. 먼저 전부 읽어 모양을 파악하고 같은 모양을 지킨다.
검수 결과: ${p('board-review/board-review-' + N + '.json')} 의 policy_decisions(선택지마다 verdict, policy_quote, policy_file, same_as_decisions_json), missing_decisions, 그리고 축 3 의 지적 전부.
${args.findings_note}
정책 원문(지적의 인용이 맞는지 직접 확인한다): ${rp('.claude/rules/catalog.md')}, ${rp('.claude/skills/design-md/SKILL.md')}, ${rp('.claude/skills/design-md/references/stage-4-inputs.md')}, ${rp('.claude/skills/design-md/references/stitch-format.md')}, ${rp('.claude/skills/design-md/references/rubric-design.md')}, ${rp('.claude/rules/preview.md')}, ${rp('.claude/agents/research-collector.md')}.

하는 일:
1. same_as_decisions_json 이 false 인 선택지의 판정을 축 3 의 판정으로 고친다. 근거는 정책 구절을 글자 그대로 인용하고 파일 이름을 적는다. 나머지 지적도 fix 대로 반영한다.
2. 멈춤 조건마다 "해당" 일 때 무엇을 뜻하는지 한 줄을 둔다. "해당" 이 실행을 자동으로 멈춘다는 뜻인지, 사용자가 그 사실을 알고 진행 여부를 정한다는 뜻인지를 가른다.
3. 빠진 결정을 세 묶음으로 정리한다: 사용자가 이미 정한 것(묻지 않는다), 새 결정(같은 모양으로 더한다. 선택지마다 정책 판정과 인용, 추천 하나, 사용자가 겪는 장면으로 쓴 질문), 이 보드에서 정하지 않고 스킬의 뒤 단계가 묻는 것.
4. 저장소에서 확인한 사실은 새 표지를 만들지 않고 글 안에 "(저장소 파일에서 확인: 경로)" 라고 적는다. "코드에 그렇게 적혀 있다" 와 "실제로 그렇게 그려진다" 를 구분해 적는다.
5. 맨 위에 "revised": {"round": ${N}, "date": "${args.today}", "changes": [바꾼 것 한 줄씩]} 을 더한다.
쓴 뒤 Bash 로 JSON 으로 읽히는지 확인한다. 한국어로 쓰고 가운뎃점 문자를 쓰지 않는다. 결정 질문은 사용자가 화면에서 겪는 장면으로 쓴다(은어 대신 쉬운 말, 선택지 이름도 눈에 보이는 결과로). 다른 파일은 고치지 않는다.

돌려줄 것: 바꾼 것 목록, 결정 수와 멈춤 조건 수, 축 3 의 지적 가운데 받아들이지 않은 것과 이유(정책 원문과 대조해 지적이 틀렸을 때만).`, { label: 'fix:decisions', phase: '결정 후보 고치기', ...TIER.judge, schema: DECISION_FIX_RET }),
])
```

이 뼈대가 더 받는 인자: `repo`(저장소 루트), `round`, `today`, `findings_note`(이번 회차에 특별히 볼 지적과 메인 대화가 이미
직접 확인한 사실), `sources_note`(다시 열어 볼 원자료의 자리), `ledger_check_cmd`(값 정본 기계 대조 명령 한 줄).

## 맞는 기준 입력

| 무엇 | 기준 입력 |
| --- | --- |
| 수정 뒤 값 정본에서 바뀐 key 의 기록 | `fixtures/<브랜드>/review/changed-keys-r1.json` |
| 아트보드의 폭과 높이, 캔버스의 자리 | `fixtures/<브랜드>/board/canvas.json` |
| 이 형식으로 그린 작은 아트보드 | `fixtures/sample-board/Sample.dc.html` |
| 수정이 받는 지적의 꼴 | `fixtures/<브랜드>/review/board-review-1.json` 의 `by_board` |

## 원본과 스펙이 다른 곳

- 원본은 수정 때 장 정보가 없으면 읽기 등급으로 떨어지는 기본값이 있었고, 그 탓에 한 장이 그릴 때와 다른 모델로 돌았다. 이 뼈대는 기본값을 두지 않고, 장 목록에 없는 장이면 멈춘다.
- 원본은 회차마다 수정 스크립트를 따로 썼다. 스펙(#783)은 회차와 지적 목록을 인자로 받는 하나로 정했다.
- 원본은 결정 장을 읽기 등급으로 그렸다. 스펙은 화면 재현, 컴포넌트, 결정 장을 판단 등급에 둔다.
- 원본은 값 정본 수정과 결정 수정을 지적이 있든 없든 둘 다 띄웠고, 위 뼈대도 그 꼴이다. 스펙은 지적을 원문과 맞댄 뒤에도 남았을 때만 각각 띄우고, 고칠 대상(값 정본, 결정, 아트보드의 어느 장)을 스크립트가 고른다(#805).
- 원본의 저자 지시문은 기계 검사를 통과하는 색으로 보드 장식 색과 값 정본의 색만 적었다. 같은 원본의 수정 지시문과 검수 지시문은 (가정) 알약을 단 자리를 정상으로 본다. 저자 지시문을 그쪽에 맞춰 적었고, 견본 아트보드도 표지가 붙은 색을 정상으로 두었다.
- 캐시 안의 자리: 깊은 조사의 파일(주장, 판정, 채택 표와 원자료, 실측, 캡처)은 `deep-research/`, 보드 명세와 값 정본은 `board-brief/`, 아트보드는 `board-src/project/`, 렌더 결과는 `board-render/`, 검수 기록은 `board-review/` 다. 원본의 배치이고 워크플로 뼈대가 있는 틀이 모두 같은 자리를 쓴다. 기준 입력은 이 폴더 이름을 옮기지 않고 종류별 폴더(`claims/`, `verify/`, `ledger/`, `board/`, `review/`)로 두었다.
