/* 화면, 입력, 연출. 규칙은 sim.js, 지도는 map.js, 그림은 art.js에 있다. */
(function () {
'use strict';
const { R } = Sim, { N, E, SEC, T, FLAT, SITES } = World, ROWS = N / SEC, ME = 0, FOE = 1;
const $ = id => document.getElementById(id);
const field = $('field'), bg = $('bg'), fg = $('fg'), map = $('map'), b2 = bg.getContext('2d', { alpha: false }), g = fg.getContext('2d'), m2 = map.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k);
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const DARK = '#0b0d11', CREAM = '#efe6d0', INK = '#241a12';

/* 처음에 찾아 나설 탄광과 한가운데 금광, 그리고 인원 표시를 띄울 자리. 본진 철은 세 덩이에 하나만 띄운다 */
const PIT = SITES.findIndex(p => p.k === 'coal'), HILL = SITES.length - 1, KINDS = ['iron', 'coal', 'gold'];
const TAG = SITES.map(p => p.k === 'iron' ? { x: 35.7, y: 62.6 } : p.big ? { x: p.x + 2.4, y: p.y - 2 } : { x: p.x - (p.k === 'coal' ? 1.1 : 0), y: p.y - 2.1 });

let S, cmds, prev, at, eyes, view, fx, bounce, shake, wheel, spin, heat, gear, ranAt, paused, acc, last, clock, toast, shown, plus;
let W = 0, H = 0, C = 40, DPR = 1, X0 = 0, Y0 = 0;
/* cam은 화면 한가운데가 보는 칸. fly는 카메라가 날아갈 곳, follow는 따라가는 광부 */
const cam = { x: 40, y: 64 }, slide = { x: 0, y: 0 };
let fly = null, follow = 0, grab = null;

/* ---------- 시작과 배치 ---------- */
function begin(state) {
  S = state || Sim.newGame();
  cmds = []; prev = new Map(); at = new Map(); view = new Map(); fx = [];
  bounce = [0, 0]; shake = S.ores.map(() => 0); wheel = S.ores.map(() => 0); spin = S.ores.map(() => 0); plus = 0;
  heat = S.teams.map(t => t.have.coal ? 1 : 0); gear = [0, 0]; ranAt = S.teams[ME].got.coal ? 0 : -1;
  paused = false; acc = 0; last = 0; clock = 0; toast = null;
  shown = { have: Object.assign({}, S.teams[ME].have), ore: S.ores.map(o => o.max) };
  known.fill(0); spread();
  Object.assign(cam, homeView()); slide.x = slide.y = 0; fly = null; follow = 0; grab = null;
  $('cover').hidden = true;
  if (S.over >= 0) finish();
}
const homeView = () => ({ x: S.teams[ME].base.x - 1.25, y: S.teams[ME].base.y - 3.2 });
function layout() {
  const w = field.clientWidth, h = field.clientHeight, d = Math.min(window.devicePixelRatio || 1, 3);
  if (!w || !h || (w === W && h === H && d === DPR)) return;
  W = w; H = h; DPR = d;
  for (const c of [bg, fg]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
  map.width = map.height = Math.round(map.clientWidth * DPR);
  C = Math.min(W / 9.36, H / 8);
  Art.setScale(Math.ceil(C * DPR));
  land.clear(); painted = '';
}
function icons() {
  for (const c of document.querySelectorAll('[data-ic]')) { c.width = c.height = 192; Art.icon(c.getContext('2d'), c.dataset.ic, 192); }
}

/* ---------- 카메라 ---------- */
function moveCam(dt) {
  if (!grab && !fly) { cam.x += slide.x * dt; cam.y += slide.y * dt; const k = Math.exp(-dt * 5); slide.x *= k; slide.y *= k; }
  if (fly) {
    const k = 1 - Math.exp(-dt * 9);
    cam.x += (fly.x - cam.x) * k; cam.y += (fly.y - cam.y) * k;
    if (Math.hypot(fly.x - cam.x, fly.y - cam.y) < .02) fly = null;
  }
  /* 어둠을 밝히러 간 광부가 화면 끝에 다가가면 같이 움직인다 */
  const u = follow && S.units.find(n => n.id === follow), p = u && at.get(follow);
  if (follow && (!u || !u.to)) follow = 0;
  else if (p && !grab && !fly) {
    const hx = W / 2 / C, hy = H / 2 / C, dx = p.x - cam.x, dy = p.y - cam.y, k = 1 - Math.exp(-dt * 3);
    if (Math.abs(dx) < hx + 1 && Math.abs(dy) < hy + 1) { cam.x += (dx - clamp(dx, -hx * .4, hx * .4)) * k; cam.y += (dy - clamp(dy, -hy * .1, hy * .55)) * k; }
  }
  const hx = Math.min(W / 2 / C, N / 2), hy = Math.min(H / 2 / C, N / 2);
  cam.x = clamp(cam.x, hx - .5, N - .5 - hx); cam.y = clamp(cam.y, hy - .5, N - .5 - hy);
  X0 = Math.round((W / 2 - cam.x * C) * DPR) / DPR; Y0 = Math.round((H / 2 - cam.y * C) * DPR) / DPR;
}
const jump = (x, y) => { fly = { x, y }; follow = 0; slide.x = slide.y = 0; };
const onScreen = (p, pad) => Math.abs(p.x - cam.x) < W / 2 / C + pad && Math.abs(p.y - cam.y) < H / 2 / C + pad;

/* ---------- 안개 ---------- */
/* soft는 본 칸을 둥글게 번지게 한 것, known은 그것을 천천히 따라가는 밝기 */
const soft = new Float32Array(N * N), known = new Float32Array(N * N), opened = new Uint8Array(ROWS * ROWS), FR = 3;
const rough = new Float32Array(N * FR * N * FR);
for (let j = 0; j < N * FR; j++) for (let i = 0; i < N * FR; i++) rough[j * N * FR + i] = World.noise(i / 5, j / 5, 71) + World.noise(i / 2.2, j / 2.2, 72) * .4 - .7;
let mist = null, dots = null;
function spread() {
  const s = S.teams[ME].seen, px = (x, y) => s[World.cell(x, y)];
  opened.fill(0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    soft[y * N + x] = (px(x, y) * 4 + (px(x - 1, y) + px(x + 1, y) + px(x, y - 1) + px(x, y + 1)) * 2 + px(x - 1, y - 1) + px(x + 1, y - 1) + px(x - 1, y + 1) + px(x + 1, y + 1)) / 16;
    if (soft[y * N + x]) opened[Math.floor(y / SEC) * ROWS + Math.floor(x / SEC)] = 1;
  }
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
        const dx = x - e.x, dy = (y - e.y) / FLAT, d = dx * dx + dy * dy, far = e.r + .5;
        if (d < far * far) see = Math.max(see, (e.r + r * .8 - Math.sqrt(d)) / 1.5);
      }
      dots.data[(j * w + i) * 4 + 3] = 255 * (1 - ease(been) * .46) * (1 - ease(clamp(see, 0, 1)));
    }
  }
  mist.getContext('2d').putImageData(dots, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(mist, x0 - .5, y0 - .5, w / FR, h / FR);
}

/* ---------- 땅. 화면 한 장씩 그려 두고 움직일 때 이어 붙인다 ---------- */
const land = new Map(), PAD = .06;
let painted = '';
function plot(k) {
  const sx = k % ROWS, sy = (k - sx) / ROWS, size = SEC + PAD * 2, px = Math.ceil(size * C * Math.min(DPR, 2)), c = sheet(px, px), x = c.getContext('2d', { alpha: false });
  x.scale(px / size, px / size); x.translate(-(sx * SEC - .5 - PAD), -(sy * SEC - .5 - PAD));
  Art.ground(x, sx, sy, PAD);
  land.set(k, c);
}
function ground() {
  const sec = v => clamp(Math.floor((v + .5) / SEC), 0, ROWS - 1), hx = W / 2 / C, hy = H / 2 / C, need = [], soon = [];
  const l = sec(cam.x - hx), r = sec(cam.x + hx), t = sec(cam.y - hy), b = sec(cam.y + hy);
  for (let y = Math.max(0, t - 1); y <= Math.min(ROWS - 1, b + 1); y++) for (let x = Math.max(0, l - 1); x <= Math.min(ROWS - 1, r + 1); x++) {
    const k = y * ROWS + x;
    if (opened[k]) (x >= l && x <= r && y >= t && y <= b ? need : soon).push(k);
  }
  const miss = need.filter(k => !land.has(k));
  miss.forEach(plot);
  /* 곧 보일 옆 화면은 한가할 때 한 장씩 미리 그린다 */
  const next = soon.find(k => !land.has(k));
  if (!miss.length && next !== undefined) plot(next);
  if (land.size > 24) for (const k of land.keys()) if (!need.includes(k) && !soon.includes(k)) { land.delete(k); break; }
  const now = X0 + '|' + Y0 + '|' + need;
  if (now === painted) return;
  painted = now;
  b2.setTransform(DPR, 0, 0, DPR, 0, 0); b2.fillStyle = DARK; b2.fillRect(0, 0, W, H);
  for (const k of need) { const x = k % ROWS, y = (k - x) / ROWS, s = (SEC + PAD * 2) * C; b2.drawImage(land.get(k), X0 + (x * SEC - .5 - PAD) * C, Y0 + (y * SEC - .5 - PAD) * C, s, s); }
}

/* ---------- 입력. 끌면 화면이 움직이고, 짧게 누르면 명령이다 ---------- */
const order = c => { if (S.over < 0 && !paused) cmds.push(Object.assign({ team: ME }, c)); };
$('train').addEventListener('click', () => order({ k: 'train' }));
$('up').addEventListener('click', () => order({ k: 'upgrade' }));
fg.addEventListener('pointerdown', e => {
  if (grab) return;
  grab = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, lx: e.clientX, ly: e.clientY, t: e.timeStamp };
  slide.x = slide.y = 0; fly = null;
  try { fg.setPointerCapture(e.pointerId); } catch (_) { /* 손가락이 이미 떨어진 경우 */ }
});
fg.addEventListener('pointermove', e => {
  if (!grab || e.pointerId !== grab.id) return;
  const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
  if (!grab.moved && Math.hypot(dx, dy) > 9) { grab.moved = true; follow = 0; }
  if (!grab.moved) return;
  cam.x = grab.cx - dx / C; cam.y = grab.cy - dy / C;
  const dt = Math.max(.004, (e.timeStamp - grab.t) / 1000), k = Math.min(1, dt * 18);
  slide.x = lerp(slide.x, -(e.clientX - grab.lx) / C / dt, k); slide.y = lerp(slide.y, -(e.clientY - grab.ly) / C / dt, k);
  grab.lx = e.clientX; grab.ly = e.clientY; grab.t = e.timeStamp;
});
const drop = e => {
  if (!grab || e.pointerId !== grab.id) return;
  const tapped = !grab.moved && e.type === 'pointerup';
  if (!grab.moved || e.timeStamp - grab.t > 90) slide.x = slide.y = 0;
  grab = null;
  if (tapped) { const r = fg.getBoundingClientRect(); tap((e.clientX - r.left - X0) / C, (e.clientY - r.top - Y0) / C); }
};
for (const k of ['pointerup', 'pointercancel']) fg.addEventListener(k, drop);
fg.addEventListener('wheel', e => { e.preventDefault(); fly = null; follow = 0; cam.x += e.deltaX / C; cam.y += e.deltaY / C; }, { passive: false });
const look = e => { const r = map.getBoundingClientRect(); jump(clamp((e.clientX - r.left) / r.width, 0, 1) * N - .5, clamp((e.clientY - r.top) / r.height, 0, 1) * N - .5); };
map.addEventListener('pointerdown', e => { try { map.setPointerCapture(e.pointerId); } catch (_) { /* 위와 같음 */ } look(e); });
map.addEventListener('pointermove', e => { if (e.buttons) look(e); });
$('home').addEventListener('click', () => { const h = homeView(); jump(h.x, h.y); });

function tap(x, y) {
  if (S.over >= 0 || paused) return;
  const near = (px, py, rx, ry) => Math.hypot((x - px) / rx, (y - py) / ry), my = S.teams[ME].base, foe = S.teams[FOE].base;
  let hit = null, best = 1;
  const test = (score, act) => { if (score < best) { best = score; hit = act; } };
  for (const o of S.ores) {
    if (!Sim.seen(S, ME, o)) continue;
    const act = o.k === 'iron' && o.side !== ME ? () => say('적 진영의 철은 아직 못 캔다', 'warn') : () => send(o.id);
    test(o.big ? near(o.x, o.y - .8, 2.9, 2.6) : o.k === 'coal' ? near(o.x, o.y - .8, 2.2, 2.2) : near(o.x, o.y - .3, 1, 1), act);
    if (o.k !== 'iron' || o.id === 0) test(near(TAG[o.id].x, TAG[o.id].y, 1, .6), act);
  }
  test(near(my.x, my.y - .7, 2.2, 2), () => order({ k: 'train' }));
  if (Sim.seen(S, ME, foe)) test(near(foe.x, foe.y - .7, 2.2, 2), () => say('적 기지는 아직 칠 수 없다', 'warn'));
  if (hit) hit();
  else if (Sim.reach(x - my.x, y - my.y) < R.sight.base - .8) say('어두운 곳을 눌러라. 광부가 밝히러 간다');
  else order({ k: 'scout', x, y });
}
function send(id) {
  for (const o of S.ores) if (o.amt > 0 && Sim.kin(o, S.ores[id])) fx.push({ k: 'ring', x: o.x, y: o.y + .2, r: o.big ? 3 : o.k === 'coal' ? 2.5 : .95, t: 0, life: .45 });
  order({ k: 'send', ore: id });
}
$('pause').addEventListener('click', () => {
  if (S.over >= 0) return;
  paused = true;
  cover('멈춤', '적보다 먼저\n' + R.goal + '을 모으면 이긴다.', '계속하기', true);
});
$('go').addEventListener('click', () => { if (S.over >= 0) begin(); else { paused = false; $('cover').hidden = true; } });
$('again').addEventListener('click', () => begin());
function cover(title, msg, go, again) {
  $('ttl').textContent = title; $('msg').textContent = msg; $('go').textContent = go;
  $('again').hidden = !again; $('cover').hidden = false; $('go').focus({ preventScroll: true });
}
function finish() {
  const s = Math.round(S.tick / R.tps), time = (s >= 60 ? Math.floor(s / 60) + '분 ' : '') + s % 60 + '초';
  const t = S.teams[ME], tip = !t.got.coal ? '석탄을 찾아 공장을 돌려라.' : !t.found[HILL] ? '가운데서 금을 찾아라.' : !t.lvl ? '금으로 곡괭이를 강화해라.' : '광부를 더 많이 뽑아라.';
  if (S.over === ME) cover('승리', time + ' 만에\n' + R.goal + '을 모았다.', '한 판 더', false);
  else cover('패배', '적이 먼저 ' + R.goal + '을 모았다.\n' + tip, '다시 하기', false);
}

/* ---------- 규칙에서 온 일들을 연출로 ---------- */
const SAY = { poor: '철이 모자란다', noGold: '금이 모자란다', best: '더 강화할 수 없다', cap: '광부는 ' + R.cap + '명까지다', queueFull: '한 번에 ' + R.queueMax + '명까지 예약한다', full: '거기는 자리가 다 찼다', nobody: '보낼 광부가 없다', empty: '다 캐서 남은 것이 없다' };
const TIMES = ['', '', '두', '세', '네'];
function say(text, cls) { toast = { text, cls, until: clock + (cls === 'now' ? 2.6 : 1.8) }; }
function handle(e) {
  const mine = e.team === ME;
  if (e.k === 'drop') {
    const b = S.teams[e.team].base;
    if (!lit(e.x, e.y) || !lit(b.x, b.y - 2)) return;
    fx.push({ k: 'throw', team: e.team, kind: e.kind, hot: e.hot, n: e.n, x: e.x, y: e.y, bx: b.x - .2, by: b.y - .5, t: 0, life: .34 });
  } else if (e.k === 'born') {
    if (lit(e.x, e.y)) { puff(e.x, e.y, 7); bounce[e.team] = 1; }
  } else if (e.k === 'sent' && mine) fx.push({ k: 'mark', unit: e.unit, t: 0, life: 1 });
  else if (e.k === 'scouted' && mine) { follow = e.unit; fx.push({ k: 'ring', x: e.x, y: e.y, r: .9, t: 0, life: .5 }); }
  else if (e.k === 'found' && mine) {
    const p = S.ores[e.ore];
    if (p.k === 'iron') return;
    say(p.k === 'coal' ? '석탄을 찾았다!' : p.big ? '금광을 찾았다!' : '숨은 금맥을 찾았다!', 'now');
    for (let i = 0; i < 3; i++) fx.push({ k: 'ring', x: p.x, y: p.y, r: p.big || p.k === 'coal' ? 3.2 : 1.6, t: -i * .22, life: .8 });
  } else if (e.k === 'run' && mine) {
    if (ranAt < 0) { say('공장이 돈다! 이제 두 배로 들어온다', 'now'); bounce[ME] = 1; }
    ranAt = clock;
  } else if (e.k === 'stop' && mine) {
    if (clock - ranAt > 12) say('석탄이 떨어져 공장이 멈췄다', 'warn');
    ranAt = Math.max(ranAt, 0);
  } else if (e.k === 'upgraded' && mine) {
    say('이제 한 번에 ' + TIMES[e.lvl + 1] + ' 배로 캔다', 'now');
    for (const u of Sim.myUnits(S, ME)) fx.push({ k: 'star', unit: u.id, t: -u.id % 5 * .05, life: .8 });
  } else if (e.k === 'gone') { const o = S.ores[e.ore]; if (lit(o.x, o.y)) for (let i = 0; i < 12; i++) chip(o.x, o.y - .2, o.k); }
  else if (e.k === 'over') finish();
  else if (SAY[e.k] && mine) say(SAY[e.k], 'warn');
}
function puff(x, y, n) { for (let i = 0; i < n; i++) { const a = i / n * 7; fx.push({ k: 'dust', x, y, vx: Math.cos(a) * .9, vy: Math.sin(a) * .5, t: 0, life: .45 }); } }
function chip(x, y, kind) { fx.push({ k: 'chip', x, y, z: 0, vx: (Math.random() - .5) * 2.2, vy: (Math.random() - .3) * .7, vz: 1.6 + Math.random() * 1.4, r: Math.random() * 6, kind, t: 0, life: .5 }); }

/* ---------- 그리기 ---------- */
const oval = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); };
const shape = (pts, fill, w) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.lineJoin = 'round'; if (w) { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); } g.fillStyle = fill; g.fill(); };
const pillBox = (x, y, w, h, col) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, h / 2); else g.rect(x, y, w, h); g.fillStyle = col; g.fill(); };
function label(x, y, str, px, color, edge) {
  g.save(); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.font = px + 'px Jua,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (edge) { g.strokeStyle = edge; g.lineWidth = px * .24; g.strokeText(str, X0 + x * C, Y0 + y * C); }
  g.fillStyle = color; g.fillText(str, X0 + x * C, Y0 + y * C);
  g.restore();
}
const pics = {};
function pic(name) {
  if (!pics[name]) Art.icon((pics[name] = sheet(96, 96)).getContext('2d'), name, 96);
  return pics[name];
}
/* 캐는 곳마다 내 광부가 몇 명 붙었는지 */
function pill(id) {
  const { x, y } = TAG[id];
  if (!S.teams[ME].found[id] || !onScreen(TAG[id], 2)) return;
  const i = Sim.crew(S, ME, id);
  if (!i.max) return;
  const px = clamp(C * .36, 13, 21), w = px * 4.3 / C, h = px * 1.5 / C;
  pillBox(x - w / 2, y - h / 2, w, h, 'rgba(27,37,41,.88)');
  g.drawImage(pic('cap'), x - w / 2 + h * .12, y - h * .47, h * .92, h * .92);
  label(x + h * .46, y + px * .05 / C, i.used + ' / ' + i.max, px, i.used >= i.max ? '#e6c67c' : '#fff');
}
/* 석탄이 없어 멈춘 공장 위에 뜨는 풍선 */
function hungry() {
  const t = S.teams[ME];
  if (t.have.coal || heat[ME] > .3 || !S.ores.some(o => o.k === 'coal' && t.found[o.id]) || !onScreen(t.base, 5)) return;
  const x = t.base.x + .12, y = t.base.y - 3.7 - (calm ? 0 : Math.abs(Math.sin(clock * 2.6)) * .12), r = .5;
  shape([[x - .16, y + r * .8], [x + .16, y + r * .8], [x, y + r + .24]], CREAM, .16);
  oval(x, y, r, r); g.strokeStyle = INK; g.lineWidth = .16; g.stroke(); g.fillStyle = CREAM; g.fill();
  shape([[x - .14, y + r * .8], [x + .14, y + r * .8], [x, y + r + .2]], CREAM);
  g.drawImage(pic('coal'), x - .37, y - .4, .74, .74);
}
/* 곡괭이질. 천천히 들고(0) 빠르게 내려친다(11) */
const swing = k => k < .5 ? 11 * (1 - ease(k / .5)) : k < .66 ? 0 : k < .82 ? 11 * Math.pow((k - .66) / .16, 1.6) : 11;
function drawUnit(u, x, y, dt, a) {
  let v = view.get(u.id);
  if (!v) view.set(u.id, v = { ph: u.id * 3, x, y, ox: 0, oy: 0, hits: 0, st: '' });
  const dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy), before = prev.get(u.id), going = u.st !== 'mine' && u.st !== 'drop' && before && Math.hypot(u.x - before.x, u.y - before.y) > .01;
  v.x = x; v.y = y; v.ph += Math.min(d, .3) * 7.4;
  /* 갈 때와 올 때 서로 비켜 걷는다 */
  const lane = going && d > 0 ? (u.st === 'back' ? -.2 : .2) / d : 0, k = 1 - Math.exp(-dt * 5);
  v.ox = lerp(v.ox, -dy * lane, k); v.oy = lerp(v.oy, dx * lane * .6, k);
  if (v.st !== u.st) { v.st = u.st; v.hits = 0; }
  let pose = u.load ? u.kind : u.st === 'mine' ? 'mine' : going ? 'walk' : 'idle', f = v.ph;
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
function drawFx(f, dt, under) {
  if ((f.k === 'dust') !== under) return;
  f.t += dt;
  if (f.t < 0) return;
  const k = clamp(f.t / f.life, 0, 1);
  if (f.k === 'ring') {
    oval(f.x, f.y, f.r * (.6 + .5 * k), f.r * (.6 + .5 * k) * .6);
    g.globalAlpha = 1 - k; g.strokeStyle = CREAM; g.lineWidth = .07; g.stroke();
  } else if (f.k === 'dust') {
    g.globalAlpha = .75 * (1 - k); oval(f.x + f.vx * k * .55, f.y - .05 + f.vy * k * .55, .13 * (1 - k * .5), .1 * (1 - k * .5)); g.fillStyle = CREAM; g.fill();
  } else if (f.k === 'chip') {
    f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= 9 * dt; f.z = Math.max(0, f.z + f.vz * dt);
    const s = .065 * (1 - k * .5);
    g.save(); g.translate(f.x, f.y - f.z); g.rotate(f.r + f.t * 9); shape([[-s, s * .7], [0, -s * 1.1], [s, s * .7]], Art.STUFF[f.kind].a, .035); g.restore();
  } else if (f.k === 'throw') {
    const c = Art.STUFF[f.kind], s = f.kind === 'gold' ? .2 : .15;
    g.save(); g.translate(lerp(f.x, f.bx, k), lerp(f.y - .7, f.by, k) - Math.sin(k * Math.PI) * .6); g.rotate(k * 5);
    shape([[-s, s * .6], [-s * .6, -s * .7], [s * .3, -s], [s, -s * .1], [s * .7, s * .8]], c.a, .06); g.restore();
    if (k >= 1) {
      bounce[f.team] = 1;
      fx.push({ k: 'plus', x: f.bx + [-.7, .6, -.1, 1.1, -1.2][plus++ % 5], y: f.by - 1.5, n: f.n, kind: f.kind, hot: f.hot, t: 0, life: .95 });
    }
  } else if (f.k === 'plus') {
    g.globalAlpha = k > .6 ? (1 - k) / .4 : 1;
    label(f.x, f.y - k * .7, '+' + f.n, clamp(C * (f.kind === 'gold' ? .56 : f.hot ? .5 : .42), 14, 34), f.kind === 'gold' ? '#f0d48a' : f.kind === 'coal' ? '#b9bcc6' : '#f4f1e6', INK);
  } else if (f.k === 'star') {
    const v = view.get(f.unit), r = Math.sin(Math.min(1, k * 1.3) * Math.PI) * .42, p = [];
    if (!v || r < .02) return;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + k * 1.2, q = i % 2 ? r * .3 : r; p.push([v.x + v.ox + Math.cos(a) * q, v.y + v.oy - 1.5 - k * .3 + Math.sin(a) * q]); }
    shape(p, '#ffe39a', .07);
  } else if (f.k === 'mark') {
    const u = S.units.find(n => n.id === f.unit), v = u && view.get(u.id);
    if (!u || !v || u.ore < 0) return;
    const s = S.ores[u.ore].slots[u.slot], x = v.x + v.ox, y = v.y + v.oy;
    g.globalAlpha = 1 - k * k; path(x, y, s.x, s.y); arrow(x, y - 1.25 - Math.abs(Math.sin(f.t * 7)) * .1, .17, CREAM);
  }
  g.globalAlpha = 1;
}
function path(x, y, x2, y2) {
  g.setLineDash([.18, .16]); g.lineDashOffset = -clock * 1.2; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(x, y - .1); g.lineTo(x2, y2 - .1); g.strokeStyle = 'rgba(239,230,208,.7)'; g.lineWidth = .06; g.stroke(); g.setLineDash([]);
}
const arrow = (x, y, s, c, down) => shape([[x - s, y - s * (down || 1)], [x + s, y - s * (down || 1)], [x, y]], c, .09);
const scatter = (x, y, s) => (World.hash(x, y, s) - .5) * .8;

function draw(a, dt) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H);
  g.translate(X0, Y0); g.scale(C, C);
  for (const f of fx) drawFx(f, dt, true);
  const list = [], saw = p => known[World.cell(p.x, p.y)] > .02, time = calm ? 0 : clock;
  const x0 = Math.max(0, Math.floor(cam.x - W / 2 / C) - 1), x1 = Math.min(E, Math.ceil(cam.x + W / 2 / C) + 1), y0 = Math.max(0, Math.floor(cam.y - H / 2 / C) - 1), y1 = Math.min(E, Math.ceil(cam.y + H / 2 / C) + 3);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const c = y * N + x, k = T[c];
    if ((k !== World.TREE && k !== World.ROCK) || known[c] < .02) continue;
    const px = x + scatter(x, y, 51), py = y + scatter(x, y, 52) + .2, p = World.hash(x, y, 53), q = World.hash(x, y, 54);
    list.push([py, () => (k === World.TREE ? Art.tree : Art.rock)(g, px, py, p, q)]);
  }
  World.HOUSES.forEach((h, i) => { if (onScreen(h, 4) && saw(h)) list.push([h.y + .3, () => Art.house(g, h.x, h.y, h.k, i * 5 + 1, time + i)]); });
  S.teams.forEach((t, i) => {
    bounce[i] = Math.max(0, bounce[i] - dt * 4);
    if (i === ME || lit(t.base.x, t.base.y)) heat[i] += ((t.have.coal ? 1 : 0) - heat[i]) * (1 - Math.exp(-dt * (t.have.coal ? 4 : 1.2)));
    if (!calm) gear[i] += dt * 1.5 * heat[i];
    if (onScreen(t.base, 5) && saw(t.base)) list.push([t.base.y + .3, () => Art.base(g, t.base.x, t.base.y, i, { time, turn: gear[i], heat: heat[i], bounce: Math.sin(bounce[i] * Math.PI) })]);
  });
  World.BRIDGES.forEach((b, i) => { if (onScreen(b, 4) && saw(b)) for (const k of [0, 1]) list.push([Art.railY(i, k), () => Art.rail(g, i, k)]); });
  const dug = new Set(S.units.filter(u => u.st === 'mine').map(u => u.ore));
  S.ores.forEach((o, i) => {
    shake[i] = Math.max(0, shake[i] - dt * 6);
    /* 안개 속 광물은 마지막으로 본 만큼만 보인다 */
    if (lit(o.x, o.y)) shown.ore[i] = o.amt;
    if (!onScreen(o, 5) || !saw(o)) return;
    spin[i] += ((dug.has(i) && !calm ? 1 : 0) - spin[i]) * (1 - Math.exp(-dt * 2)); wheel[i] += dt * 1.8 * spin[i];
    const x = o.x + Math.sin(shake[i] * 14) * shake[i] * .025, left = shown.ore[i] / o.max;
    list.push([o.y + .2, () => o.big ? Art.hill(g, o.x, o.y, left, time) : o.k === 'coal' ? Art.mine(g, o.x, o.y, left, { turn: wheel[i] }) : Art.ore(g, x, o.y, left, o.k, time)]);
  });
  for (const u of S.units) { const p = at.get(u.id); if (onScreen(p, 2) && (u.team === ME || lit(p.x, p.y))) list.push([p.y, () => drawUnit(u, p.x, p.y, dt, a)]); }
  list.sort((p, q) => p[0] - q[0]);
  for (const it of list) it[1]();
  fog(dt);

  const t = S.teams[ME];
  if (t.queue) {
    const x = t.base.x - .8, y = t.base.y + 1.75, k = clamp(t.prog + a / R.tps / R.trainSec * (t.have.coal ? R.boost : 1), 0, 1);
    pillBox(x - .05, y - .12, 1.7, .24, INK); pillBox(x, y - .07, Math.max(.14, 1.6 * k), .14, '#8fb0d6');
  }
  for (const u of S.units) if (u.team === ME && u.to) {
    const p = at.get(u.id), v = view.get(u.id) || { ox: 0, oy: 0 };
    if (u.st === 'scout') { path(p.x + v.ox, p.y + v.oy, u.to.x, u.to.y); Art.mark(g, u.to.x, u.to.y, time); }
    arrow(p.x + v.ox, p.y + v.oy - 1.25 - (calm ? 0 : Math.abs(Math.sin(clock * 4)) * .1), .17, '#dcb65c');
  }
  hungry();
  SITES.forEach((p, i) => { if (p.k !== 'iron' || !i) pill(i); });
  for (const f of fx.slice()) drawFx(f, dt, false);
  fx = fx.filter(f => f.t < f.life);
  const to = goal(step());
  if (to && !grab) signpost(to);
}
/* 화면 가장자리에서 찾아갈 쪽을 가리킨다. 그 자리가 화면에 들어오면 바로 짚는다 */
function signpost(p) {
  const dx = p.x - cam.x, dy = p.y - cam.y, hx = W / 2 / C - .8, hy = H / 2 / C - 1.1, far = Math.max(Math.abs(dx) / hx, Math.abs(dy) / hy), hop = calm ? 0 : Math.abs(Math.sin(clock * 3.2)) * .22;
  g.save();
  if (far > 1) { g.translate(cam.x + dx / far, cam.y + dy / far); g.rotate(Math.atan2(dy, dx) + Math.PI / 2); } else { g.translate(p.x, p.y - .3); g.rotate(Math.PI); g.translate(0, .2); }
  g.translate(0, -hop + .2); shape([[-.36, .3], [0, -.1], [.36, .3], [.14, .3], [.14, .72], [-.14, .72], [-.14, .3]], '#dcb65c', .11); g.restore();
}

/* ---------- 작은 지도 ---------- */
const mini = sheet(N, N), tiny = new ImageData(N, N), COLORS = [[176, 184, 138], [107, 129, 80], [150, 140, 122], [140, 168, 164], [150, 96, 78]];
let miniAt = 0;
function drawMap() {
  if (!map.width) return;
  if (clock >= miniAt || paused) {
    miniAt = clock + .15;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, k = known[i], c = World.roadD[i] < .8 && !T[i] ? [214, 200, 164] : COLORS[T[i]], b = k < .1 ? 0 : lit(x, y) ? 1 : .52;
      for (let n = 0; n < 3; n++) tiny.data[i * 4 + n] = b ? c[n] * b : 11 + n * 3;
      tiny.data[i * 4 + 3] = 255;
    }
    mini.getContext('2d').putImageData(tiny, 0, 0);
  }
  const s = map.width / N, dotAt = (p, r, col) => { m2.beginPath(); m2.arc((p.x + .5) * s, (p.y + .5) * s, r * s, 0, 7); m2.fillStyle = col; m2.fill(); };
  m2.imageSmoothingEnabled = false; m2.drawImage(mini, 0, 0, map.width, map.width);
  m2.fillStyle = 'rgba(255,255,255,.09)';
  for (let i = 1; i < ROWS; i++) { m2.fillRect(i * SEC * s, 0, DPR, map.width); m2.fillRect(0, i * SEC * s, map.width, DPR); }
  for (const o of S.ores) if (Sim.seen(S, ME, o) && shown.ore[o.id] > 0) { const r = o.big ? 2.6 : o.k === 'coal' ? 1.9 : 1.3; if (o.k !== 'iron') dotAt(o, r + .7, o.k === 'coal' ? '#e4ddca' : INK); dotAt(o, r, { iron: '#9cc0d0', coal: '#33363d', gold: '#dcb65c' }[o.k]); }
  S.teams.forEach((t, i) => {
    if (i !== ME && !Sim.seen(S, ME, t.base)) return;
    m2.fillStyle = INK; m2.fillRect((t.base.x - 2.6) * s, (t.base.y - 2.6) * s, 6.2 * s, 6.2 * s); m2.fillStyle = i ? '#c9604e' : '#6f95cc'; m2.fillRect((t.base.x - 1.8) * s, (t.base.y - 1.8) * s, 4.6 * s, 4.6 * s);
  });
  for (const u of S.units) { const p = at.get(u.id); if (u.team === ME) dotAt(p, u.to ? 1.7 : 1, u.to ? '#ffe39a' : '#dbe7f7'); else if (lit(p.x, p.y)) dotAt(p, 1, '#f0937f'); }
  const to = goal(step());
  if (to) { m2.globalAlpha = calm ? 1 : .4 + .6 * Math.abs(Math.sin(clock * 3)); dotAt(to, 2.2, '#dcb65c'); m2.globalAlpha = 1; }
  m2.strokeStyle = '#fff'; m2.lineWidth = 1.5 * DPR; m2.strokeRect((cam.x + .5 - W / 2 / C) * s, (cam.y + .5 - H / 2 / C) * s, W / C * s, H / C * s);
}

/* ---------- 글자와 버튼 ---------- */
/* 처음 하는 사람에게 다음에 할 일 하나만 알려 준다. 재화도 이 차례로 하나씩 나온다 */
function step() {
  const t = S.teams[ME], n = Sim.myUnits(S, ME), away = n.some(u => u.to);
  if (S.over >= 0) return '';
  if (!t.trained && !t.queue && t.have.iron >= R.cost) return 'train';
  if (!t.found[PIT] && n.length >= 5) return away ? 'wait' : 'coal';
  if (t.got.coal && !t.found[HILL] && n.length >= 7) return away ? 'wait' : 'gold';
  if (!t.lvl && t.have.gold >= R.up[0]) return 'up';
  return '';
}
const goal = now => now === 'coal' ? SITES[PIT] : now === 'gold' ? SITES[HILL] : null;
const put = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const GUIDE = { train: '광부를 뽑아라. 알아서 철을 캔다', coal: '화살표 쪽 어둠을 눌러라. 석탄이 있다', gold: '화살표 쪽 어둠을 눌러라. 금이 있다', up: '금이 모였다. 곡괭이를 강화해라', wait: '광부가 어둠을 밝히고 있다' };
function advice(t, full) {
  const men = id => t.found[id] && S.ores[id].amt > 0 ? Sim.crew(S, ME, id).used : 9, up = R.up[t.lvl];
  return men(PIT) === 0 && !t.have.coal ? '탄광을 눌러라. 석탄이 공장을 돌린다'
    : men(PIT) === 1 && !t.sent ? '탄광을 누를 때마다 한 명씩 간다'
    : t.got.gold && !t.lvl && t.have.gold < up ? '금 ' + up + '이 모이면 곡괭이를 강화한다'
    : men(HILL) < 3 && t.sent < 4 ? '금광을 누를 때마다 한 명씩 간다'
    : up && t.have.gold >= up ? '금이 모였다. 곡괭이를 더 강화해라'
    : t.have.iron >= R.cost * 2 && !full ? '철이 남는다. 광부를 더 뽑아라'
    : t.lvl && !S.ores.some(o => o.k === 'gold' && !o.big && t.found[o.id]) ? '어둠 속에 금맥이 더 숨어 있다'
    : '적보다 먼저 ' + R.goal + '을 모아라';
}
function hud(dt) {
  const t = S.teams[ME], n = Sim.myUnits(S, ME).length, now = step();
  for (const [i, bar, num] of [[ME, 'barMe', 'numMe'], [FOE, 'barFoe', 'numFoe']]) {
    const m = Math.min(S.teams[i].mined, R.goal);
    $(bar).style.width = (m / R.goal * 100).toFixed(1) + '%';
    put($(num), m + ' / ' + R.goal);
  }
  for (const k of KINDS) {
    const gap = t.have[k] - shown.have[k], e = $(k);
    shown.have[k] = Math.abs(gap) < .6 ? t.have[k] : shown.have[k] + gap * (1 - Math.exp(-dt * 14));
    put(e.lastElementChild, String(Math.round(shown.have[k])));
    e.className = !S.ores.some(o => o.k === k && t.found[o.id]) ? 'off' : k === 'coal' && ranAt >= 0 && !t.have.coal ? 'out' : '';
  }
  const poor = t.have.iron < R.cost, full = n + t.queue >= R.cap;
  put($('pop'), n + ' / ' + R.cap);
  $('train').className = (poor || full || t.queue >= R.queueMax ? 'no ' : '') + (poor ? 'poor ' : '') + (now === 'train' ? 'call' : '');
  [...$('queue').children].forEach((e, i) => {
    e.className = i < t.queue ? 'on' : '';
    e.style.setProperty('--p', i === 0 && t.queue ? t.prog.toFixed(3) : 0);
  });
  /* 금이 처음 들어오면 강화 버튼이 옆에 자라난다 */
  const up = R.up[t.lvl], can = up && t.have.gold >= up, two = t.got.gold > 0;
  $('acts').className = two ? 'two' : ''; $('up').disabled = !two;
  put($('upCost'), up ? String(up) : '최고'); put($('lvl'), t.lvl + ' / ' + R.up.length);
  $('up').className = (can ? '' : 'no ') + (up && !can ? 'poor ' : '') + (now === 'up' ? 'call' : '');
  $('upBar').style.setProperty('--p', up ? Math.min(1, t.have.gold / up).toFixed(3) : 1);
  $('home').hidden = onScreen(t.base, 0);
  if (toast && toast.until < clock) toast = null;
  const h = $('hint');
  put(h, toast ? toast.text : GUIDE[now] || advice(t, full));
  h.className = toast ? toast.cls || '' : now && now !== 'wait' ? 'now' : '';
}

/* ---------- 매 화면 ---------- */
function advance(dt) {
  acc += dt;
  while (acc >= 1 / R.tps) {
    acc -= 1 / R.tps;
    if (S.over >= 0) continue;
    prev = new Map(S.units.map(u => [u.id, { x: u.x, y: u.y }]));
    for (const e of Sim.step(S, cmds)) handle(e);
    cmds = [];
    if (S.tick % 4 === 0) spread();
  }
}
/* 규칙은 1초에 20번만 움직이므로 그 사이를 이어 준다 */
function between(a) {
  at = new Map(S.units.map(u => { const p = prev.get(u.id) || u; return [u.id, { x: lerp(p.x, u.x, a), y: lerp(p.y, u.y, a) }]; }));
  eyes = Sim.eyes(S, ME); let i = 1;
  for (const u of S.units) if (u.team === ME) Object.assign(eyes[i++], at.get(u.id));
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - (last || now)) / 1000, .1);
  last = now;
  layout();
  if (!W) return;
  if (!paused) { clock += dt; advance(dt); }
  const a = S.over >= 0 ? 1 : acc * R.tps;
  between(a); moveCam(dt); ground();
  draw(a, paused ? 0 : dt); drawMap();
  hud(dt);
}

$('cost').textContent = R.cost;
$('train').setAttribute('aria-label', '광부 뽑기. 철 ' + R.cost);
icons();
/* 글꼴은 쓰는 글자만 나눠 받는다. 게임 중에 글자가 바뀌어 보이지 않게 미리 받아 둔다 */
if (document.fonts) document.fonts.load('17px Jua', [begin, tap, handle, hud, advice, finish, cover, pill].join('') + JSON.stringify([SAY, TIMES, GUIDE])).catch(() => {});
const boot = saved => {
  eyes = [];
  begin(saved && saved.v === R.version && saved.units ? saved : null);
  between(1);
  requestAnimationFrame(frame);
};
/* 새 버전이 올라와 페이지가 다시 열려도 하던 판을 이어 간다 */
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S);
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
window.RTS = { get S() { return S; }, cam, advance, order, begin, jump, pause(v) { paused = v; }, at(x, y) { const r = fg.getBoundingClientRect(); return [r.left + X0 + x * C, r.top + Y0 + y * C]; } };
})();
