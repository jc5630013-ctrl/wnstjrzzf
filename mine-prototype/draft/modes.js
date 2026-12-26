/* 모드 창에 걸리는 움직이는 그림 넷. 저마다 { w 가로에 들어가는 길이, bake(g, w, h) 한 번만 그리는 바탕, live(g, w, h, t, dt) 매번 그리는 것 }이다.
   끝없는 굴은 game.js의 drawWell과 fallWell을 그대로 옮겨 왔다 */
const DUSKY = 'rgba(20,18,10,.27)', WELL = { x: 56, y: 54, w: 27, h: 25 };
function carve(g, str, x, y, px, col, deep) { g.font = `800 ${px}px Heavy,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = deep; for (let i = 9; i > 0; i--) g.fillText(str, x + i * px * 0.011, y + i * px * 0.018); g.fillStyle = col; g.fillText(str, x, y); }
function drawWell(g, all, n, i) {
  const [a, b, c] = [0, 1, 2].map(k => CAVES[(i + k) % CAVES.length]), { x, y, w, h } = WELL, plate = ['#98a4ad', '#59626c', '#22262c'];
  const gate = (x, y, w, h, inside) => {
    cut(g, block(x - w - 2, y - h - 2, x + w + 2, y + h + 3, 3), '#0b0d10');
    for (const s of [-1, 1]) { const l = Math.min(x + s * (w + 1), x + s * (w + 13)), r = l + 12; cut(g, block(l + 1.4, y - h + 1.6, r + 1.4, y + h + 4, 1.6), 'rgba(20,18,10,.27)'); cut(g, block(l, y - h, r, y + h + 2.6, 1.6), plate[2]); cut(g, block(l, y - h, r, y + h, 1.6), plate[1]); cut(g, block(l + 0.6, y - h, r - 0.6, y - h + 1.8, 0.8), plate[0]); for (const [p, q] of [[3, 5], [9, 5], [3, -5], [9, -5]]) cut(g, blob(l + p, q > 0 ? y - h + q : y + h + q, 1, 6), plate[2]); }
    g.save(); trace(g, block(x - w, y - h, x + w, y + h, 2)); g.clip(); inside(); cut(g, [x - w, y - h, x + w, y - h, x + w, y - h + 4, x - w, y - h + 5], 'rgba(5,8,12,.55)'); g.restore();
  };
  drawCave(g, 7, 40, (c, r) => r > 0, a, all);
  gate(x, y, w, h, () => {
    g.save(); g.translate(x, y); g.scale(0.62, 0.62); drawCave(g, 40, 40, (c, r) => r > 0, b, [-60, -60, 120, 120]); g.translate(-72, -44); drawCave(g, 9, 20, (c, r) => r > 1 && c > 0 && c < 8, b, [0, 0, 144, 110]);
    gate(72, 49, 19, 16, () => { g.save(); g.translate(72, 49); g.scale(0.6, 0.6); drawCave(g, 40, 40, () => true, c, [-60, -60, 120, 120]); cut(g, block(-20, -11, 20, 22, 3), '#0b0d10'); cut(g, block(-17, -8, 17, 19, 2), '#05070b'); g.restore(); });
    g.restore();
    gusts(g, [[x - 18, y - 22, x - 16, y - 10, 1.8], [x + 18, y - 20, x + 16, y - 8, 1.8], [x - 8, y - 24, x - 7, y - 16, 1.6]], 'rgba(255,246,224,.8)');
    carve(g, n + 1, x - 20.6, y - 9, 8.6, PAPER, INK);
  });
  carve(g, n, x - 40, y - 26, 13, PAPER, a.face); g.save(); trace(g, block(x - 11, y - 9, x + 11, y + 13, 1)); g.clip(); carve(g, n + 2, x - 6.6, y - 3.4, 5.4, PAPER, INK); g.restore();
}
function fallWell(g, t, look, all) {
  const { x, y, w, h } = WELL, s = (id, n, o) => ({ ...inks(ROLES[roleOf(id)].color, look), form: 0, t: t + n, wind: 0.4, ...o });
  g.save(); trace(g, block(x - w, y - h, x + w, y + h, 2)); g.clip();
  for (let n = 0; n < 3; n++) {
    const v = t * 0.34 + n / 3, q = v % 1, id = all[(Math.floor(v) * 3 + n) % all.length], k = 0.92 * 0.15 ** q, side = [-1, 1, 0.3][n];
    g.save(); if (q > 0.62) { trace(g, block(x - 11.6, y - 7, x + 11.6, y + 12.8, 1)); g.clip(); }
    g.globalAlpha = Math.min(1, q * 12, (1 - q) * 8); g.translate(x + side * 13 * (1 - q) ** 1.6, y - 13 * (1 - q) + 7 * q + 6 * k); g.rotate(side * (0.3 + q * 2.4)); g.scale(k, k); g.translate(0, 8); drawTool(g, id, s(id, n, { look: [0, 1], joy: q < 0.5 })); g.restore();
  }
  g.restore();
  for (const [id, a, b, face, n] of [[all[0], x - 35, y + 15, 1, 0], [all[1], x + 38, y - 14, -1, 1.4]]) {
    const o = s(id, n, { look: [0.7, 0.8], lid: Math.sin(t * 1.2 + n * 2) > 0.985 ? 1 : 0, flip: face < 0 }), q = 1 + Math.sin(t * 2.4 + n) * 0.012;
    g.save(); g.translate(a, b); g.scale(0.94, 0.94 * q); castTool(g, id, o, DUSKY); g.rotate(face * 0.16); g.scale(face, 1); drawTool(g, id, o); g.restore();
  }
}
const roll = (v, n) => ((v % n) + n) % n;
const MODES = {
  /* 끝없는 굴 */
  deep: () => { const n = 12, i = 2, crew = ['miner', 'sword', 'shield', 'healer', 'gclub', 'colt', 'bones', 'angel', 'badge', 'gfan', 'glass', 'staff'], top = h => 85 - h; return { w: 112,
    bake(g, w, h) { g.translate(0, -top(h)); drawWell(g, [0, top(h), w, h], n, i); },
    live(g, w, h, t) { g.translate(0, -top(h)); fallWell(g, t, CAVES[i], crew); } }; },
  /* 빛 피하기: 오른쪽에서 빛이 밀려오고 연장들이 굴 안쪽으로 달아나며 광물을 줍는다 */
  light: () => { const RUN = [['sword', 0.2, 0.64, 0.9], ['healer', 0.5, 0.9, 0.92], ['miner', 0.6, 0.68, 0.92]], th = CAVES[0]; return { w: 92,
    live(g, w, h, t) {
      const v = 58, off = t * v, y = h * 0.44, ex = w * (0.78 + Math.sin(t * 0.9) * 0.05 + Math.sin(t * 2.3) * 0.015);
      cut(g, [0, 0, w, 0, w, h, 0, h], '#a59c68'); cut(g, [0, h * 0.72, w, h * 0.68, w, h, 0, h], '#988e5c');
      /* 바위벽이 흘러간다 */
      const wall = [0, 0], low = [], N = 9; for (let i = -1; i <= N; i++) { const x = (i + roll(off / 14, 1)) * 14, j = Math.floor(off / 14) - i, q = spot(roll(j, 97), 3, 5); wall.push(x, y - 5 + q * 6); low.push([x, y + q * 6 - 5]); }
      cut(g, [-20, 0, ...low.flatMap(([a, b]) => [a, b + 6]), w + 20, 0], th.face); cut(g, [-20, 0, ...low.flat(), w + 20, 0], th.rock); for (let i = 0; i < low.length - 1; i++) cut(g, strip([...low[i], ...low[i + 1]], 1.6), th.edge);
      for (let i = 0; i < 5; i++) { const x = roll(i * 27 + off, w + 30) - 15; cut(g, [x - 6, y - 17 + i % 2 * 5, x + 2, y - 22 + i % 2 * 5, x + 7, y - 15 + i % 2 * 5, x, y - 11 + i % 2 * 5], mix(th.rock, th.face, 0.36)); }
      for (let i = 0; i < 8; i++) { const x = roll(i * 17.3 + off, w + 24) - 12, z = y + 7 + (h - y - 9) * spot(i, 4, 2); cut(g, nick(x - 5, z, x + 5, z + 0.3, 1.2), '#7f7750'); }
      /* 광물. 달리는 연장이 지나가면 집어 간다 */
      for (let i = 0; i < 3; i++) { const [, rx, ry] = RUN[i], L = w + 60, x = roll(off + i * 47, L) - 30, X = rx * w + 2, z = ry * h + 1; if (x < X) { cut(g, blob(x + 2, z + 1.4, 5, 8, 0.2, 0.4), 'rgba(40,36,16,.4)'); gemAt(g, ['gold', 'copper', 'diamond'][i], x, z - 3, 0.72); } else if (x < X + 26) { const q = (x - X) / 26; g.save(); g.globalAlpha = 1 - q ** 3; gemAt(g, ['gold', 'copper', 'diamond'][i], X, z - 26 - Math.sin(q * 1.6) * 12, 0.72); g.restore(); for (let b = 0; b < 5; b++) cut(g, star4(X + Math.cos(b * 1.26) * q * 14, z - 26 + Math.sin(b * 1.26) * q * 11, 1.3 * (1 - q)), GOLD); } }
      const run = i => { const [id, rx, ry, k] = RUN[i], p = Math.abs(Math.sin(t * 9 + i * 1.1)), late = i === 2, x = rx * w + Math.sin(t * 1.3 + i * 2) * 1.6, z = ry * h + 8; for (let q = 0; q < 2; q++) { const d = roll(t * 2.6 + i * 0.3 + q / 2, 1); g.globalAlpha = 1 - d; cut(g, blob(x + 8 + d * 13, z - 1 - d * 5, 1.6 + d * 2.6, 7), '#d8cf9c'); g.globalAlpha = 1; } put(g, id, x, z, { ...th, shade: '#7a7148' }, { k, form: 1, flip: true, lift: p * 4.4, tilt: 0.2 + p * 0.06, t: t * 1.6 + i, wind: 1, look: late ? [-0.9, -0.1] : [0.8, 0], wide: late ? 1.16 : 1, dim: '#7a7148' }); };
      run(0); run(2);
      /* 빛 */
      const e = [], M = 9; for (let i = 0; i <= M; i++) e.push([ex + (i % 2 ? 4.2 : -3.6) + Math.sin(t * 5 + i * 1.9) * 1.3, h * i / M]); const wave = d => [...e.flatMap(([a, b], i) => [a + d + Math.sin(t * 4 + i) * 0.5, b]), w + 6, h, w + 6, 0]; g.globalAlpha = 0.32; cut(g, wave(-7), '#ffb02e'); g.globalAlpha = 1; cut(g, wave(-2), '#ff9a2e'); cut(g, wave(1.4), GOLD); cut(g, wave(5.6), '#fff3c4');
      const r = 1 + Math.sin(t * 2.2) * 0.04; cut(g, blob(w - 3, h * 0.25, 13 * r, 14), '#fffbe6'); cut(g, blob(w - 3, h * 0.25, 9.4 * r, 14), '#ffffff');
      run(1);
      for (let i = 0; i < 4; i++) { const x = roll(i * 31 + off * 1.8, w + 40) - 20, z = 10 + i * h * 0.23; if (x < ex - 8) cut(g, nick(x, z, x + 15, z, 1.3), 'rgba(255,246,224,.5)'); }
    } }; },
  /* 광차 지키기: 광차가 굴러가는 동안 앞뒤와 위에서 몬스터가 덤빈다 */
  cart: () => { const th = CAVES[2]; return { w: 124,
    live(g, w, h, t, dt, k) {
      const off = t * 26, y = h - 7, shade = th.shade; cut(g, [0, 0, w, 0, w, h, 0, h], th.floor); cut(g, [0, y - 1, w, y - 3, w, h, 0, h], mix(th.floor, th.shade, 0.3));
      const low = []; for (let i = -1; i <= 11; i++) low.push([(i - roll(off * 0.6 / 13, 1)) * 13, 6.4 + spot(roll(Math.floor(off * 0.6 / 13) + i, 89), 6, 3) * 5]); cut(g, [-20, -4, ...low.flatMap(([a, b]) => [a, b + 4.6]), w + 20, -4], th.face); cut(g, [-20, -4, ...low.flat(), w + 20, -4], th.rock); for (let i = 0; i < low.length - 1; i++) cut(g, strip([...low[i], ...low[i + 1]], 1.4), th.edge);
      for (let i = 0; i < 7; i++) { const x = roll(i * 23 - off, w + 20) - 10, z = 17 + spot(i, 8, 1) * (h - 32); cut(g, nick(x - 5, z, x + 5, z + 0.3, 1.2), mix(th.floor, th.shade, 0.6)); }
      for (let i = 0; i < 16; i++) { const x = roll(i * 9 - off, 144) - 10; cut(g, block(x, y - 1.4, x + 4, y + 4, 0.4), '#4a2c14'); cut(g, block(x, y - 1.4, x + 4, y - 0.4, 0.2), '#8a5a30'); } cut(g, block(0, y, w, y + 1.8), '#4c565e'); cut(g, block(0, y, w, y + 0.7), '#d3dce0');
      const mid = w * 0.55, P = 3.4, a = roll(t / P, 1), b = roll(t / P + 0.5, 1), c = roll(t / P * 0.8 + 0.2, 1), HIT = 0.56;
      const foe = (id, q, d, edge, to) => { const turn = d > 0 ? Math.PI : 0; if (q < HIT) crawl(g, k, id, edge + (to - edge) * (q / HIT) ** 0.9, y - 3, d > 0 ? -1 : 1, { shade }, t * 1.5, 0.94); else if (q < HIT + 0.26) { const f = (q - HIT) / 0.26; g.save(); g.globalAlpha = 1 - f ** 3; g.translate(to + d * f * 32, y - 5 - Math.sin(f * 2.7) * 24); g.rotate(d * f * 6); g.scale(0.94, 0.94); drawBug(g, id, { ...FOE, turn, run: 0.2 }); g.restore(); g.globalAlpha = 1; if (f < 0.6) for (let i = 0; i < 6; i++) cut(g, star4(to + Math.cos(i * 1.05) * f * 24, y - 9 + Math.sin(i * 1.05) * f * 17, 2 * (1 - f / 0.6)), i % 2 ? GOLD : PAPER); } };
      const jab = q => Math.max(0, 1 - Math.abs(q - HIT) / 0.05), step = i => Math.abs(Math.sin(t * 6 + i)) * 1.5, o = (id, x, z, more) => put(g, id, x, z, { ...th, shade }, { k: 0.86, form: 1, t: t + x, wind: 0.5, ...more });
      foe('spider', b, -1, -12, mid - 47); o('sword', mid - 32 - jab(b) * 5, y + 2, { flip: true, lift: step(1), tilt: jab(b) * 0.6 - 0.05, look: [0.9, 0.1] }); if (jab(b) > 0.1) cresc(g, mid - 40, y - 9, 13, Math.PI * 0.62, Math.PI * 1.5, 4 * jab(b), PAPER, 1);
      /* 위에서 박쥐가 내려오면 새총이 맞힌다 */
      const X = mid + 32 - c * 26, Z = 10 + c * 13; if (c < 0.62) bug(g, 'bat', X, Z + 14, 0, { shade }, 0.82, { up: 14, run: t * 3 }); else if (c < 0.84) { const f = (c - 0.62) / 0.22; g.save(); g.globalAlpha = 1 - f ** 2; g.translate(mid + 16 + f * 18, 18 - f * 14); g.rotate(f * 7); g.scale(0.82, 0.82); drawBug(g, 'bat', { ...FOE, turn: 0, run: 0.3 }); g.restore(); if (f < 0.7) for (let i = 0; i < 5; i++) cut(g, star4(mid + 16 + Math.cos(i * 1.26) * f * 18, 18 + Math.sin(i * 1.26) * f * 14, 1.8 * (1 - f / 0.7)), i % 2 ? GOLD : PAPER); }
      const jolt = Math.sin(t * 17) * 0.4; put(g, 'archer', mid - 8, y - 17.4 + jolt, { ...th, shade }, { k: 0.76, form: 1, t, air: true, pull: c > 0.44 && c < 0.57 ? (c - 0.44) / 0.13 : 0, look: [0.7, -0.5] }); if (c > 0.57 && c < 0.63) { const f = (c - 0.57) / 0.06; cut(g, blob(mid - 2 + f * 18, y - 29 - f * (y - 47), 2, 7), INK); }
      rollCart(g, k, mid, y - 1 + jolt, 1, 1.16);
      foe('beetle', a, 1, w + 14, mid + 45); o('shield', mid + 30 + jab(a) * 5, y + 2, { lift: step(0), tilt: jab(a) * 0.42, look: [0.9, 0.05] });
    } }; },
  /* 굴 건너기: 길을 찾아 뛰는 본보기를 작게 보여 준다 */
  cross: () => { const c = crossing(23); for (let i = 0; i < 60 * 3; i++) c.step(1 / 60); return { w: 104, live(g, w, h, t, dt, k) { for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 60) c.step(Math.min(left, 1 / 60)); c.draw(g, w, h, k, { low: 0.72 }); } }; },
};
const HALL = [['deep', '끝없는 굴', '지하 12층'], ['light', '빛 피하기', '41초'], ['cross', '굴 건너기', '73칸'], ['cart', '광차 지키기', '8떼']];
