export const meta = {
  name: "board-prep-extract",
  description:
    "보드 준비 사실 뽑기: 인자로 받은 각도마다 에이전트 하나(두 번 읽을 각도는 둘)가 그 각도의 파일을 읽고 주장 파일을 남긴다",
  whenToUse:
    "조사 설계의 각도 목록이 경로 확인을 통과한 뒤, 라운드마다 한 번 돈다. 각도 목록은 메인 대화가 파일에서 읽어 args 로 넘긴다",
  phases: [
    {
      title: "사실 뽑기",
      detail: "각도마다 맡은 파일을 읽고 주장 파일을 쓴다",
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

const RET = {
  type: "object",
  properties: {
    angle: { type: "string" },
    read: { type: "number" },
    claims: { type: "number" },
    more_to_see: { type: "number" },
    wrote: { type: "string" },
  },
  required: ["angle", "read", "claims", "more_to_see", "wrote"],
}

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자). args.today: 오늘 날짜(YYYY-MM-DD).
// args.round: 라운드 번호(첫 라운드는 1). args.angles: 경로 확인을 통과한 조사 설계의 각도 목록.
const D = args.dir
const OUT = `board-prep/research/round-${args.round}/claims`

// 주장 파일의 이름. 두 번째 읽기는 .read2 를 붙여 첫 읽기와 다른 파일에 쓴다.
const claimFile = (a, read) =>
  `${OUT}/${a.id}${read === 2 ? ".read2" : ""}.json`

const prompt = (
  a,
  read
) => `너는 사실 뽑기 담당이다. 각도 하나를 맡아, 그 각도의 파일에서 이 브랜드의 디자인에 대한 사실을 주장으로 뽑는다.

맡은 각도: ${a.id}
찾을 것: ${a.focus}
층(layer): ${a.layer}
읽을 파일(항목별 캐시 ${D} 기준, 폴더면 그 안의 파일):
${a.files.map((f) => "- " + f).join("\n")}
${read === 2 ? "\n이 각도는 다른 담당이 따로 한 번 더 읽는다. 그 담당의 파일(" + claimFile(a, 1) + ")은 열지 않는다. 서로 보지 않고 읽은 두 결과를 뒤에서 맞댄다.\n" : ""}
규칙:
- 위 파일만 읽는다. 캐시 밖의 파일, 웹, 브라우저는 열지 않는다.
- 파일에서 직접 본 것만 주장으로 적는다. 값을 짐작해 채우지 않는다.
- 스타일시트(board-prep/styles/*.css)는 통째로 읽지 않는다. 찾을 선택자나 속성으로 grep -o 해서 맞는 규칙만 보고, 그 규칙을 quote 에 적는다.
- 맡은 각도 밖의 것을 보았으면 주장으로 적지 않고 more_to_see 에 "밖"으로 남긴다. 열지 못한 파일(없거나 깨졌거나 너무 큰 것)은 "못 염"으로 남긴다. 조용히 빼지 않는다.
- "없다"는 주장은 무엇을 열어 어디까지 보았는지를 evidence 에 적고 absence 를 true 로 둔다.

주장 하나의 칸:
- id: "${a.id}${read === 2 ? "-r2" : ""}-" 뒤에 1부터 매긴 번호
- statement: 사실 한두 문장
- value: 값이 있으면 그 값 그대로(색, 크기, 글꼴 스택 등), 없으면 빈 글
- kind: 발행(브랜드가 발행한 문서나 규정이 말함), 관측(화면이나 코드에서 기계로 센 값), 스크린샷 판독(그림을 눈으로 읽은 값), 해석(여러 사실에서 끌어낸 것) 가운데 하나
- layer: "${a.layer}"
- source_url: 그 자료의 원래 주소. 모르면 빈 글
- evidence: 캐시 기준 파일 경로와 자리(줄, 칸, 선택자 등)
- quote: 근거가 되는 원문 한 줄. 없으면 빈 글
- absence: true 또는 false
- confidence: high, medium, low 가운데 하나

Write 로 ${D}/${claimFile(a, read)} 에 JSON 하나를 쓴다:
{"angle":"${a.id}","read":${read},"retrieved_at":"${args.today}","claims":[{"id":"","statement":"","value":"","kind":"","layer":"","source_url":"","evidence":"","quote":"","absence":false,"confidence":""}],"more_to_see":[{"type":"밖 | 못 염","path":"캐시 기준 경로","note":"무엇을 보았거나 왜 열지 못했는지 한 문장"}]}

쓴 파일을 다시 열어 JSON 으로 읽히는지 확인한다.
돌려줄 것: angle, read, claims(주장 수), more_to_see(수), wrote(쓴 파일의 경로).`

phase("사실 뽑기")
// 두 번 읽을 각도는 읽기 둘로 펼쳐, 모든 읽기를 한 번에 함께 돌린다.
const reads = await parallel(
  args.angles
    .flatMap((a) =>
      a.double_read
        ? [
            { a, read: 1 },
            { a, read: 2 },
          ]
        : [{ a, read: 1 }]
    )
    .map(
      (r) => () =>
        agent(prompt(r.a, r.read), {
          label: "extract:" + r.a.id + (r.read === 2 ? ":read2" : ""),
          phase: "사실 뽑기",
          ...TIER.read,
          agentType: "board-prep-files",
          schema: RET,
        })
    )
)

return { round: args.round, reads: reads.filter(Boolean) }
