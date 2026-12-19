---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.mjs"
---

# 코드 주석

주석은 **코드만 보고 알 수 없는, 지금도 맞는 이유와 제약**만 싣는다. 예전 사정은 git 이력과 PR 에 맡긴다.
왜 이렇게 정했는지는 `docs/adr/0019-code-comments-carry-current-reasons.md`.

## 남기는 주석

- 코드만으로 알 수 없는 이유와 제약. 왜 이렇게 짰는지, 무엇을 바꾸면 무엇이 깨지는지.
- 규칙 문서나 ADR 이 정본으로 가리키는 정의. 그 자리에 두고 짧게 다듬기만 한다. 옮기거나 지우면 규칙이
  가리키는 곳이 사라진다. 고치기 전에 그 주석의 함수나 상수 이름으로 `.claude/rules/` 와 `docs/adr/` 를 찾는다.
- 린트와 타입 지시문(`eslint-disable`, `@ts-expect-error` 등)과 그 이유.
- 밖으로 내보내는 함수와 타입의 한두 줄 요약.

## 지우는 주석

- 코드가 하는 일을 되풀이하는 설명.
- 과거 이야기. 이슈와 PR 번호(`#123`), "used to", "no longer", "previously", "이전에는" 처럼 예전 사정을 적은
  줄이다. 지금도 코드를 바꿀 때 알아야 하는 사정이면 그 이유만 현재형 한 줄로 남긴다.
- 다른 파일이나 문서에 이미 있는 사실의 사본. 필요하면 그곳을 가리키는 한 줄만 둔다.

## 테스트 파일

같은 규칙을 따른다. 테스트가 무엇을 고정하는지는 `it` 문구로 옮기고, 남은 이유만 주석으로 둔다.

## 형식과 범위

- 주석 언어는 바꾸지 않는다.
- 코드 파일의 주석만 다룬다. `services/*.md` 의 토큰 노트와 YAML 주석, 마크다운 문서, 생성 파일
  (`src/routeTree.gen.ts`)은 대상이 아니다.

## 검사가 막는 것

`pnpm test` 의 `src/lib/comment-lint.test.ts` 가 추적 중인 코드 파일의 주석을 모두 읽어 아래 넷을 파일과 줄과
이유로 찍고 실패한다. 검사는 정해 둔 꼴만 막는다. 그 밖의 이슈 번호(`GH-432`, 백틱 안의 번호)와 지난 일 이야기는
위 「지우는 주석」대로 리뷰가 계속 본다.

- 이슈와 PR 번호(`#123`, `PR #545`, `issue 222`, 이슈와 PR 주소). 색 값, 백틱 안의 코드, 문자 참조(`&#106;`)는
  번호가 아니다. 색 값은 6자리나 8자리 hex(`#808080`, `#00000008`), 글자가 섞인 hex(`#FFFFFF`), 검정 `#000`, 소문자 CSS
  선언 뒤의 짧은 hex(`color: #222`, `border: 1px solid #333`)다. 숫자만 있는 다른 짧은 hex 를 글에 쓰려면 백틱으로
  감싼다.
- 과거 말투. 위 「지우는 주석」의 말은 예시이고, 검사가 막는 목록은 `src/lib/comment-lint.ts` 의 `PAST_TENSE` 한 곳에
  있다. 현재형과 현재완료 수동태(`is used to`, `It's used to`, `is often used to`, `has been used to`)는 통과하고
  `was used to` 는 막는다. be 동사와 `used to` 사이에 두 낱말까지 받되 `was`, `were`, 주어 대명사는 받지 않으므로
  `is what we used to` 는 막고 `is what used to` 는 지나간다. `'s`, `'re` 는 바로 뒤의 `used to` 만 받는다. `'s` 는
  소유격(`the app's old loader used to`)일 수 있어서다. 주석은 줄마다 따로 읽으므로 두 줄에 걸친 말도
  지나간다. 지나가는 이 둘은 리뷰가 본다. 「더 이상」, `anymore` 처럼 지금의 한계에도 쓰는 말도 목록에 없으니 리뷰가
  본다. 거꾸로 지금 일을 말하는데 걸리는 꼴(be 없는 `used to`, 대명사가 낀 의문문 `is it used to`, `are you used to`,
  "앞서"라는 뜻의 `previously`, 「렌더 이전에는」)은 그 주석에 적어 두었고, 고쳐 쓰면 통과한다.
- 파일과 줄 번호를 함께 적은 참조. 확장자가 소문자 `md`, `mdx`, `js`, `jsx`, `ts`, `tsx`(앞에 `c`, `m` 이 붙은 꼴 포함),
  `json`, `html`, `css`, `yml`, `yaml` 인 경로 뒤에 `:12`, `:12:3`, `:L12`, `:L12:3`, `#L12` 가 붙은 꼴이다
  (`services/krds.md:486`, `services/krds.md#L486`). 백틱 안도 막고, 줄 범위 링크(`#L10-L20`)도 앞쪽에서 막힌다. 그 파일을
  고칠 때마다 줄이 밀리는데 아무 테스트도 실패하지 않아 조용히 틀린 곳을 가리키게 된다. 절 제목, 컴포넌트 이름, 함수나
  상수 이름처럼 찾을 수 있는 말로 가리킨다. 목록 밖의 확장자, 대문자 확장자(`file.MD:3`), 열 앵커(`#L12C3`), 경로 없이
  줄 번호만 적은 말(「위 120행」)은 지나가니 리뷰가 본다.
- 주석이 든 줄 가운데 100자를 넘는 줄. 코드까지 줄 전체를 글자 수로 센다. 린트와 타입 지시문 줄도 같다. 이유가
  길면 지시문 위 줄에 따로 쓴다.

코드 되풀이, 사본, 정본 주석, 테스트가 고정하지 않는 개수는 검사가 판단하지 못하니 리뷰가 본다.

파일과 이름의 짝도 `pnpm test` 의 `src/lib/symbol-refs.test.ts` 가 본다. 주석만이 아니라 추적 중인 md
파일(`services/` 는 빼고)과 코드 파일 전체(문자열 메시지 포함, 검사기 자기 파일 둘은 빼고)를 읽는다. 코드
폴더(`src/`, `scripts/`, `e2e/`)나 루트의 `*.config` 에 있는 `ts`, `tsx`, `mts`, `mjs`, `js` 파일을 가리키는 아래 세
꼴을 읽고, 그 파일이 없거나 그 이름의 선언이 없으면 파일과 줄과 이유를 찍고 실패한다. 두 줄에 걸쳐 써도, 메시지
문자열 안의 이스케이프한 백틱이어도, 이름 뒤에 호출 괄호(`` `defined(value, what)` ``)가 붙어도 읽는다. 둘째와
셋째 꼴은 경로에 백틱이 없어도 읽는다.

- `` `src/lib/symbol-refs.ts` 의 `findSymbolRefs` ``
- `` `findSymbolRefs` (`src/lib/symbol-refs.ts`) ``, 괄호 안에 다른 것이 이어지는
  `` `findSymbolRefs` (src/lib/symbol-refs.ts, docs/a.md) ``
- `` `findSymbolRefs` in `src/lib/symbol-refs.ts` ``, `` `findSymbolRefs()` from src/lib/symbol-refs.ts ``

선언은 `function`, `class`, `interface`, `type`, `enum`, `namespace`, `const`, `let`, `var`(구조 분해
포함)와 `export { 이름 }` 이다. 설정 파일은 객체 키(`ignores:`)도 선언으로 센다. 블록 주석, `//` 나 `*` 로 시작하는
줄, `import` 문, 다른 파일에서 받아 다시 내보내는 것(`export … from`, `import` 한 이름을 담은 `export { }`),
구조 분해의 계산된 키(`[key]:`)는 선언으로 세지 않는다.

아래는 지나가니 리뷰가 본다. 멤버 참조(`` `doc.tokens` ``), 경로 없이 이름만 쓴 말, 이름을 늘어놓은 목록,
「에 있다」고 말하지 않는 문장(`` `findSymbolRefs` 를 `src/lib/symbol-refs.ts` 로 옮긴다 ``), `docs/` 나 md 파일 경로,
확장자 뒤가 더 이어지는 경로(`src/lib/symbol-refs.ts.bak`). 코드 줄 끝에 붙은 주석과 문자열 안의 `type Foo` 같은
말은 선언으로 세므로 그런 거짓 통과도 리뷰가 본다.
