/* 지도와 길 찾기. 한 화면(9×9칸)을 가로세로 9장씩 이어 붙인 81×81칸이다.
   비스듬히 내려다보는 쿼터뷰라서 길, 강, 밭, 마을은 건물 벽과 같은 방향(가로 2에 세로 1)으로 놓는다.
   가운데를 축으로 반 바퀴 돌리면 똑같아서 양쪽이 공평하다. 아래쪽 반만 적고 나머지는 돌려서 만든다. */
(function (root) {
'use strict';

const SEC = 9, N = SEC * 9, E = N - 1;
/* 땅 위의 둥근 것이 화면에서 얼마나 납작해 보이는가 */
const FLAT = .78;
const GRASS = 0, TREE = 1, ROCK = 2, WATER = 3, HOUSE = 4;
const turn = p => Object.assign({}, p, { x: E - p.x, y: E - p.y });
const both = list => list.concat(list.map(turn));

const GOLD = { x: 40, y: 40 };
const BASES = both([{ x: 40, y: 67, r: [1.95, 1.1] }]);
/* 건물 하나가 차지하는 넓이 */
const LOT = [1.6, .85];
/* 영국의 건물 터. 고를 것은 자리가 아니라 순서뿐이라서 건물마다 자리가 정해져 있다. 넷 다 휴대폰 첫 화면에 들어온다 */
const YARD = [{ b: 'home', x: 42.9, y: 70.3 }, { b: 'hall', x: 42.7, y: 62.5 }, { b: 'mill', x: 38.3, y: 59 }, { b: 'shop', x: 42.7, y: 58.9 }].map(p => Object.assign(p, { r: LOT }));
const PLOTS = [YARD, YARD.map(turn)];
/* 다른 나라가 지을 만하게 나무를 걷어 둔 빈터. 큰길 곁과 한가운데 금광 곁이다 */
const CLEARS = [[31.2, 59.2], [38.6, 55.8], [30.6, 54], [39.4, 47.4], [53.4, 46.8], [58.6, 50.6], [19.4, 57.8], [20.4, 63.6], [33.6, 41.4], [47, 42]];
/* 부대가 모이는 자리. 기지에서 큰길로 나가는 어귀다. 1이 붙은 것은 그 병과의 둘째 부대가 서는 데다 */
const RALLY = [{ rifle: { x: 36.6, y: 62.5 }, gun: { x: 38.9, y: 61.1 }, horse: { x: 33.4, y: 61 }, rifle1: { x: 33.2, y: 63.7 }, gun1: { x: 36.5, y: 56.8 }, horse1: { x: 30.1, y: 61.2 } }];
RALLY.push(Object.fromEntries(Object.entries(RALLY[0]).map(([k, p]) => [k, turn(p)])));

/* 캘 것이 나올 수 있는 자리. 빈터는 늘 그대로 있고, 판마다 그 가운데 몇 군데에만 광물이 묻힌다.
   way는 기지에서 온 사람이 그 자리로 들어서는 방향이다. 도적은 그 너머에 천막을 쳐서, 정찰 간 광부가 도적보다 금을 먼저 본다 */
const IRONS = [{ x: 35.7, y: 64.6 }, { x: 35.1, y: 67.1 }, { x: 36, y: 69.5 }];
const SPOTS = {
  ce: { x: 48.8, y: 61.6 }, cw: { x: 28.8, y: 66.4 }, cs: { x: 47.6, y: 73 }, cf: { x: 21, y: 42.4 },
  e1: { x: 54.6, y: 65.6, way: [.88, -.48] }, e2: { x: 53.8, y: 59.6, way: [.75, -.66] }, e3: { x: 54.6, y: 71.6, way: [.89, .45] },
  w1: { x: 25.4, y: 68, way: [-.93, .36] }, w2: { x: 26.6, y: 56.4, way: [-.2, -.98] }, w3: { x: 21.6, y: 72.6, way: [-1, 0] },
  n1: { x: 53, y: 44, way: [.79, -.61] }, n2: { x: 29.6, y: 41.6, way: [-.92, -.4] },
  fw: { x: 11.4, y: 66.2, way: [-.92, .38] }, fe: { x: 69.2, y: 61.6, way: [.95, .3] }
};
/* p에서 way 쪽으로 a, 거기서 옆으로 b만큼 간 자리 */
const beyond = (p, [dx, dy], a, b) => ({ x: p.x + dx * a - dy * b, y: p.y + (dy * a + dx * b) * FLAT });
/* 한 판에 쓰는 자리. 기지에서 가까운 탄광 하나와 금맥 셋이고, 금맥은 앞에 적은 것일수록 가깝고 도적이 적다. 맨 끝은
   지도 구석(f)의 큰 금맥이라 양옆까지 나갈 까닭이 된다. 도적이 지키는 금맥은 탄광에서 떨어져 있어야 탄광의 광부가 겁먹지 않는다 */
const LAYOUTS = [
  ['ce', 'e1', 'n2', 'fw'], ['cw', 'e2', 'n1', 'fw'], ['cs', 'w1', 'n1', 'fe'],
  ['ce', 'w2', 'e3', 'fw'], ['cw', 'e1', 'w3', 'fe'], ['cs', 'e2', 'w1', 'fw'],
  ['ce', 'w1', 'e3', 'fe'], ['cw', 'w2', 'n1', 'fe'], ['cs', 'w2', 'e1', 'fw']
];
/* 지도 양쪽 가운데로 들어오는 철길. 앞에 적은 점이 지도 밖이고 뒤가 멈추는 역이다. 버려진 역이라 장갑열차만 가끔 들어온다 */
const TRACKS = [[[-3, 45.5], [10, 39]]];
TRACKS.push(TRACKS[0].map(([x, y]) => [E - x, E - y]));
/* 역에서 a칸만큼 물러난 철길 위의 자리 */
const berth = (side, a) => { const [p, q] = TRACKS[side], L = Math.hypot(p[0] - q[0], p[1] - q[1]); return { x: q[0] + (p[0] - q[0]) * a / L, y: q[1] + (p[1] - q[1]) * a / L }; };
const offTrack = (x, y) => Math.min(...TRACKS.map(([p, q]) => { const dx = q[0] - p[0], dy = q[1] - p[1], k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - p[0] - dx * k, y - p[1] - dy * k); }));
/* 도적이 서는 자리와 수 */
const POSTS = [[1.75, -.5], [2.15, .35], [1.55, 1.2], [2.75, 1.1], [2.95, -.15]], BAND = [3, 4, 5], TENT = [2.1, .4], FIRE = [2.4, -.6];
/* r은 뚫고 지나갈 수 없는 크기 */
const SOLID = { iron: [.55, .5], coal: [1.9, 1.05], gold: [.55, .5] };
/* 그 판의 광물. 앞의 절반이 아래쪽 편 것이고, 맨 끝이 한가운데 금광이다 */
const plans = new Map();
function plan(n) {
  if (plans.has(n)) return plans.get(n);
  const [coal, ...veins] = LAYOUTS[n], put = (k, p) => ({ k, x: p.x, y: p.y, r: SOLID[k] });
  const sites = both([...IRONS.map(p => put('iron', p)), put('coal', SPOTS[coal]), put('coal', SPOTS.cf), ...veins.map(v => put('gold', SPOTS[v]))]).concat({ k: 'gold', x: GOLD.x, y: GOLD.y, big: true, r: [2.5, 1.15] });
  const half = (sites.length - 1) / 2, camps = [];
  for (const far of [0, 1]) veins.forEach((v, i) => {
    const ore = 5 + i + far * half, p = sites[ore], way = SPOTS[v].way.map(d => far ? -d : d), men = POSTS.slice(0, BAND[i]).map(([a, b]) => beyond(p, way, a, b));
    camps.push(Object.assign({ ore, men, fire: beyond(p, way, ...FIRE) }, beyond(p, way, ...TENT)));
  });
  const made = { sites, camps, vacant: vacant(sites) };
  plans.set(n, made);
  return made;
}
/* 건물이 설 만한 칸의 번호. 사람도 탈것도 둘레로 돌아갈 만큼 비어 있고, 길을 막지 않고, 선로와 기지와 광물과 밭에서 떨어진 곳이다 */
function vacant(sites) {
  const out = [], off = (x, y, p, mx, my) => !inOval(x, y, p, p.r[0] + mx, p.r[1] + my);
  for (let y = 1; y < E; y++) for (let x = 2; x < E - 1; x++) {
    let ok = offTrack(x, y) > 2.6 && BASES.every(b => off(x, y, b, 2.6, 1.8)) && sites.every(s => off(x, y, s, 2.4, 1.7)) && !FIELDS.some(f => inOval(x, y, f, 4.4, 2.6));
    for (let j = -1; j < 2 && ok; j++) for (let i = -2; i < 3; i++) { const c = (y + j) * N + x + i; if (!open[c] || (Math.hypot(i / 2.3, j / 1.5) < 1 && roadD[c] < .8)) ok = false; }
    if (ok) out.push(y * N + x);
  }
  return out;
}
const HOUSES = both([
  { x: 16.5, y: 59.95, k: 'row' }, { x: 12.9, y: 58.15, k: 'cot' }, { x: 9.5, y: 56.45, k: 'cot' }, { x: 11.1, y: 61.05, k: 'cot' }, { x: 6.7, y: 58.85, k: 'row' },
  { x: 68.3, y: 45.75, k: 'row' }, { x: 71.9, y: 47.55, k: 'cot' }, { x: 72.8, y: 44.9, k: 'cot' }, { x: 65.5, y: 48.15, k: 'cot' },
  { x: 6.6, y: 38.3, k: 'stop' }
]);
const FIELDS = both([{ x: 18.6, y: 65.8 }, { x: 5.4, y: 63.2 }, { x: 62, y: 41.4 }, { x: 77.4, y: 43.8 }]);

/* 큰길과 오솔길. 꺾이는 점만 적으면 모서리를 둥글린다 */
const ROADS = [
  [[40, 65.6], [40, 62.6], [36, 60.6], [34.8, 57], [35, 54], [44, 49.5], [45, 46.4], [40.6, 44.2], [40, 41]],
  [[36, 60.6], [31, 63.1], [23, 59.1], [17, 62.1], [5, 56.1], [-1, 59.1]],
  [[44, 49.5], [48, 47.5], [54, 50.5], [64, 45.5], [74, 50.5], [81, 47]]
].map(bend);
const TRAILS = [
  [[27, 61.1], [23.8, 62.7], [24, 65], [25.4, 67.7]],
  [[43.2, 67.6], [47.2, 69.6], [54.4, 66]],
  [[44, 66.4], [47.6, 64.6], [48.8, 62.8]],
  [[31, 63.1], [28.6, 64.3], [28.8, 65.8]],
  [[47.2, 69.6], [49, 70.5], [47.8, 72.2]],
  [[24, 64.8], [20.6, 68], [21.4, 72]],
  [[27, 61.1], [24.8, 59.9], [26.4, 57]],
  [[54.8, 66], [56.8, 68.6], [54.8, 71.2]],
  [[58, 62.2], [55.6, 61.2], [54, 60]],
  [[29.2, 44.4], [31, 43.2], [29.8, 42]],
  [[54.8, 65.4], [57.6, 64], [58.2, 61.7], [61, 60.3], [62, 55.5], [73, 50]],
  [[48, 47.5], [50, 45.6], [52.8, 44.2]],
  [[39.4, 41.1], [31, 45.3], [25, 42.3], [22.6, 43.5]],
  [[7, 57.1], [3, 55.1], [2.6, 52.2], [17, 45], [19.4, 43.8]],
  [[9.4, 49], [6.6, 47.4], [6.8, 44.2]],
  [[19, 60.9], [15, 62.9], [14.4, 65.2], [12.4, 65.8]],
  [[61, 60.3], [65.4, 62.5], [68.2, 61.4]],
  [[73, 50.2], [69, 48.2], [68.8, 43.6]]
].map(bend);
for (const list of [ROADS, TRAILS]) for (const r of list.slice()) list.push(r.map(([x, y]) => [E - x, E - y]));
function bend(p) {
  const out = [], to = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const walk = (a, b) => { const n = Math.ceil(len(a, b) * 2); for (let i = 0; i < n; i++) out.push(to(a, b, i / n)); };
  let from = p[0];
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1], r = Math.min(1.7, len(a, b) / 2, len(b, c) / 2), s = to(b, a, r / len(a, b)), e = to(b, c, r / len(b, c));
    walk(from, s);
    for (let k = 0; k < 6; k++) out.push(to(to(s, b, k / 6), to(b, e, k / 6), k / 6));
    from = e;
  }
  walk(from, p[p.length - 1]);
  return out.concat([p[p.length - 1]]);
}

/* 강도 지그재그로 흐른다. 다리는 큰길에 하나, 걸어서 건너는 여울은 오솔길에 둘 */
const BENDS = [[-7, 51], [1, 47], [13, 53], [27, 46], [49, 57], [63, 50], [73, 55], [89, 47]], HALF = 1.6;
const zig = x => { let i = 1; while (x > BENDS[i][0]) i++; const [a, b] = BENDS[i - 1], [c, d] = BENDS[i]; return b + (d - b) * (x - a) / (c - a); };
const lower = x => (zig(x - 2) + zig(x - 1) + zig(x) + zig(x + 1) + zig(x + 2)) / 5;
const RIVERS = [lower, x => E - lower(E - x)];
const BRIDGES = both([{ x: 39, y: 52 }]), FORDS = both([{ x: 7, y: 50 }, { x: 68, y: 52.5 }]);

/* ---------- 땅 만들기 ---------- */
function hash(x, y, s) {
  let h = Math.imul(x + 374, 668265263) ^ Math.imul(y + 91, 374761393) ^ Math.imul(s + 17, 1274126177);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
function noise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const p = hash(i, j, s), q = hash(i + 1, j, s), r = hash(i, j + 1, s), t = hash(i + 1, j + 1, s);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}
/* 칸마다 길까지의 거리와, 길 한가운데에서 가장 가까운 점, 그 길이 오솔길인가 */
const roadD = new Float32Array(N * N).fill(99), roadP = [], thin = new Uint8Array(N * N);
[...ROADS, ...TRAILS].forEach((r, n) => {
  for (const [x, y] of r) for (let j = Math.max(0, Math.ceil(y - 3)); j <= Math.min(E, y + 3); j++) for (let i = Math.max(0, Math.ceil(x - 3)); i <= Math.min(E, x + 3); i++) {
    const d = Math.hypot(i - x, j - y), c = j * N + i;
    if (d < roadD[c]) { roadD[c] = d; roadP[c] = [x, y]; thin[c] = n < ROADS.length ? 0 : 1; }
  }
});
/* 독일은 제 쪽 큰길에 철길을 깐다. 편마다 그 철길까지의 거리 */
const RAILS = [ROADS.slice(0, 3), ROADS.slice(3)];
const railD = RAILS.map(list => {
  const d = new Float32Array(N * N).fill(99);
  for (const r of list) for (const [x, y] of r) for (let j = Math.max(0, Math.ceil(y - 5)); j <= Math.min(E, y + 5); j++) for (let i = Math.max(0, Math.ceil(x - 5)); i <= Math.min(E, x + 5); i++) d[j * N + i] = Math.min(d[j * N + i], Math.hypot(i - x, j - y));
  return d;
});
const inOval = (x, y, p, rx, ry) => Math.hypot((x - p.x) / rx, (y - p.y) / ry) < 1;
const wide = s => s.r[0] > 1;
/* 나무를 비워 둘 자리. 광물이 나올 수 있는 곳은 이번 판에 없어도 비워 두어, 어둠 속 빈터가 가 볼 만한 곳이 되게 한다 */
const GLADES = [[GOLD, 7, 5]].concat(IRONS.map(p => [p, 3, 2.3]), YARD.map(p => [p, 2.9, 1.9]), CLEARS.map(([x, y]) => [{ x, y }, 3.6, 2.5]), Object.values(RALLY[0]).map(p => [p, 2.6, 2]));
for (const [k, p] of Object.entries(SPOTS)) {
  if (k[0] === 'c') GLADES.push([p, 4.6, 3.4]);
  else GLADES.push([p, 3, 2.3], [beyond(p, p.way, ...TENT), 2.6, 2.4]);
}
function kindAt(x, y) {
  if (y < GOLD.y || (y === GOLD.y && x < GOLD.x)) { x = E - x; y = E - y; }
  const c = y * N + x, dr = Math.abs(y - lower(x)), road = roadD[c], b = BASES[0];
  if (HOUSES.some(h => inOval(x, y, h, h.k === 'row' ? 1.7 : 1.3, .9))) return HOUSE;
  if (dr < HALF) return road < .8 ? GRASS : WATER;
  if (road < (thin[c] ? 1.2 : 1.7) || dr < 2.5 || offTrack(x, y) < 2.6) return GRASS;
  if (GLADES.some(([p, rx, ry]) => inOval(x, y, p, rx, ry)) || HOUSES.some(h => inOval(x, y, h, 3, 2.2)) || FIELDS.some(f => inOval(x, y, f, 3.5, 2.2))) return GRASS;
  /* 숲과 바위 무리도 비스듬히 보아 가로로 납작하다 */
  const wood = noise(x / 8, y / 5.4, 3) * .62 + noise(x / 3.4, y / 2.6, 5) * .38;
  if (inOval(x, y, b, 7.6, 6.4)) return x > b.x + 3.6 && hash(x, y, 8) < .26 ? TREE : GRASS;
  if (wood > .56 && hash(x, y, 8) < .72) return TREE;
  if (noise(x / 4.8, y / 3.4, 11) > .77 && hash(x, y, 13) < .55) return ROCK;
  return hash(x, y, 9) < .018 ? TREE : GRASS;
}
const T = new Uint8Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) T[y * N + x] = kindAt(x, y);

/* 기지에서 걸어서 닿는 칸만 갈 수 있는 곳으로 친다. 나무에 갇힌 빈칸은 숲으로 메우되 강둑은 비워 둔다 */
const open = new Uint8Array(N * N);
{
  const todo = [(BASES[0].y - 3) * N + BASES[0].x];
  open[todo[0]] = 1;
  while (todo.length) {
    const c = todo.pop(), x = c % N, y = (c - x) / N;
    for (const [i, j] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const k = j * N + i;
      if (i < 0 || j < 0 || i > E || j > E || open[k] || T[k]) continue;
      open[k] = 1; todo.push(k);
    }
  }
  for (let k = 0; k < N * N; k++) if (!T[k] && !open[k] && RIVERS.every(f => Math.abs((k - k % N) / N - f(k % N)) > 2.5)) T[k] = TREE;
}
/* 나무 바로 옆이라 몸을 숨길 만한 칸 */
const leaf = new Uint8Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (open[y * N + x]) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (T[(y + j) * N + x + i] === TREE && x + i >= 0 && x + i < N) leaf[y * N + x] = 1;
/* 나무, 바위, 집, 물에 바짝 붙은 칸과 선로 위. 전차와 장갑차는 몸이 넓어서 이런 칸을 되도록 피해 다니고 거기에 서지 않는다 */
const snug = new Uint8Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (open[y * N + x] && offTrack(x, y) < 1.5) snug[y * N + x] = 1; else if (open[y * N + x]) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (x + i >= 0 && x + i < N && T[(y + j) * N + x + i]) snug[y * N + x] = 1;
const cell = (x, y) => Math.max(0, Math.min(E, Math.round(y))) * N + Math.max(0, Math.min(E, Math.round(x)));
const blocked = (x, y) => x < -.5 || y < -.5 || x > E + .5 || y > E + .5 || !open[cell(x, y)];
/* (x, y)에서 가장 가까운, 갈 수 있는 자리. fat이면 몸이 넓어도 설 수 있는 자리다 */
function nearest(x, y, fat = false) {
  x = Math.max(0, Math.min(E, x)); y = Math.max(0, Math.min(E, y));
  const ok = c => open[c] && !(fat && snug[c]);
  if (ok(cell(x, y))) return { x, y };
  let best = null, bd = Infinity;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const d = (i - x) * (i - x) + (j - y) * (j - y);
    if (d < bd && ok(j * N + i)) { bd = d; best = { x: i, y: j }; }
  }
  return best;
}

/* ---------- 길 찾기 ---------- */
/* 기지와 건물과 광물은 뚫고 지나갈 수 없으니, 그 자리를 피해 돌아가는 길을 잡는다. 탈것(fat)은 몸이 넓어서 더 멀찍이 돈다.
   사람이 스쳐 가는 길을 탈것에게 주면 몸이 걸려 제자리에서 맴돈다 */
function heavy(sites, lots, fat) {
  const b = new Uint8Array(N * N);
  for (const p of BASES.concat(lots, sites)) {
    const [mx, my] = p.b ? [.3, .25] : wide(p) ? [.75, .5] : [.25, .2], rx = p.r[0] + (fat ? Math.max(mx, .7) : mx), ry = p.r[1] + (fat ? Math.max(my, .5) : my);
    for (let y = Math.max(0, Math.floor(p.y - ry)); y <= Math.min(E, p.y + ry); y++) for (let x = Math.max(0, Math.floor(p.x - rx)); x <= Math.min(E, p.x + rx); x++) if (inOval(x, y, p, rx, ry)) b[y * N + x] = 1;
  }
  return b;
}
/* 광물 자리는 판마다 다르고 건물은 두는 사람마다 다른 데 서서, 길도 그때그때 따로 잡는다. 규칙을 돌리기 전에 그 판의 것으로 맞춘다.
   lots는 양쪽 건물이다. 두 판을 번갈아 돌려도 길을 처음부터 다시 잡지 않게 몇 벌은 남겨 둔다 */
const EVERY = PLOTS.flat(), worlds = new Map();
let bulky, stout, flows, set = [-1, null];
function use(n, lots = EVERY) {
  const p = plan(n);
  if (set[0] === n && set[1] === lots) return p;
  const key = n + lots.map(l => ` ${l.x},${l.y}`).join('');
  let w = worlds.get(key);
  if (w) worlds.delete(key); else w = { bulky: heavy(p.sites, lots), stout: heavy(p.sites, lots, true), flows: new Map() };
  worlds.set(key, w);
  if (worlds.size > 6) worlds.delete(worlds.keys().next().value);
  ({ bulky, stout, flows } = w); set = [n, lots];
  return p;
}
/* 목적지까지 남은 거리를 칸마다 매긴다. 길 위는 가깝게 쳐서 되도록 길로 다닌다. 탈것(fat)은 바위나 나무 곁을 멀게 쳐서 돌아간다 */
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
function flow(goal, fat) {
  const key = goal * 2 + (fat ? 1 : 0), solid = fat ? stout : bulky;
  let f = flows.get(key);
  if (f) { flows.delete(key); flows.set(key, f); return f; }
  f = new Int32Array(N * N).fill(1e9); f[goal] = 0;
  const queue = [[goal]];
  for (let d = 0; d < queue.length; d++) for (const c of queue[d] || []) {
    if (f[c] !== d) continue;
    const x = c % N, y = (c - x) / N;
    DIRS.forEach(([dx, dy], k) => {
      const i = x + dx, j = y + dy, n = j * N + i;
      if (i < 0 || j < 0 || i > E || j > E || !open[n]) return;
      if (k > 3 && (!open[y * N + i] || !open[j * N + x])) return;
      const nd = d + (roadD[n] < .8 ? (k > 3 ? 14 : 10) : (k > 3 ? 25 : 18)) + solid[n] * 80 + (fat && snug[n] ? 34 : 0);
      if (nd < f[n]) { f[n] = nd; (queue[nd] = queue[nd] || []).push(n); }
    });
  }
  flows.set(key, f);
  if (flows.size > 40) flows.delete(flows.keys().next().value);
  return f;
}
use(0);
/* 몸의 반 너비 w를 생각해 곧장 걸어갈 수 있는가. 기지나 광물에 볼일이 있을 때만 그 자리를 밟는다 */
const SLIM = .28, BODY = .8;
function clear(ax, ay, bx, by, w = SLIM) {
  const solid = w < BODY ? bulky : stout, near = solid[cell(ax, ay)] || solid[cell(bx, by)];
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, n = Math.ceil(L / .3), px = -dy / L * w, py = dx / L * w;
  for (let i = 0; i <= n; i++) {
    const x = ax + dx * i / n, y = ay + dy * i / n;
    /* 몸이 넓으면 양옆만 보아서는 그 사이에 든 나무 한 그루를 놓친다 */
    if (blocked(x, y) || blocked(x + px, y + py) || blocked(x - px, y - py) || (!near && solid[cell(x, y)])) return false;
  }
  return true;
}
/* 부대 안의 한 사람이 a에서 b로 곧장 갈 수 있는가. 떠나는 자리와 닿는 자리 바로 곁은 몸 너비를 따지지 않아서, 나무 옆에 섰던 사람도 걸어 나온다 */
function free(ax, ay, bx, by, w = SLIM) {
  const near = bulky[cell(ax, ay)] || bulky[cell(bx, by)];
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, n = Math.ceil(L / .3), px = -dy / L * w, py = dx / L * w;
  for (let i = 1; i <= n; i++) {
    const k = i / n, x = ax + dx * k, y = ay + dy * k;
    if (blocked(x, y) || (!near && bulky[cell(x, y)])) return false;
    if (Math.min(k, 1 - k) * L > w && (blocked(x + px, y + py) || blocked(x - px, y - py))) return false;
  }
  return true;
}
/* 선로 위를 찍었으면 역 맞은편으로 비켜 선 자리. 선로에 서 있으면 열차에 치인다 */
function trackside(x, y) {
  for (const [p, q] of TRACKS) {
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / L / L)), a = p[0] + dx * k, b = p[1] + dy * k;
    if (Math.hypot(x - a, y - b) < 1.8) return { x: a - dy / L * 1.8, y: b + dx / L * 1.8 };
  }
  return { x, y };
}
/* (x, y)에서 목적지로 가려면 다음에 어디를 보고 걸어야 하는가 */
function guide(x, y, tx, ty, fat = false) {
  const w = fat ? BODY : SLIM;
  if (Math.hypot(tx - x, ty - y) < 6 && clear(x, y, tx, ty, w)) return { x: tx, y: ty };
  const goal = cell(tx, ty), f = flow(goal, fat);
  let c = cell(x, y), way = null;
  for (let k = 0; k < 6 && c !== goal; k++) {
    let next = -1, low = f[c];
    const cx = c % N, cy = (c - cx) / N;
    for (const [dx, dy] of DIRS) {
      const i = cx + dx, j = cy + dy, n = j * N + i;
      if (i < 0 || j < 0 || i > E || j > E || f[n] >= low) continue;
      if (dx && dy && (!open[cy * N + i] || !open[j * N + cx])) continue;
      low = f[n]; next = n;
    }
    if (next < 0) break;
    c = next;
    const on = roadD[c] < .8 && !(fat ? stout : bulky)[c] ? roadP[c] : [c % N, (c - c % N) / N];
    if (way && !clear(x, y, on[0], on[1], w)) break;
    /* 길 위에서는 굽은 데를 가로질러 풀밭으로 나가지 않는다 */
    if (way && roadD[cell(x, y)] < 1 && roadD[c] < .8 && roadD[cell((x + on[0]) / 2, (y + on[1]) / 2)] > .8) break;
    /* 이미 밟고 선 점이면 그다음 점을 본다. 여기서 목적지를 돌려주면 강이든 집이든 가로질러 곧장 걸어간다 */
    if (Math.hypot(on[0] - x, on[1] - y) > .05) way = { x: on[0], y: on[1] };
  }
  return way || { x: tx, y: ty };
}
/* 나무나 바위가 선 자리와 생김새. 칸 한가운데에서 조금씩 비켜 서 있다. 그림자는 땅에, 몸은 그 위에 따로 그려서 둘이 같은 값을 써야 한다 */
const rooted = (x, y) => [x + (hash(x, y, 51) - .5) * .8, y + (hash(x, y, 52) - .5) * .8 + .2, hash(x, y, 53), hash(x, y, 54)];
/* 목적지까지 걸어갈 길을 미리 따라가 본다. 꺾이는 점을 목적지부터 거꾸로 적는다 */
function trace(x, y, tx, ty, fat = false) {
  const path = [{ x, y }];
  for (let i = 0; i < 90 && !(x === tx && y === ty); i++) { const p = guide(x, y, tx, ty, fat); path.unshift(p); x = p.x; y = p.y; }
  return path;
}

const api = { SEC, N, E, FLAT, GRASS, TREE, ROCK, WATER, HOUSE, GOLD, BASES, LOT, PLOTS, RALLY, RAILS, railD, SPOTS, LAYOUTS, TRACKS, berth, plan, use, HOUSES, FIELDS, rooted, ROADS, TRAILS, RIVERS, BRIDGES, FORDS, HALF, T, open, leaf, snug, roadD, hash, noise, cell, nearest, blocked, clear, free, SLIM, BODY, flow, guide, trace, offTrack, trackside };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.World = api;
})(typeof self !== 'undefined' ? self : this);
