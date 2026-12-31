/* 굴마다 누르는 물건의 그림. 둥근 바위, 살얼음, 화약통, 등불, 수정, 그리고 숯굴의 어둠.
   그리는 규칙은 art.js 맨 위와 같다. 물건은 (x, y)가 바닥에 닿는 자리이고, 숫자와 설명은 config.js의 THINGS에, 하는 일은 game.js에 있다 */
'use strict';
const LEAF = '#6f9a4e', IRON = '#2b2320';
/* 고르지 않은 둥근 띠. a0에서 a1까지 */
const arc = (x, y, rx, ry, w, n, a0 = 0, a1 = Math.PI * 2) => {
  const p = [], q = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a); p.push(x + c * rx, y + s * ry); q.unshift(x + c * (rx - w), y + s * (ry - w)); }
  return [...p, ...q];
};
/* 지금 누르면 좋다는 표시. 물건이 닿는 자리의 둘레를 흰 토막들이 돈다. q는 또렷한 정도 */
function drawReach(g, x, y, r, q, t = 0) {
  if (q <= 0) return;
  g.globalAlpha = q;
  for (const [col, w, d] of [['rgba(20,22,26,.55)', 3.4, 0.9], [PAPER, 2, 0]]) for (let i = 0; i < 8; i++) { const a = t * 0.9 + i / 8 * Math.PI * 2; cut(g, arc(x + d * 0.6, y + d, r, r * SQUASH, w, 4, a, a + 0.5), col); }
  g.globalAlpha = 1;
}

/* ---------- 쐐기로 괴어 둔 둥근 바위 ---------- */
const BALL = 9.5, PINE = ['#d99a54', '#a86c32', '#7d4a1c'];   // 바위의 반지름, 쐐기의 색
/* 비스듬히 내려다보는 눈으로 공 위의 점(오른쪽, 앞, 위)을 화면에 옮긴다. a 구르는 쪽, q 구른 만큼(라디안). 돌려주는 것은 [x, y, 앞쪽인가]다 */
const SLOPE = [0.8, 0.6];
const onBall = ([x, y, z], a, q) => {
  const kx = -Math.sin(a), ky = Math.cos(a), c = Math.cos(q), s = Math.sin(q), d = (kx * x + ky * y) * (1 - c);
  const X = x * c + ky * z * s + kx * d, Y = y * c - kx * z * s + ky * d, Z = z * c + (kx * y - ky * x) * s;
  return [X, Y * SLOPE[0] - Z * SLOPE[1], Y * SLOPE[1] + Z * SLOPE[0]];
};
/* 공에 붙은 조각 하나. lon과 lat는 가운데의 자리, r은 크기(라디안), n은 모서리 수 */
const spotOn = (lon, lat, r, n) => {
  const c = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)], u = [-Math.sin(lon), Math.cos(lon), 0], v = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)];
  return Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, k = r * WOB[(i * 5 + n) % 12] * (i % 2 ? 0.82 : 1.1), p = c.map((x, j) => x + (Math.cos(t) * u[j] + Math.sin(t) * v[j]) * k), l = Math.hypot(...p); return p.map(x => x / l); });
};
/* 이끼, 이끼의 밝은 데, 패인 자국. 바위가 구르면 함께 돌아간다 */
const MOSS = [[0, 1.5, 0.95, 9], [0.7, 0.35, 0.34, 7], [2.5, 0.1, 0.4, 7], [4.2, 0.3, 0.36, 7], [5.4, -0.3, 0.3, 6], [1.6, -0.6, 0.34, 6]].map(a => spotOn(...a));
const TUFT = [[3.6, 1.12, 0.46, 7], [0.62, 0.42, 0.15, 6], [2.42, 0.18, 0.18, 6], [4.12, 0.38, 0.16, 6], [5.34, -0.22, 0.13, 6], [1.52, -0.52, 0.15, 6]].map(a => spotOn(...a));
const PITS = [[1.35, 0.02, 0.17, 6], [2.1, 0.45, 0.13, 5], [0.2, -0.35, 0.16, 6], [3.4, -0.2, 0.17, 6], [4.8, 0.05, 0.15, 6], [1.1, -0.85, 0.18, 6], [5.9, 0.3, 0.13, 5]].map(a => spotOn(...a));
const patchOn = (g, p, a, q, r, col, dx = 0, dy = 0) => {
  const l = p.map(v => onBall(v, a, q)); if (l.every(v => v[2] < 0.02)) return;
  cut(g, l.flatMap(([x, y, z]) => { const k = z < 0 ? 1.04 / (Math.hypot(x, y) || 1) : 1; return [x * k * r + dx, y * k * r + dy]; }), col);
};
/* 이끼 낀 둥근 바위. 가운데에 새끼줄을 둘렀다. (x, y)는 바닥에 닿는 자리, roll은 구른 만큼, a는 구르는 쪽 */
function drawStone(g, x, y, r, th, roll = 0, a = 0) {
  const body = blob(0, 0, r, 12, 0.26), lit = mix(th.edge, th.glow, 0.5), mid = mix(th.edge, th.rock, 0.16), low = mix(th.rock, th.edge, 0.34);
  g.save(); g.translate(x, y - r * 0.9);
  cut(g, body, INK, r * 0.05, r * 0.08, 1.08); cut(g, body, mid);
  g.save(); trace(g, body); g.clip();
  cut(g, [r * 0.5, -r * 1.2, r * 0.36, -r * 0.3, r * 0.05, r * 0.34, -r * 0.7, r * 0.72, -r * 1.2, r * 1.2, r * 1.4, r * 1.4, r * 1.4, -r * 1.2], low);
  cut(g, [r * 1.2, -r * 0.5, r * 0.78, 0, r * 0.5, r * 0.62, -r * 0.1, r * 0.9, -r * 0.2, r * 1.4, r * 1.4, r * 1.4], mix(low, th.face, 0.45));
  cut(g, [-r * 1.2, r * 0.1, -r * 0.62, -r * 0.06, -r * 0.3, -r * 0.56, r * 0.24, -r * 0.8, r * 0.2, -r * 1.3, -r * 1.3, -r * 1.3], lit);
  for (const p of PITS) patchOn(g, p, a, roll, r, mix(low, th.face, 0.6));
  for (const p of MOSS) { patchOn(g, p, a, roll, r, '#4b7134', r * 0.03, r * 0.08); patchOn(g, p, a, roll, r, LEAF); }
  for (const p of TUFT) patchOn(g, p, a, roll, r, '#93bd62');
  /* 새끼줄. 밝은 가닥과 어두운 가닥이 번갈아 꼬여 있다 */
  const n = 26, at = (i, up) => { const t = i / n * Math.PI * 2, z = 0.1 + up, k = Math.sqrt(1 - z * z); return onBall([Math.cos(t) * k, Math.sin(t) * k, z], a, roll); };
  for (const under of [true, false]) for (let i = 0; i < n; i++) {
    const q = [at(i, 0.13), at(i + 1, 0.13), at(i + 1.5, -0.13), at(i + 0.5, -0.13)]; if (q.some(v => v[2] < -0.05)) continue;
    cut(g, q.flatMap(([X, Y]) => [X * r * 1.02, Y * r * 1.02]), under ? '#6b431c' : i % 2 ? '#e9c983' : '#c99a4c', 0, under ? r * 0.09 : 0);
  }
  g.restore(); g.restore();
}
/* 바위를 괸 쐐기. 붉은 천이 묶여 있다. way는 구를 쪽 [가로, 세로], q는 튕겨 나간 정도(0에서 1), t는 천이 나부끼는 때 */
function drawWedge(g, x, y, [dx, dy], q = 0, t = 0) {
  const r = BALL, f = i => Math.sin(t * 5 + i), rag = p => { cut(g, strip(p, 3.2), INK); cut(g, strip(p, 2.3), '#e0392a'); };
  g.save(); g.globalAlpha = Math.min(1, (1 - q) * 4); g.translate(x + dx * (r * 0.62 + q * 26), y + (dy ? r * 0.12 + q * 20 : 1) - Math.sin(Math.min(1, q) * Math.PI) * 16); if (q > 0) g.rotate((dx || 1) * q * 7);
  if (dx) {
    g.scale(dx, 1);
    cut(g, [-2, 1.2, 10.4, 1.2, 10.4, -1.2, 1.4, -8.6, -2, -8.6], INK, 0.3, 0.6, 1.06);
    cut(g, [-1, 0.6, 9.8, 0.6, 9.4, -1.2, 1, -7.6, -1, -7.6], PINE[1]); cut(g, [1, -7.6, 9.4, -1.2, 7.6, -2.8, 2.6, -9, 0.4, -9], '#e3a862'); cut(g, nick(1, -2.4, 6, -1.4, 0.9), PINE[2]);
    rag([9.1, -0.9, 12.3, -1.9 + f(0) * 0.5, 15.2, 0.4 + f(1) * 0.8]); cut(g, block(7.6, -3, 10.4, 1, 0.8), '#b3221a');
  } else {
    cut(g, [-6.6, 3.4, 6.6, 3.4, 5.6, -4.6, -5.6, -4.6], INK, 0.2, 0.8, 1.06);
    cut(g, [-6, 3, 6, 3, 6, 0.4, -6, 0.4], '#8f5a28'); cut(g, [-6, 0.4, 6, 0.4, 5, -4.4, -5, -4.4], PINE[0]); cut(g, nick(-4, -1.4, 3, -2, 0.9), PINE[1]);
    rag([0, 1.8, 1.3 + f(0) * 0.6, 5, -0.5 + f(1) * 0.8, 8.3]); cut(g, block(-1.6, 0, 1.6, 3.4, 0.8), '#b3221a');
  }
  g.restore();
}
/* 바위가 구를 길. list는 칸마다 바닥인가다. 바닥이 살짝 패여 있고, 지금 누르면 좋을 때(q)는 흰 화살표가 구를 쪽으로 흐른다 */
function drawRut(g, x, y, [c, s], list, q, t = 0) {
  const k = s ? 1 : SQUASH, end = list.length * 16 + 4, on = d => list[Math.floor((d - 8) / 16)];
  const quad = (a, b, u, v) => [[a, u], [b, u], [b, v], [a, v]].flatMap(([d, o]) => [x + c * d - s * o, y + s * d + Math.abs(c) * o * k]);
  for (const side of [-1, 1]) for (let d = 13; d < end - 5; d += 8) if (on(d + 2.5)) cut(g, quad(d, d + 5, side * 6.2 - 0.7, side * 6.2 + 0.7), 'rgba(70,56,24,.2)');
  if (q <= 0) return;
  g.globalAlpha = q;
  for (const [col, w, o] of [['rgba(20,22,26,.5)', 3.6, 0.8], [PAPER, 2.2, 0]]) for (let d = 14 + t * 46 % 14; d < end; d += 14) if (on(d)) for (const side of [-1, 1]) { const p = [[d + 3, 0], [d - 2, side * 5.4], [d - 2 - w, side * 5.4], [d + 3 - w, 0]]; cut(g, p.flatMap(([a, u]) => [x + c * a - s * u + o * 0.6, y + s * a + Math.abs(c) * u * k + o]), col); }
  g.globalAlpha = 1;
}
/* 부딪쳐 부서진 바위. q가 1이 되면 사라진다 */
function drawRubble(g, x, y, q, th) {
  const r = 15; g.globalAlpha = Math.min(1, (1 - q) * 2.4);
  cut(g, blob(x + 1, y + 2, r * 0.94, 12, 0.3, 0.6), 'rgba(20,24,12,.3)');
  for (const [a, d, s, m] of [[0.3, 0.72, 0.3, 0], [1.6, 0.5, 0.4, 1], [2.7, 0.8, 0.28, 0], [3.9, 0.56, 0.42, 1], [5.2, 0.74, 0.32, 0], [4.6, 0.1, 0.36, 1]]) {
    const px = x + Math.cos(a) * r * d, py = y + Math.sin(a) * r * d * 0.62 - 1; cut(g, blob(px + 0.6, py + 0.8, r * s, 6, a), INK); cut(g, blob(px, py, r * s, 6, a), mix(th.rock, th.edge, 0.34)); cut(g, blob(px - r * s * 0.2, py - r * s * 0.26, r * s * 0.62, 5, a), m ? LEAF : mix(th.edge, th.rock, 0.16));
  }
  /* 끊어진 새끼줄 */
  for (const p of [[-11, 5, -7, 3.4, -4, 5.6], [5, -7, 9, -6, 11, -8.4]]) { cut(g, strip(p.map((v, i) => v + (i % 2 ? y : x)), 2.8), '#6b431c'); cut(g, strip(p.map((v, i) => v + (i % 2 ? y - 0.5 : x)), 1.8), '#e9c983'); }
  g.globalAlpha = 1;
}

/* ---------- 살얼음 ---------- */
/* 아직 안 깨진 얼음. 밑의 물이 비치고 실금이 가 있다 */
function drawThin(g, x, y, r) {
  cut(g, blob(x, y + 1, r + 1.6, 12, 0.4, SQUASH), 'rgba(48,84,110,.4)');
  cut(g, blob(x, y, r + 1, 12, 0.4, SQUASH), '#f5fdff'); cut(g, blob(x + 0.5, y + 0.6, r - 1.8, 12, 0.4, SQUASH), '#a9dbe9'); cut(g, blob(x + 1.4, y + 1.6, r - 6.4, 10, 0.2, SQUASH), '#86c6da');
  for (const [a, b, c, d, w] of [[-0.62, -0.1, -0.1, 0.14, 1.1], [-0.1, 0.14, 0.2, -0.3, 1], [-0.1, 0.14, 0.44, 0.34, 1.1], [0.2, -0.3, 0.56, -0.34, 0.9], [-0.1, 0.14, -0.26, 0.5, 0.9]]) cut(g, nick(x + a * r, y + b * r, x + c * r, y + d * r, w), '#f5fdff');
  cut(g, [x - r * 0.62, y - r * 0.24, x - r * 0.3, y - r * 0.46, x - r * 0.16, y - r * 0.44, x - r * 0.52, y - r * 0.18], '#e6f8fc');
}
/* 깨진 구멍. q는 벌어진 정도, t는 물결의 때 */
function drawWater(g, x, y, r, q, t) {
  if (q <= 0) return;
  const R = r * (0.7 + q * 0.3);
  cut(g, blob(x, y, R + 1.4, 12, 0.4, SQUASH), '#f5fdff'); cut(g, blob(x, y + 0.8, R - 1.6, 12, 0.4, SQUASH), '#7fc4d8'); cut(g, blob(x + 0.4, y + 2.4, R - 4.4, 11, 0.2, SQUASH * 0.92), '#2d7d9c');
  for (let n = 0; n < 2; n++) { const z = (t * 0.9 + n * 0.5) % 1; g.globalAlpha = (1 - z) * 0.8 * q; cut(g, arc(x + (n ? 4 : -4), y + 2, R * (0.2 + z * 0.5), R * (0.13 + z * 0.33), 1.1, 12), '#cdeef6'); } g.globalAlpha = 1;
}
/* 들려 올라간 얼음 조각들 */
function drawFloes(g, x, y, r, q) {
  if (q <= 0) return;
  for (const [a, d, p] of [[2.6, 1.06, [-5, 2, 0, -4, 5, 1, 1, 5]], [5.3, 1.1, [-5, -2, 4, -4, 5, 2, -2, 4]], [0.7, 1.08, [-4, 0, 1, -4, 5, 0, 0, 4]], [4, 0.98, [-3, 1, 1, -4, 4, 1, 0, 3]]]) {
    const px = x + Math.cos(a) * r * d, py = y + Math.sin(a) * r * d * SQUASH - Math.sin(Math.min(1, q * 1.3) * Math.PI) * 7;
    cut(g, p, '#8fc5d5', px + 0.7, py + 1.3); cut(g, p, '#f5fdff', px, py);
  }
}

/* ---------- 화약통 ---------- */
/* lit이 0보다 크면 심지가 탄다. t는 불똥의 때 */
function drawKeg(g, x, y, th, lit = 0, t = 0) {
  g.save(); g.translate(x, y); g.scale(0.84, 0.84);
  cut(g, [-7.4, 0, -9, -8, -7.4, -16.4, 7.4, -16.4, 9, -8, 7.4, 0], INK, 0.7, 1, 1.05);
  cut(g, [-7.4, 0, -9, -8, -7.4, -16, 7.4, -16, 9, -8, 7.4, 0], lit > 0 && Math.sin(t * 40) > 0 ? '#ff6a3c' : '#b8371c'); cut(g, [2.6, 0, 3.4, -8, 2.6, -16, 7.4, -16, 9, -8, 7.4, 0], '#7e2210');
  for (const w of [-3.4, -13]) cut(g, [-8.6, w, 8.6, w, 8.6, w - 2, -8.6, w - 2], IRON);
  cut(g, blob(0, -16, 7.4, 10, 0.2, 0.34), '#e58b5a'); cut(g, [0, -10.6, 2.6, -7.8, 1.4, -5, -1.6, -5, -2.8, -7.4], GOLD);
  const l = 1 - lit; cut(g, strip([1, -16, 1 + l, -16 - 4 * l, 1 + 4.4 * l, -16 - 5.6 * l], 1.5), IRON);
  if (lit > 0) { const px = 1 + 5 * l, py = -16.6 - 5.8 * l, z = 1 + Math.sin(t * 50) * 0.24; drawGlint(g, px, py, 6.4 * z, GOLD); drawGlint(g, px, py, 3.2 * z, PAPER); }
  g.restore();
}
const castKeg = (g, x, y, col) => cut(g, [-6.4, 0, 9, -5, 12, -2.4, -2.6, 3], col, x, y);
/* 별 모양으로 터지는 불. q는 0에서 1 */
function drawBang(g, x, y, r, q) {
  const z = q < 0.24 ? 0.4 + q / 0.24 * 0.6 : 1 - (q - 0.24) * 0.16; g.globalAlpha = Math.min(1, (1 - q) * 3);
  for (const [k, col] of [[1, INK], [0.86, '#e0481e'], [0.64, GOLD], [0.36, PAPER]]) { const p = []; for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + k * 3, l = r * z * k * (i % 2 ? 0.7 : 1.05) * WOB[(i * 5) % 12]; p.push(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.86); } cut(g, p, col); }
  g.globalAlpha = 1;
}

/* ---------- 등불 ---------- */
function drawLamp(g, x, y, on, t = 0) {
  g.save(); g.translate(x, y); g.scale(0.94, 0.94);
  cut(g, [-5.8, 0.8, 5.8, 0.8, 5.8, -3, 5.4, -9.6, 3.8, -13, 6, -13.4, 2.9, -17, -2.9, -17, -6, -13.4, -3.8, -13, -5.4, -9.6, -5.8, -3], INK);
  cut(g, [-5, 0, 5, 0, 5, -2.4, -5, -2.4], '#6a5a42');
  cut(g, [-4.2, -2.4, 4.2, -2.4, 4.8, -9, 3, -13, -3, -13, -4.8, -9], on ? '#fff0a8' : '#5d6470');
  if (on) { const k = Math.sin(t * 9 + x) * 0.5; cut(g, [-1.8, -3.4, 2, -3.4, 2.4, -7, 0.2 + k, -11.4, -2, -7], '#ff9a2a'); } else { cut(g, [-3.2, -4, -2, -4, -1.6, -11, -3.2, -9], '#8b95a3'); cut(g, blob(0.2, -4, 1.2, 6), '#ff9a2a'); }
  cut(g, [-5, -13, 5, -13, 2.6, -16, -2.6, -16], '#6a5a42'); cut(g, arc(0, -18, 2.6, 2.6, 1, 9), '#6a5a42');
  g.restore();
}
/* 밝은 자리들을 뺀 나머지를 어둡게 덮는다. 가장자리는 반만 어둡다.
   격자에 밝기를 적고 그 테두리를 따라가 한 길로 잇는다. 그림을 따로 만들어 겹치는 것보다 다섯 배 가볍다.
   spots는 [x, y, 반지름], win은 화면과 굴 사이의 자(k 배율, d 화면의 촘촘함, x와 y 밀린 거리) */
const FACET = Array.from({ length: 7 }, (_, i) => [Math.cos(i * Math.PI / 7 + 0.1), Math.sin(i * Math.PI / 7 + 0.1) / 0.86]);
const DIM = { s: 4, edge: 5, v: new Float32Array(1), next: new Int32Array(1) };
/* 네 귀 가운데 밝은 귀(왼위 1, 오른위 2, 오른아래 4, 왼아래 8)에 따라 어느 변에서 어느 변으로 가는가. 0 위 1 오른쪽 2 아래 3 왼쪽 */
const TURNS = [[], [0, 3], [1, 0], [1, 3], [2, 1], [0, 3, 2, 1], [2, 0], [2, 3], [3, 2], [0, 2], [1, 0, 3, 2], [1, 2], [3, 1], [0, 1], [3, 0], []];
function drawMurk(g, win, spots, deep) {
  if (deep <= 0.01) return;
  const { s, edge } = DIM, x0 = -win.x - s * 3, y0 = -win.y - s * 3, u = win.k * win.d * s, w = Math.ceil(win.cv.width / u) + 7, h = Math.ceil(win.cv.height / u) + 7;
  if (DIM.v.length < w * h) { DIM.v = new Float32Array(w * h); DIM.next = new Int32Array(w * h * 2).fill(-1); }
  const { v, next } = DIM; v.fill(-99, 0, w * h);
  for (const [x, y, r] of spots) {
    const m = r + edge + s * 1.6, i0 = Math.max(1, Math.ceil((x - m - x0) / s)), i1 = Math.min(w - 2, Math.floor((x + m - x0) / s)), j0 = Math.max(1, Math.ceil((y - m - y0) / s)), j1 = Math.min(h - 2, Math.floor((y + m - y0) / s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = x0 + i * s - x, dy = y0 + j * s - y; let d = 0;
      for (let n = 0; n < 7; n++) { const q = Math.abs(dx * FACET[n][0] + dy * FACET[n][1]); if (q > d) d = q; }
      if (r - d > v[j * w + i]) v[j * w + i] = r - d;
    }
  }
  const half = deep * 0.5, was = g.globalAlpha; g.fillStyle = '#0d0f12';
  for (const [lv, a] of [[0, half], [-edge, 1 - (1 - deep) / (1 - half)]]) {
    const from = [];
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
      const n = j * w + i, t = TURNS[(v[n] > lv ? 1 : 0) + (v[n + 1] > lv ? 2 : 0) + (v[n + w + 1] > lv ? 4 : 0) + (v[n + w] > lv ? 8 : 0)];
      for (let k = 0; k < t.length; k += 2) { const e = [n * 2, n * 2 + 3, (n + w) * 2, n * 2 + 1]; next[e[t[k]]] = e[t[k + 1]]; from.push(e[t[k]]); }
    }
    g.globalAlpha = was * a; g.beginPath(); g.rect(x0, y0, (w - 1) * s, (h - 1) * s);
    for (const e0 of from) {
      if (next[e0] < 0) continue;
      let e = e0, first = true;
      while (next[e] >= 0) {
        const n = e >> 1, o = e & 1 ? n + w : n + 1, q = (lv - v[n]) / (v[o] - v[n]), x = x0 + (n % w + (e & 1 ? 0 : q)) * s, y = y0 + ((n / w | 0) + (e & 1 ? q : 0)) * s;
        if (first) g.moveTo(x, y); else g.lineTo(x, y);
        first = false; const to = next[e]; next[e] = -1; e = to;
      }
      g.closePath();
    }
    g.fill('evenodd');
  }
  g.globalAlpha = was;
}

/* ---------- 수정 ---------- */
/* 빛이 지나갈 길. 평소에는 옅고, 길 위에 몬스터가 모이면 또렷하다 */
function drawTrail(g, x0, y0, x1, y1, q) {
  const d = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); g.save(); g.translate(x0, y0); g.rotate(a);
  g.globalAlpha = 0.3 + q * 0.6; for (let s = 13; s < d - 13; s += 10) cut(g, nick(s, 0, s + 5.4, 0, 1.6 + q * 0.8), q > 0.5 ? '#f6c8ff' : '#c98bd4'); g.globalAlpha = 1; g.restore();
}
/* used면 빛을 다 써서 잿빛이다. shine은 번쩍이는 정도 */
function drawCrystal(g, x, y, used, shine = 0) {
  const c = used ? ['#7d6f86', '#5c5066', '#8d8096', '#6a5d74', '#a89db0'] : ['#b45ac2', '#8a3a9c', '#d77ae6', '#9a45ad', '#f6c8ff'];
  g.save(); g.translate(x, y); g.scale(0.9, 0.9);
  cut(g, [-8, 0.6, -9.4, -8, -6.2, -14, -4.8, -13, 0, -23.4, 5, -14.4, 7, -16.2, 10.8, -9.2, 9.6, 1, 0, 2.2], INK);
  for (const [p, a, b] of [[[-8, 0, -9, -8, -6, -13, -3, -8, -3, 0], c[0], c[1]], [[3, 0, 3, -9, 7, -15, 10, -9, 9, 0], c[0], c[1]], [[-5, 1, -5.4, -14, 0, -22, 5.4, -14, 5, 1], c[2], c[3]]]) { cut(g, p, a); cut(g, [(p[0] + p[8]) / 2, p[1], (p[2] + p[6]) / 2 + 0.6, p[7], p[4], p[5], p[6], p[7], p[8], p[9]], b); }
  cut(g, nick(-3, -4, -3, -14, 1.2), c[4]);
  g.restore();
  if (shine > 0) drawGlint(g, x - 2, y - 13, 6.4 * shine, PAPER);
}
const castCrystal = (g, x, y, col) => cut(g, [-6.4, 0, 9, -5, 13, -2, -2, 3], col, x, y);
/* 수정에서 수정으로 튀는 빛. q는 0에서 1 */
function drawRay(g, x0, y0, x1, y1, q) {
  const z = Math.min(1, (1 - q) * 2.2), go = Math.min(1, q * 5), x = x0 + (x1 - x0) * go, y = y0 + (y1 - y0) * go;
  for (const [w, col] of [[8.4, 'rgba(70,16,86,.5)'], [5.8, '#c14fd0'], [2.6, '#ffe9ff']]) cut(g, strip([x0, y0, x, y], w * z), col);
}

/* ---------- 이름 옆과 띠에 붙는 작은 그림 ---------- */
const THINGPIC = {
  boulder: g => { drawWedge(g, -1.6, 7.4, [1, 0]); drawStone(g, -2, 8.6, 8.8, CAVES[0]); },
  ice: g => { cut(g, blob(0, 0.6, 10.2, 11, 0.4, 0.8), INK); cut(g, blob(0, 0, 9.4, 11, 0.4, 0.8), '#f5fdff'); cut(g, blob(0.4, 0.4, 7, 11, 0.4, 0.8), '#7fc4d8'); cut(g, blob(0.6, 1.2, 4.6, 9, 0.2, 0.74), '#2d7d9c'); for (const [a, b, c, d] of [[-8, -3, -3, -1], [6.6, -4.6, 2.6, -2], [5.4, 5.4, 2.4, 2.6]]) cut(g, nick(a, b, c, d, 1.7), '#f5fdff'); },
  keg: g => { g.scale(1.02, 1.02); drawKeg(g, -0.8, 9, CAVES[2], 0.01, 0.4); },
  lamp: g => { g.scale(1.06, 1.06); drawLamp(g, 0, 9.2, true, 0); },
  crystal: g => { g.scale(0.96, 0.96); drawCrystal(g, -0.4, 9.6, false, 0); },
  lode: g => { for (const [x, y, k] of [[-3.8, 2.6, 0.86], [4, 3.4, 0.8], [0, -3.6, 0.92]]) { g.save(); g.translate(x, y); g.scale(k, k); drawGem(g, 'gold'); g.restore(); } drawGlint(g, 5.6, -6.4, 4.4, PAPER); },
};
