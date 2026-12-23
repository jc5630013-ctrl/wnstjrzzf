/* 화면 없이 규칙만 검사한다. 실행: node mini-rts/sim.test.js */
const assert = require('assert');
const Sim = require('./sim.js');
const { R, HOME, MID } = Sim;

const total = S => S.ores.reduce((a, o) => a + o.amt, 0) + S.teams.reduce((a, t) => a + t.mined, 0) + S.units.reduce((a, u) => a + u.load, 0);
const clock = S => { const s = Math.round(S.tick / R.tps); return `${Math.floor(s / 60)}분 ${s % 60}초`; };

function play(name, brain, maxSec = 900) {
  const S = Sim.newGame(), sum = total(S);
  while (S.over < 0 && S.tick < maxSec * R.tps) {
    Sim.step(S, brain(S) || []);
    assert.strictEqual(total(S), sum, '광물은 새로 생기거나 사라지지 않는다');
    for (const t of S.teams) assert(t.money >= 0 && t.queue <= R.queueMax);
    for (const team of [0, 1]) assert(Sim.myUnits(S, team).length + S.teams[team].queue <= R.cap);
    for (const o of S.ores) for (const s of o.slots) if (s.by) {
      const u = S.units.find(v => v.id === s.by);
      assert(u && u.team === s.team && S.ores[u.ore] === o && o.slots[u.slot] === s, '자리와 광부가 서로 맞아야 한다');
    }
    for (const u of S.units) assert(u.x > -.6 && u.x < 8.6 && u.y > -.6 && u.y < 8.6, '광부는 맵 밖으로 나가지 않는다');
  }
  console.log(name.padEnd(22), S.over < 0 ? '승부 안 남' : S.over ? '적 승리' : '내 승리', clock(S),
    '| 캔 광물', S.teams.map(t => t.mined).join(' : '), '| 광부', [0, 1].map(t => Sim.myUnits(S, t).length).join(' : '),
    '| 남은 광물', S.ores.map(o => o.amt).join(' '));
  return S;
}

const every = (sec, S) => S.tick % Math.round(sec * R.tps) === 0;
const train = { k: 'train', team: 0 }, mid = { k: 'send', team: 0, field: MID };

const idle = play('아무것도 안 함', () => []);
const slow = play('5초에 한 번 뽑기', S => every(5, S) ? [train] : []);
const button = play('뽑기만 연타', S => every(.5, S) ? [train] : []);
const smart = play('뽑기 + 중앙', S => every(.5, S) ? (S.tick / R.tps > 15 && Sim.fieldInfo(S, 0, MID).used < 6 ? [train, mid] : [train]) : []);
assert.strictEqual(idle.over, 1, '가만히 있으면 진다');
assert.strictEqual(slow.over, 0, '느긋하게 눌러도 이긴다');
assert.strictEqual(button.over, 0);
assert(smart.tick < button.tick, '중앙을 쓰면 더 빨리 이긴다');

/* 명령 거절 */
{
  const S = Sim.newGame();
  let ev = Sim.step(S, [train, train, train]);
  assert.deepStrictEqual(ev.filter(e => e.team === 0).map(e => e.k), ['queued', 'queued', 'poor']);
  ev = Sim.step(S, [{ k: 'send', team: 0, field: HOME }]);
  assert.strictEqual(ev.find(e => e.team === 0).k, 'nobody');
  ev = Sim.step(S, [mid, mid, mid]);
  assert.deepStrictEqual(ev.filter(e => e.team === 0).map(e => e.k), ['sent', 'sent', 'nobody']);
}

/* 광물이 바닥나면 다른 밭으로 옮기고, 다 떨어지면 멈춰 쉰다 */
{
  const S = Sim.newGame();
  for (const o of S.ores) if (!o.gold) o.amt = 10; else o.amt = 60;
  for (let i = 0; i < 120 * R.tps; i++) Sim.step(S, []);
  assert(S.ores.every(o => o.amt === 0));
  assert(S.units.every(u => u.st === 'idle' && u.ore < 0 && u.load === 0));
}

/* 같은 명령이면 같은 결과 */
{
  const run = () => { const S = Sim.newGame(); for (let i = 0; i < 1500; i++) Sim.step(S, i % 37 ? [] : [train, mid]); return JSON.stringify(S); };
  assert.strictEqual(run(), run());
}
console.log('모두 통과');
