/* 새 연장 후보 여섯과 회의 그림. 게임은 이 파일을 읽지 않는다.
   보려면 config.js, art.js 다음에 이 파일을 읽고 SCENES[이름](g, CAVES[0])을 부른다. 한 칸은 16이고 바닥 위쪽 끝이 y 0이다.
   고른 연장은 여기서 art.js의 TOOLS로 옮긴다. 적는 법이 같다 */
'use strict';
{
  const ring = (x, y, r, w, n = 10, turn = 0.3, gap = 0) => { const p = []; for (let i = 0; i <= n; i++) { const a = turn + gap / 2 + i / n * (Math.PI * 2 - gap), q = r * WOB[(i * 5 + n) % 12]; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } return strip(p, w); };
  Object.assign(TOOLS, {
    /* 방망이: 위가 굵고 혹이 돋은 도깨비방망이 */
    club: { act: 'swing', eye: [0.2, -20, 4], top: -30,
      body: [FOOT, stick(-6, 1.8), [-2, -4.4, -2.9, -9, -4.8, -14, -6.2, -20, -6, -25.6, -3.6, -29, 0.4, -30, 4.2, -28.8, 6.6, -25, 6.8, -19.6, 5.2, -13.6, 3.2, -9, 2.2, -4.4],
        [-5.8, -27.4, -10.2, -28.6, -6.4, -23.6], [-6.2, -21.4, -10.6, -20.4, -5.6, -17], [-5, -15, -8.8, -12.6, -3.8, -11], [6.4, -26.4, 10.6, -26.4, 6.8, -22], [6.6, -19, 10.6, -17.4, 5.6, -14.6], [-2.4, -29, -0.4, -33.6, 2.4, -29.2]],
      cuts: [[-3.6, -26.6, -1.6, -28.4, -0.8, -25.6], [2.6, -27, 4.6, -27.6, 4.2, -24.8], [-1.4, -13.6, 0.4, -15, 1.4, -12.4], nick(-1.9, -4.6, 1.9, -5.2, 0.9), nick(-2.1, -7, 2.1, -7.6, 0.9)] },
    /* 갓: 높은 모자집, 넓은 테, 구슬 끈 */
    hat: { act: 'bump', eye: [0.6, -17.4, 3.9], top: -26,
      body: [FOOT, stick(-10), [-6.4, -11, -5.4, -24.4, -3.4, -26, 3.8, -26.2, 5.8, -24.4, 6.6, -11], [-17, -8.6, -12, -11, -6, -12.4, 6.4, -12.6, 12.4, -11, 17.2, -8.4, 11.6, -8.6, 0, -9.4, -11.4, -8.8]],
      cuts: [nick(-5.8, -13.2, 5.8, -13.4, 1.1)],
      live(s) { const t = s.t || 0, b = []; for (const m of [-1, 1]) for (let i = 0; i < 4; i++) b.push(blob(m * (7.6 - i * 0.75) + Math.sin(t * 5 + i * 0.6) * 0.4 * i, -7.4 + i * 2.05, 1.15, 6)); return { body: b }; } },
    /* 맷돌: 돌 두 짝에 손잡이 */
    mill: { act: 'bump', eye: [-0.8, -13.8, 3.9], top: -28,
      body: [FOOT, stick(-3), [-13.4, -3, -14, -5.8, -13.2, -8, 13.2, -8.2, 14, -5.8, 13.2, -2.8, 8, -1.8, -8, -2], [-12.6, -7.2, -18.2, -6.4, -18, -3.4, -12.8, -2.8], [-11.2, -9.2, -11.8, -13.6, -11.2, -18, -7.6, -20.6, -1, -21.8, 6.4, -21.2, 10.6, -18.8, 11.8, -13.8, 11.2, -9.4], [6.4, -19.4, 6.4, -25.4, 5, -26.4, 5.6, -29, 9.6, -29.2, 10.6, -26.6, 9.4, -25.4, 9.4, -19]],
      cuts: [[-12, -8.6, -9.6, -9.8, -7.2, -8.4, -4.8, -9.8, -2.4, -8.4, 0, -9.8, 2.4, -8.4, 4.8, -9.8, 7.2, -8.4, 9.6, -9.8, 12, -8.6, 9.6, -7.8, -9.6, -7.6], blob(-1.6, -20.4, 3, 8, 0.2, 0.36), nick(-17.6, -5.2, -13, -5.4, 0.9), nick(-7.6, -5, -1.6, -5.1, 0.9), nick(4.6, -5.2, 10.4, -5.3, 0.9)] },
    /* 징: 둥근 쇠판과 채 */
    gong: { act: 'bump', eye: [-1, -13.4, 4.3], top: -30,
      body: [FOOT, stick(-4), blob(-1, -13.4, 11, 13, 0.26), strip([-7, -21.4, -1.2, -29.4, 5.4, -21.6], 1.2), blob(-1.2, -29.4, 1.7, 7)],
      cuts: [ring(-1, -13.4, 8, 1, 13, 0.3), blob(-6.6, -21, 0.9, 6), blob(4.8, -21.2, 0.9, 6)],
      live(s) { const q = s.hit || 0, x = 16.6 - q * 2, y = -0.6, X = 14.2 - q * 6, Y = -16.4 + q * 1.6; return { body: [strip([x, y, X, Y], 1.8), blob(X - 0.3, Y - 2.4, 4.3, 9, 0.4)] }; } },
    /* 빗자루: 싸리비. 살이 발이다 */
    broom: { act: 'wave', eye: [0.2, -16, 3.8], top: -31,
      body: [[-3.8, -9.6, 4, -9.8, 8.4, -6, 14, -1, 10.6, -1.8, 9.8, 0.4, 7, -1.6, 5.4, 0.7, 2.6, -1.4, 0.4, 0.7, -2, -1.5, -4.2, 0.6, -6, -1.6, -9.4, 0, -6.8, -5], [-4.4, -8.6, -5.4, -14.4, -4.4, -20, -1.8, -22, 2.4, -22.2, 4.8, -20.2, 5.8, -14.6, 4.8, -8.8], [-1.6, -21, -3.4, -31.4, -0.2, -32, 1.9, -21.2]],
      cuts: [nick(-4.8, -10, 5, -10.4, 1.5), nick(-3.4, -21.4, 3.8, -21.6, 1.1), nick(-3, -8, -5.8, -2.4, 1), nick(0.2, -8, 0.6, -2, 1), nick(3.4, -8.2, 8.4, -2.6, 1.1), nick(-2.7, -27, 0.5, -27.6, 0.9)] },
    /* 엿가위: 날 두 개로 걷는다 */
    snips: { act: 'swing', eye: [0, -14.4, 4], top: -29,
      body: [blob(0, -14.2, 5.6, 9, 0.35), ring(-6.8, -23.4, 4.3, 2.4, 9, 0.2), ring(6.8, -23.6, 4.3, 2.4, 9, 0.5)], cuts: [],
      live(s) { const a = 0.4 + (s.open || 0), out = [], c = []; for (const m of [-1, 1]) { const X = Math.sin(a) * m, Y = Math.cos(a), at = (l, w) => [X * l + Y * w * m, -14 + Y * l - X * w * m]; out.push([...at(1, -3), ...at(4, -3.4), ...at(12.4, -2.2), ...at(15.6, 0.4), ...at(12, 2.2), ...at(2, 2.4)]); out.push(strip([m * 1.6, -16.4, m * 5, -20.4], 2.8)); c.push(nick(...at(6, -1.1), ...at(13, -0.5), 0.9)); } return { body: out, cuts: c }; } },
  });
  for (const k of ['club', 'hat', 'mill', 'gong', 'broom', 'snips']) TOOLS[k].body = TOOLS[k].body.map(wind);
}
const IDEAS = [
  { id: 'snips', name: '엿가위', role: 'fight' }, { id: 'hat', name: '갓', role: 'guard' }, { id: 'club', name: '방망이', role: 'dig' },
  { id: 'mill', name: '맷돌', role: 'guard' }, { id: 'gong', name: '징', role: 'help' }, { id: 'broom', name: '빗자루', role: 'help' },
];

/* ---------- 스킬 쓰는 장면 ---------- */
const dyed = (role, th, more = {}) => ({ ...inks(ROLES[role].color, th), look: [0.6, 0.05], t: 1, ...more });
const roleOf = id => (HEROES.find(h => h.id === id) || IDEAS.find(h => h.id === id)).role;
const put = (g, id, x, y, th, o = {}) => { const s = dyed(roleOf(id), th, o); g.save(); g.translate(x, y); if (o.k) g.scale(o.k, o.k); if (!o.air) { g.save(); if (o.flip) g.scale(1, 1); castTool(g, id, { ...s, tilt: o.tilt }, th.shade); g.restore(); } if (o.lift) g.translate(0, -o.lift); if (o.flip) g.scale(-1, 1); if (o.tilt) g.rotate(o.tilt); drawTool(g, id, s); g.restore(); };
const bug = (g, id, x, y, turn, th, k = 1, o = {}) => { g.save(); g.translate(x, y); g.scale(k, k); castBug(g, id, { turn, run: 0.2, bite: 0.8 }, th.shade, o.up || 0); g.translate(0, -(o.up || 0)); drawBug(g, id, { ...FOE, turn, run: o.run ?? 0.2, bite: 0.8, ...o.ink }); g.restore(); };
const chips = (g, list, col) => { for (const [x, y, r] of list) cut(g, blob(x, y, r, 5, x), col); };
const dug = (g, th, solid, w = 5, h = 2) => { g.save(); g.translate(-16, 0); drawCave(g, w + 2, h, (c, r) => !solid(c - 1, r), th, [-4, -14, (w + 2) * 16, 14 + h * 16 + 10]); g.restore(); };
const ask = (g, x, y, k, col) => { cut(g, strip([-2.4, -3, -1.6, -5, 1.4, -5, 2.4, -3.2, 1.6, -1.6, 0, -0.6, 0, 1.2], 1.7), col, x, y, k); cut(g, blob(0, 3.3, 1.1, 6), col, x, y, k); };
const cresc = (g, x, y, r, a0, a1, w, col, flat = 0.8) => { const p = [], q = []; for (let i = 0; i <= 12; i++) { const a = a0 + (a1 - a0) * i / 12, v = Math.sin(i / 12 * Math.PI) * w; p.push(x + Math.cos(a) * r, y + Math.sin(a) * r * flat); q.unshift(x + Math.cos(a) * (r - v), y + Math.sin(a) * (r - v) * flat); } cut(g, [...p, ...q], col); };

const SCENES = {
  snips(g, th) {
    dug(g, th, () => false);
    const X = 47, Y = 17, side = m => { g.save(); g.beginPath(); shape(g, m > 0 ? [X - 40, Y + 32, X + 40, Y - 32, X + 60, Y + 60, X - 60, Y + 60] : [X - 40, Y + 32, X + 40, Y - 32, X + 20, Y - 70, X - 60, Y - 60], 0, 0); g.clip(); bug(g, 'beetle', X, Y, 2.75, th, 1.12); g.restore(); };
    g.save(); g.translate(-1.6, -2); side(-1); g.translate(4.4, 5.4); side(1); g.restore();
    cut(g, nick(X - 22, Y + 21, X + 21, Y - 15, 3.4), PAPER); cut(g, nick(X - 15, Y + 17.4, X + 15, Y - 7.6, 1.2), '#ff8a7a');
    chips(g, [[X - 8, Y - 14, 1.5], [X + 15, Y + 14, 1.3], [X + 2, Y - 17, 1], [X - 15, Y + 1, 1.1]], INK);
    put(g, 'snips', 16.5, 27, th, { tilt: 0.16, open: 0.3, slant: 0.35, lift: 1.5 });
  },
  hat(g, th) {
    dug(g, th, () => false);
    for (const [id, x, y] of [['sword', 42, 22], ['miner', 57.5, 23.5]]) {
      g.save(); g.globalAlpha = 0.16; put(g, id, x, y, th, { air: 1, look: [-0.6, 0.3] }); g.restore();
      const c = document.createElement('canvas'), q = 9; c.width = 50 * q; c.height = 42 * q; const h = c.getContext('2d'); h.scale(q, q); h.translate(25, 36); h.lineWidth = 1.7; h.strokeStyle = PAPER; h.setLineDash([3, 1.7]);
      for (const p of bodyOf(id)[0]) { trace(h, p); h.stroke(); } h.globalCompositeOperation = 'destination-out'; shapes(h, bodyOf(id)[0]); h.fill(); g.drawImage(c, x - 25, y - 36, 50, 42);
    }
    bug(g, 'spider', 48, 29.6, 2.9, th, 0.98); ask(g, 38.4, 20.6, 1.1, INK);
    put(g, 'hat', 19.5, 28, th, { t: 0.4, slant: 0.1, look: [0.8, 0] });
  },
  club(g, th) {
    const gold = (c, r) => (c === 2 && r === 0) || (c === 3 && r <= 1) || (c === 4 && r === 0), solid = (c, r) => gold(c, r) || c >= 4;
    dug(g, th, solid); g.save(); drawVeins(g, [[2, 0], [3, 0], [3, 1], [4, 0]], (c, r) => gold(c, r) ? 'gold' : '', th, { face: (c, r) => !solid(c, r + 1) }); g.restore();
    for (const [x, y, r] of [[38, -4, 3.6], [55, 3, 4.4], [47, -1, 2.4], [60, 18, 3.2], [34, 14, 2.6]]) { drawGlint(g, x, y, r, PAPER); }
    gusts(g, [[25, 26, 33, 31, 2], [30, 21, 39, 22.4, 1.8]], PAPER);
    put(g, 'club', 15, 28, th, { tilt: 0.42, slant: 0.25, look: [0.8, 0.2] });
  },
  mill(g, th) {
    dug(g, th, () => false);
    for (const [x, y] of [[8, 27.4], [2, 17]]) { g.save(); g.translate(x, y); g.scale(1.15, 0.5); drawBug(g, 'spider', { ...FOE, turn: 0.5, run: 0.4, bite: 0 }); g.restore(); }
    gusts(g, [[15, 7, -2, 8.6, 2.2], [13, 13, 1, 14, 1.8], [18, 22, 8, 22.6, 2]], PAPER);
    bug(g, 'spider', 59, 19, 0.1, th, 0.92); bug(g, 'bat', 54, 4, 0, th, 0.8, { up: 3 });
    put(g, 'mill', 32, 27, th, { tilt: 0.3, slant: 0.3, lift: 2.4 }); chips(g, [[17, 29, 1.7], [21, 31, 1.2], [47, 29.6, 1.4]], th.shade);
  },
  gong(g, th) {
    dug(g, th, () => false);
    const arc = (r, a, w, col) => { const p = []; for (let i = 0; i <= 10; i++) { const v = -a + a * 2 * i / 10; p.push(14 + Math.cos(v) * r, 14.6 + Math.sin(v) * r); } cut(g, strip(p, w), col); };
    arc(18, 0.62, 2, GOLD); arc(23.4, 0.6, 1.7, PAPER); arc(28.6, 0.56, 1.3, mix(th.floor, PAPER, 0.62));
    for (const [id, x, y, t] of [['sword', 46, 23, 1.2], ['miner', 58, 30, 1.9]]) { put(g, id, x, y, th, { k: 0.8, fire: t, slant: 0.2 }); drawFire(g, x + (id === 'miner' ? 0 : -1), y - 23.5, 0.95, t); }
    put(g, 'gong', 14.6, 28, th, { hit: 1, slant: 0.1 });
  },
  /* 바위에 갇힌 연장을 캐내는 장면. 넓은 그림이다 */
  found(g, th) {
    const solid = (c, r) => c >= 4 && c <= 7 && r <= 1; dug(g, th, solid, 8, 3);
    const hole = [80, 27.4, 77.4, 14, 79.6, -1, 86, -8.4, 96, -9.6, 105, -7.4, 110.4, 0, 111.6, 14, 108, 27.8];
    cut(g, hole, mix(th.rock, th.edge, 0.6), 1, 1.2); cut(g, hole, th.face);
    g.save(); trace(g, hole); g.clip(); put(g, 'hat', 94, 30, th, { air: 1, look: [-0.95, 0.15], t: 0.3, lid: 0.12, wide: 1.06 }); g.restore();
    /* 앞을 막은 돌 */
    for (const [x, y, w, h, i] of [[74, 33, 17, 13, 0], [88, 34, 15, 10, 1], [101, 33, 15, 14, 2]]) { const p = [x, y, x + 1.6, y - h * 0.7, x + w * 0.36, y - h, x + w * 0.8, y - h * 0.86, x + w, y - h * 0.3, x + w * 0.94, y]; cut(g, p, th.shade, 2.6, 1.6); cut(g, p, mix(th.rock, th.face, 0.36)); cut(g, [x + 1.6, y - h * 0.7, x + w * 0.36, y - h, x + w * 0.8, y - h * 0.86, x + w * 0.56, y - h * 0.5, x + w * 0.2, y - h * 0.44], mix(th.rock, th.edge, 0.3)); }
    for (const [x0, y0, x1, y1] of [[79, 23, 84, 30], [81.6, 27, 77, 31], [93, 27, 97, 32]]) cut(g, nick(x0, y0, x1, y1, 1), INK);
    const X = 78, Y = -16.4; cut(g, block(X, Y, X + 34, Y + 5, 1), INK); cut(g, block(X + 1, Y + 1, X + 21, Y + 4, 0.6), GOLD);
    chips(g, [[72, 9, 1.9], [69, 17, 1.4], [75, 3, 1.5], [66, 5, 1.1], [74, 20, 1.2]], mix(th.rock, th.edge, 0.35)); drawGlint(g, 76.5, 13.6, 5, GOLD); drawGlint(g, 76.5, 13.6, 2.7, PAPER);
    put(g, 'miner', 59, 33, th, { tilt: 0.42, slant: 0.3, lift: 1 });
    cresc(g, 30, 30, 20, 2.2, 4.3, 5, PAPER, 0.8); bug(g, 'spider', 7, 21, 0.4, th, 0.95); bug(g, 'spider', 10, 40, -0.3, th, 0.95);
    put(g, 'sword', 33, 42, th, { flip: 1, slant: 0.3 });
  },
  /* 짝꿍 스킬. 모아 놓고 벤다 */
  pair(g, th) {
    dug(g, th, () => false, 8, 3);
    const X = 88, Y = 24;
    for (const [r, w, col] of [[36, 6.5, PAPER], [31, 8, GOLD]]) cresc(g, X, Y, r, -2.9, 0.5, w, col, 0.62);
    cresc(g, X, Y, 34, 0.7, 2.5, 5, GOLD, 0.62);
    const ring = [[-19, -7, 0.3], [-17, 9, -0.4], [18, -7, 2.8], [19, 8, 3.4], [2, 17, -1.6]]; for (const [x, y, a] of ring) bug(g, 'spider', X + x, Y + y, a, th, 0.86);
    put(g, 'shield', X, Y + 12, th, { slant: 0.2, k: 0.95 });
    put(g, 'sword', X + 1, Y - 2, th, { air: 1, tilt: 0.5, slant: 0.35, k: 0.95 });
    chips(g, [[X - 30, Y + 2, 1.6], [X + 31, Y - 4, 1.5], [X + 12, Y + 22, 1.3], [X - 10, Y + 20, 1.2]], INK);
    for (const [i, id] of ['shield', 'sword'].entries()) { const x = 5 + i * 30, y = 7, col = ROLES[roleOf(id)].color; cut(g, block(x + 0.8, y + 1.2, x + 24.8, y + 25.2, 1.6), th.shade); cut(g, block(x, y, x + 24, y + 24, 1.6), col); g.save(); trace(g, block(x + 1.6, y + 1.6, x + 22.4, y + 22.4, 1.2)); g.clip(); g.fillStyle = mix(th.floor, th.glow, 0.2); g.fillRect(x, y, 24, 24); g.translate(x + 12, y + 18.6); g.scale(0.54, 0.54); const a = ACTS[id], s2 = dyed(roleOf(id), th, { slant: 0.3 }); a.back?.(g, s2); g.save(); g.translate(a.dx, 0); g.rotate(a.tilt); drawTool(g, id, s2); g.restore(); a.front(g, s2); g.restore(); }
    cut(g, [30, 15.6, 34, 19, 30, 22.4], INK);
  },
  broom(g, th) {
    dug(g, th, () => false);
    for (const [x, y, r, a0, a1, w, col] of [[8, 19, 38, -0.52, 0.42, 5.6, PAPER], [8, 19, 31, -0.46, 0.44, 4, mix(th.floor, PAPER, 0.62)], [8, 20, 25, -0.3, 0.42, 2.6, mix(th.floor, PAPER, 0.4)]]) cresc(g, x, y, r, a0, a1, w, col, 0.8);
    bug(g, 'spider', 51, 3.4, 0.5, th, 0.82, { up: 3 }); bug(g, 'spider', 62, 12, 2.2, th, 0.74, { up: 2 }); g.save(); g.translate(56.5, 32); g.rotate(0.42); g.scale(0.8, 0.8); drawGrub(g, { rise: 1, open: 0.7, dizzy: 1, sway: 0.4 }, grubInk(th), th); g.restore();
    chips(g, [[40, 31, 1.7], [46, 14, 1.4], [36, 27, 1.2], [47, 25, 1.4]], th.shade); drawTick(g, 35, 4.6, 0.6, 0.2);
    put(g, 'broom', 15, 28, th, { tilt: 0.28, slant: 0.15 });
  },
};
