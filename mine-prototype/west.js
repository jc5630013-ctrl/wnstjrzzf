/* 서부 테마 연장의 그림. 그림 규칙과 좌표는 art.js와 같고(발끝이 (0,0), 위가 -, 오른쪽을 본다), legend.js의 도구를 함께 쓴다 */

/* 고리 모양으로 늘어선 점들 */
const orbit = (x, y, r, n, t = 0) => Array.from({ length: n }, (_, i) => { const a = t + i / n * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
/* 음표. 꼬리가 하나 달렸다 */
const NOTE = [-2.6, 2.2, -1.4, 0.8, 0.4, 0.6, 0.4, -6.4, 4, -4.8, 3.6, -2.4, 1.8, -3.4, 1.8, 2.4, 0.2, 3.8, -2, 3.6];
/* 바퀴. a만큼 구른 모습이고 살은 여덟이다 */
const SPOKES = 8;
const tyreOf = (y, r, w) => [halo(0, y, r, r, w, 16), blob(0, y, 6, 10)], spokesOf = (y, r, a = 0) => orbit(0, y, 1, SPOKES, a).map(([c, v]) => strip([c * 4.4, y + (v - y) * 4.4, c * (r - 0.4), y + (v - y) * (r - 0.4)], 2.3));
/* 사금 접시의 옆모습. 넓고 얕은 그릇이다 */
const BOWL = [-13.4, -21, -12.6, -15.6, -9.2, -10.4, -4.4, -7.8, 4.6, -7.9, 9.3, -10.5, 12.7, -15.8, 13.6, -21.2];
const GRIP = [-4, 0, 3.6, 0, 3, -2.6, 4.4, -8.4, 3.4, -11, -3.2, -10.6, -2.8, -7, -4.6, -2.4];
const BARREL = [4.6, -21.6, 19.6, -21.4, 19.8, -16, 5.6, -15.2];
const HARP = [-13.6, -21.8, -12.4, -23, 12.6, -23.4, 13.8, -22.2, 13.6, -8.6, 12.4, -7.6, -12.6, -7.4, -13.7, -8.4];

Object.assign(TOOLS, {
  /* 사금 접시. 물과 금가루가 담겨 출렁인다. slosh는 물이 넘치는 정도 */
  pan: { act: 'bump', eye: [0.4, -14, 4], top: -26,
    body: [FOOT, stick(-6), BOWL], cuts: [nick(-9.4, -11.2, -5.4, -9, 1), nick(5.8, -9.2, 9.8, -11.6, 1)],
    live(s) {
      const g = s.form > 1, z = g ? 1.12 : 1, m = metal(s), t = beatOf(s), v = Math.sin(t * 5) * 0.8, up = (s.slosh || 0) * 7;
      const water = big([-11.8, -21.4, -8, -22.8 - v - up * 0.5, -3.4, -21.8 + v - up, 1.6, -23 - v * 0.6 - up * 0.7, 6.8, -22 + v - up, 11.8, -22.2 - up * 0.3, 11.4, -19.6, -11.2, -19.4], z);
      return {
        back: [{ p: big([-13.2, -20.8, -8, -24, 8.4, -24.2, 13.4, -21, 8, -18.4, -8, -18.2], z), c: s.deep || '#7a2f06' }, { p: water, c: '#8fd8ee' }, { p: big([-9.8, -21.2, -5.6, -22 - up * 0.6, -1, -21.4 - up * 0.4, -5, -20.4], z), c: '#e4f7fb' },
          { p: [[-5.6, -22.6], [2.2, -23.2], [7.6, -22.4]].map(([x, y], i) => blob(x * z, (y - up + Math.sin(t * 6 + i * 2) * 0.7) * z, 1.5, 6, 0.3)), c: GOLD }, ...(s.form > 2 ? [{ p: orbit(0, -27, 13, 5, 3.5 + t * 0.4).map(([x, y]) => star4(x, -30 + (y + 27) * 0.3, 1.7)), c: '#ffe58c', air: true }] : [])],
        front: [{ p: big([-14.2, -21.8, 14.4, -22, 13.8, -18.8, -13.6, -18.6], z), c: g ? m[1] : '#f6b27a' }, { p: big([4, -21.9, 14.4, -22, 13.8, -18.8, 3.4, -18.7], z), c: g ? m[2] : '#b8541a' }, { p: big([-14.2, -21.8, 14.4, -22, 14.2, -21, -14, -20.8], z), c: g ? m[0] : '#ffd9b4' }],
      };
    } },
  /* 육혈포. 눈 둘레에 총알 여섯 발이 꽂혀 있다. load는 남은 총알 수, kick은 반동 */
  gun: { act: 'aim', eye: [-0.6, -16.4, 3.9], top: -27,
    body: [FOOT, GRIP, halo(5.6, -9.4, 3.8, 3.4, 1.5, 9), BARREL, blob(-0.6, -16.4, 9.4, 12), [-6.4, -20.8, -11.4, -26, -13.6, -24.6, -12, -21.6, -8.4, -17]],
    cuts: [nick(-2.6, -8.4, 1.8, -8.6, 0.9), nick(-2.8, -5.6, 1.6, -5.8, 0.9)],
    live(s) {
      const g = s.form > 1, m = metal(s), z = g ? 1.1 : 1, n = s.load ?? 6, holes = orbit(-0.6, -16.4, 6.7, 6, -Math.PI / 2 + (6 - n) * Math.PI / 3), far1 = s.form > 2 ? 4 : g ? 2 : 0;
      return {
        front: [{ p: holes.map(([x, y]) => blob(x * z, y * z, 1.8, 7, 0.2)), c: s.dark || INK }, ...(n ? [{ p: holes.slice(0, n).map(([x, y]) => blob(x * z, y * z, 1.25, 6, 0.2)), c: GOLD }] : []),
          { p: big([9, -21.8, 19.8, -21.6, 19.9, -19.8, 9.2, -19.9], z), c: g ? m[0] : s.lit || '#f0a0ae' }],
        top: [{ p: [big([17.4, -22.8, 21.6 + far1, -22.8, 21.8 + far1, -14.8, 17.6, -14.9], z)], c: g ? m[1] : s.shade || '#7d1a31' }, { p: big([17.4, -17.4, 21.7 + far1, -17.2, 21.8 + far1, -14.8, 17.6, -14.9], z), c: g ? m[2] : s.deep || '#5a1020' }, { p: blob((21.4 + far1) * z, -18.8 * z, 1.5, 7), c: s.dark || INK }],
      };
    } },
  /* 마차 바퀴. 가운데 바퀴통에 눈이 있다. roll은 구른 각도 */
  wheel: { act: 'bump', eye: [0.2, -15.2, 4], top: -30,
    body: [FOOT, ...tyreOf(-15, 13, 3.6)], cuts: [],
    live(s) {
      const g = s.form > 1, m = metal(s), a = s.roll || 0, y = g ? -16.4 : -15, r = g ? 14.4 : 13;
      return {
        body: spokesOf(y, r, a),
        back: s.form > 2 ? [{ p: orbit(0, y, r + 0.6, 8, a + 0.39).map(([x, v]) => { const c = x / (r + 0.6), q = (v - y) / (r + 0.6); return [x - q * 2.6, v + c * 2.6, x + c * 5.4, v + q * 5.4, x + q * 2.6, v - c * 2.6]; }), c: m[1] }] : [],
        front: [{ p: halo(0, y, r + 0.4, r + 0.4, 1.7, 16), c: g ? m[1] : '#9fc0ff' }, { p: halo(0, y, r + 0.4, r + 0.4, 1.7, 8, -0.7, 2.1), c: g ? m[2] : s.shade || '#1d3f8c' }, { p: orbit(0, y, r - 1.6, SPOKES, a).map(([x, v]) => blob(x, v, 0.95, 6)), c: g ? m[0] : '#dbe7ff' }, { p: halo(0, y, 6, 6, 1.1, 12), c: g ? m[1] : '#9fc0ff' }],
      };
    } },
  /* 하모니카. 구멍 줄이 입처럼 보인다. blow는 불고 있는 정도 */
  harp: { act: 'wave', eye: [0.2, -17.8, 3.9], top: -27,
    body: [FOOT, stick(-6), HARP], cuts: [],
    live(s) {
      const g = s.form > 1, m = metal(s), z = g ? 1.1 : 1, t = beatOf(s), v = s.blow || 0;
      return {
        front: [{ p: big([-13.6, -13, 13.7, -13.2, 13.6, -8.6, -13.7, -8.4], z), c: '#f3e6c0' }, { p: [-10.4, -6.2, -2, 2.2, 6.4, 10.6].map((x, i) => big(block(x - 1.4, -12.2 - (v ? Math.max(0, Math.sin(t * 16 + i * 1.3)) * 0.5 : 0), x + 1.4, -9.4, 0.5), z)), c: s.dark || INK },
          { p: [big([-13.8, -23.2, -10.4, -23.4, -10.6, -7.2, -13.9, -7.2], z), big([10.6, -23.6, 13.9, -23.4, 14, -7.4, 10.8, -7.4], z)], c: g ? m[1] : '#a8e29a' }, { p: [big([12.4, -23.6, 13.9, -23.4, 14, -7.4, 12.6, -7.4], z), big([-11.6, -23.4, -10.4, -23.4, -10.6, -7.2, -11.8, -7.2], z)], c: g ? m[2] : '#2a7a22' }],
        top: [...(v || s.form > 2 ? [{ p: [0, 1, 2].map(i => { const q = (t * 0.7 + i / 3) % 1; return turned(NOTE, (i - 1) * 9 + Math.sin(q * 6 + i) * 2.4, (-27 - q * 11) * z, Math.sin(q * 5 + i) * 0.3, (0.62 + (v ? 0.16 : 0)) * Math.min(1, (1 - q) * 4)); }), c: s.form > 2 ? GOLD : PAPER, air: true }] : [])],
      };
    } },
});

Object.assign(GROWN, {
  pan: { sash: BLUE, neck: [0, -6.2, 3.4], eye: [0.5, -15.6, 4.4], wide: 1.1,
    body: [FOOT, stick(-6), big(BOWL, 1.12)], cuts: [nick(-10.4, -12.6, -6, -10, 1.1), nick(6.4, -10.2, 11, -13, 1.1)],
    edge: [[-10.4, -11.8, -5, -8.8, 5.2, -8.9, 10.5, -11.9, 6, -11.2, -5.8, -11.1]], more: [[-15, -23.4, -20.4, -22, -19.4, -17.6, -14.4, -18.6], [15.2, -23.6, 20.6, -22.2, 19.6, -17.8, 14.6, -18.8]] },
  gun: { sash: GOLD, neck: [-0.2, -8.8, 4.4], eye: [-0.6, -18, 4.3],
    body: [FOOT, ...[GRIP, halo(5.6, -9.4, 3.8, 3.4, 1.5, 9), BARREL, blob(-0.6, -16.4, 9.4, 12), [-6.4, -20.8, -11.4, -26, -13.6, -24.6, -12, -21.6, -8.4, -17]].map(p => big(p, 1.1))],
    cuts: [], edge: [big([-4, 0, 3.6, 0, 3, -2.6, -4.4, -2.4], 1.1)], more: [[-8.4, -23.6, -14.4, -29.6, -16.4, -27.4, -13.4, -23.4, -10, -20.4], [8.6, -23.8, 11.6, -28.4, 14.2, -23.8]] },
  wheel: { sash: ROSE, neck: [0, -2.6, 4], eye: [0.2, -16.6, 4.4], body: [FOOT, ...tyreOf(-16.4, 14.4, 4)], cuts: [], edge: [], more: [] },
  harp: { sash: PAPER, neck: [0, -6.4, 3.4], eye: [0.2, -19.6, 4.3], wide: 1.1,
    body: [FOOT, stick(-6), big(HARP, 1.1)], cuts: [], edge: [], more: [[-6.8, -25.4, -4.4, -30.4, -1.6, -25.6], [-2.6, -25.6, 0.4, -33, 3.4, -25.8], [2.2, -25.8, 5.2, -30.8, 7.6, -25.8]] },
});
for (const id of ['pan', 'gun', 'wheel', 'harp']) for (const list of [TOOLS, GROWN]) for (const w of ['body', 'edge', 'more']) if (list[id][w]) list[id][w] = list[id][w].map(wind);

/* ---------- 테마의 표시 ---------- 서부는 별을 단 카우보이 모자 */
EMBLEM.west = g => {
  const brim = [-10.6, 0.4, -8.6, 4.6, -3.6, 6.6, 3.6, 6.6, 8.6, 4.6, 10.6, 0.2, 7.4, 2, 5, 2.4, -5, 2.4, -7.4, 2.2], top = [-5.8, 3.4, -5.2, -5.2, -3.4, -8.2, -1, -6.8, 1.2, -6.9, 3.6, -8.4, 5.4, -5.2, 6, 3.4];
  cut(g, big(brim, 1.1), PAPER, 0, -0.2); cut(g, big(top, 1.16), PAPER, 0, 0.6);
  cut(g, top, '#a8632a'); cut(g, [1.6, 3.4, 1.8, -6.6, 3.6, -8.4, 5.4, -5.2, 6, 3.4], '#7c4318'); cut(g, brim, '#8f5120'); cut(g, [-10.6, 0.4, -7.4, 2.2, -5, 2.4, 5, 2.4, 7.4, 2, 10.6, 0.2, 8, 3.4, 4, 4.2, -4, 4.2, -8, 3.4], '#c07a38');
  cut(g, [-5.7, 2.6, -5.5, -0.4, 5.7, -0.5, 5.9, 2.6], '#4a2610'); cut(g, orbit(0, 1, 1, 10, -Math.PI / 2).flatMap(([x, y], i) => { const r = i % 2 ? 1.5 : 3.4; return [x * r, 1 + (y - 1) * r]; }), GOLD);
};

/* ---------- 스킬 연출 ---------- */
const WATER = ['#8fd8ee', '#e4f7fb', '#3f9cc0'], TRACK = ['#8a5a30', '#4a2c14', '#c9d3d8'];
/* 작은 마차 바퀴. (x, y)는 가운데, k는 크기(1이면 반지름 8), a는 구른 각도 */
function drawRim(g, x, y, k, a, skin) {
  cut(g, halo(0, 0, 8.7, 8.7, 3.4, 12), skin.dark || INK, x, y, k); cut(g, blob(0, 0, 3.4, 8), skin.dark || INK, x, y, k);
  for (let n = 0; n < 3; n++) { const c = Math.cos(a + n * 1.047) * 7, s = Math.sin(a + n * 1.047) * 7; cut(g, strip([-c, -s, c, s], 2), skin.col, x, y, k); }
  cut(g, halo(0, 0, 8, 8, 2.3, 12), skin.lit, x, y, k); cut(g, halo(0, 0, 8, 8, 2.3, 7, -0.6, 2.1), skin.col, x, y, k); cut(g, blob(0, 0, 2.4, 8), GOLD, x, y, k);
}
/* 둘러선 바퀴들이 바닥에 남기는 자국. q는 세워진 정도 */
function drawFortFoot(g, x, y, r, q, skin) {
  const k = r * (0.5 + q * 0.5);
  g.globalAlpha = 0.18 * q; cut(g, blob(x, y, k, 20, 0.1, SQUASH), skin.lit); g.globalAlpha = 0.9 * q; cut(g, halo(x, y, k, k * SQUASH, 2.8, 24), skin.deep || INK); cut(g, halo(x, y, k - 0.8, (k - 0.8) * SQUASH, 1.1, 24), skin.lit); g.globalAlpha = 1;
}
/* 둘러선 바퀴 하나하나의 자리 [x, y, 크기, 구른 각도]. 연장과 몬스터 사이에 앞뒤 차례대로 세운다 */
const rimsAt = (x, y, r, t) => { const big1 = r > 26, n = big1 ? 9 : 3, k = big1 ? 0.74 : 0.5; return Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + t * (big1 ? 0.9 : 2.4); return [x + Math.cos(a) * r, y + Math.sin(a) * r * SQUASH, k, a * r / 8]; }); };
/* 뾰족뾰족한 불꽃. n은 뿔의 수, dip은 뿔 사이가 들어간 정도 */
const flareOf = (x, y, r, n, dip, a = 0) => { const p = []; for (let i = 0; i < n * 2; i++) { const b = a + i / n * Math.PI, l = r * (i % 2 ? dip : i % 4 ? 0.72 : 1); p.push(x + Math.cos(b) * l, y + Math.sin(b) * l); } return p; };
/* 총알이 지나간 줄. t가 0에서 1로 간다. hop이면 튕긴 총알이라 총구의 불이 없다 */
function drawSlug(g, o) {
  if (o.t < 0) return;
  const q = 1 - o.t, s = Math.min(0.86, o.t * 1.5), x = o.x0 + (o.x1 - o.x0) * s, y = o.y0 + (o.y1 - o.y0) * s;
  for (const [w, col] of [[5, INK], [3.4, GOLD], [1.6, PAPER]]) cut(g, nick(x, y, o.x1, o.y1, w * q), col);
  if (!o.hop && q > 0.35) { const z = Math.min(1, (q - 0.35) * 2.2), c = Math.cos(o.a || 0), v = Math.sin(o.a || 0); for (const [r, col] of [[13, '#ff8a1e'], [9.4, GOLD], [5, PAPER]]) cut(g, flareOf(o.x0 + c * r * 0.3, o.y0 + v * r * 0.3, r * z, 5, 0.42, o.a || 0), col); }
  for (const [r, col] of [[10.6, INK], [8.2, GOLD], [4.6, PAPER]]) cut(g, flareOf(o.x1, o.y1, r * q, 4, 0.34, 0.5), col);
}
/* 겨눈 표시. q는 조여든 정도 */
function drawSight(g, x, y, q, a = 1) {
  const r = 8.4 + (1 - q) * 16; g.globalAlpha = a;
  for (const [w, col] of [[3, INK], [1.5, RED]]) { cut(g, halo(x, y, r + w / 2 - 1, r + w / 2 - 1, w, 18), col); for (const [c, s] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) cut(g, strip([x + c * (r - 3.6), y + s * (r - 3.6), x + c * (r + 3.8 + w * 0.2), y + s * (r + 3.8 + w * 0.2)], w), col); }
  g.globalAlpha = 1;
}
/* 하모니카에서 나온 음표 */
const drawNote = (g, x, y, k, a, col) => { cut(g, turned(NOTE, x + 0.9, y + 1, a, k), 'rgba(15,17,20,.45)'); cut(g, turned(NOTE, x, y, a, k), col); };
/* 잠든 몬스터 위로 떠오르는 숨. deep이면 맞아도 깨지 않는 잠이라 금빛이다 */
function drawSnooze(g, x, y, t, deep) {
  for (let n = 0; n < 2; n++) { const q = (t * 0.55 + n / 2) % 1, k = (0.42 + q * 0.42) * Math.min(1, (1 - q) * 5, q * 8), px = x + 3 + Math.sin(q * 5 + n * 2) * 2.6 + q * 5, py = y - q * 13; if (k < 0.05) continue; for (const [d, col] of [[0.9, INK], [0, deep ? GOLD : PAPER]]) cut(g, ZED, col, px + d, py + d, k); }
}
/* 굴을 휩쓰는 강물. x는 앞머리, way는 흐르는 쪽, [l, t0, r, b0]은 굴의 안쪽 */
function drawRiver(g, o, [l, t0, r, b0], t) {
  const n = 9, L = 132, edge = (x, f) => Array.from({ length: n + 1 }, (_, i) => [x + Math.sin(i * 1.9 + t * 9 + f) * 4 + Math.sin(i * 0.7 + f) * 5, t0 + (b0 - t0) * i / n]);
  g.save(); g.beginPath(); g.rect(l, t0, r - l, b0 - t0); g.clip();
  const a = edge(o.x, 0), b = edge(o.x - o.way * L, 2).reverse();
  g.globalAlpha = 0.86; cut(g, [...a, ...b].flat(), WATER[2]); g.globalAlpha = 0.7; cut(g, [...a, ...edge(o.x - o.way * L * 0.45, 1).reverse()].flat(), WATER[0]); g.globalAlpha = 1;
  for (let i = 0; i < 16; i++) { const y = t0 + (b0 - t0) * ((i * 0.618) % 1), x = o.x - o.way * (12 + ((i * 47 + t * 120) % L) * 0.9), w = 14 + i % 4 * 5; cut(g, nick(x, y, x - o.way * w, y + 1, 2.2), i % 3 ? WATER[1] : '#ffffff'); }
  g.restore();
}
/* 강물의 앞머리. 물마루가 연장과 몬스터 앞을 지난다 */
function drawCrest(g, o, [l, t0, r, b0], t) {
  g.save(); g.beginPath(); g.rect(l, t0 - 10, r - l, b0 - t0 + 12); g.clip();
  for (let i = 0; i < 10; i++) { const y = t0 + (b0 - t0) * (i + 0.5) / 10, x = o.x + Math.sin(i * 1.9 + t * 9) * 5, h = 9 + Math.sin(i * 2.3 + t * 14) * 3; cut(g, [x - o.way * 15, y + 5, x - o.way * 9, y - h * 0.7, x + o.way * 2, y - h, x + o.way * 8, y - h * 0.3, x + o.way * 3, y - h * 0.2, x + o.way * 5, y + 5], i % 2 ? WATER[0] : '#6fc4de'); cut(g, [x - o.way * 9, y - h * 0.7, x + o.way * 2, y - h, x + o.way * 8, y - h * 0.3, x - o.way * 1, y - h * 0.62], '#ffffff'); }
  g.restore();
}
/* 철길. q만큼 깔렸다. x0에서 x1 쪽으로 깔린다 */
function drawTrack(g, y, x0, x1, q, a) {
  const way = Math.sign(x1 - x0), n = Math.floor(Math.abs(x1 - x0) / 9), end = Math.floor(n * q); g.globalAlpha = a;
  for (let i = 0; i <= end; i++) { const x = x0 + way * i * 9, up = i > end - 3 && q < 1 ? (3 - (end - i)) * 2 : 0; cut(g, block(x - 2.2, y - 9 - up, x + 2.4, y + 9 - up, 0.6), TRACK[1]); cut(g, block(x - 2.2, y - 9 - up, x + 1.6, y + 8 - up, 0.6), TRACK[0]); }
  if (end > 1) for (const d of [-5, 5]) { const a0 = Math.min(x0, x0 + way * end * 9), b0 = Math.max(x0, x0 + way * end * 9); cut(g, block(a0, y + d - 1, b0, y + d + 1.6, 0.2), '#3b4349'); cut(g, block(a0, y + d - 1.2, b0, y + d + 0.6, 0.2), TRACK[2]); }
  g.globalAlpha = 1;
}
/* 기차. 앞머리에 눈이 하나 있고, 뒤에 광물을 실은 화차 둘이 따른다. (x, y)는 앞머리의 바닥 */
function drawTrain(g, x, y, way, t, skin) {
  g.save(); g.translate(x, y + 7); g.scale(way * 1.08, 1.08);
  const puff = Math.abs(Math.sin(t * 17)) * 1.2, box = (p, a, b) => { cut(g, p, INK, 0.6, 0.9, 1); cut(g, p, a); if (b) cut(g, b, skin.shade); };
  cut(g, blob(-46, 1, 70, 16, 0.1, 0.1), 'rgba(15,17,20,.36)');
  for (let c = 0; c < 2; c++) {
    const l = -58 - c * 32 - 30, r = l + 28, h = -4 - (c % 2 ? puff : 1.2 - puff); cut(g, block(r - 2, h - 4, r + 6, h - 2, 0.2), INK);
    ['copper', 'gold', 'iron'].forEach((id, i) => gemAt(g, c ? ['iron', 'diamond', 'gold'][i] : id, l + 6 + i * 8, h - 15.6 - (i % 2) * 1.6, 0.62));
    box([l, h - 15, r, h - 15, r - 2, h, l + 2, h], skin.col, [l + 14, h - 15, r, h - 15, r - 2, h, l + 14, h]); cut(g, block(l - 0.8, h - 16.4, r + 0.8, h - 13.4, 0.4), skin.lit);
    for (const q of [l + 7, r - 7]) drawRim(g, q, -3, 0.46, t * 24, skin);
  }
  /* 기관차 */
  const h = -5 - puff;
  box([-56, h - 25, -36, h - 25, -36, h, -56, h], skin.col, [-46, h - 25, -36, h - 25, -36, h, -46, h]); cut(g, block(-58, h - 28.4, -34, h - 24.4, 0.8), GOLD); cut(g, block(-52, h - 20, -42, h - 11, 0.6), '#ffe58c');
  box([-38, h - 17, -7, h - 17, -7, h, -38, h], skin.col, [-38, h - 7, -7, h - 7, -7, h, -38, h]); cut(g, block(-38, h - 17, -7, h - 14.4, 0.4), skin.lit); for (const q of [-30, -20]) cut(g, block(q, h - 17.4, q + 2.4, h, 0.2), GOLD);
  box([-19, h - 16, -20.6, h - 28, -9.4, h - 28, -11, h - 16], INK); cut(g, block(-22, h - 30.6, -8, h - 27, 0.6), GOLD);
  cut(g, blob(-6.4, h - 9.4, 9.4, 12), INK); cut(g, blob(-6.4, h - 9.4, 8.2, 12), skin.lit); cut(g, blob(-5.8, h - 9.2, 5.6, 11), PAPER); cut(g, blob(-4.4, h - 9, 2.9, 9), INK); cut(g, [-12, h - 14.6, 0.6, h - 13, 0.4, h - 10.6, -11.6, h - 11.4], skin.shade);
  for (const [q, k] of [[-49, 0.66], [-32, 0.62], [-19, 0.62]]) drawRim(g, q, -3.6, k, t * 20, skin);
  box([-9, -6, 8, 1.6, -9, 1.6], GOLD); for (const q of [-5, -1]) cut(g, nick(q - 2, -4.6, q + 4, 1.4, 1.2), '#8a5a08');
  /* 연기 */
  for (let i = 0; i < 5; i++) { const q = (t * 2.2 + i / 5) % 1; g.globalAlpha = (1 - q) * 0.85; cut(g, blob(-15 - q * 46 - i, h - 33 - q * 15, 3.4 + q * 7, 8, i), i % 2 ? PAPER : '#d3cbb8'); }
  g.globalAlpha = 1; g.restore();
}

/* ---------- 카드 그림 ---------- */
Object.assign(ACTS, {
  pan: { tilt: -0.14, dx: -7, pose: { slosh: 1 }, front(g) { for (const [x, y, r] of [[6, -30, 1.7], [12.6, -25, 2], [16, -11, 1.5], [3, -34, 1.2]]) { cut(g, blob(x, y, r + 0.8, 7), WATER[2]); cut(g, blob(x - 0.3, y - 0.3, r, 7), WATER[0]); } gemAt(g, 'gold', 13.4, -17.6, 1.1); gemAt(g, 'gold', 15.4, 0.6, 1.14); gemAt(g, 'copper', 7, 5, 0.76); drawGlint(g, 18.4, -23, 4.4, PAPER); } },
  gun: { tilt: -0.05, dx: -12, pose: { load: 3 }, front(g) { bugAt(g, 'spider', 16.6, -24.4, 0.66, 2.6); bugAt(g, 'spider', 17, -2.6, 0.72, 3.3); for (const [x, y] of [[16.6, -24.4], [17, -3.4]]) { cut(g, nick(6, -17, x, y, 3.6), INK); cut(g, nick(6, -17, x, y, 2.2), GOLD); cut(g, star4(x, y, 5.4), PAPER); } for (const [r, col] of [[9, '#ff8a1e'], [6.4, GOLD], [3.4, PAPER]]) cut(g, star4(9.4, -17.6, r), col); } },
  wheel: { tilt: 0, dx: 0, pose: { roll: 0.3 }, back(g, s) { cut(g, halo(0, -3, 21, 9, 2, 20), s.lit); bugAt(g, 'spider', -16.6, -27, 0.7, 0.9); bugAt(g, 'spider', 16.8, -27.4, 0.7, 2.3); }, front(g, s) { for (const [x, y, a] of [[-15.6, 1, 0.2], [-0.4, 6, 0.6], [15.4, 1, 0.9]]) drawRim(g, x, y, 0.72, a, s); for (const [x, y] of [[-14.4, -17], [14.6, -17.4]]) drawGlint(g, x, y, 4, PAPER); } },
  harp: { tilt: -0.1, dx: -9, pose: { blow: 1 }, front(g) { bugAt(g, 'spider', 13, 1.6, 0.88, 2.9); for (const [x, y, k] of [[13, -13, 0.72], [18, -21, 0.52]]) { cut(g, ZED, INK, x + 0.9, y + 0.9, k); cut(g, ZED, PAPER, x, y, k); } drawNote(g, 6.6, -29, 0.86, 0.2, GOLD); drawNote(g, 16.6, -32, 0.6, -0.2, PAPER); } },
});
