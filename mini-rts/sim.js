/* 게임 규칙. 화면을 모르고, 상태(S)는 순수 JSON이다.
   나도 적도 명령으로만 움직이고 같은 명령이면 항상 같은 결과가 나온다.
   광부 명령은 train, send, pull, scout, upgrade이고 부대 명령은 draft, march, retreat이다.
   철은 광부와 소총 부대가 나눠 쓰고, 석탄은 공장을 돌리고, 금은 곡괭이를 강화한다. */
(function (root) {
'use strict';
const World = typeof module !== 'undefined' && module.exports ? require('./map.js') : root.World;
const { N, E, FLAT, GOLD, BASES, RALLY, SITES, CAMPS } = World, HALF = (SITES.length - 1) / 2;

const R = {
  version: 4,
  tps: 20,
  goal: 10000,
  baseHp: 1500,
  start: { iron: 100, coal: 0, gold: 0 },
  startMiners: 2,
  cost: 50,
  trainSec: 4,
  queueMax: 5,
  cap: 12,
  speed: 2.2,
  dropSec: .25,
  lookSec: 4,
  sight: { unit: 5.2, squad: 6.6, base: 8.2 },
  /* load 한 번에 나르는 양, sec 캐는 시간, amt 묻힌 양 */
  iron: { load: 5, sec: 2, amt: 800 },
  coal: { load: 10, sec: 2, amt: 1000 },
  gold: { load: 20, sec: 3, amt: 360, hill: 9000 },
  /* 공장이 도는 동안 들어오는 철과 금, 뽑는 속도에 곱하는 값 */
  boost: 2,
  /* 곡괭이 강화 값. 한 단계마다 한 번에 캐는 양이 처음 양만큼 더 는다 */
  up: [100, 400, 900],
  /* 광부는 총 든 적이 fear 안에 들어오면 달아나고, 그 일터에는 alarm초 동안 안 간다 */
  miner: { hp: 50, fear: 5, alarm: 25 },
  /* 소총 부대. 적이 near 안에 들어오면 멈춰 서서 range 안을 쏜다. 걷는 병사는 hurt배로 아프게 맞고,
     멈춘 뒤 set초가 지나야 겨눌 수 있다. 그래서 먼저 자리 잡고 기다린 쪽이 이긴다 */
  squad: { men: 6, cost: 120, sec: 10, refill: 15, refillSec: 1.5, hp: 120, dmg: 25, near: 4.4, range: 6.2, aim: .7, load: 2.2, set: 1.2, speed: 2, back: 2.6, hurt: 1.5 },
  camp: { hp: 80, dmg: 16 },
  /* 적은 쉬운 상대다. 광부도 부대도 우리보다 적고 천천히 움직인다 */
  ai: { gap: 26, cap: 8, coalAt: 90, goldAt: 240, sendGap: 45, goldMen: 3, upAt: 300, upGap: 90, men: 5, draftAt: 110, redraft: 45, stay: 18, raidAt: 170 }
};

const DT = 1 / R.tps, DOCK_R = [2.15, 1.3];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/* 비스듬히 내려다보므로 둥근 시야와 사거리가 화면에서는 납작하다 */
const reach = (dx, dy) => Math.hypot(dx, dy / FLAT), far = (a, b) => reach(a.x - b.x, a.y - b.y);
const IRON = o => o.k === 'iron', COAL = o => o.k === 'coal', isGold = o => o.k === 'gold';

function newGame() {
  const S = { v: R.version, tick: 0, over: -1, how: '', nextId: 1, aiAt: R.ai.gap * R.tps, teams: [], ores: [], units: [], squads: [], men: [] };
  for (const { x, y } of BASES) {
    const t = { base: { x, y }, have: Object.assign({}, R.start), got: { iron: 0, coal: 0, gold: 0 }, mined: 0, lvl: 0, queue: 0, prog: 0, sent: 0, scouted: 0, trained: 0, hp: R.baseHp, hit: 0, drill: -1, marched: 0, rest: 0, alarm: SITES.map(() => 0), found: SITES.map(() => 0), seen: new Array(N * N).fill(0) };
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
  for (const c of CAMPS) { const q = squad(S, 2, c, c.ore); c.men.forEach((p, i) => enlist(S, q, i, p)); }
  return S;
}

/* ---------- 안개 ---------- */
/* 한 번이라도 본 칸은 seen에 남는다. 지금 보이는지는 유닛 자리로 그때그때 잰다 */
function see(t, p, r) {
  const h = r * FLAT;
  for (let y = Math.max(0, Math.ceil(p.y - h)); y <= Math.min(E, p.y + h); y++) {
    const w = Math.sqrt(Math.max(0, r * r - (y - p.y) * (y - p.y) / FLAT / FLAT));
    for (let x = Math.max(0, Math.ceil(p.x - w)); x <= Math.min(E, p.x + w); x++) t.seen[y * N + x] = 1;
  }
}
const seen = (S, team, p) => !!S.teams[team].seen[World.cell(p.x, p.y)];
const eyes = (S, team) => [Object.assign({ id: 0, r: R.sight.base }, S.teams[team].base)].concat(myUnits(S, team).map(u => ({ id: u.id, x: u.x, y: u.y, r: R.sight.unit })), S.squads.filter(q => q.team === team).map(q => ({ id: q.id, x: q.x, y: q.y, r: R.sight.squad })));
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
/* 도적이 지키는 금맥은 물리쳐야 캔다 */
const guarded = (S, ore) => S.squads.some(q => q.ore === ore);
const usable = (S, o, team) => o.amt > 0 && S.teams[team].found[o.id] > 0 && !guarded(S, o.id);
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
/* 시키지 않아도 찾아 하는 일. 철이 먼저고, 석탄에 두 명, 그다음이 금이다. 위험한 곳과 방금 빠져나온 곳은 뺀다 */
function work(S, u, first) {
  const t = S.teams[u.team], ok = f => f && (o => f(o) && t.alarm[o.id] < S.tick && !(u.not >= 0 && kin(o, S.ores[u.not])));
  return assign(S, u, ok(first), ok(IRON), ok(S.units.filter(v => v.team === u.team && v.ore >= 0 && COAL(S.ores[v.ore])).length < 2 && COAL), ok(isGold), ok(COAL));
}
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
  const u = { id: S.nextId++, team, x: b.x, y: b.y, st: 'go', t: 0, hp: R.miner.hp, hid: 0, ore: -1, slot: -1, not: -1, to: null, way: null, load: 0, kind: '', face: team ? 1 : -1, born: S.tick };
  if (!work(S, u)) u.st = 'idle';
  const p = rim(b, slotOf(S, u) || waitAt(b, u), BASES[team].r);
  u.x = p.x; u.y = p.y;
  S.units.push(u);
  return u;
}

/* ---------- 명령 ---------- */
/* 누구를 보낼지는 거리에 이 값을 더해 고른다. 손이 빈 광부가 먼저고, 석탄과 금을 캐던 광부는 나중이다 */
const BUSY = { idle: 0, look: 0, go: 0, hide: 1, run: 1, drop: 2, mine: 4, back: 6, scout: 8 };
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
    if (guarded(S, c.ore)) return say('guarded');
    const f = crew(S, c.team, c.ore);
    if (!f.max) return say('empty');
    if (f.used >= f.max) return say('full');
    const to = freeSlot(S, c.team, o => kin(o, goal));
    const pick = nearest(S, myUnits(S, c.team).filter(u => u.ore < 0 || !kin(S.ores[u.ore], goal)), S.ores[to.ore].slots[to.slot]);
    if (!pick) return say('nobody');
    pick.not = -1; pick.hid = 0; assign(S, pick, o => kin(o, goal));
    if (pick.st !== 'back' && pick.st !== 'drop') turn(pick, 'go');
    t.sent++;
    return say('sent', { unit: pick.id, ore: c.ore });
  }
  if (c.k === 'pull') {
    const goal = S.ores[c.ore], men = myUnits(S, c.team).filter(u => u.ore >= 0 && kin(S.ores[u.ore], goal));
    /* 아직 가는 길인 사람이 먼저 빠진다 */
    const pick = men.sort((a, b) => dist(b, goal) - dist(a, goal) || b.id - a.id)[0];
    if (!pick) return say('nobody');
    release(S, pick); pick.not = c.ore;
    const other = work(S, pick);
    if (pick.st !== 'back' && pick.st !== 'drop') turn(pick, other ? 'go' : 'idle');
    return say('pulled', { unit: pick.id, ore: c.ore });
  }
  if (c.k === 'scout') {
    const mine = myUnits(S, c.team), free = mine.filter(u => u.st === 'idle'), out = mine.filter(u => u.to);
    const pick = nearest(S, free.length ? free : out.length ? out : mine, c);
    if (!pick) return say('nobody');
    const p = front(S, pick, c);
    release(S, pick);
    pick.to = p; pick.not = -1; pick.hid = 0;
    if (pick.st !== 'back' && pick.st !== 'drop') turn(pick, 'scout');
    t.scouted++;
    return say('scouted', { unit: pick.id, x: p.x, y: p.y });
  }
  if (c.k === 'draft') {
    if (t.drill >= 0 || squadOf(S, c.team)) return say('hasSquad');
    if (t.have.iron < R.squad.cost) return say('poor');
    t.have.iron -= R.squad.cost; t.drill = 0;
    return say('drafted');
  }
  const q = squadOf(S, c.team);
  if (!q) return say('noSquad');
  if (c.k === 'march') {
    const p = front(S, q, c);
    depart(S, q, 'move', p); t.marched++;
    return say('marched', { squad: q.id, x: p.x, y: p.y });
  }
  if (c.k === 'retreat') { depart(S, q, 'back', RALLY[c.team]); return say('retreated', { squad: q.id }); }
}
/* 갈 수 있는 자리 가운데 찍은 곳에서 가장 가까운 곳. 기지나 광산 위를 찍었으면 그 앞까지 간다 */
function front(S, from, c) {
  let p = World.nearest(c.x, c.y);
  for (const w of solids(S)) if (inside(p, w)) p = rim(w, from, [w.r[0] + .3, w.r[1] + .3]);
  return p;
}

/* ---------- 움직임 ---------- */
/* 몸으로 막는 것들. 작은 덩이는 다 캐면 사라지고, 광산과 바위산은 남는다 */
const solids = S => BASES.concat(SITES.filter((p, i) => S.ores[i].amt > 0 || p.r[0] > 1));
const inside = (p, w) => Math.hypot((p.x - w.x) / w.r[0], (p.y - w.y) / w.r[1]) < 1;
/* 길을 따라 걷고, 광산이나 기지에 닿으면 둘레를 따라 돌아간다. 다 왔으면 true */
function walk(u, p, walls, speed = R.speed) {
  if (!u.way) u.way = World.guide(u.x, u.y, p.x, p.y);
  const q = u.way, d = speed * DT, dx = q.x - u.x, dy = q.y - u.y, L = Math.hypot(dx, dy);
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
  if (t.mined >= R.goal) win(S, u.team, 'goal', ev);
}
function win(S, team, how, ev) {
  if (S.over >= 0) return;
  S.over = team; S.how = how; ev.push({ k: 'over', team, how });
}

const threat = (S, team, p, r) => S.men.some(m => m.team !== team && far(m, p) < r);
/* 총 든 적이 다가오면 하던 일을 놓고 기지로 달아난다. 짐은 들고 간다 */
function fright(S, u, ev) {
  if (u.st === 'run' || u.st === 'hide' || (u.st === 'back' && u.ore < 0 && !u.to)) return;
  const foe = S.men.find(m => m.team !== u.team && far(m, u) < R.miner.fear);
  if (!foe) return;
  if (u.ore >= 0) for (const o of S.ores) if (kin(o, S.ores[u.ore])) S.teams[u.team].alarm[o.id] = S.tick + R.miner.alarm * R.tps;
  if (u.ore >= 0 || u.to) ev.push({ k: 'flee', team: u.team, unit: u.id, from: foe.team, ore: S.squads.find(q => q.id === foe.sq).ore, x: u.x, y: u.y });
  release(S, u); u.to = null;
  if (u.st !== 'drop') { turn(u, u.load ? 'back' : 'run'); u.dock = dock(S.teams[u.team].base, u); }
}

function stepUnit(S, u, walls, ev) {
  fright(S, u, ev);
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
  } else if (u.st === 'run') {
    /* 기지까지 쫓아왔으면 안으로 숨는다 */
    if (walk(u, u.dock, walls)) { const h = threat(S, u.team, t.base, R.sight.base); turn(u, h ? 'hide' : 'idle'); u.hid = h ? 1 : 0; }
  } else if (u.st === 'hide') {
    if (!threat(S, u.team, t.base, R.sight.base)) { u.hid = 0; turn(u, 'idle'); }
  } else if (work(S, u)) turn(u, 'go');
  else { const p = waitAt(t.base, u); if (dist(u, p) > .05) walk(u, p, walls); }
}

/* ---------- 부대 ---------- */
/* 편은 셋이다. 0은 나, 1은 적, 2는 금맥을 지키는 도적. 부대(squad)는 길을 찾아 움직이고 병사(men)는 그 안의 제 자리로 걷는다 */
const squadOf = (S, team) => S.squads.find(q => q.team === team), menOf = (S, q) => S.men.filter(m => m.sq === q.id);
const full = team => team ? R.ai.men : R.squad.men;
function squad(S, team, p, ore) {
  const q = { id: S.nextId++, team, ore, x: p.x, y: p.y, st: 'hold', to: null, way: null, dir: { x: 0, y: team ? 1 : -1 }, trail: [], quiet: 0, since: S.tick, fill: 0 };
  S.squads.push(q);
  return q;
}
function enlist(S, q, i, p) {
  const m = { id: S.nextId++, team: q.team, sq: q.id, i, x: p.x, y: p.y, hp: q.team > 1 ? R.camp.hp : R.squad.hp, st: 'stand', t: 0, load: 0, at: 0, face: q.ore >= 0 ? Math.sign(S.ores[q.ore].x - p.x) || 1 : q.team ? -1 : 1 };
  S.men.push(m);
  return m;
}
function depart(S, q, st, to) {
  q.st = st; q.to = { x: to.x, y: to.y }; q.way = null; q.quiet = 0;
  menOf(S, q).sort((a, b) => a.i - b.i).forEach((m, i) => { m.i = i; });
}
/* 멈춰 서서 p 쪽을 본다 */
function halt(S, q, p) {
  const L = p ? dist(p, q) : 0;
  if (L > .1) q.dir = { x: (p.x - q.x) / L, y: (p.y - q.y) / L };
  q.st = 'hold'; q.way = null; q.quiet = 0; q.since = S.tick;
}
/* 부대 q에서 r 안에 있는 적 가운데 m이 쏠 가장 가까운 상대. 사거리는 부대끼리 한가운데로 재서, 뒷줄도 같이 쏘고
   앞줄이 쓰러진 부대의 뒷줄도 맞는다. 총 든 적이 먼저고, 그다음이 광부, 마지막이 기지다 */
function target(S, q, r, m = q) {
  let best = null, bd = 1e9;
  const pick = e => { const d = far(e, m); if (d < bd) { bd = d; best = e; } };
  for (const s of S.squads) if (s.team !== q.team) { const all = far(s, q) < r; for (const e of menOf(S, s)) if (e.hp > 0 && (all || far(e, q) < r)) pick(e); }
  if (!best) for (const u of S.units) if (u.team !== q.team && u.hp > 0 && !u.hid && far(u, q) < r) pick(u);
  if (best || q.team > 1) return best;
  const b = S.teams[1 - q.team].base, w = BASES[1 - q.team].r, p = rim(b, m, w);
  return far(rim(b, q, w), q) < r ? { id: -1, team: 1 - q.team, x: p.x, y: p.y } : null;
}
/* 지나온 길을 back만큼 거슬러 올라간 자리와 그때의 방향 */
function along(q, back) {
  let a = q;
  for (let i = q.trail.length - 1; i >= 0; i--) {
    const b = q.trail[i], L = dist(a, b);
    if (L > .01 && (L >= back || !i)) { const k = Math.min(1, back / L); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: (a.x - b.x) / L, dy: (a.y - b.y) / L }; }
    back -= L; a = b;
  }
  return { x: q.x, y: q.y, dx: q.dir.x, dy: q.dir.y };
}
/* 병사가 설 자리. 걸을 때는 두 줄로 길을 따라가고, 서면 적을 보고 앞뒤 두 줄로 벌려 선다. 나무나 물이면 안쪽으로 당긴다 */
function post(S, q, m, walls) {
  if (q.ore >= 0) return m;
  let c = q, x, y;
  if (q.st !== 'hold') {
    const side = m.i % 2 ? .36 : -.36;
    c = along(q, .15 + (m.i >> 1) * .82); x = -c.dy * side; y = c.dx * side * .85;
  } else {
    const f = q.dir, file = m.i % 3 - 1, rank = m.i < 3 ? 0 : 1, lean = Math.abs(f.x) > Math.abs(f.y) ? -Math.sign(f.x) * file * .3 : 0;
    x = -f.y * file * .95 - f.x * rank * 1.05 + lean; y = (f.x * file * .95 - f.y * rank * 1.05) * .88;
  }
  for (const k of [1, .6, .3]) { const p = { x: c.x + x * k, y: c.y + y * k }; if (World.open[World.cell(p.x, p.y)] && !walls.some(w => inside(p, w))) return p; }
  return { x: c.x, y: c.y };
}
function stepSquad(S, q, walls, ev) {
  if (q.team > 1) return;
  const t = S.teams[q.team], men = menOf(S, q), x = q.x, y = q.y;
  if (q.st === 'hold') {
    /* 싸움이 끝나면 가던 길을 마저 간다 */
    q.quiet = men.some(m => m.at) ? 0 : q.quiet + DT;
    if (q.to && q.quiet > .9) depart(S, q, 'move', q.to);
  } else {
    const foe = q.st === 'move' && target(S, q, R.squad.near), on = q.way || q.to;
    /* 적 쪽으로 가다가 만나면 선다. 물러나는 길이면 그냥 간다 */
    if (foe && (foe.x - x) * (on.x - x) + (foe.y - y) * (on.y - y) > 0) halt(S, q, foe);
    else if (!men.some(m => dist(m, q) > 3.4) && walk(q, q.to, walls, q.st === 'back' ? R.squad.back : R.squad.speed)) {
      const home = dist(q, RALLY[q.team]) < 1;
      q.to = null; halt(S, q, target(S, q, R.sight.squad) || (home ? { x: q.x, y: q.y + (q.team ? 1 : -1) } : null));
    }
    const L = Math.hypot(q.x - x, q.y - y);
    if (L > .02 && q.st !== 'hold') q.dir = { x: (q.x - x) / L, y: (q.y - y) / L };
    const last = q.trail[q.trail.length - 1];
    if (!last || dist(last, q) > .3) { q.trail.push({ x: q.x, y: q.y }); if (q.trail.length > 10) q.trail.shift(); }
  }
  /* 기지 앞에 서 있으면 다친 사람이 낫고, 철을 내고 빈자리를 채운다 */
  if (q.st !== 'hold' || dist(q, RALLY[q.team]) > 3.5 || men.some(m => m.at)) { q.fill = 0; return; }
  for (const m of men) m.hp = Math.min(R.squad.hp, m.hp + 20 * DT);
  if (men.length >= full(q.team) || t.have.iron < R.squad.refill) { q.fill = 0; return; }
  if ((q.fill += DT / R.squad.refillSec * (t.have.coal ? R.boost : 1)) < 1) return;
  q.fill = 0; t.have.iron -= R.squad.refill;
  let i = 0; while (men.some(m => m.i === i)) i++;
  enlist(S, q, i, rim(t.base, q, BASES[q.team].r));
  ev.push({ k: 'refill', team: q.team, n: R.squad.refill });
}
function stepMan(S, m, walls, ev) {
  if (m.hp <= 0) return;
  const A = R.squad, q = S.squads.find(s => s.id === m.sq), p = post(S, q, m, walls), d = dist(m, p);
  if (q.st !== 'hold' || d > .07) {
    /* 뒤처졌으면 조금 서둘러 걷는다. 걷는 동안에는 겨누지도 재지도 못한다 */
    const v = Math.min(d, (q.st === 'back' ? A.back : A.speed) * (1 + Math.min(.8, d * .6)) * DT), dx = d > .01 ? (p.x - m.x) / d : 0, dy = d > .01 ? (p.y - m.y) / d : 0;
    m.x += dx * v; m.y += dy * v; m.st = 'walk'; m.t = -A.set; m.at = 0;
    if (Math.abs(dx) > .25) m.face = dx > 0 ? 1 : -1;
    return;
  }
  m.x = p.x; m.y = p.y;
  if (m.load > 0) m.load -= DT;
  if (m.t < 0) m.t += DT;
  const e = target(S, q, A.range, m);
  m.at = e ? e.id : 0; m.st = m.load > 0 ? 'load' : e ? 'aim' : 'stand';
  if (e) m.face = e.x < m.x ? -1 : 1; else if (Math.abs(q.dir.x) > .3 && q.ore < 0) m.face = q.dir.x > 0 ? 1 : -1;
  if (m.st !== 'aim') { m.t = Math.min(m.t, 0); return; }
  /* 한꺼번에 쏘지 않고 차례로 번진다 */
  if ((m.t += DT) < A.aim + m.i * .11) return;
  m.t = 0; m.load = A.load;
  const dmg = m.team > 1 ? R.camp.dmg : A.dmg, t = S.teams[e.team];
  if (e.id < 0) { t.hp = Math.max(0, t.hp - dmg); t.hit = S.tick; } else e.hp -= dmg * (e.sq && e.st === 'walk' ? A.hurt : 1);
  ev.push({ k: 'shot', team: m.team, man: m.id, x: m.x, y: m.y, face: m.face, tx: e.x, ty: e.y, foe: e.team, unit: e.id });
  if (e.id < 0 && !t.hp) win(S, m.team, 'base', ev);
}
/* 쓰러진 사람을 치우고, 아무도 안 남은 부대는 없앤다 */
function bury(S, ev) {
  const dead = e => e.hp <= 0;
  for (const e of S.men.filter(dead)) ev.push({ k: 'fall', team: e.team, man: 1, unit: e.id, x: e.x, y: e.y, face: e.face });
  for (const u of S.units.filter(dead)) { release(S, u); ev.push({ k: 'fall', team: u.team, man: 0, unit: u.id, x: u.x, y: u.y, face: u.face }); }
  S.men = S.men.filter(e => !dead(e)); S.units = S.units.filter(u => !dead(u));
  for (const q of S.squads.slice()) if (!menOf(S, q).length) {
    S.squads.splice(S.squads.indexOf(q), 1);
    if (q.team < 2) S.teams[q.team].rest = S.tick + R.ai.redraft * R.tps;
    ev.push({ k: 'wiped', team: q.team, ore: q.ore, x: q.x, y: q.y });
  }
}

/* 적 부대. 먼저 자기 땅 금맥을 되찾고, 그다음에는 우리가 석탄이나 금을 캐는 곳 가운데 저희 쪽에서 가까운 데부터 친다 */
function general(S, ev) {
  const t = S.teams[1], a = R.ai, sec = S.tick / R.tps, q = squadOf(S, 1), give = (k, p) => apply(S, Object.assign({}, p, { k, team: 1 }), ev);
  if (S.tick % R.tps) return;
  if (!q) { if (sec >= a.draftAt && S.tick >= t.rest && t.drill < 0 && t.have.iron >= R.squad.cost) give('draft'); return; }
  const men = menOf(S, q), home = dist(q, RALLY[1]) < 2.5;
  if (q.st === 'back') return;
  if (men.length < 3 && !home) return give('retreat');
  if (q.to || men.some(m => m.at)) return;
  /* 보이는 부대에는 다가가고, 기지가 맞으면 돌아와 막는다 */
  const foe = S.men.filter(m => !m.team && far(m, q) < R.sight.squad + 2)[0];
  if (foe) return give('march', { x: foe.x, y: foe.y });
  if (t.hit && S.tick - t.hit < 4 * R.tps && far(q, t.base) > 6) return give('march', { x: t.base.x, y: t.base.y + 3 });
  if (men.length < a.men && home && t.have.iron >= R.squad.refill) return;
  if (S.tick - q.since < (home ? 4 : a.stay) * R.tps) return;
  if (men.length < a.men - 1) return give('march', RALLY[1]);
  const camp = CAMPS.filter(c => S.ores[c.ore].side === 1 && c.men.length < 5 && guarded(S, c.ore)).sort((c, d) => c.men.length - d.men.length)[0];
  if (camp) return give('march', S.ores[camp.ore]);
  const dig = sec < a.raidAt ? [] : S.ores.filter(o => !IRON(o) && o.slots.some(s => s.by && S.units.some(u => u.id === s.by && !u.team))).sort((o, p) => dist(o, RALLY[1]) - dist(p, RALLY[1]));
  give('march', dig[0] || { x: GOLD.x, y: GOLD.y - 3.6 });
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
    if (!due(from, a.sendGap) || t.alarm[o.id] > S.tick || crew(S, 1, o.id).used >= men) continue;
    apply(S, t.found[o.id] ? { k: 'send', team: 1, ore: o.id } : { k: 'scout', team: 1, x: o.x, y: o.y - 2.6 }, ev);
  }
  if (due(a.upAt, a.upGap) && t.have.gold >= R.up[t.lvl]) apply(S, { k: 'upgrade', team: 1 }, ev);
  general(S, ev);
}

/* 우리 눈에 보이는데 적이 없으면 그 일터는 다시 안전하다 */
function calm(S) {
  S.teams.forEach((t, team) => S.ores.forEach(o => {
    if (t.alarm[o.id] > S.tick && !threat(S, team, o, R.squad.range + 1) && eyes(S, team).some(e => far(o, e) < e.r)) t.alarm[o.id] = 0;
  }));
}

function step(S, cmds) {
  const ev = [];
  if (S.over >= 0) return ev;
  S.tick++;
  for (const c of cmds || []) apply(S, c, ev);
  think(S, ev);
  S.teams.forEach((t, team) => {
    if (t.drill >= 0 && (t.drill += DT / R.squad.sec * (t.have.coal ? R.boost : 1)) >= 1) {
      const b = rim(t.base, RALLY[team], BASES[team].r), q = squad(S, team, b, -1);
      t.drill = -1;
      for (let i = 0; i < full(team); i++) enlist(S, q, i, { x: b.x + (i % 3 - 1) * .4, y: b.y + (i < 3 ? 0 : .3) });
      depart(S, q, 'move', RALLY[team]); ev.push({ k: 'mustered', team, squad: q.id, x: b.x, y: b.y });
    }
    if (!t.queue) return;
    t.prog += DT / R.trainSec * (t.have.coal ? R.boost : 1);
    if (t.prog < 1 - 1e-9) return;
    t.prog = 0; t.queue--; t.trained++;
    const u = spawn(S, team);
    ev.push({ k: 'born', team, unit: u.id, x: u.x, y: u.y });
  });
  const walls = solids(S);
  for (const q of S.squads) stepSquad(S, q, walls, ev);
  for (const m of S.men) stepMan(S, m, walls, ev);
  bury(S, ev);
  for (const u of S.units) stepUnit(S, u, walls, ev);
  if (S.tick % 4 === 0) {
    for (const u of S.units) see(S.teams[u.team], u, R.sight.unit);
    for (const q of S.squads) if (q.team < 2) see(S.teams[q.team], q, R.sight.squad);
    discover(S, ev);
    calm(S);
  }
  return ev;
}

const api = { R, newGame, step, crew, kin, myUnits, squadOf, menOf, guarded, seen, eyes, reach };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
