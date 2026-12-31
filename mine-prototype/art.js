/* 60초 광산의 그림. 그림 파일은 하나도 없고 전부 여기 있는 점들을 이어서 그린다.

   그림 규칙
   1. 연장이 곧 캐릭터다. 눈 하나, 다리 하나, 색 하나(역할 색).
   2. 몬스터는 연장과 정반대다. 거미, 박쥐, 사슴벌레, 왕지네는 색 없는 먹빛 몸에 붉은 눈이 여럿이다.
      시간을 먹는 밤벌레만 연장에 없는 밤빛 갈색이다. 밤톨 머리에 눈이 둘이고, 시계를 먹으면 배에 시계가 비친다.
   3. 모든 것은 칼로 깎은 덩어리다. 둥근 선, 번지는 색, 둘레 선은 쓰지 않는다.
      바위와 광물은 제멋대로 깎이고, 사람이 만든 판과 단추와 카드는 모두 똑같이 반듯하다(block).
   4. 빛은 언제나 왼쪽 위에서 온다. 무엇이든 윗면은 밝고 오른쪽은 어둡고, 그림자는 오른쪽 아래로 눕는다.
   5. 크기는 한 칸에 맞춘다. 연장은 가로세로 한 칸 반쯤이고, 다 자라도 두 칸 안팎이다.
   6. 강화한 연장은 띠, 쇠날, 금빛 날과 상모 차례로 자란다. 자랄 때마다 그림자만 봐도 알게 윤곽이 바뀌고, 역할 색은 그대로다.
   7. 무엇이든 굴의 일부다. 광물은 바위 틈에 박혀 줄기로 이어지고 칸마다 모양이 다르다. 연장은 낮게 뛰고 그림자가 발에 붙는다.

   좌표: 발끝이 (0,0), 위가 -, 오른쪽을 본다. 한 칸이 16이다. 점은 x, y, x, y 차례로 적는다. */
'use strict';
const INK = '#17191c', PAPER = '#fff6e0', RED = '#ff4a36', FIRE = '#12a9d6', GOLD = '#ffc526';

/* ---------- 도구 ---------- */
/* 점들이 도는 방향을 맞춘다. 그래야 여러 조각을 한 번에 칠해도 겹친 곳이 비지 않는다 */
const wind = p => {
  let a = 0;
  for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; a += p[i] * p[j + 1] - p[j] * p[i + 1]; }
  if (a >= 0) return p;
  const q = [];
  for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]);
  return q;
};
const shape = (g, p, x, y) => { g.moveTo(p[0] + x, p[1] + y); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] + x, p[i + 1] + y); g.closePath(); };
const shapes = (g, list, x = 0, y = 0) => { g.beginPath(); for (const p of list) shape(g, p, x, y); };
const trace = (g, p, x = 0, y = 0, k = 1) => {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(x + p[i] * k, y + p[i + 1] * k);
  g.closePath();
};
const cut = (g, p, col, x, y, k) => { trace(g, p, x, y, k); g.fillStyle = col; g.fill(); };
/* 사람이 만든 것(판, 막대, 띠)의 모양. 네 귀퉁이를 q만큼 똑같이 깎은 반듯한 네모다 */
const block = (x0, y0, x1, y1, q = 0) => [x0 + q, y0, x1 - q, y0, x1, y0 + q, x1, y1 - q, x1 - q, y1, x0 + q, y1, x0, y1 - q, x0, y0 + q];
/* 두 색을 섞는다. t가 0이면 a, 1이면 b */
const mixed = new Map();
const mix = (a, b, t) => {
  const key = a + b + t;
  if (!mixed.has(key)) {
    const n = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), x = n(a), y = n(b);
    mixed.set(key, '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''));
  }
  return mixed.get(key);
};
/* 모난 동그라미. 귀퉁이마다 조금씩 어긋난다 */
const WOB = [0.97, 1.04, 0.95, 1.03, 0.98, 1.05, 0.96, 1.02, 1, 0.95, 1.04, 0.98];
const blob = (x, y, r, n = 8, turn = 0.35, flat = 1) => {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = turn + i / n * Math.PI * 2, q = r * WOB[(i * 5 + n) % 12];
    p.push(x + Math.cos(a) * q, y + Math.sin(a) * q * flat);
  }
  return p;
};
/* 칼집. 가운데가 넓고 양 끝이 뾰족하다 */
const nick = (x0, y0, x1, y1, w = 1) => {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w / 2, ny = dx / L * w / 2, mx = x0 + dx * 0.4, my = y0 + dy * 0.4;
  return [x0, y0, mx + nx, my + ny, x1, y1, mx - nx, my - ny];
};
/* 꺾인 띠 */
const strip = (p, w) => {
  const a = [], b = [];
  for (let i = 0; i < p.length; i += 2) {
    const s = Math.max(0, i - 2), e = Math.min(p.length - 2, i + 2), dx = p[e] - p[s], dy = p[e + 1] - p[s + 1], L = Math.hypot(dx, dy) || 1;
    a.push(p[i] - dy / L * w / 2, p[i + 1] + dx / L * w / 2);
    b.unshift(p[i] + dy / L * w / 2, p[i + 1] - dx / L * w / 2);
  }
  return [...a, ...b];
};
/* 높이 1마다 그림자가 오른쪽과 아래로 밀리는 길이. 바위도 연장도 벌레도 이 값을 쓴다 */
const SUN = [0.46, 0.24];
/* 몸 색 하나에서 밝은 면, 어두운 면, 홈 색을 만든다. 어두운 쪽은 굴의 그늘 색을 섞어 굴 안에 있는 것처럼 보인다 */
/* to와 q를 주면 몸도 띠도 쇠도 그 색으로 q만큼 물든다 */
const inks = (base, th, to = '', q = 0) => { const col = q ? mix(base, to, q) : base; return { col, lit: mix(col, th.glow, 0.46), shade: mix(col, th.face, 0.44), deep: mix(col, th.face, 0.68), dark: th.face, to, q }; };

/* ---------- 연장 ----------
   eye 눈 [x, y, 크기], top 꼭대기 높이, body 몸, cuts 홈,
   live 움직이는 부분, act 휘두르는 방식(swing 내리찍기, bump 들이받기, bore 뚫기, aim 겨누기, wave 부치기) */
const FOOT = [-2.3, 0, 4.6, 0, 4.2, -2, 1.9, -3.2, -2, -3];
const stick = (top, w = 1.8) => [-w, -1.6, w, -1.6, w * 0.96, top, -w * 0.96, top];
/* 둥근 테 */
const hoop = (x, y, r, w, n = 10, turn = 0.3) => { const p = []; for (let i = 0; i <= n + 1; i++) { const a = turn + i / n * Math.PI * 2, q = r * WOB[(i % n * 5 + n) % 12]; p.push(x + Math.cos(a) * q, y + Math.sin(a) * q); } return strip(p, w); };
const TOOLS = {
  /* 곡괭이 */
  miner: { act: 'swing', eye: [0, -17.6, 3.8], top: -25,
    body: [FOOT, stick(-15), [-1.9, -20, -1.7, -24.8, 1.7, -25, 2, -20], [-14, -12.4, -14.4, -16.4, -10, -19.6, -4.4, -21.8, 4.6, -22, 10, -19.4, 15.6, -12.8, 10, -15.8, 4.8, -13.6, -4.6, -13.4, -9, -15.4, -11.4, -12]],
    cuts: [nick(-12, -15.4, -5.4, -18.6, 1), nick(5.6, -18.6, 12.6, -14.8, 1)] },
  /* 폭탄 */
  bomber: { act: 'bump', eye: [0.8, -11.2, 4], top: -24,
    body: [FOOT, stick(-4), blob(0, -11, 8.7, 10), [-3.2, -18.4, -2.8, -21.4, 2.9, -21.6, 3.4, -18.4], strip([0.4, -21, 1.6, -23.8, 4.4, -24.6, 6.6, -23.4], 1.4)],
    cuts: [nick(-6.2, -9, -4.4, -15.4, 1.2)] },
  /* 삽 */
  mole: { act: 'swing', eye: [0.2, -17, 3.8], top: -25,
    body: [[-4.4, 0, 4.6, 0, 4.4, -2.8, -4.2, -3], stick(-11, 1.7), [-2.4, -9.6, -6.6, -11.2, -7.2, -18.6, -5, -22, 0.2, -25.2, 5.2, -21.8, 7.2, -18.4, 6.6, -11, 2.6, -9.6]],
    cuts: [nick(-5, -12.4, -5.2, -19.6, 1.1)] },
  /* 드릴 */
  robot: { act: 'bore', eye: [-1.7, -16.8, 3.7], top: -22,
    body: [[-7, 0, 3, 0, 2.8, -3.2, -6.8, -3.4], [-5.6, -3, 0.6, -3, 1.2, -13, -4.8, -13], [-8.4, -20, -6.6, -22, 3.8, -21.8, 6, -19.8, 6.2, -13.6, 4, -11.4, -6.8, -11.2, -8.6, -13.4], [5.4, -20.6, 15.4, -16.6, 5.4, -12.6]],
    cuts: [nick(-5.4, -1.6, 1.4, -1.6, 0.9)],
    live(s, { bit: [a, b, r] = [5.4, 15.4, 3.9] }) {
      const h = x => r * (b - x) / (b - a), c = [];
      for (let i = 0; i < 4; i++) {
        const x = a + 0.6 + (i + (s.turn || 0) % 1) * 3;
        if (x < b - 2.8) c.push([x, -16.6 - h(x), x + 1.1, -16.6 - h(x + 1.1), x + 2.3, -16.6 + h(x + 2.3), x + 1.2, -16.6 + h(x + 1.2)]);
      }
      return { cuts: c };
    } },
  /* 솥뚜껑 */
  shield: { act: 'bump', eye: [0.8, -10.6, 3.8], top: -20.6,
    body: [FOOT, stick(-5), [-10.8, -6.2, -9.6, -10.8, -6.2, -14.4, -2.4, -16.4, 2.8, -16.6, 6.6, -14.6, 9.8, -10.8, 10.8, -6.2], [-12.6, -7, 12.6, -7.2, 11.6, -3.6, -11.6, -3.4], [-1.6, -15.6, -1.7, -17.4, -3.6, -18.2, -3.2, -20.6, 3.4, -20.8, 3.8, -18.2, 1.9, -17.4, 1.8, -15.6]],
    cuts: [nick(-10.6, -5.3, -3.8, -5.4, 0.9), nick(4.6, -5.4, 11, -5.4, 0.9)] },
  /* 낫 */
  sword: { act: 'swing', eye: [-1.4, -17.4, 3.5], top: -24.4,
    body: [FOOT, stick(-12, 1.7), [-3, -10.6, -5.8, -13.6, -6.2, -19, -3.6, -22.8, 1.8, -24.2, 8.8, -23.8, 14, -20.4, 16.2, -11.6, 12.6, -16.2, 8, -18, 4, -17.4, 2.9, -13.8, 2.6, -10.6]],
    cuts: [nick(3.4, -22, 12.4, -19.4, 1), nick(-1.7, -5.6, 1.7, -6.4, 0.9), nick(-1.7, -8, 1.7, -8.8, 0.9)] },
  /* 새총 */
  archer: { act: 'aim', eye: [0, -11.4, 3.7], top: -23,
    body: [FOOT, stick(-7.4, 1.9), [-3, -6.4, -5.8, -9.6, -8, -13.8, -9.2, -22.6, -5.4, -23, -4.4, -17.2, 0, -15.2, 4.4, -17.2, 5.4, -23, 9.2, -22.6, 8, -13.8, 5.8, -9.6, 3, -6.4]],
    cuts: [nick(-7.6, -20.4, -6.2, -14.4, 1)],
    live(s, { band: [w, top] = [7.2, -20.8] }) {
      const k = (s.pull || 0) * 8, x = -k, y = top + 1.8 + k * 0.3;
      return { body: [strip([-w, top, x - 1.6, y], 1.2), strip([w, top, x + 1.6, y], 1.2), [x - 2.4, y - 1.4, x + 2.4, y - 1.6, x + 2.2, y + 1.6, x - 2.2, y + 1.8]] };
    } },
  /* 부채 */
  mage: { act: 'wave', eye: [0, -13.4, 3.7], top: -22.6,
    body: [FOOT, stick(-6)], cuts: [],
    live(s, { ribs: [n, wide, long, short] = [6, 0.82, 19, 17.2] }) {
      const out = [], back = [], c = [];
      for (let i = 0; i <= n; i++) {
        const a = -Math.PI / 2 + (i / n * 2 - 1) * wide, r = i % 2 ? short : long, x = Math.cos(a), y = Math.sin(a), from = Math.abs(i - n / 2) < 2 ? 14.2 : 7.4;
        out.push(x * r, -4 + y * r); back.unshift(x * 2.6, -4 + y * 2.6);
        if (i && i < n) c.push(nick(x * from, -4 + y * from, x * (short - 0.4), -4 + y * (short - 0.4), 0.9));
      }
      return { body: [[...out, ...back]], cuts: c };
    } },
  /* 주전자 */
  healer: { act: 'bump', eye: [-0.8, -9.4, 3.8], top: -23.6,
    body: [FOOT, stick(-4), [-7.6, -3.4, 7.2, -3.2, 8.6, -8, 6.8, -13, 3.9, -15, -4.1, -15, -7, -12.8, -8.8, -8], [6.4, -5.4, 10, -8.4, 11.8, -13.2, 14.2, -14, 13.4, -16.4, 9.8, -15.8, 7.6, -11.6, 6, -10.2], [-1.8, -14.6, -2.1, -17, 2.1, -17.2, 1.8, -14.6], strip([-7.2, -11.6, -8.6, -17.6, -4.8, -22.6, 4.8, -22.8, 8.4, -17.8, 7.2, -12], 2)],
    cuts: [nick(-4, -13.6, 4, -13.7, 0.8)] },
  /* 모래시계 */
  clock: { act: 'bump', eye: [0, -17, 3.7], top: -24.6,
    body: [FOOT, stick(-3.4), [-7.8, -2.8, 7.8, -3, 7.6, -5.8, -7.6, -5.6], [-7.8, -24.6, 7.8, -24.4, 7.6, -21.6, -7.6, -21.8], [-6.6, -22, 6.6, -22, 6.4, -16, 1.8, -12.4, 6.4, -9, 6.6, -5.4, -6.6, -5.4, -6.4, -9, -1.8, -12.4, -6.4, -16]],
    cuts: [nick(-6.2, -4.4, 1.4, -4.4, 0.9), nick(0, -11.6, 0, -8, 0.9), nick(-2.4, -6.7, 2.8, -6.8, 1)] },
  /* 엿가위. 날 두 개로 걷는다. open은 날을 벌린 정도 */
  snips: { act: 'swing', eye: [0, -14.4, 4], top: -29,
    body: [blob(0, -14.2, 5.6, 9, 0.35), hoop(-6.8, -23.4, 4.3, 2.4, 9, 0.2), hoop(6.8, -23.6, 4.3, 2.4, 9, 0.5)], cuts: [],
    live(s, { blade: [far, wide, arm] = [15.6, 1, 5] }) {
      const a = 0.4 + (s.open || 0), body = [], cuts = [], edge = [];
      for (const m of [-1, 1]) {
        const X = Math.sin(a) * m, Y = Math.cos(a), at = (l, w) => [X * l + Y * w * m * wide, -14 + Y * l - X * w * m * wide];
        body.push([...at(1, -3), ...at(4, -3.4), ...at(far - 3.2, -2.2), ...at(far, 0.4), ...at(far - 3.6, 2.2), ...at(2, 2.4)], strip([m * 1.6, -16.4, m * arm, -20.4], 2.8));
        cuts.push(nick(...at(6, -1.1), ...at(far - 2.6, -0.5), 0.9));
        edge.push([...at(5, 0.6), ...at(far - 3.6, 0.2), ...at(far, 0.4), ...at(far - 3.6, 2.2), ...at(5, 2.3)]);
      }
      return { body, cuts, edge };
    } },
  /* 갓. 높은 모자집, 넓은 테, 구슬 끈 */
  hat: { act: 'bump', eye: [0.6, -17.4, 3.9], top: -26,
    body: [FOOT, stick(-10), [-6.4, -11, -5.4, -24.4, -3.4, -26, 3.8, -26.2, 5.8, -24.4, 6.6, -11], [-17, -8.6, -12, -11, -6, -12.4, 6.4, -12.6, 12.4, -11, 17.2, -8.4, 11.6, -8.6, 0, -9.4, -11.4, -8.8]],
    cuts: [nick(-5.8, -13.2, 5.8, -13.4, 1.1)],
    live(s, { bead: [x0, y0] = [7.6, -7.4] }) {
      const t = s.t || 0, body = [];
      for (const m of [-1, 1]) for (let i = 0; i < 4; i++) body.push(blob(m * (x0 - i * 0.75) + Math.sin(t * 5 + i * 0.6) * 0.4 * i, y0 + i * 2.05, 1.15, 6));
      return { body };
    } },
  /* 도깨비방망이. 위가 굵고 혹이 돋았다 */
  club: { act: 'swing', eye: [0.2, -20, 4], top: -30,
    body: [FOOT, stick(-6, 1.8), [-2, -4.4, -2.9, -9, -4.8, -14, -6.2, -20, -6, -25.6, -3.6, -29, 0.4, -30, 4.2, -28.8, 6.6, -25, 6.8, -19.6, 5.2, -13.6, 3.2, -9, 2.2, -4.4],
      [-5.8, -27.4, -10.2, -28.6, -6.4, -23.6], [-6.2, -21.4, -10.6, -20.4, -5.6, -17], [-5, -15, -8.8, -12.6, -3.8, -11], [6.4, -26.4, 10.6, -26.4, 6.8, -22], [6.6, -19, 10.6, -17.4, 5.6, -14.6], [-2.4, -29, -0.4, -33.6, 2.4, -29.2]],
    cuts: [[-3.6, -26.6, -1.6, -28.4, -0.8, -25.6], [2.6, -27, 4.6, -27.6, 4.2, -24.8], [-1.4, -13.6, 0.4, -15, 1.4, -12.4], nick(-1.9, -4.6, 1.9, -5.2, 0.9), nick(-2.1, -7, 2.1, -7.6, 0.9)] },
  /* 맷돌. 돌 두 짝에 손잡이 */
  mill: { act: 'bump', eye: [-0.8, -13.8, 3.9], top: -28,
    body: [FOOT, stick(-3), [-13.4, -3, -14, -5.8, -13.2, -8, 13.2, -8.2, 14, -5.8, 13.2, -2.8, 8, -1.8, -8, -2], [-12.6, -7.2, -18.2, -6.4, -18, -3.4, -12.8, -2.8], [-11.2, -9.2, -11.8, -13.6, -11.2, -18, -7.6, -20.6, -1, -21.8, 6.4, -21.2, 10.6, -18.8, 11.8, -13.8, 11.2, -9.4], [6.4, -19.4, 6.4, -25.4, 5, -26.4, 5.6, -29, 9.6, -29.2, 10.6, -26.6, 9.4, -25.4, 9.4, -19]],
    cuts: [[-12, -8.6, -9.6, -9.8, -7.2, -8.4, -4.8, -9.8, -2.4, -8.4, 0, -9.8, 2.4, -8.4, 4.8, -9.8, 7.2, -8.4, 9.6, -9.8, 12, -8.6, 9.6, -7.8, -9.6, -7.6], blob(-1.6, -20.4, 3, 8, 0.2, 0.36), nick(-17.6, -5.2, -13, -5.4, 0.9), nick(-7.6, -5, -1.6, -5.1, 0.9), nick(4.6, -5.2, 10.4, -5.3, 0.9)] },
  /* 징. 둥근 쇠판과 채. hit은 채가 판에 닿은 정도 */
  gong: { act: 'bump', eye: [-1, -13.4, 4.3], top: -30,
    body: [FOOT, stick(-4), blob(-1, -13.4, 11, 13, 0.26), strip([-7, -21.4, -1.2, -29.4, 5.4, -21.6], 1.2), blob(-1.2, -29.4, 1.7, 7)],
    cuts: [hoop(-1, -13.4, 8, 1, 13), blob(-6.6, -21, 0.9, 6), blob(4.8, -21.2, 0.9, 6)],
    live(s, { stick: [x, big] = [16.6, 4.3] }) { const q = s.hit || 0, X = x - 2.4 - q * 6, Y = -16.4 + q * 1.6; return { body: [strip([x - q * 2, -0.6, X, Y], 1.8), blob(X - 0.3, Y - 2.4, big, 9, 0.4)] }; } },
  /* 싸리비. 살이 발이다 */
  broom: { act: 'wave', eye: [0.2, -16, 3.8], top: -31,
    body: [[-3.8, -9.6, 4, -9.8, 8.4, -6, 14, -1, 10.6, -1.8, 9.8, 0.4, 7, -1.6, 5.4, 0.7, 2.6, -1.4, 0.4, 0.7, -2, -1.5, -4.2, 0.6, -6, -1.6, -9.4, 0, -6.8, -5], [-4.4, -8.6, -5.4, -14.4, -4.4, -20, -1.8, -22, 2.4, -22.2, 4.8, -20.2, 5.8, -14.6, 4.8, -8.8], [-1.6, -21, -3.4, -31.4, -0.2, -32, 1.9, -21.2]],
    cuts: [nick(-4.8, -10, 5, -10.4, 1.5), nick(-3.4, -21.4, 3.8, -21.6, 1.1), nick(-3, -8, -5.8, -2.4, 1), nick(0.2, -8, 0.6, -2, 1), nick(3.4, -8.2, 8.4, -2.6, 1.1), nick(-2.7, -27, 0.5, -27.6, 0.9)] },
};
/* 자란 모습. 강화할수록 달라진다.
   form 1 목에 띠를 두른다, form 2 몸집이 커지고 쇠날이 선다, form 3 금빛 날에 상모를 쓴다.
   sash 띠의 색, neck 띠를 매는 자리 [x, y, 반쪽 폭], crest 상모가 달리는 자리, body와 cuts 커진 몸과 홈, edge 쇠가 붙는 자리, more form 3에서 더 붙는 쇠 */
const BLUE = '#2f86d6', ROSE = '#ff5a3c';
const GROWN = {
  miner: { sash: BLUE, neck: [0, -10.8, 3], crest: [0, -27.4],
    body: [FOOT, stick(-15, 2), [-17.4, -8.6, -17.8, -14.2, -12.4, -19.4, -5.2, -22.8, 5.2, -23, 12.4, -19.2, 19.4, -8.8, 12, -14.6, 5.2, -13, -5, -12.8, -10.8, -14.4, -14.2, -8.2]],
    cuts: [nick(-11, -16.4, -6, -19.6, 1), nick(6, -19.6, 11, -16.6, 1)],
    edge: [[-17.4, -8.6, -17.8, -14.2, -13.8, -18.2, -11.6, -14.2, -14.2, -8.2], [13.6, -17.6, 19.4, -8.8, 12, -14.6], [-2.6, -21.8, -2.1, -26.6, 2.1, -26.8, 2.6, -21.8]],
    more: [[-5.4, -22, -5.2, -26, -2.6, -23.6, 0, -28.6, 2.6, -23.6, 5.2, -26, 5.4, -22]] },
  bomber: { sash: BLUE, neck: [0.1, -19.4, 4.2], crest: [0.2, -23], eye: [0.8, -11.6, 4.2],
    body: [FOOT, stick(-4), blob(0, -11.4, 9.9, 10), [-3.8, -19.6, -3.4, -23, 3.5, -23.2, 4, -19.6], strip([-0.6, -22.6, -1.8, -25.6, -5, -26.4], 1.6), strip([0.8, -22.6, 2.2, -26, 5.4, -26.8, 7.8, -25.4], 1.6)],
    cuts: [nick(-7.2, -9.4, -5.2, -16, 1.2)],
    edge: [[-9.2, -6.8, -8, -4, 8.2, -4.2, 9.4, -7], [-4.1, -21.4, -3.7, -23.6, 3.8, -23.8, 4.2, -21.4]],
    more: [...[-2.55, 0.02, -0.52, 3.1].map(a => { const c = Math.cos(a), k = Math.sin(a), x = c * 9.2, y = -11.4 + k * 9.2; return [x - k * 2.2, y + c * 2.2, x + c * 4.6, y + k * 4.6, x + k * 2.2, y - c * 2.2]; })] },
  mole: { sash: BLUE, neck: [0, -7.6, 2.8], crest: [0.2, -27.6],
    body: [[-5, 0, 5.2, 0, 5, -3, -4.8, -3.2], stick(-11, 1.9), [-2.8, -9, -7.8, -10.6, -8.8, -18.6, -6.2, -23.6, 0.2, -28.2, 6.4, -23.4, 8.8, -18.4, 7.8, -10.4, 3, -9]],
    cuts: [nick(-6.4, -11.6, -6.6, -17.6, 1.1)],
    edge: [[-8.8, -18.6, -6.2, -23.6, 0.2, -28.2, 6.4, -23.4, 8.8, -18.4, 6.8, -18.6, 4.6, -22, 0.2, -24.9, -4.4, -22.1, -6.8, -18.8]],
    more: [[-7.8, -10.6, -10.8, -9, -9.4, -14.6], [7.8, -10.4, 10.8, -8.8, 9.4, -14.4], [-3, -9.8, 3.2, -10, 2.6, -12, -2.4, -11.8]] },
  robot: { sash: BLUE, neck: [-2.2, -9.6, 4], crest: [-4.6, -25.4],
    body: [[-7.4, 0, 3.4, 0, 3.2, -3.4, -7.2, -3.6], [-6, -3, 1, -3, 1.6, -13, -5.2, -13], [-9.6, -21, -7.6, -23.2, 4, -23, 6.4, -20.8, 6.6, -13, 4.2, -10.6, -7.6, -10.4, -9.8, -12.8], [5.6, -22.6, 19.4, -16.7, 5.6, -10.8]],
    cuts: [nick(-5.4, -1.6, 1.4, -1.6, 0.9)],
    edge: [[5.6, -22.6, 19.4, -16.7, 5.6, -10.8], [-8.6, -21.6, -8.9, -26, -5.9, -26.2, -5.6, -22.2], [-4, -22.6, -4.2, -25, -1.6, -25.2, -1.4, -22.6]],
    more: [[-9.8, -13.4, -9.6, -20.4, -13.4, -22.4, -12.2, -17, -13.6, -11.6], [6.2, -21.4, 6.4, -12.2, 4.4, -11.4, 4.2, -22.2]],
    bit: [5.6, 19.4, 5.9] },
  shield: { sash: ROSE, neck: [0, -17.6, 3], crest: [0, -22.6], eye: [0.8, -11.4, 4],
    body: [FOOT, stick(-5), [-12.4, -6.4, -11, -11.4, -7.2, -15.6, -2.8, -17.8, 3.2, -18, 7.6, -15.8, 11.2, -11.4, 12.4, -6.4], [-15, -7.4, 15, -7.6, 13.6, -3.2, -13.6, -3], [-1.8, -17, -1.9, -18.8, -4.2, -19.8, -3.6, -22.8, 3.8, -23, 4.4, -19.8, 2.1, -18.8, 2, -17]],
    cuts: [],
    edge: [[-15, -7.4, 15, -7.6, 13.6, -3.2, -13.6, -3], [-4.2, -19.8, -3.6, -22.8, 3.8, -23, 4.4, -19.8]],
    more: [[-15, -7.4, -18.6, -8.6, -13.6, -3], [15, -7.6, 18.6, -8.8, 13.6, -3.2], [-9.4, -9.4, -7.8, -13.4, -5.8, -12.2, -7.2, -8.8], [8, -9, 6.8, -12.6, 8.8, -13.6, 10.2, -9.6]] },
  sword: { sash: GOLD, neck: [0, -8.6, 2.8], crest: [-2.6, -26],
    body: [FOOT, stick(-12, 1.9), [-3.2, -10, -6.6, -13.4, -7, -19.4, -4.2, -24, 2.2, -26.4, 10.6, -26, 17.2, -21.4, 20, -8.6, 15.2, -16, 9.4, -18.8, 4.4, -18, 3.2, -14, 2.8, -10]],
    cuts: [nick(3.4, -23.8, 11, -23.2, 1), nick(-1.9, -4.2, 1.9, -5, 0.9)],
    edge: [[20, -8.6, 15.2, -16, 9.4, -18.8, 4.6, -18, 6, -20.8, 11, -21.6, 16.4, -18.2]],
    more: [[-6.4, -14, -12.6, -18.6, -16.4, -10.6, -12, -14, -6.4, -11.4], [-4.4, -23.8, -7.4, -28, 0.4, -25.8]] },
  archer: { sash: GOLD, neck: [0, -5.2, 3], crest: [0, -15], eye: [0, -11.2, 3.9],
    body: [FOOT, stick(-7.4, 2.1), [-3.2, -5.8, -6.6, -9.2, -9.2, -14, -11.8, -25.4, -7.2, -26.2, -5, -17.6, 0, -15.4, 5, -17.6, 7.2, -26.2, 11.8, -25.4, 9.2, -14, 6.6, -9.2, 3.2, -5.8]],
    cuts: [nick(-8.8, -18.4, -7, -13.4, 1)],
    edge: [[-10.6, -20.4, -12.6, -26, -8.2, -29, -6, -21.6], [10.6, -20.4, 12.6, -26, 8.2, -29, 6, -21.6]],
    more: [[-9.4, -13.6, -13.6, -13, -10.4, -17.4], [9.4, -13.6, 13.6, -13, 10.4, -17.4], [-3.4, -15.9, 0, -19, 3.4, -15.9, 0, -14.4]],
    band: [9.4, -23.4] },
  mage: { sash: ROSE, neck: [0, -4.6, 2.8], crest: [0, -24], eye: [0, -13.6, 4],
    body: [FOOT, stick(-6)], cuts: [], edge: [], more: [], ribs: [8, 1.02, 21.4, 18.4] },
  healer: { sash: PAPER, neck: [0, -16.4, 2.8], crest: [0, -25.4], eye: [-0.8, -9.8, 4],
    body: [FOOT, stick(-4), [-8.4, -3, 8, -2.8, 9.6, -8, 7.6, -13.6, 4.4, -15.8, -4.6, -15.8, -7.8, -13.4, -9.8, -8], [7, -4.8, 11.4, -8.4, 13.4, -14.4, 16.8, -15.6, 15.8, -18.6, 11.2, -17.6, 8.6, -12.4, 6.6, -10.6], [-2.2, -15.4, -2.5, -18.2, 2.5, -18.4, 2.2, -15.4], strip([-8, -12, -9.6, -19, -5.4, -24.6, 5.4, -24.8, 9.4, -19.2, 8, -12.6], 2.3)],
    cuts: [nick(-4.4, -14.2, 4.4, -14.3, 0.8)],
    edge: [[-9.3, -6, 9.2, -5.8, 8, -2.8, -8.4, -3], [13.2, -14.2, 17, -15.4, 15.9, -18.9, 11.8, -17.9], [-6, -23, 6, -23.2, 5.4, -26, -5.4, -25.8]],
    more: [[-5.6, -14.8, 5.6, -15, 3.8, -17.4, -3.8, -17.2], [-9.6, -10.4, -13, -8, -9.2, -6.4], [9.4, -10.2, 12.6, -7.8, 9.2, -6.2]] },
  clock: { sash: PAPER, neck: [0, -12.4, 3], crest: [0, -28], eye: [0, -18, 4],
    body: [FOOT, stick(-3.4), [-8, -23.4, 8, -23.4, 7.6, -17.4, 2.2, -12.8, 7.6, -8.6, 8, -5, -8, -5, -7.6, -8.6, -2.2, -12.8, -7.6, -17.4], [-10, -2.4, 10, -2.6, 9.4, -6, -9.4, -5.8], [-10, -26.8, 10, -26.6, 9.4, -23, -9.4, -23.2]],
    cuts: [nick(0, -11.6, 0, -8, 0.9), nick(-2.6, -6.9, 3, -7, 1)],
    edge: [[-10, -2.4, 10, -2.6, 9.4, -6, -9.4, -5.8], [-10, -26.8, 10, -26.6, 9.4, -23, -9.4, -23.2]],
    more: [[-3.6, -26.4, 0, -31.4, 3.6, -26.4], [-10, -26.8, -12, -30, -6.6, -26.8], [10, -26.6, 12, -29.8, 6.6, -26.6], [-10, -2.4, -13, -1, -9.6, -5.4], [10, -2.6, 13, -1.2, 9.6, -5.6]] },
  snips: { sash: GOLD, neck: [0, -8.4, 4.6], crest: [0, -21.4], eye: [0, -15, 4.2],
    body: [blob(0, -14.8, 6.6, 9, 0.35), hoop(-8.2, -25, 5.2, 2.8, 9, 0.2), hoop(8.2, -25.2, 5.2, 2.8, 9, 0.5)], cuts: [], blade: [17.4, 1.24, 6],
    edge: [], more: [[-13, -28.4, -15.6, -32.6, -10.4, -30.6], [13, -28.6, 15.6, -32.8, 10.4, -30.8], [-2.8, -20.4, 0, -25.6, 2.8, -20.4]] },
  hat: { sash: ROSE, neck: [0.1, -13, 6.8], crest: [0.4, -31.4], eye: [0.6, -19.6, 4.1],
    body: [FOOT, stick(-10), [-7.2, -11, -6.2, -27, -4, -28.8, 4.4, -29, 6.8, -27, 7.6, -11], [-20.6, -7.6, -14.4, -10.8, -7, -12.6, 7.4, -12.8, 14.8, -10.8, 20.8, -7.4, 13.8, -8, 0, -9, -13.6, -8.2]],
    cuts: [], bead: [9.4, -6.6],
    edge: [[-20.6, -7.6, -14.4, -10.8, -11.6, -11.6, -11, -8.6, -13.6, -8.2], [20.8, -7.4, 14.8, -10.8, 11.8, -11.7, 11.2, -8.5, 13.8, -8], [-6.3, -26.4, -4, -28.8, 4.4, -29, 6.9, -26.6, 6, -25.6, -5.4, -25.4]],
    more: [[-2.2, -28.4, -2.8, -31, 0.4, -35, 3.4, -31, 2.8, -28.4], [-20.6, -7.6, -24, -9.2, -17.4, -9.6], [20.8, -7.4, 24.2, -9, 17.6, -9.4]] },
  club: { sash: BLUE, neck: [0, -6.6, 3], crest: [0.4, -36.4], eye: [0.2, -21.6, 4.3],
    body: [FOOT, stick(-6, 2), [-2.4, -4.4, -3.4, -9, -6, -14.6, -7.6, -21, -7.2, -27.6, -4.4, -31.6, 0.4, -32.8, 5.2, -31.4, 8, -27, 8.2, -20.6, 6.4, -14.2, 3.8, -9, 2.6, -4.4],
      [-7.2, -29.6, -13, -31.4, -7.8, -25], [-7.6, -22.6, -13.4, -21.6, -6.8, -17], [-6.2, -15.6, -11, -12.4, -4.6, -10.8], [7.8, -28.4, 13.4, -28.8, 8.2, -23.2], [8, -20, 13.4, -18, 6.8, -14.8], [-2.8, -31.6, 0.2, -37.4, 3, -31.8]],
    cuts: [[-4.4, -28.8, -2.2, -30.8, -1.2, -27.8], [3.4, -29.2, 5.6, -29.8, 5.2, -26.8], [-1.6, -14.4, 0.4, -15.8, 1.6, -13]],
    edge: [[-7.2, -29.6, -13, -31.4, -7.8, -25], [-7.6, -22.6, -13.4, -21.6, -6.8, -17], [-6.2, -15.6, -11, -12.4, -4.6, -10.8], [7.8, -28.4, 13.4, -28.8, 8.2, -23.2], [8, -20, 13.4, -18, 6.8, -14.8], [-2.8, -31.6, 0.2, -37.4, 3, -31.8]],
    more: [[-4.4, -10.8, -5, -12.8, 5.6, -13, 4.9, -11], [-5.4, -30.6, -3.4, -31.9, 0.4, -32.8, 5.2, -31.4, 6.2, -29.8, 0.4, -30.8]] },
  mill: { sash: ROSE, neck: [0.2, -9, 12.4], crest: [-1.2, -25], eye: [-0.8, -15.8, 4.1],
    body: [FOOT, stick(-3), [-15.4, -2.6, -16.2, -5.8, -15.2, -8.4, 15.2, -8.6, 16.2, -5.8, 15.2, -2.4, 9, -1.4, -9, -1.6], [-14.4, -7.4, -21, -6.6, -20.8, -3, -14.6, -2.4], [-12.8, -9.6, -13.4, -15, -12.6, -20, -8.4, -23, -1, -24.2, 7.2, -23.6, 12, -21, 13.4, -15.2, 12.8, -9.8], [7.4, -21.6, 7.4, -28, 5.8, -29.2, 6.4, -32.2, 11, -32.4, 12, -29.4, 10.8, -28, 10.8, -21]],
    cuts: [blob(-1.6, -22.6, 3.2, 8, 0.2, 0.36)],
    edge: [[-16.2, -5.8, -15.4, -2.6, -9, -1.6, 9, -1.4, 15.2, -2.4, 16.2, -5.8], [5.8, -29.2, 6.4, -32.2, 11, -32.4, 12, -29.4, 10.8, -28, 7.4, -28]],
    more: [[-21, -6.6, -24, -4.8, -20.8, -3], [-12.6, -20, -8.4, -23, -1, -24.2, 6, -23.7, 5.8, -21.8, -1, -22.2, -7.6, -21.2, -11.6, -18.6], [15.2, -8.6, 18.6, -5.6, 15.2, -2.4]] },
  gong: { sash: PAPER, neck: [-0.4, -3, 2.8], crest: [-1.2, -34.6], eye: [-1, -14.8, 4.5],
    body: [FOOT, stick(-4), blob(-1, -14.8, 12.8, 13, 0.26), strip([-8, -24.4, -1.2, -33, 6.4, -24.6], 1.5), blob(-1.2, -33, 2.1, 7)],
    cuts: [hoop(-1, -14.8, 9, 1, 13)], stick: [19, 5.2],
    edge: [hoop(-1, -14.8, 12, 2.2, 13, 0.26)],
    more: [[-3.4, -32.2, -1.2, -37.6, 1.2, -32.4], [-13.4, -17.8, -17.6, -14.8, -13.4, -11.6], [11.4, -17.8, 15.6, -14.8, 11.4, -11.6]] },
  broom: { sash: PAPER, neck: [0.4, -10.2, 5.6], crest: [-2, -36], eye: [0.2, -17.4, 4.1],
    body: [[-4.4, -9.6, 4.8, -9.8, 10.4, -6, 17, -1, 12.8, -1.8, 11.8, 0.6, 8.4, -1.6, 6.6, 0.9, 3.4, -1.4, 0.6, 0.9, -2.2, -1.5, -5, 0.8, -7.6, -1.6, -12, 0.2, -8.6, -5.4], [-5, -8.6, -6.2, -15.4, -5, -22, -2.2, -24.4, 2.8, -24.6, 5.4, -22.2, 6.6, -15.6, 5.4, -8.8], [-1.9, -23, -4.2, -34.8, -0.2, -35.4, 2.2, -23.2]],
    cuts: [nick(-3.4, -8, -7, -2.6, 1), nick(0.2, -8, 0.6, -2, 1), nick(3.8, -8.2, 10, -2.6, 1.1)],
    edge: [[-4.2, -22.8, -2.2, -24.4, 2.8, -24.6, 4.8, -22.8, 5.4, -21.2, -5.2, -21], [-4.2, -34.8, -0.2, -35.4, 0.4, -31.8, -3.6, -31.2]],
    more: [[-3.6, -28.8, 0.8, -29.4, 1.2, -27.4, -3.2, -26.8], [-6, -13.2, -9.6, -12, -5.4, -9.4], [6.2, -13.4, 9.8, -12.2, 5.8, -9.6]] },
};
for (const list of [TOOLS, GROWN]) for (const k in list) for (const w of ['body', 'edge', 'more']) if (list[k][w]) list[k][w] = list[k][w].map(wind);
const eyeOf = (id, form = 0) => form > 1 && GROWN[id].eye || TOOLS[id].eye;
/* 상태에 맞는 몸과 홈. 신성과 판타지 연장은 몸과 색이 다른 조각도 함께 준다. back은 몸 뒤, front는 몸 앞, top은 눈보다도 앞에 놓인다.
   live가 whole을 주면 몸이 통째로 바뀐 것이다(알에서 나온 용). 그때는 눈의 자리(eye)와 그늘이 지는 자리(dark)도 함께 준다. 빈 껍데기는 눈이 없다
   한 조각은 { p 점들(여럿이면 묶어서), c 색, x 여기서부터 오른쪽이 어둡다(없으면 한 색으로 칠한다), lit와 shade 밝은 면과 어두운 면의 색, air 그림자가 없다 } */
const NONE = [];
const bodyOf = (id, s = {}) => {
  const a = s.form > 1 ? { ...TOOLS[id], ...GROWN[id] } : TOOLS[id], v = a.live ? a.live(s, s.form > 1 ? GROWN[id] : {}) : {};
  if (v.whole) return [v.whole.map(wind), v.cuts || NONE, v.back || NONE, v.front || NONE, v.top || NONE, v.eye || NONE, v.dark];
  return [v.body ? [...a.body, ...v.body.map(wind)] : a.body, v.cuts ? [...a.cuts, ...v.cuts] : a.cuts, v.back || NONE, v.front || NONE, v.top || NONE];
};
const partsOf = L => typeof L.p[0] === 'number' ? [L.p] : L.p;
/* 몸과 조각을 모두 합친 것. 그림자와 윤곽에 쓴다 */
const wholeOf = (id, s) => { const [body, , back, front, top] = bodyOf(id, s), extra = [...back, ...front, ...top].filter(L => !L.air); return extra.length ? [...body, ...extra.flatMap(partsOf).map(wind)] : body; };
/* 조각 하나를 칠한다. 뒤집어 그릴 때도 빛은 왼쪽 위에서 온다 */
function paint(g, L, s, dye) {
  const list = partsOf(L).map(wind), k = s.flip ? -1 : 1, c = dye(L.c);
  if (L.a) g.globalAlpha *= L.a;
  if (L.x !== undefined) { shapes(g, list, -0.5 * k, -1.1); g.fillStyle = dye(L.lit || mix(L.c, PAPER, 0.46)); g.fill(); }
  shapes(g, list); g.fillStyle = c; g.fill();
  if (L.x !== undefined) { g.save(); g.clip(); cut(g, [L.x * k, -60, 60 * k, -60, 60 * k, 20, (L.x - 4.8) * k, 20], dye(L.shade || mix(L.c, s.dark, 0.42))); g.restore(); }
  if (L.a) g.globalAlpha /= L.a;
}
const EYE = blob(0, 0, 1, 9, 0.2), PUPIL = blob(0, 0, 1, 7, 0.6), SLIT = [0, -1.62, 0.62, -0.5, 0.66, 0.4, 0, 1.62, -0.62, 0.46, -0.6, -0.5];
/* 눈이 표정의 전부다. look 보는 쪽(-1~1), lid 감긴 정도(0 뜸, 1 감음), slant 눈꺼풀 기울기(+면 성남), fire 눈에 붙은 파란 불(스킬을 쓸 수 있다. 값은 시각), joy 웃는 눈 */
function drawEye(g, x, y, r, s) {
  const lid = s.lid || 0;
  r *= s.wide || 1;
  if (s.fire) {
    const p = [], q = [];
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 - Math.PI / 2, l = i % 2 ? 1.3 : 1.56 + Math.max(0, -Math.sin(a)) * 0.62 + Math.sin(s.fire * 9 + i * 2.1) * 0.13; p.push(Math.cos(a) * l, Math.sin(a) * l); q.push(Math.cos(a) * l * 0.86, Math.sin(a) * l * 0.84); }
    cut(g, p, FIRE, x, y, r); cut(g, q, '#8fe6fb', x, y, r);
  }
  cut(g, EYE, s.deep, x, y, r * 1.2);
  if (lid >= 0.95) { cut(g, EYE, s.col, x, y, r); cut(g, [-1, -0.05, -0.3, 0.44, 0.35, 0.46, 1, 0, 0.35, 0.14, -0.3, 0.14], s.deep, x, y, r); return; }
  /* 활짝 웃으면 눈이 무지개처럼 휜다 */
  if (s.joy) { cut(g, EYE, s.col, x, y, r); cut(g, [-1.02, 0.42, -0.86, -0.3, -0.34, -0.76, 0.34, -0.76, 0.86, -0.3, 1.02, 0.42, 0.5, 0.42, 0.28, -0.08, -0.28, -0.08, -0.5, 0.42], PAPER, x, y + r * 0.1, r * 1.04); return; }
  cut(g, EYE, s.white || PAPER, x, y, r);
  g.save(); trace(g, EYE, x, y, r); g.clip();
  const lx = (s.look ? s.look[0] : 0.5) * r * 0.42, ly = (s.look ? s.look[1] : 0) * r * 0.42;
  cut(g, s.slit ? SLIT : PUPIL, s.iris || INK, x + lx, y + ly, r * 0.55);
  cut(g, PUPIL, PAPER, x + lx - r * 0.2, y + ly - r * 0.2, r * 0.14);
  const down = lid * 2 + 0.22, t = s.slant || 0;
  cut(g, [-1.3, -1.6, 1.3, -1.6, 1.3, -1 + down + t, -1.3, -1 + down - t], s.shade, x, y, r);
  g.restore();
}
const STEEL = ['#f2f6f7', '#b4c3cb', '#75889a'], GILT = ['#fff0a8', '#ffc526', '#c47c0c'];
/* 천 조각 하나. (x, y)에서 뒤로 나부낀다. a 뻗는 쪽, l 길이, w 폭, sag 처지는 정도 */
const cloth = (x, y, a, l, w, sag, t) => {
  const p = [];
  for (let i = 0; i <= 5; i++) { const q = i / 5; p.push(x + Math.cos(a) * l * q, y + Math.sin(a) * l * q + sag * q * q + Math.sin(t * 7 - i * 1.3) * q * l * 0.1); }
  return strip(p, w);
};
/* 띠와 상모. s.t는 나부끼는 시각, s.wind는 달리는 정도(0~1) */
function drawBack(g, id, s, dye) {
  const o = GROWN[id], [x, y, w] = o.neck, t = s.t || 0.7, wind = s.wind || 0, k = s.flip ? -1 : 1;
  if (s.form > 2 && o.crest && !s.bald) {   // 판 안에서는 여럿의 흰 끈이 얽혀 눈이 어지러우므로 떼고 그린다
    /* 상모: 꼭대기에서 솟았다가 뒤로 길게 물결치며 흐른다. 갈수록 가늘고 끝이 갈라져 있다 */
    const [cx, cy] = o.crest, top = [], low = [], n = 12;
    for (let i = 0; i <= n; i++) {
      const q = i / n, x = cx - q * 21, y = cy - 7.5 * Math.sin(Math.min(1, q * 1.7) * Math.PI * 0.62) * (1 - q * 0.5) + q * q * (15 - wind * 9) + Math.sin(t * 6 - q * 8.5) * 3.4 * q, v = 1.35 - q * 0.35;
      top.push(x, y - v); low.unshift(x + (i === n ? 2.4 : 0), i === n ? y : y + v); if (i === n) low.unshift(x, y + v);
    }
    const r = [...top, ...low]; cut(g, r, dye('#b9a578'), 0.5, 1.1); cut(g, r, dye(PAPER));
    cut(g, blob(cx, cy - 0.2, 2.3, 7), dye(ROSE));
  }
  for (const [a, l, m] of [[Math.PI + 0.25 - wind * 0.35, 10.4, 0], [Math.PI - 0.35 - wind * 0.25, 8.4, 1]]) {
    const c = cloth(x - w * 0.8, y + m * 0.7, a, l, 2.5, 3.4 * (1 - wind), t + m * 0.9);
    cut(g, c, dye(m ? mix(o.sash, s.dark, 0.34) : o.sash));
  }
}
function drawTrim(g, id, s, dye) {
  const o = GROWN[id], [x, y, w] = o.neck, k = s.flip ? -1 : 1, half = [2.2 * k, -40, 40 * k, -40, 40 * k, 6, -1 * k, 6];
  /* 쇠붙이는 띠보다 먼저. 왼쪽 위가 밝고 오른쪽이 어둡다 */
  if (s.form > 1) {
    const c = s.form > 2 ? GILT : STEEL, list = [...o.edge, ...(o.blade ? TOOLS[id].live(s, o).edge.map(wind) : []), ...(s.form > 2 ? o.more : [])];
    if (id === 'mage') { const [n, wide, long, short] = o.ribs; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n * 2 - 1) * wide, r = i % 2 ? short : long, X = Math.cos(a), Y = Math.sin(a); list.push(wind([X * (r - 4.6) - Y * 0.9, -4 + Y * (r - 4.6) + X * 0.9, X * (r - 2) - Y * 1.9, -4 + Y * (r - 2) + X * 1.9, X * (r + 2.6), -4 + Y * (r + 2.6), X * (r - 2) + Y * 1.9, -4 + Y * (r - 2) - X * 1.9, X * (r - 4.6) + Y * 0.9, -4 + Y * (r - 4.6) - X * 0.9])); } }
    shapes(g, list, -0.5 * k, -0.9); g.fillStyle = dye(c[0]); g.fill();
    shapes(g, list); g.fillStyle = dye(c[1]); g.fill();
    g.save(); g.clip(); cut(g, half, dye(c[2])); g.restore();
  }
  const b = block(x - w, y - 1.5, x + w, y + 1.5, 0.5);
  cut(g, b, dye(o.sash)); cut(g, block(x + (k > 0 ? w * 0.2 : -w), y - 1.5, x + (k > 0 ? w : -w * 0.2), y + 1.5, 0.4), dye(mix(o.sash, s.dark, 0.34)));
  cut(g, blob(x - w * 0.9, y + 0.2, 1.7, 6), dye(o.sash));
}
/* 어느 연장이 어느 모자를 쓰고 있는가. 모자 그림은 hats.js에 있다 */
const WEAR = {};
/* 연장 하나. s는 inks()에 눈 상태를 더한 것이다. form은 자란 모습(0~3)이고, flip이면 뒤집어 그리는 중이므로 어두운 면을 반대로 둔다.
   still이면 도깨비가 떠난 그냥 연장이라 눈이 없다. hat을 주면 그 모자를 쓰고, 빈 글자를 주면 맨머리다 */
function drawTool(g, id, s) {
  const [body, cuts, back, front, top, eye, dark = 3.4] = bodyOf(id, s), k = s.flip ? -1 : 1, dye = c => s.q ? mix(c, s.to, s.q) : c, hat = s.hat ?? WEAR[id], bare = L => !(hat && L.hat);
  for (const L of back) if (bare(L)) paint(g, L, s, dye);
  if (s.form && !eye) drawBack(g, id, s, dye);
  shapes(g, body, -0.5 * k, -1.1); g.fillStyle = s.lit; g.fill();
  shapes(g, body); g.fillStyle = s.col; g.fill();
  g.save(); g.clip();
  cut(g, [dark * k, -30, 40 * k, -30, 40 * k, 4, (dark - 4.8) * k, 4], s.shade);
  g.restore();
  if (s.form && !eye) drawTrim(g, id, s, dye);
  for (const p of cuts) cut(g, p, s.deep);
  for (const L of front) if (bare(L)) paint(g, L, s, dye);
  if (s.form > 2 && !s.still && !(eye && !eye.length)) { const [x, y, r] = eye || eyeOf(id, 3); cut(g, EYE, dye(GILT[2]), x + 0.3, y + 0.3, r * 1.46); cut(g, EYE, dye(GILT[1]), x, y, r * 1.4); }
  if (!s.still && !(eye && !eye.length)) drawEye(g, ...(eye || eyeOf(id, s.form)), TOOLS[id].gaze ? { ...s, ...TOOLS[id].gaze } : s);
  for (const L of top) if (bare(L)) paint(g, L, s, dye);
  if (hat) wearHat(g, id, hat, s, dye);
}
/* 발이 닿는 자리. 가장 짙어서 떠 보이지 않게 붙잡아 준다 */
const TREAD = blob(0.4, -0.2, 4.4, 8, 0.2, 0.4);
/* 땅에 누운 그림자 */
function castTool(g, id, s, col) {
  g.save(); g.transform(1, 0, -SUN[0], -SUN[1], 0, 0);
  if (s.tilt) g.rotate(s.tilt);
  if (s.flip) g.scale(-1, 1);
  shapes(g, wholeOf(id, s)); g.fillStyle = col; g.fill();
  g.restore();
}
/* 그림이 차지하는 자리 [왼쪽, 위, 오른쪽, 아래] */
const roomOf = (id, form = 0) => {
  const all = wholeOf(id, { form }).flat(), xs = all.filter((_, i) => i % 2 === 0), ys = all.filter((_, i) => i % 2);
  return [Math.min(...xs), Math.min(...ys) - 1.5, Math.max(...xs), Math.max(...ys)];
};
/* 왕관과 상모까지 넣은 맨 꼭대기. 그리는 시늉만 해서 가장 높은 점을 찾는다. 작은 그림에서 머리가 잘리지 않게 한다 */
const headOf = (id, form = 0, hat = WEAR[id]) => {
  let y = roomOf(id, form)[1], inside = 0;
  const see = (_, v) => { if (!inside) y = Math.min(y, v); }, none = () => {}, g = { beginPath: none, closePath: none, fill: none, save: none, moveTo: see, lineTo: see, clip: () => { inside = 1; }, restore: () => { inside = 0; } };
  if (form) { const s = { form, dark: INK }; drawBack(g, id, s, c => c); drawTrim(g, id, s, c => c); }
  return hat ? Math.min(y, crownOf(id, { form }, hat)) : y;
};

/* ---------- 몬스터 ----------
   땅에 붙은 것은 비스듬히 위에서 본 모습(오른쪽이 앞), 나는 박쥐는 앞에서 본 모습이다.
   legs 땅에 닿는 다리, body 몸, tall 몸이 땅에서 뜬 높이, run 걸음, bite 무는 정도 */
const leg = (x, y, a, l1, l2, bend, w) => {
  const kx = x + Math.cos(a) * l1, ky = y + Math.sin(a) * l1;
  return strip([x, y, kx, ky, kx + Math.cos(a + bend) * l2, ky + Math.sin(a + bend) * l2], w);
};
const both = f => [...f(1), ...f(-1)];
const SQUASH = 0.74;   // 비스듬히 내려다보므로 땅에 누운 것은 세로가 줄어 보인다
const BUGS = {
  /* 거미 */
  spider: s => ({ tall: 3.4,
    legs: both(m => [0, 1, 2, 3].map(i => leg(2 - i, m * 1.4, (0.7 + i * 0.52 + Math.sin(s.run * 6.28 + i * 1.9 + (m > 0 ? 0 : 1.6)) * 0.2) * m, 5.6, 5.8, [-1.05, -0.7, 0.7, 1.05][i] * m, 1.4))),
    body: [blob(-4, 0, 5, 9), blob(2.6, 0, 3.4, 7)], cuts: [nick(-7, 0, -1.6, 0, 1)],
    eyes: both(m => [blob(4.4, m * 1.3, 1.15, 6), blob(2.4, m * 2.2, 0.8, 6)]) }),
  /* 박쥐 */
  bat: s => {
    const y = -3.2 * Math.cos(s.run * 6.28);
    return { fly: true, tall: 0, legs: [],
      body: [...both(m => [[m * 1.8, -2.6, m * 6, -5.4 + y * 0.8, m * 12.6, -3.8 + y * 1.9, m * 11, 0.6 + y * 1.4, m * 8.4, -0.8 + y, m * 7.2, 3.2 + y * 0.6, m * 4.6, 1.2, m * 2.8, 4]]),
        [-3.4, -7.4, -1.2, -4.6, 1.2, -4.6, 3.4, -7.6, 3.7, -1.2, 2, 4.2, 0, 6, -2, 4.2, -3.7, -1.2]],
      cuts: both(m => [nick(m * 4, -1.8, m * 10, -2.4 + y * 1.4, 0.9)]),
      eyes: [...both(m => [blob(m * 1.5, -2, 1.25, 6)]), blob(0, -3.9, 0.75, 6)] };
  },
  /* 사슴벌레 */
  beetle: s => {
    const o = (s.bite || 0) * 1.6;
    return { tall: 4,
      legs: both(m => [0, 1, 2].map(i => leg(2.4 - i * 3.2, m * 4, (0.75 + i * 0.75 + Math.sin(s.run * 6.28 + i * 2.1 + (m > 0 ? 0 : 3.1)) * 0.2) * m, 4.8, 4, (i < 1 ? -0.8 : 0.8) * m, 1.8))),
      body: [[-10.4, 0, -9.2, -4.4, -4.6, -6.8, 1.2, -6.6, 2.4, -5, 2.4, 5, 1.2, 6.6, -4.6, 6.8, -9.2, 4.4], [1.6, -5.6, 5.8, -4.8, 7.4, -2.6, 7.4, 2.6, 5.8, 4.8, 1.6, 5.6],
        ...both(m => [[6.2, m * 3.4, 10, m * (5.8 + o), 14.4, m * (4.8 + o), 16.2, m * (1.1 + o), 13.4, m * (2.5 + o), 12.4, m * (3.1 + o), 11.4, m * (1.5 + o), 10.4, m * (3 + o), 7.2, m * 1.2]])],
      cuts: [nick(-9.6, 0, 1.2, 0, 0.9), ...both(m => [nick(-7.2, m * 2.6, -1.4, m * 4.2, 0.9)])],
      eyes: both(m => [blob(6.2, m * 3.1, 1.15, 6), blob(4.6, m * 1.2, 0.9, 6)]) };
  },
  /* 왕지네의 머리와 몸 마디 */
  centipede: s => {
    const o = (s.bite || 0) * 1.6;
    return { tall: 4.4, legs: both(m => [strip([4, m * 4, 7, m * 9.6, 12.6, m * 12.6], 1.2)]),
      body: [...both(m => [[4.8, m * 2.4, 8.8, m * (6.8 + o), 13.4, m * (6 + o), 15, m * (1.4 + o), 11.6, m * (3.2 + o), 8.4, m * (3.6 + o), 7.2, m * 0.5]]),
        [-5.6, -4, -3.2, -7.2, 3.2, -7.6, 7.2, -5.2, 8.4, 0, 7.2, 5.2, 3.2, 7.6, -3.2, 7.2, -5.6, 4]],
      cuts: [], eyes: both(m => [blob(5, m * 2.7, 1.5, 6), blob(2, m * 4.2, 1.2, 6), blob(2.4, m * 1.4, 1, 6)]) };
  },
  link: s => ({ tall: 3.8, legs: both(m => [leg(0, m * 4, (1.35 + Math.sin(s.run * 6.28) * 0.35 * m) * m, 4.8, 3.8, 0.8 * m, 1.7)]),
    body: [[-4.8, -3, -3, -5.4, 2.8, -5.6, 4.8, -3, 4.8, 3, 2.8, 5.6, -3, 5.4, -4.8, 3]], cuts: [nick(-2, -3.8, -1.8, 3.8, 1)], eyes: [] }),
};
/* 돌리고 눕힌 점. 땅에 붙은 것은 세로를 줄이고 up만큼 띄운다 */
const laid = (p, turn, up) => {
  const c = Math.cos(turn), k = Math.sin(turn), q = [];
  for (let i = 0; i < p.length; i += 2) q.push(p[i] * c - p[i + 1] * k, (p[i] * k + p[i + 1] * c) * SQUASH - up);
  return q;
};
/* 두께가 있는 덩어리. 바닥 모양과 윗면 모양 사이의 옆면을 모두 이어 한 번에 칠한다 */
const thick = (p, turn, lo, hi) => {
  const a = laid(p, turn, lo), b = laid(p, turn, hi), out = [wind(a), wind(b)];
  for (let i = 0; i < a.length; i += 2) { const j = (i + 2) % a.length; out.push(wind([a[i], a[i + 1], a[j], a[j + 1], b[j], b[j + 1], b[i], b[i + 1]])); }
  return out;
};
/* s: turn 보는 방향, col 몸, lit 빛 받는 면, deep 홈, eye 눈 색 */
function drawBug(g, id, s) {
  const b = BUGS[id]({ run: 0, ...s }), turn = s.turn || 0, up = b.tall, fly = b.fly;
  const top = fly ? p => wind(p) : p => wind(laid(p, turn, up)), body = b.body.map(top);
  if (b.legs.length) { shapes(g, b.legs.map(p => wind(laid(p, turn, 0.8)))); g.fillStyle = s.col; g.fill(); }
  for (const [p, col] of b.under || []) cut(g, laid(p, turn, up * 0.8), s.eye ? s.lit : col);
  shapes(g, fly ? body.map(p => p.map((v, i) => i % 2 ? v - 1.2 : v)) : b.body.flatMap(p => thick(p, turn, up * 0.25, up)));
  g.fillStyle = fly ? s.lit : s.col; g.fill();
  shapes(g, body); g.fillStyle = fly ? s.col : s.lit; g.fill();
  g.save(); g.clip(); cut(g, fly ? [0.6, -30, 30, -30, 30, 30, -0.8, 30] : [2, -40, 40, -40, 40, 40, -2, 40], fly ? s.deep : s.col); g.restore();
  for (const p of b.cuts) cut(g, fly ? p : laid(p, turn, up), fly ? s.lit : s.deep);
  for (const p of b.feel || []) { cut(g, laid(p, turn, up - 0.8), s.deep); cut(g, laid(p, turn, up + 0.2), s.lit); }
  for (const [p, col] of b.paint || []) cut(g, fly ? p : laid(p, turn, up + 0.1), col);
  for (const p of b.eyes) cut(g, fly ? p : laid(p, turn, up + 0.3), s.eye || RED);
  b.over?.(g, s, (x, y, h = 0) => laid([x, y], turn, up + h));
}
/* 땅에 진 그림자. up은 땅에서 떠 있는 높이 */
function castBug(g, id, s, col, up = 0) {
  const b = BUGS[id]({ run: 0, ...s }), h = b.tall + up;
  g.save(); g.translate(h * SUN[0], h * SUN[1]);
  if (b.fly) { g.scale(1, 0.5); shapes(g, b.body.map(wind)); } else shapes(g, [...b.legs, ...b.body].map(p => wind(laid(p, s.turn || 0, 0))));
  g.fillStyle = col; g.fill();
  g.restore();
}

/* ---------- 밤벌레 ----------
   시간을 뜯어 먹는 벌레. 머리는 밤톨이고 몸은 희고 통통하다. 구멍의 가운데가 (0,0)이고 몸을 반쯤 내밀고 있다.
   s: rise 나온 정도(0~1), open 입을 벌린 정도(0~1), fat 먹은 시간으로 배가 부른 정도(0~1), sway 몸이 휜 정도(-1~1), flip 왼쪽을 본다, dizzy 맞아서 눈이 풀렸다, ice 얼어서 파랗다 */
const roll3 = (y, w, dx) => [dx - w, y, dx - w * 0.94, y - 2.9, dx - w * 0.5, y - 4.5, dx + w * 0.5, y - 4.6, dx + w * 0.95, y - 2.8, dx + w, y, dx + w * 0.62, y + 1.9, dx - w * 0.62, y + 1.8];
const NUT = [0, -14.4, 1.7, -11.8, 5, -9.2, 7, -5, 6.6, -1.2, 4, 1.4, -4, 1.4, -6.6, -1.2, -7, -5, -5, -9.2, -1.7, -11.8];
const grubInk = th => ({ skin: { ...inks('#f3e2b4', th), shade: mix('#c79a5c', th.face, 0.2), deep: mix('#8a6236', th.face, 0.3) }, nut: inks('#8f451f', th) });
function drawGrub(g, s, c, th) {
  const k = s.flip ? -1 : 1, rise = s.rise, open = s.open || 0, fat = s.fat || 0, bend = (s.sway || 0) * 2.2, sink = (1 - rise) * 25;
  g.save();
  /* 구멍 앞 테두리 밑은 보이지 않는다 */
  g.beginPath(); g.moveTo(-26, -60); g.lineTo(26, -60); g.lineTo(26, 0); g.lineTo(6.6, 0.8); g.lineTo(3.6, 3.4); g.lineTo(-3.4, 3.3); g.lineTo(-6.4, 0.6); g.lineTo(-26, 0); g.closePath(); g.clip();
  g.translate(0, sink);
  const fold = [roll3(1.4, 6.4 + fat * 1.8, 0), roll3(-2.6, 6.7 + fat * 3, bend * 0.35), roll3(-6.4, 6 + fat * 1.8, bend * 0.8)].map(wind);
  shapes(g, fold, -0.5 * k, -1); g.fillStyle = c.skin.lit; g.fill();
  fold.forEach((p, i) => { cut(g, p, c.skin.col); g.save(); trace(g, p); g.clip(); cut(g, [2.2 * k, -30, 30 * k, -30, 30 * k, 9, -0.6 * k, 9], c.skin.shade); g.restore(); if (i) cut(g, nick(-4.4, p[1] + 1.9, 4.6, p[1] + 1.8, 0.8), c.skin.deep); });
  /* 삼킨 시계가 뱃속에 비친다 */
  if (fat > 0) drawTick(g, bend * 0.4, -3.4, 0.42 + fat * 0.4, fat);
  /* 갈고리 손 */
  for (const m of [-1, 1]) cut(g, strip([bend + m * 5, -7.4, bend + m * (8.4 + open), -8.6 - open * 2.4, bend + m * (8.9 - open * 1.4), -5.4 - open * 3], 1.6), c.nut.shade);
  /* 밤톨 머리 */
  g.translate(bend, -11.4 - open * 1.4); g.rotate(bend * 0.05);
  cut(g, NUT, c.nut.lit, -0.6 * k, -0.9); cut(g, NUT, c.nut.col);
  g.save(); trace(g, NUT); g.clip(); cut(g, [1.8 * k, -20, 20 * k, -20, 20 * k, 4, -1.6 * k, 4], c.nut.shade); g.restore();
  cut(g, nick(-4.7 * k, -5.6, -1.5 * k, -10.8, 1.3), c.nut.lit); cut(g, nick(-2.6 * k, -9.4, -0.4 * k, -12.6, 0.8), c.nut.lit);
  /* 입: 다물면 이빨만, 벌리면 속이 캄캄하다 */
  const low = 0.8 + open * 6.4, top = -1.6 - open * 0.8, w = 4.6 + open * 0.7;
  if (open > 0.05) { cut(g, [-w - 0.8, top - 0.6, w + 0.8, top - 0.6, w + 0.4, low - 0.4, w * 0.55, low + 1.8, -w * 0.55, low + 1.8, -w - 0.4, low - 0.4], c.nut.deep); cut(g, [-w, top, w, top, w - 0.5, low - 0.8, w * 0.5, low + 0.7, -w * 0.5, low + 0.7, -w + 0.5, low - 0.8], '#070b18'); }
  for (let i = 0; i < 4; i++) { const x = -w + (i + 0.5) * w / 2; cut(g, [x - w * 0.23, top - 0.1, x + w * 0.23, top - 0.1, x, top + 2 + open * 0.7], PAPER); }
  if (open > 0.3) for (let i = 0; i < 3; i++) { const x = (i - 1) * w * 0.5; cut(g, [x - w * 0.2, low + 0.4, x + w * 0.2, low + 0.4, x, low - 1.7], PAPER); }
  /* 눈은 둘이고 늘 성나 있다 */
  for (const m of [-1, 1]) {
    const x = m * 2.9 + k * 0.4, y = -4.7 - open * 0.5, r = 2.15;
    cut(g, EYE, c.nut.deep, x, y, r * 1.25);
    if (s.dizzy) { cut(g, nick(x - 1.7, y - 1.5, x + 1.7, y + 1.5, 1), PAPER); cut(g, nick(x + 1.7, y - 1.5, x - 1.7, y + 1.5, 1), PAPER); continue; }
    cut(g, EYE, PAPER, x, y, r); cut(g, PUPIL, INK, x + k * 0.55, y + 0.4, r * 0.5);
    g.save(); trace(g, EYE, x, y, r * 1.02); g.clip(); cut(g, [x - 3, y - 3, x + 3, y - 3, x + 3, y - (m > 0 ? 1.9 : 0.1), x - 3, y - (m > 0 ? 0.1 : 1.9)], c.nut.shade); g.restore();
  }
  g.restore();
}
/* 밤벌레가 땅에 드리운 그림자 */
function castGrub(g, s, col) {
  const y = (1 - s.rise) * 25; if (s.rise < 0.4) return;
  g.save(); g.transform(1, 0, -SUN[0], -SUN[1], 0, 0);
  shapes(g, [roll3(1.4, 6.4, 0), roll3(-5, 6, 0), NUT.map((v, i) => i % 2 ? v - 11.4 + y : v + (s.sway || 0) * 2.2)].map(wind)); g.fillStyle = col; g.fill(); g.restore();
}
/* 뜯겨 나온 시간. 작은 시계다. q는 바늘이 돈 정도 */
const DIAL = blob(0, 0, 5.8, 10, 0.2), FACE = blob(0, 0, 4.5, 10, 0.2);
function drawTick(g, x, y, k, q = 0) {
  g.save(); g.translate(x, y); g.scale(k, k);
  cut(g, DIAL, INK); cut(g, FACE, PAPER); cut(g, [-1.6, -7.4, 1.6, -7.4, 1.2, -5, -1.2, -5], INK);
  for (const [a, l, w, col] of [[q * 6.28 - 1.57, 3.7, 0.65, RED], [q * 1.1 + 0.3, 2.6, 0.85, INK]]) { const c = Math.cos(a), s = Math.sin(a); cut(g, [-s * w - c * 0.8, c * w - s * 0.8, c * l, s * l, s * w - c * 0.8, -c * w - s * 0.8], col); }
  g.restore();
}

/* ---------- 도깨비불과 닭 ---------- */
function drawFire(g, x, y, k, t = 0) {
  const w = Math.sin(t * 8) * 1.1, v = Math.sin(t * 8 + 2) * 0.8;
  cut(g, [-4, 1.4, -5.2, -2.6, -4 + v, -7.4, -2, -4.6, -0.6 + w, -11, 1.8, -5.8, 3.6 + v, -8.2, 5, -3, 4, 1.4, 0.2, 3.6], FIRE, x, y, k);
  cut(g, [-1.9, 0.8, -2.2, -2, 0 + w * 0.5, -5.6, 2.2, -2.2, 1.9, 0.8, 0, 2], '#d5f8fb', x, y, k);
}
/* 닭. wake 0 자는 중, 1 깸, 2 울고 있음. 왼쪽을 본다 */
function drawCock(g, wake, col, shade) {
  g.save();
  g.scale(1, wake === 2 ? 1.12 : wake ? 1 : 0.84);
  cut(g, strip([-1, -3, -1.4, 0, -4, 0], 1.2), '#dd9d14'); cut(g, strip([4, -3, 3.6, 0, 1, 0], 1.2), '#dd9d14');
  const body = [-7.4, -6, -8.6, -12, -5.4, -16.6, -4.8, -20.6, -1, -22, 2.4, -19.6, 2.4, -15, 6.4, -11, 10, -17.6, 13, -20, 14.4, -9, 9, -3.4, 1, -2, -4.6, -3];
  cut(g, body, col);
  g.save(); trace(g, body); g.clip(); cut(g, [3.4, -30, 30, -30, 30, 4, -5, 4, 0, -8], shade); g.restore();
  cut(g, [-4.8, -20.4, -5.8, -24, -3, -22.8, -2, -26, 0.2, -23, 2.6, -24.8, 2.8, -20], RED);
  cut(g, wake === 2 ? [-4.6, -20.4, -10, -22, -5, -18.6, -9, -16.4, -4.4, -17] : [-4.6, -19.8, -9.4, -18, -4.4, -17], GOLD);
  cut(g, [-4.6, -16.8, -5.6, -13.6, -2.8, -14.4], RED);
  if (wake) cut(g, blob(-2.2, -19, 1.1, 6), INK); else cut(g, nick(-3.6, -18.8, -0.4, -18.6, 1), INK);
  g.restore();
}

/* ---------- 굴 ---------- */
const spot = (c, r, k = 0) => {
  let h = Math.imul(c + 99, 374761393) + Math.imul(r + 99, 668265263) + Math.imul(k, 1442695041) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
/* 칸의 귀퉁이와 변 가운데를 조금씩 흔들어 칼로 파낸 굴처럼 만든다 */
const corner = (c, r) => [c * 16 + (spot(c, r, 1) - 0.5) * 5, r * 16 + (spot(c, r, 2) - 0.5) * 4.4];
const across = (c, r) => { const a = corner(c, r), b = corner(c + 1, r), t = 0.3 + spot(c, r, 3) * 0.4; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (spot(c, r, 4) - 0.5) * 3]; };
const along = (c, r) => { const a = corner(c, r), b = corner(c, r + 1), t = 0.3 + spot(c, r, 5) * 0.4; return [a[0] + (b[0] - a[0]) * t + (spot(c, r, 6) - 0.5) * 3, a[1] + (b[1] - a[1]) * t]; };
const cellPath = (g, c, r, x = 0, y = 0) => {
  const p = [corner(c, r), across(c, r), corner(c + 1, r), along(c + 1, r), corner(c + 1, r + 1), across(c, r + 1), corner(c, r + 1), along(c, r)];
  p.forEach((q, i) => i ? g.lineTo(q[0] + x, q[1] + y) : g.moveTo(q[0] + x, q[1] + y));
  g.closePath();
};
const WALL = 7;   // 바위의 높이
/* 바위 윗면. 칸마다 밝은 면과 어두운 면으로 깎여 있다. box는 [왼쪽, 위, 가로, 세로] */
function drawRock(g, th, box) {
  cut(g, [box[0], box[1], box[0] + box[2], box[1], box[0] + box[2], box[1] + box[3], box[0], box[1] + box[3]], th.rock);
  const up = mix(th.rock, th.edge, 0.13), down = mix(th.rock, th.face, 0.2);
  for (let r = Math.floor(box[1] / 16) - 1; r * 16 < box[1] + box[3]; r++) for (let c = Math.floor(box[0] / 16) - 1; c * 16 < box[0] + box[2]; c++) {
    const m = [(c + 0.3 + spot(c, r, 40) * 0.4) * 16, (r + 0.3 + spot(c, r, 41) * 0.4) * 16];
    if (spot(c, r, 42) > 0.35) cut(g, [...along(c, r), ...corner(c, r), ...across(c, r), ...m], up);
    if (spot(c, r, 43) > 0.35) cut(g, [...m, ...along(c + 1, r), ...corner(c + 1, r + 1), ...across(c, r + 1)], down);
  }
}
/* open(c, r)가 참인 칸을 파낸다. 바위 앞면이 서고, 같은 방향으로 그림자가 눕는다 */
function drawCave(g, W, H, open, th, box) {
  drawRock(g, th, box);
  const cells = [], r0 = Math.floor(box[1] / 16) - 1, r1 = Math.ceil((box[1] + box[3]) / 16) + 1, c0 = Math.floor(box[0] / 16) - 1, c1 = Math.ceil((box[0] + box[2]) / 16) + 1;
  const isOpen = (c, r) => c >= 0 && r >= 0 && c < W && r < H && open(c, r);
  for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (isOpen(c, r)) cells.push([c, r]);
  const floor = () => { g.beginPath(); for (const [c, r] of cells) cellPath(g, c, r); };
  floor(); g.fillStyle = th.floor; g.fill();
  g.save(); g.clip();
  const up = mix(th.floor, th.glow, 0.22), down = mix(th.floor, th.shade, 0.16);
  for (const [c, r] of cells) {
    const m = [(c + 0.25 + spot(c, r, 44) * 0.5) * 16, (r + 0.4 + spot(c, r, 45) * 0.45) * 16];
    if (spot(c, r, 46) > 0.4) cut(g, [...along(c, r), ...corner(c, r), ...across(c, r), ...m], up);
    if (spot(c, r, 47) > 0.4) cut(g, [...m, ...along(c + 1, r), ...corner(c + 1, r + 1), ...across(c, r + 1)], down);
  }
  /* 바위가 드리운 그림자 */
  g.beginPath();
  for (let r = r0 - 1; r < r1; r++) for (let c = c0 - 1; c < c1; c++) if (!isOpen(c, r)) cellPath(g, c, r, WALL * SUN[0], WALL + WALL * SUN[1]);
  g.fillStyle = th.shade; g.fill();
  /* 바위의 앞면 */
  g.beginPath();
  for (let r = r0 - 1; r < r1; r++) for (let c = c0 - 1; c < c1; c++) if (!isOpen(c, r)) cellPath(g, c, r, 0, WALL);
  g.fillStyle = th.face; g.fill();
  const lit = mix(th.face, th.rock, 0.55);
  for (const [c, r] of cells) if (!isOpen(c, r - 1)) {
    const a = corner(c, r), m = across(c, r), b = corner(c + 1, r);
    cut(g, spot(c, r, 70) > 0.5 ? [...a, ...m, m[0] - 2, m[1] + WALL, a[0], a[1] + WALL] : [...m, ...b, b[0] - 3, b[1] + WALL, m[0] + 1, m[1] + WALL], lit);
  }
  g.restore();
  /* 벽에서 떨어진 돌멩이 */
  for (const [c, r] of cells) if (spot(c, r, 93) > 0.62 && (!isOpen(c - 1, r) || !isOpen(c + 1, r))) {
    const left = !isOpen(c - 1, r), x = (c + (left ? 0.24 : 0.8)) * 16, y = (r + 0.72 + spot(c, r, 94) * 0.16) * 16, q = 1.3 + spot(c, r, 95) * 1.1;
    cut(g, [x - q, y + 0.5, x + q * 1.9, y + 0.4, x + q * 1.5, y + q * 0.8, x - q * 0.4, y + q * 0.7], th.shade);
    cut(g, [x - q, y, x - q * 0.5, y - q, x + q * 0.6, y - q * 0.9, x + q, y + 0.1, x + q * 0.3, y + q * 0.6], th.face); cut(g, [x - q, y, x - q * 0.5, y - q, x + q * 0.6, y - q * 0.9, x + q * 0.1, y - q * 0.1], th.rock);
  }
  /* 윗면과 앞면이 만나는 모서리가 빛을 받는다 */
  for (const [c, r] of cells) if (!isOpen(c, r - 1)) {
    const a = corner(c, r), m = across(c, r), b = corner(c + 1, r), w = 0.7 + spot(c, r, 80) * 0.8;
    cut(g, [a[0], a[1] - 0.5, m[0], m[1] - w, b[0], b[1] - 0.5, b[0], b[1] + 0.3, m[0], m[1] + 0.4, a[0], a[1] + 0.3], th.edge);
  }
}
/* 밤벌레가 기어 나오는 구멍 */
function drawPit(g, x, y, th) {
  cut(g, blob(x, y, 7, 9, 0.2, 0.66), th.edge); cut(g, blob(x + 0.3, y + 0.5, 6.4, 9, 0.2, 0.64), th.shade); cut(g, blob(x + 0.5, y + 0.9, 5.4, 8, 0.5, 0.6), INK);
}
/* ---------- 창살거미 ----------
   천장에서 줄을 타고 내려와 연장 하나를 제 다리로 가둔다. 다리 아랫마디가 쇠창살이라 몸통이 곧 감옥의 뚜껑이다. (0,0)은 가둔 자리의 바닥 가운데.
   s: bars 창살 수, left 남은 창살 수, open 다리를 벌린 정도(0 땅에 박혔다, 1 활짝 벌렸다), look 눈이 보는 쪽, lit 어둠 속에서 밝게, cold 얼었다 */
const STEEL_BAR = ['#e3ebee', '#9aa7af', '#56616a'];
/* 창살 하나. t는 왼쪽 끝 -1에서 오른쪽 끝 1까지, back이면 연장 뒤에 선다. 부러졌으면 위아래에 토막만 남는다 */
function drawBar(g, s, t, back, whole) {
  const o = s.open || 0, bow = Math.sqrt(1 - t * t * 0.86), bx = t * (back ? 11.4 : 13.4) * (1 + o * 0.42), by = (back ? -4.2 : 5.4) * bow - o * 5, kx = t * (back ? 11.6 : 14) * (1 + o * 0.5), ky = -25.5 - bow * (back ? 1.6 : -0.6) - o * 1.5, hx = t * 6, hy = -31;
  const ink = s.lit ? STRUCK_INK : [INK, '#434951'], [a, b, c] = s.cold ? ['#eafcff', '#a9e2f2', '#3f8fb3'] : STEEL_BAR;
  cut(g, strip([hx, hy, (hx + kx) / 2 + t * 1.6, (hy + ky) / 2 - 3.4, kx, ky], back ? 2 : 2.8), ink[0]); cut(g, strip([hx, hy - 0.5, (hx + kx) / 2 + t * 1.6, (hy + ky) / 2 - 4, kx, ky - 0.6], back ? 0.7 : 1), ink[1]);
  const rod = (y0, y1, tip) => {
    const at = y => kx + (bx - kx) * (y - ky) / (by - ky), w = back ? 1.1 : 1.35, x0 = at(y0), x1 = at(y1);
    cut(g, tip ? [x0 - w - 0.6, y0, x0 + w + 0.6, y0, x1 + w + 0.6, y1 - 2, x1, y1 + 1.6, x1 - w - 0.6, y1 - 2] : [x0 - w - 0.6, y0, x0 + w + 0.6, y0, x1 + w + 0.6, y1 + 0.6, x1, y1 - 1.8, x1 - w - 0.6, y1 + 1.4], INK);
    cut(g, [x0 - w, y0, x0 + w, y0, x1 + w, y1 - 2.2, x1, y1 + (tip ? 0.4 : -2.6), x1 - w, y1 - 2.2], back ? c : b); if (!back) cut(g, [x0 - w, y0, x0 - w * 0.2, y0, x1 - w * 0.2, y1 - 2.4, x1 - w, y1 - 2.4], a);
  };
  if (whole) rod(ky, by, true); else rod(ky, ky + 6.5, false);
  cut(g, blob(kx, ky, back ? 1.8 : 2.4, 7, 0.3), ink[0]); if (!back) cut(g, blob(kx - 0.4, ky - 0.5, 1.4, 6, 0.3), ink[1]);
}
const STRUCK_INK = ['#5f6871', '#a3acb4'];
/* 창살은 늘 짝수라 가운데가 트여 갇힌 연장의 눈이 보인다. 가운데 것부터 부러진다 */
const barsOf = s => Array.from({ length: s.bars }, (_, i) => { const t = i / (s.bars - 1) * 2 - 1; return Math.sign(t) * (0.36 + 0.64 * (Math.abs(t) - 1 / (s.bars - 1)) / (1 - 1 / (s.bars - 1))); }).map(t => ({ t, whole: true })).sort((p, q) => Math.abs(p.t) - Math.abs(q.t)).map((b, i) => ({ ...b, whole: i >= s.bars - s.left })).sort((p, q) => Math.abs(q.t) - Math.abs(p.t));
const drawJailBack = (g, s) => { for (const t of [-0.72, 0.72, 0]) drawBar(g, s, t, true, s.left > 0); };
function drawJail(g, s) {
  for (const b of barsOf(s)) drawBar(g, s, b.t, false, b.whole);
  const [ink, lit] = s.lit ? STRUCK_INK : [INK, '#434951'], [lx, ly] = s.look || [0, 0.5];
  /* 배. 등에 열쇠 구멍 무늬가 있다 */
  cut(g, [-11.6, -34, -9.8, -40, -5, -43.6, 1, -44.4, 6.8, -42.6, 10.8, -38.6, 11.8, -33.4, 8.8, -29.4, 3, -27.6, -4, -27.8, -9.2, -30], ink);
  cut(g, [-9.8, -40, -5, -43.6, 1, -44.4, 0.4, -37.4, -6.4, -34.6, -11.6, -34], lit); cut(g, [1, -44.4, 6.8, -42.6, 5, -38.4, 0.4, -37.4], mix(ink, lit, 0.55));
  const lock = s.cold ? '#a9e2f2' : STEEL_BAR[1]; cut(g, blob(3.6, -38.9, 1.9, 7, 0.2), lock); cut(g, [2.9, -38.2, 4.4, -38.2, 5.4, -34.6, 2, -34.4], lock);
  /* 머리. 붉은 눈 여섯이 아래에 가둔 것을 내려다본다 */
  cut(g, [-6.4, -30.4, -3.6, -33.6, 3.4, -33.7, 6.3, -30.6, 5, -26.4, 1.6, -24.4, -1.8, -24.4, -5.2, -26.4], ink); cut(g, [-6.4, -30.4, -3.6, -33.6, 3.4, -33.7, 0, -31.2], lit);
  for (const m of [-1, 1]) { cut(g, [m * 0.8, -25.4, m * 3.2, -25.8, m * 2.4, -21.6], ink); cut(g, blob(m * 1.9 + lx * 0.5, -28.4 + ly * 0.7, 1.55, 7), s.cold ? '#eafcff' : RED); cut(g, blob(m * 4.3 + lx * 0.4, -29.4 + ly * 0.5, 0.95, 6), s.cold ? '#eafcff' : RED); cut(g, blob(m * 2.4 + lx * 0.4, -31.6 + ly * 0.4, 0.75, 6), s.cold ? '#eafcff' : RED); }
}
/* ---------- 가운데 문 ----------
   굴 바닥에 누운 두 짝짜리 쇠문이다. 캔 광물이 홈에 하나씩 박히고, 네 귀퉁이의 걸쇠는 잡은 몬스터만큼 풀린다. 다 되면 양쪽으로 미끄러져 열린다 */
/* 홈 n개를 가운데가 맞게 줄로 나눈다 */
const rowsOf = n => {
  const R = n < 5 ? 1 : n < 9 ? 2 : n < 18 ? 3 : n % 2 ? 5 : 4, m = (R - 1) / 2, a = Array(R).fill(Math.floor(n / R));
  let left = n % R;
  if (left % 2) { a[Math.floor(m)]++; left--; }
  for (let d = R % 2 ? 1 : 0.5; left; d++, left -= 2) { a[m - d]++; a[m + d]++; }
  return a;
};
/* 문짝의 반너비 w와 반높이 h, 홈마다의 자리 at */
const RIM = 3;
const hatchOf = need => once(`hatch ${need}`, () => {
  const rows = rowsOf(need), at = rows.flatMap((n, r) => Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * 6.6, (r - (rows.length - 1) / 2) * 5.8]));
  return { w: Math.max(...rows) * 3.3 + 1.7, h: rows.length * 2.9 + 1.5, at };
});
/* 홈에 박힌 광물 하나 */
const drawStud = (g, x, y, id, n) => { cut(g, block(x - 2.9, y - 2.2, x + 3.3, y + 2.9, 0.9), 'rgba(15,17,20,.5)'); for (const [p, col] of once(`stud ${id} ${n % 7}`, () => GEMS[id].bit(n % 7 + 2, GEMS[id].cols))) cut(g, p, col, x, y - 0.7, 0.98); };
/* o: x, y, need, fill 홈마다 박힌 광물, open 열린 정도(0~1), clasp 남은 걸쇠의 수, t 시각 */
function drawHatch(g, o, th) {
  const { w, h, at } = hatchOf(o.need), a = w + RIM, b = h + RIM, iron = q => mix(q, th.floor, 0.16), slide = Math.min(1, o.open) * (w + 1);
  g.save(); g.translate(o.x, o.y);
  cut(g, [-a - 1.6, -b + 1.4, -a + 2, -b - 1.5, -a * 0.2, -b - 1, a * 0.4, -b - 1.8, a - 1.6, -b - 1.1, a + 1.7, -b + 2.4, a + 1.2, b * 0.2, a + 1.9, b - 1.6, a - 1.4, b + 1.7, a * 0.3, b + 1.3, -a * 0.5, b + 1.9, -a + 1.6, b + 1.3, -a - 1.8, b - 2, -a - 1.2, -b * 0.1], th.shade);
  cut(g, block(-a, -b, a, b, 2.6), iron('#2f363d')); cut(g, block(-a + 0.4, -b, a - 0.4, -b + 1.1, 1.1), iron('#8d99a1'));
  g.save(); g.beginPath(); g.rect(-w, -h, w * 2, h * 2); g.clip();
  /* 문 밑은 더 깊은 굴이다. 건너편 벽에 사다리가 걸려 있고, 등불에 비친 아래층 바닥이 보인다 */
  if (o.open > 0) {
    const q = Math.sin((o.t || 0) * 6) * 0.03, wall = -h * 0.1, dark = '#07090d', lit = k => mix(dark, th.floor, k + q);
    cut(g, block(-w, -h, w, h), dark);
    cut(g, [-w, -h, w, -h, w, wall + 1.4, w * 0.62, wall - 0.6, w * 0.2, wall + 1.2, -w * 0.3, wall - 0.2, -w * 0.7, wall + 1.5, -w, wall], mix(th.face, INK, 0.35)); cut(g, [-w * 0.8, -h, -w * 0.3, -h, -w * 0.42, wall, -w * 0.7, wall + 1.2], th.face); cut(g, [w * 0.36, -h, w * 0.86, -h, w * 0.74, wall, w * 0.3, wall + 0.6], th.face);
    cut(g, [-w * 0.78, h, -w * 0.7, h * 0.42, -w * 0.32, h * 0.2, w * 0.2, h * 0.26, w * 0.66, h * 0.16, w * 0.84, h * 0.6, w * 0.74, h], lit(0.3)); cut(g, [-w * 0.52, h, -w * 0.44, h * 0.54, -w * 0.1, h * 0.38, w * 0.34, h * 0.44, w * 0.56, h * 0.7, w * 0.46, h], lit(0.56));
    for (const s of [-1, 1]) { cut(g, block(s * 4 - 0.8, -h, s * 4 + 0.8, h * 0.7), '#c9b58a'); cut(g, block(s * 4 + 0.3, -h, s * 4 + 0.8, h * 0.7), '#8d7a52'); }
    for (let y = -h + 2; y < h * 0.6; y += 3.6) { cut(g, block(-4, y, 4, y + 1.5), PAPER); cut(g, block(-4, y + 1.1, 4, y + 1.5), '#a48f63'); }
  }
  if (slide < w) for (const s of [-1, 1]) {
    const l = (s < 0 ? -w : 0) + s * slide, r = l + w;
    cut(g, block(l, -h, r, h), iron('#7f8b93')); cut(g, [l, -h, l + w * 0.62, -h, l + w * 0.2, h, l, h], iron('#8a969e')); cut(g, block(l, -h, r, -h + 0.9), iron('#c3ced3')); cut(g, block(l, h - 1, r, h), iron('#4a545c'));
    cut(g, s < 0 ? block(r - 0.4, -h, r, h) : block(l, -h, l + 0.4, h), iron('#39424a'));
  }
  if (slide < w) at.forEach(([x0, y], n) => {
    const x = x0 + (x0 > 0 ? slide : -slide);
    cut(g, block(x - 2.7, y - 2.3, x + 2.7, y + 2.5, 0.9), iron('#b4c0c6')); cut(g, block(x - 2.7, y - 2.3, x + 2.7, y + 1.9, 0.9), iron('#39424a')); cut(g, block(x - 2.7, y - 2.3, x + 2.7, y - 1.1, 0.7), iron('#262d33'));
    if (o.fill[n]) drawStud(g, x, y, o.fill[n], n);
  });
  g.restore();
  /* 네 귀퉁이를 물고 있는 걸쇠. 풀린 자리에는 못 구멍만 남는다 */
  [[-1, -1], [1, 1], [1, -1], [-1, 1]].forEach(([sx, sy], n) => {
    const x = sx * (a - 1.5), y = sy * (b - 1.5);
    if (n >= o.clasp) return cut(g, blob(x, y, 0.9, 6), '#15181c');
    const arm = (d, col, k) => cut(g, wind([sx * (a + 1.4) + d, sy * (b + 1.4) + d, sx * (a - 8) + d, sy * (b + 1.4) + d, sx * (a - 7) + d, sy * (b - k) + d, sx * (a - k) + d, sy * (b - k) + d, sx * (a - k) + d, sy * (b - 6.4) + d, sx * (a + 1.4) + d, sy * (b - 7.4) + d]), col);
    arm(0.8, 'rgba(15,17,20,.35)', 3.4); arm(0, INK, 3.4); cut(g, wind([sx * (a + 0.4) - 0.3, sy * (b + 0.4) - 0.4, sx * (a - 6.4) - 0.3, sy * (b + 0.4) - 0.4, sx * (a - 5.8) - 0.3, sy * (b - 1.4) - 0.4, sx * (a - 1.4) - 0.3, sy * (b - 1.4) - 0.4, sx * (a - 1.4) - 0.3, sy * (b - 5.2) - 0.4, sx * (a + 0.4) - 0.3, sy * (b - 6) - 0.4]), '#434951');
    cut(g, blob(x, y, 2.1, 7, 0.3), INK); cut(g, blob(x, y, 1.45, 6, 0.2), RED);
  });
  g.restore();
}
/* 캘수록 길어지는 금. q는 부서진 정도(0~1) */
function drawCrack(g, c, r, q, col) {
  const x = (c + 0.5) * 16, y = (r + 0.5) * 16;
  for (let k = 0; k < Math.ceil(q * 4); k++) {
    const a = spot(c, r, 100 + k) * 1.2 + k * 1.75, l = 5.4 + q * 3, sx = Math.sin(a), cx = Math.cos(a), mx = x + Math.cos(a + 0.35) * l * 0.5, my = y + Math.sin(a + 0.35) * l * 0.5;
    cut(g, [x - sx, y + cx, mx - sx * 0.6, my + cx * 0.6, x + cx * l, y + sx * l, mx + sx * 0.6, my - cx * 0.6, x + sx, y - cx], col);
  }
}

/* ---------- 광물 ----------
   바위 틈에 박힌 덩어리들이다. 같은 광물이 이웃하면 틈이 이어져 한 줄기가 되고, 덩어리 모양은 칸마다 다르다.
   캐는 만큼 작은 덩어리부터 떨어져 나가고, 남은 덩어리에는 금이 간다. 마지막 덩어리는 쪼개진 채 흔들린다 */
const LIGHT = [-0.6, -0.8];
/* 깎인 덩어리. 변마다 빛을 받는 만큼 네 단계로 칠한다. cols는 밝은 색부터 어두운 색까지 */
const chunk = (x, y, rx, ry, seed, cols, n = 7) => {
  const p = [], ax = x - rx * 0.2, ay = y - ry * 0.16;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.55 * spot(seed, i, 7)) / n * Math.PI * 2 + spot(seed, 0, 8), k = 0.84 + spot(seed, i, 9) * 0.28;
    p.push(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k);
  }
  const pt = i => [p[i % n * 2], p[i % n * 2 + 1]], tone = i => {
    const a = pt(i + n), b = pt(i + n + 1), dx = b[0] - a[0], dy = b[1] - a[1], d = (dy * LIGHT[0] - dx * LIGHT[1]) / (Math.hypot(dx, dy) || 1);
    return d > 0.6 ? 0 : d > 0.05 ? 1 : d > -0.65 ? 2 : 3;
  };
  /* 색이 같은 이웃 면은 하나로 합친다. 따로 칠하면 사이로 실금이 비친다 */
  const out = [[p, cols[2]]];
  for (let i = 0; i < n; i++) if (tone(i) !== 2 && tone(i - 1) !== tone(i)) {
    const face = [ax, ay, ...pt(i)];
    for (let j = i; j < i + n && tone(j) === tone(i); j++) face.push(...pt(j + 1));
    out.push([face, cols[tone(i)]]);
  }
  return out;
};
/* 네모나게 갈라진 판돌. 윗면, 왼쪽 앞면, 오른쪽 앞면 */
const slab = (x, y, w, h, s, cols) => {
  const a = (s - 0.5) * 0.5, tl = [x - w, y - h * (0.1 - a * 0.4)], tr = [x + w * 0.96, y - h * (0.62 + a * 0.6)], fr = [x + w * (0.16 + a), y + h * 0.16], low = [x + w * (0.1 + a), y + h];
  return [[[...tl, x - w * (0.25 + a), y - h, ...tr, ...fr], cols[0]], [[...tl, ...fr, ...low, x - w * 0.86, y + h * 0.74], cols[1]], [[...fr, ...tr, x + w * 0.84, y + h * 0.56, ...low], cols[2]]];
};
/* 뾰족한 결정. 왼쪽 면이 밝다 */
const spike = (x, y, w, h, lean, cols) => {
  const t = [x + lean, y - h], m = [x - w * 0.15 + lean * 0.3, y - h * 0.34], f = [x - w * 0.1, y + 0.6];
  return [[[x - w, y, x - w * 0.94 + lean * 0.45, y - h * 0.5, ...t, ...m, ...f], cols[0]], [[...f, ...m, ...t, x + w + lean * 0.45, y - h * 0.46, x + w * 0.92, y], cols[1]]];
};
const GLINT = [['#f1feff', '#5fd0e2'], ['#a5edf4', '#1c9bb8'], ['#d6fafc', '#38b4cd']];
const GEMS = {
  copper: { icon: 4, cols: ['#ffbd8c', '#e57a41', '#bd4f22', '#7f3015'], bit: (s, c) => chunk(0, 0.7, 3.1, 2.7, s, c, 6) },
  iron: { icon: 1, cols: ['#dbe3e1', '#9eabb0', '#6b7984', '#4a5661'], bit: (s, c) => slab(0, 0.6, 3, 2.9, spot(s, 3, 9), c) },
  gold: { icon: 8, cols: ['#ffec9a', '#ffcf33', '#d9920f', '#9a5f05'], bit: (s, c) => chunk(0, 0.6, 2.9, 2.6, s, c, 6) },
  diamond: { icon: 10, cols: ['#f1feff', '#a5edf4', '#38b4cd', '#0c7f9c'], bit: s => [...spike(-1.2, 3, 1.4, 6, -1, GLINT[1]), ...spike(1.2, 3.2, 1.5, 5, 0.8, GLINT[2])] },
};
/* 한 칸을 채우는 덩어리들. 가운데가 (0,0)이고 뒤에 있는 것부터 늘어놓는다. s가 다르면 모양이 다르다 */
GEMS.copper.lump = s => [[3.6, -3, 4.1], [-3.4, -2, 4.7], [4.4, 3.8, 3.8], [-1.8, 4.6, 3.7]].map(([x, y, r], n) => {
  const q = k => spot(s, n * 9 + k, 20);
  return chunk(x + (q(0) - 0.5) * 2, y + (q(1) - 0.5) * 1.6, r * (0.86 + q(2) * 0.3), r * (0.8 + q(3) * 0.26), s * 13 + n, GEMS.copper.cols, 6);
});
GEMS.iron.lump = s => {
  const q = k => spot(s, k, 21), f = q(1) > 0.5 ? 1 : -1, c = GEMS.iron.cols;
  return [slab(f * 2.6, -2.4 + q(2) * 1.4, 4.9 + q(3), 5.4 + q(4), q(5), c), slab(-f * 3.4, 1.6 + q(6), 4 + q(7) * 1.2, 4.6 + q(8), q(9), c), slab(f * 3.6, 4.6, 3.4, 3.4, q(10), c)];
};
GEMS.gold.lump = s => {
  const q = k => spot(s, k, 22), f = q(1) > 0.5 ? 1 : -1, x = f * (0.6 + q(2)), y = -1.4 + q(3), c = GEMS.gold.cols;
  return [chunk(-f * 5.2, 0.6 + q(4) * 2, 3.1, 2.8, s + 5, c, 6), [...chunk(x, y, 5.6 + q(5), 5.2 + q(6) * 0.8, s, c), [nick(x - 3.6, y - 0.4, x - 0.8, y - 3.4, 1.2), '#fff8d2']], chunk(f * 5, 4.6, 3, 2.7, s + 9, c, 6), chunk(-f * 2.6, 5.4, 3.3, 2.7, s + 11, c, 6)];
};
GEMS.diamond.lump = s => [[-4.6, 2.2, 8.6, -2.6, 1], [4.8, 2.1, 9, 2.6, 1], [0.4, 2.7, 14, 0.4, 0], [-2.8, 2, 6.6, -1.2, 2], [3.2, 1.9, 6, 1.4, 2]].map(([x, w, h, lean, c], n) => {
  const q = k => spot(s, n * 9 + k, 23);
  return spike(x + (q(0) - 0.5) * 1.6, 7, w * (0.9 + q(1) * 0.25), h * (0.8 + q(2) * 0.32), lean + (q(3) - 0.5) * 2, GLINT[c]);
});
/* 끝까지 남는 덩어리부터 적은 차례 */
const LAST = { copper: [1, 2, 0, 3], iron: [0, 1, 2], gold: [1, 0, 3, 2], diamond: [2, 1, 0, 4, 3] };
const made = new Map();
const once = (key, f) => { if (!made.has(key)) made.set(key, f()); return made.get(key); };
const lumpOf = (id, s) => once(`${id} ${s}`, () => GEMS[id].lump(s));
const pour = (g, list, x = 0, y = 0, dark = null) => { for (const [p, col] of list) cut(g, p, dark ? mix(col, dark, 0.42) : col, x, y); };
/* 얼마나 캤는지에 따라 남은 덩이에 가는 금의 수. 캘수록 늘어난다 */
const cracksOf = wear => wear < 0.06 ? 0 : wear < 0.45 ? 1 : 2;
/* 금이 간 덩이 하나. 금은 틈과 같은 색이라 덩이 밖으로 조금 나가도 보이지 않는다. 마지막 덩이(last)는 아예 둘로 쪼개져 벌어진다. key가 같으면 한 번 잰 것을 다시 쓴다 */
const flawOf = (key, list, many, last, seed) => once(key, () => {
  const xs = [], ys = []; for (const [p] of list) p.forEach((v, i) => (i % 2 ? ys : xs).push(v));
  const l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys), cx = (l + r) / 2, cy = (t + b) / 2, R = Math.max(r - l, b - t) / 2 + 0.4, a = 1.1 + spot(seed, 3, 60) * 0.9, c = Math.cos(a), s = Math.sin(a), lines = [];
  for (let n = last ? 1 : 0; n < (R > 3.6 ? many : 1); n++) {
    const e = a + n * 1.15, p = Math.cos(e), q = Math.sin(e), o = (spot(seed, n, 61) - 0.5) * R * 0.5, k = R * 0.3;
    lines.push(strip([cx - p * R - q * o, cy - q * R + p * o, cx - p * R * 0.34 - q * (o + k), cy - q * R * 0.34 + p * (o + k), cx + p * R * 0.3 - q * (o - k * 0.7), cy + q * R * 0.3 + p * (o - k * 0.7), cx + p * R - q * o, cy + q * R + p * o], 1.25 - n * 0.15));
  }
  /* 쪼개진 두 쪽: 어디로 벌어지는가와, 그 쪽만 남기는 가위 자리 */
  const half = [-1, 1].map(m => { const x = -s * m, y = c * m, k = 30, j = 0.3 * R; return { x: x * 1.2, y: y * 1.2, p: [cx - c * k, cy - s * k, cx - c * j - s * 1.1, cy - s * j + c * 1.1, cx + c * j + s * 1.1, cy + s * j - c * 1.1, cx + c * k, cy + s * k, cx + c * k + x * k, cy + s * k + y * k, cx - c * k + x * k, cy - s * k + y * k] }; });
  return { lines, half };
});
function pourWorn(g, list, x, y, many, last, seed, col, key) {
  const o = flawOf(`${key} ${many} ${last ? 1 : 0}`, list, many, last, seed), body = () => { pour(g, list, x, y); for (const p of o.lines) cut(g, p, col, x, y); };
  if (!last) return body();
  for (const h of o.half) { g.save(); g.translate(h.x, h.y); trace(g, h.p, x, y); g.clip(); body(); g.restore(); }
}
/* 단추와 숫자 옆에 쓰는 광물 하나 */
const drawGem = (g, id) => { for (const p of lumpOf(id, GEMS[id].icon)) pour(g, p); };
/* 남은 양이 rate(0~1)일 때 몇 덩어리가 남는가 */
const lumpsLeft = (id, rate) => Math.max(1, Math.ceil(rate * LAST[id].length - 0.001));

/* 광물이 드러난 틈의 둘레. 같은 광물이 이웃한 쪽은 트인다. 점마다 [x, y, 다음 점까지가 트인 변인가] */
const gapOf = (c, r, same) => {
  const up = same(c, r - 1), dn = same(c, r + 1), lf = same(c - 1, r), rt = same(c + 1, r);
  const at = (a, b, sx, sy, jx, jy) => { const q = corner(a, b); return [q[0] + (jx ? 0 : sx * (1.2 + spot(a, b, 120) * 2)), q[1] + (jy ? 0 : sy * (1 + spot(a, b, 121) * 1.8))]; };
  const a = at(c, r, 1, 1, lf, up), b = at(c + 1, r, -1, 1, rt, up), d = at(c + 1, r + 1, -1, -1, rt, dn), e = at(c, r + 1, 1, -1, lf, dn);
  const side = (p, q, open, nx, ny, k) => open ? [[...p, 1]] : [[...p, 0], ...[0.26, 0.5, 0.76].map((t, i) => {
    const w = (spot(c * 5 + i, r * 3 + k, 122) - 0.4) * 2.6;
    return [p[0] + (q[0] - p[0]) * t + nx * w, p[1] + (q[1] - p[1]) * t + ny * w, 0];
  })];
  return [...side(a, b, up, 0, 1, 1), ...side(b, d, rt, -1, 0, 2), ...side(d, e, dn, 0, -1, 3), ...side(e, a, lf, 1, 0, 4)];
};
const ringOf = (g, gap, x = 0, y = 0) => { gap.forEach((p, i) => i ? g.lineTo(p[0] + x, p[1] + y) : g.moveTo(p[0] + x, p[1] + y)); g.closePath(); };
/* 틈을 모두 파낸다. 밝은 색으로 오른쪽 아래에 한 번 밀어 그려 두면, 빛을 받는 안쪽 모서리가 끊김 없이 남는다 */
function drawGaps(g, gaps, th) {
  for (const [col, x, y] of [[mix(th.rock, th.edge, 0.6), 0.8, 1.1], [th.face, 0, 0]]) {
    g.beginPath();
    for (const gap of gaps) {
      ringOf(g, gap, x, y);
      gap.forEach((p, i) => { const q = gap[(i + 1) % gap.length], t = 0.06; if (p[2]) shape(g, wind(strip([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, q[0] - (q[0] - p[0]) * t, q[1] - (q[1] - p[1]) * t], 0.7)), x, y); });
    }
    g.fillStyle = col; g.fill();
  }
}
/* 광물 바로 아래가 바닥이면 벽 앞면에도 줄기가 비친다 */
function drawVeinFace(g, id, c, r, th) {
  const a = corner(c, r + 1), m = across(c, r + 1), b = corner(c + 1, r + 1), s = (c * 5 + r * 11) % 20;
  g.save(); g.beginPath();
  [[a[0], a[1] + 0.9], [m[0], m[1] + 0.9], [b[0], b[1] + 0.9], [b[0], b[1] + WALL], [m[0], m[1] + WALL], [a[0], a[1] + WALL]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p));
  g.closePath(); g.clip();
  [[0.3 + spot(c, r, 140) * 0.12, 3.2, 0], [0.62 + spot(c, r, 141) * 0.14, 5.4, 7]].forEach(([t, y, n]) => pour(g, once(`${id} bit ${s + n}`, () => GEMS[id].bit(s + n, GEMS[id].cols)), a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, th.face));
  g.restore();
}
/* 한 칸의 덩어리들. 위로는 솟아도 되지만 옆과 아래는 바위에 가려진다. n은 남은 덩어리 수, wear는 캔 정도, dark는 금의 색 */
function drawLump(g, id, c, r, gap, same, n = 9, dx = 0, wear = 0, dark = INK) {
  const x = c * 16 + 8, y = r * 16 + 8, up = same(c, r - 1) ? 0 : 5, keep = LAST[id].slice(0, n);
  g.save(); g.beginPath();
  ringOf(g, gap.map(p => [p[0], p[1] - (p[1] < y - 3 ? up : 0)])); g.clip();
  const many = cracksOf(wear), s = (c * 31 + r * 17) % 40;
  lumpOf(id, s).forEach((p, i) => { if (keep.includes(i)) many ? pourWorn(g, p, x + dx, y, many, n === 1, s * 7 + i, dark, `${id} ${s} ${i}`) : pour(g, p, x + dx, y); });
  g.restore();
}
/* 오른쪽이나 아래 칸과 이어 주는 작은 조각. gaps는 두 칸의 틈이고, 그 밖으로 나가면 자른다 */
function drawJoint(g, id, c, r, down, gaps) {
  const p = down ? across(c, r + 1) : along(c + 1, r), s = (c * 7 + r * 13 + (down ? 5 : 0)) % 20;
  g.save(); g.beginPath(); for (const q of gaps) ringOf(g, q); g.clip();
  pour(g, once(`${id} bit ${s}`, () => GEMS[id].bit(s, GEMS[id].cols)), p[0], p[1] + (down ? 0 : 1.4)); g.restore();
}
/* idAt(c, r)는 그 칸의 광물 이름이나 빈 값이다. cells의 칸들만 그린다. left(c, r)는 남은 덩어리 수(0이면 틈만), wear(c, r)는 캔 정도(0~1), sway(c, r)는 옆으로 흔들린 거리, face(c, r)는 벽 앞면이 보이는 칸인가 */
function drawVeins(g, cells, idAt, th, { holes = true, left = () => 9, wear = () => 0, sway = () => 0, joint = () => true, face = () => false } = {}) {
  const list = cells.map(([c, r]) => { const id = idAt(c, r), same = (a, b) => idAt(a, b) === id; return { c, r, id, same, gap: gapOf(c, r, same) }; });
  if (holes) { drawGaps(g, list.map(o => o.gap), th); for (const o of list) if (face(o.c, o.r)) drawVeinFace(g, o.id, o.c, o.r, th); }
  for (const o of list) { const n = left(o.c, o.r); if (n) drawLump(g, o.id, o.c, o.r, o.gap, o.same, n, sway(o.c, o.r), wear(o.c, o.r), th.face); }
  for (const { c, r, id, same } of list) for (const [a, b, down] of [[c, r, 0], [c, r, 1], [c - 1, r, 0], [c, r - 1, 1]]) if (same(a, b) && same(down ? a : a + 1, down ? b + 1 : b) && joint(a, b, down)) drawJoint(g, id, a, b, down, [gapOf(a, b, same), gapOf(down ? a : a + 1, down ? b + 1 : b, same)]);
}

/* ---------- 단추 그림(가운데가 (0,0), 크기는 -10~10) ---------- */
const ICONS = {
  prev: [[-7, 0, 5, -9, 4, 0, 5.4, 9]], next: [[7, 0, -5, -9, -4, 0, -5.4, 9]],
  pause: [[-7, -8.4, -1.8, -8, -2, 8.2, -7.2, 8]  , [2, -8, 7.2, -8.4, 7, 8.4, 1.8, 8]],
  skip: [[-9.6, -7.8, -1, 0, -9.4, 7.8], [-1.6, -7.6, 6.8, 0, -1.4, 7.8], [6.8, -8, 9.8, -8, 9.6, 8, 7, 8]],
  loud: [[-9, -3.4, -4.6, -3.6, 1, -8.6, 1.2, 8.8, -4.6, 3.6, -9, 3.4], strip([4, -4.4, 5.6, 0, 4, 4.6], 1.9), strip([7, -7.6, 9.4, 0, 7, 7.8], 1.9)],
  still: [[-9, -3.4, -4.6, -3.6, 1, -8.6, 1.2, 8.8, -4.6, 3.6, -9, 3.4], strip([3.6, -3.4, 9.6, 3.6], 2), strip([9.4, -3.6, 3.8, 3.4], 2)],
  tune: [blob(-5.4, 6.2, 3.7, 8, 0.2), blob(5.6, 4.4, 3.7, 8, 0.2), [-4, -6.8, 9.3, -9.4, 9.3, -4.6, -4, -2], [-4, -6, -1.7, -6, -1.7, 6.2, -4, 6.2], [7, -8, 9.3, -8, 9.3, 4.4, 7, 4.4]],
  hush: [blob(-5.6, 5.8, 3.8, 8, 0.2), [-4.2, -9, -1.8, -9, -1.8, 6, -4.2, 6], [-3, -9, 3.4, -5.6, 3.4, -2, -3, -5], strip([3.4, 1, 9.4, 8], 2), strip([9.2, 0.8, 3.6, 8.2], 2)],
  add: [[-2.4, -9.2, 2.4, -9.2, 2.4, -2.4, 9.2, -2.4, 9.2, 2.4, 2.4, 2.4, 2.4, 9.2, -2.4, 9.2, -2.4, 2.4, -9.2, 2.4, -9.2, -2.4, -2.4, -2.4]],
  help: [strip([-5, -4.4, -3.6, -7.6, 0, -8.8, 3.8, -7.4, 4.8, -4, 2.8, -1.2, 0.2, 0.6, 0, 3.4], 3.2), [-1.9, 5.6, 1.9, 5.6, 1.9, 9.2, -1.9, 9.2]],
  close: [strip([-7, -7.2, 7.2, 7], 3.4), strip([7.2, -7, -7, 7.2], 3.4)],
  check: [[-9, 0.4, -5.6, -3, -2, 1.2, 6.2, -7.8, 9.2, -4.6, -1.8, 7.6]],
  lock: [[-7, -1.6, 7, -1.8, 6.6, 8.6, -6.6, 8.4], strip([-4.4, -1, -4.6, -5.6, -2, -8.6, 2.2, -8.6, 4.6, -5.6, 4.4, -1], 2.2)],
  deep: [[-9.8, -9.6, 9.8, -9.8, 9.8, -7, -9.8, -7], [-9.8, 7, 9.8, 7, 9.6, 9.8, -9.6, 9.6], [-9.8, -8, -7, -8, -7, 8, -9.8, 8], [7, -8, 9.8, -8, 9.8, 8, 7, 8], [-4.6, -4.4, 4.6, -4.6, 4.6, -2.2, -4.6, -2.2], [-4.6, 2.4, 4.6, 2.4, 4.6, 4.6, -4.6, 4.8], [-4.6, -3, -2.2, -3, -2.2, 3, -4.6, 3], [2.2, -3, 4.6, -3, 4.6, 3, 2.2, 3]],
  letter: [[-9.4, -7, 9.4, -7.2, 0, 1.4], [-9.8, -4.2, -0.2, 4.6, 0.2, 4.6, 9.8, -4.4, 9.6, 7.6, -9.6, 7.8]],
  box: [[-9.6, -1.4, 9.6, -1.6, 9, 8.6, -9, 8.4], [-9.8, -3, -5.4, -3, -5.4, -4.6, 5.4, -4.8, 5.4, -3, 9.8, -3, 9.8, -1.8, -9.8, -1.6], strip([-3.6, -4.4, -3.2, -8.4, 3.4, -8.6, 3.6, -4.4], 1.9)],
  mine: [[-9.8, 8.6, -8.4, -1.6, -4.4, -7.6, 4.6, -7.8, 8.6, -1.6, 9.8, 8.6, 5.4, 8.6, 5, 0.2, 2.6, -3.2, -2.6, -3, -5, 0.4, -5.4, 8.6]],
  pick: [[-1.5, -4, 1.5, -4, 1.5, 9.4, -1.5, 9.4], [-9.8, 0.4, -7.2, -4.8, -2, -7.8, 2, -7.8, 7.2, -4.8, 9.8, 0.4, 5, -2.6, 0, -3.6, -5, -2.6]],
  blade: [[-8.6, 9.6, -9.6, 8.6, -5.4, 3.6, -7.8, 1.2, -5.8, -0.8, -3.2, 1.6, 6, -8.4, 9.6, -9.6, 8.4, -6, -1.6, 3.2, 0.8, 5.8, -1.2, 7.8, -3.6, 5.4]],
  heart: [[0, 9, -8.8, 0.6, -9.4, -4, -6.8, -7.8, -2.8, -7.8, 0, -4.8, 2.8, -7.8, 6.8, -7.8, 9.4, -4, 8.8, 0.6]],
  again: [strip([4.6, -6.6, -1, -7.8, -6.4, -4.4, -7.8, 1.4, -4.6, 6.6, 1.4, 7.8, 6.6, 4.6], 3), [2.2, -9.8, 9.4, -6, 3, -1.4]],
  out: [[-9.2, -9, 0.4, -9, 0.4, -6.2, -6.4, -6.2, -6.4, 6.2, 0.4, 6.2, 0.4, 9, -9.2, 9], [-3, -1.8, 2.6, -1.8, 2.6, -5.8, 9.6, 0, 2.6, 5.8, 2.6, 1.8, -3, 1.8]],
  go: [[-6.4, -9, 8.8, 0, -6.4, 9]],
  up: [[0, -9.2, 8.4, 0, 3.4, 0, 3.4, 8.8, -3.4, 8.8, -3.4, 0, -8.4, 0]],
  down: [[0, 9.2, -8.4, 0, -3.4, 0, -3.4, -8.8, 3.4, -8.8, 3.4, 0, 8.4, 0]],
  swap: [[-9.4, -6.6, 2.6, -6.6, 2.6, -9.8, 9.4, -5, 2.6, -0.4, 2.6, -3.4, -9.4, -3.4], [9.4, 3.4, -2.6, 3.4, -2.6, 0.4, -9.4, 5, -2.6, 9.8, -2.6, 6.6, 9.4, 6.6]],
  minus: [block(-9.2, -2.6, 9.2, 2.6, 0.6)],
  /* 메뉴 줄: 모드, 겨루기, 가게 */
  grid: [block(-9.4, -9.4, -1.2, -1.2, 1), block(1.2, -9.4, 9.4, -1.2, 1), block(-9.4, 1.2, -1.2, 9.4, 1), block(1.2, 1.2, 9.4, 9.4, 1)],
  cross: [[-8.6, 9.6, -9.6, 8.6, -5.4, 3.6, -7.8, 1.2, -5.8, -0.8, -3.2, 1.6, 6, -8.4, 9.6, -9.6, 8.4, -6, -1.6, 3.2, 0.8, 5.8, -1.2, 7.8, -3.6, 5.4], [8.6, 9.6, 9.6, 8.6, 5.4, 3.6, 7.8, 1.2, 5.8, -0.8, 3.2, 1.6, -6, -8.4, -9.6, -9.6, -8.4, -6, 1.6, 3.2, -0.8, 5.8, 1.2, 7.8, 3.6, 5.4]],
  stall: [[-9.6, -3.4, -7, -9, 7, -9, 9.6, -3.4, 9.6, -1, 6.4, 1, 3.2, -1, 0, 1, -3.2, -1, -6.4, 1, -9.6, -1], [-7.8, 2.6, -5.2, 2.6, -5.2, 6.6, 0.6, 6.6, 0.6, 2.6, 3, 2.6, 3, 9.2, -7.8, 9.2], [4.6, 2.6, 7.8, 2.6, 7.8, 9.2, 4.6, 9.2]],
};
/* 엽전 */
function drawCoin(g) { cut(g, blob(0, 0, 9.6, 11, 0.1), '#8a5200'); cut(g, blob(-0.5, -0.7, 7.8, 10, 0.3), '#ffdc6e'); cut(g, [-2.8, -3, 2.8, -2.8, 2.6, 2.8, -2.8, 2.6], '#8a5200'); }

/* ---------- 새벽빛 ----------
   날이 새기 직전에 천장 틈으로 새어 들고, 시간이 다 되면 쏟아져 들어온다. 톱니 난 날처럼 생겼다 */
/* 앞날 하나. lift만큼 앞으로 나와 있고 amp만큼 들쭉날쭉하다 */
const ledge = (o, lift, amp, step, n) => {
  const p = [];
  for (let k = 0, x = o.from; x <= o.to + step; k++, x += step) p.push(x, o.at + lift + ((k % 2 ? 1 : -0.4) + (spot(k, n, 200) - 0.5) * 0.8) * amp + Math.sin(o.t * 5 + k * 2.3 + n) * amp * 0.2);
  return p;
};
/* 천장이 갈라지며 새어 드는 빛줄기 다섯. 2초마다 하나씩 늘고 점점 길어진다.
   q 샌 정도(0~1), x와 w 화면의 왼쪽 끝과 너비, top 천장의 높이, h 천장에서 바닥까지, t 시각 */
const LEAKS = [[0.16, 10], [0.7, 13], [0.43, 8], [0.88, 11], [-0.06, 14]];
function drawLeak(g, q, x, w, top, h, t) {
  LEAKS.forEach(([a, s], i) => {
    const on = Math.min(1, (q * 10 - i * 2) / 0.35); if (on <= 0) return;
    const u = x + a * w, len = h * (0.34 + q * 0.6) * on, lean = len * 0.3, wide = s * (0.8 + q * 0.7);
    g.globalAlpha = 0.36 + Math.sin(t * 3 + i * 2) * 0.05 + (1 - on) * 0.4; cut(g, [u, top, u + s, top, u + wide * 1.5 + lean, top + len, u + wide * 0.9 + lean, top + len + 7, u + wide * 0.2 + lean, top + len], '#fff3c4');
    g.globalAlpha = 1; cut(g, [u - 2, top - 1, u + s * 0.2, top + 2.6, u + s * 0.45, top + 1.6, u + s * 0.7, top + 4.4, u + s + 2.4, top - 1], '#ffffff');
  });
  g.globalAlpha = 1;
}
/* o: at 앞날의 높이, from과 to 왼쪽과 오른쪽 끝, top 화면 맨 위, wide 앞날 앞의 금빛 띠, t 시각 */
function drawLight(g, o) {
  const fill = (p, col, alpha) => { g.globalAlpha = alpha; cut(g, [o.from - 9, o.top, ...p, o.to + 20, o.top], col); };
  fill(ledge(o, o.wide, 3, 13, 1), GOLD, 0.34);
  /* 앞날에서 뻗는 빛줄기 */
  for (let k = 0, v = o.from; v <= o.to; k++, v += 12) {
    const x = v + (spot(k, 3, 201) - 0.5) * 9, l = o.wide * (0.5 + spot(k, 4, 202) * 0.6 + Math.sin(o.t * 3.4 + k * 1.9) * 0.16), w = 2.4 + spot(k, 5, 203) * 3;
    g.globalAlpha = 0.5; cut(g, [x - w, o.at - 3, x, o.at + l, x + w, o.at - 3], '#ffe9a6');
  }
  fill(ledge(o, 0.6, 2.8, 8.5, 2), '#ffffff', 1);
  fill(ledge(o, -2.4, 2.8, 8.5, 2), '#ffeeb8', 1);
  fill(ledge(o, -15, 5, 15, 6), '#fff6db', 1);
  g.globalAlpha = 1;
}
/* 네 갈래 반짝임 */
const drawGlint = (g, x, y, r, col = PAPER) => cut(g, [0, -r, r * 0.2, -r * 0.2, r, 0, r * 0.2, r * 0.2, 0, r, -r * 0.2, r * 0.2, -r, 0, -r * 0.2, -r * 0.2], col, x, y);

/* 누르는 손. 손가락 끝이 (0,0)이다 */
const HAND = [-2.5, 0.4, 0, -1.4, 2.5, 0.4, 2.7, 8.6, 5.6, 8, 6.2, 10, 9, 9.4, 9.6, 11.4, 12.2, 11, 12.6, 17.4, 10.4, 23, -1.8, 23, -7.6, 15, -5.8, 12.4, -2.5, 14.6];
function drawHand(g, x, y, k) {
  cut(g, HAND, 'rgba(5,8,16,.5)', x + 2 * k, y + 1.8 * k, k); cut(g, HAND, PAPER, x, y, k);
  cut(g, [6, 11, 12.4, 12, 12.6, 17.4, 10.4, 23, 4, 23, 7.4, 17], '#dcc9a2', x, y, k);
  cut(g, block(-3, 21.6, 11.6, 26, 0.8), '#c2233f', x, y, k);
}

/* ---------- 카드 그림 ----------
   스킬을 쓰면 어떻게 되는지 연장 둘레에 그린다. 발끝이 (0,0)이고 가로 -22~22, 세로 -34~8이 보인다.
   tilt 몸을 기울인 정도, dx 몸이 비켜선 거리, back 뒤에 놓이는 것, front 앞에 놓이는 것 */
const FOE = { col: INK, lit: '#434951', deep: '#08090a' }, COLD = { col: '#3f8fb3', lit: '#a9e2f2', deep: '#1f5f7d', eye: '#eafcff' };
const gemAt = (g, id, x, y, k = 1) => { g.save(); g.translate(x, y); g.scale(k, k); drawGem(g, id); g.restore(); };
const bugAt = (g, id, x, y, k, turn, ink = FOE) => { g.save(); g.translate(x, y); g.scale(k, k); drawBug(g, id, { ...ink, turn, run: 0.2, bite: 0.8 }); g.restore(); };
const gusts = (g, list, col = PAPER) => { for (const [x0, y0, x1, y1, w] of list) cut(g, nick(x0, y0, x1, y1, w), col); };
/* 둥글게 퍼지는 소리 */
const wave = (g, x, y, r, w, from, to, col) => { const p = [], q = []; for (let i = 0; i <= 9; i++) { const a = from + (to - from) * i / 9, v = w * Math.sin(i / 9 * Math.PI) / 2; p.push(x + Math.cos(a) * (r + v), y + Math.sin(a) * (r + v)); q.unshift(x + Math.cos(a) * (r - v), y + Math.sin(a) * (r - v)); } cut(g, [...p, ...q], col); };
/* 얼음덩이. r은 반지름 */
const iceBack = r => [-r, r * 0.5, -r * 0.94, -r * 0.7, -r * 0.3, -r * 1.12, r * 0.6, -r, r, -r * 0.42, r * 0.94, r * 0.6, r * 0.2, r * 0.86, -r * 0.6, r * 0.8], iceTop = r => [-r * 0.94, -r * 0.7, -r * 0.3, -r * 1.12, r * 0.6, -r, 0, -r * 0.62];
function drawIce(g, x, y, r) {
  g.globalAlpha = 0.5; cut(g, iceBack(r), '#bfeaf6', x, y); g.globalAlpha = 0.85; cut(g, iceTop(r), '#f2fdff', x, y); g.globalAlpha = 1;
  cut(g, nick(-r * 0.7, r * 0.2, -r * 0.5, -r * 0.44, 1.6), '#f2fdff', x, y);
}
/* 두 동강 난 몬스터. gap은 벌어진 거리, s는 drawBug와 같다. 오른쪽 위로 비스듬히 갈라진다 */
function drawSplit(g, id, s, gap) {
  for (const m of [-1, 1]) { g.save(); g.translate(m * gap * 0.62, m * gap * 0.78); g.beginPath(); shape(g, m > 0 ? [-40, 32, 40, -32, 60, 60, -60, 60] : [-40, 32, 40, -32, 20, -70, -60, -60], 0, 0); g.clip(); drawBug(g, id, s); g.restore(); }
}
/* 물음표. 몬스터가 아무도 못 찾을 때 머리 위에 뜬다 */
const ASK = [strip([-2.4, -3, -1.6, -5, 1.4, -5, 2.4, -3.2, 1.6, -1.6, 0, -0.6, 0, 1.2], 1.7), blob(0, 3.3, 1.1, 6)];
/* 감춰진 연장. 테두리만 끊긴 줄로 남는다. 한 번 그려 두고 다시 쓴다 */
const VEIL = { q: 5, w: 64, h: 60, x: 32, y: 52 };
function drawVeil(g, id, form) {
  const { q, w, h, x, y } = VEIL, cv = once(`veil ${id} ${form}`, () => {
    const c = document.createElement('canvas'), v = c.getContext('2d'), list = wholeOf(id, { form }); c.width = w * q; c.height = h * q;
    v.scale(q, q); v.translate(x, y); v.lineJoin = 'round';
    for (const [col, wide, o] of [['rgba(23,25,28,.55)', 2, 0.7], [PAPER, 1.7, 0]]) { v.strokeStyle = col; v.lineWidth = wide; v.setLineDash([3, 1.7]); for (const p of list) { trace(v, p, o, o); v.stroke(); } }
    v.globalCompositeOperation = 'destination-out'; shapes(v, list); v.fill();
    return c;
  });
  g.drawImage(cv, -x, -y, w, h);
}
/* 바위에 갇힌 연장. (0,0)은 굴 입구의 아래쪽 가운데. rate 앞을 막은 돌이 남은 정도, s 연장의 상태, tell 부르르 떠는 정도 */
const HOLE = [-10.4, 1, -11.6, -7, -10.6, -17, -7, -23, -0.6, -25.6, 6.4, -23.6, 10.4, -17.6, 11.4, -7.4, 10.4, 1.2];
const RUBBLE = [[-12.4, 4, 9.4, 9.6], [-3.6, 5, 8.4, 7.4], [3.8, 4.2, 9, 10.4]];
function drawCage(g, id, s, th, rate, tell = 0) {
  cut(g, HOLE, mix(th.rock, th.edge, 0.7), 0.5, 1); cut(g, HOLE, th.face); cut(g, [-9.2, 1, -10, -7, -9, -16, -5.8, -21.4, -0.4, -23.8, 2, -23.2, -3, -19, -6, -8, -6.4, 1], INK);
  g.save(); trace(g, HOLE); g.clip(); g.translate(tell, 0.6); g.scale(0.78, 0.78); drawTool(g, id, s); g.restore();
  /* 캘수록 돌이 하나씩 떨어져 나간다 */
  RUBBLE.forEach(([x, y, w, h], i) => {
    if (rate <= [0.34, 0.01, 0.67][i]) return;
    const p = [x, y, x + 1, y - h * 0.7, x + w * 0.36, y - h, x + w * 0.8, y - h * 0.86, x + w, y - h * 0.3, x + w * 0.94, y];
    cut(g, p, 'rgba(20,18,10,.3)', 1.6, 1); cut(g, p, mix(th.rock, th.face, 0.36));
    cut(g, [x + 1, y - h * 0.7, x + w * 0.36, y - h, x + w * 0.8, y - h * 0.86, x + w * 0.56, y - h * 0.5, x + w * 0.2, y - h * 0.44], mix(th.rock, th.edge, 0.34));
    if (rate < 1) cut(g, nick(x + w * 0.3, y - h * 0.8, x + w * 0.55, y - h * 0.12, 0.9), INK);
  });
}
const HEART = [0, 6, -5.8, 0.6, -6.2, -2.8, -4.4, -5.2, -1.8, -5.2, 0, -3.2, 1.8, -5.2, 4.4, -5.2, 6.2, -2.8, 5.8, 0.6];
const ZED = [-3, -3.2, 3, -3.2, 3, -1.6, -0.6, 1.8, 3, 1.8, 3, 3.4, -3, 3.4, -3, 1.8, 0.6, -1.6, -3, -1.6];
const ACTS = {
  miner: { tilt: 0.42, dx: -7, front(g) { gemAt(g, 'copper', 13, -3, 1.15); gusts(g, [[-4, -31, 12, -21, 3.4], [2, -34, 19, -20, 2.6], [-9, -27, 5, -20, 2.4]]); drawGlint(g, 8, -11, 5.4, GOLD); drawGlint(g, 8, -11, 3, PAPER); } },
  sword: { tilt: 0, dx: 0, back(g, s) { bugAt(g, 'spider', -14.6, -28, 0.8, 0.7); for (const [a, col] of [[0.2, PAPER], [2.3, s.lit], [4.4, PAPER]]) { const p = [], q = []; for (let j = 0; j <= 7; j++) { const b = a + j * 0.2; p.push(Math.cos(b) * 20, -13 + Math.sin(b) * 17); q.unshift(Math.cos(b) * (20 - j * 0.9), -13 + Math.sin(b) * (17 - j * 0.8)); } cut(g, [...p, ...q], col); } }, front(g) { bugAt(g, 'spider', 14.6, 1.6, 0.8, 3.6); bugAt(g, 'bat', -15, 0, 0.72, 0); } },
  shield: { tilt: 0, dx: 0, back(g) { for (const [r, w, col] of [[21.5, 3.4, PAPER], [16.6, 2.8, GOLD]]) for (const m of [0, 1]) wave(g, 0, -12, r, w, (m ? Math.PI : 0) - 0.85, (m ? Math.PI : 0) + 0.85, col); }, front(g) { bugAt(g, 'spider', -16.4, 1.4, 0.76, -0.5); bugAt(g, 'spider', 16.6, 1.6, 0.76, 3.7); bugAt(g, 'bat', 0, -30, 0.72, 0); } },
  mage: { tilt: -0.2, dx: -8, front(g) { bugAt(g, 'spider', 13, -2, 0.92, 2.7, COLD); drawIce(g, 13, -4.6, 9.6); gusts(g, [[-2, -29, 19, -23, 3], [1, -23, 21, -16, 2.6], [-1, -34, 15, -31, 2.2]]); } },
  clock: { tilt: -0.1, dx: -9, front(g) { g.save(); g.translate(10, 6); g.scale(0.94, 0.94); drawCock(g, 0, PAPER, '#d8c9a2'); g.restore(); cut(g, ZED, INK, 9, -27, 0.95); cut(g, ZED, INK, 17, -31.4, 0.62); } },
  healer: { tilt: 0.36, dx: -6, front(g) { cut(g, [8, -13.4, 11, -13.6, 14.6, -7, 15.4, 1, 11.4, 1, 11, -6], '#c8813a'); cut(g, [9.6, -13, 11, -13, 13.4, -7, 13.8, 0, 12.6, 0, 12, -6], '#e8b06a'); cut(g, HEART, INK, 13.4, 1.4, 1.2); cut(g, HEART, RED, 13, 0.8, 1.05); cut(g, HEART, '#ff9a86', 11.4, -0.8, 0.34); gusts(g, [[-13, -27, -11, -34, 2.2], [-6, -29, -5, -36, 2.2]]); } },
  bomber: { tilt: 0.16, dx: 0, back(g) { [[21, '#17191c'], [18.4, '#e0481e'], [13.6, GOLD]].forEach(([R, col], n) => { const p = []; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + n * 0.2, l = R * (i % 2 ? 0.7 : 1.06) * WOB[(i * 5 + n) % 12]; p.push(Math.cos(a) * l, -13 + Math.sin(a) * l * 0.92); } cut(g, p, col); }); }, front() {} },
  archer: { tilt: -0.1, dx: -9, front(g) { bugAt(g, 'spider', 11.6, 1.6, 0.9, 2.8); for (const [x, y] of [[9, -26], [17.4, -19], [10.6, -11]]) { cut(g, nick(x, y, x - 1.6, y - 11, 3), 'rgba(255,246,224,.75)'); cut(g, blob(x + 0.6, y + 0.8, 3.8, 7), '#1b2f28'); cut(g, blob(x, y, 3.8, 7), '#8f9a97'); cut(g, blob(x - 0.8, y - 1, 2.4, 6), PAPER); } } },
  mole: { tilt: 0.5, dx: -7, back(g) { cut(g, blob(10, 0, 11, 10, 0.2, 0.5), '#e9d9ab'); cut(g, blob(10.6, 0.8, 9, 9, 0.2, 0.46), INK); }, front(g) { gemAt(g, 'diamond', 11, -10, 1.3); gusts(g, [[4, -1, 1, -8, 2], [17, -1, 20, -9, 2]], '#cbb98a'); drawGlint(g, 16.5, -18, 4, PAPER); } },
  snips: { tilt: 0.12, dx: -9, front(g) { g.save(); g.translate(13.6, -4.6); g.scale(0.9, 0.9); drawSplit(g, 'beetle', { ...FOE, turn: 2.75, run: 0.2, bite: 0.8 }, 3.6); g.restore(); cut(g, nick(-4, 6, 24, -17, 2.6), PAPER); for (const [x, y, r] of [[4, -18, 1.3], [20, 4, 1.4], [18, -20, 1]]) cut(g, blob(x, y, r, 5), INK); } },
  hat: { tilt: 0, dx: -6, back(g) { for (const [x, y, id] of [[-13, -9, 'sword'], [9, -11, 'miner']]) { g.save(); g.translate(x, y); g.scale(0.78, 0.78); drawVeil(g, id, 0); g.restore(); } }, front(g) { bugAt(g, 'spider', 13.6, 1.4, 0.84, 2.9); for (const p of ASK) cut(g, p, INK, 16, -14, 1.3); } },
  club: { tilt: 0.42, dx: -9, front(g) { gemAt(g, 'gold', 14, -1, 1.2); gemAt(g, 'gold', 17.4, -15.4, 0.82); gemAt(g, 'gold', 2.6, 3.4, 0.7); drawGlint(g, 9, -12.6, 5.4, GOLD); drawGlint(g, 9, -12.6, 3, PAPER); drawGlint(g, 19, -26, 3.2, PAPER); } },
  mill: { tilt: 0.28, dx: 3, back(g) { gusts(g, [[-5, -27, -21, -25, 2.8], [-9, -18, -22, -16.6, 2.4]], PAPER); }, front(g) { g.save(); g.translate(-12.6, 2.6); g.scale(1, 0.42); drawBug(g, 'spider', { ...FOE, turn: 0.4, run: 0.4, bite: 0 }); g.restore(); bugAt(g, 'spider', 18.6, 0.4, 0.62, 0.2); } },
  gong: { tilt: 0, dx: -7, back(g) { for (const [r, w, col] of [[21, 3.2, GOLD], [27, 3, PAPER]]) wave(g, -7, -13, r, w, -0.7, 0.62, col); }, front(g) { drawFire(g, 13, -3.4, 0.98, 1.2); drawFire(g, 17.6, -19, 0.78, 2.1); } },
  broom: { tilt: 0.26, dx: -9, front(g) { for (const [r, w, col] of [[23, 5, PAPER], [17, 3.4, '#cbb98a']]) wave(g, -8, -6, r, w, -0.62, 0.5, col); bugAt(g, 'spider', 15.6, -24, 0.68, 0.6); bugAt(g, 'spider', 17.6, -4, 0.62, 2.2); for (const [x, y, r] of [[9, 4, 1.6], [16, 5, 1.2], [8, -21, 1.2]]) cut(g, blob(x, y, r, 5), '#a4956a'); } },
  robot: { tilt: 0, dx: -7, back(g) { for (const [y, l] of [[-24, 13], [-17, 17], [-10, 13]]) cut(g, nick(-6, y, -6 - l, y, 2.6), PAPER); cut(g, [8, -27, 24, -30, 24, 8, 8, 5, 11, -3, 7, -8, 12, -17, 8, -21], '#2c4439'); cut(g, [10, -24, 24, -26, 24, -18, 12, -18], '#5d7d6b'); }, front(g) { for (const [x, y, r] of [[11, -26, 2.4], [15, -9, 2], [10, -5, 1.6], [17, -22, 1.8]]) cut(g, blob(x, y, r, 6), '#8aa88c'); drawGlint(g, 9.4, -13.4, 5, GOLD); drawGlint(g, 9.4, -13.4, 2.6, PAPER); } },
};
