/* 60초 광산 본체. 숫자와 지도는 config.js, 그림은 art.js에 있다.
   차례: 도구, 저장, 소리, 굴 색과 작은 그림, 첫 화면과 연장통, 층 만들기, 길 찾기, 때리고 캐기, 연장, 몬스터,
         스킬, 한 판 진행, 화면 맞추기, 그리기, 위쪽 숫자와 카드, 조작, 시작과 끝 */
'use strict';
{
/* ================= 도구 ================= */
const $ = id => document.getElementById(id);
const T = 16, FLOOR = 0, ROCK = 1, ORE = 2, BED = 3;
const W = MAPS[0][0].length + 2, H = MAPS[0].length + 2, N = W * H;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pickOne = a => a[Math.floor(Math.random() * a.length)];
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
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  return cv;
};
const heroOf = id => HEROES.find(h => h.id === id);
const colorOf = id => ROLES[heroOf(id).role].color;
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const grow = lv => 1 + CFG.grow * (lv - 1);
const skillVal = (h, lv) => Math.round((h.val[0] + h.val[1] * (lv - 1)) * 10) / 10;

/* ================= 저장 ================= */
const KEY = 'sixty-mine-2', KNOW = 2;   // KNOW는 보는 법을 몇 번째 판까지 보았는지. 보는 법이 바뀌면 1을 더한다
const fresh = () => ({
  v: 2, gold: 0, lv: Object.fromEntries(HEROES.filter(h => !h.price).map(h => [h.id, 1])),
  deck: [...CFG.deck.start], top: 0, floor: 1, mute: false, runs: 0, pending: 0, know: 0,
});
const tidy = s => {
  const f = fresh();
  if (!s || s.v !== 2) return f;
  const o = { ...f, ...s, lv: { ...f.lv, ...s.lv } }, have = [...new Set(o.deck || [])].filter(id => heroOf(id) && o.lv[id]);
  /* 예전에 다섯을 데려가던 연장통이면 역할이 겹치지 않게 앞에서부터 고른다 */
  if (have.length > CFG.deck.size) {
    const pick = Object.keys(ROLES).map(r => have.find(id => heroOf(id).role === r)).filter(Boolean);
    o.deck = [...new Set([...pick, ...have])].slice(0, CFG.deck.size);
  } else o.deck = have;
  o.floor = clamp(o.floor, 1, o.top + 1);
  /* 판 도중에 창을 닫았으면 그때까지 번 엽전을 돌려준다 */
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
  fall: () => { hiss(0.1, 1800, { vol: 0.16 }); tone(300, 0.4, { to: 60, type: 'triangle', vol: 0.1 }); },
  card: () => { tone(520, 0.06, { vol: 0.04 }); tone(780, 0.1, { vol: 0.04, at: 0.05 }); },
  boom: () => { hiss(0.45, 260, { vol: 0.45 }); tone(110, 0.4, { to: 30, type: 'triangle', vol: 0.2 }); },
  drill: () => { tone(90, 0.6, { to: 160, type: 'sawtooth', vol: 0.07 }); hiss(0.6, 1600, { vol: 0.12 }); },
  slash: () => { hiss(0.2, 3200, { vol: 0.2 }); tone(700, 0.14, { to: 200, vol: 0.04 }); },
  gong: () => { hiss(0.06, 3000, { vol: 0.14 }); tone(196, 1.2, { to: 190, type: 'triangle', vol: 0.18 }); tone(523, 0.8, { to: 516, type: 'sine', vol: 0.07 }); },
  wind: () => { hiss(0.7, 1500, { vol: 0.16 }); [1568, 1319, 1047].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.05, at: 0.1 + i * 0.06 })); },
  pour: () => { hiss(0.5, 900, { vol: 0.1 }); [440, 587, 740, 880].forEach((f, i) => tone(f, 0.12, { type: 'sine', vol: 0.06, at: i * 0.09 })); },
  snore: () => { tone(150, 0.4, { to: 90, type: 'sawtooth', vol: 0.05 }); tone(320, 0.35, { to: 480, type: 'sine', vol: 0.05, at: 0.42 }); },
  crow: () => { [[620, 700, 0.12, 0], [740, 820, 0.12, 0.15], [900, 1080, 0.18, 0.3], [1100, 640, 0.62, 0.5]].forEach(([f, to, d, at]) => tone(f, d, { to, type: 'sawtooth', vol: 0.06, at })); },
  ready: () => { tone(660, 0.06, { type: 'triangle', vol: 0.05 }); tone(990, 0.1, { type: 'triangle', vol: 0.05, at: 0.05 }); },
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

/* ================= 굴 색과 작은 그림 ================= */
for (const c of CAVES) { c.mark = mix(c.rock, c.edge, 0.22); c.lamp = mix(c.floor, c.glow, 0.55); }
const caveOf = f => [...CAVES].reverse().find(c => f >= c.from) || CAVES[0];
const DIM = 'rgba(20,18,10,.27)';   // 연장과 몬스터가 땅에 드리우는 그림자
const FOE = { col: INK, lit: '#434951', deep: '#08090a' };
let look = CAVES[0];                // 지금 화면의 굴

/* 화면 글자 사이에 끼우는 그림. 세 배로 그려 두고 다시 쓴다 */
const urls = new Map();
const pic = (key, w, h, draw) => {
  key = [key, w, h, look.name].join();
  if (!urls.has(key)) {
    const cv = canvas(w * 3, h * 3), g = cv.getContext('2d');
    g.scale(3, 3); draw(g); urls.set(key, cv.toDataURL());
  }
  return `<img src="${urls.get(key)}" width="${w}" height="${h}" alt="">`;
};
/* 연장 그림. how: on 깨어 있다, off 자고 있다, shut 아직 데려오지 않았다, down 쓰러져 그냥 연장이 되었다 */
const toolPic = (id, w = 150, h = 100, how = 'on', cls = '') => pic('tool' + id + how, w, h, g => {
  const big = h > 50, k = big ? h / 32.4 : h / 27, [l, , r] = roomOf(id), col = colorOf(id);
  g.translate(w / 2 - (l + r) / 2 * k, h - (big ? 6.4 : 0.8) * k); g.scale(k, k);
  if (how === 'shut') { shapes(g, bodyOf(id)[0]); g.fillStyle = look.face; g.fill(); return; }
  if (big) castTool(g, id, {}, DIM);
  drawTool(g, id, { ...inks(how === 'on' ? col : mix(col, look.face, 0.42), look), look: [0.6, 0.06], lid: how === 'off' ? 1 : 0, still: how === 'down' });
}).replace('<img', `<img class="${cls}"`);
/* 가운데가 (0,0)이고 -10~10 크기인 작은 그림 */
const SMALL = {
  coin: drawCoin,
};
for (const o of ORES) SMALL[o.id] = g => { g.scale(1.2, 1.2); drawGem(g, o.id); };
SMALL.spider = g => { g.scale(0.84, 0.84); drawBug(g, 'spider', { ...FOE, turn: 0.5, run: 0.2 }); };
const small = (name, w, col = INK) => pic('small' + name + col, w, w, g => {
  g.translate(w / 2, w / 2); g.scale(w / 21, w / 21);
  SMALL[name] ? SMALL[name](g) : ICONS[name].forEach(p => cut(g, p, col));
});
const srcOf = html => html.match(/src="([^"]+)/)[1];
const cockPic = wakeful => srcOf(pic('cock' + wakeful, 48, 48, g => { g.translate(24, 45); g.scale(1.68, 1.68); drawCock(g, wakeful, PAPER, mix(PAPER, look.face, 0.35)); }));

/* 층에 맞는 굴 색을 화면 전체에 입힌다 */
const root = document.documentElement.style;
function dress(f) {
  look = caveOf(f);
  for (const k of ['rock', 'mark', 'edge', 'face', 'floor', 'lamp', 'shade']) root.setProperty('--' + k, look[k]);
  for (const k in ROLES) {
    const c = ROLES[k].color;
    root.setProperty('--' + k, c); root.setProperty(`--${k}-l`, mix(c, look.glow, 0.42)); root.setProperty(`--${k}-d`, mix(c, look.face, 0.5));
  }
  for (const el of document.querySelectorAll('[data-pic]')) el.src = srcOf(small(el.dataset.pic, +el.getAttribute('width'), PAPER));
  $('mute').innerHTML = small(save.mute ? 'still' : 'loud', 26, PAPER);
}

/* ================= 첫 화면과 연장통 ================= */
let mode = 'lobby', tab = 'home', sel = save.deck[0] || HEROES[0].id, swap = null;

const statOf = h => ({ mine: h.mine, atk: h.atk / h.gap, hp: h.hp });
const BEST = Object.fromEntries(['mine', 'atk', 'hp'].map(k => [k, Math.max(...HEROES.map(h => statOf(h)[k]))]));
const FULL = grow(CFG.maxLv);
/* 아래 메뉴 줄. 이름, 그림, 글자 */
const TABS = [['box', 'box', '연장통'], ['home', 'mine', '광산'], ['help', 'help', '보는 법']];
const labelOf = (h, lv) => `${h.name}, ${ROLES[h.role].name}, ${lv ? `${lv}단계` : `${h.price}냥`}`;
function lobby() {
  const f = save.floor, n = CFG.deck.size - save.deck.length, home = tab === 'home';
  dress(f);
  $('gold').textContent = save.gold;
  $('home').hidden = $('go').hidden = !home; $('box').hidden = home;
  $('bar').innerHTML = TABS.map(([k, p, name]) => `<button data-tab="${k}" ${k === tab ? 'class="now" aria-current="page"' : ''}>${small(p, 28, k === tab ? GOLD : PAPER)}${name}</button>`).join('');
  $('floor').innerHTML = `지하 ${f}층${f % CFG.boss ? '' : ` <span class="role boss">${BOSS.name}</span>`}`;
  $('goal').innerHTML = `<span class="goal" aria-label="광물 ${CFG.ore(f)}개">${small('gold', 28)}${CFG.ore(f)}</span><span class="goal" aria-label="몬스터 ${CFG.mon(f)}마리">${small('spider', 30)}${CFG.mon(f)}</span>`;
  $('up').disabled = f <= 1;
  $('down').disabled = f > save.top;
  $('enter').disabled = !save.deck.length;
  if (home) return;
  $('count').textContent = swap ? '무엇을 뺄지 눌러라' : n ? `${n}개 더 넣을 수 있다` : '';
  $('deck').className = swap ? 'swap' : '';
  $('deck').innerHTML = Array.from({ length: CFG.deck.size }, (_, i) => {
    const h = heroOf(save.deck[i]);
    return h ? `<button class="slot stone ${h.role}" id="deck-${h.id}" data-id="${h.id}" aria-label="${labelOf(h, save.lv[h.id])}">${toolPic(h.id)}<span class="lv">${save.lv[h.id]}</span><b>${h.name}</b></button>` : '<div class="slot stone none">비었다</div>';
  }).join('');
  $('all').innerHTML = HEROES.map(h => {
    const lv = save.lv[h.id], cls = ['tool stone', h.role, h.id === sel ? 'sel' : '', lv ? '' : 'shut', save.deck.includes(h.id) ? 'in' : ''].join(' ');
    return `<button class="${cls}" id="all-${h.id}" data-id="${h.id}" aria-label="${labelOf(h, lv)}">${lv ? `${toolPic(h.id)}<span class="lv">${lv}</span>` : `${toolPic(h.id, 60, 42, 'shut')}<small>${small('coin', 16)}${h.price}</small>`}</button>`;
  }).join('');
  info();
}
function info() {
  const h = heroOf(sel), lv = save.lv[h.id] || 0, inDeck = save.deck.includes(h.id), g = grow(Math.max(1, lv)), s = statOf(h);
  const price = lv ? CFG.upCost(lv) : h.price;
  const left = `<button class="stone btn sub" data-do="${inDeck ? 'out' : 'in'}" ${lv ? '' : 'disabled'}>${inDeck ? '빼기' : swap ? '그만두기' : '넣기'}</button>`;
  const right = lv >= CFG.maxLv ? '<button class="stone btn" disabled>다 자랐다</button>'
    : `<button class="stone btn" data-do="buy" ${save.gold < price ? 'disabled' : ''}>${lv ? '강화' : '데려오기'} ${small('coin', 22)}${price}</button>`;
  const line = (name, k) => `<span>${name} <i style="--n:${(s[k] / BEST[k] * g / FULL * 0.96 + 0.04).toFixed(3)}"></i></span>`;
  $('info').className = 'stone white ' + h.role;
  $('info').innerHTML = `<h3>${h.name} <span class="role ${h.role}">${ROLES[h.role].name}</span>${lv ? `<small>${lv}단계</small>` : ''}</h3>
    <div class="pow">${line('캐기', 'mine')}${line('공격', 'atk')}${line('체력', 'hp')}</div>
    <p><b>${h.skill}</b> ${h.text(skillVal(h, Math.max(1, lv)))}<br>${h.cool}초마다 쓸 수 있다.</p>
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
    const lv = save.lv[sel] || 0, price = lv ? CFG.upCost(lv) : heroOf(sel).price;
    if (save.gold < price || lv >= CFG.maxLv) return play('no');
    save.gold -= price;
    save.lv[sel] = lv + 1;
    play('buy');
  }
  keep(); lobby();
  $('info').querySelector(`[data-do="${what === 'buy' ? 'buy' : 'in'}"],[data-do="out"]`)?.focus({ preventScroll: true });
});
for (const [id, d] of [['up', -1], ['down', 1]]) $(id).addEventListener('click', () => {
  save.floor = clamp(save.floor + d, 1, save.top + 1);
  wake(); play('tick'); keep(); lobby(); fit();
});
$('bar').addEventListener('click', e => {
  const to = e.target.closest('[data-tab]')?.dataset.tab;
  if (!to) return;
  wake(); play('tick');
  if (to === 'help') return guide('닫기');
  tab = to; swap = null; lobby(); fit();
  $('bar').querySelector('.now').focus({ preventScroll: true });
});

/* 첫 화면 가운데의 방. 광산과 똑같은 굴에 데려갈 연장들이 서 있다 */
const ROOM = ['#######', '#.....#', '.......'];
const sceneCv = $('scene'), sg = sceneCv.getContext('2d');
let back = canvas(1, 1), hall = null;
function build(box) {
  const w = box.width, h = box.height;
  back = canvas(w * dpr, h * dpr);
  const g = back.getContext('2d'), inn = $('room').getBoundingClientRect(), home = tab === 'home';
  const k = home ? Math.max(1, Math.min(w / 92, inn.height / 58)) : w / 112, x = w / k / 2 - 56, y = home ? (inn.top - box.top + inn.height / 2) / k - 21 : 0;
  hall = home ? { k: k * dpr, x, y } : null;
  g.scale(k * dpr, k * dpr); g.translate(x, y);
  const all = [-x, -y, w / k, h / k];
  if (!home) return drawRock(g, look, all);
  drawCave(g, 7, 3, (c, r) => ROOM[r][c] === '.', look, all);
  drawVeins(g, [[1, 0], [2, 0], [3, 0]], (c, r) => !r && { 1: 'copper', 2: 'copper', 3: 'gold' }[c] || '', look, { face: () => true });
}
function scene(t) {
  const g = sg;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(back, 0, 0);
  if (!hall) return;
  if (calm) t = 0.4;
  g.setTransform(hall.k, 0, 0, hall.k, hall.x * hall.k, hall.y * hall.k);
  /* 잠든 닭. 숨을 쉬며 조금씩 부푼다 */
  g.save(); g.translate(84, 12); g.scale(0.72, 0.72 * (1 + Math.sin(t * 1.6) * 0.03));
  cut(g, [-8, 0, 12, -0.4, 21, 3.4, 4, 4.6], look.face); drawCock(g, 0, PAPER, mix(PAPER, look.face, 0.35)); g.restore();
  const n = save.deck.length, k = 0.98;
  save.deck.map((id, i) => {
    const face = i > (n - 1) / 2 ? -1 : 1, q = Math.sin(t * 0.8 + i * 2.1) > 0.25 && !calm ? Math.abs(Math.sin(t * 5.2 + i)) : 0;
    return { id, face, up: q * 2, x: 56 + (i - (n - 1) / 2) * 27, y: 40 + (i % 2 ? 4 : 0), sy: q ? 0.95 + q * 0.09 : 1 + Math.sin(t * 2.4 + i) * 0.012, s: { ...inks(colorOf(id), look), flip: face < 0, look: [Math.sin(t * 0.6 + i * 1.7) * 0.9, 0.08], lid: Math.sin(t * 1.2 + i * 2) > 0.985 ? 1 : 0 } };
  }).sort((a, b) => a.y - b.y).forEach((a, i, all) => {
    if (!i) for (const b of all) { g.save(); g.translate(b.x + b.up * SUN[0], b.y + b.up * SUN[1]); g.scale(k, k * b.sy); castTool(g, b.id, b.s, DIM); g.restore(); cut(g, TREAD, DIM, b.x, b.y, k); }
    g.save(); g.translate(a.x, a.y - a.up); g.scale(a.face * k * (2 - a.sy), k * a.sy); drawTool(g, a.id, a.s); g.restore();
  });
}

/* ================= 층 만들기 ================= */
const SIDES = [1, -1, W, -W];
let run = null;

const at = (c, r) => c < 0 || r < 0 || c >= W || r >= H ? BED : run.kind[r * W + c];
const solid = (c, r) => at(c, r) !== FLOOR;
const cellOf = u => clamp(Math.floor(u.y / T), 0, H - 1) * W + clamp(Math.floor(u.x / T), 0, W - 1);
const midOf = i => ({ x: (i % W + 0.5) * T, y: ((i / W | 0) + 0.5) * T });

function newRun(f) {
  run = {
    floor: f, th: caveOf(f), clock: 0, time: CFG.time, gold: 0, ore: {}, kills: 0, used: 0,
    kind: new Uint8Array(N).fill(BED), hp: new Float32Array(N), max: new Float32Array(N), what: new Array(N), jolt: new Float32Array(N), pits: [],
    need: { ore: CFG.ore(f), mon: CFG.mon(f) }, got: { ore: 0, mon: 0 },
    heroes: [], mon: [], left: CFG.mon(f), nextAt: 1.5, boss: f % CFG.boss === 0,
    shots: [], trips: [], later: [], bits: [], notes: [], rings: [], loot: [],
    frozen: 0, shake: 0, intro: 0, end: null, door: -1, focus: null, beam: null, band: null,
  };
  /* 지도 하나를 골라 좌우나 위아래로 뒤집는다 */
  const m = pickOne(MAPS), turnX = Math.random() < 0.5, turnY = Math.random() < 0.5, veins = {}, stand = [];
  for (let r = 0; r < H - 2; r++) for (let c = 0; c < W - 2; c++) {
    const ch = m[turnY ? H - 3 - r : r][turnX ? W - 3 - c : c], i = (r + 1) * W + c + 1;
    run.kind[i] = ch === '#' || /[a-z]/.test(ch) ? ROCK : FLOOR;
    if (/[a-z]/.test(ch)) (veins[ch] = veins[ch] || []).push(i);
    if (ch === 'P') run.pits.push(i);
    if (/[1-9]/.test(ch)) stand[ch - 1] = i;
  }
  /* 줄기마다 광물 하나를 정해 목표 수에 여분을 더한 만큼만 채운다. 지도에 줄기가 모자라면 아무 바위에나 묻는다 */
  let left = run.need.ore + CFG.extraOre;
  const bury = (i, o) => { if (left > 0 && run.kind[i] === ROCK) { run.kind[i] = ORE; run.what[i] = o; left--; } };
  for (const v of shuffle(Object.values(veins))) { const o = draw1(ORES, f); for (const i of v) bury(i, o); }
  for (const i of shuffle([...Array(N).keys()])) if (left > 0) bury(i, draw1(ORES, f));
  run.need.ore = Math.min(run.need.ore, run.kind.filter(k => k === ORE).length);
  for (let i = 0; i < N; i++) run.hp[i] = run.max[i] = (run.kind[i] === ORE ? run.what[i].hp : CFG.rock) * CFG.rockHp(f);
  /* 막기와 싸우기가 앞자리에 선다 */
  const rank = { guard: 0, fight: 1, dig: 2, help: 3 }, open = stand.filter(i => i !== undefined);
  [...save.deck].sort((a, b) => rank[heroOf(a).role] - rank[heroOf(b).role]).forEach((id, n) => {
    const h = heroOf(id), lv = save.lv[id], g = grow(lv), p = midOf(open[n % open.length]);
    run.heroes.push({
      id, h, lv, x: p.x, y: p.y, r: 6, hp: h.hp * g, max: h.hp * g, atk: h.atk * g, mine: h.mine * g, heal: (h.heal || 0) * g, speed: h.speed, val: skillVal(h, lv),
      cool: h.cool * 0.3, think: rnd(0, 0.3), path: [], go: [0, 0], foe: null, pal: null, ore: -1, swing: 0, act: '', aim: 0,
      down: false, away: 0, trip: false, rush: 0, taunt: 0, spin: 0, flash: 0, moving: false,
      /* 아래는 그림에만 쓴다 */
      face: p.x > W * T / 2 ? -1 : 1, t: rnd(0, 9), gait: 0, work: 0, glow: 0, turn: 0, up: 0, fell: 0, eye: [0.5, 0], blink: rnd(1, 4), skin: inks(ROLES[h.role].color, run.th), hurt: inks(mix(ROLES[h.role].color, PAPER, 0.55), run.th),
    });
  });
  drawMap();
  save.pending = 0; keep();
  say(`지하 ${f}층`, `광물 ${run.need.ore}개, 몬스터 ${run.need.mon}마리`);
}
function spawn() {
  const f = run.floor, k = run.boss && run.left === Math.ceil(run.need.mon * 0.6) ? BOSS : draw1(MONS, f);
  const p = midOf(run.door), hp = k.hp * CFG.monHp(f), way = Math.atan2(H * T / 2 - p.y, W * T / 2 - p.x);
  run.left--; run.door = -1;
  run.mon.push({
    k, x: p.x + rnd(-1, 1), y: p.y + rnd(-1, 1), r: k.size, hp, max: hp, atk: k.atk * CFG.monAtk(f), mine: k.dig, speed: k.speed, fly: !k.dig,
    think: 0, path: [], foe: null, perch: 0, swing: 0.3, t: rnd(0, 9), rise: 0.6, flash: 0, kt: 0, kx: 0, ky: 0, lunge: 0, moving: false, aim: way,
    turn: way, run: 0, trail: Array.from({ length: 44 }, (_, i) => [p.x - Math.cos(way) * i * 0.2, p.y - Math.sin(way) * i * 0.2]),
  });
  chips(p.x, p.y, [run.th.rock, run.th.face], 7, 44);
  if (k === BOSS) { run.band = { big: `${BOSS.name}가 나왔다`, t: 1.3 }; say(run.band.big); run.shake = 0.5; play('boom'); }
}

/* 굴과 가만히 있는 광물은 한 번 그려 두고, 달라진 칸 둘레만 다시 그린다. 캐기 시작한 광물은 흔들리고 줄어들므로 매번 따로 그린다 */
const oreId = (c, r) => at(c, r) === ORE ? run.what[r * W + c].id : '';
const hurtOre = (c, r) => at(c, r) === ORE && run.hp[r * W + c] < run.max[r * W + c];
const restOf = i => lumpsLeft(run.what[i].id, run.hp[i] / run.max[i]);
const drawOres = (g, cells, holes) => drawVeins(g, cells, oreId, run.th, { holes, left: (c, r) => restOf(r * W + c), sway: (c, r) => { const j = run.jolt[r * W + c]; return j > 0 && !calm ? Math.sin(j * 80) * 1.3 : 0; } });
function drawGround(g, box) {
  drawCave(g, W, H, (c, r) => at(c, r) === FLOOR, run.th, box);
  for (const i of run.pits) { const p = midOf(i); drawPit(g, p.x, p.y + 3.4, run.th); }
  const cells = [];
  for (let i = 0; i < N; i++) {
    const c = i % W, r = i / W | 0;
    if (run.kind[i] === ORE && (c + 1.5) * T > box[0] && (c - 0.5) * T < box[0] + box[2] && (r + 1.5) * T > box[1] && (r - 0.5) * T < box[1] + box[3]) cells.push([c, r]);
  }
  drawVeins(g, cells, oreId, run.th, { face: (c, r) => at(c, r + 1) === FLOOR, left: (c, r) => hurtOre(c, r) ? 0 : 9, joint: (c, r, down) => !hurtOre(c, r) && !hurtOre(down ? c : c + 1, down ? r + 1 : r) });
}
function drawMap() {
  run.map = canvas(mapCv.width, mapCv.height);
  const g = run.mg = run.map.getContext('2d');
  g.scale(unit * dpr, unit * dpr); g.translate(ox, oy);
  drawGround(g, [-ox, -oy, vw, vh]);
}
function repaint(i) {
  const g = run.mg, k = unit * dpr, box = [i % W * T - 20, (i / W | 0) * T - 20, T + 40, T + 40], x = Math.round((box[0] + ox + 1) * k), y = Math.round((box[1] + oy + 1) * k);
  /* 이음매가 비치지 않게 화소에 딱 맞춰 자른다 */
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x, y, Math.round((T + 38) * k), Math.round((T + 38) * k)); g.clip();
  g.setTransform(k, 0, 0, k, ox * k, oy * k); drawGround(g, box); g.restore();
}

/* ================= 길 찾기 ================= */
/* 그 몸으로 각 칸까지 몇 초 걸리는지 잰다. 막힌 칸은 부수는 시간까지 넣는다.
   몬스터는 광물을 부수지 못한다(부수면 목표를 못 채우는 판이 생긴다) */
const cost = new Float32Array(N), prev = new Int16Array(N), seen = new Uint8Array(N), busy = new Float32Array(N);
const here = u => !u.down && u.away <= 0 && !u.trip;   // 바닥에 서 있는 연장인가
function scout(u) {
  const pace = T / u.speed, dig = u.mine * (u.rush > 0 ? 3 : 1), s = cellOf(u);
  cost.fill(1e9); prev.fill(-1); seen.fill(0); busy.fill(0);
  /* 다른 연장이 서 있는 칸은 돌아간다. 몸이 겹치면 누가 누군지 안 보인다 */
  if (!u.k) for (const v of run.heroes) if (v !== u && here(v)) busy[cellOf(v)] += v.moving ? 0.35 : 1.1;
  cost[s] = 0;
  for (;;) {
    let i = -1, b = 1e8;
    for (let j = 0; j < N; j++) if (!seen[j] && cost[j] < b) { b = cost[j]; i = j; }
    if (i < 0) return;
    seen[i] = 1;
    for (const d of SIDES) {
      const j = i + d, k = run.kind[j];
      if (k === BED || k === undefined || seen[j] || (k === ORE && u.k)) continue;
      const v = b + pace + busy[j] + (k === FLOOR ? 0 : run.hp[j] / dig);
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
  const p = midOf(i), dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy), now = cellOf(u);
  if (run.kind[i] === FLOOR || u.fly) {
    if (d < 2.5) { u.path.shift(); return; }
    /* 같은 쪽으로 가는 동료가 바로 앞에 있으면 천천히 뒤따른다 */
    const near = !u.k && run.heroes.some(w => w !== u && here(w) && w.moving && far(u, w) < 19 && (w.x - u.x) * dx + (w.y - u.y) * dy > 0 && w.go[0] * dx + w.go[1] * dy > 0);
    const v = Math.min(d, u.speed * dt * (near ? 0.4 : 1));
    u.moving = true; u.go = [dx, dy];
    if (Math.abs(dx) > 2) u.face = Math.sign(dx);
    walk(u, dx / d * v, dy / d * v);
    return;
  }
  if (!SIDES.includes(i - now)) { u.think = 0; return; }
  /* 부술 것이 가려지지 않게 칸 가운데에 선다. 위쪽을 부술 때는 조금 아래로 비켜선다 */
  const up = i === now - W, side = Math.abs(i - now) === 1, m = midOf(now);
  u.face = side ? i > now ? 1 : -1 : m.x > W * T / 2 === (u.id === 'robot') ? 1 : -1;
  const tx = m.x + (up ? -u.face * 2.4 : 0), ty = m.y + (up ? 3.6 : 0), ex = tx - u.x, ey = ty - u.y, e = Math.hypot(ex, ey);
  if (e > 1.2) { const v = Math.min(e, u.speed * dt); walk(u, ex / e * v, ey / e * v); u.moving = e > 4; }
  u.act = 'dig'; u.aim = side ? i > now ? 0 : Math.PI : up ? -Math.PI / 2 : Math.PI / 2;
  if (u.swing > 0) return;
  u.swing = CHIP; u.work = 0.45;
  hitTile(i, u.mine * CHIP, u);
}
/* 서로 겹치면 조금씩 밀어낸다. 같은 편끼리는 한 칸 넘게 떨어져 서야 누가 누군지 보인다.
   걷는 중에는 살짝만 밀어서 좁은 길에서도 서로 지나갈 수 있다 */
function apart(dt) {
  const all = [...run.heroes.filter(here), ...run.mon.filter(m => m.rise <= 0)];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], pals = !a.k && !b.k, room = (a.r + b.r) * (a.fly ? 2 : !a.k === !b.k ? 1.55 : 1.35);
    const d = Math.hypot(a.x - b.x, (a.y - b.y) * (pals ? 0.76 : 1));   // 연장은 키가 커서 위아래로는 더 멀리 선다
    if (!a.fly !== !b.fly || d >= room) continue;
    const way = d > 0.1 ? Math.atan2(a.y - b.y, a.x - b.x) : rnd(0, 6.3), push = (room - d) * Math.min(1, dt * (a.moving || b.moving ? 4 : 7)), w = b.r / (a.r + b.r);
    walk(a, Math.cos(way) * push * w, Math.sin(way) * push * w);
    walk(b, -Math.cos(way) * push * (1 - w), -Math.sin(way) * push * (1 - w));
  }
  /* 연장은 키가 커서 바로 위쪽 몬스터를 가린다. 옆으로 비켜서서 싸운다 */
  for (const u of run.heroes) if (here(u)) for (const m of run.mon) {
    const dx = u.x - m.x, dy = u.y - m.y, wide = m.k.size + 5;
    if (m.rise > 0 || m.fly || dy < 2 || dy > 24 || Math.abs(dx) > wide) continue;
    const side = Math.abs(dx) > 1.5 ? Math.sign(dx) : u.dodge = u.dodge || (u.x > W * T / 2 ? -1 : 1);
    walk(u, side * Math.min(wide - Math.abs(dx), 34 * dt), 0);
  }
}

/* ================= 때리고 캐기 ================= */
/* 깎여 나가는 조각 */
const chips = (x, y, cols, n, pow = 60) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.3), v = rnd(pow * 0.3, pow);
    run.bits.push({ x, y, z: rnd(3, 9), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: rnd(30, 80), life: rnd(0.3, 0.65), col: pickOne(cols), s: rnd(0.9, 2.1), a: rnd(0, 6), va: rnd(-14, 14) });
  }
};
const note = (x, y, str) => { run.notes = run.notes.filter(n => Math.hypot(n.x - x, n.y - y) > 20); run.notes.push({ x, y, str, t: 0 }); };
const ring = (x, y, r, col, dur = 0.35, wait = 0) => run.rings.push({ x, y, r, col, dur, t: -wait / dur });

function hitTile(i, pow, u) {
  const k = run.kind[i];
  if (k === FLOOR || k === BED || k === undefined) return;
  const cols = k === ORE ? GEMS[run.what[i].id].cols.slice(0, 3) : [run.th.rock, run.th.edge, run.th.face], p = midOf(i);
  const first = k === ORE && run.hp[i] === run.max[i], had = k === ORE ? restOf(i) : 0;
  run.hp[i] -= pow; run.jolt[i] = 0.14;
  if (run.hp[i] > 0.01) {
    if (first) repaint(i);
    if (k === ORE || Math.random() < 0.6) chips(p.x - (u ? Math.cos(u.aim) * 7 : 0), p.y - (u ? Math.sin(u.aim) * 7 : 0), cols, k === ORE ? 2 + (had - restOf(i)) * 3 : 1, 40);
    play('tick');
    return;
  }
  run.kind[i] = FLOOR;
  chips(p.x, p.y, cols, k === ORE ? 10 : 6, 70);
  repaint(i);
  play('crash');
  if (k !== ORE) return;
  const o = run.what[i];
  run.ore[o.id] = (run.ore[o.id] || 0) + 1;
  run.got.ore++;
  earn(o.gold);
  run.loot.push({ x: p.x, y: p.y, id: o.id, to: 'ore', t: 0 });
  play('gem', ORES.indexOf(o));
}
const earn = n => { run.gold += n; save.pending = run.gold; keep(); };
function hurtMon(m, dmg, from) {
  if (m.hp <= 0) return;
  m.hp -= dmg; m.flash = 0.08;
  if (from && m.k.size < 9) { const d = far(m, from) || 1; m.kt = 0.09; m.kx = (m.x - from.x) / d * 55; m.ky = (m.y - from.y) / d * 55; }
  if (m.hp > 0.01) { chips(m.x, m.y, [INK, FOE.lit], 2, 46); return; }
  m.hp = 0;
  run.kills++; run.got.mon++;
  earn(m.k.gold);
  chips(m.x, m.y, [INK, FOE.lit, RED], m.k === BOSS ? 50 : 14, m.k === BOSS ? 150 : 85);
  run.loot.push({ x: m.x, y: m.y, id: m.k === BOSS ? 'centipede' : m.k.id, foe: true, to: 'mon', t: 0 });
  play('kill');
  if (m.k === BOSS) { run.shake = 0.6; play('boom'); }
}
function hurtHero(u, dmg) {
  if (u.down || u.away > 0 || u.trip) return;
  u.hp -= u.taunt > 0 ? dmg * 0.3 : dmg;
  u.flash = 0.12;
  play('hurt');
  if (u.hp > 0) return;
  Object.assign(u, { hp: 0, down: true, rush: 0, taunt: 0, spin: 0, ore: -1, foe: null, pal: null, path: [], act: '', work: 0, fell: 0 });
  note(u.x, u.y, '쓰러졌다');
  chips(u.x, u.y - 4, [u.skin.col, u.skin.lit], 10, 70);
  run.shake = 0.2;
  play('fall');
}

/* ================= 연장 ================= */
const ready = m => m.hp > 0 && m.rise <= 0;
const inReach = (u, m) => far(u, m) <= u.h.range + m.k.size;
/* 광물을 넉넉히 캤으면 캐는 연장도 싸우러 간다 */
const fights = u => u.h.role !== 'dig' || run.got.ore >= run.need.ore;

/* 다음에 할 일을 정한다. 0.3초쯤마다 다시 생각한다 */
function plan(u) {
  scout(u);
  const list = run.mon.filter(ready);
  const nearFoe = () => {
    let best = null, low = 1e8;
    for (const m of list) {
      let s = cost[cellOf(m)] - (m === u.foe ? 0.5 : 0);
      /* 막는 연장은 동료를 물고 있는 몬스터부터 막는다 */
      if (u.h.role === 'guard' && m.foe && m.foe !== u) s -= 0.8;
      if (s < low) { low = s; best = m; }
    }
    return best;
  };
  const nearOre = () => {
    let best = -1, low = 1e8;
    /* 다른 연장이 캐는 곳과 가까울수록 꺼린다. 셋이 흩어져 캐야 서로 겹치지 않는다 */
    const others = run.heroes.filter(v => v !== u && !v.down && v.ore >= 0).map(v => [v.ore, midOf(v.spot)]);
    const crowded = i => {
      const p = midOf(prev[i] < 0 ? i : prev[i]);
      return others.reduce((s, [o, q]) => { const d = far(p, q); return s + (o === i ? 2 : 0) + (d < 8 ? 6 : d < 20 ? 3.5 : d < 28 ? 1.8 : d < 36 ? 0.6 : 0); }, 0);
    };
    for (let i = 0; i < N; i++) {
      if (run.kind[i] !== ORE) continue;
      const s = cost[i] - run.what[i].gold * 0.03 - (i === u.ore ? 0.8 : 0)
        + (prev[i] === i + W ? 0.7 : 0)                                            // 밑에서 캐면 몸이 광물을 가리므로 조금 꺼린다
        + crowded(i);
      if (s < low) { low = s; best = i; }
    }
    return best;
  };
  u.pal = null;
  if (u.heal) {
    const weak = run.heroes.filter(v => !v.down && v.away <= 0 && v.hp < v.max * 0.85).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (weak) { u.pal = weak; u.foe = null; u.ore = -1; u.path = route(cellOf(weak)); return; }
  }
  const foe = u.h.role === 'fight' || u.h.role === 'guard' || run.got.ore >= run.need.ore ? nearFoe() : null;
  if (foe) { u.foe = foe; u.ore = -1; u.path = route(cellOf(foe)); return; }
  u.foe = null;
  u.ore = nearOre();
  u.path = u.ore < 0 ? [] : route(u.ore);
  u.spot = u.ore < 0 ? -1 : prev[u.ore];   // 서서 캘 칸
}
/* 걸은 만큼 콩콩 뛰고, 보는 것 쪽으로 눈을 돌린다. 그림에만 쓴다 */
function liven(u, dt, went) {
  u.t += dt;
  for (const k of ['flash', 'work', 'glow']) u[k] = Math.max(0, u[k] - dt);
  u.fell = u.down ? Math.min(1, u.fell + dt / 0.22) : 0;
  if (went > 0.05) u.gait += went / 11;
  else if (u.gait % 1) u.gait = Math.min(Math.ceil(u.gait), u.gait + dt * 4.5);
  if (u.work > 0 && u.act) u.turn += dt * 7;
  if ((u.blink -= dt) < -0.12) u.blink = rnd(1.6, 4.5);
  const p = u.pal || u.foe || (u.ore >= 0 ? midOf(u.ore) : null), d = p ? Math.hypot(p.x - u.x, p.y - u.y) || 1 : 1, w = Math.min(1, dt * 12);
  u.eye[0] += ((p ? (p.x - u.x) / d : u.face * 0.5) - u.eye[0]) * w;
  u.eye[1] += ((p ? (p.y - u.y) / d : 0) - u.eye[1]) * w;
}
function stepHero(u, dt) {
  u.moving = false;
  if (u.down) return;
  if (u.cool > 0 && (u.cool -= dt) <= 0) { u.cool = 0; u.glow = 1.4; play('ready'); }
  if (u.trip) return;
  if (u.away > 0) { u.away -= dt; return; }
  for (const k of ['rush', 'taunt', 'spin']) u[k] = Math.max(0, u[k] - dt);
  u.swing = Math.max(0, u.swing - dt * (u.rush > 0 && u.act === 'dig' ? 3 : 1));
  if ((u.think -= dt) <= 0) { u.think = rnd(0.2, 0.35); plan(u); }

  if (u.pal && !u.pal.down && far(u, u.pal) <= u.h.range) {
    if (u.swing > 0) return;
    u.swing = u.h.gap; u.work = 0.45; u.act = 'hit'; u.aim = -Math.PI / 2;
    if (Math.abs(u.pal.x - u.x) > 2) u.face = Math.sign(u.pal.x - u.x);
    run.shots.push({ x: u.x, y: u.y - 12, pal: u.pal, heal: u.heal, id: u.id });
    return;
  }
  if (fights(u)) {
    let foe = null, near = 1e9;
    for (const m of run.mon) if (ready(m) && inReach(u, m) && far(u, m) - m.k.size < near) { near = far(u, m) - m.k.size; foe = m; }
    if (foe) {
      if (u.swing > 0) return;
      u.swing = u.h.gap; u.work = Math.max(0.45, u.h.gap + 0.1); u.act = 'hit'; u.aim = Math.atan2(foe.y - u.y, foe.x - u.x);
      if (Math.abs(foe.x - u.x) > 2) u.face = Math.sign(foe.x - u.x);
      if (u.h.range > 20) { run.shots.push({ x: u.x, y: u.y - 13, m: foe, id: u.id, dmg: u.atk, from: u }); play('shoot'); }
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
    if (u.down || u.away > 0 || u.trip) continue;
    const d = far(m, u);
    let s = m.fly ? d / m.speed : cost[cellOf(u)];
    if (s > 1e8) s = 1000 + d;
    /* 막는 연장은 가까운 몬스터의 눈길을 끈다. 뚜껑을 두드리는 동안은 모두 그쪽으로 간다 */
    if (u.h.role === 'guard' && d < 52) s *= 0.4;
    if (u.taunt > 0) s = -1;
    if (u === m.foe) s -= 0.4;
    if (s < low) { low = s; best = u; }
  }
  m.foe = best;
  m.path = best && !m.fly ? route(cellOf(best)) : [];
}
/* 박쥐가 떠서 덤비는 자리. 대상의 양옆과 머리 위 가운데 가장 빈 곳을 고른다. 아무도 덮지 않아야 누가 싸우는지 보인다 */
const PERCH = [[17, -2], [-17, -2], [11, -13], [-11, -13]];
function perch(m) {
  const all = [...run.heroes.filter(here), ...run.mon.filter(o => o !== m && o.rise <= 0)];
  let low = 1e9, best = 0;
  PERCH.forEach(([dx, dy], n) => {
    const p = { x: m.foe.x + dx, y: m.foe.y + dy };
    if (p.x < T + 4 || p.x > (W - 1) * T - 4 || p.y < T) return;
    const s = all.reduce((sum, o) => sum + Math.max(0, 22 - far(o, p)), 0) + far(m, p) * 0.3 - (n === m.perch ? 4 : 0);
    if (s < low) { low = s; best = n; }
  });
  return best;
}
function stepMon(m, dt) {
  m.moving = false;
  m.lunge = Math.max(0, m.lunge - dt);
  if (m.rise > 0) { m.rise -= dt; return; }
  m.swing = Math.max(0, m.swing - dt);
  if (m.kt > 0) { m.kt -= dt; walk(m, m.kx * dt, m.ky * dt); return; }
  if ((m.think -= dt) <= 0) { m.think = rnd(0.25, 0.4); chase(m); if (m.fly && m.foe) m.perch = perch(m); }
  const u = m.foe;
  if (!u) return;
  if (u.down || u.away > 0 || u.trip) { m.think = 0; return; }
  if (m.fly) {
    const x = u.x + PERCH[m.perch][0] - m.x, y = u.y + PERCH[m.perch][1] - m.y, d = Math.hypot(x, y), a = Math.atan2(y, x) + Math.sin(m.t * 3.4) * Math.min(0.7, d / 40), v = Math.min(d, m.speed * dt);
    walk(m, Math.cos(a) * v, Math.sin(a) * v);
  }
  if (far(m, u) <= m.k.size + 13) {
    m.aim = Math.atan2(u.y - m.y, u.x - m.x);
    if (m.swing > 0) return;
    m.swing = m.k.gap; m.lunge = 0.18;
    hurtHero(u, m.atk);
    return;
  }
  if (m.fly) return;
  const x = m.x, y = m.y;
  follow(m, dt);
  if (Math.hypot(m.x - x, m.y - y) > 0.02) m.aim = Math.atan2(m.y - y, m.x - x);
  if (m.k !== BOSS) return;
  /* 왕지네는 지나가는 자리의 바위를 모두 부순다 */
  m.smash = (m.smash || 0) - dt;
  if (m.smash > 0) return;
  m.smash = 0.3;
  for (let i = 0; i < N; i++) if (run.kind[i] === ROCK && far(midOf(i), m) < 20) hitTile(i, m.mine * 0.3);
}
/* 보는 방향을 부드럽게 돌리고 다리를 움직인다. 그림에만 쓴다 */
function crawl(m, dt, went) {
  m.t += dt; m.run += m.fly ? dt * 2.6 : went / 9;
  const d = Math.atan2(Math.sin(m.aim - m.turn), Math.cos(m.aim - m.turn));
  m.turn += d * Math.min(1, dt * 9);
  if (m.k !== BOSS) return;
  const [x, y] = m.trail[0];
  if (Math.hypot(m.x - x, m.y - y) >= 1) { m.trail.unshift([m.x, m.y]); m.trail.length = 44; }
}

/* ================= 스킬 ================= */
const later = (t, f) => run.later.push({ t, f });
const TILE = 0.5;    // 폭탄과 드릴이 바위와 광물에 주는 피해 비율
const SLOW = 0.12;   // 스킬을 쓰는 순간 시간이 흐르는 빠르기
const ores = () => { const a = []; for (let i = 0; i < N; i++) if (run.kind[i] === ORE) a.push(i); return a; };
const foes = () => run.mon.filter(ready);
const NO = { ore: '남은 광물이 없다', mon: '몬스터가 없다', hurt: '다친 연장이 없다' };
const FLY = 0.42, FUSE = 0.75, HOME = 0.36;   // 폭탄이 날아가고, 터지고, 돌아오는 시각과 시간

/* 못 쓰는 상황이면 까닭을 돌려준다. lit에는 스킬이 닿는 것을 담는다(스킬을 쓰는 순간 그것만 밝다).
   on은 연장이나 몬스터, i는 광물 칸, area는 [왼쪽 칸, 위 칸, 오른쪽 칸, 아래 칸] */
const SKILLS = {
  miner(u, v, lit) {
    if (!ores().length) return NO.ore;
    if (u.ore >= 0) lit.push({ i: u.ore });
    u.rush = v; u.think = 0;
    ring(u.x, u.y, 20, u.skin.lit);
    play('card');
  },
  bomber(u, v, lit) {
    let best = null, top = 0;
    for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) {
      const p = midOf(r * W + c);
      let s = 0;
      for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (at(x, y) === ORE) s += 1 + run.what[y * W + x].gold * 0.01;
      for (const m of foes()) if (far(m, p) < 26) s += 0.7;
      if (s > top) { top = s; best = { ...p, c, r }; }
    }
    if (!best) return NO.ore;
    lit.push({ area: [best.c - 1, best.r - 1, best.c + 1, best.r + 1] });
    u.trip = true; u.ore = -1; u.think = 0;
    run.trips.push({ kind: 'bomb', u, x0: u.x, y0: u.y, x1: best.x, y1: best.y, t: 0, dmg: v, area: lit[0].area });
    play('shoot');
  },
  mole(u, v, lit) {
    const list = ores().sort((a, b) => run.what[b].gold - run.what[a].gold || far(midOf(a), u) - far(midOf(b), u)).slice(0, Math.floor(v));
    if (!list.length) return NO.ore;
    for (const i of list) lit.push({ i });
    const dirt = [run.th.rock, run.th.edge, run.th.floor];
    chips(u.x, u.y, dirt, 16, 66);
    u.away = 0.35 + list.length * 0.2; u.ore = -1; u.think = 0;
    list.forEach((i, n) => later(0.2 + n * 0.2, () => { const p = midOf(i); chips(p.x, p.y, dirt, 10, 66); ring(p.x, p.y, 15, u.skin.lit); hitTile(i, 9999); }));
    later(u.away, () => chips(u.x, u.y, dirt, 12, 60));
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
    lit.push({ area: best.across ? [1, best.k, W - 2, best.k] : [best.k, 1, best.k, H - 2] });
    const len = (best.across ? W : H) * T, rev = (best.across ? u.x : u.y) > len / 2;
    u.trip = true; u.ore = -1; u.think = 0;
    run.trips.push({ kind: 'bore', u, x0: u.x, y0: u.y, ...best, pos: rev ? len - T : T, way: rev ? -1 : 1, len, dmg: v, hit: new Set(), t: 0, area: lit[0].area });
    run.shake = 0.5;
    play('drill');
  },
  shield(u, v, lit) {
    if (!foes().length) return NO.mon;
    for (const m of foes()) lit.push({ on: m });
    u.taunt = v;
    for (let n = 0; n < 3; n++) ring(u.x, u.y, 74, u.skin.lit, 0.55, n * 0.12);
    for (const m of foes()) m.think = 0;
    play('gong');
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
    for (const m of foes()) if (far(m, p) < 26 + m.k.size) lit.push({ on: m });
    /* 느려진 동안은 제자리에서 보여 주고, 풀리는 순간 뛰어든다 */
    u.trip = true; u.think = 0;
    if (Math.abs(p.x - u.x) > 2) u.face = Math.sign(p.x - u.x);
    run.trips.push({ kind: 'leap', u, x0: u.x, y0: u.y, x1: p.x, y1: p.y, t: -CFG.focus * SLOW, dmg: v });
    play('slash');
  },
  archer(u, v, lit) {
    if (!foes().length) return NO.mon;
    for (const m of foes()) lit.push({ on: m });
    foes().forEach((m, n) => { for (let k = 0; k < 4; k++) run.shots.push({ fall: 0.2 + n * 0.05 + k * 0.08, dx: rnd(-5, 5), m, dmg: v / 4 }); });
    play('slash');
  },
  mage(u, v, lit) {
    if (!foes().length) return NO.mon;
    for (const m of foes()) lit.push({ on: m });
    run.frozen = v; run.gust = 0.7;
    play('wind');
  },
  healer(u, v, lit) {
    const fell = run.heroes.filter(w => w.down).sort((a, b) => b.max - a.max)[0];
    if (!fell && run.heroes.every(w => w.hp > w.max * 0.98)) return NO.hurt;
    for (const w of run.heroes) if (w !== u) lit.push({ on: w });
    if (fell) { fell.down = false; fell.hp = 1; fell.think = 0; note(fell.x, fell.y, '일어났다'); }
    for (const w of run.heroes) if (!w.down) { w.hp = Math.min(w.max, w.hp + w.max * v / 100); steam(w); ring(w.x, w.y, 15, u.skin.lit); }
    play('pour');
  },
  clock(u, v) {
    run.time += v; run.nap = 1.6;
    ring(u.x, u.y, 40, u.skin.lit, 0.5);
    note(u.x, u.y, `${v}초 늘었다`);
    play('snore');
  },
};
const TEA = ['#c8813a', '#8f5520'];
const steam = p => { for (let i = 0; i < 6; i++) run.bits.push({ x: p.x + rnd(-7, 7), y: p.y, z: rnd(4, 16), vx: 0, vy: 0, vz: rnd(14, 30), up: true, life: rnd(0.35, 0.7), col: pickOne([PAPER, TEA[0]]), s: rnd(1, 2), a: rnd(0, 6), va: rnd(-6, 6) }); };
/* 카드에서 그 연장으로 도깨비불이 날아간다 */
function beam(u) {
  const card = $('hand-' + u.id)?.getBoundingClientRect(), box = $('app').getBoundingClientRect();
  if (card?.width) run.beam = { u, x: (card.left + card.width / 2 - box.left) / unit - ox, y: (card.top - box.top) / unit - oy, t: 0 };
}
function use(id) {
  const u = run?.heroes.find(v => v.id === id);
  if (!u || run.end || run.intro < 1) return false;
  /* 아직 못 쓰는 카드를 눌러도 그 연장이 어디 있는지는 알려 준다 */
  if (u.down || u.away > 0 || u.trip || u.cool > 0) { beam(u); return false; }
  const lit = [], why = SKILLS[id](u, u.val, lit);
  if (why) { note(u.x, u.y, why); play('no'); return false; }
  /* 잠깐 시간을 늦추고, 쓴 연장과 스킬이 닿는 것만 밝힌다 */
  run.focus = { u, lit, t: CFG.focus }; beam(u);
  u.cool = u.h.cool; run.used++;
  return true;
}

/* ================= 한 판 진행 ================= */
function step(dt) {
  run.clock += dt;
  if (run.intro < 1) { run.intro += dt / 1.3; for (const u of run.heroes) liven(u, dt, 0); return; }
  if (run.end) {
    fx(dt);
    for (const u of run.heroes) { liven(u, dt, 0); if (run.end.win && !u.down) u.gait = calm ? 0 : run.clock * 2.4 + u.x; }
    if ((run.end.t -= dt) <= 0) finish();
    return;
  }
  if (run.beam && (run.beam.t += dt) > 0.3) run.beam = null;
  if (run.focus) { if ((run.focus.t -= dt) <= 0) run.focus = null; else dt *= SLOW; }
  const was = Math.ceil(run.time);
  run.time -= dt;
  if (run.time < CFG.warn && Math.ceil(run.time) !== was && run.time > 0) play('beep');

  /* 한꺼번에 나와 있는 몬스터 수를 막아 눈으로 따라갈 수 있게 한다. 나올 구멍은 1.2초 앞서 정해 붉은 눈으로 알린다 */
  run.nextAt -= dt;
  if (run.left > 0 && run.mon.length < CFG.crowd) {
    /* 싸울 상대가 없으면 다음 몬스터가 서둘러 나온다 */
    if (!run.mon.length) run.nextAt = Math.min(run.nextAt, 1.2);
    if (run.nextAt <= 1.2 && run.door < 0) run.door = pickOne(run.pits);
    if (run.nextAt <= 0) { spawn(); run.nextAt = CFG.wave(run.floor); }
  } else run.nextAt = Math.max(run.nextAt, 1.2);

  const from = [...run.heroes, ...run.mon].map(u => [u, u.x, u.y]);
  for (const u of run.heroes) stepHero(u, dt);
  if (run.frozen > 0) run.frozen -= dt; else for (const m of run.mon) stepMon(m, dt);
  for (const m of run.mon) m.flash = Math.max(0, m.flash - dt);
  apart(dt);
  for (const t of run.trips) travel(t, dt);
  for (const [u, x, y] of from) {
    const went = Math.hypot(u.x - x, u.y - y);
    if (!u.k) liven(u, dt, u.trip || !u.moving ? 0 : went); else if (run.frozen <= 0) crawl(u, dt, went);
  }

  for (const s of run.shots) {
    if (s.fall !== undefined) { if ((s.fall -= dt) <= 0) { s.done = true; if (s.m.hp > 0) { hurtMon(s.m, s.dmg); play('slap'); } } continue; }
    if (s.pal) { cure(s, dt); continue; }
    const dx = s.m.x - s.x, dy = s.m.y - 3 - s.y, d = Math.hypot(dx, dy), v = 230 * dt;
    s.a = Math.atan2(dy, dx);
    if (s.m.hp <= 0) s.done = true;
    else if (d <= v) { s.done = true; hurtMon(s.m, s.dmg, s.from); }
    else { s.x += dx / d * v; s.y += dy / d * v; }
  }
  for (const l of [...run.later]) if ((l.t -= dt) <= 0) { l.done = true; l.f(); }
  for (const k of ['shots', 'trips', 'later']) run[k] = run[k].filter(s => !s.done);
  run.mon = run.mon.filter(m => m.hp > 0);
  fx(dt);

  if (run.got.ore >= run.need.ore && run.got.mon >= run.need.mon) over(true, '해냈다!');
  else if (run.heroes.every(u => u.down)) over(false, '모두 쓰러졌다');
  else if (run.time <= 0) { run.time = 0; over(false, '날이 밝았다'); }
}
/* 연장이 몸으로 하는 스킬: 폭탄은 날아가 터지고 돌아오고, 드릴은 한 줄을 뚫고 돌아오고, 낫은 뛰어들어 돈다 */
function travel(t, dt) {
  const u = t.u, was = t.t, go = (x0, y0, x1, y1, q) => { q = clamp(q, 0, 1); u.x = x0 + (x1 - x0) * q; u.y = y0 + (y1 - y0) * q; u.up = Math.sin(q * Math.PI) * 24; };
  t.t += dt;
  if (t.kind === 'leap') {
    if (t.t < 0) return;
    go(t.x0, t.y0, t.x1, t.y1, t.t / 0.16);
    if (t.t < 0.16) return;
    t.done = true; u.trip = false; u.up = 0; u.spin = 0.42;
    ring(u.x, u.y, 30, u.skin.lit, 0.3);
    for (const m of foes()) if (far(m, u) < 26 + m.k.size) hurtMon(m, t.dmg, u);
    run.shake = 0.15;
    play('slash');
    return;
  }
  if (t.kind === 'bomb') {
    if (t.t < FUSE) return go(t.x0, t.y0, t.x1, t.y1, t.t / FLY);
    if (was < FUSE) boom(t);
    go(t.x1, t.y1, t.x0, t.y0, (t.t - FUSE) / HOME);
    if (t.t >= FUSE + HOME) { t.done = true; u.trip = false; u.up = 0; }
    return;
  }
  /* 드릴 */
  if (t.back !== undefined) {
    go(t.x1, t.y1, t.x0, t.y0, (t.t - t.back) / HOME);
    if (t.t >= t.back + HOME) { t.done = true; u.trip = false; u.up = 0; }
    return;
  }
  if (t.t < 0.2) return go(t.x0, t.y0, t.across ? t.pos : (t.k + 0.5) * T, t.across ? (t.k + 0.5) * T : t.pos, t.t / 0.2);
  t.pos += t.way * 210 * dt; u.up = 0; u.turn += dt * 12;
  u.x = t.across ? t.pos : (t.k + 0.5) * T; u.y = t.across ? (t.k + 0.5) * T : t.pos;
  if (t.across) u.face = t.way;
  if (t.pos < T || t.pos > t.len - T) { t.back = t.t; t.x1 = clamp(u.x, T, (W - 1) * T); t.y1 = clamp(u.y, T, (H - 1) * T); return; }
  const j = Math.floor(t.pos / T);
  if (!t.hit.has(j)) { t.hit.add(j); hitTile(t.across ? t.k * W + j : j * W + t.k, t.dmg * TILE); }
  for (const m of foes()) if (!t.hit.has(m) && far(m, u) < 13 + m.k.size) { t.hit.add(m); hurtMon(m, t.dmg); }
  chips(u.x, u.y, [run.th.edge, run.th.rock], 1, 70);
}
function over(win, why) {
  run.end = { win, why, t: 1.9 }; run.focus = run.beam = run.band = null; run.notes = [];
  /* 폭탄이나 드릴이 떠 있던 중이면 제자리로 돌려놓는다 */
  for (const t of run.trips) Object.assign(t.u, { x: t.x0, y: t.y0, up: 0, trip: false });
  run.trips = [];
  say(why);
  play(win ? 'win' : run.time <= 0 ? 'crow' : 'over');
}
/* 주전자가 던진 보리차가 동료에게 닿으면 체력이 찬다 */
function cure(s, dt) {
  const p = s.pal, dx = p.x - s.x, dy = p.y - 8 - s.y, d = Math.hypot(dx, dy), v = 150 * dt;
  if (d > v) { s.x += dx / d * v; s.y += dy / d * v; return; }
  s.done = true;
  if (p.down) return;
  p.hp = Math.min(p.max, p.hp + s.heal);
  steam(p);
}
function boom(b) {
  const c0 = Math.floor(b.x1 / T), r0 = Math.floor(b.y1 / T);
  for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) if (at(c, r) !== BED) hitTile(r * W + c, b.dmg * TILE);
  for (const m of foes()) if (Math.hypot(m.x - b.x1, m.y - b.y1) < 26 + m.k.size / 2) hurtMon(m, b.dmg, { x: b.x1, y: b.y1 });
  chips(b.x1, b.y1, [PAPER, GOLD, b.u.skin.col, INK], 26, 130);
  run.rings.push({ x: b.x1, y: b.y1, r: 36, burst: true, dur: 0.34, t: 0 });
  run.shake = 0.3;
  play('boom');
}
function fx(dt) {
  run.shake = Math.max(0, run.shake - dt);
  run.gust = Math.max(0, (run.gust || 0) - dt); run.nap = Math.max(0, (run.nap || 0) - dt);
  if (run.band && (run.band.t -= dt) <= 0) run.band = null;
  for (let i = 0; i < N; i++) if (run.jolt[i] > 0) run.jolt[i] -= dt;
  for (const b of run.bits) {
    b.life -= dt; b.a += b.va * dt;
    if (b.up) { b.z += b.vz * dt; continue; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 260 * dt;
    if (b.z < 0) { b.z = 0; b.vx *= 0.6; b.vy *= 0.6; b.vz *= -0.3; b.va *= 0.4; }
  }
  run.bits = run.bits.filter(b => b.life > 0);
  for (const n of run.notes) n.t += dt;
  run.notes = run.notes.filter(n => n.t < 1);
  for (const n of run.rings) n.t += dt / n.dur;
  run.rings = run.rings.filter(n => n.t < 1);
  for (const n of run.loot) if ((n.t += dt / 0.55) >= 1) bump(n.to);
  run.loot = run.loot.filter(n => n.t < 1);
}

/* ================= 화면 맞추기 ================= */
const mapCv = $('map'), vg = mapCv.getContext('2d');
let dpr = 1, unit = 3, ox = 0, oy = 0, vw = 0, vh = 0, roof = 0;   // 화소 배율, 지도 1이 몇 픽셀인지, 지도 왼쪽 위의 자리, 화면 크기(지도 단위), 위쪽 숫자가 끝나는 높이
const bag = { ore: { x: 0, y: 0 }, mon: { x: 0, y: 0 } };
const size = (cv, w, h) => { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; };
/* 위쪽 숫자와 아래쪽 카드 사이에 광산이 다 들어오는 가장 큰 배율을 고른다. 바깥 벽은 반만 보인다 */
function fit() {
  const box = $('app').getBoundingClientRect();
  if (!box.width) return;
  dpr = Math.min(3, window.devicePixelRatio || 1);
  if (mode === 'lobby') { size(sceneCv, box.width, box.height); build(box); scene(performance.now() / 1000); return; }
  const top = $('hud').offsetHeight, room = box.height - top - $('hand').offsetHeight;
  unit = Math.min(box.width / ((W - 1) * T), room / ((H - 1.25) * T));
  vw = box.width / unit; vh = box.height / unit;
  ox = (vw - W * T) / 2; oy = (top + room / 2) / unit - H * T / 2 - 1; roof = top / unit - oy;
  size(mapCv, box.width, box.height);
  for (const k in bag) { const r = $('g-' + k).firstElementChild.getBoundingClientRect(); bag[k] = { x: (r.left - box.left + r.width / 2) / unit - ox, y: (r.top - box.top + r.height / 2) / unit - oy }; }
  if (run) drawMap();
  if (run && !run.end && !paused && getComputedStyle($('turn')).display !== 'none') pause();
}

/* ================= 그리기 ================= */
/* 맞는 순간의 색. 몬스터는 먹빛이라야 몬스터로 보이므로 하얘지지 않고 잿빛으로만 밝아진다 */
const CHILL = { col: '#3f8fb3', lit: '#a9e2f2', deep: '#1f5f7d', eye: '#eafcff' }, STRUCK = { col: '#5f6871', lit: '#a3acb4', deep: '#2f343a', eye: PAPER };
const ease = q => q <= 0 ? 0 : q >= 1 ? 1 : 1 - (1 - q) ** 3;
/* 글자. 오른쪽 아래로 두께가 보인다 */
function carve(g, str, x, y, px, col, deep) {
  g.font = `800 ${px}px Yeonjang,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = deep;
  for (let i = 9; i > 0; i--) g.fillText(str, x + i * px * 0.011, y + i * px * 0.018);
  g.fillStyle = col; g.fillText(str, x, y);
}
/* 글자를 얹은 판 */
function plate(g, str, x, y, px) {
  g.font = `800 ${px}px Yeonjang,sans-serif`;
  const w = g.measureText(str).width / 2 + px * 0.55, h = px * 0.82;
  x = clamp(x, w + 2 - ox, vw - ox - w - 2); y = Math.max(roof + h + 1, y);
  cut(g, block(-w, -h, w, h, 1.6), INK, x, y);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAPER; g.fillText(str, x, y + px * 0.06);
}
const bar = (g, b) => {
  cut(g, block(b.x - b.w / 2 - 1, b.y, b.x + b.w / 2 + 1, b.y + 3.7, 0.7), INK);
  cut(g, block(b.x - b.w / 2, b.y + 1, b.x - b.w / 2 + Math.max(0.6, b.w * b.rate), b.y + 2.7), b.col);
};
/* 막대를 화면 안에 두고, 이미 놓인 막대와 겹치면 그 위로 비켜 쌓는다 */
function rack(bars, x, y, w, rate, col) {
  const b = { x: clamp(x, w / 2 + 3 - ox, vw - ox - w / 2 - 3), y: Math.max(roof + 1.5, y), w, rate, col };
  for (let n = 0; n < 6; n++) {
    const o = bars.find(o => Math.abs(o.x - b.x) < (o.w + w) / 2 + 3 && Math.abs(o.y - b.y) < 4.6);
    if (!o) break;
    b.y = o.y - 4.7 > roof + 1 ? o.y - 4.7 : o.y + 4.7 * (n + 1);
  }
  bars.push(b);
}

/* 연장이 지금 어떤 자세인지. 맞는 순간(q=0) 앞으로 확 쏠렸다가 다시 쳐든다 */
function poseOf(u) {
  const act = TOOLS[u.id].act, dig = u.act === 'dig', how = dig && (act === 'aim' || act === 'wave') ? 'bump' : act;
  const p = { x: u.x, y: u.y + 5, up: u.up, tilt: 0, sx: 1, sy: 1 }, s = { ...(u.flash > 0 ? u.hurt : u.skin), flip: u.face < 0, turn: u.turn, pull: 0 };
  const w = Math.min(1, u.work * 5), full = dig ? CHIP : u.h.gap, long = Math.min(0.42, full), q = w > 0 ? clamp((full - u.swing) / long, 0, 1) : 1, hit = w > 0 ? (1 - q) ** 2 : 0;
  let along = 0;
  if (w > 0 && !run.end) {
    if (how === 'swing') { p.tilt = u.face * (hit * 1.05 - (1 - hit) * 0.36 * w); along = hit * 3; }
    if (how === 'bump') { p.tilt = u.face * hit * 0.32; along = hit * 6.5 - (1 - hit) * 1.4 * w; }
    if (how === 'aim') { s.pull = w * q; along = -hit * 2.4; }
    if (how === 'wave') p.tilt = u.face * Math.sin(q * Math.PI * 2) * 0.42;
    if (how === 'bore') {
      along = 2.2 * w + (calm ? 0 : Math.sin(u.t * 80) * 0.5);
      const v = Math.sin(u.aim) * w;
      p.tilt = u.face * v * (v < 0 ? 0.55 : 0.8); if (v > 0) p.x -= u.face * 13 * v;
    }
  }
  p.x += Math.cos(u.aim) * along; p.y += Math.sin(u.aim) * along;
  /* 낮게 뛰고 바닥에 오래 붙어 있다. 높이 뜨면 그림자와 떨어져 붙여 놓은 그림 같아진다 */
  const hop = Math.sin(u.gait * Math.PI) ** 2;
  p.up += hop * 2.2;
  if (u.moving) p.tilt += u.face * 0.1;
  p.sy = u.moving ? 0.94 + hop * 0.1 : 1 + Math.sin(u.t * 2.6) * 0.012;
  if (u.spin > 0) p.tilt = u.face * (1 - u.spin / 0.42) * Math.PI * 4;
  if (u.taunt > 0) { p.sy *= 1.12; p.sx = 1.12 / p.sy; p.tilt += calm ? 0 : Math.sin(u.t * 26) * 0.05; }
  for (const t of run.trips) if (t.u === u) {
    if (t.kind === 'bomb') { p.tilt = u.face * Math.min(1, t.t / FLY) * Math.PI * 2; if (t.t > FLY && t.t < FUSE) p.sx = p.sy = 1 + (t.t - FLY) * 0.9; if (t.t > FUSE) p.tilt = 0; if (t.t > FLY && t.t < FUSE && t.t % 0.12 < 0.06) Object.assign(s, u.hurt); }
    if (t.kind === 'bore' && !t.back && t.t > 0.2) { p.sx = p.sy = 1.15; if (!t.across) { p.tilt = u.face * t.way * 1.2; p.x -= Math.sin(p.tilt) * 13.8; p.y -= (1 - Math.cos(p.tilt)) * 13.8; } }
  }
  const dawn = run.end && !run.end.win && run.time <= 0 ? ease((1.7 - run.end.t) / 0.4) : 0, lie = u.down ? ease(u.fell) : dawn;
  if (lie > 0) { p.tilt = u.face * 1.42 * lie; p.up = Math.sin(lie * Math.PI) * 5; p.sx = p.sy = 1; if (u.down) Object.assign(s, inks(mix(u.skin.col, run.th.face, 0.42), run.th)); }
  const low = u.hp < u.max * 0.35;
  s.look = [u.eye[0] * u.face, u.eye[1]];
  s.lid = u.blink < 0 ? 1 : run.end?.win ? 0.42 : low ? 0.34 : 0;
  s.slant = u.rush > 0 || u.taunt > 0 || (u.foe && u.act === 'hit' && w > 0) ? 0.34 : low ? -0.24 : 0;
  s.still = lie > 0.4;   // 쓰러지거나 날이 밝으면 도깨비가 떠나 그냥 연장이 된다
  p.s = s;
  return p;
}
const showing = u => u.away <= 0;
function castHero(g, u, p) {
  const k = CFG.size.tool;
  g.save(); g.translate(p.x + p.up * SUN[0], p.y + p.up * SUN[1]); g.scale(k, k * p.sy);
  castTool(g, u.id, { ...p.s, tilt: p.tilt }, DIM);
  g.restore();
  if (!u.down && p.up < 6) cut(g, TREAD, DIM, p.x, p.y, k);
}
function drawHero(g, u, p) {
  const k = CFG.size.tool;
  g.save(); g.translate(p.x, p.y - p.up); g.rotate(p.tilt); g.scale(k * p.sx * (p.s.flip ? -1 : 1), k * p.sy);
  drawTool(g, u.id, p.s);
  g.restore();
  /* 낫이 도는 자국 */
  if (u.spin > 0) for (let n = 0; n < 3; n++) {
    const a = u.face * (1 - u.spin / 0.42) * Math.PI * 4 + n * 2.1, pts = [], r = 25;
    for (let j = 0; j <= 5; j++) pts.push(p.x + Math.cos(a - j * 0.26 * u.face) * r, p.y - 5 + Math.sin(a - j * 0.26 * u.face) * r * SQUASH);
    for (let j = 4; j > 0; j--) pts.push(p.x + Math.cos(a - j * 0.26 * u.face) * (r - 5.5), p.y - 5 + Math.sin(a - j * 0.26 * u.face) * (r - 5.5) * SQUASH);
    cut(g, pts, n % 2 ? u.skin.lit : PAPER);
  }
}
/* 몬스터의 자리와 상태 */
function stateOf(m) {
  const k = CFG.size.bug * (m.k === BOSS ? 1.12 : 1) * (m.rise > 0 ? 0.35 + 0.65 * ease(1 - m.rise / 0.6) : 1), z = m.lunge > 0 ? Math.sin(m.lunge / 0.18 * Math.PI) * 6 : 0;
  return { id: m.k.id, k, x: m.x + Math.cos(m.aim) * z, y: m.y + Math.sin(m.aim) * z + 4, up: m.fly ? 11 + Math.sin(m.t * 5) * 1.6 : 0, s: { ...(m.flash > 0 ? STRUCK : run.frozen > 0 ? CHILL : FOE), turn: m.turn, run: m.run, bite: m.lunge > 0 ? 0.2 : 0.6 + Math.sin(m.t * 5) * 0.4 } };
}
const LINKS = [9.5, 18, 26, 33.5];
const links = (m, f) => LINKS.forEach((d, i) => { const n = LINKS.length - i, a = m.trail[Math.round(LINKS[n - 1])] || m.trail.at(-1), b = m.trail[Math.round(LINKS[n - 1]) - 4] || m.trail[0]; f(a[0], a[1] + 4, Math.atan2(b[1] - a[1], b[0] - a[0]), n); });
function castMon(g, m, q) {
  if (m.k === BOSS) links(m, (x, y, a, n) => { g.save(); g.translate(x, y); g.scale(q.k, q.k); castBug(g, 'link', { turn: a, run: m.run + n * 0.3 }, DIM); g.restore(); });
  g.save(); g.translate(q.x, q.y); g.scale(q.k, q.k); castBug(g, q.id, q.s, DIM, q.up); g.restore();
}
function drawMon(g, m, q) {
  if (m.k === BOSS) links(m, (x, y, a, n) => { g.save(); g.translate(x, y); g.scale(q.k, q.k); drawBug(g, 'link', { ...q.s, turn: a, run: m.run + n * 0.3 }); g.restore(); });
  g.save(); g.translate(q.x, q.y - q.up); g.scale(q.k, q.k); drawBug(g, q.id, q.s); g.restore();
  /* 얼음덩이 */
  if (run.frozen > 0) {
    const r = m.k.size + 5, y = q.y - q.up * 0.6;
    g.globalAlpha = 0.5; cut(g, [-r, r * 0.5, -r * 0.94, -r * 0.7, -r * 0.3, -r * 1.12, r * 0.6, -r, r, -r * 0.42, r * 0.94, r * 0.6, r * 0.2, r * 0.86, -r * 0.6, r * 0.8], '#bfeaf6', q.x, y);
    g.globalAlpha = 0.85; cut(g, [-r * 0.94, -r * 0.7, -r * 0.3, -r * 1.12, r * 0.6, -r, 0, -r * 0.62], '#f2fdff', q.x, y); g.globalAlpha = 1;
    cut(g, nick(-r * 0.7, r * 0.2, -r * 0.5, -r * 0.44, 1.6), '#f2fdff', q.x, y);
  }
}
/* 스킬이 닿는 칸들 */
function zone(g, [c0, r0, c1, r1], col, alpha) {
  g.beginPath();
  for (let r = Math.max(1, r0); r <= Math.min(H - 2, r1); r++) for (let c = Math.max(1, c0); c <= Math.min(W - 2, c1); c++) cellPath(g, c, r);
  g.globalAlpha = alpha; g.fillStyle = col; g.fill(); g.globalAlpha = 1;
}
function drawShot(g, s) {
  if (s.fall !== undefined) {
    if (s.fall > 0.18) return;
    const x = s.m.x + s.dx, y = s.m.y + 2, z = s.fall * 430;
    cut(g, blob(x, y, 2.6, 6, 0.2, 0.5), DIM); cut(g, blob(x, y - z, 3.2, 7, s.dx), run.th.face); cut(g, blob(x - 0.7, y - z - 0.9, 2, 6, s.dx), run.th.edge);
    return;
  }
  g.save(); g.translate(s.x, s.y);
  if (s.id === 'mage') { g.rotate(s.a || 0); for (const [y, l] of [[-2.4, 7], [0, 10], [2.6, 6]]) cut(g, nick(l * 0.4, y, -l, y * 1.4, 1.6), PAPER); }
  else if (s.id === 'clock') for (let n = 0; n < 3; n++) cut(g, blob(-Math.cos(s.a || 0) * n * 3, -Math.sin(s.a || 0) * n * 3 + (n % 2 ? 1.2 : -0.8), 1.9 - n * 0.4, 5), GOLD);
  else if (s.id === 'healer') { cut(g, [-2.6, 1, -1.6, -1.8, 0.4, -5, 2.2, -1.4, 2.6, 1.2, 0.8, 3, -1.4, 2.8], TEA[1]); cut(g, [-2.6, 1, -1.6, -1.8, 0.4, -5, 0.6, 0.6, -0.6, 2.2], TEA[0]); }
  else { cut(g, blob(0, 0, 2.7, 7), run.th.face); cut(g, blob(-0.6, -0.7, 1.7, 6), run.th.edge); }
  g.restore();
}
function drawRing(g, r) {
  if (r.t < 0) return;
  const q = ease(r.t);
  if (r.burst) {
    /* 폭발: 뾰족한 덩어리 셋이 차례로 커졌다 사라진다 */
    [[1, '#17191c'], [0.8, '#e06c1e'], [0.55, GOLD], [0.3, PAPER]].forEach(([k, col], n) => {
      const R = r.r * k * (0.45 + q * 0.75) * (r.t > 0.55 ? 1 - (r.t - 0.55) * 1.9 : 1), p = [];
      if (R <= 0) return;
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + n * 0.3, l = R * (i % 2 ? 0.62 : 1) * WOB[(i * 5 + n) % 12]; p.push(Math.cos(a) * l, Math.sin(a) * l * 0.86); }
      cut(g, p, col, r.x, r.y);
    });
    return;
  }
  const R = 5 + r.r * q, w = 1 + 5 * (1 - r.t), a = blob(0, 0, R, 14, 0.2, SQUASH), b = blob(0, 0, Math.max(0.1, R - w), 14, 0.2, SQUASH), back = [];
  for (let i = b.length - 2; i >= 0; i -= 2) back.push(b[i], b[i + 1]);
  shapes(g, [a, back], r.x, r.y + 4); g.fillStyle = r.col; g.fill();
}
/* 광산을 가로지르는 띠. 층 이름과 결과를 알린다 */
function drawBand(g, big, sub, q, y = H * T / 2) {
  const l = -ox - 2, r = vw - ox + 2, h = sub ? 21 : 15, slide = (1 - ease(q * 4)) * -vw;
  g.save(); g.translate(slide, 0);
  cut(g, block(l, y - h, r, y + h + 3), run.th.face); cut(g, block(l, y - h, r, y + h), run.th.rock); cut(g, block(l, y - h, r, y - h + 1.2), run.th.edge);
  carve(g, big, W * T / 2, sub ? y - 6 : y, 17, PAPER, run.th.face);
  if (sub) { g.font = '800 8.6px Yeonjang,sans-serif'; g.fillStyle = PAPER; g.fillText(sub, W * T / 2, y + 10.5); }
  g.restore();
}

function drawRun() {
  const g = vg, k = unit * dpr, th = run.th, hit = run.shake > 0 && !calm, jx = hit ? rnd(-1, 1) : 0, jy = hit ? rnd(-1, 1) : 0;
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (hit) { g.fillStyle = th.rock; g.fillRect(0, 0, mapCv.width, mapCv.height); }
  g.drawImage(run.map, Math.round(jx * k), Math.round(jy * k));
  g.setTransform(k, 0, 0, k, (ox + jx) * k, (oy + jy) * k);

  for (const t of run.trips) if (t.area && (t.kind === 'bore' ? !t.back : t.t < FUSE)) zone(g, t.area, t.u.skin.col, 0.42);
  const worn = [];
  for (let i = 0; i < N; i++) {
    if (hurtOre(i % W, i / W | 0)) worn.push([i % W, i / W | 0]);
    else if (run.kind[i] === ROCK && run.hp[i] < run.max[i]) drawCrack(g, i % W, i / W | 0, 1 - run.hp[i] / run.max[i], th.face);
  }
  if (worn.length) drawOres(g, worn, false);
  /* 곧 몬스터가 나올 구멍에 붉은 눈이 뜬다 */
  if (run.door >= 0 && !run.end) {
    const p = midOf(run.door), q = ease(1.2 - run.nextAt);
    for (const [x, y, r] of [[-2.2, 0, 1.5], [2, -0.3, 1.5], [0, 1.9, 1]]) cut(g, blob(p.x + x, p.y + 4.2 + y, r * q, 6), RED);
  }
  for (const r of run.rings) if (!r.burst) drawRing(g, r);

  /* 그림자를 모두 깐 다음, 뒤에 있는 것부터 세운다 */
  const cast = [...run.heroes.filter(showing).map(u => ({ u, y: u.down ? -99 : u.y, p: poseOf(u) })), ...run.mon.map(m => ({ m, y: m.fly ? m.y + 60 : m.y, p: stateOf(m) }))].sort((a, b) => a.y + a.p.up * 9 - b.y - b.p.up * 9);
  const put1 = c => c.u ? drawHero(g, c.u, c.p) : drawMon(g, c.m, c.p);
  for (const c of cast) c.u ? castHero(g, c.u, c.p) : castMon(g, c.m, c.p);
  for (const c of cast) put1(c);
  for (const s of run.shots) drawShot(g, s);
  for (const r of run.rings) if (r.burst) drawRing(g, r);
  for (const b of run.bits) {
    const s = b.s, c = Math.cos(b.a) * s, d = Math.sin(b.a) * s;
    cut(g, [c * 1.3, d * 1.3, -d, c, -c, -d, d * 0.8, -c * 0.8], b.col, b.x, b.y + 4 - b.z);
  }
  /* 부채가 일으킨 바람 */
  if (run.gust > 0) for (let n = 0; n < 16; n++) {
    const q = (0.7 - run.gust) / 0.7, x = -ox - 60 + ((spot(n, 1) * 0.5 + q * 1.3) * (vw + 90)), y = 14 + spot(n, 2) * (H - 2) * T, l = 16 + spot(n, 3) * 26;
    cut(g, nick(x, y, x - l, y + 3, 1.8 + spot(n, 4) * 1.6), n % 3 ? PAPER : '#a9e2f2');
  }

  /* 연장의 체력은 아래 카드에 있으니 굴에서는 위험할 때만 보여 준다. 스킬이 막 준비된 연장 위에는 잠깐 도깨비불이 뜬다 */
  const bars = [];
  if (!run.end) for (const c of [...cast].reverse()) {
    if (c.u) {
      const u = c.u, low = u.hp < u.max * 0.35, y = c.p.y - c.p.up + TOOLS[u.id].top * CFG.size.tool - 6;
      if (u.down || u.trip) continue;
      if (low) rack(bars, u.x, y, 15, u.hp / u.max, !calm && u.t % 0.5 < 0.2 ? RED : PAPER);
      if (u.glow > 0) drawFire(g, u.x, Math.max(roof + 11, y - (low ? 2 : -2)), Math.min(0.62, (1.4 - u.glow) * 5, u.glow * 3), calm ? 0 : u.t);
    } else if (c.m.rise <= 0 && (c.m.k === BOSS || c.m.hp < c.m.max)) rack(bars, c.m.x, c.p.y - c.p.up - c.m.k.size - (c.m.k === BOSS ? 12 : 9), c.m.k === BOSS ? 34 : 15, c.m.hp / c.m.max, RED);
  }
  for (const b of bars) bar(g, b);
  for (const n of run.notes) plate(g, n.str, n.x, n.y - 27 - ease(n.t * 5) * 4, 7);

  /* 스킬을 쓰는 순간: 굴을 어둡게 하고 쓴 연장과 스킬이 닿는 것만 다시 그린다 */
  if (run.focus) {
    const o = run.focus, q = Math.min(1, (CFG.focus - o.t) / 0.05, o.t / 0.08), u = o.u, lit = new Set([u, ...o.lit.map(s => s.on)]);
    g.globalAlpha = 0.86 * Math.max(0, q); g.fillStyle = INK; g.fillRect(-ox - 9, -oy - 9, vw + 18, vh + 18); g.globalAlpha = 1;
    for (const s of o.lit) {
      const cells = [];
      if (s.area) { zone(g, s.area, u.skin.col, 0.5); for (let r = s.area[1]; r <= s.area[3]; r++) for (let c = s.area[0]; c <= s.area[2]; c++) if (at(c, r) === ORE) cells.push([c, r]); }
      if (s.i !== undefined && run.kind[s.i] === ORE) cells.push([s.i % W, s.i / W | 0]);
      if (cells.length) drawOres(g, cells, true);
    }
    for (const c of cast) if (lit.has(c.u || c.m)) put1(c);
    /* 튀어나오는 소리. 화면 밖으로 나가지 않게 붙잡는다 */
    const px = 19, str = u.h.shout; g.font = `800 ${px}px Yeonjang,sans-serif`;
    const w = g.measureText(str).width / 2 + 4, x = clamp(u.x, w - ox, vw - ox - w), y = u.y - 40 < roof + 12 ? u.y + 26 : u.y - 40, z = 1 + (1 - ease((CFG.focus - o.t) / 0.1)) * 0.7;
    g.save(); g.translate(x, y); g.rotate(-0.07); g.scale(z, z); carve(g, str, 0, 0, px, PAPER, u.skin.col); g.restore();
  }
  /* 누른 카드에서 그 연장으로 날아가는 도깨비불 */
  if (run.beam) {
    const b = run.beam, q = b.t / 0.17, y = b.u.y - 12;
    if (q < 1) for (let n = 4; n >= 0; n--) { const p = Math.max(0, q - n * 0.07); drawFire(g, b.x + (b.u.x - b.x) * p, b.y + (y - b.y) * p, 1.5 - n * 0.25, b.t + n); }
    else drawRing(g, { x: b.u.x, y: b.u.y - 2, r: 16, col: FIRE, t: Math.min(0.99, (q - 1) / 0.8) });
  }
  for (const n of run.loot) {
    const to = bag[n.to], q = n.t * n.t, x = n.x + (to.x - n.x) * q, y = n.y + (to.y - n.y) * q - Math.sin(n.t * Math.PI) * 16;
    /* 숫자를 가리지 않게 날아가며 작아진다 */
    g.save(); g.translate(x, y); g.scale(0.72 - q * 0.27, 0.72 - q * 0.27);
    if (n.foe) drawBug(g, n.id, { ...FOE, turn: n.t * 5, run: 0 }); else drawGem(g, n.id);
    g.restore();
  }
  if (run.band) drawBand(g, run.band.big, '', Math.min(1.3 - run.band.t, run.band.t), 24);
  if (run.end && !run.end.win && run.time <= 0) {
    const q = ease((1.9 - run.end.t) / 0.7), l = -ox - 60;
    g.globalAlpha = 0.34 * q; for (const [a, w] of [[0.02, 0.3], [0.46, 0.2], [0.78, 0.34]]) cut(g, [l + a * vw, -oy - 4, l + (a + w) * vw, -oy - 4, l + (a + w) * vw + 90, vh - oy + 4, l + a * vw + 90, vh - oy + 4], th.glow);
    g.globalAlpha = 1;
  }
  if (run.end && run.end.t < 1.75) drawBand(g, run.end.why, '', 1.75 - run.end.t);
  if (run.intro < 1) {
    /* 바위 문이 갈라지며 굴이 열린다 */
    const q = ease((run.intro - 0.08) / 0.34), m = H * T / 2, y = q * (vh / 2 + 24), l = -ox - 2, r = vw - ox + 2, w = r - l, up = [], lo = [];
    for (let i = 0; i <= 8; i++) { const x = l + w * i / 8, z = (i % 2 ? 7 : -7) + (spot(i, 5) - 0.5) * 6; up.push(x, m + z - y); lo.unshift(x, m + z + y); }
    if (q < 1) {
      cut(g, [l, -oy - 40, r, -oy - 40, ...up.reduceRight((a, _, i) => i % 2 ? a : [...a, up[i], up[i + 1] + 5], [])], th.edge);
      cut(g, [l, -oy - 40, r, -oy - 40, ...up.reduceRight((a, _, i) => i % 2 ? a : [...a, up[i], up[i + 1] + 3.4], [])], th.face);
      cut(g, [l, vh - oy + 40, ...lo.reduceRight((a, _, i) => i % 2 ? a : [...a, lo[i], lo[i + 1]], []), r, vh - oy + 40], th.edge);
      cut(g, [l, vh - oy + 40, ...lo.reduceRight((a, _, i) => i % 2 ? a : [...a, lo[i], lo[i + 1] + 1.6], []), r, vh - oy + 40], th.rock);
    }
    drawBand(g, `지하 ${run.floor}층`, run.boss ? `${BOSS.name}가 나온다` : `광물 ${run.need.ore}개, 몬스터 ${run.need.mon}마리`, Math.min(run.intro, (1 - run.intro) * 1.6));
  }
}

/* ================= 위쪽 숫자와 카드 ================= */
const shown = {};
const put = (id, v, f) => { if (shown[id] !== v) { shown[id] = v; f(v); } };
const say = (...a) => { $('say').textContent = a.join(', '); };
/* 날아온 광물이나 몬스터가 닿으면 그 숫자가 튄다 */
const bump = k => { if (!calm) $('g-' + k).animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], 200); };
function hud() {
  put('sec', Math.ceil(run.time), v => $('sec').textContent = v);
  put('bar', Math.round(clamp(run.time / CFG.time, 0, 1) * 200) / 200, v => $('gauge').firstElementChild.style.transform = `scaleX(${v})`);
  const hot = run.time < CFG.warn && !run.end?.win;
  put('hot', hot ? 'hot' : '', v => $('play').className = v);
  put('cock', run.nap > 0 ? 0 : run.time <= 0 ? 2 : hot ? 1 : 0, v => $('cock').src = cockPic(v));
  for (const k of ['ore', 'mon']) {
    const n = run.need[k] - Math.min(run.need[k], run.got[k] - run.loot.filter(l => l.to === k).length);
    put('g' + k, n, v => { $('g-' + k).lastElementChild.innerHTML = v ? v : small('check', 26, INK); });
  }
  for (const u of run.heroes) {
    const el = $('hand-' + u.id), state = u.down ? 'dead' : u.cool > 0 ? 'wait' : 'ready';
    put('s' + u.id, state + (u.hp < u.max * 0.35 ? ' low' : ''), v => { el.className = `card ${u.h.role} ${v}`; });
    put('h' + u.id, Math.round(u.hp / u.max * 40) / 40, v => el.querySelector('.hp i').style.transform = `scaleX(${v})`);
    put('v' + u.id, Math.round((1 - u.cool / u.h.cool) * 50) / 50, v => el.querySelector('.full').style.transform = `scaleY(${v})`);
    put('n' + u.id, u.down ? '쓰러짐' : u.cool > 0 ? Math.ceil(u.cool) : '', v => el.querySelector('.left').textContent = v);
  }
}

/* ================= 조작 ================= */
let paused = false;
$('play').addEventListener('contextmenu', e => e.preventDefault());
/* 두 손가락으로 연달아 눌러도 되게 pointerdown으로 받는다 */
const tapHand = e => {
  const b = e.target.closest('[data-id]');
  wake();
  if (b && !paused && mode === 'play') use(b.dataset.id);
};
$('hand').addEventListener('pointerdown', tapHand);
$('hand').addEventListener('click', e => { if (!e.detail) tapHand(e); });
/* 광산에서 연장을 바로 눌러도 된다. 스킬이 준비된 연장 가운데 가장 가까운 쪽이 쓴다 */
mapCv.addEventListener('pointerdown', e => {
  wake();
  if (paused || !run || run.end) return;
  const box = mapCv.getBoundingClientRect(), x = (e.clientX - box.left) / unit - ox, y = (e.clientY - box.top) / unit - oy;
  let best = null, near = 16;
  for (const u of run.heroes) { const d = Math.hypot(u.x - x, u.y - 5 - y); if (!u.down && u.away <= 0 && u.cool <= 0 && d < near) { near = d; best = u; } }
  if (best) use(best.id);
});
addEventListener('keydown', e => {
  if (mode === 'lobby' && e.code === 'Escape') resume();
  if (mode !== 'play') return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!run.end) paused ? resume() : pause(); return; }
  if (paused || e.repeat || !/^Digit[1-9]$/.test(e.code)) return;
  wake();
  use(save.deck[e.code[5] - 1]);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !paused && !run.end) pause(); });

/* ================= 시작과 끝 ================= */
function start() {
  wake();
  swap = null;
  mode = 'play'; paused = false;
  dress(save.floor);
  $('lobby').hidden = true; $('play').hidden = false; $('panel').hidden = true; $('sheet').innerHTML = '';
  $('hand').innerHTML = save.deck.map(id => {
    const h = heroOf(id);
    return `<button class="card ${h.role}" id="hand-${id}" data-id="${id}" aria-label="${h.name}, ${h.skill} 쓰기"><i class="full"></i>${toolPic(id, 150, 100, 'off', 'off')}${toolPic(id, 150, 100, 'on', 'on')}<span class="left"></span><span class="hp"><i></i></span><span class="name">${h.skill}</span></button>`;
  }).join('');
  for (const k in shown) delete shown[k];
  run = null;
  fit();
  newRun(save.floor);
  hud();
  if (save.know < KNOW) guide('시작하기');
}
/* 보는 법. 처음 한 번은 시작하기 전에 멈춘 채로 보여 주고, 그 뒤로는 아래 메뉴에서 다시 볼 수 있다 */
function guide(go) {
  paused = true;
  const role = Object.keys(ROLES).map(k => `<span class="role ${k}">${ROLES[k].name}</span>`).join('');
  sheet(`<h2>보는 법</h2>
    <ul class="how"><li>${toolPic(save.deck[0] || sel, 84, 74)}<span>연장은 역할대로 알아서 움직인다. 몸 색이 역할이다.<span class="chips">${role}</span></span></li>
    <li>${pic('demo', 82, 88, g => { g.scale(1.5, 1.5); g.fillStyle = look.face; g.fillRect(0, 0, 26, 56); g.fillStyle = look.floor; g.fillRect(29, 0, 25, 56); g.fillStyle = look.lamp; g.fillRect(29, 0, 25, 3); for (const x of [0, 29]) { g.fillStyle = ROLES.dig.color; g.fillRect(x, 44, 26, 12); } g.translate(13, 38); g.scale(0.9, 0.9); drawTool(g, 'miner', { ...inks(mix(ROLES.dig.color, look.face, 0.42), look), lid: 1 }); g.translate(32, 0); drawTool(g, 'miner', { ...inks(ROLES.dig.color, look), look: [0.5, 0] }); })}<span>아래 카드가 밝아지면 눌러서 스킬을 쓴다.</span></li>
    <li><img src="${cockPic(2)}" width="74" height="74" alt=""><span>${CFG.time}초가 지나면 닭이 운다. 그 전에 위쪽의 광물과 몬스터 수를 모두 채워라.</span></li></ul>
    <div class="act"><button class="stone btn" data-do="ready">${go}</button></div>`, '[data-do=ready]');
}
function sheet(html, first) {
  $('sheet').innerHTML = html;
  $('panel').hidden = false;
  $('sheet').querySelector(first).focus({ preventScroll: true });
}
const need = () => [['ore', '광물', '개'], ['mon', '몬스터', '마리']].filter(([k]) => run.got[k] < run.need[k]).map(([k, n, u]) => `${n} ${run.need[k] - run.got[k]}${u}`).join(', ');
const crew = () => `<div class="crew">${run.heroes.map(u => `<div class="stone ${u.down ? 'off' : ''}">${toolPic(u.id, 150, 100, u.down ? 'down' : 'on')}<span>${u.down ? '쓰러짐' : `${Math.ceil(u.hp / u.max * 100)}%`}</span></div>`).join('')}</div>`;
/* 번 것: 광물과 몬스터 수, 그 아래에 엽전 */
function rows(prize) {
  const one = (pic, name, n) => `<li aria-label="${name}">${pic}${n}</li>`, a = ORES.filter(o => run.ore[o.id]).map(o => one(small(o.id, 34), `${o.name} ${run.ore[o.id]}개`, run.ore[o.id]));
  if (run.kills) a.push(one(small('spider', 40), `몬스터 ${run.kills}마리`, run.kills));
  return `<ul class="got">${a.join('') || '<li class="none">아직 빈손이다.</li>'}</ul>
    <div class="sum">${prize ? `<div class="more">처음 깬 상금 <span>${prize}냥</span></div>` : ''}<div>모두 <span>${small('coin', 28)}${run.gold + prize}냥</span></div></div>`;
}
function pause() {
  paused = true;
  sheet(`<h2>잠시 멈췄다</h2><p>${need()}가 남았다.</p>${crew()}${rows(0)}
    <div class="act"><button class="stone btn" data-do="resume">계속하기</button><button class="stone btn sub" data-do="quit">번 것만 챙겨서 나가기</button></div>`, '[data-do=resume]');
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
  /* 졌을 때는 무엇이 모자랐는지 알려 준다 */
  const tip = run.heroes.every(u => u.down) ? '막기나 돕기 연장을 넣거나 강화해라.'
    : short / run.need.ore > left / run.need.mon ? '캐기 연장을 넣거나 강화해라.' : '싸우기 연장을 넣거나 강화해라.';
  sheet(`<h2>${win ? `지하 ${run.floor}층을 깼다` : why}</h2><p>${win ? `${Math.ceil(run.time)}초를 남기고 다 채웠다.` : `${lack}가 남았다. ${tip}`}</p>${crew()}${rows(prize)}
    <div class="act pair"><button class="stone dark side" data-do="box">${small('box', 34, PAPER)}연장통</button><button class="stone btn" data-do="again">${win ? `지하 ${save.floor}층으로` : '다시 도전'}</button></div>`, '[data-do=again]');
}
function home(to = 'home') {
  mode = 'lobby'; tab = to; paused = false; run = null;
  $('panel').hidden = true; $('play').hidden = true; $('lobby').hidden = false;
  lobby(); fit();
}
$('sheet').addEventListener('click', e => {
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (what === 'resume') resume();
  if (what === 'ready') { save.know = KNOW; keep(); wake(); resume(); }
  if (what === 'quit') { run.end = { win: false, why: '광산에서 나왔다', t: 0 }; finish(); }
  if (what === 'again') start();
  if (what === 'box') home('box');
});
$('enter').addEventListener('click', start);
$('stop').addEventListener('click', () => { if (!run.end && !paused) pause(); });
$('mute').addEventListener('click', () => { save.mute = !save.mute; keep(); $('mute').innerHTML = small(save.mute ? 'still' : 'loud', 26, PAPER); wake(); play('card'); });

let last = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (mode === 'play' && run) {
    if (!paused) { step(dt); if (run) hud(); }
    if (run) drawRun();
  } else if (mode === 'lobby') scene(t / 1000);
  requestAnimationFrame(loop);
}
const boot = data => {
  if (data?.save) save = tidy(data.save);
  root.setProperty('--ink', INK); root.setProperty('--paper', PAPER); root.setProperty('--red', RED); root.setProperty('--gold', GOLD);
  lobby(); fit();
  new ResizeObserver(fit).observe($('app'));
  document.fonts?.ready.then(fit);
  requestAnimationFrame(loop);
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ save }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);

/* 시험용: 콘솔에서 MINE.run.time = 999 처럼 쓴다 */
window.MINE = { get run() { return run; }, get save() { return save; }, step, use, start, home, lobby, newRun, drawRun, hud, W, H, T };
}
