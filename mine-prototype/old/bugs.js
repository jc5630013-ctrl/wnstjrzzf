/* 버릇이 별난 몬스터 여섯과 굴마다 다른 왕 넷의 그림. 그리는 규칙은 art.js 맨 위와 같다.
   모두 먹빛 몸에 붉은 눈이고, 그림자만 봐도 누구인지 알게 윤곽을 서로 다르게 깎았다. 왕은 금관을 쓴다.
   art.js의 BUGS에 더해 두면 거미나 사슴벌레와 똑같이 drawBug로 그려진다.
   paint는 등에 칠하는 무늬, under는 등딱지 밑에 보이는 것, over(g, s, put)은 몸 위에 곧게 세우는 것이다. put(x, y, h)는 몸의 점이 화면에서 어디인지 알려 준다 */
'use strict';
const DUST = '#c9b48a';
const CROWN = [-6, 0, -7, -7.4, -3, -3.6, 0, -9, 3, -3.6, 7, -7.4, 6, 0];
/* 왕관. 빛은 왼쪽 위에서 온다 */
function drawCrown(g, x, y, k = 1, tilt = 0) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(k, k);
  cut(g, CROWN, '#7a4a08', 0.7, 1.1); cut(g, CROWN, GOLD); cut(g, [0, 0, 0, -9, 3, -3.6, 7, -7.4, 6, 0], '#d99414');
  cut(g, [-6, 0, -6.2, -1.9, 6.2, -1.9, 6, 0], '#fff0a8'); cut(g, blob(0, -3.2, 1.3, 6), RED);
  g.restore();
}
const step6 = (s, m, i, w = 0.22) => Math.sin(s.run * 6.28 + i * 2.1 + (m > 0 ? 0 : 3.1)) * w;
/* 점들을 (x, y) 둘레로 a만큼 돌린다 */
const swing = (p, a, x = 0, y = 0) => { const c = Math.cos(a), k = Math.sin(a), q = []; for (let i = 0; i < p.length; i += 2) { const u = p[i] - x, v = p[i + 1] - y; q.push(x + u * c - v * k, y + u * k + v * c); } return q; };

Object.assign(BUGS, {
  /* 도둑개미. 허리가 잘록하고 더듬이가 꺾였다 */
  ant: s => {
    const o = (s.bite || 0) * 1.3;
    return { tall: 3.8,
      legs: both(m => [0, 1, 2].map(i => leg(1.4 - i * 1.9, m * 1.2, (0.66 + i * 0.66 + step6(s, m, i, 0.26)) * m, 5.8, 5.4, [-0.9, 0.6, 0.9][i] * m, 1.3))),
      body: [blob(-7.6, 0, 4.9, 9, 0.2, 0.84), blob(-2.6, 0, 1.5, 6), blob(0.4, 0, 2.5, 7), [2.4, -2.8, 5.4, -4.1, 8.8, -3, 9.8, 0, 8.8, 3, 5.4, 4.1, 2.4, 2.8],
        ...both(m => [[8.2, m * 2.4, 12.4, m * (3.8 + o), 14.6, m * (1 + o * 0.6), 11.6, m * (1.8 + o * 0.5), 8.8, m * 0.7]])],
      feel: both(m => [strip([6.6, m * 2.8, 8.4, m * 8, 14.4, m * 10.4], 1.1)]),
      cuts: [nick(-10.6, -2, -10, 2.4, 1), nick(-8, -3.6, -7.4, 3.6, 1)],
      eyes: both(m => [blob(6.8, m * 2.3, 1.35, 6)]) };
  },
  /* 폭탄벌레. big 부푼 정도, hot 달아오른 정도(0~1). 등에 심지가 있고 부풀면 배의 틈으로 불빛이 샌다 */
  fuse: s => {
    const k = 1 + (s.big || 0) * 0.46, h = s.hot || 0, glow = h > 0 ? mix('#ffb02e', '#ffffff', h > 0.6 ? 0.5 : 0) : mix(s.col || INK, '#ff7a1e', 0.62);
    return { tall: 5.6 * k,
      legs: both(m => [0, 1, 2].map(i => leg(3.2 - i * 3.4, m * 4.2 * k, (0.7 + i * 0.78 + step6(s, m, i)) * m, 4, 3.4, (i < 1 ? -0.8 : 0.8) * m, 1.9))),
      body: [blob(-1.8, 0, 7.6 * k, 11, 0.2), [4.6 * k, -3.2, 8.4 * k, -2.8, 10.2 * k, 0, 8.4 * k, 2.8, 4.6 * k, 3.2]],
      cuts: [],
      paint: [...both(m => [[nick(-7 * k, m * 1.2, -1 * k, m * 5 * k, 1.5 + h * 1.6), glow], [nick(-1.6 * k, m * 0.6, 3.6 * k, m * 4 * k, 1.3 + h * 1.4), glow]]), [nick(-8 * k, 0, 1 * k, 0, 1.2 + h * 1.5), glow]],
      eyes: both(m => [blob(8 * k, m * 1.6, 1.25, 6)]),
      over(g, s, put) {
        const [x, y] = put(-2.6 * k, 0), t = s.t || 0, r = 1 + (s.big || 0) * 0.3;
        cut(g, block(x - 2.4 * r, y - 2, x + 2.4 * r, y + 0.6, 0.6), s.deep); cut(g, block(x - 2.4 * r, y - 2, x + 2.4 * r, y - 1.2, 0.4), s.lit);
        cut(g, strip([x, y - 1.6, x + 0.8, y - 4.8, x + 3.4, y - 6.4, x + 5.4, y - 5.2], 1.1), DUST);
        const q = 1 + h * 0.5 + Math.sin(t * 40) * 0.2, z = [x + 5.8, y - 4.8]; cut(g, star4(z[0], z[1], 2.4 * q), RED); cut(g, star4(z[0], z[1], 1.7 * q), GOLD); cut(g, star4(z[0], z[1], 0.8 * q), '#ffffff');
      } };
  },
  /* 불나방. 앞에서 본 모습이다. 날개의 눈 무늬는 먹은 불꽃만큼 파랗게 빛난다(fire) */
  moth: s => {
    const y = -3.4 * Math.cos(s.run * 6.28), ring = s.fire ? FIRE : DUST, core = s.fire ? '#d5f8fb' : s.col, w = s.fire ? 3 : 2.5;
    return { fly: true, tall: 0, legs: [],
      body: [...both(m => [[m * 1.4, -3.4, m * 6.6, -10 + y, m * 13, -10 + y * 1.5, m * 14.8, -5 + y * 1.5, m * 11, 0.6 + y, m * 3.4, 1.4], [m * 2, 0.2, m * 8.8, 1.2 + y * 0.7, m * 11, 5 + y * 0.6, m * 7.6, 8.8 + y * 0.4, m * 3, 6], strip([m * 0.8, -7, m * 3, -11.4, m * 6.4, -13.4], 1.5)]),
        [-2.6, -5.4, -1.5, -7.8, 1.5, -7.8, 2.6, -5.4, 2.4, 2.4, 1.2, 8.8, -1.2, 8.8, -2.4, 2.4]],
      cuts: both(m => [nick(m * 2.6, -4, m * 7, -8.6 + y, 0.9), nick(m * 3.4, 2, m * 7, 6 + y * 0.5, 0.8)]),
      paint: both(m => [[blob(m * 9.8, -5.2 + y * 1.3, w, 8), ring], [blob(m * 9.8, -5.2 + y * 1.3, w * 0.52, 7), core], [blob(m * 7.4, 5 + y * 0.5, w * 0.6, 7), ring]]),
      eyes: both(m => [blob(m * 1.5, -5.6, 1.35, 6)]) };
  },
  /* 땅강아지. 앞발이 삽이다 */
  cricket: s => {
    const o = (s.bite || 0) * 1.4, k = s.dig ? Math.sin(s.run * 12.6) * 0.3 : 0;
    return { tall: 3.8,
      legs: both(m => [leg(-1.4, m * 2.8, (1.5 + step6(s, m, 0)) * m, 4.6, 4.2, 0.8 * m, 1.7), leg(-6, m * 2.6, (2.3 + step6(s, m, 1)) * m, 5.6, 5, 0.6 * m, 2)]),
      body: [...both(m => [strip([-12, m * 1.6, -15.4, m * 3.4], 1.2)]), [-13, -1.8, -11, -3.6, -2, -4, -1, -3, -1, 3, -2, 4, -11, 3.6, -13, 1.8], [-2, -4, 2, -5.2, 5.4, -4.2, 6.4, 0, 5.4, 4.2, 2, 5.2, -2, 4], [5.4, -2.8, 8.6, -2.4, 9.9, 0, 8.6, 2.4, 5.4, 2.8],
        ...both(m => [swing([2.6, m * 4, 4.6, m * (8.4 + o), 9, m * (11.4 + o), 14.6, m * (11.8 + o), 12.4, m * (9.6 + o), 16.6, m * (8.6 + o), 13, m * (7 + o), 16.4, m * (4.8 + o), 12, m * (4.6 + o), 8.4, m * (4.2 + o), 6, m * 3.6], m * k, 3, m * 4)])],
      cuts: [nick(-10.4, -3, -10, 3, 1), nick(-7.4, -3.5, -7, 3.5, 1), nick(-4.4, -3.6, -4, 3.6, 1), ...both(m => [nick(5.4, m * (7 + o), 11.8, m * (9.4 + o), 1), nick(6.4, m * (5.6 + o), 12.4, m * (6.4 + o), 1)])],
      eyes: both(m => [blob(7.6, m * 1.6, 1.25, 6)]) };
  },
  /* 쇠똥구리. 머리가 톱니 난 삽이다. 굴리는 바위는 drawBall이 따로 그린다 */
  roller: s => ({ tall: 5,
    legs: both(m => [0, 1, 2].map(i => leg(3 - i * 3.2, m * 4.6, (0.62 + i * 0.8 + step6(s, m, i)) * m, 5, 4.2, (i < 1 ? -0.7 : 0.8) * m, 2.1))),
    body: [[-9, -2.6, -7.2, -6.6, -1.4, -8.2, 2.2, -7.4, 3.2, -5, 3.2, 5, 2.2, 7.4, -1.4, 8.2, -7.2, 6.6, -9, 2.6], [2.4, -6.6, 5.6, -7, 9, -5.2, 9.2, -3.4, 11, -3.4, 10.4, -1.4, 12.2, 0, 10.4, 1.4, 11, 3.4, 9.2, 3.4, 9, 5.2, 5.6, 7, 2.4, 6.6]],
    cuts: [nick(-8.6, 0, 2.4, 0, 1), ...both(m => [nick(-6.6, m * 3.2, 0.8, m * 5, 0.9)])],
    eyes: both(m => [blob(6.4, m * 3.9, 1.25, 6), blob(8, m * 1.5, 0.9, 6)]) }),
  /* 무당벌레. 등에 붉은 점이 있고 고깔을 썼다. dance 굿을 하는 정도(0~1) */
  shaman: s => ({ tall: 5.4,
    legs: both(m => [0, 1, 2].map(i => leg(2.6 - i * 3, m * 4.4, (0.72 + i * 0.76 + step6(s, m, i)) * m, 3.8, 3.2, (i < 1 ? -0.8 : 0.8) * m, 1.7))),
    body: [[-8.6, -2.6, -6.8, -6.4, -1.8, -7.8, 2.8, -6.8, 4.6, -3.6, 4.6, 3.6, 2.8, 6.8, -1.8, 7.8, -6.8, 6.4, -8.6, 2.6], [4, -3.2, 7, -2.8, 8.4, 0, 7, 2.8, 4, 3.2]],
    cuts: [nick(-8.4, 0, 4.4, 0, 1)],
    paint: both(m => [[blob(-5, m * 3.1, 1.7, 7), RED], [blob(-1, m * 5.4, 1.5, 7), RED], [blob(0.2, m * 2.2, 1.3, 7), RED]]),
    eyes: both(m => [blob(6.8, m * 1.7, 1.2, 6)]),
    over(g, s, put) {
      const [x, y] = put(-0.6, 0), w = Math.sin((s.t || 0) * 14) * (s.dance || 0) * 3;
      cut(g, [x - 4.6, y + 0.8, x - 0.4 + w, y - 12.4, x + 4.6, y + 0.8, x, y + 2.2], PAPER); cut(g, [x + 0.8, y + 2, x - 0.4 + w, y - 12.4, x + 4.6, y + 0.8], '#cdbf9c');
      cut(g, blob(x - 0.4 + w, y - 12.6, 1.5, 7), RED);
    } }),

  /* 왕거미. 등에 거미줄 무늬가 있다 */
  kingspider: s => {
    const o = (s.bite || 0) * 1.6, web = s.eye ? '#ffffff' : '#8d949c';
    return { tall: 6,
      legs: both(m => [0, 1, 2, 3].map(i => leg(2.8 - i * 1.6, m * 2.6, (0.6 + i * 0.55 + Math.sin(s.run * 6.28 + i * 1.9 + (m > 0 ? 0 : 1.6)) * 0.16) * m, 9.4, 9.6, [-1.05, -0.7, 0.7, 1.05][i] * m, 2.4))),
      body: [blob(-7.4, 0, 9, 11), blob(4.4, 0, 5.4, 9), ...both(m => [[8, m * 1, 12, m * (3 + o), 14, m * (0.8 + o * 0.6), 10.6, m * 0.4]])],
      cuts: [],
      paint: [...[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * 6.28 + 0.26; return [nick(-7.4, 0, -7.4 + Math.cos(a) * 8, Math.sin(a) * 8, 0.8), web]; }), ...[3, 5.8].flatMap(r => [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * 6.28 + 0.26, b = a + 1.047; return [strip([-7.4 + Math.cos(a) * r, Math.sin(a) * r, -7.4 + Math.cos(b) * r, Math.sin(b) * r], 0.7), web]; }))],
      eyes: both(m => [blob(7.8, m * 1.8, 1.6, 6), blob(5.2, m * 3.4, 1.2, 6), blob(4.6, m * 1.2, 0.9, 6)]),
      over(g, s, put) { const [x, y] = put(-1.4, 0); drawCrown(g, x, y - 0.6, 0.94); } };
  },
  /* 왕박쥐. gape 불을 뿜으려고 입을 벌린 정도 */
  kingbat: s => {
    const y = -4.6 * Math.cos(s.run * 6.28), o = s.gape || 0;
    return { fly: true, tall: 0, legs: [],
      body: [...both(m => [[m * 2.6, -4.6, m * 8.4, -11 + y * 0.8, m * 11.4, -13.4 + y * 1.1, m * 13, -10 + y * 1.2, m * 21.6, -8.4 + y * 1.9, m * 19.4, -0.6 + y * 1.5, m * 15.6, -3 + y * 1.2, m * 13.6, 4 + y, m * 10.2, 0.4 + y * 0.8, m * 7.6, 6.6 + y * 0.5, m * 4.6, 2.4]]),
        [-5.6, -13.4, -2, -8.2, 2, -8.2, 5.6, -13.6, 6.2, -3, 3.8, 7, 0, 10.6, -3.8, 7, -6.2, -3]],
      cuts: both(m => [nick(m * 4.6, -4.4, m * 18, -6.4 + y * 1.6, 1.1), nick(m * 5, -2.4, m * 14.4, 0.6 + y * 1.1, 1), nick(m * 4.6, 0, m * 9, 3.4 + y * 0.6, 0.9)]),
      paint: [[[-3, 2.6 + o, 0, 1, 3, 2.6 + o, 2, 7, 0, 8.8, -2, 7], '#8f2a1a'], ...(o > 0 ? [[[-3.2, 0.4, 3.2, 0.4, 2.2, 1.4 + o * 4, -2.2, 1.4 + o * 4], GOLD], [[-2, 0.8, 2, 0.8, 1.2, 1 + o * 2.6, -1.2, 1 + o * 2.6], '#ffffff']] : []), ...both(m => [[[m * 0.7, 0.2, m * 2.5, 0.2, m * 1.7, 2.6], PAPER]])],
      eyes: both(m => [blob(m * 2.3, -3.2, 1.8, 6), blob(m * 4, -5.8, 1, 6), blob(m * 1, -6, 0.8, 6)]),
      over(g) { drawCrown(g, 0, -8.6, 0.92); } };
  },
  /* 왕사슴벌레. split 등딱지가 벌어진 정도(0~1). 벌어지면 속살이 드러난다 */
  kingbeetle: s => {
    const o = (s.bite || 0) * 2.2, w = s.split || 0, wag = w > 0 ? Math.sin((s.t || 0) * 30) * 0.12 : 0;
    return { tall: 6.6,
      legs: both(m => [0, 1, 2].map(i => leg(4 - i * 4.4, m * 5.6, (0.66 + i * 0.78 + (w > 0 ? Math.sin((s.t || 0) * 26 + i * 2) * 0.3 : step6(s, m, i))) * m, 6.6, 5.6, (i < 1 ? -0.8 : 0.8) * m, 2.6))),
      under: w > 0 ? [[[-14, -3.4, -8, -6.4, 0, -6, 2.6, -3.4, 2.6, 3.4, 0, 6, -8, 6.4, -14, 3.4], '#c8402c'], [[-12.4, -1.6, -8, -4.4, 0, -4, 0, 0, -8, 0.4], '#f08a5c'], ...both(m => [[swing([-1, m * 1, -8, m * 4, -17, m * 6.4, -18, m * 9.4, -9, m * 9.4, 0, m * 4], m * (0.36 + wag) * w, 1, m * 2), '#e9dcc0']])] : [],
      body: [...both(m => [swing([-14.4, m * 0.2, -13, m * 5.4, -7, m * 9.2, 1, m * 9, 3, m * 6.6, 3, m * 0.2], m * w * -0.95, 3, m * 8.4)]), [2.2, -8.2, 7.4, -7.6, 10, -4, 10, 4, 7.4, 7.6, 2.2, 8.2],
        ...both(m => [[8.6, m * 4.6, 13, m * (9 + o), 19.6, m * (8.4 + o), 23.4, m * (2.2 + o), 19.6, m * (4.6 + o), 18, m * (5.8 + o), 16.2, m * (2.8 + o), 15, m * (5 + o), 10.4, m * 1.8]])],
      cuts: w > 0 ? [] : both(m => [nick(-11.4, m * 3.4, -1.6, m * 6.4, 1.1)]),
      eyes: both(m => [blob(8.8, m * 4.2, 1.6, 6), blob(6.6, m * 1.8, 1.1, 6)]),
      over(g, s, put) { const [x, y] = put(4.6, 0); drawCrown(g, x, y - 1, 1); } };
  },
});

/* 왕밤벌레. 밤벌레와 똑같이 그리고 크기와 왕관만 다르다. s는 drawGrub과 같다 */
function drawGulp(g, s, c, th) {
  drawGrub(g, s, c, th);
  if (s.rise < 0.5) return;
  const bend = (s.sway || 0) * 2.2, y = (1 - s.rise) * 25 - 11.4 - (s.open || 0) * 1.4 - 12;
  drawCrown(g, bend * 1.4, y + 3, 0.86, bend * 0.05);
}
/* 도둑개미가 이고 가는 광물 */
const drawLoot = (g, id, x, y, t) => { g.save(); g.translate(x, y + Math.sin(t * 14) * 0.8); g.rotate(Math.sin(t * 14) * 0.08); g.scale(0.82, 0.82); drawGem(g, id); g.restore(); };
/* 쇠똥구리의 바위. r 크기, roll 구른 만큼, a 구르는 쪽. 겉의 홈이 구르는 쪽으로 돌아간다 */
const DENTS = [[0.2, 0.5], [1.5, -0.5], [2.6, 0.3], [3.7, -0.35], [4.9, 0.55], [5.7, -0.1]];
function drawBall(g, x, y, r, roll, a, th, rate = 1) {
  g.save(); g.translate(x, y - r * 0.86);
  const p = blob(0, 0, r, 11, 0.2), col = mix(th.rock, th.edge, 0.3);
  cut(g, p, th.face, 0.5, 0.9, 1.03); cut(g, p, col);
  g.save(); trace(g, p); g.clip();
  cut(g, [r * 0.22, -r * 2, r * 2, -r * 2, r * 2, r * 2, -r * 0.5, r * 2, r * 0.1, r * 0.3], th.rock); cut(g, [-r * 2, -r * 2, r * 0.4, -r * 2, -r * 0.1, -r * 0.5, -r * 0.62, r * 0.2, -r * 2, r * 0.5], mix(th.edge, th.glow, 0.35));
  const c = Math.cos(a), s = Math.sin(a);
  for (const [w, v] of DENTS) {
    const q = roll + w, f = Math.sin(q) * Math.sqrt(1 - v * v), z = Math.cos(q); if (z < 0.05) continue;
    const u = f * r * 0.94, n = v * r * 0.94, X = u * c - n * s, Y = (u * s + n * c) * 0.92, k = r * 0.2 * (0.45 + z * 0.75);
    cut(g, blob(X, Y, k, 6, w, 0.9), th.face); cut(g, blob(X - k * 0.2, Y - k * 0.34, k * 0.5, 5, w, 0.8), th.rock);
  }
  if (rate < 0.7) cut(g, nick(-r * 0.7, -r * 0.6, r * 0.2, r * 0.5, 1.6), INK);
  if (rate < 0.4) cut(g, nick(r * 0.7, -r * 0.5, -r * 0.1, r * 0.8, 1.6), INK);
  g.restore(); g.restore();
}
/* 땅강아지가 땅속으로 지나가는 자리. 흙이 들썩인다 */
function drawMound(g, x, y, t, th, big = 1) {
  g.save(); g.translate(x, y); g.scale(big, big);
  const h = i => 1 + Math.sin(t * 22 + i * 2.2) * 0.14;
  cut(g, blob(1.6, 1.6, 8.6, 9, 0.2, 0.5), th.shade);
  for (const [dx, dy, r, i] of [[-4.6, 0.6, 4, 0], [4.4, 1, 3.6, 1], [0, -0.4, 5.6, 2]]) {
    const p = [dx - r, dy + r * 0.3, dx - r * 0.72, dy - r * 0.42 * h(i), dx - r * 0.1, dy - r * 0.86 * h(i), dx + r * 0.66, dy - r * 0.46 * h(i), dx + r, dy + r * 0.34, dx + r * 0.2, dy + r * 0.6];
    cut(g, p, mix(th.floor, th.face, 0.52)); cut(g, [p[0], p[1], p[2], p[3], p[4], p[5], dx - r * 0.1, dy + r * 0.1], mix(th.floor, th.face, 0.24));
  }
  g.restore();
}
/* 바닥에 들러붙은 거미줄. q는 펴진 정도, 찢기면 줄어든다 */
function drawWeb(g, x, y, r, q, seed = 0) {
  g.save(); g.translate(x, y); g.scale(q, q * SQUASH);
  const n = 9, at = (i, d) => { const a = i / n * 6.283 + seed, w = d * (0.9 + spot(i, seed * 10 | 0, 5) * 0.2); return [Math.cos(a) * w, Math.sin(a) * w]; };
  for (const [col, w] of [['rgba(20,24,30,.3)', 2.3], ['#ffffff', 1.2]]) {
    g.beginPath();
    for (let i = 0; i < n; i++) shape(g, wind(nick(0, 0, ...at(i, r * 1.12), w * 1.3)), 0, 0);
    for (const d of [0.34, 0.62, 0.9]) for (let i = 0; i < n; i++) { const a = at(i, r * d), b = at(i + 1, r * d), m = at(i + 0.5, r * d * 0.86); shape(g, wind(strip([...a, ...m, ...b], w)), 0, 0); }
    g.fillStyle = col; g.fill();
  }
  g.restore();
}
/* 곧 덮칠 길. 붉은 띠 위로 화살 무늬가 흘러간다. q는 짙은 정도 */
function drawLane(g, x0, y0, x1, y1, w, q, t = 0) {
  const d = Math.hypot(x1 - x0, y1 - y0); if (d < 4) return;
  g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0));
  g.globalAlpha = 0.34 * q; cut(g, [0, -w, d - w * 0.6, -w, d + w * 0.4, 0, d - w * 0.6, w, 0, w, w * 0.7, 0], RED);
  g.globalAlpha = 0.85 * q; for (let s = (t * 60) % 16; s < d - 6; s += 16) cut(g, [s, -w * 0.62, s + 3, -w * 0.62, s + 7.4, 0, s + 3, w * 0.62, s, w * 0.62, s + 4.4, 0], RED);
  g.globalAlpha = 1; g.restore();
}
/* 바닥에서 타는 불. q는 불길의 크기 */
function drawBlaze(g, x, y, q, t) {
  cut(g, blob(x, y + 0.6, 7.4 * q, 9, 0.3, 0.52), 'rgba(24,14,10,.5)');
  drawEmber(g, x - 3.4 * q, y - 0.4, 0.8 * q, t * 1.3); drawEmber(g, x + 3.4 * q, y + 0.6, 0.86 * q, t * 1.3 + 2); drawEmber(g, x, y + 1.6, 1.05 * q, t * 1.3 + 4);
}
