const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const won = (n) => n === 0 ? "무료" : n.toLocaleString("ko-KR") + "원";
const app = $("#app");

/* ---------- 저장소 ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem("jp_" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem("jp_" + k, JSON.stringify(v)); }
};
const works = () => [...SEED_WORKS, ...store.get("works", [])];
const me = () => store.get("me", null);
const prefs = () => store.get("prefs", { genre: "전체", ai: "all", q: "" });
const purchased = () => store.get("purchased", []);
const reports = () => store.get("reports", {});

function toast(m) { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 2200); }
function ensureMe() {
  let u = me();
  if (!u) {
    const name = (prompt("닉네임을 입력하세요 (모의 로그인)") || "").trim();
    if (!name) return null;
    u = { name, id: "U" + Math.random().toString(36).slice(2, 7).toUpperCase() };
    store.set("me", u); renderWho();
  }
  return u;
}
function renderWho() { const u = me(); $("#who").textContent = u ? u.name + " ▾ 로그아웃" : "로그인"; }
$("#who").onclick = () => { if (me()) { localStorage.removeItem("jp_me"); renderWho(); toast("로그아웃"); route(); } else { ensureMe(); route(); } };

/* ---------- 공통 조각 ---------- */
const tag = (k) => `<span class="tag ${AI_LABELS[k].cls}" title="${esc(AI_LABELS[k].desc)}">${AI_LABELS[k].name}</span>`;
const cover = (w, big) => `<div class="cover ${big ? "big" : ""}" style="background:linear-gradient(135deg,hsl(${w.hue},45%,35%),hsl(${(w.hue + 40) % 360},50%,55%))">${esc(w.title)}</div>`;
function visible(w, p) {
  if (p.ai === "hide-ai" && w.ai === "ai") return false;     // AI 집필 숨김
  if (p.ai === "hide-all" && w.ai !== "human") return false; // AI 사용 모두 숨김
  if (p.genre !== "전체" && w.genre !== p.genre) return false;
  if (p.q && !(w.title + w.author + w.synopsis).toLowerCase().includes(p.q.toLowerCase())) return false;
  return true;
}

/* ---------- 홈 ---------- */
function home() {
  const p = prefs();
  const list = works().filter((w) => visible(w, p));
  app.innerHTML = `
  <div class="bar">
    <div class="row"><input id="q" placeholder="제목·작가·줄거리 검색" value="${esc(p.q)}" style="flex:1;min-width:200px"></div>
    <div class="row" style="margin-top:10px">${["전체", ...GENRES].map((g) => `<span class="chip ${p.genre === g ? "on" : ""}" data-g="${g}">${g}</span>`).join("")}</div>
    <div class="row" style="margin-top:12px"><b>AI 글 보기</b>
      <div class="seg" id="aiseg">
        <button data-v="all" class="${p.ai === "all" ? "on" : ""}">전체 보기</button>
        <button data-v="hide-ai" class="${p.ai === "hide-ai" ? "on" : ""}">AI 집필 숨기기</button>
        <button data-v="hide-all" class="${p.ai === "hide-all" ? "on" : ""}">AI 사용 모두 숨기기</button>
      </div>
      <span class="meta">설정은 저장됩니다.</span></div>
  </div>
  ${list.length ? `<div class="grid">${list.map((w) => `
    <a class="card" href="#/work/${w.id}">${cover(w)}<div class="in">
      ${tag(w.ai)}<b>${esc(w.title)}</b><span class="meta">${esc(w.author)} · ${w.genre}</span>
      <span class="meta">★ ${w.rating.toFixed(1)} · ${w.sales}명 구매</span>
      <span class="price">${won(w.price)}</span></div></a>`).join("")}</div>`
    : `<div class="empty">조건에 맞는 작품이 없어요. 필터를 조정해 보세요.</div>`}`;
  $("#q").oninput = (e) => { const s = prefs(); s.q = e.target.value; store.set("prefs", s); clearTimeout(home.t); home.t = setTimeout(() => { home(); const i = $("#q"); i.focus(); i.setSelectionRange(99, 99); }, 250); };
  app.querySelectorAll("[data-g]").forEach((c) => c.onclick = () => { const s = prefs(); s.genre = c.dataset.g; store.set("prefs", s); home(); });
  app.querySelectorAll("#aiseg button").forEach((b) => b.onclick = () => { const s = prefs(); s.ai = b.dataset.v; store.set("prefs", s); home(); });
}

/* ---------- 작품 상세 ---------- */
function work(id) {
  const w = works().find((x) => x.id === id);
  if (!w) return (app.innerHTML = `<div class="empty">작품을 찾을 수 없습니다.</div>`);
  const owned = purchased().includes(w.id) || w.price === 0;
  const rp = reports()[w.id] || 0;
  app.innerHTML = `
  <a class="meta" href="#/">← 목록</a>
  <div style="display:grid;grid-template-columns:minmax(200px,280px) 1fr;gap:24px;margin-top:10px">
    <div>${cover(w, true)}</div>
    <div>
      ${tag(w.ai)} <span class="meta">${AI_LABELS[w.ai].desc}</span>
      <h2 style="margin:8px 0 2px">${esc(w.title)}</h2>
      <div class="meta">${esc(w.author)} · ${w.genre} · ★ ${w.rating.toFixed(1)} · 총 ${w.chapters.length}화 (완결)</div>
      <p>${esc(w.synopsis)}</p>
      <div class="row"><span class="price" style="font-size:20px">${won(w.price)}</span>
        ${owned ? `<span class="meta">✔ 보유 중</span>` : `<button id="buy">전권 구매</button>`}
        <button class="ghost" id="share">링크 공유</button>
        <button class="ghost" id="report">AI 표기 신고${rp ? ` (${rp})` : ""}</button></div>
    </div></div>
  <h3>목차</h3>
  ${w.chapters.map((c, i) => { const ok = owned || i < w.free; return `<a class="ch" href="${ok ? `#/read/${w.id}/${i}` : "#"}" ${ok ? "" : `data-lock="1"`}>
    <span>${esc(c.title)}</span><span class="${ok ? "" : "lock"}">${ok ? (i < w.free && !owned ? "무료" : "읽기") : "🔒"}</span></a>`; }).join("")}`;
  app.querySelectorAll("[data-lock]").forEach((a) => a.onclick = (e) => { e.preventDefault(); toast("전권 구매 후 읽을 수 있어요"); });
  const buy = $("#buy");
  if (buy) buy.onclick = () => { if (!ensureMe()) return; if (!confirm(`${won(w.price)} 결제할까요? (모의 결제)`)) return;
    store.set("purchased", [...purchased(), w.id]);
    const sales = store.get("sales", []); sales.push({ id: w.id, title: w.title, price: w.price, t: Date.now() }); store.set("sales", sales);
    toast("구매 완료"); work(id); };
  $("#share").onclick = async () => { const url = location.href.split("#")[0] + "#/work/" + w.id;
    if (navigator.share) { try { await navigator.share({ title: w.title, url }); return; } catch {} }
    try { await navigator.clipboard.writeText(url); toast("링크를 복사했어요"); } catch { prompt("링크", url); } };
  $("#report").onclick = () => { if (!confirm("이 작품의 AI 표기가 사실과 다르다고 신고할까요?")) return;
    const r = reports(); r[w.id] = (r[w.id] || 0) + 1; store.set("reports", r); toast("신고가 접수되었습니다"); work(id); };
}

/* ---------- 뷰어 (복사·캡처 억제 + 워터마크) ---------- */
let guardOff = null;
function read(id, idx) {
  const w = works().find((x) => x.id === id); idx = +idx;
  const c = w && w.chapters[idx];
  const owned = w && (purchased().includes(w.id) || w.price === 0);
  if (!c || (!owned && idx >= w.free)) return (location.hash = "#/work/" + id);
  const u = me() || { name: "guest", id: "GUEST" };
  const mark = `${u.name} · ${u.id} · ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='180'><text x='20' y='100' transform='rotate(-22 150 90)' font-size='15' fill='rgba(128,128,128,0.22)' font-family='sans-serif'>${esc(mark)}</text></svg>`;
  const dark = store.get("dark", false), fs = store.get("fs", 18);
  app.innerHTML = `
  <a class="meta" href="#/work/${w.id}">← ${esc(w.title)}</a>
  <div class="row" style="margin:10px 0"><b style="flex:1">${esc(c.title)}</b>
    <button class="ghost" id="fm">A−</button><button class="ghost" id="fp">A+</button><button class="ghost" id="dk">다크</button></div>
  <div class="reader ${dark ? "dark" : ""}" id="rd"><div class="text" style="font-size:${fs}px">${esc(c.body)}</div>
    <div class="wm" style="background-image:url(&quot;data:image/svg+xml;utf8,${encodeURIComponent(svg)}&quot;)"></div></div>
  <div class="row" style="margin-top:14px;justify-content:space-between">
    <a class="btn ghost" href="${idx > 0 ? `#/read/${id}/${idx - 1}` : `#/work/${id}`}">이전</a>
    <button class="ghost" id="sh">이 글 공유 (링크)</button>
    <a class="btn" href="${idx + 1 < w.chapters.length ? `#/read/${id}/${idx + 1}` : `#/work/${id}`}">${idx + 1 < w.chapters.length ? "다음" : "목차"}</a></div>
  <p class="note" style="margin-top:14px">복사·드래그·인쇄가 제한되고 화면에 개인 워터마크가 표시됩니다. 좋은 글은 링크로 공유해 주세요.</p>
  <div class="shield" id="shield">화면이 보호되었습니다. 창으로 돌아오면 다시 표시됩니다.</div>`;
  const setFs = (d) => { const n = Math.min(30, Math.max(13, store.get("fs", 18) + d)); store.set("fs", n); $(".text").style.fontSize = n + "px"; };
  $("#fm").onclick = () => setFs(-2); $("#fp").onclick = () => setFs(2);
  $("#dk").onclick = () => { const d = !store.get("dark", false); store.set("dark", d); $("#rd").classList.toggle("dark", d); };
  $("#sh").onclick = async () => { const url = location.href.split("#")[0] + "#/work/" + w.id; try { await navigator.clipboard.writeText(url); toast("작품 링크를 복사했어요"); } catch { prompt("링크", url); } };
  installGuard();
}
function installGuard() {
  const sh = $("#shield"), block = (e) => e.preventDefault();
  const inReader = (e) => e.target.closest && e.target.closest("#rd");
  const evs = ["copy", "cut", "contextmenu", "dragstart", "selectstart"];
  const h = (e) => { if (inReader(e) || e.type === "copy" || e.type === "cut") block(e); };
  evs.forEach((t) => document.addEventListener(t, h));
  const key = (e) => {
    const k = e.key.toLowerCase();
    if (k === "printscreen") { navigator.clipboard && navigator.clipboard.writeText(""); sh.classList.add("on"); setTimeout(() => sh.classList.remove("on"), 1500); }
    if ((e.ctrlKey || e.metaKey) && ["c", "p", "s", "a", "u"].includes(k)) block(e);
    if (e.metaKey && e.shiftKey && ["3", "4", "5"].includes(k)) sh.classList.add("on"); // macOS 캡처 단축키 (일부 브라우저만 감지)
  };
  const keyup = (e) => { if (e.metaKey === false && sh.classList.contains("on") && !document.hidden && e.key.toLowerCase() !== "printscreen") sh.classList.remove("on"); };
  const vis = () => sh.classList.toggle("on", document.hidden || !document.hasFocus());
  const blur = () => sh.classList.add("on"), focus = () => sh.classList.remove("on");
  document.addEventListener("keydown", key); document.addEventListener("keyup", keyup);
  document.addEventListener("visibilitychange", vis); window.addEventListener("blur", blur); window.addEventListener("focus", focus);
  guardOff = () => { evs.forEach((t) => document.removeEventListener(t, h)); document.removeEventListener("keydown", key); document.removeEventListener("keyup", keyup);
    document.removeEventListener("visibilitychange", vis); window.removeEventListener("blur", blur); window.removeEventListener("focus", focus); };
}

/* ---------- 작품 올리기 ---------- */
function write() {
  app.innerHTML = `
  <h2>작품 올리기</h2>
  <div class="note">완결된 장편만 올릴 수 있어요. 가격 상한은 <b>${MAX_PRICE.toLocaleString()}원</b>, 판매 수수료는 <b>${FEE_RATE * 100}%</b>입니다.</div>
  <form id="f">
    <label>제목</label><input name="title" required maxlength="60">
    <label>필명</label><input name="author" required maxlength="20" value="${esc(me()?.name || "")}">
    <label>장르</label><select name="genre">${GENRES.map((g) => `<option>${g}</option>`).join("")}</select>
    <label>줄거리</label><textarea name="synopsis" required maxlength="500"></textarea>
    <label>AI 활용 표기 (필수 · 독자에게 공개)</label>
    ${Object.entries(AI_LABELS).map(([k, v]) => `<label style="font-weight:400;display:flex;gap:8px;margin:6px 0"><input type="radio" name="ai" value="${k}" style="width:auto" required> <span><b>${v.name}</b> — ${v.desc}</span></label>`).join("")}
    <label>가격 (원, 0~${MAX_PRICE.toLocaleString()})</label><input type="number" name="price" min="0" max="${MAX_PRICE}" step="100" value="5000" required>
    <div class="meta" id="calc"></div>
    <label>무료 공개 화수</label><input type="number" name="free" min="1" max="10" value="3" required>
    <label>회차 (회차마다 제목 한 줄 + 본문, 회차 사이는 빈 줄에 <code>=====</code>)</label>
    <textarea name="body" rows="12" placeholder="1장 시작&#10;본문...&#10;=====&#10;2장 전개&#10;본문..." required></textarea>
    <div class="row" style="margin-top:16px"><button>등록하기</button></div>
  </form>`;
  const f = $("#f"), calc = () => { const p = Math.min(MAX_PRICE, Math.max(0, +f.price.value || 0));
    $("#calc").textContent = `판매가 ${won(p)} → 수수료 ${Math.round(p * FEE_RATE).toLocaleString()}원 · 작가 수령 ${Math.round(p * (1 - FEE_RATE)).toLocaleString()}원 (결제대행 수수료 별도)`; };
  f.price.oninput = calc; calc();
  f.onsubmit = (e) => { e.preventDefault();
    const u = ensureMe(); if (!u) return;
    const price = +f.price.value;
    if (!(price >= 0 && price <= MAX_PRICE)) return toast(`가격은 ${MAX_PRICE.toLocaleString()}원 이하여야 합니다`);
    const chapters = f.body.value.split(/^\s*={3,}\s*$/m).map((s) => s.trim()).filter(Boolean).map((s) => { const [t, ...r] = s.split("\n"); return { title: t.trim(), body: r.join("\n").trim() || t }; });
    if (chapters.length < 2) return toast("회차를 2개 이상 입력해 주세요");
    const w = { id: "u" + Date.now(), title: f.title.value.trim(), author: f.author.value.trim(), genre: f.genre.value, ai: f.ai.value, price,
      free: Math.min(+f.free.value, chapters.length), synopsis: f.synopsis.value.trim(), chapters, rating: 0, sales: 0, hue: Math.floor(Math.random() * 360), owner: u.id };
    store.set("works", [...store.get("works", []), w]); toast("등록되었습니다"); location.hash = "#/work/" + w.id; };
}

/* ---------- 내 서재 / 정산 ---------- */
function library() {
  const l = works().filter((w) => purchased().includes(w.id));
  app.innerHTML = `<h2>내 서재</h2>` + (l.length ? `<div class="grid">${l.map((w) => `<a class="card" href="#/work/${w.id}">${cover(w)}<div class="in">${tag(w.ai)}<b>${esc(w.title)}</b><span class="meta">${esc(w.author)}</span></div></a>`).join("")}</div>` : `<div class="empty">구매한 작품이 없어요.</div>`);
}
function dashboard() {
  const u = me(); const mine = store.get("works", []).filter((w) => u && w.owner === u.id);
  const sales = store.get("sales", []).filter((s) => mine.some((w) => w.id === s.id));
  const gross = sales.reduce((a, s) => a + s.price, 0), fee = Math.round(gross * FEE_RATE);
  app.innerHTML = `<h2>작가 정산</h2>` + (!u ? `<div class="empty">로그인 후 확인할 수 있어요.</div>` : `
  <div class="note">총 매출 ${won(gross)} · 수수료(${FEE_RATE * 100}%) ${fee.toLocaleString()}원 · 정산 예정 <b>${(gross - fee).toLocaleString()}원</b> (모의 데이터)</div>
  <table><tr><th>작품</th><th>판매가</th><th>판매 수</th></tr>${mine.map((w) => `<tr><td><a href="#/work/${w.id}">${esc(w.title)}</a></td><td>${won(w.price)}</td><td>${sales.filter((s) => s.id === w.id).length}</td></tr>`).join("") || `<tr><td colspan=3 class="meta">올린 작품이 없어요.</td></tr>`}</table>
  <p class="meta">시연용: 본인 작품을 다른 닉네임으로 로그인해 구매하면 이 화면에 반영됩니다. 같은 브라우저라 구매 내역이 공유되지 않는 점 유의.</p>`);
}

/* ---------- 라우터 ---------- */
function route() {
  if (guardOff) { guardOff(); guardOff = null; }
  const [, a, b, c] = location.hash.split("/");
  window.scrollTo(0, 0);
  ({ work: () => work(b), read: () => read(b, c), write, library, dashboard }[a] || home)();
}
window.addEventListener("hashchange", route);
renderWho(); route();
