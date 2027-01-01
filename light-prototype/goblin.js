/* 도깨비 테마 연장의 그림. 옛이야기에 나오는 도깨비 물건 넷이다. 외뿔이 돋고, 자라면 호랑이 가죽 띠를 두른다.
   그림 규칙과 좌표는 art.js와 같고, legend.js와 west.js의 도구를 함께 쓴다. 방망이와 부채와 빗자루는 art.js의 몸에 뿔과 띠를 얹은 것이다 */
const TIGER = ['#f4a431', '#b8660f', '#ffdc92', '#2b1a10'];
/* 호랑이 가죽 띠. (x, y)는 가운데, w는 반쪽 폭, h는 반쪽 높이. 뒤로 꼬리가 나부낀다 */
const tigerOf = (x, y, w, h = 1.9, t = 0) => {
  const v = Math.sin(t * 5) * 0.9, u = x - w;
  return {
    back: [{ p: [u + 0.8, y - 1.6, u - 4.4, y - 2.8 + v, u - 9.4, y - 0.6 + v * 1.8, u - 6.8, y + 0.4 + v * 1.4, u - 8.4, y + 3.2 + v * 1.7, u - 3.6, y + 2.4 + v, u + 0.8, y + 1.6], c: TIGER[1] },
      { p: [nick(u - 3, y - 2.4 + v * 0.7, u - 3.4, y + 1.4 + v * 0.7, 1.2), nick(u - 6, y - 1.8 + v * 1.2, u - 6.2, y + 1.6 + v * 1.2, 1.1)], c: TIGER[3] }],
    front: [{ p: block(x - w, y - h, x + w, y + h, 0.6), c: TIGER[0] }, { p: block(x - w + 0.3, y - h, x + w - 0.3, y - h + 1, 0.4), c: TIGER[2] }, { p: [x + w * 0.3, y - h, x + w - 0.6, y - h, x + w, y - h + 0.6, x + w, y + h - 0.6, x + w - 0.6, y + h, x + w * 0.16, y + h], c: TIGER[1] },
      { p: (w > 8 ? [-0.78, -0.46, -0.12, 0.24, 0.56, 0.84] : [-0.6, 0.02, 0.62]).map((q, i) => i % 2 ? nick(x + w * q, y + h, x + w * (q + 0.06), y - h * 0.3, 1.2) : nick(x + w * q, y - h, x + w * (q + 0.06), y + h * 0.4, 1.2)), c: TIGER[3] }],
  };
};
/* 머리에 돋은 뿔 하나. (x, y)는 뿌리, m은 기우는 쪽 */
const hornOf = (x, y, k = 1, m = 0.3, s = {}) => {
  const c = s.form > 1 ? metal(s) : [BONE[0], BONE[1], '#b99c66'], at = p => p.map((v, i) => i % 2 ? y + v * k : x + v * k), tip = [m * 5.4, -9.4];
  return [{ p: at([-3, 0.6, -2.6, -2.6, -1.2 + m * 1.6, -6, ...tip, 1.6 + m * 2, -5.2, 2.8, -2.2, 3, 0.6, 0, 1.4]), c: c[1] }, { p: at([-3, 0.6, -2.6, -2.6, -1.2 + m * 1.6, -6, ...tip, m * 2, -4.6, -1, 0.9]), c: c[0] }, { p: at([0.9, 1.1, 0.8 + m, -3, ...tip, 1.6 + m * 2, -5.2, 2.8, -2.2, 3, 0.6]), c: c[2] },
    { p: [at(nick(-2.8, -1.5, 2.9, -1.3, 0.8)), at(nick(-1.9 + m * 0.6, -3.9, 2.3 + m * 0.6, -3.7, 0.7))], c: s.form > 1 ? c[2] : '#8d7040' }];
};
/* 있던 연장에 뿔과 띠를 더한다. horn은 [x, y, 크기, 기우는 쪽], band는 [x, y, 반쪽 폭, 반쪽 높이]다 */
const haunt = (id, horn, band) => {
  const src = TOOLS[id];
  TOOLS[id] = { ...src, live(s, o) {
    const b = src.live ? src.live(s, o) : {}, big = s.form > 1 ? 1.12 : 1, tg = s.form ? tigerOf(...band.map((v, i) => i === 1 ? v * big : v * (i > 1 ? 1 : big)), s.t || 0) : { back: [], front: [] };
    return { ...b, back: [...(b.back || []), ...tg.back], front: [...(b.front || []), ...hornOf(horn[0] * big, horn[1] * big, horn[2] * big, horn[3], s), ...tg.front], top: b.top || [] };
  } };
  GROWN[id] = { ...GROWN[id], neck: BARE, crest: null };
};
haunt('club', [0.2, -28.8, 1.08, 0.34], [0, -7, 3.6, 1.9]);
haunt('mage', [0.2, -20.8, 0.98, 0.3], [0, -4.9, 3.6, 1.9]);
haunt('broom', [3.6, -20.6, 0.98, 0.7], [0.2, -9.6, 5.6, 1.9]);
/* 감투. 쓰면 안 보이는 말총 모자다. 뒤쪽 절반은 벌써 사라져서 점선으로만 남았다 */
const CAP = [-10.6, -3.8, -11.4, -14, -10.6, -25.4, -7.6, -29.6, 0.4, -30, 3.6, -26.8, 4.2, -21.6, 9.4, -20.4, 11.6, -16.4, 11.4, -3.6, 0, -2.4],
  LEFT = [-3.4, -2.8, -6.2, -6.2, -3.2, -9.4, -6.8, -13, -3.6, -16.6, -6.6, -20.4, -3.4, -23.6, -5.4, -27, -3, -29.9, 0.4, -30, 3.6, -26.8, 4.2, -21.6, 9.4, -20.4, 11.6, -16.4, 11.4, -3.6, 0, -2.4];
/* 점선. 점들을 잇는 선을 토막 내어 준다 */
const dotted = (p, w, on = 2.6, off = 1.8) => { const out = []; let d = 0; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = Math.hypot(dx, dy); let q = -d; for (; q < l; q += on + off) { const a = Math.max(0, q) / l, b = Math.min(l, q + on) / l; if (b > a) out.push(strip([p[i] + dx * a, p[i + 1] + dy * a, p[i] + dx * b, p[i + 1] + dy * b], w)); } d = (l - (q - on - off)) % (on + off); } return out; };
TOOLS.hat = { act: 'bump', eye: [2.6, -13.4, 4.6], top: -34,
  body: [FOOT, LEFT], cuts: [],
  live(s) {
    const t = s.t || 0, lit = s.lit || '#8fb4ea', big = s.form > 1, tg = tigerOf(2.6, -5.2, 9.4, 1.9, t), mesh = [[-0.6, -27.6, 5], [0.4, -22.6, 4], [7.4, -18.2, 3.8], [-2.6, -21.4, 4.4]].map(([x, y, l]) => nick(x, y, x + l * 0.7, y + l, 0.8));
    /* 사라지는 조각이 뒤로 날린다 */
    const bits = [0, 1, 2, 3].map(i => { const q = (t * 0.5 + i / 4) % 1; return { p: at4(-7 - q * 8, -7 - i * 5.6 - q * 3, 2.3 * (1 - q) + 0.3), c: i % 2 ? lit : (s.col || '#2f64c8'), air: true }; });
    return { back: [{ p: dotted([-3.4, -2.8, -10.6, -3.8, -11.4, -14, -10.6, -25.4, -7.6, -29.6, -3, -29.9], 1.3), c: PAPER, air: true }, ...bits],
      front: [{ p: [4.2, -21.6, 9.4, -20.4, 11.6, -16.4, 11.5, -14.6, 9, -18.4, 3.9, -19.8], c: mix(s.col || '#2f64c8', lit, 0.4) }, { p: mesh, c: s.deep || '#16325f' }, ...hornOf(0.2, -28.8, big ? 1.26 : 1.1, 0.4, s), ...(s.form ? tg.front : [])] };
  } };
const at4 = (x, y, r) => [x, y - r, x + r, y, x, y + r, x - r, y];
GROWN.hat = { sash: GOLD, neck: BARE, eye: TOOLS.hat.eye, body: TOOLS.hat.body, cuts: [], edge: [], more: [] };
for (const list of [TOOLS, GROWN]) for (const w of ['body', 'edge', 'more']) if (list.hat[w]) list.hat[w] = list.hat[w].map(wind);

/* ---------- 카드 그림 ---------- */
Object.assign(ACTS, {
  club: { tilt: 0.42, dx: -9, front(g) { gemAt(g, 'gold', 14, -1, 1.2); gemAt(g, 'gold', 17.4, -15.4, 0.82); gemAt(g, 'gold', 2.6, 3.4, 0.7); drawGlint(g, 9, -12.6, 5.4, GOLD); drawGlint(g, 9, -12.6, 3, PAPER); drawGlint(g, 19, -26, 3.2, PAPER); } },
  hat: { tilt: 0, dx: -5, back(g) { lightEdge(g, 1, 1); for (const [x, y, id] of [[13.6, -12.6, 'miner'], [13, 5.4, 'sword']]) { g.save(); g.translate(x, y); g.scale(0.66, 0.66); drawVeil(g, id, 0); g.restore(); } }, front() {} },
  broom: { tilt: 0.26, dx: -9, front(g) { for (const [r, w, col] of [[23, 5, PAPER], [17, 3.4, '#cbb98a']]) wave(g, -8, -6, r, w, -0.62, 0.5, col); gemAt(g, 'copper', 15.6, -24, 0.78); gemAt(g, 'iron', 18, -7.4, 0.74); gemAt(g, 'copper', 15, 5, 0.66); for (const [x, y, r] of [[9, 4, 1.6], [16, -14, 1.2], [8, -21, 1.2]]) cut(g, blob(x, y, r, 5), '#a4956a'); } },
});
