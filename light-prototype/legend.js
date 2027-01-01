/* 신성과 판타지 테마 연장의 그림. 그림 규칙과 좌표는 art.js와 같다(발끝이 (0,0), 위가 -, 오른쪽을 본다).
   조선 연장은 몸이 한 색이지만, 이쪽은 날개와 후광과 뿔처럼 다른 색 조각이 앞뒤로 붙는다. 조각 적는 법은 art.js의 bodyOf에 있다.
   대천사와 대악마는 발이 없어 떠다닌다(float). 자랄수록 날개가 늘고, 알에서는 용이 깨어난다 */
'use strict';
const big = (p, k) => p.map(v => v * k);
/* 점들을 a만큼 돌리고 k배 해서 (x, y)로 옮긴다. m이 -1이면 좌우를 뒤집는다 */
const turned = (p, x, y, a = 0, k = 1, m = 1) => { const c = Math.cos(a), s = Math.sin(a), q = []; for (let i = 0; i < p.length; i += 2) q.push(x + m * (p[i] * c - p[i + 1] * s) * k, y + (p[i] * s + p[i + 1] * c) * k); return q; };
/* 납작한 고리 */
const halo = (x, y, rx, ry, w, n = 14, from = 0, to = Math.PI * 2) => { const p = []; for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n; p.push(x + Math.cos(a) * rx, y + Math.sin(a) * ry); } return strip(p, w); };
const star4 = (x, y, r) => [x, y - r * 1.6, x + r, y, x, y + r * 1.6, x - r, y];
const beatOf = s => s.t ?? 0.4;
const metal = s => s.form > 2 ? GILT : STEEL;

/* 깃털 날개. list는 [기운 정도, 크기, 붙는 자리 x, y]. 자라면 깃 끝이 칼날이 된다 */
const WING = [0, 1, 5, -4.4, 12, -7, 19, -6.2, 23.4, -3, 18.6, -1.6, 20.4, 1.2, 14.8, 1.4, 16, 4.6, 10.4, 3.9, 10.8, 7, 5, 5.4, 0.4, 5];
const COVER = [0, 1, 5, -4.4, 12, -7, 16, -6.7, 13.4, -3.4, 10.6, -1.6, 8, 0.6, 5, 1.2, 0.4, 3.4];
const BLADES = [[17, -6.5, 19, -6.2, 23.4, -3, 18.6, -1.6, 16.4, -3.6], [17.4, -1, 20.4, 1.2, 14.8, 1.4, 13.6, -0.6], [13.4, 1.6, 16, 4.6, 10.4, 3.9, 10.2, 2]];
const feathers = (s, list) => {
  const f = Math.sin(beatOf(s) * 5) * 0.1, k = s.flip ? -1 : 1, out = [];
  for (const [a, z, x, y] of list) for (const m of [-1, 1]) {
    const far2 = m * k > 0, put = p => turned(p, m * x, y, a + f, z, m);
    out.push({ p: put(WING), c: far2 ? '#f3e8cb' : '#fff8e6', lit: '#ffffff', shade: '#cfc09a', x: 13 });
    if (s.form > 1) out.push({ p: BLADES.map(put), c: metal(s)[far2 ? 2 : 1] });
    out.push({ p: put(COVER), c: far2 ? '#e0a81c' : GOLD });
  }
  return out;
};
/* 박쥐 날개 */
const HIDE = [0, 0, 5, -9.6, 9.4, -14.4, 19.6, -13.4, 24, -8.4, 20, -6.8, 19, -0.6, 14, -3, 11.4, 2.6, 7.4, -0.8, 3, 3.2, 0, 4];
const RIBS = [nick(9.4, -14, 19, -1.4, 1.1), nick(9.4, -14, 11.4, 1.6, 1.1), nick(9.4, -14, 23.2, -8.6, 1.1)];
const CLAW = [[7.6, -12.6, 9.4, -14.4, 11.8, -14.2, 9.2, -20.6], [21.6, -11, 24, -8.4, 20, -6.8, 27.4, -4.6]];
const leather = (s, x, y, z, a, col, rib) => {
  const f = Math.sin(beatOf(s) * 5) * 0.12, out = [];
  for (const m of [-1, 1]) {
    const put = p => turned(p, m * x, y, a + f, z, m);
    if (s.form > 1) out.push({ p: CLAW.map(put), c: metal(s)[m * (s.flip ? -1 : 1) > 0 ? 2 : 1] });
    out.push({ p: put(HIDE), c: col, x: 12 }, { p: RIBS.map(put), c: rib });
  }
  return out;
};
/* 작은 불꽃 */
const TONGUE = [-3.4, 1.2, -4.4, -2.2, -3.4, -6.4, -1.8, -4, -0.5, -9.6, 1.5, -5, 3, -7.2, 4.2, -2.6, 3.4, 1.2, 0.2, 3];
const ember = (x, y, k, t) => { const v = Math.sin(t * 9) * 0.7, p = TONGUE.map((n, i) => i % 2 && n < -3 ? n + v : n); return [{ p: turned(p, x, y, 0, k), c: RED, air: true }, { p: turned(p, x + 0.1 * k, y + 0.6 * k, 0, k * 0.6), c: GOLD, air: true }, { p: turned(p, x + 0.1 * k, y + 0.9 * k, 0, k * 0.28), c: PAPER, air: true }]; };

const DROP = [-5.6, -26, -3.2, -29.6, 3.2, -29.8, 6, -26, 6.8, -19.4, 5, -12, 1.8, -5.8, 0.2, -1.8, -1.6, -5.8, -4.8, -12, -6.6, -19.4];
const FIEND = [-6.8, -23.6, -4, -27.6, 0, -26, 4.2, -27.8, 7.2, -23.6, 7.6, -17, 5.2, -10.4, 2, -5.4, 0.2, -1, -1.8, -5.4, -5, -10.4, -7.2, -17];
/* 알. 위가 뾰족하고 아래가 볼록하다. ragged는 깨진 구멍이고, CUP은 뚜껑이 날아간 아래쪽 껍데기다 */
const SHELL = [-4.8, -2, 5, -2, 8.8, -5.2, 10.2, -10.4, 9.6, -16, 7.2, -21.6, 3.8, -26, 0.4, -27.8, -3.2, -26.2, -6.9, -21.8, -9.4, -16.2, -10, -10.4, -8.6, -5.2];
const CUP = [-4.8, -2, 5, -2, 8.8, -5.2, 10.2, -10.4, 9.8, -14.6, 7.4, -11.6, 5.2, -15.4, 2.6, -11.4, 0, -14.6, -2.8, -11.2, -5.2, -15, -7.4, -11.8, -9.6, -14.8, -10, -10.4, -8.6, -5.2];
const ragged = (x, y, far1, near1, n = 14) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.2, r = i % 2 ? near1 : far1 * WOB[i * 5 % 12]; p.push(x + Math.cos(a) * r, y + Math.sin(a) * r); } return p; };
const CRACKS = [strip([3.4, -20, 1.6, -22.4, 3.2, -24.8], 1.1), strip([-5.8, -16.4, -7.4, -14.4, -9.2, -15.2], 1), strip([5.4, -9.4, 7.6, -8.6, 7.8, -6], 1)];
const scale4 = (x, y) => [x - 2, y - 1, x - 1.2, y - 1.2, x, y + 0.6, x + 1.2, y - 1.2, x + 2, y - 1, x + 1.3, y + 0.8, x, y + 1.9, x - 1.3, y + 0.8];
const SCALES = [scale4(-4.6, -6), scale4(0.3, -5)];
const HOOK = strip([0, -12.6, -5.6, -14.4, -8.6, -19.6, -7.4, -26, -1.8, -30, 5, -29, 8.8, -24, 7.4, -19, 3.4, -18], 3);
const HELM = [-8.4, -3.4, -9.4, -13, -8, -20, -3.2, -24.4, 3.6, -24.6, 8.6, -20.4, 10.2, -13, 9, -3.2, 1, -1.6];
const PAGE = [-2.6, -3.4, 2.6, -3.4, 2.6, 3.4, -2.6, 3.4];

/* 알에서 나온 용. 옆모습이고 오른쪽을 본다. 몸은 역할 색, 배는 상아색이다. 날개는 어깨에서 퍼덕이고 입은 gape만큼 벌어진다 */
const SAIL = [0, 1.4, -0.6, -6, -3.4, -14, -9.8, -19.6, -20.6, -20.4, -17.6, -15.2, -20.4, -11, -14.4, -9.6, -14.6, -4.4, -8.8, -4.4, -6.4, 0.4];
const BONES = [nick(-9.4, -19.2, -17.2, -11.4, 1.3), nick(-9.4, -19.2, -12.8, -5.4, 1.3), nick(-9.4, -19.2, -6, -1.4, 1.4)];
function dragon(s, wide) {
  const t = beatOf(s), z = 0.94 * wide, w = Math.sin(t * 13), f = 0.42 + w * 0.5, o = (s.gape || 0) * 2.6, g = s.form > 1, horn = g ? metal(s)[1] : '#efe2bd', put = p => big(p, z), y = -10, sw = Math.sin(t * 5) * 1.6;
  const sail = (x, a, k) => p => put(turned(p, x, y - 4.6, a, k)), near = sail(-1.4, f * 0.9 - 0.3, 1), far1 = sail(2.6, f * 0.9 - 0.02, 0.9), bone = s.form > 2 ? GILT[2] : '#7a2c08';
  return {
    eye: put([11.2, y - 9.6]).concat(3.7 * z), dark: 16.5,
    whole: [[10.6, y - 4.6, 10.2, y + 0.4, 6.4, y + 4.8, 0.6, y + 6.4, -5.2, y + 5, -9.6, y + 1.8, -9, y - 1.8, -4.4, y - 4.6, 2, y - 6, 6.4, y - 8.4], strip([-7.6, y + 0.6, -13, y + 2.8 + sw * 0.3, -17.8, y + 1.2 + sw * 0.7, -20.8, y - 3.4 + sw], 3.4),
      [6.6, y - 4, 5.4, y - 9.8, 7, y - 14.2, 11.4, y - 16, 15.4, y - 14, 20.6, y - 10.8, 22, y - 8.2, 20.4, y - 6.4, 14, y - 5.8, 10.6, y - 3.4]].map(put),
    cuts: [[19.6, y - 9.6, 20.8, y - 9, 19.8, y - 8.4], [6.4, y - 3, 8.2, y - 4.6, 7, y - 1.4]].map(put),
    back: [{ p: far1(SAIL), c: '#8f3c10', shade: '#8f3c10', lit: '#c76a34', x: 99 }, { p: put([-19.6, y - 2.4 + sw, -24.4, y - 4 + sw, -22.6, y - 9.6 + sw, -18, y - 5.4 + sw]), c: horn },
      { p: [[-1.6, y + 4.4, -2.6, y + 9.4, 0.6, y + 8.2, 2.4, y + 9.8, 3, y + 5], [5, y + 3.4, 5, y + 8.4, 7.6, y + 7, 9.6, y + 8, 8.6, y + 2.6]].map(put), c: '#b4541c', x: 6 },
      { p: put([10.4, y - 6.4, 19.4, y - 6.6 + o * 0.7, 18, y - 4 + o, 13.4, y - 3 + o * 0.8, 10, y - 3]), c: '#b4541c' }],
    front: [{ p: put([10.4, y - 3, 9.6, y + 0.8, 6, y + 4.6, 0.8, y + 6, -3.4, y + 5.2, 1, y + 2.6, 5.4, y - 0.8, 7.6, y - 4]), c: '#ffe2a6' }, { p: [[1.6, y + 5.6, 1.4, y + 2.4, 2.4, y + 5.6], [5.4, y + 4.4, 4.2, y + 0.4, 6.4, y + 3.6], [8.6, y + 1.4, 6.6, y - 1.8, 9.4, y + 0.2]].map(put), c: '#d99a4e' },
      ...(o > 0.6 ? [{ p: [[13.8, y - 6, 15.2, y - 6.1, 14.6, y - 4], [17.4, y - 6.4, 19, y - 6.5, 18.2, y - 4.2]].map(put), c: PAPER }] : [])],
    top: [{ p: put([8, y - 14.6, 6.2, y - 18.2, 1.2, y - 21, 3.8, y - 15.4, 6, y - 12]), c: horn, x: 99 }, { p: [[4.4, y - 8.6, 0.8, y - 11.6, 2.4, y - 6], [-0.6, y - 5.4, -4, y - 8, -3.6, y - 4.4], [-5.8, y - 3.8, -9.6, y - 5.4, -8.6, y - 1.8]].map(put), c: horn },
      ...(s.form > 1 ? [{ p: near([-9.8, -19.6, -8, -21.6, -10.4, -26.4, -12.4, -20.2]), c: metal(s)[1] }] : []), { p: near(SAIL), c: '#c9601f', lit: '#f0a467', shade: '#a2480f', x: -4 }, { p: BONES.map(near), c: bone }],
  };
}

Object.assign(TOOLS, {
  /* 대천사. 후광과 깃털 날개. 처음에는 날개가 넷이고 자라면 여섯이 된다 */
  angel: { act: 'bump', float: true, eye: [0.3, -18.8, 3.9], top: -31,
    body: [big(DROP, 0.86)], cuts: [nick(0, -9, 0, -3.4, 1)],
    live(s) {
      const g = s.form > 1, z = g ? 0.97 : 0.86, y = -31 * z / 0.86 - (g ? 0.6 : 0), rays = [];
      if (s.form > 2) for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) / 9 * Math.PI, r = i % 2 ? 11 : 14.4, c = Math.cos(a), k = Math.sin(a); rays.push([c * 6 - k * 1.5, y + 1 + k * 4 + c * 1.5, c * r, y + 1 + k * r * 0.82, c * 6 + k * 1.5, y + 1 + k * 4 - c * 1.5]); }
      return {
        back: [...(rays.length ? [{ p: rays, c: '#ffe58c', air: true }] : []), ...feathers(s, g ? [[0.62, 0.62, 3, -13], [-0.7, 0.9, 3.2, -21.6], [-0.06, 0.8, 3.4, -17.6]] : [[0.46, 0.56, 2.8, -11.8], [-0.5, 0.76, 3, -17.6]])],
        front: [{ p: big([-5.6, -15, 5.8, -15.2, 5, -12, -4.8, -12], z), c: GOLD }, { p: big([1.6, -15.1, 5.8, -15.2, 5, -12, 0.8, -12], z), c: '#c47c0c' },
          { p: halo(0.4, y + 1, 7.8 * z / 0.86, 2.6, 1.9), c: '#a86a08' }, { p: halo(0, y, 7.8 * z / 0.86, 2.6, 1.8), c: GOLD }, { p: halo(0, y, 7.8 * z / 0.86, 2.6, 0.9, 8, 3.3, 5.2), c: '#fff0a8' }],
      };
    } },
  /* 대악마. 뿔과 박쥐 날개와 꼬리, 노란 눈 */
  demon: { act: 'swing', float: true, eye: [0.3, -16.8, 4], top: -31, gaze: { white: '#ffd84a' },
    body: [big(FIEND, 0.86)], cuts: [nick(-3.6, -10.8, 3.8, -11, 1)],
    live(s) {
      const g = s.form > 1, z = g ? 0.98 : 0.86, t = beatOf(s), horn = m => big([m * 2.4, -25.8, m * 6.4, -28.4, m * 9.2, -29, m * 11, -32, m * 10.2, g ? -39.4 : -37, m * 7.2, -33, m * 4.6, -30.4, m * 0.6, -28], z), w = Math.sin(t * 3) * 1.2, k = s.flip ? -1 : 1;
      return {
        back: [...leather(s, 3.4 * z, -13.4 * z / 0.86, g ? 0.82 : 0.6, 0, '#7a1830', '#3b0c1a'), { p: big(strip([4, -8, 10, -4.6, 14.6, -7.4 + w, 17.4, -12.4 + w], 1.6), z), c: '#8c1730' }, { p: big([15, -12 + w, 18.6, -17.4 + w, 20.2, -11.2 + w], z), c: '#8c1730' },
          ...(s.form > 2 ? [...ember(-11, -33, 0.62, t), ...ember(11, -33.4, 0.62, t + 1)] : [])],
        front: [...[-1, 1].map(m => ({ p: horn(m), c: g ? metal(s)[m * k > 0 ? 2 : 1] : m * k > 0 ? '#3f3134' : '#5a484a', lit: g ? metal(s)[0] : '#c9b9b0', x: 99 })), { p: [-1, 1].map(m => big([m * 1, -12.2, m * 2.8, -12.4, m * 1.9, -9], z)), c: PAPER }],
      };
    } },
  /* 삼지창. 지옥의 불씨가 창끝에 붙어 있다 */
  trident: { act: 'swing', eye: [0, -14.6, 3.8], top: -31,
    body: [FOOT, stick(-10, 1.8), [-4.6, -9.4, -5.8, -14.4, -3.6, -19, 0, -20.4, 3.8, -19, 5.8, -14.4, 4.6, -9.4], strip([-3.6, -13, -9.4, -14.4, -11, -18.6, -10.8, -24], 3.2), strip([3.6, -13, 9.4, -14.6, 11, -18.8, 10.8, -24.2], 3.2), [-1.9, -18, -1.8, -25, 1.8, -25.2, 1.9, -18],
      [-14, -23, -10.6, -30.4, -7.8, -23.2], [14, -23.2, 10.6, -30.6, 7.8, -23.4], [-3.8, -24.4, 0, -32.4, 3.8, -24.6]],
    cuts: [nick(-1.7, -3.6, 1.7, -4.4, 0.9), nick(-1.7, -6, 1.7, -6.8, 0.9)],
    live(s) { const t = beatOf(s), g = s.form > 1; return s.form > 2 ? { back: [...ember(-12, -36, 0.7, t), ...ember(12, -36.4, 0.7, t + 1.4), ...ember(0, -40, 0.8, t + 0.7)] } : { front: g ? [] : [{ p: [[-12.2, -23.6, -10.6, -28, -9.4, -23.7], [12.2, -23.8, 10.6, -28.2, 9.4, -23.9], [-1.8, -25, 0, -29.6, 1.8, -25.2]], c: GOLD }] }; } },
  /* 성배. 손잡이 대신 작은 날개가 달렸고, 안에 빛이 담겨 있다 */
  grail: { act: 'bump', eye: [0.3, -15.8, 4], top: -26,
    body: [[-6.2, 0, 6.4, 0, 5.8, -2.4, 2, -3.8, 1.6, -7.6, -1.6, -7.6, -1.9, -3.8, -5.6, -2.5], [-3, -6.6, 3.2, -6.7, 2.6, -8.8, -2.4, -8.7], [-9, -22.6, -8.8, -15.6, -5.8, -10.4, -2, -8.2, 2.2, -8.3, 6, -10.5, 9, -15.7, 9.2, -22.8]],
    cuts: [nick(-4.6, -1.3, 4.6, -1.4, 0.9)],
    live(s) {
      const g = s.form > 1, z = g ? 1.12 : 1, t = beatOf(s), v = Math.sin(t * 4) * 0.5;
      return {
        back: [...feathers(s, g ? [[-0.36, 0.62, 7.6, -20], [0.2, 0.46, 7.4, -16]] : [[-0.24, 0.5, 7, -17]]), ...(s.form > 2 ? [{ p: [-3, -2, -1, 0, 1, 2, 3].map(i => { const a = -Math.PI / 2 + i * 0.36, r = i % 2 ? 17 : 21, c = Math.cos(a), q = Math.sin(a); return [q * -1.4 + c * 5, -25 + c * 1.4 + q * 5, c * r, -25 + q * r * 0.74, q * 1.4 + c * 5, -25 - c * 1.4 + q * 5]; }), c: '#ffe58c', air: true }] : []),
          { p: big([-7.6, -22.6, -5, -26.4 + v, -1.6, -25 - v, 1.4, -27.6 + v, 4.6, -25.2, 7.8, -22.8], z), c: '#fff3b8' }],
        front: [{ p: big([-9.8, -23.8, 9.9, -24.1, 9.6, -21.2, -9.5, -21], z), c: g ? metal(s)[1] : GOLD }, { p: big([2, -24, 9.9, -24.1, 9.6, -21.2, 1.4, -21.1], z), c: g ? metal(s)[2] : '#c47c0c' },
          { p: [star4(-12.4 * z, -28 + v, 1.4), star4(11.6 * z, -30.4 - v, 1.8)], c: '#fff3b8', air: true }],
      };
    } },
  /* 용의 알. 깨진 구멍으로 눈이 내다보는 온전한 알이다. 자랄수록 뿔과 날개가 껍데기를 뚫고 나온다.
     awake는 알에서 나와 날아다니는 용이고, gape는 그 입이 벌어진 정도다. husk는 용이 나간 뒤에 남은 빈 껍데기다 */
  egg: { act: 'bump', eye: [0.7, -14.2, 4.1], top: -28, gaze: { white: '#ffe36a', slit: true },
    body: [FOOT, SHELL], cuts: [...CRACKS, ...SCALES, scale4(-3.6, -22.4)],
    live(s, { wide = 1 }) {
      if (s.awake) return dragon(s, wide);
      if (s.husk) return { whole: [FOOT, big(CUP, wide)], eye: NONE, back: [{ p: big(blob(0.2, -13.4, 8.8, 12, 0.2, 0.34), wide), c: INK }], cuts: SCALES.map(p => big(p, wide)) };
      const g = s.form > 1, back = [], [x, y, r] = g ? GROWN.egg.eye : TOOLS.egg.eye;
      if (g) back.push({ p: [-1, 1].map(m => big([m * 4.2, -21.4, m * 7.6, -19.8, m * 11.8, -24.6, m * 12.4, -30.4, m * 8.4, -25.6], 1.06)), c: metal(s)[1], lit: metal(s)[0], shade: metal(s)[2], x: 4 });
      if (s.form > 2) back.unshift(...leather(s, 7, -13, 0.7, -0.05, '#b4541c', '#7a2c08'));
      /* 껍데기의 두께가 보이는 깨진 테두리와 그 안의 어둠 */
      return { back, front: [{ p: ragged(x + 0.5, y + 0.8, r * 1.8, r * 1.42), c: '#ffc48e' }, { p: ragged(x, y, r * 1.74, r * 1.36), c: '#2b1509' }] };
    } },
  /* 마법 지팡이. 휘어 감은 나무가 구슬을 문다 */
  staff: { act: 'wave', eye: [0.2, -22.6, 4], top: -32, gaze: { deep: '#0b5f7d' },
    body: [FOOT, stick(-13.6, 1.9), HOOK, [-3.4, -10.4, 3.4, -10.6, 2.6, -14, -2.6, -13.8]], cuts: [nick(-1.8, -5.6, 1.8, -6.4, 0.9), nick(-1.8, -8, 1.8, -8.8, 0.9)],
    live(s) {
      const t = beatOf(s), g = s.form > 1, r = (g ? 7.2 : 6.2) + (s.zap || 0) * 1.6, y = g ? -24 : -22.6, orbit = [];
      for (let i = 0; i < (s.form > 2 ? 4 : 3); i++) { const a = t * 1.3 + i * (s.form > 2 ? 1.57 : 2.1), R = g ? 15 : 12.6; orbit.push(star4(Math.cos(a) * R, y + Math.sin(a) * R * 0.42 + (i % 2 ? -5 : 3), 1.4 + i % 2 * 0.5 + (s.form > 2 ? 0.7 : 0))); }
      return { front: [{ p: blob(-0.4, y - 0.8, r, 9), c: '#7fe0f7' }, { p: blob(0, y, r, 9), c: FIRE }, { p: orbit, c: s.form > 2 ? '#ffe58c' : '#8fe6fb', air: true }] };
    } },
  /* 기사 투구. 눈구멍으로 내다보고 창을 든다. long은 창을 내지른 길이 */
  helm: { act: 'bump', eye: [1, -14.8, 4], top: -30,
    body: [FOOT, stick(-3), HELM], cuts: [-5.4, -2, 1.6, 5.2].map(x => nick(x, -8, x * 1.02, -4, 1.1)),
    live(s) {
      const g = s.form > 1, z = g ? 1.1 : 1, w = Math.sin(beatOf(s) * 6) * 1.6, l = (s.long || 0) + (g ? 3 : 0), e = l * 0.14, m = metal(s), q = s.form > 2 ? 1.35 : 1;
      const plume = i => turned([0, 0, -1, -5 - i, -6, -8.4 - i + w * 0.3, -13, -6.6 + w, -18, -0.4 + w * 1.6 + i * 2, -12.4, -2 + w, -8.6, 0.4, -5.6, -0.4], 0, -24 * z, 0, 0.86 * q);
      return {
        back: [{ p: plume(0), c: '#8c1730' }, { p: plume(1), c: ROSE }],
        front: [{ p: big([-9.6, -19.4, 10, -19.8, 10.6, -11, 0.8, -9, -9.7, -10.6], z), c: s.dark || INK }, { p: big([-9.7, -20.8, 9.9, -21.2, 10.3, -19, -9.8, -18.6], z), c: g ? m[1] : '#dfe8ec' }],
        top: [{ p: [-11, -7.6, 17 + l, -11.6 - e, 17.2 + l, -9.2 - e, -10.8, -5.2], c: '#d9c08a' }, { p: [-11, -7.6, 17 + l, -11.6 - e, 17.1 + l, -10.6 - e, -10.9, -6.6], c: PAPER }, { p: [16 + l, -13.6 - e, 25.4 + l * 1.04, -11.4 - e, 16.6 + l, -7.4 - e], c: m[1] }, { p: [16.3 + l, -10.6 - e, 25.4 + l * 1.04, -11.4 - e, 16.6 + l, -7.4 - e], c: m[2] }, { p: [9.6, -13.2, 12.8, -11, 12, -6.4, 8.4, -5], c: g ? m[2] : '#75889a' }],
      };
    } },
  /* 마도서. 표지에 눈이 있다. fan은 책장이 펄럭이는 정도 */
  tome: { act: 'wave', eye: [0.2, -14.6, 4], top: -27,
    body: [FOOT, stick(-5), [-9.6, -3.6, -10.6, -24.4, 7.4, -26, 8.6, -4.6]], cuts: [[-10.4, -21.6, -7.6, -21.8, -6.6, -4, -9.6, -3.8]],
    live(s) {
      const g = s.form > 1, z = g ? 1.1 : 1, m = metal(s), c = g ? m[1] : GOLD, f = s.fan || 0, t = beatOf(s), ring = [];
      const back = [{ p: big([-7.6, -2.4, -8, -22.6, 10.4 + f * 2, -24.6 - f, 11.8 + f * 2, -4], z), c: '#1f5a1a' }, { p: big([-6, -3.6, -7, -23, 9.6 + f * 1.6, -24.6 - f * 0.6, 10.8 + f * 1.6, -5], z), c: '#e4d5ab' }, { p: [0, 1, 2].map(i => big(nick(8.6 + i * 0.6 + f, -23, 9.6 + i * 0.55 + f, -6, 0.6), z)), c: '#a8925c' }];
      if (s.form > 2) { for (let i = 0; i < 3; i++) { const a = t * 1.1 + i * 2.1; ring.push(turned(PAGE, Math.cos(a) * 17, -20 + Math.sin(a) * 7, a, 0.8)); } back.unshift({ p: ring, c: '#fff6e0', air: true }); }
      return { back,
        front: [{ p: [[-10.6, -24.4, -4.8, -24.9, -10.3, -18.6], [7.4, -26, 1.6, -25.5, 7.8, -19.6], [8.6, -4.6, 3, -4.3, 8.2, -10.6], [-9.6, -3.6, -4, -3.9, -9.9, -9.6]].map(p => big(p, z)), c }, { p: big(blob(0.2, -14.6, 6.3, 10), z), c: s.deep || '#1f5a1a' }, { p: big(halo(0.2, -14.6, 6.1, 6.1, 1, 12), z), c }] };
    } },
});
Object.assign(GROWN, {
  angel: { sash: ROSE, neck: [0, -9.4, 3.4], eye: [0.3, -21.2, 4.2],
    body: [big(DROP, 0.97)], cuts: [], edge: [big([-4.8, -12, 5, -12, 1.8, -5.8, 0.2, -0.6, -1.6, -5.8], 0.97)], more: [big([-5.8, -24.6, -9.2, -28.4, -4.4, -28.6], 0.97), big([6.2, -24.6, 9.4, -28.6, 4.6, -28.8], 0.97)] },
  demon: { sash: GOLD, neck: [0, -8.4, 3.6], eye: [0.3, -19.2, 4.4],
    body: [big(FIEND, 0.98)], cuts: [nick(-4.2, -12.4, 4.4, -12.6, 1.1)], edge: [big([-5, -10.4, 5.2, -10.4, 2, -5.4, 0.2, 0.4, -1.8, -5.4], 0.98)], more: [big([-7.4, -19, -11.4, -17, -6.6, -14.6], 0.98), big([7.8, -19, 11.8, -17, 7, -14.6], 0.98)] },
  trident: { sash: BLUE, neck: [0, -7.6, 2.8], eye: [0, -15.8, 4.1],
    body: [FOOT, stick(-10, 2), [-5.4, -9.8, -6.8, -15.4, -4.4, -20.8, 0, -22.4, 4.4, -20.8, 6.8, -15.4, 5.4, -9.8], strip([-4, -14, -11, -15.4, -13, -20.4, -12.6, -27], 3.8), strip([4, -14, 11, -15.6, 13, -20.6, 12.6, -27.2], 3.8), [-2.3, -20, -2.2, -28, 2.2, -28.2, 2.3, -20], [-16.8, -26, -12.4, -35.6, -8.8, -26.2], [16.8, -26.2, 12.4, -35.8, 8.8, -26.4], [-4.8, -27.4, 0, -38.4, 4.8, -27.6]],
    cuts: [nick(-1.9, -3.6, 1.9, -4.4, 0.9)],
    edge: [[-16.8, -26, -12.4, -35.6, -8.8, -26.2, -12.4, -28], [16.8, -26.2, 12.4, -35.8, 8.8, -26.4, 12.4, -28.2], [-4.8, -27.4, 0, -38.4, 4.8, -27.6, 0, -29.4]],
    more: [[-12.4, -15.2, -17.4, -13.4, -13.6, -18.6], [12.4, -15.4, 17.4, -13.6, 13.6, -18.8], [-3, -21.6, 0, -25, 3, -21.6, 0, -20]] },
  grail: { sash: PAPER, neck: [0.1, -8.6, 3], eye: [0.3, -17.8, 4.3],
    body: [[-7.4, 0, 7.6, 0, 6.8, -2.8, 2.4, -4.4, 1.9, -8.2, -1.9, -8.2, -2.2, -4.4, -6.6, -2.9], big([-9, -22.6, -8.8, -15.6, -5.8, -10.4, -2, -7.6, 2.2, -7.7, 6, -10.5, 9, -15.7, 9.2, -22.8], 1.12)],
    cuts: [], edge: [[-7.4, 0, 7.6, 0, 6.8, -2.8, -6.6, -2.9]], more: [[-6.4, -11.8, -2, -8.8, 2.4, -8.9, 6.6, -11.9, 3, -12.6, 0, -10.8, -2.8, -12.4]] },
  egg: { sash: BLUE, neck: [0.1, -6.2, 9.6], eye: [0.8, -15.8, 4.4], wide: 1.1,
    body: [FOOT, big(SHELL, 1.1)], cuts: [...CRACKS.map(p => big(p, 1.1)), scale4(-4.4, -25)],
    edge: [[-10.8, -7.6, -14.4, -10.8, -11, -12.4], [11, -7.6, 14.6, -11, 11.2, -12.6]], more: [[-3, -28.4, 0.6, -35.6, 4, -28.2, 0.4, -30.2]] },
  staff: { sash: GOLD, neck: [0, -10.2, 3], eye: [0.2, -24, 4.3],
    body: [FOOT, stick(-14, 2.1), turned(HOOK, 0, 0.4, 0, 1.08), [-3.8, -11.4, 3.8, -11.6, 3, -15.4, -3, -15.2]], cuts: [nick(-2, -5.6, 2, -6.4, 0.9)],
    edge: [[-10.6, -19.4, -15.4, -22.6, -9.6, -24.4], [-3.4, -31.4, -3.8, -36.8, 1.2, -32.4], [8.8, -28, 13.4, -31.6, 10.2, -24.4]], more: [[-9.4, -26, -14.6, -30, -7.2, -29.6], [3.6, -32, 6.6, -36.4, 7.4, -30.4], [-3.8, -11.4, 3.8, -11.6, 3.4, -13.6, -3.4, -13.4]] },
  helm: { sash: GOLD, neck: [0, -2.4, 5], eye: [1.1, -16.3, 4.3],
    body: [FOOT, stick(-3), big(HELM, 1.1)], cuts: [-5.8, -2.2, 1.8, 5.8].map(x => nick(x, -9, x * 1.02, -4.6, 1.2)),
    edge: [big([-8.2, -19.6, -3.2, -24.4, 3.6, -24.6, 8.8, -20, 4.4, -21.4, -3.6, -21.2], 1.1)], more: [[-1.8, -26, 0.4, -31.6, 2.6, -26.2], [-10.4, -15, -14.4, -19.6, -9.6, -21], [11.2, -15.4, 15, -20, 10.4, -21.4]] },
  tome: { sash: ROSE, neck: [0, -3.4, 4], eye: [0.2, -16.1, 4.4],
    body: [FOOT, stick(-5), big([-9.6, -3.6, -10.6, -24.4, 7.4, -26, 8.6, -4.6], 1.1)], cuts: [big([-10.4, -21.6, -7.6, -21.8, -6.6, -4, -9.6, -3.8], 1.1)],
    edge: [], more: [[-3, -28, -1.4, -33.4, 0.4, -28.2], [-6.4, -27.6, -6.4, -31, -3.8, -27.8], [3.4, -28.6, 4, -32, 1, -28.4]] },
});
for (const id of ['angel', 'demon', 'trident', 'grail', 'egg', 'staff', 'helm', 'tome']) for (const list of [TOOLS, GROWN]) for (const w of ['body', 'edge', 'more']) if (list[id][w]) list[id][w] = list[id][w].map(wind);

/* ---------- 스킬 연출 ---------- */
const drawEmber = (g, x, y, k, t) => { for (const L of ember(x, y, k, t)) cut(g, L.p, L.c); };
/* 하늘에서 내리는 빛기둥. (x, y)는 땅에 닿는 가운데, r은 반지름, top은 빛이 시작되는 높이, q는 밝은 정도. 잡아가는 새벽빛과 헷갈리지 않게 금빛이고, 연장이 가려지지 않게 모두 연장 뒤에 그린다 */
function drawPillarFoot(g, x, y, r, q, t) {
  g.globalAlpha = 0.24 * q; cut(g, blob(0, 0, r, 18, 0.1, SQUASH), '#ffc94a', x, y); g.globalAlpha = q;
  cut(g, halo(x, y, r, r * SQUASH, 2.4, 22), GOLD); cut(g, halo(x, y, r - 4.4, (r - 4.4) * SQUASH, 1, 22), PAPER);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + t * 0.7, c = Math.cos(a), k = Math.sin(a); cut(g, star4(x + c * r, y + k * r * SQUASH, 2.2 + i % 2), i % 2 ? GOLD : PAPER); }
  g.globalAlpha = 1;
}
function drawPillar(g, x, y, r, top, q, t) {
  for (const [w, a, col] of [[1, 0.13, '#ffd257'], [0.7, 0.13, '#ffe08a'], [0.34, 0.2, '#fff3b8']]) { const b = r * w * (0.92 + Math.sin(t * 5 + w * 9) * 0.04), u = b * 0.62; g.globalAlpha = a * q; cut(g, [x - u, top, x + u, top, x + b, y, x + b * 0.7, y + b * 0.5, x, y + b * SQUASH, x - b * 0.7, y + b * 0.5, x - b, y], col); }
  g.globalAlpha = q;
  for (let i = 0; i < 9; i++) { const p = (t * 0.5 + spot(i, 1, 500)) % 1, px = x + (spot(i, 2, 500) - 0.5) * r * 1.5; cut(g, star4(px, y + 6 - p * (y - top) * 0.8, 1.6 * Math.sin(p * Math.PI) + 0.4), PAPER); }
  g.globalAlpha = 1;
}
/* 땅이 갈라지며 용암이 비치는 금. q만큼 뻗었고 fade만큼 식었다 */
const crookedOf = (x0, y0, x1, y1, seed) => { const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 9)), p = []; for (let i = 0; i <= n; i++) { const q = i / n, w = i && i < n ? (spot(i, seed, 520) - 0.5) * 9 : 0, d = Math.hypot(x1 - x0, y1 - y0) || 1; p.push(x0 + (x1 - x0) * q - (y1 - y0) / d * w, y0 + (y1 - y0) * q + (x1 - x0) / d * w); } return p; };
function drawRift(g, x0, y0, x1, y1, q, fade, seed) {
  const all = crookedOf(x0, y0, x1, y1, seed), n = Math.max(2, Math.ceil(all.length / 2 * Math.min(1, q))), p = all.slice(0, n * 2), k = 1 - fade;
  if (p.length < 4 || k <= 0) return;
  g.globalAlpha = Math.min(1, k * 2); cut(g, strip(p, 5.4 * k + 1), INK); cut(g, strip(p, 3.4 * k + 0.5), RED); cut(g, strip(p, 1.7 * k + 0.2), GOLD); g.globalAlpha = 1;
}
/* 불줄기. (x, y)에서 a 쪽으로 l만큼 뻗는다. wide는 끝의 반쪽 폭, q는 뿜는 정도(0에서 1) */
function drawBreath(g, x, y, a, l, wide, q, t) {
  g.save(); g.translate(x, y); g.rotate(a);
  for (const [z, col] of [[1, RED], [0.72, '#ff8a1e'], [0.5, GOLD], [0.24, PAPER]]) {
    const L = l * q * (0.55 + z * 0.45), w = wide * z, p = [0, -2.4 * z], n = 7;
    for (let i = 1; i <= n; i++) p.push(L * i / n + (i % 2 ? 3 : -2), -(2 + w * (i / n) ** 0.9 * (1 + Math.sin(t * 26 + i * 2.3) * 0.13) * (i === n ? 0.62 : 1)));
    p.push(L * 1.06, 0);
    for (let i = n; i >= 1; i--) p.push(L * i / n + (i % 2 ? -2 : 3), 2 + w * (i / n) ** 0.9 * (1 + Math.sin(t * 23 + i * 1.7) * 0.13) * (i === n ? 0.62 : 1));
    p.push(0, 2.4 * z); cut(g, p, col);
  }
  g.restore();
}
/* 번개 한 줄기. pts는 지나는 점들이고 그 사이를 삐죽삐죽하게 잇는다 */
function drawBolt(g, pts, w, jag = 0) {
  const p = [];
  for (let i = 0; i < pts.length - 2; i += 2) {
    const [a, b, c, d] = pts.slice(i, i + 4), L = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / L, ny = (c - a) / L, n = Math.max(2, Math.round(L / 11));
    p.push(a, b);
    for (let j = 1; j < n; j++) { const q = j / n, v = (j % 2 ? 1 : -1) * (2 + spot(j, i + Math.floor(jag), 540) * 3.4); p.push(a + (c - a) * q + nx * v, b + (d - b) * q + ny * v); }
  }
  p.push(...pts.slice(-2));
  cut(g, strip(p, w + 2), '#0b5f7d'); cut(g, strip(p, w), FIRE); cut(g, strip(p, w * 0.44), '#f0fdff');
}
/* 쓰러져도 한 번 일어나는 연장이 쓰는 후광. (x, y)는 머리 위 */
const drawHalo = (g, x, y, k, t) => { const v = y + Math.sin(t * 3) * 0.7; cut(g, big(halo(0, 0, 6.4, 2.2, 1.7, 12), k).map((n, i) => n + (i % 2 ? v + 0.8 : x + 0.3)), '#a86a08'); cut(g, big(halo(0, 0, 6.4, 2.2, 1.6, 12), k).map((n, i) => n + (i % 2 ? v : x)), GOLD); cut(g, big(halo(0, 0, 6.4, 2.2, 0.8, 7, 3.3, 5.2), k).map((n, i) => n + (i % 2 ? v : x)), '#fff0a8'); };
/* 날아가는 책장 */
const drawPage = (g, x, y, a, k = 1) => { cut(g, turned(PAGE, x + 0.7, y + 0.9, a, k), 'rgba(20,18,10,.35)'); cut(g, turned(PAGE, x, y, a, k), PAPER); for (const v of [-1.4, 0.2, 1.8]) cut(g, turned([-1.6, v - 0.35, 1.6, v - 0.35, 1.6, v + 0.35, -1.6, v + 0.35], x, y, a, k), '#a8925c'); };

/* ---------- 카드 그림 ---------- pose는 카드 안에서 취하는 자세다 */
const palAt = (g, id, x, y, k, s, more) => { g.save(); g.translate(x, y); g.scale(k, k); drawTool(g, id, { ...s, form: 0, q: 0, ...more }); g.restore(); };
const inkOf = (role, s) => { const c = ROLES[role].color; return { col: c, lit: mix(c, PAPER, 0.46), shade: mix(c, s.dark, 0.44), deep: mix(c, s.dark, 0.68), dark: s.dark, look: [0.5, 0], lid: 0 }; };
Object.assign(ACTS, {
  angel: { tilt: 0, dx: -7, back(g) { g.globalAlpha = 0.62; cut(g, [4, -40, 16, -40, 22.6, 5, -1, 5], '#fff3b8'); g.globalAlpha = 0.8; cut(g, [7.4, -40, 13, -40, 17, 5, 5, 5], '#fffbe6'); g.globalAlpha = 1; cut(g, halo(11, 4.4, 11, 3, 1.7, 16), GOLD); }, front(g, s) { palAt(g, 'sword', 11, 4.6, 0.62, inkOf('reap', s), { joy: true }); for (const [x, y, r] of [[3.6, -25, 1.9], [17.6, -19, 2.4], [19, -31, 1.6]]) drawGlint(g, x, y, r * 1.6, PAPER); } },
  demon: { tilt: 0, dx: 4, back(g) { lightEdge(g, -6, -1); for (const [x, y, k] of [[-2, -14, 1.1], [-8, -22, 1.2]]) drawEmber(g, x, y, k, 0.3); }, front(g) { gemAt(g, 'copper', -14.6, -18, 0.86); gemAt(g, 'gold', -13.4, 1.4, 1.05); for (const [x, y, k, t] of [[-17.6, -8, 1, 0.2], [-8, 5.6, 1.15, 0.9], [-19, 7, 1.2, 0.5]]) drawEmber(g, x, y, k, t); drawGlint(g, -14.6, -27, 3.4, PAPER); } },
  trident: { tilt: 0.12, dx: -8, front(g) { drawRift(g, -7, 3, 21, 6, 1, 0, 3); drawRift(g, -6, 2, 12, -13, 1, 0.1, 5); gemAt(g, 'copper', 14.6, -14, 1.05); gemAt(g, 'gold', 16.4, 2, 1.05); for (const [x, y] of [[14.6, -14], [16.4, 2]]) cut(g, strip([x - 1.6, y - 5, x + 1.2, y - 1.6, x - 1, y + 0.8, x + 1.8, y + 4.6], 1.5), INK); drawEmber(g, 6.4, -1, 0.72, 0.2); drawEmber(g, 4, -23.4, 0.6, 0.8); } },
  grail: { tilt: -0.1, dx: -8, front(g, s) { palAt(g, 'miner', 13.6, -12.4, 0.54, inkOf('dig', s), { joy: true }); palAt(g, 'sword', 12.6, 6, 0.6, inkOf('reap', s), { joy: true }); drawHalo(g, 13.6, -28.4, 0.86, 0); drawHalo(g, 12.6, -11.4, 0.9, 0.5); for (const [x, y, r] of [[4, -30, 2.6], [20.4, -9, 2.4]]) drawGlint(g, x, y, r, PAPER); } },
  egg: { tilt: 0, dx: -6, pose: { awake: true, gape: 1, slant: 0.3, t: 0.3 }, front(g) { drawBreath(g, 12, -17.6, 1.02, 21, 9, 1, 0.3); gemAt(g, 'copper', 15.6, 3.4, 0.8); drawEmber(g, 8.4, 5.4, 0.6, 0.9); } },
  staff: { tilt: -0.08, dx: -10, pose: { zap: 1 }, front(g) { gemAt(g, 'iron', 12.6, -23, 0.9); gemAt(g, 'copper', 13, 0.6, 0.96); drawBolt(g, [-5, -22, 11.6, -24, 19.6, -11, 12.4, 0], 2.2, 2); for (const [x, y] of [[11.6, -24], [12.4, 0]]) drawGlint(g, x, y, 5.4, '#c9f4ff'); } },
  helm: { tilt: -0.02, dx: -10, pose: { long: 8 }, back(g) { lightEdge(g, 13.4, 1); gusts(g, [[-13, -28, -24, -27, 2.6], [-15, -3, -25, -2, 2.4]], PAPER); }, front(g) { drawGlint(g, 12.6, -10.4, 7, GOLD); drawGlint(g, 12.6, -10.4, 3.8, PAPER); gusts(g, [[17, -22, 9, -19, 2.4], [18, 1.6, 9.6, -1.4, 2.4]], GOLD); } },
  tome: { tilt: -0.1, dx: -10, pose: { fan: 1 }, front(g, s) { palAt(g, 'sword', 8, 5.6, 0.6, inkOf('reap', s), { slant: 0.3 }); g.globalAlpha = 0.75; palAt(g, 'sword', 15.4, -9.6, 0.6, { ...inkOf('help', s), col: '#54c24a', lit: '#a8f09a' }, { slant: 0.3 }); g.globalAlpha = 1; drawPage(g, 3.4, -28, 0.5, 0.9); drawPage(g, 14, -30, -0.3, 0.8); drawPage(g, 20, 1, 0.9, 0.7); } },
});

/* ---------- 테마의 표시 ---------- 조선은 갓, 신성은 날개 달린 후광, 판타지는 마법사 모자. 가운데가 (0,0)이고 -10~10 크기다 */
const EMBLEM = {
  joseon(g) {
    const brim = blob(0, 2.2, 10.4, 16, 0, 0.34), top = [-4.7, 1.6, -3.8, -7.6, -2.4, -8.8, 2.6, -8.9, 4, -7.6, 4.8, 1.6];
    for (const m of [-1, 1]) { cut(g, nick(m * 4.6, 3.6, m * 1.1, 10.2, 1.1), GOLD); for (const q of [0.25, 0.6, 0.94]) cut(g, blob(m * (4.6 - 3.5 * q), 3.6 + 6.4 * q, 1.15, 6), GOLD); }
    cut(g, big(brim, 1.1), PAPER, 0, -0.2); cut(g, big(top, 1.16), PAPER, 0, 0.6);
    cut(g, brim, INK); cut(g, top, INK); cut(g, [-3.6, 0.4, -2.9, -7, -1, -7.6, -1.5, 0.6], '#59646c'); cut(g, [-9.2, 1.6, -4.6, -0.2, -4.8, 1.2, -7.4, 2.4], '#59646c');
  },
  divine(g) {
    for (const m of [-1, 1]) { cut(g, turned(WING, m * 0.8, 3.4, -0.42, 0.4, m), PAPER); cut(g, turned(COVER, m * 0.8, 3.4, -0.42, 0.4, m), m > 0 ? '#e0a81c' : GOLD); }
    cut(g, halo(0, -5.4, 5.6, 2.2, 3.4, 14), '#8a5a08'); cut(g, halo(0, -5.8, 5.6, 2.2, 1.8, 14), GOLD); cut(g, halo(0, -5.8, 5.6, 2.2, 0.8, 7, 3.3, 5.2), '#fff0a8');
  },
  fantasy(g) {
    const cone = [-5.6, 4.6, -3.4, -3, -0.6, -8, 4, -9.6, 7.2, -7, 3.6, -6.2, 4.4, -1.2, 5.8, 4.4], rim = blob(0, 5.2, 10, 16, 0, 0.33);
    cut(g, big(rim, 1.1), PAPER, 0, -0.4); cut(g, big(cone, 1.17), PAPER, 0, 0.5);
    cut(g, rim, '#4a3f9c'); cut(g, cone, '#6a5cc8'); cut(g, [0.8, 4.8, 1.4, -4, 0.8, -8.4, 4, -9.6, 7.2, -7, 3.6, -6.2, 4.4, -1.2, 5.8, 4.4], '#4a3f9c');
    cut(g, [-5.7, 4.8, -5, 2.2, 5.1, 2, 5.8, 4.6, 0, 6], GOLD); cut(g, star4(-0.6, -2, 1.7), GOLD);
  },
};
