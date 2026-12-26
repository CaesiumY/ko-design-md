// PROTOTYPE: 버리는 시연. 승인한 안만 남겼다(뱅크샐러드 C, NOL A).
(async () => {
  const PICK = window.DEMO === "banksalad" ? "C" : "A"
  const V = new URLSearchParams(location.search).get("variant") === "0" ? "0" : PICK
  const names = { 0: "지금", A: "컬러 물건", C: "장면 일러스트" }
  const S = "/src/", bank = window.DEMO === "banksalad"
  const css = document.createElement("style")
  css.textContent = `
  .sa{position:absolute;inset:0;overflow:hidden;display:block;border-radius:inherit}
  .sa img{position:absolute;object-fit:contain}
  .sa .full{inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.14)}
  .sa .mid{inset:14%;width:72%;height:72%}
  .sa svg.land{position:absolute;inset:0;width:100%;height:100%}
  .sa .pi{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);height:58%;aspect-ratio:1}
  .pi svg{width:100%;height:100%;display:block}
  .cat-ic img{width:46px;height:46px}.cat-ic .pi{width:38px;height:38px;color:var(--c)}
  .hm-feat-ic img{width:76px;height:76px}.hm-feat-ic .pi{width:64px;height:64px;color:var(--c)}
  .hv-art.on,.hm-art.on{position:relative;border-color:transparent;padding:0}
  .pick-img{position:relative}
  #psw{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;display:flex;gap:4px;padding:6px;border-radius:999px;background:#111;box-shadow:0 6px 24px #0006;font:600 14px/1 system-ui}
  #psw a{color:#fff;text-decoration:none;padding:10px 14px;border-radius:999px;white-space:nowrap}#psw a.on{background:#fff;color:#111}
  :root{--c:${bank ? "var(--bs-green-40)" : "var(--nol-primary-main)"}}`
  document.head.append(css)
  const bar = document.createElement("div"); bar.id = "psw"
  const keys = ["0", PICK]
  const go = k => { const u = new URL(location); u.searchParams.set("variant", k); location.replace(u) }
  bar.innerHTML = keys.map(k => `<a href="?variant=${k}" class="${k === V ? "on" : ""}">${k === "0" ? "" : k + " "}${names[k]}</a>`).join("")
  document.body.append(bar)
  addEventListener("keydown", e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const i = keys.indexOf(V); if (e.key === "ArrowRight") go(keys[1 - i]); if (e.key === "ArrowLeft") go(keys[1 - i]) })
  if (V === "0") return
  const cache = {}
  const ph = async n => ART["ph/" + n]
  const img = (p, st = "", c = "") => `<img src="data:image/svg+xml,${encodeURIComponent(ART[p])}" alt="" style="${st}" class="${c}">`
  const pi = async (n, st = "") => `<span class="pi" style="${st}">${await ph(n)}</span>`
  const sa = (bg, inner) => `<span class="sa" aria-hidden="true" style="background:${bg}">${inner}</span>`
  // 직접 그린 풍경
  const land = (a, b, sun) => `<svg class="land" viewBox="0 0 300 400" preserveAspectRatio="xMidYMax slice"><circle cx="225" cy="110" r="34" fill="${sun}"/><path d="M0 270Q70 190 150 250T300 215V400H0Z" fill="${a}"/><path d="M0 320Q90 275 180 315T300 300V400H0Z" fill="${b}"/></svg>`
  const icons = {
    "호텔/리조트": "hotel", "펜션/풀빌라": "house_with_garden", 모텔: "bed", "캠핑/글램핑": "camping", "NOL 티켓": "admission_tickets",
    항공: "airplane", 해외숙소: "desert_island", 해외투어티켓: "ferris_wheel",
    "금융상품 데이터": "chart-pie-slice", "나만을 위한 금융매칭": "handshake" }
  // 배경, 뒤 언덕, 앞 언덕, 해, 물건
  const stays = [["#bfe3ff", "#8fd3a5", "#5fb981", "#ffd66b", "hotel"], ["#ffe3cf", "#f2b98a", "#d98f63", "#ff9f7a", "house_with_garden"], ["#c9f0f0", "#7fd0d8", "#f3dfa8", "#ffd66b", "desert_island"], ["#2c3a6b", "#3f5a8a", "#2f7a5e", "#ffe9a8", "tent"]]
  const posters = [["#5b2a86", "performing_arts"], ["#0f4c81", "violin"], ["#c2334d", "microphone"], ["#f2a516", "guitar"], ["#1f7a5c", "roller_coaster"]]
  const picks = { "신용카드 추천": "man-credit-card", "실비보험 비교": "woman-cyber-security", "무직자 대출": "wallet-money", "숨은 보험금 찾기": "credit-card-payment-receipt" }
  let st = 0, po = 0
  const stay = () => { const [bg, a, b, sun, o] = stays[st++ % 4]
    return sa(bg, land(a, b, sun) + img("fluent/" + o, "left:20%;bottom:17%;width:60%;height:44%;object-position:bottom")) }
  const poster = () => { const [c, o] = posters[po++ % 5]
    return sa(`radial-gradient(circle at 50% 42%,color-mix(in oklab,${c} 65%,white) 0 32%,${c} 33%)`, img("fluent/" + o, "left:22%;top:20%;width:56%;height:44%")) }
  const banner = async () => {
    return sa("linear-gradient(#9fd4ff,#e3f4ff)", `<svg class="land" viewBox="0 0 1000 340" preserveAspectRatio="xMidYMax slice"><path d="M0 250Q250 170 520 240T1000 210V340H0Z" fill="#8fd3a5"/><path d="M0 290Q300 240 600 285T1000 270V340H0Z" fill="#5fb981"/></svg>` + img("fluent/airplane", "left:14%;top:10%;width:14%;height:36%") + img("fluent/hotel", "left:36%;bottom:12%;width:18%;height:58%;object-position:bottom") + img("fluent/ferris_wheel", "left:57%;bottom:14%;width:16%;height:50%;object-position:bottom") + img("fluent/camping", "left:76%;bottom:8%;width:14%;height:36%;object-position:bottom")) }
  const hero = async () => {
    const ring = `<svg class="land" viewBox="0 0 300 300"><circle cx="150" cy="150" r="148" fill="#c9f1e0"/><circle cx="150" cy="150" r="112" fill="#e2f8ee"/><circle cx="150" cy="150" r="76" fill="#fff"/></svg>`
    return `<span class="sa" style="overflow:visible">${ring + img("flowg/man-pointing-smartphone", "left:4%;top:4%;width:92%;height:92%")}</span>` }

  // 다크 변형(template)은 건드리지 않는다
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), hits = []
  while (w.nextNode()) if (/^\s*\[(아이콘|이미지|포스터|숙소 사진|배너 이미지|라이브 썸네일|히어로 일러스트|전폭 사진)/.test(w.currentNode.data)) hits.push(w.currentNode)
  for (const t of hits) {
    const p = t.parentElement, k = t.data, put = (h, el = p) => { t.data = ""; el.insertAdjacentHTML("afterbegin", h) }
    if (/아이콘/.test(k)) { const l = (p.parentElement.querySelector(".cat-l,h4")?.textContent || "").trim(), ic = icons[l]
      put(bank ? await pi(ic) : ic ? img("fluent/" + ic) : await pi("squares-four", "color:#9aa1b2")) }
    else if (/히어로/.test(k)) { p.classList.add("on"); put(await hero()) }
    else if (/전폭/.test(k)) put(`<span style="position:absolute;right:4%;top:-6px;height:158px;width:200px">${img("flowg/smartphone-charts", "height:158px")}</span>`)
    else if (/배너/.test(k)) put(await banner(), p.parentElement)
    else if (/포스터/.test(k)) put(poster())
    else if (/라이브/.test(k)) put(stay())
    else if (/숙소/.test(k)) put(stay(), p.classList.contains("media") ? p : p.parentElement)
    else { const g = picks[p.parentElement.querySelector(".pick-title").textContent.trim()]
      put(sa("#eefaf4", img("flowg/" + g, "inset:5%;width:90%;height:90%"))) }
  }
  document.querySelector(".pv-cell .pv-label")?.insertAdjacentHTML("afterend", `<p class="pv-label" style="opacity:.8">아이콘과 그림은 대체 그림</p>`)
  document.body.dataset.demoReady = hits.length
})()
