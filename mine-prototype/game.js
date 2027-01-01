/* 60초 광산 본체. 숫자와 지도는 config.js, 그림은 art.js, 효과음은 sound.js, 배경음악은 music.js에 있다.
   신성과 판타지 연장의 그림은 legend.js에 있다. 차례: 도구, 저장, 굴 색과 작은 그림, 첫 화면과 연장통, 층 만들기, 길 찾기, 때리고 캐기, 가운데 문, 연장, 몬스터, 밤벌레, 창살거미, 스킬,
         한 판 진행, 화면 맞추기, 그리기, 위쪽 숫자와 카드, 손, 시작과 끝, 움직이는 그림 */
'use strict';
{
/* ================= 도구 ================= */
const $ = id => document.getElementById(id);
const T = 16, FLOOR = 0, ROCK = 1, ORE = 2, BED = 3, CAGE = 4;   // CAGE는 연장이 갇힌 바위
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* 주사위. 끝없는 굴을 팔 때만 씨앗이 정해진 주사위로 바꿔 끼운다. 그래서 씨앗이 같으면 누가 하든 같은 굴과 같은 카드가 나온다 */
let dice = Math.random;
const luck = (...seed) => { let h = 2166136261; for (const n of seed) { h = Math.imul(h ^ n, 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); } return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const withDice = (d, f) => { const was = dice; dice = d; try { return f(); } finally { dice = was; } };
const rnd = (a, b) => a + dice() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pickOne = a => a[Math.floor(dice() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(dice() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* many, more, from 규칙대로 하나를 뽑는다 */
const draw1 = (list, f) => {
  const ok = list.filter(o => f >= o.from).map(o => [o, Math.max(3, o.many + o.more * (f - o.from))]);
  let n = rnd(0, ok.reduce((s, o) => s + o[1], 0));
  for (const [o, w] of ok) if ((n -= w) <= 0) return o;
  return ok[0][0];
};
const canvas = (w, h) => {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  return cv;
};
const heroOf = id => HEROES.find(h => h.id === id);
const BOSS = KINGS[0];   // 왕지네. 몸 마디와 바위를 부수는 버릇이 이 왕에게만 있다
const monOf = id => MONS.find(k => k.id === id) || ODD[id] || KINGS.find(k => k.id === id);
const kingOf = f => f % CFG.boss ? null : KINGS[(f / CFG.boss - 1) % KINGS.length];
const castOf = f => kingOf(f) ? [] : CAST[f > 25 ? 16 + (f - 16) % 10 : f] || [];   // 그 층에 섞여 나오는 별난 몬스터
const colorOf = id => ROLES[heroOf(id).role].color;
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const grow = lv => 1 + CFG.grow * (lv - 1);
const formOf = lv => CFG.forms.filter(n => lv >= n).length;   // 겉모습. 0에서 3까지
const skillVal = (h, lv) => Math.round((h.val[0] + h.val[1] * (lv - 1)) * 100) / 100;
const coolOf = (h, lv) => h.cool - (h.quick || 0) * (lv - 1);   // 스킬을 다시 쓰기까지 걸리는 시간
const ease = q => q <= 0 ? 0 : q >= 1 ? 1 : 1 - (1 - q) ** 3;
/* 받침이 있으면 을, 없으면 를 */
const eul = w => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를');
const play = (...a) => { if (!run?.toy) SOUND.play(...a); };
const wake = SOUND.wake;

/* ================= 저장 =================
   저장은 네 권까지다. 하던 것을 두고 맨 처음부터 새로 해 볼 수 있다. 하는 법 창에서 바꿔 들고, 서로 건드리지 않는다.
   BEFORE는 연장이 스물여덟이던 예전 판의 저장이다. 처음 한 번 읽어서 옮겨 적기만 하고 고치지 않는다 */
const KEY = 'sixty-mine-3', BEFORE = 'sixty-mine-2', BOOK = 'sixty-mine-book', RULE = 9, KNOW = 4;   // KNOW는 손가락 안내를 몇 번째 판까지 보았는지. 하는 법이 바뀌면 1을 더한다
const CREW = HEROES.filter(h => !h.rest);   // 지금 쓰는 연장. 쉬는 연장은 그림과 규칙만 남아 있다
const fresh = () => ({
  v: 3, rule: RULE, gold: 0, lv: Object.fromEntries(CREW.filter(h => h.join === 0).map(h => [h.id, 1])),
  did: [], rich: false, lode: 0, deck: [...CFG.deck.start], seat: 1, top: 0, floor: 1, mute: false, hush: false, runs: 0, pending: 0, know: 0, met: 0, poke: 0, bars: 0, epic: 0, dug: 0, flung: 0, aim: 0, open: [], fresh: [], seen: [], pick: {}, deep: blank(),
  swap: 0, badge: {}, feat: [], tally: {}, hats: [], hat: {}, bought: [], vip: false, day: '', month: '', news: null,
});
/* 끝없는 굴의 저장. best 가장 깊이 내려간 층, was 끝난 판 가운데 가장 깊은 층, now 하다 만 굴, last 마지막 판의 도전장, rivals 받은 도전장 */
const DIVE = 1;   // 하다 만 굴의 형식. 형식이 바뀌면 1을 더한다
const blank = () => ({ best: 0, was: 0, runs: 0, name: '', now: null, last: '', rivals: [] });
const deepOf = s => {
  const o = { ...blank(), ...(s && typeof s === 'object' ? s : null) }, d = o.now;
  for (const k of ['best', 'was', 'runs']) o[k] = Math.max(0, Math.floor(+o[k]) || 0);
  for (const k of ['name', 'last']) o[k] = String(o[k] || '');
  o.rivals = Array.isArray(o.rivals) ? o.rivals.filter(r => r && typeof r.code === 'string').slice(0, 20) : [];
  if (!(d?.v === DIVE && d.team?.length && d.team.every(t => heroOf(t.id) && t.arts.every(heroOf)) && d.cards.every(id => CARDS[id]))) o.now = null;
  return o;
};
/* 예전 판의 저장을 지금 형식으로 옮겨 적는다. 쉬게 된 연장에 쓴 엽전과 넷째, 다섯째 자리 값은 돌려준다. 이미 10단계인 연장은 초월을 연 것으로 친다 */
const PAST = { at: { snips: 3, clock: 17, gong: 18, robot: 19 }, seat: [600, 1500] };
function moved(s) {
  const o = { ...s, v: 3, rule: RULE, lv: { ...s.lv }, pick: { ...s.pick }, open: [...(s.open || [])], badge: {}, feat: [], tally: {} }, played = s.runs > 0 || s.top > 0; let back = 0;
  if (!played) return { ...fresh(), mute: !!s.mute, hush: !!s.hush };
  for (let n = 3; n < s.slots; n++) back += PAST.seat[n - 3] || 0;
  for (const h of HEROES) {
    const lv = o.lv[h.id] || 0;
    if (h.rest) { if (lv) { back += CFG.hire(PAST.at[h.id]); for (let k = 1; k < lv; k++) back += CFG.upCost(k); } delete o.lv[h.id]; delete o.pick[h.id]; continue; }
    if (lv >= CFG.maxLv) o.pick[h.id] = [...(o.pick[h.id] || [0, 0]).slice(0, 2), 1];
    if (!lv && h.at <= s.top && !o.open.includes(h.id)) o.open.push(h.id);
  }
  return { ...o, gold: (+o.gold || 0) + back, seat: CFG.deck.size, swap: 3, deep: { ...deepOf(s.deep), now: null, last: '', rivals: [] }, news: { back } };
}
/* 자리. save.seat는 지금까지 연 자리 수고, chair는 다음에 살 자리의 [열리는 층, 값]이다. 다 열었으면 없다 */
const seats = () => save.seat, chair = () => CFG.seats[save.seat - 1], roomy = () => { const c = chair(); return !!c && save.top >= c[0]; };   // roomy는 지금 살 수 있는 자리가 있는가
const tidy = s => {
  const f = fresh(), list = v => Array.isArray(v) ? [...new Set(v)] : [], old = !(s?.v === 3 && s.rule >= 7);   // 앞 세 층과 이끼굴의 바위가 바뀌기 전의 저장인가
  if (s?.v === 2) s = moved(s);
  if (!s || s.v !== 3) return f;
  const o = { ...f, ...s, rule: RULE, lv: {} }, mine = id => CREW.some(h => h.id === id);
  for (const k of ['gold', 'top', 'runs', 'pending', 'know', 'met', 'poke', 'bars', 'lode', 'swap', 'seat', 'epic', 'dug', 'flung', 'aim']) o[k] = Math.max(0, Math.floor(+o[k]) || 0);
  o.seat = clamp(o.seat, 1, CFG.deck.size);
  /* 첫 세 층을 깨면 자리가 거저 늘던 때의 저장이다. 이미 연 자리는 그대로 둔다 */
  if (!(s.rule >= 6)) o.seat = Math.max(o.seat, clamp(o.top + 1, 1, CFG.deck.size));
  if (old && (o.runs || o.top)) { o.epic = 1; if (o.top && !o.news) o.news = { road: true }; }
  if (!old && !(s.rule >= 8) && o.top && !o.news) o.news = { dig: true };   // 손으로 캐기 전의 저장이다
  if (!(s.rule >= 9)) { o.flung = 0; o.aim = Math.min(o.aim, 1); }   // 튕기기가 쉬워지기 전의 저장이다. 한 번 튕길 때까지 손가락이 다시 보여 준다
  for (const h of CREW) { const lv = clamp(Math.floor(+s.lv?.[h.id]) || 0, h.join <= o.top ? 1 : 0, CFG.maxLv); if (lv) o.lv[h.id] = lv; }
  /* 데려가는 연장이 자리보다 많으면 역할이 겹치지 않게 고르고, 하나도 없으면 곡괭이가 간다 */
  const have = list(o.deck).filter(id => o.lv[id]), size = o.seat, pick = have.length > size ? Object.keys(ROLES).map(r => have.find(id => heroOf(id).role === r)).filter(Boolean) : [];
  o.deck = [...new Set([...pick, ...have])].slice(0, size); if (!o.deck.length) o.deck = [...CFG.deck.start];
  o.open = list(s.open).filter(id => mine(id) && !o.lv[id]);   // 바위에서 꺼냈지만 아직 엽전을 내고 데려오지 않은 연장
  o.fresh = list(s.fresh).filter(id => o.lv[id] || o.open.includes(id));   // 새로 꺼냈거나 이제 데려올 수 있는데 아직 연장통에서 안 본 연장
  /* 이미 만난 별난 몬스터와 왕. 처음 만나는 것은 들어가기 전에 그림으로 보여 준다 */
  o.seen = Array.isArray(s.seen) ? list(s.seen).filter(id => THINGS[id] || id === 'lode' || monOf(id)) : [...(o.top >= 3 ? ['beetle'] : []), ...(o.top >= CFG.boss ? [BOSS.id] : [])];
  o.did = list(s.did).filter(id => THINGS[id] || id === 'apex');   // 한 번이라도 눌러 본 물건과 초월
  if (old) for (const k of ['seen', 'did']) o[k] = o[k].filter(id => id !== 'boulder');
  o.pick = {}; for (const id in s.pick || {}) if (mine(id) && Array.isArray(s.pick[id])) o.pick[id] = [0, 1, 2].map(n => { const v = s.pick[id][n]; return n > 1 ? v ? 1 : 0 : [1, 2].includes(v) ? v : 0; });   // 성장 나무에서 연 갈래. 3단계와 6단계에서 1은 강화, 2는 교체, 0은 아직 안 고름. 셋째는 초월을 열었는가
  o.rich = s.rich === true;   // 다음 판이 황금굴인가
  o.badge = {}; for (const k in s.badge || {}) if (+k >= 1) o.badge[k] = s.badge[k] & 7;   // 층마다 깬 시련. 1, 2, 4가 차례로 첫째, 둘째, 셋째다
  o.feat = list(s.feat).filter(id => FEATS.some(e => e.id === id));   // 상을 받은 업적
  o.tally = {}; for (const k in s.tally || {}) o.tally[k] = Math.max(0, Math.floor(+s.tally[k]) || 0);
  const hats = SHOP.hats.map(h => h.id); o.hats = list(s.hats).filter(id => hats.includes(id)); o.hat = {}; for (const id in s.hat || {}) if (mine(id) && o.hats.includes(s.hat[id])) o.hat[id] = s.hat[id];   // 산 모자와, 어느 연장이 쓰고 있는가
  o.bought = list(s.bought).filter(id => SHOP.packs.some(p => p.id === id)); o.vip = s.vip === true; o.day = String(s.day || ''); o.month = String(s.month || '');
  o.deep = deepOf(s.deep);
  if (s.hush === undefined) o.hush = !!o.mute;   // 음악이 없던 때 소리를 꺼 둔 사람에게는 음악도 끈 채로 시작한다
  o.floor = clamp(Math.floor(o.floor) || 1, 1, o.top + 1);
  /* 판 도중에 창을 닫았으면 그때까지 번 엽전을 돌려준다 */
  o.gold += o.pending; o.pending = 0;
  return o;
};
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장이 막힌 브라우저 */ } };
const PAGES = ['', '-b', '-c', '-d'], pageOf = n => KEY + PAGES[n], open3 = n => tidy(read(pageOf(n)) || (n ? null : read(BEFORE)));
let book = PAGES.indexOf(PAGES[read(BOOK)] ?? ''), save = open3(book);
party = () => [save.seat, save.top];   // 층의 세기를 자리 수에 맞춘다(config.js)
const keep = () => write(pageOf(book), save);
/* used는 그 저장으로 한 판이라도 했는가, spare는 비어 있는 첫 권이다(없으면 -1) */
const used = (n = book) => { const s = n === book ? save : read(pageOf(n)); return !!s && (s.runs > 0 || s.top > 0); }, spare = () => PAGES.findIndex((_, n) => n !== book && !used(n));
/* 다른 저장을 편다. anew면 맨 처음부터 새로 시작한다. 소리는 지금 듣던 대로 두고, 달라진 것은 이미 보았으므로 또 알리지 않는다 */
function openBook(n, anew) {
  const { mute, hush } = save; keep(); book = n; write(BOOK, n); save = Object.assign(anew ? fresh() : open3(n), { mute, hush, news: null }); keep();
  sel = save.deck[0]; shelf = heroOf(sel).theme; dressUp(); home('home');
}
/* 바위에서 꺼낸 연장은 엽전을 내야 데려온다. 그때 단계는 데려가는 연장들의 평균에 맞춘다 */
const priceOf = id => CFG.hire(heroOf(id).at || 0);
const joinLv = () => CFG.join(save.deck.reduce((n, id) => n + save.lv[id], 0) / save.deck.length);
const levelOf = id => save.lv[id] || (save.open.includes(id) ? joinLv() : 0);   // 몇 단계로 보여 주는가. 아직 함께하지 않으면 0이다

/* ================= 굴 색과 작은 그림 ================= */
for (const c of [...CAVES, LODE]) { c.mark = mix(c.rock, c.edge, 0.22); c.lamp = mix(c.floor, c.glow, 0.55); }
const caveOf = f => [...CAVES].reverse().find(c => f >= c.from) || CAVES[0];
const DIM = 'rgba(20,18,10,.27)';   // 연장과 몬스터가 땅에 드리우는 그림자
let look = CAVES[0];                // 지금 화면의 굴

/* 화면 글자 사이에 끼우는 그림. 세 배로 그려 두고 다시 쓴다 */
const urls = new Map();
const pic = (key, w, h, draw) => {
  key = [key, w, h, look.name].join();
  if (!urls.has(key)) {
    const cv = canvas(w * 3, h * 3), g = cv.getContext('2d');
    g.scale(3, 3); draw(g); urls.set(key, cv.toDataURL());
  }
  return `<img src="${urls.get(key)}" width="${w}" height="${h}" alt="">`;
};
/* 연장 그림. how: on 깨어 있다, off 자고 있다, shut 아직 데려오지 않았다, down 쓰러져 그냥 연장이 되었다 */
const toolPic = (id, w = 150, h = 100, how = 'on', cls = '', form = formOf(levelOf(id) || 1), wide = 999) => pic('tool' + id + (WEAR[id] || '') + how + form + wide, w, h, g => {
  const big = h > 50, [l, , r] = roomOf(id, form), up = headOf(id, form), k = big ? Math.min(h / Math.max(32.4, 8 - up), wide / (r - l + 2)) : Math.min(h / Math.max(27, 1.5 - up), w / (r - l + 1)), col = colorOf(id);
  g.translate(w / 2 - (l + r) / 2 * k, h - (big ? 6.4 : 0.8) * k); g.scale(k, k);
  if (how === 'shut') { shapes(g, wholeOf(id, { form })); g.fillStyle = look.face; g.fill(); return; }
  if (big) castTool(g, id, { form }, DIM);
  drawTool(g, id, { ...inks(col, look, look.face, how === 'on' ? 0 : 0.42), form, look: [0.6, 0.06], lid: how === 'off' ? 1 : 0, still: how === 'down' });
}).replace('<img', `<img class="${cls}"`);
const form2wide = lv => formOf(lv) > 1 ? 86 : 999;   // 다 자란 연장은 넓어서 작은 칸에서는 조금 줄여 그린다
/* 스킬 카드 그림. how: on 쓸 수 있다, off 자고 있다, dead 쓰러졌다 */
const cardPic = (id, how, form = formOf(levelOf(id) || 1), t = null) => pic('card' + id + (WEAR[id] || '') + how + form + (t ? JSON.stringify([t.arts, t.glass, t.twin]) : ''), 132, 126, g => {
  const a = ACTS[t ? t.arts[0] : id], col = t?.glass ? mix(colorOf(id), CLEAR, 0.62) : colorOf(id), on = how === 'on', s = { ...inks(col, look, look.face, on ? 0 : 0.5), form, look: [0.7, 0], lid: how === 'off' ? 1 : 0, slant: on ? 0.3 : 0, still: how === 'dead', ...(on ? a.pose : null) };
  g.scale(3, 3); g.translate(22, 34);
  if (on) a.back?.(g, s);
  for (const x of t?.twin ? [-7, 8] : [0]) {
    g.save(); g.translate((on ? a.dx : 0) + x, how === 'dead' ? -4 : 0); g.rotate(how === 'dead' ? 1.42 : on ? a.tilt : 0); if (how === 'dead') g.translate(3, 11);
    drawTool(g, id, s); g.restore();
  }
  if (on) a.front(g, s);
  /* 남의 스킬을 쓰면 그 스킬의 주인이 구석에 작게 붙는다 */
  (t?.arts || []).filter(b => b !== id).slice(0, 3).forEach((b, n) => {
    const u = headOf(b, 0), z = 11.6 / Math.max(27, 1.5 - u), [l, , r] = roomOf(b, 0);
    g.save(); g.translate(14.2, -24.6 + n * 15.4); cut(g, blob(0.5, 0.8, 8.4, 12), 'rgba(10,12,16,.5)'); cut(g, blob(0, 0, 8.2, 12), INK); cut(g, blob(0, 0, 7.1, 12), on ? PAPER : look.mark); g.translate(-(l + r) / 2 * z, 5.7); g.scale(z, z);
    drawTool(g, b, { ...inks(colorOf(b), look, look.face, on ? 0 : 0.5), form: 0, look: [0.6, 0.06], lid: how === 'off' ? 1 : 0, still: how === 'dead' }); g.restore();
  });
}).replace('<img', `<img class="${how}"`);
/* 가운데가 (0,0)이고 -10~10 크기인 작은 그림 */
const SMALL = { coin: drawCoin, tick: g => drawTick(g, 0, 0.8, 1.45, 0.12) };
for (const id in GEMS) SMALL[id] = g => { g.scale(1.2, 1.2); drawGem(g, id); };
/* 바위 틈으로 내다보는 눈. 갇힌 연장이 있는 층에 붙는다 */
SMALL.held = g => { cut(g, [-9.6, 9, -10.4, 0, -8, -7, -2.6, -9.8, 4, -9.4, 8.8, -5.6, 10.4, 1, 9.4, 9], look.edge); cut(g, [-8, 9, -8.8, 0.4, -6.6, -5.8, -2, -8, 3.4, -7.8, 7.2, -4.6, 8.8, 1, 7.8, 9], INK); drawEye(g, 0, 0.2, 5, { deep: '#3a4148', col: INK, shade: '#d8c9a2', look: [0.5, 0.2] }); for (const x of [-7.4, -0.6, 5]) cut(g, [x - 2.6, 9.6, x - 2, 5.6, x + 0.6, 4.2, x + 3, 5.8, x + 3.6, 9.6], look.mark); };
for (const k in EMBLEM) SMALL[k] = EMBLEM[k];
/* 기록과 도전장의 주인을 알리는 깃발 */
SMALL.flag = g => { cut(g, [-6.6, -9.6, -4.2, -9.8, -3.6, 9.6, -6.2, 9.6], INK); cut(g, [-4.6, -9, 9.4, -7, 4.8, -2.6, 9, 2.2, -4, 1.4], INK); cut(g, [-3.4, -7.4, 6.6, -5.9, 2.9, -2.5, 6.2, 0.6, -3, -0.1], RED); cut(g, [-3.4, -7.4, 6.6, -5.9, 5.4, -4.8, -3.3, -5.9], '#ff9a86'); };
/* 아직 아무도 안 쓴 스킬 카드. 마도서가 따라 할 스킬이 없을 때 나온다 */
SMALL.card = g => { cut(g, block(-7.4, -9, 7.4, 9.6, 2.4), INK); cut(g, block(-6, -7.6, 6, 7.6, 1.8), look.floor); drawFire(g, 0, 4.6, 0.92, 0); };
Object.assign(SMALL, THINGPIC);
/* 초월. 햇살을 두른 별이다 */
SMALL.peak = g => { const spike = (a, b, n, t = 0) => Array.from({ length: n * 2 }, (_, k) => { const r = k % 2 ? b : a, w = t + k / n * Math.PI - Math.PI / 2; return [Math.cos(w) * r, Math.sin(w) * r]; }).flat(); cut(g, spike(10.2, 8, 9, 0.1), INK); cut(g, spike(8.9, 6.7, 9, 0.1), GOLD); cut(g, spike(6.3, 2.7, 5).map((v, k) => k % 2 ? v + 0.5 : v), INK); cut(g, spike(4.9, 2, 5).map((v, k) => k % 2 ? v + 0.5 : v), PAPER); };
/* 성장 나무. 줄기에서 세 갈래가 뻗는다 */
SMALL.tree = g => { for (const [w, col] of [[4.6, INK], [2.4, '#8a6428']]) for (const p of [[0, 10, 0, -1], [0, 4, -5.6, -0.6, -5.8, -3], [0, 4, 5.6, -0.6, 5.8, -3], [0, 0, 0, -6]]) cut(g, strip(p, w), col); for (const [x, y, r, col] of [[-6, -4.4, 3.9, '#3a9430'], [6, -4.4, 3.9, '#2f64c8'], [0, -7.6, 4.3, GOLD]]) { cut(g, blob(x, y, r + 1.2, 8, 0.2), INK); cut(g, blob(x, y, r, 8, 0.2), col); cut(g, blob(x - 0.9, y - 1, r * 0.46, 6, 0.2), PAPER); } };
SMALL.spider = g => { g.scale(0.84, 0.84); drawBug(g, 'spider', { ...FOE, turn: 0.5, run: 0.2 }); };
SMALL.centipede = g => { g.scale(0.66, 0.66); g.translate(-2, 0); for (const [x, y, a] of [[-10, 7, -0.5], [-3, 3.4, -0.35]]) { g.save(); g.translate(x, y); drawBug(g, 'link', { ...FOE, turn: a, run: 0.2 }); g.restore(); } g.translate(5, 0); drawBug(g, 'centipede', { ...FOE, turn: -0.25, run: 0, bite: 0.6 }); };
for (const [id, k, x, y, turn, more] of [['beetle', 0.78, -1, 1, -0.4], ['ant', 0.84, -2, 0.6, -0.4, { bite: 0.7 }], ['fuse', 0.98, 0, 2, -0.3, { t: 0 }], ['moth', 0.76, 0, 1.4, 0], ['cricket', 0.72, -1, 1, -0.4], ['roller', 0.86, 0, 1, -0.4], ['shaman', 0.86, 0, 4, -0.35], ['kingspider', 0.6, 0, 2.6, -0.4, { bite: 0.6 }], ['kingbat', 0.5, 0, 1.6, 0], ['kingbeetle', 0.52, -1.6, 2.6, -0.45, { bite: 0.7 }]])
  SMALL[id] = g => { g.scale(k, k); g.translate(x, y); drawBug(g, id, { ...FOE, turn, run: 0.2, bite: 0.5, ...more }); };
SMALL.kinggrub = g => { g.scale(0.66, 0.66); g.translate(0, 13.4); drawGulp(g, { rise: 1, sway: 0.4, open: 0.6, fat: 1 }, grubInk(look), look); };
const small = (name, w, col = INK) => pic('small' + name + col, w, w, g => {
  g.translate(w / 2, w / 2); g.scale(w / 21, w / 21);
  SMALL[name] ? SMALL[name](g) : ICONS[name].forEach(p => cut(g, p, col));
});
const srcOf = html => html.match(/src="([^"]+)/)[1];
const cockPic = wakeful => srcOf(pic('cock' + wakeful, 48, 48, g => { g.translate(24, 45); g.scale(1.68, 1.68); drawCock(g, wakeful, PAPER, mix(PAPER, look.face, 0.35)); }));

/* 음악과 효과음 단추. 첫 화면 위쪽과 멈춤 창에 있다 */
const earPic = { tune: w => small(save.hush ? 'hush' : 'tune', w, PAPER), mute: w => small(save.mute ? 'still' : 'loud', w, PAPER) };
const ears = () => { for (const k in earPic) for (const el of document.querySelectorAll(`#${k}, [data-do=${k}]`)) { el.innerHTML = earPic[k](el.id ? 26 : 32); el.setAttribute('aria-pressed', !(k === 'tune' ? save.hush : save.mute)); } };
function ear(k) {
  if (k === 'tune') MUSIC.mute = save.hush = !save.hush; else SOUND.mute = save.mute = !save.mute;
  keep(); ears(); wake(); play('card');
}
/* 층에 맞는 굴 색을 화면 전체에 입힌다 */
const root = document.documentElement.style;
function dress(f) {
  look = f.rock ? f : caveOf(f);
  for (const k of ['rock', 'mark', 'edge', 'face', 'floor', 'lamp', 'shade']) root.setProperty('--' + k, look[k]);
  for (const k in ROLES) {
    const c = ROLES[k].color;
    root.setProperty('--' + k, c); root.setProperty(`--${k}-l`, mix(c, look.glow, 0.42)); root.setProperty(`--${k}-d`, mix(c, look.face, 0.5));
  }
  for (const el of document.querySelectorAll('[data-pic]')) el.src = srcOf(small(el.dataset.pic, +el.getAttribute('width'), el.dataset.col || PAPER));
  ears();
}

/* ================= 첫 화면과 연장통 ================= */
let mode = 'lobby', tab = 'home', sel = save.deck[0], shelf = heroOf(sel).theme;   // shelf는 연장통에 펼쳐 놓은 테마
/* 연장마다 보여 주는 막대 셋. 그림, 값, 읽어 주는 이름 */
const STATS = [['pick', h => h.mine, '캐기'], ['blade', h => h.atk / h.gap, '공격'], ['heart', h => h.hp, '체력']];
const BEST = STATS.map(([, f]) => Math.max(...CREW.map(f)));
/* 아래 메뉴 줄. 이름, 그림, 글자. 광산이 가운데에 솟아 있다. 끝없는 굴은 모드 안에 있다 */
const TABS = [['box', 'box', '연장통'], ['mode', 'grid', '모드'], ['home', 'mine', '광산'], ['duel', 'cross', '겨루기'], ['shop', 'stall', '가게']], ROOMS = [...TABS.map(t => t[0]), 'deep'];
const ORDER = Object.keys(THEMES), four = k => Object.keys(ROLES).map(r => CREW.find(h => h.theme === k && h.role === r));   // 한 테마의 넷. 캐기, 싸우기, 막기, 돕기 차례다
const textOf = (h, lv) => h.text(Math.round(skillVal(h, lv || 1) * 10) / 10);   // 스킬 설명. 숫자는 소수 첫째 자리까지만 보인다
const farOf = h => `지하 ${h.at ?? h.join}층 바위에 갇혀 있다`;
const labelOf = (h, lv) => `${h.name}, ${THEMES[h.theme].name}, ${ROLES[h.role].name}, ${lv ? `${lv}단계` : save.open.includes(h.id) ? `${priceOf(h.id)}냥이면 데려온다` : farOf(h)}, ${textOf(h, lv)}`;
/* 채워야 하는 것. 다 채운 것은 표시로 바뀌고, 그 층에 없는 것(null)은 적지 않는다 */
const goals = (ore, mon, w = 28) => [['gold', ore, '광물', '개'], ['spider', mon, '몬스터', '마리']].filter(o => o[1] !== null).map(([p, n, name, u]) => `<span class="goal" aria-label="${name} ${n ? n + u : '다 채웠다'}">${small(p, w)}${n || small('check', w - 4)}</span>`).join('');
const canPick = () => CREW.some(h => unpicked(h.id).some(k => save.gold >= CFG.bud[k]) && save.deck.includes(h.id));   // 지금 바로 열 수 있는 갈래가 있는가
function lobby() {
  const f = save.floor, now = tab === 'deep' ? 'mode' : tab, hot = { box: save.fresh.length || canPick() || prizes().length || (roomy() && save.gold >= chair()[1]), shop: save.vip && save.day !== today() };
  dress(tab === 'deep' ? layer(wellAt()) : save.rich ? LODE : f);
  $('gold').textContent = save.gold; $('vip').hidden = !save.vip;
  for (const k of ROOMS) $(k).hidden = k !== tab;
  $('go').hidden = tab !== 'home'; $('plunge').hidden = tab !== 'deep';
  $('bar').innerHTML = TABS.map(([k, p, name]) => `<button data-tab="${k}" class="${k === 'home' ? 'mid ' : ''}${k === now ? 'now' : hot[k] ? 'fresh' : ''}" ${k === now ? 'aria-current="page"' : ''}>${small(p, k === 'home' ? 42 : 30, k === now ? k === 'home' ? INK : GOLD : PAPER)}${name}</button>`).join('');
  if (tab === 'home') return porch(f);
  if (tab === 'deep') return cellar();
  if (tab === 'mode') return plaza();
  if (tab === 'duel') return arena();
  if (tab === 'shop') return market();
  const own = save.lv[sel] > 0, out = own && !save.deck.includes(sel), room = seats(), full = save.deck.length >= room, name = heroOf(sel).name;
  $('deck').className = out && full ? 'swap' : '';
  $('deck').innerHTML = Array.from({ length: CFG.deck.size }, (_, i) => {
    const id = save.deck[i], h = id && heroOf(id), off = id === sel && save.deck.length > 1;
    if (h) return `<button class="slot stone ${h.role} ${id === sel ? 'sel' : ''}" id="deck-${id}" data-id="${id}" aria-label="${out && full ? `${h.name} 빼고 ${name} 넣기` : off ? `${h.name} 빼기` : labelOf(h, save.lv[id])}">${toolPic(id)}<span class="lv">${save.lv[id]}</span>${out && full ? `<span class="put">${small('swap', 26, PAPER)}</span>` : off ? `<span class="put off">${small('minus', 20, PAPER)}</span>` : ''}</button>`;
    if (i < room) return `<button class="slot stone dark hole ${out ? 'call' : ''}" data-hole aria-label="${out ? `빈자리에 ${name} 넣기` : '빈자리. 아래에서 연장을 골라 넣는다'}">${small('add', 30, out ? GOLD : look.edge)}</button>`;
    /* 다음 자리는 그 층의 왕을 잡으면 엽전으로 산다. 앞자리부터 차례로 산다. 아직이면 자물쇠와 층이 보인다 */
    const [at, price] = CFG.seats[i - 1], open = save.top >= at, poor = i > room || save.gold < price;
    return open ? `<button class="slot stone dark sale ${poor ? 'poor' : ''}" ${i > room ? 'data-lock' : 'data-do="seat"'} aria-label="${i > room ? `앞자리를 먼저 사야 하는 자리` : '자리 하나 사기'}, ${price}냥">${small('add', 30, poor ? look.edge : GOLD)}<small>${small('coin', 16)}${price}</small></button>` : `<button class="slot stone dark shut" data-lock="${at}" aria-label="지하 ${at}층을 깨면 살 수 있는 자리">${small('lock', 24, look.edge)}<small>${at}층</small></button>`;
  }).join('');
  shelves(); info();
}
/* 광산 화면. 층 이름, 만날 것들, 목표, 시련 셋 */
function porch(f) {
  $('floor').innerHTML = `${save.rich ? LODE.name : `지하 ${f}층`}${foesOf(f).map(whoOf).map(k => `<button class="foe ${k.king ? 'king' : ''}" data-foe="${k.id}" aria-label="${k.name}, ${k.text[0]}">${small(k.id, 34)}</button>`).join('')}${heldAt(f) && !save.rich && save.epic ? `<span class="held" role="img" aria-label="갇힌 연장이 있다">${small('held', 36)}</span>` : ''}`;
  $('floor').className = ['', '', '', 'many', 'most'][Math.min(4, $('floor').childElementCount)];   // 그림이 많으면 글자를 줄여 한 줄에 다 담는다
  $('goal').innerHTML = save.rich ? `<span class="goal" aria-label="${LODE.time}초">${small('tick', 28)}${LODE.time}</span><span class="goal" aria-label="캔 만큼 번다">${small('coin', 28)}${small('coin', 28)}</span>` : goals(CFG.ore(f), CFG.mon(f) || null);
  $('up').disabled = f <= 1 || save.rich; $('down').disabled = f > save.top || save.rich;
  /* 시련. 지금 덱이 조건에 맞으면 금빛 테가 둘린다 */
  $('tries').hidden = save.top < CFG.boss || save.rich;
  $('tries').innerHTML = trialsOf(f).map((t, i) => { const done = (save.badge[f] || 0) >> i & 1; return `<button class="try ${done ? 'done' : i < 2 && TRY[t.id](t, { crew: save.deck }) ? 'fit' : ''}" aria-label="시련. ${t.text}. ${done ? '깼다' : `깨면 ${CFG.trial(f)}냥`}">${tryPic(t, 32)}${done ? small('check', 22, '#8fd97c') : `<b>${small('coin', 17)}${CFG.trial(f)}</b>`}</button>`; }).join('');
}
/* 테마의 힘. 데려가는 수만큼 불이 켜지고, 다 켜지면 칸이 금빛이 된다. 네 연장을 다 가졌으면 한 번에 데려갈 수 있다 */
const teamOf = (k, deck = save.deck) => deck.filter(id => heroOf(id).theme === k).length;
const powerOf = k => { const n = teamOf(k), on = n >= TEAM, all = !on && seats() >= TEAM && four(k).every(h => save.lv[h.id]); return `<div id="power" class="${on ? 'on' : ''}" aria-label="${THEMES[k].name} 연장 ${TEAM}개를 데려가면 ${THEMES[k].text.join(' ')}. ${on ? '켜졌다' : `지금은 ${n}개`}"><b>${THEMES[k].name}</b><span class="pips">${Array.from({ length: TEAM }, (_, i) => `<i class="${i < n ? 'lit' : ''}"></i>`).join('')}</span><p>${THEMES[k].text.join(all ? '<br>' : ' ')}</p>${all ? '<button data-do="four">넷 넣기</button>' : ''}</div>`; };
/* 이름표와 두 줄 설명. 연장통과 멈춤 창이 함께 쓴다. 첫 줄은 눌러서 쓰는 스킬, 둘째 줄은 알아서 하는 일이다 */
const tagOf = h => `<span>${h.name}</span><i>${ROLES[h.role].name}</i>`;
const tellOf = (h, all) => { const p = [0, 1, 2, 3].filter(n => taken(h.id, n)), swap = p.includes(1), rest = p.filter(n => n !== 1).map(n => GROWTH[h.id][n][0]); return `<b>${swap ? GROWTH[h.id][1][0] : textOf(h, levelOf(h.id))}</b>${(rest.length ? all ? rest : rest.slice(-1) : [h.self]).map(t => `<span>${t}</span>`).join('')}`; };

/* 테마 여섯을 옆으로 넘기는 칸. 한 테마에 풍경 하나고 그 앞에 넷이 크게 서 있다. 칸은 한 번만 짓고, 그 뒤로는 달라진 것만 고쳐 쓴다 */
function shelves() {
  const el = $('all');
  if (!el.firstChild) {
    el.innerHTML = ORDER.map(k => `<div class="page" role="tabpanel" id="page-${k}" aria-label="${THEMES[k].name}"><canvas></canvas><div>${four(k).map(h => `<button class="tool ${h.role}" id="all-${h.id}" data-id="${h.id}"></button>`).join('')}</div></div>`).join('');
    ORDER.forEach((k, i) => hang($('page-' + k).firstChild, { ...landOf(k), half: true }, () => tab === 'box' && $('tree').hidden && $('panel').hidden && Math.abs(el.scrollLeft - i * el.clientWidth) < el.clientWidth - 2));
  }
  $('themes').innerHTML = ORDER.map(k => `<button role="tab" id="theme-${k}" data-theme="${k}" aria-label="${THEMES[k].name}" aria-selected="${k === shelf}" class="${k === shelf ? 'now' : ''}${CREW.some(h => h.theme === k && save.fresh.includes(h.id)) ? ' fresh' : ''}">${small(k, 27)}</button>`).join('');
  for (const h of CREW) {
    /* sale은 바위에서 꺼냈고 엽전을 내면 데려올 수 있는 연장, near는 이제 살 수 있거나 캐러 갈 수 있는 연장이다 */
    const b = $('all-' + h.id), lv = save.lv[h.id], sale = !lv && save.open.includes(h.id), inn = save.deck.includes(h.id), at = h.at ?? h.join;
    b.className = ['tool', h.role, h.id === sel ? 'sel' : '', lv ? '' : 'shut', sale ? 'sale' : '', inn ? 'in' : '', save.fresh.includes(h.id) || (inn && unpicked(h.id).some(k => save.gold >= CFG.bud[k])) ? 'fresh' : '', !lv && (sale ? save.gold >= priceOf(h.id) : at <= save.top + 1) ? 'near' : ''].join(' ');
    b.setAttribute('aria-label', labelOf(h, lv) + (inn ? '. 데려간다' : '')); b.setAttribute('aria-pressed', h.id === sel);
    b.innerHTML = `${lv ? `<span class="lv">${lv}</span>${inn ? `<u>${small('check', 14)}</u>` : ''}` : `<small>${sale ? `${small('coin', 15)}${priceOf(h.id)}` : `${small('lock', 13, PAPER)}${at}층`}</small>`}<b>${h.name}</b>`;
  }
  $('might').innerHTML = powerOf(shelf);
}
/* 풍경 앞에 선 넷. 데려온 연장은 제 색으로 숨을 쉬고, 갇힌 연장은 그림자로만 보인다 */
let hopAt = -9;
const landOf = k => { const { land, tint, shade } = LANDS[k], th = { ...CAVES[0], face: tint, shade, glow: '#fff4d6' }; return { w: 340,
  bake: (g, w, h) => land(g, w, h, h * 0.6, 0),
  live(g, w, h, t) {
    four(k).forEach((h1, i) => {
      const id = h1.id, lv = levelOf(id), form = formOf(lv || 1), [l, , r] = roomOf(id, form), y = h - 25, z = Math.min((y - 5) / Math.max(30, 1.5 - headOf(id, form)), (w / 4 - 8) / (r - l)), x = w * (i + 0.5) / 4 - (l + r) / 2 * z, hop = id === sel ? Math.max(0, Math.sin(Math.min(1, (t - hopAt) / 0.34) * Math.PI)) * 9 : 0;
      cut(g, blob(x + 1.5, y, 7 * z * 0.62, 10, 0, 0.36), shade); g.save(); g.translate(x, y); g.scale(z, z);
      if (!lv) { shapes(g, wholeOf(id, { form })); g.fillStyle = tint; g.globalAlpha = 0.86; g.fill(); g.restore(); return; }
      const own = save.lv[id] > 0, q = calm ? 0 : t, s = { ...inks(colorOf(id), th, th.face, own ? 0 : 0.42), form, t: q + i, wind: 0.15, look: [Math.sin(q * 0.7 + i * 1.7) * 0.9, 0.06], lid: own ? Math.sin(q * 1.2 + i * 2) > 0.985 ? 1 : 0 : 1 };
      castTool(g, id, s, shade); g.translate(0, -hop / z); g.scale(1, 1 + (own ? Math.sin(q * 2.4 + i) * 0.012 : 0)); drawTool(g, id, s); g.restore();
    });
  } }; };
/* 테마 k의 칸으로 넘긴다 */
let turning = 0;
function turnTo(k, smooth) {
  const el = $('all'), x = ORDER.indexOf(k) * el.clientWidth; if (!el.clientWidth || Math.abs(el.scrollLeft - x) < 2) return;
  clearTimeout(turning); turning = setTimeout(() => { turning = 0; }, smooth && !calm ? 520 : 60); el.scrollTo({ left: x, behavior: smooth && !calm ? 'smooth' : 'instant' });
}
$('all').addEventListener('scroll', () => {
  const el = $('all'), k = ORDER[Math.round(el.scrollLeft / Math.max(1, el.clientWidth))]; if (turning || !k || k === shelf) return;
  shelf = k; shelves();
}, { passive: true });

/* 고른 연장. 스킬을 쓰는 모습을 작은 광산에서 보여 주고, 무엇을 하는 연장인지 두 줄로 적는다. 갈래를 미리 보는 곳은 성장 나무 안이다 */
function info() {
  const h = heroOf(sel), own = save.lv[h.id] > 0, lv = levelOf(h.id), price = own ? CFG.upCost(lv) : priceOf(h.id), full = own && lv >= CFG.maxLv, now = grow(Math.max(1, lv)), then = full || !own ? now : grow(lv + 1), top = grow(CFG.maxLv), need = own ? unpicked(h.id) : [];
  $('info').className = 'stone white ' + h.role;
  $('demo').setAttribute('aria-label', textOf(h, lv));
  const bars = STATS.map(([icon, f, name], i) => {
    const n = v => (f(h) / BEST[i] * v / top * 0.96 + 0.04).toFixed(3);
    return `<span role="img" aria-label="${name}">${small(icon, 23)}<i style="--n:${n(now)};--m:${n(then)}"></i></span>`;
  }).join('');
  /* 성장 나무로 가는 단추. 구슬 셋은 3, 6, 10단계다. 초록은 강화, 파랑은 교체, 금은 초월이고, 이제 고를 수 있는 것은 깜박인다 */
  const buds = [0, 1, 2].map(k => `<i class="${need.includes(k) ? 'ripe' : k > 1 ? taken(h.id, 4) ? 'top' : '' : taken(h.id, k * 2) ? 'up' : taken(h.id, k * 2 + 1) ? 'swap' : ''}"></i>`).join('');
  $('name').innerHTML = tagOf(h);
  const at = h.at ?? h.join, wait = at > save.top + 1;
  $('about').innerHTML = `<p class="tell">${tellOf(h)}</p><button class="stone dark buds" data-do="tree" aria-label="성장 나무 보기${need.length ? '. 고를 갈래가 있다' : ''}">${small('tree', 26)}<b>성장 나무</b><span>${buds}</span></button><div class="pow">${bars}</div>${full ? `<span class="btn stone max" aria-label="다 자랐다">${small('check', 30)}</span>`
    : lv && !own ? `<button class="stone btn" data-do="hire" ${save.gold < price ? 'disabled' : ''} aria-label="데려오기, ${price}냥">${small('add', 24)}${small('coin', 24)}${price}</button>`
    : own ? `<button class="stone btn ${price > 999 ? 'many' : ''}" data-do="buy" ${save.gold < price ? 'disabled' : ''} aria-label="강화하기, ${price}냥"><span class="lift">${lv}${small('go', price > 999 ? 12 : 14)}${lv + 1}</span>${small('coin', price > 999 ? 20 : 24)}${price}</button>`
    : `<button class="stone btn" data-do="seek" ${wait ? 'disabled' : ''} aria-label="${farOf(h)}. 캐러 가기">${small(wait ? 'lock' : 'pick', 24)}지하 ${at}층</button>`}`;
}
/* 첫 화면에 서 있는 연장을 누르면 연장통에서 그 연장을 보여 준다 */
$('room').addEventListener('click', e => {
  const b = sceneCv.getBoundingClientRect(), x = (e.clientX - b.left) * dpr / hall.k - hall.x, y = (e.clientY - b.top) * dpr / hall.k - hall.y, off = a => Math.hypot(a.x - x, (a.y - 13 - y) * 0.8);
  const a = [...hall.who].sort((a, b) => off(a) - off(b))[0];
  if (off(a) > 16) return;
  wake(); play('tick'); sel = a.id; shelf = heroOf(sel).theme; tab = 'box'; lobby(); fit();
});
const choose = id => { sel = id; shelf = heroOf(id).theme; hopAt = performance.now() / 1000; if (save.fresh.includes(id)) { save.fresh = save.fresh.filter(k => k !== id); keep(); } lobby(); if (tab === 'box') { stand(); turnTo(shelf, true); } };
$('deck').addEventListener('click', e => {
  const id = e.target.closest('[data-id]')?.dataset.id, out = save.lv[sel] > 0 && !save.deck.includes(sel), lock = e.target.closest('[data-lock]');
  if (e.target.closest('[data-do=seat]')) return sit(e.target.closest('[data-do=seat]'));
  if (lock) { wake(); play('no'); return shiver(lock); }
  if (e.target.closest('[data-hole]')) {
    wake(); if (!out) { play('no'); return shiver(e.target.closest('[data-hole]')); }
    save.deck.push(sel); keep(); play('seat'); choose(sel); return flare($('deck-' + sel));
  }
  if (!id) return;
  wake();
  /* 자리가 다 찼으면 연장통에서 고른 연장을 이 자리에 넣고, 이미 고른 연장을 한 번 더 누르면 뺀다 */
  if (out && save.deck.length >= seats()) { save.deck[save.deck.indexOf(id)] = sel; keep(); play('card'); choose(sel); }
  else if (id === sel && save.deck.length > 1) { save.deck = save.deck.filter(k => k !== id); keep(); play('dive'); lobby(); return; }
  else { play('tick'); choose(id); }
  $('deck-' + sel)?.focus({ preventScroll: true });
});
/* 자리를 하나 산다. 고른 연장이 밖에 있으면 그 연장이, 아니면 쉬던 연장 가운데 가장 많이 키운 것이 들어앉는다 */
function sit(b) {
  wake(); const c = chair();
  if (!roomy() || save.gold < c[1]) { play('no'); return shiver(b); }
  save.gold -= c[1]; save.seat++;
  const id = [sel, ...CREW.map(h => h.id).sort((a, b) => (save.lv[b] || 0) - (save.lv[a] || 0))].find(k => save.lv[k] && !save.deck.includes(k));
  if (id && save.deck.length < seats()) save.deck.push(id);
  keep(); play('seat'); choose(id || sel); if (id) flare($('deck-' + id));
}
/* 바위에서 꺼낸 연장을 엽전을 내고 데려온다 */
function hire() {
  const price = priceOf(sel), lv = joinLv(), form = formOf(lv);
  wake();
  if (!save.open.includes(sel) || save.gold < price) return play('no');
  save.gold -= price; save.lv[sel] = lv; save.open = save.open.filter(k => k !== sel);
  play('morph'); keep(); choose(sel);
  if (stages[0]) stages[0].shine = { id: sel, from: form, to: form, big: true, t: 0 };
  $('about').querySelector('.btn')?.focus({ preventScroll: true });
}
$('themes').addEventListener('click', e => {
  const k = e.target.closest('[data-theme]')?.dataset.theme;
  if (!k) return;
  wake(); play('tick'); shelf = k; shelves(); turnTo(k, true);
  $('theme-' + k).focus({ preventScroll: true });
});
$('all').addEventListener('click', e => {
  const id = e.target.closest('[data-id]')?.dataset.id;
  if (!id) return;
  wake(); play('tick'); choose(id);
  $('all-' + id)?.focus({ preventScroll: true });
});
/* 좌우 화살표로도 넘긴다 */
$('shelf').addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], k = d && ORDER[ORDER.indexOf(shelf) + d]; if (!k) return; e.preventDefault(); shelf = k; shelves(); turnTo(k, true); if (e.target.closest('#themes')) $('theme-' + k).focus({ preventScroll: true }); });
$('might').addEventListener('click', e => {
  if (!e.target.closest('[data-do=four]')) return;
  wake(); save.deck = four(shelf).map(h => h.id); keep(); play('power'); choose(save.deck.includes(sel) ? sel : save.deck[0]); for (const id of save.deck) flare($('deck-' + id));
});
$('about').addEventListener('click', e => {
  const on = k => e.target.closest(`[data-do=${k}]`);
  /* 갇혀 있는 층으로 데려다준다 */
  if (on('seek')) { wake(); play('tick'); save.floor = clamp(heroOf(sel).at ?? heroOf(sel).join, 1, save.top + 1); keep(); tab = 'home'; lobby(); fit(); $('enter').focus({ preventScroll: true }); return; }
  if (on('hire')) return hire();
  if (on('tree')) { wake(); play('tick'); return plant(sel); }
  if (!on('buy')) return;
  wake();
  const lv = save.lv[sel], price = CFG.upCost(lv);
  if (!lv || save.gold < price || lv >= CFG.maxLv) return play('no');
  save.gold -= price; save.lv[sel] = lv + 1;
  const from = formOf(Math.max(1, lv)), to = formOf(lv + 1);
  play(to > from ? 'morph' : 'buy'); keep(); lobby(); stand();
  if (stages[0]) stages[0].shine = { id: sel, from, to, t: 0 };
  /* 새 갈래가 열리면 겉모습이 바뀐 다음 나무를 펼쳐 준다 */
  if (to > from) { const id = sel; clearTimeout(sprout); sprout = setTimeout(() => { if (mode === 'lobby' && tab === 'box' && sel === id && $('panel').hidden && $('tree').hidden) plant(id); }, calm ? 500 : 2000); }
  if (save.deck.includes(sel)) flare($('deck-' + sel));
  $('about').querySelector('.btn')?.focus({ preventScroll: true });
});
for (const [id, d] of [['up', -1], ['down', 1]]) $(id).addEventListener('click', () => {
  save.floor = clamp(save.floor + d, 1, save.top + 1);
  wake(); play('tick'); keep(); lobby(); fit();
});
const goTab = to => { tab = to; lobby(); fit(); };
$('bar').addEventListener('click', e => {
  const to = e.target.closest('[data-tab]')?.dataset.tab;
  if (!to) return;
  wake(); play('tick'); goTab(to);
  $('bar').querySelector('.now').focus({ preventScroll: true });
});
$('ask').addEventListener('click', () => { wake(); play('tick'); guide(); });

/* ---------- 움직이는 그림을 거는 틀 ----------
   art는 { w, bake, live }다(halls.js 참고). on이 참인 동안만 그리고, 여럿이면 번갈아 그린다. 폰이 버거워하면 조금씩 덜 또렷하게 그린다 */
const hung = []; let sharp = 1, heavy = 0, beatNo = 0;
const hang = (cv, art, on) => { hung.push({ cv, art, on, W: 0, H: 0, back: null }); };
function paintHung(t, dt) {
  const list = hung.filter(f => f.on()); if (!list.length) return;
  beatNo++; heavy = clamp(heavy + (dt > 0.03 ? 1 : -0.25), 0, 60); if (heavy > 45 && sharp > 0.5) { sharp *= 0.8; heavy = 0; }
  list.forEach((f, i) => {
    f.late = (f.late || 0) + dt; if ((list.length > 1 || f.art.half) && f.back && (beatNo + i) % 2) return;
    const w0 = f.cv.offsetWidth, h0 = f.cv.offsetHeight, W1 = Math.round(w0 * dpr * sharp), H1 = Math.round(h0 * dpr * sharp); if (!W1 || !H1) return;
    const a = f.art, w = a.w, k = W1 / w, h = H1 / k, was = look; if (a.look) look = a.look();
    if (f.W !== W1 || f.H !== H1 || (a.tick && f.tick !== a.tick())) { f.cv.width = f.W = W1; f.cv.height = f.H = H1; f.tick = a.tick?.(); f.back = canvas(W1, H1); const g = f.back.getContext('2d'); g.scale(k, k); a.bake?.(g, w, h); }
    const g = f.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(f.back, 0, 0); g.setTransform(k, 0, 0, k, 0, 0); a.live(g, w, h, calm ? 0.4 : t, calm ? 0 : Math.min(0.1, f.late), k); look = was; f.late = 0;
  });
}

/* ---------- 모드 창 ----------
   끝없는 굴은 지금 할 수 있다. 빛 피하기는 컴퓨터로 하는 별도 게임이라 그 주소(CFG.light)로 보낸다. 나머지 둘은 아직 만드는 중이라 그림만 움직이고 잠겨 있다 */
const wellArt = { w: 112, look: () => caveOf(layer(wellAt())), tick: () => wellAt(), bake: (g, w, h) => { const y = h / 2 - 53; g.translate(0, y); drawWell(g, [0, -y, w, h]); }, live: (g, w, h, t) => { g.translate(0, h / 2 - 53); fallWell(g, t); } };
const MODES = [['deep', '끝없는 굴', () => wellArt], ['light', '빛 피하기', HALLS.light], ['cross', '굴 건너기', HALLS.cross], ['cart', '광차 지키기', HALLS.cart]];
function plaza() {
  const el = $('mode'), d = save.deep.now;
  if (!el.firstChild) { el.innerHTML = MODES.map(([id, name]) => { const out = id === 'light' && CFG.light; return `<${out ? `a href="${CFG.light}" target="_blank" rel="noopener"` : 'button'} data-mode="${id}"><canvas></canvas><b>${name}</b><i></i></${out ? 'a' : 'button'}>`; }).join(''); MODES.forEach(([, , art], i) => hang(el.children[i].firstChild, art(), () => tab === 'mode')); }
  MODES.forEach(([id, name], i) => {
    const b = el.children[i], light = id === 'light', open = id === 'deep' || (light && !!CFG.light), say = light ? '컴퓨터로 하는 게임' : open ? d ? `지하 ${d.floor}층 이어 하기` : save.deep.best ? `가장 깊이 지하 ${save.deep.best}층` : '문이 열리면 바로 아래층' : '만드는 중';
    b.className = open ? '' : 'shut'; b.setAttribute('aria-label', `${name}. ${say}`); b.lastChild.innerHTML = open ? say : small('lock', 15, look.edge) + say;
  });
}
$('mode').addEventListener('click', e => {
  const b = e.target.closest('[data-mode]'), k = b?.dataset.mode; if (!k) return; wake();
  if (k === 'deep') { play('tick'); return goTab('deep'); }
  if (b.href) return play('tick');
  play('no'); shiver(b);
});
$('back').addEventListener('click', () => { wake(); play('tick'); goTab('mode'); });
/* 첫 화면 가운데의 방. 광산과 똑같은 굴에 데려갈 연장들이 서 있고, 닭은 자고 있다 */
const ROOM = ['#######', '#.....#', '.......'];
const sceneCv = $('scene'), sg = sceneCv.getContext('2d');
let back = canvas(1, 1), hall = null;
function build(box) {
  const w = box.width, h = box.height;
  back = canvas(w * dpr, h * dpr);
  const g = back.getContext('2d'), inn = $(tab === 'deep' ? 'pit' : 'room').getBoundingClientRect(), home = tab === 'home';
  if (tab === 'deep') {
    const k = Math.min(w / 112, inn.height / 70), x = w / k / 2 - 56, y = (inn.top - box.top + inn.height / 2) / k - 51;
    hall = { k: k * dpr, x, y, well: true }; g.scale(k * dpr, k * dpr); g.translate(x, y); return drawWell(g, [-x, -y, w / k, h / k]);
  }
  const k = home ? Math.max(1, Math.min(w / 92, inn.height / 58)) : w / 112, x = w / k / 2 - 56, y = home ? (inn.top - box.top + inn.height / 2) / k - 21 : 0;
  hall = home ? { k: k * dpr, x, y } : null;
  g.scale(k * dpr, k * dpr); g.translate(x, y);
  const all = [-x, -y, w / k, h / k];
  if (!home) return drawRock(g, look, all);
  drawCave(g, 7, 3, (c, r) => ROOM[r][c] === '.', look, all);
  drawVeins(g, [[1, 0], [2, 0], [3, 0]], (c, r) => !r && { 1: 'copper', 2: 'copper', 3: 'gold' }[c] || '', look, { face: () => true });
}
function scene(t) {
  const g = sg;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(back, 0, 0);
  if (!hall) return;
  if (calm) t = 0.4;
  g.setTransform(hall.k, 0, 0, hall.k, hall.x * hall.k, hall.y * hall.k);
  if (hall.well) return fallWell(g, t);
  /* 잠든 닭. 숨을 쉬며 조금씩 부푼다 */
  g.save(); g.translate(84, 12); g.scale(0.72, 0.72 * (1 + Math.sin(t * 1.6) * 0.03));
  cut(g, [-8, 0, 12, -0.4, 21, 3.4, 4, 4.6], look.face); drawCock(g, 0, PAPER, mix(PAPER, look.face, 0.35)); g.restore();
  /* 넷이면 앞줄과 뒷줄로 나눠 선다. 다 자란 연장은 넓으니 조금 줄여 가운데로 모은다 */
  const team = save.epic ? crewOf(save.floor) : TALE.deck, n = team.length, many = n > 3, big = id => formOf(save.epic ? save.lv[id] : TALE.lv), wide = many && team.some(id => big(id) > 2), k = wide ? 0.78 : many ? 0.88 : 0.98;
  hall.who = team.map((id, i) => {
    const face = i > (n - 1) / 2 ? -1 : 1, q = Math.sin(t * 0.8 + i * 2.1) > 0.25 && !calm ? Math.abs(Math.sin(t * 5.2 + i)) : 0;
    return { id, face, up: q * 2, x: 56 + (i - (n - 1) / 2) * (wide ? 18.4 : many ? 84 / n : 27), y: many ? (i % 2 ? 33 : 47) : 40 + (i % 2 ? 4 : 0), sy: q ? 0.95 + q * 0.09 : 1 + Math.sin(t * 2.4 + i) * 0.012, s: { ...inks(colorOf(id), look), form: big(id), t: t + i, wind: 0.15, flip: face < 0, look: [Math.sin(t * 0.6 + i * 1.7) * 0.9, 0.08], lid: Math.sin(t * 1.2 + i * 2) > 0.985 ? 1 : 0 } };
  }).sort((a, b) => a.y - b.y);
  /* 한 테마로 넷을 채웠으면 그 테마의 깃발이 서 있다 */
  const power = rally(team);
  if (power) {
    g.save(); g.translate(17, 27); cut(g, blob(1.5, 0.6, 4.4, 8, 0, 0.4), DIM); cut(g, [-1.2, 0, -1.4, -31, 1.2, -31.4, 1.4, 0], '#7a4a22'); cut(g, [-1.2, 0, -1.4, -31, -0.2, -31.2, 0, 0], '#b97a3c'); cut(g, blob(0, -32, 2.2, 7), GOLD);
    const w = i => Math.sin(t * 2.6 - i * 0.9) * (i * 0.42), up = [], lo = []; for (let i = 0; i <= 4; i++) { up.push(1.2 + i * 5, -29.6 + w(i)); lo.unshift(1.2 + i * 5 + (i === 4 ? -3 : 0), -12.6 + w(i) + (i === 4 ? 1.4 : 0)); }
    const cloth = [...up, 17.4, -21 + w(4), ...lo]; cut(g, cloth, INK, 0.8, 1.1); cut(g, cloth, GOLD); g.translate(9.4, -21 + w(2)); g.scale(0.68, 0.68); SMALL[power](g); g.restore();
  }
  for (const b of hall.who) { g.save(); g.translate(b.x + b.up * SUN[0], b.y + b.up * SUN[1]); g.scale(k, k * b.sy); castTool(g, b.id, b.s, DIM); g.restore(); cut(g, TREAD, DIM, b.x, b.y, k); }
  for (const a of hall.who) { g.save(); g.translate(a.x, a.y - a.up); g.scale(a.face * k * (2 - a.sy), k * a.sy); drawTool(g, a.id, a.s); g.restore(); }
}

/* 끝없는 굴의 첫 화면. 바닥에 난 문 속에 아래층이 보이고, 그 바닥에 또 문이 열려 있다. 연장들이 끝없이 뛰어든다 */
const wellAt = () => save.deep.now?.floor || Math.max(1, save.deep.best);
const WELL = { x: 56, y: 54, w: 27, h: 25 };
function drawWell(g, all) {
  const n = wellAt(), i = CAVES.indexOf(look), [a, b, c] = [0, 1, 2].map(k => CAVES[(i + k) % CAVES.length]), { x, y, w, h } = WELL, plate = ['#98a4ad', '#59626c', '#22262c'];
  const gate = (x, y, w, h, inside) => {
    cut(g, block(x - w - 2, y - h - 2, x + w + 2, y + h + 3, 3), '#0b0d10');
    for (const s of [-1, 1]) { const l = Math.min(x + s * (w + 1), x + s * (w + 13)), r = l + 12; cut(g, block(l + 1.4, y - h + 1.6, r + 1.4, y + h + 4, 1.6), 'rgba(20,18,10,.27)'); cut(g, block(l, y - h, r, y + h + 2.6, 1.6), plate[2]); cut(g, block(l, y - h, r, y + h, 1.6), plate[1]); cut(g, block(l + 0.6, y - h, r - 0.6, y - h + 1.8, 0.8), plate[0]); for (const [p, q] of [[3, 5], [9, 5], [3, -5], [9, -5]]) cut(g, blob(l + p, q > 0 ? y - h + q : y + h + q, 1, 6), plate[2]); }
    g.save(); trace(g, block(x - w, y - h, x + w, y + h, 2)); g.clip(); inside(); cut(g, [x - w, y - h, x + w, y - h, x + w, y - h + 4, x - w, y - h + 5], 'rgba(5,8,12,.55)'); g.restore();
  };
  drawCave(g, 7, 40, (c, r) => r > 0, a, all);
  gate(x, y, w, h, () => {
    g.save(); g.translate(x, y); g.scale(0.62, 0.62); drawCave(g, 40, 40, (c, r) => r > 0, b, [-60, -60, 120, 120]); g.translate(-72, -44); drawCave(g, 9, 20, (c, r) => r > 1 && c > 0 && c < 8, b, [0, 0, 144, 110]);
    gate(72, 49, 19, 16, () => { g.save(); g.translate(72, 49); g.scale(0.6, 0.6); drawCave(g, 40, 40, () => true, c, [-60, -60, 120, 120]); cut(g, block(-20, -11, 20, 22, 3), '#0b0d10'); cut(g, block(-17, -8, 17, 19, 2), '#05070b'); g.restore(); });
    g.restore();
    gusts(g, [[x - 18, y - 22, x - 16, y - 10, 1.8], [x + 18, y - 20, x + 16, y - 8, 1.8], [x - 8, y - 24, x - 7, y - 16, 1.6]], 'rgba(255,246,224,.8)');
    carve(g, n + 1, x - 20.6, y - 9, 8.6, PAPER, INK);
  });
  carve(g, n, x - 40, y - 27, 13, PAPER, a.face); g.save(); trace(g, block(x - 11, y - 9, x + 11, y + 13, 1)); g.clip(); carve(g, n + 2, x - 6.6, y - 3.4, 5.4, PAPER, INK); g.restore();
}
function fallWell(g, t) {
  const { x, y, w, h } = WELL, all = [...save.deck, ...CFG.deck.start, 'bomber', 'healer', 'angel'].filter((id, n, a) => a.indexOf(id) === n), s = (id, n, o) => ({ ...inks(colorOf(id), look), form: 0, t: t + n, wind: 0.4, ...o });
  g.save(); trace(g, block(x - w, y - h, x + w, y + h, 2)); g.clip();
  for (let n = 0; n < 3; n++) {
    const v = t * 0.34 + n / 3, q = v % 1, id = all[(Math.floor(v) * 3 + n) % all.length], k = 0.92 * 0.15 ** q, side = [-1, 1, 0.3][n];
    g.save(); if (q > 0.62) { trace(g, block(x - 11.6, y - 7, x + 11.6, y + 12.8, 1)); g.clip(); }
    g.globalAlpha = Math.min(1, q * 12, (1 - q) * 8); g.translate(x + side * 13 * (1 - q) ** 1.6, y - 13 * (1 - q) + 7 * q + 6 * k); g.rotate(side * (0.3 + q * 2.4)); g.scale(k, k); g.translate(0, 8); drawTool(g, id, s(id, n, { look: [0, 1], joy: q < 0.5 })); g.restore();
  }
  g.restore();
  /* 가장자리에 서서 내려다보는 둘 */
  for (const [id, a, b, face, n] of [[all[0], x - 35, y + 15, 1, 0], [all[1], x + 38, y - 14, -1, 1.4]]) {
    const o = s(id, n, { look: [0.7, 0.8], lid: Math.sin(t * 1.2 + n * 2) > 0.985 ? 1 : 0, flip: face < 0 }), q = 1 + Math.sin(t * 2.4 + n) * 0.012;
    g.save(); g.translate(a, b); g.scale(0.94, 0.94 * q); castTool(g, id, o, DIM); g.rotate(face * 0.16); g.scale(face, 1); drawTool(g, id, o); g.restore();
  }
}

/* ================= 층 만들기 =================
   큰 광산도 작은 그림 속 광산(움직이는 그림)도 같은 규칙으로 움직이므로, 지금 다룰 판(run)과 그려 넣을 창(win)을 바꿔 끼며 쓴다 */
let run = null, win = null, W = 8, H = 9, N = W * H;   // W와 H는 지금 굴의 칸 수. 둘레 벽까지 센다
const main = { cv: $('map'), g: $('map').getContext('2d', { alpha: false }), d: 1, k: 3, x: 0, y: 0, w: 0, h: 0, roof: 0 };
const enter = (r, v) => { run = r; win = v; if (r) { W = r.W; H = r.H; N = W * H; CFG.size = r.size; } };
const inside = (r, v, f) => { const a = run, b = win; enter(r, v); try { f(); } finally { enter(a, b); } };
const tierOf = f => Math.min(CFG.wide, MAPS.findLastIndex(m => f >= m.from));   // 몇 번째 크기의 굴인가
const SIZES = [CFG.size, { tool: 0.86, bug: 0.94 }];   // 연장과 몬스터를 그리는 크기. 가장 넓은 굴에서는 조금 크게 그려야 보인다

const at = (c, r) => c < 0 || r < 0 || c >= W || r >= H ? BED : run.kind[r * W + c];
const POST = 5;   // 물건이 서 있는 칸. 바닥처럼 그리지만 지나갈 수도 캘 수도 없다
const solid = (c, r) => at(c, r) !== FLOOR, plain = (c, r) => at(c, r) === FLOOR || at(c, r) === POST;
const cellOf = u => clamp(Math.floor(u.y / T), 0, H - 1) * W + clamp(Math.floor(u.x / T), 0, W - 1);
const midOf = i => ({ x: (i % W + 0.5) * T, y: ((i / W | 0) + 0.5) * T });
const cells = f => { const a = []; for (let i = 0; i < N; i++) if (f(i)) a.push(i); return a; };

/* 고른 갈래를 붙인다. 끝없는 굴의 연장과 바위에서 막 꺼낸 연장에게는 붙이지 않는다 */
const budded = (u, buds) => { u.buds = buds; u.apex = !!buds?.[4]; for (let n = 0; n < 4; n++) if (bud(u, n)?.cool) u.full *= bud(u, n).cool; u.cool = u.full * 0.3; return u; };
const born = (id, lv, form = formOf(lv)) => {
  const h = heroOf(id), g = grow(lv), full = coolOf(h, lv);
  return {
    id, h, lv, form, x: 0, y: 0, r: 6, hp: h.hp * g, max: h.hp * g, atk: h.atk * g, mine: h.mine * g, heal: (h.heal || 0) * g, speed: h.speed, val: skillVal(h, lv),
    full, cool: full * 0.3, think: rnd(0, 0.3), path: [], go: [0, 0], foe: null, pal: null, ore: -1, spot: -1, swing: 0, act: '', aim: 0,
    arts: [id], vals: { [id]: skillVal(h, lv) }, boost: 1, queue: [], size: 1, ripe: 0, last: 0, back: 0,   /* 끝없는 굴의 카드가 바꾸는 것: 가진 스킬들과 그 값, 이어서 쓸 스킬, 몸 크기 */
    down: false, away: 0, trip: false, rush: 0, taunt: 0, spin: 0, flash: 0, moving: false, free: false, air: !!h.air, halo: 0, grace: 0, sunk: 0, jail: null,
    buds: null, apex: false, brisk: 3, more: 0, sharp: 0, pep: 0, fast: 1, brawn: 0, strong: 1, glory: 1, dip: 0, blow: 0, rounds: 6, shell: 0, shellT: 0, block: 0, tall: 0, drip: null, store: null, scorch: null,   /* 성장 나무의 갈래가 쓰는 것 */
    tired: 0, tired0: 1, vow: null, want: 0,   /* 손으로 캐기: 남은 쉬는 시간과 처음의 쉬는 시간, 쉬고 나서 날아갈 쪽, 공중에서 받아 둔 스킬 */
    /* 아래는 그림에만 쓴다 */
    squat: 0, zing: 0, face: 1, t: rnd(0, 9), gait: 0, work: 0, glow: 0, joy: 0, snap: 0, duck: 0, tag: 0, wind: 0, turn: 0, up: 0, fell: 0, eye: [0.5, 0], blink: rnd(1, 4),
  };
};
/* 굴에 맞는 색을 입힌다 */
const suit = u => { if (u.rider) suit(u.rider); const c = u.frail ? mix(ROLES[u.h.role].color, CLEAR, 0.7) : ROLES[u.h.role].color; return Object.assign(u, { skin: { ...inks(c, run.th), bald: !run.toy }, hurt: inks(mix(c, PAPER, 0.55), run.th), cold: inks(mix(c, run.th.face, 0.42), run.th), top: headOf(u.id, u.form) + (u.rider ? headOf(u.rider.id, u.form) * RIDE - 2 : 0) }); };
/* 작은 덱은 덱에 없는 일을 나눠 맡는다 */
function lend() {
  const n = run.crew.length - 1, no = r => !n || !run.heroes.some(u => u.h.role === r), dig = no('dig'), hit = no('fight');
  for (const u of run.heroes) { const g = grow(u.lv); if (dig) u.mine = Math.max(u.mine, (LEND.mine[n] || 0) * g); if (hit) u.atk = Math.max(u.atk, (LEND.hit[n] || 0) * u.h.gap * g); }
}
/* 처음 내려가는 앞의 세 층인가(config.js의 ROAD). 그동안은 꺼낸 친구가 자리와 상관없이 다 함께 간다 */
const onRoad = f => f <= ROAD && f > save.top && !save.rich, crewOf = f => onRoad(f) ? CREW.filter(h => h.join !== undefined && save.lv[h.id]).map(h => h.id) : [...save.deck];
/* 새 판. show는 움직이는 그림이 정해 준 판이고, dive는 끝없는 굴을 내려가는 중인 한 사람의 모든 것이다 */
const newRun = (f = save.floor, show = null, dive = null, tale = null) => dive ? withDice(luck(dive.seed, f, 1), () => layout(f, null, dive)) : layout(f, show, null, tale);
/* tale은 맨 처음의 20초다(config.js의 TALE) */
function layout(f, show, dive, tale) {
  const road = !show && !dive && !tale && onRoad(f), team = tale ? tale.deck : crewOf(f), rich = !show && !dive && !tale && save.rich; if (rich) { save.rich = false; save.lode = 0; }
  const law = dive ? lawOf(dive) : tale || CFG, tier = tierOf(f), full = rich ? LODE.time : tale ? tale.time : show || dive ? CFG.time : CFG.timeOf(f);
  const m = show ? show.map : tale ? tale.map : pickOne(MAPS[tier].maps), w = m[0].length + 2, h = m.length + 2, n = w * h, zero = () => new Float32Array(n);
  enter({
    W: w, H: h, sides: [1, -1, w, -w], toy: !!show, floor: f, th: rich || show?.rich ? LODE : tale ? CAVES[tale.cave] : caveOf(dive ? layer(f) : f), clock: 0, past: 0, time: show?.time || dive?.time || full, most: full, rich, late: false, size: SIZES[!show && tier > 1 ? 1 : 0], crew: show || dive ? [] : team, small: !show && !dive && team.length < CFG.deck.size, solo: !show && !dive && team.length === 1, road, slip: road && f < ROAD, fall: !!dive, lull: false, sack: null, fell: 0,
    law, dive, tale, cards: dive ? new Set(dive.cards) : null, roll: dive ? luck(dive.seed, f, 2) : Math.random, lap: 0, pets: [], nails: [], falls: [], flung: [], echoes: [], maw: null, next: 0, tally: 0, hunted: 0, creep: 1.5, gold: 0, ore: {}, kills: 0, used: 0,
    kind: new Uint8Array(n).fill(BED), what: new Array(n).fill(null), hp: zero(), max: zero(), jolt: zero(), loose: zero(), pits: [],
    need: show || tale ? { ore: 99, mon: 99, ...show?.need } : { ore: law.ore(f), mon: law.mon(f) }, got: { ore: 0, mon: 0 },
    heroes: show ? show.deck.map(id => budded(born(id, 1, show.form ?? formOf(save.lv[id] || 1)), show.buds?.[id])) : dive ? withDice(Math.random, () => crew(dive)) : tale ? team.map(id => Object.assign(born(id, tale.lv), { cool: 0 })) : team.map(id => budded(born(id, save.lv[id]), growOf(id, save.lv[id]))),
    mon: [], pack: show || rich ? 0 : law.pack(f), wave: 0, last: false, nextAt: law.first, door: -1, burst: [], boss: show || rich || tale ? null : kingOf(f), cast: show || rich || tale ? [] : dive ? wildOf(dive.seed, f) : castOf(f), turn: 0, nests: [], drops: [], spree: 0, spreeT: 0,
    shots: [], trips: [], later: [], bits: [], notes: [], rings: [], loot: [], scraps: [], halves: [], balls: [], globs: [], webs: [], blazes: [], wisps: [],
    things: [], rays: [], bangs: [], fires: [], rifts: [], bolts: [], pages: [], smites: [], holy: null, recent: null, before: null, again: [],
    tosses: [], pyres: [], burns: new Map(), rails: [], blades: [], riders: [], ghosts: [], cuts: [], spears: [], sweeps: [], decoy: null, twist: null, shears: null, storm: null, still: 0, stop: 0, ward: 0, safe: 0, brawl: 0, wild: 1, quick: 0, rapid: 1, brittle: 1, thaw: 0, jump: 0, tops: 0,   /* 성장 나무의 갈래와 초월이 쓰는 것 */
    sift: null, forts: [], rims: [], slugs: [], sights: [], tunes: [], star: null, train: null, cuffs: 0, cuffs0: 0, chests: [], took: 0,   /* 서부와 해적 연장이 쓰는 것 */
    power: null, zest: 0, mana: 0, badge: 0,
    marks: [], picked: 0, pull: null, drag: null, pops: [], beat: 0, chain: 0, link: 0, best: 0, poise: CFG.hand.lull[1],   /* 손으로 캐기: 찍어 둔 광물, 잡은 연장, 긋고 있는 손가락, 튀어 오르는 숫자, 잇달아 캔 수와 남은 시간, 겨눌 때 늦출 수 있는 시간 */
    look: 0, aimed: false, nudged: false, hatch: null, cage: null, freed: '', hide: 0, sweep: null, frozen: 0, thud: { p: 0, at: -9 }, slow: 0, gust: 0, nap: 0, intro: show ? 1 : 0, wide: null, end: null, focus: null, beam: null, hint: null, finger: null, card: null,
  }, show ? show.view : main);
  if (rich) for (const u of run.heroes) if (!RICHES.has(u.id)) u.apex = false;
  if (run.small) lend();
  if (!show) lens();
  if (!show && !dive && !rich && !tale && f >= GRUB.from && !run.boss) run.nests = GRUB.when(f).map(v => rnd(...v));
  if (!show && !dive && !rich && !tale && f >= JAIL.from && !run.boss) run.drops = JAIL.when(f).map(v => rnd(...v));
  if (dive && !run.boss) for (const [k, to] of [['grub', 'nests'], ['jail', 'drops']]) if (f >= law[k].from && dice() < law[k].odds) run[to] = [rnd(...law[k].when)];
  /* 지도 하나를 골라 좌우나 위아래로 뒤집는다 */
  const still = !!show || !!tale, turnX = !still && dice() < 0.5, turnY = !still && dice() < 0.5, veins = {}, stand = [];
  /* 굴 한가운데에는 문이 누워 있다. 문에 걸리는 바위는 치우고, 거기 있던 광물은 아래에서 다른 바위에 묻는다 */
  const plate = (!still && !rich) || show?.hatch ? hatchOf(run.need.ore) : null, mid = { x: W * T / 2, y: H * T / 2 + 3 };
  const under = i => !!plate && Math.abs(midOf(i).x - mid.x) < T / 2 + plate.w + RIM + 2.5 && midOf(i).y + T / 2 + WALL + 2 > mid.y - plate.h - RIM && midOf(i).y - T / 2 - 2 < mid.y + plate.h + RIM;
  for (let r = 0; r < H - 2; r++) for (let c = 0; c < W - 2; c++) {
    const i = (r + 1) * W + c + 1, was = m[turnY ? H - 3 - r : r][turnX ? W - 3 - c : c], ch = under(i) && !/[1-9]/.test(was) ? '.' : was;
    run.kind[i] = ch === '#' || /[a-z]/.test(ch) ? ROCK : FLOOR;
    if (/[a-z]/.test(ch)) (veins[ch] = veins[ch] || []).push(i);
    if (ch === 'P' && (show || rich || run.need.mon)) run.pits.push(i);   // 몬스터가 없는 층에는 구멍도 없다
    if (/[1-9]/.test(ch)) stand[ch - 1] = i;
  }
  const open = stand.filter(i => i !== undefined);
  if (rich) {
    /* 황금굴은 연장이 선 자리만 빼고 온통 금이다 */
    const lump = (id, hp, gold) => ({ ...ORES.find(o => o.id === id), hp, gold }), gold = lump('gold', LODE.hp(f), LODE.gold(f)), gem = lump('diamond', LODE.hp(f) * 1.5, LODE.gold(f) * LODE.gem[1]), all = cells(i => run.kind[i] !== BED && !open.includes(i));
    for (const i of all) { run.kind[i] = ORE; run.what[i] = Math.random() < LODE.gem[0] ? gem : gold; }
    run.pits = []; run.need = { ore: all.length, mon: 0 };
  }
  /* 구멍이 그려져 있지 않으면 연장들에게서도 서로에게서도 먼 바닥에 뚫는다 */
  if (!run.pits.length && !show && !rich && run.need.mon) for (let k = Math.min(4, 2 + tier); k > 0; k--) {
    const from = [...open, ...run.pits].map(midOf), gap = new Map(cells(i => run.kind[i] === FLOOR && !open.includes(i) && !run.pits.includes(i) && !under(i)).map(i => [i, Math.min(...from.map(p => far(midOf(i), p))) + rnd(0, 6)]));
    run.pits.push([...gap.keys()].sort((a, b) => gap.get(b) - gap.get(a))[0]);
  }
  if (has('onepit')) run.pits.length = 1;
  /* 줄기마다 광물 하나를 정해 목표 수에 여분을 더한 만큼만 채운다. 지도에 줄기가 모자라면 아무 바위에나 묻는다 */
  let left = still ? 99 : run.need.ore + law.extraOre;
  const bury = (i, o) => { if (left > 0 && run.kind[i] === ROCK) { run.kind[i] = ORE; run.what[i] = o; left--; } };
  if (still) for (const ch in veins) for (const i of veins[ch]) bury(i, ORES.find(o => o.id === (show || tale).ores[ch]));
  else if (!rich) {
    for (const v of shuffle(Object.values(veins))) { const o = draw1(ORES, f); for (const i of v) bury(i, o); }
    for (const i of shuffle([...Array(N).keys()])) if (left > 0) bury(i, draw1(ORES, f));
    run.need.ore = Math.min(run.need.ore, run.kind.filter(k => k === ORE).length);
  }
  if (plate) run.hatch = { ...mid, need: run.need.ore, fill: [], clasp: run.need.mon ? 4 : 0, open: 0, shine: 0, wink: [], under: new Set(cells(under)) };
  for (let i = 0; i < N; i++) run.hp[i] = run.max[i] = (run.kind[i] === ORE ? run.what[i].hp : law.rock) * (show ? 1 : law.rockHp(f));
  /* 막기와 싸우기가 앞자리에 선다 */
  const rank = { guard: 0, fight: 1, dig: 2, help: 3 };
  (show ? run.heroes : [...run.heroes].sort((a, b) => rank[a.h.role] - rank[b.h.role])).forEach((u, k) => {
    const p = midOf(open[k % open.length]);
    Object.assign(suit(u), { x: p.x, y: p.y, face: p.x > W * T / 2 ? -1 : 1 });
  });
  const who = show ? show.held : dive || rich || tale ? null : heldAt(f)?.id;
  if (who) trap(who);
  run.lull = road && f === 1 && !!run.cage;   // 첫 층의 몬스터는 친구를 꺼낸 다음에 나온다
  if (show) for (const id in show.things) strew(id, show.things[id]); else if (!rich && !tale) { const id = thingAt(dive ? layer(f) : f); if (id) { strew(id); if (!dive && f < CFG.boss && !save.seen.includes(id)) save.seen.push(id); } }
  run.power = show ? show.power : rally([...new Set(run.heroes.map(u => u.id))]);
  drawMap();
  if (show) return;
  if (dive) withDice(Math.random, () => { for (const id of dive.cards) if (CARDS[id].kind === 'tame') adopt(id, run.hatch.x + rnd(-6, 6), run.hatch.y + rnd(-4, 4)); });
  /* 처음 가 보는 넓은 굴이면 둘레가 무너지며 넓어진다 */
  if (tale) return say('다 자란 연장 넷이 캐고 싸운다');
  if (!dive && !rich && tierOf(f) && MAPS[tierOf(f)].from === f && f > save.top) { const old = MAPS[tierOf(f) - 1].maps[0]; widen(old[0].length + 2, old.length + 2); }
  save.pending = 0; keep();
  if (rich) say(LODE.name, LODE.text[0]); else say(`지하 ${f}층`, `광물 ${run.need.ore}개`, ...(run.need.mon ? [`몬스터 ${run.need.mon}마리`] : []));
}

/* 연장을 바위 하나에 가둔다. 앞이 트이고 둘레가 막힌 바위 가운데, 연장들에게서 조금 떨어지고 몬스터 구멍에서는 먼 곳을 고른다 */
const heldAt = f => CREW.find(h => (h.at ?? h.join) === f && !levelOf(h.id));
function trap(id) {
  const wall = i => run.kind[i] === ROCK || run.kind[i] === BED, score = i => {
    const p = midOf(i), home = Math.min(...run.heroes.map(u => far(u, p))), pit = Math.min(99, ...run.pits.map(j => far(midOf(j), p)));
    return -Math.abs(home - 44) - (pit < 34 ? 60 : 0) - (wall(i - W) ? 0 : 40) - (wall(i - 1) ? 0 : 14) - (wall(i + 1) ? 0 : 14) - (i < 2 * W ? 16 : 0) - (run.kind[i] === ORE ? 24 : 0) + rnd(0, 10);
  };
  const list = cells(i => (run.kind[i] === ROCK || run.kind[i] === ORE) && run.kind[i + W] === FLOOR && !run.pits.includes(i + W)).map(i => [score(i), i]).sort((a, b) => b[0] - a[0]);
  if (!list.length) return;
  const i = list[0][1], j = pickOne(cells(j => run.kind[j] === ROCK && j !== i && run.sides.some(d => run.kind[j + d] === FLOOR || run.kind[j + d] === ORE)));
  /* 광물 자리에 가두면 그 광물은 다른 바위로 옮긴다 */
  if (run.kind[i] === ORE && j !== undefined) { run.kind[j] = ORE; run.what[j] = run.what[i]; run.hp[j] = run.max[j] = run.hp[i]; }
  run.what[i] = null;
  run.kind[i] = CAGE; run.hp[i] = run.max[i] = run.toy ? 20 : CFG.cage(run.floor);
  run.cage = { i, id, call: false, t: 0, s: inks(colorOf(id), run.th), eye: [0, 0.3] };
}
/* 갇힌 연장을 누르면 캐는 연장들이 하던 일을 놓고 달려간다 */
function poke() {
  const c = run.cage;
  if (!c || c.call) return;
  c.call = true; c.t = 0; if (!run.marks.includes(c.i)) run.marks.unshift(c.i);
  if (!run.toy && !save.poke) { save.poke = 1; keep(); }
  play('mark'); for (const u of run.heroes) u.think = 0;
}
/* 꺼냈다. 카드가 하나 늘어 바로 스킬을 쓸 수 있다. 앞 세 층의 친구는 그 자리에서 식구가 되고, 새 연장은 이번 판만 그냥 함께 싸운 뒤 연장통에서 살 수 있게 된다. 판을 지더라도 그대로다 */
function free(i) {
  const { id } = run.cage, p = midOf(i), team = run.heroes, lv = CFG.join(team.reduce((n, u) => n + u.lv, 0) / team.length), u = suit(born(id, lv)), to = midOf(i + W);
  run.cage = null; run.freed = id;
  Object.assign(u, { x: p.x, y: p.y, cool: 0, glow: 1.6, joy: 1.9, tag: TAG[0], face: p.x > W * T / 2 ? -1 : 1 });
  team.push(u);
  chips(p.x, p.y, [run.th.rock, run.th.edge, run.th.face, PAPER], 26, 130);
  for (let n = 0; n < 2; n++) ring(p.x, p.y, 34 + n * 16, n ? PAPER : GOLD, 0.45, n * 0.08);
  leap(u, { x: to.x, y: to.y + 2 }, () => { ring(u.x, u.y, 18, u.skin.lit); chips(u.x, u.y, dirt(), 8, 60); }, 0, 0.4);
  run.slow = 0.35; thud(0.7); play('free'); say(`${eul(u.h.name)} 캐냈다`);
  if (run.toy) return;
  /* 캐낸 연장까지 한 테마 넷이 되면 그 자리에서 힘이 켜진다 */
  const was = run.power; run.power = rally(team.map(w => w.id));
  if (run.power && !was) later(1.2, () => { run.badge = 1.8; play('power'); say(`${THEMES[run.power].name}의 힘이 켜졌다`); });
  if (heroOf(id).join !== undefined) { save.lv[id] = lv; if (save.deck.length < seats()) save.deck.push(id); } else save.open.push(id);
  save.fresh.push(id); keep();
  if (run.lull) { run.lull = false; run.nextAt = CFG.peek + 0.5; }
  $('hand').insertAdjacentHTML('beforeend', cardOf(id, lv)); $('hand').style.setProperty('--of', run.heroes.length); if (run.heroes.length < 4) $('hand').dataset.n = run.heroes.length; flare($('hand-' + id));
}

/* 굴과 가만히 있는 광물은 한 번 그려 두고, 달라진 칸 둘레만 다시 그린다. 맞고 있는 광물은 흔들리고 줄어들므로 매번 따로 그리다가, 잠잠해지면(loose) 줄어든 모습 그대로 다시 박아 둔다 */
const oreId = (c, r) => at(c, r) === ORE ? run.what[r * W + c].id : '';
const looseOre = (c, r) => at(c, r) === ORE && run.loose[r * W + c] > 0;
const restOf = i => lumpsLeft(run.what[i].id, run.hp[i] / run.max[i]);
const wearOf = i => 1 - run.hp[i] / run.max[i];   // 얼마나 캤는가(0~1)
const lookOf = i => restOf(i) * 10 + cracksOf(wearOf(i));   // 모습이 달라졌는지 견줄 때 쓴다
const wearAt = (c, r) => wearOf(r * W + c);
const drawOres = (g, list, holes) => drawVeins(g, list, oreId, run.th, { holes, wear: wearAt, left: (c, r) => restOf(r * W + c), sway: (c, r) => { const i = r * W + c, j = run.jolt[i]; return j > 0 && !calm ? Math.sin(j * 80) * (restOf(i) > 1 ? 1.2 : 2) : 0; } });
function drawGround(g, box) {
  drawCave(g, W, H, plain, run.th, box);
  const o = run.hatch;
  if (o) { const { w, h } = hatchOf(o.need); if (box[0] < o.x + w + 6 && box[0] + box[2] > o.x - w - 6 && box[1] < o.y + h + 6 && box[1] + box[3] > o.y - h - 6) drawHatch(g, { ...o, open: 0 }, run.th); }
  for (const i of run.pits) { const p = midOf(i); drawPit(g, p.x, p.y + 3.4, run.th); }
  const list = cells(i => { const c = i % W, r = i / W | 0; return run.kind[i] === ORE && (c + 1.5) * T > box[0] && (c - 0.5) * T < box[0] + box[2] && (r + 1.5) * T > box[1] && (r - 0.5) * T < box[1] + box[3]; }).map(i => [i % W, i / W | 0]);
  drawVeins(g, list, oreId, run.th, { face: (c, r) => plain(c, r + 1), wear: wearAt, left: (c, r) => looseOre(c, r) ? 0 : restOf(r * W + c), joint: (c, r, down) => !looseOre(c, r) && !looseOre(down ? c : c + 1, down ? r + 1 : r) });
}
function drawMap() {
  run.map = canvas(win.cv.width, win.cv.height);
  const g = run.mg = run.map.getContext('2d'), k = win.k * win.d;
  g.scale(k, k); g.translate(win.x, win.y);
  drawGround(g, [-win.x, -win.y, win.w, win.h]);
}
const repaint = i => redraw([i % W * T - 20, (i / W | 0) * T - 20, T + 40, T + 40]);
function redraw(box) {
  const g = run.mg, k = win.k * win.d, x = Math.round((box[0] + win.x + 1) * k), y = Math.round((box[1] + win.y + 1) * k);
  /* 이음매가 비치지 않게 화소에 딱 맞춰 자른다 */
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x, y, Math.round((box[2] - 2) * k), Math.round((box[3] - 2) * k)); g.clip();
  g.setTransform(k, 0, 0, k, win.x * k, win.y * k); drawGround(g, box); g.restore();
}

/* ================= 굴마다 누르는 물건 =================
   굴마다 한 가지씩 있다(config.js의 THINGS). 안 눌러도 이길 수 있지만 몬스터가 모였을 때 누르면 크게 남는다. 하나마다 한 번씩만 쓴다.
   얼음은 바닥에 깔리고, 나머지는 벽 앞이나 바위 하나가 빠진 자리(POST)에 서 있어서 원래 있던 길을 막지 않는다 */
const thingAt = f => Object.keys(THINGS).find(id => CAVES[THINGS[id].cave] === caveOf(f) && f >= THINGS[id].from) || '';
/* 점 p가 a와 b를 잇는 금에서 얼마나 떨어져 있는가 */
const aside = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, q = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p.x - a.x - dx * q, p.y - a.y - dy * q); };
/* 둥근 바위가 구를 길. i에서 d쪽으로 벽이나 광물이 나올 때까지의 칸들이다. 바위는 부수고 지나간다 */
const rollWay = (i, d) => { const l = []; for (let j = i + d; run.kind[j] === FLOOR || run.kind[j] === ROCK; j += d) l.push(j); return l; };
/* 물건을 놓는다. spots는 시범 그림에서만 쓰는 정해진 자리다 */
function strew(id, spots) {
  const k = THINGS[id], lie = id === 'ice', o = run.hatch, door = o && hatchOf(o.need), list = run.things;
  if (id === 'lamp') run.dark = true;
  /* d는 둥근 바위가 구를 쪽이다. 오른쪽 1, 왼쪽 -1, 아래 W */
  const put = (i, p = midOf(i), d = 0) => {
    if (!lie) { run.kind[i] = POST; run.what[i] = null; }
    list.push({ id, k, i, post: !lie, x: p.x, y: p.y + (lie ? 0 : 5), d, way: d === W ? [0, 1] : [d, 0], lane: [], used: false, t: 0, on: 0, show: 0, shine: 0, seed: list.length * 3.1 });
  };
  if (spots) { for (const [c, r, d] of spots) put(cellAt(c, r), undefined, d); return; }
  const floor = cells(i => run.kind[i] === FLOOR), near = (p, r) => floor.reduce((n, j) => n + (far(midOf(j), p) < r ? 1 : 0), 0), jail = run.cage && midOf(run.cage.i);
  const mate = p => Math.min(90, ...list.map(v => far(v, p))), pit = p => Math.min(99, ...run.pits.map(j => far(midOf(j), p)));
  if (lie) {
    /* 문을 가리지 않는 자리인가 */
    const clear = p => !o || Math.abs(p.x - o.x) > door.w + 15 || p.y - 17 > o.y + door.h || p.y + 17 < o.y - door.h;
    /* 몬스터가 튀어나오는 구멍 바로 앞에 놓는다. 튀어나오는 순간을 노리면 한 떼를 다 잡는다. 벽을 되도록 덮지 않는 쪽을 고른다 */
    const cover = p => { let n = 0; for (let a = 0; a < 12; a++) for (const q of [0.5, 0.95]) if (at(Math.floor((p.x + Math.cos(a * 0.5236) * k.r * q) / T), Math.floor((p.y + Math.sin(a * 0.5236) * k.r * q * SQUASH) / T)) === FLOOR) n++; return n / 24; };
    const best = run.pits.map(i => {
      const c = midOf(i), way = Math.atan2(H * T / 2 - c.y, W * T / 2 - c.x); let top = null;
      for (const d of [8, 12, 16]) for (const t of [0, 0.4, -0.4, 0.8, -0.8]) { const p = { x: c.x + Math.cos(way + t) * d, y: c.y + Math.sin(way + t) * d }, s = cover(p) - Math.abs(t) * 0.08 - Math.abs(d - 11) * 0.012; if (clear(p) && (!top || s > top.s)) top = { ...p, s, i }; }
      return top;
    }).filter(p => p && p.s > 0.5);
    for (const p of shuffle(best)) if (list.length < k.many && mate(p) > 40) put(p.i, p);
    return;
  }
  /* 서 있는 물건은 지나갈 수 없다. 길이 끊기는 자리에는 놓지 않는다. 연장이 파고 갈 길과 몬스터가 파고 올 길을 따로 본다 */
  const flood = pass => { const from = cellOf(run.heroes[0]), seen = new Set([from]); for (const i of seen) for (const d of run.sides) if (!seen.has(i + d) && pass(run.kind[i + d])) seen.add(i + d); return seen.size; };
  const ways = [k => k !== BED && k !== POST && k !== undefined, k => k === FLOOR || k === ROCK], safe = i => { const old = run.kind[i], was = ways.map(flood); run.kind[i] = POST; const now = ways.map(flood); run.kind[i] = old; return now.every((n, j) => n >= was[j] - 1); };
  if (id === 'boulder') {
    /* 뒤가 막히고 앞이 트인 자리에 괴어 둔다. 바닥이 길고 몬스터 구멍 곁을 지나는 길일수록 좋다. 위쪽의 광물이나 갇힌 친구를 가리는 자리와, 갇힌 친구를 들이받을 길은 뺀다. 위로 구르면 쐐기가 바위 뒤에 숨으므로 그쪽도 뺀다 */
    const all = [], soft = i => run.kind[i] === FLOOR || run.kind[i] === ROCK;
    for (const i of cells(i => soft(i) && !o?.under.has(i) && !run.pits.includes(i) && run.kind[i - W] !== ORE && run.kind[i - W] !== CAGE && !run.heroes.some(u => far(u, midOf(i)) < 12))) for (const d of [1, -1, W]) {
      if (run.kind[i - d] === FLOOR || run.kind[i + d] !== FLOOR) continue;
      const l = rollWay(i, d), open = l.filter(j => run.kind[j] === FLOOR).length, a = midOf(i), b = midOf(l.at(-1)); if (open < 3 || run.kind[l.at(-1) + d] === CAGE) continue;
      all.push({ i, d, l, s: open + run.pits.filter(j => aside(midOf(j), a, b) < 18).length * 2.4 - (l.length - open) * 0.6 + rnd(0, 2) });
    }
    /* 두 바위의 길은 되도록 겹치지 않는다 */
    const past = new Set();
    for (let n = 0; n < k.many; n++) { const v = all.filter(v => run.kind[v.i] !== POST && !past.has(v.i) && mate(midOf(v.i)) > 30 && v.l.filter(j => past.has(j)).length < 2 && safe(v.i)).sort((a, b) => b.s - a.s)[0]; if (v) { put(v.i, undefined, v.d); for (const j of [v.i, ...v.l]) past.add(j); } }
    return;
  }
  /* 앞이 트인 바위 자리가 먼저다. 모자라면 벽에 붙은 바닥에 세운다 */
  const set = i => run.kind[i] === ROCK && run.kind[i + W] === FLOOR && !run.pits.includes(i + W), nook = i => run.kind[i] === FLOOR && !o?.under.has(i) && pit(midOf(i)) > 20 && !run.heroes.some(u => far(u, midOf(i)) < 12) && run.sides.some(d => run.kind[i + d] === BED || run.kind[i + d] === ROCK);
  const wall = shuffle(cells(i => set(i) || nook(i)));
  if (id === 'crystal') {
    /* 셋을 이은 금이 바닥을 가장 많이 지나가는 자리를 고른다 */
    const all = wall.filter(safe).sort((a, b) => set(b) - set(a)).slice(0, 15), on = new Map(), key = (a, b) => a < b ? a * 999 + b : b * 999 + a; let best = null, top = 0;
    const line = (a, b) => { const q = key(a, b); if (!on.has(q)) on.set(q, floor.filter(j => aside(midOf(j), midOf(a), midOf(b)) < 9)); return on.get(q); };
    for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) for (let c = b + 1; c < all.length; c++) {
      const l = [all[a], all[b], all[c]], [p, q, r] = l.map(midOf), least = Math.min(far(p, q), far(q, r), far(r, p)); if (least < 40) continue;
      let s = least * 0.06; for (const j of new Set([...line(l[0], l[1]), ...line(l[1], l[2]), ...line(l[2], l[0])])) s += pit(midOf(j)) < 24 ? 5 : 1; if (s > top) { top = s; best = l; }
    }
    for (const i of best || []) if (safe(i)) put(i);
    return;
  }
  const veins = ores().map(midOf), base = new Map(wall.map(i => { const p = midOf(i); return [i, (id === 'keg' ? veins.filter(q => far(q, p) < 27).length * 2.4 + near(p, 33) * 0.7 + (pit(p) < 30 ? 26 : 0) : near(p, 48) * 0.7 + (pit(p) < 44 ? 9 : 0)) + (set(i) ? 9 : 0) + rnd(0, 7)]; }));
  for (let n = 0; n < k.many; n++) { const i = wall.filter(i => run.kind[i] !== POST && mate(midOf(i)) > 34 && safe(i)).sort((a, b) => base.get(b) + mate(midOf(b)) * 0.5 - base.get(a) - mate(midOf(a)) * 0.5)[0]; if (i !== undefined) put(i); }
}
/* 수정 셋을 한 바퀴 도는 금들 */
const loopOf = o => { const all = run.things.filter(v => v.id === 'crystal'), n = all.indexOf(o), l = all.map((_, j) => all[(n + j) % all.length]); return l.map((a, j) => [a, l[(j + 1) % l.length]]).slice(0, l.length > 2 ? 3 : 1); };
const inRay = (m, [a, b], k) => aside({ x: m.x, y: m.y - 3 }, { x: a.x, y: a.y - 8 }, { x: b.x, y: b.y - 8 }) < k.r + m.k.size * 0.6;
/* 바위가 굴러갈 길 위에 있는가 */
const inLane = (m, o, wide) => { const [c, s] = o.way, dx = m.x - o.x, dy = m.y - o.y + 4, far = dx * c + dy * s; return far > -6 && far < o.lane.length * T + 6 && Math.abs(dx * s - dy * c) < wide; };
/* 물건을 지금 누르면 다칠 몬스터 */
const caught = o => foes().filter(m => o.id === 'boulder' ? inLane(m, o, o.k.r + m.k.size * 0.4) : o.id === 'crystal' ? loopOf(o).some(l => inRay(m, l, o.k)) : !(o.id === 'ice' && (m.fly || m.k === GRUB)) && Math.hypot(m.x - o.x, (m.y - o.y) / SQUASH) < o.k.r + m.k.size * 0.5);
const smash = (m, k, from) => hurtMon(m, m.k.king ? m.max * k.king : k.pow ? MONS[0].hp * (run.toy ? 1 : run.law.monHp(run.floor)) * k.pow : m.max * 99, from);
/* 그 자리에 서 있던 연장은 알아서 비킨다 */
function clearOut(o) {
  for (const u of run.heroes) if (able(u) && Math.hypot(u.x - o.x, (u.y - o.y) / SQUASH) < o.k.r + 3) {
    const i = cells(i => run.kind[i] === FLOOR && Math.hypot(midOf(i).x - o.x, (midOf(i).y - o.y) / SQUASH) > o.k.r + 5).sort((a, b) => far(midOf(a), u) - far(midOf(b), u))[0]; if (i !== undefined) leap(u, midOf(i), null, 0, 0.24);
  }
}
function touch(o) {
  if (!run || run.end || o.used) return false;
  if (!run.toy && !save.did.includes(o.id)) { save.did.push(o.id); keep(); }
  o.used = true; o.t = 0; run.touched = (run.touched || 0) + 1; run.caught = (run.caught || 0) + caught(o).length; TOUCH[o.id](o);
  return true;
}
const TOUCH = {
  /* 쐐기가 튕겨 나간다. 길에 서 있던 연장은 옆으로 비킨다 */
  boulder(o) {
    const [c, s] = o.way; o.lane = rollWay(o.i, o.d); Object.assign(o, { x0: o.x, y0: o.y, v: 0, roll: 0, hit: new Set() }); run.kind[o.i] = FLOOR;
    play('wedge'); chips(o.x + c * 9, o.y + s * 5, PINE, 9, 90);
    const way = new Set([o.i, ...o.lane]), off = cells(i => run.kind[i] === FLOOR && !way.has(i)).map(midOf);
    for (const u of run.heroes) if (able(u) && inLane(u, o, o.k.r + 5)) { const p = off.sort((a, b) => far(a, u) - far(b, u))[0]; if (p) leap(u, p, null, 0, 0.24); }
  },
  ice(o) { o.wet = new Set(); play('splash'); thud(0.35); clearOut(o); chips(o.x, o.y - 2, ['#f5fdff', '#a9dbe9', PAPER], 22, 110); ring(o.x, o.y, o.k.r + 9, '#cdeef6', 0.4); ring(o.x, o.y, o.k.r + 18, PAPER, 0.5, 0.07); drown(o); },
  keg() { play('fuse'); },
  lamp(o) { play('flare'); ring(o.x, o.y - 8, o.k.r, GOLD, 0.4); for (const m of caught(o)) { m.daze = o.k.stun * (m.k.king ? 0.5 : 1); m.swing = Math.max(m.swing || 0, 0.3); } },
  crystal(o) {
    const k = o.k; o.shine = 1;
    loopOf(o).forEach((l, j) => later(j * 0.1, () => { run.rays.push({ x0: l[0].x, y0: l[0].y - 12, x1: l[1].x, y1: l[1].y - 12, t: 0 }); l[1].shine = 1; play('ray', j); chips(l[1].x, l[1].y - 12, ['#f6c8ff', '#d77ae6', PAPER], 6, 90); for (const m of foes()) if (inRay(m, l, k)) smash(m, k); }));
  },
};
/* 열린 구멍에 들어온 몬스터가 빠진다 */
function drown(o) {
  for (const m of caught(o)) if (!o.wet.has(m)) { o.wet.add(m); chips(m.x, m.y - 2, ['#7fc4d8', '#cdeef6'], 9, 90); if (o.t > 0.1) play('splat'); smash(m, o.k); if (m.hp > 0) { m.daze = o.k.hold; m.path = []; } }
}
const wetAt = (x, y) => run.things.some(o => o.wet && o.t < o.k.open - 0.4 && Math.hypot(x - o.x, (y - o.y) / SQUASH) < o.k.r - 3);
/* 바위가 굴러간다. 길 위의 몬스터를 하나씩 깔아뭉개고, 바위는 부수고 지나가고, 벽이나 광물이나 다른 물건에 부딪치면 부서진다 */
function rollBy(o, dt) {
  const k = o.k, [c, s] = o.way, th = run.th; if (o.t < 0.1) return;
  if (!o.v) play('tumble');
  o.v = Math.min(k.speed, o.v + k.push * dt); const v = o.v * dt; o.x += c * v; o.y += s * v; o.roll += v / BALL;
  if (Math.random() < dt * 44) chips(o.x - c * 6, o.y + 1, dirt(), 1, 50);
  for (const m of foes()) if (!o.hit.has(m) && Math.hypot(m.x - o.x, (m.y - o.y + 4) / SQUASH) < k.r + m.k.size * 0.5) { o.hit.add(m); smash(m, k); if (m.hp > 0) { if (m.k.king) m.daze = 1; else if (m.k !== GRUB) m.flat = 1.5; m.path = []; } play('flat'); }
  const j = cellOf({ x: o.x + c * 9, y: o.y - 5 + s * 9 }), what = run.kind[j];
  if (what === FLOOR) return;
  if (what === ROCK) { hitTile(j, 9999); o.v *= 0.75; return; }
  Object.assign(o, { gone: true, down: true, t: 0 });
  if (what === ORE || what === CAGE) for (const i of cells(i => (run.kind[i] === ORE || run.kind[i] === CAGE) && far(midOf(i), midOf(j)) < T * 1.2)) hitTile(i, run.max[i] * (run.kind[i] === ORE ? k.ore : 0.3));
  if (what === POST) { const v = run.things.find(v => v.i === j && !v.used); if (v) touch(v); }
  chips(o.x, o.y - 5, [th.rock, th.edge, th.face, LEAF, '#e9c983'], 30, 140); for (let n = 0; n < 2; n++) ring(o.x, o.y, k.r + 10 + n * 12, n ? th.edge : PAPER, 0.4, n * 0.06);
  thud(0.85); play('slam');
}
/* 화약통이 터졌다. 둘레의 바위가 부서지고 가까운 화약통에 불이 옮는다 */
function goOff(o) {
  const k = o.k; o.gone = true; run.kind[o.i] = FLOOR; repaint(o.i);
  for (const i of cells(i => (run.kind[i] === ROCK || run.kind[i] === ORE || run.kind[i] === CAGE) && far(midOf(i), o) < k.dig)) hitTile(i, run.kind[i] === ROCK ? 9999 : run.max[i] * (run.kind[i] === ORE ? k.ore : 0.3));
  for (const m of caught(o)) { const d = far(m, o) || 1; smash(m, k); if (m.hp > 0 && !m.k.king && m.k !== GRUB) { m.kt = 0.16; m.kx = (m.x - o.x) / d * 120; m.ky = (m.y - o.y) / d * 120; } }
  run.bangs.push({ x: o.x, y: o.y - 8, r: k.r + 3, t: 0 }); chips(o.x, o.y - 6, [PAPER, GOLD, '#e0481e', INK], 28, 150); thud(0.75); play('boom');
  for (const v of run.things) if (v.id === 'keg' && !v.used && far(v, o) < k.r + 30) { touch(v); v.t = k.fuse - 0.2; }
}
function stepThings(dt) {
  for (const o of run.things) {
    o.shine = Math.max(0, o.shine - dt * 2.4);
    if (o.used) {
      o.t += dt;
      if (o.id === 'boulder' && !o.down) rollBy(o, dt);
      if (o.id === 'keg' && !o.gone && o.t >= o.k.fuse) goOff(o);
      if (o.wet && o.t < o.k.open - 0.4) drown(o);
      o.show = 0; continue;
    }
    if (o.id === 'boulder') o.lane = rollWay(o.i, o.d);
    /* 둘 넘게 모였거나 왕이 들어왔으면 지금 누르면 좋다고 알린다 */
    const list = caught(o); o.on = list.reduce((n, m) => n + (m.k.king ? 3 : 1), 0);
    o.show = clamp(o.show + (o.on > 1 ? dt * 6 : -dt * 4), 0, 1);
    if (o.post && o.id !== 'keg' && o.show > 0.5 && o.shine <= 0 && Math.random() < dt * 5) o.shine = 1;
  }
  for (const o of run.rays) o.t += dt / 0.42; for (const o of run.bangs) o.t += dt / 0.5;
  run.rays = run.rays.filter(o => o.t < 1); run.bangs = run.bangs.filter(o => o.t < 1);
}
/* 얼음은 바닥에만 깔린다. 벽과 벽의 앞면에는 그려지지 않게 오려 낸다 */
function floorOnly(g, o) {
  g.beginPath();
  for (let i = 0; i < N; i++) if ((run.kind[i] === FLOOR || run.kind[i] === POST) && Math.abs(midOf(i).x - o.x) < 34 && Math.abs(midOf(i).y - o.y) < 30) { const x = i % W * T, y = (i / W | 0) * T, up = run.kind[i - W] === FLOOR || run.kind[i - W] === POST ? 0 : WALL; g.rect(x, y + up, T + 0.4, T - up + 0.4); }
  g.clip();
}
/* 바닥에 깔리는 것: 바위가 구를 길과 부서진 조각, 얼음 */
function drawFlat(g, o) {
  const t = calm ? 0 : run.clock, r = o.k.r;
  if (o.id === 'boulder') { if (o.down) { if (o.t < 1.6) drawRubble(g, o.x, o.y - 2, o.t / 1.6, run.th); } else if (!o.used && !run.end) drawRut(g, o.x, o.y - 3, o.way, o.lane.map(j => run.kind[j] === FLOOR && !run.hatch?.under.has(j)), o.show, t); return; }
  if (!o.used) { g.save(); floorOnly(g, o); drawThin(g, o.x, o.y, r); g.restore(); for (const i of run.pits) { const p = midOf(i); if (Math.hypot(p.x - o.x, p.y - o.y) < r + 6) drawPit(g, p.x, p.y + 3.4, run.th); } }
  else { const q = Math.min(1, o.t / 0.12, Math.max(0, o.k.open - o.t) / 0.5); g.save(); floorOnly(g, o); cut(g, blob(o.x, o.y, r - 1, 12, 0.4, SQUASH), mix(run.th.floor, '#f5fdff', 0.6)); if (q > 0) drawWater(g, o.x, o.y, r, q, t); g.restore(); if (q <= 0) for (const i of run.pits) { const p = midOf(i); if (Math.hypot(p.x - o.x, p.y - o.y) < r + 6) drawPit(g, p.x, p.y + 3.4, run.th); } if (o.t < o.k.open) drawFloes(g, o.x, o.y, r, Math.min(1, o.t / 0.3)); }
  if (!o.used) drawReach(g, o.x, o.y, r + 2, o.show, t);
}
const castPost = (g, o) => o.id === 'crystal' ? castCrystal(g, o.x, o.y, DIM) : o.id === 'boulder' ? cut(g, blob(o.x + 4, o.y + 0.6, 10.6, 11, 0.2, 0.5), DIM) : castKeg(g, o.x, o.y, DIM);
function drawPost(g, o) {
  const t = calm ? 0 : run.clock;
  if (o.id === 'boulder') {
    /* 지금 누르면 좋을 때는 쐐기가 들썩인다 */
    const [c, s] = o.way, shake = !o.used && o.show > 0.4 && !calm ? Math.sin(t * 34) * 0.5 : 0, wedge = () => { if (!o.used) drawWedge(g, o.x + shake * c, o.y + shake * s, o.way, 0, t); };
    if (o.v > 60) for (const [a, w] of [[-6, 26], [0, 36], [6, 24]]) { const x = o.x - c * 7 - s * a, y = o.y - 8 - s * 9 + Math.abs(c) * a; cut(g, nick(x, y, x - c * w * o.v / 215, y - s * w * o.v / 215, 2), PAPER); }
    if (!s) wedge(); drawStone(g, o.x + shake * 0.3, o.y, BALL, run.th, o.roll || 0, Math.atan2(s, c)); if (s) wedge(); return;
  }
  if (o.id === 'keg') { if (!o.used) drawReach(g, o.x, o.y - 4, o.k.r, o.show, t); drawKeg(g, o.x, o.y, run.th, o.used ? clamp(o.t / o.k.fuse, 0.02, 1) : 0, run.clock); }
  else if (o.id === 'lamp') { drawLamp(g, o.x, o.y, o.used, t); if (o.shine > 0) drawGlint(g, o.x, o.y - 8, 7 * Math.sin(o.shine * Math.PI), GOLD); }
  else drawCrystal(g, o.x, o.y, o.used, Math.sin(o.shine * Math.PI));
}
/* 연장과 몬스터 위에 그리는 것: 튕겨 나간 쐐기, 튀는 빛, 터지는 불 */
function drawOver(g) {
  const t = calm ? 0 : run.clock;
  for (const o of run.things) if (o.id === 'boulder' && o.used && !o.down && o.t < 0.5) drawWedge(g, o.x0, o.y0, o.way, o.t / 0.5, t);
  for (const o of run.rays) drawRay(g, o.x0, o.y0, o.x1, o.y1, o.t);
  for (const o of run.bangs) drawBang(g, o.x, o.y, o.r, o.t);
}
/* 어지러운 몬스터의 머리 위에서 도는 별 */
function drawDaze(g) {
  const t = calm ? 0 : run.clock;
  for (const m of run.mon) if (m.daze > 0 && m.hp > 0 && !m.fling && !(m.mire > 0)) for (let n = 0; n < 3; n++) { const a = t * 5 + n * 2.1, k = m.k.king ? 1.7 : 1, x = m.x + Math.cos(a) * 6 * k, y = m.y - (m.fly ? 12 : 0) - m.k.size - 4 + Math.sin(a) * 2 * k; drawGlint(g, x, y, 3.4 * k, INK); drawGlint(g, x, y, 2.6 * k, '#ffe58c'); }
}
/* 숯굴의 어둠. 연장 둘레와 켜 둔 등불 둘레만 보이고, 어둠 속에서는 몬스터의 눈만 보인다. 시간을 다투는 것(눈 뜬 구멍, 밤벌레, 덮칠 길)은 언제나 보인다 */
function drawNight(g) {
  const list = [], end = run.end, deep = 0.84 * clamp(run.time / CFG.warn, 0.35, 1) * (end ? Math.max(0, 1 - end.past / 0.5) : 1), add = (x, y, r) => list.push([x, y, r]);
  if (run.hatch) add(run.hatch.x, run.hatch.y, 25);
  for (const u of run.heroes) if (showing(u)) add(u.x, u.y - 6 - (u.up || 0) * 0.6, u.down ? 16 : 31);
  for (const o of run.things) if (o.used) add(o.x, o.y - 6, o.k.r * ease(o.t / 0.24)); else add(o.x, o.y - 7, 8);
  for (const m of run.mon) { if (m.k === GRUB || m.k.gulp || m.k === JAIL) add(m.x, m.y - 6, 17); else if (m.k.king) add(m.x, m.y, 27); if (m.st === 'aim' && m.lane) { const l = m.lane, x0 = l.x0 ?? m.x, y0 = l.y0 ?? m.y, x1 = l.x1 ?? l.x, y1 = l.y1 ?? l.y; for (let n = 0; n < 5; n++) add(x0 + (x1 - x0) * n / 4, y0 + (y1 - y0) * n / 4, 14); } }
  for (const m of run.mon) if (m.st === 'swell') add(m.x, m.y, m.k.blast * 0.92); else if (m.st === 'pop' && m.under) add(m.x, m.y, 20);
  for (const b of run.balls) add(b.x, b.y - 4, 15);
  for (const b of run.blazes) add(b.x, b.y, 18);
  if (run.door >= 0) { const p = midOf(run.door); add(p.x, p.y + 3, 17); }
  if (run.holy) for (const o of run.holy.spots) add(o.x, o.y, o.r + 8);
  for (const o of run.pyres) add(o.x, o.y, o.r + 6);
  if (run.decoy) add(run.decoy.x, run.decoy.y - 6, 24);
  for (const o of run.trips) if (o.kind === 'dragon' && o.gush > 0.05) add(o.tx, o.ty, 26);
  drawMurk(g, win, list, deep);
  if (deep < 0.3) return;
  for (const m of run.mon) if (m.hp > 0 && !m.under && !m.gem && m.k !== GRUB && !m.k.gulp && m.k !== JAIL && m.rise <= 0 && !list.some(([x, y, r]) => Math.hypot(m.x - x, m.y - y) < r - 3)) {
    const c = Math.cos(m.turn), s = Math.sin(m.turn), x = m.x + c * m.k.size * 0.6, y = m.y - (m.fly ? 11 : 1) + s * m.k.size * 0.5; for (const d of [-1.9, 1.9]) cut(g, blob(x - s * d, y + c * d * 0.8, 1.35, 6), '#ff4a3d');
  }
}

/* ================= 길 찾기 ================= */
/* 그 몸으로 각 칸까지 몇 초 걸리는지 잰다. 막힌 칸은 부수는 시간까지 넣는다.
   몬스터는 광물을 부수지 못한다(부수면 목표를 못 채우는 판이 생긴다) */
const cost = new Float32Array(200), prev = new Int16Array(200), seen = new Uint8Array(200), busy = new Float32Array(200);
const here = u => !u.down && u.away <= 0 && !u.trip;   // 바닥에 서 있는 연장인가
const able = u => here(u) && !u.jail;                   // 갇히지도 않아서 스스로 움직일 수 있는가
function scout(u) {
  const pace = T / (u.speed * hurry(u)), dig = u.mine * dash(u), s = cellOf(u);
  cost.fill(1e9); prev.fill(-1); seen.fill(0); busy.fill(0);
  /* 다른 연장이 서 있는 칸은 돌아간다. 몸이 겹치면 누가 누군지 안 보인다 */
  if (!u.k) { for (const v of run.heroes) if (v !== u && here(v)) busy[cellOf(v)] += v.moving ? 0.35 : 1.1; for (const b of run.blazes) busy[cellOf(b)] += 0.9; }   // 불도 돌아간다
  cost[s] = 0;
  for (;;) {
    let i = -1, b = 1e8;
    for (let j = 0; j < N; j++) if (!seen[j] && cost[j] < b) { b = cost[j]; i = j; }
    if (i < 0) return;
    seen[i] = 1;
    for (const d of run.sides) {
      const j = i + d, k = run.kind[j];
      if (k === BED || k === POST || k === undefined || seen[j] || (k === ORE && u.k) || (k === CAGE && !u.free)) continue;
      const v = b + pace + busy[j] + (k === FLOOR || (u.air && k !== CAGE) || (u.big && k === ROCK) ? 0 : run.hp[j] / dig);
      if (v < cost[j]) { cost[j] = v; prev[j] = i; }
    }
  }
}
const route = i => { const p = []; while (i >= 0 && prev[i] >= 0) { p.push(i); i = prev[i]; } return p.reverse(); };

/* 벽에 막히며 걷기 */
const BODY = 3.4;
/* 뛰거나 달려서 내린 자리는 벽에 딱 붙어 있을 수 있다. 몸이 벽에 걸쳐 있으면 제 칸 안으로 조금씩 빼내고 true를 준다 */
function unpin(u, wall) {
  let x = 0, y = 0;
  if (wall(u.x, u.y)) {
    const i = cellOf(u), out = run.sides.map(d => midOf(i + d)).filter(p => !wall(p.x, p.y)).sort((a, b) => far(a, u) - far(b, u))[0];
    if (out) { x = out.x - u.x; y = out.y - u.y; }
  } else for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const cx = u.x + a * BODY, cy = u.y + b * BODY;
    if (!wall(cx, cy)) continue;
    const ox = a > 0 ? cx % T : T - cx % T, oy = b > 0 ? cy % T : T - cy % T, side = wall(cx, u.y), end = wall(u.x, cy);
    if (side || (!end && ox < oy)) x = -a * (ox + 0.01); else y = -b * (oy + 0.01);
    if (side && end) y = -b * (oy + 0.01);
  }
  u.x += clamp(x, -0.9, 0.9); u.y += clamp(y, -0.9, 0.9);
  return !!(x || y);
}
function walk(u, dx, dy) {
  const wall = (x, y) => u.fly || u.air ? at(Math.floor(x / T), Math.floor(y / T)) === BED : solid(Math.floor(x / T), Math.floor(y / T));
  if (!u.k && !u.air && run.things.length && wetAt(u.x + dx, u.y + dy) && !wetAt(u.x, u.y)) return;   /* 연장은 열린 구멍 앞에서 멈춘다 */
  if (unpin(u, wall)) return;
  if (dx) {
    const x = u.x + dx, e = x + Math.sign(dx) * BODY;
    if (!wall(e, u.y - BODY) && !wall(e, u.y + BODY)) u.x = x;
    else if (!wall(u.x, u.y)) u.x = dx > 0 ? Math.min(x, Math.floor(e / T) * T - BODY - 0.01) : Math.max(x, (Math.floor(e / T) + 1) * T + BODY + 0.01);
  }
  if (dy) {
    const y = u.y + dy, e = y + Math.sign(dy) * BODY;
    if (!wall(u.x - BODY, e) && !wall(u.x + BODY, e)) u.y = y;
    else if (!wall(u.x, u.y)) u.y = dy > 0 ? Math.min(y, Math.floor(e / T) * T - BODY - 0.01) : Math.max(y, (Math.floor(e / T) + 1) * T + BODY + 0.01);
  }
}
/* 정해 둔 길을 따라간다. 앞이 막혀 있으면 부순다 */
const CHIP = 0.36, paceOf = u => u.k ? CHIP : CFG.hand.pace;   // 몬스터가 파는 간격, 연장이 알아서 캐는 간격
const awake = () => has('rooster') && run.time < PLAY.rooster.at;   // 닭이 눈떴다(카드)
const lively = u => u.k ? 1 : (run.zest > 0 ? POWER.zest.fast : 1) * (awake() ? PLAY.rooster.fast : 1) * (u.pep > 0 ? u.fast : 1);   // 조선의 힘이나 성장 나무의 갈래로 신이 났다
const dash = u => u.rush > 0 ? u.brisk : 1;   // 몇 배로 캐는 중인가
const hurry = u => (u.rush > 0 ? 1 + (u.brisk - 1) * 0.3 : 1) * lively(u) * (u.web || 1) * (u.lame > 0 ? u.limp : 1);   // 곡괭이는 빨리 캐는 동안 걸음도 빠르다
function follow(u, dt) {
  const i = u.path[0];
  if (i === undefined) return;
  const p = midOf(i), dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy), now = cellOf(u);
  if (run.kind[i] === FLOOR || u.fly || (u.air && i !== u.ore)) {
    if (d < 2.5) { u.path.shift(); return; }
    /* 같은 쪽으로 가는 동료가 바로 앞에 있으면 천천히 뒤따른다 */
    const near = !u.k && run.heroes.some(w => w !== u && here(w) && w.moving && far(u, w) < 19 && (w.x - u.x) * dx + (w.y - u.y) * dy > 0 && w.go[0] * dx + w.go[1] * dy > 0);
    const v = Math.min(d, u.speed * hurry(u) * dt * (near ? 0.4 : 1));
    u.moving = true; u.go = [dx, dy];
    if (Math.abs(dx) > 2) u.face = Math.sign(dx);
    walk(u, dx / d * v, dy / d * v);
    return;
  }
  if (!run.sides.includes(i - now)) { u.think = 0; return; }
  if (u.big && run.kind[i] === ROCK) return hitTile(i, 9999, u);   // 거인은 바위를 밟고 지나간다
  /* 부술 것이 가려지지 않게 칸 가운데에 선다. 위쪽을 부술 때는 조금 아래로 비켜선다 */
  const up = i === now - W, side = Math.abs(i - now) === 1, m = midOf(now);
  u.face = side ? i > now ? 1 : -1 : m.x > W * T / 2 === (u.id === 'robot') ? 1 : -1;
  const tx = m.x + (up ? -u.face * 2.4 : 0), ty = m.y + (up ? 3.6 : 0), ex = tx - u.x, ey = ty - u.y, e = Math.hypot(ex, ey);
  if (e > 1.2) { const v = Math.min(e, u.speed * dt); walk(u, ex / e * v, ey / e * v); u.moving = e > 4; }
  u.act = 'dig'; u.aim = side ? i > now ? 0 : Math.PI : up ? -Math.PI / 2 : Math.PI / 2;
  if (u.swing > 0) return;
  u.swing = paceOf(u); u.work = 0.45;
  hitTile(i, u.mine * paceOf(u) * vigor(u) * (u.k || run.toy || run.kind[i] !== ORE || u.rush > 0 ? 1 : CFG.hand.auto), u);
  if (u.buds && u.rush > 0 && u.id === 'miner' && run.kind[i] !== ROCK) splinter(u, i);
  /* 삼지창은 갈래가 셋이라 붙어 있는 광물도 함께 찌른다 */
  if (u.h?.fork) for (const j of run.sides.map(k => i + k).filter(j => run.kind[j] === ORE).slice(0, 2)) hitTile(j, u.mine * paceOf(u) * u.h.fork * vigor(u) * (run.toy || u.rush > 0 ? 1 : CFG.hand.auto), u);
}
/* 서로 겹치면 조금씩 밀어낸다. 같은 편끼리는 한 칸 넘게 떨어져 서야 누가 누군지 보인다.
   걷는 중에는 살짝만 밀어서 좁은 길에서도 서로 지나갈 수 있다. 밤벌레는 땅에 박혀 있어 밀리지 않는다 */
function apart(dt) {
  const all = [...run.heroes.filter(able), ...run.mon.filter(m => ready(m) && !m.fling)], stuck = m => m.k === GRUB || m.k === JAIL || m.k?.gulp || m.st === 'stuck' || m.st === 'rush';
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], pals = !a.k && !b.k, room = (a.r + b.r) * (a.fly ? 2 : !a.k === !b.k ? 1.55 : 1.35);
    const d = Math.hypot(a.x - b.x, (a.y - b.y) * (pals ? 0.76 : 1));   // 연장은 키가 커서 위아래로는 더 멀리 선다
    if (!a.fly !== !b.fly || d >= room) continue;
    const way = d > 0.1 ? Math.atan2(a.y - b.y, a.x - b.x) : rnd(0, 6.3), push = (room - d) * Math.min(1, dt * (a.moving || b.moving ? 4 : 7)), w = b.r / (a.r + b.r);
    if (!stuck(a)) walk(a, Math.cos(way) * push * w, Math.sin(way) * push * w);
    if (!stuck(b)) walk(b, -Math.cos(way) * push * (1 - w), -Math.sin(way) * push * (1 - w));
  }
  /* 연장은 키가 커서 바로 위쪽 몬스터를 가린다. 옆으로 비켜서서 싸운다 */
  for (const u of run.heroes) if (able(u)) for (const m of run.mon) {
    const dx = u.x - m.x, dy = u.y - m.y, wide = m.k.size + 5;
    if (!ready(m) || m.fly || m.fling || dy < 2 || dy > 24 || Math.abs(dx) > wide) continue;
    const side = Math.abs(dx) > 1.5 ? Math.sign(dx) : u.dodge = u.dodge || (u.x > W * T / 2 ? -1 : 1);
    walk(u, side * Math.min(wide - Math.abs(dx), 34 * dt), 0);
  }
}

/* ================= 때리고 캐기 ================= */
/* 깎여 나가는 조각 */
const chips = (x, y, cols, n, pow = 60) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.3), v = rnd(pow * 0.3, pow);
    run.bits.push({ x, y, z: rnd(3, 9), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: rnd(30, 80), life: rnd(0.3, 0.65), col: pickOne(cols), s: rnd(0.9, 2.1), a: rnd(0, 6), va: rnd(-14, 14) });
  }
};
const dirt = () => [run.th.rock, run.th.edge, run.th.floor];
/* 스킬을 못 쓰는 까닭을 그림으로 알린다. 그림에 빨간 줄이 그어진다 */
const note = (x, y, icon) => { run.notes = [{ x, y, icon, t: 0 }]; };
/* 땅이 한 번 쿵 내려앉았다가 돌아온다. 잘게 떨면 어지러우므로 위아래로 한 번만, 큰 일에만 쓴다. p는 세기(0~1) */
const THUD = 0.34;
const thud = p => { const o = run.thud; if (run.toy || p >= o.p * (1 - (run.clock - o.at) / THUD)) run.thud = { p, at: run.clock }; };
const sag = () => { const q = (run.clock - run.thud.at) / THUD; return calm || q >= 1 ? 0 : run.thud.p * 1.2 * (q < 0.2 ? q / 0.2 : 1 - ease((q - 0.2) / 0.8)); };
const ring = (x, y, r, col, dur = 0.35, wait = 0) => run.rings.push({ x, y, r, col, dur, t: -wait / dur });

function hitTile(i, pow, u) {
  const k = run.kind[i];
  if (k === FLOOR || k === BED || k === undefined) return;
  if (k === POST) { const o = run.things.find(o => o.i === i); if (o?.id === 'keg' && pow > 9) touch(o); return; }   // 폭탄이나 드릴에 맞은 화약통은 터진다
  const cols = k === ORE ? GEMS[run.what[i].id].cols.slice(0, 3) : [run.th.rock, run.th.edge, run.th.face], p = midOf(i);
  const first = k === ORE && run.loose[i] <= 0, had = k === ORE ? restOf(i) : 0, was = k === ORE ? lookOf(i) : 0;
  run.hp[i] -= pow; run.jolt[i] = 0.14; if (k === ORE && u) run.loose[i] = 0.9;
  if (run.hp[i] > 0.01) {
    /* 스킬에 맞은 광물은 모습이 달라졌을 때만 다시 그린다 */
    if (first && (u || was !== lookOf(i))) repaint(i);
    if (k === ORE || Math.random() < 0.6) chips(p.x - (u ? Math.cos(u.aim) * 7 : 0), p.y - (u ? Math.sin(u.aim) * 7 : 0), cols, k === ORE ? 2 + (had - restOf(i)) * 3 : 1, 40);
    play('tick', k === ORE ? wearOf(i) : 0);
    return;
  }
  run.kind[i] = FLOOR;
  if (run.marks.includes(i)) run.marks = run.marks.filter(j => j !== i);
  chips(p.x, p.y, cols, k === ORE ? 10 : 6, 70);
  repaint(i);
  play('crash');
  if (k === CAGE) return free(i);
  if (k !== ORE) { if (has('geode') && Math.random() < PLAY.geode.odds) gain(p.x, p.y, draw1(ORES, run.floor).id); return; }   // 속 찬 바위(카드)
  const o = run.what[i];
  if (u?.pet && !u.load) { u.load = o.id; return; }   // 길들인 도둑개미는 캔 광물을 이고 간다
  gain(p.x, p.y, o.id, u?.h?.rich); sieve(o.id, u);
  if (run.cards) broke(i, o.id); else reap(i, o, u);
  /* 다이아몬드는 깨지며 네 쪽으로 파편이 튀어 옆의 광물까지 부순다 */
  if (o.id === 'diamond') { run.rings.push({ x: p.x, y: p.y, shard: cols, burst: true, dur: 0.24, t: 0 }); play('shard'); for (const d of run.sides) if (run.kind[i + d] === ORE) hitTile(i + d, CFG.hand.shard * tough()); }
}
/* 잇달아 캐면 값이 점점 불어난다. 이번 광물이 몇 배인지 돌려준다 */
function chained(x, y) {
  run.chain = run.link > 0 ? run.chain + 1 : 1; run.link = CFG.hand.link[0] + CFG.hand.link[1] / Math.max(1, run.heroes.length);
  const many = Math.min(CFG.hand.most, run.chain); run.best = Math.max(run.best, many);
  if (many < 2 || (run.toy && !run.handy)) return many;
  run.pops = run.pops.filter(n => Math.abs(n.x - x) > 26 || Math.abs(n.y - y) > 16);   /* 곁에서 잇달아 터지면 숫자가 겹쳐 못 읽는다. 마지막 것만 남긴다 */
  run.pops.push({ x, y, many, t: 0 });
  if (many > 2) for (const v of run.heroes) if (here(v) && Math.hypot(v.x - x, v.y - y) < 30) v.joy = Math.max(v.joy, 0.45);
  ring(x, y - 4, 20 + many * 2, GOLD, 0.4);
  return many;
}
/* 광물 하나를 얻었다. 문으로 날아가 빈 홈에 박힌다 */
function gain(x, y, id, rich = 1) {
  const o = ORES.find(o => o.id === id), many = chained(x, y);
  run.ore[id] = (run.ore[id] || 0) + 1;
  run.got.ore++;
  earn(Math.max(1, Math.round((run.rich ? LODE.gold(run.floor) * (id === 'diamond' ? LODE.gem[1] : 1) : o.gold) * (rich || 1) * many)));
  run.loot.push({ x, y, id, to: 'ore', t: 0, slot: run.hatch && run.got.ore <= run.hatch.need ? vacant() : -1 });
  play('gem', run.chain - 1);
  if (run.power === 'west') spur();
}

/* ================= 손으로 캐기 =================
   광물을 누르면 쉬고 있지 않은 가까운 연장이 높이 뛰어올라 내리찍는다. 연장을 잡아 끌다 놓으면 팽그르르 돌며 날아가,
   부서지는 것은 뚫고 지나가고 안 부서지는 것에는 튕긴다. 숫자는 모두 config.js의 CFG.hand에 있다 */
const GIRTH = 3.4, EDGES = [0, -2.4, 2.4], PEBBLE = 0.4;   // 날아가는 연장의 반지름, 부딪쳤는지 보는 자리 셋, 한 번 부딪칠 때 바위가 깎이는 몫
const keen = u => able(u) && u.tired <= 0;                                                        // 지금 시킬 수 있는 연장인가
const unspent = u => able(u) && !(u.tired > 0 && u.flew);                                         // 지금 튕길 수 있는 연장인가. 방금 튕겨서 쉬는 것만 아니면 된다
const takable = u => !u.down && u.away <= 0 && !u.jail && (!u.trip || run.trips.some(t => t.u === u && !t.done && t.from));   // 손에 잡히는 연장인가. 광물로 뛰어드는 중이어도 낚아챌 수 있다
const DEG = Math.PI / 180;
const minable = i => run.kind[i] === ORE || (run.kind[i] === CAGE && !!run.cage?.call);           // 찍어 둘 수 있는 칸인가
const tough = () => run.toy ? 1 : run.law.rockHp(run.floor);                                      // 이 층의 바위와 광물이 얼마나 단단한가
const armOf = u => Math.max(u.mine, CFG.hand.least * grow(u.lv)) * vigor(u);                      // 손으로 시켰을 때 캐는 힘
const heft = u => armOf(u) * CFG.hand.smash * (u.rush > 0 ? 1.3 : 1);                             // 한 번 내리찍는 힘
const quake = (i, pow, side) => [[i, pow], ...(side ? run.sides.map(d => [i + d, pow * side]) : [])];   // 칸 i를 치면 어느 칸에 얼마씩 들어가는가
const tire = (u, sec, flew = false) => { u.tired = u.tired0 = sec * (u.rush > 0 ? 0.45 : 1); u.flew = flew; };                 // 빨리 캐는 동안에는 쉬는 시간도 짧다
const spark = (x, y, r, col = PAPER) => run.rings.push({ x, y, r, col, a: rnd(0, 6), spark: true, burst: true, dur: 0.15, t: 0 });
const gasp = t => { if (!calm && !run.toy) run.slow = Math.max(run.slow, t); };                   // 세게 맞는 순간 눈 깜짝할 만큼 멎는다
/* 내려설 바닥. 막힌 주머니와 다른 연장이 선 자리는 되도록 피한다 */
const footing = (p, from, u) => cells(j => run.kind[j] === FLOOR).map(j => [far(midOf(j), p) + far(midOf(j), from) * 0.3 + (run.sides.some(d => run.kind[j + d] === FLOOR) ? 0 : 60) + (run.heroes.some(v => v !== u && here(v) && cellOf(v) === j) ? 12 : 0), j]).sort((a, b) => a[0] - b[0])[0]?.[1];
/* 광물을 찍어 둔다. 다 부술 때까지 남아 있고, marks개가 넘으면 먼저 찍은 것부터 지워진다 */
function mark(i) {
  if (still() || !minable(i) || run.marks.includes(i)) return false;
  run.marks.push(i); if (run.marks.length > CFG.hand.marks) run.marks.shift();
  run.picked++;
  const p = midOf(i); ring(p.x, p.y - 4, 9, FIRE, 0.25); play('mark');
  for (const u of run.heroes) if (u.h.role === 'dig' && !u.trip) u.think = 0;
  return true;
}
/* 찍어 둔 광물마다, 부서질 만큼 모일 때까지 연장을 보낸다. 쉬고 있지 않은 연장 가운데 가깝고 잘 캐는 쪽이 먼저다. 싸우거나 돌보는 연장은 다른 연장이 하나도 없을 때만 부른다 */
function send() {
  if (!run.marks.length) return;
  run.marks = run.marks.filter(minable);
  const busy = u => u.taunt > 0 || u.spin > 0 || !!u.pal || (u.foe?.hp > 0 && inReach(u, u.foe)), load = u => (u.foe?.hp > 0 ? 45 : 0) - heft(u) * 2;
  for (const i of run.marks) {
    const p = midOf(i); let due = 0;
    for (const t of run.trips) if (t.mark === i && !t.done) due += t.pow;
    while (due < run.hp[i]) {
      const all = run.heroes.filter(v => able(v) && !v.vow && run.pull?.u !== v), idle = all.filter(v => !busy(v)), u = (idle.length ? idle : all).filter(keen).sort((a, b) => far(a, p) + load(a) - far(b, p) - load(b))[0];
      if (!u) break;
      due += drop(u, i);
    }
  }
}
/* 누른 광물로 뛰어든다. 높이 솟았다가 온몸으로 내리찍는다 */
function drop(u, i) {
  const p = midOf(i), from = { x: u.x, y: u.y }, pow = heft(u) * (run.what[i]?.id === 'iron' ? 1 + CFG.hand.again : 1), sec = 0.2 + Math.min(0.14, far(u, p) / 1000);
  Object.assign(u, { ore: -1, foe: null, pal: null, act: '', work: 0 });
  run.beat = Math.max(run.beat + CFG.hand.beat, run.past + sec);   /* 앞의 연장이 내리꽂힌 다음에 떨어진다 */
  leap(u, p, () => pound(u, i, from, 1), run.beat - sec - run.past, sec);
  Object.assign(run.trips.at(-1), { mark: i, pow, from });
  return pow;
}
/* 내리찍었다. 철은 단단해서 한 번에 안 부서지면 튕겨 올랐다가 한 번 더 친다 */
function pound(u, i, from, part) {
  const p = midOf(i), k = CFG.hand, on = minable(i), iron = on && run.what[i]?.id === 'iron';
  u.squat = 0.2; u.act = '';
  if (on) {
    u.aim = Math.atan2(p.y - from.y, p.x - from.x);
    for (const [j, q] of quake(i, heft(u) * part, k.crack)) if (j === i || run.kind[j] === ORE) hitTile(j, q, u);
    spark(p.x, p.y, part < 1 ? 12 : 15); ring(p.x, p.y, 16, PAPER, 0.22); gasp(0.04); play('pound'); if (iron) play('ting');
    if (!run.toy && !run.tale && save.dug < 9) { save.dug++; keep(); }
  }
  if (iron && part === 1 && run.kind[i] === ORE) { play('boing'); leap(u, p, () => pound(u, i, from, k.again), 0, 0.3); Object.assign(run.trips.at(-1), { mark: i, pow: heft(u) * k.again, from }); return; }
  tire(u, on ? k.rest[u.h.role === 'dig' ? 0 : 1] : 0.2);
  u.think = 0.12;
  if (run.kind[i] === FLOOR && (run.rich || run.sides.some(d => run.kind[i + d] === FLOOR))) return;
  /* 안 부서졌거나 둘레가 꽉 막힌 자리면 가까운 바닥으로 도로 뛰어내린다 */
  const j = footing(p, from, u); if (j !== undefined) { leap(u, midOf(j), () => { u.think = 0.06; }, 0.05, 0.2); run.trips.at(-1).from = from; }
}
/* 날아가는 연장 하나. left는 남은 거리, n은 지나온 거리다 */
const orb = (u, dx, dy) => { const F = CFG.hand.fling[u.h.role], long = F.far * (u.rush > 0 || u.pep > 0 ? 1.2 : 1); return { u, F, x: u.x, y: u.y, dx, dy, pow: armOf(u) * F.pow, hit: u.atk / u.h.gap * F.foe * vigor(u), left: long, full: long, over: 0, n: 0, hits: 0, broke: 0, met: new Map(), trail: [], spin: 0 }; };
/* 튀고 나서 갈 길에 광물이 없어도 조금만 비끼면 있을 때는 그쪽으로 꺾인다. 그래야 대충 튕겨도 잇달아 맞는다. 싸우는 연장은 몬스터 쪽으로도 꺾인다 */
function sees(o, c, s, w) {
  for (let d = 6; d < Math.min(o.left, 120); d += 4) {
    const x = o.x + c * d, y = o.y + s * d, i = Math.floor(y / T) * W + Math.floor(x / T);
    if (!w.open(i)) return run.kind[i] === ORE;
    if (o.F === CFG.hand.fling.fight && run.mon.some(m => w.up(m) && !o.met.has(m) && Math.hypot(m.x - x, m.y - 3 - y) < m.k.size + 3)) return true;
  }
  return false;
}
function steer(o, w) {
  const a = Math.atan2(o.dy, o.dx), n = Math.round(CFG.hand.bend / 6.5);
  for (let q = 0; q <= n; q++) for (const z of q ? [1, -1] : [1]) { const b = a + z * q * CFG.hand.bend / n * DEG, c = Math.cos(b), s = Math.sin(b); if (sees(o, c, s, w)) { if (q) { o.dx = c; o.dy = s; } return; } }
}
/* 한 눈금(1) 나아간다. w는 부딪칠 굴이다. 진짜 굴(real)이거나, 어디로 튈지 미리 보는 흉내(probe)다 */
function glide(o, w) {
  o.left--; o.n++; let back = false;
  for (const [k, d] of [['x', 'dx'], ['y', 'dy']]) {
    const v = o[d]; if (!v) continue;
    const s = Math.sign(v) * GIRTH, x = k === 'x' ? o.x + v : o.x, y = k === 'y' ? o.y + v : o.y;
    const clear = EDGES.every(e => { const i = Math.floor((k === 'x' ? y + e : y + s) / T) * W + Math.floor((k === 'x' ? x + s : x + e) / T); return w.open(i) || w.hit(i, o); });
    if (clear) o[k] += v; else { o[d] = -v; back = true; }
  }
  if (back && CFG.hand.bend > 0) steer(o, w);
  /* 작은 몬스터는 볼링 핀처럼 쓰러지고, 왕과 창살은 연장을 튕겨 낸다 */
  for (const m of run.mon) {
    const hard = !!m.k.king || m.k === JAIL, last = o.met.get(m);
    if (!w.up(m) || Math.hypot(m.x - o.x, m.y - 3 - o.y) > m.k.size + 5.5 || (last !== undefined && !(hard && o.n - last > 22))) continue;
    o.met.set(m, o.n); w.foe(m, o);
    if (!hard) continue;
    const x = o.x - m.x, y = o.y - m.y + 3, l = Math.hypot(x, y) || 1, n = (o.dx * x + o.dy * y) / l;
    if (n < 0) { o.dx -= 2 * n * x / l; o.dy -= 2 * n * y / l; o.left -= CFG.hand.toll; }
  }
  /* 돕는 연장은 스친 동료를 낫게 한다 */
  if (o.F.wake) for (const v of run.heroes) if (v !== o.u && here(v) && !o.met.has(v) && far(v, o) < 11) { o.met.set(v, o.n); w.pal(v, o); }
}
/* 진짜 굴. 부딪치면 정말로 부서진다 */
const real = {
  open: i => run.kind[i] === FLOOR, up: m => m.hp > 0 && ready(m),
  hit(i, o) {
    const k = run.kind[i], spring = run.what[i]?.id === 'iron', p = midOf(i), u = o.u; o.hits++; u.aim = Math.atan2(o.dy, o.dx);
    if (k === POST) { const v = run.things.find(v => v.i === i && !v.used); if (v) touch(v); }
    else if (k === ORE || k === CAGE) { for (const [j, pow] of quake(i, o.pow, o.F.side)) if (j === i || run.kind[j] === ORE) hitTile(j, pow, u); }
    else hitTile(i, run.law.rock * tough() * PEBBLE, u);
    const open = run.kind[i] === FLOOR && k !== POST;
    o.left += !open && spring ? CFG.hand.spring : -CFG.hand.toll;
    if (open && k !== ROCK) { o.broke++; gasp(0.035); }
    spark(o.x + (p.x - o.x) * 0.45, o.y + (p.y - o.y) * 0.45, open ? 10.5 : 7.5, k === ORE ? GOLD : PAPER);
    play(!open && spring ? 'boing' : 'ting', o.hits);
    return open;
  },
  foe(m, o) {
    const q = reachOf(m), { F, u } = o; spark(q.x, q.y, 12); gasp(0.03); o.hits++;
    if (m.k === JAIL) { rap(m); return; }
    hurtMon(m, o.hit, u); play('slap');
    if (m.hp > 0 && m.k !== GRUB && !m.k.gulp) { if (F.daze) m.daze = Math.max(m.daze || 0, F.daze * (m.k.king ? 0.4 : 1)); if (F.shove && !m.k.king) { m.kt = 0.2; m.kx = o.dx * F.shove; m.ky = o.dy * F.shove; } }
  },
  pal(v, o) { if (v.jail) rap(v.jail); soothe(v, o.F.wake); glad(v, 5); v.joy = Math.max(v.joy, 0.5); ring(v.x, v.y, 18, o.u.skin.lit); play('pour'); },
};
/* 흉내. 이쪽으로 튕기면 어디로 튀고 무엇이 부서지는지 미리 본다. steps와 most는 얼마나 멀리까지 볼지다 */
function probe(u, dx, dy, steps = 999, most = 99) {
  const l = Math.hypot(dx, dy) || 1, o = orb(u, dx / l, dy / l), hp = new Map(), path = [[o.x, o.y]], tiles = new Map(), turns = [], mons = [], pals = [];
  let late = -1;   // 몇 번 튀고 나서야 처음으로 무엇을 부수는가
  const now = i => hp.has(i) ? hp.get(i) : run.hp[i], gone = i => hp.has(i) && hp.get(i) <= 0.01;
  const chip = (i, pow) => {
    if ((run.kind[i] !== ORE && run.kind[i] !== CAGE) || gone(i)) return;
    hp.set(i, now(i) - pow); tiles.set(i, gone(i));
    if (gone(i) && run.what[i]?.id === 'diamond') for (const d of run.sides) if (run.kind[i + d] === ORE) chip(i + d, CFG.hand.shard * tough());
  };
  const w = {
    open: i => run.kind[i] === FLOOR || gone(i), up: m => m.hp > 0 && ready(m),
    hit(i, o) {
      const k = run.kind[i]; o.hits++;
      if (k === ORE || k === CAGE) { for (const [j, pow] of quake(i, o.pow, o.F.side)) if (j === i || run.kind[j] === ORE) chip(j, pow); }
      else if (k === ROCK) hp.set(i, now(i) - run.law.rock * tough() * PEBBLE);
      o.left += !gone(i) && run.what[i]?.id === 'iron' ? CFG.hand.spring : -CFG.hand.toll;
      if (k === ORE && gone(i) && late < 0) late = o.hits - 1;
      if (!gone(i)) turns.push([o.x, o.y]);
      return gone(i);
    },
    foe(m, o) { o.hits++; mons.push(m); if (m.k.king || m.k === JAIL) turns.push([o.x, o.y]); }, pal(v) { pals.push(v); },
  };
  while (o.left > 0 && o.n < steps && o.hits < most) { glide(o, w); path.push([o.x, o.y]); }
  return { path, tiles, turns, mons, pals, hit: o.hit, late: late < 0 ? 9 : late, x: o.x, y: o.y, stop: o.left <= 0 };
}
/* 뛰어오른 연장을 손으로 낚아챈다. 하던 일은 다른 연장이 맡는다. 바위나 광물 위였으면 가까운 바닥에 놓는다 */
function snatch(u) {
  const t = run.trips.find(t => t.u === u && !t.done && t.from); if (!t) return;
  run.trips = run.trips.filter(o => o !== t); Object.assign(u, { trip: false, up: 0 });
  const j = run.kind[cellOf(u)] === FLOOR ? undefined : footing(u, t.from, u); if (j !== undefined) Object.assign(u, midOf(j));
}
/* 연장을 (dx, dy) 쪽으로 튕긴다. 방금 튕겨서 쉬고 있으면 그쪽을 노려보고 있다가 쉬자마자 날아간다 */
function hurl(u, dx, dy) {
  const l = Math.hypot(dx, dy); if (!takable(u) || !(l > 0) || still()) return false;
  snatch(u);
  if (!unspent(u)) { u.vow = [dx / l, dy / l]; return true; }
  Object.assign(u, { vow: null, trip: true, ore: -1, foe: null, pal: null, path: [], act: '', work: 0, face: dx < 0 ? -1 : 1 });
  run.trips.push({ kind: 'fly', u, o: orb(u, dx / l, dy / l), x0: u.x, y0: u.y, t: 0 });
  if (!run.toy && !run.tale && save.flung < 9) { save.flung++; keep(); }
  chips(u.x, u.y, [run.th.floor, run.th.edge], 7, 55); play('fling');
  return true;
}
/* 이 길이 얼마나 좋은가. 금만 가는 것도 조금은 친다 */
function worthOf(o) {
  let s = o.pals.length * 0.4; for (const [i, broken] of o.tiles) s += !broken ? 0.25 : run.kind[i] === CAGE ? 4 : 2 + run.what[i].gold * 0.2;
  for (const m of o.mons) s += m.hp <= o.hit ? 2.4 : 1;
  return s;
}
/* 잡은 연장이 날아갈 쪽. 손가락이 그은 쪽의 언저리에서 눈에 보이는 길이 가장 좋은 쪽으로 붙는다. 멀리 끌어 꼼꼼히 겨눌수록 덜 붙는다.
   촘촘한 눈금 위에서 고르고 고른 것을 조금 더 쳐 주어서, 손가락이 떨려도 길이 흔들리지 않는다 */
const NOTCH = 2.5;
function aimAt(o) {
  const x = o.x - o.x0, y = o.y - o.y0, [wide, slim, long] = CFG.hand.help; o.far = Math.hypot(x, y); if (o.far < 1) return;
  const a = Math.atan2(y, x) / DEG, span = wide + (slim - wide) * clamp(o.far / long, 0, 1); let best = a, top = -1e9, pick;
  for (const n of [null, ...Array.from({ length: Math.floor((a + span) / NOTCH) - Math.ceil((a - span) / NOTCH) + 1 }, (_, q) => Math.ceil((a - span) / NOTCH) + q)]) {
    const b = n === null ? a : n * NOTCH, v = worthOf(probe(o.u, Math.cos(b * DEG), Math.sin(b * DEG), SEE.steps, SEE.hits)) - Math.abs(b - a) * 0.05 + (n !== null && n === o.notch ? 0.6 : 0);
    if (v > top + 1e-6) { top = v; best = b; pick = n; }
  }
  Object.assign(o, { dx: Math.cos(best * DEG), dy: Math.sin(best * DEG), notch: pick });
}
/* 이 가운데 누구를 어디로 튕기면 가장 좋은가. plain이면 벽에 튀기지 않고 곧장 부수는 쪽을 고른다(처음 보여 줄 때) */
function bestThrow(list, plain = false, turns = 72) {
  let best = null, top = 0;
  for (const u of list) for (let n = 0; n < turns; n++) {
    const a = n / turns * Math.PI * 2, o = probe(u, Math.cos(a), Math.sin(a)); let s = o.pals.length * 0.4 - (plain ? o.late * 20 : 0), k = 0, m = 0;
    for (const [i, broken] of o.tiles) if (broken) { s += run.kind[i] === CAGE ? 4 : 2 + run.what[i].gold * 0.2; k++; }
    for (const v of o.mons) { s += v.hp <= o.hit ? 2.4 : 1; m++; }
    if (s > top) { top = s; best = { u, dx: Math.cos(a), dy: Math.sin(a), worth: s, ores: k, foes: m, ...o }; }
  }
  return best;
}

/* ================= 가운데 문 =================
   캔 광물은 문으로 날아가 홈에 박히고, 몬스터를 목표의 넷 가운데 하나만큼 잡을 때마다 걸쇠가 하나씩 풀린다. 둘 다 끝나면 이긴다 */
const slotAt = n => { const o = run.hatch, [x, y] = hatchOf(o.need).at[n]; return { x: o.x + x, y: o.y + y }; };
/* 아직 비어 있는 첫 홈. 광물이 날아가고 있는 홈은 뺀다. 도둑개미가 가운데를 빼 갈 수 있어서 차례대로 세지 않는다 */
const vacant = () => { const o = run.hatch; for (let n = 0; n < o.need; n++) if (!o.fill[n] && !run.loot.some(l => l.slot === n)) return n; return -1; };
const redoor = () => { const o = run.hatch, { w, h } = hatchOf(o.need); redraw([o.x - w - 8, o.y - h - 8, w * 2 + 16, h * 2 + 16]); };
/* 날아온 광물이 박힌다. 굴 그림에 바로 그려 두므로 다시 그릴 일이 없다 */
function stud(n) {
  const o = run.hatch, p = slotAt(n.slot);
  o.fill[n.slot] = n.id; drawStud(run.mg, p.x, p.y, n.id, n.slot);
  chips(p.x, p.y, GEMS[n.id].cols.slice(0, 3), 4, 46); o.wink.push({ ...p, t: 0 });
  play('stud', n.slot / Math.max(1, o.need - 1));
  if (run.got.ore >= o.need && !run.loot.some(l => l !== n && l.slot >= 0 && l.t < 1)) { o.shine = 0.7; play('full'); }
}
/* 잡은 만큼 걸쇠가 튕겨 나간다 */
const CORNER = [[-1, -1], [1, 1], [1, -1], [-1, 1]];   // 걸쇠가 달린 차례. 뒤의 것부터 풀린다
function unclasp() {
  const o = run.hatch, left = o ? 4 - Math.min(4, Math.floor(run.got.mon / Math.max(1, run.need.mon) * 4 + 0.001)) : 9;
  if (!o || o.clasp <= left) return;
  const { w, h } = hatchOf(o.need);
  while (o.clasp > left) { const [x, y] = CORNER[--o.clasp], p = { x: o.x + x * (w + RIM), y: o.y + y * (h + RIM) }; chips(p.x, p.y, [INK, '#434951', RED], 9, 100); ring(p.x, p.y - 4, 8, RED, 0.26); }
  redoor();
  play('clasp');
}
/* 이기면 문이 열린다. 쓰러졌던 연장도 일어나, 모두 웃으며 가까운 것부터 하나씩 뛰어든다 */
function leave(dt) {
  const o = run.hatch, e = run.end;
  for (const t of run.trips) travel(t, dt);
  run.trips = run.trips.filter(t => !t.done);
  for (const u of run.heroes) if (u.sunk > 0) u.sunk = Math.min(1, u.sunk + dt / 0.17);
  e.t = 2;
  if (!e.open) {
    if (e.past < 0.36 || o.shine > 0.25 || run.loot.some(n => n.slot >= 0)) return;
    e.open = e.past; thud(0.8); play('gate');
    const { w, h } = hatchOf(o.need);
    for (let n = 0; n < 4; n++) chips(o.x, o.y + (n - 1.5) * h * 0.5, [...dirt(), PAPER], 5, 90);
    for (let n = 0; n < 2; n++) ring(o.x, o.y - 4, w + 8 + n * 16, n ? PAPER : GOLD, 0.5, n * 0.08);
    for (const u of run.heroes) if (u.down) Object.assign(u, { down: false, hp: 1, joy: 99 });
  }
  /* 길들인 몬스터가 먼저 문 속으로 기어든다 */
  if (run.pets.length && e.open) for (const m of run.pets) { const d = far(m, o), v = Math.min(d, 150 * dt); if (d > 4) { m.aim = m.turn = Math.atan2(o.y - m.y, o.x - m.x); m.x += (o.x - m.x) / d * v; m.y += (o.y - m.y) / d * v; m.run += dt * 6; } else { m.done = true; fallIn(m); } }
  run.pets = run.pets.filter(m => !m.done);
  const q = e.past - e.open; o.open = ease(q / 0.4);
  if (q > (run.dive || run.slip ? 0.5 : 0.75) && !e.out) { e.out = true; [...run.heroes].sort((a, b) => far(a, o) - far(b, o)).forEach((u, k) => leap(u, { x: o.x, y: o.y - 2 }, () => { u.sunk = 0.01; play('hop', k); }, k * 0.13, 0.3)); }
  if (e.out && run.heroes.every(u => u.sunk >= 1)) { e.done = e.done || e.past; e.t = 0.3 - (e.past - e.done); }
}
const earn = n => { run.gold += n; if (run.toy || run.tale) return; save.pending = run.gold; keep(); };
function hurtMon(m, dmg, from) {
  if (m.hp <= 0) return;
  if (m.k === JAIL) return dent(m, dmg);
  const grub = m.k === GRUB || !!m.k.gulp, big = m.k.king;
  if (m.doze > 0) dmg *= rouse(m);
  if (m.ball && (dmg = nudge(m, dmg)) <= 0.01) return;   // 쇠똥구리는 앞세운 바위부터 깨야 한다
  if (m.k.rush) dmg *= m.st === 'stuck' ? m.k.rush.soft : m.k.rush.armor;
  if (m.mire > 0) dmg *= m.soft; if (run.frozen > 0) dmg *= run.brittle;   /* 묻히거나 언 몬스터는 더 크게 다친다(갈래) */
  m.hp -= dmg; m.flash = 0.08; m.jolt = 0.16;
  if (from && m.k.size < 9 && !grub) { const d = far(m, from) || 1, far2 = from.h?.push || 1; m.kt = 0.09 * far2 ** 0.5; m.kx = (m.x - from.x) / d * 55 * far2 ** 0.5; m.ky = (m.y - from.y) / d * 55 * far2 ** 0.5; }
  if (m.hp > 0.01) {
    chips(m.x, m.y, grub ? HUSK : [INK, FOE.lit], 2, 46); if (grub) play('thud');
    if (m.k.rush && m.st !== 'stuck') { play('clink'); if (Math.random() < 0.5) chips(m.x, m.y - 8, ['#e3ebee', '#9aa7af'], 2, 60); }
    if (m.k.gulp) spill(m);
    return;
  }
  m.hp = 0;
  run.kills++; run.got.mon++; unclasp();
  earn(m.k.gold);
  run.loot.push({ x: m.x, y: m.y, id: m.k.id, foe: true, to: 'mon', t: 0 });
  yieldUp(m);
  if (run.sift?.hunt && !run.sift.u.down) dredge();
  if (run.power === 'pirate' && !run.toy) loot4(m);
  if (grub) burp(m);
  if (run.cards) fallen(m);
  if (m.k === GRUB) return;
  chips(m.x, m.y, [INK, FOE.lit, RED], big ? 50 : 14, big ? 150 : 85);
  play('kill');
  if (big) { thud(1); run.slow = 0.4; ring(m.x, m.y, 60, RED, 0.5); play('boom'); say(`${eul(m.k.name)} 잡았다`); }
}
function hurtHero(u, dmg, from) {
  if (u.dummy) { u.hp -= dmg; u.flash = 0.14; chips(u.x, u.y - 9, ['#e0b45a', '#8a6428'], 3, 60); play('hurt'); return; }   // 허수아비
  if (u.down || u.away > 0 || u.trip || u.jail || run.hide > 0 || u.grace > 0 || u.last > 0) return;   /* 창살이 막아 주기도 한다 */
  if (blest(u) || run.safe > 0) { chips(u.x + rnd(-6, 6), u.y - 8, [GOLD, PAPER], 2, 44); return; }
  if (u.h.dodge && Math.random() < u.h.dodge) { u.duck = 0.24; play('duck'); return; }
  if (u.block > 0) { u.block--; ring(u.x, u.y - 6, 17, GOLD, 0.26); chips(u.x, u.y - 12, [GOLD, PAPER], 6, 90); play('clink'); if (!u.block) flash(u); return; }
  if (u.store) u.store.sum += dmg;
  if (from?.hp > 0 && u.taunt > 0 && u.buds) { const k = bud(u, 0); if (k) { hurtMon(from, u.atk * k.pow, u); const q = reachOf(from); chips(q.x, q.y, [PAPER, u.skin.lit], 4, 80); play('clink'); } }
  if (run.ward > 0) dmg *= 0.5;
  if (u.taunt > 0 && !u.frail) dmg *= 0.3;
  if (u.shell > 0) { const c = Math.min(u.shell, dmg); u.shell -= c; dmg -= c; chips(u.x, u.y - 8, ['#cfe3ea', PAPER], 2, 60); if (u.shell <= 0) { u.shellT = 0; chips(u.x, u.y - 8, ['#cfe3ea', PAPER], 10, 100); } if (dmg <= 0) { play('clink'); return; } }
  u.hp -= u.frail ? u.max / u.frail + 0.01 : dmg;
  u.flash = 0.12;
  play('hurt');
  if (u.frail) { u.grace = 0.5; chips(u.x, u.y - 8, [CLEAR, PAPER], 7, 90); }   // 유리 날(카드)은 힘에 상관없이 맞은 횟수로 깨진다
  if (has('bond')) level();
  if (u.hp > 0) return;
  if (has('bond')) { for (const w of run.heroes) if (!w.down) w.halo ? stir(w) : topple(w); return; }   // 이어진 목숨(카드)
  if (u.halo) return stir(u);
  topple(u);
}
function topple(u) {
  if (has('phoenix') && lastly(u)) return;
  Object.assign(u, { hp: 0, down: true, rush: 0, taunt: 0, spin: 0, ore: -1, foe: null, pal: null, path: [], act: '', work: 0, fell: 0, pep: 0, brawn: 0, shell: 0, block: 0, drip: null, store: null, scorch: null, vow: null, want: 0, tired: 0 });
  chips(u.x, u.y - 4, [u.skin.col, u.skin.lit], 10, 70);
  if (!run.toy) run.fell++;
  play('fall'); say(`${u.h.name}, 쓰러졌다`);
}

/* 대천사의 빛기둥 안에 서 있는가 */
const within = (u, o) => Math.hypot(u.x - o.x, (u.y - o.y) / SQUASH) < o.r;
const lightOn = u => !!run.holy && (run.holy.all || run.holy.spots.some(o => within(u, o)));
const blest = u => lightOn(u) && !run.holy.hunt;   // 몬스터를 쫓는 빛기둥(갈래)은 막아 주지 않는다
/* 후광이 터지며 다시 일어난다. 둘레의 몬스터는 밀려난다 */
function stir(u) {
  Object.assign(u, { hp: u.max * u.halo / 100, halo: 0, grace: 1.2, joy: 0.9 });
  for (const m of foes()) if (m.k !== GRUB && !m.k.king && far(m, u) < 34) { const d = far(m, u) || 1; m.kt = 0.2; m.kx = (m.x - u.x) / d * 110; m.ky = (m.y - u.y) / d * 110; }
  chips(u.x, u.y - 8, [GOLD, PAPER, '#ffe58c'], 20, 120); ring(u.x, u.y, 34, GOLD, 0.45); ring(u.x, u.y, 46, PAPER, 0.55, 0.08);
  play('stir'); say(`${u.h.name}, 다시 일어났다`);
  flash(u);
}

/* ================= 연장 ================= */
const ready = m => m.hp > 0 && m.rise <= 0 && !m.under && m.st !== 'flee';   // 때릴 수 있는 몬스터인가. 땅속에 있거나 달아난 것은 못 때린다
const inReach = (u, m) => far(u, m) <= u.h.range + m.k.size + (u.big ? 7 : 0);
/* 아직 자리를 다 열지 못한 작은 덱에, 그 일을 하는 다른 연장이 없는가 */
const alone = (u, ...roles) => run.small && !run.heroes.some(v => v !== u && !v.down && roles.includes(v.h.role));
/* 광물을 넉넉히 캤으면 캐는 연장도 싸우러 간다. 싸울 동료가 없으면 캐다가도 곁에 온 몬스터를 친다 */
const fights = u => u.h.role !== 'dig' || run.got.ore >= run.need.ore || alone(u, 'fight', 'guard');

/* 다음에 할 일을 정한다. 0.3초쯤마다 다시 생각한다 */
/* 갇힌 연장을 캐러 갈 차례인가. 캐는 연장이 가고, 캐는 연장이 없으면 막지 않는 연장 가운데 가장 가까운 하나가 간다. 광물을 다 캤으면 누르지 않아도 간다 */
const frees = u => {
  const c = run.cage; if (!c || !(c.call || run.got.ore >= run.need.ore)) return false;
  const can = run.heroes.filter(v => !v.down && !v.jail && v.h.role === 'dig'), p = midOf(c.i);
  return can.length ? u.h.role === 'dig' : u === run.heroes.filter(v => !v.down && !v.jail && v.h.role !== 'guard').sort((a, b) => far(a, p) - far(b, p))[0];
};
function plan(u) {
  u.free = frees(u);
  scout(u);
  const list = run.mon.filter(ready);
  /* 바로 곁에서 밤벌레가 한 입 먹으면 하던 일을 놓고 덮친다. 먹히기 전에 잡는 것은 손의 몫이다 */
  const grub = list.filter(m => m.k === GRUB && m.ate > 0 && m.due < m.hp && far(m, u) < GRUB.sense).sort((a, b) => far(a, u) - far(b, u))[0];
  if (grub) return pounce(u, grub);
  const nearFoe = () => {
    let best = null, low = 1e8;
    for (const m of list) {
      let s = cost[cellOf(m)] - (m === u.foe ? 0.5 : 0) - (m.k === GRUB ? 0.8 : sly(m) ? 1.6 : m.k.rite ? 0.7 : 0);
      /* 막는 연장은 동료를 물고 있는 몬스터부터 막는다 */
      if (u.h.role === 'guard' && m.foe && m.foe !== u) s -= 0.8;
      if (u.h.big) s -= Math.min(2.4, m.hp / 60);
      if (holds(m)) s -= 1.2;   // 갇힌 동료부터 구한다
      if (m.doze > 0) s += m.deep ? 2 : run.heroes.some(w => w !== u && w.foe === m && !w.down) ? 24 : 30;   // 잠든 몬스터는 놔두고 깨어 있는 것부터, 다 자면 하나를 함께 친다
      if (s < low) { low = s; best = m; }
    }
    return best;
  };
  const nearOre = () => {
    let best = -1, low = 1e8;
    /* 다른 연장이 캐는 곳과 가까울수록 꺼린다. 셋이 흩어져 캐야 서로 겹치지 않는다 */
    const others = run.heroes.filter(v => v !== u && !v.down && v.ore >= 0 && v.spot >= 0).map(v => [v.ore, midOf(v.spot)]);
    const crowded = i => {
      const p = midOf(prev[i] < 0 ? i : prev[i]);
      return others.reduce((s, [o, q]) => { const d = far(p, q); return s + (o === i ? 2 : 0) + (d < 8 ? 6 : d < 20 ? 3.5 : d < 28 ? 1.8 : d < 36 ? 0.6 : 0); }, 0);
    };
    for (let i = 0; i < N; i++) {
      if (run.kind[i] !== ORE || (u.air && i === cellOf(u))) continue;   // 날아다니는 연장은 제 발밑의 광물을 못 캔다
      const s = cost[i] - run.what[i].gold * 0.09 - (i === u.ore ? 0.8 : 0) - (run.marks.includes(i) ? 4 : 0)
        + (prev[i] === i + W ? 0.7 : 0)                                            // 밑에서 캐면 몸이 광물을 가리므로 조금 꺼린다
        + crowded(i);
      if (s < low) { low = s; best = i; }
    }
    return best;
  };
  u.pal = null;
  if (u.heal) {
    const weak = run.heroes.filter(v => !v.down && v.away <= 0 && v.hp < v.max * (run.solo ? 0.5 : 0.85)).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (weak) { u.pal = weak; u.foe = null; u.ore = -1; u.path = route(cellOf(weak)); return; }
  }
  if (u.free && cost[run.cage.i] < 1e8) { u.foe = null; u.ore = run.cage.i; u.path = route(u.ore); u.spot = prev[u.ore]; return; }
  /* 캘 동료가 없으면 싸우는 연장도 몬스터를 다 채운 다음에는 캐기부터 한다 */
  const enough = run.got.ore >= run.need.ore, turn = run.got.mon >= run.need.mon && !run.boss && alone(u, 'dig');
  const foe = enough || ((u.h.role === 'fight' || u.h.role === 'guard') && !turn) ? nearFoe() : null;
  if (foe) { u.foe = foe; u.ore = -1; u.path = route(cellOf(foe)); return; }
  u.foe = null;
  u.ore = nearOre();
  u.path = u.ore < 0 ? [] : route(u.ore);
  /* 광물 위에 떠 있고 남은 것이 그것뿐이면 비켜선다 */
  if (u.air && u.ore < 0 && run.kind[cellOf(u)] === ORE) u.path = route(cells(i => run.kind[i] === FLOOR).sort((a, b) => cost[a] - cost[b])[0]);
  u.spot = u.ore < 0 ? -1 : prev[u.ore];   // 서서 캘 칸
}
/* 걸은 만큼 콩콩 뛰고, 보는 것 쪽으로 눈을 돌린다. 그림에만 쓴다 */
function liven(u, dt, went) {
  u.t += dt;
  for (const k of ['flash', 'work', 'glow', 'joy', 'snap', 'duck', 'tag', 'grace', 'dip', 'blow', 'squat', 'zing']) u[k] = Math.max(0, u[k] - dt);
  u.fell = u.down ? Math.min(1, u.fell + dt / 0.22) : 0;
  if (went > 0.05) u.gait += went / 11;
  else if (u.gait % 1) u.gait = Math.min(Math.ceil(u.gait), u.gait + dt * 4.5);
  if (u.work > 0 && u.act) u.turn += dt * 7;
  if ((u.blink -= dt) < -0.12) u.blink = rnd(1.6, 4.5);
  u.wind += ((went > 0.05 || u.trip ? 1 : 0) - u.wind) * Math.min(1, dt * 8);
  const p = u.jail ? { x: u.x + u.face * 3, y: u.y - 20 } : u.pal || u.foe || (u.ore >= 0 ? midOf(u.ore) : null), d = p ? Math.hypot(p.x - u.x, p.y - u.y) || 1 : 1, w = Math.min(1, dt * 12);
  u.eye[0] += ((p ? (p.x - u.x) / d : u.face * 0.5) - u.eye[0]) * w;
  u.eye[1] += ((p ? (p.y - u.y) / d : 0) - u.eye[1]) * w;
}
const AURA = 48;   // 성배의 빛이 닿는 거리
/* 스킬이 차는 빠르기 */
const tempo = u => (run.toy ? 1 : run.law.quick(run.floor)) * (awake() ? PLAY.rooster.fast : 1) * (run.rich ? LODE.cool : 1) * (run.quick > 0 ? run.rapid : 1) * tuned(u);
function stepHero(u, dt) {
  u.moving = false;
  if (u.down) return;
  if (u.cool > 0 && !has('chorus') && (u.cool -= dt * tempo(u)) <= 0) { u.cool = 0; u.ripe = 0; if (lead(u.id) === u) { u.glow = 1; play('ready'); } }
  if (u.tired > 0 && !u.trip && (u.tired -= dt * lively(u)) <= 0) { u.tired = 0; u.zing = 0.24; }
  if (u.trip) return;
  if (u.away > 0) { u.away -= dt; return; }
  if (u.jail) { u.vow = null; for (const k of ['rush', 'taunt', 'spin']) u[k] = Math.max(0, u[k] - dt); return; }
  /* 공중에서 누른 스킬은 내려서자마자 쓴다 */
  if (u.want > 0) { u.want = 0; if (u.cool <= 0) { use(u.id); if (u.trip) return; } }
  /* 바위나 광물 속에 서게 되면 가장 가까운 바닥으로 뛰어나온다 */
  if (!u.air && solid(cellOf(u) % W, cellOf(u) / W | 0)) return leap(u, beside(u, u), null);
  for (const k of ['rush', 'taunt', 'spin']) u[k] = Math.max(0, u[k] - dt);
  if (run.solo && u.hp < u.max && !run.mon.some(m => m.hp > 0 && far(m, u) < 44)) u.hp = Math.min(u.max, u.hp + u.max * LEND.mend * dt);
  if (u.h.aura) for (const w of run.heroes) if (w !== u && here(w) && w.hp < w.max && far(w, u) < AURA) {
    w.hp = Math.min(w.max, w.hp + u.h.aura * grow(u.lv) * dt);
    if (Math.random() < dt * 2.4) run.bits.push({ x: w.x + rnd(-6, 6), y: w.y, z: rnd(6, 16), vx: 0, vy: 0, vz: rnd(12, 24), up: true, life: rnd(0.35, 0.6), col: pickOne([GOLD, PAPER]), s: rnd(0.8, 1.5), a: rnd(0, 6), va: rnd(-6, 6) });
  }
  u.swing = Math.max(0, u.swing - dt * (u.act === 'dig' ? dash(u) : 1) * lively(u));
  /* 손에 잡혀 있거나 날아갈 쪽을 정해 두었으면 제자리에서 벼른다 */
  if (u.vow && unspent(u) && !still()) { hurl(u, ...u.vow); return; }
  if (u.vow || (run.pull?.on && run.pull.u === u)) { u.work = 0; return; }
  if ((u.think -= dt) <= 0) { u.think = rnd(0.2, 0.35); plan(u); if (u.trip) return; }

  if (u.pal && !u.pal.down && far(u, u.pal) <= u.h.range) {
    if (u.swing > 0) return;
    u.swing = u.h.gap; u.work = 0.45; u.act = 'hit'; u.aim = -Math.PI / 2;
    if (Math.abs(u.pal.x - u.x) > 2) u.face = Math.sign(u.pal.x - u.x);
    run.shots.push({ x: u.x, y: u.y - 12, pal: u.pal, heal: u.heal, id: u.id });
    return;
  }
  if (fights(u)) {
    let foe = null, near = 1e9;
    for (const m of run.mon) if (ready(m) && inReach(u, m) && (!(m.doze > 0) || m.deep || m === u.foe) && far(u, m) - m.k.size < near) { near = far(u, m) - m.k.size; foe = m; }
    if (foe) {
      if (u.swing > 0) return;
      u.swing = u.h.gap; u.work = Math.max(0.45, u.h.gap + 0.1); u.act = 'hit'; u.aim = Math.atan2(foe.y - u.y, foe.x - u.x);
      if (Math.abs(foe.x - u.x) > 2) u.face = Math.sign(foe.x - u.x);
      if (u.h.range > 20) { run.shots.push({ ...(MUZZLE[u.id] ? muzzleOf(u) : { x: u.x, y: u.y - 13 }), m: foe, id: u.id, dmg: u.atk * vigor(u) * (u.h.first && foe.hp >= foe.max ? u.h.first : 1), from: u }); play('shoot'); }
      else { hurtMon(foe, u.atk * vigor(u), u); play('slap'); }
      return;
    }
  }
  follow(u, dt);
}

/* ================= 몬스터 =================
   구멍 하나가 울리고 그 안에 눈이 뜬 다음, 떼로 한꺼번에 튀어나온다 */
const RISE = 0.36;   // 구멍에서 튀어나와 땅에 닿기까지(초)
const live = () => run.mon.filter(m => m.k !== GRUB && m.k !== JAIL && m.st !== 'flee');
function spawn(k, i, n = 0, of = 1) {
  if (k.gulp) return gulpAt(k);
  const f = run.floor, p = midOf(i), hp = k.hp * (run.toy ? 1 : run.law.monHp(f) * (k.king ? run.law.king(f) : 1)), way = Math.atan2(H * T / 2 - p.y, W * T / 2 - p.x) + (n - (of - 1) / 2) * 0.9;
  const fits = d => [-BODY, BODY].every(a => [-BODY, BODY].every(b => !solid(Math.floor((p.x + Math.cos(way) * d + a) / T), Math.floor((p.y + Math.sin(way) * d + b) / T))));
  const d = k.king ? 6 : !k.dig || fits(13) ? 13 : 3.5;
  run.mon.push({
    k, x: p.x, y: p.y, from: p, to: { x: p.x + Math.cos(way) * d, y: p.y + Math.sin(way) * d }, r: k.size, hp, max: hp, atk: k.atk * (run.toy ? 1 : run.law.monAtk(f)), mine: k.dig, speed: k.speed, fly: !k.dig,
    think: 0, path: [], foe: null, perch: 0, swing: 0.3, t: rnd(0, 9), rise: RISE, st: '', under: false, due: 0, call: 0, ball: k.ball ? { hp: k.ball * (run.toy ? 1 : run.law.monHp(f)), max: k.ball * (run.toy ? 1 : run.law.monHp(f)), roll: 0 } : null, flat: 0, fling: null, up: 0, flash: 0, jolt: 0, kt: 0, kx: 0, ky: 0, lunge: 0, moving: false, aim: way,
    turn: way, run: 0, trail: Array.from({ length: 44 }, (_, i) => [p.x - Math.cos(way) * i * 0.2, p.y - Math.sin(way) * i * 0.2]),
  });
  chips(p.x, p.y, [run.th.rock, run.th.face, run.th.edge], k.king ? 34 : 7, k.king ? 150 : 80);
  play('leap', n);
  if (ODD[k.id] && !run.toy && !run.dive && !save.seen.includes(k.id)) { save.seen.push(k.id); keep(); run.mon.at(-1).tag = TAG[1]; }   // 창으로 소개하지 않은 별난 몬스터는 나올 때 이름표가 붙는다
  if (k.king) herald(k, p);
}
/* 왕이 나온다. 땅이 울리고 붉은 테가 번진다 */
const herald = (k, p) => { thud(1); for (let j = 0; j < 3; j++) ring(p.x, p.y, 80, RED, 0.6, j * 0.12); play('roar'); say(`${k.name}${eul(k.name).endsWith('을') ? '이' : '가'} 나왔다`); };
/* 다음 떼에 누가 나올지 정한다. 왕은 둘째 떼를 이끈다. 별난 몬스터는 한 떼에 하나까지만, 그 층에 정해진 것들이 번갈아 나온다 */
function muster(room) {
  const n = Math.min(run.pack, room), list = run.boss && run.wave === 1 ? [run.boss] : [];
  if (run.cast.length && n > 1 && !run.mon.some(m => m.k === GRUB || m.k === JAIL || ODD[m.k.id]) && dice() < run.law.odd(run.floor)) list.push(ODD[run.cast[run.turn++ % run.cast.length]]);
  while (list.length < n) list.push(draw1(MONS, run.floor));
  return list;
}
function waves(dt) {
  for (const b of run.burst) if ((b.t -= dt) <= 0) { b.done = true; spawn(b.k, run.door, b.n, b.of); }
  if (run.burst.length) { run.burst = run.burst.filter(b => !b.done); if (!run.burst.length) run.door = -1; return; }
  if (!run.pack || run.lull) return;
  /* 떼는 닭이 울 때까지 끝없이 온다. 나와 있는 것이 많으면 자리가 날 때까지 기다리고, 목표를 다 못 채웠는데 하나도 없으면 서둘러 나온다.
     마지막 몇 초에는 반드시 한 떼가 더 온다 */
  const law = run.law, out = live().length, room = law.crowd(run.floor) - out;
  run.nextAt -= dt;
  if (!out && run.wave && run.got.mon < run.need.mon) run.nextAt = Math.min(run.nextAt, law.hush(run.floor));
  if (!run.last && run.time < CFG.warn + CFG.peek) { run.last = true; run.nextAt = Math.min(run.nextAt, CFG.peek); }
  if (room < 2) run.nextAt = Math.max(run.nextAt, CFG.peek);
  if (run.nextAt <= CFG.peek && run.door < 0) {
    const last = run.lastDoor; run.door = run.lastDoor = withDice(run.roll, () => pickOne(run.pits.length > 1 ? run.pits.filter(i => i !== last) : run.pits));
    run.pair = Math.min(run.pack, Math.max(1, room)); play('rumble');
  }
  if (run.nextAt > 0) return;
  const list = withDice(run.roll, () => muster(room)), p = midOf(run.door);
  list.forEach((k, n) => run.burst.push({ k, n, of: list.length, t: n * 0.1 }));
  run.wave++; run.nextAt = law.wave(run.floor);
  ring(p.x, p.y, 26, run.th.edge, 0.3); chips(p.x, p.y, dirt(), 14, 110);
}
function chase(m) {
  /* 모두 감춰졌으면 아무도 못 찾고 가까운 데를 어슬렁거린다 */
  if (run.hide > 0) {
    m.foe = null;
    if (m.fly || m.path.length) return;
    scout(m); const near = cells(i => run.kind[i] === FLOOR && cost[i] < 2.6); m.path = near.length ? route(pickOne(near)) : [];
    return;
  }
  if (!m.fly) scout(m);
  /* 서로 싸우게 된 몬스터는 가까운 몬스터를, 허수아비가 서 있으면 허수아비를 쫓는다(성장 나무) */
  const other = run.brawl > 0 ? strikers().filter(o => o !== m).sort((a, b) => far(a, m) - far(b, m))[0] : run.decoy;
  if (other && (m.fly || cost[cellOf(other)] < 1e8)) { m.foe = other; m.path = m.fly ? [] : route(cellOf(other)); return; }
  let best = null, low = 1e8;
  for (const u of run.heroes) {
    if (u.down || u.away > 0 || u.trip || u.jail) continue;
    const d = far(m, u);
    let s = m.fly ? d / m.speed : cost[cellOf(u)];
    if (s > 1e8) s = 1000 + d;
    /* 막는 연장은 가까운 몬스터의 눈길을 끈다. 뚜껑을 두드리는 동안은 모두 그쪽으로 간다 */
    if (u.h.role === 'guard' && d < 52) s *= 0.4;
    if (u.taunt > 0) s = -1;
    if (u === m.foe) s -= 0.4;
    if (s < low) { low = s; best = u; }
  }
  m.foe = best;
  m.path = best && !m.fly ? route(cellOf(best)) : [];
}
/* 박쥐가 떠서 덤비는 자리. 대상의 양옆과 머리 위 가운데 가장 빈 곳을 고른다. 아무도 덮지 않아야 누가 싸우는지 보인다 */
const PERCH = [[17, -2], [-17, -2], [11, -13], [-11, -13]];
function perch(m) {
  const all = [...run.heroes.filter(here), ...run.mon.filter(o => o !== m && ready(o))];
  let low = 1e9, best = 0;
  PERCH.forEach(([dx, dy], n) => {
    const p = { x: m.foe.x + dx, y: m.foe.y + dy };
    if (p.x < T + 4 || p.x > (W - 1) * T - 4 || p.y < T) return;
    const s = all.reduce((sum, o) => sum + Math.max(0, 22 - far(o, p)), 0) + far(m, p) * 0.3 - (n === m.perch ? 4 : 0);
    if (s < low) { low = s; best = n; }
  });
  return best;
}
function stepMon(m, dt) {
  m.moving = false;
  /* 춤추거나 잠들었다(하모니카) */
  if (m.k !== JAIL && !m.fling && m.rise <= 0 && !m.under && !(m.frog > 0) && !(m.mire > 0)) {
    if (run.cuffs > (m.k.king ? run.cuffs0 / 2 : 0)) return squirm(m);
    if (m.hoof) { m.hoof = false; m.up = 0; m.think = 0; }
    if (m.doze > 0) { m.doze -= dt; m.think = 0; return; }
  }
  if (m.k === GRUB) return stepGrub(m, dt);
  if (m.k === JAIL) return stepJail(m, dt);
  if (m.k.gulp) return stepGulp(m, dt);
  if (m.st === 'flee') return;
  m.lunge = Math.max(0, m.lunge - dt);
  if (m.rise > 0) { m.rise -= dt; const q = 1 - Math.max(0, m.rise) / RISE; m.x = m.from.x + (m.to.x - m.from.x) * q; m.y = m.from.y + (m.to.y - m.from.y) * q; return; }
  /* 빗자루에 쓸려 날아간다. 떨어지면 잠깐 납작하다 */
  if (m.fling) {
    const o = m.fling, q = clamp((o.t += dt) / o.dur, 0, 1);
    m.x = o.x0 + (o.x1 - o.x0) * q; m.y = o.y0 + (o.y1 - o.y0) * q; m.up = Math.sin(q * Math.PI) * 26; if (o.t > 0) m.turn += dt * 15;
    if (q >= 1) { m.fling = null; m.up = 0; m.flat = o.daze ? 0.3 : 0.9; m.path = []; m.think = 0; chips(m.x, m.y, dirt(), 4, 50); if (o.daze) m.daze = o.daze; if (o.slam) { ring(m.x, m.y, 15, PAPER, 0.24); play('flat'); } if (o.ice) { chips(m.x, m.y - 4, ['#a9e2f2', '#f5fdff', PAPER], 8, 110); ring(m.x, m.y, 13, '#a9e2f2', 0.3); } if (o.dmg) hurtMon(m, o.dmg); }
    return;
  }
  if (m.lame > 0) m.lame -= dt;
  if (m.flat > 0) { m.flat -= dt; return; }
  if (m.mire > 0) { m.mire -= dt; if (m.mire <= 0) { m.think = 0; chips(m.x, m.y + 2, dirt(), 10, 80); } return; }
  if (m.frog > 0) return leapfrog(m, dt);
  if (m.daze > 0) { m.daze -= dt; return; }
  m.swing = Math.max(0, m.swing - dt * (m.lame > 0 ? m.limp : 1));
  if (m.kt > 0) { m.kt -= dt; walk(m, m.kx * dt, m.ky * dt); return; }
  if (HABIT[m.k.id]?.(m, dt)) return;
  if ((m.think -= dt) <= 0) { m.think = rnd(0.25, 0.4); chase(m); if (m.fly && m.foe) m.perch = perch(m); }
  const u = m.foe;
  if (!u) {
    if (run.hide <= 0) return;
    if (m.fly) walk(m, Math.cos(m.t * 1.3) * 12 * dt, Math.sin(m.t * 1.9) * 9 * dt);
    else { const x = m.x, y = m.y; follow(m, dt * 0.5); if (Math.hypot(m.x - x, m.y - y) > 0.02) m.aim = Math.atan2(m.y - y, m.x - x); }
    return;
  }
  if (u.down || u.away > 0 || u.trip || u.jail || (u.k && !ready(u))) { m.think = 0; if (u.k) m.foe = null; return; }
  if (m.fly) {
    const x = u.x + PERCH[m.perch][0] - m.x, y = u.y + PERCH[m.perch][1] - m.y, d = Math.hypot(x, y), a = Math.atan2(y, x) + Math.sin(m.t * 3.4) * Math.min(0.7, d / 40), v = Math.min(d, m.speed * dt * (m.lame > 0 ? m.limp : 1));
    walk(m, Math.cos(a) * v, Math.sin(a) * v);
  }
  if (far(m, u) <= m.k.size + 13) {
    m.aim = Math.atan2(u.y - m.y, u.x - m.x);
    if (m.swing > 0) return;
    m.swing = m.k.gap; m.lunge = 0.18;
    if (u.k) { hurtMon(u, m.atk * run.wild); chips((m.x + u.x) / 2, (m.y + u.y) / 2 - 4, [RED, PAPER], 3, 60); play('slap'); } else hurtHero(u, m.atk, m);
    return;
  }
  if (m.fly) return;
  const x = m.x, y = m.y;
  follow(m, dt);
  if (Math.hypot(m.x - x, m.y - y) > 0.02) m.aim = Math.atan2(m.y - y, m.x - x);
  if (m.k !== BOSS) return;
  /* 왕지네는 지나가는 자리의 바위를 모두 부순다 */
  m.smash = (m.smash || 0) - dt;
  if (m.smash > 0) return;
  m.smash = 0.3;
  for (let i = 0; i < N; i++) if (run.kind[i] === ROCK && far(midOf(i), m) < 20) hitTile(i, m.mine * 0.3);
}
/* 보는 방향을 부드럽게 돌리고 다리를 움직인다. 그림에만 쓴다 */
function crawl(m, dt, went) {
  if (m.k === GRUB || m.k === JAIL || m.k.gulp) return;
  if (m.doze > 0) return;
  m.t += dt; m.run += m.fly ? dt * 2.6 : went / 9;
  const d = Math.atan2(Math.sin(m.aim - m.turn), Math.cos(m.aim - m.turn));
  m.turn += d * Math.min(1, dt * 9);
  if (m.k !== BOSS) return;
  const [x, y] = m.trail[0];
  if (Math.hypot(m.x - x, m.y - y) >= 1) { m.trail.unshift([m.x, m.y]); m.trail.length = 44; }
}

/* ================= 밤벌레 =================
   땅이 울리고, 떼로 솟아서, 위쪽 시계를 한 입씩 뜯어 삼킨다. 배가 부르면 먹은 시간을 가지고 달아난다.
   누르면 가까운 연장이 덮친다. 달아나기 전에 잡으면 먹은 시간을 도로 토해 낸다.
   st: warn 땅이 울린다, rise 솟는다, sit 앉아서 먹는다, flee 달아난다. rise 값이 0보다 크면 아직 못 때린다 */
const HUSK = ['#f3e2b4', '#c79a5c', '#8f451f'], FLIGHT = 0.3;   // 뜯긴 시간이 날아가는 시간(초)
const biting = m => (m.k === GRUB || !!m.k.gulp) && m.st === 'sit';
/* 못된 짓을 하는 중인가. 이럴 때 누르면 가까운 연장이 덮친다: 시계를 먹는 벌레, 광물을 빼거나 이고 가는 개미, 부푸는 폭탄벌레, 불꽃을 먹는 불나방 */
const sly = m => ready(m) && (m.k === GRUB || m.k.gulp ? m.st === 'sit' : !!(m.load || m.pull > 0 || m.fire || m.st === 'swell' || m.sip > 0));
const BIG = 1.72;   // 왕밤벌레는 밤벌레의 몇 배로 그리는가
const mouthOf = m => ({ x: m.x, y: m.y - 11 * CFG.size.bug * (m.k.gulp ? BIG : 1) });
function grubAt(i, wait) {
  const p = midOf(i), hp = GRUB.hp * (run.toy ? 1 : run.law.monHp(run.floor) * (run.dive ? 1 : GRUB.tough(run.floor)));
  run.mon.push({
    k: GRUB, i, x: p.x, y: p.y + 2, r: GRUB.size, hp, max: hp, atk: 0, fly: false, st: 'warn', t: -wait, rise: 1, next: GRUB.first + rnd(0, 0.35), ate: 0, fed: 0, took: 0, due: 0, call: 0,
    flash: 0, jolt: 0, open: 0, chew: -9, wob: rnd(0, 9), face: p.x > W * T / 2 ? -1 : 1,
  });
}
/* 떼가 솟을 자리를 고른다. 연장들이 서 있지 않은 바닥이고 서로 떨어져 있다 */
function nest(n) {
  const list = shuffle(cells(i => run.kind[i] === FLOOR && !run.pits.includes(i) && !run.hatch?.under.has(i) && run.heroes.every(u => u.down || far(midOf(i), u) > 15) && run.mon.every(m => far(midOf(i), m) > 15))), spots = [];
  for (const i of list) if (spots.length < n && spots.every(j => far(midOf(i), midOf(j)) > 17)) spots.push(i);
  spots.forEach((i, k) => grubAt(i, k * 0.1));
  if (!spots.length) return;
  play('rumble'); say(`${GRUB.name}가 나왔다`);
}
const biteOf = () => run.toy || run.dive ? 1 : GRUB.bite(run.floor);   // 한 입에 없어지는 시간(초)
function stepGrub(m, dt) {
  m.t += dt; m.jolt = Math.max(0, m.jolt - dt);
  if (m.st === 'warn') {
    if (m.t > 0 && Math.random() < dt * 26) chips(m.x + rnd(-5, 5), m.y + rnd(-3, 3), dirt(), 1, 46);
    if (m.t >= GRUB.warn) { m.st = 'rise'; m.t = 0; chips(m.x, m.y, dirt(), 9, 80); play('peep', run.mon.indexOf(m)); }
    return;
  }
  if (m.st === 'rise') { if (m.t > 0.2) { m.st = 'sit'; m.t = 0; m.rise = 0; } return; }
  if (m.st === 'flee') return;
  if (m.ate >= GRUB.bites) { m.open = 0; if (m.t > 0.9) { m.st = 'flee'; m.t = 0; m.rise = 1; play('dive'); } return; }
  if (run.heroes.some(u => u.taunt > 0)) m.next = Math.max(m.next, 0.5);   // 뚜껑 소리에 정신이 팔려 먹지 못한다
  m.next -= dt;
  m.open = m.next < 0.24 ? clamp((0.24 - m.next) / 0.12, 0, 1) : Math.max(0, m.open - dt * 12);
  if (m.next > 0) return;
  /* 시계 막대 끝에서 한 조각을 뜯어 온다 */
  const d = Math.min(biteOf(), run.time);
  run.time -= d; m.ate++; m.took += d; m.t = 0; m.next = GRUB.again * rnd(0.9, 1.1);
  run.scraps.push({ m, d, t: 0, turn: rnd(0, 6) });
  play('rip'); if (!run.toy) nip(d);
}
/* 터졌다. 삼킨 시간이 조각조각 시계로 돌아간다 */
function burp(m) {
  const p = mouthOf(m), n = Math.round(m.took / (m.k.gulp?.bite || biteOf()));
  run.scraps = run.scraps.filter(s => s.m !== m);
  chips(p.x, p.y + 4, [...HUSK, PAPER, GOLD], 15, 110);
  run.rings.push({ x: p.x, y: p.y + 2, r: 14, burst: true, cold: true, dur: 0.3, t: 0 });
  run.spreeT = 1.4; play('squash', run.spree++);
  for (let i = 0; i < n; i++) run.scraps.push({ back: true, x: p.x, y: p.y, d: m.took / n, t: -i * 0.14, turn: rnd(0, 6) });
  if (run.mon.some(o => o !== m && o.k === GRUB && o.hp > 0 && o.st !== 'flee')) return;
  play('cheer'); for (const u of run.heroes) if (!u.down) u.joy = 0.8;   // 떼를 다 잡았다
}
/* 밤벌레를 덮치라고 시킨다. 이미 잡을 만큼 뛰어들고 있으면 더 부르지 않는다 */
function call(m) {
  if (m.hp <= 0 || !(sly(m) || (m.k === GRUB && m.st === 'rise'))) return;
  if (!run.toy && !save.met) { save.met = 1; keep(); }
  if (m.due < m.hp && !m.call) { m.call = 1; play('mark'); }
}
function hunt() {
  for (const m of run.mon) while (m.call && sly(m) && m.due < m.hp) {
    const u = run.heroes.filter(v => able(v) && !v.vow && run.pull?.u !== v).sort((p, q) => far(p, m) - far(q, m))[0];
    if (!u) return;
    m.call = 0; pounce(u, m);
  }
}
/* 뛰어들어 한 대 후려친다 */
function pounce(u, m) {
  const dx = u.x - m.x, dy = u.y - m.y, d = Math.hypot(dx, dy) || 1, pow = (u.atk + u.mine) * GRUB.pounce * (m.k.king ? 0.4 : 1);
  let p = { x: m.x + dx / d * 11, y: m.y + dy / d * 11 };
  if (solid(Math.floor(p.x / T), Math.floor(p.y / T))) { const i = [...run.sides, W + 1, W - 1, 1 - W, -W - 1].map(k => cellOf(m) + k).filter(j => run.kind[j] === FLOOR).sort((j, k) => far(midOf(j), u) - far(midOf(k), u))[0]; p = i === undefined ? { x: m.x, y: m.y + 6 } : midOf(i); }
  m.due += pow; u.ore = -1; u.foe = m; u.pal = null;
  leap(u, p, () => {
    m.due -= pow; u.act = 'hit'; u.aim = Math.atan2(m.y - u.y, m.x - u.x); u.work = 0.4; u.swing = 0.3; u.think = 0.16;
    if (Math.abs(m.x - u.x) > 2) u.face = Math.sign(m.x - u.x);
    if (ready(m)) hurtMon(m, pow, u);
  }, 0, 0.12 + Math.min(0.18, d / 800));
}

/* ================= 창살거미 =================
   천장에서 줄을 타고 내려와 연장 하나의 머리 위를 따라다니다가 덮친다. 내려앉으면 다리가 쇠창살이 되어 그 연장을 가둔다.
   갇힌 연장은 움직이지도 스킬을 쓰지도 못한다. 거미나 그 연장의 카드를 두드릴 때마다 창살이 하나씩 부러지고, 동료가 때려도 부러진다.
   덮치는 순간 노리던 연장이 뛰거나 숨어서 자리에 없으면 헛짚는다. 그러면 한 번 더 노린다.
   st: warn 머리 위에서 노린다, fall 떨어진다, sit 앉아 있다(u가 있으면 가두고 있다), flee 도로 올라간다 */
const HANG = 40, JAWS = 0.88;   // 노리는 동안 떠 있는 높이, 그림의 크기 배수
const holds = m => m.k === JAIL && m.st === 'sit' && !!m.u;
const leftOf = m => Math.max(0, Math.ceil(m.hp / m.max * m.bars - 0.01));
/* 스킬이 준비된 연장부터 노린다 */
const prey = () => shuffle(run.heroes.filter(u => !u.down && !u.jail && !run.mon.some(m => m.k === JAIL && m.u === u))).sort((a, b) => (b.cool <= 0) - (a.cool <= 0))[0];
function descend(n) {
  for (let i = 0; i < n; i++) {
    const u = prey(), hp = JAIL.hp * (run.toy ? 1 : run.law.monHp(run.floor)); if (!u) return;
    run.mon.push({ k: JAIL, u, x: u.x, y: u.y, r: JAIL.size, hp, max: hp, atk: 0, fly: false, st: 'warn', t: -i * 0.6, rise: 1, up: 150, tries: 2, bars: JAIL.bars(run.floor), open: 1, flash: 0, jolt: 0, land: 0, wob: rnd(0, 9) });
  }
  play('thread'); say(`${JAIL.name}가 내려온다`);
}
function stepJail(m, dt) {
  m.t += dt; m.jolt = Math.max(0, m.jolt - dt); m.land = Math.max(0, m.land - dt);
  if (m.st === 'warn') {
    if (!m.u || m.u.down || m.u.jail) { m.u = prey(); if (!m.u) { m.st = 'flee'; m.t = 0; m.tries = 0; return; } }
    if (run.hide > 0) m.t = Math.min(m.t, JAIL.warn * 0.5);   // 갓이 감추면 찾지 못하고 떠돈다
    else { const w = Math.min(1, dt * 10); m.x += (m.u.x - m.x) * w; m.y += (m.u.y - m.y) * w; }
    const near = JAIL.warn - m.t;
    m.up += (clamp(m.y - win.roof - 36, 12, HANG) + (near < 0.16 ? 9 : Math.sin(m.t * 5) * 2) - m.up) * Math.min(1, dt * (near < 0.16 ? 16 : 5)); m.open = Math.min(1, m.open + dt * 5);
    if (near <= 0) { m.st = 'fall'; m.t = 0; m.from = m.up; }
    return;
  }
  if (m.st === 'fall') {
    const q = Math.min(1, m.t / 0.12); m.up = m.from * (1 - q * q); m.open = 1 - q;
    if (q >= 1) pin(m);
    return;
  }
  if (m.st === 'flee') {
    m.up += dt * 420; m.open = Math.min(1, m.open + dt * 6);
    if (m.t > 0.3 && m.tries > 0) Object.assign(m, { st: 'warn', t: -0.5, u: null, up: 150 });
    return;
  }
  if (m.u) { m.u.x = m.x; m.u.y = m.y; }
  if (m.t > (m.u ? JAIL.hold : at(m.x / T | 0, m.y / T | 0) === FLOOR ? 1.7 : 0.3)) { m.tries -= m.u ? 9 : 0; unlock(m); m.st = 'flee'; m.t = 0; m.rise = 1; play('thread'); }
}
/* 내려앉았다. 노리던 연장이 그 자리에 있으면 가둔다 */
function pin(m) {
  const u = m.u, hit = u && able(u) && far(u, m) < 14 && run.hide <= 0;
  Object.assign(m, { st: 'sit', t: 0, rise: 0, up: 0, open: 0, land: 0.24, tries: m.tries - 1 });
  chips(m.x, m.y + 2, dirt(), 14, 100); ring(m.x, m.y, 20, hit ? RED : run.th.edge, 0.3); play('clang');
  if (!hit) { m.u = null; return; }
  m.x = u.x; m.y = u.y;
  Object.assign(u, { jail: m, path: [], ore: -1, spot: -1, foe: null, pal: null, moving: false, work: 0, spin: 0 });
  say(`${u.h.name}, 갇혔다`);
}
function unlock(m) {
  const u = m.u; m.u = null;
  if (u?.jail === m) Object.assign(u, { jail: null, think: 0, joy: 1, glow: u.cool <= 0 ? 1 : 0 });
}
/* 창살이 부러져 튀는 토막 */
const rod = (x, y) => { const a = rnd(-2.8, -0.3), v = rnd(60, 120); run.bits.push({ x, y, z: rnd(8, 18), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.4 + 20, vz: rnd(60, 110), life: rnd(0.5, 0.8), col: '#9aa7af', rod: rnd(4, 7), s: 1, a: rnd(0, 6), va: rnd(-18, 18) }); };
/* 맞을 때마다 남은 창살을 다시 센다. 다 부러지면 가둔 연장이 풀려난다 */
function dent(m, dmg) {
  const was = leftOf(m); m.hp -= dmg; m.flash = 0.08; m.jolt = 0.16;
  const left = leftOf(m), x = m.x, y = m.y + 4 - m.up;
  for (let n = left; n < was; n++) rod(x + rnd(-9, 9), y);
  chips(x, y - 12, ['#e3ebee', '#9aa7af', INK], was > left ? 6 : 2, 70);
  if (left > 0) return play(was > left ? 'bar' : 'clink', m.bars - left);
  m.hp = 0; run.kills++; run.got.mon++; unclasp(); earn(m.k.gold);
  run.loot.push({ x, y: y - 24, id: 'spider', foe: true, to: 'mon', t: 0 });
  for (let n = 0; n < 5; n++) rod(x + rnd(-12, 12), y);
  chips(x, y - 26, [INK, FOE.lit, RED], 18, 120); ring(m.x, m.y, 26, GOLD, 0.35);
  if (run.cards) fallen(m);
  if (m.u) say(`${eul(m.u.h.name)} 풀어 줬다`);
  unlock(m); play('unbar');
}
/* 손으로 한 번 두드린다. 한 번에 창살 하나가 부러진다 */
function rap(m) {
  if (m.k !== JAIL || m.hp <= 0 || m.st === 'flee' || (m.st === 'warn' && m.t < 0.2)) return false;
  dent(m, m.max / m.bars);
  if (m.hp <= 0 && !run.toy && !save.bars) { save.bars = 1; keep(); }
  return true;
}

/* ================= 별난 몬스터와 왕 =================
   HABIT에 저마다의 버릇이 적혀 있다. true를 돌려주면 이번에는 여느 몬스터처럼 쫓아가거나 물지 않는다.
   빼앗아 간 것(광물, 불꽃, 시간)은 잡으면 언제나 돌아온다. 곧 덮칠 자리는 언제나 붉게 먼저 보인다 */
/* p까지 걷거나 난다. 다 왔으면 true */
function head(m, p, dt, near = 2) {
  const d = far(m, p), x = m.x, y = m.y;
  if (d <= near) return true;
  if (m.fly || cellOf(m) === cellOf(p)) { const v = Math.min(d, m.speed * dt); walk(m, (p.x - m.x) / d * v, (p.y - m.y) / d * v); }
  else { if ((m.seek = (m.seek || 0) - dt) <= 0) { m.seek = 0.3; scout(m); m.path = route(cellOf(p)); } follow(m, dt); }
  if (Math.hypot(m.x - x, m.y - y) > 0.02) m.aim = Math.atan2(m.y - y, m.x - x);
  return false;
}
/* 한 자리에서 a쪽으로 곧게 갈 때 어디서 멈추는가. through면 바위는 뚫고 지나간다 */
function reachTo(o, a, through = false, most = 260) {
  let l = 0; const stop = d => { const k = at(Math.floor((o.x + Math.cos(a) * d) / T), Math.floor((o.y + Math.sin(a) * d) / T)); return k >= ORE || (k === ROCK && !through); };
  while (l < most && !stop(l + 4)) l += 4;
  return { x: o.x + Math.cos(a) * l, y: o.y + Math.sin(a) * l, l };
}
/* 그 길 위에 연장이 몇이나 서 있는가 */
const onLane = (o, a, l, w) => run.heroes.filter(u => { if (!here(u) || u.jail) return false; const dx = u.x - o.x, dy = u.y - o.y, s = dx * Math.cos(a) + dy * Math.sin(a); return s > 0 && s < l + 8 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < w; }).length;
/* 연장이 나동그라진다 */
function tumble(u, a, d, dur) {
  if (!able(u)) return;
  const spots = [0.5, -0.5, 1.3, -1.3, 0, 2.2, -2.2].map(k => ({ x: u.x + Math.cos(a + k) * d, y: u.y + Math.sin(a + k) * d })).filter(p => !solid(Math.floor(p.x / T), Math.floor(p.y / T)));
  leap(u, spots[0] || { x: u.x, y: u.y }, () => chips(u.x, u.y, dirt(), 6, 50), 0, dur);
}
/* 이고 가던 광물과 먹은 불꽃을 돌려준다 */
function yieldUp(m) {
  if (m.load) { run.got.ore++; run.loot.push({ x: m.x, y: m.y - 14, id: m.load, to: 'ore', t: 0, slot: vacant() }); m.load = null; play('gem'); }
  if (m.fire) { run.wisps.push({ x: m.x, y: m.y - 11, u: m.fire, t: 0 }); m.fire = null; }
  if (m.st === 'swell') { chips(m.x, m.y - 5, [PAPER, '#b9b3a4', INK], 9, 60); play('fizzle'); }
}
/* 도둑개미가 문에서 광물 하나를 뽑아 인다. 가장 가까운 구멍은 너무 가까우니 그다음 구멍으로 달아난다. 바위를 갉느라 멈춰 서지 않게 길이 뚫린 쪽을 고른다 */
function pluck(m) {
  const o = run.hatch, p = slotAt(m.slot); scout(m); const holes = run.pits.map(i => [cost[i], i]).sort((a, b) => a[0] - b[0]);
  m.load = o.fill[m.slot]; o.fill[m.slot] = null; m.slot = -1; m.pull = 0; m.speed = m.k.speed * m.k.load; m.path = []; m.seek = 0;
  m.hole = !holes.length ? cellOf(m) : (holes[1] && holes[1][0] < holes[0][0] + 2.5 ? holes[1] : holes[0])[1];
  run.got.ore = Math.min(run.got.ore, run.need.ore) - 1; o.shine = 0; redoor();
  chips(p.x, p.y, ['#b4c0c6', '#39424a', PAPER], 8, 70); ring(p.x, p.y, 15, RED, 0.3); play('pluck'); if (!run.toy) jab('ore'); say('도둑개미가 광물을 훔쳤다');
}
/* 구멍으로 달아난 개미가 훔친 광물을 다른 바위에 묻는다. 광물의 수는 줄지 않는다 */
function stash(id) {
  const wall = cells(i => run.kind[i] === ROCK && run.sides.some(d => run.kind[i + d] === FLOOR)), i = pickOne(wall.length ? wall : cells(i => run.kind[i] === ROCK));
  if (i === undefined) { run.got.ore++; const p = midOf(run.pits[0] || 0); run.loot.push({ ...p, id, to: 'ore', t: 0, slot: vacant() }); return; }
  const o = ORES.find(o => o.id === id), p = midOf(i);
  run.kind[i] = ORE; run.what[i] = o; run.hp[i] = run.max[i] = o.hp * (run.toy ? 1 : run.law.rockHp(run.floor)); run.loose[i] = 0; run.jolt[i] = 0.2;
  repaint(i); chips(p.x, p.y, GEMS[id].cols.slice(0, 3), 9, 80); ring(p.x, p.y, 15, RED, 0.4); play('bury');
}
/* 폭탄벌레가 터진다. 가까운 것은 누구 편이든 다친다 */
function burst(m) {
  const { blast, hurt, ore } = m.k, z = run.toy ? 1 : run.law.monHp(run.floor), p = { x: m.x, y: m.y };
  m.st = 'boom';
  for (const u of run.heroes) if (here(u) && far(u, p) < blast) { hurtHero(u, m.atk); if (!u.down) tumble(u, Math.atan2(u.y - p.y, u.x - p.x), 13, 0.26); }
  for (const o of foes()) if (o !== m && far(o, p) < blast + o.k.size * 0.5) hurtMon(o, hurt * z, p);
  for (let i = 0; i < N; i++) if (far(midOf(i), p) < blast) { if (run.kind[i] === ROCK) hitTile(i, 9999); else if (run.kind[i] === ORE) hitTile(i, run.max[i] * ore); }
  chips(p.x, p.y, [PAPER, GOLD, RED, INK], 26, 140); run.rings.push({ x: p.x, y: p.y, r: blast + 5, burst: true, dur: 0.34, t: 0 });
  thud(0.4); play('boom'); hurtMon(m, 99999);
}
const ballAt = m => ({ x: m.x + Math.cos(m.turn) * 12, y: m.y + Math.sin(m.turn) * 12 * SQUASH + 2 });
/* 앞세운 바위를 때린다. 남은 피해를 돌려준다 */
function nudge(m, dmg) {
  const b = m.ball, p = ballAt(m);
  b.hp -= dmg; m.jolt = 0.16; chips(p.x, p.y - 5, [run.th.rock, run.th.edge, run.th.face], 2, 60);
  if (b.hp > 0.01) { play('thud'); return 0; }
  m.ball = null; if (m.st === 'aim') m.st = '';
  shatter(p); return -b.hp;
}
const shatter = p => { chips(p.x, p.y - 4, [run.th.rock, run.th.edge, run.th.face], 18, 110); ring(p.x, p.y, 15, run.th.edge, 0.3); play('shatter'); };
/* 굴러가는 바위. 길에 선 것을 차례로 치고 벽에 부딪혀 깨진다 */
function rollOn(b, dt) {
  const v = b.v * dt, c = Math.cos(b.a), s = Math.sin(b.a);
  b.x += c * v; b.y += s * v; b.roll += v / 7;
  if (Math.random() < dt * 40) chips(b.x, b.y + 3, dirt(), 1, 44);
  if (!b.pet) for (const u of run.heroes) if (able(u) && !b.hit.has(u) && far(u, b) < 12) { b.hit.add(u); hurtHero(u, b.dmg); play('flat'); if (!u.down) tumble(u, b.a, 17, 0.32); }
  for (const m of foes()) if (!b.hit.has(m) && far(m, b) < 7 + m.k.size) { b.hit.add(m); hurtMon(m, b.dmg * 2); if (!m.k.king && m.k !== GRUB) m.flat = 0.9; }
  const i = cellOf({ x: b.x + c * 7, y: b.y + s * 7 });
  if (run.kind[i] === FLOOR) return;
  b.done = true; if (run.kind[i] === ROCK) hitTile(i, 9999); else if (run.kind[i] === ORE) hitTile(i, run.max[i] * 0.4);
  shatter(b);
}
const HABIT = {
  /* 문까지 가서 광물을 당겨 빼고, 이고 달아난다. 문이 비었으면 여느 몬스터처럼 싸운다 */
  ant(m, dt) {
    const o = run.hatch;
    if (m.load) {
      if (head(m, midOf(m.hole), dt, 3)) { stash(m.load); m.load = null; m.st = 'flee'; m.t = 0; play('dive'); }
      return true;
    }
    if (!o || run.hide > 0) return false;
    if (!(m.slot >= 0) || !o.fill[m.slot]) {
      let best = -1, low = 1e9;
      o.fill.forEach((id, n) => { if (!id || run.mon.some(w => w !== m && w.slot === n)) return; const d = far(slotAt(n), m) + rnd(0, 6); if (d < low) { low = d; best = n; } });
      m.slot = best; m.pull = 0; if (best < 0) return false;
    }
    const p = slotAt(m.slot);
    if (!head(m, p, dt, 7)) { m.pull = Math.max(0, m.pull - dt * 3); return true; }   // 맞아서 밀려나면 처음부터 다시 당긴다
    m.aim = Math.atan2(p.y - m.y, p.x - m.x); m.pull += dt; m.path = [];
    if (Math.random() < dt * 16) { chips(p.x, p.y, ['#b4c0c6', PAPER], 1, 36); play('tug'); }
    if (m.pull >= m.k.grab) pluck(m);
    return true;
  },
  /* 연장 곁에 오면 멈춰서 부풀다가 터진다 */
  fuse(m, dt) {
    if (m.st === 'swell') { m.lit += dt / m.k.fuse; if (m.lit >= 1) burst(m); return true; }
    if (!m.foe || run.hide > 0 || !here(m.foe) || far(m, m.foe) > m.k.size + 15) return false;
    Object.assign(m, { st: 'swell', lit: 0, path: [], aim: Math.atan2(m.foe.y - m.y, m.foe.x - m.x) }); play('fizz');
    return true;
  },
  /* 스킬이 준비된 연장 머리 위로 날아가 파란 불꽃을 먹는다. 한 번 먹으면 박쥐처럼 덤빈다 */
  moth(m, dt) {
    const lamp = u => able(u) && u.cool <= 0 && !run.mon.some(o => o !== m && o.prey === u && o.hp > 0);
    if (m.fire || run.hide > 0) { m.sip = 0; return false; }
    if (!m.prey || !lamp(m.prey)) { m.prey = run.heroes.filter(lamp).sort((a, b) => far(a, m) - far(b, m))[0] || null; m.sip = 0; }
    const u = m.prey; if (!u) return false;
    if (!head(m, { x: u.x, y: u.y - 5 }, dt, m.sip > 0 ? 12 : 4)) { m.sip = Math.max(0, (m.sip || 0) - dt * 2); return true; }
    u.glow = Math.max(u.glow, 0.3);   // 무엇을 먹는지 보이게 머리 위의 불꽃을 다시 켠다
    if (!m.sip) play('sip');
    if (Math.random() < dt * 20) run.bits.push({ x: u.x + rnd(-6, 6), y: u.y, z: 16, vx: 0, vy: 0, vz: rnd(14, 28), up: true, life: 0.4, col: pickOne([FIRE, '#d5f8fb']), s: rnd(0.8, 1.6), a: rnd(0, 6), va: rnd(-6, 6) });
    if ((m.sip += dt) < m.k.sip) return true;
    Object.assign(m, { fire: u, prey: null, sip: 0 }); u.cool = u.full * m.k.snuff; u.glow = 0;
    chips(u.x, u.y - 16, [FIRE, '#d5f8fb', INK], 9, 60); play('snuff'); say(`불나방이 ${u.h.name}의 불꽃을 먹었다`);
    return true;
  },
  /* 땅속으로는 바위 밑도 지나간다. 가장 약한 연장 곁에서 솟는다 */
  cricket(m, dt) {
    const c = m.k;
    if (!m.under) {
      m.stay = (m.stay ?? c.first) - dt;
      if (m.stay > 0) return false;
      m.under = true; m.st = ''; m.foe = null; m.path = []; m.prey = null; chips(m.x, m.y, dirt(), 14, 80); play('dig');
      return true;
    }
    if (m.st === 'pop') {
      if (Math.random() < dt * 30) chips(m.x + rnd(-5, 5), m.y, dirt(), 1, 50);
      if ((m.wait -= dt) > 0) return true;
      Object.assign(m, { under: false, st: '', stay: c.stay, think: 0, swing: 0.5 }); chips(m.x, m.y, dirt(), 14, 100); ring(m.x, m.y, 18, RED, 0.3); play('pop');
      for (const u of run.heroes) if (here(u) && far(u, m) < 17) hurtHero(u, m.atk * 1.7);
      return true;
    }
    const can = u => here(u) && !u.jail;
    if (run.hide > 0) return true;
    if (!m.prey || !can(m.prey)) m.prey = run.heroes.filter(can).sort((a, b) => (a.hp - (a.h.role === 'help' ? 40 : 0)) - (b.hp - (b.h.role === 'help' ? 40 : 0)))[0] || null;
    const u = m.prey; if (!u) return true;
    const p = { x: u.x, y: u.y + 5 }, d = far(m, p), v = Math.min(d, c.deep * dt), i = cellOf(m);
    if (d > 0.5) { m.aim = Math.atan2(p.y - m.y, p.x - m.x); m.x += Math.cos(m.aim) * v; m.y += Math.sin(m.aim) * v; }
    if (run.kind[i] === FLOOR) { if (Math.random() < dt * 24) chips(m.x + rnd(-3, 3), m.y + 2, dirt(), 1, 40); } else run.jolt[i] = Math.max(run.jolt[i], 0.08);   // 바위 밑을 지나면 바위가 들썩인다
    if (d < 9 && run.kind[i] === FLOOR) { m.st = 'pop'; m.wait = 0.5; play('rustle'); }
    return true;
  },
  /* 동료 뒤에 서서 굿을 한다. 혼자 남으면 직접 싸운다 */
  shaman(m, dt) {
    const { rite, mend, wide } = m.k, pals = foes().filter(o => o !== m && o.k !== GRUB && o.k !== JAIL && !o.k.rite);
    m.dance = Math.max(0, (m.dance || 0) - dt / 0.8);
    if (!pals.length || run.hide > 0) return false;
    if ((m.rite = (m.rite ?? rite * 0.7) - dt) <= 0) {
      m.rite = rite; m.dance = 1; ring(m.x, m.y, wide, RED, 0.5); ring(m.x, m.y, wide * 0.6, PAPER, 0.4, 0.08); play('bells');
      for (const o of pals) if (far(o, m) < wide && o.hp < o.max) { o.hp = Math.min(o.max, o.hp + o.max * mend); for (let n = 0; n < 7; n++) run.bits.push({ x: o.x + rnd(-7, 7), y: o.y, z: rnd(0, 8), vx: 0, vy: 0, vz: rnd(18, 34), up: true, life: rnd(0.35, 0.6), col: pickOne([RED, '#ff9a8a']), s: rnd(1.1, 2), a: 0, va: 0 }); }
    }
    if ((m.seat = (m.seat || 0) - dt) <= 0) {
      m.seat = 0.7; scout(m);
      const team = run.heroes.filter(here), c = { x: pals.reduce((n, o) => n + o.x, 0) / pals.length, y: pals.reduce((n, o) => n + o.y, 0) / pals.length };
      const score = i => { const p = midOf(i); return Math.min(60, ...team.map(u => far(u, p))) - far(p, c) * 0.55 - cost[i] * 9; };
      m.post = midOf(cells(i => run.kind[i] === FLOOR && cost[i] < 4).map(i => [score(i), i]).sort((a, b) => b[0] - a[0])[0]?.[1] ?? cellOf(m));
    }
    head(m, m.post, dt, 4);
    return true;
  },
  /* 앞이 트인 연장이 있으면 겨누었다가 바위를 굴린다 */
  roller(m, dt) {
    const k = m.k;
    if (!m.ball) return false;
    m.ball.roll += (m.went || 0) / 7;
    if (m.st === 'aim') {
      m.aim = m.lane.a; if ((m.wait -= dt) > 0) return true;
      const p = ballAt(m); run.balls.push({ x: p.x, y: p.y - 2, a: m.lane.a, v: k.roll, roll: m.ball.roll, hit: new Set([m]), dmg: m.atk * k.smash }); m.ball = null; m.st = ''; m.lunge = 0.18; play('kick');
      return true;
    }
    if (run.hide > 0 || (m.look = (m.look || 0) - dt) > 0) return false;
    m.look = 0.3;
    let best = null;
    for (const u of run.heroes) if (able(u)) { const d = far(u, m), a = Math.atan2(u.y - m.y, u.x - m.x), l = reachTo(m, a); if (d < 24 || d > 125 || l.l < d - 5) continue; const n = onLane(m, a, l.l, 11) - d * 0.002; if (!best || n > best.n) best = { n, a, x: l.x, y: l.y }; }
    if (!best) return false;
    Object.assign(m, { st: 'aim', wait: k.wait, lane: best, path: [], aim: best.a }); play('grind');
    return true;
  },
  /* 왕거미. 멈춰서 거미줄을 뱉는다 */
  kingspider(m, dt) {
    const w = m.k.web, most = p => run.heroes.filter(u => able(u) && far(u, p) < w.r).length;
    m.next = (m.next ?? w.first) - dt;
    if (m.st === 'aim') {
      if ((m.wait -= dt) > 0) return true;
      m.st = ''; m.next = w.every; run.globs.push({ x0: m.x, y0: m.y - 9, x1: m.spot.x, y1: m.spot.y, r: w.r, dur: w.dur, slow: w.slow, t: 0 }); play('spit');
      return true;
    }
    if (m.next > 0 || run.hide > 0 || run.webs.length >= w.most) return false;
    const u = run.heroes.filter(v => able(v) && !v.web).sort((a, b) => most(b) - most(a) || Math.random() - 0.5)[0];
    if (!u) return false;
    Object.assign(m, { st: 'aim', wait: w.wait, spot: { x: u.x, y: u.y, r: w.r }, path: [], aim: Math.atan2(u.y - m.y, u.x - m.x) }); play('hiss');
    return true;
  },
  /* 왕박쥐. 굴 한쪽 끝으로 가서 붉은 길을 보여 주고, 그 길로 날며 불을 떨군다 */
  kingbat(m, dt) {
    const r = m.k.rain;
    m.next = (m.next ?? r.first) - dt; m.gape = clamp((m.gape || 0) + (m.st === 'aim' || m.st === 'rush' ? dt * 5 : -dt * 5), 0, 1);
    if (m.st === 'go') { const o = m.lane, d = Math.hypot(o.x0 - m.x, o.y0 - m.y), v = Math.min(d, 120 * dt); if (d > 1) { m.x += (o.x0 - m.x) / d * v; m.y += (o.y0 - m.y) / d * v; } if (d < 5) { m.st = 'aim'; m.wait = r.wait; play('hiss'); } return true; }
    if (m.st === 'aim') { if ((m.wait -= dt) <= 0) { m.st = 'rush'; m.gone = 0; m.drop = 0; play('breath'); } return true; }
    if (m.st === 'rush') {
      const o = m.lane, l = Math.hypot(o.x1 - o.x0, o.y1 - o.y0); m.gone = Math.min(l, m.gone + r.fast * dt); m.x = o.x0 + (o.x1 - o.x0) * m.gone / l; m.y = o.y0 + (o.y1 - o.y0) * m.gone / l;
      while (m.drop < m.gone) { const x = o.x0 + (o.x1 - o.x0) * m.drop / l, y = o.y0 + (o.y1 - o.y0) * m.drop / l; if (at(Math.floor(x / T), Math.floor(y / T)) === FLOOR) run.blazes.push({ x: x + rnd(-2, 2), y: y + rnd(-2, 2), t: rnd(-0.06, 0), dur: r.dur + rnd(-0.4, 0.4), dmg: m.atk * r.burn, seed: rnd(0, 9) }); m.drop += r.gap; }
      if (m.gone >= l) { m.st = ''; m.next = r.every; m.think = 0; }
      return true;
    }
    if (m.next > 0 || run.hide > 0) return false;
    let best = null;
    for (const u of run.heroes) if (able(u)) for (let n = 0; n < 8; n++) {
      const a = n * Math.PI / 8 + 0.02, c = Math.cos(a), s = Math.sin(a), end = z => { let l = 0; while (at(Math.floor((u.x + c * z * (l + 6)) / T), Math.floor((u.y + s * z * (l + 6)) / T)) !== BED) l += 4; return { x: u.x + c * z * l, y: u.y + s * z * l }; }, p = end(-1), q = end(1), l = Math.hypot(q.x - p.x, q.y - p.y), got = onLane(p, a, l, 12) + l * 0.002 + rnd(0, 0.3);
      if (!best || got > best.got) best = far(p, m) < far(q, m) ? { got, x0: p.x, y0: p.y, x1: q.x, y1: q.y } : { got, x0: q.x, y0: q.y, x1: p.x, y1: p.y };
    }
    if (!best) return false;
    m.lane = best; m.st = 'go';
    return true;
  },
  /* 왕사슴벌레. 겨누었다가 곧게 들이받는다. 벽이나 광물에 뿔이 박히면 등딱지가 벌어진다 */
  kingbeetle(m, dt) {
    const r = m.k.rush, stick = () => { Object.assign(m, { st: 'stuck', wait: r.stuck }); const p = { x: m.x + Math.cos(m.aim) * 14, y: m.y + Math.sin(m.aim) * 14 }; thud(0.8); chips(p.x, p.y, [run.th.rock, run.th.edge, run.th.face], 20, 120); ring(p.x, p.y, 22, PAPER, 0.3); play('bonk'); };
    m.split = clamp((m.split || 0) + (m.st === 'stuck' ? dt * 5 : -dt * 4), 0, 1);
    if (m.st === 'stuck') { if (Math.random() < dt * 8) chips(m.x + Math.cos(m.aim) * 13, m.y + Math.sin(m.aim) * 13, dirt(), 1, 50); if ((m.wait -= dt) <= 0) { m.st = ''; m.next = r.every; } return true; }
    if (m.st === 'aim') { m.aim = m.lane.a; if ((m.wait -= dt) <= 0) { m.st = 'rush'; m.gone = 0; m.hits = new Set(); play('charge'); } return true; }
    if (m.st === 'rush') {
      const c = Math.cos(m.aim), s = Math.sin(m.aim), v = r.fast * dt, i = cellOf({ x: m.x + c * 13, y: m.y + s * 13 }), k = run.kind[i];
      if (k === ROCK) hitTile(i, 9999);
      if (k === ORE) hitTile(i, run.max[i] * r.ore);
      if (k >= ORE || k === undefined || m.gone > 240) return stick(), true;
      m.gone += v; m.x += c * v; m.y += s * v; m.run += dt * 5; if (Math.random() < dt * 40) chips(m.x, m.y + 3, dirt(), 1, 60);
      for (const u of run.heroes) if (able(u) && !m.hits.has(u) && far(u, m) < 18) { m.hits.add(u); hurtHero(u, m.atk * 1.4); play('flat'); if (!u.down) tumble(u, m.aim, 30, 0.5); }
      return true;
    }
    m.next = (m.next ?? r.first) - dt;
    if (m.next > 0 || run.hide > 0) return false;
    let best = null;
    for (const u of run.heroes) if (able(u)) { const a = Math.atan2(u.y - m.y, u.x - m.x), l = reachTo(m, a, true), n = onLane(m, a, l.l, 14) + rnd(0, 0.4); if (!best || n > best.n) best = { n, a, x: l.x, y: l.y }; }
    if (!best) return false;
    Object.assign(m, { st: 'aim', wait: r.wait, lane: best, path: [], aim: best.a }); play('paw');
    return true;
  },
};
/* 왕밤벌레가 솟을 자리. 연장들 사이의 넓은 바닥을 고른다 */
const lair = from => {
  const list = cells(i => run.kind[i] === FLOOR && !run.pits.includes(i) && run.heroes.every(u => u.down || far(midOf(i), u) > 17)), open = i => run.sides.filter(d => run.kind[i + d] === FLOOR).length * 7 + (run.kind[i - W] === FLOOR ? 6 : 0);
  return list.map(i => [open(i) + rnd(0, 14) + (from ? Math.min(40, far(midOf(i), from)) * 0.4 : 0) - (run.hatch?.under.has(i) ? 10 : 0), i]).sort((a, b) => b[0] - a[0])[0]?.[1] ?? cells(i => run.kind[i] === FLOOR)[0];
};
function gulpAt(k) {
  const i = lair(), p = midOf(i), hp = k.hp * (run.toy ? 1 : run.law.monHp(run.floor));
  run.mon.push({ k, i, x: p.x, y: p.y + 2, r: k.size, hp, max: hp, atk: 0, fly: false, st: 'warn', t: 0, rise: 1, next: k.gulp.first, ate: 0, fed: 0, took: 0, spat: 0, due: 0, call: 0, flash: 0, jolt: 0, open: 0, chew: -9, wob: rnd(0, 9), face: p.x > W * T / 2 ? -1 : 1, aim: 0, turn: 0, run: 0, trail: [] });
  herald(k, p);
}
/* 왕밤벌레는 달아나지 않는다. 배가 차면 숨었다가 다른 데서 솟는다 */
function stepGulp(m, dt) {
  const g = m.k.gulp; m.t += dt; m.jolt = Math.max(0, m.jolt - dt);
  if (m.st === 'warn') {
    if (Math.random() < dt * 40) chips(m.x + rnd(-10, 10), m.y + rnd(-5, 5), dirt(), 1, 60);
    if (m.t >= 1) { m.st = 'rise'; m.t = 0; chips(m.x, m.y, dirt(), 22, 120); ring(m.x, m.y, 30, RED, 0.4); play('peep', 0); }
    return;
  }
  if (m.st === 'rise') { if (m.t > 0.22) Object.assign(m, { st: 'sit', t: 0, rise: 0, next: g.first }); return; }
  if (m.st === 'gone') {
    if (m.t < g.gone) return;
    m.i = lair(m); const p = midOf(m.i); Object.assign(m, { x: p.x, y: p.y + 2, st: 'warn', t: 0, ate: 0, face: p.x > W * T / 2 ? -1 : 1 }); play('rumble');
    return;
  }
  if (m.ate >= g.bites) { m.open = 0; if (m.t > 0.9) { m.st = 'gone'; m.t = 0; m.rise = 1; m.call = 0; play('dive'); } return; }
  if (run.heroes.some(u => u.taunt > 0)) m.next = Math.max(m.next, 0.5);
  m.next -= dt; m.open = m.next < 0.34 ? clamp((0.34 - m.next) / 0.18, 0, 1) : Math.max(0, m.open - dt * 9);
  if (m.next > 0) return;
  const d = Math.min(g.bite, run.time);
  run.time -= d; m.ate++; m.took += d; m.t = 0; m.next = g.again * rnd(0.9, 1.1);
  run.scraps.push({ m, d, t: 0, turn: rnd(0, 6), big: true }); play('rip'); if (!run.toy) nip(d);
}
/* 다칠 때마다 한 입씩 토해 낸다 */
function spill(m) {
  const { spit, bite } = m.k.gulp, n = Math.floor((1 - m.hp / m.max) / spit);
  while (m.spat < n) {
    m.spat++; const d = Math.min(bite, m.took); if (d < 0.01) continue;
    const p = mouthOf(m); m.took -= d; m.fed = Math.max(0, m.fed - 1); run.scraps.push({ back: true, x: p.x, y: p.y, d, t: 0, turn: rnd(0, 6) }); chips(p.x, p.y, [...HUSK, GOLD], 7, 90); play('squash', 2);
  }
}
/* 거미줄을 찢는다. 저절로 삭기도 한다 */
function tear(w) {
  if (w.torn) return;
  w.torn = 0.01; play('tear'); for (let n = 0; n < 12; n++) { const a = n / 12 * 6.28; run.bits.push({ x: w.x + Math.cos(a) * w.r * 0.5, y: w.y + Math.sin(a) * w.r * 0.4, z: 2, vx: Math.cos(a) * 60, vy: Math.sin(a) * 40, vz: rnd(30, 70), life: rnd(0.3, 0.55), col: '#ffffff', s: rnd(0.8, 1.6), a, va: rnd(-14, 14) }); }
}
/* 물이나 바람이 바닥의 불을 끈다 */
function douse() { for (const b of run.blazes) if (b.t < b.dur - 0.25) { b.t = b.dur - 0.25; steam(b); } }
/* 굴러가는 바위, 날아가는 거미줄, 바닥의 거미줄과 불, 돌아가는 불꽃 */
function hazards(dt) {
  for (const b of run.balls) rollOn(b, dt);
  for (const o of run.globs) if ((o.t += dt / 0.36) >= 1) { o.done = true; run.webs.push({ x: o.x1, y: o.y1, r: o.r, dur: o.dur, slow: o.slow, t: 0, torn: 0, seed: rnd(0, 6) }); play('splat'); }
  for (const w of run.webs) { w.t += dt; if (w.torn) w.torn += dt / 0.24; else if (w.t > w.dur) w.torn = 0.01; }
  for (const b of run.blazes) b.t += dt;
  run.webs = run.webs.filter(w => w.torn < 1); run.blazes = run.blazes.filter(b => b.t < b.dur);
  const on = (u, o, r) => here(u) && Math.hypot(u.x - o.x, (u.y - o.y) / SQUASH) < r;
  for (const u of run.heroes) {
    u.web = run.webs.find(w => !w.torn && w.t > 0.05 && on(u, w, w.r))?.slow || 0;
    const b = run.blazes.find(b => b.t > 0.2 && on(u, b, 10.5));
    if (!b) u.sear = 0.25; else if ((u.sear = (u.sear ?? 0.25) - dt) <= 0) { u.sear = 0.5; hurtHero(u, b.dmg); chips(u.x, u.y - 4, [RED, GOLD], 4, 60); }
  }
  for (const o of run.wisps) if ((o.t += dt / 0.4) >= 1) { o.done = true; if (o.u.down) continue; o.u.cool = Math.min(o.u.cool, 0.0001); ring(o.u.x, o.u.y - 2, 18, FIRE, 0.4); }
}

/* ================= 스킬 ================= */
const later = (t, f) => run.later.push({ t, f });
const TILE = 0.5;    // 폭탄과 드릴이 바위와 광물에 주는 피해 비율
const SLOW = 0.12;   // 스킬을 쓰는 순간 시간이 흐르는 빠르기
const ores = () => cells(i => run.kind[i] === ORE);
const foes = () => run.mon.filter(ready);
const FLY = 0.42, FUSE = 0.75, HOME = 0.36;   // 폭탄이 날아가고, 터지고, 돌아오는 시각과 시간
/* 뛰어서 자리를 옮긴다. 다 가면 then을 한다 */
const leap = (u, p, then, wait = 0, dur = 0.16) => { u.trip = true; u.path = []; u.think = 0; if (Math.abs(p.x - u.x) > 2) u.face = Math.sign(p.x - u.x); run.trips.push({ kind: 'leap', u, x0: u.x, y0: u.y, x1: p.x, y1: p.y, t: -wait, dur, then }); };

/* ---------- 성장 나무의 갈래들이 함께 쓰는 것 ----------
   글과 숫자는 config.js의 GROWTH에 있다. 갈래를 고르지 않은 연장과 끝없는 굴의 연장은 bud가 늘 null이라 원래 스킬 그대로다 */
const BUDS = [0, 0, 1, 1, 2].map(n => CFG.forms[n]);   // 가지마다 필요한 단계
const growOf = (id, lv, p = save.pick[id] || []) => BUDS.map((need, n) => lv >= need && (n > 3 ? !!p[2] : p[n >> 1] === n % 2 + 1));
const bud = (u, n) => u.buds?.[n] ? GROWTH[u.id][n][1] : null;
/* 몇 초 동안 빨라진다 */
const pep = (u, sec, k) => { if (u.down) return; u.fast = u.pep > 0 ? Math.max(u.fast, k) : k; u.pep = Math.max(u.pep, sec); };
/* 몇 초 동안 때리고 캐는 힘이 세진다 */
const brace = (u, sec, k) => { if (u.down) return; u.strong = u.brawn > 0 ? Math.max(u.strong, k) : k; u.brawn = Math.max(u.brawn, sec); };
const vigor = u => (u.brawn > 0 ? u.strong : 1) * (u.halo || u.block ? u.glory || 1 : 1) * (1 + dusky() * POWER.night);
/* 몇 초 동안 k배로 빨리 캔다 */
const haul = (u, sec, k) => { u.brisk = u.rush > 0 ? Math.max(u.brisk, k) : k; u.rush += sec; };
/* 다치는 것을 대신 받아 주는 껍데기 */
const guard = (u, hp, sec) => { if (u.down) return; u.shell = Math.min(u.max * 0.5, Math.max(0, u.shell) + hp); u.shellT = Math.max(u.shellT, sec); };
/* 체력을 채운다. over가 있으면 넘친 만큼 껍데기가 된다 */
const soothe = (w, q, over) => {
  if (w.down) return;
  const more = w.hp + w.max * q - w.max; w.hp = Math.min(w.max, w.hp + w.max * q);
  if (over && more > 0) guard(w, Math.min(more, Math.max(0, w.max * over.most - w.shell)), over.sec);
};
const glad = (w, n = 3) => { for (; n > 0; n--) run.bits.push({ x: w.x + rnd(-7, 7), y: w.y, z: rnd(5, 17), vx: 0, vy: 0, vz: rnd(16, 32), up: true, life: rnd(0.35, 0.65), col: pickOne(['#ff9a86', PAPER]), s: rnd(1, 1.8), a: rnd(0, 6), va: rnd(-6, 6) }); };
/* 붙어 있는 광물들. 대각선까지 본다 */
const nextTo = i => [...run.sides, W + 1, W - 1, 1 - W, -W - 1].map(d => i + d).filter(j => run.kind[j] === ORE);
/* list에 든 몬스터가 둘레 r 안에 가장 많은 바닥. 아무도 없으면 null */
const packOf = (list, r, u) => { let best = null, top = 0; for (const i of cells(i => run.kind[i] === FLOOR)) { const p = midOf(i), s = list.filter(m => far(m, p) < r + m.k.size).length - far(p, u) * 0.002; if (s > top) { top = s; best = p; } } return best; };
/* 둥글게 한 번 친다. 맞은 수를 돌려준다. push가 있으면 밀려난다 */
function thump(p, r, dmg, from, push = 0) {
  let n = 0;
  for (const m of foes()) if (far(m, p) < r + m.k.size) {
    n++; hurtMon(m, dmg, from);
    if (push && m.hp > 0 && !m.k.king && m.k !== GRUB && m.k !== JAIL) { const d = far(m, p) || 1; m.kt = 0.18; m.kx = (m.x - p.x) / d * push; m.ky = (m.y - p.y) / d * push; }
  }
  return n;
}
/* 포물선을 그리며 날아가는 것. 닿으면 f를 한다. art는 그림의 이름이다 */
const toss = (x0, y0, x1, y1, dur, art, f, wait = 0, high = 22) => run.tosses.push({ x0, y0, x1, y1, t: -wait / dur, dur, art, f, high, turn: rnd(0, 6) });
/* 우리 편의 불. 푸른 도깨비불이라 왕박쥐의 붉은 불과 헷갈리지 않는다. all은 다 타는 동안 주는 피해 */
const kindle = (x, y, r, sec, all) => run.pyres.push({ x, y, r, t: 0, dur: sec, next: 0.3, pow: all * 0.5 / sec, seed: rnd(0, 9) });
/* 몬스터나 광물이 가장 많이 늘어선 쪽. len은 뻗는 거리, wide는 반쪽 폭 */
function laneOf(u, len, wide, vein) {
  const list = vein ? ores().map(i => ({ i, ...midOf(i), k: { size: 4 } })) : foes();
  const lane = a => { let l = 0; while (l < len && at(Math.floor((u.x + Math.cos(a) * (l + 6)) / T), Math.floor((u.y + Math.sin(a) * (l + 6)) / T)) !== BED) l += 4; return l; };
  const on = (m, a, l) => { const dx = m.x - u.x, dy = m.y - u.y, s = dx * Math.cos(a) + dy * Math.sin(a); return s > -4 && s < l + 18 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < wide + m.k.size; };
  let best = null, top = -1;
  for (const a of [...list.map(m => Math.atan2(m.y - u.y, m.x - u.x)), ...Array.from({ length: 24 }, (_, k) => k / 12 * Math.PI)]) { const l = lane(a), s = list.reduce((n, m) => n + (on(m, a, l) ? 1 : 0), 0) + l * 0.0005; if (s > top) { top = s; best = { a, l }; } }
  return { ...best, hits: list.filter(m => on(m, best.a, best.l)) };
}
/* 모두 가까운 몬스터에게 뛰어들어 한 대씩 때린다. 되도록 서로 다른 몬스터를 고른다 */
function ambush(pow, who = run.heroes.filter(able)) {
  const due = new Map();
  who.forEach((u, n) => {
    const m = foes().sort((a, b) => far(a, u) + (due.get(a) || 0) * 60 - far(b, u) - (due.get(b) || 0) * 60)[0]; if (!m) return;
    due.set(m, (due.get(m) || 0) + 1); u.ore = -1;
    leap(u, beside(u, m), () => {
      Object.assign(u, { act: 'hit', aim: Math.atan2(m.y - u.y, m.x - u.x), work: 0.4, swing: 0.3 }); if (Math.abs(m.x - u.x) > 2) u.face = Math.sign(m.x - u.x);
      if (ready(m)) { const q = reachOf(m); hurtMon(m, u.atk * pow * vigor(u), u); ring(q.x, q.y, 14, PAPER, 0.24); chips(q.x, q.y, [PAPER, u.skin.lit], 6, 90); play('slap'); }
    }, n * 0.05, 0.18);
  });
  if (who.length) play('leap', 3);
}

/* 못 쓰는 상황이면 무엇이 없는지 그림 이름을 돌려준다. lit에는 스킬이 닿는 것을 담는다(스킬을 쓰는 순간 그것만 밝다).
   on은 연장이나 몬스터, i는 광물 칸, area는 [왼쪽 칸, 위 칸, 오른쪽 칸, 아래 칸] */
const SKILLS = {
  miner(u, v, lit) {
    if (!ores().length) return 'gold';
    const all = bud(u, 1);
    if (u.ore >= 0) lit.push({ i: u.ore });
    u.more = 0;
    for (const w of all ? run.heroes.filter(able) : [u]) { if (w !== u) lit.push({ on: w }); haul(w, all ? v * all.part : v, all ? all.fast : 3); w.think = 0; ring(w.x, w.y, 20, w.skin.lit); }
    play('card');
  },
  bomber(u, v, lit) {
    const hunt = bud(u, 1); let best = null, top = 0;
    if (hunt && !foes().length) return 'spider';
    for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) {
      const p = midOf(r * W + c);
      let s = 0;
      for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (at(x, y) === ORE) s += (1 + run.what[y * W + x].gold * 0.03) * (hunt ? 0.1 : 1);
      for (const m of foes()) if (far(m, p) < 26) s += hunt ? 1 : 0.7;
      if (s > top) { top = s; best = { ...p, c, r }; }
    }
    if (!best) return 'gold';
    lit.push({ area: [best.c - 1, best.r - 1, best.c + 1, best.r + 1] });
    if (hunt) for (const m of foes()) if (far(m, best) < 26 + m.k.size / 2) lit.push({ on: m });
    u.trip = true; u.ore = -1; u.think = 0;
    run.trips.push({ kind: 'bomb', u, x0: u.x, y0: u.y, x1: best.x, y1: best.y, t: 0, dmg: v, area: lit[0].area });
    play('shoot');
  },
  /* 땅속으로 들어가 보물 상자를 메고 솟는다. 갈래를 바꾸면 상자 대신 센 몬스터를 묻는다 */
  mole(u, v, lit) {
    const more = bud(u, 0), bury = bud(u, 1), rise = bud(u, 2), often = bud(u, 3);
    chips(u.x, u.y, dirt(), 16, 66); u.ore = -1; u.think = 0; play('crash');
    if (bury) {
      const list = strikers().sort((a, b) => b.hp - a.hp).slice(0, often ? 1 : bury.n); if (!list.length) return 'spider';
      for (const m of list) lit.push({ on: m });
      u.away = 0.35 + list.length * 0.2;
      list.forEach((m, n) => later(0.2 + n * 0.2, () => { if (!ready(m)) return; chips(m.x, m.y, dirt(), 10, 66); ring(m.x, m.y, 15, u.skin.lit); mire(m, m.k.king ? bury.king : bury.sec, bury.soft); }));
      return void later(u.away, () => {
        const p = rise && !u.down && packOf(strikers(), rise.r * 0.8, u); if (p) { u.x = p.x; u.y = p.y; }
        chips(u.x, u.y, dirt(), rise ? 20 : 12, rise ? 110 : 60); if (rise) spring(u, u, rise);
      });
    }
    u.away = 0.55; later(0.5, () => unearth(u, often ? 1 : 2 + (more ? more.more : 0), v * (often ? often.part : 1), rise));
  },
  robot(u, v, lit) {
    const again = bud(u, 0), both = bud(u, 1), rail = bud(u, 2), push = bud(u, 3), list = [];
    for (const [across, n] of [[true, H], [false, W]]) for (let k = 1; k < n - 1; k++) {
      let s = 0;
      for (let j = 1; j < (across ? W : H) - 1; j++) { const i = across ? k * W + j : j * W + k; if (run.kind[i] === ORE) s += 1 + run.what[i].gold * 0.03; }
      for (const m of foes()) if (Math.abs((across ? m.y : m.x) - (k + 0.5) * T) < 13) s += push ? 1.1 : 0.6;
      if (s > 0) list.push({ across, k, s });
    }
    const best = list.sort((a, b) => b.s - a.s)[0]; if (!best) return 'gold';
    const more = both && list.find(o => o.across !== best.across);
    for (const o of more ? [best, more] : [best]) lit.push({ area: rowOf(o) });
    u.trip = true; u.ore = -1; u.think = 0;
    run.trips.push({ kind: 'bore', u, x0: u.x, y0: u.y, ...laneFrom(u, best), dmg: v * (both ? both.pow : 1), hit: new Set(), t: 0, again: again ? again.pow : 0, queue: more ? [more] : [], rail, push, load: [] });
    thud(0.6);
    play('drill');
  },
  shield(u, v, lit) {
    const shake = bud(u, 1), store = bud(u, 2), half = bud(u, 3), sec = shake ? v * shake.part : v;
    if (shake) {
      const list = strikers().filter(m => far(m, u) < shake.r + m.k.size); if (!list.length) return 'spider';
      for (const m of list) { lit.push({ on: m }); later(far(m, u) * 0.002, () => { if (m.hp > 0) { m.daze = Math.max(m.daze || 0, sec * (m.k.king ? 0.5 : 1)); m.path = []; } }); }
      u.snap = 0.5; for (let n = 0; n < 4; n++) ring(u.x, u.y, shake.r - n * 14, n % 2 ? PAPER : u.skin.lit, 0.6, n * 0.09);
    } else {
      if (!foes().length) return 'spider';
      for (const m of foes()) lit.push({ on: m });
      u.taunt += v;
      for (let n = 0; n < 3; n++) ring(u.x, u.y, 74, u.skin.lit, 0.55, n * 0.12);
      for (const m of foes()) m.think = 0;
    }
    if (store) u.store = { t: (shake ? sec : u.taunt) + 0.05, sum: 0, r: store.r, pow: u.atk * store.pow };
    if (half) run.ward = Math.max(run.ward, sec);
    play('gong');
  },
  sword(u, v, lit) {
    const two = bud(u, 0), hurl = bud(u, 1), three = bud(u, 3), many = three ? three.n : 1, pow = v * (three ? three.pow : 1);
    if (hurl) {
      /* 뛰어들지 않고 날을 던진다. 날은 끝까지 갔다가 돌아온다 */
      if (!foes().length) return 'spider';
      const { a, l, hits } = laneOf(u, hurl.len, 12);
      for (const m of hits) lit.push({ on: m });
      for (let k = 0; k < many; k++) { const way = a + (k - (many - 1) / 2) * 0.55, len = Math.max(48, many > 1 ? hurl.len * 0.8 : l + 10); run.blades.push({ u, x0: u.x, y0: u.y, x1: u.x + Math.cos(way) * len, y1: u.y + Math.sin(way) * len, x: u.x, y: u.y, len, pos: 0, way: 1, laps: two ? 2 : 1, dmg: pow * hurl.pow, next: two ? two.pow : 1, hit: new Set(), t: -CFG.focus * SLOW, done: false }); }
      Object.assign(u, { act: 'hit', aim: a, work: 0.5, swing: u.h.gap }); if (Math.abs(Math.cos(a)) > 0.15) u.face = Math.sign(Math.cos(a));
      play('slash'); return;
    }
    const spots = []; let left = foes();
    for (let k = 0; k < many; k++) { const p = packOf(left, 24, u); if (!p) break; spots.push(p); left = left.filter(m => far(m, p) >= 26 + m.k.size); }
    if (!spots.length) return 'spider';
    for (const m of foes()) if (spots.some(p => far(m, p) < 26 + m.k.size)) lit.push({ on: m });
    const cutAt = (p, r, d) => { ring(p.x, p.y, r + 4, u.skin.lit, 0.3); play('slash'); sip(u, thump(p, r, d, u)); };
    /* 느려진 동안은 제자리에서 보여 주고, 풀리는 순간 뛰어든다 */
    leap(u, spots[0], () => {
      u.spin = 0.42; u.sweep = 25; cutAt(u, 26, pow);
      if (two) later(0.36, () => { if (u.down) return; u.spin = 0.42; u.sweep = two.r; cutAt(u, two.r, pow * two.pow); });
    }, CFG.focus * SLOW);
    /* 나뉘어 나간 그림자들 */
    spots.slice(1).forEach((p, k) => {
      const wait = CFG.focus * SLOW + k * 0.05; ghost(u, u, p, 0.16, wait, two ? 0.86 : 0.5, 26);
      later(wait + 0.16, () => { cutAt(p, 26, pow); if (two) later(0.36, () => cutAt(p, two.r, pow * two.pow)); });
    });
    play('slash');
  },
  archer(u, v, lit) {
    const stun = bud(u, 0), one = bud(u, 1), hop = bud(u, 2), rocks = bud(u, 3), all = foes(), veins = rocks ? ores().sort((a, b) => far(midOf(a), u) - far(midOf(b), u)).slice(0, rocks.n) : [];
    if (!all.length && !veins.length) return 'spider';
    const aim = one ? all.sort((a, b) => b.hp - a.hp).slice(0, 1) : all, n4 = one ? one.n : 4, dmg = v * (one ? one.pow : 1) * (rocks ? rocks.mon : 1) / n4;
    for (const m of aim) lit.push({ on: m }); for (const i of veins) lit.push({ i });
    aim.forEach((m, n) => { for (let k = 0; k < n4; k++) run.shots.push({ fall: 0.2 + n * 0.05 + k * (one ? 0.055 : 0.08), dx: rnd(-5, 5), m, dmg, seek: !!one, daze: stun && k === n4 - 1 ? stun.daze : 0, hop }); });
    veins.forEach((i, n) => { for (let k = 0; k < 2; k++) run.shots.push({ fall: 0.24 + n * 0.05 + k * 0.1, dx: rnd(-4, 4), m: { ...midOf(i), hp: 1 }, i, dmg: v * rocks.ore / 2 }); });
    play('slash');
  },
  mage(u, v, lit) {
    const soft = bud(u, 0), whirl = bud(u, 1), pop = bud(u, 2), tick = bud(u, 3), sec = v * (tick ? tick.part : 1), list = whirl ? strikers() : foes();
    if (!list.length) return 'spider';
    for (const m of list) lit.push({ on: m });
    if (whirl) {
      /* 가장 많이 모인 자리로 모두 빨려 들어가 뱅뱅 돈다 */
      const p = packOf(list, 60, u) || u; ring(p.x, p.y, 44, PAPER, 0.6); ring(p.x, p.y, 30, '#a9e2f2', 0.6, 0.1); run.twist = { x: p.x, y: p.y, t: 0 };
      list.forEach((m, n) => {
        if (m.k.king) { m.daze = Math.max(m.daze || 0, sec * whirl.part * 0.5); return; }
        const a = n * 2.4, d = n ? 6 + n * 1.1 : 0, q = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * 0.8 }, to = solid(Math.floor(q.x / T), Math.floor(q.y / T)) ? p : q;
        quit(m); m.fling = { x0: m.x, y0: m.y, x1: to.x, y1: to.y, t: -n * 0.03, dur: 0.5, dmg: pop ? u.atk * pop.pow : 0, daze: sec * whirl.part, ice: !!pop };
      });
    } else { run.frozen = Math.max(0, run.frozen) + sec; run.brittle = soft ? soft.soft : 1; run.thaw = pop ? u.atk * pop.pow : 0; }
    if (tick) run.still = Math.max(run.still, sec);
    run.gust = 0.7; douse();
    play('wind');
  },
  healer(u, v, lit) {
    const over = bud(u, 0), pour = bud(u, 1), wake = bud(u, 2), slow = bud(u, 3);
    const fell = run.heroes.filter(w => w.down).sort((a, b) => b.max - a.max).slice(0, wake ? 9 : 1), wet = pour ? foes().filter(m => far(m, u) < pour.r + m.k.size) : [];
    if (!fell.length && !run.blazes.length && !wet.length && !over && !run.tale && run.heroes.every(w => w.hp > w.max * 0.98)) return 'heart';
    for (const w of run.heroes) if (w !== u) lit.push({ on: w }); for (const m of wet) lit.push({ on: m });
    for (const w of fell) { Object.assign(w, { down: false, hp: slow ? w.max * 0.15 : 1, think: 0, joy: 0.9, grace: slow ? 1 : 0 }); say(`${w.h.name}, 일어났다`); }
    const q = v / 100 * (pour ? pour.part : 1) * (slow ? slow.more : 1);
    for (const w of run.heroes) if (!w.down) { if (slow) w.drip = { t: slow.sec, q: q / slow.sec, over }; else soothe(w, q, over); steam(w); ring(w.x, w.y, 15, u.skin.lit); }
    wet.forEach((m, n) => { const p = reachOf(m); toss(u.x, u.y - 16, p.x, p.y, 0.3, 'tea', () => { if (m.hp <= 0) return; hurtMon(m, u.atk * pour.pow, u); steam(m); play('splat'); }, n * 0.03); });
    douse(); play('pour');
  },
  clock(u, v) {
    const quick = bud(u, 0), back = bud(u, 1), late = bud(u, 2), push = bud(u, 3), sec = v * (back ? back.part : 1) * (push ? push.part : 1) * (late && run.time <= late.sec ? late.more : 1);
    /* 늘어난 시간은 작은 시계가 되어 하나씩 막대로 날아간다 */
    const n = Math.max(1, Math.round(sec));
    for (let i = 0; i < n; i++) run.scraps.push({ back: true, x: u.x, y: u.y - 14, d: sec / n, t: -0.1 - i * 0.07, turn: rnd(0, 6) });
    run.nap = 1.6;
    if (quick) for (const w of run.heroes) pep(w, Math.max(3, sec), quick.fast);
    if (back) for (const w of run.heroes) rewind(w);
    if (push) run.heroes.filter(w => w !== u && w.cool > 0).forEach((w, k) => later(0.12 + k * 0.08, () => { w.cool = Math.max(0.0001, w.cool - v * push.more); ring(w.x, w.y, 17, FIRE, 0.4); }));
    ring(u.x, u.y, 40, u.skin.lit, 0.5);
    play('snore');
  },
};
/* 보물 상자가 땅에서 솟는다. n은 든 광물 수, sec은 든 시간(초). 광물은 문으로, 시간은 막대로 날아간다. 삽은 상자 옆에 선다 */
const LIFT = 0.34;   // 솟은 상자의 뚜껑이 열리기까지(초)
function unearth(u, n, sec, rise, big) {
  if (u.down) return;
  const spot = [[u.face, 0], [-u.face, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: u.x + x * 16, y: u.y + y * 13 })).find(p => at(Math.floor(p.x / T), Math.floor(p.y / T)) === FLOOR) || { x: u.x, y: u.y };
  const o = { x: spot.x, y: spot.y + 5, t: 0, big, dur: LIFT + 0.5 + n * 0.1, skin: u.skin }; run.chests.push(o); u.joy = Math.max(u.joy, 0.9);
  chips(o.x, o.y - 3, dirt(), big ? 26 : 15, big ? 120 : 88); ring(o.x, o.y - 4, big ? 30 : 20, u.skin.lit, 0.34); play('pop');
  later(LIFT, () => {
    const best = ORES.filter(k => run.floor >= k.from).sort((a, b) => b.gold - a.gold), top = o.y - (big ? 24 : 15); play('chest');
    chips(o.x, top, [GOLD, '#ffe58c', PAPER], big ? 26 : 14, big ? 130 : 96); for (let k = 0; k < (big ? 3 : 2); k++) ring(o.x, o.y - 8, 22 + k * 13, k % 2 ? PAPER : GOLD, 0.42, k * 0.06);
    if (rise) spring(u, o, rise);
    for (let k = 0; k < n; k++) later(0.05 + k * 0.1, () => gain(o.x + (k - (n - 1) / 2) * 5, top, (run.floor > 2 && k % 2 && best[0] || ORES.find(b => b.id === 'gold')).id, 1));
    const m = Math.max(1, Math.round(sec)); for (let k = 0; k < m; k++) run.scraps.push({ back: true, x: o.x + (k - (m - 1) / 2) * 6, y: top, d: sec / m, t: -0.12 - k * 0.07, turn: rnd(0, 6) });
  });
}
/* 튕기는 뚜껑이나 솟아오르는 삽이 둘레의 몬스터를 쳐 낸다 */
function spring(u, p, k) { for (let n = 0; n < 2; n++) ring(p.x, p.y, k.r + n * 10, n ? run.th.edge : PAPER, 0.34, n * 0.05); thump(p, k.r, u.atk * k.pow, u, 150); thud(0.4); play('slam'); }
/* 낫이 벤 수만큼 모두의 체력이 찬다 */
function sip(u, n) { const k = u.id === 'sword' && bud(u, 2); if (!k || !n) return; for (const w of run.heroes) if (w.hp < w.max) { soothe(w, k.heal * n); glad(w, 2); } }
/* 목만 남기고 묻는다. 묻힌 동안은 꼼짝 못 하고 더 크게 다친다 */
function mire(m, sec, soft) { quit(m); Object.assign(m, { mire: sec, soft, path: [], up: 0 }); chips(m.x, m.y + 2, dirt(), 12, 80); play('bury'); }
/* 하던 짓을 멈춘다. 이고 가던 광물은 떨어뜨린다 */
function quit(m) { if (m.load) { yieldUp(m); m.speed = m.k.speed; } if (m.st === 'swell' || m.st === 'aim') m.st = ''; }
/* 몸은 가만히 있고 그림자만 나가 싸운다 */
const ghost = (u, a, b, dur, wait, stay, r = 0) => run.ghosts.push({ id: u.id, form: u.form, skin: u.skin, x0: a.x, y0: a.y, x1: b.x, y1: b.y, t: -wait, dur, stay, r, face: b.x < a.x ? -1 : 1 });
/* 드릴이 뚫는 줄 */
const rowOf = o => o.across ? [1, o.k, W - 2, o.k] : [o.k, 1, o.k, H - 2];
const laneFrom = (u, o) => { const len = (o.across ? W : H) * T, rev = (o.across ? u.x : u.y) > len / 2; return { across: o.across, k: o.k, len, pos: rev ? len - T : T, way: rev ? -1 : 1, area: rowOf(o), fx: u.x, fy: u.y }; };
/* 몇 초 전의 체력으로 돌아간다. 그때 서 있었으면 다시 일어난다 */
function rewind(w) {
  const was = w.log?.[0] || 0; if (was <= w.hp) return;
  if (w.down) { Object.assign(w, { down: false, think: 0, joy: 0.9, grace: 1 }); say(`${w.h.name}, 일어났다`); }
  w.hp = Math.min(w.max, was); ring(w.x, w.y, 24, PAPER, 0.4); ring(w.x, w.y, 15, GOLD, 0.4, 0.08); glad(w, 5);
}
const FOUND = { ...ORES.find(o => o.id === 'gold'), ...CFG.gild };   // 방망이가 만든 금
/* 방망이가 두드린 광물이 무른 금이 된다 */
function gild(i, hp = FOUND.hp) {
  if (run.kind[i] !== ORE) return;
  const p = midOf(i);
  run.what[i] = FOUND; run.hp[i] = run.max[i] = hp * (run.toy ? 1 : run.law.rockHp(run.floor)); run.jolt[i] = 0.2;
  repaint(i); chips(p.x, p.y, [GOLD, '#fff0a8', PAPER], 7, 90); ring(p.x, p.y, 13, GOLD);
}
/* 방망이의 금을 얻을 때마다 모두 빨라진다 */
function glee() { for (const u of run.heroes) { const k = u.id === 'club' && !u.down && bud(u, 2); if (k) for (const w of run.heroes) pep(w, k.sec, k.fast); } }
/* 몬스터 바로 곁의 바닥 */
const beside = (u, m) => {
  const dx = u.x - m.x, dy = u.y - m.y, d = Math.hypot(dx, dy) || 1, p = { x: m.x + dx / d * 13, y: m.y + dy / d * 13 };
  if (!solid(Math.floor(p.x / T), Math.floor(p.y / T))) return p;
  const i = cells(j => run.kind[j] === FLOOR).sort((a, b) => far(midOf(a), m) - far(midOf(b), m))[0];
  return midOf(i);
};
Object.assign(SKILLS, {
  /* 센 것부터 하나씩 뛰어가 자른다. 왕지네는 커서 큰 상처만 난다 */
  snips(u, v, lit) {
    const heal = bud(u, 0), weak = bud(u, 1), pop = bud(u, 2), vein = bud(u, 3), most = Math.max(1, Math.floor(v + 0.001) + (weak ? weak.more : 0) - (vein ? vein.less : 0));
    const list = foes().sort((a, b) => weak ? a.hp - b.hp : b.hp - a.hp).slice(0, most);
    if (!list.length) return 'spider';
    for (const m of list) lit.push({ on: m });
    const next = (n, wait) => {
      const m = list.slice(n).find(o => ready(o)); if (!m) return;
      leap(u, beside(u, m), () => {
        u.snap = 0.34; u.face = m.x < u.x ? -1 : 1; play('snip');
        if (m.hp > 0) {
          const q = stateOf(m), p = { x: m.x, y: m.y };
          if (m.k.king) { hurtMon(m, m.max * CFG.snipBoss, u); ring(m.x, m.y, 40, PAPER, 0.3); }
          else { halve(m, q); hurtMon(m, 99999); }
          if (heal) for (const w of run.heroes) { soothe(w, heal.heal); glad(w, 2); }
          if (pop) { run.rings.push({ x: p.x, y: p.y, r: pop.r, burst: true, dur: 0.32, t: 0 }); play('boom'); for (const o of foes()) if (o !== m && far(o, p) < pop.r + o.k.size) hurtMon(o, m.max * pop.pow, { ...p }); }
          if (vein) for (const i of ores()) if (far(midOf(i), p) < vein.r) { hitTile(i, run.max[i] * vein.pow); const o = midOf(i); run.cuts.push({ x: o.x, y: o.y - 2, a: -0.7, len: 11, t: 0 }); }
        }
        next(list.indexOf(m) + 1, 0.14);
      }, wait);
    };
    next(0, CFG.focus * SLOW);
    play('slash');
  },
  hat(u, v, lit) {
    const strong = bud(u, 0), doll = bud(u, 1), quick = bud(u, 2), jump = bud(u, 3), sec = v * (doll ? doll.more : 1) * (jump ? jump.part : 1);
    if (!foes().length && !run.mon.some(m => m.k === JAIL)) return 'spider';   // 머리 위에서 노리는 창살거미도 못 찾게 된다
    for (const w of run.heroes) if (w !== u && !w.down) lit.push({ on: w });
    if (doll) {
      /* 숨는 대신 허수아비가 서서 모두 끌어모은다 */
      const q = { x: u.x + u.face * 30, y: u.y }, p = cells(i => run.kind[i] === FLOOR && far(midOf(i), u) > 20).map(midOf).sort((a, b) => far(a, q) - far(b, q))[0] || u; run.decoy = { dummy: true, h: {}, x: p.x, y: p.y, hp: u.max * doll.hp, max: u.max * doll.hp, t: 0, dur: sec, down: false, away: 0, trip: false, jail: null, flash: 0, face: u.face };
      chips(p.x, p.y, ['#e0b45a', PAPER, '#8a6428'], 14, 80); ring(p.x, p.y, 26, PAPER, 0.4); for (const m of run.mon) m.think = 0;
    } else {
      run.hide = Math.max(0, run.hide) + sec;
      for (const w of run.heroes) if (!w.down) chips(w.x, w.y, [PAPER, w.skin.lit], 7, 60);
      for (const m of run.mon) if (m.k !== GRUB) { m.foe = null; m.path = []; m.think = rnd(0, 0.2); if (m.st === 'swell' || m.st === 'aim') m.st = ''; }
      ring(u.x, u.y, 60, PAPER, 0.5);
    }
    if (strong) for (const w of run.heroes) brace(w, sec, strong.pow);
    if (quick) for (const w of run.heroes) pep(w, sec, quick.fast);
    run.jump = jump ? jump.pow : 0;
    play('hide');
  },
  club(u, v, lit) {
    const turn = bud(u, 1), hard = bud(u, 3), pose = () => Object.assign(u, { act: 'dig', aim: u.face < 0 ? Math.PI : 0, work: 0.4, swing: paceOf(u) });
    if (turn) {
      /* 광물 대신 몬스터를 두드린다. 왕은 너무 커서 크게 다치기만 한다 */
      const all = strikers(), king = all.find(m => m.k.king), list = all.filter(m => !m.k.king).sort((a, b) => hard ? b.hp - a.hp : far(a, u) - far(b, u)).slice(0, Math.max(1, Math.round(v * turn.part) - (hard ? 1 : 0)));
      if (king && (hard || !list.length)) list.push(king);
      if (!list.length) return 'spider';
      for (const m of list) lit.push({ on: m });
      u.ore = -1;
      leap(u, beside(u, list[0]), () => {
        pose(); play('jackpot'); ring(u.x, u.y, 40, GOLD, 0.4);
        list.forEach((m, n) => later(0.03 + n * 0.1, () => {
          if (!ready(m)) return;
          const q = reachOf(m); chips(q.x, q.y, [GOLD, '#fff0a8', PAPER], 12, 90); ring(q.x, q.y, 15, GOLD);
          if (m.k.king) return hurtMon(m, m.max * turn.king, u);
          hurtMon(m, 99999); if (m.hp <= 0) { gain(q.x, q.y, 'gold'); glee(); }
        }));
      }, CFG.focus * SLOW, 0.22);
      play('slash'); return;
    }
    /* 광물이 가장 가까이 모인 바닥에 내려서서, 가까운 광물부터 정한 수만큼 바꾼다. 이미 무른 금은 건너뛴다 */
    const most = Math.max(1, Math.floor(v + 0.001) - (hard ? hard.less : 0)); let veins = ores().filter(i => run.what[i] !== FOUND);
    if (!veins.length) return 'gold';
    if (hard) veins = veins.sort((a, b) => run.hp[b] - run.hp[a]).slice(0, most);
    let p, list, low = 1e9;
    for (const q of cells(i => run.kind[i] === FLOOR && !run.pits.includes(i)).map(midOf)) {
      const a = veins.map(i => ({ i, d: far(midOf(i), q) })).sort((a, b) => a.d - b.d).slice(0, most), s = a.reduce((n, o) => n + o.d, 0) + far(q, u) * 0.3;
      if (s < low) { low = s; p = q; list = a; }
    }
    for (const { i } of list) lit.push({ i });
    u.ore = -1;
    leap(u, p, () => {
      pose(); play('jackpot'); ring(p.x, p.y, Math.max(36, list.at(-1).d + 12), GOLD, 0.4);
      list.forEach(({ i, d }, n) => later(0.03 + n * 0.05 + d * 0.002, () => gild(i)));
    }, CFG.focus * SLOW, 0.22);
    play('slash');
  },
  /* 가까운 몬스터부터 차례로 깔고 지나간다 */
  mill(u, v, lit) {
    const slow = bud(u, 0), grind = bud(u, 1), more = bud(u, 2), stay = bud(u, 3);
    if (stay) {
      /* 제자리에서 돌며 빨아들인다. 광물을 갈 때는 닿는 광물을 모두 간다 */
      const r = grind ? 42 : stay.r, near = grind ? ores().filter(i => far(midOf(i), u) < r) : strikers().filter(m => far(m, u) < r + m.k.size);
      if (!near.length) return grind ? 'gold' : 'spider';
      for (const o of near) lit.push(grind ? { i: o } : { on: o });
      u.trip = true; u.ore = -1; u.path = []; u.think = 0;
      run.trips.push({ kind: 'whirl', u, x0: u.x, y0: u.y, t: 0, dur: stay.sec, r, next: 0.1, n: 0, dmg: v * stay.pow / (stay.sec / 0.25), grind, slow, more: more ? more.more : 0, spin: 0 });
      play('roll'); return;
    }
    const left = grind ? ores().map(i => ({ i, ...midOf(i), get hp() { return run.kind[i] === ORE ? 1 : 0; }, k: { size: 5 } })) : foes(), list = [], most = grind ? grind.n : CFG.rolls;
    for (let p = u; list.length < most && left.length;) { left.sort((a, b) => far(b, p) - far(a, p)); const m = left.pop(); if (list.length && far(m, p) > 90) break; list.push(m); p = m; }
    if (!list.length) return grind ? 'gold' : 'spider';
    for (const m of list) lit.push(grind ? { i: m.i } : { on: m });
    u.trip = true; u.ore = -1; u.path = []; u.think = 0;
    run.trips.push({ kind: 'roll', u, x0: u.x, y0: u.y, list, dmg: v, spin: 0, t: 0, grind, slow, more: more ? more.more : 0, hit: new Set() });
    play('roll');
  },
  gong(u, v, lit) {
    const sharp = bud(u, 0), one = bud(u, 1), stun = bud(u, 2), wake = bud(u, 3), thing = wake && run.things.filter(o => o.used && o.t > 1).sort((a, b) => far(a, u) - far(b, u))[0];
    let list = run.heroes.filter(w => w.id !== u.id && !w.down && w.cool > 0 && (w.arts[0] === w.id || !w.arts.includes('gong')));   /* 징끼리 서로 채워 주면 끝이 없다 */
    if (one) list = list.sort((a, b) => b.cool - a.cool).slice(0, 1);
    if (!list.length && !thing) return 'tick';
    for (const w of list) lit.push({ on: w });
    u.snap = 0.5; u.work = 0;
    for (let n = 0; n < 4; n++) ring(u.x, u.y - 6, 60 + n * 22, n % 2 ? PAPER : GOLD, 0.7, n * 0.1);
    list.forEach((w, n) => later(0.1 + n * 0.07, () => { if (w.down) return; w.cool = wake ? Math.max(0.0001, w.cool - w.full * wake.part) : 0.0001; if (sharp) w.sharp = sharp.more; ring(w.x, w.y, 17, sharp ? GOLD : FIRE, 0.4); }));
    if (stun) for (const m of strikers()) later(far(m, u) * 0.0016, () => { if (m.hp > 0) m.daze = Math.max(m.daze || 0, stun.daze * (m.k.king ? 0.5 : 1)); });
    if (thing) later(0.3, () => revive(thing));
    play('jing');
  },
  /* 몬스터는 연장들에게서 가장 먼 바닥으로 날아가고, 밤벌레는 삼킨 시간을 토해 낸다. 왕지네는 무거워서 비틀거리기만 한다 */
  broom(u, v, lit) {
    const hard = bud(u, 0), aim = bud(u, 1), scoop = bud(u, 2), lay = bud(u, 3);
    const list = run.mon.filter(m => m.hp > 0 && (m.k === GRUB ? m.st === 'sit' || m.st === 'rise' : ready(m))), veins = scoop ? ores().filter(i => wearOf(i) >= scoop.part).sort((a, b) => wearOf(b) - wearOf(a)).slice(0, scoop.most) : [];
    if (!list.length && !veins.length) return 'spider';
    for (const m of list) lit.push({ on: m }); for (const i of veins) lit.push({ i });
    const team = run.heroes.filter(here), c = { x: team.reduce((s, w) => s + w.x, 0) / team.length, y: team.reduce((s, w) => s + w.y, 0) / team.length };
    const floor = cells(i => run.kind[i] === FLOOR).map(midOf), goal = aim && goalOf(list), end = goal ? floor.reduce((a, b) => far(a, goal) < far(b, goal) ? a : b) : floor.reduce((a, b) => far(a, c) > far(b, c) ? a : b), spots = floor.sort((a, b) => far(a, end) - far(b, end));
    let n = 0;
    for (const m of list) {
      if (m.k === GRUB || m.k === JAIL) later(0.1, () => hurtMon(m, 99999));
      else if (m.k.king) later(0.16, () => { hurtMon(m, v * 2 * (hard ? hard.pow * 0.6 : 1), u); m.flat = 1; });
      else {
        if (m.load) { yieldUp(m); m.speed = m.k.speed; }   /* 이고 가던 광물을 떨어뜨린다 */
        if (m.st === 'swell') m.st = '';
        const p = spots[Math.min(goal ? n++ >> 1 : n++, spots.length - 1)]; m.fling = { x0: m.x, y0: m.y, x1: p.x + rnd(-3, 3), y1: p.y + rnd(-3, 3), t: -0.06 - far(m, u) * 0.0012, dur: 0.5, dmg: v * (hard ? hard.pow : 1) * (lay ? 0 : 1), slam: !!hard, daze: lay ? lay.daze : 0 }; }
    }
    veins.forEach((i, k) => later(0.1 + k * 0.1, () => { if (run.kind[i] === ORE) hitTile(i, 9999); }));
    run.sweep = { x: u.x, y: u.y - 4, a: Math.atan2(end.y - u.y, end.x - u.x), t: 0 };
    u.act = 'hit'; u.aim = run.sweep.a; u.work = 0.5; u.swing = u.h.gap; if (Math.abs(end.x - u.x) > 2) u.face = Math.sign(end.x - u.x);
    play('sweep');
  },
});
/* 잘린 몬스터가 두 동강 나 미끄러진다 */
const halve = (m, q) => { if (m.k !== GRUB && m.k !== JAIL && !m.frog) run.halves.push({ id: q.id, x: q.x, y: q.y - q.up, k: q.k, turn: m.turn, run: m.run, t: 0 }); };
/* 빗자루가 몬스터를 몰아넣을 물건. 몬스터들에게서 가까운 것을 고르고, 수정은 둘 사이로 몬다 */
function goalOf(list) {
  const left = run.things.filter(o => !o.used); if (!left.length || !list.length) return null;
  const c = { x: list.reduce((s, m) => s + m.x, 0) / list.length, y: list.reduce((s, m) => s + m.y, 0) / list.length }, o = left.sort((a, b) => far(a, c) - far(b, c))[0];
  if (o.id !== 'crystal') return o;
  const [a, b] = loopOf(o)[0]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
/* 다 쓴 물건을 되살린다. 화약통은 있던 자리에 다시 선다 */
function revive(o) {
  if (o.post && run.kind[o.i] !== POST) { if (run.kind[o.i] !== FLOOR || run.heroes.some(u => cellOf(u) === o.i) || run.mon.some(m => cellOf(m) === o.i)) return; run.kind[o.i] = POST; run.what[o.i] = null; repaint(o.i); }
  Object.assign(o, { used: false, gone: false, down: false, wet: null, t: 0, show: 0, shine: 1 });
  ring(o.x, o.y - 6, 26, GOLD, 0.45); chips(o.x, o.y - 8, [GOLD, PAPER], 12, 90); play('halo');
}
/* 불이 붙은 몬스터는 세 번에 걸쳐 데인다. more.wide는 곁까지 번지는 불, more.give는 잡을 때마다 돌려받는 시간 */
const ignite = (m, dmg, more) => run.fires.push({ m, x: m.x, y: m.y, up: 0, size: m.k.size, t: 0, left: 3, dmg: dmg / 3, seed: rnd(0, 9), ...more });
const reachOf = m => { const q = stateOf(m); return m.k === GRUB || m.k.gulp ? { x: m.x, y: m.y - (m.k.gulp ? 15 : 8) } : m.k === JAIL ? { x: m.x, y: m.y - 24 } : { x: q.x, y: q.y - q.up - 3 }; };
Object.assign(SKILLS, {
  /* 연장들이 가장 시달리는 자리에 빛기둥을 세운다. 안에 든 몬스터는 데인다 */
  angel(u, v, lit) {
    if (!foes().length) return 'spider';
    const heal = bud(u, 0), hunts = bud(u, 1), quick = bud(u, 2), three = bud(u, 3), { burn } = CFG.holy, r = CFG.holy.r * (three ? three.r : 1), team = run.heroes.filter(here), need = w => 1 + foes().filter(m => m.foe === w || far(m, w) < 26).length * 0.7 + (1 - w.hp / w.max) * 2, want = new Map(team.map(w => [w, need(w)])), spots = [];
    const floor = cells(i => run.kind[i] === FLOOR).map(midOf); let left = hunts ? foes() : team;
    for (let k = 0; k < (three ? three.n : 1); k++) {
      let p = k ? null : u, top = k ? 0 : -1e9;
      for (const q of floor) { const s = left.reduce((n, w) => n + (within(w, { ...q, r: r * 0.86 }) ? want.get(w) || 1 : 0) - far(w, q) * 0.002, 0); if (s > top && !spots.some(o => far(o, q) < r)) { top = s; p = q; } }
      if (!p) break;
      spots.push({ x: p.x, y: p.y, r }); left = left.filter(w => !within(w, spots.at(-1)));
    }
    const more = run.holy ? run.holy.dur - run.holy.t : 0;
    run.holy = { spots, t: 0, dur: v + more, next: 0.25, pow: u.atk * burn * (hunts ? hunts.burn : 1), hunt: hunts ? hunts.speed : 0, heal: heal ? heal.heal : 0, fast: quick ? quick.fast : 0 };
    for (const w of hunts ? foes().filter(m => spots.some(o => within(m, o))) : team.filter(blest)) lit.push({ on: w });
    u.snap = 0.7;
    for (const p of spots) for (let n = 0; n < 3; n++) ring(p.x, p.y - 4, r + 6 + n * 16, n % 2 ? PAPER : GOLD, 0.6, n * 0.1);
    play('holy');
  },
  /* 시계에서 세 조각을 뜯어 삼키고 그 힘으로 모두 태운다 */
  demon(u, v, lit) {
    const back = bud(u, 0), own = bud(u, 1), near = bud(u, 2), rock = bud(u, 3), veins = rock ? ores() : [];
    if (!foes().length && !veins.length) return 'spider';
    const n = own ? 0 : run.dive ? PLAY.pact : CFG.pact;
    if (run.time < n + 1) return 'tick';
    if (own && u.hp <= u.max * own.hp + 1) return 'heart';
    for (const m of foes()) lit.push({ on: m }); for (const i of veins) lit.push({ i });
    if (own) { u.hp -= u.max * own.hp; u.flash = 0.2; chips(u.x, u.y - 8, [RED, '#ff9a86'], 12, 80); } else { run.time -= n; if (!run.toy) nip(n); }
    for (let i = 0; i < n; i++) run.scraps.push({ u, t: -i * 0.09, turn: rnd(0, 6) });
    u.snap = 1.1; play('rip');
    later(n * 0.09 + 0.26, () => {
      const more = { wide: near, give: back && { ...back, sum: 0 } };
      foes().forEach((m, k) => later(k * 0.03, () => { if (m.hp > 0) ignite(m, v * (rock ? rock.mon : 1), more); }));
      for (const i of veins) later(rnd(0, 0.3), () => { if (run.kind[i] !== ORE) return; const p = midOf(i); run.burns.set(i, { t: 0.7, pow: 0 }); chips(p.x, p.y, [RED, GOLD], 3, 60); hitTile(i, v * rock.ore); });
      for (let k = 0; k < 2; k++) ring(u.x, u.y, 70 + k * 40, k ? GOLD : RED, 0.5, k * 0.08);
      thud(0.6); play('burn');
    });
  },
  /* 땅의 금이 가까운 광물부터 가지를 치며 번진다 */
  trident(u, v, lit) {
    const sting = bud(u, 0), few = bud(u, 1), quick = bud(u, 2), both = bud(u, 3), cutBy = (few ? 1 : v / 100) * (both ? both.ore : 1), stung = new Set();
    let left = ores().map(i => ({ i, ...midOf(i) })); const done = [{ x: u.x, y: u.y + 3, at: 0 }];
    if (few) left = left.sort((a, b) => far(a, u) - far(b, u)).slice(0, few.n);
    if (both) left.push(...strikers().map(m => ({ m, x: m.x, y: m.y })));
    if (!left.length) return 'gold';
    for (const o of left) lit.push(o.m ? { on: o.m } : { i: o.i });
    while (left.length) {
      let a, b, low = 1e9;
      for (const p of done) for (const q of left) { const d = far(p, q) + p.at * 70; if (d < low) { low = d; a = p; b = q; } }
      left.splice(left.indexOf(b), 1); done.push(b);
      const grow = far(a, b) / 380; b.at = a.at + grow;
      run.rifts.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, t: -a.at, grow, seed: b.i ?? done.length * 7 });
      later(b.at + 0.03, () => {
        if (sting) for (const m of foes()) if (!stung.has(m) && aside(m, a, b) < sting.r + m.k.size) { stung.add(m); hurtMon(m, u.atk * sting.pow, u); chips(m.x, m.y, [RED, GOLD], 5, 80); }
        if (b.m) { if (b.m.hp > 0) { hurtMon(b.m, b.m.max * (b.m.k.king ? both.king : both.mon)); chips(b.m.x, b.m.y, [RED, GOLD, INK], 5, 80); } return; }
        if (run.kind[b.i] !== ORE) return; chips(b.x, b.y, [RED, GOLD, INK], 5, 80); hitTile(b.i, cutBy > 0.99 ? 9999 : run.hp[b.i] * cutBy);
      });
    }
    if (quick) later(Math.max(...done.map(o => o.at)), () => { for (const w of run.heroes) if (!w.down) { haul(w, quick.sec, quick.fast); w.think = 0; ring(w.x, w.y, 18, GOLD, 0.34); } });
    Object.assign(u, { act: 'dig', aim: Math.PI / 2, work: 0, swing: paceOf(u), snap: 0.6 });
    thud(1); play('crack');
  },
  /* 서 있는 연장 모두에게 후광을 씌운다. 쓰러지면 한 번 다시 일어난다 */
  grail(u, v, lit) {
    const up = bud(u, 0), block = bud(u, 1), burn = bud(u, 2), one = bud(u, 3); let list = run.heroes.filter(w => !w.down && !(block ? w.block : w.halo));
    if (!list.length) return 'heart';
    if (one) list = list.sort((a, b) => a.hp / a.max - b.hp / b.max).slice(0, 1);
    list.forEach((w, n) => { lit.push({ on: w }); later(0.04 + n * 0.07, () => { if (w.down) return; if (block) w.block = block.n; else w.halo = v; w.glory = up ? up.pow : 1; w.scorch = burn ? { r: burn.r, pow: u.atk * burn.pow } : null; ring(w.x, w.y - 8, 18, GOLD, 0.4); chips(w.x, w.y - 14, [GOLD, PAPER], 5, 46); }); });
    u.snap = 0.6;
    play('halo');
  },
  /* 알에서 용이 나와 날아다니며 불을 뿜는다. 껍데기는 그 자리에 남고, 때가 되면 돌아와 다시 알이 된다 */
  egg(u, v, lit) {
    const burn = bud(u, 0), hunts = bud(u, 1), fetch = bud(u, 2), three = bud(u, 3), list = ores().map(i => ({ i, d: far(midOf(i), u) })).sort((a, b) => a.d - b.d);
    if (!list.length && !foes().length) return 'gold';
    const first = hunts && foes().length; if (!first) for (const { i } of list.slice(0, 6)) lit.push({ i });
    if (!list.length || first) for (const m of foes()) lit.push({ on: m });
    Object.assign(u, { trip: true, ore: -1, path: [], think: 0, foe: null });
    fledge(u, v, { burn, hunts, fetch: !!fetch, mul: three ? three.pow : 1 }, three ? three.n : 1);
    play('crash');
  },
  /* 번개가 가까운 몬스터로 옮겨 다닌다. 혼자 남은 몬스터는 두 번까지만 맞는다 */
  staff(u, v, lit) {
    const stun = bud(u, 0), rock = bud(u, 1), more = bud(u, 2), team = bud(u, 3), veins = rock ? ores().map(i => ({ i, ...midOf(i), get hp() { return run.kind[i] === ORE ? 1 : 0; } })) : null, all = () => rock ? veins.filter(o => o.hp > 0) : foes(), spotOf = o => rock ? { x: o.x, y: o.y - 2 } : reachOf(o);
    if (!all().length) return rock ? 'gold' : 'spider';
    for (const m of rock ? [...veins].sort((a, b) => far(a, u) - far(b, u)).slice(0, Math.floor(v)) : foes()) lit.push(rock ? { i: m.i } : { on: m });
    const seen = new Map(), kin = new Set(), score = (m, p) => (seen.get(m) || 0) * 80 + far(m, p);
    let left = Math.floor(v + 0.001), pow = u.atk * CFG.zap;
    const hop = (p, was) => {
      const others = all().filter(m => m !== was), m = others.length ? others.sort((a, b) => score(a, p) - score(b, p))[0] : was?.hp > 0 && seen.get(was) < 2 ? was : null;
      if (!m || left-- <= 0) return;
      const q = spotOf(m); seen.set(m, (seen.get(m) || 0) + 1);
      run.bolts.push({ x0: p.x, y0: p.y, x1: q.x, y1: m === was ? q.y - 16 : q.y, t: 0, seed: rnd(0, 99) });
      if (rock) hitTile(m.i, pow * rock.pow); else { hurtMon(m, pow); if (stun && m.hp > 0) m.daze = Math.max(m.daze || 0, stun.daze * (m.k.king ? 0.4 : 1)); }
      chips(q.x, q.y, ['#8fe6fb', PAPER, FIRE], 5, 90); play('zap');
      if (more) pow *= 1 + more.more;
      /* 곁에 선 연장에게도 튄다. 연장은 다치지 않고 힘이 솟는다 */
      const w = team && run.heroes.filter(w => able(w) && !kin.has(w)).sort((a, b) => far(a, q) - far(b, q))[0];
      if (w && far(w, q) < 90) { kin.add(w); run.bolts.push({ x0: q.x, y0: q.y, x1: w.x, y1: w.y - 10, t: 0, seed: rnd(0, 99) }); pep(w, team.sec, team.fast); ring(w.x, w.y, 17, FIRE, 0.36); }
      later(0.1, () => hop(m.hp > 0 ? spotOf(m) : q, m));
    };
    u.snap = 0.8;
    later(CFG.focus * SLOW, () => hop({ x: u.x, y: u.y - 20 }, null));
  },
  /* 몬스터가 가장 많이 늘어선 쪽으로 곧게 달린다. 길을 막는 바위도 부순다 */
  helm(u, v, lit) {
    const thick = bud(u, 0), vein = bud(u, 1), again = bud(u, 2), all = bud(u, 3);
    if (vein ? !ores().length : !foes().length) return vein ? 'gold' : 'spider';
    const { a, l, hits } = laneOf(u, CFG.charge, vein ? 4 : 9, !!vein);
    for (const m of hits) lit.push(vein ? { i: m.i } : { on: m });
    if (all) { const mates = run.heroes.filter(w => w !== u && able(w)); for (const w of mates) lit.push({ on: w }); if (foes().length) later(CFG.focus * SLOW, () => ambush(all.pow, mates.filter(able))); }
    u.trip = true; u.ore = -1; u.path = []; u.think = 0;
    if (Math.abs(Math.cos(a)) > 0.15) u.face = Math.sign(Math.cos(a));
    run.trips.push({ kind: 'charge', u, x0: u.x, y0: u.y, ox: u.x, oy: u.y, a, len: l, pos: 0, hit: new Set(), dmg: v * (all ? all.part : 1), ore: vein ? vein.ore : TILE, mon: vein ? vein.mon : 1, thick, again: again ? again.pow : 0, t: -CFG.focus * SLOW });
    play('charge');
  },
  /* 책장이 날아가 붙으면 그 연장이 방금 쓴 스킬을 다시 쓴다. 아직 몸을 쓰는 중이면 끝날 때까지 기다린다 */
  tome(u, v, lit) {
    const strong = bud(u, 0), fill = bud(u, 1), cuts = bud(u, 2), two = bud(u, 3), k = (strong ? strong.more : 1) * (two ? two.pow : 1);
    let lack = 'card', done = 0;
    for (const w of new Set([run.recent, two && run.before])) {
      if (!w || w.down || (two && w === u)) continue;
      if (fill) { if (w.cool <= 0) { lack = 'tick'; continue; } w.cool = two ? Math.max(0.0001, w.cool - w.full * two.pow) : 0.0001; later(0.3, () => ring(w.x, w.y, 17, FIRE, 0.4)); }
      else if (able(w)) { const no = again(w, k, lit); if (no) { lack = no; continue; } }
      else run.again.push({ u, w, k });
      done++; lit.push({ on: w }); ring(w.x, w.y, 22, u.skin.lit, 0.5);
      for (let n = 0; n < 7; n++) run.pages.push({ x: u.x, y: u.y - 14, u: w, t: -n * 0.035, turn: rnd(0, 6), side: rnd(-24, 24) });
    }
    if (!done) return lack;
    if (cuts) foes().sort((a, b) => far(a, u) - far(b, u)).slice(0, cuts.n).forEach((m, n) => { lit.push({ on: m }); later(n * 0.05, () => { if (m.hp > 0) run.shots.push({ x: u.x, y: u.y - 14, m, dmg: u.atk * cuts.pow, id: 'tome', from: u }); }); });
    u.snap = 0.8;
    play('page');
  },
});
/* 그 연장의 스킬을 k배로 한 번 더 쓴다 */
function again(w, k, lit) { const was = w.boost; w.boost = was * k; const no = cast(w, lit, 'tome'); w.boost = was; return no; }
/* 용이 날아오른다. 셋으로 나뉘면 작은 용 둘이 더 따라 나온다. 따라 나온 용은 run.heroes에 없고 그림과 불만 있다 */
function fledge(u, dur, how, many = 1) {
  const size0 = u.size; if (many > 1) u.size = size0 * 0.66;
  for (let n = 0; n < many; n++) run.trips.push({ kind: 'dragon', u: n ? { ...u, extra: true, eye: [0.5, 0] } : u, x0: u.x, y0: u.y, t: -CFG.focus * SLOW - n * 0.16, dur, vx: 0, vy: 0, next: 0, gush: 0, tx: u.x, ty: u.y, size0, ...how, fetch: how.fetch && !n });
}
const TEA = ['#c8813a', '#8f5520'];
const steam = p => { for (let i = 0; i < 6; i++) run.bits.push({ x: p.x + rnd(-7, 7), y: p.y, z: rnd(4, 16), vx: 0, vy: 0, vz: rnd(14, 30), up: true, life: rnd(0.35, 0.7), col: pickOne([PAPER, TEA[0]]), s: rnd(1, 2), a: rnd(0, 6), va: rnd(-6, 6) }); };
/* 카드에서 그 연장으로 도깨비불이 날아간다 */
function beam(u) {
  const card = run.toy ? null : $('hand-' + u.id)?.getBoundingClientRect(), box = $('app').getBoundingClientRect();
  if (card?.width) run.beam = { u, x: (card.left + card.width / 2 - box.left) / win.k - win.x, y: (card.top - box.top) / win.k - win.y, t: 0 };
}
const still = () => !run || run.end || run.intro < 1 || run.wide;
const shiver = el => { if (el && !calm) el.animate([0, -5, 5, -3, 0].map(x => ({ transform: `translateX(${x}px)` })), 180); };
/* 스킬 하나의 값. 묵힌 스킬처럼 카드가 세게 만들기도 한다. 비율로 적힌 스킬은 끝이 있다 */
const LID = { healer: 100, trident: 92, grail: 95 };
const valOf = (u, a) => Math.min(LID[a] || 1e9, Math.max(1, u.vals[a] * u.boost));
/* 카드 한 장의 주인. 둘로 나뉜 연장은 카드가 한 장이다 */
const lead = id => { const a = run.heroes.filter(v => v.id === id); return a.find(v => !v.down && !v.jail) || a.find(v => !v.down) || a[0]; };
/* 가진 스킬을 모두 쓴다. 몸을 쓰는 스킬이 겹치면 하나가 끝난 다음에 이어서 쓴다. 하나도 못 쓰면 무엇이 없는지 돌려준다 */
function castOne(u, lit, skip = '') {
  let lack = '', done = false;
  for (const a of u.arts) {
    if (a === skip) continue;
    if (!able(u)) { u.queue.push(a); continue; }
    const no = SKILLS[a](u, valOf(u, a), lit);
    if (no) lack = lack || no; else done = true;
  }
  return done ? '' : lack || 'card';
}
function cast(u, lit, skip) {
  const list = run.heroes.filter(w => w.id === u.id && able(w)).map(w => castOne(w, lit, skip));
  return list.some(s => !s) ? '' : list[0] || 'card';
}
/* 썼다. 불꽃이 꺼지고 다시 찰 때까지 기다린다 */
function spend(u) {
  for (const w of run.heroes) if (w.id === u.id) w.cool = w.full;
  run.used++;
  if (u.arts.some(a => a !== 'tome')) { if (run.recent !== u) run.before = run.recent; run.recent = u; }
  if (run.power) POWERS[run.power](u);
  if (run.cards) paid(u);
}
/* 황금굴에는 때릴 것이 없으니 캐기가 아닌 연장은 스킬 대신 한동안 세 배로 빨리 캔다 */
function zeal(u) { u.brisk = 3; u.rush = Math.max(u.rush, LODE.rush); u.think = 0; ring(u.x, u.y, 20, GOLD, 0.34); chips(u.x, u.y - 6, [GOLD, PAPER, u.skin.lit], 12, 100); play('drill'); return ''; }
function use(id) {
  const u = run && lead(id);
  if (!u || still()) return false;
  if (u.jail) { if (!run.toy) shiver($('hand-' + id)); rap(u.jail); return false; }   // 갇힌 연장의 카드를 두드려도 창살이 부러진다
  if (has('chorus')) return together(u);
  /* 손으로 시킨 일로 공중에 떠 있으면 받아 두었다가 내려서자마자 쓴다 */
  if (u.trip && !u.down && u.cool <= 0 && run.trips.some(t => t.u === u && !t.done && (t.from || t.kind === 'fly'))) { u.want = 1; return true; }
  /* 아직 못 쓰는 카드는 도리질만 한다 */
  if (!here(u) || u.cool > 0) { if (!run.toy) shiver($('hand-' + id)); play('no'); return false; }
  if (run.cards) ripen(u); else if (u.sharp) u.boost = u.sharp;   // 징이 벼려 준 스킬(갈래)은 한 번만 세다
  const lit = [], lack = run.rich && u.h.role !== 'dig' ? zeal(u) : (run.cards && toll(u)) || cast(u, lit);
  if (!run.cards) u.boost = 1;
  if (lack) { note(u.x, u.y, lack); play('no'); return false; }
  u.sharp = 0;
  /* 잠깐 시간을 늦추고, 쓴 연장과 스킬이 닿는 것만 밝힌다 */
  run.focus = { u, lit, t: CFG.focus }; beam(u);
  spend(u);
  if (!run.toy && save.know < KNOW && !(run.tale && run.used < 3)) { save.know = KNOW; keep(); }
  return true;
}

/* 한꺼번에(카드): 어느 카드를 눌러도 쓸 수 있는 연장이 모두 쓰고, 다 함께 다시 찬다. 남이 쓴 스킬을 보고 쓰는 마도서와 징은 나중에 쓴다 */
const LATE = { tome: 1, gong: 2 };
function together(u) {
  const late = v => Math.max(...v.arts.map(a => LATE[a] || 0)), all = [...new Set(run.heroes.map(v => lead(v.id)))].filter(able).sort((a, b) => late(a) - late(b) || (b === u) - (a === u));
  if (u.cool > 0 || u.down || !all.length) { if (!run.toy) shiver($('hand-' + u.id)); play('no'); return false; }
  const lit = [], done = []; let lack = '';
  for (const v of all) { ripen(v); const no = toll(v) || cast(v, lit); if (!no) { done.push(v); spend(v); } else if (v === u || !lack) lack = no; }
  if (!done.length) { note(u.x, u.y, lack); play('no'); return false; }
  const first = done.includes(u) ? u : done[0];
  for (const v of done) if (v !== first) lit.push({ on: v });
  run.focus = { u: first, lit, t: CFG.focus }; beam(first);
  for (const v of run.heroes) v.cool = v.full;
  run.choir = u.full;
  return true;
}
/* 모두의 스킬이 시계 하나로 찬다. 누구 하나의 시계만 당겨지거나 늦춰지면(징, 불나방) 그만큼을 모두가 나눠 갖는다 */
function choir(dt) {
  const list = run.heroes.filter(u => !u.down); if (!list.length) return;
  const mean = f => list.reduce((n, u) => n + f(u), 0) / list.length, was = run.choir ?? list[0].cool;
  let c = list.some(u => Math.abs(u.cool - was) > 1e-6) ? Math.max(mean(u => u.cool), was / 2) : was;
  if (c > 0 && (c -= dt * mean(tempo)) <= 0) { c = 0; for (const u of list) { u.ripe = 0; if (lead(u.id) === u) u.glow = 1; } play('ready'); }
  run.choir = c; for (const u of run.heroes) u.cool = c;
}

/* ---------- 초월 ----------
   10단계 연장이 한 판에 한 번 쓴다. 스킬이 찼는지와는 상관없다. k는 GROWTH의 숫자고, 못 쓰는 상황이면 스킬처럼 무엇이 없는지 돌려준다 */
const mainOf = u => u.vals[u.id];   // 그 연장의 스킬 값
const centre = () => { const p = { x: W * T / 2, y: H * T / 2 }; return cells(i => run.kind[i] === FLOOR).map(midOf).sort((a, b) => far(a, p) - far(b, p))[0]; };
const APEX = {
  /* 붙어 있는 덩어리 가운데 가장 큰 것을, 가까운 쪽부터 차례로 캔다 */
  miner(u, k, lit) {
    const left = new Set(ores()); let best = [];
    while (left.size) { const all = [left.values().next().value]; left.delete(all[0]); for (const i of all) for (const j of nextTo(i)) if (left.delete(j)) all.push(j); if (all.length > best.length) best = all; }
    if (!best.length) return 'gold';
    const own = new Set(best), first = best.reduce((a, b) => far(midOf(a), u) < far(midOf(b), u) ? a : b), list = [first]; own.delete(first);
    for (const i of list) for (const j of nextTo(i)) if (own.delete(j)) list.push(j);
    list.length = Math.min(list.length, k.most); for (const i of list) lit.push({ i });
    u.ore = -1;
    leap(u, beside(u, midOf(first)), () => {
      const p = midOf(first); Object.assign(u, { act: 'dig', aim: Math.atan2(p.y - u.y, p.x - u.x), work: 0.6, swing: paceOf(u) });
      list.forEach((i, n) => later(n * 0.075, () => { if (run.kind[i] !== ORE) return; const q = midOf(i); ring(q.x, q.y, 17, u.skin.lit, 0.3); chips(q.x, q.y, [PAPER, u.skin.lit], 6, 110); hitTile(i, 9999, u); u.work = 0.3; u.swing = 0; play('stud', n / list.length); }));
    }, CFG.focus * SLOW, 0.26);
  },
  bomber(u, k, lit) {
    for (const i of ores()) lit.push({ i }); for (const m of foes()) lit.push({ on: m });
    const p = centre(); u.trip = true; u.ore = -1; u.think = 0;
    run.trips.push({ kind: 'bomb', u, x0: u.x, y0: u.y, x1: p.x, y1: p.y, t: 0, dmg: mainOf(u), all: k });
    play('shoot');
  },
  mole(u, k) {
    chips(u.x, u.y, dirt(), 24, 110); u.away = 0.75; u.ore = -1; u.think = 0; play('crash');
    later(0.7, () => { thud(0.6); unearth(u, k.n, k.sec, null, true); });
  },
  club(u, k, lit) {
    const list = ores().filter(i => run.what[i] !== FOUND).sort((a, b) => far(midOf(a), u) - far(midOf(b), u)); if (!list.length) return 'gold';
    for (const i of list) lit.push({ i });
    const p = beside(u, midOf(list[0])); u.ore = -1;
    leap(u, p, () => { Object.assign(u, { act: 'dig', aim: u.face < 0 ? Math.PI : 0, work: 0.4, swing: paceOf(u) }); thud(0.7); play('jackpot'); for (let n = 0; n < 3; n++) ring(p.x, p.y, 60 + n * 44, n % 2 ? PAPER : GOLD, 0.6, n * 0.1); for (const i of list) later(0.03 + far(midOf(i), p) / 330, () => gild(i, k.hp)); }, CFG.focus * SLOW, 0.26);
  },
  /* 세 줄씩 묶어 위에서 아래까지 누빈다 */
  robot(u, k, lit) {
    const list = []; for (let r = 2; r < H; r += 3) list.push({ across: true, k: Math.min(r, H - 2) });
    if (u.y > H * T / 2) list.reverse();
    lit.push({ area: [1, 1, W - 2, H - 2] }); u.trip = true; u.ore = -1; u.think = 0;
    run.trips.push({ kind: 'bore', u, x0: u.x, y0: u.y, ...laneFrom(u, list[0]), dmg: mainOf(u) * k.pow, hit: new Set(), t: 0, again: 0, queue: list.slice(1), rail: bud(u, 2), push: null, load: [], wide: true, pace: 400, size0: u.size }); u.size *= 1.7;
    thud(0.8); play('drill');
  },
  trident(u, k, lit) {
    const spots = [], own = new Map(ores().map(i => [i, 1])); if (!own.size && !foes().length) return 'gold';
    for (let n = 0; n < k.n; n++) {
      let best = -1, top = 0;
      for (let i = 0; i < N; i++) { if (run.kind[i] === BED) continue; const p = midOf(i); let s = 0; for (const [j, w] of own) if (Math.abs(j % W - i % W) < 2 && Math.abs((j / W | 0) - (i / W | 0)) < 2) s += w; for (const m of foes()) if (far(m, p) < 26 && !spots.some(o => far(o, m) < 34)) s += 0.8; if (s > top) { top = s; best = i; } }
      if (best < 0) break;
      for (const j of [...own.keys()]) if (Math.abs(j % W - best % W) < 2 && Math.abs((j / W | 0) - (best / W | 0)) < 2) own.delete(j);
      spots.push({ ...midOf(best), i: best }); const c = best % W, r = best / W | 0; lit.push({ area: [c - 1, r - 1, c + 1, r + 1] });
    }
    spots.forEach((p, n) => {
      run.spears.push({ x: p.x, y: p.y, t: -0.1 - n * 0.22, form: u.form, skin: u.skin });
      later(0.1 + n * 0.22 + 0.2, () => {
        for (const i of ores()) if (Math.abs(i % W - p.i % W) < 2 && Math.abs((i / W | 0) - (p.i / W | 0)) < 2) hitTile(i, run.max[i] * k.ore);
        thump(p, 28, u.atk * k.pow, p, 130); for (let a = 0; a < 5; a++) { const w = a / 5 * 6.28 + n; run.rifts.push({ x0: p.x, y0: p.y, x1: p.x + Math.cos(w) * 34, y1: p.y + Math.sin(w) * 26, t: 0, grow: 0.12, seed: n * 9 + a }); }
        chips(p.x, p.y, [RED, GOLD, ...dirt()], 22, 140); ring(p.x, p.y, 40, GOLD, 0.4); thud(0.9); play('crack');
      });
    });
    u.snap = 0.6;
  },
  egg(u, k, lit) {
    for (const i of ores()) lit.push({ i }); for (const m of foes()) lit.push({ on: m });
    Object.assign(u, { trip: true, ore: -1, path: [], think: 0, foe: null });
    fledge(u, 9999, { burn: bud(u, 0), hunts: bud(u, 1), fetch: false, mul: k.pow }); play('crash');
  },
  sword(u, k, lit) {
    const list = foes().sort((a, b) => a.x - b.x); if (!list.length) return 'spider';
    for (const m of list) lit.push({ on: m });
    u.spin = 0.42; u.sweep = 25; u.snap = 0.8; let n = 0;
    for (const m of list) later(CFG.focus * SLOW + 0.12 + n++ * 0.045, () => {
      if (m.hp <= 0) return; const q = reachOf(m), s = stateOf(m), way = rnd(-0.9, -0.3) * (n % 2 ? 1 : -1);
      run.cuts.push({ x: q.x, y: q.y, a: way, len: 46, t: 0 }); play('slash');
      const was = m.hp; hurtMon(m, mainOf(u) * (m.k.king ? k.king : k.pow), u); if (was > 0 && m.hp <= 0) halve(m, s); sip(u, 1);
    });
  },
  archer(u, k, lit) {
    for (const m of foes()) lit.push({ on: m });
    run.storm = { t: k.sec, next: 0, dmg: mainOf(u) * k.pow, daze: bud(u, 0), hop: bud(u, 2), rocks: bud(u, 3) }; u.snap = 0.6; play('rumble');
  },
  /* 가위가 가로로 다물리며 그 줄에 걸린 것을 다 자른다 */
  snips(u, k, lit) {
    const all = foes(); if (!all.length) return 'spider';
    let y = 0, top = 0; for (let v = T * 1.5; v < (H - 1) * T; v += 4) { const s = all.reduce((n, m) => n + (Math.abs(m.y - v) < k.band + m.k.size * 0.5 ? m.k.king ? 3 : 1 : 0), 0) - Math.abs(v - H * T / 2) * 0.001; if (s > top) { top = s; y = v; } }
    for (const m of all) if (Math.abs(m.y - y) < k.band + m.k.size * 0.5) lit.push({ on: m });
    run.shears = { y, t: 0, form: u.form, skin: u.skin }; u.snap = 0.34;
    later(0.34, () => { for (const m of foes()) if (Math.abs(m.y - y) < k.band + m.k.size * 0.5) { const q = stateOf(m); if (m.k.king) hurtMon(m, m.max * k.king, u); else { halve(m, q); hurtMon(m, 99999); } } thud(0.7); play('snip'); play('slam'); });
  },
  mage(u, k, lit) {
    const list = foes(); if (!list.length) return 'spider';
    for (const m of list) lit.push({ on: m });
    const spots = shuffle(cells(i => run.kind[i] === FLOOR).map(midOf)); run.twist = { x: W * T / 2, y: H * T / 2, t: 0, big: true }; run.gust = 0.7; later(0.5, () => { run.gust = 0.7; });
    strikers().forEach((m, n) => { if (m.k.king) { hurtMon(m, u.atk * k.pow * 2); m.daze = k.sec * 0.5; return; } quit(m); const p = spots[n % spots.length]; m.fling = { x0: m.x, y0: m.y, x1: p.x, y1: p.y, t: -n * 0.02, dur: 0.9, dmg: u.atk * k.pow, daze: k.sec }; });
    for (const i of ores()) later(rnd(0.1, 0.9), () => { if (run.kind[i] === ORE) hitTile(i, run.max[i] * k.ore); });
    douse(); thud(0.8); play('wind'); play('rumble');
  },
  staff(u, k, lit) {
    const list = strikers(); if (!list.length) return 'spider';
    for (const m of list) lit.push({ on: m });
    u.snap = 0.8;
    list.forEach((m, n) => later(0.05 + n * 0.05, () => {
      if (!ready(m)) return; const q = reachOf(m); run.bolts.push({ x0: u.x, y0: u.y - 20, x1: q.x, y1: q.y, t: 0, seed: rnd(0, 99) }); chips(q.x, q.y, ['#8fe6fb', PAPER, FIRE], 9, 100); ring(q.x, q.y, 15, FIRE, 0.3);
      if (m.k.king) { m.daze = Math.max(m.daze || 0, k.king); return; }
      quit(m); if (m.ball) { m.ball = null; shatter(m); } Object.assign(m, { frog: k.sec, hp: Math.min(m.hp, m.max * k.hp), hopT: rnd(0, 0.4), path: [], foe: null, mire: 0 }); play('croak');
    }));
  },
  demon(u, k, lit) {
    const list = foes(); if (!list.length) return 'spider';
    const n = Math.min(k.most, Math.floor(run.time / 2)); if (n < 1) return 'tick';
    for (const m of list) lit.push({ on: m });
    run.time -= n; if (!run.toy) nip(n); for (let i = 0; i < n; i++) run.scraps.push({ u, t: -i * 0.06, turn: rnd(0, 6) });
    u.snap = 1.1; play('rip');
    later(n * 0.06 + 0.26, () => { for (const m of foes()) ignite(m, m.k.king ? m.max * k.king : 99999); for (let j = 0; j < 4; j++) ring(u.x, u.y, 60 + j * 50, j % 2 ? GOLD : RED, 0.6, j * 0.08); thud(1); play('burn'); play('roar'); });
  },
  shield(u, k, lit) {
    for (const w of run.heroes) if (!w.down) lit.push({ on: w });
    run.safe = k.sec; u.snap = 0.6; for (const w of run.heroes) if (!w.down) ring(w.x, w.y, 22, GOLD, 0.5); play('gong'); play('jing');
  },
  hat(u, k, lit) {
    const list = strikers(); if (list.length < 2) return 'spider';
    for (const m of list) { lit.push({ on: m }); m.foe = null; m.path = []; m.think = 0; m.swing = Math.min(m.swing, 0.2); quit(m); }
    run.brawl = k.sec; run.wild = k.pow; u.snap = 0.6; ring(u.x, u.y, 90, RED, 0.6); play('hide');
  },
  /* 커다란 맷돌이 굴의 안쪽을 한 바퀴 돈다 */
  mill(u, k, lit) {
    lit.push({ area: [1, 1, W - 2, H - 2] }); const x0 = T * 2.1, y0 = T * 2.2, x1 = (W - 2.1) * T, y1 = (H - 2) * T, all = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    const n = all.reduce((b, p, j) => far(p, u) < far(all[b], u) ? j : b, 0), list = [0, 1, 2, 3, 4].map(j => all[(n + j) % 4]);
    u.trip = true; u.ore = -1; u.path = []; u.think = 0;
    run.trips.push({ kind: 'lap', u, x0: u.x, y0: u.y, list, hit: new Set(), dmg: mainOf(u) * k.pow, ore: k.ore, slow: bud(u, 0), t: 0, spin: 0, size0: u.size }); thud(0.8); play('roll');
  },
  angel(u, k, lit) {
    for (const w of run.heroes) if (!w.down) lit.push({ on: w });
    const heal = bud(u, 0), quick = bud(u, 2), spots = []; for (let n = 0; n < 5; n++) spots.push({ x: W * T * (n % 2 ? 0.5 + (n - 2) * 0.14 : 0.2 + n * 0.15), y: H * T * [0.34, 0.24, 0.62, 0.74, 0.4][n], r: 30 });
    run.holy = { spots, all: true, t: 0, dur: k.sec, next: 0.25, pow: u.atk * CFG.holy.burn, hunt: 0, heal: heal ? heal.heal : 0, fast: quick ? quick.fast : 0 }; u.snap = 0.7; play('holy');
  },
  helm(u, k, lit) {
    if (!foes().length && !ores().length) return 'spider';
    lit.push({ area: [1, 1, W - 2, H - 2] }); const way = u.x < W * T / 2 ? 1 : -1; u.snap = 0.5;
    for (let n = 0; n < k.n; n++) run.riders.push({ form: u.form, skin: u.skin, way, x: way > 0 ? -10 : W * T + 10, y: T * 1.6 + (H - 3) * T * (n + 0.35) / k.n, t: -0.2 - (n * 2 % k.n) * 0.12, hit: new Set(), dmg: mainOf(u) * k.pow, ore: k.ore });
    play('charge');
  },
  healer(u, k, lit) {
    const fell = run.heroes.filter(w => w.down); if (!fell.length && run.heroes.every(w => w.hp > w.max * 0.98)) return 'heart';
    for (const w of fell) { Object.assign(w, { down: false, think: 0, joy: 0.9 }); say(`${w.h.name}, 일어났다`); }
    for (const w of run.heroes) { lit.push({ on: w }); w.hp = w.max; w.grace = 1; w.joy = 0.9; steam(w); steam(w); for (let n = 0; n < 2; n++) ring(w.x, w.y, 18 + n * 12, n ? PAPER : u.skin.lit, 0.45, n * 0.08); }
    douse(); play('pour'); play('stir');
  },
  /* 왕은 무거워서 비틀거리기만 한다 */
  broom(u, k, lit) {
    const list = run.mon.filter(m => m.hp > 0 && (m.k === GRUB ? m.st === 'sit' || m.st === 'rise' : ready(m))); if (!list.length) return 'spider';
    for (const m of list) lit.push({ on: m });
    const c = { x: W * T / 2, y: H * T / 2 };
    for (const m of list) {
      if (m.k === GRUB || m.k === JAIL) later(0.1, () => hurtMon(m, 99999)); else if (m.k.king) later(0.16, () => { hurtMon(m, m.max * k.king, u); m.flat = 1.2; });
      else { quit(m); const a = Math.atan2(m.y - c.y, m.x - c.x), far2 = W * T; m.fling = { x0: m.x, y0: m.y, x1: m.x + Math.cos(a) * far2, y1: m.y + Math.sin(a) * far2, t: -0.05 - far(m, u) * 0.001, dur: 0.55, dmg: 99999, out: true }; }
    }
    for (let n = 0; n < 4; n++) run.sweeps.push({ x: u.x, y: u.y - 4, a: n * Math.PI / 2, t: -n * 0.1 });
    Object.assign(u, { act: 'hit', aim: 0, work: 0.6, swing: u.h.gap }); thud(0.7); play('sweep'); play('slash');
  },
  clock(u, k, lit) {
    for (const m of run.mon) lit.push({ on: m });
    run.stop = k.sec; u.snap = 0.6; for (let n = 0; n < 3; n++) ring(u.x, u.y, 90 + n * 60, n % 2 ? PAPER : GOLD, 0.7, n * 0.12); play('halt');
  },
  gong(u, k, lit) {
    for (const w of run.heroes) if (!w.down) lit.push({ on: w });
    run.quick = k.sec; run.rapid = k.fast; u.snap = 0.5; for (let n = 0; n < 4; n++) ring(u.x, u.y - 6, 70 + n * 30, n % 2 ? FIRE : GOLD, 0.7, n * 0.1); play('jing');
  },
  grail(u, k, lit) {
    for (const w of run.heroes) if (!w.down) { lit.push({ on: w }); if (!(w.tall > 0)) w.size0 = w.size; w.tall = k.sec; w.big1 = k.size; brace(w, k.sec, k.pow); ring(w.x, w.y, 30, GOLD, 0.5); chips(w.x, w.y - 10, [GOLD, PAPER], 10, 90); }
    u.snap = 0.6; play('halo'); play('morph');
  },
  tome(u, k, lit) {
    const list = run.heroes.filter(w => w !== u && able(w) && w.arts.some(a => a !== 'tome')); let lack = 'card', done = 0;
    for (const w of list) { const no = again(w, 1, lit); if (no) { lack = no; continue; } done++; lit.push({ on: w }); for (let n = 0; n < 5; n++) run.pages.push({ x: u.x, y: u.y - 14, u: w, t: -n * 0.03, turn: rnd(0, 6), side: rnd(-24, 24) }); ring(w.x, w.y, 24, u.skin.lit, 0.5); }
    if (!done) return lack;
    u.snap = 0.9; play('page');
  },
};
/* 황금굴에는 몬스터가 없어서 캐는 데 도움이 되는 초월만 켜진다 */
const RICHES = new Set(['miner', 'bomber', 'mole', 'club', 'robot', 'trident', 'egg', 'mill', 'helm', 'clock', 'gong', 'grail', 'tome', 'pan', 'wheel']);
/* 초월을 쓴다 */
const TOPS = 2.2;   // 초월은 스킬보다 이만큼 더 오래 시간이 느려진다
function ascend(id) {
  const u = run && lead(id);
  if (!u || !u.apex || still()) return false;
  const lit = [], lack = !able(u) ? 'card' : APEX[id](u, GROWTH[id][4][1], lit);
  if (lack) { if (able(u)) note(u.x, u.y, lack); if (!run.toy) shiver($('top-' + id)); play('no'); return false; }
  if (!run.toy && !save.did.includes('apex')) { save.did.push('apex'); keep(); }
  u.apex = false; run.tops = (run.tops || 0) + 1; u.glow = 0; u.joy = Math.max(u.joy, 0.6);
  run.focus = { u, lit, t: CFG.focus * TOPS, full: CFG.focus * TOPS, top: true }; play('apex');
  return true;
}

/* 광물을 캤을 때 갈래가 하는 일 */
function reap(i, o, u) {
  const k = u?.id === 'miner' && u.rush > 0 && bud(u, 0);
  if (k && u.more < k.most) { u.more += k.more; u.rush += k.more; ring(u.x, u.y, 13, u.skin.lit, 0.24); }
  if (o !== FOUND) return;
  glee();
  if (run.heroes.some(w => w.id === 'club' && !w.down && bud(w, 0))) { const j = nextTo(i).filter(j => run.what[j] !== FOUND)[0]; if (j !== undefined) { const p = midOf(i), q = midOf(j); toss(p.x, p.y, q.x, q.y, 0.2, 'gold', () => gild(j), 0, 10); } }
}
/* 곡괭이가 빨리 캐는 동안 튄 돌이 하는 일 */
function splinter(u, i) {
  const side = bud(u, 2), shot = bud(u, 3);
  if (side) for (const j of run.sides.map(k => i + k).filter(j => run.kind[j] === ORE).slice(0, 2)) hitTile(j, u.mine * paceOf(u) * side.pow * vigor(u), u);
  if (!shot || (u.beat = (u.beat || 0) + 1) % 2) return;
  const p = midOf(i), m = foes().filter(m => far(m, p) < shot.wide).sort((a, b) => far(a, p) - far(b, p))[0];
  if (m) run.shots.push({ x: p.x, y: p.y - 4, m, dmg: u.atk * shot.pow, id: 'shard', from: { h: {}, x: p.x, y: p.y } });
}
/* 언 몬스터가 녹는다 */
function melt() {
  if (run.thaw) { for (const m of foes()) { hurtMon(m, run.thaw); const q = reachOf(m); chips(q.x, q.y, ['#a9e2f2', '#f5fdff', PAPER], 10, 120); ring(q.x, q.y, 14, '#a9e2f2', 0.3); } play('splash'); }
  run.thaw = 0; run.brittle = 1;
}
/* 후광이나 껍데기가 깨지며 둘레를 태운다 */
function flash(u) { const k = u.scorch; if (!k) return; u.scorch = null; thump(u, k.r, k.pow, u, 120); for (let n = 0; n < 2; n++) ring(u.x, u.y, k.r + n * 9, n ? PAPER : GOLD, 0.4, n * 0.06); chips(u.x, u.y - 6, [GOLD, '#ffe58c', PAPER], 18, 130); play('smite'); }
/* 개구리가 된 몬스터는 아무도 물지 않고 이리저리 뛴다 */
function leapfrog(m, dt) {
  if ((m.frog -= dt) <= 0) { m.up = 0; m.path = []; m.think = 0; chips(m.x, m.y - 4, [INK, FOE.lit], 8, 70); return; }
  if ((m.hopT -= dt) <= 0) { m.hopT = rnd(0.45, 0.8); const a = rnd(0, 6.28); m.kx = Math.cos(a) * 60; m.ky = Math.sin(a) * 60; m.aim = m.turn = a; m.leap = 0.26; }
  if (m.leap > 0) { m.leap = Math.max(0, m.leap - dt); m.up = Math.sin((1 - m.leap / 0.26) * Math.PI) * 9; walk(m, m.kx * dt, m.ky * dt); } else m.up = 0;
}
/* 갈래와 초월이 남긴 것들이 하는 일 */
function ripple(dt) {
  for (const k of ['still', 'ward', 'quick']) if (run[k] > 0) run[k] -= dt;
  if (run.stop > 0 && (run.stop -= dt) <= 0) play('back');
  if (run.safe > 0) run.safe -= dt;
  if (run.brawl > 0 && (run.brawl -= dt) <= 0) for (const m of run.mon) { m.foe = null; m.path = []; m.think = 0; }
  if (run.twist && (run.twist.t += dt / (run.twist.big ? 1.3 : 0.75)) >= 1) run.twist = null;
  if (run.shears && (run.shears.t += dt / 0.8) >= 1) run.shears = null;
  if (run.storm) {
    const o = run.storm; o.t -= dt;
    if ((o.next -= dt) <= 0) {
      o.next += 0.5; for (const m of foes()) run.shots.push({ fall: 0.2 + rnd(0, 0.24), dx: rnd(-5, 5), m, dmg: o.dmg, daze: o.daze && Math.random() < 0.34 ? o.daze.daze * 0.6 : 0, hop: o.hop });
      for (let n = 0; n < 5; n++) { const p = midOf(pickOne(cells(i => run.kind[i] === FLOOR))); run.shots.push({ fall: 0.2 + rnd(0, 0.4), dx: rnd(-6, 6), m: { ...p, hp: 0 }, dmg: 0 }); }
      if (o.rocks) for (const i of shuffle(ores()).slice(0, 3)) run.shots.push({ fall: 0.2 + rnd(0, 0.3), dx: rnd(-4, 4), m: { ...midOf(i), hp: 1 }, i, dmg: o.dmg * 0.5 });
    }
    if (o.t <= 0) run.storm = null;
  }
  for (const o of run.tosses) if ((o.t += dt / o.dur) >= 1 && !o.done) { o.done = true; o.f?.(); }
  for (const o of run.pyres) { o.t += dt; if ((o.next -= dt) <= 0) { o.next += 0.5; for (const m of foes()) if (Math.hypot(m.x - o.x, (m.y - o.y) / SQUASH) < o.r + m.k.size * 0.5) { hurtMon(m, o.pow); chips(m.x, m.y - 4, [FIRE, '#8fe6fb'], 2, 46); } } }
  for (const [i, o] of run.burns) { o.t -= dt; if (run.kind[i] !== ORE || o.t <= 0) { run.burns.delete(i); continue; } if (o.pow && (o.next = (o.next ?? 0.25) - dt) <= 0) { o.next = 0.25; hitTile(i, o.pow * 0.25); } }
  for (const o of run.rails) { o.t -= dt; for (const u of run.heroes) if (here(u) && Math.abs((o.across ? u.y : u.x) - (o.k + 0.5) * T) < 10) pep(u, 0.2, o.fast); }
  for (const o of run.blades) fly(o, dt);
  for (const o of run.riders) ride(o, dt);
  for (const o of run.ghosts) o.t += dt;
  for (const o of run.cuts) o.t += dt / 0.26;
  for (const o of run.spears) o.t += dt;
  for (const o of run.sweeps) o.t += dt / 0.6;
  if (run.decoy) straw(run.decoy, dt);
  run.tosses = run.tosses.filter(o => !o.done); run.pyres = run.pyres.filter(o => o.t < o.dur); run.rails = run.rails.filter(o => o.t > 0); run.blades = run.blades.filter(o => !o.done); run.riders = run.riders.filter(o => !o.done); run.ghosts = run.ghosts.filter(o => o.t < o.dur + o.stay); run.cuts = run.cuts.filter(o => o.t < 1); run.spears = run.spears.filter(o => o.t < 1.5); run.sweeps = run.sweeps.filter(o => o.t < 1);
  for (const u of run.heroes) {
    for (const k of ['pep', 'brawn']) if (u[k] > 0) u[k] -= dt;
    if (u.shellT > 0 && (u.shellT -= dt) <= 0) u.shell = 0;
    if (u.tall > 0) { u.tall -= dt; const q = Math.min(1, (u.big1 ? 1 : 0), Math.max(0, u.tall) * 3); u.size = u.size0 * (1 + (u.big1 - 1) * q); if (u.tall <= 0) u.size = u.size0; }
    if (u.drip && !u.down) { const o = u.drip; soothe(u, o.q * dt, o.over); if (Math.random() < dt * 5) glad(u, 1); if ((o.t -= dt) <= 0) u.drip = null; }
    if (u.store && (u.store.t -= dt) <= 0) { const o = u.store; u.store = null; if (!u.down) { thump(u, o.r, o.pow + o.sum, u, 130); for (let n = 0; n < 3; n++) ring(u.x, u.y, o.r - n * 8, n % 2 ? GOLD : PAPER, 0.4, n * 0.05); chips(u.x, u.y - 6, [u.skin.lit, PAPER], 16, 130); thud(0.6); play('gong'); } }
    /* 0.5초마다 체력을 적어 둔다. 모래시계가 5초 전으로 되돌릴 때 쓴다 */
    if ((u.note = (u.note || 0) - dt) <= 0) { u.note = 0.5; (u.log = u.log || []).push(Math.max(0, u.hp)); if (u.log.length > 10) u.log.shift(); }
    if ((u.pep > 0 || u.brawn > 0) && here(u) && Math.random() < dt * 9) run.bits.push({ x: u.x + rnd(-7, 7), y: u.y + 2, z: rnd(2, 12), vx: 0, vy: 0, vz: rnd(22, 40), up: true, life: rnd(0.25, 0.5), col: u.brawn > 0 ? pickOne([GOLD, '#ffe58c']) : pickOne([PAPER, '#8fe6fb']), s: rnd(0.9, 1.7), a: rnd(0, 6), va: rnd(-9, 9) });
  }
}
/* 던진 낫의 날. 끝까지 갔다가 주인에게 돌아온다 */
function fly(o, dt) {
  if ((o.t += dt) < 0) return;
  o.pos += o.way * 250 * dt; const q = clamp(o.pos / o.len, 0, 1), a = o.way > 0 ? { x: o.x0, y: o.y0 } : o.u; o.x = a.x + (o.x1 - a.x) * q; o.y = a.y + (o.y1 - a.y) * q;
  let n = 0; for (const m of foes()) if (!o.hit.has(m) && far(m, o) < 11 + m.k.size) { o.hit.add(m); n++; hurtMon(m, o.dmg, o); play('slap'); }
  sip(o.u, n);
  if (o.way > 0 && q >= 1) { o.way = -1; o.hit.clear(); }
  else if (o.way < 0 && q <= 0) { if (--o.laps > 0 && !o.u.down) { o.x0 = o.u.x; o.y0 = o.u.y; o.way = 1; o.dmg *= o.next; o.hit.clear(); play('slash'); } else o.done = true; }
}
/* 굴을 가로질러 달리는 기사들의 그림자 */
function ride(o, dt) {
  if ((o.t += dt) < 0) return;
  o.x += o.way * 270 * dt;
  for (const m of foes()) if (!o.hit.has(m) && Math.abs(m.x - o.x) < 10 + m.k.size && Math.abs(m.y - o.y) < 15 + m.k.size) { o.hit.add(m); hurtMon(m, o.dmg, o); if (m.k !== GRUB && m.k !== JAIL) m.flat = m.k.king ? 0.5 : 0.9; const q = reachOf(m); ring(q.x, q.y, 13, PAPER, 0.22); play('pierce'); }
  const c = Math.floor((o.x + o.way * 8) / T);
  for (const r of new Set([Math.floor((o.y - 6) / T), Math.floor((o.y + 6) / T)])) { const i = r * W + c; if (at(c, r) === ROCK) hitTile(i, 9999); else if (at(c, r) === ORE && !o.hit.has(i)) { o.hit.add(i); hitTile(i, run.max[i] * o.ore); } }
  if (Math.random() < dt * 40) chips(o.x, o.y + 3, dirt(), 1, 60);
  if (o.x < -24 || o.x > W * T + 24) o.done = true;
}
/* 허수아비. 다 맞았거나 때가 되면 쓰러진다 */
function straw(o, dt) {
  o.t += dt; o.flash = Math.max(0, o.flash - dt);
  if (o.hp > 0 && o.t < o.dur) return;
  run.decoy = null; chips(o.x, o.y - 6, ['#e0b45a', '#8a6428', PAPER], 20, 110); play('fall');
  for (const m of run.mon) if (m.foe === o) { m.foe = null; m.think = 0; }
  if (run.jump) { ambush(run.jump); run.jump = 0; }
}

/* ================= 테마의 힘 =================
   한 테마 연장을 TEAM만큼 데려가면 켜진다. 조선, 신성, 판타지는 스킬을 쓰는 순간에 나온다 */
const rally = ids => Object.keys(THEMES).find(k => teamOf(k, ids) >= TEAM) || null;
const FIVE = ['#d8402a', '#2f6fd0', '#f2b41c', '#fff6e0', '#17191c'];   // 오방색
const POWERS = {
  /* 신이 나서 모두 빨라진다 */
  joseon(u) {
    run.zest = Math.max(run.zest, POWER.zest.time);
    for (const w of run.heroes) if (here(w)) { chips(w.x, w.y - 6, FIVE, 6, 70); w.joy = Math.max(w.joy, 0.5); }
    ring(u.x, u.y, 80, FIVE[2], 0.5); play('zest');
  },
  /* 하늘의 빛이 가장 센 몬스터를 내리친다 */
  divine() {
    later(0.16, () => {
      const m = foes().filter(o => o.k !== GRUB).sort((a, b) => b.hp - a.hp)[0];
      if (!m) return;
      const team = run.heroes, pow = team.reduce((n, w) => n + w.atk, 0) / team.length * POWER.smite;
      run.smites.push({ x: m.x, y: m.y + 3, t: 0 }); ring(m.x, m.y, 24, GOLD, 0.35); chips(m.x, m.y - 4, [GOLD, PAPER], 9, 100);
      hurtMon(m, pow); play('smite');
    });
  },
  /* 넷째로 쓴 스킬이 바로 다시 찬다 */
  fantasy(u) {
    if (++run.mana < POWER.round) return;
    later(0.4, () => { run.mana = 0; if (u.down) return; u.cool = 0.0001; for (let n = 0; n < 2; n++) ring(u.x, u.y - 4, 24 + n * 14, n ? PAPER : FIRE, 0.45, n * 0.08); chips(u.x, u.y - 10, [FIRE, '#8fe6fb', PAPER], 12, 100); play('mana'); });
  },
  /* 광물을 캘 때마다 켜진다. spur에 있다 */
  west() {},
  /* 시간이 줄수록 세진다. dusky에 있다 */
  goblin() {},
  /* 몬스터를 잡을 때마다 켜진다. loot4에 있다 */
  pirate() {},
};
/* 도깨비의 힘. 시간이 얼마나 지나갔는지(0~1)만큼 세지고, 그만큼 몸도 커 보인다. 끝없는 굴에서는 다음 층까지 이어지는 시간을 60초로 친다 */
const dusky = () => run.power === 'goblin' && !run.end ? clamp(1 - run.time / Math.min(run.most, CFG.time), 0, 1) : 0;
/* 해적의 힘. 잡은 몬스터에게서 시간을 빼앗는다. 깊은 굴에서는 모래시계처럼 줄어든다 */
function loot4(m) {
  const k = POWER.loot; if (run.took >= k.most) return; const d = k.sec * (run.dive ? PLAY.clock * DEEP.fade(run.floor) * 2 : 1);
  run.took += k.sec; run.scraps.push({ back: true, x: m.x, y: m.y - 8, d, t: 0, turn: rnd(0, 6) });
}

/* ================= 서부 연장 =================
   그림과 연출은 west.js에 있다. 여기 있는 것은 여느 광산과 끝없는 굴에서 똑같이 돈다 */
const SPREAD = 0.13, DIP = 0.42, HISS = 0.55;   // 육혈포가 한 발 쏘고 다음 발까지, 기관차가 광물 하나를 싣는 시간, 철길이 깔리는 시간(초)
const fineOre = id => id === 'gold' || id === 'diamond';
/* 기관차가 광물 하나를 더 싣는다. 굴뚝에서 김이 솟는다 */
function scoop(u, id, wet) {
  if (u.down) return;
  const z = CFG.size.tool * u.size; u.dip = DIP; chips(u.x + u.face * 10 * z, u.y - 22 * z, STEAM, 7, 80); gain(u.x - u.face * 8 * z, u.y - 14 * z, id, u.h.rich); play('scoop');
  if (wet) { thump(u, wet.r, u.atk * wet.pow, u, 150); ring(u.x, u.y, wet.r, STEAM[1], 0.34); ring(u.x, u.y, wet.r * 0.6, PAPER, 0.3); chips(u.x, u.y - 6, STEAM, 10, 130); }
}
/* 광물이 하나 나왔을 때 기관차가 하는 일. u는 그 광물을 제 손으로 캔 연장 */
function sieve(id, u) {
  const s = run.sift;
  if (u?.h?.luck && Math.random() < u.h.luck) later(0.12, () => scoop(u, id));
  if (s && !s.hunt && (!s.fine || fineOre(id))) for (let n = 0; n < s.n; n++) later(0.14 + n * 0.12, () => scoop(s.u, id, n ? null : s.wet));
}
/* 몬스터를 잡을 때마다 싣는다(갈래) */
function dredge() {
  const s = run.sift;
  for (let n = 0; n < s.n && s.left > 0; n++) { s.left--; const id = s.fine ? run.floor > 2 && Math.random() < 0.3 ? 'diamond' : 'gold' : draw1(ORES, run.floor).id; later(0.14 + n * 0.12, () => scoop(s.u, id, n ? null : s.wet)); }
}
/* 겨눈 총구나 포구가 있는 자리. 몸이 u.aim 쪽으로 기운다. 끝없는 굴에서는 총구가 없는 연장도 육혈포의 스킬을 받아 쏠 수 있다 */
const muzzleOf = u => { const z = CFG.size.tool * u.size, a = u.face * Math.asin(Math.sin(u.aim)) * 0.72, [mx, my] = MUZZLE[u.id] || [9, -14], x = u.face * mx * z, y = my * z; return { x: u.x + x * Math.cos(a) - y * Math.sin(a), y: u.y + 5 + x * Math.sin(a) + y * Math.cos(a) }; };
/* 총구에서 몬스터까지 한 발. from이 있으면 튕긴 총알이다 */
function bang(u, m, dmg, from) {
  const q = reachOf(m), p = from || muzzleOf(u);
  run.slugs.push({ x0: p.x, y0: p.y, x1: q.x, y1: q.y, t: 0, hop: !!from, a: Math.atan2(q.y - p.y, q.x - p.x) });
  hurtMon(m, dmg, from ? { h: {}, x: p.x, y: p.y } : u); chips(q.x, q.y, [PAPER, GOLD, INK], 4, 90);
  return q;
}
/* 그쪽을 겨누고 방아쇠를 당긴다 */
const draw2 = (u, m) => { Object.assign(u, { act: 'hit', aim: Math.atan2(m.y - u.y, m.x - u.x), work: u.h.gap + 0.1, swing: u.h.gap, think: 0.3, path: [], ore: -1, foe: m }); if (Math.abs(m.x - u.x) > 2) u.face = Math.sign(m.x - u.x); };
/* n발을 잇달아 쏜다. 한 발에 잡을 수 있는 몬스터부터, 없으면 체력이 가장 적은 것부터 쏜다. 잡으면 한 발이 더 생긴다 */
function volley(u, dmg, n, hop, last) {
  let more = 6; u.rounds = n;
  const fire = () => {
    const m = able(u) && u.rounds > 0 && foes().sort((a, b) => (a.hp > dmg) - (b.hp > dmg) || (a.hp > dmg ? a.hp - b.hp : far(a, u) - far(b, u)))[0];
    if (!m) { u.rounds = 6; return; }
    draw2(u, m); u.rounds--; play('bang');
    const q = bang(u, m, dmg), next = hop && foes().filter(o => o !== m && far(o, m) < hop.r + o.k.size).sort((a, b) => far(a, m) - far(b, m))[0];
    if (next) later(0.05, () => { if (next.hp > 0) bang(u, next, dmg * hop.pow, q); });
    if (!u.rounds && last) { burst4(u, q, last, dmg); u.rounds = 6; return; }
    if (m.hp <= 0 && more-- > 0) u.rounds++;
    later(SPREAD, fire);
  };
  later(CFG.focus * SLOW, fire);
}
const burst4 = (u, q, k, dmg) => { run.rings.push({ x: q.x, y: q.y, r: k.r, burst: true, dur: 0.34, t: 0 }); thump(q, k.r, dmg * k.pow, u, 120); thud(0.5); play('boom'); };
/* 연장들이 가장 시달리는 자리. r 안에 들어오는 연장이 많고 다급할수록 좋다 */
function haven(u, r) {
  const list = run.heroes.filter(here).map(w => [w, 1 + foes().filter(m => m.foe === w || far(m, w) < 26).length * 0.7 + (1 - w.hp / w.max) * 2]); let best = u, top = -1e9;
  for (const q of cells(i => run.kind[i] === FLOOR).map(midOf)) { const s = list.reduce((n, [w, k]) => n + (far(w, q) < r * 0.82 ? k : 0) - far(w, q) * 0.002, 0); if (s > top) { top = s; best = q; } }
  return best;
}
/* 밧줄로 묶는다. deep이면 맞아도 안 풀리고, dream은 푸는 한 대가 몇 배로 아픈가 */
function lull(m, sec, deep, dream) { if (m.hp <= 0 || m.fling || !ready(m)) return; quit(m); Object.assign(m, { doze: Math.max(m.doze || 0, sec * (m.k.king ? 0.5 : 1)), deep: deep || (m.doze > 0 && m.deep), dream, path: [], foe: null, lunge: 0 }); }
/* 묶인 채로 맞았다. 몇 배로 다치는지 돌려준다 */
function rouse(m) { const k = m.dream || 1; m.dream = 1; if (!m.deep) { m.doze = 0; m.think = 0; const q = reachOf(m); chips(q.x, q.y, ROPE, 7, 90); } return k; }
Object.assign(SKILLS, {
  pan(u, v, lit) {
    const fast = bud(u, 0), hunt = bud(u, 1), wet = bud(u, 2), fine = bud(u, 3), sec = v * (fine ? fine.part : 1), veins = ores().filter(i => !fine || fineOre(run.what[i].id));
    if (hunt ? !foes().length : !veins.length) return hunt ? 'spider' : 'gold';
    if (hunt) for (const m of foes()) lit.push({ on: m }); else for (const i of veins) lit.push({ i });
    run.sift = { u, t: Math.max(0, run.sift?.t || 0) + sec, n: fine ? fine.n : 1, fine: !!fine, hunt: !!hunt, left: hunt ? hunt.most + (fine ? 1 : 0) : 0, wet };
    if (fast) for (const w of run.heroes) if (!w.down) { haul(w, sec, fast.fast); ring(w.x, w.y, 17, w.skin.lit); }
    u.dip = DIP; for (let n = 0; n < 3; n++) ring(u.x, u.y - 2, 22 + n * 13, n % 2 ? PAPER : STEAM[1], 0.5, n * 0.09); chips(u.x, u.y - 14, STEAM, 14, 100);
    play('toot');
  },
  gun(u, v, lit) {
    const hop = bud(u, 0), share = bud(u, 1), last = bud(u, 2), few = bud(u, 3), n = few ? few.n : 6;
    if (!foes().length) return 'spider';
    if (!share) { for (const m of foes()) lit.push({ on: m }); return void volley(u, v, n, hop, last); }
    const sec = share.sec * n / 6, load = w => { if (w.down) return; brace(w, sec, share.pow); ring(w.x, w.y, 18, GOLD, 0.36); chips(w.x, w.y - 10, [GOLD, PAPER], 7, 80); };
    run.heroes.filter(w => !w.down).forEach((w, k) => { if (w === u) return load(u); lit.push({ on: w }); toss(u.x, u.y - 14, w.x, w.y - 10, 0.28, 'slug', () => load(w), k * 0.05); });
    u.snap = 0.5; play('reload');
    if (last) later(CFG.focus * SLOW + 0.16, () => { u.rounds = 1; volley(u, v, 1, null, last); });
  },
  wheel(u, v, lit) {
    const hit = bud(u, 0), trap = bud(u, 1), roll = bud(u, 2), each = bud(u, 3), list = strikers(), sec = v * (trap ? trap.part : 1) * (each ? each.part : 1);
    if (!list.length) return 'spider';
    const put = o => { run.forts.push({ t: 0, dur: sec, next: 0.2, skin: u.skin, hit: hit ? u.atk * hit.pow : 0, roll: roll ? u.atk * roll.pow : 0, ...o }); ring(o.x, o.y, o.r + 10, u.skin.lit, 0.4); chips(o.x, o.y, dirt(), 6, 90); };
    if (trap && each) for (const m of list.sort((a, b) => b.hp - a.hp).slice(0, each.n)) { put({ x: m.x, y: m.y, r: m.k.size + 9, held: new Set([m]) }); lit.push({ on: m }); }
    else if (trap) { const p = packOf(list, trap.r * 0.9, u), held = list.filter(m => far(m, p) < trap.r + 4); put({ x: p.x, y: p.y, r: trap.r, held: new Set(held) }); for (const m of held) lit.push({ on: m }); }
    else if (each) for (const w of run.heroes.filter(here)) { put({ x: w.x, y: w.y, r: each.r, on: w }); lit.push({ on: w }); }
    else { const p = haven(u, CFG.fort); put({ x: p.x, y: p.y, r: CFG.fort }); for (const w of run.heroes) if (here(w) && far(w, p) < CFG.fort) lit.push({ on: w }); }
    play('fort');
  },
  harp(u, v, lit) {
    const soft = bud(u, 0), fast = bud(u, 1), heal = bud(u, 2), one = bud(u, 3), sec = v * (one ? one.more : 1);
    if (fast) {
      /* 하나에게만 쓸 때는 지금 더 모자란 일을 하는 연장에게 전단이 날아간다 */
      const dig = run.got.ore / run.need.ore < run.got.mon / run.need.mon, team = run.heroes.filter(here), list = one ? [team.sort((a, b) => dig ? b.mine - a.mine : b.atk / b.h.gap - a.atk / a.h.gap)[0]] : team;
      for (const w of list) { lit.push({ on: w }); const f = () => { pep(w, sec, one ? one.fast : fast.fast); ring(w.x, w.y, 20, GOLD, 0.4); chips(w.x, w.y - 12, [GOLD, PAPER], 6, 70); }; if (w === u) f(); else toss(u.x, u.y - 16, w.x, w.y - 10, 0.26, 'bill', f); }
    } else {
      let list = foes().filter(m => m.k !== JAIL && !m.fling); if (!list.length) return 'spider';
      if (one) list = list.sort((a, b) => b.hp - a.hp).slice(0, 1);
      for (const m of list) { lit.push({ on: m }); const q = reachOf(m); toss(u.x, u.y - 16, q.x, q.y, 0.14 + far(m, u) * 0.0014, 'bill', () => { lull(m, sec, !!one, soft ? soft.soft : 1); if (m.hp > 0) { const p = reachOf(m); chips(p.x, p.y, ROPE, 5, 70); ring(p.x, p.y, 12, ROPE[0], 0.24); play('slap'); } }, 0, 12); }
    }
    if (heal) for (const w of run.heroes) if (!w.down) w.drip = { t: v, q: heal.heal / v, over: null };
    u.blow = Math.min(v, 6); for (let n = 0; n < 4; n++) ring(u.x, u.y - 4, 40 + n * 26, n % 2 ? PAPER : u.skin.lit, 0.8, n * 0.12);
    play('post');
  },
});
/* 둘러선 별. 안에 든 몬스터는 밀려나고, 가두는 별(held)에 든 몬스터는 못 나온다. 닿아 있는 동안은 아무도 못 문다 */
function wall4(o, dt) {
  o.t += dt; if (o.on) { o.x = o.on.x; o.y = o.on.y; if (!here(o.on)) o.t = Math.max(o.t, o.dur); }
  const grown = Math.min(1, o.t / 0.2), beat = (o.next -= dt) <= 0; let knock = 0; if (beat) o.next += 0.5;
  for (const m of strikers()) {
    const d = far(m, o) || 0.01, x = (m.x - o.x) / d, y = (m.y - o.y) / d;
    if (o.held) {
      if (!o.held.has(m)) continue;
      if (d > o.r + 16 || (m.k.king && o.t > o.dur * 0.5)) { o.held.delete(m); continue; }
      const most = Math.max(0, o.r - m.k.size); if (d > most) walk(m, -x * (d - most), -y * (d - most));
      m.swing = Math.max(m.swing, 0.2);
    } else { const edge = o.r * grown + m.k.size; if (d < edge) { const v = Math.min(edge - d, (m.k.king ? 54 : 200) * dt); walk(m, x * v, y * v); m.swing = Math.max(m.swing, 0.2); } }
    if (!beat || Math.abs(d - o.r) > m.k.size + 5) continue;
    const q = { x: o.x + x * o.r, y: o.y + y * o.r }; knock++; chips(q.x, q.y - 3, [o.skin.lit, PAPER], 3, 70); if (o.hit) hurtMon(m, o.hit);
  }
  if (knock) play('clink');
  if (o.t < o.dur) return;
  o.done = true; const list = rimsAt(o.x, o.y, o.r, o.t);
  for (const [x, y, k, a] of list) { if (o.roll && !o.on?.down) run.rims.push({ x, y, k, a: Math.atan2((y - o.y) / SQUASH, x - o.x), turn: a, t: 0, hit: new Set(), dmg: o.roll, skin: o.skin }); else chips(x, y - 4, [o.skin.col, o.skin.lit], 3, 60); }
  if (o.roll) play('roll');
}
/* 밖으로 굴러 나가는 별 */
function reel(o, dt) {
  o.t += dt; o.turn += dt * 22; o.x += Math.cos(o.a) * 175 * dt; o.y += Math.sin(o.a) * 175 * SQUASH * dt;
  for (const m of foes()) if (!o.hit.has(m) && far(m, o) < 8 + m.k.size) { o.hit.add(m); hurtMon(m, o.dmg, { h: { push: 4 }, x: o.x - Math.cos(o.a) * 9, y: o.y - Math.sin(o.a) * 9 }); chips(o.x, o.y - 4, [PAPER, o.skin.lit], 3, 80); play('slap'); }
  if (o.t > 0.95 || (o.t > 0.2 && at(Math.floor(o.x / T), Math.floor(o.y / T)) === BED)) { o.done = true; chips(o.x, o.y - 4, [o.skin.col, o.skin.lit, ...dirt()], 5, 70); }
}
/* 커다란 별이 구른다. 닿은 몬스터는 튕겨 나가고 광물은 깎인다. 끝까지 가면 다음 줄로 돌아온다 */
function rollStar(o, dt) {
  const v = 250 * dt; o.x += o.way * v; o.turn += o.way * v / o.R;
  for (const m of foes()) if (!o.hit.has(m) && far(m, o) < o.R * 0.9 + m.k.size) {
    o.hit.add(m); hurtMon(m, m.k.king ? m.max * o.king : o.dmg, o); const q = reachOf(m); ring(q.x, q.y, 16, PAPER, 0.24); chips(q.x, q.y, [GOLD, PAPER], 6, 130); play('slam'); knockOff(m, o);
  }
  for (const i of ores()) if (!o.done4.has(i) && far(midOf(i), o) < o.R) { o.done4.add(i); hitTile(i, run.max[i] * o.ore); }
  if (Math.random() < dt * 50) chips(o.x - o.way * o.R * 0.5, o.y + o.R * 0.6, dirt(), 2, 80);
  if (o.way > 0 ? o.x < W * T + o.R : o.x > -o.R) return;
  if (!o.lanes.length) { o.done = true; return; }
  o.y = o.lanes.shift(); o.way = -o.way; o.hit.clear(); o.done4.clear();
}
/* 굴러온 것에 받힌 몬스터가 앞쪽 옆으로 날아간다 */
function knockOff(m, o) {
  if (m.hp <= 0 || m.k === GRUB || m.k === JAIL || m.k.gulp) return;
  if (m.k.king) { m.flat = 0.8; return; }
  quit(m); const to = { x: m.x + o.way * 34, y: m.y + (m.y < o.y ? -34 : 34) }, p = cells(i => run.kind[i] === FLOOR).map(midOf).sort((a, b) => far(a, to) - far(b, to))[0]; m.fling = { x0: m.x, y0: m.y, x1: p.x, y1: p.y, t: 0, dur: 0.5, dmg: 0, slam: true };
}
/* 기차가 한 줄을 달린다 */
function steamer(o, dt) {
  o.t += dt; if (o.t < HISS) return;
  if (!o.gone) { o.gone = true; thud(0.8); play('train'); }
  const was = o.x; o.x += o.way * 330 * dt;
  for (const m of foes()) if (!o.hit.has(m) && Math.abs(m.y - o.y) < 17 + m.k.size * 0.6 && (m.x - was) * o.way > -14 && (m.x - o.x) * o.way < 12 + m.k.size) {
    o.hit.add(m); hurtMon(m, m.k.king ? m.max * o.king : o.dmg, o); const q = reachOf(m); ring(q.x, q.y, 16, PAPER, 0.24); chips(q.x, q.y, [INK, PAPER], 6, 130); play('slam'); knockOff(m, o);
  }
  for (let c = Math.floor(was / T); c !== Math.floor(o.x / T); c += o.way) for (const r of [o.row - 1, o.row, o.row + 1]) { const i = r * W + c; if (at(c, r) === ORE) { const id = run.what[i].id; hitTile(i, run.max[i] * (r === o.row ? o.ore : o.side)); if (o.more > 0 && run.kind[i] !== ORE) { o.more--; later(0.1, () => { gain((c + 0.5) * T, o.y - 16, id); play('scoop'); }); } } else if (at(c, r) === ROCK && r === o.row) hitTile(i, 9999); }
  if (Math.random() < dt * 40) chips(o.x - o.way * 20, o.y + 6, dirt(), 1, 70);
  if (o.way > 0 ? o.x > W * T + 150 : o.x < -150) o.done = true;
}
function frontier(dt) {
  const s = run.sift; if (s && ((s.t -= dt) <= 0 || s.u.down || (s.hunt && !s.left))) run.sift = null;
  if (run.cuffs > 0) run.cuffs -= dt;
  for (const o of run.chests) o.t += dt;
  for (const o of run.forts) wall4(o, dt);
  for (const o of run.rims) reel(o, dt);
  if (run.star) { rollStar(run.star, dt); if (run.star.done) run.star = null; }
  if (run.train) { steamer(run.train, dt); if (run.train.done) run.train = null; }
  for (const o of run.slugs) o.t += dt / 0.17;
  for (const o of run.sights) o.t += dt;
  for (const o of run.tunes) { o.t += dt / o.dur; o.x += o.vx * dt; o.y += o.vy * dt; }
  for (const u of run.heroes) {
    /* 수배지가 스킬을 쓰는 동안에는 전단이 흩날리고, 곁에서 스킬이 빨리 차는 연장에게서는 금빛 별이 떠오른다 */
    const say1 = (n, k, bill) => { if (Math.random() < dt * n) { const a = rnd(-2.6, -0.5); run.tunes.push({ x: u.x + rnd(-6, 6), y: u.y - 20, vx: Math.cos(a) * 26, vy: Math.sin(a) * 20, a: rnd(-0.4, 0.4), k, t: 0, dur: rnd(0.8, 1.3), bill }); } };
    if (u.blow > 0 && here(u)) say1(5, 0.66, true); else if (u.cool > 0 && tuned(u) > 1 && !run.end) say1(0.9, 0.5);
  }
  run.forts = run.forts.filter(o => !o.done); run.rims = run.rims.filter(o => !o.done); run.slugs = run.slugs.filter(o => o.t < 1); run.sights = run.sights.filter(o => o.t < o.dur); run.tunes = run.tunes.filter(o => o.t < 1); run.chests = run.chests.filter(o => o.t < o.dur);
}
/* 곁에 수배지가 있으면 스킬이 빨리 찬다 */
const tuned = u => { for (const w of run.heroes) if (w !== u && w.h.tune && able(w) && far(w, u) < AURA) return w.h.tune; return 1; };
/* 꽁꽁 묶인 몬스터. 제자리에서 버둥거리기만 한다 */
function squirm(m) { m.hoof = true; m.up = 0; if (m.k !== GRUB && !m.k.gulp) m.turn = m.aim + (m.t % 1.5 < 0.7 ? Math.sin(m.t * 26) * 0.2 : 0); }
/* 서부의 힘. 광물을 하나 캘 때마다 모두의 스킬이 조금 찬다 */
function spur() { for (const w of run.heroes) if (!w.down && w.cool > 0) { w.cool = Math.max(0.0001, w.cool - POWER.rush); chips(w.x, w.y - 12, [GOLD, '#ffe58c'], 2, 44); } play('spur'); }
Object.assign(APEX, {
  /* 몬스터와 광물이 가장 많이 늘어선 가로줄에 철길을 깔고 달린다. 실은 광물 몇은 하나씩 더 나온다. 길에 선 연장은 비켜선다 */
  pan(u, k, lit) {
    const all = foes(), veins = ores(); if (!all.length && !veins.length) return 'gold';
    let row = H >> 1, top = -1; for (let r = 2; r < H - 2; r++) { const y = (r + 0.5) * T, s = all.reduce((n, m) => n + (Math.abs(m.y - y) < 17 + m.k.size * 0.6 ? m.k.king ? 3 : 1.2 : 0), 0) + veins.reduce((n, i) => { const d = Math.abs((i / W | 0) - r); return n + (d ? d > 1 ? 0 : k.side * 0.8 : k.ore); }, 0); if (s > top) { top = s; row = r; } }
    const y = (row + 0.5) * T, way = u.x < W * T / 2 ? 1 : -1; lit.push({ area: [1, row - 1, W - 2, row + 1] }); for (const m of all) if (Math.abs(m.y - y) < 17 + m.k.size * 0.6) lit.push({ on: m });
    run.train = { row, y, way, x: way > 0 ? -34 : W * T + 34, t: 0, hit: new Set(), dmg: u.atk * k.pow, ore: k.ore, side: k.side, king: k.king, more: k.n, h: {}, skin: u.skin }; u.dip = DIP * 2;
    for (const w of run.heroes) if (able(w) && Math.abs(w.y - y) < 20) { const p = cells(i => run.kind[i] === FLOOR && Math.abs(midOf(i).y - y) > 22).map(midOf).sort((a, b) => far(a, w) - far(b, w))[0]; if (p && far(p, w) < 60) leap(w, p, null, 0.1, 0.22); }
    play('whistle');
  },
  gun(u, k, lit) {
    const all = foes().sort((a, b) => b.hp - a.hp), king = all.find(m => m.k.king), list = all.filter(m => !m.k.king).slice(0, k.n); if (!all.length) return 'spider';
    while (king && list.length < k.n) list.push(king);
    u.rounds = 6; u.swing = 1; u.think = 1.2; u.path = [];
    list.forEach((m, n) => {
      const at0 = 0.42 + n * 0.12; lit.push({ on: m }); run.sights.push({ m, t: -n * 0.05, dur: at0 });
      later(at0, () => { if (!able(u)) return; const o = m.hp > 0 ? m : foes().sort((a, b) => b.hp - a.hp)[0]; if (!o) return; const s = stateOf(o); draw2(u, o); u.rounds = Math.max(0, 5 - n); play('bang'); bang(u, o, o.k.king ? o.max * k.king : 99999); if (o.hp <= 0) halve(o, s); if (n === list.length - 1) { thud(0.5); later(0.4, () => { u.rounds = 6; }); } });
    });
    play('reload');
  },
  /* 커다란 별이 굴을 가로질러 갔다가 다른 줄로 돌아온다 */
  wheel(u, k, lit) {
    const all = foes(), veins = ores(); if (!all.length && !veins.length) return 'spider';
    for (const m of all) lit.push({ on: m }); for (const i of veins) lit.push({ i });
    const R = Math.min(42, (H - 2) * T * 0.3), way = u.x < W * T / 2 ? 1 : -1, lanes = [T + R * 0.86, (H - 1) * T - R * 0.86], count = y => all.filter(m => Math.abs(m.y - y) < R).length + veins.filter(i => Math.abs(midOf(i).y - y) < R).length * 0.5; lanes.sort((a, b) => count(b) - count(a));
    run.star = { x: way > 0 ? -R : W * T + R, y: lanes[0], lanes: [lanes[1]], way, R, turn: 0, hit: new Set(), done4: new Set(), dmg: u.atk * k.pow, ore: k.ore, king: k.king, h: {}, skin: u.skin }; u.spin = 0.42; u.sweep = 18; thud(0.7); play('roll');
  },
  harp(u, k, lit) {
    const list = foes().filter(m => m.k !== JAIL); if (!list.length) return 'spider';
    for (const m of list) { lit.push({ on: m }); if (!m.fling) quit(m); const q = reachOf(m); toss(u.x, u.y - 16, q.x, q.y, 0.24, 'bill', null, 0, 12); chips(q.x, q.y, ROPE, 6, 80); }
    run.cuffs = run.cuffs0 = k.sec; u.blow = k.sec; for (let n = 0; n < 4; n++) ring(u.x, u.y - 4, 60 + n * 40, n % 2 ? PAPER : GOLD, 0.8, n * 0.12); play('post'); play('jing');
  },
});

/* ================= 끝없는 굴의 규칙 =================
   고른 카드가 바꾸는 규칙이 여기 있다. 여느 광산에서는 run.cards가 비어 있어서 아무 일도 하지 않는다.
   카드의 이름과 글과 그림은 cards.js에, 숫자는 config.js의 DEEP과 PLAY에 있다 */
const has = id => !!run?.cards?.has(id);
const layer = f => (f - 1) % 25 + 1;   // 굴의 모습은 스물다섯 층마다 되풀이된다
const lawOf = d => { const l = { ...DEEP }; for (const id of d.cards) CARDS[id].law?.(l); return l; };
/* 그 층에 섞여 나오는 별난 몬스터. 씨앗이 정한다 */
const wildOf = (seed, f) => kingOf(f) ? [] : withDice(luck(seed, f, 5), () => shuffle(Object.entries(DEEP.wild).flatMap(([n, ids]) => f >= n ? ids : [])).slice(0, f >= 10 ? 2 : 1));
const might = () => 10 * grow(run.toy ? 1 : DEEP.lv(run.floor));   // 카드가 내는 힘의 바탕. 층이 깊어지면 연장과 함께 세진다
const handOf = () => [...new Set(run.heroes.map(u => u.id))];      // 카드가 놓인 차례
const GROWS = new Set(['bomber', 'robot', 'sword', 'archer', 'mill', 'broom', 'demon', 'helm', 'gun']);   // 10단계를 넘어도 스킬이 계속 세지는 연장. 나머지 스킬은 10단계에서 멈춘다
const GIVES = new Set(['clock', 'mole']);   // 시간을 돌려주는 스킬. 끝없는 굴에서는 줄어든다
const MOVES = new Set(['bomber', 'mole', 'robot', 'sword', 'snips', 'club', 'mill', 'egg', 'helm']);   // 몸을 쓰는 스킬. 스킬이 여럿이면 나중에 쓴다
/* 데리고 내려간 연장들. 고른 카드대로 몸과 스킬이 달라져 있다 */
function crew(d) {
  const lv = DEEP.lv(d.floor), low = Math.min(lv, CFG.maxLv), all = { hp: 1, atk: 1, mine: 1, speed: 1, cool: 1 }, times = (a, o) => { for (const k in o) a[k] *= o[k]; };
  for (const id of d.cards) times(all, CARDS[id].all);
  const list = d.team.flatMap(t => Array.from({ length: t.twin ? 2 : 1 }, () => {
    const u = born(t.id, lv), k = { ...all }, half = t.twin ? PLAY.twin.hp : 1;
    for (const [on, o] of [[t.twin, PLAY.twin], [t.big, PLAY.giant], [t.glass, PLAY.glass]]) if (on) times(k, o);
    if (t.rider) { const r = born(t.rider, lv); for (const n of ['max', 'atk', 'mine', 'heal']) u[n] += r[n] * PLAY.merge; u.rider = { id: t.rider, h: r.h, form: u.form }; }
    u.max *= k.hp; u.hp = Math.max(1, u.max * t.hp); u.atk *= k.atk; u.mine *= k.mine; u.speed *= k.speed;
    u.arts = [...t.arts].sort((a, b) => MOVES.has(a) - MOVES.has(b));
    u.vals = Object.fromEntries(t.arts.map(a => [a, skillVal(heroOf(a), GROWS.has(a) ? lv : low) * half * (GIVES.has(a) ? PLAY.clock * DEEP.fade(d.floor) : 1)]).map(([a, v]) => [a, GIVES.has(a) ? Math.max(1, v) : v]));
    u.full = Math.max(...t.arts.map(a => coolOf(heroOf(a), low))) * t.cool * k.cool;
    u.wings = !u.air && d.cards.includes('wings');
    return Object.assign(u, { t0: t, air: u.air || u.wings, big: !!t.big, size: t.big ? PLAY.bulk : 1, r: t.big ? 9 : 6, frail: t.glass ? PLAY.frail : 0 });
  }));
  const slow = Math.max(...list.map(u => u.full)), late = Math.max(...list.map(u => u.t0.wait || 0)), as1 = d.cards.includes('chorus');
  for (const u of list) { if (as1) u.full = slow * PLAY.chorus; if (d.cards.includes('haste')) u.full = PLAY.haste.full; u.cool = u.full * (as1 ? late : u.t0.wait || 0); }
  return list;
}
/* 광물이 부서졌을 때: 조각이 튀고, 곁의 광물로 금이 번진다 */
function broke(i, id) {
  const p = midOf(i);
  if (has('shard')) {
    const { n, pow, wide } = PLAY.shard, near = foes().filter(m => far(m, p) < wide).sort((a, b) => far(a, p) - far(b, p));
    if (near.length) for (let k = 0; k < n; k++) run.shots.push({ x: p.x, y: p.y - 4, m: near[k % near.length], dmg: might() * pow, id: 'shard', col: GEMS[id].cols, from: { h: {}, x: p.x, y: p.y } });
  }
  if (has('chain')) for (const a of [-1, 0, 1]) for (const b of [-W, 0, W]) {
    const j = i + a + b, q = midOf(j); if (j === i || run.kind[j] !== ORE) continue;
    run.rifts.push({ x0: p.x, y0: p.y, x1: q.x, y1: q.y, t: 0, grow: 0.12, seed: j });
    later(0.14, () => { if (run.kind[j] === ORE) hitTile(j, run.max[j] * PLAY.chain.pow); });
  }
}
/* 몬스터가 쓰러졌을 때 */
function fallen(m) {
  const { x, y } = m;
  if (has('hunt') && run.hunted < PLAY.hunt.most) { run.hunted += PLAY.hunt.sec; run.scraps.push({ back: true, x, y: y - 8, d: PLAY.hunt.sec, t: 0, turn: rnd(0, 6) }); }
  if (has('bounty') && ++run.tally % PLAY.bounty.every === 0 && run.got.ore < run.need.ore) gain(x, y - 8, draw1(ORES, run.floor).id);
  if (m.eaten || m.k === JAIL || m.k === GRUB || m.k.king) return;
  if (has('ghost') && m.k.id === 'spider' && run.pets.length < 9 && Math.random() < PLAY.ghost.odds) later(0.35, () => { adopt('spider', x, y, PLAY.ghost.life); ring(x, y, 16, PAPER, 0.35); play('morph'); });
  if (has('knock')) {
    const to = foes().filter(o => o.k !== JAIL && far(o, m) < 130).sort((a, b) => far(a, m) - far(b, m))[0];
    if (to) run.flung.push({ id: m.k.id, x0: x, y0: y, to, t: 0, turn: m.turn, dmg: m.max * PLAY.knock.pow });
  }
}
/* 이어진 목숨. 모두의 체력이 같은 비율이 된다 */
function level() {
  const all = run.heroes.filter(u => !u.down); if (!all.length) return;
  const q = Math.max(0, all.reduce((n, u) => n + u.hp, 0) / all.reduce((n, u) => n + u.max, 0));
  for (const u of all) u.hp = u.max * q;
}
/* 마지막 스킬. 쓰러지기 전에 스킬을 쓰고, 조금 뒤에 다시 일어난다. 쓸 데가 없으면 그냥 쓰러진다 */
function lastly(u) {
  if (u.last < 0) { u.last = 0; return false; }
  u.back = PLAY.phoenix.back;
  if (!able(u)) return false;
  u.hp = 1; u.last = 0.5; ripen(u);
  if (castOne(u, [])) { u.last = 0; return false; }
  ring(u.x, u.y, 26, FIRE, 0.4); chips(u.x, u.y - 10, [FIRE, '#8fe6fb', PAPER], 12, 100); play('mana');
  return true;
}
const twins = u => run.heroes.filter(w => w.id === u.id);
const ripen = u => { for (const w of twins(u)) w.boost = has('brew') ? PLAY.brew.low + (PLAY.brew.high - PLAY.brew.low) * Math.min(1, w.ripe / PLAY.brew.sec) : 1; };
/* 카드가 받는 값을 못 내면 스킬을 못 쓴다. 무엇이 모자란지 돌려준다 */
const toll = u => has('haste') && run.time < PLAY.haste.sec + 1 ? 'tick' : has('blood') && u.hp <= u.max * PLAY.blood.hp + 1 ? 'heart' : '';
/* 스킬을 쓴 다음에 카드가 하는 일 */
function paid(u) {
  if (has('haste')) { run.time -= PLAY.haste.sec; if (!run.toy) nip(PLAY.haste.sec); play('rip'); }
  if (has('blood')) for (const w of twins(u)) if (!w.down) { w.hp -= w.max * PLAY.blood.hp; w.flash = 0.16; chips(w.x, w.y - 8, [RED, '#ff9a86'], 8, 70); }
  if (has('echo')) run.echoes.push({ u, t: PLAY.echo.wait });
  if (!has('order')) return;
  const ids = handOf(), i = ids.indexOf(u.id), good = i === run.next;
  if (!good) for (const w of twins(u)) w.cool = w.full * PLAY.order.bad;
  run.next = after(ids, i);
  if (good) for (const w of run.heroes) if (w.id === ids[run.next] && w.cool > 0) { w.cool *= PLAY.order.good; ring(w.x, w.y, 17, FIRE, 0.4); }
}
/* 다음 차례의 카드. 쓰러진 연장은 건너뛴다 */
const after = (ids, i) => { for (let n = 1; n <= ids.length; n++) { const j = (i + n) % ids.length; if (!lead(ids[j]).down) return j; } return i; };
/* 구멍으로 떨어지는 몬스터 */
const fallIn = (m, to = run.hatch) => { if (!m.gem && m.k !== GRUB) run.falls.push({ id: m.k.id, pet: m.pet, x: m.x, y: m.y, tx: to.x, ty: to.y, turn: m.turn, t: 0 }); };
const swallow = (m, to) => { m.eaten = true; fallIn(m, to); hurtMon(m, 99999); };
/* 삼키는 문. 위에 올라선 몬스터가 있으면 입을 벌린다 */
function munch(dt) {
  const o = run.hatch, v = run.maw = run.maw || { wait: 1.2, t: 0 };
  if (v.t > 0) { v.t = Math.max(0, v.t - dt / 0.62); o.open = v.t ? Math.min(1, Math.sin((1 - v.t) * Math.PI) * 1.7) : 0; if (!v.t) v.wait = PLAY.maw.every; return; }
  if ((v.wait -= dt) > 0) return;
  const { w, h } = hatchOf(o.need), m = foes().find(m => !m.fly && !m.fling && !m.k.king && m.k !== GRUB && m.k !== JAIL && Math.abs(m.x - o.x) < w + PLAY.maw.wide && Math.abs(m.y - o.y) < h + PLAY.maw.wide);
  if (m) { v.t = 1; swallow(m); play('gulp'); }
}
const strikers = () => foes().filter(m => m.k !== GRUB && m.k !== JAIL && !m.k.gulp && !m.fling);   // 땅 위에서 돌아다니는 몬스터
function rules(dt) {
  for (const u of run.heroes) {
    if (u.queue.length && able(u)) { const a = u.queue.shift(); SKILLS[a](u, valOf(u, a), []); }
    if (u.last > 0 && able(u) && !u.queue.length && (u.last -= dt) <= 0) { u.last = -1; topple(u); }
    if (u.down && u.back > 0 && (u.back -= dt) <= 0) { Object.assign(u, { down: false, hp: u.max * PLAY.phoenix.hp, grace: 1, joy: 0.9, think: 0 }); ring(u.x, u.y, 30, FIRE, 0.45); chips(u.x, u.y - 8, [FIRE, PAPER, GOLD], 14, 110); play('stir'); say(`${u.h.name}, 일어났다`); }
    if (u.cool <= 0 && !u.down) u.ripe += dt;
    /* 거인이 지나가면 몸에 닿는 바위가 무너진다 */
    if (u.big && u.moving && able(u)) for (const d of run.sides) { const i = cellOf(u) + d; if (run.kind[i] === ROCK && far(midOf(i), u) < 16.5) hitTile(i, 9999, u); }
  }
  if (has('chorus')) choir(dt);
  if (has('bond')) level();
  if (has('order')) { const ids = handOf(); if (lead(ids[run.next]).down) run.next = after(ids, run.next); }
  /* 참는 불꽃 */
  if (has('ember') && (run.smoke = (run.smoke || 0) - dt) <= 0) {
    run.smoke = PLAY.ember.gap;
    for (const u of run.heroes) if (able(u) && u.cool <= 0) for (const m of foes()) if (far(m, u) < PLAY.ember.r + m.k.size) { hurtMon(m, might() * PLAY.ember.pow); chips(m.x, m.y - 5, [FIRE, '#8fe6fb'], 3, 46); }
  }
  /* 흘린 못 */
  if (has('trail')) for (const u of run.heroes) if (able(u)) {
    u.trod = (u.trod || 0) + Math.min(5, Math.hypot(u.x - (u.px ?? u.x), u.y - (u.py ?? u.y))); u.px = u.x; u.py = u.y;
    if (u.trod > PLAY.trail.step && run.kind[cellOf(u)] === FLOOR) { u.trod = 0; run.nails.push({ x: u.x + rnd(-3, 3), y: u.y + rnd(-2, 2), t: PLAY.trail.life, a: rnd(-0.35, 0.35) }); if (run.nails.length > 44) run.nails.shift(); }
  }
  for (const o of run.nails) {
    o.t -= dt;
    const m = strikers().find(m => !m.fly && Math.hypot(m.x - o.x, m.y - o.y) < m.k.size + 2);
    if (m) { o.t = 0; hurtMon(m, might() * PLAY.trail.pow); chips(o.x, o.y, ['#e3ebee', '#9aa7af', RED], 5, 60); play('slap'); }
  }
  run.nails = run.nails.filter(o => o.t > 0);
  /* 서로 물기 */
  if (has('brawl') && run.frozen <= 0) { const list = strikers(); for (const m of list) {
    if ((m.spat = (m.spat ?? rnd(0, 0.8)) - dt) > 0 || m.hp <= 0) continue;
    const o = list.find(o => o !== m && o.hp > 0 && far(o, m) < (o.k.size + m.k.size) * 1.6 + 4); m.spat = o ? PLAY.brawl.gap : 0.12;
    if (o) { m.lunge = 0.18; m.aim = Math.atan2(o.y - m.y, o.x - m.x); hurtMon(o, m.atk * PLAY.brawl.pow); chips((m.x + o.x) / 2, (m.y + o.y) / 2 - 4, [RED, PAPER], 3, 60); play('slap'); }
  } }
  if (has('maw')) munch(dt);
  /* 기어가는 광물 */
  if (has('creep') && (run.creep -= dt) <= 0) {
    run.creep = PLAY.creep.every;
    const list = ores().filter(i => run.loose[i] <= 0 && run.sides.some(d => run.kind[i + d] === FLOOR));
    if (list.length && run.got.ore + run.pets.filter(m => m.gem).length < run.need.ore) {
      const i = pickOne(list), p = midOf(i), id = run.what[i].id; run.kind[i] = FLOOR; repaint(i); chips(p.x, p.y, dirt(), 12, 80); play('rustle');
      adopt('gem', p.x, p.y).gem = id;
    }
  }
  for (const e of run.echoes) if ((e.t -= dt) <= 0 && (e.u.down || able(e.u))) { e.done = true; if (!e.u.down && !cast(e.u, [])) { ring(e.u.x, e.u.y, 24, FIRE, 0.4); ring(e.u.x, e.u.y, 40, PAPER, 0.5, 0.06); play('mana'); } }
  run.echoes = run.echoes.filter(e => !e.done);
  for (const o of run.flung) if ((o.t += dt / 0.26) >= 1) { o.done = true; ring(o.to.x, o.to.y, 15, PAPER, 0.24); chips(o.to.x, o.to.y, [INK, FOE.lit, RED], 8, 100); play('flat'); if (o.to.hp > 0) hurtMon(o.to, o.dmg); }
  run.flung = run.flung.filter(o => !o.done);
  for (const m of [...run.pets]) stepPet(m, dt);
  run.pets = run.pets.filter(m => !m.done);
}

/* 길들인 몬스터. 하얗고, 아무도 건드리지 않는다. 몬스터처럼 걷지만 run.mon이 아니라 run.pets에 산다 */
const GEMKIN = { id: 'gem', size: 5, speed: 17, dig: 3, gap: 1 };   // 기어가는 광물의 몸
function adopt(id, x, y, life = 0) {
  const k = id === 'gem' ? { ...GEMKIN, speed: PLAY.creep.speed } : id === 'grub' ? GRUB : monOf(id), m = {
    id, k, x, y, pet: true, life, r: k.size, hp: 1, max: 1, atk: 0, mine: k.dig || 1, speed: k.speed || 0, fly: !k.dig && k !== GRUB, think: 0, path: [], foe: null, swing: 0, t: rnd(0, 9), rise: 0, st: k === GRUB ? 'sit' : '', under: false,
    ball: null, flat: 0, up: 0, flash: 0, jolt: 0, lunge: 0, moving: false, aim: 0, turn: 0, run: rnd(0, 1), wait: rnd(0.4, 1.4), ate: 0, fed: 0, open: 0, chew: -9, wob: rnd(0, 9), face: 1, load: null, fire: null, i: -1, spot: -1, dance: 0,
  };
  /* 밤벌레는 문 곁의 빈 바닥에 자리를 잡는다 */
  if (k === GRUB) { const c = { x, y }, i = cells(i => run.kind[i] === FLOOR && !run.hatch.under.has(i) && !run.pits.includes(i)).sort((a, b) => far(midOf(a), c) - far(midOf(b), c))[0]; if (i !== undefined) Object.assign(m, midOf(i)); }
  run.pets.push(m); return m;
}
function stepPet(m, dt) {
  const { x, y } = m;
  m.moving = false; m.swing = Math.max(0, m.swing - dt); m.lunge = Math.max(0, m.lunge - dt);
  if (m.life && (m.life -= dt) <= 0) { m.done = true; chips(m.x, m.y - 3, [PAPER, TAMED.col], 9, 60); return; }
  TRICKS[m.id](m, dt);
  m.went = Math.hypot(m.x - x, m.y - y);
  if (m.k === GRUB) m.t += dt; else crawl(m, dt, m.went);
}
/* 할 일이 없으면 가까운 연장을 따라다닌다 */
function roam(m, dt) { const u = run.heroes.filter(here).sort((a, b) => far(a, m) - far(b, m))[0]; if (u && far(u, m) > 30) head(m, u, dt, 24); }
const nearest = (m, list) => list.sort((a, b) => far(a, m) - far(b, m))[0];
const face = (m, p) => { m.aim = Math.atan2(p.y - m.y, p.x - m.x); };
const TRICKS = {
  gem(m, dt) { if (!head(m, run.hatch, dt, 14)) return; m.done = true; gain(m.x, m.y - 8, m.gem); },
  /* 하얗게 돌아온 거미 */
  spider(m, dt) {
    const o = nearest(m, strikers());
    if (!o) return roam(m, dt);
    if (!head(m, o, dt, m.r + o.k.size + 4)) return;
    face(m, o); if (m.swing > 0) return;
    m.swing = m.k.gap; m.lunge = 0.18; hurtMon(o, might() * PLAY.ghost.pow, m); play('slap');
  },
  /* 광물을 캐서 문으로 나른다 */
  ant(m, dt) {
    if (m.load) { if (head(m, run.hatch, dt, 14)) { gain(m.x, m.y - 14, m.load); m.load = null; } return; }
    if (run.got.ore >= run.need.ore) return roam(m, dt);
    if (run.kind[m.i] !== ORE) {
      let low = 1e8; scout(m); m.i = -1;
      for (const i of ores()) for (const d of run.sides) if (run.kind[i + d] === FLOOR && cost[i + d] < low) { low = cost[i + d]; m.i = i; m.spot = i + d; }
      if (m.i < 0) return;
    }
    if (!head(m, midOf(m.spot), dt, 4)) return;
    face(m, midOf(m.i)); m.run += dt * 2; if (m.swing > 0) return;
    m.swing = 0.3; m.lunge = 0.18; hitTile(m.i, PLAY.ant.mine * grow(DEEP.lv(run.floor)) * 0.3, m);
  },
  /* 굿을 해서 모두의 체력을 채운다 */
  shaman(m, dt) {
    m.dance = Math.max(0, m.dance - dt / 0.8); roam(m, dt);
    if ((m.wait -= dt) > 0) return;
    if (!run.heroes.some(u => here(u) && u.hp < u.max * 0.96)) { m.wait = 0.4; return; }
    m.wait = PLAY.shaman.every; m.dance = 1; ring(m.x, m.y, 60, GOLD, 0.5); ring(m.x, m.y, 38, PAPER, 0.4, 0.08); play('bells');
    for (const u of run.heroes) if (!u.down) { u.hp = Math.min(u.max, u.hp + u.max * PLAY.shaman.heal); for (let n = 0; n < 6; n++) run.bits.push({ x: u.x + rnd(-7, 7), y: u.y, z: rnd(2, 12), vx: 0, vy: 0, vz: rnd(16, 32), up: true, life: rnd(0.35, 0.6), col: pickOne([GOLD, PAPER]), s: rnd(1, 1.9), a: 0, va: 0 }); }
  },
  /* 바위를 앞세우고 다니다가, 몬스터가 늘어선 쪽으로 굴린다 */
  roller(m, dt) {
    if (m.st === 'aim') {
      m.aim = m.turn = m.way; if ((m.hold -= dt) > 0) return;
      const p = ballAt(m); run.balls.push({ x: p.x, y: p.y, a: m.way, v: m.k.roll, roll: m.ball.roll, hit: new Set(), dmg: might() * PLAY.roller.pow / 2, pet: true });
      m.ball = null; m.st = ''; m.wait = PLAY.roller.every; play('roll'); return;
    }
    if (!m.ball) { if ((m.wait -= dt) > 0) return roam(m, dt); m.ball = { hp: 1, max: 1, roll: 0 }; const p = ballAt(m); chips(p.x, p.y, dirt(), 9, 70); play('rustle'); }
    m.ball.roll += (m.went || 0) / 7;
    const list = strikers(), o = nearest(m, [...list]); if (!o) return roam(m, dt);
    let way = null, top = 0;
    for (const q of list) { const a = Math.atan2(q.y - m.y, q.x - m.x), { l } = reachTo(m, a); if (l + 8 < far(q, m)) continue; const n = list.filter(w => { const dx = w.x - m.x, dy = w.y - m.y, s = dx * Math.cos(a) + dy * Math.sin(a); return s > 0 && s < l + 8 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < 8 + w.k.size; }).length; if (n > top) { top = n; way = a; } }
    if (way !== null) Object.assign(m, { st: 'aim', way, hold: 0.36 }); else head(m, o, dt, 30);
  },
  /* 몬스터가 몰린 데로 뛰어들어 터진다. 조금 뒤에 문에서 다시 기어 나온다 */
  fuse(m, dt) {
    const { every, pow, ore, r } = PLAY.fuse;
    if (m.under) { if ((m.wait -= dt) <= 0) { const o = run.hatch; Object.assign(m, { under: false, x: o.x, y: o.y, path: [], st: '' }); chips(o.x, o.y, [PAPER, TAMED.col], 10, 70); play('pop'); } return; }
    if (m.st === 'swell') {
      if ((m.lit += dt / 0.6) < 1) return;
      for (const o of foes()) if (far(o, m) < r + o.k.size * 0.5) hurtMon(o, might() * pow, m);
      for (let i = 0; i < N; i++) if (far(midOf(i), m) < r) { if (run.kind[i] === ROCK) hitTile(i, 9999); else if (run.kind[i] === ORE) hitTile(i, run.max[i] * ore); }
      chips(m.x, m.y, [PAPER, GOLD, RED, INK], 26, 140); run.rings.push({ x: m.x, y: m.y, r: r + 5, burst: true, dur: 0.34, t: 0 }); thud(0.4); play('boom');
      Object.assign(m, { under: true, st: 'gone', wait: every }); return;
    }
    const list = strikers(), crowd = o => list.filter(q => far(o, q) < r).length * 30 - far(o, m), o = list.sort((a, b) => crowd(b) - crowd(a))[0];
    if (!o) return roam(m, dt);
    if (head(m, o, dt, 14)) { Object.assign(m, { st: 'swell', lit: 0, path: [] }); play('fizz'); }
  },
  /* 불꽃을 물어 와서 가장 늦게 차는 스킬에 붙인다 */
  moth(m, dt) {
    if (m.fire) {
      const u = m.fire; if (u.down || u.cool <= 0) { m.fire = null; return; }
      if (!head(m, { x: u.x, y: u.y - 5 }, dt, 5)) return;
      u.cool = Math.max(0.0001, u.cool - PLAY.moth.sec); m.fire = null; m.wait = PLAY.moth.every; ring(u.x, u.y - 6, 20, FIRE, 0.4); chips(u.x, u.y - 14, [FIRE, '#d5f8fb'], 8, 70); play('mana'); return;
    }
    head(m, { x: run.hatch.x + Math.cos(m.t * 0.9) * 34, y: run.hatch.y + Math.sin(m.t * 1.3) * 22 }, dt, 3);
    if ((m.wait -= dt) > 0) return;
    const u = run.heroes.filter(u => !u.down && u.cool > 2).sort((a, b) => b.cool - a.cool)[0]; if (u) { m.fire = u; play('sip'); }
  },
  /* 이따금 시간을 토해 낸다 */
  grub(m, dt) {
    m.open = Math.max(0, m.open - dt * 1.8); if ((m.wait -= dt) > 0) return;
    m.wait = PLAY.grub.every; m.open = 1; m.chew = run.clock; const p = mouthOf(m), n = 2; for (let i = 0; i < n; i++) run.scraps.push({ back: true, x: p.x, y: p.y, d: PLAY.grub.sec / n, t: -i * 0.3, turn: rnd(0, 6) }); play('spit');
  },
  /* 몬스터를 뿔로 집어 연장들에게서 가장 먼 곳으로 던진다 */
  beetle(m, dt) {
    m.wait -= dt; const o = m.wait > 0 ? null : nearest(m, strikers().filter(o => !o.k.king && !(o.flat > 0)));
    if (!o) return roam(m, dt);
    if (!head(m, o, dt, m.r + o.k.size + 4)) return;
    const team = run.heroes.filter(here), p = cells(i => run.kind[i] === FLOOR).map(midOf).map(p => [Math.min(999, ...team.map(u => far(u, p))), p]).sort((a, b) => b[0] - a[0])[0][1];
    face(m, o); m.lunge = 0.18; m.wait = PLAY.beetle.every; if (o.load) { yieldUp(o); o.speed = o.k.speed; } if (o.st === 'swell') o.st = '';
    o.fling = { x0: o.x, y0: o.y, x1: p.x + rnd(-3, 3), y1: p.y + rnd(-3, 3), t: 0, dur: 0.5, dmg: might() * PLAY.beetle.pow }; ring(o.x, o.y, 15, PAPER, 0.25); play('sweep');
  },
  /* 땅속으로 다가가 몬스터를 끌고 들어간다 */
  cricket(m, dt) {
    if (!m.under) {
      roam(m, dt); if ((m.wait -= dt) > 0) return;
      const o = nearest(m, strikers().filter(o => !o.k.king)); if (!o) { m.wait = 0.5; return; }
      Object.assign(m, { under: true, prey: o, path: [] }); chips(m.x, m.y, dirt(), 12, 80); play('dig'); return;
    }
    const o = m.prey; if (!ready(o) || o.fling) { m.prey = nearest(m, strikers().filter(o => !o.k.king)); if (m.prey) return; m.under = false; m.wait = 0.6; if (solid(cellOf(m) % W, cellOf(m) / W | 0)) Object.assign(m, midOf(cells(i => run.kind[i] === FLOOR).sort((a, b) => far(midOf(a), m) - far(midOf(b), m))[0])); return; }
    const d = far(o, m), v = Math.min(d, 74 * dt); face(m, o); m.x += Math.cos(m.aim) * v; m.y += Math.sin(m.aim) * v; if (Math.random() < dt * 24) chips(m.x, m.y + 2, dirt(), 1, 40);
    if (d > 4) return;
    swallow(o, { x: o.x, y: o.y + 5 }); chips(o.x, o.y, dirt(), 16, 100); ring(o.x, o.y, 18, run.th.edge, 0.3); play('gulp');
    const i = cells(i => run.kind[i] === FLOOR).sort((a, b) => far(midOf(a), m) - far(midOf(b), m))[0]; Object.assign(m, { under: false, prey: null, wait: PLAY.cricket.every, path: [], ...(solid(cellOf(m) % W, cellOf(m) / W | 0) ? midOf(i) : null) });
  },
};
/* 길들인 밤벌레의 허여멀건 껍질 */
const palePeel = th => ({ skin: { ...inks('#fffaf0', th), shade: mix(TAMED.col, th.face, 0.1), deep: TAMED.deep }, nut: inks(mix(TAMED.lit, TAMED.col, 0.6), th) });
/* 카드가 굴 바닥에 만든 것 */
function drawRules(g) {
  for (const o of run.nails) drawNail(g, o.x, o.y + 4, 0.86 * Math.min(1, o.t * 3), o.a);
  if (has('ember') && !run.end) for (const u of run.heroes) if (able(u) && u.cool <= 0) for (let n = 0; n < 5; n++) { const a = n / 5 * Math.PI * 2 + (calm ? 0 : run.clock * 0.9), r = PLAY.ember.r * 0.86; drawFire(g, u.x + Math.cos(a) * r, u.y + 6 + Math.sin(a) * r * SQUASH, 0.46, run.clock + n); }
  for (const m of run.pets) if (m.under && m.id === 'cricket') drawMound(g, m.x, m.y, calm ? 0 : run.clock, run.th, 1);
}
function drawFall(g, o) {
  const q = o.t, k = CFG.size.bug * (1 - q * 0.75);
  g.save(); g.translate(o.x + (o.tx - o.x) * q, o.y + 4 + (o.ty - o.y) * q + q * q * 6); g.scale(k, k); g.globalAlpha = 1 - q * q; drawBug(g, o.id, { ...(o.pet ? TAMED : FOE), turn: o.turn + q * 4, run: q * 5, bite: 1 }); g.restore();
}

/* ================= 한 판 진행 ================= */
function step(dt) {
  run.clock += dt;
  if (run.intro < 1) { const was = run.intro; run.intro += dt / (run.fall ? 1.05 : run.tale ? 0.7 : 1.3); if (run.fall) run.heroes.forEach((u, n) => { const at = 0.46 + n * 0.05; if (was < at && run.intro >= at) { chips(u.x, u.y + 4, dirt(), 5, 50); play('hop', n); } }); if (run.fall) fx(dt); for (const u of run.heroes) liven(u, dt, 0); if (run.intro >= 1 && run.wide) play('rumble'); return; }
  if (run.wide) { spread(dt); fx(dt); for (const u of run.heroes) liven(u, dt, 0); return; }
  if (run.end) {
    if (run.slow > 0) { run.slow -= dt; dt *= 0.2; }
    fx(dt);
    run.end.past += dt;
    for (const u of run.heroes) { liven(u, dt, 0); if (run.end.win && !u.down) u.gait = calm || u.trip || u.sunk ? 0 : run.clock * 2.4 + u.x; }
    if (run.end.win && run.hatch) leave(dt);
    if (run.tale) epilogue(dt);
    if ((run.end.t -= dt) <= 0) finish();
    return;
  }
  if (run.beam && (run.beam.t += dt) > 0.3) run.beam = null;
  for (const o of run.pages) o.t += dt / 0.32;   // 책장은 시간이 느려진 동안에도 날아간다
  run.pages = run.pages.filter(o => o.t < 1);
  if (run.focus) { if ((run.focus.t -= dt) <= 0) run.focus = null; else dt *= SLOW; }
  /* 연장을 잡고 겨누는 동안에는 시간이 느려진다. 오래 붙들고 있으면 다시 흐른다 */
  if (run.pull && !takable(run.pull.u)) run.pull = null;
  const aiming = run.pull?.on && run.poise > 0; run.poise = clamp(run.poise + (aiming ? -dt : dt * 0.5), 0, CFG.hand.lull[1]); if (aiming) dt *= CFG.hand.lull[0];
  if (run.slow > 0) { run.slow -= dt; dt *= 0.2; }
  if (run.hint) { run.hint.t += dt; if (run.hint.t < CFG.wait) dt *= 0.06; }   // 처음 하는 사람에게 누를 곳을 가리키는 동안에는 거의 멈춰 있다
  run.past += dt;
  const was = Math.ceil(run.time);
  const hold = run.stop > 0, tick = hold || run.still > 0 ? 0 : has('thick') ? dt * PLAY.thick.slow : dt;   // 느린 시계(카드). 모래시계의 초월과 부채의 갈래는 시계를 멈춘다
  run.time = Math.max(0, run.time - tick); run.lap += tick;
  const now = Math.ceil(run.time);
  if (now !== was && run.dive) { run.dive.time = run.time; keep(); }   // 창을 닫아도 남은 시간은 그대로다
  if (now < was && now < CFG.warn && now > 0 && !run.toy) { play('beep', now); beat(now); }
  if (!run.late && run.time <= CFG.warn && !run.toy) { run.late = true; say(`${CFG.warn}초 남았다`); }
  if (run.time > CFG.warn + 3) run.late = false;
  if ((run.spreeT -= dt) < 0) run.spree = 0;
  if (run.link > 0 && (run.link -= dt) <= 0) run.chain = 0;

  if (!hold) {
    if (run.nests.length && run.past > run.nests[0]) { run.nests.shift(); nest(GRUB.many(run.floor)); }
    if (run.drops.length && run.past > run.drops[0]) { run.drops.shift(); descend(JAIL.many(run.floor)); }
    waves(dt);
  }
  if (!run.toy) teach();
  const from = [...run.heroes, ...run.mon].map(u => [u, u.x, u.y]);
  for (const u of run.heroes) stepHero(u, dt);
  if (run.frozen > 0) { if ((run.frozen -= dt) <= 0) melt(); } else if (!hold) for (const m of run.mon) stepMon(m, dt);
  if (!hold) hazards(dt);
  if (run.things.length) stepThings(dt);
  if (run.cards) rules(dt); else ripple(dt);
  frontier(dt);
  if (run.hide > 0 && (run.hide -= dt) <= 0) { if (run.jump) { ambush(run.jump); run.jump = 0; } for (const m of run.mon) if (m.k !== GRUB) { m.path = []; m.think = rnd(0, 0.25); } for (const u of run.heroes) if (here(u)) chips(u.x, u.y, [PAPER, u.skin.lit], 5, 50); }
  if (run.cage) peer(run.cage, dt);
  if (run.zest > 0) { run.zest -= dt; for (const u of run.heroes) if (here(u) && Math.random() < dt * 9) run.bits.push({ x: u.x + rnd(-7, 7), y: u.y + 2, z: rnd(2, 12), vx: 0, vy: 0, vz: rnd(18, 36), up: true, life: rnd(0.3, 0.55), col: pickOne(FIVE), s: rnd(1, 1.8), a: rnd(0, 6), va: rnd(-9, 9) }); }
  if (run.holy) {
    const o = run.holy; o.t += dt;
    /* 몬스터를 쫓는 빛기둥(갈래). 기둥이 여럿이면 서로 다른 몬스터에게 간다 */
    if (o.hunt) { const left = foes(); for (const p of o.spots) { const m = left.sort((a, b) => far(b, p) - far(a, p)).pop(); if (!m) break; const d = far(m, p), v = Math.min(d, o.hunt * dt); if (d > 1) { p.x += (m.x - p.x) / d * v; p.y += (m.y - p.y) / d * v; } } }
    if ((o.next -= dt) <= 0) {
      o.next += CFG.holy.gap;
      for (const m of foes()) if (lightOn(m)) { hurtMon(m, o.pow); chips(m.x, m.y - 4, [GOLD, PAPER], 3, 50); }
      if (o.heal) for (const u of run.heroes) if (here(u) && u.hp < u.max && lightOn(u)) { soothe(u, o.heal); glad(u, 2); }
    }
    if (o.fast) for (const u of run.heroes) if (here(u) && lightOn(u)) pep(u, 0.2, o.fast);
    if (o.t >= o.dur) run.holy = null;
  }
  for (const o of [...run.again]) if (able(o.w)) { run.again.splice(run.again.indexOf(o), 1); if (again(o.w, o.k, [])) o.u.cool = Math.min(o.u.cool, 1); }
  for (const f of run.fires) {
    f.t += dt; if (f.m.hp > 0) { f.x = f.m.x; f.y = f.m.y; f.up = f.m.fly ? 11 : 0; }
    while (f.left && f.t > 0.1 + (3 - f.left) * 0.24) {
      f.left--;
      if (f.wide) for (const m of foes().filter(m => m !== f.m && far(m, f) < f.wide.r + m.k.size).sort((a, b) => far(a, f) - far(b, f)).slice(0, 2)) { hurtMon(m, f.dmg * f.wide.pow); chips(m.x, m.y - 4, [RED, GOLD], 2, 50); }
      if (f.m.hp <= 0) continue;
      hurtMon(f.m, f.dmg);
      if (f.give && f.m.hp <= 0 && f.give.sum < f.give.most) { f.give.sum += f.give.sec; run.nap = 1; run.scraps.push({ back: true, x: f.x, y: f.y - f.up - 8, d: f.give.sec, t: 0, turn: rnd(0, 6) }); }   /* 태워 잡은 몬스터가 시간을 돌려준다(갈래) */
    }
  }
  for (const m of run.mon) { m.flash = Math.max(0, m.flash - dt); if (m.tag > 0) m.tag -= dt; }
  hunt(); send();
  apart(dt);
  for (const t of run.trips) travel(t, dt);
  for (const [u, x, y] of from) {
    const went = Math.hypot(u.x - x, u.y - y);
    if (!u.k) liven(u, dt, u.trip || !u.moving ? 0 : went); else if (run.frozen <= 0 && !hold) crawl(u, dt, went);
  }

  for (const s of run.shots) {
    if (s.fall !== undefined) {
      if (s.seek && s.m.hp <= 0) { const m = foes().sort((a, b) => b.hp - a.hp)[0]; if (m) s.m = m; }
      if ((s.fall -= dt) > 0) continue;
      s.done = true;
      if (s.i !== undefined) { if (run.kind[s.i] === ORE) { hitTile(s.i, s.dmg); play('slap'); } }
      else if (s.m.hp > 0) {
        hurtMon(s.m, s.dmg); play('slap'); if (s.daze && s.m.hp > 0) s.m.daze = Math.max(s.m.daze || 0, s.daze * (s.m.k.king ? 0.4 : 1));
        const m = s.hop && foes().filter(m => m !== s.m && far(m, s.m) < s.hop.r + m.k.size).sort((a, b) => far(a, s.m) - far(b, s.m))[0]; if (m) { hurtMon(m, s.dmg * s.hop.pow); chips((m.x + s.m.x) / 2, (m.y + s.m.y) / 2 - 4, [PAPER, '#b9c4cb'], 3, 80); }
      }
      else if (!s.m.k) chips(s.m.x + s.dx, s.m.y, dirt(), 2, 50);
      continue;
    }
    if (s.pal) { cure(s, dt); continue; }
    const dx = s.m.x - s.x, dy = s.m.y - 3 - s.y, d = Math.hypot(dx, dy), v = (s.id === 'gun' ? 400 : 230) * dt;
    s.a = Math.atan2(dy, dx);
    if (s.m.hp <= 0) s.done = true;
    else if (d <= v) {
      s.done = true;
      if (ready(s.m)) hurtMon(s.m, s.dmg, s.from);
      const blow = s.from.h.blow;   // 바람은 둘레의 몬스터도 함께 때린다
      if (blow) { ring(s.m.x, s.m.y, blow, PAPER, 0.24); for (const m of foes()) if (m !== s.m && far(m, s.m) < blow + m.k.size / 2) hurtMon(m, s.dmg * 0.6, s.from); }
    }
    else { s.x += dx / d * v; s.y += dy / d * v; }
  }
  /* 뜯겨 가는 시간과 돌아오는 시간 */
  for (const s of run.scraps) if ((s.t += dt / FLIGHT) >= 1) {
    s.done = true;
    if (s.back) { run.time += s.d; play('back'); if (!run.toy) mend(); } else if (s.u) { play('gulp'); s.u.gulp = run.clock; } else if (s.m.hp > 0) { s.m.fed++; s.m.chew = run.clock; play('gulp'); }
  }
  for (const l of [...run.later]) if ((l.t -= dt) <= 0) { l.done = true; l.f(); }
  for (const k of ['shots', 'trips', 'later', 'scraps', 'balls', 'globs', 'wisps']) run[k] = run[k].filter(s => !s.done);
  run.mon = run.mon.filter(m => m.hp > 0 && !(m.st === 'flee' && m.t > 0.35));
  fx(dt);

  const dug = run.got.ore >= run.need.ore, hunted = run.got.mon >= run.need.mon;
  if (run.tale) { if (run.time <= 0 || run.heroes.every(u => u.down)) over(false, 'tale'); }
  else if (run.rich) { if (dug || run.time <= 0) over(true, 'rich'); }
  else if ((has('either') ? dug || hunted : dug && hunted) && !(run.cage && heroOf(run.cage.id).join)) { if (!run.road || !run.heroes.some(u => u.tag > 1.1)) over(true); }   /* 앞 세 층에서는 친구까지 꺼내야 끝난다. 막 나온 친구의 이름은 보여 주고 간다 */
  else if (run.heroes.every(u => u.down)) over(false, 'down');
  else if (run.time <= 0 && !run.scraps.some(s => s.back)) over(false, 'dawn');
}
/* 맨 처음의 20초가 끝났다. 볕에 닿은 몬스터는 타 없어지고, 넷은 힘이 빠져 낡은 연장이 되고, 셋이 차례로 바위에 갇혀 아래로 떨어진다. 곡괭이가 따라 뛰어들면 1층이다 */
function epilogue(dt) {
  const e = run.end, k = run.tale, now = t => e.past - dt < t && e.past >= t, me = run.heroes.find(u => !k.shut[u.id]), lost = Object.keys(k.shut);
  for (const t of run.trips) travel(t, dt); run.trips = run.trips.filter(t => !t.done);
  for (const m of run.mon) if (m.y < dawnAt()) { m.hp = 0; chips(m.x, m.y - 5, [INK, '#5f6871', GOLD], 9, 100); }
  run.mon = run.mon.filter(m => m.hp > 0);
  if (now(k.fade)) {
    play('fade'); thud(0.5);
    for (const u of run.heroes) {
      const [c, r] = k.stand[u.id], p = { x: (c + 1.5) * T, y: (r + 1.5) * T };
      for (let n = 0; n < 2; n++) ring(u.x, u.y, 24 + n * 12, n ? PAPER : GOLD, 0.45, n * 0.08); chips(u.x, u.y - 8, [GOLD, PAPER, u.skin.lit], 18, 130);
      suit(Object.assign(u, { lv: 1, form: 0, down: false, hp: 1, max: 1, flash: 0.12, joy: 0, cool: 9, full: 9, act: '', work: 0 })); leap(u, { x: p.x, y: p.y }, () => { u.face = u.x > W * T / 2 ? -1 : 1; chips(u.x, u.y, dirt(), 5, 50); }, 0.1, 0.36);
      const old = $('hand-' + u.id); if (old) { old.outerHTML = cardOf(u.id, 1); for (const s of 'shvct') delete shown[s + u.id]; }
    }
  }
  for (const id of lost) if (now(k.shut[id])) {
    const u = run.heroes.find(v => v.id === id), el = $('hand-' + id); e.lost.push({ u, x: u.x, y: u.y + 5, t: 0, hole: 0, fall: 0 }); u.away = 99;
    play('slam'); thud(0.7); chips(u.x, u.y, [run.th.rock, run.th.edge, run.th.face], 22, 130); ring(u.x, u.y, 22, run.th.edge, 0.3);
    if (el) { el.style.pointerEvents = 'none'; el.animate([{ transform: 'none' }, { transform: calm ? 'none' : 'translateY(170px) rotate(9deg)', opacity: calm ? 0 : 1 }], { duration: 460, easing: 'steps(9)', fill: 'forwards' }); }
  }
  e.lost.forEach((o, n) => {
    o.t += dt; if (e.past < k.sink + n * 0.17) return;
    if (!o.hole) { play('crash'); chips(o.x, o.y, dirt(), 14, 100); thud(0.4); }
    o.hole = Math.min(1, o.hole + dt / 0.16); if (o.hole >= 1) o.fall = Math.min(1, o.fall + dt / 0.5);
  });
  if (now(k.tell)) { e.tell = 0.001; play('mark'); say(`셋을 구하라. ${lost.map(id => heroOf(id).name).join(', ')}`); }
  if (e.tell) e.tell += dt;
  if (e.past >= k.go) e.go = true;
  if (e.go && e.tell && !e.jump) { e.jump = true; const o = e.lost[0]; e.well = { x: o.x, y: o.y, w: 14, h: 4 }; leap(me, { x: o.x, y: o.y - 3 }, () => { me.sunk = 0.01; play('hop', 2); }, 0, 0.42); play('shoot'); }
  if (me.sunk > 0) { me.sunk = Math.min(1, me.sunk + dt / 0.2); if (me.sunk >= 1 && e.t > 1) e.t = 0.25; }
}
/* 건너뛴다. 캐고 싸우는 중이면 바로 닭이 울고, 그 뒤면 1층으로 내려간다 */
function skipOn(all) {
  if (!run.end) { run.intro = 1; run.time = 0; return over(false, 'tale'); }
  if (all) run.end.t = 0; else if (run.end.tell > 0.5) run.end.go = true;
}
/* 처음 하는 사람에게는 글 대신 손가락이 누를 곳을 가리킨다. 싸울 떼가 나왔을 때의 스킬 카드, 갇힌 연장, 처음 솟은 밤벌레다. 밤벌레가 가장 급하다 */
/* 처음 하는 사람에게 누르라고 할 광물. 한 번 내리찍으면 부서지고 곁에 광물이 더 있는 것이 먼저다 */
function easy() {
  const u = run.heroes.find(keen), score = i => far(midOf(i), u) + (run.hp[i] > heft(u) + 0.01 ? 50 : 0) - run.sides.filter(d => run.kind[i + d] === ORE).length * 8;
  return u && ores().sort((a, b) => score(a) - score(b))[0];
}
const handy = () => run.marks.length > 0 || !!run.pull || run.trips.some(t => t.mark !== undefined || t.kind === 'fly');   // 손으로 시킨 일이 아직 끝나지 않았는가
function teach() {
  if (run.tale) return coax();
  const h = run.hint, u = h?.id && run.heroes.find(v => v.id === h.id);
  if (h && (h.ore !== undefined ? run.kind[h.ore] !== ORE || handy() || (h.soft && h.t > CFG.wait + 4) : h.sling ? handy() || !unspent(h.sling.u) || h.t > CFG.wait + 3 : h.top ? !run.heroes.some(v => v.id === h.top && v.apex && able(v)) : h.thing ? h.thing.used || h.thing.show <= 0 && !h.long || save.did.includes(h.thing.id) : h.jail ? !run.mon.some(holds) : h.id ? save.know >= KNOW || !able(u) || u.cool > 0 : h.cage ? !run.cage || run.cage.call || (!save.met && run.mon.some(biting)) : save.met || !run.mon.some(biting))) run.hint = null;
  if (run.hint || run.focus) return;
  if (!save.met && run.mon.some(biting)) run.hint = { t: 0 };
  else if (!save.bars && run.mon.some(holds)) run.hint = { jail: true, t: 0 };
  else if (save.dug < 2 && run.need.ore && run.past > 0.8 && ores().length) { const i = handy() ? undefined : easy(); if (i !== undefined) run.hint = { ore: i, t: 0 }; }
  else if (run.cage && !save.poke && !run.cage.call && run.past > 1) run.hint = { cage: true, t: 0 };
  else if (run.things.length && !save.did.includes(run.things[0].id) && run.things.some(o => !o.used && (o.show >= 1 || (o.id === 'lamp' && run.past > 2)))) { const o = run.things.find(o => !o.used && o.show >= 1) || run.things[0]; run.hint = { thing: o, long: o.id === 'lamp', t: 0 }; }
  else if (!save.did.includes('apex') && run.past > CFG.first + 6 && run.heroes.some(v => v.apex && able(v))) run.hint = { top: run.heroes.find(v => v.apex && able(v)).id, t: 0 };
  else if (save.know < KNOW) {
    const can = r => run.heroes.find(v => able(v) && v.cool <= 0 && v.h.role === r), v = (foes().filter(m => m.k !== GRUB).length > 1 && can('fight')) || (run.past > (run.need.mon ? CFG.first + 5 : 2) && can('dig'));
    if (v) run.hint = { id: v.id, t: 0 };
  }
  if (run.hint || handy() || run.dive || run.past < run.look) return;
  run.look = run.past + 1;
  /* 둘째 층부터는 연장을 끌어 튕기는 것도 보여 준다. 잇달아 부술 데가 있을 때, 한 층에 한 번, 모두 세 번까지다 */
  if (!save.flung && save.aim < 3 && !run.aimed && run.floor > 1 && run.past > 1.4 && !foes().length) {
    const o = bestThrow(run.heroes.filter(unspent), true);
    if (o && o.ores > 1) { run.aimed = true; run.hint = { sling: { u: o.u, dx: o.dx, dy: o.dy, on: false }, from: performance.now(), t: save.aim ? CFG.wait : 0 }; save.aim++; keep(); return; }
  }
  /* 앞 층에서 한참 아무 광물도 누르지 않으면 멈추지 않고 가리키기만 한다 */
  if (!run.picked && !run.nudged && run.floor < 9 && run.past > 10 && run.got.ore < run.need.ore) { const i = easy(); if (i !== undefined) { run.nudged = true; run.hint = { ore: i, soft: true, t: CFG.wait }; } }
}
/* 맨 처음의 20초에는 시간을 늦추지 않고 광물과 빛나는 카드를 번갈아 가리킨다. 세 번씩 해 보면 그만둔다 */
function coax() {
  const h = run.hint, u = h && run.heroes.find(v => v.id === h.id); if (h && (h.ore !== undefined ? run.kind[h.ore] !== ORE || handy() : !able(u) || u.cool > 0)) run.hint = null;
  if (run.hint || run.focus) return;
  if (run.picked < 3 && run.picked <= run.used && run.past > 0.5 && !handy()) { const i = easy(); if (i !== undefined) run.hint = { ore: i, t: CFG.wait }; return; }
  if (run.used > 2) return;
  const can = r => run.heroes.find(v => able(v) && v.cool <= 0 && v.h.role === r), v = (foes().length > 2 && can('fight')) || (run.past > 2.6 && ores().length > 3 && can('dig'));
  if (v) run.hint = { id: v.id, t: CFG.wait };
}
/* 갇힌 연장은 가까운 연장을 바라보고, 아직 부르지 않았으면 이따금 안에서 바위를 두드린다 */
function peer(c, dt) {
  const p = midOf(c.i), near = run.heroes.filter(here).sort((a, b) => far(a, p) - far(b, p))[0], w = Math.min(1, dt * 6), was = c.t % 4;
  c.t += dt;
  if (near) { const d = far(near, p) || 1; c.eye[0] += ((near.x - p.x) / d - c.eye[0]) * w; c.eye[1] += ((near.y - p.y) / d - c.eye[1]) * w; }
  if (!c.call && was < 1 && c.t % 4 >= 1) { run.jolt[c.i] = 0.34; play('knock'); chips(p.x, p.y + 6, [run.th.rock, run.th.edge], 3, 40); }
}
/* 용이 다음에 태울 것. 가까우면서 광물이 몰린 데부터 간다. 광물이 없으면 몬스터에게 간다 */
function preyOf(t) {
  const u = t.u, all = ores().map(i => ({ i, ...midOf(i) })), live = foes().map(m => ({ m, x: m.x, y: m.y })), list = all.length && !(t.hunts && live.length) ? all : live, taken = run.trips.filter(o => o !== t && o.kind === 'dragon' && o.prey).map(o => o.prey.m || o.prey);   // 다른 용이 태우는 것은 뒤로 미룬다
  let best = null, top = 0;
  for (const o of list) { const s = list.reduce((n, q) => n + (far(o, q) < CFG.dragon.wide ? 1 : 0), 0.6) / (far(o, u) + 46) * (taken.some(p => far(p, o) < CFG.dragon.wide) ? 0.2 : 1); if (s > top) { top = s; best = o; } }
  return best;
}
/* 용의 알: 용이 나와서 먹이 곁까지 날아가 불을 뿜고, 다 타면 다음으로 간다. 때가 되면 껍데기로 돌아온다 */
function soarBy(t, dt, was) {
  const u = t.u, { speed, wide, many, ore, mon } = CFG.dragon;
  if (t.t < 0) return;
  if (u.extra) { u.t += dt; u.wind = 0; }
  if (was <= 0) { chips(u.x, u.y - 8, [u.skin.col, u.skin.lit, PAPER], 16, 120); ring(u.x, u.y, 26, GOLD, 0.35); thud(0.5); play('hatch'); }
  const late = t.t >= t.dur, gone = o => !o || (o.m ? o.m.hp <= 0 : run.kind[o.i] !== ORE);
  if (gone(t.prey) || (t.hunts && !t.prey.m && foes().length)) t.prey = late ? null : preyOf(t);
  /* 돌아오는 길에 가까운 광물 하나를 물어 온다(갈래). 비싼 것부터 고른다 */
  if (late && t.fetch) { t.fetch = false; const i = ores().sort((a, b) => far(midOf(a), u) - run.what[a].gold * 4.3 - far(midOf(b), u) + run.what[b].gold * 4.3)[0]; if (i !== undefined) t.bite = { i, ...midOf(i) }; }
  if (t.bite && run.kind[t.bite.i] !== ORE) t.bite = null;
  if (t.bite) {
    const { x, y, i } = t.bite, dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy), v = Math.min(d, speed * 1.5 * dt);
    t.gush = Math.max(0, t.gush - dt * 8); if (d > 1) { u.x += dx / d * v; u.y += dy / d * v; } u.up = Math.min(15, 2 + d * 0.5); if (Math.abs(dx) > 2) u.face = Math.sign(dx);
    if (d < 5) { t.bite = null; hitTile(i, 9999, u); ring(x, y, 17, GOLD, 0.3); chips(x, y, [GOLD, PAPER], 8, 90); play('clap'); }
    return;
  }
  const o = t.prey && !late ? t.prey : null, p = o ? o.m || o : { x: t.x0, y: t.y0 };
  /* 먹이의 옆에 떠서 뿜는다. 굴 밖으로 나가지 않게 넓은 쪽에 선다 */
  const side = o ? (u.x < p.x ? p.x - 30 > T : p.x + 30 > (W - 1) * T) ? -1 : 1 : 0, gx = p.x + side * 30, gy = p.y - (o ? 3 : 0), dx = gx - u.x, dy = gy - u.y, d = Math.hypot(dx, dy) || 1, v = Math.min(speed, d * 7), w = Math.min(1, dt * 9);
  t.vx += (dx / d * v - t.vx) * w; t.vy += (dy / d * v - t.vy) * w;
  u.x += t.vx * dt; u.y += t.vy * dt;
  const high = run.toy ? 8 : 15; u.up = o ? Math.min(high, t.t * 60) : Math.min(high, 2 + d * 0.5);   // 시범 그림은 천장이 낮다
  if (Math.abs(t.vx) > 26 || o) u.face = Math.sign(o && d < 40 ? p.x - u.x : t.vx) || u.face;
  if (!o) { t.gush = Math.max(0, t.gush - dt * 8); if (d < 5) { t.done = true; Object.assign(u, { trip: false, up: 0, x: t.x0, y: t.y0, size: t.size0 }); chips(u.x, u.y - 6, [u.skin.col, u.skin.lit], 9, 60); play('clap'); } return; }
  const lit = d < 24;
  t.gush = clamp(t.gush + (lit ? dt * 9 : -dt * 7), 0, 1);
  t.tx += (p.x - t.tx) * Math.min(1, dt * 14); t.ty += (p.y - t.ty) * Math.min(1, dt * 14);
  if (!lit || (t.next -= dt) > 0) return;
  t.next = 0.1; if (!t.roar || run.clock - t.roar > 0.7) { t.roar = run.clock; play('breath'); }
  for (const i of ores().map(i => [far(midOf(i), p), i]).filter(([d]) => d < wide).sort((a, b) => a[0] - b[0]).slice(0, many).map(o => o[1])) { if (t.burn) run.burns.set(i, { t: t.burn.sec, pow: u.mine * ore * t.burn.pow * t.mul, next: run.burns.get(i)?.next }); hitTile(i, u.mine * ore * 0.1 * t.mul, u); }
  for (const m of foes()) if (far(m, p) < wide + m.k.size) hurtMon(m, u.atk * mon * 0.1 * t.mul * (t.hunts ? t.hunts.mon : 1));
}
/* 연장이 몸으로 하는 스킬: 뛰어들기, 폭탄은 날아가 터지고 돌아오기, 맷돌은 몬스터를 따라 구르기, 드릴은 한 줄을 뚫고 돌아오기 */
function travel(t, dt) {
  const u = t.u, was = t.t, go = (x0, y0, x1, y1, q) => { q = clamp(q, 0, 1); u.x = x0 + (x1 - x0) * q; u.y = y0 + (y1 - y0) * q; u.up = Math.sin(q * Math.PI) * 24; };
  const land = () => { t.done = true; u.trip = false; u.up = 0; };
  t.t += dt;
  if (t.kind === 'leap') {
    if (t.t < 0) return;
    const q = Math.min(1, t.t / t.dur);
    go(t.x0, t.y0, t.x1, t.y1, t.mark === undefined ? q : ease(q / 0.72));
    if (t.mark !== undefined) u.up = clamp(u.y - win.roof - 24, 20, 36) * (q < 0.6 ? ease(q / 0.6) : 1 - ((q - 0.6) / 0.4) ** 2);   // 내리찍을 때는 휙 솟았다가 뚝 떨어진다
    if (t.t >= t.dur) { land(); t.then?.(); }
    return;
  }
  if (t.kind === 'fly') {
    const o = t.o;
    for (o.over += (130 + 210 * clamp(o.left / o.full, 0, 1)) * dt; o.over >= 1 && o.left > 0; o.over--) {
      glide(o, real);
      if (o.n % 4 === 0) { o.trail.push([o.x, o.y]); if (o.trail.length > 15) o.trail.shift(); }
    }
    const r = o.left > 0 ? o.over : 0;
    o.spin += dt * (9 + 11 * clamp(o.left / o.full, 0, 1)) * (o.dx < 0 ? -1 : 1); u.x = t.x0 = o.x + o.dx * r; u.y = t.y0 = o.y + o.dy * r; u.up = 4;
    if (Math.random() < dt * 20) for (const w of run.webs) if (!w.torn && Math.hypot(w.x - u.x, (w.y - u.y) / SQUASH) < w.r) tear(w);
    if (o.left > 0) return;
    land(); tire(u, CFG.hand.rest[2], true); Object.assign(u, { squat: 0.2, think: 0.15 }); if (o.broke > 2) u.joy = Math.max(u.joy, 0.8);
    chips(u.x, u.y, [run.th.floor, run.th.edge], 6, 44); play('land');
    return;
  }
  if (t.kind === 'bomb') {
    if (t.t < FUSE) return go(t.x0, t.y0, t.x1, t.y1, t.t / FLY);
    if (was < FUSE) boom(t);
    go(t.x1, t.y1, t.x0, t.y0, (t.t - FUSE) / HOME);
    if (t.t >= FUSE + HOME) land();
    return;
  }
  if (t.kind === 'roll') {
    while (t.list.length && t.list[0].hp <= 0) t.list.shift();
    const m = t.list[0];
    /* 다 깔았으면 선다. 바위 위에서 멈췄으면 가까운 바닥으로 뛰어내린다 */
    if (!m || t.t > 3.5) { land(); if (solid(Math.floor(u.x / T), Math.floor(u.y / T))) leap(u, beside(u, u), null); return; }
    const dx = m.x - u.x, dy = m.y - u.y, d = Math.hypot(dx, dy), v = 230 * dt;
    t.spin += dt * 16; if (Math.abs(dx) > 1) u.face = Math.sign(dx);
    if (d > v) {
      u.x += dx / d * v; u.y += dy / d * v; u.up = Math.abs(Math.sin(t.t * 12)) * 3; if (Math.random() < dt * 34) chips(u.x, u.y + 3, dirt(), 1, 44);
      if (t.grind) for (const o of foes()) if (!t.hit.has(o) && far(o, u) < 9 + o.k.size) { t.hit.add(o); flatten(o, t.dmg * t.grind.mon, t); }
      return;
    }
    const k = 1 + t.more * (t.n = (t.n ?? -1) + 1);   // 구를수록 세진다(갈래)
    u.x = m.x; u.y = m.y; t.list.shift();
    if (t.grind) { chips(m.x, m.y, dirt(), 6, 80); hitTile(m.i, t.dmg * t.grind.ore * k); play('flat'); } else flatten(m, t.dmg * k, t);
    return;
  }
  /* 맷돌이 제자리에서 돌며 빨아들인다(갈래) */
  if (t.kind === 'whirl') {
    t.spin += dt * 20; u.up = Math.abs(Math.sin(t.t * 14)) * 2; if (Math.random() < dt * 30) chips(u.x + rnd(-12, 12), u.y + 4, dirt(), 1, 60);
    for (const m of strikers()) { const d = far(m, u); if (d < t.r + m.k.size && d > 13) { m.think = 0.1; walk(m, (u.x - m.x) / d * (m.k.king ? 14 : 62) * dt, (u.y - m.y) / d * (m.k.king ? 14 : 62) * dt); } }
    if ((t.next -= dt) <= 0) {
      t.next += 0.25; const k = 1 + t.more * 0.35 * t.n++; let hit = 0;
      for (const m of foes()) if (far(m, u) < 19 + m.k.size) { hit++; hurtMon(m, t.dmg * k * (t.grind ? t.grind.mon : 1)); if (m.k !== GRUB && m.k !== JAIL) { m.flat = 0.3; if (t.slow) { m.lame = t.slow.sec; m.limp = t.slow.slow; } } }
      if (t.grind) for (const i of ores()) if (far(midOf(i), u) < t.r) { hit++; hitTile(i, t.dmg * k * t.grind.ore); }
      if (hit) play('flat');
    }
    if (t.t >= t.dur) land();
    return;
  }
  /* 커다란 맷돌이 굴을 한 바퀴 돈다(초월) */
  if (t.kind === 'lap') {
    const p = t.list[0], q = Math.min(1, t.t * 4); t.spin += dt * 13; u.size = t.size0 * (1 + 1.5 * q);
    if (p) {
      const dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy), v = 300 * dt; if (Math.abs(dx) > 1) u.face = Math.sign(dx); u.up = Math.abs(Math.sin(t.t * 11)) * 3;
      if (d > v) { u.x += dx / d * v; u.y += dy / d * v; } else { u.x = p.x; u.y = p.y; t.list.shift(); thud(0.8); play('slam'); }
      if (Math.random() < dt * 60) chips(u.x + rnd(-14, 14), u.y + 5, dirt(), 1, 80);
      for (const m of foes()) if (!t.hit.has(m) && far(m, u) < 23 + m.k.size) { t.hit.add(m); flatten(m, t.dmg, t); }
      for (let i = 0; i < N; i++) if ((run.kind[i] === ORE || run.kind[i] === ROCK) && !t.hit.has(i) && far(midOf(i), u) < 25) { t.hit.add(i); hitTile(i, run.kind[i] === ROCK ? 9999 : run.max[i] * t.ore); }
      return;
    }
    u.size = t.size0; land(); chips(u.x, u.y, dirt(), 16, 110); if (solid(Math.floor(u.x / T), Math.floor(u.y / T))) leap(u, beside(u, u), null);
    return;
  }
  if (t.kind === 'dragon') return soarBy(t, dt, was);
  /* 기사 투구: 곧게 달리며 차례로 꿰뚫는다 */
  if (t.kind === 'charge') {
    if (t.t < 0) return;
    t.pos = Math.min(t.len, t.pos + 300 * dt); u.x = t.x0 + Math.cos(t.a) * t.pos; u.y = t.y0 + Math.sin(t.a) * t.pos; u.up = Math.abs(Math.sin(t.t * 20)) * 2.6;
    const i = cellOf(u), tip = { x: u.x + Math.cos(t.a) * 9, y: u.y + Math.sin(t.a) * 9 };
    if (Math.random() < dt * 40) chips(u.x, u.y + 3, dirt(), 1, 50);
    if (run.kind[i] === ROCK) hitTile(i, 9999);
    else if (run.kind[i] === ORE && !t.hit.has(i)) { t.hit.add(i); hitTile(i, t.dmg * t.ore); }
    for (const m of foes()) if (!t.hit.has(m) && far(m, tip) < 12 + m.k.size) {
      t.hit.add(m); hurtMon(m, t.dmg * t.mon, u); m.kt = 0; if (t.thick) guard(u, u.max * t.thick.part, t.thick.sec); if (m.k !== GRUB) m.flat = m.k.king ? 0.5 : 0.9;
      const q = reachOf(m); ring(q.x, q.y, 13, PAPER, 0.22); play('pierce');
    }
    if (t.pos >= t.len && t.again) { Object.assign(t, { x0: u.x, y0: u.y, a: t.a + Math.PI, pos: 0, dmg: t.dmg * t.again, again: 0 }); t.hit.clear(); if (Math.abs(Math.cos(t.a)) > 0.15) u.face = Math.sign(Math.cos(t.a)); play('charge'); }   /* 돌아서서 한 번 더(갈래) */
    else if (t.pos >= t.len) { land(); if (solid(cellOf(u) % W, cellOf(u) / W | 0)) leap(u, beside(u, u), null); }
    return;
  }
  /* 드릴 */
  if (t.back !== undefined) { go(t.x1, t.y1, t.x0, t.y0, (t.t - t.back) / HOME); if (t.t >= t.back + HOME) land(); return; }
  if (t.t < 0.2) return go(t.fx, t.fy, t.across ? t.pos : (t.k + 0.5) * T, t.across ? (t.k + 0.5) * T : t.pos, t.t / 0.2);
  t.pos += t.way * (t.pace || 210) * dt; u.up = 0; u.turn += dt * 12;
  u.x = t.across ? t.pos : (t.k + 0.5) * T; u.y = t.across ? (t.k + 0.5) * T : t.pos;
  if (t.across) u.face = t.way;
  if (t.pos < T || t.pos > t.len - T) {
    u.x = clamp(u.x, T, (W - 1) * T); u.y = clamp(u.y, T, (H - 1) * T);
    if (t.rail && !run.rails.some(o => o.across === t.across && o.k === t.k)) run.rails.push({ across: t.across, k: t.k, way: t.way, t: t.rail.sec, dur: t.rail.sec, fast: t.rail.fast });
    unload(t);
    if (t.again) { t.way *= -1; t.pos = clamp(t.pos, T, t.len - T); t.dmg *= t.again; t.again = 0; t.hit.clear(); play('drill'); return; }
    if (t.queue.length) { Object.assign(t, laneFrom(u, t.queue.shift()), { t: 0 }); t.hit.clear(); play('drill'); return; }
    if (t.wide) u.size = t.size0; t.back = t.t; t.x1 = u.x; t.y1 = u.y; return;
  }
  const j = Math.floor(t.pos / T);
  if (!t.hit.has(j)) { t.hit.add(j); for (let k = t.k - (t.wide ? 1 : 0); k <= t.k + (t.wide ? 1 : 0); k++) if (k > 0 && k < (t.across ? H : W) - 1) hitTile(t.across ? k * W + j : j * W + k, t.dmg * TILE); }
  for (const m of foes()) if (!t.hit.has(m) && (t.wide ? Math.abs(t.across ? m.x - u.x : m.y - u.y) < 12 + m.k.size && Math.abs(t.across ? m.y - u.y : m.x - u.x) < 25 + m.k.size : far(m, u) < 13 + m.k.size)) {
    t.hit.add(m); hurtMon(m, t.dmg * (t.push ? t.push.pow : 1));
    if (t.push && m.hp > 0 && !m.k.king && m.k !== GRUB && m.k !== JAIL && !m.fling) { quit(m); t.load.push(m); }
  }
  for (const m of t.load) { m.x = u.x + (t.across ? t.way * 11 : 0); m.y = u.y + (t.across ? 0 : t.way * 11); m.daze = 0.3; m.path = []; }   /* 벽까지 밀고 간다(갈래) */
  chips(u.x, u.y, [run.th.edge, run.th.rock], 1, 70);
}
/* why: down 모두 쓰러졌다, dawn 날이 밝았다, out 스스로 나왔다 */
function over(win, why = '') {
  if (run.dive) { run.after = run.heroes.map(u => ({ id: u.id, hp: u.down ? 0 : clamp(u.hp / u.max, 0, 1), wait: clamp(u.cool / u.full, 0, 1) })); if (run.hatch) run.hatch.open = 0; run.falls = []; }
  run.end = { win, why, t: run.tale ? 99 : win ? 2 : 1.9, past: 0, lost: [] }; run.focus = run.beam = run.hint = null; run.notes = [];
  if (win) run.slow = 0.45;   // 마지막 한 대가 들어가는 순간 시간이 늦어진다
  /* 폭탄이나 드릴이 떠 있던 중이면 제자리로 돌려놓는다 */
  for (const t of run.trips) Object.assign(t.u, { x: (t.from || t).x ?? t.x0, y: (t.from || t).y ?? t.y0, up: 0, trip: false, size: t.size0 ?? t.u.size });
  Object.assign(run, { marks: [], pull: null, drag: null, pops: [] }); for (const u of run.heroes) Object.assign(u, { vow: null, want: 0, tired: 0 });
  run.trips = []; run.scraps = []; run.again = []; for (const k of ['balls', 'globs', 'webs', 'blazes', 'wisps', 'echoes', 'flung', 'tosses', 'pyres', 'rails', 'blades', 'riders', 'ghosts', 'cuts', 'spears', 'sweeps']) run[k] = [];
  run.burns.clear(); run.decoy = run.twist = run.shears = run.storm = null; for (const k of ['still', 'stop', 'ward', 'safe', 'brawl', 'quick', 'thaw', 'jump']) run[k] = 0;
  for (const u of run.heroes) { u.away = 0; u.queue = []; u.last = 0; if (u.tall > 0) { u.tall = 0; u.size = u.size0; } Object.assign(u, { pep: 0, brawn: 0, shell: 0, drip: null, store: null }); }
  for (const m of run.mon) if (m.k === JAIL) { chips(m.x, m.y - 18 - m.up, [INK, '#9aa7af'], 10, 90); unlock(m); }
  run.mon = run.mon.filter(m => m.k !== JAIL);
  if (win) for (const u of run.heroes) u.joy = 99;
  const dawn = why === 'dawn' || why === 'tale';
  say(win ? '해냈다' : dawn ? '날이 밝았다' : '모두 쓰러졌다');
  play(win ? run.dive || run.slip ? 'cheer' : 'win' : dawn ? 'crow' : 'over');
}
/* 주전자가 던진 보리차가 동료에게 닿으면 체력이 찬다 */
function cure(s, dt) {
  const p = s.pal, dx = p.x - s.x, dy = p.y - 8 - s.y, d = Math.hypot(dx, dy), v = 150 * dt;
  if (d > v) { s.x += dx / d * v; s.y += dy / d * v; return; }
  s.done = true;
  if (p.down) return;
  p.hp = Math.min(p.max, p.hp + s.heal);
  steam(p);
}
/* 맷돌이 깔고 지나간다 */
function flatten(m, dmg, t) { hurtMon(m, dmg); if (m.k !== GRUB && m.k !== JAIL) m.flat = m.k.king ? 0.7 : 1.5; m.path = []; if (t.slow) { m.lame = t.slow.sec + (m.k.king ? 0.7 : 1.5); m.limp = t.slow.slow; } play('flat'); }
/* 드릴이 밀고 온 몬스터를 벽 앞에 내려놓는다 */
function unload(t) {
  for (const m of t.load) { if (m.hp <= 0) continue; const p = beside(t.u, { x: m.x, y: m.y }); m.x = p.x + rnd(-2, 2); m.y = p.y + rnd(-2, 2); m.daze = t.push.daze; m.think = 0; chips(m.x, m.y, dirt(), 5, 90); }
  if (t.load.length) { ring(t.u.x, t.u.y, 24, PAPER, 0.3); thud(0.5); play('slam'); }
  t.load = [];
}
/* 갈래가 있는 폭탄과 초월. 없앤 광물과 몬스터의 수를 세어 다시 채운다 */
function burstOf(b) {
  const { u } = b, p = { x: b.x1, y: b.y1 }, hunt = bud(u, 1), fire = bud(u, 0), again = bud(u, 2), many = bud(u, 3), oreBy = b.dmg * TILE * (hunt ? hunt.ore : 1), monBy = b.dmg * (hunt ? hunt.mon : 1), tally = { n: 0 };
  const count = f => { const o = ores().length, m = foes().length; f(); tally.n += Math.max(0, o - ores().length) + Math.max(0, m - foes().length); if (again && tally.n >= again.n && !tally.done) { tally.done = true; u.cool = 0.0001; ring(u.x, u.y, 22, FIRE, 0.5); play('full'); } };
  if (b.all) {
    /* 가운데에서 시작해 바깥으로 터져 나간다 */
    for (let i = 0; i < N; i++) if (run.kind[i] === ORE || run.kind[i] === ROCK) { const q = midOf(i); later(far(q, p) / 420, () => { if (run.kind[i] === ROCK) hitTile(i, 9999); else if (run.kind[i] === ORE) { hitTile(i, run.max[i] * b.all.ore); if (Math.random() < 0.5) run.rings.push({ x: q.x, y: q.y, r: 17, burst: true, dur: 0.26, t: 0 }); } }); }
    for (const m of foes()) later(far(m, p) / 420, () => { if (m.hp > 0) hurtMon(m, b.dmg * b.all.mon, { ...p }); });
    for (let n = 0; n < 3; n++) run.rings.push({ x: p.x, y: p.y, r: 60 + n * 46, burst: true, dur: 0.4 + n * 0.08, t: -n * 0.25 });
    chips(p.x, p.y, [PAPER, GOLD, RED, u.skin.col, INK], 46, 220); thud(1); play('boom'); play('rumble');
    return;
  }
  if (many) {
    /* 작은 폭탄들이 가까운 광물이나 몬스터에게 흩어진다 */
    const vein = ores().map(i => ({ i, ...midOf(i) })), live = foes(), list = (hunt ? [live, vein] : [[...vein, ...live]]).flatMap(a => a.filter(o => far(o, p) < many.wide).sort((x, y) => far(x, p) - far(y, p))).slice(0, many.n);
    for (let n = list.length; n < Math.min(3, many.n); n++) list.push({ x: p.x + rnd(-20, 20), y: p.y + rnd(-20, 20) });
    list.forEach((o, n) => toss(p.x, p.y - 4, o.x, o.y, 0.24 + n * 0.03, 'bomb', () => {
      const q = o.i === undefined ? { x: o.x, y: o.y } : o;
      count(() => { if (o.i !== undefined) hitTile(o.i, oreBy * many.ore); for (const m of foes()) if (far(m, q) < 13 + m.k.size) hurtMon(m, monBy * many.mon, { ...q }); });
      run.rings.push({ x: q.x, y: q.y, r: 17, burst: true, dur: 0.26, t: 0 }); chips(q.x, q.y, [PAPER, GOLD, INK], 8, 100); if (fire) kindle(q.x, q.y, fire.r * 0.55, fire.sec, b.dmg * fire.pow * 0.4); play('boom', 1);
    }));
    chips(p.x, p.y, [PAPER, GOLD, u.skin.col], 12, 110); play('fuse');
    return;
  }
  count(() => { blast(b, oreBy, monBy); });
  if (fire) kindle(p.x, p.y, fire.r, fire.sec, b.dmg * fire.pow);
}
function boom(b) { if (b.all || b.u.buds?.some(Boolean)) burstOf(b); else blast(b, b.dmg * TILE, b.dmg); }
function blast(b, oreBy, monBy) {
  const c0 = Math.floor(b.x1 / T), r0 = Math.floor(b.y1 / T);
  for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) if (at(c, r) !== BED) hitTile(r * W + c, oreBy);
  for (const m of foes()) if (Math.hypot(m.x - b.x1, m.y - b.y1) < 26 + m.k.size / 2) hurtMon(m, monBy, { x: b.x1, y: b.y1 });
  chips(b.x1, b.y1, [PAPER, GOLD, b.u.skin.col, INK], 26, 130);
  run.rings.push({ x: b.x1, y: b.y1, r: 36, burst: true, dur: 0.34, t: 0 });
  thud(0.7);
  play('boom');
}
/* 다섯 층마다 굴이 넓어진다. 처음에는 바로 앞 굴만 한 자리만 트여 있다가, 둘레의 바위가 우르르 무너지며 화면이 뒤로 물러난다 */
const WIDE = 1.15;
function widen(w, h) {
  const x = (W - w) / 2, y = (H - h) / 2, gone = new Float32Array(N).fill(-1);
  for (let i = 0; i < N; i++) {
    const c = i % W, r = i / W | 0, out = Math.max(x + 0.9 - c, c - (W - 1.9 - x), y + 0.9 - r, r - (H - 1.9 - y));
    if (c > 0 && r > 0 && c < W - 1 && r < H - 1 && out > 0) gone[i] = 0.28 + out * 0.13 + spot(c, r, 260) * 0.3;
  }
  const lid = canvas(win.cv.width, win.cv.height), g = lid.getContext('2d'), z = win.k * win.d;
  g.scale(z, z); g.translate(win.x, win.y); drawRock(g, run.th, [-win.x, -win.y, win.w, win.h]);
  run.wide = { t: 0, z: Math.min(win.w * win.k / ((w - 1) * T), win.room / ((h - 1.25) * T)) / win.k, gone, lid };
}
function spread(dt) {
  const o = run.wide, was = o.t;
  o.t += dt;
  if (!was) thud(1);
  for (let i = 0; i < N; i++) if (o.gone[i] > was && o.gone[i] <= o.t) { const p = midOf(i); chips(p.x, p.y, [run.th.rock, run.th.edge, run.th.face], 7, 80); play('crash'); }
  if (o.t >= WIDE) { run.wide = null; for (const u of run.heroes) u.joy = 0.6; play('open'); }
}
const RIFT = 1.1;   // 땅의 금이 식을 때까지(초)
function fx(dt) {
  for (const k of ['gust', 'nap']) run[k] = Math.max(0, run[k] - dt);
  if (run.sweep && (run.sweep.t += dt / 0.5) >= 1) run.sweep = null;
  for (const o of run.rifts) o.t += dt;
  run.rifts = run.rifts.filter(o => o.t < o.grow + RIFT);
  run.badge = Math.max(0, run.badge - dt);
  for (const o of run.pops) o.t += dt / 0.7;
  run.pops = run.pops.filter(o => o.t < 1);
  for (const o of run.smites) o.t += dt / 0.5;
  run.smites = run.smites.filter(o => o.t < 1);
  for (const o of run.bolts) o.t += dt / 0.26;
  run.bolts = run.bolts.filter(o => o.t < 1);
  run.fires = run.fires.filter(f => f.t < 0.95);
  for (const o of run.halves) o.t += dt / 0.8;
  run.halves = run.halves.filter(o => o.t < 1);
  for (const o of run.falls) o.t += dt / 0.36;
  run.falls = run.falls.filter(o => o.t < 1);
  let set = false;
  for (let i = 0; i < N; i++) {
    if (run.jolt[i] > 0) run.jolt[i] -= dt;
    /* 한동안 안 맞은 광물은 한 번에 하나씩 굴 그림에 다시 박는다 */
    if (run.loose[i] > 0 && (run.loose[i] -= dt) <= 0 && run.kind[i] === ORE) { if (set) run.loose[i] = 0.001; else { set = true; repaint(i); } }
  }
  for (const b of run.bits) {
    b.life -= dt; b.a += b.va * dt;
    if (b.up) { b.z += b.vz * dt; continue; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 260 * dt;
    if (b.z < 0) { b.z = 0; b.vx *= 0.6; b.vy *= 0.6; b.vz *= -0.3; b.va *= 0.4; }
  }
  run.bits = run.bits.filter(b => b.life > 0);
  for (const n of run.notes) n.t += dt;
  run.notes = run.notes.filter(n => n.t < 0.9);
  for (const n of run.rings) n.t += dt / n.dur;
  run.rings = run.rings.filter(n => n.t < 1);
  for (const n of run.loot) if ((n.t += dt / 0.55) >= 1) { if (n.slot >= 0) stud(n); if (!run.toy) bump(n.to); }
  if (run.hatch) { const o = run.hatch; o.shine = Math.max(0, o.shine - dt); for (const p of o.wink) p.t += dt / 0.3; o.wink = o.wink.filter(p => p.t < 1); }
  run.loot = run.loot.filter(n => n.t < 1);
}

/* ================= 화면 맞추기 ================= */
const mapCv = main.cv;
let dpr = 1;
const size = (cv, w, h) => { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; };
/* 창 v에 cols x rows칸짜리 굴이 다 들어오는 가장 큰 배율을 고른다. 바깥 벽은 반만 보인다. top과 low는 위아래에 가려지는 높이 */
function frame(v, w, h, cols, rows, top = 0, low = 0) {
  const room = v.room = h - top - low;
  v.d = dpr; v.k = Math.min(w / ((cols - 1) * T), room / ((rows - 1.25) * T));
  v.w = w / v.k; v.h = h / v.k; v.mid = [w / 2, top + room / 2]; v.x = (v.w - cols * T) / 2; v.y = (top + room / 2) / v.k - rows * T / 2 - 1; v.roof = top / v.k - v.y; v.low = (h - low) / v.k - v.y;   // roof와 low는 위쪽 막대와 아래쪽 카드에 가리지 않는 자리의 끝
  size(v.cv, w, h);
}
const bag = { ore: { x: 0, y: 0 }, mon: { x: 0, y: 0 } }, clock = { x: 0, y: 0, w: 0 };   // 날아가는 광물과 몬스터가 닿는 자리, 시계 막대의 자리
/* 지금 굴이 위 판과 카드 사이에 다 들어오게 맞춘다 */
function lens() {
  const box = $('app').getBoundingClientRect(), rel = el => { const r = el.getBoundingClientRect(); return { x: (r.left - box.left + r.width / 2) / main.k - main.x, y: (r.top - box.top + r.height / 2) / main.k - main.y, w: r.width / main.k }; };
  frame(main, box.width, box.height, W, H, $('hud').offsetHeight, $('hand').offsetHeight);
  for (const k in bag) bag[k] = rel($('g-' + k).firstElementChild);
  const g = rel($('gauge')); Object.assign(clock, { x: g.x - g.w / 2, y: g.y, w: g.w });
}
function fit() {
  const box = $('app').getBoundingClientRect();
  if (!box.width) return;
  dpr = Math.min(3, window.devicePixelRatio || 1);
  if (mode === 'lobby') { size(sceneCv, box.width, box.height); build(box); scene(performance.now() / 1000); if (tab === 'box') { stand(); turnTo(shelf); } if (bough) { const id = bough.id; bough = null; plant(id); } return; }
  if (run) { run.wide = null; lens(); drawMap(); }
  if (run && !run.end && !paused && getComputedStyle($('turn')).display !== 'none') pause();
}

/* ================= 그리기 ================= */
/* 맞는 순간의 색. 몬스터는 먹빛이라야 몬스터로 보이므로 하얘지지 않고 잿빛으로만 밝아진다 */
const HELD = { ...FOE, eye: '#9fb0ba' };   // 시간이 멈춘 몬스터
const STRUCK = { col: '#5f6871', lit: '#a3acb4', deep: '#2f343a', eye: PAPER };
/* 글자. 오른쪽 아래로 두께가 보인다 */
function carve(g, str, x, y, px, col, deep) {
  g.font = `800 ${px}px Yeonjang,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = deep;
  for (let i = 9; i > 0; i--) g.fillText(str, x + i * px * 0.011, y + i * px * 0.018);
  g.fillStyle = col; g.fillText(str, x, y);
}
const bar = (g, b) => {
  cut(g, block(b.x - b.w / 2 - 1, b.y, b.x + b.w / 2 + 1, b.y + 3.7, 0.7), INK);
  cut(g, block(b.x - b.w / 2, b.y + 1, b.x - b.w / 2 + Math.max(0.6, b.w * b.rate), b.y + 2.7), b.col);
};
/* 막대를 화면 안에 두고, 이미 놓인 막대와 겹치면 그 위로 비켜 쌓는다 */
function rack(bars, x, y, w, rate, col) {
  const b = { x: clamp(x, w / 2 + 3 - win.x, win.w - win.x - w / 2 - 3), y: Math.max(win.roof + 1.5, y), w, rate, col };
  for (let n = 0; n < 6; n++) {
    const o = bars.find(o => Math.abs(o.x - b.x) < (o.w + w) / 2 + 3 && Math.abs(o.y - b.y) < 4.6);
    if (!o) break;
    b.y = o.y - 4.7 > win.roof + 1 ? o.y - 4.7 : o.y + 4.7 * (n + 1);
  }
  bars.push(b);
}

/* 연장이 지금 어떤 자세인지. 맞는 순간(q=0) 앞으로 확 쏠렸다가 다시 쳐든다 */
function poseOf(u) {
  const act = TOOLS[u.id].act, dig = u.act === 'dig', how = dig && (act === 'aim' || act === 'wave') ? 'bump' : act, end = run.end, won = end?.win;
  const p = { x: u.x, y: u.y + 5, up: u.up, tilt: 0, sx: 1, sy: 1 }, s = { ...(u.flash > 0 ? u.hurt : u.skin), flip: u.face < 0, turn: u.turn, pull: 0 };
  const w = Math.min(1, u.work * 5), full = dig ? paceOf(u) : u.h.gap, long = Math.min(0.42, full), q = w > 0 ? clamp((full - u.swing) / long, 0, 1) : 1, hit = w > 0 ? (1 - q) ** 2 : 0;
  let along = 0;
  if (w > 0 && !end) {
    if (how === 'swing') { p.tilt = u.face * (hit * 1.05 - (1 - hit) * 0.36 * w); along = hit * 3; }
    if (how === 'bump') { p.tilt = u.face * hit * 0.32; along = hit * 6.5 - (1 - hit) * 1.4 * w; }
    if (how === 'aim') { s.pull = w * q; along = -hit * 2.4; }
    if (how === 'wave') p.tilt = u.face * Math.sin(q * Math.PI * 2) * 0.42;
    if (how === 'bore') {
      along = 2.2 * w + (calm ? 0 : Math.sin(u.t * 80) * 0.5);
      const v = Math.sin(u.aim) * w;
      p.tilt = u.face * v * (v < 0 ? 0.55 : 0.8); if (v > 0) p.x -= u.face * 13 * v;
    }
  }
  p.x += Math.cos(u.aim) * along; p.y += Math.sin(u.aim) * along;
  /* 낮게 뛰고 바닥에 오래 붙어 있다. 높이 뜨면 그림자와 떨어져 붙여 놓은 그림 같아진다. 이겼을 때만 펄쩍 뛴다 */
  const hop = Math.sin(u.gait * Math.PI) ** 2;
  p.up += hop * (won ? 9 : 2.2);
  if (u.moving) p.tilt += u.face * 0.1;
  p.sy = u.moving || won ? 0.94 + hop * 0.1 : 1 + Math.sin(u.t * 2.6) * 0.012;
  if (u.spin > 0) p.tilt = u.face * (1 - u.spin / 0.42) * Math.PI * 4;
  if (u.taunt > 0) { p.sy *= 1.12; p.sx = 1.12 / p.sy; p.tilt += calm ? 0 : Math.sin(u.t * 26) * 0.05; }
  /* 잡아 끌면 반대쪽으로 몸을 젖히고 벼른다. 내려설 때는 납작해졌다가 펴진다 */
  const pull = run.pull?.u === u && run.pull.on ? [run.pull.dx * run.pull.far, run.pull.dy * run.pull.far] : u.vow;
  if (pull && !u.trip) { const l = Math.hypot(...pull) || 1, x = pull[0] / l, y = pull[1] / l, k = u.vow ? 0.8 : Math.min(1, l / 30); u.face = x < 0 ? -1 : 1; s.flip = x < 0; p.x -= x * 5 * k + (calm ? 0 : Math.sin(u.t * 60) * 0.5); p.y -= y * 4 * k; p.tilt = -x * 0.42 * k; p.sx = 1.08; p.sy = 0.88; }
  if (u.squat > 0) { const z = Math.min(1, u.squat / 0.2); p.sx *= 1 + z * 0.24; p.sy *= 1 - z * 0.26; }
  for (const t of run.trips) if (t.u === u) {
    /* 튕겨 날아갈 때는 몸 한가운데를 축으로 팽그르르 돌고, 내리찍을 때는 뒤로 한껏 젖혔다가 앞으로 내리친다 */
    if (t.kind === 'fly') { const r = 12 * CFG.size.tool * u.size; p.tilt = t.o.spin; p.x = u.x - Math.sin(p.tilt) * r; p.y = u.y + 2 + Math.cos(p.tilt) * r; p.sx = p.sy = 1.05; }
    if (t.mark !== undefined && t.t >= 0) { const z = clamp(t.t / t.dur, 0, 1); p.tilt = u.face * (z < 0.6 ? -0.75 * ease(z / 0.6) : -0.75 + 1.9 * ((z - 0.6) / 0.4) ** 2); p.sx = p.sy = 1 + Math.sin(z * Math.PI) * 0.16; }
    if (t.kind === 'bomb') { p.tilt = u.face * Math.min(1, t.t / FLY) * Math.PI * 2; if (t.t > FLY && t.t < FUSE) p.sx = p.sy = 1 + (t.t - FLY) * 0.9; if (t.t > FUSE) p.tilt = 0; if (t.t > FLY && t.t < FUSE && t.t % 0.12 < 0.06) Object.assign(s, u.hurt); }
    if (t.kind === 'roll' || t.kind === 'whirl' || t.kind === 'lap') { const r = 14 * CFG.size.tool * u.size; p.tilt = u.face * t.spin; p.x -= Math.sin(p.tilt) * r; p.y -= (1 - Math.cos(p.tilt)) * r; }
    if (t.kind === 'bore' && !t.back && t.t > 0.2) { p.sx = p.sy = 1.15; if (!t.across) { p.tilt = u.face * t.way * 1.2; p.x -= Math.sin(p.tilt) * 13.8; p.y -= (1 - Math.cos(p.tilt)) * 13.8; } }
  }
  if (u.id === 'snips') s.open = u.trip ? 0.5 : u.snap > 0 ? -0.1 : (1 - hit) * w * 0.36;   /* 가위는 벌렸다가 싹둑 다문다 */
  if (u.id === 'gong') s.hit = u.snap > 0 ? 1 : hit;
  /* 신성과 판타지 연장이 스킬을 쓰는 몸짓 */
  for (const t of run.trips) if (t.u === u && t.kind === 'dragon' && t.t >= 0) { s.awake = true; s.gape = t.gush; s.slant = 0.24; s.look = [0.7, 0.3]; p.tilt = clamp(t.vx * u.face, -90, 90) * 0.0022 * u.face; p.sx = p.sy = 1; p.up += calm ? 0 : Math.sin(u.t * 13 - 1) * 1.4; }
  if (u.id === 'staff') { s.zap = u.snap > 0 ? 1 : hit; if (u.snap > 0) p.tilt = 0; }
  for (const t of run.trips) if (t.u === u && t.kind === 'charge') p.tilt = u.face * Math.asin(Math.sin(t.a)) * 0.9;
  if (u.id === 'helm') s.long = run.trips.some(t => t.u === u && t.kind === 'charge') ? 8 : hit * 8;
  if (u.id === 'tome') s.fan = u.snap > 0 ? Math.abs(Math.sin(u.snap * 22)) : hit;
  if (u.id === 'trident' && u.snap > 0) { const z = 1 - u.snap / 0.6; p.up += z < 0.4 ? Math.sin(z / 0.4 * Math.PI) * 13 : 0; p.tilt = z < 0.4 ? 0 : Math.sin(z * 30) * 0.05 * (1 - z); }
  if (u.id === 'pan') { const z = Math.sin(clamp(u.dip / DIP, 0, 1) * Math.PI), on = run.sift?.u === u; s.puff = 11 + z * 6 + (on ? 7 : 0); s.trail = u.moving || on ? 24 : 14; p.tilt -= u.face * z * 0.16; p.up += z * 2.4; if (on && !calm) p.y += Math.sin(u.t * 44) * 0.4; }
  if (MUZZLE[u.id]) { if (w > 0 && how === 'aim') p.tilt = u.face * (Math.asin(Math.sin(u.aim)) * 0.72 * w - hit * 0.26); if (u.snap > 0) { const r = 15 * CFG.size.tool * u.size; p.tilt = u.face * (1 - u.snap / 0.5) * -Math.PI * 2; p.x -= Math.sin(p.tilt) * r; p.y -= (1 - Math.cos(p.tilt)) * r; } }
  if (u.id === 'harp' && u.blow > 0 && !u.moving) p.tilt += calm ? 0 : Math.sin(u.t * 7) * 0.13;
  if (u.air || u.id === 'grail') p.up += u.snap > 0 ? Math.sin(Math.min(1, u.snap / 0.7) * Math.PI) * 7 : 0;
  p.soar = (TOOLS[u.id].float || u.wings) && !u.down && !(end && end.why === 'dawn') ? 5 + (calm ? 0 : Math.sin(u.t * 2.7) * 1.3) : 0; p.up += p.soar;
  if (u.duck > 0) { p.x -= u.face * Math.sin(u.duck / 0.24 * Math.PI) * 6; p.tilt -= u.face * 0.3; }
  /* 끝없는 굴과 이어 내려가는 앞 층에서는 위의 문에서 하나씩 떨어져 내린다 */
  if (run.fall && run.intro < 1 && !calm) { const q = clamp((run.intro - 0.2 - run.heroes.indexOf(u) * 0.05) / 0.26, 0, 1), z = clamp((run.intro - 0.46 - run.heroes.indexOf(u) * 0.05) / 0.12, 0, 1); p.up += (1 - q * q) * 190; p.tilt += u.face * (1 - q) * 1.4; if (q >= 1) p.sy *= 1 - Math.sin(z * Math.PI) * 0.22; }
  const dawn = end && end.why === 'dawn' ? ease((1.5 - end.t) / 0.4) : 0, lie = u.down ? ease(u.fell) : dawn;
  if (lie > 0) { p.tilt = u.face * 1.42 * lie; p.up = Math.sin(lie * Math.PI) * 5; p.sx = p.sy = 1; if (u.down) Object.assign(s, u.cold); }
  const low = u.hp < u.max * 0.35 && !won;
  s.look = [u.eye[0] * u.face, u.eye[1]];
  s.lid = u.blink < 0 ? 1 : low ? 0.34 : 0;
  s.slant = u.rush > 0 || u.taunt > 0 || u.trip || (u.foe && u.act === 'hit' && w > 0) ? 0.34 : low ? -0.24 : 0;
  if (u.joy > 0 && !lie) s.joy = true;   // 해냈을 때는 웃는다
  if (u.jail) { s.slant = -0.3; s.lid = 0; p.tilt += calm ? 0 : Math.sin(run.clock * 60) * u.jail.jolt * 0.5; }
  if (able(u) && u.cool <= 0 && !run.toy && !end) s.fire = calm ? 1 : 1 + u.t;   // 스킬을 쓸 수 있을 때만 눈에 파란 불이 붙는다
  s.form = u.form; s.t = calm ? 0.7 : u.t; s.wind = u.wind;
  s.still = lie > 0.4;   // 쓰러지거나 날이 밝으면 도깨비가 떠나 그냥 연장이 된다
  p.s = s;
  return p;
}
const showing = u => u.away <= 0 && !(u.sunk >= 1);
/* 둘러선 별과 기차와 보물 상자. 연장과 몬스터 사이에 앞뒤 차례대로 선다 */
const upOf = o => Math.max(0, Math.min(1, o.t / 0.2, (o.dur - o.t) / 0.12));
const carts = () => [
  ...run.forts.flatMap(o => { const q = upOf(o); return rimsAt(o.x, o.y + 4, o.r, calm ? 0.2 : o.t + 0.2).map(([x, y, k, a]) => ({ y: y - 5, p: { up: 0 }, c: g => cut(g, blob(x + 2, y + 1.4, 6 * k, 8, 0.2, 0.42), DIM), f: g => { g.globalAlpha = Math.min(1, q * 1.6); drawStarlet(g, x, y - 7 * k - (1 - q) * 20, k * (0.6 + q * 0.4), a, o.skin); g.globalAlpha = 1; } })); }),
  ...run.rims.map(o => ({ y: o.y, p: { up: 0 }, c: g => cut(g, blob(o.x + 2, o.y + 5.4, 6 * o.k, 8, 0.2, 0.42), DIM), f: g => drawStarlet(g, o.x, o.y + 4 - 7 * o.k - Math.abs(Math.sin(o.t * 12)) * 3, o.k, o.turn, o.skin) })),
  ...(run.train?.gone ? [{ y: run.train.y + 5, p: { up: 0 }, f: g => drawTrain(g, run.train.x, run.train.y, run.train.way, calm ? 0.3 : run.clock, run.train.skin) }] : []),
  ...(run.star ? [{ y: run.star.y + run.star.R * 0.5, p: { up: 0 }, f: g => drawRoller(g, run.star.x, run.star.y, run.star.R, run.star.turn, run.star.skin) }] : []),
  ...run.chests.map(o => { const q = Math.min(1, o.t / 0.16), out = clamp((o.dur - o.t) / 0.22, 0, 1), pop = q < 1 ? q : 1 + Math.sin(Math.min(1, (o.t - 0.16) / 0.18) * Math.PI) * 0.12, k = CFG.size.tool * 1.06 * out; return { y: o.y - 4, p: { up: 0 }, c: g => cut(g, blob(o.x + 4, o.y + 1, (o.big ? 19 : 13) * k * q, 10, 0.2, 0.4), DIM), f: g => { g.save(); g.translate(o.x + (o.t > 0.2 && o.t < LIFT && !calm ? Math.sin(o.t * 90) : 0), o.y + (1 - q) * 9); g.scale(k * (2 - pop), k * pop); drawChest(g, ease((o.t - LIFT) / 0.14), o.big, clamp((o.t - LIFT) / 0.2, 0, 1) * (1 - clamp((o.t - LIFT - 0.3) / 0.4, 0, 1))); g.restore(); } }; }),
];
/* 열린 문으로 떨어지는 연장. 문의 앞턱 아래는 보이지 않는다 */
function sink(g, u, p) {
  const o = run.hatch || run.end.well, { w, h } = run.hatch ? hatchOf(o.need) : o;
  g.save(); g.beginPath(); g.rect(o.x - w, -win.y - 40, w * 2, o.y + h + win.y + 40); g.clip(); drawHero(g, u, { ...p, y: p.y + u.sunk * u.sunk * 40 }); g.restore();
}
const veiled = u => run.hide > 0 && !u.down && !run.end;   // 갓이 감춘 연장
const swell = () => 1 + dusky() * 0.2;   // 도깨비의 힘을 받은 만큼 커 보인다
function castHero(g, u, p) {
  const k = CFG.size.tool * u.size * swell();
  if (veiled(u) || u.sunk > 0) return;
  g.save(); g.translate(p.x + p.up * SUN[0], p.y + p.up * SUN[1]); g.scale(k, k * p.sy);
  castTool(g, u.id, { ...p.s, tilt: p.tilt }, DIM);
  g.restore();
  if (!u.down && p.up - p.soar < 6) cut(g, TREAD, DIM, p.x, p.y, k * (p.soar ? 0.8 : 1));
}
/* 돋아난 날개와 머리에 올라탄 연장(카드) */
const RIDE = 0.6;   // 올라탄 연장의 크기
function plume(g, s) { const w = { ...inks(PAPER, run.th), t: s.t }; g.save(); g.translate(0, 1); g.scale(0.94, 0.94); for (const l of feathers(w, WINGS)) paint(g, l, w, c => c); g.restore(); }
function mount(g, u, s) { g.save(); g.translate(0, headOf(u.id, u.form) + 2); g.scale(RIDE, RIDE); drawTool(g, u.rider.id, { ...u.rider.skin, form: u.form, look: s.look, lid: s.lid, t: s.t + 1.3, slant: s.slant, joy: s.joy, still: s.still }); g.restore(); }
function drawHero(g, u, p) {
  const k = CFG.size.tool * u.size * swell();
  g.save(); g.translate(p.x, p.y - p.up); g.rotate(p.tilt); g.scale(k * p.sx * (p.s.flip ? -1 : 1), k * p.sy);
  if (veiled(u)) { g.globalAlpha = 0.2; drawTool(g, u.id, { ...p.s, fire: 0 }); g.globalAlpha = run.hide < 0.7 && !calm && run.hide % 0.2 < 0.1 ? 0.4 : 1; drawVeil(g, u.id, u.form); } else { if (u.wings) plume(g, p.s); drawTool(g, u.id, p.s); if (u.rider) mount(g, u, p.s); }
  g.restore();
  /* 신이 난 연장은 머리 위에서 상모를 돌린다 */
  if (run.zest > 0 && here(u) && !run.end) { const a = calm ? 0.6 : run.clock * 13 + u.x, y = p.y - p.up + u.top * k * p.sy - 4, q = Math.min(1, run.zest * 4); cut(g, halo(p.x, y, 11.5 * q, 4.2 * q, 1.7, 13, a, a + 4.3), PAPER); cut(g, halo(p.x, y, 11.5 * q, 4.2 * q, 2.4, 3, a + 4.3, a + 4.9), FIVE[Math.round(u.x) % 3]); }
  if (u.halo && !u.down) drawHalo(g, p.x, p.y - p.up + u.top * k * p.sy - (TOOLS[u.id].float ? 0 : 3), 0.95, calm ? 0 : run.clock + u.x);
  /* 낫이 도는 자국 */
  if (u.spin > 0) for (let n = 0; n < 3; n++) {
    const a = u.face * (1 - u.spin / 0.42) * Math.PI * 4 + n * 2.1, pts = [], r = u.sweep || 25;
    for (let j = 0; j <= 5; j++) pts.push(p.x + Math.cos(a - j * 0.26 * u.face) * r, p.y - 5 + Math.sin(a - j * 0.26 * u.face) * r * SQUASH);
    for (let j = 4; j > 0; j--) pts.push(p.x + Math.cos(a - j * 0.26 * u.face) * (r - 5.5), p.y - 5 + Math.sin(a - j * 0.26 * u.face) * (r - 5.5) * SQUASH);
    cut(g, pts, n % 2 ? u.skin.lit : PAPER);
  }
  if (run.cards || u.down || run.end) return;
  /* 성장 나무의 갈래가 씌운 것들 */
  const t = calm ? 0 : run.clock, y = p.y - p.up + 1;
  if (run.safe > 0) drawShell(g, p.x, y, 15 * k, -u.top * k + 5, GOLD, Math.min(1, run.safe * 2), t);
  else if (u.shell > 0) drawShell(g, p.x, y, 14 * k, -u.top * k + 3, SHEET, Math.min(1, u.shell / (u.max * 0.3)), t);
  else if (run.ward > 0 && here(u)) drawShell(g, p.x, y, 14 * k, -u.top * k + 3, u.skin.lit, Math.min(0.5, run.ward), t);
  if (u.block > 0) drawWards(g, p.x, y + u.top * k * 0.55, u.block, t + u.x);
  if (u.sharp && u.cool <= 0) drawGlint(g, p.x + 9 * k, y + u.top * k * 0.8, 5 + Math.sin(t * 7) * 1.4, GOLD);
}
/* 나뉘어 나간 연장의 그림자. 날아가서 한두 바퀴 베고 사라진다 */
function drawGhost(g, o) {
  if (o.t < 0) return;
  const q = clamp(o.t / o.dur, 0, 1), k = CFG.size.tool, x = o.x0 + (o.x1 - o.x0) * q, y = o.y0 + (o.y1 - o.y0) * q, up = Math.sin(q * Math.PI) * 20, on = o.t - o.dur, turn = on > 0 ? on % 0.42 / 0.42 * Math.PI * 4 : 0;
  g.save(); g.globalAlpha = 0.66 * Math.min(1, (o.dur + o.stay - o.t) * 6); g.translate(x, y + 5 - up); g.rotate(o.face * turn); g.scale(k * o.face, k); drawTool(g, o.id, { ...o.skin, form: o.form, look: [0.6, 0.2], slant: 0.34, t: o.t }); g.restore();
  if (on > 0) for (let n = 0; n < 2; n++) cut(g, arc(x, y, 25, 25 * SQUASH, 5, 7, o.face * turn + n * 3.1 - 1.3, o.face * turn + n * 3.1), n ? o.skin.lit : PAPER);
}
/* 몬스터의 자리와 상태. 구멍에서는 커지며 튀어 오른다 */
function stateOf(m) {
  if (m.k === GRUB || m.k.gulp) return { up: 0, s: wormOf(m) };
  if (m.k === JAIL) return { id: 'spider', k: JAWS, x: m.x, y: m.y + 5, up: m.up, s: { bars: m.bars, left: leftOf(m), open: m.open, look: m.u ? [clamp((m.u.x - m.x) / 8, -1, 1), 0.9] : [Math.sin(m.t * 5), 0.2], cold: run.frozen > 0, lit: m.flash > 0 } };
  const out = m.rise > 0 ? 1 - m.rise / RISE : 1, k = CFG.size.bug * (m.k.king ? 1.12 : 1) * (0.5 + 0.5 * ease(out * 1.6)), z = m.lunge > 0 ? Math.sin(m.lunge / 0.18 * Math.PI) * 6 : 0;
  return { id: m.k.id, k, x: m.x + Math.cos(m.aim) * z, y: m.y + Math.sin(m.aim) * z + 4, up: m.up + (m.fly && m.flat <= 0 && !(m.doze > 0) ? 11 + Math.sin(m.t * 5) * 1.6 : 0) * out + Math.sin(out * Math.PI) * (m.k.king ? 5 : 17), s: { ...(m.pet ? TAMED : m.flash > 0 ? STRUCK : run.frozen > 0 ? COLD : run.stop > 0 ? HELD : FOE), turn: m.turn, run: m.run, bite: m.lunge > 0 ? 0.2 : 0.6 + Math.sin(m.t * 5) * 0.4, ...moodOf(m), ...(m.doze > 0 ? { bite: 0.1, eye: FOE.shade } : null) } };
}
/* 별난 몬스터의 지금 모습. 무엇을 하는 중인지 몸에 드러난다 */
function moodOf(m) {
  const t = calm ? 0 : m.t;
  if (m.st === 'swell') return { big: ease(m.lit), hot: Math.min(1, 0.25 + m.lit * (calm ? 0.8 : 0.6 + Math.sin(m.lit * m.lit * 46) * 0.4)), t };
  if (m.fire || m.sip > 0) return { fire: !!m.fire || m.sip > m.k.sip * 0.5 };
  return { t, dance: m.dance || 0, gape: m.gape || 0, split: m.split || 0, ...(m.st === 'aim' || m.st === 'rush' ? { bite: 1 } : null) };
}
/* 밤벌레의 지금 모습 */
function wormOf(m) {
  const cold = run.frozen > 0, s = { flip: m.face < 0, open: m.open, fat: m.fed / (m.k.gulp?.bites || GRUB.bites), sway: calm || cold ? 0 : Math.sin(run.clock * 3.4 + m.wob) * 0.7, rise: 1 };
  if (m.st === 'warn') s.rise = 0;
  if (m.st === 'gone') s.rise = Math.max(0, 1 - m.t / 0.28);
  if (m.st === 'rise') { const z = clamp(m.t / 0.18, 0, 1); s.rise = z < 1 ? z * 1.12 : 1; }
  if (m.st === 'flee') s.rise = Math.max(0, 1 - m.t / 0.28);
  if (run.clock - m.chew < 0.42) s.sway += Math.sin((run.clock - m.chew) * 38) * 0.5;
  if (m.jolt > 0) s.dizzy = true;
  return s;
}
function drawWorm(g, m, s) {
  if (m.st === 'warn' || (m.k.gulp && s.rise <= 0)) return;
  const chew = clamp(1 - (run.clock - m.chew) / 0.3, 0, 1), hit = m.jolt / 0.16, k = CFG.size.bug * 0.98 * (m.k.gulp ? BIG : 1), ink = m.pet ? run.pale || (run.pale = palePeel(run.th)) : run.husk || (run.husk = grubInk(run.th));
  g.save(); g.translate(m.x + (calm ? 0 : Math.sin(run.clock * 90) * hit * 1.4), m.y); g.scale(k * (1 + chew * 0.16 + hit * 0.14), k * (1 - chew * 0.14 - hit * 0.16)); (m.k.gulp ? drawGulp : drawGrub)(g, s, ink, run.th); g.restore();
  if (run.frozen > 0 && !m.pet) drawIce(g, m.x, m.y - (m.k.gulp ? 14 : 8), m.k.gulp ? 22 : 13);
}
/* 창살거미가 노리는 자리. 내려올수록 그림자가 짙어지고 붉은 테가 조여든다 */
function castJail(g, m) {
  if (m.st === 'flee') return;
  const near = m.st === 'sit' ? 1 : m.st === 'fall' ? 0.9 : clamp(m.t / JAIL.warn, 0, 0.9), y = m.y + 5;
  if (m.u && m.st === 'sit') castHero(g, m.u, poseOf(m.u));
  g.globalAlpha = 0.35 + near * 0.65; cut(g, blob(m.x + 3 * near, y + 1, 8 + near * 6, 12, 0.2, 0.42), DIM); g.globalAlpha = 1;
  if (m.st === 'sit') return;
  const r = 30 - near * 16, w = 2.2, a = blob(m.x, y, r, 14, 0.2, SQUASH), b = blob(m.x, y, r - w, 14, 0.2, SQUASH), hole = [];
  for (let i = b.length - 2; i >= 0; i -= 2) hole.push(b[i], b[i + 1]);
  if (m.t > 0) { shapes(g, [a, hole]); g.fillStyle = RED; g.fill(); }
}
function drawJailer(g, m, q) {
  const hit = calm ? 0 : Math.sin(run.clock * 90) * m.jolt * 9, squat = m.land / 0.24 * 0.1, put = f => { g.save(); g.translate(q.x + hit, q.y - q.up); g.scale(q.k * (1 + squat), q.k * (1 - squat)); f(g, q.s); g.restore(); };
  if (m.st !== 'sit') { const y = q.y - q.up - 43 * q.k; cut(g, block(q.x - 0.9, win.roof - 60, q.x + 0.9, y), 'rgba(23,25,28,.5)'); cut(g, block(q.x - 0.5, win.roof - 60, q.x + 0.5, y), PAPER); }
  put(drawJailBack);
  if (m.u && m.st === 'sit') drawHero(g, m.u, poseOf(m.u));
  put(drawJail);
}
const LINKS = [9.5, 18, 26, 33.5];
const links = (m, f) => LINKS.forEach((d, i) => { const n = LINKS.length - i, a = m.trail[Math.round(LINKS[n - 1])] || m.trail.at(-1), b = m.trail[Math.round(LINKS[n - 1]) - 4] || m.trail[0]; f(a[0], a[1] + 4, Math.atan2(b[1] - a[1], b[0] - a[0]), n); });
function castMon(g, m, q) {
  if (m.k === JAIL) return castJail(g, m);
  if (m.under || m.gem) return;
  if (m.k === GRUB || m.k.gulp) { if (m.st === 'warn' || q.s.rise <= 0) return; const k = CFG.size.bug * (m.k.gulp ? BIG : 1); g.save(); g.translate(m.x, m.y); g.scale(k, k); castGrub(g, q.s, DIM); g.restore(); return; }
  if (m.k === BOSS) links(m, (x, y, a, n) => { g.save(); g.translate(x, y); g.scale(q.k, q.k); castBug(g, 'link', { turn: a, run: m.run + n * 0.3 }, DIM); g.restore(); });
  if (m.frog > 0) return castFrog(g, m.x, m.y + 4, 1, DIM);
  if (m.mire > 0) return;
  if (m.ball && m.rise <= 0) { const p = ballAt(m); cut(g, blob(p.x + 2.4, p.y + 1.2, 10, 10, 0.2, 0.5), DIM); }
  g.save(); g.translate(q.x, q.y); g.scale(q.k, q.k); castBug(g, q.id, q.s, DIM, q.up); g.restore();
}
function drawMon(g, m, q) {
  if (m.under) return;
  if (m.gem) return walker(g, m.gem, m.x, m.y + 4, 0.86, m.run * 0.9);   // 기어가는 광물(카드)
  if (m.k === GRUB || m.k.gulp) return drawWorm(g, m, q.s);
  if (m.k === JAIL) return drawJailer(g, m, q);
  if (m.frog > 0) return drawFrog(g, m.x, m.y + 4 - m.up, 1.05, Math.cos(m.turn) < 0, m.leap > 0 ? Math.sin(m.leap / 0.26 * Math.PI) : 0, m.flash > 0);
  if (m.mire > 0) { const k = m.k.king ? 1.1 : 0.94, x = calm ? 0 : Math.sin(m.t * 26) * 0.5; return drawMire(g, m.x, m.y + 4, m.k.size + 2, run.th, () => { g.save(); g.translate(m.x + x, m.y + 3); g.scale(q.k * k, q.k * k * 0.9); drawBug(g, q.id, q.s); g.restore(); }); }
  if (m.k === BOSS) links(m, (x, y, a, n) => { g.save(); g.translate(x, y); g.scale(q.k, q.k); drawBug(g, 'link', { ...q.s, turn: a, run: m.run + n * 0.3 }); g.restore(); });
  const flat = m.flat > 0 && !m.k.king ? Math.min(1, m.flat * 6) : 0, b = m.ball && ballAt(m), rock = () => { const h = calm ? 0 : Math.sin(run.clock * 90) * m.jolt * 7; drawBall(g, b.x + h, b.y, 9.4 * Math.min(1, q.k / CFG.size.bug), b2.roll, m.turn, run.th, b2.hp / b2.max); }, b2 = m.ball;   // 깔리거나 내동댕이쳐져 납작하다
  if (b && b.y < q.y) rock();
  g.save(); g.translate(q.x + (m.st === 'swell' && !calm ? Math.sin(run.clock * 70) * m.lit * 1.1 : 0), q.y - q.up); g.scale(q.k * (1 + flat * 0.24), q.k * (1 - flat * 0.56)); drawBug(g, q.id, q.s); g.restore();
  if (b && b.y >= q.y) rock();
  if (m.load) drawLoot(g, m.load, q.x - Math.cos(m.turn) * 2, q.y - q.up - 12, calm ? 0 : m.t);
  if (m.pet) return;
  if (run.frozen > 0) drawIce(g, q.x, q.y - q.up * 0.6, m.k.size + 5);
  if (run.brawl > 0 && !run.end && m.rise <= 0) drawRage(g, q.x + 5, q.y - q.up - m.k.size - 6 - (calm ? 0 : Math.abs(Math.sin(m.t * 6)) * 2), 0.9);
  if (run.hide > 0 && !run.end && m.rise <= 0) { const x = q.x, y = q.y - q.up - m.k.size - 9 - (calm ? 0 : Math.abs(Math.sin(m.t * 4)) * 2); for (const [col, o] of [[PAPER, 0.8], [PAPER, -0.8], [INK, 0]]) for (const p of ASK) cut(g, p, col, x + o, y + o * 0.6, 1.15); }
}
/* 바위에 갇힌 연장. 캔 만큼 앞의 돌이 떨어져 나간다 */
function drawTrap(g) {
  const c = run.cage, p = midOf(c.i), rate = run.hp[c.i] / run.max[c.i], j = run.jolt[c.i];
  g.save(); g.translate(p.x, p.y + T / 2 + 4.6);
  drawCage(g, c.id, { ...c.s, look: c.eye, lid: c.t % 3.7 > 3.58 ? 1 : 0, wide: c.call ? 1.12 : 1, slant: c.call ? 0 : -0.16, t: run.clock }, run.th, rate, j > 0 && !calm ? Math.sin(j * 70) * 1.3 : 0);
  g.restore();
}
/* 바닥에 깔리는 위험. 곧 덮칠 길과 자리는 붉게 먼저 보인다 */
function drawPerils(g) {
  const t = calm ? 0 : run.clock;
  for (const w of run.webs) drawWeb(g, w.x, w.y, w.r, w.torn ? 1 - w.torn * 0.7 : ease(w.t / 0.16), w.seed);
  for (const b of run.blazes) if (b.t > 0) drawBlaze(g, b.x, b.y, Math.min(1, b.t / 0.14, (b.dur - b.t) / 0.4), t + b.seed);
  for (const m of run.mon) {
    if (m.hp <= 0) continue;
    if (m.under) { const deep = run.kind[cellOf(m)] !== FLOOR; if (!deep) drawMound(g, m.x, m.y, t, run.th, m.st === 'pop' ? 1.24 : 1); if (m.st === 'pop') drawRing(g, { x: m.x, y: m.y, r: 17, col: RED, t: 0.5 + Math.sin(t * 16) * 0.1 }); continue; }
    if (m.st === 'aim' && m.spot) drawWarn(g, m.spot.x, m.spot.y, m.spot.r, 1 - m.wait / m.k.web.wait);
    if (m.st === 'swell') drawWarn(g, m.x, m.y + 3, m.k.blast, m.lit);
    if (m.st === 'aim' && m.lane) { const o = m.lane, king = m.k.king, full = m.k.wait || m.k.rain?.wait || m.k.rush?.wait, q = Math.min(1, (full - m.wait) / 0.14); drawLane(g, o.x0 ?? m.x, o.y0 ?? m.y, o.x1 ?? o.x, o.y1 ?? o.y, king ? 11 : 9, q, t); }
  }
}
/* 곧 터지거나 덮칠 둥근 자리. 때가 될수록 안쪽이 차오른다 */
function drawWarn(g, x, y, r, q) {
  const a = blob(x, y, r, 16, 0.2, SQUASH), b = blob(x, y, r - 2, 16, 0.2, SQUASH), hole = [];
  for (let i = b.length - 2; i >= 0; i -= 2) hole.push(b[i], b[i + 1]);
  g.globalAlpha = 0.2; cut(g, a, RED); g.globalAlpha = 0.36; cut(g, blob(x, y, r * clamp(q, 0.05, 1), 16, 0.2, SQUASH), RED); g.globalAlpha = 1; shapes(g, [a, hole]); g.fillStyle = RED; g.fill();
}
/* 스킬이 닿는 칸들 */
function zone(g, [c0, r0, c1, r1], col, alpha) {
  g.beginPath();
  for (let r = Math.max(1, r0); r <= Math.min(H - 2, r1); r++) for (let c = Math.max(1, c0); c <= Math.min(W - 2, c1); c++) cellPath(g, c, r);
  g.globalAlpha = alpha; g.fillStyle = col; g.fill(); g.globalAlpha = 1;
}
function drawShot(g, s) {
  if (s.fall !== undefined) {
    if (s.fall > 0.18) return;
    const x = s.m.x + s.dx, y = s.m.y + 2, z = s.fall * 430;
    cut(g, blob(x, y, 2.6, 6, 0.2, 0.5), DIM); cut(g, nick(x, y - z, x - s.dx * 0.5, y - z - 15, 3.4), 'rgba(255,246,224,.5)'); drawBall4(g, x, y - z, 3.7);
    return;
  }
  g.save(); g.translate(s.x, s.y);
  if (s.id === 'mage') { g.rotate(s.a || 0); for (const [y, l] of [[-2.4, 7], [0, 10], [2.6, 6]]) cut(g, nick(l * 0.4, y, -l, y * 1.4, 1.6), PAPER); }
  else if (s.id === 'staff') { for (let n = 3; n > 0; n--) { g.globalAlpha = 0.75 - n * 0.2; cut(g, blob(-Math.cos(s.a || 0) * n * 3.6, -Math.sin(s.a || 0) * n * 3.6, 3 - n * 0.55, 7), '#7fe0f7'); } g.globalAlpha = 1; cut(g, blob(0, 0, 3.6, 8), '#0b5f7d'); cut(g, blob(0, 0, 2.8, 8), FIRE); cut(g, blob(-0.6, -0.7, 1.3, 6), PAPER); }
  else if (s.id === 'tome') drawPage(g, 0, 0, (s.a || 0) + s.x * 0.12 + s.y * 0.12, 0.92);
  else if (s.id === 'gun') { g.rotate(s.a || 0); cut(g, nick(-3, 0, -13, 0, 2.4), PAPER); g.scale(0.8, 0.8); PIPS.slug(g); }
  else if (s.id === 'harp') drawKnife(g, s.a || 0, 0.86);
  else if (s.id === 'archer') { for (let n = 3; n > 0; n--) { g.globalAlpha = 0.6 - n * 0.14; cut(g, blob(-Math.cos(s.a || 0) * n * 4, -Math.sin(s.a || 0) * n * 4, 2.6 + n * 0.3, 7), '#e9e2d2'); } g.globalAlpha = 1; drawBall4(g, 0, 0, 3.3); }
  else if (s.id === 'grail') { for (let n = 2; n > 0; n--) cut(g, star4(-Math.cos(s.a || 0) * n * 4, -Math.sin(s.a || 0) * n * 4, 1.7 - n * 0.4), '#ffe58c'); cut(g, star4(0, 0, 3), GOLD); cut(g, star4(0, 0, 1.6), PAPER); }
  else if (s.id === 'clock') for (let n = 0; n < 3; n++) cut(g, blob(-Math.cos(s.a || 0) * n * 3, -Math.sin(s.a || 0) * n * 3 + (n % 2 ? 1.2 : -0.8), 1.9 - n * 0.4, 5), GOLD);
  else if (s.id === 'healer') { cut(g, [-2.6, 1, -1.6, -1.8, 0.4, -5, 2.2, -1.4, 2.6, 1.2, 0.8, 3, -1.4, 2.8], TEA[1]); cut(g, [-2.6, 1, -1.6, -1.8, 0.4, -5, 0.6, 0.6, -0.6, 2.2], TEA[0]); }
  else { cut(g, blob(0, 0, 2.7, 7), run.th.face); cut(g, blob(-0.6, -0.7, 1.7, 6), run.th.edge); }
  g.restore();
}
/* 뾰족한 덩어리들이 차례로 커졌다 사라진다. 폭탄이 터질 때와 밤벌레가 터질 때 쓴다 */
const BLAST = [[1, '#17191c'], [0.8, '#e06c1e'], [0.55, GOLD], [0.3, PAPER]], SPLASH = [[1, '#8f451f'], [0.76, '#f3e2b4'], [0.46, PAPER]];
function drawRing(g, r) {
  if (r.t < 0) return;
  const q = ease(r.t);
  if (r.spark) {
    /* 세게 부딪친 자리에 튀는 별 */
    for (const [k, col] of [[1.24, INK], [1, r.col], [0.5, '#ffffff']]) { const R = r.r * k * (0.55 + q * 0.6) * (r.t > 0.5 ? 2 - r.t * 2 : 1), p = []; if (R > 0.2) { for (let i = 0; i < 10; i++) { const a = r.a + i * Math.PI / 5, l = i % 2 ? R * 0.36 : R * WOB[(i * 5) % 12]; p.push(Math.cos(a) * l, Math.sin(a) * l); } cut(g, p, col, r.x, r.y); } }
    return;
  }
  if (r.shard) {
    /* 다이아몬드가 깨지며 네 쪽으로 날아가는 파편 */
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const [w, col] of [[4.4, INK], [3, r.shard[0]], [1.3, '#ffffff']]) { const a = 3 + q * 17, b = a - 9 * (1 - r.t) - 2; cut(g, [x * a, y * a, x * b - y * w, y * b + x * w, x * (b - 3), y * (b - 3), x * b + y * w, y * b - x * w], col, r.x, r.y); }
    return;
  }
  if (r.burst) {
    const cold = r.cold, many = cold ? 16 : 18, dip = cold ? 0.5 : 0.62;
    (cold ? SPLASH : BLAST).forEach(([k, col], n) => {
      const R = r.r * k * (0.45 + q * 0.75) * (r.t > 0.55 ? 1 - (r.t - 0.55) * 1.9 : 1), p = [];
      if (R <= 0) return;
      for (let i = 0; i < many; i++) { const a = i / many * Math.PI * 2 + n * 0.3, l = R * (i % 2 ? dip : 1) * WOB[(i * 5 + n) % 12]; p.push(Math.cos(a) * l, Math.sin(a) * l * 0.86); }
      cut(g, p, col, r.x, r.y);
    });
    return;
  }
  const R = 5 + r.r * q, w = 1 + 5 * (1 - r.t), a = blob(0, 0, R, 14, 0.2, SQUASH), b = blob(0, 0, Math.max(0.1, R - w), 14, 0.2, SQUASH), hole = [];
  for (let i = b.length - 2; i >= 0; i -= 2) hole.push(b[i], b[i + 1]);
  shapes(g, [a, hole], r.x, r.y + 4); g.fillStyle = r.col; g.fill();
}
/* 덮치라고 찍은 밤벌레를 감싸는 네 귀퉁이 */
function drawMark(g, x0, y0, t, size = 11) {
  const r = size + (calm ? 0 : Math.sin(t * 9) * 0.9);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const [col, o] of [[INK, 0.9], [FIRE, 0]]) {
    const x = x0 + sx * r + o, y = y0 + sy * r + o;
    cut(g, [x, y, x - sx * 5.4, y, x - sx * 5.4, y - sy * 2.2, x - sx * 2.2, y - sy * 2.2, x - sx * 2.2, y - sy * 5.4, x, y - sy * 5.4], col);
  }
}
/* 땅에 누운 고리. q는 한 바퀴 가운데 얼마나 그리는가 */
const circlet = (g, x, y, r, w, q, col) => {
  const n = Math.max(2, Math.ceil(30 * q)), a = [], b = [];
  for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + i / n * q * Math.PI * 2, c = Math.cos(t), s = Math.sin(t) * SQUASH; a.push(c * r, s * r); b.unshift(c * (r - w), s * (r - w)); }
  cut(g, [...a, ...b], col, x, y);
};
/* 연장의 발밑. 쉬는 동안 고리가 한 바퀴를 채워 가고, 다 차면 번쩍 퍼지며 사라진다. 손에 잡혀 있으면 금빛이다 */
function footRing(g, u) {
  const held = run.pull?.u === u || u.vow, x = u.x, y = u.y + 5, r = 9.4 * Math.max(1, u.size);
  if (held) { circlet(g, x, y, r + 2.6, 2.9, 1, INK); circlet(g, x, y, r + 2, 1.7, u.tired > 0 && u.flew ? clamp(1 - u.tired / u.tired0, 0.01, 1) : 1, GOLD); }
  else if (u.tired > 0) { circlet(g, x, y, r + 0.6, 2.9, 1, 'rgba(23,25,28,.45)'); circlet(g, x, y, r, 1.7, clamp(1 - u.tired / u.tired0, 0.01, 1), u.skin.lit); }
  else if (u.zing > 0) { const q = 1 - u.zing / 0.24; circlet(g, x, y, r + q * 5, 2.4 * (1 - q), 1, PAPER); }
}
/* 튕겨 날아간 자국. 뒤로 갈수록 가늘어지는 띠다 */
function drawTail(g, t) {
  const at = [...t.o.trail, [t.u.x, t.u.y]], n = at.length;
  if (n > 2) for (const [w, col] of [[7, t.u.skin.col], [3.4, PAPER]]) {
    const a = [], b = [];
    at.forEach(([x, y], i) => { const p = at[Math.max(0, i - 1)], q = at[Math.min(n - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = w * i / (n - 1), dx = (q[1] - p[1]) / l * k, dy = (q[0] - p[0]) / l * k; a.push([x - dx, y + dy]); b.unshift([x + dx, y - dy]); });
    cut(g, [...a, ...b].flat(), col);
  }
}
/* 놓으면 날아갈 길. 처음 몇 번 튀는 데까지만 보여 준다. 그다음을 읽는 것은 사람의 몫이다 */
const SEE = { steps: 150, hits: 4 };
function drawAim(g, u, dx, dy) {
  const o = probe(u, dx, dy, SEE.steps, SEE.hits), n = o.path.length, flow = calm ? 0 : performance.now() / 22 % 8;
  for (const [i, broken] of o.tiles) if (broken) { const p = midOf(i); drawMark(g, p.x, p.y, 0, 8.6); }   // 부서질 것만 감싼다
  for (const m of o.mons) { const q = reachOf(m); drawMark(g, q.x, q.y, 0, m.k.size + 5); }
  /* 점선은 튀는 자리에서만 꺾인다 */
  const from = o.path[Math.min(9, n - 1)], line = [from, ...o.turns.filter(([x, y]) => Math.hypot(x - u.x, y - u.y) > 9 || o.turns.length > 1), o.path[n - 1]];
  g.save(); g.lineJoin = 'miter'; g.miterLimit = 3;
  for (const [w, c, dash, off] of [[5.4, INK, [9.6, 3.4], 0], [2.8, PAPER, [7, 6], -1.3]]) { g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash); g.lineDashOffset = off - flow * 13 / 8; g.beginPath(); line.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
  g.restore();
  for (const [x, y] of o.turns) for (const [r, c] of [[4.8, INK], [3.5, GOLD]]) cut(g, [x - r, y, x, y - r, x + r, y, x, y + r], c);
  if (o.stop || n < 9) return;
  /* 아직 더 날아간다는 화살촉 */
  const [x, y] = o.path[n - 1], [px, py] = o.path[n - 5], a = Math.atan2(y - py, x - px);
  g.save(); g.translate(x, y); g.rotate(a); cut(g, [9, 0, -4, -7, -1, 0, -4, 7], INK); cut(g, [6.6, 0, -2.2, -4.7, -0.1, 0, -2.2, 4.7], PAPER); g.restore();
}
/* 잇달아 캔 수만큼 불어난 값이 그 자리에서 튀어 오른다 */
function drawPop(g, n) {
  const px = 8.5 + n.many * 1.5, x = clamp(n.x, px - win.x, win.w - win.x - px), y = Math.max(win.roof + px * 0.8, n.y - 9 - ease(n.t) * 7), z = n.t < 0.16 && !calm ? 1.7 - n.t / 0.16 * 0.7 : n.t > 0.8 ? (1 - n.t) * 5 : 1;
  g.save(); g.translate(x, y); g.rotate(-0.08); g.scale(z, z); carve(g, '×' + n.many, 0, 0, px, ['#ffdc6e', GOLD, '#ff9a1f', '#ff6d2c', RED][clamp(n.many - 2, 0, 4)], INK); g.restore();
}
/* 아직 안 무너진 둘레의 바위 */
function drawLid(g, th) {
  const o = run.wide, left = cells(i => o.gone[i] > o.t);
  if (!left.length) return;
  for (const [y, col] of [[WALL, th.face], [0, '']]) {
    g.beginPath(); for (const i of left) cellPath(g, i % W, i / W | 0, 0, y);
    if (col) { g.fillStyle = col; g.fill(); continue; }
    g.save(); g.clip(); g.drawImage(o.lid, -win.x, -win.y, win.w, win.h); g.restore();
  }
}
/* 시계 막대에서 남은 시간의 끝이 어디인가. 움직이는 그림에는 막대가 그림 안에 있다 */
const tipOf = () => run.toy ? { x: 14 - win.x + (win.w - 22) * clamp(run.time / CFG.time, 0, 1), y: 7 - win.y } : { x: clock.x + clock.w * clamp(run.time / run.most, 0, 1), y: clock.y + 2 };
/* 막 캐낸 연장과 처음 만난 별난 몬스터의 이름표. TAG는 떠 있는 시간(초)이다 */
const TAG = [2.2, 3.2];
function drawName(g, u) {
  g.font = '800 10px Yeonjang,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const foe = !!u.k, name = (u.k || u.h).name, w = g.measureText(name).width / 2 + 6, q = Math.min(1, u.tag * 5, (TAG[foe ? 1 : 0] - u.tag) * 6), x = clamp(u.x, w + 3 - win.x, win.w - win.x - w - 3), y = Math.max(win.roof + 9, u.y - u.up - (foe ? u.k.size + 21 : 36));
  if (q <= 0) return;
  g.save(); g.translate(x, y); g.scale(q, q); cut(g, block(-w, -7.4, w, 8.4, 2.4), foe ? '#7d160c' : u.skin.dark || INK); cut(g, block(-w, -7.4, w, 6.8, 2.4), foe ? '#c4301f' : u.skin.col); g.fillStyle = PAPER; g.fillText(name, 0, 0.4); g.restore();
}
/* 켜진 테마의 표시. 금빛 둥근 판에 새겨 띠 위에 붙인다 */
function drawBadge(g, x, y, q) {
  if (q <= 0) return;
  g.save(); g.translate(x, y); g.scale(1.5 * q, 1.5 * q);
  if (!calm) { g.save(); g.rotate(run.clock * 0.6); for (let n = 0; n < 12; n++) { g.rotate(Math.PI / 6); cut(g, [-2.2, -22 - n % 2 * 4, 0, -11, 2.2, -22 - n % 2 * 4], '#ffe58c'); } g.restore(); }
  cut(g, blob(0, 0, 15.6, 12), INK); cut(g, blob(0, 0, 14.2, 12), GOLD); cut(g, blob(0, 0.4, 11.6, 12), look.floor); g.scale(0.92, 0.92); SMALL[run.power](g); g.restore();
}
/* 층 이름과 채워야 하는 수를 알리는 띠. 글은 층 이름뿐이고 나머지는 그림이다 */
function drawBand(g, q) {
  const l = -win.x - 2, r = win.w - win.x + 2, x = W * T / 2, y = win.mid[1] / win.k - win.y, slide = (1 - ease(q * 4)) * -win.w, list = run.rich ? [['tick', LODE.time], ['coin', '']] : [['gold', run.need.ore], ...(run.need.mon ? [['spider', run.need.mon]] : [])], k = 9.5;
  g.save(); g.translate(slide, 0);
  cut(g, block(l, y - 22, r, y + 27), run.th.face); cut(g, block(l, y - 22, r, y + 24), run.th.rock); cut(g, block(l, y - 22, r, y - 20.8), run.th.edge);
  if (run.power) drawBadge(g, x, y - 45, 1);
  carve(g, run.rich ? LODE.name : `지하 ${run.floor}층`, x, y - 7.6, 17, PAPER, run.th.face);
  g.font = `800 ${k * 1.25}px Yeonjang,sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
  const wide = list.map(([, n]) => k * 1.5 + g.measureText(n).width), signs = [...run.things.slice(0, 1).map(o => o.id), ...(run.boss ? [run.boss.id] : run.cast), ...(run.cage ? ['held'] : [])], boss = signs.length * k * 2.5, all = wide.reduce((a, b) => a + b, 0) + (wide.length - 1) * k * 1.5 + boss, fit = Math.min(1, (win.w - 14) / all); let at = x - all / 2;
  g.translate(x, y + 12); g.scale(fit, fit); g.translate(-x, -y - 12);   /* 좁은 화면에서도 한 줄에 다 들어오게 줄인다 */
  for (const id of signs) { g.save(); g.translate(at + k, y + 11.4); g.scale(1, 1); if (id !== 'held') { cut(g, blob(0, 0.6, 11.4, 12), INK); cut(g, blob(0, 0, 10.6, 12), look.floor); g.scale(0.84, 0.84); } SMALL[id](g); g.restore(); at += k * 2.5; }
  list.forEach(([icon, n], i) => { g.save(); g.translate(at + k * 0.6, y + 12); g.scale(k / 13, k / 13); SMALL[icon](g); g.restore(); g.fillStyle = PAPER; g.font = `800 ${k * 1.25}px Yeonjang,sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(n, at + k * 1.4, y + 13); at += wide[i] + k * 1.5; });
  g.restore();
}

/* 새벽빛의 앞날이 내려온 높이 */
const dawnAt = () => win.roof - 9 + ease(run.end.past / 0.7) * (win.h - win.y - win.roof + 40);
/* 맨 처음의 20초가 끝난 뒤에만 나오는 것: 바닥에 뚫린 구멍, 갇힌 셋, 셋을 구하라는 띠 */
function drawWells(g) { for (const o of run.end.lost) if (o.hole > 0) { const z = ease(o.hole) * 2.35; g.save(); g.translate(o.x, o.y - 1); g.scale(z, z * 0.86); drawPit(g, 0, 0, run.th); g.restore(); } }
const TOMB = [-15.5, 4.6, -16.4, -6, -14.6, -19, -9.4, -28.4, -1.6, -31.6, 7.4, -30, 13.6, -22, 16.2, -8, 15.4, 4.6];
function drawLost(g) {
  const e = run.end, th = run.th, l = -win.x, r = win.w - win.x;
  for (const o of e.lost) if (o.fall < 1) {
    /* 땅에서 바위가 솟아 가둔다 */
    const q = ease(o.t / 0.2), bump = o.t < 0.34 ? Math.sin(Math.min(1, o.t / 0.34) * Math.PI) * 0.1 : 0, shake = calm || o.t < 0.5 || o.hole ? 0 : Math.max(0, Math.sin(o.t * 9)) * Math.sin(o.t * 60) * 0.8;
    g.save(); if (o.hole > 0) { g.beginPath(); g.rect(o.x - 60, -win.y - 60, 120, o.y + 3.4 + win.y + 60); g.clip(); }
    g.translate(o.x, o.y + o.fall * o.fall * 60); g.scale(1 + bump, q * (1 + bump));
    if (!o.hole) cut(g, blob(5, 3.4, 17, 11, 0.2, 0.34), DIM); cut(g, TOMB, INK, 0.7, 1, 1.05); cut(g, TOMB, mix(th.rock, th.face, 0.2)); cut(g, [-15.5, 4.6, -16.4, -6, -14.6, -19, -9.4, -28.4, -1.6, -31.6, 7.4, -30, 2, -26, -9, -22, -12, -8, -12.4, 4.6], mix(th.rock, th.edge, 0.42));
    drawCage(g, o.u.id, { ...o.u.skin, form: 0, look: [0, 0.3], lid: 0, wide: 1.12, slant: -0.3, t: run.clock }, th, 1, shake); g.restore();
  }
  if (!e.tell) return;
  const x = W * T / 2, y = win.roof + (win.mid[1] / win.k - win.y - win.roof) * 0.62, slide = (1 - ease(e.tell * 3.4)) * -win.w, ids = Object.keys(run.tale.shut), gap = Math.min(40, win.w / 3.4);
  g.save(); g.translate(slide, 0);
  cut(g, block(l - 2, y - 31, r + 2, y + 36), th.face); cut(g, block(l - 2, y - 31, r + 2, y + 33), th.rock); cut(g, block(l - 2, y - 31, r + 2, y - 29.6), th.edge);
  carve(g, '셋을 구하라', x, y - 17, 15.5, PAPER, th.face);
  ids.forEach((id, n) => { const q = clamp(e.tell * 4 - 0.7 - n * 0.5, 0, 1), a = x + (n - 1) * gap; if (q <= 0) return; g.save(); g.translate(a, y + 18); g.scale(q, q); drawCage(g, id, { ...inks(colorOf(id), CAVES[0]), form: 0, look: [0, 0.2], lid: 0, wide: 1.08, slant: -0.2, t: run.clock }, CAVES[0], 1); g.translate(0, 9.4); carve(g, `${heroOf(id).join}층`, 0, 0, 7.6, PAPER, th.face); g.restore(); });
  g.restore();
}
function drawRun() {
  const g = win.g, k = win.k * win.d, th = run.th, jy = sag(), end = run.end;
  /* 넓어지는 동안에는 앞 굴의 크기로 당겨 보다가 물러난다 */
  const zoom = run.wide ? 1 + (run.wide.z - 1) * (1 - ease((run.wide.t - 0.25) / (WIDE - 0.3))) : 1, zx = win.mid[0] * win.d * (1 - zoom), zy = win.mid[1] * win.d * (1 - zoom);
  const l = -win.x, r = win.w - win.x, t = -win.y, b0 = win.h - win.y;   // 화면의 네 끝
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (jy) { g.fillStyle = th.rock; g.fillRect(0, 0, win.cv.width, win.cv.height); }
  g.setTransform(zoom, 0, 0, zoom, zx, zy);
  g.drawImage(run.map, 0, Math.round(jy * k));
  g.setTransform(k * zoom, 0, 0, k * zoom, win.x * k * zoom + zx, (win.y + jy) * k * zoom + zy);

  /* 가운데 문. 닫혀 있을 때는 굴 그림에 박혀 있고, 열릴 때만 그 위에 다시 그린다 */
  const gate = run.hatch;
  if (gate?.open > 0) drawHatch(g, { ...gate, t: calm ? 0 : run.clock }, th);
  /* 다 박으면 빛이 한 번 훑고 지나간다 */
  if (gate?.shine > 0) for (let n = 0; n < gate.need; n++) { const p = slotAt(n), z = Math.sin(clamp((0.7 - gate.shine) / 0.3 - (p.x - gate.x) / 28 - 0.45, 0, 1) * Math.PI); if (z > 0) drawGlint(g, p.x, p.y - 1, z * 3.8); }   /* 빛이 왼쪽에서 오른쪽으로 훑고 지나간다 */
  for (const p of gate?.wink || []) drawGlint(g, p.x, p.y - 1, Math.sin(p.t * Math.PI) * 5);
  for (const o of run.falls) drawFall(g, o);
  /* 마지막 다섯을 세는 숫자는 바닥에 크게 새겨진다. 연장과 몬스터가 그 위에 서므로 아무것도 가리지 않는다 */
  if (run.time < 5 && run.time > 0 && !end && !run.toy) {
    const n = Math.ceil(run.time), q = n - run.time;
    g.globalAlpha = 0.62 * (1 - q * 0.75); g.fillStyle = '#c4301f'; g.font = `800 ${(calm ? 74 : 74 + (1 - ease(q * 5)) * 26)}px Yeonjang,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, W * T / 2, H * T / 2 + 4); g.globalAlpha = 1;
  }
  for (const o of run.trips) if (o.area && (o.kind === 'bore' ? !o.back : o.t < FUSE)) zone(g, o.area, o.u.skin.col, 0.42);
  for (const o of run.rails) { const list = []; for (let j = 1; j < (o.across ? W : H) - 1; j++) { const i = o.across ? o.k * W + j : j * W + o.k; if (run.kind[i] === FLOOR) { const p = midOf(i); list.push([p.x, p.y]); } } drawRail(g, list, o.across, o.way, Math.min(1, o.t * 1.5, (o.dur - o.t) * 5), calm ? 0 : run.clock); }
  if (run.stop > 0) { g.globalAlpha = 0.3 * Math.min(1, run.stop * 4); g.fillStyle = INK; g.fillRect(l, t, win.w, win.h); g.globalAlpha = 1; }
  const worn = [];
  for (let i = 0; i < N; i++) {
    if (looseOre(i % W, i / W | 0)) worn.push([i % W, i / W | 0]);
    else if (run.kind[i] === ROCK && run.hp[i] < run.max[i]) drawCrack(g, i % W, i / W | 0, 1 - run.hp[i] / run.max[i], th.face);
  }
  if (worn.length) drawOres(g, worn, false);
  for (const [i, o] of run.burns) { const p = midOf(i), z = Math.min(1, o.t * 3), s = calm ? 0 : run.clock; drawEmber(g, p.x - 3.4, p.y + 3, 0.8 * z, s + i); drawEmber(g, p.x + 3.6, p.y + 5, z, s + i * 1.7); }
  if (run.cage) drawTrap(g);
  for (const o of run.things) if (!o.post || o.id === 'boulder') drawFlat(g, o);
  const gem = run.things.find(o => o.id === 'crystal' && !o.used); if (gem && !end) { const q = Math.max(...run.things.map(o => o.show)); for (const [a, b] of loopOf(gem)) drawTrail(g, a.x, a.y - 5, b.x, b.y - 5, q); }
  if (run.wide) drawLid(g, th);
  /* 곧 떼가 나올 구멍. 나올 수만큼 붉은 눈이 뜬다 */
  if (run.door >= 0 && !end) {
    const p = midOf(run.door), q = run.burst.length ? 1 : ease((CFG.peek - run.nextAt) / 0.3), x = calm ? 0 : Math.sin(run.clock * 60) * 0.5;
    g.save(); g.translate(p.x + x, p.y + 4); g.scale(1 + q * 0.32, 1 + q * 0.32); drawPit(g, 0, -0.6, th); g.restore();
    for (let n = 0; n < (run.burst.length || run.pair); n++) {
      const [ex, ey] = [[-3.6, -1.2], [3.4, -0.9], [0, 1.7], [-6.4, 1], [6.2, 1.2], [0, -2.8]][n], on = clamp((CFG.peek - run.nextAt - 0.12 * n) / 0.14, 0, 1);
      if (on || run.burst.length) for (const s of [-1.15, 1.15]) cut(g, blob(p.x + x + ex + s, p.y + 4 + ey, 0.95 * (run.burst.length ? 1 : on), 6), RED);
    }
  }
  /* 밤벌레 구멍. 나오기 전에는 땅이 갈라지며 벌어진다 */
  for (const m of run.pets.length ? [...run.mon, ...run.pets] : run.mon) if (m.k === GRUB || m.k.gulp) {
    const q = m.st === 'warn' ? clamp(m.t / GRUB.warn, 0, 1) * 0.8 : m.st === 'flee' || m.st === 'gone' ? clamp(1.6 - m.t / 0.22, 0, 1) : 1, z = CFG.size.bug * 1.1 * q * (m.k.gulp ? BIG : 1);
    if (q > 0) { g.save(); g.translate(m.x + (m.st === 'warn' && !calm ? Math.sin(run.clock * 70 + m.wob) * 0.6 : 0), m.y); g.scale(z, z); drawPit(g, 0, 0, th); g.restore(); }
  }
  for (const o of run.rifts) if (o.t > 0) drawRift(g, o.x0, o.y0, o.x1, o.y1, o.t / Math.max(0.01, o.grow), clamp((o.t - o.grow - 0.35) / (RIFT - 0.35), 0, 1), o.seed);
  const pillar = run.holy && (o => Math.min(1, o.t / 0.16, (o.dur - o.t) / 0.4))(run.holy);
  const rays = (top, k) => { for (const o of run.holy ? run.holy.spots : []) drawPillar(g, o.x, o.y, o.r, top, pillar * k, calm ? 0 : run.clock); };
  if (run.holy) for (const o of run.holy.spots) drawPillarFoot(g, o.x, o.y, o.r, pillar, calm ? 0 : run.clock);
  if (run.holy?.all) { g.globalAlpha = 0.2 * Math.max(0, pillar); g.fillStyle = '#ffe58c'; g.fillRect(l, t, win.w, win.h); g.globalAlpha = 1; }
  for (const o of run.pyres) drawKindle(g, o.x, o.y, o.r, Math.min(1, o.t / 0.2, (o.dur - o.t) / 0.4), calm ? 0.4 : run.clock + o.seed);
  const t0 = calm ? 0 : run.clock;
  for (const o of run.forts) drawFortFoot(g, o.x, o.y + 4, o.r, upOf(o), o.skin);
  if (run.train) { const o = run.train, q = o.way > 0 ? 1 : 0; drawTrack(g, o.y + 4, q ? T : (W - 1) * T, q ? (W - 1) * T : T, Math.min(1, o.t / HISS), clamp(o.way > 0 ? ((W * T + 150) - o.x) / 60 : (o.x + 150) / 60, 0, 1)); }
  drawPerils(g);
  if (run.cards) drawRules(g);
  for (const o of run.rings) if (!o.burst) drawRing(g, o);
  if (!end && (!run.toy || run.handy)) for (const u of run.heroes) if (here(u)) footRing(g, u);
  for (const o of run.trips) if (o.kind === 'fly') drawTail(g, o);
  /* 두 동강 난 몬스터가 갈라져 미끄러진다 */
  for (const o of run.halves) { g.save(); g.globalAlpha = clamp((1 - o.t) * 3, 0, 1); g.translate(o.x, o.y); g.scale(o.k, o.k); drawSplit(g, o.id, { ...FOE, turn: o.turn, run: o.run, bite: 0.8 }, 1.5 + ease(o.t * 1.6) * 9); const q = o.t * 5; if (q < 1) cut(g, nick(-22, 17.6, 22, -17.6, 4 * (1 - q)), PAPER); g.restore(); }

  /* 그림자를 모두 깐 다음, 뒤에 있는 것부터 세운다 */
  const cast = [...[...run.heroes.filter(u => showing(u) && !u.jail), ...run.trips.filter(o => o.u.extra && o.t >= 0).map(o => o.u)].map(u => ({ u, y: u.down ? -99 : u.y, p: poseOf(u) })), ...(run.decoy ? [{ d: run.decoy, y: run.decoy.y, p: { up: 0 } }] : []), ...[...run.mon, ...run.pets].map(m => ({ m, y: m.fly ? m.y + 60 : m.y, p: stateOf(m) })), ...run.balls.map(b => ({ b, y: b.y, p: { up: 0 } })), ...run.things.filter(o => o.post && !o.gone).map(o => ({ o, y: o.y - 3, p: { up: 0 } })), ...carts()].sort((a, b) => a.y + (a.p.up - (a.p.soar || 0)) * 9 - b.y - (b.p.up - (b.p.soar || 0)) * 9);
  const put1 = c => c.f ? c.f(g) : c.d ? drawStraw(g, c.d.x, c.d.y + 5, calm ? 0 : Math.sin(run.clock * 50) * c.d.flash * 1.2, c.d.hp / c.d.max) : c.o ? drawPost(g, c.o) : c.b ? drawBall(g, c.b.x, c.b.y, 9.4, c.b.roll, c.b.a, th) : c.u ? c.u.sunk > 0 ? sink(g, c.u, c.p) : drawHero(g, c.u, c.p) : drawMon(g, c.m, c.p);
  /* 용이 나가고 남은 껍데기 */
  for (const o of run.trips) if (o.kind === 'dragon' && o.t >= 0 && o.u.id === 'egg' && !o.u.extra) { const z = CFG.size.tool * (o.size0 ?? o.u.size); g.save(); g.translate(o.x0, o.y0 + 5); g.scale(z, z); const s = { ...o.u.skin, form: o.u.form, husk: true }; castTool(g, 'egg', s, DIM); drawTool(g, 'egg', s); g.restore(); }
  /* 용이 뿜는 불. 입에서 먹이까지 뻗는다 */
  const gush = o => { const u = o.u, own = u.id === 'egg', z = CFG.size.tool * u.size * (u.form > 1 ? 1.1 : 1), x = u.x + u.face * (own ? 17 : 8) * z, y = u.y + 5 - u.up - (own ? 14 : 12) * z, a = Math.atan2(o.ty + 1 - y, o.tx - x), l = Math.hypot(o.tx - x, o.ty + 1 - y) + 11; drawBreath(g, x, y, a, l, 13, o.gush, calm ? 0 : run.clock); };
  for (const c of cast) c.f ? c.c?.(g) : c.d ? castStraw(g, c.d.x, c.d.y + 5, DIM) : c.o ? castPost(g, c.o) : c.b ? cut(g, blob(c.b.x + 3, c.b.y + 1.4, 10.4, 10, 0.2, 0.5), DIM) : c.u ? castHero(g, c.u, c.p) : castMon(g, c.m, c.p);
  rays(t - 6, 1);
  for (const c of cast) put1(c);
  for (const o of run.trips) if (o.kind === 'dragon' && o.gush > 0.05) gush(o);
  for (const f of run.fires) if (f.t > 0) { const z = Math.min(1, f.t / 0.08, (0.95 - f.t) / 0.25) * (0.8 + f.size * 0.07); for (const [dx, dy, n] of [[-5, 0, 0], [5, 0.6, 1], [0, 3, 2]]) drawEmber(g, f.x + dx * f.size / 6, f.y + 5 + dy - f.up, z * (n === 2 ? 1 : 0.76), calm ? 0 : f.t + f.seed + n); }
  rays(t - 6, 0.24);
  for (const m of run.mon) if ((m.call || m.due > 0) && sly(m)) drawMark(g, m.x, m.y - (m.k.gulp ? 14 : m.fly ? 12 : m.k === GRUB ? 8 : 4), run.clock, m.k.gulp ? 20 : undefined);
  if (run.cage?.call) { const p = midOf(run.cage.i); drawMark(g, p.x, p.y + 1, run.clock, 14); }
  for (const o of run.ghosts) drawGhost(g, o);
  for (const o of run.riders) if (o.t > 0) { const z = CFG.size.tool * 1.1, up = Math.abs(Math.sin(o.t * 18)) * 3; g.save(); g.translate(o.x + 5, o.y + 7); castTool(g, 'helm', { form: o.form, flip: o.way < 0, long: 8 }, 'rgba(15,17,20,.24)'); g.restore(); g.save(); g.globalAlpha = 0.86; g.translate(o.x, o.y + 5 - up); g.rotate(o.way * 0.12); g.scale(z * o.way, z); drawTool(g, 'helm', { ...o.skin, form: o.form, long: 8, look: [0.8, 0], slant: 0.34, t: o.t }); g.restore(); for (let n = 0; n < 3; n++) cut(g, nick(o.x - o.way * (12 + n * 3), o.y - 12 + n * 7, o.x - o.way * (34 + n * 5), o.y - 12 + n * 7, 2), n % 2 ? GOLD : PAPER); }
  for (const s of run.shots) drawShot(g, s);
  for (const o of run.blades) if (o.t > 0) drawSickle(g, o.x, o.y, calm ? 0.6 : run.clock * 26, o.u.skin.col);
  for (const o of run.tosses) drawToss(g, o, calm ? 0 : run.clock);
  /* 하늘에서 떨어져 박히는 커다란 삼지창 */
  for (const o of run.spears) if (o.t > 0) { const q = Math.min(1, o.t / 0.2), k = 2.1 * CFG.size.tool, z = (1 - q * q) * 190; g.save(); g.globalAlpha = clamp((1.5 - o.t) * 4, 0, 1); cut(g, blob(o.x + 6 * q, o.y + 5, 13 * q, 12, 0.2, 0.45), DIM); g.translate(o.x, o.y + 6 - z); g.rotate(Math.PI + (q >= 1 && !calm ? Math.sin(o.t * 50) * 0.08 * Math.max(0, 1 - (o.t - 0.2) * 2.4) : 0)); g.scale(k, k); g.translate(0, 27); drawTool(g, 'trident', { ...o.skin, form: o.form, still: true, t: 0 }); g.restore(); }
  for (const o of run.cuts) drawCutMark(g, o);
  if (run.shears) { const o = run.shears; drawShears(g, l + 34, r - 12, o.y, ease(o.t / 0.42), Math.min(1, o.t * 8, (1 - o.t) * 4), o.skin); }
  if (run.twist) drawTwist(g, run.twist.x, run.twist.y, run.twist.t, calm ? 0 : run.clock, run.twist.big);
  if (run.things.length) drawOver(g);
  drawDaze(g);
  /* 총알이 지나간 줄, 겨눈 표시, 밧줄, 흩날리는 전단 */
  for (const o of run.sights) if (o.t > 0 && o.m.hp > 0) { const q = reachOf(o.m); drawSight(g, q.x, q.y, ease(o.t / 0.24), Math.min(1, o.t * 12)); }
  for (const o of run.slugs) drawSlug(g, o);
  for (const m of run.mon) if (m.hp > 0 && !end && (m.doze > 0 || run.cuffs > (m.k.king ? run.cuffs0 / 2 : 0)) && m.k !== JAIL) { const q = reachOf(m); drawBind(g, q.x, q.y, Math.min(17, m.k.size * CFG.size.bug * (m.k.king ? 1.1 : 1)), t0 + m.t, m.deep || !(m.doze > 0)); }
  for (const o of run.tunes) { g.globalAlpha = Math.min(1, (1 - o.t) * 3); const x = o.x + Math.sin(o.t * 7 + o.a * 9) * 3, z = o.k * Math.min(1, o.t * 9); if (o.bill) drawBill(g, x, o.y, z, o.a + o.t * 2); else { cut(g, star4(x, o.y, 5.4 * z), INK); cut(g, star4(x, o.y, 4 * z), GOLD); } g.globalAlpha = 1; }
  /* 왕거미가 뱉은 거미줄 뭉치 */
  for (const o of run.globs) { const x = o.x0 + (o.x1 - o.x0) * o.t, y = o.y0 + (o.y1 - o.y0) * o.t - Math.sin(o.t * Math.PI) * 26; cut(g, blob(x, y, 5.6, 7, o.t * 9), INK); cut(g, blob(x, y, 4.4, 7, o.t * 9), '#ffffff'); }
  /* 되찾은 불꽃이 주인에게 돌아간다 */
  for (const o of run.wisps) for (let n = 3; n >= 0; n--) { const q = ease(clamp(o.t - n * 0.07, 0, 1)); drawFire(g, o.x + (o.u.x - o.x) * q, o.y + (o.u.y - 12 - o.y) * q - Math.sin(q * Math.PI) * 14, 1.2 - n * 0.22, run.clock + n); }
  for (const o of run.rings) if (o.burst) drawRing(g, o);
  for (const b of run.bits) {
    const s = b.s, c = Math.cos(b.a) * s, d = Math.sin(b.a) * s;
    if (b.rod) { const x = b.x, y = b.y + 4 - b.z, l = b.rod; for (const [w, col] of [[1.9, INK], [1.2, b.col]]) cut(g, [c * (l + w) - d * w, d * (l + w) + c * w, c * (l + w) + d * w, d * (l + w) - c * w, -c * (l + w) + d * w, -d * (l + w) - c * w, -c * (l + w) - d * w, -d * (l + w) + c * w], col, x, y); continue; }
    cut(g, [c * 1.3, d * 1.3, -d, c, -c, -d, d * 0.8, -c * 0.8], b.col, b.x, b.y + 4 - b.z);
  }
  for (const o of run.flung) if (o.t > 0) { const q = o.t, up = Math.sin(q * Math.PI) * 15; g.save(); g.translate(o.x0 + (o.to.x - o.x0) * q, o.y0 + (o.to.y - o.y0) * q + 3 - up); g.scale(CFG.size.bug, CFG.size.bug); drawBug(g, o.id, { ...FOE, turn: o.turn + q * 9, run: q * 3, bite: 1 }); g.restore(); }   /* 날아가는 몬스터(카드) */
  for (const o of run.smites) { const q = Math.min(1, (1 - o.t) * 2.2), w = 15 * (o.t < 0.12 ? 0.4 + o.t * 6 : 1.12 - o.t * 0.5); drawPillarFoot(g, o.x, o.y, w, q, o.t * 3); for (let n = 0; n < 3; n++) drawPillar(g, o.x, o.y, w * (1 - n * 0.2), t - 6, q, o.t * 2 + n); }
  /* 판타지의 힘. 스킬을 몇 번 썼는지 별로 센다 */
  if (run.power === 'fantasy' && !end && !run.toy && run.intro >= 1) for (let n = 0; n < POWER.round; n++) {
    const on = n < run.mana, x = (l + r) / 2 + (n - (POWER.round - 1) / 2) * 15, y = win.low - 9, z = on ? 1 + (calm ? 0 : Math.sin(run.clock * 5 + n) * 0.08) : 0.86;
    cut(g, star4(x, y, 5.4 * z), INK); cut(g, star4(x, y, 3.9 * z), on ? FIRE : th.mark); if (on) cut(g, star4(x - 0.5, y - 0.6, 1.8 * z), PAPER);
  }
  for (const o of run.bolts) { g.globalAlpha = Math.min(1, (1 - o.t) * 2.4); drawBolt(g, [o.x0, o.y0, o.x1, o.y1], 2.4 * (1.2 - o.t * 0.7), calm ? o.seed : o.seed + Math.floor(o.t * 5) * 7); g.globalAlpha = 1; }
  /* 부채가 일으킨 바람 */
  if (run.gust > 0) for (let n = 0; n < 16; n++) {
    const q = (0.7 - run.gust) / 0.7, x = l - 60 + ((spot(n, 1) * 0.5 + q * 1.3) * (win.w + 90)), y = 14 + spot(n, 2) * (H - 2) * T, w = 16 + spot(n, 3) * 26;
    cut(g, nick(x, y, x - w, y + 3, 1.8 + spot(n, 4) * 1.6), n % 3 ? PAPER : '#a9e2f2');
  }

  /* 빗자루가 쓸고 지나간 자국 */
  for (const o of run.sweep ? [run.sweep, ...run.sweeps] : run.sweeps) for (let n = 0; n < 3; n++) {
    const q = ease(clamp(o.t * 1.5 - n * 0.16, 0, 1)), R = 16 + q * 110;
    if (q > 0 && q < 0.99) { g.globalAlpha = 1 - q * 0.8; wave(g, o.x, o.y, R, 11 - n * 3, o.a - 0.6, o.a + 0.6, n % 2 ? th.edge : PAPER); g.globalAlpha = 1; }
  }

  if (run.dark) drawNight(g);
  /* 찍어 둔 광물과 튀어 오르는 숫자 */
  if (!end) for (const i of run.marks) if (run.kind[i] === ORE) { const p = midOf(i); drawMark(g, p.x, p.y, run.clock, 8.6); }
  for (const n of run.pops) drawPop(g, n);
  /* 연장을 잡고 겨누는 동안: 굴을 조금 어둡게 하고 부딪칠 것과 잡은 연장, 날아갈 길을 밝힌다 */
  const pull = !end && run.pull?.on ? run.pull : null, aim = pull?.far > BACK ? { u: pull.u, dx: pull.dx, dy: pull.dy } : null;
  if (!pull && !end && run.hint?.sling?.on) drawAim(g, run.hint.sling.u, run.hint.sling.dx, run.hint.sling.dy);
  if (aim) {
    const o = probe(aim.u, aim.dx, aim.dy, SEE.steps, SEE.hits), tiles = [...o.tiles.keys()].filter(i => run.kind[i] === ORE).map(i => [i % W, i / W | 0]);
    g.globalAlpha = 0.45; g.fillStyle = INK; g.fillRect(l - 9, t - 9, win.w + 18, win.h + 18); g.globalAlpha = 1;
    if (tiles.length) drawOres(g, tiles, true);
    for (const c of cast) if (c.m && o.mons.includes(c.m)) put1(c);
    drawAim(g, aim.u, aim.dx, aim.dy); footRing(g, aim.u);
    for (const c of cast) if (c.u === aim.u) put1(c);
  }
  if (!end) for (const u of run.heroes) if (u.vow && here(u)) drawAim(g, u, ...u.vow);
  /* 연장의 체력은 아래 카드에 있으니 굴에서는 위험할 때만 보여 준다. 스킬이 막 준비된 연장 위에는 잠깐 도깨비불이 뜬다 */
  const bars = [];
  if (!end) for (const c of [...cast].reverse()) {
    if (c.u) {
      const u = c.u, low = u.hp < u.max * 0.35, y = c.p.y - c.p.up + u.top * CFG.size.tool * u.size - 6;
      if (u.down || u.trip) continue;
      if (low) rack(bars, u.x, y, 15, u.hp / u.max, !calm && u.t % 0.5 < 0.2 ? RED : PAPER);
      if (u.glow > 0 && u.cool <= 0 && (!run.toy || run.flames)) drawFire(g, u.x, Math.max(win.roof + 11, y - (low ? 2 : -2)), 0.9 * Math.min(1, u.glow * 3), calm ? 0 : u.t);
      else if (u.cool <= 0 && has('brew') && lead(u.id) === u) drawFire(g, u.x, Math.max(win.roof + 11, y - (low ? 2 : -2)), 0.4 + Math.min(1, u.ripe / PLAY.brew.sec) * 0.8, calm ? 0 : u.t);   /* 묵힌 스킬(카드)은 불꽃이 점점 커진다 */
    } else if (c.d) { if (c.d.hp < c.d.max) rack(bars, c.d.x, c.d.y - 32, 15, c.d.hp / c.d.max, PAPER); }
    else if (c.f || c.o || c.b || c.m.under || c.m.k === JAIL) continue;
    else if (c.m.rise <= 0 && (c.m.k.king || c.m.hp < c.m.max || c.m.ball?.hp < c.m.ball?.max)) {
      const y = c.m.k.gulp ? c.m.y - 58 : c.m.k === GRUB ? c.m.y - 27 : c.p.y - c.p.up - c.m.k.size - (c.m.k === BOSS ? 12 : c.m.k.king ? 20 : c.m.load ? 17 : 9);
      rack(bars, c.m.x, Math.max(win.roof + 6, y), c.m.k.king ? 34 : 15, c.m.ball ? c.m.ball.hp / c.m.ball.max : c.m.hp / c.m.max, c.m.ball ? th.edge : RED);   // 바위를 앞세웠으면 바위의 남은 단단함을 보여 준다
    }
  }
  if (run.cage && !end) { const c = run.cage, p = midOf(c.i), done = 1 - run.hp[c.i] / run.max[c.i]; if (done > 0) rack(bars, p.x, p.y - 21, 24, done, GOLD); }
  if (!run.plain) for (const b of bars) bar(g, b);
  for (const u of [...run.heroes, ...run.mon]) if (u.tag > 0 && !end) drawName(g, u);
  for (const n of run.notes) {
    const x = clamp(n.x, 13 + l, r - 13), y = Math.max(win.roof + 12, n.y - 31 - ease(n.t * 5) * 3);
    cut(g, block(x - 12, y - 11, x + 12, y + 11.6, 2.4), INK); cut(g, block(x - 10.8, y - 9.8, x + 10.8, y + 9.6, 2), PAPER); g.save(); g.translate(x, y); g.scale(0.72, 0.72); if (n.icon === 'heart') cut(g, HEART, ROSE, 0, 0, 1.3); else SMALL[n.icon](g); g.restore(); cut(g, nick(x - 9, y - 8, x + 9, y + 8, 3), RED);
  }
  /* 판 가운데서 테마의 힘이 켜지면 싸움을 가리지 않게 작은 메달이 위쪽에 뜬다 */
  if (run.badge > 0) drawBadge(g, (l + r) / 2, win.roof + (win.mid[1] / win.k - win.y - win.roof) * 0.62, 0.74 * Math.min(1, run.badge * 4, (1.8 - run.badge) * 5));

  /* 새벽빛. 마지막 10초에는 천장 틈으로 새어 들고, 시간이 다 되면 쏟아져 들어온다 */
  const dawn = end?.why === 'dawn' || end?.why === 'tale', top = win.roof;
  if (dawn || (!end && !run.toy && run.time < CFG.warn)) drawLeak(g, 1 - run.time / CFG.warn, l, win.w, top, b0 - top, calm ? 0 : run.clock);
  if (dawn) {
    const edge = dawnAt();
    drawLight(g, { at: edge, from: l - 4, to: r + 4, top: t - 30, wide: 24, t: calm ? 0 : run.clock });
    /* 볕이 든 굴. 그 안에 그냥 연장만 남는다 */
    g.save(); g.beginPath(); g.rect(l - 4, t - 30, win.w + 8, edge - 5 - t + 30); g.clip(); g.globalAlpha = 0.42; g.drawImage(run.map, l, t, win.w, win.h); g.restore();
    if (run.tale) drawWells(g);
    for (const c of cast) if (c.u) put1(c);
    if (run.tale) drawLost(g);
  }
  /* 뜯겨 가는 시간과 돌아가는 시간 */
  const tip = tipOf();
  for (const s of run.scraps) if (s.t > 0) {
    const a = s.back ? s : tip, z = s.back ? tip : s.u ? { x: s.u.x, y: s.u.y - 17 } : mouthOf(s.m), q = s.back ? ease(s.t) : s.t * s.t, x = a.x + (z.x - a.x) * q, y = a.y + (z.y - a.y) * q - Math.sin(q * Math.PI) * (s.back ? 16 : 5);
    if (!s.back) { const d = Math.hypot(z.x - a.x, z.y - a.y) || 1, nx = (z.x - a.x) / d, ny = (z.y - a.y) / d; for (let n = 0; n < 3; n++) { const w = (n - 1) * 5 * (1 - q); cut(g, nick(x - ny * w, y + nx * w, x - nx * d * 0.22 - ny * w * 2, y - ny * d * 0.22 + nx * w * 2, 2.2), n % 2 ? PAPER : RED); } }
    drawTick(g, x, y, s.back ? 0.95 : 1.15 - q * 0.45, s.t * (s.back ? -2 : 1.4));
  }

  /* 스킬을 쓰는 순간: 굴을 어둡게 하고 쓴 연장과 스킬이 닿는 것만 다시 그린다 */
  if (run.focus) {
    const o = run.focus, q = Math.min(1, ((o.full || CFG.focus) - o.t) / 0.05, o.t / 0.08), u = o.u, lit = new Set([u, ...o.lit.map(s => s.on)]);
    g.globalAlpha = 0.78 * Math.max(0, q); g.fillStyle = INK; g.fillRect(l - 9, t - 9, win.w + 18, win.h + 18); g.globalAlpha = 1;
    for (const s of o.lit) {
      const list = [];
      if (s.area) { zone(g, s.area, u.skin.col, 0.5); for (let r = s.area[1]; r <= s.area[3]; r++) for (let c = s.area[0]; c <= s.area[2]; c++) if (at(c, r) === ORE) list.push([c, r]); }
      if (s.i !== undefined && run.kind[s.i] === ORE) list.push([s.i % W, s.i / W | 0]);
      if (list.length) drawOres(g, list, true);
    }
    if (o.top) drawGlory(g, u.x, u.y + 5 - u.up + u.top * CFG.size.tool * u.size * 0.5, Math.max(0, q), calm ? 0 : run.clock * 9);   // 초월
    for (const c of cast) if (!c.b && !c.d && !c.o && (lit.has(c.u || c.m) || (c.m?.u && lit.has(c.m.u)))) { if (c.m?.k === JAIL) c.p.s.lit = true; else if (c.m && c.m.k !== GRUB && !c.m.k.gulp) Object.assign(c.p.s, STRUCK, { eye: RED }); put1(c); }   // 몬스터는 먹빛이라 어둠 속에서는 밝게 그린다
  }
  /* 마도서에서 방금 스킬을 쓴 연장으로 날아가는 책장 */
  for (const o of run.pages) if (o.t > 0) { const q = o.t * o.t * (3 - 2 * o.t), x = o.x + (o.u.x - o.x) * q, y = o.y + (o.u.y - 12 - o.y) * q + Math.sin(q * Math.PI) * (o.side - 10); drawPage(g, x, y, o.turn + o.t * 7, 1 - q * 0.3); }
  /* 누른 카드에서 그 연장으로 날아가는 도깨비불 */
  if (run.beam) {
    const b = run.beam, q = b.t / 0.17, y = b.u.y - 12;
    if (q < 1) for (let n = 4; n >= 0; n--) { const p = Math.max(0, q - n * 0.07); drawFire(g, b.x + (b.u.x - b.x) * p, b.y + (y - b.y) * p, 1.5 - n * 0.25, b.t + n); }
    else drawRing(g, { x: b.u.x, y: b.u.y - 2, r: 16, col: FIRE, t: Math.min(0.99, (q - 1) / 0.8) });
  }
  for (const n of run.loot) if (!run.toy || n.slot >= 0) {
    const to = n.slot >= 0 ? slotAt(n.slot) : bag[n.to], q = n.t * n.t, z = n.slot >= 0 ? 0.42 : 0.27, x = n.x + (to.x - n.x) * q, y = n.y + (to.y - n.y) * q - Math.sin(n.t * Math.PI) * 16;
    /* 숫자를 가리지 않게 날아가며 작아진다 */
    g.save(); g.translate(x, y); g.scale(0.72 - q * z, 0.72 - q * z);
    if (n.id === GRUB.id || n.id === 'kinggrub') { g.rotate(n.t * 5); cut(g, NUT, HUSK[2], 0, 5); } else if (n.foe) drawBug(g, n.id, { ...FOE, turn: n.t * 5, run: 0 }); else drawGem(g, n.id);
    g.restore();
  }
  /* 이겼다. 빛살이 돌고 색종이가 내린다. 얼굴을 가리는 것은 없다 */
  if (end?.win) {
    const q = end.past;
    for (let i = 0; i < 46; i++) { const v = 60 + spot(i, 1, 300) * 80, y = win.roof - 12 - spot(i, 2, 300) * 60 + (calm ? 90 : q * v), a = q * (3 + spot(i, 3, 300) * 6) + i; if (y > win.roof - 4 && y < b0) { const c = Math.cos(a) * 1.8, s = Math.sin(a * 1.3) * 1.2; cut(g, [-c, -1.2 - s, c, -1.2 + s, c, 1.2 + s, -c, 1.2 - s], [RED, GOLD, FIRE, PAPER, '#3a9430'][i % 5], l + spot(i, 4, 300) * win.w + Math.sin(a) * 4, y); } }
  }
  if (run.toy) drawToy(g);
  if (run.intro < 1 && run.fall) {
    /* 캄캄한 데서 문 모양의 구멍이 벌어지며 아래층이 다가온다 */
    const q = ease((run.intro - 0.04) / 0.36), z = q * q * 1.25, a = win.w * z * 0.62 + 5, b = win.h * z * 0.62 + 4, cx = W * T / 2, cy = win.mid[1] / win.k - win.y;
    if (q < 1) for (const [m, col] of [[0, '#22262c'], [3.2, '#59626c'], [5.4, '#0b0d10']]) { g.beginPath(); g.rect(l - 4, t - 40, win.w + 8, win.h + 80); const p = block(cx - a - m, cy - b - m, cx + a + m, cy + b + m, 3); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = col; g.fill('evenodd'); }
    drawBand(g, Math.min(run.intro, (1 - run.intro) * 1.6));
  } else if (run.intro < 1) {
    /* 바위 문이 갈라지며 굴이 열린다 */
    const q = ease((run.intro - 0.08) / 0.34), m = win.mid[1] / win.k - win.y, y = q * (win.h / 2 + 24), w = win.w + 4, up = [], lo = [];
    for (let i = 0; i <= 8; i++) { const x = l - 2 + w * i / 8, z = (i % 2 ? 7 : -7) + (spot(i, 5) - 0.5) * 6; up.push(x, m + z - y); lo.unshift(x, m + z + y); }
    if (q < 1) {
      cut(g, [l - 2, t - 40, r + 2, t - 40, ...up.reduceRight((a, _, i) => i % 2 ? a : [...a, up[i], up[i + 1] + 5], [])], th.edge);
      cut(g, [l - 2, t - 40, r + 2, t - 40, ...up.reduceRight((a, _, i) => i % 2 ? a : [...a, up[i], up[i + 1] + 3.4], [])], th.face);
      cut(g, [l - 2, b0 + 40, ...lo.reduceRight((a, _, i) => i % 2 ? a : [...a, lo[i], lo[i + 1]], []), r + 2, b0 + 40], th.edge);
      cut(g, [l - 2, b0 + 40, ...lo.reduceRight((a, _, i) => i % 2 ? a : [...a, lo[i], lo[i + 1] + 1.6], []), r + 2, b0 + 40], th.rock);
    }
    if (!run.tale) drawBand(g, Math.min(run.intro, (1 - run.intro) * 1.6));
  }
}
/* 움직이는 그림 안에 겹쳐 그리는 것: 위쪽의 시계 막대, 아래쪽의 스킬 카드, 누르는 손가락 */
function drawToy(g) {
  const l = -win.x, t = -win.y;
  if (run.clocked) {
    const w = win.w - 22, q = clamp(run.time / CFG.time, 0, 1), hot = run.time < CFG.warn;
    cut(g, block(l + 13, t + 3.6, l + 17 + w, t + 11.4, 1.4), INK); if (q > 0) cut(g, block(l + 15, t + 5.4, l + 15 + w * q, t + 9.6), hot ? RED : PAPER);
    g.save(); g.translate(l + 10.5, t + 14.6); g.scale(0.52, 0.52); drawCock(g, run.time <= 0 ? 2 : hot ? 1 : 0, PAPER, '#d8c9a2'); g.restore();
  }
  if (run.card) {
    const u = run.heroes.find(v => v.id === run.card), on = u.cool <= 0, col = ROLES[u.h.role].color, x = win.w - win.x - 33, y = win.h - win.y - 35, press = run.finger?.press ? 1.4 : 0;
    g.save(); g.translate(x, y + press); cut(g, block(0, 0, 30, 32, 3), mix(on ? col : look.rock, look.face, 0.5)); cut(g, block(0, 0, 30, 29.5 - press, 3), on ? col : look.rock);
    if (!on) { g.save(); trace(g, block(0, 0, 30, 29.5, 3)); g.clip(); const h = 29.5 * (1 - u.cool / u.full); cut(g, block(0, 29.5 - h, 30, 30), look.mark); g.restore(); } else cut(g, block(2, 2.4, 28, 26.6, 2), look.floor);
    g.save(); trace(g, block(2, 2.4, 28, 26.6, 2)); g.clip(); g.translate(15, 21.6); g.scale(0.6, 0.6); const a = ACTS[u.id], s = { ...inks(col, look, look.face, on ? 0 : 0.5), form: u.form, look: [0.7, 0], lid: on ? 0 : 1, slant: on ? 0.3 : 0, ...(on ? a.pose : null) };
    if (on) a.back?.(g, s); g.save(); g.translate(on ? a.dx : 0, 0); g.rotate(on ? a.tilt : 0); drawTool(g, u.id, s); g.restore(); if (on) a.front(g, s); g.restore(); g.restore();
  }
  if (run.finger) drawHand(g, run.finger.x, run.finger.y + (run.finger.press ? 0 : 5), 1.1);
}

/* ================= 위쪽 숫자와 카드 ================= */
const shown = {};
const put = (id, v, f) => { if (shown[id] !== v) { shown[id] = v; f(v); } };
const say = (...a) => { if (!run?.toy) $('say').textContent = a.join(', '); };
/* 날아온 광물이나 몬스터가 닿으면 그 숫자가 튄다 */
const bump = k => { if (!calm) $('g-' + k).animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], 200); };
/* 마지막 10초에는 1초마다 숫자가 쿵 하고 커진다 */
const beat = n => { if (!calm) $('sec').animate([{ transform: `scale(${1.5 - n * 0.02})` }, { transform: 'none' }], { duration: 260, easing: 'steps(5)' }); };
/* 채운 것을 빼앗겼다. 그 숫자가 붉게 떤다 */
const jab = k => { if (!calm) $('g-' + k).animate([-6, 5, -4, 3, 0].map(x => ({ transform: `translateX(${x}px)`, color: RED })), 300); };
/* 시간이 뜯겨 나간다. 막대 끝이 한 조각 떨어지고 숫자가 붉게 떤다 */
const nip = d => {
  const at = clamp(run.time / run.most, 0, 1) * 100, bit = document.createElement('b');
  bit.style.left = at + '%'; bit.style.width = d / run.most * 100 + '%'; $('gauge').append(bit);
  bit.animate([{ transform: 'none', opacity: 1 }, { transform: calm ? 'none' : 'translateY(18px) rotate(34deg)', opacity: calm ? 0 : 1 }], 380).onfinish = () => bit.remove();
  if (calm) return;
  $('sec').animate([-6, 5, -4, 3, 0].map(x => ({ transform: `translateX(${x}px)`, color: RED })), 260); $('cock').animate([-5, 4, -2, 0].map(x => ({ transform: `translateX(${x}px)` })), 260);
};
/* 시간이 돌아온다. 막대 끝이 금빛으로 번쩍인다 */
const mend = () => { if (calm) return; $('gauge').firstElementChild.animate([{ background: GOLD }, { background: PAPER }], 300); $('sec').animate([{ transform: 'scale(1.18)', color: GOLD }, { transform: 'none' }], 240); };
const flare = el => { if (el && !calm) el.animate([{ transform: 'scale(.4)', filter: 'brightness(3)' }, { transform: 'scale(1.16)', filter: 'brightness(1.5)', offset: 0.55 }, { transform: 'none', filter: 'none' }], 360); };
function hud() {
  const hot = run.time < CFG.warn && !run.end?.win, stolen = run.mon.some(biting);
  put('sec', Math.ceil(run.time - 0.001), v => { $('sec').textContent = v; });
  put('bar', Math.round(clamp(run.time / run.most, 0, 1) * 240) / 240, v => { $('gauge').firstElementChild.style.transform = `scaleX(${v})`; });
  if (run.dive) {
    /* 막대에 꽂힌 깃발. 내기의 끝과, 도전장의 주인이 이 층에서 남긴 시간 */
    const e = rivalOf(run.dive)?.log[run.floor - 1], bet = has('bet') && run.lap < PLAY.bet.sec && !run.end ? run.time - PLAY.bet.sec + run.lap : -1;
    put('race', e ? Math.round(clamp(e[0] / CFG.time, 0, 1) * 200) / 200 : -1, v => { $('race').hidden = v < 0; $('race').style.left = v * 100 + '%'; });
    put('bet', bet < 0 ? -1 : Math.round(bet / CFG.time * 200) / 200, v => { $('bet').hidden = v < 0; $('bet').style.left = v * 100 + '%'; });
  }
  const halt = (run.still > 0 || run.stop > 0) && !run.end;   // 시계가 얼어붙어 있다
  put('hot', (halt ? 'halt' : hot ? 'hot' : '') + (stolen && !run.end ? ' stolen' : ''), v => { $('play').className = v; });
  put('cock', run.end?.why === 'dawn' || run.end?.why === 'tale' ? 2 : run.nap > 0 || halt ? 0 : hot ? 1 : 0, v => { $('cock').src = cockPic(v); });
  if (run.rich) put('coin', run.gold, v => { $('g-mon').lastElementChild.textContent = v; });   // 황금굴에서는 몬스터 자리에 번 돈이 보인다
  for (const k of run.need.mon ? ['ore', 'mon'] : ['ore']) {
    const had = run.got[k] - run.loot.filter(l => l.to === k).length, n = run.need[k] - Math.min(run.need[k], had);
    if (run.tale) put('g' + k, had, v => { $('g-' + k).lastElementChild.innerHTML = v; });   // 맨 처음의 20초에는 채울 것이 없으니 캐고 잡은 수를 센다
    else put('g' + k, run.end?.win ? 0 : n, v => { $('g-' + k).lastElementChild.innerHTML = v ? v : small('check', 26, '#2c7a24'); $('g-' + k).classList.toggle('full', !v); });
  }
  const turn = has('order') && !run.end ? handOf()[run.next] : '';
  for (const u of run.cards ? new Set(run.heroes.map(v => lead(v.id))) : run.heroes) {
    const el = $('hand-' + u.id), low = u.hp < u.max * 0.35 && !u.down;
    put('s' + u.id, (u.down ? 'dead' : u.cool > 0 ? 'wait' : 'ready') + (low ? ' low' : '') + (u.jail ? ' jail' : '') + (turn === u.id ? ' turn' : ''), v => { el.className = `card ${u.h.role} ${v}`; });
    put('h' + u.id, Math.round(u.hp / u.max * 40) / 40, v => { el.querySelector('.hp i').style.transform = `scaleX(${v})`; });
    put('v' + u.id, Math.round(clamp(1 - u.cool / u.full, 0, 1) * 50) / 50, v => { el.querySelector('.full').style.transform = `scaleY(${v})`; });
    if (save.deck.includes(u.id) && !run.dive) put('t' + u.id, u.apex ? able(u) ? 'peak' : 'peak off' : '', v => { const el = $('top-' + u.id); if (!el) return; if (v) el.className = v; else if (calm) el.remove(); else { el.id = ''; el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-34px) scale(1.7)', opacity: 0 }], 300).onfinish = () => el.remove(); } });
    put('c' + u.id, u.down ? u.back > 0 ? Math.ceil(u.back) : '' : u.cool <= 0 ? '' : Math.ceil(u.cool), v => { el.querySelector('.cool').textContent = run.tale && run.end ? '' : v; });
  }
}
/* 얼마나 급한가(0에서 1). 나와 있는 몬스터, 시계를 먹는 벌레, 남은 시간을 함께 본다. 음악의 빠르기가 된다 */
const heat = () => run.end ? 0 : clamp(live().length / Math.max(1, run.law.crowd(run.floor)) * 0.5 + (run.mon.some(biting) || run.mon.some(holds) || run.mon.some(sly) ? 0.45 : 0) + (run.time < 20 ? (20 - run.time) / 20 : 0) + (run.heroes.some(u => !u.down && u.hp < u.max * 0.35) ? 0.2 : 0), 0, 1);

/* ================= 손 ================= */
let paused = false;
$('play').addEventListener('contextmenu', e => e.preventDefault());
/* 두 손가락으로 연달아 눌러도 되게 pointerdown으로 받는다 */
const tapHand = e => {
  const b = e.target.closest('[data-id], [data-top]');
  wake();
  if (b && !paused && mode === 'play') b.dataset.top ? ascend(b.dataset.top) : use(b.dataset.id);
};
$('hand').addEventListener('pointerdown', tapHand);
$('hand').addEventListener('click', e => { if (!e.detail) tapHand(e); });
/* 광산에서는 못된 짓을 하는 몬스터를 누르면 가까운 연장이 덮치고, 거미줄을 누르면 찢어지고, 광물을 누르면 연장이 뛰어들어 내리찍고,
   스킬이 준비된 연장을 바로 눌러도 스킬을 쓴다. 연장 곁이나 빈 바닥을 휙 그으면 가까운 연장이 그쪽으로 튕겨 날아간다. 광물 위로 죽 그으면 지나간 것을 차례로 찍는다 */
const closest = (list, off, r) => list.map(o => [o, off(o)]).filter(o => o[1] < r).sort((a, b) => a[1] - b[1])[0]?.[0];
const gapTo = (p, v) => Math.hypot(v.x - p.x, v.y - 5 - p.y);
/* 손가락에서 가장 가까운 연장 */
const heroBy = (p, r = 16, ok = able) => closest(run.heroes.filter(ok), v => gapTo(p, v), r);
/* 그 자리의 광물. slack은 칸 밖으로 얼마나 빗나가도 되는가 */
function lodeAt(p, slack = 0) {
  let best = -1, low = slack + 0.01;
  for (let i = 0; i < N; i++) if (minable(i)) { const q = midOf(i), d = Math.max(0, Math.abs(q.x - p.x) - T / 2, Math.abs(q.y - p.y) - T / 2); if (d < low) { low = d; best = i; } }
  return best;
}
/* 바로 움직여야 하는 것: 못된 짓을 하는 몬스터, 창살, 거미줄, 갇힌 친구, 굴마다 있는 물건. 눌렀으면 true.
   광물 칸을 눌렀으면 그 광물보다 더 가까이 있을 때만 이것들로 친다. 몬스터는 조금 더 너그럽게 본다.
   굴의 물건 바로 옆에 다른 것이 붙어 있으면 손가락에 더 가까운 쪽이다.
   held는 연장을 잡은 것인가. 잡았으면 끌지도 모르므로 물건은 손을 뗄 때까지 기다린다 */
function urgent(p, held = false) {
  const lode = lodeAt(p), ore = lode < 0 ? 99 : Math.hypot(midOf(lode).x - p.x, midOf(lode).y - p.y), within = (r, more, gap) => Math.min(r, Math.max(gap + more, more * 2));
  const toThing = o => o.id === 'boulder' ? Math.hypot(o.x + o.way[0] * 4 - p.x, o.y - 6 + o.way[1] * 3 - p.y) - 2 : o.id === 'ice' ? Math.hypot(o.x - p.x, (o.y - p.y) / SQUASH) - 5 : Math.hypot(o.x - p.x, o.y - 9 - p.y);
  const thing = closest(run.things.filter(o => !o.used), toThing, within(18, 2, ore)), gap = Math.min(ore, thing ? Math.max(0, toThing(thing)) : 99), reach = (r, more) => within(r, more, gap);
  const m = closest(run.mon.filter(m => sly(m) || (m.k === GRUB && m.st === 'rise')), m => Math.hypot(m.x - p.x, m.y - (m.k.gulp ? 14 : m.fly ? 13 : 8) - p.y) - (m.k.gulp ? 10 : 0), reach(17, 5));
  if (m) { call(m); return true; }
  const j = closest(run.mon.filter(m => m.k === JAIL && m.st !== 'flee'), m => Math.max(Math.abs(m.x - p.x), Math.abs(m.y - 14 - m.up - p.y) * 0.62), reach(19, 5));
  if (j && rap(j)) return true;
  const w = closest(run.webs.filter(w => !w.torn), w => Math.hypot(w.x - p.x, (w.y - p.y) / SQUASH), reach(27, 4));
  if (w) { tear(w); return true; }
  if (run.cage && !run.cage.call) { const c = midOf(run.cage.i); if (Math.hypot(c.x - p.x, c.y - p.y) < reach(17, 2)) { poke(); return true; } }
  if (held) return false;
  /* 스킬이 준비된 연장 바로 위면 연장이고, 아니면 물건이 먼저다 */
  return !!thing && !heroBy(p, 9, v => able(v) && v.cool <= 0) && touch(thing);
}
/* 손가락 가까이에서 잡히는 연장. 딱 집지 않아도 된다. 광물 위를 짚었으면 그 광물의 한가운데보다 연장이 더 가까울 때만이다. 방금 튕겨서 쉬는 연장은 뒤로 미룬다 */
const bodyGap = (p, v) => Math.hypot(v.x - p.x, v.y - (v.up || 0) - 7 - p.y);
function grip(p, r = 0) {
  const [wide, near, over] = CFG.hand.grip, i = lodeAt(p); r = r || (i >= 0 ? Math.min(over, Math.hypot(midOf(i).x - p.x, midOf(i).y - p.y)) : lodeAt(p, 6) >= 0 ? near : wide);
  return closest(run.heroes.filter(takable), v => bodyGap(p, v) + (v.tired > 0 && v.flew && bodyGap(p, v) > 9 ? 9 : 0), r);
}
/* 연장과 광물이 겹쳐 있으면 어느 쪽을 누른 것인가. 연장은 키가 커서 윗칸의 광물을 가린다. 몸통 한가운데를 눌렀을 때만 연장이다 */
const grasp = p => { const i = lodeAt(p), u = heroBy(p, i >= 0 ? 7 : 16); return u ? { u } : (j => j >= 0 ? { i: j } : null)(i >= 0 ? i : lodeAt(p, 6)); };
function tap(p) {
  if (still() || urgent(p)) return;
  const o = grasp(p); if (!o) return;
  if (o.u?.cool <= 0) use(o.u.id); else { const i = o.u ? lodeAt(p, 6) : o.i; if (i >= 0) mark(i); }
}
const spotAt = e => { const b = mapCv.getBoundingClientRect(); return { x: (e.clientX - b.left) / main.k - main.x, y: (e.clientY - b.top) / main.k - main.y }; };
mapCv.addEventListener('pointerdown', e => {
  wake();
  if (paused || !run || e.button) return;
  if (run.tale && run.end) return skipOn();
  const p = spotAt(e), o = grasp(p), u = run.pull ? null : grip(p); if (still()) return;
  const done = urgent(p, !!u && bodyGap(p, u) < 9), at = [e.clientX, e.clientY]; try { mapCv.setPointerCapture(e.pointerId); } catch { /* 이미 뗐다 */ }
  /* 연장을 잡았다. 끌지 않고 떼면 누른 것으로 친다. 날아갈 쪽은 연장이 아니라 처음 짚은 데에서 어디로 그었는가로 정한다 */
  if (u && !done) { run.pull = { u, x: p.x, y: p.y, x0: p.x, y0: p.y, dx: 0, dy: 0, far: 0, at, id: e.pointerId, tap: p, on: false }; return; }
  /* 연장을 못 잡았어도 그대로 그으면 짚을 때 곁에 있던 연장이 튕긴다. 광물을 따라 그으면 찍는 것이다 */
  const from = lodeAt(p); run.drag = { ...p, x0: p.x, y0: p.y, at, id: e.pointerId, from, near: run.pull ? null : grip(p, CFG.hand.loose[from < 0 ? 0 : 1]) };
  if (!done && o?.i >= 0) mark(o.i);
});
/* 잡은 연장을 끈다. 조금이라도 끌면 겨누기가 시작된다 */
function drawOut(o, e) {
  const p = spotAt(e); o.x = p.x; o.y = p.y;
  if (!o.on && Math.hypot(e.clientX - o.at[0], e.clientY - o.at[1]) > 9) { o.on = true; o.u.vow = null; snatch(o.u); play('grab'); }
  if (o.on) { aimAt(o); o.most = Math.max(o.most || 0, o.far); }
}
/* 잡은 연장을 놓는다. BACK보다 멀리 안 갔으면 손가락이 미끄러진 것이니 누른 것으로 치고, 멀리 갔다가 도로 끌어 왔으면 튕기지 않는다 */
const BACK = 7;
const letGo = (e, drop = true) => {
  if (run?.drag?.id === e.pointerId) run.drag = null;
  const o = run?.pull; if (!o || o.id !== e.pointerId) return;
  if (!paused && drop && !still()) drawOut(o, e);
  run.pull = null;
  if (paused || !drop || still()) return;
  if (!o.on || o.most <= BACK) return tap(o.tap);
  if (o.far > BACK) hurl(o.u, o.dx, o.dy);
};
mapCv.addEventListener('pointerup', e => letGo(e));
mapCv.addEventListener('pointercancel', e => letGo(e, false));
mapCv.addEventListener('pointermove', e => {
  if (!run || paused) return;
  const o = run.pull, a = run.drag;
  if (o?.id === e.pointerId) return drawOut(o, e);
  if (a?.id !== e.pointerId || still()) return;
  /* 빨리 그어도 사이를 빠뜨리지 않는다 */
  const z = spotAt(e), n = Math.min(60, Math.ceil(far(a, z) / 5));
  for (let k = 1; k <= n; k++) {
    const p = { x: a.x + (z.x - a.x) * k / n, y: a.y + (z.y - a.y) * k / n }, i = lodeAt(p);
    if (a.near && i >= 0 && i !== a.from) a.near = null;
    if (a.near && Math.hypot(p.x - a.x0, p.y - a.y0) > CFG.hand.loose[2]) {
      const u = a.near; a.near = null;
      if (!run.pull && takable(u)) { run.drag = null; run.pull = { u, x: p.x, y: p.y, x0: a.x0, y0: a.y0, dx: 0, dy: 0, far: 0, at: a.at, id: e.pointerId, tap: { x: a.x0, y: a.y0 }, on: false }; return drawOut(run.pull, e); }
    }
    const m = closest(run.mon.filter(m => sly(m) && !m.call && m.due < m.hp), m => Math.hypot(m.x - p.x, m.y - (m.k.gulp ? 14 : m.fly ? 13 : 8) - p.y), 10);
    if (m) call(m); else if (i >= 0 && far(midOf(i), p) < 7) mark(i);
  }
  Object.assign(a, z);
});
addEventListener('keydown', e => {
  if (mode === 'lobby' && e.code === 'Escape') $('panel').hidden ? prune() : closeSheet();
  if (mode !== 'play') return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!run.end) paused ? resume() : pause(); return; }
  if (paused || e.repeat || !/^Digit[1-9]$/.test(e.code)) return;
  wake(); e.shiftKey ? ascend(handOf()[e.code[5] - 1]) : use(handOf()[e.code[5] - 1]);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !paused && !run.end) pause(); });
/* 손가락 그림을 누를 곳에 놓는다 */
let pointed = '';
function point() {
  let x = 0, y = 0, on = '', way = '';
  if (run.hint && !paused && !still()) {
    const box = $('app').getBoundingClientRect(), jail = run.hint.jail && run.mon.find(holds), grub = !run.hint.id && !run.hint.top && !run.hint.cage && !run.hint.jail && !run.hint.thing && run.hint.ore === undefined && !run.hint.sling && run.mon.filter(biting).sort((a, b) => a.x + a.y - b.x - b.y)[0];
    const put = (X, Y) => { x = (X + main.x) * main.k; y = (Y + main.y) * main.k; };
    if (run.hint.ore !== undefined) { const p = midOf(run.hint.ore); put(p.x, p.y + 1); on = 'ore'; }
    else if (run.hint.sling) {
      /* 연장에서 휙 긋고 떼는 시늉을 되풀이한다. 놓으면 어디로 날아갈지도 함께 그린다 */
      const o = run.hint.sling, q = calm ? 1.2 : (performance.now() - run.hint.from) / 1000 % 1.9, z = ease((q - 0.5) / 0.4), d = 8 + z * 34;
      o.on = q > 0.55 && q < 1.4;
      if (q < 1.55) { put(o.u.x + o.dx * (z ? d : 0), o.u.y - 4 + o.dy * (z ? d : 0)); on = 'sling'; way = q > 0.3 && q < 1.3 ? 'hold' : 'free'; }
    }
    else if (run.hint.top) { const r = $('top-' + run.hint.top)?.getBoundingClientRect(); if (r) { x = r.left - box.left + r.width * 0.5; y = r.top - box.top + r.height * 0.5; on = 'top'; } }
    else if (run.hint.id) { const r = $('hand-' + run.hint.id).getBoundingClientRect(); x = r.left - box.left + r.width * 0.5; y = r.top - box.top + r.height * 0.45; on = 'card'; }
    else if (run.hint.cage && run.cage) { const p = midOf(run.cage.i); x = (p.x + main.x) * main.k; y = (p.y + 7 + main.y) * main.k; on = 'cage'; }
    else if (run.hint.thing) { const o = run.hint.thing; x = (o.x + (o.id === 'boulder' ? o.way[0] * 11 : 0) + main.x) * main.k; y = (o.y - (o.id === 'boulder' ? 2 - o.way[1] * 3 : o.post ? 6 : 0) + main.y) * main.k; on = 'thing'; }
    else if (jail) { x = (jail.x + main.x) * main.k; y = (jail.y - 4 + main.y) * main.k; on = 'jail'; }
    else if (grub) { x = (grub.x + main.x) * main.k; y = (grub.y - 8 + main.y) * main.k; on = 'grub'; }
  }
  const s = on && `${on},${way},${Math.round(x)},${Math.round(y)}`;
  if (s === pointed) return;
  pointed = s;
  $('finger').hidden = !on; $('finger').className = way;
  if (on) { $('finger').style.left = x + 'px'; $('finger').style.top = y + 'px'; }
}

/* ================= 시작과 끝 ================= */
/* 스킬 카드 하나. t는 끝없는 굴에서 고른 카드대로 달라진 연장이다 */
const cardOf = (id, lv, t = null, form = formOf(lv)) => `<button class="card ${heroOf(id).role}" id="hand-${id}" data-id="${id}" aria-label="${t ? `${heroOf(id).name}, ${t.arts.map(a => textOf(heroOf(a), lv)).join(', ')}` : labelOf(heroOf(id), lv)}"><i class="full"></i>${cardPic(id, 'off', form, t)}${cardPic(id, 'on', form, t)}${cardPic(id, 'dead', form, t)}<b class="cool"></b><span class="hp"><i></i></span></button>`;
/* 위쪽 오른쪽 구석의 단추. 맨 처음의 20초에는 건너뛰기다 */
const knob = skip => { const b = $('stop'); b.firstElementChild.dataset.pic = skip ? 'skip' : 'pause'; b.setAttribute('aria-label', skip ? '건너뛰기' : '잠시 멈추기'); };
/* 맨 처음의 20초(config.js의 TALE) */
function overture() {
  wake(); knob(true);
  mode = 'play'; paused = false; stages = [];
  dress(CAVES[TALE.cave]);
  $('lobby').hidden = true; $('play').hidden = false; closeSheet();
  $('hand').innerHTML = TALE.deck.map(id => cardOf(id, TALE.lv)).join(''); $('hand').dataset.n = TALE.deck.length; $('hand').style.setProperty('--of', TALE.deck.length);
  for (const k in shown) delete shown[k];
  run = null; for (const k of ['ore', 'mon']) { $('g-' + k).classList.remove('full'); $('g-' + k).hidden = false; }
  newRun(1, null, null, TALE); hud();
}
function start(sack = null) {
  wake(); knob(false);
  mode = 'play'; paused = false; stages = [];
  dress(save.rich ? LODE : save.floor);
  $('lobby').hidden = true; $('play').hidden = false; closeSheet();
  const team = crewOf(save.floor); $('hand').innerHTML = team.map(id => cardOf(id, save.lv[id])).join('');
  $('hand').dataset.n = team.length; $('hand').style.setProperty('--of', team.length);
  for (const k in shown) delete shown[k];
  run = null;
  if (save.rich) $('g-mon').firstElementChild.src = srcOf(small('coin', 32));
  $('g-mon').classList.remove('full');
  newRun(save.floor); $('g-mon').hidden = !run.need.mon && !run.rich;
  if (sack) Object.assign(run, { sack, fall: true });   // 위층의 문에서 바로 떨어져 내려왔다
  for (const u of run.heroes) if (u.apex) $('hand').insertAdjacentHTML('beforeend', `<button class="peak" id="top-${u.id}" data-top="${u.id}" style="--n:${team.indexOf(u.id)}" aria-label="${u.h.name}의 초월. ${GROWTH[u.id][4][0]}">${small('peak', 46)}</button>`);
  hud();
}
/* 창. 크기는 언제나 같다. kind는 바탕이다. stone white 흰 돌판, rays 카드를 고르는 빛살 */
function sheet(html, first, label, kind = 'stone white') {
  $('sheet').className = kind; $('sheet').innerHTML = html; $('sheet').scrollTop = 0;
  $('sheet').setAttribute('aria-label', label);
  $('panel').hidden = false;
  $('sheet').querySelector(first).focus({ preventScroll: true });
  const cv = $('sheet').querySelector('canvas');
  if (cv) stages = [stage(cv, cv.dataset.show || 'how')];
}
function closeSheet() { $('panel').hidden = true; $('sheet').innerHTML = ''; stages = []; if (mode !== 'lobby') return; if (!$('tree').hidden) gazeAt(); else if (tab === 'box') stand(); }
/* 하는 법. 글은 두 줄뿐이고, 작은 광산에서 한 판이 되풀이된다 */
const MOVIE = '<canvas class="movie" role="img" aria-label="광물을 누르거나 죽 그으면 연장이 뛰어들어 내리찍고, 잇달아 캐면 값이 불어난다. 연장 곁을 휙 그으면 그쪽으로 팽그르르 돌며 날아가 튕긴다. 캔 광물은 가운데 문에 박히고, 광물과 몬스터를 다 채우면 문이 열린다. 카드가 밝아지면 눌러서 스킬을 쓴다. 밤벌레가 시계를 뜯어 먹거나 창살거미가 연장을 가두면 두드려서 잡는다. 시간이 다 되면 닭이 울고 도깨비는 그냥 연장이 된다."></canvas>';
const TELL = '<b>닭이 울기 전에 광물과 몬스터를 다 채워라</b><span>광물을 눌러 캐고, 카드를 눌러 스킬을 쓴다</span>';
const guide = () => sheet(`${MOVIE}<p class="tell">${TELL}</p><div class="act">${pageKey(save.top > 2)}<button class="stone btn" data-do="resume" aria-label="닫기">${small('check', 40)}</button></div>`, '[data-do=resume]', '하는 법');
/* 저장을 바꾸는 단추. 다른 저장이 없으면 바로 새로 시작하고, 있으면 저장 창을 연다 */
const pageKey = on => PAGES.some((_, n) => n !== book && used(n)) ? '<button class="stone dark btn2" data-do="books">저장 바꾸기</button>' : on ? '<button class="stone dark btn2" data-do="begin">맨 처음부터 새로 해 보기</button>' : '';
/* 저장 창. 권마다 데려가는 연장과 깬 층과 엽전이 보인다. 누르면 그 저장을 편다 */
function books() {
  const crew = s => { dressUp(s.hat); const out = s.deck.map(id => toolPic(id, 40, 36, 'on', '', formOf(s.lv[id] || 1))).join(''); dressUp(); return `<span class="set">${out}</span>`; };
  const rows = PAGES.map((_, n) => n).filter(n => n === book || used(n)).map(n => { const here = n === book, s = here ? save : open3(n), at = s.top ? `지하 ${s.top}층까지 깼다` : '아직 1층이다'; return `<button class="${here ? 'here' : ''}" data-book="${n}" aria-label="${here ? '지금 저장' : '이 저장으로 바꾸기'}. ${at}. ${s.gold}냥">${crew(s)}${here ? small('check', 30) : '<i></i>'}<p>${at}</p><b>${small('coin', 20)}${comma(s.gold)}</b></button>`; });
  if (used() && spare() >= 0) rows.push(`<button data-do="begin">${small('add', 40)}<p>맨 처음부터 새로 해 보기</p></button>`);
  sheet(`<h2 class="cap">저장</h2><div class="rows saves">${rows.join('')}</div><div class="act"><button class="stone btn" data-do="resume" aria-label="닫기">${small('check', 40)}</button></div>`, '[data-do=resume]', '저장');
}
/* 멈춤 창. 데려온 연장을 눌러 보면 무슨 일을 하는지 나온다. 첫 칸은 하는 법이다 */
let peek = '';
function pause() {
  paused = true;
  if (run.tale) return sheet(`${MOVIE}<p class="tell">${TELL}</p><div class="act"><button class="stone btn" data-do="resume" aria-label="계속하기">${small('go', 44)}</button></div>`, '[data-do=resume]', '하는 법');
  if (run.dive) return rest();
  const team = run.heroes.map(u => u.id);   // 이번 판에 캐낸 연장도 들어 있다
  if (peek !== 'how' && !team.includes(peek)) peek = save.runs ? team[0] : 'how';
  const h = peek !== 'how' && heroOf(peek), side = (k, name, pic) => `<button class="stone dark side" data-do="${k}" aria-label="${name}">${pic}</button>`;
  const tiles = ['how', ...team].map(k => { const t = heroOf(k), cls = k === peek ? 'sel' : ''; return `<button class="tool stone ${t ? t.role : 'ask'} ${cls}" data-peek="${k}" aria-label="${t ? t.name : '하는 법'}" aria-pressed="${k === peek}">${t ? toolPic(k, 150, 100, 'on', '', undefined, team.length > 5 ? 64 : form2wide(levelOf(k))) : small('help', 34, PAPER)}</button>`; }).join('');
  sheet(`<div class="show ${h ? h.role : 'ask'}">${h ? `<canvas class="movie" data-show="${peek}" role="img" aria-label="${h.name}의 스킬"></canvas>` : MOVIE}<h3 class="tag">${h ? tagOf(h) : '<span>하는 법</span>'}</h3></div><p class="tell">${h ? tellOf(h, true) : TELL}</p><div class="picks">${tiles}</div>
    <div class="act four">${side('quit', '번 것만 챙겨서 나가기', small('out', 32, PAPER))}${side('tune', '배경음악 켜고 끄기', '')}${side('mute', '효과음 켜고 끄기', '')}<button class="stone btn" data-do="resume" aria-label="계속하기">${small('go', 44)}</button></div>`, '[data-do=resume]', '잠시 멈춤');
  ears();
}
/* 끝없는 굴의 멈춤 창. 연장과 가진 카드를 눌러 보면 무엇을 하는지 나온다 */
let peep = 't0';
function rest() {
  const d = run.dive, n = +peep.slice(1), o = peep[0] === 'c' ? d.took[n] : null, t = o ? null : d.team[n] || d.team[0], h = t && heroOf(t.id), w = o && wordOf(o, d), form = formOf(DEEP.lv(d.floor));
  const side = (k, name, pic) => `<button class="stone dark side" data-do="${k}" aria-label="${name}">${pic}</button>`, says = t ? [...t.arts.map(a => sayOf(a, d.floor)), h.self] : w.text;
  sheet(`<div class="show ${h ? h.role : 'ask'}">${o ? `<div class="movie shown">${artPic(o, d, 256)}</div>` : `<canvas class="movie" data-show="${t.arts[0]}" role="img" aria-label="${h.name}의 스킬"></canvas>`}<h3 class="tag">${h ? tagOf(h) : `<span>${w.name}</span>`}</h3></div><p class="tell ${o ? 'long' : ''}"><b>${says[0]}</b><span>${says[1]}</span></p>
    <div class="picks">${d.team.map((t, k) => `<button class="tool stone ${heroOf(t.id).role} ${!o && t === (d.team[n] || d.team[0]) ? 'sel' : ''}" data-peek="t${k}" aria-label="${heroOf(t.id).name}">${matePic(t, d.team.length > 4 ? 82 : 104, 92, form)}</button>`).join('')}</div>${tookRow(d)}
    <div class="act four">${side('quit', '나가기. 이 층부터 이어서 할 수 있다', small('out', 32, PAPER))}${side('tune', '배경음악 켜고 끄기', '')}${side('mute', '효과음 켜고 끄기', '')}<button class="stone btn" data-do="resume" aria-label="계속하기">${small('go', 44)}</button></div>`, '[data-do=resume]', '잠시 멈춤');
  if (o) $('sheet').querySelector(`[data-took="${n}"]`)?.classList.add('sel');
  ears();
}
function resume() { paused = false; closeSheet(); }
/* 별난 몬스터와 왕을 소개하는 창. 첫 화면에서 그림을 누르면 열리고, 처음 만나는 것이 있으면 들어가기 전에 한 번 저절로 열린다 */
let foe = '';
const foesOf = f => save.rich ? ['lode'] : [thingAt(f), ...(kingOf(f) ? [kingOf(f).id] : castOf(f))].filter(Boolean);   // 그 층에서 만나는 것들. 물건이 앞에 온다
const whoOf = id => id === 'lode' ? { ...LODE, id } : THINGS[id] ? { ...THINGS[id], id, king: false, tag: '물건' } : monOf(id);
const goIn = () => { if (!save.epic) return overture(); const id = (save.rich || save.floor >= CFG.boss) && foesOf(save.floor).find(id => !save.seen.includes(id)); id ? meet(id, true) : start(); };   // 첫 왕을 만나기 전까지는 창 없이 바로 들어가고, 처음 보는 것에는 굴 안에서 이름표가 붙는다
function meet(id, go = false) {
  const k = whoOf(id), team = foesOf(save.floor); foe = id;
  const tiles = team.length > 1 ? `<div class="picks">${team.map(j => `<button class="tool stone foe ${j === id ? 'sel' : ''}" data-foe="${j}" aria-label="${whoOf(j).name}" aria-pressed="${j === id}">${small(j, 62)}</button>`).join('')}</div>` : '';
  sheet(`<div class="show foe"><canvas class="movie" data-show="${id}" role="img" aria-label="${k.name}. ${k.text.join('. ')}"></canvas><h3 class="tag"><span>${k.name}</span><i>${k.tag || (k.king ? '왕' : '몬스터')}</i></h3></div><p class="tell"><b>${k.text[0]}</b><span>${k.text[1]}</span></p>${tiles}
    <div class="act"><button class="stone btn" data-do="${go ? 'met' : 'resume'}" aria-label="${go ? '들어가기' : '닫기'}">${small(go ? 'go' : 'check', go ? 44 : 40)}</button></div>`, `[data-do=${go ? 'met' : 'resume'}]`, k.name);
}
/* 끝난 그림. 이기면 닭은 아직 자고 모두 웃으며 펄쩍 뛴다. 날이 밝았으면 볕 든 굴에 그냥 연장으로 누워 있고, 모두 쓰러졌으면 어두운 굴에 누워 있다 */
const endPic = (win, why) => {
  const crowd = run.heroes, cv = canvas(304 * 3, 154 * 3), g = cv.getContext('2d'), th = run.th, w = 304 / 2.7, h = 154 / 2.7, room = (c, r) => r > 1 || (r === 1 && c > 0 && c < 6), dawn = why === 'dawn', low = h - 9.5;
  g.scale(8.1, 8.1);
  drawCave(g, 8, 6, room, th, [0, 0, w, h]);
  if (win) { g.save(); g.translate(w / 2, 30); g.globalAlpha = 0.5; for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); cut(g, [-3.4, 0, 0, -90, 3.4, 0], i % 2 ? '#ffe58c' : GOLD); } g.restore(); for (let i = 0; i < 26; i++) cut(g, [-1.2, -0.5, 1, -0.8, 1.3, 0.6, -0.8, 0.8], [RED, GOLD, FIRE, PAPER, '#3a9430'][i % 5], spot(i, 1, 300) * w, spot(i, 2, 300) * h * 0.86, 0.7 + spot(i, 3, 300) * 0.6); }
  if (dawn) { drawLight(g, { at: h * 0.62, from: -4, to: w + 4, top: -40, wide: 26, t: 0 }); g.globalAlpha = 0.34; drawCave(g, 8, 6, room, th, [0, 0, w, h]); g.globalAlpha = 1; }
  if (!win && !dawn) { g.globalAlpha = 0.55; g.fillStyle = INK; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
  crowd.forEach((u, i) => {
    const n = crowd.length, gap = Math.min(25, 78 / n), x = w / 2 - 7 + (i - (n - 1) / 2) * gap, dim = 'rgba(40,28,8,.25)', k = Math.min(1, 3.6 / n);
    if (win) {
      const up = [6, 1.5, 5, 2, 6][i % 5], s = { ...inks(ROLES[u.h.role].color, th), form: u.form, joy: true, flip: i > (n - 1) / 2 };
      g.save(); g.translate(x + up * SUN[0], low + up * SUN[1]); g.scale(k, k); castTool(g, u.id, s, dim); g.restore();
      g.save(); g.translate(x, low - up); g.rotate([-0.12, 0.06, 0.12, -0.08, 0.1][i % 5]); g.scale(k * (s.flip ? -1 : 1), k * 1.05); drawTool(g, u.id, s); g.restore();
      return;
    }
    const s = { ...inks(ROLES[u.h.role].color, th, th.face, dawn ? 0.2 : 0.45), form: u.form, still: true };
    g.save(); g.translate(x - 8, low - 3); g.scale(k, k); castTool(g, u.id, { ...s, tilt: 1.42 }, dim); g.rotate(1.42); drawTool(g, u.id, s); g.restore();
  });
  g.save(); g.translate(w - 13, 33); g.scale(0.86, 0.86); drawCock(g, dawn ? 2 : 0, PAPER, '#d8c9a2'); g.restore();
  return cv.toDataURL();
};
/* 졌을 때. 목표를 얼마나 채웠는지 막대로 보여 주고, 무엇을 키우면 되는지 한 줄로 알려 준다 */
const short = why => {
  const part = k => Math.min(1, run.got[k] / Math.max(1, run.need[k])), weak = part('ore') <= part('mon') ? '캐기' : '싸우기';
  const row = (k, p, name, u) => `<div aria-label="${name} ${run.need[k]}${u} 가운데 ${Math.min(run.got[k], run.need[k])}${u}">${small(p, 32)}<i style="--n:${part(k)}"></i><b>${part(k) < 1 ? `${run.got[k]}/${run.need[k]}` : small('check', 28, '#2c7a24')}</b></div>`;
  return `<div class="miss">${row('ore', 'gold', '광물', '개')}${run.need.mon ? row('mon', 'spider', '몬스터', '마리') : ''}</div>${why === 'out' ? '' : `<p class="tip">${run.road ? run.cage ? '갇힌 친구부터 꺼내라' : '연장을 강화하라' : seats() < 2 ? '연장을 강화하거나 다른 연장으로 바꿔라' : `${!run.need.mon ? '캐기' : why === 'down' ? '막기나 돕기' : weak} 연장을 넣거나 강화하라`}</p>`}`;
};
/* 이긴 판이 지킨 시련을 가린다. 전에 깬 것은 old, 이번에 처음 지킨 것은 new다. 새것에는 표시를 남긴다 */
function tried(f) {
  const had = save.badge[f] || 0, list = trialsOf(f).map((t, i) => had >> i & 1 ? 'old' : TRY[t.id](t, run) ? 'new' : '');
  save.badge[f] = list.reduce((n, s, i) => s ? n | 1 << i : n, 0); return list;
}
/* 이어 내려온 층에서 모은 것. 셋째 층의 창에서 한꺼번에 보여 준다 */
const SACK = () => ({ gold: 0, kills: 0, ore: {} }), vipOf = gold => save.vip ? Math.round(gold * (SHOP.vip.more - 1)) : 0;
/* 창 없이 바로 아래층으로 이어 내려간다. 번 엽전은 층마다 바로 저장한다 */
function slip() {
  const f = run.floor, was = run.sack || SACK(), won = run.gold + vipOf(run.gold) + CFG.firstClear(f), ore = { ...was.ore }; for (const id in run.ore) ore[id] = (ore[id] || 0) + run.ore[id];
  save.gold += won; save.pending = 0; save.runs++; save.top = f; save.floor = f + 1; keep();
  start({ gold: was.gold + won, kills: was.kills + run.kills, ore });
}
function finish() {
  if (run.toy) { run.done = true; return; }
  if (run.tale) { save.epic = 1; keep(); return start(SACK()); }
  run.done = paused = true;
  if (run.dive) return landed();
  if (run.slip && run.end.win) return slip();
  const { win, why } = run.end, f = run.floor, rich = run.rich, first = win && !rich && f > save.top, prize = first ? CFG.firstClear(f) : 0, sec = Math.ceil(run.time - 0.001), sack = run.sack || SACK();
  const tests = win && !rich && save.top >= CFG.boss ? tried(f) : [], extra = vipOf(run.gold), won = run.gold + extra + prize + tests.filter(s => s === 'new').length * CFG.trial(f), all = won + sack.gold;
  const had = save.gold; save.gold += won; save.pending = 0; save.runs++;
  /* 모자라던 엽전이 이번에 찼으면 연장통에 다시 별이 뜬다 */
  for (const id of save.open) if (had < priceOf(id) && save.gold >= priceOf(id) && !save.fresh.includes(id)) save.fresh.push(id);
  if (first) save.top = f;
  /* 친구를 가둘 바위가 없던 굴이었다면 여기서 만난다 */
  if (first) for (const h of CREW) if (h.join <= f && !save.lv[h.id]) { save.lv[h.id] = joinLv(); save.fresh.push(h.id); }
  if (win && !rich) { cheerFeats(); save.floor = f + 1; if (++save.lode > LODE.wait && Math.random() < LODE.odds) save.rich = true; }
  keep();
  const dug = id => (run.ore[id] || 0) + (sack.ore[id] || 0), kills = run.kills + sack.kills, got = ORES.filter(o => dug(o.id)).map(o => `<li aria-label="${o.name} ${dug(o.id)}개">${small(o.id, 34)}${dug(o.id)}</li>`); if (win && kills) got.push(`<li aria-label="몬스터 ${kills}마리">${small('spider', 36)}${kills}</li>`);
  /* mate 이번 판에 꺼낸 연장, sale 그 연장을 엽전으로 데려와야 하는가, four 앞 세 층이 끝나 넷이 다 모였는가, room 이제 자리를 살 수 있는가 */
  const mate = run.freed && heroOf(run.freed), sale = mate && !save.lv[mate.id], four = first && f === ROAD, room = first && roomy() && (four || chair()[0] === f), shut = !room && run.cage;
  const next = `<button class="stone ${four && room ? 'dark side' : 'btn'}" data-do="again" aria-label="${win ? `지하 ${save.floor}층으로` : '다시 하기'}">${!win ? small('again', 46) : four && room ? `<b class="to">${small('down', 24, PAPER)}${save.floor}층</b>` : `${small('down', 30)}${save.floor}층`}</button>`;
  sheet(`<div class="deep"><img src="${endPic(win, why)}" alt="">${four ? '' : mate ? `<h3 class="tag mate ${mate.role}" aria-label="${eul(mate.name)} 꺼냈다">${tagOf(mate)}</h3>` : shut ? `<h3 class="tag mate stuck"><span>${small('held', 26)}아직 갇혀 있다</span></h3>` : ''}<h2 class="${win ? 'won' : ''}">${rich ? LODE.name : four ? '넷이 다시 모였다' : win ? `지하 ${f}층 성공` : why === 'dawn' ? '날이 밝았다' : why === 'down' ? '모두 쓰러졌다' : `지하 ${f}층`}</h2></div>
    ${rich ? '' : win ? `<p class="left" aria-label="${sec}초 남기고 끝냈다">${small('tick', 34)}${sec}초 남았다</p>${room ? `<p class="tip">${four ? '자리를 사야 친구를 더 데려간다' : '연장통에서 자리를 하나 더 살 수 있다'}</p>` : ''}` : short(why)}${tests.length ? `<div class="tried">${trialsOf(f).map((t, i) => `<span class="${tests[i]}" role="img" aria-label="시련. ${t.text}. ${tests[i] === 'new' ? `깼다. ${CFG.trial(f)}냥` : tests[i] ? '전에 깼다' : '아직이다'}">${tryPic(t, 30)}${tests[i] === 'new' ? `<b>+${CFG.trial(f)}</b>` : tests[i] ? small('check', 20, '#2c7a24') : ''}</span>`).join('')}</div>` : ''}
    <ul class="got">${got.join('')}</ul><div class="sum" aria-label="모두 ${all}냥">${extra ? packPic('vip', 32) : ''}${small('coin', 34)}${all}</div>
    <div class="act pair ${four && room ? 'turned' : ''}">${four && room ? `${next}<button class="stone btn" data-do="box" aria-label="연장통에서 자리 하나 사기, ${chair()[1]}냥">${small('add', 34)}자리 ${small('coin', 28)}${chair()[1]}</button>` : `${sale ? `<button class="stone side sale ${save.gold < priceOf(mate.id) ? '' : 'near'}" data-do="mate" aria-label="${mate.name}, ${priceOf(mate.id)}냥이면 데려온다">${toolPic(mate.id, 66, 40)}<b>${small('coin', 18)}${priceOf(mate.id)}</b></button>` : room ? `<button class="stone side sale ${save.gold < chair()[1] ? '' : 'near'}" data-do="box" aria-label="연장통에서 자리 하나 사기, ${chair()[1]}냥">${small('add', 38, INK)}<b>${small('coin', 18)}${chair()[1]}</b></button>` : `<button class="stone dark side" data-do="box" aria-label="연장통">${small('box', 44, PAPER)}</button>`}${next}`}</div>`, four && room ? '[data-do=box]' : '[data-do=again]', win ? '해냈다' : '실패');
  if (first || tests.includes('new')) play('buy');
}
function home(to = 'home') {
  mode = 'lobby'; tab = to; paused = false; run = null; pointed = ''; $('finger').hidden = true;
  $('play').hidden = true; $('lobby').hidden = false;
  closeSheet(); lobby(); fit();
}
/* ================= 끝없는 굴의 흐름 =================
   연장 셋을 골라 내려간다. 층을 깨면 카드 셋 가운데 하나를 고르고 바로 아래층이다. 시간이 다 되거나 모두 쓰러지면 끝난다.
   한 번 내려가는 동안의 모든 것이 save.deep.now에 들어 있어서, 창을 닫아도 그 층부터 이어서 한다 */
const DECK = Object.keys(CARDS);   // 카드의 번호
const comrade = id => ({ id, arts: [id], cool: 1, hp: 1, wait: 0 });
/* 처음에 고르는 셋. 캐기, 싸우기, 막기나 돕기가 하나씩이고 세 묶음에 같은 연장이 없다 */
const toolsIn = form => HEROES.slice(0, LETTER.POOL[form || LETTER.FORM]).filter(h => !h.rest);   // 그 형식의 굴에 나오는 연장. 쉬는 연장은 나오지 않는다
const trios = (seed, form = LETTER.FORM) => withDice(luck(seed, 0, 11), () => {
  const of = (...r) => shuffle(toolsIn(form).filter(h => r.includes(h.role)).map(h => h.id)), [a, b, c] = [of('dig'), of('fight'), of('guard', 'help')];
  return [0, 1, 2].map(n => [a[n], b[n], c[n]]);
});
const TAKE = {
  swap(d, a, b) { [a.arts, b.arts] = [b.arts, a.arts]; a.cool *= PLAY.swap; b.cool *= PLAY.swap; },
  borrow(d, a, b) { a.arts.push(b.arts.find(k => !a.arts.includes(k))); a.cool *= 1 + PLAY.many; },
  merge(d, a, b) { Object.assign(a, { rider: b.id, arts: [...new Set([...a.arts, ...b.arts])], cool: Math.max(a.cool, b.cool), hp: Math.max(a.hp, b.hp), big: a.big || b.big, glass: a.glass || b.glass }); d.team = d.team.filter(t => t !== b); },
  twin(d, a) { a.twin = true; }, giant(d, a) { a.big = true; }, glass(d, a) { a.glass = true; },
  tool(d, a, b, o) { d.team.push(comrade(o.a)); },
  duo(d, a, b, o) { d.team.push(comrade(o.a), comrade(o.b)); d.time -= PLAY.duo; },
  trade(d, a, b, o) { d.team[d.team.indexOf(b)] = comrade(o.a); },
  blind(d, a, b, o) { for (const p of o.hid) take(d, p); },
};
/* 카드 o를 받는다. 연장을 바꾸는 카드가 아니면 가진 카드에 더해진다 */
function take(d, o) { const by = id => d.team.find(t => t.id === id); TAKE[o.id] ? TAKE[o.id](d, by(o.a), by(o.b), o) : d.cards.push(o.id); return d; }
/* 함께 가지면 판이 끝나지 않거나 카드가 쓸모없어지는 것 */
const sane = (d, had) => (d.time >= had || d.time > 12) && !(d.cards.includes('haste') && d.team.some(t => t.arts.some(a => GIVES.has(a)))) && !(d.cards.includes('bond') && d.team.some(t => t.glass));
/* 카드 id를 지금 받을 수 있으면 어느 연장에게 쓸지까지 정해서 돌려준다 */
function deckFit(d, id) {
  const c = CARDS[id], list = shuffle([...d.team]), o = { id };
  if (c.not?.some(k => d.cards.includes(k)) || d.cards.some(k => k === id || CARDS[k].not?.includes(id)) || (c.can && !c.can(d))) return null;
  if (c.aim) {
    const a = list.find(t => c.fit(t, d, 0)), b = a && c.aim > 1 && list.find(t => t !== a && c.fit(t, d, 1) && t.arts.some(k => !a.arts.includes(k)));
    if (!a || (c.aim > 1 && !b)) return null;
    o.a = a.id; if (b) o.b = b.id;
  }
  if (c.kind === 'tool') {
    const pool = shuffle(toolsIn(d.form).map(h => h.id).filter(k => !d.team.some(t => t.id === k || t.rider === k))), out = list.find(t => !t.rider);
    o.a = pool[0]; if (id === 'duo') o.b = pool[1]; if (id === 'trade') { if (!out) return null; o.b = out.id; }
  }
  if (id === 'blind') {
    o.hid = []; const w = structuredClone(d);
    for (const k of shuffle(DECK.filter(k => !/tool/.test(CARDS[k].kind) && k !== 'blind'))) { const p = o.hid.length < 2 && deckFit(w, k); if (p) { o.hid.push(p); take(w, p); } }
    if (o.hid.length < 2) return null;
  }
  return sane(take(structuredClone(d), o), d.time) ? o : null;
}
/* 이번에 고를 카드 셋. 차례는 씨앗과 층이 정하므로, 같은 굴에 내려간 사람은 가진 것이 같으면 같은 카드를 본다.
   자리가 남아 있으면 셋 가운데 하나는 연장이고, 앞의 두 층에서 고르지 않은 카드는 쉰다 */
function offers(d) {
  const order = withDice(luck(d.seed, d.floor, 7), () => shuffle([...DECK])), late = new Set((d.past || []).flat()), top = { self: 2, rule: 3, tame: 1, tool: 1 }, out = [], count = {};
  const add = (id, old) => { const k = CARDS[id].kind; if (out.length >= 3 || (count[k] || 0) >= top[k] || (!old && late.has(id)) || out.some(o => o.id === id)) return; const o = withDice(luck(d.seed, d.floor, 8, DECK.indexOf(id)), () => deckFit(d, id)); if (o) { out.push(o); count[k] = (count[k] || 0) + 1; } };
  if (d.team.length < DEEP.most) for (const id of order) if (CARDS[id].kind === 'tool' && !count.tool) add(id, true);
  for (const id of order) add(id);
  for (const id of order) add(id, true);
  return withDice(luck(d.seed, d.floor, 9), () => shuffle(out));
}
/* 새로 내려간다. rival은 견줄 도전장이다 */
function dive(seed, trio, rival = '') {
  const s = save.deep, form = rival && LETTER.open(rival)?.form || LETTER.FORM;
  s.now = { v: DIVE, form, seed, trio, floor: 1, time: DEEP.time, gold: 0, team: trios(seed, form)[trio].map(comrade), cards: [], took: [], log: [], past: [], step: 'dig', offer: null, rival };
  s.runs++; s.best = Math.max(1, s.best); keep(); plunge();
}
/* 지금 층에 들어간다. 카드를 고르다 말았으면 카드부터 다시 보여 준다 */
function plunge() {
  const d = save.deep.now;
  wake(); knob(false);
  if (d.step === 'pick') return deal();
  mode = 'play'; paused = false; stages = [];
  dress(layer(d.floor));
  $('lobby').hidden = true; $('play').hidden = false; closeSheet();
  $('hand').innerHTML = d.team.map(t => cardOf(t.id, DEEP.lv(d.floor), t)).join(''); $('g-mon').hidden = false;
  $('hand').dataset.n = Math.max(3, d.team.length);
  for (const k in shown) delete shown[k];
  run = null;
  newRun(d.floor, null, d);
  hud();
}
/* 문을 열고 받는 시간 */
const gainOf = (d, lap) => Math.round(d.cards.includes('hunt') ? 0 : Math.max(0, DEEP.gain(d.floor) * (d.cards.includes('thick') ? PLAY.thick.gain : 1) * (!d.cards.includes('bet') ? 1 : lap <= PLAY.bet.sec ? PLAY.bet.more : 0) + (d.cards.includes('rooster') ? PLAY.rooster.gain : 0))) - PLAY.feed * d.cards.filter(id => CARDS[id].kind === 'tame').length;
/* 층이 끝났다. 남은 시간과 체력과 스킬을 가지고 내려가 카드를 고른다 */
function landed() {
  const d = run.dive, s = save.deep, left = Math.ceil(run.time - 0.001);
  d.gold += run.gold; save.gold += run.gold; save.pending = 0;
  if (!run.end.win) return perish();
  for (const t of d.team) { const us = run.after.filter(u => u.id === t.id), of = k => us.reduce((n, u) => n + u[k], 0) / us.length; t.hp = Math.min(1, of('hp') + DEEP.rest); t.wait = Math.max(0, of('wait') - 0.2); }
  d.gain = gainOf(d, run.lap); d.left = left; d.time = clamp(left + d.gain, 8, DEEP.cap);
  d.log.push([left]); d.floor++; d.offer = offers(d); d.step = 'pick'; s.best = Math.max(s.best, d.floor); keep();
  deal();
}
/* 고른 카드대로 달라진 연장 하나를 그린다 */
function figure(g, t, o = {}) {
  const th = o.th || look, form = o.form || 0, dye = id => t.glass ? mix(colorOf(id), CLEAR, 0.7) : colorOf(id), s = id => ({ ...inks(dye(id), th, th.face, o.dim || 0), form, look: o.look || [0.6, 0.06], lid: o.lid || 0, joy: o.joy, still: o.still, slant: o.slant || 0, t: 1.1 });
  for (const x of t.twin ? [-6.6, 6.6] : [0]) {
    g.save(); g.translate(x, 0); if (t.big) g.scale(1.26, 1.26); if (!o.air) castTool(g, t.id, { ...s(t.id), tilt: o.tilt }, DIM); if (o.tilt) g.rotate(o.tilt);
    if (o.wings) plume(g, { ...s(t.id), th }); drawTool(g, t.id, s(t.id));
    if (t.rider) { g.translate(0, headOf(t.id, form) + 2); g.scale(RIDE, RIDE); drawTool(g, t.rider, s(t.rider)); }
    g.restore();
  }
}
const matePic = (t, w = 100, h = 80, form = 0, how = '') => pic('mate' + JSON.stringify([t.id, t.big, t.glass, t.twin, t.rider]) + form + how, w, h, g => {
  const [l, , r] = roomOf(t.id, form), up = headOf(t.id, form) * (t.big ? 1.26 : 1) + (t.rider ? headOf(t.rider, form) * RIDE : 0), wide = (r - l) * (t.big ? 1.26 : 1) + (t.twin ? 14 : 0), k = Math.min(h / Math.max(31, 7 - up), w / (wide + 1));
  g.translate(w / 2 - (l + r) / 2 * k, h - 5.4 * k); g.scale(k, k); figure(g, t, { form, joy: how === 'joy' });
});
/* 카드 한 장의 그림. 가로 64, 세로 52짜리 바닥 위에 카드가 하는 일이 그려져 있다 */
const artPic = (o, d, w) => pic('art' + JSON.stringify([o.id, o.a, o.b, d.team.map(t => t.id)]), w, Math.round(w * 52 / 64), g => {
  const th = look, ids = d.team.map(t => t.id), c = CARDS[o.id]; g.scale(w / 64, w / 64); g.fillStyle = mix(th.floor, '#ffffff', 0.12); g.fillRect(0, 0, 64, 52); g.translate(32, 42);
  if (c.art) return c.art(g, { ...o, a: o.a || ids[0], b: o.b || ids[1], who: ids[0], all: ids }, th);
  /* 새로 데려가는 연장은 스킬을 쓰는 모습으로 서 있다 */
  const a = ACTS[o.a], s = { ...inks(colorOf(o.a), th), form: 0, look: [0.7, 0], slant: 0.3, ...a.pose }; g.translate(0, 1); g.scale(1.18, 1.18); a.back?.(g, s); g.save(); g.translate(a.dx, 0); castTool(g, o.a, { ...s, tilt: a.tilt }, DIM); g.rotate(a.tilt); drawTool(g, o.a, s); g.restore(); a.front(g, s);
});
const sayOf = (id, f) => { const h = heroOf(id), lv = GROWS.has(id) ? DEEP.lv(f) : Math.min(CFG.maxLv, DEEP.lv(f)); return GIVES.has(id) ? h.text(Math.max(1, Math.round(skillVal(h, lv) * PLAY.clock * DEEP.fade(f)))) : id === 'demon' ? h.text(0, PLAY.pact) : textOf(h, lv); };
const wordOf = (o, d) => { const c = CARDS[o.id]; return { name: typeof c.name === 'function' ? c.name(o) : c.name, text: c.text(o, id => sayOf(id, d.floor)), role: o.id === 'tool' ? heroOf(o.a).role : '' }; };
/* 카드 한 장. n이 없으면 고르는 카드가 아니라 보여 주기만 하는 카드다 */
const dealOf = (o, d, n) => { const w = wordOf(o, d); return `<${n === undefined ? 'div' : 'button'} class="deal stone white ${w.role ? 'new ' + w.role : ''}" ${n === undefined ? '' : `data-take="${n}"`}>${artPic(o, d, 128)}<span><b>${w.name}${w.role ? `<i>${ROLES[w.role].name}</i>` : ''}</b><em>${w.text[0]}</em><small>${w.text[1]}</small></span></${n === undefined ? 'div' : 'button'}>`; };
/* 아래에 나란히 서서 카드를 올려다보는 연장들 */
const crowdPic = d => { const n = d.team.length; return pic('crowd' + JSON.stringify([d.team.map(t => [t.id, t.big, t.glass, t.twin, t.rider]), d.cards.includes('wings'), d.floor > 4]), 312, 58, g => { d.team.forEach((t, i) => { const gap = Math.min(76, 300 / n), k = Math.min(1.5, gap / 34); g.save(); g.translate(156 + (i - (n - 1) / 2) * gap, 50); g.scale(k, k); figure(g, t, { form: formOf(DEEP.lv(d.floor)), look: [(156 - i * gap) / 900, -0.8], wings: d.cards.includes('wings') && !heroOf(t.id).air, joy: true }); g.restore(); }); }).replace('<img', '<img class="crowd"'); };
/* 도전장의 주인과 견준 한 줄. 바로 앞 층에서 남긴 시간을 견준다 */
const rivalOf = d => d?.rival ? LETTER.open(d.rival) : null;
const callOf = r => r.name || '이름 없는 도깨비';
function pace(d) {
  const r = rivalOf(d); if (!r) return '';
  const e = r.log[d.floor - 2], mine = d.log.at(-1)[0], gap = e ? mine - e[0] : 0, id = e && DECK[e[1]];
  return `<p class="pace">${small('flag', 24)}${e ? gap ? `${callOf(r)}보다 ${Math.abs(gap)}초 ${gap > 0 ? '앞섰다' : '뒤졌다'}` : `${josa(callOf(r), '과', '와')} 똑같다` : `${callOf(r)}보다 깊이 내려왔다`}</p>`;
}
/* 카드 고르는 창 */
let picking = false;
function deal() {
  const d = save.deep.now; picking = false;
  if (!d.offer?.length) { d.offer = offers(d); keep(); }
  const line = pace(d);
  sheet(`<div class="pass"><b>지하 ${d.floor - 1}층 통과</b><span aria-label="남은 시간 ${d.left}초, 받은 시간 ${d.gain}초">${small('tick', 30)}${Math.round(d.time)}${d.gain ? `<i class="${d.gain > 0 ? '' : 'cut'}">${d.gain > 0 ? '+' : ''}${d.gain}</i>` : ''}</span></div>${line}
    ${d.offer.map((o, n) => dealOf(o, d, n)).join('')}${crowdPic(d)}`, '[data-take]', '카드 셋 가운데 하나를 골라라', 'rays');
}
/* 고른 카드가 튀어 오르고 나머지는 물러난다. 그러고는 바로 아래층이다 */
function pick(n) {
  const d = save.deep.now, o = d?.offer?.[n], all = [...$('sheet').querySelectorAll('.deal')];
  if (!o || picking) return;
  picking = true; take(d, o); d.took.push(o); d.log.at(-1).push(DECK.indexOf(o.id), HEROES.findIndex(h => h.id === o.a) + 1);
  d.past = [d.offer.map(p => p.id), ...(d.past || []).slice(0, 1)]; d.offer = null; d.step = 'dig'; keep(); play('seat');
  const go = () => o.hid ? reveal(o, d) : plunge();
  if (calm || !all.length) return go();
  all.forEach((el, k) => el.animate(k === n ? [{ transform: 'none' }, { transform: 'scale(1.05)' }, { transform: 'scale(1.03)' }] : [{ transform: 'none', opacity: 1 }, { transform: 'scale(.94)', opacity: 0.25 }], { duration: 300, fill: 'forwards' }));
  setTimeout(() => { if (save.deep.now === d && picking) go(); }, 330);
}
/* 뒤집힌 카드 둘이 무엇이었는지 보여 준다 */
const reveal = (o, d) => sheet(`<div class="pass"><b>뒤집힌 카드 둘</b></div>${o.hid.map(p => dealOf(p, d)).join('')}${crowdPic(d)}<div class="act"><button class="stone btn" data-do="plunge">${small('down', 30)}지하 ${d.floor}층</button></div>`, '[data-do=plunge]', '뒤집힌 카드', 'rays');
/* 가진 카드들. 누르면 무엇이었는지 나온다 */
const tookRow = d => d.took.length ? `<div class="took" style="--m:${d.took.length < 7 ? d.took.length : d.took.length < 13 ? 6 : 8}" role="list" aria-label="가진 카드">${d.took.map((o, n) => `<button data-took="${n}" aria-label="${wordOf(o, d).name}">${artPic(o, d, 64)}</button>`).join('')}</div>` : '';
/* 층마다 남긴 시간. 금빛 기둥은 나, 붉은 깃발은 도전장의 주인이다 */
const graph = (d, r) => { const n = Math.max(d.log.length, 6), w = 312, h = 58, wide = (w - 8) / n, y = s => (h - 17) * (1 - Math.min(1, s / DEEP.cap)) + 3; return pic('graph' + JSON.stringify([d.log, r?.log]), w, h, g => {
  cut(g, block(0, h - 14, w, h - 12, 0), INK); g.font = '800 11px Yeonjang,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const x = 4 + i * wide, on = d.log[i], e = r?.log[i]; if (on) { cut(g, block(x + 2, y(on[0]), x + wide - 2, h - 14, 1.4), '#b97a08'); cut(g, block(x + 2, y(on[0]), x + wide - 5, h - 14, 1.4), GOLD); }
    if (e) { cut(g, block(x + 1, y(e[0]) - 1.4, x + wide - 1, y(e[0]) + 1.4, 0.8), RED); }
    g.fillStyle = '#665a3e'; if (n < 16 || !(i % 2)) g.fillText(i + 1, x + wide / 2, h - 5);
  }
}).replace('<img', '<img class="graph"').replace('alt=""', `alt="층마다 남긴 시간: ${d.log.map((e, i) => `${i + 1}층 ${e[0]}초`).join(', ')}"`); };
/* 끝났다. 어디까지 내려갔는지, 무엇을 골랐는지, 도전장의 주인보다 깊은지 보여 준다 */
function perish() {
  const d = run.dive, s = save.deep, why = run.end.why, part = (Math.min(1, run.got.ore / run.need.ore) + Math.min(1, run.got.mon / run.need.mon)) / 2, first = s.was > 0 && d.floor > s.was, r = rivalOf(d);
  const me = { form: d.form || 1, seed: d.seed, trio: d.trio, floor: d.floor, part, log: d.log.map(e => [e[0], e[1] ?? 0, e[2] ?? 0]), name: s.name };
  s.last = LETTER.pack(me); s.was = Math.max(s.was, d.floor); s.now = null; keep();
  const won = r && LETTER.rank(me, r) < 0, gap = r && d.floor - r.floor;
  sheet(`<div class="deep"><img src="${endPic(false, why)}" alt=""><h2 class="${first || won ? 'won' : ''}">지하 ${d.floor}층</h2></div>
    <p class="left">${r ? `${small('flag', 30)}${gap ? `${callOf(r)}보다 ${Math.abs(gap)}층 ${gap > 0 ? '깊이 갔다' : '모자랐다'}` : won ? `${josa(callOf(r), '을', '를')} 조금 앞섰다` : `${callOf(r)}에게 조금 모자랐다`}` : first ? `${small('flag', 30)}가장 깊이 내려왔다` : why === 'dawn' ? '날이 밝았다' : why === 'down' ? '모두 쓰러졌다' : `가장 깊이 간 층은 ${s.best}층이다`}</p>
    ${d.log.length ? graph(d, r) : ''}${tookRow(d)}<div class="sum" aria-label="모두 ${d.gold}냥">${small('coin', 34)}${d.gold}</div>
    <div class="act pair"><button class="stone dark side" data-do="duel" aria-label="도전장">${small('letter', 44, PAPER)}</button><button class="stone btn" data-do="deep" aria-label="다시 내려가기">${small('again', 46)}</button></div>`, '[data-do=deep]', `지하 ${d.floor}층에서 끝났다`, 'stone white tight');
  shownDive = d;
}
let shownDive = null;   // 결과 창에 카드를 보여 주고 있는 판

/* 처음에 셋을 고르는 창 */
let start3 = null;   // { seed, rival }
function gather(seed = Math.floor(Math.random() * 2 ** 30), rival = '') {
  start3 = { seed, rival }; const r = rival && LETTER.open(rival);
  sheet(`<div class="pass"><b>함께 내려갈 셋을 골라라</b></div>${r ? `<p class="pace">${small('flag', 24)}${josa(callOf(r), '이', '가')} 지하 ${r.floor}층까지 간 굴이다</p>` : ''}
    ${trios(seed, r ? r.form : LETTER.FORM).map((ids, n) => `<button class="deal trio stone white" data-trio="${n}" aria-label="${ids.map(id => heroOf(id).name).join(', ')}">${ids.map(id => `<span class="${heroOf(id).role}">${matePic({ id }, 86, 74)}<b>${heroOf(id).name}</b><i>${ROLES[heroOf(id).role].name}</i></span>`).join('')}</button>`).join('')}
    <div class="act"><button class="stone dark side wide" data-do="resume" aria-label="닫기">${small('out', 30, PAPER)}</button></div>`, '[data-trio]', '함께 내려갈 셋을 골라라', 'rays');
}

/* ---------- 겨루기 ----------
   마지막 판의 도전장을 복사해서 보내고, 받은 도전장을 붙여 넣으면 같은 굴에 내려가 겨룬다 */
const linkOf = code => `${CFG.link}#d-${code}`;
const rivals = () => save.deep.rivals.map(r => LETTER.open(r.code)).filter(r => r?.floor);
/* 도전장을 받는다. 새것이면 목록에 넣고 돌려준다. 못 읽으면 왜인지 글로 돌려준다 */
function receive(text) {
  const r = LETTER.open(text), s = save.deep;
  if (!r) return '도전장이 아니거나 글자가 빠졌다';
  if (r.old) return '다른 판에서 만든 도전장이라 읽을 수 없다';
  if (r.code !== s.last && !s.rivals.some(o => o.code === r.code)) { s.rivals.unshift({ code: r.code }); s.rivals = s.rivals.slice(0, 20); keep(); }
  return r;
}
function arena(note = '') {
  const top = $('duel').querySelector('canvas'); if (!hung.some(f => f.cv === top)) hang(top, HALLS.duel(172), () => tab === 'duel' && $('panel').hidden);
  const s = save.deep, me = s.last && LETTER.open(s.last), mine = me && !me.old ? me : null, list = [...rivals(), ...(mine ? [{ ...mine, me: true }] : [])].sort(LETTER.rank);
  $('letters').innerHTML = `<div class="mine">${mine ? `<b>${small('letter', 34, PAPER)}지하 ${mine.floor}층</b><span><input id="nick" maxlength="${LETTER.NAME}" value="${s.name.replace(/["<>&]/g, '')}" placeholder="이름" aria-label="이름" autocomplete="off" enterkeyhint="done"><button class="stone btn" data-do="copy">도전장 복사</button></span>` : `<b>${small('letter', 34, PAPER)}한 번 내려갔다 오면 도전장이 생긴다</b>`}</div>
    <input id="paste" placeholder="받은 도전장 붙여 넣는 곳" aria-label="받은 도전장 붙여 넣는 곳" autocomplete="off" autocapitalize="off" spellcheck="false">
    <p class="note" role="status">${note || (list.length ? list.length > 1 ? '' : '붙여 넣으면 같은 굴에서 겨룬다' : '')}</p>
    ${list.length ? '' : `<div class="rows">${[['letter', '끝없는 굴에 한 번 내려갔다 오면 도전장이 생긴다. 친구에게 보내라'], ['down', '받은 사람은 똑같은 굴에 내려간다'], ['flag', '더 깊이 내려간 쪽이 이긴다. 연장의 단계는 모두 같다']].map(([p, text]) => `<div>${small(p, 38)}<p>${text}</p></div>`).join('')}</div><button class="stone btn" data-do="deep">끝없는 굴로 ${small('go', 22)}</button>`}<ol class="board" ${list.length ? '' : 'hidden'}>${list.map((r, n) => `<li class="${r.me ? 'me' : ''}"><i>${n + 1}</i><b>${r.me ? s.name || '나' : callOf(r)}</b><em>지하 ${r.floor}층</em>${r.me ? '' : `<button class="stone btn" data-rival="${r.code}" aria-label="${josa(callOf(r), '과', '와')} 겨루기">${small('go', 24)}</button>`}</li>`).join('')}</ol>`;
}
/* 복사가 막힌 곳에서는 글자를 골라 둔 칸을 보여 준다 */
async function copyLetter() {
  const s = save.deep, mine = LETTER.open(s.last), code = LETTER.pack({ ...mine, name: s.name }), text = linkOf(code); s.last = code; keep();
  const note = $('letters').querySelector('.note');
  try { await navigator.clipboard.writeText(text); note.textContent = '복사했다. 친구에게 보내라'; play('stud', 0.6); } catch { const box = $('paste'); box.value = text; box.focus(); box.select(); note.textContent = '위 칸의 글자를 길게 눌러 복사하라'; }
}
$('letters').addEventListener('input', e => {
  if (e.target.id === 'nick') { save.deep.name = [...e.target.value.replace(/[<>&"'`]/g, '')].slice(0, LETTER.NAME).join(''); keep(); }
  if (e.target.id !== 'paste' || e.target.value.length < 12) return;
  const r = receive(e.target.value); play(typeof r === 'string' ? 'no' : 'seat');
  if (typeof r === 'string') { $('letters').querySelector('.note').textContent = r; return; }
  arena(r.code === save.deep.last ? '내가 만든 도전장이다' : `${callOf(r)}의 도전장을 받았다. 화살표를 누르면 겨룬다`);
});
$('letters').addEventListener('click', e => {
  const code = e.target.closest('[data-rival]')?.dataset.rival, r = code && LETTER.open(code); wake();
  if (r) { play('card'); return gather(r.seed, r.code); }
  if (e.target.closest('[data-do=copy]')) copyLetter();
  if (e.target.closest('[data-do=deep]')) { play('tick'); goTab('deep'); }
});
/* 도전장이 적힌 주소로 들어왔다 */
function knock() {
  const code = /^#d-([0-9A-Za-z]{12,})$/.exec(location.hash)?.[1]; if (!code || mode !== 'lobby') return;
  const known = save.deep.rivals.some(r => r.code === code) || save.deep.last === code, r = receive(code); if (known || typeof r === 'string') return;
  closeSheet(); tab = 'duel'; lobby(); fit(); arena(`${callOf(r)}의 도전장이 왔다. 화살표를 누르면 겨룬다`);
}
addEventListener('hashchange', knock);

/* 끝없는 굴의 첫 화면 */
function cellar() {
  const s = save.deep, d = s.now, all = [...rivals(), ...(s.best ? [{ floor: s.best, part: 0, me: true }] : [])].sort(LETTER.rank), at = all.findIndex(r => r.me) + 1;
  $('best').hidden = !s.best; $('best').innerHTML = `<span class="goal">${small('flag', 28)}가장 깊이 지하 ${s.best}층</span>${all.length > 1 && at ? `<span class="goal">${all.length}명 가운데 ${at}등</span>` : ''}`;
  $('dive').innerHTML = d ? `지하 ${d.floor}층 이어 하기` : '들어가기'; $('dive').className = 'stone btn' + (d ? ' long' : '');
  $('anew').hidden = !d; $('plunge').className = d ? 'more' : '';
  $('anew').innerHTML = small('again', 32, PAPER);
}
$('dive').addEventListener('click', () => { wake(); play('card'); save.deep.now ? plunge() : gather(); });
$('anew').addEventListener('click', () => { wake(); play('tick'); gather(); });

$('sheet').addEventListener('click', e => {
  const on = k => e.target.closest(`[data-${k}]`)?.dataset[k];
  if (on('take')) return pick(+on('take'));
  if (on('trio')) { play('seat'); return dive(start3.seed, +on('trio'), start3.rival); }
  if (on('took')) {
    play('tick'); if (run?.dive && !run.end) { peep = 'c' + on('took'); return rest(); }
    const d = shownDive, w = wordOf(d.took[+on('took')], d); $('sheet').querySelector('.left').innerHTML = `<span class="note"><b>${w.name}</b>${w.text[0]}</span>`; return;
  }
  const look = e.target.closest('[data-peek]')?.dataset.peek;
  if (look && run?.dive) { peep = look; play('tick'); return rest(); }
  if (look) { peek = look; play('tick'); pause(); $('sheet').querySelector(`[data-peek=${look}]`).focus({ preventScroll: true }); }
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (what === 'resume') resume();
  if (what === 'quit' && run?.dive) { save.gold += run.gold; run.dive.gold += run.gold; save.pending = 0; keep(); return home('deep'); }
  if (what === 'plunge') plunge();
  if (what === 'deep') { play('tick'); home('deep'); gather(); }
  if (what === 'duel') { home('duel'); play('tick'); }
  if (what === 'quit') { closeSheet(); run.end = { win: false, why: 'out', t: 0, past: 0 }; finish(); }
  if (what in earPic) ear(what);
  if (what === 'again') goIn();
  if (what === 'met') { save.seen = [...new Set([...save.seen, foe])]; keep(); goIn(); }
  const other = e.target.closest('[data-foe]')?.dataset.foe;
  if (other) { play('tick'); meet(other, !!$('sheet').querySelector('[data-do=met]')); }
  if (what === 'box') home('box');
  if (what === 'pay') payWare();
  if (what === 'books') { play('tick'); books(); }
  if (what === 'begin' && spare() >= 0) { play('card'); closeSheet(); openBook(spare(), true); }
  if (on('book')) { const n = +on('book'); play('card'); closeSheet(); if (n !== book) openBook(n); }
  if (on('feat')) award(on('feat'));
  if (on('wear')) { const id = on('wear'); wear(id, ware); keep(); play('card'); lobby(); goods(ware); $('sheet').querySelector(`[data-wear=${id}]`)?.focus({ preventScroll: true }); }
  if (what === 'mate') { sel = run.freed; shelf = heroOf(sel).theme; home('box'); choose(sel); }   // 꺼낸 연장이 무엇을 하는지 보고 산다
});
$('enter').addEventListener('click', goIn);
$('floor').addEventListener('click', e => { const id = e.target.closest('[data-foe]')?.dataset.foe; if (id) { wake(); play('tick'); meet(id); } });
$('stop').addEventListener('click', () => { if (run?.tale && !paused) return skipOn(true); if (run && !run.end && !paused) pause(); });
for (const k in earPic) $(k).addEventListener('click', () => ear(k));

/* ---------- 시련 ----------
   조건은 config.js의 TRIALS에 있다. r은 끝난 판(run)이다. crew 들어갈 때 데려간 연장들, fell 쓰러진 횟수, used 쓴 스킬 수, time 남긴 시간 */
const TRY = {
  only: (t, r) => r.crew.every(id => heroOf(id).theme === t.theme), few: (t, r) => r.crew.length <= t.n, less: (t, r) => r.crew.every(id => heroOf(id).role !== t.role),
  safe: (t, r) => !r.fell, left: (t, r) => r.time >= t.sec, cast: (t, r) => r.used <= t.n,
};
/* 그림 위에 얹는 숫자. 테가 둘려 있어 작아도 읽힌다 */
const digit = (g, s, x, y, px, col = PAPER) => { g.font = `800 ${px}px Yeonjang,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.34; g.strokeStyle = INK; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
const JOB = { dig: ICONS.pick, fight: ICONS.blade, help: ICONS.heart, guard: [[-8.4, -7.6, 0, -9.8, 8.4, -7.6, 7.8, 1.4, 4.6, 6.4, 0, 9.8, -4.6, 6.4, -7.8, 1.4]] };   // 역할의 표시
const TRYPIC = {
  only: (g, t) => SMALL[t.theme](g),
  few: (g, t) => { for (const [id, x, y] of t.n > 2 ? [['shield', -6.6, 9], ['sword', 6.6, 9], ['miner', 0, 10.6]] : t.n > 1 ? [['sword', -5, 10], ['miner', 5, 10]] : [['miner', -1, 10.4]]) { g.save(); g.translate(x, y); g.scale(0.5, 0.5); drawTool(g, id, { ...inks(colorOf(id), CAVES[0]), form: 0, look: [0, 0.1], hat: '' }); g.restore(); } digit(g, t.n, 7.4, -6.6, 12, GOLD); },
  less: (g, t) => { for (const p of JOB[t.role]) { cut(g, big(p, 1.2), PAPER); cut(g, p, ROLES[t.role].color); } cut(g, strip([-10, 9.6, 10, -9.6], 5.4), INK); cut(g, strip([-10, 9.6, 10, -9.6], 3), RED); },
  safe: g => { cut(g, big(ICONS.heart[0], 1.2), INK); cut(g, ICONS.heart[0], RED); cut(g, ICONS.check[0], PAPER, 0, 0.4, 0.74); },
  left: (g, t) => { drawTick(g, 0, 0.8, 1.5, 0.12); digit(g, t.sec, 3.4, 5.8, 11, GOLD); },
  cast: (g, t) => { g.save(); g.rotate(-0.1); SMALL.card(g); g.restore(); digit(g, t.n, 5.6, 5, 13, GOLD); },
};
const tryPic = (t, w = 34) => pic('try' + JSON.stringify(t), w, w, g => { g.translate(w / 2, w / 2); g.scale(w / 24, w / 24); TRYPIC[t.id](g, t); });
/* 그 층의 시련 셋을 글과 함께 크게 보여 준다 */
function trial(f = save.floor) {
  sheet(`<h2 class="cap">지하 ${f}층의 시련</h2><div class="rows">${trialsOf(f).map((t, i) => { const done = (save.badge[f] || 0) >> i & 1; return `<div class="${done ? 'done' : ''}">${tryPic(t, 58)}<p>${t.text}</p>${done ? small('check', 34, '#2c7a24') : `<b>${small('coin', 24)}${CFG.trial(f)}</b>`}</div>`; }).join('')}</div><p class="tip">지키고 깨면 하나마다 한 번 받는다</p>
    <div class="act pair"><button class="stone dark side" data-do="box" aria-label="연장통에서 덱 바꾸기">${small('box', 44, PAPER)}</button><button class="stone btn" data-do="again" aria-label="들어가기">${small('go', 44)}</button></div>`, '[data-do=again]', '시련');
}
$('tries').addEventListener('click', e => { if (!e.target.closest('.try')) return; wake(); play('tick'); trial(); });

/* ---------- 성장 나무의 업적 ----------
   무엇이 있는지는 config.js의 FEATS에 있다. 여기서는 지금까지 얼마나 했는지를 센다. 한 번 이룬 것은 나중에 갈래를 바꿔도 남도록 가장 컸던 수를 적어 둔다 */
const twoOf = id => (save.pick[id] || []).slice(0, 2).filter(Boolean), allTwo = () => CREW.flatMap(h => twoOf(h.id)), tops = () => CREW.filter(h => save.pick[h.id]?.[2]);
const COUNT = {
  first: () => allTwo().length, both: () => Math.max(...CREW.map(h => twoOf(h.id).length)), up: () => allTwo().filter(k => k === 1).length, other: () => allTwo().filter(k => k === 2).length,
  peak: () => tops().length, roles: () => new Set(tops().map(h => h.role)).size, team: () => Math.max(...ORDER.map(k => four(k).reduce((n, h) => n + twoOf(h.id).length, 0))), forest: () => allTwo().length,
};
const countOf = e => { const n = Math.min(e.n, Math.max(save.tally[e.id] || 0, COUNT[e.id]?.() || 0)); if (n > (save.tally[e.id] || 0)) save.tally[e.id] = n; return n; };
const mark1 = (id, n = 1) => { save.tally[id] = (save.tally[id] || 0) + n; };
const prizes = () => FEATS.filter(e => !save.feat.includes(e.id) && countOf(e) >= e.n);   // 다 채웠는데 아직 안 받은 업적
/* 이긴 판이 업적에 닿는지 본다 */
function cheerFeats() {
  if (run.tops) mark1('zenith');
  const kinds = run.crew.map(twoOf); if (run.crew.length < CFG.deck.size || kinds.some(l => !l.length)) return;
  for (const [id, k] of [['solid', 1], ['pure', 2]]) if (kinds.flat().every(v => v === k)) mark1(id);
}
/* 교체권. 이미 고른 갈래를 바꿀 때 한 장 쓴다 */
SMALL.pass = g => { const p = [-9.8, -6.6, 9.8, -6.6, 9.8, -2.2, 7.6, 0, 9.8, 2.2, 9.8, 6.6, -9.8, 6.6, -9.8, 2.2, -7.6, 0, -9.8, -2.2]; g.rotate(-0.12); cut(g, big(p, 1.14), INK); cut(g, p, '#5d92f0'); cut(g, block(-6.4, -4.6, 6.4, 4.6, 0.4), PAPER); for (const q of ICONS.swap) cut(g, q, '#2f64c8', 0, 0, 0.52); };
const FEATPIC = {
  first: g => SMALL.tree(g), both: g => { for (const [x, c] of [[-4.6, '#3a9430'], [4.6, '#2f64c8']]) { cut(g, blob(x, 0, 5.4, 9, 0.2), INK); cut(g, blob(x, 0, 4.2, 9, 0.2), c); cut(g, blob(x - 1.2, -1.4, 1.5, 6), PAPER); } },
  up: g => { cut(g, big(ICONS.up[0], 1.2), INK, 0, 0, 0.84); cut(g, ICONS.up[0], '#58b84c', 0, 0, 0.84); digit(g, 5, 5.4, 5, 10, GOLD); }, other: g => { for (const p of ICONS.swap) { cut(g, big(p, 1.14), INK, 0, 0, 0.9); } for (const p of ICONS.swap) cut(g, p, '#5d92f0', 0, 0, 0.9); digit(g, 5, 6, 6, 10, GOLD); },
  change: g => { g.scale(0.94, 0.94); SMALL.pass(g); }, peak: g => { g.scale(0.94, 0.94); SMALL.peak(g); }, zenith: g => { g.scale(0.94, 0.94); SMALL.peak(g); digit(g, 10, 4.6, 6, 10, GOLD); },
  solid: g => foursome(g, ['#58b84c', '#58b84c', '#58b84c', '#58b84c']), pure: g => foursome(g, ['#5d92f0', '#5d92f0', '#5d92f0', '#5d92f0']), roles: g => foursome(g, ['dig', 'fight', 'guard', 'help'].map(r => ROLES[r].color), true),
  team: g => { g.scale(0.92, 0.92); SMALL.tree(g); digit(g, 4, 6.6, 6, 11, GOLD); }, forest: g => { for (const [x, y, k] of [[-5.6, -1, 0.62], [5.6, -1, 0.62], [0, 2.6, 0.74]]) { g.save(); g.translate(x, y); g.scale(k, k); SMALL.tree(g); g.restore(); } },
};
const foursome = (g, cols, star) => cols.forEach((c, i) => { const x = i % 2 ? 4.5 : -4.5, y = i > 1 ? 4.5 : -4.5; cut(g, block(x - 4.5, y - 4.5, x + 4.5, y + 4.5, 1.2), INK); cut(g, block(x - 3.5, y - 3.5, x + 3.5, y + 3.5, 0.9), c); star ? cut(g, star4(x, y, 1.6), GOLD) : cut(g, blob(x, y, 1.5, 7), PAPER); });
const featPic = (e, w, on) => pic('feat' + e.id + on, w, w, g => {
  g.translate(w / 2, w / 2); g.scale(w / 30, w / 30); const rim = Array.from({ length: 28 }, (_, i) => { const r = i % 2 ? 14.2 : 13, a = i / 28 * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; }).flat();
  cut(g, rim, on ? '#8a5200' : '#8d8468', 0.4, 0.8); cut(g, rim, on ? GOLD : '#cfc6ac'); cut(g, blob(0, 0, 11, 14), on ? '#fff0b8' : '#e4dcc4'); g.save(); if (!on) g.globalAlpha = 0.5; g.scale(0.76, 0.76); FEATPIC[e.id](g); g.restore();
});
const giftOf = e => e.swap ? small('pass', 20) + e.swap : small('coin', 18) + e.gold;
let asked = '';   // 업적 창에서 무엇인지 보고 있는 것
function medals() {
  const e0 = FEATS.find(e => e.id === asked);
  sheet(`<h2 class="cap">성장 나무 업적</h2><div class="medals">${FEATS.map(e => { const n = countOf(e), got = save.feat.includes(e.id), full = n >= e.n; return `<button class="${got ? 'got' : full ? 'full' : ''} ${e.id === asked ? 'sel' : ''}" data-feat="${e.id}" aria-label="${e.text}. ${got ? '받았다' : full ? '받을 수 있다' : `${e.n} 가운데 ${n}`}. 상은 ${e.swap ? `교체권 ${e.swap}장` : `${e.gold}냥`}">${featPic(e, 58, full)}<i style="--n:${n / e.n}"></i><b>${got ? small('check', 18, '#2c7a24') : giftOf(e)}</b></button>`; }).join('')}</div>
    <p class="tip" role="status">${e0 ? `${e0.text}<br>${save.feat.includes(asked) ? '받았다' : `${e0.n} 가운데 ${countOf(e0)}`}` : prizes().length ? '빛나는 메달을 눌러서 받아라' : '메달을 누르면 무엇인지 나온다'}</p><div class="act"><button class="stone btn" data-do="resume" aria-label="닫기">${small('check', 40)}</button></div>`, `[data-feat="${asked || FEATS[0].id}"]`, '성장 나무 업적');
}
function award(id) {
  const e = FEATS.find(e => e.id === id), can = !save.feat.includes(id) && countOf(e) >= e.n; asked = id;
  if (can) { save.feat.push(id); save.gold += e.gold || 0; save.swap += e.swap || 0; keep(); play('buy'); } else play('tick');
  medals(); if (can) flare($('sheet').querySelector(`[data-feat=${id}]`)); if (!$('tree').hidden) leaf(); $('gold').textContent = save.gold;
}

/* ---------- 가게 ----------
   교체권과 모자는 엽전으로 산다. 엽전 묶음과 VIP는 값만 적혀 있다. 여기서는 돈을 받지 않고, 시험 삼아 받아 볼 수만 있다 */
const today = () => new Date().toLocaleDateString('sv'), won = n => n.toLocaleString('ko-KR') + '원', comma = n => n.toLocaleString('ko-KR');
/* 자루와 궤짝에 담긴 엽전 */
const PACKPIC = {
  hand: g => { for (const [x, y] of [[-6, 5], [5.4, 5.4], [-0.4, 1], [0.6, 7.4]]) { g.save(); g.translate(x, y); g.scale(0.62, 0.62); drawCoin(g); g.restore(); } },
  sack: g => { cut(g, [-9.6, 9.4, -10.4, 2, -6, -3.6, -3.4, -5.4, 3.4, -5.4, 6, -3.6, 10.4, 2, 9.6, 9.4], INK); cut(g, [-8.4, 8.4, -9.2, 2.2, -5.4, -2.6, -2.8, -4.4, 2.8, -4.4, 5.4, -2.6, 9.2, 2.2, 8.4, 8.4], '#c79a5c'); cut(g, [1, -4.4, 2.8, -4.4, 5.4, -2.6, 9.2, 2.2, 8.4, 8.4, 3.6, 8.4, 4.6, 2], '#9a6c34'); cut(g, block(-4, -6.4, 4, -4, 0.5), '#8f451f'); cut(g, [-3.2, -6.4, -5.6, -10, 0, -8.8, 5.6, -10, 3.2, -6.4], '#c79a5c'); g.save(); g.translate(-0.6, 2.4); g.scale(0.56, 0.56); drawCoin(g); g.restore(); },
  chest: g => { g.translate(0, 9.4); g.scale(0.66, 0.66); drawChest(g, 1, true, 0); },
  vip: g => { cut(g, [-10, 7.6, -11.2, -5.8, -5, -0.6, 0, -9.6, 5, -0.6, 11.2, -5.8, 10, 7.6], INK); cut(g, [-8.8, 6.4, -9.8, -3.2, -4.6, 1, 0, -7.2, 4.6, 1, 9.8, -3.2, 8.8, 6.4], GOLD); cut(g, [0, -7.2, 4.6, 1, 9.8, -3.2, 8.8, 6.4, 0, 6.4], '#d99a12'); cut(g, block(-8.8, 4, 8.8, 6.4, 0.3), '#8a5200'); for (const x of [-5, 0, 5]) cut(g, blob(x, 5.2, 1.2, 7), x ? RED : FIRE); },
};
SMALL.crest = g => { g.scale(0.9, 0.9); PACKPIC.vip(g); };
/* 업적의 메달 */
SMALL.medal = g => { for (const [x, c, d] of [[-1, '#d6362c', '#8f1f18'], [1, '#3f7be0', '#234f9e']]) { cut(g, [x * 1, 1, x * 7.6, -2, x * 8.6, 10, x * 5, 7.6, x * 2.4, 10.4], INK); cut(g, [x * 1.4, 1.4, x * 6.6, -1, x * 7.4, 8, x * 4.8, 6.2, x * 2.8, 8.4], c); cut(g, [x * 4.6, 0, x * 6.6, -1, x * 7.4, 8, x * 4.8, 6.2], d); } cut(g, blob(0, -3, 7.8, 12), INK); cut(g, blob(0, -3, 6.6, 12), GOLD); cut(g, blob(0.4, -2.6, 5, 12), '#d98f10'); cut(g, star4(0, -3, 4.4), PAPER); };
const packPic = (id, w) => pic('pack' + id, w, w, g => { g.translate(w / 2, w / 2); g.scale(w / 25, w / 25); PACKPIC[id](g); });
/* 모자를 쓴 연장 하나. 가게의 진열대와 모자 창에 나온다 */
const modelPic = (id, hat, w, h) => pic('model' + id + hat + formOf(levelOf(id) || 1), w, h, g => { const form = formOf(levelOf(id) || 1), [l, , r] = roomOf(id, form), k = Math.min(h / (12 - headOf(id, form)), (w - 4) / (r - l)); g.translate(w / 2 - (l + r) / 2 * k, h - 3.4 * k); g.scale(k, k); castTool(g, id, { form }, DIM); drawTool(g, id, { ...inks(colorOf(id), look), form, look: [0.6, 0.06], hat }); });
const hatPic = (hat, w) => pic('hat' + hat, w, w, g => { g.translate(w / 2, w * 0.72); g.scale(w / 23, w / 23); drawHat(g, hat, inks('#b9a578', look)); });
const onStall = () => { const all = [...save.deck, 'miner', 'bomber', 'club', 'helm', 'angel', 'hat'].filter((id, i, a) => a.indexOf(id) === i), hats = SHOP.hats.map(h => h.id); return [all.slice(0, 3).map((id, i) => [id, 0, hats[i]]), all.slice(3, 6).map((id, i) => [id, 0, hats[i + 3]])]; };
function market() {
  const first = $('shop').querySelector('canvas'); if (!hung.some(f => f.cv === first)) hang(first, HALLS.stall(onStall), () => tab === 'shop' && $('panel').hidden);
  const wearer = id => Object.keys(save.hat).find(k => save.hat[k] === id), v = SHOP.vip, due = save.vip && save.day !== today();
  $('stall').innerHTML = `<div class="wares"><button class="stone white pass" data-ware="swap" aria-label="교체권, ${SHOP.swap}냥. ${save.swap}장 있다">${small('pass', 46)}<span><b>교체권</b><i>${save.swap}장 있다</i></span><em>${small('coin', 18)}${SHOP.swap}</em></button>
    ${SHOP.hats.map(h => { const own = save.hats.includes(h.id), who = wearer(h.id); return `<button class="stone white ${own ? 'own' : ''}" data-ware="${h.id}" aria-label="${h.name}, ${own ? who ? `${heroOf(who).name}이 쓰고 있다` : '샀다' : `${h.gold}냥`}">${hatPic(h.id, 44)}<b>${h.name}</b><em>${own ? who ? toolPic(who, 26, 24) : small('check', 18, '#2c7a24') : `${small('coin', 16)}${h.gold}`}</em></button>`; }).join('')}</div>
    <div class="cash"><button class="stone crown" data-ware="vip" aria-label="VIP, 한 달 ${won(v.won)}">${packPic('vip', 50)}<span><b>VIP</b><i>날마다 ${v.daily}냥</i><i>버는 엽전 ${v.more}배</i></span><em>${due ? `${small('coin', 18)}받기` : save.vip ? '켜져 있다' : `한 달 ${won(v.won)}`}</em></button>
    ${SHOP.packs.map(p => `<button class="stone" data-ware="${p.id}" aria-label="${comma(p.gold)}냥, ${won(p.won)}">${packPic(p.id, 46)}<b>${comma(p.gold)}냥</b><em>${save.bought.includes(p.id) ? '받아 봤다' : won(p.won)}</em></button>`).join('')}</div>
    <p>지금은 시험판이라 진짜 돈은 나가지 않는다</p>`;
}
const HONEST = '앱으로 나오면 이 값에 판다. 지금은 돈을 받지 않는다';
/* 물건 하나를 크게 보여 주고 산다 */
let ware = '';
function goods(id) {
  ware = id; const p = SHOP.packs.find(o => o.id === id), hat = SHOP.hats.find(o => o.id === id), v = SHOP.vip, shut = `<button class="stone dark side" data-do="resume" aria-label="닫기">${small('out', 34, PAPER)}</button>`;
  if (id === 'swap') return sheet(`<h2 class="cap">교체권</h2><div class="ware"><span>${small('pass', 150)}</span></div><p class="tell long"><b>성장 나무에서 이미 고른 갈래를 바꿀 때 한 장 쓴다</b><span>처음 고를 때는 필요 없다. 업적을 채워도 받는다</span></p><div class="left">${small('pass', 34)}${save.swap}장 있다</div>
    <div class="act pair">${shut}<button class="stone btn" data-do="pay" ${save.gold < SHOP.swap ? 'disabled' : ''} aria-label="한 장 사기, ${SHOP.swap}냥">${small('coin', 30)}${SHOP.swap}</button></div>`, `[data-do=${save.gold < SHOP.swap ? 'resume' : 'pay'}]`, '교체권');
  if (hat) {
    const own = save.hats.includes(id), team = save.deck, who = team.includes(sel) ? sel : team[0];
    return sheet(`<h2 class="cap">${hat.name}</h2><div class="ware">${modelPic(own ? Object.keys(save.hat).find(k => save.hat[k] === id) || who : who, id, 190, 170)}</div><p class="tip">${own ? '누를 연장을 고르면 쓰고, 한 번 더 누르면 벗는다' : '데려가는 연장에게 씌운다. 힘은 그대로다'}</p>
      <div class="picks">${team.map(k => `<button class="tool stone ${heroOf(k).role} ${save.hat[k] === id ? 'sel' : ''}" data-wear="${k}" ${own ? '' : 'disabled'} aria-pressed="${save.hat[k] === id}" aria-label="${heroOf(k).name}에게 씌우기">${modelPic(k, own ? save.hat[k] || '' : id, 66, 54)}</button>`).join('')}</div>
      <div class="act ${own ? '' : 'pair'}">${own ? `<button class="stone btn" data-do="resume" aria-label="닫기">${small('check', 40)}</button>` : `${shut}<button class="stone btn" data-do="pay" ${save.gold < hat.gold ? 'disabled' : ''} aria-label="사기, ${hat.gold}냥">${small('coin', 30)}${hat.gold}</button>`}</div>`, `[data-do=${own || save.gold < hat.gold ? 'resume' : 'pay'}]`, hat.name);
  }
  if (id === 'vip') { const due = save.vip && save.day !== today(); return sheet(`<h2 class="cap">VIP</h2><div class="ware low">${packPic('vip', 96)}</div><div class="rows"><div>${small('coin', 40)}<p>날마다 엽전 ${v.daily}냥을 받는다</p></div><div>${small('mine', 40)}<p>광산에서 버는 엽전이 ${v.more}배다</p></div><div>${small('pass', 40)}<p>달마다 교체권 ${v.swap}장을 받는다</p></div></div><p class="tip">한 달 ${won(v.won)}. ${HONEST}</p>
    <div class="act pair">${shut}<button class="stone btn long" data-do="pay">${due ? `오늘 것 받기 ${small('coin', 24)}${v.daily}` : save.vip ? '시험 끄기' : '시험 삼아 켜기'}</button></div>`, '[data-do=pay]', 'VIP'); }
  const got = save.bought.includes(id), can = !got || save.gold >= p.gold;   // 시험 삼아 받은 엽전은 도로 돌려놓을 수 있다. 그래야 광산에서 버는 빠르기가 그대로다
  return sheet(`<h2 class="cap">엽전 ${p.name}</h2><div class="ware">${packPic(id, 150)}</div><div class="sum">${small('coin', 34)}${comma(p.gold)}</div><p class="tip">${won(p.won)}. ${HONEST}</p>
    <div class="act pair">${shut}<button class="stone btn long" data-do="pay" ${can ? '' : 'disabled'}>${!got ? '시험 삼아 받기' : can ? '돌려놓기' : '이미 썼다'}</button></div>`, `[data-do=${got ? 'resume' : 'pay'}]`, `엽전 ${p.name}`);
}
function payWare() {
  const id = ware, p = SHOP.packs.find(o => o.id === id), hat = SHOP.hats.find(o => o.id === id), v = SHOP.vip, price = id === 'swap' ? SHOP.swap : hat ? hat.gold : 0;
  if (save.gold < price) return play('no'); save.gold -= price;
  if (id === 'swap') save.swap++;
  if (hat && !save.hats.includes(id)) { save.hats.push(id); wear(save.deck.includes(sel) ? sel : save.deck[0], id); }
  if (p && !save.bought.includes(id)) { save.bought.push(id); save.gold += p.gold; }
  else if (p) { if (save.gold < p.gold) return play('no'); save.bought = save.bought.filter(k => k !== id); save.gold -= p.gold; }
  if (id === 'vip') {
    if (!save.vip) save.vip = true; else if (save.day === today()) save.vip = false;
    if (save.vip && save.day !== today()) { save.day = today(); save.gold += v.daily; if (save.month !== today().slice(0, 7)) { save.month = today().slice(0, 7); save.swap += v.swap; } }
  }
  keep(); play(id === 'swap' ? 'buy' : 'morph'); lobby(); goods(id); flare($('sheet').querySelector('.ware')?.firstElementChild);
}
/* 모자를 씌우거나 벗긴다. 모자 하나는 한 연장만 쓴다 */
function wear(id, hat) { const on = save.hat[id] === hat; for (const k in save.hat) if (save.hat[k] === hat) delete save.hat[k]; if (!on) save.hat[id] = hat; dressUp(); }
const dressUp = (hat = save.hat) => { for (const k in WEAR) delete WEAR[k]; Object.assign(WEAR, hat); };
$('stall').addEventListener('click', e => { const id = e.target.closest('[data-ware]')?.dataset.ware; if (!id) return; wake(); play('tick'); goods(id); });

/* 저장의 규칙이 바뀐 사람에게 한 번 보여 준다. 무엇이 달라졌고, 그대로인 것과 돌려받은 것은 무엇인지 */
function news() {
  const { back, road, dig } = save.news; save.news = null; keep();
  if (dig) return sheet(`<h2 class="cap">광질이 새로 바뀌었다</h2>${MOVIE}<p class="tell"><b>광물을 누르면 연장이 뛰어올라 내리찍는다</b><span>연장 곁을 휙 그으면 그쪽으로 튕겨 날아간다</span></p><div class="act"><button class="stone btn" data-do="resume" aria-label="닫기">${small('check', 40)}</button></div>`, '[data-do=resume]', '광질이 새로 바뀌었다');
  const at = CFG.seats.map(([f]) => f + '층');
  const rows = road ? [[small('held', 40), '처음 세 층이 새로 바뀌었다. 갇힌 친구를 꺼내며 한 번에 내려간다'], [small('add', 40), `자리는 ${at.join(', ')}을 깨면 산다. 이미 산 자리는 그대로다`], [small('boulder', 40), '이끼굴의 바위는 쐐기를 빼면 굴러간다'], [small('down', 40), '맨 처음부터 새로 하면 힘센 넷으로 시작하는 첫 장면이 나온다']]
    : [[`<span class="set">${ORDER.map(k => small(k, 26)).join('')}</span>`, '여섯 테마에 연장이 넷씩이다'], [small('box', 40), `데려가는 자리는 넷이다${back ? `. 쉬는 연장과 다섯째 자리 값 <b>${comma(back)}냥</b>을 돌려받았다` : ''}`], [small('coin', 40), '버는 엽전이 줄고, 깬 층마다 시련이 셋씩 생겼다'], [small('pass', 40), `갈래는 엽전으로 열고 교체권으로 바꾼다. <b>${save.swap}장</b>을 받았다`]];
  sheet(`<h2 class="cap">달라진 것</h2><div class="rows six">${rows.map(([p, t]) => `<div>${p}<p>${t}</p></div>`).join('')}</div>
    <div class="act">${spare() < 0 ? pageKey() : '<button class="stone dark btn2" data-do="begin">맨 처음부터 새로 해 보기</button>'}<button class="stone btn" data-do="resume" aria-label="하던 대로 계속하기">${small('go', 44)}</button></div>`, '[data-do=resume]', '달라진 것');
}

/* ================= 움직이는 그림 =================
   하는 법과 연장 소개는 글 대신 진짜 게임을 작게 돌려서 보여 준다. mon은 나와 있는 몬스터 [종류, 칸, 줄],
   acts는 차례대로 할 일이고, yield 뒤에는 기다릴 시간이나 때를 적는다 */
let stages = [];
const cellAt = (c, r) => (r + 1) * W + c + 1;
/* 스킬 하나를 보여 주는 판. hush면 스킬을 쓸 때까지 연장이 가만히 있다 */
const skillShow = (id, map, ores, mon, more = {}) => ({ deck: [id], map, ores, mon, *acts() { if (more.hush) yield* idle(0.9); else yield 0.9; use(id); yield more.long || 2.6; }, ...more });
function* idle(sec) { for (let s = 0; s < sec; s += 0.1) { for (const u of run.heroes) u.think = 0.3; yield 0.1; } }
/* 별난 몬스터와 왕을 소개하는 장면. 연장은 가만히 두고(idle) 몬스터가 하는 짓과 상대하는 법을 차례로 보여 준다 */
const enters = (id, c, r, more) => { spawn(monOf(id), cellAt(c, r)); return Object.assign(run.mon.at(-1), more); };
function* until(ok, most = 6) { for (let s = 0; s < most && !ok(); s += 0.05) { for (const u of run.heroes) u.think = 0.3; yield 0.05; } }
function* press(m, act, up = 5) { run.finger = { x: m.x, y: m.y - up, press: false }; for (let s = 0; s < 0.4; s += 0.05) { Object.assign(run.finger, { x: m.x, y: m.y - up }); yield* idle(0.05); } run.finger.press = true; act(m); yield* idle(0.25); run.finger = null; }
/* 물건을 소개하는 장면의 거미 떼. 모두 뚜껑에게 달려든다 */
const gather4 = () => { for (const [c, r] of [[5, 1], [4, 4], [5, 5], [5, 3], [3, 0]]) { const m = enters('spider', c, r); m.max = m.hp = 58; m.atk = 0.5; } run.heroes[0].taunt = 9; };
const COPPER = { a: 'copper', b: 'gold', c: 'iron' }, HALL = ['#....#', '......', '.1..2.', '......', '..3...', '......', '#....#'];
const FOESHOW = {
  lode: [{ deck: ['miner', 'sword', 'shield'], rich: true, map: ['aabaaa', 'a.aaaa', 'aaaaab', 'aaa.aa', 'aaaaaa', 'b2aaba', 'aaaaaa'].map((s, r) => r === 1 ? 'a1aaaa' : r === 3 ? 'aaa3aa' : s), ores: { a: 'gold', b: 'diamond' }, *acts() {
    run.hp.fill(13); run.max.fill(13); yield 1.1; use('miner'); yield 0.7; for (const u of run.heroes.slice(1)) { zeal(u); yield 0.5; } yield 2.4; } }],
  boulder: [{ deck: ['shield'], map: ['#....#', '......', '......', '...1..', '......', '......', '#....#'], things: { boulder: [[0, 3, 1]] }, *acts() {
    const o = run.things[0]; gather4(); yield* until(() => caught(o).length > 3, 4); yield* press({ x: o.x + 10, y: o.y - 2 }, () => touch(o), 0); yield* idle(2); } }],
  ice: [{ deck: ['shield'], map: ['#....#', '......', '......', '..1...', '......', '......', '#....#'], things: { ice: [[2, 3]] }, *acts() {
    const o = run.things[0]; gather4(); yield* until(() => caught(o).length > 3, 4); yield* press(o, () => touch(o), 0); yield* idle(2.4); } }],
  keg: [{ deck: ['shield', 'miner'], map: ['#....#', '..ab..', '..##..', '..1...', '......', '.2....', '#....#'], ores: { a: 'gold', b: 'gold' }, things: { keg: [[2, 2]] }, *acts() {
    const o = run.things[0]; gather4(); yield* until(() => caught(o).length > 3, 4); yield* press(o, () => touch(o), 8); yield* idle(1.6); yield 1.6; } }],
  lamp: [{ deck: ['shield', 'sword', 'miner'], map: ['#....#', '......', '.1..##', '......', '.2....', '..3...', '#....#'], things: { lamp: [[4, 2]] }, *acts() {
    const o = run.things[0]; for (const [c, r] of [[5, 4], [4, 5], [5, 6], [5, 1]]) { const m = enters('spider', c, r); m.max = m.hp = 60; m.atk = 1; m.daze = 0.5; } yield* until(() => run.past > 1.3, 3); yield* press(o, () => touch(o), 8); yield 3.4; } }],
  crystal: [{ deck: ['shield'], map: ['#....#', '......', '......', '..1...', '......', '......', '#....#'], things: { crystal: [[0, 0], [5, 6], [5, 0]] }, *acts() {
    const o = run.things[2]; gather4(); yield* until(() => run.past > 2.3 || caught(o).length > 4, 4); yield* press(o, () => touch(o), 10); yield* idle(1.9); } }],
  beetle: [{ deck: ['shield', 'sword'], map: ['#....#', '......', '.1....', '......', '.2....', '......', '#....#'], *acts() { const m = enters('beetle', 4, 3); m.max = m.hp = 260; yield 5.5; m.hp = Math.min(m.hp, 30); yield () => m.hp <= 0 || run.past > 9; yield 1; } }],
  ant: [{ deck: ['sword', 'miner', 'shield'], hatch: true, need: { ore: 8, mon: 4 }, map: ['P....#', '...1..', '......', '......', '......', '.3..2.', '#....P'], *acts() {
    for (const id of ['copper', 'gold', 'iron', 'copper', 'iron', 'gold']) stud({ id, slot: run.got.ore++ }); run.bits = []; run.hatch.wink = [];
    const m = enters('ant', 5, 6); yield* until(() => m.load, 9); yield* idle(0.9); m.max = m.hp = 12; yield* press(m, call, 4); yield* until(() => m.hp <= 0, 2); yield* idle(1.6);
  } }],
  fuse: [{ deck: ['miner', 'sword'], map: ['#....#', '......', '......', '.12...', '......', '......', '#....#'], *acts() { const m = enters('fuse', 5, 3); yield* until(() => m.hp <= 0, 9); yield* idle(1.8); } },
    { deck: ['miner', 'sword'], map: ['#....#', '......', '......', '.12...', '......', '......', '#....#'], *acts() { const m = enters('fuse', 5, 3); m.max = m.hp = 30; yield* until(() => m.st === 'swell' && m.lit > 0.2, 9); yield* press(m, call, 4); yield* idle(1.7); } }],
  moth: [{ deck: ['sword', 'miner'], card: 'sword', flames: true, map: ['#....#', '......', '......', '.1....', '...2..', '......', '#....#'], *acts() {
    const u = run.heroes[0]; run.heroes[1].cool = 9; for (const v of run.heroes) v.glow = 9; const m = enters('moth', 5, 1); m.max = m.hp = 900; yield* until(() => m.fire, 9); yield* idle(1.3); m.max = m.hp = 12; yield* press(m, call, 12); yield* until(() => u.cool <= 0, 3); yield* idle(1.6);
  } }],
  cricket: [{ deck: ['healer', 'shield', 'sword'], map: ['#....#', '.1....', '......', '..##..', '......', '.3..2.', '#....#'], *acts() {
    const m = enters('cricket', 5, 6, { stay: 0.9 }); m.max = m.hp = 60; for (const u of run.heroes) u.hp = u.max * (u.id === 'healer' ? 0.7 : 1); yield* until(() => m.st === 'pop', 9); yield* idle(1.6); yield 3; } }],
  shaman: [{ deck: ['sword', 'shield'], map: ['#....#', '......', '.1....', '......', '.2....', '......', '#....#'], *acts() {
    for (const [c, r] of [[3, 2], [3, 4], [4, 3]]) { const o = enters('spider', c, r); o.max = 90; o.hp = 26; o.atk = 1; } const m = enters('shaman', 5, 3, { rite: 1.5 }); yield* until(() => m.dance > 0, 4); yield* idle(1); m.rite = 0.8; yield* until(() => m.dance > 0.9, 3); yield* idle(1.1); m.hp = 5; m.max = 60; yield 2.6; } }],
  roller: [{ deck: ['sword', 'shield', 'miner'], map: ['#....#', '......', '......', '.1.2..', '......', '.3....', '#....#'], *acts() { const m = enters('roller', 5, 3, { look: 0.6 }); yield* until(() => !m.ball, 9); yield* idle(1.2); yield 2.6; } }],
  centipede: [{ deck: ['sword', 'shield', 'miner'], map: ['#....#', '....##', '.1.##.', '...##.', '.2.##.', '....#.', '#3...#'], *acts() { const m = enters('centipede', 5, 3); m.max = 800; m.hp = 800; yield 6; m.hp = 1; yield () => m.hp <= 0 || run.past > 10; yield 1.2; } }],
  kingspider: [{ deck: ['sword', 'miner', 'shield'], map: HALL, *acts() { const m = enters('kingspider', 5, 1, { next: 0.9 }); yield* until(() => run.webs.length, 6); yield 1.4; const w = run.webs[0]; if (w) { run.finger = { x: w.x, y: w.y, press: false }; yield 0.45; run.finger.press = true; tear(w); yield 0.25; run.finger = null; } yield 2; } }],
  kingbat: [{ deck: ['healer', 'sword', 'miner'], map: HALL, *acts() { const m = enters('kingbat', 4, 0, { next: 0.5 }); yield* until(() => run.blazes.length > 3, 8); yield* idle(1.1); const u = run.heroes[0], p = { x: u.x, y: u.y - 5 }; run.finger = { ...p, press: false }; yield* idle(0.4); run.finger.press = true; use('healer'); yield* idle(0.25); run.finger = null; yield* idle(1.8); } }],
  kingbeetle: [{ deck: ['sword', 'shield', 'miner'], map: ['##..##', '......', '......', '.1.2..', '......', '.3....', '##..##'], *acts() { const m = enters('kingbeetle', 5, 3, { next: 0.7 }); yield* until(() => m.st === 'stuck', 7); yield 2.8; yield* idle(0.6); } }],
  kinggrub: [{ deck: ['sword', 'shield', 'miner'], clocked: true, time: 36, map: HALL, *acts() { spawn(monOf('kinggrub'), 0); const m = run.mon[0]; yield* until(() => m.ate >= 2, 9); yield* idle(0.4); for (let n = 0; n < 7; n++) { run.finger = { x: m.x + 2, y: m.y - 14, press: false }; yield* idle(0.1); run.finger.press = true; call(m); yield* idle(0.14); } run.finger = null; m.hp = Math.min(m.hp, 6); yield 2.6; } }],
};
/* 손가락이 광물을 차례로 긋고 지나간다. 하나뿐이면 누르는 것이다 */
function* stroke(list) {
  let p = midOf(list[0]); run.finger = { ...p, press: false }; yield* idle(0.45); run.finger.press = true; mark(list[0]); yield* idle(0.1);
  for (const i of list.slice(1)) { const q = midOf(i); for (let k = 1; k <= 3; k++) { Object.assign(run.finger, { x: p.x + (q.x - p.x) * k / 3, y: p.y + (q.y - p.y) * k / 3 }); yield* idle(0.1); } mark(i); p = q; }
  run.finger.press = false; yield* idle(0.1); run.finger = null;
}
/* 손가락이 연장을 잡아 끌었다가 놓는다 */
function* flick(u, dx, dy, long = 32) {
  const l = Math.hypot(dx, dy); run.finger = { x: u.x, y: u.y - 3, press: false }; yield* idle(0.4);
  for (let n = 0; n <= 10; n++) { const k = ease(n / 10) * long; run.finger = { x: u.x + dx / l * k, y: u.y - 3 + dy / l * k, press: true }; run.pull = { u, dx: dx / l, dy: dy / l, far: k, on: k > 3 }; u.think = 0.3; yield 0.03; }
  for (let n = 0; n < 5; n++) { u.think = 0.3; yield 0.1; }
  run.pull = null; run.finger.press = false; hurl(u, dx, dy); yield 0.25; run.finger = null;
}
const SHOWS = {
  miner: skillShow('miner', ['aab#bb.#.', '.1.......', '#cc#aac..'], { a: 'copper', b: 'iron', c: 'gold' }, [], { long: 3.6 }),
  sword: skillShow('sword', ['#.......#', '.1.......', '........#'], {}, [['spider', 6, 0], ['spider', 7, 1], ['bat', 6, 2], ['spider', 5, 2]], { hush: true }),
  shield: { deck: ['shield', 'archer'], map: ['#........', '.1.....2.', '#........'], ores: {}, mon: [['spider', 5, 0], ['spider', 6, 2], ['bat', 8, 0]], *acts() { yield* idle(0.8); use('shield'); yield 3.6; } },
  healer: { deck: ['healer', 'miner', 'sword'], map: ['##.....##', '.2..1..3.', '##.....##'], ores: {}, mon: [], *acts() { const [, a, b] = run.heroes; Object.assign(a, { down: true, fell: 1, hp: 0 }); b.hp = b.max * 0.2; yield* idle(1); use('healer'); yield 2.4; } },
  bomber: skillShow('bomber', ['..#aaa..#', '.1#aba...', '..#aab...'], { a: 'copper', b: 'iron' }, [], { hush: true }),
  archer: skillShow('archer', ['#........', '.1.......', '#........'], {}, [['spider', 5, 0], ['spider', 7, 2], ['bat', 8, 1], ['spider', 6, 1]], { hush: true }),
  mole: { deck: ['mole'], time: 20, clocked: true, map: ['#...##..#', '...1.....', '#..##...#'], ores: {}, mon: [], *acts() { yield* idle(1); use('mole'); yield* idle(2.8); } },
  mage: { deck: ['mage', 'sword'], map: ['#........', '.1..2....', '#........'], ores: {}, mon: [['spider', 6, 0], ['spider', 7, 1], ['spider', 6, 2]], *acts() { yield 0.8; use('mage'); yield 3.4; } },
  clock: { deck: ['clock'], time: 14, clocked: true, map: ['#...##..#', '....1....', '#..##...#'], ores: {}, mon: [], *acts() { yield 1; use('clock'); yield 2.6; } },
  robot: skillShow('robot', ['#....#...', '.1a#aa#a.', '....#....'], { a: 'copper' }, [], { hush: true }),
  snips: skillShow('snips', ['#.......#', '.1.......', '#........'], {}, [['beetle', 6, 1], ['spider', 7, 0], ['spider', 8, 2]], { hush: true, long: 2.2 }),
  hat: { deck: ['hat', 'miner', 'sword'], map: ['##.......', '.1..3....', '##.2.....'], ores: {}, mon: [['spider', 5, 0], ['spider', 6, 2], ['spider', 7, 1]], *acts() { yield 1; use('hat'); yield 4.4; } },
  club: skillShow('club', ['#..a.b..#', '.1.aab...', '#...bb..#'], { a: 'copper', b: 'iron' }, [], { hush: true, long: 3.4 }),
  mill: skillShow('mill', ['#.......#', '.1.......', '#.......#'], {}, [['spider', 3, 2], ['spider', 5, 1], ['bat', 6, 2], ['spider', 7, 1]], { hush: true, long: 3 }),
  gong: { deck: ['gong', 'sword', 'mole'], map: ['##.....##', '.1..2..3.', '##.....##'], ores: {}, mon: [], *acts() { for (const u of run.heroes.slice(1)) u.cool = u.full; yield* idle(1); use('gong'); for (const u of run.heroes.slice(1)) u.show = true; yield* idle(2.4); } },
  broom: skillShow('broom', ['#........', '.1.......', '#........'], {}, [['spider', 3, 0], ['spider', 3, 2], ['spider', 4, 1], ['bat', 2, 0]], { hush: true, long: 2.8 }),
  angel: { deck: ['angel', 'miner', 'sword'], map: ['#.......#', '...213...', '#.......#'], ores: {}, mon: [['spider', 0, 1], ['spider', 8, 1], ['bat', 7, 1], ['spider', 1, 2], ['spider', 7, 2]], *acts() { yield 1; use('angel'); yield 4.2; } },
  demon: { deck: ['demon'], time: 34, clocked: true, map: ['#........', '.........', '.1.......', '#........'], ores: {}, mon: [['spider', 4, 1], ['spider', 6, 2], ['bat', 7, 1], ['spider', 5, 3], ['spider', 8, 3]], *acts() { yield* idle(1); use('demon'); yield* idle(2.4); } },
  trident: skillShow('trident', ['aa.#.bb#c', '...1....c', '#bb.#.aa.'], { a: 'copper', b: 'iron', c: 'gold' }, [], { hush: true, long: 2.4 }),
  grail: { deck: ['grail', 'sword', 'miner'], map: ['##.....##', '.1..2..3.', '##.....##'], ores: {}, mon: [['beetle', 5, 1]], *acts() { const [, w] = run.heroes, m = run.mon[0]; m.hp = m.max = 900; m.atk = 0; yield* idle(0.8); use('grail'); yield* idle(1); m.atk = 999; m.swing = 0; yield () => w.grace > 0; m.atk = 0; yield* idle(1.8); } },
  egg: skillShow('egg', ['##.....##', '#1....bb#', '...aa..b.'], { a: 'copper', b: 'iron' }, [], { hush: true, long: 4.6 }),
  staff: skillShow('staff', ['#........', '.1.......', '#........'], {}, [['spider', 4, 0], ['spider', 6, 1], ['bat', 8, 0], ['spider', 7, 2], ['spider', 5, 2]], { hush: true, long: 2.2 }),
  helm: skillShow('helm', ['#........', '.1..#....', '#........'], {}, [['spider', 3, 1], ['spider', 5, 1], ['bat', 6, 1], ['spider', 7, 1]], { hush: true, long: 2.4 }),
  tome: { deck: ['tome', 'archer'], map: ['#........', '.1.2.....', '#........'], ores: {}, mon: [['beetle', 6, 1], ['spider', 7, 0], ['spider', 8, 2]], *acts() { yield* idle(0.7); use('archer'); yield* idle(1.3); use('tome'); yield* idle(2.2); } },
  pan: { deck: ['pan', 'miner'], map: ['###aabb##', '.1.2c....', '###abca##'], ores: { a: 'copper', b: 'iron', c: 'gold' }, mon: [], *acts() { for (const i of ores()) run.hp[i] = run.max[i] = 16; run.heroes[0].ore = -1; yield 0.7; use('pan'); yield 5; } },
  gun: skillShow('gun', ['#........', '.1.......', '#........'], {}, [['spider', 4, 0], ['spider', 6, 1], ['bat', 8, 0], ['spider', 7, 2], ['spider', 5, 2]], { hush: true, long: 2.4 }),
  wheel: { deck: ['wheel', 'miner', 'sword'], map: ['#########', '...213...', '#########'], ores: {}, mon: [['spider', 0, 1], ['spider', 8, 1], ['bat', 8, 0], ['bat', 0, 0], ['spider', 7, 1]], *acts() { yield 0.9; use('wheel'); yield 4.4; } },
  harp: { deck: ['harp', 'sword', 'miner'], map: ['##.....##', '1..2.....', '##..3..##'], ores: {}, mon: [['spider', 5, 0], ['spider', 7, 1], ['bat', 8, 0], ['spider', 6, 2]], *acts() { yield 0.8; use('harp'); yield 4.6; } },
  ...Object.fromEntries(Object.entries(FOESHOW).map(([id, list]) => [id, list.map(o => ({ ores: {}, mon: [], ...o }))])),
  how: [
    /* 광물을 누르면 연장이 뛰어들어 내리찍는다. 죽 그으면 지나간 것을 차례로 찍고, 잇달아 캐면 값이 불어난다 */
    { deck: ['miner', 'sword', 'shield'], handy: true, map: ['######', '##bcad', '......', 'a..1..', '.2....', '...3..', '#.....'], ores: { a: 'copper', b: 'iron', c: 'gold', d: 'diamond' }, mon: [],
      *acts() {
        for (const i of ores()) run.hp[i] = run.max[i] = 7;
        yield* idle(0.3); yield* stroke([cellAt(0, 3)]); yield* idle(1.6);
        yield* stroke([2, 3, 4, 5].map(c => cellAt(c, 1))); yield* until(() => !ores().length, 4); yield* idle(1.3);
      } },
    /* 연장 곁을 휙 그으면 그쪽으로 날아가 튕긴다 */
    { deck: ['miner'], handy: true, map: ['#bab##', '#....#', 'a....a', 'b....b', '#....#', '#.1..#', '#....#'], ores: { a: 'copper', b: 'gold' }, mon: [],
      *acts() {
        for (const i of ores()) run.hp[i] = run.max[i] = 11;
        const u = run.heroes[0]; let best = null, top = 0; for (let a = -2.7; a < -0.45; a += 0.05) { const o = probe(u, Math.cos(a), Math.sin(a)), n = [...o.tiles.values()].filter(Boolean).length; if (n > top) { top = n; best = a; } }
        yield* idle(0.4); yield* flick(u, Math.cos(best), Math.sin(best), 38); yield* until(() => !run.trips.length, 4); yield* idle(1.2);
      } },
    /* 캔 광물은 가운데 문에 박힌다. 떼가 몰려오면 밝아진 카드를 누른다. 광물도 몬스터도 다 채우면 문이 열린다 */
    { deck: ['sword', 'miner', 'shield'], card: 'sword', clocked: true, time: 40, map: ['aa...b', '#....b', '.2...#', '...1..', '.3....', '#...cc', '##..c#'], ores: { a: 'copper', b: 'gold', c: 'iron' }, mon: [], hatch: true, need: { ore: 10, mon: 4 },
      *acts() {
        for (const id of ['copper', 'gold', 'iron', 'copper', 'iron', 'copper']) { stud({ id, slot: run.got.ore++ }); } run.bits = []; run.hatch.wink = [];
        for (const i of ores()) run.hp[i] = run.max[i] = 9;
        const u = run.heroes[0]; u.cool = 2.1; yield 1.1;
        run.door = cellAt(5, 5); run.nextAt = CFG.peek; run.pair = 4; for (let t = 0; t < 1; t += 0.05) { run.nextAt = CFG.peek - t; yield 0.05; }
        for (let n = 0; n < 4; n++) { spawn(MONS[n === 3 ? 1 : 0], cellAt(5, 5), n, 4); yield 0.09; } run.door = -1;
        yield () => u.cool <= 0; const p = { x: win.w - win.x - 18, y: win.h - win.y - 17 };
        run.finger = { ...p, press: false }; yield 0.5; run.finger = { ...p, press: true }; yield 0.1; use('sword'); yield 0.3; run.finger = null; run.card = null;
        yield () => run.got.mon >= 4; for (const m of run.mon) m.hp = 0; yield () => run.done || run.past > 16; yield 0.4;
      } },
    /* 밤벌레 떼가 위쪽 시계를 뜯어 먹는다. 누르면 덮치고, 잡으면 시간이 돌아온다 */
    { deck: ['miner', 'sword', 'shield'], clocked: true, time: 34, map: ['#....#', '......', '......', '.1.2.3', '......', '......', '#....#'], ores: {}, mon: [], grubs: [[1, 5], [4, 1], [5, 5]],
      *acts() {
        yield* idle(3.2);
        for (const m of [...run.mon]) if (m.hp > 0) { run.finger = { x: m.x, y: m.y - 6, press: false }; yield* idle(0.2); run.finger.press = true; call(m); yield* idle(0.35); }
        run.finger = null; yield* idle(1.6);
      } },
    /* 창살거미가 연장을 가둔다. 두드릴 때마다 창살이 하나씩 부러진다 */
    { deck: ['miner', 'sword', 'shield'], clocked: true, time: 30, map: ['#....#', '......', '......', '.1.2.3', '......', '......', '#....#'], ores: {}, mon: [],
      *acts() {
        yield* idle(0.5); descend(1); const m = run.mon[0]; m.u = run.heroes[1];
        for (let t = 0; t < 3 && !holds(m); t += 0.1) yield* idle(0.1); yield* idle(0.5);
        for (let n = 0; n < m.bars; n++) { run.finger = { x: m.x + 2, y: m.y - 4, press: false }; yield* idle(0.15); run.finger.press = true; rap(m); yield* idle(0.13); }
        run.finger = null; yield* idle(1.8);
      } },
    /* 바위에 갇힌 연장을 누르면 캐러 간다. 꺼내면 함께 싸운다 */
    { deck: ['miner', 'sword', 'shield'], held: 'snips', clocked: true, time: 48, map: ['######', '######', '#....#', '..1...', '.2..3.', '......', '#....#'], ores: {}, mon: [],
      *acts() {
        const p = midOf(run.cage.i); yield* idle(1);
        run.finger = { x: p.x + 2, y: p.y + 7, press: false }; yield* idle(0.5); run.finger.press = true; yield* idle(0.1); poke(); yield 0.35; run.finger = null;
        yield () => run.freed; yield 2.2;
      } },
    /* 시간이 다 되면 닭이 울고, 도깨비는 그냥 연장이 된다 */
    { deck: ['miner', 'sword', 'shield'], clocked: true, time: 2.4, map: ['#....#', '......', '.1....', '...2..', '....3.', '......', '#....#'], ores: {}, mon: [], *acts() { yield () => run.done; yield 0.5; } },
  ],
};
/* 그림판 하나를 무대로 만든다 */
function stage(cv, key) {
  const list = [SHOWS[key]].flat(), m = list[0].map;
  cv.style.width = cv.style.height = '';
  const r = cv.getBoundingClientRect(), view = { cv, g: cv.getContext('2d') };
  frame(view, r.width, r.height, m[0].length + 2, m.length + 2, list[0].clocked ? 14 : 0);
  return { list, view, n: 0, run: null };
}
/* 강화하는 순간. 겉모습이 바뀔 때는 부르르 떨다가 빛이 터지며 새 모습이 된다 */
function shine(s, dt) {
  const o = s.shine, { g, cv } = s.view, big = o.big || o.to > o.from, flip = big ? 0.75 : 0.14, q = o.t += dt, z = cv.height / 47, w = cv.width / z / 2, a = q - flip, turned = a > 0, sh = turned || calm ? 0 : (q / flip) ** 2;
  g.setTransform(z, 0, 0, z, w * z, 36.5 * z);
  cut(g, [-w, -40, w, -40, w, 12, -w, 12], look.face);
  if (turned) { g.save(); g.translate(0, -13); g.rotate(calm ? 0 : a * 0.5); const l = w * 1.6 * ease(a / 0.2); for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); cut(g, [-l * 0.12, -l, 0, 0, l * 0.12, -l], i % 2 ? '#ffe58c' : GOLD); } g.restore(); }
  cut(g, [-w, 2, -w * 0.5, 0.4, 0, 1.4, w * 0.6, -0.2, w, 1.6, w, 12, -w, 12], turned ? '#b97a08' : look.rock); cut(g, [-w, 2, -w * 0.5, 0.4, 0, 1.4, w * 0.6, -0.2, w, 1.6, w * 0.6, 1.2, 0, 2.6, -w * 0.5, 1.6], turned ? '#ffe58c' : look.edge);
  const pop = turned ? 1.12 + Math.max(0, 1 - a / 0.22) * 0.6 : 1.12 - sh * 0.12, up = turned ? Math.abs(Math.sin(Math.min(a, 1) * Math.PI * 2)) * 6 * Math.max(0, 1 - a) : 0;
  const c = { ...inks(colorOf(o.id), look, PAPER, turned ? Math.max(0, 0.9 - a * 5) : sh * 0.8), form: turned ? o.to : o.from, t: q, wind: 0.5, joy: turned, slant: 0.3, look: [0, 0] };
  g.save(); g.translate(Math.sin(q * 80) * sh * 1.6, 2 - up); g.scale(pop, pop); drawTool(g, o.id, c); g.restore();
  if (turned) for (let i = 0; i < (big ? 34 : 14); i++) {
    const d = a * (30 + spot(i, 1, 400) * 46), r = spot(i, 2, 400) * Math.PI * 2, fall = a * a * 46;
    cut(g, [-1.4, -0.6, 1.2, -1, 1.5, 0.7, -1, 1], [PAPER, GOLD, ROSE, FIRE, '#3a9430'][i % 5], Math.cos(r) * d, -14 + Math.sin(r) * d * 0.8 + fall, 0.8 + spot(i, 3, 400) * 0.8);
  }
  if (big && Math.abs(a) < 0.09) { g.globalAlpha = 1 - Math.abs(a) / 0.09; cut(g, [-w, -40, w, -40, w, 12, -w, 12], '#ffffff'); g.globalAlpha = 1; }
  if (q > flip + (big ? 1.5 : 0.6)) s.shine = null;
}
const stand = () => { if ($('panel').hidden && $('tree').hidden) stages = [stage($('demo'), sel)]; };
/* 갈래 하나를 되풀이해서 보여 준다. w와 h는 보이는 크기다. n은 가지의 차례고 -1이면 처음 스킬이다 */
function movie(cv, id, n, w, h) {
  const o = plotOf(id, n), view = { cv, g: cv.getContext('2d') }; o.z *= 1.22 * Math.max(1, w / h / 2.29); gaze(view, w, h, o);
  return { list: [{ ...o, *acts() { yield* idle(0.5); if (o.keep) { run.flames = true; for (const u of run.heroes) u.glow = 9; } o.fire(); yield Math.max(1.9, o.t + 1.1); } }], view, n: 0, run: null };
}
function roll(s, dt) {
  if (s.shine) return shine(s, dt);
  if (!s.run) {
    const show = s.list[s.n % s.list.length];
    inside(null, s.view, () => {
      newRun(show.floor || save.floor, { ...show, view: s.view });
      Object.assign(run, { clocked: show.clocked, card: show.card, flames: show.flames, handy: show.handy });
      if (show.set) { show.set(); s.run = run; s.acts = show.acts(); s.wait = 0; return; }
      for (const u of run.heroes) u.cool = 0;
      for (const [id, c, r] of show.mon) { const p = midOf(cellAt(c, r)); spawn(monOf(id), cellAt(c, r)); Object.assign(run.mon.at(-1), { rise: 0, x: p.x, y: p.y, turn: Math.PI, aim: Math.PI }); }
      run.bits = []; run.rings = []; run.thud.at = -9;
      (show.grubs || []).forEach(([c, r], n) => grubAt(cellAt(c, r), n * 0.1));
      s.run = run; s.acts = show.acts(); s.wait = 0;
    });
  }
  inside(s.run, s.view, () => {
    for (let n = 0; n < 9 && (typeof s.wait === 'function' ? s.wait() : (s.wait -= dt) <= 0); n++) { const a = s.acts.next(); if (a.done) { s.run = null; s.n++; return; } s.wait = a.value; }
    step(calm ? dt * 0.6 : dt);
    drawRun();
  });
}

/* 성장 나무의 그림판(PLATES) 하나를 판으로 만든다. n은 가지의 차례고 -1이면 처음 스킬이다. 연장과 바닥 색이 겹치지 않게 역할마다 다른 굴에서 보여 준다 */
const SPOTS = { dig: 6, fight: 1, guard: 1, help: 6 };
const plotOf = (id, n) => {
  const o = { deck: [id], ores: GEMS4, mon: [], z: 4.7, ...PLATES[id][0], ...PLATES[id][n + 2] };
  return { ...o, floor: n > 3 ? 21 : SPOTS[heroOf(id).role], form: n < 0 ? 0 : [1, 1, 2, 2, 3][n], buds: n < 0 ? {} : { [id]: [0, 1, 2, 3, 4].map(k => k === n) }, plain: true, fire: () => n > 3 ? ascend(id) : use(id),
    set() { for (const [kind, c, r] of o.mon) { spawn(monOf(kind), cellAt(Math.round(c), Math.round(r))); Object.assign(run.mon.at(-1), { rise: 0, x: (c + 1.5) * T, y: (r + 1.5) * T, turn: Math.PI, aim: Math.PI }); } for (const u of run.heroes) u.cool = 0; run.bits = []; run.rings = []; run.thud.at = -9; run.plain = true; o.pre?.(run); } };
};
const gaze = (v, w, h, o) => { frame(v, w, h, o.map[0].length + 2, o.map.length + 2); const k = w / (o.z * T); Object.assign(v, { k, w: w / k, h: h / k, mid: [w / 2, h / 2], x: w / k / 2 - (o.at[0] + 1.5) * T, y: h / k / 2 - (o.at[1] + 1.5) * T + 5 }); v.roof = -v.y; v.low = v.h - v.y; };
/* 그림 한 장. 진짜 게임을 잠깐 돌려 보고 가장 잘 보이는 순간(t)에 멈춘다 */
function plate(id, n, w, h) {
  const o = plotOf(id, n), view = { cv: canvas(1, 1), g: null }; let seed = 7;
  view.g = view.cv.getContext('2d'); gaze(view, w, h, o);
  inside(null, view, () => withDice(() => (seed = (seed * 16807) % 2147483647) / 2147483647, () => {
    newRun(o.floor, { ...o, view }); o.set(); o.fire(); run.focus = run.beam = null;
    for (let s = 0; s < o.t; s += 1 / 60) { step(1 / 60); run.focus = null; }
    for (const u of run.heroes) if (o.keep) { run.flames = true; u.glow = 9; } else u.cool = Math.max(u.cool, 1);
    drawRun();
  }));
  return view.cv;
}

/* ================= 성장 나무 =================
   카드를 누르면 위의 큰 칸에서 그 갈래가 움직이고, 단추를 눌러 고른다. 자리는 344 x 596을 바탕으로 화면에 맞춰 함께 줄고 는다 */
let bough = null, sprout = 0;   // bough는 펼쳐 놓은 나무
const taken = (id, n) => save.lv[id] >= BUDS[n] && (n > 3 ? !!save.pick[id]?.[2] : save.pick[id]?.[n >> 1] === n % 2 + 1);
const unpicked = id => save.lv[id] > 0 ? [0, 1, 2].filter(k => save.lv[id] >= BUDS[k * 2] && !save.pick[id]?.[k]) : [];   // 열 수 있는데 아직 안 연 단(0은 3단계, 1은 6단계, 2는 초월)
const LEAVES = [[0, 428, 156, 86], [188, 428, 156, 86], [0, 326, 156, 86], [188, 326, 156, 86], [94, 228, 156, 82], [110, 534, 124, 62]], TALL = 596;   // 카드마다 왼쪽, 위, 너비, 높이. 끝은 처음 스킬. 맨 위 212까지는 큰 미리보기다
const KINDS = [['up', '강화'], ['swap', '교체'], ['up', '강화'], ['swap', '교체'], ['top', '초월'], ['root', '처음']];
const leafSay = (id, n) => n > 4 ? heroOf(id).text(Math.round(skillVal(heroOf(id), save.lv[id] || 1) * 10) / 10) : GROWTH[id][n][0];
/* 나무를 펼친다. 고를 것이 있으면 그 갈래부터, 없으면 지금 쓰는 갈래부터 크게 보여 준다 */
function plant(id, show) {
  clearTimeout(sprout); const el = $('tree'), again = bough?.id === id; el.hidden = false; stages = [];
  const box = $('app').getBoundingClientRect(), css = getComputedStyle(el), top = 50 + parseFloat(css.paddingTop), low = parseFloat(css.paddingBottom) + 26, k = Math.min((box.width - 14) / 344, (box.height - top - low) / TALL, 1.3), lv = save.lv[id] || 0, need = unpicked(id), had = n => [0, 1].map(m => n * 2 + m).find(m => taken(id, m));
  const live = show ?? (again ? bough.live : need.length ? need[0] * 2 : lv >= BUDS[4] ? 4 : had(1) ?? had(0) ?? (lv ? 0 : 5));
  bough = { id, k, live, pics: again && bough.k === k ? bough.pics : {}, x: (box.width - 344 * k) / 2, y: top + Math.max(0, (box.height - top - low - TALL * k) / 2) };
  el.className = heroOf(id).role; el.style.setProperty('--k', k);
  $('whose').innerHTML = small('tree', 30) + heroOf(id).name; $('tree').setAttribute('aria-label', `${heroOf(id).name}의 성장 나무`); $('medal').innerHTML = small('medal', 34);
  $('leaves').style.transform = `translate(${bough.x}px,${bough.y}px)`;
  $('leaves').innerHTML = '<div id="view" class="stone white"><span class="pic"></span><div></div></div>' + [4, 2, 3, 0, 1, 5].map(n => { const [x, y, w, h] = LEAVES[n], [cls, tag] = KINDS[n]; return `<div class="leaf ${cls}" id="leaf-${n}" style="left:${x * k}px;top:${y * k}px;width:${w * k}px;height:${h * k}px"><em>${tag}</em><u>${small('check', 18)}</u><button data-n="${n}"><span class="pic"></span></button></div>`; }).join('')
    + [[BUDS[4], 62, 269], [BUDS[2], 172, 369], [BUDS[0], 172, 471]].map(([lv, x, y]) => `<i class="rung" data-lv="${lv}" style="left:${x * k}px;top:${y * k}px">${lv}</i>`).join('');
  leaf(); gazeAt(); let n = -1;
  /* 그림은 한 번에 한 장씩 뽑아서 화면이 멈칫하지 않게 한다 */
  const next = () => { const o = bough; if (el.hidden || o?.id !== id || o.k !== k) return; const m = [4, 2, 3, 0, 1, 5][++n]; if (m === undefined) return; const [, , w, h] = LEAVES[m], at = el.querySelector(`#leaf-${m} .pic`); if (at && !at.firstChild) { const cv = o.pics[m] || (o.pics[m] = plate(id, m > 4 ? -1 : m, (w - 8) * k, (h - 12) * k)); at.append(cv); } requestAnimationFrame(next); };
  next(); el.querySelector(`#leaf-${live} button`)?.focus({ preventScroll: true });
}
/* 고른 것과 못 고르는 것을 다시 칠하고, 가지를 잇는다 */
function leaf() {
  const { id, k, x, y, live } = bough, el = $('tree'), lv = save.lv[id] || 0, need = unpicked(id), on = n => n > 4 ? lv > 0 : taken(id, n);
  for (let n = 0; n < 6; n++) {
    const e = $('leaf-' + n), shut = n < 5 && lv < BUDS[n], ripe = n < 5 && need.includes(n >> 1); e.className = `leaf ${KINDS[n][0]} ${on(n) ? 'on' : ripe ? 'ripe' : shut ? 'shut' : 'off'}${n === live ? ' live' : ''}`;
    const b = e.querySelector('button'); b.setAttribute('aria-label', `${KINDS[n][1]}, ${leafSay(id, n)}${shut ? `. ${BUDS[n]}단계에 열린다` : on(n) && n < 5 ? '. 골라 둔 갈래' : ripe ? `. ${CFG.bud[n >> 1]}냥이면 고른다` : ''}`); b.setAttribute('aria-pressed', n === live);
  }
  for (const e of el.querySelectorAll('.rung')) e.classList.toggle('on', lv >= +e.dataset.lv);
  /* 큰 미리보기 아래의 말과 단추 */
  const shut = live < 5 && lv < BUDS[live], open = live < 5 && !shut && !on(live), buy = open && need.includes(live >> 1), cost = CFG.bud[live >> 1], poor = open && (buy ? save.gold < cost : save.swap < 1), view = $('view'); view.className = `stone white ${KINDS[live][0]}`;
  view.querySelector('div').innerHTML = `<p><em>${KINDS[live][1]}</em>${leafSay(id, live)}</p>${live > 4 ? '' : shut ? `<button class="stone btn" disabled>${BUDS[live]}단계에 열린다</button>` : on(live) ? `<button class="stone btn" disabled>${live > 3 ? '열었다' : '골랐다'}</button>` : `<button class="stone btn" data-do="choose" ${poor ? 'disabled' : ''} aria-label="${buy ? `고르기, ${cost}냥` : '바꾸기, 교체권 한 장'}">${buy ? live > 3 ? '열기' : '고르기' : '바꾸기'}${small(buy ? 'coin' : 'pass', 20)}${buy ? cost : 1}</button>`}`;
  $('worth').innerHTML = `<span aria-label="엽전 ${save.gold}냥">${small('coin', 20)}${save.gold}</span><span aria-label="교체권 ${save.swap}장">${small('pass', 24)}${save.swap}</span>`; $('medal').className = 'icon' + (prizes().length ? ' fresh' : '');
  $('tip').textContent = poor ? buy ? `엽전 ${cost - save.gold}냥이 더 있으면 ${live > 3 ? '연다' : '고른다'}` : '교체권은 업적과 가게에서 얻는다' : open && !buy ? '교체권 한 장으로 갈래를 바꾼다' : need.length ? '눌러서 보고 마음에 드는 쪽을 골라라' : lv >= BUDS[4] ? '초월은 판마다 한 번 쓴다' : lv >= BUDS[0] ? `${BUDS[lv >= BUDS[2] ? 4 : 2]}단계가 되면 ${lv >= BUDS[2] ? '초월을 쓴다' : '하나를 더 고른다'}` : lv ? `${BUDS[0]}단계가 되면 하나를 고른다` : '아직 데려오지 않은 연장이다';
  /* 바탕의 바위와 가지. 고른 길은 금빛이다 */
  const cv = $('boughs'), box = $('app').getBoundingClientRect(), g = cv.getContext('2d'), z = k * dpr, w = box.width / k, h = box.height / k; size(cv, box.width, box.height); g.setTransform(z, 0, 0, z, 0, 0);
  const dark = { rock: '#22332d', mark: '#263a33', edge: '#2f473e', face: '#16211d', floor: '#22332d', lamp: '#22332d', shade: '#16211d', glow: '#2f473e' };
  drawRock(g, dark, [0, 0, w, h]); g.translate(x / k, y / k);
  const mid = n => LEAVES[n][0] + LEAVES[n][2] / 2, up = n => LEAVES[n][1], low = n => LEAVES[n][1] + LEAVES[n][3], link = (a, b, lit) => { const x0 = mid(a), x1 = mid(b), y0 = up(a) + 4, y1 = low(b) - 4, m = (up(a) + low(b)) / 2, p = x0 === x1 ? [x0, y0, x1, y1] : [x0, y0, x0, m + 2, x1, m - 2, x1, y1]; return () => { cut(g, strip(p, 13), '#111a17'); cut(g, strip(p, 7.4), lit ? GOLD : '#45655a'); }; };
  const a = [0, 1].find(on), b = [2, 3].find(on), list = [];
  for (const n of [0, 1]) list.push([n === a, link(5, n, n === a)]);
  for (const n of [2, 3]) { const from = b === n && a !== undefined ? a : n - 2; list.push([n === b && a !== undefined, link(from, n, n === b && a !== undefined)]); if (from !== n - 2) list.push([false, link(n - 2, n, false)]); }
  for (const n of [2, 3]) list.push([n === b && on(4), link(n, 4, n === b && on(4))]);
  for (const [, f] of list.sort((p, q) => p[0] - q[0])) f();
}
/* 보고 있는 갈래를 큰 칸에서 움직인다 */
function gazeAt() {
  const { id, k, live: n } = bough, cv = canvas(1, 1); $('view').querySelector('.pic').replaceChildren(cv);
  stages = [movie(cv, id, n > 4 ? -1 : n, 334 * k, 146 * k)];
}
/* 카드를 눌렀다. 큰 칸에 보여 주기만 하고 고르지는 않는다 */
function graft(n) { wake(); play('tick'); if (bough.live === n) return; bough.live = n; leaf(); gazeAt(); }
/* 보고 있는 갈래를 고른다 */
function budPick() {
  const { id, live: n } = bough, lv = save.lv[id] || 0, k = n >> 1, first = unpicked(id).includes(k); if (n > 4 || lv < BUDS[n] || taken(id, n)) return;
  wake(); if (first ? save.gold < CFG.bud[k] : save.swap < 1) return play('no');
  /* 처음 고를 때는 엽전, 바꿀 때는 교체권을 낸다 */
  if (first) save.gold -= CFG.bud[k]; else { save.swap--; mark1('change'); }
  const p = save.pick[id] || [0, 0, 0]; p[k] = n > 3 ? 1 : n % 2 + 1; save.pick[id] = p; keep(); play('buy'); flare($('leaf-' + n)); leaf(); $('leaf-' + n).querySelector('button').focus({ preventScroll: true });
}
function prune() { if ($('tree').hidden) return; $('tree').hidden = true; stages = []; bough = null; if (mode === 'lobby') { lobby(); if (tab === 'box') { stand(); $('about').querySelector('[data-do=tree]')?.focus({ preventScroll: true }); } } }
$('tree').addEventListener('click', e => { if (e.target.closest('[data-do=shut]')) { wake(); play('tick'); return prune(); } if (e.target.closest('[data-do=choose]')) return budPick(); if (e.target.closest('[data-do=medals]')) { wake(); play('tick'); asked = ''; return medals(); } const n = e.target.closest('[data-n]')?.dataset.n; if (n !== undefined) graft(+n); });

/* 지금 부를 노래. 끝나는 순간에는 조용하다가, 결과 창이 뜨면 첫 화면 노래로 돌아온다 */
const song = () => mode === 'play' && (run?.dive || run?.slip) && run.end?.win ? { song: run.power || 'mine', heat: 0, night: 0, cave: CAVES.indexOf(run.th), king: false, soft: run.done }   /* 바로 아래층으로 이어질 때는 굴의 노래도 이어진다 */
  : mode === 'lobby' || run?.done ? { song: 'yard', next: rally(save.deck) } : !run || run.end ? {}
  : { song: run.late ? 'rush' : run.power || 'mine', heat: paused || run.intro < 1 ? 0 : heat(), night: clamp(1 - run.time / run.most, 0, 1), cave: Math.max(0, CAVES.indexOf(run.th)), king: run.mon.some(m => m.k.king), soft: paused };
let last = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (mode === 'play' && run) {
    if (!paused) { step(dt); hud(); }
    drawRun(); point();
  } else if (mode === 'lobby' && $('tree').hidden) { scene(t / 1000); paintHung(t / 1000, dt); }
  for (const s of stages) roll(s, dt);
  if (MUSIC.left) MUSIC.prep();   // 악기 소리를 한 번에 하나씩 빚어 둔다
  const o = song(); SOUND.key = o.song === 'rush' ? 2 ** (2 / 12) : 1; MUSIC.tick(o);
  requestAnimationFrame(loop);
}
const boot = data => {
  if (data?.save) save = tidy(data.save);
  SOUND.mute = save.mute; MUSIC.mute = save.hush; sel = save.deck[0]; shelf = heroOf(sel).theme; dressUp();
  root.setProperty('--ink', INK); root.setProperty('--paper', PAPER); root.setProperty('--red', RED); root.setProperty('--gold', GOLD);
  $('finger').src = srcOf(pic('hand', 60, 84, g => { g.scale(2.9, 2.9); drawHand(g, 8.2, 2, 0.98); }));
  lobby(); fit();
  new ResizeObserver(fit).observe($('app'));
  document.fonts?.ready.then(() => { urls.clear(); if (mode === 'lobby') lobby(); fit(); });   // 글꼴을 받기 전에 그려 둔 숫자 그림은 다시 그린다
  requestAnimationFrame(loop); if (save.news) news(); knock();
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ save }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);

/* 시험용: 콘솔에서 MINE.run.time = 999 처럼 쓴다 */
window.MINE = { mark, hurl, probe, bestThrow, keen, unspent, takable, grip, aimAt, able, heft, lodeAt, heroBy, midOf, ores, overture, sit, chair, roomy, seats, plate, plotOf, inside, tellOf, plant, graft, budPick, prune, unpicked, ascend, growOf, budded, born, touch, strew, hit: hitTile, gainOf, dive, trios, offers, take, plunge, landed, pick, deal, gather, arena, perish, goTab, choose, goods, payWare, wear, medals, award, trial, tried, trialsOf, TRY, COUNT, countOf, prizes, seats, tidy, moved, openBook, news, finish, CREW, rest, adopt, comrade, deckFit, lead, handOf, luck, withDice, might, has, wildOf, monOf, kingOf, castOf, sly, tear, meet, goIn, foes, hurtMon, stud, hire, priceOf, joinLv, levelOf, rap, descend, poke, heldAt, spawn, get run() { return run; }, get save() { return save; }, get W() { return W; }, get H() { return H; }, T, main, step, use, call, tap, nest, heat, start, home, lobby, newRun, drawRun, hud, roll, stage, song, pause, biting, live, get stages() { return stages; } };
}
