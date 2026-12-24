/* 그림. 이미지 파일 없이 전부 코드로 그린다.
   사람, 건물, 나무, 바위는 '가스등의 제국'에서 그림 코드를 가져왔다. 거기서 쓰던 자(16 = 1칸)로 그리고, 밖에서는 칸 단위로 부른다. */
(function (root) {
'use strict';
const { N, E, SEC, T, TREE, HOUSE, WATER, hash, noise } = World;

const U = 16, TAU = Math.PI * 2, INK = 'rgba(40,27,18,.8)', LINE = '#241a12';
const TEAM = [
  { coat: '#35558c', roof: '#46618a', wall: '#b98a5c', flag: '#35558c' },
  { coat: '#a83a2a', roof: '#8c4536', wall: '#a08a72', flag: '#a83a2a' }
];
const IRON = { a: '#7f9dab', b: '#5f7f90' }, GOLD = { a: '#c9a55a', b: '#a98440' };
const rnd = n => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- 도구 (원본 그대로) ---------- */
let g;
function paint(ctx, f) { const old = g; g = ctx; f(); g = old; }
const trace = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); };
const poly = (pts, col) => { trace(pts); g.closePath(); g.fillStyle = col; g.fill(); if (!col.startsWith('rgba')) { g.strokeStyle = INK; g.lineWidth = .8; g.lineJoin = 'round'; g.stroke(); } };
const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const oval = (x, y, rx, ry, col) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); if (col) { g.fillStyle = col; g.fill(); } };
const line = (pts, col, w) => { trace(pts); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
const shade = (h, f) => { const n = parseInt(h.slice(1), 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.min(255, v * f) | 0)})`; };
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const up = (p, h) => [p[0], p[1] - h];
const hatch = pts => {
  g.save(); trace(pts); g.closePath(); g.clip();
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  g.beginPath(); for (let k = x0 - (y1 - y0); k < x1; k += 3.2) { g.moveTo(k, y1); g.lineTo(k + (y1 - y0), y0); }
  g.strokeStyle = 'rgba(40,27,18,.33)'; g.lineWidth = .6; g.stroke(); g.restore();
};
/* 바닥 중심 (cx, cy), 반폭 a(왼쪽 아래 방향) b(오른쪽 아래 방향) */
function corners(cx, cy, a, b) {
  const L = [cx - (a + b) / 2, cy - (a - b) / 4], B = [L[0] + a, L[1] + a / 2], R = [B[0] + b, B[1] - b / 2], P = [L[0] + b, L[1] - b / 2];
  return { L, B, R, T: P };
}
function box(cx, cy, a, b, h, col) {
  const c = corners(cx, cy, a, b), left = [c.L, c.B, up(c.B, h), up(c.L, h)];
  poly(left, shade(col, .82)); if (h > 6) hatch(left);
  poly([c.B, c.R, up(c.R, h), up(c.B, h)], shade(col, 1.08));
  poly([up(c.L, h), up(c.B, h), up(c.R, h), up(c.T, h)], shade(col, 1.25));
  return c;
}
function roof(cx, cy, a, b, h, rh, col, wall, glass) {
  const c = corners(cx, cy, a, b), L = up(c.L, h), B = up(c.B, h), R = up(c.R, h), P = up(c.T, h), top = (p, q) => up(mix(p, q, .5), rh), r1 = top(L, B), r2 = top(P, R);
  poly([P, R, r2], shade(wall, 1)); poly([L, P, r2, r1], shade(col, 1.2)); poly([B, R, r2, r1], shade(col, .9)); poly([L, B, r1], shade(wall, .82));
  if (!glass) return;
  poly([mix(B, r1, .12), mix(R, r2, .12), mix(R, r2, .8), mix(B, r1, .8)], '#a9c3c8');
  for (let i = 1; i < 6; i++) { const t = i / 6, p = mix(B, R, t), q = mix(r1, r2, t); line([mix(p, q, .12), mix(p, q, .8)], 'rgba(40,50,55,.55)', .6); }
}
function wins(c, h, cols, rows, seed, doors) {
  [[c.L, c.B], [c.B, c.R]].forEach(([p, q], f) => {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = (i + .28) / cols, v = u + .42 / cols, y = 5 + j * (h - 6) / rows, hh = Math.min(7, (h - 6) / rows - 3), at = (t, o) => up(mix(p, q, t), o);
      if (hh <= 1 || y + hh > h - 1 || (!f && doors.some(t => y < 13 && v + .025 > t && u - .025 < t + .17))) continue;
      const lit = rnd(seed + f * 9 + i * 3 + j * 7) < .3;
      poly([at(u, y), at(v, y), at(v, y + hh), at(u, y + hh)], lit ? '#ecca78' : '#6a8593');
      if (!lit) poly([at(u, y + hh * .15), at(u + (v - u) * .45, y + hh * .15), at(u + (v - u) * .2, y + hh * .85), at(u, y + hh * .85)], 'rgba(225,238,240,.35)');
      poly([at(u - .015, y - 1.8), at(v + .015, y - 1.8), at(v + .015, y), at(u - .015, y)], '#d9c9a6');
    }
  });
}
function door(c, t) { const at = (u, o) => up(mix(c.L, c.B, u), o); poly([at(t, 0), at(t + .17, 0), at(t + .17, 8), at(t + .085, 11), at(t, 8)], '#3a2519'); }
function chimney(x, y, h) {
  const t = y - h;
  poly([[x - 5, y], [x - 3, t], [x, t], [x, y + 2]], '#7a4033'); poly([[x, y + 2], [x, t], [x + 3, t], [x + 5, y]], '#a25a45');
  g.beginPath(); [.78, .88].forEach(k => { const w = 5 - 2 * k; g.moveTo(x - w, y - h * k); g.quadraticCurveTo(x, y - h * k + 2, x + w, y - h * k); });
  g.strokeStyle = 'rgba(235,214,180,.55)'; g.lineWidth = 1.2; g.stroke();
  rect(x - 4, t - 3, 8, 4, '#4a302a'); oval(x, t - 3, 4, 1.6, '#1c1310');
}
function barrel(x, y) { rect(x - 3, y - 7, 6, 7, '#8b6238'); oval(x, y - 7, 3, 1.4, '#b58a55'); rect(x - 3, y - 4.5, 6, 1, '#3a2a1c'); }
const crate = (x, y) => box(x, y, 6, 6, 5, '#b8945f');
const shadow = (x, y, a) => poly([[x - a, y], [x, y + a / 2], [x + a + 12, y - 1], [x + 10, y - a / 2]], 'rgba(30,25,15,.2)');
/* 바위. 광물 덩어리도 같은 모양에 색만 바꿔 쓴다 */
function rockB(x, y, w, h, col, sd) {
  const r = i => rnd(sd * 7.3 + i * 1.7), P = [[-w / 2, 0], [-w * .4, -h * (.45 + r(1) * .2)], [-w * .16, -h * (.85 + r(2) * .15)], [w * .12, -h * (.7 + r(3) * .25)], [w * .36, -h * (.42 + r(4) * .2)], [w / 2, 0]], M = [w * (.02 + r(5) * .08), -h * .28];
  const fill = (pts, c) => { trace(pts); g.closePath(); g.fillStyle = c; g.fill(); };
  g.save(); g.translate(x, y); g.lineJoin = 'round';
  fill(P, shade(col, .72)); fill([P[0], P[1], P[2], P[3], M, [w * .05, 0]], col); fill([P[1], P[2], P[3], M, [-w * .2, -h * .36]], shade(col, 1.14));
  g.beginPath(); g.moveTo(...P[2]); g.lineTo(...M); g.lineTo(w * .05, 0); g.moveTo(...P[3]); g.lineTo(...M);
  for (let k = 0; k < 3; k++) { const a = w * (.18 + k * .1), b = -h * (.3 - k * .06); g.moveTo(a, b); g.lineTo(a + w * .03, b + h * .18); }
  g.strokeStyle = 'rgba(40,27,18,.45)'; g.lineWidth = .6; g.stroke();
  trace(P); g.closePath(); g.strokeStyle = INK; g.lineWidth = .9; g.stroke(); g.restore();
}

/* ---------- 한 번 그려 두고 도장처럼 찍기 ---------- */
let sharp = 0;
const kept = new Map();
function setScale(px) { if (px !== sharp) { sharp = px; kept.clear(); } }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
/* b는 [왼쪽, 위, 너비, 높이]. edge를 주면 그 두께만큼 잉크 윤곽선을 두른다 */
function cut(key, b, draw, edge) {
  let c = kept.get(key);
  if (c) return c;
  const w = Math.ceil(b[2] * sharp / U), h = Math.ceil(b[3] * sharp / U), k = w / b[2];
  c = canvas(w, h);
  let x = c.getContext('2d'); x.scale(k, h / b[3]); x.translate(-b[0], -b[1]);
  paint(x, draw);
  if (edge) {
    const ink = canvas(w, h), out = canvas(w, h), t = edge * k;
    x = ink.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = LINE; x.fillRect(0, 0, w, h);
    x = out.getContext('2d');
    for (let i = 0; i < 8; i++) x.drawImage(ink, Math.cos(i / 8 * TAU) * t, Math.sin(i / 8 * TAU) * t);
    x.drawImage(c, 0, 0); c = out;
  }
  kept.set(key, c);
  return c;
}
const put = (ctx, x, y, key, b, draw, edge) => ctx.drawImage(cut(key, b, draw, edge), x + b[0] / U, y + b[1] / U, b[2] / U, b[3] / U);
/* 움직이는 것은 매번 그린다. 이 안에서는 원본의 자로 잰다 */
function live(ctx, x, y, f) { ctx.save(); ctx.translate(x, y); ctx.scale(1 / U, 1 / U); paint(ctx, f); ctx.restore(); }

/* ---------- 광부. 병사 그림(soldierRaw)의 몸에 일꾼 옷을 입혔다 ---------- */
const lumps = (list, c) => list.forEach(([x, y, r], i) => poly([[x - r, y + r * .5], [x - r * .7, y - r * .6], [x + r * .1, y - r], [x + r * .9, y - r * .3], [x + r * .8, y + r * .7]], i % 2 ? c.b : c.a));
function pick(x, y, turn, len) {
  g.save(); g.translate(x, y); g.rotate(turn); g.lineCap = 'round';
  line([[0, 0], [len, 0]], '#6b4a2a', 1.5);
  g.beginPath(); g.moveTo(len - 2.4, -5.6); g.quadraticCurveTo(len + 1.8, 0, len - 2.4, 5.6); g.strokeStyle = '#aab0b2'; g.lineWidth = 2; g.stroke();
  g.restore();
}
function arm(x, y, x2, y2, col) { g.lineCap = 'butt'; line([[x, y], [x2, y2]], col, 2.6); g.lineCap = 'round'; dot(x2, y2, 1.4, '#f1c9a5'); }
function miner(team, pose, k) {
  const col = TEAM[team].coat, dark = shade(col, .8), going = pose !== 'mine' && pose !== 'idle', s = going ? Math.sin(k / 8 * TAU) : 0;
  g.save(); g.scale(.56, .56);
  for (const d of [1, -1]) {
    const x = (d > 0 ? .4 : -3) + s * d * 1.7, lift = Math.max(0, s * d) * 1.6;
    rect(x, -9, 2.6, 9 - lift, '#4d4438'); rect(x - .4, -1.4 - lift, 3.4, 1.8, '#1d1712');
  }
  g.translate(0, -Math.abs(s) * .8);
  if (pose === 'mine') { g.translate(0, -7); g.rotate(-.12 + k * .035); g.translate(0, 7); }
  if (pose === 'walk') pick(4.6, -9, -1.36, 19);
  rect(-4, -19, 8, 11.4, col); rect(1.6, -19, 2.4, 11.4, dark);
  rect(-2.7, -19, 1.1, 9.4, '#e6dcc2'); rect(1.7, -19, 1.1, 9.4, '#e6dcc2'); rect(-4, -10, 8, 1.6, '#3a2a1c');
  dot(0, -22, 3.1, '#f1c9a5');
  g.fillStyle = '#5a4630'; g.beginPath(); g.arc(0, -24, 3.5, Math.PI, 0); g.fill(); rect(-4.7, -24.5, 9.4, 1.5, '#453420');
  dot(1.5, -26, 1.25, '#f2d27c');
  if (pose === 'mine') {
    const a = -2 + k * .23;
    pick(2.6 + Math.cos(a) * 5, -16 + Math.sin(a) * 5, a, 14);
    arm(2.6, -16.5, 2.6 + Math.cos(a) * 7.6, -16 + Math.sin(a) * 7.6, dark);
  } else if (pose === 'iron') {
    lumps([[-2.6, -16.4, 2.3], [.4, -17.2, 2.5], [3, -16.2, 2.1]], IRON);
    poly([[-5, -15.6], [5, -15.6], [4.2, -10.2], [-4.2, -10.2]], '#8b6a45'); line([[-4.6, -13], [4.6, -13]], 'rgba(40,27,18,.5)', .7);
    arm(-4.6, -18, -5.2, -12.4, col); arm(4.6, -18, 5.2, -12.4, dark);
  } else if (pose === 'gold') {
    lumps([[11, -12.4, 2.8], [17.4, -12.2, 2.6], [14.2, -14, 3.2]], GOLD);
    poly([[7.6, -11.8], [20.6, -11.8], [17.8, -5.4], [10.6, -5.4]], '#8b6a45'); line([[8.8, -8.8], [19.2, -8.8]], 'rgba(40,27,18,.5)', .7);
    line([[11.6, -5.4], [10.4, -.4]], '#4a331f', 1.4); line([[8, -11], [4.6, -10.2]], '#4a331f', 1.4);
    dot(18.6, -2.7, 2.9, '#4a331f'); dot(18.6, -2.7, 1.5, '#8b6a45');
    arm(3, -17.4, 5, -10.4, dark);
  } else if (pose === 'idle') {
    pick(6.2, -14, Math.PI / 2, 12.4); arm(3.6, -18, 6, -13, dark); arm(-4.4, -18, -4.9, -11.6, col);
  } else { arm(3.6, -18, 5, -10.4, dark); arm(-4.4, -18, -4.7 - s * .8, -11.6, col); }
  g.restore();
}
const FRAMES = { mine: 12, idle: 1 };
/* o: team, pose(walk | mine | iron | gold | idle), k 동작 번호, face(1 | -1) */
function unit(ctx, x, y, o) {
  const n = FRAMES[o.pose] || 8, k = Math.max(0, Math.min(n - 1, Math.floor(o.k) % n)), b = [-9, -22, 23, 25];
  live(ctx, x, y, () => oval(.6, .4, 4.6, 1.9, 'rgba(50,40,20,.26)'));
  ctx.save(); ctx.translate(x, y); if (o.face < 0) ctx.scale(-1, 1);
  put(ctx, 0, 0, 'm' + o.team + o.pose + k, b, () => miner(o.team, o.pose, k), .5);
  ctx.restore();
}

/* ---------- 건물 ---------- */
function flagPole(x, y, h, col, t) {
  rect(x - .7, y - h, 1.4, h, '#4a3320'); dot(x, y - h, 1.2, '#c9a24a');
  const at = i => Math.sin(t * 3.2 - i * 1.1) * .22 * i;
  g.beginPath(); g.moveTo(x + .7, y - h + 1); for (let i = 1; i <= 5; i++) g.lineTo(x + .7 + i * 3.2, y - h + 1 + at(i));
  for (let i = 5; i >= 0; i--) g.lineTo(x + .7 + i * 3.2, y - h + 11 + at(i)); g.closePath();
  g.fillStyle = col; g.fill(); g.strokeStyle = LINE; g.lineWidth = .8; g.lineJoin = 'round'; g.stroke();
  poly([[x + 5, y - h + 6 + at(2)], [x + 8.5, y - h + 2.8 + at(3)], [x + 12, y - h + 6 + at(4)], [x + 8.5, y - h + 9.2 + at(3)]], '#efe6d0');
}
function puffs(x, y, seed, t, n, dark) {
  for (let i = 0; i < n; i++) {
    const q = (t * .2 + i / n + rnd(seed)) % 1, r = 3 + q * 12;
    g.globalAlpha = .55 * (1 - q); g.drawImage(cut('puff' + dark, [-16, -16, 32, 32], () => {
      const c = dark ? '112,102,96' : '236,230,218', p = g.createRadialGradient(0, 0, 0, 0, 0, 16);
      p.addColorStop(0, `rgba(${c},1)`); p.addColorStop(.6, `rgba(${c},.7)`); p.addColorStop(1, `rgba(${c},0)`); rect(-16, -16, 32, 32, p);
    }), x + q * 8 + q * q * 20 + Math.sin(q * 9 + seed) * 3 - r, y - q * 42 - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
}
/* 기지. 원본의 기계 공장(engine)에 우리 편 색 지붕과 깃발을 달았다 */
function works(c) {
  shadow(0, 0, 27); chimney(-18, -10, 55);
  const b = box(0, 0, 33, 22, 23, c.wall);
  wins(b, 23, 4, 1, 3, [.04]); door(b, .04);
  for (let i = -1; i < 2; i++) roof(i * 11, i * 5.5, 11, 22, 23, 10, c.roof, c.wall, 1);
  chimney(22, -4, 43); crate(-10, 15); crate(-3, 18); barrel(26, 8);
}
function gear(t) {
  const c = corners(0, 0, 33, 22), p = up(mix(c.B, c.R, .5), 11);
  g.save(); g.transform(1, -.5, 0, 1, p[0], p[1]); g.beginPath(); g.arc(0, 0, 5, 0, 7);
  for (let i = 0; i < 6; i++) { const a = t + i * 1.047; g.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); g.lineTo(Math.cos(a) * 8, Math.sin(a) * 8); }
  g.strokeStyle = '#3a2a18'; g.lineWidth = 2; g.stroke(); g.restore();
}
function base(ctx, x, y, team, o) {
  const c = TEAM[team], b = o.bounce || 0;
  ctx.save(); ctx.translate(x, y + .9); ctx.scale(1 + b * .03, 1 - b * .05);
  put(ctx, 0, -.9, 'base' + team, [-36, -72, 80, 98], () => works(c));
  live(ctx, 0, -.9, () => { gear(o.busy ? o.time * 1.5 : 0); puffs(-18, -72, 3, o.time, 3, 1); puffs(22, -54, 6, o.time, 3, 1); flagPole(35, 6, 42, c.flag, o.time); });
  ctx.restore();
}
/* 금광. 원본의 탄광(mine)에 금 덩어리를 쌓았다 */
const NUGGETS = [[-20, 11, 12, 14], [-9, 15, 14, 16], [4, 14, 13, 13], [15, 12, 15, 17], [25, 7, 11, 11], [-29, 5, 10, 10], [-2, 20, 9, 8], [11, 19, 8, 8], [-15, 18, 8, 7], [21, 16, 7, 7]];
function pit(ctx, x, y, left, o) {
  const n = Math.ceil(left * NUGGETS.length);
  put(ctx, x, y, 'pit' + n, [-38, -56, 82, 84], () => {
    shadow(0, 2, 28);
    poly([[-30, 2], [-12, -22], [3, -10], [7, 11], [-8, 11]], '#6d6459'); poly([[-12, -22], [3, -10], [7, 11]], '#847a6c');
    g.lineCap = 'butt'; g.lineJoin = 'miter';
    line([[0, 8], [11, -40], [25, 2]], '#4a2f1d', 3.5); line([[5, -13], [20, -16]], '#4a2f1d', 3.5); line([[5, -13], [18, -2]], '#4a2f1d', 3.5);
    poly([[-17, 9], [-11, -5], [-2, 12]], '#161110');
    [[-31, 6, 9, 6], [30, 8, 9, 6], [17, 4, 8, 6]].forEach(([a, b, w, h], i) => rockB(a, b, w, h, '#8f8674', i + 4));
    NUGGETS.slice(0, n).slice().sort((p, q) => p[1] - q[1]).forEach(([a, b, w, h], i) => rockB(a, b, w, h, GOLD.a, i * 3 + 1));
  });
  live(ctx, x, y, () => {
    g.beginPath(); g.arc(11, -42, 8, 0, 7);
    for (let i = 0; i < 3; i++) { const a = o.turn + i * Math.PI / 3; g.moveTo(11 - Math.cos(a) * 8, -42 - Math.sin(a) * 8); g.lineTo(11 + Math.cos(a) * 8, -42 + Math.sin(a) * 8); }
    g.strokeStyle = '#2b1d14'; g.lineWidth = 2.5; g.stroke();
  });
}
/* 본진 광물 */
const CHUNKS = [[1, -2, 11, 17], [-6, 1, 9, 11], [7, 2, 9, 12], [0, 5, 8, 7], [-3, -4, 6, 9]];
function ore(ctx, x, y, left) {
  const n = left > 0 ? Math.max(1, Math.ceil(left * CHUNKS.length)) : 0;
  put(ctx, x, y, 'ore' + n, [-14, -24, 30, 34], () => {
    oval(2, 3, 12, 4.6, 'rgba(50,40,20,.2)');
    [[-10, 4, 7, 4], [10, 6, 7, 4], [3, 8, 6, 3]].forEach(([a, b, w, h], i) => rockB(a, b, w, h, '#a39780', i));
    CHUNKS.slice(0, n).sort((p, q) => p[1] - q[1]).forEach(([a, b, w, h], i) => rockB(a, b, w, h, IRON.a, i * 5 + 2));
  });
}
/* 마을 집. 원본의 노동자 주택(home) */
const WALLS = ['#d9c49a', '#c08a74', '#ddd0ac'], TOPS = ['#7d5444', '#565f70', '#7a6248'];
function house(ctx, x, y, kind, v, time) {
  const wall = WALLS[v % 3], top = TOPS[(v >> 2) % 3], row = kind === 'row';
  put(ctx, x, y, 'house' + kind + v % 3 + (v >> 2) % 3, [-34, -44, 78, 62], () => {
    if (row) {
      shadow(0, 0, 23); const c = box(0, -1, 36, 15, 15, wall);
      wins(c, 15, 5, 1, v, [.096, .432, .768]); [.1, .43, .77].forEach(t => door(c, t)); roof(0, -1, 37, 16, 15, 10, top, wall);
      [-11, 15].forEach(o => box(o - 2, -1 + o * .45 - 22, 3.5, 3.5, 7, '#8d5444'));
    } else {
      shadow(0, 0, 13); const c = box(0, 0, 21, 16, 14, wall);
      wins(c, 14, 2, 1, v, [.35]); door(c, .35); roof(0, 0, 22, 17, 14, 11, top, wall); box(-4, -21, 3.5, 3.5, 8, '#8d5444');
    }
  });
  live(ctx, x, y, () => row ? puffs(-13, -36, v, time, 3, 0) : puffs(-4, -31, v, time, 3, 0));
}

/* 광부를 보낸 곳에 꽂는 작은 깃대 */
function mark(ctx, x, y, t) {
  live(ctx, x, y, () => {
    oval(0, 0, 6, 2.6, 'rgba(239,230,208,.28)'); rect(-.7, -19, 1.4, 19, '#a5845a');
    poly([[.7, -19], [11 + Math.sin(t * 5) * .8, -15.4 + Math.cos(t * 5) * .5], [.7, -11.6]], '#dcb65c');
  });
}

/* ---------- 나무와 바위 ---------- */
function treeRaw(r, v) {
  const kind = v < .24 ? 'fir' : v < .36 ? 'poplar' : 'oak', h = r * (kind === 'oak' ? 1.5 : 1.9);
  oval(4, 1, r * 1.05, r * .38, 'rgba(50,40,20,.2)');
  if (kind === 'fir') { rect(-1, -4, 2, 5, '#4a331f'); for (let i = 0; i < 3; i++) { const w = r * (1 - i * .22), b = -3 - i * r * .55; poly([[-w, b], [0, b - r * 1.05], [w, b]], '#566b4b'); } return; }
  g.lineCap = 'round'; g.strokeStyle = '#4a331f'; g.lineWidth = 2; g.beginPath();
  g.moveTo(0, 0); g.lineTo(0, -h * .8); g.moveTo(0, -h * .4); g.lineTo(-r * .45, -h * .85); g.moveTo(0, -h * .5); g.lineTo(r * .45, -h * .9); g.stroke(); g.lineCap = 'butt';
  const cy = -h, rx = kind === 'poplar' ? r * .55 : r, ry = kind === 'poplar' ? r * 1.35 : r * .82, n = 9;
  const crown = () => {
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU, k = .82 + rnd(i % n + v * 50) * .3, x = Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k, m = a - Math.PI / n;
      if (i) g.quadraticCurveTo(Math.cos(m) * rx * 1.22, cy + Math.sin(m) * ry * 1.22, x, y); else g.moveTo(x, y);
    }
  };
  crown(); g.fillStyle = '#6b8150'; g.fill(); g.save(); g.clip(); oval(-rx * .35, cy - ry * .4, rx * .8, ry * .65, '#849a62'); g.restore();
  crown(); g.strokeStyle = 'rgba(40,35,18,.65)'; g.lineWidth = .8; g.stroke();
  g.beginPath(); for (let i = 0; i < 3; i++) { const x = (rnd(i + v * 13) - .4) * rx, y = cy + rnd(i + v * 29) * ry * .55; g.moveTo(x - 2, y); g.quadraticCurveTo(x, y + 2, x + 2.5, y - .5); }
  g.strokeStyle = 'rgba(40,35,18,.35)'; g.stroke();
}
function tree(ctx, x, y, a, b) {
  const v = Math.floor(a * 14) / 14, r = 8 + Math.floor(b * 4) * 1.2, w = r * 2.85 + 4;
  put(ctx, x, y, 'tree' + v + '|' + r, [-r * 1.35, -r * 3.7, w, r * 4.2], () => treeRaw(r, v));
}
function rock(ctx, x, y, a, b) {
  const v = Math.floor(a * 6), s = 12 + Math.floor(b * 3) * 4;
  put(ctx, x, y, 'rock' + v + '|' + s, [-s * .8, -s, s * 1.7, s * 1.3], () => { oval(s * .1, 1, s * .6, s * .2, 'rgba(50,40,20,.22)'); rockB(0, 3, s, s * .72, '#a39780', v + 1); });
}

/* ---------- 땅 ---------- */
/* 온 지도의 바탕색을 작게 한 장 칠해 두고 화면마다 늘려 쓴다 */
let tint = null;
function makeTint() {
  const K = 3, S = N * K, im = new ImageData(S, S), near = (x, y, p, rx, ry) => Math.max(0, 1 - Math.hypot((x - p.x) / rx, (y - p.y) / ry));
  const wood = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) n += T[World.cell(x + i, y + j)] === TREE ? 1 : 0;
    wood[y * N + x] = n / 9;
  }
  const C = { lo: [178, 186, 140], hi: [197, 202, 158], dry: [207, 197, 153], wood: [153, 165, 119], dust: [211, 196, 158] };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i + .5) / K - .5, y = (j + .5) / K - .5, n = noise(x / 8, y / 8, 21) * .65 + noise(x / 2.4, y / 2.4, 22) * .35;
    const ground = Math.max(...World.BASES.map(b => near(x, y, b, 5.6, 4.4)), ...World.ORES.map(b => near(x, y, b, 2.2, 1.8)), near(x, y, World.GOLD, 6.4, 5) * 1.15, ...World.VILLAGES.map(b => near(x, y, b, 7, 5) * .5));
    const d = Math.max(0, noise(x / 11, y / 11, 23) - .55) * 2, k = Math.min(1, ground * 1.9), o = (j * S + i) * 4;
    for (let c = 0; c < 3; c++) {
      let v = C.lo[c] + (C.hi[c] - C.lo[c]) * n;
      v += (C.dry[c] - v) * d; v += (C.wood[c] - v) * wood[World.cell(x, y)] * .8; v += (C.dust[c] - v) * k;
      im.data[o + c] = v;
    }
    im.data[o + 3] = 255;
  }
  tint = canvas(S, S); tint.getContext('2d').putImageData(im, 0, 0);
}
const ROAD = World.ROADS.map(r => r.map(([x, y]) => [x * U, y * U]));
/* 큰길이 강을 건너는 자리와 방향 */
const BRIDGES = [0, World.ROADS.length / 2].map((r, i) => {
  const road = World.ROADS[r], gap = p => Math.abs(p[1] - World.RIVERS[i](p[0]));
  let k = 1; road.forEach((p, j) => { if (j && j < road.length - 1 && gap(p) < gap(road[k])) k = j; });
  return { x: road[k][0] * U, y: road[k][1] * U, a: Math.atan2(road[k + 1][1] - road[k - 1][1], road[k + 1][0] - road[k - 1][0]) };
});
function river(f, x0, x1) {
  const H = World.HALF * U, edge = o => { const p = []; for (let x = x0 - 8; x <= x1 + 8; x += 4) p.push([x, f(x / U) * U + o]); return p; };
  const band = (a, b, col) => { trace(edge(a).concat(edge(b).reverse())); g.closePath(); g.fillStyle = col; g.fill(); };
  band(-H - 2.4, H + 2.4, 'rgba(214,203,164,.7)'); band(-H, H, '#a9bfb9');
  band(-H, -H + 3.6, 'rgba(82,69,47,.34)'); band(-H + 3.6, -H + 4.8, 'rgba(238,226,191,.5)'); band(H - 3.6, H, 'rgba(227,220,184,.5)');
  g.beginPath();
  for (let x = Math.floor(x0 / 13) * 13; x < x1; x += 13) { const y = f(x / U) * U + (rnd(x * 2.3) - .5) * (H * 2 - 14); g.moveTo(x, y); g.lineTo(x + 7, y + 1); }
  g.strokeStyle = 'rgba(243,243,222,.45)'; g.lineWidth = .8; g.stroke();
  line(edge(-H), 'rgba(65,56,40,.5)', .8); line(edge(H), 'rgba(65,56,40,.4)', .8);
  for (const c of World.FORDS) for (let i = 0; i < 11; i++) {
    const x = (World.RIVERS[0] === f ? c : E - c) * U + (i % 3 - 1) * 11 + (rnd(i + c) - .5) * 5, y = f(x / U) * U - H + 3 + i * (H * 2 - 6) / 10;
    oval(x, y, 5, 2.7, '#c3baa4'); g.strokeStyle = 'rgba(65,56,40,.6)'; g.lineWidth = .7; g.stroke();
  }
}
function bridge(b) {
  const L = World.HALF * U + 11, w = 12.5;
  g.save(); g.translate(b.x, b.y); g.rotate(b.a);
  rect(-L + 3, -w + 3, L * 2, w * 2, 'rgba(40,35,25,.25)'); rect(-L, -w, L * 2, w * 2, '#94724c');
  for (let x = -L; x < L; x += 3.4) line([[x, -w], [x, w]], 'rgba(60,40,20,.45)', .7);
  for (const y of [-w, w]) { line([[-L - 2, y], [L + 2, y]], '#5a3f28', 2.2); for (let x = -L; x <= L; x += L / 2) dot(x, y, 1.9, '#5a3f28'); }
  g.restore();
}
function field(p, s) {
  const x = p.x * U, y = p.y * U, a = 44, D = [[x - a, y], [x, y + a / 2], [x + a, y], [x, y - a / 2]];
  g.save(); trace(D); g.closePath(); g.fillStyle = s % 2 ? '#c9bd84' : '#bfc48c'; g.fill(); g.clip();
  for (let i = -8; i < 9; i++) line([[x - a + i * 6 + 24, y + i * 3 - 24], [x + a + i * 6 - 24 + 24, y + i * 3 + 20 - 24 + 24]], s % 2 ? 'rgba(134,112,62,.45)' : 'rgba(96,104,56,.4)', 1.6);
  g.restore(); trace(D); g.closePath(); g.strokeStyle = 'rgba(70,55,30,.4)'; g.lineWidth = .8; g.stroke();
}
/* 한 화면 몫의 땅. ctx는 (0, 0)칸이 원점이고 1이 한 칸이다. pad만큼 넘치게 칠해 이음매를 없앤다 */
function ground(ctx, sx, sy, pad) {
  if (!tint) makeTint();
  const x0 = sx * SEC - .5 - pad, y0 = sy * SEC - .5 - pad, w = SEC + pad * 2, K = tint.width / N;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tint, (x0 + .5) * K, (y0 + .5) * K, w * K, w * K, x0, y0, w, w);
  live(ctx, 0, 0, () => {
    const X = x0 * U, Y = y0 * U, W = w * U, tw = 36, th = 18;
    /* 원본처럼 마름모 결을 옅게 깐다 */
    for (let r = Math.floor(Y / th) * 2 - 1; r * th / 2 < Y + W + th; r++) for (let q = Math.floor(X / tw) - 1; q * tw < X + W + tw; q++) {
      const cx = q * tw + (r & 1 ? tw / 2 : 0), cy = r * th / 2, n = hash(q, r, 31);
      trace([[cx, cy - th / 2], [cx + tw / 2, cy], [cx, cy + th / 2], [cx - tw / 2, cy]]); g.fillStyle = n < .5 ? `rgba(40,35,10,${(.05 * (.5 - n)).toFixed(3)})` : `rgba(255,250,230,${(.2 * (n - .5)).toFixed(3)})`; g.fill();
    }
    World.FIELDS.forEach(field);
    World.RIVERS.forEach(f => river(f, X, X + W));
    g.lineCap = g.lineJoin = 'round';
    for (const [col, wide] of [['rgba(92,74,46,.6)', 19], ['#d8caa6', 17.4], ['rgba(168,144,102,.55)', 9.4], ['#d8caa6', 7.8]]) for (const r of ROAD) line(r, col, wide);
    g.lineCap = 'butt';
    BRIDGES.forEach(bridge);
    for (let y = Math.max(0, sy * SEC - 1); y <= Math.min(E, sy * SEC + SEC); y++) for (let x = Math.max(0, sx * SEC - 1); x <= Math.min(E, sx * SEC + SEC); x++) {
      const c = y * N + x, n = hash(x, y, 41);
      if (World.roadD[c] < 1 || T[c] === WATER || T[c] === HOUSE || World.RIVERS.some(f => Math.abs(y - f(x)) < 1.8)) continue;
      const px = (x + hash(x, y, 42) - .5) * U, py = (y + hash(x, y, 43) - .5) * U;
      if (n < .34) { g.fillStyle = 'rgba(66,66,34,.42)'; for (let i = 0; i < 3; i++) g.fillRect(px + i * 3.2 - 3, py - (i === 1 ? 1.2 : 0), 1, 3); }
      else if (n < .38) { oval(px, py, 2, 1.3, '#b9ae96'); g.strokeStyle = 'rgba(65,56,40,.5)'; g.lineWidth = .6; g.stroke(); }
    }
  });
}

/* ---------- 버튼과 표시에 쓰는 그림 ---------- */
function icon(ctx, name, px) {
  const old = sharp; sharp = px * .7;
  ctx.save();
  if (name === 'ore') { ctx.translate(px * .47, px * .74); ctx.scale(px * .56, px * .56); live(ctx, 0, 0, () => CHUNKS.slice(0, 4).sort((p, q) => p[1] - q[1]).forEach(([a, b, w, h], i) => rockB(a, b, w, h, IRON.a, i * 5 + 2))); }
  else {
    const c = canvas(px, px), k = c.getContext('2d'), head = name === 'cap', z = head ? px * 1.7 : px * .84;
    k.translate(px * (head ? .5 : .4), px * (head ? 1.72 : .95)); k.scale(z, z); live(k, 0, 0, () => miner(0, head ? 'bare' : 'walk', 0));
    const ink = canvas(px, px), i = ink.getContext('2d'); i.drawImage(c, 0, 0); i.globalCompositeOperation = 'source-in'; i.fillStyle = LINE; i.fillRect(0, 0, px, px);
    for (let a = 0; a < 16; a++) ctx.drawImage(ink, Math.cos(a / 16 * TAU) * px * .022, Math.sin(a / 16 * TAU) * px * .022);
    ctx.drawImage(c, 0, 0);
  }
  ctx.restore(); sharp = old;
}

root.Art = { TEAM, IRON, GOLD, setScale, unit, base, pit, ore, house, mark, tree, rock, ground, icon };
})(self);
