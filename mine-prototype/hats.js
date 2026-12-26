/* 연장이 쓰는 모자 여섯. 가게에서 엽전으로 사고, 힘은 바뀌지 않는다. 값은 config.js의 SHOP.hats에 있다.
   모자는 챙 가운데가 (0,0)이고 위가 빼기다. 조각은 art.js의 paint와 같은 꼴이라 왼쪽 위에서 빛을 받고, 연장이 잠들면 함께 흐려진다 */
'use strict';
const BLOSSOM = (x, y, r) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2 + 0.2, q = i % 2 ? r * 0.74 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }).flat();
/* 금관의 세움 장식 하나. 가지가 두 번 뻗어 위로 꺾인다 */
const SPRIG = (x, h, k) => [strip([x, -1, x, -h], 1.9 * k), ...[0.42, 0.74].flatMap(q => [strip([x - 3 * k, -h * q - 2.6 * k, x - 3 * k, -h * q, x + 3 * k, -h * q, x + 3 * k, -h * q - 2.6 * k], 1.4 * k)]), blob(x, -h - 0.4, 1.5 * k, 6)];
const CAPS = {
  /* 앞에 네모난 등이 달린 안전모 */
  lamp: [
    { p: [-8.6, 1, -9, -3, -6.8, -7.6, -2.6, -10, 2.6, -10, 6.8, -7.6, 9, -3, 8.6, 1], c: '#f5b51e', x: 3, lit: '#ffe07a', shade: '#cf860c' },
    { p: [-1.4, -6.6, -1.6, -11.2, 1.6, -11.2, 1.4, -6.6], c: '#a8640a', air: true },
    { p: block(-11, -1, 11, 2.2, 0.9), c: '#f5b51e', x: 4, lit: '#ffe07a', shade: '#cf860c' },
    { p: block(-3, -8, 3, -3, 0.8), c: '#3a4148', air: true }, { p: block(-2, -7.1, 2, -4, 0.4), c: '#fffbe0', air: true },
  ],
  /* 밀짚모자. 챙 끝이 풀려 있다 */
  straw: [
    { p: [-14.4, 0.8, -11.4, -1.2, -7, -2, 7, -2, 11.4, -1.2, 14.4, 0.8, 12, 1, 13, 2.6, 9.4, 2, 8.6, 3.4, 5, 2.6, 0, 3, -5, 2.6, -8, 3.6, -9.4, 2, -13, 2.4, -11.8, 1], c: '#ecc764', x: 6, lit: '#fff0b0', shade: '#bd8c30' },
    { p: [-7.2, -0.6, -6.9, -6.4, -4.4, -9, 4.4, -9, 6.9, -6.4, 7.2, -0.6], c: '#ecc764', x: 2.6, lit: '#fff0b0', shade: '#bd8c30' },
    { p: [-7.3, -0.8, -7.1, -3.6, 7.1, -3.6, 7.3, -0.8], c: '#c93f2c', x: 2.6, lit: '#e8705a', shade: '#8f2418' },
    { p: [strip([-5, -7.4, -1, -6, 3, -7.4], 0.7), strip([-11, 0.6, -7, 1.2], 0.7), strip([4, 1.4, 9, 0.7], 0.7)], c: '#a97c28', air: true },
  ],
  /* 방울 달린 털모자 */
  wool: [
    { p: BLOSSOM(0, -12, 3.9), c: '#f7efda', x: 1, shade: '#cdbf9c' },
    { p: [-8.6, 0, -8.8, -4, -5.8, -8.6, 0, -10, 5.8, -8.6, 8.8, -4, 8.6, 0], c: '#2f9f94', x: 2.8, lit: '#7fd8cc', shade: '#1b6a62' },
    { p: [-8.7, -2.6, -6.4, -6, -4, -3.2, -1.4, -6.4, 1.4, -3.2, 4, -6.4, 6.6, -3.2, 8.4, -5, 8.7, -2.6, 6.6, -1.4, 4, -4.4, 1.4, -1.4, -1.4, -4.4, -4, -1.4, -6.4, -4], c: '#f7efda', air: true },
    { p: block(-9.6, -1.6, 9.6, 2.6, 1.3), c: '#f7efda', x: 4, shade: '#cdbf9c' },
    { p: [-6.4, -2.4, 1, 4.4, 7.6].map(x => strip([x, -0.8, x, 1.8], 0.8)), c: '#b9ab86', air: true },
  ],
  /* 갓. 한쪽으로 구슬 끈이 늘어진다 */
  gat: [
    { p: [-5.4, 0, -4.8, -10, 4.8, -10, 5.4, 0], c: '#30363d', x: 1.4, lit: '#8b96a1', shade: '#181b20' },
    { p: [-14.6, 0.8, -9.6, -1.4, 9.6, -1.4, 14.6, 0.8, 9.6, 2.4, -9.6, 2.4], c: '#30363d', x: 4, lit: '#8b96a1', shade: '#181b20' },
    { p: [-5.4, -1, -5.2, -3.2, 5.2, -3.2, 5.4, -1], c: '#9a6fd0', air: true },
    ...[[9, 3.4, '#e0442c'], [10, 5.8, '#ffc526'], [10.4, 8.3, '#e0442c'], [10, 10.8, '#ffc526']].map(([x, y, c]) => ({ p: blob(x, y, 1.6, 7), c })),
  ],
  /* 풍물패가 쓰는 고깔. 종이꽃 셋이 핀다 */
  party: [
    { p: [-8.8, 1.4, -6.8, -5, 0, -14.6, 6.8, -5, 8.8, 1.4, 0, 2.6], c: '#faf4e4', x: 2, lit: '#ffffff', shade: '#cfc4a6' },
    ...[[-5, -2.2, '#e0442c', '#9e2416'], [5, -2.2, '#3f7be0', '#234f9e'], [0, -8.4, '#ffc526', '#cf860c']].flatMap(([x, y, c, d]) => [{ p: BLOSSOM(x, y, 4.1), c, x: x + 1.4, shade: d }, { p: blob(x, y, 1.4, 7), c: c === '#ffc526' ? '#c4540c' : '#ffe58a', air: true }]),
  ],
  /* 금관. 가지 뻗은 세움 장식 셋에 곱은옥이 달렸다 */
  crown: [
    { p: [...SPRIG(-6, 9, 0.9), ...SPRIG(6, 9, 0.9)], c: '#e8a51c', air: true }, { p: SPRIG(0, 12.4, 1.1), c: '#ffc526', x: 0.6, lit: '#fff0a8', shade: '#d98f10' },
    { p: block(-9.2, -2.2, 9.2, 2.2, 0.7), c: '#ffc526', x: 3, lit: '#fff0a8', shade: '#cf860c' },
    { p: [[-6, 0], [-2, 0], [2, 0], [6, 0]].map(([x, y]) => blob(x, y, 1.2, 6)), c: '#d6362c', air: true },
    { p: [[0, -6.6], [-6, -4.8], [6, -4.8]].map(([x, y]) => [x - 1, y, x + 0.3, y - 0.8, x + 1.4, y + 0.4, x + 0.7, y + 2.2, x - 0.7, y + 2.6, x + 0.1, y + 1]), c: '#2fae7c', air: true },
  ],
};
/* 머리 위에 앉는 자리 [가로, 세로, 크기, 기울기]. 눈 바로 위에서 몸의 윗선을 찾아 살짝 눌러 씌운다. 꼭대기가 특별한 연장만 ON_TOP에 적어 둔다 */
const ON_TOP = {};
const spanAt = (list, y, x) => { let a = x, b = x; for (const p of list) { const at = []; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; if ((p[i + 1] <= y) !== (p[j + 1] <= y)) at.push(p[i] + (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1])); } at.sort((m, n) => m - n); for (let i = 0; i + 1 < at.length; i += 2) if (at[i] < x + 2.5 && at[i + 1] > x - 2.5) { a = Math.min(a, at[i]); b = Math.max(b, at[i + 1]); } } return [a, b]; };
const peakAt = (list, x) => { let y = 0; for (const p of list) for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; if ((p[i] <= x) !== (p[j] <= x)) y = Math.min(y, p[i + 1] + (p[j + 1] - p[i + 1]) * (x - p[i]) / (p[j] - p[i])); } return y; };
function seatOf(id, s) {
  const [body, , , , , eye] = bodyOf(id, s), e = eye?.length ? eye : eyeOf(id, s.form), o = ON_TOP[id], own = o && (typeof o === 'function' ? o(s, e) : o[s.form > 1 ? 1 : 0] || o[0]);
  if (own) return own;
  const y = Math.min(peakAt(body, e[0] - 2), peakAt(body, e[0]), peakAt(body, e[0] + 2)), [a, b] = spanAt(body, y + 4, e[0]), k = Math.max(0.78, Math.min(1.12, (b - a) / 15));
  return [(a + b) / 2, Math.min(y + 3, e[1] - e[2] * 1.15), k, -0.1];
}
/* 모자를 쓴 꼭대기의 높이 */
const crownOf = (id, s, hat) => { const [, y, k] = seatOf(id, s), up = L => (Array.isArray(L.p[0]) ? L.p.flat() : L.p).filter((_, i) => i % 2); return y + Math.min(...CAPS[hat].flatMap(up)) * k - 1; };
function drawHat(g, hat, s, dye = c => c) { for (const L of CAPS[hat]) paint(g, L, s, dye); }
function wearHat(g, id, hat, s, dye) { const [x, y, k, a] = seatOf(id, s); g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); drawHat(g, hat, s, dye); g.restore(); }
