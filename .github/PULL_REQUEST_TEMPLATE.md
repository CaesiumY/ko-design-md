<!-- 에이전트가 쓰는 PR 본문은 이 양식의 절과 체크 항목을 옮겨 적지 않고 CLAUDE.md 「기여 관례」의 꼴을 따른다(카탈로그 PR 이면 「카탈로그 PR 체크」 절만 붙인다). 체크 항목 가운데 그 PR 에 해당하는 것의 결과는 Evidence 에 적는다 -->

## 변경 요약

<!-- 무엇이 왜 바뀌고 누구에게 무엇이 달라지는지 쉬운 말 1~3줄로 — 함수명·규칙 ID·단계 번호 없이, 저장소 용어는 괄호로 풀이. 상세는 그 아래에 -->

## 변경 종류

- [ ] 새 카탈로그 항목 (`services/*.md`)
- [ ] 기존 항목 수정
- [ ] 사이트 코드/UI
- [ ] 문서 (README / CONTRIBUTING / CHANGELOG 등)
- [ ] `/design-md` 스킬

## 카탈로그 PR 체크 (해당 시)

- [ ] `/design-md` 스킬로 생성
- [ ] frontmatter 필수 필드 검증 완료 (`name`, `slug`, `category`, `last_updated`, `created_at`, `lang`)
- [ ] `public/preview/{slug}/preview.html` 생성·확인 (라이트·다크 한 파일)
- [ ] `[src:N]` 인용이 `## References` 번호와 일치
- [ ] 브랜드 자산 라이선스/상표 우려 검토 ([NOTICE](https://github.com/CaesiumY/ko-design-md/blob/main/NOTICE) 정책)

## 일반 체크

- [ ] `pnpm gates && pnpm build` 통과 (`pnpm gates` 는 CI build 잡이 빌드 전에 돌리는 검사 전부를 같은 순서로 돌린다. 다른 브랜치 위에 쌓은 PR 은 `pnpm gates --base origin/<그 브랜치>`)
- [ ] 머지 직전 `pnpm gates:premerge` 통과 (최신 `origin/main` 을 합쳐 본 상태에서 `pnpm gates` 를 돌리고 되돌린다. 다른 브랜치 위에 쌓은 PR 은 `pnpm gates:premerge --base origin/<그 브랜치>`). PR 단위 CI 는 각 브랜치를 자기 base 에서 돌리므로 둘 다 green 인데 합치면 깨지는 경우를 못 잡는다
- [ ] (에이전트 작업) 저장소 규칙 준수와 이슈 요구 충족을 따로 보는 로컬 2축 리뷰(방법은 CODING_STANDARDS.md 머리말) 결과가 **마지막 커밋까지** 확실한 위반 없음(판단 지적을 다루는 법과 끝나는 조건은 CODING_STANDARDS.md 「수정 커밋」). 리뷰 뒤에 더한 커밋은 이유가 무엇이든(지적 반영, CI 와 봇 알림 대응, 충돌 해소 머지, 정리 등) 다시 리뷰한다 ([CODING_STANDARDS.md](https://github.com/CaesiumY/ko-design-md/blob/main/CODING_STANDARDS.md))
- [ ] (에이전트 작업) CI 결과를 예측으로 적지 않았다. PR 본문에 적는 이 PR 의 CI 결과는 끝난 run 의 것만 그 번호, 그 run 이 돈 커밋과 함께 적는다(워크플로와 액션의 정해진 동작은 적어도 된다. 잡이나 단계가 도는지 건너뛰는지, 할 일을 건너뛰고도 성공으로 끝나는지가 그렇다. 이 PR 에서 도는 검사가 통과할지 실패할지는 예측이다)
- [ ] (에이전트 작업) 고치지 않은 지적의 이유는 "이번에 본 범위가 아님", "지적이 사실과 다름(확인한 파일:줄)" 등으로 적고, 이 PR 의 글(본문, 커밋 메시지, 답글)에서 새 기준을 판정이나 거절의 잣대로 쓰지 않았다. 새 기준은 base 에 있는 어느 문서나 검사에도, 공개된 외부 명세(WCAG 등)에도, 본문 맨 위에 연결한 이슈(본문과, CODING_STANDARDS.md 「닫는 이슈」가 받는 댓글)에도 없는 규칙이다(거절 이유로 든 "같은 요소가 두 칸에 나오면 컴포넌트 칸에만 표지를 단다" 등). 이 PR 이 한 일과 diff 가 더하는 규칙은 설명해도 된다. 다만 새 기준을 지적을 고치지 않거나 일부를 남긴 까닭으로 들면, 한 일처럼 적었거나 diff 가 더하는 규칙이어도 잣대로 쓴 것이다
- [ ] DCO 서명 (`git commit -s`)
- [ ] [CONTRIBUTING.md](https://github.com/CaesiumY/ko-design-md/blob/main/CONTRIBUTING.md) 가이드라인 준수

## 관련 이슈

<!-- Closes #123 -->
