# 아트보드 파일 형식 (.dc.html): 작성자용

쓰는 티켓: #799, #800, #805

Design 캔버스의 타입 지침에서 옮긴 규칙이다. 어기면 조용히 깨진다(오류가 나지 않고 안 보인다).
아트보드를 쓰거나 고치는 에이전트가 가장 먼저 읽는다. 로컬에서 그려 재는 스크립트도 3번 규칙(크기)에 기댄다.

원본에서 걷어 낸 것: 다른 브랜드 보드를 가리키던 참고 예시의 경로, 12번 규칙에 박혀 있던 브랜드 글꼴 이름.

## 뼈대 (그대로 지킬 것)

```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>아트보드마다 다른 짧은 제목</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&amp;display=swap" rel="stylesheet">
<style>
body{margin:0}
a{color:#1B6DA6}a:hover{color:#06809B}
</style>
</helmet>
<div style="width: 1440px; height: 1800px; box-sizing: border-box; padding: 64px 72px; background: #FFFFFF; color: #222222; font-family: 'Noto Sans KR', sans-serif; display: flex; flex-direction: column; gap: 40px">
  …내용…
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":1800}}'>
class Component extends DCLogic {
renderVals() {
return {};
}
}
</script>
</body>
</html>
```

## 반드시 지킬 규칙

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

## 동작(인터랙션)이 필요할 때

- 상태: `this.state = {…}` 와 `this.setState`. 이벤트는 `onClick="{{ pick }}"` 처럼 속성 값 전체를 구멍으로.
- 반복: `<sc-for list="{{ items }}" as="item" hint-placeholder-count="3">…{{ item.label }}…</sc-for>`. 항목별 처리기는 `renderVals()` 에서 `items: xs.map((x) => ({ ...x, pick: () => this.setState({ picked: x.id }) }))` 로 붙이고 `onClick="{{ item.pick }}"`.
- 분기: `<sc-if value="{{ cond }}" hint-placeholder-val="{{ true }}">…</sc-if>`. 부정이 필요하면 `renderVals()` 에서 반대 플래그를 따로 내보낸다.
- 상태에 따라 달라지는 스타일 값은 `renderVals()` 에서 계산해 `style="background: {{ item.bg }}"` 처럼 건다. 고정 값은 구멍 없이 그대로 적는다.
- `data-props` 는 작은따옴표로 감싼 JSON 이다. 값 안의 `&` 는 `&amp;`, 작은따옴표는 `&#39;`.
- 동작하는 컨트롤이 있는 아트보드는 반환값에 `is_interactive: true`.

## 보드에 쓰는 글

- 디자인 값을 설명하는 표지 어휘는 보드 명세의 것만 쓴다(발행, 관측(미발행), 스크린샷 판독, (보드 명명), (가정), 미확인).
- 지어낸 수치, 채우기용 문구, lorem ipsum 을 쓰지 않는다. 화면 재현 안의 계좌번호, 금액, 이름은 한눈에 가짜임이 드러나는 더미로 쓰고 목업 밖 이름표에 "더미 데이터" 라고 적는다.
- 가운뎃점 문자를 쓰지 않는다. 나열은 쉼표로.

## 맞는 기준 입력

`fixtures/sample-board/Sample.dc.html` 이 이 형식으로 손수 그린 작은 견본이다.
