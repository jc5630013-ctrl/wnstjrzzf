/* 회의판(board.html). 새 메뉴를 눌러 보는 본보기다. 게임의 규칙은 하나도 없다 */
{
  const $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, dpr = Math.min(3, devicePixelRatio || 1);
  /* 움직이는 그림의 또렷함. 폰이 버거워하면 조금씩 낮춘다 */
  let res = dpr;
  const grid = [block(-9.4, -9.4, -1.2, -1.2, 1), block(1.2, -9.4, 9.4, -1.2, 1), block(-9.4, 1.2, -1.2, 9.4, 1), block(1.2, 1.2, 9.4, 9.4, 1)], stall = [[-9.6, -3.4, -7, -9, 7, -9, 9.6, -3.4, 9.6, -1, 6.4, 1, 3.2, -1, 0, 1, -3.2, -1, -6.4, 1, -9.6, -1], [-7.8, 2.6, -5.2, 2.6, -5.2, 6.6, 0.6, 6.6, 0.6, 2.6, 3, 2.6, 3, 9.2, -7.8, 9.2], [4.6, 2.6, 7.8, 2.6, 7.8, 9.2, 4.6, 9.2]], flip = p => p.map((v, i) => i % 2 ? v : -v);
  /* 작은 그림 하나. 가운데가 (0,0)이고 -12~12 크기다 */
  const mark = (draw, w, to) => { const c = to || document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = Math.round(w * dpr); g.scale(w * dpr / 24, w * dpr / 24); g.translate(12, 12); draw(g); return c; };
  /* 움직이는 그림을 거는 틀. art는 { w, bake, live }이고, 보이는 동안만 그린다 */
  const frames = [];
  const hang = (cv, art, on) => { const f = { cv, art, on, back: null, W: 0, H: 0 }; frames.push(f); return f; };
  function paintFrame(f, t, dt) {
    /* 느린 폰에서는 그림을 번갈아 그린다 */
    const r = f.cv.getBoundingClientRect(), W = Math.round(r.width * res), H = Math.round(r.height * res); if (!W || !H) return;
    const a = f.art, w = typeof a.w === 'function' ? a.w(r.width, r.height) : a.w, k = W / w, h = H / k;
    if (f.W !== W || f.H !== H || f.stale) { f.cv.width = f.W = W; f.cv.height = f.H = H; f.stale = false; f.back = null; if (a.bake) { f.back = document.createElement('canvas'); f.back.width = W; f.back.height = H; const g = f.back.getContext('2d'); g.scale(k, k); a.bake(g, w, h); } }
    const g = f.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); if (f.back) g.drawImage(f.back, 0, 0); g.setTransform(k, 0, 0, k, 0, 0); a.live(g, w, h, t, dt, k);
  }

  /* ---------- 메뉴 ---------- */
  const TABS = [['box', '연장통', ICONS.box], ['mode', '모드', grid], ['mine', '광산', ICONS.mine], ['duel', '겨루기', [ICONS.blade[0], flip(ICONS.blade[0])]], ['shop', '가게', stall]];
  let tab = 'mode';
  function bar() {
    $('#bar').innerHTML = TABS.map(([id, name]) => `<button data-tab="${id}" class="${id === 'mine' ? 'mid' : ''} ${id === tab ? 'now' : ''}" ${id === tab ? 'aria-current="page"' : ''}><canvas></canvas>${name}</button>`).join('');
    TABS.forEach(([id, , art], i) => { const now = id === tab, mid = id === 'mine'; mark(g => { for (const p of art) cut(g, p, now ? mid ? INK : GOLD : PAPER); }, mid ? 42 : 30, $('#bar').children[i].firstChild); });
  }
  function go(id) { tab = id; for (const s of document.querySelectorAll('main>section')) s.hidden = s.id !== id; bar(); if (id === 'box') { turn(shelf, false); fill(); } }
  $('#bar').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { go(b.dataset.tab); $('#bar .now').focus({ preventScroll: true }); } });

  /* ---------- 모드 창 ---------- */
  $('#mode').innerHTML = HALL.map(([id, name, best]) => `<button data-mode="${id}" aria-label="${name}, 최고 기록 ${best}"><canvas></canvas><b>${name}</b><i>${best}</i>${id === 'cross' ? '<u></u>' : ''}</button>`).join('');
  HALL.forEach(([id], i) => hang($('#mode').children[i].firstChild, MODES[id](), () => tab === 'mode' && $('#play').hidden));
  /* 굴 건너기는 크게 볼 수 있다. 나머지는 눌렀다는 티만 낸다 */
  let show = null;
  const stage = { w: (W, H) => 172 * Math.max(1, W / H / 0.62), live(g, w, h, t, dt, k) { for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 60) show.step(Math.min(left, 1 / 60)); cut(g, [0, 0, w, 0, w, h, 0, h], '#1b1210'); show.draw(g, w, h, k, { hand: 42, low: 0.66 }); const s = $('#play h2'); if (s.textContent !== String(show.score)) s.textContent = show.score; } };
  $('#mode').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b?.dataset.mode === 'cross') { show = crossing(1 + Math.floor(Math.random() * 9000)); $('#play').hidden = false; tell(); $('#back').focus({ preventScroll: true }); } });
  /* 설명은 잠깐 보였다가 사라지고, 화면을 누르면 다시 나온다 */
  let hush = 0; const tell = () => { clearTimeout(hush); $('#play p').className = ''; hush = setTimeout(() => { $('#play p').className = 'gone'; }, 5500); };
  $('#play canvas').addEventListener('pointerdown', tell);
  hang($('#play canvas'), stage, () => !$('#play').hidden && show);
  mark(g => cut(g, [6.4, -9.6, -6, 0, 6.4, 9.6], PAPER), 26, $('#back').appendChild(document.createElement('canvas')));
  $('#back').addEventListener('click', () => { $('#play').hidden = true; $('#mode [data-mode=cross]').focus({ preventScroll: true }); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#play').hidden) $('#back').click(); });

  /* ---------- 연장통 ---------- */
  const JOBS = ['dig', 'fight', 'guard', 'help'], all = SIX.flatMap((T, n) => T.tools.map(([id, name, from], i) => { const h = HEROES.find(h => h.id === from); return { id, name, T, n, i, role: JOBS[i], skill: SAY[id]?.[0] || h.text(h.val[0]), self: SAY[id]?.[1] || h.self }; })), of = id => all.find(o => o.id === id);
  let shelf = 0, sel = 'miner', deck = ['miner', 'sword', 'shield', 'healer'], hopAt = -9;
  const inkFor = o => ({ ...CAVES[0], face: o.T.tint, shade: o.T.shade, glow: '#fff4d6' });
  $('#tabs').innerHTML = SIX.map((T, i) => `<button role="tab" data-n="${i}" aria-label="${T.name}"><canvas></canvas></button>`).join(''); SIX.forEach((T, i) => mark(g => { g.scale(0.94, 0.94); BADGE[T.id](g); }, 32, $('#tabs').children[i].firstChild));
  $('#pages').innerHTML = SIX.map((T, n) => `<div class="page" style="--e:${T.tint}"><canvas></canvas><h3>${T.name}</h3><div>${T.tools.map(([id, name], i) => `<button data-id="${id}" style="--rc:var(--${JOBS[i]})" aria-label="${name}, ${ROLES[JOBS[i]].name}"><b>${name}</b></button>`).join('')}</div></div>`).join('');
  let clockNow = 0;
  SIX.forEach((T, n) => hang($('#pages').children[n].firstChild, { w: 172,
    bake(g, w, h) { T.land(g, w, h, h * 0.5, 0.6); },
    live(g, w, h, t) { const y = h - 17, m = T.tools.findIndex(o => o[0] === sel); if (m >= 0) { const a = m * w / 4 + 1.6, b = (m + 1) * w / 4 - 1.6; g.globalAlpha = 0.2; cut(g, block(a, h - 58, b, h - 1.8, 3), PAPER); g.globalAlpha = 1; g.beginPath(); shape(g, block(a, h - 58, b, h - 1.8, 3), 0, 0); g.lineWidth = 1.7; g.strokeStyle = GOLD; g.stroke(); } T.tools.forEach(([id], i) => { const x = w * (i + 0.5) / 4, on = id === sel, q = Math.max(0, Math.min(1, (t - hopAt - i * 0.07) / 0.42)), hop = shelf === n && t - hopAt < 0.9 ? Math.sin(q * Math.PI) * 9 : 0, beat = Math.max(0, Math.sin(t * 5.2 + i * 1.7 + n)) * (Math.sin(t * 0.8 + i * 2.1) > 0.35 ? 1.8 : 0); stand(g, T, i, x, y, Math.min(1.06, h / 72), { look: [Math.sin(t * 0.6 + i * 1.7) * 0.9, 0.05], t: t + i, lift: hop + beat, joy: on && t - pickAt < 0.8, lid: Math.sin(t * 1.2 + i * 2) > 0.985 ? 1 : 0 }); }); },
  }, () => tab === 'box' && Math.abs($('#pages').scrollLeft / $('#pages').clientWidth - n) < 1));
  let pickAt = -9;
  /* 지금 고른 연장을 크게 보여 준다 */
  const big = hang($('#info canvas'), { w: 62, bake(g, w, h) { of(sel).T.land(g, w, h, h * 0.52, 0.6); },
    live(g, w, h, t) { const o = of(sel), q = Math.min(1, (t - pickAt) / 0.4); stand(g, o.T, o.i, w / 2 + (['colt', 'cannon', 'train'].includes(o.id) ? 1 : 0), h - 6, Math.min(1.5, h / 48), { look: [Math.sin(t * 0.7) * 0.9, 0.05], t, joy: t - pickAt < 0.9, lift: Math.sin(q * Math.PI) * 8, lid: Math.sin(t * 1.3) > 0.985 ? 1 : 0, form: 2 }); } }, () => tab === 'box');
  function fill() {
    const o = of(sel), inn = deck.includes(sel); $('#info').style.setProperty('--rc', `var(--${o.role})`); $('#info h2').innerHTML = `${o.name}<i>${ROLES[o.role].name}</i>`; const [p, q] = document.querySelectorAll('#info p'); p.textContent = o.skill; q.textContent = o.self; $('#put').textContent = inn ? '빼기' : deck.length < 4 ? '데려가기' : '바꿔 데려가기'; $('#put').className = inn ? 'off' : ''; big.stale = true;
    $('#deck').innerHTML = [0, 1, 2, 3].map(i => `<button ${deck[i] ? `data-id="${deck[i]}" aria-label="${of(deck[i]).name}"` : 'disabled aria-label="빈 칸"'}><canvas></canvas></button>`).join(''); [0, 1, 2, 3].forEach(i => { const c = $('#deck').children[i].firstChild, r = c.getBoundingClientRect(), k = r.height * dpr / 38, g = c.getContext('2d'), a = deck[i] && of(deck[i]); if (!r.width) return; c.width = r.width * dpr; c.height = r.height * dpr; g.scale(k, k); const w = c.width / k, th = CAVES[0]; if (!a) { for (const p of ICONS.add || []) cut(g, p, '#8a5a3c', w / 2, 19, 0.8); return; } cut(g, [0, 0, w, 0, w, 38, 0, 38], th.floor); cut(g, [0, 0, w, 0, w, 1.6, 0, 1.6], '#efdfae'); put(g, a.id, w / 2 + (FIT[a.id]?.[1] || 0), 32.6, th, { k: 0.88 * (FIT[a.id]?.[0] || 1), form: 1 }); cut(g, [0, 33.4, w, 33.4, w, 38, 0, 38], ROLES[a.role].color); });
    for (const b of document.querySelectorAll('.page button')) b.className = b.dataset.id === sel ? 'sel' : ''; power();
  }
  function power() { const T = SIX[shelf], n = deck.filter(id => of(id).T === T).length, on = n > 3; $('#power').className = on ? 'on' : ''; $('#power').setAttribute('aria-label', on ? `${T.name}의 힘이 켜졌다` : `${T.name} 넷을 모두 데려가기`); $('#power').innerHTML = `<i>${[0, 1, 2, 3].map(i => `<u class="${i < n ? 'lit' : ''}"></u>`).join('')}</i><span>${T.power.join('<br>')}</span>${on ? '' : '<em>넷 데려가기</em>'}`; [...$('#tabs').children].forEach((b, i) => { b.className = i === shelf ? 'now' : ''; b.setAttribute('aria-selected', i === shelf); }); }
  function turn(n, smooth = true) { const p = $('#pages'); p.scrollTo({ left: n * p.clientWidth, behavior: smooth && !calm ? 'smooth' : 'auto' }); if (n !== shelf) { shelf = n; hopAt = clockNow; power(); } }
  $('#pages').addEventListener('scroll', () => { const p = $('#pages'), n = Math.round(p.scrollLeft / p.clientWidth); if (n !== shelf && Math.abs(p.scrollLeft / p.clientWidth - n) < 0.3) { shelf = n; hopAt = clockNow; power(); } }, { passive: true });
  $('#pages').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); turn(Math.max(0, Math.min(5, shelf + d))); } });
  $('#pages').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { sel = b.dataset.id; pickAt = clockNow; fill(); } });
  $('#deck').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { sel = b.dataset.id; pickAt = clockNow; turn(of(sel).n); fill(); } });
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) turn(+b.dataset.n); });
  $('#put').addEventListener('click', () => { const o = of(sel); if (deck.includes(sel)) deck = deck.filter(id => id !== sel); else { if (deck.length > 3) { const out = deck.findIndex(id => of(id).role === o.role), i = out < 0 ? deck.findIndex(id => of(id).T !== o.T) : out; deck[i < 0 ? 3 : i] = sel; } else deck.push(sel); pickAt = clockNow; } fill(); });
  $('#power').addEventListener('click', () => { const T = SIX[shelf]; deck = T.tools.map(o => o[0]); hopAt = clockNow; fill(); });

  /* ---------- 광산, 겨루기, 가게 ---------- */
  const ROOM = ['#######', '#.....#', '.......', '.......', '.......', '.......', '.......', '.......'], look = CAVES[2], topOf = h => 16 - h * 0.47;
  hang($('#mine canvas'), { w: 92,
    bake(g, w, h) { const y = topOf(h); g.translate(-10, -y); drawCave(g, 7, 8, (c, r) => ROOM[r][c] === '.', look, [10, y, w, h]); drawVeins(g, [[1, 0], [2, 0], [3, 0]], (c, r) => !r && { 1: 'copper', 2: 'gold', 3: 'diamond' }[c] || '', look, { face: () => true }); },
    live(g, w, h, t) { g.translate(-10, -topOf(h)); g.save(); g.translate(84, 12); g.scale(0.72, 0.72 * (1 + Math.sin(t * 1.6) * 0.03)); cut(g, [-8, 0, 12, -0.4, 21, 3.4, 4, 4.6], look.face); drawCock(g, 0, PAPER, mix(PAPER, look.face, 0.35)); g.restore(); const n = deck.length; deck.map((id, i) => ({ o: of(id), i, x: 56 + (n < 2 ? 0 : (i / (n - 1) - 0.5) * 60), y: i % 2 ? 52 : 74 })).sort((a, b) => a.y - b.y).forEach(({ o, i, x, y }) => put(g, o.id, x + (FIT[o.id]?.[1] || 0), y, look, { k: 1.08 * (FIT[o.id]?.[0] || 1), form: 1, flip: x > 60, t: t + i, look: [Math.sin(t * 0.6 + i * 1.7) * 0.9, 0.08], lift: Math.sin(t * 0.8 + i * 2.1) > 0.25 ? Math.abs(Math.sin(t * 5.2 + i)) * 2 : 0, lid: Math.sin(t * 1.2 + i * 2) > 0.985 ? 1 : 0 })); },
  }, () => tab === 'mine');
  /* 겨루기: 두 편이 나란히 내려간다 */
  hang($('#duel canvas'), { w: 112,
    live(g, w, h, t) { const m = w / 2; [[0, CAVES[2], ['miner', 'sword'], 1], [m, CAVES[1], ['gclub', 'gfan'], 1.12]].forEach(([x0, th, two, v], s) => { g.save(); g.beginPath(); g.rect(x0, 0, m, h); g.clip(); g.translate(x0, 0); const gap = 46, off = roll(t * 13 * v, gap), n = Math.floor(t * 13 * v / gap); cut(g, [0, 0, m, 0, m, h, 0, h], th.floor); for (let i = -1; i < h / gap + 1; i++) { const y = i * gap - off + gap; cut(g, [0, y + 1, m * 0.5, y - 1, m, y + 1, m, y + 9, 0, y + 9], th.face); cut(g, [0, y - 2, m * 0.5, y - 4, m, y - 2, m, y + 3, 0, y + 3], th.rock); cut(g, [0, y - 2, m * 0.5, y - 4, m, y - 2, m, y - 0.8, m * 0.5, y - 2.8, 0, y - 0.8], th.edge); const X = roll((n + i) * 17 + s * 9, m - 26) + 13; cut(g, block(X - 9, y - 6, X + 9, y + 10, 1.4), '#0b0d10'); cut(g, block(X - 7, y - 4, X + 7, y + 10, 1), th.floor); } two.forEach((id, i) => put(g, id, m * (0.36 + i * 0.28) + Math.sin(t * 1.4 + i * 2 + s) * 4, h * 0.64 + i * 38 + Math.sin(t * 2.1 + i) * 3, th, { k: 1.06, form: 1, t: t + i, wind: 0.6, lift: Math.abs(Math.sin(t * 6 + i + s)) * 6, look: [0.1, 0.8], joy: s === 1 })); g.restore(); });
      cut(g, block(m - 1.6, 0, m + 1.6, h), INK); g.save(); g.translate(m, h * 0.36); cut(g, blob(0, 0, 13, 12), INK); cut(g, blob(0, 0, 11.4, 12), GOLD); for (const p of [ICONS.blade[0], flip(ICONS.blade[0])]) cut(g, p, INK, 0, 0, 0.86); g.restore(); } }, () => tab === 'duel');
  /* 가게: 옷을 갈아입은 연장들이 진열대에 서 있다 */
  hang($('#shop canvas'), { w: 112,
    bake(g, w, h) { cut(g, [0, 0, w, 0, w, h, 0, h], '#3a2418'); for (let x = 0; x < w; x += 16) { cut(g, block(x + 0.5, 0, x + 15.5, h), '#54351f'); cut(g, block(x + 0.5, 0, x + 1.8, h), '#694529'); } const y = h * 0.3; cut(g, [0, y - 13, w, y - 13, w, y + 3, 0, y + 3], '#2a1810'); for (let i = 0; i < 8; i++) cut(g, [i * 14, y - 13, i * 14 + 14, y - 13, i * 14 + 14, y, i * 14 + 7, y + 6, i * 14, y], i % 2 ? PAPER : '#c2284a'); },
    live(g, w, h, t) { const row = (list, v) => { const y = h * v; list.forEach(([id, form], i) => put(g, id, w * (i + 0.5) / 3 + (FIT[id]?.[1] || 0) * 0.8 + (id === 'colt' ? 2.6 : 0), y, { ...CAVES[0], shade: '#3a2214' }, { k: (FIT[id]?.[0] || 1) * (id === 'colt' ? 0.9 : 1), form, t: t + i, look: [Math.sin(t * 0.7 + i) * 0.9, 0], dim: '#6d4826', lift: Math.max(0, Math.sin(t * 1.5 + i * 2.2 + v * 9)) ** 6 * 6 })); cut(g, block(3, y, w - 3, y + 5), '#a5713c'); cut(g, block(3, y, w - 3, y + 1.4), '#d9a463'); cut(g, [3, y + 5, w - 3, y + 5, w - 3, y + 15, 3, y + 15], '#54351f'); cut(g, block(3, y + 5, w - 3, y + 7.4), '#1c120c'); list.forEach(([, , sign], i) => { const c = w * (i + 0.5) / 3; cut(g, block(c - 10, y + 0.8, c + 10, y + 9.4, 1.4), PAPER); g.save(); g.translate(c, y + 5.1); g.scale(0.38, 0.38); BADGE[sign](g); g.restore(); }); }; row([['colt', 3, 'west'], ['gclub', 3, 'goblin'], ['anchor', 3, 'pirate']], 0.6); row([['bones', 2, 'pirate'], ['wanted', 3, 'west'], ['gcap', 3, 'goblin']], 0.9); } }, () => tab === 'shop');

  /* ---------- 돌리기 ---------- */
  let last = 0, pace = 0.016, turnNo = 0, heavy = 0;
  function loop(ms) { const t = ms / 1000; pace += (Math.min(0.1, t - last) - pace) * 0.08; heavy = pace > 0.026 ? heavy + Math.min(0.1, t - last) : 0; if (heavy > 0.9 && res > 1.5) { res = Math.max(1.5, res - 0.75); heavy = 0; pace = 0.018; } last = t; turnNo++; clockNow = calm ? 0.7 : t; const show = frames.filter(f => f.on()); show.forEach((f, i) => { if (pace > 0.024 && show.length > 2 && (i + turnNo) % 2 && f.W) return; paintFrame(f, clockNow, calm ? 0 : Math.min(0.1, t - (f.at ?? t - 0.016))); f.at = t; }); requestAnimationFrame(loop); }
  addEventListener('resize', () => { if (tab === 'box') { turn(shelf, false); fill(); } });
  bar(); Promise.all([document.fonts.load('20px Heavy', '12'), document.fonts.load('16px Text', '가')]).finally(() => { for (const f of frames) f.stale = true; requestAnimationFrame(loop); });
  window.BOARD = { go, turn, pick(id) { sel = id; pickAt = clockNow; fill(); }, frames, get show() { return show; }, open() { $('#mode [data-mode=cross]').click(); } };
}
