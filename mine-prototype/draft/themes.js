/* 회의 그림: 여섯 테마. 저마다 캐기, 싸우기, 막기, 돕기가 하나씩 있다. base, west, west-scene, pirate, pirate-scene, goblin 다음에 싣는다.
   land(g, w, h, y, t)는 그 테마의 풍경이다. w와 h는 크기, y는 땅이 시작되는 높이, t는 시각 */
const bands = (g, w, list) => { for (const [v, a, b, c, col, h] of list) cut(g, [0, a, w * v, b, w, c, w, h, 0, h], col); };
const pine = (g, x, y, k = 1) => {
  g.save(); g.translate(x, y); g.scale(k, k);
  cut(g, [-1.6, 0, 2, 0, 1.4, -8, 4, -16, 1.4, -24, -1, -24, 1.2, -16, -1.6, -8], '#b0482c'); cut(g, [0.4, 0, 2, 0, 1.4, -8, 4, -16, 1.4, -24, 0.4, -24, 2.6, -16, 0, -8], '#7c2f20');
  for (const [a, b, l] of [[-6, -14, 6.4], [8, -18, 6.6], [-2, -25, 8]]) { cut(g, [a - l, b + 1, a - l * 0.6, b - 3, a, b - 4.6, a + l * 0.66, b - 2.8, a + l, b + 1, a + l * 0.4, b + 2.4, a - l * 0.5, b + 2.2], '#24583c'); cut(g, [a - l, b + 1, a - l * 0.6, b - 3, a, b - 4.6, a + l * 0.5, b - 3.3, a - l * 0.1, b - 1.2, a - l * 0.4, b + 0.2], '#46905a'); }
  g.restore();
};
/* 조선: 해와 달과 다섯 봉우리 */
function village(g, w, h, y) {
  const k = Math.min(w / 104, y / 50);
  cut(g, [0, 0, w, 0, w, h, 0, h], '#edd49a'); bands(g, w, [[0.5, y * 0.4, y * 0.3, y * 0.42, '#f6e5b8', h], [0.5, y * 0.76, y * 0.7, y * 0.78, '#fdf3d6', h]]);
  cut(g, blob(w * 0.17, y * 0.4, 7.4 * k, 14), '#d9b978'); cut(g, blob(w * 0.17, y * 0.4, 6.6 * k, 14), '#fffdf4'); cut(g, blob(w * 0.83, y * 0.4, 7.6 * k, 14), '#a8301f'); cut(g, blob(w * 0.83 - 0.4 * k, y * 0.4 - 0.5 * k, 7 * k, 14), '#e8492e');
  const peak = (x, b, v, c) => { const X = w * x, B = b * k, V = y - v * y; cut(g, [X - B, y + 2, X - B * 0.6, V + (y - V) * 0.36, X - B * 0.24, V + (y - V) * 0.06, X, V, X + B * 0.26, V + (y - V) * 0.08, X + B * 0.6, V + (y - V) * 0.4, X + B, y + 2], c[0]); cut(g, [X, V, X + B * 0.26, V + (y - V) * 0.08, X + B * 0.6, V + (y - V) * 0.4, X + B, y + 2, X + B * 0.24, y + 2, X + B * 0.12, V + (y - V) * 0.5], c[1]); cut(g, [X - B * 0.6, V + (y - V) * 0.36, X - B * 0.24, V + (y - V) * 0.06, X, V, X - B * 0.1, V + (y - V) * 0.2, X - B * 0.42, V + (y - V) * 0.5], c[2]); };
  const far = ['#3f9488', '#2c7274', '#6fbca4'], near = ['#2c7a7e', '#1d5962', '#54a596'];
  peak(0.26, 17, 0.56, far); peak(0.74, 17, 0.58, far); peak(0.05, 18, 0.46, near); peak(0.95, 18, 0.48, near); peak(0.5, 21, 0.82, near);
  for (const [x, v] of [[0.375, 0.6], [0.632, 0.66]]) { cut(g, [w * x - 0.7 * k, y * v, w * x + 0.8 * k, y * v, w * x + 1.5 * k, y + 2, w * x - 1.4 * k, y + 2], '#f4fbf4'); for (const [a, r] of [[-2.2, 1.5], [0, 2], [2.4, 1.6]]) cut(g, blob(w * x + a * k, y - 0.2, r * k, 8), '#ffffff'); }
  cut(g, [0, y, w * 0.3, y - 1.4, w * 0.7, y + 0.6, w, y - 1, w, h, 0, h], '#d9b776'); cut(g, [0, y + (h - y) * 0.5, w * 0.45, y + (h - y) * 0.42, w, y + (h - y) * 0.56, w, h, 0, h], '#cba562');
  pine(g, w * 0.02 + 3 * k, y + 5, k * 0.94); pine(g, w * 0.98 - 5 * k, y + 5, k);
  for (const [a, b, l] of [[0.3, 0.2, 14], [0.7, 0.3, 16], [0.5, 0.74, 18], [0.12, 0.82, 12]]) cut(g, nick(w * a - l / 2, y + (h - y) * b, w * a + l / 2, y + (h - y) * b + 0.3, 1.2), '#b48c4c');
}
/* 도깨비불 */
const wisp = (g, x, y, k, t) => { const v = Math.sin(t * 6 + x) * 0.8; g.save(); g.translate(x, y + Math.sin(t * 1.7 + x) * 2.2); g.scale(k, k); g.globalAlpha *= 0.26; cut(g, blob(0, 0, 9, 11), '#5fd4f4'); g.globalAlpha /= 0.26;
  cut(g, [0.6 + v, -9, 2.6, -4.4, 4.6, -1.6, 4.2, 2.6, 1.6, 5, -2, 5, -4.4, 2.4, -4.2, -1.6, -1.8, -3.4, -1.6, -6.4], '#1f9cc9'); cut(g, [0.4 + v * 0.7, -5.4, 1.8, -2, 2.8, 0.6, 1.8, 3.4, -1.4, 3.6, -2.8, 1, -1.6, -1], '#8fe6fb'); cut(g, blob(-0.1, 1.5, 1.4, 7), '#f4feff'); g.restore(); };
/* 도깨비: 달밤의 묵은 나무와 도깨비불 */
function spook(g, w, h, y, t = 0) {
  const k = Math.min(w / 104, y / 50);
  cut(g, [0, 0, w, 0, w, h, 0, h], '#1a2350'); bands(g, w, [[0.5, y * 0.34, y * 0.28, y * 0.36, '#26346a', h], [0.4, y * 0.62, y * 0.56, y * 0.64, '#364a84', h]]);
  const mx = w * 0.64, my = y * 0.46, r = 14 * k; cut(g, blob(mx, my, r * 1.34, 16), '#4a5c92'); cut(g, blob(mx, my, r, 16), '#ffedb0'); cut(g, blob(mx + r * 0.36, my - r * 0.26, r * 0.2, 7), '#ecd286'); cut(g, blob(mx - r * 0.34, my + r * 0.3, r * 0.28, 7), '#ecd286'); cut(g, blob(mx + r * 0.2, my + r * 0.5, r * 0.13, 7), '#ecd286');
  for (const [a, b, s] of [[0.08, 0.2, 1.1], [0.36, 0.14, 0.9], [0.92, 0.26, 1], [0.3, 0.42, 0.7]]) cut(g, star4(w * a, y * b, s * k), '#cfdcf4');
  cut(g, [0, y * 0.86, w * 0.2, y * 0.74, w * 0.42, y * 0.88, w * 0.7, y * 0.76, w, y * 0.86, w, h, 0, h], '#22305f');
  /* 묵은 나무 */
  g.save(); g.translate(w * 0.17, y + 3); g.scale(k * 1.06, k * 1.06); const bark = '#10162f';
  cut(g, [-6, 0, -3, -4, -3.4, -14, -6, -20, -13, -24, -5.4, -23, -2.6, -20, -3, -30, -8, -38, -1, -32.6, 0.6, -24, 4, -29, 12, -32, 5.4, -25.4, 2.4, -18, 3, -5, 7, 0], bark); for (const p of [[-13, -24, -18, -23.4], [-13, -24, -16, -28], [-8, -38, -8.4, -43], [12, -32, 17, -30.6], [12, -32, 14, -37]]) cut(g, nick(...p, 1.8), bark); cut(g, [-3, -4, -3.4, -14, -2, -13, -1.4, -4, -4, 0, -6, 0], '#2b376c'); cut(g, blob(0, -11, 1.7, 7), '#5fd4f4'); g.restore();
  /* 기운 초가 */
  g.save(); g.translate(w * 0.9, y + 2); g.scale(k * 0.92, k * 0.92); g.rotate(-0.07); cut(g, [-11, 0, -10, -10, 11, -10, 11, 0], '#141b3a'); cut(g, block(-5, -7.6, 0, -2.6, 0.4), '#5fd4f4'); cut(g, block(-2.9, -7.6, -2.1, -2.6), '#141b3a'); cut(g, HOUSE.roof, '#1c2550'); cut(g, HOUSE.roof.map((v, i) => i % 2 ? v - 1.6 : v * 0.97), '#33427c'); g.restore();
  cut(g, [0, y, w * 0.3, y - 1.4, w * 0.7, y + 0.8, w, y - 1, w, h, 0, h], '#a3ab98'); cut(g, [0, y + (h - y) * 0.5, w * 0.45, y + (h - y) * 0.42, w, y + (h - y) * 0.56, w, h, 0, h], '#8f9a88');
  for (const [a, b] of [[0.04, 0.3], [0.52, 0.04], [0.96, 0.5], [0.46, 0.94]]) for (const q of [-1.6, 0, 1.6]) cut(g, nick(w * a + q * k, y + (h - y) * b + 1, w * a + q * 1.9 * k, y + (h - y) * b - (5 - Math.abs(q)) * k, 1.1), '#4d5a58');
  wisp(g, w * 0.37, y * 0.72, k * 0.74, t); wisp(g, w * 0.8, y * 0.9, k * 0.6, t + 2); wisp(g, w * 0.5, y * 0.32, k * 0.46, t + 4);
}
/* 해적: 해적선이 뜬 밤바다 */
function cove(g, w, h, y) { const far = w > h * 1.3, k = Math.max(w / (far ? 172 : 186), y / 100); g.save(); g.translate(w * 0.5 - (far ? 86 : 88) * k, y - 96 * k); g.scale(k, k); bay(g, far ? [74, 71, 0.6] : undefined); cut(g, [-60, 126, 50, 121, 120, 129, 240, 119, 240, 330, -60, 330], '#d5b574'); cut(g, [-90, -60, 260, -60, 260, 1, -90, 1], '#0f2f45'); g.restore(); }
/* 신성: 구름 위 신전 */
const cloud = (g, x, y, k, a = '#ffffff', b = '#cfdfee') => { cut(g, [x - 14 * k, y, x - 13 * k, y - 4 * k, x - 8 * k, y - 6 * k, x - 5 * k, y - 10 * k, x + 1 * k, y - 11 * k, x + 5 * k, y - 7.6 * k, x + 10 * k, y - 7 * k, x + 14 * k, y - 3 * k, x + 14 * k, y], b); cut(g, [x - 14 * k, y, x - 13 * k, y - 4 * k, x - 8 * k, y - 6 * k, x - 5 * k, y - 10 * k, x + 1 * k, y - 11 * k, x + 2 * k, y - 7 * k, x - 2 * k, y - 4 * k, x - 4 * k, y], a); };
function heaven(g, w, h, y, t = 0) {
  const k = Math.min(w / 104, y / 50);
  cut(g, [0, 0, w, 0, w, h, 0, h], '#5aa6dc'); bands(g, w, [[0.5, y * 0.3, y * 0.24, y * 0.32, '#83c1ea', h], [0.5, y * 0.58, y * 0.5, y * 0.6, '#b3dcf2', h], [0.5, y * 0.82, y * 0.76, y * 0.84, '#e2f1f4', h]]);
  g.globalAlpha = 0.5 + Math.sin(t * 1.3) * 0.08; for (const [a, b, c] of [[-0.02, 0.1, 0.05], [0.24, 0.42, 0.14], [0.6, 0.72, 0.1], [0.92, 1.12, 0.08]]) cut(g, [w * 0.5 - 3 * k, -4, w * 0.5 + 3 * k, -4, w * b, y + 4, w * a - w * c * 0.2, y + 4], '#fff3b8'); g.globalAlpha = 1;
  cloud(g, w * 0.17, y * 0.44, 0.72 * k); cloud(g, w * 0.86, y * 0.36, 0.62 * k);
  /* 신전 */
  const X = w * 0.5, Y = y + 1; g.save(); g.translate(X, Y); g.scale(k * 0.96, k * 0.96); cut(g, [-24, -26, 0, -37, 24, -26, 24, -22.6, -24, -22.6], '#fffaf0'); cut(g, [0, -37, 24, -26, 24, -22.6, 0, -22.6], '#e2d8c4'); cut(g, [-15, -26.6, 0, -33.2, 15, -26.6], '#f0c64a'); cut(g, [0, -33.2, 15, -26.6, 0, -26.6], '#c9941c'); cut(g, block(-21, -22.6, 21, -20, 0.3), '#cfc4ae');
  for (const x of [-18, -6.6, 4.8, 16.2]) { cut(g, block(x - 2.6, -20, x + 2.6, -18), '#f0c64a'); cut(g, block(x - 1.9, -18, x + 1.9, 0), '#fffaf0'); cut(g, block(x + 0.5, -18, x + 1.9, 0), '#d8cdb8'); } cut(g, block(-24, -2.6, 24, 1), '#fffaf0'); cut(g, block(4, -2.6, 24, 1), '#e2d8c4'); g.restore();
  for (const [x, v, s] of [[0.06, 2, 1.16], [0.95, 3, 1.24], [0.3, 4, 0.8], [0.72, 4, 0.86]]) cloud(g, w * x, y + v * k, s * k, '#ffffff', '#d3e2ee');
  cut(g, [0, y + 1, w * 0.3, y - 0.4, w * 0.7, y + 1.8, w, y, w, h, 0, h], '#f7efdc'); cut(g, [0, y + (h - y) * 0.5, w * 0.45, y + (h - y) * 0.42, w, y + (h - y) * 0.56, w, h, 0, h], '#e9dec4');
  for (const [a, b, l] of [[0.2, 0.24, 16], [0.74, 0.3, 18], [0.5, 0.78, 20]]) cut(g, nick(w * a - l / 2, y + (h - y) * b, w * a + l / 2, y + (h - y) * b + 0.3, 1.4), '#d3c6a8');
}
/* 판타지: 해 질 녘의 성과 용 */
function castle(g, w, h, y, t = 0) {
  const k = Math.min(w / 104, y / 50);
  cut(g, [0, 0, w, 0, w, h, 0, h], '#33276a'); bands(g, w, [[0.5, y * 0.28, y * 0.22, y * 0.3, '#4c3a8c', h], [0.5, y * 0.52, y * 0.46, y * 0.54, '#7a55ae', h], [0.5, y * 0.76, y * 0.7, y * 0.78, '#bd7cc0', h]]);
  for (const [a, b, s] of [[0.1, 0.16, 1.2], [0.3, 0.3, 0.8], [0.66, 0.12, 0.9], [0.93, 0.44, 1], [0.05, 0.5, 0.7]]) cut(g, star4(w * a, y * b, s * k), '#fff3cf');
  const mx = w * 0.84, my = y * 0.27, r = 6.6 * k; g.save(); g.beginPath(); g.arc(mx, my, r, 0, 7); g.clip(); cut(g, blob(mx, my, r * 1.05, 16), '#fff0b8'); cut(g, blob(mx - r * 0.5, my - r * 0.24, r * 0.92, 14), '#4c3a8c'); g.restore();
  /* 성 */
  g.save(); g.translate(w * 0.5, y + 2); g.scale(k * 0.98, k * 0.98); const dk = '#2a1f58', md = '#3d2f78', roof = '#d0456a', roof2 = '#93294e';
  const tower = (x, a, v) => { cut(g, block(x - a, -v, x + a, 0), md); cut(g, block(x + a * 0.2, -v, x + a, 0), dk); cut(g, [x - a - 1.6, -v, x, -v - a * 2.6, x + a + 1.6, -v], roof); cut(g, [x, -v - a * 2.6, x + a + 1.6, -v, x + a * 0.2, -v], roof2); cut(g, block(x - 1, -v + 3.4, x + 1, -v + 7.4, 0.4), '#ffd45c'); };
  cut(g, block(-17, -14, 17, 0), md); cut(g, block(4, -14, 17, 0), dk); for (let x = -17; x < 16; x += 5) cut(g, block(x, -17, x + 3, -13.6), x > 2 ? dk : md); tower(-17, 4, 21); tower(17, 4, 19); tower(0, 5, 27); cut(g, [-3.4, 0, -3.4, -6, 0, -9, 3.4, -6, 3.4, 0], '#ffd45c'); cut(g, [0.6, 0, 0.6, -8.4, 3.4, -6, 3.4, 0], '#e09a2c');
  const v = Math.sin(t * 5) * 0.8; cut(g, [0, -40.6, 0, -46, 7 + v, -44.4 + v * 0.4, 0, -42.4], '#ffc526'); g.restore();
  /* 용 */
  g.save(); g.translate(w * 0.2 + Math.sin(t * 0.5) * 3, y * 0.4 + Math.sin(t * 1.1) * 1.4); g.scale(k * 0.92, k * 0.92); const f = Math.sin(t * 4) * 3; cut(g, [-2, 0, -9, -8 - f, -14, -4 - f * 0.6, -11, -3.4, -10, 0, -6, 0.6], '#1f1746'); cut(g, [2, 0, 6, -9 - f, 13, -7 - f * 0.6, 9.6, -5, 9, -1.4, 5, 0.8], '#1f1746'); cut(g, strip([-12, 5, -7, 3.6, -2, 1.6, 4, 1.4, 9, -0.4], 2.4), '#1f1746'); cut(g, [8, -2.4, 13.4, -2.6, 15, -0.4, 10, 1.4], '#1f1746'); g.restore();
  cut(g, [0, y * 0.94, w * 0.16, y * 0.86, w * 0.32, y * 0.96, w * 0.7, y * 0.96, w * 0.86, y * 0.87, w, y * 0.95, w, h, 0, h], '#5b3f8e');
  cut(g, [0, y, w * 0.3, y - 1.4, w * 0.7, y + 0.8, w, y - 1, w, h, 0, h], '#d6c2dc'); cut(g, [0, y + (h - y) * 0.5, w * 0.45, y + (h - y) * 0.42, w, y + (h - y) * 0.56, w, h, 0, h], '#c4adce');
  const crystal = (x, v, s) => { cut(g, [x - 3 * s, v, x - 4 * s, v - 7 * s, x - 1.6 * s, v - 12 * s, x + 1.4 * s, v - 7 * s, x + 1 * s, v], '#7fe0e6'); cut(g, [x - 1.6 * s, v - 12 * s, x + 1.4 * s, v - 7 * s, x + 1 * s, v, x - 0.8 * s, v, x - 1 * s, v - 7 * s], '#3fa5bb'); cut(g, [x + 1 * s, v, x + 1.6 * s, v - 5 * s, x + 4 * s, v - 8 * s, x + 5.4 * s, v - 4 * s, x + 4.4 * s, v], '#52bfcf'); };
  crystal(w * 0.04 + 2 * k, y + 5 * k, 0.9 * k); crystal(w * 0.96 - 2 * k, y + 6 * k, 0.8 * k);
}
/* 테마의 표시. 가운데가 (0,0)이고 -10~10 크기다. 있던 넷은 legend.js와 west.js의 것을 쓴다 */
const BADGE = { ...EMBLEM,
  goblin(g) { const p = [-7.6, 2, -8, -2.6, -5, -5.8, 5, -5.8, 8, -2.6, 7.6, 2, 4.4, 8.2, 0, 9.8, -4.4, 8.2]; cut(g, big(p, 1.16), PAPER, 0, -0.3); cut(g, [-3.8, -4, 0.8, -13.4, 3.8, -4], PAPER); cut(g, p, '#c02440'); cut(g, [1.4, -5.8, 5, -5.8, 8, -2.6, 7.6, 2, 4.4, 8.2, 0, 9.8, 0.6, 2], '#8a1830'); cut(g, [-2.7, -5, 0.8, -11.4, 2.8, -5], GOLD); cut(g, [0.8, -11.4, 2.8, -5, 0.9, -5], '#c47c0c'); for (const m of [-1, 1]) cut(g, [m * 1.4, -1, m * 6, -3, m * 5.4, 0.8, m * 2.4, 1.4], PAPER); for (const m of [-1, 1]) cut(g, blob(m * 3.6, -0.4, 0.9, 6), INK); cut(g, [-4.4, 4, 4.4, 4, 2.8, 6.8, -2.8, 6.8], INK); for (const m of [-1, 1]) cut(g, [m * 3.6, 4, m * 2, 4, m * 2.8, 6.2], PAPER); },
  pirate(g) { cut(g, blob(0, 0, 10.6, 12), PAPER); cut(g, blob(0, 0, 9.6, 12), INK); for (const p of bone(0, 3.4, 0.5, 6.4, 1.7).concat(bone(0, 3.4, -0.5, 6.4, 1.7))) cut(g, p, BONE[0]); lay(g, headBone(0, -1.2, 5)); },
};
const SIX = [
  { id: 'joseon', name: '조선', land: village, tint: '#1d5962', shade: '#a8843f', power: ['스킬을 쓰면', '모두 빨라진다'], tools: [['miner', '곡괭이', 'miner'], ['sword', '낫', 'sword'], ['shield', '솥뚜껑', 'shield'], ['healer', '주전자', 'healer']] },
  { id: 'goblin', name: '도깨비', land: spook, tint: '#141b3a', shade: '#66726a', fresh: true, power: ['시간이 줄어들수록', '모두 세진다'], tools: [['gclub', '방망이', 'club'], ['gfan', '부채', 'mage'], ['gcap', '감투', 'hat'], ['gbroom', '빗자루', 'broom']] },
  { id: 'pirate', name: '해적', land: cove, tint: '#0e2230', shade: '#a98c56', fresh: true, power: ['몬스터를 잡을 때마다', '시간을 조금 빼앗는다'], tools: [['bones', '해골 폭탄', 'bomber'], ['cannon', '대포', 'archer'], ['anchor', '닻', 'mill'], ['glass', '모래시계', 'clock']] },
  { id: 'west', name: '서부', land: (g, w, h, y) => dusk(g, w, h, y, w * 0.56, Math.min(w / 5, y * 0.52)), tint: '#4a1512', shade: '#9a5a30', power: ['광물을 하나 캘 때마다', '모두의 스킬이 조금 찬다'], tools: [['train', '기관차', 'pan'], ['colt', '육혈포', 'gun'], ['badge', '보안관 별', 'wheel'], ['wanted', '수배지', 'harp']] },
  { id: 'divine', name: '신성', land: heaven, tint: '#1f4f80', shade: '#c8b98f', power: ['스킬을 쓸 때마다 하늘의 빛이', '가장 센 몬스터를 내리친다'], brief: ['스킬을 쓸 때마다', '하늘의 빛이 내리친다'], tools: [['trident', '삼지창', 'trident'], ['demon', '대악마', 'demon'], ['angel', '대천사', 'angel'], ['grail', '성배', 'grail']] },
  { id: 'fantasy', name: '판타지', land: castle, tint: '#2a1f58', shade: '#9d84ab', power: ['스킬을 네 번 쓸 때마다', '마지막에 쓴 스킬이 바로 다시 찬다'], brief: ['스킬을 네 번 쓰면', '하나가 바로 다시 찬다'], tools: [['egg', '용의 알', 'egg'], ['staff', '마법 지팡이', 'staff'], ['helm', '기사 투구', 'helm'], ['tome', '마도서', 'tome']] },
];
/* 연장마다 크기가 달라 보이는 것을 맞춘다 [크기, 옆으로, 위로] */
const FIT = { train: [0.84, -2, 0], colt: [0.9, -5, -2], cannon: [0.86, -2, 0], anchor: [0.86, 0, 0], glass: [0.98, 0, 0], badge: [0.94, 0, 0], wanted: [0.86, 0, 0], gclub: [0.94, 0, 0], gbroom: [0.94, 0, 0], gcap: [0.98, 0, 0], trident: [0.92, 0, 0], angel: [0.9, 0, 0], demon: [0.9, 0, 0], grail: [0.94, 0, 0], bones: [0.96, 0, 0], staff: [0.9, 0, 0], tome: [0.94, 0, 0], egg: [0.98, 0, 0], helm: [0.92, 0, 0] };
const stand = (g, T, i, x, y, k, o = {}) => { const id = T.tools[i][0], [q, dx, dy] = FIT[id] || [1, 0, 0], sky = id === 'angel' || id === 'demon' ? 2 : 0; put(g, id, x + dx * k * q, y + dy * k, { ...CAVES[0], face: T.tint, shade: T.shade, glow: '#fff4d6' }, { k: k * q, form: 1, dim: T.shade, lift: sky, ...o }); };
/* 새 옷에 맞춘 설명 [스킬, 알아서 하는 일]. 없으면 config.js의 것을 그대로 쓴다. 하는 일은 그대로다 */
const SAY = {
  train: ['6초 동안 캔 광물을 하나씩 더 싣는다', '가끔 광물을 하나 더 싣는다'], badge: ['5초 동안 둘레에 몬스터를 못 들인다', '가장 빨리 달려가서 막는다'], wanted: ['몬스터를 6초 묶어 둔다. 맞으면 풀린다', '곁에 있으면 스킬이 빨리 찬다'],
  cannon: ['모든 몬스터에게 포탄을 퍼붓는다', '멀리서 몬스터를 쏜다'], anchor: ['굴러가서 몬스터를 깔아뭉갠다', '느리지만 가장 튼튼하게 막는다'],
};
