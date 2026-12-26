/* 회의 그림: 서부 다시 그리기 */
const SUNSET = { rock: '#8a3a2c', edge: '#f0a04c', face: '#3a1518', floor: '#dc9150', shade: '#a55a34', glow: '#fff0c4' };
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
/* 지금 모습을 넣는 작은 액자 */
const inset = (g, id, x, y, w, h, k = 0.8, dx = 0, form = 0) => { cut(g, block(x + 1, y + 1.4, x + w + 1, y + h + 1.4, 1.8), 'rgba(10,8,12,.4)'); cut(g, block(x, y, x + w, y + h, 1.8), INK); cut(g, block(x + 1.1, y + 1.1, x + w - 1.1, y + h - 1.1, 1.3), '#cfc6ae'); g.save(); trace(g, block(x + 1.1, y + 1.1, x + w - 1.1, y + h - 1.1, 1.3)); g.clip(); put(g, id, x + w / 2 + dx, y + h - 3.6, { ...CAVES[0], shade: '#a59b82' }, { k, form }); g.restore();
  g.font = '6.4px Heavy'; const tw = 17; cut(g, block(x + w / 2 - tw / 2, y - 4, x + w / 2 + tw / 2, y + 4, 1), INK); digits(g, '지금', x + w / 2, y + 2.6, 7.4, PAPER); };
const turnTo = (g, x, y, k = 1, col = PAPER) => { for (const [d, c] of [[1.1, INK], [0, col]]) cut(g, [-7, -2.4, 0.6, -2.4, 0.6, -6, 8, 0, 0.6, 6, 0.6, 2.4, -7, 2.4], c, x + d * 0.6, y + d, k); };
/* 철길 */
const railway = (g, x0, x1, y) => { for (let x = x0; x < x1; x += 9) { cut(g, [x, y - 3, x + 4.4, y - 3, x + 3, y + 5.4, x - 1.6, y + 5.4], '#4a2c14'); cut(g, [x, y - 3, x + 4.4, y - 3, x + 4, y - 1.6, x - 0.2, y - 1.6], '#8a5a30'); } for (const [v, c] of [[-1.4, '#4c565e'], [3.4, '#4c565e']]) { cut(g, [x0 - 4, y + v, x1 + 4, y + v, x1 + 4, y + v + 1.6, x0 - 4, y + v + 1.6], c); cut(g, [x0 - 4, y + v, x1 + 4, y + v, x1 + 4, y + v + 0.7, x0 - 4, y + v + 0.7], '#c9d3d8'); } };
const smoke = (g, x, y, k, col = '#f7ead2') => { for (const [a, b, r] of [[0, 0, 2], [2.6, -5, 2.8], [0.4, -11, 3.8], [5, -17, 4.8]]) cut(g, blob(x + a * k, y + b * k, r * k, 8, a), col); };
const WEST = {
  gang(g) {
    dusk(g, 172, 150, 92, 98, 34); const th = SUNSET, sh = { dim: '#8f4a2a' };
    put(g, 'train', 40, 91, th, { k: 1.06, form: 1, look: [0.8, 0.1], trail: 26, puff: 14, ...sh });
    put(g, 'cactus', 151, 125, th, { k: 1.3, form: 2, look: [-0.6, 0.2], slant: 0.16, ...sh });
    put(g, 'badge', 28, 130, th, { k: 1.36, form: 2, look: [0.6, 0.1], slant: 0.12, ...sh });
    put(g, 'colt', 77, 143, th, { k: 1.92, form: 2, look: [1, 0.1], slant: 0.2, tilt: -0.1, ...sh }); smoke(g, 134, 88, 0.7, '#fff3dc');
  },
  colt(g) {
    dusk(g, 104, 120, 78, 66, 22); put(g, 'colt', 40, 100, SUNSET, { k: 1.72, form: 0, look: [1, 0], tilt: -0.22, dim: '#8f4a2a' }); smoke(g, 88, 44, 0.62, '#fff3dc');
    inset(g, 'gun', 69, 82, 32, 30, 0.72, -2);
  },
  train(g) {
    const th = CAVES[0]; plain(g, th, 7, 8); cut(g, [0, 0, 104, 0, 104, 42, 84, 38, 60, 44, 34, 37, 14, 43, 0, 39], th.rock); cut(g, [0, 39, 14, 43, 34, 37, 60, 44, 84, 38, 104, 42, 104, 48, 84, 44, 60, 50, 34, 43, 14, 49, 0, 45], th.face);
    railway(g, -6, 112, 84); put(g, 'train', 35, 84, th, { k: 1.62, form: 0, look: [1, 0], t: 0.7, trail: 21, puff: 2 });
    for (const [x, y, r, c] of [[84, 66, 4.4, '#ffc526'], [93, 73, 3.4, '#ffe58c'], [80, 55, 3, '#e38a4a'], [93, 58, 3.8, '#cfd8dc'], [88, 47, 2.6, '#ffc526']]) { cut(g, blob(x, y, r + 0.9, 7), INK); cut(g, blob(x, y, r, 7), c); cut(g, blob(x - r * 0.25, y - r * 0.3, r * 0.5, 6), PAPER); }
    inset(g, 'pan', 69, 89, 32, 28, 0.76);
  },
  badge(g) {
    const th = CAVES[3]; plain(g, th, 7, 8); const x = 50, y = 84;
    g.globalAlpha = 0.24; cut(g, blob(x, y, 41, 22, 0.1, 0.62), '#9fc0ff'); g.globalAlpha = 1; cut(g, halo(x, y, 41, 25.4, 3.4, 26), '#142c62'); cut(g, halo(x, y - 0.6, 41, 25.4, 1.6, 26), '#dbe7ff');
    bug(g, 'spider', 11, 74, 0.2, th, 0.92); bug(g, 'bat', 90, 52, 0, th, 0.9, { up: 6 }); bug(g, 'beetle', 24, 40, 0.9, th, 0.8);
    put(g, 'badge', x, y + 8, th, { k: 1.62, form: 2, look: [0.6, 0.1], slant: 0.14 });
    inset(g, 'wheel', 70, 88, 31, 28, 0.7);
  },
  cactus(g) {
    const th = SUNSET; dusk(g, 104, 120, 64, 34, 20); put(g, 'cactus', 34, 104, th, { k: 1.72, form: 2, look: [1, 0.2], dim: '#8f4a2a', slant: 0.16 });
    for (const [x, y, a] of [[66, 66, 0.1], [73, 74, 0.2], [64, 78, 0.24], [79, 65, 0.06]]) cut(g, turned([-6, 0, 0, -1.3, 6.4, 0, 0, 1.3], x, y, a), BONE[0]);
    bug(g, 'spider', 90, 79, Math.PI, th, 0.9, { run: 0 }); for (const [x, y, k] of [[86, 64, 0.62], [92, 57, 0.8], [97, 48, 1]]) for (const [d, c] of [[0.8, INK], [0, PAPER]]) cut(g, ZED, c, x + d, y + d, k);
    inset(g, 'harp', 69, 88, 32, 28, 0.76);
  },
  rest(g) {
    dusk(g, 172, 74, 34, 86, 22); const sh = { dim: '#8f4a2a' };
    [['boot', '박차 장화', -2], ['skull', '소머리뼈', 0], ['lasso', '올가미', 0], ['wanted', '수배지', 0]].forEach(([id, name, dx], i) => { const x = 22 + i * 42.6; put(g, id, x + dx, 59, SUNSET, { k: id === 'lasso' ? 1.02 : id === 'wanted' ? 1.12 : 1.16, form: 0, look: [0.7, 0.1], ...sh }); if (id === 'wanted') digits(g, '수배', x, 35.6, 7.2, INK); digits(g, name, x, 70.6, 8.4, PAPER, INK); });
  },
};
const SHEET = { title: '서부를 서부답게', sub: '스킬은 그대로 두고 이름과 외형만 바꾼다', cards: [
  { big: 1, name: '황야의 넷', size: 30, dark: '#4a1a18', text: '총은 총답게, 나머지는 서부 하면 떠오르는 것으로', draw: WEST.gang },
  { no: '싸우기', noSize: 16, tag: ROLES.fight.color, name: '육혈포', dark: '#4a1a18', text: '여섯 발, 잡으면 한 발 더', draw: WEST.colt },
  { no: '캐기', noSize: 16, tag: ROLES.dig.color, name: '기관차', text: '캔 광물을 하나씩 더 싣는다', draw: WEST.train },
  { no: '막기', noSize: 16, tag: ROLES.guard.color, name: '보안관 별', text: '둘레에 몬스터를 못 들인다', draw: WEST.badge },
  { no: '돕기', noSize: 16, tag: ROLES.help.color, name: '선인장', dark: '#4a1a18', text: '가시에 찔린 몬스터가 잠든다', draw: WEST.cactus },
  { wide: 148, name: '다른 후보', size: 20, dark: '#4a1a18', text: '넷 가운데 마음에 안 드는 것은 이것으로 바꾼다', draw: WEST.rest },
] };
