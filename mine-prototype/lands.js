/* 테마마다의 풍경과 표시. 연장통의 테마 칸과 가게, 겨루기의 바탕이 된다. 그림 규칙과 좌표는 art.js와 같다.
   풍경은 land(g, w, h, y, t)로 그린다. w와 h는 크기, y는 땅이 시작되는 높이, t는 시각이다. 한 번 그려 두고 다시 쓴다 */
const lay = (g, list) => { for (const L of list) { shapes(g, Array.isArray(L.p[0]) ? L.p : [L.p]); g.fillStyle = L.c; g.fill(); } };
Object.assign(EMBLEM, {
  /* 도깨비 얼굴 */
  goblin(g) { const p = [-7.6, 2, -8, -2.6, -5, -5.8, 5, -5.8, 8, -2.6, 7.6, 2, 4.4, 8.2, 0, 9.8, -4.4, 8.2]; cut(g, big(p, 1.16), PAPER, 0, -0.3); cut(g, [-3.8, -4, 0.8, -13.4, 3.8, -4], PAPER); cut(g, p, '#c02440'); cut(g, [1.4, -5.8, 5, -5.8, 8, -2.6, 7.6, 2, 4.4, 8.2, 0, 9.8, 0.6, 2], '#8a1830'); cut(g, [-2.7, -5, 0.8, -11.4, 2.8, -5], GOLD); cut(g, [0.8, -11.4, 2.8, -5, 0.9, -5], '#c47c0c'); for (const m of [-1, 1]) cut(g, [m * 1.4, -1, m * 6, -3, m * 5.4, 0.8, m * 2.4, 1.4], PAPER); for (const m of [-1, 1]) cut(g, blob(m * 3.6, -0.4, 0.9, 6), INK); cut(g, [-4.4, 4, 4.4, 4, 2.8, 6.8, -2.8, 6.8], INK); for (const m of [-1, 1]) cut(g, [m * 3.6, 4, m * 2, 4, m * 2.8, 6.2], PAPER); },
  /* 뼈다귀 둘을 겹친 해골 */
  pirate(g) { cut(g, blob(0, 0, 10.6, 12), PAPER); cut(g, blob(0, 0, 9.6, 12), INK); for (const p of bone(0, 3.4, 0.5, 6.4, 1.7).concat(bone(0, 3.4, -0.5, 6.4, 1.7))) cut(g, p, BONE[0]); lay(g, headBone(0, -1.2, 5)); },
});
/* tint 이름과 판의 어두운 색, shade 연장이 땅에 드리우는 그림자 */
const LANDS = (() => {
  const SAND = '#e2c68a';
  const HOUSE = {
    wall: [-11, 0, -11, -10, 11, -10, 11, 0], door: block(-3.4, -8.6, 3.4, 0, 0.6), pane: block(5.2, -7.6, 9, -3.4, 0.5),
    roof: [-17, -7.6, -14.6, -13.4, -9, -18.4, -2, -21, 5, -20.6, 11, -17.4, 15.4, -12.4, 17, -7.4, 11, -8.6, 5, -6.6, 0, -8.2, -6, -6.6, -11, -8.4],
  };
  /* 달 */
  const moon = (g, x, y, r) => { cut(g, blob(x, y, r * 1.35, 12), 'rgba(255,240,190,.16)'); cut(g, blob(x, y, r, 11), '#fff3cf'); cut(g, blob(x + r * 0.36, y - r * 0.2, r * 0.2, 7), '#e6d3a0'); cut(g, blob(x - r * 0.3, y + r * 0.34, r * 0.26, 7), '#e6d3a0'); };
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
  function bay(g, at = [70, 72, 0.94]) {
    cut(g, [0, 0, 172, 0, 172, 150, 0, 150], '#0f2f45'); cut(g, [0, 26, 60, 22, 172, 30, 172, 150, 0, 150], '#17465c'); cut(g, [0, 48, 80, 44, 172, 50, 172, 150, 0, 150], '#236272');
    for (const [x, y, r] of [[16, 30, 1.2], [44, 38, 0.9], [64, 27, 1], [94, 36, 0.8], [156, 60, 1], [30, 50, 0.8]]) cut(g, star4(x, y, r * 1.4), '#dff0e8');
    moon(g, 140, 38, 12); cut(g, [0, 66, 172, 66, 172, 110, 0, 110], '#1f7d8c'); cut(g, [0, 78, 50, 76, 110, 79, 172, 76, 172, 110, 0, 110], '#2a93a0');
    for (const [x, y, l, c] of [[132, 70, 26, '#bfe6df'], [146, 74, 18, '#bfe6df'], [138, 79, 30, '#bfe6df'], [20, 71, 14, '#5fb6bc'], [8, 82, 18, '#7cc7c8'], [60, 84, 22, '#7cc7c8'], [104, 85, 16, '#7cc7c8']]) cut(g, nick(x - l / 2, y, x + l / 2, y + 0.3, 1.5), c);
    /* 해적선 */
    g.save(); g.translate(at[0], at[1]); g.scale(at[2], at[2]);
    for (const [x, h] of [[-13, 40], [9, 46]]) cut(g, block(x - 0.9, -h, x + 0.9, -4), '#2a1a14');
    const sail = (x, y, w, h) => { cut(g, [x - w, y, x + w, y, x + w * 0.86, y + h * 0.5, x + w * 1.06, y + h, x - w * 0.94, y + h, x - w * 1.12, y + h * 0.5], '#e9dcc0'); cut(g, [x + w * 0.2, y, x + w, y, x + w * 0.86, y + h * 0.5, x + w * 1.06, y + h, x + w * 0.1, y + h], '#bca986'); };
    sail(-13, -37, 8, 11); sail(-13, -24, 10, 13); sail(9, -43, 9, 13); sail(9, -28, 11.4, 15);
    cut(g, [9.9, -46, 22, -49, 19, -44.6, 22, -40.6, 9.9, -41], FELT[1]); lay(g, headBone(14.6, -45, 2.1));
    cut(g, [-31, -12, -22, -13, -20, -8, 18, -8, 21, -13, 32, -16, 27, -2, 20, 3, -20, 3, -27, -2], '#3b2418'); cut(g, [-31, -12, -22, -13, -20, -8, 18, -8, 21, -13, 32, -16, 31, -12.6, 20, -5.4, -21, -5.4, -30, -9], '#7a4a28');
    for (const x of [-15, -6, 3, 12]) { cut(g, block(x - 2, -3.6, x + 2, 0, 0.3), '#160d0a'); cut(g, block(x - 1, -2.6, x + 1, -1, 0.3), GOLD); } cut(g, [-34, 2, 34, 2, 28, 5, -28, 5], '#1b6a78'); g.restore();
    /* 모래밭 */
    cut(g, [0, 97, 24, 91, 60, 96, 104, 90, 140, 95, 172, 90, 172, 150, 0, 150], '#fff2cf'); cut(g, [0, 99, 24, 93, 60, 98, 104, 92, 140, 97, 172, 92, 172, 150, 0, 150], SAND); cut(g, [0, 126, 50, 118, 120, 128, 172, 116, 172, 150, 0, 150], '#d5b574');
    for (const [x, y, l] of [[16, 112, 12], [66, 122, 16], [150, 106, 12], [104, 142, 18], [28, 144, 14]]) cut(g, nick(x - l / 2, y, x + l / 2, y + 0.3, 1.2), '#bd9a5c');
  }
  /* 해적: 해적선이 뜬 밤바다 */
  function cove(g, w, h, y) { const far = w > h * 1.3, k = Math.max(w / (far ? 172 : 186), y / 100); g.save(); g.translate(w * 0.5 - (far ? 86 : 88) * k, y - 96 * k); g.scale(k, k); bay(g, far ? [74, 71, 0.6] : undefined); cut(g, [-60, 126, 50, 121, 120, 129, 240, 119, 240, 330, -60, 330], '#d5b574'); cut(g, [-90, -60, 260, -60, 260, 1, -90, 1], '#0f2f45'); g.restore(); }
  /* 노을 진 들판. w, h는 크기, y는 땅이 시작되는 높이 */
  function dusk(g, w, h, y, sx = w * 0.62, sr = 26) {
    cut(g, [0, 0, w, 0, w, h, 0, h], '#c8452f'); cut(g, [0, y * 0.26, w, y * 0.2, w, h, 0, h], '#e2652f'); cut(g, [0, y * 0.5, w * 0.4, y * 0.46, w, y * 0.52, w, h, 0, h], '#f08a3a'); cut(g, [0, y * 0.74, w * 0.6, y * 0.7, w, y * 0.76, w, h, 0, h], '#f9ae4e');
    cut(g, blob(sx, y - sr * 0.36, sr * 1.24, 16), '#fcc866'); cut(g, blob(sx, y - sr * 0.36, sr, 16), '#fff0b8');
    /* 탁자처럼 깎인 산 */
    const mesa = (x, v, k, a, b) => { cut(g, [x - 24 * k, y + 1, x - 19 * k, y - v * 0.45, x - 13 * k, y - v * 0.5, x - 11 * k, y - v, x + 10 * k, y - v * 1.02, x + 12 * k, y - v * 0.56, x + 19 * k, y - v * 0.42, x + 26 * k, y + 1], a); cut(g, [x + 2 * k, y - v, x + 10 * k, y - v * 1.02, x + 12 * k, y - v * 0.56, x + 19 * k, y - v * 0.42, x + 26 * k, y + 1, x + 6 * k, y + 1, x + 4 * k, y - v * 0.5], b); };
    mesa(w * 0.14, y * 0.42, w / 190, '#a8412f', '#8a3029'); mesa(w * 0.93, y * 0.5, w / 170, '#9c3a2c', '#7c2a28');
    cut(g, [0, y, w * 0.3, y - 1.4, w * 0.7, y + 0.6, w, y - 1, w, h, 0, h], '#dc9150'); cut(g, [0, y + (h - y) * 0.46, w * 0.4, y + (h - y) * 0.4, w, y + (h - y) * 0.54, w, h, 0, h], '#cd7f42');
    for (const [a, b, l] of [[0.1, 0.24, 16], [0.36, 0.7, 22], [0.7, 0.3, 18], [0.86, 0.78, 20], [0.52, 0.18, 12]]) cut(g, nick(w * a - l / 2, y + (h - y) * b, w * a + l / 2, y + (h - y) * b + 0.4, 1.4), '#b56a38');
  }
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
  return {
    joseon: { land: village, tint: '#1d5962', shade: '#a8843f' },
    goblin: { land: spook, tint: '#141b3a', shade: '#66726a' },
    pirate: { land: cove, tint: '#0e2230', shade: '#a98c56' },
    west: { land: (g, w, h, y) => dusk(g, w, h, y, w * 0.56, Math.min(w / 5, y * 0.52)), tint: '#4a1512', shade: '#9a5a30' },
    fantasy: { land: castle, tint: '#2a1f58', shade: '#9d84ab' },
    divine: { land: heaven, tint: '#1f4f80', shade: '#c8b98f' },
  };
})();

/* 보물 상자. open은 뚜껑이 열린 정도(0~1), big이면 큰 상자다. 가운데 바닥이 (0,0)이다 */
function drawChest(g, open = 0, big = 0, glow = 0) {
  const w = big ? 17 : 11, h = big ? 13 : 8.6, a = Math.min(1, open), lid = 8.4 * (big ? 1.4 : 1), up = lid * (1 - a * 0.2);
  if (a > 0.02) {
    /* 열리면 안쪽이 보이고 보물이 그득하다 */
    cut(g, [-w, -h + 0.6, -w * 0.91, -h - up, w * 0.91, -h - up, w, -h + 0.6], WOOD[3]); cut(g, [-w * 0.86, -h, -w * 0.78, -h - up * 0.82, w * 0.78, -h - up * 0.82, w * 0.86, -h], WOOD[2]);
    if (glow) { g.save(); g.globalAlpha *= 0.5 * glow; cut(g, [-w * 0.8, -h, -w * 1.5, -h - 30, w * 1.5, -h - 30, w * 0.8, -h], '#fff0a8'); g.restore(); }
    for (const [x, y, r, c] of [[-0.56, 1.2, 0.27, GOLD], [-0.12, 2.6, 0.31, '#ffe58c'], [0.4, 1.7, 0.29, GOLD], [0.68, 0.3, 0.18, '#e0a010'], [0, 0.2, 0.24, '#e0a010']]) cut(g, blob(w * x, -h - y * a, w * r, 7, x * 9), c);
  } else {
    cut(g, [-w, -h + 0.4, -w, -h - lid * 0.5, -w * 0.8, -h - lid, w * 0.8, -h - lid, w, -h - lid * 0.5, w, -h + 0.4], WOOD[1]); cut(g, [-w, -h - lid * 0.5, -w * 0.8, -h - lid, w * 0.8, -h - lid, w * 0.86, -h - lid * 0.8, -w * 0.88, -h - lid * 0.66], WOOD[0]); cut(g, [w * 0.3, -h - lid, w * 0.8, -h - lid, w, -h - lid * 0.5, w, -h + 0.4, w * 0.2, -h + 0.4], WOOD[2]);
    for (const [x, c] of [[-0.67, GOLD], [0.67, '#c47c0c']]) cut(g, block(w * x - 1.2, -h - lid * 0.98, w * x + 1.2, -h + 0.4), c);
  }
  cut(g, block(-w, -h, w, 0, 0.5), WOOD[1]); cut(g, block(-w, -h, w, -h + 1.6, 0.4), WOOD[0]); cut(g, [w * 0.27, -h, w, -h, w, 0, w * 0.09, 0], WOOD[2]);
  cut(g, block(-w * 0.77, -h, -w * 0.56, 0), GOLD); cut(g, block(w * 0.56, -h, w * 0.77, 0), '#c47c0c'); cut(g, block(-2, -h + 2, 2, -h + 6, 0.4), GOLD); cut(g, block(-0.6, -h + 3.2, 0.6, -h + 5, 0.2), INK);
}
