/* 60초 광산 본체. 숫자는 config.js, 그림은 sprites.js에 있다.
   차례: 도구, 저장, 소리, 덱 화면, 층 만들기, 한 판 진행, 그리기, 조작, 시작 */
'use strict';
{
/* ================= 도구 ================= */
const $ = id => document.getElementById(id);
const T = 16, FLOOR = 0, DIRT = 1, ROCK = 2, ORE = 3, BED = 4;
const W = CFG.map.w, H = CFG.map.h;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const hash = (c, r, k = 0) => {
  let h = Math.imul(c, 374761393) + Math.imul(r, 668265263) + Math.imul(k, 1442695041) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
/* many, more, from 규칙대로 하나를 뽑는다 */
const draw1 = (list, f) => {
  const ok = list.filter(o => f >= o.from).map(o => [o, Math.max(3, o.many + o.more * (f - o.from))]);
  let n = rnd(0, ok.reduce((s, o) => s + o[1], 0));
  for (const [o, w] of ok) if ((n -= w) <= 0) return o;
  return ok[0][0];
};
const canvas = (w, h) => {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return cv;
};
const urls = new Map();
const url = k => {
  if (!urls.has(k)) urls.set(k, (SPR[k] || SPR.ore[k]).toDataURL());
  return urls.get(k);
};
const img = k => `<img src="${url(k)}" alt="">`;
const cardOf = id => CARDS.find(c => c.id === id);

/* ================= 저장 ================= */
const KEY = 'sixty-mine-1';
const fresh = () => ({
  v: 1, gold: 0, lv: Object.fromEntries(CARDS.filter(c => !c.price).map(c => [c.id, 1])),
  deck: [...CFG.deck.start], best: { floor: 0, gold: 0 }, mute: false, runs: 0, pending: 0,
});
const tidy = s => {
  const f = fresh();
  if (!s || s.v !== 1) return f;
  const o = { ...f, ...s, lv: { ...f.lv, ...s.lv }, best: { ...f.best, ...s.best } };
  o.deck = (o.deck || []).filter(id => cardOf(id) && o.lv[id]).slice(0, CFG.deck.size);
  /* 판 도중에 창을 닫았으면 그때까지 캔 금화를 돌려준다 */
  o.gold += o.pending; o.pending = 0;
  return o;
};
let save = tidy((() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })());
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장이 막힌 브라우저 */ } };

/* ================= 소리 ================= */
let ac = null, noiseBuf = null;
const wake = () => {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  } catch { ac = null; }
};
const env = (vol, dur, at) => {
  const g = ac.createGain(), t = ac.currentTime + at;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(ac.destination);
  return [g, t];
};
const tone = (f, dur, { to = f, type = 'square', vol = 0.05, at = 0 } = {}) => {
  if (!ac || save.mute) return;
  const [g, t] = env(vol, dur, at), o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  o.connect(g); o.start(t); o.stop(t + dur);
};
const hiss = (dur, freq, { vol = 0.12, at = 0 } = {}) => {
  if (!ac || save.mute) return;
  const [g, t] = env(vol, dur, at), s = ac.createBufferSource(), f = ac.createBiquadFilter();
  s.buffer = noiseBuf;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  s.connect(f); f.connect(g); s.start(t, Math.random() * 0.2, dur);
};
const snd = {
  tick: () => { hiss(0.05, 2400); tone(rnd(300, 360), 0.04, { vol: 0.02 }); },
  crash: () => { hiss(0.16, 700, { vol: 0.22 }); tone(120, 0.1, { to: 60, type: 'triangle', vol: 0.09 }); },
  gem: n => { const f = 660 + n * 110; tone(f, 0.07, { vol: 0.035 }); tone(f * 1.5, 0.12, { vol: 0.035, at: 0.06 }); },
  slap: () => { hiss(0.07, 1100, { vol: 0.2 }); tone(200, 0.07, { to: 110, vol: 0.05 }); },
  kill: () => { tone(420, 0.16, { to: 90, vol: 0.06 }); hiss(0.12, 900); },
  hurt: () => { tone(190, 0.26, { to: 60, type: 'sawtooth', vol: 0.09 }); },
  card: () => { tone(520, 0.06, { vol: 0.04 }); tone(780, 0.1, { vol: 0.04, at: 0.05 }); },
  boom: () => { hiss(0.45, 260, { vol: 0.5 }); tone(110, 0.4, { to: 30, type: 'triangle', vol: 0.22 }); },
  zap: () => { tone(1400, 0.16, { to: 180, type: 'sawtooth', vol: 0.06 }); hiss(0.12, 4000); },
  open: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, { vol: 0.045, at: i * 0.08 })),
  down: () => { tone(500, 0.35, { to: 130, type: 'triangle', vol: 0.12 }); },
  beep: () => tone(880, 0.07, { vol: 0.045 }),
  over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.12, at: i * 0.16 })),
  buy: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.1, { vol: 0.045, at: i * 0.06 })),
  no: () => tone(150, 0.14, { vol: 0.05 }),
};

/* ================= 덱 화면 ================= */
let mode = 'lobby', sel = save.deck[0] || CARDS[0].id, swap = null;

const pips = lv => `<span class="lv">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</span>`;
const cardHtml = (c, where) => {
  const lv = save.lv[c.id];
  const cls = ['card', c.type, c.id === sel ? 'sel' : '', lv ? '' : 'shut', where === 'all' && save.deck.includes(c.id) ? 'in' : ''].join(' ');
  return `<button class="${cls}" id="${where}-${c.id}" data-id="${c.id}" aria-label="${c.name}, ${TYPES[c.type]} 카드${lv ? `, ${lv}단계` : `, 금화 ${c.price}`}">
    <span class="art">${img(c.id)}</span><b>${c.name}</b>${lv ? pips(lv) : `<span class="price">${c.price}</span>`}</button>`;
};
function lobby() {
  $('gold').textContent = save.gold;
  $('best').textContent = save.best.floor ? `최고 기록 지하 ${save.best.floor}층, 금화 ${save.best.gold}` : '덱을 짜고 들어가라';
  $('count').textContent = `${CFG.deck.size}장 중 ${save.deck.length}장`;
  $('deck').className = 'row' + (swap ? ' swap' : '');
  $('deck').innerHTML = Array.from({ length: CFG.deck.size }, (_, i) =>
    save.deck[i] ? cardHtml(cardOf(save.deck[i]), 'deck') : '<div class="slot">비었다</div>').join('');
  $('all').innerHTML = CARDS.map(c => cardHtml(c, 'all')).join('');
  $('enter').disabled = !save.deck.length;
  info();
}
function info() {
  const c = cardOf(sel), lv = save.lv[c.id] || 0, inDeck = save.deck.includes(c.id);
  const cost = lv ? CFG.upCost[lv - 1] : c.price;
  const cool = c.cool ? `${c.cool}초마다 쓸 수 있다.` : '늘 켜져 있다.';
  const left = !lv ? `<button class="btn sub" disabled>덱에 넣기</button>`
    : `<button class="btn sub" data-do="${inDeck ? 'out' : 'in'}">${inDeck ? '덱에서 빼기' : swap ? '그만두기' : '덱에 넣기'}</button>`;
  const right = lv >= 5 ? `<button class="btn" disabled>최고 단계</button>`
    : `<button class="btn" data-do="buy" ${save.gold < cost ? 'disabled' : ''}>${lv ? '강화' : '사기'} <img src="${url('coin')}" width="20" height="20" alt="금화"> ${cost}</button>`;
  $('info').className = 'box ' + c.type;
  $('info').innerHTML = `<span class="art">${img(c.id)}</span>
    <div><h3>${c.name} <span>${TYPES[c.type]}${lv ? `, ${lv}단계` : ''}</span></h3>
    <p>${swap ? '덱에서 뺄 카드를 눌러라.' : `${c.text(c.val[Math.max(0, lv - 1)])} ${cool}`}</p></div>
    <div class="act">${left}${right}</div>`;
}
const tapCard = (e, where) => {
  const b = e.target.closest('[data-id]');
  if (!b) return;
  if (swap && where === 'deck') {
    save.deck[save.deck.indexOf(b.dataset.id)] = swap;
    swap = null; keep(); snd.card();
  } else {
    swap = null; sel = b.dataset.id; snd.tick();
  }
  lobby();
  $(`${where}-${where === 'deck' ? save.deck.find(id => id === sel) || sel : sel}`)?.focus({ preventScroll: true });
};
$('deck').addEventListener('click', e => tapCard(e, 'deck'));
$('all').addEventListener('click', e => tapCard(e, 'all'));
$('info').addEventListener('click', e => {
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (!what) return;
  if (what === 'out') { save.deck = save.deck.filter(id => id !== sel); snd.card(); }
  if (what === 'in') {
    if (swap) swap = null;
    else if (save.deck.length < CFG.deck.size) { save.deck.push(sel); snd.card(); }
    else { swap = sel; snd.tick(); }
  }
  if (what === 'buy') {
    const lv = save.lv[sel] || 0, cost = lv ? CFG.upCost[lv - 1] : cardOf(sel).price;
    if (save.gold < cost) return snd.no();
    save.gold -= cost;
    save.lv[sel] = lv + 1;
    snd.buy();
  }
  keep(); lobby();
  $('info').querySelector(`[data-do="${what === 'buy' ? 'buy' : 'in'}"],[data-do="out"]`)?.focus({ preventScroll: true });
});

/* 덱 화면 위쪽 그림: 노을 진 산과 광산 입구 */
const sceneCv = $('scene'), sg = sceneCv.getContext('2d');
let sw = 0, sh = 0;
function scene(t) {
  const g = sg, w = sw, h = sh, R = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b)); };
  if (!w) return;
  if (calm) t = 1;
  const gy = h - 15;
  ['#f29a86', '#f6aa90', '#f9ba9b', '#fccba8', '#ffdcb8', '#ffe8cb'].forEach((c, i, a) => R(c, 0, i * gy / a.length, w, gy / a.length + 1));
  g.fillStyle = '#fff6e0';
  g.beginPath(); g.arc(w * 0.36, gy - 26, 13, 0, 7); g.fill();
  for (let i = 0; i < 4; i++) {
    const x = (i * 61 + t * (2 + i % 2)) % (w + 50) - 40, y = 26 + i * 9 % 25;
    R('#ffeedb', x, y, 26, 3); R('#ffeedb', x + 6, y - 3, 13, 3);
  }
  const ridge = (c, base, amp, k, step) => {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, h);
    for (let x = 0, i = 0; x <= w + step; x += step, i++) g.lineTo(x, base - amp * (i % 2 ? 0.35 + 0.65 * hash(i, k) : 0.15 * hash(i, k)));
    g.lineTo(w, h); g.fill();
  };
  ridge('#e39a90', gy - 8, 34, 3, 19);
  ridge('#c17583', gy - 2, 30, 8, 15);
  /* 광산이 있는 산 */
  const ex = Math.round(w * 0.71);
  g.fillStyle = '#7a4668'; g.beginPath();
  [[ex - 62, gy], [ex - 44, gy - 20], [ex - 30, gy - 26], [ex - 14, gy - 50], [ex + 4, gy - 57], [ex + 22, gy - 47], [ex + 40, gy - 52], [w + 8, gy - 30], [w + 8, gy]].forEach(p => g.lineTo(...p));
  g.fill();
  g.fillStyle = '#935979'; g.beginPath();
  [[ex - 14, gy - 50], [ex + 4, gy - 57], [ex - 2, gy - 44], [ex - 12, gy - 36], [ex - 24, gy - 22], [ex - 44, gy - 20], [ex - 30, gy - 26]].forEach(p => g.lineTo(...p));
  g.fill();
  R('#45273f', 0, gy, w, 20);
  R('#a4677f', 0, gy, w, 2);
  for (let i = 0; i < w / 7; i++) R(i % 3 ? '#5b3552' : '#6d4160', i * 7 + hash(i, 2) * 5, gy + 5 + hash(i, 5) * 8, 3, 1);
  /* 입구 */
  R('#1f1020', ex - 15, gy - 27, 30, 28); R('#1f1020', ex - 11, gy - 30, 22, 4);
  const blink = t % 4 < 0.16 ? 0 : 1;
  if (blink) { R('#e0483f', ex - 5, gy - 13, 2, 2); R('#e0483f', ex + 1, gy - 13, 2, 2); }
  if (t % 5.3 > 0.2) { R('#ffd55e', ex + 6, gy - 7, 1, 2); R('#ffd55e', ex + 9, gy - 7, 1, 2); }
  for (const x of [ex - 19, ex + 14]) { R('#1f1020', x - 1, gy - 32, 7, 33); R('#9c6440', x, gy - 31, 5, 31); R('#c08455', x, gy - 31, 1, 31); R('#643b2a', x + 4, gy - 31, 1, 31); }
  R('#1f1020', ex - 23, gy - 37, 46, 7); R('#9c6440', ex - 22, gy - 36, 44, 5); R('#c08455', ex - 22, gy - 36, 44, 1); R('#643b2a', ex - 22, gy - 32, 44, 1);
  g.globalAlpha = 0.28;
  g.fillStyle = '#ffd55e';
  for (const x of [ex - 16, ex + 17]) { g.beginPath(); g.arc(x, gy - 24, 8 + (calm ? 0 : Math.sin(t * 7 + x) * 0.7), 0, 7); g.fill(); }
  g.globalAlpha = 1;
  for (const x of [ex - 16, ex + 17]) { R('#1f1020', x - 3, gy - 28, 6, 8); R('#fff2a8', x - 2, gy - 26, 4, 5); }
  /* 철길과 수레 */
  for (let x = 4; x < ex + 14; x += 8) R('#643b2a', x, gy + 3, 4, 3);
  R('#cfc6d2', 0, gy + 2, ex + 14, 1); R('#5f5468', 0, gy + 5, ex + 14, 1);
  const cx = Math.round(w * 0.4);
  g.drawImage(SPR.ore.gold, cx - 3, gy - 24); g.drawImage(SPR.ore.diamond, cx + 7, gy - 22);
  R('#1f1020', cx - 2, gy - 13, 26, 12); R('#968b9e', cx - 1, gy - 12, 24, 9); R('#cfc6d2', cx - 1, gy - 12, 24, 2); R('#5f5468', cx - 1, gy - 5, 24, 2);
  for (const x of [cx + 1, cx + 15]) { R('#1f1020', x, gy - 4, 7, 7); R('#968b9e', x + 2, gy - 2, 3, 3); }
  /* 광부 */
  const mx = Math.round(w * 0.17), bob = calm ? 0 : Math.floor(t * 1.6) % 2;
  R('#2b1728', mx + 2, gy, 13, 2);
  g.save(); g.translate(mx + 2, gy - 10 + bob); g.rotate(-1.9); g.drawImage(SPR.pick, -1, -10); g.restore();
  g.drawImage(SPR.miner.r[0], mx, gy - 15 + bob, 16, 16 - bob);
}

/* ================= 층 만들기 ================= */
const mat = (top, light, dark, front) => ({ top, light, dark, front });
const THEMES = [
  { name: '흙굴', from: 1, floor: '#523849', speck: '#604456', shade: '#3b2636', rock: mat('#94717f', '#b08e9a', '#735464', '#614453'), dirt: mat('#b8835b', '#d3a077', '#935f41', '#7f4f3a'), bed: mat('#2f1d2b', '#3d2838', '#24141f', '#24141f') },
  { name: '얼음굴', from: 4, floor: '#34506b', speck: '#40607d', shade: '#263c53', rock: mat('#6b93ae', '#93b9ce', '#4d718c', '#41617b'), dirt: mat('#bfdae2', '#e0f1f4', '#93b5c4', '#7899ac'), bed: mat('#1b2d40', '#26394f', '#132131', '#132131') },
  { name: '불굴', from: 7, floor: '#57302d', speck: '#683c35', shade: '#3f1f20', rock: mat('#965650', '#b87268', '#713c3a', '#5f3132'), dirt: mat('#d17848', '#eb9a66', '#a35432', '#87432b'), bed: mat('#2c1418', '#3b1d20', '#1f0c10', '#1f0c10') },
];
const MOVES = [[0, 1], [1, 0], [0, -1], [-1, 0]];
let run = null;

const at = (c, r) => c < 0 || r < 0 || c >= W || r >= H ? BED : run.kind[r * W + c];
const solid = (c, r) => at(c, r) !== FLOOR;
const lvVal = id => run.deck.includes(id) ? cardOf(id).val[save.lv[id] - 1] : 0;

function newRun() {
  run = {
    floor: 0, time: CFG.time.start, gold: 0, ore: {}, kills: 0, clock: 0,
    deck: [...save.deck], cool: {}, buff: { drill: 0, saw: 0, freeze: 0 }, p: null, moved: 0, dug: 0,
  };
  makeFloor();
}
function makeFloor() {
  const f = ++run.floor, n = W * H;
  Object.assign(run, {
    th: [...THEMES].reverse().find(t => f >= t.from),
    kind: new Uint8Array(n), hp: new Float32Array(n), max: new Float32Array(n), what: new Array(n), rub: new Uint8Array(n),
    need: { ore: CFG.goal.ore(f), mon: CFG.goal.mon(f) }, got: { ore: 0, mon: 0 }, open: false,
    mon: [], bits: [], notes: [], bombs: [], rays: [], dist: new Int16Array(n), thinkAt: 0, spawnAt: 14, shake: 0, fade: { t: 0, dir: 1 },
  });
  const set = (c, r, k) => { if (c > 0 && r > 0 && c < W - 1 && r < H - 1) run.kind[r * W + c] = k; };
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const edge = !c || !r || c === W - 1 || r === H - 1;
    run.kind[r * W + c] = edge ? BED : hash(c >> 1, r >> 1, f * 7 + run.gold) * 0.7 + Math.random() * 0.3 < 0.42 ? DIRT : ROCK;
  }
  const sc = W >> 1, sr = 2;
  for (let r = sr - 1; r <= sr + 1; r++) for (let c = sc - 1; c <= sc + 1; c++) set(c, r, FLOOR);
  /* 술 취한 굴착꾼 셋이 돌아다니며 길을 판다 */
  for (let i = 0; i < 3; i++) {
    let c = sc, r = sr, d = MOVES[i];
    for (let k = 0; k < 34; k++) {
      if (Math.random() < 0.45) d = pickOne([MOVES[0], MOVES[0], ...MOVES]);
      c = clamp(c + d[0], 1, W - 2); r = clamp(r + d[1], 1, H - 2);
      set(c, r, FLOOR);
    }
  }
  for (let i = 0; i < 4; i++) {
    const c = ri(2, W - 5), r = ri(5, H - 5), w = ri(2, 4), h = ri(2, 3);
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) set(x, y, FLOOR);
  }
  /* 계단은 아래쪽 셋째 줄 안에서 고른다 */
  const tc = ri(2, W - 3), tr = ri(H - 5, H - 3);
  for (let r = tr - 1; r <= tr + 1; r++) for (let c = tc - 1; c <= tc + 1; c++) if (r === tr || c === tc) set(c, r, FLOOR);
  run.stair = [tc, tr];

  const cells = k => { const a = []; for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) if ((at(c, r) !== FLOOR) === k) a.push([c, r]); return a; };
  let left = run.need.ore + CFG.extraOre;
  for (const [c, r] of shuffle(cells(true))) {
    if (left <= 0) break;
    if (at(c, r) === ORE) continue;
    const o = draw1(ORES, f);
    for (const [x, y] of [[c, r], ...shuffle(MOVES.map(m => [c + m[0], r + m[1]]))].slice(0, ri(1, 3))) {
      if (left > 0 && (at(x, y) === ROCK || at(x, y) === DIRT)) { set(x, y, ORE); run.what[y * W + x] = o; left--; }
    }
  }
  for (let i = 0; i < n; i++) {
    const k = run.kind[i];
    run.hp[i] = run.max[i] = k === ORE ? run.what[i].hp + Math.floor((f - 1) * 0.34)
      : k === DIRT ? ROCKS.dirt.hp + ROCKS.dirt.deep * (f - 1) : k === ROCK ? ROCKS.rock.hp + ROCKS.rock.deep * (f - 1) : 1;
  }
  run.p = { x: (sc + 0.5) * T, y: (sr + 0.5) * T, r: 4.5, dir: 'd', sw: 0, swing: 0, safe: 1.5, moving: false, target: null, kt: 0, kx: 0, ky: 0 };
  for (let i = 0; i < run.need.mon + CFG.extraMon; i++) spawn(5);

  run.map = canvas(W * T, H * T);
  run.mg = run.map.getContext('2d');
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) paint(c, r);
  save.pending = run.gold; keep();
  say(`지하 ${f}층`, run.th.name);
}
function spawn(far) {
  const p = run.p, spots = [];
  for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++)
    if (!solid(c, r) && Math.hypot((c + 0.5) * T - p.x, (r + 0.5) * T - p.y) > far * T) spots.push([c, r]);
  if (!spots.length) return;
  const [c, r] = pickOne(spots), k = draw1(MONS, run.floor);
  run.mon.push({ k, x: (c + 0.5) * T, y: (r + 0.5) * T, r: Math.min(k.size, 6.5), hp: k.hp * (1 + CFG.monGrow * (run.floor - 1)), t: rnd(0, 9), flash: 0, kt: 0, kx: 0, ky: 0, way: rnd(0, 7), left: false, smash: 0 });
}

/* 한 칸 그리기. 아래가 뚫린 바위는 앞면이 보이게 그려 높이를 살린다 */
const CRACK = [[8, 8, 6, 6, 5, 3], [8, 8, 11, 7, 13, 9], [8, 8, 7, 11, 9, 14], [8, 8, 4, 9, 2, 8]];
function paint(c, r) {
  if (c < 0 || r < 0 || c >= W || r >= H) return;
  const g = run.mg, th = run.th, i = r * W + c, k = run.kind[i], x = c * T, y = r * T;
  const R = (col, a, b, w, h) => { g.fillStyle = col; g.fillRect(x + a, y + b, w, h); };
  if (k === FLOOR) {
    R(th.floor, 0, 0, T, T);
    for (let j = 0; j < 3; j++) R(th.speck, Math.floor(hash(c, r, j) * 13), Math.floor(hash(c, r, j + 9) * 14), j ? 2 : 3, 1);
    if (run.rub[i]) for (let j = 0; j < 5; j++) R(j % 2 ? th.rock.dark : th.rock.front, 2 + Math.floor(hash(c, r, j + 20) * 11), 3 + Math.floor(hash(c, r, j + 30) * 11), 2, j % 2 ? 1 : 2);
    if (solid(c, r - 1)) R(th.shade, 0, 0, T, 4);
    if (solid(c - 1, r)) R(th.shade, 0, 0, 2, T);
    if (run.stair[0] === c && run.stair[1] === r) {
      R('#1f1020', 0, 0, T, T);
      if (run.open) ['#ffd55e', '#ee9440', '#a14a2a', '#5b2a35', '#33162a'].forEach((col, j) => { R(col, 1 + j, 1 + j * 3, T - 2 - j * 2, 2); });
      else {
        for (let j = 0; j < 3; j++) { R('#9c6440', 1, 1 + j * 5, 14, 4); R('#c08455', 1, 1 + j * 5, 14, 1); }
        R('#5f5468', 3, 1, 2, 14); R('#5f5468', 11, 1, 2, 14); R('#1f1020', 6, 6, 4, 4); R('#ffd55e', 7, 7, 2, 2);
      }
    }
    return;
  }
  const m = k === BED ? th.bed : k === DIRT ? th.dirt : th.rock, front = !solid(c, r + 1);
  R(m.top, 0, 0, T, T);
  for (let j = 0; j < (k === DIRT ? 6 : 3); j++) {
    const a = Math.floor(hash(c, r, j + 40) * 13), b = Math.floor(hash(c, r, j + 50) * (front ? 7 : 13));
    R(j % 2 ? m.light : m.dark, a, b, k === DIRT ? 2 : 3, k === DIRT ? 2 : 1);
  }
  if (!solid(c, r - 1)) R(m.light, 0, 0, T, 2);
  if (!solid(c - 1, r)) R(m.light, 0, 0, 1, T);
  if (!solid(c + 1, r)) R(m.dark, T - 1, 0, 1, T);
  if (front) {
    R(m.front, 0, 9, T, 7); R(m.dark, 0, 9, T, 1); R('#1f1020', 0, 15, T, 1);
    R(m.dark, 3 + Math.floor(hash(c, r, 3) * 4), 10, 1, 4); R(m.dark, 10 + Math.floor(hash(c, r, 4) * 4), 11, 1, 4);
  }
  if (k === ORE) g.drawImage(SPR.ore[run.what[i].id], x, y);
  const hurt = Math.ceil((1 - run.hp[i] / run.max[i]) * CRACK.length);
  for (let j = 0; j < hurt; j++) {
    const q = CRACK[j];
    for (let s = 0; s < 4; s += 2) for (let n = 0; n <= 5; n++) R('#1f1020', Math.round(q[s] + (q[s + 2] - q[s]) * n / 5), Math.round(q[s + 1] + (q[s + 3] - q[s + 1]) * n / 5), 1, 1);
  }
}
const repaint = (c, r) => { for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) paint(x, y); };

/* ================= 한 판 진행 ================= */
const inp = { x: 0, y: 0 };

/* 벽에 막히며 걷기. 어느 쪽이 막혔는지 돌려준다 */
function walk(b, dx, dy, fly) {
  const s = b.r, hit = { x: false, y: false };
  const wall = (c, r) => fly ? at(c, r) === BED : solid(c, r);
  if (dx) {
    let x = b.x + dx;
    const c = Math.floor((x + Math.sign(dx) * s) / T);
    if (wall(c, Math.floor((b.y - s + 0.01) / T)) || wall(c, Math.floor((b.y + s - 0.01) / T))) { x = dx > 0 ? c * T - s - 0.001 : (c + 1) * T + s + 0.001; hit.x = true; }
    b.x = x;
  }
  if (dy) {
    let y = b.y + dy;
    const r = Math.floor((y + Math.sign(dy) * s) / T);
    if (wall(Math.floor((b.x - s + 0.01) / T), r) || wall(Math.floor((b.x + s - 0.01) / T), r)) { y = dy > 0 ? r * T - s - 0.001 : (r + 1) * T + s + 0.001; hit.y = true; }
    b.y = y;
  }
  return hit;
}
const spark = (x, y, cols, n, pow = 60) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.3), v = rnd(pow * 0.3, pow);
    run.bits.push({ x, y, z: rnd(2, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(20, 70), life: rnd(0.25, 0.6), col: pickOne(cols), s: ri(1, 2) });
  }
};
const note = (x, y, str, col) => run.notes.push({ x, y, im: label(str, col), t: 0 });

function movePlayer(dt) {
  const p = run.p, m = Math.hypot(inp.x, inp.y);
  p.target = null;
  p.moving = m > 0.2;
  if (p.kt > 0) { p.kt -= dt; walk(p, p.kx * dt, p.ky * dt); }
  if (!p.moving) return;
  const ix = inp.x / m, iy = inp.y / m, ax = Math.abs(ix), ay = Math.abs(iy);
  const sp = CFG.player.speed * Math.min(1, m * 1.25) * (1 + lvVal('boots') / 100) * dt;
  if (ax > ay * 1.15) p.dir = ix > 0 ? 'r' : 'l'; else if (ay > ax * 1.15) p.dir = iy > 0 ? 'd' : 'u';
  run.moved += dt;
  const hit = walk(p, ix * sp, iy * sp);
  const c = Math.floor(p.x / T), r = Math.floor(p.y / T);
  for (const a of ax >= ay ? 'xy' : 'yx') {
    const [tc, tr, on] = a === 'x' ? [c + Math.sign(ix), r, hit.x && ax > 0.35] : [c, r + Math.sign(iy), hit.y && ay > 0.35];
    if (!on) continue;
    if (solid(tc, tr)) { if (at(tc, tr) !== BED) { p.target = [tc, tr]; break; } }
    /* 모서리에만 걸렸으면 길 쪽으로 밀어 준다 */
    else if (a === 'x') walk(p, 0, clamp((r + 0.5) * T - p.y, -sp, sp));
    else walk(p, clamp((c + 0.5) * T - p.x, -sp, sp), 0);
  }
}
const face = (dx, dy) => { run.p.dir = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'r' : 'l' : dy > 0 ? 'd' : 'u'; };

/* 곡괭이는 하나라서 몬스터가 가까우면 캐기를 멈추고 싸운다 */
function act(dt) {
  const p = run.p;
  let foe = null, near = CFG.player.reach, tile = p.target;
  for (const m of run.mon) { const d = Math.hypot(m.x - p.x, m.y - p.y) - m.k.size; if (d < near) { near = d; foe = m; } }
  if (!foe && !tile && !p.moving) {
    const c = Math.floor(p.x / T), r = Math.floor(p.y / T);
    const d = MOVES.find(m => at(c + m[0], r + m[1]) === ORE);
    if (d) tile = [c + d[0], r + d[1]];
  }
  const fast = run.buff.drill > 0 ? 3 : 1;
  p.swing = Math.max(0, p.swing - dt * fast);
  if (p.swing > 0 || (!foe && !tile)) return;
  p.swing = CFG.player.swing;
  if (foe) {
    face(foe.x - p.x, foe.y - p.y);
    hitMon(foe, CFG.player.hit * (lvVal('sword') || 1), p.x, p.y);
    snd.slap();
  } else {
    face((tile[0] + 0.5) * T - p.x, (tile[1] + 0.5) * T - p.y);
    hitTile(tile[0], tile[1], CFG.player.dig);
  }
}
function hitTile(c, r, pow) {
  const i = r * W + c, k = at(c, r);
  if (k === FLOOR || k === BED) return;
  const cols = k === ORE ? [ORE_PAL[run.what[i].id].a, ORE_PAL[run.what[i].id].b, run.th.rock.dark] : [run.th[k === DIRT ? 'dirt' : 'rock'].light, run.th[k === DIRT ? 'dirt' : 'rock'].dark];
  run.hp[i] -= pow;
  const x = (c + 0.5) * T, y = (r + 0.5) * T;
  if (run.hp[i] > 0.01) { spark(x, y, cols, 3, 40); paint(c, r); snd.tick(); return; }
  run.kind[i] = FLOOR; run.rub[i] = 1;
  spark(x, y, cols, k === ORE ? 14 : 8);
  repaint(c, r);
  snd.crash();
  if (k !== ORE) return;
  const o = run.what[i], n = Math.random() * 100 < lvVal('double') ? 2 : 1;
  run.ore[o.id] = (run.ore[o.id] || 0) + n;
  run.gold += o.gold * n; run.got.ore += n; run.dug++;
  note(x, y - 6, `+${o.gold * n}`, ORE_PAL[o.id].a);
  snd.gem(ORES.indexOf(o));
  goal();
}
function hitMon(m, dmg, fx, fy) {
  if (m.hp <= 0) return;
  m.hp -= dmg; m.flash = 0.12;
  const d = Math.hypot(m.x - fx, m.y - fy) || 1, pow = m.k.id === 'golem' ? 40 : 110;
  m.kt = 0.14; m.kx = (m.x - fx) / d * pow; m.ky = (m.y - fy) / d * pow;
  if (m.hp > 0.01) { spark(m.x, m.y - 4, ['#fff4e2'], 3, 50); return; }
  m.hp = 0;
  run.kills++; run.got.mon++; run.gold += m.k.gold;
  spark(m.x, m.y - 4, { slime: ['#a9dc5c', '#649c3a'], bat: ['#a672d6', '#6b4099'], golem: ['#cfc6d2', '#968b9e', '#4fdcc6'] }[m.k.id], 16, 80);
  note(m.x, m.y - 10, `+${m.k.gold}`, '#ffd55e');
  const h = lvVal('hunter');
  if (h) { run.time += h; note(m.x, m.y - 22, `+${h}초`, '#4fdcc6'); }
  snd.kill();
  goal();
}
function goal() {
  if (run.open || run.got.ore < run.need.ore || run.got.mon < run.need.mon) return;
  run.open = true;
  paint(...run.stair);
  snd.open();
  say('계단이 열렸다');
}
function bite(m) {
  const p = run.p, d = Math.hypot(p.x - m.x, p.y - m.y) || 1;
  run.time -= m.k.bite;
  p.safe = CFG.player.safe;
  p.kt = 0.12; p.kx = (p.x - m.x) / d * 130; p.ky = (p.y - m.y) / d * 130;
  m.kt = 0.3; m.kx = -(p.x - m.x) / d * 70; m.ky = -(p.y - m.y) / d * 70;
  run.shake = 0.25;
  note(p.x, p.y - 16, `-${m.k.bite}초`, '#ff7b6e');
  spark(p.x, p.y - 4, ['#ff7b6e', '#fff4e2'], 8, 70);
  snd.hurt();
}
/* 광부에게 오는 길을 층 전체에 미리 재 둔다 */
function think() {
  const d = run.dist.fill(-1), c0 = Math.floor(run.p.x / T), r0 = Math.floor(run.p.y / T), q = [r0 * W + c0];
  d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const c = q[i] % W, r = q[i] / W | 0;
    for (const [x, y] of MOVES) { const j = (r + y) * W + c + x; if (!solid(c + x, r + y) && d[j] < 0) { d[j] = d[q[i]] + 1; q.push(j); } }
  }
}
function moveMon(m, dt) {
  const p = run.p, k = m.k, fly = k.id === 'bat';
  m.t += dt; m.flash = Math.max(0, m.flash - dt);
  if (m.kt > 0) { m.kt -= dt; walk(m, m.kx * dt, m.ky * dt, fly); return; }
  const dx = p.x - m.x, dy = p.y - m.y, far = Math.hypot(dx, dy);
  const c = clamp(Math.floor(m.x / T), 0, W - 1), r = clamp(Math.floor(m.y / T), 0, H - 1), here = run.dist[r * W + c];
  let vx = 0, vy = 0;
  if (fly) {
    if (far < k.see * T) { const a = Math.atan2(dy, dx) + Math.sin(m.t * 3.4) * 0.9; vx = Math.cos(a); vy = Math.sin(a); }
    else { vx = Math.cos(m.t * 1.3) * 0.5; vy = Math.sin(m.t * 1.7) * 0.5; }
  } else if (k.id === 'golem' && far < k.see * T) {
    /* 골렘은 바위를 부수며 곧장 온다 */
    vx = dx / far; vy = dy / far;
  } else if (here >= 0 && here <= k.see) {
    let to = [p.x, p.y];
    if (here > 0) { const n = MOVES.map(v => [c + v[0], r + v[1]]).find(v => run.dist[v[1] * W + v[0]] === here - 1); if (n) to = [(n[0] + 0.5) * T, (n[1] + 0.5) * T]; }
    const l = Math.hypot(to[0] - m.x, to[1] - m.y) || 1;
    vx = (to[0] - m.x) / l; vy = (to[1] - m.y) / l;
  } else {
    if (Math.random() < dt * 0.8) m.way = rnd(0, 6.3);
    vx = Math.cos(m.way) * 0.35; vy = Math.sin(m.way) * 0.35;
  }
  if (k.id === 'slime') { const hop = m.t % 0.75 < 0.45 ? 1.5 : 0; vx *= hop; vy *= hop; }
  if (vx) m.left = vx < 0;
  const hit = walk(m, vx * k.speed * dt, vy * k.speed * dt, fly);
  if (k.id === 'golem' && (hit.x || hit.y) && far < k.see * T) {
    const tc = Math.floor((m.x + (hit.x ? Math.sign(vx) * T * 0.7 : 0)) / T), tr = Math.floor((m.y + (hit.y && !hit.x ? Math.sign(vy) * T * 0.7 : 0)) / T);
    m.smash += dt;
    if (m.smash > 0.8) {
      m.smash = 0;
      const t = at(tc, tr);
      if (t === DIRT || t === ROCK) { run.kind[tr * W + tc] = FLOOR; run.rub[tr * W + tc] = 1; repaint(tc, tr); spark((tc + 0.5) * T, (tr + 0.5) * T, [run.th.rock.light, run.th.rock.dark], 10); snd.crash(); }
      else m.kt = 0.5, m.kx = hit.x ? 0 : pickOne([-22, 22]), m.ky = hit.x ? pickOne([-22, 22]) : 0;
    }
  }
  if (far < k.size + 6 && p.safe <= 0) bite(m);
}

/* ---------- 카드 쓰기 ---------- */
function use(id) {
  const c = cardOf(id);
  if (!c || !c.cool || run.cool[id] > 0 || run.fade || run.over !== undefined || !run.deck.includes(id)) return false;
  const p = run.p, v = lvVal(id);
  if (id === 'drill') run.buff.drill = v;
  if (id === 'saw') run.buff.saw = v;
  if (id === 'freeze') run.buff.freeze = v;
  if (id === 'sand') { run.time += v; note(p.x, p.y - 18, `+${v}초`, '#4fdcc6'); }
  if (id === 'bomb') run.bombs.push({ x: p.x, y: p.y, t: 0.55, dmg: v });
  if (id === 'bolt') {
    const near = run.mon.map(m => [Math.hypot(m.x - p.x, m.y - p.y), m]).filter(m => m[0] < 7 * T).sort((a, b) => a[0] - b[0]).slice(0, 3);
    if (!near.length) { note(p.x, p.y - 18, '몬스터가 없다', '#fff4e2'); snd.no(); return false; }
    for (const [, m] of near) { run.rays.push({ x: m.x, y: m.y, t: 0.22 }); hitMon(m, v, p.x, p.y); }
    run.shake = 0.12; snd.zap();
  } else snd.card();
  run.cool[id] = c.cool;
  return true;
}
function boom(b) {
  const c0 = Math.floor(b.x / T), r0 = Math.floor(b.y / T);
  for (let r = r0 - 2; r <= r0 + 2; r++) for (let c = c0 - 2; c <= c0 + 2; c++) if (Math.abs(c - c0) + Math.abs(r - r0) < 4) hitTile(c, r, 99);
  for (const m of [...run.mon]) if (Math.hypot(m.x - b.x, m.y - b.y) < 2.8 * T) hitMon(m, b.dmg, b.x, b.y);
  spark(b.x, b.y, ['#fff4e2', '#ffd55e', '#ee9440', '#e0483f'], 40, 150);
  run.rays.push({ x: b.x, y: b.y, t: 0.18, ring: true });
  run.shake = 0.35;
  snd.boom();
}

function step(dt) {
  const p = run.p;
  run.clock += dt;
  if (run.fade) {
    run.fade.t += dt / 0.4;
    if (run.fade.t < 1) return;
    if (run.fade.dir > 0) run.fade = null;
    else {
      makeFloor();
      const more = CFG.time.floorBonus(run.floor);
      run.time += more; note(run.p.x, run.p.y - 18, `+${more}초`, '#4fdcc6');
    }
    return;
  }
  if (run.over !== undefined) {
    run.over -= dt; run.shake = 0.2;
    if (Math.random() < dt * 40) spark(p.x + rnd(-70, 70), p.y + rnd(-90, 90), [run.th.rock.light, run.th.rock.dark], 4, 40);
    fx(dt);
    if (run.over <= 0) finish('시간이 다 됐다');
    return;
  }
  for (const k in run.buff) run.buff[k] = Math.max(0, run.buff[k] - dt);
  for (const k in run.cool) run.cool[k] = Math.max(0, run.cool[k] - dt);
  p.safe = Math.max(0, p.safe - dt);
  if (!run.buff.freeze) {
    const was = Math.ceil(run.time);
    run.time -= dt;
    if (run.time < CFG.time.warn && Math.ceil(run.time) !== was && run.time > 0) snd.beep();
  }
  movePlayer(dt);
  act(dt);
  if ((run.thinkAt -= dt) <= 0) { run.thinkAt = 0.2; think(); }
  if (!run.buff.freeze) {
    for (const m of run.mon) moveMon(m, dt);
    if ((run.spawnAt -= dt) <= 0) { run.spawnAt = 11; if (run.mon.length < run.need.mon + 2) spawn(6); }
  }
  for (const b of run.bombs) if ((b.t -= dt) <= 0) boom(b);
  run.bombs = run.bombs.filter(b => b.t > 0);
  if (run.buff.saw) for (const m of run.mon) {
    m.cut = (m.cut || 0) - dt;
    if (m.cut <= 0 && Math.hypot(m.x - p.x, m.y - p.y) < 25 + m.k.size) { m.cut = 0.3; hitMon(m, 1.2, p.x, p.y); snd.slap(); }
  }
  run.mon = run.mon.filter(m => m.hp > 0);
  fx(dt);
  if (run.open && Math.floor(p.x / T) === run.stair[0] && Math.floor(p.y / T) === run.stair[1]) { run.fade = { t: 0, dir: -1 }; snd.down(); }
  else if (run.time <= 0) { run.time = 0; run.over = 1.3; snd.over(); }
}
function fx(dt) {
  run.shake = Math.max(0, run.shake - dt);
  for (const b of run.bits) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 260 * dt; if (b.z < 0) { b.z = 0; b.vx *= 0.7; b.vy *= 0.7; b.vz *= -0.3; } }
  run.bits = run.bits.filter(b => b.life > 0);
  for (const n of run.notes) n.t += dt;
  run.notes = run.notes.filter(n => n.t < 0.9);
  for (const n of run.rays) n.t -= dt;
  run.rays = run.rays.filter(n => n.t > 0);
}

/* ================= 그리기 ================= */
const mapCv = $('map'), vg = mapCv.getContext('2d'), dark = canvas(1, 1), dg = dark.getContext('2d');
let vw = 0, vh = 0, unit = 3;

/* 글자를 도트로 굳혀서 지도 위에 띄운다 */
const labels = new Map();
function label(str, col) {
  const key = str + col;
  if (labels.has(key)) return labels.get(key);
  const cv = canvas(str.length * 12 + 6, 18), g = cv.getContext('2d', { willReadFrequently: true });
  g.font = '700 12px Galmuri11, sans-serif'; g.textBaseline = 'top'; g.fillStyle = '#fff';
  g.fillText(str, 2, 3);
  const w = Math.min(cv.width, Math.ceil(g.measureText(str).width) + 5), d = g.getImageData(0, 0, w, 18).data, on = [];
  for (let i = 0; i < w * 18; i++) on[i] = d[i * 4 + 3] > 110;
  const out = canvas(w, 18), o = out.getContext('2d');
  o.fillStyle = '#1f1020';
  on.forEach((v, i) => v && o.fillRect(i % w - 1, (i / w | 0) - 1, 3, 3));
  o.fillStyle = col;
  on.forEach((v, i) => v && o.fillRect(i % w, i / w | 0, 1, 1));
  labels.set(key, out);
  return out;
}
let pad = [0, 0];
function fit() {
  const dpr = window.devicePixelRatio || 1, box = $('app').getBoundingClientRect();
  if (!box.width) return;
  const s = Math.max(1, Math.round(Math.min(box.width * dpr / (9.4 * T), box.height * dpr / (11 * T))));
  unit = s / dpr;
  vw = Math.ceil(box.width / unit); vh = Math.ceil(box.height / unit);
  for (const cv of [mapCv, dark]) { cv.width = vw; cv.height = vh; }
  mapCv.style.width = vw * unit + 'px'; mapCv.style.height = vh * unit + 'px';
  const sb = $('sky').getBoundingClientRect();
  if (sb.width) {
    const k = Math.max(1, Math.round(2.5 * dpr)) / dpr;
    sw = sceneCv.width = Math.ceil(sb.width / k); sh = sceneCv.height = Math.ceil(sb.height / k);
    sceneCv.style.width = sw * k + 'px'; sceneCv.style.height = sh * k + 'px';
    scene(performance.now() / 1000);
  }
  const hb = $('hud').getBoundingClientRect(), db = $('hand').getBoundingClientRect();
  if (hb.height) pad = [hb.height / unit + 4, db.height / unit + 6];
}
function view() {
  const p = run.p, mw = W * T, mh = H * T;
  const x = mw <= vw ? (mw - vw) / 2 : clamp(p.x - vw / 2, 0, mw - vw);
  const lo = -pad[0], hi = mh - vh + pad[1];
  const y = lo > hi ? (lo + hi) / 2 : clamp(p.y - (vh - pad[1] + pad[0]) / 2, lo, hi);
  return [Math.round(x), Math.round(y)];
}
const spin = (g, im, x, y, a, s = 1) => { g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); g.scale(s, s); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore(); };

function drawPlayer(g) {
  const p = run.p, x = Math.round(p.x), y = Math.round(p.y);
  if (p.safe > 0 && run.clock % 0.16 < 0.06 && !run.fade) return;
  const f = p.moving ? [0, 1, 0, 2][Math.floor(run.clock * 9) % 4] : 0;
  const ang = { r: 0, d: Math.PI / 2, l: Math.PI, u: -Math.PI / 2 }[p.dir], q = 1 - p.swing / CFG.player.swing, on = p.swing > 0;
  const tool = () => {
    const v = [Math.cos(ang), Math.sin(ang)];
    if (run.buff.drill) { spin(g, SPR.drill, x + v[0] * 10 + (on ? rnd(-1, 1) : 0), y - 3 + v[1] * 9 + (on ? rnd(-1, 1) : 0), ang - 0.2, 0.9); return; }
    const flip = p.dir === 'l' ? -1 : 1, a = on ? -1.3 + Math.min(1, q * 2.2) * 1.9 : -0.9;
    g.save(); g.translate(x + v[0] * 4, y - 3 + v[1] * 3);
    if (p.dir === 'l') g.scale(-1, 1); else if (p.dir !== 'r') g.rotate(ang);
    g.rotate(a * (p.dir === 'u' ? flip : 1) + 0.78);
    g.drawImage(SPR.pick, -1, -11); g.restore();
  };
  g.fillStyle = 'rgba(20,8,20,.4)'; g.fillRect(x - 5, y + 2, 10, 3);
  if (p.dir === 'u') tool();
  g.drawImage(SPR.miner[p.dir][f], x - 8, y - 12 - (f ? 1 : 0));
  if (p.dir !== 'u') tool();
}
function drawMon(g, m) {
  const id = m.k.id, key = id === 'bat' ? 'bat' + Math.floor(m.t * 8) % 2 : id;
  const im = run.buff.freeze ? SPR.ice[key] : m.flash > 0 ? SPR.white[key] : SPR[key];
  let w = im.width, h = im.height, up = 0;
  if (id === 'slime' && !run.buff.freeze) { const q = m.t % 0.75; if (q < 0.45) { up = Math.sin(q / 0.45 * Math.PI) * 5; h += 1; w -= 1; } else { w += 2; h -= 2; } }
  if (id === 'bat') up = 6 + Math.sin(m.t * 6) * 2;
  const x = Math.round(m.x), y = Math.round(m.y);
  g.fillStyle = 'rgba(20,8,20,.4)'; g.fillRect(x - m.k.size + 1, y + 2, m.k.size * 2 - 2, 3);
  g.save(); g.translate(x, y + 5 - Math.round(up)); if (m.left) g.scale(-1, 1);
  g.drawImage(im, -Math.round(w / 2), -h, w, h); g.restore();
  const full = m.k.hp * (1 + CFG.monGrow * (run.floor - 1));
  if (m.hp < full) { const by = y - im.height - Math.round(up) + 2; g.fillStyle = '#1f1020'; g.fillRect(x - 7, by, 14, 4); g.fillStyle = '#e0483f'; g.fillRect(x - 6, by + 1, Math.max(1, Math.round(12 * m.hp / full)), 2); }
}
function drawRun() {
  const g = vg, p = run.p, [cx, cy] = view();
  const jx = run.shake > 0 && !calm ? ri(-2, 2) : 0, jy = run.shake > 0 && !calm ? ri(-2, 2) : 0;
  g.imageSmoothingEnabled = false;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = run.th.bed.top; g.fillRect(0, 0, vw, vh);
  g.setTransform(1, 0, 0, 1, jx - cx, jy - cy);
  g.drawImage(run.map, 0, 0);
  if (p.target) {
    const [c, r] = p.target; g.fillStyle = '#fff4e2';
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.fillRect(c * T + a * 12, r * T + b * 15, 4, 1); g.fillRect(c * T + a * 15, r * T + b * 12, 1, 4); }
  }
  for (const b of run.bombs) { g.drawImage(b.t % 0.16 < 0.08 ? SPR.bomb : tintBomb, Math.round(b.x) - 8, Math.round(b.y) - 11); }
  for (const e of [...run.mon, p].sort((a, b) => a.y - b.y)) e === p ? drawPlayer(g) : drawMon(g, e);
  if (run.buff.saw) for (let i = 0; i < 3; i++) { const a = run.clock * 6 + i * 2.1; spin(g, SPR.saw, p.x + Math.cos(a) * 22, p.y - 3 + Math.sin(a) * 20, run.clock * 14, 0.75); }
  for (const b of run.bits) { g.fillStyle = b.col; g.fillRect(Math.round(b.x), Math.round(b.y - b.z), b.s, b.s); }

  /* 어둠: 광부 둘레만 밝다 */
  dg.setTransform(1, 0, 0, 1, 0, 0);
  dg.globalCompositeOperation = 'source-over';
  dg.clearRect(0, 0, vw, vh);
  dg.fillStyle = 'rgba(24,10,28,.66)'; dg.fillRect(0, 0, vw, vh);
  dg.globalCompositeOperation = 'destination-out';
  dg.setTransform(1, 0, 0, 1, jx - cx, jy - cy);
  const glow = (x, y, rs, a) => { dg.fillStyle = `rgba(0,0,0,${a})`; for (const r of rs) { dg.beginPath(); dg.arc(x, y, r, 0, 7); dg.fill(); } };
  const fl = calm ? 0 : Math.sin(run.clock * 9) * 0.8;
  glow(p.x, p.y - 4, [84 + fl, 72 + fl, 60 + fl, 48], 0.45);
  if (run.open) glow((run.stair[0] + 0.5) * T, (run.stair[1] + 0.5) * T, [30 + fl, 20], 0.6);
  for (const b of run.bombs) glow(b.x, b.y, [26, 16], 0.5);
  for (const r of run.rays) glow(r.x, r.y, [r.ring ? 80 : 40, 26], 0.8);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(dark, 0, 0);
  g.setTransform(1, 0, 0, 1, jx - cx, jy - cy);

  /* 어둠 속에서도 광물은 가끔 반짝인다 */
  for (let r = Math.max(0, cy / T | 0); r < Math.min(H, (cy + vh) / T + 1); r++) for (let c = Math.max(0, cx / T | 0); c < Math.min(W, (cx + vw) / T + 1); c++) {
    if (at(c, r) !== ORE) continue;
    const q = (run.clock * 0.55 + hash(c, r, 77)) % 1;
    if (q > 0.16) continue;
    const x = c * T + 5 + Math.floor(hash(c, r, 5) * 6), y = r * T + 4 + Math.floor(hash(c, r, 6) * 7), l = q > 0.04 && q < 0.12 ? 2 : 1;
    g.fillStyle = ORE_PAL[run.what[r * W + c].id].a;
    g.fillRect(x - l, y, l * 2 + 1, 1); g.fillRect(x, y - l, 1, l * 2 + 1);
  }
  for (const b of run.rays) {
    if (b.ring) { g.strokeStyle = '#fff4e2'; g.lineWidth = 3; g.beginPath(); g.arc(b.x, b.y, 48 - b.t * 170, 0, 7); g.stroke(); continue; }
    g.fillStyle = b.t > 0.11 ? '#fff4e2' : '#ffd55e';
    let x = b.x + rnd(-12, 12);
    for (let y = b.y - 90; y < b.y; y += 6) { const n = b.x + (x - b.x) * 0.5 + rnd(-7, 7); g.fillRect(Math.round(Math.min(x, n)), Math.round(y), Math.max(2, Math.round(Math.abs(x - n))), 2); g.fillRect(Math.round(n), Math.round(y), 2, 6); x = n; }
  }
  for (const n of run.notes) { const u = Math.min(1, n.t * 5); g.drawImage(n.im, Math.round(n.x - n.im.width / 2), Math.round(n.y - 8 - u * 8 - n.t * 6)); }
  g.setTransform(1, 0, 0, 1, 0, 0);

  /* 화면 밖의 계단이나 마지막 몬스터를 화살표로 알려 준다 */
  if (!run.fade && run.over === undefined) {
    let to = null, col = '#ffd55e';
    if (run.open) to = [(run.stair[0] + 0.5) * T, (run.stair[1] + 0.5) * T];
    else if (run.got.ore >= run.need.ore && run.mon.length) { const m = run.mon.reduce((a, b) => Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b); to = [m.x, m.y]; col = '#ff7b6e'; }
    if (to) {
      const a = Math.atan2(to[1] - p.y, to[0] - p.x), d = Math.hypot(to[1] - p.y, to[0] - p.x);
      if (d > 34) {
        const o = 22 + (calm ? 0 : Math.sin(run.clock * 8) * 2), ax = p.x - cx + Math.cos(a) * o, ay = p.y - cy - 4 + Math.sin(a) * o;
        g.save(); g.translate(Math.round(ax), Math.round(ay)); g.rotate(a);
        g.fillStyle = '#1f1020'; g.beginPath(); g.moveTo(8, 0); g.lineTo(-4, -7); g.lineTo(-4, 7); g.fill();
        g.fillStyle = col; g.beginPath(); g.moveTo(5.5, 0); g.lineTo(-2.5, -4.5); g.lineTo(-2.5, 4.5); g.fill();
        g.restore();
      }
    }
  }
  if (run.fade) {
    const q = run.fade.dir > 0 ? run.fade.t : 1 - run.fade.t, big = Math.hypot(vw, vh);
    dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over';
    dg.fillStyle = '#1f1020'; dg.fillRect(0, 0, vw, vh);
    dg.globalCompositeOperation = 'destination-out'; dg.fillStyle = '#000';
    dg.beginPath(); dg.arc(p.x - cx, p.y - cy, Math.max(0, clamp(q, 0, 1) ** 2 * big), 0, 7); dg.fill();
    g.drawImage(dark, 0, 0);
  }
}
const tintBomb = tintSprite(SPR.bomb, '#e0483f');

/* ---------- 화면 글자 ---------- */
const shown = {};
const put = (id, v, f) => { if (shown[id] !== v) { shown[id] = v; f(v); } };
let sayT = 0;
function say(big, small) {
  $('say').textContent = big;
  if (small) { const s = document.createElement('small'); s.textContent = small; $('say').append(s); }
  $('say').hidden = false; sayT = 1.6;
}
/* 처음 하는 판에서만 조작을 알려 준다 */
function tipText() {
  if (save.runs > 0 || run.fade || run.over !== undefined) return '';
  if (run.open) return '목표를 다 채웠다. 화살표를 따라 계단으로 가라.';
  if (run.moved < 0.8) return matchMedia('(hover: hover)').matches ? '방향키를 누르거나 화면을 끌어서 움직여라.' : '화면을 누른 채 끌어서 움직여라.';
  if (!run.dug) return '바위나 광물 쪽으로 밀면 캔다.';
  if (!run.kills) return '몬스터는 가까이 가면 저절로 때린다. 물리면 시간이 깎인다.';
  if (!Object.keys(run.cool).length && run.deck.some(id => cardOf(id).cool)) return '아래 카드를 눌러서 써라.';
  return run.floor === 1 ? '위쪽의 광물과 몬스터 수를 다 채우면 계단이 열린다.' : '';
}
function hud(dt) {
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').hidden = true;
  put('floor', `지하 ${run.floor}층`, v => $('floor').textContent = v);
  put('got', run.gold, v => $('got').textContent = v);
  put('sec', Math.ceil(run.time), v => $('sec').textContent = v);
  put('bar', Math.round(clamp(run.time / CFG.time.start, 0, 1) * 200) / 200, v => $('gauge').firstElementChild.style.transform = `scaleX(${v})`);
  put('hot', `${run.time < CFG.time.warn && !run.buff.freeze ? 'hot' : ''} ${run.buff.freeze ? 'cold' : ''}`, v => $('play').className = v);
  for (const k of ['ore', 'mon']) {
    put('g' + k, `${Math.min(run.got[k], run.need[k])} / ${run.need[k]}`, v => {
      $('g-' + k).lastElementChild.textContent = v;
      $('g-' + k).classList.toggle('ok', run.got[k] >= run.need[k]);
    });
  }
  put('tip', tipText(), v => { $('tip').hidden = !v; $('tip').firstElementChild.textContent = v; });
  for (const id of run.deck) {
    const c = cardOf(id), cool = run.cool[id] || 0;
    if (!c.cool) continue;
    const el = $('hand-' + id);
    put('v' + id, Math.round(cool / c.cool * 50) / 50, v => el.querySelector('.veil').style.transform = `scaleY(${v})`);
    put('n' + id, cool > 0 ? Math.ceil(cool) : '', v => el.querySelector('.left').textContent = v);
  }
}

/* ================= 조작 ================= */
const stick = { id: null, x: 0, y: 0 }, keys = new Set();
const setInp = () => {
  if (stick.id !== null) return;
  const k = (...a) => a.some(v => keys.has(v)) ? 1 : 0;
  inp.x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA');
  inp.y = k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW');
};
const drop = () => { stick.id = null; $('stick').hidden = true; inp.x = inp.y = 0; setInp(); };
$('play').addEventListener('pointerdown', e => {
  wake();
  if (e.target.closest('button') || stick.id !== null || paused) return;
  e.preventDefault();
  const b = $('play').getBoundingClientRect();
  Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY });
  try { $('play').setPointerCapture(e.pointerId); } catch { /* 이미 뗀 손가락 */ }
  $('stick').hidden = false;
  $('stick').style.transform = `translate(${e.clientX - b.left}px,${e.clientY - b.top}px)`;
  $('stick').firstElementChild.style.transform = '';
});
$('play').addEventListener('pointermove', e => {
  if (e.pointerId !== stick.id) return;
  const R = 40, b = $('play').getBoundingClientRect();
  let dx = e.clientX - stick.x, dy = e.clientY - stick.y;
  const d = Math.hypot(dx, dy);
  /* 손가락이 멀리 가면 조이스틱이 따라간다 */
  if (d > R) { stick.x += dx * (1 - R / d); stick.y += dy * (1 - R / d); dx *= R / d; dy *= R / d; }
  inp.x = d < 6 ? 0 : dx / R; inp.y = d < 6 ? 0 : dy / R;
  $('stick').style.transform = `translate(${stick.x - b.left}px,${stick.y - b.top}px)`;
  $('stick').firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
});
for (const t of ['pointerup', 'pointercancel']) $('play').addEventListener(t, e => { if (e.pointerId === stick.id) drop(); });
$('play').addEventListener('contextmenu', e => e.preventDefault());

/* 한 손가락으로 움직이면서 다른 손가락으로 눌러도 되게 pointerdown으로 받는다 */
const tapHand = e => {
  const b = e.target.closest('[data-id]');
  if (b && !paused && mode === 'play') use(b.dataset.id);
};
$('hand').addEventListener('pointerdown', tapHand);
$('hand').addEventListener('click', e => { if (!e.detail) tapHand(e); });

addEventListener('keydown', e => {
  if (mode !== 'play') return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (run.over === undefined) paused ? resume() : pause(); return; }
  if (paused) return;
  wake();
  if (/^(Arrow|Key[WASD])/.test(e.code)) { e.preventDefault(); keys.add(e.code); setInp(); }
  if (/^Digit[1-9]$/.test(e.code) && !e.repeat) use(run.deck[e.code[5] - 1]);
});
addEventListener('keyup', e => { keys.delete(e.code); setInp(); });
addEventListener('blur', () => { keys.clear(); drop(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !paused && run.over === undefined) pause(); });

/* ================= 시작, 멈춤, 끝 ================= */
let paused = false;
function start() {
  wake();
  swap = null;
  mode = 'play'; paused = false;
  $('lobby').hidden = true; $('play').hidden = false; $('panel').hidden = true; $('sheet').innerHTML = '';
  $('hand').firstElementChild.innerHTML = save.deck.map(id => {
    const c = cardOf(id);
    return `<button class="card ${c.type}${c.cool ? '' : ' off'}" id="hand-${id}" data-id="${id}" ${c.cool ? '' : 'tabindex="-1"'} aria-label="${c.name} ${c.cool ? '쓰기' : ''}"><span class="art">${img(id)}</span><b>${c.name}</b>${c.cool ? '<i class="veil"></i><span class="left"></span>' : ''}</button>`;
  }).join('');
  for (const k in shown) delete shown[k];
  fit();
  newRun();
}
function sheet(html, first) {
  $('sheet').innerHTML = html;
  $('panel').hidden = false;
  $('sheet').querySelector(first).focus({ preventScroll: true });
}
function pause() {
  paused = true; drop(); keys.clear();
  sheet(`<h2>잠시 멈췄다</h2><p>지하 ${run.floor}층에서 금화 ${run.gold}만큼 캤다.</p>
    <ul>${run.deck.map(id => `<li>${img(id)}<span>${cardOf(id).name}</span><em>${TYPES[cardOf(id).type]}</em><b>${save.lv[id]}단계</b></li>`).join('')}</ul>
    <div class="act"><button class="btn" data-do="resume">계속 캐기</button><button class="btn sub" data-do="quit">캔 것만 챙겨서 나가기</button></div>`, '[data-do=resume]');
}
function resume() { paused = false; $('panel').hidden = true; }
function finish(title) {
  paused = true; drop();
  const best = run.floor > save.best.floor || (run.floor === save.best.floor && run.gold > save.best.gold);
  if (best) save.best = { floor: run.floor, gold: run.gold };
  save.gold += run.gold; save.pending = 0; save.runs++;
  keep();
  const rows = ORES.filter(o => run.ore[o.id]).map(o => `<li>${img(o.id)}<span>${o.name}</span><em>${run.ore[o.id]}개</em><b>${run.ore[o.id] * o.gold}</b></li>`);
  const kill = run.gold - ORES.reduce((s, o) => s + (run.ore[o.id] || 0) * o.gold, 0);
  if (run.kills) rows.push(`<li>${img('foe')}<span>몬스터</span><em>${run.kills}마리</em><b>${kill}</b></li>`);
  sheet(`<h2>${title}</h2><p>지하 ${run.floor}층까지 갔다.${best ? ' 새 기록이다!' : ''}</p>
    <ul>${rows.join('') || '<li><span></span><span>빈손으로 나왔다.</span></li>'}</ul>
    <div class="sum">금화 <span>${`<img src="${url('coin')}" width="24" height="24" alt="">`} ${run.gold}</span></div>
    <div class="act"><button class="btn" data-do="again">다시 입장</button><button class="btn sub" data-do="deck">덱 고치기</button></div>`, '[data-do=again]');
}
function home() {
  mode = 'lobby'; paused = false; run = null;
  $('panel').hidden = true; $('play').hidden = true; $('lobby').hidden = false;
  lobby(); fit();
}
$('sheet').addEventListener('click', e => {
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (what === 'resume') resume();
  if (what === 'quit') finish('광산에서 나왔다');
  if (what === 'again') start();
  if (what === 'deck') home();
});
$('enter').addEventListener('click', start);
$('stop').addEventListener('click', () => { if (run.over === undefined && !paused) pause(); });
const mute = () => { document.querySelector('.mute i').innerHTML = `<img src="${url(save.mute ? 'soundOff' : 'soundOn')}" width="20" height="20" alt="">`; };
document.querySelector('.mute').addEventListener('click', () => { save.mute = !save.mute; keep(); mute(); wake(); snd.card(); });

for (const el of document.querySelectorAll('[data-pic]')) el.src = url(el.dataset.pic);
/* 넓은 화면에서 게임 양옆을 채우는 바위 무늬 */
{
  const cv = canvas(48, 48), g = cv.getContext('2d');
  g.fillStyle = '#2b1728'; g.fillRect(0, 0, 48, 48);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? '#351d31' : '#22111f'; g.fillRect(Math.floor(hash(i, 1) * 44), Math.floor(hash(i, 2) * 47), i % 2 ? 3 : 4, 1); }
  document.body.style.background = `#2b1728 url(${cv.toDataURL()}) 0 0/144px`;
  document.body.style.imageRendering = 'pixelated';
}
document.documentElement.style.setProperty('--badge', `url(${url('check')})`);
document.documentElement.style.setProperty('--lock', `url(${url('lock')})`);

let last = 0, sceneAt = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (mode === 'play' && run) {
    if (!paused) { step(dt); hud(dt); }
    if (run) drawRun();
  } else if (t - sceneAt > 80) { sceneAt = t; scene(t / 1000); }
  requestAnimationFrame(loop);
}
const boot = data => {
  if (data?.save) save = tidy(data.save);
  mute(); lobby(); fit();
  new ResizeObserver(fit).observe($('app'));
  document.fonts?.load('700 12px Galmuri11', '가0').then(() => labels.clear()).catch(() => {});
  requestAnimationFrame(loop);
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ save: { ...save, pending: run && mode === 'play' && !$('sheet').querySelector('[data-do=again]') ? run.gold : 0 } }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);

/* 시험용: 콘솔에서 MINE.run.time = 999 처럼 쓴다 */
window.MINE = { get run() { return run; }, get save() { return save; }, inp, step, use, start, home, lobby, drawRun, W, H, T, at };
}
