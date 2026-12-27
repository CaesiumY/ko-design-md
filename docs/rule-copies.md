# 사본 묶음

같은 규칙을 여러 문서에 적은 자리 가운데 검사가 지키는 것의 목록이다. 저장소의 사본이 모두 있는 것은 아니다. 한 줄이 묶음 하나다. 브랜치가 한 묶음의 일부만 바꾸면
`pnpm check:rule-copies` 가 막고, 바꾸지 않은 자리를 찍는다.

| 묶음 | 정본 | 사본 |
| --- | --- | --- |
| `focus-floor` | `docs/adr/0015-preview-shows-screen-then-same-zones.md` 「직접 조작」 | `.claude/rules/preview.md` 「직접 조작 범위」<br>`.claude/agents/preview-html-author.md` 「What a visitor can try」<br>`.claude/skills/design-md/references/rubric-preview.md` 「The responses the design.md defines」<br>`CONTRIBUTING.md` 「1-4. 산출물 검증」 |
| `recurring-faults` | `.claude/rules/preview.md` 「되풀이된 문제 다섯 가지」 | `.claude/agents/preview-html-author.md` 「Recurring faults」<br>`.claude/skills/design-md/references/rubric-preview.md` 「Recurring faults (advisory check」<br>`.claude/agents/preview-html-reviewer.md` 「Recurring faults (advisory, no points)」 |

## 막히면

찍힌 자리를 읽고, 바뀐 뜻이 그 자리에도 걸리면 함께 고친다. 모두 읽었고 고칠 것이 없으면 커밋 메시지에
`Copies-Checked: <묶음 이름>` 줄을 단다. 묶음 하나에 한 줄이고, 줄 앞을 띄우지 않는다. 이유는 이름 뒤에
한 칸 띄우고 적는다(이름 바로 뒤에 쉼표, 괄호, 콜론 같은 글자를 붙이면 읽지 않는다).
트레일러 하나가 브랜치 전체에서 그 묶음을 넘기므로, 단 뒤에 사본을 또 고쳤으면 나머지를 다시 읽는다. 그것은 검사가 잡지 못한다.
squash 메시지를 손으로 쓰면 이 줄도 옮겨 적는다(까닭은 `.claude/rules/audit-notes.md` 의 squash 머지 항).

## 묶음을 더하려면

- 표에 줄을 더한다. 자리는 `` `파일` 「절」 `` 로 적고, 사본이 여럿이면 `<br>` 로 잇는다. 절은 그 문서에서 표시보다 위에 있는
  제목이나 첫머리 글의 글자 그대로다. 검사는 그 글자가 표시 위 어딘가에 있는지만 본다.
- 문서마다 그 규칙을 적은 글을 `<!-- copy:<묶음 이름> -->` 와 `<!-- /copy:<묶음 이름> -->` 로 감싼다. 이름은 영문 소문자, 숫자,
  붙임표로 짓는다. 한 문서에 떨어져 적혀 있으면 자리마다 감싼다.
- 여는 표시를 줄이나 목록 항목의 맨 앞에 두지 않는다. 마크다운은 `<!--` 로 시작하는 줄을 HTML 로 읽어 그 줄의 꾸밈을 풀어 버린다.
- 표시는 `.md` 파일에서만 읽는다. 코드 블록이나 백틱 안의 표시도 읽으므로, 꼴을 설명할 때는 이름 자리에 이 문서처럼 `<…>` 를 쓴다.

검사는 함께 바뀌었는지만 본다. 줄을 바꾸는 자리와 이어진 공백의 칸 수는 견주지 않고, 사본끼리 뜻이 같은지는 리뷰가 본다.
base 와 지금 양쪽에 표시가 있는 사본만 견주므로, 표시를 처음 달거나 다른 파일로 옮기면서 글까지 고친 것도 리뷰가 본다.
거꾸로, 이미 표시가 있는 문서에서 감싼 자리를 더하거나 빼거나 나누기만 해도 그 사본은 바뀐 것으로 읽힌다. 글이 그대로면 위의
트레일러로 넘긴다.
