/* 화면 없이 규칙만 검사한다. 실행: node mini-rts/sim.test.js */
const assert = require('assert');
const World = require('./map.js'), Sim = require('./sim.js');
const { R } = Sim, { N, E, T, SITES, BASES, GOLD } = World;

/* 광물 번호. 아래쪽 편의 철, 탄광, 금맥과 한가운데 금광 */
const IRON = 0, COAL = 3, VEIN = 5, HILL = SITES.length - 1;
const total = S => S.ores.reduce((a, o) => a + o.amt, 0) + S.teams.reduce((a, t) => a + t.got.iron + t.got.coal + t.got.gold, 0) + S.units.reduce((a, u) => a + u.load, 0);
const clock = S => { const s = Math.round(S.tick / R.tps); return `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2)}초`; };
const kinds = (ev, team) => ev.filter(e => e.team === team).map(e => e.k);
const cmd = (k, more) => Object.assign({ k, team: 0 }, more), train = cmd('train'), upgrade = cmd('upgrade'), send = ore => cmd('send', { ore }), scout = (x, y) => cmd('scout', { x, y });
const run = (S, sec, each) => { const ev = []; for (let i = 0; i < sec * R.tps; i++) { ev.push(...Sim.step(S, [])); if (each) each(S); } return ev; };

/* 지도: 양쪽이 똑같고, 중요한 곳은 모두 걸어서 갈 수 있다 */
{
  assert.strictEqual(N, 81);
  for (let i = 0; i < N * N; i++) assert.strictEqual(T[i], T[N * N - 1 - i], '반 바퀴 돌리면 같은 지도');
  const S = Sim.newGame();
  for (const o of S.ores) for (const s of o.slots) assert(World.open[World.cell(s.x, s.y)], '광물 옆자리는 막혀 있지 않다');
  for (const b of BASES) for (const o of SITES) {
    let p = { x: b.x, y: b.y + (b.y > 40 ? -2 : 2) }, n = 0;
    const to = World.nearest(o.x, o.y + (b.y > 40 ? 1.7 : -1.7));
    while ((p.x !== to.x || p.y !== to.y) && n++ < 200) { p = World.guide(p.x, p.y, to.x, to.y); assert(World.open[World.cell(p.x, p.y)]); }
    assert(n < 200, '길이 이어진다');
  }
}

/* 걷는 중인데 3초 동안 거의 그 자리면 어딘가에 걸린 것이다 */
function watch(S, from) {
  for (const u of S.units) {
    const f = from.get(u.id);
    if (!f || f.st !== u.st || Math.hypot(u.x - f.x, u.y - f.y) > .5) from.set(u.id, { st: u.st, x: u.x, y: u.y, tick: S.tick });
    else if (['go', 'back', 'scout'].includes(u.st)) assert(S.tick - f.tick < 3 * R.tps, `광부가 걸렸다 ${u.st} ${u.x.toFixed(1)},${u.y.toFixed(1)}`);
  }
}

function play(name, brain, maxSec = 900) {
  const S = Sim.newGame(), sum = total(S), from = new Map();
  while (S.over < 0 && S.tick < maxSec * R.tps) {
    Sim.step(S, brain(S) || []);
    assert.strictEqual(total(S), sum, '광물은 새로 생기거나 사라지지 않는다');
    watch(S, from);
    for (const t of S.teams) assert(t.have.iron >= 0 && t.have.coal >= 0 && t.have.gold >= 0 && t.queue <= R.queueMax && t.lvl <= R.up.length);
    for (const team of [0, 1]) assert(Sim.myUnits(S, team).length + S.teams[team].queue <= R.cap);
    for (const o of S.ores) for (const s of o.slots) if (s.by) {
      const u = S.units.find(v => v.id === s.by);
      assert(u && (s.team === u.team || s.team < 0) && S.ores[u.ore] === o && o.slots[u.slot] === s, '자리와 광부가 서로 맞아야 한다');
    }
    for (const u of S.units) {
      assert(u.x >= 0 && u.x <= E && u.y >= 0 && u.y <= E, '광부는 맵 밖으로 나가지 않는다');
      assert(World.open[World.cell(u.x, u.y)], '물, 나무, 바위, 집을 밟지 않는다');
      if (u.ore >= 0) assert(S.teams[u.team].found[u.ore], '찾기 전에는 못 캔다');
    }
  }
  console.log(name.padEnd(12), S.over < 0 ? '승부 안 남' : S.over ? '적 승리' : '내 승리', clock(S),
    '| 모은 양', S.teams.map(t => t.mined).join(' : '), '| 광부', [0, 1].map(t => Sim.myUnits(S, t).length).join(' : '), '| 강화', S.teams.map(t => t.lvl).join(' : '));
  assert(S.over >= 0, '승부는 반드시 난다');
  return S;
}

const every = (sec, S) => S.tick % Math.round(sec * R.tps) === 0;
/* 안내를 따라 하나씩 하는 사람. gap초에 한 번만 누르고, skip에 적은 것은 안 한다 */
const guided = (gap, skip = '') => S => {
  const t = S.teams[0], n = Sim.myUnits(S, 0).length, no = k => skip.includes(k);
  if (no('coal')) t.found[COAL] = 0;
  if (!every(gap, S)) return [];
  const away = S.units.some(u => u.team === 0 && u.to), more = (ore, men) => !away && t.found[ore] && Sim.crew(S, 0, ore).used < men;
  if (!no('up') && t.have.gold >= R.up[t.lvl]) return [upgrade];
  if (!no('coal') && !t.found[COAL] && n >= 5 && !away) return [scout(41, 59)];
  if (more(COAL, 2)) return [send(COAL)];
  if (!no('gold') && !t.found[HILL] && n >= 7 && !away) return [scout(40, 42)];
  if (!no('gold') && more(HILL, 4)) return [send(HILL)];
  return n + t.queue < R.cap && t.have.iron >= R.cost ? [train] : [];
};

const idle = play('가만히 있기', () => []);
const blind = play('뽑기만', guided(2, 'coal gold'));
const good = play('안내대로', guided(3));
const slow = play('천천히', guided(9));
const cold = play('석탄 없이', guided(3, 'coal'));
const dull = play('강화 없이', guided(3, 'up'));
assert.strictEqual(idle.over, 1, '가만히 있으면 진다');
assert(idle.tick > 360 * R.tps, '그래도 배울 시간은 6분이 넘는다');
assert.strictEqual(blind.over, 1, '밖으로 안 나가면 본진 철만으로는 못 이긴다');
assert(good.over === 0 && good.tick < 270 * R.tps, '안내대로 하면 4분 남짓에 이긴다');
assert.strictEqual(slow.over, 0, '느긋하게 눌러도 이긴다');
assert(cold.tick > good.tick * 1.3 && dull.tick > good.tick * 1.3, '석탄도 강화도 저마다 값을 한다');

/* 명령 거절 */
{
  const S = Sim.newGame(), one = c => kinds(Sim.step(S, [c]), 0);
  assert.deepStrictEqual(kinds(Sim.step(S, [train, train, train]), 0), ['queued', 'queued', 'poor']);
  assert.deepStrictEqual(one(send(IRON)), ['nobody']);
  assert.deepStrictEqual(one(send(COAL)), ['unknown']);
  assert.deepStrictEqual(one(upgrade), ['noGold']);
  S.teams[0].lvl = R.up.length;
  assert.deepStrictEqual(one(upgrade), ['best']);
}

/* 석탄: 처음에는 어둠 속에 있고, 찾으면 바로 캔다. 있는 동안만 공장이 돌아 철이 두 배가 된다 */
{
  const S = Sim.newGame(), t = S.teams[0];
  assert(!t.found[COAL] && t.found.slice(0, 3).every(Boolean) && S.ores.filter(o => t.found[o.id]).length === 3, '처음에는 본진 철만 보인다');
  let ev = run(S, 12);
  assert(ev.some(e => e.k === 'drop' && e.team === 0) && ev.every(e => !e.hot && (e.k !== 'drop' || e.n === R.iron.load)), '석탄이 없으면 캔 만큼만');
  Sim.step(S, [scout(41, 59)]);
  const u = S.units.find(v => v.team === 0 && v.to);
  ev = run(S, 25);
  const at = ev.findIndex(e => e.k === 'run' && e.team === 0), after = ev.slice(at).filter(e => e.k === 'drop' && e.team === 0 && e.kind === 'iron');
  assert(ev.some(e => e.k === 'found' && e.team === 0 && e.ore === COAL) && u.ore === COAL, '찾으러 간 광부가 그대로 캔다');
  assert(at > 0 && after.length && after[0].hot && after[0].n === R.iron.load * R.boost, '석탄이 들어오면 공장이 돈다');
  /* 태운 만큼 줄고, 다 타면 멈춘다 */
  for (const v of S.units) if (v.team === 0 && v.ore === COAL) { S.ores[COAL].slots[v.slot].by = 0; v.ore = v.slot = -1; v.st = 'idle'; v.load = 0; v.kind = ''; }
  t.found[COAL] = 0; t.have.coal = 3;
  const seen = t.seen.slice(); t.seen.fill(0);
  ev = run(S, 20); t.seen = seen;
  const hot = ev.filter(e => e.k === 'drop' && e.team === 0 && e.hot).length;
  assert(hot === 3 && t.have.coal === 0 && ev.some(e => e.k === 'stop' && e.team === 0), '철 한 짐에 석탄 하나');
  /* 공장이 돌면 뽑는 속도도 두 배 */
  const born = coal => { const G = Sim.newGame(); G.teams[0].have.coal = coal; Sim.step(G, [train]); let n = 1; while (!G.teams[0].trained) { Sim.step(G, []); n++; } return n; };
  assert(Math.abs(born(0) - R.trainSec * R.tps) <= 1 && Math.abs(born(99) - R.trainSec * R.tps / R.boost) <= 1);
}

/* 금: 강화할 때마다 한 번에 캐는 양이 는다 */
{
  const S = Sim.newGame(), t = S.teams[0];
  t.have.gold = R.up[0] + R.up[1] - 1;
  assert.deepStrictEqual(kinds(Sim.step(S, [upgrade, upgrade]), 0), ['upgraded', 'noGold']);
  assert(t.lvl === 1 && t.have.gold === R.up[1] - 1);
  const drops = run(S, 20).filter(e => e.k === 'drop');
  assert(drops.some(e => e.team === 0 && e.n === R.iron.load * 2) && drops.filter(e => e.team === 1).every(e => e.n === R.iron.load), '강화한 편만 많이 캔다');
}

/* 안개와 정찰 */
{
  const S = Sim.newGame(), foe = S.teams[1].base;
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
  const one = Sim.newGame(); Sim.step(one, [scout(31, 73)]);
  const u = one.units.find(v => v.to); let looked = false;
  run(one, 30, () => { looked = looked || u.st === 'look'; });
  assert(looked && u.to === null && u.ore >= 0 && one.ores[u.ore].k === 'iron');
  /* 적 진영에 다녀온 광부는 거기 눌러앉지 않는다 */
  const far = Sim.newGame(); Sim.step(far, [scout(41, 16)]);
  const spy = far.units.find(v => v.to); run(far, 90);
  assert(far.teams[0].found[COAL + 8] && spy.to === null && spy.ore >= 0 && far.ores[spy.ore].side !== 1);
  /* 숨은 금맥도 찾으면 캔다. 자리는 먼저 온 쪽이 차지한다 */
  const two = Sim.newGame(); Sim.step(two, [scout(25, 69)]); run(two, 12);
  assert(two.teams[0].found[VEIN] && Sim.crew(two, 0, VEIN).used === 1 && Sim.crew(two, 0, VEIN).max === 2);
  two.teams[1].found[VEIN] = 1;
  assert.deepStrictEqual(Sim.crew(two, 1, VEIN), { used: 0, max: 1 });
  /* 물이나 숲을 눌러도 가장 가까운 땅으로 간다 */
  const wet = T.findIndex((k, i) => k === World.WATER && i > N * 40), p = World.nearest(wet % N, Math.floor(wet / N));
  assert(World.open[World.cell(p.x, p.y)]);
}

/* 광산이나 기지를 콕 찍어도, 그 너머로 보내도 걸리지 않고 도착한다 */
{
  const S = Sim.newGame(), from = new Map();
  S.teams[1].have.iron = 0;
  for (const [x, y] of [[41.2, 59.4], [41.2, 56], [40, 40], [40, 36], [40, 43], [42, 17], [40, 13], [44.3, 15.4], [40, 24], [40, 40], [40, 67], [25.4, 68], [56.6, 65.4], [21, 42.4], [21, 40], [11, 60], [69, 20], [75, 74]]) {
    Sim.step(S, [scout(x, y)]);
    const u = S.units.find(v => v.team === 0 && v.to), to = u.to;
    for (let i = 0; i < 90 * R.tps && u.st === 'scout'; i++) { Sim.step(S, []); watch(S, from); }
    assert(u.st !== 'scout' && Math.hypot(to.x - x, to.y - y) < 3.4, `${x},${y}에 도착한다`);
    S.units = S.units.filter(v => v === u);
    for (const o of S.ores) for (const s of o.slots) s.by = 0;
    u.ore = u.slot = -1; u.to = null; u.st = 'idle'; S.teams.forEach(t => t.found.fill(0));
  }
}

/* 광물이 바닥나면 다른 곳으로 옮기고, 다 떨어지면 기지 앞에서 쉰다 */
{
  const S = Sim.newGame();
  for (const o of S.ores) o.amt = o.big ? 80 : 10;
  Sim.step(S, [scout(40, 42)]);
  run(S, 300);
  assert(S.ores.every(o => o.amt === 0 || !S.teams.some(t => t.found[o.id])), '찾은 것은 다 캔다');
  for (const u of S.units) { const b = S.teams[u.team].base; assert(u.st === 'idle' && u.ore < 0 && u.load === 0 && Math.hypot(u.x - b.x, u.y - b.y) < 4); }
}

/* 같은 명령이면 같은 결과. 저장했다 이어도 똑같다 */
{
  const cmds = i => i === 300 ? [scout(41, 59)] : i === 1000 ? [scout(40, 42)] : i % 37 ? [] : [train, send(HILL), upgrade];
  const go = cut => { let S = Sim.newGame(); for (let i = 0; i < 3000; i++) { if (i === cut) S = JSON.parse(JSON.stringify(S)); Sim.step(S, cmds(i)); } return JSON.stringify(S); };
  assert.strictEqual(go(), go());
  assert.strictEqual(go(), go(777));
}
console.log('모두 통과');
