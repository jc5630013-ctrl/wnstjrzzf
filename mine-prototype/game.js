/* 60초 광산 본체. 숫자는 config.js, 그림은 sprites.js에 있다.
   차례: 도구, 저장, 소리, 덱 화면, 층 만들기, 길 찾기, 때리고 캐기, 캐릭터, 몬스터, 스킬,
         한 판 진행, 그리기, 조작, 시작 */
'use strict';
{
/* ================= 도구 ================= */
const $ = id => document.getElementById(id);
const T = 16, FLOOR = 0, DIRT = 1, ROCK = 2, ORE = 3, BED = 4;
const W = CFG.map.w, H = CFG.map.h, N = W * H;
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
/* 'hero:miner'는 캐릭터, 'gold'는 광물이나 아이콘 그림이다 */
const pic = k => k.startsWith('hero:') ? SPR.hero[k.slice(5)][0] : SPR.ore[k] || SPR[k];
const urls = new Map();
const url = k => {
  if (!urls.has(k)) urls.set(k, pic(k).toDataURL());
  return urls.get(k);
};
/* 도트가 뭉개지지 않게 정수배로만 키운다 */
const img = (k, room = 24) => {
  const s = pic(k), n = Math.max(1, Math.floor(room / s.width));
  return `<img src="${url(k)}" width="${s.width * n}" height="${s.height * n}" alt="">`;
};
const heroOf = id => HEROES.find(h => h.id === id);
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const grow = lv => 1 + CFG.grow * (lv - 1);
const skillVal = (h, lv) => Math.round((h.val[0] + h.val[1] * (lv - 1)) * 10) / 10;

/* ================= 저장 ================= */
const KEY = 'sixty-mine-2';
const fresh = () => ({
  v: 2, gold: 0, lv: Object.fromEntries(HEROES.filter(h => !h.price).map(h => [h.id, 1])),
  deck: [...CFG.deck.start], top: 0, floor: 1, mute: false, runs: 0, pending: 0, know: 0,
});
const tidy = s => {
  const f = fresh();
  if (!s || s.v !== 2) return f;
  const o = { ...f, ...s, lv: { ...f.lv, ...s.lv } };
  o.deck = (o.deck || []).filter(id => heroOf(id) && o.lv[id]).slice(0, CFG.deck.size);
  o.floor = clamp(o.floor, 1, o.top + 1);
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
const SOUNDS = {
  tick: () => { hiss(0.04, 2400, { vol: 0.06 }); tone(rnd(300, 360), 0.03, { vol: 0.012 }); },
  crash: () => { hiss(0.14, 700, { vol: 0.14 }); tone(120, 0.1, { to: 60, type: 'triangle', vol: 0.06 }); },
  gem: n => { const f = 660 + n * 110; tone(f, 0.07, { vol: 0.03 }); tone(f * 1.5, 0.12, { vol: 0.03, at: 0.06 }); },
  slap: () => { hiss(0.06, 1100, { vol: 0.11 }); tone(200, 0.06, { to: 110, vol: 0.03 }); },
  shoot: () => { tone(900, 0.07, { to: 420, vol: 0.02 }); },
  kill: () => { tone(420, 0.16, { to: 90, vol: 0.05 }); hiss(0.12, 900, { vol: 0.09 }); },
  hurt: () => { tone(170, 0.12, { to: 80, type: 'sawtooth', vol: 0.03 }); },
  fall: () => { tone(300, 0.45, { to: 60, type: 'sawtooth', vol: 0.08 }); },
  card: () => { tone(520, 0.06, { vol: 0.04 }); tone(780, 0.1, { vol: 0.04, at: 0.05 }); },
  boom: () => { hiss(0.45, 260, { vol: 0.45 }); tone(110, 0.4, { to: 30, type: 'triangle', vol: 0.2 }); },
  drill: () => { tone(90, 0.6, { to: 160, type: 'sawtooth', vol: 0.07 }); hiss(0.6, 1600, { vol: 0.12 }); },
  slash: () => { hiss(0.18, 3200, { vol: 0.2 }); tone(700, 0.14, { to: 200, vol: 0.04 }); },
  ice: () => [1568, 1319, 1047].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.07, at: i * 0.05 })),
  heal: () => [523, 784, 1047].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.08, at: i * 0.07 })),
  beep: () => tone(880, 0.07, { vol: 0.045 }),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, { vol: 0.045, at: i * 0.09 })),
  over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.12, at: i * 0.16 })),
  buy: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.1, { vol: 0.045, at: i * 0.06 })),
  no: () => tone(150, 0.14, { vol: 0.05 }),
};
/* 여럿이 한꺼번에 캐므로 같은 소리는 잠깐 쉬었다가 다시 낸다 */
const heard = {};
const play = (k, ...a) => {
  const t = performance.now();
  if (!ac || t - (heard[k] || -999) < 70) return;
  heard[k] = t;
  SOUNDS[k](...a);
};

/* ================= 덱 화면 ================= */
let mode = 'lobby', sel = save.deck[0] || HEROES[0].id, swap = null;

const statOf = (h, lv) => {
  const g = grow(lv);
  return { mine: Math.round(h.mine * g * 10) / 10, atk: Math.round(h.atk * g / h.gap), hp: Math.round(h.hp * g) };
};
const cardHtml = (h, where) => {
  const lv = save.lv[h.id];
  const cls = ['card', h.role, h.id === sel ? 'sel' : '', lv ? '' : 'shut', where === 'all' && save.deck.includes(h.id) ? 'in' : ''].join(' ');
  return `<button class="${cls}" id="${where}-${h.id}" data-id="${h.id}" aria-label="${h.name}, ${ROLES[h.role].name}, ${lv ? `${lv}단계` : `금화 ${h.price}`}">
    <span class="art">${img('hero:' + h.id, 36)}</span><b>${h.name}</b><small>${lv ? `${lv}단계` : h.price}</small></button>`;
};
function lobby() {
  const f = save.floor, n = CFG.deck.size - save.deck.length;
  $('gold').textContent = save.gold;
  $('best').textContent = save.top ? `지하 ${save.top}층까지 깼다` : '덱을 짜고 들어가라';
  $('count').textContent = n ? `${n}명 더 넣을 수 있다`
    : Object.keys(ROLES).map(r => [ROLES[r].name, save.deck.filter(id => heroOf(id).role === r).length]).filter(r => r[1]).map(r => r.join(' ')).join(', ');
  $('deck').className = 'row' + (swap ? ' swap' : '');
  $('deck').innerHTML = Array.from({ length: CFG.deck.size }, (_, i) =>
    save.deck[i] ? cardHtml(heroOf(save.deck[i]), 'deck') : '<div class="slot">비었다</div>').join('');
  $('all').innerHTML = HEROES.map(h => cardHtml(h, 'all')).join('');
  $('enter').disabled = !save.deck.length;
  $('enter').firstElementChild.textContent = `지하 ${f}층 입장`;
  $('enter').lastElementChild.textContent = `광물 ${CFG.ore(f)}개, 몬스터 ${CFG.mon(f)}마리${f % CFG.boss ? '' : `, ${BOSS.name}`}`;
  $('up').disabled = f <= 1;
  $('down').disabled = f > save.top;
  info();
}
function info() {
  const h = heroOf(sel), lv = save.lv[h.id] || 0, inDeck = save.deck.includes(h.id);
  const cost = lv ? CFG.upCost(lv) : h.price, s = statOf(h, Math.max(1, lv));
  const left = !lv ? '<button class="btn sub" disabled>덱에 넣기</button>'
    : `<button class="btn sub" data-do="${inDeck ? 'out' : 'in'}">${inDeck ? '덱에서 빼기' : swap ? '그만두기' : '덱에 넣기'}</button>`;
  const right = lv >= CFG.maxLv ? '<button class="btn" disabled>최고 단계</button>'
    : `<button class="btn" data-do="buy" ${save.gold < cost ? 'disabled' : ''}>${lv ? '강화' : '데려오기'} <img src="${url('coin')}" width="20" height="20" alt="금화"> ${cost}</button>`;
  $('info').className = 'box ' + h.role;
  $('info').innerHTML = `<span class="art">${img('hero:' + h.id, 48)}</span>
    <div><h3>${h.name} <span>${ROLES[h.role].name}${lv ? `, ${lv}단계` : ''}</span></h3>
      <div class="stat"><span>캐기 <b>${s.mine}</b></span><span>공격 <b>${s.atk}</b></span><span>체력 <b>${s.hp}</b></span><span>걸음 <b>${h.speed}</b></span></div>
      <p>${ROLES[h.role].does}</p></div>
    <span class="art of">${img(h.icon, 36)}</span>
    <div>${swap ? '<p>덱이 꽉 찼다. 덱에서 뺄 캐릭터를 눌러라.</p>'
      : `<h3>${h.skill} <span>${h.cool}초마다</span></h3><p>${h.text(skillVal(h, Math.max(1, lv)))}</p>`}</div>
    <div class="act">${left}${right}</div>`;
}
const tapCard = (e, where) => {
  const b = e.target.closest('[data-id]');
  if (!b) return;
  wake();
  if (swap && where === 'deck') {
    save.deck[save.deck.indexOf(b.dataset.id)] = swap;
    swap = null; keep(); play('card');
  } else {
    swap = null; sel = b.dataset.id; play('tick');
  }
  lobby();
  $(`${where}-${sel}`)?.focus({ preventScroll: true });
};
$('deck').addEventListener('click', e => tapCard(e, 'deck'));
$('all').addEventListener('click', e => tapCard(e, 'all'));
$('info').addEventListener('click', e => {
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (!what) return;
  wake();
  if (what === 'out') { save.deck = save.deck.filter(id => id !== sel); play('card'); }
  if (what === 'in') {
    if (swap) swap = null;
    else if (save.deck.length < CFG.deck.size) { save.deck.push(sel); play('card'); }
    else { swap = sel; play('tick'); }
  }
  if (what === 'buy') {
    const lv = save.lv[sel] || 0, cost = lv ? CFG.upCost(lv) : heroOf(sel).price;
    if (save.gold < cost || lv >= CFG.maxLv) return play('no');
    save.gold -= cost;
    save.lv[sel] = lv + 1;
    play('buy');
  }
  keep(); lobby();
  $('info').querySelector(`[data-do="${what === 'buy' ? 'buy' : 'in'}"],[data-do="out"]`)?.focus({ preventScroll: true });
});
for (const [id, d] of [['up', -1], ['down', 1]]) $(id).addEventListener('click', () => {
  save.floor = clamp(save.floor + d, 1, save.top + 1);
  wake(); play('tick'); keep(); lobby();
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
  const cx = ex - 47;
  g.drawImage(SPR.ore.gold, cx - 3, gy - 24); g.drawImage(SPR.ore.diamond, cx + 7, gy - 22);
  R('#1f1020', cx - 2, gy - 13, 26, 12); R('#968b9e', cx - 1, gy - 12, 24, 9); R('#cfc6d2', cx - 1, gy - 12, 24, 2); R('#5f5468', cx - 1, gy - 5, 24, 2);
  for (const x of [cx + 1, cx + 15]) { R('#1f1020', x, gy - 4, 7, 7); R('#968b9e', x + 2, gy - 2, 3, 3); }
  /* 지금 덱에 있는 캐릭터들이 줄지어 서 있다 */
  save.deck.forEach((id, i) => {
    const x = Math.round((cx - 5) / 5 * i) + 1, y = gy - 11 + i % 2 * 4, up = !calm && (t * 1.6 + i * 0.37) % 1 < 0.5 ? 1 : 0;
    R('#2b1728', x + 3, y + 14, 11, 2);
    g.drawImage(SPR.hero[id][0], x, y - up);
  });
}

/* ================= 층 만들기 ================= */
const mat = (top, light, dark, front) => ({ top, light, dark, front });
/* 바탕은 어둡고 색이 옅다. 그래야 캐릭터, 몬스터, 광물이 먼저 눈에 들어온다 */
const THEMES = [
  { name: '흙굴', from: 1, floor: '#35263a', speck: '#3c2c41', shade: '#291c2d', rock: mat('#67505f', '#7a6271', '#54404e', '#493643'), dirt: mat('#715650', '#846862', '#5d4540', '#513b38'), bed: mat('#241722', '#33222f', '#1c111b', '#1c111b') },
  { name: '얼음굴', from: 6, floor: '#22344a', speck: '#293d55', shade: '#19283a', rock: mat('#486579', '#5a798d', '#3a5365', '#314859'), dirt: mat('#567785', '#6a8b98', '#456370', '#3b5662'), bed: mat('#142232', '#1f3144', '#0e1926', '#0e1926') },
  { name: '불굴', from: 11, floor: '#381f24', speck: '#402529', shade: '#2a1519', rock: mat('#694240', '#7d5450', '#553332', '#492a2b'), dirt: mat('#7a4c3a', '#8f5f4a', '#643b2d', '#563128'), bed: mat('#251116', '#351b20', '#1b0b0f', '#1b0b0f') },
];
const MID = [W >> 1, H >> 1];
const SIDES = [1, -1, W, -W];
let run = null;

const at = (c, r) => c < 0 || r < 0 || c >= W || r >= H ? BED : run.kind[r * W + c];
const solid = (c, r) => at(c, r) !== FLOOR;
const cellOf = u => clamp(Math.floor(u.y / T), 0, H - 1) * W + clamp(Math.floor(u.x / T), 0, W - 1);
const midOf = i => ({ x: (i % W + 0.5) * T, y: ((i / W | 0) + 0.5) * T });

function newRun(f) {
  run = {
    floor: f, th: [...THEMES].reverse().find(t => f >= t.from), clock: 0, time: CFG.time, gold: 0, ore: {}, kills: 0, used: 0,
    kind: new Uint8Array(N), hp: new Float32Array(N), max: new Float32Array(N), what: new Array(N), rub: new Uint8Array(N), pits: [],
    need: { ore: CFG.ore(f), mon: CFG.mon(f) }, got: { ore: 0, mon: 0 },
    heroes: [], mon: [], left: CFG.mon(f), nextAt: 1.5, boss: f % CFG.boss === 0,
    shots: [], bombs: [], drills: [], later: [], bits: [], notes: [], rings: [], loot: [],
    frozen: 0, shake: 0, fade: 0, end: null, door: -1, focus: null, beam: null,
  };
  const seed = ri(0, 99999), set = (c, r, k) => { if (c > 0 && r > 0 && c < W - 1 && r < H - 1) run.kind[r * W + c] = k; };
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++)
    run.kind[r * W + c] = !c || !r || c === W - 1 || r === H - 1 ? BED : hash(c >> 1, r >> 1, seed) * 0.7 + Math.random() * 0.3 < 0.45 ? DIRT : ROCK;
  /* 가운데 빈터와, 몬스터 굴에서 빈터까지 이어지는 길 */
  for (let r = MID[1] - 1; r <= MID[1] + 1; r++) for (let c = MID[0] - 2; c <= MID[0] + 2; c++) set(c, r, FLOOR);
  for (const [c0, r0] of shuffle([[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]]).slice(0, f < 3 ? 2 : f < 8 ? 3 : 4)) {
    let c = c0, r = r0;
    run.pits.push(r * W + c);
    while (Math.abs(c - MID[0]) > 2 || Math.abs(r - MID[1]) > 1) {
      set(c, r, FLOOR);
      const dc = Math.sign(MID[0] - c), dr = Math.sign(MID[1] - r);
      if (dr && (!dc || Math.random() < 0.62)) r += dr; else c += dc;
    }
  }
  /* 광물은 두세 개씩 모여 있다 */
  let left = run.need.ore + CFG.extraOre;
  const rocks = [];
  for (let i = 0; i < N; i++) if (run.kind[i] === DIRT || run.kind[i] === ROCK) rocks.push(i);
  for (const i of shuffle(rocks)) {
    if (left <= 0) break;
    if (run.kind[i] === ORE) continue;
    const o = draw1(ORES, f);
    for (const j of [i, ...shuffle(SIDES.map(d => i + d))].slice(0, ri(1, 3)))
      if (left > 0 && (run.kind[j] === DIRT || run.kind[j] === ROCK)) { run.kind[j] = ORE; run.what[j] = o; left--; }
  }
  for (let i = 0; i < N; i++) {
    const k = run.kind[i];
    run.hp[i] = run.max[i] = (k === ORE ? run.what[i].hp : k === DIRT ? ROCKS.dirt : ROCKS.rock) * CFG.rockHp(f);
  }
  /* 방어와 공격이 바깥, 채굴과 지원이 안쪽에 선다 */
  const rank = { guard: 0, fight: 1, dig: 2, help: 3 };
  const spots = [[1.5, 0.4], [-1.5, 0.4], [0.7, -0.7], [-0.7, -0.7], [0, 0.6]];
  [...save.deck].sort((a, b) => rank[heroOf(a).role] - rank[heroOf(b).role]).forEach((id, i) => {
    const h = heroOf(id), lv = save.lv[id], g = grow(lv), s = spots[i % spots.length];
    run.heroes.push({
      id, h, lv, x: (MID[0] + 0.5 + s[0]) * T, y: (MID[1] + 0.5 + s[1]) * T, r: 5,
      hp: h.hp * g, max: h.hp * g, atk: h.atk * g, mine: h.mine * g, heal: (h.heal || 0) * g, speed: h.speed, val: skillVal(h, lv),
      cool: h.cool * 0.3, think: rnd(0, 0.3), path: [], foe: null, pal: null, ore: -1, swing: 0, act: '', aim: 0, left: s[0] > 0,
      down: false, away: 0, rush: 0, taunt: 0, spin: 0, flash: 0, t: rnd(0, 9), moving: false, job: '', want: '', wantT: 0, pop: 0, spot: -1, side: -1,
    });
  });
  drawMap();
  save.pending = 0; keep();
  say(`지하 ${f}층`, run.boss ? `${BOSS.name}이 나온다` : run.th.name);
}
function spawn() {
  const f = run.floor, k = run.boss && run.left === Math.ceil(run.need.mon * 0.6) ? BOSS : draw1(MONS, f);
  const p = midOf(run.door), hp = k.hp * CFG.monHp(f);
  run.left--; run.door = -1;
  run.mon.push({
    k, x: p.x + rnd(-2, 2), y: p.y + rnd(-2, 2), r: k.size, hp, max: hp, atk: k.atk * CFG.monAtk(f), mine: k.dig, speed: k.speed, fly: !k.dig,
    think: 0, path: [], foe: null, swing: 0.3, t: rnd(0, 9), rise: 0.6, flash: 0, kt: 0, kx: 0, ky: 0, left: p.x > W * T / 2, lunge: 0, moving: false,
  });
  spark(p.x, p.y, [run.th.rock.light, run.th.rock.dark], 8, 40);
  if (k === BOSS) { say(BOSS.name); run.shake = 0.5; play('boom'); }
}

/* 한 칸 그리기. 아래가 뚫린 바위는 앞면이 보이게 그려 높이를 살린다 */
const CRACK = [[8, 8, 6, 6, 5, 3], [8, 8, 11, 7, 13, 9], [8, 8, 7, 11, 9, 14], [8, 8, 4, 9, 2, 8]];
function paint(c, r) {
  const g = run.mg, th = run.th, i = r * W + c, k = at(c, r), x = c * T, y = r * T;
  const R = (col, a, b, w, h) => { g.fillStyle = col; g.fillRect(x + a, y + b, w, h); };
  if (k === FLOOR) {
    R(th.floor, 0, 0, T, T);
    for (let j = 0; j < (run.rub[i] ? 4 : 1); j++) R(th.speck, Math.floor(hash(c, r, j) * 13), 4 + Math.floor(hash(c, r, j + 9) * 10), 3, j % 2 ? 2 : 1);
    if (solid(c, r - 1)) R(th.shade, 0, 0, T, 4);
    if (solid(c - 1, r)) R(th.shade, 0, 0, 2, T);
    if (run.pits.includes(i)) {
      R(th.rock.dark, 3, 3, 10, 12); R(th.rock.dark, 1, 5, 14, 8);
      R('#1f1020', 4, 4, 8, 10); R('#1f1020', 2, 6, 12, 6); R('#0f0710', 4, 6, 8, 6);
      R(th.rock.light, 4, 14, 8, 1); R(th.rock.light, 2, 12, 2, 1); R(th.rock.light, 12, 12, 2, 1);
    }
    return;
  }
  const m = k === BED ? th.bed : k === DIRT ? th.dirt : th.rock, front = !solid(c, r + 1);
  /* 광산 바깥은 무늬 없이 칠해서 광산만 떠 보이게 한다 */
  if (c < 0 || r < 0 || c >= W || r >= H) { R(m.dark, 0, 0, T, T); return; }
  R(m.top, 0, 0, T, T);
  if (k !== ORE) R(m.dark, 2 + Math.floor(hash(c, r, 40) * 9), 2 + Math.floor(hash(c, r, 50) * (front ? 4 : 11)), k === DIRT ? 2 : 4, k === DIRT ? 2 : 1);
  if (!solid(c, r - 1)) R(m.light, 0, 0, T, 2);
  if (!solid(c - 1, r)) R(m.light, 0, 0, 1, T);
  if (!solid(c + 1, r)) R(m.dark, T - 1, 0, 1, T);
  if (front) {
    R(m.front, 0, 10, T, 6); R(m.dark, 0, 10, T, 1); R(th.shade, 0, 15, T, 1);
  }
  if (k === BED) return;
  if (k === ORE) g.drawImage(SPR.ore[run.what[i].id], x, y);
  const hurt = Math.ceil((1 - run.hp[i] / run.max[i]) * CRACK.length);
  for (let j = 0; j < hurt; j++) {
    const q = CRACK[j];
    for (let s = 0; s < 4; s += 2) for (let n = 0; n <= 5; n++) R('#1f1020', Math.round(q[s] + (q[s + 2] - q[s]) * n / 5), Math.round(q[s + 1] + (q[s + 3] - q[s + 1]) * n / 5), 1, 1);
  }
}
const repaint = i => { const c = i % W, r = i / W | 0; for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) paint(x, y); };
/* 지도를 통째로 다시 그린다. 광산 바깥은 단단한 바위로 채운다 */
function drawMap() {
  run.map = canvas(Math.max(1, vw), Math.max(1, vh));
  run.mg = run.map.getContext('2d');
  run.mg.translate(ox, oy);
  for (let r = -Math.ceil(oy / T); r * T < vh - oy; r++) for (let c = -Math.ceil(ox / T); c * T < vw - ox; c++) paint(c, r);
}

/* ================= 길 찾기 ================= */
/* 그 몸으로 각 칸까지 몇 초 걸리는지 잰다. 막힌 칸은 부수는 시간까지 넣는다.
   몬스터는 광물을 부수지 못한다(부수면 목표를 못 채우는 판이 생긴다) */
const cost = new Float32Array(N), prev = new Int16Array(N), seen = new Uint8Array(N);
function scout(u) {
  const pace = T / u.speed, dig = u.mine * (u.rush > 0 ? 3 : 1), s = cellOf(u);
  cost.fill(1e9); prev.fill(-1); seen.fill(0);
  cost[s] = 0;
  for (;;) {
    let i = -1, b = 1e8;
    for (let j = 0; j < N; j++) if (!seen[j] && cost[j] < b) { b = cost[j]; i = j; }
    if (i < 0) return;
    seen[i] = 1;
    for (const d of SIDES) {
      const j = i + d, k = run.kind[j];
      if (k === BED || seen[j] || (k === ORE && u.k)) continue;
      const v = b + pace + (k === FLOOR ? 0 : run.hp[j] / dig);
      if (v < cost[j]) { cost[j] = v; prev[j] = i; }
    }
  }
}
const route = i => { const p = []; while (i >= 0 && prev[i] >= 0) { p.push(i); i = prev[i]; } return p.reverse(); };

/* 벽에 막히며 걷기 */
const BODY = 3.4;
function walk(u, dx, dy) {
  const wall = (x, y) => u.fly ? at(Math.floor(x / T), Math.floor(y / T)) === BED : solid(Math.floor(x / T), Math.floor(y / T));
  if (dx) {
    const x = u.x + dx, e = x + Math.sign(dx) * BODY;
    if (!wall(e, u.y - BODY) && !wall(e, u.y + BODY)) u.x = x;
    else if (!wall(u.x, u.y)) u.x = dx > 0 ? Math.min(x, Math.floor(e / T) * T - BODY - 0.01) : Math.max(x, (Math.floor(e / T) + 1) * T + BODY + 0.01);
  }
  if (dy) {
    const y = u.y + dy, e = y + Math.sign(dy) * BODY;
    if (!wall(u.x - BODY, e) && !wall(u.x + BODY, e)) u.y = y;
    else if (!wall(u.x, u.y)) u.y = dy > 0 ? Math.min(y, Math.floor(e / T) * T - BODY - 0.01) : Math.max(y, (Math.floor(e / T) + 1) * T + BODY + 0.01);
  }
}
/* 정해 둔 길을 따라간다. 앞이 막혀 있으면 부순다 */
const CHIP = 0.36;
function follow(u, dt) {
  const i = u.path[0];
  if (i === undefined) return;
  const p = midOf(i), dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy), here = cellOf(u);
  const v = Math.min(d, u.speed * dt);
  if (run.kind[i] === FLOOR || u.fly) {
    if (d < 2.5) { u.path.shift(); return; }
    u.moving = true;
    if (Math.abs(dx) > 2) u.left = dx < 0;
    walk(u, dx / d * v, dy / d * v);
    return;
  }
  if (!SIDES.includes(i - here)) { u.think = 0; return; }
  const x = u.x, y = u.y;
  walk(u, dx / d * v, dy / d * v);
  u.moving = Math.hypot(u.x - x, u.y - y) > u.speed * dt * 0.4;
  u.act = 'dig'; u.aim = Math.atan2(Math.sign(i - here) * (Math.abs(i - here) === W), Math.abs(i - here) === 1 ? i - here : 0);
  if (Math.abs(i - here) === 1) u.left = i < here;
  if (u.swing > 0) return;
  u.swing = CHIP;
  hitTile(i, u.mine * CHIP);
}
/* 서로 겹치면 조금씩 밀어낸다. 같은 편끼리는 더 멀리 떨어져 서야 누가 누군지 보인다 */
function apart(dt) {
  const all = [...run.heroes.filter(u => !u.down && u.away <= 0), ...run.mon.filter(m => m.rise <= 0)];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], room = (a.r + b.r) * (!a.k === !b.k ? 1.3 : 0.85), d = far(a, b);
    if (!a.fly !== !b.fly || d >= room) continue;
    const way = d > 0.1 ? Math.atan2(a.y - b.y, a.x - b.x) : rnd(0, 6.3), push = (room - d) * Math.min(1, dt * 9), w = b.r / (a.r + b.r);
    walk(a, Math.cos(way) * push * w, Math.sin(way) * push * w);
    walk(b, -Math.cos(way) * push * (1 - w), -Math.sin(way) * push * (1 - w));
  }
}

/* ================= 때리고 캐기 ================= */
const spark = (x, y, cols, n, pow = 60) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.3), v = rnd(pow * 0.3, pow);
    run.bits.push({ x, y, z: rnd(2, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(20, 70), life: rnd(0.25, 0.6), col: pickOne(cols), s: ri(1, 2) });
  }
};
const note = (x, y, str, col, big) => run.notes.push({ x, y, im: label(str, col), t: 0, big });
const ring = (x, y, r, col, dur = 0.35) => run.rings.push({ x, y, r, col, dur, t: 0 });

function hitTile(i, pow) {
  const k = run.kind[i];
  if (k === FLOOR || k === BED || k === undefined) return;
  const pal = k === ORE ? ORE_PAL[run.what[i].id] : null, m = run.th[k === DIRT ? 'dirt' : 'rock'], cols = pal ? [pal.a, pal.b, m.dark] : [m.light, m.dark], p = midOf(i);
  run.hp[i] -= pow;
  if (run.hp[i] > 0.01) { if (pal || Math.random() < 0.5) spark(p.x, p.y, cols, 1, 36); paint(i % W, i / W | 0); play('tick'); return; }
  run.kind[i] = FLOOR; run.rub[i] = 1;
  spark(p.x, p.y, cols, k === ORE ? 10 : 4);
  repaint(i);
  play('crash');
  if (k !== ORE) return;
  const o = run.what[i];
  run.ore[o.id] = (run.ore[o.id] || 0) + 1;
  run.got.ore++;
  earn(o.gold);
  run.loot.push({ x: p.x, y: p.y, im: SPR.ore[o.id], to: 'ore', t: 0 });
  play('gem', ORES.indexOf(o));
}
const earn = n => { run.gold += n; save.pending = run.gold; keep(); };
function hurtMon(m, dmg, from) {
  if (m.hp <= 0) return;
  m.hp -= dmg; m.flash = 0.06;
  if (from && m.k.size < 9) { const d = far(m, from) || 1; m.kt = 0.09; m.kx = (m.x - from.x) / d * 55; m.ky = (m.y - from.y) / d * 55; }
  if (m.hp > 0.01) { spark(m.x, m.y - 4, ['#fff4e2'], 2, 46); return; }
  m.hp = 0;
  run.kills++; run.got.mon++;
  earn(m.k.gold);
  spark(m.x, m.y - 4, { slime: ['#a9dc5c', '#649c3a'], bat: ['#a672d6', '#6b4099'], golem: ['#cfc6d2', '#968b9e', '#4fdcc6'] }[m.k.id], m.k === BOSS ? 60 : 14, m.k === BOSS ? 160 : 80);
  run.loot.push({ x: m.x, y: m.y - 6, im: SPR.foe, to: 'mon', t: 0 });
  play('kill');
  if (m.k === BOSS) { run.shake = 0.6; play('boom'); }
}
function hurtHero(u, dmg) {
  if (u.down || u.away > 0) return;
  u.hp -= u.taunt > 0 ? dmg * 0.3 : dmg;
  u.flash = 0.12;
  play('hurt');
  if (u.hp > 0) return;
  Object.assign(u, { hp: 0, down: true, rush: 0, taunt: 0, spin: 0, ore: -1, foe: null, path: [], act: '', job: '' });
  note(u.x, u.y, '쓰러졌다', '#ff8a7d');
  spark(u.x, u.y - 4, ['#ff7b6e', '#fff4e2'], 12, 70);
  run.shake = 0.2;
  play('fall');
}

/* ================= 캐릭터 ================= */
const ready = m => m.hp > 0 && m.rise <= 0;
const inReach = (u, m) => far(u, m) <= u.h.range + m.k.size;
/* 광물을 넉넉히 캤으면 채굴 캐릭터도 싸우러 간다 */
const fights = u => u.h.role !== 'dig' || run.got.ore >= run.need.ore;

/* 다음에 할 일을 정한다. 0.3초쯤마다 다시 생각한다 */
function plan(u) {
  scout(u);
  const foes = run.mon.filter(ready);
  const nearFoe = () => {
    let best = null, low = 1e8;
    for (const m of foes) {
      let s = cost[cellOf(m)] - (m === u.foe ? 0.5 : 0);
      /* 방어 캐릭터는 동료를 물고 있는 몬스터부터 막는다 */
      if (u.h.role === 'guard' && m.foe && m.foe !== u) s -= 0.8;
      if (s < low) { low = s; best = m; }
    }
    return best;
  };
  const nearOre = () => {
    let best = -1, low = 1e8;
    for (let i = 0; i < N; i++) {
      if (run.kind[i] !== ORE) continue;
      const s = cost[i] - run.what[i].gold * 0.03 - (i === u.ore ? 0.8 : 0)
        + (run.heroes.some(v => v !== u && !v.down && v.ore === i) ? 2 : 0) + (run.heroes.some(v => v !== u && !v.down && v.ore >= 0 && v.spot === prev[i]) ? 2.5 : 0);
      if (s < low) { low = s; best = i; }
    }
    return best;
  };
  u.pal = null;
  if (u.heal) {
    const weak = run.heroes.filter(v => !v.down && v.away <= 0 && v.hp < v.max * 0.85).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (weak) { u.pal = weak; u.foe = null; u.ore = -1; u.path = route(cellOf(weak)); return; }
  }
  const first = u.h.role === 'fight' || u.h.role === 'guard' || (fights(u) && run.got.ore >= run.need.ore);
  const foe = first ? nearFoe() : null;
  if (foe) { u.foe = foe; u.ore = -1; u.path = route(cellOf(foe)); return; }
  u.foe = null;
  u.ore = nearOre();
  u.path = u.ore < 0 ? [] : route(u.ore);
  u.spot = u.ore < 0 ? -1 : prev[u.ore];   // 서서 캘 칸
}
/* 지금 하는 일. 머리 옆과 카드에 같은 그림으로 보여 준다 */
const JOBS = { dig: 'doDig', fight: 'doFight', heal: 'doHeal', guard: 'doGuard' };
const jobOf = u => u.down ? '' : u.away > 0 ? 'dig' : u.taunt > 0 ? 'guard' : u.pal ? 'heal'
  : u.foe || (u.act === 'hit' && u.swing > 0) ? u.h.role === 'guard' ? 'guard' : 'fight' : u.ore >= 0 ? 'dig' : '';
function stepHero(u, dt) {
  u.t += dt; u.moving = false;
  /* 그림이 깜빡이지 않게, 하는 일이 잠깐 이어졌을 때만 바꾼다 */
  const j = jobOf(u);
  u.pop = Math.max(0, u.pop - dt);
  u.wantT = j === u.want ? u.wantT + dt : 0; u.want = j;
  if (j !== u.job && (u.wantT > 0.18 || !u.job || !j)) { u.job = j; u.pop = 0.16; }
  /* 그림은 상대나 광물의 반대쪽 어깨에 붙인다. 그래야 하고 있는 일을 가리지 않는다 */
  const to = u.pal || u.foe || (u.ore >= 0 ? midOf(u.ore) : null);
  if (to && Math.abs(to.x - u.x) > 5) u.side = to.x < u.x ? 1 : -1;
  u.flash = Math.max(0, u.flash - dt);
  if (u.down) return;
  u.cool = Math.max(0, u.cool - dt);
  if (u.away > 0) { u.away -= dt; return; }
  for (const k of ['rush', 'taunt', 'spin']) u[k] = Math.max(0, u[k] - dt);
  u.swing = Math.max(0, u.swing - dt * (u.rush > 0 && u.act === 'dig' ? 3 : 1));
  if (u.rush > 0 && Math.random() < dt * 14) spark(u.x, u.y - 6, ['#ffd55e', '#fff4e2'], 1, 40);
  if ((u.think -= dt) <= 0) { u.think = rnd(0.2, 0.35); plan(u); }

  if (u.pal && !u.pal.down && far(u, u.pal) <= u.h.range) {
    if (u.swing > 0) return;
    u.swing = u.h.gap; u.act = 'hit'; u.aim = -Math.PI / 2;
    if (Math.abs(u.pal.x - u.x) > 2) u.left = u.pal.x < u.x;
    run.shots.push({ x: u.x, y: u.y - 8, pal: u.pal, heal: u.heal });
    return;
  }
  if (fights(u)) {
    let foe = null, near = 1e9;
    for (const m of run.mon) if (ready(m) && inReach(u, m) && far(u, m) - m.k.size < near) { near = far(u, m) - m.k.size; foe = m; }
    if (foe) {
      if (u.swing > 0) return;
      u.swing = u.h.gap; u.act = 'hit'; u.aim = Math.atan2(foe.y - u.y, foe.x - u.x);
      if (Math.abs(foe.x - u.x) > 2) u.left = foe.x < u.x;
      if (u.h.range > 20) { run.shots.push({ x: u.x, y: u.y - 5, m: foe, id: u.id, dmg: u.atk, from: u }); play('shoot'); }
      else { hurtMon(foe, u.atk, u); play('slap'); }
      return;
    }
  }
  follow(u, dt);
}

/* ================= 몬스터 ================= */
function chase(m) {
  if (!m.fly) scout(m);
  let best = null, low = 1e8;
  for (const u of run.heroes) {
    if (u.down || u.away > 0) continue;
    const d = far(m, u);
    let s = m.fly ? d / m.speed : cost[cellOf(u)];
    if (s > 1e8) s = 1000 + d;
    /* 방패병은 가까운 몬스터의 눈길을 끈다. 도발 중이면 모두 그쪽으로 간다 */
    if (u.h.role === 'guard' && d < 52) s *= 0.4;
    if (u.taunt > 0) s = -1;
    if (u === m.foe) s -= 0.4;
    if (s < low) { low = s; best = u; }
  }
  m.foe = best;
  m.path = best && !m.fly ? route(cellOf(best)) : [];
}
function stepMon(m, dt) {
  m.t += dt; m.moving = false;
  m.lunge = Math.max(0, m.lunge - dt);
  if (m.rise > 0) { m.rise -= dt; return; }
  m.swing = Math.max(0, m.swing - dt);
  if (m.kt > 0) { m.kt -= dt; walk(m, m.kx * dt, m.ky * dt); return; }
  if ((m.think -= dt) <= 0) { m.think = rnd(0.25, 0.4); chase(m); }
  const u = m.foe;
  if (!u) return;
  if (u.down || u.away > 0) { m.think = 0; return; }
  if (far(m, u) <= m.k.size + 9) {
    if (m.swing > 0) return;
    m.swing = m.k.gap; m.lunge = 0.16; m.aim = Math.atan2(u.y - m.y, u.x - m.x); m.left = u.x < m.x;
    hurtHero(u, m.atk);
    return;
  }
  if (m.fly) {
    const a = Math.atan2(u.y - m.y, u.x - m.x) + Math.sin(m.t * 3.4) * 0.7;
    walk(m, Math.cos(a) * m.speed * dt, Math.sin(a) * m.speed * dt);
    m.left = Math.cos(a) < 0;
    return;
  }
  /* 슬라임은 통통 뛰어서 오므로 뛸 때만 나아간다 */
  m.speed = m.k.speed * (m.k.id === 'slime' ? m.t % 0.75 < 0.45 ? 1.6 : 0.02 : 1);
  follow(m, dt);
  m.speed = m.k.speed;
  if (m.k !== BOSS) return;
  /* 대왕 골렘은 지나가는 자리의 바위를 모두 부순다 */
  m.smash = (m.smash || 0) - dt;
  if (m.smash > 0) return;
  m.smash = 0.3;
  for (let i = 0; i < N; i++) if ((run.kind[i] === DIRT || run.kind[i] === ROCK) && far(midOf(i), m) < 20) hitTile(i, m.mine * 0.3);
}

/* ================= 스킬 ================= */
const later = (t, f) => run.later.push({ t, f });
const TILE = 0.5;    // 폭탄과 드릴이 바위에 주는 피해 비율
const SLOW = 0.12;   // 스킬을 쓰는 순간 시간이 흐르는 빠르기
const ores = () => { const a = []; for (let i = 0; i < N; i++) if (run.kind[i] === ORE) a.push(i); return a; };
const foes = () => run.mon.filter(ready);
const NO = { ore: '남은 광물이 없다', mon: '몬스터가 없다', hurt: '다친 동료가 없다' };

/* 못 쓰는 상황이면 까닭을 돌려준다. lit에는 스킬이 닿는 곳을 담는다(스킬을 쓰는 순간 그곳만 밝다) */
const SKILLS = {
  miner(u, v, lit) {
    if (!ores().length) return NO.ore;
    if (u.ore >= 0) lit.push({ ...midOf(u.ore), r: 12 });
    u.rush = v; ring(u.x, u.y, 18, '#ffd55e');
    play('card');
  },
  bomber(u, v, lit) {
    let best = null, top = 0;
    for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) {
      const p = midOf(r * W + c);
      let s = 0;
      for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (at(x, y) === ORE) s += 1 + run.what[y * W + x].gold * 0.01;
      for (const m of foes()) if (far(m, p) < 26) s += 0.7;
      if (s > top) { top = s; best = p; }
    }
    if (!best) return NO.ore;
    lit.push({ ...best, r: 27 });
    run.bombs.push({ x0: u.x, y0: u.y - 6, x1: best.x, y1: best.y, t: 0, dmg: v });
    play('shoot');
  },
  mole(u, v, lit) {
    const list = ores().sort((a, b) => run.what[b].gold - run.what[a].gold || far(midOf(a), u) - far(midOf(b), u)).slice(0, Math.floor(v));
    if (!list.length) return NO.ore;
    for (const i of list) lit.push({ ...midOf(i), r: 13 });
    const dirt = [run.th.dirt.light, run.th.dirt.dark];
    spark(u.x, u.y, dirt, 16, 60);
    u.away = 0.35 + list.length * 0.2; u.ore = -1; u.think = 0;
    list.forEach((i, n) => later(0.2 + n * 0.2, () => { const p = midOf(i); spark(p.x, p.y, dirt, 10, 60); ring(p.x, p.y, 14, '#d3a077'); hitTile(i, 9999); }));
    later(u.away, () => spark(u.x, u.y, dirt, 12, 60));
    play('crash');
  },
  robot(u, v, lit) {
    let best = null, top = 0;
    for (const [across, n] of [[true, H], [false, W]]) for (let k = 1; k < n - 1; k++) {
      let s = 0;
      for (let j = 1; j < (across ? W : H) - 1; j++) { const i = across ? k * W + j : j * W + k; if (run.kind[i] === ORE) s += 1 + run.what[i].gold * 0.01; }
      for (const m of foes()) if (Math.abs((across ? m.y : m.x) - (k + 0.5) * T) < 13) s += 0.6;
      if (s > top) { top = s; best = { across, k }; }
    }
    if (!best) return NO.ore;
    lit.push(best.across ? { x: 0, y: best.k * T, w: W * T, h: T } : { x: best.k * T, y: 0, w: T, h: H * T });
    const len = (best.across ? W : H) * T, back = (best.across ? u.x : u.y) > len / 2;
    run.drills.push({ ...best, pos: back ? len - T : T, way: back ? -1 : 1, len, dmg: v, hit: new Set() });
    run.shake = 0.5;
    play('drill');
  },
  shield(u, v, lit) {
    if (!foes().length) return NO.mon;
    for (const m of foes()) lit.push({ on: m, r: m.k.size + 9 });
    u.taunt = v; ring(u.x, u.y, 70, '#7fb6ea', 0.5);
    for (const m of foes()) m.think = 0;
    play('slap'); play('card');
  },
  sword(u, v, lit) {
    let best = -1, top = 0;
    for (let i = 0; i < N; i++) {
      if (run.kind[i] !== FLOOR) continue;
      const p = midOf(i), s = foes().filter(m => far(m, p) < 24 + m.k.size).length;
      if (s && s - far(p, u) * 0.002 > top) { top = s - far(p, u) * 0.002; best = i; }
    }
    if (best < 0) return NO.mon;
    const p = midOf(best);
    lit.push({ ...p, r: 28 });
    /* 느려진 동안은 제자리에서 보여 주고, 풀리는 순간 뛰어든다 */
    later(CFG.focus * SLOW, () => {
      if (u.down) return;
      for (let k = 0; k <= 1; k += 0.12) run.bits.push({ x: u.x + (p.x - u.x) * k, y: u.y + (p.y - u.y) * k, z: 5, vx: 0, vy: 0, vz: 0, up: true, life: 0.2 + k * 0.2, col: '#fff4e2', s: 3 });
      u.x = p.x; u.y = p.y; u.spin = 0.4; u.think = 0;
      ring(p.x, p.y, 28, '#fff4e2', 0.25);
      for (const m of foes()) if (far(m, u) < 26 + m.k.size) hurtMon(m, v, u);
      run.shake = 0.15;
      play('slash');
    });
  },
  archer(u, v, lit) {
    if (!foes().length) return NO.mon;
    for (const m of foes()) lit.push({ on: m, r: m.k.size + 9 });
    foes().forEach((m, n) => { for (let k = 0; k < 3; k++) run.shots.push({ fall: 0.25 + n * 0.05 + k * 0.09, dx: rnd(-5, 5), m, dmg: v / 3 }); });
    play('slash');
  },
  mage(u, v, lit) {
    if (!foes().length) return NO.mon;
    for (const m of foes()) lit.push({ on: m, r: m.k.size + 9 });
    run.frozen = v; ring(u.x, u.y, 130, '#8ff0e2', 0.5);
    play('ice');
  },
  healer(u, v, lit) {
    const fell = run.heroes.filter(w => w.down).sort((a, b) => b.max - a.max)[0];
    if (!fell && run.heroes.every(w => w.hp > w.max * 0.98)) return NO.hurt;
    for (const w of run.heroes) lit.push({ on: w, r: 17 });
    if (fell) { fell.down = false; fell.hp = 1; fell.think = 0; note(fell.x, fell.y, '일어났다', '#a8f06a'); }
    for (const w of run.heroes) if (!w.down) { w.hp = Math.min(w.max, w.hp + w.max * v / 100); ring(w.x, w.y, 13, '#a8f06a'); }
    play('heal');
  },
  clock(u, v) {
    run.time += v;
    ring(u.x, u.y, 40, '#ffd55e', 0.5);
    run.loot.push({ x: u.x, y: u.y - 8, im: SPR.sand, to: 'clock', t: 0 });
    play('win');
  },
};
/* 카드에서 그 캐릭터로 빛이 날아간다 */
function beam(u) {
  const card = $('hand-' + u.id)?.getBoundingClientRect(), box = $('app').getBoundingClientRect();
  if (card?.width) run.beam = { u, x: (card.left + card.width / 2 - box.left) / unit - ox, y: (card.top - box.top) / unit - oy, t: 0 };
}
function use(id) {
  const u = run?.heroes.find(v => v.id === id);
  if (!u || run.end || run.fade < 1) return false;
  /* 아직 못 쓰는 카드를 눌러도 그 캐릭터가 어디 있는지는 알려 준다 */
  if (u.down || u.away > 0 || u.cool > 0) { beam(u); return false; }
  const lit = [], why = SKILLS[id](u, u.val, lit);
  if (why) { note(u.x, u.y, why, '#fff4e2'); play('no'); return false; }
  run.notes = run.notes.filter(n => !n.big);
  note(u.x, u.y, id === 'clock' ? `+${u.val}초` : u.h.skill, '#ffd55e', true);
  /* 잠깐 시간을 늦추고, 쓴 캐릭터와 스킬이 닿는 곳만 밝힌다 */
  run.focus = { u, lit, t: CFG.focus }; beam(u);
  u.cool = u.h.cool; run.used++;
  return true;
}

/* ================= 한 판 진행 ================= */
function step(dt) {
  run.clock += dt;
  if (run.fade < 1) { run.fade += dt / 0.4; return; }
  if (run.end) {
    fx(dt);
    for (const u of run.heroes) u.t += dt;
    if ((run.end.t -= dt) <= 0) finish();
    return;
  }
  if (run.beam && (run.beam.t += dt) > 0.3) run.beam = null;
  if (run.focus) { if ((run.focus.t -= dt) <= 0) run.focus = null; else dt *= SLOW; }
  const was = Math.ceil(run.time);
  run.time -= dt;
  if (run.time < CFG.warn && Math.ceil(run.time) !== was && run.time > 0) play('beep');

  /* 한꺼번에 나와 있는 몬스터 수를 막아 눈으로 따라갈 수 있게 한다. 나올 구멍은 1.2초 앞서 정해 붉게 알린다 */
  run.nextAt -= dt;
  if (run.left > 0 && run.mon.length < CFG.crowd) {
    /* 싸울 상대가 없으면 다음 몬스터가 서둘러 나온다 */
    if (!run.mon.length) run.nextAt = Math.min(run.nextAt, 1.2);
    if (run.nextAt <= 1.2 && run.door < 0) run.door = pickOne(run.pits);
    if (run.nextAt <= 0) { spawn(); run.nextAt = CFG.wave(run.floor); }
  } else run.nextAt = Math.max(run.nextAt, 1.2);

  for (const u of run.heroes) stepHero(u, dt);
  if (run.frozen > 0) run.frozen -= dt; else for (const m of run.mon) stepMon(m, dt);
  for (const m of run.mon) m.flash = Math.max(0, m.flash - dt);
  apart(dt);

  for (const s of run.shots) {
    if (s.fall !== undefined) { if ((s.fall -= dt) <= 0) { s.done = true; hurtMon(s.m, s.dmg); } continue; }
    if (s.pal) { cure(s, dt); continue; }
    const dx = s.m.x - s.x, dy = s.m.y - 5 - s.y, d = Math.hypot(dx, dy), v = 230 * dt;
    s.a = Math.atan2(dy, dx);
    if (s.m.hp <= 0) s.done = true;
    else if (d <= v) { s.done = true; hurtMon(s.m, s.dmg, s.from); }
    else { s.x += dx / d * v; s.y += dy / d * v; }
  }
  for (const b of run.bombs) if ((b.t += dt) > 0.75) { b.done = true; boom(b); }
  for (const d of run.drills) {
    d.pos += d.way * 230 * dt;
    const j = Math.floor(d.pos / T), x = d.across ? d.pos : (d.k + 0.5) * T, y = d.across ? (d.k + 0.5) * T : d.pos;
    if (d.pos < 0 || d.pos > d.len) { d.done = true; continue; }
    if (!d.hit.has(j)) { d.hit.add(j); hitTile(d.across ? d.k * W + j : j * W + d.k, d.dmg * TILE); }
    for (const m of foes()) if (!d.hit.has(m) && Math.hypot(m.x - x, m.y - y) < 12 + m.k.size) { d.hit.add(m); hurtMon(m, d.dmg); }
    spark(x, y, [run.th.rock.light, '#cfc6d2'], 1, 60);
  }
  for (const l of [...run.later]) if ((l.t -= dt) <= 0) { l.done = true; l.f(); }
  for (const k of ['shots', 'bombs', 'drills', 'later']) run[k] = run[k].filter(s => !s.done);
  run.mon = run.mon.filter(m => m.hp > 0);
  fx(dt);

  if (run.got.ore >= run.need.ore && run.got.mon >= run.need.mon) over(true, '해냈다');
  else if (run.heroes.every(u => u.down)) over(false, '모두 쓰러졌다');
  else if (run.time <= 0) { run.time = 0; over(false, '시간이 다 됐다'); }
}
function over(win, why) {
  run.end = { win, why, t: 1.6 }; run.focus = run.beam = null; run.notes = [];
  say(why);
  play(win ? 'win' : 'over');
}
/* 치료사가 던진 십자가 동료에게 닿으면 체력이 찬다 */
function cure(s, dt) {
  const p = s.pal, dx = p.x - s.x, dy = p.y - 8 - s.y, d = Math.hypot(dx, dy), v = 150 * dt;
  if (d > v) { s.x += dx / d * v; s.y += dy / d * v; return; }
  s.done = true;
  if (p.down) return;
  p.hp = Math.min(p.max, p.hp + s.heal);
  for (let i = 0; i < 3; i++) run.bits.push({ x: p.x + rnd(-6, 6), y: p.y, z: rnd(4, 12), vx: 0, vy: 0, vz: 30, up: true, life: 0.4, col: '#a8f06a', s: 2 });
}
function boom(b) {
  const c0 = Math.floor(b.x1 / T), r0 = Math.floor(b.y1 / T);
  for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) if (at(c, r) !== BED) hitTile(r * W + c, b.dmg * TILE);
  for (const m of foes()) if (Math.hypot(m.x - b.x1, m.y - b.y1) < 26 + m.k.size / 2) hurtMon(m, b.dmg, { x: b.x1, y: b.y1 });
  spark(b.x1, b.y1, ['#fff4e2', '#ffd55e', '#ee9440', '#e0483f'], 34, 130);
  ring(b.x1, b.y1, 36, '#fff4e2', 0.22);
  run.shake = 0.3;
  play('boom');
}
function fx(dt) {
  run.shake = Math.max(0, run.shake - dt);
  for (const b of run.bits) {
    b.life -= dt;
    if (b.up) { b.z += b.vz * dt; continue; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 260 * dt;
    if (b.z < 0) { b.z = 0; b.vx *= 0.7; b.vy *= 0.7; b.vz *= -0.3; }
  }
  run.bits = run.bits.filter(b => b.life > 0);
  for (const n of run.notes) n.t += dt;
  run.notes = run.notes.filter(n => n.t < (n.big ? 1.2 : 0.8));
  for (const n of run.rings) n.t += dt / n.dur;
  run.rings = run.rings.filter(n => n.t < 1);
  for (const n of run.loot) if ((n.t += dt / 0.55) >= 1) bump(n.to);
  run.loot = run.loot.filter(n => n.t < 1);
}

/* ================= 그리기 ================= */
const mapCv = $('map'), vg = mapCv.getContext('2d'), dark = canvas(1, 1), dg = dark.getContext('2d');
let vw = 0, vh = 0, ox = 0, oy = 0, unit = 2, topY = 0;
const bag = { ore: { x: 0, y: 0 }, mon: { x: 0, y: 0 }, clock: { x: 0, y: 0 } };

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
/* 위 글자, 광산, 카드를 한 덩어리로 붙이고, 다 들어오는 가장 큰 배율을 고른다. 눈이 오가는 거리가 짧아진다 */
const SEEN = H - 0.6;   // 보이는 칸 수: 위쪽 벽은 다, 아래쪽 벽은 조금만
function fit() {
  const dpr = window.devicePixelRatio || 1, box = $('app').getBoundingClientRect();
  if (!box.width) return;
  const hud = $('hud').offsetHeight, room = box.height - hud - $('hand').offsetHeight - 16;
  const s = Math.max(1, Math.floor(Math.min(box.width * dpr / ((W - 1) * T), room * dpr / (SEEN * T))));
  unit = s / dpr;
  const rest = Math.max(0, room - SEEN * T * unit), y0 = Math.round(rest * 0.4);
  $('hud').style.transform = `translateY(${y0}px)`;
  $('hand').style.transform = `translateY(${Math.round(y0 - rest)}px)`;
  vw = Math.ceil(box.width / unit); vh = Math.ceil(box.height / unit);
  ox = Math.round((vw - W * T) / 2); oy = Math.round((y0 + hud + 6) / unit); topY = 2 - Math.floor(6 / unit);
  $('say').style.top = (oy + H * T / 2) * unit + 'px';
  for (const cv of [mapCv, dark]) { cv.width = vw; cv.height = vh; }
  mapCv.style.width = vw * unit + 'px'; mapCv.style.height = vh * unit + 'px';
  for (const k in bag) { const r = $('g-' + k).getBoundingClientRect(); bag[k] = { x: (r.left - box.left + 18) / unit - ox, y: (r.top - box.top + 16) / unit - oy }; }
  if (run) drawMap();
  const sb = $('sky').getBoundingClientRect();
  if (sb.width) {
    const k = Math.max(1, Math.round(2.5 * dpr)) / dpr;
    sw = sceneCv.width = Math.ceil(sb.width / k); sh = sceneCv.height = Math.ceil(sb.height / k);
    sceneCv.style.width = sw * k + 'px'; sceneCv.style.height = sh * k + 'px';
    scene(performance.now() / 1000);
  }
}
const spin = (g, im, x, y, a, s = 1) => { g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); g.scale(s, s); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore(); };
/* 손에 든 것. lean은 그림이 원래 향하는 각도, px와 py는 손으로 쥔 점 */
const hold = (g, im, x, y, left, a, lean, px, py) => {
  g.save(); g.translate(Math.round(x), Math.round(y));
  if (left) g.scale(-1, 1);
  g.rotate(a - lean); g.drawImage(im, -px, -py); g.restore();
};
const bar = (g, x, y, w, rate, col) => {
  g.fillStyle = '#1f1020'; g.fillRect(x - w / 2 - 1, y, w + 2, 4);
  g.fillStyle = col; g.fillRect(x - w / 2, y + 1, Math.max(1, Math.round(w * rate)), 2);
};
/* 몸과 손에 든 것을 따로 그린 뒤, 바깥에 한 점 굵기의 테두리를 둘러 얹는다. 우리 편은 밝게, 몬스터는 붉게 */
const RIM = { hero: '#fff4e2', mon: '#d0323c', ice: '#8ff0e2' };
const PAD = 44, body = canvas(PAD * 2, PAD * 2), bg = body.getContext('2d'), rim = canvas(PAD * 2, PAD * 2), rg = rim.getContext('2d');
function stamp(g, x, y, col, draw) {
  bg.setTransform(1, 0, 0, 1, 0, 0); bg.clearRect(0, 0, PAD * 2, PAD * 2);
  bg.imageSmoothingEnabled = false;
  bg.setTransform(1, 0, 0, 1, PAD - x, PAD - y);
  draw(bg);
  rg.globalCompositeOperation = 'copy'; rg.drawImage(body, 0, 0);
  rg.globalCompositeOperation = 'source-in'; rg.fillStyle = col; rg.fillRect(0, 0, PAD * 2, PAD * 2);
  for (const [a, b] of SIDE4) g.drawImage(rim, x - PAD + a, y - PAD + b);
  g.drawImage(body, x - PAD, y - PAD);
}
const SIDE4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const hitArt = Object.fromEntries(HEROES.map(h => [h.id, tintSprite(SPR.hero[h.id][0], '#ff8a7d', 0.6)]));
const redBomb = tintSprite(SPR.bomb, '#e0483f');

function drawHero(g, u) {
  if (u.away > 0) return;
  const x = Math.round(u.x), y = Math.round(u.y);
  if (u.down) { spin(g, SPR.down[u.id], x, y - 1, u.left ? 1.57 : -1.57); return; }
  const art = HERO_ART[u.id], win = run.end?.win, hop = win && !calm ? Math.round(Math.abs(Math.sin(u.t * 9)) * 6) : 0;
  const busy = u.swing > 0 && u.act && !run.end, long = u.act === 'dig' ? CHIP : Math.min(0.34, u.h.gap);
  const q = busy ? clamp(1 - (u.swing - ((u.act === 'dig' ? CHIP : u.h.gap) - long)) / long, 0, 1) : 1, on = busy && q < 1;
  const push = on ? Math.sin(q * Math.PI) * 3 : 0, jx = Math.cos(u.aim) * push, jy = Math.sin(u.aim) * push;
  const f = u.moving ? [0, 1, 0, 2][Math.floor(u.t * 9) % 4] : 0, step = u.moving && f ? 1 : 0;
  g.fillStyle = 'rgba(12,4,14,.45)'; g.fillRect(x - 6, y + 1, 12, 4);
  /* 스킬이 준비되면 카드 테두리와 같은 색으로 발밑이 빛난다 */
  if (u.cool <= 0 && !run.end) { g.globalAlpha = calm ? 1 : 0.7 + Math.sin(run.clock * 6) * 0.3; g.drawImage(SPR.ready, x - 9, y - 1); g.globalAlpha = 1; }
  const hx = x + jx, hy = y - 13 - hop - step + jy;
  /* 도구. 캘 때는 모두 곡괭이를 든다(두더지는 발톱, 드릴봇은 드릴) */
  const a = u.left ? Math.PI - u.aim : u.aim, px = hx + (u.left ? -4 : 4), py = hy + 11, digging = u.act === 'dig' && busy;
  const swing = on ? -1.3 + Math.min(1, q * 1.8) * 1.9 : -0.8;
  stamp(g, x, y - 8, RIM.hero, c => {
    c.save(); c.translate(Math.round(hx), Math.round(hy)); if (u.left) c.scale(-1, 1);
    c.drawImage(u.flash > 0 ? hitArt[u.id] : SPR.hero[u.id][f], -8, 0); c.restore();
    if (u.spin > 0) { for (let i = 0; i < 2; i++) hold(c, SPR.blade, x, y - 4, false, u.t * 24 + i * Math.PI, -Math.PI / 2, 2.5, 18); }
    else if (digging && art.legs === 'foot' && u.id !== 'mole') hold(c, SPR.pick, px, py, u.left, a + swing, -Math.PI / 4, 2, 10);
    else if (digging) { const k = 11 + Math.round(Math.sin(u.t * 60)); spark(u.x + Math.cos(u.aim) * k, u.y - 3 + Math.sin(u.aim) * k, [run.th.rock.light], Math.random() < 0.2 ? 1 : 0, 40); }
    else if (art.tool === 'pick') hold(c, SPR.pick, px, py, u.left, (busy ? a : 0) + swing, -Math.PI / 4, 2, 10);
    else if (art.tool === 'blade') hold(c, SPR.blade, px, py, u.left, (busy ? a : 0) + swing, -Math.PI / 2, 2.5, 10);
    else if (art.tool === 'bow') hold(c, SPR.bow, px + (u.left ? -1 : 1), py - 1, u.left, busy ? a : 0, 0, 3, 6);
    else if (art.tool) hold(c, SPR[art.tool], px + (u.left ? -2 : 2), py + 1 - (on ? 3 : 0), u.left, -Math.PI / 2 + (on ? 0.35 : 0), -Math.PI / 2, 2.5, 10);
  });
  if (u.taunt > 0) {
    g.strokeStyle = '#7fb6ea'; g.lineWidth = 2; g.globalAlpha = 0.8;
    g.beginPath(); g.arc(x, y - 5, 14 + (calm ? 0 : Math.sin(u.t * 12)), 0, 7); g.stroke(); g.globalAlpha = 1;
  }
}
/* 머리 옆: 역할 색 바탕에 지금 하는 일, 다쳤으면 그 옆에 체력. 윗칸을 덜 가리게 어깨에 걸친다 */
function drawPlate(g, u) {
  if (u.down || u.away > 0 || run.end) return;
  const x = Math.round(u.x), y = Math.max(topY + 20, Math.round(u.y));
  if (u.hp < u.max - 0.5) bar(g, x - 4 * u.side, y - 18, 13, u.hp / u.max, u.hp < u.max * 0.35 ? '#ff6a5c' : '#8fd65a');
  if (!u.job) return;
  const bx = u.side < 0 ? x - 13 : x + 3, by = y - 20 - (u.pop > 0 && !calm ? 2 : 0);
  g.fillStyle = '#1f1020'; g.fillRect(bx, by, 11, 9); g.fillRect(bx + 1, by - 1, 9, 11);
  g.fillStyle = ROLES[u.h.role].color; g.fillRect(bx + 1, by, 9, 9);
  g.drawImage(SPR[JOBS[u.job]], bx + 2, by + 1);
}
function drawMon(g, m) {
  const id = m.k.id, key = id === 'bat' ? 'bat' + Math.floor(m.t * 8) % 2 : id, big = m.k.big || 1;
  const im = run.frozen > 0 ? SPR.ice[key] : m.flash > 0 ? SPR.white[key] : SPR[key];
  let w = im.width * big, h = im.height * big, up = 0;
  if (id === 'slime' && run.frozen <= 0 && m.rise <= 0) { const q = m.t % 0.75; if (q < 0.45) { up = Math.sin(q / 0.45 * Math.PI) * 5; h += 1; w -= 1; } else { w += 2; h -= 2; } }
  if (id === 'bat') up = 6 + Math.sin(m.t * 6) * 2;
  const k = m.lunge > 0 ? Math.sin(m.lunge / 0.16 * Math.PI) * 4 : 0;
  const x = Math.round(m.x + Math.cos(m.aim || 0) * k), y = Math.round(m.y + Math.sin(m.aim || 0) * k);
  g.fillStyle = 'rgba(12,4,14,.45)'; g.fillRect(x - m.k.size + 1, y + 2, m.k.size * 2 - 2, 3);
  const out = m.rise > 0 ? 1 - m.rise / 0.6 : 1;   /* 굴에서 머리부터 올라온다 */
  if (out < 0.05) return;
  stamp(g, x, y - 16, run.frozen > 0 ? RIM.ice : RIM.mon, c => {
    c.translate(x, y + 5 - Math.round(up)); if (m.left) c.scale(-1, 1);
    c.drawImage(im, 0, 0, im.width, im.height * out, -Math.round(w / 2), -Math.round(h * out), w, Math.round(h * out));
  });
  m.tall = h + up;
}
/* 걸어갈 길을 점선으로 */
function drawTrail(g, u) {
  let x = u.x, y = u.y, skip = 11;
  for (const i of u.path) {
    const p = midOf(i), d = Math.hypot(p.x - x, p.y - y);
    let k = skip;
    for (; k < d; k += 7) g.fillRect(Math.round(x + (p.x - x) * k / d) - 1, Math.round(y + (p.y - y) * k / d) - 1, 2, 2);
    skip = k - d; x = p.x; y = p.y;
  }
}
function drawRun() {
  const g = vg, jx = run.shake > 0 && !calm ? ri(-1, 1) : 0, jy = run.shake > 0 && !calm ? ri(-1, 1) : 0;
  g.imageSmoothingEnabled = false;
  g.setTransform(1, 0, 0, 1, jx, jy);
  g.drawImage(run.map, 0, 0);
  if (run.frozen > 0) { g.fillStyle = 'rgba(80,180,215,.16)'; g.fillRect(0, 0, vw, vh); }
  g.setTransform(1, 0, 0, 1, ox + jx, oy + jy);

  /* 곧 몬스터가 나올 구멍: 붉은 고리와 눈 */
  if (run.door >= 0 && !run.end) {
    const p = midOf(run.door), q = clamp(1.2 - run.nextAt, 0, 1);
    g.fillStyle = '#e0483f'; g.globalAlpha = Math.min(1, q * 2);
    for (const [a, b, w, h] of [[-5, -5, 10, 1], [-5, 6, 10, 1], [-7, -3, 1, 7], [6, -3, 1, 7], [-6, -4, 1, 1], [5, -4, 1, 1], [-6, 4, 1, 2], [5, 4, 1, 2]]) g.fillRect(p.x + a, p.y + b, w, h);
    if (q > 0.35) { g.fillRect(p.x - 4, p.y - 1, 2, 3); g.fillRect(p.x + 2, p.y - 1, 2, 3); }
    g.globalAlpha = 1;
  }
  /* 갈 길과 캐려고 점찍은 광물은 그 캐릭터의 역할 색 */
  for (const u of run.heroes) {
    if (u.down || u.away > 0 || run.end) continue;
    g.fillStyle = ROLES[u.h.role].color;
    if (u.path.length > 1) { g.globalAlpha = 0.65; drawTrail(g, u); g.globalAlpha = 1; }
    if (u.ore < 0 || run.kind[u.ore] !== ORE) continue;
    const x = u.ore % W * T, y = (u.ore / W | 0) * T;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.fillRect(x + a * 11, y + b * 14, 5, 2); g.fillRect(x + a * 14, y + b * 11, 2, 5); }
  }
  for (const r of run.rings) {
    g.strokeStyle = r.col; g.lineWidth = r.t < 0.5 ? 3 : 2; g.globalAlpha = 1 - r.t * r.t;
    g.beginPath(); g.arc(Math.round(r.x), Math.round(r.y), 4 + r.r * Math.sqrt(r.t), 0, 7); g.stroke();
  }
  g.globalAlpha = 1;
  const flat = u => u.down ? -999 : u.fly ? 999 : 0;
  for (const u of [...run.mon, ...run.heroes].sort((a, b) => a.y + flat(a) - b.y - flat(b))) u.k ? drawMon(g, u) : drawHero(g, u);

  for (const s of run.shots) {
    if (s.fall !== undefined) { if (s.fall < 0.18) spin(g, SPR.arrow, s.m.x + s.dx, s.m.y - 6 - s.fall * 460, Math.PI / 2); }
    else if (s.pal) g.drawImage(SPR.cross, Math.round(s.x) - 4, Math.round(s.y) - 4);
    else if (s.id === 'archer') spin(g, SPR.arrow, s.x, s.y, s.a || 0);
    else {
      const c = { mage: ['#4fdcc6', '#d8fff6'], healer: ['#e0483f', '#ffb3a8'], clock: ['#ffce3d', '#fff2a8'] }[s.id], x = Math.round(s.x), y = Math.round(s.y);
      g.fillStyle = '#1f1020'; g.fillRect(x - 3, y - 3, 6, 6); g.fillStyle = c[0]; g.fillRect(x - 2, y - 2, 4, 4); g.fillStyle = c[1]; g.fillRect(x - 1, y - 2, 2, 2);
    }
  }
  for (const b of run.bombs) {
    const q = Math.min(1, b.t / 0.42), x = b.x0 + (b.x1 - b.x0) * q, y = b.y0 + (b.y1 - b.y0) * q - Math.sin(q * Math.PI) * 26;
    spin(g, b.t % 0.12 < 0.06 ? SPR.bomb : redBomb, x, y, q < 1 ? b.t * 12 : 0);
  }
  for (const d of run.drills) {
    const x = d.across ? d.pos : (d.k + 0.5) * T, y = d.across ? (d.k + 0.5) * T : d.pos;
    g.save(); g.translate(Math.round(x), Math.round(y)); if (d.across) g.scale(d.way, 1); else g.rotate(d.way * Math.PI / 2);
    g.drawImage(SPR.drill, -20, -14 + ri(-1, 1), 32, 32); g.restore();
  }
  for (const b of run.bits) { g.fillStyle = b.col; g.fillRect(Math.round(b.x), Math.round(b.y - b.z), b.s, b.s); }

  /* 캐는 중인 광물과 다친 몬스터의 남은 양 */
  for (let i = 0; i < N; i++) if (run.kind[i] === ORE && run.hp[i] < run.max[i]) bar(g, i % W * T + 8, (i / W | 0) * T, 12, run.hp[i] / run.max[i], '#ffd55e');
  for (const m of run.mon) if (m.rise <= 0 && (m.k === BOSS || m.hp < m.max)) bar(g, Math.round(m.x), Math.max(topY, Math.round(m.y - m.tall)), m.k === BOSS ? 34 : 14, m.hp / m.max, '#ff5a4d');
  for (const u of run.heroes) drawPlate(g, u);

  /* 스킬을 쓰는 순간: 쓴 캐릭터와 스킬이 닿는 곳만 남기고 어둡게 */
  if (run.focus) {
    const o = run.focus, q = Math.min(1, (CFG.focus - o.t) / 0.06, o.t / 0.12);
    dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, vw, vh);
    dg.fillStyle = `rgba(14,5,18,${0.72 * Math.max(0, q)})`; dg.fillRect(0, 0, vw, vh);
    dg.globalCompositeOperation = 'destination-out'; dg.fillStyle = '#000';
    dg.setTransform(1, 0, 0, 1, ox + jx, oy + jy);
    const hole = (x, y, r) => { dg.beginPath(); dg.arc(Math.round(x), Math.round(y), r, 0, 7); dg.fill(); };
    hole(o.u.x, o.u.y - 9, 21);
    for (const s of o.lit) s.w ? dg.fillRect(s.x, s.y, s.w, s.h) : s.on ? hole(s.on.x, s.on.y - 6, s.r) : hole(s.x, s.y, s.r);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(dark, 0, 0); g.setTransform(1, 0, 0, 1, ox + jx, oy + jy);
  }
  /* 누른 카드에서 그 캐릭터로 날아가는 빛 */
  if (run.beam) {
    const b = run.beam, q = b.t / 0.16, ex = b.u.x, ey = b.u.y - 8;
    g.fillStyle = '#ffd55e';
    if (q < 1) for (let k = 0; k < 10; k++) { const p = Math.max(0, q - k * 0.05), n = 6 - (k >> 1); g.fillRect(Math.round(b.x + (ex - b.x) * p - n / 2), Math.round(b.y + (ey - b.y) * p - n / 2), n, n); }
    else { g.strokeStyle = '#ffd55e'; g.lineWidth = 2; g.beginPath(); g.arc(Math.round(ex), Math.round(ey), 10 + (q - 1) * 14, 0, 7); g.stroke(); }
  }
  for (const n of run.loot) {
    const to = bag[n.to], q = n.t * n.t, x = n.x + (to.x - n.x) * q, y = n.y + (to.y - n.y) * q - Math.sin(n.t * Math.PI) * 14;
    g.drawImage(n.im, Math.round(x - n.im.width / 2), Math.round(y - n.im.height / 2));
  }
  /* 글자는 머리 옆 그림보다 위에, 자리가 없으면 발밑에 */
  for (const n of run.notes) {
    const w = n.im.width, y = Math.round(n.y - 36 - Math.min(1, n.t * 6) * 4);
    g.drawImage(n.im, Math.round(clamp(n.x - w / 2, 2 - ox, vw - ox - w - 2)), y >= topY ? y : Math.round(n.y + 6));
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (run.fade < 1) {
    dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over';
    dg.fillStyle = '#1f1020'; dg.fillRect(0, 0, vw, vh);
    dg.globalCompositeOperation = 'destination-out'; dg.fillStyle = '#000';
    dg.beginPath(); dg.arc(vw / 2, oy + H * T / 2, clamp(run.fade, 0, 1) ** 2 * Math.hypot(vw, vh), 0, 7); dg.fill();
    g.drawImage(dark, 0, 0);
  }
}

/* ---------- 화면 글자 ---------- */
const shown = {};
const put = (id, v, f) => { if (shown[id] !== v) { shown[id] = v; f(v); } };
let sayT = 0;
function say(big, small) {
  $('say').textContent = big;
  if (small) { const s = document.createElement('small'); s.textContent = small; $('say').append(s); }
  $('say').hidden = false; sayT = 1.6;
}
/* 날아온 광물이나 몬스터가 닿으면 그 숫자가 튄다 */
const bump = k => { if (!calm) $('g-' + k).animate([{ transform: 'scale(1.2)' }, { transform: 'none' }], 200); };
function hud(dt) {
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').hidden = true;
  put('sec', Math.ceil(run.time), v => $('sec').textContent = v);
  put('bar', Math.round(clamp(run.time / CFG.time, 0, 1) * 200) / 200, v => $('gauge').firstElementChild.style.transform = `scaleX(${v})`);
  put('hot', run.time < CFG.warn && !run.end?.win ? 'hot' : '', v => $('play').className = v);
  for (const k of ['ore', 'mon']) {
    const n = Math.min(run.need[k], run.got[k] - run.loot.filter(l => l.to === k).length);
    put('g' + k, `${n}/${run.need[k]}`, v => {
      $('g-' + k).lastElementChild.textContent = v;
      $('g-' + k).classList.toggle('ok', n >= run.need[k]);
    });
  }
  for (const u of run.heroes) {
    const el = $('hand-' + u.id), state = u.down ? 'dead' : u.cool > 0 ? 'wait' : 'ready';
    put('s' + u.id, state + (u.hp < u.max * 0.35 ? ' hurt' : ''), v => { el.className = `card ${u.h.role} ${v}`; });
    put('j' + u.id, u.job, v => { const e = el.querySelector('.job'); e.hidden = !v; if (v) e.firstElementChild.src = url(JOBS[v]); });
    put('h' + u.id, Math.round(u.hp / u.max * 40) / 40, v => el.querySelector('.hp i').style.transform = `scaleX(${v})`);
    put('v' + u.id, Math.round(u.cool / u.h.cool * 50) / 50, v => el.querySelector('.veil').style.transform = `scaleY(${v})`);
    put('n' + u.id, u.down ? '쓰러짐' : u.cool > 0 ? Math.ceil(u.cool) : '', v => el.querySelector('.left').textContent = v);
  }
}

/* ================= 조작 ================= */
$('play').addEventListener('contextmenu', e => e.preventDefault());
/* 두 손가락으로 연달아 눌러도 되게 pointerdown으로 받는다 */
const tapHand = e => {
  const b = e.target.closest('[data-id]');
  wake();
  if (b && !paused && mode === 'play') use(b.dataset.id);
};
$('hand').addEventListener('pointerdown', tapHand);
$('hand').addEventListener('click', e => { if (!e.detail) tapHand(e); });
/* 광산에서 캐릭터를 바로 눌러도 된다. 스킬이 준비된 캐릭터 가운데 가장 가까운 쪽이 쓴다 */
mapCv.addEventListener('pointerdown', e => {
  wake();
  if (paused || !run || run.end) return;
  const box = mapCv.getBoundingClientRect(), x = (e.clientX - box.left) / unit - ox, y = (e.clientY - box.top) / unit - oy;
  let best = null, near = 16;
  for (const u of run.heroes) { const d = Math.hypot(u.x - x, u.y - 9 - y); if (!u.down && u.away <= 0 && u.cool <= 0 && d < near) { near = d; best = u; } }
  if (best) use(best.id);
});
addEventListener('keydown', e => {
  if (mode !== 'play') return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!run.end) paused ? resume() : pause(); return; }
  if (paused || e.repeat || !/^Digit[1-9]$/.test(e.code)) return;
  wake();
  use(save.deck[e.code[5] - 1]);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !paused && !run.end) pause(); });

/* ================= 시작, 멈춤, 끝 ================= */
let paused = false;
function start() {
  wake();
  swap = null;
  mode = 'play'; paused = false;
  $('lobby').hidden = true; $('play').hidden = false; $('panel').hidden = true; $('sheet').innerHTML = '';
  $('hand').firstElementChild.innerHTML = save.deck.map(id => {
    const h = heroOf(id);
    return `<button class="card ${h.role}" id="hand-${id}" data-id="${id}" aria-label="${h.name}, ${h.skill} 쓰기"><span class="art">${img('hero:' + id, 48)}<span class="job" hidden><img width="14" height="14" alt=""></span></span><span class="hp"><i></i></span><span class="skill">${img(h.icon, 36)}</span><i class="veil"></i><span class="left"></span></button>`;
  }).join('');
  for (const k in shown) delete shown[k];
  run = null;
  fit();
  newRun(save.floor);
  hud(0);
  if (!save.know) guide();
}
/* 처음 한 번만, 시작하기 전에 멈춘 채로 보는 법을 알려 준다 */
const WORDS = [['dig', 'dig', '광물을 캔다'], ['fight', 'fight', '몬스터와 싸운다'], ['guard', 'guard', '앞에서 막는다'], ['help', 'heal', '동료를 치료한다']];
const jobPic = (role, job, n) => `<i class="tag" style="background:var(--${role})"><img src="${url(JOBS[job])}" width="${7 * n}" height="${7 * n}" alt=""></i>`;
function guide() {
  paused = true;
  sheet(`<h2>보는 법</h2><p>머리 옆 그림이 지금 하는 일이다. 움직이는 건 알아서 한다.</p>
    <ul>${WORDS.map(([r, j, w]) => `<li>${jobPic(r, j, 3)}<span>${w}</span></li>`).join('')}</ul>
    <p>빛나는 카드를 누르면 스킬을 쓴다. 발밑이 빛나는 캐릭터를 바로 눌러도 된다.</p>
    <p>${CFG.time}초 안에 위의 광물과 몬스터 수를 다 채우면 이긴다.</p>
    <div class="act"><button class="btn" data-do="ready">시작하기</button></div>`, '[data-do=ready]');
}
function sheet(html, first) {
  $('sheet').innerHTML = html;
  $('panel').hidden = false;
  $('sheet').querySelector(first).focus({ preventScroll: true });
}
const need = () => [['ore', '광물', '개'], ['mon', '몬스터', '마리']].filter(([k]) => run.got[k] < run.need[k]).map(([k, n, u]) => `${n} ${run.need[k] - run.got[k]}${u}`).join(', ');
function pause() {
  paused = true;
  sheet(`<h2>지하 ${run.floor}층</h2><p>잠시 멈췄다. ${need()}가 남았다. 지금까지 금화 ${run.gold}만큼 벌었다.</p>
    <ul>${run.heroes.map(u => `<li>${img('hero:' + u.id, 32)}<span>${u.h.name}</span>${u.job ? jobPic(u.h.role, u.job, 2) : '<i></i>'}<b>${u.down ? '쓰러짐' : `${Math.ceil(u.hp / u.max * 100)}%`}</b></li>`).join('')}</ul>
    <p class="key">${WORDS.map(([r, j], i) => `<span>${jobPic(r, j, 2)}${['캐기', '싸우기', '막기', '치료'][i]}</span>`).join('')}</p>
    <div class="act"><button class="btn" data-do="resume">계속하기</button><button class="btn sub" data-do="quit">번 것만 챙겨서 나가기</button></div>`, '[data-do=resume]');
}
function resume() { paused = false; $('panel').hidden = true; }
function finish() {
  paused = true;
  const { win, why } = run.end, first = win && run.floor > save.top, prize = first ? CFG.firstClear(run.floor) : 0;
  const lack = need(), short = run.need.ore - run.got.ore, left = run.need.mon - run.got.mon;
  save.gold += run.gold + prize; save.pending = 0; save.runs++;
  if (first) save.top = run.floor;
  if (win) save.floor = run.floor + 1;
  keep();
  const rows = ORES.filter(o => run.ore[o.id]).map(o => `<li>${img(o.id, 32)}<span>${o.name}</span><em>${run.ore[o.id]}개</em><b>${run.ore[o.id] * o.gold}</b></li>`);
  const kill = run.gold - ORES.reduce((s, o) => s + (run.ore[o.id] || 0) * o.gold, 0);
  if (run.kills) rows.push(`<li>${img('foe', 32)}<span>몬스터</span><em>${run.kills}마리</em><b>${kill}</b></li>`);
  if (prize) rows.push(`<li>${img('check', 32)}<span>처음 깬 상금</span><em></em><b>${prize}</b></li>`);
  /* 졌을 때는 무엇이 모자랐는지 알려 준다 */
  const tip = win ? '' : run.heroes.every(u => u.down) ? '막아 주거나 치료할 캐릭터를 넣거나 강화해라.'
    : short / run.need.ore > left / run.need.mon ? '캐는 캐릭터를 늘리거나 강화해라.' : '싸우는 캐릭터를 늘리거나 강화해라.';
  sheet(`<h2>${win ? `지하 ${run.floor}층을 깼다` : why}</h2><p>${win ? `${Math.ceil(run.time)}초를 남기고 다 채웠다.` : `${lack}가 남았다. ${tip}`}</p>
    <ul>${rows.join('') || '<li><span></span><span>빈손으로 나왔다.</span></li>'}</ul>
    <div class="sum">금화 <span>${img('coin')} ${run.gold + prize}</span></div>
    <div class="act"><button class="btn" data-do="again">${win ? `지하 ${save.floor}층으로` : '다시 도전'}</button><button class="btn sub" data-do="deck">덱 고치기</button></div>`, '[data-do=again]');
}
function home() {
  mode = 'lobby'; paused = false; run = null;
  $('panel').hidden = true; $('play').hidden = true; $('lobby').hidden = false;
  lobby(); fit();
}
$('sheet').addEventListener('click', e => {
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (what === 'resume') resume();
  if (what === 'ready') { save.know = 1; keep(); wake(); resume(); }
  if (what === 'quit') { run.end = { win: false, why: '광산에서 나왔다', t: 0 }; finish(); }
  if (what === 'again') start();
  if (what === 'deck') home();
});
$('enter').addEventListener('click', start);
$('stop').addEventListener('click', () => { if (!run.end && !paused) pause(); });
const mute = () => { document.querySelector('.mute i').innerHTML = `<img src="${url(save.mute ? 'soundOff' : 'soundOn')}" width="20" height="20" alt="">`; };
document.querySelector('.mute').addEventListener('click', () => { save.mute = !save.mute; keep(); mute(); wake(); play('card'); });

for (const el of document.querySelectorAll('[data-pic]')) el.src = url(el.dataset.pic);
/* 넓은 화면에서 게임 양옆을 채우는 바위 무늬 */
{
  const cv = canvas(48, 48), g = cv.getContext('2d');
  g.fillStyle = '#2b1728'; g.fillRect(0, 0, 48, 48);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? '#351d31' : '#22111f'; g.fillRect(Math.floor(hash(i, 1) * 44), Math.floor(hash(i, 2) * 47), i % 2 ? 3 : 4, 1); }
  document.body.style.background = `#2b1728 url(${cv.toDataURL()}) 0 0/144px`;
  document.body.style.imageRendering = 'pixelated';
}
/* 역할 색은 config.js의 ROLES에서 바꾼다 */
for (const k in ROLES) document.documentElement.style.setProperty('--' + k, ROLES[k].color);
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
hot?.snapshot?.(() => ({ save }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);

/* 시험용: 콘솔에서 MINE.run.time = 999 처럼 쓴다 */
window.MINE = { get run() { return run; }, get save() { return save; }, step, use, start, home, lobby, newRun, drawRun, hud, W, H, T };
}
