/* 회의 그림의 공통 도구. 한 장면은 가로 104, 세로 120이다 */
const roleOf = id => (HEROES.find(h => h.id === id) || EXTRA[id]).role;
const EXTRA = {};
const dyed = (role, th, more = {}) => ({ ...inks(ROLES[role].color, th), look: [0.6, 0.05], t: 1, ...more });
const put = (g, id, x, y, th, o = {}) => { const s = dyed(o.role || roleOf(id), th, o); g.save(); g.translate(x, y); if (o.k) g.scale(o.k, o.k); if (!o.air) castTool(g, id, { ...s, tilt: o.tilt }, o.dim || th.shade); if (o.lift) g.translate(0, -o.lift); if (o.flip) g.scale(-1, 1); if (o.tilt) g.rotate(o.tilt); drawTool(g, id, s); g.restore(); };
const bug = (g, id, x, y, turn, th, k = 1, o = {}) => { g.save(); g.translate(x, y); g.scale(k, k); castBug(g, id, { turn, run: 0.2, bite: 0.8 }, th.shade, o.up || 0); g.translate(0, -(o.up || 0)); drawBug(g, id, { ...FOE, turn, run: o.run ?? 0.2, bite: 0.8, ...o.ink }); g.restore(); };
const cresc = (g, x, y, r, a0, a1, w, col, flat = 0.8) => { const p = [], q = []; for (let i = 0; i <= 12; i++) { const a = a0 + (a1 - a0) * i / 12, v = Math.sin(i / 12 * Math.PI) * w; p.push(x + Math.cos(a) * r, y + Math.sin(a) * r * flat); q.unshift(x + Math.cos(a) * (r - v), y + Math.sin(a) * (r - v) * flat); } cut(g, [...p, ...q], col); };
const shards = (g, list, cols) => list.forEach(([x, y, r], i) => cut(g, blob(x, y, r, 5, i * 1.3), cols[i % cols.length]));
const sparks = (g, x, y, list) => list.forEach(([a, b, r], i) => cut(g, star4(x + a, y + b, r), i % 3 ? GOLD : PAPER));
/* 굴을 파고 광물 줄기를 박는다. map은 글자 그림이다 */
function dig(g, th, map, ores = {}, ox = 0, oy = 0) {
  const rows = map.trim().split('\n').map(r => r.trim().split('')), H = rows.length, W = rows[0].length, at = (c, r) => rows[r]?.[c];
  g.save(); g.translate(ox, oy);
  drawCave(g, W, H, (c, r) => at(c, r) !== '#' && !ores[at(c, r)], th, [-20, -20, W * 16 + 40, H * 16 + 40]);
  const cells = []; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (ores[at(c, r)]) cells.push([c, r]);
  drawVeins(g, cells, (c, r) => ores[at(c, r)] || '', th, { left: () => 9, face: (c, r) => at(c, r + 1) !== '#' && !ores[at(c, r + 1)] });
  g.restore();
}
const plain = (g, th, w = 7, h = 8) => drawCave(g, w + 2, h + 2, () => true, th, [-16, -16, w * 16 + 32, h * 16 + 32]);
const HOUSE = {
  wall: [-11, 0, -11, -10, 11, -10, 11, 0], door: block(-3.4, -8.6, 3.4, 0, 0.6), pane: block(5.2, -7.6, 9, -3.4, 0.5),
  roof: [-17, -7.6, -14.6, -13.4, -9, -18.4, -2, -21, 5, -20.6, 11, -17.4, 15.4, -12.4, 17, -7.4, 11, -8.6, 5, -6.6, 0, -8.2, -6, -6.6, -11, -8.4],
};
/* 초가집 */
function hut(g, x, y, k = 1, lamp = 1) {
  g.save(); g.translate(x, y); g.scale(k, k);
  cut(g, [-11, 0.6, 11, 0.6, 24, 7, 4, 8], 'rgba(8,14,22,.34)');
  cut(g, HOUSE.wall, '#e6d6b4'); cut(g, [2, 0, 2, -10, 11, -10, 11, 0], '#b9a47c');
  cut(g, HOUSE.door, '#5a3b22'); cut(g, HOUSE.pane, lamp ? GOLD : '#3a2c22'); if (lamp) cut(g, block(6, -7, 7.2, -4, 0.3), '#fff0a8');
  cut(g, HOUSE.roof, '#a4742c'); cut(g, HOUSE.roof.map((v, i) => i % 2 ? v - 1.6 : v * 0.97), '#d8a648');
  cut(g, [3, -21.6, 11, -18.6, 15, -13.6, 16.4, -9, 11, -10, 5, -8.2, 4, -14], '#b17f30');
  for (const p of [[-9, -17.4, -12.4, -11.2], [-3.6, -19.8, -5.4, -10.6], [6, -18.4, 7.4, -10.4]]) cut(g, nick(...p, 1.1), '#8c6120');
  g.restore();
}
/* 달 */
const moon = (g, x, y, r) => { cut(g, blob(x, y, r * 1.35, 12), 'rgba(255,240,190,.16)'); cut(g, blob(x, y, r, 11), '#fff3cf'); cut(g, blob(x + r * 0.36, y - r * 0.2, r * 0.2, 7), '#e6d3a0'); cut(g, blob(x - r * 0.3, y + r * 0.34, r * 0.26, 7), '#e6d3a0'); };
const pad = (g, x0, y0, x1, y1, th, q = 2) => { cut(g, block(x0, y0, x1, y1, q), th.face); cut(g, block(x0, y0, x1, y1 - 2.4, q), mix(th.rock, th.edge, 0.42)); cut(g, block(x0 + 0.9, y0 + 1.1, x1 - 0.9, y1 - 2.6, q), th.rock); };
const digits = (g, text, x, y, size, col, back) => { g.font = `${size}px Heavy`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; if (back) { g.fillStyle = back; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0.8, 1.6]]) g.fillText(text, x + a * size * 0.07, y + b * size * 0.07); } g.fillStyle = col; g.fillText(text, x, y); };
