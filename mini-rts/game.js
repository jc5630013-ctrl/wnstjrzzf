/* 화면, 입력, 연출. 규칙은 sim.js, 그림은 art.js에 있다. */
(function () {
'use strict';
const { R, HOME, MID } = Sim, ME = 0, FOE = 1;
const $ = id => document.getElementById(id);
const field = $('field'), bg = $('bg'), fg = $('fg'), g = fg.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* 광물밭 옆 인원 표시 자리. 광부가 다니지 않는 곳에 둔다 */
const TAG = { mid: { x: 6.6, y: 4 }, home: { x: .72, y: 4.66 } };

let S, cmds, prev, view, fx, bounce, shake, paused, acc, last, clock, toast, shown;
let plus = 0, W = 0, H = 0, C = 40, OX = 0, OY = 0, DPR = 1;

/* ---------- 시작과 배치 ---------- */
function begin(state) {
  S = state || Sim.newGame();
  cmds = []; prev = new Map(); view = new Map(); fx = [];
  bounce = [0, 0]; shake = S.ores.map(() => 0);
  paused = false; acc = 0; last = 0; clock = 0; toast = null;
  shown = { money: S.teams[ME].money };
  $('cover').hidden = true;
  if (S.over >= 0) finish();
}
function layout() {
  const w = field.clientWidth, h = field.clientHeight, d = Math.min(window.devicePixelRatio || 1, 3);
  if (!w || !h || (w === W && h === H && d === DPR)) return;
  W = w; H = h; DPR = d;
  for (const c of [bg, fg]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
  /* 세로는 -1.55(광물을 든 맨 위 광부의 머리)부터 9.2(섬 밑동)까지 보여야 한다 */
  C = Math.min(W / 9.36, H / 10.75);
  OX = W / 2 - 4 * C;
  OY = (H - 10.75 * C) / 2 + 1.55 * C;
  Art.setScale(Math.ceil(C * DPR * 1.2));
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  Art.ground(b, W, H, OX, OY, C);
}
function icons() {
  Art.setScale(216);
  for (const c of document.querySelectorAll('[data-ic]')) {
    const px = 216, k = c.getContext('2d'), draw = c.dataset.ic;
    c.width = c.height = px;
    k.translate(px / 2, 0);
    if (draw === 'ore') { k.translate(0, px * .8); k.scale(px * .92, px * .92); Art.ore(k, false, 1); }
    else if (draw === 'helmet') { k.translate(0, px * 1.62); k.scale(px * 1.36, px * 1.36); Art.helmet(k, Art.TEAM[ME]); }
    else { k.translate(-px * .04, px * .97); k.scale(px * .92, px * .92); Art.miner(k, { team: ME, face: 1, ph: 0, move: 0, pose: 'idle', time: 0 }); }
  }
}

/* ---------- 입력 ---------- */
const order = c => { if (S.over < 0 && !paused) cmds.push(Object.assign({ team: ME }, c)); };
$('train').addEventListener('click', () => order({ k: 'train' }));
fg.addEventListener('pointerdown', e => {
  const r = fg.getBoundingClientRect(), x = (e.clientX - r.left - OX) / C, y = (e.clientY - r.top - OY) / C;
  const near = (p, rx, ry) => Math.hypot((x - p.x) / rx, (y - p.y) / ry);
  let hit = null, best = 1;
  const test = (score, act) => { if (score < best) { best = score; hit = act; } };
  for (const o of S.ores) {
    if (o.gold) test(near(o, 2.1, 1.6), () => send(MID));
    else test(near({ x: o.x, y: o.y - .2 }, .95, .95), () => o.home === ME ? send(HOME) : say('적 진영의 광물은 아직 못 캔다', 'warn'));
  }
  for (const f of [MID, HOME]) test(near(TAG[f], .9, .55), () => send(f));
  test(near(S.teams[ME].base, 1.6, 1.3), () => order({ k: 'train' }));
  if (hit) hit();
});
function send(f) {
  for (const o of S.ores) if (o.amt > 0 && Sim.inField(o, ME, f)) fx.push({ k: 'ring', x: o.x, y: o.y + .1, r: o.gold ? 1.7 : .75, t: 0, life: .45 });
  order({ k: 'send', field: f });
}
$('pause').addEventListener('click', () => {
  if (S.over >= 0) return;
  paused = true;
  cover('멈춤', '적보다 먼저\n광물 ' + R.goal + '을 캐면 이긴다.', '계속하기', true);
});
$('go').addEventListener('click', () => { if (S.over >= 0) begin(); else { paused = false; $('cover').hidden = true; } });
$('again').addEventListener('click', () => begin());
function cover(title, msg, go, again) {
  $('ttl').textContent = title; $('msg').textContent = msg; $('go').textContent = go;
  $('again').hidden = !again; $('cover').hidden = false; $('go').focus({ preventScroll: true });
}
function finish() {
  const s = Math.round(S.tick / R.tps), time = (s >= 60 ? Math.floor(s / 60) + '분 ' : '') + s % 60 + '초';
  if (S.over === ME) cover('승리', time + ' 만에\n광물 ' + R.goal + '을 캤다.', '한 판 더', false);
  else cover('패배', '적이 먼저 ' + R.goal + '을 캤다.\n광부를 더 많이 뽑아라.', '다시 하기', false);
}

/* ---------- 규칙에서 온 일들을 연출로 ---------- */
const SAY = { poor: '광물이 모자란다', cap: '광부는 ' + R.cap + '명까지다', queueFull: '한 번에 ' + R.queueMax + '명까지 예약한다', full: '그 광물은 자리가 다 찼다', nobody: '보낼 광부가 없다', empty: '광물이 바닥났다' };
function say(text, cls) { toast = { text, cls, until: clock + 1.6 }; }
function handle(e) {
  if (e.k === 'drop') {
    const b = S.teams[e.team].base;
    fx.push({ k: 'throw', team: e.team, gold: e.gold, n: e.n, x: e.x, y: e.y, bx: b.x, by: b.y - .35, t: 0, life: .34 });
  } else if (e.k === 'born') {
    puff(e.x, e.y, 7); bounce[e.team] = 1;
  } else if (e.k === 'sent' && e.team === ME) {
    fx.push({ k: 'mark', unit: e.unit, t: 0, life: 1 });
  } else if (e.k === 'gone') {
    const o = S.ores[e.ore]; for (let i = 0; i < 12; i++) chip(o.x, o.y - .2, o.gold);
  } else if (e.k === 'over') finish();
  else if (SAY[e.k] && e.team === ME) say(SAY[e.k], 'warn');
}
function puff(x, y, n) { for (let i = 0; i < n; i++) { const a = i / n * 7; fx.push({ k: 'dust', x, y, vx: Math.cos(a) * .9, vy: Math.sin(a) * .5, t: 0, life: .45 }); } }
function chip(x, y, gold) { fx.push({ k: 'chip', x, y, z: 0, vx: (Math.random() - .5) * 2.2, vy: (Math.random() - .3) * .7, vz: 1.6 + Math.random() * 1.4, r: Math.random() * 6, gold, t: 0, life: .5 }); }

/* ---------- 그리기 ---------- */
function label(x, y, str, px, color, edge) {
  g.save(); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.font = px + 'px Jua,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (edge) { g.strokeStyle = edge; g.lineWidth = px * .24; g.strokeText(str, OX + x * C, OY + y * C); }
  g.fillStyle = color; g.fillText(str, OX + x * C, OY + y * C);
  g.restore();
}
/* 광물밭마다 내 광부가 몇 명 붙었는지 */
function pill(f) {
  const i = Sim.fieldInfo(S, ME, f), { x, y } = TAG[f];
  if (!i.max) return;
  const px = clamp(C * .37, 14, 22), w = px * 4.4 / C, h = px * 1.5 / C;
  Art.rr(g, x - w / 2, y - h / 2, w, h, h / 2); Art.fill(g, 'rgba(7,43,53,.86)');
  g.save(); g.translate(x - w / 2 + h * .66, y + h * 1.12); g.scale(h * 1.3, h * 1.3); Art.helmet(g, Art.TEAM[ME]); g.restore();
  label(x + h * .52, y + px * .05 / C, i.used + ' / ' + i.max, px, i.used >= i.max ? '#ffd23f' : '#fff');
}
const ease = k => k * k * (3 - 2 * k);
function swing(k) {
  const up = -1.3, hit = .5;
  if (k < .55) return lerp(hit, up, ease(k / .55));
  if (k < .68) return up;
  if (k < .84) return lerp(up, hit, Math.pow((k - .68) / .16, 2));
  return hit;
}
function drawUnit(u, x, y, dt, a) {
  let v = view.get(u.id);
  if (!v) view.set(u.id, v = { ph: u.id, face: u.face, x, y, ox: 0, oy: 0, move: 0, hits: 0, st: '' });
  const dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy), k = 1 - Math.exp(-dt * 12);
  const going = u.st === 'go' || u.st === 'back';
  v.x = x; v.y = y;
  v.ph += Math.min(d, .3) * 9;
  v.move = lerp(v.move, going && d > 0 ? 1 : 0, k);
  v.face = lerp(v.face, u.face, k);
  /* 갈 때와 올 때 서로 비켜 걷는다 */
  const lane = going && d > 0 ? (u.st === 'go' ? .13 : -.13) / d : 0;
  v.ox = lerp(v.ox, -dy * lane, k * .6); v.oy = lerp(v.oy, dx * lane * .6, k * .6);
  if (v.st !== u.st) { v.st = u.st; v.hits = 0; }
  let sw = 0;
  if (u.st === 'mine' && u.ore >= 0) {
    const o = S.ores[u.ore], sec = (o.gold ? R.gold : R.blue).sec, n = Math.round(sec / .64);
    const c = clamp((sec - u.t + a / R.tps) / sec, 0, 1) * n;
    sw = swing(c % 1);
    if (Math.floor(c + .16) > v.hits) {
      v.hits = Math.floor(c + .16); shake[o.id] = 1;
      const hx = lerp(x, o.x, o.gold ? .3 : .45), hy = lerp(y, o.y, .3) - .28;
      for (let i = 0; i < 3; i++) chip(hx, hy, o.gold);
    }
  }
  const age = (S.tick + a - u.born) / R.tps, pop = u.born && age < .35 ? 1 + Math.sin(age / .35 * Math.PI) * .25 : 1, grow = u.born ? clamp(age / .18, .2, 1) : 1;
  g.save(); g.translate(x + v.ox, y + v.oy); g.scale(grow * 1.06 * (2 - pop), grow * 1.06 * pop);
  Art.miner(g, { team: u.team, face: v.face, ph: v.ph, move: v.move, time: clock + u.id, gold: u.gold, swing: sw, pose: u.load ? 'carry' : u.st === 'mine' ? 'mine' : u.st === 'idle' ? 'idle' : 'walk' });
  g.restore();
}
function waves() {
  const rnd = Art.rng(21);
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W, y = rnd() * H, sp = rnd(), t = calm ? .5 : (clock * .22 + sp) % 1;
    const cx = (x - OX) / C, cy = (y - OY) / C;
    if (cx > -1.1 && cx < 9.1 && cy > -1.1 && cy < 9.7) continue;
    const px = x + (t - .5) * 16, w = 7 + sp * 6;
    g.beginPath(); g.moveTo(px - w, y); g.quadraticCurveTo(px - w / 2, y - 5, px, y); g.quadraticCurveTo(px + w / 2, y - 5, px + w, y);
    g.strokeStyle = 'rgba(214,250,246,' + (.5 * Math.sin(t * Math.PI)).toFixed(3) + ')'; g.lineWidth = 2; g.stroke();
  }
}
function drawFx(f, dt, under) {
  const ground = f.k === 'ring' || f.k === 'dust';
  if (ground !== under) return;
  f.t += dt;
  const k = clamp(f.t / f.life, 0, 1);
  if (f.k === 'ring') {
    Art.oval(g, f.x, f.y, f.r * (.6 + .5 * k), f.r * (.6 + .5 * k) * .62);
    g.globalAlpha = 1 - k; Art.line(g, '#fff', .09); g.globalAlpha = 1;
  } else if (f.k === 'dust') {
    g.globalAlpha = .8 * (1 - k); Art.oval(g, f.x + f.vx * k * .55, f.y - .05 + f.vy * k * .55, .13 * (1 - k * .5), .1 * (1 - k * .5)); Art.fill(g, '#fff3d6'); g.globalAlpha = 1;
  } else if (f.k === 'chip') {
    f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= 9 * dt; f.z = Math.max(0, f.z + f.vz * dt);
    const c = f.gold ? Art.GOLD : Art.BLUE, s = .075 * (1 - k * .5);
    g.save(); g.translate(f.x, f.y - f.z); g.rotate(f.r + f.t * 9);
    Art.poly(g, [[-s, s * .7], [0, -s * 1.1], [s, s * .7]]); Art.fill(g, c.a); Art.line(g, c.ink, .02);
    g.restore();
  } else if (f.k === 'throw') {
    const x = lerp(f.x, f.bx, k), y = lerp(f.y - 1, f.by, k) - Math.sin(k * Math.PI) * .55;
    g.save(); g.translate(x, y); g.rotate(k * 5); g.scale(1 - k * .3, 1 - k * .3); Art.prism(g, 0, .18, .22, .4, 0, f.gold ? Art.GOLD : Art.BLUE); g.restore();
    if (k >= 1) {
      bounce[f.team] = 1;
      fx.push({ k: 'plus', x: f.bx + [-.55, .5, -.05, .95, -1][plus++ % 5], y: f.by - .55, n: f.n, gold: f.gold, team: f.team, t: 0, life: .9 });
    }
  } else if (f.k === 'plus') {
    g.globalAlpha = k > .6 ? (1 - k) / .4 : 1;
    label(f.x, f.y - k * .7, '+' + f.n, clamp(C * (f.gold ? .56 : .46), 15, 34), f.gold ? '#ffe678' : '#fff', '#143f4a');
    g.globalAlpha = 1;
  } else if (f.k === 'mark') {
    const u = S.units.find(n => n.id === f.unit), v = u && view.get(u.id);
    if (!u || !v || u.ore < 0) return;
    const s = S.ores[u.ore].slots[u.slot], x = v.x + v.ox, y = v.y + v.oy;
    g.globalAlpha = 1 - k * k;
    g.setLineDash([.16, .14]); g.lineDashOffset = -clock * 1.4; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(x, y - .1); g.lineTo(s.x, s.y - .1); Art.line(g, '#fff', .06);
    g.setLineDash([]);
    arrow(x, y - 1.18 - Math.abs(Math.sin(f.t * 7)) * .1, .2, '#fff');
    g.globalAlpha = 1;
  }
}
function arrow(x, y, s, c) {
  g.lineJoin = 'round';
  Art.poly(g, [[x - s, y - s], [x + s, y - s], [x, y]]); Art.line(g, '#0c3d4a', s * .5); Art.fill(g, c);
}
function draw(a, dt) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H);
  waves();
  g.translate(OX, OY); g.scale(C, C);
  for (const f of fx) drawFx(f, dt, true);
  const list = [];
  S.teams.forEach((t, i) => {
    bounce[i] = Math.max(0, bounce[i] - dt * 4);
    list.push([t.base.y + .75, () => { g.save(); g.translate(t.base.x, t.base.y); Art.base(g, i, { time: calm ? 0 : clock, bounce: Math.sin(bounce[i] * Math.PI), money: t.money }); g.restore(); }]);
  });
  S.ores.forEach((o, i) => {
    shake[i] = Math.max(0, shake[i] - dt * 6);
    list.push([o.y + .12, () => { g.save(); g.translate(o.x + Math.sin(shake[i] * 14) * shake[i] * .03, o.y); Art.ore(g, o.gold, o.amt / o.max); g.restore(); }]);
  });
  for (const u of S.units) {
    const p = prev.get(u.id) || u, x = lerp(p.x, u.x, a), y = lerp(p.y, u.y, a);
    list.push([y, () => drawUnit(u, x, y, dt, a)]);
  }
  list.sort((p, q) => p[0] - q[0]);
  for (const it of list) it[1]();
  twinkle();
  const t = S.teams[ME];
  if (t.queue) {
    const x = t.base.x - .8, y = t.base.y + 1.02;
    Art.rr(g, x, y - .09, 1.6, .2, .1); Art.fill(g, '#072b35'); Art.line(g, '#fff', .04);
    Art.rr(g, x + .04, y - .05, Math.max(.12, 1.52 * clamp(t.prog + a / R.tps / R.trainSec, 0, 1)), .12, .06); Art.fill(g, '#7dc0ff');
  }
  pill(MID); pill(HOME);
  for (const f of fx.slice()) drawFx(f, dt, false);
  fx = fx.filter(f => f.t < f.life);
  if (step() === 'mid') arrow(4, 2.72 - (calm ? 0 : Math.abs(Math.sin(clock * 3.4)) * .22), .32, '#ffd23f');
}
/* 광물 반짝임 */
function twinkle() {
  if (calm) return;
  S.ores.forEach((o, i) => {
    if (o.amt <= 0) return;
    const n = o.gold ? 3 : 1;
    for (let j = 0; j < n; j++) {
      const c = clock * .5 + i * .37 + j * .33, k = c % 1, seed = Math.floor(c) * 7 + i * 3 + j * 5;
      if (k > .3) continue;
      const s = Math.sin(k / .3 * Math.PI) * .16, x = o.x + Math.sin(seed) * (o.gold ? .7 : .18), y = o.y - .35 + Math.cos(seed * 1.7) * .2;
      Art.poly(g, [[x, y - s], [x + s * .2, y - s * .2], [x + s, y], [x + s * .2, y + s * .2], [x, y + s], [x - s * .2, y + s * .2], [x - s, y], [x - s * .2, y - s * .2]]);
      Art.fill(g, '#fff');
    }
  });
}

/* ---------- 글자와 버튼 ---------- */
/* 처음 하는 사람에게 다음에 할 일 하나만 알려 준다 */
function step() {
  const t = S.teams[ME];
  if (S.over >= 0) return '';
  if (!t.trained && !t.queue) return 'train';
  if (!t.sent && Sim.myUnits(S, ME).length >= 4) return 'mid';
  return '';
}
const put = (el, v) => { if (el.textContent !== v) el.textContent = v; };
function hud(dt) {
  const t = S.teams[ME], n = Sim.myUnits(S, ME).length, now = step();
  for (const [i, bar, num] of [[ME, 'barMe', 'numMe'], [FOE, 'barFoe', 'numFoe']]) {
    const m = Math.min(S.teams[i].mined, R.goal);
    $(bar).style.width = (m / R.goal * 100).toFixed(1) + '%';
    put($(num), m + ' / ' + R.goal);
  }
  const gap = t.money - shown.money;
  shown.money = Math.abs(gap) < .6 ? t.money : shown.money + gap * (1 - Math.exp(-dt * 14));
  put($('money'), String(Math.round(shown.money)));
  put($('pop'), n + ' / ' + R.cap);
  const poor = t.money < R.cost, full = n + t.queue >= R.cap, btn = $('train');
  btn.className = (poor || full || t.queue >= R.queueMax ? 'no ' : '') + (poor ? 'poor ' : '') + (now === 'train' ? 'call' : '');
  [...$('queue').children].forEach((e, i) => {
    e.className = i < t.queue ? 'on' : '';
    e.style.setProperty('--p', i === 0 && t.queue ? t.prog.toFixed(3) : 0);
  });
  const h = $('hint');
  if (toast && toast.until < clock) toast = null;
  const text = toast ? toast.text
    : now === 'train' ? '광부를 뽑아라. 알아서 광물을 캔다'
    : now === 'mid' ? '가운데 금광물을 눌러라. 한 번에 2배를 캔다'
    : t.sent && t.sent < 3 ? '한 번 누를 때마다 한 명씩 간다'
    : full ? '적보다 먼저 1000을 캐라'
    : t.money >= R.cost * 2 ? '광물이 남는다. 광부를 더 뽑아라'
    : '적보다 먼저 1000을 캐라';
  put(h, text);
  h.className = toast ? toast.cls || '' : now ? 'now' : '';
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
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - (last || now)) / 1000, .1);
  last = now;
  layout();
  if (!W) return;
  if (!paused) { clock += dt; advance(dt); }
  const a = S.over >= 0 ? 1 : acc * R.tps;
  draw(a, paused ? 0 : dt);
  hud(dt);
}

$('cost').textContent = R.cost;
$('train').setAttribute('aria-label', '광부 뽑기. 광물 ' + R.cost);
icons();
const boot = saved => {
  begin(saved && saved.v === R.version && saved.units ? saved : null);
  requestAnimationFrame(frame);
};
/* 새 버전이 올라와 페이지가 다시 열려도 하던 판을 이어 간다 */
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S);
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
window.RTS = { get S() { return S; }, advance, order, begin, pause(v) { paused = v; } };
})();
