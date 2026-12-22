# 틀: 값 정본 적기

쓰는 티켓: #791, #796

값 정본은 보드, 조사 묶음, 색 변환표가 함께 읽는 값의 목록이다. 값마다 등급, 층, 근거 주장 id, 공개 주소가 붙는다.
이 틀은 층마다 에이전트 하나가 채택된 행에서 값을 골라 적는 부분의 뼈대다. 그대로는 돌지 않는다.

## 하는 일

1. 층마다 에이전트 하나가 채택 행을 읽고, 보드에 실을 값을 한 줄씩 적는다. 서로 보지 않는다.
2. 메인 대화의 스크립트가 층별 파일을 합치고 근거 행과 기계로 맞댄다. 색 값이 근거 행에 글자 그대로 없으면 그 줄을 돌려보낸다.

## 걷어 낸 것

| 원본에 박혀 있던 것 | 틀에서의 자리 |
| --- | --- |
| 층 네 개(발행, 웹, 앱, 글쓰기)의 맡은 일 글: 실을 색의 수, 로고 후보의 수, 가이드의 원칙 수, 항목 분량 | `args.layers` 의 `task` |
| 쓰지 말아야 할 반증, 미확인 주장 id 목록 | 스크립트가 채택 표에서 걸러 낸 행만 넘긴다. 글로 박지 않는다 |
| 채택 행 파일 이름과 실측 파일 이름, 리포트의 절 번호와 주의 문장 | `args.inputs_note` |
| 보드 명세 12장과 결정 후보 일곱 | 뺐다. 장 목록과 결정 항목은 #800 이 값 정본을 보고 정한다 |
| 층 이름 여섯 | `args.layer_names` |
| 역슬래시로 경로를 잇던 코드 | `/` 로 잇는다 |
| 글자로 박은 모델 이름(층마다 달랐다) | 맨 위 등급 상수 |

## 인자

| 이름 | 꼴 | 뜻 |
| --- | --- | --- |
| `dir` | 글 | 캐시 폴더의 절대 경로. `/` 로 적는다 |
| `inputs_note` | 글 | 채택 행, 실측, 보드에 올린 그림의 목록이 어느 파일에 있는지 적은 안내문 |
| `layer_names` | `[글]` | 이 브랜드의 층 이름. 한 줄의 `layer` 는 이 가운데 하나다 |
| `layers` | `[{ name, task }]` | 값 정본을 나눠 적을 단위와 맡은 일. `task` 에는 읽을 채택 행 파일, 실을 구획과 고르는 기준, 분량 범위를 적는다 |

## 뼈대

```js
export const meta = {
  name: 'design-md-value-ledger',
  description: '채택된 행에서 보드에 실을 값을 층마다 골라 등급, 근거 id, 공개 주소와 함께 적는다',
  phases: [{ title: '값 정본', detail: '층마다 한 명이 채택 행에서 고른다' }],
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

const COMMON = `작업 폴더(절대 경로): ${C}
- ${args.inputs_note}

규칙:
- 본 것만 쓴다. 채택 행에 없는 값을 지어내지 않는다. 값마다 근거 주장 id 를 단다. 큰 JSON 은 통째로 읽기 어려우면 Grep 으로 id 나 값을 찾아 필요한 행만 읽는다.
- 등급(grade)은 셋뿐: "발행"(브랜드가 공개 문서나 그림에 이름이나 값으로 적은 것), "관측(미발행)"(파일이나 화면에서 잰 값), "스크린샷 판독"(앱 스토어 스크린샷에서 읽거나 잰 값. 픽셀로 쟀어도 이 등급이다).
- 관측 값에 역할 이름(primary, 대표색, 강조색, brand 등)을 붙이지 않는다. 라벨은 값이 쓰인 자리(클래스 이름, 화면의 무엇)로 쓴다. 발행 값은 발행 이름 그대로.
- 같은 값을 눈으로 읽은 행과 픽셀로 잰 행이 다르면 잰 행을 쓰고, 눈으로 읽은 행의 id 는 쓰지 않는다.
- 색은 #RRGGBB 대문자. 한국어로 쓰고 가운뎃점 문자는 쓰지 않는다(나열은 쉼표). 내장 브라우저와 웹 검색은 쓰지 않는다.`

const ENTRY = `산출 형식(Write 로 저장). 파일 하나에 entries 배열:
{"file":"<파일 이름>","entries":[{"key":"<점으로 이은 고유 키>","section":"color | type | radius | spacing | shadow | layout | component | logo | rule | voice | font","label":"보드에 보일 이름","value":"대표 값 하나(색이면 #RRGGBB, 치수면 4px 등, 글이면 짧은 문장)","props":{"<속성>":"<값>"},"detail":"부가 설명(선택)","grade":"발행 | 관측(미발행) | 스크린샷 판독","layer":"${args.layer_names.join(' | ')}","usage":"어디에 쓰이는지(클래스, 화면, 문서의 자리)","count":"빈도나 출현(선택, 문자열)","ids":["주장 id"],"source_url":"https://…"}]}
- props 는 값이 여러 개인 항목(컴포넌트의 바탕, 글자, 테두리, 반경, 높이, 글자 크기 등)에만 쓴다. props 의 값도 전부 근거 행에 있어야 한다.
- value, props, detail 에 적는 모든 #색 값과 px, rem, em, % 치수는 ids 로 단 행의 statement, value, evidence 안에 글자 그대로 있어야 한다(메인이 기계로 대조한다. 근거에 없는 색 값은 반려되고, 근거에 없는 치수는 경고로 남는다).
- source_url 은 근거 행의 source_url 을 그대로 쓴다.
- 보드 한 장에 다 실을 수 없을 만큼 많이 넣지 않는다. 디자인 언어를 보여 주는 데 필요한 것을 고른다.`

const RET = { type: 'object', properties: { file: { type: 'string' }, entries_count: { type: 'number' }, sections: { type: 'array', items: { type: 'string' } }, left_out: { type: 'array', items: { type: 'string' } }, concerns: { type: 'array', items: { type: 'string' } } }, required: ['file', 'entries_count', 'sections', 'left_out', 'concerns'] }

const ledger = (layer) => agent(`너는 디자인 보드에 실을 값의 정본을 만드는 담당이다. 맡은 층: "${layer.name}".

${COMMON}

${ENTRY}

맡은 일:
${layer.task}

저장: ${p('board-brief/tokens-' + layer.name + '.json')}
끝나면 저장한 파일을 다시 열어 JSON 으로 읽히는지 확인하고, 뺀 것(left_out)과 걱정되는 점(concerns)을 돌려준다.`, { label: 'tokens:' + layer.name, phase: '값 정본', ...TIER.read, schema: RET }).then((r) => ({ name: layer.name, ...(r || { failed: true }) }))

const results = await parallel(args.layers.map((layer) => () => ledger(layer)))
return { tokens: results.filter(Boolean) }
```

## 맡은 일 글에 넣던 것

원본의 층별 글에서 브랜드를 걷으면 아래가 남는다. `task` 를 짓는 쪽(메인 대화나 조사 설계)이 참고한다.

- 읽을 채택 행 파일을 먼저 적고, 집계 파일은 "행의 값을 확인하는 용도"라고 밝힌다. 집계에만 있고 채택 행에 없는 값은 쓰지 않는다.
- 발행 층: 발행 색은 이름과 함께 전부. 화면용 값이 없는 색은 value 에 "화면용 값 없음"이라 쓰고 인쇄용 값만 props 에 둔다. 규정은 원문 인용을 detail 에 짧게.
- 관측 층: 화면에서 실제로 보이는 색을 쓰임과 함께. CSS 빈도만 높고 화면 출현이 확인되지 않은 색은 넣지 않는다. 폭이 다른 화면은 key 접두로 가른다.
- 컴포넌트: 바탕, 글자, 테두리, 반경, 높이, 안쪽 여백, 글자 크기와 굵기를 props 로. 호버나 초점 값은 채택 행에 있을 때만 싣는다.
- 스크린샷에서 읽은 값: 치수는 스크린샷 px 이고 화면 폭에 대한 비율이 행에 있으면 함께 적는다. 글자 크기를 단위로 단정하지 않는다. 판독의 한계를 rule 줄로 남긴다.
- 글쓰기: 가이드의 원문을 길게 옮기지 않는다. 인용은 항목당 한 문장 이내로 하고 나머지는 요약한다.
- 층마다 분량 범위를 준다.

## 기계 대조(스크립트의 몫)

합친 값 정본을 채택 표와 맞대는 규칙이다. 원본은 스크립트 한 개였고, 뒤 티켓이 단위 테스트와 함께 다시 쓴다.

| 조건 | 결과 |
| --- | --- |
| key 가 없거나 겹친다 | 막음 |
| grade 가 정해진 값 밖이다 | 막음 |
| source_url 이 공개 주소가 아니다 | 막음 |
| ids 가 비었다 | 막음 |
| ids 의 id 가 채택 행에 없다(반증, 미확인 행이거나 없는 id) | 막음 |
| value, detail, props 의 색 값이 ids 가 가리키는 행의 글에 없다 | 막음 |
| value, detail, props 에 대조할 수 없는 꼴의 색(`color-mix()`, `var()` 가 든 함수 등)이 있다 | 막음 |
| value, detail, props 에 자릿수가 3, 4, 6, 8 이 아닌 hex 가 있다(숫자 한두 자리뿐인 번호는 빼고) | 막음 |
| 치수가 근거 행의 치수 가운데 없다(더 긴 치수의 일부는 없는 것으로 본다) | 경고 |
| 등급은 발행인데 근거 행의 kind 에 발행이 없다, 또는 그 반대 | 경고 |
| 관측 값의 라벨에 역할 이름이 있다 | 경고 |

근거 행의 글은 statement, value, evidence, quote, 정정 전 원문, 세 관점의 판정 근거를 이어 붙인 것이다.

## 남기는 파일과 맞는 기준 입력

| 남기는 파일 | 기준 입력 |
| --- | --- |
| `board-brief/tokens-{층}.json` 을 합친 `tokens.json` | `fixtures/<브랜드>/ledger/tokens.json` |
| 기계 대조 결과 | `fixtures/<브랜드>/ledger/tokens-check.json` |
| 색 변환표 | `fixtures/<브랜드>/ledger/oklch-table.md` |

## 원본과 스펙이 다른 곳

- 등급 이름: 원본은 발행, 관측(미발행), 스크린샷 판독 셋이다. 스펙(#783)은 발행, 관측, 스크린샷 판독, 미확인 넷으로 고정했다. 위 글과 기준 입력은 원본 그대로다. 옮기는 티켓이 스펙에 맞춘다.
- 모델 등급: 원본은 층마다 달랐다(높은 등급 둘, 읽기 등급 둘). 스펙은 채택된 사실을 옮겨 적으므로(#796) 층마다 읽기 등급 하나다. 저장한 워크플로도 그 자리를 `TIER.read` 로 받는다. 스펙은 읽기 등급으로 내린 변경을 재지 않았다고 적었고, 재는 일은 #796 의 몫이다.
- 지시문과 대조 규칙: 원본 지시문은 근거 행에 없는 값이 모두 반려된다고 적었지만, 원본 대조 스크립트는 색 값만 막고 치수는 경고로 두었다. 지시문을 위 「기계 대조」 표에 맞춰 적었다.
- 입력: 원본과 같이 깊은 조사의 채택 행만 읽는다(#796). 스펙에는 수집 결과로 곧장 적는 길(#791)도 있었으나 #796 이 채택 행으로 바꿨다. 근거 id 는 채택 표의 묶음 id 이고, 둘째 라운드부터는 라운드마다 묶음 번호를 새로 매기므로 앞에 `round-{n}/` 이 붙는다. 근거의 글은 그 행의 진술, 값, 근거, 원문과 관점들의 이유를 이은 것이다. 반증되었거나 확인되지 않은 행은 근거가 아니다. 수집 기록의 칸(`{기록 이름}/{칸}`, 예: `home-1440/color`)은 근거 id 로 받지 않는다. 정본은 조사 쪽 참조 문서(`../../references/board-prep-research.md`)의 「값 정본」 절에 있다.
- 저장한 꼴(#791): 워크플로는 `.claude/workflows/board-prep-value-ledger.js`, 합치기와 대조는 `pnpm board-prep:ledger` 다. 층 파일은 `board-brief/tokens-{층}.json` 이 아니라 `board-prep/ledger/layer-{층}.json` 이다(대조 결과 `tokens-check.json` 과 이름이 겹치지 않게). 대조 규칙은 위 「기계 대조」 표대로이고, 등급은 스펙의 넷으로 막는다. 기준 입력의 `관측(미발행)` 은 대조 테스트가 `관측` 으로 읽는다.
