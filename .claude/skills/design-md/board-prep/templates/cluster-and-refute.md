# 틀: 같은 사실 묶기, 세 관점 반박, "없음" 재확인

쓰는 티켓: #795

한 브랜드를 올릴 때 돌린 워크플로 스크립트에서 어느 브랜드에나 쓸 부분만 남긴 뼈대다. 그대로는 돌지 않는다.
뒤 티켓이 이것을 저장한 워크플로 스크립트로 옮기고, 일감 목록은 메인 대화가 인자로 넘긴다.

## 하는 일

1. 묶음마다 에이전트 하나가 뜻이 같은 주장을 한 묶음으로 모은다. 판정은 하지 않는다.
2. 묶음마다 세 에이전트가 서로 다른 관점(값, 층과 출처, 해석 범위)으로 대표 주장을 깨 본다. 셋은 서로 보지 않는다.
3. "없다"는 주장은 따로 모아, 직접 열어 본 것만 근거로 다시 확인한다.

싼 묶기를 비싼 반박 앞에 두는 것이 이 틀의 핵심이다. 같은 사실마다 깊은 판단이 따로 돌지 않는다.

## 걷어 낸 것

| 원본에 박혀 있던 것 | 틀에서의 자리 |
| --- | --- |
| 묶음 일곱 개와 그 안의 각도 이름 | `args.bundles` |
| "없음" 주장 셋(테마, 공개 여부, 글꼴)과 그 안의 주소, 파일 이름, 세는 낱말 | `args.absence` |
| 작업 폴더 안내문에 적힌 원자료 폴더와 실측 파일 이름 | `args.inputs_note` |
| 층 이름 다섯 | 주장 표가 이미 지닌 값이라 스크립트는 적지 않는다 |
| 관점 설명 안의 브랜드 예시(같다는 문서가 없는 두 글꼴) | 뺐다 |
| 조사 도중 새로 찾은 페이지 하나를 뽑던 추가 추출 단계 | 통째로 뺐다. 사실 뽑기는 #794 의 일이다 |
| 역슬래시로 경로를 잇던 코드 | `/` 로 잇는다 |
| 글자로 박은 모델 이름 | 맨 위 등급 상수 |

## 인자

| 이름 | 꼴 | 뜻 |
| --- | --- | --- |
| `dir` | 글 | 캐시 폴더의 절대 경로. `/` 로 적는다 |
| `today` | 글 | 조회일(`YYYY-MM-DD`) |
| `inputs_note` | 글 | 이 브랜드의 수집 결과가 어느 폴더와 파일에 있는지 적은 안내문. 경로는 에이전트의 작업 폴더인 `dir` 안 `deep-research/` 를 기준으로 적거나 절대 경로로 적는다. 원자료, 실측, 캡처, 내려받은 파일, 로컬 파일과 공개 주소의 대응표 |
| `bundles` | `[{ key, title, angles: [각도 이름] }]` | 함께 묶어 볼 각도들. 조사 설계가 정한다 |
| `absence` | `[{ file, related: [주장 파일], claims: [글], browser: 참 또는 거짓 }]` | 다시 확인할 "없음" 주장의 꾸러미. `claims` 한 줄에는 없다고 한 것과 다시 열어 볼 자리(파일, 주소, 세는 낱말)를 함께 적는다 |

## 뼈대

```js
export const meta = {
  name: 'design-md-refute-claims',
  description: '뽑은 사실을 뜻이 같은 것끼리 묶고, 세 관점으로 반박하고, 없음 주장을 다시 확인한다',
  phases: [
    { title: '의미 중복 묶기', detail: '같은 사실은 대표 하나로' },
    { title: '반증', detail: '묶음마다 세 관점, 원자료를 다시 열어 깬다' },
    { title: '부재 주장', detail: '없음 주장을 다시 확인' },
  ],
}

// 등급 표. 모든 agent 호출이 이 이름으로 받는다. 글자로 박은 모델 이름을 두지 않는다.
const TIER = {
  read_low: { model: 'sonnet', effort: 'low' },
  read: { model: 'sonnet', effort: 'medium' },
  judge: { model: 'opus', effort: 'medium' },
  deep: { model: 'opus', effort: 'high' },
}

// 깊은 조사의 파일은 캐시 폴더 안 deep-research/ 에 모인다. 다른 틀도 같은 자리에서 읽는다.
// 원본에서는 원자료(raw/), 실측(measure/), 캡처(captures/)도 이 폴더 안에 있었고, 주장과 판정의 근거가 그 상대 경로로 적혔다.
const D = args.dir + '/deep-research'
const TODAY = args.today
const p = (rel) => D + '/' + rel

const BASE = `작업 폴더(절대 경로): ${D}
- claims/{각도}.json: 추출 단계가 남긴 주장 표(id, statement, value, kind, layer, source_url, evidence, quote, absence, confidence). notes/{각도}.md: 조사 노트.
- ${args.inputs_note}
조회일 ${TODAY}. 글은 한국어로 쓰고 가운뎃점은 쓰지 않는다. 큰 파일은 Grep 이나 offset/limit 으로 필요한 부분만 읽어라. 로그인하지 않는다.`

const LENSES = [
  { key: 'value', title: '값이 원자료에 실제로 있는가', how: `주장의 value 와 quote 가 evidence 가 가리키는 원자료(로컬 파일의 그 줄, 그 선택자, 그 그림, 실측의 그 집계)에 실제로 그렇게 있는지 다시 열어 확인한다. 그림에서 읽은 값은 그림을 Read 로 다시 열어 본다. 횟수는 Grep 으로 다시 센다. 숫자가 다르면 "정정" 과 corrected_value.` },
  { key: 'layer', title: '층 분류와 출처가 맞는가', how: `kind 와 layer 가 맞는지 본다. "발행" 은 브랜드가 공개 문서에 그 이름이나 값을 적은 경우뿐이다. 운영 CSS 나 렌더에서 잰 값, 조사자가 붙인 이름, 스크린샷에서 읽은 값을 "발행" 이라 하면 "정정". source_url 이 그 주장의 실제 출처인지(다른 페이지의 값을 엉뚱한 URL 에 달지 않았는지), 주소 생존 기록에서 살아 있는지, 근거로 쓸 수 없는 출처(위키, 제3자 추출 사이트, 개인 추정)에 기대지 않는지. 언론 보도에 기댄 주장은 "발행" 이 될 수 없다.` },
  { key: 'reach', title: '해석이 원문을 넘어서지 않는가', how: `statement 가 근거보다 더 많이 말하지 않는지 본다. 한두 화면의 관측을 "웹 전체가" 로 넓히거나, 이름 없는 값에 역할 이름을 붙이거나(대표색, primary, 강조색 같은 말), 같다는 문서가 없는 두 가지를 같다고 하거나, 보이지 않는 것을 없다고 단정하는 경우를 찾는다. 넘어섰으면 "정정" 과 근거 범위 안으로 줄인 문장을 corrected_statement 에.` },
]

const CLUSTER_RET = { type: 'object', properties: { clusters_count: { type: 'number' }, claims_in: { type: 'number' }, conflicts: { type: 'array', items: { type: 'string' } } }, required: ['clusters_count', 'claims_in', 'conflicts'] }
const LENS_RET = { type: 'object', properties: { checked: { type: 'number' }, confirmed: { type: 'number' }, corrected: { type: 'number' }, refuted: { type: 'number' }, unverified: { type: 'number' }, not_checked: { type: 'number' }, notable: { type: 'array', items: { type: 'string' }, description: '정정과 반증 가운데 중요한 것 6개 이내' } }, required: ['checked', 'confirmed', 'corrected', 'refuted', 'unverified', 'not_checked', 'notable'] }

const clusterPrompt = (b) => `너는 주장 표를 정리하는 담당이다. 묶음 "${b.title}" 의 주장들에서 같은 사실을 다른 말로 쓴 것을 묶어, 뒤의 비싼 검증이 같은 사실을 여러 번 보지 않게 한다. 판정은 하지 않는다.

${BASE}

입력: ${b.angles.map((a) => 'claims/' + a + '.json').join(', ')} (없는 파일은 건너뛴다).

방법: 모든 주장을 읽고 "같은 사실, 같은 근거 자리" 끼리 한 묶음으로. 값이 서로 다른 주장은 묶지 말고 conflict 에 무엇이 어긋나는지 적어 각자 묶음으로 둔다. 묶음의 대표는 근거가 가장 구체적인(파일 위치, 인용이 있는) 주장으로 고른다. 혼자인 주장도 묶음 하나다. 주장을 버리지 마라: 모든 id 가 정확히 한 묶음의 member_ids 에 들어가야 한다.

Write 로 써라: ${p('verify/' + b.key + '-clusters.json')}
{"bundle":"${b.key}","claims_in":0,"clusters":[{"cluster_id":"${b.key}-c001","representative_id":"…","member_ids":["…"],"statement":"대표 주장 문장","value":"","kind":"","layer":"","source_url":"","evidence":"","absence":false,"conflict":""}]}`

const lensPrompt = (b, l) => `너는 반증 담당이다. 묶음 "${b.title}" 의 대표 주장을 관점 하나로 깨 본다. 관점: "${l.title}". 다른 관점은 다른 담당이 본다.

${BASE}

입력: verify/${b.key}-clusters.json (묶음과 대표 주장), 필요하면 원 주장 claims/{각도}.json 과 notes/{각도}.md, 그리고 원자료.

방법: ${l.how}
기본 자세는 의심이다. 원자료를 직접 다시 열어 확인한 것만 "확인" 이다. 확인할 수 없으면 "미확인" 이고, 원자료가 주장과 다르면 "반증"(고칠 수 있으면 "정정"). 주장이 이 관점과 무관해도 그 관점에서 문제가 없는지 보고 판정한다. 웹이 필요하면 WebFetch 만 쓰고 내장 브라우저는 쓰지 않는다.
대표 주장을 전부 본다. 묶음이 90개를 넘어 다 못 보면 값이 있는 주장과 "발행" 주장, absence 주장을 먼저 보고, 못 본 것은 verdict 를 "미검토" 로 적어 남긴다(조용히 빼지 마라).

Write 로 써라: ${p('verify/' + b.key + '-' + l.key + '.json')}
{"bundle":"${b.key}","lens":"${l.key}","verdicts":[{"cluster_id":"…","representative_id":"…","verdict":"확인 | 정정 | 반증 | 미확인 | 미검토","corrected_value":"","corrected_statement":"","corrected_kind":"","how_checked":"무엇을 열어 무엇을 보았는지 한 문장","evidence":"파일과 위치 또는 URL"}]}`

const bundleResults = await pipeline(
  args.bundles,
  (b) => agent(clusterPrompt(b), { label: 'cluster:' + b.key, phase: '의미 중복 묶기', ...TIER.read_low, schema: CLUSTER_RET }),
  (c, b) => parallel(LENSES.map((l) => () =>
    agent(lensPrompt(b, l), { label: 'refute:' + b.key + ':' + l.key, phase: '반증', ...TIER.deep, schema: LENS_RET })
      .then((r) => ({ lens: l.key, ...(r || { failed: true }) }))
  )).then((ls) => ({ bundle: b.key, clusters: c, lenses: ls.filter(Boolean) })),
)

phase('부재 주장')
const ABS_RET = { type: 'object', properties: { verdicts: { type: 'array', items: { type: 'object', properties: { claim: { type: 'string' }, verdict: { type: 'string' }, how_checked: { type: 'string' }, evidence: { type: 'string' } }, required: ['claim', 'verdict', 'how_checked'] } }, stop_signals: { type: 'array', items: { type: 'string' } } }, required: ['verdicts', 'stop_signals'] }
const BROWSER_ON = `내장 브라우저는 자기 탭 하나만 쓰고, 끝나면 resize_window 를 desktop 프리셋과 light 로 되돌린다. 로그인이나 설치 요구가 나오면 닫고 그 사실을 적는다. 브라우저 도구가 실패하면 실패했다고 적고 그 주장은 "판정 불가".`
const BROWSER_OFF = `내장 브라우저는 쓰지 않는다.`
const absencePrompt = (g) => `너는 "없다"는 주장을 다시 확인하는 담당이다. curl 의 빈 응답이나 검색 0건은 "없음"의 근거가 못 된다. 직접 열어 본 것만 근거다. 주장마다 판정은 "없음 확인"(무엇을 어떻게 열어 봤는지와 함께), "있음(반증)", "판정 불가"(이 방법으로는 알 수 없음) 중 하나다.

${BASE}

결과를 Write 로도 남겨라: ${p('verify/' + g.file)} ({"verdicts":[{"claim":"","verdict":"없음 확인 | 있음(반증) | 판정 불가","how_checked":"","evidence":""}],"stop_signals":[]})

확인할 주장(관련 원 주장은 ${g.related.join(', ')}):
${g.claims.map((c, i) => (i + 1) + '. ' + c).join('\n')}
${g.browser ? BROWSER_ON : BROWSER_OFF}`
const absence = await parallel(args.absence.map((g) => () =>
  agent(absencePrompt(g), { label: 'absence:' + g.file, phase: '부재 주장', ...TIER.deep, schema: ABS_RET })
))

return {
  bundles: bundleResults.filter(Boolean).map((b) => ({ bundle: b.bundle, clusters: b.clusters, lenses: b.lenses })),
  absence: absence.filter(Boolean),
}
```

## 남기는 파일과 맞는 기준 입력

| 남기는 파일 | 기준 입력 |
| --- | --- |
| `deep-research/verify/{묶음}-clusters.json` | `fixtures/<브랜드>/verify/` 의 `*-clusters.json` |
| `deep-research/verify/{묶음}-{value,layer,reach}.json` | 같은 폴더의 관점별 파일 |
| `deep-research/verify/{없음 꾸러미}.json` | 같은 폴더의 `absence-font.json` |

판정을 합쳐 채택을 정하는 일은 규칙만으로 되므로 워크플로가 아니라 스크립트의 몫이다(#796).
규칙은 README 의 「채택 규칙」에 있다.

남기는 자리는 캐시 폴더 기준이다. 기준 입력은 `deep-research/` 를 뺀 `claims/`, `verify/` 로 옮겨 두었다.

## 원본과 스펙이 다른 곳

- 원본은 묶기에 낮은 읽기 등급, 반박과 "없음" 재확인에 깊은 판단 등급을 썼다. 스펙(#783)의 등급 표와 같다.
- 원본의 "없음" 꾸러미는 셋이었다. 스펙은 수를 고정하지 않고, 뽑기 결과에 나온 "없음" 주장과 조사 설계가 정한다고 적었다.
