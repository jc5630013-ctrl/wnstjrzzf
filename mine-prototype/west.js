/* 서부 테마 연장의 그림과 연출. 자라면 카우보이 모자를 쓴다.
   그림 규칙과 좌표는 art.js와 같고(발끝이 (0,0), 위가 -, 오른쪽을 본다), legend.js의 도구를 함께 쓴다 */

/* 고리 모양으로 늘어선 점들 */
const orbit = (x, y, r, n, t = 0) => Array.from({ length: n }, (_, i) => { const a = t + i / n * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const WOOD = ['#c98a4e', '#8a4f26', '#5c3015', '#3b1d0c'], HATS = ['#a8632a', '#7c4318', '#c98a4e', '#4a2610'], BONE = ['#fffaf0', '#efe2c4', '#c3ae86', '#7d6a48'], ROPE = ['#f0cf8e', '#c99a50', '#8f6426'];
/* 카우보이 모자의 조각들. (x, y)는 챙의 가운데, a는 기울기, k는 크기. 조각에 hat 표시가 있어서 가게에서 산 모자를 쓰면 이것은 벗는다 */
const hatOf = (x, y, k = 1, a = 0, cols = HATS, star = true) => {
  const at = p => turned(p, x, y, a, k), brim = [-12.4, -2.6, -10.4, 1.4, -5, 3.2, 5, 3.2, 10.4, 1.4, 12.4, -2.8, 8.4, -0.6, 5.4, -0.2, -5.4, -0.2, -8.4, -0.6], top = [-6.2, 0.4, -5.6, -7.6, -3.6, -10.8, -0.8, -9.2, 1.4, -9.3, 4, -11, 5.8, -7.6, 6.4, 0.4];
  return [{ p: at(top.map((v, i) => v - (i % 2 ? 0.8 : 0.4))), c: cols[2] }, { p: at(top), c: cols[0] }, { p: at([1.8, 0.4, 2, -9.2, 4, -11, 5.8, -7.6, 6.4, 0.4]), c: cols[1] }, { p: at([-6.1, -0.4, -5.9, -3.4, 6, -3.5, 6.3, -0.4]), c: cols[3] },
    { p: at(brim), c: cols[1] }, { p: at([-12.4, -2.6, -8.4, -0.6, -5.4, -0.2, 5.4, -0.2, 8.4, -0.6, 12.4, -2.8, 9.6, 0.4, 4.6, 1.5, -4.6, 1.5, -9.6, 0.4]), c: cols[2] },
    ...(star ? [{ p: at(orbit(0, 0, 1, 10, -Math.PI / 2).flatMap(([u, v], i) => { const r = i % 2 ? 1.1 : 2.6; return [u * r, -2 + v * r]; })), c: GOLD }] : [])].map(L => ({ ...L, hat: 1 }));
};
const COLT = {
  grip: [-1.6, -13.4, -2.2, -9.6, -3.5, -5.6, -2.8, -2.6, -0.2, 0, -10.8, 0, -11.4, -2.8, -10.4, -6.8, -8.9, -10.6, -9.3, -14.4],
  frame: [-9.4, -14.6, -9.4, -19.6, -7.6, -22.6, -4.6, -24, 8.6, -24, 8.6, -12.8, 3.4, -11.8, -1.4, -12.2, -8.6, -13],
  drum: [-5.4, -23.4, -4, -24.9, 6.6, -24.9, 8.2, -23.2, 8.2, -13.4, 6.6, -11.8, -4, -11.8, -5.4, -13.4],
  barrel: [8.2, -23.4, 27.6, -23.4, 27.6, -18.6, 8.2, -18.4], rod: [8.2, -18.8, 20.6, -19, 21.4, -17.6, 20.4, -16, 8.2, -15.8],
  sight: [23, -23, 24, -26.4, 26.4, -26.4, 26.6, -23], hammer: [-8.8, -19, -10.4, -22.2, -13.2, -24, -14, -26.4, -11.4, -26.6, -9.2, -24.8, -6.6, -22.6],
};
/* 별. 한 뿔을 밝은 면과 어두운 면 둘로 나눠 깎는다 */
const starOf = (x, y, R, r, a = -Math.PI / 2, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const b = a + i / n * Math.PI, q = i % 2 ? r : R; return [x + Math.cos(b) * q, y + Math.sin(b) * q]; });
const DOME = [-16.8, -23.2, -16.2, -25.8, -4.2, -26.4, -3, -23.6];
/* 천 띠를 두르지 않는 연장. 자란 모습은 live가 그린다 */
const BARE = [0, 4000, 0.01], plainOf = id => ({ sash: GOLD, neck: BARE, eye: TOOLS[id].eye, body: TOOLS[id].body, cuts: TOOLS[id].cuts, edge: [], more: [] });
/* 덩치가 큰 연장을 줄여서 다른 연장과 크기를 맞춘다. fit은 [크기 배수, 옆으로 옮기는 길이]다 */
const refit = id => {
  const T = TOOLS[id], [k, dx] = T.fit, live = T.live, at = p => typeof p[0] === 'number' ? p.map((v, i) => i % 2 ? v * k : v * k + dx) : p.map(at), part = L => ({ ...L, p: at(L.p), ...(L.x === undefined ? null : { x: L.x * k + dx }) });
  Object.assign(T, { body: at(T.body), cuts: at(T.cuts), eye: [T.eye[0] * k + dx, T.eye[1] * k, T.eye[2] * k], top: T.top * k });
  if (live) T.live = (s, o) => { const v = live(s, o); for (const w in v) v[w] = w === 'body' || w === 'cuts' ? at(v[w]) : v[w].map(part); return v; };
};
Object.assign(TOOLS, {
  /* 육혈포 */
  gun: { act: 'aim', eye: [0.4, -18.3, 4.5], top: -28, fit: [0.86, -4.6],
    body: [COLT.frame, COLT.barrel, COLT.rod, COLT.sight, COLT.hammer, halo(2.4, -9.6, 4.6, 4, 1.5, 12), COLT.grip],
    cuts: [nick(1.9, -12.4, 0.9, -7.4, 1.6)],
    live(s) {
      const g = s.form > 1, top3 = s.form > 2, m = metal(s), lo = s.shade || '#7d1a31', dk = s.dark || INK, lit = s.lit || '#f0a0ae';
      const drum = COLT.drum, hi = g ? m[0] : lit, mid = g ? m[1] : mix(s.col || '#c2284a', lit, 0.36), low = g ? m[2] : lo;
      return {
        front: [
          { p: COLT.grip, c: WOOD[1] }, { p: [-9.3, -14.4, -5.8, -14, -6.4, -10.4, -7.8, -6.4, -8.6, -2.6, -8.4, 0, -10.8, 0, -11.4, -2.8, -10.4, -6.8, -8.9, -10.6], c: WOOD[0] }, { p: [-1.6, -13.4, -2.2, -9.6, -3.5, -5.6, -2.8, -2.6, -0.2, 0, -4, 0, -5, -3, -5, -6.4, -3.8, -10, -3.6, -13.6], c: WOOD[2] },
          { p: blob(-6.4, -7.4, 1.4, 7), c: GOLD }, { p: [-11.6, -1.7, -1.2, -1.7, -0.2, 0, -11.2, 0], c: g ? m[2] : WOOD[3] },
          { p: [8.2, -23.4, 27.6, -23.4, 27.6, -21.8, 8.2, -21.8], c: lit }, { p: [8.2, -19.6, 27.6, -19.8, 27.6, -18.4, 8.2, -18.2], c: lo }, { p: block(25, -24, 28, -18, 0.4), c: g ? m[1] : lo }, { p: block(25, -24, 28, -22.2, 0.4), c: hi }, { p: block(27.2, -22.4, 28.2, -19.4, 0.3), c: dk },
          { p: drum, c: mid }, { p: [-4.6, -24.2, -4, -24.9, 6.6, -24.9, 8.2, -23.2, 8.2, -22, -5.4, -22.2, -5.4, -23.4], c: hi }, { p: [-5.4, -14.8, 8.2, -14.8, 8.2, -13.4, 6.6, -11.8, -4, -11.8, -5.4, -13.4], c: low },
          { p: [[5, -21.6, 5.8, -22.4, 8.2, -22.4, 8.2, -20.4, 5.8, -20.4], [5.6, -19, 6.4, -19.6, 8.2, -19.6, 8.2, -17.2, 6.4, -17.2, 5.6, -18], [5, -15.4, 5.8, -16.2, 8.2, -16.2, 8.2, -14.4, 5.8, -14.4]], c: dk },
          ...(top3 ? [{ p: [star4(16.4, -20.7, 1.6), star4(20.8, -20.7, 1.1), star4(12.2, -20.7, 1.1)], c: GOLD }] : []),
        ],
        top: g ? hatOf(-0.6, -23.6, top3 ? 1.02 : 0.94, -0.1, top3 ? ['#33363d', '#1d1f24', '#5a606b', GOLD] : HATS, !top3) : [],
      };
    } },
  /* 기관차 */
  pan: { act: 'bump', eye: [3.4, -13.2, 4.4], top: -30, fit: [0.86, -2.2],
    body: [block(-15, -24, -4.6, -7, 0.6), block(-5.4, -18.6, 13, -7, 1.6), [15, -8, 24.6, 0, 11.8, 0, 12.4, -8]], cuts: [],
    live(s) {
      const g = s.form > 1, m = metal(s), t = beatOf(s), dk = s.dark || INK, lit = s.lit || '#f6b27a', lo = s.shade || '#8a3c10', deep = s.deep || '#5a2608', a = t * 5;
      const wheel = (x, y, r) => [{ p: blob(x, y, r + 0.6, 12), c: dk }, { p: blob(x, y, r - 0.7, 12), c: g ? m[1] : lo }, { p: [0, 1, 2].map(n => strip([x - Math.cos(a + n * 1.047) * (r - 1), y - Math.sin(a + n * 1.047) * (r - 1), x + Math.cos(a + n * 1.047) * (r - 1), y + Math.sin(a + n * 1.047) * (r - 1)], 1.1)), c: dk }, { p: blob(x, y, 1.3, 7), c: GOLD }];
      const puff = [0, 1, 2, 3].map(i => { const q = (t * 0.5 + i / 4) % 1; return blob(14.2 - q * (s.trail || 17), -31 - q * (s.puff ?? 11), 1.8 + q * 4.6, 8, i); });
      return {
        back: s.still ? [] : [{ p: puff, c: '#d9d2c4', air: true }, { p: puff.map(p => p.map((v, i) => i % 2 ? v - 0.8 : v - 0.6)), c: '#fbf6ea', air: true }],
        front: [
          { p: block(-15, -8.8, 16.4, -5.8, 0.5), c: deep }, { p: block(-12.6, -20.8, -7.2, -14.6, 0.5), c: dk }, { p: block(-12, -20.2, -7.8, -15.2, 0.4), c: GOLD }, { p: [-12, -20.2, -9.4, -20.2, -11, -15.2, -12, -15.2], c: '#fff0a8' },
          { p: DOME, c: g ? m[2] : deep }, { p: [-16.8, -23.9, -16.2, -25.8, -4.2, -26.4, -3, -24.3], c: g ? m[1] : lo },
          { p: [-4.6, -18.6, 12.4, -18.6, 13, -17, -5.4, -17], c: lit }, { p: [block(-3.6, -18.8, -1.9, -7.2), block(8.2, -18.8, 9.9, -7.2)], c: g ? m[1] : GOLD }, { p: [-1.6, -18.6, -1.2, -21.4, 0.6, -22.8, 3, -22.8, 4.6, -21.4, 5, -18.6], c: g ? m[1] : GOLD }, { p: [2, -22.8, 3, -22.8, 4.6, -21.4, 5, -18.6, 2.6, -18.6], c: g ? m[2] : '#c47c0c' },
          { p: block(12, -19.6, 16.6, -6.4, 0.8), c: dk }, { p: block(12, -19.6, 13.4, -6.4, 0.5), c: '#4a5058' },
          { p: [12.2, -19.4, 12.2, -22.6, 8.6, -28.4, 19.4, -28.4, 15.8, -22.6, 15.8, -19.4], c: dk }, { p: [12.2, -19.4, 12.2, -22.6, 8.6, -28.4, 11.4, -28.4, 13.4, -22.6, 13.4, -19.4], c: '#4a5058' }, { p: block(7.8, -30, 20.2, -27.8, 0.6), c: g ? m[1] : lo }, { p: block(7.8, -30, 20.2, -29, 0.4), c: g ? m[0] : lit },
          { p: block(16.6, -18.6, 20.6, -13.4, 0.6), c: g ? m[2] : deep }, { p: blob(20, -16, 2.5, 9), c: GOLD }, { p: blob(20.2, -16.2, 1.4, 8), c: '#fff6d0' },
          { p: [16, -7.2, 18.4, -5.2, 17.4, -0.6, 14.4, -0.6], c: lit }, { p: [nick(17.4, -6.4, 15.8, 0.2, 1.1), nick(19.8, -4.4, 18.6, 0.2, 1.1), nick(22, -2.6, 21.4, 0.2, 1)], c: deep }, { p: [12, -1.4, 24.8, -1.4, 25.4, 0, 11.6, 0], c: g ? m[1] : dk },
          ...wheel(-9.4, -4.6, 4.8), ...wheel(1.2, -4.6, 4.8), ...wheel(9.8, -3, 3.1),
          { p: strip([-9.4 + Math.cos(a) * 2.2, -4.6 + Math.sin(a) * 2.2, 1.2 + Math.cos(a) * 2.2, -4.6 + Math.sin(a) * 2.2], 1.7), c: g ? m[0] : '#f0d79e' },
        ],
      };
    } },
  /* 보안관 별 */
  wheel: { act: 'bump', eye: [0, -14, 4.6], top: -30, fit: [0.94, 0],
    body: [starOf(0, -14, 15.2, 7.4).flat(), ...starOf(0, -14, 15, 7).filter((_, i) => !(i % 2)).map(([x, y]) => blob(x, y, 2.7, 9))], cuts: [],
    live(s) {
      const g = s.form > 1, top3 = s.form > 2, m = metal(s), R = 13.6, r = 6.2, pts = starOf(0, -14, R, r), lit = s.lit || '#9fc0ff', col = s.col || '#2f64c8', lo = s.shade || '#1d3f8c', deep = s.deep || '#142c62', rim = top3 ? GILT : g ? STEEL : [GOLD, '#e0a010', '#a86a08'];
      const face = pts.map(([x, y], i) => { const [u, v] = pts[(i + 1) % 10], mx = (x + u) / 2, my = (y + v) / 2 + 14, d = -mx * 0.75 - my; return { p: [0, -14, x, y, u, v], c: d > 5 ? mix(lit, PAPER, 0.25) : d > 0.5 ? lit : d > -5 ? col : lo }; });
      return {
        front: [{ p: starOf(0, -14, 15.4, 7.6).flat(), c: rim[1] }, { p: starOf(-0.5, -14.7, 15, 7.3).flat(), c: rim[0] }, { p: starOf(0.5, -13.6, 14.6, 7.2).flat(), c: rim[2] }, ...face,
          { p: starOf(0, -14, 15.1, 7).filter((_, i) => !(i % 2)).map(([x, y]) => blob(x, y, 2.6, 9)), c: rim[1] }, { p: starOf(-0.5, -14.6, 15.1, 7).filter((_, i) => !(i % 2)).map(([x, y]) => blob(x, y, 1.6, 8)), c: rim[0] },
          { p: blob(0, -14, 7, 14), c: rim[2] }, { p: blob(-0.3, -14.3, 6.5, 14), c: rim[0] }, { p: blob(0, -14, 5.8, 14), c: deep }],
        top: g ? hatOf(-1.4, -25.2, 0.86, -0.16, top3 ? ['#33363d', '#1d1f24', '#5a606b', GOLD] : HATS, false) : [],
      };
    } },
  /* 현상 수배지. 게시판에 단검으로 꽂혀 있고, 제 얼굴이 걸려 있다 */
  harp: { act: 'wave', eye: [-0.2, -15, 4.9], top: -38, fit: [0.88, 0],
    body: [[-2.6, 0, 5, 0, 4.6, -2, 2.6, -3.4, 2.6, -8, -2.6, -8, -2.4, -3], [-12.4, -5.4, -12.8, -18, -12.4, -31, 0, -31.8, 12.6, -31, 12.9, -18, 12.4, -5.2, 0, -4.6]], cuts: [],
    live(s) {
      const g = s.form > 1, m = metal(s), v = Math.sin((s.t || 0) * 3) * 0.5, ink = '#5a1a12',
        paper = [-10, -29.4, -5, -30, 0.4, -29.4, 5.6, -30, 10, -29.2, 10.4, -21, 9.8, -14, 10.4 + v, -9.6, 7.4 + v, -6.6 + v * 0.4, 3.4, -6.9, -0.4, -5.8, -4.6, -6.8, -9.8, -6, -10.4, -13, -9.8, -21];
      const say = (x, y, k) => [strip([x + 3.4 * k, y, x + 2.2 * k, y + 2.4 * k, x, y + 4 * k], 1.5 * k), strip([x + 3.4 * k, y + 0.4 * k, x + 4.6 * k, y + 2.6 * k, x + 6.8 * k, y + 4 * k], 1.5 * k), block(x - 0.4 * k, y + 4.9 * k, x + 7.2 * k, y + 6.3 * k), block(x + 2.7 * k, y + 5.6 * k, x + 4.1 * k, y + 8.8 * k),
        block(x + 9 * k, y - 0.4 * k, x + 10.4 * k, y + 7.8 * k), block(x + 12.4 * k, y - 0.4 * k, x + 13.8 * k, y + 7.8 * k), block(x + 9.4 * k, y + 2.8 * k, x + 13.4 * k, y + 4.1 * k), block(x + 9.4 * k, y + 6.5 * k, x + 13.4 * k, y + 7.8 * k), block(x + 14.9 * k, y - 0.2 * k, x + 16.2 * k, y + 8.2 * k), block(x + 15.4 * k, y + 3.4 * k, x + 18.2 * k, y + 4.7 * k), block(x + 17.6 * k, y - 0.8 * k, x + 18.9 * k, y + 8.8 * k)];
      return { front: [
        { p: [nick(-12, -18.4, 12.4, -18.2, 0.8)], c: s.deep || INK }, { p: paper.map((q, i) => i % 2 ? q + 1 : q + 0.8), c: s.deep || INK }, { p: paper, c: g ? '#f6e4b4' : BONE[1] }, { p: [5.6, -30, 10, -29.2, 10.4, -21, 9.8, -14, 10.4 + v, -9.6, 7.4 + v, -6.6 + v * 0.4, 5, -6.8, 7.6, -14, 6.8, -22], c: BONE[2] },
        { p: [10.4 + v, -9.6, 7.4 + v, -6.6 + v * 0.4, 6.6, -9.8], c: BONE[0] }, { p: s.flip ? say(-6.1, -28, 0.76).map(q => q.map((v, i) => i % 2 ? v : -v)) : say(-8.3, -28, 0.76), c: ink },   /* 왼쪽을 보느라 뒤집어 그릴 때도 글자는 바로 읽힌다 */
        { p: blob(-6.2, -8.8, 1.7, 8), c: '#a86a08' }, { p: blob(-6.4, -9, 1.1, 7), c: GOLD }, { p: [block(-3.4, -9.6, 5.4, -8, 0.3)], c: ink }, { p: [blob(7.6, -19.6, 1, 6), blob(-7.8, -13.4, 0.9, 6)], c: INK }],
        top: [{ p: [8.2, -28.8, 10.8, -28.2, 8.2, -24], c: STEEL[1], air: true }, { p: [9.8, -28.4, 10.8, -28.2, 8.2, -24], c: STEEL[2], air: true }, { p: [6.9, -30.2, 12.1, -29.2, 11.8, -27.8, 6.8, -28.6], c: g ? m[1] : GOLD, air: true }, { p: [8.7, -29.7, 11, -29.3, 13.2, -35.6, 10.9, -36.3], c: WOOD[1], air: true }, { p: [8.7, -29.7, 9.6, -29.5, 11.9, -36, 10.9, -36.3], c: WOOD[0], air: true },
          ...(g ? hatOf(-6.4, -30.6, 0.62, -0.26, s.form > 2 ? ['#33363d', '#1d1f24', '#5a606b', GOLD] : HATS, false) : [])] };
    } },
});
for (const id of ['pan', 'gun', 'wheel', 'harp']) { refit(id); TOOLS[id].body = TOOLS[id].body.map(wind); GROWN[id] = plainOf(id); }

/* 총구와 포구의 자리. 쏘는 연장이 겨눈 쪽으로 기울면 함께 돈다 */
const MUZZLE = { gun: [19.6, -18.1] };

/* ---------- 테마의 표시 ---------- 서부는 별을 단 카우보이 모자 */
EMBLEM.west = g => {
  const brim = [-10.6, 0.4, -8.6, 4.6, -3.6, 6.6, 3.6, 6.6, 8.6, 4.6, 10.6, 0.2, 7.4, 2, 5, 2.4, -5, 2.4, -7.4, 2.2], top = [-5.8, 3.4, -5.2, -5.2, -3.4, -8.2, -1, -6.8, 1.2, -6.9, 3.6, -8.4, 5.4, -5.2, 6, 3.4];
  cut(g, big(brim, 1.1), PAPER, 0, -0.2); cut(g, big(top, 1.16), PAPER, 0, 0.6);
  cut(g, top, '#a8632a'); cut(g, [1.6, 3.4, 1.8, -6.6, 3.6, -8.4, 5.4, -5.2, 6, 3.4], '#7c4318'); cut(g, brim, '#8f5120'); cut(g, [-10.6, 0.4, -7.4, 2.2, -5, 2.4, 5, 2.4, 7.4, 2, 10.6, 0.2, 8, 3.4, 4, 4.2, -4, 4.2, -8, 3.4], '#c07a38');
  cut(g, [-5.7, 2.6, -5.5, -0.4, 5.7, -0.5, 5.9, 2.6], '#4a2610'); cut(g, orbit(0, 1, 1, 10, -Math.PI / 2).flatMap(([x, y], i) => { const r = i % 2 ? 1.5 : 3.4; return [x * r, 1 + (y - 1) * r]; }), GOLD);
};

/* ---------- 스킬 연출 ---------- */
const STEAM = ['#fbf6ea', '#d9d2c4', '#a9a294'], TRACK = ['#8a5a30', '#4a2c14', '#c9d3d8'];
/* 작은 마차 바퀴. (x, y)는 가운데, k는 크기(1이면 반지름 8), a는 구른 각도 */
function drawRim(g, x, y, k, a, skin) {
  cut(g, halo(0, 0, 8.7, 8.7, 3.4, 12), skin.dark || INK, x, y, k); cut(g, blob(0, 0, 3.4, 8), skin.dark || INK, x, y, k);
  for (let n = 0; n < 3; n++) { const c = Math.cos(a + n * 1.047) * 7, s = Math.sin(a + n * 1.047) * 7; cut(g, strip([-c, -s, c, s], 2), skin.col, x, y, k); }
  cut(g, halo(0, 0, 8, 8, 2.3, 12), skin.lit, x, y, k); cut(g, halo(0, 0, 8, 8, 2.3, 7, -0.6, 2.1), skin.col, x, y, k); cut(g, blob(0, 0, 2.4, 8), GOLD, x, y, k);
}
/* 둘러선 별들이 바닥에 남기는 자국. q는 세워진 정도 */
function drawFortFoot(g, x, y, r, q, skin) {
  const k = r * (0.5 + q * 0.5);
  g.globalAlpha = 0.18 * q; cut(g, blob(x, y, k, 20, 0.1, SQUASH), skin.lit); g.globalAlpha = 0.9 * q; cut(g, halo(x, y, k, k * SQUASH, 2.8, 24), skin.deep || INK); cut(g, halo(x, y, k - 0.8, (k - 0.8) * SQUASH, 1.1, 24), skin.lit); g.globalAlpha = 1;
}
/* 둘러선 별 하나하나의 자리 [x, y, 크기, 돈 각도]. 연장과 몬스터 사이에 앞뒤 차례대로 세운다 */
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
/* 보안관 별 하나. 박차처럼 돌면서 구른다. (x, y)는 가운데, k는 크기(1이면 반지름 9), a는 돈 각도 */
function drawStarlet(g, x, y, k, a, skin) {
  const pts = (R, r) => Array.from({ length: 10 }, (_, i) => { const w = a + i / 5 * Math.PI, q = i % 2 ? r : R; return [Math.cos(w) * q, Math.sin(w) * q]; }).flat();
  cut(g, pts(11, 5.8), skin.dark || INK, x, y, k); for (let i = 0; i < 5; i++) cut(g, blob(Math.cos(a + i * 1.2566) * 9, Math.sin(a + i * 1.2566) * 9, 2.2, 7), GOLD, x, y, k);
  cut(g, pts(9.4, 4.6), GOLD, x, y, k); cut(g, pts(6.4, 3.3), skin.col, x, y, k); cut(g, blob(-0.6, -0.8, 1.9, 7), skin.lit, x, y, k);
}
/* 굴을 가로질러 구르는 커다란 별. 보안관 별의 몸을 그대로 키운 것이라 눈이 없다. R은 반지름, a는 구른 각도 */
function drawRoller(g, x, y, R, a, skin) {
  const k = R / 15; cut(g, blob(x + 4, y + R * 0.62, R * 0.96, 16, 0.2, 0.34), 'rgba(15,17,20,.34)');
  g.save(); g.translate(x, y - R * 0.3); g.rotate(a); g.scale(k, k); g.translate(0, 13.2); drawTool(g, 'wheel', { ...skin, form: 1, still: true }); cut(g, blob(0, -13.2, 4.7, 9), GOLD); cut(g, blob(-0.8, -14, 2.6, 7), '#fff0a8'); g.restore();
}
/* 현상 수배 전단. (x, y)는 가운데, a는 기울기. 다른 연장을 부를 때와 몬스터를 묶을 때 날아간다 */
const BILL = [-4.6, -6, 0, -6.5, 4.7, -5.8, 4.4, 0, 4.8, 5.8, 1.4, 5.2, -1.6, 6.2, -4.8, 5.6, -4.4, 0];
function drawBill(g, x, y, k, a) {
  cut(g, turned(BILL, x + 0.9, y + 1.1, a, k), 'rgba(15,17,20,.4)'); cut(g, turned(BILL, x, y, a, k), BONE[1]); cut(g, turned([1.8, -6.1, 4.7, -5.8, 4.4, 0, 4.8, 5.8, 2.4, 5.4, 2.8, 0], x, y, a, k), BONE[2]);
  cut(g, turned(block(-3.2, -4.8, 3, -3.4, 0.3), x, y, a, k), '#5a1a12'); cut(g, turned(blob(0, 0.2, 2.5, 8), x, y, a, k), '#5a1a12'); cut(g, turned(blob(0.4, 0, 1, 6), x, y, a, k), BONE[1]); cut(g, turned(block(-2.4, 3.6, 2.4, 4.6, 0.2), x, y, a, k), GOLD);
}
/* 던진 단검. 오른쪽을 겨눈다 */
function drawKnife(g, a = 0, k = 1) {
  g.save(); g.rotate(a); g.scale(k, k); cut(g, nick(-6, 0, -15, 0, 1.8), PAPER); cut(g, [7.4, 0, 1.4, -2.1, -0.6, -2, -0.6, 2, 1.4, 2.1], INK, 0.4, 0.5); cut(g, [7.4, 0, 1.4, -1.8, -0.6, -1.7, -0.6, 0], STEEL[0]); cut(g, [7.4, 0, 1.4, 1.8, -0.6, 1.7, -0.6, 0], STEEL[1]); cut(g, block(-1.5, -3, 0, 3, 0.4), GOLD); cut(g, block(-6, -1.1, -1.4, 1.1, 0.5), WOOD[1]); g.restore();
}
/* 밧줄에 묶인 몬스터. (x, y)는 몸의 가운데, r은 몸 크기, t는 시각. tight이면 맞아도 안 풀려서 밧줄이 세 겹이고 별이 달린다 */
function drawBind(g, x, y, r, t, tight) {
  const w = r * 1.18 + 1.4, n = tight ? 3 : 2, v = Math.sin(t * 9) * 0.5;
  for (let i = 0; i < n; i++) {
    const b = y + (i - (n - 1) / 2) * r * 0.66 - 1, p = [x - w, b - 1 + v, x - w * 0.52, b + r * 0.26, x, b + r * 0.34, x + w * 0.52, b + r * 0.26, x + w, b - 1 - v];
    cut(g, strip(p, 3.7), INK); cut(g, strip(p, 2.3), ROPE[1]); for (const q of [-0.62, -0.2, 0.24, 0.66]) cut(g, nick(x + w * q - 0.9, b + r * 0.34 * (1 - q * q) + 1.3, x + w * q + 0.9, b + r * 0.34 * (1 - q * q) - 1.3, 1), ROPE[0]);
  }
  const X = x + w * 0.3, Y = y + r * 0.2; cut(g, strip([X, Y, X + 4.4, Y + 4.6 + v], 2.6), INK); cut(g, strip([X, Y, X + 4.4, Y + 4.6 + v], 1.4), ROPE[0]); cut(g, blob(X, Y, 2.9, 8), INK); cut(g, blob(X, Y, 2, 8), tight ? GOLD : ROPE[0]);
}

/* ---------- 카드 그림 ---------- */
Object.assign(ACTS, {
  pan: { tilt: -0.05, dx: -3, front(g) { for (const [x, y, r] of [[-15, 1.4, 1], [15.6, -1.4, 0.92]]) gemAt(g, 'gold', x, y, r); gemAt(g, 'copper', 9.6, 5.4, 0.74); gemAt(g, 'gold', -9, -26.6, 0.8); drawGlint(g, 19.6, -10, 4.4, PAPER); gusts(g, [[-13, -11, -23, -11, 2.6], [-13, -5, -21, -5, 2.2]]); } },
  gun: { tilt: -0.05, dx: -8, front(g) { bugAt(g, 'spider', 16.6, -27, 0.66, 2.6); bugAt(g, 'spider', 17, -1.6, 0.72, 3.3); for (const [x, y] of [[16.6, -27], [17, -2.4]]) { cut(g, nick(11, -18, x, y, 3.6), INK); cut(g, nick(11, -18, x, y, 2.2), GOLD); } for (const [r, col] of [[8.6, '#ff8a1e'], [6.2, GOLD], [3.4, PAPER]]) cut(g, flareOf(14.6 + r * 0.24, -18.4, r, 6, 0.44, 0), col); } },
  wheel: { tilt: 0, dx: 0, back(g, s) { cut(g, halo(0, -3, 21, 9, 2, 20), s.lit); bugAt(g, 'spider', -16.6, -27, 0.7, 0.9); bugAt(g, 'spider', 16.8, -27.4, 0.7, 2.3); }, front(g, s) { for (const [x, y, a] of [[-15.6, 1, 0.2], [-0.4, 6.4, 0.9], [15.4, 1, 0.6]]) drawStarlet(g, x, y, 0.66, a, s); for (const [x, y] of [[-14.4, -17], [14.6, -17.4]]) drawGlint(g, x, y, 4, PAPER); } },
  harp: { tilt: -0.1, dx: -9, front(g) { bugAt(g, 'spider', 12.4, 1.2, 1, 2.9); drawBind(g, 12.4, 0.2, 7.4, 0, false); drawBill(g, 9.4, -26.4, 0.92, 0.3); drawBill(g, 18, -17.6, 0.74, -0.24); } },
});
