# 대체 그림 시안 (버리는 코드)

뱅크샐러드와 NOL 프리뷰의 빈 자리를 채운 시안이다. 2026-12-26 에 메인테이너가 뱅크샐러드는 C(장면 일러스트), NOL 은 A(컬러 물건)로 정했다.
main 에 합치지 않는다. 스펙은 #1268, 구현 티켓은 #1270(뱅크샐러드)과 #1271(NOL)이다.

보기:

    python -m http.server 8792 --bind 127.0.0.1 --directory prototype/standin-art

- http://127.0.0.1:8792/preview/banksalad/preview.html
- http://127.0.0.1:8792/preview/nol/preview.html
- 주소 끝에 `?variant=0` 을 붙이면 채우기 전 모습이다.

`demo.js` 가 자리마다 넣은 그림, 위치, 배경색이다. `src/flowg` 는 `src/flow` 를 `build.py` 의 `green()` 으로 바꾼 것이다.
`shots/` 에는 고른 안의 화면과, 고르지 않은 안까지 견준 `compare-*.png` 가 있다.

시안은 규칙이 정해지기 전에 만들어 규칙과 다른 곳이 있다. 다르면 `.claude/rules/preview.md` 의 「대체 그림」 항을 따른다.

- 그림을 `img` 의 data URI 로 넣었다. 실제로는 인라인 SVG 나 CSS 로 넣는다.
- 직접 그린 도형과 배경의 색이 hex 다. 실제로는 DESIGN.md 의 OKLCH 값이나 토큰으로 쓴다.
- 라이선스 전문 주석과 `NOTICE` 줄이 없다.
- 이름 모르는 타일에 Phosphor 의 `squares-four` 를 썼다. 실제로는 직접 그린 중립 모양이다.

## 그림의 출처

모두 MIT 이고 전문은 `licenses/` 에 있다.

- Flowbite Illustrations (https://github.com/themesberg/flowbite-illustrations): `src/flow`, 색을 바꾼 `src/flowg`
- Fluent Emoji Flat (https://github.com/microsoft/fluentui-emoji): `src/fluent`
- Phosphor (https://github.com/phosphor-icons/core): `src/ph`
- illlustrations (https://github.com/realvjy/illlustrations): `shots/compare-*.png` 의 고르지 않은 안에만 나온다

로고와 프리뷰의 권리는 저장소의 `NOTICE` 와 `LICENSE-CONTENT` 를 따른다.
