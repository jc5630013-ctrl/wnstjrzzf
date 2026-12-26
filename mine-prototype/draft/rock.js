/* 회의 그림: 매달린 바위를 대신할 셋 */
const MOSS = CAVES[0];
const flat = (g, id, x, y, turn, th, k = 1) => { g.save(); g.translate(x, y); cut(g, blob(0, 1, 10 * k, 9, 0.3, 0.5), 'rgba(20,24,12,.22)'); g.scale(k * 1.16, k * 0.42); drawBug(g, id, { ...FOE, turn, run: 0.2, bite: 0.8 }); g.restore(); };
const puff = (g, x, y, r, a = 1) => { g.globalAlpha = a; cut(g, blob(x, y, r, 8, x), '#efe4bf'); cut(g, blob(x - r * 0.2, y - r * 0.24, r * 0.6, 7, y), '#fbf4da'); g.globalAlpha = 1; };
/* 굴러갈 길. 양쪽에 흰 토막이 이어진다 */
const lane = (g, x, y0, y1, w) => { cut(g, [x - w, y0, x + w, y0, x + w + 1, y1, x - w - 1, y1], 'rgba(20,24,12,.15)'); for (const m of [-1, 1]) for (let y = y0 + 3; y < y1 - 5; y += 11) { cut(g, block(x + m * w - 1.5, y + 0.8, x + m * w + 2, y + 7.6, 0.6), 'rgba(20,22,26,.5)'); cut(g, block(x + m * w - 1.4, y, x + m * w + 1.4, y + 6.6, 0.6), PAPER); } };
/* 나무 쐐기 */
const wedge = (g, x, y, k = 1, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); cut(g, [-7.6, 3.4, 7.6, 3.4, 7, -1.6, 3.4, -5.6, -3.4, -5.6, -7, -1.6], INK); cut(g, [-6.6, 2.4, 6.6, 2.4, 6, -1.4, 3, -4.6, -3, -4.6, -6, -1.4], '#c98a4a'); cut(g, [0.6, 2.4, 6.6, 2.4, 6, -1.4, 3, -4.6, 0.6, -4.6], '#8c5a2a'); cut(g, [-6, -1.4, -3, -4.6, 3, -4.6, 6, -1.4], '#eab472'); g.restore(); };
/* 손가락 대신 쓰는 누름 표시 */
const press = (g, x, y, r = 8) => { for (const [q, w, c] of [[r * 1.5, 1.2, 'rgba(255,246,224,.55)'], [r, 1.9, PAPER]]) cut(g, arc(x, y, q, q, w, 16), c); cut(g, blob(x, y, r * 0.42, 9), PAPER); };
const rowOf = (n, c) => c.repeat(n);
/* 굴 바닥과 벽. top은 벽이 차지하는 줄 수 */
const room = (g, th, w, h, isFloor, ox = 0, oy = 0) => { g.save(); g.translate(ox, oy); drawCave(g, w, h, isFloor, th, [-24, -24, w * 16 + 48, h * 16 + 48]); g.restore(); };
const ROCKS = {
  now(g) {
    const th = MOSS; room(g, th, 9, 9, (c, r) => r >= 3 && c >= 1 && c < 8, -20, -12);
    drawUnder(g, 52, 100, 21, 0.45); bug(g, 'spider', 45, 103, 0.4, th, 0.9); drawHung(g, 52, 92, 14, 14, 15, th, 0, 0);
  },
  shelf(g) {
    const th = MOSS; drawRock(g, th, [-10, -20, 190, 40]); room(g, th, 13, 9, (c, r) => r >= 4 && c >= 1 && !(c === 6 && r < 9) && c < 12, -17, -17);
    /* 왼쪽: 누르기 전. 벽 위에 앉은 바위를 쐐기가 막고 있다 */
    lane(g, 43, 60, 118, 15);
    bug(g, 'spider', 39, 78, 0.5, th, 0.98); bug(g, 'beetle', 49, 98, Math.PI - 0.5, th, 0.86);
    cut(g, blob(46, 47, 17, 11, 0.3, 0.5), 'rgba(10,20,14,.4)'); drawBoulder(g, 43, 33, 14.5, th); wedge(g, 43, 48.4, 1.1);
    put(g, 'miner', 14, 86, th, { k: 0.82, form: 1, look: [0.9, -0.2] });
    /* 오른쪽: 누른 뒤. 쐐기가 튀고 바위가 굴러 내려온다 */
    cut(g, [119, 60, 143, 60, 146, 100, 116, 100], 'rgba(20,24,12,.2)'); flat(g, 'spider', 127, 71, 0.5, th, 1);
    puff(g, 117, 86, 5, 0.9); puff(g, 146, 84, 4.4, 0.9); puff(g, 121, 78, 3.4, 0.8); puff(g, 143, 74, 3, 0.7); puff(g, 113, 93, 3.4, 0.8); puff(g, 150, 94, 3, 0.8);
    wedge(g, 151, 47, 0.86, 0.9); wedge(g, 110, 53, 0.5, -0.7);
    flat(g, 'beetle', 131, 109, Math.PI - 0.5, th, 0.96); g.save(); g.translate(131, 91); g.rotate(0.55); drawBoulder(g, 0, 0, 14.5, th); g.restore();
    for (const [x, y, x1, y1] of [[121, 60, 120, 69], [131, 58, 131, 68], [141, 60, 142, 69]]) cut(g, nick(x, y, x1, y1, 2), 'rgba(255,246,224,.75)');
    put(g, 'miner', 158, 112, th, { k: 0.82, form: 1, flip: true, joy: true });
  },
  prop(g) {
    const th = MOSS; room(g, th, 9, 9, (c, r) => r >= 4 && c >= 1 && c < 8, -20, -14);
    for (const [x, y, r, a] of [[35, 38, 8.4, 0.4], [51, 33, 10.4, 0], [68, 37.6, 8.8, 1.1], [44, 26.6, 6, 0.7]]) { g.save(); g.translate(x, y); g.rotate(a * 0.3); drawBoulder(g, 0, 0, r, th, r > 8); g.restore(); }
    const beam = (p, w, c, d) => { cut(g, strip(p, w + 2), INK); cut(g, strip(p, w), c); cut(g, strip(p.map((v, i) => i % 2 ? v + (p[1] === p[3] ? w * 0.24 : 0) : v + (p[1] === p[3] ? 0 : w * 0.24)), w * 0.5), d); };
    cut(g, [29, 89, 78, 89, 92, 96, 40, 97], 'rgba(20,24,12,.24)'); drawUnder(g, 52, 88, 19, 0.3);
    beam([31, 88, 31, 50], 5, '#c98a4a', '#9a6230'); beam([74, 88, 74, 50], 5, '#b87a3c', '#80501f'); beam([23, 48, 82, 48], 6.4, '#dba05c', '#a4692f'); beam([31, 60, 40, 50.5], 3, '#b87a3c', '#80501f'); beam([74, 60, 65, 50.5], 3, '#b87a3c', '#80501f');
    bug(g, 'spider', 45, 84, 0.4, th, 0.86); bug(g, 'bat', 60, 92, 0, th, 0.8, { up: 5 }); put(g, 'club', 90, 100, th, { k: 0.76, form: 1, flip: true, tilt: 0.16, look: [0.9, 0] });
  },
  pillar(g) {
    const th = MOSS; room(g, th, 9, 9, (c, r) => r >= 3 && c >= 1 && c < 8, -20, -16);
    /* 넘어질 자리 */
    cut(g, [34, 82, 96, 79, 97, 101, 34, 98], 'rgba(20,24,12,.17)'); for (const [y, s] of [[80.6, -0.05], [99.6, 0.05]]) for (let x = 40; x < 92; x += 11) { cut(g, block(x, y + (x - 40) * s - 1 + 0.9, x + 7, y + (x - 40) * s + 2.2, 0.6), 'rgba(20,22,26,.5)'); cut(g, block(x, y + (x - 40) * s - 1.2, x + 6.6, y + (x - 40) * s + 1.3, 0.6), PAPER); }
    bug(g, 'spider', 60, 90, Math.PI, th, 0.88); bug(g, 'beetle', 82, 89, Math.PI, th, 0.76);
    /* 기둥 */
    g.save(); g.translate(26, 95); cut(g, blob(1, 0, 15, 10, 0.2, 0.45), 'rgba(20,24,12,.4)'); g.rotate(0.07);
    const P = [-10.6, 1, -9, -14, -10.4, -30, -8.6, -46, -9.6, -57, 8.4, -58, 9.6, -44, 8.2, -30, 9.8, -14, 10.8, 1]; cut(g, P, INK, 0.4, 0.4, 1.08); cut(g, P, mix(th.rock, th.edge, 0.4)); cut(g, [1.4, 1, 0.6, -14, 1.6, -30, 0.8, -46, 1.6, -57.6, 8.4, -58, 9.6, -44, 8.2, -30, 9.8, -14, 10.8, 1], mix(th.rock, th.face, 0.34)); cut(g, blob(-0.6, -57.6, 9.6, 9, 0.2, 0.42), mix(th.rock, th.edge, 0.86));
    cut(g, nick(-9.6, -9, 1, -13, 2.4), INK); cut(g, nick(1, -13, 9.8, -8.4, 2.4), INK); cut(g, nick(0, -12, 3.4, -4, 1.6), INK); cut(g, nick(-6, -40, -3, -28, 1.5), th.face); for (const [x, y, l] of [[-7.6, -55, 8], [-2.4, -54.4, 5], [4.6, -54.6, 9]]) cut(g, nick(x, y, x + 0.6, y + l, 2.8), LEAF); g.restore();
  },
};
