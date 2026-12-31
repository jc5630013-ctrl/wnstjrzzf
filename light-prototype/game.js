/* 빛 피하기 광산 본체. 숫자와 지도는 config.js, 그림은 art.js, 효과음은 sound.js, 배경음악은 band.js에 있다.
   차례: 도구, 저장, 굴 색과 작은 그림, 첫 화면과 연장통, 밤과 층, 새벽빛, 길 찾기, 캐기, 밤벌레, 연장, 스킬, 한 밤 진행,
         화면 맞추기, 그리기, 위쪽 판과 카드, 마우스와 자판과 손가락, 시작과 끝, 움직이는 그림 */
'use strict';
{
/* ================= 도구 ================= */
const $ = id => document.getElementById(id);
const T = 16, FLOOR = 0, ROCK = 1, ORE = 2, BED = 3, KEG = 4;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* 넓은 화면(컴퓨터)에서는 카드를 왼쪽에 세우고 굴을 가로로 쓴다. 긴 화면(휴대전화)에서는 카드를 아래에 깔고 굴을 세로로 눕혀 쓴다. index.html의 @media와 같은 조건이다 */
const FLAT = matchMedia('(min-width:600px) and (min-aspect-ratio:11/10)');
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pickOne = a => a[Math.floor(Math.random() * a.length)];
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
const formOf = lv => CFG.forms.filter(n => lv >= n).length;   // 겉모습. 0에서 3까지
const skillVal = (h, lv) => Math.round((h.val[0] + h.val[1] * (lv - 1)) * 100) / 100;
const ease = q => q <= 0 ? 0 : q >= 1 ? 1 : 1 - (1 - q) ** 3;
const play = (...a) => { if (!run?.toy) SOUND.play(...a); };
const wake = SOUND.wake;

/* ================= 저장 ================= */
const KEY = 'dodge-light-mine', KNOW = 1;   // KNOW는 처음 하는 사람에게 보여 주는 안내를 몇 번째 판까지 보았는지. 하는 법이 바뀌면 1을 더한다
const MOST = CFG.deck.size + CFG.deck.price.length;   // 데려갈 수 있는 가장 많은 수
/* 시작할 수 있는 층. 가 본 굴의 첫 층들이다 */
const gates = top => CAVES.map(c => c.from).filter(f => f === 1 || f <= top);
const fresh = () => ({
  v: 1, gold: 0, lv: Object.fromEntries(HEROES.filter(h => !h.price).map(h => [h.id, 1])),
  deck: [...CFG.deck.start], slots: CFG.deck.size, top: 0, floor: 1, mute: false, hush: false, runs: 0, pending: 0, know: 0, met: 0, space: 0,
});
/* 저장한 것이 이상해도 게임은 열려야 한다 */
const tidy = s => {
  const f = fresh(), n = (v, a = 0, b = 1e9) => clamp(Math.floor(+v) || 0, a, b);
  if (!s || typeof s !== 'object' || s.v !== 1) return f;
  const o = { ...f }, lv = Object(s.lv);
  for (const h of HEROES) if (h.id in lv && (+lv[h.id] > 0)) o.lv[h.id] = n(lv[h.id], 1, CFG.maxLv);
  for (const k of ['gold', 'top', 'runs', 'know', 'met', 'space']) o[k] = n(s[k]);
  o.mute = !!s.mute; o.hush = !!s.hush; o.slots = n(s.slots, CFG.deck.size, MOST);
  o.deck = [...new Set([...(Array.isArray(s.deck) ? s.deck : []), ...CFG.deck.start, ...HEROES.map(h => h.id)])].filter(id => heroOf(id) && o.lv[id]).slice(0, o.slots);
  o.floor = gates(o.top).filter(g => g <= n(s.floor, 1)).at(-1) || 1;
  o.gold += n(s.pending);   // 판 도중에 창을 닫았으면 그때까지 번 엽전을 돌려준다
  return o;
};
let save = tidy((() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })());
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장이 막힌 브라우저 */ } };

/* ================= 굴 색과 작은 그림 ================= */
for (const c of CAVES) { c.mark = mix(c.rock, c.edge, 0.22); c.lamp = mix(c.floor, c.glow, 0.55); c.night = dusk(c); }
const caveOf = f => [...CAVES].reverse().find(c => f >= c.from) || CAVES[0];
const DIM = 'rgba(8,12,24,.34)';   // 연장이 땅에 드리우는 그림자
let look = CAVES[0];               // 지금 화면의 굴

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
/* 연장 그림. how: on 깨어 있다, off 자고 있다, shut 아직 데려오지 않았다, down 빛에 잡혀 그냥 연장이 되었다 */
const toolPic = (id, w = 150, h = 100, how = 'on', cls = '', form = formOf(save.lv[id] || 1), wide = 999) => pic('tool' + id + how + form + wide, w, h, g => {
  const big = h > 50, [l, , r] = roomOf(id, form), up = headOf(id, form), k = big ? Math.min(h / Math.max(32.4, 8 - up), wide / (r - l + 2)) : Math.min(h / Math.max(27, 1.5 - up), w / (r - l + 1)), col = colorOf(id);
  g.translate(w / 2 - (l + r) / 2 * k, h - (big ? 6.4 : 0.8) * k); g.scale(k, k);
  if (how === 'shut') { shapes(g, bodyOf(id, { form })[0]); g.fillStyle = look.face; g.fill(); return; }
  if (big) castTool(g, id, { form }, DIM);
  drawTool(g, id, { ...inks(col, look, look.face, how === 'on' ? 0 : 0.42), form, look: [0.6, 0.06], lid: how === 'off' ? 1 : 0, still: how === 'down' });
}).replace('<img', `<img class="${cls}"`);
const form2wide = lv => formOf(lv) > 1 ? 86 : 999;   // 다 자란 연장은 넓어서 작은 칸에서는 조금 줄여 그린다
/* 스킬 카드 그림. how: on 쓸 수 있다, off 자고 있다, dead 빛에 잡혔다 */
const cardPic = (id, how, form = formOf(save.lv[id] || 1)) => pic('card' + id + how + form, 132, 126, g => {
  const a = ACTS[id], col = colorOf(id), on = how === 'on', s = { ...inks(col, look, look.face, on ? 0 : 0.5), form, look: [0.7, 0], lid: how === 'off' ? 1 : 0, slant: on ? 0.3 : 0, still: how === 'dead' };
  g.scale(3, 3); g.translate(22, 34);
  if (on) a.back?.(g, s);
  g.save(); g.translate(on ? a.dx : 0, how === 'dead' ? -4 : 0); g.rotate(how === 'dead' ? 1.42 : on ? a.tilt : 0); if (how === 'dead') g.translate(3, 11);
  drawTool(g, id, s); g.restore();
  if (on) a.front(g, s);
}).replace('<img', `<img class="${how}"`);
/* 가운데가 (0,0)이고 -10~10 크기인 작은 그림 */
const SMALL = { coin: drawCoin, mouse: drawMouse, finger: g => { g.scale(0.78, 0.78); g.lineWidth = 3; g.strokeStyle = INK; trace(g, HAND, -2.4, -11); g.stroke(); drawHand(g, -2.4, -11, 1); } };
for (const id in GEMS) SMALL[id] = g => { g.scale(1.2, 1.2); drawGem(g, id); };
const small = (name, w, col = INK) => pic('small' + name + col, w, w, g => {
  g.translate(w / 2, w / 2); g.scale(w / 21, w / 21);
  SMALL[name] ? SMALL[name](g) : ICONS[name].forEach(p => cut(g, p, col));
});
const srcOf = html => html.match(/src="([^"]+)/)[1];
const cockPic = wakeful => srcOf(pic('cock' + wakeful, 48, 48, g => { g.translate(24, 45); g.scale(1.68, 1.68); drawCock(g, wakeful, PAPER, mix(PAPER, look.face, 0.35)); }));

/* 음악과 효과음 단추. 첫 화면 위쪽과 멈춤 창에 있다 */
const earPic = { tune: w => small(save.hush ? 'hush' : 'tune', w, PAPER), mute: w => small(save.mute ? 'still' : 'loud', w, PAPER) };
const ears = () => { for (const k in earPic) for (const el of document.querySelectorAll(`#${k}, [data-do=${k}]`)) { el.innerHTML = earPic[k](el.id ? 26 : 32); el.setAttribute('aria-pressed', !(k === 'tune' ? save.hush : save.mute)); } };
function ear(k) {
  if (k === 'tune') MUSIC.mute = save.hush = !save.hush; else SOUND.mute = save.mute = !save.mute;
  keep(); ears(); wake(); play('card');
}
/* 층에 맞는 굴 색을 화면 전체에 입힌다 */
const root = document.documentElement.style;
function dress(f) {
  look = caveOf(f);
  for (const k of ['rock', 'mark', 'edge', 'face', 'floor', 'lamp', 'shade']) root.setProperty('--' + k, look[k]);
  for (const k in ROLES) {
    const c = ROLES[k].color;
    root.setProperty('--' + k, c); root.setProperty(`--${k}-l`, mix(c, look.glow, 0.42)); root.setProperty(`--${k}-d`, mix(c, look.face, 0.5));
  }
  for (const el of document.querySelectorAll('[data-pic]')) el.src = srcOf(small(el.dataset.pic, +el.getAttribute('width'), el.dataset.col || PAPER));
  ears();
}

/* ================= 첫 화면과 연장통 =================
   넓은 화면에서는 왼쪽에 굴, 오른쪽에 연장통이 함께 보인다. 긴 화면에서는 아래 메뉴 줄로 오간다 */
let mode = 'lobby', tab = 'home', sel = save.deck[0];
const shows = k => FLAT.matches || tab === k;   // 첫 화면의 이 칸이 지금 보이는가
/* 연장마다 보여 주는 막대 셋. 그림, 값, 읽어 주는 이름 */
const STATS = [['pick', 'mine', '캐는 힘'], ['foot', 'speed', '걷는 속도'], ['sun', 'stand', '빛 속에서 버티기']];
const BEST = Object.fromEntries(STATS.map(([, k]) => [k, Math.max(...HEROES.map(h => h[k]))]));
/* 아래 메뉴 줄. 이름, 그림, 글자 */
const TABS = [['box', 'box', '연장통'], ['home', 'mine', '광산'], ['help', 'help', '하는 법']];
const textOf = (h, lv) => h.text(Math.round(skillVal(h, lv || 1) * 10) / 10);   // 스킬 설명. 숫자는 소수 첫째 자리까지만 보인다
const labelOf = (h, lv) => `${h.name}, ${ROLES[h.role].name}, ${lv ? `${lv}단계` : `${h.price}냥`}, ${textOf(h, lv)}`;
/* 시작하는 굴의 작은 그림. 아직 못 가 본 굴은 캄캄하다 */
const gatePic = (c, n, open) => pic('gate' + n + open, 132, 78, g => {
  const th = open ? c : c.night, box = [0, 1, 88, 52], id = ORES[n % ORES.length].id;
  g.scale(1.5, 1.5); g.translate(0, -1);
  drawCave(g, 6, 4, (x, y) => (y === 1 && x > 0 && x < 5) || (y === 2 && x > 0) || (y === 3 && x > 0 && x < 5), th, box);
  const veins = [[1, 0], [2, 0], [3, 0], [0, 1], [5, 1]]; drawVeins(g, veins, (x, y) => veins.some(v => v[0] === x && v[1] === y) ? id : '', th, { face: (x, y) => !y });
  if (!open) { g.fillStyle = 'rgba(7,11,22,.62)'; g.fillRect(...box); }
});
function lobby() {
  dress(save.floor);
  $('gold').textContent = save.gold;
  $('home').hidden = $('go').hidden = !shows('home'); $('box').hidden = !shows('box');
  $('bar').innerHTML = TABS.map(([k, p, name]) => `<button data-tab="${k}" ${k === tab ? 'class="now" aria-current="page"' : ''}>${small(p, 36, k === tab ? GOLD : PAPER)}${name}</button>`).join('');
  const open = gates(save.top);
  if (shows('home')) $('gates').innerHTML = CAVES.map((c, n) => {
    const ok = open.includes(c.from), best = save.top && caveOf(save.top) === c;
    return `<button class="gate ${c.from === save.floor ? 'now' : ''}" data-floor="${c.from}" ${ok ? '' : 'disabled'} aria-label="지하 ${c.from}층부터${ok ? '' : ', 아직 못 간다'}${best ? `, 가장 깊이 간 곳 ${save.top}층` : ''}">${gatePic(c, n, ok)}${ok ? `<b>${c.from}</b>` : `<span class="shut">${small('lock', 24, PAPER)}</span>`}${best ? `<span class="best">${small('flag', 16, PAPER)}${save.top}</span>` : ''}</button>`;
  }).join('');
  if (!shows('box')) return;
  const swap = save.lv[sel] && !save.deck.includes(sel);
  $('deck').className = swap ? 'swap' : '';
  const seat = CFG.deck.price[save.slots - CFG.deck.size];
  $('deck').style.setProperty('--n', save.deck.length + (seat ? 1 : 0));
  $('deck').innerHTML = save.deck.map(id => {
    const h = heroOf(id);
    return `<button class="slot stone ${h.role} ${id === sel ? 'sel' : ''}" id="deck-${id}" data-id="${id}" aria-label="${swap ? `${h.name} 빼고 ${heroOf(sel).name} 넣기` : labelOf(h, save.lv[id])}">${toolPic(id)}<span class="lv">${save.lv[id]}</span>${swap ? `<span class="put">${small('swap', 26, PAPER)}</span>` : ''}</button>`;
  }).join('') + (seat ? `<button class="slot stone dark seat ${save.gold < seat ? 'poor' : ''}" data-do="seat" aria-label="자리 하나 늘리기, ${seat}냥">${small('add', 30, save.gold < seat ? look.edge : GOLD)}<small>${small('coin', 16)}${seat}</small></button>` : '');
  $('all').innerHTML = HEROES.map(h => {
    const lv = save.lv[h.id], cls = ['tool stone', h.role, h.id === sel ? 'sel' : '', lv ? '' : 'shut', save.deck.includes(h.id) ? 'in' : ''].join(' ');
    return `<button class="${cls}" id="all-${h.id}" data-id="${h.id}" aria-label="${labelOf(h, lv)}">${lv ? `${toolPic(h.id, 150, 100, 'on', '', undefined, form2wide(lv))}<span class="lv">${lv}</span>` : `${toolPic(h.id, 60, 42, 'shut')}<small>${small('coin', 16)}${h.price}</small>`}</button>`;
  }).join('');
  info();
}
/* 이름표와 두 줄 설명(스킬이 하는 일, 다시 쓰기까지 걸리는 시간). 연장통과 멈춤 창이 함께 쓴다 */
const tagOf = h => `<span>${h.name}</span><i>${ROLES[h.role].name}</i>`;
const tellOf = h => `<b>${textOf(h, save.lv[h.id])}</b><span>한 번 쓰면 ${h.cool}초 쉰다</span>`;
/* 고른 연장. 스킬을 쓰는 모습을 작은 광산에서 보여 주고, 어떤 연장인지 두 줄로 적는다 */
function info() {
  const h = heroOf(sel), lv = save.lv[h.id] || 0, price = lv ? CFG.upCost(lv) : h.price, full = lv >= CFG.maxLv, now = grow(Math.max(1, lv)), then = full || !lv ? now : grow(lv + 1), top = grow(CFG.maxLv);
  $('info').className = 'stone white ' + h.role;
  $('demo').setAttribute('aria-label', textOf(h, lv));
  const bars = STATS.map(([icon, k, name]) => {
    const n = v => (h[k] / BEST[k] * (k === 'speed' ? 1 : v / top) * 0.96 + 0.04).toFixed(3);
    return `<span role="img" aria-label="${name}">${small(icon, 22)}<i style="--n:${n(now)};--m:${n(then)}"></i></span>`;
  }).join('');
  /* 네 가지 겉모습. 아직 못 된 모습은 그림자로만 보인다 */
  const form = formOf(Math.max(1, lv)), looks = [0, 1, 2, 3].map(f => `<i class="${f === form ? 'now' : ''}">${toolPic(h.id, 40, 34, f > form || !lv ? 'shut' : 'on', '', f)}</i>`).join('');
  $('name').innerHTML = tagOf(h);
  $('about').innerHTML = `<p class="tell">${tellOf(h)}</p><div class="looks" role="img" aria-label="겉모습 넷 가운데 ${form + 1}번째${form < 3 ? `, 다음은 ${CFG.forms[form]}단계` : ''}">${looks}</div><div class="pow">${bars}</div>${full ? `<span class="btn stone max" aria-label="다 자랐다">${small('check', 30)}</span>`
    : `<button class="stone btn" data-do="buy" ${save.gold < price ? 'disabled' : ''} aria-label="${lv ? '강화하기' : '데려오기'}, ${price}냥">${lv ? `<span class="lift">${lv}${small('go', 14)}${lv + 1}</span>` : small('lock', 24)}${small('coin', 24)}${price}</button>`}`;
}
/* 첫 화면에 서 있는 연장을 누르면 연장통에서 그 연장을 보여 준다 */
$('room').addEventListener('click', e => {
  const b = sceneCv.getBoundingClientRect(), x = (e.clientX - b.left) * dpr / hall.k - hall.x, y = (e.clientY - b.top) * dpr / hall.k - hall.y, off = a => Math.hypot(a.x - x, (a.y - 13 - y) * 0.8);
  const a = [...hall.who].sort((a, b) => off(a) - off(b))[0];
  if (off(a) > 16) return;
  wake(); play('tick'); sel = a.id; tab = 'box'; lobby(); fit();
});
const choose = id => { sel = id; lobby(); if (shows('box')) stand(); };
$('deck').addEventListener('click', e => {
  if (e.target.closest('[data-do=seat]')) return seat();
  const id = e.target.closest('[data-id]')?.dataset.id;
  if (!id) return;
  wake();
  /* 연장통에서 고른 연장을 이 자리에 넣는다 */
  if (save.lv[sel] && !save.deck.includes(sel)) { save.deck[save.deck.indexOf(id)] = sel; keep(); play('card'); choose(sel); } else { play('tick'); choose(id); }
  $('deck-' + sel)?.focus({ preventScroll: true });
});
/* 자리를 하나 더 산다. 고른 연장이 밖에 있으면 그 연장이, 아니면 쉬던 연장이 들어앉는다 */
function seat() {
  const price = CFG.deck.price[save.slots - CFG.deck.size];
  wake();
  if (!price) return;
  if (save.gold < price) { shiver($('deck').lastElementChild); return play('no'); }
  save.gold -= price; save.slots++;
  const id = [sel, ...HEROES.map(h => h.id)].find(k => save.lv[k] && !save.deck.includes(k));
  if (id) { save.deck.push(id); sel = id; }
  play('seat'); keep(); choose(sel);
  if (id) burst($('deck-' + id));
}
$('all').addEventListener('click', e => {
  const id = e.target.closest('[data-id]')?.dataset.id;
  if (!id) return;
  wake(); play('tick'); choose(id);
  $('all-' + id)?.focus({ preventScroll: true });
});
$('about').addEventListener('click', e => {
  if (!e.target.closest('[data-do=buy]')) return;
  wake();
  const lv = save.lv[sel] || 0, price = lv ? CFG.upCost(lv) : heroOf(sel).price;
  if (save.gold < price || lv >= CFG.maxLv) return play('no');
  save.gold -= price; save.lv[sel] = lv + 1;
  const from = formOf(Math.max(1, lv)), to = formOf(lv + 1);
  play(to > from ? 'morph' : 'buy'); keep(); lobby();
  if (stages[0]) stages[0].shine = { id: sel, from, to, t: 0 };
  if (save.deck.includes(sel)) burst($('deck-' + sel)); else burst($('all-' + sel));
  $('about').querySelector('button')?.focus({ preventScroll: true });
});
$('gates').addEventListener('click', e => {
  const b = e.target.closest('[data-floor]');
  if (!b || b.disabled) return;
  save.floor = +b.dataset.floor;
  wake(); play('tick'); keep(); lobby(); fit();
  $('gates').querySelector('.now').focus({ preventScroll: true });
});
$('bar').addEventListener('click', e => {
  const to = e.target.closest('[data-tab]')?.dataset.tab;
  if (!to) return;
  wake(); play('tick');
  if (to === 'help') return guide();
  tab = to; lobby(); fit();
  $('bar').querySelector('.now').focus({ preventScroll: true });
});

/* 첫 화면 가운데의 방. 빛이 슬금슬금 들어왔다 물러가고, 데려갈 연장들이 눈치를 본다.
   map 굴, veins 맨 윗줄에 박힌 광물, view 꼭 보여야 하는 가로와 세로, mid 그 한가운데, at과 gap 연장들이 서는 자리와 사이, foot 발이 닿는 높이 둘, light 빛이 물러난 자리와 들어오는 폭 */
const ROOMS = {
  tall: { map: ['#######', '#.....#', '.......'], veins: { 1: 'gold', 2: 'gold', 3: 'copper', 5: 'diamond' }, view: [92, 58], mid: [56, 21], at: 60, gap: 25, foot: [38, 44], light: [22, 14] },
  wide: { map: ['##########', '#.......##', '#........#', '..........'], veins: { 2: 'copper', 3: 'gold', 4: 'gold', 6: 'iron', 7: 'diamond' }, view: [140, 72], mid: [80, 31], at: 97, gap: 25, foot: [50, 57], light: [44, 16] },
};
const sceneCv = $('scene'), sg = sceneCv.getContext('2d');
let back = canvas(1, 1), hall = null;
function build(box) {
  const w = box.width, h = box.height, o = FLAT.matches ? ROOMS.wide : ROOMS.tall;
  back = canvas(w * dpr, h * dpr);
  const g = back.getContext('2d'), inn = $('room').getBoundingClientRect(), home = shows('home');
  const k = home ? Math.max(1, Math.min(inn.width / o.view[0], inn.height / o.view[1])) : w / 112, x = home ? (inn.left - box.left + inn.width / 2) / k - o.mid[0] : w / k / 2 - 56, y = home ? (inn.top - box.top + inn.height / 2) / k - o.mid[1] : 0;
  hall = home ? { k: k * dpr, x, y, w: w / k, h: h / k, o } : null;
  g.scale(k * dpr, k * dpr); g.translate(x, y);
  const all = [-x, -y, w / k, h / k];
  if (!home) return drawRock(g, look.night, all);
  drawCave(g, o.map[0].length, o.map.length, (c, r) => o.map[r][c] === '.', look.night, all);
  drawVeins(g, Object.keys(o.veins).map(c => [+c, 0]), (c, r) => !r && o.veins[c] || '', look.night, { face: () => true });
}
function scene(t) {
  const g = sg;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(back, 0, 0);
  if (!hall) return;
  if (calm) t = 1.4;
  g.setTransform(hall.k, 0, 0, hall.k, hall.x * hall.k, hall.y * hall.k);
  const o = hall.o, nx = 0.8, ny = 0.6, lane = (x, y) => y * nx - x * ny, l = -hall.x, r = hall.w - hall.x, u = -hall.y, d = hall.h - hall.y, near = Math.sin(t * 0.7) * 0.5 + 0.5, light = o.light[0] + near * o.light[1];
  drawLight(g, { nx, ny, at: light, from: Math.min(lane(l, u), lane(r, u), lane(l, d)) - 12, to: Math.max(lane(l, u), lane(r, u), lane(l, d), lane(r, d)) + 12, wide: 20, shades: [], t, still: false });
  /* 좁은 방에서 넷이 넘으면 앞줄과 뒷줄로 나눠 선다 */
  const n = save.deck.length, many = n > 3 && o === ROOMS.tall, k = many ? 0.9 : 0.98;
  hall.who = save.deck.map((id, i) => {
    const x = (many ? 58 : o.at) + (i - (n - 1) / 2) * (many ? 78 / n : o.gap) + near * 3, y = many ? (i % 2 ? 32 : 46) : o.foot[i % 2], dread = clamp(1.4 - (x * nx + y * ny - light) / 26, 0, 1) * near, q = Math.sin(t * 0.8 + i * 2.1) > 0.25 && !calm ? Math.abs(Math.sin(t * 5.2 + i)) : 0;
    return { id, face: -1, up: q * 2, x: x + (calm ? 0 : Math.sin(t * 60 + i) * dread * 0.5), y, sy: q ? 0.95 + q * 0.09 : 1 + Math.sin(t * 2.4 + i) * 0.012, s: { ...inks(colorOf(id), look), form: formOf(save.lv[id]), t: t + i, wind: 0.2, flip: true, look: [0.9, -0.3], wide: 1 + dread * 0.2, slant: dread * -0.3, lid: Math.sin(t * 1.2 + i * 2) > 0.985 ? 1 : 0 } };
  }).sort((a, b) => a.y - b.y);
  hall.who.forEach((a, i, all) => {
    if (!i) for (const b of all) { g.save(); g.translate(b.x + b.up * SUN[0], b.y + b.up * SUN[1]); g.scale(k, k * b.sy); castTool(g, b.id, b.s, DIM); g.restore(); cut(g, TREAD, DIM, b.x, b.y, k); }
    g.save(); g.translate(a.x, a.y - a.up); g.scale(a.face * k * (2 - a.sy), k * a.sy); drawTool(g, a.id, a.s); g.restore();
  });
}

/* ================= 밤과 층 =================
   run은 한 밤, 그 안에 지금 층이 들어 있다. 큰 광산도 작은 그림 속 광산(움직이는 그림)도 같은 규칙으로 움직이므로,
   지금 다룰 밤(run)과 그려 넣을 창(win)을 바꿔 끼며 쓴다 */
const mapsOf = f => ([...MAPS].reverse().find(m => f >= m.from) || MAPS[0]).maps;
let run = null, win = null, W = 13, H = 8, N = W * H;   // W와 H는 지금 굴의 칸 수. 둘레 벽까지 센다
const main = { cv: $('map'), g: $('map').getContext('2d', { alpha: false }), d: 1, k: 3, x: 0, y: 0, w: 0, h: 0, roof: 0, left: 0, right: 0 };
const enter = (r, v) => { run = r; win = v; if (r) { W = r.W; H = r.H; N = W * H; } };
const inside = (r, v, f) => { const a = run, b = win; enter(r, v); try { f(); } finally { enter(a, b); } };

const at = (c, r) => c < 0 || r < 0 || c >= W || r >= H ? BED : run.kind[r * W + c];
const solid = (c, r) => at(c, r) !== FLOOR;
const cellOf = u => clamp(Math.floor(u.y / T), 0, H - 1) * W + clamp(Math.floor(u.x / T), 0, W - 1);
const midOf = i => ({ x: (i % W + 0.5) * T, y: ((i / W | 0) + 0.5) * T });

const born = (id, lv) => {
  const h = heroOf(id), g = grow(lv);
  return {
    id, h, lv, form: formOf(lv), wind: 0, mine: h.mine * g, speed: h.speed, stand: h.stand * g, val: skillVal(h, lv), r: 6, x: 0, y: 0,
    cool: 0, joy: 0, down: false, in: false, trip: false, rush: 0, tea: 0, plant: 0, spin: 0, burn: 0,
    path: [], ore: -1, spot: -1, leaving: false, called: false, think: 0, swing: 0, act: '', aim: 0, moving: false, go: [0, 0], near: false,
    /* 아래는 그림에만 쓴다 */
    face: 1, t: rnd(0, 9), gait: 0, work: 0, glow: 0, turn: 0, up: 0, fell: 0, sink: 0, eye: [0.5, 0], blink: rnd(1, 4),
  };
};
/* 새 밤. show는 움직이는 그림이 정해 준 판이다 */
function newRun(from = save.floor, show = null) {
  enter({
    W: 0, H: 0, toy: !!show, from, floor: from, clock: 0, time: show?.time || 0, gold: 0, ore: {}, gems: 0, twice: 0, chain: 0, link: 0, best: 0, close: 0, lost: 0, slain: 0, taps: 0, used: 0, lead: 0, sheet: null,
    heroes: (show ? show.deck : save.deck).map(id => show ? Object.assign(born(id, 1), { form: formOf(save.lv[id] || 1) }) : born(id, save.lv[id])),
    end: null, slide: null, wide: null, shut: null, teach: 0, meet: null, crow: 0, late: false, finger: null, beam: null,
  }, show ? show.view : main);
  dig(from, show);
  if (!show) { save.pending = 0; keep(); say(`지하 ${from}층`); }
}
/* 층 하나를 만든다 */
function dig(f, show = null) {
  /* 바로 앞 층과 다른 지도를 고른다. 긴 화면에서는 가로와 세로를 바꿔 눕힌다 */
  const pick = show ? show.map : pickOne(mapsOf(f).filter(x => x !== run.sheet)), lie = !show && !FLAT.matches, m = lie ? [...pick[0]].map((_, c) => pick.map(r => r[c]).join('')) : pick, w = m[0].length + 2, h = m.length + 2;
  run.sheet = pick;
  Object.assign(run, { W: w, H: h, sides: [1, -1, w, -w], around: [1, -1, w, -w, w + 1, w - 1, 1 - w, -w - 1] });
  enter(run, win);
  if (!show) lens();
  const turnX = !show && Math.random() < 0.5, turnY = !show && Math.random() < 0.5, th = caveOf(f), hard = show ? 1 : CFG.hard(f);
  const kind = new Uint8Array(N).fill(BED), what = new Array(N).fill(null), veins = {}, stand = [], all = [...Array(N).keys()], mid = all.map(midOf);
  let hatch = -1, pair = -1;   // 문은 가로로 나란한 바닥 두 칸을 차지한다
  for (let r = 0; r < H - 2; r++) for (let c = 0; c < W - 2; c++) {
    const ch = m[turnY ? H - 3 - r : r][turnX ? W - 3 - c : c], i = (r + 1) * W + c + 1;
    kind[i] = ch === '#' ? ROCK : ch === 'K' ? KEG : /[a-z]/.test(ch) ? ORE : FLOOR;
    if (kind[i] === ORE) (veins[ch] = veins[ch] || []).push(i);
    if (ch === 'K') what[i] = GIFTS.keg;
    if (ch === 'X') hatch = i;
    if (/[1-9]/.test(ch)) stand[ch - 1] = i;
  }
  /* 빛이 가는 쪽. lo에서 들어와 hi에서 다 덮는다 */
  const turn = show ? show.way : pickOne(CFG.ways(f)) + rnd(-6, 6), way = (lie ? 90 - turn : turn) * Math.PI / 180, nx = Math.cos(way), ny = Math.sin(way), reachOf = p => p.x * nx + p.y * ny;
  const ends = [W + 1, W * 2 - 2, W * (H - 2) + 1, W * (H - 1) - 2].map(i => reachOf(mid[i])), wide = T / 2 * (Math.abs(nx) + Math.abs(ny)), lo = Math.min(...ends) - wide, hi = Math.max(...ends) + wide;
  const deep = i => (reachOf(mid[i]) - lo) / (hi - lo);   // 0은 빛 쪽, 1은 문 쪽
  /* 빛에 가까운 줄기일수록 비싼 광물이다 */
  const list = Object.entries(veins).sort((a, b) => a[1].reduce((s, i) => s + deep(i), 0) / a[1].length - b[1].reduce((s, i) => s + deep(i), 0) / b[1].length);
  const kinds = list.map(() => f % CFG.rich ? draw1(ORES, f) : pickOne(ORES.slice(-2))).sort((a, b) => b.gold - a.gold);
  list.forEach(([ch, v], n) => v.forEach(i => { what[i] = show ? ORES.find(o => o.id === show.ores[ch]) || GIFTS[show.ores[ch]] : kinds[n]; }));
  if (!show) {
    for (const g of [GIFTS.nugget, GIFTS.moon]) if (f >= g.from && Math.random() < g.rate) {
      const ok = all.filter(i => kind[i] === ORE && ORES.includes(what[i]) && deep(i) >= g.deep[0] && deep(i) <= g.deep[1]);
      if (ok.length) what[pickOne(ok)] = g;
    }
    if (f >= GIFTS.keg.from && Math.random() < GIFTS.keg.rate) {
      const ok = all.filter(i => kind[i] === ROCK && run.around.filter(d => kind[i + d] === ORE).length > 2);
      if (ok.length) { const i = pickOne(ok); kind[i] = KEG; what[i] = GIFTS.keg; }
    }
    /* 빛에서 먼 자리를 고르되, 문이 위아래의 광물을 가리는 자리는 되도록 피한다 */
    const two = i => deep(i) + deep(i + 1) - [i - W, i + 1 - W, i + W, i + 1 + W].filter(j => kind[j] === ORE || kind[j] === KEG).length * 0.07, bare = i => kind[i] === FLOOR && !stand.includes(i);
    hatch = pickOne(all.filter(i => bare(i) && bare(i + 1)).sort((a, b) => two(b) - two(a)).slice(0, 2)); pair = hatch + 1;
  }
  const hp = Float32Array.from(all, i => (what[i] ? what[i].hp : CFG.rock) * (kind[i] === KEG ? 1 : hard)), span = show ? 1 : Math.sqrt((hi - lo) / ((Math.max(w, h) - 2) * T)), pace = (hi - lo) / (CFG.sweep(run.time) * span);   // 굴을 짧은 쪽으로 가로지를 때는 시간도 덜 준다
  Object.assign(run, {
    floor: f, th, hard, kind, what, hp, max: hp.slice(), mid, jolt: new Float32Array(N), dim: new Float32Array(N).fill(99), nx, ny, lo, hi, span, pace,
    light: lo - 7 - run.lead * pace, push: 0, hold: 0, shades: [], hatch, pair, gate: pair < 0 ? mid[hatch] : { x: mid[hatch].x + T / 2, y: mid[hatch].y }, need: show?.need || CFG.locks(f), fill: [], full: 0, paid: 0, open: 0, leave: false, marks: [], call: null, bump: 0,
    shots: [], trips: [], later: [], bits: [], rings: [], pops: [], loot: [], lit: [], focus: null, gust: 0, thud: { p: 0, at: -9 },
    bugs: [], scraps: [], gnaws: [], lurch: 0, spree: 0, spreeT: 0, slow: 0, ink: grubInk(th.night), swarm: show ? show.swarm || null : plague(f),
  });
  if (show?.dark) { run.light = -999; run.hold = 1e9; }
  if (!show && th !== look) dress(f);
  /* 살아 있는 연장이 내려선다 */
  run.heroes.filter(u => !u.down).forEach((u, n) => {
    const p = mid[stand.filter(i => i !== undefined)[n % stand.length]];
    Object.assign(u, { x: p.x, y: p.y, in: false, sink: 0, trip: false, plant: 0, spin: 0, burn: 0, path: [], ore: -1, spot: -1, leaving: false, called: false, near: false, think: rnd(0, 0.12), work: 0, act: '', up: 0, gait: 0, face: p.x > W * T / 2 ? -1 : 1 });
  });
  for (const u of run.heroes) { const c = ROLES[u.h.role].color; u.skin = inks(c, th); u.hot = inks(c, th, PAPER, 0.55); u.cold = inks(c, th, th.face, 0.4); u.top = headOf(u.id, u.form); }
  for (let i = 0; i < N; i++) run.dim[i] = dark(mid[i]);
  drawMap();
}

/* 굴과 가만히 있는 광물은 한 번 그려 두고, 달라진 칸 둘레만 다시 그린다. 캐기 시작한 광물은 흔들리고 줄어들므로 매번 따로 그린다 */
const oreId = (c, r) => at(c, r) === ORE ? run.what[r * W + c].id : '';
const hurtOre = (c, r) => at(c, r) === ORE && run.hp[r * W + c] < run.max[r * W + c];
const restOf = i => lumpsLeft(run.what[i].id, run.hp[i] / run.max[i]);
const wearOf = i => 1 - run.hp[i] / run.max[i], wearAt = (c, r) => wearOf(r * W + c);   // 얼마나 캤는가(0~1)
const drawOres = (g, cells, holes) => drawVeins(g, cells, oreId, run.th.night, { holes, wear: wearAt, left: (c, r) => restOf(r * W + c), sway: (c, r) => { const i = r * W + c, j = run.jolt[i]; return j > 0 && !calm ? Math.sin(j * 80) * (restOf(i) > 1 ? 1.2 : 2) : 0; } });
function drawGround(g, box) {
  drawCave(g, W, H, (c, r) => at(c, r) === FLOOR || at(c, r) === KEG, run.th.night, box);
  const cells = [];
  for (let i = 0; i < N; i++) {
    const c = i % W, r = i / W | 0;
    if (run.kind[i] === ORE && (c + 1.5) * T > box[0] && (c - 0.5) * T < box[0] + box[2] && (r + 1.5) * T > box[1] && (r - 0.5) * T < box[1] + box[3]) cells.push([c, r]);
  }
  drawVeins(g, cells, oreId, run.th.night, { face: (c, r) => at(c, r + 1) === FLOOR, left: (c, r) => hurtOre(c, r) ? 0 : 9, joint: (c, r, down) => !hurtOre(c, r) && !hurtOre(down ? c : c + 1, down ? r + 1 : r) });
}
function drawMap() {
  run.map = canvas(win.cv.width, win.cv.height);
  const g = run.mg = run.map.getContext('2d'), k = win.k * win.d;
  g.scale(k, k); g.translate(win.x, win.y);
  drawGround(g, [-win.x, -win.y, win.w, win.h]);
}
function repaint(i) {
  const g = run.mg, k = win.k * win.d, box = [i % W * T - 20, (i / W | 0) * T - 20, T + 40, T + 40], x = Math.round((box[0] + win.x + 1) * k), y = Math.round((box[1] + win.y + 1) * k);
  /* 이음매가 비치지 않게 화소에 딱 맞춰 자른다 */
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x, y, Math.round((T + 38) * k), Math.round((T + 38) * k)); g.clip();
  g.setTransform(k, 0, 0, k, win.x * k, win.y * k); drawGround(g, box); g.restore();
}

/* ================= 새벽빛 =================
   빛은 곧은 날처럼 한쪽에서 쓸고 들어온다. 빛이 가는 쪽으로 잰 거리가 reach, 옆으로 잰 거리가 lane이다 */
const reach = p => p.x * run.nx + p.y * run.ny, lane = p => p.y * run.nx - p.x * run.ny;
/* 빛 날까지 남은 거리. 0보다 작으면 빛 속이다. 솥뚜껑 뒤 그늘은 언제나 어둡다 */
const dark = p => {
  const u = reach(p), d = u - run.light;
  if (d < 12 && run.shades.length) { const v = lane(p); if (run.shades.some(s => Math.abs(v - s.v) < s.w && u > s.u - 1)) return 12; }
  return d;
};
/* 솥뚜껑 그늘이 이 자리를 몇 초 더 가려 주는가 */
const veil = p => run.shades.reduce((t, s) => Math.abs(lane(p) - s.v) < s.w - 5 && reach(p) > s.u ? Math.max(t, s.by.plant) : t, 0);
const isDoor = i => i === run.hatch || i === run.pair;
/* 문이 빛에 덮일 때까지 남은 시간(초) */
const eta = () => (dark(run.gate) + run.push - run.lurch) / run.pace + run.hold;
function dawn(dt) {
  run.pace = (run.hi - run.lo) / (CFG.sweep(run.time) * run.span);
  if (run.lurch > 0) { const d = Math.min(run.lurch, 190 * dt); run.lurch -= d; run.light = Math.min(run.hi + 40, run.light + d); }
  if (run.push > 0) { const d = Math.min(run.push, 170 * dt); run.push -= d; run.light = Math.max(run.lo - 24, run.light - d); }
  else if (run.hold > 0) run.hold = Math.max(0, run.hold - dt);
  else run.light = Math.min(run.hi + 40, run.light + run.pace * dt);
  for (let i = 0; i < N; i++) {
    run.dim[i] = dark(run.mid[i]);
    if (run.dim[i] > -1) continue;
    if (run.kind[i] === ORE) wither(i);
    if (run.kind[i] === KEG) fuse(i);   // 화약은 빛을 받으면 저절로 터진다
  }
}
/* 빛을 받은 광물은 그냥 돌이 된다 */
function wither(i) {
  const p = run.mid[i], had = run.marks.includes(i);
  run.kind[i] = ROCK; run.what[i] = null; run.hp[i] = run.max[i] = CFG.rock * run.hard;
  unmark(i); repaint(i);
  chips(p.x, p.y, ['#cbb98a', '#a99a6c', '#efe3bd'], 5, 40);
  play(had ? 'no' : 'wither');
}
const unmark = i => { run.marks = run.marks.filter(j => j !== i); for (const u of run.heroes) if (u.ore === i) { u.ore = -1; u.think = 0; } };

/* ================= 길 찾기 ================= */
/* 각 칸까지 몇 초 걸리는지 잰다. 막힌 칸은 부수는 시간까지, 곧 빛에 덮일 칸은 꺼리는 만큼 더 넣는다 */
const ROOM = 400, cost = new Float32Array(ROOM), prev = new Int16Array(ROOM), seen = new Uint8Array(ROOM), busy = new Float32Array(ROOM);   // 가장 넓은 굴의 칸 수보다 커야 한다
const here = u => !u.down && !u.in && !u.trip;   // 바닥에 서 있는 연장인가
const haste = u => (u.tea > 0 ? 1.6 : 1) * (u.rush > 0 ? 1.5 : 1) * (u.burn > 0 || u.leaving || u.called || run.marks.includes(u.ore) ? CFG.dash : 1);
const might = u => (u.tea > 0 ? 1.6 : 1) * (u.rush > 0 ? 1.34 : 1) * (run.marks.includes(u.ore) ? CFG.called : 1);
const FLURRY = 3;   // 마구 찍는 동안 휘두르는 빠르기
function scout(u) {
  const pace = T / (u.speed * haste(u)), power = u.mine * might(u) * (u.rush > 0 ? FLURRY : 1), s = cellOf(u);
  cost.fill(1e9); prev.fill(-1); seen.fill(0); busy.fill(0);
  /* 다른 연장이 서 있는 칸은 돌아간다. 몸이 겹치면 누가 누군지 안 보인다 */
  for (const v of run.heroes) if (v !== u && here(v)) busy[cellOf(v)] += v.moving ? 0.25 : 0.9;
  for (const b of run.bugs) if (up(b)) busy[b.i] += 1.5;
  cost[s] = 0;
  for (;;) {
    let i = -1, b = 1e8;
    for (let j = 0; j < N; j++) if (!seen[j] && cost[j] < b) { b = cost[j]; i = j; }
    if (i < 0) return;
    seen[i] = 1;
    for (const d of run.sides) {
      const j = i + d, k = run.kind[j];
      if (k === BED || k === undefined || seen[j]) continue;
      const v = b + pace + busy[j] + (k === FLOOR ? 0 : k === KEG ? 3 : run.hp[j] / power) + (run.dim[j] < 3 ? 3 : run.dim[j] < run.pace * b ? 1.5 : 0);
      if (v < cost[j]) { cost[j] = v; prev[j] = i; }
    }
  }
}
const route = i => { const p = []; while (i >= 0 && prev[i] >= 0) { p.push(i); i = prev[i]; } return p.reverse(); };
/* 칸 i를 캐려고 설 자리. 여덟 방향 이웃 가운데 가장 빨리 설 수 있는 곳. 동료가 맡아 둔 자리는 비켜 간다 */
let spotCost = 0;
/* 벌레 바로 곁이나 덩치 큰 왕의 등 뒤는 몸이 가려지므로 다른 할 일이 있으면 피한다 */
const crowd = p => run.bugs.some(b => up(b) && b.king && Math.abs(p.x - b.x) < 21 && p.y < b.y && p.y > b.y - 44) ? 3 : run.bugs.some(b => up(b) && far(p, b) < (b.king ? 24 : 15)) ? 1 : 0;
function spotFor(i, u) {
  let best = -1; spotCost = 1e8;
  for (const d of run.around) {
    const j = i + d;
    if (cost[j] >= 1e8 || (run.kind[j] !== FLOOR && !run.sides.includes(d))) continue;
    const s = cost[j] + (run.dim[j] < 2 ? 1.5 : 0) + (d === W ? 0.35 : 0) + (isDoor(j) ? 0.2 : 0) + crowd(run.mid[j]) + (run.heroes.some(v => v !== u && here(v) && v.ore >= 0 && v.spot === j) ? 0.9 : 0);   // 바로 밑에서 캐면 몸이 광물을 가리므로 조금 꺼린다
    if (s < spotCost) { spotCost = s; best = j; }
  }
  return best;
}

/* 벽에 막히며 걷기 */
const BODY = 3.4;
function walk(u, dx, dy) {
  const wall = (x, y) => solid(Math.floor(x / T), Math.floor(y / T));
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
function follow(u, dt) {
  const i = u.path[0], p = run.mid[i], dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy);
  if (run.kind[i] === FLOOR) {
    if (d < 2.5) { u.path.shift(); return; }
    /* 같은 쪽으로 가는 동료가 바로 앞에 있으면 천천히 뒤따른다. 쫓길 때는 그럴 틈이 없다 */
    const near = !u.leaving && !u.called && !u.burn && run.heroes.some(w => w !== u && here(w) && w.moving && far(u, w) < 17 && (w.x - u.x) * dx + (w.y - u.y) * dy > 0 && w.go[0] * dx + w.go[1] * dy > 0);
    const v = Math.min(d, u.speed * haste(u) * dt * (near ? 0.45 : 1));
    u.moving = true; u.go = [dx, dy];
    if (Math.abs(dx) > 2) u.face = Math.sign(dx);
    walk(u, dx / d * v, dy / d * v);
    return;
  }
  if (!run.sides.includes(i - cellOf(u))) { u.think = 0; return; }
  swingAt(u, i, dt);
}
/* 서로 겹치면 조금씩 밀어낸다. 한 칸 넘게 떨어져 서야 누가 누군지 보인다.
   걷는 중에는 살짝만 밀어서 좁은 길에서도 서로 지나갈 수 있다 */
function apart(dt) {
  const all = run.heroes.filter(u => here(u) && !u.plant);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], room = (a.r + b.r) * 1.45, d = Math.hypot(a.x - b.x, (a.y - b.y) * 0.76);   // 연장은 키가 커서 위아래로는 더 멀리 선다
    if (d >= room || (a.leaving && b.leaving)) continue;
    const way = d > 0.1 ? Math.atan2(a.y - b.y, a.x - b.x) : rnd(0, 6.3), push = (room - d) * Math.min(1, dt * (a.moving || b.moving ? 3 : 7)) / 2;
    walk(a, Math.cos(way) * push, Math.sin(way) * push);
    walk(b, -Math.cos(way) * push, -Math.sin(way) * push);
  }
  for (const b of run.bugs) if (up(b)) for (const u of all) {
    /* 벌레도 키가 커서, 앞에 선 벌레가 연장의 눈을 가리지 않게 위쪽으로는 더 멀리 비킨다 */
    const x = u.x - b.x, y = u.y - b.y, d = Math.hypot(x, y * (y < 0 ? 0.6 : 0.9)) || 1, room = b.king ? 21 : 12;
    if (d < room) { const v = (room - d) * Math.min(1, dt * 9), side = y < 0 && Math.abs(x) < 6 ? (x || u.face) : x, l = Math.hypot(side, y) || 1; walk(u, side / l * v * (side === x ? 1 : 1.6), y / l * v); }
  }
}

/* ================= 캐기 ================= */
/* 깎여 나가는 조각 */
const chips = (x, y, cols, n, pow = 60) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.3), v = rnd(pow * 0.3, pow);
    run.bits.push({ x, y, z: rnd(3, 9), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: rnd(30, 80), life: rnd(0.3, 0.65), col: pickOne(cols), s: rnd(0.9, 2.1), a: rnd(0, 6), va: rnd(-14, 14) });
  }
};
const ring = (x, y, r, col, dur = 0.35, wait = 0) => run.rings.push({ x, y, r, col, dur, t: -wait / dur });
/* 땅이 한 번 쿵 내려앉았다가 돌아온다. 잘게 떨면 어지러우므로 위아래로 한 번만, 큰 일에만 쓴다. p는 세기(0~1) */
const THUD = 0.34;
const thud = p => { const o = run.thud; if (!run.toy && p >= o.p * (1 - (run.clock - o.at) / THUD)) run.thud = { p, at: run.clock }; };
const sag = () => { const q = (run.clock - run.thud.at) / THUD; return calm || q >= 1 ? 0 : run.thud.p * 1.2 * (q < 0.2 ? q / 0.2 : 1 - ease((q - 0.2) / 0.8)); };
const later = (t, f) => run.later.push({ t, f });
const earn = n => { run.gold += n; if (!run.toy) { save.pending = run.gold; keep(); } };
/* 빛 끝 금빛 띠 안인가 */
const golden = i => run.dim[i] < CFG.edge;

const CHIP = 0.36;   // 한 번 휘두르는 데 걸리는 시간
/* 칸 i를 보고 서서 캔다 */
function swingAt(u, i, dt) {
  const m = run.mid[cellOf(u)], p = run.mid[i], dx = Math.round((p.x - m.x) / T), dy = Math.round((p.y - m.y) / T);
  u.face = Math.sign(dx) || (m.x > W * T / 2 === (u.id === 'robot') ? 1 : -1);
  /* 캘 것이 몸에 가려지지 않게, 위쪽을 캘 때는 조금 아래로 비켜선다 */
  const ex = m.x + (dy < 0 && !dx ? -u.face * 2.4 : 0) - u.x, ey = m.y + (dy < 0 ? 3.6 : 0) - u.y, e = Math.hypot(ex, ey);
  if (e > 1.2) { const v = Math.min(e, u.speed * dt); walk(u, ex / e * v, ey / e * v); u.moving = e > 4; }
  u.act = 'dig'; u.aim = Math.atan2(dy, dx); u.near = true;
  if (u.swing > 0) return;
  u.swing = CHIP;
  strike(u, i, 1);
}
const strike = (u, i, k) => { u.work = 0.45; hitTile(i, u.mine * might(u) * CHIP * k, u); };

function hitTile(i, pow, u) {
  const k = run.kind[i], b = bugAt(i);
  if (b) hitBug(b, b.i === i ? pow : pow * 0.4);
  if (k === KEG) return fuse(i);
  if (k !== ROCK && k !== ORE) return;
  if (k === ORE && golden(i)) pow *= CFG.soft;
  const cols = k === ORE ? GEMS[run.what[i].id].cols.slice(0, 3) : [run.th.rock, run.th.edge, run.th.face], p = run.mid[i];
  const first = k === ORE && run.hp[i] === run.max[i], had = k === ORE ? restOf(i) : 0;
  run.hp[i] -= pow; run.jolt[i] = 0.14;
  if (run.hp[i] > 0.01) {
    if (first) repaint(i);
    if (k === ORE || Math.random() < 0.6) chips(p.x - (u ? Math.cos(u.aim) * 7 : 0), p.y - (u ? Math.sin(u.aim) * 7 : 0), cols, k === ORE ? 2 + (had - restOf(i)) * 3 : 1, 40);
    play('tick', k === ORE ? wearOf(i) : 0);
    return;
  }
  const o = run.what[i], twice = k === ORE && golden(i);
  run.kind[i] = FLOOR; run.what[i] = null;
  chips(p.x, p.y, twice ? [GOLD, PAPER, ...cols] : cols, k === ORE ? twice ? 20 : 10 : 6, twice ? 105 : 70);
  unmark(i); repaint(i);
  play('crash');
  if (k !== ORE) return;
  /* 빛 끝에서 캔 광물은 두 배로 튀어나오고, 잇달아 캐면 값이 점점 불어난다 */
  run.ore[o.id] = (run.ore[o.id] || 0) + (twice ? 2 : 1);
  run.gems++;
  let many = 1;
  if (twice) {
    many = Math.min(CFG.most, 2 + run.chain); play('twice', run.chain++); run.link = CFG.link; run.twice++; run.best = Math.max(run.best, many);
    run.pops = run.pops.filter(n => Math.abs(n.x - p.x) > 26 || Math.abs(n.y - p.y) > 16);   /* 곁에서 잇달아 터지면 숫자가 겹쳐 못 읽는다. 큰 것 하나만 남긴다 */
    run.pops.push({ x: p.x, y: p.y, many, t: 0 }); if (many > 2) for (const v of run.heroes) if (here(v) && far(v, p) < 30) v.joy = 0.45; ring(p.x, p.y - 4, 20 + many * 2, GOLD, 0.4);
  } else play('gem');
  earn(o.gold * many);
  for (let n = 0; n < o.gems * (twice ? 2 : 1); n++) {
    const door = run.paid < run.need;
    run.loot.push({ x: p.x + (n % 3 - 1) * 5, y: p.y - 3 - (n / 3 | 0) * 4, id: o.id === 'nugget' ? 'gold' : o.id, door, slot: door ? run.paid++ : 0, t: -n * 0.09, dur: door ? 0.42 : 0.5 });
  }
  if (o.push) { run.push += o.push * T; run.gust = 0.7; ring(p.x, p.y, 60, '#ffffff', 0.5); play('wind'); }
}
/* 화약통 심지에 불이 붙었다 */
function fuse(i) {
  if (run.lit.includes(i)) return;
  run.lit.push(i); run.jolt[i] = 0.4;
  later(0.32, () => { run.kind[i] = FLOOR; run.what[i] = null; unmark(i); repaint(i); blast(run.mid[i], run.around.map(d => i + d), GIFTS.keg.blast * run.hard); });
}
function blast(p, cells, pow) {
  for (const i of cells) hitTile(i, pow);
  chips(p.x, p.y, [PAPER, GOLD, '#e06c1e', INK], 26, 130);
  run.rings.push({ x: p.x, y: p.y, r: 36, burst: true, dur: 0.34, t: 0 });
  thud(0.6);
  play('boom');
}
/* 광물이 문에 닿을 때마다 구멍이 하나씩 메워지고, 다 메워지면 열린다 */
function arrive(l) {
  if (!l.door) return;
  run.fill[l.slot] = l.id; run.full++; run.bump = 0.16;
  play('lock', run.full);
  if (run.full < run.need) return;
  const h = run.gate;
  run.open = 0.01; ring(h.x, h.y, 34, FIRE, 0.5); ring(h.x, h.y, 34, FIRE, 0.5, 0.14); chips(h.x, h.y, ['#98a4ad', '#59626c', FIRE], 12, 70);
  play('open'); say('문이 열렸다');
}

/* ================= 밤벌레 =================
   땅이 울리고, 떼로 한꺼번에 튀어나와, 입을 벌려 빛 끝의 밤을 한 조각씩 뜯어 삼킨다. 뜯긴 만큼 빛이 달려들고 밤도 짧아진다.
   누르면 가까운 연장이 덮친다. 잡으면 삼킨 밤을 도로 토해 내서 빛이 물러난다.
   st: warn 땅이 울린다, rise 나온다, sit 앉아서 먹는다, flee 배가 불러 달아난다, dead 터졌다 */
const BIG = 2.05, FLIGHT = 0.3;   // 왕의 크기, 뜯긴 밤이 날아가는 시간(초)
const up = b => b.st === 'rise' || b.st === 'sit';
const lawOf = b => b.king ? GRUBS.king : GRUBS;
/* 이 칸에 있는 벌레. 왕은 둘레 칸까지 차지한다 */
const bugAt = i => run.bugs.find(b => up(b) && (b.i === i || (b.king && run.around.includes(i - b.i))));
const mouthOf = b => ({ x: b.x, y: b.y - (b.king ? 24 : 11) * CFG.size });
/* 이 층에 무엇이 나오는가 */
function plague(f) {
  if (f < GRUBS.from) return null;
  const king = f % GRUBS.king.every === 0;
  return { at: king ? 0.08 : rnd(...GRUBS.when), n: king ? Math.floor(f / 10) + 1 : GRUBS.many(f), king };
}
/* 떼가 나올 자리를 고른다. 아직 어두운 바닥이고 서로 떨어져 있다. 연장들과 문 사이에 몰려나온다 */
function swarm() {
  const o = run.swarm, G = GRUBS, h = run.gate, live = run.heroes.filter(u => !u.down), mean = k => live.reduce((s, u) => s + u[k], 0) / live.length, me = { x: mean('x') || h.x, y: mean('y') || h.y };
  run.swarm = null;
  const free = o.cells ? o.cells.map(([c, r]) => (r + 1) * W + c + 1) : [...Array(N).keys()].filter(i => run.kind[i] === FLOOR && !isDoor(i) && run.dim[i] > 22 && live.every(u => far(run.mid[i], u) > 14));
  const roomy = i => run.around.filter(d => run.kind[i + d] === FLOOR).length, spots = [];
  const take = (list, king) => { const i = list.find(i => spots.every(s => far(run.mid[i], run.mid[s.i]) > (s.king || king ? 33 : 16.5))); if (i !== undefined) spots.push({ i, king }); };
  const by = f => { const w = new Map(free.map(i => [i, f(i)])); return [...free].sort((a, b) => w.get(b) - w.get(a)); };
  if (o.king) take(by(i => roomy(i) + Math.min(run.dim[i], 100) * 0.08 + rnd(0, 1.5) - (far(run.mid[i], h) < 26 ? 4 : 0) - (i < W * 3 ? 6 : 0)), true);   // 맨 윗줄에 나오면 머리가 위쪽 판에 가린다
  const rest = o.cells ? free : by(i => rnd(0, 40) - Math.min(far(run.mid[i], me), far(run.mid[i], h)) * 0.5);
  for (let n = o.king ? 1 : 0; n < o.n; n++) take(rest, false);
  for (const s of spots) {
    const K = s.king ? G.king : G, p = run.mid[s.i], hp = K.hp * run.hard;
    run.bugs.push({ i: s.i, king: s.king, x: p.x, y: p.y + 2, hp, max: hp, st: 'warn', t: s.king ? -0.5 : -rnd(0, 0.14), next: K.first + (s.king ? 0 : rnd(-0.1, 0.35)), ate: 0, took: 0, night: 0, due: 0, call: 0, jolt: 0, open: 0, wob: rnd(0, 9), face: p.x > W * T / 2 ? -1 : 1 });
  }
  if (!spots.length) return;
  play(o.king ? 'quake' : 'rumble'); thud(o.king ? 0.8 : 0.4);
  if (!run.toy && !save.met && !o.king) run.meet = { t: 0 };
}
function stepBugs(dt) {
  if (run.swarm && run.teach !== 1 && !run.leave && (run.light - run.lo) / (run.hi - run.lo) > run.swarm.at) swarm();
  if ((run.spreeT -= dt) < 0) run.spree = 0;
  for (const b of run.bugs) {
    const K = lawOf(b), was = b.t;
    b.t += dt; b.jolt = Math.max(0, b.jolt - dt);
    if (b.st === 'warn') {
      if (b.t > 0 && Math.random() < dt * (b.king ? 60 : 26)) chips(b.x + rnd(-5, 5), b.y + rnd(-3, 3), [run.th.rock, run.th.edge, run.th.floor], 1, b.king ? 90 : 46);
      if (b.t < GRUBS.warn) continue;
      if (b.king) for (const d of run.around) if (run.kind[b.i + d] === ROCK) hitTile(b.i + d, 9999);
      b.st = 'rise'; b.t = 0;
      chips(b.x, b.y, [run.th.rock, run.th.edge, run.th.floor], b.king ? 30 : 9, b.king ? 150 : 80);
      if (b.king) { thud(1); for (let n = 0; n < 3; n++) ring(b.x, b.y - 8, 80, PAPER, 0.6, 0.18 + n * 0.12); play('roar'); say('왕밤벌레가 나타났다'); } else play('peep', run.bugs.indexOf(b));
      continue;
    }
    if (b.st === 'rise') { b.open = b.king ? clamp((b.t - 0.12) * 6, 0, 1) * (b.t < 0.75 ? 1 : 0) : 0; if (b.t > (b.king ? 0.85 : 0.2)) { b.st = 'sit'; b.t = 0; b.open = 0; } continue; }
    if (b.st === 'flee' || b.st === 'dead') continue;
    if (run.meet) { b.open = 0; continue; }
    /* 빛이 닿거나 배가 부르면 땅속으로 달아난다 */
    if (dark(b) < -2 || (!b.king && b.ate >= K.bites && b.t > 0.55)) { b.st = 'flee'; b.t = 0; play('dive'); continue; }
    if (!b.king && b.ate >= K.bites) { b.open = 0; continue; }
    b.next -= dt;
    b.open = b.next < 0.24 ? clamp((0.24 - b.next) / 0.12, 0, 1) : Math.max(0, b.open - dt * 12);
    if (b.next <= 0 && !b.pull) {
      /* 빛 끝에서 밤을 한 조각 뜯어 온다 */
      const v = lane(b) + rnd(-8, 8);
      b.pull = true; run.scraps.push({ b, v, k: b.king ? 2.1 : 1.15, t: 0, turn: rnd(0, 6) });
      run.gnaws.push({ v, w: b.king ? 34 : 18, d: b.king ? 16 : 9, t: 0 });
      play('rip');
    }
  }
  run.bugs = run.bugs.filter(b => !((b.st === 'flee' && b.t > 0.35) || (b.st === 'dead' && b.t > (b.king ? 0.7 : 0.3))));
  for (const n of run.gnaws) { n.t += dt; n.d *= Math.exp(-dt * 5); }
  run.gnaws = run.gnaws.filter(n => n.t < 0.7);
  for (const s of run.scraps) if ((s.t += dt / FLIGHT) >= 1) { s.done = true; s.back ? spit(s) : gulp(s.b); }
  run.scraps = run.scraps.filter(s => !s.done);
  if (run.meet && !run.bugs.some(b => b.st === 'warn' || up(b))) known();   // 누르지 않고 스킬로 다 잡아도 된다
  hunt();
}
/* 한 입 삼켰다. 빛이 달려들고 밤이 짧아진다 */
function gulp(b) {
  if (b.st !== 'sit') return;
  const K = lawOf(b), d = K.eat * run.pace;
  b.pull = false; b.ate++; b.next = K.again * rnd(0.9, 1.1); b.t = 0; b.chew = run.clock; b.took += d; b.night += K.night;
  run.lurch += d; run.time += K.night;
  play('gulp', b.king);
  if (!run.toy) nip();
}
/* 토해 낸 밤이 빛 끝에 돌아왔다 */
function spit(s) { run.push += s.d; run.time = Math.max(0, run.time - s.night); const p = brink(s.v); ring(p.x, p.y, 16, '#8fb4ff', 0.3); }
/* 빛 끝에서 옆으로 v만큼 떨어진 자리 */
const brink = v => { const u = run.light + 4; return { x: run.nx * u - run.ny * v, y: run.ny * u + run.nx * v }; };
function hitBug(b, pow) {
  if (!up(b)) return;
  b.hp -= b.king ? Math.min(pow, b.max * 0.25) : pow; b.jolt = 0.16;
  const m = mouthOf(b), husk = b.king ? ['#d9d06a', '#8d9430', '#5d6a22'] : ['#f3e2b4', '#c79a5c', '#8f451f'];
  chips(m.x, m.y + 6, husk, b.king ? 7 : 5, 90);
  if (b.hp > 0.01) return play('thud');
  /* 터졌다. 삼킨 밤이 조각조각 빛 끝으로 돌아간다 */
  const K = lawOf(b), back = b.took + GRUBS.back * run.pace, n = Math.max(1, b.ate) * (b.king ? 2 : 1);
  b.st = 'dead'; b.t = 0; b.call = 0; run.slain++; run.spreeT = 0.9;
  chips(m.x, m.y + 4, ['#f3e2b4', '#c79a5c', '#8f451f', '#1b2c60', '#8fb4ff'], b.king ? 46 : 15, b.king ? 170 : 110);
  run.rings.push({ x: m.x, y: m.y + 2, r: b.king ? 46 : 17, burst: true, cold: true, dur: 0.3, t: 0 });
  play('squash', run.spree++);
  for (let i = 0; i < n; i++) run.scraps.push({ back: true, x: m.x, y: m.y, v: lane(b) + (i - (n - 1) / 2) * 14, d: back / n, night: b.night / n, k: b.king ? 1.6 : 1.15, t: -i * 0.16, turn: rnd(0, 6) });
  earn(K.gold); run.loot.push({ x: b.x, y: b.y - 6, id: 'gold', door: false, t: 0, dur: 0.5 });
  if (b.king) {
    /* 왕이 쓰러지면 잠깐 시간이 멎고, 광물이 쏟아져 문의 구멍을 메운다 */
    run.slow = 0.4; thud(1); run.push += K.push * T; run.gust = 0.7;
    for (let i = 0; i < 7; i++) { const door = run.paid < run.need; run.loot.push({ x: b.x + (i % 3 - 1) * 9, y: b.y - 8 - (i / 3 | 0) * 7, id: ORES[(3 + i) % 4].id, door, slot: door ? run.paid++ : 0, t: -i * 0.12, dur: 0.6 }); }
    say('왕밤벌레를 잡았다');
  } else if (run.bugs.some(o => o !== b && !o.king && o.st !== 'dead')) return;
  else if (run.spree > 1) { run.push += GRUBS.all * T; run.gust = 0.5; }   // 떼를 다 잡았다
  play('cheer'); for (const u of run.heroes) if (!u.down) u.joy = 0.9;
}
const known = () => { run.meet = null; save.met = 1; keep(); };   // 밤벌레를 어떻게 잡는지 알았다
/* 벌레 b를 덮치라고 시킨다. 이미 잡을 만큼 뛰어들고 있으면 더 부르지 않는다 */
function call(b) {
  if (!up(b)) return;
  if (run.meet) known();
  if (b.due < b.hp && b.call < (b.king ? 3 : 1)) { b.call++; play('mark'); }
}
function hunt() {
  for (const b of run.bugs) while (up(b) && b.call > 0 && b.due < b.hp) {
    const u = run.heroes.filter(v => here(v) && !v.plant).sort((p, q) => far(p, b) - far(q, b))[0];
    if (!u) return;
    b.call--; pounce(u, b);
  }
}
/* 뛰어들어 한 대 후려친다 */
function pounce(u, b) {
  const dx = u.x - b.x, dy = u.y - b.y, d = Math.hypot(dx, dy) || 1, r = b.king ? 20 : 10.5, pow = u.mine * might(u) * CFG.pounce;
  let p = { x: b.x + dx / d * r, y: b.y + dy / d * r };
  if (solid(Math.floor(p.x / T), Math.floor(p.y / T))) { const i = run.around.map(k => b.i + k).filter(j => run.kind[j] === FLOOR).sort((j, k) => far(run.mid[j], u) - far(run.mid[k], u))[0]; p = i === undefined ? { x: b.x, y: b.y + 6 } : run.mid[i]; }
  b.due += pow; u.ore = -1; u.leaving = u.called = false;
  leap(u, p, () => {
    b.due -= pow; u.act = 'dig'; u.aim = Math.atan2(b.y - u.y, b.x - u.x); u.work = 0.4; u.swing = CHIP; u.think = 0.16;
    if (Math.abs(b.x - u.x) > 2) u.face = Math.sign(b.x - u.x);
    if (up(b)) hitBug(b, pow);
  }, 0, 0.12 + Math.min(0.16, d / 900));
}

/* ================= 연장 ================= */
/* 다음에 할 일을 정한다. 부른 자리로 모이기, 찍어 준 광물, 문으로 달아나기, 알아서 캐기 차례로 따진다 */
function plan(u) {
  scout(u);
  if (u.called) {
    /* 부른 자리에 닿았거나, 거기가 먼저 온 동료로 차 있으면 다시 알아서 움직인다 */
    const o = run.call, d = far(u, o); let to = -1, low = 1e8;
    for (const i of [o.i, ...run.around.map(k => o.i + k)]) if (run.kind[i] === FLOOR && cost[i] < 1e8) { const v = far(run.mid[i], o) * 0.03 + cost[i] * 0.3 + (run.heroes.some(w => w !== u && here(w) && cellOf(w) === i && !w.moving) ? 1.5 : 0); if (v < low) { low = v; to = i; } }
    if (to < 0 || d < 9 || cellOf(u) === to || run.clock - o.at > 5) u.called = false;
    else { u.leaving = false; u.ore = -1; u.path = route(to); return; }
  }
  const old = u.ore, power = u.mine * might(u) * (u.rush > 0 ? FLURRY : 1), digTime = i => run.hp[i] / power;
  let best = -1, spot = -1, low = 1e8;
  const weigh = (i, extra) => { const s = spotFor(i, u); if (s >= 0 && spotCost + extra < low) { low = spotCost + extra; best = i; spot = s; } };
  const go = () => { u.leaving = false; u.ore = best; u.spot = spot; u.path = route(spot); };
  const door = run.pair >= 0 && cost[run.pair] < cost[run.hatch] ? run.pair : run.hatch, out = () => { u.leaving = true; u.ore = -1; u.path = route(door); };
  if (u.burn > 0.18 && run.open) return out();
  /* 옆에 있는 벌레가 한 입 먹고 나면 시키지 않아도 덮친다. 먹히기 전에 잡는 것은 손의 몫이다 */
  if (!run.leave && !run.marks.includes(u.ore)) {
    const b = run.bugs.filter(o => o.st === 'sit' && o.ate > 0 && o.due < o.hp && far(o, u) < (o.king ? GRUBS.sense * 1.6 : GRUBS.sense)).sort((p, q) => far(p, u) - far(q, u))[0];
    if (b) return pounce(u, b);
  }
  /* 거의 다 캔 것은 마저 캔다 */
  if (old >= 0 && run.kind[old] === ORE && u.work > 0 && digTime(old) < 0.5 && !run.leave) { best = old; spot = u.spot; return go(); }
  /* 손으로 찍은 광물. 하나면 다 같이 달려들고 여럿이면 나눠 맡는다 */
  for (const i of run.marks) weigh(i, run.heroes.filter(v => v !== u && here(v) && v.ore === i).length * 1.4 - (i === old ? 0.6 : 0));
  if (best >= 0) return go();
  if (run.open && (run.leave || cost[door] + CFG.hurry > eta())) return out();
  /* 알아서 캘 때는 다 캐기 전에 빛에 덮일 것을 피한다. 욕심은 사람이 낸다 */
  const pals = run.heroes.filter(v => v !== u && here(v) && v.ore >= 0).map(v => [v.ore, run.mid[v.spot]]);
  for (const bold of [false, true]) {
    for (let i = 0; i < N; i++) {
      if (run.kind[i] !== ORE) continue;
      const s = spotFor(i, u), end = spotCost + digTime(i), lose = s >= 0 && veil(run.mid[i]) > end && veil(run.mid[s]) > end ? 0 : run.pace * end;
      if (s < 0 || run.dim[i] - lose < (bold ? 0 : 6) || run.dim[s] - lose < (bold ? -6 : 8)) continue;
      const v = end - run.what[i].gold * 0.01 - (i === old ? 0.7 : 0) + pals.reduce((n, [o, q]) => { const d = far(run.mid[s], q); return n + (o === i ? 1.2 : 0) + (d < 8 ? 3 : d < 20 ? 1.5 : d < 28 ? 0.6 : 0); }, 0);
      if (v < low) { low = v; best = i; spot = s; }
    }
    if (best >= 0) return go();
    if (run.open) return out();
  }
  /* 할 일이 없으면 가장 어두운 데로 물러선다 */
  let hide = cellOf(u), top = -1e9;
  for (let j = 0; j < N; j++) if (run.kind[j] === FLOOR && cost[j] < 1e8 && run.dim[j] - cost[j] * 6 > top) { top = run.dim[j] - cost[j] * 6; hide = j; }
  u.leaving = false; u.ore = -1; u.path = route(hide);
}
/* 걸은 만큼 콩콩 뛰고, 보는 것 쪽으로 눈을 돌린다. 그림에만 쓴다 */
function liven(u, dt, went) {
  u.t += dt;
  for (const k of ['work', 'glow', 'joy']) u[k] = Math.max(0, u[k] - dt);
  u.fell = u.down ? Math.min(1, u.fell + dt / 0.22) : 0;
  if (went > 0.05) u.gait += went / 11;
  else if (u.gait % 1) u.gait = Math.min(Math.ceil(u.gait), u.gait + dt * 4.5);
  if (u.work > 0 && u.act) u.turn += dt * 7;
  if ((u.blink -= dt) < -0.12) u.blink = rnd(1.6, 4.5);
  u.wind += ((went > 0.05 || u.trip ? 1 : 0) - u.wind) * Math.min(1, dt * 8);
  /* 빛에 닿으면 빛을 돌아본다 */
  const p = u.burn > 0 ? { x: u.x - run.nx * 40, y: u.y - run.ny * 40 } : u.leaving ? run.gate : u.ore >= 0 ? run.mid[u.ore] : null;
  const d = p ? Math.hypot(p.x - u.x, p.y - u.y) || 1 : 1, w = Math.min(1, dt * 12);
  u.eye[0] += ((p ? (p.x - u.x) / d : u.face * 0.5) - u.eye[0]) * w;
  u.eye[1] += ((p ? (p.y - u.y) / d : 0) - u.eye[1]) * w;
}
function stepHero(u, dt) {
  u.moving = u.near = false;
  if (u.down) return;
  if (u.cool > 0 && (u.cool -= dt) <= 0) { u.cool = 0; u.glow = 1; play('ready'); }
  if (u.in) { const h = run.gate, q = Math.min(1, dt * 16); u.x += (h.x - u.x) * q; u.y += (h.y - 3 - u.y) * q; u.sink = Math.min(1, u.sink + dt / 0.15); return; }
  if (u.trip) return;
  for (const k of ['rush', 'tea', 'spin']) u[k] = Math.max(0, u[k] - dt);
  if (u.plant > 0) { if ((u.plant -= dt) <= 0) unplant(u); return; }
  /* 빛 속에서는 잠깐밖에 못 버틴다. 넘기면 도깨비가 떠나고 그냥 연장이 된다 */
  if (dark(u) < -1) {
    if (!u.burn) play('burn');
    u.burn += dt; u.think = Math.min(u.think, 0.07);
    if (Math.random() < dt * 22) run.bits.push({ x: u.x + rnd(-5, 5), y: u.y, z: rnd(2, 14), vx: 0, vy: 0, vz: rnd(18, 40), up: true, life: rnd(0.25, 0.5), col: pickOne([PAPER, '#ffd76a', '#8a8f98']), s: rnd(0.9, 1.9), a: rnd(0, 6), va: rnd(-6, 6) });
    if (u.burn >= u.stand) return caught(u);
  } else u.burn = Math.max(0, u.burn - dt * 2);
  u.swing = Math.max(0, u.swing - dt * (u.rush > 0 ? FLURRY : 1));
  if (run.teach === 1 || run.meet) return;   // 처음 하는 사람이 누를 때까지 기다린다
  if ((u.think -= dt) <= 0) { u.think = rnd(0.14, 0.24); plan(u); }
  if (u.leaving && run.open && (isDoor(cellOf(u)) || far(u, run.gate) < 9)) { u.in = true; u.burn = 0; play('hop'); return; }
  if (u.path.length) follow(u, dt);
  else if (u.ore >= 0 && (run.kind[u.ore] === ORE || run.kind[u.ore] === KEG)) swingAt(u, u.ore, dt);
}
function caught(u) {
  Object.assign(u, { down: true, gone: false, burn: 0, rush: 0, tea: 0, spin: 0, ore: -1, path: [], act: '', work: 0, fell: 0, leaving: false, called: false });
  run.lost++; thud(0.5);
  chips(u.x, u.y - 4, [u.skin.col, u.skin.lit, PAPER], 12, 80);
  play('fall'); say(`${u.h.name}, 빛에 잡혔다`);
}

/* ================= 스킬 =================
   카드를 누르면 알아서 좋은 데에 쓴다. 숫자 자판을 누르면 마우스가 가리키는 자리(p) 둘레에서 먼저 찾고, 거기에 쓸 데가 없으면 알아서 쓴다 */
const SLOW = 0.12;   // 스킬을 쓰는 순간 시간이 흐르는 빠르기
const ores = () => { const a = []; for (let i = 0; i < N; i++) if (run.kind[i] === ORE) a.push(i); return a; };
/* 지금 캐면 얼마나 좋은가. 금빛 띠 안의 것과 손으로 찍은 것을 먼저 친다 */
const prize = i => bugAt(i) ? (run.bugs.some(b => b.i === i) ? 2.4 : 0.7) : run.kind[i] === KEG ? 2 : run.kind[i] !== ORE ? 0 : run.what[i].gems * (golden(i) ? 2 : 1) + run.what[i].gold * 0.012 + (run.what[i].push ? 1 : 0) + (run.marks.includes(i) ? 1.5 : 0);
const bestOres = (n, p) => {
  const worth = new Map([...ores(), ...run.bugs.filter(up).map(b => b.i)].map(i => { const d = p ? far(run.mid[i], p) : 0; return [i, prize(i) + (p && d < CFG.aim ? 20 - d * 0.08 : 0)]; }));
  return [...worth.keys()].sort((a, b) => worth.get(b) - worth.get(a) || run.dim[a] - run.dim[b]).slice(0, n);
};
const nine = i => [i, ...run.around.map(d => i + d)];
const FLY = 0.3, FUSE = 0.5, HOME = 0.3;   // 폭탄이 날아가고, 터지고, 돌아오는 시각과 시간
/* 뛰어서 자리를 옮긴다. 다 가면 then을 한다 */
const leap = (u, p, then, wait = 0, dur = 0.17) => { u.trip = true; u.path = []; if (Math.abs(p.x - u.x) > 2) u.face = Math.sign(p.x - u.x); run.trips.push({ kind: 'leap', u, x0: u.x, y0: u.y, x1: p.x, y1: p.y, t: -wait, dur, then }); };
const floors = f => { let best = -1, low = 1e9; for (let i = 0; i < N; i++) if (run.kind[i] === FLOOR) { const s = f(i); if (s < low) { low = s; best = i; } } return best; };
const floorsBy = (p, f) => { const i = p ? floors(j => { const d = far(run.mid[j], p); return d > CFG.aim ? 1e9 : f(j) + d * 0.08; }) : -1; return i >= 0 ? i : floors(f); };

/* 쓸 데가 없으면 false를 돌려준다. lit에는 스킬이 닿는 칸을 담는다(스킬을 쓰는 순간 그것만 밝다) */
const SKILLS = {
  miner(u, v, lit) {
    if (!ores().length) return false;
    if (u.ore >= 0) lit.push(u.ore);
    u.rush = v; u.think = 0;
    ring(u.x, u.y, 20, u.skin.lit);
    play('card');
  },
  sword(u, v, lit, p) {
    const gain = j => run.around.reduce((s, d) => s + prize(j + d), 0), i = floorsBy(p, j => run.dim[j] < 0 || !gain(j) ? 1e9 : far(run.mid[j], u) * 0.004 - gain(j));
    if (i < 0) return false;
    const hit = run.around.map(d => i + d);
    lit.push(...hit.filter(j => run.kind[j] === ORE));
    leap(u, run.mid[i], () => { u.spin = 0.42; ring(u.x, u.y, 30, u.skin.lit, 0.3); for (const j of hit) hitTile(j, v); play('slash'); }, CFG.focus * SLOW);
  },
  shield(u, v, lit, p) {
    /* 가리킨 줄을 막는다. 가리키지 않았으면 문이 급할 때는 문 앞을, 아니면 동료들 앞을 막는다 */
    const pals = run.heroes.filter(w => w !== u && here(w)), h = run.gate, mean = k => pals.reduce((s, w) => s + w[k], 0) / pals.length;
    const to = lane(p || (run.open || !pals.length || dark(h) < 48 ? h : { x: mean('x'), y: mean('y') }));
    const i = floors(j => { const d = reach(run.mid[j]) - run.light; return d < 3 || isDoor(j) ? 1e9 : Math.abs(lane(run.mid[j]) - to) * 1.3 + Math.abs(d - 10); });
    if (i < 0) return false;
    leap(u, run.mid[i], () => { u.plant = v; u.burn = 0; run.shades.push({ u: reach(u) - 4, v: lane(u), w: CFG.shade, by: u }); for (let n = 0; n < 2; n++) ring(u.x, u.y, 40, u.skin.lit, 0.5, n * 0.12); play('gong'); });
  },
  mage(u, v) {
    run.push += v * T; run.gust = 0.7;
    play('wind');
  },
  clock(u, v) {
    run.hold += v;
    ring(u.x, u.y, 70, u.skin.lit, 0.6); ring(u.x, u.y, 70, u.skin.lit, 0.6, 0.15);
    play('stop');
  },
  healer(u, v) {
    const lost = run.heroes.filter(w => w.down).sort((a, b) => b.mine - a.mine)[0];
    if (lost) {
      const i = floors(j => j === cellOf(u) || run.dim[j] < 6 ? 1e9 : far(run.mid[j], u) + (busy[j] ? 20 : 0)), p = run.mid[i < 0 ? cellOf(u) : i];
      if (lost.gone) Object.assign(lost, { x: u.x, y: u.y });
      Object.assign(lost, { down: false, gone: false, in: false, sink: 0, burn: 0, fell: 0 });
      leap(lost, p, () => { ring(p.x, p.y, 20, u.skin.lit); lost.think = 0; }, 0.1);
      say(`${lost.h.name}, 다시 깨어났다`);
    }
    for (const w of run.heroes) if (!w.down) { w.tea = v; w.burn = 0; w.think = 0; steam(w); ring(w.x, w.y, 15, u.skin.lit); }
    play('pour');
  },
  bomber(u, v, lit, at) {
    let best = -1, top = 0;
    for (const near of at ? [true, false] : [false]) for (let r = 1; r < H - 1 && !(best >= 0 && !near && at); r++) for (let c = 1; c < W - 1; c++) {
      const i = r * W + c, d = near ? far(run.mid[i], at) : 0, s = nine(i).reduce((n, j) => n + prize(j), 0) - (run.dim[i] < -8 ? 99 : 0), q = s - d * 0.08;
      if (d < CFG.aim * 0.75 && s > 0 && (best < 0 || q > top)) { top = q; best = i; }
    }
    if (best < 0) return false;
    lit.push(...nine(best).filter(j => run.kind[j] === ORE));
    const p = run.mid[best];
    u.trip = true; u.ore = -1; u.think = 0;
    run.trips.push({ kind: 'bomb', u, x0: u.x, y0: u.y, x1: p.x, y1: p.y, t: 0, dmg: v, cells: nine(best) });
    play('shoot');
  },
  archer(u, v, lit, p) {
    const list = bestOres(3, p);
    if (!list.length) return false;
    lit.push(...list);
    list.forEach((i, n) => run.shots.push({ i, x0: u.x, y0: u.y - 13, t: -n * 0.08, dmg: v }));
    if (Math.abs(run.mid[list[0]].x - u.x) > 2) u.face = Math.sign(run.mid[list[0]].x - u.x);
    u.act = 'aim'; u.work = 0.4;
    play('shoot');
  },
  mole(u, v, lit, p) {
    const list = bestOres(Math.floor(v + 0.001), p);
    if (!list.length) return false;
    lit.push(...list);
    const dirt = [run.th.rock, run.th.edge, run.th.floor], x = u.x, y = u.y, last = run.mid[list.at(-1)];
    chips(x, y, dirt, 16, 66);
    u.trip = u.hide = true; u.ore = -1; u.think = 0;
    list.forEach((i, n) => later(0.16 + n * 0.14, () => { const p = run.mid[i]; chips(p.x, p.y, dirt, 10, 66); ring(p.x, p.y, 15, u.skin.lit); hitTile(i, 9999); }));
    /* 빛에서 먼 곳으로 돌아 나온다 */
    later(0.22 + list.length * 0.14, () => { u.trip = u.hide = false; const p = dark(last) > 14 && run.kind[cellOf(last)] === FLOOR ? last : { x, y }; u.x = p.x; u.y = p.y; chips(u.x, u.y, dirt, 12, 60); });
    play('crash');
  },
  robot(u, v, lit, p) {
    let best = null, top = 0;
    for (const [across, n] of [[true, H], [false, W]]) for (let k = 1; k < n - 1; k++) {
      let s = 0;
      for (let j = 1; j < (across ? W : H) - 1; j++) s += prize(across ? k * W + j : j * W + k);
      if (p && s > 0) { const d = Math.abs((across ? p.y : p.x) / T - 0.5 - k); if (d < 1) s += 100 - d * 4; }   /* 가리킨 줄이 먼저다 */
      if (s > top) { top = s; best = { across, k }; }
    }
    if (!best) return false;
    const len = (best.across ? W : H) * T, rev = (best.across ? u.x : u.y) > len / 2;
    for (let j = 1; j < len / T - 1; j++) { const i = best.across ? best.k * W + j : j * W + best.k; if (run.kind[i] === ORE) lit.push(i); }
    u.trip = true; u.ore = -1; u.think = 0;
    run.trips.push({ kind: 'bore', u, x0: u.x, y0: u.y, ...best, pos: rev ? len - T : T, way: rev ? -1 : 1, len, dmg: v, hit: new Set(), t: 0 });
    thud(0.5);
    play('drill');
  },
};
/* 솥뚜껑이 버티기를 끝내면 어두운 곳으로 뛰어 돌아간다 */
function unplant(u) {
  run.shades = run.shades.filter(s => s.by !== u); u.plant = 0; u.think = 0;
  const h = run.gate, i = floors(j => dark(run.mid[j]) < 4 ? 1e9 : far(run.mid[j], h));
  if (i >= 0) leap(u, run.mid[i]);
}
const TEA = ['#c8813a', '#8f5520'];
const steam = p => { for (let i = 0; i < 6; i++) run.bits.push({ x: p.x + rnd(-7, 7), y: p.y, z: rnd(4, 16), vx: 0, vy: 0, vz: rnd(14, 30), up: true, life: rnd(0.35, 0.7), col: pickOne([PAPER, TEA[0]]), s: rnd(1, 2), a: rnd(0, 6), va: rnd(-6, 6) }); };
/* 카드에서 그 연장으로 도깨비불이 날아간다 */
function beam(u) {
  const card = run.toy ? null : $('hand-' + u.id)?.getBoundingClientRect(), box = $('app').getBoundingClientRect();
  if (card?.width) run.beam = { u, x: ((FLAT.matches ? card.right : card.left + card.width / 2) - box.left) / win.k - win.x, y: ((FLAT.matches ? card.top + card.height / 2 : card.top) - box.top) / win.k - win.y, t: 0 };
}
const still = () => !run || run.end || run.slide || run.wide || run.shut;
const shiver = el => { if (el && !calm) el.animate([0, -5, 5, -3, 0].map(x => ({ transform: `translateX(${x}px)` })), 180); };
/* 스킬을 쓴다. p는 마우스가 가리키는 자리다 */
function use(id, p = null) {
  const u = run?.heroes.find(v => v.id === id);
  if (!u || still()) return false;
  /* 아직 못 쓰는 카드는 도리질만 한다 */
  if (!here(u) || u.plant > 0 || u.cool > 0) { if (!run.toy) shiver($('hand-' + id)); play('no'); return false; }
  const lit = [];
  if (SKILLS[id](u, u.val, lit, p) === false) { play('no'); return false; }
  /* 잠깐 시간을 늦추고, 쓴 연장과 스킬이 닿는 것만 밝힌다 */
  run.focus = { u, lit, t: CFG.focus }; beam(u);
  u.cool = u.h.cool; u.called = false; run.used++;
  if (run.teach === 3) learned();
  return true;
}

/* ================= 한 밤 진행 ================= */
function step(dt) {
  run.clock += dt;
  if (run.beam && (run.beam.t += dt) > 0.3) run.beam = null;
  if (run.slide) {
    for (const u of run.heroes) liven(u, dt, 0);
    if ((run.slide.t += dt) >= CFG.slide) { run.slide = null; for (const u of run.heroes) if (!u.down) { u.joy = 0.5; chips(u.x, u.y, [run.th.edge, run.th.floor], 5, 44); } play('hop'); }
    return;
  }
  if (run.wide) { spread(dt); fx(dt); for (const u of run.heroes) liven(u, dt, 0); return; }
  fx(run.focus ? dt * SLOW : dt);
  if (run.shut) { for (const u of run.heroes) { stepHero(u, dt); liven(u, dt, 0); } if ((run.shut.t -= dt) <= 0) next(); return; }
  if (run.end) {
    run.light += (run.hi + 50 - run.light) * Math.min(1, dt * 2.4);
    for (const u of run.heroes) liven(u, dt, 0);
    if ((run.end.t -= dt) <= 0) finish();
    return;
  }
  if (run.focus) { if ((run.focus.t -= dt) <= 0) run.focus = null; else dt *= SLOW; }
  if (run.slow > 0) { run.slow -= dt; dt *= 0.18; }
  if (run.teach !== 1 && !run.meet) {
    run.time += dt;
    if (!run.late && run.time >= CFG.night) { run.late = true; run.crow = 1.5; play('crow'); say('닭이 울었다'); }
    dawn(dt);
    if (run.link > 0 && (run.link -= dt) <= 0) run.chain = 0;
  }
  const from = run.heroes.map(u => [u, u.x, u.y]);
  for (const u of run.heroes) stepHero(u, dt);
  apart(dt);
  stepBugs(dt);
  for (const t of run.trips) travel(t, dt);
  for (const [u, x, y] of from) liven(u, dt, u.trip || !u.moving ? 0 : Math.hypot(u.x - x, u.y - y));
  for (const s of run.shots) if ((s.t += dt / 0.26) >= 1) { s.done = true; hitTile(s.i, s.dmg); play('slash'); }
  for (const l of [...run.later]) if ((l.t -= dt) <= 0) { l.done = true; l.f(); }
  if (run.call && !run.heroes.some(u => u.called && !u.down)) run.call = null;
  for (const k of ['shots', 'trips', 'later']) run[k] = run[k].filter(s => !s.done);

  const live = run.heroes.filter(u => !u.down);
  if (!live.length) over();
  else if (live.every(u => u.in)) {
    /* 문이 덮이기 직전에 빠져나가면 아슬아슬하게 산 값을 받는다 */
    const left = eta(), near = left < CFG.close, h = run.gate;
    run.lead = clamp(left * CFG.lead, 0, 1.6);
    run.shut = { t: near ? 0.5 : 0.18, near };
    if (near) { run.close++; earn(CFG.thrill(run.floor)); ring(h.x, h.y, 60, GOLD, 0.5); chips(h.x, h.y, [GOLD, PAPER], 26, 150); play('close'); }
    play('slam'); thud(near ? 0.7 : 0.3);
  }
}
/* 연장이 몸으로 하는 스킬: 뛰어가기, 폭탄은 날아가 터지고 돌아오기, 드릴은 한 줄을 뚫고 돌아오기 */
function travel(t, dt) {
  const u = t.u, was = t.t, go = (x0, y0, x1, y1, q) => { q = clamp(q, 0, 1); u.x = x0 + (x1 - x0) * q; u.y = y0 + (y1 - y0) * q; u.up = Math.sin(q * Math.PI) * 24; };
  const land = () => { t.done = true; u.trip = false; u.up = 0; u.think = 0; };
  /* 돌아올 자리가 그새 빛에 덮였으면 터진 자리나 문 쪽의 어두운 곳에 내린다 */
  const back = () => { if (dark({ x: t.x0, y: t.y0 }) < 6) { const h = run.gate, i = floors(j => run.dim[j] < 6 ? 1e9 : far(run.mid[j], { x: t.x1, y: t.y1 }) + far(run.mid[j], h) * 0.5); if (i >= 0) { t.x0 = run.mid[i].x; t.y0 = run.mid[i].y; } } };
  t.t += dt;
  if (t.kind === 'leap') {
    if (t.t < 0) return;
    go(t.x0, t.y0, t.x1, t.y1, t.t / t.dur);
    if (t.t < t.dur) return;
    land(); t.then?.();
    return;
  }
  if (t.kind === 'bomb') {
    if (t.t < FUSE) return go(t.x0, t.y0, t.x1, t.y1, t.t / FLY);
    if (was < FUSE) { blast({ x: t.x1, y: t.y1 }, t.cells, t.dmg); back(); }
    go(t.x1, t.y1, t.x0, t.y0, (t.t - FUSE) / HOME);
    if (t.t >= FUSE + HOME) land();
    return;
  }
  /* 드릴 */
  if (t.back !== undefined) { go(t.x1, t.y1, t.x0, t.y0, (t.t - t.back) / HOME); if (t.t >= t.back + HOME) land(); return; }
  if (t.t < 0.18) return go(t.x0, t.y0, t.across ? t.pos : (t.k + 0.5) * T, t.across ? (t.k + 0.5) * T : t.pos, t.t / 0.18);
  t.pos += t.way * 250 * dt; u.up = 0; u.turn += dt * 12;
  u.x = t.across ? t.pos : (t.k + 0.5) * T; u.y = t.across ? (t.k + 0.5) * T : t.pos;
  if (t.across) u.face = t.way;
  if (t.pos < T || t.pos > t.len - T) { t.back = t.t; t.x1 = clamp(u.x, T, (W - 1) * T); t.y1 = clamp(u.y, T, (H - 1) * T); back(); return; }
  const j = Math.floor(t.pos / T);
  if (!t.hit.has(j)) { t.hit.add(j); hitTile(t.across ? t.k * W + j : j * W + t.k, t.dmg); }
  chips(u.x, u.y, [run.th.edge, run.th.rock], 1, 70);
}
/* 다섯 층마다 굴이 넓어진다. 처음에는 바로 앞 굴만 한 자리만 트여 있다가, 둘레의 바위가 우르르 무너지며 화면이 뒤로 물러난다 */
const WIDE = 1.15;
function widen(w, h, k) {
  const x = (W - w) / 2, y = (H - h) / 2, gone = new Float32Array(N).fill(-1);
  for (let i = 0; i < N; i++) {
    const c = i % W, r = i / W | 0, out = Math.max(x + 0.9 - c, c - (W - 1.9 - x), y + 0.9 - r, r - (H - 1.9 - y));
    if (c > 0 && r > 0 && c < W - 1 && r < H - 1 && out > 0) gone[i] = 0.28 + out * 0.13 + spot(c, r, 260) * 0.3;
  }
  const lid = canvas(win.cv.width, win.cv.height), g = lid.getContext('2d'), z = win.k * win.d;
  g.scale(z, z); g.translate(win.x, win.y); drawRock(g, run.th.night, [-win.x, -win.y, win.w, win.h]);
  run.wide = { t: 0, z: k / win.k, gone, lid };
}
function spread(dt) {
  const o = run.wide, was = o.t;
  o.t += dt;
  if (!was) { play('rumble'); thud(1); }
  for (let i = 0; i < N; i++) if (o.gone[i] > was && o.gone[i] <= o.t) { chips(run.mid[i].x, run.mid[i].y, [run.th.rock, run.th.edge, run.th.face], 7, 80); play('crash'); }
  if (o.t >= WIDE) { run.wide = null; for (const u of run.heroes) if (!u.down) u.joy = 0.6; play('open'); }
}
/* 모두 문으로 뛰어내렸다. 다음 층이 밑에서 밀려 올라온다 */
function next() {
  if (run.toy) { run.done = true; return; }
  const old = canvas(win.cv.width, win.cv.height);
  old.getContext('2d').drawImage(win.cv, 0, 0);
  const w = W, h = H, k = win.k;
  dig(run.floor + 1);
  if (W >= w && H >= h && W + H > w + h) widen(w, h, k);
  for (const u of run.heroes) if (u.down) u.gone = true;
  run.shut = null; run.slide = { t: 0, old };
  if (run.teach === 2) run.teach = 3;
  say(`지하 ${run.floor}층`);
}
function over() {
  run.end = { t: 1.5 }; run.focus = run.beam = null; run.trips = []; run.crow = 9;
  if (!run.toy) play('crow');
}
function fx(dt) {
  for (const k of ['gust', 'bump', 'crow']) run[k] = Math.max(0, run[k] - dt);
  if (run.open && run.open < 1 && !run.shut) run.open = Math.min(1, run.open + dt / 0.16);
  if (run.shut) run.open = Math.max(0.001, run.open - dt / 0.1);
  for (let i = 0; i < N; i++) if (run.jolt[i] > 0) run.jolt[i] -= dt;
  for (const b of run.bits) {
    b.life -= dt; b.a += b.va * dt;
    if (b.up) { b.z += b.vz * dt; continue; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 260 * dt;
    if (b.z < 0) { b.z = 0; b.vx *= 0.6; b.vy *= 0.6; b.vz *= -0.3; b.va *= 0.4; }
  }
  run.bits = run.bits.filter(b => b.life > 0);
  for (const n of run.rings) n.t += dt / n.dur;
  run.rings = run.rings.filter(n => n.t < 1);
  for (const n of run.pops) n.t += dt / 0.7;
  run.pops = run.pops.filter(n => n.t < 1);
  for (const n of run.loot) if ((n.t += dt / n.dur) >= 1) arrive(n);
  run.loot = run.loot.filter(n => n.t < 1);
}

/* ================= 화면 맞추기 ================= */
const mapCv = main.cv;
let dpr = 1, flat = null;
const size = (cv, w, h) => { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; };
/* 창 v에 cols x rows칸짜리 굴이 다 들어오는 가장 큰 배율을 고른다. 바깥 벽은 반만 보인다. pad는 판과 카드에 가려지는 폭 [왼쪽, 위, 아래] */
function frame(v, w, h, cols, rows, [left, top, low] = [0, 0, 0]) {
  const wide = w - left, tall = h - top - low;
  v.d = dpr; v.k = Math.min(wide / ((cols - 1) * T), tall / ((rows - 1.25) * T));
  v.w = w / v.k; v.h = h / v.k; v.mid = [left + wide / 2, top + tall / 2]; v.x = v.mid[0] / v.k - cols * T / 2; v.y = v.mid[1] / v.k - rows * T / 2 - 1;
  v.roof = top / v.k - v.y; v.left = left / v.k - v.x; v.right = v.w - v.x;
  size(v.cv, w, h);
}
const purse = { x: 0, y: 0 };   // 남은 광물이 날아가는 엽전 자리
/* 지금 굴이 판과 카드에 가리지 않고 다 들어오게 맞춘다 */
function lens() {
  const box = $('app').getBoundingClientRect(), r = $('coin').getBoundingClientRect(), hand = $('hand');
  frame(main, box.width, box.height, W, H, [FLAT.matches ? hand.offsetWidth : 0, $('hud').offsetHeight, FLAT.matches ? 0 : hand.offsetHeight]);
  purse.x = (r.left - box.left + 12) / main.k - main.x; purse.y = (r.top - box.top + r.height / 2) / main.k - main.y;
}
function fit() {
  const box = $('app').getBoundingClientRect();
  if (!box.width || !box.height) return;
  /* 아주 큰 화면에서는 화소를 조금 아껴야 움직임이 끊기지 않는다 */
  dpr = clamp(Math.min(window.devicePixelRatio || 1, Math.sqrt(5e6 / (box.width * box.height))), 1, 3);
  if (mode === 'lobby') { if (flat !== FLAT.matches) lobby(); flat = FLAT.matches; size(sceneCv, box.width, box.height); build(box); scene(performance.now() / 1000); if (shows('box')) stand(); } else if (run) { lens(); drawMap(); }
  if (!$('panel').hidden) restage();
}

/* ================= 그리기 ================= */
/* 글자. 오른쪽 아래로 두께가 보인다 */
function carve(g, str, x, y, px, col, deep) {
  g.font = `800 ${px}px Yeonjang,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = deep;
  for (let i = 9; i > 0; i--) g.fillText(str, x + i * px * 0.011, y + i * px * 0.018);
  g.fillStyle = col; g.fillText(str, x, y);
}
/* 연장이 지금 어떤 자세인지. 맞는 순간(q=0) 앞으로 확 쏠렸다가 다시 쳐든다 */
function poseOf(u) {
  const act = TOOLS[u.id].act, dig = u.act === 'dig', how = dig && (act === 'aim' || act === 'wave') ? 'bump' : u.act === 'aim' ? 'aim' : act;
  const hot = u.burn > 0 && !u.down, p = { x: u.x, y: u.y + 5, up: u.up, tilt: 0, sx: 1, sy: 1 }, s = { ...(hot && (calm || u.t % 0.14 < 0.08) ? u.hot : u.skin), flip: u.face < 0, turn: u.turn, pull: 0 };
  const w = Math.min(1, u.work * 5), q = w > 0 ? clamp((CHIP - u.swing) / CHIP, 0, 1) : 1, hit = w > 0 ? (1 - q) ** 2 : 0;
  let along = 0;
  if (w > 0 && !run.end) {
    if (how === 'swing') { p.tilt = u.face * (hit * 1.05 - (1 - hit) * 0.36 * w); along = hit * 3; }
    if (how === 'bump') { p.tilt = u.face * hit * 0.32; along = hit * 6.5 - (1 - hit) * 1.4 * w; }
    if (how === 'aim') { s.pull = w * q; along = -hit * 2.4; }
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
  if (u.moving) p.tilt += u.face * (u.leaving || hot ? 0.22 : 0.1);
  p.sy = u.moving ? 0.94 + hop * 0.1 : 1 + Math.sin(u.t * 2.6) * 0.012;
  if (hot && !calm) p.x += Math.sin(u.t * 70) * 0.7;
  if (u.spin > 0) p.tilt = u.face * (1 - u.spin / 0.42) * Math.PI * 4;
  /* 솥뚜껑은 빛 쪽으로 몸을 기울여 버틴다 */
  if (u.plant > 0) { p.sx = 1.34; p.sy = 1.24; p.tilt = -run.nx * 0.2 * u.face * u.face + (calm ? 0 : Math.sin(u.t * 34) * 0.03); }
  for (const t of run.trips) if (t.u === u) {
    if (t.kind === 'bomb') { p.tilt = u.face * Math.min(1, t.t / FLY) * Math.PI * 2; if (t.t > FLY && t.t < FUSE) p.sx = p.sy = 1 + (t.t - FLY) * 1.4; if (t.t > FUSE) p.tilt = 0; if (t.t > FLY && t.t < FUSE && t.t % 0.1 < 0.05) Object.assign(s, u.hot); }
    if (t.kind === 'bore' && !t.back && t.t > 0.18) { p.sx = p.sy = 1.15; if (!t.across) { p.tilt = u.face * t.way * 1.2; p.x -= Math.sin(p.tilt) * 13.8; p.y -= (1 - Math.cos(p.tilt)) * 13.8; } }
  }
  /* 문으로 뛰어들 때는 작아지며 사라지고, 새 층에서는 위에서 떨어진다 */
  if (u.in) { const q = 1 - u.sink; p.sx = p.sy = Math.max(0.01, q); p.up += Math.sin(q * Math.PI) * 9; p.tilt = u.face * u.sink * 0.8; }
  if (run.slide) { const q = clamp(run.slide.t / CFG.slide, 0, 1); p.up += (1 - q * q) * 64; p.sy = 1.12; }
  const lie = u.down ? ease(u.fell) : 0;
  if (lie > 0) { p.tilt = u.face * 1.42 * lie; p.up = Math.sin(lie * Math.PI) * 5; p.sx = p.sy = 1; if (u.down) Object.assign(s, u.cold); }
  const scared = hot || (u.leaving && eta() < 2);
  s.look = [u.eye[0] * u.face, u.eye[1]];
  s.lid = u.blink < 0 && !scared ? 1 : 0;
  s.slant = u.rush > 0 || u.plant > 0 || run.marks.includes(u.ore) ? 0.34 : scared ? -0.3 : 0;
  if (scared) s.wide = 1.16;
  if ((u.joy > 0 || u.in) && !scared) s.joy = true;   // 해냈을 때는 웃는다
  if (!u.down && !u.in && !u.trip && u.cool <= 0 && !run.toy) s.fire = calm ? 1 : 1 + u.t;   // 스킬을 쓸 수 있으면 눈에 파란 불이 붙는다
  s.form = u.form; s.t = calm ? 0.7 : u.t; s.wind = u.wind;
  s.still = lie > 0.4;   // 빛에 잡히면 도깨비가 떠나 그냥 연장이 된다
  p.s = s;
  return p;
}
/* 벌레의 지금 모습 */
function wormOf(b) {
  const q = b.t, s = { flip: b.face < 0, open: b.open, fat: b.king ? Math.min(0.6, b.ate * 0.15) : b.ate / GRUBS.bites, sway: calm ? 0 : Math.sin(run.clock * 3.4 + b.wob) * 0.7, rise: 1 };
  if (b.king) s.king = b.hp / b.max;
  if (b.st === 'rise') { const z = clamp(q / (b.king ? 0.3 : 0.18), 0, 1); s.rise = z < 1 ? z * 1.12 : 1; }
  if (b.st === 'flee') s.rise = Math.max(0, 1 - q / 0.28);
  if (run.clock - (b.chew ?? -9) < 0.42) s.sway += Math.sin((run.clock - b.chew) * 38) * 0.5;
  if (b.jolt > 0 || b.st === 'dead') s.dizzy = true;
  return s;
}
function drawWorm(g, b, s) {
  const chew = clamp(1 - (run.clock - (b.chew ?? -9)) / 0.3, 0, 1), hit = b.jolt / 0.16, die = b.st === 'dead' ? clamp(b.t / (b.king ? 0.45 : 0.14), 0, 1) : 0, k = CFG.size * (b.king ? BIG : 1);
  if (die >= 1) return;
  g.save(); g.translate(b.x + (calm ? 0 : Math.sin(run.clock * 90) * hit * 1.4), b.y); g.scale(k * (1 + chew * 0.16 + hit * 0.14 + die * 0.5), k * (1 - chew * 0.14 - hit * 0.16 + die * 0.3)); drawGrub(g, s, run.ink, run.th.night); g.restore();
}
const showing = u => !u.hide && !u.gone && !(u.in && u.sink >= 1);
function castHero(g, u, p) {
  const k = CFG.size;
  g.save(); g.translate(p.x + p.up * SUN[0], p.y + p.up * SUN[1]); g.scale(k * (u.in ? p.sx : 1), k * p.sy);
  castTool(g, u.id, { ...p.s, tilt: p.tilt }, DIM);
  g.restore();
  if (!u.down && p.up < 6) cut(g, TREAD, DIM, p.x, p.y, k);
}
function drawHero(g, u, p) {
  const k = CFG.size;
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
/* 연장 머리 위에 뜨는 것: 빛 속에서 버틸 시간, 막 다 된 스킬 */
function drawAbove(g, u, p) {
  if (u.down || u.in || u.trip) return;
  const x = clamp(p.x, win.left + 11, win.right - 11), y = Math.max(win.roof + 9, p.y - p.up + u.top * CFG.size - 6);
  if (u.burn > 0) {
    const q = clamp(1 - u.burn / u.stand, 0, 1);
    cut(g, block(x - 9, y - 1, x + 9, y + 3.6, 0.8), INK); cut(g, block(x - 8, y, x - 8 + Math.max(0.6, 16 * q), y + 2.6), u.t % 0.24 < 0.12 ? RED : PAPER);
  } else if (u.plant > 0) { cut(g, block(x - 9, y - 7, x + 9, y - 2.4, 0.8), INK); cut(g, block(x - 8, y - 6, x - 8 + Math.max(0.6, 16 * u.plant / u.val), y - 3.4), u.skin.lit); }
  else if (u.glow > 0 && !run.toy && !run.slide) drawFire(g, x, y + 1, 1.1 * Math.min(1, u.glow * 2), calm ? 0 : u.t);
}
function drawShot(g, s) {
  if (s.t < 0) return;
  const p = run.mid[s.i], q = s.t, x = s.x0 + (p.x - s.x0) * q, y = s.y0 + (p.y - s.y0) * q - Math.sin(q * Math.PI) * 12;
  cut(g, nick(x, y, x - (p.x - s.x0) * 0.16, y - (p.y - s.y0) * 0.16 + (0.5 - q) * 6, 3), 'rgba(255,246,224,.5)');
  cut(g, blob(x, y, 3.2, 7), run.th.face); cut(g, blob(x - 0.7, y - 0.8, 2.1, 6), PAPER);
}
function drawRing(g, r) {
  if (r.t < 0) return;
  const q = ease(r.t);
  if (r.burst && r.cold) {
    /* 벌레가 터지는 자국: 남빛 별 */
    [[1, '#1b2c60'], [0.76, '#8fb4ff'], [0.5, PAPER]].forEach(([k, col], n) => { const R = r.r * k * (0.5 + q * 0.7) * (r.t > 0.5 ? 1 - (r.t - 0.5) * 2 : 1), p = []; if (R <= 0) return; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + n * 0.2, l = R * (i % 2 ? 0.5 : 1) * WOB[(i * 5 + n) % 12]; p.push(Math.cos(a) * l, Math.sin(a) * l * 0.9); } cut(g, p, col, r.x, r.y); });
    return;
  }
  if (r.burst) {
    /* 폭발: 뾰족한 덩어리 넷이 차례로 커졌다 사라진다 */
    [[1, '#17191c'], [0.8, '#e06c1e'], [0.55, GOLD], [0.3, PAPER]].forEach(([k, col], n) => {
      const R = r.r * k * (0.45 + q * 0.75) * (r.t > 0.55 ? 1 - (r.t - 0.55) * 1.9 : 1), p = [];
      if (R <= 0) return;
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + n * 0.3, l = R * (i % 2 ? 0.62 : 1) * WOB[(i * 5 + n) % 12]; p.push(Math.cos(a) * l, Math.sin(a) * l * 0.86); }
      cut(g, p, col, r.x, r.y);
    });
    return;
  }
  const R = 5 + r.r * q, w = 1 + 5 * (1 - r.t), a = blob(0, 0, R, 14, 0.2, SQUASH), b = blob(0, 0, Math.max(0.1, R - w), 14, 0.2, SQUASH), hole = [];
  for (let i = b.length - 2; i >= 0; i -= 2) hole.push(b[i], b[i + 1]);
  shapes(g, [a, hole], r.x, r.y + 4); g.fillStyle = r.col; g.fill();
}
/* 손으로 찍은 광물을 감싸는 네 귀퉁이 */
function drawMark(g, p, t, n, size = 8.6) {
  const r = size + (calm ? 0 : Math.sin(t * 9) * 0.9);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const [col, o] of [[INK, 0.9], [n ? PAPER : FIRE, 0]]) {
    const x = p.x + sx * r + o, y = p.y + sy * r + o;
    cut(g, [x, y, x - sx * 5.4, y, x - sx * 5.4, y - sy * 2.2, x - sx * 2.2, y - sy * 2.2, x - sx * 2.2, y - sy * 5.4, x, y - sy * 5.4], col);
  }
}
/* 마우스가 가리키는 것을 밝힌다. 광물에는 지금 캐면 얼마인지도 뜬다. 금빛 띠에 들면 값이 불어난다 */
function drawPoint(g) {
  const p = !paused && !still() && aimed(), o = p && under(p); if (!o) return;
  const t = run.clock * 0.6;
  if (o.bug) return void (!o.bug.call && !o.bug.due && drawMark(g, { x: o.bug.x, y: o.bug.y - (o.bug.king ? 18 : 8) }, t, 1, o.bug.king ? 22 : 11));
  if (o.door) return void (run.open >= 1 && !run.leave && drawMark(g, run.gate, t, 1, 15));
  if (o.floor >= 0) { const m = run.mid[o.floor]; for (const [col, d] of [[INK, 0.8], [PAPER, 0]]) for (const k of [-1, 1]) { cut(g, [k * 2, d, k * 5, d - 1.1, k * 5, d + 1.1], col, m.x + d, m.y + d); cut(g, [d, k * 2, d - 1.1, k * 5, d + 1.1, k * 5], col, m.x + d, m.y); } return; }
  const m = run.mid[o.ore], w = run.what[o.ore];
  if (!run.marks.includes(o.ore)) drawMark(g, m, t, 1);
  if (run.kind[o.ore] !== ORE) return;
  const hot = golden(o.ore), n = w.gold * (hot ? Math.min(CFG.most, 2 + run.chain) : 1), q = 3.8 / win.k, px = 6.2 * q;   // 굴이 커져도 글자는 늘 같은 크기로 보인다
 
  g.font = `800 ${px}px Yeonjang,sans-serif`; const wide = g.measureText(n).width + px * 1.24 + 4.4 * q, x = clamp(m.x, win.left + wide / 2 + 1, win.right - wide / 2 - 1), y = Math.max(win.roof + 7 * q, m.y - 15 - 2 * q);
  cut(g, block(x - wide / 2, y - 4.9 * q, x + wide / 2, y + 4.9 * q, 1.6 * q), hot ? RED : INK);
  g.save(); g.translate(x - wide / 2 + 5.2 * q, y); g.scale(0.36 * q, 0.36 * q); drawCoin(g); g.restore();
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = PAPER; g.fillText(n, x - wide / 2 + 9.8 * q, y + 0.5 * q);
}
/* 열린 문 위에 뜨는 자판 그림. 몇 번 써 보면 사라진다 */
function drawKeyCap(g, x, y) {
  const q = 3.4 / win.k, w = 15 * q, h = 5.4 * q;
  y = Math.max(win.roof + h + 1, y);
  cut(g, block(x - w - 0.8 * q, y - h - 0.8 * q, x + w + 0.8 * q, y + h + 2.2 * q, 1.8 * q), INK); cut(g, block(x - w, y - h, x + w, y + h + 1.4 * q, 1.4 * q), '#b9ad8c'); cut(g, block(x - w, y - h, x + w, y + h - 0.4 * q, 1.4 * q), PAPER);
  g.font = `800 ${6 * q}px Yeonjang,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText('Space', x, y + 0.2 * q);
}
/* 새벽빛. 문이 다 닫힐 때까지 쓸고 간다 */
function drawDawn(g) {
  const ends = [[-win.x, -win.y], [win.w - win.x, -win.y], [-win.x, win.h - win.y], [win.w - win.x, win.h - win.y]].map(([x, y]) => lane({ x, y }));
  drawLight(g, { nx: run.nx, ny: run.ny, at: run.light, from: Math.min(...ends) - 12, to: Math.max(...ends) + 12, wide: CFG.edge, hot: Math.min(1, run.chain / (CFG.most - 1)), shades: run.shades, t: calm ? 0 : run.clock, still: run.hold > 0, gnaws: run.gnaws, back: win.w + win.h });
}

/* 아직 안 무너진 둘레의 바위 */
function drawLid(g, th) {
  const o = run.wide, left = []; for (let i = 0; i < N; i++) if (o.gone[i] > o.t) left.push(i);
  if (!left.length) return;
  for (const [y, col] of [[WALL, th.face], [0, '']]) {
    g.beginPath(); for (const i of left) cellPath(g, i % W, i / W | 0, 0, y);
    if (col) { g.fillStyle = col; g.fill(); continue; }
    g.save(); g.clip(); g.drawImage(o.lid, -win.x, -win.y, win.w, win.h); g.restore();
  }
}
function drawRun() {
  const g = win.g, k = win.k * win.d, th = run.th.night, jy = run.slide ? 0 : sag();
  const drop = run.slide ? (1 - ease(run.slide.t / CFG.slide)) * win.h : 0;
  /* 넓어지는 동안에는 앞 굴의 크기로 당겨 보다가 물러난다 */
  const zoom = run.wide ? 1 + (run.wide.z - 1) * (1 - ease((run.wide.t - 0.25) / (WIDE - 0.3))) : 1, zx = win.mid[0] * win.d * (1 - zoom), zy = win.mid[1] * win.d * (1 - zoom);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (jy) { g.fillStyle = th.rock; g.fillRect(0, 0, win.cv.width, win.cv.height); }
  g.setTransform(zoom, 0, 0, zoom, zx, zy + drop * k);
  g.drawImage(run.map, 0, Math.round(jy * k));
  g.setTransform(k * zoom, 0, 0, k * zoom, win.x * k * zoom + zx, (win.y + jy) * k * zoom + zy + drop * k);

  const worn = [], near = [], hatch = run.gate;
  for (let i = 0; i < N; i++) {
    if (run.kind[i] === ORE && golden(i) && !run.slide) near.push([i % W, i / W | 0]);
    else if (hurtOre(i % W, i / W | 0)) worn.push([i % W, i / W | 0]);
    else if (run.kind[i] === ROCK && run.hp[i] < run.max[i]) drawCrack(g, i % W, i / W | 0, 1 - run.hp[i] / run.max[i], th.face);
  }
  if (worn.length) drawOres(g, worn, false);
  if (run.wide) drawLid(g, th);
  drawDawn(g);
  if (near.length) drawOres(g, near, false);   // 금빛 띠 안의 광물은 빛에 묻히지 않게 그 위에 다시 그린다
  const door = hatchOf(run.need).h > 9 ? 0.88 : 1;   // 홈이 세 줄인 문은 조금 줄여서 위아래 칸을 덜 가린다
  drawHatch(g, { x: hatch.x, y: hatch.y + 0.6 - run.bump * 9, k: door, need: run.need, fill: run.fill, open: run.open, clasp: 0, t: calm ? 0 : run.clock }, th);
  /* 금빛 띠 안의 광물, 달돌, 노다지는 반짝인다 */
  for (let i = 0; i < N; i++) if (run.kind[i] === ORE && !run.slide) {
    const gold = golden(i), rare = run.what[i].push || run.what[i].gems > 1;
    if (!gold && !rare) continue;
    for (let n = 0; n < (gold ? 3 : 1); n++) {
      const t = calm ? 0.5 : (run.clock * 1.7 + spot(i, n, 210)) % 1, a = Math.floor(run.clock * 1.7 + spot(i, n, 210));
      drawGlint(g, run.mid[i].x + (spot(i, a, 211 + n) - 0.5) * 13, run.mid[i].y - 2 + (spot(i, a, 215 + n) - 0.5) * 12, Math.sin(t * Math.PI) * (gold ? 4.6 : 3.6), n % 2 ? GOLD : '#ffffff');
    }
  }
  /* 벌레 구멍. 나오기 전에는 땅이 갈라지며 벌어진다 */
  for (const b of run.bugs) {
    const q = b.st === 'warn' ? clamp(b.t / GRUBS.warn, 0, 1) * 0.8 : b.st === 'flee' ? clamp(1.6 - b.t / 0.22, 0, 1) : 1, k = CFG.size * (b.king ? BIG : 1) * 1.1;
    if (q > 0) { const j = b.st === 'warn' && !calm ? Math.sin(run.clock * 70 + b.wob) * 0.6 : 0; g.save(); g.translate(b.x + j, b.y); g.scale(k * q, k * q); drawPit(g, 0, 0, th); g.restore(); }
  }
  for (const r of run.rings) if (!r.burst) drawRing(g, r);

  /* 그림자를 모두 깐 다음, 뒤에 있는 것부터 세운다 */
  const kegs = []; for (let i = 0; i < N; i++) if (run.kind[i] === KEG) kegs.push({ keg: i, y: run.mid[i].y + 5 });
  const cast = [...run.heroes.filter(showing).map(u => ({ u, y: u.down ? u.y - 6 : u.y + u.up * 9, p: poseOf(u) })), ...kegs, ...run.bugs.filter(b => b.st !== 'warn').map(b => ({ bug: b, y: b.y, s: wormOf(b) }))].sort((a, b) => a.y - b.y);
  const put1 = c => {
    if (c.u) return drawHero(g, c.u, c.p);
    if (c.bug) return drawWorm(g, c.bug, c.s);
    const p = run.mid[c.keg], j = run.jolt[c.keg] > 0; g.save(); g.translate(p.x + (j ? Math.sin(run.clock * 90) : 0), p.y + 6); if (j) g.scale(1.1, 1.1); drawKeg(g, calm ? 0 : run.clock); g.restore();
  };
  for (const c of cast) {
    if (c.u) castHero(g, c.u, c.p);
    if (c.bug && c.bug.st !== 'dead') { const k = CFG.size * (c.bug.king ? BIG : 1); g.save(); g.translate(c.bug.x, c.bug.y); g.scale(k, k); castGrub(g, c.s, DIM); g.restore(); }
  }
  for (const c of cast) put1(c);
  run.marks.forEach((i, n) => drawMark(g, run.mid[i], run.clock, n));
  if (run.call) drawMark(g, run.call, run.clock, 1, 6.4);
  if (win === main) drawPoint(g);
  for (const b of run.bugs) if (up(b)) {
    if (b.call || b.due > 0) drawMark(g, { x: b.x, y: b.y - (b.king ? 18 : 8) }, run.clock, 0, b.king ? 22 : 11);
    if (b.hp < b.max || b.king) { const w = b.king ? 17 : 7, y = Math.max(win.roof + 6, b.y - (b.king ? 52 : 26)); cut(g, block(b.x - w - 1, y - 1, b.x + w + 1, y + 3.6, 0.8), INK); cut(g, block(b.x - w, y, b.x - w + Math.max(0.6, w * 2 * b.hp / b.max), y + 2.6), RED); }
  }
  for (const s of run.shots) drawShot(g, s);
  for (const r of run.rings) if (r.burst) drawRing(g, r);
  for (const b of run.bits) {
    const s = b.s, c = Math.cos(b.a) * s, d = Math.sin(b.a) * s;
    cut(g, [c * 1.3, d * 1.3, -d, c, -c, -d, d * 0.8, -c * 0.8], b.col, b.x, b.y + 4 - b.z);
  }
  /* 뜯겨 가는 밤과 돌아가는 밤 */
  for (const s of run.scraps) if (s.t > 0) {
    const a = s.back ? s : brink(s.v), z = s.back ? brink(s.v) : mouthOf(s.b), q = s.back ? ease(s.t) : s.t * s.t, x = a.x + (z.x - a.x) * q, y = a.y + (z.y - a.y) * q - Math.sin(q * Math.PI) * (s.back ? 16 : 5);
    if (!s.back) for (let n = 0; n < 3; n++) { const w = (n - 1) * 5 * (1 - q); cut(g, nick(x + run.ny * w, y - run.nx * w, x + (a.x - z.x) * 0.24 + run.ny * w * 2, y + (a.y - z.y) * 0.24 - run.nx * w * 2, 2.2), n % 2 ? '#8fb4ff' : '#1b2c60'); }
    drawScrap(g, x, y, s.k * (s.back ? 0.8 + q * 0.4 : 1.1 - q * 0.45), s.turn + s.t * (s.back ? -7 : 4));
  }
  /* 빛을 밀어내는 바람 */
  if (run.gust > 0) {
    g.save(); g.transform(run.nx, run.ny, -run.ny, run.nx, 0, 0);
    for (let n = 0; n < 16; n++) {
      const q = 1 - run.gust / 0.7, c = lane({ x: W * T / 2, y: H * T / 2 }), x = run.light + 74 - q * 96 - spot(n, 1) * 34, y = c + (spot(n, 2) - 0.5) * 150, l = 18 + spot(n, 3) * 22;
      cut(g, nick(x, y, x + l, y + 2, 1.8 + spot(n, 4) * 1.6), n % 3 ? PAPER : '#a9e2f2');
    }
    g.restore();
  }
  if (!run.end) for (const c of cast) if (c.u) drawAbove(g, c.u, c.p);
  /* 열린 문을 가리킨다 */
  if (run.open >= 1 && !run.shut && !run.end) { const y = hatch.y - 15 + (calm ? 0 : Math.abs(Math.sin(run.clock * 5)) * -5), hot = eta() < 2.4 && run.clock % 0.3 < 0.15; drawArrow(g, clamp(hatch.x, win.left + 12, win.right - 12), y, 1.15, run.leave ? PAPER : hot ? RED : GOLD); if (win === main && mouse && save.space < 4 && !run.leave) drawKeyCap(g, hatch.x, y - 15); }

  /* 스킬을 쓰는 순간: 굴을 어둡게 하고 쓴 연장과 스킬이 닿는 것만 다시 그린다 */
  if (run.focus) {
    const o = run.focus, q = Math.min(1, (CFG.focus - o.t) / 0.05, o.t / 0.07), u = o.u;
    g.globalAlpha = 0.66 * Math.max(0, q); g.fillStyle = '#070b16'; g.fillRect(-win.x - 9, -win.y - 9, win.w + 18, win.h + 18); g.globalAlpha = 1;
    const cells = o.lit.filter(i => run.kind[i] === ORE).map(i => [i % W, i / W | 0]);
    if (cells.length) drawOres(g, cells, true);
    for (const c of cast) if (c.u === u || (c.bug && o.lit.includes(c.bug.i))) put1(c);
  }
  /* 누른 카드에서 그 연장으로 날아가는 도깨비불 */
  if (run.beam) {
    const b = run.beam, q = b.t / 0.17, y = b.u.y - 12;
    if (q < 1) for (let n = 4; n >= 0; n--) { const p = Math.max(0, q - n * 0.07); drawFire(g, b.x + (b.u.x - b.x) * p, b.y + (y - b.y) * p, 1.5 - n * 0.25, b.t + n); }
    else drawRing(g, { x: b.u.x, y: b.u.y - 2, r: 16, col: FIRE, t: Math.min(0.99, (q - 1) / 0.8) });
  }
  for (const n of run.loot) if (n.t > 0) {
    const stud = n.door && hatchOf(run.need).at[n.slot], to = stud ? { x: hatch.x + stud[0] * door, y: hatch.y + 0.6 + stud[1] * door } : run.toy ? hatch : purse, q = n.t * n.t * (3 - 2 * n.t), x = n.x + (to.x - n.x) * q, y = n.y + (to.y - n.y) * q - Math.sin(n.t * Math.PI) * 20;
    g.save(); g.translate(x, y); g.scale(0.86 - q * 0.42, 0.86 - q * 0.42); drawGem(g, n.id); g.restore();
  }
  /* 몇 배로 캤는지. 불어날수록 크고 붉다 */
  for (const n of run.pops) {
    const px = 8.5 + n.many * 1.5, x = clamp(n.x, win.left + px, win.right - px), y = Math.max(win.roof + px * 0.8, n.y - 9 - ease(n.t) * 7), z = n.t < 0.16 ? 1.7 - n.t / 0.16 * 0.7 : n.t > 0.8 ? (1 - n.t) * 5 : 1;
    g.save(); g.translate(x, y); g.rotate(-0.08); g.scale(z, z); carve(g, '×' + n.many, 0, 0, px, ['#ffdc6e', GOLD, '#ff9a1f', '#ff6d2c', RED][clamp(n.many - 2, 0, 4)], INK); g.restore();
  }
  if (run.finger) drawHand(g, run.finger.x, run.finger.y + (run.finger.press ? 0 : 5), 1.1);
  /* 바로 앞 층이 위로 밀려 올라간다 */
  if (run.slide?.old) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(run.slide.old, 0, Math.round((drop - win.h) * k), win.cv.width, win.cv.height); }
}

/* ================= 위쪽 판과 카드 ================= */
const shown = {};
const put = (id, v, f) => { if (shown[id] !== v) { shown[id] = v; f(v); } };
const say = (...a) => { if (!run?.toy) $('say').textContent = a.join(', '); };
const pop = el => { if (!calm) el.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], 240); };
/* 밤이 뜯겨 나갈 때 달이 지나가는 길이 움찔한다 */
const nip = () => { if (!calm) $('night').animate([{ background: RED, transform: 'translateX(-5px) scaleY(1.3)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 230); };
const burst = el => { if (el && !calm) el.animate([{ transform: 'scale(.4)', filter: 'brightness(3)' }, { transform: 'scale(1.16)', filter: 'brightness(1.5)', offset: 0.55 }, { transform: 'none', filter: 'none' }], 360); };
function hud() {
  put('deep', run.floor, v => { $('deep').textContent = v; pop($('deep')); });
  put('coins', run.gold, v => { $('coins').textContent = v; });
  put('night', Math.round(clamp(run.time / CFG.night, 0, 1) * 200) / 200, v => $('night').style.setProperty('--t', v));
  put('cock', run.crow > 0 ? 2 : run.time > CFG.night - 10 ? 1 : 0, v => { $('cock').src = cockPic(v); });
  put('late', run.late ? 'rail late' : 'rail', v => { $('hud').className = v; });
  for (const u of run.heroes) {
    const el = $('hand-' + u.id);
    put('s' + u.id, u.down ? 'dead' : u.cool > 0 ? 'wait' : 'ready', v => { el.className = `card ${u.h.role} ${v}`; });
    put('v' + u.id, Math.round((1 - u.cool / u.h.cool) * 50) / 50, v => { el.querySelector('.full').style.transform = `scaleY(${v})`; });
  }
}
/* 빛이 문에 얼마나 가까운가. 0은 여유, 1은 코앞. 장단의 빠르기가 된다 */
const heat = () => run.teach === 1 ? 0 : run.end ? 0 : run.heroes.some(u => u.burn > 0) ? 1 : clamp(1 - (eta() - 0.8) / 8, 0, 1);

/* ================= 마우스와 자판, 손가락 =================
   광물을 누르면 연장들이 달려간다. 죽 긋고 지나가면 여럿을 차례로 찍는다. 문을 누르면 뛰어내리고, 빈 바닥을 누르면 하던 일을 놓고 거기로 모인다.
   연장을 눌러도 아무 일도 일어나지 않는다. 스킬은 카드나 숫자 자판으로만 쓴다 */
let paused = false, mouse = matchMedia('(hover:hover) and (pointer:fine)').matches, ptr = null, drag = null;   // mouse 마우스를 쓰는가, ptr 마우스가 있는 자리, drag 누른 채로 지나온 자리
const handy = v => { if (v !== mouse) { mouse = v; document.body.classList.toggle('keys', v); } };
addEventListener('pointerdown', e => handy(e.pointerType === 'mouse'), true);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') handy(true); }, true);
const spotOf = (x, y) => { const b = mapCv.getBoundingClientRect(); return { x: (x - b.left) / main.k - main.x, y: (y - b.top) / main.k - main.y }; };
/* 마우스가 굴 안을 가리키면 그 자리 */
const aimed = () => { const p = mouse && ptr && run && spotOf(...ptr); return p && p.x > 6 && p.y > 6 && p.x < W * T - 6 && p.y < H * T - 6 ? p : null; };
const rouse = () => { for (const u of run.heroes) u.think = 0; };
const minable = i => run.kind[i] === ORE || run.kind[i] === KEG;
/* 가까이에 있는 벌레. 몸통 가운데에서 잰다 */
const bugBy = (p, r) => run.bugs.filter(up).map(b => [b, Math.hypot(b.x - p.x, b.y - (b.king ? 16 : 7) - p.y) - (b.king ? 11 : 0)]).filter(o => o[1] < r).sort((a, b) => a[1] - b[1])[0]?.[0];
/* 이 자리에 무엇이 있는가. 조금 빗나가도 가까운 광물로 친다. 손가락은 마우스보다 너그럽게 본다. 연장은 치지 않는다 */
function under(p) {
  const c = Math.floor(p.x / T), r = Math.floor(p.y / T), i = r * W + c, inner = c > 0 && r > 0 && c < W - 1 && r < H - 1, bug = bugBy(p, mouse ? 11 : 13);
  if (bug) return { bug };
  if (inner && minable(i)) return { ore: i };
  if (Math.abs(p.x - run.gate.x) < (run.pair < 0 ? 11 : 18) && Math.abs(p.y - run.gate.y) < 11) return { door: true };
  let near = -1, low = mouse ? 10.4 : 15;
  for (let j = 0; j < N; j++) if (minable(j) && far(run.mid[j], p) < low) { low = far(run.mid[j], p); near = j; }
  if (near >= 0) return { ore: near };
  const me = run.heroes.some(u => here(u) && Math.abs(u.x - p.x) < 8 && p.y < u.y + 7 && p.y > u.y + u.top * CFG.size * 0.8);
  return !me && inner && run.kind[i] === FLOOR ? { floor: i } : null;
}
function mark(i) {
  if (still() || !minable(i)) return;
  if (run.teach === 1) run.teach = 2;
  run.leave = false; free();
  if (run.marks.includes(i)) return;
  run.marks.push(i); if (run.marks.length > CFG.marks) run.marks.shift();
  ring(run.mid[i].x, run.mid[i].y - 4, 9, FIRE, 0.25); play('mark'); rouse();
}
function leave() {
  if (still()) return false;
  if (run.open < 1) { run.bump = 0.16; play('no'); return false; }
  run.leave = true; run.marks = []; free(); rouse(); play('leave');
  return true;
}
/* 빈 바닥을 누르면 거기로 모인다. 빛에 잡힐 것 같을 때 빼내는 데 쓴다 */
const free = () => { run.call = null; for (const u of run.heroes) u.called = false; };
function gather(i) {
  if (still() || run.teach === 1 || run.meet || i < 0) return;
  run.leave = false; run.marks = [];
  run.call = { ...run.mid[i], i, at: run.clock };
  for (const u of run.heroes) if ((u.called = here(u) && !u.plant)) { u.ore = -1; u.leaving = false; u.work = 0; }
  rouse(); ring(run.call.x, run.call.y - 4, 12, PAPER, 0.3); play('call');
}
function tap(p) {
  if (still()) return;
  run.taps++;
  const o = under(p);
  if (!o) return;
  if (o.bug) call(o.bug); else if (o.door) leave(); else if (o.ore >= 0) mark(o.ore); else gather(o.floor);
}
$('play').addEventListener('contextmenu', e => e.preventDefault());
mapCv.addEventListener('pointerdown', e => {
  wake(); if (e.pointerType === 'mouse') ptr = [e.clientX, e.clientY];
  if (paused || !run) return;
  const p = drag = spotOf(e.clientX, e.clientY);
  if (e.button === 2) { if (!still()) gather(floors(j => far(run.mid[j], p))); } else if (e.button === 0) tap(p);   /* 오른쪽 단추는 무엇 위에서 누르든 거기로 부른다 */
});
/* 죽 긋고 지나가면 지나간 것을 차례로 찍는다. 빨리 그어도 사이를 빠뜨리지 않는다 */
mapCv.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') ptr = [e.clientX, e.clientY];
  if (paused || !run || still() || !(e.buttons & 1) || !drag) return;
  const a = drag, z = drag = spotOf(e.clientX, e.clientY), n = Math.min(60, Math.ceil(far(a, z) / 5));
  for (let k = 1; k <= n; k++) {
    const p = { x: a.x + (z.x - a.x) * k / n, y: a.y + (z.y - a.y) * k / n }, i = Math.floor(p.y / T) * W + Math.floor(p.x / T), b = bugBy(p, 10);
    if (b) { if (!b.call && !b.due) call(b); } else if (i >= 0 && i < N && minable(i) && !run.marks.includes(i) && far(run.mid[i], p) < 7) mark(i);
  }
});
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { drag = null; });
mapCv.addEventListener('pointerleave', () => { ptr = null; });
/* 두 손가락으로 연달아 눌러도 되게 pointerdown으로 받는다 */
const tapHand = e => {
  const b = e.target.closest('[data-id]');
  wake();
  if (b && !paused && mode === 'play') use(b.dataset.id);
};
$('hand').addEventListener('pointerdown', e => { if (!e.button) tapHand(e); });
$('hand').addEventListener('click', e => { if (!e.detail) tapHand(e); });
/* 화면 가득 채우기 */
const full = () => { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {}); } catch { /* 못 하는 브라우저 */ } };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const on = e.target.closest?.('button,a');
  if (e.code === 'KeyF' && !e.repeat) return full();
  if (mode === 'lobby') {
    if (e.code === 'Escape') closeSheet();
    if (e.code === 'Enter' && !on && !e.repeat && $('panel').hidden) start();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!run.end && !run.done && !e.repeat) paused ? resume() : pause(); return; }
  if (paused || e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); wake(); if (leave() && save.space < 9) { save.space++; keep(); } }
  if (/^(Digit|Numpad)[1-9]$/.test(e.code)) { const id = save.deck[e.code.at(-1) - 1]; if (id) { wake(); handy(true); use(id, aimed()); } }
});
/* 다른 창으로 넘어가면 저절로 멈춘다 */
const idle = () => { if (mode === 'play' && run && !paused && !run.end) pause(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) idle(); });
addEventListener('blur', () => { ptr = null; if (mouse) idle(); });

/* 처음 하는 사람에게는 글 대신 손이 누를 곳을 가리킨다. 광물, 열린 문, 스킬 카드 차례다 */
let pointed = '';
function point() {
  let x = 0, y = 0, on = '';
  if ((run.teach || run.meet) && !still() && !paused) {
    const box = $('app').getBoundingClientRect(), put = p => { x = (p.x + main.x) * main.k; y = (p.y + main.y) * main.k; };
    const grub = run.meet && run.bugs.filter(b => b.st === 'sit').sort((a, b) => far(a, run.heroes[0]) - far(b, run.heroes[0]))[0];
    if (run.meet) { if (grub) { put({ x: grub.x, y: grub.y - 8 }); on = 'bug'; } }
    else if (run.teach === 3) {
      const u = run.heroes.find(v => here(v) && !v.plant && v.cool <= 0 && v.h.role === 'dig') || run.heroes.find(v => here(v) && !v.plant && v.cool <= 0), r = u && $('hand-' + u.id).getBoundingClientRect();
      if (r) { x = r.left - box.left + r.width * 0.55; y = r.top - box.top + r.height * 0.5; on = 'card'; }
    } else if (run.open >= 1) { if (!run.leave) { put(run.gate); on = 'hatch'; } }
    else if (run.teach === 1) {
      /* 금빛 띠에 막 들려는 광물. 처음 누른 것부터 두 배로 튀어나온다 */
      const me = run.heroes[0], near = i => far(run.mid[i], me) + (run.dim[i] > 20 && run.dim[i] < 44 ? 0 : 99), i = ores().sort((a, b) => near(a) - near(b))[0];
      if (i !== undefined) { put(run.mid[i]); on = 'ore'; }
    }
  }
  const s = on && `${on},${Math.round(x)},${Math.round(y)}`;
  if (s === pointed) return;
  pointed = s;
  $('finger').hidden = !on;
  if (on) { $('finger').style.left = x + 'px'; $('finger').style.top = y + 'px'; }
}
function learned() { run.teach = 0; save.know = KNOW; keep(); }

/* ================= 시작과 끝 ================= */
function start() {
  wake();
  mode = 'play'; paused = false; stages = []; ptr = null;
  dress(save.floor);
  $('lobby').hidden = true; $('play').hidden = false; closeSheet();
  $('hand').innerHTML = save.deck.map((id, n) => {
    const h = heroOf(id);
    return `<div class="hold"><button class="card ${h.role}" id="hand-${id}" data-id="${id}" aria-label="${labelOf(h, save.lv[id])}"><i class="full"></i>${cardPic(id, 'off')}${cardPic(id, 'on')}${cardPic(id, 'dead')}<kbd>${n + 1}</kbd></button><p class="tip stone"><b>${h.name}</b>${textOf(h, save.lv[id])}</p></div>`;
  }).join('');
  $('hand').dataset.n = save.deck.length;
  for (const k in shown) delete shown[k];
  run = null;
  fit();
  newRun(save.floor);
  if (save.know < KNOW) run.teach = 1;
  hud();
  document.activeElement?.blur?.();   // 자판의 스페이스와 숫자가 단추에 먹히지 않게 한다
}
/* 창 하나를 띄운다. 어느 창이든 크기가 같다. kind는 칸을 놓는 모양이다 */
function sheet(html, first, label, kind) {
  $('sheet').innerHTML = html;
  $('sheet').className = 'stone white ' + kind;
  $('sheet').setAttribute('aria-label', label);
  $('panel').hidden = false;
  $('sheet').querySelector(first).focus({ preventScroll: true });
  restage();
}
/* 창 속의 움직이는 그림을 처음부터 다시 돌린다 */
function restage() { const cv = $('sheet').querySelector('canvas'); stages = cv ? [stage(cv, cv.dataset.show || 'how')] : []; }
function closeSheet() { $('panel').hidden = true; $('sheet').innerHTML = ''; stages = []; if (mode === 'lobby' && shows('box')) stand(); }
/* 하는 법. 작은 광산에서 한 판이 되풀이되고, 그 옆에 무엇을 누르면 되는지 그림으로 적는다 */
const MOVIE = '<canvas class="movie" role="img" aria-label="광물을 누르면 연장들이 달려가 캔다. 빛 끝 금빛 띠 안에서 캐면 두 배다. 문의 구멍이 다 차면 문을 눌러 내려간다. 빈 바닥을 누르면 그리로 모인다. 밤벌레가 떼로 나와 밤을 뜯어 먹으면 눌러서 잡는다. 빛에 잡히면 그냥 연장이 된다."></canvas>';
const TELL = '<b>빛 바로 앞에서 캐면 더 많이 나온다</b><span>다 덮이기 전에 문으로 뛰어내려라</span>';
const ways = () => {
  const me = small(mouse ? 'mouse' : 'finger', 32), key = (...a) => a.map(k => `<kbd>${k}</kbd>`).join('');
  return `<ul class="ways">${[[me + small('gold', 27), '눌러서 캔다'], [me + small('copper', 23) + small('iron', 23), '그어서 여럿 찍는다'], [me + small('spot', 25), '바닥을 눌러 모은다'],
    ...mouse ? [[key(1, 2, 3), '스킬을 쓴다'], [key('Space'), '문으로 뛰어내린다'], [key('Esc'), '멈춘다']] : []].map(([a, b]) => `<li><span>${a}</span>${b}</li>`).join('')}</ul>`;
};
const guide = () => sheet(`<div class="show ask">${MOVIE}<h3 class="tag"><span>하는 법</span></h3></div>${ways()}<p class="tell">${TELL}</p><div class="act"><button class="stone btn" data-do="resume" aria-label="닫기">${small('check', 40)}</button></div>`, '[data-do=resume]', '하는 법', 'guide');
/* 멈춤 창. 데려온 연장을 눌러 보면 무슨 일을 하는지 나온다. 첫 칸은 하는 법이다 */
let peek = '';
function pause() {
  paused = true;
  if (peek !== 'how' && !save.deck.includes(peek)) peek = save.runs ? save.deck[0] : 'how';
  const h = peek !== 'how' && heroOf(peek), side = (k, name, pic) => `<button class="stone dark side" data-do="${k}" aria-label="${name}">${pic}</button>`;
  const tiles = ['how', ...save.deck].map(k => { const t = heroOf(k), cls = k === peek ? 'sel' : ''; return `<button class="tool stone ${t ? t.role : 'ask'} ${cls}" data-peek="${k}" aria-label="${t ? t.name : '하는 법'}" aria-pressed="${k === peek}">${t ? toolPic(k, 150, 100, 'on', '', undefined, form2wide(save.lv[k])) : small('help', 34, PAPER)}</button>`; }).join('');
  sheet(`<div class="show ${h ? h.role : 'ask'}">${h ? `<canvas class="movie" data-show="${peek}" role="img" aria-label="${h.name}의 스킬"></canvas>` : MOVIE}<h3 class="tag">${h ? tagOf(h) : '<span>하는 법</span>'}</h3></div><p class="tell">${h ? tellOf(h) : TELL}</p><div class="picks">${tiles}</div>
    <div class="act four">${side('quit', '번 것만 챙겨서 나가기', small('out', 32, PAPER))}${side('tune', '배경음악 켜고 끄기', '')}${side('mute', '효과음 켜고 끄기', '')}<button class="stone btn" data-do="resume" aria-label="계속하기">${small('go', 44)}</button></div>`, '[data-do=resume]', '잠시 멈춤', 'rest');
  ears();
}
function resume() { paused = false; closeSheet(); document.activeElement?.blur?.(); }
/* 밤이 끝난 그림. 바위에 내려간 깊이가 새겨져 있다. 기록이면 깃발이 꽂히고 모두 웃으며 펄쩍 뛰고, 아니면 볕 든 굴에 그냥 연장으로 누워 있다 */
const endPic = record => {
  const cv = canvas(304 * 3, 200 * 3), g = cv.getContext('2d'), th = run.th, w = 304 / 2.7, h = 200 / 2.7;
  g.scale(8.1, 8.1);
  drawCave(g, 8, 6, (c, r) => r > 2 || (r === 2 && c > 0 && c < 6), th, [0, 0, w, h]);
  drawLight(g, { nx: 0.5, ny: 0.866, at: 300, from: -120, to: 120, wide: 0, shades: [], t: 0, still: true });
  g.globalAlpha = 0.42; drawCave(g, 8, 6, (c, r) => r > 2 || (r === 2 && c > 0 && c < 6), th, [0, 0, w, h]); g.globalAlpha = 1;
  if (record) { g.save(); g.translate(w / 2, 24); for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); cut(g, [-3.2, 0, 0, -90, 3.2, 0], i % 2 ? '#ffe58c' : GOLD); } g.restore(); }
  if (record) for (let i = 0; i < 26; i++) cut(g, [-1.2, -0.5, 1, -0.8, 1.3, 0.6, -0.8, 0.8], [RED, GOLD, FIRE, PAPER, '#3a9430'][i % 5], spot(i, 1, 300) * w, spot(i, 2, 300) * h * 0.86, 0.7 + spot(i, 3, 300) * 0.6);
  carve(g, String(run.floor), w / 2, record ? 21 : 25, record ? 34 : 40, INK, record ? '#b97a08' : '#c9b98e');
  if (record) { g.save(); g.translate(w / 2 + (run.floor > 9 ? 27 : 17), 11); g.scale(0.95, 0.95); for (const p of ICONS.flag) cut(g, p, RED); g.restore(); }
  run.heroes.forEach((u, i) => {
    const n = run.heroes.length, gap = Math.min(27, 84 / n), x = w / 2 + (i - (n - 1) / 2) * gap, dim = 'rgba(60,40,10,.25)', k = Math.min(1, 3.6 / n);
    if (record) {
      const up = [7, 1.5, 6, 2, 8][i % 5], s = { ...inks(ROLES[u.h.role].color, th), form: u.form, joy: true, flip: i > (n - 1) / 2 };
      g.save(); g.translate(x + up * SUN[0], 71 + up * SUN[1]); g.scale(k, k); castTool(g, u.id, s, dim); g.restore();
      g.save(); g.translate(x, 71 - up); g.rotate([-0.12, 0.06, 0.12, -0.08, 0.1][i % 5]); g.scale(k * (s.flip ? -1 : 1), k * 1.05); drawTool(g, u.id, s); g.restore();
      return;
    }
    const s = { ...inks(ROLES[u.h.role].color, th, th.face, 0.2), form: u.form, still: true };
    g.save(); g.translate(x - 8, 66); g.scale(k, k); castTool(g, u.id, { ...s, tilt: 1.42 }, dim); g.rotate(1.42); drawTool(g, u.id, s); g.restore();
  });
  g.save(); g.translate(w - 14, 41); g.scale(0.8, 0.8); drawCock(g, 2, PAPER, '#d8c9a2'); g.restore();
  return cv.toDataURL();
};
/* 다음 굴까지 남은 층. 가 본 층은 메워지고, 오늘 처음 간 층은 금빛이다. 끝에는 다음 굴이 보인다 */
function road(was, top) {
  const n = CAVES.indexOf(caveOf(top)), to = CAVES[n + 1], from = to ? CAVES[n].from : top - (top - CAVES[n].from) % 5, end = to ? to.from : from + 5;
  const steps = Array.from({ length: end - from }, (_, i) => `<i class="${from + i > top ? '' : from + i > was ? 'new' : 'on'}"></i>`).join('');
  return `<div class="road" role="img" aria-label="${to ? '다음 굴' : `${end}층`}까지 ${end - top}층">${steps}${to ? `<span class="gate">${gatePic(to, n + 1, false)}<span class="shut">${small('lock', 20, PAPER)}</span></span>` : small('flag', 30, RED)}</div>`;
}
function finish() {
  run.done = true;
  if (run.toy) return;
  paused = true;
  const f = run.floor, was = save.top, record = f > was;
  let prize = 0; for (let k = was + 1; k <= f; k++) prize += CFG.firstClear(k);
  save.gold += run.gold + prize; save.pending = 0; save.runs++;
  if (record) save.top = f;
  keep();
  const got = [...ORES, GIFTS.nugget, GIFTS.moon].filter(o => run.ore[o.id]).map(o => `<li aria-label="${o.name} ${run.ore[o.id]}개">${small(o.id, 34)}${run.ore[o.id]}</li>`).join('');
  sheet(`<div class="deep"><img src="${endPic(record)}" alt="지하 ${f}층까지 내려갔다${record ? '. 새 기록이다' : ''}">${record ? '' : `<span class="best">${small('flag', 20, PAPER)}${save.top}</span>`}</div>${road(was, save.top)}
    <ul class="got">${got}</ul><div class="sum" aria-label="모두 ${run.gold + prize}냥">${small('coin', 34)}${run.gold + prize}</div>
    <div class="act pair"><button class="stone dark side" data-do="box" aria-label="연장통">${small('box', 44, PAPER)}</button><button class="stone btn" data-do="again" aria-label="다시 내려가기">${small('again', 46)}</button></div>`, '[data-do=again]', record ? '새 기록' : '밤이 끝났다', 'end');
  if (record) play('win');
}
function home(to = 'home') {
  mode = 'lobby'; tab = to; paused = false; run = null; pointed = ''; $('finger').hidden = true;
  $('play').hidden = true; $('lobby').hidden = false;
  closeSheet(); lobby(); fit();
}
$('sheet').addEventListener('click', e => {
  const look = e.target.closest('[data-peek]')?.dataset.peek;
  if (look) { peek = look; play('tick'); pause(); $('sheet').querySelector(`[data-peek=${look}]`).focus({ preventScroll: true }); }
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (what === 'resume') resume();
  if (what === 'quit') { closeSheet(); run.crow = 0; finish(); }
  if (what in earPic) ear(what);
  if (what === 'again') start();
  if (what === 'box') home('box');
});
$('enter').addEventListener('click', start);
$('ask').addEventListener('click', () => { wake(); play('tick'); guide(); });
$('full').addEventListener('click', full); $('full').hidden = !document.fullscreenEnabled;
$('stop').addEventListener('click', () => { if (run && !run.end && !paused) pause(); });
for (const k in earPic) $(k).addEventListener('click', () => ear(k));

/* ================= 움직이는 그림 =================
   하는 법과 연장 소개는 글 대신 진짜 게임을 작게 돌려서 보여 준다. acts는 차례대로 할 일이고, yield 뒤에는 기다릴 시간이나 때를 적는다 */
let stages = [];
const cellAt = (c, r) => (r + 1) * W + c + 1;
const hand = (i, press = false) => { run.finger = { ...run.mid[i], press }; };
const wait = t => { for (const u of run.heroes) u.think = t; };   // 저마다 알아서 움직이지 않게 잠깐 재운다
/* 스킬 하나를 보여 주는 판 */
const skillShow = (id, map, ores, more = {}) => ({ deck: [id], way: 0, dark: true, need: 9, map, ores, *acts() { yield 0.55; use(id); yield more.long || 2.6; }, ...more });
const SHOWS = {
  miner: skillShow('miner', ['aab#bb.#.', '.1.....X.', '#cc#aac..'], { a: 'copper', b: 'iron', c: 'gold' }, { long: 3.4 }),
  sword: skillShow('sword', ['#..aba..#', '.1.b.a.X.', '...aab..#'], { a: 'copper', b: 'copper' }),
  bomber: skillShow('bomber', ['..#aba..#', '.1#bab.X.', '..#aab...'], { a: 'copper', b: 'iron' }),
  archer: skillShow('archer', ['#..##.a.#', '.1.#X.#a.', '...##.a.#'], { a: 'copper' }),
  mole: skillShow('mole', ['#...##...', '.1.X##.d#', '...####.#'], { d: 'diamond' }),
  robot: skillShow('robot', ['#....#...', '.1a#ab#aX', '....#....'], { a: 'copper', b: 'iron' }),
  shield: { deck: ['shield', 'miner', 'archer'], way: 0, time: 58, need: 9, map: ['..##..##.', '.1..2a3.a', '..##..##X'], ores: { a: 'nugget' }, *acts() { yield 1.6; use('shield'); yield 4; } },
  mage: { deck: ['mage', 'miner'], way: 0, time: 58, need: 9, map: ['....#....', '..1.2a..X', '....#....'], ores: { a: 'nugget' }, *acts() { mark(cellAt(5, 1)); yield 2.9; use('mage'); yield 2.6; } },
  clock: { deck: ['clock', 'miner'], way: 0, time: 58, need: 9, map: ['...#.....', '.1.2a...X', '...#.....'], ores: { a: 'nugget' }, *acts() { mark(cellAt(4, 1)); yield 2.9; use('clock'); yield 3; } },
  healer: { deck: ['healer', 'miner'], way: 0, dark: true, need: 9, map: ['.......aa', '..1.2...X', '......#aa'], ores: { a: 'copper' }, *acts() { Object.assign(run.heroes[1], { down: true, fell: 1, gone: false }); yield 0.9; use('healer'); yield 2.8; } },
  how: [
    /* 찍고, 빛 끝에서 두 배로 캐고, 문이 열리면 뛰어내린다 */
    { deck: ['miner', 'sword', 'shield'], way: 0, time: 30, need: 4, map: ['.a..cc#', '.a1.2..', '##.3.X.', '.b.....', 'bb#dd#.'], ores: { a: 'gold', b: 'iron', c: 'copper', d: 'copper' },
      *acts() {
        wait(9);
        for (const [r, t] of [[1, 0.6], [0, 0.25]]) { const a = cellAt(1, r); hand(a); yield t; hand(a, true); mark(a); yield 0.35; }
        run.finger = null; yield () => run.open >= 1; yield 0.3;
        const h = run.hatch; hand(h); yield 0.6; hand(h, true); leave(); yield 0.35; run.finger = null; yield () => run.done; yield 0.5;
      } },
    /* 빛이 다가오면 빈 바닥을 눌러 그리로 불러 모은다 */
    { deck: ['miner', 'sword', 'shield'], way: 0, time: 40, need: 9, map: ['.a..##.', '#a1....', '.a2....', '#a3....', '.a..#X.'], ores: { a: 'iron' },
      *acts() {
        for (const r of [1, 2, 3]) { const i = cellAt(1, r); run.hp[i] = run.max[i] = 99; mark(i); }
        yield () => run.light > T * 2; const to = cellAt(5, 2);
        hand(to); yield 0.35; hand(to, true); gather(to); yield 0.35; run.finger = null; yield () => !run.call; wait(9); yield 1.1;
      } },
    /* 밤벌레 떼가 밤을 뜯어 먹는다. 누르면 덮치고, 잡으면 빛이 물러난다 */
    { deck: ['miner', 'sword', 'shield'], way: 0, time: 10, need: 6, map: ['a#..##b', 'b..1...', '....2X.', 'a..3...', '##..#.a'], ores: { a: 'gold', b: 'copper' }, swarm: { at: -9, n: 3, cells: [[4, 1], [2, 2], [5, 3]] },
      *acts() {
        wait(9); yield () => run.bugs.length && run.bugs.every(b => b.ate > 0); yield 0.4;
        for (const b of [...run.bugs]) while (up(b)) { wait(9); run.finger = { x: b.x, y: b.y - 6, press: false }; yield 0.16; run.finger.press = true; call(b); yield 0.3; }
        run.finger = null; wait(9); yield 0.8; wait(9); yield 1;
      } },
    /* 빛에 잡히면 그냥 연장이 된다 */
    { deck: ['miner', 'sword', 'shield'], way: 0, time: 60, need: 5, map: ['###a###', '.1#####', '.2###X#', '.3#####', '###a###'], ores: { a: 'copper' },
      *acts() { run.light += 4; run.hard = 99; for (let i = 0; i < N; i++) if (run.kind[i] === ROCK) run.hp[i] = run.max[i] = 999; yield () => run.heroes.every(u => u.down); yield 0.9; } },
  ],
};
/* 그림판 하나를 무대로 만든다 */
function stage(cv, key) {
  const list = [SHOWS[key]].flat(), m = list[0].map;
  cv.style.width = cv.style.height = '';
  const r = cv.getBoundingClientRect(), view = { cv, g: cv.getContext('2d') };
  frame(view, r.width, r.height, m[0].length + 2, m.length + 2);
  return { list, view, n: 0, run: null };
}
/* 강화하는 순간. 겉모습이 바뀔 때는 부르르 떨다가 빛이 터지며 새 모습이 된다 */
function shine(s, dt) {
  const o = s.shine, { g, cv } = s.view, big = o.to > o.from, flip = big ? 0.75 : 0.14, q = o.t += dt, z = cv.height / 47, w = cv.width / z / 2, a = q - flip, night = look.night, turned = a > 0, sh = turned || calm ? 0 : (q / flip) ** 2;
  g.setTransform(z, 0, 0, z, w * z, 36.5 * z);
  cut(g, [-w, -40, w, -40, w, 12, -w, 12], night.face);
  if (turned) { g.save(); g.translate(0, -13); g.rotate(calm ? 0 : a * 0.5); const l = w * 1.6 * ease(a / 0.2); for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); cut(g, [-l * 0.12, -l, 0, 0, l * 0.12, -l], i % 2 ? '#ffe58c' : GOLD); } g.restore(); }
  cut(g, [-w, 2, -w * 0.5, 0.4, 0, 1.4, w * 0.6, -0.2, w, 1.6, w, 12, -w, 12], turned ? '#b97a08' : night.rock); cut(g, [-w, 2, -w * 0.5, 0.4, 0, 1.4, w * 0.6, -0.2, w, 1.6, w * 0.6, 1.2, 0, 2.6, -w * 0.5, 1.6], turned ? '#ffe58c' : night.edge);
  const pop = turned ? 1.12 + Math.max(0, 1 - a / 0.22) * 0.6 : 1.12 - sh * 0.12, up = turned ? Math.abs(Math.sin(Math.min(a, 1) * Math.PI * 2)) * 6 * Math.max(0, 1 - a) : 0;
  const c = { ...inks(colorOf(o.id), look, PAPER, turned ? Math.max(0, 0.9 - a * 5) : sh * 0.8), form: turned ? o.to : o.from, t: q, wind: 0.5, joy: turned, slant: 0.3, look: [0, 0] };
  g.save(); g.translate(Math.sin(q * 80) * sh * 1.6, 2 - up); g.scale(pop, pop); drawTool(g, o.id, c); g.restore();
  if (turned) for (let i = 0; i < (big ? 34 : 14); i++) {
    const d = a * (30 + spot(i, 1, 400) * 46), r = spot(i, 2, 400) * Math.PI * 2, fall = a * a * 46;
    cut(g, [-1.4, -0.6, 1.2, -1, 1.5, 0.7, -1, 1], [PAPER, GOLD, ROSE, FIRE, '#3a9430'][i % 5], Math.cos(r) * d, -14 + Math.sin(r) * d * 0.8 + fall, 0.8 + spot(i, 3, 400) * 0.8);
  }
  if (big && Math.abs(a) < 0.09) { g.globalAlpha = 1 - Math.abs(a) / 0.09; cut(g, [-w, -40, w, -40, w, 12, -w, 12], '#ffffff'); g.globalAlpha = 1; }
  if (q > flip + (big ? 1.5 : 0.6)) s.shine = null;
}
const stand = () => { stages = $('panel').hidden ? [stage($('demo'), sel)] : stages; };
function roll(s, dt) {
  if (s.shine) return shine(s, dt);
  if (!s.run) {
    const show = s.list[s.n % s.list.length];
    inside(null, s.view, () => { newRun(save.floor, { ...show, view: s.view }); s.run = run; s.acts = show.acts(); s.wait = 0; });
  }
  inside(s.run, s.view, () => {
    for (let n = 0; n < 9 && (typeof s.wait === 'function' ? s.wait() : (s.wait -= dt) <= 0); n++) { const a = s.acts.next(); if (a.done) { s.run = null; s.n++; return; } s.wait = a.value; }
    step(calm ? dt * 0.6 : dt);
    drawRun();
  });
}

/* 지금 부를 노래. 밤이 끝나는 순간에는 조용하다가, 결과 창이 뜨면 첫 화면 노래로 돌아온다 */
const song = () => mode === 'lobby' || run?.done ? { song: 'yard' } : !run || run.end ? {}
  : { song: run.late ? 'rush' : 'mine', heat: paused ? 0 : heat(), night: clamp(run.time / CFG.night, 0, 1), cave: CAVES.indexOf(run.th), king: run.bugs.some(b => b.king && up(b)), soft: paused };
let last = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (mode === 'play' && run) {
    if (!paused) { step(dt); hud(); }
    drawRun(); point();
  } else if (mode === 'lobby') scene(t / 1000);
  for (const s of stages) roll(s, dt);
  if (MUSIC.left) MUSIC.prep();   // 악기 소리를 한 번에 하나씩 빚어 둔다
  const o = song(); SOUND.key = o.song === 'rush' ? 2 ** (2 / 12) : 1; MUSIC.tick(o);
  requestAnimationFrame(loop);
}
const boot = data => {
  if (data?.save) save = tidy(data.save);
  SOUND.mute = save.mute; MUSIC.mute = save.hush; sel = save.deck[0];
  root.setProperty('--ink', INK); root.setProperty('--paper', PAPER); root.setProperty('--red', RED); root.setProperty('--gold', GOLD);
  /* 화살표도 게임의 그림체로 바꾼다. 못 알아듣는 브라우저에서는 원래 화살표가 나온다 */
  const arrow = k => { const cv = canvas(30 * k, 36 * k), g = cv.getContext('2d'); g.scale(k * 1.2, k * 1.2); g.translate(2, 2); g.lineJoin = 'miter'; g.miterLimit = 3; g.lineWidth = 3.4; g.strokeStyle = INK; trace(g, POINTER); g.stroke(); cut(g, POINTER, PAPER); cut(g, [0, 0, 5.2, 15.4, 0.4, 19.6], '#dcc9a2'); return cv.toDataURL(); };
  const one = `url(${arrow(1)}) 3 3, auto`, two = `image-set(url(${arrow(1)}) 1x, url(${arrow(2)}) 2x) 3 3, auto`;
  root.setProperty('--arrow', [two, '-webkit-' + two].find(v => window.CSS?.supports?.('cursor', v)) || one);
  document.body.classList.toggle('keys', mouse);
  $('finger').src = srcOf(pic('hand', 60, 84, g => { g.scale(2.9, 2.9); drawHand(g, 8.2, 2, 0.98); }));
  lobby(); fit();
  new ResizeObserver(fit).observe($('app'));
  document.fonts?.ready.then(fit);
  requestAnimationFrame(loop);
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ save }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);

/* 시험용: 콘솔에서 MINE.run.light 따위를 들여다본다 */
window.MINE = { get run() { return run; }, get save() { return save; }, get W() { return W; }, get H() { return H; }, T, main, step, use, mark, call, leave, tap, under, gather, eta, heat, start, home, lobby, newRun, drawRun, hud, golden, minable, roll, stage, song, get stages() { return stages; } };
}
