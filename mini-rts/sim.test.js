/* 화면 없이 규칙만 검사한다. 실행: node mini-rts/sim.test.js */
const assert = require('assert');
const World = require('./map.js'), Sim = require('./sim.js');
const { R, HOME, MID } = Sim, { N, E, T } = World;

const total = S => S.ores.reduce((a, o) => a + o.amt, 0) + S.teams.reduce((a, t) => a + t.mined, 0) + S.units.reduce((a, u) => a + u.load, 0);
const clock = S => { const s = Math.round(S.tick / R.tps); return `${Math.floor(s / 60)}분 ${s % 60}초`; };
const kinds = (ev, team) => ev.filter(e => e.team === team).map(e => e.k);

/* 지도: 양쪽이 똑같고, 중요한 곳은 모두 걸어서 갈 수 있다 */
{
  assert.strictEqual(N, 81);
  for (let i = 0; i < N * N; i++) assert.strictEqual(T[i], T[N * N - 1 - i], '반 바퀴 돌리면 같은 지도');
  const S = Sim.newGame();
  for (const o of S.ores) for (const s of o.slots) assert(World.open[World.cell(s.x, s.y)], '광물 옆자리는 막혀 있지 않다');
  for (const [a, b] of [[World.BASES[0], World.GOLD], [World.BASES[1], World.GOLD], [World.BASES[0], World.VILLAGES[0]], [World.BASES[0], World.VILLAGES[3]]]) {
    let p = { x: a.x, y: a.y + (a.y > 40 ? -2 : 2) }, n = 0;
    const to = World.nearest(b.x, b.y + (b === World.GOLD ? (a.y > 40 ? 2 : -2) : 0));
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
    for (const t of S.teams) assert(t.money >= 0 && t.queue <= R.queueMax);
    for (const team of [0, 1]) assert(Sim.myUnits(S, team).length + S.teams[team].queue <= R.cap);
    for (const o of S.ores) for (const s of o.slots) if (s.by) {
      const u = S.units.find(v => v.id === s.by);
      assert(u && u.team === s.team && S.ores[u.ore] === o && o.slots[u.slot] === s, '자리와 광부가 서로 맞아야 한다');
    }
    for (const u of S.units) {
      assert(u.x >= 0 && u.x <= E && u.y >= 0 && u.y <= E, '광부는 맵 밖으로 나가지 않는다');
      assert(World.open[World.cell(u.x, u.y)], '물, 나무, 바위, 집을 밟지 않는다');
      if (u.ore >= 0 && S.ores[u.ore].gold) assert(S.teams[u.team].found, '찾기 전에는 금광을 못 쓴다');
    }
  }
  console.log(name.padEnd(20), S.over < 0 ? '승부 안 남' : S.over ? '적 승리' : '내 승리', clock(S),
    '| 캔 광물', S.teams.map(t => t.mined).join(' : '), '| 광부', [0, 1].map(t => Sim.myUnits(S, t).length).join(' : '),
    '| 금광 찾음', S.teams.map(t => t.found ? Math.round(t.found / R.tps) + '초' : '못 찾음').join(' : '));
  return S;
}

const every = (sec, S) => S.tick % Math.round(sec * R.tps) === 0;
const train = { k: 'train', team: 0 }, mid = { k: 'send', team: 0, field: MID }, scout = (x, y) => ({ k: 'scout', team: 0, x, y });
const look = (gap, sec) => S => [...(every(gap, S) ? [train] : []), ...(S.tick === sec * R.tps ? [scout(40, 43)] : [])];

const idle = play('아무것도 안 함', () => []);
const blind = play('뽑기만 연타', S => every(.5, S) ? [train] : []);
const slow = play('8초마다 뽑기, 1분 정찰', look(8, 60));
const late = play('뽑기, 2분 정찰', look(1, 120));
const quick = play('뽑기, 30초 정찰', look(1, 30));
assert.strictEqual(idle.over, 1, '가만히 있으면 진다');
assert(idle.tick > 240 * R.tps, '그래도 배울 시간은 4분이 넘는다');
assert.strictEqual(blind.over, 1, '금광을 안 찾으면 본진 광물만으로는 못 이긴다');
assert.strictEqual(slow.over, 0, '느긋하게 눌러도 이긴다');
assert.strictEqual(late.over, 0, '늦게 찾아도 이긴다');
assert(quick.over === 0 && quick.tick < late.tick, '일찍 찾을수록 빨리 이긴다');

/* 명령 거절 */
{
  const S = Sim.newGame();
  assert.deepStrictEqual(kinds(Sim.step(S, [train, train, train]), 0), ['queued', 'queued', 'poor']);
  assert.deepStrictEqual(kinds(Sim.step(S, [{ k: 'send', team: 0, field: HOME }]), 0), ['nobody']);
  assert.deepStrictEqual(kinds(Sim.step(S, [mid]), 0), ['unknown']);
}

/* 안개와 정찰 */
{
  const S = Sim.newGame(), foe = S.teams[1].base;
  assert(Sim.seen(S, 0, S.teams[0].base) && S.ores.filter(o => o.home === 0).every(o => Sim.seen(S, 0, o)));
  assert(!Sim.seen(S, 0, World.GOLD) && !Sim.seen(S, 0, foe), '처음에는 내 기지 둘레만 보인다');
  const known = () => S.teams[0].seen.reduce((a, v) => a + v, 0), before = known();
  Sim.step(S, [scout(11, 60)]);
  const who = S.units.find(u => u.team === 0 && u.to);
  let ev = Sim.step(S, [scout(40, 43)]);
  assert.strictEqual(ev.find(e => e.k === 'scouted').unit, who.id, '이미 나가 있는 광부가 방향만 바꾼다');
  let found = 0;
  for (let i = 0; i < 30 * R.tps && !found; i++) if (Sim.step(S, []).some(e => e.k === 'found' && e.team === 0)) found = i;
  assert(found && known() > before * 1.5 && !Sim.seen(S, 0, foe), '걸어간 둘레가 밝아지고 금광을 찾는다');
  for (let i = 0; i < 8 * R.tps; i++) Sim.step(S, []);
  assert(who.to === null && S.ores[who.ore].gold, '금광에 닿은 광부는 바로 캔다');
  assert.deepStrictEqual(kinds(Sim.step(S, [mid]), 0), ['sent']);
  /* 아무것도 없는 곳에 보내면 둘러보고 일하러 돌아온다 */
  const one = Sim.newGame(); Sim.step(one, [scout(26, 60)]);
  const u = one.units.find(v => v.to); let looked = false;
  for (let i = 0; i < 30 * R.tps; i++) { Sim.step(one, []); looked = looked || u.st === 'look'; }
  assert(looked && u.to === null && u.ore >= 0 && one.ores[u.ore].home === 0);
  /* 물이나 숲을 눌러도 가장 가까운 땅으로 간다 */
  const wet = T.findIndex((k, i) => k === World.WATER && i > N * 40), p = World.nearest(wet % N, Math.floor(wet / N));
  assert(World.open[World.cell(p.x, p.y)]);
}

/* 금광이나 기지를 콕 찍어도, 그 너머로 보내도 걸리지 않고 도착한다 */
{
  const S = Sim.newGame(), from = new Map();
  for (const [x, y] of [[40, 40], [40, 36], [40, 43], [42, 17], [40, 13], [44.3, 15.4], [40, 24], [40, 40], [40, 67], [11, 60], [69, 20], [75, 74]]) {
    Sim.step(S, [scout(x, y)]);
    const u = S.units.find(v => v.team === 0 && v.to), to = u.to;
    for (let i = 0; i < 90 * R.tps && u.st === 'scout'; i++) { Sim.step(S, []); watch(S, from); }
    assert(u.st !== 'scout' && Math.hypot(to.x - x, to.y - y) < 3, `${x},${y}에 도착한다`);
    S.units = S.units.filter(v => v === u);
    if (!u.to) { S.ores[u.ore].slots[u.slot].by = 0; u.ore = u.slot = -1; u.st = 'idle'; }
  }
}

/* 광물이 바닥나면 다른 밭으로 옮기고, 다 떨어지면 기지 앞에서 쉰다 */
{
  const S = Sim.newGame();
  for (const o of S.ores) o.amt = o.gold ? 80 : 10;
  Sim.step(S, [scout(40, 43)]);
  for (let i = 0; i < 240 * R.tps; i++) Sim.step(S, []);
  assert(S.ores.every(o => o.amt === 0));
  for (const u of S.units) { const b = S.teams[u.team].base; assert(u.st === 'idle' && u.ore < 0 && u.load === 0 && Math.hypot(u.x - b.x, u.y - b.y) < 4); }
}

/* 같은 명령이면 같은 결과. 저장했다 이어도 똑같다 */
{
  const cmds = i => i % 37 ? i === 300 ? [scout(40, 43)] : [] : [train, mid];
  const run = cut => { let S = Sim.newGame(); for (let i = 0; i < 2400; i++) { if (i === cut) S = JSON.parse(JSON.stringify(S)); Sim.step(S, cmds(i)); } return JSON.stringify(S); };
  assert.strictEqual(run(), run());
  assert.strictEqual(run(), run(777));
}
console.log('모두 통과');
