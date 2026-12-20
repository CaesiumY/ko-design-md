export const meta = {
  name: "board-prep-value-ledger",
  description:
    "값 정본 적기: 층마다 에이전트 하나가 수집 근거에서 보드에 실을 값을 골라 등급, 근거 id, 공개 주소와 함께 적는다",
  whenToUse:
    "온보딩 스킬(/design-md)의 보드 준비에서, pnpm board-prep:ledger sources 가 근거 목록을 쓴 뒤 층 목록을 인자로 넘겨 부른다",
  phases: [
    {
      title: "값 정본",
      detail: "층마다 한 명이 수집 근거에서 값을 고른다",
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

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자).
// args.layer_names: 이 브랜드의 층 이름 목록. 한 줄의 layer 는 이 가운데 하나다.
// args.layers: [{ name, task }]. 층 하나에 에이전트 하나. task 는 맡은 화면과 폭, 실을 구획, 분량이다.
const L = args.dir + "/board-prep/ledger"
const LAYER_NAMES = args.layer_names.join(" | ")

const RET = {
  type: "object",
  properties: {
    file: { type: "string" },
    entries_count: { type: "number" },
    left_out: { type: "array", items: { type: "string" } },
    concerns: { type: "array", items: { type: "string" } },
  },
  required: ["file", "entries_count", "left_out", "concerns"],
}

const COMMON = `근거 목록(절대 경로): ${L}/sources.json
- evidence 배열의 한 줄이 근거 하나다. id 는 "{기록 이름}/{칸}" 이고(예: "home-1440/color"), 칸은 color, bg, border, type, font, radius, shadow, trans, body, props, components.{역할} 가운데 하나다. text 는 그 칸의 줄을 수집 기록 그대로 이은 것이고, urls 는 그 화면의 공개 주소다.
- 이 목록에 없는 기록(끊긴 호출이 남긴 기록, 보안 프로그램 설치 안내로 따로 둔 화면)은 브랜드의 값이 아니다. 수집 폴더의 파일을 따로 열어 값을 가져오지 않는다.

규칙:
- 본 것만 쓴다. 근거에 없는 값을 지어내지 않는다. 값마다 근거 id 를 단다.
- 등급(grade)은 넷뿐이고, 수집 근거에서 적는 값은 "관측"이다. "발행", "스크린샷 판독", "미확인"은 이 근거로는 쓰지 않는다.
- 관측 값에 역할 이름(primary, 대표색, 강조색, brand 등)을 붙이지 않는다. 라벨은 값이 쓰인 자리(클래스 이름, 화면의 무엇)로 쓴다.
- 색은 #RRGGBB 대문자. 알파가 붙은 색은 근거의 꼴(#RRGGBB@알파) 그대로 쓴다.
- 한국어로 쓰고 가운뎃점 문자는 쓰지 않는다(나열은 쉼표). 내장 브라우저와 웹 검색은 쓰지 않는다.`

const ENTRY = `산출 형식(Write 로 저장). 파일 하나에 entries 배열:
{"file":"<층 이름>","entries":[{"key":"<점으로 이은 고유 키>","section":"color | type | radius | spacing | shadow | layout | component | font","label":"보드에 보일 이름","value":"대표 값 하나(색이면 #RRGGBB, 치수면 4px 등)","props":{"<속성>":"<값>"},"detail":"부가 설명(선택)","grade":"관측","layer":"${LAYER_NAMES}","usage":"어디에 쓰이는지(클래스, 화면의 자리)","count":"빈도(선택, 문자열)","ids":["근거 id"],"source_url":"근거의 urls 가운데 하나"}]}
- props 는 값이 여러 개인 항목(컴포넌트의 바탕, 글자, 테두리, 반경, 높이, 글자 크기 등)에만 쓴다.
- value, props, detail 에 적는 모든 #색 값은 ids 로 단 근거의 text 안에 글자 그대로 있어야 한다. 없으면 값 정본 전체가 막힌다. px, rem, em, % 치수도 근거에 글자 그대로 있어야 하고, 없으면 경고로 남는다.
- key 는 층 안에서도 층 사이에서도 겹치지 않게 층 이름을 앞에 붙인다.
- 보드 한 장에 다 실을 수 없을 만큼 많이 넣지 않는다. 디자인 언어를 보여 주는 데 필요한 것을 고른다.`

const ledger = (layer) =>
  agent(
    `너는 디자인 보드에 실을 값의 정본을 만드는 담당이다. 맡은 층: "${layer.name}".

${COMMON}

${ENTRY}

맡은 일:
${layer.task}

저장: ${L}/layer-${layer.name}.json
끝나면 저장한 파일을 다시 열어 JSON 으로 읽히는지 확인하고, 뺀 것(left_out)과 걱정되는 점(concerns)을 돌려준다.`,
    {
      label: "ledger:" + layer.name,
      phase: "값 정본",
      ...TIER.judge,
      schema: RET,
    }
  ).then((r) => ({ name: layer.name, ...(r || { failed: true }) }))

phase("값 정본")
const results = await parallel(args.layers.map((layer) => () => ledger(layer)))
return { layers: results.filter(Boolean) }
