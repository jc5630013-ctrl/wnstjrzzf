/* ================= 닭 몰래 더 캐기 =================
   광물과 몬스터를 다 채운 뒤의 덤이다. 무엇을 하는 판인지와 숫자는 roost.js에 있다.
   st: nap 잔다, sign 콧방울이 터졌다, look 보고 있다, fake 눈을 감는 척한다, crow 들켰거나 날이 밝아 운다. hands 굴을 누르고 있는 손가락, lie 누운 정도, bag 자루에 든 금의 값, mult 자루의 배수 */
const cosy = () => !run.toy && !run.dive && !run.rich && !run.tale && !run.slip && !!run.hatch && run.time > ROOST.least;   // 몰래 더 캘 수 있는 판인가
const nap = n => rnd(...(n ? ROOST.nap : ROOST.first)) * Math.max(0.72, 1 - n * 0.05);
function settle() {
  const o = run.hatch, r = run.roost = { t: 0, st: 'nap', at: nap(0), n: 0, mult: 1, bag: 0, got: {}, dug: 0, loud: 0, hands: new Set(), lie: 0, open: 0, drop: 0, puff: 0, snot: 3, look: [0, 0], crow: 0, gate: 0, wait: 0.35, born: 0, pop: 9, up: 9, idle: 0, trick: false };
  const big = hatchOf(o.need); r.shade = new Set([...o.under].filter(i => Math.abs(midOf(i).x - o.x) < big.w + 3 && Math.abs(midOf(i).y - o.y) < big.h + 3).concat(cells(hidden)));
  run.clear = run.time; run.hint = run.focus = run.beam = null; run.pack = 0; run.door = -1; run.slow = 0.35;
  for (const m of run.mon) { if (m.k === JAIL) unlock(m); if (m.hp > 0) chips(m.x, m.y - 4, [INK, '#434951'], 7, 90); m.hp = 0; }
  for (const k of ['mon', 'nests', 'drops', 'burst', 'globs', 'webs', 'blazes', 'balls', 'scraps']) run[k] = [];
  for (const u of run.heroes) Object.assign(u, { down: false, hp: u.max, cool: 0, glow: 1, foe: null, joy: 0.5, think: rnd(0, 0.2) });
  const { w, h } = hatchOf(o.need);
  for (let n = 0; n < 4; n++) chips(o.x, o.y + (n - 1.5) * h * 0.5, [...dirt(), PAPER], 5, 90);
  for (let n = 0; n < 2; n++) ring(o.x, o.y - 4, w + 8 + n * 16, n ? PAPER : GOLD, 0.5, n * 0.08);
  for (const k of ['ore', 'mon']) $('g-' + k).classList.remove('full');
  $('g-mon').hidden = false; $('g-ore').style.minWidth = innerWidth < 350 ? '86px' : '98px'; $('g-ore').firstElementChild.src = srcOf(packPic('sack', 34)); $('g-mon').firstElementChild.style.display = 'none';
  thud(0.6); play('gate'); say('문이 열렸다. 닭이 자는 동안 더 캔다');
  r.talk = 1.5;
}
/* 닭의 얼굴이 가리는 칸. 거기에는 금이 솟지 않고 연장도 비켜 다닌다 */
const hidden = i => Math.abs(midOf(i).x - W * T / 2) < 25 && midOf(i).y < win.roof + 46;
/* 금 하나가 바위를 밀고 솟는다. 문 위, 연장이 선 자리, 닭의 얼굴이 가리는 자리에는 솟지 않는다 */
function surge() {
  const r = run.roost, by = i => run.sides.some(d => run.kind[i + d] === FLOOR && !r.shade.has(i + d)), free = i => !r.shade.has(i) && !run.hatch.under.has(i) && !run.heroes.some(u => cellOf(u) === i);
  const rock = cells(i => run.kind[i] === ROCK && by(i) && free(i)), list = rock.length > 2 ? rock : cells(i => run.kind[i] === FLOOR && free(i) && !run.pits.includes(i) && run.sides.some(d => run.kind[i + d] !== FLOOR));
  if (!list.length) return;
  const i = pickOne(list), id = Math.random() < ROOST.gem ? 'diamond' : 'gold', ore = ORES.find(k => k.id === id), p = midOf(i);
  run.kind[i] = ORE; run.what[i] = ore; run.hp[i] = run.max[i] = ore.hp * ROOST.hp * run.law.rockHp(run.floor); run.loose[i] = 0;
  repaint(i); chips(p.x, p.y, GEMS[id].cols.slice(0, 3), 8, 70); ring(p.x, p.y, 11, GOLD, 0.3); play('nugget', r.born++ % 6);
}
/* 캔 금은 엽전이 아니라 자루로 간다. 나가야 내 것이다 */
function pocket(x, y, id) {
  const r = run.roost; if (r.st === 'crow') return;
  r.bag += ROOST.gold[id] || 1; r.got[id] = (r.got[id] || 0) + 1; r.dug++;
  run.loot.push({ x, y, id, to: 'ore', t: 0, slot: -1 }); play('gem', ORES.findIndex(o => o.id === id));
}
/* 스킬은 시끄럽다. 곧 콧방울이 터진다 */
const fuss = () => { const r = run.roost; if (r.st !== 'nap') return; r.at = Math.min(r.at, ROOST.fuss); if ((save.loud || 0) < 2) { save.loud = (save.loud || 0) + 1; r.loud = 2.6; } };
/* 굴을 눌렀다. 닭이 잘 때 문을 누르면 나가고, 나머지는 모두 눕는다 */
const onDoor = p => { const o = run.hatch, { w, h } = hatchOf(o.need); return Math.abs(p.x - o.x) < w + 6 && Math.abs(p.y - o.y) < h + 8; };
function lurk(id, p) {
  const r = run.roost; if (r.st === 'crow' || run.end) return;
  if (p && r.st === 'nap' && r.gate >= 1 && !r.hands.size && onDoor(p)) return bolt();
  if (!r.hands.size) { run.focus = run.beam = null; play('clatter'); for (const u of run.heroes) { if (!u.trip) chips(u.x, u.y + 3, dirt(), 2, 34); if (u.x < 30) u.face = 1; else if (u.x > W * T - 30) u.face = -1; } }   /* 벽 가까이에서는 굴 안쪽으로 눕는다 */
  r.hands.add(id); if (run.hint?.hush) { run.hint = null; }
}
const lift = id => { const r = run?.roost; if (r?.hands.delete(id) && !r.hands.size) { for (const u of run.heroes) { u.think = rnd(0, 0.12); u.joy = 0; } } };
function bolt() {
  const r = run.roost; r.hands.clear(); r.sum = r.bag * r.mult; if (r.sum) save.exit = 1; run.hint = null;
  for (const id in r.got) run.ore[id] = (run.ore[id] || 0) + r.got[id];
  earn(r.sum); over(true, 'door');
}
/* 들켰거나 날이 밝았다. 자루가 쏟아진다 */
function spilled(why) {
  const r = run.roost; Object.assign(r, { st: 'crow', at: 1.25, why, sum: 0 }); r.hands.clear(); run.hint = run.focus = run.beam = null;
  play('crow'); play('tumble'); jab('ore'); say(why === 'dawn' ? '날이 밝았다. 자루를 쏟았다' : '들켰다. 자루를 쏟았다');
  for (let n = 0; n < Math.min(26, 6 + r.bag); n++) { const a = rnd(0.5, 2.6), v = rnd(30, 120); run.bits.push({ x: bag.ore.x + rnd(-8, 8), y: bag.ore.y + 10, z: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(20, 90), life: rnd(0.7, 1.3), col: pickOne(GEMS.gold.cols), s: rnd(2, 3.4), a: rnd(0, 6), va: rnd(-12, 12) }); }
  for (const u of run.heroes) { leap(u, { x: u.x, y: u.y }, null, rnd(0, 0.08), 0.26); u.trip = false; }
  run.trips = run.trips.filter(t => t.kind !== 'leap');
}
/* 닭이 자고, 깨고, 본다. 누워 있으면 연장은 멈추지만 닭과 시계는 멈추지 않는다 */
function roost(dt) {
  const r = run.roost, o = run.hatch, to = (k, v, sec) => { r[k] += clamp(v - r[k], -dt / sec, dt / sec); }, down = r.hands.size > 0;
  r.t += dt; r.pop += dt; r.up += dt; r.talk -= dt; r.loud -= dt; r.gate = Math.min(1, r.gate + dt / 0.4); o.open = ease(r.gate);
  to('lie', down ? 1 : 0, down ? 0.1 : 0.13);
  /* 열린 문 위나 닭의 얼굴 밑에 서 있던 연장은 옆으로 비켜선다 */
  for (const u of run.heroes) if (!down && able(u) && !(u.air && o.under.has(cellOf(u))) && r.shade.has(cellOf(u)) && (Math.abs(u.x - o.x) < hatchOf(o.need).w + 5)) { const i = cells(i => run.kind[i] === FLOOR && !r.shade.has(i) && !run.heroes.some(v => v !== u && cellOf(v) === i)).sort((a, b) => far(midOf(a), u) - far(midOf(b), u))[0]; if (i !== undefined) leap(u, midOf(i), null, 0, 0.24); }
  /* 화약통에 길이 막혀 캘 것이 없는 연장은 가장 가까운 금 옆으로 뛰어넘는다 */
  if (!down) for (const u of run.heroes) {
    u.lost = able(u) && u.ore < 0 && ores().length ? (u.lost || 0) + dt : 0; if (u.lost < 0.7) continue;
    const i = cells(i => run.kind[i] === FLOOR && !r.shade.has(i) && !run.heroes.some(v => v !== u && cellOf(v) === i) && run.sides.some(d => run.kind[i + d] === ORE)).sort((a, b) => far(midOf(a), u) - far(midOf(b), u))[0];
    u.lost = 0; if (i !== undefined) leap(u, midOf(i), null, 0, 0.34);
  }
  if (r.st !== 'crow' && (r.wait -= dt) <= 0) { const n = ores().length; if (n < ROOST.ores) surge(); r.wait = r.born < ROOST.ores ? 0.07 : rnd(...ROOST.back); }
  r.at -= dt; r.idle = down && r.st === 'nap' ? r.idle + dt : 0;
  if (r.st === 'nap') {
    to('open', 0, 0.16); to('drop', 0, 0.3); to('puff', 0, 0.3);
    /* 숨을 쉴 때마다 콧방울이 커졌다 작아진다. 깨기 직전에는 커다랗게 부푼다 */
    const near = clamp(1 - r.at / 0.9, 0, 1); r.snot = 3.4 + (calm ? 0 : Math.sin(r.t * 2.5) * 1.5) + near * near * 6;
    if (!calm && r.t % 2.5 < dt) play('snore');
    if (r.at <= 0) { r.st = 'sign'; r.at = Math.max(ROOST.sign[1], ROOST.sign[0] - r.n * 0.05); r.pop = 0; r.snot = 0; play('bubble'); if ((save.sly || 0) < 2 && !r.hands.size) run.hint = { hush: true, t: 0 }; }
  } else if (r.st === 'sign') {
    to('drop', 0.5, 0.2); to('puff', 0.6, 0.25); to('open', r.at < 0.3 ? 0.3 : 0, 0.1);
    if (r.at <= 0) { r.st = 'look'; r.at = rnd(...ROOST.look); r.seen = 0; r.trick = r.n + 1 >= ROOST.trick[0] && Math.random() < ROOST.trick[1]; play('glare'); if (run.hint?.hush) run.hint = null; }
  } else if (r.st === 'look') {
    r.seen += dt; to('open', 1, 0.09); to('drop', 1, 0.12); to('puff', 1, 0.1);
    const a = r.seen * 2.6 + r.n * 2; r.look = [Math.sin(a), 0.5 + Math.cos(a * 0.7) * 0.3];
    if (!down && r.seen > ROOST.grace) return spilled('seen');
    if (!calm && r.seen > 0 && r.seen % 0.5 < dt) play('thump');
    if (r.at <= 0) {
      if (r.trick) { r.trick = false; r.st = 'fake'; r.at = 0.62; }
      else { r.st = 'nap'; r.n++; r.at = nap(r.n); r.up = 0; r.mult = Math.min(ROOST.most, r.mult + 1); save.sly = Math.min(9, (save.sly || 0) + 1); play('phew', r.mult); bump('mon'); }
    }
  } else if (r.st === 'fake') {
    to('open', 0.16, 0.24); to('drop', 0.6, 0.3); to('puff', 0.3, 0.3);
    if (r.at <= 0) { r.st = 'look'; r.at = rnd(0.6, 1.1); r.seen = -0.14; play('glare'); }
  } else {
    to('open', 1, 0.07); to('drop', 1, 0.1); to('puff', 1, 0.08); to('crow', r.at > 0.3 ? 1 : 0, 0.12); r.look = [0, 0.4];
    if (r.at <= 0) over(true, 'seen');
    return;
  }
  if (!save.exit && !run.hint && r.st === 'nap' && !down && r.mult > 1 && (run.time < 9 || (r.n === 1 && r.up > 0.8 && r.at > 0.5))) run.hint = { exit: true, t: CFG.wait };
  if (run.hint?.exit && (r.st !== 'nap' || down)) run.hint = null;
  if (run.time <= 0) spilled('dawn');
}
/* 밤이면 굴이 어둑하고, 닭이 눈을 뜨면 그 눈에서 빛이 쏟아진다 */
function drawRoost(g) {
  const r = run.roost, l = -win.x - 2, e = win.w - win.x + 2, t = win.roof - 4, b = win.h - win.y, x = W * T / 2, q = run.end ? Math.max(0, 1 - run.end.past / 0.35) : Math.min(1, r.t / 0.5), now = calm ? 0 : r.t;
  g.globalAlpha = 0.36 * (1 - r.open) * q; g.fillStyle = '#0c1434'; g.fillRect(l, t, e - l, b - t);
  if (r.open > 0) {
    g.globalAlpha = 0.3 * r.open * q; cut(g, [x - 15, t, x + 15, t, e + 70, b, l - 70, b], '#fff3c4');
    const s = x + r.look[0] * (e - l) * 0.34; g.globalAlpha = 0.34 * r.open * q; cut(g, [x - 9, t + 16, x + 9, t + 16, s + 34, b, s - 34, b], '#ffffff');
  }
  g.globalAlpha = 1;
  if (r.open < 0.5 && !run.end) for (const i of ores()) { const v = calm ? 0.5 : (r.t * 0.8 + spot(i % W, i / W | 0, 310) * 3) % 3; if (v < 0.5) { const p = midOf(i), a = spot(i, 1, 311) * 8 - 4; drawGlint(g, p.x + a, p.y - 4 + spot(i, 2, 312) * 5, Math.sin(v * 2 * Math.PI) * 5.4); } }
  /* 나가는 문 */
  const o = run.hatch;
  if (!run.end && r.gate >= 1) {
    const on = r.st === 'nap', up = on && !calm ? Math.abs(Math.sin(r.t * 3.4)) * 3 : 0;
    g.save(); g.translate(o.x, o.y - 1 - up); g.globalAlpha = on ? 1 : 0.35; g.scale(0.82, 0.82); cut(g, ICONS.down[0], INK, 1.1, 1.6, 1.18); cut(g, ICONS.down[0], on ? GOLD : PAPER); g.restore(); g.globalAlpha = 1;
  }
  g.save(); g.translate(x, win.roof - 2 - (1 - q) * 46); g.scale(0.98, 0.98); drawRooster(g, { ...r, t: now }); g.restore();
  /* 곧 눈을 뜨는데 아직 서 있으면 굴 둘레가 붉다. 누우면 사라진다 */
  if (!run.end && !r.hands.size && (r.st === 'sign' || r.st === 'look' || r.st === 'fake')) {
    const w = (calm ? 4.5 : 4 + Math.abs(Math.sin(r.t * 13)) * 2.4), y = win.low + 0.4, teeth = (n, f) => { const p = []; for (let i = 0; i <= n; i++) p.push(...f(i / n, i % 2 ? w * 0.45 : w)); return p; }, a = l + 2, z = e - 2, top = win.roof;
    cut(g, [a, top, ...teeth(14, (q, d) => [a + d, top + (y - top) * q]), a, y], RED); cut(g, [z, top, ...teeth(14, (q, d) => [z - d, top + (y - top) * q]), z, y], RED); cut(g, [a, y, ...teeth(10, (q, d) => [a + (z - a) * q, y - d]), z, y], RED);
  }
  /* 콧방울이 터졌다. 짧은 금이 사방으로 뻗는다 */
  if (r.pop < 0.34) { const z = r.pop / 0.34; for (let n = 0; n < 9; n++) { const a = n / 9 * Math.PI * 2 + 0.3, d = 7 + z * 13; cut(g, nick(x + 9 + Math.cos(a) * d, win.roof + 28 + Math.sin(a) * d, x + 9 + Math.cos(a) * (d + 7 * (1 - z)), win.roof + 28 + Math.sin(a) * (d + 7 * (1 - z)), 2.6), n % 2 ? PAPER : '#a9e2f2'); } }
  if ((r.st === 'sign' || r.st === 'crow') && !run.end) for (const s of [-1, 1]) for (let n = 0; n < 3; n++) { const a = -0.5 + n * 0.5, d = 27 + (calm ? 0 : Math.sin(r.t * 24) * 1.2); cut(g, nick(x + s * Math.cos(a) * d, win.roof + 21 + Math.sin(a) * d, x + s * Math.cos(a) * (d + 9), win.roof + 21 + Math.sin(a) * (d + 9), 3.4), RED); }
  /* 그냥 지나갔다. 자루의 값이 오른다 */
  if (r.up < 1 && !run.end) { const z = r.up < 0.12 ? 0.6 + r.up * 5 : 1.2 - Math.min(0.2, (r.up - 0.12) * 1.6); g.globalAlpha = Math.min(1, (1 - r.up) * 4); g.save(); g.translate(o.x, o.y - 34 - ease(r.up) * 6); g.scale(calm ? 1 : z, calm ? 1 : z); carve(g, '×' + r.mult, 0, 0, 30, GOLD, '#7a3f00'); g.restore(); g.globalAlpha = 1; }
  if (r.talk > 0 && !run.end) sayBand(g, '닭 몰래 더 캐라', Math.min(1, r.talk * 5, (1.5 - r.talk) * 6));
  if (run.hint?.hush) sayBand(g, '누르고 있으면 들키지 않는다', 1, 10.6);
  else if (r.loud > 0 && !run.end && r.st !== 'crow') sayBand(g, '스킬 소리에 닭이 깬다', 1, 11.6);
  else if (r.idle > ((save.sly || 0) < 3 ? 0.5 : 1.6)) sayBand(g, '손을 떼면 다시 캔다', 1, 12);
  else if (run.hint?.exit) sayBand(g, '문을 누르면 들고 나간다', 1, 10.6, 21);
}
/* 짧은 한 줄을 알리는 띠. 문 아래에 놓인다 */
function sayBand(g, str, q, px = 14, low = 0) {
  const l = -win.x - 2, e = win.w - win.x + 2, o = run.hatch, y = o.y + hatchOf(o.need).h + 21 + low, h = px * 0.95 * ease(q);
  if (h < 1) return;
  cut(g, block(l, y - h, e, y + h + 2), run.th.face); cut(g, block(l, y - h, e, y + h), run.th.rock); cut(g, block(l, y - h, e, y - h + 1), run.th.edge);
  if (q > 0.6) carve(g, str, W * T / 2, y, px, PAPER, run.th.face);
}
