export const meta = {
  name: "board-prep-value-ledger",
  description:
    "값 정본 적기: 층마다 에이전트 하나가 조사의 채택된 사실을 옮겨 보드에 실을 값을 등급, 근거 id, 공개 주소와 함께 적는다",
  whenToUse:
    "온보딩 스킬(/design-md)의 보드 준비에서, 조사의 합치기와 채택 뒤 pnpm board-prep:ledger sources 가 근거 목록을 쓰면 층 목록을 인자로 넘겨 부른다",
  phases: [
    {
      title: "값 정본",
      detail: "층마다 한 명이 채택된 사실을 옮겨 적는다",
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
// args.layer_names: 이 브랜드의 층 이름 목록. 한 줄의 layer 는 이 가운데 하나다.
// args.layers: [{ name, task }]. 층 하나에 에이전트 하나. name 은 근거 목록 layers 의 이름이고,
// task 는 실을 구획과 분량이다.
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
- evidence 배열의 한 줄이 조사가 채택한 사실 하나다(세 관점의 반박을 거쳐 채택이나 정정 채택이 된 묶음). id 는 그 묶음의 cluster_id 다(둘째 라운드부터는 "round-{n}/" 이 앞에 붙는다). text 는 그 사실의 문장, 값, 근거, 고치기 전 것, 관점별 확인 내용을 이은 것이고, kinds 는 그 사실의 종류(발행, 관측, 스크린샷 판독, 해석), urls 는 공개 주소다.
- layers 배열은 층마다 그 층의 사실 id 목록이다. 맡은 층의 id 만 쓴다.
- 이 목록에 없는 것(반증되거나 미확인으로 남은 사실, 수집 폴더의 기록, 캐시의 다른 파일)은 근거가 아니다. 따로 열어 값을 가져오지 않는다.

규칙:
- 채택된 사실을 옮겨 적는 일이다. 사실에 없는 값을 지어내거나 바꾸지 않는다. 값마다 그 값이 든 사실의 id 를 단다.
- 등급(grade)은 넷뿐이고 사실의 종류를 따른다. 발행은 "발행", 관측은 "관측", 스크린샷 판독은 "스크린샷 판독"이다. 해석만 받치는 값은 "미확인"으로 적는다.
- 관측 값에 역할 이름(primary, 대표색, 강조색, brand 등)을 붙이지 않는다. 라벨은 값이 쓰인 자리(클래스 이름, 화면의 무엇)로 쓴다. 브랜드가 발행한 이름은 발행 값의 라벨로 그대로 쓴다.
- 색은 #RRGGBB 대문자. 알파가 붙은 색은 근거의 꼴(#RRGGBB@알파) 그대로 쓴다. 발행 값이 RGB 나 CMYK 로만 적혔고 같은 색의 #RRGGBB 를 적은 사실이 없으면, #RRGGBB 를 계산해 넣지 말고 인쇄된 값을 value 에 그대로 적는다. 같은 색의 #RRGGBB 를 적은 사실이 있으면 그 id 도 함께 달고 인쇄된 값은 props 에 둔다.
- 한국어로 쓰고 가운뎃점 문자는 쓰지 않는다(나열은 쉼표). 내장 브라우저와 웹 검색은 쓰지 않는다.`

const ENTRY = `산출 형식(Write 로 저장). 파일 하나에 entries 배열:
{"file":"<층 이름>","entries":[{"key":"<점으로 이은 고유 키>","section":"color | type | radius | spacing | shadow | layout | component | font","label":"보드에 보일 이름","value":"대표 값 하나(색이면 #RRGGBB, 치수면 4px 등)","props":{"<속성>":"<값>"},"detail":"부가 설명(선택)","grade":"발행 | 관측 | 스크린샷 판독 | 미확인","layer":"${LAYER_NAMES}","usage":"어디에 쓰이는지(클래스, 화면의 자리)","count":"빈도(선택, 문자열)","ids":["근거 id"],"source_url":"근거의 urls 가운데 하나"}]}
- props 는 값이 여러 개인 항목(컴포넌트의 바탕, 글자, 테두리, 반경, 높이, 글자 크기 등)에만 쓴다.
- value, props, detail 에 적는 모든 색 값(hex, 불투명도가 붙은 hex, rgb(), rgba(), hsl(), hsla(), oklab(), oklch(), color(srgb …))은 ids 로 단 사실의 text 안에 글자 그대로 있어야 한다. 없거나, color-mix() 나 var() 처럼 글로 값을 알 수 없는 꼴이거나, 색 변환표가 싣지 못하는 꼴(lab(), lch(), hwb(), srgb 밖의 color(), 채널을 % 로 적은 rgb())이면 값 정본 전체가 막힌다. 그런 색은 근거가 같은 색을 표가 싣는 꼴로 적었으면 그 꼴로 적는다. px, rem, em, % 치수도 근거에 글자 그대로 있어야 하고, 없으면 경고로 남는다.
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
      ...TIER.read,
      agentType: "board-prep-files",
      schema: RET,
    }
  ).then((r) => ({ name: layer.name, ...(r || { failed: true }) }))

phase("값 정본")
const results = await parallel(args.layers.map((layer) => () => ledger(layer)))
return { layers: results.filter(Boolean) }
