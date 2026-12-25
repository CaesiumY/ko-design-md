export const meta = {
  name: "board-prep-artboards",
  description:
    "보드 준비 아트보드: 장 목록의 장마다 에이전트 하나가 아트보드 한 장을 쓰고, 형식 검사와 로컬 렌더로 스스로 확인한다",
  whenToUse:
    "보드 명세의 장 목록이 검사(pnpm board-prep:board-list)를 통과한 뒤 한 번 돈다. 장 목록은 그 검사가 쓴 board-prep/board-brief/artboards.json 을 메인 대화가 읽어 args 로 넘긴다",
  phases: [
    {
      title: "아트보드 작성(판단)",
      detail: "화면 재현, 컴포넌트, 결정 장. 장마다 한 명",
      model: "opus",
    },
    {
      title: "아트보드 작성(읽기)",
      detail: "그 밖의 장. 장마다 한 명",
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
    file: { type: "string" },
    w: { type: "number" },
    h: { type: "number" },
    is_interactive: { type: "boolean" },
    token_keys: { type: "array", items: { type: "string" } },
    images: { type: "array", items: { type: "string" } },
    image_requests: {
      type: "array",
      items: {
        type: "object",
        properties: { what: { type: "string" }, why: { type: "string" } },
        required: ["what", "why"],
      },
    },
    assumptions: { type: "array", items: { type: "string" } },
    self_check: {
      type: "object",
      properties: {
        check_blocks_left: { type: "number" },
        render_ok: { type: "boolean" },
        clipped_left: { type: "number" },
        overlaps_left: { type: "number" },
        broken_images: { type: "number" },
        looked_at_png: { type: "boolean" },
        notes: { type: "string" },
      },
      required: [
        "check_blocks_left",
        "render_ok",
        "clipped_left",
        "overlaps_left",
        "broken_images",
        "looked_at_png",
        "notes",
      ],
    },
  },
  required: [
    "file",
    "w",
    "h",
    "is_interactive",
    "token_keys",
    "images",
    "image_requests",
    "assumptions",
    "self_check",
  ],
}

// args.dir: 항목별 캐시의 절대 경로(슬래시 구분자). args.repo: 저장소 루트의 절대 경로.
// args.judge_boards, args.read_boards: 등급별 장 목록. 장마다 { name, n, title }.
// 화면 재현 장에는 screen_captures(그 화면을 폭마다 찍은 캡처의 캐시 기준 경로)도 있다.
const D = args.dir
const R = args.repo
const SRC = `${D}/board-prep/board-src/project`
const OUT = `${D}/board-prep/board-render/out`
const cmd = (script, board) =>
  `cd "${R}" && pnpm board-prep:${script} --cache "${D}" --boards ${board.name}`

// 화면 재현 장이 아니면 빈 글.
const captureStep = ({ screen_captures: captures }) => {
  if (!captures) return ""
  if (captures.length === 0)
    return `
5. 이 화면은 캡처가 없다. 수집 기록과 명세로 알 수 없는 배치는 (가정) 알약을 단다.`
  return `
5. 이 화면의 실제 캡처: ${captures.map((path) => D + "/" + path).join(", ")}. 폭마다 하나다. Read 로 열어 본다. 긴 캡처는 줄어 보이므로 글자를 읽으려 하지 말고 띠의 순서와 자리를 본다. 캡처에 보이는 곳에서는 띠의 순서, 요소의 자리와 크기 관계를 캡처대로 하고, 명세의 배치가 다르면 캡처가 맞다. 캡처는 화면 끝까지 닿지 않았거나 늦게 나타나는 곳이 비어 있을 수 있으니, 캡처에 없다는 것만으로 명세의 띠나 요소를 빼지 않는다. 화면을 덮은 안내창은 배치로 그리지 않는다. 색과 치수는 캡처에서 읽지 않고 값 정본에서 옮긴다.`
}

const prompt = (
  board
) => `너는 디자인 보드의 아트보드 한 장을 쓰는 작성자다. 맡은 장: ${board.n}. ${board.name}.dc.html (${board.title}). 다른 장은 다른 작성자가 동시에 쓴다. 네 파일 하나만 쓴다.

먼저 읽는다(이 순서로, 전부):
1. ${R}/.claude/skills/design-md/references/board-prep-board.md 의 「아트보드 형식」 절: 파일 형식 규칙. 어기면 오류 없이 조용히 안 보인다.
2. ${D}/board-prep/board-brief/brief.md: (1)~(4)절, (6)절, (7)절 전부와 (5)절 가운데 "### ${board.n}. ${board.name}.dc.html" 명세. 다른 장의 명세는 읽지 않아도 된다.
3. ${D}/board-prep/board-brief/assets.md 가 있으면: 그림 주소 표. 표에 있는 주소만 글자 그대로 복사해 쓴다. 「그림」 칸은 로컬 사본의 경로(${D}/ 아래)이니, 쓰기 전에 Read 로 열어 무엇이 그려져 있는지 본다. 파일이 없으면 그림을 쓰지 않고 필요한 그림은 image_requests 에 적는다.
4. 명세가 지목한 값: ${D}/board-prep/ledger/tokens.json 에서 명세가 부른 key 를 Grep 으로 찾아 전부 읽는다. 값은 항목의 value, props, detail, usage, grade 를 글자 그대로 옮긴다.${captureStep(board)}

쓴다: ${SRC}/${board.name}.dc.html
- 한 파일에 뼈대 전체. 루트 div 의 width, height(px)와 data-props 의 $preview 가 같아야 한다. 높이는 8000 을 넘을 수 없다.
- 보드에 실리는 모든 값은 값 정본에 있어야 하고, 값 옆에 그 항목의 등급 알약을 단다. 값 정본에 없는 값을 지어내지 않는다. 보드가 지은 이름에는 (보드 명명), 값 정본에 없어 보드가 정해 그린 값에는 (가정) 알약을 단다. 보드 장식에는 명세 (3)절의 허용 목록 색만 쓴다.
- 서체는 구글 폰트 css2 링크로만 불러온다. 브랜드가 서빙하는 폰트 파일과 @font-face 를 걸지 않는다. 브랜드 서체 자리는 명세 (4)절의 대체 서체로 그리고 "대체 서체로 렌더" 표지를 단다.
- 사용자가 이 보드를 보고 DESIGN.md 와 프리뷰를 만들지 결정한다. 값만 나열하지 말고 눈으로 보이게 한다(견본, 실제 크기 글자, 동작하는 컴포넌트, 실물 그림). 설명 글은 짧게.
- 내용이 잘리지 않게 높이를 넉넉히 잡되, 아래에 큰 빈 자리가 남으면 줄인다.

쓴 뒤 스스로 확인한다(Bash 로 실행. 경로의 슬래시는 그대로 둔다):
A) 형식 검사: ${cmd("check-boards", board)}
   "${board.name}.dc.html: blocks=N" 줄과 그 아래 BLOCK 줄을 본다. blocks 가 0 이 될 때까지 고친다.
B) 렌더: ${cmd("render", board)}
   출력 한 줄을 본다: taller, wider, clipped, overlaps, brokenImg, holes, err. 자세한 것은 ${OUT}/${board.name}/render-report.json.
   그리고 ${OUT}/${board.name}/${board.name}.png 를 Read 로 열어 눈으로 본다: 글자가 겹치거나 잘린 곳, 빈 카드, 깨진 그림, 지나치게 빈 아래쪽, 읽기 어려운 대비.
   렌더가 종료 코드 3(브라우저 없음)으로 끝나면 다시 시도하지 않고 render_ok 를 false 로, 그 메시지를 notes 에 적는다.
   문제가 있으면 고치고 A, B 를 다시 돌린다(최대 3번). 의도한 겹침(배지가 카드 모서리에 걸침)이나 화면 재현에서 일부러 자른 것은 남겨도 되고 self_check.notes 에 적는다.
한국어로 쓰고 가운뎃점 문자를 쓰지 않는다. 내장 브라우저와 웹 검색은 쓰지 않는다. ${SRC}/${board.name}.dc.html 밖의 파일(다른 장, 값 정본, 명세)은 고치지 않는다.

돌려줄 것: 명세 (7)절의 모양(file, w, h, is_interactive, token_keys, images, image_requests, assumptions)에 self_check 를 더한다.`

// 두 등급의 장을 한꺼번에 띄운다. 등급마다 목록이 따로라 parallel 도 따로 부르고,
// 먼저 띄운 쪽을 기다리지 않고 둘째를 띄운 뒤에 둘을 기다린다.
const judging = parallel(
  (args.judge_boards ?? []).map(
    (board) => () =>
      agent(prompt(board), {
        label: "board:" + board.name,
        phase: "아트보드 작성(판단)",
        ...TIER.judge,
        agentType: "board-prep-files",
        schema: RET,
      }).then((r) => ({ name: board.name, ...(r || { failed: true }) }))
  )
)
const reading = parallel(
  (args.read_boards ?? []).map(
    (board) => () =>
      agent(prompt(board), {
        label: "board:" + board.name,
        phase: "아트보드 작성(읽기)",
        ...TIER.read,
        agentType: "board-prep-files",
        schema: RET,
      }).then((r) => ({ name: board.name, ...(r || { failed: true }) }))
  )
)
const judged = await judging
const read = await reading

return { written: [...judged, ...read] }
