/* 굴 건너기의 움직이는 본보기(실시간). 누르면 한 칸 뛰고, 광차와 벌레와 물은 쉬지 않고 지나간다. 꾸물거리면 뒤에서 빛이 쫓아온다.
   넷을 데려가 하나가 뛰고, 카드를 누르면 그 연장이 뛰어들며 스킬을 쓴다. 본보기에서는 알아서 길을 찾아 뛴다.
   const c = crossing(씨앗); c.step(초); c.draw(g, 가로, 세로, 1칸에 찍을 점의 수, { hand }) */
const CELL = 17.2, WIDE = 172, COLS = 10;
const CROSS = [
  { th: CAVES[0], slab: 'log', deep: '#1c5566', top: '#2f8ba0', lit: '#8ad4d6', shore: '#123c4a' },
  { th: CAVES[2], slab: 'stone', deep: '#c93a14', top: '#f0561e', lit: '#ffd45c', shore: '#8a2410' },
  { th: CAVES[1], slab: 'ice', deep: '#2b5f8c', top: '#3f82b4', lit: '#c8ecf6', shore: '#1b4060' },
];
/* 광물을 실은 광차. d는 가는 쪽 */
const cartAt = (g, d, wild = 0) => {
  cut(g, [-14, 1, 14, 1, 23, 5, -6, 6], 'rgba(24,12,4,.34)');
  for (const [a, b, r, c] of [[-7, 15, 4.4, GOLD], [0, 17.4, 5, '#5ad0e6'], [7, 15, 4.6, '#cfd8dc'], [3, 14, 4, '#e38a4a'], [-3, 14, 4, GOLD]]) { cut(g, blob(a, -b, r, 7, a), c); cut(g, blob(a - 1, -b - 1.2, r * 0.5, 5), PAPER); }
  cut(g, [-15, -14.6, 15, -14.6, 11, 0, -11, 0], '#6d7884'); cut(g, [1, -14.6, 15, -14.6, 11, 0, 1, 0], '#4c565e'); cut(g, [-15.6, -15.4, 15.6, -15.4, 15, -12.6, -15, -12.6], '#9aa5ae'); cut(g, block(d * 11 - 2.4, -10.6, d * 11 + 2.4, -6.4, 0.6), '#ffd45c');
  for (const x of [-7, 7]) { cut(g, blob(x, 0.6, 4, 9), INK); cut(g, blob(x, 0.6, 1.8, 7), '#9aa5ae'); }
};
const slabAt = (g, kind, a) => {
  if (kind === 'log') { cut(g, block(-a, -10.4, a, -1.4, 2), '#3b2110'); cut(g, block(-a, -12.4, a, -4.4, 2), '#8a5a30'); cut(g, block(-a, -12.4, a, -10.2, 1), '#c08a4c'); for (const v of [-0.4, 0.34]) cut(g, block(a * v - 0.6, -12.2, a * v + 0.6, -4.6), '#5c3818'); cut(g, block(-a, -8.6, a, -7.8), '#6b4322'); }
  else if (kind === 'ice') { cut(g, [-a, -7, -a * 0.6, -1.4, a * 0.5, -0.8, a, -5.4, a * 0.9, -10, -a * 0.8, -10.6], '#5f9dc2'); cut(g, [-a, -8.4, -a * 0.66, -12.8, a * 0.6, -13.2, a, -9, a * 0.7, -4.2, -a * 0.6, -3.8], '#dff3f8'); cut(g, [a * 0.1, -13, a * 0.6, -13.2, a, -9, a * 0.7, -4.2, a * 0.2, -4], '#b8dfec'); cut(g, nick(-a * 0.5, -9.4, a * 0.1, -7.4, 1), '#8fc6dc'); }
  else { cut(g, [-a * 0.93, -9, -a * 0.55, -13.6, a * 0.62, -14, a, -9.6, a * 0.9, -4, a * 0.22, -0.8, -a * 0.7, -1.6, -a, -5], '#3a1a12'); cut(g, [-a * 0.93, -10, -a * 0.55, -14.6, a * 0.62, -15, a, -10.6, a * 0.78, -5.4, a * 0.1, -3.6, -a * 0.73, -4.8], '#6b4a40'); cut(g, [-a * 0.93, -10, -a * 0.55, -14.6, a * 0.62, -15, a * 0.22, -11.4, -a * 0.55, -10.4], '#8f6a5a'); }
};
const boulder = (g, th, v) => { cut(g, [-7, 1.6, 8, 1, 15, 4.4, -2, 5], mix(th.floor, th.face, 0.4)); cut(g, [-7.6, -1, -7, -9, -3, -14 - v, 3, -14.6 - v, 7.4, -9.4, 7.8, -1, 4, 1.6, -5, 1.6], th.face); cut(g, [-7.4, -4.6, -7, -9.6, -3, -14.8 - v, 3, -15.4 - v, 7.4, -10, 7, -5, 2, -3.4], th.rock); cut(g, [-7, -9.6, -3, -14.8 - v, 3, -15.4 - v, 1, -12, -4, -9.4], th.edge); };
/* 자주 나오는 그림은 한 번만 그려 두고 도장처럼 찍는다. box는 [왼쪽, 위, 가로, 세로]이고 s는 크기다 */
const STAMPS = new Map();
const stamp = (g, k, key, x, y, [l, u, w, h], draw, s = 1) => {
  const id = key + '@' + Math.round(k * s * 50); let c = STAMPS.get(id);
  if (!c) { if (STAMPS.size > 500) STAMPS.clear(); c = document.createElement('canvas'); c.width = Math.ceil(w * k * s); c.height = Math.ceil(h * k * s); const q = c.getContext('2d'); q.scale(k * s, k * s); q.translate(-l, -u); draw(q); STAMPS.set(id, c); }
  g.drawImage(c, x + l * s, y + u * s, c.width / k, c.height / k);
};
/* 기어가는 벌레. 걸음 여덟 장을 구워 둔다 */
const crawl = (g, k, id, x, y, d, th, run, s = 1) => { const n = Math.floor((((run % 1) + 1) % 1) * 8); stamp(g, k, `b${id}${d}${n}${th.shade}`, x, y, [-24, -19, 56, 38], q => bug(q, id, 0, 0, d > 0 ? 0 : Math.PI, th, 1, { run: n / 8 }), s); };
const rollCart = (g, k, x, y, d, s = 1) => stamp(g, k, 'cart' + d, x, y, [-18, -26, 44, 36], q => cartAt(q, d), s);
/* 한 줄의 바탕을 구워 둔다 */
function bedOf(L, k) {
  const c = document.createElement('canvas'), z = CROSS[L.zone], th = z.th, h = CELL + 3; c.width = Math.ceil(WIDE * k); c.height = Math.ceil(h * k); const g = c.getContext('2d'); g.scale(k, k); g.translate(0, 0); const q = n => { const v = Math.sin(n * 91.7 + L.r * 37.3) * 4375.5; return v - Math.floor(v); };
  const Y = CELL + 1.5;
  if (L.kind === 'river') {
    cut(g, [0, 0, WIDE, 0, WIDE, h, 0, h], z.top); for (let i = 0; i < 9; i++) cut(g, nick(q(i) * WIDE - 12, 4 + q(i + 20) * 13, q(i) * WIDE + 10, 4 + q(i + 20) * 13 + 0.4, 1.8), i % 2 ? z.lit : z.deep);
    if (L.first) cut(g, [0, 0, WIDE, 0, WIDE, 3.4, 140, 4.8, 96, 3, 40, 5, 0, 3.6], z.shore);
  } else {
    const base = L.r % 2 ? th.floor : mix(th.floor, th.shade, 0.16); cut(g, [0, 0, WIDE, 0, WIDE, h, 0, h], base);
    if (L.kind === 'rail') {
      cut(g, [0, 0, WIDE, 0, WIDE, h, 0, h], mix(th.floor, th.rock, 0.42)); for (let x = -2; x < WIDE; x += 10) { cut(g, [x, 3.4, x + 5, 3.4, x + 4, Y - 0.6, x - 1.4, Y - 0.6], '#4a2c14'); cut(g, [x, 3.4, x + 5, 3.4, x + 4.8, 5.4, x - 0.2, 5.4], '#8a5a30'); }
      for (const v of [6, 13.6]) { cut(g, [0, v, WIDE, v, WIDE, v + 2.2, 0, v + 2.2], '#4c565e'); cut(g, [0, v, WIDE, v, WIDE, v + 0.9, 0, v + 0.9], '#d3dce0'); }
    } else {
      for (let i = 0; i < 6; i++) { const x = q(i) * WIDE, y = 3 + q(i + 9) * 13, l = 5 + q(i + 30) * 7; cut(g, nick(x - l, y, x + l, y + 0.4, 1.3), mix(base, th.shade, 0.6)); }
      if (L.kind === 'bug') for (let i = 0; i < 12; i++) { const x = (i + q(i + 50) * 0.5) * 15; for (const m of [-1, 1]) cut(g, blob(x + m * 1.4, Y - 7 + m * 3.4, 0.7, 5), mix(base, th.face, 0.34)); }
    }
  }
  return c;
}
function crossing(seed = 7, deck = ['miner', 'sword', 'shield', 'healer']) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)], lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const lanes = [], queue = [], GROUPS = [['rail'], ['rail', 'rail'], ['bug'], ['river'], ['river', 'river'], ['bug', 'rail'], ['rail', 'river'], ['river', 'bug'], ['rail', 'rail', 'rail']];
  const lane = r => {
    while (lanes.length <= r) {
      const n = lanes.length; if (!queue.length) { queue.push(...pick(GROUPS), 'rest'); if (rnd() < 0.4) queue.push('rest'); }
      const kind = n < 4 ? 'rest' : queue.shift(), p = lanes[n - 1], d = p && p.kind === kind && p.d ? -p.d : rnd() < 0.5 ? -1 : 1, L = { r: n, kind, d, zone: Math.floor((n + 3) / 15) % 3, rocks: new Set(), ores: new Map(), gone: new Map(), solid: 0, first: kind === 'river' };
      if (p && p.kind === 'river' && kind === 'river') p.first = false;
      if (kind === 'rest') { for (let i = 0, m = n < 4 ? 2 : 1 + Math.floor(rnd() * 3); i < m; i++) { const c = Math.floor(rnd() * COLS); if (n > 3 || c < 3 || c > 6) L.rocks.add(c); } if (n > 2 && rnd() < 0.75) { const c = 2 + Math.floor(rnd() * 6); if (!L.rocks.has(c)) L.ores.set(c, pick(['copper', 'gold', 'gold', 'diamond'])); } }
      if (kind === 'rail') Object.assign(L, { v: d * (58 + rnd() * 34), gap: 140 + rnd() * 80 });
      if (kind === 'bug') Object.assign(L, { v: d * (15 + rnd() * 12), gap: 66 + rnd() * 40, id: pick(['beetle', 'spider', 'ant']) });
      if (kind === 'river') Object.assign(L, { v: d * (13 + rnd() * 9), gap: 48 + rnd() * 14, half: 14 + Math.floor(rnd() * 5) });
      if (L.gap) { L.n = Math.ceil((WIDE + 90) / L.gap); L.span = L.n * L.gap; L.off = rnd() * L.span; } lanes.push(L);
    }
    return lanes[r];
  };
  let t = 0, cam = 0, dawn = 60, wait = 0.5, stuck = 0, lastSkill = 1.5, score = 0, coins = 0, tap = null, now = 0;
  const cool = Object.fromEntries(deck.map(id => [id, 0])), full = { miner: 9, sword: 7, shield: 10, healer: 11 }, me = { id: deck[0], row: 1, x: 4.5 * CELL, from: null, q: 1, face: 1, land: 1, drop: 1 }, fx = [], out = [];
  const xs = (L, T) => Array.from({ length: L.n || 0 }, (_, i) => ({ i, x: (((L.off + i * L.gap + L.v * T) % L.span) + L.span) % L.span - 45 })), lives = (L, o, T) => !(L.gone.get(o.i) > T), firm = (L, T) => L.solid > T;
  const hit = (L, x, a, b) => { const r = L.kind === 'rail' ? 19 : L.kind === 'bug' ? 12.5 : 0; if (r) for (let q = a; ; q += 0.05) { const T = Math.min(q, b); for (const o of xs(L, T)) if (lives(L, o, T) && Math.abs(o.x - x) < r) return true; if (q >= b) return false; } return false; };
  const ride = (L, x, T) => xs(L, T).find(o => Math.abs(o.x - x) < L.half - 3.5), snap = x => (lim(Math.floor(x / CELL), 0, COLS - 1) + 0.5) * CELL;
  const ACTS = [{ dr: 1, dc: 0 }, { dr: 0, dc: 0 }, { dr: 0, dc: -1 }, { dr: 0, dc: 1 }, { dr: -1, dc: 0 }], STEP = 0.27, AIR = 0.18;
  /* 앞날을 조금 내다보고 가장 멀리 가는 길의 첫걸음을 고른다 */
  function think() {
    let layer = new Map([['me', { row: me.row, x: me.x, cost: 0, v: 0 }]]);
    for (let n = 0; n < 10; n++) {
      const T = t + n * STEP, next = new Map();
      for (const a0 of layer.values()) for (const a of ACTS) {
        const L = lane(a0.row), nr = a0.row + a.dr; if (nr < 0 || nr < me.row - 2) continue; const M = lane(nr), wet = L.kind === 'river' && !firm(L, T); let x = a0.x;
        if (!a.dr && !a.dc) { if (wet) { x += L.v * STEP; if (x < 8 || x > WIDE - 8) continue; } else if (hit(L, x, T, T + STEP)) continue; }
        else {
          x = snap(x) + a.dc * CELL; if (x < 0 || x > WIDE || M.rocks.has(Math.floor(x / CELL)) || hit(L, a0.x, T, T + 0.07)) continue;
          if (M.kind === 'river' && !firm(M, T + AIR)) { if (!ride(M, x, T + AIR)) continue; x += M.v * (STEP - AIR); if (x < 8 || x > WIDE - 8) continue; } else if (hit(M, x, T + AIR - 0.07, T + STEP + 0.05)) continue;
        }
        const cost = a0.cost + (!a.dr && !a.dc ? 0.3 : a.dr < 0 ? 5 : a.dc ? 0.7 : 0) + Math.abs(x - WIDE / 2) * 0.004 - (M.ores.has(Math.floor(x / CELL)) ? 1.2 : 0), v = nr * 6 - cost, k = nr + '|' + Math.round(x / 3), old = next.get(k);
        if (!old || old.v < v) next.set(k, { row: nr, x, cost, v, first: a0.first || a });
      }
      if (!next.size) break; layer = next;
    }
    return [...layer.values()].sort((a, b) => b.v - a.v)[0].first || ACTS[1];
  }
  const Yr = r => -r * CELL;
  const burst = (x, y, n, cols, r = 1.6, v = 34) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.28; fx.push({ k: 'bit', x, y, vx: Math.cos(a) * v * (0.4 + rnd()), vy: Math.sin(a) * v * 0.5 * (0.4 + rnd()), z: 4, vz: 30 + rnd() * 40, r: r * (0.6 + rnd() * 0.8), c: cols[i % cols.length], t: 0, long: 0.6 }); } };
  /* 카드를 눌렀다. 그 연장이 뛰어들며 스킬을 쓴다 */
  function use(id) {
    cool[id] = full[id]; lastSkill = t; tap = { t, card: deck.indexOf(id) }; if (me.id !== id) out.push({ id: me.id, x: me.x, y: Yr(me.row), t: 0, d: -me.face }); me.id = id; me.drop = 0; me.joy = 0.9; wait = 0.34; const x = me.x, y = Yr(me.row); fx.push({ k: 'ring', x, y: y - 6, t: 0, long: 0.42, r: 26 });
    if (id === 'sword') { fx.push({ k: 'slash', x, y: y - 10, t: -0.12, long: 0.4 }); for (let r = me.row - 1; r <= me.row + 3; r++) { const L = lanes[r]; if (L?.kind !== 'bug') continue; for (const o of xs(L, t)) if (lives(L, o, t) && o.x > -6 && o.x < WIDE + 6 && Math.abs(o.x - x) < 62) { L.gone.set(o.i, t + 7); burst(o.x, Yr(r) - 6, 7, [INK, '#434951', GOLD]); fx.push({ k: 'bug', id: L.id, x: o.x, y: Yr(r) - 7, d: Math.sign(o.x - x) || 1, t: 0, long: 0.6 }); } } }
    if (id === 'healer') for (let r = me.row; r <= me.row + 3; r++) { const L = lanes[r]; if (L?.kind !== 'river') continue; L.solid = t + 3.4; for (let i = 0; i < 9; i++) fx.push({ k: 'steam', x: 10 + i * 19 + rnd() * 6, y: Yr(r) - 6, t: -rnd() * 0.25, long: 0.9 }); }
    if (id === 'shield') for (let r = me.row; r <= me.row + 3; r++) { const L = lanes[r]; if (L?.kind !== 'rail') continue; for (const o of xs(L, t)) if (lives(L, o, t) && o.x > -44 && o.x < WIDE + 44) { L.gone.set(o.i, t + 4); fx.push({ k: 'cart', x: o.x, y: Yr(r) - 4, d: -L.d, t: 0, long: 0.9 }); burst(o.x, Yr(r) - 8, 9, [GOLD, '#5ad0e6', '#cfd8dc', '#e38a4a'], 2, 46); } }
    if (id === 'miner') { for (let r = me.row; r <= me.row + 6; r++) { const L = lane(r); for (const c of [...L.rocks]) if (Math.abs((c + 0.5) * CELL - x) < 27) { L.rocks.delete(c); burst((c + 0.5) * CELL, Yr(r) - 6, 9, [CROSS[L.zone].th.rock, CROSS[L.zone].th.edge, CROSS[L.zone].th.face], 2.2, 44); } for (const [c, g0] of [...L.ores]) if (Math.abs((c + 0.5) * CELL - x) < 60) { L.ores.delete(c); take(c, r, g0); } } }
  }
  const take = (c, r, id) => { coins += { copper: 6, gold: 24, diamond: 50 }[id]; fx.push({ k: 'gem', id, x: (c + 0.5) * CELL, y: Yr(r) - 6, t: 0, long: 0.7 }); burst((c + 0.5) * CELL, Yr(r) - 6, 6, [GOLD, PAPER], 1.3); };
  const want = () => {
    const here = lane(me.row); if (t - lastSkill < 2.6 || hit(here, me.x, t, t + 0.72) || (here.kind === 'river' && !firm(here, t + 0.72))) return null; const ahead = [1, 2, 3].map(n => lane(me.row + n)), ok = id => deck.includes(id) && cool[id] <= 0;
    if (ok('healer') && ahead[0].kind === 'river' && !firm(ahead[0], t)) return 'healer';
    if (ok('sword') && ahead.slice(0, 2).some(L => L.kind === 'bug' && xs(L, t).filter(o => lives(L, o, t) && Math.abs(o.x - me.x) < 50).length > 0)) return 'sword';
    if (ok('shield') && ahead[0].kind === 'rail' && xs(ahead[0], t).some(o => lives(ahead[0], o, t) && Math.sign(me.x - o.x) === ahead[0].d && Math.abs(o.x - me.x) < 92)) return 'shield';
    if (ok('miner') && ahead.some(L => [...L.rocks].some(c => Math.abs((c + 0.5) * CELL - me.x) < 20))) return 'miner';
    return null;
  };
  function step(dt) {
    t += dt; for (const id of deck) cool[id] = Math.max(0, cool[id] - dt); const L = lane(me.row); me.drop = Math.min(1, me.drop + dt * 4.4); me.joy = Math.max(0, (me.joy || 0) - dt); me.land = Math.min(1, me.land + dt * 5.5);
    if (me.q < 1) { me.q = Math.min(1, me.q + dt / AIR); if (me.q >= 1) { me.land = 0; const c = Math.floor(me.x / CELL); if (L.ores.has(c)) { const id = L.ores.get(c); L.ores.delete(c); take(c, me.row, id); } fx.push({ k: 'dust', x: me.x, y: Yr(me.row) - 2, t: 0, long: 0.3 }); } }
    else if (L.kind === 'river' && !firm(L, t)) me.x += L.v * dt;
    if (me.q >= 1 && (wait -= dt) <= 0) {
      const skill = want(); if (skill) use(skill);
      else { const a = think(); if (a.dr || a.dc) { me.from = { row: me.row, x: me.x }; me.x = snap(me.x) + a.dc * CELL; me.row += a.dr; me.q = 0; if (a.dc) me.face = a.dc; tap = { t, dx: a.dc, dy: a.dr }; wait = STEP - AIR + (rnd() < 0.16 && lane(me.row).kind === 'rest' ? 0.27 : 0); score = Math.max(score, me.row - 1); stuck = 0; } else { wait = 0.09; stuck += 0.09; } }
    }
    const goal = -(me.from && me.q < 1 ? me.from.row + (me.row - me.from.row) * me.q : me.row) * CELL; cam += (goal - cam) * Math.min(1, dt * 4.2); dawn = Math.min(dawn - 13 * dt, cam + 84);
    for (const list of [fx, out]) { for (const f of list) { f.t += dt; if (f.k === 'bit') { f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vz -= 190 * dt; if (f.z < 0) { f.z = 0; f.vx *= 0.9; f.vy *= 0.9; } } } for (let i = list.length; i--;) if (list[i].t > (list[i].long || 0.5)) list.splice(i, 1); }
    for (const L of lanes) if (L.bed && L.r < me.row - 14) L.bed = null;
  }
  const runner = (g, id, x, y, o = {}) => { const h = HEROES.find(h => h.id === id), th = o.th; put(g, id, x, y, th, { k: 0.94, form: 1, t: t + 1, wind: o.up ? 0.8 : 0.2, role: h?.role, ...o }); };
  function me0(g) {
    const m = me.q < 1 ? me.q : 1, a = me.from || me, e = m, x = me.q < 1 ? a.x + (me.x - a.x) * e : me.x, y = Yr(me.q < 1 ? a.row + (me.row - a.row) * e : me.row) - 4, up = me.q < 1 ? Math.sin(m * Math.PI) * 9.5 : 0, fall = (1 - me.drop) ** 2 * 60, th = CROSS[lane(me.row).zone].th, sq = me.q < 1 ? 1 + Math.sin(m * Math.PI) * 0.12 : 1 - Math.sin(Math.min(1, me.land) * Math.PI) * 0.16;
    g.save(); g.translate(x, y); g.scale(2 - sq, sq); runner(g, me.id, 0, 0, { th, lift: up + fall, up: me.q < 1, flip: me.face < 0, look: me.joy ? [0.4, 0] : [0.2, -0.75], joy: me.joy > 0, tilt: me.q < 1 ? me.face * 0.1 * Math.sin(m * Math.PI) : 0 }); g.restore();
  }
  function draw(g, vw, vh, k, { hand = 0, low = 0.7 } = {}) {
    const top = cam - vh * low, x0 = vw >= WIDE ? (vw - WIDE) / 2 : lim(vw / 2 - me.x, vw - WIDE, 0), a = Math.max(0, Math.floor(-(top + vh) / CELL) - 1), b = Math.ceil(-top / CELL) + 1;
    /* 화면이 굴보다 넓으면 양옆은 바위다 */
    g.save(); g.translate(x0, -top);
    for (let r = b; r >= a; r--) { const L = lane(r); if (!L.bed || L.k !== k) { L.bed = bedOf(L, k); L.k = k; } g.drawImage(L.bed, 0, Yr(r) - CELL - 1.5, WIDE, CELL + 3); if (L.kind === 'river' && L.solid > t) { const q = Math.min(1, (L.solid - t) * 2.4, (3.4 - L.solid + t) * 6); g.globalAlpha = q; cut(g, [0, Yr(r) - CELL, WIDE, Yr(r) - CELL, WIDE, Yr(r), 0, Yr(r)], L.zone === 1 ? '#57423c' : '#d5edf4'); for (let i = 0; i < 6; i++) cut(g, nick(i * 31 + 4, Yr(r) - 12 + (i % 3) * 4, i * 31 + 22, Yr(r) - 11 + (i % 3) * 4, 1.4), L.zone === 1 ? '#8f6f60' : '#9ccbdd'); g.globalAlpha = 1; } }
    for (let r = b; r >= a; r--) {
      const L = lane(r), y = Yr(r), z = CROSS[L.zone], th = z.th;
      if (L.kind === 'river' && !(L.solid > t)) { for (let i = 0; i < 4; i++) { const u = (((i * 47 + L.v * t * 1.6) % 190) + 190) % 190 - 9, v = Math.sin(t * 2 + i * 2 + r) * 0.7; cut(g, nick(u - 6, y - 4 - (i % 3) * 5 + v, u + 7, y - 4 - (i % 3) * 5 + v + 0.3, 1.5), z.lit); } for (const o of xs(L, t)) if (o.x > -24 && o.x < WIDE + 24) { stamp(g, k, z.slab + L.half, o.x, y + Math.sin(t * 2.2 + o.i) * 0.5, [-L.half - 1, -17, L.half * 2 + 2, 18], q => slabAt(q, z.slab, L.half)); } }
      if (L.kind === 'rail') { const soon = xs(L, t + 0.9).some(o => o.x > -20 && o.x < WIDE + 20 && lives(L, o, t)) && !xs(L, t).some(o => o.x > -20 && o.x < WIDE + 20 && lives(L, o, t)), on = soon && Math.sin(t * 22) > 0; for (const x of [5]) { cut(g, block(x - 1, y - 15, x + 1, y - 3), '#3a2414'); cut(g, blob(x, y - 16.4, 3.4, 9), INK); cut(g, blob(x, y - 16.4, 2.4, 9), on ? '#ff4a36' : soon ? '#8a2a1e' : '#4c565e'); if (on) { g.globalAlpha = 0.3; cut(g, blob(x, y - 16.4, 6, 10), '#ff4a36'); g.globalAlpha = 1; } } }
      for (const c of L.rocks) stamp(g, k, 'rock' + L.zone + c % 3, (c + 0.5) * CELL, y - 3, [-9, -19, 26, 26], q => boulder(q, th, c % 3));
      for (const [c, id] of L.ores) { const X = (c + 0.5) * CELL; cut(g, blob(X + 2, y - 2.6, 6.4, 9, 0.2, 0.44), mix(th.floor, th.face, 0.36)); stamp(g, k, 'gem' + id, X, y - 7 + Math.sin(t * 3 + c) * 0.5, [-12, -13, 24, 24], q => gemAt(q, id, 0, 0, 0.86)); }
      if (L.kind === 'bug') for (const o of xs(L, t)) if (lives(L, o, t) && o.x > -16 && o.x < WIDE + 16) crawl(g, k, L.id, o.x, y - 7, L.d, th, t * 1.4 + o.i * 0.3, 0.98);
      const mine = Math.min(me.row, me.q < 1 ? me.from.row : me.row) === r; if (mine) me0(g);
      if (L.kind === 'rail') for (const o of xs(L, t)) if (lives(L, o, t) && o.x > -30 && o.x < WIDE + 30) { rollCart(g, k, o.x, y - 4 + Math.sin(t * 30 + o.i) * 0.24, L.d); for (const [p, q] of [[17, 12], [20, 7], [17.4, 3]]) cut(g, nick(o.x - L.d * p, y - 4 - q, o.x - L.d * (p + 10), y - 4 - q + 0.2, 1.7), 'rgba(255,246,224,.8)'); }
    }
    for (const f of out) { const q = f.t / 0.5; g.save(); g.globalAlpha = Math.max(0, 1 - q * 1.2); runner(g, f.id, f.x + f.d * q * 26, f.y - 4, { th: CROSS[0].th, air: true, lift: Math.sin(q * 2.4) * 22, tilt: f.d * q * 1.6, joy: true, k: 0.8 }); g.restore(); }
    for (const f of fx) {
      const q = Math.max(0, f.t / f.long); if (f.t < 0) continue;
      if (f.k === 'bit') cut(g, blob(f.x, f.y - f.z, f.r * (1 - q * 0.6), 5, f.x), f.c);
      if (f.k === 'dust') for (const m of [-1, 1]) cut(g, blob(f.x + m * (4 + q * 6), f.y - q * 2, 2 * (1 - q), 6), PAPER);
      if (f.k === 'ring') { g.globalAlpha = 1 - q; cut(g, halo(f.x, f.y, f.r * (0.3 + q), f.r * (0.3 + q) * 0.6, 3.4 * (1 - q) + 0.4, 20), GOLD); g.globalAlpha = 1; }
      if (f.k === 'slash') { const v = Math.min(1, q * 1.7); cresc(g, f.x, f.y, 54, -Math.PI * 1.08, -Math.PI * 1.08 + v * Math.PI * 1.2, 13 * (1 - q * 0.8), PAPER, 0.62); cresc(g, f.x, f.y - 1, 41, -Math.PI * 1.02, -Math.PI * 1.02 + v * Math.PI * 1.08, 7 * (1 - q * 0.8), GOLD, 0.62); }
      if (f.k === 'steam') { g.globalAlpha = (1 - q) * 0.85; cut(g, blob(f.x + Math.sin(f.x + q * 4) * 3, f.y - q * 20, 3 + q * 5.6, 8, f.x), '#fbf6ea'); g.globalAlpha = 1; }
      if (f.k === 'bug') { g.save(); g.globalAlpha = 1 - q * q; g.translate(f.x + f.d * q * 34, f.y - Math.sin(q * 2.6) * 20); g.rotate(f.d * q * 5); drawBug(g, f.id, { ...FOE, turn: 0, run: 0.2 }); g.restore(); }
      if (f.k === 'cart') { g.save(); g.globalAlpha = 1 - q ** 4; g.translate(f.x + f.d * q * 60, f.y - Math.sin(q * 2.7) * 52); g.rotate(f.d * q * 5.4); cartAt(g, f.d); g.restore(); }
      if (f.k === 'gem') { g.save(); g.globalAlpha = 1 - q ** 3; gemAt(g, f.id, f.x, f.y - 30 - Math.sin(q * 1.6) * 12, 0.86 * (1 + Math.sin(q * 3) * 0.2)); g.restore(); }
    }
    /* 뒤에서 쫓아오는 빛 */
    const e = [], L0 = Math.min(dawn, top + vh - 7 - hand); for (let i = 0; i <= 14; i++) e.push(i * WIDE / 14, L0 + (i % 2 ? 4.4 : -3.4) + Math.sin(t * 3 + i * 1.7) * 1.8);
    const under = [WIDE + 40, top + vh + 20, -40, top + vh + 20], shift = (v, w) => [-40, L0 + v, ...e.map((n, i) => i % 2 ? n + v + Math.sin(t * 4 + i * 1.3 + w) * 0.8 : n), WIDE + 40, L0 + v, ...under]; g.globalAlpha = 0.35; cut(g, shift(-7, 0), '#ffb02e'); g.globalAlpha = 1; cut(g, shift(-2, 1), '#ff9a2e'); cut(g, shift(1.4, 2), GOLD); cut(g, shift(6, 3), '#fff3c4');
    g.restore();
    if (hand) cards(g, vw, vh, hand, k);
    if (tap) { const q = (t - tap.t) / 0.34; if (q < 1) { const on = tap.card !== undefined, x = on ? vw / 8 + tap.card * vw / 4 : vw * 0.5, y = on ? vh - hand / 2 : vh - hand - 20; if (hand) finger(g, x + (tap.dx || 0) * q * 20, y - (on || tap.dx ? 0 : 0), q); } }
  }
  /* 어디를 누르는지 보여 주는 동그라미 */
  const finger = (g, x, y, q) => { g.save(); g.globalAlpha = 1 - q; cut(g, halo(x, y, 6 + q * 12, 6 + q * 12, 2.4, 20), PAPER); g.globalAlpha = 0.55 * (1 - q); cut(g, blob(x, y, 7, 14), PAPER); g.restore(); };
  function cards(g, vw, vh, h, k) {
    const y = vh - h, w = vw / 4; cut(g, [0, y, vw, y, vw, vh, 0, vh], '#1a100c'); cut(g, [0, y, vw, y, vw, y + 1.4, 0, y + 1.4], '#8a5a3c');
    deck.forEach((id, i) => {
      const on = me.id === id, up = on ? 3 : 0, x = i * w + 2.2, c = ROLES[HEROES.find(h => h.id === id).role].color, q = cool[id] / full[id], b = [x, y + 5 - up, x + w - 4.4, vh - 4.4 - up], th = CAVES[0];
      cut(g, block(b[0], b[1] + 2.6, b[2], b[3] + 2.6, 2.4), mix(c, INK, 0.55)); cut(g, block(...b, 2.4), th.floor); cut(g, block(b[0] + 1.2, b[1], b[2] - 1.2, b[1] + 1.4, 0.6), '#efdfae');
      g.save(); g.beginPath(); shape(g, block(...b, 2.4), 0, 0); g.clip(); { const joy = on && me.joy > 0, lid = !joy && Math.sin(t * 1.3 + i * 2) > 0.98 ? 1 : 0; stamp(g, k, 'card' + id + joy + lid, (b[0] + b[2]) / 2, b[3] - 6.6, [-22, -36, 46, 44], q => put(q, id, 0, 0, th, { k: Math.min(0.96, h / 43), form: 1, t: 1, joy, lid, dim: th.shade })); } cut(g, [b[0], b[3] - 5.4, b[2], b[3] - 5.4, b[2], b[3], b[0], b[3]], c); cut(g, [b[0], b[3] - 5.4, b[2], b[3] - 5.4, b[2], b[3] - 4.4, b[0], b[3] - 4.4], mix(c, PAPER, 0.4));
      if (q > 0) { g.globalAlpha = 0.6; cut(g, [b[0], b[1], b[2], b[1], b[2], b[1] + (b[3] - b[1]) * q, b[0], b[1] + (b[3] - b[1]) * q], INK); g.globalAlpha = 1; } g.restore();
      if (on) { g.beginPath(); shape(g, block(b[0] - 0.2, b[1] - 0.2, b[2] + 0.2, b[3] + 0.2, 2.6), 0, 0); g.lineWidth = 1.8; g.strokeStyle = GOLD; g.stroke(); }
    });
  }
  return { step, draw, xs, get tap() { return tap; }, get score() { return score; }, get coins() { return coins; }, get t() { return t; }, me, lane };
}
