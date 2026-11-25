// Item module of the "components" structure, written by hand.
// Build: pnpm pv:build laftel   Check: pnpm pv:check laftel

import { cell, definePreview, screen, zone } from "#preview-kit"

export default definePreview({
  slug: "laftel",
  title: "라프텔 preview",
  hero: `
<div class="hero-wrap">
  <div class="hero">
    <div>
      <h1>라프텔</h1>
      <p class="hero-sub">덕후를 행복하게, 오늘 볼 애니는 여기서 고르세요</p>
      <div class="hero-cta"><button type="button" class="btn-primary">지금 시작하기</button></div>
    </div>
    <div class="hero-stage"><img src="/logos/laftel.png" alt="라프텔"><button type="button" class="btn-cta">보러가기</button></div>
  </div>
</div>
`,
  zones: [
    zone("screens", [
      screen({
        name: "screen-home-desktop",
        label: "홈, 데스크톱 (구성, 칩 글자, 카드 간격 가정)",
        dummy:
          "작품 제목, 장르 칩, UP 배지, N 배지, 시청 진행률은 레이아웃 시연용 더미 데이터입니다.",
        wide: true,
        stack: true,
        screen: `
<div class="scr" role="img" aria-label="라프텔 홈 화면 목업">
  <div class="hdr">
    <img src="/logos/laftel.png" alt="">
    <div class="nav">
      <span class="nav-link">태그검색</span>
      <span class="nav-link is-on">요일별 신작</span>
      <span class="nav-link">멤버십</span>
      <span class="nav-link">스토어</span>
      <span class="nav-link">이벤트</span>
      <span class="nav-link">루프<span class="badge-n">N</span></span>
    </div>
    <span class="sf-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></span>
  </div>
  <div class="banner">[대표 작품 이미지 자리]<span class="btn-cta">보러가기</span></div>
  <div class="body">
    <h3 class="sec-h">이어서 보기</h3>
    <div class="chips"><span class="chip is-on">전체</span><span class="chip">장르 1</span><span class="chip">장르 2</span><span class="chip">장르 3</span></div>
    <div class="posters">
      <div class="poster"><div class="thumb"><div class="thumb-badges"><span class="badge-up">UP</span></div>썸네일 자리<span class="bar"><span class="bar-fill p70"></span></span></div><h3>작품 제목 자리 1</h3></div>
      <div class="poster"><div class="thumb"><div class="thumb-badges"><span class="badge-n">N</span></div>썸네일 자리<span class="bar"><span class="bar-fill p30"></span></span></div><h3>두 줄까지 늘어나는 작품 제목 자리 예시</h3></div>
      <div class="poster"><div class="thumb">썸네일 자리</div><h3>작품 제목 자리 3</h3></div>
      <div class="poster"><div class="thumb"><div class="thumb-badges"><span class="badge-up">UP</span></div>썸네일 자리</div><h3>작품 제목 자리 4</h3></div>
    </div>
  </div>
</div>
`,
      }),
    ]),
    zone("buttons", [
      cell({
        name: "button-cta",
        label: "button-cta, 이미지 위 (글자, 이미지 자리 색 가정)",
        stack: true,
        stage: `
<div class="img-spot">
  <div class="state"><span class="state-l">기본</span><button type="button" class="btn-cta">보러가기</button></div>
  <div class="state"><span class="state-l">hover, 흰색 70%</span><span class="btn-cta is-hover">보러가기</span></div>
</div>
<div class="specs">
  <span class="spec">높이 45, 폭 114, radius 3</span>
  <span class="hint">버튼에 마우스를 올려 보세요</span>
</div>
`,
      }),
      cell({
        name: "button-primary",
        label: "보라 채움 1차 버튼 (글자 가정)",
        stack: true,
        stage: `
<div class="states">
  <div class="state"><span class="state-l">기본</span><button type="button" class="btn-primary">홈으로 이동</button></div>
</div>
<div class="specs">
  <span class="spec">높이 56, 폭 160, radius 4</span>
</div>
`,
      }),
      cell({
        name: "button-secondary",
        label: "button-secondary (글자 크기 가정)",
        stack: true,
        stage: `
<div class="states">
  <div class="state"><span class="state-l">기본</span><button type="button" class="btn-secondary">더보기</button></div>
</div>
<div class="specs">
  <span class="spec">높이 29.8, 보더 1px, 글자 700</span>
</div>
`,
      }),
    ]),
    zone("inputs", [
      cell({
        name: "search-field",
        label: "search-field",
        stack: true,
        stage: `
<div class="states">
  <div class="state"><span class="state-l">접힘</span><span class="sf-icon" role="img" aria-label="검색"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></span></div>
  <div class="state full"><span class="state-l">펼침</span><div class="sf"><span class="sf-t">제목(초성), 제작사, 감독으로 검색</span></div></div>
  <div class="state full"><span class="state-l">직접 입력</span><input class="sf" type="search" placeholder="제목(초성), 제작사, 감독으로 검색" aria-label="검색 시연"></div>
</div>
<div class="specs">
  <span class="spec">높이 40, 폭 288, radius 4, 14 / 21 / 600</span>
  <span class="hint">검색창을 눌러 입력해 보세요</span>
</div>
`,
      }),
    ]),
  ],
})
