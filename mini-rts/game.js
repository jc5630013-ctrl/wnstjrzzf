/* 화면, 입력, 연출. 규칙은 sim.js, 지도는 map.js, 그림은 art.js에 있다. */
(function () {
'use strict';
const { R } = Sim, { N, E, SEC, T, SITES, CAMPS, RALLY } = World, ROWS = N / SEC, ME = 0, FOE = 1;
const $ = id => document.getElementById(id);
const field = $('field'), bg = $('bg'), fg = $('fg'), map = $('map'), b2 = bg.getContext('2d', { alpha: false }), g = fg.getContext('2d'), m2 = map.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), len = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const count = n => n.toLocaleString('en-US');
const DARK = '#0b0d11', PAPER = '#eadfc6', INK = '#241a12', BRASS = '#d0a748', HUE = ['#5f86bd', '#bb5a44'];

/* 안내에 나오는 곳. 우리 탄광, 가장 가까운 금맥, 한가운데 금광 */
const PIT = SITES.findIndex(p => p.k === 'coal'), VEIN = CAMPS[1].ore, HILL = SITES.length - 1, KINDS = ['iron', 'coal', 'gold'];
/* 광물마다 인원 창과 화살표를 띄울 자리. 본진 철은 세 덩이를 하나로 친다 */
const TAG = SITES.map(p => p.k === 'iron' ? { x: 35.7, y: 62.2 } : { x: p.x, y: p.y - (p.big ? 4 : p.k === 'coal' ? 3.9 : 2) });
/* 도적의 천막과 모닥불 자리 */
const TENTS = CAMPS.map(c => { const o = SITES[c.ore], up = o.y < World.GOLD.y ? .9 : 0; return { ore: c.ore, x: o.x + 2.2 * c.side, y: o.y - 1.65 - up, fx: o.x + 1.05 * c.side, fy: o.y - 1.25 - up }; });

let S, cmds, prev, at, eyes, view, fx, bodies, alerts, told, shake, wheel, spin, heat, gear, ranAt, met, picked, crewAt, crewEnd, paused, endAt, acc, last, clock, toast, guide, guideAt, shown, plus;
let W = 0, H = 0, DPR = 1, C0 = 1, C = 1, zoom = 1, want = 1, X0 = 0, Y0 = 0;
/* cam은 화면 한가운데가 보는 칸. fly는 날아갈 곳, follow는 따라가는 광부나 부대이고 off는 아직 못 따라붙은 거리 */
const cam = { x: 40, y: 64 }, slide = { x: 0, y: 0 }, off = { x: 0, y: 0 }, ZOOM = [.5, 1.9];
let fly = null, follow = 0, pin = null;

/* ---------- 시작과 배치 ---------- */
function begin(state) {
  S = state || Sim.newGame();
  const t = S.teams[ME];
  cmds = []; prev = new Map(); at = new Map(); view = new Map(); fx = []; bodies = []; alerts = []; told = {};
  shake = S.ores.map(() => 0); wheel = S.ores.map(() => 0); spin = S.ores.map(() => 0); plus = 0; gear = 0;
  heat = S.teams.map(v => v.have.coal ? 1 : 0); ranAt = t.got.coal ? 0 : -1; met = !!Sim.squadOf(S, ME) || t.drill >= 0;
  picked = false; crewAt = -1; crewEnd = 0; paused = false; endAt = 0; acc = 0; last = 0; clock = 0; toast = null; guide = ''; guideAt = 0;
  shown = { have: Object.assign({}, t.have), ore: S.ores.map(o => o.max), camp: CAMPS.map(c => Sim.guarded(S, c.ore)) };
  land.clear(); spots = []; painted = ''; known.fill(0); spread();
  Object.assign(cam, homeView()); slide.x = slide.y = 0; fly = pin = null; follow = 0; touch.clear(); grab = pinch = null;
  $('cover').hidden = true;
  if (S.over >= 0) finish();
}
const homeView = () => ({ x: S.teams[ME].base.x - (W > H ? 0 : 1.25), y: S.teams[ME].base.y - 3.2 });
function layout() {
  const w = field.clientWidth, h = field.clientHeight, d = Math.min(window.devicePixelRatio || 1, 3), m = Math.round(map.clientWidth * d);
  if (map.width !== m) map.width = map.height = m;
  if (!w || !h || (w === W && h === H && d === DPR)) return;
  W = w; H = h; DPR = d;
  for (const c of [bg, fg]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
  /* 휴대폰에서는 가로로 아홉 칸 남짓, 큰 화면에서는 세로로 열다섯 칸쯤 보인다 */
  C0 = Math.min(W / 9.36, H / 8, Math.max(52, H / 15));
  setZoom(zoom); painted = '';
}
function icons() {
  for (const c of document.querySelectorAll('[data-ic]')) { c.width = c.height = 192; Art.icon(c.getContext('2d'), c.dataset.ic, 192); }
}

/* ---------- 카메라 ---------- */
function setZoom(z) { zoom = clamp(z, ...ZOOM); C = C0 * zoom; }
/* 확대하는 동안은 있던 그림을 늘려 쓰고, 멈추면 그 크기로 다시 또렷하게 그린다 */
let sharp = 0, still = 0, lastC = 0;
function refine(dt) {
  still = C === lastC ? still + dt : 0; lastC = C;
  const px = Math.ceil(C * DPR);
  if (!sharp || (still > (pinch ? .4 : .15) && (px > sharp * 1.12 || px < sharp * .5))) Art.setScale(sharp = px);
}
const jump = (x, y) => { fly = { x, y }; follow = 0; slide.x = slide.y = 0; };
const onScreen = (p, pad) => Math.abs(p.x - cam.x) < W / 2 / C + pad && Math.abs(p.y - cam.y) < H / 2 / C + pad;
const spot = id => S.units.some(u => u.id === id && u.to) || S.squads.some(q => q.id === id && q.to) ? at.get(id) : null;
/* 보낸 사람이 화면에 있으면 따라간다. 화면 밖에서 오는 사람은 갈 곳을 보며 기다린다 */
function chase(id) {
  const p = at.get(id);
  if (!p || !onScreen(p, .5)) { follow = 0; return; }
  follow = id; fly = null; slide.x = slide.y = 0; off.x = cam.x - p.x; off.y = cam.y - p.y + .5;
}
function moveCam(dt) {
  if (Math.abs(want - zoom) > .002) {
    setZoom(lerp(zoom, want, 1 - Math.exp(-dt * 14)));
    if (pin && !follow) { cam.x = pin.wx - (pin.x - W / 2) / C; cam.y = pin.wy - (pin.y - H / 2) / C; }
  }
  if (keys.size && !grab && !pinch) for (const k of keys) { cam.x += PAN[k][0] * dt * 900 / C; cam.y += PAN[k][1] * dt * 900 / C; }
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

/* ---------- 안개. 가 보지 않은 곳도 땅과 나무는 어둡게 비치고, 광물과 사람은 가 봐야 보인다 ---------- */
/* soft는 본 칸을 둥글게 번지게 한 것, known은 그것을 천천히 따라가는 밝기 */
const UNSEEN = .76, FADED = .46, FR = 3;
const soft = new Float32Array(N * N), known = new Float32Array(N * N), rough = new Float32Array(N * FR * N * FR);
for (let j = 0; j < N * FR; j++) for (let i = 0; i < N * FR; i++) rough[j * N * FR + i] = World.noise(i / 5, j / 5, 71) + World.noise(i / 2.2, j / 2.2, 72) * .4 - .7;
let mist = null, dots = null;
function spread() {
  const s = S.teams[ME].seen, px = (x, y) => s[World.cell(x, y)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) soft[y * N + x] = (px(x, y) * 4 + (px(x - 1, y) + px(x + 1, y) + px(x, y - 1) + px(x, y + 1)) * 2 + px(x - 1, y - 1) + px(x + 1, y - 1) + px(x - 1, y + 1) + px(x + 1, y + 1)) / 16;
}
/* 지금 눈에 보이는 자리인가 */
const lit = (x, y) => eyes.some(e => Sim.reach(x - e.x, y - e.y) < e.r - .3);
function fog(dt) {
  const k = 1 - Math.exp(-dt * 7);
  for (let i = 0; i < N * N; i++) known[i] += (soft[i] - known[i]) * k;
  const x0 = Math.floor(cam.x - W / 2 / C) - 1, y0 = Math.floor(cam.y - H / 2 / C) - 1, w = (Math.ceil(W / C) + 3) * FR, h = (Math.ceil(H / C) + 3) * FR;
  if (!mist || mist.width !== w || mist.height !== h) {
    mist = sheet(w, h); dots = new ImageData(w, h);
    for (let i = 0; i < w * h; i++) { dots.data[i * 4] = 11; dots.data[i * 4 + 1] = 13; dots.data[i * 4 + 2] = 17; }
  }
  const near = eyes.filter(e => onScreen(e, e.r + 1)), top = N * FR - 1;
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
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(mist, x0 - .5, y0 - .5, w / FR, h / FR);
}

/* ---------- 땅. 아홉 칸씩 그려 두고 움직일 때 이어 붙인다 ---------- */
const land = new Map(), PAD = .06, SIZE = SEC + PAD * 2;
let painted = '', spots = [];
/* 기지나 광물을 새로 찾으면 그 둘레의 땅만 다시 그린다 */
function survey() {
  const list = World.BASES.filter((b, i) => i === ME || Sim.seen(S, ME, S.teams[i].base)).concat(SITES.filter((p, i) => S.teams[ME].found[i]));
  if (list.length === spots.length) return;
  for (const p of list) if (!spots.includes(p)) {
    const [rx, ry] = Art.BARE(p), hit = (v, c, r) => v * SEC - .5 < c + r && (v + 1) * SEC - .5 > c - r;
    for (const k of [...land.keys()]) if (hit(k % ROWS, p.x, rx) && hit(Math.floor(k / ROWS), p.y, ry)) land.delete(k);
  }
  spots = list; painted = '';
}
const pixels = () => Math.min(1200, Math.ceil(SIZE * C * Math.min(DPR, 2)));
function plot(k) {
  const sx = k % ROWS, sy = (k - sx) / ROWS, px = pixels(), c = sheet(px, px), x = c.getContext('2d', { alpha: false });
  x.scale(px / SIZE, px / SIZE); x.translate(-(sx * SEC - .5 - PAD), -(sy * SEC - .5 - PAD));
  Art.ground(x, sx, sy, PAD, spots);
  land.set(k, { c, px });
}
function ground() {
  const sec = v => clamp(Math.floor((v + .5) / SEC), 0, ROWS - 1), hx = W / 2 / C, hy = H / 2 / C, need = [], soon = [], px = pixels();
  const l = sec(cam.x - hx), r = sec(cam.x + hx), t = sec(cam.y - hy), b = sec(cam.y + hy);
  for (let y = Math.max(0, t - 1); y <= Math.min(ROWS - 1, b + 1); y++) for (let x = Math.max(0, l - 1); x <= Math.min(ROWS - 1, r + 1); x++) (x >= l && x <= r && y >= t && y <= b ? need : soon).push(y * ROWS + x);
  const miss = need.filter(k => !land.has(k)), room = Math.max(need.length, 9e7 / (px * px * 4));
  miss.forEach(plot);
  if (!miss.length) {
    /* 확대가 멈췄으면 흐린 땅부터, 한가하면 곧 보일 옆 땅을 한 장씩 그린다 */
    const dull = still > .15 && !pinch ? need.find(k => land.get(k).px * 1.25 < px) : undefined, next = land.size < room ? soon.find(k => !land.has(k)) : undefined;
    if (dull !== undefined) { plot(dull); painted = ''; } else if (next !== undefined) plot(next);
  }
  for (const k of [...land.keys()]) if (land.size > room && !need.includes(k)) land.delete(k);
  const now = [X0, Y0, C, need].join('|');
  if (now === painted) return;
  painted = now;
  b2.setTransform(DPR, 0, 0, DPR, 0, 0); b2.fillStyle = DARK; b2.fillRect(0, 0, W, H); b2.imageSmoothingQuality = 'high';
  for (const k of need) { const x = k % ROWS, y = (k - x) / ROWS; b2.drawImage(land.get(k).c, X0 + (x * SEC - .5 - PAD) * C, Y0 + (y * SEC - .5 - PAD) * C, SIZE * C, SIZE * C); }
}

/* ---------- 손가락과 마우스. 끌면 화면이 움직이고, 두 손가락이나 휠로 키우고, 짧게 누르면 명령이다 ---------- */
const touch = new Map();
let grab = null, pinch = null;
const inside = e => { const r = fg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const world = p => ({ x: (p.x - X0) / C, y: (p.y - Y0) / C });
function hold(id, p, moved) { grab = { id, x: p.x, y: p.y, cx: cam.x, cy: cam.y, moved, lx: p.x, ly: p.y, t: performance.now() }; }
function span() { const [a, b] = [...touch.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(24, len(a, b)) }; }
fg.addEventListener('pointerdown', e => {
  const p = inside(e);
  if (e.pointerType === 'mouse' && e.button === 2) { const w = world(p); if (S.over < 0 && !paused) march(w.x, w.y); return; }
  if (e.button > 1 || touch.size > 1) return;
  touch.set(e.pointerId, p); slide.x = slide.y = 0; fly = null;
  try { fg.setPointerCapture(e.pointerId); } catch (_) { /* 손가락이 이미 떨어진 경우 */ }
  if (touch.size < 2) return hold(e.pointerId, p, false);
  const s = span(), w = world(s); grab = null; pinch = { d: s.d, zoom, wx: w.x, wy: w.y };
});
fg.addEventListener('pointermove', e => {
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
  const tapped = !grab.moved && e.type === 'pointerup';
  if (!grab.moved || performance.now() - grab.t > 90) slide.x = slide.y = 0;
  grab = null;
  if (tapped) { const w = world(inside(e)); tap(w.x, w.y); }
};
for (const k of ['pointerup', 'pointercancel']) fg.addEventListener(k, drop);
fg.addEventListener('contextmenu', e => e.preventDefault());
fg.addEventListener('wheel', e => {
  e.preventDefault();
  const p = inside(e), w = world(p); fly = null; slide.x = slide.y = 0; pin = { x: p.x, y: p.y, wx: w.x, wy: w.y };
  want = clamp(want * Math.exp(-e.deltaY * (e.deltaMode ? 30 : 1) * (e.ctrlKey ? .01 : .0016)), ...ZOOM);
}, { passive: false });
const look = e => { const r = map.getBoundingClientRect(); jump(clamp((e.clientX - r.left) / r.width, 0, 1) * N - .5, clamp((e.clientY - r.top) / r.height, 0, 1) * N - .5); };
map.addEventListener('pointerdown', e => { try { map.setPointerCapture(e.pointerId); } catch (_) { /* 위와 같음 */ } look(e); });
map.addEventListener('pointermove', e => { if (e.buttons) look(e); });
map.addEventListener('contextmenu', e => e.preventDefault());

/* 단축키. 한글 자판이어도 되게 글자가 아니라 자리로 읽는다 */
const keys = new Set(), PAN = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const KEYS = { KeyQ: 'train', KeyE: 'up', Digit1: 'rifle', Numpad1: 'rifle', KeyR: 'back' }, NEAR = { Equal: 1.25, NumpadAdd: 1.25, Minus: .8, NumpadSubtract: .8 };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const c = e.code, on = !$('cover').hidden;
  if (c === 'Escape' || c === 'KeyP') { if (!e.repeat) $(on ? 'go' : 'pause').click(); return; }
  if (on) return;
  if (PAN[c]) { keys.add(c); follow = 0; fly = null; }
  else if (NEAR[c]) { pin = null; want = clamp(want * NEAR[c], ...ZOOM); }
  else if (c === 'Space') goHome();
  else if (KEYS[c]) { const b = $(KEYS[c]); if (!e.repeat && !b.hidden && !b.disabled) b.click(); }
  else return;
  e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
/* 마우스로 누른 버튼이 스페이스바에 또 눌리지 않게 한다 */
addEventListener('click', e => { const b = e.detail && e.target.closest && e.target.closest('button'); if (b) b.blur(); });

/* ---------- 명령 ---------- */
const order = c => { if (S.over < 0 && !paused) cmds.push(Object.assign({ team: ME }, c)); };
const troop = () => Sim.squadOf(S, ME);
const goHome = () => { const h = homeView(); jump(h.x, h.y); };
$('train').addEventListener('click', () => order({ k: 'train' }));
$('up').addEventListener('click', () => order({ k: 'upgrade' }));
$('home').addEventListener('click', goHome);
/* 부대 칸. 없으면 뽑고, 있으면 고른다. 고른 다음에 누르는 곳으로 부대가 간다. 한 번 더 누르면 부대를 보여 주고, 보고 있으면 놓는다 */
$('rifle').addEventListener('click', () => {
  if (S.over >= 0 || paused) return;
  const q = troop();
  if (!q) { if (S.teams[ME].drill < 0) order({ k: 'draft' }); }
  else if (!picked) { picked = true; crewAt = -1; }
  else if (!onScreen(q, 0)) jump(q.x, q.y - .5);
  else picked = false;
});
$('back').addEventListener('click', () => { picked = false; order({ k: 'retreat' }); });
$('less').addEventListener('click', () => { order({ k: 'pull', ore: crewAt }); crewEnd = clock + 4; });
$('more').addEventListener('click', () => { order({ k: 'send', ore: crewAt }); crewEnd = clock + 4; });

/* 누른 자리에 보이는 적. 도적은 지키는 금맥으로 친다 */
function enemyAt(x, y) {
  let hit = null, best = 1;
  const test = (p, dy, rx, ry, to) => { const d = Math.hypot((x - p.x) / rx, (y - p.y - dy) / ry); if (d < best) { best = d; hit = to; } }, foe = S.teams[FOE].base;
  for (const m of S.men) { const p = at.get(m.id) || m; if (m.team !== ME && lit(p.x, p.y)) test(p, -.5, .9, .9, m.team > 1 ? S.ores[S.squads.find(q => q.id === m.sq).ore] : p); }
  for (const t of TENTS) if (S.teams[ME].found[t.ore] && Sim.guarded(S, t.ore)) { const o = S.ores[t.ore]; test(o, -.4, 1.2, 1.1, o); test(t, -.6, 1.2, 1, o); }
  if (Sim.seen(S, ME, foe)) test(foe, -.8, 2.2, 2, foe);
  return hit;
}
function march(x, y) {
  picked = false; crewAt = -1;
  if (!troop()) return say(S.teams[ME].drill >= 0 ? '부대가 모이는 중이다' : '소총 부대가 없다', 'warn');
  const p = enemyAt(x, y) || { x, y };
  order({ k: 'march', x: p.x, y: p.y });
}
function tap(x, y) {
  if (S.over >= 0 || paused) return;
  if (picked || enemyAt(x, y)) return march(x, y);
  const near = (p, dy, rx, ry) => Math.hypot((x - p.x) / rx, (y - p.y - dy) / ry), was = crewAt;
  let hit = null, best = 1;
  const test = (score, act) => { if (score < best) { best = score; hit = act; } };
  for (const m of S.men) if (m.team === ME) test(near(at.get(m.id) || m, -.5, .8, .9), () => { picked = true; });
  for (const o of S.ores) {
    if (!S.teams[ME].found[o.id] || o.amt <= 0 || (o.k === 'iron' && o.side !== ME)) continue;
    const id = o.k === 'iron' ? 0 : o.id;
    test(o.big ? near(o, -.8, 2.9, 2.6) : o.k === 'coal' ? near(o, -.8, 2.2, 2.2) : near(o, -.3, 1, 1), () => {
      /* 처음 누르면 몇 명이 일하는지 보여 주고, 이어서 누르면 한 명씩 보낸다 */
      if (!Sim.crew(S, ME, id).max) return say(SAY.full, 'warn');
      if (was === id) order({ k: 'send', ore: id });
      crewAt = id; crewEnd = clock + 4;
    });
  }
  crewAt = -1;
  if (hit) return hit();
  /* 인원 창 바로 옆을 잘못 눌렀으면 창만 닫는다 */
  if (was >= 0 && near(TAG[was], 0, 3, 1.6) < 1) return;
  if (Sim.reach(x - S.teams[ME].base.x, y - S.teams[ME].base.y) > R.sight.base - .8) order({ k: 'scout', x, y });
}

/* ---------- 멈춤과 끝 ---------- */
function stop() {
  if (S.over >= 0 || paused) return;
  paused = true; keys.clear();
  cover('멈춤', count(R.goal) + '을 먼저 모으거나\n적 기지를 부수면 이긴다', '계속하기', true);
}
$('pause').addEventListener('click', stop);
/* 다른 앱에 다녀오면 멈춰 있고, 그사이 창이 닫혔어도 하던 판을 이어 간다 */
const SAVE = 'mini-rts';
function keep() {
  try { if (S.over < 0 && S.tick) localStorage.setItem(SAVE, JSON.stringify(S)); else localStorage.removeItem(SAVE); } catch (_) { /* 저장을 막아 둔 창 */ }
}
function kept() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch (_) { return null; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); keep(); } });
addEventListener('pagehide', keep);
$('go').addEventListener('click', () => { if (S.over >= 0) begin(); else { paused = false; $('cover').hidden = true; } });
$('again').addEventListener('click', () => begin());
/* 앱으로 묶었을 때만 있는 것들. 컴퓨터의 전체 화면에는 닫는 단추가 없어서 끝내기를 여기에 둔다 */
const desk = window.desktop, phone = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
$('quit').addEventListener('click', () => { keep(); desk.quit(); });
/* 안드로이드의 뒤로 가기는 화면 가장자리에서 지도를 끌다가 눌리기 쉽다. 먼저 멈추기만 하고, 멈춘 채로 다시 하면 나간다 */
if (phone) phone.addListener('backButton', () => { if (paused || S.over >= 0) { keep(); phone.minimizeApp(); } else stop(); });
function cover(title, msg, go, again) {
  $('ttl').textContent = title; $('msg').textContent = msg; $('go').textContent = go;
  $('again').hidden = !again; $('quit').hidden = !desk; $('more2').hidden = !again && !desk; $('cover').hidden = false; $('go').focus({ preventScroll: true });
}
function finish() {
  const s = Math.round(S.tick / R.tps), time = (s >= 60 ? Math.floor(s / 60) + '분 ' : '') + s % 60 + '초', t = S.teams[ME], goal = count(R.goal);
  const tip = !t.got.coal ? '석탄이 있으면 철이 두 배다' : !t.marched ? '금맥은 소총 부대로 뺏는다' : !t.lvl ? '금으로 곡괭이를 강화해라' : !t.found[HILL] ? '한가운데에 금광이 있다' : '적 부대가 비운 틈에 기지를 쳐라';
  if (S.over === ME) cover('승리', S.how === 'base' ? '적 기지를 부쉈다\n' + time : goal + '을 먼저 모았다\n' + time, '한 판 더', false);
  else cover('패배', (S.how === 'base' ? '기지가 무너졌다' : '적이 먼저 ' + goal + '을 모았다') + '\n' + tip, '다시 하기', false);
}

/* ---------- 규칙에서 온 일들을 연출로 ---------- */
const SAY = { poor: '철 부족', noGold: '금 부족', best: '더 강화할 수 없다', cap: '광부는 ' + R.cap + '명까지다', queueFull: '한 번에 ' + R.queueMax + '명까지 뽑는다', full: '자리가 다 찼다', nobody: '보낼 광부가 없다', empty: '다 캤다', guarded: '도적이 금맥을 지킨다' };
function say(text, cls) { toast = { text, cls: cls || '', until: clock + 2.2 }; }
/* 같은 경고는 gap초에 한 번만 글로 알리고, 작은 지도에는 그때마다 표시한다 */
function warn(text, p, gap) { blink(p); if (clock - (told[text] === undefined ? -99 : told[text]) > gap) { told[text] = clock; say(text, 'warn'); } }
function blink(p) { const a = alerts.find(v => len(v, p) < 6); if (a) a.until = clock + 3; else alerts.push({ x: p.x, y: p.y, until: clock + 3 }); }
const ring = (p, r) => fx.push({ k: 'ring', x: p.x, y: p.y, r, t: 0, life: .5 });
const HANDLE = {
  drop(e) {
    const b = S.teams[e.team].base;
    if (lit(e.x, e.y) && lit(b.x, b.y - 2)) fx.push({ k: 'throw', team: e.team, kind: e.kind, n: e.n, x: e.x, y: e.y, bx: b.x - .2, by: b.y - .5, t: 0, life: .34 });
  },
  born(e) { if (lit(e.x, e.y)) puff(e.x, e.y, 6); },
  shot(e) {
    if (e.foe === ME && e.unit < 0) warn('기지가 공격받는다', S.teams[ME].base, 12);
    else if (e.foe === ME && !onScreen({ x: e.tx, y: e.ty }, 0)) blink({ x: e.tx, y: e.ty });
    if (!lit(e.x, e.y) && !lit(e.tx, e.ty)) return;
    const v = view.get(e.man), x = e.x + e.face * .8, y = e.y - .44, ty = e.ty - (e.unit < 0 ? .9 : .45);
    if (v) v.kick = 1;
    fx.push({ k: 'flash', x, y, face: e.face, t: 0, life: .08 }, { k: 'smoke', x: x - e.face * .08, y, seed: e.man * 7 + S.tick % 50, face: e.face, t: 0, life: 1.5 });
    fx.push({ k: 'bullet', x, y, tx: e.tx, ty, hit: e.unit < 0, t: 0, life: clamp(Math.hypot(e.tx - x, ty - y) * .018, .04, .12) });
  },
  fall(e) { if (lit(e.x, e.y)) bodies.push({ x: e.x, y: e.y, team: e.team, man: e.man, face: e.face, t: 0 }); view.delete(e.unit); },
  gone(e) { const o = S.ores[e.ore]; if (lit(o.x, o.y)) for (let i = 0; i < 12; i++) chip(o.x, o.y - .2, o.k); },
  wiped(e) {
    const q = troop();
    if (e.team === ME) { picked = false; say('부대 전멸', 'warn'); }
    else if (lit(e.x, e.y)) { if (e.team === FOE) say('적 부대 전멸'); else if (q && Sim.reach(q.x - e.x, q.y - e.y) < 9) say('금맥 확보'); }
  },
  over(e) {
    picked = false; crewAt = -1; follow = 0; endAt = clock + (e.how === 'base' ? 2.4 : .8);
    if (e.how === 'base') { const b = S.teams[1 - e.team].base; jump(b.x, b.y - 1); for (let i = 0; i < 9; i++) fx.push({ k: 'smoke', x: b.x + (i % 3 - 1) * .9, y: b.y - .5 - (i % 4) * .4, seed: i * 11, face: i % 2 ? 1 : -1, t: -i * .13, life: 2 }); }
  }
};
/* 우리 편 일일 때만 알리는 것들 */
const MINE = {
  sent(e) { fx.push({ k: 'path', unit: e.unit, t: 0, life: .9 }); },
  scouted(e) { chase(e.unit); ring(e, .8); },
  marched(e) { chase(e.squad); ring(e, 1.1); },
  found(e) {
    const p = S.ores[e.ore];
    if (p.k === 'iron') return;
    if (Sim.guarded(S, e.ore)) { met = true; say(SAY.guarded); } else say(p.k === 'coal' ? '탄광 발견' : p.big ? '금광 발견' : '금맥 발견');
    ring(p, p.big || p.k === 'coal' ? 3 : 1.5);
  },
  flee(e) { if (e.from > 1) { met = true; say(SAY.guarded); } else warn('광부가 달아난다', e, 10); },
  mustered(e) { puff(e.x, e.y, 9); say('소총 부대가 모였다'); },
  refill(e) { fx.push({ k: 'plus', x: RALLY[ME].x, y: RALLY[ME].y - 1.2, n: -e.n, kind: 'iron', t: 0, life: .95 }); },
  run() { if (ranAt < 0) say('공장 가동 ×' + R.boost); ranAt = clock; },
  stop() { if (clock - ranAt > 12) say('석탄 부족, 공장 정지', 'warn'); ranAt = Math.max(ranAt, 0); },
  upgraded(e) { say('곡괭이 ×' + (e.lvl + 1)); }
};
function handle(e) {
  if (HANDLE[e.k]) HANDLE[e.k](e);
  if (e.team !== ME) return;
  if (MINE[e.k]) MINE[e.k](e); else if (SAY[e.k]) say(SAY[e.k], 'warn');
}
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
/* 다친 기지 위에만 뜨는 가는 줄 */
function lifeBar(x, y, w, q, col) { g.fillStyle = INK; g.fillRect(x - w / 2 - .05, y - .05, w + .1, .23); g.fillStyle = '#463a31'; g.fillRect(x - w / 2, y, w, .13); g.fillStyle = col; g.fillRect(x - w / 2, y, w * q, .13); }
function seenAs(id, x, y) { let v = view.get(id); if (!v) view.set(id, v = { ph: id * 3, x, y, ox: 0, oy: 0, hits: 0, st: '', up: 0, kick: 0 }); return v; }
/* 곡괭이질. 천천히 들고(0) 빠르게 내려친다(11) */
const swing = k => k < .5 ? 11 * (1 - ease(k / .5)) : k < .66 ? 0 : k < .82 ? 11 * Math.pow((k - .66) / .16, 1.6) : 11;
function drawUnit(u, x, y, dt, a) {
  const v = seenAs(u.id, x, y), dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy), before = prev.get(u.id), going = u.st !== 'mine' && u.st !== 'drop' && before && Math.hypot(u.x - before.x, u.y - before.y) > .01;
  v.x = x; v.y = y; v.ph += Math.min(d, .3) * 7.4;
  /* 갈 때와 올 때 서로 비켜 걷는다 */
  const lane = going && d > 0 ? (u.st === 'back' ? -.2 : .2) / d : 0, k = 1 - Math.exp(-dt * 5);
  v.ox = lerp(v.ox, -dy * lane, k); v.oy = lerp(v.oy, dx * lane * .6, k);
  if (v.st !== u.st) { v.st = u.st; v.hits = 0; }
  const pose = u.load ? u.kind : u.st === 'mine' ? 'mine' : going ? 'walk' : 'idle';
  let f = v.ph;
  if (u.st === 'mine' && u.ore >= 0) {
    const o = S.ores[u.ore], sec = R[o.k].sec, n = Math.round(sec / .66), c = clamp((sec - u.t + a / R.tps) / sec, 0, 1) * n;
    f = swing(c % 1);
    if (Math.floor(c + .18) > v.hits) {
      v.hits = Math.floor(c + .18); shake[o.id] = 1;
      for (let i = 0; i < 3; i++) chip(x + u.face * .62, y - .12, o.k);
    }
  }
  const grow = u.born ? clamp((S.tick + a - u.born) / R.tps / .2, .2, 1) : 1;
  g.save(); g.translate(x + v.ox, y + v.oy); g.scale(grow, grow);
  Art.unit(g, 0, 0, { team: u.team, pose, k: f, face: u.face, lvl: S.teams[u.team].lvl });
  g.restore();
}
/* 병사. v.up은 총을 든 정도(0 세워 든 총, 1 겨눈 총)이고, 쏘고 나면 내려서 재었다가 다시 든다 */
function drawMan(m, x, y, dt) {
  const v = seenAs(m.id, x, y), d = Math.hypot(x - v.x, y - v.y);
  v.x = x; v.y = y; v.ph += Math.min(d, .3) * 7.4; v.kick = Math.max(0, v.kick - dt * 6);
  let pose = 'raise', k = 0, dy = 0;
  if (m.st === 'load') {
    const q = 1 - m.load / R.squad.load;
    v.up = q < .16 ? 1 - ease(q / .16) : q > .8 ? ease((q - .8) / .2) : 0;
    pose = 'ram'; k = Math.round(v.up * 4);
    if (!k && !calm) dy = -Math.max(0, Math.sin(clock * 8 + m.id)) * .035;
  } else {
    v.up = m.st === 'walk' ? Math.max(0, v.up - dt * 5) : lerp(v.up, m.st === 'aim' ? 1 : 0, 1 - Math.exp(-dt * 9));
    if (m.st === 'walk' && v.up < .2) { pose = 'walk'; k = Math.floor(v.ph) % 8; } else k = Math.round(v.up * 4);
  }
  Art.soldier(g, x - m.face * ease(v.kick) * .09, y + dy, { team: m.team, pose, k, face: m.face });
}
const LAYER = { dust: 0, smoke: 1, flash: 1, bullet: 1 };
function drawFx(f, dt, layer) {
  if ((LAYER[f.k] === undefined ? 2 : LAYER[f.k]) !== layer) return;
  f.t += dt;
  if (f.t < 0) return;
  const k = clamp(f.t / f.life, 0, 1);
  if (f.k === 'ring') {
    oval(f.x, f.y, f.r * (.6 + .5 * k), f.r * (.6 + .5 * k) * .6);
    g.globalAlpha = 1 - k; g.strokeStyle = PAPER; g.lineWidth = .06; g.stroke();
  } else if (f.k === 'dust') {
    g.globalAlpha = .75 * (1 - k); oval(f.x + f.vx * k * .55, f.y - .05 + f.vy * k * .55, .13 * (1 - k * .5), .1 * (1 - k * .5)); g.fillStyle = '#efe6d0'; g.fill();
  } else if (f.k === 'smoke') Art.smoke(g, f.x, f.y, f.seed, f.face, k);
  else if (f.k === 'flash') Art.flash(g, f.x, f.y, f.face);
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
const scatter = (x, y, s) => (World.hash(x, y, s) - .5) * .8;

function draw(a, dt) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H);
  g.translate(X0, Y0); g.scale(C, C);
  if (picked) for (const m of S.men) if (m.team === ME) { const p = at.get(m.id); oval(p.x, p.y + .02, .46, .22); g.strokeStyle = BRASS; g.lineWidth = .07; g.stroke(); }
  for (const f of fx) drawFx(f, dt, 0);
  const list = [], add = (y, f) => list.push([y, f]), found = p => known[World.cell(p.x, p.y)] > .02, time = calm ? 0 : clock;
  const x0 = Math.max(0, Math.floor(cam.x - W / 2 / C) - 1), x1 = Math.min(E, Math.ceil(cam.x + W / 2 / C) + 1), y0 = Math.max(0, Math.floor(cam.y - H / 2 / C) - 1), y1 = Math.min(E, Math.ceil(cam.y + H / 2 / C) + 3);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const k = T[y * N + x];
    if (k !== World.TREE && k !== World.ROCK) continue;
    const px = x + scatter(x, y, 51), py = y + scatter(x, y, 52) + .2, p = World.hash(x, y, 53), q = World.hash(x, y, 54);
    add(py, () => (k === World.TREE ? Art.tree : Art.rock)(g, px, py, p, q));
  }
  World.HOUSES.forEach((h, i) => { if (onScreen(h, 4)) add(h.y + .3, () => Art.house(g, h.x, h.y, h.k, i * 5 + 1, time + i)); });
  World.BRIDGES.forEach((b, i) => { if (onScreen(b, 4)) for (const k of [0, 1]) add(Art.railY(i, k), () => Art.rail(g, i, k)); });
  S.teams.forEach((t, i) => {
    if (i === ME || lit(t.base.x, t.base.y)) heat[i] += ((t.have.coal ? 1 : 0) - heat[i]) * (1 - Math.exp(-dt * (t.have.coal ? 4 : 1.2)));
    if (i === ME && !calm) gear += dt * 1.5 * heat[i];
    if (onScreen(t.base, 5) && found(t.base)) add(t.base.y + .3, () => Art.base(g, t.base.x, t.base.y, i, { time, turn: gear, heat: heat[i], hurt: 1 - t.hp / R.baseHp }));
  });
  const dug = new Set(S.units.filter(u => u.st === 'mine').map(u => u.ore));
  S.ores.forEach((o, i) => {
    shake[i] = Math.max(0, shake[i] - dt * 6);
    /* 안개 속 광물은 마지막으로 본 만큼만 보인다 */
    if (lit(o.x, o.y)) shown.ore[i] = o.amt;
    if (!onScreen(o, 5) || !found(o)) return;
    spin[i] += ((dug.has(i) && !calm ? 1 : 0) - spin[i]) * (1 - Math.exp(-dt * 2)); wheel[i] += dt * 1.8 * spin[i];
    const x = o.x + Math.sin(shake[i] * 14) * shake[i] * .025, left = shown.ore[i] / o.max;
    add(o.y + .2, () => o.big ? Art.hill(g, o.x, o.y, left) : o.k === 'coal' ? Art.mine(g, o.x, o.y, left, { turn: wheel[i] }) : Art.ore(g, x, o.y, left, o.k));
  });
  TENTS.forEach((c, i) => {
    if (lit(c.x, c.y + 1)) shown.camp[i] = Sim.guarded(S, c.ore);
    if (!onScreen(c, 3) || !S.teams[ME].found[c.ore]) return;
    add(c.y, () => Art.tent(g, c.x, c.y)); add(c.fy, () => Art.campfire(g, c.fx, c.fy, time + i, shown.camp[i]));
  });
  for (const b of bodies) { b.t += dt; if (onScreen(b, 2)) add(b.y - .1, () => { g.globalAlpha = clamp(7 - b.t, 0, 1); Art.fallen(g, b.x, b.y, b, ease(Math.min(1, b.t / .32))); g.globalAlpha = 1; }); }
  bodies = bodies.filter(b => b.t < 7);
  const near = p => onScreen(p, 2), mine = (e, p) => e.team === ME || lit(p.x, p.y);
  for (const u of S.units) { const p = at.get(u.id); if (!u.hid && near(p) && mine(u, p)) add(p.y, () => drawUnit(u, p.x, p.y, dt, a)); }
  for (const m of S.men) { const p = at.get(m.id); if (near(p) && mine(m, p)) add(p.y, () => drawMan(m, p.x, p.y, dt)); }
  list.sort((p, q) => p[0] - q[0]);
  for (const it of list) it[1]();
  for (const f of fx.slice()) drawFx(f, dt, 1);
  fog(dt);

  S.teams.forEach((t, i) => { if (t.hp < R.baseHp && t.hp > 0 && onScreen(t.base, 5) && (i === ME || lit(t.base.x, t.base.y))) lifeBar(t.base.x, t.base.y - 4.9, 2.6, t.hp / R.baseHp, HUE[i]); });
  const q = troop();
  for (const u of S.units) if (u.team === ME && u.to && u.st === 'scout') Art.mark(g, u.to.x, u.to.y, time);
  if (q && q.to && q.st !== 'back') Art.mark(g, q.to.x, q.to.y, time);
  for (const f of fx.slice()) drawFx(f, dt, 2);
  fx = fx.filter(f => f.t < f.life);
  const to = goal(guide);
  if (to && !grab && !pinch && !picked) signpost(to);
}
/* 화면 가장자리에서 찾아갈 쪽을 가리킨다. 그 자리가 화면에 들어오면 바로 짚는다 */
function signpost(p) {
  const dx = p.x - cam.x, dy = p.y - cam.y, hx = (W / 2 - 34) / C, hy = (H / 2 - 48) / C, far = Math.max(Math.abs(dx) / hx, Math.abs(dy) / hy), hop = calm ? 0 : Math.abs(Math.sin(clock * 3.2)) * .22, s = clamp(38 / C, .6, 1.3);
  g.save();
  if (far > 1) { g.translate(cam.x + dx / far, cam.y + dy / far); g.rotate(Math.atan2(dy, dx) + Math.PI / 2); } else { g.translate(p.x, p.y); g.rotate(Math.PI); }
  g.scale(s, s); g.translate(0, -hop + .2); shape([[-.36, .3], [0, -.1], [.36, .3], [.14, .3], [.14, .72], [-.14, .72], [-.14, .3]], PAPER, .11); g.restore();
}

/* ---------- 작은 지도 ---------- */
const mini = sheet(N, N), tiny = new ImageData(N, N), COLORS = [[176, 184, 138], [107, 129, 80], [150, 140, 122], [140, 168, 164], [150, 96, 78]], NIGHT = [11, 13, 17];
let miniAt = 0;
function drawMap() {
  if (!map.width) return;
  if (clock >= miniAt || paused) {
    miniAt = clock + .15;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, road = World.roadD[i] < .8 && !T[i], c = road ? [214, 200, 164] : COLORS[T[i]], b = known[i] < .1 ? road || T[i] === World.WATER ? .33 : .22 : lit(x, y) ? 1 : .55;
      for (let n = 0; n < 3; n++) tiny.data[i * 4 + n] = lerp(NIGHT[n], c[n], b);
      tiny.data[i * 4 + 3] = 255;
    }
    mini.getContext('2d').putImageData(tiny, 0, 0);
  }
  const s = map.width / N, t = S.teams[ME], dot = (p, r, col, edge) => { if (edge) dot(p, r + .7, edge); m2.beginPath(); m2.arc((p.x + .5) * s, (p.y + .5) * s, r * s, 0, 7); m2.fillStyle = col; m2.fill(); };
  m2.imageSmoothingEnabled = false; m2.drawImage(mini, 0, 0, map.width, map.width);
  for (const o of S.ores) if (t.found[o.id] && shown.ore[o.id] > 0) dot(o, o.big ? 2.6 : o.k === 'coal' ? 1.9 : 1.3, { iron: '#a8705c', coal: '#33363d', gold: BRASS }[o.k], o.k === 'coal' ? '#e4ddca' : INK);
  TENTS.forEach((c, i) => { if (t.found[c.ore] && shown.camp[i]) dot(c, 1.7, '#8a4a34', INK); });
  S.teams.forEach((v, i) => {
    if (i !== ME && !Sim.seen(S, ME, v.base)) return;
    m2.fillStyle = INK; m2.fillRect((v.base.x - 2.6) * s, (v.base.y - 2.6) * s, 6.2 * s, 6.2 * s); m2.fillStyle = HUE[i]; m2.fillRect((v.base.x - 1.8) * s, (v.base.y - 1.8) * s, 4.6 * s, 4.6 * s);
  });
  for (const u of S.units) { const p = at.get(u.id); if (u.hid) continue; if (u.team === ME) dot(p, u.to ? 1.6 : 1, PAPER); else if (lit(p.x, p.y)) dot(p, 1, '#e08a74'); }
  for (const q of S.squads) { const p = at.get(q.id); if (q.team === ME) dot(p, 2.3, picked ? BRASS : '#8fb2e2', INK); else if (q.team === FOE && Sim.menOf(S, q).some(m => { const w = at.get(m.id); return lit(w.x, w.y); })) dot(p, 2.3, '#e0644a', INK); }
  const to = goal(guide), beat = calm ? 1 : Math.abs(Math.sin(clock * 3));
  if (to) { m2.globalAlpha = .35 + .65 * beat; dot(to, 2.2, PAPER, INK); }
  alerts = alerts.filter(v => v.until > clock);
  for (const v of alerts) { m2.globalAlpha = 1 - beat * .6; m2.beginPath(); m2.arc((v.x + .5) * s, (v.y + .5) * s, (3 + beat * 2.4) * s, 0, 7); m2.strokeStyle = '#ff7a5c'; m2.lineWidth = 1.2 * s; m2.stroke(); }
  m2.globalAlpha = 1;
  m2.strokeStyle = '#fff'; m2.lineWidth = 1.5 * DPR; m2.strokeRect((cam.x + .5 - W / 2 / C) * s, (cam.y + .5 - H / 2 / C) * s, W / C * s, H / C * s);
}

/* ---------- 글자와 버튼 ---------- */
/* 처음 하는 사람에게 다음에 할 일 하나만 알려 준다. 할 일이 없으면 아무 말도 하지 않는다 */
function step() {
  const t = S.teams[ME], n = Sim.myUnits(S, ME), away = n.some(u => u.to), q = troop(), crew = id => Sim.crew(S, ME, id).used;
  if (S.over >= 0) return '';
  if (!t.trained && !t.queue && t.have.iron >= R.cost) return 'train';
  if (!t.found[PIT]) return n.length >= 5 && !away ? 'coal' : '';
  if (!t.sent && t.got.coal && crew(PIT) < 2) return 'crew';
  if (!t.found[VEIN]) return t.got.coal && n.length >= 7 && !away ? 'vein' : '';
  if (Sim.guarded(S, VEIN) && !t.marched) return q ? q.st === 'hold' ? 'march' : '' : t.drill < 0 && t.have.iron >= R.squad.cost ? 'draft' : '';
  if (!t.lvl && t.have.gold >= R.up[0]) return 'up';
  if (!t.got.gold && !Sim.guarded(S, VEIN) && S.ores[VEIN].amt > 0 && !crew(VEIN)) return 'gold';
  return t.lvl && !t.found[HILL] ? 'hill' : '';
}
const goal = now => now === 'coal' || now === 'crew' ? TAG[PIT] : now === 'vein' || now === 'march' || now === 'gold' ? TAG[VEIN] : now === 'hill' ? TAG[HILL] : null;
const GUIDE = { train: '광부를 뽑아라', coal: '화살표 쪽 어둠을 눌러라', crew: '탄광을 눌러 광부를 더 보내라', vein: '오른쪽에 금맥이 있다', draft: '소총 부대를 뽑아라', march: '부대를 누르고 갈 곳을 눌러라', gold: '금맥을 눌러 광부를 보내라', up: '곡괭이를 강화해라', hill: '한가운데에 금광이 있다' };
const put = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const css = (el, list) => { const v = list.filter(Boolean).join(' '); if (el.className !== v) el.className = v; };
function hud(dt) {
  const t = S.teams[ME], n = Sim.myUnits(S, ME).length, q = troop(), men = q ? Sim.menOf(S, q) : [], now = step();
  if (now !== guide) { guide = now; guideAt = clock; }
  for (const [i, bar, num] of [[ME, 'barMe', 'numMe'], [FOE, 'barFoe', 'numFoe']]) {
    const m = Math.min(S.teams[i].mined, R.goal);
    $(bar).style.width = (m / R.goal * 100).toFixed(1) + '%';
    put($(num), count(m) + ' / ' + count(R.goal));
  }
  for (const k of KINDS) {
    const gap = t.have[k] - shown.have[k], e = $(k);
    shown.have[k] = Math.abs(gap) < .6 ? t.have[k] : shown.have[k] + gap * (1 - Math.exp(-dt * 14));
    put(e.lastElementChild, count(Math.round(shown.have[k])));
    css(e, [!S.ores.some(o => o.k === k && t.found[o.id] && (k !== 'gold' || t.got.gold || !Sim.guarded(S, o.id))) && 'off', k === 'coal' && ranAt >= 0 && !t.have.coal && 'out']);
  }
  const poor = t.have.iron < R.cost, full = n + t.queue >= R.cap;
  put($('pop'), n + ' / ' + R.cap);
  css($('train'), ['flat', (poor || full || t.queue >= R.queueMax) && 'no', poor && 'poor', now === 'train' && 'call']);
  [...$('queue').children].forEach((e, i) => { css(e, [i < t.queue && 'on']); e.style.setProperty('--p', i === 0 && t.queue ? t.prog.toFixed(3) : 0); });
  /* 금이 처음 들어오면 강화 버튼이 나타난다 */
  const up = R.up[t.lvl], can = up && t.have.gold >= up, two = t.got.gold > 0;
  css($('acts'), [two && 'two']); $('up').disabled = !two;
  put($('upCost'), String(up || '')); put($('lvl'), t.lvl + ' / ' + R.up.length);
  css($('up'), ['flat', !up ? 'max' : !can && 'no poor', now === 'up' && 'call']);
  $('upBar').style.setProperty('--p', up ? Math.min(1, t.have.gold / up).toFixed(3) : 1);

  const slot = $('rifle'), drill = t.drill >= 0, life = men.reduce((s, m) => s + m.hp, 0) / (R.squad.hp * R.squad.men);
  slot.hidden = !(met || q || drill); css(fg, [picked && 'aim']);
  css(slot, ['sq', 'flat', !q && 'empty', !q && !drill && t.have.iron < R.squad.cost && 'poor', picked && 'on', !picked && (now === 'draft' || now === 'march') && 'call']);
  put($('rifleN'), q ? men.length + ' / ' + R.squad.men : String(R.squad.cost));
  slot.lastElementChild.style.setProperty('--p', (q ? life : Math.max(0, t.drill)).toFixed(3));
  slot.setAttribute('aria-label', q ? '소총 부대 ' + men.length + '명' : drill ? '소총 부대가 모이는 중' : '소총 부대 뽑기. 철 ' + R.squad.cost);
  $('back').hidden = !q || q.st === 'back' || len(q, RALLY[ME]) < 3.5;
  $('home').hidden = onScreen(t.base, 0);
  css($('home'), ['flat', t.hit && S.tick - t.hit < 4 * R.tps && 'hit']);
  crewBox();

  if (toast && toast.until < clock) toast = null;
  /* 안내 글은 잠깐만 띄우고, 한참 그대로면 다시 알려 준다 */
  const h = $('hint');
  put(h, toast ? toast.text : picked && t.marched < 2 ? '갈 곳을 눌러라' : now && !picked && (clock - guideAt) % 40 < 10 ? GUIDE[now] : '');
  css(h, [toast && toast.cls]);
}
/* 광산을 누르면 그 위에서 몇 명이 일하는지 보고 바로 넣고 뺀다 */
function crewBox() {
  const el = $('crew'), p = TAG[crewAt], c = p && Sim.crew(S, ME, crewAt);
  if (p && (clock > crewEnd || !c.max || !onScreen(p, 2.5))) crewAt = -1;
  el.hidden = crewAt < 0;
  if (crewAt < 0) return;
  put($('crewN'), c.used + ' / ' + c.max); $('less').disabled = !c.used; $('more').disabled = c.used >= c.max;
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.transform = `translate(${Math.round(clamp(X0 + p.x * C - w / 2, 8, W - w - 8))}px,${Math.round(clamp(Y0 + p.y * C - h / 2, 8, H - h - 90))}px)`;
}

/* ---------- 매 화면 ---------- */
function advance(dt) {
  acc += dt;
  while (acc >= 1 / R.tps) {
    acc -= 1 / R.tps;
    if (S.over >= 0) continue;
    prev = new Map([...S.units, ...S.men, ...S.squads].map(e => [e.id, { x: e.x, y: e.y }]));
    for (const e of Sim.step(S, cmds)) handle(e);
    cmds = [];
    if (S.tick % 4 === 0) { spread(); survey(); }
  }
}
/* 규칙은 1초에 20번만 움직이므로 그 사이를 이어 준다 */
function between(a) {
  at = new Map([...S.units, ...S.men, ...S.squads].map(e => { const p = prev.get(e.id) || e; return [e.id, { x: lerp(p.x, e.x, a), y: lerp(p.y, e.y, a) }]; }));
  eyes = Sim.eyes(S, ME);
  for (const e of eyes) Object.assign(e, at.get(e.id));
  /* 기지가 무너지면 어느 쪽이든 그 모습을 보여 준다 */
  if (S.how === 'base') { const b = S.teams[1 - S.over].base; eyes.push({ x: b.x, y: b.y, r: R.sight.base }); }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - (last || now)) / 1000, .1);
  last = now;
  layout();
  if (!W) return;
  if (!paused) { clock += dt; advance(dt); }
  if (endAt && clock >= endAt) { endAt = 0; finish(); }
  between(S.over >= 0 ? 1 : acc * R.tps); moveCam(dt); refine(dt); ground();
  draw(S.over >= 0 ? 1 : acc * R.tps, paused ? 0 : dt); drawMap();
  hud(dt);
}

$('cost').textContent = R.cost;
$('train').setAttribute('aria-label', '광부 뽑기. 철 ' + R.cost);
icons();
/* 전장 위 글자는 캔버스에 그리므로 글꼴을 미리 불러 둔다 */
if (document.fonts) document.fonts.load('700 17px Hahmlet').catch(() => {});
const boot = live => {
  const mine = v => v && v.v === R.version && v.units ? v : null, old = mine(live) || mine(kept());
  eyes = [];
  layout(); begin(old);
  if (old && old !== live) stop();
  survey(); between(1);
  requestAnimationFrame(frame);
};
/* 새 버전이 올라와 페이지가 다시 열려도 하던 판을 이어 간다 */
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S);
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
window.RTS = { get S() { return S; }, get zoom() { return zoom; }, get follow() { return follow; }, get picked() { return picked; }, cam, advance, order, begin, jump, pause(v) { paused = v; }, at(x, y) { const r = fg.getBoundingClientRect(); return [r.left + X0 + x * C, r.top + Y0 + y * C]; }, where(id) { return at.get(id); }, get cell() { return C; } };
})();
