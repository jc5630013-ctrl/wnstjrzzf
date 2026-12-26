/* 광산이 가운데인 다섯 칸 메뉴와 모드 창의 본보기를 실제 게임 화면 위에 얹어 찍는다.
   게임 폴더를 http로 띄워 놓고: node draft/ui.js http://127.0.0.1:8000/ 출력폴더 */
const { chromium } = require('playwright'), fs = require('fs'), S = __dirname + '/', [, , URL0 = 'http://127.0.0.1:8000/', OUT = '.'] = process.argv, O = OUT.replace(/\/?$/, '/');
const base = fs.readFileSync(S + 'base.js', 'utf8');
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 360, height: 676 }, deviceScaleFactor: 3, hasTouch: true })).newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(URL0); await p.waitForTimeout(500);
  await p.addScriptTag({ content: `window.MEET = (() => { ${base}; return { put, bug, digits, moon, gemAt: typeof gemAt === 'undefined' ? null : gemAt, plain, dig, inkOf: dyed }; })();` });
  await p.evaluate(() => { const s = MINE.save; Object.assign(s, { floor: 14, top: 13, know: 9, met: 1, poke: 1, bars: 1, runs: 9, gold: 860, slots: 4, fresh: [], seen: ['boulder', 'ice', 'keg', 'lamp', 'crystal', 'steam', 'lode', 'grub', 'jail', ...Object.keys(ODD), ...KINGS.map(k => k.id)], did: ['boulder', 'ice', 'keg', 'lamp', 'crystal', 'steam', 'apex'], deck: ['miner', 'sword', 'shield', 'healer'] }); for (const h of HEROES) { s.lv[h.id] = 5; s.pick[h.id] = [0, 0]; } MINE.prune(); MINE.home('home'); });
  await p.addStyleTag({ content: `
    #bar.five{z-index:3;grid-template-columns:1fr 1fr 1.28fr 1fr 1fr!important;position:relative;overflow:visible}
    #bar.five button{font-size:13.5px}
    #bar.five .mid{position:relative;z-index:2;margin-top:-17px;height:83px;border:0;background:var(--mark);clip-path:polygon(9px 0,calc(100% - 9px) 0,100% 9px,100% 100%,0 100%,0 9px);font-size:17px;gap:4px;padding-top:4px}
    #bar.five .mid.now{background:linear-gradient(#ffe58c 4px,var(--gold) 4px);color:var(--ink)}
    #bar.five .mid+button{border-left:0}
    #modes{position:absolute;inset:0;display:none;flex-direction:column;gap:9px;padding:9px 12px 26px;background:var(--rock)}
    #modes canvas{flex:1;min-height:0;width:100%;clip-path:polygon(7px 0,calc(100% - 7px) 0,100% 7px,100% calc(100% - 7px),calc(100% - 7px) 100%,7px 100%,0 calc(100% - 7px),0 7px)}
    footer,.rail{overflow:visible!important}` });
  const bar = now => p.evaluate(now => {
    const make = (shapes, w, col) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = w * 3; c.style.cssText = `width:${w}px;height:${w}px`; g.scale(w * 3 / 24, w * 3 / 24); g.translate(12, 12); for (const q of shapes) cut(g, q, col); return c; };
    const flip = q => q.map((v, i) => i % 2 ? v : -v), grid = [block(-9.4, -9.4, -1.2, -1.2, 1), block(1.2, -9.4, 9.4, -1.2, 1), block(-9.4, 1.2, -1.2, 9.4, 1), block(1.2, 1.2, 9.4, 9.4, 1)], shop = [[-9.6, -3.4, -7, -9, 7, -9, 9.6, -3.4, 9.6, -1, 6.4, 1, 3.2, -1, 0, 1, -3.2, -1, -6.4, 1, -9.6, -1], [-7.8, 2.6, -5.2, 2.6, -5.2, 6.6, 0.6, 6.6, 0.6, 2.6, 3, 2.6, 3, 9.2, -7.8, 9.2], [4.6, 2.6, 7.8, 2.6, 7.8, 9.2, 4.6, 9.2]];
    const list = [['연장통', ICONS.box, 'box'], ['모드', grid, 'mode'], ['광산', ICONS.mine, 'home'], ['겨루기', [ICONS.blade[0], flip(ICONS.blade[0])], 'duel'], ['가게', shop, 'shop']], bar = document.querySelector('#bar'); bar.className = 'five'; bar.innerHTML = '';
    for (const [name, art, id] of list) { const btn = document.createElement('button'), on = id === now, mid = id === 'home'; btn.className = `${mid ? 'mid' : ''} ${on ? 'now' : ''}`; btn.append(make(art, mid ? 44 : 32, on ? (mid ? INK : GOLD) : PAPER), name); bar.append(btn); }
    const ears = document.querySelector('.ears'); if (!ears.querySelector('.qq')) { const q = document.createElement('button'); q.className = 'icon qq'; q.append(make(ICONS.help, 27, PAPER)); ears.prepend(q); }
  }, now);
  await bar('home'); await p.waitForTimeout(500); await p.screenshot({ path: O + 'ui-home.png' });
  await p.evaluate(() => {
    const { put, bug, digits, moon } = MEET, app = document.querySelector('#lobby'), m = document.createElement('div'); m.id = 'modes';
    const head = document.querySelector('#top').getBoundingClientRect(), foot = document.querySelector('#bar').getBoundingClientRect(); m.style.cssText = `display:flex;position:fixed;left:0;right:0;top:${head.bottom}px;bottom:${innerHeight - foot.top}px;z-index:1`; document.querySelector('#home').style.visibility = 'hidden'; document.querySelector('#go').style.visibility = 'hidden'; app.append(m);
    const W = 112, queue = [], scene = (...a) => { const c = document.createElement('canvas'); m.append(c); queue.push([c, ...a]); }, paint = (c, name, tag, draw, dark = '#14222e') => { const r = c.box, k = r.width * 3 / W, H = r.height * 3 / k, g = c.getContext('2d'); c.width = r.width * 3; c.height = r.height * 3; g.scale(k, k); draw(g, H);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const text = (t, x, y, s, col) => { g.font = `800 ${s}px Yeonjang,sans-serif`; g.lineJoin = 'round'; g.fillStyle = dark; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.fillText(t, x + Math.cos(a) * s * 0.085, y + Math.sin(a) * s * 0.085); } g.fillText(t, x + s * 0.1, y + s * 0.16); g.fillStyle = col; g.fillText(t, x, y); }; text(name, 5, 13.6, 10.4, PAPER); if (tag) { g.font = '800 6.6px Yeonjang,sans-serif'; const w = g.measureText(tag).width; cut(g, block(4.6, H - 11.6, 4.6 + w + 7, H - 3.4, 1.4), dark); g.fillStyle = GOLD; g.fillText(tag, 8.1, H - 5.2); } };
    const o = (k, form = 1, more = {}) => ({ k, form, look: [0.7, 0.1], ...more });
    /* 끝없는 굴 */
    scene('끝없는 굴', '지하 12층', (g, H) => { const th = CAVES[1]; cut(g, [0, 0, W, 0, W, H, 0, H], th.floor); cut(g, [0, 0, 60, 0, 54, H, 0, H], th.rock); cut(g, [54, H, 60, 0, 63, 0, 57, H], th.face);
      const cx = 86, cy = H / 2 + 0.6; for (const [s, a, c] of [[1, INK, '#5c6570'], [0.7, INK, CAVES[2].floor], [0.62, CAVES[2].rock, '#5c6570'], [0.42, INK, CAVES[3].floor], [0.35, INK, '#23262d']]) { cut(g, block(cx - 23 * s, cy - 18 * s, cx + 23 * s, cy + 18 * s, 2 * s), a); cut(g, block(cx - 21 * s, cy - 16 * s, cx + 21 * s, cy + 16 * s, 2 * s), c); }
      put(g, 'sword', 104, cy + 9, th, o(0.62, 1, { look: [-0.8, 0.3], tilt: 0.2 })); put(g, 'miner', 68, cy + 15, th, o(0.66, 1, { tilt: -0.1, look: [0.8, 0] })); put(g, 'healer', 88, cy + 8.6, th, o(0.36, 1, { tilt: 0.3, lift: 2 })); });
    /* 빛 피하기 */
    scene('빛 피하기', '41초', (g, H) => { const th = CAVES[0]; cut(g, [0, 0, W, 0, W, H, 0, H], '#6b6a4a'); cut(g, [0, 0, 44, 0, 40, H, 0, H], '#2c3a33');
      const edge = []; for (let i = 0; i <= 8; i++) edge.push(84 + (i % 2 ? 3 : -3) - i * 0.9, H * i / 8); cut(g, [...edge.map((v, i) => i % 2 ? v : v - 5), W, H, W, 0], '#ff9a2e'); cut(g, [...edge.map((v, i) => i % 2 ? v : v - 1.6), W, H, W, 0], GOLD); cut(g, [...edge.map((v, i) => i % 2 ? v : v + 3), W, H, W, 0], '#fff3c4');
      cut(g, blob(103, H * 0.42, 9, 11), '#ffffff'); for (const [x, y] of [[60, 7], [54, 16], [57, 30]]) cut(g, nick(x, y, x + 13, y, 1.5), 'rgba(255,246,224,.7)');
      put(g, 'mole', 69, H - 5, th, o(0.72, 1, { flip: 1, tilt: 0.3, look: [0.2, 0] })); put(g, 'sword', 51, H - 8.6, th, o(0.7, 1, { flip: 1, tilt: 0.24, look: [0.9, 0] })); cut(g, blob(78, H - 5, 3, 7), INK); cut(g, blob(78, H - 5, 2.3, 7), GOLD); }, '#2a1a0c');
    /* 디펜스 */
    scene('광차 지키기', '8떼', (g, H) => { const th = CAVES[2]; cut(g, [0, 0, W, 0, W, H, 0, H], th.floor); cut(g, [0, 0, W, 0, W, 5.6, 76, 8, 60, 5, 40, 8.4, 0, 6], th.rock); cut(g, [0, 0, 44, 0, 40, H, 0, H], mix(th.rock, th.face, 0.3));
      const y = H - 7; cut(g, [40, y + 1.6, W, y + 1.6, W, y + 3.2, 40, y + 3.2], '#4c565e'); for (let x = 42; x < W; x += 6) cut(g, block(x, y + 0.6, x + 2.6, y + 4.8), '#5c3015');
      for (const [a, b, r, c] of [[70, 12, 3.6, '#5ad0e6'], [76, 14, 4, GOLD], [82, 12, 3.8, '#e38a4a'], [78, 16, 3.4, '#cfd8dc'], [72, 16, 3.4, GOLD]]) { cut(g, blob(a, y - b, r + 0.7, 7), INK); cut(g, blob(a, y - b, r, 7), c); cut(g, blob(a - 0.8, y - b - 1, r * 0.5, 5), PAPER); }
      cut(g, [63, y - 13, 91, y - 13, 87, y - 2, 67, y - 2], INK); cut(g, [64.4, y - 12, 89.6, y - 12, 86, y - 3, 68, y - 3], '#6d7884'); cut(g, [78, y - 12, 89.6, y - 12, 86, y - 3, 78, y - 3], '#4c565e'); for (const x of [70.6, 83.4]) { cut(g, blob(x, y, 3.4, 9), INK); cut(g, blob(x, y, 1.6, 7), '#9aa5ae'); }
      put(g, 'shield', 57, y + 3, th, o(0.66, 1, { flip: 1, look: [0.8, 0] })); put(g, 'archer', 95, y + 3, th, o(0.66, 1)); bug(g, 'spider', 45, y - 1, 0.1, th, 0.62); bug(g, 'beetle', 107, y - 4, Math.PI, th, 0.62); bug(g, 'bat', 104, 12, 0, th, 0.6, { up: 3 }); }, '#2a1008');
    /* 다음에 들어올 자리 */
    scene('', '', (g, H) => { cut(g, [0, 0, W, 0, W, H, 0, H], '#1c2a30'); for (let i = -2; i < 12; i++) cut(g, [i * 12, 0, i * 12 + 6, 0, i * 12 - 4, H, i * 12 - 10, H], '#21333a'); g.save(); g.translate(W / 2, H / 2); for (const q of ICONS.lock) cut(g, q, '#6d8790', 0, 0, 0.92); g.restore(); });
    for (const q of queue) q[0].box = q[0].getBoundingClientRect(); for (const q of queue) paint(...q);
  });
  await bar('mode'); await p.waitForTimeout(300); await p.screenshot({ path: O + 'ui-mode.png' }); await b.close();
})();
