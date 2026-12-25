/* 그림. 이미지 파일 없이 전부 코드로 그린다.
   사람, 건물, 나무, 바위는 '가스등의 제국'에서 그림 코드를 가져왔다. 거기서 쓰던 자(16 = 1칸)로 그리고, 밖에서는 칸 단위로 부른다. */
(function (root) {
'use strict';
const { N, E, SEC, T, TREE, HOUSE, WATER, hash, noise } = World;

const U = 16, TAU = Math.PI * 2, INK = 'rgba(40,27,18,.8)', LINE = '#241a12';
/* coat 옷, roof 지붕, wall 기지 벽, steel 철모와 대포 방패와 전차 */
const TEAM = [
  { coat: '#35558c', roof: '#46618a', wall: '#b98a5c', flag: '#35558c', steel: '#667590' },
  { coat: '#a83a2a', roof: '#7c4034', wall: '#83766c', flag: '#a83a2a', steel: '#935f50' }
];
/* 캐낸 덩이의 색. 철광석은 푸른 잿빛, 석탄은 검은빛, 금은 노란빛이다 */
const STUFF = { iron: { a: '#a3b4bd', b: '#73858f' }, coal: { a: '#5d6068', b: '#45474e' }, gold: { a: '#c9a55a', b: '#a98440' }, dirt: { a: '#9a7a4e', b: '#7a5f3c' } };
const rnd = n => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- 도구 (원본 그대로) ---------- */
let g;
function paint(ctx, f) { const old = g; g = ctx; f(); g = old; }
/* 테두리를 뜨는 동안에는 그림자처럼 비치는 칠을 건너뛴다. 안 그러면 그림자에도 검은 줄이 둘린다 */
let inking = false;
const faint = col => inking && col.startsWith('rgba');
const trace = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); };
const poly = (pts, col) => { if (faint(col)) return; trace(pts); g.closePath(); g.fillStyle = col; g.fill(); if (!col.startsWith('rgba')) { g.strokeStyle = INK; g.lineWidth = .8; g.lineJoin = 'round'; g.stroke(); } };
const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const oval = (x, y, rx, ry, col) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); if (col && !faint(col)) { g.fillStyle = col; g.fill(); } };
const line = (pts, col, w) => { if (faint(col)) return; trace(pts); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
const fillIn = (pts, col) => { if (faint(col)) return; trace(pts); g.closePath(); g.fillStyle = col; g.fill(); };
/* 기둥, 난간, 줄처럼 홀로 서는 가는 것. [점들, 빛깔, 굵기]를 모아서 검은 줄을 먼저 다 긋고 빛깔을 얹어야 이음매에서 테두리가 끊기지 않는다.
   매번 그리는 것은 바깥 테두리를 따로 못 두르므로 e를 두 배로 준다 */
function frame(list, e = .9) { g.lineCap = g.lineJoin = 'round'; for (const [p, , w] of list) line(p, LINE, w + e); for (const [p, col, w] of list) line(p, col, w); }
const LIVE = 1.7;
const rgb = c => { if (c[0] !== '#') return c.match(/\d+/g).map(Number); const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const shade = (c, f) => `rgb(${rgb(c).map(v => Math.min(255, v * f) | 0)})`;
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
  if (a > 9.5 && b > 9.5 && h > 6) sill(c, col);
  return c;
}
/* 벽 밑을 두른 돌단. 벽이 흙에서 바로 솟으면 종이를 세워 둔 것처럼 보인다 */
function sill(c, col, h = 2.4) {
  const [r, q, b] = rgb(col).map((v, i) => Math.round(v * .45 + [112, 104, 90][i] * .55)), s = `rgb(${r},${q},${b})`;
  fillIn([c.L, c.B, up(c.B, h), up(c.L, h)], shade(s, .68)); fillIn([c.B, c.R, up(c.R, h), up(c.B, h)], shade(s, 1));
  g.lineJoin = 'round'; line([up(c.L, h), up(c.B, h), up(c.R, h)], INK, .6); line([up(c.L, h), c.L, c.B, c.R, up(c.R, h)], INK, .8); line([c.B, up(c.B, h)], INK, .7);
}
/* 문 앞의 디딤돌 */
function doorstep(p, q, d = 2.8) {
  const o = v => [v[0] - d, v[1] + d / 2], [a, b] = [o(p), o(q)];
  fillIn([a, b, up(b, 1.1), up(a, 1.1)], '#857a65'); fillIn([b, q, up(q, 1.1), up(b, 1.1)], '#a89c83'); fillIn([a, b, q, p].map(v => up(v, 1.1)), '#c3b79c');
  trace([up(p, 1.1), up(a, 1.1), a, b, q, up(q, 1.1)]); g.closePath(); g.strokeStyle = INK; g.lineWidth = .7; g.lineJoin = 'round'; g.stroke(); line([up(a, 1.1), up(b, 1.1), up(q, 1.1)], INK, .5);
}
/* 벽 밑에 돋은 풀. 벽과 땅이 만나는 선을 군데군데 덮는다. t는 왼쪽 벽을 따라 0~1, 오른쪽 벽을 따라 1~2 */
function weeds(c, list) {
  if (inking) return;
  list.forEach((t, i) => {
    const [x, y] = t < 1 ? mix(c.L, c.B, t) : mix(c.B, c.R, t - 1);
    for (const [d, h, a] of [[-1.7, 2.3, -.8], [1.8, 2.6, .9], [0, 3.6, .2]]) { trace([[x + d - .8, y + 1], [x + d + a, y + 1 - h], [x + d + .8, y + 1]]); g.closePath(); g.fillStyle = i % 2 ? '#7f8f55' : '#71814a'; g.fill(); g.strokeStyle = 'rgba(40,35,18,.6)'; g.lineWidth = .5; g.lineJoin = 'round'; g.stroke(); }
  });
}
/* 수레가 드나든 자국. 큰 문 앞에 두 줄로 난다 */
const ruts = (p, q, d = 11) => { if (inking) return; g.lineCap = 'round'; for (const t of [.24, .76]) { const [x, y] = mix(p, q, t); line([[x - 1, y + .5], [x - d * .6, y + d * .3], [x - d, y + d * .5 + 1]], 'rgba(92,70,40,.3)', 1.7); } };
function roof(cx, cy, a, b, h, rh, col, wall, glass) {
  const c = corners(cx, cy, a, b), L = up(c.L, h), B = up(c.B, h), R = up(c.R, h), P = up(c.T, h), top = (p, q) => up(mix(p, q, .5), rh), r1 = top(L, B), r2 = top(P, R);
  /* 처마가 벽에 드리운 그늘 */
  fillIn([mix(B, R, .03), mix(B, R, .97), up(mix(B, R, .97), -2.4), up(mix(B, R, .03), -2.4)], 'rgba(34,22,14,.34)');
  poly([P, R, r2], shade(wall, 1)); poly([L, P, r2, r1], shade(col, 1.2)); poly([B, R, r2, r1], shade(col, .9)); poly([L, B, r1], shade(wall, .82));
  fillIn([mix(L, B, .02), r1, mix(B, L, .02), up(mix(B, L, .02), -2), up(r1, -2.4), up(mix(L, B, .02), -2)], 'rgba(34,22,14,.24)');
  if (!glass) return;
  poly([mix(B, r1, .12), mix(R, r2, .12), mix(R, r2, .8), mix(B, r1, .8)], '#a9c3c8');
  for (let i = 1; i < 6; i++) { const t = i / 6, p = mix(B, R, t), q = mix(r1, r2, t); line([mix(p, q, .12), mix(p, q, .8)], 'rgba(40,50,55,.55)', .6); }
}
/* cols는 벽 하나에 나는 창의 수. 두 벽이 다르면 [왼쪽, 오른쪽]으로 준다. bare는 오른쪽 벽에서 이 높이 아래로는 창을 내지 않는다는 뜻이다 */
function wins(c, h, wide, rows, seed, doors, glow = .3, bare = 0) {
  [[c.L, c.B], [c.B, c.R]].forEach(([p, q], f) => {
    const cols = wide.length ? wide[f] : wide;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = (i + .28) / cols, v = u + .42 / cols, y = 5 + j * (h - 6) / rows, hh = Math.min(7, (h - 6) / rows - 3), at = (t, o) => up(mix(p, q, t), o);
      if (hh <= 1 || y + hh > h - 1 || (f && y < bare) || (!f && doors.some(t => y < 13 && v + .025 > t && u - .025 < t + .17))) continue;
      const lit = rnd(seed + f * 9 + i * 3 + j * 7) < glow;
      poly([at(u, y), at(v, y), at(v, y + hh), at(u, y + hh)], lit ? '#ecca78' : '#6a8593');
      if (!lit) poly([at(u, y + hh * .15), at(u + (v - u) * .45, y + hh * .15), at(u + (v - u) * .2, y + hh * .85), at(u, y + hh * .85)], 'rgba(225,238,240,.35)');
      poly([at(u - .015, y - 1.8), at(v + .015, y - 1.8), at(v + .015, y), at(u - .015, y)], '#d9c9a6');
    }
  });
}
function door(c, t, col) { const at = (u, o) => up(mix(c.L, c.B, u), o), k = 1.1 / (c.B[0] - c.L[0]); doorstep(at(t - k, 0), at(t + .17 + k, 0)); poly([at(t, 1.1), at(t + .17, 1.1), at(t + .17, 8), at(t + .085, 11), at(t, 8)], col || '#3a2519'); }
function chimney(x, y, h) {
  const t = y - h;
  poly([[x - 5, y], [x - 3, t], [x, t], [x, y + 2]], '#7a4033'); poly([[x, y + 2], [x, t], [x + 3, t], [x + 5, y]], '#a25a45');
  g.beginPath(); [.78, .88].forEach(k => { const w = 5 - 2 * k; g.moveTo(x - w, y - h * k); g.quadraticCurveTo(x, y - h * k + 2, x + w, y - h * k); });
  g.strokeStyle = 'rgba(235,214,180,.55)'; g.lineWidth = 1.2; g.stroke();
  g.beginPath(); g.moveTo(x - 4, t - 3); g.lineTo(x - 4, t); g.quadraticCurveTo(x, t + 2.6, x + 4, t); g.lineTo(x + 4, t - 3); g.closePath(); g.fillStyle = '#5a3a30'; g.fill(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke();
  oval(x, t - 3, 4, 1.7, '#1c1310'); g.stroke();
}
function barrel(x, y) {
  const skin = () => { g.beginPath(); g.moveTo(x - 2.8, y - 7); g.quadraticCurveTo(x - 3.9, y - 3.5, x - 2.8, y); g.quadraticCurveTo(x, y + 1.8, x + 2.8, y); g.quadraticCurveTo(x + 3.9, y - 3.5, x + 2.8, y - 7); g.closePath(); };
  skin(); g.fillStyle = '#8b6238'; g.fill(); g.save(); g.clip(); rect(x + .4, y - 8, 4, 10, '#a67a48'); for (const z of [5.4, 1.6]) { g.beginPath(); g.moveTo(x - 4, y - z); g.quadraticCurveTo(x, y - z + 1.8, x + 4, y - z); g.strokeStyle = '#3a2a1c'; g.lineWidth = .9; g.stroke(); } g.restore();
  skin(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); oval(x, y - 7, 2.8, 1.3, '#c39a62'); g.stroke();
}
const crate = (x, y) => box(x, y, 6, 6, 5, '#b8945f');
/* 볕은 오른쪽에서 비스듬히 든다. 건물도 나무도 탈것도 오른쪽이 밝고, 그림자는 높이의 LEAN배만큼 왼쪽 땅에 눕는다 */
const SHADE = 'rgba(40,30,20,.34)', LEAN = .62, lean = h => Math.min(30, 2 + h * LEAN);
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = list => { const h = []; for (const q of list) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (q[1] - h[h.length - 2][1]) <= (h[h.length - 1][1] - h[h.length - 2][1]) * (q[0] - h[h.length - 2][0])) h.pop(); h.push(q); } h.pop(); return h; };
  return half(p).concat(half(p.reverse()));
}
/* 바닥 모양 pts를 왼쪽으로 d만큼 끈 자취. 여러 덩이여도 겹친 자리가 진해지지 않게 한 번에 칠한다 */
function cast(list, col = SHADE) {
  if (inking) return;
  g.beginPath(); for (const [pts, d] of list) { hull(pts.concat(pts.map(p => [p[0] - d, p[1]]))).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }
  g.fillStyle = col; g.fill();
}
/* 네모난 집의 그림자. 벽이 높을수록 길다. k는 다 올라가지 않은 벽의 높이. more는 곁에 놓인 작은 것들의 그림자다 */
function shadow(list, k = 1, more = []) {
  cast(list.map(([x, y, a, b, h]) => [Object.values(corners(x, y, a, b)), lean(h * k)]).concat(more));
  if (inking) return;
  /* 벽이 땅에 닿는 선을 한 번 더 눌러 준다 */
  g.lineJoin = 'round'; for (const [x, y, a, b] of list) { const c = corners(x, y, a, b); line([c.L, c.B, c.R], 'rgba(40,28,14,.26)', 3.4); }
}
/* 작은 물건이 앉은 자리. 반지름 r의 납작한 원에서 왼쪽으로 d만큼 그림자가 진다 */
const seat = (x, y, r, d = r * 1.3) => [Array.from({ length: 10 }, (_, i) => [x + Math.cos(i / 10 * TAU) * r, y + Math.sin(i / 10 * TAU) * r * .5]), d];
/* 벽과 나란히 길게 놓인 것의 그림자 */
const strewn = (x, y, n, d, w = 2.6) => [[[x, y - w / 2], [x + n, y + n / 2 * d - w / 2], [x + n, y + n / 2 * d + w / 2], [x, y + w / 2]], 5.4];
/* 가는 기둥의 그림자. 밑동에서 왼쪽으로 가늘게 눕고 끝에 머리가 달린다. h는 높이, w는 굵기, r은 머리의 반지름 */
function pole(x, y, h, w = 1.6, r = 0) {
  if (inking) return;
  const d = h * LEAN; g.beginPath(); g.ellipse(x - w * .6, y, w * 1.9, w * .9, 0, 0, TAU); g.rect(x - d, y - w * .36, d, w * .72); if (r) { g.moveTo(x - d + r, y); g.ellipse(x - d, y, r, r * .62, 0, 0, TAU); } g.fillStyle = SHADE; g.fill();
}
/* 바위. 광물 덩어리도 같은 모양에 색만 바꿔 쓴다. 밑은 땅에 묻힌 만큼 둥글게 나온다 */
function rockB(x, y, w, h, col, sd) {
  const r = i => rnd(sd * 7.3 + i * 1.7), d = Math.min(w * .1, h * .16), P = [[w / 2, 0], [w * .4, -h * (.45 + r(1) * .2)], [w * .16, -h * (.85 + r(2) * .15)], [-w * .12, -h * (.7 + r(3) * .25)], [-w * .36, -h * (.42 + r(4) * .2)], [-w / 2, 0], [-w * .26, d * .9], [w * .2, d]], M = [-w * (.02 + r(5) * .08), -h * .28], F = [-w * .05, d * .96];
  const fill = (pts, c) => { trace(pts); g.closePath(); g.fillStyle = c; g.fill(); };
  g.save(); g.translate(x, y); g.lineJoin = 'round';
  fill(P, shade(col, .72)); fill([P[0], P[1], P[2], P[3], M, F, P[7]], col); fill([P[1], P[2], P[3], M, [w * .2, -h * .36]], shade(col, 1.14));
  g.beginPath(); g.moveTo(...P[2]); g.lineTo(...M); g.lineTo(...F); g.moveTo(...P[3]); g.lineTo(...M);
  for (let k = 0; k < 3; k++) { const a = -w * (.18 + k * .1), b = -h * (.3 - k * .06); g.moveTo(a, b); g.lineTo(a - w * .03, b + h * .18); }
  g.strokeStyle = 'rgba(40,27,18,.45)'; g.lineWidth = .6; g.stroke();
  trace(P); g.closePath(); g.strokeStyle = INK; g.lineWidth = .9; g.stroke(); g.restore();
}

/* ---------- 한 번 그려 두고 도장처럼 찍기 ---------- */
let sharp = 0;
/* worn은 크기가 바뀌기 전의 그림이다. 새로 뜰 차례가 올 때까지 늘려서 쓴다 */
const kept = new Map(), worn = new Map();
let age = 0;
function setScale(px) {
  if (px === sharp) return;
  sharp = px; for (const [k, v] of kept) worn.set(k, v);
  kept.clear(); lately.length = 0; age = 600;
}
/* 한 화면에 새로 뜨는 그림의 양을 정해 둔다. 한꺼번에 많이 뜨면 화면이 멈칫한다. 탈것 하나가 1이다.
   차례가 오지 않은 것은 조금 전 모습을 한 번 더 찍거나 다음 화면에 나온다. v는 그 사람이나 건물이 마지막에 찍은 그림을 적어 두는 곳이다 */
let spare = 99;
const tick = n => { spare = n; if (worn.size && --age < 0) worn.clear(); }, has = key => kept.has(key) || worn.has(key);
function stamp(key, v) {
  if (!v) return key;
  if (spare <= 0 && !has(key) && v.key && v.key[0] === key[0] && has(v.key)) return v.key;
  return v.key = key;
}
/* 테두리를 뜰 때만 쓰는 종이. 그림마다 새로 만들면 휴대폰에서 눈에 띄게 멈칫한다 */
let scrap = null;
function blank(w, h) {
  const most = Math.ceil(108 * sharp / U); if (!scrap || scrap.width < w || scrap.height < h || scrap.width > most * 2) scrap = canvas(Math.max(w, most), Math.max(h, most));
  const x = scrap.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, scrap.width, scrap.height);
  return x;
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
/* b는 [왼쪽, 위, 너비, 높이]. 어느 그림이든 바깥에 edge만큼 잉크 윤곽선을 두른다.
   그림자가 함께 든 그림(low)은 그림자를 뺀 모습을 한 번 더 그려서 윤곽을 뜬다 */
function cut(key, b, draw, edge, low) {
  const old = kept.get(key);
  if (old) return old;
  if (spare <= 0) return worn.get(key);
  const w = Math.ceil(b[2] * sharp / U), h = Math.ceil(b[3] * sharp / U), k = w / b[2], t = edge * k, print = x => { x.save(); x.scale(k, h / b[3]); x.translate(-b[0], -b[1]); paint(x, draw); x.restore(); };
  const c = canvas(w, h), x = c.getContext('2d'); print(x);
  const y = blank(w, h);
  if (low) { inking = true; y.save(); y.beginPath(); y.rect(0, 0, w, h); y.clip(); print(y); y.restore(); inking = false; } else y.drawImage(c, 0, 0);
  y.globalCompositeOperation = 'source-in'; y.fillStyle = LINE; y.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-over';
  for (let i = 0; i < 8; i++) x.drawImage(scrap, 0, 0, w, h, Math.cos(i / 8 * TAU) * t, Math.sin(i / 8 * TAU) * t, w, h);
  kept.set(key, c); worn.delete(key); spare -= .1 + w * h / 75000;
  return c;
}
const RIM = .4;
const put = (ctx, x, y, key, b, draw, edge) => { const c = cut(key, b, draw, edge || RIM, !edge); if (c) ctx.drawImage(c, x + b[0] / U, y + b[1] / U, b[2] / U, b[3] / U); };
/* 움직이는 것은 매번 그린다. 이 안에서는 원본의 자로 잰다 */
function live(ctx, x, y, f) { ctx.save(); ctx.translate(x, y); ctx.scale(1 / U, 1 / U); paint(ctx, f); ctx.restore(); }

/* ---------- 사람. 마을 사람(folkRaw)의 짤막한 몸을 쓴다. 원본처럼 팔은 없고 도구만 움직인다 ---------- */
const lumps = (list, c) => list.forEach(([x, y, r], i) => poly([[x - r, y + r * .5], [x - r * .7, y - r * .6], [x + r * .1, y - r], [x + r * .9, y - r * .3], [x + r * .8, y + r * .7]], i % 2 ? c.b : c.a));
const HEADS = [['#aab0b2', 5.2, 2], ['#d2a94c', 5.8, 2.4], ['#dcb452', 6.5, 2.8], ['#ecc765', 7.2, 3.2]];
function pick(x, y, turn, len, lvl) {
  const [col, r, w] = HEADS[lvl || 0];
  g.save(); g.translate(x, y); g.rotate(turn); g.lineCap = 'round';
  line([[0, 0], [len, 0]], '#6b4a2a', 1.6);
  g.beginPath(); g.moveTo(len - 2.4, -r); g.quadraticCurveTo(len + 1.8, 0, len - 2.4, r); g.strokeStyle = col; g.lineWidth = w; g.stroke();
  g.restore();
}
/* 다리, 몸통, 얼굴. s는 걸음의 흔들림(-1 ~ 1). low면 한쪽 무릎을 꿇고 그만큼 앞으로 숙인다 */
function body(coat, legs, s, wrap, low) {
  if (low) { rect(-5.4, -3, 8.8, 3, legs); rect(-7.4, -1.9, 2.8, 2.1, '#1d1712'); g.translate(.9, 3.2); g.rotate(low); }
  else for (const d of [1, -1]) {
    const x = (d > 0 ? .4 : -3.6) + s * d * 1.6, lift = Math.max(0, s * d) * 1.6;
    rect(x, -5.4, 3.2, 5.4 - lift, legs); if (wrap) rect(x, -4 - lift, 3.2, 2.6, wrap); rect(x - .3, -1.7 - lift, 3.8, 2, '#1d1712');
  }
  g.translate(0, -Math.abs(s) * .8);
  rect(-4.3, -14, 8.6, 9.2, coat); rect(1.7, -14, 2.6, 9.2, shade(coat, .8));
  dot(0, -17.4, 4, '#f1c9a5');
}
function miner(team, pose, k, lvl) {
  g.save(); g.scale(.64, .64);
  body(TEAM[team].coat, '#4d4438', pose !== 'mine' && pose !== 'idle' ? Math.sin(k / 8 * TAU) : 0);
  rect(-3, -14, 1.3, 7.6, '#e6dcc2'); rect(1.7, -14, 1.3, 7.6, '#e6dcc2'); rect(-4.3, -6.5, 8.6, 1.7, '#3a2a1c');
  g.fillStyle = '#5a4630'; g.beginPath(); g.arc(0, -19.2, 4.6, Math.PI, 0); g.fill(); rect(-6, -19.8, 12, 1.9, '#453420');
  dot(1.9, -22, 1.6, '#f2d27c');
  if (pose === 'mine') { const a = -1.28 + k * .163; pick(5.4 - Math.cos(a) * 2.4, -9.8 - Math.sin(a) * 2.4, a, 17.6, lvl); }
  else if (pose === 'walk') pick(4.8, -2.8, -1.1, 16.4, lvl);
  else if (pose === 'idle') pick(6.8, -11.4, Math.PI / 2, 10.6, lvl);
  else if (pose === 'iron' || pose === 'coal') {
    lumps([[-2.8, -11.8, 2.5], [.4, -12.8, 2.8], [3.2, -11.6, 2.3]], STUFF[pose]);
    poly([[-5.6, -11], [5.6, -11], [4.8, -4.6], [-4.8, -4.6]], '#8b6a45'); line([[-5.2, -7.8], [5.2, -7.8]], 'rgba(40,27,18,.5)', .8);
  } else if (pose === 'gold') {
    lumps([[10.4, -10.8, 2.6], [16.4, -10.6, 2.4], [13.4, -12.4, 3]], STUFF.gold);
    poly([[7.2, -10.2], [19.4, -10.2], [16.8, -4.6], [10, -4.6]], '#8b6a45'); line([[8.4, -7.6], [18, -7.6]], 'rgba(40,27,18,.5)', .7);
    line([[11, -4.6], [9.8, -.2]], '#4a331f', 1.4); line([[7.6, -9.4], [3.4, -8.4]], '#4a331f', 1.5);
    dot(17.4, -2.5, 2.7, '#4a331f'); dot(17.4, -2.5, 1.4, '#8b6a45');
  }
  g.restore();
}
const FRAMES = { mine: 12, idle: 1 };
/* o: team, pose(walk | mine | iron | coal | gold | idle), k 동작 번호, face(1 | -1), lvl 곡괭이 단계 */
function unit(ctx, x, y, o) {
  const n = FRAMES[o.pose] || 8, k = Math.max(0, Math.min(n - 1, Math.floor(o.k) % n)), b = [-10, -23, 25, 26];
  ctx.save(); ctx.translate(x, y); if (o.face < 0) ctx.scale(-1, 1);
  put(ctx, 0, 0, stamp('m' + o.team + o.pose + k + (o.lvl || 0), o.was), b, () => miner(o.team, o.pose, k, o.lvl), .5);
  ctx.restore();
}

/* ---------- 병사. 광부와 같은 몸에 군복과 모자, 총만 다르다 ---------- */
/* 편마다 한 벌씩. 0 우리, 1 적, 2 도적 */
const KIT = [
  { coat: '#35558c', pants: '#2b2f3a', band: '#a5432f', plume: '#f0e8d0' },
  { coat: '#a83a2a', pants: '#2b2f3a', band: '#d9c9a6', plume: '#d9c9a6' },
  { coat: '#7a6748', pants: '#564c3a', scarf: '#8f6a3a' }
];
/* 총 자리. [개머리판 x, y, 총구 방향]. 기관총은 어깨에 메고 다니다가 두 다리를 펴서 세운다 */
const HOLD = { rest: [7, -1.4, -1.5], aim: [.6, -10.4, -.03], load: [3.4, -5.4, -.95] }, HEAVY = { rest: [-7, -10.2, -.05], aim: [1.4, -7.8, -.02], load: [.4, -7, .1] };
const bar = (x0, x1, y, w, col) => line([[x0, y], [x1, y]], col, w);
/* 시대와 갈래마다 총의 윤곽이 다르다. up은 세워 든 정도로, 기관총 다리를 펴는 데 쓴다. arm은 그 나라에만 있는 무기를 그리는 법이다 */
function musket(x, y, turn, era, one, up, arm) {
  g.save(); g.translate(x, y); g.rotate(turn); g.lineCap = 'butt';
  if (arm) { arm(era); g.restore(); return; }
  const scope = (a, b) => { bar(a, b, -3.1, 1.7, '#22262b'); bar(a + 1.6, a + 2.4, -1.9, 1.4, '#22262b'); }, stock = (len, col = '#6b4527') => { bar(0, len, .4, 2.3, col); bar(0, 4.4, .9, 3.5, col); };
  if (one === 2) {
    const far = [0, 17.6, 18.4, 18][era], col = ['', '#4d5259', '#3a3f46', '#2b3036'][era], y0 = -y - .4;
    if (up > .5) { line([[13.6, .4], [11, y0]], '#2c2a27', 1.3); line([[13.6, .4], [16.4, y0]], '#2c2a27', 1.3); }
    stock(5.4, era > 2 ? '#23262b' : '#6b4527'); bar(4, far, -.2, era === 1 ? 3.4 : 2.4, col); bar(far - 1, far + 2.6, -.2, 1.5, '#23262b');
    if (era === 1) { oval(7.4, -2.6, 3.4, 1.2, '#33383f'); g.strokeStyle = LINE; g.lineWidth = .5; g.stroke(); }
    else if (era === 2) { for (let i = 0; i < 4; i++) rect(5.6 + i * .3, 1 + i * 1.6, 2.4, 1.1, '#c99c46'); for (let i = 0; i < 4; i++) rect(9.6 + i * 2, -.8, 1, 1.2, '#1f2327'); }
    else { rect(5.4, .8, 4.6, 4.2, '#3c4238'); bar(6, 11, -2.3, 1.6, '#1a1d21'); }
  } else if (one === 1) {
    if (era === 0) { bar(6, 20.4, 0, 1.5, '#4a4f57'); stock(14); bar(9, 10, -.2, 2.6, '#c9a24a'); }
    else if (era === 1) { bar(8, 21, 0, 1.4, '#4a4f57'); stock(15.4); scope(5, 11); }
    else if (era === 2) { bar(8, 21.4, 0, 1.5, '#3a3f46'); stock(13.6); scope(4.4, 11.4); }
    else { bar(8, 21.6, 0, 1.6, '#23262b'); bar(21, 23.6, 0, 2.6, '#1a1d21'); bar(0, 4.4, .8, 3.2, '#3c4238'); bar(3, 13, .3, 2.7, '#3c4238'); scope(4, 12); rect(7, 1.4, 2.4, 3, '#1a1d21'); }
  }
  else if (era === 0) { bar(16, 21.6, -.3, 1.4, '#d4dadd'); bar(5, 17, 0, 1.6, '#4a4f57'); stock(11); }
  /* 참호에서 쓰던 짧은 기관단총. 탄창이 옆으로 나온다 */
  else if (era === 1) { bar(6.4, 14.6, 0, 2.2, '#4a4f57'); for (let i = 0; i < 3; i++) rect(8.6 + i * 1.9, -.5, .9, 1, '#22262b'); stock(7); rect(6.2, -4.2, 2, 4, '#30343a'); oval(7.2, -4.4, 1.9, 1.7, '#30343a'); }
  else if (era === 2) { bar(8, 15.6, 0, 1.7, '#3a3f46'); rect(6.4, .8, 2.2, 5.2, '#2c3036'); rect(3.4, -1.7, 6.6, 3.2, '#3a3f46'); bar(0, 4.2, .6, 3.2, '#6b4527'); }
  else { bar(8, 17.4, 0, 1.6, '#23262b'); rect(6.6, .8, 2.3, 4.4, '#1a1d21'); rect(2.6, -1.8, 9.4, 3.4, '#2e3339'); bar(0, 3.4, .5, 3.2, '#23262b'); rect(4.2, -4.1, 5, 1.9, '#1a1d21'); }
  g.restore();
}
/* 챙은 이마에 붙여 앞으로만 얇게 휘어 낸다. 굵은 막대로 그리면 눈을 가린 것처럼 보인다 */
const peak = () => { g.beginPath(); g.moveTo(2.2, -19.3); g.lineTo(4.3, -19.4); g.quadraticCurveTo(5.9, -19, 6.2, -17.9); g.quadraticCurveTo(4.6, -18.7, 2.2, -18.75); g.closePath(); g.fillStyle = '#2f241b'; g.fill(); };
/* 숨는 사람이 모자와 어깨에 꽂은 풀 */
const twigs = list => list.forEach(([x, y, t], i) => line([[x, y], [x + Math.cos(t) * 3.4, y + Math.sin(t) * 3.4]], ['#6f8450', '#566b3f', '#8a9a5c'][i % 3], 1.5));
const GILT = '#dcb65c', curve = (col, w, ...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(...p.slice(i, i + 4)); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
const dome = (w, h, col, y = -19.4) => { g.beginPath(); g.ellipse(0, y, w, h, 0, Math.PI, 0); g.fillStyle = col; g.fill(); }, net = s => { for (const p of [[[-4.8, -20.4], [-1.6, -23.8]], [[-4.4, -18.6], [2.4, -23.6]], [[-1.2, -19.2], [4.2, -22]], [[-2.6, -23.6], [2.6, -19.6]]]) line(p, shade(s, .72), .6); };
/* 군모. 모양은 나라를, 옷과 띠의 빛깔은 편을 말한다. c는 편의 빛깔, s는 편의 빛깔이 도는 쇠다 */
const HATS = {
  /* 영국. 근위병의 곰털 모자, 차양 헬멧, 접시 모양 철모, 베레 */
  bearskin(c) {
    g.beginPath(); g.moveTo(-4.7, -17.6); g.bezierCurveTo(-6.8, -23, -5.8, -30.2, .2, -30.4); g.bezierCurveTo(6.2, -30.2, 6.6, -23, 4.7, -18.8); g.closePath(); g.fillStyle = '#251e1a'; g.fill();
    for (const [x, y] of [[-3.4, -26.4], [-.6, -28.6], [2.6, -27.4], [-1.8, -23.6], [1.2, -24.6], [4, -23.6], [-3.6, -20.8], [2.2, -21]]) line([[x, y], [x + .5, y + 1.9]], '#4b3f36', .8);
    rect(-6.3, -26.4, 2, 5.6, c.plume); curve(GILT, 1, 4.1, -17.6, 3.8, -14.4, .8, -13.6);
  },
  pith(c) { fillIn([[-7.8, -16.6], [-4.9, -20.2], [4.3, -20.6], [7.5, -18.2], [3, -18.8], [-2.6, -18]], '#8b8259'); fillIn([[-4.8, -19.8], [-4.4, -23.2], [-2, -25.7], [1.2, -26.1], [3.8, -24], [4.6, -20.2]], '#aba173'); line([[-4.7, -20.9], [4.5, -21.3]], c.band, 1.4); dot(-.3, -26.1, 1, '#8b8259'); },
  brodie(c, s) { dome(4.5, 4.2, s, -19.8); oval(.2, -19.6, 7.4, 1.7, shade(s, .78)); },
  tommy(c, s) { dome(4.8, 4.4, s, -19.6); oval(.2, -19.4, 7.4, 1.8, shade(s, .78)); net(s); rect(-4.6, -21, 9.2, 1.1, '#6f6446'); },
  beret(c) { rect(-4.4, -20.3, 8.7, 1.5, '#23211e'); fillIn([[-4.3, -19.9], [-7.4, -20], [-8, -22.2], [-4.2, -24.6], [1.2, -25], [4.7, -23.2], [4.5, -20.1]], shade(c.coat, .76)); dot(2.9, -21.8, 1.2, GILT); rect(-4, -18.8, 2.1, 3, '#23211e'); line([[-2.6, -15.6], [2.4, -14.7]], '#23211e', .8); },
  /* 프랑스. 케피, 산악 부대의 큰 베레, 볏이 달린 철모, 올려 둔 얼굴 가리개 */
  kepi(c) { fillIn([[-4.4, -18.8], [-4.3, -24], [2.4, -25.8], [4.4, -19.3]], c.band); fillIn([[-4.4, -18.6], [-4.4, -21.4], [3.9, -22.2], [4.4, -19.2]], '#26304a'); line([[-4.3, -24], [2.4, -25.8]], shade(c.band, .7), 1.1); line([[-1.4, -24.6], [-1.2, -21.8]], GILT, .8); dot(2.4, -20.7, 1, GILT); peak(); },
  tarte(c) { rect(-4.3, -20.4, 8.6, 1.7, c.band); g.save(); g.translate(-1.6, -21.9); g.rotate(-.14); oval(0, 0, 7.6, 3, '#2b3447'); oval(-1.4, -.9, 5, 1.5, '#3b465d'); g.restore(); dot(3, -21.4, 1.1, GILT); },
  adrian(c, s) { fillIn([[-7, -16.7], [-4.8, -19.7], [4.6, -20], [7.1, -17.9], [3, -18.5], [-2, -17.9]], shade(s, .74)); fillIn([[-4.8, -19.2], [-4.7, -21.6], [-3.3, -23.6], [-1, -24.5], [1.2, -24.4], [3.4, -23.2], [4.6, -21.2], [4.7, -19.4]], s); g.beginPath(); g.ellipse(0, -20.4, 4.5, 4.8, 0, Math.PI * 1.1, Math.PI * 1.86); g.strokeStyle = shade(s, 1.22); g.lineWidth = 1.5; g.stroke(); dot(3, -21.2, 1.1, GILT); },
  visor(c, s) { shell(s); rect(-5, -21.4, 8, 1.2, '#26231f'); fillIn([[.6, -25.4], [5.6, -24.2], [7.2, -21.4], [5, -20.6], [1.2, -22.6]], '#1c1a18'); fillIn([[1.7, -24.5], [5.1, -23.6], [6.1, -21.7], [2.2, -23.1]], '#93b3b8'); },
  /* 독일. 뿔 달린 투구, 사냥 부대의 원통 모자, 목덜미까지 덮는 철모 */
  spike(c) { fillIn([[-6, -16.2], [-5, -20.2], [-4.3, -22.9], [-2, -24.9], [.8, -25.1], [3.4, -23.6], [4.5, -21], [4.6, -19.1], [-1.4, -18.5], [-3.2, -16.6]], '#231e1d'); peak(); line([[2.4, -19.1], [6.2, -18]], GILT, .7); rect(-1.6, -26, 3.2, 1.3, GILT); fillIn([[-1, -26], [0, -31], [1, -26]], '#ecd083'); fillIn([[.9, -20.4], [1.2, -23.6], [3, -23], [4, -20.9], [2.4, -19.8]], GILT); },
  shako(c) { fillIn([[-4.4, -18.8], [-3.7, -25.6], [3.2, -26], [4.4, -19.3]], '#2b332b'); oval(-.2, -25.7, 3.5, .9, '#465246'); peak(); line([[-4.3, -20], [4.3, -20.5]], c.band, 1.4); oval(2.2, -24, 1.2, 1.6, '#e9e1cb'); line([[-3.2, -25.4], [-6.6, -21.4]], '#4e5a3f', 2); },
  stahl(c, s) { fillIn([[-6.4, -15.2], [-5.2, -19.2], [-5, -21.6], [-3.2, -24.4], [0, -25.4], [3.2, -24.5], [5, -21.8], [5.2, -19.6], [7.1, -18], [3, -18.6], [-1.2, -17.5], [-2.6, -15]], s); line([[-5.3, -19.2], [-2.4, -19.8], [5.1, -20]], shade(s, .7), .8); dot(.4, -22.4, 1, shade(s, .6)); },
  strap(c, s) { HATS.stahl(c, s); line([[-5, -21.4], [0, -22.4], [4.9, -21.6]], '#6f6446', 1.1); line([[0, -25.2], [.4, -19.8]], '#6f6446', .9); },
  mottle(c, s) { shell(s); fillIn([[-4.9, -17.4], [-6, -15.8], [-2.6, -15.6], [-1.4, -17.2], [-1.2, -19.4], [-4.9, -19.6]], s); for (const [x, y, r, k] of [[-3, -21.6, 1.4, .68], [.4, -23, 1.3, 1.28], [2.8, -21, 1.2, .68], [-1.2, -19.9, 1, 1.28], [-3.8, -18, 1, .68]]) oval(x, y, r, r * .8, shade(s, k)); line([[-5, -19.4], [4.9, -20]], shade(s, .6), .7); },
  /* 미국. 챙 넓은 모자, 깃을 꽂은 모자, 부대 표시를 그린 철모, 둥근 철모, 야간 안경 */
  campaign(c) { oval(.4, -19.8, 8.6, 2.2, '#7d6238'); oval(.4, -20.4, 8.6, 1.9, '#a88a58'); fillIn([[-4.1, -20.2], [-3.8, -24.4], [-2.2, -26], [-.1, -24.8], [1.9, -26], [3.7, -24.4], [4.3, -20.2]], '#b69867'); rect(-4.2, -21.9, 8.5, 1.4, c.band); },
  slouch(c) { oval(.3, -19.8, 7.2, 2, '#39412f'); fillIn([[-3.9, -20], [-3.3, -24.4], [3.5, -24.4], [4.1, -20]], '#48523c'); rect(-3.9, -21.2, 8, 1.3, c.band); line([[-2.6, -21.8], [-6.6, -27.6]], '#8c9a62', 1.8); },
  doughboy(c, s) { dome(4.7, 5, s, -19.8); oval(.2, -19.6, 7, 1.6, shade(s, .78)); if (s !== LINEN) star(1.7, -22.2, 1.9, '#efe6d0'); },
  pot(c, s) { fillIn([[-5.3, -16.8], [-5.4, -20.6], [-3.4, -23.8], [0, -24.8], [3.4, -23.8], [5.2, -20.6], [6.2, -18.6], [3, -19]], s); net(s); },
  goggles(c, s) { shell(s); rect(-5, -21.6, 7, 1.2, '#26231f'); rect(1.4, -23, 5, 3.3, '#1c1a18'); rect(2.4, -22.2, 3.6, 1.6, '#93b3b8'); rect(3.4, -26, 3.6, 2, '#1c1a18'); rect(3.4, -25, 1.4, 2.6, '#1c1a18'); },
  /* 레지스탕스의 작은 베레와 공수 부대의 베레 */
  basque() { g.save(); g.translate(-1.2, -21.3); g.rotate(-.2); oval(0, 0, 6, 2.8, '#262a31'); oval(-1.2, -.9, 3.8, 1.2, '#3b414b'); g.restore(); rect(-4.3, -20.3, 8.6, 1.3, '#17191d'); line([[-1.6, -23.8], [-1.3, -25.2]], '#262a31', 1.1); },
  para(c) { fillIn([[-4.5, -19.4], [-5.6, -22.6], [-3, -25.2], [2.4, -25.8], [5.2, -23.4], [4.7, -19.8]], c.band); rect(-4.5, -20.4, 9.1, 1.5, '#23211e'); dot(2.2, -22.8, 1.3, GILT); },
  /* 나라를 가리지 않는 것. 저격수는 풀을 두르고, 도적은 헌 모자를 쓰고, 비행사는 가죽 모자를 쓴다 */
  hood() { fillIn([[-5.6, -12.6], [-5.8, -19.4], [-3.4, -23.2], [.4, -23.8], [3.4, -22.2], [4.2, -19.6], [1.6, -20.2], [-.6, -18.6], [-1.4, -14.2]], '#7f7d56'); twigs([[-3, -22, -2.2], [.2, -23, -1.6], [-5, -18.6, -2.9]]); },
  boonie() { oval(.3, -19.7, 7.4, 2, '#6f7350'); fillIn([[-4, -19.8], [-3.4, -23.8], [3.4, -23.8], [4, -19.8]], '#7f8460'); rect(-4, -21, 8, 1.2, '#4f5338'); twigs([[-5, -20, -2.9], [-2, -23.4, -2], [2, -23.6, -1.2], [5, -20, -.3]]); },
  rag() { oval(.3, -19.8, 7.6, 2.2, '#4a3a26'); rect(-3.6, -24.4, 7.6, 4.8, '#5a4830'); rect(-3.6, -21.4, 7.6, 1.3, '#2f2418'); },
  leather() { fillIn([[-4.8, -14.8], [-5, -19.4], [-3, -22.2], [.4, -22.8], [3.4, -21.4], [4.4, -19.4], [1, -19.4], [-1.2, -17.8], [-1.6, -14.6]], '#5b4028'); rect(-4.8, -21, 7, 1.1, '#2a1f16'); rect(1.2, -21.9, 4.2, 2.8, '#2a1f16'); rect(2, -21.2, 2.8, 1.5, '#a9c3c8'); }
};
const shell = s => fillIn([[-4.9, -17.4], [-5, -21], [-3.2, -23.7], [0, -24.5], [3.2, -23.7], [4.9, -21], [4.9, -19.2], [1, -19.2], [-1.4, -17.2]], s), star = (x, y, r, col) => fillIn(Array.from({ length: 10 }, (_, i) => [x + Math.sin(i * Math.PI / 5) * r * (i % 2 ? .45 : 1), y - Math.cos(i * Math.PI / 5) * r * (i % 2 ? .45 : 1)]), col);
/* 나라마다 시대 순서로 [전열과 의무병이 쓰는 것, 숨는 사람이 쓰는 것], 그리고 시대마다 두르는 각반이나 목이 긴 군화의 빛깔 */
const WEAR = {
  uk: { hat: [['bearskin', 'pith'], ['brodie'], ['tommy'], ['beret', 'boonie']], wrap: [0, '#9a8b67', '#8f8258', 0] },
  fr: { hat: [['kepi', 'tarte'], ['adrian'], ['adrian'], ['visor', 'boonie']], wrap: ['#e0d6bd', '#7d8791', '#8f8258', 0] },
  de: { hat: [['spike', 'shako'], ['stahl'], ['strap'], ['mottle', 'boonie']], wrap: ['#1d1712', '#1d1712', '#1d1712', 0] },
  us: { hat: [['campaign', 'slouch'], ['doughboy'], ['pot'], ['goggles', 'boonie']], wrap: ['#a58f62', '#9a8b67', '#b3a57c', 0] }
};
/* 두 편이 어느 나라인가. 전장이 열릴 때와 로비에서 나라를 고를 때 정해진다. 간직해 둔 그림의 이름에도 나라가 들어간다 */
let lands = ['uk', 'uk'];
const wear = team => WEAR[lands[team]] || WEAR.uk, who = team => team + (lands[team] || '');
/* 총을 멘 사람이든 차에 탄 사람이든 같은 것을 쓴다. white는 의무병의 흰 철모다 */
function hat(team, era, one, white) {
  const c = KIT[team], [a, b] = wear(team).hat[era], s = white || (TEAM[team] || TEAM[0]).steel;
  g.lineCap = 'butt';
  if (c.scarf) return HATS.rag();
  if (one === 1 && era === 1) return HATS.hood();
  const own = proper(team, one); HATS[own && own.hat && own.hat[era] || one === 1 && b || (white && a === 'beret' ? 'goggles' : a)](c, s);
  if (one === 1 && era === 2) twigs([[-4, -21, -2.7], [-2, -23.6, -2], [1, -24.4, -1.5], [3.4, -22.8, -.9], [4.8, -20, -.4]]);
}
/* 가스등 시대의 군장. 영국은 흰 띠를 엇갈려 매고, 프랑스는 모포를 말아 얹고, 독일은 털가죽 배낭을, 미국은 탄띠를 멘다 */
const GEAR = {
  uk() { line([[-4, -13.4], [3.6, -5.6]], '#e9e1cb', 1.5); line([[3.6, -13.4], [-4, -5.6]], '#e9e1cb', 1.5); rect(-4.3, -6.3, 8.6, 1.4, '#2a211a'); },
  fr() { rect(-7.6, -13, 3.4, 6.4, '#3d2d1f'); oval(-5.9, -14.2, 2.5, 1.7, '#9aa3a8'); line([[-4, -13], [3.4, -6]], '#e9e1cb', 1.3); rect(-4.3, -6.3, 8.6, 1.5, '#2a211a'); rect(-3.6, -7.6, 2.8, 2.6, '#1f1813'); },
  de() { rect(-7.8, -13.8, 3.6, 7.2, '#8a5f3c'); rect(-7.8, -14.8, 3.6, 1.8, '#5d646b'); line([[-3.4, -13.8], [-3.4, -6]], '#1f1813', 1.3); line([[3, -13.8], [3, -6]], '#1f1813', 1.3); rect(-4.3, -6.5, 8.6, 1.7, '#1f1813'); rect(-.9, -6.7, 1.9, 2, GILT); },
  us() { line([[-4, -13], [3.6, -6]], '#c9b382', 1.8); rect(-4.3, -6.7, 8.6, 2.1, '#8a6a3c'); for (let i = 0; i < 5; i++) rect(-3.8 + i * 1.7, -6.6, .8, 1.5, GILT); rect(-7, -8.8, 3, 4, '#c9b382'); }
};
/* 그 나라에만 있는 보병 갈래(3)의 차림과 무기. 2차 대전과 현대 것만 있다 */
const PROPER = {
  /* 사복에 폭약 가방을 멘 레지스탕스, 낙하산을 멘 공수 부대 */
  fr: {
    hat: [0, 0, 'basque', 'para'], pants: [0, 0, '#5d4c38', 0], wrap: [0, 0, 0, 0],
    pack(c, era) {
      if (era === 2) { line([[3.4, -13.8], [-4.2, -7.6]], '#4a3826', 1.5); for (let i = 0; i < 3; i++) rect(-8.7 + i * 1.7, -12.8, 1.3, 4, '#b5452f'); rect(-9.2, -10.2, 5.6, 5.8, '#7c6040'); rect(-9.2, -10.2, 5.6, 1.6, '#5d4630'); rect(-4.3, -6.4, 8.6, 1.5, '#3a2c1e'); fillIn([[-4.3, -14.7], [4.3, -14.7], [2.8, -12], [.4, -9.6], [-.8, -12]], c.band); return; }
      rect(-9.4, -14.8, 5.2, 8.8, '#757a58'); rect(-9.4, -11, 5.2, 1, '#545940'); line([[-3.4, -13.9], [-2.6, -6]], '#d6cba6', 1.4); line([[3.2, -13.9], [2.6, -6]], '#d6cba6', 1.4); rect(-2.9, -10.4, 7, 4.4, '#8b9069'); rect(-2.9, -8.7, 7, .9, '#5c6148'); rect(-4.3, -6.2, 8.6, 1.4, '#23211e');
    },
    arm(era) {
      if (era === 2) { bar(5, 15.6, 0, 1.7, '#3a3f46'); rect(7.6, -5.2, 1.9, 5, '#2c3036'); line([[0, -.8], [0, 3]], '#3a3f46', 1.3); line([[0, 2.2], [5.4, .3]], '#3a3f46', 1.2); rect(5.4, .6, 1.5, 2.8, '#3a3f46'); return; }
      bar(10, 16.4, -.2, 1.6, '#1a1d21'); rect(0, -1.7, 11.4, 3.6, '#2e3339'); rect(2.4, 1.4, 2.2, 4, '#1a1d21'); rect(7, 1.6, 1.4, 2.6, '#1a1d21'); line([[2.2, -1.6], [3.2, -4.2], [9.4, -4.2], [10.6, -1.4]], '#1a1d21', 1.3);
    }
  },
  /* 어깨에 얹고 쏘는 통. 등에는 다음에 쏠 것을 메고 다닌다 */
  de: {
    hold: { rest: [-10.6, -7.4, -.2], aim: [-9.4, -10.6, -.02], load: [-7, -7, .3] },
    pack(c, era) {
      const late = era > 2; for (const [x, h] of late ? [[-9, 10.6]] : [[-9.6, 9.8], [-7, 8.8]]) { const w = late ? 3.4 : 2.1; rect(x, -5.4 - h, w, h, late ? '#5b6a4a' : '#6a6f57'); if (late) { rect(x - .4, -5.8 - h, w + .8, 1.8, '#3b4632'); rect(x - .4, -7, w + .8, 1.8, '#3b4632'); } else fillIn([[x, -5.4 - h], [x + w / 2, -8.6 - h], [x + w, -5.4 - h]], '#a08f5c'); }
      if (late) { rect(-4.7, -13.9, 9.4, 7.6, shade(c.coat, .7)); for (const x of [-3.9, -1.2, 1.5]) rect(x, -9.6, 2.3, 3, shade(c.coat, .5)); rect(-4.3, -6.4, 8.6, 1.4, '#23211e'); return; }
      line([[-3.4, -13.8], [2.6, -6]], '#4a3826', 1.4); line([[3.4, -13.8], [-2.6, -6]], '#4a3826', 1.4); rect(-4.3, -6.7, 8.6, 1.7, '#2a211a'); rect(-3.6, -8, 2.4, 2.6, '#8d8160');
    },
    arm(era) {
      if (era === 2) { rect(10.4, 1, 1.4, 3.2, '#2c3036'); bar(1, 22, 0, 3.2, '#687056'); bar(0, 1.8, 0, 4.4, '#4b523f'); bar(21, 23, 0, 4, '#4b523f'); fillIn([[13.8, -5.2], [15.6, -4.9], [15.6, 4.2], [13.8, 3.9]], '#7a8267'); rect(14.1, -3.9, 1.2, 1.5, '#23271f'); return; }
      rect(11.4, 1.8, 1.7, 3.2, '#1a1d21'); bar(0, 22, 0, 4.4, '#5b6a4a'); bar(-.6, 1.6, 0, 5.6, '#3b4632'); bar(20.6, 22.8, 0, 5.6, '#3b4632'); bar(5, 6.2, 0, 4.4, '#c9a24a'); rect(13.6, -5.8, 5, 4, '#23272b'); rect(17.3, -5.2, 1.4, 2.5, '#8fb3bd');
    }
  }
}, proper = (team, one) => one === 3 && !(KIT[team] || {}).scarf ? PROPER[lands[team]] : undefined;
/* 군장. 옷 색은 편을 가리키므로 그대로 둔다 */
function pack(team, era, one) {
  const c = KIT[team], own = proper(team, one); g.lineCap = 'butt';
  if (own) return own.pack(c, era);
  if (c.scarf) { rect(-4.3, -6.5, 8.6, 1.7, '#33271b'); fillIn([[-3.8, -14.4], [4, -14.4], [.6, -10]], c.scarf); return; }
  if (era === 0 && one) { line([[-4, -13.4], [3.8, -5.2]], '#3a2c1e', 1.7); rect(-4.3, -6.3, 8.6, 1.5, '#2a211a'); line([[-3.6, -7], [-1, -4.6]], '#c9a869', 1.9); }
  else if (era === 0) GEAR[lands[team] || 'uk']();
  else if (era === 1 && one === 1) { fillIn([[-5.2, -14.6], [3.8, -14.4], [1.4, -9.4], [-1.6, -5.4], [-6.4, -4.6]], '#7f7d56'); line([[-4.6, -12], [-2.4, -6.4]], '#666441', 1); }
  else if (era === 1) {
    if (one) { rect(-7.6, -9.4, 3.6, 5, '#5c6148'); rect(-7.6, -8.2, 3.6, .9, '#3d412f'); } else { rect(-7.4, -13.4, 3.2, 6.6, '#8d7a55'); rect(-7.4, -14.6, 3.2, 1.7, '#b5a479'); }
    line([[-3.6, -13.8], [-3.6, -6]], '#5d4630', 1.3); line([[3, -13.8], [3, -6]], '#5d4630', 1.3); rect(-4.3, -6.7, 8.6, 1.7, '#5d4630'); rect(-2.6, -7.6, 2.4, 2.4, '#7c6040'); rect(.6, -7.6, 2.4, 2.4, '#7c6040');
  } else if (era === 2) {
    if (one !== 1) { rect(-8, -14, 3.8, 8, '#6f6446'); rect(-7.4, -9.6, 2.6, 2.4, '#8d8160'); }
    if (one === 2) for (let i = 0; i < 6; i++) rect(-3.8 + i * 1.3, -13.6 + i * 1.5, 1.9, 1.2, '#c99c46');
    else if (one) for (const [x, y] of [[-3.6, -12.4], [1.2, -11.2], [-1.6, -8.8]]) oval(x, y, 1.9, 1.2, '#7f8460');
    else { line([[-3.4, -13.8], [2.6, -6]], '#a2966c', 1.4); line([[3.4, -13.8], [-2.6, -6]], '#a2966c', 1.4); }
    rect(-4.3, -6.9, 8.6, 1.8, '#6f6446'); for (const x of [-3.8, -1, 1.8]) rect(x, -8, 2.2, 2.8, '#8d8160');
  } else if (one === 1) { fillIn([[-5.8, -14.4], [4.6, -14.2], [4.9, -8.4], [2.6, -10], [.8, -7.2], [-1.6, -9.4], [-3.6, -5.6], [-6.4, -7.2]], '#6f7350'); twigs([[-5, -9, 2.4], [-2, -9, 1.9], [1.6, -8.6, 1.3], [4, -10, .8]]); rect(-4.3, -6.4, 8.6, 1.4, '#23211e'); }
  else {
    rect(-7.6, -13.6, 3.4, 7, '#3b3a36'); line([[-6.6, -13], [-8.2, -25]], '#2a2622', .8);
    rect(-4.7, -13.9, 9.4, 7.6, shade(c.coat, .7)); for (const x of [-3.9, -1.2, 1.5]) rect(x, -9.6, 2.3, 3, shade(c.coat, .5)); rect(-4.3, -6.4, 8.6, 1.4, '#23211e');
  }
}
/* 야전삽. 꽂았다가 흙을 떠서 앞으로 넘긴다. k는 0~7 */
const SCOOP = [.74, .8, .62, .34, .04, -.2, .1, .5];
function spade(k) {
  const a = SCOOP[k], full = k > 1 && k < 6;
  g.save(); g.translate(2.4, -9.4 + (k === 1 ? .8 : 0)); g.rotate(a); g.lineCap = 'round'; line([[-3.4, 0], [9.4, 0]], '#6b4a2a', 1.6);
  fillIn([[9, -2], [13.4, -2.3], [15.6, 0], [13.4, 2.3], [9, 2]], '#8d979c'); if (full) { g.beginPath(); g.arc(12, -1.6, 2.7, Math.PI, 0); g.fillStyle = STUFF.dirt.a; g.fill(); }
  g.restore();
}
/* pose: walk, charge(걸으며 겨눈다), raise(든 총을 겨눈다), ram(재다가 겨눈다), dig(참호를 판다), crew(빈손으로 걷는다), fall */
function trooper(team, pose, k, era = 0, one = 0) {
  const c = KIT[team], step = pose === 'walk' || pose === 'charge' || pose === 'crew', own = proper(team, one), H = own && own.hold || (one === 2 ? HEAVY : HOLD);
  g.save(); g.scale(.64, .64);
  body(one === 1 && !era ? shade(c.coat, .82) : c.coat, own && own.pants && own.pants[era] || (one === 1 && !era ? '#544c3c' : c.pants), step ? Math.sin(k / 8 * TAU) : 0, !c.scarf && (own && own.wrap || wear(team).wrap)[era]);
  pack(team, era, one); hat(team, era, one);
  if (pose === 'dig') spade(k);
  else if (pose !== 'fall' && pose !== 'crew') { const from = pose === 'ram' ? H.load : H.rest, q = pose === 'charge' ? 1 : pose === 'walk' ? 0 : k / 4; musket(...from.map((v, i) => v + (H.aim[i] - v) * q), era, one, pose === 'ram' ? 1 : pose === 'raise' ? q : 0, own && own.arm); }
  g.restore();
}
/* 의무병. 총 대신 구급 가방을 메고 흰 철모를 쓴다. 붉은 십자는 적십자만 쓰는 표장이라 풀빛으로 그린다.
   pose: walk, stand, aid(꿇어앉아 고친다), fall */
const LINEN = '#ebe5d4', cross = (x, y, s) => { rect(x - s * 1.5, y - s * .5, s * 3, s, '#3d7a4a'); rect(x - s * .5, y - s * 1.5, s, s * 3, '#3d7a4a'); };
function medic(team, pose, k, era) {
  const c = KIT[team], low = pose === 'aid', bag = (x, y) => { rect(x, y, 6, 5.4, LINEN); rect(x, y, 6, 1.5, '#c9c0a8'); cross(x + 3, y + 3.3, 1.05); g.strokeStyle = LINE; g.lineWidth = .7; g.strokeRect(x, y, 6, 5.4); };
  g.save(); g.scale(.64, .64); g.lineCap = 'butt';
  if (low) bag(-13.4, -5.2);
  body(c.coat, c.pants, pose === 'walk' ? Math.sin(k / 8 * TAU) : 0, wear(team).wrap[era], low && .1 + .07 * Math.sin(k / 4 * TAU));
  if (!low) { line([[3.8, -13.8], [-5.4, -8.4]], LINEN, 1.5); bag(-8.6, -10.4); }
  rect(-4.3, -6.7, 8.6, 1.6, '#5d4630'); hat(team, era, 0, LINEN); cross(era === 2 ? .2 : .1, era === 1 ? -22 : -21.9, 1);
  g.restore();
}
/* o: team, era, line, pose, k, face, aid(의무병) */
function soldier(ctx, x, y, o) {
  ctx.save(); ctx.translate(x, y); if (o.face < 0) ctx.scale(-1, 1);
  put(ctx, 0, 0, stamp(['s', who(o.team), o.era, o.aid ? 'a' : o.line || 0, o.pose, o.k].join(), o.was), [-10, -24, 30, 27], () => o.aid ? medic(o.team, o.pose, o.k, o.era) : trooper(o.team, o.pose, o.k, o.era, o.line), .5);
  ctx.restore();
}

/* ---------- 참호와 포좌 ---------- */
/* 선분 (-h, h)를 모가 둥근 네모로 두른 둘레에서 각도 a 쪽 점. 삽으로 판 가장자리라 조금씩 울퉁불퉁하다(rough) */
const FLATTEN = .55, blunt = v => Math.sign(v) * Math.pow(Math.abs(v), .72);
function rimAt(h, r, a, rough = 0) {
  const c = Math.cos(a), s = Math.sin(a), d = c * FLATTEN * h[0] + s * h[1] > 0 ? 1 : -1, k = r * (1 + rough * (rnd(Math.round((a + TAU) * 4.4) % 28 + r) - .5));
  return [h[0] * d + blunt(c) * k, h[1] * d + blunt(s) * k * FLATTEN];
}
const around = (h, r, from, to, rough) => Array.from({ length: 29 }, (_, i) => rimAt(h, r, from + (to - from) * i / 28, rough));
const SACK = ['#bda97e', '#bda97e', '#a99c70', '#9a9a7a'];
/* p에서 q까지 모래주머니를 rows켜로 쌓는다. 벽돌처럼 어긋나게 얹는다 */
function pile(p, q, rows, col) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(q[0] - p[0]) / 5.6, Math.abs(q[1] - p[1]) / 3.2))) + 1, list = [], w = 2.9;
  for (let r = 0; r < rows; r++) for (let i = 0; i < n - r; i++) { const [x, y] = mix(p, q, (i + r / 2) / (n - 1)); list.push([x + (rnd(i * 5 + r) - .5) * .7, y - r * 2.6, y + r * .1, i + r]); }
  for (const [x, y, , i] of list.sort((a, b) => a[2] - b[2])) {
    g.beginPath(); g.moveTo(x - w + .8, y); g.quadraticCurveTo(x - w - .6, y - 1.5, x - w + .8, y - 3); g.quadraticCurveTo(x, y - 3.7, x + w - .8, y - 3); g.quadraticCurveTo(x + w + .6, y - 1.5, x + w - .8, y); g.quadraticCurveTo(x, y + .5, x - w + .8, y); g.closePath();
    g.fillStyle = shade(col, .84 + i % 3 * .05); g.fill(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke(); line([[x - w + 1.2, y - 2.4], [x + w - 1.3, y - 2.4]], shade(col, 1.14), 1);
  }
}
/* 적이 있는 쪽(f)으로 난 옆구리의 각도 */
const flank = (h, f) => { let n = [-h[1], h[0]]; if (Math.hypot(...n) < 1) n = f; else if (n[0] * f[0] + n[1] * f[1] < 0) n = [h[1], -h[0]]; return Math.atan2(n[1], n[0] / FLATTEN); };
/* 한 줄로 선 사람들의 참호. o: h 줄의 절반 [x, y], f 적이 있는 쪽, k 판 정도 1~4, era, bags 앞줄이라 모래주머니를 쌓는가.
   near면 사람의 다리를 가리는 이쪽 땅만, 아니면 구덩이를 그린다. 파낸 흙은 땅에 깔린 것이라 테두리를 두르지 않는다 */
const SOIL = '#b29867';
function trench(ctx, x, y, o, near) {
  const q = o.k / 4, h = o.h.map(v => Math.round(v * 8) * 2), a = Math.round(flank(h, o.f) * 8 / Math.PI) * Math.PI / 8, r = 2.6 + 2.8 * q, R = r + 3.4 + 1.4 * q, w = Math.abs(h[0]) + 18, t = Math.abs(h[1]) + 16, ours = Math.sin(a) > -.2;
  const bags = () => { if (!o.bags || o.k < 3) return; const e = Math.hypot(...h) || 1, d = h.map(v => v / e * 2.4), s = [Math.cos(a) * (r + 3), Math.sin(a) * (r + 3) * FLATTEN + (ours ? 1.4 : .6)]; pile([s[0] - h[0] - d[0], s[1] - h[1] - d[1]], [s[0] + h[0] + d[0], s[1] + h[1] + d[1]], o.k - 2, SACK[o.era]); };
  put(ctx, x, y, fresh(['t', +!!near, h, o.k, a.toFixed(1), o.era, +!!o.bags].join()), [-w, -t, w * 2, t * 2], () => {
    const pit = around(h, r, 0, TAU, .22), edge = pit.slice(0, 15);
    if (near) {
      fillIn([...edge, ...around(h, r + 3.4, 0, Math.PI, .2).filter((_, i) => i % 2 === 0).reverse()], SOIL); line(edge.map(p => [p[0], p[1] + .9]), 'rgba(214,190,140,.9)', 1); line(edge, INK, .9); if (ours) bags(); return;
    }
    fillIn(around(h, R, 0, TAU, .34), SOIL); for (let i = 0; i < 9 + (Math.abs(h[0]) + Math.abs(h[1])) / 5; i++) { const p = rimAt(h, R + (rnd(i * 7) - .55) * 5, i * 2.4 + 1); oval(p[0], p[1], 1.5, .9, i % 2 ? 'rgba(128,102,62,.8)' : 'rgba(196,172,122,.9)'); }
    /* 저쪽 벽에는 널을 대고, 바닥은 어둡다 */
    g.save(); trace(pit); g.closePath(); g.clip(); rect(-w, -t, w * 2, t * 2, '#7a5d3c'); for (let i = -w; i < w; i += 2.9) line([[i, -t], [i, t]], 'rgba(38,26,14,.55)', .6);
    fillIn(pit.map(p => [p[0], p[1] + 1.4 + 2.2 * q]), '#33261a'); g.restore(); trace(pit); g.closePath(); g.strokeStyle = INK; g.lineWidth = .9; g.lineJoin = 'round'; g.stroke(); if (!ours) bags();
  });
}
/* 모래주머니만 쌓은 벽. 대포 앞과, 땅을 팔 수 없는 다리 위에 쌓는다 */
function parapet(ctx, x, y, o) {
  const h = o.h.map(v => Math.round(v * 8) * 2), w = Math.abs(h[0]) + 16, t = Math.abs(h[1]) + 16, rows = Math.max(1, o.k - 1), e = Math.hypot(...h) || 1, d = h.map(v => v / e * 2);
  put(ctx, x, y, fresh(['w', h, rows, o.era].join()), [-w, -t, w * 2, t * 2], () => { cast([[[[-h[0] - d[0], -h[1] - d[1] - 1], [h[0] + d[0], h[1] + d[1] - 1], [h[0] + d[0], h[1] + d[1] + 1], [-h[0] - d[0], -h[1] - d[1] + 1]], 2.6 + rows * 1.2]]); pile([-h[0], -h[1]], h, rows, SACK[o.era]); });
}

/* ---------- 말 탄 사람. 가스등 시대의 기병이다 ---------- */
const COATS = [['#7a5434', '#46301d'], ['#5a4334', '#2f221a'], ['#8c8272', '#4c453a']];
function horse(col, leg, k) {
  for (let i = 0; i < 4; i++) { const x = -5.4 + i * 3.9, sw = k === null ? 0 : Math.sin(k + (i % 2 ? 0 : Math.PI) + i * .5) * 3; g.lineCap = 'butt'; line([[x, -6.4], [x + sw * .3, -3], [x + sw, 0]], leg, 2); }
  g.lineCap = 'round'; g.beginPath(); g.moveTo(-8, -10); g.quadraticCurveTo(-12.4, -9, -11.4, -3.6); g.strokeStyle = leg; g.lineWidth = 2.2; g.stroke();
  oval(0, -8.4, 8.8, 4.2, col); oval(1.4, -6.6, 6.6, 2.2, 'rgba(30,20,12,.16)');
  fillIn([[4.6, -10.8], [8.6, -17.6], [11.8, -16.4], [9, -7.6]], col); fillIn([[8.4, -17.8], [10.6, -19.8], [13, -19], [17, -14.4], [15.8, -12.4], [13.4, -12.9], [11, -15]], col); fillIn([[10, -19.2], [10.5, -22], [11.9, -19.4]], col);
  line([[5.4, -11.4], [9.2, -19]], leg, 1.9); dot(13, -16.6, .7, '#1d1712');
}
/* 칼. 0 세워 든다, 1 앞으로 뻗는다, 2 내려친다 */
const SWORD = [-1, -.16, .62];
/* 말 탄 사람의 투구와 모자. [중기병, 경기병]. 미국 기병은 갑옷 없이 노란 목수건을 두른다 */
const helm = (c, col = '#a9b3b8') => { dome(4.7, 4.7, col, -19.6); rect(-5, -20, 10.4, 1.5, '#c9a24a'); };
const RIDE = {
  uk: [c => { helm(c); rect(-.8, -27.6, 1.6, 3.6, GILT); g.lineCap = 'round'; curve(c.plume, 2.8, 0, -27.4, -5.4, -27.4, -6.4, -18.4); fillIn([[1.4, -20.4], [2.6, -23.6], [4, -20.4]], GILT); },
    c => { g.fillStyle = '#2d221a'; g.beginPath(); g.moveTo(-4.6, -19); g.quadraticCurveTo(-5, -27.4, 0, -27.4); g.quadraticCurveTo(5, -27.4, 4.6, -19); g.fill(); line([[1, -27], [1.6, -31.4]], c.plume, 1.9); fillIn([[-4.2, -25.4], [-7.4, -21], [-4.6, -20.4]], c.band); }],
  fr: [c => { helm(c); g.lineCap = 'round'; curve('#2a1d16', 2.6, 3.4, -24.4, -1, -29.6, -5.4, -24.6, -8.6, -20.6, -7.8, -14.6); line([[3.4, -25], [4.2, -28.4]], c.band, 1.8); },
    c => { fillIn([[-4.4, -18.8], [-3.6, -26.6], [2.8, -27.2], [4.4, -19.3]], '#8396a6'); line([[-3.6, -26.4], [2.8, -27]], '#26304a', 1.6); line([[-4.3, -20], [4.3, -20.5]], c.band, 1.4); peak(); dot(2.6, -28.4, 1.6, c.band); dot(1.8, -23.4, 1.2, GILT); }],
  de: [c => { fillIn([[-6.8, -13.8], [-5.4, -19.4], [-1.6, -18.8], [-2.6, -14.6]], '#87929a'); for (const k of [0, 1]) line([[-6 - k * .4, -17.4 + k * 1.8], [-2 - k * .4, -16.8 + k * 1.8]], '#5c666d', .7); helm(c); rect(-1.4, -25, 2.8, 1.2, GILT); fillIn([[-.9, -25], [0, -30], [.9, -25]], '#ecd083'); fillIn([[1.2, -20.4], [1.8, -23], [3.8, -20.4]], GILT); },
    c => { fillIn([[-4.4, -18.8], [-4.2, -23], [-2, -24.8], [2, -24.8], [4.2, -23], [4.4, -19.2]], '#231e1d'); fillIn([[-5.4, -27], [.4, -29.2], [5.6, -27.2], [.6, -25], [2, -24.4], [-2, -24.4]], c.band); line([[-5.4, -27], [.4, -25.2], [5.6, -27.2]], GILT, .8); peak(); dot(2, -21.6, 1.3, GILT); line([[3.6, -27.4], [5.4, -31.4]], c.plume, 1.9); }],
  us: [c => { HATS.campaign(c); line([[-4.2, -20.8], [4.2, -20.8]], GILT, 1); }, c => HATS.slouch(c)]
};
/* heavy는 가슴받이를 차고, 아니면 줄 장식 옷을 입는다 */
function cavalier(team, heavy, k, cut) {
  const c = KIT[team], [col, leg] = COATS[heavy ? 1 : 2];
  g.save(); g.scale(1.1, 1.1); horse(col, leg, k === null ? null : k / 8 * TAU);
  fillIn([[-4.6, -12.6], [3.4, -12.6], [4, -6.8], [-5.2, -7.4]], shade(c.coat, .84)); line([[-5, -7.9], [3.9, -7.3]], '#dcb65c', .8); g.restore();
  g.save(); g.translate(-.6, -9.4 - (k === null ? 0 : Math.abs(Math.sin(k / 8 * TAU)) * .8)); g.scale(.64, .64);
  rect(-4.3, -14, 8.6, 9.2, c.coat); rect(1.7, -14, 2.6, 9.2, shade(c.coat, .8)); dot(0, -17.4, 4, '#f1c9a5'); g.lineCap = 'butt'; line([[.4, -5.4], [2.6, .6]], heavy ? '#d8cfb8' : c.pants, 3.4); rect(1.2, .2, 4.2, 2, '#1d1712');
  const land = RIDE[lands[team]] ? lands[team] : 'uk';
  if (land === 'us') { line([[-4, -13], [3.6, -6]], '#c9b382', 1.6); rect(-4.3, -6.6, 8.6, 1.8, '#8a6a3c'); fillIn([[-3.8, -14.6], [4.2, -14.6], [1.4, -10.4]], heavy ? '#d8b04a' : c.band); }
  else if (heavy) { rect(-4.3, -13.6, 8.6, 7.4, '#b3bdc2'); rect(1.7, -13.6, 2.6, 7.4, '#8b969c'); rect(-4.3, -6.4, 8.6, 1.5, '#c9a24a'); }
  else for (const y of [-12.4, -9.8, -7.2]) rect(-3.2, y, 6.4, 1.2, GILT);
  RIDE[land][heavy ? 0 : 1](c);
  g.save(); g.translate(6, -8.6); g.rotate(SWORD[0] + (cut < 3 ? (SWORD[1] - SWORD[0]) * cut / 2 : SWORD[1] - SWORD[0] + (SWORD[2] - SWORD[1]) * (cut - 2) / 2)); g.lineCap = 'round'; line([[0, 0], [15.4, 0]], '#dfe5e8', 1.7); line([[-1.4, 0], [1.6, 0]], '#4a331f', 2); line([[1.8, -2], [1.8, 2]], '#c9a24a', 1.6); g.restore();
  g.restore();
}
/* o: team, line, k 달리는 동작(서 있으면 null), cut 칼 동작 0~4, face */
function rider(ctx, x, y, o) {
  ctx.save(); ctx.translate(x, y); if (o.face < 0) ctx.scale(-1, 1);
  put(ctx, 0, 0, stamp(['r', who(o.team), o.line, o.k, o.cut].join(), o.was), [-16, -34, 42, 37], () => cavalier(o.team, !o.line, o.k, o.cut), .5);
  ctx.restore();
}

/* ---------- 탈것. 대포, 전차, 장갑차, 비행기, 열차를 어느 쪽으로든 돌려 그린다 ---------- */
/* 앞으로 f, 옆으로 s, 위로 z인 곳이 화면 어디인가. 땅은 건물과 같은 기울기로 눕는다. roll은 비행기가 도는 쪽으로 기운 정도다 */
let roll = 0;
const lay = (a, f, s, z = 0) => [Math.cos(a) * f - Math.sin(a) * s, (Math.sin(a) * f + Math.cos(a) * s) * .56 - z + s * roll];
/* 오른쪽에서 볕이 든다. t는 면이 보는 쪽, nz는 위로 누운 정도 */
const tone = (t, nz = 0) => { const side = .94 + .15 * Math.cos(t); return side + (1.24 - side) * Math.max(0, nz); };
/* 앞뒤와 높이로 적은 볼록한 옆모습 pts를 옆으로 s0에서 s1까지 늘인 덩이. 위로 갈수록 tuck만큼 좁아진다 */
function prism(a, pts, s0, s1, col, tuck = 0) {
  const n = pts.length, zs = pts.map(p => p[1]), lo = Math.min(...zs), H = Math.max(...zs) - lo || 1, mid = (s0 + s1) / 2, wide = (p, s) => mid + (s - mid) * (1 - tuck * (p[1] - lo) / H), P = (p, s) => lay(a, p[0], wide(p, s), p[1]);
  const o = Math.sign(pts.reduce((v, p, i) => { const q = pts[(i + 1) % n]; return v + p[0] * q[1] - q[0] * p[1]; }, 0)), face = side => poly(pts.map(p => P(p, side)), shade(col, tone(a + (side === s1 ? 1 : -1) * Math.PI / 2)));
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nf = (q[1] - p[1]) / L * o, nz = (p[0] - q[0]) / L * o;
    if (nf * Math.sin(a) + nz * .56 > .02) poly([P(p, s0), P(q, s0), P(q, s1), P(p, s1)], shade(col, tone(nf < 0 ? a + Math.PI : a, nz)));
  });
  if (Math.abs(Math.cos(a)) > .02) face(Math.cos(a) > 0 ? s1 : s0);
}
/* 네모 덩이. in만큼 위쪽이 안으로 오므라든다 */
function slab(a, f0, f1, s0, s1, z0, z1, col, tuck = 0) {
  const low = [[f1, s0], [f1, s1], [f0, s1], [f0, s0]], m = [(f0 + f1) / 2, (s0 + s1) / 2], top = low.map(([f, s]) => [f + (m[0] - f) * tuck, s + (m[1] - s) * tuck]);
  for (let i = 0; i < 4; i++) {
    const n = a + i * Math.PI / 2; if (Math.sin(n) <= .02) continue;
    const j = (i + 1) % 4; poly([lay(a, ...low[i], z0), lay(a, ...low[j], z0), lay(a, ...top[j], z1), lay(a, ...top[i], z1)], shade(col, tone(n)));
  }
  poly(top.map(p => lay(a, ...p, z1)), shade(col, 1.24));
}
/* 세운 원통. k만큼 위쪽이 좁다 */
function drum(a, f, s, z0, z1, r, col, k = 1) {
  const p = lay(a, f, s, z0), q = lay(a, f, s, z1), R = r * k, skin = () => { g.beginPath(); g.moveTo(q[0] - R, q[1]); g.lineTo(p[0] - r, p[1]); g.ellipse(p[0], p[1], r, r * .56, 0, Math.PI, 0, true); g.lineTo(q[0] + R, q[1]); g.closePath(); };
  skin(); g.fillStyle = shade(col, .9); g.fill(); g.save(); g.clip(); rect(p[0] + r * .1, q[1] - r, r, p[1] - q[1] + r * 2, shade(col, 1.06)); g.restore();
  skin(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); oval(q[0], q[1], R, R * .56, shade(col, 1.24)); g.stroke();
}
/* 방향 a로 구르는 바퀴. spokes가 없으면 고무바퀴다 */
function wheel(a, f, s, r, turn, col, spokes) {
  const c = lay(a, f, s, r), at = (t, q = r) => [c[0] + Math.cos(a) * Math.cos(t) * q, c[1] + Math.sin(a) * .56 * Math.cos(t) * q - Math.sin(t) * q], ring = q => { const p = []; for (let i = 0; i < 16; i++) p.push(at(i / 16 * TAU, q)); trace(p); g.closePath(); };
  if (spokes) for (let i = 0; i < 4; i++) line([at(turn + i * Math.PI / 4), at(turn + i * Math.PI / 4 + Math.PI)], col, 1);
  ring(r);
  if (spokes) { g.strokeStyle = col; g.lineWidth = 1.9; g.stroke(); dot(c[0], c[1], 1.5, col); return; }
  g.fillStyle = '#2c2723'; g.fill(); g.strokeStyle = '#17130f'; g.lineWidth = .7; g.stroke(); ring(r * .5); g.fillStyle = col; g.fill();
}
/* 뒤쪽 것부터 그린다. [앞, 옆, 그리는 법] */
const deep = (a, list) => list.sort((p, q) => lay(a, p[0], p[1])[1] - lay(a, q[0], q[1])[1]).forEach(p => p[2]());
/* 포신. 뒤에서 앞으로 뻗는다. bore가 0이면 포신에 끼운 통이라 구멍이 없다 */
function barrel1(a, f0, f1, z0, z1, w, col, s = 0, bore = w > 1.6) {
  const p = lay(a, f0, s, z0), q = lay(a, f1, s, z1), L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = u[0] - u[1] * .8 > 0 ? [u[1], -u[0]] : [-u[1], u[0]], on = (o, k) => [o[0] + u[0] * k, o[1] + u[1] * k];
  g.lineCap = 'butt'; line([on(p, -.6), on(q, .6)], LINE, w + 1.2); line([p, q], col, w); if (L > 2) line([on(p, .3), on(q, -.5)].map(v => [v[0] + n[0] * w * .24, v[1] + n[1] * w * .24]), 'rgba(255,255,255,.22)', w * .3);
  /* 이쪽을 보면 포신이 짧아지는 대신 포구가 보인다 */
  if (bore && Math.sin(a) > .3) { oval(q[0], q[1], w * .62, w * .62, LINE); oval(q[0], q[1], w * .5, w * .5, shade(col, 1.15)); oval(q[0], q[1], w * .28, w * .28, '#1d1916'); }
}
/* 옆 사람 몫의 자리로 옮겨서 그린다 */
function shift(p, f) { g.save(); g.translate(p[0], p[1]); f(); g.restore(); }
/* 차에 탄 사람. 윗몸만 보인다 */
function bust(team, era, p, face, air) { g.save(); g.translate(p[0], p[1]); g.scale(.54 * face, .54); g.translate(0, 5.4); rect(-4.3, -14, 8.6, 9.2, air ? '#5b4028' : KIT[team].coat); rect(1.7, -14, 2.6, 9.2, shade(air ? '#5b4028' : KIT[team].coat, .8)); dot(0, -17.4, 4, '#f1c9a5'); if (air) HATS.leather(); else hat(team, era, 0); g.restore(); }

/* 끄는 대포. r 바퀴, tube 포신 [뒤, 앞, 뒤 높이, 앞 높이, 굵기, 색], trail 다리, shield 방패 */
const CANNON = [
  { r: 6, spokes: 1, wood: '#7d5530', trail: [0], leg: ['#6b4527', 3.2], tube: [-5, 13, 8, 9.6, 3.6, '#b08a4a'], rings: ['#8b6a34', [[-3.4, 4.6], [3, 4.4], [12.4, 4.6]]] },
  { r: 7, spokes: 1, wood: '#5f4329', trail: [-1.6, 1.6], leg: ['#4f361f', 3.6], tube: [-6, 11, 8.6, 14, 6.4, '#525a64'], rings: ['#3d444c', [[-4.2, 7.6], [2, 7.4], [10, 7.8]]] },
  { r: 5, wood: '#565149', trail: [-2.6, 2.6], leg: ['#4c4f45', 2], shield: 1, tube: [-3.4, 11, 7.4, 16, 3.6, '#555a5e'], rings: ['#3f4447', [[9.6, 4.6]]] }
];
function cannon(team, spec, a, k, kick) {
  const { r, wood, trail, leg, tube, spokes, shield, rings } = CANNON[spec], c = TEAM[team], turn = k / 4 * Math.PI / 4, b = -kick * 1.6, [t0, t1, z0, z1, w, col] = tube, at = f => z0 + (z1 - z0) * (f - t0) / (t1 - t0), bed = shield ? c.steel : wood;
  const tire = spokes ? wood : '#7d7769', end = rings[1][rings[1].length - 1][0], gun = from => { barrel1(a, from + b, t1 + b, at(from), z1, w, col, 0, end < t1 - 1.2); for (const [f, q] of rings[1]) if (f > from) barrel1(a, f + b - .8, f + b + .8, at(f) - .1, at(f) + .1, q, rings[0], 0, f === end && end >= t1 - 1.2); };
  deep(a, [
    [-9, 0, () => { g.lineCap = 'round'; for (const s of trail) line([lay(a, -1, s * .4, r - .6), lay(a, -15, s * (spokes ? .7 : 1.6), .4)], ...leg); }],
    [0, -5.4, () => wheel(a, 0, -5.4, r, turn, tire, spokes)], [0, 5.4, () => wheel(a, 0, 5.4, r, turn, tire, spokes)],
    [1, 0, () => { slab(a, -4, 3, -2.4, 2.4, r - 2.2, r + .4, bed); gun(t0); }],
    ...shield ? [[3.4, 0, () => { slab(a, 3, 4, -6.4, 6.4, 3, 12.6, c.steel); if (Math.sin(a) > 0) gun(4.4); }]] : []
  ]);
}
/* 하늘을 겨누는 대공포. 네 발을 벌리고 앉는다 */
function flak(team, a, k, kick) {
  const c = TEAM[team], b = -kick * 1.2; g.lineCap = 'round';
  for (const [f, s] of [[-11, 0], [0, -9], [0, 9], [11, 0]]) line([lay(a, 0, 0, 2.6), lay(a, f, s, .6)], '#4c4f45', 2.2);
  const up = Math.sin(a) < 0, tube = () => { barrel1(a, b, 10 + b, 9, 25, 2.1, '#6d7377', 0, 0); barrel1(a, 8.6 + b, 10.6 + b, 22.8, 26, 3, '#4f5558'); };
  drum(a, 0, 0, 1.4, 5.4, 4, c.steel, .8); if (up) tube();
  prism(a, [[2.6, 5], [3.4, 11.4], [-4.6, 10.6], [-4, 5]], -2, 2, '#6a6d62'); for (const s of [-3.4, 3.4]) slab(a, 1.2, 2.2, s < 0 ? -6.6 : 2.4, s < 0 ? -2.4 : 6.6, 5.4, 13, c.steel); if (!up) tube();
}
/* 무한궤도로 구르는 차체. late는 낮고 각진 것. 위에 얹을 높이를 돌려준다 */
function treads(c, a, k, late) {
  const L = late ? 16 : 13.5, W = late ? 9.6 : 8.6, H = late ? 5 : 6, track = s => () => {
    slab(a, -L, L, s < 0 ? -W : W - 4, s < 0 ? 4 - W : W, 0, H, '#40392f', .04);
    /* 궤도 마디. 굴러가면 한 칸씩 밀린다 */
    const n = s > 0 === Math.cos(a) >= 0 ? W : -W; if (Math.cos(a) * n > 0) for (let f = -L + 1 + k * .8; f < L; f += 3.2) line([lay(a, f, n, .6), lay(a, f, n, late ? 2.4 : H - .6)], '#1f1a15', 1);
  };
  deep(a, [[0, -W, track(-1)], [0, W, track(1)]]); slab(a, -L + 1, L - 1.5, -W + 3.4, W - 3.4, 3, H + 2.6, c, .05);
  if (late) deep(a, [[0, -W, () => slab(a, -L, L - 2, -W - .5, 3.6 - W, 2.6, H + 1.8, c)], [0, W, () => slab(a, -L, L - 2, W - 3.6, W + .5, 2.6, H + 1.8, c)]]);
  return H + 2.4;
}
/* 1차 대전의 마름모 전차. 궤도가 몸을 통째로 감고, 대포는 옆구리에 달렸다 */
function rhomboid(c, a, aim, k, kick) {
  const side = [[9, 0], [15.6, 6.4], [14.6, 9.4], [7, 12.4], [-10.4, 10.4], [-15.4, 5], [-12.4, 0]], near = Math.cos(a) >= 0 ? 1 : -1, b = -kick * 1.4;
  const gun = s => () => { prism(a, [[6.6, 3.4], [5, 9], [-3.4, 9], [-4.4, 3.4]], s * 8.4 + (s < 0 ? -3 : 0), s * 8.4 + (s > 0 ? 3 : 0), c); shift(lay(a, 1.4, s * 10.8, 6.6), () => barrel1(aim, 1 + b, 12.6 + b, 0, .8, 2.3, shade(c, .78))); };
  const track = s => () => {
    prism(a, side, s < 0 ? -8.6 : 4.8, s < 0 ? -4.8 : 8.6, '#4a4338'); if (s !== near) return;
    const w = s * 8.6; poly([[8.4, 2], [13.4, 6.6], [6.6, 10.2], [-9.6, 8.6], [-13, 5], [-11.4, 2]].map(p => lay(a, p[0], w, p[1])), shade(c, tone(a + s * Math.PI / 2)));
    for (let i = 0; i < 9; i++) { const f = -11 + i * 2.8 + k * .7; if (f < 9) line([lay(a, f, w, 0), lay(a, f, w, 1.7)], '#1f1a15', 1); }
  };
  gun(-near)(); track(-near)(); slab(a, -11, 9, -4.8, 4.8, 3, 10.6, c); prism(a, [[9.6, 9.6], [8.6, 14.4], [2.4, 14.4], [1.6, 9.6]], -3.8, 3.8, c);
  for (const s of [-1.8, 1.8]) if (Math.sin(a) > -.1) line([lay(a, 9.3, s - .9, 12.4), lay(a, 9.3, s + .9, 12.4)], '#1f1a15', 1.1);
  track(near)(); gun(near)();
}
/* 포탑을 얹은 전차. 2차 대전의 것은 둥글고 현대의 것은 각졌다 */
function tank(c, late, a, aim, k, kick) {
  const z = treads(c, a, k, late), back = -kick * 1.8, up = Math.sin(aim) < 0, gun = () => { barrel1(aim, 4 + back, (late ? 26 : 19) + back, z + 3, z + (late ? 3.6 : 4), late ? 2.4 : 2.6, shade(c, .8)); if (late) barrel1(aim, 13 + back, 17 + back, z + 3.2, z + 3.4, 3.8, shade(c, .8), 0, 0); };
  if (up) gun();
  if (late) slab(aim, -9, 7.6, -6.6, 6.6, z, z + 5, c, .2);
  else {
    /* 통째로 부어 만든 둥근 포탑 */
    const q = lay(aim, -.6, 0, z); g.beginPath(); g.ellipse(q[0], q[1], 7.4, 4.4, 0, 0, Math.PI); g.quadraticCurveTo(q[0] - 7.2, q[1] - 6.4, q[0], q[1] - 6.8); g.quadraticCurveTo(q[0] + 7.2, q[1] - 6.4, q[0] + 7.4, q[1]); g.closePath();
    g.fillStyle = shade(c, 1.02); g.fill(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); oval(q[0] - 1, q[1] - 3.8, 5, 2.4, shade(c, 1.26));
  }
  const h = lay(aim, -2.6, -2.2, z + (late ? 5 : 5.4)); oval(h[0], h[1], 2.3, 1.4, shade(c, .8)); g.strokeStyle = INK; g.lineWidth = .7; g.stroke();
  const m = late ? lay(aim, -6.4, 3, z + 5) : lay(aim, -3.6, 1.6, z + 5); line([m, [m[0], m[1] - (late ? 11 : 9)]], '#2a2622', .7);
  if (!up) gun();
}
/* 영국의 보병 전차. 긴 궤도가 옆 장갑판 밑으로 돌고, 각진 포탑이 앞쪽에 앉는다 */
function churchill(c, a, aim, k, kick) {
  const near = Math.cos(a) >= 0 ? 1 : -1, b = -kick * 1.6, up = Math.sin(aim) < 0, side = [[11.4, 0], [17, 4.6], [16.6, 7.8], [13.4, 9], [-14.6, 9], [-17, 6.4], [-16, 2.8], [-12.4, 0]];
  const track = s => () => {
    prism(a, side, s < 0 ? -9.8 : 5.2, s < 0 ? -5.2 : 9.8, '#40392f'); if (s !== near || Math.abs(Math.cos(a)) < .1) return;
    const w = s * 9.8, P = p => lay(a, p[0], w, p[1]); poly([[14, 3.6], [15.4, 5.4], [13.2, 8.2], [-14.2, 8.2], [-15.4, 6], [-14, 3.6]].map(P), shade(c, tone(a + s * Math.PI / 2)));
    /* 장갑판 이음매와 그 밑으로 보이는 작은 바퀴들 */
    for (const f of [-7.6, .6, 8.2]) line([P([f, 3.9]), P([f, 7.9])], 'rgba(30,22,14,.5)', .7); const door = [[-5.4, 4.7], [-5.4, 7.3], [-2, 7.3], [-2, 4.7]].map(P); trace(door); g.closePath(); g.strokeStyle = 'rgba(30,22,14,.6)'; g.lineWidth = .7; g.stroke();
    for (let i = 0; i < 8; i++) { const p = P([-11.4 + i * 3.3, 2]); oval(p[0], p[1], 1.2 * Math.max(.4, Math.abs(Math.cos(a))), 1.2, '#8a8271'); } for (let i = 0; i < 9; i++) { const f = -12 + i * 2.8 + k * .7; if (f < 11.4) line([P([f, 0]), P([f, .9])], '#1a1511', 1); }
  };
  const hull = () => { slab(a, -14.6, 11.4, -5.4, 5.4, 3, 9.4, c); if (Math.sin(a) > .1) { prism(a, [[14.4, 3.4], [14, 7], [11.2, 9], [11.2, 3.4]], -5.4, 5.4, c); const p = lay(a, 14.2, 2.4, 6); oval(p[0], p[1], 1.3, 1.1, '#231d18'); line([lay(a, 13.2, -3.4, 7.9), lay(a, 13.2, -.8, 7.9)], '#231d18', 1.1); } };
  track(-near)(); hull(); track(near)();
  shift(lay(a, 2.4, 0, 0), () => {
    const gun = () => { barrel1(aim, 4 + b, 19 + b, 12.6, 13, 2.5, shade(c, .8)); barrel1(aim, 16.4 + b, 19.4 + b, 13, 13.1, 3.4, shade(c, .8)); };
    if (up) gun(); slab(aim, -7, 6, -5.8, 5.8, 9.2, 15.6, c, .08); const h = lay(aim, -2.6, -1.8, 15.6); oval(h[0], h[1], 2.3, 1.4, shade(c, .82)); g.strokeStyle = INK; g.lineWidth = .7; g.stroke(); const m = lay(aim, -5.6, 3.2, 15.6); line([m, [m[0], m[1] - 9]], '#2a2622', .7); if (!up) { gun(); const p = lay(aim, 6, 3.4, 12.6); dot(p[0], p[1], .9, '#231d18'); }
  });
}
/* 현대의 돌격 전차. 옆구리와 포탑에 장갑 벽돌을 붙이고, 앞에 단 삽날로 길을 튼다 */
function breaker(c, a, aim, k, kick) {
  const near = Math.cos(a) >= 0 ? 1 : -1, b = -kick * 1.8, up = Math.sin(aim) < 0, dark = shade(c, .84), seams = (list, col = 'rgba(30,22,14,.55)') => { for (const [p, q] of list) line([p, q], col, .7); };
  const blade = () => { for (const s of [-6, 6]) line([lay(a, 13, s, 3.6), lay(a, 18, s, 2.8)], '#4b463c', 2); slab(a, 17.6, 19.2, -10.2, 10.2, .2, 6.6, '#8b8168'); if (Math.sin(a) > .1) for (const z of [2.4, 4.6]) seams([[lay(a, 19.2, -10, z), lay(a, 19.2, 10, z)]], 'rgba(30,22,14,.35)'); };
  if (Math.sin(a) <= 0) blade();
  const z = treads(c, a, k, 1), w = near * 10.8; slab(a, -14.4, 13.4, near < 0 ? -10.8 : 9.6, near < 0 ? -9.6 : 10.8, 2.2, 7, dark);
  seams([-10.4, -6.4, -2.4, 1.6, 5.6, 9.6].map(f => [lay(a, f, w, 2.4), lay(a, f, w, 6.8)]).concat([[lay(a, -14.2, w, 4.6), lay(a, 13.2, w, 4.6)]]));
  if (Math.sin(a) > 0) blade();
  const gun = () => { barrel1(aim, 6 + b, 22 + b, z + 3.4, z + 4, 3.4, shade(c, .8)); barrel1(aim, 19 + b, 22.4 + b, z + 3.9, z + 4, 4.6, shade(c, .74)); };
  if (up) gun(); prism(aim, [[10.4, z + .4], [11.6, z + 2.6], [6, z + 6.4], [-9.6, z + 6.4], [-10.8, z + 5], [-10.4, z]], -7.6, 7.6, c, .16);
  const n = Math.cos(aim) >= 0 ? 1 : -1, face = (f, q) => lay(aim, f, n * 7.6 * (1 - .16 * q / 6.4), z + q); seams([-6.6, -2.8, 1, 4.8].map(f => [face(f, .4), face(f, 5.8)]).concat([[face(-10.2, 3.1), face(9.4, 3.1)]]));
  const h = lay(aim, -3, -2.4, z + 6.4); oval(h[0], h[1], 2.3, 1.4, shade(c, .8)); g.strokeStyle = INK; g.lineWidth = .7; g.stroke(); slab(aim, -1.6, 1.4, 1.6, 4.4, z + 6.4, z + 9.4, shade(c, .9)); const m = lay(aim, -8, 3.6, z + 6.4); line([m, [m[0], m[1] - 11]], '#2a2622', .7); if (!up) gun();
}
/* 자주포. 뒤가 트인 상자에 굵은 포를 실었다 */
function howitzer(c, a, k, kick) {
  const z = treads(c, a, k, 0), b = -kick * 2, up = Math.sin(a) < 0, gun = () => { barrel1(a, 4 + b, 21 + b, z + 5, z + 13, 3.8, shade(c, .78), 0, 0); barrel1(a, 18.6 + b, 21.6 + b, z + 11.8, z + 13.4, 5.2, shade(c, .7)); };
  if (up) gun(); slab(a, -12.4, 5, -7.4, 7.4, z - .6, z + 7.4, c, .1);
  poly([[4, -5.6], [4, 5.6], [-10.6, 5.6], [-10.6, -5.6]].map(p => lay(a, ...p, z + 7.4)), '#2b2722'); if (!up) gun();
}
/* 대공 전차. 위가 트인 포탑에 가는 포 넷을 세웠다 */
function quad(c, a, aim, k, kick) {
  const z = treads(c, a, k, 0), b = -kick * 1.2, up = Math.sin(aim) < 0, guns = () => [-3.6, -1.4, 1.4, 3.6].forEach(s => barrel1(aim, 1 + b, 13 + b, z + 4.4, z + 14, 1.3, '#7f868b', s));
  if (up) guns(); slab(aim, -7, 6, -6.6, 6.6, z - .4, z + 5, c, .16); poly([[4, -4.6], [4, 4.6], [-5, 4.6], [-5, -4.6]].map(p => lay(aim, ...p, z + 5)), '#2b2722'); if (!up) guns();
}
/* 레이더를 단 현대의 대공 장갑차 */
function radar(c, a, aim, k, kick) {
  const z = treads(c, a, k, 1), b = -kick * 1.2, up = Math.sin(aim) < 0, arm = s => () => { slab(aim, -3, 4, s < 0 ? -8.8 : 6, s < 0 ? -6 : 8.8, z + 1.4, z + 5, shade(c, .92)); barrel1(aim, 3 + b, 17 + b, z + 4, z + 10, 1.8, shade(c, .72), s * 7.4); };
  const near = Math.cos(aim) >= 0 ? 1 : -1, dish = () => {
    /* 접시는 포와 같은 쪽을 본다. 이쪽을 보면 오목한 앞이, 저쪽을 보면 어두운 뒤가 보인다 */
    const p = lay(aim, -5, 0, z + 5.6), n = Math.sin(aim), w = Math.max(.34, Math.abs(n)); frame([[[p, [p[0], p[1] - 5]], '#6f7478', 1.5]]);
    oval(p[0], p[1] - 7.6, 5 * w, 4.4, n > -.1 ? '#d8d2bf' : '#a29c89'); g.strokeStyle = INK; g.lineWidth = .9; g.stroke(); if (n > .1) { oval(p[0], p[1] - 7.6, 2.9 * w, 2.5, '#b4ae9b'); dot(p[0], p[1] - 7.6, .9, '#33373a'); }
  };
  arm(-near)(); if (!up) dish(); slab(aim, -7.6, 6, -6, 6, z, z + 5.8, c, .16); if (up) dish(); arm(near)();
}
/* 다연장. 트럭 짐칸에 로켓 상자를 싣고 비스듬히 세운다 */
function rockets(c, a, aim, k, kick) {
  const cab = () => { prism(a, [[16.4, 3.6], [16, 8.4], [14.4, 13], [8, 13], [8, 3.6]], -6.2, 6.2, c); if (Math.sin(a) > .1) poly([[15.8, -5], [15.8, 5], [14.8, 4.6], [14.8, -4.6]].map((p, i) => lay(a, ...p, i < 2 ? 8.9 : 12)), '#8fb0b8'); }, box = () => shift(lay(a, -4.6, 0, 6.4), () => {
    /* 상자를 앞이 들리게 기울인다 */
    const t = .42, q = (f, z) => [f * Math.cos(t) - z * Math.sin(t) - kick * .6, f * Math.sin(t) + z * Math.cos(t) + 3.4]; prism(aim, [q(9, 0), q(9, 7.6), q(-9, 7.6), q(-9, 0)], -5.8, 5.8, c);
    if (Math.sin(aim) > .05) for (const s of [-3.6, 0, 3.6]) for (const h of [2, 5.4]) { const p = lay(aim, q(9, h)[0], s, q(9, h)[1]); oval(p[0], p[1], 1.4, 1.5, '#241f1b'); }
  });
  rolling(a, k, [11.6, 5, -3.4, -10], 3.4, 6.2, () => { slab(a, -14.4, 9, -5.6, 5.6, 3.4, 6.4, '#4b473f'); if (Math.sin(a) > 0) { box(); cab(); } else { cab(); box(); } });
}
/* 바퀴 달린 차. at은 앞뒤 바퀴 자리, W는 바퀴 사이 반폭 */
function rolling(a, k, at, r, W, body, spokes, col = '#8d8778') {
  const near = Math.cos(a) >= 0 ? 1 : -1, row = s => deep(a, at.map(f => [f, s * W, () => wheel(a, f, s * W, r, k / 4 * Math.PI / 4, col, spokes)]));
  row(-near); body(); row(near);
}
/* 장갑차. 1차 대전의 것은 승용차에 철판을 두르고 둥근 포탑을 얹었고, 2차는 여섯 바퀴, 현대는 여덟 바퀴다 */
function carrier(c, era, a, aim, k, kick) {
  const b = -kick, up = Math.sin(aim) < 0, turret = (f, r, z0, z1, len, w) => shift(lay(a, f, 0, 0), () => { const gun = () => barrel1(aim, 1 + b, len + b, (z0 + z1) / 2, (z0 + z1) / 2 + .4, w, shade(c, .72)); if (up) gun(); drum(aim, 0, 0, z0, z1, r, c, .9); if (!up) gun(); });
  if (era === 1) rolling(a, k, [8, -7.6], 3.7, 4.8, () => {
    deep(a, [[9, 0, () => prism(a, [[13, 3], [13, 7.6], [4.4, 9], [4.4, 3]], -3, 3, c)], [-9, 0, () => slab(a, -13, -4.6, -4.4, 4.4, 3, 6, c)], [0, 0, () => { prism(a, [[5.4, 3], [4.4, 10.6], [-4.4, 10.6], [-5.4, 3]], -4.6, 4.6, c); turret(-.2, 4.2, 10.4, 15.2, 10, 1.8); }]]);
  }, 1, '#5b5347');
  else if (era === 2) rolling(a, k, [8.4, -3.4, -10], 3.5, 5.4, () => { prism(a, [[14, 5], [11.6, 9.4], [-13, 10], [-14, 5], [-12, 3], [12, 3]], -5.2, 5.2, c, .12); turret(-.6, 5.2, 9.6, 14, 14, 2); });
  else rolling(a, k, [10.4, 4.4, -2.6, -8.8], 3.4, 5.8, () => {
    prism(a, [[16.6, 6.6], [11.6, 12.4], [-15, 12.4], [-15.6, 5.4], [-13, 3.4], [13, 3.4]], -5.8, 5.8, c, .14); shift(lay(a, -1, 0, 0), () => { const gun = () => barrel1(aim, 2 + b, 13 + b, 16, 16.4, 1.7, '#3a3f43'); if (up) gun(); slab(aim, -4.4, 4, -3.4, 3.4, 12.2, 17, c, .24); if (!up) gun(); });
  });
}
/* 가볍고 빠른 것들. 기관총 하나를 싣고 두 사람이 탄다 */
function buggy(team, era, a, aim, k, kick) {
  const c = TEAM[team].steel, b = -kick * .8, face = Math.cos(aim) < -.1 ? -1 : 1, up = Math.sin(aim) < 0, mg = (f, s, z, len) => shift(lay(a, f, s, z), () => { line([[0, 0], [0, 4]], '#2a2622', 1.2); barrel1(aim, -2 + b, len + b, 0, .4, 1.5, '#3a3f43'); });
  const man = (f, s, z) => bust(team, era, lay(a, f, s, z), face), gunner = (f, s, z, len, h = 5) => { if (up) mg(f + 1, s, z + h, len); man(f - 2, s, z); if (!up) mg(f + 1, s, z + h, len); };
  if (era === 1) {
    /* 오토바이는 왼쪽에, 곁차는 오른쪽에 붙는다 */
    const bike = () => { wheel(a, -6.6, -2.4, 3.3, k, '#6b6558'); line([lay(a, -6, -2.4, 3.6), lay(a, 0, -2.4, 6.4), lay(a, 5, -2.4, 7.6), lay(a, 7.2, -2.4, 3.4)], '#3a3630', 1.5); slab(a, -4.6, 3.2, -3.4, -1.4, 3.4, 7, c); man(-2.4, -2.4, 6.6); wheel(a, 7, -2.4, 3.3, k, '#6b6558'); line([lay(a, 4.6, -4.8, 9), lay(a, 4.6, 0, 9)], '#2a2622', 1.2); }, side = () => { wheel(a, -2, 6.4, 3.1, k, '#6b6558'); prism(a, [[9.4, 5], [6, 7.6], [-5.6, 7.6], [-6.4, 2.6], [5, 2.6]], 1, 5.6, c); gunner(-.4, 3.3, 6.4, 8.6); };
    deep(a, [[0, -2.4, bike], [0, 3.4, side]]);
  } else if (era === 2) rolling(a, k, [7.6, -7.2], 3.6, 5, () => {
    const hood = () => prism(a, [[12, 3.6], [12, 7.8], [3.4, 8.6], [3.4, 3.6]], -4.4, 4.4, c), tub = () => { slab(a, -11.4, 3.4, -4.8, 4.8, 3.2, 7.2, c); poly([[2, -3.6], [2, 3.6], [-10.2, 3.6], [-10.2, -3.6]].map(p => lay(a, ...p, 7.2)), '#33302a'); }, glass = () => poly([lay(a, 3.2, -4.4, 8.4), lay(a, 3.2, 4.4, 8.4), lay(a, 2.2, 4.4, 12.6), lay(a, 2.2, -4.4, 12.6)], 'rgba(170,200,205,.55)');
    /* 운전병은 왼쪽, 사수는 오른쪽에 앉는다. 총이 운전병의 얼굴을 가리지 않는다 */
    const seats = () => deep(a, [[-.4, -2.6, () => man(-.4, -2.6, 6)], [-6, 2.4, () => gunner(-5, 2.4, 7, 9.4, 3)]]);
    if (Math.sin(a) > 0) { tub(); seats(); glass(); hood(); } else { hood(); glass(); tub(); seats(); }
  });
  else rolling(a, k, [8.6, -8.2], 4, 6, () => {
    const hood = () => prism(a, [[13.6, 4.6], [13.2, 9], [4.4, 10], [4.4, 4]], -6, 6, c), cab = () => { prism(a, [[5, 4], [3.2, 14.6], [-5.4, 14.6], [-6, 4]], -6, 6, c, .12); if (Math.sin(a) > .1) poly([[4.2, -4.6], [4.2, 4.6], [3.5, 4.4], [3.5, -4.4]].map((p, i) => lay(a, ...p, i < 2 ? 10 : 13.6)), '#8fb0b8'); const s = Math.cos(a) >= 0 ? 5.8 : -5.8; poly([[2.8, 9.8], [2.2, 13.2], [-4.6, 13.2], [-4.8, 9.8]].map(p => lay(a, p[0], s * (1 - .05), p[1])), '#6f8e97'); }, tail = () => prism(a, [[-5.4, 4], [-5.4, 13.6], [-14, 8.6], [-14, 4]], -6, 6, c, .08);
    if (Math.sin(a) > 0) { tail(); cab(); hood(); } else { hood(); cab(); tail(); }
    shift(lay(a, -1, 0, 0), () => { const gun = () => barrel1(aim, b, 11 + b, 18, 18.4, 1.7, '#3a3f43'); if (up) gun(); drum(aim, 0, 0, 14.4, 16, 3.6, shade(c, .86)); slab(aim, 1.6, 2.6, -3, 3, 15.6, 19.6, c); if (!up) gun(); });
  });
}
/* 날개 끝에 찍는 편의 표시 */
const mark1 = (a, f, s, z, team) => { const p = lay(a, f, s, z); oval(p[0], p[1], 2.5, 1.6, '#efe6d0'); oval(p[0], p[1], 1.4, .9, TEAM[team].flag); };
/* 돌아가는 날개깃. 방향에 따라 납작해진다 */
const prop = (a, f, z, r, s = 0) => { if (inking) return; const p = []; for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; p.push(lay(a, f, s + Math.cos(t) * r, z + Math.sin(t) * r)); } trace(p); g.closePath(); g.fillStyle = 'rgba(226,222,206,.26)'; g.fill(); g.strokeStyle = 'rgba(40,27,18,.6)'; g.lineWidth = .8; g.stroke(); };
/* 1차 대전의 복엽기. 높이는 몸통 가운데가 0이다 */
function biplane(team, a) {
  const c = TEAM[team].steel, cloth = '#cdbd92', wing = (f, z) => poly([[f + 3, -14.6], [f + 3, 14.6], [f - 2.8, 14.6], [f - 2.8, -14.6]].map(p => lay(a, ...p, z)), shade(cloth, z > 3 ? 1.08 : .92)), struts = s => { for (const f of [1.4, 5]) line([lay(a, f - 1.2, s, -1.6), lay(a, f, s, 7)], '#5a3f28', 1); }, near = Math.cos(a) >= 0 ? 1 : -1;
  wing(1.4, -1.8); for (const s of [-2.8, 2.8]) wheel(a, 5, s, 2, 0, '#8d8778'); struts(-near * 10); struts(-near * 3);
  poly([[-10.4, -5], [-10.4, 5], [-13.6, 4], [-13.6, -4]].map(p => lay(a, ...p, 1.8)), shade(cloth, 1.04)); prism(a, [[10.4, -1.8], [10.4, 3], [3, 3.8], [-13, 2.4], [-13, .8], [2, -2.4]], -2, 2, c); poly([[-9.4, 2.4], [-12.8, 7.2], [-14.6, 6.4], [-13.4, 2]].map(p => lay(a, p[0], 0, p[1])), TEAM[team].flag);
  bust(team, 1, lay(a, -3, 0, 2.4), Math.cos(a) < 0 ? -1 : 1, true); struts(near * 3); wing(3.2, 7); mark1(a, 3.2, -11, 7, team); mark1(a, 3.2, 11, 7, team); struts(near * 10);
}
/* 2차 대전의 전투기 */
function fighter(team, a) {
  const c = TEAM[team].steel, near = Math.cos(a) >= 0 ? 1 : -1, wing = s => () => { poly([[6.4, 1.6], [2.4, 15.4], [-.4, 16], [-2.8, 1.6]].map(p => lay(a, p[0], p[1] * s, -.4 + p[1] * .08)), shade(c, 1.12)); mark1(a, 1.6, s * 11, .6, team); };
  wing(-near)(); wing(near)();
  poly([[-10.4, -5.4], [-9.4, 0], [-10.4, 5.4], [-13, 5.4], [-14, 0], [-13, -5.4]].map(p => lay(a, ...p, 2.6)), shade(c, 1.1));
  prism(a, [[13, 0], [13, 2.8], [6, 4.6], [-14, 3.6], [-14, 2], [4, -1.8]], -2.2, 2.2, c, .1); prism(a, [[4.4, 4], [2.6, 7], [-3.4, 6.6], [-6.4, 4]], -1.6, 1.6, '#9dbcc2', .3); poly([[-10, 3.4], [-13, 9], [-15.4, 8.6], [-14.4, 3]].map(p => lay(a, p[0], 0, p[1])), TEAM[team].flag);
}
/* 미국의 폭격기. 날개 양쪽에 발동기가 하나씩, 꼬리날개가 둘이다 */
function bomber(team, a) {
  const c = TEAM[team].steel, near = Math.cos(a) >= 0 ? 1 : -1, wing = s => { poly([[6.4, 1.8], [3.4, 18.6], [.6, 19.8], [-3.8, 1.8]].map(p => lay(a, p[0], p[1] * s, .6 + p[1] * .06)), shade(c, 1.12)); mark1(a, 1.6, s * 14.8, 1.5, team); };
  const pod = s => prism(a, [[10, -.8], [10, 1.6], [6.4, 2.6], [-3.6, 1.8], [-4.4, 1], [6, -1.4]], s * 7.8 - 1.6, s * 7.8 + 1.6, shade(c, .84), .1), fin = s => poly([[-11.6, 2.6], [-11.4, 6.8], [-13, 8.6], [-15.6, 8], [-16, 2.4]].map(p => lay(a, p[0], s * 6.8, p[1])), TEAM[team].flag);
  wing(-near); pod(-near); wing(near); fin(-near); poly([[-11.8, -6.8], [-11.8, 6.8], [-15.6, 6.8], [-15.6, -6.8]].map(p => lay(a, ...p, 3.4)), shade(c, 1.08));
  const body = () => { prism(a, [[11.4, -1], [11.4, 3.2], [8, 4.4], [-15.4, 3.9], [-16, 2.5], [3, -1.8]], -2.4, 2.4, c, .1); drum(a, -5.4, 0, 3.8, 5.4, 1.8, '#9dbcc2', .8); prism(a, [[8.4, 4.1], [6.6, 6.5], [2, 6.5], [.4, 4.1]], -1.7, 1.7, '#9dbcc2', .24); }, nose = () => prism(a, [[15.8, 0], [15.4, 1.9], [11.4, 3], [11.4, -1]], -2, 2, '#9dbcc2', .14);
  if (Math.sin(a) > 0) { body(); nose(); } else { nose(); body(); } pod(near); fin(near);
}
/* 뒤로 젖힌 날개 밑에 엔진 넷을 매단 현대의 폭격기 */
function jet(team, a) {
  const c = TEAM[team].steel, wing = s => { for (const d of [8, 14.4]) { const f = 8 - (d - 1.8) * .7; prism(a, [[f + 2.6, -1.8], [f + 2.6, .6], [f - 4, 1], [f - 4, -.8]], s * d - 1.35, s * d + 1.35, shade(c, .76)); } poly([[8, 1.8], [-6, 21.4], [-9.4, 21.4], [-3.4, 1.8]].map(p => lay(a, p[0], p[1] * s, .8 + p[1] * .05)), shade(c, 1.12)); mark1(a, -2.6, s * 12, 1.6, team); };
  const near = Math.cos(a) >= 0 ? 1 : -1; wing(-near); wing(near);
  for (const s of [-near, near]) poly([[-11.6, 1.6], [-16, 8.2], [-18.2, 8.2], [-17, 1.6]].map(p => lay(a, p[0], p[1] * s, 2.8)), shade(c, 1.08));
  prism(a, [[18.6, -.2], [17.6, 2], [13, 4.4], [-17, 3.8], [-17.8, 2], [4, -2.4]], -2.5, 2.5, c, .12); if (Math.sin(a) > -.5) poly([lay(a, 16.4, -1.7, 3), lay(a, 16.4, 1.7, 3), lay(a, 13.6, 1.9, 4.5), lay(a, 13.6, -1.9, 4.5)], '#8fb0b8'); poly([[-10.8, 3.8], [-15.6, 12], [-18.8, 12], [-17.6, 3.4]].map(p => lay(a, p[0], 0, p[1])), TEAM[team].flag);
}
/* 현대의 공격 헬기 */
function chopper(team, a) {
  const c = TEAM[team].steel, near = Math.cos(a) >= 0 ? 1 : -1, pod = s => () => { slab(a, -2.4, 2, s < 0 ? -9 : 2.6, s < 0 ? -2.6 : 9, 2.6, 3.8, c); prism(a, [[4.6, .4], [4.6, 3], [-3.4, 3], [-3.4, .4]], s * 7.6 - 1.4, s * 7.6 + 1.4, '#4a463d'); }, tail = () => { prism(a, [[-5, 4.4], [-5, 8.4], [-20, 7.4], [-20, 6]], -1.1, 1.1, c); poly([[-17, 7], [-20.4, 13.4], [-22.6, 13], [-20.6, 5.6]].map(p => lay(a, p[0], 0, p[1])), TEAM[team].flag); }, body = () => { prism(a, [[9.4, .6], [12.4, 3], [8, 6.6], [3.6, 9.8], [-5, 9.8], [-7.6, 7.4], [-6, .8]], -3.1, 3.1, c, .2); poly([[11, 3.6], [8, 6.4], [4, 9], [2, 8.4], [3, 4.4], [8, 3.4]].map(p => lay(a, p[0], near * 2.8, p[1])), '#7f9fa8'); };
  for (const s of [-2.6, 2.6]) line([lay(a, 6, s, -2.4), lay(a, -4, s, -2.4)], '#2a2622', 1.4);
  pod(-near)(); if (Math.sin(a) > 0) { tail(); body(); } else { body(); tail(); } pod(near)();
  drum(a, -.6, 0, 9.4, 12, 1.4, '#4a463d');
}
const rotor = (a, k) => { const m = lay(a, -.6, 0, 12.4); if (!inking) { g.beginPath(); g.ellipse(m[0], m[1], 19, 10.6, 0, 0, TAU); g.fillStyle = 'rgba(236,232,216,.07)'; g.fill(); g.strokeStyle = 'rgba(40,27,18,.34)'; g.lineWidth = .8; g.stroke(); } g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const t = k * .9 + i * Math.PI / 2; line([m, [m[0] + Math.cos(t) * 19, m[1] + Math.sin(t) * 10.6]], inking ? '#a3a9ac' : 'rgba(36,30,24,.7)', 1.5); } dot(m[0], m[1], 1.6, '#2a2622'); };
/* 위에서 내려다본 몸의 모양. 땅에 떨어지는 그림자다 */
const SPAN2 = {
  biplane: [[[4.6, -14.6], [4.6, 14.6], [-1.4, 14.6], [-1.4, -14.6]], [[10.4, -2], [10.4, 2], [-13, 1.4], [-13, -1.4]], [[-10.4, -5], [-10.4, 5], [-13.6, 4], [-13.6, -4]]],
  fighter: [[[6.4, 1.6], [2.4, 15.4], [-.4, 16], [-2.8, 1.6], [-2.8, -1.6], [-.4, -16], [2.4, -15.4], [6.4, -1.6]], [[13, -1.8], [13, 1.8], [-14, 1.4], [-14, -1.4]], [[-9.4, 0], [-10.4, 5.4], [-13, 5.4], [-14, 0], [-13, -5.4], [-10.4, -5.4]]],
  chopper: [[[12.4, -1], [9, -3.1], [-7, -3.1], [-7, 3.1], [9, 3.1], [12.4, 1]], [[-5, -1.2], [-5, 1.2], [-21, 1.2], [-21, -1.2]], [[4, -9], [4, 9], [-3, 9], [-3, -9]]],
  bomber: [[[6.4, 0], [3.4, 18.6], [.6, 19.8], [-3.8, 0], [.6, -19.8], [3.4, -18.6]], [[16, -2], [16, 2], [-16, 2], [-16, -2]], [[-11.8, -6.8], [-11.8, 6.8], [-15.6, 6.8], [-15.6, -6.8]], ...[-7.8, 7.8].map(s => [[10, s - 1.6], [10, s + 1.6], [-4.4, s + 1.6], [-4.4, s - 1.6]])],
  jet: [...[1, -1].map(s => [[8, 0], [-6, s * 21.4], [-9.4, s * 21.4], [-3.4, 0]]), [[18.6, -1.6], [18.6, 1.6], [-17.8, 2], [-17.8, -2]], ...[1, -1].map(s => [[-11.6, 0], [-16, s * 8.2], [-18.2, s * 8.2], [-17, 0]])]
};
/* 도적의 장갑열차. 앞 칸은 기관차, 나머지 둘은 포탑을 얹은 화차다 */
const RUST = '#80705a';
function wagon(a, i, aim, kick) {
  const near = Math.cos(a) >= 0 ? 1 : -1, wheels = s => { for (const f of [-13, -7.4, 7.4, 13]) wheel(a, f, s * 6.4, 3.4, 0, '#6b6558'); }, w = s => s * 7.9, slits = (list, z) => { for (const f of list) line([lay(a, f - 1.3, w(near), z), lay(a, f + 1.3, w(near), z)], '#211a14', 1.6); }, trim = (f0, f1, z) => line([lay(a, f0, w(near), z), lay(a, f1, w(near), z)], '#a8733a', 1.2);
  wheels(-near); slab(a, -18.6, 18.6, -5, 5, 2.4, 5.4, '#3b342c');
  if (i) {
    prism(a, [[17.4, 4.6], [17.4, 15], [15.4, 20], [-15.4, 20], [-17.4, 15], [-17.4, 4.6]], -7.8, 7.8, RUST, .1); slits([-12, -4, 4, 12], 12.6); trim(-17, 17, 8.4);
    const up = Math.sin(aim) < 0, gun = () => { barrel1(aim, 3 - kick, 17 - kick, 24.4, 25.4, 2.6, '#514a3e'); }; if (up) gun(); drum(a, 0, 0, 20, 28, 7, shade(RUST, .94), .86); if (!up) gun();
  } else {
    const nose = () => { prism(a, [[18.6, 4.6], [17.4, 13], [14, 18.6], [-2, 18.6], [-2, 4.6]], -6.6, 6.6, RUST, .22); drum(a, 11, 0, 17.6, 27, 2.8, '#4b433a', 1.1); drum(a, 4.4, 0, 18, 21.6, 2.4, '#8b6a34'); }, cab = () => { prism(a, [[-1.6, 4.6], [-1.6, 23], [-17, 23], [-17.4, 4.6]], -7.8, 7.8, RUST, .06); poly([[-.4, -8.4], [-.4, 8.4], [-18, 8.4], [-18, -8.4]].map(p => lay(a, ...p, 23.6)), '#5f5342'); slits([-5.4, -13], 17); trim(-17, -2, 9); };
    if (Math.sin(a) > 0) { cab(); nose(); } else { nose(); cab(); }
    if (Math.sin(a) > 0) { const p = lay(a, 17.8, 0, 11); dot(p[0], p[1], 2.4, '#f2d27c'); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); }
  }
  wheels(near);
}

/* 병과와 갈래와 시대마다 무엇을 타는가. free는 포탑이 몸과 따로 도는 것, crew는 두 사람이 붙어서 미는 것, fly는 뜬 높이다.
   spin은 비쳐 보이는 날개깃이고 front면 이쪽을 볼 때 몸보다 나중에 그린다. tip은 포구가 있는 [앞, 높이], size는 땅에 닿은 자리의 [앞뒤, 옆] 반폭이다. bomb이면 쏘지 않고 떨어뜨린다.
   넷째 줄은 한 나라에만 있는 것이다. 포병은 영국, 기병은 미국 것이다 */
const RIGS = {
  gun: [
    [{ crew: 1, tip: [13, 9.6], size: [10, 6], f: (o, a, b, k) => cannon(o.team, 0, a, k, o.kick) }, { free: 1, tip: [13, 7.4], size: [14, 9], f: (o, a, b, k) => rhomboid(TEAM[o.team].steel, a, b, k, o.kick) }, { free: 1, tip: [19, 12.4], size: [14, 9], f: (o, a, b, k) => tank(TEAM[o.team].steel, 0, a, b, k, o.kick) }, { free: 1, tip: [26, 11], size: [16.4, 10], f: (o, a, b, k) => tank(TEAM[o.team].steel, 1, a, b, k, o.kick) }],
    [{ crew: 1, tip: [11, 14], size: [11, 6], f: (o, a, b, k) => cannon(o.team, 1, a, k, o.kick) }, { crew: 1, tip: [11, 16], size: [10, 6], f: (o, a, b, k) => cannon(o.team, 2, a, k, o.kick) }, { tip: [21, 21], size: [14, 9], f: (o, a, b, k) => howitzer(TEAM[o.team].steel, a, k, o.kick) }, { free: 1, tip: [6, 18], size: [15, 6.6], f: (o, a, b, k) => rockets(TEAM[o.team].steel, a, b, k, o.kick) }],
    [null, { crew: 1, tip: [10, 25], size: [7, 7], f: (o, a, b, k) => flak(o.team, a, k, o.kick) }, { free: 1, tip: [13, 22], size: [14, 9], f: (o, a, b, k) => quad(TEAM[o.team].steel, a, b, k, o.kick) }, { free: 1, tip: [17, 17], size: [16.4, 10], f: (o, a, b, k) => radar(TEAM[o.team].steel, a, b, k, o.kick) }],
    [null, null, { free: 1, tip: [22, 13], size: [16.4, 9.8], f: (o, a, b, k) => churchill(TEAM[o.team].steel, a, b, k, o.kick) }, { free: 1, tip: [22, 11.4], size: [18.4, 10.6], f: (o, a, b, k) => breaker(TEAM[o.team].steel, a, b, k, o.kick) }]
  ],
  horse: [
    [null, ...[1, 2, 3].map(era => ({ free: 1, tip: [[], [10, 13], [14, 12], [13, 16]][era], size: [[], [13, 5.4], [14, 6], [16, 6.4]][era], f: (o, a, b, k) => carrier(TEAM[o.team].steel, era, a, b, k, o.kick) }))],
    [null, ...[1, 2, 3].map(era => ({ free: 1, tip: [[], [8.6, 11.6], [9, 12.6], [11, 18]][era], size: [[], [10, 5.4], [12.4, 5.6], [14.4, 6.6]][era], f: (o, a, b, k) => buggy(o.team, era, a, b, k, o.kick) }))],
    [null, { fly: 44, tip: [11.5, 2], shape: SPAN2.biplane, f: (o, a) => biplane(o.team, a), front: 1, spin: a => prop(a, 11, .8, 5.4) }, { fly: 48, tip: [13.8, 0], shape: SPAN2.fighter, f: (o, a) => fighter(o.team, a), front: 1, spin: a => prop(a, 13.6, 1.4, 5) }, { fly: 44, tip: [10.4, 0], shape: SPAN2.chopper, f: (o, a) => chopper(o.team, a), spin: rotor }],
    [null, null, { fly: 52, bomb: 1, tip: [0, -5], shape: SPAN2.bomber, f: (o, a) => bomber(o.team, a), front: 1, spin: a => { for (const s of [-7.8, 7.8]) prop(a, 10.4, .5, 4.6, s); } }, { fly: 54, bomb: 1, tip: [0, -5], shape: SPAN2.jet, f: (o, a) => jet(o.team, a), front: 1 }]
  ],
  loco: [[{ free: 1, tip: [17, 25], size: [19, 8], f: (o, a, b) => wagon(a, o.car || 0, b, o.kick) }]]
};
const rigOf = o => { const row = RIGS[o.kind], q = row && row[o.line || 0]; return q && q[o.era || 0]; };
/* 방향마다 그림이 달라서 다 간직하면 무겁다. 최근에 쓴 것만 남긴다 */
const lately = [];
function fresh(key) { const i = lately.indexOf(key); if (i >= 0) lately.splice(i, 1); lately.push(key); if (lately.length > (sharp > 150 ? 28 : sharp > 90 ? 72 : 120)) kept.delete(lately.shift()); return key; }
const DIRS = 16, dirOf = a => ((Math.round(a / TAU * DIRS) % DIRS) + DIRS) % DIRS;
/* 비행기는 눈에 가까운 만큼 조금 크게 그린다 */
const NEAR = 1.14;
/* 탈것의 그림자. 바퀴와 궤도가 닿은 자리에서 왼쪽으로 눕고, 위로 갈수록 좁은 몸을 따라 끝이 좁아진다 */
function print(q, a, o) {
  const pts = [[1, -.8], [1, .8], [.86, 1], [-.86, 1], [-1, .8], [-1, -.8], [-.86, -1], [.86, -1]].map(([f, s]) => lay(a, f * q.size[0], s * q.size[1])), [d, k] = o.kind === 'loco' ? [15, .86] : q.crew ? [6, .5] : [10, .68];
  return hull(pts.concat(pts.map(p => [p[0] * k - d, p[1] * k])));
}
/* 땅에 지는 그림자. 비행기의 것은 몸에서 멀찍이 떨어져야 떠 있는 줄 안다 */
function under(q, a, o) {
  if (!q.fly) return fillIn(print(q, a, o), SHADE);
  const far = o.burnt ? 3 : 11, z = o.burnt ? 1 : NEAR;
  if (!q.front && !o.burnt) oval(-far, 0, 19 * z, 10.6 * z, 'rgba(40,32,18,.08)');
  cast(q.shape.map(pts => [pts.map(([f, s]) => { const p = lay(a, f * z, s * z); return [p[0] - far, p[1]]; }), 0]));
}
/* 사람과 탈것의 그림자. 붙어 선 사람마다 따로 깔면 겹친 자리가 얼룩져서, 몸을 그리기 전에 땅에 한 번에 깐다. list의 하나는 { x, y, kind, line, era, dir }이고 kind가 없으면 사람이다 */
function shades(ctx, list) {
  if (list.length) live(ctx, 0, 0, () => {
    g.beginPath(); const ring = (x, y, a, b) => { g.moveTo(x + a, y); g.ellipse(x, y, a, b, 0, 0, TAU); }, shape = (x, y, pts) => { pts.forEach((p, i) => i ? g.lineTo(x + p[0], y + p[1]) : g.moveTo(x + p[0], y + p[1])); g.closePath(); };
    const man = (x, y) => { ring(x - .8, y + .3, 4.6, 1.9); shape(x, y, [[1, -1.2], [1, 1.7], [-8.4, 1.6], [-8.4, -1]]); ring(x - 10.4, y + .3, 2.5, 1.7); };
    for (const o of list) {
      const x = o.x * U, y = o.y * U, q = rigOf(o);
      if (q && !q.fly) { const a = dirOf(o.dir || 0) / DIRS * TAU; shape(x, y, print(q, a, o)); if (q.crew && !o.alone) for (const s of [-1, 1]) { const p = lay(a, -9.4, s * 5.6); man(x + p[0], y + p[1]); } }
      else if (o.kind === 'horse') { ring(x - 4.6, y + .5, 13.6, 3.3); ring(x - 16.4, y + .3, 4.6, 2.1); }
      else if (!q) man(x, y);
    }
    g.fillStyle = SHADE; g.fill();
  });
}
/* o: team, kind, line, era, dir 몸이 향한 각도, aim 포가 향한 각도, k 구른 정도, kick 반동 0~2, walk 걷는 중, burnt 타 버렸다, car 열차의 몇째 칸.
   alone이면 끄는 사람 없이 세워 둔 것이다. 비행기만 lift 오르내림, bank 기운 쪽(-1, 0, 1)이 있고, only가 'land'면 그림자만, 'sky'면 몸만 그린다 */
function rig(ctx, x, y, o) {
  const q = rigOf(o), d = dirOf(o.dir), m = q.free ? dirOf(o.aim) : 0, k = q.fly ? 0 : Math.floor(o.k) % 4, a = d / DIRS * TAU, b = m / DIRS * TAU, air = q.fly && !o.burnt, high = air ? (q.fly + (o.lift || 0)) / U : 0, tilt = air ? (o.bank || 0) * .24 : 0, box = o.kind === 'loco' ? [-34, -46, 68, 70] : [-32, -38, 64, 60];
  const pose = f => { if (air) g.scale(NEAR, NEAR); roll = tilt; f(); roll = 0; };
  if (o.only === 'land' || o.burnt) live(ctx, x, y, () => under(q, a, o));
  if (o.only === 'land') return;
  const draw = () => put(ctx, x, y - high, fresh(stamp(['g', who(o.team), o.kind, o.line, o.era, d, m, k, o.kick, o.burnt, o.car, tilt].join(), o.was)), box, () => {
    pose(() => q.f(o, a, b, k)); if (!o.burnt) return;
    g.globalCompositeOperation = 'source-atop'; rect(-60, -60, 120, 120, 'rgba(34,28,24,.7)'); g.globalCompositeOperation = 'source-over';
  }, .4);
  if (q.spin && !o.burnt) {
    const turn = () => live(ctx, x, y - high, () => pose(() => q.spin(a, o.k))), back = q.front && Math.sin(a) < 0;
    if (back) turn(); draw(); if (!back) turn(); return;
  }
  if (o.kind === 'loco' && !o.car && !o.burnt) { draw(); const p = lay(a, 11, 0, 29); return live(ctx, x, y, () => puffs(p[0], p[1], 5, o.time || 0, 5, 1)); }
  if (!q.crew || o.burnt || o.alone) return draw();
  /* 끄는 대포는 두 사람이 붙어서 민다 */
  const men = [-1, 1].map(s => lay(a, -9.4, s * 5.6)).sort((p, q) => p[1] - q[1]), hand = p => soldier(ctx, x + p[0] / U, y + p[1] / U, { team: o.team, era: o.era, pose: 'crew', k: o.walk ? Math.floor(o.k) % 8 : 0, face: Math.cos(a) < -.1 ? -1 : 1 });
  men.filter(p => p[1] < 0).forEach(hand); draw(); men.filter(p => p[1] >= 0).forEach(hand);
}
/* a를 볼 때 포구가 있는 자리(칸). 하늘에 떠 있으면 그만큼 높다 */
const muzzle = (o, a) => { const q = rigOf(o), p = lay(a, q.tip[0], 0, q.tip[1] + (q.fly || 0)); return { x: p[0] / U, y: p[1] / U }; }, traits = o => rigOf(o) || {}, height = o => { const q = rigOf(o); return q && q.fly ? q.fly / U : 0; };
/* 화면의 방향을 땅 위의 각도로 바꾼다 */
const bearing = (dx, dy) => Math.atan2(dy / .56, dx);
/* 부서진 탈것. q가 1이면 다 사라진다 */
function wreck(ctx, x, y, o, q, t) {
  ctx.save(); ctx.globalAlpha *= 1 - Math.max(0, q - .7) / .3; rig(ctx, x, y, Object.assign({}, o, { aim: o.dir + (o.kind === 'loco' ? 0 : .5), k: 0, kick: 0, burnt: 1 }));
  live(ctx, x, y, () => { const h = o.kind === 'loco' ? 18 : 7; flame(1, -h, 1.1 * (1 - q), t); puffs(1, -h - 7, 5, t, 4, 1, 1 - q); }); ctx.restore();
}
/* 쓰러진 사람. q는 넘어진 정도 0~1. 말 탄 사람은 말까지 넘어진다 */
function fallen(ctx, x, y, o, q) {
  live(ctx, x, y, () => oval(-1, .2, 5.4 + q * 3, 2.1, SHADE));
  ctx.save(); ctx.translate(x, y - .08 * q); if (o.face < 0) ctx.scale(-1, 1); ctx.rotate(-1.5 * q);
  if (o.kind === 'horse') put(ctx, 0, 0, ['r', who(o.team), o.line, null, 0].join(), [-16, -34, 42, 37], () => cavalier(o.team, !o.line, null, 0), .5);
  else if (o.man) put(ctx, 0, 0, ['s', who(o.team), o.era || 0, o.aid ? 'a' : o.line || 0, 'fall', 0].join(), [-10, -24, 30, 27], () => o.aid ? medic(o.team, 'fall', 0, o.era) : trooper(o.team, 'fall', 0, o.era || 0, o.line), .5);
  else put(ctx, 0, 0, o.wick ? 'wfall' : 'm' + o.team + 'fall', [-10, -23, 25, 26], () => o.wick ? lampman(-1) : miner(o.team, 'fall', 0), .5);
  ctx.restore();
}
/* 도적의 천막과 모닥불 */
function tent(ctx, x, y) {
  put(ctx, x, y, 'tent', [-32, -32, 62, 46], () => {
    dust([[-2, 2, 15], [10, 0, 14]], 'rgba(120,96,56,.24)'); cast([[[[-14, 1], [3, 5], [21, -3], [4, -7]], 11]]); frame([[[[-3, -16], [-3.6, -20.6]], '#7d5a3a', 1.5], [[[12, -22], [12, -26.4]], '#7d5a3a', 1.5]]);
    poly([[-3, -17], [12, -23], [21, -3], [3, 5]], '#c6b287'); poly([[-14, 1], [-3, -17], [3, 5]], '#a08e67'); hatch([[-14, 1], [-3, -17], [3, 5]]);
    poly([[-7.6, 2.4], [-3.2, -10], [-1.4, 4]], '#33271c');
    line([[4.6, -14], [13, -17.2]], 'rgba(70,55,30,.4)', .8); line([[8, -6], [16.6, -9.3]], 'rgba(70,55,30,.4)', .8);
    /* 천막을 땅에 맨 줄과 말뚝 */
    frame([[[[-3, -17], [-15, 6]], '#c9b68a', .7], [[[-15.4, 7], [-14.4, 4.6]], '#8f6a42', 1.5], [[[21, -3], [24.4, -1.6]], '#c9b68a', .7], [[[24.6, -.6], [24, -3]], '#8f6a42', 1.5], [[[3, 5], [4.6, 7.4]], '#c9b68a', .7], [[[4.8, 8.2], [4.6, 5.8]], '#8f6a42', 1.5]], .7);
  });
}
function campfire(ctx, x, y, t, on) {
  put(ctx, x, y, 'hearth', [-12, -7, 24, 14], () => { dust([[0, .4, 9.4]], 'rgba(48,40,34,.42)'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .3, p = [Math.cos(a) * 7.6, .4 + Math.sin(a) * 3.8]; if (Math.sin(a) < .2) { oval(p[0], p[1], 2.2, 1.5, i % 2 ? '#a39780' : '#8f8674'); g.strokeStyle = INK; g.lineWidth = .7; g.stroke(); } } });
  live(ctx, x, y, () => { frame([[[[-5, .8], [5, -1.4]], '#7a5434', 2]], LIVE); frame([[[[-5, -1.4], [5, .8]], '#8b6238', 2]], LIVE); if (on) flame(0, -1, 1, t); for (const [a, b] of [[-5.8, 2.8], [-2, 4.4], [2.4, 4.6], [6.2, 3]]) { oval(a, b, 2.3, 1.6, '#aea28a'); g.strokeStyle = LINE; g.lineWidth = .8; g.stroke(); } });
}
/* 둥근 덩이 [x, y, 반지름]들을 한 구름으로 칠한다. 겹친 자리가 진해지지 않고, 줄은 바깥 둘레에만 긋는다 */
const FUMES = [['#d3cdbd', '#efeadc'], ['#847a72', '#9d938a'], ['#a3967b', '#c0b498']];
function cloud(list, tint, a, rim = .62) {
  const old = g.globalAlpha, blobs = f => { g.beginPath(); for (const c of list) { const [x, y, r] = f(c); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill(); };
  g.globalAlpha = old * a; g.fillStyle = FUMES[tint][0]; blobs(c => c); g.fillStyle = FUMES[tint][1]; blobs(([x, y, r]) => [x + r * .26, y - r * .2, r * .64]);
  g.beginPath();
  list.forEach(([x, y, r], i) => {
    const hid = [];
    for (let j = 0; j < list.length; j++) {
      const [u, v, q] = list[j], d = Math.hypot(u - x, v - y); if (j === i || d >= r + q || d + q <= r) continue; if (d + r <= q) return;
      const m = (Math.atan2(v - y, u - x) + TAU) % TAU, w = Math.acos((d * d + r * r - q * q) / (2 * d * r)); for (const k of [-TAU, 0, TAU]) hid.push([m - w + k, m + w + k]);
    }
    let from = 0; const arc = to => { if (to - from > .02) { g.moveTo(x + Math.cos(from) * r, y + Math.sin(from) * r); g.arc(x, y, r, from, to); } };
    for (const [p, q] of hid.sort((p, q) => p[0] - q[0])) { if (p >= TAU) break; arc(p); from = Math.max(from, q); }
    arc(TAU);
  });
  g.strokeStyle = `rgba(52,40,30,${rim})`; g.lineWidth = .8; g.lineCap = 'round'; g.stroke(); g.globalAlpha = old;
}
/* 총구에서 나는 흰 연기와 불꽃. q는 지난 정도 0~1. 흑색 화약을 쓰는 시대에만 크게 피어오르고, 그 뒤로는 옅다 */
function smoke(ctx, x, y, seed, face, q, z = 1) {
  live(ctx, x, y, () => {
    const size = (4 + q * 5) * z, list = [];
    for (let i = 0; i < 6; i++) { const p = i / 5; list.push([face * (p * size * 2.1 + 1), -(p * size * .5) - q * 5 + (rnd(seed + i) - .5) * size * .6, size * (.4 + p * .42)]); }
    cloud(list, 0, .8 * (1 - q), .4);
  });
}
function flash(ctx, x, y, face, z = 1) {
  live(ctx, x, y, () => { g.scale(z, z); const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = i % 2 ? 1.35 : 3.2; p.push([Math.cos(a) * q * (Math.cos(a) * face > 0 ? 1.5 : .8), Math.sin(a) * q * .8]); } trace(p); g.closePath(); g.fillStyle = '#f3c25a'; g.fill(); dot(face, 0, 1.3, '#fff6d8'); });
}
/* 떨어진 포탄. 흙이 튀고 그을린 자국이 잠깐 남는다 */
function burst(ctx, x, y, seed, q, z = 1) {
  live(ctx, x, y, () => {
    g.scale(z, z); oval(0, 0, 10, 5.4, `rgba(52,40,26,${(.42 * (1 - q)).toFixed(2)})`);
    if (q < .55) for (let i = 0; i < 9; i++) { const k = q / .55, a = rnd(seed + i) * TAU, v = 9 + rnd(seed + i * 3) * 9, h = (26 + rnd(seed + i * 7) * 16) * k * (1 - k); dot(Math.cos(a) * v * k, Math.sin(a) * v * k * .5 - h, 2.2 - k * 1.2, i % 2 ? '#7a6243' : '#5c4931'); }
    const r = 4 + q * 8, dust = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + seed; dust.push([Math.cos(a) * r, Math.sin(a) * r * .42 - 5 - q * 12, r * (.62 + rnd(seed + i) * .34)]); } cloud(dust, 2, .8 * (1 - q), .5);
    if (q < .1) for (const [r, col] of [[1, '#e08a3a'], [.68, '#f3c25a'], [.34, '#fff6d8']]) { const p = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, k = (i % 2 ? 4.4 : 8.5 + rnd(seed + i) * 5) * r; p.push([Math.cos(a) * k, Math.sin(a) * k * .78 - 3]); } trace(p); g.closePath(); g.fillStyle = col; g.fill(); }
  });
}

/* ---------- 국기. 어느 나라인지만 알린다. 어느 편인지는 지붕과 군복의 빛깔이 말한다 ---------- */
const DYE = { red: '#b03c2e', white: '#efe6d0', blue: '#2f4a80', black: '#26211d', gold: '#d8a63c' };
/* 가로나 세로로 같은 폭의 띠를 두른다 */
const stripes = (w, h, list, across) => list.forEach((c, i) => { const n = list.length; if (across) rect(0, h * i / n, w, h / n + .06, DYE[c]); else rect(w * i / n, 0, w / n + .06, h, DYE[c]); });
const BANNER = {
  uk(w, h) {
    rect(0, 0, w, h, DYE.blue); g.lineCap = 'butt';
    for (const [c, k] of [['white', .24], ['red', .09]]) for (const d of [[[0, 0], [w, h]], [[w, 0], [0, h]]]) line(d, DYE[c], h * k);
    for (const [c, k] of [['white', .36], ['red', .21]]) { rect((w - h * k) / 2, 0, h * k, h, DYE[c]); rect(0, h * (1 - k) / 2, w, h * k, DYE[c]); }
  },
  fr(w, h) { stripes(w, h, ['blue', 'white', 'red']); },
  de(w, h) { stripes(w, h, ['black', 'red', 'gold'], true); },
  us(w, h) {
    stripes(w, h, ['red', 'white', 'red', 'white', 'red', 'white', 'red'], true); rect(0, 0, w * .46, h * 4 / 7, DYE.blue);
    for (let i = 0; i < 9; i++) dot(w * (.08 + i % 3 * .15), h * (.12 + Math.floor(i / 3) * .165), h * .04, DYE.white);
  }
};
/* 글자 곁에 넣는 납작한 국기 */
function flag(ctx, nation, w, h) { paint(ctx, () => { g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); BANNER[nation](w, h); g.restore(); g.strokeStyle = LINE; g.lineWidth = h * .09; g.strokeRect(0, 0, w, h); }); }
/* 깃대의 국기. 한 장 떠 둔 그림을 세로로 얇게 잘라 조금씩 어긋나게 찍으면 바람에 날린다 */
const cloths = new Map();
function cloth(nation) {
  const w = Math.max(24, Math.ceil(17.4 * sharp / U)), key = nation + w;
  if (!cloths.has(key)) { if (cloths.size > 7) cloths.clear(); const c = canvas(w, Math.ceil(w * 2 / 3)), x = c.getContext('2d'); x.scale(w / 18, c.height / 12); paint(x, () => { g.beginPath(); g.rect(0, 0, 18, 12); g.clip(); BANNER[nation](18, 12); }); cloths.set(key, c); }
  return cloths.get(key);
}
/* ---------- 건물 ---------- */
function flagPole(x, y, h, nation, t) {
  frame([[[[x, y], [x, y - h]], '#6b4a2e', 1.5]], LIVE); dot(x, y - h - .8, 2.1, LINE); dot(x, y - h - .8, 1.2, '#d6ad58');
  const n = 9, w = 17.4, tall = 11.6, X = x + .7, Y = y - h + 1, c = cloth(nation), at = k => Math.sin(t * 3.2 - k * 6) * 1.2 * k, edge = [];
  for (let i = 0; i < n; i++) g.drawImage(c, c.width * i / n, 0, c.width / n, c.height, X + w * i / n, Y + at((i + .5) / n), w / n + .15, tall);
  for (let i = 0; i <= n; i++) edge.push([X + w * i / n, Y + at(i / n)]);
  trace(edge.concat(edge.map(([a, b]) => [a, b + tall]).reverse())); g.closePath(); g.strokeStyle = LINE; g.lineWidth = 1.2; g.lineJoin = 'round'; g.stroke();
}
/* 굴뚝 연기. 아가리에서 끊기지 않고 이어져 올라가며 부풀었다가 잦아든다. n이 작으면 가는 연기다 */
function puffs(x, y, seed, t, n, dark, a = 1) {
  if (a < .03) return;
  const m = n + 6, z = n < 4 ? .6 : 1, list = [];
  for (let i = 0; i < m; i++) {
    const q = (t * .17 + i / m + rnd(seed)) % 1, r = (1.8 + 7 * q) * z * (q < .6 ? 1 : 1 - Math.pow((q - .6) / .4, 2)) * (.9 + rnd(seed + i) * .22);
    if (r > .5) list.push([x + (q * 7 + q * q * 18 + Math.sin(q * 8 + seed) * 1.5) * z, y - q * 40 * z, r]);
  }
  cloud(list, dark ? 1 : 0, .84 * a);
}
/* 굴뚝은 땅에서 올라오거나 지붕 너머에서 올라온다. 땅에서 올라오는 것은 건물 뒤에 서므로 건물보다 먼저 그리고,
   지붕의 것은 용마루 뒤에 밑동이 숨게 지붕보다 먼저 그린다. 그래야 벽에 붙여 놓은 것처럼 보이지 않는다 */
const flue = (x, y, h) => box(x, y, 3.4, 3.4, h, '#8d5444');
/* 콘크리트 굴뚝과 쇠 굴뚝. 아래로 갈수록 굵다 */
function stack(x, y, h, r, col, bands) { const t = y - h, q = r * .7, side = (k, w) => [x + w * (r - (r - q) * k), y - h * k]; fillIn([side(0, -1), side(1, -1), side(1, 1), side(0, 1)], shade(col, .86)); fillIn([side(0, .1), side(1, .1), side(1, 1), side(0, 1)], shade(col, 1.08)); for (const [k0, k1, c] of bands || []) { fillIn([side(k0, -1), side(k1, -1), side(k1, 1), side(k0, 1)], c); } g.beginPath(); g.moveTo(...side(0, -1)); g.lineTo(...side(1, -1)); g.moveTo(...side(1, 1)); g.lineTo(...side(0, 1)); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); oval(x, t, q, q * .5, '#241c17'); g.stroke(); }
/* 시대를 알려 주는 것들. 가스등, 전봇대, 무전 탑, 접시 안테나 */
function gaslight(x, y, h = 20, glass = '#fff2b8') { const P = '#242a30'; rect(x - 2.2, y - 2.4, 4.4, 2.6, P); rect(x - .8, y - h + 2.6, 1.6, h - 4, P); rect(x - 3.4, y - h + 4, 6.8, 1.1, P); poly([[x - 2, y - h + 2.6], [x + 2, y - h + 2.6], [x + 3, y - h - 3], [x - 3, y - h - 3]], glass); rect(x - .3, y - h - 3, .6, 5.6, P); poly([[x - 3.9, y - h - 3], [x + 3.9, y - h - 3], [x, y - h - 6.4]], P); }
function telegraph(x, y, h = 32) {
  const arms = [[2.4, 6], [6.6, 4.6]]; g.strokeStyle = INK; g.lineWidth = .8;
  for (const [d, w] of arms) for (const k of [-1, 1]) { oval(x + k * w * .82, y - h + d - k * w * .41 - 1.8, 1, 1.5, '#d9d2bd'); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); }
  frame([[[[x, y], [x, y - h]], '#5d4028', 1.8], ...arms.map(([d, w]) => [[[x - w, y - h + d + w / 2], [x + w, y - h + d - w / 2]], '#7a5a3a', 1.5])]);
}
function mast(x, y, h, w = 3.4) {
  const L = k => [x - w * (1 - k), y - h * k], R = k => [x + w * (1 - k), y - h * k];
  frame([[[L(0), [x, y - h], R(0)], '#80868a', 1], ...[.16, .4, .62].map(k => [[L(k), R(k)], '#80868a', .8])]); dot(x, y - h, 1.9, LINE); dot(x, y - h, 1.2, '#c0492f');
}
function dish(x, y, r) { line([[x, y], [x, y - r]], '#5b6063', 1.4); g.save(); g.translate(x, y - r * 1.3); g.rotate(-.5); g.beginPath(); g.ellipse(0, 0, r, r * .62, 0, 0, 7); g.fillStyle = '#dcdad0'; g.fill(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); line([[0, 0], [r * .2, -r * .9]], '#5b6063', .8); dot(r * .2, -r * .9, .8, '#3b3f42'); g.restore(); }
/* 모래주머니를 어긋나게 쌓은 담. 벽과 나란하다. d가 1이면 왼쪽 벽, -1이면 오른쪽 벽을 따른다. (x, y)는 왼쪽 끝이 땅에 닿은 자리 */
function sacks(x, y, n, d) {
  const lit = d < 0, bag = (i, j, dx, dy, col) => { const a = i * 4.8 + (j % 2) * 2.4; g.beginPath(); g.roundRect(a + dx, dy - j * 2.2 - 2.7, 5, 2.9, 1.3); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke(); };
  g.save(); g.transform(1, .5 * d, 0, 1, x, y);
  /* 뒷줄이 윗면으로 비쳐 담의 두께가 보인다 */
  for (let i = 0; i < n; i++) bag(i, 2, 2 * d, -1.9, '#cdbf95');
  for (let j = 0; j < 3; j++) for (let i = 0; i < n - j % 2; i++) bag(i, j, 0, 0, shade('#b5a679', (lit ? 1.04 : .84) + j * .07));
  g.restore();
}
/* 난간을 두른 평지붕 집. trim은 처마에 두른 편의 빛깔 */
function flat(x, y, a, b, h, col, trim) {
  const c = box(x, y, a, b, h, col), q = corners(x, y, a - 3.4, b - 3.4), eave = (p, r, k) => poly([up(p, h), up(r, h), up(r, h - 2.4), up(p, h - 2.4)], shade(trim, k));
  poly([q.L, q.B, q.R, q.T].map(p => up(p, h - .5)), shade(col, .92)); if (trim) { eave(c.L, c.B, .85); eave(c.B, c.R, 1.1); }
  return c;
}
/* 벽을 가로지르는 긴 창. from은 첫 줄의 높이 */
function ribbon(c, h, from, rows, on) { [[c.L, c.B], [c.B, c.R]].forEach(([p, q], f) => { const gap = (h - from - 2) / rows, at = (t, o) => up(mix(p, q, t), o); for (let j = 0; j < rows; j++) { const y = from + j * gap, z = y + Math.min(5, gap - 1.8); poly([at(.07, y), at(.93, y), at(.93, z), at(.07, z)], on ? '#ecca78' : f ? '#93b1ba' : '#71909a'); for (let i = 1; i < 5; i++) line([at(.07 + .86 * i / 5, y), at(.07 + .86 * i / 5, z)], 'rgba(40,50,55,.5)', .6); } }); }
/* 여닫는 큰 문 */
function gate(c, t0, t1, h, col, bars) { const at = (t, o) => up(mix(c.L, c.B, t), o); ruts(at(t0, 0), at(t1, 0)); poly([at(t0, 0), at(t1, 0), at(t1, h), at(t0, h)], col); for (let i = 1; i < bars; i++) line([at(t0, h * i / bars), at(t1, h * i / bars)], 'rgba(30,24,18,.4)', .6); }
/* 골함석을 둥글게 말아 덮은 막사 */
function vault(x, y, a, b, h, col, wall) {
  const c = corners(x, y, a, b), n = 12, arc = (p, q) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI; return up(mix(p, q, .5 - Math.cos(t) / 2), Math.sin(t) * h); }), A = arc(c.L, c.B), Z = arc(c.T, c.R);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n * Math.PI; fillIn([A[i], A[i + 1], Z[i + 1], Z[i]], shade(col, .82 + .42 * Math.sin(t) + .06 * i / n)); g.strokeStyle = g.fillStyle; g.lineWidth = .5; g.stroke(); }
  let m = 0; A.forEach((p, i) => { if (p[1] + p[0] / 2 < A[m][1] + A[m][0] / 2) m = i; });
  /* 꼭대기 너머는 보이지 않으므로 골을 긋지 않는다 */
  for (let k = .14; k < 1; k += .14) line(A.slice(m).map((p, i) => mix(p, Z[m + i], k)), 'rgba(40,27,18,.3)', .7);
  line([A[m], ...Z.slice(m), c.B], INK, .8); poly(A, shade(wall, .86)); hatch(A); sill(c, wall);
  return { c, at: (t, o) => up(mix(c.L, c.B, t), o) };
}
const pane = (at, t, y, w, h, on) => { poly([at(t, y), at(t + w, y), at(t + w, y + h), at(t, y + h)], on ? '#ecca78' : '#6a8593'); line([at(t + w / 2, y), at(t + w / 2, y + h)], 'rgba(40,27,18,.5)', .6); };

/* 기지. 원본의 기계 공장(engine)에 편마다 다른 지붕과 깃발을 달았다. 사람을 뽑는 동안 불이 켜지고 톱니와 굴뚝이 움직인다.
   시대가 오르면 벽돌에서 그을린 벽돌, 콘크리트, 철판과 유리로 재료가 바뀌지만 톱니 달린 공장이라는 것은 그대로다 */
const BASEWALL = [['#b98a5c', '#a45d49', '#a9a28f', '#b6c0c5'], ['#83766c', '#7a524b', '#8f867b', '#aaa19d']], VENTS = [[[-18, -68], [19, -61]], [[-18, -73], [19, -64]], [[21, -66]], [[17, -63], [24, -57]]];
function works(team, c, on, era) {
  const wall = BASEWALL[team][era], h = [23, 28, 27, 24][era];
  shadow([[0, 0, 33, 22, h]], 1, [seat(35, 6, 2.6, 9)].concat([[seat(-32, 9, 2.4, 5), seat(-10, 15, 6), seat(-3, 18, 6), seat(26, 8, 3.4)], [seat(-31, 8, 2, 6), strewn(-21, 12.4, 19, 1), seat(26, 8, 3.4)], [strewn(-23, 12, 24, 1), seat(22, 15.4, 6)], []][era]));
  if (era < 2) { chimney(-18, -10, era ? 60 : 55); chimney(19, -9, era ? 52 : 49); }
  else if (era === 2) { const t = box(-17, -8, 10, 10, 46, shade(wall, .95)); wins(t, 46, 1, 4, 7, [], on ? .7 : .1); mast(-17, -54, 17); stack(21, -8, 57, 5, '#b3aa97', [[.9, .95, '#8d8474'], [.72, .74, '#8d8474']]); }
  else { stack(17, -10, 52, 2.6, '#b9bec0', [[.86, .93, '#b5543e']]); stack(24, -7, 49, 2.6, '#b9bec0', [[.86, .93, '#b5543e']]); const t = box(-15, -6, 12, 12, 47, '#8ba6b0'); ribbon(t, 47, 26, 4, on); poly([up(t.L, 47), up(t.B, 47), up(t.R, 47), up(t.T, 47)], shade(wall, 1.1)); mast(-19, -53, 12, 2); dish(-12, -52, 5); }
  if (era < 3) {
    const b = box(0, 0, 33, 22, h, wall); wins(b, h, 4, era ? 2 : 1, 3, [.04], on ? .8 : 0, 15); door(b, .04, on ? '#d98a3e' : null);
    for (let i = -1; i < 2; i++) roof(i * 11, i * 5.5, 11, 22, h, era ? 7 : 10, era === 2 ? '#6d7274' : c.roof, wall, 1);
    if (era === 2) for (const [p, q, k] of [[b.L, b.B, .85], [b.B, b.R, 1.1]]) poly([up(p, h), up(q, h), up(q, h - 2.6), up(p, h - 2.6)], shade(c.roof, k));
  } else {
    const b = flat(0, 0, 33, 22, h, wall, c.roof); ribbon(b, h, 14, 1, on); gate(b, .06, .3, 11, on ? '#d98a3e' : '#59626a', 5);
    for (const [x, y] of [[-8, -4], [2, 1]]) box(x, y - h + .5, 9, 6, 2.4, '#93aeb8'); box(13, 1.6 - h, 6, 6, 4, '#9aa2a4');
  }
  /* 깃대가 꽂히는 주춧돌 */
  box(35, 6, 3, 3, 1.8, '#a0957e');
  if (era === 0) { gaslight(-32, 9); crate(-10, 15); crate(-3, 18); barrel(26, 8); }
  else if (era === 1) { telegraph(-31, 8); sacks(-21, 13, 4, 1); barrel(26, 8); }
  else if (era === 2) { sacks(-23, 12.6, 5, 1); crate(22, 15.4); }
}
/* 오른쪽 벽에 달린 톱니. 현대에는 환풍기가 돈다 */
function gear(t, era) {
  const c = corners(0, 0, 33, 22), p = up(mix(c.B, c.R, .5), era > 2 ? 8 : 8.4);
  g.save(); g.transform(.9, -.45, 0, .9, p[0], p[1]); g.beginPath();
  if (era > 2) { g.arc(0, 0, 5.4, 0, 7); g.fillStyle = '#3d454a'; g.fill(); g.strokeStyle = '#7d878b'; g.lineWidth = 1.2; g.stroke(); g.beginPath(); for (let i = 0; i < 4; i++) { const a = t * 2 + i * Math.PI / 2; g.moveTo(0, 0); g.arc(0, 0, 4.4, a, a + .8); g.closePath(); } g.fillStyle = '#a9b3b6'; g.fill(); }
  else { g.arc(0, 0, 4.2, 0, 7); for (let i = 0; i < 8; i++) { const a = t + i * Math.PI / 4; g.moveTo(Math.cos(a) * 4.2, Math.sin(a) * 4.2); g.lineTo(Math.cos(a) * 6.6, Math.sin(a) * 6.6); if (i % 2) { g.moveTo(0, 0); g.lineTo(Math.cos(a) * 4.2, Math.sin(a) * 4.2); } } g.strokeStyle = '#3a2a18'; g.lineWidth = 1.7; g.stroke(); dot(0, 0, 1.6, '#c9a24a'); }
  g.restore();
}
/* 바람에 흔들리는 불꽃. 용광로 아가리와 모닥불, 부서진 기지에 쓴다 */
function flame(x, y, s, t) {
  const f = 1 + Math.sin(t * 9 + x) * .09, w = Math.sin(t * 5.3 + y) * .8, at = list => list.map(([a, b]) => [x + a * s + (b < -4 ? w * s : 0), y + b * s * (b < -4 ? f : 1)]);
  trace(at([[-3.6, 0], [-3, -4.4], [-1, -3.2], [.4, -9.4], [2.4, -3.8], [3.6, -5.4], [3.8, 0]])); g.closePath(); g.fillStyle = '#d9772c'; g.fill(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke();
  trace(at([[-1.6, 0], [-1, -2.8], [.4, -5.6], [1.8, -2.4], [2, 0]])); g.closePath(); g.fillStyle = '#f3c25a'; g.fill();
}
/* 맞을수록 불이 하나씩 붙는 자리 */
const BURNS = [[-14, -24, 1.1], [8, -20, 1.3], [-3, -33, 1.5]];
/* o: nation, era, time, turn 톱니 각도, heat 0(멈춤)~1(가동), hurt 0(멀쩡함)~1(무너짐) */
function base(ctx, x, y, team, o) {
  const c = TEAM[team], on = o.heat > .5, era = o.era || 0;
  put(ctx, x, y, stamp(['base', team, era, on].join(), o.was), [-48, -80, 96, 106], () => works(team, c, on, era));
  live(ctx, x, y, () => {
    gear(o.turn, era);
    if (o.heat > 0) VENTS[era].forEach(([a, b], i) => puffs(a, b, i * 3 + 3, o.time, 4, era < 3 ? 1 : 0, o.heat));
    BURNS.slice(0, Math.ceil(Math.max(0, o.hurt - .2) * 3.6)).forEach(([a, b, s], i) => { puffs(a, b - 8, i + 11, o.time, 3, 1); flame(a, b, s, o.time + i); });
    flagPole(35, 4.4, 40.4, o.nation, o.time);
  });
}
/* ---------- 건물 넷 ---------- */
/* 시대마다 바뀌는 벽 색. 집은 세 채라 세 가지다 */
const HOMES = [['#d3bd93', '#c9a184', '#d8cbaa'], ['#a85a44', '#9a6250', '#b07458'], ['#b7af9c', '#a69d89', '#c0b8a5'], ['#cfd3cf', '#b8c3c7', '#dad5c8']], MUSTER = ['#b98463', '#a2604a', '#8d9472', '#c0c6c6'], SMITH = [['#a07a5e', '#b58c69'], ['#94503f', '#a5604a'], ['#98917e', '#aaa491'], ['#a7b2b8', '#bac3c7']], FORGE = ['#b0906c', '#a26a50', '#9b9484', '#a9b4b9'];
/* 벽만 올라간 모습도 같은 치수로 그린다. [가운데 x, y, 왼쪽 벽, 오른쪽 벽, 높이, 벽 색] */
const ROW = (i, era) => [(i - 1) * 13, (i - 1) * 6.5, 13, 15, [14, 20, 20, 27][era], HOMES[era][i]], FRAME = {
  home: (lvl, era) => [ROW(lvl, era)], hall: (_, era) => [[0, -1, 26, 18, [20, 22, 14, 18][era], MUSTER[era]]],
  shop: (_, era) => era < 2 ? [[-7, -3, 16, 18, era ? 23 : 20, SMITH[era][0]], [9, 4, 18, 12, era ? 17 : 13, SMITH[era][1]]] : [[0, 0, 29, 20, era > 2 ? 19 : 17, SMITH[era][0]]], mill: (_, era) => [[-11, -.5, 18, 14, 16, FORGE[era]], [13.7, 2.9, 8, 8, 26, '#74675d']]
};
const DONE = {
  /* 단계마다 한 채씩 잇대어 짓는다 */
  home(c, on, era, lvl) {
    shadow([0, 1, 2].slice(0, lvl).map(i => ROW(i, era)));
    for (let i = 0; i < lvl; i++) {
      const [x, y, a, b, h, col] = ROW(i, era);
      if (era < 2) { const q = box(x, y, a, b, h, col); wins(q, h, 2, era + 1, i * 5 + 2, [.3], .5); door(q, .32); flue(x + 3, y - h - 5, 11); roof(x, y, a + 1, b + 1, h, 9, era ? shade(c.roof, .86) : c.roof, col); }
      else if (era === 2) { const q = flat(x, y, a, b, h, col, c.roof); wins(q, h - 2, 2, 2, i * 5 + 2, [.3], .5); door(q, .32); if (i === 1) { line([[x + 2, y - h - 1], [x + 2, y - h - 11]], '#3f4447', 1); for (const k of [6, 9]) line([[x - 1.4, y - h - k + 1.2], [x + 5.4, y - h - k - 1.8]], '#3f4447', .8); } else box(x + 1, y - h + 1.6, 5, 5, 4, shade(col, .9)); }
      else { const q = flat(x, y, a, b, h, col, c.roof); ribbon(q, h, 11, 2, i === 1); door(q, .32, '#4b555b'); const p = [x, y - h]; poly([[p[0] - 6, p[1] + .6], [p[0] - .4, p[1] + 3.4], [p[0] + 5.6, p[1] - 1.4], [p[0], p[1] - 4.2]], '#3f5f7d'); }
      const [u, v, d, e] = ROW(i, era), q = corners(u, v, d, e); weeds(q, [[.06], [.7], [.94]][i].concat(i === lvl - 1 ? [1.55] : []));
    }
  },
  hall(c, on, era) {
    const [[x, y, a, b, h, col]] = FRAME.hall(0, era), k = corners(x, y, a, b); shadow(FRAME.hall(0, era), 1, [[seat(-16, 11, 6), seat(-9.6, 14.2, 6), seat(27, 5, 2.4, 5)], [strewn(-22, 12, 14, 1), strewn(8, 18.4, 14, -1)], [strewn(-24, 12, 14, 1), strewn(9, 20, 14, -1)], []][era]);
    if (era < 2) { const q = box(x, y, a, b, h, col); wins(q, h, 3, 2, 4, [.42], on ? .9 : .25); door(q, .42, on ? '#d98a3e' : null); roof(x, y, a + 1, b + 1, h, 7, era ? shade(c.roof, .86) : c.roof, col); weeds(k, [.08, .84, 1.24, 1.86]); if (era) { sacks(-22, 12.8, 3, 1); sacks(8, 19.2, 3, -1); } else { crate(-16, 11); crate(-9.6, 14.2); gaslight(27, 5); } }
    else if (era === 2) { mast(17, -10, 34); const { at } = vault(x, y, a + 2, b + 4, 17, col, '#a79f8a'); doorstep(at(.385, 0), at(.615, 0)); poly([at(.41, 1.1), at(.59, 1.1), at(.59, 9.4), at(.41, 9.4)], on ? '#d98a3e' : '#3a2519'); pane(at, .2, 5, .13, 4.6, on); pane(at, .67, 5, .13, 4.6, on); poly([at(.3, 12.4), at(.7, 12.4), at(.7, 14.4), at(.3, 14.4)], c.roof); weeds(k, [.06, 1.5, 1.9]); sacks(-24, 12.8, 3, 1); sacks(9, 20.6, 3, -1); }
    else { const q = flat(x, y, a, b, h, col, c.roof); ribbon(q, h, 10, 1, on); gate(q, .36, .64, 9, on ? '#d98a3e' : '#4b555b', 1); dish(-8, -19, 5); box(10, -15.6, 6, 5, 3, '#9aa2a4'); }
    /* 지붕에 깃대를 물리는 쇠 받침 */
    box(0, -PEAK[era], 3, 3, 1.8, '#4b4643');
  },
  shop(c, on, era) {
    const list = FRAME.shop(0, era), [x, y, a, b, h, col] = list[0], big = corners(x, y, a, b); shadow(list, 1, [[seat(-20, 9, 6)], [strewn(-23, 8.4, 13, 1, 5)], [strewn(-27, 6.6, 16, 1, 5)], []][era]);
    /* 문 위에 엇갈린 총을 건 간판 */
    const sign = (q, z, w = 6) => { const m = mix(q.L, q.B, .5); g.save(); g.transform(1, .5, 0, 1, m[0] - 1, m[1] - z); rect(-w, -1.9, w * 2, 3.8, '#241a12'); g.lineCap = 'round'; line([[-2.8, -1.1], [2.8, 1.2]], '#d6ad58', .9); line([[2.8, -1.1], [-2.8, 1.2]], '#d6ad58', .9); g.restore(); }, shells = (u, v, n) => { const w = n * 3.6 + 1.4, p = [[u - 4.4, v - .6], [u - 4.4 + w, v - .6 + w / 2], [u + w - .4, v - 2.6 + w / 2], [u - .4, v - 2.6]]; poly([p[0], p[1], up(p[1], 1.3), up(p[0], 1.3)], '#7a5836'); poly([p[1], p[2], up(p[2], 1.3), up(p[1], 1.3)], '#a87c4c'); poly(p.map(q => up(q, 1.3)), '#b98f5c'); v -= .8; for (let i = 0; i < n; i++) { const [a, b] = [u + i * 3.6, v + i * 1.8]; poly([[a - 1.4, b - 5], [a, b - 9], [a + 1.4, b - 5]], '#8b9195'); poly([[a - 1.4, b], [a - 1.4, b - 5], [a + 1.4, b - 5], [a + 1.4, b]], '#cf9f45'); } };
    if (era < 2) {
      const [u, v, d, e, k, tone] = list[1], top = era ? shade(c.roof, .86) : c.roof; chimney(-13, -11, era ? 45 : 40);
      const p = box(x, y, a, b, h, col); wins(p, h, [2, 0], 2, 5, [], on ? .9 : .25); roof(x, y, a + 1, b + 1, h, 8, top, col);
      const q = box(u, v, d, e, k, tone); wins(q, k, 3, 1, 8, [.4], on ? .9 : .25); door(q, .4, on ? '#d98a3e' : null); roof(u, v, d + 1, e + 1, k, 6, top, tone); sign(q, era ? 18.2 : 14.2, 4); weeds(big, [.1]); weeds(q, [.12, .86, 1.5]); if (era) shells(-18, 9.4, 3); else crate(-20, 9);
    } else if (era === 2) { stack(-12, -11, 45, 4, '#b3aa97', [[.88, .94, '#8d8474']]); const p = box(x, y, a, b, h, col); wins(p, h, 4, 1, 5, [.2, .4, .6], on ? .9 : .25); gate(p, .22, .78, 12.6, on ? '#d98a3e' : '#4d4a41', 1); if (!on) line([up(mix(p.L, p.B, .5), 0), up(mix(p.L, p.B, .5), 12.6)], '#2b2822', .8); roof(x, y, a + 1, b + 1, h, 9, '#6d7274', col); sign(p, 17.4); weeds(big, [.94, 1.4, 1.9]); shells(-22, 7.6, 4); }
    else { const p = flat(x, y, a, b, h, col, c.roof); gate(p, .2, .8, 12, on ? '#d98a3e' : '#6b767c', 6); poly([up(mix(p.B, p.R, .12), 6), up(mix(p.B, p.R, .88), 6), up(mix(p.B, p.R, .88), 11), up(mix(p.B, p.R, .12), 11)], on ? '#ecca78' : '#93b1ba'); for (const [i, j] of [[-7, -3], [3, 2]]) { box(i, j - h, 7, 6, 3, '#9aa2a4'); oval(i, j - h - 3, 2.4, 1.3, '#3d454a'); } }
  },
  /* 제철소. 원본의 iron 그대로 용광로 하나와 열풍로 둘이 선다 */
  mill(c, on, era) {
    const wall = FORGE[era], steel = era === 3, body = steel ? '#98a4aa' : era === 2 ? '#7f786d' : '#6a6057', edge = steel ? '#5a656b' : LINE, X = 18, Y = 2.5;
    g.save(); g.translate(0, 1); g.scale(.76, .76); shadow([[-14.5, -2, 24, 19, 22], [X, Y, 10.5, 10.5, 26]], 1, [seat(6, -11, 6, 5), seat(30, -5, 6, 5), seat(32, 8, era > 1 ? 7 : 8.6, 4)]);
    /* 열풍로. 밑동이 땅을 딛고 서 보이게 둥글게 마감한다 */
    for (const [x, y, h] of [[6, -11, 42 + era * 2], [30, -5, 36 + era * 2]]) {
      const col = steel ? '#aab4b8' : era === 2 ? '#857d70' : '#6a5f58'; g.beginPath(); g.moveTo(x - 4.4, y); g.lineTo(x - 4.4, y - h); g.arc(x, y - h, 4.4, Math.PI, 0); g.lineTo(x + 4.4, y); g.ellipse(x, y, 4.4, 2.2, 0, 0, Math.PI); g.closePath(); g.fillStyle = col; g.fill();
      g.save(); g.clip(); rect(x + 1.2, y - h - 5, 4, h + 9, 'rgba(255,255,255,.14)'); rect(x - 5, y - h * .55, 10, 1.5, shade(col, .55)); rect(x - 5, y - h, 10, 1.2, shade(col, .6)); g.restore(); g.strokeStyle = LINE; g.lineWidth = .9; g.stroke();
      g.beginPath(); g.moveTo(x - 5.4, y - 2.4); g.lineTo(x - 5.4, y); g.ellipse(x, y, 5.4, 2.7, 0, Math.PI, 0, true); g.lineTo(x + 5.4, y - 2.4); g.ellipse(x, y - 2.4, 5.4, 2.7, 0, 0, Math.PI); g.closePath(); g.fillStyle = shade(col, .74); g.fill(); g.stroke();
    }
    if (steel) stack(-26, -12, 56, 2.6, '#b9bec0', [[.86, .93, '#b5543e']]); else if (era > 1) stack(-26, -12, 54, 4.2, '#b3aa97', [[.88, .94, '#8d8474']]); else if (era) chimney(-26, -12, 49);
    const h = [21, 25, 22, 19][era], b = steel ? flat(-14.5, -2, 24, 19, h, wall, c.roof) : box(-14.5, -2, 24, 19, h, wall), u = (t, o) => up(mix(b.L, b.B, t), o);
    if (steel) ribbon(b, h, 13, 1, on); else { wins(b, h, 3, 2, 5, [.3, .45], on ? .7 : 0); roof(-14.5, -2, 25, 20, h, era === 2 ? 7 : 11, era === 2 ? '#6d7274' : era ? shade(c.roof, .86) : c.roof, wall); }
    ruts(u(.28, 0), u(.62, 0)); poly(steel ? [u(.28, 0), u(.62, 0), u(.62, 11), u(.28, 11)] : [u(.28, 0), u(.62, 0), u(.62, 10), u(.45, 13), u(.28, 10)], on ? '#e08438' : '#33241b');
    /* 용광로. 네모난 돌 받침에서 위로 갈수록 좁아진다. 공장 벽에 걸치지 않게 옆에 따로 세운다 */
    box(X, Y, 10.5, 10.5, 3.4, steel ? '#8b979c' : '#7d7364'); const w = z => 9.4 - z * .076, ring = z => [[X - w(z), Y - z], [X, Y + w(z) / 2 - z], [X + w(z), Y - z]], [a, m, r] = ring(3.4), [d, e, f] = ring(41), v = (t, o) => up(mix(a, m, t), o);
    poly([a, m, e, d], shade(body, .84)); hatch([a, m, e, d]); poly([m, r, f, e], shade(body, 1.14)); g.lineCap = 'butt'; for (const z of [13, 23, 33]) line(ring(z), edge, 1.4);
    box(X, Y - 41, 8.4, 8.4, 3.4, steel ? '#6d787e' : '#4a403a'); oval(X, Y - 44.4, 4.8, 2.4, on ? '#e08438' : '#1c1613'); g.strokeStyle = INK; g.lineWidth = .7; g.stroke();
    /* 쇳물이 나오는 구멍에서 모래판까지 홈이 이어지고, 거기서 쇳덩이가 굳는다 */
    const hot = on ? '#f2a63e' : '#4c4137', p = [2, 13]; poly([v(.26, 0), v(.74, 0), v(.74, 5), v(.5, 7.4), v(.26, 5)], on ? '#f0a03a' : '#231812');
    poly([[p[0] - 10, p[1]], [p[0], p[1] + 5], [p[0] + 10, p[1]], [p[0], p[1] - 5]], '#b79c69'); g.lineJoin = 'round'; for (const [col, q] of [[LINE, 3.2], [hot, 1.6]]) line([[13.6, 1.8], [10.4, 7.2], [6.6, 9.4]], col, q);
    for (let i = 0; i < 4; i++) { const [s, t] = [p[0] - 7.2 + i * 2.7, p[1] + .5 + i * 1.35], glow = on && i < 2; fillIn([[s, t], [s + 7, t - 3.5], [s + 8.7, t - 2.65], [s + 1.7, t + .85]], glow ? '#f6b04a' : '#a9adb1'); fillIn([[s + 1.7, t + .85], [s + 8.7, t - 2.65], [s + 8.7, t - 1.5], [s + 1.7, t + 2]], glow ? '#c9672a' : '#6d7074'); trace([[s, t], [s + 7, t - 3.5], [s + 8.7, t - 2.65], [s + 8.7, t - 1.5], [s + 1.7, t + 2], [s, t + 1.1]]); g.closePath(); g.strokeStyle = INK; g.lineWidth = .6; g.stroke(); }
    /* 석탄 더미. 2차 대전부터는 통에 담아 두고 비탈길로 끌어 올려 아가리에 붓는다 */
    if (era < 2) for (const [a, b, r] of [[27.4, 6, 3], [33, 4.6, 3.4], [37.6, 7.4, 2.8], [30, 10, 3.4], [35.2, 11, 3.2], [25.4, 10.4, 2.4]]) lump(a, b, r, a + 3);
    else {
      const A = [32.4, 6], B = [X + 2.6, Y - 43], n = [1.5, .8], s = k => [A[0] + n[0] * k, A[1] + n[1] * k], t = k => [B[0] + n[0] * k, B[1] + n[1] * k], M = mix(A, B, .42), col = steel ? '#7f8b91' : '#6b665c';
      box(32, 8, 5.6, 5.6, 4.4, steel ? '#a3adb1' : '#9a927f'); lump(29.6, 5.4, 2.6, 4); lump(34.6, 5.2, 2.6, 9);
      frame([[[M, [M[0], 6.6]], col, 1.3], [[s(-1), t(-1)], col, 1.2], [[s(1), t(1)], col, 1.2]].concat([.14, .26, .38, .5, .62, .74, .86].map(k => [[mix(s(-1), t(-1), k), mix(s(1), t(1), k)], col, .9]))); lump(32.2, 8, 3, 6); const q = mix(A, B, .58); poly([[q[0] - 2.4, q[1] + 1], [q[0] + 2.2, q[1] + 2.4], [q[0] + 2.6, q[1] - 2.4], [q[0] - 2, q[1] - 3.8]], '#3b3a3f');
    }
    weeds(b, [.08, .8, 1.6]);
    g.restore();
  }
};
/* 늘어진 줄과 땅에 박은 말뚝. h는 매듭의 높이와 말뚝의 키 */
const rope = (p, q, h) => [Array.from({ length: 7 }, (_, i) => { const t = i / 6; return up(mix(p, q, t), h - 8 * t * (1 - t) * 1.1); }), '#b89b64', .9], post = (p, h, w = 2) => [[up(p, -.4), up(p, h)], '#8f6a42', w];
/* 빈터. 말뚝을 박고 줄을 쳐 두었다 */
function stakes() {
  const [L, B, R, T] = [[-25, 0], [0, 12.5], [25, 0], [0, -12.5]];
  frame([rope(L, T, 5), rope(T, R, 5), post(T, 7)]); frame([rope(L, B, 5), rope(B, R, 5), post(L, 7), post(R, 7), post(B, 7)]);
}
/* 짓는 중. 벽이 q만큼 올라왔고 둘레에 비계를 세웠다 */
function rising(list, q) {
  for (const [x, y, a, b, h, col] of list) {
    const k = Math.max(1.6, h * Math.min(1, q * 1.25)), c = box(x, y, a, b, k, col), top = [c.L, c.B, c.R, c.T].map(p => up(p, k)); poly(top.map(p => mix(p, [x, y - k], .16)), '#5b4837');
    if (q > .8) { const r1 = up(mix(top[0], top[1], .5), 7), r2 = up(mix(top[3], top[2], .5), 7); g.lineCap = 'butt'; const beams = [[[r1, r2], '#8f6a42', 1.4]]; for (const t of [0, .33, .67, 1]) { const m = mix(r1, r2, t); beams.push([[mix(top[0], top[3], t), m, mix(top[1], top[2], t)], '#a07a4c', 1.2]); } frame(beams); }
    const H = h + 5, foot = [[c.L[0] - 2, c.L[1] + .4], [(c.L[0] + c.B[0]) / 2 - 1.4, (c.L[1] + c.B[1]) / 2 + 1.6], [c.B[0], c.B[1] + 2.2], [(c.B[0] + c.R[0]) / 2 + 1.4, (c.B[1] + c.R[1]) / 2 + 1.6], [c.R[0] + 2, c.R[1] + .4]];
    const poles = []; for (const z of [.36, .78]) for (let i = 0; i < 4; i++) poles.push([[up(foot[i], H * z), up(foot[i + 1], H * z)], '#b08a58', 1.2]);
    for (const p of foot) poles.push(post(p, H, 1.4));
    frame(poles, .8);
  }
}
/* 모병소 깃대가 서는 높이와, 총포 공방의 굴뚝 끝 */
const PEAK = [27, 29, 17, 17], FUME = [[-13, -54], [-13, -59], [-12, -57], [3, -21]];
/* 맞은 건물에 불이 붙는 자리. 반쯤 부서지면 하나, 거의 무너지면 둘이다 */
const SCORCH = { home: [[-12, -20, 1], [2, -14, .9]], hall: [[-9, -21, 1.1], [10, -20, .9]], mill: [[-13, -21, 1.1], [3, -15, .9]], shop: [[-9, -23, 1.1], [11, -15, .9]] };
/* o: era, lvl 지은 단계, up 짓는 정도(-1이면 안 짓는다), on 0~1 일하는 정도, hurt 0(멀쩡함)~1(무너짐), time */
function yard(ctx, x, y, team, kind, o) {
  const c = TEAM[team], on = o.on > .5, era = o.era || 0, b = [-47, -66, 89, 94], pile = () => { crate(-19, 9); g.lineCap = 'butt'; for (let i = 0; i < 3; i++) poly([[-12 + i, 13 - i * 1.6], [0 + i, 19 - i * 1.6], [3 + i, 17.5 - i * 1.6], [-9 + i, 11.5 - i * 1.6]], '#b58f5c'); };
  if (o.lvl) put(ctx, x, y, stamp([kind, team, era, o.lvl, on].join(), o.was), b, () => DONE[kind](c, on, era, o.lvl));
  else if (o.up < 0) put(ctx, x, y, 'stakes', b, stakes);
  if (o.up >= 0) { const q = Math.floor(o.up * 12) / 12; put(ctx, x, y, ['rise', kind, era, o.lvl, q].join(), b, () => { if (!o.lvl) shadow(FRAME[kind](o.lvl, era), q); rising(FRAME[kind](o.lvl, era), q); if (kind !== 'home') pile(); }); }
  if (o.lvl) live(ctx, x, y, () => {
    if (kind === 'home') { if (era < 2) for (let i = 0; i < o.lvl; i++) { const [a, d, , , h] = ROW(i, era); puffs(a + 3, d - h - 17, i * 7 + 2, o.time, 2, 0, .8); } }
    else if (kind === 'hall') { const z = -1 - PEAK[era]; frame([[[[0, z], [0, z - 18]], '#6b4a2e', 1.5]], LIVE); g.beginPath(); const at = i => Math.sin(o.time * 3.2 - i) * .3 * i; g.moveTo(.8, z - 17); for (let i = 1; i < 5; i++) g.lineTo(.8 + i * 3, z - 17 + at(i)); for (let i = 4; i >= 0; i--) g.lineTo(.8 + i * 3, z - 9.6 + at(i)); g.closePath(); g.fillStyle = c.flag; g.fill(); g.strokeStyle = LINE; g.lineWidth = 1.2; g.lineJoin = 'round'; g.stroke(); }
    else if (kind === 'mill') { if (o.on > 0) { const old = g.globalAlpha; g.globalAlpha = old * o.on; flame(13.8, -30.6, 1, o.time); g.globalAlpha = old; puffs(13.8, -40.6, 3, o.time, 5, era < 3 ? 1 : 0, o.on); } }
    else if (o.on > 0) puffs(...FUME[era], 4, o.time, 4, era < 3 ? 1 : 0, o.on);
    SCORCH[kind].slice(0, o.hurt > .75 ? 2 : o.hurt > .45 ? 1 : 0).forEach(([a, b, s], i) => { puffs(a, b - 8, i + 21, o.time, 3, 1); flame(a, b, s, o.time + i * 2); });
  });
}
/* 무너진 건물. 부서진 벽과 들보가 잠깐 남았다가 흙에 묻힌다. q가 1이면 다 사라진다 */
function rubble(ctx, x, y, seed, q) {
  const v = seed % 3; ctx.save(); ctx.globalAlpha *= 1 - Math.max(0, q - .6) / .4;
  put(ctx, x, y, 'rubble' + v, [-38, -20, 72, 44], () => {
    const r = i => rnd(v * 31 + i * 1.7), list = [], bits = ['#a5604a', '#b08a62', '#8d5444', '#948b78'];
    for (let i = 0; i < 20; i++) { const a = i * 2.4 + r(i), d = Math.sqrt((i + .5) / 20); list.push([Math.cos(a) * 25 * d, Math.sin(a) * 11.5 * d + 2, (4.4 + r(i + 40) * 4) * (1.5 - d * .7), i]); }
    dust([[0, 3, 28], [-16, 4, 12], [16, 3, 12]], 'rgba(58,44,30,.42)'); cast(list.map(([a, b, w]) => seat(a, b, w * .7, w * .5)));
    for (const [a, b, w, i] of list.sort((p, q) => p[1] - q[1])) if (i % 6 === 3) frame([[[[a - w * 1.2, b], [a + w * 1.3, b - w * 1.1]], '#6b4a2e', 2.2]]); else rockB(a, b, w * 1.6, w * 1.15, bits[i % 4], i + v);
  });
  ctx.restore();
}
/* ---------- 광물. 셋은 색만이 아니라 생김새부터 다르다 ---------- */
/* 석탄과 사금. 둥글게 깨진 조각 */
function lump(x, y, r, sd, col = '#3a393f') {
  const p = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd(sd) * 2, q = r * (.84 + rnd(sd * 3 + i) * .3); p.push([x + Math.cos(a) * q, y - r * .7 + Math.sin(a) * q * .82]); }
  trace(p); g.closePath(); g.fillStyle = col; g.fill();
  g.save(); g.clip(); oval(x + r * .3, y - r * 1.15, r * .75, r * .5, shade(col, 1.45)); g.restore();
  trace(p); g.closePath(); g.strokeStyle = INK; g.lineWidth = .9; g.stroke();
}
/* 철광석. 모나게 깨진 푸른 잿빛 쇳돌이다. 위와 오른쪽 면이 빛을 받고, 갈라진 틈에 녹이 슨다 */
function ironRock(x, y, w, h, sd) {
  const r = i => (rnd(sd * 3.7 + i) - .5) * .1, at = (a, b) => [x + w * a, y - h * b], c = sd % 2 ? '#7f919b' : '#74868f';
  /* 바깥 여섯 점과 앞 모서리 셋. 앞 모서리에서 세 면이 만난다 */
  const L = at(-.5, .1 + r(1)), TL = at(-.36 + r(2), .7 + r(3)), T = at(-.04 + r(4), 1), TR = at(.33 + r(5), .8 + r(6)), RR = at(.5, .14 + r(7)), B1 = at(.26, -.02), B0 = at(-.3, -.04), M = at(-.06 + r(8), .62 + r(9)), F = at(0 + r(10), -.05);
  fillIn([L, TL, M, F, B0], shade(c, .66)); fillIn([TL, T, TR, M], shade(c, 1.42)); fillIn([M, TR, RR, B1, F], c);
  const N = mix(TR, RR, .5), K = mix(M, F, .55); fillIn([mix(M, TR, .45), TR, N, mix(K, N, .45)], shade(c, 1.2)); fillIn([mix(TL, M, .5), M, K, mix(L, K, .55)], shade(c, .8));
  g.lineCap = g.lineJoin = 'round'; const z = Math.min(1.25, w / 13);
  line([mix(TL, T, .5), mix(mix(TL, T, .5), M, .55)], shade(c, 1.1), .9 * z); line([mix(M, F, .12), mix(M, F, .8), mix(F, B1, .5)], '#8a573c', 1.5 * z); line([mix(L, K, .3), mix(L, B0, .7)], '#74493a', 1.3 * z);
  line([TL, M, TR], INK, .6 * z); line([M, mix(M, F, .5)], INK, .6 * z);
  trace([L, TL, T, TR, RR, B1, F, B0]); g.closePath(); g.strokeStyle = INK; g.lineWidth = .9; g.stroke();
}
/* 금맥. 흰 석영 바위의 갈라진 틈에 금이 박혔다 */
function quartz(x, y, w, h, sd) {
  rockB(x, y, w, h, '#cdc4b0', sd); g.lineCap = g.lineJoin = 'round';
  const z = Math.min(1.25, w / 13), r = i => (rnd(sd * 5.1 + i) - .5) * .12, at = (a, b, i) => [x - w * (a + r(i)), y - h * (b + r(i + 9))];
  for (const [v, t] of [[[at(-.34, .1, 1), at(-.2, .3, 2), at(-.12, .55, 3), at(0, .8, 4)], .9], [[at(-.2, .3, 2), at(-.02, .36, 5), at(.1, .5, 6)], .6], [[at(.12, .06, 7), at(.2, .26, 8), at(.32, .34, 9)], .6]]) { line(v, 'rgba(96,66,20,.6)', (t + .6) * z); line(v, '#cf9f3a', t * z); }
  if (w > 9) [[-.26, .02, 1.7], [.05, -.04, 2.1], [.3, .02, 1.5]].forEach(([a, b, q], i) => lump(x + w * a, y - h * b + 1.8, q * z, sd + i, '#bf9136'));
}
/* 돌무더기 밑에 흩어진 가루. 겹쳐도 진해지지 않게 한 번에 칠한다 */
function dust(list, col) {
  if (inking) return;
  g.beginPath(); list.forEach(([x, y, r], i) => { for (let k = 0; k <= 10; k++) { const a = k / 10 * TAU, q = r * (.88 + rnd(i * 7 + k % 10) * .24), p = [x + Math.cos(a) * q, y + Math.sin(a) * q * .5]; if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.closePath(); }); g.fillStyle = col; g.fill();
}
/* 탄광. 원본의 탄광(mine) 그대로에 석탄 더미를 쌓았다 */
const COALS = [[-19, 11, 13, 11], [-8, 16, 15, 12], [6, 15, 14, 11], [17, 12, 15, 13], [27, 7, 11, 9], [-1, 20, 9, 6], [12, 19, 9, 7]];
function mine(ctx, x, y, left, o) {
  const n = Math.ceil(left * COALS.length);
  put(ctx, x, y, 'mine' + n, [-50, -56, 94, 84], () => {
    /* 더미 밑에 깔린 석탄 가루 */
    if (n) dust(COALS.slice(0, n).map(([a, b, w]) => [a, b + 1.6, w * .78]), 'rgba(44,38,36,.34)');
    cast([[[[-30, 2], [-8, 11], [7, 11], [3, -4]], 15], [[[0, 8], [25, 2]], 13]].concat([[-31, 6, 6], [30, 9, 6]].map(([a, b, r]) => seat(a, b, r, 5))));
    poly([[-30, 2], [-12, -22], [3, -10], [7, 11], [-8, 11]], '#6d6459'); poly([[-12, -22], [3, -10], [7, 11]], '#847a6c');
    poly([[-18, 6.9], [-11.4, -6], [-5.4, 11]], '#161110');
    /* 권양탑. 두 다리를 가로대와 버팀대로 묶었다 */
    box(25, 3.4, 4, 4, 2.6, '#8f8674'); box(0, 9.4, 4, 4, 2.6, '#8f8674');
    frame([[[[4.7, -13], [23.6, -2]], '#5d3c25', 2.4], [[[4.7, -13], [19, -16]], '#5d3c25', 2.4], [[[0, 7], [11, -41], [25, 1]], '#6e482c', 3]]);
    [[-31, 6, 9, 6], [30, 9, 9, 6]].forEach(([a, b, w, h], i) => rockB(a, b, w, h, '#8f8674', i + 4));
    COALS.slice(0, n).sort((p, q) => p[1] - q[1]).forEach(([a, b, w], i) => { lump(a - w * .3, b + 1, w * .34, i * 3 + 1); lump(a + w * .32, b, w * .3, i * 5 + 2); lump(a, b + 2.4, w * .36, i * 7 + 3); });
  });
  live(ctx, x, y, () => {
    g.beginPath(); g.arc(11, -42, 8, 0, 7);
    for (let i = 0; i < 3; i++) { const a = o.turn + i * Math.PI / 3; g.moveTo(11 - Math.cos(a) * 8, -42 - Math.sin(a) * 8); g.lineTo(11 + Math.cos(a) * 8, -42 + Math.sin(a) * 8); }
    g.strokeStyle = '#2b1d14'; g.lineWidth = 2.5; g.stroke();
  });
}
/* 한가운데 금광. 바위산 둘레에 금이 드러나 있다 */
const NUGGETS = [[-22, 11, 13, 15], [-9, 15, 15, 17], [5, 14, 14, 14], [17, 12, 16, 18], [28, 7, 12, 12], [-32, 6, 11, 11], [-2, 20, 9, 8], [12, 19, 9, 8], [-16, 18, 8, 7], [23, 17, 8, 7]];
function hill(ctx, x, y, left) {
  const n = Math.ceil(left * NUGGETS.length);
  put(ctx, x, y, 'hill' + n, [-66, -54, 114, 84], () => {
    dust(NUGGETS.slice(0, n).map(([a, b, w]) => [a, b + 1.2, w * .72]).concat([[8, 3, 24], [-17, 6, 18], [30, 8, 12], [-33, 8, 9.6]]), 'rgba(92,72,42,.26)');
    cast([[[[-41, 8], [-33, 2], [29, 2], [40, 8], [30, 11], [-33, 11]], 20]]);
    [[8, 2, 42, 52, 8], [-17, 5, 32, 34, 3], [30, 8, 20, 22, 5], [-33, 8, 16, 13, 6]].forEach(([a, b, w, h, k]) => rockB(a, b, w, h, '#978d7b', k));
    NUGGETS.slice(0, n).sort((p, q) => p[1] - q[1]).forEach(([a, b, w, h], i) => quartz(a, b, w * 1.05, h * .9, i * 3 + 1));
  });
}
/* 철 덩이와 작은 금맥 */
const ROCKS = { iron: [[0, -1, 19, 13], [-9, 3, 12, 9], [8, 4, 12, 8], [0, 7, 9, 6]], gold: [[1, 0, 15, 17], [-8, 3, 10, 9], [8, 5, 9, 8]] };
function ore(ctx, x, y, left, kind) {
  const n = left > 0 ? Math.max(1, Math.ceil(left * ROCKS[kind].length)) : 0;
  put(ctx, x, y, kind + n, [-24, -24, 43, 37], () => {
    const list = ROCKS[kind].slice(0, n); dust(list.map(([a, b, w]) => [a, b + .8, w * .74]).concat([[-10, 4.4, 5], [10, 6.4, 5], [3, 8.4, 4.4]]), 'rgba(92,72,42,.26)');
    cast(list.map(([a, b, w]) => seat(a, b, w * .46, 5.6)));
    [[-10, 4, 7, 4], [10, 6, 7, 4], [3, 8, 6, 3]].forEach(([a, b, w, h], i) => rockB(a, b, w, h, '#a39780', i));
    list.sort((p, q) => p[1] - q[1]).forEach(([a, b, w, h], i) => (kind === 'iron' ? ironRock : quartz)(a, b, w, h, i * 5 + 2));
  });
}
/* 마을 집. 원본의 노동자 주택(home) */
const WALLS = ['#d9c49a', '#c08a74', '#ddd0ac'], TOPS = ['#7d5444', '#565f70', '#7a6248'];
/* 장갑열차가 서는 버려진 역. 창은 널빤지로 막혔고, 승강장은 철길을 따라 길게 놓인다. back이면 승강장이 역 뒤쪽이다 */
function station(back) {
  const deck = () => { const k = back ? -1 : 1, c = box(20 * k, 10 * k, 18, 46, 3, '#a89c84'); for (let i = 1; i < 8; i++) { const p = mix(c.L, c.T, i / 8), q = mix(c.B, c.R, i / 8); line([up(p, 3), up(q, 3)], 'rgba(60,46,30,.28)', .7); } const e = back ? [c.L, c.T] : [c.B, c.R], o = back ? 1 : -1; line([mix(...e, .03), mix(...e, .97)].map(p => [p[0] + o * .9, p[1] - 3 + o * .45]), '#e3dabb', 1); return c; };
  const hut = () => {
    const h = 15, c = box(0, 0, 20, 24, h, '#a98b6b'), boards = (p, q, t) => { const at = (u, o) => up(mix(p, q, u), o); poly([at(t, 4.4), at(t + .2, 4.4), at(t + .2, 11), at(t, 11)], '#4a3a2b'); for (const [a, b] of [[5.2, 9.6], [9.6, 5.6]]) frame([[[at(t - .02, a), at(t + .22, b)], '#a4814f', 1.4]]); };
    boards(c.L, c.B, .12); boards(c.B, c.R, .14); boards(c.B, c.R, .62); door(c, .56, '#33261b'); roof(0, 0, 23, 27, h, 9, '#5d5148', '#a98b6b');
  };
  const board = (x, y) => { frame([-6, 6].map(k => post([x + k, y - k / 2], 13, 1.4))); poly([[x - 7.4, y - 8.4 + 3.7], [x + 7.4, y - 8.4 - 3.7], [x + 7.4, y - 13.4 - 3.7], [x - 7.4, y - 13.4 + 3.7]], '#d8cba6'); line([[x - 4.6, y - 11 + 2.3], [x + 4.6, y - 11 - 2.3]], '#5d4630', 1.3); };
  shadow([[0, 0, 20, 24, 15], back ? [-20, -10, 18, 46, 3] : [20, 10, 18, 46, 3]], 1, back ? [] : [seat(-5, 24, 6), seat(3.4, 28, 6)]);
  if (back) { deck(); board(-22, -16); hut(); } else { hut(); deck(); board(24, 6); crate(-5, 24); crate(3.4, 28); }
}
function house(ctx, x, y, kind, v, time) {
  const wall = WALLS[v % 3], top = TOPS[(v >> 2) % 3], row = kind === 'row';
  if (kind === 'stop') { const back = x > N / 2; put(ctx, x, y, 'stop' + back, back ? [-60, -48, 92, 70] : [-34, -38, 92, 72], () => station(back)); return; }
  put(ctx, x, y, 'house' + kind + v % 3 + (v >> 2) % 3, [-37, -44, 82, 62], () => {
    if (row) {
      shadow([[0, -1, 36, 15, 15]]); const c = box(0, -1, 36, 15, 15, wall);
      wins(c, 15, [6, 2], 1, v, [.096, .432, .768]); [.1, .43, .77].forEach(t => door(c, t)); flue(-6, -21, 13); flue(5, -26.6, 13); roof(0, -1, 37, 16, 15, 10, top, wall); weeds(c, [.03, .35, 1.18, 1.8]);
    } else {
      shadow([[0, 0, 21, 16, 14]]); const c = box(0, 0, 21, 16, 14, wall);
      wins(c, 14, 2, 1, v, [.35]); door(c, .35); flue(4, -21.5, 13); roof(0, 0, 22, 17, 14, 11, top, wall); weeds(c, [.08, .86, 1.5]);
    }
  });
  live(ctx, x, y, () => row ? puffs(5, -40.4, v, time, 3, 0) : puffs(4, -35.3, v, time, 3, 0));
}

/* 사람을 보낸 곳에 꽂는 작은 깃대 */
function mark(ctx, x, y, t) {
  live(ctx, x, y, () => {
    oval(0, 0, 6, 2.6, 'rgba(239,230,208,.28)'); frame([[[[0, 0], [0, -19.4]], '#a5845a', 1.5]], LIVE);
    trace([[.4, -19.4], [11.4 + Math.sin(t * 5) * .8, -15.6 + Math.cos(t * 5) * .5], [.4, -11.6]]); g.closePath(); g.fillStyle = '#d0a748'; g.fill(); g.strokeStyle = LINE; g.lineWidth = 1.2; g.stroke();
  });
}

/* ---------- 나무와 바위 ---------- */
/* 밑동은 땅에서 벌어진다. 막대기 끝처럼 둥글게 끝나면 꽂아 둔 것처럼 보인다 */
function bole(w, h) {
  g.beginPath(); g.moveTo(-w * 2.1, 1.1); g.quadraticCurveTo(-w * .8, .2, -w * .62, -h); g.lineTo(w * .62, -h); g.quadraticCurveTo(w * .8, .2, w * 2, .9); g.quadraticCurveTo(w * .9, .9, w * .5, 1.8); g.quadraticCurveTo(0, .9, -w * .6, 2); g.quadraticCurveTo(-w, 1, -w * 2.1, 1.1); g.closePath();
  g.fillStyle = '#5d4028'; g.fill(); g.strokeStyle = LINE; g.lineWidth = .9; g.lineJoin = 'round'; g.stroke(); g.beginPath(); g.moveTo(w * .1, 0); g.quadraticCurveTo(w * .22, -h * .5, w * .16, -h); g.lineTo(w * .5, -h); g.quadraticCurveTo(w * .6, -.6, w * 1.3, .8); g.closePath(); g.fillStyle = '#7a5636'; g.fill();
}
const tufts = (x, y, flip = 1) => { if (inking) return; for (const [d, h, a] of [[-1.7, 2.1, -.8], [1.8, 2.4, .9], [0, 3.2, .2]]) { trace([[x + d * flip - .8, y], [x + d * flip + a * flip, y - h], [x + d * flip + .8, y]]); g.closePath(); g.fillStyle = '#76864d'; g.fill(); g.strokeStyle = 'rgba(40,35,18,.6)'; g.lineWidth = .5; g.lineJoin = 'round'; g.stroke(); } };
function treeRaw(r, v) {
  const kind = v < .24 ? 'fir' : v < .36 ? 'poplar' : 'oak', h = r * (kind === 'oak' ? 1.5 : 1.9);
  if (kind === 'fir') { bole(1.5, 4); for (let i = 0; i < 3; i++) { const w = r * (1 - i * .22), b = -3 - i * r * .55, top = [0, b - r * 1.05]; poly([[-w, b], top, [w, b], [0, b + r * .14]], '#566b4b'); fillIn([[r * .1, b + r * .1], [r * .04, b - r * .9], [w - .8, b - .3]], '#6a805b'); } return; }
  bole(1.7, h * .5); frame([[[[0, -h * .45], [0, -h * .8]], '#5d4028', 2], [[[0, -h * .4], [-r * .45, -h * .85]], '#5d4028', 1.7], [[[0, -h * .5], [r * .45, -h * .9]], '#5d4028', 1.7]]); g.lineCap = 'butt';
  const cy = -h, rx = kind === 'poplar' ? r * .55 : r, ry = kind === 'poplar' ? r * 1.35 : r * .82, n = 9;
  const crown = () => {
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU, k = .82 + rnd(i % n + v * 50) * .3, x = Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k, m = a - Math.PI / n;
      if (i) g.quadraticCurveTo(Math.cos(m) * rx * 1.22, cy + Math.sin(m) * ry * 1.22, x, y); else g.moveTo(x, y);
    }
  };
  crown(); g.fillStyle = '#6b8150'; g.fill(); g.save(); g.clip(); oval(-rx * .5, cy + ry * .62, rx * 1.15, ry * .62, '#586d42'); oval(rx * .35, cy - ry * .4, rx * .8, ry * .65, '#849a62'); g.restore();
  crown(); g.strokeStyle = 'rgba(40,35,18,.75)'; g.lineWidth = .8; g.stroke();
  g.beginPath(); for (let i = 0; i < 3; i++) { const x = (rnd(i + v * 13) - .62) * rx, y = cy + rnd(i + v * 29) * ry * .55; g.moveTo(x - 2, y); g.quadraticCurveTo(x, y + 2, x + 2.5, y - .5); }
  g.strokeStyle = 'rgba(40,35,18,.35)'; g.stroke();
}
/* 나무와 바위의 그림자. 숲에서는 여럿이 겹치므로 땅을 그릴 때 한 번에 깐다. list의 하나는 [x, y, a, b, 바위인가] */
function woods(list) {
  g.beginPath(); const ring = (x, y, a, b) => { g.moveTo(x + a, y); g.ellipse(x, y, a, b, 0, 0, TAU); };
  for (const [tx, ty, a, b, stone] of list) {
    const x = tx * U, y = ty * U;
    if (stone) { const s = 12 + Math.floor(b * 3) * 4; ring(x - s * .34, y + 3.2, s * .78, s * .22); continue; }
    const v = Math.floor(a * 14) / 14, r = 8 + Math.floor(b * 4) * 1.2, kind = v < .24 ? 'fir' : v < .36 ? 'poplar' : 'oak', d = r * (kind === 'oak' ? 1.5 : 1.9) * LEAN;
    if (kind === 'fir') { ring(x - 2, y + .4, r, r * .4); g.moveTo(x, y + .4 - r * .4); g.lineTo(x, y + .4 + r * .4); g.lineTo(x - r * 1.5 - 2, y + .6); g.closePath(); continue; }
    ring(x - 1, y + .4, 3.6, 1.7); g.moveTo(x, y - .8); g.lineTo(x, y + 1.8); g.lineTo(x - d, y + 1.8); g.lineTo(x - d, y - .8); g.closePath(); ring(x - d, y + .6, r * (kind === 'oak' ? 1.14 : 1.02), r * (kind === 'oak' ? .42 : .3));
  }
  g.fillStyle = SHADE; g.fill();
}
function tree(ctx, x, y, a, b) {
  const v = Math.floor(a * 14) / 14, r = 8 + Math.floor(b * 4) * 1.2;
  put(ctx, x, y, 'tree' + v + '|' + r, [-r * 1.42 - 2, -r * 3.6 - 2, r * 2.8 + 4, r * 4.05 + 4], () => treeRaw(r, v));
}
function rock(ctx, x, y, a, b) {
  const v = Math.floor(a * 6), s = 12 + Math.floor(b * 3) * 4;
  put(ctx, x, y, 'rock' + v + '|' + s, [-s * .86 - 1, -s, s * 1.5 + 2, s * 1.4 + 3], () => { rockB(0, 3, s, s * .72, '#a39780', v + 1); tufts(-s * .34, 4.6, -1); if (v % 2) tufts(s * .3, 4.8); });
}

/* ---------- 땅 ---------- */
/* 온 지도의 바탕색을 작게 한 장 칠해 두고 화면마다 늘려 쓴다 */
let tint = null;
function makeTint() {
  const K = 3, S = N * K, im = new ImageData(S, S);
  const wood = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) n += T[World.cell(x + i, y + j)] === TREE ? 1 : 0;
    wood[y * N + x] = n / 9;
  }
  const C = { lo: [178, 186, 140], hi: [197, 202, 158], dry: [207, 197, 153], wood: [153, 165, 119] };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i + .5) / K - .5, y = (j + .5) / K - .5, n = noise(x / 9, y / 4.6, 21) * .65 + noise(x / 2.8, y / 1.5, 22) * .35;
    const d = Math.max(0, noise(x / 13, y / 6.6, 23) - .55) * 2, o = (j * S + i) * 4;
    for (let c = 0; c < 3; c++) {
      let v = C.lo[c] + (C.hi[c] - C.lo[c]) * n;
      v += (C.dry[c] - v) * d; v += (C.wood[c] - v) * wood[World.cell(x, y)] * .8;
      im.data[o + c] = v;
    }
    im.data[o + 3] = 255;
  }
  tint = canvas(S, S); tint.getContext('2d').putImageData(im, 0, 0);
}
/* 기지와 광물 둘레의 밟혀 드러난 흙. 안개 너머로 자리를 들키지 않게 찾은 곳에만 깐다 */
const BARE = p => p.b ? [2.7, 1.5] : p.k ? p.big ? [7.6, 4.3] : p.k === 'coal' ? [4.4, 2.5] : [2.4, 1.5] : [6.4, 3.5];
function bare(p) {
  const [rx, ry] = BARE(p);
  g.save(); g.translate(p.x * U, p.y * U); g.scale(rx * U, ry * U);
  const c = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  c.addColorStop(0, 'rgba(207,194,148,1)'); c.addColorStop(.47, 'rgba(207,194,148,1)'); c.addColorStop(1, 'rgba(207,194,148,0)');
  g.fillStyle = c; g.fillRect(-1, -1, 2, 2); g.restore();
}
/* 길. 땅에 누운 원처럼 납작한 붓으로 그어야 비스듬히 본 폭이 나온다 */
/* 집 앞까지 난 오솔길은 집에서 끝낸다. 집 뒤로 삐져나오면 집이 길 위에 얹힌 것처럼 보인다 */
const toDoor = r => { const i = r.findIndex(([x, y]) => World.HOUSES.some(h => Math.abs(x - h.x) < 1.3 && Math.abs(y - h.y) < .7)); return i > 1 ? r.slice(0, i + 1) : r; };
const [ROAD, TRAIL] = [World.ROADS, World.TRAILS.map(toDoor)].map(list => list.map(r => r.map(([x, y]) => [x * U, y * U * 2])));
function strip(list, coats) {
  g.save(); g.scale(1, .5); g.lineCap = g.lineJoin = 'round';
  for (const [col, w] of coats) for (const r of list) line(r, col, w);
  g.restore();
}
const gap = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
const slant = (x, y, a) => [[x - a, y], [x, y + a / 2], [x + a, y], [x, y - a / 2]];
/* 건물 터. 벽과 같은 각도로 누웠다. 기지 앞은 돌을 깐 마당이라 턱이 지고, 나머지는 사람이 밟아 풀이 벗겨진 흙이라 가장자리가 풀밭에 섞인다 */
function lot(x, y, a, col, tiled) {
  const D = slant(x, y, a);
  if (!tiled) return dirt(x, y, a, col);
  fillIn([[x - a - 2.4, y + 1.4], [x - 2.4, y + a / 2 + 1.4], [x, y + a / 2 + 1.8], [x - a, y]], SHADE); fillIn([D[0], D[1], [x, y + a / 2 + 2], [x - a, y + 2]], '#97835e'); fillIn([D[1], D[2], [x + a, y + 2], [x, y + a / 2 + 2]], '#b9a57c'); line([[x - a, y + 2], [x, y + a / 2 + 2], [x + a, y + 2]], 'rgba(60,44,26,.6)', .9);
  g.save(); trace(D); g.closePath(); g.fillStyle = col; g.fill(); g.clip();
  for (let k = -a; k <= a; k += a / 5) { line([[x - a + (k + a) / 2, y - (k + a) / 4], [x + (k + a) / 2, y + a / 2 - (k + a) / 4]], 'rgba(92,70,42,.22)', .7); line([[x - a + (k + a) / 2, y + (k + a) / 4], [x + (k + a) / 2, y - a / 2 + (k + a) / 4]], 'rgba(92,70,42,.22)', .7); }
  g.fillStyle = 'rgba(70,50,30,.2)';
  for (let i = 0; i < a * .8; i++) { const p = rnd(i + x) - .5, q = rnd(i + y + 7) - .5; g.fillRect(x + (p + q) * a, y + (p - q) * a / 2, 2, 1); }
  g.restore();
  trace(D); g.closePath(); g.strokeStyle = 'rgba(80,60,36,.55)'; g.lineWidth = 1.2; g.lineJoin = 'round'; g.stroke();
}
/* 밟혀 드러난 흙. 바깥으로 갈수록 풀이 섞여 옅다 */
function dirt(x, y, a, col) {
  const n = 26, edge = (k, sd, rough) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t), r = a * k / Math.pow(Math.pow(Math.abs(c), 1.24) + Math.pow(Math.abs(s), 1.24), 1 / 1.24) * (1 + (rnd(i * 2.3 + x * .7 + sd) - .5) * rough); return [x + c * r, y + s * r / 2]; });
  const blob = (p, c) => { g.beginPath(); p.forEach((q, i) => { const m = mix(q, p[(i + 1) % n], .5); if (i) g.quadraticCurveTo(q[0], q[1], m[0], m[1]); else g.moveTo(m[0], m[1]); }); g.quadraticCurveTo(p[0][0], p[0][1], ...mix(p[0], p[1], .5)); g.closePath(); g.globalAlpha = c; g.fillStyle = col; g.fill(); g.globalAlpha = 1; };
  blob(edge(1.12, 3, .1), .38); blob(edge(1, 8, .12), .5); blob(edge(.86, 5, .1), .9);
  g.fillStyle = 'rgba(70,50,30,.2)'; for (let i = 0; i < a * .7; i++) { const p = rnd(i + x) - .5, q = rnd(i + y + 7) - .5; g.fillRect(x + (p + q) * a * .96, y + (p - q) * a * .48, 2, 1); }
  /* 가장자리를 파고든 풀 */
  g.fillStyle = 'rgba(66,66,34,.42)'; for (const [i, p] of edge(1, 1, .2).entries()) if (i % 3 === 0 && rnd(i * 5.7 + y) < .5) for (let k = 0; k < 3; k++) g.fillRect(p[0] + k * 2.6 - 3, p[1] - (k === 1 ? 1.2 : 0), 1, 3);
}
/* 강. 건너편 둑은 흙벽이 드러나고, 앞쪽 둑은 물을 가린다 */
const WALL = 6.5;
function river(f, x0, x1) {
  const H = World.HALF * U, y = x => f(x / U) * U, from = Math.floor(x0 / 4) * 4 - 8, to = x1 + 8;
  const edge = o => { const p = []; for (let x = from; x <= to; x += 4) p.push([x, y(x) + o]); return p; };
  const band = (a, b, col) => { trace(edge(a).concat(edge(b).reverse())); g.closePath(); g.fillStyle = col; g.fill(); };
  band(-H - 3.4, H + 3.4, 'rgba(214,203,164,.6)'); band(-H, H, '#a3bbb6'); band(-H, -H + WALL, '#97805a');
  for (let x = from; x < to; x += 4) {
    /* 건물 벽처럼 왼쪽을 보는 면은 어둡고 빗금이 진다 */
    const k = Math.max(0, Math.min(1, (y(x + 4) - y(x)) / 4 + .5));
    trace([[x, y(x) - H], [x + 4.3, y(x + 4.3) - H], [x + 4.3, y(x + 4.3) - H + WALL], [x, y(x) - H + WALL]]); g.closePath(); g.fillStyle = `rgba(60,42,22,${(k * .34).toFixed(2)})`; g.fill();
    if (k > .5) line([[x, y(x) - H + WALL], [x + 3.4, y(x + 3.4) - H]], 'rgba(40,27,18,.3)', .6);
  }
  band(-H + WALL, -H + WALL + 3.4, 'rgba(58,74,70,.26)'); band(H - 2.6, H, 'rgba(226,216,180,.7)');
  line(edge(-H), 'rgba(50,38,24,.7)', 1); line(edge(-H + WALL), 'rgba(50,38,24,.45)', .7); line(edge(H), 'rgba(50,38,24,.5)', .9);
  g.beginPath();
  for (let x = Math.floor(x0 / 13) * 13; x < x1; x += 13) { const o = -H + WALL + 6 + rnd(x * 2.3) * (H * 2 - WALL - 12); g.moveTo(x, y(x) + o); g.lineTo(x + 7, y(x + 7) + o); }
  g.strokeStyle = 'rgba(243,243,222,.5)'; g.lineWidth = .8; g.stroke();
}
/* 여울. 길과 같은 방향으로 놓인 징검돌 */
function ford(p) {
  const x = p.x * U, y = p.y * U;
  for (const k of [-1, 1]) oval(x + k * 28, y - k * 14 + (k > 0 ? 3 : 0), 13, 6.5, '#d3c69c');
  for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) {
    const n = rnd(i * 3 + j + x), a = x + i * 7.6 + j * 8 + n * 3, b = y - i * 3.8 + j * 4 + n * 1.6;
    g.beginPath(); g.ellipse(a, b + 2, 5.6, 3.1, 0, .2, Math.PI - .2); g.strokeStyle = 'rgba(243,243,222,.6)'; g.lineWidth = .8; g.stroke(); oval(a, b + 1.6, 4.6, 2.5, '#7f7767'); oval(a, b, 4.6, 2.4, '#c3baa4'); g.strokeStyle = 'rgba(65,56,40,.6)'; g.lineWidth = .7; g.stroke();
  }
}
/* 다리. 길 방향으로 누운 상판에 앞쪽 옆면과 말뚝, 난간이 선다. s는 길이 방향, t는 폭 방향(-1 뒤, 1 앞) */
const SPAN = 37, DECK = 11.5, at = (b, s, t, h) => [b.x * U + s * SPAN + t * DECK, b.y * U - s * SPAN / 2 + t * DECK / 2 - (h || 0)];
const POSTS = [-1, -.5, 0, .5, 1], LIFT = 3.6;
function handrail(b, t, from, to) {
  const list = POSTS.filter(s => s >= from && s <= to);
  frame([4.6, 8.6].map(h => [[at(b, from, t, LIFT + h), at(b, to, t, LIFT + h)], '#7d5a3a', 1.5]).concat(list.map(s => post(at(b, s, t, LIFT), 10.4, 2.2))), LIVE);
}
/* 상판은 땅보다 LIFT만큼 높다. 양 끝은 강둑에 박힌 돌받침이 받치고, 흙을 돋워 길과 잇는다. 물은 강둑보다 WALL만큼 낮다 */
function bridge(b) {
  const T = 1.12, W = -WALL, shore = World.HALF * U / SPAN, foot = shore - WALL / SPAN;
  /* 상판 밑의 그늘과 그 안에 선 말뚝 */
  fillIn([at(b, -shore, 1, LIFT - 4), at(b, shore, 1, LIFT - 4), at(b, shore, 1, W), at(b, -foot, 1, W)], 'rgba(34,46,46,.5)');
  fillIn([at(b, .5, T, W), at(b, .5, T, 0), at(b, .5, .3, 0), at(b, .5, .3, W)], '#5f584b');
  for (const s of [-.24, .2]) { const p = at(b, s, 1); frame([[[up(p, LIFT - 3), up(p, W)], '#5d4028', 2.8]], LIVE); oval(p[0], p[1] - W + 1.5, 3.6, 1.7, '#7f9691'); g.beginPath(); g.ellipse(p[0], p[1] - W + .7, 4.4, 1.9, 0, .1, Math.PI - .1); g.strokeStyle = 'rgba(243,243,222,.75)'; g.lineWidth = .8; g.stroke(); }
  /* 그늘은 왼쪽 강둑에 진다 */
  fillIn([at(b, -1.06, -T), at(b, -shore, -T), [at(b, -shore, -T)[0] - 5, at(b, -shore, -T)[1]], [at(b, -1.06, -T)[0] - 5, at(b, -1.06, -T)[1]]], SHADE);
  const stone = (pts, rows) => { poly(pts, '#948b78'); g.save(); trace(pts); g.closePath(); g.clip(); for (const [a, z] of rows) line([a, z], 'rgba(50,42,30,.5)', .6); g.restore(); };
  stone([at(b, .5, T, W), at(b, shore, T, W), at(b, shore, T, 0), at(b, 1.07, T, 0), at(b, 1.07, T, LIFT - 1), at(b, .5, T, LIFT - 1)], [[at(b, .4, T, -.4), at(b, 1.1, T, -.4)], [at(b, .4, T, -3.4), at(b, .8, T, -3.4)], [at(b, .58, T, -3.4), at(b, .58, T, -.4)], [at(b, .64, T, -7), at(b, .64, T, -3.4)], [at(b, .74, T, -.4), at(b, .74, T, 3)], [at(b, .92, T, -.4), at(b, .92, T, 3)]]);
  stone([at(b, -foot, T, W), at(b, -.5, T, W), at(b, -.5, T, LIFT - 1), at(b, -1.07, T, LIFT - 1), at(b, -1.07, T, 0), at(b, -shore, T, 0)], [[at(b, -1.1, T, -.4), at(b, -.4, T, -.4)], [at(b, -.8, T, -3.4), at(b, -.4, T, -3.4)], [at(b, -.58, T, -3.4), at(b, -.58, T, -.4)], [at(b, -.74, T, -.4), at(b, -.74, T, 3)], [at(b, -.92, T, -.4), at(b, -.92, T, 3)]]);
  line([at(b, .5, T, W - .6), at(b, shore, T, W - .6)], 'rgba(243,243,222,.75)', .8);
  /* 돋운 흙 */
  for (const e of [-1, 1]) {
    const side = t => { const p = at(b, e * .98, t, LIFT), q = at(b, e * 1.3, t * .8); return [p, mix(p, q, .5).map((v, i) => v + (i ? 1 : 0)), q]; }, near = side(1), far = side(-1);
    fillIn([...near, at(b, e * 1.07, T, 0)], '#b09d72'); fillIn([...near, ...far.reverse()], '#d8caa6'); line(near, 'rgba(110,92,58,.5)', .8); if (e < 0) line(far, 'rgba(110,92,58,.5)', .8);
    for (const t of [-.42, .42]) line([at(b, e * 1.02, t, LIFT - .2), at(b, e * 1.32, t * .94)], '#c3b087', .8);
  }
  poly([at(b, -1, 1, LIFT), at(b, 1, 1, LIFT), at(b, 1, 1, LIFT - 2), at(b, shore, 1, LIFT - 2), at(b, .5, 1, LIFT - 4), at(b, -.5, 1, LIFT - 4), at(b, -shore, 1, LIFT - 2), at(b, -1, 1, LIFT - 2)], '#8b6842');
  poly([at(b, -1, -1, LIFT), at(b, 1, -1, LIFT), at(b, 1, 1, LIFT), at(b, -1, 1, LIFT)], '#a98556');
  for (let s = -.95; s < 1; s += .1) line([at(b, s, -1, LIFT), at(b, s, 1, LIFT)], 'rgba(60,40,20,.5)', .7);
  handrail(b, -1, -1, 1);
}
/* 앞쪽 난간은 다리 위 사람을 가려야 해서 땅이 아니라 그림 쪽에서 토막으로 그린다 */
function rail(ctx, i, k) { live(ctx, 0, 0, () => handrail(World.BRIDGES[i], 1, k ? 0 : -1, k ? 1 : 0)); }
const railY = (i, k) => at(World.BRIDGES[i], k ? .5 : -.5, 1)[1] / U;
/* 철길. 자갈 위에 침목을 놓고 두 줄로 쇠를 깔았다. 역 끝에는 막이가 선다 */
function track([p, q]) {
  const A = [p[0] * U, p[1] * U], a = bearing(q[0] - p[0], q[1] - p[1]), L = Math.hypot(q[0] - p[0], (q[1] - p[1]) / .56) * U + 14, on = (f, s, z) => { const v = lay(a, f, s, z); return [A[0] + v[0], A[1] + v[1]]; };
  fillIn([on(0, -10), on(L, -10), on(L + 3, 0), on(L, 10), on(0, 10)], 'rgba(150,138,112,.62)'); g.lineCap = 'butt';
  for (let f = 3; f < L; f += 6.4) line([on(f, -7.6), on(f, 7.6)], f % 3 > 1.4 ? '#6b5236' : '#5a4630', 2.4);
  for (const s of [-4.6, 4.6]) { line([on(0, s, -.5), on(L - 2, s, -.5)], 'rgba(40,32,24,.6)', 1.8); line([on(0, s, .4), on(L - 2, s, .4)], '#85898a', 1.3); }
  for (const s of [-4.6, 4.6]) line([on(L - 1, s), on(L - 1, s, 6)], '#4a3a28', 2.2); line([on(L - 1, -7, 5.4), on(L - 1, 7, 5.4)], '#a8733a', 2.8);
}
/* 독일의 좁은 철길. 큰길을 따라 깔렸고, 다리에서는 상판 위로 올라간다. 길처럼 땅에 누운 폭이 나오게 세로를 눌러 긋는다.
   갈라지는 데는 수레를 돌려세우는 둥근 판을 놓는다 */
function tramway(list) {
  const lift = ([x, y]) => World.BRIDGES.reduce((h, b) => Math.abs(y - b.y + (x - b.x) / 2) < .8 ? Math.max(h, LIFT * Math.min(1, Math.max(0, (1.3 - Math.abs(x - b.x) * U / SPAN) / .3))) : h, 0);
  const rails = list.map(r => r.map(p => [p[0] * U, (p[1] * U - lift(p)) * 2])), side = (r, s) => r.map((p, i) => { const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / L * s, p[1] + (b[0] - a[0]) / L * s]; });
  g.save(); g.scale(1, .5); g.lineJoin = 'round'; g.lineCap = 'butt';
  g.setLineDash([2.3, 3.7]); for (const r of rails) line(r, '#5f4a33', 11); g.setLineDash([]);
  for (const [col, w, d] of [['rgba(40,32,24,.62)', 2.5, 1], ['#868b8d', 1.4, 0]]) for (const r of rails) for (const s of [-3.3, 3.3]) line(side(r, s).map(p => [p[0], p[1] + d]), col, w);
  g.restore();
  for (const r of list.slice(1)) { const x = r[0][0] * U, y = r[0][1] * U; oval(x, y + .8, 9.4, 4.9, 'rgba(40,32,24,.6)'); oval(x, y, 9, 4.6, '#8b7a5c'); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); for (const k of [-1.5, 1.5]) line([[x - 7 + k, y + 3 + k * .5 - .6], [x + 7 + k, y - 3.6 + k * .5]], '#868b8d', 1.2); }
}
function field(p, s) {
  const x = p.x * U, y = p.y * U, a = 44, D = slant(x, y, a), [land, furrow] = s % 2 ? ['#c9bd84', 'rgba(134,112,62,.42)'] : ['#bfc48c', 'rgba(96,104,56,.38)'];
  /* 갈아 놓은 흙이 풀밭보다 조금 솟아 있고, 이랑 끝은 고르지 않다 */
  trace(slant(x, y + 1.6, a + 2.6)); g.closePath(); g.fillStyle = 'rgba(112,88,50,.42)'; g.fill();
  trace(D); g.closePath(); g.fillStyle = shade(land, .8); g.fill(); g.lineCap = 'round';
  for (let k = 0; k < 13; k++) { const q = (k + .5) / 13 * a, e = rnd(k + x) * 2.4, f = rnd(k * 3 + y) * 2.4, A = [x - a + q + e, y - q / 2 + e / 2], B = [x + q - f, y + a / 2 - q / 2 - f / 2]; line([up(A, -.7), up(B, -.7)], furrow, 2.6); line([A, B], land, 2.1); for (let t = .04 + rnd(k) * .05; t < .97; t += .075) { const p = mix(A, B, t); line([up(p, -.3), up(p, 1.6)], s % 2 ? '#a8944f' : '#7f9152', 1); } }
}
/* 한 화면 몫의 땅. ctx는 (0, 0)칸이 원점이고 1이 한 칸이다. pad만큼 넘치게 칠해 이음매를 없앤다.
   spots는 지금까지 찾은 기지와 광물과 건물 터(b), rails는 독일의 철길 */
function ground(ctx, sx, sy, pad, spots, rails) {
  if (!tint) makeTint();
  const x0 = sx * SEC - .5 - pad, y0 = sy * SEC - .5 - pad, w = SEC + pad * 2, K = tint.width / N;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tint, (x0 + .5) * K, (y0 + .5) * K, w * K, w * K, x0, y0, w, w);
  live(ctx, 0, 0, () => {
    const X = x0 * U, Y = y0 * U, W = w * U, tw = 36, th = 18, lots = spots.filter(p => p.b);
    for (const p of spots) if (!p.b) bare(p);
    /* 원본처럼 마름모 결을 옅게 깐다 */
    for (let r = Math.floor(Y / th) * 2 - 1; r * th / 2 < Y + W + th; r++) for (let q = Math.floor(X / tw) - 1; q * tw < X + W + tw; q++) {
      const cx = q * tw + (r & 1 ? tw / 2 : 0), cy = r * th / 2, n = hash(q, r, 31);
      trace([[cx, cy - th / 2], [cx + tw / 2, cy], [cx, cy + th / 2], [cx - tw / 2, cy]]); g.fillStyle = n < .5 ? `rgba(40,35,10,${(.1 * (.5 - n)).toFixed(3)})` : `rgba(255,250,230,${(.26 * (n - .5)).toFixed(3)})`; g.fill();
    }
    World.FIELDS.forEach(field);
    /* 테두리를 먼저 다 긋고 속을 채워야 갈림길이 끊기지 않는다 */
    strip(TRAIL, [['#a99c74', 13]]); strip(ROAD, [['#9a8a63', 23.6]]);
    strip(TRAIL, [['#d3c69c', 11.4]]); strip(ROAD, [['#d8caa6', 21.6], ['#c3b087', 12], ['#d8caa6', 10.4]]);
    /* 오솔길이 끝나는 곳은 밟힌 흙으로 번진다. 둥근 끝이 잘려 보이지 않게 한다 */
    for (const r of TRAIL) for (const [px, py] of [r[0], r[r.length - 1]]) if (!ROAD.concat(TRAIL).some(q => q !== r && q.some((b, i) => i && gap([px, py], q[i - 1], b) < 16))) { const x = px, y = py / 2, c = g.createRadialGradient(0, 0, 5, 0, 0, 21); c.addColorStop(0, 'rgba(211,198,156,1)'); c.addColorStop(.5, 'rgba(211,198,156,.85)'); c.addColorStop(1, 'rgba(211,198,156,0)'); g.save(); g.translate(x, y); g.scale(1, .56); g.fillStyle = c; g.fillRect(-21, -21, 42, 42); g.restore(); }
    for (const h of World.HOUSES) lot(h.x * U, h.y * U, h.k === 'row' ? 36 : 28, '#cfc296');
    for (const p of lots) lot(p.x * U, p.y * U, 35, '#cbb98b');
    for (const b of spots) if (!b.k && !b.b) lot(b.x * U, b.y * U + 2, 60, '#d2bf95', true);
    World.RIVERS.forEach(f => river(f, X, X + W));
    World.FORDS.forEach(ford); World.BRIDGES.forEach(bridge); World.TRACKS.forEach(track); rails.forEach(tramway);
    for (let y = Math.max(0, sy * SEC - 1); y <= Math.min(E, sy * SEC + SEC); y++) for (let x = Math.max(0, sx * SEC - 1); x <= Math.min(E, sx * SEC + SEC); x++) {
      const c = y * N + x, n = hash(x, y, 41);
      if (World.roadD[c] < 1.1 || T[c] === WATER || T[c] === HOUSE || World.RIVERS.some(f => Math.abs(y - f(x)) < 2.2) || World.BASES.some(b => Math.abs(x - b.x) / 4.2 + Math.abs(y - b.y) / 2.1 < 1) || lots.some(b => Math.abs(x - b.x) / 2.4 + Math.abs(y - b.y) / 1.3 < 1) || World.FIELDS.some(b => Math.abs(x - b.x) / 3.4 + Math.abs(y - b.y) / 1.7 < 1)) continue;
      const px = (x + hash(x, y, 42) - .5) * U, py = (y + hash(x, y, 43) - .5) * U;
      if (n < .34) { g.fillStyle = 'rgba(66,66,34,.42)'; for (let i = 0; i < 3; i++) g.fillRect(px + i * 3.2 - 3, py - (i === 1 ? 1.2 : 0), 1, 3); }
      else if (n < .38) { oval(px, py, 2, 1.3, '#b9ae96'); g.strokeStyle = 'rgba(65,56,40,.5)'; g.lineWidth = .6; g.stroke(); }
    }
    /* 오른쪽 옆 장에 선 나무의 그림자도 이 장까지 넘어온다 */
    const list = []; for (let y = Math.max(0, sy * SEC - 1); y <= Math.min(E, sy * SEC + SEC + 1); y++) for (let x = Math.max(0, sx * SEC - 1); x <= Math.min(E, sx * SEC + SEC + 3); x++) { const k = T[y * N + x]; if (k === TREE || k === World.ROCK) list.push([...World.rooted(x, y), k !== TREE]); }
    woods(list);
  });
}

/* ---------- 로비. 해 질 녘의 도시와 병과 나무 ---------- */
/* 원본의 학교와 교회에 난 아치창. f가 0이면 왼쪽 벽, 1이면 오른쪽 벽이고, skip은 문이 있어서 비워 둘 자리다 */
function arches(c, f, n, y, h, seed, glow = .5, skip = -1) {
  const [p, q] = f ? [c.B, c.R] : [c.L, c.B], W = q[0] - p[0];
  for (let i = 0; i < n; i++) { if (i === skip) continue; const at = (d, o) => up(mix(p, q, (i + .5) / n + d / W), o); poly([at(-1.8, y), at(1.8, y), at(1.8, y + h), at(0, y + h + 2.4), at(-1.8, y + h)], rnd(seed + i) < glow ? '#ecca78' : '#5d7683'); poly([at(-2.4, y - 1.4), at(2.4, y - 1.4), at(2.4, y), at(-2.4, y)], '#d9c9a6'); }
}
/* 지붕 위의 작은 종탑과, 네모난 탑의 뾰족지붕 */
function belfry(x, y, top) { rect(x - 2.6, y - 7, 5.2, 8, '#d8cdb4'); g.strokeStyle = INK; g.lineWidth = .7; g.strokeRect(x - 2.6, y - 7, 5.2, 8); dot(x, y - 3, 1.6, '#c9a24a'); poly([[x - 3.8, y - 7], [x + 3.8, y - 7], [x, y - 12.6]], top); }
function spire(c, h, rise, col, out = 0) { const o = p => [p[0] + Math.sign(Math.round(p[0] - (c.L[0] + c.R[0]) / 2)) * out, p[1] - h], T = [(c.L[0] + c.R[0]) / 2, (c.L[1] + c.R[1]) / 2 - h - rise], B = up(c.B, h - out / 2); poly([o(c.L), B, T], shade(col, .86)); poly([B, o(c.R), T], shade(col, 1.12)); return T; }
/* 탑의 두 벽에 달린 시계 */
function dial(c, h, r) { for (const [p, q, k] of [[c.L, c.B, .5], [c.B, c.R, -.5]]) { const m = up(mix(p, q, .5), h); g.save(); g.transform(1, k, 0, 1, m[0], m[1]); dot(0, 0, r + 1, '#4a3318'); dot(0, 0, r, '#fff3c4'); g.lineCap = 'butt'; line([[0, -r * .72], [0, 0], [r * .55, 0]], '#241a12', .9); g.restore(); } }
const MASON = { rifle: '#a9533d', gun: '#b8ac95', horse: '#b08a62' }, SLATE = '#4f638a';
/* 학교 건물이 앉은 자리. 그림자를 이 모양대로 깐다 */
const PLAN = { rifle: [[2, -8, 38, 16, 17], [29, 4, 13, 13, 24]], gun: [[1, -8, 34, 20, 18], [31, 4, 12, 12, 22]], horse: [[0, -9, 42, 15, 12], [28, 2, 17, 20, 15]] };
/* 로비의 학교 셋. 마당에 나와 있는 것이 그 학교가 여는 병과다. 단계마다 건물이 하나씩 는다 */
const SCHOOL = {
  rifle(lvl) {
    const wall = MASON.rifle, c = box(2, -8, 38, 16, 17, wall); arches(c, 0, 5, 5, 6, 3, .5, 2); arches(c, 1, 2, 5, 6, 9); door(c, .415); roof(2, -8, 39, 17, 17, 10, SLATE, wall); belfry(2, -31, SLATE);
    if (lvl > 1) { const t = box(29, 4, 13, 13, 35, wall); arches(t, 0, 1, 7, 6, 2, 1); arches(t, 1, 1, 7, 6, 5, 0); dial(t, 27, 4); const p = spire(t, 35, 17, SLATE, 1.4); rect(p[0] - .5, p[1] - 5, 1, 6, '#3a2418'); }
    /* 과녁 */
    for (const [x, y] of lvl > 1 ? [[10, 19]] : [[10, 18], [1, 22.4]]) { cast([seat(x, y, 3, 3)]); frame([[[[x - 2.6, y], [x, y - 8], [x + 2.6, y]], '#7a5434', 1.3]]); oval(x, y - 9, 4, 5, '#cdb87c'); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); oval(x, y - 9, 2.4, 3, '#efe6d0'); oval(x, y - 9, 1, 1.3, '#3a2a1c'); }
    /* 기관총을 걸쳐 놓는 담 */
    if (lvl > 1) { cast([strewn(-8, 20, 10, -1)]); sacks(-8, 20.8, 2, -1); }
  },
  gun(lvl) {
    const wall = MASON.gun, c = box(1, -8, 34, 20, 18, wall); arches(c, 1, 2, 5, 7, 4); gate(c, .3, .7, 13, '#4d4a41', 1); line([up(mix(c.L, c.B, .5), 0), up(mix(c.L, c.B, .5), 13)], '#2b2822', .8);
    for (const t of [.14, .86]) { const m = (d, o) => up(mix(c.L, c.B, t + d), o); poly([m(-.05, 6), m(.05, 6), m(.05, 12), m(0, 14), m(-.05, 12)], '#ecca78'); }
    roof(1, -8, 35, 21, 18, 9, SLATE, wall);
    /* 둥근 관측소. 먼 곳까지 재는 법을 여기서 배운다 */
    if (lvl > 1) { const x = 31, y = 4, r = 8.4, h = 30; fillIn([[x - r, y], [x - r, y - h], [x + r, y - h], [x + r, y]], shade(wall, .92)); fillIn([[x + 1, y + 3], [x + 1, y - h], [x + r, y - h], [x + r, y]], shade(wall, 1.1)); g.beginPath(); g.ellipse(x, y, r, r * .5, 0, 0, Math.PI); g.fillStyle = shade(wall, .96); g.fill(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); line([[x - r, y], [x - r, y - h]], INK, .8); line([[x + r, y], [x + r, y - h]], INK, .8); for (const k of [-4, 3.4]) poly([[x + k - 1.4, y - 12], [x + k + 1.4, y - 12], [x + k + 1.4, y - 18], [x + k, y - 20], [x + k - 1.4, y - 18]], k < 0 ? '#ecca78' : '#5d7683'); rect(x - r - 1, y - h - 1.6, r * 2 + 2, 3, '#d9cfb4'); g.beginPath(); g.arc(x, y - h - 1.4, r, Math.PI, 0); g.closePath(); g.fillStyle = '#5f8a78'; g.fill(); g.strokeStyle = INK; g.stroke(); poly([[x + 1.4, y - h - 9.6], [x + 5, y - h - 7.4], [x + 11.6, y - h - 13.4], [x + 9, y - h - 15.4]], '#b08a4a'); }
    /* 쌓아 둔 포탄. 대공포가 들어오면 그 자리를 내준다 */
    if (lvl < 2) for (const [x, y] of [[2, 17], [6.6, 19], [11.2, 17], [4.4, 14], [8.8, 14], [6.6, 11]]) { dot(x, y, 2.5, '#3b3a3d'); dot(x + .8, y - .9, .8, '#77757a'); }
  },
  horse(lvl) {
    const wall = MASON.horse, c = box(0, -9, 42, 15, 12, wall), at = (t, o) => up(mix(c.L, c.B, t), o);
    /* 위아래로 나뉜 마구간 문. 위쪽만 열어 두었다 */
    for (let i = 0; i < 4; i++) { const t = .07 + i * .235; poly([at(t, 0), at(t + .15, 0), at(t + .15, 10), at(t, 10)], '#2c1e15'); if (i % 2) { const [x, y] = at(t + .075, 3.6), col = COATS[i > 1 ? 2 : 0][0]; for (const d of [-1, 1]) fillIn([[x + d * .5, y - 7], [x + d * 1.9, y - 9], [x + d * 1.9, y - 6]], col); fillIn([[x - 1.9, y - 7.2], [x + 1.9, y - 7.2], [x + 1.4, y - 1], [x - 1.4, y - 1]], col); rect(x - .4, y - 6.6, .8, 4, '#e6dcc8'); for (const d of [-1, 1]) dot(x + d * 1.3, y - 5.4, .45, '#1d1712'); } poly([at(t, 0), at(t + .15, 0), at(t + .15, 5), at(t, 5)], '#7d5a3a'); line([at(t, .6), at(t + .15, 4.4)], '#5a3f28', .8); }
    roof(0, -9, 44, 17, 12, 10, SLATE, wall);
    if (lvl > 1) { const { at: q } = vault(28, 2, 17, 20, 15, '#9aa79a', '#a08a68'); poly([q(.14, 0), q(.86, 0), q(.86, 7), q(.68, 10.6), q(.32, 10.6), q(.14, 7)], '#2b231c'); }
    /* 건초 */
    cast([seat(-37, -8, 6), seat(-31.6, -5.2, 6)]); for (const [x, y] of [[-37, -8], [-31.6, -5.2]]) box(x, y, 7, 5, 4.4, '#cfb26a');
  }
};
/* 마구간 앞의 울타리. 말이 도는 자리를 둘러친다. near면 앞쪽만, 아니면 뒤쪽만 그린다 */
function paddock(ctx, x, y, rx, ry, near) { live(ctx, x, y, () => { const n = 9, p = Array.from({ length: n + 1 }, (_, i) => { const a = (near ? 0 : Math.PI) + i / n * Math.PI; return [Math.cos(a) * rx, Math.sin(a) * ry]; }); frame([2.6, 5.4].map(z => [p.map(v => up(v, z)), '#a07a4c', 1.2]).concat(p.map(v => post(v, 6.8, 1.4))), LIVE); }); }
/* 빈터의 팻말에 그린 것. 총, 바퀴 달린 대포, 말굽 */
const SIGN = {
  rifle() { g.rotate(-.42); line([[-1, 0], [9, 0]], '#33241a', 1.4); fillIn([[-9, -.4], [-8.4, 2.6], [-2, 1.2], [1.6, .9], [1.6, -.9], [-2, -.9]], '#33241a'); line([[-1.6, 1], [-.8, 2.4], [.6, 1.2]], '#33241a', .7); },
  gun() { g.strokeStyle = '#33241a'; g.lineWidth = 1.3; g.beginPath(); g.arc(-1.4, 1.2, 3.6, 0, TAU); g.stroke(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; line([[-1.4 - Math.cos(a) * 3.4, 1.2 - Math.sin(a) * 3.4], [-1.4 + Math.cos(a) * 3.4, 1.2 + Math.sin(a) * 3.4]], '#33241a', .7); } line([[-4.6, 0], [8, -3.6]], '#33241a', 2.7); line([[-2, 2.4], [-8.4, 4.6]], '#33241a', 1.2); },
  horse() { g.strokeStyle = '#33241a'; g.lineWidth = 2.1; g.lineCap = 'butt'; g.beginPath(); g.arc(0, -.4, 4, Math.PI * .8, Math.PI * 2.2); g.stroke(); for (const d of [-1, 1]) line([[d * 3.2, 1.8], [d * 2.2, 4.4]], '#33241a', 2.1); }
};
/* 학교가 설 빈터. 말뚝을 치고, 무엇이 설 자리인지 팻말을 세워 둔다 */
function vacant(kind) {
  const C = [[-47, 0], [0, -23.5], [47, 0], [0, 23.5]], ring = C.flatMap((p, i) => [p, mix(p, C[(i + 1) % 4], .5)]);
  const side = n => frame([0, 1, 2, 3].map(i => rope(ring[(n + i) % 8], ring[(n + i + 1) % 8], 6.4)).concat([0, 1, 2, 3, 4].map(i => post(ring[(n + i) % 8], 8.4, 2.4))));
  side(0);
  fillIn([[-11, -4], [4, 3.6], [-6, 3.6], [-21, -4]], SHADE);
  g.save(); g.transform(1, .5, 0, 1, 0, 0); frame([-6.7, 6.9].map(x => post([x, 0], 10, 1.8))); poly([[-12, -24], [12, -24], [12, -8.6], [-12, -8.6]], '#cdb588'); g.translate(0, -16.3); SIGN[kind](); g.restore();
  side(4);
}
/* lvl이 0이면 아직 빈터다 */
function school(ctx, x, y, kind, lvl) {
  if (!lvl) return put(ctx, x, y, 'vacant' + kind, [-52, -36, 104, 64], () => vacant(kind));
  put(ctx, x, y, ['school', kind, lvl].join(), [-52, -66, 104, 96], () => { shadow(PLAN[kind].slice(0, lvl)); SCHOOL[kind](lvl); });
}
/* 도시의 다른 건물. 교회와 시계탑은 원본에서 가져왔다 */
const SIGHTS = {
  church() {
    const wall = '#b8ac95'; shadow([[-7, -4, 32, 17, 16], [15.5, 3.75, 12, 12, 26]]); const c = box(-7, -4, 32, 17, 16, wall); arches(c, 0, 4, 4, 6, 1); roof(-7, -4, 33, 18, 16, 13, '#4f5560', wall);
    const k = box((c.B[0] + c.R[0]) / 2 + 4, (c.B[1] + c.R[1]) / 2 + 2, 12, 12, 38, '#c4b89f'), m = mix(k.L, k.B, .5); poly([[m[0] - 2.6, m[1] - 1.3], [m[0] + 2.6, m[1] + 1.3], [m[0] + 2.6, m[1] - 6.6], [m[0], m[1] - 10.4], [m[0] - 2.6, m[1] - 9.2]], '#4a3320');
    for (const [p, q] of [[k.L, k.B], [k.B, k.R]]) { const v = up(mix(p, q, .5), 28); poly([[v[0] - 2, v[1] + 4], [v[0] + 2, v[1] + 4], [v[0] + 2, v[1] - 2.4], [v[0], v[1] - 5], [v[0] - 2, v[1] - 2.4]], '#2a2420'); dot(v[0], v[1] + 1, 1.4, '#c9a24a'); }
    const T = spire(k, 38, 32, '#5f6670', 1); rect(T[0] - .5, T[1] - 6, 1, 6.4, '#3a2418'); rect(T[0] - 2.2, T[1] - 4.6, 4.4, 1, '#3a2418');
  },
  clock() {
    const wall = '#d6bb86'; shadow([[0, 0, 44, 18, 20]]);
    const t = box(6, -12, 14, 14, 62, wall); dial(t, 53, 5); box(6, -74, 17, 17, 3, '#b69b66'); const T = spire(corners(6, -74, 14, 14), 3, 24, '#58636a'); dot(T[0], T[1] - 1, 1.6, '#bda05c');
    const c = box(0, 0, 44, 18, 20, wall); wins(c, 20, [8, 3], 2, 3, [], .5); roof(0, 0, 45, 19, 20, 7, '#58626e', wall);
  }
};
function sight(ctx, x, y, kind) { put(ctx, x, y, 'sight' + kind, [-54, -112, 108, 142], SIGHTS[kind]); }
/* 어두운 곳을 지켜보는 등. 가스등, 탐조등, 레이더, 감시 카메라로 시대마다 바뀐다. 누구의 것인지는 통과 상자의 빛깔로 안다.
   disc는 세워 둔 둥근 판이고 a는 그 판이 바라보는 쪽이다 */
const disc = (x, y, r, a) => Array.from({ length: 20 }, (_, i) => { const t = i / 20 * TAU, u = Math.cos(t) * r; return [x - Math.sin(a) * u, y + Math.cos(a) * u * .5 - Math.sin(t) * r]; });
const camera = (x, y, d) => { g.save(); g.translate(x, y); g.scale(d, 1); g.rotate(.36); poly([[-3.6, -1.8], [4, -1.8], [4, 1.9], [-3.6, 1.9]], '#e6e8e3'); rect(-3.6, .5, 7.6, 1.2, '#b7bebd'); poly([[-4.2, -2.9], [5.4, -2.9], [5.4, -1.7], [-4.2, -1.7]], '#cdd3d1'); rect(3.7, -1.2, 1.7, 2.5, '#171c20'); g.restore(); };
const LAMPS = [
  { box: [-25, -38, 33, 42], turns: 1, draw(on, a, c) { pole(0, .4, 30, 1.7, 3); gaslight(0, 0, 29, on ? '#fff2b8' : '#5f6a6c'); rect(-1.3, -14, 2.6, 2.6, c.flag); } },
  /* 바퀴 달린 받침에 올린 탐조등 */
  { box: [-17, -27, 32, 37], turns: 24, draw(on, a, c) {
    const f = [Math.cos(a), Math.sin(a) * .5], y = -14.6, r = 6.6, face = disc(f[0] * 4.4, y + f[1] * 4.4, r, a), back = disc(-f[0] * 4.4, y - f[1] * 4.4, r * .8, a), s = [-Math.sin(a) * (r + 1), Math.cos(a) * .5 * (r + 1)];
    const arm = k => frame([[[[0, -3], [s[0] * k, s[1] * k - 6.4], [s[0] * k, y + s[1] * k]], '#4a4f48', 1.9]]);
    cast([[Object.values(corners(0, 1.6, 12, 12)), 5], seat(-3, 1, 5.4, 7)]); box(0, 1.6, 12, 12, 2.6, '#6d5c42'); for (const [u, v] of [[-6, 2.2], [6, 2.2], [0, 5.2]]) { oval(u, v, 1.9, 2.3, '#2c2621'); oval(u, v, .8, 1, '#8a7a5c'); }
    const far = s[1] < 0 ? 1 : -1; arm(far); poly(hull(face.concat(back)), c.steel);
    if (f[1] >= 0) { poly(face, on ? '#fff2b8' : '#7e8987'); for (const k of [-.5, 0, .5]) { const [u, v] = [f[0] * 4.4 - Math.sin(a) * r * k, y + f[1] * 4.4 + Math.cos(a) * r * k * .5], h = r * Math.sqrt(1 - k * k) * .96; line([[u, v - h], [u, v + h]], 'rgba(40,27,18,.5)', .6); } } else poly(back, shade(c.steel, .8));
    arm(-far);
  } },
  /* 이동식 운용실 위에서 도는 접시 */
  { box: [-23, -37, 39, 48], turns: 24, draw(on, a, c) {
    const f = [Math.cos(a), Math.sin(a) * .5], y = -24, r = 9.4, face = disc(f[0] * 2, y + f[1] * 2, r, a), back = disc(-f[0] * 1.8, y - f[1] * 1.8, r * .42, a);
    shadow([[0, 2, 15, 13, 9]]); const k = box(0, 2, 15, 13, 9, c.steel); wins(k, 9, [0, 2], 1, 3, [], 1); frame([[[[0, -7], [0, y + 3]], '#3f443d', 2.4]]);
    const horn = () => { const p = [f[0] * 9, y + f[1] * 9]; frame([[[[0, y], p], '#3f443d', 1]]); dot(p[0], p[1], 1.5, LINE); };
    if (f[1] < 0) horn();
    poly(hull(face.concat(back)), '#78816e');
    if (f[1] >= 0) { poly(face, '#9da893'); for (const q of [.36, .7]) { trace(disc(f[0] * 1.4, y + f[1] * 1.4, r * q, a)); g.closePath(); g.strokeStyle = 'rgba(40,27,18,.45)'; g.lineWidth = .6; g.stroke(); } for (const q of [0, 5]) line([face[q], face[q + 10]], 'rgba(40,27,18,.45)', .6); horn(); }
    else for (const q of [0, 4, 8, 12, 16]) line([back[q], face[q]], 'rgba(40,27,18,.5)', .7);
  } },
  { box: [-16, -36, 32, 42], turns: 1, draw(on, a, c) {
    cast([seat(0, .6, 3.4, 9)]); box(0, .8, 6, 6, 1.6, '#a59f90'); frame([[[[0, -1.4], [0, -30]], '#8b969b', 1.9], [[[-5, -29.4], [5, -29.4]], '#8b969b', 1.4]]);
    poly([[-2.7, -15.6], [2.7, -15.6], [2.7, -8.8], [-2.7, -8.8]], c.steel); rect(.5, -14.6, 1.4, 4.6, 'rgba(255,255,255,.25)'); camera(7.6, -27.6, 1); camera(-7.6, -27.6, -1);
  } }
];
/* 탐조등은 천천히 둘러보고, 접시는 그보다 빨리 돈다 */
const facing = (era, t) => { const n = LAMPS[era].turns; return n > 1 ? Math.floor(((t * [0, .5, 1.1][era] + .7) / TAU % 1 + 1) % 1 * n) / n * TAU : 0; };
/* o: on 켜졌는가, era, team, time */
function lamp(ctx, x, y, o) { const { era = 0, team = 0, on = 1, time = 0 } = o || {}, a = facing(era, on ? time : 0), L = LAMPS[era]; put(ctx, x, y, ['lamp', era, team, !!on, a.toFixed(2)].join(), L.box, () => L.draw(on, a, TEAM[team])); }
/* 어둠을 덮은 뒤에 켜진 것만 한 번 더 그려야 환하다. k는 켜지는 정도. 레이더는 빛나지 않는다 */
function shine(ctx, x, y, k, o) {
  const { era = 0, time = 0 } = o || {};
  if (era === 2) return;
  live(ctx, x, y, () => {
    if (era === 3) { if (time % 1.6 < .8) for (const d of [-1, 1]) { dot(d * 10.4, -27.9, 1.5, LINE); dot(d * 10.4, -27.9, 1, '#f0523c'); } return; }
    if (era === 1) {
      /* 땅을 훑는 빛줄기. 비추는 데가 동그랗게 밝다 */
      const a = facing(1, time), f = [Math.cos(a), Math.sin(a) * .5], c = [f[0] * 5, -14.6 + f[1] * 5], D = 62, e = [f[0] * D, f[1] * D], w = [-Math.sin(a) * 12, Math.cos(a) * 6];
      fillIn(hull(disc(c[0], c[1], 5.6, a).concat(Array.from({ length: 16 }, (_, i) => [e[0] + Math.cos(i / 16 * TAU) * 13, e[1] + Math.sin(i / 16 * TAU) * 6.5]))), `rgba(255,236,176,${.13 * k})`); oval(e[0], e[1], 13, 6.5, `rgba(255,240,190,${.2 * k})`);
      if (f[1] >= 0) fillIn(disc(c[0], c[1], 5.4, a), `rgba(255,244,200,${.9 * k})`); return;
    }
    const f = g.createRadialGradient(0, -29.4, 1, 0, -29.4, 11); f.addColorStop(0, `rgba(255,223,148,${.6 * k})`); f.addColorStop(1, 'rgba(255,223,148,0)'); dot(0, -29.4, 11, f); g.globalAlpha = k; fillIn([[-2, -26.4], [2, -26.4], [3, -32], [-3, -32]], '#fff2b8'); rect(-.3, -32, .6, 5.6, '#242a30'); g.globalAlpha = 1;
  });
}
/* 총에 맞아 부서진 등. 밑동만 서 있고 윗동이 옆에 넘어져 있다. q는 사라져 가는 정도 */
const shards = (x, y, col) => { for (let i = 0; i < 6; i++) { const a = rnd(i * 3.1) * TAU, d = 2 + rnd(i * 5.7) * 5, u = x + Math.cos(a) * d * 1.3, v = y + Math.sin(a) * d * .5, r = .8 + rnd(i) * .7; fillIn([0, 1, 2].map(k => [u + Math.cos(a * 3 + k * 2.1) * r * 1.5, v + Math.sin(a * 3 + k * 2.1) * r]), col); } };
const FELLED = [
  c => { frame([[[[0, 0], [.6, -9]], '#242a30', 1.7], [[[3, .6], [20, 4.6]], '#242a30', 1.7]]); rect(-2.2, -2.4, 4.4, 2.6, '#242a30'); poly([[19, 2], [24.6, 2.6], [24, 7.6], [18.4, 7]], '#6d7876'); shards(24, 8, '#dfe6da'); },
  c => { box(0, 1.6, 12, 12, 2.6, '#6d5c42'); poly(hull(disc(9, 4, 6.4, 1.2).concat(disc(3, 1.2, 5.2, 1.2))), shade(c.steel, .8)); poly(disc(9, 4, 6.4, 1.2), '#4c5350'); shards(11, 9, '#dfe6da'); },
  c => { const k = box(0, 2, 15, 13, 6, shade(c.steel, .75)); poly([up(k.L, 6), up(k.B, 6), [k.B[0] - 2, k.B[1] - 10], [k.L[0] + 3, k.L[1] - 9]], shade(c.steel, .5)); poly(disc(12, -1, 9, .9), '#78816e'); for (const q of [0, 5]) { const d = disc(12, -1, 9, .9); line([d[q], d[q + 10]], 'rgba(40,27,18,.5)', .7); } shards(8, 9, '#8d9684'); },
  c => { box(0, .8, 6, 6, 1.6, '#a59f90'); frame([[[[0, -1.4], [-.8, -12]], '#8b969b', 1.9], [[[2, 1.4], [21, 6]], '#8b969b', 1.9]]); g.save(); g.translate(22, 7); g.rotate(.8); camera(0, 0, 1); g.restore(); shards(17, 10, '#2c3338'); }
];
function felled(ctx, x, y, era, team, q) { ctx.save(); ctx.globalAlpha *= 1 - Math.max(0, q - .6) / .4; put(ctx, x, y, ['felled', era, team].join(), [-16, -20, 54, 38], () => FELLED[era](TEAM[team])); ctx.restore(); }
const lampman = k => { g.scale(.64, .64); body('#3a3f4a', '#4d4438', k < 0 ? 0 : Math.sin(k / 8 * TAU)); rect(-4.3, -9.4, 8.6, 1.4, '#6b4a2a'); g.fillStyle = '#4a4036'; g.beginPath(); g.moveTo(-4.8, -19); g.quadraticCurveTo(-4.8, -24.4, .6, -24); g.quadraticCurveTo(5.4, -23.4, 4.8, -19); g.closePath(); g.fill(); g.lineCap = 'round'; line([[1, -18.9], [6.4, -18.6]], '#2f2821', 1.5); };
/* 가스등이 없어진 뒤에는 공구함을 든 기사가 세우러 간다. 현대에는 안전모에 형광 조끼를 입는다 */
const fitter = (era, k) => {
  g.scale(.64, .64); body(['', '#6d6249', '#5e6a55', '#3d4a58'][era], '#3b3831', k < 0 ? 0 : Math.sin(k / 8 * TAU));
  if (era > 2) { rect(-4.3, -14, 8.6, 6.6, '#e5872c'); rect(-4.3, -11.2, 8.6, 1.3, '#f2ecc8'); g.beginPath(); g.ellipse(0, -19.4, 4.9, 4.9, 0, Math.PI, 0); g.fillStyle = '#efe9d6'; g.fill(); rect(-5.4, -20, 12, 1.4, '#d8d0b8'); }
  else { rect(-3.2, -14, 1.4, 8, '#3b3831'); rect(1.6, -14, 1.4, 8, '#3b3831'); g.fillStyle = '#4a4036'; g.beginPath(); g.moveTo(-4.8, -19); g.quadraticCurveTo(-4.8, -24, .6, -23.6); g.quadraticCurveTo(5.2, -23, 4.8, -19); g.closePath(); g.fill(); g.lineCap = 'round'; line([[1, -18.9], [6.4, -18.6]], '#2f2821', 1.5); }
  frame([[[[6.4, -8.6], [6.4, -10.4], [11.4, -10.4], [11.4, -8.6]], '#8d7a55', 1]]); poly([[4, -8.8], [13.8, -8.8], [13.8, -3], [4, -3]], era > 2 ? '#c23f2c' : '#7b5432'); rect(4, -6.4, 9.8, 1, 'rgba(40,27,18,.5)');
};
/* 점등원. 원본에서 해가 지면 등을 켜고 다니던 사람이다. o: k 걸음, face, up 장대를 든 정도 0~1, era */
function lighter(ctx, x, y, o) {
  if (o.era) { ctx.save(); ctx.translate(x, y); if (o.face < 0) ctx.scale(-1, 1); put(ctx, 0, 0, ['fitter', o.era, Math.floor(o.k)].join(), [-10, -23, 25, 26], () => fitter(o.era, o.k), .5); ctx.restore(); return; }
  live(ctx, x, y, () => {
    if (o.face < 0) g.scale(-1, 1);
    const a = -.62 - o.up * .84, r = [3.4 + o.up * 1.4, -8.6]; frame([[[[r[0] - Math.cos(a) * 8 * (1 - o.up), r[1] - Math.sin(a) * 8 * (1 - o.up)], [r[0] + Math.cos(a) * 21, r[1] + Math.sin(a) * 21]], '#8b6640', 1.2]], LIVE);
    if (o.up > .5) { dot(r[0] + Math.cos(a) * 21.8, r[1] + Math.sin(a) * 21.8, 2, LINE); dot(r[0] + Math.cos(a) * 21.8, r[1] + Math.sin(a) * 21.8, 1.2, '#ffd36b'); }
  });
  ctx.save(); ctx.translate(x, y); if (o.face < 0) ctx.scale(-1, 1);
  put(ctx, 0, 0, 'lighter' + Math.floor(o.k), [-10, -23, 25, 26], () => lampman(o.k), .5);
  ctx.restore();
}
/* 땅에 내려앉은 복엽기 */
function parked(ctx, x, y, a) { live(ctx, x, y, () => under(RIGS.horse[2][1], a, { burnt: 1 })); put(ctx, x, y, 'parked' + a, [-32, -34, 64, 54], () => { g.translate(0, -4.4); prop(a, 11, .8, 5.4); biplane(0, a); }, .4); }
/* 로비의 땅. streets는 [[x, y], [x, y]] 길, lots는 [x, y, 반폭, 빛깔, 돌을 깔았는가] 터 */
function town(ctx, x0, y0, w, h, streets, lots, trees) {
  live(ctx, 0, 0, () => {
    const X = x0 * U, Y = y0 * U, W = w * U, H = h * U, tw = 36, th = 18; rect(X, Y, W, H, '#b9c092');
    for (let r = Math.floor(Y / th) * 2 - 1; r * th / 2 < Y + H + th; r++) for (let q = Math.floor(X / tw) - 1; q * tw < X + W + tw; q++) { const cx = q * tw + (r & 1 ? tw / 2 : 0), cy = r * th / 2, n = hash(q, r, 31); fillIn([[cx, cy - th / 2], [cx + tw / 2, cy], [cx, cy + th / 2], [cx - tw / 2, cy]], n < .5 ? `rgba(40,35,10,${(.1 * (.5 - n)).toFixed(3)})` : `rgba(255,250,230,${(.26 * (n - .5)).toFixed(3)})`); }
    const list = streets.map(s => s.map(([x, y]) => [x * U, y * U * 2]));
    strip(list, [['#8f8468', 35], ['#cfc4a4', 33]]); strip(list, [['#7f7560', 23.6], ['#a79c84', 22]]);
    /* 길에 깐 돌. 길을 따라 한 줄씩 어긋나게 놓는다 */
    g.save(); g.scale(1, .5); g.lineCap = 'butt'; for (const [p, q] of list) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; for (let i = -3; i < 4; i++) { const o = [-u[1] * i * 3, u[0] * i * 3]; g.setLineDash([4.6, 1.2]); g.lineDashOffset = i % 2 * 2.9; line([[p[0] + o[0], p[1] + o[1]], [q[0] + o[0], q[1] + o[1]]], i % 2 ? 'rgba(92,82,64,.3)' : 'rgba(228,216,186,.26)', 2.2); } } g.setLineDash([]); g.restore();
    for (const [x, y, a, col, tiled] of lots) lot(x * U, y * U, a * U, col, tiled);
    woods(trees);
  });
}
/* ---------- 버튼과 표시에 쓰는 그림 ---------- */
const ingot = (x, y) => box(x, y, 4.6, 12, 3.6, '#93a3aa');
const coins = (x, y, n) => { for (let i = 0; i < n; i++) for (const [o, c] of [[0, '#9c7226'], [1.5, '#d6a63f']]) { oval(x, y - i * 2.3 - o, 6, 3, c); if (o) { g.strokeStyle = INK; g.lineWidth = .7; g.stroke(); } } };
/* [그리는 법, 크기, 가로 자리, 세로 자리] */
const ICONS = {
  iron: [() => { ingot(-4, 0); ingot(4, 4); ingot(0, -2.4); }, .52, .47, .73],
  coal: [() => [[-6, 1, 4.4], [6, 1, 4.2], [0, -5, 4.6], [-2.6, 4.6, 4.2], [4, 5.6, 3.8]].forEach(([a, b, r], i) => lump(a, b, r, i * 4 + 1)), .52, .47, .73],
  gold: [() => { coins(-4, 0, 4); coins(4.6, 4.4, 2); }, .52, .47, .73],
  /* 탄약 상자. 장갑열차를 부순 쪽이 얻는다 */
  ammo: [() => { box(0, 0, 13, 9, 7, '#8a7a4c'); for (let i = 0; i < 3; i++) { const x = -3.6 + i * 3.4, y = -8.6 + i * 1.7; rect(x - 1.1, y - 4, 2.2, 5, '#c0923f'); fillIn([[x - 1.1, y - 4], [x, y - 7.4], [x + 1.1, y - 4]], '#8b5a3c'); } }, .56, .48, .74],
  pick: [() => pick(0, 0, -.82, 15.5, 1), .78, .26, .84],
  /* 로비 아래쪽 단추. 거리의 가스등과 출정 깃발 */
  town: [() => { box(6, 1, 15, 12, 13, '#a9533d'); roof(6, 1, 16, 13, 13, 8, SLATE, '#a9533d'); gaslight(-8, 5, 25); }, .39, .39, .76],
  flag: [() => { rect(-.9, -26, 1.8, 28, '#6b4a2e'); dot(0, -26, 1.6, '#c9a24a'); poly([[.9, -25], [8, -23.4], [16, -25.4], [16, -13.6], [8, -11.6], [.9, -13]], TEAM[0].flag); poly([[5, -18.6], [8.6, -21.8], [12.2, -18.8], [8.6, -15.4]], '#efe6d0'); }, .54, .3, .92],
  miner: [() => miner(0, 'walk', 0), .84, .4, .95],
  loco: [() => wagon(.42, 0, 0, 0), .5, .5, .72],
  lamp0: [() => gaslight(0, 0, 29, '#fff2b8'), .5, .5, .93],
  lamp1: [() => LAMPS[1].draw(1, 1.1, TEAM[0]), .6, .5, .74],
  lamp2: [() => LAMPS[2].draw(1, 1.1, TEAM[0]), .44, .5, .78],
  lamp3: [() => LAMPS[3].draw(1, 0, TEAM[0]), .5, .5, .92],
  hammer: [() => { g.rotate(-.72); g.lineCap = 'round'; line([[0, 0], [15, 0]], '#7a5434', 2.6); poly([[13, -5.2], [18, -5.2], [18, 5.2], [13, 5.2]], '#8f999e'); }, .68, .24, .84],
};
/* 건물 그림의 이름은 건물과 시대를 이은 것이다 */
for (const era of [0, 1, 2, 3]) for (const [kind, z, x, y] of [['home', .27, .47, .66], ['hall', .28, .47, .7], ['mill', .25, .47, .78], ['shop', .25, .47, .78]]) ICONS[kind + era] = [() => DONE[kind](TEAM[0], kind === 'mill' ? 1 : 0, era, 3), z, x, y];
/* 병과 그림의 이름은 병과, 갈래, 시대를 이은 것이다 */
for (const line of [0, 1, 2, 3]) for (const era of [0, 1, 2, 3]) {
  if (era >= [0, 0, 1, 2][line]) ICONS['rifle' + line + era] = [() => trooper(0, 'walk', 0, era, line), .74, line === 2 ? .47 : .42, .98];
  for (const kind of ['gun', 'horse']) { const q = RIGS[kind][line][era]; if (q) ICONS[kind + line + era] = [() => { q.f({ team: 0, kick: 0 }, .42, .42, 0); if (q.spin) q.spin(.42, .35); }, q.fly ? .46 : kind === 'horse' ? .5 : q.crew ? .54 : .41, line === 1 && era === 1 && kind === 'gun' ? .5 : .46, q.fly ? era > 2 ? .6 : .54 : line === 2 ? .74 : .68]; }
  if (!era && line < 2) ICONS['horse' + line + era] = [() => cavalier(0, !line, null, 0), .49, .44, .93];
}
/* 그림이 칸 밖으로 잘리면 테두리가 끊긴 것처럼 보인다. 반만 한 크기로 먼저 그려 보고, 넘치면 줄이거나 옮긴다 */
let FIT = {}; const EDGE = .05;
/* 두 편의 나라를 정한다. 그림마다 모자가 달라 크기도 다시 잰다. 버튼에 넣은 그림은 부른 쪽에서 다시 그린다 */
function dress(list) { lands = list.slice(); FIT = {}; }
function fit(name) {
  if (FIT[name]) return FIT[name];
  const [f, z, x, y] = ICONS[name], n = 128, half = n / 2, c = canvas(n, n), k = c.getContext('2d', { willReadFrequently: true });
  k.translate(half, half); k.scale(half * z, half * z); live(k, 0, 0, f);
  const d = k.getImageData(0, 0, n, n).data; let l = n, t = n, r = 0, b = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 60) { const u = (i >> 2) % n, v = (i >> 2) / n | 0; if (u < l) l = u; if (u > r) r = u; if (v < t) t = v; if (v > b) b = v; }
  const q = Math.min(1, (1 - EDGE * 2) * half / (r + 1 - l), (1 - EDGE * 2) * half / (b + 1 - t)), put = (at, lo, hi) => Math.max(EDGE - (lo - half) / half * q, Math.min(1 - EDGE - (hi + 1 - half) / half * q, at));
  return FIT[name] = [z * q, put(x, l, r), put(y, t, b)];
}
/* 검은 석탄만 어두운 바닥에서 보이게 밝은 테를 두른다 */
function icon(ctx, name, px) {
  const old = sharp, c = canvas(px, px), k = c.getContext('2d'), f = ICONS[name][0];
  inking = true; const [z, x, y] = fit(name); inking = false;
  sharp = px * .7;
  k.translate(px * x, px * y); k.scale(px * z, px * z); inking = true; live(k, 0, 0, f); inking = false;
  const edge = canvas(px, px), e = edge.getContext('2d'); e.drawImage(c, 0, 0); e.globalCompositeOperation = 'source-in'; e.fillStyle = name === 'coal' ? '#c3c8cc' : LINE; e.fillRect(0, 0, px, px);
  for (let a = 0; a < 48; a++) ctx.drawImage(edge, Math.cos(a / 48 * TAU) * px * .024, Math.sin(a / 48 * TAU) * px * .024);
  ctx.drawImage(c, 0, 0); sharp = old;
}

root.Art = { STUFF, dress, shades, BARE, setScale, tick, unit, soldier, trench, parapet, rider, rig, fallen, wreck, muzzle, traits, height, bearing, tent, campfire, smoke, flash, burst, flag, base, yard, rubble, mine, hill, ore, house, school, paddock, sight, lamp, shine, felled, lighter, parked, town, mark, tree, rock, rail, railY, ground, icon };
})(typeof self !== 'undefined' ? self : this);
