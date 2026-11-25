// Item module of the "components" structure.
// Build: pnpm pv:build laftel   Check: pnpm pv:check laftel

import { cell, definePreview, screen, zone } from "#preview-kit"

export default definePreview({
  slug: "laftel",
  title: "라프텔 preview",
  hero: `
<div class="hero-wrap">
  <div class="hero">
    <div class="hero-copy">
      <p class="hero-brand"><img src="/logos/laftel.png" alt="">라프텔</p>
      <h1>덕후를 행복하게</h1>
      <p class="hero-sub">애니메이션 덕후를 위한 스트리밍 서비스</p>
    </div>
    <div class="hero-art">
      <span class="hero-art-t">[히어로 이미지 자리]</span>
      <span class="btn btn-cta">보러가기</span>
    </div>
  </div>
</div>
`,
  zones: [
    zone("screens", [
      screen({
        name: "screen-home-desktop",
        label: "홈, 데스크톱 (라이트 색, 칩 줄과 카드 배치, 진행 길이 가정)",
        labelDark: "홈, 데스크톱 (칩 줄과 카드 배치, 진행 길이 가정)",
        dummy:
          "칩 이름, 작품 제목, UP 배지, N 배지, 진행바는 레이아웃 시연용 더미 데이터입니다.",
        wide: true,
        stack: true,
        screen: `
<div class="screen-home" role="img" aria-label="홈 화면 목업">
  <div class="hdr">
    <span class="hdr-logo">LAFTEL</span>
    <div class="hdr-nav">
      <span class="nav-link is-on">태그검색</span>
      <span class="nav-link">요일별 신작</span>
      <span class="nav-link">멤버십</span>
      <span class="nav-link">스토어</span>
      <span class="nav-link">이벤트</span>
      <span class="nav-link">루프<span class="badge-new">N</span></span>
    </div>
    <div class="hdr-act">
      <span class="sf-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></span>
      <span class="hdr-login">로그인/가입</span>
    </div>
  </div>
  <div class="home-body">
    <h3 class="sec-h">지금 많이 보는 작품</h3>
    <div class="chips"><span class="chip is-on">전체</span><span class="chip is-off">액션</span><span class="chip is-off">로맨스</span><span class="chip is-off">판타지</span></div>
    <div class="posters">
      <div class="poster"><div class="poster-thumb"><div class="poster-badges"><span class="badge-up">UP</span></div>썸네일 자리<span class="progress"><span class="progress-fill"></span></span></div><p class="poster-t">작품 제목 자리</p></div>
      <div class="poster"><div class="poster-thumb">썸네일 자리</div><p class="poster-t">두 줄까지 늘어나는 작품 제목 예시 텍스트</p></div>
      <div class="poster"><div class="poster-thumb"><div class="poster-badges"><span class="badge-up">UP</span></div>썸네일 자리</div><p class="poster-t">작품 제목 자리</p></div>
      <div class="poster"><div class="poster-thumb">썸네일 자리<span class="progress"><span class="progress-fill"></span></span></div><p class="poster-t">작품 제목 자리</p></div>
    </div>
  </div>
</div>
`,
      }),
    ]),
    zone("buttons", [
      cell({
        name: "button-cta",
        label: "button-cta, 히어로 이미지 위 (글자 크기 가정)",
        stack: true,
        stage: `
<div class="cta-stage">
  <div class="state"><span class="state-l">기본</span><span class="btn btn-cta">보러가기</span></div>
  <div class="state"><span class="state-l">hover, 흰색 70%</span><span class="btn btn-cta is-hover">보러가기</span></div>
</div>
<div class="specs">
  <span class="spec">높이 45, 폭 114, radius 3</span>
  <span class="spec">면 white, 글자 fg-1</span>
  <span class="hint">버튼에 마우스를 올려 보세요</span>
</div>
`,
      }),
      cell({
        name: "button-secondary",
        label: "button-secondary (라이트 면과 테두리, 글자 크기 가정)",
        labelDark: "button-secondary (글자 크기 가정)",
        stack: true,
        stage: `
<div class="states">
  <div class="state"><span class="state-l">기본</span><span class="btn btn-secondary">전체보기</span></div>
</div>
<div class="specs">
  <span class="spec">높이 29.8, radius 3, 좌우 1em, 700</span>
  <span class="spec">면 bg-1, 글자 fg-2, 테두리 border-2</span>
  <template data-theme-variant="dark"><span class="spec">면 dark-bg-1, 글자 dark-fg-2, 테두리 dark-border-2</span></template>
</div>
`,
      }),
      cell({
        name: "button-primary",
        label: "button-primary, 보라 채움 (글자 크기 가정)",
        stack: true,
        stage: `
<div class="states">
  <div class="state"><span class="state-l">기본</span><span class="btn btn-primary">홈으로 이동</span></div>
</div>
<div class="specs">
  <span class="spec">160 × 56, radius 4</span>
  <span class="spec">면 point, 글자 white</span>
</div>
`,
      }),
    ]),
    zone("inputs", [
      cell({
        name: "search-field",
        label: "search-field (라이트 면과 테두리, 돋보기 아이콘 가정)",
        labelDark: "search-field (돋보기 아이콘 가정)",
        wide: true,
        stack: true,
        stage: `
<div class="states">
  <div class="state"><span class="state-l">접힘, 40 원형 아이콘 버튼</span><span class="sf-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></span></div>
  <div class="state"><span class="state-l">펼침</span><div class="sf"><span class="sf-t">제목(초성), 제작사, 감독으로 검색</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></div></div>
  <div class="state"><span class="state-l">직접 입력</span><label class="sf"><input class="sf-input" type="text" placeholder="제목(초성), 제작사, 감독으로 검색" aria-label="검색 시연"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></label></div>
</div>
<div class="specs">
  <span class="spec">높이 40, 폭 288, radius 4, 패딩 0 12 0 16</span>
  <span class="spec">입력 14 / 21 / 600, placeholder fg-3, 테두리 border-1</span>
  <template data-theme-variant="dark"><span class="spec">입력 14 / 21 / 600, placeholder dark-fg-3, 테두리 dark-border-1</span></template>
  <span class="hint">검색창을 눌러 입력해 보세요</span>
</div>
`,
      }),
    ]),
  ],
})
