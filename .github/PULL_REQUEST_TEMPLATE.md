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
- [ ] 머지 직전 `pnpm gates:premerge` 통과 (최신 `origin/main` 을 합쳐 본 상태에서 `pnpm gates` 를 돌리고 되돌린다. 다른 브랜치 위에 쌓은 PR 은 `pnpm gates:premerge --base origin/<그 브랜치>`). PR 단위 CI 는 각 브랜치를 자기 base 에서 돌리므로 둘 다 green 인데 합치면 깨지는 경우를 못 잡는다. PR 에 최신 커밋의 로컬 리뷰 기록이 없으면 멈추며(CODING_STANDARDS.md 「수정 커밋」), 머지하는 쪽이 돌린다
- [ ] (에이전트 작업) 저장소 규칙 준수와 이슈 요구 충족을 따로 보는 로컬 2축 리뷰(방법은 CODING_STANDARDS.md 머리말) 결과가 **마지막 커밋까지** 확실한 위반 없음(판단 지적을 다루는 법과 끝나는 조건은 CODING_STANDARDS.md 「수정 커밋」). 리뷰 뒤에 더한 커밋은 이유가 무엇이든(지적 반영, CI 와 봇 알림 대응, 충돌 해소 머지, 정리 등) 다시 리뷰한다 ([CODING_STANDARDS.md](https://github.com/CaesiumY/ko-design-md/blob/main/CODING_STANDARDS.md))
- [ ] DCO 서명 (`git commit -s`)
- [ ] [CONTRIBUTING.md](https://github.com/CaesiumY/ko-design-md/blob/main/CONTRIBUTING.md) 가이드라인 준수

## 관련 이슈

<!-- Closes #123 -->
