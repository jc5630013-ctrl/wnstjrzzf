/* 닭 몰래 더 캐기.
   광물과 몬스터를 다 채우면 문이 열리지만 바로 떠나지 않는다. 굴 위에서 닭이 자는 동안 바위마다 금이 솟고, 연장은 하던 대로 알아서 캔다.
   사람은 망을 본다. 콧방울이 터지면 닭이 곧 눈을 뜬다는 뜻이다. 굴을 누르고 있으면 모두 바닥에 누워 낡은 연장인 척한다.
   닭이 그냥 지나가면 자루의 값이 한 배씩 오른다. 문을 누르면 자루를 들고 나간다. 움직이다 들키거나 날이 밝으면 자루만 쏟는다. 층은 이미 깬 것이다.
   숫자는 모두 여기 ROOST에 있다 */
'use strict';
const ROOST = {
  least: 7,                                   // 이만큼(초)도 안 남았으면 몰래 캐지 않고 바로 떠난다
  ores: 13, gem: 0.12, gold: { gold: 1, diamond: 3 },   // 한꺼번에 솟아 있는 금의 수, 그 가운데 다이아몬드의 비율, 하나의 값(냥)
  dash: 1.7, hurry: 1.35,                     // 몰래 캘 때는 모두 이만큼 더 빨리 캐고 더 빨리 걷는다
  hp: 0.3, back: [0.3, 0.8],                 // 금의 단단함(보통 광물의 몇 배), 캐낸 자리가 아닌 다른 바위에서 다시 솟을 때까지(초)
  first: [3.2, 4.2], nap: [2.2, 4.2],         // 처음 잠들어 있는 시간, 그다음부터 잠들어 있는 시간(초)
  sign: [0.95, 0.72], look: [1.1, 2],         // 콧방울이 터지고 눈을 뜰 때까지(뒤로 갈수록 짧아진다), 눈을 뜨고 있는 시간
  trick: [3, 0.34],                           // 셋째 번부터 이 확률로, 눈을 감으려다 다시 뜬다
  fuss: 0.55,                                 // 스킬을 쓰면 이만큼(초) 뒤에 콧방울이 터진다
  grace: 0.16,                                // 눈을 뜬 뒤 이만큼(초)까지는 봐준다
  most: 9,                                    // 자루의 값은 아홉 배까지 오른다
};

/* ---------- 닭의 얼굴 ----------
   굴 위에서 거꾸로 들여다본다. (0,0)은 천장 한가운데이고 아래가 +다.
   o: open 눈을 뜬 정도(0~1), drop 고개를 내민 정도(0~1), snot 콧방울의 크기, look 눈동자 [-1~1, -1~1], crow 부리를 벌린 정도(0~1), puff 깃을 세운 정도(0~1), t 시각 */
const COCK = { col: PAPER, lit: '#ffffff', shade: '#dccba0', deep: '#a8966a', red: '#f0402c', dark: '#a81f12', gold: GOLD, amber: '#d98e10' };
function drawRooster(g, o) {
  const C = COCK, { open = 0, drop = 0, snot = 0, look = [0, 0], crow = 0, puff = 0, t = 0 } = o, y = drop * 9, tilt = (1 - drop) * 0.1 + Math.sin(t * 1.6) * 0.02 * (1 - drop), up = puff * 3.4;
  /* 굴 턱을 짚은 날개 끝 */
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * (35 - drop * 2), 1 - (1 - drop) * 0.6); g.scale(s, 1);
    const tip = (x, l, w, k) => [x - w, -12, x + w, -12, x + w * 1.08, l * 0.45, x + w * 0.2 + k, l, x - w * 0.9, l * 0.5];
    for (const [x, l, k] of [[-6.4, 8.4, -1], [-1.6, 11, -0.2], [3.4, 10.4, 0.6], [8, 7.6, 1.4]]) { cut(g, tip(x, l, 2.9, k), 'rgba(12,14,24,.4)', 1.4, 1.6); cut(g, tip(x, l, 2.9, k), s > 0 ? C.shade : C.col); cut(g, [x + 0.9, -12, x + 2.9, -12, x + 3.1, l * 0.45, x + 0.58 + k, l, x + 0.9, l * 0.5], s > 0 ? C.deep : C.shade); }
    g.restore();
  }
  g.save(); g.translate(0, y);
  /* 목깃. 머리 뒤로 층층이 드리운다 */
  const ruff = (w, h, n, col, k) => { const p = [-w * 0.8, -22 - y]; for (let i = 0; i <= n; i++) { const q = i / n * 2 - 1, e = 1 - q * q; p.push(q * w - w / n * 0.5, h * (0.42 + e * 0.58) - 3.6 - k, q * w, h * (0.42 + e * 0.58) + 3 + up * (0.6 + 0.4 * (i % 2)) + k); } p.push(w * 0.8, -22 - y); return [p, col]; };
  for (const [p, col] of [ruff(25, 21, 7, C.deep, 0), ruff(21.4, 17, 6, C.shade, 0.6), ruff(17, 12, 5, C.col, 0.4)]) cut(g, p, col);
  g.rotate(tilt);
  /* 볏 */
  const comb = [-9, 7, -11.6, -1 - up * 0.5, -6.6, 2, -5.4, -6.4 - up, -1.4, 0.4, 0.6, -8.6 - up, 3, 0.4, 6.4, -6 - up, 7.2, 2, 11.8, -0.6 - up * 0.5, 9, 7];
  cut(g, comb, C.red); cut(g, [0.6, -8.6 - up, 3, 0.4, 6.4, -6 - up, 7.2, 2, 11.8, -0.6 - up * 0.5, 9, 7, 1, 7], C.dark); cut(g, [0.6, -8.6 - up, 3, 0.4, 2, 7, 0.4, 7], C.red);
  /* 머리 */
  const head = [-8.6, 4.4, -13.4, 9.6, -14.6, 17, -11, 25, -4, 29.6, 4, 29.6, 11, 25, 14.6, 17, 13.4, 9.6, 8.6, 4.4];
  cut(g, head, C.col); cut(g, [3.4, 4.4, 8.6, 4.4, 13.4, 9.6, 14.6, 17, 11, 25, 4, 29.6, 0.6, 29.6, 2.8, 18], C.shade); cut(g, [-8.6, 4.4, 0, 4.4, -3, 9.4, -12, 12.4, -13.4, 9.6], C.lit);
  /* 눈 둘레의 붉은 살 */
  for (const s of [-1, 1]) cut(g, [s * 1.6, 12.6, s * 6, 8.4, s * 12.4, 10, s * 14.6, 16.8, s * 11.4, 23.4, s * 5.4, 23, s * 2, 18.6], s > 0 ? C.dark : C.red);
  /* 부리 밑의 살 */
  for (const s of [-1, 1]) cut(g, [s * 0.4, 27.6, s * 4.6, 26, s * 7, 32 + crow * 3, s * 5.6, 37.4 + crow * 3, s * 3, 38.6 + crow * 3, s * 0.8, 34 + crow * 3], s > 0 ? C.dark : C.red);
  /* 부리 */
  if (crow > 0) { cut(g, [-4.6, 23, 4.6, 23, 3.4, 27 + crow * 7, 0, 30 + crow * 8, -3.4, 27 + crow * 7], '#5d0f08'); cut(g, [-2.2, 26 + crow * 4, 2.2, 26 + crow * 4, 0, 28 + crow * 7], '#ff8a75'); cut(g, [-3.6, 26.6 + crow * 6.6, 0, 28.4 + crow * 6.8, 3.6, 26.6 + crow * 6.6, 0, 32.4 + crow * 8], C.amber); }
  cut(g, [-5.6, 19.6, 0, 16.4, 5.6, 19.6, 3.6, 26 - crow * 1.6, 0, 32.4 - crow * 5, -3.6, 26 - crow * 1.6], C.gold); cut(g, [0, 16.4, 5.6, 19.6, 3.6, 26 - crow * 1.6, 0, 32.4 - crow * 5, 0.8, 22], C.amber); cut(g, [-5.6, 19.6, 0, 16.4, -0.6, 20.4, -3.6, 21.8], '#ffe69a');
  for (const s of [-1, 1]) cut(g, blob(s * 1.9, 20.8, 0.7, 5), '#7a4a05');
  /* 눈. 감으면 아래로 처진 줄이고, 뜨면 눈썹이 비스듬히 누른다 */
  for (const s of [-1, 1]) {
    const x = s * 7.9, e = 15.6;
    if (open < 0.08) { cut(g, strip([x - 4, e - 0.4, x - 2, e + 1.7, x + 2, e + 1.7, x + 4, e - 0.4], 1.5), INK); continue; }
    const ball = blob(x, e, 5.9, 9, 0.2, open), px = look[0] * 2.2, py = look[1] * 1.8 * open;
    cut(g, blob(x + 0.5, e + 0.8, 6.3, 9, 0.2, open), '#6d120a'); cut(g, ball, '#ffffff');
    g.save(); trace(g, ball); g.clip(); cut(g, blob(x + px, e + py, 3.1, 8), INK); cut(g, blob(x + px - 1, e + py - 1.1, 0.95, 5), '#ffffff'); const v = (1 - crow) * 1.9; cut(g, [x - s * 7, e - 3 + v, x + s * 7, e - 7 + v, x + s * 7, e - 9, x - s * 7, e - 9], s > 0 ? C.dark : C.red); g.restore();
  }
  /* 콧방울. 숨을 쉴 때마다 부풀고, 깨기 직전에 터진다 */
  if (snot > 0) { const r = snot, x = 4 + r * 0.72, v = 22 + r * 0.78; g.globalAlpha = 0.62; cut(g, blob(x, v, r, 10, 0.2), '#a9e2f2'); g.globalAlpha = 0.95; cut(g, blob(x - r * 0.34, v - r * 0.38, r * 0.26, 6), '#ffffff'); cut(g, nick(x + r * 0.2, v + r * 0.72, x + r * 0.76, v + r * 0.1, r * 0.16), '#ffffff'); g.globalAlpha = 1; }
  g.restore();
}
