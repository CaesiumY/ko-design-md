export const meta = {
  name: "board-prep-refute",
  description:
    '보드 준비 묶기와 반박: 꾸러미마다 같은 사실을 묶고 세 관점(값, 층과 출처, 해석 범위)으로 반박하며, 같은 때에 "없음" 주장을 다시 확인한다',
  whenToUse:
    '사실 뽑기 라운드가 끝나고 꾸러미 나누기와 "없음" 주장 모으기(scripts/board-prep/bundles.ts)를 돌린 뒤 라운드마다 한 번 돈다. 꾸러미 목록과 "없음" 재확인 목록은 메인 대화가 그 결과에서 읽어 args 로 넘긴다',
  phases: [
    {
      title: "같은 사실 묶기",
      detail: "꾸러미마다 같은 사실을 대표 하나로 묶는다",
      model: "sonnet",
    },
    {
      title: "세 관점 반박",
      detail: "꾸러미마다 세 관점이 원자료를 다시 열어 대표 주장을 깨 본다",
      model: "opus",
    },
    {
      title: '"없음" 재확인',
      detail: '"없음" 주장을 직접 열어 다시 확인한다',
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

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자). args.today: 오늘 날짜(YYYY-MM-DD).
// args.round: 라운드 번호. args.bundles: 꾸러미 목록. args.absence: "없음" 재확인 목록.
// args.lenses: 반박 관점의 key 목록(LENS 의 key).
// 두 목록의 꼴은 scripts/board-prep/bundles.ts 의 Bundle, AbsenceGroup 이다.
const D = args.dir
const R = `board-prep/research/round-${args.round}`
const p = (rel) => `${D}/${R}/${rel}`

const BASE = `항목별 캐시(절대 경로): ${D}
- ${R}/claims/{각도}.json: 사실 뽑기가 남긴 주장 표(id, statement, value, kind, layer, source_url, evidence, quote, absence, confidence). 두 번 읽은 각도는 {각도}.read2.json 도 있다.
- 주장의 evidence 경로는 항목별 캐시 기준이다. 원자료는 그 경로로 연다.
- kind 는 발행(브랜드가 발행한 문서나 규정이 말함), 관측(화면이나 코드에서 기계로 센 값), 스크린샷 판독(그림을 눈으로 읽은 값), 해석(여러 사실에서 끌어낸 것) 가운데 하나다.
조회일 ${args.today}. 글은 한국어로 쓰고 가운뎃점은 쓰지 않는다. 큰 파일은 Grep 이나 offset/limit 으로 필요한 부분만 읽어라. 로그인하지 않는다.`

const sourcesOf = (b) =>
  b.sources.map((s) => `- ${R}/${s.file}: ${s.ids.join(", ")}`).join("\n")

const CLUSTER_RET = {
  type: "object",
  properties: {
    clusters_count: { type: "number" },
    claims_in: { type: "number" },
    conflicts: { type: "array", items: { type: "string" } },
  },
  required: ["clusters_count", "claims_in", "conflicts"],
}

const LENS_RET = {
  type: "object",
  properties: {
    checked: { type: "number" },
    confirmed: { type: "number" },
    corrected: { type: "number" },
    refuted: { type: "number" },
    unverified: { type: "number" },
    not_checked: { type: "number" },
    notable: {
      type: "array",
      items: { type: "string" },
      description: "정정과 반증 가운데 중요한 것 6개 이내",
    },
  },
  required: [
    "checked",
    "confirmed",
    "corrected",
    "refuted",
    "unverified",
    "not_checked",
    "notable",
  ],
}

const ABS_RET = {
  type: "object",
  properties: {
    verdicts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          claim: { type: "string" },
          verdict: { type: "string" },
          how_checked: { type: "string" },
          evidence: { type: "string" },
        },
        required: ["claim", "verdict", "how_checked"],
      },
    },
    stop_signals: { type: "array", items: { type: "string" } },
  },
  required: ["verdicts", "stop_signals"],
}

const clusterPrompt = (
  b
) => `너는 주장 표를 정리하는 담당이다. 꾸러미 "${b.title}" 의 주장들에서 같은 사실을 다른 말로 쓴 것을 묶어, 뒤의 비싼 반박이 같은 사실을 여러 번 보지 않게 한다. 판정은 하지 않는다.

${BASE}

입력(파일마다 이 꾸러미가 맡은 주장 id. 다른 id 는 다른 꾸러미가 본다):
${sourcesOf(b)}

방법: 맡은 주장을 모두 읽고 "같은 사실, 같은 근거 자리" 끼리 한 묶음으로. 값이 서로 다른 주장은 묶지 말고 conflict 에 무엇이 어긋나는지 적어 각자 묶음으로 둔다. 묶음의 대표는 근거가 가장 구체적인(파일 위치, 인용이 있는) 주장으로 고른다. 혼자인 주장도 묶음 하나다. 주장을 버리지 마라: 맡은 id ${b.claims}개가 모두 정확히 한 묶음의 member_ids 에 들어가야 한다.

Write 로 써라: ${p("verify/" + b.key + "-clusters.json")}
{"bundle":"${b.key}","claims_in":${b.claims},"clusters":[{"cluster_id":"${b.key}-c001","representative_id":"","member_ids":[""],"statement":"대표 주장 문장","value":"","kind":"","layer":"","source_url":"","evidence":"","absence":false,"conflict":""}]}
돌려줄 것: clusters_count, claims_in, conflicts.`

const lensPrompt = (
  b,
  key,
  title,
  how
) => `너는 반박 담당이다. 꾸러미 "${b.title}" 의 대표 주장을 관점 하나로 깨 본다. 관점: "${title}". 다른 관점은 다른 담당이 본다.

${BASE}

입력: ${R}/verify/${b.key}-clusters.json (묶음과 대표 주장), 필요하면 원 주장(${b.sources.map((s) => R + "/" + s.file).join(", ")})과 원자료.

방법: ${how}
기본 자세는 의심이다. 원자료를 직접 다시 열어 확인한 것만 "확인" 이다. 확인할 수 없으면 "미확인" 이고, 원자료가 주장과 다르면 "반증"(고칠 수 있으면 "정정"). 주장이 이 관점과 무관해도 그 관점에서 문제가 없는지 보고 판정한다. 웹이 필요하면 WebFetch 만 쓰고 내장 브라우저는 쓰지 않는다.
verdict 칸에는 다섯 낱말 가운데 하나만 적고, 이유는 how_checked 에 쓴다.
대표 주장을 전부 본다. 다 못 보면 값이 있는 주장과 "발행" 주장, absence 주장을 먼저 보고, 못 본 것은 verdict 를 "미검토" 로 적어 남긴다(조용히 빼지 마라).

Write 로 써라: ${p("verify/" + b.key + "-" + key + ".json")}
{"bundle":"${b.key}","lens":"${key}","verdicts":[{"cluster_id":"","representative_id":"","verdict":"확인 | 정정 | 반증 | 미확인 | 미검토","corrected_value":"","corrected_statement":"","corrected_kind":"","how_checked":"무엇을 열어 무엇을 보았는지 한 문장","evidence":"파일과 위치 또는 URL"}]}`

// 관점마다 제목과 방법. 돌릴 관점의 목록은 args.lenses 로 받는다(bundles.ts 의 REFUTE_LENSES).
const LENS = {
  value: {
    title: "값이 원자료에 실제로 있는가",
    how: `주장의 value 와 quote 가 evidence 가 가리키는 원자료(로컬 파일의 그 줄, 그 선택자, 그 그림, 수집 기록의 그 집계)에 실제로 그렇게 있는지 다시 열어 확인한다. 그림에서 읽은 값은 그림을 Read 로 다시 열어 본다. 횟수는 Grep 으로 다시 센다. 숫자가 다르면 "정정" 과 corrected_value.`,
  },
  layer: {
    title: "층 분류와 출처가 맞는가",
    how: `kind 와 layer 가 맞는지 본다. "발행" 은 브랜드가 공개 문서에 그 이름이나 값을 적은 경우뿐이다. 운영 CSS 나 렌더에서 잰 값, 조사자가 붙인 이름, 스크린샷에서 읽은 값을 "발행" 이라 하면 "정정" 과 corrected_kind. source_url 이 그 주장의 실제 출처인지(다른 페이지의 값을 엉뚱한 주소에 달지 않았는지), 근거로 쓸 수 없는 출처(위키, 제3자 추출 사이트, 개인 추정)에 기대지 않는지. 언론 보도에 기댄 주장은 "발행" 이 될 수 없다.`,
  },
  reach: {
    title: "해석이 원문을 넘어서지 않는가",
    how: `statement 가 근거보다 더 많이 말하지 않는지 본다. 한두 화면의 관측을 "웹 전체가" 로 넓히거나, 이름 없는 값에 역할 이름을 붙이거나(대표색, primary, 강조색 같은 말), 같다는 문서가 없는 두 가지를 같다고 하거나, 보이지 않는 것을 없다고 단정하는 경우를 찾는다. 넘어섰으면 "정정" 과 근거 범위 안으로 줄인 문장을 corrected_statement 에.`,
  },
}

// 관점들은 서로 보지 않고 한 꾸러미 안에서 함께 돈다.
const refute = (b) =>
  parallel(
    args.lenses.map(
      (key) => () =>
        agent(lensPrompt(b, key, LENS[key].title, LENS[key].how), {
          label: "refute:" + b.key + ":" + key,
          phase: "세 관점 반박",
          ...TIER.deep,
          agentType: "board-prep-web",
          schema: LENS_RET,
        }).then((r) => (r ? { lens: key, ...r } : { lens: key, failed: true }))
    )
  )

const BROWSER_ON = `내장 브라우저는 자기 탭 하나만 쓰고, 끝나면 resize_window 를 desktop 프리셋과 light 로 되돌린다. 로그인이나 설치 요구가 나오면 닫고 그 사실을 적는다. 브라우저 도구가 실패하면 실패했다고 적고 그 주장은 "판정 불가".`
const BROWSER_OFF = `내장 브라우저는 쓰지 않는다.`

const absencePrompt = (
  g
) => `너는 "없다"는 주장을 다시 확인하는 담당이다. curl 의 빈 응답, 빈 파일, 검색 0건은 "없음"의 근거가 못 된다. 직접 열어 본 것만 근거다. 주장마다 판정은 "없음 확인"(무엇을 어떻게 열어 봤는지와 함께), "있음(반증)", "판정 불가"(이 방법으로는 알 수 없음) 중 하나다.

${BASE}

확인할 주장${g.related.length > 0 ? "(관련 원 주장은 " + g.related.map((f) => R + "/" + f).join(", ") + ")" : ""}:
${g.claims.map((c, i) => i + 1 + ". " + c).join("\n")}
${g.browser ? BROWSER_ON : BROWSER_OFF}

결과를 Write 로도 남겨라: ${p("verify/" + g.file)} ({"bundle":"${g.bundle}","verdicts":[{"claim":"","verdict":"없음 확인 | 있음(반증) | 판정 불가","how_checked":"","evidence":""}],"stop_signals":[]})`

phase("같은 사실 묶기")
// 꾸러미마다 묶기가 끝나는 대로 그 꾸러미의 반박이 돈다. "없음" 재확인은 반박과 같은 때에 돈다.
const refuting = pipeline(
  args.bundles,
  (b) =>
    agent(clusterPrompt(b), {
      label: "cluster:" + b.key,
      phase: "같은 사실 묶기",
      ...TIER.read_low,
      agentType: "board-prep-files",
      schema: CLUSTER_RET,
    }),
  (c, b) =>
    refute(b).then((ls) => ({
      bundle: b.key,
      clusters: c,
      lenses: ls.filter(Boolean),
    }))
)
const rechecking = parallel(
  args.absence.map(
    (g) => () =>
      agent(absencePrompt(g), {
        label: "absence:" + g.file,
        phase: '"없음" 재확인',
        ...TIER.deep,
        agentType: g.browser ? "board-prep-browser" : "board-prep-web",
        schema: ABS_RET,
      })
  )
)
// 둘 다 위에서 이미 시작했으므로 차례로 기다려도 함께 돈다.
const bundles = await refuting
const absence = await rechecking

return {
  round: args.round,
  bundles: bundles.filter(Boolean),
  absence: absence.filter(Boolean),
}
