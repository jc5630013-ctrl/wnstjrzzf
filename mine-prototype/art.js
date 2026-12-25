/* 60초 광산의 그림. 그림 파일은 하나도 없고 전부 여기 있는 점들을 이어서 그린다.

   그림 규칙
   1. 연장이 곧 캐릭터다. 눈 하나, 다리 하나, 색 하나(역할 색).
   2. 몬스터는 모두 먹색이고 눈과 다리가 여럿이다.
   3. 모든 것은 칼로 깎은 덩어리다. 둥근 선, 번지는 색, 둘레 선은 쓰지 않는다.
      바위와 광물은 제멋대로 깎이고, 사람이 만든 판과 단추와 카드는 모두 똑같이 반듯하다(block).
   4. 빛은 언제나 왼쪽 위에서 온다. 무엇이든 윗면은 밝고 오른쪽은 어둡고, 그림자는 오른쪽 아래로 눕는다.
   5. 크기는 한 칸에 맞춘다. 연장은 가로 한 칸 반, 세로 한 칸 반을 넘지 않는다.
   6. 무엇이든 굴의 일부다. 광물은 바위 틈에 박혀 줄기로 이어지고 칸마다 모양이 다르다. 연장은 낮게 뛰고 그림자가 발에 붙는다.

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
const inks = (col, th) => ({ col, lit: mix(col, th.glow, 0.46), shade: mix(col, th.face, 0.44), deep: mix(col, th.face, 0.68) });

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
    live(s) {
      const h = x => 3.9 * (15.4 - x) / 10, c = [];
      for (let i = 0; i < 3; i++) {
        const x = 6 + (i + (s.turn || 0) % 1) * 3;
        if (x < 12.6) c.push([x, -16.6 - h(x), x + 1.1, -16.6 - h(x + 1.1), x + 2.3, -16.6 + h(x + 2.3), x + 1.2, -16.6 + h(x + 1.2)]);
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
    live(s) {
      const k = (s.pull || 0) * 8, x = -k, y = -19 + k * 0.3;
      return { body: [strip([-7.2, -20.8, x - 1.6, y], 1.2), strip([7.2, -20.8, x + 1.6, y], 1.2), [x - 2.4, y - 1.4, x + 2.4, y - 1.6, x + 2.2, y + 1.6, x - 2.2, y + 1.8]] };
    } },
  /* 부채 */
  mage: { act: 'wave', eye: [0, -13.4, 3.7], top: -22.6,
    body: [FOOT, stick(-6)], cuts: [],
    live() {
      const n = 6, wide = 0.82, out = [], back = [], c = [];
      for (let i = 0; i <= n; i++) {
        const a = -Math.PI / 2 + (i / n * 2 - 1) * wide, r = i % 2 ? 17.2 : 19, x = Math.cos(a), y = Math.sin(a), from = Math.abs(i - n / 2) < 2 ? 14.2 : 7.4;
        out.push(x * r, -4 + y * r); back.unshift(x * 2.6, -4 + y * 2.6);
        if (i && i < n) c.push(nick(x * from, -4 + y * from, x * 16.8, -4 + y * 16.8, 0.9));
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
for (const k in TOOLS) TOOLS[k].body = TOOLS[k].body.map(wind);
/* 상태에 맞는 몸과 홈 */
const bodyOf = (id, s = {}) => {
  const a = TOOLS[id], v = a.live ? a.live(s) : {};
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
/* 연장 하나. s는 inks()에 눈 상태를 더한 것이다. flip이면 뒤집어 그리는 중이므로 어두운 면을 반대로 둔다.
   still이면 도깨비가 떠난 그냥 연장이라 눈이 없다 */
function drawTool(g, id, s) {
  const [body, cuts] = bodyOf(id, s), k = s.flip ? -1 : 1;
  shapes(g, body, -0.5 * k, -1.1); g.fillStyle = s.lit; g.fill();
  shapes(g, body); g.fillStyle = s.col; g.fill();
  g.save(); g.clip();
  cut(g, [3.4 * k, -30, 30 * k, -30, 30 * k, 4, -1.4 * k, 4], s.shade);
  g.restore();
  for (const p of cuts) cut(g, p, s.deep);
  if (!s.still) drawEye(g, ...TOOLS[id].eye, s);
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
const roomOf = id => {
  const all = bodyOf(id)[0].flat(), xs = all.filter((_, i) => i % 2 === 0), ys = all.filter((_, i) => i % 2);
  return [Math.min(...xs), Math.min(...ys) - 1.5, Math.max(...xs), Math.max(...ys)];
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
    return { tall: 0, legs: [],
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
  const b = BUGS[id]({ run: 0, ...s }), turn = s.turn || 0, up = b.tall, fly = id === 'bat';
  const top = fly ? p => wind(p) : p => wind(laid(p, turn, up)), body = b.body.map(top);
  if (b.legs.length) { shapes(g, b.legs.map(p => wind(laid(p, turn, 0.8)))); g.fillStyle = s.col; g.fill(); }
  shapes(g, fly ? body.map(p => p.map((v, i) => i % 2 ? v - 1.2 : v)) : b.body.flatMap(p => thick(p, turn, up * 0.25, up)));
  g.fillStyle = fly ? s.lit : s.col; g.fill();
  shapes(g, body); g.fillStyle = fly ? s.col : s.lit; g.fill();
  g.save(); g.clip(); cut(g, fly ? [0.6, -30, 30, -30, 30, 30, -0.8, 30] : [2, -40, 40, -40, 40, 40, -2, 40], fly ? s.deep : s.col); g.restore();
  for (const p of b.cuts) cut(g, fly ? p : laid(p, turn, up), fly ? s.lit : s.deep);
  for (const p of b.eyes) cut(g, fly ? p : laid(p, turn, up + 0.3), s.eye || RED);
}
/* 땅에 진 그림자. up은 땅에서 떠 있는 높이 */
function castBug(g, id, s, col, up = 0) {
  const b = BUGS[id]({ run: 0, ...s }), h = b.tall + up;
  g.save(); g.translate(h * SUN[0], h * SUN[1]);
  if (id === 'bat') { g.scale(1, 0.5); shapes(g, b.body.map(wind)); } else shapes(g, [...b.legs, ...b.body].map(p => wind(laid(p, s.turn || 0, 0))));
  g.fillStyle = col; g.fill();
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
/* 몬스터가 기어 나오는 구멍 */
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
/* 한 칸의 덩어리들. 위로는 솟아도 되지만 옆과 아래는 바위에 가려진다. n은 남은 덩어리 수 */
function drawLump(g, id, c, r, gap, same, n = 9, dx = 0) {
  const x = c * 16 + 8, y = r * 16 + 8, up = same(c, r - 1) ? 0 : 5, keep = LAST[id].slice(0, n);
  g.save(); g.beginPath();
  ringOf(g, gap.map(p => [p[0], p[1] - (p[1] < y - 3 ? up : 0)])); g.clip();
  lumpOf(id, (c * 31 + r * 17) % 40).forEach((p, i) => { if (keep.includes(i)) pour(g, p, x + dx, y); });
  g.restore();
}
/* 오른쪽이나 아래 칸과 이어 주는 작은 조각. gaps는 두 칸의 틈이고, 그 밖으로 나가면 자른다 */
function drawJoint(g, id, c, r, down, gaps) {
  const p = down ? across(c, r + 1) : along(c + 1, r), s = (c * 7 + r * 13 + (down ? 5 : 0)) % 20;
  g.save(); g.beginPath(); for (const q of gaps) ringOf(g, q); g.clip();
  pour(g, once(`${id} bit ${s}`, () => GEMS[id].bit(s, GEMS[id].cols)), p[0], p[1] + (down ? 0 : 1.4)); g.restore();
}
/* idAt(c, r)는 그 칸의 광물 이름이나 빈 값이다. cells의 칸들만 그린다. left(c, r)는 남은 덩어리 수(0이면 틈만), sway(c, r)는 옆으로 흔들린 거리, face(c, r)는 벽 앞면이 보이는 칸인가 */
function drawVeins(g, cells, idAt, th, { holes = true, left = () => 9, sway = () => 0, joint = () => true, face = () => false } = {}) {
  const list = cells.map(([c, r]) => { const id = idAt(c, r), same = (a, b) => idAt(a, b) === id; return { c, r, id, same, gap: gapOf(c, r, same) }; });
  if (holes) { drawGaps(g, list.map(o => o.gap), th); for (const o of list) if (face(o.c, o.r)) drawVeinFace(g, o.id, o.c, o.r, th); }
  for (const o of list) { const n = left(o.c, o.r); if (n) drawLump(g, o.id, o.c, o.r, o.gap, o.same, n, sway(o.c, o.r)); }
  for (const { c, r, id, same } of list) for (const [a, b, down] of [[c, r, 0], [c, r, 1], [c - 1, r, 0], [c, r - 1, 1]]) if (same(a, b) && same(down ? a : a + 1, down ? b + 1 : b) && joint(a, b, down)) drawJoint(g, id, a, b, down, [gapOf(a, b, same), gapOf(down ? a : a + 1, down ? b + 1 : b, same)]);
}

/* ---------- 단추 그림(가운데가 (0,0), 크기는 -10~10) ---------- */
const ICONS = {
  prev: [[-7, 0, 5, -9, 4, 0, 5.4, 9]], next: [[7, 0, -5, -9, -4, 0, -5.4, 9]],
  pause: [[-7, -8.4, -1.8, -8, -2, 8.2, -7.2, 8]  , [2, -8, 7.2, -8.4, 7, 8.4, 1.8, 8]],
  loud: [[-9, -3.4, -4.6, -3.6, 1, -8.6, 1.2, 8.8, -4.6, 3.6, -9, 3.4], strip([4, -4.4, 5.6, 0, 4, 4.6], 1.9), strip([7, -7.6, 9.4, 0, 7, 7.8], 1.9)],
  still: [[-9, -3.4, -4.6, -3.6, 1, -8.6, 1.2, 8.8, -4.6, 3.6, -9, 3.4], strip([3.6, -3.4, 9.6, 3.6], 2), strip([9.4, -3.6, 3.8, 3.4], 2)],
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
};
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
  for (const s of o.shades) {
    if (s.u > o.at + lift) continue;
    const a = s.v - s.w, b = s.v + s.w, i = p.findIndex(q => q[1] > a), j = p.findIndex(q => q[1] > b);
    p.splice(i, j - i, [o.at + lift, a], [s.u, s.v - s.w * 0.6], [s.u, s.v + s.w * 0.6], [o.at + lift, b]);
  }
  return p;
};
/* o: nx, ny 빛이 가는 쪽, at 앞날의 자리, from과 to 옆으로 그릴 범위, wide 금빛 띠의 폭, hot 띠가 타오르는 정도(0~1), shades 그늘 [{u, v, w}], t 시각, still 멈췄는가 */
function drawLight(g, o) {
  const back = o.at - 420, hot = o.hot || 0, fill = (p, col, alpha) => { g.globalAlpha = alpha; cut(g, [back, o.from - 9, ...p.flat(), back, o.to + 9], col); };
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
  fill(ledge(o, -15, 5, 15, 6), '#fff6db', 1);
  g.restore(); g.globalAlpha = 1;
}
/* 네 갈래 반짝임 */
const drawGlint = (g, x, y, r, col = PAPER) => cut(g, [0, -r, r * 0.2, -r * 0.2, r, 0, r * 0.2, r * 0.2, 0, r, -r * 0.2, r * 0.2, -r, 0, -r * 0.2, -r * 0.2], col, x, y);

/* 아래로 내려가는 문. need 구멍 수, fill 끼운 광물 이름들, open 열린 정도(0~1), t 시각 */
const PIPS = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3] };
const HATCH = [19, 15];   // 문의 가로와 세로
const pipAt = (need, n) => {
  const rows = PIPS[clamp9(need)];
  for (let r = 0, k = n; r < rows.length; k -= rows[r++]) if (k < rows[r]) return [(k - (rows[r] - 1) / 2) * 5.5, (r - (rows.length - 1) / 2) * 4.4];
  return [0, 0];
};
const clamp9 = n => Math.max(1, Math.min(9, n));
function drawHatch(g, x, y, need, fill, open, t = 0) {
  const [w, h] = [HATCH[0] / 2, HATCH[1] / 2];
  g.save(); g.translate(x, y);
  cut(g, block(-w - 1.2, -h - 1.2, w + 1.2, h + 2, 2.4), '#0b0d10');
  /* 속은 캄캄하고 사다리가 걸려 있다 */
  if (open > 0) {
    cut(g, block(-w, -h, w, h + 0.6, 1.8), '#05070b');
    const q = 0.5 + Math.sin(t * 7) * 0.5;
    cut(g, block(-w + 1, -h + 1, w - 1, h - 0.4, 1.6), mix('#0a3550', FIRE, q * 0.55));
    for (const s of [-1, 1]) cut(g, block(s * 3.6 - 0.8, -h, s * 3.6 + 0.8, h + 0.6), PAPER);
    for (let i = 0; i < 4; i++) cut(g, block(-3.6, -h + 1.6 + i * 3.7, 3.6, -h + 3 + i * 3.7), PAPER);
  }
  /* 두 짝 문이 양옆으로 열린다 */
  if (open < 1) {
    g.beginPath(); g.rect(-w, -h, w * 2, h * 2 + 1); g.clip();
    for (const s of [-1, 1]) {
      const dx = s * open * (w + 1), a = s < 0 ? -w : 0, b = s < 0 ? 0 : w;
      cut(g, block(a + dx, -h, b + dx, h + 1), '#22262c'); cut(g, block(a + dx, -h, b + dx, h - 0.6), '#59626c'); cut(g, block(a + dx, -h, b + dx, -h + 1), '#98a4ad');
    }
    cut(g, block(-0.4, -h + 1, 0.4, h), '#2b3036');
  }
  if (open <= 0) for (let n = 0; n < need; n++) {
    const [px, py] = pipAt(need, n), id = fill[n];
    cut(g, block(px - 2.3, py - 2, px + 2.3, py + 1.9, 0.7), id ? '#fff6e0' : '#15181c');
    if (id) { const c = GEMS[id].cols; cut(g, block(px - 1.8, py - 1.5, px + 1.8, py + 1.4, 0.6), c[1]); cut(g, [px - 1.6, py - 1.4, px + 1, py - 1.4, px - 1.6, py + 0.8], c[0]); }
  }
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
