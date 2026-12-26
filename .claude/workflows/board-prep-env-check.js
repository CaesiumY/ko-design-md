export const meta = {
  name: "board-prep-env-check",
  description:
    "보드 준비 환경 시험: 에이전트 하나가 캐시의 그림을 읽고 캐시에 답 파일을 쓴다",
  whenToUse:
    "온보딩 스킬(/design-md)이 보드 준비를 띄우기 전에, 이 세션이 워크플로를 돌릴 수 있는지 본다",
  phases: [
    {
      title: "환경 시험",
      detail: "그림 하나를 읽고 답 파일 하나를 쓴다",
      model: "haiku",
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
    code: { type: "string" },
    wrote: { type: "string" },
  },
  required: ["code", "wrote"],
}

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자). 그림은 pnpm board-prep:env-check prepare 가 그려 둔다.
const D = args.dir + "/board-prep/env-check"

phase("환경 시험")
return await agent(
  `그림 파일 하나를 Read 로 열어 보고, 본 것을 파일 하나로 남긴다.

1. 그림: ${D}/probe.png
2. 그림에는 숫자가 한 줄로 그려져 있다. 왼쪽부터 빠짐없이 그대로 옮긴다.
3. Write 로 ${D}/answer.json 에 JSON 하나를 쓴다: {"code": "그림의 숫자"}
4. 쓴 파일을 다시 열어 JSON 으로 읽히는지 확인한다.

그 밖의 파일은 열지 않는다. 숫자를 지어내지 않는다. 그림을 열지 못했으면 code 를 빈 글로 둔다.
돌려줄 것: code, wrote(쓴 파일의 경로).`,
  {
    label: "env-check",
    phase: "환경 시험",
    ...TIER.probe,
    agentType: "board-prep-files",
    schema: RET,
  }
)
