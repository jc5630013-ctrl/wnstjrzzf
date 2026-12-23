/* 게임 규칙. 화면을 모르고, 상태(S)는 순수 JSON이다.
   나도 적도 명령(train, send)으로만 움직이고 같은 명령이면 항상 같은 결과가 나온다. */
(function (root) {
'use strict';

/* 9×9 맵. P 내 기지, E 적 기지, b 본진 광물, G 중앙 금광물 */
const MAP = [
  '...EEE.b.',
  '...EEE..b',
  '.......b.',
  '.........',
  '...GGG...',
  '.........',
  '.b.......',
  'b..PPP...',
  '.b.PPP...'
];

const R = {
  version: 1,
  tps: 20,
  goal: 1000,
  startMoney: 100,
  startMiners: 2,
  cost: 50,
  trainSec: 4,
  queueMax: 5,
  cap: 12,
  speed: 1.7,
  dropSec: .25,
  blue: { load: 5, sec: 2, amt: 300 },
  gold: { load: 10, sec: 3, amt: 1600 },
  ai: { gap: 14, cap: 7, sendFrom: 60, sendGap: 30 }
};

const DT = 1 / R.tps;
const BASE_R = [1.3, .95], DOCK_R = [1.45, 1.1], GOLD_R = [1.08, .72], BLUE_R = [.46, .46];
const HOME = 'home', MID = 'mid';

function cells(ch) {
  const out = [];
  MAP.forEach((row, y) => [...row].forEach((c, x) => { if (c === ch) out.push([x, y]); }));
  return out;
}
function middle(list) {
  const n = list.length;
  return { x: list.reduce((a, p) => a + p[0], 0) / n, y: list.reduce((a, p) => a + p[1], 0) / n };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function newGame() {
  const S = { v: R.version, tick: 0, over: -1, nextId: 1, aiAt: R.ai.gap * R.tps, teams: [], ores: [], units: [] };
  for (const ch of 'PE') {
    S.teams.push({ base: middle(cells(ch)), money: R.startMoney, mined: 0, queue: 0, prog: 0, sent: 0, trained: 0 });
  }
  for (const [x, y] of cells('b')) {
    const home = dist({ x, y }, S.teams[0].base) < dist({ x, y }, S.teams[1].base) ? 0 : 1;
    const b = S.teams[home].base, a = Math.atan2(b.y - y, b.x - x);
    const slots = [-.56, .56].map(d => ({ x: x + Math.cos(a + d) * .66, y: y + Math.sin(a + d) * .66, team: home, by: 0 }));
    S.ores.push({ id: S.ores.length, x, y, gold: false, home, amt: R.blue.amt, max: R.blue.amt, slots });
  }
  const c = middle(cells('G')), slots = [];
  for (const team of [0, 1]) for (const deg of [74, 106, 42, 138, 10, 170]) {
    const a = deg * Math.PI / 180 * (team ? -1 : 1);
    slots.push({ x: c.x + Math.cos(a) * 1.42, y: c.y + Math.sin(a) * .98, team, by: 0 });
  }
  S.ores.push({ id: S.ores.length, x: c.x, y: c.y, gold: true, home: -1, amt: R.gold.amt, max: R.gold.amt, slots });
  for (const team of [0, 1]) for (let i = 0; i < R.startMiners; i++) spawn(S, team);
  return S;
}

/* 광물밭. home은 자기 본진 광물 전부, mid는 중앙 */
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
    u.ore = s.ore; u.slot = s.slot;
    S.ores[u.ore].slots[u.slot].by = u.id;
    return true;
  }
  return false;
}
const slotOf = (S, u) => u.ore >= 0 ? S.ores[u.ore].slots[u.slot] : null;

/* 기지 둘레에서 (x, y) 쪽으로 가장 가까운 지점 */
function rim(b, p, r) {
  const dx = p.x - b.x, dy = p.y - b.y, k = 1 / (Math.hypot(dx / r[0], dy / r[1]) || 1);
  return { x: b.x + dx * k, y: b.y + dy * k };
}

/* 광물을 내려놓을 자리. 광부마다 각도를 조금씩 달리해 한곳에 겹치지 않게 한다 */
function dock(b, u) {
  const a = (u.id * 7 % 5 - 2) * .16, dx = u.x - b.x, dy = u.y - b.y;
  return rim(b, { x: b.x + dx * Math.cos(a) - dy * Math.sin(a), y: b.y + dx * Math.sin(a) + dy * Math.cos(a) }, DOCK_R);
}

function spawn(S, team) {
  const b = S.teams[team].base;
  const u = { id: S.nextId++, team, x: b.x, y: b.y, st: 'go', t: 0, ore: -1, slot: -1, load: 0, gold: false, face: team ? 1 : -1, born: S.tick };
  if (!assign(S, u, [HOME, MID])) u.st = 'idle';
  const p = rim(b, slotOf(S, u) || S.ores[S.ores.length - 1], BASE_R);
  u.x = p.x; u.y = p.y;
  S.units.push(u);
  return u;
}

/* 명령. ev에는 화면이 연출에 쓸 일들이 쌓인다 */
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
    const f = fieldInfo(S, c.team, c.field);
    if (!f.max) return say('empty');
    if (f.used >= f.max) return say('full');
    const rank = { idle: 0, go: 1, drop: 2, back: 3, mine: 4 }, to = freeSlot(S, c.team, c.field);
    const goal = S.ores[to.ore].slots[to.slot];
    const pick = myUnits(S, c.team)
      .filter(u => u.ore < 0 || !inField(S.ores[u.ore], c.team, c.field))
      .sort((a, b) => rank[a.st] - rank[b.st] || dist(a, goal) - dist(b, goal) || a.id - b.id)[0];
    if (!pick) return say('nobody');
    assign(S, pick, [c.field]);
    if (pick.st === 'idle' || pick.st === 'mine') pick.st = 'go';
    t.sent++;
    return say('sent', { unit: pick.id, field: c.field });
  }
}

function solids(S) {
  const out = S.teams.map(t => ({ x: t.base.x, y: t.base.y, r: BASE_R }));
  for (const o of S.ores) if (o.amt > 0) out.push({ x: o.x, y: o.y, r: o.gold ? GOLD_R : BLUE_R });
  return out;
}
/* 목표로 곧장 걷고, 광물이나 기지에 닿으면 둘레를 따라 돌아간다 */
function walk(u, p, walls) {
  const d = R.speed * DT, dx = p.x - u.x, dy = p.y - u.y, L = Math.hypot(dx, dy);
  if (Math.abs(dx) > .05) u.face = dx > 0 ? 1 : -1;
  if (L <= d) { u.x = p.x; u.y = p.y; return true; }
  u.x += dx / L * d; u.y += dy / L * d;
  for (const w of walls) {
    const nx = (u.x - w.x) / w.r[0], ny = (u.y - w.y) / w.r[1], n = Math.hypot(nx, ny);
    if (n >= 1 || !n) continue;
    const side = Math.sign(-ny * dx + nx * dy) || (u.id % 2 ? 1 : -1);
    u.x = w.x + nx / n * w.r[0] - ny / n * side * d * .6;
    u.y = w.y + ny / n * w.r[1] + nx / n * side * d * .6;
  }
  return false;
}

function stepUnit(S, u, walls, ev) {
  const o = u.ore >= 0 ? S.ores[u.ore] : null, t = S.teams[u.team];
  if (o && o.amt <= 0) {
    release(S, u);
    if (!assign(S, u, o.gold ? [MID, HOME] : [HOME, MID]) && (u.st === 'go' || u.st === 'mine')) u.st = 'idle';
    else if (u.st === 'mine') u.st = 'go';
  }
  const kind = u.ore >= 0 && S.ores[u.ore].gold ? R.gold : R.blue;
  if (u.st === 'go') {
    if (walk(u, slotOf(S, u), walls)) {
      u.st = 'mine'; u.t = kind.sec;
      const dx = S.ores[u.ore].x - u.x;
      if (Math.abs(dx) > .05) u.face = dx > 0 ? 1 : -1;
    }
  } else if (u.st === 'mine') {
    if ((u.t -= DT) <= 0) {
      const src = S.ores[u.ore];
      u.load = Math.min(kind.load, src.amt); u.gold = src.gold;
      src.amt -= u.load;
      u.st = 'back'; u.dock = dock(t.base, u);
      if (src.amt <= 0) ev.push({ k: 'gone', ore: src.id });
    }
  } else if (u.st === 'back') {
    if (walk(u, u.dock, walls)) { u.st = 'drop'; u.t = R.dropSec; }
  } else if (u.st === 'drop') {
    if ((u.t -= DT) <= 0) {
      t.money += u.load; t.mined += u.load;
      ev.push({ k: 'drop', team: u.team, unit: u.id, x: u.x, y: u.y, n: u.load, gold: u.gold });
      u.load = 0;
      u.st = u.ore >= 0 ? 'go' : 'idle';
      if (t.mined >= R.goal && S.over < 0) { S.over = u.team; ev.push({ k: 'over', team: u.team }); }
    }
  } else if (assign(S, u, [HOME, MID])) u.st = 'go';
}

/* 쉬운 적. 천천히 광부를 뽑고 가끔 중앙으로 한 명씩 보낸다 */
function think(S, ev) {
  const t = S.teams[1], a = R.ai, sec = S.tick / R.tps;
  if (S.tick >= S.aiAt && t.money >= R.cost && myUnits(S, 1).length + t.queue < a.cap) {
    apply(S, { k: 'train', team: 1 }, ev);
    S.aiAt = S.tick + a.gap * R.tps;
  }
  if (sec >= a.sendFrom && (sec - a.sendFrom) % a.sendGap === 0) apply(S, { k: 'send', team: 1, field: MID }, ev);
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
  return ev;
}

const api = { MAP, R, HOME, MID, newGame, step, fieldInfo, inField, myUnits };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
