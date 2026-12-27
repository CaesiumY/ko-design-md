# 조회수는 hits.sh 대신 우리가 관리하는 Upstash Redis 에 쌓는다

조회수를 홈 목록에도 보여 주기로 하면서, 숫자를 외부 배지 서비스 hits.sh 가 아니라 우리 계정의 Upstash Redis 에 쌓기로 했다. hits.sh 가 문을 닫으면 그동안 쌓인 숫자가 함께 사라지는데, 홈까지 거기에 기대게 되기 때문이다. 저장소도 외부 서비스이므로 의존이 없어지는 것은 아니다. 숫자를 우리가 가지고 있어 다른 곳으로 옮길 수 있다는 점이 달라진다. 상세 페이지를 연 방문자의 IP 주소가 hits.sh 로 가는 것도 함께 없어진다. PRD(`docs/PRD.md` Implementation Decisions 13)는 전에 그것을 받아들인 트레이드오프로 적었는데, 이 결정이 그것을 뒤집었다. 결정은 2026-12-23 에 했고, 스펙은 이슈 #1174 다. 구현은 그 하위 이슈가 맡는다. 상세 페이지는 아래대로 세고 보여 주며, 홈 목록은 줄마다 누적을 보여 주고 많이 본 순으로도 볼 수 있다.

조회수는 상세 페이지가 열릴 때마다 1 을 더한 누적이다(`GLOSSARY.md`). 같은 사람이 다시 열어도 세고 방문자를 구별하지 않는다. hits.sh 도 배지 요청마다 세고 방문자를 가르지 않으므로([요청을 받는 코드](https://github.com/silentsoft/hits/blob/main/src/main/java/org/silentsoft/hits/controller/HitsController.java)) 쌓인 숫자를 그대로 이어받는다. 한 사람을 하루 한 번만 세는 방법은 순위를 부풀리기 어렵지만, 방문자를 구별할 정보를 다뤄야 하고 이어받은 숫자와 뜻이 달라진다.

사이트의 서버(페이지와 데이터 요청에 답하는 Vercel 함수 전체)는 미국 동부에서 서울로 옮기고 저장소는 도쿄에 둔다. 미국 동부는 따로 정하지 않았을 때의 [Vercel 기본 지역](https://vercel.com/docs/functions/configuring-functions/region)이고, 옮기기 전의 응답 헤더 `X-Vercel-Id` 도 `icn1::iad1` 이었다(#1175). Upstash 에는 서울 지역이 없어([지역 목록](https://upstash.com/docs/redis/features/globaldatabase)) 가까운 도쿄를 골랐다. 저장소는 방문자가 아니라 **서버와 가까워야 한다.** 서버를 미국에 둔 채 저장소만 아시아에 두면 요청 하나가 태평양을 두 번 오간다. 둘 중 하나의 지역을 바꿀 때는 다른 하나도 함께 본다.

기술은 `@upstash/redis`(HTTP 로 부르는 공식 클라이언트)와 TanStack Start 의 서버 함수(`createServerFn`, 이 저장소에서는 처음 쓴다), TanStack Router 의 지연 로딩(늦는 데이터를 같은 응답에 이어 보내는 기능)이다. 사이트에서 Redis 를 아는 코드는 1 더하기와 모두 읽기만 가진 모듈 하나에 모아, 저장소를 바꿔도 그 모듈만 고치게 한다.

## Considered Options

한도와 지역은 2026-12-23 에 각 서비스의 공식 문서에서 확인했다. 조회량 월 약 2만 9천 회는 같은 날 hits.sh 가 항목별로 주는 최근 한 달 숫자(`https://hits.sh/api/urns/www.getdesign.kr/<slug>` 응답의 `monthly`)를 카탈로그의 모든 항목에 대해 더한 값이다.

- **hits.sh 를 두고 숫자만 읽어 온다.** 저장소도 가입도 필요 없고, 항목별 숫자를 주는 주소도 있다. 그러나 [hits.sh 의 README](https://github.com/silentsoft/hits#readme) 에 안내되지 않은 그 주소에 홈까지 기대게 되어, 걱정하던 의존이 오히려 커진다.
- **Firebase Firestore.** 무료 한도가 넉넉하고([한도](https://firebase.google.com/docs/firestore/quotas)) 서울 지역이 있으며([지역](https://firebase.google.com/docs/firestore/locations)) 회사도 더 크다. 그러나 전용 방식이라 옮길 때 코드를 다시 써야 하고, 서버 인증(서비스 계정 키나 [OIDC 연동](https://vercel.com/docs/oidc/gcp))을 따로 설정해야 한다. 서울과 도쿄의 속도 차이는, 숫자를 페이지 뒤에 채우는 기본 화면에서는 방문자가 기다리는 시간이 되지 않는다. 주소가 많이 본 순이면 숫자를 기다린다(#1174 「읽기와 속도」).
- **Neon, Cloudflare KV.** 지금 조회량이면 무료 한도를 넘을 수 있거나 한도에 바짝 붙는다. Neon 은 요청이 5분 동안 없어야 잠들고 무료 실행 시간은 가장 작은 크기로도 월 400시간이라([요금제](https://neon.com/docs/introduction/plans)), 방문이 고르게 오면 잠들지 못해 다 쓴다. KV 는 [하루 쓰기가 1천 번](https://developers.cloudflare.com/kv/platform/limits/)인데 조회량이 하루 평균 약 960회다.
- **Supabase, Turso, MongoDB Atlas, Cloudflare D1.** 항목마다 숫자 하나를 담기에는 크다.
- **`ioredis` 처럼 연결을 유지하는 클라이언트.** 켜졌다 꺼지는 Vercel 함수에서는 연결을 관리하는 일이 더 생긴다.

## Consequences

- 사이트 코드가 방문자의 요청으로 직접 값을 바꾸는 저장소를 처음 갖는다. 접속 키는 Vercel 환경 변수에만 두고 운영과 미리 보기 환경에 연결한다. 키가 없으면 조회수만 꺼지고 개발, 빌드, 페이지는 그대로 된다.
- 미리 보기 배포는 운영과 같은 저장소를 써서, 거기서 연 것도 조회수에 들어간다. 머지 전에 진짜 저장소와 맞물리는지 볼 수 있는 대신 받아들인 것이다. 전에 쓰던 hits.sh 배지도 `VITE_SITE_URL` 의 호스트 아래에서 셌고, 이 변수 하나가 Production 과 Preview 에 함께 걸려 있어(Vercel 프로젝트의 환경 변수 화면, 2026-12-23 확인) 미리 보기에서 연 것을 함께 세어 왔다. 다만 아직 머지하지 않은 코드도 실제 숫자를 고칠 수 있으므로, 숫자를 지우거나 한꺼번에 바꾸는 코드를 사이트에 두지 않는다. 개발 서버는 연결하지 않아 세지 않는다.
- **조회수를 라우트 로더에서 올리지 않는다.** 라우터가 링크에 마우스만 올려도 로더를 미리 실행하므로(`src/router.tsx` 의 `defaultPreload: "intent"`) 열지 않은 페이지까지 세게 된다. 페이지가 화면에 나온 뒤에 센다.
- 누군가 일부러 요청을 되풀이해 숫자를 올리는 것은 막지 못한다. 받아들인 한계다. 다른 웹사이트가 자기 방문자의 브라우저로 이 요청을 보내는 것은 같은 출처 검사로 막는다(`src/start.ts`).
- hits.sh 에 쌓인 숫자는 2026-12-24 에 한 번 더했다(#1178). 저장소의 `views:carried-over` 해시가 항목마다 얼마를 더했는지 아는 유일한 기록이므로 지우지 않는다.
- 홈은 서버가 1분쯤 기억한 숫자를 보여 준다. 숫자를 받지 못하면 목록은 그대로 뜨고 그 자리에 "–" 를 보인다. 0 으로 보이면 아무도 보지 않은 항목으로 읽힌다. 많이 본 순도 그동안 고를 수 없고, 많이 본 순 주소로 열어도 추가일 순으로 보인다. 읽지 못한 것도 몇 초 기억한다(`src/lib/remember-answer.ts`). 저장소가 멈춘 동안 방문마다 시간 제한까지 기다리지 않게 하되, 저장소가 돌아오면 숫자도 곧 돌아온다.
- 무료 요금제는 월 50만 명령이고, 약 30일 동안 요청이 없는 데이터베이스는 삭제한다([Upstash FAQ](https://upstash.com/docs/redis/help/faq), 2026-12-23 확인). 사이트를 오래 내릴 때는 먼저 아래 방법으로 숫자를 내려받는다. 숫자의 사본을 따로 두지는 않기로 했다.
- **숫자를 사람이 읽거나 고칠 때는 Vercel 의 저장소 화면에 있는 REPL(명령을 바로 보내는 창)을 쓴다.** 접속 키는 Vercel 이 다시 보여 주지 않는 값으로 저장돼 있어 Vercel 에서 읽어 올 수 없다(2026-12-24 에 `vercel env run -e production` 이 "6 Secret values cannot be pulled" 라고 알리고 키를 넘기지 않았다). 아래는 같은 날 저장소 화면에서 확인한 것이고(#1178, #1195), 화면은 바뀔 수 있다.
  - 자리: Vercel 프로젝트의 Storage, `ko-design-md-views`, REPL. Ctrl+Enter 로 실행하고, Enter 는 줄바꿈이다.
  - 읽기: `HGETALL views` 가 한 번이라도 열린 항목의 slug 와 누적을 모두 준다. 기본 상태에서 되고, 이 결과를 복사해 두는 것이 내려받기다. hits.sh 에서 더한 몫의 기록도 남기려면 `HGETALL views:carried-over` 를 함께 복사한다.
  - 고치기: Safe Mode 가 기본으로 켜져 있고, 그 상태에서는 `EVAL`(스크립트를 돌리는 명령)이 `NOPERM` 으로 거절된다. Safe Mode 를 끄고 고친 뒤 **다시 켠다.** 고치는 동안에도 조회수는 올라가므로, 읽은 값으로 덮어쓰지 말고 차이만 더한다(`HINCRBY views <slug> <차이>`, 줄일 때는 음수). 이 `HINCRBY` 는 REPL 에서 돌려 보지는 않았다.
  - REPL 은 따옴표로 묶어도 빈칸마다 인자를 나눈다. `EVAL` 에 스크립트를 넘길 때는 빈칸 대신 Lua 주석(`--[[]]`)을 넣는다.
