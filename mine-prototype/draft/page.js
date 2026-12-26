/* 회의 그림을 한 장으로 뽑는다. node draft/page.js 장면파일,장면파일 출력.png [사진 폴더] */
const { chromium } = require('playwright'), fs = require('fs'), S = __dirname + '/', M = S + '../', T = [M + 'things.js'];
(async () => {
  const b = await chromium.launch(), f64 = n => 'data:font/woff2;base64,' + fs.readFileSync(M + 'fonts/' + n).toString('base64'), p = await b.newPage({ viewport: { width: 360, height: 300 }, deviceScaleFactor: 3 }), errs = []; p.on('pageerror', e => errs.push(e.stack.slice(0, 400)));
  await p.setContent(`<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Heavy;src:url(${f64('Yeonjang-Heavy.woff2')})}@font-face{font-family:Text;src:url(${f64('Yeonjang-Text.woff2')})}
*{box-sizing:border-box;margin:0}body{width:360px;background:#1b2f28;color:#fff6e0;font-family:Text;padding:0 8px 12px;word-break:keep-all}
h1{font:34px/1 Heavy;font-weight:400;padding:17px 2px 0;text-align:center}h2{font:16.5px/1.2 Text;font-weight:400;text-align:center;padding:7px 0 13px;color:#d8c792}
#s{display:grid;grid-template-columns:1fr 1fr;gap:9px 8px}
.c{position:relative;background:#fff6e0;color:#17191c;clip-path:polygon(6px 0,calc(100% - 6px) 0,100% 6px,100% calc(100% - 6px),calc(100% - 6px) 100%,6px 100%,0 calc(100% - 6px),0 6px)}
.c>canvas{display:block;width:168px;height:var(--h,194px)}.big{grid-column:1/-1}.big>canvas{width:344px;height:300px}.wide,.pair{grid-column:1/-1}.wide>canvas{width:344px;height:var(--h)}
.c h3{position:absolute;left:0;right:0;top:9px;text-align:center;font:var(--z,22px)/1.04 Heavy;font-weight:400;color:#fff6e0;letter-spacing:-.02em;text-shadow:-1.5px -1.5px var(--e),1.5px -1.5px var(--e),-1.5px 1.5px var(--e),1.5px 1.5px var(--e),0 -1.6px var(--e),0 1.6px var(--e),-1.6px 0 var(--e),1.6px 0 var(--e),1.2px 2.4px var(--e),1.8px 3.4px var(--e),2.4px 4.4px var(--e)}
.c i{position:absolute;left:0;top:calc(var(--h,194px) - 26px);min-width:30px;height:30px;padding:0 7px;display:grid;place-items:center;background:#ffc526;font:21px/1 Heavy;font-style:normal;clip-path:polygon(0 0,calc(100% - 7px) 0,100% 7px,100% 100%,0 100%)}.big i{top:270px;height:34px;font-size:24px;padding:0 9px}.wide i{top:calc(var(--h) - 26px)}
.c p{padding:8px 9px 10px;font:14.6px/1.26 Text;min-height:56px;display:grid;align-content:center;text-align:center}.c i.new{top:0;left:0;height:25px;padding:0 9px 0 8px;color:#17191c;clip-path:polygon(0 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%)}.c:has(i.new) h3{left:58px;right:4px}.wide:has(i.new) h3{left:0;right:0}.big p{font-size:16.5px;padding:10px 9px 12px}.wide p,.pair p{font-size:16.5px;padding:10px 9px 12px}
.pair{background:var(--back,#14222e)}.pair h3{position:static;padding:11px 0 9px}.pair .two{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 9px 9px}.pair .two div{position:relative}.pair img{display:block;width:100%;height:var(--h);object-fit:cover;object-position:50% var(--y,50%);clip-path:polygon(5px 0,calc(100% - 5px) 0,100% 5px,100% calc(100% - 5px),calc(100% - 5px) 100%,5px 100%,0 calc(100% - 5px),0 5px)}
.pair b{display:block;padding-top:7px;text-align:center;font:17px/1.1 Heavy;font-weight:400;color:#fff6e0}.pair b.on{color:#ffc526}.pair p{background:#fff6e0}
</style><h1></h1><h2></h2><div id="s"></div>`);
  for (const f of [M + 'config.js', M + 'art.js', M + 'legend.js', M + 'west.js', M + 'bugs.js', ...T, S + 'base.js', S + 'west.js', S + 'pirate.js', S + 'goblin.js', ...process.argv[2].split(',').map(f => S + f)]) await p.addScriptTag({ content: fs.readFileSync(f, 'utf8') });
  const shots = await p.evaluate(() => SHEET.cards.flatMap(c => c.pair ? c.pair.map(q => q.img) : [])), data = {}; for (const f of new Set(shots)) data[f] = 'data:image/png;base64,' + fs.readFileSync(process.argv[4] ? process.argv[4] + '/' + f : f).toString('base64');
  await p.evaluate(async data => {
    await Promise.all([document.fonts.load('20px Heavy', '새12'), document.fonts.load('14px Text', '새')]);
    document.querySelector('h1').textContent = SHEET.title; document.querySelector('h2').textContent = SHEET.sub;
    const s = document.querySelector('#s');
    for (const o of SHEET.cards) {
      const d = document.createElement('div'); d.style.setProperty('--e', o.dark || '#14222e'); if (o.size) d.style.setProperty('--z', o.size + 'px'); s.append(d);
      if (o.pair) { d.className = 'c pair'; d.style.setProperty('--h', o.high + 'px'); if (o.back) d.style.setProperty('--back', o.back); if (o.y) d.style.setProperty('--y', o.y); d.innerHTML = `<h3>${o.name}</h3><div class="two">${o.pair.map(q => `<div><img src="${data[q.img]}">${q.label ? `<b class="${q.on ? 'on' : ''}">${q.label}</b>` : ''}</div>`).join('')}</div><p>${o.text}</p>`; continue; }
      const [W, H, u] = o.big ? [344, 300, 172] : o.wide ? [344, o.wide, 172] : [168, o.tall || 194, 104]; d.className = 'c' + (o.big ? ' big' : o.wide ? ' wide' : ''); d.style.setProperty('--h', H + 'px'); d.innerHTML = `<canvas width=${W * 3} height=${H * 3}></canvas><h3>${o.name}</h3>${o.no ? `<i class="${o.fresh ? 'new' : ''}" style="${o.tag ? `background:${o.tag};color:#fff;` : ''}${o.noSize ? `font-size:${o.noSize}px;` : ''}">${o.no}</i>` : ''}<p>${o.text}</p>`; const g = d.querySelector('canvas').getContext('2d'); g.scale(3 * W / u, 3 * W / u); o.draw(g);
    }
    await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode()));
  }, data);
  await p.waitForTimeout(200); await p.screenshot({ path: process.argv[3], fullPage: true }); console.log(errs.length ? errs.join('\n') : 'no errors', await p.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight])); await b.close();
})();
