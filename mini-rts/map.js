/* 지도와 길 찾기. 한 화면(9×9칸)을 가로세로 9장씩 이어 붙인 81×81칸이다.
   가운데를 축으로 반 바퀴 돌리면 똑같아서 양쪽이 공평하다. 아래쪽 반만 적고 나머지는 돌려서 만든다. */
(function (root) {
'use strict';

const SEC = 9, N = SEC * 9, E = N - 1;
const GRASS = 0, TREE = 1, ROCK = 2, WATER = 3, HOUSE = 4;
const turn = p => Object.assign({}, p, { x: E - p.x, y: E - p.y });
const both = list => list.concat(list.map(turn));

const GOLD = { x: 40, y: 40 };
const BASES = both([{ x: 40, y: 67 }]);
const ORES = both([{ x: 35.7, y: 64.6 }, { x: 35.1, y: 67.1 }, { x: 36, y: 69.5 }]);
const VILLAGES = both([{ x: 11, y: 60 }, { x: 69, y: 48 }]);
const HOUSES = both([
  { x: 8.6, y: 57.4, k: 'row' }, { x: 13.4, y: 57.2, k: 'cot' }, { x: 9.2, y: 62.8, k: 'cot' }, { x: 14, y: 63, k: 'cot' },
  { x: 66.6, y: 45.6, k: 'cot' }, { x: 71.4, y: 45.2, k: 'row' }, { x: 67.4, y: 51, k: 'cot' }, { x: 72, y: 50.8, k: 'cot' }
]);
const FIELDS = both([{ x: 18.6, y: 57.6 }, { x: 5, y: 66 }, { x: 61.4, y: 44.6 }, { x: 76, y: 53.5 }]);

/* 길. 점들을 부드럽게 잇는다 */
const ROADS = [
  [[40, 66], [40, 63.6], [38, 60.5], [37, 57], [38, 53], [40.6, 50], [42.4, 47], [41.6, 44], [40, 41]],
  [[38, 60.5], [32, 61.6], [25, 59.4], [18, 61], [11, 60], [4, 61]],
  [[40.6, 50], [47, 48.4], [54, 50.2], [62, 47.4], [69, 48], [77, 46.6]]
].map(smooth);
for (const r of ROADS.slice()) ROADS.push(r.map(([x, y]) => [E - x, E - y]));
function smooth(p) {
  const out = [], last = p.length - 1;
  for (let i = 0; i < last; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(last, i + 2)];
    const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, at = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  return out.concat([p[last]]);
}

/* 강. 다리는 큰길에 하나, 걸어서 건너는 여울은 양옆에 하나씩 */
const FORDS = [15, 65], HALF = 1.3;
const lower = x => 54.8 + 1.3 * Math.sin(x * .17 + 1) + .7 * Math.sin(x * .41);
const RIVERS = [lower, x => E - lower(E - x)];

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
/* 칸마다 길까지의 거리와, 길 한가운데에서 가장 가까운 점 */
const roadD = new Float32Array(N * N).fill(99), roadP = [];
for (const r of ROADS) for (const [x, y] of r) {
  for (let j = Math.max(0, Math.ceil(y - 3)); j <= Math.min(E, y + 3); j++) for (let i = Math.max(0, Math.ceil(x - 3)); i <= Math.min(E, x + 3); i++) {
    const d = Math.hypot(i - x, j - y), c = j * N + i;
    if (d < roadD[c]) { roadD[c] = d; roadP[c] = [x, y]; }
  }
}
const inOval = (x, y, p, rx, ry) => Math.hypot((x - p.x) / rx, (y - p.y) / ry) < 1;
function kindAt(x, y) {
  if (y < GOLD.y || (y === GOLD.y && x < GOLD.x)) { x = E - x; y = E - y; }
  const c = y * N + x, dr = Math.abs(y - lower(x)), road = roadD[c];
  if (HOUSES.some(h => inOval(x, y, h, 1.7, 1))) return HOUSE;
  if (dr < HALF) return road < 1 || FORDS.some(f => Math.abs(x - f) < 1.3) ? GRASS : WATER;
  if (road < 1.7 || dr < 2.3 || inOval(x, y, GOLD, 6, 5)) return GRASS;
  if (VILLAGES.some(v => inOval(x, y, v, 6.5, 5.5)) || FIELDS.some(f => inOval(x, y, f, 3.4, 2.4))) return GRASS;
  const b = BASES[0], wood = noise(x / 7, y / 7, 3) * .62 + noise(x / 3, y / 3, 5) * .38;
  if (inOval(x, y, b, 7.4, 7)) return x > b.x + 3.4 && hash(x, y, 8) < .3 ? TREE : GRASS;
  if (wood > .57 && hash(x, y, 8) < .72) return TREE;
  if (noise(x / 4.2, y / 4.2, 11) > .77 && hash(x, y, 13) < .55) return ROCK;
  return hash(x, y, 9) < .018 ? TREE : GRASS;
}
const T = new Uint8Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) T[y * N + x] = kindAt(x, y);

/* 기지에서 걸어서 닿는 칸만 갈 수 있는 곳으로 친다. 나무에 갇힌 빈칸은 숲으로 메운다 */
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
  for (let k = 0; k < N * N; k++) if (!T[k] && !open[k]) T[k] = TREE;
}
const cell = (x, y) => Math.max(0, Math.min(E, Math.round(y))) * N + Math.max(0, Math.min(E, Math.round(x)));
const blocked = (x, y) => x < -.5 || y < -.5 || x > E + .5 || y > E + .5 || !open[cell(x, y)];
/* (x, y)에서 가장 가까운, 걸어서 갈 수 있는 자리 */
function nearest(x, y) {
  x = Math.max(0, Math.min(E, x)); y = Math.max(0, Math.min(E, y));
  if (open[cell(x, y)]) return { x, y };
  let best = null, bd = Infinity;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const d = (i - x) * (i - x) + (j - y) * (j - y);
    if (open[j * N + i] && d < bd) { bd = d; best = { x: i, y: j }; }
  }
  return best;
}

/* ---------- 길 찾기 ---------- */
/* 기지와 광물은 뚫고 지나갈 수 없으니, 그 자리를 피해 돌아가는 길을 잡는다 */
const bulky = new Uint8Array(N * N);
for (const [list, rx, ry] of [[BASES, 2.7, 1.6], [[GOLD], 2.7, 1.6], [ORES, .8, .7]]) for (const p of list) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot((x - p.x) / rx, (y - p.y) / ry) < 1) bulky[y * N + x] = 1;
}
/* 목적지까지 남은 거리를 칸마다 매긴다. 길 위는 가깝게 쳐서 되도록 길로 다닌다 */
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const flows = new Map();
function flow(goal) {
  let f = flows.get(goal);
  if (f) { flows.delete(goal); flows.set(goal, f); return f; }
  f = new Int32Array(N * N).fill(1e9); f[goal] = 0;
  const queue = [[goal]];
  for (let d = 0; d < queue.length; d++) for (const c of queue[d] || []) {
    if (f[c] !== d) continue;
    const x = c % N, y = (c - x) / N;
    DIRS.forEach(([dx, dy], k) => {
      const i = x + dx, j = y + dy, n = j * N + i;
      if (i < 0 || j < 0 || i > E || j > E || !open[n]) return;
      if (k > 3 && (!open[y * N + i] || !open[j * N + x])) return;
      const nd = d + (roadD[n] < .8 ? (k > 3 ? 14 : 10) : (k > 3 ? 20 : 14)) + bulky[n] * 80;
      if (nd < f[n]) { f[n] = nd; (queue[nd] = queue[nd] || []).push(n); }
    });
  }
  flows.set(goal, f);
  if (flows.size > 40) flows.delete(flows.keys().next().value);
  return f;
}
/* 몸 너비를 생각해 곧장 걸어갈 수 있는가. 기지나 광물에 볼일이 있을 때만 그 자리를 밟는다 */
function clear(ax, ay, bx, by) {
  const near = bulky[cell(ax, ay)] || bulky[cell(bx, by)];
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, n = Math.ceil(L / .3), px = -dy / L * .28, py = dx / L * .28;
  for (let i = 0; i <= n; i++) {
    const x = ax + dx * i / n, y = ay + dy * i / n;
    if (blocked(x + px, y + py) || blocked(x - px, y - py) || (!near && bulky[cell(x, y)])) return false;
  }
  return true;
}
/* (x, y)에서 목적지로 가려면 다음에 어디를 보고 걸어야 하는가 */
function guide(x, y, tx, ty) {
  if (Math.hypot(tx - x, ty - y) < 6 && clear(x, y, tx, ty)) return { x: tx, y: ty };
  const goal = cell(tx, ty), f = flow(goal);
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
    const on = roadD[c] < .8 && !bulky[c] ? roadP[c] : [c % N, (c - c % N) / N];
    if (way && !clear(x, y, on[0], on[1])) break;
    /* 길 위에서는 굽은 데를 가로질러 풀밭으로 나가지 않는다 */
    if (way && roadD[cell(x, y)] < 1 && roadD[c] < .8 && roadD[cell((x + on[0]) / 2, (y + on[1]) / 2)] > .8) break;
    way = { x: on[0], y: on[1] };
  }
  return way && Math.hypot(way.x - x, way.y - y) > .05 ? way : { x: tx, y: ty };
}

const api = { SEC, N, E, GRASS, TREE, ROCK, WATER, HOUSE, GOLD, BASES, ORES, VILLAGES, HOUSES, FIELDS, ROADS, RIVERS, FORDS, HALF, T, open, roadD, hash, noise, cell, nearest, clear, guide };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.World = api;
})(typeof self !== 'undefined' ? self : this);
