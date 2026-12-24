/* 게임 규칙. 화면을 모르고, 상태(S)는 순수 JSON이다.
   나도 적도 명령(train, send, scout)으로만 움직이고 같은 명령이면 항상 같은 결과가 나온다. */
(function (root) {
'use strict';
const World = typeof module !== 'undefined' && module.exports ? require('./map.js') : root.World;
const { N, E } = World;

const R = {
  version: 2,
  tps: 20,
  goal: 1500,
  startMoney: 100,
  startMiners: 2,
  cost: 50,
  trainSec: 4,
  queueMax: 5,
  cap: 12,
  speed: 2.2,
  dropSec: .25,
  lookSec: 4,
  sight: { unit: 4.6, base: 7.4 },
  blue: { load: 5, sec: 2, amt: 300 },
  gold: { load: 40, sec: 3, amt: 3200 },
  ai: { gap: 22, cap: 6, sendFrom: 150, sendGap: 60 }
};

const DT = 1 / R.tps;
const BASE_R = [1.95, 1.1], DOCK_R = [2.15, 1.3], GOLD_R = [1.9, 1.05], BLUE_R = [.55, .5];
const HOME = 'home', MID = 'mid';
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function newGame() {
  const S = { v: R.version, tick: 0, over: -1, nextId: 1, aiAt: R.ai.gap * R.tps, teams: [], ores: [], units: [] };
  for (const { x, y } of World.BASES) {
    const t = { base: { x, y }, money: R.startMoney, mined: 0, queue: 0, prog: 0, sent: 0, scouted: 0, trained: 0, found: 0, seen: new Array(N * N).fill(0) };
    see(t, t.base, R.sight.base);
    S.teams.push(t);
  }
  World.ORES.forEach(({ x, y }, i) => {
    const home = i < World.ORES.length / 2 ? 0 : 1, b = S.teams[home].base, a = Math.atan2(b.y - y, b.x - x);
    const slots = [-.62, .62].map(d => ({ x: x + Math.cos(a + d) * .86, y: y + Math.sin(a + d) * .8, team: home, by: 0 }));
    S.ores.push({ id: i, x, y, gold: false, home, amt: R.blue.amt, max: R.blue.amt, slots });
  });
  const c = World.GOLD, slots = [];
  for (const team of [0, 1]) for (const deg of [74, 106, 42, 138, 10, 170]) {
    const a = deg * Math.PI / 180 * (team ? -1 : 1);
    slots.push({ x: c.x + Math.cos(a) * 2.3, y: c.y + Math.sin(a) * 1.45, team, by: 0 });
  }
  S.ores.push({ id: S.ores.length, x: c.x, y: c.y, gold: true, home: -1, amt: R.gold.amt, max: R.gold.amt, slots });
  for (const team of [0, 1]) for (let i = 0; i < R.startMiners; i++) spawn(S, team);
  return S;
}

/* ---------- 안개 ---------- */
/* 한 번이라도 본 칸은 seen에 남는다. 지금 보이는지는 유닛 자리로 그때그때 잰다 */
function see(t, p, r) {
  for (let y = Math.max(0, Math.ceil(p.y - r)); y <= Math.min(E, p.y + r); y++) {
    const w = Math.sqrt(r * r - (y - p.y) * (y - p.y));
    for (let x = Math.max(0, Math.ceil(p.x - w)); x <= Math.min(E, p.x + w); x++) t.seen[y * N + x] = 1;
  }
}
const seen = (S, team, p) => !!S.teams[team].seen[World.cell(p.x, p.y)];
const eyes = (S, team) => [Object.assign({ r: R.sight.base }, S.teams[team].base)].concat(myUnits(S, team).map(u => ({ x: u.x, y: u.y, r: R.sight.unit })));

/* ---------- 광물밭 ---------- */
/* home은 자기 본진 광물 전부, mid는 중앙 금광. 금광은 찾아낸 뒤에야 쓸 수 있다 */
const inField = (o, team, field) => field === MID ? o.gold : o.home === team;
const myUnits = (S, team) => S.units.filter(u => u.team === team);
function fieldInfo(S, team, field) {
  let used = 0, max = 0;
  for (const o of S.ores) if (o.amt > 0 && inField(o, team, field)) {
    for (const s of o.slots) if (s.team === team) { max++; if (s.by) used++; }
  }
  return { used, max };
}
function freeSlot(S, team, field) {
  let best = null, bd = 1e9;
  if (field === MID && !S.teams[team].found) return null;
  for (const o of S.ores) if (o.amt > 0 && inField(o, team, field)) {
    o.slots.forEach((s, i) => {
      const d = dist(s, S.teams[team].base);
      if (s.team === team && !s.by && d < bd - 1e-9) { bd = d; best = { ore: o.id, slot: i }; }
    });
  }
  return best;
}
function release(S, u) {
  if (u.ore >= 0) S.ores[u.ore].slots[u.slot].by = 0;
  u.ore = u.slot = -1;
}
function assign(S, u, fields) {
  for (const f of fields) {
    const s = freeSlot(S, u.team, f);
    if (!s) continue;
    release(S, u);
    u.ore = s.ore; u.slot = s.slot; u.to = null;
    S.ores[u.ore].slots[u.slot].by = u.id;
    return true;
  }
  return false;
}
const slotOf = (S, u) => u.ore >= 0 ? S.ores[u.ore].slots[u.slot] : null;
/* 하던 일을 바꾼다. 가던 길도 새로 잡는다 */
function turn(u, st) { u.st = st; u.way = null; }

/* 기지 둘레에서 (x, y) 쪽으로 가장 가까운 지점 */
function rim(b, p, r) {
  const dx = p.x - b.x, dy = p.y - b.y, k = 1 / (Math.hypot(dx / r[0], dy / r[1]) || 1);
  return { x: b.x + dx * k, y: b.y + dy * k };
}
/* 광물을 내려놓을 자리. 광부마다 조금씩 비키고, 건물 뒤에 가려지지 않게 옆이나 앞을 쓴다 */
function dock(b, u) {
  const a = (u.id * 7 % 5 - 2) * .16, dx = u.x - b.x, dy = u.y - b.y;
  let x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  if (y < -.1 * Math.abs(x)) { x = Math.abs(dx) > 3 ? Math.sign(dx) : u.id % 2 ? 1 : -1; y = -.1 + u.id % 3 * .2; }
  return rim(b, { x: b.x + x, y: b.y + y }, DOCK_R);
}
/* 할 일이 없으면 기지 앞에 늘어선다 */
const waitAt = (b, u) => ({ x: b.x - 1.7 + u.id % 6 * .66, y: b.y + 1.8 + u.id % 2 * .4 });
function spawn(S, team) {
  const b = S.teams[team].base;
  const u = { id: S.nextId++, team, x: b.x, y: b.y, st: 'go', t: 0, ore: -1, slot: -1, to: null, way: null, load: 0, gold: false, face: team ? 1 : -1, born: S.tick };
  if (!assign(S, u, [HOME, MID])) u.st = 'idle';
  const p = rim(b, slotOf(S, u) || waitAt(b, u), BASE_R);
  u.x = p.x; u.y = p.y;
  S.units.push(u);
  return u;
}

/* ---------- 명령 ---------- */
/* 누구를 보낼지는 거리에 이 값을 더해 고른다. 손이 빈 광부가 먼저 간다 */
const BUSY = { idle: 0, look: 0, go: 0, drop: 2, mine: 4, back: 6, scout: 8 };
const nearest = (list, p) => list.sort((a, b) => BUSY[a.st] + dist(a, p) - BUSY[b.st] - dist(b, p) || a.id - b.id)[0];

/* ev에는 화면이 연출에 쓸 일들이 쌓인다 */
function apply(S, c, ev) {
  const t = S.teams[c.team], say = (k, more) => ev.push(Object.assign({ k, team: c.team }, more));
  if (c.k === 'train') {
    if (myUnits(S, c.team).length + t.queue >= R.cap) return say('cap');
    if (t.queue >= R.queueMax) return say('queueFull');
    if (t.money < R.cost) return say('poor');
    t.money -= R.cost; t.queue++;
    return say('queued');
  }
  if (c.k === 'send') {
    if (c.field === MID && !t.found) return say('unknown');
    const f = fieldInfo(S, c.team, c.field);
    if (!f.max) return say('empty');
    if (f.used >= f.max) return say('full');
    const to = freeSlot(S, c.team, c.field);
    const pick = nearest(myUnits(S, c.team).filter(u => u.ore < 0 || !inField(S.ores[u.ore], c.team, c.field)), S.ores[to.ore].slots[to.slot]);
    if (!pick) return say('nobody');
    assign(S, pick, [c.field]);
    if (pick.st !== 'back' && pick.st !== 'drop') turn(pick, 'go');
    t.sent++;
    return say('sent', { unit: pick.id, field: c.field });
  }
  if (c.k === 'scout') {
    let p = World.nearest(c.x, c.y);
    const mine = myUnits(S, c.team);
    const free = mine.filter(u => u.st === 'idle'), out = mine.filter(u => u.to);
    const pick = nearest(free.length ? free : out.length ? out : mine, p);
    if (!pick) return say('nobody');
    /* 기지나 광물 위를 찍었으면 그 앞까지 간다 */
    for (const w of solids(S)) if (inside(p, w)) p = rim(w, pick, [w.r[0] + .3, w.r[1] + .3]);
    release(S, pick);
    pick.to = p;
    if (pick.st !== 'back' && pick.st !== 'drop') turn(pick, 'scout');
    t.scouted++;
    return say('scouted', { unit: pick.id, x: p.x, y: p.y });
  }
}

/* ---------- 움직임 ---------- */
function solids(S) {
  const out = S.teams.map(t => ({ x: t.base.x, y: t.base.y, r: BASE_R }));
  for (const o of S.ores) if (o.amt > 0 || o.gold) out.push({ x: o.x, y: o.y, r: o.gold ? GOLD_R : BLUE_R });
  return out;
}
/* 길을 따라 걷고, 광물이나 기지에 닿으면 둘레를 따라 돌아간다. 다 왔으면 true */
function walk(u, p, walls) {
  if (!u.way) u.way = World.guide(u.x, u.y, p.x, p.y);
  const q = u.way, d = R.speed * DT, dx = q.x - u.x, dy = q.y - u.y, L = Math.hypot(dx, dy);
  if (Math.abs(dx) > L * .25 && L > .05) u.face = dx > 0 ? 1 : -1;
  if (L <= d) {
    u.x = q.x; u.y = q.y; u.way = null;
    return q.x === p.x && q.y === p.y;
  }
  u.x += dx / L * d; u.y += dy / L * d;
  for (const w of walls) {
    const nx = (u.x - w.x) / w.r[0], ny = (u.y - w.y) / w.r[1], n = Math.hypot(nx, ny);
    if (n >= 1 || !n) continue;
    const side = Math.sign(-ny * dx + nx * dy) || (u.id % 2 ? 1 : -1);
    u.x = w.x + nx / n * w.r[0] - ny / n * side * d * .6;
    u.y = w.y + ny / n * w.r[1] + nx / n * side * d * .6;
    if (inside(q, w)) u.way = null;
  }
  return false;
}
const inside = (p, w) => Math.hypot((p.x - w.x) / w.r[0], (p.y - w.y) / w.r[1]) < 1;

function stepUnit(S, u, walls, ev) {
  const o = u.ore >= 0 ? S.ores[u.ore] : null, t = S.teams[u.team];
  if (o && o.amt <= 0) {
    release(S, u);
    const found = assign(S, u, o.gold ? [MID, HOME] : [HOME, MID]);
    if (u.st === 'go' || u.st === 'mine') turn(u, found ? 'go' : 'idle');
  }
  const kind = u.ore >= 0 && S.ores[u.ore].gold ? R.gold : R.blue;
  if (u.st === 'go') {
    if (walk(u, slotOf(S, u), walls)) {
      turn(u, 'mine'); u.t = kind.sec;
      const dx = S.ores[u.ore].x - u.x;
      if (Math.abs(dx) > .05) u.face = dx > 0 ? 1 : -1;
    }
  } else if (u.st === 'mine') {
    if ((u.t -= DT) <= 0) {
      const src = S.ores[u.ore];
      u.load = Math.min(kind.load, src.amt); u.gold = src.gold;
      src.amt -= u.load;
      turn(u, 'back'); u.dock = dock(t.base, u);
      if (src.amt <= 0) ev.push({ k: 'gone', ore: src.id });
    }
  } else if (u.st === 'back') {
    if (walk(u, u.dock, walls)) { turn(u, 'drop'); u.t = R.dropSec; }
  } else if (u.st === 'drop') {
    if ((u.t -= DT) <= 0) {
      t.money += u.load; t.mined += u.load;
      ev.push({ k: 'drop', team: u.team, unit: u.id, x: u.x, y: u.y, n: u.load, gold: u.gold });
      u.load = 0;
      turn(u, u.to ? 'scout' : u.ore >= 0 ? 'go' : 'idle');
      if (t.mined >= R.goal && S.over < 0) { S.over = u.team; ev.push({ k: 'over', team: u.team }); }
    }
  } else if (u.st === 'scout') {
    /* 다 와서 금광이 보이면 캐고, 아니면 잠깐 둘러보다 일하러 돌아간다 */
    if (walk(u, u.to, walls)) {
      const g = S.ores[S.ores.length - 1];
      if (dist(u, g) < R.sight.unit + 1.5 && assign(S, u, [MID])) turn(u, 'go');
      else { turn(u, 'look'); u.t = R.lookSec; }
    }
  } else if (u.st === 'look') {
    if ((u.t -= DT) <= 0) { u.to = null; turn(u, assign(S, u, [HOME, MID]) ? 'go' : 'idle'); }
  } else if (assign(S, u, [HOME, MID])) turn(u, 'go');
  else { const p = waitAt(t.base, u); if (dist(u, p) > .05) walk(u, p, walls); }
}

/* 쉬운 적. 천천히 광부를 뽑고, 느지막이 금광을 찾아 가끔 한 명씩 보낸다 */
function think(S, ev) {
  const t = S.teams[1], a = R.ai, sec = S.tick / R.tps;
  if (S.tick >= S.aiAt && t.money >= R.cost && myUnits(S, 1).length + t.queue < a.cap) {
    apply(S, { k: 'train', team: 1 }, ev);
    S.aiAt = S.tick + a.gap * R.tps;
  }
  if (sec >= a.sendFrom && (sec - a.sendFrom) % a.sendGap === 0) {
    apply(S, t.found ? { k: 'send', team: 1, field: MID } : { k: 'scout', team: 1, x: World.GOLD.x, y: World.GOLD.y - 3 }, ev);
  }
}

function step(S, cmds) {
  const ev = [];
  if (S.over >= 0) return ev;
  S.tick++;
  for (const c of cmds || []) apply(S, c, ev);
  think(S, ev);
  S.teams.forEach((t, team) => {
    if (!t.queue) return;
    t.prog += DT / R.trainSec;
    if (t.prog < 1 - 1e-9) return;
    t.prog = 0; t.queue--; t.trained++;
    const u = spawn(S, team);
    ev.push({ k: 'born', team, unit: u.id, x: u.x, y: u.y });
  });
  const walls = solids(S);
  for (const u of S.units) stepUnit(S, u, walls, ev);
  if (S.tick % 4 === 0) {
    for (const u of S.units) see(S.teams[u.team], u, R.sight.unit);
    S.teams.forEach((t, team) => {
      if (t.found || !seen(S, team, World.GOLD)) return;
      t.found = S.tick;
      ev.push({ k: 'found', team });
    });
  }
  return ev;
}

const api = { R, HOME, MID, newGame, step, fieldInfo, inField, myUnits, seen, eyes };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
