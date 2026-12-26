/* 화면, 입력, 연출. 규칙은 sim.js, 지도는 map.js, 그림은 art.js에 있다. */
(function () {
'use strict';
const { R, ARMY, KINDS, BUILDS } = Sim, { N, E, SEC, T, TRACKS } = World, { ERA, about, NATION } = Lobby, ROWS = N / SEC, ME = 0, FOE = 1;
const $ = id => document.getElementById(id);
const field = $('field'), bg = $('bg'), fg = $('fg'), map = $('map'), g = fg.getContext('2d'), m2 = map.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, MOUSE = matchMedia('(hover:hover) and (pointer:fine)');
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), len = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const count = n => n.toLocaleString('en-US');
const PAPER = '#eadfc6', INK = '#241a12', BRASS = '#d0a748', HUE = ['#5f86bd', '#bb5a44'];
/* 부대 칸 여섯. 앞의 셋은 병과마다의 첫째 부대고 뒤의 셋은 둘째다. 단축키 1~6도 이 차례다 */
const SLOTS = [0, 1].flatMap(no => KINDS.map(kind => ({ kind, no })));

/* 안내에 나오는 곳. 가까운 탄광, 도적이 가장 적은 금맥, 한가운데 금광. 어느 배치든 번호는 같다 */
const FIRST = World.plan(0), PIT = FIRST.sites.findIndex(p => p.k === 'coal'), VEIN = FIRST.camps[0].ore, HILL = FIRST.sites.length - 1, STOCK = ['iron', 'coal', 'gold'];
/* 이번 판의 광물 자리, 인원 창과 화살표를 띄울 자리, 도적의 천막 */
let SITES, TAG, TENTS;
function place(map) {
  const { sites, camps } = World.plan(map);
  SITES = sites;
  /* 본진 철은 세 덩이를 하나로 친다 */
  TAG = sites.map(p => p.k === 'iron' ? { x: 35.7, y: 62.2 } : { x: p.x, y: p.y - (p.big ? 4 : p.k === 'coal' ? 3.9 : 2) });
  TENTS = camps.map(c => ({ ore: c.ore, x: c.x, y: c.y - 1.4, fire: c.fire }));
}

/* 건설 버튼이 여는 창의 줄 순서 */
const WORKS = ['home', 'mill', 'hall', 'shop', 'lamp'];
/* shelf는 열려 있는 창이다. build 건설, new와 병과 새로 뽑을 부대의 갈래, turn과 번호 그 부대가 갈아탈 갈래. 비어 있으면 닫혀 있다.
   placing은 자리를 고르는 중인 명령이다. 다음에 누르는 땅이 그 자리가 된다. nudge는 잠깐 짚어 줄 병과다. soot는 요즘 제철소가 돌아간 만큼(0~1)이다 */
let S = null, soot, rails, ruins, cmds, prev, at, eyes, view, fx, bodies, alerts, told, shake, wheel, spin, heat, glow, gear, ranAt, crewAt, crewEnd, paused, endAt, acc, last, clock, toast, there, eraEnd, guide, guideAt, shown, plus, shelf, aimRow, placing, tapped, nudge, railAt;
/* 고른 부대의 번호. 다시 누를 때까지 골라진 채로 있다. 비어 있으면 명령은 모든 부대에게 간다 */
const picked = new Set();
let W = 0, H = 0, DPR = 1, C0 = 1, C = 1, zoom = 1, want = 1, X0 = 0, Y0 = 0;
/* cam은 화면 한가운데가 보는 칸. fly는 날아갈 곳, follow는 따라가는 광부나 부대이고 off는 아직 못 따라붙은 거리 */
const cam = { x: 40, y: 64 }, slide = { x: 0, y: 0 }, off = { x: 0, y: 0 }, ZOOM = [.5, 1.9];
let fly = null, follow = 0, pin = null, sharp = 0;

/* ---------- 시작과 배치 ---------- */
const RECENT = 'mini-rts-map';
/* 광물 배치는 판마다 다르게, 바로 앞 판과는 겹치지 않게 고른다 */
function shuffle() {
  const n = World.LAYOUTS.length; let before = S ? S.map : -1;
  try { if (!S) before = +(localStorage.getItem(RECENT) || -1); } catch (_) { /* 저장을 막아 둔 창 */ }
  const map = (Math.max(0, before) + (before < 0 ? 0 : 1) + Math.floor(Math.random() * (before < 0 ? n : n - 1))) % n;
  try { localStorage.setItem(RECENT, map); } catch (_) { /* 위와 같음 */ }
  return map;
}
function begin(state) {
  S = state || Sim.newGame(shuffle(), Lobby.sides(), Lobby.nations()); place(S.map); Lobby.hide(); wear(S.teams.map(v => v.nation));
  const t = S.teams[ME];
  rails = World.RAILS.filter((_, i) => layOf(i) === 'rail'); S.teams.forEach((v, i) => { banner($(i ? 'flagFoe' : 'flagMe'), v.nation); $(i ? 'foe' : 'me').setAttribute('aria-label', (i ? '적 기지, ' : '우리 기지, ') + NATION[v.nation][0]); });
  soot = 1; ruins = []; cmds = []; prev = new Map(); at = new Map(); view = new Map(); fx = []; bodies = []; alerts = []; told = {}; picked.clear(); loose(); driver = 0; droveAt = -9; spared.clear();
  shake = S.ores.map(() => 0); wheel = S.ores.map(() => 0); spin = S.ores.map(() => 0); plus = 0; gear = 0;
  heat = [0, 0]; glow = [{}, {}]; ranAt = t.lit ? 0 : -1; shelf = ''; aimRow = ''; placing = null; tapped = { id: 0, at: -9 }; nudge = { kinds: [], until: 0 }; there = null; railAt = -99; for (const p of PLACES) p.k = 1;
  crewAt = -1; crewEnd = 0; paused = false; endAt = 0; acc = 0; last = 0; clock = 0; toast = null; eraEnd = 0; guide = ''; guideAt = 0;
  shown = { have: Object.assign({}, t.have), ore: S.ores.map(o => o.max), camp: TENTS.map(c => Sim.guarded(S, c.ore)), site: {}, era: 0 };
  /* 영국의 터는 비어 있어도 말뚝이 서 있어서 어디인지 안다. 다른 나라의 건물은 봐야 안다 */
  for (const b of BUILDS) { const { x, y } = layOf(FOE) === 'plot' ? S.teams[FOE].site[b] : { x: null, y: null }; shown.site[b] = { lvl: 0, up: -1, hp: R.site.hp, x, y }; }
  land.clear(); bg.textContent = ''; spots = new Map(); pits = []; memo = {}; readied = ''; known.fill(0); spread(); fogAt = mapAt = miniAt = hudAt = hudOn = plotAt = 0;
  Object.assign(cam, homeView()); want = 1; setZoom(1); slide.x = slide.y = 0; fly = pin = null; follow = 0; touch.clear(); grab = pinch = null;
  /* 로비가 제 크기로 그려 둔 그림을 전장 크기로 다시 그린다 */
  sharp = 0; $('cover').hidden = true; $('era').className = '';
  eyes = []; survey(); between(1);
  if (S.over >= 0) return finish();
  Sound.hush(false); Sound.tune('era' + t.era); if (!state) Sound.call('start');
}
/* 그 편이 건물을 놓는 법과, 화면에 보이는 건물. 적의 건물은 마지막으로 본 모습이다 */
const layOf = team => R.nations[S.teams[team].nation].lay, siteOf = (team, b) => team === ME ? S.teams[ME].site[b] : shown.site[b];
/* 기지와 건물 터 넷, 본진 철이 한눈에 들어오는 자리 */
const homeView = () => ({ x: S.teams[ME].base.x - .5, y: S.teams[ME].base.y - 2.7 });
/* 휴대폰의 세 배 해상도를 그대로 칠하면 화소가 너무 많아 밀린다. 두 배까지만 칠하고, 그래도 벅찬 기계에서는 한 단계씩 거칠게 그린다 */
const FINE = [1, .75, .55], dense = () => Math.min(window.devicePixelRatio || 1, 2), fine = () => dense() * FINE[coarse];
let coarse = 0, tried = 0, gaps = [], sized = false;
/* 화면 사이가 자꾸 벌어지면 한 단계 낮춘다. 낮춰도 그대로면 그림 탓이 아니므로 되돌리고 그만둔다 */
function pace(ms) {
  if (tried < 0 || ms > 250) { gaps.length = 0; return; }
  gaps.push(ms);
  if (gaps.length < 100) return;
  /* 바꾼 직후와 어쩌다 한 번 멈칫한 것은 빼고 본다 */
  const list = gaps.slice(25).sort((a, b) => a - b).slice(0, 64), mean = list.reduce((a, b) => a + b, 0) / list.length;
  gaps.length = 0; sized = false;
  if (tried && mean > tried * .93) { coarse--; tried = -1; }
  else if (mean > 21 && coarse < FINE.length - 1) { coarse++; tried = mean; }
  else tried = 0;
}
/* 크기는 바뀌었을 때만 잰다. 매 화면 재면 그때마다 글자 자리까지 다시 셈한다 */
const sizer = new ResizeObserver(() => { sized = false; });
sizer.observe(field); sizer.observe(map);
function layout() {
  if (sized) return;
  const w = field.clientWidth, h = field.clientHeight, d = fine(), m = Math.round(map.clientWidth * dense());
  /* 캔버스의 처음 크기가 300×150이라 너비만 견주면 높이가 틀린 채로 남는 화면이 있다 */
  if (map.width !== m || map.height !== m) { map.width = map.height = m; mapAt = 0; }
  if (!w || !h) return;
  sized = true;
  if (w === W && h === H && d === DPR) return;
  W = w; H = h; DPR = d;
  fg.width = Math.round(W * DPR); fg.height = Math.round(H * DPR);
  /* 처음 보이는 넓이. 가로로 열한 칸, 세로로 열다섯 칸이면 터 넷이 다 들어온다. 누운 휴대폰처럼 낮은 화면에서는 사람이 너무 작아지지 않게 그만큼 덜 본다 */
  C0 = Math.min(W / 11, Math.max(H / 15.4, Math.min(H / 8, 36)));
  setZoom(zoom);
}
/* 버튼에 그림을 넣는다. 바뀔 때만 다시 그린다. 나라가 바뀌면 군모가 달라져서 이름이 같아도 다시 그린다 */
let suit = '';
function pic(c, name) {
  if (c.dataset.on === name + suit) return;
  c.dataset.on = name + suit; c.width = c.height = 192; Art.icon(c.getContext('2d'), name, 192);
}
/* 두 편의 나라에 맞추어 옷을 입힌다 */
const wear = list => { suit = list[0]; Art.dress(list); for (const c of document.querySelectorAll('[data-ic^=rifle]')) pic(c, c.dataset.ic); };
/* 작은 지도에 놓는 그림 */
const stamps = {}, stamp = name => stamps[name] || (stamps[name] = (() => { const c = sheet(96, 96); Art.icon(c.getContext('2d'), name, 96); return c; })());
/* 국기를 넣는다 */
function banner(c, nation) { c.width = 96; c.height = 64; const x = c.getContext('2d'); x.scale(4, 4); Art.flag(x, nation, 24, 16); }

/* ---------- 카메라 ---------- */
function setZoom(z) { zoom = clamp(z, ...ZOOM); C = C0 * zoom; }
/* 확대하는 동안은 있던 그림을 늘려 쓰고, 멈추면 그 크기로 다시 또렷하게 그린다 */
let still = 0, lastC = 0;
function refine(dt) {
  still = C === lastC ? still + dt : 0; lastC = C;
  const px = Math.ceil(C * DPR);
  if (!sharp || (still > (pinch ? .4 : .15) && (px > sharp * 1.12 || px < sharp * .5))) Art.setScale(sharp = px);
}
const jump = (x, y) => { fly = { x, y }; follow = 0; slide.x = slide.y = 0; };
const onScreen = (p, pad) => Math.abs(p.x - cam.x) < W / 2 / C + pad && Math.abs(p.y - cam.y) < H / 2 / C + pad;
const spot = id => S.squads.some(q => q.id === id && (q.to || q.st === 'steer')) ? at.get(id) : null;
/* 보낸 부대가 화면에 있으면 따라간다. 화면 밖에서 오는 부대는 갈 곳을 보며 기다린다 */
function chase(id) {
  const p = at.get(id);
  if (!p || !onScreen(p, .5)) { follow = 0; return; }
  trail(id, p);
}
function trail(id, p) { follow = id; fly = null; slide.x = slide.y = 0; off.x = cam.x - p.x; off.y = cam.y - p.y + .5; }
function moveCam(dt) {
  if (Math.abs(want - zoom) > .002) {
    setZoom(lerp(zoom, want, 1 - Math.exp(-dt * 14)));
    if (pin && !follow) { cam.x = pin.wx - (pin.x - W / 2) / C; cam.y = pin.wy - (pin.y - H / 2) / C; }
  }
  if (keys.size && !grab && !pinch) for (const k of keys) if (!steers(k)) { cam.x += PAN[k][0] * dt * 900 / C; cam.y += PAN[k][1] * dt * 900 / C; }
  if (!grab && !fly) { cam.x += slide.x * dt; cam.y += slide.y * dt; const k = Math.exp(-dt * 5); slide.x *= k; slide.y *= k; }
  if (fly) {
    const k = 1 - Math.exp(-dt * 9);
    cam.x += (fly.x - cam.x) * k; cam.y += (fly.y - cam.y) * k;
    if (len(fly, cam) < .02) fly = null;
  }
  /* 어긋난 거리를 줄여 가며 따라붙는다. 다 붙으면 늘 화면 한가운데에 있다 */
  const p = follow && spot(follow);
  if (!p) follow = 0;
  else { const k = Math.exp(-dt * 5); off.x *= k; off.y *= k; cam.x = p.x + off.x; cam.y = p.y - .5 + off.y; }
  const hx = Math.min(W / 2 / C, N / 2), hy = Math.min(H / 2 / C, N / 2);
  cam.x = clamp(cam.x, hx - .5, N - .5 - hx); cam.y = clamp(cam.y, hy - .5, N - .5 - hy);
  X0 = Math.round((W / 2 - cam.x * C) * DPR) / DPR; Y0 = Math.round((H / 2 - cam.y * C) * DPR) / DPR;
}

/* ---------- 안개. 가 보지 않은 곳도 땅과 나무와 광물은 어둡게 비치고, 도적과 적은 가 봐야 보인다 ---------- */
/* soft는 본 칸을 둥글게 번지게 한 것, known은 그것을 천천히 따라가는 밝기 */
const UNSEEN = .76, FADED = .46, FR = 3;
const soft = new Float32Array(N * N), known = new Float32Array(N * N), rough = new Float32Array(N * FR * N * FR);
for (let j = 0; j < N * FR; j++) for (let i = 0; i < N * FR; i++) rough[j * N * FR + i] = World.noise(i / 5, j / 5, 71) + World.noise(i / 2.2, j / 2.2, 72) * .4 - .7;
let mist = null, dots = null, fogAt = 0, fogged = 0, fx0 = 0, fy0 = 0;
function spread() {
  const s = S.teams[ME].seen, px = (x, y) => s[World.cell(x, y)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) soft[y * N + x] = (px(x, y) * 4 + (px(x - 1, y) + px(x + 1, y) + px(x, y - 1) + px(x, y + 1)) * 2 + px(x - 1, y - 1) + px(x + 1, y - 1) + px(x - 1, y + 1) + px(x + 1, y + 1)) / 16;
}
/* 지금 눈에 보이는 자리인가 */
const lit = (x, y) => eyes.some(e => Sim.reach(x - e.x, y - e.y) < e.r - .3);
/* 소리도 보고 있는 곳에서 난다. 화면 밖으로 멀어질수록 작아지고 화면 하나만큼 더 가면 안 들린다. least는 멀리서도 들려야 하는 것의 가장 작은 크기 */
const heard = p => { const u = (p.x - cam.x) * C / (W / 2), d = Math.max(Math.abs(u), Math.abs(p.y - cam.y) * C / (H / 2)); return [d < 1 ? 1 - d * .2 : Math.max(0, .8 * (2.2 - d) / 1.2), u]; };
const hear = (name, p, v = 1, least = 0) => { const [k, u] = heard(p); Sound.cut(name, v * Math.max(k, least), u); };
/* 셈은 1초에 스무 번만 하고, 그 사이에는 있던 자리에 그대로 다시 찍는다 */
function fog() {
  const l = cam.x - W / 2 / C, t = cam.y - H / 2 / C;
  if (!mist || clock >= fogAt || l < fx0 - .5 || t < fy0 - .5 || l + W / C > fx0 - .5 + mist.width / FR || t + H / C > fy0 - .5 + mist.height / FR) { haze(fogAt ? clock - fogged : 0); fogged = clock; fogAt = clock + .045; }
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'low';
  g.drawImage(mist, fx0 - .5, fy0 - .5, mist.width / FR, mist.height / FR);
}
function haze(dt) {
  const k = 1 - Math.exp(-dt * 7);
  for (let i = 0; i < N * N; i++) known[i] += (soft[i] - known[i]) * k;
  const x0 = Math.floor(cam.x - W / 2 / C) - 1, y0 = Math.floor(cam.y - H / 2 / C) - 1, w = (Math.ceil(W / C) + 3) * FR, h = (Math.ceil(H / C) + 3) * FR;
  if (!mist || mist.width !== w || mist.height !== h) {
    mist = sheet(w, h); dots = new ImageData(w, h);
    for (let i = 0; i < w * h; i++) { dots.data[i * 4] = 11; dots.data[i * 4 + 1] = 13; dots.data[i * 4 + 2] = 17; }
  }
  const near = eyes.filter(e => onScreen(e, e.r + 2)), top = N * FR - 1; fx0 = x0; fy0 = y0;
  for (let j = 0; j < h; j++) {
    const y = y0 - .5 + (j + .5) / FR, cy = clamp(y, 0, E - .001), iy = Math.floor(cy), v = cy - iy;
    for (let i = 0; i < w; i++) {
      const x = x0 - .5 + (i + .5) / FR, cx = clamp(x, 0, E - .001), ix = Math.floor(cx), u = cx - ix, c = iy * N + ix;
      const r = rough[clamp(y0 * FR + j, 0, top) * N * FR + clamp(x0 * FR + i, 0, top)];
      const been = clamp((lerp(lerp(known[c], known[c + 1], u), lerp(known[c + N], known[c + N + 1], u), v) + r * .22 - .2) / .6, 0, 1);
      let see = 0;
      for (const e of near) {
        const dx = x - e.x, dy = (y - e.y) / World.FLAT, d = dx * dx + dy * dy, far = e.r + .5;
        if (d < far * far) see = Math.max(see, (e.r + r * .8 - Math.sqrt(d)) / 1.5);
      }
      dots.data[(j * w + i) * 4 + 3] = 255 * lerp(UNSEEN, FADED, ease(been)) * (1 - ease(clamp(see, 0, 1)));
    }
  }
  mist.getContext('2d').putImageData(dots, 0, 0);
}

/* ---------- 땅. 아홉 칸씩 그려 둔 장을 깔아 놓고 판째로 민다. 화면이 움직일 때마다 다시 칠하지 않는다 ---------- */
/* UNIT은 깔아 놓은 판에서 한 칸의 크기다 */
const land = new Map(), PAD = .06, SIZE = SEC + PAD * 2, UNIT = 64;
/* fresher는 이번 화면에 땅을 새로 그렸는지 */
let laid = '', plotAt = 0, fresher = false, spots = new Map();
/* 땅에 자국이 남는 것들. 기지와 건물이 서거나 드러나거나 무너지면 그 둘레의 땅만 다시 그린다. 광물은 처음부터 다 보인다 */
function survey() {
  const list = new Map(SITES.map((p, i) => ['o' + i, p]));
  World.BASES.forEach((p, i) => {
    const found = i === ME || Sim.seen(S, ME, S.teams[i].base);
    if (found) list.set('b' + i, p);
    /* 영국의 터는 기지를 찾으면 함께 드러난다 */
    if (found || layOf(i) !== 'plot') for (const b of BUILDS) { const { x, y } = siteOf(i, b); if (x !== null) list.set([i, b, x, y].join(), { b, x, y }); }
  });
  for (const [from, to] of [[list, spots], [spots, list]]) for (const [id, p] of from) if (!to.has(id)) {
    const [rx, ry] = Art.BARE(p), hit = (v, c, r) => v * SEC - .5 < c + r && (v + 1) * SEC - .5 > c - r;
    for (const [k, v] of land) if (hit(k % ROWS, p.x, rx) && hit(Math.floor(k / ROWS), p.y, ry)) v.px = 0;
  }
  spots = list;
}
const pixels = () => Math.min(1200, Math.ceil(SIZE * C * DPR));
function plot(k, px = pixels()) {
  const sx = k % ROWS, sy = (k - sx) / ROWS, c = sheet(px, px), x = c.getContext('2d', { alpha: false });
  x.scale(px / SIZE, px / SIZE); x.translate(-(sx * SEC - .5 - PAD), -(sy * SEC - .5 - PAD));
  Art.ground(x, sx, sy, PAD, [...spots.values()], rails);
  c.style.cssText = `left:${(sx * SEC - .5 - PAD) * UNIT}px;top:${(sy * SEC - .5 - PAD) * UNIT}px;width:${SIZE * UNIT}px;height:${SIZE * UNIT}px`;
  if (land.has(k)) land.get(k).c.remove();
  land.set(k, { c, px });
}
function ground() {
  const sec = v => clamp(Math.floor((v + .5) / SEC), 0, ROWS - 1), hx = W / 2 / C, hy = H / 2 / C, need = [], soon = [], px = pixels();
  const l = sec(cam.x - hx), r = sec(cam.x + hx), t = sec(cam.y - hy), b = sec(cam.y + hy);
  for (let y = Math.max(0, t - 1); y <= Math.min(ROWS - 1, b + 1); y++) for (let x = Math.max(0, l - 1); x <= Math.min(ROWS - 1, r + 1); x++) (x >= l && x <= r && y >= t && y <= b ? need : soon).push(y * ROWS + x);
  const miss = need.filter(k => !land.has(k)), room = Math.max(need.length, 6e7 / (px * px * 4));
  fresher = miss.length > 0;
  /* 여러 장이 한꺼번에 모자라면 한 장만 제대로 그리고, 나머지는 거칠게 깔아 두었다가 한 화면에 한 장씩 고친다 */
  miss.forEach((k, i) => plot(k, i ? Math.min(px, 180) : px));
  if (!miss.length) {
    /* 확대가 멈췄으면 흐린 땅부터, 한가하면 곧 보일 옆 땅을 드문드문 한 장씩 그린다 */
    const dull = need.find(k => { const v = land.get(k); return v.px < 181 && v.px < px || (still > .15 && !pinch && v.px * 1.25 < px); }), next = land.size < room && clock > plotAt ? soon.find(k => !land.has(k)) : undefined;
    if (dull !== undefined) { plot(dull); fresher = true; } else if (next !== undefined) { plot(next); plotAt = clock + .12; fresher = true; }
  }
  for (const [k, v] of land) {
    const on = need.includes(k);
    if (!on && land.size > room) { v.c.remove(); land.delete(k); } else if (on !== !!v.c.parentNode) { if (on) bg.append(v.c); else v.c.remove(); }
  }
  const now = `translate3d(${X0}px,${Y0}px,0) scale(${C / UNIT})`;
  if (now !== laid) bg.style.transform = laid = now;
}

/* ---------- 손가락과 마우스. 끌면 화면이 움직이고, 두 손가락이나 휠로 키우고, 짧게 누르면 명령이다 ---------- */
const touch = new Map();
/* hover는 마우스가 있는 자리다. 손가락에는 없다 */
let grab = null, pinch = null, hover = null;
const inside = e => { const r = fg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const world = p => ({ x: (p.x - X0) / C, y: (p.y - Y0) / C });
function hold(id, p, moved) { grab = { id, x: p.x, y: p.y, cx: cam.x, cy: cam.y, moved, lx: p.x, ly: p.y, t: performance.now() }; }
function span() { const [a, b] = [...touch.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(24, len(a, b)) }; }
fg.addEventListener('pointerdown', e => {
  const p = inside(e);
  if (e.pointerType === 'mouse' && e.button === 2) { const w = world(p); return beckon(w.x, w.y); }
  if (e.button > 1 || touch.size > 1) return;
  touch.set(e.pointerId, p); slide.x = slide.y = 0; fly = null;
  try { fg.setPointerCapture(e.pointerId); } catch (_) { /* 손가락이 이미 떨어진 경우 */ }
  if (touch.size < 2) return hold(e.pointerId, p, false);
  const s = span(), w = world(s); grab = null; pinch = { d: s.d, zoom, wx: w.x, wy: w.y };
});
fg.addEventListener('pointerleave', () => { hover = null; });
fg.addEventListener('pointermove', e => {
  hover = e.pointerType === 'mouse' ? inside(e) : null;
  if (!touch.has(e.pointerId)) return;
  const p = inside(e); touch.set(e.pointerId, p);
  if (pinch) {
    /* 두 손가락 사이에 있던 땅이 그대로 손가락 사이에 있게 한다. 누군가를 따라가는 중이면 그 사람이 한가운데다 */
    const s = span(); setZoom(pinch.zoom * s.d / pinch.d); want = zoom;
    if (!follow) { cam.x = pinch.wx - (s.x - W / 2) / C; cam.y = pinch.wy - (s.y - H / 2) / C; }
    return;
  }
  if (!grab || e.pointerId !== grab.id) return;
  const dx = p.x - grab.x, dy = p.y - grab.y, now = performance.now();
  if (!grab.moved && Math.hypot(dx, dy) > 9) { grab.moved = true; follow = 0; grab.cx = cam.x + dx / C; grab.cy = cam.y + dy / C; }
  if (!grab.moved) return;
  cam.x = grab.cx - dx / C; cam.y = grab.cy - dy / C;
  const dt = Math.max(.004, (now - grab.t) / 1000), k = Math.min(1, dt * 18);
  slide.x = lerp(slide.x, -(p.x - grab.lx) / C / dt, k); slide.y = lerp(slide.y, -(p.y - grab.ly) / C / dt, k);
  grab.lx = p.x; grab.ly = p.y; grab.t = now;
});
const drop = e => {
  if (!touch.delete(e.pointerId)) return;
  if (pinch) { pinch = null; slide.x = slide.y = 0; for (const [id, p] of touch) hold(id, p, true); return; }
  if (!grab || e.pointerId !== grab.id) return;
  const short = !grab.moved && e.type === 'pointerup';
  if (!grab.moved || performance.now() - grab.t > 90) slide.x = slide.y = 0;
  grab = null;
  if (short) { const w = world(inside(e)); tap(w.x, w.y); }
};
for (const k of ['pointerup', 'pointercancel']) fg.addEventListener(k, drop);
fg.addEventListener('contextmenu', e => e.preventDefault());
fg.addEventListener('wheel', e => {
  e.preventDefault();
  const p = inside(e), w = world(p); fly = null; slide.x = slide.y = 0; pin = { x: p.x, y: p.y, wx: w.x, wy: w.y };
  want = clamp(want * Math.exp(-e.deltaY * (e.deltaMode ? 30 : 1) * (e.ctrlKey ? .01 : .0016)), ...ZOOM);
}, { passive: false });
const look = e => { const r = map.getBoundingClientRect(); jump(clamp((e.clientX - r.left) / r.width, 0, 1) * N - .5, clamp((e.clientY - r.top) / r.height, 0, 1) * N - .5); };
map.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 2) { const r = map.getBoundingClientRect(); return beckon((e.clientX - r.left) / r.width * N - .5, (e.clientY - r.top) / r.height * N - .5); } try { map.setPointerCapture(e.pointerId); } catch (_) { /* 위와 같음 */ } look(e); });
map.addEventListener('pointermove', e => { if (e.buttons & 1) look(e); });
map.addEventListener('contextmenu', e => e.preventDefault());

/* 단축키. 한글 자판이어도 되게 글자가 아니라 자리로 읽는다 */
const keys = new Set(), WASD = { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }, PAN = Object.assign({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, WASD);
const KEYS = { KeyQ: 'train', KeyE: 'build', KeyF: 'all' }, NEAR = { Equal: 1.25, NumpadAdd: 1.25, Minus: .8, NumpadSubtract: .8 };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!S) { if (e.code === 'Escape' && !$('cover').hidden) $('go').click(); return; }
  const c = e.code, on = !$('cover').hidden, n = /^(Digit|Numpad)[1-6]$/.test(c) ? +c.slice(-1) - 1 : -1;
  if (c === 'Escape' && (shelf || placing)) { placing = null; open(''); return; }
  if (c === 'Escape' || c === 'KeyP') { if (!e.repeat) $(on ? 'go' : 'pause').click(); return; }
  if (on) return;
  /* 창이 열려 있으면 숫자는 그 줄을 고른다 */
  if (shelf && n >= 0) { const row = rows.filter(r => !r.el.hidden)[n]; if (row && !e.repeat) row.el.click(); return; }
  if (n >= 0) { if (!e.repeat && !SLOTS[n].box.hidden) press(SLOTS[n], e.shiftKey); }
  else if (PAN[c]) { keys.add(c); if (!steers(c)) { follow = 0; fly = null; } }
  else if (NEAR[c]) { pin = null; want = clamp(want * NEAR[c], ...ZOOM); }
  else if (c === 'Space') goHome();
  else if (c === 'KeyR') { if (!e.repeat && troops().length) withdraw(picked.size ? [...picked] : undefined); }
  else if (KEYS[c]) { const b = $(KEYS[c]); if (!e.repeat && !b.hidden && !b.disabled) b.click(); }
  else return;
  e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); loose(); });
/* 마우스로 누른 버튼이 스페이스바에 또 눌리지 않게 한다 */
addEventListener('click', e => { const b = e.detail && e.target.closest && e.target.closest('button'); if (b) b.blur(); });

/* ---------- 직접 몰기. 조이스틱이나 WASD를 미는 동안 고른 부대가 그쪽으로 간다 ---------- */
/* 조작은 설정에서 고른다. tap은 땅을 눌러 보내기만 하고, drive는 미는 것도 된다. 어느 쪽이든 땅을 누르면 간다 */
const HAND = 'mini-rts-hand';
let hand = 'tap'; try { if (localStorage.getItem(HAND) === 'drive') hand = 'drive'; } catch (_) { /* 저장을 막아 둔 창 */ }
const stick = $('stick'), knob = stick.lastElementChild, thumb = { id: null, x: 0, y: 0 };
/* 앞장선 부대의 번호. 밀고 있지 않으면 0이다. spared는 미는 도중에 물러나라고 한 부대들이다. 손을 뗄 때까지 다시 끌어들이지 않는다 */
let driver = 0, droveAt = -9; const spared = new Set();
const drives = () => hand === 'drive' && picked.size > 0 && !placing && !shelf && S.over < 0;
/* 이 글쇠가 지금 화면이 아니라 부대를 움직이는가 */
const steers = c => !!WASD[c] && drives();
/* 손잡이를 놓는다 */
function loose() { thumb.id = null; thumb.x = thumb.y = 0; knob.style.transform = ''; }
/* 손잡이는 가운데에서 REACH만큼까지 움직이고, 가운데 가까이는 안 민 것으로 친다. 얼마나 세게 밀었는지는 따지지 않는다 */
const REACH = .56, SLACK = .16;
function push(e) {
  const r = stick.getBoundingClientRect(), u = r.width / 2, x = (e.clientX - r.left) / u - 1, y = (e.clientY - r.top) / u - 1, L = Math.hypot(x, y), k = u * Math.min(1, REACH / (L || 1));
  thumb.x = L > SLACK ? x / L : 0; thumb.y = L > SLACK ? y / L : 0; knob.style.transform = `translate(${(x * k).toFixed(1)}px,${(y * k).toFixed(1)}px)`;
}
stick.addEventListener('pointerdown', e => {
  if (thumb.id !== null || e.button) return;
  e.preventDefault(); thumb.id = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (_) { /* 손가락이 이미 떨어진 경우 */ }
  push(e);
});
stick.addEventListener('pointermove', e => { if (e.pointerId === thumb.id) push(e); });
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(k, e => { if (e.pointerId === thumb.id) loose(); });
stick.addEventListener('contextmenu', e => e.preventDefault());
/* 규칙이 한 걸음 갈 때마다 부른다. 미는 동안에는 매번 명령을 보내야 하고, 안 보내면 손을 뗀 것이다.
   밀기 시작하거나 앞장선 부대가 바뀌면 화면이 그 부대를 따라간다. 화면 밖에 있던 부대라도 모는 동안에는 보여야 한다 */
function drive() {
  let { x, y } = thumb;
  if (drives()) for (const k of keys) if (WASD[k]) { x += WASD[k][0]; y += WASD[k][1]; }
  const list = drives() && (x || y) ? troops().filter(q => picked.has(q.id) && !spared.has(q.id)).sort((a, b) => rank(a) - rank(b)) : [];
  if (!list.length) { if (driver) { driver = 0; droveAt = clock; } if (!x && !y) spared.clear(); return; }
  const lead = list.find(q => !Sim.arm(S, q).fly) || list[0];
  if (lead.id !== driver) {
    if (!driver && clock - droveAt > 3) Sound.cut('drum');
    driver = lead.id; crewAt = -1; trail(lead.id, at.get(lead.id) || lead);
  }
  cmds.push({ k: 'steer', team: ME, squads: list.map(q => q.id), x, y });
}
/* 앞장서는 차례. 규칙과 같다 */
const rank = q => KINDS.indexOf(q.kind) * 2 + q.no;

/* ---------- 명령 ---------- */
const order = c => { if (S.over < 0 && !paused) cmds.push(Object.assign({ team: ME }, c)); };
const troop = (kind = 'rifle') => Sim.squadOf(S, ME, kind), troops = () => Sim.squadsOf(S, ME), squadBy = id => S.squads.find(q => q.id === id);
const inSlot = v => S.squads.find(q => q.team === ME && q.kind === v.kind && q.no === v.no);
/* 새 부대가 들어갈 칸. 둘 다 찼으면 없다 */
const vacant = kind => SLOTS.find(v => v.kind === kind && !inSlot(v));
/* 고른 부대에게만, 아무도 안 골랐으면 모두에게 하는 말이다 */
const whom = () => picked.size ? { squads: [...picked] } : {};
const goHome = () => { const h = homeView(); jump(h.x, h.y); };
$('train').addEventListener('click', () => order({ k: 'train' }));
$('home').addEventListener('click', goHome);
/* 부대 칸. 없으면 뽑고, 있으면 그 부대로 바꿔 고른다. 고른 칸을 다시 누르면 놓는다. 그동안 땅을 누르면 언제나 그 부대가 간다.
   add면 고르던 부대에 더하거나 뺀다. 길게 누르거나 Shift를 누르고 누른 것이다. 하나씩 더해지기만 하면 보내지 않을 부대를 일일이 놓아야 해서, 그냥 누르면 바꾸는 쪽으로 한다.
   잇달아 두 번 누르면 고른 채로 그 부대를 보여 준다. 고를 갈래가 둘이 넘으면 창을 열어 먼저 묻는다 */
const TWICE = .4, LONG = 360;
function press(v, add) {
  if (S.over >= 0 || paused) return;
  const q = inSlot(v), { kind } = v, ask = q ? 'turn ' + q.id : 'new ' + kind;
  if (!q) {
    if (S.teams[ME].drill[kind] >= 0) return;
    const lines = Sim.choices(S, ME, kind);
    if (lines.length > 1) open(shelf === ask ? '' : ask); else order({ k: 'draft', kind, line: lines[0] });
    return;
  }
  if (q.fork && shelf !== ask) return open(ask);
  const twice = !add && tapped.id === q.id && clock - tapped.at < TWICE, alone = picked.size === 1 && picked.has(q.id);
  tapped = { id: q.id, at: add || twice ? -9 : clock }; open('');
  if (add) { if (!picked.delete(q.id)) picked.add(q.id); return; }
  if (picked.size && !picked.has(q.id)) teach('both', '함께 고르려면 ' + (MOUSE.matches ? 'Shift를 누르고' : '길게') + ' 눌러라');
  picked.clear(); if (twice || !alone) picked.add(q.id);
  if (twice) jump(q.x, q.y - .5);
}
SLOTS.forEach((v, i) => {
  const make = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; return e; };
  const box = v.box = make('div', 'slot'), go = v.go = make('button'), el = v.el = make('button'), key = make('kbd');
  box.hidden = true; key.textContent = i + 1; v.key = make('kbd'); v.key.textContent = 'R'; go.append(v.key);
  el.append(make('canvas'), key, make('b'), make('span', 'cost'), make('i')); box.append(go, el); $('deck').append(box);
  go.addEventListener('click', () => { const q = inSlot(v); if (q) withdraw([q.id]); });
  /* 길게 누른 뒤에 손을 떼면 누른 것이 또 오기도 한다. 그 한 번은 흘려보낸다 */
  let wait = 0, long = false;
  el.addEventListener('pointerdown', e => { long = false; clearTimeout(wait); if (!e.button) wait = setTimeout(() => { if (S && inSlot(v)) { long = true; press(v, true); hudAt = 0; } }, LONG); });
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(k, () => clearTimeout(wait));
  el.addEventListener('click', e => { if (long) long = false; else press(v, e.shiftKey || e.ctrlKey || e.metaKey); });
});
$('deck').addEventListener('contextmenu', e => e.preventDefault());
/* 부대를 모두 고른다. 다 골라 둔 채로 누르면 모두 놓는다 */
const whole = () => troops().every(q => picked.has(q.id));
$('all').addEventListener('click', () => { if (S.over >= 0 || paused) return; const off = whole(); open(''); picked.clear(); if (!off) for (const q of troops()) picked.add(q.id); });
/* 물러나게 할 것이 있는 부대인가. 막 떠난 부대도 바로 되부를 수 있다 */
const out = q => q.st !== 'back' && (!!q.to || q.st === 'steer' || len(q, Sim.campOf(S, q)) > 3.5);
/* 번호를 적은 부대만, 안 적었으면 나가 있는 부대를 모두 물린다 */
function withdraw(ids) {
  if (S.over >= 0 || paused) return;
  const list = troops().filter(q => out(q) && (!ids || ids.includes(q.id))).map(q => q.id);
  for (const id of list) if (driver) spared.add(id);
  if (list.length) order({ k: 'retreat', squads: list }); else say('나가 있는 부대가 없다', 'warn');
}
$('back').addEventListener('click', () => withdraw());
$('shut').addEventListener('click', () => open(''));
/* 띠에 적힌 일이 벌어진 데로 간다 */
$('hint').addEventListener('click', () => { if (there) jump(there.x, there.y); });
const CREW = 6;
$('less').addEventListener('click', () => { order({ k: 'pull', ore: crewAt }); crewEnd = clock + CREW; });
$('more').addEventListener('click', () => { order({ k: 'send', ore: crewAt }); crewEnd = clock + CREW; });

/* 누른 자리에 보이는 적. x와 y는 부대가 갈 곳이고, hit은 그 적의 번호, at과 r은 그 적이 보이는 자리와 크기다. 도적은 지키는 금맥으로, 장갑열차는 선로 앞 설 자리로 친다.
   번호는 기지가 -1이고 건물은 그 아래로 이어진다. 규칙이 쏘는 상대를 적는 법과 같다 */
function enemyAt(x, y) {
  let hit = null, best = 1;
  const test = (p, dy, rx, ry, to, id, r = 1) => { const d = Math.hypot((x - p.x) / rx, (y - p.y - dy) / ry); if (d < best) { best = d; hit = { x: to.x, y: to.y, hit: id, at: p, r }; } }, foe = S.teams[FOE].base;
  for (const m of S.men) {
    const p = at.get(m.id) || m;
    if (m.team === ME || !shows(m, p)) continue;
    if (m.kind === 'loco') test(p, -.7, 1.7, 1.5, Sim.depot(S.loco.side), m.id, 1.6); else test(p, -.5 - tall(m), .9, .9, m.team > 1 ? S.ores[S.squads.find(q => q.id === m.sq).ore] : p, m.id, m.kind === 'rifle' ? .8 : 1.2);
  }
  for (const t of TENTS) if (camped(t)) { const o = S.ores[t.ore], q = S.squads.find(v => v.team > 1 && v.ore === t.ore), m = q && Sim.menOf(S, q)[0]; if (m) { test(o, -.4, 1.2, 1.1, o, m.id, 1.3); test(t, -.6, 1.2, 1, o, m.id, 1.3); } }
  for (const l of S.lamps) if (l.team === FOE && l.on && lit(l.x, l.y)) test(l, -.9, .9, 1.4, l, l.id, .9);
  /* 건물을 콕 집어 누르면 기지보다 먼저 그것을 친다 */
  BUILDS.forEach((b, i) => { const p = shown.site[b]; if (Sim.stands(p)) test(p, -.7, 1.7, 1.5, p, -2 - i, 2); });
  if (Sim.seen(S, ME, foe)) test(foe, -.8, 2.2, 2, foe, -1, 2.8);
  return hit;
}
/* 도적이 지키는 금맥인 줄 우리가 아는가. 가 봐야 안다 */
const camped = t => Sim.seen(S, ME, t) && Sim.guarded(S, t.ore);
function march(x, y) {
  crewAt = -1;
  if (!troops().length) return say(KINDS.some(k => S.teams[ME].drill[k] >= 0) ? '부대가 모이는 중이다' : '부대가 없다', 'warn');
  const p = enemyAt(x, y);
  order(Object.assign({ k: 'march', x: p ? p.x : x, y: p ? p.y : y }, p && { hit: p.hit }, whom()));
  /* 적에 붉은 테를 둘러서, 가라는 말이 아니라 치라는 말로 알아들었다는 것을 보여 준다 */
  if (p) ring(p.at, p.r, '#d8492f');
}
/* 마우스 오른쪽 단추. 자리를 고르던 중이면 그만두고, 아니면 부대를 부른다 */
function beckon(x, y) {
  if (S.over >= 0 || paused) return;
  open(''); if (placing) placing = null; else march(x, y);
}
/* 고른 부대가 모두 그 광산 앞에 서 있는가. 앞장선 부대는 바로 앞에, 나머지는 몇 걸음 뒤에 선다 */
function beside(p) {
  const list = [...picked].map(squadBy).filter(Boolean), d = list.map(q => len(q, p));
  return list.length > 0 && list.every(q => !q.to) && Math.min(...d) < 5 && Math.max(...d) < 8;
}
/* 땅을 누른 뜻은 하나씩 가른다. 창이 열려 있으면 닫고, 건물이면 그 창을 열고, 부대를 골랐으면 그 부대가 가고, 광산이면 인원을 보여 준다.
   광부는 여기서 움직이지 않는다. 부대를 보내려다 광부가 딸려 가는 일이 잦았다. 광부는 인원 창의 단추로만 보낸다 */
function tap(x, y) {
  if (S.over >= 0 || paused) return;
  if (placing) return plant(x, y);
  const shut = shelf, near = (p, dy, rx, ry) => Math.hypot((x - p.x) / rx, (y - p.y - dy) / ry), was = crewAt, t = S.teams[ME];
  let hit = null, best = 1;
  const test = (score, act) => { if (score < best) { best = score; hit = act; } };
  open('');
  if (!shut && enemyAt(x, y)) return march(x, y);
  crewAt = -1;
  for (const b of BUILDS) if (t.site[b].x !== null) test(near(t.site[b], -.8, 1.9, 1.7), () => visit(b));
  test(near(t.base, -1.4, 2.4, 2.2), () => open('build'));
  if (shut || hit) return hit && hit();
  if (!picked.size) for (const m of S.men) if (m.team === ME) test(near(at.get(m.id) || m, -.5 - tall(m), .8, .9), () => { picked.add(m.sq); });
  for (const o of S.ores) {
    if (o.amt <= 0 || (o.k === 'iron' && o.side !== ME)) continue;
    const id = o.k === 'iron' ? 0 : o.id;
    /* 고른 부대가 이미 그 앞에 서 있으면 더 갈 데가 없으므로 광산을 누른 것으로 친다 */
    if (picked.size && !beside(o)) continue;
    test(o.big ? near(o, -.8, 2.9, 2.6) : o.k === 'coal' ? near(o, -.8, 2.2, 2.2) : near(o, -.3, 1, 1), () => {
      if (Sim.guarded(S, id)) return say(SAY.guarded, 'warn');
      if (!Sim.crew(S, ME, id).max) return say(SAY.full, 'warn');
      crewAt = id; crewEnd = clock + CREW;
    });
  }
  if (hit) return hit();
  /* 인원 창 바로 옆을 잘못 눌렀으면 창만 닫는다 */
  if (picked.size && !(was >= 0 && near(TAG[was], 0, 3, 1.6) < 1)) march(x, y);
}

/* ---------- 지을 자리 ---------- */
/* 터가 없는 나라는 건물을 고른 다음 땅을 눌러 놓는다. 지을 수 있는 데만 밝게 두고 나머지는 어둡게 덮는다.
   zone은 지금 지을 수 있는 칸들(cells)과 그 둘레를 이은 금(line)이다. 가 본 땅과 적의 자리가 자꾸 바뀌므로 고르는 동안 드문드문 다시 잰다 */
let zone = null;
const WHERE = { lamp: '등을 세울 곳을 눌러라', chain: '기지나 건물 곁을 눌러라', rail: '철길 곁을 눌러라', free: '지을 곳을 눌러라' };
function choose(act) {
  placing = act; zone = null;
  if (act.k !== 'build') return;
  remark();
  /* 화면에 지을 만한 데가 거의 없으면 기지부터 보여 준다 */
  if (zone.cells.filter(p => onScreen(p, -1.5)).length < 8) goHome();
}
function remark() {
  const cells = Sim.lots(S, ME), id = cells.length + '|' + cells.reduce((n, p) => (n * 31 + p.y * N + p.x) % 1e9, 7);
  if (!zone || zone.id !== id) zone = { id, cells, line: around(cells) };
  zone.at = clock + .3;
}
/* 칸들의 바깥 둘레를 이어 모난 데를 둥글린 금 */
function around(cells) {
  const has = new Set(cells.map(p => p.y * N + p.x)), from = new Map(), line = new Path2D(), W = N + 1, edge = (x, y, u, v) => { const k = y * W + x; from.set(k, (from.get(k) || []).concat(v * W + u)); };
  for (const { x, y } of cells) {
    const c = y * N + x;
    if (!has.has(c - N)) edge(x, y, x + 1, y); if (!has.has(c + 1)) edge(x + 1, y, x + 1, y + 1); if (!has.has(c + N)) edge(x + 1, y + 1, x, y + 1); if (!has.has(c - 1)) edge(x, y + 1, x, y);
  }
  for (const start of from.keys()) while (from.get(start).length) {
    let ring = [], k = start;
    do { ring.push([k % W - .5, Math.floor(k / W) - .5]); k = from.get(k).pop(); } while (k !== start);
    for (let i = 0; i < 4; i++) ring = ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; });
    ring.forEach((p, i) => i ? line.lineTo(...p) : line.moveTo(...p)); line.closePath();
  }
  return line;
}
/* 고른 자리에 놓는다. 못 짓는 데를 눌렀으면 다시 고르게 둔다 */
function plant(x, y) {
  const p = placing.k === 'build' ? Sim.settle(S, ME, { x, y }) : { x, y };
  if (!p) return refuse('nospot');
  order(Object.assign({}, placing, { x: p.x, y: p.y })); placing = null;
}
/* 어둠까지 덮은 다음에 그린다. 마우스로 고를 때는 놓일 자리에 건물이 비쳐 보인다 */
function drawZone() {
  if (!placing || placing.k !== 'build') return;
  if (clock >= zone.at) remark();
  const dim = new Path2D(); dim.rect(-1, -1, N + 1, N + 1); dim.addPath(zone.line);
  g.fillStyle = 'rgba(11,13,17,.42)'; g.fill(dim, 'evenodd'); g.lineJoin = 'round'; g.strokeStyle = PAPER; g.lineWidth = Math.max(.05, 1.6 / C); g.stroke(zone.line);
  const p = hover && !grab && Sim.settle(S, ME, world(hover), zone.cells);
  if (p) { g.globalAlpha = .72; Art.yard(g, p.x, p.y, ME, placing.b, { era: S.teams[ME].era, lvl: 1, up: -1, on: 0, hurt: 0, time: 0 }); g.globalAlpha = 1; }
}

/* ---------- 건설 창. 병과의 갈래를 고를 때도 같은 창을 쓴다 ---------- */
const NAME = { home: '노동자 주택', mill: '제철소', hall: '모병소', shop: '총포 공방' }, LAMP = ['가스등', '탐조등', '레이더', 'CCTV'], CORPS = { rifle: '보병', gun: '포병', horse: '기병' };
const DOES = { mill: '석탄으로 철 두 배', hall: '보병과 기병을 뽑는다', shop: '대포와 시대를 연다' };
/* 지금 시대에 세우는 등의 이름 */
const lampName = () => LAMP[S.teams[ME].era];
const ARMED = ['', '전차와 장갑차, 주택 세 채', '빠른 전차, 곡괭이 3단계', '멀리 쏘는 주력 전차'];
/* 값을 적는 칸. 재화마다 그림과 수가 있고, 드는 것만 보인다 */
function price(el) {
  const list = {};
  for (const k of STOCK) { const s = document.createElement('span'), c = document.createElement('canvas'), n = document.createElement('em'); pic(c, k); s.append(c, n); el.append(s); list[k] = [s, n]; }
  return cost => { for (const k of STOCK) { const n = cost && cost[k]; list[k][0].hidden = !n; if (n) { put(list[k][1], String(n)); css(list[k][0], [S.teams[ME].have[k] < n && 'poor']); } } };
}
/* 줄 끝의 단추에는 값을 적고, 값이 없으면 할 일을 적는다 */
const rows = WORKS.map(() => {
  const el = document.createElement('button'), what = document.createElement('span'), name = document.createElement('b'), title = document.createElement('span'), lvl = document.createElement('em'), note = document.createElement('small'), tag = document.createElement('span'), word = document.createElement('span'), cost = document.createElement('span'), bar = document.createElement('span'), key = document.createElement('kbd');
  el.type = 'button'; cost.className = 'cost'; bar.className = 'bar'; bar.append(document.createElement('i')); tag.append(word, cost);
  name.append(title, lvl); what.append(name, note); el.append(document.createElement('canvas'), what, tag, bar, key); $('list').append(el);
  const row = { el, title, lvl, note, key, tag, word, bar: bar.firstChild, cost: price(cost), o: null };
  el.addEventListener('click', () => {
    const o = row.o, short = o && o.cost && Sim.lacks(S.teams[ME], o.cost); if (!o || o.at >= 0 || o.wait) return;
    if (!o.where) order(o.act); else if (short) return refuse(LACK[short]);
    if (!short) open('');
    if (o.where) choose(o.act);
  });
  return row;
});
/* 광부를 보낸 재화라야 그것이 드는 줄이 나타난다. 처음부터 다 늘어놓으면 무엇부터 할지 모른다 */
const has = k => k === 'iron' || S.teams[ME].got[k] > 0 || S.ores.some(o => o.k === k && S.teams[ME].manned[o.id]);
const lamps = () => S.lamps.filter(l => l.team === ME).length;
/* 그 건물에서 다음에 살 것. 짓고 나면 제철소는 곡괭이, 총포 공방은 다음 시대로 바뀌고, 더 살 것이 없으면 줄이 사라진다.
   wait는 그것이 풀리는 시대다. where면 산 다음에 자리를 고른다 */
function offer(b) {
  if (b === 'lamp') return has('coal') ? { b, ic: 'lamp' + S.teams[ME].era, title: lampName(), lvl: lamps() + ' / ' + R.lamp.max, note: lamps() < R.lamp.max ? '어두운 곳을 지켜본다' : '가장 먼저 세운 것을 치운다', cost: R.lamp.cost, at: -1, where: true, act: { k: 'lamp' } } : null;
  const t = S.teams[ME], s = t.site[b], next = Sim.price(t, b), of = (n, list) => list.length > 1 ? n + ' / ' + list.length : '';
  if (next) return Object.keys(next).every(has) ? { b, ic: b + t.era, title: NAME[b], lvl: of(s.lvl, R.build[b].cost), where: s.x === null, note: DOES[b] || '광부 최대 ' + (Sim.cap(t) + R.room) + '명', cost: next, at: s.up, idle: s.up >= 0 && !s.by, wait: s.up < 0 && Sim.early(t, b), act: { k: 'build', b } } : null;
  if (b === 'mill' && R.up[t.lvl] && has('gold')) return { b, ic: 'pick', title: '곡괭이 강화', lvl: of(t.lvl, R.up), note: '캐는 양 +50%', cost: R.up[t.lvl], at: -1, wait: Sim.early(t, 'up'), act: { k: 'upgrade' } };
  if (b === 'shop' && R.era.cost[t.era]) return { b, ic: 'shop' + (t.era + 1), title: ERA[t.era + 1], lvl: '', note: ARMED[t.era + 1], cost: R.era.cost[t.era], at: t.study, act: { k: 'advance' } };
  return null;
}
/* 우리 나라의 그 갈래가 지금 시대에 지닌 능력 */
const armOf = (kind, line) => { const t = S.teams[ME]; return ARMY[t.nation][kind][line][t.era]; };
/* 갈래 하나. 이미 있는 부대(q)가 갈아타는 데는 값이 들지 않는다 */
function branch(kind, line, q) {
  const { era, nation } = S.teams[ME], [name, good] = about(nation, kind, line, era);
  return { ic: kind + line + era, title: name, lvl: '', note: good, word: q ? '고르기' : '', cost: q ? null : armOf(kind, line).cost, at: -1, act: q ? { k: 'branch', kind, line, squad: q.id } : { k: 'draft', kind, line } };
}
/* 창의 제목과 줄들 */
function wares() {
  const [what, id] = shelf.split(' '), q = what === 'turn' && squadBy(+id), kind = q ? q.kind : id;
  if (what === 'build') return ['건설', WORKS.map(offer).filter(Boolean)];
  if (what === 'turn' ? !q || !q.fork : S.teams[ME].drill[kind] >= 0 || !vacant(kind)) return ['', []];
  return [CORPS[kind] + (q ? '의 다음 갈래' : ' 부대'), (q ? Sim.choices(S, ME, kind, q) : Sim.choices(S, ME, kind)).map(line => branch(kind, line, q))];
}
/* what은 열 창이고 비어 있으면 닫는다. b는 눈에 띄게 할 줄 */
function open(what, b) { shelf = what; aimRow = what && b || ''; if (what) { crewAt = -1; placing = null; } }
/* 자리를 고르는 동안에는 그만두는 단추다 */
$('build').addEventListener('click', () => { if (S.over >= 0 || paused) return; if (placing) placing = null; else open(shelf === 'build' ? '' : 'build'); });
/* 터나 건물을 누르면 그것이 하는 일로 데려간다 */
function visit(b) {
  const kinds = KINDS.filter(k => Sim.FROM[k] === b), room = kinds.filter(k => vacant(k) && S.teams[ME].drill[k] < 0 && (k !== 'horse' || has('gold')));
  if (offer(b)) return open('build', b);
  if (!S.teams[ME].site[b].lvl) return say(b === 'mill' ? '석탄을 먼저 캐라' : '금을 먼저 캐라', 'warn');
  if (!kinds.length) return open('build');
  /* 부대를 뽑는 데는 부대 칸 한 곳뿐이다. 건물을 누르면 그 칸을 짚어 준다 */
  if (room.length) { nudge = { kinds: room, until: clock + 4 }; say('빈 부대 칸을 눌러 뽑아라'); } else for (const q of troops()) if (kinds.includes(q.kind)) picked.add(q.id);
}

/* ---------- 멈춤과 끝 ---------- */
function stop() {
  if (!S || S.over >= 0 || paused) return;
  paused = true; keys.clear(); loose(); open(''); placing = null; Sound.hush(true);
  cover('멈춤', '적 기지를 부수면 이긴다', '계속하기', '나가기');
}
$('pause').addEventListener('click', stop);
/* 로비의 설정. 멈춤 창에 있는 것과 같은 것을 담는다 */
$('gear').addEventListener('click', () => cover('설정', '', '닫기'));
/* 다른 앱에 다녀오면 멈춰 있고, 그사이 창이 닫혔어도 하던 판을 이어 간다 */
const SAVE = 'mini-rts';
function keep() {
  try { if (S && S.over < 0 && S.tick) localStorage.setItem(SAVE, JSON.stringify(S)); else localStorage.removeItem(SAVE); } catch (_) { /* 저장을 막아 둔 창 */ }
}
function kept() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch (_) { return null; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); keep(); } });
addEventListener('pagehide', keep);
$('go').addEventListener('click', () => { if (!S) { $('cover').hidden = true; $('gear').focus({ preventScroll: true }); } else if (S.over >= 0) leave(); else { paused = false; $('cover').hidden = true; Sound.hush(false); } });
/* 끝난 판에서는 바로 한 판 더, 멈춘 판에서는 버리고 나간다 */
$('again').addEventListener('click', () => { if (S.over >= 0) begin(); else leave(); });
function leave() { const done = S.over >= 0; S = null; follow = 0; fly = null; picked.clear(); $('cover').hidden = true; keep(); Sound.hush(false); Lobby.show(done); }
/* 앱으로 묶었을 때만 있는 것들. 컴퓨터의 전체 화면에는 닫는 단추가 없어서 끝내기를 여기에 둔다 */
const desk = window.desktop, phone = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
$('quit').addEventListener('click', () => { keep(); desk.quit(); });
/* 안드로이드의 뒤로 가기는 화면 가장자리에서 지도를 끌다가 눌리기 쉽다. 먼저 멈추기만 하고, 멈춘 채로 다시 하면 나간다 */
if (phone) phone.addListener('backButton', () => { if (!S || paused || S.over >= 0) { keep(); phone.minimizeApp(); } else stop(); });
function cover(title, msg, go, again) {
  $('cover').className = !S ? 'only' : S.over >= 0 ? 'end' : ''; hands();
  $('ttl').textContent = title; $('msg').textContent = msg; $('go').textContent = go;
  $('again').textContent = again || ''; $('again').hidden = !again; $('quit').hidden = !desk; $('cover').hidden = false; $('go').focus({ preventScroll: true });
}
function finish() {
  const s = Math.round(S.tick / R.tps), time = Math.floor(s / 60) + '분 ' + s % 60 + '초', t = S.teams[ME];
  /* 진 판에서 안 해 본 것 가운데 하나만 짚어 준다 */
  const tip = !t.site.home.lvl ? '주택을 지으면 광부가 는다' : !t.site.mill.lvl ? '석탄과 제철소가 있으면 철이 두 배다' : !t.site.hall.lvl ? '모병소에서 소총 부대를 뽑아라' : !t.got.gold ? '금맥은 소총 부대로 뺏는다' : !t.era ? '금으로 시대를 올리면 무기가 바뀐다' : '대포가 기지를 가장 빨리 부순다';
  /* 다시 열린 판에서 두 번 받지 않게 적어 둔다 */
  if (!S.paid) S.paid = Lobby.earn(S.over === ME);
  const purse = '\n국고 +£' + S.paid;
  if (S.over === ME) cover('승리', '적 기지를 부쉈다\n' + time + purse, '돌아가기', '한 판 더');
  else cover('패배', '기지가 무너졌다\n' + tip + purse, '돌아가기', '한 판 더');
}

/* ---------- 규칙에서 온 일들을 연출로 ---------- */
const SAY = { drilling: '모이는 중이다', hasSquad: '부대는 병과마다 둘까지다', poor: '철 부족', noCoal: '석탄 부족', noGold: '금 부족', queueFull: '한 번에 ' + R.queueMax + '명까지 뽑는다', full: '자리가 다 찼다', nobody: '보낼 광부가 없다', empty: '다 캤다', guarded: '도적이 금맥을 지킨다', nospot: '여기에는 못 짓는다', noHall: '모병소가 있어야 뽑는다', noShop: '총포 공방이 있어야 뽑는다' };
/* 받침에 맞는 토씨를 붙인다 */
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 44032; return w + (c > 0 && c % 28 ? a : b); };
const nameOf = (kind, line, team = ME) => about(S.teams[team].nation, kind, line || 0, eraOf(team))[0];
/* p는 그 일이 벌어진 데다. 화면 밖이면 띠를 눌러 가 볼 수 있어서 조금 더 오래 띄운다 */
function say(text, cls, p) { toast = { text, cls: cls || '', at: p, until: clock + (p ? 4 : 2.2) }; hudAt = 0; }
/* 하지 못한 까닭을 알린다 */
const LACK = { iron: 'poor', coal: 'noCoal', gold: 'noGold' }, refuse = why => { say(SAY[why], 'warn'); Sound.cut('no'); };
/* 같은 경고는 gap초에 한 번만 글로 알리고, 작은 지도에는 그때마다 표시한다 */
function seldom(text, gap, cls, cut, p) { if (clock - (told[text] === undefined ? -999 : told[text]) > gap) { told[text] = clock; say(text, cls, p); if (cut) Sound.cut(cut); } }
/* 한 번만 일러 주면 되는 손놀림. 다음 판에도 다시 말하지 않는다 */
function teach(key, text) {
  if (!tips || told[key]) return;
  told[key] = 1; try { if (localStorage.getItem('mini-rts-' + key)) return; localStorage.setItem('mini-rts-' + key, 1); } catch (_) { /* 저장을 막아 둔 창 */ }
  say(text);
}
function warn(text, p, gap, cut) { blink(p); seldom(text, gap, 'warn', cut, { x: p.x, y: p.y }); }
function blink(p) { const a = alerts.find(v => len(v, p) < 6); if (a) a.until = clock + 3; else alerts.push({ x: p.x, y: p.y, until: clock + 3 }); }
const ring = (p, r, c) => fx.push({ k: 'ring', x: p.x, y: p.y, r, c, t: 0, life: .5 });
/* 총알과 포탄이 날아든 곳. 기지나 건물이면 무엇이 맞는지 알린다 */
function struck(e) {
  if (e.unit >= 0) { if (!onScreen({ x: e.tx, y: e.ty }, 0)) blink({ x: e.tx, y: e.ty }); return; }
  const t = S.teams[ME], b = Sim.walled(e.unit), p = b ? t.site[b] : t.base;
  if (p.x !== null) warn((b ? josa(NAME[b], '이', '가') : '기지가') + ' 공격받는다', p, 12, 'alarm');
}
const HANDLE = {
  drop(e) {
    const b = e.at && S.teams[e.team].site.mill.lvl ? S.teams[e.team].site.mill : S.teams[e.team].base;
    if (lit(e.x, e.y) && lit(b.x, b.y - 2)) fx.push({ k: 'throw', team: e.team, kind: e.kind, n: e.n, x: e.x, y: e.y, bx: b.x - .2, by: b.y - .5, t: 0, life: .34 });
  },
  born(e) { if (lit(e.x, e.y)) puff(e.x, e.y, 6); if (e.team === ME) Sound.cut('ding'); },
  shot(e) {
    if (e.team === ME || e.foe === ME) Sound.fight();
    if (e.foe === ME) struck(e);
    if (!lit(e.x, e.y) && !lit(e.tx, e.ty)) return;
    const v = view.get(e.man), era = eraOf(e.team), o = { team: e.team, kind: e.arm, line: e.line, era }, q = Art.traits(o), hit = S.men.find(m => m.id === e.unit), ty = e.ty - (e.unit < 0 ? .9 : .45) - (hit ? tall(hit) : 0), land = e.arm === 'rifle' && e.line === Sim.OWN ? S.teams[e.team].nation : '';
    Sound.shot(e.arm + (e.line || 0) + era + land, ...heard(e));
    if (v) v.kick = 1;
    if (q.tip) {
      /* 탈것은 포구에서 쏜다. 비행기는 떠 있는 자리에서 쏘되, 앞을 볼 때만 불꽃이 보인다 */
      const x0 = v && v.px !== undefined ? v.px : e.x, y0 = v && v.py !== undefined ? v.py : e.y, a = Art.bearing(e.tx - x0, e.ty - y0), m = Art.muzzle(o, a), x = x0 + m.x, y = y0 + m.y, face = Math.cos(a) < 0 ? -1 : 1, A = (e.team > 1 ? ARMY.uk : ARMY[S.teams[e.team].nation])[e.arm][e.line][era];
      if (v && !q.fly) v.aim = a;
      /* 폭격기는 쏘지 않고 배 밑에서 떨어뜨린다 */
      if (q.bomb) { fx.push({ k: 'shell', bomb: 1, x, y, tx: e.tx, ty: e.ty - (e.unit < 0 ? .9 : .1), h: 0, t: 0, life: A.shell }); return; }
      if (A.shell) {
        /* 포탄은 규칙이 정한 시간에 맞춰 떨어진다. 오래 나는 포탄일수록 높이 솟는다 */
        const old = era < 2;
        fx.push({ k: 'flash', x, y, face, z: 2.3, t: 0, life: .1 }, { k: 'smoke', x, y, z: [2.4, 1.7, 1.3, 1.3][era], seed: e.man * 7 + S.tick % 50, face, t: 0, life: [1.9, 1.3, .9, .9][era] });
        fx.push({ k: 'shell', x, y, tx: e.tx, ty: e.ty - (e.unit < 0 ? .9 : .3), h: A.shell > .4 ? Math.hypot(e.tx - x, e.ty - y) * .22 : old ? .3 : .05, t: 0, life: A.shell });
        return;
      }
      if (!q.fly || (v && Math.cos(a - v.dir) > .3)) fx.push({ k: 'flash', x, y, face, z: .9, t: 0, life: .05 });
      fx.push({ k: 'bullet', x, y, tx: e.tx, ty, hit: e.unit < 0, t: 0, life: clamp(Math.hypot(e.tx - x, ty - y) * .018, .04, .12) });
      return;
    }
    /* 로켓은 눈으로 따라갈 만큼 느리고, 통의 뒤로 연기를 뿜고, 닿은 자리에서 터진다 */
    if (land === 'de') {
      const u = e.x + e.face * .5, w = e.y - .4, life = clamp(Math.hypot(e.tx - u, ty - w) * .03, .1, .28), seed = e.man * 7 + S.tick % 50;
      fx.push({ k: 'flash', x: u, y: w, face: e.face, z: 1.2, t: 0, life: .07 }, { k: 'smoke', x: e.x - e.face * .4, y: w, z: .8, seed, face: -e.face, t: 0, life: .8 }, { k: 'shell', x: u, y: w, tx: e.tx, ty, h: .05, t: 0, life }, { k: 'burst', x: e.tx, y: ty + .3, z: .55, seed, cut: 'boom', t: -life, life: .8 });
      return;
    }
    const x = e.x + e.face * [.8, .8, .68, .76][era], y = e.y - .44;
    /* 흑색 화약 연기는 가스등 시대에만 자욱하다. 연달아 쏘는 총은 연기가 옅다 */
    fx.push({ k: 'flash', x, y, face: e.face, z: era ? .8 : 1, t: 0, life: era ? .05 : .08 });
    if (!era || S.tick % 4 === e.man % 4) fx.push({ k: 'smoke', x: x - e.face * .08, y, z: [1, .5, .36, .36][era], seed: e.man * 7 + S.tick % 50, face: e.face, t: 0, life: [1.5, .6, .4, .4][era] });
    fx.push({ k: 'bullet', x, y, tx: e.tx, ty, hit: e.unit < 0, t: 0, life: clamp(Math.hypot(e.tx - x, ty - y) * .018, .04, .12) });
  },
  /* 기병이 칼로 벤다 */
  slash(e) {
    if (e.team === ME || e.foe === ME) Sound.fight();
    if (e.foe === ME) struck(e);
    const v = view.get(e.man);
    if (v) v.cut = 1;
    if (lit(e.tx, e.ty)) { puff(e.tx, e.ty - .2, 3); hear('sabre', e); }
  },
  burst(e) {
    if (!lit(e.x, e.y)) return;
    fx.push({ k: 'burst', x: e.x + (e.wall ? (Math.random() - .5) * .8 : 0), y: e.y - (e.wall ? .7 : 0), seed: S.tick % 97, t: 0, life: 1.1 });
    hear('boom', e); if (e.wall) hear('crumble', e, .5);
  },
  fall(e) {
    const v = view.get(e.unit), era = eraOf(e.team), o = { team: e.team, kind: e.arm || '', line: e.line || 0, era }, q = Art.traits(o), body = Object.assign(o, { x: e.x, y: e.y, man: e.man, aid: e.aid, wick: e.wick, face: e.face, t: 0 });
    view.delete(e.unit);
    if (!lit(e.x, e.y)) return;
    if (!q.tip) { bodies.push(body); return; }
    /* 비행기는 연기를 끌며 떨어진 다음에 터진다 */
    bodies.push(Object.assign(body, { wreck: true, dir: v && v.dir !== undefined ? v.dir : 0, car: v && v.car, x: q.fly && v ? v.px : e.x, y: q.fly && v ? v.py : e.y, high: tall(o) }));
    if (!q.fly) { fx.push({ k: 'burst', x: e.x, y: e.y - .3, seed: e.unit, t: 0, life: 1.1 }); hear('boom', e, .8); }
    if (q.crew) for (const d of [-1, 1]) bodies.push({ x: e.x + d * .7, y: e.y + .35 + d * .12, team: e.team, man: 1, era, line: 0, face: d, t: 0 });
  },
  built(e) {
    const p = S.teams[e.team].site[e.b];
    if (p.x !== null && lit(p.x, p.y)) for (let i = 0; i < 4; i++) puff(p.x + (i - 1.5) * .7, p.y + .5 - Math.abs(i - 1.5) * .25, 5);
  },
  /* 건물이 무너진다. 벽이 차례로 터지고, 부서진 더미가 잠깐 남는다 */
  razed(e) {
    if (e.team === ME) { warn(josa(NAME[e.b], '이', '가') + ' 무너졌다', e, 0, 'toll'); if (placing && placing.b === e.b) placing = null; }
    else if (e.by === ME) say('적 ' + josa(NAME[e.b], '을', '를') + ' 부쉈다');
    if (!lit(e.x, e.y)) return;
    ruins.push({ x: e.x, y: e.y, t: 0 }); hear('boom', e); hear('crumble', e);
    [[-.8, -.5], [.7, -.9], [0, .1], [-.2, -1.3]].forEach(([a, b], i) => fx.push({ k: 'burst', x: e.x + a, y: e.y + b, seed: S.tick + i * 7, t: -i * .13, life: 1.1 }, { k: 'smoke', x: e.x + a, y: e.y + b * .5, seed: i * 11, face: i % 2 ? 1 : -1, z: 1.7, t: -i * .16, life: 2 }));
    for (let i = 0; i < 10; i++) chip(e.x + (Math.random() - .5) * 2, e.y - Math.random() * .8, 'dirt');
  },
  era(e) {
    for (const m of S.men) if (m.team === e.team && lit(m.x, m.y)) puff(m.x, m.y - .3, m.kind === 'rifle' ? 6 : 10);
    if (e.team === FOE) { Sound.cut('toll'); return say('적이 ' + ERA[e.era] + '에 들어섰다', 'warn'); }
    Sound.call('era'); Sound.tune('era' + e.era);
    put($('era').firstElementChild, ERA[e.era]); put($('era').lastElementChild, ARMED[e.era]); $('era').className = 'show'; eraEnd = clock + 2.4;
  },
  gone(e) { const o = S.ores[e.ore]; if (lit(o.x, o.y)) { for (let i = 0; i < 12; i++) chip(o.x, o.y - .2, o.k); hear('crumble', o, .4); } },
  wiped(e) {
    if (e.kind === 'loco') return;
    if (e.team === ME) { picked.delete(e.squad); say(CORPS[e.kind] + ' 부대 전멸', 'warn', { x: e.x, y: e.y }); Sound.cut('toll'); }
    else if (lit(e.x, e.y)) { if (e.team === FOE) say('적 ' + CORPS[e.kind] + ' 부대 전멸'); else if (troops().some(q => Sim.reach(q.x - e.x, q.y - e.y) < 10)) say('금맥 확보'); }
  },
  /* 등이 부서진다. 우리 등이면 그쪽에서 적이 오고 있다는 뜻이다 */
  broke(e) {
    const { era } = S.teams[e.team], name = LAMP[era];
    if (e.team === ME) warn(josa(name, '이', '가') + ' 부서졌다', e, 0, 'pipe'); else if (e.by === ME) say('적 ' + josa(name, '을', '를') + ' 부쉈다');
    if (!lit(e.x, e.y)) return;
    ruins.push({ x: e.x, y: e.y, t: 0, team: e.team, era }); hear('smash', e); puff(e.x, e.y - .6, 7);
  },
  /* 장갑열차는 멀리서도 기적이 들린다 */
  loco(e) { blink(e); hear('whistle', e, 1, .5); railAt = clock; say((e.side ? '오른쪽' : '왼쪽') + ' 역에 장갑열차' + (S.teams[ME].boon ? '가 왔다' : ', 부수면 빨리 쏜다'), '', { x: e.x, y: e.y }); },
  boon(e) {
    if (e.team === ME) { for (const m of S.men) if (m.team === ME && lit(m.x, m.y)) puff(m.x, m.y - .3, 7); say('부대가 다 나았다, 한동안 두 배로 빨리 쏜다'); Sound.call('boon'); }
    else { say('적이 장갑열차를 부쉈다', 'warn'); Sound.cut('toll'); }
  },
  over(e) {
    picked.clear(); open(''); placing = null; crewAt = -1; follow = 0; endAt = clock + 2.4;
    Sound.tune(null); Sound.call(e.team === ME ? 'win' : 'lose'); Sound.cut('crumble');
    { const b = S.teams[1 - e.team].base; jump(b.x, b.y - 1); for (let i = 0; i < 9; i++) fx.push({ k: 'smoke', x: b.x + (i % 3 - 1) * .9, y: b.y - .5 - (i % 4) * .4, seed: i * 11, face: i % 2 ? 1 : -1, t: -i * .13, life: 2 }); }
  }
};
/* 우리 편 일일 때만 알리는 것들 */
const MINE = {
  /* 명령을 알아들었다는 표시. 광부는 똑 소리로, 부대는 북소리로 답한다 */
  queued() { Sound.cut('tick'); },
  sent(e) { fx.push({ k: 'path', unit: e.unit, t: 0, life: .9 }); Sound.cut('tick'); },
  pulled() { Sound.cut('tick', .7); },
  lamp(e) { ring(e, .8); told.lamp = clock; Sound.cut('tick'); },
  /* 불이 켜지는 자리를 보고 있지 않아도 어디가 밝아졌는지 작은 지도에서 알 수 있다 */
  lit(e) { hear('chime', e, 1, .5); },
  shy(e) { warn('적이 있어 등을 못 세웠다', e, 4, 'pipe'); },

  marched(e) { chase(e.squad); if (e.hit === undefined) ring(e, 1.1); Sound.cut('drum'); },
  retreated() { Sound.cut('back'); },
  drafted() { Sound.cut('drum'); },
  flee(e) { if (e.from > 1 && e.ore >= 0) { say(SAY.guarded); Sound.cut('pipe'); } else warn('광부가 적을 피한다', e, 10, 'pipe'); },
  /* 피했던 광부가 제 일터로 돌아간다. 다시 보낼 필요가 없다는 것을 알려 준다 */
  resumed(e) { const o = S.ores[e.ore]; if (o.k !== 'iron') seldom('광부가 ' + (o.k === 'coal' ? '탄광' : o.big ? '금광' : '금맥') + '으로 돌아간다', 25); },
  cap() { say('광부는 ' + Sim.cap(S.teams[ME]) + '명까지다' + (S.teams[ME].site.home.lvl < R.build.home.cost.length ? ', 주택을 지어라' : ''), 'warn'); Sound.cut('no'); },
  /* 지으러 가는 모습을 보여 준다 */
  building(e) { ring(e, 1.7); if (!onScreen(e, 0)) jump(e.x, e.y - 1); Sound.cut('knock'); },
  /* 제철소는 석탄이 있으면 곧바로 돌면서 따로 알린다 */
  built(e) { hear('build', S.teams[ME].site[e.b], 1, .5); if (e.b !== 'mill' || !S.teams[ME].have.coal) say(josa(NAME[e.b], '을', '를') + ' 지었다'); },
  mustered(e) { puff(e.x, e.y, 9); say(josa(nameOf(e.kind, e.line), '이', '가') + ' 모였다'); Sound.call('muster'); },
  /* 갈래를 옮긴 부대는 그 자리에서 무기를 바꿔 든다 */
  branched(e) { for (const m of S.men) if (m.sq === e.squad) puff(m.x, m.y - .3, 7); Sound.cut('clank'); },
  /* 가만히 서 있으면 저절로 되는 일이라, 병과마다 처음 한 번만 무엇이 좋아졌는지 알린다 */
  dug(e) { seldom({ rifle: '참호를 팠다, 덜 다친다', gun: '포좌를 쌓았다, 멀리 쏜다', horse: '망을 본다, 멀리 보인다' }[e.kind], 1e9); if (e.kind !== 'horse') hear('knock', e, .7); },
  /* 넘어갈 시대의 음악을 그사이 받아 둔다 */
  advancing() { Sound.cut('clank'); Sound.ready('era' + (S.teams[ME].era + 1)); },
  refill(e) { const p = Sim.campOf(S, squadBy(e.squad)); Object.keys(e.cost).forEach((k, i) => fx.push({ k: 'plus', x: p.x, y: p.y - 1.2 - i * .5, n: -e.cost[k], kind: k, t: 0, life: .95 })); },
  run() { if (ranAt < 0 || clock - ranAt > 12) hear('steam', S.teams[ME].site.mill, 1, ranAt < 0 ? .6 : 0); if (ranAt < 0) say('제철소 가동, 철 두 배'); ranAt = clock; },
  /* 석탄이 바닥에서 오르내릴 때마다 말하면 시끄럽다 */
  stop() { if (clock - ranAt > 12) seldom('석탄이 떨어졌다', 90, 'warn'); ranAt = Math.max(ranAt, 0); },
  upgraded(e) { say('캐는 양 +' + e.lvl * 50 + '%'); Sound.cut('clank'); }
};
function handle(e) {
  if (HANDLE[e.k]) HANDLE[e.k](e);
  if (e.team !== ME) return;
  if (MINE[e.k]) MINE[e.k](e); else if (SAY[e.k]) refuse(e.k);
}
/* 그 편의 시대. 도적은 언제나 가스등 시대에 산다 */
const eraOf = team => team > 1 ? 0 : S.teams[team].era;
function puff(x, y, n) { for (let i = 0; i < n; i++) { const a = i / n * 7; fx.push({ k: 'dust', x, y, vx: Math.cos(a) * .9, vy: Math.sin(a) * .5, t: 0, life: .45 }); } }
function chip(x, y, kind) { fx.push({ k: 'chip', x, y, z: 0, vx: (Math.random() - .5) * 2.2, vy: (Math.random() - .3) * .7, vz: 1.6 + Math.random() * 1.4, r: Math.random() * 6, kind, t: 0, life: .5 }); }

/* ---------- 그리기 ---------- */
const oval = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); };
const shape = (pts, fill, w) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.lineJoin = 'round'; if (w) { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); } g.fillStyle = fill; g.fill(); };
function label(x, y, str, px, color) {
  g.save(); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.font = '700 ' + px + 'px Hahmlet,"Nanum Myeongjo",serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = px * .24; g.strokeText(str, X0 + x * C, Y0 + y * C);
  g.fillStyle = color; g.fillText(str, X0 + x * C, Y0 + y * C);
  g.restore();
}
/* 아직 가 보지 않은 곳의 이름. 역과 광산이 어디 있는지 어두운 데서도 알게 하고, 가서 보고 나면 지운다. 글자는 떠 두고 쓴다 */
const signs = new Map(), PLACES = World.TRACKS.map((t, side) => ({ side, x: t[1][0] - 3.4 * (side ? -1 : 1), y: t[1][1] - (side ? 2.1 : 3.7), k: 1 }));
function sign(str, x, y, k) {
  const px = Math.round(clamp(W / 25, 14, 20) * DPR), key = str + px;
  let c = signs.get(key);
  if (!c) {
    const font = '700 ' + px + 'px Hahmlet,"Nanum Myeongjo",serif', p = c = sheet(px * (str.length + 1), px * 2), h = p.getContext('2d');
    h.font = font; h.textAlign = 'center'; h.textBaseline = 'middle'; h.lineJoin = 'round'; h.strokeStyle = PAPER; h.lineWidth = px * .3; h.strokeText(str, p.width / 2, px); h.fillStyle = INK; h.fillText(str, p.width / 2, px);
    signs.set(key, c);
  }
  const w = c.width / DPR / C, h = c.height / DPR / C; g.globalAlpha = k; g.drawImage(c, x - w / 2, y - h / 2, w, h); g.globalAlpha = 1;
}
function names(dt) {
  const train = rail(), put = (p, str, q) => { if (!onScreen(p, 3)) return; p.k = clamp((p.k === undefined ? 1 : p.k) + (known[World.cell(q.x, q.y)] < .1 ? dt : -dt) * 1.6, 0, 1); if (p.k > 0) sign(str, p.x, p.y, p.k * .92); };
  for (const p of PLACES) put(p, train && S.loco.side === p.side ? '장갑열차' : '역', p);
  for (const o of S.ores) if (o.k !== 'iron' && shown.ore[o.id] > 0) put(TAG[o.id], o.k === 'coal' ? '탄광' : o.big ? '금광' : '금맥', o);
}
/* 다친 기지 위에만 뜨는 가는 줄 */
function lifeBar(x, y, w, q, col) { g.fillStyle = INK; g.fillRect(x - w / 2 - .05, y - .05, w + .1, .23); g.fillStyle = '#463a31'; g.fillRect(x - w / 2, y, w, .13); g.fillStyle = col; g.fillRect(x - w / 2, y, w * q, .13); }
function seenAs(id, x, y) { let v = view.get(id); if (!v) view.set(id, v = { ph: id * 3, x, y, ox: 0, oy: 0, hits: 0, st: '', up: 0, kick: 0 }); return v; }
/* 곡괭이질. 천천히 들고(0) 빠르게 내려친다(11) */
const swing = k => k < .5 ? 11 * (1 - ease(k / .5)) : k < .66 ? 0 : k < .82 ? 11 * Math.pow((k - .66) / .16, 1.6) : 11;
function drawUnit(u, x, y, dt, a) {
  const v = seenAs(u.id, x, y), dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy), before = prev.get(u.id), going = u.st !== 'mine' && u.st !== 'drop' && before && Math.hypot(u.x - before.x, u.y - before.y) > .01;
  v.x = x; v.y = y; v.ph += Math.min(d, .3) * 7.4;
  /* 점등원은 장대를 들고 걷다가, 등 앞에서 장대를 세워 불을 붙인다 */
  if (u.wick) { v.up = u.st === 'light' ? ease(clamp((1 - u.t / R.lamp.sec) * 1.6, 0, 1)) : Math.max(0, v.up - dt * 2.4); return Art.lighter(g, x, y, { k: going ? Math.floor(v.ph) % 8 : -1, face: u.face, up: v.up }); }
  /* 갈 때와 올 때 서로 비켜 걷는다 */
  const lane = going && d > 0 ? (u.st === 'back' ? -.2 : .2) / d : 0, k = 1 - Math.exp(-dt * 5);
  v.ox = lerp(v.ox, -dy * lane, k); v.oy = lerp(v.oy, dx * lane * .6, k);
  const beat = (S.tick + a) / R.tps / .66 + u.id * .37;
  if (v.st !== u.st) { v.st = u.st; v.hits = u.st === 'raise' ? Math.floor(beat + .18) : 0; }
  const pose = u.load ? u.kind : u.st === 'mine' || u.st === 'raise' ? 'mine' : going ? 'walk' : 'idle';
  let f = v.ph;
  /* 지을 때도 같은 몸짓으로 두드리고, 칠 때마다 먼지가 난다 */
  if (u.st === 'raise') { f = swing(beat % 1); if (Math.floor(beat + .18) > v.hits) { v.hits = Math.floor(beat + .18); puff(x + .66, y - .1, 4); hear('knock', { x, y }, .8); } }
  if (u.st === 'mine' && u.ore >= 0) {
    const o = S.ores[u.ore], sec = R[o.k].sec, n = Math.round(sec / .66), c = clamp((sec - u.t + a / R.tps) / sec, 0, 1) * n;
    f = swing(c % 1);
    if (Math.floor(c + .18) > v.hits) {
      v.hits = Math.floor(c + .18); shake[o.id] = 1; hear('pick', { x, y });
      for (let i = 0; i < 3; i++) chip(x + u.face * .62, y - .12, o.k);
    }
  }
  const grow = u.born ? clamp((S.tick + a - u.born) / R.tps / .2, .2, 1) : 1;
  g.save(); g.translate(x + v.ox, y + v.oy); g.scale(grow, grow);
  Art.unit(g, 0, 0, { team: u.team, pose, k: f, face: u.face, lvl: S.teams[u.team].lvl, was: v });
  g.restore();
}
/* 떠 있는 높이. 비행기만 0이 아니다 */
const tall = m => Art.height({ kind: m.kind, line: m.line, era: eraOf(m.team) });
/* 그 병사가 우리 눈에 보이는가. 숲에 숨은 적은 가까이 가야 보인다 */
const shows = (m, p) => m.team === ME || (lit(p.x, p.y) && !(Sim.veiled(S, m) && !troops().some(q => Sim.reach(q.x - m.x, q.y - m.y) <= R.veil)));
/* a에서 b로 가까운 쪽으로 k만큼 돌린다 */
const veer = (a, b, k) => a + (((b - a) % 6.2832 + 9.4248) % 6.2832 - 3.1416) * k;
function drawMan(m, x, y, dt) {
  const v = seenAs(m.id, x, y), dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy), walk = m.st === 'walk', o = { team: m.team, kind: m.kind, line: m.line, era: eraOf(m.team), face: m.face, was: v }, q = Art.traits(o);
  v.x = x; v.y = y; v.ph += Math.min(d, .3) * 7.4; v.kick = Math.max(0, v.kick - dt * 6); v.cut = Math.max(0, (v.cut || 0) - dt * 3.2);
  /* 숲에 숨은 우리 부대는 반쯤 비친다 */
  if (Sim.veiled(S, m)) g.globalAlpha = .55;
  if (q.tip) { const go = d > .002 ? Art.bearing(dx, dy) : null; if (q.fly) return steer(m, q, o, v, x, y, go, dt); (m.kind === 'loco' ? drawTrain : drawRig)(m, q, o, v, x, y, go, dt); }
  /* 칼은 벤 다음 천천히 거둔다 */
  else if (m.kind === 'horse') Art.rider(g, x, y, Object.assign(o, { k: walk ? Math.floor(v.ph * .8) % 8 : null, cut: v.cut ? Math.min(4, 1 + Math.floor((1 - v.cut) * 4.5)) : 0 }));
  else drawFoot(m, o, v, x, y, dt, walk);
  g.globalAlpha = 1;
}
/* ---------- 참호와 포좌 ---------- */
/* 부대가 판 자리는 화면에서만 들고 있다. 사람이 선 줄마다 하나씩 파고, 다 파면 그대로 두고, 떠난 자리는 서서히 메워진다.
   물 위에서는 땅을 팔 수 없어서 모래주머니만 쌓는다 */
let pits = [], sunk = new Set(), busy = new Set();
const SINK = .34, wet = p => World.RIVERS.some(f => Math.abs(p.y - f(p.x)) < World.HALF + .7);
function dig(dt) {
  sunk.clear(); busy.clear();
  for (const p of pits) p.on = false;
  for (const q of S.squads) {
    if (q.team > 1 || q.kind === 'horse' || q.st !== 'hold' || !q.dug) continue;
    const men = Sim.menOf(S, q).filter(m => !m.aid && m.st !== 'walk'), foot = q.kind === 'rifle', k = q.dug < 1 ? 1 + Math.floor(q.dug * 3) : 4;
    if (foot && q.dug < 1 && q.quiet) for (const m of men) busy.add(m.id);
    (foot ? [men.filter(m => m.i < 3), men.filter(m => m.i > 2)] : men.map(m => [m])).forEach((row, n) => {
      const id = [q.id, q.since, n, foot || (q.row ? q.row[row[0].i].x.toFixed(1) : '')].join(); let p = pits.find(v => v.id === id);
      if (p) p.on = true;
      if (row.length && q.dug > .12 && !(p && p.k === 4)) {
        let a = row[0], b = a; for (const u of row) for (const w of row) if (len(u, w) > len(a, b)) { a = u; b = w; }
        if (!p) pits.push(p = { id, team: q.team, a: 0, on: true });
        const h = [(b.x - a.x) / 2, (b.y - a.y) / 2], c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, f = q.dir, bare = foot && wet(c), L = Math.hypot(f.x, f.y / .56) || 1;
        Object.assign(p, { k, era: eraOf(q.team), wall: !foot || bare, bags: !n, f: [f.x, f.y], h: foot ? h : [-f.y / .56 / L * .8, f.x / L * .56 * .8], x: c.x + (foot && !bare ? 0 : f.x * (foot ? .62 : 1.36)), y: c.y + (foot && !bare ? 0 : f.y * (foot ? .5 : .94)) });
      }
      if (p && !p.wall && p.k === 4) for (const m of row) sunk.add(m.id);
    });
  }
  for (const p of pits) p.a = clamp(p.a + (p.on ? dt * 4 : -dt / 3), 0, 1);
  pits = pits.filter(p => p.on || p.a > 0);
}
/* 다 판 참호에서는 이쪽 땅이 다리를 가린다. 파는 동안에는 삽이 땅속으로 들어가 보이지 않게 땅부터 그린다 */
function drawPit(p, add) {
  const part = (y, f) => add(y, () => { g.globalAlpha = p.a; f(); g.globalAlpha = 1; }), r = Math.abs(p.h[1]) + .06;
  if (p.wall) { if (p.k > 1 && (p.bags || p.h[0] || p.h[1])) part(p.y, () => Art.parapet(g, p.x, p.y, p)); return; }
  part(p.y - r, () => Art.trench(g, p.x, p.y, p, false)); part(p.k < 4 || !p.on ? p.y - r + .01 : p.y + r + SINK, () => Art.trench(g, p.x, p.y, p, true));
}
/* v.up은 총을 든 정도(0 세워 든 총, 1 겨눈 총)이고, 쏘고 나면 내려서 재었다가 다시 든다 */
function drawFoot(m, o, v, x, y, dt, walk) {
  const A = Sim.arm(S, m), fire = walk && A.roam && m.at;
  let pose = 'raise', k = 0, hop = 0;
  if (m.aid) {
    /* 다친 사람 곁에 꿇어앉아 고친다. 낫고 있다는 것을 작은 십자로 알린다 */
    const e = m.st === 'aid' && at.get(m.pal); pose = walk ? 'walk' : e ? 'aid' : 'stand'; k = walk ? Math.floor(v.ph) % 8 : e && !calm ? Math.floor(clock * 3 + m.id) % 4 : 0;
    if (e && clock > (v.cure || 0)) { v.cure = clock + 1.1; fx.push({ k: 'cure', unit: m.pal, x: e.x, y: e.y, t: 0, life: .9 }); }
    return Art.soldier(g, x, y, Object.assign(o, { aid: 1, pose, k }));
  }
  if (m.st === 'load') {
    const q = 1 - m.load / A.load;
    v.up = q < .16 ? 1 - ease(q / .16) : q > .8 ? ease((q - .8) / .2) : 0;
    pose = 'ram'; k = Math.round(v.up * 4);
    if (!k && !calm) hop = -Math.max(0, Math.sin(clock * 8 + m.id)) * .035;
  } else {
    /* 걸으면서도 쏘는 병사는 겨눈 채로 걷는다 */
    v.up = walk && !fire ? Math.max(0, v.up - dt * 5) : lerp(v.up, m.st === 'aim' || fire ? 1 : 0, 1 - Math.exp(-dt * 9));
    if (walk && (v.up < .2 || fire)) { pose = fire ? 'charge' : 'walk'; k = Math.floor(v.ph) % 8; } else k = Math.round(v.up * 4);
  }
  v.sink = lerp(v.sink || 0, sunk.has(m.id) ? SINK : 0, 1 - Math.exp(-dt * 7)); y += v.sink;
  /* 참호 속에서는 발밑의 놋쇠 고리가 흙에 덮이므로 사람 바로 밑에 그린다 */
  if (v.sink > .02 && m.team === ME && picked.has(m.sq)) halo(x, y, .4);
  if (busy.has(m.id) && m.st !== 'load' && !m.at) {
    const s = calm ? 1 : Math.floor(clock * 7 + m.id * 2.7) % 8; if (s === 4 && v.dig !== 4) for (let i = 0; i < 3; i++) chip(x + m.face * .8, y - .3, 'dirt');
    v.dig = s; pose = 'dig'; k = s;
  }
  Art.soldier(g, x - m.face * ease(v.kick) * .09, y + hop, Object.assign(o, { pose, k }));
}
const halo = (x, y, r) => { oval(x, y + .02, r, r * .5); g.strokeStyle = BRASS; g.lineWidth = .07; g.stroke(); };
/* 지금 겨누는 쪽. 볼 적이 없으면 null */
function sightOf(m, x, y) { const foe = m.at < 0 ? S.teams[1 - m.team].base : m.at && at.get(m.at); return foe ? Art.bearing(foe.x - x, foe.y - y) : null; }
/* 끄는 대포는 통째로 돌고, 전차와 장갑차는 몸이 길을 보는 동안 포탑이 따로 적을 본다 */
function drawRig(m, q, o, v, x, y, go, dt) {
  const walk = m.st === 'walk', sq = S.squads.find(s => s.id === m.sq), look = sightOf(m, x, y), ahead = walk && go !== null ? go : Art.bearing(sq.dir.x, sq.dir.y), body = !q.free && !walk && look !== null ? look : ahead;
  if (v.dir === undefined) v.dir = v.aim = body;
  v.dir = veer(v.dir, body, 1 - Math.exp(-dt * (walk ? 7 : 4))); v.aim = q.free ? veer(v.aim, look === null ? v.dir : look, 1 - Math.exp(-dt * 6)) : v.dir;
  Art.rig(g, x, y, Object.assign(o, { dir: v.dir, aim: v.aim, k: q.crew ? v.ph : v.ph * 1.4, kick: Math.round(v.kick * 2), walk }));
}
/* 비행기는 서 있지 못한다. 부대가 멈추면 그 위를 돌고, 적을 보면 그 앞을 오가며 쏜다. 헬기는 제자리에 떠서 적을 본다.
   그림자와 몸을 따로 그려야 해서 어디에 어떻게 떠 있는지만 돌려준다 */
function steer(m, q, o, v, x, y, go, dt) {
  /* 폭격기는 덩치가 커서 넓게 돌아야 서로 겹치지 않는다. 목표 위를 지나갔다가 돌아온다 */
  const look = sightOf(m, x, y), wide = q.bomb ? 1.7 : 1, t = clock * (q.bomb ? 1.05 : 1.5) + m.i * (q.bomb ? 1.571 : 2.1);
  v.orbit = lerp(v.orbit || 0, m.st === 'walk' || calm ? 0 : 1, 1 - Math.exp(-dt * 2));
  let px = x, py = y;
  if (!q.front) py += calm ? 0 : Math.sin(t) * .07;
  else { const a = look || 0, u = Math.cos(t) * 1.7 * wide * v.orbit, w = Math.sin(look === null ? t : t * 2) * (look === null ? 1.7 : .7) * wide * v.orbit; px += Math.cos(a) * u - Math.sin(a) * w; py += (Math.sin(a) * u + Math.cos(a) * w) * .56; }
  const mx = px - (v.px === undefined ? px : v.px), my = py - (v.py === undefined ? py : v.py), to = q.front ? Math.hypot(mx, my) > .002 ? Art.bearing(mx, my) : null : look !== null ? look : go;
  if (v.dir === undefined) v.dir = to === null ? (m.team ? Math.PI / 2 : -Math.PI / 2) : to;
  /* 도는 쪽으로 날개를 기울이고, 바람을 타고 조금씩 오르내린다 */
  const turn = to === null ? 0 : veer(0, to - v.dir, 1); v.tilt = lerp(v.tilt || 0, turn, 1 - Math.exp(-dt * 6));
  if (to !== null) v.dir = veer(v.dir, to, 1 - Math.exp(-dt * 8));
  v.px = px; v.py = py;
  return Object.assign(o, { x: px, y: py, dir: v.dir, aim: v.dir, k: calm ? 0 : clock * 14, kick: 0, lift: calm ? 0 : Math.sin(clock * 1.9 + m.id) * 1.5, bank: q.front && Math.abs(v.tilt) > .1 ? Math.sign(v.tilt) : 0 });
}
/* 장갑열차는 선로를 따라서만 움직이고 포탑만 돈다 */
function drawTrain(m, q, o, v, x, y, go, dt) {
  const [p, e] = TRACKS[S.loco.side], look = sightOf(m, x, y);
  v.dir = Art.bearing(e[0] - p[0], e[1] - p[1]); v.car = m.i; v.aim = veer(v.aim === undefined ? v.dir : v.aim, look === null ? v.dir : look, 1 - Math.exp(-dt * 5));
  Art.rig(g, x, y, Object.assign(o, { dir: v.dir, aim: v.aim, k: 0, kick: Math.round(v.kick * 2), car: m.i, time: calm ? 0 : clock }));
}
const LAYER = { dust: 0, smoke: 1, flash: 1, bullet: 1, shell: 1, burst: 1 };
function drawFx(f, dt, layer) {
  if ((LAYER[f.k] === undefined ? 2 : LAYER[f.k]) !== layer) return;
  f.t += dt;
  if (f.t < 0) return;
  if (f.cut) { hear(f.cut, f, .5); f.cut = ''; }
  const k = clamp(f.t / f.life, 0, 1);
  if (f.k === 'cure') {
    const p = at.get(f.unit) || f, s = .11, y = p.y - 1.62 - k * .34; g.globalAlpha = k > .6 ? (1 - k) / .4 : 1;
    for (const [w, col] of [[.09, INK], [0, '#a9cf8f']]) { g.fillStyle = col; g.fillRect(p.x - s * 1.9 - w / 2, y - s * .65 - w / 2, s * 3.8 + w, s * 1.3 + w); g.fillRect(p.x - s * .65 - w / 2, y - s * 1.9 - w / 2, s * 1.3 + w, s * 3.8 + w); }
  } else if (f.k === 'ring') {
    oval(f.x, f.y, f.r * (.6 + .5 * k), f.r * (.6 + .5 * k) * .6);
    g.globalAlpha = 1 - k; g.strokeStyle = f.c || PAPER; g.lineWidth = f.c ? .11 : .06; g.stroke();
  } else if (f.k === 'dust') {
    g.globalAlpha = .75 * (1 - k); oval(f.x + f.vx * k * .55, f.y - .05 + f.vy * k * .55, .13 * (1 - k * .5), .1 * (1 - k * .5)); g.fillStyle = '#efe6d0'; g.fill();
  } else if (f.k === 'smoke') Art.smoke(g, f.x, f.y, f.seed, f.face, k, f.z);
  else if (f.k === 'flash') Art.flash(g, f.x, f.y, f.face, f.z);
  else if (f.k === 'burst') Art.burst(g, f.x, f.y, f.seed, k, f.z);
  else if (f.k === 'shell') {
    /* 폭탄은 갈수록 빨리 떨어진다 */
    const p = q => [lerp(f.x, f.tx, q), lerp(f.y, f.ty, f.bomb ? q * q : q) - Math.sin(q * Math.PI) * f.h], [x, y] = p(k), [u, w] = p(Math.max(0, k - .12));
    if (f.bomb) { const L = Math.hypot(x - u, y - w) || 1, a = [(x - u) / L * .13, L > .01 ? (y - w) / L * .13 : .13]; g.lineCap = 'round'; for (const [z, col] of [[.24, INK], [.13, '#7b7f6a']]) { g.beginPath(); g.moveTo(x - a[0], y - a[1]); g.lineTo(x + a[0], y + a[1]); g.strokeStyle = col; g.lineWidth = z; g.stroke(); } return; }
    g.beginPath(); g.moveTo(u, w); g.lineTo(x, y); g.lineCap = 'round'; g.strokeStyle = 'rgba(70,58,44,.45)'; g.lineWidth = .09; g.stroke();
    oval(x, y, .1, .1); g.fillStyle = INK; g.fill();
  }
  else if (f.k === 'bullet') {
    const q = Math.min(k, .92), L = Math.hypot(f.tx - f.x, f.ty - f.y) || 1, s = Math.min(.8 / L, q), p = (n, a, b) => lerp(a, b, n);
    g.beginPath(); g.moveTo(p(q - s, f.x, f.tx), p(q - s, f.y, f.ty)); g.lineTo(p(q, f.x, f.tx), p(q, f.y, f.ty)); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,246,214,.95)'; g.lineWidth = .05; g.stroke();
    if (k >= 1 && f.hit) puff(f.tx + (Math.random() - .5) * .5, f.ty + (Math.random() - .5) * .4, 4);
  } else if (f.k === 'chip') {
    f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= 9 * dt; f.z = Math.max(0, f.z + f.vz * dt);
    const s = .065 * (1 - k * .5);
    g.save(); g.translate(f.x, f.y - f.z); g.rotate(f.r + f.t * 9); shape([[-s, s * .7], [0, -s * 1.1], [s, s * .7]], Art.STUFF[f.kind].a, .035); g.restore();
  } else if (f.k === 'throw') {
    const c = Art.STUFF[f.kind], s = f.kind === 'gold' ? .2 : .15;
    g.save(); g.translate(lerp(f.x, f.bx, k), lerp(f.y - .7, f.by, k) - Math.sin(k * Math.PI) * .6); g.rotate(k * 5);
    shape([[-s, s * .6], [-s * .6, -s * .7], [s * .3, -s], [s, -s * .1], [s * .7, s * .8]], c.a, .06); g.restore();
    if (k >= 1 && f.team === ME) fx.push({ k: 'plus', x: f.bx + [-.7, .6, -.1, 1.1, -1.2][plus++ % 5], y: f.by - 1.5, n: f.n, kind: f.kind, t: 0, life: .95 });
  } else if (f.k === 'plus') {
    g.globalAlpha = k > .6 ? (1 - k) / .4 : 1;
    label(f.x, f.y - k * .7, (f.n > 0 ? '+' : '−') + Math.abs(f.n), clamp(C * .4, 12, 26), f.kind === 'gold' ? '#e2bd62' : f.kind === 'coal' ? '#b9bcc6' : PAPER);
  } else if (f.k === 'path') {
    /* 누가 불려 가는지 보여 주는 줄 */
    const u = S.units.find(n => n.id === f.unit), v = u && view.get(u.id);
    if (!v || u.ore < 0) return;
    const s = S.ores[u.ore].slots[u.slot];
    g.globalAlpha = 1 - k * k; g.setLineDash([.18, .16]); g.lineDashOffset = -clock * 1.2; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(v.x + v.ox, v.y + v.oy - .1); g.lineTo(s.x, s.y - .1); g.strokeStyle = PAPER; g.lineWidth = .06; g.stroke(); g.setLineDash([]);
  }
  g.globalAlpha = 1;
}


/* 곧 쓸 그림을 몇 화면에 하나씩 미리 뜬다. 시대가 바뀌는 순간에 건물을 한꺼번에 새로 뜨면 멈칫한다 */
let ready = [], readied = '', memo = {}, aside = null;
const recall = k => memo[k] || (memo[k] = {});
function prepare() {
  const t = S.teams[ME], era = t.study > 0 ? t.era + 1 : t.era, key = [era, sharp, ...Object.values(t.site).map(s => s.lvl)].join();
  if (key !== readied) {
    readied = key; ready = []; aside = aside || sheet(1, 1).getContext('2d');
    for (const on of [0, 1]) { ready.push(() => Art.base(aside, 0, 0, ME, { nation: t.nation, era, time: 0, turn: 0, heat: on, hurt: 0 })); for (const b in t.site) if (t.site[b].lvl) ready.push(() => Art.yard(aside, 0, 0, ME, b, { era, lvl: t.site[b].lvl, up: -1, on, time: 0 })); }
  }
  if (ready.length && clock > 1 && S.tick % 3 === 0 && !fresher) ready.pop()();
}
/* 사람을 가린 나무, 집, 언덕은 비쳐 보이게 한다. 숲가나 금광 뒤에서 싸우면 누가 어디 있는지 안 보였다. 숨어 있는 적은 folk에 넣지 않아서 들키지 않는다.
   건물은 광부(넷째 값)가 늘 뒤로 오가서 병사가 가렸을 때만 비친다 */
const thin = new Map();
let folk = [];
function through(key, x, y, w, h, most, dt, f, built) {
  const hid = folk.some(p => p[1] < y && p[1] > y - h && Math.abs(p[0] - x) < w + p[2] && !(built && p[3])), k = lerp(thin.get(key) || 0, hid ? 1 : 0, 1 - Math.exp(-dt * 9));
  if (k < .02) { thin.delete(key); f(); return; }
  thin.set(key, k); g.globalAlpha = 1 - most * k; f(); g.globalAlpha = 1;
}
function draw(a, dt) {
  Art.tick(clock < .3 ? 99 : fresher ? .6 : 2); prepare();
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H);
  g.translate(X0, Y0); g.scale(C, C);
  dig(dt);
  for (const m of S.men) if (m.team === ME && picked.has(m.sq)) { const v = view.get(m.id), p = at.get(m.id); halo(v && v.px || p.x, v && v.py || p.y, m.kind === 'rifle' ? .46 : m.kind === 'gun' ? 1.15 : .95); }
  for (const f of fx) drawFx(f, dt, 0);
  const list = [], add = (y, f) => list.push([y, f]), found = p => known[World.cell(p.x, p.y)] > .02, time = calm ? 0 : clock, posts = S.lamps.filter(l => onScreen(l, 3) && (l.team === ME || lit(l.x, l.y)));
  const x0 = Math.max(0, Math.floor(cam.x - W / 2 / C) - 1), x1 = Math.min(E, Math.ceil(cam.x + W / 2 / C) + 1), y0 = Math.max(0, Math.floor(cam.y - H / 2 / C) - 1), y1 = Math.min(E, Math.ceil(cam.y + H / 2 / C) + 3);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const k = T[y * N + x];
    if (k !== World.TREE && k !== World.ROCK) continue;
    const [px, py, p, q] = World.rooted(x, y);
    if (k === World.ROCK) { add(py, () => Art.rock(g, px, py, p, q)); continue; }
    /* 나무마다 키와 폭이 다르다(Art.tree). 잎이 몸을 덮을 때만 비친다 */
    const r = .5 + Math.floor(q * 4) * .075;
    add(py, () => through(y * N + x, px, py, r * .9, r * (p < .36 ? 3.2 : 2.35) - .15, .62, dt, () => Art.tree(g, px, py, p, q)));
  }
  World.HOUSES.forEach((h, i) => { if (onScreen(h, 4)) add(h.y + .3, () => through(-1 - i, h.x, h.y, 1.2, 2.4, .45, dt, () => Art.house(g, h.x, h.y, h.k, i * 5 + 1, time + i))); });
  World.BRIDGES.forEach((b, i) => { if (onScreen(b, 4)) for (const k of [0, 1]) add(Art.railY(i, k), () => Art.rail(g, i, k)); });
  /* 적의 건물은 마지막으로 본 시대의 모습이다 */
  if (lit(S.teams[FOE].base.x, S.teams[FOE].base.y)) shown.era = S.teams[FOE].era;
  const seenEra = i => i === ME ? S.teams[ME].era : shown.era, bars = [];
  S.teams.forEach((t, i) => {
    const sees = i === ME || lit(t.base.x, t.base.y), ease1 = (v, on) => v + ((on ? 1 : 0) - v) * (1 - Math.exp(-dt * (on ? 4 : 1.2)));
    /* 사람을 뽑는 동안 기지가 돌아간다 */
    if (sees) heat[i] = ease1(heat[i], t.queue);
    if (i === ME && !calm) gear += dt * 1.5 * heat[i];
    if (onScreen(t.base, 5) && found(t.base)) add(t.base.y + .3, () => through('base' + i, t.base.x, t.base.y, 1.8, 3.1, .45, dt, () => Art.base(g, t.base.x, t.base.y, i, { nation: t.nation, era: seenEra(i), time, turn: i === ME ? gear : 0, heat: heat[i], hurt: 1 - t.hp / R.baseHp, was: recall(i) }), true));
    for (const b of BUILDS) {
      const s = t.site[b], v = siteOf(i, b);
      if (i === FOE) {
        /* 적의 건물은 마지막으로 본 모습 그대로 보인다. 그 자리를 다시 보았는데 없으면 지운다 */
        if (s.x !== null && lit(s.x, s.y)) for (const k of ['x', 'y', 'lvl', 'up', 'hp']) v[k] = s[k];
        else if (v.x !== null && v.x !== s.x && lit(v.x, v.y)) Object.assign(v, { x: null, y: null, lvl: 0, up: -1 });
      }
      if (v.x === null) continue;
      const near = i === ME || lit(v.x, v.y), busy = b === 'hall' ? t.drill.rifle >= 0 || t.drill.horse >= 0 : b === 'mill' ? Sim.burning(t) : b === 'shop' && (t.drill.gun >= 0 || t.study >= 0);
      if (near) glow[i][b] = ease1(glow[i][b] || 0, busy);
      if (!onScreen(v, 4) || !(i === ME || found(v))) continue;
      const hurt = v.lvl ? 1 - v.hp / R.site.hp : 0, { x, y, lvl, up } = v;
      add(y + .3, () => through(b + i, x, y, 1.4, lvl ? 2.3 : 0, .45, dt, () => Art.yard(g, x, y, i, b, { era: seenEra(i), lvl, up, on: near ? glow[i][b] : 0, hurt, time, was: recall(i + b) }), true));
      if (near && hurt > .01) bars.push([x, y - 3.4, 1.8, 1 - hurt, HUE[i]]);
    }
  });
  for (const r of ruins) { r.t += dt; if (onScreen(r, 3)) add(r.y - .4, () => r.era === undefined ? Art.rubble(g, r.x, r.y, Math.round(r.x + r.y * 3), r.t / 9) : Art.felled(g, r.x, r.y, r.era, r.team, r.t / 9)); }
  ruins = ruins.filter(r => r.t < 9);
  const dug = new Set(S.units.filter(u => u.st === 'mine').map(u => u.ore));
  S.ores.forEach((o, i) => {
    shake[i] = Math.max(0, shake[i] - dt * 6);
    /* 안개 속 광물은 마지막으로 본 만큼만 보인다 */
    if (lit(o.x, o.y)) shown.ore[i] = o.amt;
    if (!onScreen(o, 5)) return;
    spin[i] += ((dug.has(i) && !calm ? 1 : 0) - spin[i]) * (1 - Math.exp(-dt * 2)); wheel[i] += dt * 1.8 * spin[i];
    const x = o.x + Math.sin(shake[i] * 14) * shake[i] * .025, left = shown.ore[i] / o.max;
    add(o.y + .2, () => o.big ? through('hill', o.x + .2, o.y, 1.7, 2.9, .5, dt, () => Art.hill(g, o.x, o.y, left)) : o.k === 'coal' ? Art.mine(g, o.x, o.y, left, { turn: wheel[i] }) : Art.ore(g, x, o.y, left, o.k));
  });
  TENTS.forEach((c, i) => {
    if (lit(c.fire.x, c.fire.y)) shown.camp[i] = Sim.guarded(S, c.ore);
    if (!onScreen(c, 3) || !found(c)) return;
    add(c.y, () => Art.tent(g, c.x, c.y)); add(c.fire.y, () => Art.campfire(g, c.fire.x, c.fire.y, time + i, shown.camp[i]));
  });
  for (const p of pits) if (onScreen(p, 3) && (p.team === ME || lit(p.x, p.y))) drawPit(p, add);
  /* 아직 켜러 가는 길이면 세울 자리만 비쳐 보인다 */
  for (const l of posts) add(l.y, () => { g.globalAlpha = l.on ? 1 : .5; Art.lamp(g, l.x, l.y, { on: l.on, era: eraOf(l.team), team: l.team, time: time + l.id }); g.globalAlpha = 1; });
  for (const b of bodies) {
    b.t += dt;
    /* 떨어지는 비행기는 땅에 닿을 때 터진다 */
    const z = b.high ? Math.max(0, b.high * (1 - b.t * b.t / .3)) : 0;
    if (b.high && !z) { b.high = 0; fx.push({ k: 'burst', x: b.x, y: b.y - .3, seed: S.tick % 97, t: 0, life: 1.1 }); hear('boom', b); }
    if (!onScreen(b, 3)) continue;
    add(b.y - .1 + (z ? 90 : 0), () => { if (b.wreck) return Art.wreck(g, b.x, b.y - z, b, b.t / 7, time); g.globalAlpha = clamp(7 - b.t, 0, 1); Art.fallen(g, b.x, b.y, b, ease(Math.min(1, b.t / .32))); g.globalAlpha = 1; });
  }
  bodies = bodies.filter(b => b.t < 7);
  const near = p => onScreen(p, 2), mine = (e, p) => e.team === ME || lit(p.x, p.y), feet = []; folk = [];
  /* 나무 뒤에 선 등은 나무 위에 얹힌 것처럼 보인다 */
  for (const l of posts) folk.push([l.x, l.y, .1]);
  for (const u of S.units) { const p = at.get(u.id), v = view.get(u.id); if (!u.hid && near(p) && mine(u, p)) { folk.push([p.x, p.y, .2, true]); feet.push({ x: p.x + (v ? v.ox : 0), y: p.y + (v ? v.oy : 0) }); add(p.y, () => drawUnit(u, p.x, p.y, dt, a)); } }
  for (const m of S.men) {
    const p = at.get(m.id);
    if (!near(p) || !shows(m, p)) continue;
    /* 참호에 들어간 사람의 그림자는 흙에 묻힌다 */
    if (!tall(m)) { const v = view.get(m.id), foot = m.kind === 'rifle' || m.kind === 'bandit'; folk.push([p.x, p.y, foot ? .25 : .8]); if (!sunk.has(m.id)) feet.push({ x: p.x, y: p.y, kind: foot ? '' : m.kind, line: m.line, era: eraOf(m.team), dir: v && v.dir }); add(p.y, () => drawMan(m, p.x, p.y, dt)); continue; }
    /* 비행기의 그림자는 맨 먼저 땅에 깔고, 몸은 무엇보다 나중에 그린다 */
    const o = drawMan(m, p.x, p.y, dt); add(-1, () => Art.rig(g, o.x, o.y, Object.assign({}, o, { only: 'land' }))); add(p.y + 90, () => Art.rig(g, o.x, o.y, Object.assign({}, o, { only: 'sky' })));
  }
  list.sort((p, q) => p[0] - q[0]); Art.shades(g, feet);
  for (const it of list) it[1]();
  for (const f of fx.slice()) drawFx(f, dt, 1);
  fog();
  /* 총에 맞는 동안에는 불이 가물거린다 */
  for (const l of posts) if (l.on) {
    const hit = l.hit && S.tick - l.hit < R.tps; Art.shine(g, l.x, l.y, hit && !calm ? .35 + .4 * Math.abs(Math.sin(clock * 17)) : 1, { era: eraOf(l.team), time: time + l.id });
    if (l.hp < R.lamp.hp) bars.push([l.x, l.y - 2.6, 1, l.hp / R.lamp.hp, HUE[l.team]]);
  }

  S.teams.forEach((t, i) => { if (t.hp < R.baseHp && t.hp > 0 && onScreen(t.base, 5) && (i === ME || lit(t.base.x, t.base.y))) lifeBar(t.base.x, t.base.y - 4.9, 2.6, t.hp / R.baseHp, HUE[i]); });
  for (const b of bars) lifeBar(...b);
  names(dt); drawZone();
  /* 깃대는 누른 자리에 하나만 선다. 같이 가는 부대는 같은 깃발을 받는다 */
  const flags = [];
  for (const q of troops()) if (q.flag && !flags.some(p => p.x === q.flag.x && p.y === q.flag.y)) { flags.push(q.flag); Art.mark(g, q.flag.x, q.flag.y, time); }
  for (const f of fx.slice()) drawFx(f, dt, 2);
  fx = fx.filter(f => f.t < f.life);
  const to = goal(guide);
  /* 장갑열차 쪽은 가장자리에 붙은 표가 이미 가리키고 있다 */
  if (to && !grab && !pinch && !shelf && !placing && crewAt < 0 && !tied() && !(guide === 'loco' && !$('rail').hidden)) signpost(to);
}
/* 장갑열차가 와 있는데 화면에 없으면 그쪽 가장자리에 표를 붙인다. 한 번 얻어 보기 전까지는 늘 붙여 두고, 그 뒤로는 왔을 때 잠깐만 붙인다 */
const bottom = () => { const low = $('squads').getBoundingClientRect(), box = field.getBoundingClientRect(); return low.left < box.right - 20 ? low.top - box.top : H; };
function beacon() {
  const el = $('rail'), p = rail() && berthOf(), show = p && !shelf && !placing && S.over < 0 && !onScreen(p, -.5) && (!S.teams[ME].boon || clock - railAt < 14);
  el.hidden = !show;
  if (!show) return;
  const w = el.offsetWidth, h = el.offsetHeight, x0 = w * .46, x1 = W - w * 1.46, y0 = h * 1.9, dx = (p.x - cam.x) * C, dy = (p.y - cam.y) * C;
  /* 왼쪽 끝에 뜰 때는 조이스틱에 겹치지 않게 그 위로 올린다 */
  const y1 = (dx < 0 && !stick.hidden ? stick.offsetTop : bottom()) - h * 1.7;
  const mx = W / 2, my = H / 2, far = Math.max(Math.abs(dx) / mx, Math.abs(dy) / my), flat = Math.abs(dx) / mx > Math.abs(dy) / my;
  css(el, ['push', flat ? dx < 0 ? 'w' : 'e' : dy < 0 ? 'n' : 's']);
  el.style.transform = `translate(${Math.round(clamp(mx + dx / far - w / 2, x0, x1))}px,${Math.round(clamp(my + dy / far - h / 2, y0, y1))}px)`;
}
$('rail').addEventListener('click', () => { const p = rail() && berthOf(); if (p) jump(p.x, p.y); });
/* 화면 가장자리에서 찾아갈 쪽을 가리킨다. 그 자리가 화면에 들어오면 바로 짚는다 */
function signpost(p) {
  const dx = p.x - cam.x, dy = p.y - cam.y, hx = (W / 2 - 34) / C, hy = (H / 2 - 48) / C, far = Math.max(Math.abs(dx) / hx, Math.abs(dy) / hy), hop = calm ? 0 : Math.abs(Math.sin(clock * 3.2)) * .22, s = clamp(38 / C, .6, 1.3);
  g.save();
  if (far > 1) { g.translate(cam.x + dx / far, cam.y + dy / far); g.rotate(Math.atan2(dy, dx) + Math.PI / 2); } else { g.translate(p.x, p.y); g.rotate(Math.PI); }
  g.scale(s, s); g.translate(0, -hop + .2); shape([[-.36, .3], [0, -.1], [.36, .3], [.14, .3], [.14, .72], [-.14, .72], [-.14, .3]], PAPER, .11); g.restore();
}

/* ---------- 작은 지도 ---------- */
const mini = sheet(N, N), tiny = new ImageData(N, N), COLORS = [[176, 184, 138], [107, 129, 80], [150, 140, 122], [140, 168, 164], [150, 96, 78]], NIGHT = [11, 13, 17];
let miniAt = 0, mapAt = 0, mapped = '';
/* 점들은 천천히 움직이므로 드문드문 그리고, 화면을 옮기는 동안만 자주 그린다 */
function drawMap() {
  const here = X0 + '|' + Y0 + '|' + C;
  if (!map.width || (!paused && clock < mapAt - (here === mapped ? 0 : .07))) return;
  mapAt = clock + .1; mapped = here;
  if (clock >= miniAt || paused) {
    miniAt = clock + .15;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, road = World.roadD[i] < .8 && !T[i], c = road ? [214, 200, 164] : COLORS[T[i]], b = known[i] < .1 ? road || T[i] === World.WATER ? .33 : .22 : lit(x, y) ? 1 : .55;
      for (let n = 0; n < 3; n++) tiny.data[i * 4 + n] = lerp(NIGHT[n], c[n], b);
      tiny.data[i * 4 + 3] = 255;
    }
    mini.getContext('2d').putImageData(tiny, 0, 0);
  }
  const s = map.width / N, dot = (p, r, col, edge) => { if (edge) dot(p, r + .7, edge); m2.beginPath(); m2.arc((p.x + .5) * s, (p.y + .5) * s, r * s, 0, 7); m2.fillStyle = col; m2.fill(); };
  m2.imageSmoothingEnabled = false; m2.drawImage(mini, 0, 0, map.width, map.width);
  /* 철길과 역. 침목을 그어 길과 다르게 보인다 */
  for (const [p, e] of TRACKS) {
    const line = (w, col, dash) => { m2.beginPath(); m2.moveTo((p[0] + .5) * s, (p[1] + .5) * s); m2.lineTo((e[0] + .5) * s, (e[1] + .5) * s); m2.setLineDash(dash.map(v => v * s)); m2.strokeStyle = col; m2.lineWidth = w * s; m2.stroke(); m2.setLineDash([]); };
    line(3.4, '#b9a27a', [.8, 1.5]); line(1, '#b9a27a', []); m2.fillStyle = INK; m2.fillRect((e[0] - 2.1) * s, (e[1] - 2.1) * s, 5.2 * s, 5.2 * s); m2.fillStyle = '#dcc79b'; m2.fillRect((e[0] - 1.3) * s, (e[1] - 1.3) * s, 3.6 * s, 3.6 * s);
  }
  for (const o of S.ores) if (shown.ore[o.id] > 0) dot(o, o.big ? 2.6 : o.k === 'coal' ? 1.9 : 1.3, { iron: '#a8705c', coal: '#33363d', gold: BRASS }[o.k], o.k === 'coal' ? '#e4ddca' : INK);
  TENTS.forEach((c, i) => { if (Sim.seen(S, ME, c) && shown.camp[i]) dot(c, 1.7, '#8a4a34', INK); });
  for (const l of S.lamps) if (l.team === ME || (l.on && lit(l.x, l.y))) { m2.globalAlpha = l.on ? 1 : .5; dot(l, 1.1, l.team ? '#e0644a' : '#ffe39a', INK); m2.globalAlpha = 1; }
  /* 건물은 작은 네모로 */
  S.teams.forEach((v, i) => { for (const b of BUILDS) { const p = siteOf(i, b); if (Sim.stands(p)) { m2.fillStyle = INK; m2.fillRect((p.x - 1.1) * s, (p.y - 1.1) * s, 3.2 * s, 3.2 * s); m2.fillStyle = HUE[i]; m2.fillRect((p.x - .5) * s, (p.y - .5) * s, 2 * s, 2 * s); } } });
  S.teams.forEach((v, i) => {
    if (i !== ME && !Sim.seen(S, ME, v.base)) return;
    m2.fillStyle = INK; m2.fillRect((v.base.x - 2.6) * s, (v.base.y - 2.6) * s, 6.2 * s, 6.2 * s); m2.fillStyle = HUE[i]; m2.fillRect((v.base.x - 1.8) * s, (v.base.y - 1.8) * s, 4.6 * s, 4.6 * s);
  });
  for (const u of S.units) { const p = at.get(u.id); if (u.hid) continue; if (u.team === ME) dot(p, 1, PAPER); else if (lit(p.x, p.y)) dot(p, 1, '#e08a74'); }
  for (const q of S.squads) { const p = at.get(q.id); if (q.team === ME) dot(p, 2.3, picked.has(q.id) ? BRASS : '#8fb2e2', INK); else if (q.team === FOE && Sim.menOf(S, q).some(m => shows(m, at.get(m.id)))) dot(p, 2.3, '#e0644a', INK); }
  /* 와 있는 장갑열차는 그림으로 놓는다 */
  if (rail()) {
    const p = World.berth(S.loco.side, S.loco.a + 1), z = 13.5 * s, x = clamp((p.x + .5) * s - z / 2, s, map.width - z - s), y = (p.y + .5) * s - z / 2, e = 1.2 * s;
    m2.fillStyle = INK; m2.fillRect(x - e, y + z * .1 - e, z + e * 2, z * .8 + e * 2); m2.fillStyle = PAPER; m2.fillRect(x, y + z * .1, z, z * .8); m2.imageSmoothingEnabled = true; m2.drawImage(stamp('loco'), x, y, z, z);
  }
  const to = goal(guide), beat = calm ? 1 : Math.abs(Math.sin(clock * 3));
  if (to) { m2.globalAlpha = .35 + .65 * beat; dot(to, 2.2, PAPER, INK); }
  alerts = alerts.filter(v => v.until > clock);
  for (const v of alerts) { m2.globalAlpha = 1 - beat * .6; m2.beginPath(); m2.arc((v.x + .5) * s, (v.y + .5) * s, (3 + beat * 2.4) * s, 0, 7); m2.strokeStyle = '#ff7a5c'; m2.lineWidth = 1.2 * s; m2.stroke(); }
  m2.globalAlpha = 1;
  m2.strokeStyle = '#fff'; m2.lineWidth = 1.5 * dense(); m2.strokeRect((cam.x + .5 - W / 2 / C) * s, (cam.y + .5 - H / 2 / C) * s, W / C * s, H / C * s);
}

/* ---------- 글자와 버튼 ---------- */
/* 안내를 볼 것인가. 끄면 할 일을 일러 주는 글과 화살표와 깜빡임이 사라지고, 벌어진 일을 알리는 글은 남는다 */
const TIPS = 'mini-rts-tips';
let tips = true; try { tips = localStorage.getItem(TIPS) !== 'off'; } catch (_) { /* 저장을 막아 둔 창 */ }
/* 처음 하는 사람에게 다음에 할 일 하나만 알려 준다. 할 일이 없으면 아무 말도 하지 않는다. 급한 일이 없을 때 등을 한 번 권한다 */
const step = () => task() || (S.over < 0 && told.lamp === undefined && !lamps() && S.teams[ME].site.hall.lvl && S.teams[ME].have.coal >= R.lamp.cost.coal * 3 ? 'lamp' : '');
/* 둘째 부대를 뽑을 만한 병과. 첫째가 있고, 값이 되고, 다음 시대에 쓸 철까지 남을 때만 권한다 */
function spare() {
  const t = S.teams[ME], next = R.era.cost[t.era], saving = next && t.study < 0 && t.site.shop.lvl && t.have.iron < next.iron + 200;
  return saving ? undefined : KINDS.find(k => troop(k) && vacant(k) && t.drill[k] < 0 && !Sim.lacks(t, armOf(k, 0).cost));
}
/* 광부를 한 번 보낸 곳은 그 광부가 잠깐 피해 있어도 다시 보내라고 하지 않는다. 조용해지면 알아서 돌아간다 */
function task() {
  const t = S.teams[ME], s = t.site, n = Sim.myUnits(S, ME).length, q = troop(), h = troop('gun'), idle = v => v && v.st === 'hold' && !v.to, fit = v => idle(v) && Sim.menOf(S, v).length > 3, pit = Sim.crew(S, ME, PIT);
  const buy = c => c && !Sim.lacks(t, c), can = b => s[b].up < 0 && buy(Sim.price(t, b)), arms = kind => t.drill[kind] < 0 && buy(armOf(kind, 0).cost), short = id => !Sim.guarded(S, id) && S.ores[id].amt > 0 && !t.manned[id];
  if (S.over >= 0) return '';
  if (troops().some(v => v.fork)) return 'fork';
  if (!t.trained && !t.queue && t.have.iron >= R.cost) return 'train';
  if (!s.home.lvl && n >= 4 && can('home')) return 'home';
  if (!t.manned[PIT]) return n >= R.cap ? 'coal' : '';
  if (pit.used + pit.away > 1) told.crew = clock;
  if (told.crew === undefined && pit.used + pit.away) return t.got.coal ? 'crew' : '';
  if (!s.mill.lvl) return can('mill') ? 'mill' : '';
  if (!s.hall.lvl) return can('hall') ? 'hall' : '';
  if (!q) return arms('rifle') ? 'draft' : '';
  if (Sim.guarded(S, VEIN)) return fit(q) ? 'march' : '';
  if (short(VEIN)) return 'gold';
  if (!s.shop.lvl && can('shop')) return 'shop';
  if (s.shop.lvl && t.study < 0 && buy(R.era.cost[t.era])) return 'era';
  if (s.shop.lvl && t.era && !h && arms('gun')) return 'gun';
  /* 제철소가 자주 멈추거나 대포를 뽑을 석탄이 모자라면 탄광에 넷까지 둔다 */
  if (pit.used + pit.away < Math.min(4, pit.max) && (soot < .5 || (s.shop.lvl && t.era && !h && t.drill.gun < 0 && Sim.lacks(t, armOf('gun', 0).cost) === 'coal'))) return 'fuel';
  /* 적이 대포를 뽑으면 기병이 잡는다 */
  if (s.shop.lvl && !troop('horse') && arms('horse') && S.men.some(m => m.team === FOE && m.kind === 'gun' && shows(m, m))) return 'horse';
  if (spare()) return 'more';
  if (h && rail() && !S.loco.a && t.boon < S.tick && fit(q)) return 'loco';
  if (short(HILL)) return 'dig';
  return idle(q) && idle(h) && !S.teams[FOE].hit ? 'siege' : '';
}
/* 와 있는 장갑열차 */
const rail = () => S.squads.find(q => q.kind === 'loco');
const berthOf = () => { const p = World.berth(S.loco.side, 3); return { x: p.x, y: p.y - 2.2 }; };
/* 광부를 보내라는 안내와 그 광산 */
const PITS = { coal: PIT, crew: PIT, fuel: PIT, gold: VEIN, dig: HILL };
const goal = now => PITS[now] !== undefined ? TAG[PITS[now]] : now === 'march' ? TAG[VEIN] : now === 'loco' ? berthOf() : now === 'siege' ? { x: S.teams[FOE].base.x, y: S.teams[FOE].base.y - 3 } : null;
/* 광산을 누를 차례인데 부대를 골라 둔 채인가. 그대로 누르면 부대가 가므로 먼저 놓으라고 한다 */
const tied = () => picked.size > 0 && PITS[guide] !== undefined && !beside(S.ores[PITS[guide]]);
/* 그 부대가 가는 중이면 볼일이 있어 고른 것이니 재촉하지 않는다 */
const marching = () => [...picked].some(id => { const q = squadBy(id); return q && q.st !== 'hold'; });
const GUIDE = { train: '광부를 뽑아라', home: '건설을 눌러 노동자 주택을 지어라', coal: '탄광을 눌러 광부를 보내라', crew: '탄광을 눌러 광부를 더 보내라', fuel: '석탄이 모자라다, 탄광에 광부를 더 보내라', mill: '제철소를 지어라', hall: '모병소를 지어라', draft: '소총 부대를 뽑아라', march: '부대를 눌러 금맥으로 보내라', gold: '금맥을 눌러 광부를 보내라', shop: '총포 공방을 지어라', era: '새 시대로 넘어가라', gun: '대포 부대를 뽑아라', horse: '기병을 뽑아 적 대포를 덮쳐라', more: '철이 남는다, 부대를 하나 더 뽑아라', fork: '부대가 갈 길을 골라라', loco: '장갑열차를 부숴라, 다 낫고 빨리 쏜다', dig: '한가운데 금광에 광부를 보내라', siege: '모두 골라 적 기지로 보내라' };
/* 부대를 골랐으면 다음에 누를 곳을 말한다 */
const NEXT = { tap: { march: '금맥을 눌러라', loco: '장갑열차를 눌러라', siege: '적 기지를 눌러라' }, drive: { march: '금맥으로 몰아라', loco: '장갑열차로 몰아라', siege: '적 기지로 몰아라' } };
const advice = now => tied() ? '부대를 다시 눌러 놓아라' : crewAt >= 0 && crewAt === PITS[now] ? '+를 눌러 광부를 보내라' : now === 'lamp' ? '건설에서 ' + josa(lampName(), '을', '를') + ' 골라 어두운 곳을 밝혀라' : picked.size && NEXT[hand][now] || GUIDE[now];
/* 안내가 가리키는 건설 창의 줄 */
const ROW = { home: 'home', mill: 'mill', hall: 'hall', shop: 'shop', era: 'shop', lamp: 'lamp' };
const put = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const css = (el, list) => { const v = list.filter(Boolean).join(' '); if (el.className !== v) el.className = v; };
function hud(dt) {
  const t = S.teams[ME], f = S.teams[FOE], n = Sim.myUnits(S, ME).length, now = tips ? step() : '';
  if (now !== guide) { guide = now; guideAt = clock; }
  for (const [v, bar, name] of [[t, 'hpMe', 'eraMe'], [f, 'hpFoe', 'eraFoe']]) { $(bar).style.width = (v.hp / R.baseHp * 100).toFixed(1) + '%'; put($(name), ERA[v.era]); }
  for (const k of STOCK) {
    const gap = t.have[k] - shown.have[k], e = $(k);
    shown.have[k] = Math.abs(gap) < .6 ? t.have[k] : shown.have[k] + gap * (1 - Math.exp(-dt * 14));
    put(e.lastElementChild, count(Math.round(shown.have[k])));
    css(e, [!has(k) && 'off', k === 'coal' && ranAt >= 0 && !t.have.coal && 'out']);
  }
  const ink = STOCK.reduce((n, k) => n + $(k).lastElementChild.textContent.length, 0);
  if (ink !== inked) $('iron').parentNode.style.setProperty('--n', inked = ink);
  const poor = t.have.iron < R.cost, room = Sim.cap(t), mine = troops(), all = mine.length > 0 && whole();
  put($('pop'), n + ' / ' + room); trainCost({ iron: R.cost });
  css($('train'), ['push', (poor || n + t.queue >= room || t.queue >= R.queueMax) && 'no', now === 'train' && !shelf && !placing && 'call']);
  [...$('queue').children].forEach((e, i) => { css(e, [i < t.queue && 'on']); e.style.setProperty('--p', i === 0 && t.queue ? t.prog.toFixed(3) : 0); });
  shelves(now);
  /* 이번 안내가 빈칸을 누르라는 것이면 어느 병과의 칸인가 */
  const want = clock < nudge.until ? nudge.kinds : [{ draft: 'rifle', gun: 'gun', horse: 'horse', more: now === 'more' && spare() }[now]];
  for (const v of SLOTS) slot(v, now, want);
  $('boon').hidden = t.boon <= S.tick; $('boon').style.setProperty('--p', Math.max(0, (t.boon - S.tick) / R.loco.boon / R.tps).toFixed(3));
  $('all').hidden = $('back').hidden = mine.length < 2; css($('all'), ['push', all && 'on', (now === 'siege' || now === 'loco') && !picked.size && !shelf && 'call']); $('all').setAttribute('aria-pressed', all);
  /* R은 고른 부대만 물리고, 아무도 안 골랐으면 모두 물린다. 지금 눌리는 단추에 적어 둔다 */
  css($('back'), ['push', !mine.some(out) && 'no']); $('back').firstElementChild.hidden = picked.size > 0;
  css(fg, [(picked.size || placing) && 'aim']);
  if ((stick.hidden = MOUSE.matches || !drives()) && thumb.id !== null) loose();
  $('home').hidden = onScreen(t.base, 0);
  css($('home'), ['push', t.hit && S.tick - t.hit < 4 * R.tps && 'hit']);
  crewBox(); beacon(); Sound.beat();

  if (toast && toast.until < clock) toast = null;
  if (eraEnd && clock > eraEnd) { eraEnd = 0; $('era').className = ''; }
  /* 안내 글은 잠깐만 띄우고, 한참 그대로면 다시 알려 주되 네 번까지만 한다. 그 뒤로는 화살표와 깜빡이는 단추만 남는다 */
  const h = $('hint'), since = clock - guideAt, talk = now && since % 40 < 10 && since < 130 && !(tied() && marching());
  const text = toast ? toast.text : placing ? WHERE[placing.k === 'lamp' ? 'lamp' : layOf(ME)] : !tips ? '' : S.tick < 6 * R.tps ? NATION[f.nation][0] + ' 기지를 부숴라' : picked.size && !t.marched && !goal(now) ? hand === 'tap' ? '갈 곳을 눌러라' : MOUSE.matches ? 'WASD로 몰아라' : '조이스틱을 밀어라' : talk ? advice(now) : '', p = toast ? toast.at : !placing && text && goal(now);
  there = text && p && !onScreen(p, -.5) ? p : null;
  put(h.firstElementChild, text); h.hidden = !text; css(h, [toast && toast.cls, there && 'far']);
  /* 안 해도 되는 일이라 한 번 권하고 넘어간다 */
  if ((now === 'lamp' && since > 10) || (now === 'crew' && since > 30)) told[now] = clock;
}
const trainCost = price(document.querySelector('#train .cost'));
for (const v of SLOTS) v.cost = price(v.el.querySelector('.cost'));
/* 부대 칸. 뽑기 전에는 값을, 뽑은 뒤에는 남은 사람을 적는다. 둘째 칸은 첫째 부대가 있어야 생기고, 기병은 금이 들어서 금을 찾아야 칸이 생긴다.
   want는 지금 뽑으라고 짚어 줄 병과들이다 */
function slot(v, now, want) {
  const { el, kind } = v, t = S.teams[ME], q = inSlot(v), room = !q && vacant(kind) === v, drill = room && t.drill[kind] >= 0;
  v.box.hidden = !(q || drill || (room && t.site[Sim.FROM[kind]].lvl && (kind !== 'horse' || has('gold'))));
  if (v.box.hidden) return;
  /* 새로 뽑을 때는 지난번에 고른 갈래를 보여 준다 */
  const men = q ? Sim.menOf(S, q) : [], lines = q || drill ? [] : Sim.choices(S, ME, kind), line = q ? q.line : drill || lines.includes(t.line[kind]) ? t.line[kind] : lines[0], A = armOf(kind, line), full = R.arms[kind].root.men, on = q && picked.has(q.id);
  const call = q ? q.fork || (on ? tied() && !marching() : now === 'march' && kind === 'rifle' && !picked.size) : !drill && want.includes(kind);
  pic(el.firstElementChild, kind + line + t.era);
  css(el, ['sq', 'push', !q && 'empty', drill && 'drill', !q && !drill && Sim.lacks(t, A.cost) && 'no', !q && !drill && Object.keys(A.cost).length > 1 && 'pair', (on || shelf === (q ? 'turn ' + q.id : 'new ' + kind)) && 'on', !shelf && !placing && call && 'call']);
  put(el.querySelector('b'), q ? men.length + ' / ' + full : ''); v.cost(q || drill ? null : A.cost);
  el.lastElementChild.style.setProperty('--p', (q ? men.reduce((n, m) => n + m.hp, 0) / (A.hp * full) : Math.max(0, t.drill[kind])).toFixed(3));
  css(v.go, ['go', 'push', !(q && out(q)) && 'gone']); v.go.setAttribute('aria-label', nameOf(kind, line) + ' 후퇴'); v.key.hidden = !on;
  el.setAttribute('aria-label', nameOf(kind, line) + (q ? ' ' + men.length + ' / ' + full : drill ? ' 모이는 중' : ' 뽑기')); el.setAttribute('aria-pressed', !!on);
}
/* 건설 버튼과 창 */
function shelves(now) {
  const t = S.teams[ME], goods = WORKS.map(offer).filter(Boolean), any = goods.some(o => o.at < 0 && !o.wait && !Sim.lacks(t, o.cost)), el = $('build'), bars = Object.values(t.site).map(s => s.up).concat(t.study);
  const [title, list] = shelf ? wares() : ['', []];
  if (shelf && !list.length) shelf = '';
  $('yard').hidden = !shelf; el.setAttribute('aria-expanded', shelf === 'build'); el.disabled = !goods.length && !placing; put(el.querySelector('.in'), placing ? '취소' : '건설');
  css(el, ['push', !any && !placing && 'no', !shelf && !placing && ROW[now] && 'call']);
  [...$('works').children].forEach((e, i) => { e.hidden = bars[i] < 0; css(e, ['on']); e.style.setProperty('--p', Math.max(0, bars[i]).toFixed(3)); });
  if (!shelf) return;
  put($('yardName'), title);
  rows.forEach((r, i) => {
    const o = r.o = list[i] || null, going = o && o.at >= 0;
    r.el.hidden = !o;
    if (!o) return;
    pic(r.el.firstElementChild, o.ic); put(r.title, o.title); put(r.lvl, o.lvl); put(r.key, String(i + 1));
    put(r.note, going ? o.idle ? '짓는 사람이 없다' : o.act.k === 'advance' ? '넘어가는 중' : '짓는 중' : o.wait ? ERA[o.wait] + '부터' : o.note);
    const shut = going || !!o.wait, short = !shut && o.cost && Sim.lacks(t, o.cost);
    r.cost(shut ? null : o.cost); put(r.word, o.word || ''); r.tag.hidden = shut; css(r.tag, ['push', short && 'no']); r.el.disabled = shut; r.bar.style.setProperty('--p', going ? o.at.toFixed(3) : 0);
    css(r.el, ['row', !going && (o.wait || short) && 'no', o.b && aimRow === o.b && 'aim', o.b && ROW[now] === o.b && !going && 'call']);
  });
}
/* 광산을 누르면 그 위에서 몇 명이 일하는지 보고 바로 넣고 뺀다 */
function crewBox() {
  const el = $('crew'), p = TAG[crewAt], c = p && Sim.crew(S, ME, crewAt);
  if (p && (clock > crewEnd || !c.max || !onScreen(p, 2.5))) crewAt = -1;
  el.hidden = crewAt < 0;
  if (crewAt < 0) return;
  put($('crewN').firstElementChild, c.used + ' / ' + c.max); put($('crewN').lastElementChild, c.away ? '피한 광부 ' + c.away : ''); $('less').disabled = !c.used && !c.away; $('more').disabled = c.used >= c.max; css($('more'), ['push', crewAt === PITS[guide] && 'call']);
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.transform = `translate(${Math.round(clamp(X0 + p.x * C - w / 2, 8, W - w - 8))}px,${Math.round(clamp(Y0 + p.y * C - h / 2, 8, bottom() - h - 8))}px)`;
}

/* ---------- 매 화면 ---------- */
function advance(dt) {
  acc += dt;
  while (acc >= 1 / R.tps) {
    acc -= 1 / R.tps;
    if (S.over >= 0) continue;
    prev = new Map([...S.units, ...S.men, ...S.squads].map(e => [e.id, { x: e.x, y: e.y }]));
    drive();
    for (const e of Sim.step(S, cmds)) handle(e);
    cmds = [];
    if (S.tick % 4 === 0) { spread(); survey(); soot = lerp(soot, !S.teams[ME].site.mill.lvl || Sim.burning(S.teams[ME]) ? 1 : 0, .012); }
  }
}
/* 규칙은 1초에 20번만 움직이므로 그 사이를 이어 준다 */
function between(a) {
  at = new Map([...S.units, ...S.men, ...S.squads].map(e => { const p = prev.get(e.id) || e; return [e.id, { x: lerp(p.x, e.x, a), y: lerp(p.y, e.y, a) }]; }));
  eyes = Sim.eyes(S, ME);
  for (const e of eyes) Object.assign(e, at.get(e.id));
  /* 포탄이 떨어지는 적 기지는 멀리서 쏘아도 보인다 */
  const foe = S.teams[FOE];
  if (foe.hit && S.tick - foe.hit < 4 * R.tps) eyes.push({ x: foe.base.x, y: foe.base.y - .5, r: 4.6 });
  for (const b of BUILDS) { const s = foe.site[b]; if (s.hit && S.tick - s.hit < 4 * R.tps) eyes.push({ x: s.x, y: s.y - .5, r: 3.6 }); }
  /* 기지가 무너지면 어느 쪽이든 그 모습을 보여 준다 */
  if (S.over >= 0) { const b = S.teams[1 - S.over].base; eyes.push({ x: b.x, y: b.y, r: R.sight.base }); }
}
let hudAt = 0, hudOn = 0, inked = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - (last || now)) / 1000, .1);
  if (last) pace(now - last);
  last = now;
  if (!S) return Lobby.frame(dt);
  layout();
  if (!W) return;
  if (!paused) { clock += dt; advance(dt); }
  if (endAt && clock >= endAt) { endAt = 0; finish(); }
  between(S.over >= 0 ? 1 : acc * R.tps); moveCam(dt); refine(dt); ground();
  draw(S.over >= 0 ? 1 : acc * R.tps, paused ? 0 : dt); drawMap();
  /* 글자와 단추는 1초에 열 번이면 되고, 무엇을 누르거나 새 소식이 오면 바로 고친다 */
  if (clock >= hudAt || paused) { hud(Math.min(.2, clock - hudOn)); hudOn = clock; hudAt = clock + .1; } else if (crewAt >= 0) crewBox();
}
for (const k of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(k, () => { hudAt = 0; });

/* 종이의 알갱이. 원본의 종이 띠처럼 갈색 티가 섞여 있다 */
{
  const c = sheet(180, 180), k = c.getContext('2d');
  for (let i = 0; i < 2600; i++) { const s = World.hash(i, 1, 9) * 1.8 + .4; k.fillStyle = `rgba(110,82,45,${(World.hash(i, 2, 9) * .13).toFixed(3)})`; k.fillRect(World.hash(i, 3, 9) * 180, World.hash(i, 4, 9) * 180, s, s); }
  document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);
}
for (const c of document.querySelectorAll('[data-ic]')) pic(c, c.dataset.ic);
/* 음악, 효과음, 안내를 따로 끄는 단추. 로비와 멈춤 창에 같은 것을 둔다 */
const MUTES = {
  music: ['음악', '<path d="M8.8 17.6V5.7L20 3.4v11.8M8.8 9.6 20 7.3"/><ellipse class="f" cx="6.2" cy="17.7" rx="2.8" ry="2.2"/><ellipse class="f" cx="17.4" cy="15.3" rx="2.8" ry="2.2"/>'],
  fx: ['효과음', '<path class="f" d="M3.4 9.3h3.4l5.4-4.4v14.2l-5.4-4.4H3.4z"/><path d="M15.4 8.9a4.4 4.4 0 0 1 0 6.2M18 6.2a8.2 8.2 0 0 1 0 11.6"/>'],
  /* 갈 길을 가리키는 이정표 */
  tips: ['안내', '<path d="M11 2.6v18.8M7.4 21.4h7.2"/><path class="f" d="M4 5h12.4l4.2 3.7-4.2 3.7H4z"/>']
};
const works = k => k === 'tips' ? tips : Sound.on[k];
function flip(k) {
  if (k !== 'tips') return Sound.set(k, !Sound.on[k]);
  tips = !tips; try { localStorage.setItem(TIPS, tips ? 'on' : 'off'); } catch (_) { /* 저장을 막아 둔 창 */ }
}
const mutes = [];
for (const box of document.querySelectorAll('.snd')) for (const k in MUTES) {
  const b = document.createElement('button'); b.type = 'button'; b.title = MUTES[k][0]; b.setAttribute('aria-label', MUTES[k][0]);
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + MUTES[k][1] + '<path class="x" d="M4 21 20 3"/></svg>';
  b.addEventListener('click', () => { flip(k); mute(); }); mutes.push([b, k]); box.append(b);
}
function mute() { for (const [b, k] of mutes) { b.setAttribute('aria-pressed', works(k)); css(b, [!works(k) && 'off']); } }
mute();
/* 조작 고르기. 마우스가 있으면 조이스틱이 아니라 WASD다 */
function hands() {
  const list = [...$('hands').children], far = MOUSE.matches ? 'WASD' : '조이스틱'; put(list[1], far);
  for (const b of list) { const on = b.dataset.hand === hand; css(b, ['push', on && 'on']); b.setAttribute('aria-pressed', on); }
  put($('how'), hand === 'tap' ? '땅을 누르면 고른 부대가 간다' : '고른 부대를 ' + josa(far, '으로', '로') + ' 몬다');
}
for (const b of $('hands').children) b.addEventListener('click', () => { hand = b.dataset.hand; try { localStorage.setItem(HAND, hand); } catch (_) { /* 저장을 막아 둔 창 */ } loose(); hands(); });
/* 전장 위 글자는 캔버스에 그리므로 글꼴을 미리 불러 둔다 */
if (document.fonts) document.fonts.load('700 17px Hahmlet').then(() => signs.clear()).catch(() => {});
const boot = live => {
  const mine = v => v && v.v === R.version && v.units ? v : null, now = mine(live && live.S), old = now || mine(kept());
  Lobby.setup({ start: () => begin(), pic, wear, banner, put, css, fine, town: live && live.town });
  if (old) { begin(old); if (!now) stop(); } else Lobby.show();
  requestAnimationFrame(frame);
};
/* 새 버전이 올라와 페이지가 다시 열려도 하던 판을 이어 간다 */
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ S, town: Lobby.town }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
window.RTS = { get S() { return S; }, get hand() { return hand; }, get driver() { return driver; }, leave, get zoom() { return zoom; }, get follow() { return follow; }, get picked() { return [...picked]; }, get shelf() { return shelf; }, get placing() { return placing; }, cam, advance, order, begin, jump, pause(v) { paused = v; }, at(x, y) { const r = fg.getBoundingClientRect(); return [r.left + X0 + x * C, r.top + Y0 + y * C]; }, where(id) { return at.get(id); }, get cell() { return C; } };
})();
