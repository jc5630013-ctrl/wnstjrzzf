/* 60초 광산의 그림. 그림 파일은 하나도 없고 전부 여기 있는 점들을 이어서 그린다.

   그림 규칙
   1. 연장이 곧 캐릭터다. 눈 하나, 다리 하나, 색 하나(역할 색).
   2. 몬스터는 모두 먹색이고 눈과 다리가 여럿이다.
   3. 모든 것은 칼로 깎은 덩어리다. 둥근 선, 번지는 색, 둘레 선은 쓰지 않는다.
   4. 빛은 언제나 왼쪽 위에서 온다. 무엇이든 윗면은 밝고 오른쪽은 어둡고, 그림자는 오른쪽 아래로 눕는다.
   5. 크기는 한 칸에 맞춘다. 연장은 가로 한 칸 반, 세로 한 칸 반을 넘지 않는다.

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
const inks = (col, th) => ({ col, lit: mix(col, th.glow, 0.56), shade: mix(col, th.face, 0.44), deep: mix(col, th.face, 0.68) });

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
/* 눈이 표정의 전부다. look 보는 쪽(-1~1), lid 감긴 정도(0 뜸, 1 감음), slant 눈꺼풀 기울기(+면 성남) */
function drawEye(g, x, y, r, s) {
  const lid = s.lid || 0;
  cut(g, EYE, s.deep, x, y, r * 1.2);
  if (lid >= 0.95) { cut(g, EYE, s.col, x, y, r); cut(g, [-1, -0.05, -0.3, 0.44, 0.35, 0.46, 1, 0, 0.35, 0.14, -0.3, 0.14], s.deep, x, y, r); return; }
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
  shapes(g, body, 0, -1.5); g.fillStyle = s.lit; g.fill();
  shapes(g, body); g.fillStyle = s.col; g.fill();
  g.save(); g.clip();
  cut(g, [3.4 * k, -30, 30 * k, -30, 30 * k, 4, -1.4 * k, 4], s.shade);
  g.restore();
  for (const p of cuts) cut(g, p, s.deep);
  if (!s.still) drawEye(g, ...TOOLS[id].eye, s);
}
/* 땅에 누운 그림자. up은 땅에서 떠 있는 높이 */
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

/* ---------- 광물 ---------- */
const GEMS = {
  copper(g) {
    for (const [x, y, r] of [[0.2, -2.6, 4], [-3.7, 1, 3.8], [3.7, 1.4, 3.6]]) {
      cut(g, blob(x, y, r, 7, 0.2), '#8f3a1c'); cut(g, blob(x - 0.6, y - 0.6, r * 0.8, 6, 0.5), '#d96d38'); cut(g, blob(x - 1.1, y - 1.3, r * 0.4, 5), '#ffb988');
    }
  },
  iron(g) {
    cut(g, [-7, 2.4, -5.4, -3.8, 0.4, -6.4, 6.2, -3.6, 7, 2.6, 2.4, 6, -4, 5.6], '#6e7b86'); cut(g, [-7, 2.4, -5.4, -3.8, 0.4, -6.4, 1.2, -0.6], '#dfe6e4');
    cut(g, [0.4, -6.4, 6.2, -3.6, 1.2, -0.6], '#b9c4c6'); cut(g, [1.2, -0.6, 6.2, -3.6, 7, 2.6, 2.4, 6], '#8d9aa2');
  },
  gold(g) {
    cut(g, [-7.4, 3, -6, -2.2, -2.4, -3, -0.8, -6.6, 3.6, -6.2, 5, -1.6, 7.6, 0.8, 6.4, 5, 0, 6.2, -5.6, 5.8], '#a86a06');
    cut(g, [-7.4, 3, -6, -2.2, -2.4, -3, -0.8, -6.6, 3.6, -6.2, 1.6, -1, -1.4, 1.6], '#ffd94a'); cut(g, [1.6, -1, 3.6, -6.2, 5, -1.6, 7.6, 0.8, 2.6, 2.4], '#dd9d14'); cut(g, nick(-4.8, 0.6, -0.6, -4.6, 1.4), '#fff3b8');
  },
  diamond(g) {
    cut(g, [-7.4, 1.6, -4.6, -5, -1.8, -1, 0.6, -8, 3.6, -1.6, 5.6, -4.6, 7.6, 2, 3, 6, -4, 5.8], '#0c7f9c');
    cut(g, [-7.4, 1.6, -4.6, -5, -3.6, 5.6], '#c5f6fa'); cut(g, [-1.8, 5.6, -1.8, -1, 0.6, -8, 0.8, 5.8], '#f2ffff'); cut(g, [0.6, -8, 3.6, -1.6, 3, 6, 0.8, 5.8], '#45c6de'); cut(g, [4.2, 4.6, 3.8, -1.2, 5.6, -4.6], '#9beef6');
  },
};
/* 부서질 때 튀는 조각의 색 */
const DUST = { copper: ['#d96d38', '#8f3a1c'], iron: ['#dfe6e4', '#8d9aa2'], gold: ['#ffd94a', '#a86a06'], diamond: ['#c5f6fa', '#45c6de'] };
/* 바위에 박힌 광물. 갈라진 틈에 뿌리를 두고, 앞쪽 바위 조각이 밑동을 가린다 */
const SEAM = [-7.6, 2.4, -8.2, -2, -5.4, -5.6, -1.4, -7.4, 3.8, -7, 7, -4.2, 8.2, 0.6, 6.8, 4, 2.6, 5.6, -3.4, 5.4];
const LIP = [-8, 1.6, -5.4, 3.8, -2.6, 2.4, 0.6, 4.2, 3.4, 2.6, 5.8, 3.8, 8.2, 0.8, 7.4, 4.4, 3, 6.8, -3.6, 6.6, -7, 4.6];
function drawOre(g, id, x, y, th, turn = 0, k = 1) {
  g.save(); g.translate(x, y); g.scale(turn ? -k : k, k);
  cut(g, SEAM, th.face);
  g.save(); g.translate(0, -0.5); g.scale(turn ? -0.93 : 0.93, 0.93); GEMS[id](g); g.restore();
  cut(g, LIP, th.rock);
  for (const p of [[-8, 1.6, -5.4, 3.8, -2.6, 2.4, -2.8, 3.4, -5.3, 4.9], [0.6, 4.2, 3.4, 2.6, 5.8, 3.8, 5.6, 4.8, 3.3, 3.7, 0.7, 5.2]]) cut(g, p, th.edge);
  cut(g, [-2.6, 2.4, 0.6, 4.2, 0.7, 5.2, -2.8, 3.4], mix(th.rock, th.edge, 0.4));
  g.restore();
}

/* 이웃한 광물 사이를 잇는 틈. 같은 광물이 한 줄기로 보인다. down이면 아래 칸과 잇는다 */
function drawVein(g, id, x, y, down, th) {
  g.save(); g.translate(x, y);
  if (down) { cut(g, [-1.2, 3.4, 1.4, 3.9, 2.2, 6, 4, 7.4, 4.8, 9.6, -5.4, 9.8, -4.2, 7.8, -1.8, 6.4], th.face); cut(g, [1.4, 3.9, 2.2, 6, 4, 7.4, 4.8, 9.6, 5.6, 9.2, 4.9, 6.8, 3, 5.4, 2.4, 3.8], th.edge); }
  else { cut(g, [5, -4.6, 8, -2.8, 11, -4.4, 11, 4.4, 8.2, 2.8, 5, 4.6], th.face); g.translate(8, 0.6); g.scale(0.36, 0.36); GEMS[id](g); }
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

/* ---------- 단추 그림(가운데가 (0,0), 크기는 -10~10) ---------- */
const ICONS = {
  prev: [[-7, 0, 5, -9, 4, 0, 5.4, 9]], next: [[7, 0, -5, -9, -4, 0, -5.4, 9]],
  pause: [[-7, -8.4, -1.8, -8, -2, 8.2, -7.2, 8]  , [2, -8, 7.2, -8.4, 7, 8.4, 1.8, 8]],
  loud: [[-9, -3.4, -4.6, -3.6, 1, -8.6, 1.2, 8.8, -4.6, 3.6, -9, 3.4], strip([4, -4.4, 5.6, 0, 4, 4.6], 1.9), strip([7, -7.6, 9.4, 0, 7, 7.8], 1.9)],
  still: [[-9, -3.4, -4.6, -3.6, 1, -8.6, 1.2, 8.8, -4.6, 3.6, -9, 3.4], strip([3.6, -3.4, 9.6, 3.6], 2), strip([9.4, -3.6, 3.8, 3.4], 2)],
  check: [[-9, 0.4, -5.6, -3, -2, 1.2, 6.2, -7.8, 9.2, -4.6, -1.8, 7.6]],
  lock: [[-7, -1.6, 7, -1.8, 6.6, 8.6, -6.6, 8.4], strip([-4.4, -1, -4.6, -5.6, -2, -8.6, 2.2, -8.6, 4.6, -5.6, 4.4, -1], 2.2)],
  box: [[-9.6, -1.4, 9.6, -1.6, 9, 8.6, -9, 8.4], [-9.8, -3, -5.4, -3, -5.4, -4.6, 5.4, -4.8, 5.4, -3, 9.8, -3, 9.8, -1.8, -9.8, -1.6], strip([-3.6, -4.4, -3.2, -8.4, 3.4, -8.6, 3.6, -4.4], 1.9)],
  mine: [[-9.8, 8.6, -8.4, -1.6, -4.4, -7.6, 4.6, -7.8, 8.6, -1.6, 9.8, 8.6, 5.4, 8.6, 5, 0.2, 2.6, -3.2, -2.6, -3, -5, 0.4, -5.4, 8.6]],
};
/* 엽전 */
function drawCoin(g) { cut(g, blob(0, 0, 9.6, 11, 0.1), '#8a5200'); cut(g, blob(-0.5, -0.7, 7.8, 10, 0.3), '#ffdc6e'); cut(g, [-2.8, -3, 2.8, -2.8, 2.6, 2.8, -2.8, 2.6], '#8a5200'); }
