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
/* 캘 것들. 앞의 절반이 아래쪽 편 것이고, 맨 끝이 한가운데 금광이다. 철 말고는 모두 안개 속에 숨어 있다.
   r은 뚫고 지나갈 수 없는 크기 */
const SITES = both([
  { k: 'iron', x: 35.7, y: 64.6 }, { k: 'iron', x: 35.1, y: 67.1 }, { k: 'iron', x: 36, y: 69.5 },
  { k: 'coal', x: 41.2, y: 59.4 }, { k: 'coal', x: 21, y: 42.4 },
  { k: 'gold', x: 25.4, y: 68 }, { k: 'gold', x: 56.6, y: 65.4 }, { k: 'gold', x: 53, y: 44 }
]).concat({ k: 'gold', x: GOLD.x, y: GOLD.y, big: true });
for (const s of SITES) s.r = s.big ? [2.5, 1.15] : s.k === 'coal' ? [1.9, 1.05] : [.55, .5];
/* 부대가 모이는 자리. 기지에서 큰길로 나가는 어귀다 */
const RALLY = both([{ x: 37.1, y: 62.7 }]);
/* 작은 금맥은 도적이 지킨다. 가까운 곳일수록 수가 적다. ore는 광물 번호, side는 금맥의 어느 쪽에 천막을 쳤는가 */
const POSTS = [[1.75, -.5], [2.15, .35], [1.55, 1.2], [2.75, 1.1], [2.95, -.15]];
const CAMPS = both([{ x: 25.4, y: 68, n: 4, side: -1 }, { x: 56.6, y: 65.4, n: 3, side: 1 }, { x: 53, y: 44, n: 5, side: 1 }]).map((c, i) => {
  const far = i > 2, side = far ? -c.side : c.side, men = POSTS.slice(0, c.n).map(([x, y]) => ({ x: c.x + x * side, y: c.y + (far ? -y : y) }));
  return { ore: SITES.findIndex(s => s.x === c.x && s.y === c.y), x: c.x + 2.1 * side, y: c.y + (far ? -.4 : .4), side, men };
});
const HOUSES = both([
  { x: 16.5, y: 59.95, k: 'row' }, { x: 12.9, y: 58.15, k: 'cot' }, { x: 9.5, y: 56.45, k: 'cot' }, { x: 11.1, y: 61.05, k: 'cot' }, { x: 6.7, y: 58.85, k: 'row' },
  { x: 68.3, y: 45.75, k: 'row' }, { x: 71.9, y: 47.55, k: 'cot' }, { x: 72.8, y: 44.9, k: 'cot' }, { x: 65.5, y: 48.15, k: 'cot' }
]);
const FIELDS = both([{ x: 18.6, y: 65.8 }, { x: 5.4, y: 63.2 }, { x: 62, y: 41.4 }, { x: 77.4, y: 43.8 }]);

/* 큰길과 오솔길. 꺾이는 점만 적으면 모서리를 둥글린다 */
const ROADS = [
  [[40, 65.6], [40, 62.6], [36, 60.6], [34.8, 57], [35, 54], [44, 49.5], [45, 46.4], [40.6, 44.2], [40, 41]],
  [[36, 60.6], [31, 63.1], [23, 59.1], [17, 62.1], [5, 56.1], [-1, 59.1]],
  [[44, 49.5], [48, 47.5], [54, 50.5], [64, 45.5], [74, 50.5], [81, 47]]
].map(bend);
const TRAILS = [
  [[38.8, 62], [41.8, 60.5]],
  [[27, 61.1], [23.8, 62.7], [24, 65], [25.4, 67.7]],
  [[43.2, 67.6], [47.2, 69.6], [56.2, 65.1]],
  [[56.6, 65.2], [57.6, 62], [61, 60.3], [62, 55.5], [73, 50]],
  [[48, 47.5], [50, 45.6], [52.8, 44.2]],
  [[39.4, 41.1], [31, 45.3], [25, 42.3], [22.6, 43.5]],
  [[7, 57.1], [3, 55.1], [2.6, 52.2], [17, 45], [19.4, 43.8]]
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
const inOval = (x, y, p, rx, ry) => Math.hypot((x - p.x) / rx, (y - p.y) / ry) < 1;
const wide = s => s.r[0] > 1;
function kindAt(x, y) {
  if (y < GOLD.y || (y === GOLD.y && x < GOLD.x)) { x = E - x; y = E - y; }
  const c = y * N + x, dr = Math.abs(y - lower(x)), road = roadD[c], b = BASES[0];
  if (HOUSES.some(h => inOval(x, y, h, h.k === 'row' ? 1.7 : 1.3, .9))) return HOUSE;
  if (dr < HALF) return road < .8 ? GRASS : WATER;
  if (road < (thin[c] ? 1.2 : 1.7) || dr < 2.5) return GRASS;
  if (SITES.some(s => inOval(x, y, s, s.big ? 7 : wide(s) ? 4.6 : 3, s.big ? 5 : wide(s) ? 3.4 : 2.3))) return GRASS;
  if (CAMPS.some(c => inOval(x, y, c, 2.6, 2.4)) || HOUSES.some(h => inOval(x, y, h, 3, 2.2)) || FIELDS.some(f => inOval(x, y, f, 3.5, 2.2))) return GRASS;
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
for (const p of BASES.concat(SITES)) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  if (inOval(x, y, p, p.r[0] + (wide(p) ? .75 : .25), p.r[1] + (wide(p) ? .5 : .2))) bulky[y * N + x] = 1;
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
      const nd = d + (roadD[n] < .8 ? (k > 3 ? 14 : 10) : (k > 3 ? 25 : 18)) + bulky[n] * 80;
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

const api = { SEC, N, E, FLAT, GRASS, TREE, ROCK, WATER, HOUSE, GOLD, BASES, RALLY, SITES, CAMPS, HOUSES, FIELDS, ROADS, TRAILS, RIVERS, BRIDGES, FORDS, HALF, T, open, roadD, hash, noise, cell, nearest, clear, guide };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.World = api;
})(typeof self !== 'undefined' ? self : this);
