/* 로비. 이기고 받은 돈으로 학교를 지어 부대의 갈래를 열고, 싸우러 나간다.
   로비에서 키운 것은 전투를 세게 만들지 않는다. 고를 수 있는 것만 늘린다 */
(function (root) {
'use strict';
const ERA = ['가스등 시대', '1차 대전', '2차 대전', '현대'], KINDS = ['rifle', 'gun', 'horse'], CORPS = { rifle: '보병', gun: '포병', horse: '기병' };
/* TROOPS[병과][갈래][시대] = [이름, 강점, 약점]. 전투의 갈래 창과 로비의 트리가 함께 쓴다 */
const TROOPS = {
  rifle: [
    [['전열 보병', '서 있을수록 빨리 쏜다', '대포에 약하다'], ['돌격병', '걸으면서 쏜다', '멀리 못 쏜다'], ['기관단총병', '걸으면서 많이 쏜다', '멀리 못 쏜다'], ['특수부대', '걸으면서 멀리 쏜다', '전차에 약하다']],
    [['산병', '숲에 숨는다', '기병에 약하다'], ['저격병', '멀리서 한 명씩 쓰러뜨린다', '붙으면 약하다'], ['저격수', '더 멀리서 쏜다', '붙으면 약하다'], ['정찰 저격수', '눈에 안 띄고 가장 멀리 쏜다', '붙으면 약하다']],
    [null, ['기관총병', '쉬지 않고 쏟아붓는다', '자리 잡는 데 오래 걸린다'], ['중기관총병', '보병을 못 오게 막는다', '자리 잡는 데 오래 걸린다'], ['경기관총병', '금방 자리 잡고 쏜다', '대포에 약하다']]
  ],
  gun: [
    [['야포', '세우자마자 쏜다', '건물에 약하다'], ['전차', '총알을 잘 견딘다', '느리다'], ['중형 전차', '빠르고 총알을 잘 견딘다', '기병에 약하다'], ['주력 전차', '빠르고 멀리 쏜다', '비싸다']],
    [['공성포', '기지를 부순다', '느리다'], ['곡사포', '멀리서 기지를 부순다', '붙으면 못 쏜다'], ['자주포', '스스로 움직이며 기지를 부순다', '붙으면 못 쏜다'], ['다연장', '여섯 발을 한꺼번에 쏟는다', '다시 재는 데 오래 걸린다']],
    [null, ['대공포', '비행기와 기병을 잡는다', '기지는 못 부순다'], ['대공 전차', '걸으면서 비행기를 잡는다', '기지는 못 부순다'], ['대공 장갑차', '빠르고 비행기를 잡는다', '기지는 못 부순다']]
  ],
  horse: [
    [['중기병', '멀리서 달려올수록 세다', '총에 약하다'], ['장갑차', '총알을 잘 견딘다', '대공포에 약하다'], ['정찰 장갑차', '빠르고 총알을 잘 견딘다', '대공포에 약하다'], ['차륜 장갑차', '달리면서 멀리 쏜다', '대공포에 약하다']],
    [['경기병', '광부를 덮친다', '총에 약하다'], ['사이드카', '빠르게 광부를 덮친다', '맷집이 약하다'], ['지프', '더 빠르게 광부를 덮친다', '맷집이 약하다'], ['전술 차량', '가장 빠르게 광부를 덮친다', '총에 약하다']],
    [null, ['복엽기', '강과 숲을 넘는다', '대공포에 약하다'], ['전투기', '빠르게 강과 숲을 넘는다', '대공포에 약하다'], ['헬기', '한자리에 떠서 쏜다', '대공포에 약하다']]
  ]
};
/* 나라마다 하나뿐인 갈래. 2차 대전에 첫 줄기에서 갈라지고, 학교 없이도 그 나라를 고르면 쓴다 */
const PROPER = {
  uk: [null, null, ['보병 전차', '포탄도 잘 견딘다', '느리고 멀리 못 쏜다'], ['돌격 전차', '가장 두껍다', '느리고 멀리 못 쏜다']],
  fr: [null, null, ['레지스탕스', '숲에 숨고 건물을 폭파한다', '맞붙으면 약하다'], ['공수 부대', '숲에 숨고 건물을 폭파한다', '맞붙으면 약하다']],
  de: [null, null, ['대전차병', '전차와 장갑차를 잡는다', '보병에 약하다'], ['미사일 사수', '더 멀리서 전차를 잡는다', '보병에 약하다']],
  us: [null, null, ['폭격기', '기지와 건물에 폭탄을 쏟는다', '대공포에 약하다'], ['제트 폭격기', '더 빨리 날아가 폭탄을 쏟는다', '대공포에 약하다']]
};
const about = (nation, kind, line, era) => (line === Sim.OWN ? PROPER[nation] : TROOPS[kind][line])[era];
/* NATION[나라] = [이름, 짓는 법, 나은 점, 모자란 점]. 여는 데 돈이 들지 않고 언제든 바꾼다 */
const NATION = {
  uk: ['영국', '정해진 터에 지어서 쉽다', '건물을 빨리 짓는다', '지을 자리를 못 고른다'],
  fr: ['프랑스', '기지나 건물 곁에 이어 짓는다', '참호를 빨리 판다', '걸음이 조금 느리다'],
  de: ['독일', '철길 곁에 짓는다', '대포가 세다', '빈자리를 채우는 값이 비싸다'],
  us: ['미국', '가 본 곳이면 어디든 짓는다', '부대가 빨리 모인다', '건물이 비싸고 오래 걸린다']
}, NATIONS = Object.keys(NATION);
/* 1차 대전부터 병과마다 저절로 하는 일. 싸우는 단추를 늘리는 대신 어디에 세워 둘지가 중요해진다 */
const DUTY = { rifle: '의무병이 고치고, 서 있으면 참호를 판다', gun: '서 있으면 포좌를 쌓고 더 멀리 쏜다', horse: '서 있으면 망을 보고 더 멀리 본다' };
/* 학교 값과 한 판에 받는 돈. 져도 조금은 받아서 다음 학교가 늘 가까워진다 */
const COST = [300, 500], PURSE = 300, WIN = 300, LOSS = 100;
/* 적은 처음 두 판 동안 첫 갈래만 쓴다. 갈래를 모르고도 배울 수 있는 판이 있어야 한다 */
const EASY = 2;

/* ---------- 갖고 있는 것 ---------- */
/* foe는 지난 판에 붙은 나라다 */
const SAVE = 'mini-rts-town', fresh = () => ({ v: 1, money: PURSE, win: 0, loss: 0, lvl: { rifle: 0, gun: 0, horse: 0 }, lamps: 0, nation: 'uk', foe: '' });
/* 나라가 생기기 전에 저장한 도시도 그대로 이어 쓴다 */
const valid = t => t && t.v === 1 && t.lvl ? Object.assign(fresh(), t, NATION[t.nation] ? null : { nation: 'uk' }) : null;
let own = fresh();
function keep() { try { localStorage.setItem(SAVE, JSON.stringify(own)); } catch (_) { /* 저장을 막아 둔 창 */ } }
function kept() { try { return valid(JSON.parse(localStorage.getItem(SAVE))); } catch (_) { return null; } }
const price = kind => COST[own.lvl[kind]], able = kind => price(kind) !== undefined && own.money >= price(kind);
/* 받침에 맞는 토씨를 붙인다 */
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 44032) % 28 ? a : b);
/* 그 갈래가 처음 나오는 이름 */
const firstOf = (kind, line) => TROOPS[kind][line].find(Boolean)[0];

/* ---------- 자리. 왼쪽이 도시, 오른쪽이 연병장이다. 아래 단추는 그 사이로 화면을 옮긴다 ---------- */
const HUB = { x: -2.6, y: 0 }, LOT = { rifle: { x: -2.6, y: -2.6 }, gun: { x: 2.6, y: 0 }, horse: { x: -2.6, y: 2.6 } }, PARADE = { x: 18.5, y: 1.6 }, HQ = { x: 18.5, y: -4.2 };
/* 큰길 둘. a는 오른쪽 아래로, b는 오른쪽 위로 간다 */
const along = (s, t, side = 0) => ({ x: HUB.x + t + side * .62, y: HUB.y + (s === 'a' ? t / 2 - side * .31 : -t / 2 + side * .31) });
const STREETS = [['a', -12, 18], ['b', -12, 18]].map(([s, p, q]) => [along(s, p), along(s, q)].map(v => [v.x, v.y])).concat([[[9.9, 6.25], [18.5, 1.95]]]);
const HOMES = [[-7.8, -5.2, 3], [-7.8, 5.2, 9], [1.8, 5.6, 4], [7.8, 2.6, 1], [7.8, -2.6, 6], [2.6, -10.4, 2], [-2.6, 7.8, 10], [-13, 2.6, 5], [-13, -2.6, 8]];
const LOTS = [...KINDS.map(k => [LOT[k].x, LOT[k].y, 3.12, '#cbb98b']), [2.6, -5.2, 3, '#aeb684'], [-7.8, 0, 3, '#cdbf98'], ...HOMES.map(([x, y]) => [x, y, 2.9, '#c3bd93']), [HQ.x, HQ.y, 3.75, '#d2bf95', true], [PARADE.x, PARADE.y, 5.9, '#cdb98d', true]];
/* 이길 때마다 이 차례로 하나씩 켠다. 앞의 둘은 네거리에 처음부터 켜져 있다. 등은 터의 모서리를 피해 변 가운데에 세운다 */
const LAMPS = [['a', .62, 1], ['a', -.62, -1], ['b', 3.1, -1], ['a', 3.1, -1], ['a', -3.1, 1], ['b', -3.1, 1], ['b', 6.2, 1], ['a', 6.2, 1], ['a', -6.2, -1], ['b', -6.2, -1], ['b', 9.3, -1], ['a', 9.3, -1], ['a', -9.3, 1], ['b', -9.3, 1], ['a', 12.4, 1], ['b', 12.4, 1]].map(l => Object.assign(along(...l), { s: l[0], t: l[1] })), LIT = 2;
const POSTS = [[13.9, -.9], [23.1, -.9]].map(([x, y]) => ({ x, y }));
const TREES = [[-5.7, -5.9], [-.2, -6.6], [5.5, -6.6], [5.9, 2.2], [-5.4, 6.4], [5.6, 6.9], [10.8, .2], [11.4, -5], [-10.8, -2.9], [-10.4, 2.8], [12.4, 3.6], [11.9, 7], [25.6, -4.6], [27, -1.2], [24.8, 5.4], [12.2, -8.4], [21.8, -8.2], [15, -8.4], [29.6, 3.4], [29.2, -7], [30.4, 7.2]], SHADY = TREES.map(([x, y], i) => [x, y, (i * .37) % 1, (i * .61) % 1]);

/* ---------- 화면 ---------- */
const $ = id => document.getElementById(id), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k);
const PAPER = '#eadfc6', INK = '#241a12', BRASS = '#d0a748';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let ui = null, view, g, tab = 'march', corps = 'rifle', mark = { line: 0, era: 0 }, on = false, clock = 0, idle = 0, W = 0, H = 0, D = 1, cam = null, sharp = 0, dark, darkAt = '', dust = [], word = null, rise = {}, news = {}, walker, pics = {};
/* index.html이 가로 배치로 넘어가는 때(너비가 높이와 같을 때부터)와 맞아야 한다 */
const wide = () => W >= H, stop = () => tab === 'town' ? { x: 0, y: -.85, w: 11.3, h: 10.6 } : { x: PARADE.x, y: -1.6, w: 11.3, h: 14 };
/* 글과 단추에 가리지 않는 자리 한가운데에 볼 것을 놓는다 */
function aim() {
  const p = $('purse').offsetHeight, d = $('dock'), box = wide() ? { x: 0, y: 0, w: W - d.offsetWidth, h: H } : { x: 0, y: p, w: W, h: H - p - d.offsetHeight }, s = stop();
  return { x: s.x, y: s.y, c: Math.min(box.w / s.w, box.h / s.h, Math.max(H / 14.5, 34)), px: box.x + box.w / 2, py: box.y + box.h / 2, box };
}
const move = (to, k) => { for (const n of ['x', 'y', 'c', 'px', 'py']) cam[n] = lerp(cam[n], to[n], k); };
/* 어둠을 뚫는 빛. 원본의 밤처럼 어둠을 한 겹 덮고 등이 켜진 곳만 걷어 낸다 */
function night() {
  const lamps = lit(), dim = lerp(.5, .34, clamp(cam.x / PARADE.x, 0, 1)), q = 1 / 3, now = [cam.x.toFixed(2), cam.y.toFixed(2), cam.c.toFixed(1), W, H, lamps.map(l => l.k.toFixed(2))].join();
  if (now !== darkAt) {
    darkAt = now; dark.width = Math.ceil(W * q); dark.height = Math.ceil(H * q);
    const n = dark.getContext('2d'); n.fillStyle = `rgba(12,17,38,${dim.toFixed(3)})`; n.fillRect(0, 0, dark.width, dark.height); n.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => { const R = r * cam.c * q; n.save(); n.translate(((x - cam.x) * cam.c + cam.px) * q, ((y - cam.y) * cam.c + cam.py) * q); n.scale(1, .62); const f = n.createRadialGradient(0, 0, R * .12, 0, 0, R); f.addColorStop(0, `rgba(0,0,0,${a})`); f.addColorStop(1, 'rgba(0,0,0,0)'); n.fillStyle = f; n.fillRect(-R, -R, R * 2, R * 2); n.restore(); };
    for (const l of lamps) hole(l.x, l.y - .5, 3.7, .95 * l.k);
    hole(HQ.x, HQ.y - 1, 5, .8); hole(PARADE.x, PARADE.y - .5, 7.5, .85);
  }
  g.imageSmoothingEnabled = true; g.drawImage(dark, 0, 0, W, H);
}
/* 켜진 등. 연병장의 등은 늘 켜져 있다 */
const lit = () => LAMPS.slice(0, LIT + own.lamps).map((l, i) => ({ x: l.x, y: l.y, k: walker && walker.on === i ? walker.glow : 1 })).concat(POSTS.map(p => ({ x: p.x, y: p.y, k: 1 })));

/* ---------- 점등원. 이기고 돌아오면 다음 등으로 걸어가 하나를 켠다 ---------- */
const beside = l => ({ x: l.x - .42, y: l.y + .1 });
function walkOn(dt) {
  const w = walker, room = LAMPS.length - LIT, more = Math.min(own.win, room) - own.lamps;
  w.up = Math.max(0, w.up - (w.job ? 0 : dt * 2.4));
  if (!w.job) {
    if (more <= 0) { if (own.win > room) own.lamps = room; w.k = -1; return; }
    if (tab !== 'town') return;
    /* 먼 곳에서 오는 길은 줄여서 금방 켜게 한다 */
    const l = LAMPS[LIT + own.lamps], to = beside(l), far = l.s === w.s ? Math.abs(l.t - w.t) : 9, sign = l.s === w.s ? Math.sign(l.t - w.t) : Math.sign(l.t);
    if (far > 4) { w.x = to.x - 4 * sign; w.y = to.y - 2 * sign * (l.s === 'a' ? 1 : -1); }
    w.job = { l, to, t: 0 };
  }
  const { l, to } = w.job, dx = to.x - w.x, dy = to.y - w.y, d = Math.hypot(dx, dy);
  if (d > .03 && !calm) { const s = Math.min(d, dt * 1.9); w.x += dx / d * s; w.y += dy / d * s; w.face = dx < 0 ? -1 : 1; w.k = (w.k < 0 ? 0 : w.k) + dt * 11; return; }
  w.k = -1; w.face = 1; w.job.t += dt; w.up = ease(clamp(w.job.t / .6, 0, 1));
  if (w.job.t > .6 && w.on < 0) { w.on = LIT + own.lamps; own.lamps++; keep(); }
  if (w.on >= 0) w.glow = clamp((w.job.t - .6) / .5, 0, 1);
  if (w.job.t > 1.2) { Object.assign(w, to, { s: l.s, t: l.t, job: null, on: -1, glow: 1 }); if (!word) say('가스등을 하나 켰다'); }
}

/* ---------- 그리기 ---------- */
const oval = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); };
/* 잠긴 갈래의 병사는 돌로 깎은 듯 한 빛깔로 칠한다 */
const pic = (name, shut) => pics[name + !!shut] || (pics[name + !!shut] = (() => { const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = c.height = 200; Art.icon(k, name, 200); if (shut) { k.globalCompositeOperation = 'source-atop'; k.fillStyle = 'rgba(126,119,103,.76)'; k.fillRect(0, 0, 200, 200); } return c; })());
const puff = (x, y, n) => { for (let i = 0; i < n; i++) { const a = i / n * 7; dust.push({ x, y, vx: Math.cos(a) * 1.1, vy: Math.sin(a) * .6, t: 0 }); } };
/* 도시와 연병장에 서 있는 것들. [앞뒤, 그리기]. all이면 화면 밖에 있는 것까지 모두. feet에는 그림자를 깔 사람과 탈것을 적는다 */
let feet = [];
function things(add, all) {
  feet = [];
  const t = calm ? 0 : clock, near = (x, y, r = 4) => all || Math.abs((x - cam.x) * cam.c + cam.px - W / 2) < W / 2 + r * cam.c && Math.abs((y - cam.y) * cam.c + cam.py - H / 2) < H / 2 + r * cam.c;
  for (const [x, y, a, b] of SHADY) if (near(x, y)) add(y, () => Art.tree(g, x, y, a, b));
  if (near(2.6, -5.2, 7)) add(-5, () => Art.sight(g, 2.6, -5, 'church'));
  if (near(-7.8, 0, 7)) add(.2, () => Art.sight(g, -7.8, .1, 'clock'));
  for (const [x, y, v] of HOMES) if (near(x, y)) for (const d of [1, -1]) add(y - d * .4, () => Art.house(g, x + d * .8, y - d * .4, 'row', v + d + 1, t + v + d));
  LAMPS.forEach((l, i) => { if (near(l.x, l.y)) add(l.y, () => Art.lamp(g, l.x, l.y, i < LIT + own.lamps && !(walker.on === i && walker.glow < .5))); });
  for (const p of POSTS) if (near(p.x, p.y)) add(p.y, () => Art.lamp(g, p.x, p.y, 1));
  if (near(walker.x, walker.y)) { feet.push(walker); add(walker.y, () => Art.lighter(g, walker.x, walker.y, walker)); }
  for (const k of KINDS) {
    const { x, y } = LOT[k], lvl = own.lvl[k], up = rise[k], at = (u, v) => [x + u / 16, y + v / 16];
    if (!near(x, y)) continue;
    /* 새 건물은 밑에서부터 올라온다 */
    add(y - .3, () => { if (up === undefined) return Art.school(g, x, y, k, lvl); Art.school(g, x, y, k, lvl - 1); g.save(); g.beginPath(); g.rect(x - 4, y + 1.8 - up * 6.2, 8, up * 6.2); g.clip(); Art.school(g, x, y, k, lvl); g.restore(); });
    if (!lvl || up !== undefined) continue;
    const man = (u, v, o) => { const [a, b] = at(u, v); feet.push({ x: a, y: b }); add(b, () => Art.soldier(g, a, b, Object.assign({ team: 0, era: 0, line: 1, pose: 'raise', k: 0, face: 1 }, o))); };
    if (k === 'rifle') { for (let i = 0; i < 3; i++) man(-34 + i * 8, -2 + i * 4, { k: calm ? 0 : Math.round(clamp(Math.sin(clock * .8 - i * .35) * 5, 0, 4)) }); if (lvl > 1) man(-17, 15, { line: 2, era: 1, k: 4 }); }
    else if (k === 'gun') for (const o of [{ line: 1, era: 0, dir: .5 }, { line: 2, era: 1, dir: -.5, alone: true }].slice(0, lvl)) { const [a, b] = o.era ? at(2, 17) : at(-20, 3); Object.assign(o, { x: a, y: b, team: 0, kind: 'gun', aim: o.dir, k: 0, kick: 0 }); feet.push(o); add(b, () => Art.rig(g, a, b, o)); }
    else {
      const [a, b] = at(-21, 6.5), q = t * .55, c = a + Math.cos(q) * .62, d = b + Math.sin(q) * .28;
      feet.push({ x: c, y: d, kind: 'horse' }); add(b - .5, () => Art.paddock(g, a, b, 17.4, 7.6, false)); add(b + .5, () => Art.paddock(g, a, b, 17.4, 7.6, true)); add(d, () => Art.rider(g, c, d, { team: 0, line: 1, k: calm ? null : Math.floor(t * 8) % 8, cut: 0, face: Math.sin(q) > 0 ? -1 : 1 }));
      if (lvl > 1) { const [e, f] = at(15, 16.4); add(f, () => Art.parked(g, e, f, 2.4)); }
    }
  }
  if (near(HQ.x, HQ.y, 6)) add(HQ.y + .3, () => Art.base(g, HQ.x, HQ.y, 0, { nation: own.nation, era: 0, time: t, turn: 0, heat: 0, hurt: 0 }));
  if (near(PARADE.x, PARADE.y, 7)) parade(add);
}
/* 데려갈 부대가 가스등 시대 차림으로 줄을 맞춰 선다. 왼쪽 반은 첫 갈래고, 갈래를 열면 오른쪽 반이 찬다 */
function parade(add) {
  /* p는 앞으로, q는 옆으로. 앞은 오른쪽 아래다 */
  const row = (p, q, n, gap, o, f) => { for (let i = 0; i < n; i++) { const a = PARADE.x + p + q + i * gap, b = PARADE.y + (p - q - i * gap) / 2; feet.push(Object.assign({ x: a, y: b }, o)); add(b, () => f(a, b)); } }, dir = Art.bearing(1, .5);
  for (const line of [0, 1]) {
    const q = line ? .5 : -2.4, has = k => own.lvl[k] >= line;
    if (has('rifle')) row(1.8, q, line ? 5 : 6, .46, {}, (a, b) => Art.soldier(g, a, b, { team: 0, era: 0, line, pose: 'walk', k: 0, face: 1 }));
    if (has('gun')) row(0, q + .4, 2, 1.4, { kind: 'gun', line, era: 0, dir }, (a, b) => Art.rig(g, a, b, { team: 0, kind: 'gun', line, era: 0, dir, aim: dir, k: 0, kick: 0 }));
    if (has('horse')) row(-1.9, q + .1, 3, .92, { kind: 'horse' }, (a, b) => Art.rider(g, a, b, { team: 0, line, k: null, cut: 0, face: 1 }));
  }
}
/* 땅은 여덟 칸씩 잘라 한 번만 그려 두고 이어 붙인다. px는 한 칸의 화소 수다 */
const CUT = 8, LAP = .1, floors = new Map();
let floorPx = 0;
function floor(X, Y, w, h, px) {
  if (px !== floorPx) { floorPx = px; floors.clear(); }
  const far = Math.floor((X + w) / CUT);
  if (floors.size > 28) for (const [id, v] of floors) if (Math.abs(v.i - far) > 3) floors.delete(id);
  for (let j = Math.floor(Y / CUT); j * CUT < Y + h; j++) for (let i = Math.floor(X / CUT); i * CUT < X + w; i++) {
    let v = floors.get(i + ',' + j);
    if (!v) {
      const c = document.createElement('canvas'), l = c.getContext('2d', { alpha: false }), n = CUT + LAP; c.width = c.height = Math.ceil(n * px); const s = c.width / n;
      l.setTransform(s, 0, 0, s, -i * CUT * s, -j * CUT * s); Art.town(l, i * CUT, j * CUT, n, n, STREETS, LOTS, SHADY); floors.set(i + ',' + j, v = { c, i });
    }
    g.drawImage(v.c, i * CUT, j * CUT, CUT + LAP, CUT + LAP);
  }
}
/* 다른 자리에 있는 것들은 한가할 때 하나씩 미리 그려 둔다. 안 그러면 처음 넘길 때 멈칫한다 */
let ahead = null, aside = null;
function warm() {
  if (!ahead) {
    ahead = []; for (const k of KINDS) for (const line of order(k)) ERA.forEach((_, era) => { if (about(own.nation, k, line, era)) ahead.push(() => pic(k + line + era, closed(k, line))); });
    things((y, f) => ahead.push(f), true); aside = aside || document.createElement('canvas').getContext('2d');
  }
  const f = ahead.pop(); if (!f) return;
  const old = g; g = aside; f(); g = old;
}
function draw(dt, to) {
  const k = cam.c * D, X = cam.x - cam.px / cam.c, Y = cam.y - cam.py / cam.c;
  /* 넘기는 동안에는 한 번에 조금씩만 뜬다 */
  Art.tick(cam.x === to.x ? 99 : 3); g.setTransform(k, 0, 0, k, -X * k, -Y * k); g.imageSmoothingEnabled = true; floor(X, Y, W / cam.c, H / cam.c, sharp);
  const list = []; things((y, f) => list.push([y, f])); list.sort((p, q) => p[0] - q[0]); Art.shades(g, feet); for (const it of list) it[1]();
  for (const p of dust) { p.t += dt; const q = p.t / .7; if (q >= 1) continue; g.globalAlpha = .8 * (1 - q); oval(p.x + p.vx * q, p.y + p.vy * q - q * .2, .24 * (1 - q * .4), .18 * (1 - q * .4)); g.fillStyle = '#efe6d0'; g.fill(); }
  g.globalAlpha = 1; dust = dust.filter(p => p.t < .7);
  g.setTransform(D, 0, 0, D, 0, 0); night(); g.setTransform(k, 0, 0, k, -X * k, -Y * k);
  for (const l of lit()) Art.shine(g, l.x, l.y, l.k);
}
/* 전투 쪽에서 매 화면 부른다. 로비는 움직이는 것이 적어서 1초에 서른 번이면 된다 */
function frame(dt) {
  idle += dt;
  if (!on || idle < 1 / 33) return;
  dt = Math.min(idle, .1); idle = 0; clock += dt;
  if (word && word.until < clock) word = null;
  ui.put($('word'), word ? word.text : ''); ui.css($('word'), [word && word.cls]);
  /* 트리가 화면을 덮고 있으면 뒤의 도시는 그리지 않는다 */
  if (tab === 'army') return;
  const w = view.clientWidth, h = view.clientHeight, d = ui.fine();
  if (!w || !h) return;
  const moved = w !== W || h !== H || d !== D;
  if (moved) { W = w; H = h; D = d; view.width = Math.round(W * D); view.height = Math.round(H * D); darkAt = ''; }
  const to = aim();
  if (!cam || moved || calm) cam = Object.assign({}, to); else move(to, 1 - Math.exp(-dt * 8));
  if (Math.abs(to.c - cam.c) < .05 && Math.abs(to.x - cam.x) < .004 && Math.abs(to.y - cam.y) < .004) Object.assign(cam, to);
  /* 자리마다 크기가 조금씩 다르다. 눈에 띄게 다를 때만 그림을 새로 뜬다 */
  const s = Math.ceil(to.c * D); if (s > sharp * 1.12 || s < sharp * .6) { Art.setScale(sharp = s); ahead = null; }
  if (cam.x === to.x) warm();
  walkOn(dt);
  for (const k in rise) { rise[k] += dt / .9; if (Math.random() < .5) { const { x, y } = LOT[k]; puff(x + (Math.random() - .5) * 4, y + .6 + Math.random() * .8, 2); } if (rise[k] >= 1) delete rise[k]; }
  draw(dt, to);
}
/* ---------- 트리. 위가 처음 시대고 아래로 갈수록 나중 시대다. 처음부터 갈라진 줄기는 첫 줄기의 오른쪽에,
   1차 대전에 갈라지는 줄기는 맨 왼쪽에, 2차 대전에 갈라지는 나라 갈래는 첫 줄기 바로 왼쪽에 선다 ---------- */
const WIDE = 92, GAP = 8, MID = 11, TALL = 22, START = [0, 0, 1, 2];
let trees = null;
const mine = kind => Sim.R.nations[own.nation].own.kind === kind, order = kind => mine(kind) ? [2, Sim.OWN, 0, 1] : [2, 0, 1], closed = (kind, line) => line !== Sim.OWN && line > own.lvl[kind];
/* 앞 칸에서 이 칸으로 내려오는 금. list는 줄기가 놓인 차례다 */
const path = (list, line, era) => { const at = l => list.indexOf(l) * WIDE + (WIDE - GAP) / 2, a = at(era === START[line] ? 0 : line), b = at(line); return a === b ? `M${a} -1V${TALL + 1}` : `M${a} -1V${MID}H${b}V${TALL + 1}`; };
/* 고른 칸까지 거쳐 온 칸인가. 어느 부대에서 시작해야 거기에 닿는지 보인다 */
const passed = (line, era) => era <= mark.era && (line === mark.line || (line === 0 && era < START[mark.line]));
const svg = (tag, set) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in set) e.setAttribute(k, set[k]); return e; };
function plant() {
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }, board = $('board'), ages = el('div', 'ages');
  board.textContent = ''; ERA.forEach((name, era) => { const e = el('span', '', name); e.style.gridRow = era * 2 + 3; ages.append(e); }); board.append(ages);
  trees = Object.fromEntries(KINDS.map(k => {
    const box = el('div', 'tree'), root = el('button', 'root', CORPS[k] + ' 학교'), lvl = el('em'), nodes = [], list = order(k);
    root.type = 'button'; root.style.gridColumn = list.indexOf(0) + 1; root.append(lvl); box.append(root); root.addEventListener('click', () => { if (!swept) { go('town'); point(k); } });
    ERA.forEach((_, era) => {
      const s = svg('svg', { viewBox: `0 0 ${list.length * WIDE - GAP} ${TALL}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }); s.style.gridRow = era * 2 + 2; box.append(s);
      list.forEach((line, i) => {
        const t = about(own.nation, k, line, era); if (!t) return;
        const b = el('button'), c = el('canvas'), v = { line, era, b, c, p: svg('path', { d: path(list, line, era) }), shut: null };
        b.type = 'button'; b.style.gridRow = era * 2 + 3; b.style.gridColumn = i + 1; c.width = c.height = 132; b.append(c, el('b', '', t[0])); s.append(v.p); box.append(b); nodes.push(v);
        b.addEventListener('click', () => { if (swept) return; corps = k; mark = { line, era }; refresh(); });
      });
    });
    board.append(box); return [k, { box, lvl, nodes }];
  }));
  ui.css(board, [mine('rifle') || mine('gun') || mine('horse') ? 'more' : '']);
}
function prune() {
  if (!trees) plant();
  for (const k of KINDS) {
    const { box, lvl, nodes } = trees[k]; ui.css(box, ['tree', mine(k) && 'four', k === corps && 'now']); ui.put(lvl, own.lvl[k] + ' / ' + COST.length);
    for (const v of nodes) {
      const shut = closed(k, v.line), here = k === corps, chosen = here && v.line === mark.line && v.era === mark.era, on = here && passed(v.line, v.era);
      if (shut !== v.shut) { v.shut = shut; const c = v.c.getContext('2d'); c.clearRect(0, 0, 132, 132); c.drawImage(pic(k + v.line + v.era, shut), 0, 0, 132, 132); }
      ui.css(v.b, [shut && 'shut', chosen && 'on', news[k] === v.line && 'hint']); v.b.setAttribute('aria-pressed', chosen); v.p.setAttribute('class', on ? 'on' : shut ? 'shut' : '');
      /* 고른 길이 다른 금 위로 지나간다 */
      if (on) v.p.parentNode.append(v.p);
    }
    delete news[k];
  }
}

const say = (text, cls, cut) => { word = { text, cls, until: clock + 2.4 }; if (cut) Sound.cut(cut); };

/* ---------- 글과 단추 ---------- */
let rows;
/* 고른 나라의 군모를 씌운다. 간직해 둔 버튼 그림은 버리고 다시 그린다. 나라마다 갈래도 달라서 트리는 다시 심는다 */
function suit() { ui.wear([own.nation, own.foe || own.nation]); pics = {}; ahead = trees = null; if (mark.line === Sim.OWN) mark = { line: 0, era: 0 }; }
function build(kind) {
  if (price(kind) === undefined) return;
  if (!able(kind)) return say('국고가 £' + (price(kind) - own.money).toLocaleString('en-US') + ' 모자란다', 'warn', 'no');
  own.money -= price(kind); own.lvl[kind]++; keep(); news[kind] = own.lvl[kind];
  if (!calm) { rise[kind] = 0; puff(LOT[kind].x, LOT[kind].y + .6, 12); }
  Sound.cut('build'); say(josa(firstOf(kind, own.lvl[kind]), '이', '가') + ' 열렸다', '', 'coin'); refresh();
}
function refresh() {
  ui.put($('money'), '£' + own.money.toLocaleString('en-US')); ui.put($('score'), own.win + own.loss ? own.win + '승 ' + own.loss + '패' : '');
  for (const k of KINDS) {
    const r = rows[k], n = own.lvl[k], cost = price(k), done = cost === undefined;
    ui.pic(r.pic, k + Math.min(n + 1, 2) + (n ? 1 : 0)); ui.put(r.lvl, n + ' / ' + COST.length); ui.put(r.note, done ? firstOf(k, 1) + ', ' + josa(firstOf(k, 2), '을', '를') + ' 쓴다' : josa(firstOf(k, n + 1), '이', '가') + ' 열린다');
    r.cost.hidden = r.el.disabled = done; ui.put(r.cost, done ? '' : '£' + cost); ui.css(r.cost, ['push', !able(k) && 'no poor']); ui.css(r.el, ['row']);
  }
  for (const b of $('tabs').children) { const now = b.dataset.tab === tab; ui.css(b, [now && 'on']); b.setAttribute('aria-current', now ? 'page' : 'false'); }
  for (const b of $('kinds').children) ui.css(b, ['push', b.dataset.kind === corps && 'on']);
  for (const b of $('flags').children) { const now = b.dataset.nation === own.nation; ui.css(b, ['push', now && 'on']); b.setAttribute('aria-pressed', now); }
  NATION[own.nation].slice(1).forEach((v, i) => ui.put($(['lay', 'edge', 'flaw'][i]), v)); ui.put($('own'), ERA[START[Sim.OWN]] + '부터 ' + josa(PROPER[own.nation][START[Sim.OWN]][0], '을', '를') + ' 쓴다');
  $('schools').hidden = tab !== 'town'; $('sally').hidden = $('nations').hidden = tab !== 'march'; $('troops').hidden = $('board').parentNode.hidden = tab !== 'army';
  if (tab !== 'army') return;
  prune();
  const t = about(own.nation, corps, mark.line, mark.era), shut = closed(corps, mark.line);
  ui.put($('who'), t[0]); ui.put($('when'), ERA[mark.era] + (shut ? ', 학교 ' + mark.line + '단계' : mark.line === Sim.OWN ? ', ' + NATION[own.nation][0] + '만 쓴다' : '')); ui.put($('good'), t[1]); ui.put($('bad'), t[2]); ui.put($('duty'), mark.era >= Sim.R.dig.from ? DUTY[corps] : '');
}
function go(to) { if (to === tab) return; tab = to; refresh(); }
function climb(kind) { if (kind !== corps) { corps = kind; mark = { line: 0, era: 0 }; } refresh(); }
/* 그 학교의 줄을 짚어 준다. 돈은 줄을 눌러야 나간다 */
function point(k) { const e = rows[k].el; e.classList.remove('hint'); void e.offsetWidth; e.classList.add('hint'); }
/* 옆으로 쓸어 넘기면 도시, 출정, 병과 셋을 차례로 지나간다. 넓은 화면에는 세 트리가 한꺼번에 보인다. index.html의 너비와 맞아야 한다 */
const roomy = matchMedia('(min-aspect-ratio:1/1) and (min-width:1100px)');
function step(d) {
  const one = !roomy.matches, list = one ? ['town', 'march', ...KINDS] : ['town', 'march', 'army'], i = clamp(list.indexOf(tab === 'army' && one ? corps : tab) + d, 0, list.length - 1), to = list[i];
  if (KINDS.includes(to)) { tab = 'army'; climb(to); } else go(to);
}
function tap(x, y) {
  if (tab !== 'town') return;
  const u = (x - cam.px) / cam.c + cam.x, v = (y - cam.py) / cam.c + cam.y, k = KINDS.find(k => Math.abs(u - LOT[k].x) / 3 + Math.abs(v - LOT[k].y + .8) / 2.6 < 1);
  if (k) point(k);
}
/* 쓸어 넘기다가 칸 위에서 손을 떼도 그 칸을 누른 것으로 치지 않는다 */
let swept = false;
function setup(o) {
  ui = o; own = valid(o.town) || kept() || fresh(); view = $('view'); g = view.getContext('2d', { alpha: false }); dark = document.createElement('canvas');
  const last = LAMPS[LIT + own.lamps - 1]; walker = Object.assign(beside(last), { s: last.s, t: last.t, face: 1, k: -1, up: 0, on: -1, glow: 1, job: null });
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  rows = Object.fromEntries(KINDS.map(k => {
    const e = el('button', 'row'), what = el('span'), name = el('b'), lvl = el('em'), note = el('small'), cost = el('span', 'push'), c = el('canvas');
    e.type = 'button'; name.append(CORPS[k] + ' 학교', lvl); what.append(name, note); e.append(c, what, cost); e.addEventListener('click', () => build(k)); $('schools').append(e);
    return [k, { el: e, pic: c, lvl, note, cost }];
  }));
  for (const n of NATIONS) { const b = el('button', 'push'), c = el('canvas'); b.type = 'button'; b.dataset.nation = n; ui.banner(c, n); b.append(c, NATION[n][0]); b.addEventListener('click', () => { own.nation = n; keep(); suit(); refresh(); }); $('flags').append(b); }
  for (const b of $('tabs').children) b.addEventListener('click', () => go(b.dataset.tab));
  for (const b of $('kinds').children) b.addEventListener('click', () => climb(b.dataset.kind));
  $('sally').addEventListener('click', () => ui.start());
  let from = null;
  for (const el of [view, $('board').parentNode]) {
    el.addEventListener('pointerdown', e => { from = { id: e.pointerId, x: e.clientX, y: e.clientY }; swept = false; });
    el.addEventListener('pointerup', e => { if (!from || from.id !== e.pointerId) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; from = null; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) { swept = true; step(dx < 0 ? 1 : -1); } else if (Math.hypot(dx, dy) < 12) tap(e.clientX, e.clientY); });
  }
  addEventListener('keydown', e => { if (!on || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'ArrowRight' || e.code === 'KeyD') step(1); else if (e.code === 'ArrowLeft' || e.code === 'KeyA') step(-1); else if (e.code === 'Enter' && tab === 'march' && document.activeElement === document.body) ui.start(); else return; e.preventDefault(); });
}
/* done이면 싸우고 돌아온 길이다. 지을 것이 있으면 도시부터 보여 준다 */
function show(done) { on = true; document.body.classList.add('lobby'); $('lobby').hidden = false; tab = done && KINDS.some(able) ? 'town' : 'march'; cam = null; sharp = 0; word = null; suit(); refresh(); Sound.tune('lobby'); }
function hide() { on = false; document.body.classList.remove('lobby'); $('lobby').hidden = true; dust = []; }
function earn(win) { const n = win ? WIN : LOSS; own.money += n; own[win ? 'win' : 'loss']++; keep(); return n; }
/* 이번 판의 두 나라. 적은 나머지 셋 가운데서 나오고, 지난 판과는 다른 나라다 */
function nations() { const list = NATIONS.filter(n => n !== own.nation && n !== own.foe); own.foe = list[Math.floor(Math.random() * list.length)]; keep(); return [own.nation, own.foe]; }
/* 이번 판에 두 편이 쓸 수 있는 갈래. 나라 갈래가 없는 병과에서는 규칙이 알아서 뺀다 */
function sides() { const full = own.win + own.loss >= EASY, all = f => Object.fromEntries(KINDS.map(k => [k, f(k)])); return [all(k => [0, 1, 2].slice(0, own.lvl[k] + 1).concat(Sim.OWN)), all(() => full ? [0, 1, 2, Sim.OWN] : [0])]; }

root.Lobby = { ERA, about, NATION, nations, get town() { return own; }, get tab() { return tab; }, get on() { return on; }, setup, show, hide, frame, earn, sides, go, start() { ui.start(); }, where(x, y) { return [(x - cam.x) * cam.c + cam.px, (y - cam.y) * cam.c + cam.py]; } };
})(typeof self !== 'undefined' ? self : this);
