/* 화면 없이 규칙만 검사한다. 실행: node mini-rts/sim.test.js */
const assert = require('assert');
const World = require('./map.js'), Sim = require('./sim.js');
const { R } = Sim, { N, E, T, SITES, BASES, CAMPS, RALLY, GOLD } = World;

/* 광물 번호. 아래쪽 편의 철, 탄광, 가장 가까운 금맥과 한가운데 금광 */
const IRON = 0, COAL = 3, VEIN = CAMPS[1].ore, HILL = SITES.length - 1, VEINS = CAMPS.map(c => c.ore).filter(o => o < 8);
const total = S => S.ores.reduce((a, o) => a + o.amt, 0) + S.teams.reduce((a, t) => a + t.got.iron + t.got.coal + t.got.gold, 0) + S.units.reduce((a, u) => a + u.load, 0);
const clock = S => { const s = Math.round(S.tick / R.tps); return `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2)}초`; };
const kinds = (ev, team) => ev.filter(e => e.team === team).map(e => e.k);
const cmd = (k, more) => Object.assign({ k, team: 0 }, more), train = cmd('train'), upgrade = cmd('upgrade'), draft = cmd('draft'), retreat = cmd('retreat');
const send = ore => cmd('send', { ore }), pull = ore => cmd('pull', { ore }), scout = (x, y) => cmd('scout', { x, y }), march = (x, y) => cmd('march', { x, y });
const run = (S, sec, each) => { const ev = []; for (let i = 0; i < sec * R.tps; i++) { ev.push(...Sim.step(S, [])); if (each && each(S, ev)) break; } return ev; };
/* 도적도 적 부대도 없는 판. 광부 규칙만 볼 때 쓴다 */
const quiet = () => { const S = Sim.newGame(); S.squads = []; S.men = []; S.teams[1].rest = 1e9; return S; };
/* 부대를 바로 세운다 */
const field = (S, team, x, y) => {
  S.teams[team].drill = .9999; Sim.step(S, []);
  const q = Sim.squadOf(S, team); q.x = x; q.y = y; q.to = null; q.st = 'hold'; q.trail = []; q.since = 1e9;
  for (const m of Sim.menOf(S, q)) { m.x = x + (m.i % 3 - 1) * .5; m.y = y + (m.i < 3 ? 0 : .5); }
  return q;
};
const men = (S, team) => { const q = Sim.squadOf(S, team); return q ? Sim.menOf(S, q).length : 0; };

/* 지도: 양쪽이 똑같고, 중요한 곳은 모두 걸어서 갈 수 있다 */
{
  assert.strictEqual(N, 81);
  for (let i = 0; i < N * N; i++) assert.strictEqual(T[i], T[N * N - 1 - i], '반 바퀴 돌리면 같은 지도');
  const S = Sim.newGame();
  for (const o of S.ores) for (const s of o.slots) assert(World.open[World.cell(s.x, s.y)], '광물 옆자리는 막혀 있지 않다');
  for (const m of S.men) assert(World.open[World.cell(m.x, m.y)], '도적 자리도 막혀 있지 않다');
  for (const b of BASES) for (const o of SITES) {
    let p = { x: b.x, y: b.y + (b.y > 40 ? -2 : 2) }, n = 0;
    const to = World.nearest(o.x, o.y + (b.y > 40 ? 1.7 : -1.7));
    while ((p.x !== to.x || p.y !== to.y) && n++ < 200) { p = World.guide(p.x, p.y, to.x, to.y); assert(World.open[World.cell(p.x, p.y)]); }
    assert(n < 200, '길이 이어진다');
  }
}

/* 걷는 중인데 3초 동안 거의 그 자리면 어딘가에 걸린 것이다 */
function watch(S, from) {
  for (const u of S.units.concat(S.squads)) {
    const f = from.get(u.id);
    if (!f || f.st !== u.st || Math.hypot(u.x - f.x, u.y - f.y) > .5) from.set(u.id, { st: u.st, x: u.x, y: u.y, tick: S.tick });
    else if (['go', 'back', 'scout', 'run', 'move'].includes(u.st)) assert(S.tick - f.tick < 3 * R.tps, `걸렸다 ${u.st} ${u.x.toFixed(1)},${u.y.toFixed(1)}`);
  }
}

function play(name, brain, maxSec = 900) {
  const S = Sim.newGame(), from = new Map(), fell = [0, 0, 0];
  let sum = total(S);
  while (S.over < 0 && S.tick < maxSec * R.tps) {
    const ev = Sim.step(S, brain(S) || []);
    for (const e of ev) if (e.k === 'fall') { if (e.man) fell[e.team]++; else sum = total(S); }
    assert.strictEqual(total(S), sum, '광물은 새로 생기지 않고, 짐을 든 광부가 쓰러질 때만 사라진다');
    watch(S, from);
    for (const t of S.teams) assert(t.have.iron >= 0 && t.have.coal >= 0 && t.have.gold >= 0 && t.queue <= R.queueMax && t.lvl <= R.up.length);
    for (const team of [0, 1]) assert(Sim.myUnits(S, team).length + S.teams[team].queue <= R.cap && men(S, team) <= R.squad.men && S.squads.filter(q => q.team === team).length < 2);
    for (const o of S.ores) for (const s of o.slots) if (s.by) {
      const u = S.units.find(v => v.id === s.by);
      assert(u && (s.team === u.team || s.team < 0) && S.ores[u.ore] === o && o.slots[u.slot] === s, '자리와 광부가 서로 맞아야 한다');
    }
    for (const u of S.units) {
      assert(u.x >= 0 && u.x <= E && u.y >= 0 && u.y <= E, '광부는 맵 밖으로 나가지 않는다');
      assert(World.open[World.cell(u.x, u.y)], '물, 나무, 바위, 집을 밟지 않는다');
      if (u.ore >= 0) assert(S.teams[u.team].found[u.ore] && !Sim.guarded(S, u.ore), '찾아서 도적을 물리친 곳만 캔다');
    }
    for (const m of S.men) assert(S.squads.some(q => q.id === m.sq) && m.hp > 0);
  }
  console.log(name.padEnd(12), S.over < 0 ? '승부 안 남' : S.over ? '적 승리' : '내 승리', clock(S),
    '| 모은 양', S.teams.map(t => t.mined).join(' : '), '| 광부', [0, 1].map(t => Sim.myUnits(S, t).length).join(' : '), '| 잃은 병사', fell.slice(0, 2).join(' : '), '| 강화', S.teams.map(t => t.lvl).join(' : '));
  assert(S.over >= 0, '승부는 반드시 난다');
  return S;
}

/* 안내를 따라 하는 사람. lag초쯤 보다가 누르고, 한 번 누르면 tap초를 쓴다. skip에 적은 것은 안 한다 */
const guided = ({ lag = 4, tap = 2.2, skip = '', coalMen = 2, goldMen = 4 } = {}) => {
  let busy = 0, wish = '', since = 0;
  const yes = k => !skip.includes(k);
  return S => {
    const t = S.teams[0], sec = S.tick / R.tps, n = Sim.myUnits(S, 0).length, out = S.units.some(u => u.team === 0 && u.to), q = Sim.squadOf(S, 0), left = men(S, 0);
    if (sec < busy) return [];
    const crew = o => Sim.crew(S, 0, o), want = (o, m) => t.found[o] && !Sim.guarded(S, o) && S.ores[o].amt > 0 && t.alarm[o] < S.tick && crew(o).used < Math.min(m, crew(o).max);
    const home = q && Math.hypot(q.x - RALLY[0].x, q.y - RALLY[0].y) < 3, fight = q && Sim.menOf(S, q).some(m => m.at), vein = [VEIN, ...VEINS].find(o => Sim.guarded(S, o)), free = VEINS.find(o => want(o, 2));
    let w = null;
    if (q && q.st !== 'back' && !home && left <= 2) w = retreat;
    else if (yes('up') && t.lvl < R.up.length && t.have.gold >= R.up[t.lvl]) w = upgrade;
    else if (yes('coal') && !t.found[COAL] && n >= 5 && !out) w = scout(41.2, 59.4);
    else if (yes('coal') && want(COAL, coalMen)) w = send(COAL);
    else if (yes('army') && !t.found[VEIN] && n >= 7 && t.got.coal >= 10 && !out) w = scout(56.6, 65.4);
    else if (yes('army') && !q && t.drill < 0 && n >= 7 && (t.found[VEIN] || !yes('coal')) && t.have.iron >= R.squad.cost) w = draft;
    else if (q && q.st === 'hold' && !fight && !q.to && (!home || left >= 6 || t.have.iron < R.squad.refill)) {
      const foe = S.men.find(m => m.team === 1 && Math.hypot(m.x - q.x, m.y - q.y) < 7);
      if (foe && left >= 3) w = march(foe.x, foe.y);
      else if (vein !== undefined && left >= 4) w = march(S.ores[vein].x, S.ores[vein].y);
      else if (left < 5 && !home) w = retreat;
      else if (Math.hypot(q.x - 40, q.y - 43.6) > 2) w = march(40, 43.6);
    }
    if (!w && free !== undefined && !out) w = send(free);
    if (!w && yes('hill') && !out && want(HILL, goldMen)) w = send(HILL);
    if (!w && n + t.queue < R.cap && t.have.iron >= R.cost && t.queue < 2) w = train;
    if (!w) { wish = ''; return []; }
    const key = w.k + (w.ore === undefined ? '' : w.ore) + (w.x ? Math.round(w.x) : '');
    if (wish !== key) { wish = key; since = sec; }
    if (sec - since < (w.k === 'train' ? 0 : lag)) return [];
    busy = sec + tap; wish = '';
    return [w];
  };
};

const idle = play('가만히 있기', () => []);
const blind = play('뽑기만', guided({ skip: 'coal army hill' }));
const good = play('안내대로', guided());
const slow = play('천천히', guided({ lag: 10, tap: 5, coalMen: 1, goldMen: 2 }));
const cold = play('석탄 없이', guided({ skip: 'coal' }));
const dull = play('강화 없이', guided({ skip: 'up' }));
assert.strictEqual(idle.over, 1, '가만히 있으면 진다');
assert(idle.tick > 480 * R.tps, '그래도 배울 시간은 8분이 넘는다');
assert.strictEqual(blind.over, 1, '밖으로 안 나가면 본진 철만으로는 못 이긴다');
assert(good.over === 0 && good.tick < 420 * R.tps, '안내대로 하면 7분 안에 이긴다');
assert.strictEqual(slow.over, 0, '느긋하게 눌러도 이긴다');
assert(cold.tick > good.tick * 1.2 && dull.tick > good.tick * 1.2, '석탄도 강화도 저마다 값을 한다');

/* 명령 거절 */
{
  const S = Sim.newGame(), one = c => kinds(Sim.step(S, [c]), 0);
  assert.deepStrictEqual(kinds(Sim.step(S, [train, train, train]), 0), ['queued', 'queued', 'poor']);
  assert.deepStrictEqual(one(send(IRON)), ['nobody']);
  assert.deepStrictEqual(one(send(COAL)), ['unknown']);
  assert.deepStrictEqual(one(upgrade), ['noGold']);
  assert.deepStrictEqual(one(draft), ['poor']);
  assert.deepStrictEqual(one(march(40, 50)), ['noSquad']);
  assert.deepStrictEqual(one(retreat), ['noSquad']);
  S.teams[0].found[VEIN] = 1; S.teams[0].have.iron = 500;
  assert.deepStrictEqual(one(send(VEIN)), ['guarded']);
  assert.deepStrictEqual(kinds(Sim.step(S, [draft, draft]), 0), ['drafted', 'hasSquad'], '부대는 하나뿐이다');
  assert.strictEqual(S.teams[0].have.iron, 500 - R.squad.cost);
  S.teams[0].lvl = R.up.length;
  assert.deepStrictEqual(one(upgrade), ['best']);
}

/* 석탄: 처음에는 어둠 속에 있고, 찾으면 바로 캔다. 있는 동안만 공장이 돌아 철이 두 배가 된다 */
{
  const S = quiet(), t = S.teams[0];
  assert(!t.found[COAL] && t.found.slice(0, 3).every(Boolean) && S.ores.filter(o => t.found[o.id]).length === 3, '처음에는 본진 철만 보인다');
  let ev = run(S, 12);
  assert(ev.some(e => e.k === 'drop' && e.team === 0) && ev.every(e => !e.hot && (e.k !== 'drop' || e.n === R.iron.load)), '석탄이 없으면 캔 만큼만');
  Sim.step(S, [scout(41, 59)]);
  const u = S.units.find(v => v.team === 0 && v.to);
  ev = run(S, 25);
  const at = ev.findIndex(e => e.k === 'run' && e.team === 0), after = ev.slice(at).filter(e => e.k === 'drop' && e.team === 0 && e.kind === 'iron');
  assert(ev.some(e => e.k === 'found' && e.team === 0 && e.ore === COAL) && u.ore === COAL, '찾으러 간 광부가 그대로 캔다');
  assert(at > 0 && after.length && after[0].hot && after[0].n === R.iron.load * R.boost, '석탄이 들어오면 공장이 돈다');
  /* 한 명 빼면 다른 일을 찾고, 빠져나온 곳으로 바로 돌아가지 않는다 */
  assert.deepStrictEqual(kinds(Sim.step(S, [pull(COAL)]), 0), ['pulled']);
  run(S, 6); assert(Sim.crew(S, 0, COAL).used === 0 && u.ore >= 0 && S.ores[u.ore].k === 'iron');
  assert.deepStrictEqual(kinds(Sim.step(S, [pull(COAL)]), 0), ['nobody']);
  /* 태운 만큼 줄고, 다 타면 멈춘다 */
  t.found[COAL] = 0; t.have.coal = 3; u.load = 0; u.kind = '';
  const seen = t.seen.slice(); t.seen.fill(0);
  ev = run(S, 20); t.seen = seen;
  const hot = ev.filter(e => e.k === 'drop' && e.team === 0 && e.hot).length;
  assert(hot === 3 && t.have.coal === 0 && ev.some(e => e.k === 'stop' && e.team === 0), '철 한 짐에 석탄 하나');
  /* 공장이 돌면 광부도 부대도 두 배 빨리 나온다 */
  const born = coal => { const G = quiet(); G.teams[0].have.coal = coal; Sim.step(G, [train]); let n = 1; while (!G.teams[0].trained) { Sim.step(G, []); n++; } return n; };
  assert(Math.abs(born(0) - R.trainSec * R.tps) <= 1 && Math.abs(born(99) - R.trainSec * R.tps / R.boost) <= 1);
  const drilled = coal => { const G = quiet(); G.teams[0].have = { iron: 200, coal, gold: 0 }; Sim.step(G, [draft]); let n = 1; while (!Sim.squadOf(G, 0)) { Sim.step(G, []); n++; } return n; };
  assert(Math.abs(drilled(0) - R.squad.sec * R.tps) <= 1 && Math.abs(drilled(99) - R.squad.sec * R.tps / R.boost) <= 1);
}

/* 금: 강화할 때마다 한 번에 캐는 양이 는다 */
{
  const S = quiet(), t = S.teams[0];
  t.have.gold = R.up[0] + R.up[1] - 1;
  assert.deepStrictEqual(kinds(Sim.step(S, [upgrade, upgrade]), 0), ['upgraded', 'noGold']);
  assert(t.lvl === 1 && t.have.gold === R.up[1] - 1);
  const drops = run(S, 20).filter(e => e.k === 'drop');
  assert(drops.some(e => e.team === 0 && e.n === R.iron.load * 2) && drops.filter(e => e.team === 1).every(e => e.n === R.iron.load), '강화한 편만 많이 캔다');
}

/* 안개와 정찰 */
{
  const S = quiet(), foe = S.teams[1].base;
  assert(!Sim.seen(S, 0, GOLD) && !Sim.seen(S, 0, foe), '처음에는 내 기지 둘레만 보인다');
  const known = () => S.teams[0].seen.reduce((a, v) => a + v, 0), before = known();
  Sim.step(S, [scout(11, 60)]);
  const who = S.units.find(u => u.team === 0 && u.to);
  const ev = Sim.step(S, [scout(40, 42.5)]);
  assert.strictEqual(ev.find(e => e.k === 'scouted').unit, who.id, '이미 나가 있는 광부가 방향만 바꾼다');
  let found = 0;
  for (let i = 0; i < 30 * R.tps && !found; i++) if (Sim.step(S, []).some(e => e.k === 'found' && e.team === 0 && e.ore === HILL)) found = i;
  assert(found && known() > before * 1.5 && !Sim.seen(S, 0, foe), '걸어간 둘레가 밝아지고 금광을 찾는다');
  run(S, 8);
  assert(who.to === null && who.ore === HILL, '금광에 닿은 광부는 바로 캔다');
  assert.deepStrictEqual(kinds(Sim.step(S, [send(HILL)]), 0), ['sent']);
  /* 아무것도 없는 곳에 보내면 둘러보고 일하러 돌아온다 */
  const one = quiet(); Sim.step(one, [scout(31, 73)]);
  const u = one.units.find(v => v.to); let looked = false;
  run(one, 30, () => { looked = looked || u.st === 'look'; });
  assert(looked && u.to === null && u.ore >= 0 && one.ores[u.ore].k === 'iron');
  /* 적 진영에 다녀온 광부는 거기 눌러앉지 않는다 */
  const far = quiet(); Sim.step(far, [scout(41, 16)]);
  const spy = far.units.find(v => v.to); run(far, 90);
  assert(far.teams[0].found[COAL + 8] && spy.to === null && spy.ore >= 0 && far.ores[spy.ore].side !== 1);
  /* 금맥 자리는 먼저 온 쪽이 차지한다 */
  const two = quiet(), v = S.ores[VEIN]; Sim.step(two, [scout(v.x, v.y)]); run(two, 16);
  assert(two.teams[0].found[VEIN] && Sim.crew(two, 0, VEIN).used === 1 && Sim.crew(two, 0, VEIN).max === 2);
  two.teams[1].found[VEIN] = 1;
  assert.deepStrictEqual(Sim.crew(two, 1, VEIN), { used: 0, max: 1 });
  /* 물이나 숲을 눌러도 가장 가까운 땅으로 간다 */
  const wet = T.findIndex((k, i) => k === World.WATER && i > N * 40), p = World.nearest(wet % N, Math.floor(wet / N));
  assert(World.open[World.cell(p.x, p.y)]);
}

/* 광산이나 기지를 콕 찍어도, 그 너머로 보내도 걸리지 않고 도착한다. 광부도 부대도 같다 */
{
  const S = quiet(), from = new Map();
  S.teams[1].have.iron = 0; R.ai.draftAt += 1e6;
  const spots = [[41.2, 59.4], [41.2, 56], [40, 40], [40, 36], [40, 43], [42, 17], [40, 13], [44.3, 15.4], [40, 24], [40, 40], [40, 67], [25.4, 68], [56.6, 65.4], [21, 42.4], [21, 40], [11, 60], [69, 20], [75, 74]];
  for (const [x, y] of spots) {
    Sim.step(S, [scout(x, y)]);
    const u = S.units.find(v => v.team === 0 && v.to), to = u.to;
    for (let i = 0; i < 90 * R.tps && u.st === 'scout'; i++) { Sim.step(S, []); watch(S, from); }
    assert(u.st !== 'scout' && Math.hypot(to.x - x, to.y - y) < 3.4, `${x},${y}에 도착한다`);
    S.units = S.units.filter(v => v === u);
    for (const o of S.ores) for (const s of o.slots) s.by = 0;
    u.ore = u.slot = -1; u.to = null; u.st = 'idle'; S.teams.forEach(t => t.found.fill(0));
  }
  S.units = []; const q = field(S, 0, RALLY[0].x, RALLY[0].y);
  S.teams[1].hp = 1e9;
  for (const [x, y] of spots) {
    if (Math.hypot(x - BASES[1].x, y - BASES[1].y) < 8) continue;
    Sim.step(S, [march(x, y)]);
    for (let i = 0; i < 120 * R.tps && q.st === 'move'; i++) { Sim.step(S, []); watch(S, from); }
    run(S, 2.5);
    assert(q.st === 'hold' && Math.hypot(q.x - x, q.y - y) < 3.4, `부대가 ${x},${y}에 도착한다`);
    for (const m of Sim.menOf(S, q)) assert(m.st === 'stand' && World.open[World.cell(m.x, m.y)] && Math.hypot(m.x - q.x, m.y - q.y) < 1.8, '제자리에 줄을 맞춰 선다');
  }
  R.ai.draftAt -= 1e6;
}

/* 도적과 부대. 광부는 못 가고, 부대가 이기면 그때부터 캘 수 있다 */
{
  const S = Sim.newGame(), v = S.ores[VEIN], t = S.teams[0];
  Sim.step(S, [scout(v.x, v.y)]);
  let ev = run(S, 30);
  assert(t.found[VEIN] && ev.some(e => e.k === 'flee' && e.team === 0 && e.from === 2) && !ev.some(e => e.k === 'fall' && e.team === 0), '광부는 도적을 보면 달아나고, 다치지 않는다');
  t.have.iron = 400; Sim.step(S, [draft]); run(S, R.squad.sec + 6);
  assert.strictEqual(men(S, 0), R.squad.men);
  Sim.step(S, [march(v.x, v.y)]);
  ev = run(S, 90, () => !Sim.guarded(S, VEIN));
  const lost = R.squad.men - men(S, 0);
  assert(!Sim.guarded(S, VEIN) && ev.some(e => e.k === 'wiped' && e.team === 2 && e.ore === VEIN) && lost <= 2, '여섯 명이면 도적 셋을 이긴다. 잃은 사람 ' + lost);
  assert.deepStrictEqual(kinds(Sim.step(S, [send(VEIN)]), 0), ['sent']);
  /* 물러나면 기지 앞에서 철을 내고 빈자리를 채운다 */
  for (const m of Sim.menOf(S, Sim.squadOf(S, 0)).slice(2)) m.hp = 0;
  Sim.step(S, [retreat]); t.have.iron = 1000; const had = t.got.iron;
  ev = run(S, 60, () => men(S, 0) === R.squad.men);
  assert(men(S, 0) === R.squad.men && ev.filter(e => e.k === 'refill' && e.team === 0).length === R.squad.men - 2, '두 명이 여섯 명이 된다');
  assert(had <= t.got.iron);
}

/* 먼저 자리 잡고 기다린 쪽이 이긴다. 앞줄이 쓰러져도 남은 사람끼리 계속 맞쏜다 */
{
  const duel = go => {
    const S = quiet(), keep = Object.assign({}, R.ai); S.units = [];
    Object.assign(R.ai, { men: R.squad.men, draftAt: 1e9, stay: 1e6 });
    field(S, 0, 41, 48.6); field(S, 1, 50.5, 47.2); run(S, 2); Sim.step(S, [go]);
    const mute = { 0: 0, 1: 0 }; let last = S.tick;
    run(S, 60, (_, ev) => {
      for (const e of ev.splice(0)) { if (e.k === 'retreated') return true; if (e.k === 'shot') { mute[e.team] = 0; mute[1 - e.team]++; last = S.tick; } }
      assert(mute[0] < 14 && mute[1] < 14, '맞기만 하고 못 쏘는 쪽은 없다');
      return !men(S, 0) || !men(S, 1);
    });
    Object.assign(R.ai, keep);
    return [men(S, 0), men(S, 1)];
  };
  const stay = duel({ k: 'march', team: 1, x: 41, y: 48.6 }), go = duel(march(50.5, 47.2));
  console.log('여섯 대 여섯: 기다리면', stay.join(' : '), '/ 다가가면', go.join(' : '));
  assert(stay[0] >= 4 && stay[1] <= 2 && go[0] < stay[0], '기다린 쪽이 유리하다');
}

/* 적이 쳐들어오면 광부가 숨고, 물러가면 다시 일한다. 기지가 무너지면 진다 */
{
  const S = quiet(); run(S, 4); field(S, 1, 36.6, 64.6);
  let hid = 0; const ev = run(S, 30, () => { hid = Math.max(hid, S.units.filter(u => u.team === 0 && u.hid).length); });
  assert(ev.some(e => e.k === 'flee' && e.team === 0 && e.from === 1) && hid > 0, '광부가 기지에 숨는다');
  S.men = []; S.squads = []; S.teams[0].hp = R.baseHp; run(S, 25);
  assert(S.units.filter(u => u.team === 0).every(u => !u.hid && u.ore >= 0), '적이 없어지면 다시 캔다');
  S.teams[0].hp = 30; field(S, 1, 38, 62); const end = run(S, 40, () => S.over >= 0);
  assert(S.over === 1 && S.how === 'base' && end.some(e => e.k === 'over' && e.how === 'base'));
  assert.deepStrictEqual(Sim.step(S, [train]), [], '끝난 판은 움직이지 않는다');
}

/* 광물이 바닥나면 다른 곳으로 옮기고, 다 떨어지면 기지 앞에서 쉰다 */
{
  const S = quiet();
  for (const o of S.ores) o.amt = o.big ? 80 : 10;
  Sim.step(S, [scout(40, 42)]);
  run(S, 300, () => { S.teams[1].rest = 1e9; });
  assert(S.ores.every(o => o.amt === 0 || !S.teams.some(t => t.found[o.id])), '찾은 것은 다 캔다');
  for (const u of S.units) { const b = S.teams[u.team].base; assert(u.st === 'idle' && u.ore < 0 && u.load === 0 && Math.hypot(u.x - b.x, u.y - b.y) < 4); }
}

/* 같은 명령이면 같은 결과. 저장했다 이어도 똑같다 */
{
  const cmds = i => i === 300 ? [scout(41, 59)] : i === 1000 ? [scout(40, 42)] : i === 1500 ? [draft] : i === 1900 ? [march(56.6, 65.4)] : i % 37 ? [] : [train, send(HILL), upgrade];
  const go = cut => { let S = Sim.newGame(); for (let i = 0; i < 3600; i++) { if (i === cut) S = JSON.parse(JSON.stringify(S)); Sim.step(S, cmds(i)); } return JSON.stringify(S); };
  const whole = go();
  assert(whole === go() && whole === go(777) && whole === go(2300));
}
console.log('모두 통과');
