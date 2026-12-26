# 보드 준비 — 보드 쪽

보드 준비(온보딩 스킬에 깊은 조사와 디자인 보드를 더하는 작업) 가운데 디자인 보드를 만드는 쪽의 형식과 도구를 담는다. 조사 쪽은 `board-prep-research.md` 에 있다.

이 문서가 아트보드 파일 형식과 캔버스 색인 형식의 정본이다. 아트보드를 쓰거나 고치는 에이전트, 캔버스에 자리를 놓는 스크립트, 보드를 그려 재는 스크립트가 모두 이 문서의 규칙을 따른다.

`SKILL.md` 의 Stage 4b2 가 조사 뒤에 이 문서로 보내 보드를 짓고(아래 「보드 만들기」), Stage 4c 가 이 문서의 「보드 승인」으로 사용자에게 보드와 결정을 한 번에 승인받는다. 첫 질문에서 번들이나 보드를 가져온 온보딩은 보드를 짓지 않는다. 가져온 것이 승인 대상이다. 보드는 게시하기 전에 아래 「검수와 수정」을 거친다. 승인 화면의 "고치고 다시"도 그 길로 돌아온다.

## 파일이 놓이는 곳

모두 `.claude/cache/design-md/{slug}/board-prep/` 아래다. 두 명령은 `--cache` 를 조사 쪽 스크립트와 같은 방식으로 풀어, 이 저장소의 `.claude/cache/design-md` 바로 아래 폴더 하나가 아니면 거절한다(종료 2).

| 파일                                                    | 쓰는 것                        | 내용                                          |
| ------------------------------------------------------- | ------------------------------ | --------------------------------------------- |
| `board-prep/board-brief/decisions.json` | 보드 명세 에이전트 | 결정 후보. 결정마다 선택지, 정책 판정, 추천안 |
| `board-prep/board-brief/boards.json` | 보드 명세 에이전트 | 장 목록. 줄, 장 이름, 번호, 제목, 종류, 등급 |
| `board-prep/board-brief/brief.md` | 보드 명세 에이전트 | 보드 명세. 절 (1)~(7) |
| `board-prep/board-brief/artboards.json` | `pnpm board-prep:board-list` | 아트보드 워크플로의 인자. 등급별 장 목록 |
| `board-prep/board-brief/layout.json` | `pnpm board-prep:board-list` | 캔버스 자리 놓기의 줄 계획(`--layout`) |
| `board-prep/board-brief/artifact.json` | `pnpm board-prep:pictures canvas` | 보드의 비공개 캔버스 주소. 그림을 올리고 보드를 게시하는 곳 |
| `board-prep/board-brief/assets.md` | `pnpm board-prep:pictures` | 올린 그림의 주소 표. 형식 규칙 9번의 자산 표 |
| `board-prep/board-brief/assets-old.md` | `pnpm board-prep:pictures replace` | 열리지 않는 캔버스의 주소 표. 캔버스를 바꾸는 동안에만 있다 |
| `board-prep/board-src/project/{name}.dc.html`           | 아트보드를 쓰는 에이전트       | 아트보드 한 장. 형식은 아래 「아트보드 형식」 |
| `board-prep/board-src/project/canvas.json`              | `pnpm board-prep:place-canvas` | 캔버스 색인. 형식은 아래 「캔버스 색인 형식」 |
| `board-prep/board-render/out/{name}/render-report.json` | `pnpm board-prep:render`       | 한 장을 그려 잰 보고                          |
| `board-prep/board-render/out/{name}/{name}.png`         | `pnpm board-prep:render`       | 한 장의 화면, 루트 크기 그대로                |
| `board-prep/published/` | 메인 대화 | 게시한 아티팩트에서 다시 받은 파일. 로컬과 같은지 맞대는 데만 쓴다 |
| `board-prep/approval.json` | `pnpm board-prep:approve answer` | 승인 파일. 승인한 보드 파일의 해시와 고른 결정 |
| `approved-decisions.md`(캐시 루트) | `pnpm board-prep:approve answer` | 승인된 결정 문서. 초안 저자, 초안 검토자, 프리뷰 저자에게 `decisions_path` 로 넘어간다 |
| `board-prep/board-copy/{name}.dc.html.md` | `pnpm board-prep:copy` | 승인된 아트보드의 읽기용 사본. 조사 에이전트가 원본 대신 읽는다 |
| `board-prep/board-review/review-args.json` | `pnpm board-prep:review-prep` | 검수 워크플로의 인자. 축마다의 일감 목록. 2회차부터는 아래 「검수」가 고른 것만 |
| `board-prep/board-review/board-values.json` | `pnpm board-prep:review-prep` | 장마다 적힌 값 정본 key 와, 값 정본에도 장식 색 목록에도 없는 색 |
| `board-prep/board-review/board-review-{n}.json` | 검수 워크플로의 합치기 에이전트, 마지막에. 사용자의 "고치고 다시"는 `pnpm board-prep:revise user` | 회차별 검수 파일. 장별 지적과 막는지 여부, 결정별 정책 판정, 갈래별 결과(`parts`). 합계(`totals`)와 축별 수와 통과(`axes`)는 `pnpm board-prep:revise check` 가 세어 더한다 |
| `board-prep/board-review/revise-{n}.json` | `pnpm board-prep:revise check` | 원문과 맞댄 결과. 남은 지적(`kept`), 앞 회차에서 남았고 고쳐졌다고 확인되지 않은 지적(`carried`), 걸러 낸 지적과 이유(`dropped`), 둘을 합친 막는 지적 수, 검수 에이전트 수(`review_agents`, 합치기 포함), 남은 빠진 결정(`missing_decisions`), 직전 검수에서 실패한 갈래(`failed_parts`), 값 정본과 결정이 고칠 지적 |
| `board-prep/board-review/revise-{n}/` | `pnpm board-prep:revise check` | 고치기 전 값 정본과 결정 후보의 사본. 바뀐 값을 가리는 데 쓴다 |
| `board-prep/board-review/revise-{n}-values-args.json` | `pnpm board-prep:revise check` | 수정 워크플로 첫 호출의 인자 |
| `board-prep/board-review/revise-{n}-values-done.json` | `pnpm board-prep:revise values` | 회차의 값 정본과 결정 수정이 끝났다는 표지 |
| `board-prep/board-review/revise-{n}-boards.json` | `pnpm board-prep:revise boards` | 바뀐 값 정본 key, 바뀐 결정, 고를 장 |
| `board-prep/board-review/revise-{n}-boards-args.json` | `pnpm board-prep:revise boards` | 수정 워크플로 둘째 호출의 인자 |
| `board-prep/board-review/revise-{n}-done.json` | `pnpm board-prep:revise done` | 회차의 수정이 끝났다는 표지 |
| `board-prep/board-review/revise-{n}-more.json` | `pnpm board-prep:revise more` | 사용자가 "한 바퀴 더"를 고른 회차 |

## 보드 만들기

Stage 4b2 가 조사 뒤 확인을 지난 뒤 이 순서로 돈다. 단계마다 끝났다는 표지가 남아, 끊긴 실행을 다시 부르면 표지가 있는 단계를 건너뛴다.

1. 워크플로 `board-prep-brief` 를 부른다(아래 「보드 명세와 결정 후보」). 표지는 `board-brief/artboards.json` 이다. 그 파일이 있으면 건너뛴다.
2. 장 목록 검사가 워크플로 안에서 통과하지 못했으면 메인 대화가 `pnpm board-prep:board-list` 를 다시 돌려 막힌 줄을 사용자에게 보이고 멈춘다(캐시는 남긴다).
3. 캔버스를 만들고 그림을 올려 주소 표를 쓴다(아래 「그림 올리기」). 장을 이미 모두 그렸으면 건너뛴다(`board-brief/assets-old.md` 가 있으면 건너뛰지 않고 「적어 둔 캔버스가 열리지 않을 때」를 이어 간다).
4. 워크플로 `board-prep-artboards` 를 `artboards.json` 의 두 목록으로 부른다(아래 「아트보드 그리기」). 다시 부를 때는 `board-src/project/` 에 아직 없는 장만 넘긴다.
5. 모든 장에 아트보드 형식 검사와 로컬 렌더를 돌린다. 막힌 장이 남으면 그 장만 넘겨 4 를 다시 부른다(두 번까지). 그래도 남으면 그 줄을 보드와 함께 사용자에게 보인다.
6. `pnpm board-prep:place-canvas` 로 캔버스 색인을 쓴다.
7. 검수와 수정을 막는 지적이 없어질 때까지 돈다(아래 「검수와 수정」).
8. 보드를 게시한다(아래 「게시」).

워크플로는 환경 시험과 같이 이름으로 부르고, `not found` 로 거절되면 `scriptPath` 로 부른다. 호출이 거절되거나 오류로 끝나면 사용자에게 알리고 실행을 멈춘다(캐시는 남긴다). 이 모든 단계의 로컬 파일은 항목별 캐시에만 쓴다. 승인 전에는 `services/` 와 `public/` 에 아무것도 쓰지 않는다.

## 보드 명세와 결정 후보

워크플로 `board-prep-brief` 의 에이전트 하나(깊은 판단 등급)가 값 정본(`board-prep/ledger/tokens.json`)과 화면 수집의 완료 표지를 읽고, 조사 리포트가 있으면 함께 읽어 위 표의 세 파일을 쓴다. 인자는 `dir`(항목별 캐시), `repo`(저장소 루트), `report`(조사 리포트의 캐시 기준 경로 `board-prep/report/research-report.md`, 조사 쪽 참조 문서의 「조사 리포트」가 그 파일을 남기지 않았으면 빈 글)다. 명세의 절과 결정 후보 파일의 꼴은 `board-prep/templates/artboard-author-and-revise.md` 의 「보드 명세가 갖출 절」을 따른다.

```js
Workflow({ name: "board-prep-brief", args: { dir: "<repo_root>/.claude/cache/design-md/{slug}", repo: "<repo_root>", report: "board-prep/report/research-report.md" } })
```

장 목록은 장마다 종류(`kind`)와 등급(`tier`)을 적는다. 고정 장은 종류마다 한 장이고, 브랜드별 장은 수집한 화면마다 화면 재현 한 장과 로고 한 장이다.

| 종류 | 장 | 등급 |
| --- | --- | --- |
| `main` | 대표 | 읽기 |
| `published` | 발행값 | 읽기 |
| `observed-colors` | 관측한 색 | 읽기 |
| `typography` | 글자 | 읽기 |
| `shape` | 모양 | 읽기 |
| `components` | 컴포넌트 | 판단 |
| `voice` | 말투 | 읽기 |
| `decisions` | 결정 | 판단 |
| `captures` | 캡처 | 읽기 |
| `logo` | 로고 | 읽기 |
| `screen` | 화면 재현. `done.json` 의 화면(`screen` 에 그 `name`)마다 한 장 | 판단 |
| `extra` | 그 밖에 이 브랜드에 필요한 장 | 읽기 |

보드가 지은 이름에는 `(보드 명명)`, 값 정본에 없어 보드가 정해 그린 값에는 `(가정)` 표지를 단다.

## 장 목록 검사

```bash
cd "${repo_root}" && pnpm board-prep:board-list --cache "${repo_root}/.claude/cache/design-md/{slug}"
```

장 목록이 위 표를 지키는지(고정 장이 하나씩 있는가, 종류마다 맞는 등급인가, 수집한 화면마다 화면 재현이 한 장인가, 첫 줄이 `Main` 한 장인가, 이름과 번호가 겹치지 않는가)와, 결정 후보의 결정마다 선택지가 둘 이상이고 추천안이 그 가운데 하나이고 정책 판정이 "허용", "정책 위반", "정책이 말하지 않음" 가운데 하나인지 본다. 둘 다 지나면 `artboards.json`(`judge_boards`, `read_boards`)과 `layout.json` 을 쓴다.

종료 코드의 뜻:

- **0** — 둘 다 지났고 두 파일을 썼다.
- **2** — 잘못 불렀거나, 장 목록이나 결정 후보 파일이 없다.
- **4** — 어긴 규칙이 있다. `BLOCK` 줄이 하나씩 말한다. 아무것도 쓰지 않는다.
- **1** — 스크립트가 실패했다.

## 아트보드 그리기

워크플로 `board-prep-artboards` 가 장마다 에이전트 하나를 함께 돌린다. 인자는 `dir`, `repo` 와 `artboards.json` 의 `judge_boards`, `read_boards` 다. 장 목록이 글자로 박혀 있지 않고, 등급은 장 목록의 등급 열대로다. 화면 재현 장에는 그 화면의 캡처 경로(`screen_captures`)도 있고, 캡처에 보이는 배치는 캡처를 따른다. 작성자는 이 문서의 「아트보드 형식」, 보드 명세, 값 정본을 읽고 `board-prep/board-src/project/{name}.dc.html` 하나만 쓴 뒤, 형식 검사와 로컬 렌더를 스스로 돌려 고친다. 다 끝나면 `pnpm board-prep:place-canvas` 를 `--layout` 에 `board-prep/board-brief/layout.json` 을 주어 부른다.

```js
Workflow({ name: "board-prep-artboards", args: { dir: "<repo_root>/.claude/cache/design-md/{slug}", repo: "<repo_root>", judge_boards: [], read_boards: [] } })
```

목록 자리에는 `artboards.json` 의 같은 이름의 목록을 그대로 넣는다.

## 그림 올리기

아트보드에는 올린 그림의 주소만 쓸 수 있어, 그리기 전에 그림을 먼저 올린다. 올리는 그림은 수집한 로고 후보(`board-prep/logo/index.json`)와 화면 캡처이고, 받은 파일을 고치지 않고 그대로 올린다. 이용 조건 기록(`usage-terms.json`)의 `answer.without` 에 그림이 있으면 화면 캡처는 올리지 않는다. 이용 조건 확인이 끝나 있는 동안은 아래 명령도 캡처를 세지 않는다. 무엇이 남았는지는 이 명령이 말한다.

```bash
cd "${repo_root}" && pnpm board-prep:pictures next --cache "${repo_root}/.claude/cache/design-md/{slug}"
```

1. `NO_CANVAS` 가 나오면(표에 이미 줄이 있으면 아래 「적어 둔 캔버스가 열리지 않을 때」의 마지막 문단을 따른다) 캔버스를 만들고 바로 그 주소를 남긴다. `CANVAS <주소>` 가 나오면 만들지 않고 그 캔버스를 쓴다. 디자인 아티팩트 타입은 주소나 id 를 박지 않고, 부를 때마다 `Artifact` 도구의 타입 목록에서 디자인 캔버스(`.dc.html` 아트보드와 `canvas.json` 을 받는 타입)를 찾는다. 공유 범위는 바꾸지 않는다(만든 사람만 본다).
2. `UPLOAD <그림>` 줄마다 그 파일(항목별 캐시 기준 경로)을 캔버스에 자산으로 올리고, 다음 그림을 올리기 전에 돌려받은 주소(`/_blob/<id>`)를 표에 더한다. 한꺼번에 올리지 않는 것은, 중간에 끊겨도 올린 것이 표에 남게 하려는 것이다.
3. `next` 를 다시 불러 남은 줄이 없는지 보고, 표의 주소가 모두 열리는지 캔버스의 자산 목록으로 확인한다. 열리지 않는 그림은 다시 올리고 `add` 를 다시 부른다. 그 그림의 줄이 새 주소로 바뀐다. 자산 목록으로 주소마다 그 줄의 그림이 맞는지도 본다. `add` 는 내용이 다른 그림의 줄에 이미 있는 주소만 거절하고, 처음 적는 주소가 어느 그림의 것인지는 알지 못한다.

```bash
cd "${repo_root}" && pnpm board-prep:pictures canvas --cache "${repo_root}/.claude/cache/design-md/{slug}" --url "<캔버스 주소>"
cd "${repo_root}" && pnpm board-prep:pictures add --cache "${repo_root}/.claude/cache/design-md/{slug}" --file "<그림>" --address "<돌려받은 주소>"
```

- **캔버스를 만들 수 없을 때.** `Artifact` 도구가 없거나 타입 목록에 디자인 캔버스가 없으면 이 단계를 건너뛰고 그림 없이 그린다. 로컬 그림 경로를 아트보드에 쓰지 않는다. 형식 검사가 막는다.
- **올리지 못한 그림.** 두 번 올려도 거절되는 그림은 표에 적지 않고 넘어간다.

두 경우 모두 빠진 그림을 `pnpm board-prep:approve ask` 가 `NO_PICTURE` 줄로 찍고, 승인 화면이 사용자에게 알린다. 이 줄은 표만 본다. 그림 없이 일부 장을 그린 뒤 다시 부른 실행에서 그림을 올리면, 먼저 그린 장에 그림이 없어도 찍지 않는다.

**적어 둔 캔버스가 열리지 않을 때.** 지워졌거나 접근을 잃은 캔버스는 이 순서로 바꾼다. 「게시」에서 알게 된 때도, 장을 이미 그린 때도 같다.

1. 새 캔버스를 만들고 `pnpm board-prep:pictures replace` 를 `canvas` 와 같은 인자로 불러 그 주소를 적는다. 옛 표의 줄은 `board-brief/assets-old.md` 끝으로 옮겨지고 표가 빈다. 새 캔버스를 만들 수 없으면 바꾸지 않는다. 남은 장은 지금 표로 그리고, 보드는 「게시」의 이미지로 보인다.
2. 이 절 첫머리의 2번과 3번대로 그림을 모두 다시 올린다.
3. 이미 그린 장이 있으면, `assets-old.md` 와 새 표에서 같은 「그림」의 줄을 짝지어 그 장에 적힌 옛 주소를 새 주소로 모두 바꾼다. 새 표에 없는 그림은 장에서 뺀다(`NO_PICTURE` 줄이 사용자에게 알린다).
4. `assets-old.md` 의 주소를 그린 장 모두에서 글자로 찾아, 하나도 남지 않을 때까지 3번을 한다. 로컬 렌더는 펼쳐지지 않은 `<sc-if>` 처럼 화면에 뜨지 않은 자리의 옛 주소를 알리지 못한다. 그다음 그린 장 모두에 아트보드 형식 검사와 로컬 렌더를 다시 돌리고, 깨끗하면 `assets-old.md` 를 지운다.

다시 부른 실행에 `assets-old.md` 가 있으면 바꾸기가 끝나지 않은 것이다. 적힌 캔버스가 열리면 2번부터, 열리지 않으면 1번부터 한다. `artifact.json` 만 없고 표에 줄이 있으면, 그 캔버스의 링크를 알고 열릴 때는 `canvas` 로 다시 적고(표는 남는다) 아니면 1번부터 한다. 이미 새 캔버스를 만들어 `canvas` 로 적었다면 그 주소로 `replace` 를 부른다.

종료 코드의 뜻:

- **0** — `next`: 캔버스가 있고 모든 그림이 표에 있다. `canvas`, `replace`, `add`: 적었다.
- **4** — `next`: 할 일이 남았다. 찍힌 줄을 한다.
- **2** — 잘못 불렀다. `canvas` 에 이미 적힌 것과 다른 캔버스를 줬거나, 캔버스를 적기 전에 `add` 를 불렀거나, `next` 가 다루는 그림이 아니거나, 올린 자산 주소가 아니거나, 그 주소가 내용이 다른 그림의 줄에 이미 있는 경우도 여기에 든다. 아무것도 쓰지 않는다. 메시지가 이유를 말한다.
- **1** — 스크립트가 실패했다.

## 게시

보드를 claude.ai 의 **비공개** 디자인 아티팩트로 올려 사용자에게 링크로 보여 준다. 캔버스는 보드마다 하나다. `board-brief/artifact.json` 에 주소가 있으면 그 캔버스에 올리고, 그 캔버스가 열리지 않으면 「그림 올리기」의 「적어 둔 캔버스가 열리지 않을 때」대로 바꾼 뒤 올린다. 주소가 없고 표에도 줄이 없으면 「그림 올리기」 1번대로 만들어 주소를 남긴 뒤 올린다. 이 파일이 없어도 이 보드를 이미 게시한 링크를 알고 그 링크가 열리면, 새로 만들지 않고 그 주소를 `canvas` 로 남긴다. 링크를 모르는데 표에 줄이 있으면 열리지 않는 캔버스처럼 바꾼다. `board-src/project/` 의 파일을 같은 경로로 모두 올리고, 공유 범위는 바꾸지 않는다(만든 사람만 본다).

올린 뒤 아티팩트의 파일을 `board-prep/published/` 로 다시 받아 로컬과 맞댄다. 「그림 올리기」에서 올린 자산은 보드 파일이 아니므로 받지 않는다.

```bash
cd "${repo_root}" && pnpm board-prep:approve published --cache "${repo_root}/.claude/cache/design-md/{slug}" --from "${repo_root}/.claude/cache/design-md/{slug}/board-prep/published"
```

`SAME` 이면 링크를 보여 준다. `DIFFERS` 줄이 있으면 그 파일을 다시 올리고 다시 맞댄다. 두 번째에도 다르면 링크 대신 아래 이미지로 보여 주고 그 사실을 적는다. 보드의 정본은 로컬 파일이다. Stage 4c 는 아티팩트에서 보드를 다시 받아 오지 않는다.

`Artifact` 도구가 없거나 타입 목록에 디자인 캔버스가 없으면(그 기능이 계정에 없으면) 게시하지 않고, `pnpm board-prep:render` 가 이 PC 에서 찍은 장마다의 PNG(`board-render/out/{name}/{name}.png`)를 보여 준다.

게시한 아티팩트는 온보딩이 끝나도 지우지 않는다. Stage 13 의 마지막 보고에 그 링크(이미지로 보였으면 그 폴더)를 적고, 조사 리포트(`board-prep/report/research-report.md`)가 있으면 그 경로도 적는다.

## 보드 승인

Stage 4c 가 스킬이 만든 보드를 승인받을 때 쓴다. 보드 파일은 `board-src/project/` 아래 모든 파일과 결정 후보(`board-brief/decisions.json`)이고, 해시는 이 파일들의 경로와 바이트로 정한다.

```bash
cd "${repo_root}" && pnpm board-prep:approve ask --cache "${repo_root}/.claude/cache/design-md/{slug}"
cd "${repo_root}" && pnpm board-prep:approve answer --cache "${repo_root}/.claude/cache/design-md/{slug}" --change "<id>=<key>,<id>=<key>"
```

`ask` 는 승인 파일이 지금 보드를 덮으면 `APPROVED` 를 찍는다. 아니면 결정마다 `DECISION` 줄과 선택지마다 `OPTION` 줄(정책 판정, 정책 위반이면 `고를 수 없음`)을 찍는다. 승인 뒤 보드가 바뀌었으면 `STALE` 줄을 먼저 찍는다. 검수와 수정이 막는 지적을 남긴 채 끝났으면 표 앞에 지적마다 `BLOCKING` 줄을 찍고, 직전 한 바퀴(검수와 그 앞의 수정)가 돌린 에이전트 수를 `AGENTS` 줄로 찍는다. 그 수를 적어 두지 않은 캐시면 `AGENTS unknown` 이다. 막지 않는 지적이 남았으면 지적마다 `LEFT` 줄을, 정책 대조가 찾은 빠진 결정이 남았으면 하나마다 `MISSING_DECISION` 줄을 찍는다. 주소 표에 없어 보드에 실을 수 없던 그림은 하나마다 `NO_PICTURE` 줄로 찍는다. 이용 조건 때문에 화면 캡처를 뺐으면 `LEFT_OUT` 줄을 찍는다. 승인을 묻기 전에 이 항목의 `services/` 와 `public/` 파일(로고 제외)이 바뀌었는지 `git status` 로 보고, 바뀌었으면 `TOUCHED` 줄을 찍고 멈춘다. 로고를 승인에서 고르는 항목(`board-prep/logo/deferred.json` 이 있다)은 `public/logos/` 의 로고 파일도 센다. 그 항목은 승인 전에 로고도 놓지 않기 때문이다.

**로고 결정.** 로고를 승인에서 고르는 항목은 결정 후보에 id 가 `logo` 인 결정이 있어야 한다. 선택지마다 `file` 칸에 `board-prep/logo/index.json` 이 적은 후보 파일(캐시 기준 경로)을 단다. 후보가 하나뿐이면 선택지도 하나여도 된다(다른 결정은 둘 이상). 정책 판정은 `SKILL.md` 의 Logo candidates 단락대로다. `pnpm board-prep:board-list` 는 이 결정이 없거나 후보가 아닌 파일을 단 선택지를 `BLOCK` 으로 막고, `ask` 와 `answer` 는 같은 경우에 종료 2 로 거절한다. `ask` 는 로고 선택지의 `OPTION` 줄 끝에 그 파일의 경로를 붙여, 표와 함께 그림을 보일 수 있게 한다. `answer` 가 승인을 쓰면 고른 로고 파일을 `LOGO` 줄로 찍는다. 그 파일이 `logo_asset_path` 가 되고 Stage 4a 의 1단계가 그때 공개 폴더에 놓는다.

`answer` 는 바꾼 결정만 `--change` 로 받고 나머지는 추천안으로 정한다. 같은 결정을 두 번 주면 종료 2 로 거절한다. 정책 위반인 선택지, 없는 선택지나 결정, 추천안이 정책 위반인데 바꾸지 않은 결정이 있으면 `PROBLEM` 줄을 찍고 아무것도 쓰지 않는다. `answer` 도 `ask` 처럼 이 항목의 파일이 바뀌었는지 다시 보고 바뀌었으면 `TOUCHED` 줄을 찍고 멈춘다. 막는 지적이 남았으면 `BLOCKING` 줄을 찍고 아무것도 쓰지 않는다. 사용자가 "이대로 승인"을 골랐을 때만 `--with-blocking` 을 붙여 부른다. 통과하면 승인된 결정 문서와 승인 파일을 쓴다.

승인 화면의 "고치고 다시"는 「검수와 수정」으로 돌아간다. 사용자가 고치라고 한 장과 말을 다음 회차로 적고, 고리를 다시 부른다. 그 회차의 지적은 원문과 맞대지 않고, 그 뒤의 검수는 3회를 새로 센다.

```bash
cd "${repo_root}" && pnpm board-prep:revise user --cache "${repo_root}/.claude/cache/design-md/{slug}" --boards "<name1>,<name2>" --say "<사용자가 한 말>"
```

`--boards` 는 장 목록에 있는 장 이름 하나 이상을 겹치지 않게 적고, `--say` 는 비우지 않는다. 어기면 회차 파일을 쓰지 않고 종료 2 로 거절한다.

`published` 는 `--from` 폴더의 파일이 `board-src/project/` 의 파일과 경로와 바이트가 모두 같은지 본다.

종료 코드의 뜻:

- **0** — `ask`: 승인 파일이 지금 보드를 덮는다. `answer`: 썼다. `published`: 모두 같다.
- **4** — `ask`: 표를 찍었으니 사용자에게 묻는다. `answer`: 받을 수 없는 선택이 있거나, `--with-blocking` 없이 막는 지적이 남아 다시 묻는다. `published`: 다른 파일이 있다.
- **3** — `ask` 와 `answer`: 승인 전에 이 항목의 `services/` 나 `public/` 파일이 바뀌었다. 무엇이 썼는지 찾고 사용자에게 알린 뒤 멈춘다.
- **2** — 잘못 불렀거나, 보드나 결정 후보 파일이 없다.
- **1** — 스크립트가 실패했다.

## 읽기용 사본

아트보드는 글자 수의 대부분이 태그와 스타일이라, 조사 에이전트에게는 읽을 글만 추린 사본을 넘긴다. Stage 4c 가 승인 뒤에, 다시 부른 실행이면 `ask` 가 `APPROVED` 를 찍은 뒤에 돌린다. 사용자가 가져온 보드에는 쓰지 않는다. 값이 스타일에만 있을 수 있어, 추리면 값을 잃는다.

```bash
cd "${repo_root}" && pnpm board-prep:copy --cache "${repo_root}/.claude/cache/design-md/{slug}"
```

아트보드마다 사본 하나를 `board-prep/board-copy/` 에 쓰고, 조사 에이전트에게 넘길 파일을 `PATH` 줄로 하나씩 찍는다. 아트보드는 사본이, `canvas.json` 처럼 아트보드가 아닌 보드 파일은 원본이 넘어간다. 승인 파일의 해시가 지금 보드와 같을 때만 돈다. 부를 때마다 사본을 새로 만들어 견주고 달라진 것만 쓰며, 없어진 장의 사본은 지운다.

사본에 남는 것:

- 화면 글, 그려진 순서대로. 한 상자에 함께 그린 글은 목록 항목 하나로 묶이고, 표는 행마다 한 줄이다. `<sc-for>` 와 `<sc-if>` 의 글은 `[반복 …]`, `[조건 …]` 아래에 모두 남는다. 표의 행 안이나 제목 안이면 `[조건 …: 글]` 처럼 괄호가 닫히는 데까지다.
- 글로 적힌 색과 크기, 등급 표지, `(가정)` 과 `(보드 명명)`.
- 링크의 주소, 그림 설명처럼 속성에 적힌 말과 `http` 주소.
- 로직이 싣는 데이터. 로직은 돌리지 않고 읽는다. 문법이 틀려 읽지 못하는 로직은 글자 그대로 남는다.

빠지는 것은 태그, 스타일, 주석, 로직을 감싼 클래스의 뼈대, 글도 수도 없이 `setState` 하나만 부르는 함수다. 스타일에만 있고 글로 적지 않은 값은 사본에 없다(취소선은 `~~` 로, 위첨자와 아래첨자는 앞에 `^` 와 `_` 를 붙여 남긴다). 마지막 `COPIES_DONE` 줄이 원본과 사본의 글자 수를 말한다.

종료 코드의 뜻:

- **0** — 사본이 지금 보드와 맞고, 넘길 파일을 모두 찍었다.
- **4** — 지금 보드가 승인된 보드가 아니다. `pnpm board-prep:approve ask` 부터 다시 한다.
- **2** — 잘못 불렀거나, 보드나 결정 후보 파일이 없다.
- **1** — 스크립트가 실패했다.

## 아트보드 형식 검사

```bash
cd "${repo_root}" && pnpm board-prep:check-boards --cache "${repo_root}/.claude/cache/design-md/{slug}" --boards "<name1>,<name2>"
```

브라우저 없이 파일을 HTML 파서로 읽어(브라우저처럼 속성 값의 문자 참조를 풀고, `/` 도 속성 구분자로 읽고, 따옴표 안의 `>` 를 값으로 읽는다), 아래 「아트보드 형식」 가운데 글만 보고 알 수 있는 것을 막는다. `@font-face`, 폰트 파일 주소(`.woff`, `.woff2`, `.ttf`, `.otf`, `.eot`), 구글 폰트가 아닌 `<link>`, `@import`(구글 폰트 시트여도), 올린 자산 주소(`/_blob/…`)가 아닌 그림, 그 밖에 올린 자산 주소가 아닌 불러오는 주소(`src`, `srcset` 의 후보마다, `poster`, 옛 그림 속성 `background`, SVG `<image>` 의 `href`, `style` 속성과 SVG 표현 속성(`fill`, `mask` 등)과 `<style>` 의 CSS `url(…)` 와 `image-set()` 의 따옴표 주소. 따옴표 없는 값과 여러 줄에 걸친 값, 닫는 괄호 없이 선언이 끝나는 `url(` 도 읽고, CSS 는 브라우저처럼 `/*…*/` 주석을 걷고 이스케이프(`u\72l(`, `@\66ont-face`)를 푼 뒤 읽는다. 주소가 `var()` 인 `url()` 은 읽을 수 없어 막는다. 스크립트가 페이지에 쓰는 것도 막도록 인라인 스크립트의 글을 마크업과 CSS 로 한 번 더 읽는다(`new URL(` 은 `url()` 로 읽지 않는다). `#` 로 시작하는 문서 안 조각과 `<a href>` 는 된다), `data:` URI, `<iframe>`, `<object>`, `<embed>`, `support.js` 줄이 없는 것, 읽을 수 없는 `$preview` 다. 브랜드가 서빙하는 폰트 파일이 보드에 걸리지 않게 하는 자리가 여기다. 장마다 `{name}.dc.html: blocks=N` 한 줄과 그 아래 `BLOCK` 줄을 찍는다. `--boards` 를 주지 않으면 폴더의 아트보드를 모두 본다.

종료 코드의 뜻:

- **0** — 모든 장이 지났다.
- **2** — 잘못 불렀거나, 이름이 틀렸거나, 폴더에 그 아트보드가 없거나, 볼 아트보드가 하나도 없다(`--boards` 없이 불렀는데 폴더가 비었다).
- **4** — `BLOCK` 줄이 있는 장이 하나 이상 있다.
- **1** — 스크립트가 실패했다.

## 캔버스에 자리 놓기

```bash
cd "${repo_root}" && pnpm board-prep:place-canvas --cache "${repo_root}/.claude/cache/design-md/{slug}" --layout "<plan.json>"
```

`--layout` 은 줄 계획 파일이다. 캔버스 제목(`title`), `Main` 옆 스티키 메모 글(`intro`), 줄의 목록(`rows`)을 담는다. 줄마다 제목(`title`, 있으면)과 장의 목록(`boards`)이 있고, 장마다 파일 이름(`file`), 번호(`n`), 제목(`title`), 동작하는 컨트롤이 있으면 `is_interactive: true` 를 준다. 첫 줄은 `Main.dc.html` 한 장이다.

```json
{
  "title": "<브랜드 이름> 디자인 보드",
  "intro": "<보드를 읽는 법>",
  "rows": [
    { "boards": [{ "file": "Main.dc.html", "n": 1, "title": "개요" }] },
    {
      "title": "2. 발행 값",
      "boards": [
        { "file": "Published.dc.html", "n": 2, "title": "발행 색" },
        { "file": "Logos.dc.html", "n": 3, "title": "로고" }
      ]
    }
  ]
}
```

크기는 폴더의 각 아트보드의 `$preview` 에서 읽는다. 크기를 읽을 수 없는 장은 건너뛰고 나머지를 같은 규칙으로 놓는다. 색인이 이미 있으면 메모 글, 프레임 제목, `is_interactive` 를 살린다. 쓴 뒤 아래 형식 규칙과 자리 규칙으로 다시 검사해 어긴 것을 한 줄씩 찍는다.

종료 코드의 뜻:

- **0** — 놓았고 규칙을 모두 지킨다.
- **2** — 잘못 불렀다. 같은 플래그를 두 번 줬거나, 계획 파일이나 이미 있는 `canvas.json` 을 읽을 수 없거나, 첫 줄이 `Main` 한 장이 아니면 여기에 든다. 이미 있는 색인은 덮어쓰지 않으니 손으로 고친 뒤 다시 부른다. 메시지가 이유를 말한다.
- **4** — 놓고 썼지만 어긴 규칙이 있거나 건너뛴 장이 있다. 찍힌 줄을 보고 아트보드나 계획을 고친 뒤 다시 부른다.
- **1** — 스크립트가 실패했다.

## 보드를 로컬에서 그려 재기

```bash
cd "${repo_root}" && pnpm board-prep:render --cache "${repo_root}/.claude/cache/design-md/{slug}" --boards "<name1>,<name2>"
```

`--boards` 는 `.dc.html` 을 뗀 파일 이름이다. 주지 않으면 폴더의 아트보드를 모두 그린다. 장마다 한 줄을 찍는다.

```
Main: taller=0 wider=0 clipped=0 overlaps=0 brokenImg=0 holes=0 err=0
```

- `taller` — 내용이 루트보다 아래로 몇 px 넘쳤는가.
- `wider` — 내용이 루트보다 옆으로 몇 px 넘쳤는가.
- `clipped` — 잘린 요소 수. 루트 밖으로 나갔거나, 자리를 잡아 주는 상자(보통은 부모, `position: absolute` 는 가장 가까운 위치 지정 조상, `position: fixed` 는 아래 같은 조상이 없으면 루트) 가운데 넘침을 숨기는 것(`overflow` 가 `visible` 이 아니거나, `contain: paint` 나 `content-visibility` 로 그림을 가두는 것)에 1px 넘게 가린 요소와 글자다. 잘린 요소나 글자가 잘린 요소 안의 요소는 따로 세지 않는다. 그 안에서 다른 상자에 잘린 것도 바깥 요소를 고치며 함께 보게 된다. 루트에 바로 든 글이 잘린 것만은 예외로, 그 안의 잘림을 따로 센다.
- `overlaps` — 서로 다른 요소의 글자 줄이 가로와 세로 모두 2px 넘게 겹친 쌍의 수.
- `brokenImg` — 그려지지 않은 그림 수. 올린 자산 주소(`/_blob/…`)의 그림은 주소 표(`board-brief/assets.md`)의 그 줄이 가리키는 로컬 파일로 그린다. 표에 글자 그대로 없는 주소(줄이 `board-prep:pictures add` 가 적는 꼴과 다른 것 포함)이거나 그 파일이 캐시에 없으면 `err` 에 그 주소를 적고, `<img>` 의 그림이면 여기에도 센다. 배경 그림은 `err` 에만 나온다. 그림을 걷어 내지 말고 장의 주소와 표의 줄을 맞춘다.
- `holes` — 풀리지 않고 남은 `{{…}}` 구멍 수(글자와 속성).
- `err` — 콘솔 오류, 페이지 오류, 스크립트 오류, 형식이 허락하지 않은 네트워크 요청, 루트가 없거나 루트 크기가 `$preview` 와 다른 경우.

자세한 자리(요소 경로, 글자, 몇 px)는 `render-report.json` 에 있다. 그리고 PNG 를 Read 로 열어 눈으로 본다. 의도한 겹침(카드 모서리에 걸친 배지)이나 화면 재현에서 일부러 자른 것은 남겨도 된다.

종료 코드의 뜻:

- **0** — 모든 장이 깨끗하다.
- **2** — 잘못 불렀다. 같은 플래그를 두 번 줬거나, 이름이 틀렸거나 같은 이름을 두 번 넣었거나, 폴더에 그 아트보드가 없다.
- **3** — 브라우저가 없거나 뜨지 않는다. 메시지가 찍은 설치 명령과 괄호 안의 이유를 사용자에게 알리고 멈춘다. 직접 설치하지 않는다. 아무것도 쓰지 않는다.
- **4** — 그렸고, 볼 것이 있는 장이 하나 이상 있다. 찍힌 줄과 보고를 보고 고친다.
- **1** — 스크립트가 실패했다.

### 로컬 렌더가 실제와 다를 수 있는 곳

Design 캔버스의 런타임(`support.js`)은 이 저장소에 없다. 이 명령은 형식이 약속한 것만 하는 대역으로 그린다. `<helmet>` 을 머리로 옮기고, `renderVals()` 의 값으로 `{{a.b}}` 를 채우고, `on…` 속성에 처리기를 달고, `<sc-for>` 와 `<sc-if>` 를 풀어 자기 요소 없이 자식만 남긴다. 그래서 다음은 실제 캔버스와 다를 수 있다.

- 실제 런타임이 `<sc-for>`, `<sc-if>` 를 감싸는 요소로 남기면 flex 와 grid 배치가 달라진다.
- `hint-placeholder-*` 는 쓰지 않는다. 값이 없으면 구멍이 그대로 남아 `holes` 에 센다.
- 올린 자산의 그림은 캔버스에서 받지 않고 로컬 파일로 그린다. 캔버스에서 그 주소가 열리는지는 「그림 올리기」 3번이 본다. 화면에 뜨지 않은 자리(펼쳐지지 않은 `<sc-if>`, 고르지 않은 `srcset` 후보)의 주소와, 주소 뒤에 붙은 `#…` 는 보지 않는다. 손으로 적은 표에서 한 주소가 두 줄에 있으면, 파일이 캐시에 있는 줄 가운데 뒤의 것으로 그린다.
- 구글 폰트를 받지 못하는 환경이면 대체 서체로 그려 글자 폭이 달라진다.
- 잘림은 루트와, 자리를 잡아 주는 상자 가운데 넘침을 숨기는 것만 본다. `transform`, `filter`, `contain`, `container-type` 처럼 위치 지정 없이 그런 상자가 되는 조상은 따르지만, `clip-path` 나 `mask` 로 가린 것은 보지 않는다.

## 검수

만든 보드를 네 축으로 검수한다. 원자료 대조, 값 정본 대조, 정책 대조, 화면 품질이다. 첫 회차는 네 축을 모두 돌리고, 다음 회차부터는 앞 회차에 고친 것에 걸리는 축을 돌린다. 고친 것이 없어도 도는 경우는 아래 다음 회차의 목록에 적었다. 한 축만 봐서 놓치는 것이 없게 하려는 것이다. 회차마다 두 걸음이다.

```bash
cd "${repo_root}" && pnpm board-prep:review-prep --cache "${repo_root}/.claude/cache/design-md/{slug}"
```

장 목록(`boards.json`), 보드 명세(`brief.md`), 값 정본, 장 목록의 아트보드 전부를 읽어 `board-review/` 에 두 파일을 쓴다.

- `review-args.json`: 일감 목록. 원자료 대조는 값 정본의 층(`layer`)마다 한 갈래(`source_parts`, 층의 key 와 공개 주소). 값 정본 대조와 화면 품질은 장 번호 순으로 두 장씩 한 갈래(`value_groups`, `visual_groups`). 정책 대조가 특히 볼 장(결정, 로고), 집계를 싣는 장(대표, 결정), 화면 재현 장과 그 화면의 캡처 경로(`screen_captures`), 동작하는 장(컴포넌트와 `is_interactive`)의 이름. `policy` 는 정책 대조를 돌릴지다. `recheck` 는 앞 회차에서 남은 지적 가운데 이번에 고쳐졌는지 볼 것의 id 다. 장의 지적은 그 장을 보는 값 정본 대조(화면 품질의 것이면 화면 품질)가, 층이나 key 의 지적은 그 층의 원자료 대조가, 정책 대조의 지적은 정책 대조가 보고, 정책 대조가 돌지 않으면 그 장의 값 정본 대조가 본다. 장에 속하지 않고 볼 갈래도 없는 막는 지적(캔버스, 이번에 보지 않는 층)은 `rest` 에 두고 따로 한 명이 본다. 그 밖에 볼 갈래가 없는 지적은 목록에 없고 그대로 남는다. `agents` 는 한 회차가 돌리는 검수 에이전트 수다(합치기는 빼고).
- `board-values.json`: 장마다 그 장이 이름을 적은 값 정본 key(`keys`, 화면 글과 로직(`renderVals`) 스크립트의 글에서 찾는다)와, 장에 있는데 값 정본의 `value`, `props` 에도 보드 장식 색 목록에도 없는 색(`not_in_ledger`). 색은 hex 만 읽고, 카드(`article`, `li`, `tr`, `figure`, `data-card` 를 단 요소)마다 한 번 적는다. `where` 는 카드의 제목이고, 카드에 `(가정)` 표지가 있으면 `marked` 가 true 다. `<helmet>`, `<style>` 과 주석의 색은 세지 않고, 로직(`renderVals`)이 계산한 색은 `where` 를 `renderVals` 로 적는다. 장식 색 목록은 보드 명세의 "(3)" 을 단 제목부터 "(4)" 를 단 제목 앞까지의 hex 다.

첫 회차의 목록에는 전부가 든다. 다음 회차부터는 앞 회차에 고친 장(`revise-{n-1}-boards.json`)만 값 정본 대조와 화면 품질에 들고, 원자료 대조는 바뀐 key 와 그 장들이 싣는 key 만 다시 본다. 정책 대조는 결정이 바뀌었거나, 앞 회차까지 찾은 빠진 결정이나 정책 대조의 막는 지적이 남았거나, 직전 검수에서 정책 대조가 실패했을 때만 돈다. 직전 검수에서 실패한 갈래가 맡았던 장과 층도 고친 것이 없어도 다시 본다. 그 밖의 고치지 않은 장은 이미 본 그대로라 다시 볼 것이 없다. 사용자의 "고치고 다시" 다음 회차도 같다. 회차는 명령이 남은 파일로 알아내므로 인자로 주지 않는다.

종료 코드의 뜻:

- **0** — 두 파일을 썼다.
- **2** — 잘못 불렀거나, 입력이 없다(파일, 보드 명세의 (3)절, 장 목록의 아트보드).
- **1** — 스크립트가 실패했다.

다음에 워크플로 `board-prep-review` 를 돈다. 인자는 `dir`, `repo`, `round`(회차), `extra`(이번 회차에만 덧붙이는 지시, 없으면 빈 글)와 `review-args.json` 의 목록과 `policy`, `recheck` 다. 돌릴 축과 그 안의 갈래가 모두 동시에 돈다.

| 축 | 에이전트 | 등급 | 하는 일 |
| --- | --- | --- | --- |
| 원자료 대조 | 층마다 하나 | 읽기 | 보드 값을 근거 목록, 화면 수집 기록, 살아 있는 출처에 다시 대조 |
| 값 정본 대조 | 두 장마다 하나 | 읽기 | `board-values.json` 을 보고 이름과 값의 짝, 표지를 본다. 값 정본에 없는 값을 다시 찾지 않는다 |
| 정책 대조 | 하나(`policy` 가 거짓이면 없음) | 깊은 판단 | 카탈로그 정책 원문(`.claude/rules/catalog.md` 등)을 읽고 결정 후보의 선택지마다 "허용", "정책 위반", "정책이 말하지 않음" 을 인용과 함께 판정. 사용자에게 묻기 전에 정책에 어긋나는 선택지를 가린다 |
| 화면 품질 | 두 장마다 하나 | 읽기 | 렌더 그림과 보고를 눈으로 본다. 화면 재현 장은 실제 캡처와 나란히 본다 |
| 남은 지적 확인(축이 아님) | 하나(`recheck` 의 `rest` 가 비면 없음) | 읽기 | 볼 갈래가 없는 막는 지적이 고쳐졌는지만 본다 |

다 끝나면 합치기 에이전트 하나(낮은 읽기 등급)가 같은 원인의 지적을 묶어 `board-review/board-review-{n}.json` 을 쓴다. 지적마다 `severity` 가 있고 `block` 은 남아 있으면 승인하지 못하는 지적이다. 꼴은 기준 입력 `board-prep/fixtures/kbstar/review/board-review-1.json` 과 같고, 검수가 만든 파일에는 갈래마다의 결과를 묶기 전 그대로 둔 `parts` 가 더 있다. 합치기 에이전트는 수를 세지 않고 통과를 판정하지 않는다. 합계와 축별 통과는 다음 단계인 `revise check` 가 센다(아래 「검수와 수정」). 검수자는 아무 파일도 고치지 않는다.

```js
Workflow({ name: "board-prep-review", args: { dir: "<repo_root>/.claude/cache/design-md/{slug}", repo: "<repo_root>", round: 1, extra: "", source_parts: [], value_groups: [], visual_groups: [], policy_boards: [], summary_boards: [], screen_boards: [], screen_captures: {}, interactive_boards: [], policy: true, recheck: { source: {}, value: {}, policy: [], visual: {}, rest: [] } } })
```

목록과 `policy`, `recheck` 자리에는 `review-args.json` 의 같은 이름의 값을 그대로 넣는다(`agents` 는 넘기지 않는다).

## 검수와 수정

검수와 수정을 막는 지적이 없어질 때까지 돈다. 손으로 회차를 돌리지 않게 하려는 것이다. 돌 때마다 먼저 다음 할 일을 묻는다.

```bash
cd "${repo_root}" && pnpm board-prep:revise next --cache "${repo_root}/.claude/cache/design-md/{slug}"
```

`NEXT <할 일> <회차>` 한 줄을 찍는다. 할 일마다 아래를 하고 다시 `next` 를 부른다. 단계마다 `board-review/` 에 파일이 남아, 끊긴 실행을 다시 부르면 끝난 회차와 단계를 건너뛴다.

- **review** — 위 「검수」의 두 걸음(`review-prep` 과 워크플로 `board-prep-review`)을 그 회차로 돈다.
- **check** — `pnpm board-prep:revise check --cache … --round <n>`. 지적을 원문과 맞댄다(아래). 검수 에이전트가 잘못 읽은 지적으로 맞는 값을 고치지 않으려는 것이다. 걸러 낸 지적은 `DROPPED` 줄로 이유와 함께 찍힌다. 앞 회차에서 남은 지적은, `recheck` 로 그 지적을 맡은 검수자가 고쳐진 것을 보고 `settled` 에 넣은 것만 닫는다. 나머지는 `carried` 로 이어 적고 `KEPT` 줄의 `CARRIED` 로 센다. 지적은 id 로 닫으므로, 새 지적의 id 가 다른 지적과 겹치면 `#2` 처럼 번호를 붙여 `kept` 에 적는다. 사용자의 회차에 사용자가 한 말은 이어 가지 않는다. 그 회차의 수정으로 반영한 것으로 치고, 결과는 승인 화면에서 사용자가 본다. 빠진 결정은 정책 대조가 다시 답할 때까지 남긴다. 같은 때에 검수가 낸 지적(걸러 내기 전)을 세어 회차 파일에 `totals` 와 `axes` 를 적고 `TOTALS`, `AXIS` 줄로 찍는다. 합계는 묶은 뒤의 지적을, 축별 수는 묶기 전 `parts` 를 세므로, 두 축이 함께 짚은 지적은 합계에 한 번, 축마다 한 번 든다. 통과 기준은 `.claude/skills/design-md/scripts/board-prep/review.ts` 의 `countRound` 에 있고, 재지 않은 것은 통과가 아니다. `parts` 는 합치기 에이전트가 옮겨 적은 사본이라, 갈래 안의 지적 하나를 빠뜨리거나 심각도, `checked`, `confirmed` 를 잘못 옮긴 것, `policy_decisions` 의 판정을 뒤집어 옮긴 것, 빠진 결정(`missing_decisions`)을 옮기지 않은 것은 알아내지 못한다. `axes` 는 이번 검수가 낸 지적만 센다. 이어진 지적은 들지 않는다. 고리와 승인은 이 통과가 아니라 남은 막는 지적의 수로 정한다. 사용자의 회차에는 축이 없어 합계만 적는다. 검수 회차인데 `parts` 가 없으면 `NO_PARTS` 를 찍고 축별 수는 세지 않는다.
- **fix-values** — `revise-{n}-values-args.json` 의 `fix_ledger` 나 `fix_decisions` 가 참이면 그 파일을 그대로 인자로 수정 워크플로를 부른다. 참인 쪽의 수정이 돌고, 둘 다 참이면 함께 돈다(판단 등급). 둘 다 거짓이면 부르지 않는다. 그다음 `pnpm board-prep:revise values --cache … --round <n>` 으로 값 수정을 닫는다. 끊긴 실행을 다시 불러도 값 수정을 되풀이하지 않게 하는 표지다.
- **pick-boards** — `pnpm board-prep:revise boards --cache … --round <n>` 이 고치기 전 사본과 지금 파일을 맞대 바뀐 값과 결정을 가리고 고칠 장을 고른다. 사본은 `check` 가 처음 돌 때 한 번만 뜬다. 같은 회차에 `check` 를 다시 부르면 `CHECK_SKIPPED` 를 찍고 아무것도 하지 않는다.
- **fix-boards** — `revise-{n}-boards-args.json` 을 그대로 인자로 수정 워크플로를 부른다. 고를 장마다 한 명이 함께 돈다. 등급은 장 목록의 등급 열대로라 그릴 때와 같은 모델이다. 끝나면 `pnpm board-prep:place-canvas` 를 다시 돌려 높이가 바뀐 장의 자리를 맞추고, `pnpm board-prep:revise done --cache … --round <n>` 으로 회차를 닫는다.
- **clean** — 이어진 것까지 남은 막는 지적이 없다. `warn` 과 `note` 는 남을 수 있고 승인 화면이 보인다. 고리를 끝내고 게시로 간다.
- **ask** — 검수를 3회(`MAX_ROUNDS`) 돌고도 막는 지적이 남았거나, 막는 지적이 앞 검수보다 줄지 않았다(사용자의 회차가 있었으면 둘 다 그 뒤의 검수부터 본다). 줄지 않는 고리는 한 번 더 돌아도 같은 값을 쓰기 때문이다. 고리를 멈추고 게시로 간다. 남은 막는 지적은 `BLOCKING` 줄로, 직전 한 바퀴가 돌린 에이전트 수는 `AGENTS` 줄로 찍히고, 승인 화면이 맨 위에 다시 보이며 "한 바퀴 더 / 이대로 승인 / 취소"를 함께 묻는다(아래 「보드 승인」). "한 바퀴 더"면 `pnpm board-prep:revise more --cache … --round <n>` 을 부르고 고리로 돌아온다.

```js
Workflow({ name: "board-prep-revise", args: { dir: "<repo_root>/.claude/cache/design-md/{slug}", repo: "<repo_root>", round: 1, today: "<YYYY-MM-DD>", fix_ledger: true, fix_decisions: false, judge_boards: [], read_boards: [] } })
```

인자는 손으로 짓지 않는다. `revise` 명령이 쓴 인자 파일을 읽어 그대로 넘긴다. 워크플로는 파일을 읽지 못하고, 고칠 장은 값 정본과 결정을 고친 뒤에야 정해지므로 한 회차에 두 번까지 부른다. 지적의 글은 인자에 싣지 않고, 고치는 에이전트가 `revise-{n}.json` 에서 id 로 찾아 읽는다.

**원문과 맞대기.** 스크립트가 지적마다 아래를 보고, 하나라도 어긋나면 그 지적을 걸러 낸다. 사용자의 "고치고 다시"로 생긴 회차는 맞대지 않는다.

- `where`(보드 글의 한 구절)가 그 장에 없다. ` / ` 로 나뉜 구절 가운데 하나라도 글자 그대로 있거나, 자리를 글로 설명한 구절이면 그 구절이 든 색과 치수가 모두 그 장에 있으면 있는 것으로 본다. 장 이름이 아니라 층이나 key 에 매긴 지적은 모든 장과 값 정본에서 찾는다.
- `where` 나 `evidence` 가 값 정본에 없는 key 를 든다. 값 정본 key 의 머리로 시작하는 이름만 보고, 아는 이름에 먼저 맞춘다. 문장과 가려낼 수 없는 이름은 없는 key 여도 걸러 낼 이유로 삼지 않는다.
- `evidence` 가 값 정본 항목을 `칸='글'` 꼴로 인용했는데 그 칸에 그 글이 없다.
- `evidence` 가 든 파일 이름이 캐시에 없다. 캐시에 있는 이름에 먼저 맞추고, 가려낼 수 없으면 있는 이름으로 본다.

이름을 어디서 끊고 무엇을 남기는지는 `.claude/skills/design-md/scripts/board-prep/revise.ts` 가 정하고(`keyReader`, `missingFiles`, `propTexts`), 경우마다의 판정은 같은 폴더의 `revise.test.ts` 표에 있다.

걸러 낸 지적도 `revise-{n}.json` 의 `dropped` 에 남는다. 진짜 결함이었어도, 다음 회차의 검수가 보지 않는 장의 것이면 다시 잡히지 않을 수 있다.

**고칠 것 고르기.** 값 정본은 고칠 지적(이번 검수에서 남은 지적과, 이어진 막는 지적) 가운데 `fix_owner` 가 `tokens` 나 `research` 인 것이 있을 때, 결정 후보는 고칠 지적에 정책 대조(축 3)의 것이 있거나 빠진 결정이 남았을 때만 고친다. 사용자의 회차에는 둘 다 고치지 않고 아트보드만 고친다. 빠진 결정은 다음 검수로 남는다. 아트보드는 첫 회차에는 남은 지적이 있는 장, 다음 회차부터는 막는 지적이 있는 장을 고른다. 여기에 값 정본 수정으로 바뀐 key 를 싣는 장(`board-values.json` 의 `keys`), 결정이 바뀌었으면 결정을 싣는 장(결정, 대표)을 더한다. 사용자의 "고치고 다시" 회차는 사용자가 짚은 장을 고른다. 다음 회차부터 고르지 않은 장의 `warn` 과 `note` 는 승인 화면에 보인다. 그 밖의 장은 고치지 않는다. 바뀐 값을 싣는 장을 빼면, 다음 검수가 그 장을 보지 않아 옛 값이 그대로 남을 수 있다.

값 정본 수정은 층 파일(`ledger/layer-*.json`)을 고치고 `pnpm board-prep:ledger check --again` 으로 다시 합치고 대조한다. 고친 값은 그 항목의 근거 글에 있어야 한다. 원자료에서 다시 본 값이 근거 목록에 없으면 고치지 않고 그 지적을 남긴다. 결정 수정은 결정 후보를 고치고 `pnpm board-prep:board-list` 로 다시 검사한다.

`revise` 의 종료 코드: **0** 썼다(또는 `next` 가 다음 할 일을 찍었다), **2** 잘못 불렀거나 앞 단계의 파일이 없다(메시지가 어느 단계를 먼저 하라고 말한다), **1** 스크립트가 실패했다.

## 아트보드 형식

`.dc.html` 한 장의 형식이다. Design 캔버스의 타입 지침에서 옮긴 규칙이고, 어기면 조용히 깨진다(오류가 나지 않고 안 보인다). 아트보드를 쓰거나 고치는 에이전트가 가장 먼저 읽는다. 자리 계산과 렌더 명령도 3번 규칙(크기)에 기댄다.

### 뼈대 (그대로 지킬 것)

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <title>아트보드마다 다른 짧은 제목</title>
    <script src="./support.js"></script>
  </head>
  <body>
    <x-dc>
      <helmet>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&amp;display=swap"
          rel="stylesheet"
        />
        <style>
          body {
            margin: 0;
          }
          a {
            color: #1b6da6;
          }
          a:hover {
            color: #06809b;
          }
        </style>
      </helmet>
      <div
        style="width: 1440px; height: 1800px; box-sizing: border-box; padding: 64px 72px; background: #FFFFFF; color: #222222; font-family: 'Noto Sans KR', sans-serif; display: flex; flex-direction: column; gap: 40px"
      >
        …내용…
      </div>
    </x-dc>
    <script
      type="text/x-dc"
      data-dc-script
      data-props='{"$preview":{"width":1440,"height":1800}}'
    >
      class Component extends DCLogic {
      renderVals() {
      return {};
      }
      }
    </script>
  </body>
</html>
```

### 반드시 지킬 규칙

1. `<script src="./support.js"></script>` 줄은 글자 그대로 둔다.
2. 닫는 태그를 빠뜨리지 않고(빈 요소 제외) 모든 속성에 따옴표를 쓴다.
3. 루트 `div` 는 고정 크기다: `width` 와 `height` 를 px 로 주고, 그 값이 `data-props` 의 `$preview` 와 같아야 한다. 작성 뒤 반환값으로 그 w, h 를 알려 준다(캔버스 자리 계산이 그 값을 쓴다). **내용이 잘리느니 높이를 넉넉히 잡는다.** 높이는 8000 을 넘을 수 없다.
4. 꾸밈은 요소의 인라인 `style="…"` 로 쓴다. `<helmet><style>` 에는 `body{margin:0}`, 링크 색, 그리고 호버와 포커스처럼 인라인으로 못 쓰는 상태 규칙(`.btn:hover{…}`, `.field:focus-within{…}`)만 둔다. 상태 규칙용 class 는 써도 된다.
5. 형제 요소 배치는 flex 나 grid 와 `gap` 으로 한다. grid 는 `grid-template-columns: repeat(N, minmax(0, 1fr))` 꼴.
6. 화면은 전부 `<x-dc>` 안의 마크업으로 쓴다. 스크립트로 DOM 을 만들지 않는다(`innerHTML`, `appendChild` 금지).
7. `{{이름}}` 은 `renderVals()` 가 돌려준 값의 점 경로 조회만 된다. 식(`{{a+b}}`, `{{!x}}`)은 안 된다. 계산은 `renderVals()` 에서 하고 이름으로 내보낸다.
8. 스크립트 블록은 항상 넣는다. 평범한 JS 로 `class Component extends DCLogic`. import 없음, TypeScript 없음.
9. 네트워크는 구글 폰트 css2 `<link>` 와 올린 자산 주소(`/_blob/<id>`)뿐이다. **그림 파일 이름이나 `data:` URI 를 html 에 쓰지 않는다.** 그림은 자산 표(`assets.md`)에 있는 주소를 **복사해** 글자 그대로 `<img src>` 에 쓴다. 32자리 주소를 손으로 옮겨 적지 않는다. 표에 없는 그림은 쓸 수 없다(필요하면 반환값 `image_requests` 에 적는다).
10. `<iframe>`, `<object>`, `<embed>`, 전역 키 입력 처리기, 이모지 아이콘 금지. 아이콘은 인라인 선 SVG(`aria-hidden="true"`).
11. 접근성: 누를 수 있는 것은 진짜 `<button>`, `<a href>`, `<input>` 과 `<label>`. div 에 onClick 을 달지 않는다. 글자 대비 4.5:1 이상(보드 자체의 설명 글자 기준. 브랜드 값을 그대로 재현한 견본 안의 글자는 원래 값을 따른다).
12. 서체: 구글 폰트만 불러올 수 있다. 브랜드의 전용 서체는 불러올 수 없으므로 보드 명세가 정한 대체 서체를 쓰고, 서체 견본 자리에는 "대체 서체로 렌더" 표지를 단다.

### 동작(인터랙션)이 필요할 때

- 상태: `this.state = {…}` 와 `this.setState`. 이벤트는 `onClick="{{ pick }}"` 처럼 속성 값 전체를 구멍으로.
- 반복: `<sc-for list="{{ items }}" as="item" hint-placeholder-count="3">…{{ item.label }}…</sc-for>`. 항목별 처리기는 `renderVals()` 에서 `items: xs.map((x) => ({ ...x, pick: () => this.setState({ picked: x.id }) }))` 로 붙이고 `onClick="{{ item.pick }}"`.
- 분기: `<sc-if value="{{ cond }}" hint-placeholder-val="{{ true }}">…</sc-if>`. 부정이 필요하면 `renderVals()` 에서 반대 플래그를 따로 내보낸다.
- 상태에 따라 달라지는 스타일 값은 `renderVals()` 에서 계산해 `style="background: {{ item.bg }}"` 처럼 건다. 고정 값은 구멍 없이 그대로 적는다.
- `data-props` 는 작은따옴표로 감싼 JSON 이다. 값 안의 `&` 는 `&amp;`, 작은따옴표는 `&#39;`.
- 동작하는 컨트롤이 있는 아트보드는 반환값에 `is_interactive: true`.

### 보드에 쓰는 글

- 디자인 값을 설명하는 표지 어휘는 보드 명세의 것만 쓴다(발행, 관측(미발행), 스크린샷 판독, (보드 명명), (가정), 미확인).
- 지어낸 수치, 채우기용 문구, lorem ipsum 을 쓰지 않는다. 화면 재현 안의 계좌번호, 금액, 이름은 한눈에 가짜임이 드러나는 더미로 쓰고 목업 밖 이름표에 "더미 데이터" 라고 적는다.
- 가운뎃점 문자를 쓰지 않는다. 나열은 쉼표로.

### 맞는 기준 입력

`board-prep/fixtures/sample-board/Sample.dc.html` 이 이 형식으로 손수 그린 작은 견본이다.

## 캔버스 색인 형식

Design 캔버스의 색인 파일이다. `project/canvas.json` 한 개가 아트보드의 자리와 캔버스 위 메모를 정한다. `pnpm board-prep:place-canvas` 가 쓰고 검사한다.

### 뼈대

```json
{
  "v": 3,
  "createdOnFiles": { "v": 1, "at": "2026-01-01T00:00:00Z" },
  "title": "<브랜드 이름> 디자인 보드",
  "launch": { "view": "canvas" },
  "pages": [],
  "boards": {
    "Main.dc.html": { "x": 0, "y": 0, "w": 1440, "h": 1240, "title": "1. 개요" }
  },
  "order": ["Main.dc.html"],
  "notes": {},
  "designSystems": []
}
```

### 형식 규칙

1. `boards` 의 키는 `project/` 아래 파일 경로(예: `Main.dc.html`). 아트보드 파일마다 한 항목. `w`, `h` 는 그 파일의 `$preview` 의 width, height 와 같아야 한다(40~8000).
2. 첫 아트보드 이름은 `Main.dc.html`. `order` 는 같은 경로들의 배열(뒤에서 앞 순서. 겹치지 않게 놓으므로 읽는 순서대로 적으면 된다).
3. 프레임끼리 겹치지 않는다. 같은 줄의 프레임 사이 가로 80px, 줄과 줄 사이 세로 120px 이상. 줄의 높이는 그 줄에서 가장 큰 `h`.
4. 선택 키: `title`(프레임 이름 띠에 보이는 제목), `is_interactive: true`(동작하는 컨트롤이 있는 아트보드), `expand: "fill"`(반응형 페이지일 때만. 보드의 아트보드는 고정 크기라 쓰지 않는다).
5. `notes`: `{"<id>": {"x","y","text", …}}`. id 는 영문자, 숫자, 밑줄, 붙임표로 1~40자.
   - `kind: "title1"` 은 **여러 아트보드를 묶는 줄 제목**이다(72px 굵은 한 줄). 아트보드 하나에만 붙이지 않는다. `maxW` 를 그 줄의 전체 폭으로 준다. 그 줄 아트보드의 `y` 보다 **223px 이상 위**에 두고, 위 줄 아트보드나 다른 메모와 겹치지 않게 한다. 그러므로 제목이 붙는 줄은 위 줄과의 간격을 120 이 아니라 380px 이상으로 잡는다.
   - `kind` 없는 메모는 스티키 노트다. `w` 를 반드시 준다. 높이는 `w` 의 4/3 까지 자란다(그 자리를 비워 둔다). `fill` 은 gray, red, orange, green, teal, blue, purple, pink 중 하나.
   - 메모 글에 가운뎃점 문자를 쓰지 않는다. 나열은 쉼표로.
6. 색인 전체는 1MB 미만. JSON 은 주석 없이, 끝 쉼표 없이.

### 자리 규칙

`pnpm board-prep:place-canvas` 가 이 규칙으로 자리를 계산한다. 에이전트가 손으로 놓지 않는다. 입력은 줄의 목록이다. 줄마다 장 이름들과, 있으면 줄 제목. 파일이 없는 장은 건너뛰고 나머지를 같은 규칙으로 놓는다.

- 첫 줄은 `Main` 한 장이고 `(0, 0)` 에서 시작한다.
- 같은 줄의 프레임 사이 가로 80px. 줄의 높이는 그 줄에서 가장 큰 `h`.
- 줄 제목이 붙는 줄은 위 줄 끝에서 420px 아래에서 시작하고, 제목 메모는 그 줄 `y` 보다 260px 위에 둔다.
- 제목이 없는 줄은 위 줄 끝에서 160px 아래에서 시작한다.
- 줄에 장이 하나뿐이면 제목 메모를 달지 않는다.
- `w`, `h` 는 각 파일의 `$preview` 에서 읽는다. 추측하지 않는다.
- 프레임 `title` 은 "N. 제목" 꼴. `order` 는 장 번호 순.
- `Main` 오른쪽(`x` 는 `Main` 의 `w` 에 80 을 더한 값, `y` 는 0)에 스티키 메모 하나(`w` 440, `fill` gray)를 둔다. 보드가 무엇인지, 값 옆 표지의 뜻, 결정할 것을 모은 장이 어디인지를 여섯 줄 안팎으로 적는다.
- 색인 파일이 이미 있으면 메모 글과 프레임 `title`, `is_interactive` 는 살리고 자리와 크기만 다시 계산한다.

### 맞는 기준 입력

`board-prep/fixtures/kbstar/board/canvas.json` 은 실제 보드의 색인을 줄이지 않고 옮긴 것이다. 아트보드와 줄 제목, 스티키 메모가 위 자리 규칙대로 놓여 있고, 자리 계산 스크립트의 단위 테스트가 이 색인을 그대로 다시 만드는지 본다.
