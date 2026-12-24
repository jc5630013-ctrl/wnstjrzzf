/* 그림. 이미지 파일 없이 전부 코드로 그린다.
   사람, 건물, 나무, 바위는 '가스등의 제국'에서 그림 코드를 가져왔다. 거기서 쓰던 자(16 = 1칸)로 그리고, 밖에서는 칸 단위로 부른다. */
(function (root) {
'use strict';
const { N, E, SEC, T, TREE, HOUSE, WATER, hash, noise } = World;

const U = 16, TAU = Math.PI * 2, INK = 'rgba(40,27,18,.8)', LINE = '#241a12';
const TEAM = [
  { coat: '#35558c', roof: '#46618a', wall: '#b98a5c', flag: '#35558c' },
  { coat: '#a83a2a', roof: '#7c4034', wall: '#83766c', flag: '#a83a2a' }
];
/* 캐낸 덩이의 색. 철광석은 녹슨 붉은색이고 석탄은 검고 금은 노랗다 */
const STUFF = { iron: { a: '#8a5f4d', b: '#744d40' }, coal: { a: '#5d6068', b: '#45474e' }, gold: { a: '#c9a55a', b: '#a98440' } };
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
function wins(c, h, cols, rows, seed, doors, glow = .3) {
  [[c.L, c.B], [c.B, c.R]].forEach(([p, q], f) => {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = (i + .28) / cols, v = u + .42 / cols, y = 5 + j * (h - 6) / rows, hh = Math.min(7, (h - 6) / rows - 3), at = (t, o) => up(mix(p, q, t), o);
      if (hh <= 1 || y + hh > h - 1 || (!f && doors.some(t => y < 13 && v + .025 > t && u - .025 < t + .17))) continue;
      const lit = rnd(seed + f * 9 + i * 3 + j * 7) < glow;
      poly([at(u, y), at(v, y), at(v, y + hh), at(u, y + hh)], lit ? '#ecca78' : '#6a8593');
      if (!lit) poly([at(u, y + hh * .15), at(u + (v - u) * .45, y + hh * .15), at(u + (v - u) * .2, y + hh * .85), at(u, y + hh * .85)], 'rgba(225,238,240,.35)');
      poly([at(u - .015, y - 1.8), at(v + .015, y - 1.8), at(v + .015, y), at(u - .015, y)], '#d9c9a6');
    }
  });
}
function door(c, t, col) { const at = (u, o) => up(mix(c.L, c.B, u), o); poly([at(t, 0), at(t + .17, 0), at(t + .17, 8), at(t + .085, 11), at(t, 8)], col || '#3a2519'); }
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
/* 다리, 몸통, 얼굴. s는 걸음의 흔들림(-1 ~ 1) */
function body(coat, legs, s) {
  for (const d of [1, -1]) {
    const x = (d > 0 ? .4 : -3.6) + s * d * 1.6, lift = Math.max(0, s * d) * 1.6;
    rect(x, -5.4, 3.2, 5.4 - lift, legs); rect(x - .3, -1.7 - lift, 3.8, 2, '#1d1712');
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
  live(ctx, x, y, () => oval(.6, .3, 5.2, 2.1, 'rgba(50,40,20,.26)'));
  ctx.save(); ctx.translate(x, y); if (o.face < 0) ctx.scale(-1, 1);
  put(ctx, 0, 0, 'm' + o.team + o.pose + k + (o.lvl || 0), b, () => miner(o.team, o.pose, k, o.lvl), .5);
  ctx.restore();
}

/* ---------- 병사. 광부와 같은 몸에 군복과 모자, 총만 다르다 ---------- */
/* 편마다 한 벌씩. 0 우리 소총병, 1 적 소총병, 2 도적 */
const KIT = [
  { coat: '#35558c', pants: '#2b2f3a', hat: ['#2a3b57', '#a5432f'], strap: '#e9e1cb' },
  { coat: '#a83a2a', pants: '#2b2f3a', hat: ['#52231c', '#d9c9a6'], strap: '#e9e1cb' },
  { coat: '#7a6748', pants: '#564c3a', scarf: '#8f6a3a' }
];
/* 총 자리. [개머리판 x, y, 총구 방향] */
const HOLD = { rest: [7, -1.4, -1.5], aim: [.6, -10.4, -.03], load: [3.4, -5.4, -.95] };
function musket(x, y, turn) {
  g.save(); g.translate(x, y); g.rotate(turn); g.lineCap = 'butt';
  line([[5, 0], [17, 0]], '#4a4f57', 1.6); line([[0, .5], [11, .2]], '#6b4527', 2.4); line([[0, 1], [4.4, .6]], '#6b4527', 3.6);
  g.restore();
}
/* pose: walk, raise(든 총을 겨눈다), ram(재다가 겨눈다), fall */
function trooper(kit, pose, k) {
  const c = KIT[kit];
  g.save(); g.scale(.64, .64);
  body(c.coat, c.pants, pose === 'walk' ? Math.sin(k / 8 * TAU) : 0);
  if (c.scarf) {
    rect(-4.3, -6.5, 8.6, 1.7, '#33271b'); poly([[-3.8, -14.4], [4, -14.4], [.6, -10]], c.scarf);
    oval(.3, -19.8, 7.6, 2.2, '#4a3a26'); rect(-3.6, -24.4, 7.6, 4.8, '#5a4830'); rect(-3.6, -21.4, 7.6, 1.3, '#2f2418');
  } else {
    g.lineCap = 'butt'; line([[-4, -13.4], [3.5, -5.5]], c.strap, 1.6); rect(-4.3, -6.3, 8.6, 1.5, '#2a211a');
    /* 군모. 챙은 이마에 붙여 앞으로만 얇게 휘어 낸다. 굵은 막대로 그리면 눈을 가린 것처럼 보인다 */
    trace([[-4.3, -19.2], [-3.6, -23.6], [3.3, -23.6], [4.3, -19.2]]); g.closePath(); g.fillStyle = c.hat[0]; g.fill(); rect(-4.3, -20.7, 8.6, 1.6, c.hat[1]);
    g.beginPath(); g.moveTo(2.2, -19.3); g.lineTo(4.3, -19.4); g.quadraticCurveTo(5.9, -19, 6.2, -17.9); g.quadraticCurveTo(4.6, -18.7, 2.2, -18.75); g.closePath(); g.fillStyle = '#2f241b'; g.fill();
  }
  if (pose !== 'fall') { const from = pose === 'ram' ? HOLD.load : HOLD.rest, q = pose === 'walk' ? 0 : k / 4; musket(...from.map((v, i) => v + (HOLD.aim[i] - v) * q)); }
  g.restore();
}
/* o: team, pose, k, face */
function soldier(ctx, x, y, o) {
  live(ctx, x, y, () => oval(.6, .3, 5.2, 2.1, 'rgba(50,40,20,.26)'));
  ctx.save(); ctx.translate(x, y); if (o.face < 0) ctx.scale(-1, 1);
  put(ctx, 0, 0, 's' + o.team + o.pose + o.k, [-10, -24, 30, 27], () => trooper(o.team, o.pose, o.k), .5);
  ctx.restore();
}
/* 쓰러진 사람. q는 넘어진 정도 0~1 */
function fallen(ctx, x, y, o, q) {
  live(ctx, x, y, () => oval(0, .2, 5.2 + q * 3, 2.1, 'rgba(50,40,20,.2)'));
  ctx.save(); ctx.translate(x, y - .08 * q); if (o.face < 0) ctx.scale(-1, 1); ctx.rotate(-1.5 * q);
  if (o.man) put(ctx, 0, 0, 's' + o.team + 'fall', [-10, -24, 30, 27], () => trooper(o.team, 'fall', 0), .5);
  else put(ctx, 0, 0, 'm' + o.team + 'fall', [-10, -23, 25, 26], () => miner(o.team, 'fall', 0), .5);
  ctx.restore();
}
/* 도적의 천막과 모닥불 */
function tent(ctx, x, y) {
  live(ctx, x, y, () => {
    poly([[-14, 3], [2, 9], [30, -1], [14, -6]], 'rgba(40,34,20,.2)');
    poly([[-3, -17], [12, -23], [21, -3], [3, 5]], '#c6b287'); poly([[-14, 1], [-3, -17], [3, 5]], '#a08e67'); hatch([[-14, 1], [-3, -17], [3, 5]]);
    poly([[-7.6, 2.4], [-3.2, -10], [-1.4, 4]], '#33271c'); line([[-3, -17], [-3.6, -20.4]], '#5a3f28', 1.6); line([[12, -23], [12, -26]], '#5a3f28', 1.6);
    line([[4.6, -14], [15, -18]], 'rgba(70,55,30,.4)', .8); line([[8, -6], [18.6, -10]], 'rgba(70,55,30,.4)', .8);
  });
}
function campfire(ctx, x, y, t, on) {
  live(ctx, x, y, () => { oval(0, 0, 7, 3, 'rgba(40,30,18,.35)'); line([[-5, .6], [5, -1.4]], '#5a3f28', 2.2); line([[-5, -1.4], [5, .8]], '#6b4a2e', 2.2); if (on) flame(0, -1, 1, t); });
}
/* 총구에서 나는 흰 연기와 불꽃. q는 지난 정도 0~1 */
function smoke(ctx, x, y, seed, face, q) {
  live(ctx, x, y, () => {
    const size = 4 + q * 5;
    for (let i = 0; i < 7; i++) {
      const p = i / 6, r = size * (.42 + p * .5);
      oval(face * (p * size * 2.2 + 1), -(p * size * .5) - q * 5 + (rnd(seed + i) - .5) * size * .7, r * 1.2, r * .82, `rgba(244,241,232,${((.62 - p * .34) * (1 - q)).toFixed(2)})`);
      g.strokeStyle = `rgba(120,112,98,${((.28 - p * .16) * (1 - q)).toFixed(2)})`; g.lineWidth = .5; g.stroke();
    }
  });
}
function flash(ctx, x, y, face) {
  live(ctx, x, y, () => { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, q = i % 2 ? 1.35 : 3.2; p.push([Math.cos(a) * q * (Math.cos(a) * face > 0 ? 1.5 : .8), Math.sin(a) * q * .8]); } trace(p); g.closePath(); g.fillStyle = '#f3c25a'; g.fill(); dot(face, 0, 1.3, '#fff6d8'); });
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
function puffs(x, y, seed, t, n, dark, a = 1) {
  for (let i = 0; i < n; i++) {
    const q = (t * .2 + i / n + rnd(seed)) % 1, r = 3 + q * 12;
    g.globalAlpha = .55 * a * (1 - q); g.drawImage(cut('puff' + dark, [-16, -16, 32, 32], () => {
      const c = dark ? '112,102,96' : '236,230,218', p = g.createRadialGradient(0, 0, 0, 0, 0, 16);
      p.addColorStop(0, `rgba(${c},1)`); p.addColorStop(.6, `rgba(${c},.7)`); p.addColorStop(1, `rgba(${c},0)`); rect(-16, -16, 32, 32, p);
    }), x + q * 8 + q * q * 20 + Math.sin(q * 9 + seed) * 3 - r, y - q * 42 - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
}
/* 우리 기지. 원본의 기계 공장(engine)에 푸른 지붕과 깃발을 달았다. 석탄이 있어야 불이 켜지고 톱니와 굴뚝이 움직인다 */
function works(c, on) {
  shadow(0, 0, 27); chimney(-18, -10, 55);
  const b = box(0, 0, 33, 22, 23, c.wall);
  wins(b, 23, 4, 1, 3, [.04], on ? .8 : 0); door(b, .04, on ? '#d98a3e' : null);
  for (let i = -1; i < 2; i++) roof(i * 11, i * 5.5, 11, 22, 23, 10, c.roof, c.wall, 1);
  chimney(22, -4, 43); crate(-10, 15); crate(-3, 18); barrel(26, 8);
}
function gear(t) {
  const c = corners(0, 0, 33, 22), p = up(mix(c.B, c.R, .5), 11);
  g.save(); g.transform(1, -.5, 0, 1, p[0], p[1]); g.beginPath(); g.arc(0, 0, 5, 0, 7);
  for (let i = 0; i < 6; i++) { const a = t + i * 1.047; g.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); g.lineTo(Math.cos(a) * 8, Math.sin(a) * 8); }
  g.strokeStyle = '#3a2a18'; g.lineWidth = 2; g.stroke(); g.restore();
}
/* 적 기지. 원본의 제철소(iron). 용광로 하나와 열풍로 둘이 서 있어 멀리서도 우리 공장과 다르게 보인다 */
function smelter(c, on) {
  shadow(0, 0, 27);
  for (const [x, y, h] of [[5, -13, 41], [27, -9, 36]]) {
    rect(x - 4.4, y - h, 8.8, h, '#6a5f58'); rect(x + 1.6, y - h, 2.8, h, 'rgba(255,255,255,.13)'); rect(x - 4.4, y - h * .55, 8.8, 1.5, '#3a3230');
    g.beginPath(); g.moveTo(x - 4.4, y); g.lineTo(x - 4.4, y - h); g.arc(x, y - h, 4.4, Math.PI, 0); g.lineTo(x + 4.4, y); g.strokeStyle = LINE; g.lineWidth = .9; g.stroke();
    g.beginPath(); g.arc(x, y - h, 4.4, Math.PI, 0); g.fillStyle = '#57504b'; g.fill();
  }
  line([[9, -36], [23, -31]], '#3a3230', 1.8);
  const b = box(-9, 1, 27, 22, 21, c.wall), u = (t, o) => up(mix(b.L, b.B, t), o);
  wins(b, 21, 3, 2, 5, [.3, .45], on ? .7 : 0); roof(-9, 1, 27, 22, 21, 11, c.roof, c.wall);
  poly([u(.28, 0), u(.62, 0), u(.62, 10), u(.45, 13), u(.28, 10)], on ? '#e08438' : '#33241b');
  const x = 17, y = -1, w = z => 10 - z * .085;
  poly([[x - 10, y], [x - w(43), y - 43], [x + w(43), y - 43], [x + 10, y], [x, y + 5]], '#5f544c');
  poly([[x + 1, y + 4.6], [x + 1, y - 43], [x + w(43), y - 43], [x + 10, y]], '#74675d');
  g.beginPath(); for (const z of [10, 22, 34]) { g.moveTo(x - w(z), y - z); g.quadraticCurveTo(x, y - z + 4.4, x + w(z), y - z); } g.strokeStyle = LINE; g.lineWidth = 1.5; g.stroke();
  box(x, y - 43, 12, 12, 4, '#332a26');
  poly([[-3, 17], [6, 7], [14, 14], [6, 19]], '#453a35');
  for (let i = 0; i < 3; i++) poly([[17 + i * 3, 11 - i * 2], [28 + i * 3, 5.4 - i * 2], [27 + i * 3, 3.2 - i * 2], [16 + i * 3, 8.8 - i * 2]], '#8e8f93');
}
/* 바람에 흔들리는 불꽃. 용광로 아가리와 모닥불, 부서진 기지에 쓴다 */
function flame(x, y, s, t) {
  const f = 1 + Math.sin(t * 9 + x) * .09, w = Math.sin(t * 5.3 + y) * .8, at = list => list.map(([a, b]) => [x + a * s + (b < -4 ? w * s : 0), y + b * s * (b < -4 ? f : 1)]);
  trace(at([[-3.6, 0], [-3, -4.4], [-1, -3.2], [.4, -9.4], [2.4, -3.8], [3.6, -5.4], [3.8, 0]])); g.closePath(); g.fillStyle = '#d9772c'; g.fill(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke();
  trace(at([[-1.6, 0], [-1, -2.8], [.4, -5.6], [1.8, -2.4], [2, 0]])); g.closePath(); g.fillStyle = '#f3c25a'; g.fill();
}
/* 맞을수록 불이 하나씩 붙는 자리 */
const BURNS = [[[-14, -24, 1.1], [8, -20, 1.3], [-3, -33, 1.5]], [[-18, -20, 1.1], [2, -22, 1.3], [-9, -32, 1.5]]];
/* o: time, turn 톱니 각도, heat 0(멈춤)~1(가동), hurt 0(멀쩡함)~1(무너짐) */
function base(ctx, x, y, team, o) {
  const c = TEAM[team], on = o.heat > .5;
  put(ctx, x, y, 'base' + team + on, [-38, -74, 84, 100], () => (team ? smelter : works)(c, on));
  live(ctx, x, y, () => {
    if (!team) gear(o.turn);
    if (o.heat > 0 && team) { g.globalAlpha = o.heat; flame(17, -47, 1.25, o.time); g.globalAlpha = 1; puffs(17, -60, 3, o.time, 5, 1, o.heat); }
    if (o.heat > 0 && !team) { puffs(-18, -72, 3, o.time, 4, 1, o.heat); puffs(22, -54, 6, o.time, 4, 1, o.heat); }
    BURNS[team].slice(0, Math.ceil(Math.max(0, o.hurt - .2) * 3.6)).forEach(([a, b, s], i) => { puffs(a, b - 8, i + 11, o.time, 3, 1); flame(a, b, s, o.time + i); });
    flagPole(35, 6, 42, c.flag, o.time);
  });
}
/* ---------- 광물. 셋은 색만이 아니라 생김새부터 다르다 ---------- */
/* 석탄과 사금. 둥글게 깨진 조각 */
function lump(x, y, r, sd, col = '#3a393f') {
  const p = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd(sd) * 2, q = r * (.84 + rnd(sd * 3 + i) * .3); p.push([x + Math.cos(a) * q, y - r * .7 + Math.sin(a) * q * .82]); }
  trace(p); g.closePath(); g.fillStyle = col; g.fill();
  g.save(); g.clip(); oval(x - r * .3, y - r * 1.15, r * .75, r * .5, shade(col, 1.45)); g.restore();
  trace(p); g.closePath(); g.strokeStyle = INK; g.lineWidth = .9; g.stroke();
}
/* 철광석. 넓적하고 붉은 바위에 쇳빛 결이 지난다 */
function ironRock(x, y, w, h, sd) {
  rockB(x, y, w, h, sd % 2 ? '#8a5f4d' : '#785143', sd);
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const q = .16 + i * .2; line([[x - w * (.4 - i * .07), y - h * q], [x - w * .1, y - h * (q + .07)], [x + w * .06, y - h * (q + .02)]], i === 1 ? '#b27a58' : 'rgba(52,28,18,.45)', i === 1 ? 1.2 : .8); }
}
/* 금맥. 흰 석영 바위의 갈라진 틈에 금이 박혔다 */
function quartz(x, y, w, h, sd) {
  rockB(x, y, w, h, '#cdc4b0', sd); g.lineCap = g.lineJoin = 'round';
  const z = Math.min(1.25, w / 13), r = i => (rnd(sd * 5.1 + i) - .5) * .12, at = (a, b, i) => [x + w * (a + r(i)), y - h * (b + r(i + 9))];
  for (const [v, t] of [[[at(-.34, .1, 1), at(-.2, .3, 2), at(-.12, .55, 3), at(0, .8, 4)], .9], [[at(-.2, .3, 2), at(-.02, .36, 5), at(.1, .5, 6)], .6], [[at(.12, .06, 7), at(.2, .26, 8), at(.32, .34, 9)], .6]]) { line(v, 'rgba(96,66,20,.6)', (t + .6) * z); line(v, '#cf9f3a', t * z); }
  if (w > 9) [[-.26, .02, 1.7], [.05, -.04, 2.1], [.3, .02, 1.5]].forEach(([a, b, q], i) => lump(x + w * a, y - h * b + 1.2, q * z, sd + i, '#bf9136'));
}
/* 탄광. 원본의 탄광(mine) 그대로에 석탄 더미를 쌓았다 */
const COALS = [[-19, 11, 13, 11], [-8, 16, 15, 12], [6, 15, 14, 11], [17, 12, 15, 13], [27, 7, 11, 9], [-1, 20, 9, 6], [12, 19, 9, 7]];
function mine(ctx, x, y, left, o) {
  const n = Math.ceil(left * COALS.length);
  put(ctx, x, y, 'mine' + n, [-38, -56, 82, 84], () => {
    shadow(0, 2, 28);
    poly([[-30, 2], [-12, -22], [3, -10], [7, 11], [-8, 11]], '#6d6459'); poly([[-12, -22], [3, -10], [7, 11]], '#847a6c');
    g.lineCap = 'butt'; g.lineJoin = 'miter';
    line([[0, 8], [11, -40], [25, 2]], '#4a2f1d', 3.5); line([[5, -13], [20, -16]], '#4a2f1d', 3.5); line([[5, -13], [18, -2]], '#4a2f1d', 3.5);
    poly([[-17, 9], [-11, -5], [-2, 12]], '#161110');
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
  put(ctx, x, y, 'hill' + n, [-42, -54, 90, 82], () => {
    shadow(0, 2, 32);
    [[8, 2, 42, 52, 8], [-17, 5, 32, 34, 3], [30, 8, 20, 22, 5], [-33, 8, 16, 13, 6]].forEach(([a, b, w, h, k]) => rockB(a, b, w, h, '#978d7b', k));
    NUGGETS.slice(0, n).sort((p, q) => p[1] - q[1]).forEach(([a, b, w, h], i) => quartz(a, b, w * 1.05, h * .9, i * 3 + 1));
  });
}
/* 철 덩이와 작은 금맥 */
const ROCKS = { iron: [[0, -1, 19, 13], [-9, 3, 12, 9], [8, 4, 12, 8], [0, 7, 9, 6]], gold: [[1, 0, 15, 17], [-8, 3, 10, 9], [8, 5, 9, 8]] };
function ore(ctx, x, y, left, kind) {
  const n = left > 0 ? Math.max(1, Math.ceil(left * ROCKS[kind].length)) : 0;
  put(ctx, x, y, kind + n, [-18, -24, 38, 36], () => {
    oval(2, 3, 12, 4.6, 'rgba(50,40,20,.2)');
    [[-10, 4, 7, 4], [10, 6, 7, 4], [3, 8, 6, 3]].forEach(([a, b, w, h], i) => rockB(a, b, w, h, '#a39780', i));
    ROCKS[kind].slice(0, n).sort((p, q) => p[1] - q[1]).forEach(([a, b, w, h], i) => (kind === 'iron' ? ironRock : quartz)(a, b, w, h, i * 5 + 2));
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

/* 사람을 보낸 곳에 꽂는 작은 깃대 */
function mark(ctx, x, y, t) {
  live(ctx, x, y, () => {
    oval(0, 0, 6, 2.6, 'rgba(239,230,208,.28)'); rect(-.7, -19, 1.4, 19, '#a5845a');
    poly([[.7, -19], [11 + Math.sin(t * 5) * .8, -15.4 + Math.cos(t * 5) * .5], [.7, -11.6]], '#d0a748');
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
const BARE = p => p.k ? p.big ? [7.6, 4.3] : p.k === 'coal' ? [4.4, 2.5] : [2.4, 1.5] : [6.4, 3.5];
function bare(p) {
  const [rx, ry] = BARE(p);
  g.save(); g.translate(p.x * U, p.y * U); g.scale(rx * U, ry * U);
  const c = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  c.addColorStop(0, 'rgba(207,194,148,1)'); c.addColorStop(.47, 'rgba(207,194,148,1)'); c.addColorStop(1, 'rgba(207,194,148,0)');
  g.fillStyle = c; g.fillRect(-1, -1, 2, 2); g.restore();
}
/* 길. 땅에 누운 원처럼 납작한 붓으로 그어야 비스듬히 본 폭이 나온다 */
const [ROAD, TRAIL] = [World.ROADS, World.TRAILS].map(list => list.map(r => r.map(([x, y]) => [x * U, y * U * 2])));
function strip(list, coats) {
  g.save(); g.scale(1, .5); g.lineCap = g.lineJoin = 'round';
  for (const [col, w] of coats) for (const r of list) line(r, col, w);
  g.restore();
}
const slant = (x, y, a) => [[x - a, y], [x, y + a / 2], [x + a, y], [x, y - a / 2]];
/* 건물 터. 벽과 같은 각도로 누운 마름모 */
function lot(x, y, a, col, tiled) {
  const D = slant(x, y, a);
  g.save(); trace(D); g.closePath(); g.fillStyle = col; g.fill(); g.clip();
  if (tiled) for (let k = -a; k <= a; k += a / 5) { line([[x - a + (k + a) / 2, y - (k + a) / 4], [x + (k + a) / 2, y + a / 2 - (k + a) / 4]], 'rgba(92,70,42,.22)', .7); line([[x - a + (k + a) / 2, y + (k + a) / 4], [x + (k + a) / 2, y - a / 2 + (k + a) / 4]], 'rgba(92,70,42,.22)', .7); }
  g.fillStyle = 'rgba(70,50,30,.2)';
  for (let i = 0; i < a * .8; i++) { const p = rnd(i + x) - .5, q = rnd(i + y + 7) - .5; g.fillRect(x + (p + q) * a, y + (p - q) * a / 2, 2, 1); }
  g.restore();
  if (tiled) { trace(D); g.closePath(); g.strokeStyle = 'rgba(80,60,36,.55)'; g.lineWidth = 1.2; g.lineJoin = 'round'; g.stroke(); }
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
    oval(a, b + 1.6, 4.6, 2.5, '#7f7767'); oval(a, b, 4.6, 2.4, '#c3baa4'); g.strokeStyle = 'rgba(65,56,40,.6)'; g.lineWidth = .7; g.stroke();
  }
}
/* 다리. 길 방향으로 누운 상판에 앞쪽 옆면과 말뚝, 난간이 선다. s는 길이 방향, t는 폭 방향(-1 뒤, 1 앞) */
const SPAN = 37, DECK = 11.5, at = (b, s, t, h) => [b.x * U + s * SPAN + t * DECK, b.y * U - s * SPAN / 2 + t * DECK / 2 - (h || 0)];
const POSTS = [-1, -.5, 0, .5, 1];
function handrail(b, t, from, to) {
  const list = POSTS.filter(s => s >= from && s <= to);
  g.lineCap = 'butt';
  for (const h of [4.6, 8.6]) line([at(b, from, t, h), at(b, to, t, h)], '#6b4a2e', 1.7);
  for (const s of list) { const p = at(b, s, t); rect(p[0] - 1.3, p[1] - 10.4, 2.6, 11.4, '#5a3f28'); rect(p[0] - 1.3, p[1] - 10.4, 1.1, 11.4, '#7d5a3a'); }
}
function bridge(b) {
  poly([at(b, -.42, 1, -4), at(b, .74, 1, -4), at(b, .74, 2.1, -4), at(b, -.42, 2.1, -4)], 'rgba(40,52,50,.3)');
  for (const s of [-.5, 0, .5]) { const p = at(b, s, 1); rect(p[0] - 1.7, p[1] + 2, 3.4, 11, '#4a3322'); }
  poly([at(b, -1, 1), at(b, 1, 1), at(b, 1, 1, -4.6), at(b, -1, 1, -4.6)], '#8b6842');
  poly([at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1)], '#a98556');
  for (let s = -.95; s < 1; s += .1) line([at(b, s, -1), at(b, s, 1)], 'rgba(60,40,20,.5)', .7);
  handrail(b, -1, -1, 1);
}
/* 앞쪽 난간은 다리 위 사람을 가려야 해서 땅이 아니라 그림 쪽에서 토막으로 그린다 */
function rail(ctx, i, k) { live(ctx, 0, 0, () => handrail(World.BRIDGES[i], 1, k ? 0 : -1, k ? 1 : 0)); }
const railY = (i, k) => at(World.BRIDGES[i], k ? .5 : -.5, 1)[1] / U;
function field(p, s) {
  const x = p.x * U, y = p.y * U, a = 44, D = slant(x, y, a), [land, furrow] = s % 2 ? ['#c9bd84', 'rgba(134,112,62,.42)'] : ['#bfc48c', 'rgba(96,104,56,.38)'];
  poly(D, land, null);
  for (let k = 1; k < 13; k++) { const q = k / 13 * a; line([[x - a + q, y - q / 2], [x + q, y + a / 2 - q / 2]], furrow, 1.5); }
  trace(D); g.closePath(); g.strokeStyle = 'rgba(70,55,30,.45)'; g.lineWidth = .9; g.stroke();
}
/* 한 화면 몫의 땅. ctx는 (0, 0)칸이 원점이고 1이 한 칸이다. pad만큼 넘치게 칠해 이음매를 없앤다.
   spots는 지금까지 찾은 기지와 광물 */
function ground(ctx, sx, sy, pad, spots) {
  if (!tint) makeTint();
  const x0 = sx * SEC - .5 - pad, y0 = sy * SEC - .5 - pad, w = SEC + pad * 2, K = tint.width / N;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tint, (x0 + .5) * K, (y0 + .5) * K, w * K, w * K, x0, y0, w, w);
  live(ctx, 0, 0, () => {
    const X = x0 * U, Y = y0 * U, W = w * U, tw = 36, th = 18;
    spots.forEach(bare);
    /* 원본처럼 마름모 결을 옅게 깐다 */
    for (let r = Math.floor(Y / th) * 2 - 1; r * th / 2 < Y + W + th; r++) for (let q = Math.floor(X / tw) - 1; q * tw < X + W + tw; q++) {
      const cx = q * tw + (r & 1 ? tw / 2 : 0), cy = r * th / 2, n = hash(q, r, 31);
      trace([[cx, cy - th / 2], [cx + tw / 2, cy], [cx, cy + th / 2], [cx - tw / 2, cy]]); g.fillStyle = n < .5 ? `rgba(40,35,10,${(.1 * (.5 - n)).toFixed(3)})` : `rgba(255,250,230,${(.26 * (n - .5)).toFixed(3)})`; g.fill();
    }
    World.FIELDS.forEach(field);
    /* 테두리를 먼저 다 긋고 속을 채워야 갈림길이 끊기지 않는다 */
    strip(TRAIL, [['#a99c74', 13]]); strip(ROAD, [['#9a8a63', 23.6]]);
    strip(TRAIL, [['#d3c69c', 11.4]]); strip(ROAD, [['#d8caa6', 21.6], ['#c3b087', 12], ['#d8caa6', 10.4]]);
    for (const h of World.HOUSES) lot(h.x * U, h.y * U, h.k === 'row' ? 32 : 25, '#cfc296');
    for (const b of spots) if (!b.k) lot(b.x * U, b.y * U + 2, 60, '#d2bf95', true);
    World.RIVERS.forEach(f => river(f, X, X + W));
    World.FORDS.forEach(ford); World.BRIDGES.forEach(bridge);
    for (let y = Math.max(0, sy * SEC - 1); y <= Math.min(E, sy * SEC + SEC); y++) for (let x = Math.max(0, sx * SEC - 1); x <= Math.min(E, sx * SEC + SEC); x++) {
      const c = y * N + x, n = hash(x, y, 41);
      if (World.roadD[c] < 1.1 || T[c] === WATER || T[c] === HOUSE || World.RIVERS.some(f => Math.abs(y - f(x)) < 2.2) || World.BASES.some(b => Math.abs(x - b.x) / 4.2 + Math.abs(y - b.y) / 2.1 < 1)) continue;
      const px = (x + hash(x, y, 42) - .5) * U, py = (y + hash(x, y, 43) - .5) * U;
      if (n < .34) { g.fillStyle = 'rgba(66,66,34,.42)'; for (let i = 0; i < 3; i++) g.fillRect(px + i * 3.2 - 3, py - (i === 1 ? 1.2 : 0), 1, 3); }
      else if (n < .38) { oval(px, py, 2, 1.3, '#b9ae96'); g.strokeStyle = 'rgba(65,56,40,.5)'; g.lineWidth = .6; g.stroke(); }
    }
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
  pick: [() => pick(0, 0, -.82, 15.5, 1), .78, .26, .84],
  miner: [() => miner(0, 'walk', 0), .84, .4, .95],
  rifle: [() => trooper(0, 'walk', 0), .74, .42, .98]
};
/* 검은 석탄만 어두운 바닥에서 보이게 밝은 테를 두른다 */
function icon(ctx, name, px) {
  const old = sharp, c = canvas(px, px), k = c.getContext('2d'), [f, z, x, y] = ICONS[name];
  sharp = px * .7;
  k.translate(px * x, px * y); k.scale(px * z, px * z); live(k, 0, 0, f);
  const edge = canvas(px, px), e = edge.getContext('2d'); e.drawImage(c, 0, 0); e.globalCompositeOperation = 'source-in'; e.fillStyle = name === 'coal' ? '#c3c8cc' : LINE; e.fillRect(0, 0, px, px);
  for (let a = 0; a < 48; a++) ctx.drawImage(edge, Math.cos(a / 48 * TAU) * px * .024, Math.sin(a / 48 * TAU) * px * .024);
  ctx.drawImage(c, 0, 0); sharp = old;
}

root.Art = { STUFF, BARE, setScale, unit, soldier, fallen, tent, campfire, smoke, flash, base, mine, hill, ore, house, mark, tree, rock, rail, railY, ground, icon };
})(typeof self !== 'undefined' ? self : this);
