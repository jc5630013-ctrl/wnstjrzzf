/* 회의 그림: 조선 열여섯을 나눈다 */
const SEA = { rock: '#2f4d57', edge: '#8fb0ae', face: '#0e2230', floor: '#e2c68a', shade: '#a98c56', glow: '#fff6dc' };
const lay = (g, list) => { for (const L of list) { shapes(g, Array.isArray(L.p[0]) ? L.p : [L.p]); g.fillStyle = L.c; g.fill(); } };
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
  cut(g, [0, 97, 24, 91, 60, 96, 104, 90, 140, 95, 172, 90, 172, 150, 0, 150], '#fff2cf'); cut(g, [0, 99, 24, 93, 60, 98, 104, 92, 140, 97, 172, 92, 172, 150, 0, 150], SEA.floor); cut(g, [0, 126, 50, 118, 120, 128, 172, 116, 172, 150, 0, 150], '#d5b574');
  for (const [x, y, l] of [[16, 112, 12], [66, 122, 16], [150, 106, 12], [104, 142, 18], [28, 144, 14]]) cut(g, nick(x - l / 2, y, x + l / 2, y + 0.3, 1.2), '#bd9a5c');
}
/* 보물 상자 */
const chest = (g, x, y, k = 1) => { g.save(); g.translate(x, y); g.scale(k, k); cut(g, [-10, 0.6, 11, 0.6, 20, 5, 0, 5.4], '#a98c56'); cut(g, [-11, -8, -10, -17, 10, -17, 11, -8], WOOD[3]); cut(g, [-9.4, -9, -8.6, -15.4, 8.6, -15.4, 9.4, -9], WOOD[2]); for (const [a, b, r, c] of [[-6, -9.6, 3, GOLD], [-1, -11, 3.4, '#ffe58c'], [4.6, -10, 3.2, GOLD], [7.4, -8.6, 2, '#e0a010'], [0, -8.4, 2.6, '#e0a010']]) cut(g, blob(a, b, r, 7, a), c); cut(g, blob(-3.4, -12.6, 1.9, 6), '#5ad0e6'); cut(g, blob(6, -12.4, 1.6, 6), '#ff5a6a'); cut(g, block(-11, -8.6, 11, 0, 0.5), WOOD[1]); cut(g, block(-11, -8.6, 11, -7, 0.4), WOOD[0]); cut(g, [3, -8.6, 11, -8.6, 11, 0, 1, 0], WOOD[2]); cut(g, block(-8.4, -8.6, -6.2, 0), GOLD); cut(g, block(6.2, -8.6, 8.4, 0), '#c47c0c'); cut(g, block(-2, -6.6, 2, -2.6, 0.4), GOLD); cut(g, block(-0.6, -5.4, 0.6, -3.6, 0.2), INK); g.restore(); };
const palm = (g, x, y, k = 1) => { g.save(); g.translate(x, y); g.scale(k, k); cut(g, [-2.4, 0, 2.8, 0, 4.4, -16, 9, -32, 6.6, -33, 1, -18], '#8a5a34'); cut(g, [0.6, 0, 2.8, 0, 4.4, -16, 9, -32, 8, -32.6, 3, -17], '#5f3a20'); for (const [a, b, c, d, col] of [[-12, -30, -17, -20, '#2c7a4a'], [-6, -40, -15, -39, '#3f9a5a'], [10, -44, 20, -44, '#3f9a5a'], [20, -36, 28, -28, '#2c7a4a'], [12, -30, 16, -19, '#22603c']]) cut(g, [8, -33.4, (8 + a) / 2 - 1, (b - 33) / 2 - 3, a, b, c, d, (8 + a) / 2 + 1, (b - 33) / 2 + 2.6], col); cut(g, blob(6.4, -31, 2, 7), '#5f3a20'); cut(g, blob(10, -30.6, 1.8, 7), '#8a5a34'); g.restore(); };
const MOVE = [['mole', 'spade', '삽', '보물 삽'], ['bomber', 'bones', '폭탄', '해골 폭탄'], ['robot', 'harpoon', '드릴', '작살'], ['archer', 'cannon', '새총', '대포'], ['mill', 'anchor', '맷돌', '닻'], ['clock', 'glass', '모래시계', '모래시계']];
const STAY = ['miner', 'club', 'sword', 'snips', 'mage', 'shield', 'hat', 'healer', 'broom', 'gong'], CALL = { miner: '곡괭이', club: '방망이', sword: '낫', snips: '엿가위', mage: '부채', shield: '솥뚜껑', hat: '갓', healer: '주전자', broom: '빗자루', gong: '징' };
const CREW = {
  crew(g) {
    bay(g); const th = SEA, o = (k, form, more = {}) => ({ k, form, look: [0.7, 0.1], dim: SEA.shade, ...more });
    palm(g, -3, 112, 1.16);
    put(g, 'harpoon', 37, 113, th, o(1.12, 1)); put(g, 'anchor', 146, 117, th, o(1.24, 2, { look: [-0.7, 0.1] }));
    put(g, 'cannon', 90, 116, th, o(1.36, 1, { look: [0.8, -0.1] }));
    put(g, 'spade', 20, 142, th, o(1.12, 0)); put(g, 'bones', 57, 144, th, o(1.2, 2, { slant: 0.12 })); chest(g, 93, 143, 1.05); put(g, 'glass', 128, 145, th, o(1.08, 1, { look: [-0.5, 0.2] }));
  },
  move(g) {
    cut(g, [0, 0, 172, 0, 172, 100, 0, 100], '#e9d9ab'); cut(g, [0, 0, 172, 0, 172, 21, 0, 21], '#14304a'); cut(g, [0, 66, 172, 66, 172, 100, 0, 100], SEA.floor); cut(g, [0, 21, 172, 21, 172, 44, 0, 44], '#cfc6ae');
    MOVE.forEach(([was, now, , name], i) => {
      const x = 15.4 + i * 28.2; if (i) cut(g, block(x - 14.6, 24, x - 13.6, 95), '#b8a67c');
      put(g, was, x - 1, 42, { ...CAVES[0], shade: '#a59b82' }, { k: 0.58, form: 0 });
      cut(g, turned([-3, -1.4, 0.2, -1.4, 0.2, -3.4, 4, 0, 0.2, 3.4, 0.2, 1.4, -3, 1.4], x, 48.6, Math.PI / 2, 0.92), INK);
      put(g, now, x + (now === 'cannon' ? -0.6 : 0), 85, SEA, { k: now === 'cannon' ? 0.74 : now === 'anchor' ? 0.68 : 0.82, form: i % 2 ? 2 : 1, look: [0.6, 0.1], dim: SEA.shade });
      digits(g, name, x, 96.4, name.length > 3 ? 6 : 7.2, INK);
    });
  },
  stay(g) {
    const th = CAVES[0]; plain(g, th, 11, 7); cut(g, [0, 0, 172, 0, 172, 21, 0, 21], '#2a1712');
    STAY.forEach((id, i) => { const x = 19 + (i % 5) * 33.4, y = 51 + Math.floor(i / 5) * 40.4; put(g, id, x, y, th, { k: 0.84, form: 1, look: [0.6, 0.1] }); digits(g, CALL[id], x, y + 8.4, 7, INK); });
  },
};
var SHEET = { title: '조선 열여섯을 나눈다', sub: '조선이 아닌 여섯은 해적으로 간다. 스킬은 그대로다', cards: [
  { big: 1, name: '해적', size: 32, dark: '#0a1c2a', text: '배와 보물과 화약. 여섯의 스킬이 그대로 어울린다', draw: CREW.crew },
  { wide: 200, name: '옮겨 가는 여섯', size: 20, dark: '#0a1c2a', text: '위가 지금, 아래가 새 모습', draw: CREW.move },
  { wide: 208, name: '남는 열', size: 20, dark: '#170c08', text: '테마마다 열이 안 넘으니 연장통이 한눈에 보인다', draw: CREW.stay },
] };
