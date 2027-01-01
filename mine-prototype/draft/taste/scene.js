/* 회의 그림의 두 장면: 속을 모르는 돌, 한 굴 두 패. 가로 134.4, 세로는 부르는 쪽이 정한다 */
const STONE = { body: '#8e9aa6', lit: '#c6d0d8', low: '#64707d', deep: '#414b57', in: '#2a2230' }, GLOW = ['#ffc526', '#ffe58c', '#fffbe0'];
const jag = (r, y0, amp, n = 7) => Array.from({ length: n + 1 }, (_, i) => [-r * 0.98 + i / n * r * 1.96, y0 + (i % 2 ? -amp : amp) * (0.7 + (i * 37 % 10) / 20)]);
const shellOf = (r, n = 16) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + 0.1, s = Math.sin(a), c = Math.cos(a); return [c * r * (s < 0 ? 0.9 - 0.16 * s * s : 0.98), s * r * (s < 0 ? 1.16 : 0.92)]; });
/* 돌 껍질을 칠한다. p는 자르고 남은 껍질의 꼴이다 */
function shell(g, p, r, seed = 0) {
  cut(g, p, STONE.body); g.save(); trace(g, p); g.clip();
  cut(g, [r * 0.3, -r * 1.4, r * 0.44, -r * 0.3, r * 0.16, r * 0.4, -r * 0.5, r * 0.8, -r, r * 1.4, r * 1.6, r * 1.4, r * 1.6, -r * 1.4], STONE.low);
  cut(g, [-r * 1.3, r * 0.06, -r * 0.66, -r * 0.1, -r * 0.34, -r * 0.62, r * 0.1, -r * 0.86, r * 0.1, -r * 1.5, -r * 1.5, -r * 1.5], STONE.lit);
  for (let i = 0; i < 7; i++) { const a = spot(i, seed, 401) * 6.28, d = 0.25 + spot(i, seed, 402) * 0.6, x = Math.cos(a) * d * r, y = Math.sin(a) * d * r; cut(g, blob(x, y, r * (0.06 + spot(i, seed, 403) * 0.08), 6, i), x > 0 ? STONE.deep : STONE.low); }
  g.restore();
}
/* 금이 간 돌. lines는 금이 지나는 점들, w는 벌어진 정도 */
function cracked(g, x, y, r, seed, lines, w, tilt = 0) {
  g.save(); g.translate(x, y - r * 0.92); g.rotate(tilt);
  const p = shellOf(r).flat(); cut(g, p, INK, r * 0.04, r * 0.08, 1.07); shell(g, p, r, seed); g.save(); trace(g, p); g.clip();
  for (const l of lines) { const q = l.map(v => v * r); cut(g, strip(q, w * 2.3), STONE.deep); cut(g, strip(q, w * 1.4), GLOW[0]); cut(g, strip(q, w * 0.72), GLOW[2]); }
  g.restore(); g.restore();
}
/* 쪼개진 돌. 아래는 그릇처럼 남고 뚜껑은 튀어 오른다. inside가 그 사이에서 나온다 */
function burst(g, x, y, r, seed, cap, inside, glow = GLOW) {
  const all = shellOf(r), z = jag(r, -r * 0.06, r * 0.15), low = [...z, ...all.filter(p => p[1] > r * 0.06 && p[0] > 0).sort((a, b) => a[1] - b[1]), ...all.filter(p => p[1] > r * 0.06 && p[0] <= 0).sort((a, b) => b[1] - a[1])].flat();
  const top = [...z.slice().reverse(), ...all.filter(p => p[1] < -r * 0.16 && p[0] <= 0).sort((a, b) => b[1] - a[1]), ...all.filter(p => p[1] < -r * 0.16 && p[0] > 0).sort((a, b) => a[1] - b[1])].flat();
  g.save(); g.translate(x, y - r * 0.92);
  cut(g, blob(r * 0.1, r * 0.86, r * 1.1, 10, 0.2, 0.3), 'rgba(20,12,8,.3)');
  /* 새어 나오는 빛 */
  g.globalAlpha = 0.34; for (const [a, l, w] of [[-2.5, 2.3, 0.26], [-2, 2.7, 0.3], [-1.5, 2.9, 0.34], [-1, 2.7, 0.3], [-0.6, 2.3, 0.24]]) cut(g, [-r * 0.2, 0, Math.cos(a - w / 2) * r * l, Math.sin(a - w / 2) * r * l, Math.cos(a + w / 2) * r * l, Math.sin(a + w / 2) * r * l, r * 0.2, 0], glow[1]); g.globalAlpha = 1;
  cut(g, blob(0, -r * 0.02, r * 0.94, 12, 0.1, 0.34), STONE.in); cut(g, blob(0, r * 0.02, r * 0.74, 10, 0.3, 0.32), glow[0]); cut(g, blob(0, r * 0.03, r * 0.5, 9, 0.1, 0.3), glow[2]);
  inside(g, r);
  cut(g, low, INK, 0, r * 0.07, 1.05); shell(g, low, r, seed); cut(g, strip(z.flat(), r * 0.07), STONE.lit);
  g.save(); g.translate(cap[0] * r, cap[1] * r); g.rotate(cap[2]); cut(g, top, INK, r * 0.03, r * 0.06, 1.05); shell(g, top, r, seed + 3); g.restore();
  g.restore();
}
const nuggets = (g, list) => { for (const [x, y, k, a, id = 'gold'] of list) { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); if (id === 'coin') drawCoin(g); else drawGem(g, id); g.restore(); } };
/* 안전모를 쓴 병아리. 작은 곡괭이를 들었다 */
function chick(g, x, y, k, o = {}) {
  g.save(); g.translate(x, y); g.scale((o.flip ? -1 : 1) * k, k);
  cut(g, strip([-2.4, -1.4, -3, 1.6, -5, 1.8], 1.1), '#d9781a'); cut(g, strip([2.2, -1.4, 2.2, 1.6, 0.4, 1.8], 1.1), '#d9781a');
  const body = [-7.4, -6, -7.2, -12, -4, -16.4, 1.6, -17, 5.6, -14, 7, -9.6, 10.4, -10.6, 8.8, -4.4, 4.4, -0.6, -3, -0.4];
  cut(g, body, '#f2b51f', 0.5, 0.7); cut(g, body, '#ffd84a'); g.save(); trace(g, body); g.clip(); cut(g, [3, -20, 20, -20, 20, 4, -4, 4, 1.6, -5], '#e6a81c'); cut(g, [-12, -6, -6.4, -8, -3, -14, 1, -20, -12, -20], '#ffec9a'); g.restore();
  cut(g, [-6.6, -11.2, -11.4, -9.2, -6.2, -7.6], '#ff7a1a'); cut(g, [-6.6, -9.4, -11.4, -9.2, -6.2, -7.6], '#c9500c');
  cut(g, blob(-3.4, -11.2, 2.5, 9), PAPER); cut(g, blob(-4.1, -11, 1.45, 8), INK); cut(g, blob(-4.6, -11.6, 0.5, 6), PAPER);
  /* 안전모 */
  const hat = [-7.4, -14.2, -5.6, -19.4, -0.6, -21.6, 4.4, -19.6, 6.6, -14.2]; cut(g, hat, '#e8492e'); cut(g, [0.4, -21.6, 4.4, -19.6, 6.6, -14.2, 2.4, -14.2], '#a82a18'); cut(g, [-7.4, -14.2, -5.6, -19.4, -3, -20.6, -4.6, -14.2], '#ff8a6a'); cut(g, block(-9.6, -15, 8, -12.9, 0.8), '#c93a22'); cut(g, blob(-4.6, -17, 2, 8), '#fff3b0');
  /* 곡괭이 */
  g.save(); g.translate(-5.6, -4.4); g.rotate(o.swing ?? -0.5); cut(g, strip([0, 2, 0, -9], 1.5), '#8a5a2c'); cut(g, [-6.4, -6.2, -3, -9.6, 0, -10.4, 3.4, -9.6, 6.8, -6.4, 2.6, -7.8, -2.4, -7.8], '#b4c3cb'); cut(g, [-6.4, -6.2, -3, -9.6, 0, -10.4, 0, -9, -3.2, -8.2], '#f2f6f7'); g.restore();
  cut(g, [-1, -7.6, 4.4, -8.4, 3.4, -4, -2.6, -3.2], '#f2b51f');
  g.restore();
}
const clock = (g, x, y, r, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); cut(g, block(-r * 0.2, -r * 1.5, r * 0.2, -r, 0.2), '#a8640a'); cut(g, blob(0, 0, r * 1.16, 14), '#8a5200'); cut(g, blob(-r * 0.04, -r * 0.06, r * 1.06, 14), GOLD); cut(g, blob(0, 0, r * 0.82, 14), PAPER); cut(g, strip([0, 0, 0, -r * 0.58], r * 0.16), INK); cut(g, strip([0, 0, r * 0.4, r * 0.1], r * 0.16), RED); cut(g, blob(0, 0, r * 0.13, 7), INK); g.restore(); };
/* 나. 속을 모르는 돌 */
function sceneStone(g, w, h) {
  const th = CAVES[1]; g.save(); g.translate(-5, -9); drawCave(g, 9, 6, () => true, th, [-20, -20, w + 60, h + 60]); g.restore();
  const base = h * 0.88, r = 9.4;
  g.globalAlpha = 0.55; for (const [a, l, q] of [[-2.7, 20, 0.16], [-2.05, 23, 0.2], [-1.35, 24, 0.2], [-0.7, 21, 0.17]]) cut(g, [14.6, base - 11, 14.6 + Math.cos(a - q) * l, base - 11 + Math.sin(a - q) * l, 14.6 + Math.cos(a + q) * l, base - 11 + Math.sin(a + q) * l], '#ffe58c'); g.globalAlpha = 1;
  cut(g, blob(16, base + 0.2, r * 1.06, 10, 0.2, 0.3), 'rgba(20,12,8,.3)');
  cracked(g, 14.6, base, r, 1, [[-0.96, -0.3, -0.52, -0.02, -0.22, -0.34, 0.1, 0.06, 0.42, -0.24, 0.84, 0.02], [0.1, 0.06, -0.1, 0.42, 0.16, 0.74], [-0.22, -0.34, -0.1, -0.72]], 1.7, -0.06);
  for (const [x, y, q] of [[4.4, base - 20, 1.6], [26, base - 22, 1.9], [17, base - 27, 1.3]]) cut(g, star4(x, y, q), GOLD);
  const L = [-1.02, -1.86, -0.62];
  burst(g, 41, base, r, 2, L, (g, r) => { nuggets(g, [[-4.6, -12, 0.6, 0.3], [5.4, -17, 0.7, -0.5], [0.6, -8, 0.86, 0.1], [11, -10, 0.52, 0.7], [-10.4, -5, 0.46, -0.4], [2, -25, 0.5, 0.2, 'coin'], [12, -20, 0.44, 0.3, 'diamond'], [6.4, -6, 0.6, 0.9], [-5.4, -4.4, 0.6, 0.5]]); });
  burst(g, 69, base, r, 5, L, (g, r) => { chick(g, 0, 2.4, 0.98, { swing: -0.3, flip: true }); });
  burst(g, 96, base, r, 7, L, (g, r) => { clock(g, 0.6, -7.2, 6.4, 0.14); });
  burst(g, 120.6, base, r, 9, L, (g, r) => { bug(g, 'centipede', 1.4, -6, -1.5, th, 0.72, { up: 2 }); }, ['#d92c1b', '#ff8a5a', '#ffe2b0']);
}
/* 다. 한 굴 두 패 */
function sceneTeams(g, w, h) {
  const th = CAVES[0], map = ['.........', '.........', '.........', '...goo...', '...ggg...', '.........', '.........'];
  g.save(); g.translate(-4.8, -3); dig(g, th, map.join('\n'), { g: 'gold', o: 'diamond' }); g.restore();
  const dark = (id, x, y, o = {}) => { g.save(); g.translate(x, y); g.scale(-1, 1); const s = { ...inks('#6b46a6', th), look: [0.6, 0.05], t: 1.4, slant: 0.42, white: '#ffe58c', ...o }; castTool(g, id, { ...s, tilt: o.tilt }, th.shade); if (o.tilt) g.rotate(o.tilt); drawTool(g, id, s); g.restore(); };
  put(g, 'sword', 14, 51, th, { slant: 0.3 }); put(g, 'miner', 33, 53, th, { tilt: 0.4, slant: 0.3 }); put(g, 'shield', 24, 74, th, { slant: 0.3 });
  dark('mole', 98, 50, { slant: -0.2, lid: 0.45, look: [-0.5, 0.5] }); dark('bomber', 120, 53); dark('club', 109, 77);
  shards(g, [[46, 33, 1.1], [44, 29, 0.8], [49.6, 30, 0.9], [50, 35, 0.8]], ['#ffc526', '#fff0a8', '#c47c0c']);
  /* 멈춰 선 상대가 떨어뜨린 금이 우리 쪽으로 날아온다 */
  for (const [x0, y0, x1, y1, q] of [[91, 30, 80, 26, 1.7], [79, 27, 67, 26.4, 1.7], [67, 28, 57, 32, 1.5]]) cut(g, nick(x0, y0, x1, y1, q), 'rgba(255,246,224,.75)');
  nuggets(g, [[79, 31, 0.62, -0.4], [66, 30.4, 0.7, 0.3], [55.6, 37, 0.6, 0.9]]);
  for (const [a, b, q] of [[89, 21, 1.5], [97, 17.6, 1.9], [105.4, 20.6, 1.5]]) cut(g, star4(a, b, q), GOLD);
  /* 두 패가 캔 수 */
  const l = 17, r = w - 17, m = l + (r - l) * 0.58;
  cut(g, block(l - 1.4, 3, r + 1.4, 13.8, 1.6), INK); cut(g, block(l, 4.4, m + 1.6, 12.4, 0.6), '#f08a2c'); cut(g, block(l, 4.4, m + 1.6, 6, 0.3), '#ffb76a'); cut(g, block(m - 1.6, 4.4, r, 12.4, 0.6), '#6b46a6'); cut(g, block(m - 1.6, 4.4, r, 6, 0.3), '#9a7ad0');
  cut(g, [m - 2.4, 2.8, m + 2.4, 2.8, m + 1, 8.4, m + 2.4, 14, m - 2.4, 14, m - 3.8, 8.4], PAPER);
  digits(g, '18', l + 8, 11.5, 8, PAPER, INK); digits(g, '13', r - 8, 11.5, 8, PAPER, INK);
}
