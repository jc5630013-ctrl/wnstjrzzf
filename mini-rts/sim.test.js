/* 화면 없이 규칙만 검사한다. 실행: node mini-rts/sim.test.js
   한 판씩 두어 보는 것은 오래 걸려서 여러 프로세스로 나눠 돌린다 */
const assert = require('assert'), { spawn } = require('child_process');
const World = require('./map.js'), Sim = require('./sim.js');
const { R, ARMS, ARMY, BUILDS } = Sim, { N, E, T, BASES, PLOTS, RALLY, GOLD, LAYOUTS } = World, NATIONS = Object.keys(R.nations);

/* 광물 번호. 어느 배치든 아래쪽 편의 철, 탄광, 금맥 셋과 한가운데 금광은 번호가 같다 */
const IRON = 0, COAL = 3, VEIN = 5, VEINS = [5, 6, 7], HILL = 16, KINDS = ['rifle', 'gun', 'horse'];
const total = S => S.ores.reduce((a, o) => a + o.amt, 0) + S.teams.reduce((a, t) => a + t.got.iron + t.got.coal + t.got.gold, 0) + S.units.reduce((a, u) => a + u.load, 0);
const clock = S => { const s = Math.round(S.tick / R.tps); return `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2)}초`; };
const kinds = (ev, team) => ev.filter(e => e.team === team).map(e => e.k);
const cmd = (k, more) => Object.assign({ k, team: 0 }, more), train = cmd('train'), upgrade = cmd('upgrade'), advance = cmd('advance'), retreat = cmd('retreat');
const build = (b, x, y) => cmd('build', { b, x, y }), draft = (kind = 'rifle', line = 0) => cmd('draft', { kind, line }), branch = (kind, line) => cmd('branch', { kind, line }), send = ore => cmd('send', { ore }), pull = ore => cmd('pull', { ore }), lamp = (x, y) => cmd('lamp', { x, y }), march = (x, y, kind) => cmd('march', { x, y, kind });
const run = (S, sec, each) => { const ev = []; for (let i = 0; i < sec * R.tps; i++) { ev.push(...Sim.step(S, [])); if (each && each(S, ev)) break; } return ev; };
/* 도적도 열차도 적 부대도 없는 판. 광부 규칙만 볼 때 쓴다 */
const calm = S => { S.teams[1].rest = { rifle: 1e9, gun: 1e9, horse: 1e9 }; S.loco.due = 1e9; return S; };
const quiet = (map, open, nations) => { const S = calm(Sim.newGame(map, open, nations)); S.squads = []; S.men = []; return S; };
const rich = (t, n = 1e5) => { t.have = { iron: n, coal: n, gold: n }; };
const own = (t, ...list) => { for (const b of list) Object.assign(t.site[b], { lvl: 1, hp: R.site.hp }); };
/* 부대를 바로 세운다 */
const field = (S, team, x, y, kind = 'rifle', line = 0) => {
  S.teams[team].drill[kind] = .9999; S.teams[team].line[kind] = line; Sim.step(S, []);
  const q = S.squads.filter(s => s.team === team && s.kind === kind).pop(); q.x = x; q.y = y; q.to = null; q.st = 'hold'; q.trail = []; q.since = 1e9;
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
    else if (['go', 'back', 'run', 'job', 'move', 'home'].includes(u.st)) assert(S.tick - f.tick < 3 * R.tps, `걸렸다 ${u.st} ${u.x.toFixed(1)},${u.y.toFixed(1)}`);
  }
}
/* 언제나 지켜져야 하는 것 */
function sound(S) {
  S.teams.forEach((t, team) => {
    assert(t.have.iron >= 0 && t.have.coal >= 0 && t.have.gold >= 0 && t.queue <= R.queueMax && t.lvl <= R.up.length && t.era <= R.era.cost.length);
    assert(S.wrecked || Sim.myUnits(S, team).length + t.queue <= Sim.cap(t), '주택이 받아 주는 만큼만 산다');
    for (const kind of KINDS) { const all = S.squads.filter(q => q.team === team && q.kind === kind); assert(all.length <= R.corps && new Set(all.map(q => q.no)).size === all.length && all.every(q => Sim.menOf(S, q).length <= R.arms[kind].root.men), '병과마다 부대는 둘까지다'); }
    for (const b of Object.keys(t.site)) {
      const s = t.site[b], u = S.units.find(v => v.id === s.by);
      assert(s.lvl <= R.build[b].cost.length && (s.up < 0 || s.lvl < R.build[b].cost.length));
      assert(!s.by || (s.up >= 0 && u && u.team === team && u.job === b), '짓는 건물과 짓는 광부가 서로 맞아야 한다');
      assert(!Sim.stands(s) || (s.hp > 0 && s.hp <= R.site.hp && S.lots.some(l => l.team === team && l.b === b && l.x === s.x && l.y === s.y)), '서 있는 건물은 길을 막는다');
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
    if (u.ore >= 0) assert(!Sim.guarded(S, u.ore) && (S.ores[u.ore].k === 'iron' || S.teams[u.team].manned[u.ore]), '도적을 물리친 곳, 시킨 곳만 캔다');
    if (u.wick) assert(u.ore < 0 && !u.job && u.duty < 0, '점등원은 캐지도 짓지도 않는다');
  }
  for (const team of [0, 1]) assert(S.lamps.filter(l => l.team === team).length <= R.lamp.max);
  assert(S.lamps.every(l => l.hp > 0 && l.hp <= R.lamp.hp), '부서진 등은 남지 않는다');
  for (const m of S.men) assert(S.squads.some(q => q.id === m.sq && q.kind === m.kind && q.line === m.line) && m.hp > 0 && m.hp <= Sim.arm(S, m).hp + 1e-9);
  /* 하늘을 나는 것과 열차 말고는 물, 나무, 바위, 집을 넘지 않는다. 끼어서 빠져나오는 중인 사람만 봐준다 */
  for (const q of S.squads) if (q.kind !== 'loco' && !Sim.arm(S, q).fly) {
    assert(World.open[World.cell(q.x, q.y)], `부대가 막힌 칸에 들어갔다 ${q.kind} ${q.x.toFixed(2)},${q.y.toFixed(2)}`);
    for (const m of Sim.menOf(S, q)) assert(World.open[World.cell(m.x, m.y)] || m.jam > 2 * R.tps, `병사가 막힌 칸에 들어갔다 ${q.kind} ${m.x.toFixed(2)},${m.y.toFixed(2)}`);
  }
  const flags = new Set(S.squads.filter(q => q.team === 0 && q.flag).map(q => `${q.flag.x},${q.flag.y}`));
  assert(S.squads.every(q => !q.flag || q.to) && flags.size <= S.squads.filter(q => q.team === 0).length, '깃발은 가는 동안에만 꽂혀 있다');
}
function play(name, map, brain, nations = []) {
  const S = Sim.newGame(map, [], nations), from = new Map(), fell = [0, 0, 0], lost = [0, 0], razed = [0, 0], eras = [], boons = [];
  let sum = total(S);
  while (S.over < 0) {
    const ev = Sim.step(S, brain(S) || []);
    for (const e of ev) if (e.k === 'razed') { razed[e.team]++; if (e.b === 'home') S.wrecked = 1; } else if (e.k === 'fall') { if (e.man) fell[e.team]++; else { lost[e.team]++; sum = total(S); } } else if (e.k === 'era' && !e.team) eras.push(clock(S)); else if (e.k === 'boon') boons.push((e.team ? '적 ' : '') + clock(S));
    assert(Math.abs(total(S) - sum) < 1e-6, '광물은 새로 생기지 않고, 짐을 든 광부가 쓰러질 때만 사라진다');
    watch(S, from);
    sound(S);
    assert(S.tick < 2400 * R.tps, '시간 제한이 없어도 승부는 난다');
  }
  const mined = S.teams.map(t => t.got.iron + t.got.coal + t.got.gold), left = S.teams.map(t => ['iron', 'coal', 'gold'].map(k => Math.round(t.have[k])).join('/'));
  return { name, map, nations, over: S.over, sec: S.tick / R.tps, eras: eras.length, boons, coal: S.teams[0].have.coal,
    text: [name.padEnd(8), (nations[0] || 'uk') + '-' + (nations[1] || 'uk'), '배치 ' + map, S.over ? '적 승리' : '내 승리', clock(S), '| 캔 양', mined.join(' : '), '| 남은 철/석탄/금', left.join(' : '), '| 잃은 광부', lost.join(' : '), '| 잃은 병사', fell.slice(0, 2).join(' : '), '| 무너진 건물', razed.join(' : '), '| 시대', eras.join(', ') || '없음', '| 열차', boons.join(', ') || '없음'].join(' ') };
}

/* 안내를 따라 하는 사람. lag초쯤 보다가 누르고, 한 번 누르면 tap초를 쓴다. skip에 적은 것은 안 하고, siege초가 지나면 적 기지로 간다 */
const guided = ({ lag = 4, tap = 2.4, skip = '', coalMen = 2, goldMen = 3, siege = 330, line = {}, lamps = [], far = {}, corps = 2 } = {}) => {
  let busy = 0, wish = '', since = 0;
  const yes = k => !skip.includes(k);
  return S => {
    const t = S.teams[0], sec = S.tick / R.tps;
    if (sec < busy) return [];
    const n = Sim.myUnits(S, 0).length, q = Sim.squadOf(S, 0), left = men(S, 0), site = t.site, foe = S.teams[1].base;
    const onIron = S.units.filter(u => u.team === 0 && u.ore >= 0 && S.ores[u.ore].k === 'iron').length, raising = Object.values(site).some(s => s.up >= 0);
    const crew = o => Sim.crew(S, 0, o), want = (o, m) => onIron > 3 && !Sim.guarded(S, o) && S.ores[o].amt > 0 && t.alarm[o] < S.tick && crew(o).used < Math.min(m, crew(o).max);
    const price = b => site[b].up < 0 && !Sim.early(t, b) && Sim.price(t, b), can = b => price(b) && !Sim.lacks(t, price(b)) && (site[b].x !== null || !!where(b)),
      /* 터가 없는 나라는 영국의 터에서 가까운 데에 짓는다. far에 적은 건물만 그 자리 곁에 짓는다 */
      where = b => { const [x, y] = far[b] || Object.values(PLOTS[0].find(p => p.b === b)).slice(1); return Sim.lots(S, 0).sort((c, d) => Math.hypot(c.x - x, c.y - y) - Math.hypot(d.x - x, d.y - y))[0]; }, raise = b => { const p = site[b].x === null ? where(b) : site[b]; return build(b, p.x, p.y); }, era = R.era.cost[t.era], up = Sim.early(t, 'up') ? null : R.up[t.lvl];
    const home = q && Math.hypot(q.x - t.camp.rifle.x, q.y - t.camp.rifle.y) < 3, fight = q && Sim.menOf(S, q).some(m => m.at), vein = VEINS.find(o => Sim.guarded(S, o)), free = VEINS.find(o => want(o, 2)), g = Sim.squadOf(S, 0, 'gun'), rail = !!g && t.boon < S.tick && S.squads.some(s => s.kind === 'loco') && !S.loco.a && Sim.depot(S.loco.side);
    let w = null;
    /* 소총 부대가 기지를 두드리는 동안 놀고 있는 부대도 부른다 */
    const rest = q && Math.hypot(q.x - foe.x, q.y - foe.y) < 9 ? Sim.squadsOf(S, 0).filter(s => { const c = Sim.campOf(S, s); return s !== q && s.st === 'hold' && !s.to && Math.hypot(s.x - c.x, s.y - c.y) < 3 && Sim.menOf(S, s).length === R.arms[s.kind].root.men; }).map(s => s.id) : [];
    const split = S.squads.find(s => !s.team && s.fork), pick = kind => draft(kind, Sim.choices(S, 0, kind).includes(line[kind]) ? line[kind] : 0);
    /* 병과마다 하나씩 갖춘 다음에 둘째 부대를 뽑는다 */
    const more = corps > 1 && KINDS.find(k => { const has = Sim.squadsOf(S, 0, k).length; return has && has < corps && t.drill[k] < 0 && !Sim.lacks(t, ARMS[k][0][t.era].cost); });
    /* 기지가 맞는데 부대가 멀리 있으면 돌아와 막는다. 우리가 적 기지를 더 많이 부쉈으면 그냥 끝을 본다 */
    const struck = t.hit && S.tick - t.hit < 4 * R.tps && q && q.st !== 'back' && Math.hypot(q.x - t.base.x, q.y - t.base.y) > 13 && !(S.teams[1].hp < t.hp && Math.hypot(q.x - foe.x, q.y - foe.y) < 9);
    if (split) w = Object.assign(branch(split.kind, Sim.choices(S, 0, split.kind, split).includes(line[split.kind]) ? line[split.kind] : 0), { squad: split.id });
    else if (struck) w = retreat;
    else if (q && q.st !== 'back' && !home && left <= 2) w = retreat;
    else if (n >= 4 && !site.home.lvl && can('home')) w = raise('home');
    else if (yes('coal') && n >= 5 && want(COAL, coalMen)) w = send(COAL);
    else if (yes('coal') && !site.mill.lvl && can('mill')) w = raise('mill');
    else if (yes('army') && !site.hall.lvl && (site.mill.lvl || !yes('coal')) && can('hall')) w = raise('hall');
    else if (yes('army') && site.hall.lvl && !q && t.drill.rifle < 0 && !Sim.lacks(t, ARMS.rifle[0][t.era].cost)) w = pick('rifle');
    else if (yes('era') && site.shop.lvl && era && t.study < 0 && !Sim.lacks(t, era)) w = advance;
    else if (yes('up') && site.mill.lvl && up && !Sim.lacks(t, up) && (!yes('era') || t.lvl < t.era)) w = upgrade;
    else if (yes('era') && !site.shop.lvl && can('shop')) w = raise('shop');
    else if (yes('gun') && t.era && !g && t.drill.gun < 0 && !Sim.lacks(t, ARMS.gun[0][t.era].cost)) w = pick('gun');
    /* 제철소가 멈췄거나 대포를 뽑을 석탄이 모자라면 탄광에 더 보낸다. 게임의 안내도 이렇게 한다 */
    else if (yes('coal') && site.mill.lvl && (!Sim.burning(t) || (yes('gun') && t.era && !g && t.drill.gun < 0 && Sim.lacks(t, ARMS.gun[0][t.era].cost) === 'coal')) && want(COAL, 4)) w = send(COAL);
    else if (yes('horse') && t.era && g && !Sim.squadOf(S, 0, 'horse') && t.drill.horse < 0 && !Sim.lacks(t, ARMS.horse[0][t.era].cost)) w = pick('horse');
    else if (more && (!era || t.study >= 0 || t.have.iron > era.iron + 200)) w = pick(more);
    else if (q && q.st === 'hold' && !fight && !q.to && (!home || left >= 6 || t.have.iron < 60)) {
      const near = S.men.find(m => m.team === 1 && Math.hypot(m.x - q.x, m.y - q.y) < 7);
      if (near && left >= 3) w = march(near.x, near.y);
      else if (vein !== undefined && left >= 4) w = march(S.ores[vein].x, S.ores[vein].y, 'rifle');
      else if (left < 5 && !home) w = retreat;
      else if (yes('rail') && rail && Math.hypot(q.x - rail.x, q.y - rail.y) > 2) w = march(rail.x, rail.y);
      else if (yes('rail') && rail) w = null;
      else if (siege && sec > siege) { if (Math.hypot(q.x - foe.x, q.y - foe.y) > 6.5) w = march(foe.x, foe.y); }
      else if (yes('hill') && Math.hypot(q.x - 40, q.y - 43.6) > 2.5) w = march(40, 43.6);
    }
    if (!w && rest.length) w = cmd('march', { x: foe.x, y: foe.y, squads: rest });
    if (!w && free !== undefined) w = send(free);
    if (!w && n + t.queue >= Sim.cap(t) && can('home')) w = raise('home');
    if (!w && yes('hill') && n >= 7 && site.mill.lvl && q && want(HILL, goldMen)) w = send(HILL);
    /* 가스등은 석탄이 넉넉할 때 정해 둔 자리에 하나씩 세운다. 꺼지면 다시 세운다 */
    const dark = lamps.find(([x, y]) => !S.lamps.some(l => !l.team && Math.hypot(l.x - x, l.y - y) < 3));
    if (!w && dark && t.have.coal > 60) w = lamp(...dark);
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
const SLOW = { lag: 10, tap: 5, coalMen: 1, goldMen: 2, siege: 420 }, MATCHES = [
  ...each.map(m => ['안내대로', m, {}]), ...[0, 3, 7, 8].map(m => ['천천히', m, SLOW]),
  /* 나라를 섞어서. 나라마다 제 갈래도 골라 본다 */
  ['안내대로', 1, { line: { rifle: 3 } }, ['fr', 'de']], ['안내대로', 4, { line: { rifle: 3 } }, ['de', 'us']], ['안내대로', 6, { line: { horse: 3 } }, ['us', 'fr']], ['안내대로', 2, { line: { gun: 3 } }, ['uk', 'us']],
  ['안내대로', 5, {}, ['fr', 'uk']], ['안내대로', 7, { far: { mill: [47, 42], hall: [44, 57] } }, ['us', 'de']], ['천천히', 2, SLOW, ['de', 'fr']], ['천천히', 5, SLOW, ['us', 'uk']],
  ['가만히', 0, null], ['가만히', 5, null], ['뽑기만', 1, { skip: 'coal army hill era up gun horse rail', siege: 0 }],
  ['대포 없이', 0, { skip: 'gun' }], ['시대 없이', 0, { skip: 'era gun horse' }], ['석탄 없이', 0, { skip: 'coal gun' }], ['강화 없이', 0, { skip: 'up' }], ['열차 두고', 0, { skip: 'rail' }], ['기병 없이', 0, { skip: 'horse' }], ['둘째 없이', 3, { corps: 1 }], ['등 세우며', 5, { lamps: [[40, 46], [22, 50], [60, 50], [40, 30], [12, 40]] }]
];
if (process.argv[2] === 'play') {
  const [part, of] = process.argv.slice(3).map(Number);
  MATCHES.forEach(([name, map, how, nations], i) => { if (i % of === part) process.stdout.write(JSON.stringify(play(name, map, how ? guided(how) : () => [], nations)) + '\n'); });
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
    for (const p of PLOTS[team]) { const d = Sim.porch(S.teams[team], p.b); assert(World.open[World.cell(d.x, d.y)], '짓는 사람이 설 자리가 있다'); go(d.x, d.y); }
  }
  /* 점등원은 도적을 보면 그만두고 다치지 않고 돌아온다. 못 쓴 석탄은 돌려받고, 도적이 있다는 것은 알게 된다 */
  for (const ore of VEINS) {
    const G = Sim.newGame(map), o = G.ores[ore], t = G.teams[0]; calm(G); G.units = []; t.have.coal = 40;
    G.squads = G.squads.filter(q => q.ore >= ore); G.men = G.men.filter(m => G.squads.some(q => q.id === m.sq));
    const cost = R.lamp.cost.coal, camp = G.squads.find(q => q.ore === ore);
    assert(kinds(Sim.step(G, [lamp(camp.x, camp.y)]), 0).includes('lamp') && t.have.coal === 40 - cost);
    let ev = run(G, 45, (_, all) => all.some(e => e.k === 'shy')); assert(ev.some(e => e.k === 'shy') && t.have.coal === 40 && !G.lamps.length && G.men.some(m => Sim.seen(G, 0, m)), '도적을 보면 그만둔다');
    ev = run(G, 45, () => !G.units.length); assert(!G.units.length && !ev.some(e => e.k === 'fall'), '무사히 돌아온다');
  }
}

/* ---------- 명령 거절 ---------- */
{
  const S = Sim.newGame(), t = S.teams[0], one = c => kinds(Sim.step(S, [c]), 0);
  assert.deepStrictEqual(kinds(Sim.step(S, [train, train, train]), 0), ['queued', 'queued', 'poor']);
  assert.deepStrictEqual([send(IRON), send(VEIN), upgrade, advance, draft(), draft('gun'), march(40, 50), retreat, lamp(40, 50)].map(c => one(c)[0]), ['nobody', 'guarded', 'noMill', 'noShop', 'noHall', 'noShop', 'noSquad', 'noSquad', 'noCoal']);
  t.have.iron = 1000;
  assert.deepStrictEqual([build('mill'), build('shop'), train, train].map(c => one(c)[0]), ['noCoal', 'noGold', 'queued', 'cap'], '처음에는 광부 다섯까지다');
  own(t, 'hall', 'shop', 'mill'); const had = t.have.iron;
  assert.deepStrictEqual(kinds(Sim.step(S, [draft(), draft()]), 0), ['drafted', 'drilling'], '한 번에 한 부대씩 뽑는다');
  assert.strictEqual(t.have.iron, had - ARMS.rifle[0][0].cost.iron);
  t.drill.rifle = .9999; Sim.step(S, []); Sim.step(S, [draft()]); t.drill.rifle = .9999; Sim.step(S, []); assert.deepStrictEqual([Sim.squadsOf(S, 0, 'rifle').map(q => q.no).join(), one(draft())[0]], ['0,1', 'hasSquad'], '병과마다 부대는 둘까지다');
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
  assert(ev.some(e => e.k === 'built' && e.b === 'home' && e.lvl === 1 && !e.team) && Math.abs(hands - R.build.home.sec * R.nations.uk.time * R.tps) <= 1);
  assert(Sim.cap(t) === cap + R.room && !u.job && u.ore >= 0, '짓고 나면 다시 캔다');
  /* 짓던 사람이 달아나면 멈췄다가, 조용해지면 다시 짓는다 */
  Sim.step(S, [build('home')]); run(S, 30, () => t.site.home.up > .4);
  const foe = field(S, 1, 42.5, 67.2); run(S, 2); const kept = t.site.home.up;
  assert(kept > .4 && kept < 1 && !t.site.home.by); run(S, 2); assert.strictEqual(t.site.home.up, kept);
  S.men = S.men.filter(m => m.sq !== foe.id); S.squads = []; S.teams[1].drill.rifle = -1;
  assert(run(S, 60).some(e => e.k === 'built' && e.b === 'home' && e.lvl === 2));
}

/* ---------- 재화 ---------- */
/* 석탄은 보내야만 캔다. 제철소가 있어야 타고, 타는 동안 철이 두 배가 된다 */
{
  const S = quiet(), t = S.teams[0];
  let ev = run(S, 12);
  assert(ev.some(e => e.k === 'drop' && e.team === 0) && ev.every(e => !e.hot && (e.k !== 'drop' || e.n === R.iron.load)));
  const idle = quiet(); idle.teams[0].site.home.lvl = 2; idle.teams[0].have.iron = 1e4; for (let i = 0; i < 9; i++) { Sim.step(idle, [train]); run(idle, 5); }
  assert(Sim.myUnits(idle, 0).length > 6 && Sim.myUnits(idle, 0).every(u => u.ore < 0 || idle.ores[u.ore].k === 'iron') && Sim.crew(idle, 0, COAL).used === 0, '시키지 않으면 석탄이나 금으로 가지 않는다');
  assert.deepStrictEqual(kinds(Sim.step(S, [send(COAL)]), 0), ['sent'], '어디 있는지 아니까 바로 보낸다');
  const u = S.units.find(v => v.team === 0 && v.ore === COAL);
  ev = run(S, 30);
  assert(u.ore === COAL && t.have.coal > 0 && ev.every(e => !e.hot), '제철소가 없으면 쌓이기만 한다');
  own(t, 'mill'); ev = run(S, 15);
  assert(ev.some(e => e.k === 'run' && e.team === 0) && ev.filter(e => e.k === 'drop' && e.team === 0).every(e => e.kind === 'iron' ? e.hot && e.n === R.iron.load * R.boost : !e.hot && e.n === R.coal.load));
  /* 한 명 빼면 다른 일을 찾고, 빠져나온 곳으로 바로 돌아가지 않는다 */
  assert(kinds(Sim.step(S, [pull(COAL)]), 0).includes('pulled'));
  run(S, 6); assert(Sim.crew(S, 0, COAL).used === 0 && u.ore >= 0 && S.ores[u.ore].k === 'iron');
  assert(kinds(Sim.step(S, [pull(COAL)]), 0).includes('nobody'));
  /* 태운 만큼 줄고, 다 타면 멈춘다 */
  t.have.coal = 3 * R.iron.load / R.burn; u.load = 0; u.kind = '';
  ev = run(S, 20);
  assert(ev.filter(e => e.k === 'drop' && e.team === 0 && e.hot).length === 3 && t.have.coal === 0 && ev.some(e => e.k === 'stop' && e.team === 0), '철 burn에 석탄 하나가 탄다');
}
/* 곡괭이는 한 단계마다 처음 양의 절반씩 더 캔다 */
{
  const S = quiet(), t = S.teams[0]; own(t, 'mill'); t.era = 1; t.have.gold = R.up[0].gold + R.up[1].gold - 1;
  assert.deepStrictEqual(kinds(Sim.step(S, [upgrade, upgrade]), 0), ['upgraded', 'noGold']);
  const drops = run(S, 20).filter(e => e.k === 'drop');
  assert(drops.some(e => e.team === 0 && e.n === R.iron.load * 1.5) && drops.filter(e => e.team === 1).every(e => e.n === R.iron.load), '강화한 편만 많이 캔다');
}

/* ---------- 안개와 가스등 ---------- */
{
  const S = quiet(), t = S.teams[0], foe = S.teams[1].base; S.teams[1].have.iron = 0;
  assert(!Sim.seen(S, 0, GOLD) && !Sim.seen(S, 0, foe), '처음에는 내 기지 둘레만 보인다');
  const known = () => t.seen.reduce((a, v) => a + v, 0), before = known(), miners = Sim.myUnits(S, 0).map(u => u.id), sees = p => Sim.eyes(S, 0).some(e => Sim.reach(e.x - p.x, e.y - p.y) < e.r), spot = { x: 40, y: 45.4 };
  t.have.coal = 200; assert.deepStrictEqual(kinds(Sim.step(S, [lamp(spot.x, spot.y)]), 0), ['lamp']);
  const u = S.units.find(v => v.wick); assert(u && !miners.includes(u.id) && Sim.myUnits(S, 0).length === miners.length && S.lamps.length === 1 && !S.lamps[0].on, '광부가 아니라 점등원이 나간다');
  let ev = run(S, 40, (_, all) => all.some(e => e.k === 'lit')); assert(ev.some(e => e.k === 'lit' && !e.team) && S.lamps[0].on && known() > before * 1.5 && !Sim.seen(S, 0, foe), '걸어간 둘레가 밝아지고 불이 켜진다');
  run(S, 40, () => !S.units.some(v => v.wick)); assert(!S.units.some(v => v.wick) && Sim.myUnits(S, 0).length === miners.length, '켜고 나면 돌아가 사라진다');
  run(S, 60); assert(sees({ x: 40, y: 42.4 }) && sees({ x: 45.8, y: 45.4 }) && !sees({ x: 47, y: 45.4 }), '아무도 없어도 그 둘레가 내내 보인다');
  /* 다섯째를 세우면 먼저 켠 것부터 꺼진다 */
  for (const x of [30, 34, 46]) Sim.step(S, [lamp(x, 60)]); assert(S.lamps.length === R.lamp.max); const old = S.lamps[0].id; Sim.step(S, [lamp(40, 56)]); assert(S.lamps.length === R.lamp.max && !S.lamps.some(l => l.id === old));
  run(S, 60); assert(S.lamps.every(l => l.on) && !S.units.some(v => v.wick));
  /* 등은 총에 맞으면 부서진다. 가까이 사람이 있으면 사람부터 쏜다. 시대가 오르면 더 멀리 비춘다 */
  const Z = quiet(), at = World.nearest(46, 49), post = team => { Z.lamps = [{ id: 900, team, x: at.x, y: at.y, on: 1, hp: R.lamp.hp, hit: 0, by: -1 }]; }; Z.units = []; post(0);
  const near = () => Sim.eyes(Z, 0).filter(e => e.x === at.x)[0].r; const dim = near(); Z.teams[0].era = 3; assert(near() > dim + 1); Z.teams.forEach(v => { v.era = 1; });
  const mine = field(Z, 0, at.x - 1, at.y + 1); field(Z, 1, at.x + 1, at.y - 3); ev = run(Z, 2); assert(ev.some(e => e.k === 'shot' && e.team === 1) && ev.every(e => e.k !== 'shot' || e.unit !== 900), '사람부터 쏜다');
  Z.men = Z.men.filter(m => m.sq !== mine.id); Z.squads = Z.squads.filter(q => q !== mine); ev = run(Z, 8, (_, all) => all.some(e => e.k === 'broke')); assert(!Z.lamps.length && ev.some(e => e.k === 'broke' && !e.team && e.by === 1 && e.x === at.x), '부서지면 알려 준다');
  /* 대포도, 나는 것도, 우리 부대도 등을 부순다. 켜지 않은 등과 제 편의 등은 안 맞는다 */
  for (const [kind, line] of [['gun', 1], ['horse', 2], ['rifle', 0]]) { Z.men = []; Z.squads = []; post(1); field(Z, 0, at.x, at.y + 3.4, kind, line); ev = run(Z, 25, (_, all) => all.some(e => e.k === 'broke')); assert(ev.some(e => e.k === 'broke' && e.team === 1 && !e.by), `${kind}도 부순다`); }
  Z.men = []; Z.squads = []; post(1); field(Z, 1, at.x, at.y - 2); run(Z, 6); assert.strictEqual(Z.lamps.length, 1); post(0); Z.lamps[0].on = 0; run(Z, 6); assert.strictEqual(Z.lamps.length, 1);
  /* 금맥 자리는 먼저 온 쪽이 차지한다 */
  const two = quiet(), v = two.ores[VEIN]; Sim.step(two, [send(VEIN)]); run(two, 16);
  assert(Sim.crew(two, 0, VEIN).used === 1 && Sim.crew(two, 0, VEIN).max === 2 && v.slots.some(s => s.by));
  assert.deepStrictEqual(Sim.crew(two, 1, VEIN), { used: 0, max: 1, away: 0 });
  /* 물이나 숲을 눌러도 가장 가까운 땅으로 간다 */
  const wet = T.findIndex((k, i) => k === World.WATER && i > N * 40), p = World.nearest(wet % N, Math.floor(wet / N));
  assert(World.open[World.cell(p.x, p.y)]);
}

/* 광산이나 기지나 건물을 콕 찍어도, 그 너머로 보내도 걸리지 않고 도착한다. 점등원도 부대도 같다 */
{
  const S = quiet(), from = new Map(), keep = R.ai.plan; S.teams[1].have.iron = 0; R.ai.plan = [];
  const spots = [[41.2, 59.4], [41.2, 56], [40, 40], [40, 36], [40, 43], [42, 17], [40, 13], [44.3, 15.4], [40, 24], [40, 40], [40, 67], [25.4, 68], [54.6, 65.6], [21, 42.4], [21, 40], [11, 60], [69, 20], [75, 74], [42.5, 70.5], [37.7, 58.3], [42.2, 57.9]];
  S.units = []; S.teams[1].hp = 1e9; S.teams[0].have.coal = 1e6;
  for (const [x, y] of spots) {
    Sim.step(S, [lamp(x, y)]);
    const u = S.units.find(v => v.wick), l = S.lamps.find(v => v.id === u.wick);
    for (let i = 0; i < 60 * R.tps && !l.on; i++) { Sim.step(S, []); watch(S, from); }
    assert(l.on && Math.hypot(l.x - x, l.y - y) < 3.4 && World.open[World.cell(l.x, l.y)] && World.open[World.cell(u.x, u.y)], `${x},${y}에 등을 켠다`);
    S.units = [];
  }
  const at = RALLY[0], q = field(S, 0, at.rifle.x, at.rifle.y), g = field(S, 0, at.gun.x, at.gun.y, 'gun');
  for (const [x, y] of spots) {
    if (Math.hypot(x - BASES[1].x, y - BASES[1].y) < 10) continue;
    Sim.step(S, [march(x, y)]);
    assert(q.pace === ARMS.gun[0][0].speed && g.pace === q.pace, '같이 가면 느린 쪽에 맞춘다');
    assert(q.flag && q.flag.x === g.flag.x && q.flag.y === g.flag.y, '함께 보낸 부대는 깃발이 하나다');
    let first = 0; for (let i = 0; i < 150 * R.tps && (q.st === 'move' || g.st === 'move'); i++) { Sim.step(S, []); watch(S, from); sound(S); if (!first && !(q.to && g.to)) first = S.tick; }
    assert(!q.flag && !g.flag && S.tick - first < 12 * R.tps, `다 가면 깃발이 뽑히고, 뿔뿔이 흩어지지 않는다 ${x},${y} ${(S.tick - first) / R.tps}`);
    run(S, 4);
    assert(q.st === 'hold' && Math.hypot(q.x - x, q.y - y) < 3.4 && g.st === 'hold' && Math.hypot(g.x - x, g.y - y) < 6, `부대가 ${x},${y}에 도착한다`);
    for (const s of [q, g]) for (const m of Sim.menOf(S, s)) assert(m.st === 'stand' && World.open[World.cell(m.x, m.y)] && Math.hypot(m.x - s.x, m.y - s.y) < (s === g ? 5.4 : 1.8), '제자리에 줄을 맞춰 선다');
    const cars = Sim.menOf(S, g); assert(cars.every((a, i) => cars.slice(0, i).every(b => Math.hypot(a.x - b.x, a.y - b.y) > 1.1)), `대포가 한자리에 포개지지 않는다 ${x},${y}`);
  }
  R.ai.plan = keep;
}
/* 셋이나 여섯을 함께 보내면 좁은 데든 선로 위든 모두 닿아서 깃발이 뽑히고, 탈것이 한자리에 포개지거나 선로에 서지 않는다. 걷는 동안에도 줄을 짓는다 */
for (const [map, all] of [[1, KINDS], [4, KINDS], [2, [...KINDS, ...KINDS]]]) {
  const S = quiet(map), at = RALLY[0], team = all.map((k, i) => { const c = at[k + (i > 2 ? 1 : '')]; return field(S, 0, c.x, c.y, k); }); S.units = []; S.teams[0].era = 1; S.loco.due = 1e9;
  const heap = far => { const cars = S.men.filter(m => m.kind !== 'rifle'); let n = 0; cars.forEach((a, i) => cars.slice(0, i).forEach(b => { if (Math.hypot(a.x - b.x, (a.y - b.y) / .85) < far) n++; })); return n; };
  let steps = 0, tight = 0;
  for (const [x, y] of [[24.8, 35.1], [74.1, 38.9], [24.4, 42.5], [40, 43.6], [6, 41], [15.9, 44.5], [58.8, 27.1], [41.2, 56]]) {
    Sim.step(S, [march(x, y)]);
    for (let i = 0; i < 130 * R.tps && team.some(q => q.st === 'move'); i++) { Sim.step(S, []); steps++; if (heap(.9)) tight++; }
    assert(team.every(q => q.st === 'hold' && !q.to && !q.flag), `셋 다 닿는다 ${map} ${x},${y} ${team.map(q => q.kind + ' ' + q.st).join()}`);
    run(S, 8); assert(!heap(.7), `탈것이 한자리에 서지 않는다 ${map} ${x},${y}`);
    for (const m of S.men) if (m.kind !== 'rifle') assert(World.offTrack(m.x, m.y) > .9, `선로 위에 서지 않는다 ${map} ${x},${y}`);
  }
  assert(tight < steps * (all.length > 3 ? .7 : .25), `걷는 동안에도 포개지지 않는다 ${tight} / ${steps}`);
}

/* ---------- 부대 ---------- */
/* 광부는 도적이 지키는 금을 못 캐고, 부대가 이기면 그때부터 캘 수 있다 */
{
  const S = Sim.newGame(), v = S.ores[VEIN], t = S.teams[0]; calm(S);
  own(t, 'hall'); t.have.iron = 400; Sim.step(S, [draft()]); run(S, R.arms.rifle.root.sec + 6);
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
  R.ai = Object.assign({}, keep, { men: { rifle: b.rifle || 5, gun: b.gun || 2, horse: b.horse || 3 }, plan: [], stay: 1e6, coalAt: 1e9, goldAt: 1e9, draftAt: { rifle: 1e9, gun: 1e9, horse: 1e9 }, locoAt: 1e9 });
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
  for (const era of [0, 1, 2, 3]) for (const [a, b, n] of [['rifle', 'horse', 6], ['horse', 'gun', 4], ['gun', 'rifle', 3]]) {
    const r = duel({ era, [a]: n }, { era, [b]: R.arms[b].root.men }, [0]); show.push(`${era} ${a}-${b} ${r.join(':')}`);
    assert(r[0] > 0 && !r[1], `${era}시대 ${a}는 ${b}를 이긴다 ${r}`);
  }
  for (const era of [1, 2, 3]) for (const go of [[0], [1], [0, 1]]) { const r = duel(six(era), six(era - 1), go); if (go.length > 1) show.push(`${era} 대 ${era - 1} ${r.join(':')}`); assert(r[0] >= 3 && !r[1], '한 시대 앞서면 다가가도 이긴다 ' + era + r); }
  for (const era of [0, 1, 2, 3]) { const r = duel({ era, rifle: 6, gun: 3 }, six(era), [0]); show.push(`대포까지 ${era} ${r.join(':')}`); assert(r[0] >= 3 && !r[1], '대포가 거들면 같은 시대의 소총을 이긴다'); }
  assert(!duel({ era: 0, gun: 3 }, { era: 0, rifle: 5 }, [1])[0] && duel({ era: 2, gun: 3 }, { era: 2, rifle: 5 }, [1])[0], '야포는 혼자 못 버티고, 전차는 버틴다');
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
  up(); assert(t.era === 1 && !squad().fork && one(branch('rifle', 2)) === 'shut' && Sim.arm(S, squad()) === ARMS.rifle[1][1], '산병은 저격병으로 이어진다');
  for (const m of S.men) m.hp = -99; Sim.step(S, []); assert.deepStrictEqual(Sim.choices(S, 0, 'rifle'), [0, 1, 2], '쓰러지면 처음부터 다시 고른다');
  t.era = 0; Sim.step(S, [draft()]); run(S, 12); up();
  assert(squad().fork && Sim.arm(S, squad()) === ARMS.rifle[0][1], '고르기 전에는 가던 갈래로 올라간다');
  assert.deepStrictEqual([branch('rifle', 1), branch('rifle', 2), branch('rifle', 0)].map(one), ['shut', 'branched', 'shut']);
  assert(Sim.arm(S, squad()) === ARMS.rifle[2][1] && Sim.menOf(S, squad()).every(m => m.hp === ARMS.rifle[2][1].hp && m.line === 2));
  /* 두 부대는 저마다 고른다. 같은 병과라도 다른 길로 갈 수 있다 */
  for (const m of S.men) m.hp = -99; Sim.step(S, []); t.era = 0; const pair = [0, 1].map(() => field(S, 0, 37, 60)); up(); assert(pair.every(q => q.fork));
  assert.deepStrictEqual(kinds(Sim.step(S, [Object.assign(branch('rifle', 2), { squad: pair[1].id })]), 0), ['branched']); assert(pair[0].line === 0 && pair[0].fork && pair[1].line === 2 && !pair[1].fork, '고른 부대만 바뀐다');
}
/* 부대마다 따로 부린다. 번호를 적은 부대만 움직이고, 물러나면 제 자리로 간다. 첫째가 없어지면 새로 뽑은 부대가 그 자리를 잇는다 */
{
  const S = quiet(), t = S.teams[0]; S.units = []; S.teams[1].hp = 1e9; own(t, 'hall', 'shop'); rich(t); const [a, b] = [0, 1].map(i => field(S, 0, 36 - i * 3, 61)); assert(a.no === 0 && b.no === 1 && Sim.campOf(S, b) === t.camp.rifle1);
  Sim.step(S, [cmd('march', { x: 40, y: 56, squads: [b.id] })]); assert(b.to && !a.to); run(S, 20, () => !b.to); Sim.step(S, [cmd('retreat', { squads: [b.id] })]); assert(b.st === 'back' && a.st === 'hold'); run(S, 30, () => !b.to);
  assert(Math.hypot(b.x - t.camp.rifle1.x, b.y - t.camp.rifle1.y) < 1); for (const m of Sim.menOf(S, a)) m.hp = -99; Sim.step(S, []); const c = field(S, 0, 36, 61); assert(c.no === 0 && b.no === 1);
  /* 소총 부대 둘을 함께 보내면 포개지지 않고 나란히 선다 */
  for (const [x, y] of [[46, 49], [40, 43.6], [25, 57], [60, 30]]) { Sim.step(S, [march(x, y)]); run(S, 90, () => !c.to && !b.to); run(S, 4); assert(!c.to && !b.to && Math.hypot(c.x - b.x, c.y - b.y) > 2.2, `나란히 선다 ${x},${y} ${Math.hypot(c.x - b.x, c.y - b.y).toFixed(1)}`); }
}
/* 기병은 모병소에서 금을 내고 뽑고, 달려들어 광부를 벤다 */
{
  const S = quiet(), t = S.teams[0]; own(t, 'hall'); t.have = { iron: 1000, coal: 0, gold: 0 };
  assert.deepStrictEqual(kinds(Sim.step(S, [draft('horse')]), 0), ['noGold']); t.have.gold = 30;
  assert.deepStrictEqual(kinds(Sim.step(S, [draft('horse')]), 0), ['drafted']); run(S, 16); assert.strictEqual(men(S, 0, 'horse'), R.arms.horse.root.men);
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
  const Z = quiet(); Z.units = []; Z.teams.forEach(u => { u.era = 1; }); field(Z, 1, 47, 40, 'horse', 2); field(Z, 0, 47, 43, 'gun', 2); run(Z, 25); assert(men(Z, 1, 'horse') < 2 && men(Z, 0, 'gun') > 1, '대공포는 비행기를 떨어뜨린다. 하나 남으면 달아난다');
}
/* 산병은 숲가에 서면 가까이 와야 보이고, 쏘면 잠깐 들킨다 */
{
  const spot = World.leaf.findIndex((v, i) => v && i > N * 42 && [...Array(9)].every((_, k) => World.open[i + k - 4] || k < 3)), x = spot % N, y = (spot - x) / N;
  const S = quiet(); S.units = []; const q = field(S, 1, x, y, 'rifle', 1); run(S, 3); const m = Sim.menOf(S, q).find(e => World.leaf[World.cell(e.x, e.y)]);
  assert(m && Sim.veiled(S, m)); m.shown = S.tick + 20; assert(!Sim.veiled(S, m)); run(S, 2); assert(Sim.veiled(S, m));
}
/* ---------- 나라 ---------- */
/* 가 본 땅을 다 밝히고 재화를 채운 판 */
const free = (nation, foe, map = 0) => { const S = quiet(map, [], [nation, foe]); S.teams.forEach(t => { t.seen.fill(1); rich(t); }); return S; };
/* 바로 세운다. 적은 자리에 못 지으면 거기서 가장 가까운 데에 짓는다 */
const raise = (S, team, b, x, y) => {
  const t = S.teams[team], s = t.site[b], p = Sim.lots(S, team).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0];
  assert(p, `지을 자리가 있다 ${t.nation} ${b}`); assert(kinds(Sim.step(S, [Object.assign(build(b, p.x, p.y), { team })]), team).includes('building'), `${t.nation} ${b} ${p.x},${p.y}`);
  const u = S.units.find(v => v.team === team && v.job === b); Object.assign(u, Sim.porch(t, b), { st: 'raise', way: null }); s.up = .9999; Sim.step(S, []); assert.strictEqual(s.lvl, 1, `다 짓는다 ${t.nation} ${b}`);
  return s;
};
/* 나라마다 짓는 자리가 다르다. 처음부터 지을 데가 있고, 건물 넷을 다 지을 수 있고, 부대는 뽑는 건물 앞에 모인다 */
for (const map of each) for (const nation of NATIONS) {
  const S = quiet(map, [], [nation, nation]), t = S.teams[0], { span } = R.nations[nation]; S.teams.forEach(v => rich(v)); run(S, 8);
  assert(Sim.lots(S, 0).length > 3, `처음부터 지을 데가 있다 ${map} ${nation}`); S.teams.forEach(v => v.seen.fill(1));
  const all = Sim.lots(S, 0);
  if (nation === 'uk') assert(all.length === 4 && all.every(p => PLOTS[0].some(v => v.x === p.x && v.y === p.y)), '영국은 닦아 둔 터에만 짓는다');
  if (nation === 'fr') assert(all.length < 80 && all.every(p => Sim.reach(p.x - t.base.x, p.y - t.base.y) < span), '프랑스는 기지 둘레에 짓는다');
  if (nation === 'de') assert(all.length > 40 && all.every(p => World.railD[0][World.cell(p.x, p.y)] < span), '독일은 철길 곁에 짓는다');
  if (nation === 'us') assert(all.length > 400, '미국은 어디든 짓는다');
  for (const team of [0, 1]) for (const [b, x, y] of [['home', 43, 62], ['mill', 38, 57], ['hall', 33, 66], ['shop', 42, 58]]) raise(S, team, b, team ? E - x : x, team ? E - y : y);
  for (const team of [0, 1]) for (const kind of KINDS) for (const key of [kind, kind + 1]) {
    const c = S.teams[team].camp[key], s = S.teams[team].site[Sim.FROM[kind]];
    assert(World.open[World.cell(c.x, c.y)] && (nation === 'uk' ? c.x === RALLY[team][key].x : Math.hypot(c.x - s.x, c.y - s.y) < 7), `뽑는 건물 앞에 모인다 ${map} ${nation} ${key}`);
  }
}
/* 못 짓는 데를 누르면 곁으로 비켜 놓고, 너무 먼 데면 거절하고 돈을 받지 않는다. 프랑스는 다 지은 건물에서 이어 나간다 */
{
  const S = free('us'), t = S.teams[0], s = t.site.home, had = t.have.iron;
  assert(kinds(Sim.step(S, [build('home', 40, 52)]), 0).join() === 'nospot' && t.have.iron === had && s.x === null, '강에는 못 짓는다');
  Sim.step(S, [build('home', 40, 62.6)]); assert(Math.hypot(s.x - 40, s.y - 62.6) < R.site.snap && t.have.iron === had - 130, '길을 비켜 짓고, 미국은 값을 3할 더 낸다');
  const { x } = s; run(S, 60, () => s.lvl); Sim.step(S, [build('home', 10, 10)]); assert(s.up === 0 && s.x === x, '올릴 때는 제자리다');
  const Z = free('fr'), out = () => Math.max(...Sim.lots(Z, 0).map(p => Math.hypot(p.x - 40, p.y - 67))), near = out(); raise(Z, 0, 'home', 47, 61); assert(out() > near + 3, '지은 건물에서 또 이어 짓는다');
}
/* 캔 것은 기지나 제철소 가운데 가까운 쪽에 내려놓는다. 가운데 금광 곁에 제철소를 내면 금이 훨씬 빨리 모인다 */
{
  const gold = (nation, x, y) => {
    const S = free(nation), t = S.teams[0]; raise(S, 0, 'mill', x, y); S.units = [S.units.find(u => !u.team)]; const u = S.units[0]; for (const o of S.ores) for (const s of o.slots) s.by = 0;
    Object.assign(u, { ore: -1, slot: -1, job: '', load: 0, st: 'idle', way: null, x: 40, y: 60 }); Sim.step(S, [send(HILL)]); run(S, 40); const had = t.got.gold; run(S, 90); return t.got.gold - had;
  }, plot = gold('uk', 38, 57), front = gold('us', 47, 42), back = gold('us', 43, 73);
  console.log('광부 하나가 90초 동안 나른 금: 영국 터', plot, '금광 곁', front, '기지 뒤', back); assert(front > plot * 1.8 && plot > back);
}
/* 겁먹은 광부는 가까운 주택에 숨는다. 멀리 내다 지은 집은 지나던 적이 부수고, 숨었던 사람은 기지로 달아난다 */
{
  const S = free('us'), t = S.teams[0], u = S.units.find(v => !v.team); S.units = [u]; raise(S, 0, 'home', 47, 42); u.x = 44; u.y = 44; Sim.step(S, [send(HILL)]); run(S, 20, () => u.st === 'mine');
  field(S, 1, 43.2, 39); u.hp = 1e9; run(S, 8); assert(u.den === 1 && u.hid && Math.hypot(u.x - 47, u.y - 42) < 3, '집에 숨는다');
  const ev = run(S, 90, (_, all) => all.some(e => e.k === 'razed')); assert(ev.some(e => e.k === 'razed' && e.b === 'home' && !e.team && e.by === 1) && !u.hid && !t.site.home.lvl && t.site.home.x === null && !S.lots.some(l => !l.team), '멀리 나간 집은 적이 부순다');
}
/* 앞에 지은 모병소 앞에 모이고, 거기서 빈자리를 채운다 */
{
  const S = free('us'), t = S.teams[0]; raise(S, 0, 'hall', 40, 47); const c = t.camp.rifle; assert(Math.hypot(c.x - 40, c.y - 47) < 5); Sim.step(S, [draft()]); run(S, 20);
  const q = Sim.squadOf(S, 0), fell = () => { for (const m of Sim.menOf(S, q).slice(3)) m.hp = -99; run(S, 8); return men(S, 0); }; assert(Math.hypot(q.x - c.x, q.y - c.y) < 1 && q.st === 'hold');
  assert.strictEqual(fell(), 6, '모인 자리에서 빈자리를 채운다'); t.site.hall.lvl = 0; assert.strictEqual(fell(), 3, '모병소가 없으면 못 채운다');
}
/* 건물이 무너지면 거기서 하던 일은 멈추고 값을 돌려받는다. 기지 곁 건물은 콕 집어야 맞고, 조용하면 저절로 고쳐진다 */
{
  const S = free('uk', 'us'), t = S.teams[1]; raise(S, 1, 'hall', 50, 22); const had = t.have.iron; Sim.step(S, [Object.assign(draft(), { team: 1 })]); assert(t.drill.rifle >= 0 && t.have.iron < had); field(S, 0, 50, 26, 'gun'); t.site.hall.hp = 60;
  const ev = run(S, 12); assert(ev.filter(e => e.k === 'razed' && e.team === 1 && e.b === 'hall' && e.x === 50).length === 1 && t.drill.rifle < 0 && t.have.iron >= had - R.cost * 4);
  const go = tap => { const Z = free('uk', 'uk'), v = Z.teams[1], h = v.site.hall; own(v, 'hall', 'mill', 'shop'); Z.units = []; field(Z, 0, h.x, h.y + 9, 'gun'); Sim.step(Z, [tap ? march(h.x, h.y, 'gun') : march(v.base.x, v.base.y, 'gun')]); return [run(Z, 45).some(e => e.k === 'razed' && e.team), v.hp]; };
  assert(go(true)[0], '눌러 집으면 부순다'); const [razed, hp] = go(false); assert(!razed && hp < R.baseHp, '기지로 보내면 기지를 친다');
  const Y = quiet(), s = Y.teams[0].site.hall; own(Y.teams[0], 'hall'); s.hp = 500; s.hit = Y.tick; run(Y, 7); assert.strictEqual(s.hp, 500); run(Y, 30); assert(s.hp > 650 && s.hp < 800, '조용하면 고쳐진다');
}
/* 나라마다 곱하는 값. 프랑스는 참호를 빨리 파고 걸음이 느리고, 독일은 대포가 세고 채우는 값이 비싸고, 미국은 부대를 빨리 뽑는다 */
{
  const { uk, fr, de } = ARMY; assert(fr.rifle[0][0].speed < uk.rifle[0][0].speed && de.gun[0][0].dmg > uk.gun[0][0].dmg && de.rifle[0][0].dmg === uk.rifle[0][0].dmg && de.rifle[0][0].refill.iron > uk.rifle[0][0].refill.iron);
  const till = (S, ok) => { let i = 0; while (!ok() && i++ < 400) Sim.step(S, []); return i / R.tps; };
  const dig = n => { const S = quiet(0, [], [n]); S.units = []; S.teams[0].era = 1; const q = field(S, 0, 46, 49); q.dug = 0; return till(S, () => q.dug === 1); }; assert(dig('fr') < dig('uk') * .6);
  const muster = n => { const S = free(n); raise(S, 0, 'hall', 33, 66); Sim.step(S, [draft()]); return till(S, () => Sim.squadOf(S, 0)); }; assert(muster('us') < muster('uk') * .7);
}
/* 나라마다 하나뿐인 갈래. 2차 대전에 첫 줄기에서 갈라지고, 새로 뽑을 때도 고를 수 있다 */
for (const n of NATIONS) {
  const { kind } = R.nations[n].own, S = free(n), t = S.teams[0], up = () => { t.study = .9999; Sim.step(S, []); }; raise(S, 0, 'hall', 33, 66); raise(S, 0, 'shop', 42, 58);
  assert(KINDS.every(k => ARMY[n][k].length === (k === kind ? 4 : 3))); const q = field(S, 0, 46, 49, kind);
  up(); assert(!q.fork && !Sim.choices(S, 0, kind).includes(Sim.OWN), '1차 대전에는 없다'); up(); assert(t.era === 2 && q.fork === 1 && Sim.choices(S, 0, kind, q).join() === '0,3');
  assert.deepStrictEqual(kinds(Sim.step(S, [branch(kind, Sim.OWN)]), 0), ['branched']); assert(Sim.arm(S, q) === ARMY[n][kind][3][2]); up(); assert(Sim.arm(S, q) === ARMY[n][kind][3][3] && !q.fork);
  for (const m of S.men) m.hp = -99; Sim.step(S, []); assert(kinds(Sim.step(S, [draft(kind, Sim.OWN)]), 0)[0] === 'drafted'); run(S, 25); assert(Sim.squadOf(S, 0, kind).line === Sim.OWN);
}
/* 그 갈래가 하는 일. 보병 전차는 전차보다 두껍고 느리고, 레지스탕스는 기지를 전차만큼 때리지만 돌격병에게 다가가면 지고,
   대전차병은 전차를 잡고 보병에게 지고, 폭격기는 땅에서 대포에 안 맞지만 총알에는 떨어진다 */
{
  const foe = (kind, line = 0) => ({ nation: 'uk', kind, line }), us = n => ({ nation: n, kind: R.nations[n].own.kind, line: Sim.OWN });
  const fight = (era, a, b, go) => {
    const S = quiet(0, [], [a.nation, b.nation]), keep = R.ai, left = () => [0, 1].map(team => S.men.filter(m => m.team === team).length); S.units = []; R.ai = Object.assign({}, keep, { men: { rifle: 6, gun: 3, horse: 4 } });
    const tick = c => { if ((S.tick + 1) % R.tps === 0) S.tick++; Sim.step(S, c); };
    [a, b].forEach((p, team) => { S.teams[team].era = era; const q = field(S, team, team ? 50.5 : 41, team ? 47.2 : 48.6, p.kind, p.line); q.dir = { x: team ? -1 : 1, y: 0 }; q.since = 0; }); for (let i = 0; i < 2 * R.tps; i++) tick([]);
    for (let i = 0; i < 90 * R.tps && left().every(Boolean); i++) tick(i % 100 || S.squads.some(q => q.team === go && (q.to || Sim.menOf(S, q).some(m => m.at))) ? [] : [{ k: 'march', team: go, x: S.men.find(m => m.team !== go).x, y: S.men.find(m => m.team !== go).y }]);
    R.ai = keep; return left();
  };
  const siege = (n, kind, line, era) => { const S = quiet(0, [], [n]); S.units = []; S.teams[0].era = era; field(S, 0, 40, kind === 'horse' ? 14.2 : 17.4, kind, line); run(S, 20); return R.baseHp - S.teams[1].hp; };
  for (const era of [2, 3]) {
    const tank = ARMY.uk.gun[0][era], thick = ARMY.uk.gun[Sim.OWN][era]; assert(thick.hp > tank.hp && thick.speed < tank.speed); for (const go of [0, 1]) assert(fight(era, us('uk'), foe('gun'), go)[0], '보병 전차는 전차를 이긴다');
    assert(!fight(era, us('fr'), foe('rifle'), 0)[0] && siege('fr', 'rifle', 3, era) > siege('uk', 'rifle', 0, era) * 2, '레지스탕스는 싸움에는 지고 기지는 잘 부순다');
    for (const go of [0, 1]) assert(!fight(era, us('de'), foe('gun'), go)[1] && !fight(era, us('de'), foe('horse'), go)[1] , '대전차병은 전차와 장갑차를 잡는다'); assert(!fight(era, us('de'), foe('rifle'), 1)[0], '대전차병은 보병에게 진다');
    assert(!fight(era, us('us'), foe('gun'), 0)[1] && !fight(era, us('us'), foe('gun', 2), 0)[0] && !fight(era, us('us'), foe('rifle'), 1)[0] && siege('us', 'horse', 3, era) > siege('uk', 'gun', 0, era), '폭격기는 전차와 기지를 부수고 대공포와 총에 떨어진다');
  }
}
/* 건물을 아무 데나 흩어 지어도 광부와 부대가 걸리지 않는다 */
for (const seed of [2, 5, 8, 12, 16, 20]) {
  let n = seed * 7919 + 13; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647, S = free('us', 'us', seed % 9), from = new Map(), keep = R.ai.plan; R.ai.plan = [];
  for (const team of [0, 1]) for (const b of BUILDS) { const near = Sim.lots(S, team).filter(p => Math.hypot(p.x - S.teams[team].base.x, p.y - S.teams[team].base.y) < (seed % 3 ? 14 : 60)), p = near[Math.floor(rnd() * near.length)]; raise(S, team, b, p.x, p.y); }
  S.teams[0].era = seed % 4; for (const kind of KINDS) { S.teams[0].drill[kind] = .9999; Sim.step(S, []); } run(S, 14); for (const o of [HILL, COAL, VEIN]) Sim.step(S, [send(o), train, send(o), train]);
  for (let i = 0; i < 6; i++) {
    const l = S.lots[Math.floor(rnd() * S.lots.length)], p = i % 2 ? { x: rnd() * E, y: rnd() * E } : { x: l.x + (rnd() - .5) * 8, y: l.y + (rnd() - .5) * 6 }; if (Math.hypot(p.x - 40, p.y - 13) < 17) continue;
    Sim.step(S, [march(p.x, p.y)]);
    for (let k = 0; k < 130 * R.tps && S.squads.some(q => q.to); k++) { S.teams[1].hp = R.baseHp; Sim.step(S, []); watch(S, from); sound(S); for (const q of S.squads) q.prey = 0; }
    assert(S.squads.every(q => !q.to), `흩어 지은 건물 사이로도 닿는다 ${seed} ${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  }
  R.ai.plan = keep;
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
    field(S, 0, 40, 48.6, 'gun'); field(S, 1, 46.6, 48.4); let burst = 0, lost = 0;
    for (const s of S.squads) s.dir = { x: s.team ? -1 : 1, y: 0 };
    for (let i = 0; i < 14 * R.tps; i++) {
      /* 맞는 쪽은 쏘지 않는다. 걷는 쪽은 옆으로 오가며 서지 않는다 */
      const at = i + late, go = walk && at % 50 === 0 ? [{ k: 'retreat', team: 1 }] : [];
      if (go.length) { S.teams[1].camp.rifle = { x: 46.6, y: at % 100 ? 45.2 : 51.4 }; }
      /* 다 쓰러지고 나면 더 맞을 사람이 없어서 값이 작아진다. 매번 다시 일으켜 세운다. 모이는 자리에서 저절로 나은 것은 빼고 센다 */
      for (const m of S.men) if (m.team) m.hp = 1000;
      for (const e of Sim.step(S, go)) if (e.k === 'burst') burst++;
      for (const m of S.men) if (m.team) { if (m.hp !== foe) lost += 1000 - m.hp; m.t = -1e9; }
    }
    return [lost, burst];
  };
  const [still, n] = hurt(false), [walk, k] = hurt(true);
  console.log('포탄 한 발에 다친 양: 서 있으면', Math.round(still), '비키면', Math.round(walk), `(${n}발, ${k}발)`);
  assert(still > walk * 1.3);
  const down = kind => { const S = quiet(), t = S.teams[1]; S.units = []; S.teams[0].era = 1; field(S, 0, 40, 17, kind); const had = t.hp; run(S, 20); return had - t.hp; };
  const guns = down('gun'), rifles = down('rifle');
  console.log('1차 대전 부대가 20초 동안 깎은 기지: 대포', Math.round(guns), '소총', Math.round(rifles), '/', R.baseHp);
  assert(guns > rifles * 1.5 && rifles > 0);
}

/* 싸우는 중에도 명령이 먼저다. 땅을 누르면 어느 쪽이든 바로 가고, 닿는 적을 누르면 서서 쏜다. 걷는 동안에는 못 쏘지만 옮기고 나면 금세 다시 쏜다 */
{
  /* 붙어서 쏘고 있는 두 부대. 아무도 쓰러지지 않는다 */
  const fight = (kind, line, era, far) => {
    const S = quiet(); S.units = []; S.teams.forEach(t => { t.era = era; }); const me = field(S, 0, 22, 66, kind, line); field(S, 1, 22, 66 - far); me.dir = { x: 0, y: -1 };
    S.stay = () => { for (const m of S.men) m.hp = 1e8; }; for (let i = 0; i < 4 * R.tps; i++) { S.stay(); Sim.step(S, []); }
    return [S, me];
  };
  const ARMED = [['rifle', 0, 0], ['rifle', 1, 0], ['gun', 0, 0], ['gun', 1, 0], ['horse', 0, 0], ['rifle', 2, 1], ['gun', 0, 1], ['rifle', 0, 3], ['gun', 0, 3]];
  let told = 0;
  for (const [kind, line, era] of ARMED) for (const far of [2.6, 3.8]) for (let k = 0; k < 8; k++) {
    const [S, me] = fight(kind, line, era, far); if (!Sim.menOf(S, me).some(m => m.at)) continue;
    const a = k / 4 * Math.PI, u = Math.cos(a), v = Math.sin(a), from = { x: me.x, y: me.y }; Sim.step(S, [Object.assign(march(from.x + u * 4, from.y + v * 3.4), { squads: [me.id] })]);
    for (let i = 0; i < 2 * R.tps; i++) { S.stay(); Sim.step(S, []); }
    const gone = (me.x - from.x) * u + (me.y - from.y) * v; told++;
    assert(gone > Math.min(3.4, Sim.arm(S, me).speed * 2) * .4, `싸우는 중에 시킨 대로 가지 않는다 ${kind} ${line} ${era}시대 ${far}칸 ${k}쪽 ${gone.toFixed(2)}칸`);
  }
  assert(told > 100);
  /* 닿는 적을 누르면 한 발짝도 떼지 않고 다진 자리도 그대로다. 병사든 그 부대의 다른 사람이든 누른 부대를 친다 */
  {
    const [S, me] = fight('rifle', 0, 1, 3.4), foe = S.men.filter(m => m.team), from = { x: me.x, y: me.y }; me.dug = 1; let n = 0;
    for (const m of foe) { S.stay(); const ev = Sim.step(S, [Object.assign(march(m.x, m.y), { squads: [me.id], hit: m.id })]); n += kinds(ev, 0).filter(k => k === 'shot').length; }
    for (let i = 0; i < 3 * R.tps; i++) { S.stay(); n += Sim.step(S, []).filter(e => e.k === 'shot' && !e.team).length; }
    assert(me.st === 'hold' && !me.to && !me.flag && me.dug === 1 && Math.hypot(me.x - from.x, me.y - from.y) < 1e-9 && n > 6, '적을 누르면 선 채로 쏜다');
    /* 닿지 않는 적을 누르면 그쪽으로 가다가 닿으면 서서 쏜다 */
    for (const m of foe) m.y -= 5; const q = S.squads.find(o => o.team); q.y -= 5; Sim.step(S, [Object.assign(march(foe[0].x, foe[0].y), { squads: [me.id], hit: foe[0].id })]); assert(me.st === 'move');
    for (let i = 0; i < 8 * R.tps; i++) { S.stay(); Sim.step(S, []); } assert(from.y - me.y > 1.5 && me.y - q.y > 1.5 && Sim.menOf(S, me).some(m => m.at), '다가가서 쏜다');
  }
  /* 한 칸 옮기고 첫 발까지 걸리는 시간. 걷는 동안에는 쏘지 않는다 */
  const again = (kind, line, era) => { let all = 0; for (let j = 0; j < 8; j++) {
    const [S, me] = fight(kind, line, era, 3.4); for (let i = 0; i < j * 9; i++) { S.stay(); Sim.step(S, []); }
    Sim.step(S, [Object.assign(march(me.x + 1, me.y + .4), { squads: [me.id] })]); let i = 1;
    for (; i < 200; i++) { S.stay(); const walking = new Set(S.men.filter(m => m.st === 'walk').map(m => m.id)), ev = Sim.step(S, []).filter(e => e.k === 'shot' && !e.team); if (Sim.arm(S, me).roam === undefined) assert(ev.every(e => !walking.has(e.man) || S.men.find(m => m.id === e.man).st !== 'walk'), '걸으면서 쏘지 않는다'); if (ev.length) break; }
    all += i / R.tps;
  } return all / 8; };
  const back = [again('rifle', 0, 0), again('gun', 0, 0), again('rifle', 0, 3)];
  console.log('한 칸 옮기고 다시 쏘기까지: 소총', back[0].toFixed(1) + '초', '야포', back[1].toFixed(1) + '초', '현대 보병', back[2].toFixed(1) + '초');
  assert(back[0] < 1.6 && back[1] < 3.4 && back[2] < .8, '옮기고 나서 금세 다시 쏜다');
}

/* 직접 몰기. 미는 동안 민 쪽으로 가고, 적을 만나도 서지 않고, 손을 떼면 그 자리에 서서 쏜다 */
{
  const push = (S, list, x, y, sec, each) => { for (let i = 0; i < sec * R.tps; i++) { Sim.step(S, [cmd('steer', { squads: list.map(q => q.id), x, y })]); if (each) each(i); } };
  const bare = era => { const S = quiet(); S.units = []; S.teams[0].era = era || 0; return S; };
  for (const [kind, line, era] of [['rifle', 0, 0], ['gun', 0, 0], ['horse', 0, 0], ['gun', 0, 3], ['horse', 1, 3]]) for (let k = 0; k < 8; k++) {
    const S = bare(era), q = field(S, 0, 39, 61, kind, line), a = k / 4 * Math.PI, u = Math.cos(a), v = Math.sin(a), far = Sim.arm(S, q).speed * 1.5, x = q.x, y = q.y;
    push(S, [q], u * 9, v * 9, 1.5); const gone = (q.x - x) * u + (q.y - y) * v; assert(q.st === 'steer' && gone > far * .6 && gone < far * 1.05, `민 쪽으로 간다 ${kind} ${era} ${k}쪽 ${gone.toFixed(2)} / ${far.toFixed(2)}`);
    const at = { x: q.x, y: q.y }; run(S, 3); assert(q.st === 'hold' && !q.helm && Math.hypot(q.x - at.x, q.y - at.y) < 1.6 && !S.men.some(m => m.st === 'walk'), `손을 떼면 바로 선다 ${kind} ${k}쪽`);
  }
  {
    /* 적 앞을 지나가도 서지 않는다. 떼면 금세 쏜다. 적 부대는 몰 수 없다 */
    const S = bare(), q = field(S, 0, 22, 66), foe = field(S, 1, 22, 61), keep = () => { for (const m of S.men) m.hp = 1e8; }, was = { x: foe.x, y: foe.y };
    push(S, [q, foe], 0, -1, 2, keep); assert(q.st === 'steer' && q.y < 63.6 && foe.st !== 'steer' && Math.hypot(foe.x - was.x, foe.y - was.y) < .5, '적을 보고도 민 쪽으로 간다');
    let i = 0; for (; i < 100; i++) { keep(); if (Sim.step(S, []).some(e => e.k === 'shot' && !e.team)) break; } assert(i < 1.6 * R.tps, `손을 떼고 첫 발까지 ${i / R.tps}초`);
    /* 가던 길이든 물러나던 길이든 미는 쪽이 먼저고, 모는 중에도 물러나라면 물러난다 */
    Sim.step(S, [march(30, 66)]); assert(q.st === 'move' && q.flag); push(S, [q], 0, 1, .5, keep); assert(q.st === 'steer' && !q.flag && !q.to); Sim.step(S, [retreat]); assert(q.st === 'back'); push(S, [q], 1, 0, .2, keep); assert(q.st === 'steer');
  }
  /* 여섯을 한꺼번에 몰아도 흩어지지 않고, 손을 떼면 저마다 자리를 잡는다. 저장했다 이어도 똑같다 */
  for (const [map, x, y, turns] of [[0, 40, 61, [[0, -1], [-1, -.4], [1, 0]]], [2, 40, 40, [[1, .5], [0, 1], [-1, 0]]], [5, 20, 60, [[0, -1], [1, 0], [.7, .7]]]]) {
    const go = cut => {
      let S = quiet(map); S.units = []; const list = () => S.squads.filter(q => !q.team); for (const kind of KINDS) for (let i = 0; i < 2; i++) field(S, 0, x, y, kind);
      Sim.step(S, [march(x, y)]); run(S, 8); let n = 0;
      for (const [u, v] of turns) for (let i = 0; i < 4 * R.tps; i++) {
        Sim.step(S, [cmd('steer', { squads: list().map(q => q.id), x: u, y: v })]); if (++n === cut) S = JSON.parse(JSON.stringify(S));
        for (const q of S.squads) { assert(World.open[World.cell(q.x, q.y)], '몰아도 물, 나무, 바위로 들어가지 않는다'); if (n > 40) for (const m of Sim.menOf(S, q)) assert(World.open[World.cell(m.x, m.y)] || m.jam > 2 * R.tps); }
      }
      const wide = Math.max(...list().map(q => Math.hypot(q.x - list()[0].x, q.y - list()[0].y))); run(S, 12); const veh = S.men.filter(m => m.kind !== 'rifle');
      assert(wide < 15 && list().every(q => q.st === 'hold' && !q.helm), `함께 간다 ${map} ${wide.toFixed(1)}`);
      assert(veh.every((a, i) => World.offTrack(a.x, a.y) > .9 && veh.slice(0, i).every(b => Math.hypot(a.x - b.x, a.y - b.y) > .55)), `탈것이 포개지거나 선로에 서지 않는다 ${map}`);
      return JSON.stringify(S);
    };
    assert(go() === go(37) && go() === go(150), '몰던 판을 저장했다 이어도 똑같다');
  }
  /* 다리와 여울은 곁에서 강 쪽으로 밀기만 해도 건넌다. 어귀가 좁아서 몸이 넓은 대포와 전차가 끼기 쉽다 */
  const crossings = [...World.BRIDGES.flatMap(p => [-2, 0, 2].map(k => [p.x + k, p.y])), ...World.FORDS.map(p => [p.x, p.y])];
  for (const [list, era] of [[['gun'], 0], [KINDS, 2]]) for (const [x, y] of crossings) for (const up of [1, -1]) {
    const S = bare(era), river = World.RIVERS.slice().sort((a, b) => Math.abs(a(x) - y) - Math.abs(b(x) - y))[0], at = World.nearest(x, river(x) + up * 4.5, true), team = list.map(kind => field(S, 0, at.x, at.y, kind));
    push(S, team, 0, -up, 14); assert(team.every(q => (q.y - river(q.x)) * up < 0), `밀면 강을 건넌다 ${list} (${x}, ${y}) ${up}`);
  }
  /* 글쇠 여덟 방향으로만 몰아도 눌러 보낸 만큼 빨리, 흩어지지 않고 적 기지 앞까지 간다 */
  for (const [list, era] of [[['gun'], 0], [KINDS, 0], [KINDS, 2]]) {
    const foe = BASES[1], go = keys => {
      const S = bare(era), team = list.map(kind => field(S, 0, RALLY[0][kind].x, RALLY[0][kind].y, kind)), [lead] = team, { fat } = Sim.arm(S, lead); let n = 0, wide = 0, u = 0, v = 0;
      if (!keys) Sim.step(S, [march(foe.x, foe.y + 7)]);
      for (; n < 90 * R.tps && (keys ? Math.hypot(lead.x - foe.x, lead.y - foe.y - 7) > 2 : lead.st === 'move'); n++) {
        if (keys && n % 6 === 0) { const g = World.guide(lead.x, lead.y, foe.x, foe.y + 7, fat), a = Math.round(Math.atan2(g.y - lead.y, g.x - lead.x) / Math.PI * 4) / 4 * Math.PI; u = Math.cos(a); v = Math.sin(a); }
        Sim.step(S, keys ? [cmd('steer', { squads: team.map(q => q.id), x: u, y: v })] : []); wide = Math.max(wide, ...team.map(q => Math.hypot(q.x - lead.x, q.y - lead.y)));
      }
      return [n / R.tps, wide];
    }, [tap] = go(), [sec, wide] = go(true);
    console.log(`적 기지까지 ${list} ${era}: 눌러서 ${tap.toFixed(0)}초, 몰아서 ${sec.toFixed(0)}초, 벌어짐 ${wide.toFixed(1)}`);
    assert(sec < tap * 1.1 && wide < 12, '몰아서 적 기지까지 간다');
  }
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
  const S = quiet(), t = S.teams[0], u = S.units.find(v => !v.team); S.units = [u];
  Sim.step(S, [send(HILL)]); assert(u.duty === HILL && t.manned[HILL]); run(S, 40, () => u.st === 'mine'); assert.strictEqual(u.st, 'mine');
  u.hp = 1e9; field(S, 1, 44, 42.6); run(S, 8); assert(u.ore !== HILL && Sim.crew(S, 0, HILL).used === 0 && u.duty === HILL, '적을 보면 피한다'); assert.strictEqual(Sim.crew(S, 0, HILL).away, 1);
  run(S, 12); assert(u.ore >= 0 && S.ores[u.ore].k === 'iron', '피해 있는 동안에는 철을 캔다');
  S.men = []; S.squads = []; let ev = run(S, 60, () => u.ore === HILL); assert(ev.some(e => e.k === 'resumed' && e.ore === HILL && !e.team), '조용해지면 돌아간다');
  t.have.iron = 1000; Sim.step(S, [build('home')]); assert.strictEqual(u.job, 'home'); ev = run(S, 60, () => u.ore === HILL); assert(t.site.home.lvl === 1 && u.ore === HILL, '짓고 나서도 돌아간다');
  /* 피해 있을 때 빼면 돌아가지 않는다 */
  t.alarm[HILL] = S.tick + 10 * R.tps; u.ore = u.slot = -1; for (const o of S.ores) for (const s of o.slots) s.by = 0; u.st = 'idle'; run(S, 1);
  assert.deepStrictEqual(kinds(Sim.step(S, [pull(HILL)]), 0), ['pulled']); run(S, 40); assert(u.duty < 0 && S.ores[u.ore].k === 'iron');
  /* 새로 시킨 일이 먼저다 */
  Sim.step(S, [send(HILL)]); Sim.step(S, [send(COAL)]); assert(u.duty === COAL && u.ore === COAL);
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
  t.era = 1; for (const m of S.men) m.hp = -99; Sim.step(S, []); assert(!S.squads.length); Sim.step(S, [draft()]); run(S, 12); assert.strictEqual(S.men.filter(m => m.aid && !m.team).length, 1, '새로 뽑은 부대에도 있다');
}

/* 자리 잡기. 1차 대전부터 조용히 서 있으면 보병은 참호로 덜 다치고, 포병은 더 멀리 쏘고, 기병은 더 멀리 본다. 움직이면 처음부터 다시다 */
{
  const S = quiet(), t = S.teams[0]; S.units = []; S.teams[1].hp = 1e9; own(t, 'hall', 'shop'); rich(t);
  const q = field(S, 0, 46, 49), g = field(S, 0, 40, 50, 'gun'), h = field(S, 0, 33, 50, 'horse'), all = [q, g, h];
  let ev = run(S, R.dig.sec + 2); assert(all.every(s => !s.dug) && !ev.some(e => e.k === 'dug'), '가스등 시대에는 없다');
  for (const era of [1, 2, 3]) {
    t.era = era; for (const s of all) { s.dug = 0; for (const m of Sim.menOf(S, s)) m.hp = Sim.arm(S, s).hp; } const near = all.map(s => Sim.gaze(S, s));
    ev = run(S, R.dig.sec + .5); assert(all.every(s => s.dug === 1) && ev.filter(e => e.k === 'dug' && !e.team).length === 3);
    assert(Sim.gaze(S, q) === near[0] && Math.abs(Sim.gaze(S, g) - near[1] * R.dig.reach[era]) < 1e-9 && Math.abs(Sim.gaze(S, h) - near[2] * R.dig.watch[era]) < 1e-9);
  }
  Sim.step(S, [march(46, 52, 'rifle')]); assert(q.dug === 0 && g.dug === 1, '움직인 부대만 다시 판다');
  /* 기관총에 맞은 참호 속 보병은 덜 다치고, 전차는 참호를 깔아뭉갠다 */
  const hurt = (kind, dug) => { const Z = quiet(); Z.units = []; Z.teams.forEach(v => { v.era = 1; }); const a = field(Z, 0, 40, 48.6), f = field(Z, 1, 44.4, 48.6, kind); Z.squads.forEach(s => { s.dug = 0; }); a.dug = dug; const had = Sim.menOf(Z, a).reduce((n, m) => n + m.hp, 0); for (let i = 0; i < 12 * R.tps; i++) { Sim.step(Z, []); for (const m of Z.men) { if (!m.team) m.t = -1e9; if (m.aid) m.pal = -1; } if (!dug) a.dug = 0; } assert(f.kind === kind); return had - Z.men.filter(m => !m.team).reduce((n, m) => n + m.hp, 0); };
  const open = hurt('rifle', 0), trench = hurt('rifle', 1), tank = [hurt('gun', 0), hurt('gun', 1)];
  console.log('참호: 총에 맞은 양', Math.round(open), '→', Math.round(trench), '전차', Math.round(tank[0]), '→', Math.round(tank[1]));
  assert(trench < open * .85 && Math.abs(tank[0] - tank[1]) < tank[0] * .05, '참호는 총알을 막고 전차는 못 막는다');
}

/* 광물이 바닥나면 다른 곳으로 옮기고, 다 떨어지면 기지 앞에서 쉰다 */
{
  const S = quiet(), keep = R.ai.plan; R.ai.plan = [];
  for (const o of S.ores) o.amt = o.big ? 80 : 10;
  Sim.step(S, [send(HILL)]);
  run(S, 420, () => { calm(S); });
  assert(S.ores.every(o => o.amt === 0 || o.k !== 'iron' && !S.teams.some(t => t.manned[o.id])), '철과 보낸 곳은 다 캔다');
  for (const u of S.units) { const b = S.teams[u.team].base; assert(u.st === 'idle' && u.ore < 0 && u.load === 0 && Math.hypot(u.x - b.x, u.y - b.y) < 4); }
  R.ai.plan = keep;
}

/* 같은 명령이면 같은 결과. 저장했다 이어도, 사이에 다른 배치를 두어도 똑같다 */
for (const map of [0, 7]) {
  const cmds = i => i === 300 ? [send(COAL)] : i === 700 ? [build('home')] : i === 1000 ? [lamp(40, 42)] : i === 1300 ? [build('hall')] : i === 1900 ? [draft()] : i === 2300 ? [march(54.6, 65.6)] : i % 37 ? [] : [train, send(HILL), build('mill')];
  const go = cut => { let S = Sim.newGame(map); for (let i = 0; i < 3600; i++) { if (i === cut) { S = JSON.parse(JSON.stringify(S)); Sim.newGame(3); } Sim.step(S, cmds(i)); } return JSON.stringify(S); };
  const whole = go();
  assert(whole === go(777) && whole === go(2500));
}
console.log('규칙 통과');

Promise.all(parts).then(all => {
  const list = all.flat(), of = (name, map) => list.find(m => m.name === name && (map === undefined || m.map === map));
  for (const m of list) console.log(m.text);
  const good = list.filter(m => m.name === '안내대로' && !m.nations.length), mixed = list.filter(m => m.name === '안내대로' && m.nations.length);
  assert(good.every(m => m.over === 0 && m.sec > 390 && m.sec < 660), '안내대로 하면 어느 배치든 7분에서 11분 사이에 적 기지를 부순다');
  assert(good.every(m => m.eras > 1) && good.filter(m => m.eras > 2).length > 4, '그사이 2차 대전까지는 가고, 반 넘게는 현대까지 간다');
  assert(good.every(m => !m.boons.length || !m.boons[0].startsWith('적')) && good.filter(m => m.boons.length).length > 5, '장갑열차를 먼저 부술 틈이 있다');
  assert(good.every(m => m.coal < 900), '안내대로 하면 석탄이 산더미로 남지 않는다');
  assert(mixed.length > 5 && mixed.every(m => m.over === 0 && m.sec > 360 && m.sec < 660 && m.eras > 1), '어느 나라로 하든, 어느 나라와 붙든 6분에서 11분 사이에 이긴다');
  assert(list.filter(m => m.name === '천천히').every(m => m.over === 0), '느긋하게 눌러도 이긴다');
  for (const m of list.filter(m => m.name === '가만히' || m.name === '뽑기만')) assert(m.over === 1 && m.sec > 480, '나가지 않으면 지지만 배울 시간은 8분이 넘는다');
  const best = of('안내대로', 0);
  for (const name of ['대포 없이', '시대 없이', '석탄 없이']) { const m = of(name, 0); assert(m.over === 1 || m.sec > best.sec * 1.1, name + '도 할 수 있지만 더 오래 걸린다'); }
  console.log('모두 통과');
}).catch(e => { console.error(e); process.exit(1); });
