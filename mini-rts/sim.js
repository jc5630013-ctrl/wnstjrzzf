/* 게임 규칙. 화면을 모르고, 상태(S)는 순수 JSON이다.
   나도 적도 명령(train, send, scout, upgrade)으로만 움직이고 같은 명령이면 항상 같은 결과가 나온다.
   재화는 셋이고 맡은 일이 하나씩이다. 철은 광부를 뽑고, 석탄은 공장을 돌리고, 금은 곡괭이를 강화한다. */
(function (root) {
'use strict';
const World = typeof module !== 'undefined' && module.exports ? require('./map.js') : root.World;
const { N, E, FLAT, BASES, SITES } = World, HALF = (SITES.length - 1) / 2;

const R = {
  version: 3,
  tps: 20,
  goal: 6000,
  start: { iron: 100, coal: 0, gold: 0 },
  startMiners: 2,
  cost: 50,
  trainSec: 4,
  queueMax: 5,
  cap: 12,
  speed: 2.2,
  dropSec: .25,
  lookSec: 4,
  sight: { unit: 5.2, base: 8.2 },
  /* load 한 번에 나르는 양, sec 캐는 시간, amt 묻힌 양 */
  iron: { load: 5, sec: 2, amt: 800 },
  coal: { load: 10, sec: 2, amt: 1000 },
  gold: { load: 20, sec: 3, amt: 240, hill: 9000 },
  /* 공장이 도는 동안 들어오는 철과 금, 뽑는 속도에 곱하는 값 */
  boost: 2,
  /* 곡괭이 강화 값. 한 단계마다 한 번에 캐는 양이 처음 양만큼 더 는다 */
  up: [100, 400, 900],
  ai: { gap: 26, cap: 8, coalAt: 90, goldAt: 200, sendGap: 45, goldMen: 3, upAt: 300, upGap: 90 }
};

const DT = 1 / R.tps, DOCK_R = [2.15, 1.3];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const IRON = o => o.k === 'iron', COAL = o => o.k === 'coal', GOLD = o => o.k === 'gold';

function newGame() {
  const S = { v: R.version, tick: 0, over: -1, nextId: 1, aiAt: R.ai.gap * R.tps, teams: [], ores: [], units: [] };
  for (const { x, y } of BASES) {
    const t = { base: { x, y }, have: Object.assign({}, R.start), got: { iron: 0, coal: 0, gold: 0 }, mined: 0, lvl: 0, queue: 0, prog: 0, sent: 0, scouted: 0, trained: 0, found: SITES.map(() => 0), seen: new Array(N * N).fill(0) };
    see(t, t.base, R.sight.base);
    S.teams.push(t);
  }
  /* side는 어느 편 땅에 있는가. 철은 자기 편만 캐고, 석탄과 금은 먼저 찾아 자리를 잡는 쪽이 캔다 */
  SITES.forEach((p, i) => {
    const side = p.big ? -1 : i < HALF ? 0 : 1, { x, y } = p, slots = [], amt = p.big ? R.gold.hill : R[p.k].amt;
    const put = (team, deg, rx, ry) => { for (const d of deg) { const a = d * Math.PI / 180; slots.push({ x: x + Math.cos(a) * rx, y: y + Math.sin(a) * ry, team, by: 0 }); } };
    if (p.big) for (const team of [0, 1]) put(team, [74, 106, 42, 138, 14, 166].map(d => team ? d + 180 : d), 2.9, 1.6);
    else if (p.k === 'coal') put(-1, [74, 106, 42, 138].map(d => side ? d + 180 : d), 2.3, 1.45);
    else if (p.k === 'gold') put(-1, [35, 145].map(d => side ? d + 180 : d), .95, .8);
    else { const b = BASES[side], a = Math.atan2(b.y - y, b.x - x) * 180 / Math.PI; put(side, [a - 35.5, a + 35.5], .86, .8); }
    S.ores.push({ id: i, k: p.k, x, y, side, big: !!p.big, amt, max: amt, slots });
  });
  discover(S);
  for (const team of [0, 1]) for (let i = 0; i < R.startMiners; i++) spawn(S, team);
  return S;
}

/* ---------- 안개 ---------- */
/* 비스듬히 내려다보므로 둥근 시야가 화면에서는 납작하다 */
const reach = (dx, dy) => Math.hypot(dx, dy / FLAT);
/* 한 번이라도 본 칸은 seen에 남는다. 지금 보이는지는 유닛 자리로 그때그때 잰다 */
function see(t, p, r) {
  const h = r * FLAT;
  for (let y = Math.max(0, Math.ceil(p.y - h)); y <= Math.min(E, p.y + h); y++) {
    const w = Math.sqrt(Math.max(0, r * r - (y - p.y) * (y - p.y) / FLAT / FLAT));
    for (let x = Math.max(0, Math.ceil(p.x - w)); x <= Math.min(E, p.x + w); x++) t.seen[y * N + x] = 1;
  }
}
const seen = (S, team, p) => !!S.teams[team].seen[World.cell(p.x, p.y)];
const eyes = (S, team) => [Object.assign({ r: R.sight.base }, S.teams[team].base)].concat(myUnits(S, team).map(u => ({ x: u.x, y: u.y, r: R.sight.unit })));
/* 어둠이 걷힌 자리에 있던 것을 찾은 것으로 적는다 */
function discover(S, ev) {
  S.teams.forEach((t, team) => S.ores.forEach(o => {
    if (t.found[o.id] || !seen(S, team, o)) return;
    t.found[o.id] = Math.max(1, S.tick);
    if (ev) ev.push({ k: 'found', team, ore: o.id });
  }));
}

/* ---------- 캘 자리 ---------- */
const myUnits = (S, team) => S.units.filter(u => u.team === team);
const ours = (s, team) => s.team === team || s.team < 0;
const usable = (S, o, team) => o.amt > 0 && S.teams[team].found[o.id] > 0;
/* 본진 철은 세 덩이를 한 묶음으로 친다 */
const kin = (o, p) => o.id === p.id || (IRON(o) && IRON(p) && o.side === p.side);
/* 그곳에서 일하는 우리 광부와, 우리가 쓸 수 있는 자리 수 */
function crew(S, team, ore) {
  let used = 0, max = 0;
  for (const o of S.ores) if (kin(o, S.ores[ore]) && usable(S, o, team)) for (const s of o.slots) {
    if (!ours(s, team)) continue;
    const mine = s.by && S.units.find(u => u.id === s.by).team === team;
    if (mine) used++;
    if (mine || !s.by) max++;
  }
  return { used, max };
}
/* 조건에 맞는 빈자리 가운데 기지에서 가장 가까운 곳 */
function freeSlot(S, team, ok) {
  let best = null, bd = 1e9;
  for (const o of S.ores) if (usable(S, o, team) && ok(o)) o.slots.forEach((s, i) => {
    const d = dist(s, S.teams[team].base);
    if (ours(s, team) && !s.by && d < bd - 1e-9) { bd = d; best = { ore: o.id, slot: i }; }
  });
  return best;
}
function release(S, u) {
  if (u.ore >= 0) S.ores[u.ore].slots[u.slot].by = 0;
  u.ore = u.slot = -1;
}
/* 앞에 적은 조건부터 차례로 자리를 찾아 맡는다 */
function assign(S, u, ...wants) {
  for (const ok of wants) {
    const s = ok && freeSlot(S, u.team, ok);
    if (!s) continue;
    release(S, u);
    u.ore = s.ore; u.slot = s.slot; u.to = null;
    slotOf(S, u).by = u.id;
    return true;
  }
  return false;
}
/* 시키지 않아도 찾아 하는 일. 철이 먼저고, 석탄에 두 명, 그다음이 금이다 */
const work = (S, u, first) => assign(S, u, first, IRON, S.units.filter(v => v.team === u.team && v.ore >= 0 && COAL(S.ores[v.ore])).length < 2 && COAL, GOLD, COAL);
const slotOf = (S, u) => u.ore >= 0 ? S.ores[u.ore].slots[u.slot] : null;
/* 하던 일을 바꾼다. 가던 길도 새로 잡는다 */
function turn(u, st) { u.st = st; u.way = null; }

/* 둥근 것의 둘레에서 p 쪽으로 가장 가까운 지점 */
function rim(b, p, r) {
  const dx = p.x - b.x, dy = p.y - b.y, k = 1 / (Math.hypot(dx / r[0], dy / r[1]) || 1);
  return { x: b.x + dx * k, y: b.y + dy * k };
}
/* 캔 것을 내려놓을 자리. 광부마다 조금씩 비키고, 건물 뒤에 가려지지 않게 옆이나 앞을 쓴다 */
function dock(b, u) {
  const a = (u.id * 7 % 5 - 2) * .16, dx = u.x - b.x, dy = u.y - b.y;
  let x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  if (y < -.1 * Math.abs(x)) { x = Math.abs(dx) > 1 ? Math.sign(dx) : u.id % 2 ? 1 : -1; y = -.1 + u.id % 3 * .2; }
  return rim(b, { x: b.x + x, y: b.y + y }, DOCK_R);
}
/* 할 일이 없으면 기지 앞에 늘어선다 */
const waitAt = (b, u) => ({ x: b.x - 1.7 + u.id % 6 * .66, y: b.y + 1.8 + u.id % 2 * .4 });
function spawn(S, team) {
  const b = S.teams[team].base;
  const u = { id: S.nextId++, team, x: b.x, y: b.y, st: 'go', t: 0, ore: -1, slot: -1, to: null, way: null, load: 0, kind: '', face: team ? 1 : -1, born: S.tick };
  if (!work(S, u)) u.st = 'idle';
  const p = rim(b, slotOf(S, u) || waitAt(b, u), BASES[team].r);
  u.x = p.x; u.y = p.y;
  S.units.push(u);
  return u;
}

/* ---------- 명령 ---------- */
/* 누구를 보낼지는 거리에 이 값을 더해 고른다. 손이 빈 광부가 먼저고, 석탄과 금을 캐던 광부는 나중이다 */
const BUSY = { idle: 0, look: 0, go: 0, drop: 2, mine: 4, back: 6, scout: 8 };
const bother = (S, u, p) => dist(u, p) + BUSY[u.st] + (u.ore >= 0 && !IRON(S.ores[u.ore]) ? 14 : 0);
const nearest = (S, list, p) => list.sort((a, b) => bother(S, a, p) - bother(S, b, p) || a.id - b.id)[0];

/* ev에는 화면이 연출에 쓸 일들이 쌓인다 */
function apply(S, c, ev) {
  const t = S.teams[c.team], say = (k, more) => ev.push(Object.assign({ k, team: c.team }, more));
  if (c.k === 'train') {
    if (myUnits(S, c.team).length + t.queue >= R.cap) return say('cap');
    if (t.queue >= R.queueMax) return say('queueFull');
    if (t.have.iron < R.cost) return say('poor');
    t.have.iron -= R.cost; t.queue++;
    return say('queued');
  }
  if (c.k === 'upgrade') {
    if (t.lvl >= R.up.length) return say('best');
    if (t.have.gold < R.up[t.lvl]) return say('noGold');
    t.have.gold -= R.up[t.lvl]; t.lvl++;
    return say('upgraded', { lvl: t.lvl });
  }
  if (c.k === 'send') {
    const goal = S.ores[c.ore];
    if (!t.found[c.ore]) return say('unknown');
    const f = crew(S, c.team, c.ore);
    if (!f.max) return say('empty');
    if (f.used >= f.max) return say('full');
    const to = freeSlot(S, c.team, o => kin(o, goal));
    const pick = nearest(S, myUnits(S, c.team).filter(u => u.ore < 0 || !kin(S.ores[u.ore], goal)), S.ores[to.ore].slots[to.slot]);
    if (!pick) return say('nobody');
    assign(S, pick, o => kin(o, goal));
    if (pick.st !== 'back' && pick.st !== 'drop') turn(pick, 'go');
    t.sent++;
    return say('sent', { unit: pick.id, ore: c.ore });
  }
  if (c.k === 'scout') {
    let p = World.nearest(c.x, c.y);
    const mine = myUnits(S, c.team), free = mine.filter(u => u.st === 'idle'), out = mine.filter(u => u.to);
    const pick = nearest(S, free.length ? free : out.length ? out : mine, p);
    if (!pick) return say('nobody');
    /* 기지나 광산 위를 찍었으면 그 앞까지 간다 */
    for (const w of solids(S)) if (inside(p, w)) p = rim(w, pick, [w.r[0] + .3, w.r[1] + .3]);
    release(S, pick);
    pick.to = p;
    if (pick.st !== 'back' && pick.st !== 'drop') turn(pick, 'scout');
    t.scouted++;
    return say('scouted', { unit: pick.id, x: p.x, y: p.y });
  }
}

/* ---------- 움직임 ---------- */
/* 몸으로 막는 것들. 작은 덩이는 다 캐면 사라지고, 광산과 바위산은 남는다 */
const solids = S => BASES.concat(SITES.filter((p, i) => S.ores[i].amt > 0 || p.r[0] > 1));
const inside = (p, w) => Math.hypot((p.x - w.x) / w.r[0], (p.y - w.y) / w.r[1]) < 1;
/* 길을 따라 걷고, 광산이나 기지에 닿으면 둘레를 따라 돌아간다. 다 왔으면 true */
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

/* 기지에 내려놓는다. 석탄이 있으면 하나를 태워 철과 금을 두 배로 녹여 낸다 */
function deliver(S, u, ev) {
  const t = S.teams[u.team], hot = u.kind !== 'coal' && t.have.coal > 0, n = u.load * (hot ? R.boost : 1), cold = !t.have.coal;
  if (hot) t.have.coal--;
  t.got[u.kind] += u.load; t.have[u.kind] += n; t.mined += n;
  ev.push({ k: 'drop', team: u.team, unit: u.id, x: u.x, y: u.y, n, kind: u.kind, hot });
  if (hot && !t.have.coal) ev.push({ k: 'stop', team: u.team });
  if (cold && t.have.coal) ev.push({ k: 'run', team: u.team });
  u.load = 0; u.kind = '';
  if (t.mined >= R.goal && S.over < 0) { S.over = u.team; ev.push({ k: 'over', team: u.team }); }
}

function stepUnit(S, u, walls, ev) {
  const o = u.ore >= 0 ? S.ores[u.ore] : null, t = S.teams[u.team];
  if (o && o.amt <= 0) {
    release(S, u);
    const more = work(S, u, p => p.k === o.k);
    if (u.st === 'go' || u.st === 'mine') turn(u, more ? 'go' : 'idle');
  }
  if (u.st === 'go') {
    if (walk(u, slotOf(S, u), walls)) {
      const src = S.ores[u.ore], dx = src.x - u.x;
      turn(u, 'mine'); u.t = R[src.k].sec;
      if (Math.abs(dx) > .05) u.face = dx > 0 ? 1 : -1;
    }
  } else if (u.st === 'mine') {
    if ((u.t -= DT) <= 0) {
      const src = S.ores[u.ore];
      u.load = Math.min(R[src.k].load * (1 + t.lvl), src.amt); u.kind = src.k;
      src.amt -= u.load;
      turn(u, 'back'); u.dock = dock(t.base, u);
      if (src.amt <= 0) ev.push({ k: 'gone', ore: src.id });
    }
  } else if (u.st === 'back') {
    if (walk(u, u.dock, walls)) { turn(u, 'drop'); u.t = R.dropSec; }
  } else if (u.st === 'drop') {
    if ((u.t -= DT) <= 0) { deliver(S, u, ev); turn(u, u.to ? 'scout' : u.ore >= 0 ? 'go' : 'idle'); }
  } else if (u.st === 'scout') {
    /* 다 와서 캘 것이 보이면 캐고, 아니면 잠깐 둘러보다 일하러 돌아간다. 적 땅의 것은 너무 멀어 시켜야만 캔다 */
    if (walk(u, u.to, walls)) {
      if (assign(S, u, p => !IRON(p) && p.side !== 1 - u.team && dist(u, p) < R.sight.unit + 1)) turn(u, 'go');
      else { turn(u, 'look'); u.t = R.lookSec; }
    }
  } else if (u.st === 'look') {
    if ((u.t -= DT) <= 0) { u.to = null; turn(u, work(S, u) ? 'go' : 'idle'); }
  } else if (work(S, u)) turn(u, 'go');
  else { const p = waitAt(t.base, u); if (dist(u, p) > .05) walk(u, p, walls); }
}

/* 쉬운 적. 천천히 광부를 뽑고, 때가 되면 석탄과 금을 차례로 찾아 한 명씩 더 보내고, 느지막이 강화한다 */
function think(S, ev) {
  const t = S.teams[1], a = R.ai, sec = S.tick / R.tps, due = (from, gap) => sec >= from && (sec - from) % gap === 0;
  if (S.tick >= S.aiAt && t.have.iron >= R.cost && myUnits(S, 1).length + t.queue < a.cap) {
    apply(S, { k: 'train', team: 1 }, ev);
    S.aiAt = S.tick + a.gap * R.tps;
  }
  const coal = S.ores.find(o => COAL(o) && o.side === 1), hill = S.ores[S.ores.length - 1];
  for (const [o, from, men] of [[coal, a.coalAt, 2], [hill, a.goldAt, a.goldMen]]) {
    if (!due(from, a.sendGap) || crew(S, 1, o.id).used >= men) continue;
    apply(S, t.found[o.id] ? { k: 'send', team: 1, ore: o.id } : { k: 'scout', team: 1, x: o.x, y: o.y - 2.6 }, ev);
  }
  if (due(a.upAt, a.upGap) && t.have.gold >= R.up[t.lvl]) apply(S, { k: 'upgrade', team: 1 }, ev);
}

function step(S, cmds) {
  const ev = [];
  if (S.over >= 0) return ev;
  S.tick++;
  for (const c of cmds || []) apply(S, c, ev);
  think(S, ev);
  S.teams.forEach((t, team) => {
    if (!t.queue) return;
    t.prog += DT / R.trainSec * (t.have.coal ? R.boost : 1);
    if (t.prog < 1 - 1e-9) return;
    t.prog = 0; t.queue--; t.trained++;
    const u = spawn(S, team);
    ev.push({ k: 'born', team, unit: u.id, x: u.x, y: u.y });
  });
  const walls = solids(S);
  for (const u of S.units) stepUnit(S, u, walls, ev);
  if (S.tick % 4 === 0) {
    for (const u of S.units) see(S.teams[u.team], u, R.sight.unit);
    discover(S, ev);
  }
  return ev;
}

const api = { R, newGame, step, crew, kin, myUnits, seen, eyes, reach };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
