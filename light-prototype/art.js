/* 빛 피하기 광산의 그림. 그림 파일은 하나도 없고 전부 여기 있는 점들을 이어서 그린다.

   그림 규칙
   1. 연장이 곧 캐릭터다. 눈 하나, 다리 하나, 색 하나(역할 색).
   2. 몬스터는 밤벌레 하나다. 밤톨 머리에 눈 둘, 마디진 몸이고, 연장에는 없는 밤빛 갈색으로만 그린다. 왕은 밤송이를 쓴다.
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
};
for (const list of [TOOLS, GROWN]) for (const k in list) for (const w of ['body', 'edge', 'more']) if (list[k][w]) list[k][w] = list[k][w].map(wind);
const eyeOf = (id, form = 0) => form > 1 && GROWN[id].eye || TOOLS[id].eye;
/* 상태에 맞는 몸과 홈 */
const bodyOf = (id, s = {}) => {
  const a = s.form > 1 ? { ...TOOLS[id], ...GROWN[id] } : TOOLS[id], v = a.live ? a.live(s, s.form > 1 ? GROWN[id] : {}) : {};
  return [v.body ? [...a.body, ...v.body.map(wind)] : a.body, v.cuts ? [...a.cuts, ...v.cuts] : a.cuts];
};
const EYE = blob(0, 0, 1, 9, 0.2), PUPIL = blob(0, 0, 1, 7, 0.6);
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
  cut(g, PUPIL, s.iris || INK, x + lx, y + ly, r * 0.55);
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
  if (s.form > 2) {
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
    const c = s.form > 2 ? GILT : STEEL, list = s.form > 2 ? [...o.edge, ...o.more] : o.edge;
    if (id === 'mage') { const [n, wide, long, short] = o.ribs; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n * 2 - 1) * wide, r = i % 2 ? short : long, X = Math.cos(a), Y = Math.sin(a); list.push(wind([X * (r - 4.6) - Y * 0.9, -4 + Y * (r - 4.6) + X * 0.9, X * (r - 2) - Y * 1.9, -4 + Y * (r - 2) + X * 1.9, X * (r + 2.6), -4 + Y * (r + 2.6), X * (r - 2) + Y * 1.9, -4 + Y * (r - 2) - X * 1.9, X * (r - 4.6) + Y * 0.9, -4 + Y * (r - 4.6) - X * 0.9])); } }
    shapes(g, list, -0.5 * k, -0.9); g.fillStyle = dye(c[0]); g.fill();
    shapes(g, list); g.fillStyle = dye(c[1]); g.fill();
    g.save(); g.clip(); cut(g, half, dye(c[2])); g.restore();
  }
  const b = block(x - w, y - 1.5, x + w, y + 1.5, 0.5);
  cut(g, b, dye(o.sash)); cut(g, block(x + (k > 0 ? w * 0.2 : -w), y - 1.5, x + (k > 0 ? w : -w * 0.2), y + 1.5, 0.4), dye(mix(o.sash, s.dark, 0.34)));
  cut(g, blob(x - w * 0.9, y + 0.2, 1.7, 6), dye(o.sash));
}
/* 연장 하나. s는 inks()에 눈 상태를 더한 것이다. form은 자란 모습(0~3)이고, flip이면 뒤집어 그리는 중이므로 어두운 면을 반대로 둔다.
   still이면 도깨비가 떠난 그냥 연장이라 눈이 없다 */
function drawTool(g, id, s) {
  const [body, cuts] = bodyOf(id, s), k = s.flip ? -1 : 1, dye = c => s.q ? mix(c, s.to, s.q) : c;
  if (s.form) drawBack(g, id, s, dye);
  shapes(g, body, -0.5 * k, -1.1); g.fillStyle = s.lit; g.fill();
  shapes(g, body); g.fillStyle = s.col; g.fill();
  g.save(); g.clip();
  cut(g, [3.4 * k, -30, 30 * k, -30, 30 * k, 4, -1.4 * k, 4], s.shade);
  g.restore();
  if (s.form) drawTrim(g, id, s, dye);
  for (const p of cuts) cut(g, p, s.deep);
  if (s.form > 2 && !s.still) { const [x, y, r] = eyeOf(id, 3); cut(g, EYE, dye(GILT[2]), x + 0.3, y + 0.3, r * 1.46); cut(g, EYE, dye(GILT[1]), x, y, r * 1.4); }
  if (!s.still) drawEye(g, ...eyeOf(id, s.form), s);
}
/* 발이 닿는 자리. 가장 짙어서 떠 보이지 않게 붙잡아 준다 */
const TREAD = blob(0.4, -0.2, 4.4, 8, 0.2, 0.4);
/* 땅에 누운 그림자 */
function castTool(g, id, s, col) {
  g.save(); g.transform(1, 0, -SUN[0], -SUN[1], 0, 0);
  if (s.tilt) g.rotate(s.tilt);
  if (s.flip) g.scale(-1, 1);
  shapes(g, bodyOf(id, s)[0]); g.fillStyle = col; g.fill();
  g.restore();
}
/* 그림이 차지하는 자리 [왼쪽, 위, 오른쪽, 아래] */
const roomOf = (id, form = 0) => {
  const all = bodyOf(id, { form })[0].flat(), xs = all.filter((_, i) => i % 2 === 0), ys = all.filter((_, i) => i % 2);
  return [Math.min(...xs), Math.min(...ys) - 1.5, Math.max(...xs), Math.max(...ys)];
};
/* 왕관과 상모까지 넣은 맨 꼭대기. 그리는 시늉만 해서 가장 높은 점을 찾는다. 작은 그림에서 머리가 잘리지 않게 한다 */
const headOf = (id, form = 0) => {
  let y = roomOf(id, form)[1], inside = 0;
  const see = (_, v) => { if (!inside) y = Math.min(y, v); }, none = () => {}, g = { beginPath: none, closePath: none, fill: none, save: none, moveTo: see, lineTo: see, clip: () => { inside = 1; }, restore: () => { inside = 0; } };
  if (form) { const s = { form, dark: INK }; drawBack(g, id, s, c => c); drawTrim(g, id, s, c => c); }
  return y;
};

/* ---------- 밤벌레 ----------
   밤을 갉아 먹는 벌레. 머리는 밤톨이고 몸은 희고 통통하다. 구멍의 가운데가 (0,0)이고 몸을 반쯤 내밀고 있다.
   s: king 왕밤벌레면 남은 힘(0~1), rise 나온 정도(0~1), open 입을 벌린 정도(0~1), fat 먹은 밤으로 배가 부른 정도(0~1), sway 몸이 휜 정도(-1~1), flip 왼쪽을 본다, dizzy 맞아서 눈이 풀렸다 */
const SQUASH = 0.74;   // 비스듬히 내려다보므로 땅에 누운 것은 세로가 줄어 보인다
const roll3 = (y, w, dx) => [dx - w, y, dx - w * 0.94, y - 2.9, dx - w * 0.5, y - 4.5, dx + w * 0.5, y - 4.6, dx + w * 0.95, y - 2.8, dx + w, y, dx + w * 0.62, y + 1.9, dx - w * 0.62, y + 1.8];
const NUT = [0, -14.4, 1.7, -11.8, 5, -9.2, 7, -5, 6.6, -1.2, 4, 1.4, -4, 1.4, -6.6, -1.2, -7, -5, -5, -9.2, -1.7, -11.8];
const grubInk = th => ({ skin: { ...inks('#f3e2b4', th), shade: mix('#c79a5c', th.face, 0.2), deep: mix('#8a6236', th.face, 0.3) }, nut: inks('#8f451f', th), belly: '#1d2f63' });
function drawGrub(g, s, c, th) {
  const k = s.flip ? -1 : 1, rise = s.rise, open = s.open || 0, fat = s.fat || 0, bend = (s.sway || 0) * 2.2, sink = (1 - rise) * 25;
  g.save();
  /* 구멍 앞 테두리 밑은 보이지 않는다 */
  g.beginPath(); g.moveTo(-26, -60); g.lineTo(26, -60); g.lineTo(26, 0); g.lineTo(6.6, 0.8); g.lineTo(3.6, 3.4); g.lineTo(-3.4, 3.3); g.lineTo(-6.4, 0.6); g.lineTo(-26, 0); g.closePath(); g.clip();
  g.translate(0, sink);
  const fold = [roll3(1.4, 6.4 + fat * 1.8, 0), roll3(-2.6, 6.7 + fat * 3, bend * 0.35), roll3(-6.4, 6 + fat * 1.8, bend * 0.8)].map(wind);
  shapes(g, fold, -0.5 * k, -1); g.fillStyle = c.skin.lit; g.fill();
  fold.forEach((p, i) => { cut(g, p, c.skin.col); g.save(); trace(g, p); g.clip(); cut(g, [2.2 * k, -30, 30 * k, -30, 30 * k, 9, -0.6 * k, 9], c.skin.shade); g.restore(); if (i) cut(g, nick(-4.4, p[1] + 1.9, 4.6, p[1] + 1.8, 0.8), c.skin.deep); });
  /* 삼킨 밤이 뱃속에 비친다 */
  if (fat > 0) { const y = -3.4, r = 2 + fat * 3; cut(g, blob(bend * 0.4, y, r, 8, 0.3, 0.86), c.belly); cut(g, blob(bend * 0.4 - r * 0.25, y - r * 0.2, r * 0.42, 6), '#3d58a8'); drawGlint(g, bend * 0.4 + r * 0.3, y + r * 0.1, r * 0.42, '#d5f8fb'); }
  /* 갈고리 손 */
  for (const m of [-1, 1]) cut(g, strip([bend + m * 5, -7.4, bend + m * (8.4 + open), -8.6 - open * 2.4, bend + m * (8.9 - open * 1.4), -5.4 - open * 3], 1.6), c.nut.shade);
  /* 밤톨 머리 */
  g.translate(bend, -11.4 - open * 1.4); g.rotate(bend * 0.05);
  if (s.king !== undefined) drawBur(g, s.king, false, th);
  cut(g, NUT, c.nut.lit, -0.6 * k, -0.9); cut(g, NUT, c.nut.col);
  g.save(); trace(g, NUT); g.clip(); cut(g, [1.8 * k, -20, 20 * k, -20, 20 * k, 4, -1.6 * k, 4], c.nut.shade); g.restore();
  if (s.king > 0.3) drawBur(g, s.king, true, th);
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
/* 왕밤벌레가 쓴 밤송이. left는 남은 힘(0~1)이고, 줄수록 가시가 부러져 나간다. front면 얼굴 양옆을 감싼 껍질을 그린다 */
function drawBur(g, left, front, th) {
  const col = mix('#8d9430', th.face, 0.12), lit = mix('#d9d06a', th.glow, 0.15), shade = mix('#5d6a22', th.face, 0.42), n = front ? 13 : 30;
  const spine = (r0, r1, from, to, k) => { const p = []; for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 0.5) / n, up = spot(i, k, 270) < left * 0.9 + 0.12 ? r1 * (0.86 + spot(i, k, 271) * 0.3) : r0 + 0.7; p.push(Math.cos(a) * r0, Math.sin(a) * r0); if (i < n) p.push(Math.cos(b) * up, Math.sin(b) * up); } return p; };
  if (!front) {
    const p = spine(8.4, 14.4, 0, Math.PI * 2, 1);
    cut(g, p, shade, 0.9, -4.6); cut(g, p, col, 0, -5.4);
    g.save(); trace(g, p, 0, -5.4); g.clip(); cut(g, [-20, -30, 6, -30, -9, 14, -20, 14], lit); g.restore();
    cut(g, spine(7.6, 11, 0.2, Math.PI * 2 + 0.2, 2), shade, 0, -5.2);
    return;
  }
  for (const m of [-1, 1]) {
    const p = spine(6.6, 10.6, m > 0 ? -0.7 : Math.PI + 0.7, m > 0 ? 1.35 : Math.PI - 1.35, 3 + m), q = [];
    for (let i = 6; i >= 0; i--) { const a = (m > 0 ? -0.7 : Math.PI + 0.7) + (m > 0 ? 1 : -1) * 2.05 * i / 6; q.push(Math.cos(a) * 5.6, Math.sin(a) * 6); }
    cut(g, [...p, ...q], m > 0 ? shade : col, 0, -5);
  }
}
/* 한 입 뜯긴 밤. 남빛 조각에 별이 하나 박혀 있다 */
const SCRAP = [-5.4, -2.6, -2.2, -5, -0.6, -3, 2.6, -5.4, 5.2, -1.4, 3.8, 1, 5, 4, 0.8, 4.6, -1.4, 2.8, -4.2, 4.2];
function drawScrap(g, x, y, k, turn) {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k);
  cut(g, SCRAP, '#8fb4ff', -0.7, -0.8); cut(g, SCRAP, '#1b2c60'); cut(g, [0.6, -5, 5.2, -1.4, 3.8, 1, 5, 4, 0.8, 4.6, -0.6, 0], '#111d43'); drawGlint(g, -0.6, -0.2, 2.6, '#fff6e0');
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
   캐는 만큼 작은 덩어리부터 떨어져 나간다 */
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
/* 노다지: 한 칸을 가득 채운 금덩이 */
GEMS.nugget = { ...GEMS.gold, icon: 3, lump: s => {
  const q = k => spot(s, k, 24), c = ['#fff2b0', '#ffd23a', '#e09a10', '#a06405'];
  return [[...chunk(0, -0.6, 7.6, 6.9, s + 3, c, 8), [nick(-5.2, -1.4, -1.2, -5.2, 1.6), '#fffbe2'], [nick(-1.6, 2.6, 2, -0.6, 1), '#fff2b0']], chunk(-5 + q(1), 5, 3.2, 2.7, s + 7, c, 6), chunk(5.2 - q(2), 4.6, 3.4, 2.9, s + 8, c, 6)];
} };
/* 달돌: 바위에 박힌 초승달 */
const MOON = (r, turn = -0.5) => {
  const p = [], put = (x, y) => p.push(x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn));
  for (let i = 0; i <= 7; i++) { const a = (55 + i / 7 * 250) * Math.PI / 180; put(Math.cos(a) * r, Math.sin(a) * r); }
  for (let i = 0; i <= 5; i++) { const a = (280.6 - i / 5 * 201.2) * Math.PI / 180; put(r * 0.42 + Math.cos(a) * r * 0.833, Math.sin(a) * r * 0.833); }
  return p;
};
GEMS.moon = { icon: 0, cols: ['#ffffff', '#f3f6ff', '#b9c9ee', '#7f93c4'], bit: (s, c) => chunk(0, 0.6, 2.6, 2.3, s, c, 6),
  lump: () => [[[blob(0, 0, 7.4, 9, 0.2), '#4a63a8'], [MOON(6.9), '#b9c9ee'], [MOON(6.9).map((v, i) => i % 2 ? v - 0.9 : v - 0.7), '#ffffff']]] };
/* 끝까지 남는 덩어리부터 적은 차례 */
const LAST = { copper: [1, 2, 0, 3], iron: [0, 1, 2], gold: [1, 0, 3, 2], diamond: [2, 1, 0, 4, 3], nugget: [0, 1, 2], moon: [0] };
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
  loud: [[-9, -3.4, -4.6, -3.6, 1, -8.6, 1.2, 8.8, -4.6, 3.6, -9, 3.4], strip([4, -4.4, 5.6, 0, 4, 4.6], 1.9), strip([7, -7.6, 9.4, 0, 7, 7.8], 1.9)],
  still: [[-9, -3.4, -4.6, -3.6, 1, -8.6, 1.2, 8.8, -4.6, 3.6, -9, 3.4], strip([3.6, -3.4, 9.6, 3.6], 2), strip([9.4, -3.6, 3.8, 3.4], 2)],
  tune: [blob(-5.4, 6.2, 3.7, 8, 0.2), blob(5.6, 4.4, 3.7, 8, 0.2), [-4, -6.8, 9.3, -9.4, 9.3, -4.6, -4, -2], [-4, -6, -1.7, -6, -1.7, 6.2, -4, 6.2], [7, -8, 9.3, -8, 9.3, 4.4, 7, 4.4]],
  hush: [blob(-5.6, 5.8, 3.8, 8, 0.2), [-4.2, -9, -1.8, -9, -1.8, 6, -4.2, 6], [-3, -9, 3.4, -5.6, 3.4, -2, -3, -5], strip([3.4, 1, 9.4, 8], 2), strip([9.2, 0.8, 3.6, 8.2], 2)],
  add: [[-2.4, -9.2, 2.4, -9.2, 2.4, -2.4, 9.2, -2.4, 9.2, 2.4, 2.4, 2.4, 2.4, 9.2, -2.4, 9.2, -2.4, 2.4, -9.2, 2.4, -9.2, -2.4, -2.4, -2.4]],
  help: [strip([-5, -4.4, -3.6, -7.6, 0, -8.8, 3.8, -7.4, 4.8, -4, 2.8, -1.2, 0.2, 0.6, 0, 3.4], 3.2), [-1.9, 5.6, 1.9, 5.6, 1.9, 9.2, -1.9, 9.2]],
  check: [[-9, 0.4, -5.6, -3, -2, 1.2, 6.2, -7.8, 9.2, -4.6, -1.8, 7.6]],
  lock: [[-7, -1.6, 7, -1.8, 6.6, 8.6, -6.6, 8.4], strip([-4.4, -1, -4.6, -5.6, -2, -8.6, 2.2, -8.6, 4.6, -5.6, 4.4, -1], 2.2)],
  box: [[-9.6, -1.4, 9.6, -1.6, 9, 8.6, -9, 8.4], [-9.8, -3, -5.4, -3, -5.4, -4.6, 5.4, -4.8, 5.4, -3, 9.8, -3, 9.8, -1.8, -9.8, -1.6], strip([-3.6, -4.4, -3.2, -8.4, 3.4, -8.6, 3.6, -4.4], 1.9)],
  mine: [[-9.8, 8.6, -8.4, -1.6, -4.4, -7.6, 4.6, -7.8, 8.6, -1.6, 9.8, 8.6, 5.4, 8.6, 5, 0.2, 2.6, -3.2, -2.6, -3, -5, 0.4, -5.4, 8.6]],
  pick: [[-1.5, -4, 1.5, -4, 1.5, 9.4, -1.5, 9.4], [-9.8, 0.4, -7.2, -4.8, -2, -7.8, 2, -7.8, 7.2, -4.8, 9.8, 0.4, 5, -2.6, 0, -3.6, -5, -2.6]],
  foot: [[-6, -9, 1.4, -9, 1.8, -1.8, 8.4, 1, 9.2, 5.2, -6.6, 5.2], [-6.8, 6.4, 9.4, 6.4, 9.2, 9, -6.6, 9]],
  sun: [blob(0, 0, 4.4, 8), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4, c = Math.cos(a), k = Math.sin(a); return [c * 5.8 - k * 1.7, k * 5.8 + c * 1.7, c * 9.8, k * 9.8, c * 5.8 + k * 1.7, k * 5.8 - c * 1.7]; })],
  flag: [[-7, -9.4, -4.6, -9.4, -4.6, 9.4, -7, 9.4], [-4.6, -8.8, 9, -4.4, -4.6, 0.4]],
  again: [strip([4.6, -6.6, -1, -7.8, -6.4, -4.4, -7.8, 1.4, -4.6, 6.6, 1.4, 7.8, 6.6, 4.6], 3), [2.2, -9.8, 9.4, -6, 3, -1.4]],
  out: [[-9.2, -9, 0.4, -9, 0.4, -6.2, -6.4, -6.2, -6.4, 6.2, 0.4, 6.2, 0.4, 9, -9.2, 9], [-3, -1.8, 2.6, -1.8, 2.6, -5.8, 9.6, 0, 2.6, 5.8, 2.6, 1.8, -3, 1.8]],
  go: [[-6.4, -9, 8.8, 0, -6.4, 9]],
  up: [[0, -9.2, 8.4, 0, 3.4, 0, 3.4, 8.8, -3.4, 8.8, -3.4, 0, -8.4, 0]],
  down: [[0, 9.2, -8.4, 0, -3.4, 0, -3.4, -8.8, 3.4, -8.8, 3.4, 0, 8.4, 0]],
  swap: [[-9.4, -6.6, 2.6, -6.6, 2.6, -9.8, 9.4, -5, 2.6, -0.4, 2.6, -3.4, -9.4, -3.4], [9.4, 3.4, -2.6, 3.4, -2.6, 0.4, -9.4, 5, -2.6, 9.8, -2.6, 6.6, 9.4, 6.6]],
  moon: [MOON(9, 2.6)],
  full: [[-9, -9, -2.4, -9, -2.4, -6, -6, -6, -6, -2.4, -9, -2.4], [9, -9, 9, -2.4, 6, -2.4, 6, -6, 2.4, -6, 2.4, -9], [9, 9, 2.4, 9, 2.4, 6, 6, 6, 6, 2.4, 9, 2.4], [-9, 9, -9, 2.4, -6, 2.4, -6, 6, -2.4, 6, -2.4, 9]],
  spot: [[-9, -1.5, -3.6, -1.1, -3.6, 1.1, -9, 1.5], [9, -1.5, 3.6, -1.1, 3.6, 1.1, 9, 1.5], [-1.5, -9, -1.1, -3.6, 1.1, -3.6, 1.5, -9], [-1.5, 9, -1.1, 3.6, 1.1, 3.6, 1.5, 9]],
};
/* 화면에서 쓰는 마우스 화살표. (0,0)이 가리키는 끝이다 */
const POINTER = [0, 0, 15.4, 12.6, 9, 13.8, 12.6, 21.2, 8.6, 23, 5.2, 15.4, 0.4, 19.6];
/* 마우스. 왼쪽 단추를 누르고 있다 */
function drawMouse(g) {
  cut(g, [-3.6, -9.6, 3.6, -9.6, 7, -6, 7.2, 4.4, 4.2, 9.4, -4.2, 9.4, -7.2, 4.4, -7, -6], INK);
  cut(g, [-3, -8, -0.8, -8, -0.8, -1.2, -5.4, -1.2, -5.4, -5.4], FIRE); cut(g, [3, -8, 0.8, -8, 0.8, -1.2, 5.4, -1.2, 5.4, -5.4], PAPER);
}
/* 엽전 */
function drawCoin(g) { cut(g, blob(0, 0, 9.6, 11, 0.1), '#8a5200'); cut(g, blob(-0.5, -0.7, 7.8, 10, 0.3), '#ffdc6e'); cut(g, [-2.8, -3, 2.8, -2.8, 2.6, 2.8, -2.8, 2.6], '#8a5200'); }

/* ---------- 새벽빛 ----------
   밤의 굴은 남빛으로 가라앉아 있고, 빛은 톱니 난 날처럼 한쪽에서 쓸고 들어온다. 앞날의 금빛 띠 안에서 캔 광물은 두 배다 */
const NIGHT = '#14213d';
const dusk = th => ({ ...th, rock: mix(th.rock, NIGHT, 0.34), edge: mix(th.edge, NIGHT, 0.34), face: mix(th.face, NIGHT, 0.4), floor: mix(th.floor, NIGHT, 0.34), shade: mix(th.shade, NIGHT, 0.42), glow: mix(th.glow, NIGHT, 0.2) });
/* 앞날 하나. lift만큼 앞으로 나와 있고 amp만큼 들쭉날쭉하다. 솥뚜껑 뒤는 그늘이라 움푹 파인다 */
const ledge = (o, lift, amp, step, n) => {
  const p = [];
  for (let k = 0, v = o.from; v <= o.to + step; k++, v += step) p.push([o.at + lift + ((k % 2 ? 1 : -0.4) + (spot(k, n, 200) - 0.5) * 0.8) * amp + (o.still ? 0 : Math.sin(o.t * 5 + k * 2.3 + n) * amp * 0.2), v]);
  for (const b of o.gnaws || []) for (const q of p) { const d = Math.abs(q[1] - b.v); if (d < b.w) q[0] += b.d * (1 - d / b.w); }
  for (const s of o.shades) {
    if (s.u > o.at + lift) continue;
    const a = s.v - s.w, b = s.v + s.w, i = p.findIndex(q => q[1] > a), j = p.findIndex(q => q[1] > b);
    p.splice(i, j - i, [o.at + lift, a], [s.u, s.v - s.w * 0.6], [s.u, s.v + s.w * 0.6], [o.at + lift, b]);
  }
  return p;
};
/* o: nx, ny 빛이 가는 쪽, at 앞날의 자리, from과 to 옆으로 그릴 범위, wide 금빛 띠의 폭, hot 띠가 타오르는 정도(0~1), shades 그늘 [{u, v, w}], t 시각, still 멈췄는가, back 앞날 뒤로 칠할 길이, gnaws 밤벌레가 뜯어 간 자리 [{v, w, d}] */
function drawLight(g, o) {
  /* 맨 뒤의 빛만 끝까지 칠하고, 앞의 세 겹은 그 앞날에 겹치는 데까지만 칠한다 */
  const hot = o.hot || 0, fill = (p, col, alpha, back = 60) => { g.globalAlpha = alpha; cut(g, [o.at - back, o.from - 9, ...p.flat(), o.at - back, o.to + 9], col); };
  g.save(); g.transform(o.nx, o.ny, -o.ny, o.nx, 0, 0);
  fill(ledge(o, o.wide, 3 + hot * 2, 13, 1), GOLD, 0.34 + hot * 0.24);
  /* 앞날에서 뻗는 빛줄기 */
  const lit = v => !o.shades.some(s => Math.abs(v - s.v) < s.w + 2 && s.u < o.at);
  for (let k = 0, v = o.from; v <= o.to; k++, v += 12) {
    const y = v + (spot(k, 3, 201) - 0.5) * 9, l = o.wide * (0.5 + spot(k, 4, 202) * 0.6 + (o.still ? 0 : Math.sin(o.t * (3.4 + hot * 5) + k * 1.9) * (0.16 + hot * 0.14))), w = 2.4 + spot(k, 5, 203) * 3 + hot * 1.4;
    if (lit(y)) { g.globalAlpha = 0.5 + hot * 0.4; cut(g, [o.at - 3, y - w, o.at + l, y, o.at - 3, y + w], '#ffe9a6'); }
  }
  fill(ledge(o, 0.6, 2.8, 8.5, 2), o.still ? FIRE : '#ffffff', 1);
  fill(ledge(o, -2.4, 2.8, 8.5, 2), '#ffeeb8', 1);
  fill(ledge(o, -15, 5, 15, 6), '#fff6db', 1, o.back || 420);
  g.restore(); g.globalAlpha = 1;
}
/* 네 갈래 반짝임 */
const drawGlint = (g, x, y, r, col = PAPER) => cut(g, [0, -r, r * 0.2, -r * 0.2, r, 0, r * 0.2, r * 0.2, 0, r, -r * 0.2, r * 0.2, -r, 0, -r * 0.2, -r * 0.2], col, x, y);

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
/* o: x, y, k 크기, need, fill 홈마다 박힌 광물, open 열린 정도(0~1), clasp 남은 걸쇠의 수, t 시각 */
function drawHatch(g, o, th) {
  const { w, h, at } = hatchOf(o.need), a = w + RIM, b = h + RIM, iron = q => mix(q, th.floor, 0.16), slide = Math.min(1, o.open) * (w + 1);
  g.save(); g.translate(o.x, o.y); if (o.k) g.scale(o.k, o.k);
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
/* 밑을 가리키는 화살표 */
const ARROW = [-3.4, -9, 3.4, -9, 3.4, -2.4, 8, -2.4, 0, 6, -8, -2.4, -3.4, -2.4];
const drawArrow = (g, x, y, k, col = GOLD) => { cut(g, ARROW, INK, x + 1.1 * k, y + 1.3 * k, k * 1.12); cut(g, ARROW, col, x, y, k); };

/* 화약통. 발끝이 (0,0)이다 */
function drawKeg(g, t = 0) {
  cut(g, [-5.6, -0.6, 5.2, -0.6, 10.4, 2.4, -0.4, 2.8], 'rgba(8,12,24,.34)');
  cut(g, block(-6, -11.4, 6, 0.8, 1.8), '#6d140d'); cut(g, block(-6, -12.4, 6, -0.6, 1.8), '#d23a26'); cut(g, block(1.6, -12.4, 6, -0.6, 1.8), '#a32518');
  for (const y of [-10.2, -3.4]) cut(g, block(-6.3, y, 6.3, y + 1.7, 0.4), INK);
  cut(g, block(-5.2, -14, 5.2, -12, 0.8), '#f0705a');
  cut(g, [0, -8, 2.2, -5.4, 1, -3.8, -1.2, -3.8, -2.2, -5.6, -0.8, -6], GOLD);
  cut(g, strip([0.6, -13.4, 2, -16.4, 5, -17.4], 1.3), PAPER);
  const q = 1 + Math.sin(t * 17) * 0.3; drawGlint(g, 5.6, -17.8, 2.6 * q, GOLD); drawGlint(g, 5.6, -17.8, 1.3 * q, PAPER);
}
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
const DAWN = ['#fff6db', '#ffeeb8', '#ffffff'];
const gemAt = (g, id, x, y, k = 1) => { g.save(); g.translate(x, y); g.scale(k, k); drawGem(g, id); g.restore(); };
const gusts = (g, list, col = PAPER) => { for (const [x0, y0, x1, y1, w] of list) cut(g, nick(x0, y0, x1, y1, w), col); };
/* 왼쪽이나 오른쪽에서 들어온 빛. x는 앞날의 자리, s가 -1이면 왼쪽을 채운다 */
const lightEdge = (g, x, s, line = DAWN[2]) => { const teeth = o => { const p = []; for (let i = 0; i <= 8; i++) p.push(x + s * o + (i % 2 ? 2.2 : -1.4), -36 + i * 5.8); return [...p, s * 40, 12, s * 40, -40]; }; cut(g, teeth(-5), 'rgba(255,197,38,.45)'); cut(g, teeth(0), line); cut(g, teeth(2.4), DAWN[1]); cut(g, teeth(9), DAWN[0]); };
const ACTS = {
  miner: { tilt: 0.42, dx: -7, front(g) { gemAt(g, 'copper', 13, -3, 1.15); gusts(g, [[-4, -31, 12, -21, 3.4], [2, -34, 19, -20, 2.6], [-9, -27, 5, -20, 2.4]]); drawGlint(g, 8, -11, 5.4, GOLD); drawGlint(g, 8, -11, 3, PAPER); } },
  sword: { tilt: 0, dx: 0, back(g, s) { for (const [a, col] of [[0.2, PAPER], [2.3, s.lit], [4.4, PAPER]]) { const p = [], q = []; for (let j = 0; j <= 7; j++) { const b = a + j * 0.2; p.push(Math.cos(b) * 20, -13 + Math.sin(b) * 17); q.unshift(Math.cos(b) * (20 - j * 0.9), -13 + Math.sin(b) * (17 - j * 0.8)); } cut(g, [...p, ...q], col); } }, front(g) { gemAt(g, 'copper', -16, 3, 0.62); gemAt(g, 'iron', 16, 2, 0.62); gemAt(g, 'copper', 14, -29, 0.56); } },
  shield: { tilt: -0.14, dx: 0, back(g) { lightEdge(g, -4, -1); cut(g, [-6, -21, 26, -27, 26, 9, -6, 2], '#17233f'); }, front(g) { gusts(g, [[-20, -22, -10, -17, 2.4], [-21, -11, -12, -10, 2.4], [-20, 1, -11, -3, 2.4]], GOLD); } },
  mage: { tilt: -0.24, dx: -8, back(g) { lightEdge(g, 15, 1); }, front(g) { gusts(g, [[14, -28, -2, -25, 2.8], [18, -21, 1, -19, 3.2], [16, -13, 2, -12, 2.8], [14, -5, 3, -5, 2.2]]); } },
  clock: { tilt: 0, dx: 5, back(g) { lightEdge(g, -8, -1, FIRE); }, front(g) { for (const x of [-18, -12.6]) { cut(g, block(x - 0.4, -19.4, x + 4.4, -4.6, 0.6), INK); cut(g, block(x, -20, x + 4, -5.4, 0.6), FIRE); } } },
  healer: { tilt: 0.36, dx: -6, front(g, s) { cut(g, [8, -13.4, 11, -13.6, 14.6, -7, 15.4, 3, 11.4, 3, 11, -6], '#c8813a'); cut(g, [9.6, -13, 11, -13, 13.4, -7, 13.8, 2, 12.6, 2, 12, -6], '#e8b06a'); drawFire(g, 13, 5, 1.05, 0.3); gusts(g, [[-13, -27, -11, -34, 2.2], [-6, -29, -5, -36, 2.2]]); } },
  bomber: { tilt: 0.16, dx: 0, back(g) { [[21, '#17191c'], [18.4, '#e0481e'], [13.6, GOLD]].forEach(([R, col], n) => { const p = []; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + n * 0.2, l = R * (i % 2 ? 0.7 : 1.06) * WOB[(i * 5 + n) % 12]; p.push(Math.cos(a) * l, -13 + Math.sin(a) * l * 0.92); } cut(g, p, col); }); }, front() {} },
  archer: { tilt: -0.1, dx: -9, front(g) { for (const [x, y] of [[10, -28], [16, -18], [11, -8]]) { cut(g, nick(x, y, x - 13, y + 1, 3), 'rgba(255,246,224,.75)'); cut(g, blob(x + 0.6, y + 0.8, 4, 7), '#1b2f28'); cut(g, blob(x, y, 4, 7), '#8f9a97'); cut(g, blob(x - 0.8, y - 1, 2.5, 6), PAPER); } } },
  mole: { tilt: 0.5, dx: -7, back(g) { cut(g, blob(10, 0, 11, 10, 0.2, 0.5), '#e9d9ab'); cut(g, blob(10.6, 0.8, 9, 9, 0.2, 0.46), INK); }, front(g) { gemAt(g, 'diamond', 11, -10, 1.3); gusts(g, [[4, -1, 1, -8, 2], [17, -1, 20, -9, 2]], '#cbb98a'); drawGlint(g, 16.5, -18, 4, PAPER); } },
  robot: { tilt: 0, dx: -7, back(g) { for (const [y, l] of [[-24, 13], [-17, 17], [-10, 13]]) cut(g, nick(-6, y, -6 - l, y, 2.6), PAPER); cut(g, [8, -27, 24, -30, 24, 8, 8, 5, 11, -3, 7, -8, 12, -17, 8, -21], '#2c4439'); cut(g, [10, -24, 24, -26, 24, -18, 12, -18], '#5d7d6b'); }, front(g) { for (const [x, y, r] of [[11, -26, 2.4], [15, -9, 2], [10, -5, 1.6], [17, -22, 1.8]]) cut(g, blob(x, y, r, 6), '#8aa88c'); drawGlint(g, 9.4, -13.4, 5, GOLD); drawGlint(g, 9.4, -13.4, 2.6, PAPER); } },
};
