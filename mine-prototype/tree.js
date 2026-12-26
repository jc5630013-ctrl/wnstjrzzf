/* 성장 나무의 갈래와 초월이 쓰는 그림. 그리는 규칙은 art.js 맨 위와 같다.
   글과 숫자는 config.js의 GROWTH에 있고, 하는 일은 game.js에 있다 */
'use strict';
const STRAW = ['#f6dc94', '#e0b45a', '#8a6428'], SHEET = '#cfe3ea';

/* 우리 편의 불. 푸른 도깨비불 여럿이 둥글게 탄다. q는 타오른 정도 */
function drawKindle(g, x, y, r, q, t) {
  if (q <= 0) return;
  g.globalAlpha = 0.4 * q; cut(g, blob(x, y, r, 15, 0.2, SQUASH), '#0b3e54'); g.globalAlpha = 0.34 * q; cut(g, blob(x, y, r * 0.72, 13, 0.5, SQUASH), FIRE); g.globalAlpha = 1;
  const n = r > 18 ? 7 : 4, list = [[0, 0]];
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + 0.4; list.push([Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74 * SQUASH]); }
  list.sort((a, b) => a[1] - b[1]).forEach(([dx, dy], i) => drawFire(g, x + dx, y + dy + 2, (0.72 + (i * 5 % 3) * 0.13) * q, t * 1.2 + i * 1.7));
}
/* 드릴이 뚫고 간 길. 앞으로 흐르는 빗금이 깔린다. list는 바닥 칸들의 [x, y], way는 흐르는 쪽 */
function drawRail(g, list, across, way, q, t) {
  g.globalAlpha = 0.5 * q;
  for (const [x, y] of list) for (let n = 0; n < 2; n++) {
    const s = ((t * 1.6 + n * 0.5) % 1 - 0.5) * 16 * way, w = 4.4, p = across ? [s - 2.4 * way, -w, s + 0.4 * way, -w, s + 3.4 * way, 0, s + 0.4 * way, w, s - 2.4 * way, w, s + 0.6 * way, 0] : [-w, s - 2.4 * way, -w, s + 0.4 * way, 0, s + 3.4 * way, w, s + 0.4 * way, w, s - 2.4 * way, 0, s + 0.6 * way];
    cut(g, p, GOLD, x, y);
  }
  g.globalAlpha = 1;
}
/* 날아가는 작은 것들 */
const PIPS = {
  bomb(g, t) { cut(g, blob(0.5, 0.7, 4.6, 9), '#08090a'); cut(g, blob(0, 0, 4.2, 9), INK); cut(g, blob(-1.3, -1.4, 1.5, 6), '#59626c'); cut(g, strip([1.6, -3.6, 3, -5.6, 4.6, -5.4], 1.1), '#8a6428'); drawGlint(g, 5, -5.8, 3 + Math.sin(t * 60), GOLD); },
  gold(g) { cut(g, blob(0.6, 0.8, 3.8, 7, 0.3), '#a86a08'); cut(g, blob(0, 0, 3.6, 7, 0.3), GOLD); cut(g, blob(-0.8, -0.9, 1.6, 6, 0.3), '#fff0a8'); },
  slug(g) { cut(g, [-4.6, -2, 1.6, -2, 4.8, 0, 1.6, 2, -4.6, 2], INK, 0.6, 0.8, 1.1); cut(g, [-4.6, -2, 0.8, -2, 0.8, 2, -4.6, 2], GOLD); cut(g, [0.8, -2, 2, -1.8, 4.8, 0, 2, 1.8, 0.8, 2], '#c7ced2'); cut(g, block(-4.6, -2, 0.8, -1, 0.2), '#fff0a8'); },
  tea(g) { cut(g, blob(0, 0, 3, 7), '#8f5520'); cut(g, blob(-0.4, -0.5, 2, 6), '#c8813a'); cut(g, blob(-1, -1, 0.8, 5), PAPER); },
};
function drawToss(g, o, t) {
  if (o.t < 0) return;
  const q = Math.min(1, o.t), x = o.x0 + (o.x1 - o.x0) * q, y = o.y0 + (o.y1 - o.y0) * q;
  if (o.art === 'bomb') cut(g, blob(x + 1, y + 3, 3.6, 8, 0.2, 0.5), 'rgba(15,17,20,.34)');
  g.save(); g.translate(x, y - Math.sin(q * Math.PI) * o.high); if (o.art !== 'bomb') g.rotate(o.turn + q * 8); PIPS[o.art](g, t); g.restore();
}
/* 던진 낫의 날. a는 돌아간 정도 */
const CRESCENT = [-11, 2, -9.4, -6, -3, -11, 5, -10.4, 11, -4.6, 6.4, -6.4, 0.4, -5.6, -4.8, -1.6, -6.4, 4.4];
function drawSickle(g, x, y, a, col) {
  cut(g, blob(x + 2, y + 6, 8, 9, 0.2, 0.42), 'rgba(15,17,20,.3)');
  g.save(); g.translate(x, y - 5);
  g.globalAlpha = 0.4; cut(g, arc(0, 0, 12.4, 12.4 * 0.8, 5, 9, a - 2.6, a - 0.2), col); g.globalAlpha = 1;
  g.scale(1, 0.86); g.rotate(a); cut(g, CRESCENT, INK, 0.5, 0.8, 1.1); cut(g, CRESCENT, '#f2f6f7'); cut(g, [-11, 2, -6.4, 4.4, -4.8, -1.6, 0.4, -5.6, 6.4, -6.4, 3, -7.6, -3.4, -6.4, -8, -1.6], '#9fb0ba'); cut(g, block(-10.8, 1.6, -5.4, 5.8, 1), col); g.restore();
}
/* 베인 자국 하나 */
function drawCutMark(g, o) {
  const q = 1 - o.t, c = Math.cos(o.a) * o.len / 2, s = Math.sin(o.a) * o.len / 2, w = Math.min(1, o.t * 8 + 0.3);
  for (const [k, col] of [[6.4, INK], [4.2, '#ff8a5c'], [2.6, PAPER]]) cut(g, nick(o.x - c * w, o.y - s * w, o.x + c * w, o.y + s * w, k * q * (o.len > 20 ? 1 : 0.5)), col);
}
/* 허수아비. (x, y)는 발치, tilt는 맞아서 흔들리는 정도 */
function castStraw(g, x, y, col) { cut(g, [x - 2, y, x + 2, y, x + 14, y + 6, x + 9, y + 8], col); cut(g, blob(x + 9, y + 5, 7, 8, 0.2, 0.42), col); }
function drawStraw(g, x, y, tilt, rate) {
  const [lit, mid, deep] = STRAW;
  g.save(); g.translate(x, y); g.rotate(tilt);
  cut(g, block(-1.3, -15, 1.3, 1), deep);
  cut(g, block(-10.4, -14.6, 10.4, -12.6, 0.6), deep);
  /* 소매와 몸은 볏짚 다발이다 */
  for (const m of [-1, 1]) for (const [a, b, c] of [[6.4, -15.4, 13], [6.6, -13.8, 12.6], [6.2, -12.4, 11.4]]) cut(g, nick(m * a * 0.6, -13.6, m * c, b + 1.6, 2.2), b < -14 ? lit : mid);
  cut(g, [-5.4, -15, 5, -15.4, 6.6, -3, 3.4, -4.6, 1.6, -2, -0.8, -4.2, -3.4, -2, -4.6, -4.4, -6.8, -3.2], mid); cut(g, [-5.4, -15, 0.4, -15.2, -0.6, -4.2, -3.4, -2, -4.6, -4.4, -6.8, -3.2], lit); cut(g, block(-6, -10.2, 6, -8.6, 0.4), deep);
  /* 머리와 갓 */
  cut(g, blob(0, -19, 5, 9, 0.2), mid); cut(g, blob(-0.8, -19.6, 3.8, 8, 0.2), lit);
  for (const [dx, d] of [[-1.9, 0], [2.1, 0]]) { cut(g, nick(dx - 1.1, -20.2 + d, dx + 1.1, -18 + d, 0.9), INK); cut(g, nick(dx + 1.1, -20.2 + d, dx - 1.1, -18 + d, 0.9), INK); }
  cut(g, blob(0, -22.4, 10.4, 12, 0.2, 0.34), INK); cut(g, [-4.4, -22.6, -3.6, -30, 3.6, -30, 4.4, -22.6], INK); cut(g, [-3.6, -30, -0.6, -30, -1, -23, -4.2, -23], '#434951');
  if (rate < 0.5) for (const [a, b] of [[-3, -7], [2.4, -12]]) cut(g, nick(a, b, a + 4, b + 3, 1.2), deep);
  g.restore();
}
/* 개구리. 몬스터라서 몸은 먹빛이고 눈은 붉다. (x, y)는 발치, k는 크기, hop은 뛰는 정도(0에서 1) */
function castFrog(g, x, y, k, col) { cut(g, blob(x + 2 * k, y + 1, 8.6 * k, 10, 0.2, 0.42), col); }
function drawFrog(g, x, y, k, flip, hop, lit) {
  const ink = lit ? '#5f6871' : INK, hi = lit ? '#a3acb4' : '#434951';
  g.save(); g.translate(x, y); g.scale(k * (flip ? -1 : 1) * (1 - hop * 0.12), k * (1 + hop * 0.16));
  for (const m of [-1, 1]) { cut(g, [m * 4, -5, m * 9.4, -6 + hop * 3, m * 10.6, -1 + hop * 4, m * 7, 0.4 + hop * 5, m * 3.6, -1], ink); cut(g, [m * 6, -0.4 + hop * 5, m * 12, 0.2 + hop * 6, m * 11, 1.6 + hop * 6, m * 6, 1.4 + hop * 5], hi); }
  cut(g, [-7.6, -3.4, -6.4, -8.6, -2.6, -11, 2.6, -11, 6.4, -8.6, 7.6, -3.4, 5, 0.4, -5, 0.4], ink); cut(g, [-6.4, -8.6, -2.6, -11, 2.6, -11, 3.6, -9.6, -3, -8.6, -6.6, -5.4], hi);
  for (const m of [-1, 1]) { cut(g, blob(m * 4.2, -11, 3, 8), ink); cut(g, blob(m * 4.2, -11.2, 1.9, 7), RED); cut(g, blob(m * 4.2 - 0.5, -11.8, 0.6, 5), '#ffd0c4'); }
  cut(g, nick(-5, -4.6, 5, -4.6, 1), hi); for (const m of [-1, 1]) cut(g, [m * 2.4, -1.4, m * 5.4, 0.6, m * 4, 1.8, m * 1.4, 0.8], hi);
  g.restore();
}
/* 굴을 가로지르는 커다란 가위. 왼쪽 끝에 손잡이가 있고 두 날이 오른쪽으로 뻗는다. q가 0이면 벌어졌고 1이면 다물렸다 */
function drawShears(g, x0, x1, y, q, a, skin) {
  const L = x1 - x0, open = (1 - q) * 0.3;
  g.save(); g.globalAlpha = a; g.translate(x0, y);
  for (const m of [1, -1]) {
    g.save(); g.rotate(open * m);
    const p = [-6, m * 3, 8, -m * 5.4, L * 0.86, -m * 4.6, L + 14, m * 0.4, L * 0.7, m * 4.4, 12, m * 7];
    cut(g, p, INK, 0.6, 1.8, 1); cut(g, p, '#b4c3cb'); cut(g, [8, -m * 5.4, L * 0.86, -m * 4.6, L + 14, m * 0.4, L * 0.7, -m * 0.4, 12, -m * 0.6], m > 0 ? '#f2f6f7' : '#dfe8ec');
    cut(g, strip([2, m * 4, -14, m * 13, -28, m * 13, -30, m * 24, -12, m * 24, -2, m * 9], 6), INK); cut(g, strip([2, m * 4, -14, m * 13, -28, m * 13, -30, m * 24, -12, m * 24, -2, m * 9], 4), skin.col);
    g.restore();
  }
  cut(g, blob(3, 0, 5.4, 10), INK); cut(g, blob(3, 0, 4, 10), GOLD); cut(g, blob(2.2, -1, 1.6, 7), '#fff0a8');
  g.restore(); g.globalAlpha = 1;
}
/* 모두를 빨아들이거나 날리는 회오리. q는 0에서 1로 간다 */
function drawTwist(g, x, y, q, t, big) {
  const a = Math.sin(Math.min(1, q) * Math.PI), R = big ? 78 : 34;
  g.globalAlpha = 0.9 * a;
  for (let n = 0; n < (big ? 9 : 6); n++) { const h = n * (big ? 11 : 7.4), r = R * (0.3 + n * (big ? 0.1 : 0.13)), s = t * (13 - n) + n * 1.9; cut(g, arc(x + Math.sin(t * 5 + n * 0.7) * 3, y - h, r, r * 0.34, 2.6 + n * 0.3, 12, s, s + 3.4), n % 2 ? '#a9e2f2' : PAPER); }
  g.globalAlpha = 1;
}
/* 몸을 둘러싼 껍데기. 넘친 보리차, 투구의 방패, 솥뚜껑의 초월이 쓴다. q는 남은 정도 */
function drawShell(g, x, y, w, h, col, q, t) {
  const n = 9, p = [], a = 0.5 + 0.4 * q;
  for (let i = 0; i <= n; i++) { const v = Math.PI * (1 + i / n), k = WOB[i % 12]; p.push(x + Math.cos(v) * w * k, y + Math.sin(v) * h * k); }
  g.globalAlpha = 0.2 * a; cut(g, [...p, x + w * 0.7, y + 3.4, x - w * 0.7, y + 3.4], col);
  g.globalAlpha = a; cut(g, strip(p, 1.5), col);
  for (const [i, j] of [[2, 4], [4, 6], [6, 8]]) { const m = 0.5 + Math.sin(t * 4 + i) * 0.24; g.globalAlpha = a * m; cut(g, nick(p[i * 2], p[i * 2 + 1], (p[j * 2] + x) / 2, (p[j * 2 + 1] + y) / 2, 1.4), PAPER); }
  g.globalAlpha = 1;
}
/* 세 대를 막아 주는 작은 방패들. 머리 둘레를 돈다 */
function drawWards(g, x, y, n, t) { for (let i = 0; i < n; i++) { const a = t * 2.6 + i / 3 * 6.283, px = x + Math.cos(a) * 11, py = y + Math.sin(a) * 4; for (const [k, col] of [[1.34, INK], [1, GOLD]]) cut(g, [-2.6, -3, 2.6, -3, 2.4, 0.8, 0, 3.4, -2.4, 0.8], col, px, py, k); cut(g, [-1.6, -2, 0, -2, 0, 1.6, -1.5, 0.4], '#fff0a8', px, py); } }
/* 초월을 쓰는 연장 뒤에서 도는 금빛 살 */
function drawGlory(g, x, y, q, t) {
  g.save(); g.translate(x, y); g.rotate(t * 0.8);
  for (let n = 0; n < 14; n++) { g.rotate(6.283 / 14); const l = (n % 2 ? 46 : 62) * q; g.globalAlpha = 0.86 * q; cut(g, [-1.6, -9, -5.4, -l, 5.4, -l, 1.6, -9], n % 2 ? GOLD : '#ffe58c'); }
  g.restore(); g.globalAlpha = 1;
}
/* 목만 남기고 땅에 묻힌 몬스터. f가 몬스터를 그린다. r은 몬스터의 크기 */
function drawMire(g, x, y, r, th, f) {
  cut(g, blob(x + 1.6, y + 2, r * 1.5, 13, 0.2, SQUASH), 'rgba(15,17,20,.3)');
  cut(g, blob(x, y, r * 1.42, 13, 0.2, SQUASH), th.edge); cut(g, blob(x, y + 0.6, r * 1.14, 12, 0.3, SQUASH), th.face);
  g.save(); g.beginPath(); shape(g, blob(x, y - r * 0.2, r * 1.02, 12, 0.3, 0.86), 0, 0); g.clip(); f(); g.restore();
  for (let i = 0; i < 7; i++) { const a = 0.1 + i / 6 * 2.94, s = r * (0.3 + (i * 3 % 4) * 0.05); cut(g, blob(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2 * SQUASH, s, 7, i), i % 2 ? th.edge : th.rock); }
}
/* 서로 싸우게 된 몬스터의 머리 위에 뜨는 화난 표시 */
function drawRage(g, x, y, k) { for (const [w, col] of [[3.4, INK], [1.8, RED]]) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cut(g, strip([a * 1.3, b * 4.6, a * 1.5, b * 1.5, a * 4.6, b * 1.3], w), col, x, y, k); }

/* ---------- 성장 나무의 그림판 ----------
   카드의 그림은 진짜 게임을 잠깐 돌려 보고 가장 잘 보이는 순간에 멈춘 것이다. 차례는 [모두에게 쓰는 것, 처음 스킬, 3단계 강화, 3단계 교체, 6단계 강화, 6단계 교체, 초월]이다.
   deck 나오는 연장, map과 ores와 mon은 시범 그림과 같다. t 스킬을 쓰고 몇 초 뒤인가, at 가운데에 보일 칸, z 가로로 보이는 칸 수, pre 스킬을 쓰기 전에 할 일(r은 판) */
const GEMS4 = { a: 'copper', b: 'iron', c: 'gold', d: 'diamond' };
const PLATES = {
  /* 캐기 */
  miner: [{ map: ['##aab##', '##1.b..', '##cca##'], t: 0.6, at: [2.8, 1] }, {}, { t: 1.1 }, { deck: ['miner', 'sword', 'shield'], map: ['#aabbc#', '#1.2.3#', '#ccaab#'], t: 0.7, z: 5.6 }, { t: 0.5 }, { map: ['##aa.##', '##1..##', '##cc.##'], mon: [['spider', 4, 1], ['spider', 4, 0]], t: 0.62 }, { map: ['#.aaa##', '#1aaa..', '#.aa.##'], t: 0.34, at: [2.6, 1], z: 5.6 }],
  bomber: [{ map: ['##aaa##', '1.aba..', '##aab##'], t: 0.8, at: [3, 1], z: 5.6 }, {}, { t: 1.6 }, { map: ['##...##', '1......', '##...##'], mon: [['spider', 3, 0], ['spider', 4, 1], ['bat', 3, 2], ['spider', 2, 1]], t: 0.72 }, { map: ['##aaa##', '..a1a..', '##aab##'], t: 1.28, keep: true, pre: r => { for (let i = 0; i < r.hp.length; i++) if (r.what[i]) r.hp[i] = 1; } }, { t: 0.93 }, { map: ['aab.bba', 'a#.1.#c', 'bb#.#cc'], mon: [['spider', 2, 1], ['spider', 5, 1]], t: 0.9, z: 6.4 }],
  mole: [{ map: ['##.#a##', '..1.#d#', '##..a##'], t: 0.8, at: [3.4, 1], z: 5 }, {}, { map: ['##.#a##', '..1.bdc', '##..a##'], t: 0.42, at: [4, 1] }, { map: ['##...##', '.1.....', '##...##'], mon: [['beetle', 4, 1], ['spider', 2.6, 1.6], ['spider', 5, 0.5]], t: 1.05, at: [3.6, 1], z: 5.4 }, { map: ['##...##', '1.....d', '##...##'], mon: [['spider', 2, 0], ['spider', 4, 1], ['spider', 3, 2], ['spider', 2, 1.6]], t: 0.68, at: [3, 1], z: 5.4 }, { t: 0.62 }, { map: ['#d.#d##', '.1..#d#', '#d.d.d#'], t: 0.75, at: [3, 1], z: 6 }],
  club: [{ map: ['##aab##', '1.ab...', '##bba##'], t: 0.44, at: [2.8, 1] }, {}, { map: ['##aab##', '.1cb...', '##bba##'], t: 0.5 }, { map: ['##...##', '1......', '##...##'], mon: [['spider', 3, 0], ['spider', 3, 1.7], ['spider', 4.4, 1]], t: 0.42, z: 5 }, { deck: ['club', 'sword', 'miner'], map: ['##aa.##', '1.ab.2.', '##b..3#'], t: 0.7, at: [3, 1], z: 5.6 }, { map: ['##bbb##', '1.bbb..', '##.bb##'], t: 0.5 }, { map: ['ababaab', 'b..1..a', 'aabbaba'], t: 0.42, at: [3, 1], z: 6.6 }],
  robot: [{ map: ['##...##', '1a#aa#.', '##...##'], t: 0.44, at: [3, 1] }, {}, { t: 0.92 }, { map: ['##.b.##', '1a#a#a.', '##.b.##'], t: 0.95, z: 5.4 }, { deck: ['robot', 'sword', 'miner'], map: ['##...##', '1a..a..', '##.3.2#'], t: 1.3, z: 5.6, pre: r => { r.heroes[1].y -= 14; r.heroes[2].y -= 15; } }, { map: ['##...##', '1......', '##...##'], mon: [['spider', 3, 1], ['spider', 4, 1], ['spider', 2.4, 1]], t: 0.5 }, { map: ['abababa', '1b.b.ab', 'babaaba'], t: 0.5, z: 6.4 }],
  trident: [{ map: ['aa#..bb', '..1....', 'bb#..aa'], t: 0.5, at: [2.8, 1], z: 6 }, {}, { mon: [['spider', 1, 0.8], ['spider', 4, 0.6], ['spider', 4, 1.5]], t: 0.42 }, { map: ['#a#.b##', '..1....', '##c.###'], t: 0.42, z: 5.4 }, { deck: ['trident', 'miner', 'sword'], map: ['#aa.bb#', '2.1..3.', '#bb.aa#'], t: 0.95 }, { map: ['aa#..##', '..1....', 'bb#..##'], mon: [['beetle', 4, 0.5], ['spider', 4.4, 1.6]], t: 0.5 }, { map: ['aab.bba', '...1...', 'bba.aab'], mon: [['spider', 1, 1], ['spider', 5, 1]], t: 0.74, z: 7 }],
  egg: [{ map: ['##...##', '1...ab.', '##..aa#'], t: 1.15, at: [2.9, 1], z: 5.6 }, {}, { t: 2.1 }, { map: ['##...##', '1......', '##...##'], mon: [['spider', 4, 1], ['spider', 4.6, 0.4], ['bat', 4.4, 1.7]], t: 1 }, { map: ['##...##', '1...c..', '##.d###'], t: 1.7, at: [2.6, 0.8], pre: r => { r.heroes[0].vals.egg = 1.1; } }, { map: ['##.aa##', '1...ab.', '##.aa##'], t: 1.3 }, { map: ['aab.bba', 'a.1.a.b', 'bba.aab'], mon: [['spider', 5, 1]], t: 1.5, at: [2.4, 0.7], z: 6 }],
  /* 싸우기 */
  sword: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 3, 0.3], ['spider', 4.4, 0.8], ['bat', 3, 1.9], ['spider', 4.2, 1.8]], t: 0.3, at: [3.3, 1], z: 5 }, {}, { t: 0.7 }, { mon: [['spider', 2.4, 1], ['spider', 3.6, 1.1], ['bat', 4.8, 1]], t: 0.34, at: [2.8, 1], z: 5.8 }, { deck: ['sword', 'miner', 'shield'], map: ['##...##', '1....2.', '##.3.##'], mon: [['spider', 3, 0.3], ['spider', 4, 0.9]], t: 0.4, z: 5.6, pre: r => { for (const u of r.heroes) u.hp = u.max * 0.4; } }, { mon: [['spider', 2, 0.2], ['spider', 3.6, 1.7], ['spider', 5, 0.4]], t: 0.42, z: 6 }, { mon: [['spider', 2.2, 0.2], ['spider', 3.2, 1.7], ['spider', 4.2, 0.6], ['bat', 5, 1.6]], t: 0.34, z: 6 }],
  archer: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 3, 0.4], ['spider', 4.2, 0.7], ['bat', 3.4, 1.9]], t: 0.3, at: [2.2, 1], z: 5.4 }, {}, { t: 0.62 }, { mon: [['beetle', 3.6, 1]], t: 0.42, at: [2, 1], z: 4.9 }, { t: 0.4 }, { map: ['##.b.##', '1..aa..', '##...##'], mon: [['spider', 2, 1.8]], t: 0.36 }, { mon: [['spider', 2, 0.4], ['spider', 4.4, 0.4], ['bat', 3.4, 1.9], ['spider', 4.8, 1.6]], t: 1.16, at: [2.5, 1], z: 6 }],
  snips: [{ map: ['##...##', '1......', '##...##'], mon: [['beetle', 3.6, 1]], t: 0.3, at: [2.9, 1], z: 4.8 }, {}, { deck: ['snips', 'miner', 'sword'], map: ['##...##', '1..2.3.', '##...##'], mon: [['spider', 3.4, 1.9]], t: 0.34, z: 5.4, pre: r => { for (const u of r.heroes) u.hp = u.max * 0.4; } }, { mon: [['spider', 2.2, 0.2], ['spider', 3.6, 1.6], ['spider', 5, 0.5]], t: 0.62, z: 5.8 }, { mon: [['spider', 3.4, 1], ['spider', 4.8, 0.3], ['spider', 4.6, 1.8]], t: 0.28 }, { map: ['##.ab##', '1...ab.', '##..a##'], mon: [['spider', 3.4, 1]], t: 0.26, z: 5 }, { map: ['##....##', '1.......', '##....##'], mon: [['spider', 2.4, 0.9], ['spider', 4, 1.2], ['spider', 5.4, 0.8], ['bat', 4.4, 2.2]], t: 0.42, at: [3.4, 1], z: 6.4 }],
  mage: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 3, 0.4], ['spider', 4.6, 0.8], ['spider', 3.4, 1.8]], t: 0.3, at: [2.3, 1], z: 5.8 }, {}, { deck: ['mage', 'sword'], map: ['##...##', '1.2....', '##...##'], mon: [['spider', 3.2, 0.9], ['spider', 4.6, 0.6], ['spider', 4.4, 1.8]], t: 0.5 }, { t: 0.42, at: [2.3, 0.7] }, { pre: r => { r.heroes[0].vals.mage = 1; }, t: 1.08 }, { pre: r => { r.clocked = true; }, t: 0.3 }, { map: ['aa...bb', '...1...', 'bb...aa'], mon: [['spider', 1.4, 1], ['spider', 4.8, 1.2], ['spider', 2.6, 0], ['bat', 4, 2]], t: 0.62, at: [3, 0.9], z: 7 }],
  staff: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 2.6, 0.2], ['spider', 4, 1], ['bat', 5, 0.4], ['spider', 4.2, 1.9]], t: 0.34, at: [2.2, 0.9], z: 5.8 }, {}, { t: 0.62 }, { map: ['##ab.##', '1....ba', '##.ba##'], mon: [], t: 0.4 }, { t: 0.5 }, { deck: ['staff', 'miner', 'sword'], map: ['##...##', '1..2.3.', '##...##'], mon: [['spider', 2, 0.2], ['spider', 4, 0.2], ['spider', 3, 1.9]], t: 0.36, at: [2.5, 0.9] }, { mon: [['spider', 2.2, 0.1], ['spider', 3.6, 1.7], ['spider', 4.8, 0.2]], t: 0.36, at: [2.4, 0.9] }],
  demon: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 3, 0.4], ['spider', 4.4, 0.8], ['spider', 3.6, 1.8]], t: 0.78, at: [2.3, 0.75], z: 5.6 }, {}, { pre: r => { for (const m of r.mon) m.hp = 20; }, t: 0.86 }, { t: 0.7, pre: r => { r.heroes[0].flash = 9; } }, { mon: [['spider', 3, 0.7], ['spider', 3.9, 0.9], ['spider', 3.3, 1.6], ['spider', 4.4, 1.6]], t: 0.8 }, { map: ['##aa.##', '1..b...', '##.ab##'], mon: [['spider', 4.6, 0.7]], t: 0.78 }, { map: ['##...##', '1......', '##...##'], mon: [['spider', 2.4, 0.3], ['spider', 3.6, 0.6], ['spider', 5, 0.4], ['spider', 3, 1.8], ['spider', 4.6, 1.7]], t: 1.35, z: 6 }],
  /* 막기 */
  shield: [{ map: ['##...##', '...1...', '##...##'], mon: [['spider', 1.7, 0.6], ['spider', 4.4, 0.5], ['spider', 4.2, 1.6], ['bat', 1.8, 1.8]], t: 0.36, at: [3, 0.9], z: 5.4 }, {}, { t: 1.3 }, { t: 0.4 }, { pre: r => { r.heroes[0].vals.shield = 1; }, t: 1.12 }, { deck: ['shield', 'sword', 'miner'], map: ['##...##', '2..1..3', '##...##'], t: 0.7, z: 6 }, { deck: ['shield', 'sword', 'miner'], map: ['##...##', '.2.1.3.', '##...##'], mon: [['spider', 0.6, 1], ['spider', 5.4, 1]], t: 0.6, z: 6 }],
  hat: [{ deck: ['hat', 'miner', 'sword'], map: ['##...##', '.2.1.3.', '##...##'], mon: [['spider', 2, 0], ['spider', 5.2, 0.4], ['spider', 4, 2]], t: 0.8, at: [3, 0.9], z: 6 }, {}, { pre: r => { r.brawn = 1; }, mon: [['spider', 1.6, 0], ['spider', 5, 0.2]], t: 0.7 }, { deck: ['hat'], map: ['##...##', '1......', '##...##'], mon: [['spider', 2, 0.2], ['spider', 3.8, 0.4], ['spider', 3.8, 1.6]], t: 0.8, at: [2.2, 0.8], z: 5.4 }, { t: 0.5 }, { pre: r => { r.heroes[0].vals.hat = 1; }, t: 1.24 }, { deck: ['hat'], map: ['##...##', '1......', '##...##'], mon: [['spider', 2.4, 0.6], ['spider', 3.4, 0.9], ['beetle', 4.2, 1.5], ['spider', 5, 0.6]], t: 0.9, at: [2.7, 0.9], z: 5.8 }],
  mill: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 2, 0.6], ['spider', 3.4, 1.3], ['spider', 4.8, 0.7]], t: 0.34, at: [3.1, 1], z: 5.6 }, {}, { t: 0.42 }, { map: ['##ab.##', '1..aba.', '##.b.##'], mon: [], t: 0.42 }, { t: 0.4 }, { map: ['##...##', '...1...', '##...##'], mon: [['spider', 1.6, 0.4], ['spider', 4.4, 0.3], ['spider', 4.2, 1.8], ['bat', 1.8, 1.9]], t: 0.55, at: [3, 1] }, { map: ['ab...ba', '#..1..#', 'ba...ab'], mon: [['spider', 1.4, 0.7], ['spider', 4.8, 1.2]], t: 0.55, at: [3, 0.9], z: 7 }],
  angel: [{ deck: ['angel', 'miner', 'sword'], map: ['##...##', '..213..', '##...##'], mon: [['spider', 0.6, 1], ['spider', 5.2, 0.6], ['spider', 5, 1.7]], t: 0.7, at: [3, 0.6], z: 5.8 }, {}, { pre: r => { for (const u of r.heroes) u.hp = u.max * 0.4; }, t: 0.62 }, { deck: ['angel'], map: ['##...##', '1......', '##...##'], mon: [['spider', 3, 0.8], ['spider', 3.8, 1.3], ['spider', 5, 0.6]], t: 0.6, at: [2.4, 0.6] }, { t: 0.8 }, { map: ['#......#', '2..1..3.', '#......#'], mon: [['spider', 1.8, 0.4], ['spider', 4.8, 1.6]], t: 0.7, at: [3, 0.6], z: 7 }, { map: ['#......#', '.2.1..3.', '#......#'], mon: [['spider', 1.8, 0.4], ['spider', 4.8, 1.6]], t: 0.8, at: [3, 0.6], z: 7 }],
  helm: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 2.6, 1], ['spider', 3.6, 1.1], ['bat', 4.8, 1]], t: 0.2, at: [2.8, 1], z: 5.4 }, {}, { t: 0.36, at: [3.6, 1] }, { map: ['##...##', '1.ab.a.', '##...##'], mon: [], t: 0.22 }, { t: 0.56 }, { deck: ['helm', 'sword', 'miner'], map: ['2#...##', '1......', '3#...##'], mon: [['spider', 3, 0.2], ['spider', 4, 1], ['spider', 3, 1.9]], t: 0.3 }, { map: ['a...b..', '1......', 'b..a...'], mon: [['spider', 3.4, 0.2], ['spider', 4.8, 1], ['spider', 3, 1.9]], t: 0.72, at: [3, 0.9], z: 7 }],
  /* 돕기 */
  healer: [{ deck: ['healer', 'miner', 'sword'], map: ['##...##', '.2.1.3.', '##...##'], pre: r => { Object.assign(r.heroes[1], { down: true, fell: 1, hp: 0 }); r.heroes[2].hp = 9; }, t: 0.34, at: [3, 0.9], z: 5.8 }, {}, { pre: r => { for (const u of r.heroes) u.hp = u.max; }, t: 0.6 }, { deck: ['healer'], map: ['##...##', '1......', '##...##'], mon: [['spider', 2.4, 0.4], ['spider', 3.6, 1], ['spider', 2.8, 1.8]], pre: () => 0, t: 0.34, at: [2, 0.9], z: 5 }, { pre: r => { for (const u of r.heroes.slice(1)) Object.assign(u, { down: true, fell: 1, hp: 0 }); }, t: 0.3 }, { pre: r => { for (const u of r.heroes) u.hp = 20; }, t: 1.2 }, { pre: r => { for (const u of r.heroes.slice(1)) Object.assign(u, { down: true, fell: 1, hp: 0 }); }, t: 0.26 }],
  broom: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 1.8, 0.4], ['spider', 2.4, 1.6], ['spider', 1.4, 1]], t: 0.34, at: [2.3, 0.8], z: 6 }, {}, { t: 0.64, at: [3.2, 0.9] }, { map: ['##...##', '1......', '##...##'], things: { ice: [[4, 1]] }, t: 0.36 }, { map: ['##a..##', '1.ab...', '##...##'], pre: r => { for (let i = 0; i < r.hp.length; i++) if (r.what[i]) r.hp[i] = r.max[i] * 0.34; }, t: 0.22, z: 5 }, { t: 0.95, at: [3.4, 0.9] }, { map: ['##...##', '...1...', '##...##'], mon: [['spider', 1.8, 0.5], ['spider', 4.4, 0.5], ['spider', 4.2, 1.6], ['bat', 1.8, 1.8]], t: 0.18, at: [3, 0.8] }],
  clock: [{ map: ['##...##', '...1...', '##...##'], t: 0.42, at: [3, 0.6], z: 5.4, pre: r => { r.clocked = true; r.time = 20; } }, {}, { deck: ['clock', 'miner', 'sword'], map: ['##...##', '.2.1.3.', '##...##'], t: 0.42 }, { deck: ['clock', 'miner', 'sword'], map: ['##...##', '.2.1.3.', '##...##'], t: 0.3, pre: r => { r.clocked = true; r.time = 20; for (const u of r.heroes) { u.log = [u.max]; u.hp = 20; } } }, { pre: r => { r.clocked = true; r.time = 7; }, t: 0.42 }, { deck: ['clock', 'miner', 'sword'], map: ['##...##', '.2.1.3.', '##...##'], pre: r => { for (const u of r.heroes.slice(1)) u.cool = 9; }, t: 0.36 }, { deck: ['clock', 'sword'], map: ['##...##', '1..2...', '##...##'], mon: [['spider', 3.8, 1], ['spider', 4.8, 0.4], ['bat', 4.6, 1.8]], t: 0.6, at: [2.6, 0.9], z: 5.6 }],
  gong: [{ deck: ['gong', 'miner', 'sword'], map: ['##...##', '.2.1.3.', '##...##'], pre: r => { for (const u of r.heroes.slice(1)) u.cool = 9; }, keep: true, t: 0.4, at: [3, 0.6], z: 5.6 }, {}, {}, { deck: ['gong', 'miner'], map: ['##...##', '.1..2..', '##...##'], at: [2.6, 0.6], z: 4.8 }, { deck: ['gong', 'sword'], map: ['##...##', '1.2....', '##...##'], mon: [['spider', 3.6, 0.3], ['spider', 4.4, 1], ['spider', 3.6, 1.8]], at: [2.4, 0.6], t: 0.5 }, { map: ['##...##', '.2.1.3.', '##...##'], things: { ice: [[4, 0]] }, pre: r => { for (const u of r.heroes.slice(1)) u.cool = 9; Object.assign(r.things[0], { used: true, t: 2 }); }, t: 0.42 }, { t: 0.5 }],
  grail: [{ deck: ['grail', 'miner', 'sword'], map: ['##...##', '.2.1.3.', '##...##'], t: 0.4, at: [3, 0.6], z: 5.6 }, {}, { mon: [['spider', 5.6, 1.2]], pre: () => 0, t: 0.7 }, { t: 0.42 }, { deck: ['grail', 'sword'], map: ['##...##', '1..2...', '##...##'], mon: [['spider', 3.6, 0.6], ['spider', 4, 1.4]], pre: r => { const u = r.heroes[1]; u.hp = 1; }, t: 0.5, at: [2.6, 0.7] }, { deck: ['grail', 'miner'], map: ['##...##', '.1..2..', '##...##'], pre: r => { r.heroes[1].hp = 20; }, t: 0.4, at: [2.6, 0.6], z: 4.8 }, { t: 0.5, z: 5.8 }],
  tome: [{ deck: ['tome', 'sword'], map: ['##...##', '1..2...', '##...##'], mon: [['spider', 4, 0.5], ['spider', 4.4, 1.3]], pre: r => { r.recent = r.heroes[1]; }, t: 0.24, at: [2, 0.8], z: 5.4 }, {}, { t: 0.32 }, { mon: [], keep: true, t: 0.36, pre: r => { r.recent = r.heroes[1]; r.recent.cool = 9; } }, { map: ['##...##', '12.....', '##...##'], mon: [['spider', 3.2, 0.3], ['spider', 4.2, 1], ['spider', 3.4, 1.8]], t: 0.2 }, { deck: ['tome', 'sword', 'bomber'], map: ['##...##', '1..2...', '##.3.##'], pre: r => { r.recent = r.heroes[1]; r.before = r.heroes[2]; }, t: 0.24 }, { deck: ['tome', 'sword', 'mage', 'miner'], map: ['##...##', '1.2.3..', '##.4.##'], mon: [['spider', 4.4, 0.4], ['spider', 5, 1.4]], t: 0.2, at: [2.4, 0.8], z: 6 }],
  /* 서부 */
  pan: [{ deck: ['pan', 'miner'], map: ['##.ab##', '..12c.#', '##...##'], t: 0.62, at: [2.9, 0.3], z: 5, pre: r => { for (let i = 0; i < r.hp.length; i++) if (r.what[i]) r.hp[i] = 1; } }, {}, { deck: ['pan', 'miner', 'mole'], map: ['##ab.##', '..1.2c#', '##...3#'], t: 0.55, at: [3, 0.6], z: 5.6 }, { deck: ['pan', 'sword'], map: ['##...##', '.12....', '##...##'], mon: [['spider', 3.2, 1], ['spider', 4.4, 0.4], ['spider', 4.4, 1.7]], pre: r => { for (const m of r.mon) m.hp = 1; }, t: 0.86, at: [2.4, 0.7] }, { mon: [['spider', 1, 1.3], ['spider', 2.2, 1.9], ['spider', 3.6, 1.8]], t: 0.6, at: [2.6, 0.7], z: 5.6 }, { map: ['##.cd##', '..12c.#', '##...##'], t: 0.74, at: [2.9, 0.3] }, { map: ['aab.bba', 'c.1.d.c', 'bba.aab'], mon: [['spider', 3.4, 1], ['spider', 5, 1.2]], t: 0.42, at: [3, 1], z: 7 }],
  gun: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 3.2, 0.2], ['spider', 4.5, 1], ['bat', 3.4, 1.9]], t: 0.26, at: [1.8, 0.8], z: 5.4 }, {}, { mon: [['spider', 2.8, 0.7], ['spider', 4.2, 1.4], ['bat', 4.4, 0.1]], pre: r => { for (const m of r.mon) m.hp = m.max = 90; }, t: 0.24 }, { deck: ['gun', 'miner', 'sword'], map: ['##...##', '..213..', '##...##'], mon: [['spider', 6.6, 1]], pre: r => { for (const u of r.heroes) { u.think = 9; u.path = []; } }, t: 0.2, at: [3, 0.6], z: 5 }, { mon: [['beetle', 3.4, 1], ['spider', 4.4, 0.4], ['spider', 4.4, 1.8]], pre: r => { for (const m of r.mon) m.hp = m.max = 900; }, t: 0.96, at: [2, 0.8] }, { keep: true, t: 0.4 }, { map: ['##....#', '1......', '##....#'], mon: [['spider', 2.6, 0], ['beetle', 4, 0.2], ['bat', 5.4, 0], ['spider', 2.6, 2], ['spider', 4, 1.9], ['spider', 5.4, 1.8]], t: 0.5, at: [2.5, 0.8], z: 6.6 }],
  wheel: [{ deck: ['wheel', 'miner', 'sword'], map: ['##...##', '..213..', '##...##'], mon: [['spider', 0.2, 1], ['spider', 6, 0.7], ['spider', 5.6, 1.7]], t: 0.5, at: [3, 0.9], z: 7 }, {}, { mon: [['spider', 0.6, 1], ['spider', 5.4, 0.9]], t: 0.72 }, { deck: ['wheel'], map: ['##...##', '1......', '##...##'], mon: [['spider', 3.4, 0.5], ['spider', 4.4, 1], ['spider', 3.6, 1.6]], t: 0.5, at: [2.6, 0.9], z: 6 }, { map: ['##...##', '.......', '..213..', '.......', '##...##'], mon: [['spider', 0.4, 1.4], ['spider', 5.8, 1.4], ['spider', 4.4, 3.8]], pre: r => { r.heroes[0].vals.wheel = 1; }, t: 1.04, at: [3, 1.7], z: 8.4 }, { t: 0.5 }, { map: ['##...##', '.......', '##..1##'], deck: ['wheel'], mon: [['spider', 1, 1], ['spider', 2.2, 1], ['bat', 0.4, 1]], t: 0.98, at: [3, 0.8], z: 7 }],
  harp: [{ map: ['##...##', '1......', '##...##'], mon: [['spider', 3, 0.3], ['spider', 4.5, 1], ['bat', 3, 1.9]], t: 0.9, at: [1.9, 0.6], z: 5.6 }, {}, { deck: ['harp', 'sword'], map: ['##...##', '1.2....', '##...##'], mon: [['spider', 3.2, 1], ['spider', 4.6, 0.4], ['spider', 4.4, 1.8]], t: 0.8, at: [2, 0.6] }, { deck: ['harp', 'miner', 'sword'], map: ['##...##', '.2.1.3.', '##...##'], mon: [], t: 0.4, at: [3, 0.6] }, { deck: ['harp', 'miner', 'sword'], map: ['##...##', '21.3...', '##...##'], mon: [['spider', 5, 0.4], ['spider', 5, 1.7]], pre: r => { for (const u of r.heroes) u.hp = u.max * 0.4; }, t: 1.4, at: [2.3, 0.5], z: 6 }, { mon: [['beetle', 3.4, 1], ['spider', 5, 0.2]], t: 0.8 }, { mon: [['spider', 2.2, 0.2], ['spider', 3.6, 0.6], ['bat', 5, 0.8], ['spider', 2.6, 1.9], ['spider', 4.2, 1.8]], t: 1, z: 6.2, at: [2.2, 0.7] }],
};
