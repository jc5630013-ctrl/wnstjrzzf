/* 회의 그림: 도깨비 체스와 굴 건너기 */
const icon = (g, name, x, y, k, col) => { for (const p of ICONS[name]) cut(g, p, col, x, y, k); };
/* 두 갈래 단추. on이면 고른 것 */
const button = (g, x, y, w, h, text, name, on) => {
  cut(g, block(x + 0.8, y + 1.4, x + w + 0.8, y + h + 2.2, 2.4), 'rgba(4,8,12,.5)'); cut(g, block(x, y, x + w, y + h, 2.4), on ? '#b97c0a' : '#8f7c58'); cut(g, block(x, y, x + w, y + h - 3, 2.4), on ? GOLD : '#efdfba'); cut(g, block(x + 1.4, y, x + w - 1.4, y + 1.5, 0.7), on ? '#ffe9a0' : '#fffaf0');
  icon(g, name, x + 11, y + (h - 3) / 2, 0.6, INK); digits(g, text, x + 11 + (w - 11) / 2 + 1, y + (h - 3) / 2 + 4.1, 11.8, INK); g.textAlign = 'left';
};
const SIDE = { ours: ['#fff3d2', '#c5a56c', '#ffffff', '#8d6f3e'], theirs: ['#424b5e', '#1b2029', '#74819a', '#0c0f14'] };
/* 폰은 그냥 폰이다. 눈이 없다 */
const pawn = (g, x, y, k, side, tilt = 0, lift = 0) => {
  const [a, b, c, d] = SIDE[side]; g.save(); g.translate(x, y); g.scale(k, k); cut(g, blob(5, 0.6, 10.4, 10, 0.2, 0.36), 'rgba(28,14,4,.36)'); g.translate(0, -lift); g.rotate(tilt);
  cut(g, [-7.4, -2.4, 7.4, -2.4, 7.4, 0.4, 5, 2.4, -5, 2.4, -7.4, 0.4], d); cut(g, [-7.4, -2.6, -5, -4.8, 5, -4.8, 7.4, -2.6, 5, -0.6, -5, -0.6], a); cut(g, [0.6, -0.6, 0.6, -4.8, 5, -4.8, 7.4, -2.6, 5, -0.6], b);
  cut(g, [-4.6, -3, -2.3, -12, 2.3, -12, 4.6, -3], a); cut(g, [0.4, -3, 0.4, -12, 2.3, -12, 4.6, -3], b); cut(g, block(-4.7, -13.6, 4.7, -11.2, 0.9), a); cut(g, block(0.4, -13.6, 4.7, -11.2, 0.9), b);
  cut(g, blob(0, -17.6, 5.4, 10, 0.3), b); cut(g, [-5.2, -18.8, -3, -22, 0.8, -22.8, 2.2, -19, 0.4, -14.6, -2.4, -12.8, -4.8, -15], a); cut(g, [-5.2, -18.8, -3, -22, 0.8, -22.8, 0.6, -21.4, -2.4, -20.4, -4, -17.6], c); g.restore();
};
/* 받침에 올린 연장. 받침 색이 편이다 */
const piece = (g, id, x, y, k, side, th, o = {}) => {
  const [a, b, c, d] = SIDE[side]; g.save(); g.translate(x, y); g.scale(k, k); cut(g, blob(4.6, 1.4, 12.6, 11, 0.2, 0.36), 'rgba(28,14,4,.36)'); cut(g, [...blob(0, 1.6, 10.6, 12, 0, 0.36)], d); cut(g, blob(0, -0.6, 10.6, 12, 0, 0.36), a); cut(g, blob(1.4, -0.3, 7.6, 11, 0, 0.32), b); g.restore();
  put(g, id, x, y - 0.8 * k, th, { k: k * 0.92, form: 1, air: true, ...o });
  if (o.crown) drawCrown(g, x + o.crown[0] * k, y - o.crown[1] * k, k * 0.82, o.crown[2] || 0);
};
const PLAY2 = {
  chess(g) {
    const H = 170, th = { ...CAVES[2], shade: '#8a5c30' }; cut(g, [0, 0, 172, 0, 172, H, 0, H], '#15293a'); moon(g, 153, 22, 7.4); for (const [x, y, r] of [[14, 14, 1.2], [30, 26, 0.8], [128, 12, 0.9], [118, 27, 0.7]]) cut(g, star4(x, y, r * 1.5), '#cfe0dc');
    cut(g, [0, 44, 22, 31, 40, 40, 62, 28, 88, 38, 112, 27, 138, 40, 156, 34, 172, 42, 172, H, 0, H], '#22405a'); cut(g, [0, 58, 30, 47, 70, 54, 120, 46, 172, 56, 172, H, 0, H], '#2f5a5c'); cut(g, [0, 88, 40, 80, 130, 84, 172, 78, 172, H, 0, H], '#3f6f5e');
    /* 판 */
    const R = 5, C = 5, y0 = 42, y1 = 134, yAt = r => y0 + (y1 - y0) * Math.pow(r / R, 1.13), wAt = y => 118 + (y - y0) / (y1 - y0) * 40, at = (c, r) => { const y = yAt(r); return [86 + (c - C / 2) / C * wAt(y), y]; }, quad = (c, r, w = 1) => [...at(c, r), ...at(c + w, r), ...at(c + w, r + 1), ...at(c, r + 1)];
    cut(g, [24, 38.6, 148, 38.6, 169.6, 138, 169.6, 145, 2.4, 145, 2.4, 138], '#2a1608'); cut(g, [24, 37.6, 148, 37.6, 169.6, 138, 2.4, 138], '#7a4a24'); cut(g, [24, 37.6, 148, 37.6, 148.6, 40, 23.4, 40], '#b07c48');
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { cut(g, quad(c, r), (r + c) % 2 ? '#a8733e' : '#ecd09a'); if (spot(c, r, 7) > 0.5) { const [x, y] = at(c + 0.24 + spot(c, r, 3) * 0.3, r + 0.7); cut(g, nick(x, y, x + 6, y - 0.6, 0.9), (r + c) % 2 ? '#925f30' : '#d9b97c'); } }
    /* 낫의 스킬이 닿는 세 칸 */
    cut(g, quad(1, 1, 3), 'rgba(255,60,40,.52)'); for (const c of [2, 3]) { const [a, b] = at(c, 1), [d, e] = at(c, 2); cut(g, strip([a, b, d, e], 0.9), 'rgba(120,20,10,.5)'); }
    /* 움직일 수 있는 칸 */
    for (const [c, r] of [[1, 2], [3, 2]]) { const [x, y] = at(c + 0.5, r + 0.52); cut(g, blob(x + 0.5, y + 0.9, 4, 10, 0, 0.6), 'rgba(40,20,6,.5)'); cut(g, blob(x, y, 3.8, 10, 0, 0.6), PAPER); }
    const L = [], add = (c, r, f) => { const [x, y] = at(c + 0.5, r + 0.72), k = 0.74 + (y - y0) / (y1 - y0) * 0.2; L.push([y, () => f(x, y, k)]); }, foe = (id, c, r, o) => add(c, r, (x, y, k) => piece(g, id, x, y, k, 'theirs', th, { look: [-0.2, 0.7], ...o })), our = (id, c, r, o) => add(c, r, (x, y, k) => piece(g, id, x, y, k, 'ours', th, { look: [0.1, -0.8], ...o }));
    foe('trident', 0, 0); foe('demon', 1, 0); foe('angel', 2, 0, { crown: [0, 27, 0] }); foe('grail', 3, 0); add(0, 1, (x, y, k) => pawn(g, x, y, k, 'theirs')); add(4, 1, (x, y, k) => pawn(g, x, y, k, 'theirs'));
    add(1, 1, (x, y, k) => pawn(g, x - 1, y, k, 'theirs', -0.5, 2)); add(3, 1, (x, y, k) => pawn(g, x + 3, y + 1, k, 'theirs', 0.62, 3));
    our('sword', 2, 2, { form: 2, tilt: 0.12 }); for (const c of [0, 1, 4]) add(c, 3, (x, y, k) => pawn(g, x, y, k, 'ours'));
    our('shield', 0, 4); our('miner', 2, 4, { crown: [0, 26, 0] }); our('healer', 3, 4); our('mage', 4, 4);
    for (const [, f] of L.sort((a, b) => a[0] - b[0])) f();
    const [sx, sy] = at(2.5, 1.66); cresc(g, sx, sy + 6, 33, -2.72, -0.42, 7, PAPER, 0.42); drawGlint(g, sx - 27, sy - 7, 6, GOLD); drawGlint(g, sx + 29, sy - 6, 7, GOLD);
    button(g, 33, 149.6, 66, 17, '움직이기', 'swap'); button(g, 103, 147.6, 62, 19, '스킬', 'blade', true);
  },
  road(g) {
    const H = 170, th = CAVES[2], X = i => 9 + i * 17.2, Y = i => 144 - i * 19.4;
    cut(g, [0, 0, 172, 0, 172, H, 0, H], th.floor); drawRock(g, th, [0, 0, 172, 30]);
    /* 맨 위: 나가는 문 */
    const wall = [0, 27, 26, 29, 60, 26.6, 96, 29.4, 130, 27, 172, 29, 172, 47, 130, 45.4, 90, 48, 50, 45.6, 0, 47.4]; cut(g, wall, th.face); cut(g, [0, 25.6, 26, 27.6, 60, 25.2, 96, 28, 130, 25.6, 172, 27.6, 172, 30, 130, 28.2, 96, 30.6, 60, 27.8, 26, 30.2, 0, 28.2], th.edge);
    cut(g, [98, 48, 98, 27, 103, 22.6, 121, 22.6, 126, 27, 126, 48], '#5c3015'); cut(g, [101.4, 48, 101.4, 29, 105, 26, 119, 26, 122.6, 29, 122.6, 48], '#fff3c4'); cut(g, [101.4, 48, 104.4, 48, 104.4, 30.4, 107, 28.6, 119, 28.4, 122.6, 29, 119, 26, 105, 26, 101.4, 29], GOLD); cut(g, [98, 47.6, 126, 47.6, 137, 62, 90, 62], 'rgba(255,240,180,.5)');
    /* 길마다 바탕 */
    const band = (i, col, more) => { const y = Y(i); cut(g, [0, y - 19.6, 172, y - 19.6, 172, y + 0.4, 0, y + 0.4], col); more?.(y); };
    for (const i of [0, 2, 4]) { const y = Y(i); for (const [x, w, d] of [[20, 14, 6], [64, 18, 13], [118, 16, 5], [152, 12, 14]]) cut(g, nick(x - w / 2 + i * 5, y - d, x + w / 2 + i * 5, y - d + 0.4, 1.2), mix(th.floor, th.shade, 0.5)); }
    band(1, '#a8794c', y => { cut(g, [0, y - 19.6, 172, y - 19.6, 172, y - 17.4, 0, y - 17.4], '#7c5230'); for (let x = -2; x < 172; x += 10) { cut(g, [x, y - 16, x + 5, y - 16, x + 4, y - 1, x - 1.4, y - 1], '#4a2c14'); cut(g, [x, y - 16, x + 5, y - 16, x + 4.8, y - 14, x - 0.2, y - 14], '#8a5a30'); } for (const v of [-13.4, -5.4]) { cut(g, [0, y + v, 172, y + v, 172, y + v + 2.2, 0, y + v + 2.2], '#4c565e'); cut(g, [0, y + v, 172, y + v, 172, y + v + 0.9, 0, y + v + 0.9], '#d3dce0'); } });
    band(3, '#f0561e', y => { cut(g, [0, y - 19.6, 172, y - 19.6, 172, y - 15.4, 140, y - 14.4, 96, y - 16, 40, y - 14.2, 0, y - 15.6], '#8a2410'); for (const [x, d, w, c] of [[14, 8, 22, '#ffb02e'], [44, 3.4, 16, '#ff8a2a'], [88, 10.4, 18, '#ffb02e'], [104, 3, 22, '#ffd45c'], [140, 11, 14, '#ff8a2a'], [164, 5, 14, '#ffb02e']]) cut(g, nick(x - w / 2, y - d, x + w / 2, y - d + 0.3, 2), c); cut(g, [0, y - 0.8, 40, y - 1.8, 96, y - 0.4, 140, y - 1.6, 172, y - 0.6, 172, y + 0.6, 0, y + 0.6], '#ffd45c'); });
    const slab = (x, y) => { cut(g, [x - 8.4, y - 9, x - 5, y - 13.6, x + 5.6, y - 14, x + 9, y - 9.6, x + 8, y - 4, x + 2, y - 0.8, x - 6.4, y - 1.6, x - 9, y - 5], '#3a1a12'); cut(g, [x - 8.4, y - 10, x - 5, y - 14.6, x + 5.6, y - 15, x + 9, y - 10.6, x + 7, y - 5.4, x + 1, y - 3.6, x - 6.6, y - 4.8], '#6b4a40'); cut(g, [x - 8.4, y - 10, x - 5, y - 14.6, x + 5.6, y - 15, x + 2, y - 11.4, x - 5, y - 10.4], '#8f6a5a'); };
    for (const i of [0.6, 4, 7.4]) slab(X(i), Y(3));
    const next = (i, row, dir, n = 1) => { for (let q = 0; q < n; q++) { const x = X(i) + dir * q * 17.2, y = Y(row) - 9.6, d = dir * 4.4; cut(g, block(x - 7.4, y - 7.6, x + 7.4, y + 7.6, 1.6), 'rgba(255,60,40,.42)'); cut(g, [x - d, y - 5, x - d * 0.1, y - 5, x + d * 0.9, y, x - d * 0.1, y + 5, x - d, y + 5, x, y], '#ff4a36'); } };
    /* 광차가 온다 */
    next(6, 1, -1); const cx = X(8) - 2, cy = Y(1) - 4; cut(g, [cx - 14, cy + 1, cx + 14, cy + 1, cx + 24, cy + 5, cx - 6, cy + 6], 'rgba(30,14,4,.36)'); for (const [a, b, r, c] of [[-7, 15, 4.4, GOLD], [0, 17.4, 5, '#5ad0e6'], [7, 15, 4.6, '#cfd8dc'], [3, 14, 4, '#e38a4a'], [-3, 14, 4, GOLD]]) { cut(g, blob(cx + a, cy - b, r, 7, a), c); cut(g, blob(cx + a - 1, cy - b - 1.2, r * 0.5, 5), PAPER); } cut(g, [cx - 15, cy - 14.6, cx + 15, cy - 14.6, cx + 11, cy, cx - 11, cy], '#6d7884'); cut(g, [cx + 1, cy - 14.6, cx + 15, cy - 14.6, cx + 11, cy, cx + 1, cy], '#4c565e'); cut(g, [cx - 15.6, cy - 15.4, cx + 15.6, cy - 15.4, cx + 15, cy - 12.6, cx - 15, cy - 12.6], '#9aa5ae'); for (const x of [-7, 7]) { cut(g, blob(cx + x, cy + 0.6, 4, 9), INK); cut(g, blob(cx + x, cy + 0.6, 1.8, 7), '#9aa5ae'); } for (const [a, b] of [[17, 11], [19, 6], [17.4, 2]]) cut(g, nick(cx + a, cy - b, cx + a + 9, cy - b + 0.2, 1.7), 'rgba(255,246,224,.85)');
    /* 벌레들 */
    next(5.86, 2, -1); bug(g, 'beetle', X(7.24), Y(2) - 7, Math.PI, th, 0.96); next(0.24, 4, -1); bug(g, 'spider', X(1.44), Y(4) - 7, Math.PI, th, 0.96); next(1.7, 2, 1);
    bug(g, 'ant', X(0.5), Y(2) - 7, 0, th, 1.06);
    /* 덱이 줄지어 건넌다 */
    put(g, 'healer', X(2.9), Y(0) - 3.4, th, { k: 0.86, form: 1, look: [0.2, -0.8] }); put(g, 'sword', X(4), Y(1) - 4.6, th, { k: 0.86, form: 1, look: [0.8, 0], dim: '#6b4524' });
    for (const [q, r] of [[0.1, 1.2], [0.32, 1.5], [0.55, 1.8]]) { const y = Y(2) - 4 - q * 19.4; cut(g, blob(X(4) - 12 + q * 6, y - Math.sin(q * 3.14) * 8, r, 6), PAPER); } cut(g, blob(X(4), Y(3) - 8.8, 7, 9, 0.2, 0.5), 'rgba(30,10,4,.5)');
    put(g, 'miner', X(4), Y(3) - 16, th, { k: 0.94, form: 1, air: true, tilt: 0.12, look: [0.2, -0.7] });
    const ore = [X(7.4), Y(4) - 3.4]; cut(g, blob(ore[0] + 2, ore[1] + 0.6, 7.4, 9, 0.2, 0.44), 'rgba(60,30,10,.36)'); for (const [a, b, r, c] of [[-3.4, 3, 4, '#d99414'], [3.6, 3, 4.2, '#c47c0c'], [0, 5.6, 5, GOLD]]) cut(g, blob(ore[0] + a, ore[1] - b, r, 7, a), c); cut(g, blob(ore[0] - 1.4, ore[1] - 7.4, 2.2, 5), '#fff0a8');
    /* 아래 단추 */
    cut(g, [0, 144.6, 172, 144.6, 172, H, 0, H], '#2a1712'); cut(g, [0, 144.6, 172, 144.6, 172, 146, 0, 146], th.edge); button(g, 33, 148.8, 66, 18.4, '뛰기', 'up', true); button(g, 103, 150, 62, 17, '스킬', 'blade');
  },
};
const SHEET = { title: '한 차례에 하나씩', sub: '움직일지 스킬을 쓸지 고른다', cards: [
  { no: 21, wide: 340, name: '도깨비 체스', size: 27, text: '폰은 그냥 폰이고, 뒷줄은 내 덱이다<br>대장을 먼저 잡으면 이긴다', draw: PLAY2.chess },
  { no: 22, wide: 340, name: '굴 건너기', size: 27, dark: '#2a1208', text: '한 칸 뛰면 광차와 벌레도 한 칸 움직인다<br>길이 막히면 뛰는 대신 스킬을 쓴다', draw: PLAY2.road },
] };
