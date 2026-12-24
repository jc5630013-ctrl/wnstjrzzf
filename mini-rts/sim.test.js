/* 화면 없이 규칙만 검사한다. 실행: node mini-rts/sim.test.js
   한 판씩 두어 보는 것은 오래 걸려서 여러 프로세스로 나눠 돌린다 */
const assert = require('assert'), { spawn } = require('child_process');
const World = require('./map.js'), Sim = require('./sim.js');
const { R, ARMS } = Sim, { N, E, T, BASES, PLOTS, RALLY, GOLD, LAYOUTS } = World;

/* 광물 번호. 어느 배치든 아래쪽 편의 철, 탄광, 금맥 셋과 한가운데 금광은 번호가 같다 */
const IRON = 0, COAL = 3, VEIN = 5, VEINS = [5, 6, 7], HILL = 16, KINDS = ['rifle', 'gun', 'horse'];
const total = S => S.ores.reduce((a, o) => a + o.amt, 0) + S.teams.reduce((a, t) => a + t.got.iron + t.got.coal + t.got.gold, 0) + S.units.reduce((a, u) => a + u.load, 0);
const clock = S => { const s = Math.round(S.tick / R.tps); return `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2)}초`; };
const kinds = (ev, team) => ev.filter(e => e.team === team).map(e => e.k);
const cmd = (k, more) => Object.assign({ k, team: 0 }, more), train = cmd('train'), upgrade = cmd('upgrade'), advance = cmd('advance'), retreat = cmd('retreat');
const build = b => cmd('build', { b }), draft = (kind = 'rifle', line = 0) => cmd('draft', { kind, line }), branch = (kind, line) => cmd('branch', { kind, line }), send = ore => cmd('send', { ore }), pull = ore => cmd('pull', { ore }), scout = (x, y) => cmd('scout', { x, y }), march = (x, y, kind) => cmd('march', { x, y, kind });
const run = (S, sec, each) => { const ev = []; for (let i = 0; i < sec * R.tps; i++) { ev.push(...Sim.step(S, [])); if (each && each(S, ev)) break; } return ev; };
/* 도적도 열차도 적 부대도 없는 판. 광부 규칙만 볼 때 쓴다 */
const calm = S => { S.teams[1].rest = { rifle: 1e9, gun: 1e9, horse: 1e9 }; S.loco.due = 1e9; return S; };
const quiet = (map, open) => { const S = calm(Sim.newGame(map, open)); S.squads = []; S.men = []; return S; };
const rich = (t, n = 1e5) => { t.have = { iron: n, coal: n, gold: n }; };
const own = (t, ...list) => { for (const b of list) t.site[b].lvl = 1; };
/* 부대를 바로 세운다 */
const field = (S, team, x, y, kind = 'rifle', line = 0) => {
  S.teams[team].drill[kind] = .9999; S.teams[team].line[kind] = line; Sim.step(S, []);
  const q = Sim.squadOf(S, team, kind); q.x = x; q.y = y; q.to = null; q.st = 'hold'; q.trail = []; q.since = 1e9;
  for (const m of Sim.menOf(S, q)) { m.x = x + (m.i % 3 - 1) * .5; m.y = y + (m.i < 3 ? 0 : .5); }
  return q;
};
const men = (S, team, kind = 'rifle') => { const q = Sim.squadOf(S, team, kind); return q ? Sim.menOf(S, q).length : 0; };

/* ---------- 한 판씩 두어 보기 ---------- */
/* 걷는 중인데 3초 동안 거의 그 자리면 어딘가에 걸린 것이다 */
function watch(S, from) {
  for (const u of S.units.concat(S.squads)) {
    const f = from.get(u.id);
    if (!f || f.st !== u.st || Math.hypot(u.x - f.x, u.y - f.y) > .5) from.set(u.id, { st: u.st, x: u.x, y: u.y, tick: S.tick });
    else if (['go', 'back', 'scout', 'run', 'job', 'move'].includes(u.st)) assert(S.tick - f.tick < 3 * R.tps, `걸렸다 ${u.st} ${u.x.toFixed(1)},${u.y.toFixed(1)}`);
  }
}
/* 언제나 지켜져야 하는 것 */
function sound(S) {
  S.teams.forEach((t, team) => {
    assert(t.have.iron >= 0 && t.have.coal >= 0 && t.have.gold >= 0 && t.queue <= R.queueMax && t.lvl <= R.up.length && t.era <= R.era.cost.length);
    assert(Sim.myUnits(S, team).length + t.queue <= Sim.cap(t), '주택이 받아 주는 만큼만 산다');
    for (const kind of KINDS) assert(men(S, team, kind) <= R.arms[kind].root.men && S.squads.filter(q => q.team === team && q.kind === kind).length < 2, '병과마다 부대는 하나다');
    for (const b of Object.keys(t.site)) {
      const s = t.site[b], u = S.units.find(v => v.id === s.by);
      assert(s.lvl <= R.build[b].cost.length && (s.up < 0 || s.lvl < R.build[b].cost.length));
      assert(!s.by || (s.up >= 0 && u && u.team === team && u.job === b), '짓는 건물과 짓는 광부가 서로 맞아야 한다');
    }
  });
  for (const o of S.ores) for (const s of o.slots) if (s.by) {
    const u = S.units.find(v => v.id === s.by);
    assert(u && (s.team === u.team || s.team < 0) && S.ores[u.ore] === o && o.slots[u.slot] === s, '자리와 광부가 서로 맞아야 한다');
  }
  for (const u of S.units) {
    assert(u.x >= 0 && u.x <= E && u.y >= 0 && u.y <= E, '광부는 맵 밖으로 나가지 않는다');
    assert(World.open[World.cell(u.x, u.y)], '물, 나무, 바위, 집을 밟지 않는다');
    assert(!(u.job && u.ore >= 0), '짓는 동안에는 캐지 않는다');
    if (u.ore >= 0) assert(S.teams[u.team].found[u.ore] && !Sim.guarded(S, u.ore), '찾아서 도적을 물리친 곳만 캔다');
  }
  for (const m of S.men) assert(S.squads.some(q => q.id === m.sq && q.kind === m.kind && q.line === m.line) && m.hp > 0 && m.hp <= Sim.arm(S, m).hp + 1e-9);
}
function play(name, map, brain, open) {
  const S = Sim.newGame(map, open), from = new Map(), fell = [0, 0, 0], lost = [0, 0], eras = [], boons = [];
  let sum = total(S);
  while (S.over < 0) {
    const ev = Sim.step(S, brain(S) || []);
    for (const e of ev) if (e.k === 'fall') { if (e.man) fell[e.team]++; else { lost[e.team]++; sum = total(S); } } else if (e.k === 'era' && !e.team) eras.push(clock(S)); else if (e.k === 'boon') boons.push((e.team ? '적 ' : '') + clock(S));
    assert(Math.abs(total(S) - sum) < 1e-6, '광물은 새로 생기지 않고, 짐을 든 광부가 쓰러질 때만 사라진다');
    watch(S, from);
    sound(S);
    assert(S.tick < 1500 * R.tps, '시간 제한이 없어도 승부는 난다');
  }
  const mined = S.teams.map(t => t.got.iron + t.got.coal + t.got.gold), left = S.teams.map(t => ['iron', 'coal', 'gold'].map(k => Math.round(t.have[k])).join('/'));
  return { name, map, over: S.over, sec: S.tick / R.tps, eras: eras.length, boons, coal: S.teams[0].have.coal,
    text: [name.padEnd(8), '배치 ' + map, S.over ? '적 승리' : '내 승리', clock(S), '| 캔 양', mined.join(' : '), '| 남은 철/석탄/금', left.join(' : '), '| 잃은 광부', lost.join(' : '), '| 잃은 병사', fell.slice(0, 2).join(' : '), '| 시대', eras.join(', ') || '없음', '| 열차', boons.join(', ') || '없음'].join(' ') };
}

/* 안내를 따라 하는 사람. lag초쯤 보다가 누르고, 한 번 누르면 tap초를 쓴다. skip에 적은 것은 안 하고, siege초가 지나면 적 기지로 간다 */
const guided = ({ lag = 4, tap = 2.4, skip = '', coalMen = 2, goldMen = 3, siege = 330, line = {} } = {}) => {
  let busy = 0, wish = '', since = 0;
  const yes = k => !skip.includes(k);
  return S => {
    const t = S.teams[0], sec = S.tick / R.tps;
    if (sec < busy) return [];
    const n = Sim.myUnits(S, 0).length, out = S.units.some(u => u.team === 0 && u.to), q = Sim.squadOf(S, 0), left = men(S, 0), site = t.site, foe = S.teams[1].base;
    const onIron = S.units.filter(u => u.team === 0 && u.ore >= 0 && S.ores[u.ore].k === 'iron').length, raising = Object.values(site).some(s => s.up >= 0);
    const crew = o => Sim.crew(S, 0, o), want = (o, m) => onIron > 3 && t.found[o] && !Sim.guarded(S, o) && S.ores[o].amt > 0 && t.alarm[o] < S.tick && crew(o).used < Math.min(m, crew(o).max);
    const price = b => site[b].up < 0 && !Sim.early(t, b) && R.build[b].cost[site[b].lvl], can = b => price(b) && !Sim.lacks(t, price(b)), era = R.era.cost[t.era], up = Sim.early(t, 'up') ? null : R.up[t.lvl];
    const home = q && Math.hypot(q.x - RALLY[0].rifle.x, q.y - RALLY[0].rifle.y) < 3, fight = q && Sim.menOf(S, q).some(m => m.at), vein = VEINS.find(o => Sim.guarded(S, o)), free = VEINS.find(o => want(o, 2)), dark = VEINS.find(o => !t.found[o]), g = Sim.squadOf(S, 0, 'gun'), rail = !!g && t.boon < S.tick && S.squads.some(s => s.kind === 'loco') && !S.loco.a && Sim.depot(S.loco.side);
    let w = null;
    /* 소총 부대가 기지를 두드리는 동안 놀고 있는 부대도 부른다 */
    const rest = q && Math.hypot(q.x - foe.x, q.y - foe.y) < 9 ? ['gun', 'horse'].filter(k => { const s = Sim.squadOf(S, 0, k); return s && s.st === 'hold' && !s.to && Math.hypot(s.x - RALLY[0][k].x, s.y - RALLY[0][k].y) < 3 && Sim.menOf(S, s).length === R.arms[k].root.men; }) : [];
    const split = KINDS.find(k => t.fork[k]), pick = kind => draft(kind, Sim.choices(S, 0, kind).includes(line[kind]) ? line[kind] : 0);
    if (split) w = branch(split, line[split] || 0);
    else if (q && q.st !== 'back' && !home && left <= 2) w = retreat;
    else if (n >= 4 && !site.home.lvl && can('home')) w = build('home');
    else if (yes('coal') && !t.found[COAL] && n >= 5 && !out) w = scout(S.ores[COAL].x, S.ores[COAL].y);
    else if (yes('coal') && n >= 5 && want(COAL, coalMen)) w = send(COAL);
    else if (yes('coal') && !site.mill.lvl && can('mill')) w = build('mill');
    else if (yes('army') && !site.hall.lvl && (site.mill.lvl || !yes('coal')) && can('hall')) w = build('hall');
    else if (yes('army') && site.hall.lvl && !q && t.drill.rifle < 0 && !Sim.lacks(t, ARMS.rifle[0][t.era].cost)) w = pick('rifle');
    else if (yes('army') && site.hall.lvl && !t.found[VEIN] && !out) w = scout(S.ores[VEIN].x, S.ores[VEIN].y);
    else if (yes('era') && site.shop.lvl && era && t.study < 0 && !Sim.lacks(t, era)) w = advance;
    else if (yes('up') && site.mill.lvl && up && !Sim.lacks(t, up) && (!yes('era') || t.lvl < t.era)) w = upgrade;
    else if (yes('era') && !site.shop.lvl && can('shop')) w = build('shop');
    else if (yes('gun') && t.era && !g && t.drill.gun < 0 && !Sim.lacks(t, ARMS.gun[0][t.era].cost)) w = pick('gun');
    else if (yes('horse') && t.era && g && !Sim.squadOf(S, 0, 'horse') && t.drill.horse < 0 && !Sim.lacks(t, ARMS.horse[0][t.era].cost)) w = pick('horse');
    else if (q && q.st === 'hold' && !fight && !q.to && (!home || left >= 6 || t.have.iron < 60)) {
      const near = S.men.find(m => m.team === 1 && Math.hypot(m.x - q.x, m.y - q.y) < 7);
      if (near && left >= 3) w = march(near.x, near.y);
      else if (vein !== undefined && t.found[vein] && left >= 4) w = march(S.ores[vein].x, S.ores[vein].y, 'rifle');
      else if (left < 5 && !home) w = retreat;
      else if (yes('rail') && rail && Math.hypot(q.x - rail.x, q.y - rail.y) > 2) w = march(rail.x, rail.y);
      else if (yes('rail') && rail) w = null;
      else if (siege && sec > siege) { if (Math.hypot(q.x - foe.x, q.y - foe.y) > 6.5) w = march(foe.x, foe.y); }
      else if (yes('hill') && Math.hypot(q.x - 40, q.y - 43.6) > 2.5) w = march(40, 43.6);
    }
    if (!w && rest.length) w = march(foe.x, foe.y, rest);
    if (!w && home && left >= 5 && vein === undefined && dark !== undefined && !out) w = scout(S.ores[dark].x, S.ores[dark].y);
    if (!w && free !== undefined && !out) w = send(free);
    if (!w && n + t.queue >= Sim.cap(t) && can('home')) w = build('home');
    if (!w && yes('hill') && !out && n >= 7 && site.mill.lvl) { if (!t.found[HILL] && !q) w = scout(40, 42); else if (want(HILL, goldMen)) w = send(HILL); }
    /* 다음 것을 사는 데 철만 모자라면 광부를 덜 뽑고 모은다 */
    const next = yes('coal') && price('mill') || yes('army') && price('hall') || yes('era') && (price('shop') || (site.shop.lvl && t.study < 0 && era)), wait = next && !raising && n >= 7 && Object.keys(next).every(k => k === 'iron' ? t.have[k] < next[k] : t.have[k] >= next[k]);
    if (!w && !wait && n + t.queue < Sim.cap(t) && t.have.iron >= R.cost && t.queue < 2) w = train;
    if (!w) { wish = ''; return []; }
    const key = w.k + (w.b || '') + (w.kind || '') + (w.ore === undefined ? '' : w.ore) + (w.x ? Math.round(w.x) : '');
    if (wish !== key) { wish = key; since = sec; }
    if (sec - since < (w.k === 'train' ? 0 : lag)) return [];
    busy = sec + tap; wish = '';
    return [w];
  };
};
const each = LAYOUTS.map((_, i) => i);
const MATCHES = [
  ...each.map(m => ['안내대로', m, {}]), ...[0, 3, 7, 8].map(m => ['천천히', m, { lag: 10, tap: 5, coalMen: 1, goldMen: 2, siege: 420 }]),
  ['가만히', 0, null], ['가만히', 5, null], ['뽑기만', 1, { skip: 'coal army hill era up gun horse rail', siege: 0 }],
  ['대포 없이', 0, { skip: 'gun' }], ['시대 없이', 0, { skip: 'era gun horse' }], ['석탄 없이', 0, { skip: 'coal gun' }], ['강화 없이', 0, { skip: 'up' }], ['열차 두고', 0, { skip: 'rail' }], ['기병 없이', 0, { skip: 'horse' }]
];
if (process.argv[2] === 'play') {
  const [part, of] = process.argv.slice(3).map(Number);
  MATCHES.forEach(([name, map, how], i) => { if (i % of === part) process.stdout.write(JSON.stringify(play(name, map, how ? guided(how) : () => [])) + '\n'); });
  return;
}
const halves = 4, kids = [], parts = Array.from({ length: halves }, (_, i) => new Promise((ok, no) => {
  const p = spawn(process.execPath, [__filename, 'play', i, halves], { stdio: ['ignore', 'pipe', 'inherit'] }); let out = '';
  kids.push(p);
  p.stdout.on('data', d => { out += d; });
  p.on('close', code => code ? no(new Error('두어 본 판에서 규칙이 깨졌다')) : ok(out.trim().split('\n').map(l => JSON.parse(l))));
}));

/* 먼저 어긋난 것이 나오면 나머지 판은 그만둔다 */
process.on('exit', () => kids.forEach(p => p.kill()));

/* ---------- 지도 ---------- */
/* 양쪽이 똑같고, 어느 배치든 중요한 곳은 모두 걸어서 갈 수 있다 */
assert.strictEqual(N, 81);
for (let i = 0; i < N * N; i++) assert.strictEqual(T[i], T[N * N - 1 - i], '반 바퀴 돌리면 같은 지도');
for (const map of each) {
  const S = Sim.newGame(map), half = (S.ores.length - 1) / 2;
  for (let i = 0; i < half; i++) assert(S.ores[i].k === S.ores[i + half].k && Math.abs(S.ores[i].x + S.ores[i + half].x - E) < 1e-9 && Math.abs(S.ores[i].y + S.ores[i + half].y - E) < 1e-9, '광물 자리도 양쪽이 똑같다');
  assert(S.ores[COAL].k === 'coal' && VEINS.every(o => S.ores[o].k === 'gold') && S.ores[HILL].big);
  for (const o of S.ores) for (const s of o.slots) assert(World.open[World.cell(s.x, s.y)], '광물 옆자리는 막혀 있지 않다');
  for (const m of S.men) assert(World.open[World.cell(m.x, m.y)], '도적 자리도 막혀 있지 않다');
  for (const team of [0, 1]) {
    const b = BASES[team], go = (x, y) => {
      let p = { x: b.x, y: b.y + (team ? 2 : -2) }, n = 0;
      const to = World.nearest(x, y);
      while ((p.x !== to.x || p.y !== to.y) && n++ < 200) { p = World.guide(p.x, p.y, to.x, to.y); assert(World.open[World.cell(p.x, p.y)]); }
      assert(n < 200, '길이 이어진다');
    };
    for (const o of S.ores) go(o.x, o.y + (team ? -1.7 : 1.7));
    for (const p of PLOTS[team]) { const d = Sim.porch(team, p.b); assert(World.open[World.cell(d.x, d.y)], '짓는 사람이 설 자리가 있다'); go(d.x, d.y); }
  }
  /* 정찰 간 광부는 도적보다 금을 먼저 보고, 다치지 않고 돌아온다. 먼 금맥은 가까운 데를 치운 다음에 간다 */
  for (const ore of VEINS) {
    const G = Sim.newGame(map), o = G.ores[ore]; calm(G); G.units = G.units.filter(u => !u.team);
    G.squads = G.squads.filter(q => q.ore >= ore); G.men = G.men.filter(m => G.squads.some(q => q.id === m.sq));
    let ev = Sim.step(G, [scout(o.x, o.y)]);
    ev = ev.concat(run(G, 45, (_, all) => all.some(e => e.k === 'flee' && !e.team))).filter(e => !e.team);
    assert(ev.findIndex(e => e.k === 'found' && e.ore === ore) >= 0 && ev.some(e => e.k === 'flee' && e.from === 2), `배치 ${map}의 ${ore}번 금맥이 보인다`);
    assert(!run(G, 20).some(e => e.k === 'fall' && !e.team));
  }
}

/* ---------- 명령 거절 ---------- */
{
  const S = Sim.newGame(), t = S.teams[0], one = c => kinds(Sim.step(S, [c]), 0);
  assert.deepStrictEqual(kinds(Sim.step(S, [train, train, train]), 0), ['queued', 'queued', 'poor']);
  assert.deepStrictEqual([send(IRON), send(COAL), upgrade, advance, draft(), draft('gun'), march(40, 50), retreat].map(c => one(c)[0]), ['nobody', 'unknown', 'noMill', 'noShop', 'noHall', 'noShop', 'noSquad', 'noSquad']);
  t.have.iron = 1000;
  assert.deepStrictEqual([build('mill'), build('shop'), train, train].map(c => one(c)[0]), ['noCoal', 'noGold', 'queued', 'cap'], '처음에는 광부 다섯까지다');
  t.found[VEIN] = 1; assert.deepStrictEqual(one(send(VEIN)), ['guarded']);
  own(t, 'hall', 'shop', 'mill'); const had = t.have.iron;
  assert.deepStrictEqual(kinds(Sim.step(S, [draft(), draft()]), 0), ['drafted', 'hasSquad'], '병과마다 부대는 하나다');
  assert.strictEqual(t.have.iron, had - ARMS.rifle[0][0].cost.iron);
  assert.deepStrictEqual([draft('gun'), upgrade, advance, build('hall')].map(c => one(c)[0]), ['noCoal', 'noGold', 'noGold', 'done']);
  rich(t); assert.deepStrictEqual(kinds(Sim.step(S, [advance, advance]), 0).slice(0, 2), ['advancing', 'busy']);
  t.study = -1; t.lvl = 1; t.site.home.lvl = 2; assert.deepStrictEqual([upgrade, build('home')].map(c => one(c)[0]), ['early', 'early'], '둘째 곡괭이와 셋째 주택은 1차 대전부터다');
  t.era = 1; assert.deepStrictEqual([upgrade, upgrade].map(c => one(c)[0]), ['upgraded', 'early']);
  t.lvl = R.up.length; t.study = -1; t.era = R.era.cost.length;
  assert.deepStrictEqual([upgrade, advance].map(c => one(c)[0]), ['done', 'done']);
}

/* ---------- 건물 ---------- */
/* 광부 하나가 가서 짓고, 다 지으면 다시 일한다. 주택은 받아 줄 인원을 늘린다 */
{
  const S = quiet(), t = S.teams[0]; run(S, 5); t.have.iron = 100;
  const cap = Sim.cap(t); assert.strictEqual(cap, R.cap);
  assert.deepStrictEqual(kinds(Sim.step(S, [build('home')]), 0).slice(0, 1), ['building']);
  assert(t.have.iron < 100 && t.site.home.up === 0);
  t.have.iron = 1000; assert.deepStrictEqual(kinds(Sim.step(S, [build('home')]), 0).filter(k => k !== 'drop'), ['busy'], '한 번에 한 단계씩');
  const u = S.units.find(v => v.job === 'home'); let hands = 0;
  const ev = run(S, 40, (_, all) => { if (u.st === 'raise') hands++; else if (u.job) assert(!t.site.home.up, '광부가 와야 올라간다'); return all.some(e => e.k === 'built'); });
  assert(ev.some(e => e.k === 'built' && e.b === 'home' && e.lvl === 1 && !e.team) && Math.abs(hands - R.build.home.sec * R.tps) <= 1);
  assert(Sim.cap(t) === cap + R.room && !u.job && u.ore >= 0, '짓고 나면 다시 캔다');
  /* 짓던 사람이 달아나면 멈췄다가, 조용해지면 다시 짓는다 */
  Sim.step(S, [build('home')]); run(S, 30, () => t.site.home.up > .4);
  const foe = field(S, 1, 42.5, 67.2); run(S, 2); const kept = t.site.home.up;
  assert(kept > .4 && kept < 1 && !t.site.home.by); run(S, 2); assert.strictEqual(t.site.home.up, kept);
  S.men = S.men.filter(m => m.sq !== foe.id); S.squads = []; S.teams[1].drill.rifle = -1;
  assert(run(S, 60).some(e => e.k === 'built' && e.b === 'home' && e.lvl === 2));
}

/* ---------- 재화 ---------- */
/* 석탄은 어둠 속에 있고, 찾으면 바로 캔다. 제철소가 있어야 타고, 타는 동안 철이 두 배가 된다 */
{
  const S = quiet(), t = S.teams[0], c = S.ores[COAL];
  assert(!t.found[COAL] && t.found.slice(0, 3).every(Boolean) && S.ores.filter(o => t.found[o.id]).length === 3, '처음에는 본진 철만 보인다');
  let ev = run(S, 12);
  assert(ev.some(e => e.k === 'drop' && e.team === 0) && ev.every(e => !e.hot && (e.k !== 'drop' || e.n === R.iron.load)));
  Sim.step(S, [scout(c.x, c.y)]);
  const u = S.units.find(v => v.team === 0 && v.to);
  ev = run(S, 30);
  assert(ev.some(e => e.k === 'found' && e.team === 0 && e.ore === COAL) && u.ore === COAL, '찾으러 간 광부가 그대로 캔다');
  assert(t.have.coal > 0 && ev.every(e => !e.hot), '제철소가 없으면 쌓이기만 한다');
  own(t, 'mill'); ev = run(S, 15);
  assert(ev.some(e => e.k === 'run' && e.team === 0) && ev.filter(e => e.k === 'drop' && e.team === 0).every(e => e.kind === 'iron' ? e.hot && e.n === R.iron.load * R.boost : !e.hot && e.n === R.coal.load));
  /* 한 명 빼면 다른 일을 찾고, 빠져나온 곳으로 바로 돌아가지 않는다 */
  assert(kinds(Sim.step(S, [pull(COAL)]), 0).includes('pulled'));
  run(S, 6); assert(Sim.crew(S, 0, COAL).used === 0 && u.ore >= 0 && S.ores[u.ore].k === 'iron');
  assert(kinds(Sim.step(S, [pull(COAL)]), 0).includes('nobody'));
  /* 태운 만큼 줄고, 다 타면 멈춘다 */
  t.found[COAL] = 0; t.have.coal = 3 * R.iron.load / R.burn; u.load = 0; u.kind = '';
  const seen = t.seen.slice(); t.seen.fill(0);
  ev = run(S, 20); t.seen = seen;
  assert(ev.filter(e => e.k === 'drop' && e.team === 0 && e.hot).length === 3 && t.have.coal === 0 && ev.some(e => e.k === 'stop' && e.team === 0), '철 burn에 석탄 하나가 탄다');
}
/* 곡괭이는 한 단계마다 처음 양의 절반씩 더 캔다 */
{
  const S = quiet(), t = S.teams[0]; own(t, 'mill'); t.era = 1; t.have.gold = R.up[0].gold + R.up[1].gold - 1;
  assert.deepStrictEqual(kinds(Sim.step(S, [upgrade, upgrade]), 0), ['upgraded', 'noGold']);
  const drops = run(S, 20).filter(e => e.k === 'drop');
  assert(drops.some(e => e.team === 0 && e.n === R.iron.load * 1.5) && drops.filter(e => e.team === 1).every(e => e.n === R.iron.load), '강화한 편만 많이 캔다');
}

/* ---------- 안개와 정찰 ---------- */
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
  const far = quiet(), c = far.ores[COAL + 8]; Sim.step(far, [scout(c.x, c.y)]);
  const spy = far.units.find(v => v.to); run(far, 90);
  assert(far.teams[0].found[COAL + 8] && spy.to === null && spy.ore >= 0 && far.ores[spy.ore].side !== 1);
  /* 금맥 자리는 먼저 온 쪽이 차지한다 */
  const two = quiet(), v = two.ores[VEIN]; Sim.step(two, [scout(v.x, v.y)]); run(two, 16);
  assert(two.teams[0].found[VEIN] && Sim.crew(two, 0, VEIN).used === 1 && Sim.crew(two, 0, VEIN).max === 2);
  two.teams[1].found[VEIN] = 1;
  assert.deepStrictEqual(Sim.crew(two, 1, VEIN), { used: 0, max: 1, away: 0 });
  /* 물이나 숲을 눌러도 가장 가까운 땅으로 간다 */
  const wet = T.findIndex((k, i) => k === World.WATER && i > N * 40), p = World.nearest(wet % N, Math.floor(wet / N));
  assert(World.open[World.cell(p.x, p.y)]);
}

/* 광산이나 기지나 건물을 콕 찍어도, 그 너머로 보내도 걸리지 않고 도착한다. 광부도 부대도 같다 */
{
  const S = quiet(), from = new Map(), keep = R.ai.plan; S.teams[1].have.iron = 0; R.ai.plan = [];
  const spots = [[41.2, 59.4], [41.2, 56], [40, 40], [40, 36], [40, 43], [42, 17], [40, 13], [44.3, 15.4], [40, 24], [40, 40], [40, 67], [25.4, 68], [54.6, 65.6], [21, 42.4], [21, 40], [11, 60], [69, 20], [75, 74], [42.5, 70.5], [37.7, 58.3], [42.2, 57.9]];
  for (const [x, y] of spots) {
    Sim.step(S, [scout(x, y)]);
    const u = S.units.find(v => v.team === 0 && v.to), to = u.to;
    for (let i = 0; i < 90 * R.tps && u.st === 'scout'; i++) { Sim.step(S, []); watch(S, from); }
    assert(u.st !== 'scout' && Math.hypot(to.x - x, to.y - y) < 3.4, `${x},${y}에 도착한다`);
    S.units = S.units.filter(v => v === u);
    for (const o of S.ores) for (const s of o.slots) s.by = 0;
    u.ore = u.slot = -1; u.to = null; u.st = 'idle'; S.teams.forEach(t => t.found.fill(0));
  }
  S.units = []; S.teams[1].hp = 1e9;
  const at = RALLY[0], q = field(S, 0, at.rifle.x, at.rifle.y), g = field(S, 0, at.gun.x, at.gun.y, 'gun');
  for (const [x, y] of spots) {
    if (Math.hypot(x - BASES[1].x, y - BASES[1].y) < 10) continue;
    Sim.step(S, [march(x, y)]);
    assert(q.pace === ARMS.gun[0][0].speed && g.pace === q.pace, '같이 가면 느린 쪽에 맞춘다');
    for (let i = 0; i < 150 * R.tps && (q.st === 'move' || g.st === 'move'); i++) { Sim.step(S, []); watch(S, from); }
    run(S, 2.5);
    assert(q.st === 'hold' && Math.hypot(q.x - x, q.y - y) < 3.4 && g.st === 'hold' && Math.hypot(g.x - x, g.y - y) < 6, `부대가 ${x},${y}에 도착한다`);
    for (const s of [q, g]) for (const m of Sim.menOf(S, s)) assert(m.st === 'stand' && World.open[World.cell(m.x, m.y)] && Math.hypot(m.x - s.x, m.y - s.y) < (s === g ? 2.6 : 1.8), '제자리에 줄을 맞춰 선다');
  }
  R.ai.plan = keep;
}

/* ---------- 부대 ---------- */
/* 광부는 도적이 지키는 금을 못 캐고, 부대가 이기면 그때부터 캘 수 있다 */
{
  const S = Sim.newGame(), v = S.ores[VEIN], t = S.teams[0]; calm(S);
  own(t, 'hall'); t.found[VEIN] = 1; t.have.iron = 400; Sim.step(S, [draft()]); run(S, R.arms.rifle.root.sec + 6);
  assert.strictEqual(men(S, 0), R.arms.rifle.root.men);
  Sim.step(S, [march(v.x, v.y)]);
  const ev = run(S, 90, () => !Sim.guarded(S, VEIN)), lost = R.arms.rifle.root.men - men(S, 0);
  assert(!Sim.guarded(S, VEIN) && ev.some(e => e.k === 'wiped' && e.team === 2 && e.ore === VEIN) && lost <= 2, '여섯 명이면 도적 셋을 이긴다. 잃은 사람 ' + lost);
  assert(kinds(Sim.step(S, [send(VEIN)]), 0).includes('sent'));
  /* 물러나면 기지 앞에서 철을 내고 빈자리를 채운다 */
  for (const m of Sim.menOf(S, Sim.squadOf(S, 0)).slice(2)) m.hp = 0;
  Sim.step(S, [retreat]); t.have.iron = 1000;
  const back = run(S, 60, () => men(S, 0) === R.arms.rifle.root.men).filter(e => e.k === 'refill' && e.team === 0);
  assert(men(S, 0) === R.arms.rifle.root.men && back.length === R.arms.rifle.root.men - 2, '두 명이 여섯 명이 된다');
}

/* 맞붙이기. a와 b는 { era, rifle, gun }이고 go에 적은 쪽이 다가간다. 살아남은 수를 돌려준다 */
function duel(a, b, go) {
  const S = quiet(), keep = R.ai; S.units = [];
  R.ai = Object.assign({}, keep, { men: { rifle: b.rifle || 5, gun: b.gun || 1, horse: b.horse || 2 }, plan: [], stay: 1e6, coalAt: 1e9, goldAt: 1e9, draftAt: { rifle: 1e9, gun: 1e9, horse: 1e9 }, locoAt: 1e9 });
  [a, b].forEach((p, team) => { S.teams[team].era = p.era; for (const kind of KINDS) if (p[kind]) { const q = field(S, team, (team ? 50.5 : 41) + (kind === 'gun' && p.rifle ? team ? 1.6 : -1.6 : 0), team ? 47.2 : 48.6, kind); q.dir = { x: team ? -1 : 1, y: 0 }; q.since = 0; S.men = S.men.filter(m => m.sq !== q.id || m.i < p[kind]); } });
  run(S, 2);
  const first = go.map(team => ({ k: 'march', team, x: team ? 41 : 50.5, y: team ? 48.6 : 47.2 })), left = () => [0, 1].map(team => S.men.filter(m => m.team === team).length), mute = [-1, -1];
  let tick = 0, cmds = first;
  while (left().every(Boolean) && tick++ < 90 * R.tps) {
    /* 1초에 한 번 도는 적의 생각을 건너뛰어 싸움만 본다 */
    if ((S.tick + 1) % R.tps === 0) S.tick++;
    for (const e of Sim.step(S, cmds)) if (e.k === 'shot' || e.k === 'slash') { mute[e.team] = -1; if (mute[1 - e.team] < 0) mute[1 - e.team] = S.tick; }
    /* 대포는 원래 총이 안 닿는 데서 쏜다 */
    assert(a.gun || b.gun || mute.every(m => m < 0 || S.tick - m < 9 * R.tps), '9초 넘게 맞기만 하고 못 쏘는 쪽은 없다');
    cmds = tick % 100 ? [] : go.filter(team => !S.squads.some(q => q.team === team && (q.to || Sim.menOf(S, q).some(m => m.at)))).map(team => { const e = S.men.find(m => m.team !== team); return { k: 'march', team, x: e.x, y: e.y }; });
  }
  R.ai = keep;
  return left();
}
{
  const six = era => ({ era, rifle: 6 }), show = [];
  const wait = duel(six(0), six(0), [1]), push = duel(six(0), six(0), [0]);
  show.push(`기다리면 ${wait.join(':')} 다가가면 ${push.join(':')}`);
  assert(wait[0] >= 4 && !wait[1] && push[0] < wait[0], '걸으며 못 쏘는 시대에는 먼저 자리 잡고 기다린 쪽이 이긴다');
  /* 소총은 기병을, 기병은 대포를, 대포는 소총을 찾아가 이긴다. 어느 시대든 같다 */
  for (const era of [0, 1, 2, 3]) for (const [a, b, n] of [['rifle', 'horse', 6], ['horse', 'gun', 3], ['gun', 'rifle', 2]]) {
    const r = duel({ era, [a]: n }, { era, [b]: R.arms[b].root.men }, [0]); show.push(`${era} ${a}-${b} ${r.join(':')}`);
    assert(r[0] > 0 && !r[1], `${era}시대 ${a}는 ${b}를 이긴다 ${r}`);
  }
  for (const era of [1, 2, 3]) for (const go of [[0], [1], [0, 1]]) { const r = duel(six(era), six(era - 1), go); if (go.length > 1) show.push(`${era} 대 ${era - 1} ${r.join(':')}`); assert(r[0] >= 3 && !r[1], '한 시대 앞서면 다가가도 이긴다 ' + era + r); }
  for (const era of [0, 1, 2, 3]) { const r = duel({ era, rifle: 6, gun: 2 }, six(era), [0]); show.push(`대포까지 ${era} ${r.join(':')}`); assert(r[0] >= 3 && !r[1], '대포가 거들면 같은 시대의 소총을 이긴다'); }
  assert(!duel({ era: 0, gun: 2 }, { era: 0, rifle: 5 }, [1])[0] && duel({ era: 2, gun: 2 }, { era: 2, rifle: 5 }, [1])[0], '야포는 혼자 못 버티고, 전차는 버틴다');
  console.log('여섯 대 여섯 |', show.join(' | '));
}

/* 시대가 오르면 살아 있는 병사도 새 무기를 들고, 다친 만큼은 다친 채로 남는다 */
{
  const S = quiet(), t = S.teams[0]; own(t, 'hall', 'shop'); rich(t); field(S, 0, 37, 62); field(S, 0, 39, 60.6, 'gun');
  S.squads.forEach(q => { q.x = q.kind === 'gun' ? 44 : 46; q.y = 49; });
  const one = Sim.menOf(S, Sim.squadOf(S, 0))[0]; one.hp = 50;
  Sim.step(S, [advance]); const ev = run(S, R.era.sec + 1, (_, all) => all.some(e => e.k === 'era'));
  assert(t.era === 1 && t.study < 0 && ev.some(e => e.k === 'era' && !e.team && e.era === 1));
  assert(one.hp === 50 + ARMS.rifle[0][1].hp - ARMS.rifle[0][0].hp && one.n === ARMS.rifle[0][1].clip && Sim.menOf(S, Sim.squadOf(S, 0, 'gun'))[0].hp === ARMS.gun[0][1].hp);
}

/* ---------- 갈래와 병과 ---------- */
/* 열어 둔 갈래만 고른다. 부대를 뽑을 때와 1차 대전이 될 때 갈라지고, 한번 정하면 그 부대는 그대로 간다 */
{
  const S = quiet(0, [{ rifle: [0, 1, 2] }]), t = S.teams[0], one = c => kinds(Sim.step(S, [c]), 0)[0]; own(t, 'hall', 'shop'); rich(t);
  assert.deepStrictEqual([Sim.choices(S, 0, 'rifle'), Sim.choices(S, 0, 'gun')], [[0, 1], [0]], '기관총은 1차 대전부터 있다');
  assert.deepStrictEqual([draft('rifle', 2), draft('gun', 1), draft('rifle', 1)].map(one), ['shut', 'shut', 'drafted']);
  run(S, 12); const up = () => { t.study = .9999; return Sim.step(S, []); }, squad = () => Sim.squadOf(S, 0);
  assert(squad().line === 1 && Sim.menOf(S, squad()).every(m => m.hp === ARMS.rifle[1][0].hp));
  up(); assert(t.era === 1 && !t.fork.rifle && one(branch('rifle', 2)) === 'shut' && Sim.arm(S, squad()) === ARMS.rifle[1][1], '산병은 저격병으로 이어진다');
  for (const m of S.men) m.hp = -99; Sim.step(S, []); assert.deepStrictEqual(Sim.choices(S, 0, 'rifle'), [0, 1, 2], '쓰러지면 처음부터 다시 고른다');
  t.era = 0; Sim.step(S, [draft()]); run(S, 12); up();
  assert(t.fork.rifle && Sim.arm(S, squad()) === ARMS.rifle[0][1], '고르기 전에는 가던 갈래로 올라간다');
  assert.deepStrictEqual([branch('rifle', 1), branch('rifle', 2), branch('rifle', 0)].map(one), ['shut', 'branched', 'shut']);
  assert(Sim.arm(S, squad()) === ARMS.rifle[2][1] && Sim.menOf(S, squad()).every(m => m.hp === ARMS.rifle[2][1].hp && m.line === 2));
}
/* 기병은 모병소에서 금을 내고 뽑고, 달려들어 광부를 벤다 */
{
  const S = quiet(), t = S.teams[0]; own(t, 'hall'); t.have = { iron: 1000, coal: 0, gold: 0 };
  assert.deepStrictEqual(kinds(Sim.step(S, [draft('horse')]), 0), ['noGold']); t.have.gold = 30;
  assert.deepStrictEqual(kinds(Sim.step(S, [draft('horse')]), 0), ['drafted']); run(S, 16); assert.strictEqual(men(S, 0, 'horse'), 3);
  const q = Sim.squadOf(S, 0, 'horse'), prey = S.units.filter(u => u.team); q.x = 49; q.y = 21; for (const m of Sim.menOf(S, q)) { m.x = 49; m.y = 21; }
  Sim.step(S, [march(44.3, 13)]); const ev = run(S, 9); assert(ev.some(e => e.k === 'slash' && !e.team) && ev.some(e => e.k === 'fall' && e.team === 1 && !e.man) && prey.length > S.units.filter(u => u.team).length, '광부를 벤다');
}
/* 비행기는 강을 곧장 건너고 포탄에 안 맞지만, 대공포에는 떨어진다 */
{
  const S = quiet(0, [{ horse: [0, 2] }]), t = S.teams[0]; S.units = []; t.era = 1; S.teams[1].era = 1;
  const q = field(S, 0, 47, 57, 'horse', 2); Sim.step(S, [march(47, 43)]); let wet = 0;
  run(S, 6, () => { if (T[World.cell(q.x, q.y)] === World.WATER) wet++; }); assert(wet > 5 && Math.hypot(q.x - 47, q.y - 43) < 1, '강 위로 간다');
  field(S, 1, 47, 40, 'gun', 1); S.teams[1].line.gun = 1; const had = men(S, 0, 'horse'); run(S, 8);
  assert(!S.shells.some(s => s.team) && men(S, 0, 'horse') === had && S.men.filter(m => !m.team).every(m => m.hp === ARMS.horse[2][1].hp), '곡사포는 하늘을 못 쏜다');
  const Z = quiet(); Z.units = []; Z.teams.forEach(u => { u.era = 1; }); field(Z, 1, 47, 40, 'horse', 2); field(Z, 0, 47, 43, 'gun', 2); run(Z, 25); assert(!men(Z, 1, 'horse') && men(Z, 0, 'gun') > 0, '대공포는 비행기를 떨어뜨린다');
}
/* 산병은 숲가에 서면 가까이 와야 보이고, 쏘면 잠깐 들킨다 */
{
  const spot = World.leaf.findIndex((v, i) => v && i > N * 42 && [...Array(9)].every((_, k) => World.open[i + k - 4] || k < 3)), x = spot % N, y = (spot - x) / N;
  const S = quiet(); S.units = []; const q = field(S, 1, x, y, 'rifle', 1); run(S, 3); const m = Sim.menOf(S, q).find(e => World.leaf[World.cell(e.x, e.y)]);
  assert(m && Sim.veiled(S, m)); m.shown = S.tick + 20; assert(!Sim.veiled(S, m)); run(S, 2); assert(Sim.veiled(S, m));
}
/* ---------- 장갑열차 ---------- */
/* 때가 되면 옆 역에 들어와 서고, 부순 쪽은 다친 병사가 낫고 두 배로 빨리 쏜다. 다음 것은 반대쪽으로 온다 */
{
  const S = quiet(), t = S.teams[0]; S.units = []; S.loco.due = 5; const side = S.loco.side, ev = run(S, 14), q = S.squads.find(s => s.kind === 'loco');
  assert(ev.some(e => e.k === 'loco' && e.side === side) && S.loco.a === 0 && S.men.length === R.loco.cars);
  const p = Sim.depot(side), a = field(S, 0, p.x, p.y); Sim.menOf(S, a)[0].hp = 40;
  assert(S.men.filter(m => m.team === 2).every(m => Sim.reach(m.x - p.x, m.y - p.y) < ARMS.loco[0][0].range) && World.open[World.cell(p.x, p.y)], '역 앞에서 열차를 칠 수 있다');
  for (const m of S.men) if (m.team === 2) m.hp = 1; const end = run(S, 6);
  assert(end.some(e => e.k === 'boon' && !e.team) && !S.squads.includes(q) && t.boon > S.tick && Sim.menOf(S, a).every(m => m.hp === ARMS.rifle[0][0].hp) && S.loco.side === 1 - side);
  const shots = () => { const Z = quiet(); Z.units = []; Z.teams[1].hp = 1e9; field(Z, 0, 40, 18); Z.teams[0].boon = shots.boon ? 1e9 : 0; return run(Z, 20).filter(e => e.k === 'shot').length; }, slow = shots(); shots.boon = 1;
  const fast = shots(); assert(fast > slow * 1.7, `두 배로 쏜다 ${slow} ${fast}`);
}

/* 포탄은 쏠 때 보던 자리에 떨어진다. 서 있으면 맞고 걸어가면 비킨다. 기지는 대포가 있어야 무너진다 */
{
  /* 때를 조금씩 달리해 네 번 재서 더한다 */
  const hurt = walk => [0, 13, 25, 38].map(late => once(walk, late)).reduce(([a, b], [d, n]) => [a + d, b + n], [0, 0]).map((v, i, l) => i ? v : v / l[1]);
  const once = (walk, late) => {
    const S = quiet(), foe = ARMS.rifle[0][0].hp; S.units = []; S.teams[1].hp = 1e9;
    field(S, 0, 40, 48.6, 'gun'); const q = field(S, 1, 46.6, 48.4), all = men(S, 1); let burst = 0;
    for (const s of S.squads) s.dir = { x: s.team ? -1 : 1, y: 0 };
    for (let i = 0; i < 14 * R.tps; i++) {
      /* 맞는 쪽은 쏘지 않는다. 걷는 쪽은 옆으로 오가며 서지 않는다 */
      const at = i + late, go = walk && at % 50 === 0 ? [{ k: 'retreat', team: 1 }] : [];
      if (go.length) { RALLY[1].rifle = { x: 46.6, y: at % 100 ? 45.2 : 51.4 }; }
      for (const e of Sim.step(S, go)) if (e.k === 'burst') burst++;
      for (const m of S.men) if (m.team) m.t = -1e9;
    }
    return [all * foe - S.men.filter(m => m.team).reduce((a, m) => a + m.hp, 0), burst];
  }, camp = RALLY[1].rifle;
  const [still, n] = hurt(false), [walk, k] = hurt(true); RALLY[1].rifle = camp;
  console.log('포탄 한 발에 다친 양: 서 있으면', Math.round(still), '비키면', Math.round(walk), `(${n}발, ${k}발)`);
  assert(still > walk * 1.3);
  const down = kind => { const S = quiet(), t = S.teams[1]; S.units = []; S.teams[0].era = 1; field(S, 0, 40, 17, kind); const had = t.hp; run(S, 20); return had - t.hp; };
  const guns = down('gun'), rifles = down('rifle');
  console.log('1차 대전 부대가 20초 동안 깎은 기지: 대포', Math.round(guns), '소총', Math.round(rifles), '/', R.baseHp);
  assert(guns > rifles * 1.5 && rifles > 0);
}

/* 적이 쳐들어오면 광부가 숨고, 물러가면 다시 일한다. 기지가 무너지면 진다 */
{
  const S = quiet(); run(S, 4); field(S, 1, 36.6, 64.6);
  let hid = 0; const ev = run(S, 30, () => { hid = Math.max(hid, S.units.filter(u => u.team === 0 && u.hid).length); });
  assert(ev.some(e => e.k === 'flee' && e.team === 0 && e.from === 1) && hid > 0, '광부가 기지에 숨는다');
  S.men = []; S.squads = []; S.teams[0].hp = R.baseHp; run(S, 25);
  assert(S.units.filter(u => u.team === 0).every(u => !u.hid && u.ore >= 0), '적이 없어지면 다시 캔다');
  S.teams[0].hp = 30; field(S, 1, 38, 62); const end = run(S, 40, () => S.over >= 0);
  assert(S.over === 1 && end.some(e => e.k === 'over' && e.team === 1));
  assert.deepStrictEqual(Sim.step(S, [train]), [], '끝난 판은 움직이지 않는다');
}
/* 시간 제한은 없다. 기지가 무너져야 끝난다 */
{
  const S = quiet(); S.units = []; S.tick = 3600 * R.tps; run(S, 20); assert(S.over < 0);
  S.teams[1].hp = 5; field(S, 0, 40, 17); run(S, 20, () => S.over >= 0); assert.strictEqual(S.over, 0);
}

/* 맡긴 일터를 기억한다. 적을 피했든 건물을 지었든, 조용해지면 시키지 않아도 그리로 돌아간다 */
{
  const S = quiet(), t = S.teams[0], u = S.units.find(v => !v.team); S.units = [u]; t.found[HILL] = 1;
  Sim.step(S, [send(HILL)]); assert(u.duty === HILL && t.manned[HILL]); run(S, 40, () => u.st === 'mine'); assert.strictEqual(u.st, 'mine');
  u.hp = 1e9; field(S, 1, 44, 42.6); run(S, 8); assert(u.ore !== HILL && Sim.crew(S, 0, HILL).used === 0 && u.duty === HILL, '적을 보면 피한다'); assert.strictEqual(Sim.crew(S, 0, HILL).away, 1);
  run(S, 12); assert(u.ore >= 0 && S.ores[u.ore].k === 'iron', '피해 있는 동안에는 철을 캔다');
  S.men = []; S.squads = []; let ev = run(S, 60, () => u.ore === HILL); assert(ev.some(e => e.k === 'resumed' && e.ore === HILL && !e.team), '조용해지면 돌아간다');
  t.have.iron = 1000; Sim.step(S, [build('home')]); assert.strictEqual(u.job, 'home'); ev = run(S, 60, () => u.ore === HILL); assert(t.site.home.lvl === 1 && u.ore === HILL, '짓고 나서도 돌아간다');
  /* 피해 있을 때 빼면 돌아가지 않는다 */
  t.alarm[HILL] = S.tick + 10 * R.tps; u.ore = u.slot = -1; for (const o of S.ores) for (const s of o.slots) s.by = 0; u.st = 'idle'; run(S, 1);
  assert.deepStrictEqual(kinds(Sim.step(S, [pull(HILL)]), 0), ['pulled']); run(S, 40); assert(u.duty < 0 && S.ores[u.ore].k === 'iron');
  /* 새로 시킨 일이 먼저다 */
  t.found[COAL] = 1; Sim.step(S, [send(HILL)]); Sim.step(S, [send(COAL)]); assert(u.duty === COAL && u.ore === COAL);
}

/* 의무병. 1차 대전부터 소총 부대에 한 명 있고, 쏘지 않는 대신 부대가 서 있으면 다친 사람을 낫게 한다 */
{
  const S = quiet(), t = S.teams[0]; S.units = []; S.teams[1].hp = 1e9; own(t, 'hall'); rich(t);
  const q = field(S, 0, 46, 49), all = () => Sim.menOf(S, q), aid = () => all().filter(m => m.aid), sum = () => all().reduce((a, m) => a + m.hp, 0);
  assert(!aid().length, '가스등 시대에는 없다'); t.study = .9999; Sim.step(S, []); assert(t.era === 1 && aid().length === 1 && all().length === 6, '시대가 오르면 한 명이 가방을 멘다');
  for (const m of all()) m.hp *= .5; const doc = aid()[0], own0 = doc.hp; let was = sum(); run(S, 12);
  assert(sum() - was > R.aid.heal * 9 && doc.hp === own0 && doc.st === 'aid', '서 있으면 고친다. 자기는 못 고친다');
  Sim.step(S, [march(46, 58)]); run(S, 1); was = sum(); run(S, 2); assert(q.st === 'move' && sum() === was, '걷는 동안에는 못 고친다');
  field(S, 1, 46, 45); q.x = 46; q.y = 49.5; q.to = null; q.st = 'hold'; for (const m of all()) { m.x = 46; m.y = 49.5; } const id = doc.id;
  assert(!run(S, 8).some(e => e.k === 'shot' && e.man === id), '쏘지 않는다'); S.men = S.men.filter(m => !m.team && !m.aid); S.squads = S.squads.filter(s => !s.team);
  was = sum(); run(S, 5); assert(sum() <= was + 1e-9, '의무병이 없으면 저절로 낫지 않는다');
  Sim.step(S, [retreat]); run(S, 60, () => all().length === 6 && aid().length === 1); assert(all().length === 6 && aid().length === 1, '기지에서 빈자리를 채우면 다시 온다');
  t.era = 1; for (const m of S.men) m.hp = -1; Sim.step(S, []); Sim.step(S, [draft()]); run(S, 12); assert.strictEqual(S.men.filter(m => m.aid && !m.team).length, 1, '새로 뽑은 부대에도 있다');
}

/* 광물이 바닥나면 다른 곳으로 옮기고, 다 떨어지면 기지 앞에서 쉰다 */
{
  const S = quiet(), keep = R.ai.plan; R.ai.plan = [];
  for (const o of S.ores) o.amt = o.big ? 80 : 10;
  Sim.step(S, [scout(40, 42)]);
  run(S, 300, () => { calm(S); });
  assert(S.ores.every(o => o.amt === 0 || !S.teams.some(t => t.found[o.id])), '찾은 것은 다 캔다');
  for (const u of S.units) { const b = S.teams[u.team].base; assert(u.st === 'idle' && u.ore < 0 && u.load === 0 && Math.hypot(u.x - b.x, u.y - b.y) < 4); }
  R.ai.plan = keep;
}

/* 같은 명령이면 같은 결과. 저장했다 이어도, 사이에 다른 배치를 두어도 똑같다 */
for (const map of [0, 7]) {
  const cmds = i => i === 300 ? [scout(41, 59)] : i === 700 ? [build('home')] : i === 1000 ? [scout(40, 42)] : i === 1300 ? [build('hall')] : i === 1900 ? [draft()] : i === 2300 ? [march(54.6, 65.6)] : i % 37 ? [] : [train, send(HILL), build('mill')];
  const go = cut => { let S = Sim.newGame(map); for (let i = 0; i < 3600; i++) { if (i === cut) { S = JSON.parse(JSON.stringify(S)); Sim.newGame(3); } Sim.step(S, cmds(i)); } return JSON.stringify(S); };
  const whole = go();
  assert(whole === go(777) && whole === go(2500));
}
console.log('규칙 통과');

Promise.all(parts).then(all => {
  const list = all.flat(), of = (name, map) => list.find(m => m.name === name && (map === undefined || m.map === map));
  for (const [name, map] of MATCHES) console.log(of(name, map).text);
  const good = list.filter(m => m.name === '안내대로');
  assert(good.every(m => m.over === 0 && m.sec > 390 && m.sec < 660), '안내대로 하면 어느 배치든 7분에서 11분 사이에 적 기지를 부순다');
  assert(good.every(m => m.eras > 1) && good.filter(m => m.eras > 2).length > 4, '그사이 2차 대전까지는 가고, 반 넘게는 현대까지 간다');
  assert(good.every(m => !m.boons.length || !m.boons[0].startsWith('적')) && good.filter(m => m.boons.length).length > 5, '장갑열차를 먼저 부술 틈이 있다');
  assert(good.every(m => m.coal < 900), '안내대로 하면 석탄이 산더미로 남지 않는다');
  assert(list.filter(m => m.name === '천천히').every(m => m.over === 0), '느긋하게 눌러도 이긴다');
  for (const m of list.filter(m => m.name === '가만히' || m.name === '뽑기만')) assert(m.over === 1 && m.sec > 480, '나가지 않으면 지지만 배울 시간은 8분이 넘는다');
  const best = of('안내대로', 0);
  for (const name of ['대포 없이', '시대 없이', '석탄 없이']) { const m = of(name, 0); assert(m.over === 1 || m.sec > best.sec * 1.1, name + '도 할 수 있지만 더 오래 걸린다'); }
  console.log('모두 통과');
}).catch(e => { console.error(e); process.exit(1); });
