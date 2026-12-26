/* 끝없는 굴에서 층마다 고르는 카드. 이름, 두 줄 설명, 그림, 언제 나올 수 있는가가 여기 있다.
   숫자는 config.js의 PLAY에, 카드가 바꾸는 규칙은 game.js에 있다(has('이름')으로 찾는다).

   카드의 규칙
   1. 숫자만 오르는 카드는 없다. 카드마다 판의 규칙이 하나씩 바뀐다.
   2. 첫 줄은 달라지는 규칙, 둘째 줄은 그 값이다. 공짜로 세지는 카드는 없다.
   3. 글은 하는 일만 적는다.

   text(o) 두 줄 설명. o.a와 o.b는 카드가 정해 준 연장이다
   kind    self 연장 하나나 둘을 바꾼다, rule 굴의 규칙을 바꾼다, tame 몬스터를 길들인다, tool 연장이 바뀐다
   aim     연장을 몇 고르는가. fit(t, d)는 고를 수 있는 연장인가(t는 연장, d는 지금까지의 모든 것)
   can(d)  지금 나와도 되는가. not은 함께 가질 수 없는 카드
   law(l)  굴의 숫자(config.js의 DEEP)를 바꾼다. all은 모든 연장에게 곱하는 힘
   art     그림. 가운데 바닥이 (0,0)이고 가로 -32~32, 세로 -42~10 */
'use strict';
/* 길들인 몬스터는 하얗고 눈이 파랗다. 먹빛 몸에 붉은 눈인 적과 바로 갈린다 */
const TAMED = { col: '#cddae3', lit: '#ffffff', deep: '#526b7e', eye: '#0f9fcf' };
const CLEAR = '#c9f1ff';   // 유리 날의 빛깔
/* 받침이 있으면 a, 없으면 b를 붙인다 */
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);
/* 못 하나. 바닥에 삐죽 서 있다 */
const drawNail = (g, x, y, k = 1, a = 0) => {
  g.save(); g.translate(x, y); g.scale(k, k); cut(g, blob(1.6, 0.6, 2.6, 6, 0.2, 0.4), 'rgba(20,18,10,.3)'); g.rotate(a);
  cut(g, [-0.9, 0, -0.7, -6.6, 0.9, -6.6, 1, 0], '#9aa7af'); cut(g, [-0.9, 0, -0.7, -6.6, 0, -6.6, 0, 0], '#e3ebee'); cut(g, [-2.6, -6.4, -2.4, -8.2, 2.6, -8.2, 2.7, -6.4], '#6d7a83'); cut(g, [-2.4, -7.5, -2.4, -8.2, 2.6, -8.2, 2.6, -7.5], '#e3ebee'); g.restore();
};
const CARDS = (() => {
  const nameOf = id => HEROES.find(h => h.id === id).name, hue = id => ROLES[HEROES.find(h => h.id === id).role].color;
  const ga = id => josa(nameOf(id), '이', '가'), wa = id => josa(nameOf(id), '과', '와'), eul = id => josa(nameOf(id), '을', '를');
  const won = n => `${Math.round(n * 10)}할`;
  /* 그림에 서 있는 연장 하나 */
  const doll = (g, id, x, y, k, th, o = {}) => {
    const s = { ...inks(o.tint ? mix(hue(id), o.tint, o.dye || 0.5) : hue(id), th, th.face, o.dim || 0), form: o.form || 0, look: o.look || [0.6, 0.05], t: 1.1, slant: o.slant || 0, joy: o.joy, still: o.still, lid: o.lid || 0, fire: o.fire, flip: o.flip };
    g.save(); g.translate(x, y); g.scale(k, k);
    if (!o.air) castTool(g, id, { ...s, tilt: o.tilt }, 'rgba(20,18,10,.27)');
    g.translate(0, -(o.up || 0)); if (o.tilt) g.rotate(o.tilt); if (o.flip) g.scale(-1, 1); drawTool(g, id, s); g.restore();
  };
  const bug = (g, id, x, y, k, turn, ink = FOE, more = {}) => { g.save(); g.translate(x, y); g.scale(k, k); castBug(g, id, { turn, run: 0.2, bite: 0.8, ...more }, 'rgba(20,18,10,.27)', more.up || 0); g.translate(0, -(more.up || 0)); drawBug(g, id, { ...ink, turn, run: 0.2, bite: 0.8, t: 1, ...more }); g.restore(); };
  const word = (g, text, x, y, px, col = PAPER, deep = INK) => { g.font = `800 ${px}px Yeonjang,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = deep; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0.8, 1.6]]) g.fillText(text, x + a * px * 0.08, y + b * px * 0.08); g.fillStyle = col; g.fillText(text, x, y); };
  const sparks = (g, list, col = PAPER) => { for (const [x, y, r] of list) drawGlint(g, x, y, r, col); };
  /* 휘어 가는 화살표 */
  const arrow = (g, x0, y0, x1, y1, lift, w, col) => {
    const p = []; for (let i = 0; i <= 8; i++) { const q = i / 8 * 0.86; p.push(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - Math.sin(i / 8 * 0.86 * Math.PI) * lift); }
    const a = Math.atan2(y1 - p.at(-1), x1 - p.at(-2)), c = Math.cos(a), s = Math.sin(a), z = w * 1.9, [ex, ey] = p.slice(-2);
    for (const [k, o] of [[INK, 0.9], [col, 0]]) { cut(g, strip(p, w + o * 1.6), k, o * 0.7, o); cut(g, [ex - s * -z, ey + c * -z, x1 + c * w * 0.6, y1 + s * w * 0.6, ex - s * z, ey + c * z], k, o * 0.7, o); }
  };
  const burst = (g, x, y, r) => [[1, INK], [0.86, '#e0481e'], [0.6, GOLD], [0.34, PAPER]].forEach(([k, col], n) => { const p = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + n * 0.24, l = r * k * (i % 2 ? 0.66 : 1) * WOB[(i * 5 + n) % 12]; p.push(Math.cos(a) * l, Math.sin(a) * l * 0.9); } cut(g, p, col, x, y); });
  const heart = (g, x, y, k) => { cut(g, HEART, INK, x + 0.5 * k, y + 0.8 * k, k * 1.18); cut(g, HEART, RED, x, y, k); cut(g, HEART, '#ff9a86', x - 1.6 * k, y - 1.6 * k, k * 0.34); };
  const door = (g, x, y, k, th, o) => { g.save(); g.translate(x, y); g.scale(k, k); drawHatch(g, { x: 0, y: 0, need: 9, fill: [], open: 0, clasp: 0, t: 0.4, ...o }, th); g.restore(); };
  const panel = (g, x, y, w, h, col, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); cut(g, block(-w, -h, w, h + 1.6, 2.2), INK, 0.8, 1.2); cut(g, block(-w, -h, w, h + 1.2, 2.2), '#c9bd9c'); cut(g, block(-w, -h, w, h, 2.2), PAPER); cut(g, block(-w + 1.6, -h + 1.6, w - 1.6, h - 1.6, 1.6), col); g.restore(); };
  const stone4 = (g, x, y, k, th) => { const p = [-11, 5, -12.4, -4, -7, -11.6, 1.4, -13, 9, -9.4, 12, -1.6, 10, 5.6]; cut(g, p, 'rgba(20,18,10,.3)', x + 3 * k, y + 1.6 * k, k); cut(g, p, th.face, x, y, k); cut(g, [-12.4, -5, -7, -11.6, 1.4, -13, 9, -9.4, 12, -3, 6.4, 0.6, -5, 1], th.rock, x, y, k); cut(g, [-12.4, -5, -7, -11.6, 1.4, -13, 0.6, -11.4, -6.4, -10, -11.2, -4], th.edge, x, y, k); };

  const L = {
    /* ---------- 연장을 바꾼다 ---------- */
    swap: { name: '스킬 맞바꾸기', kind: 'self', aim: 2, can: d => d.team.length > 1, fit: () => true,
      text: o => [`${wa(o.a)} ${ga(o.b)} 스킬을 맞바꾼다`, `둘 다 스킬이 ${won(1 - PLAY.swap)} 빨리 찬다`],
      art(g, o, th) { doll(g, o.a, -17, 4, 0.98, th, { slant: 0.2 }); doll(g, o.b, 17, 4, 0.98, th, { flip: true, slant: 0.2 }); arrow(g, -13, -30, 13, -31, 8, 3, FIRE); arrow(g, 9, -21, -9, -20, -6, 3, GOLD); } },
    borrow: { name: '스킬 하나 더', kind: 'self', aim: 2, can: d => d.team.length > 1, fit: (t, d, n) => n || t.arts.length < 2,
      text: o => [`${ga(o.a)} ${nameOf(o.b)}의 스킬까지 함께 쓴다`, `대신 ${nameOf(o.a)}의 스킬이 조금 더 늦게 찬다`],
      art(g, o, th) { g.globalAlpha = 0.9; doll(g, o.b, 13, -3, 0.9, th, { tint: FIRE, dye: 0.55, air: true, look: [-0.5, 0.2], flip: true }); g.globalAlpha = 1; doll(g, o.a, -7, 5, 1.12, th, { slant: 0.3 }); drawFire(g, -22, -30, 0.84, 1); drawFire(g, 25, -31, 0.84, 2.2); } },
    merge: { name: '한 몸', kind: 'self', aim: 2, can: d => d.team.length > 2, fit: t => !t.rider && !t.twin,
      text: o => [`${ga(o.b)} ${nameOf(o.a)} 머리에 올라타 한 몸이 된다`, '힘을 더하고 스킬도 함께 쓴다. 자리가 하나 빈다'],
      art(g, o, th) { const top = headOf(o.a, 0); doll(g, o.a, 0, 7, 0.96, th, { slant: 0.2 }); doll(g, o.b, 0, 7 + top * 0.96 + 2.4, 0.66, th, { air: true, joy: true }); gusts(g, [[-24, -8, -25, -22, 2.4], [24, -8, 25, -22, 2.4]]); sparks(g, [[-20, -30, 3.4], [21, -34, 4.2]], GOLD); } },
    twin: { name: '둘로 나뉘기', kind: 'self', aim: 1, can: () => true, fit: t => !t.twin && !t.rider,
      text: o => [`${ga(o.a)} 둘로 나뉘어 따로 일한다`, `대신 저마다 힘과 체력이 ${won(PLAY.twin.hp)}이다`],
      art(g, o, th) { doll(g, o.a, -15, 4, 0.94, th, { slant: 0.2, flip: true }); doll(g, o.a, 15, 4, 0.94, th, { slant: 0.2 }); drawBolt(g, [0, -40, -2.4, -18, 1.6, 9], 2.6, 3); } },
    giant: { name: '거인', kind: 'self', aim: 1, can: () => true, fit: t => !t.big && !t.twin,
      text: o => [`${ga(o.a)} 집채만 해져서 바위를 밟아 부순다`, '대신 걸음이 느리다'],
      art(g, o, th) { stone4(g, 21, 5, 0.74, th); bug(g, 'spider', -23, 6, 0.6, 2.6); doll(g, o.a, 0, 9, 1.62, th, { slant: 0.3 }); for (const [x, y, r] of [[13, -1, 1.8], [26, -6, 1.5], [17, -7, 1.2]]) cut(g, blob(x, y, r, 5, x), th.edge); } },
    glass: { name: '유리 날', kind: 'self', aim: 1, can: d => !d.cards.includes('bond'), fit: t => !t.glass && !t.twin && /dig|fight/.test(HEROES.find(h => h.id === t.id).role),
      text: o => [`${nameOf(o.a)}의 캐고 때리는 힘이 세 배가 된다`, `대신 ${PLAY.frail}대를 맞으면 깨진다`],
      art(g, o, th) { doll(g, o.a, 0, 7, 1.36, th, { tint: CLEAR, dye: 0.7, slant: 0.24 }); for (const p of [[-8, -12, -3, -17, -5, -23], [6, -8, 3, -13, 8, -18]]) cut(g, strip(p, 0.9), '#ffffff'); sparks(g, [[-19, -27, 5], [18, -31, 3.6], [21, -7, 4.4]]); } },

    /* ---------- 문 ---------- */
    maw: { name: '삼키는 문', kind: 'rule',
      text: () => ['문이 위로 지나가는 몬스터를 삼킨다', `대신 문을 여는 데 광물이 ${PLAY.maw.ore}개 더 든다`], law: l => { l.ore = add(l.ore, PLAY.maw.ore); },
      art(g, o, th) { door(g, 0, -6, 1.24, th, { open: 1 }); g.save(); g.beginPath(); g.rect(-14, -40, 28, 41); g.clip(); bug(g, 'spider', 1, -5, 0.86, 0.9); g.restore(); bug(g, 'spider', -25, 5, 0.6, -0.6); gusts(g, [[-7, -36, -6, -24, 2.4], [8, -38, 8, -26, 2.4]]); } },
    either: { name: '한쪽만 채우기', kind: 'rule',
      text: () => ['광물이나 몬스터 하나만 다 채워도 문이 열린다', '대신 둘 다 훨씬 많이 채워야 한다'], law: l => { l.ore = most(l.ore, PLAY.either, 22); l.mon = most(l.mon, PLAY.either, 60); },
      art(g, o, th) { gemAt(g, 'gold', -16, -13, 1.75); bug(g, 'spider', 17, -9, 1.1, 2.7); cut(g, nick(5, -40, -5, 10, 3), INK, 0.8, 0.8); cut(g, nick(5, -40, -5, 10, 2.6), PAPER); g.save(); g.translate(-12, 0); g.scale(1.05, 1.05); for (const p of ICON.check) { cut(g, p, INK, 0.9, 1.1); cut(g, p, '#58b04a'); } g.restore(); } },
    bet: { name: '내기', kind: 'rule', can: d => d.floor > 3, not: ['hunt'],
      text: () => [`층마다 ${PLAY.bet.sec}초 안에 문을 열면 시간을 두 배로 받는다`, '대신 늦으면 하나도 못 받는다'],
      art(g, o, th) { drawTick(g, -10, -13, 2.5, 0.42); arrow(g, 7, 2, 22, -12, 7, 3, GOLD); drawTick(g, 21, -25, 1.1, 0.2); drawTick(g, 25, -3, 1.1, 0.2); } },
    hunt: { name: '사냥해서 얻는 시간', kind: 'rule', can: d => d.floor > 3, not: ['bet', 'rooster'],
      text: () => [`몬스터를 잡을 때마다 ${PLAY.hunt.sec}초를 얻는다`, '대신 문은 시간을 주지 않는다'],
      art(g, o, th) { burst(g, 0, -10, 15); bug(g, 'spider', 0, -8, 0.8, 2.4); for (const [x, y, k, q] of [[-22, -26, 1.3, 0.1], [20, -29, 1.5, 0.3], [24, -4, 1.1, 0.6], [-23, -1, 1, 0.8]]) drawTick(g, x, y, k, q); } },

    /* ---------- 광물 ---------- */
    shard: { name: '튀는 조각', kind: 'rule',
      text: () => ['광물이 부서지면 조각이 튀어 몬스터에 박힌다', '대신 광물이 조금 더 단단하다'], law: l => { l.rockHp = mul(l.rockHp, PLAY.shard.rock); },
      art(g, o, th) { gemAt(g, 'copper', -17, -7, 1.6); bug(g, 'spider', 19, 1, 0.92, 2.9); bug(g, 'bat', 17, -27, 0.86, 0, FOE, { up: 0 }); for (const [x0, y0, x1, y1] of [[-8, -9, 13, -3], [-9, -14, 11, -25], [-14, -18, -4, -36]]) { cut(g, nick(x0, y0, x1, y1, 2.6), PAPER); cut(g, blob(x1, y1, 3, 6, x0), '#7f3015'); cut(g, blob(x1 - 0.6, y1 - 0.8, 2.2, 6, x0), '#ffbd8c'); } } },
    chain: { name: '번지는 금', kind: 'rule',
      text: () => ['광물이 부서지면 곁의 광물에도 금이 번진다', `대신 광물이 ${won(PLAY.chain.rock - 1)} 더 단단하다`], law: l => { l.rockHp = mul(l.rockHp, PLAY.chain.rock); },
      art(g, o, th) { for (const [id, x, y, k] of [['copper', -19, -20, 1.3], ['iron', 1, -7, 1.4], ['gold', 20, -23, 1.3]]) gemAt(g, id, x, y, k); drawRift(g, -30, -34, -8, -8, 1, 0, 3); drawRift(g, -8, -8, 12, -9, 1, 0, 5); drawRift(g, 12, -9, 29, -32, 1, 0, 8); for (const [x, y] of [[-19, -20], [1, -7], [20, -23]]) burstAt(g, x, y); } },
    bounty: { name: '문에 박는 사냥', kind: 'rule',
      text: () => [`몬스터를 ${PLAY.bounty.every}마리 잡을 때마다 광물이 하나 박힌다`, '대신 몬스터를 더 많이 잡아야 한다'], law: l => { l.mon = most(l.mon, PLAY.bounty.mon, 60); },
      art(g, o, th) { for (const [x, y, a] of [[-23, -24, 0.8], [-9, -31, 1.4], [-20, -4, 0.2]]) bug(g, 'spider', x, y, 0.62, a); door(g, 13, -6, 1.06, th, { fill: ['copper', null, 'gold', null, 'iron'] }); arrow(g, -11, -13, 5, -8, 7, 2.8, GOLD); } },
    geode: { name: '속 찬 바위', kind: 'rule',
      text: () => ['바위를 부수면 셋에 하나는 광물이 나온다', '대신 바위가 더 단단하다'], law: l => { l.rock = Math.round(l.rock * PLAY.geode.rock); },
      art(g, o, th) { stone4(g, -4, 2, 1.9, th); cut(g, blob(-1, -9, 11.4, 10, 0.4, 0.86), INK); gemAt(g, 'gold', -1, -9, 1.28); gemAt(g, 'copper', 22, 1, 0.7); sparks(g, [[-20, -28, 4], [17, -30, 5], [25, -12, 3]], GOLD); } },
    creep: { name: '기어가는 광물', kind: 'rule',
      text: () => ['광물이 하나씩 벽에서 빠져나와 문으로 기어간다', `대신 연장이 캐는 힘이 ${won(1 - PLAY.creep.mine)} 줄어든다`], all: { mine: PLAY.creep.mine },
      art(g, o, th) { walker(g, 'gold', -6, 1, 1.3, 0.3); walker(g, 'copper', -26, -17, 0.8, 0.8); door(g, 22, -14, 0.8, th, { fill: ['copper'] }); gusts(g, [[-24, 5, -17, 5, 1.6], [-27, 0, -19, 0, 1.4]], th.shade); } },

    /* ---------- 시간과 스킬 ---------- */
    haste: { name: '시간으로 사는 스킬', kind: 'rule', not: ['blood', 'brew', 'chorus', 'order', 'ember', 'echo'],
      text: () => ['스킬이 쓰자마자 다시 찬다', `대신 한 번 쓸 때마다 ${PLAY.haste.sec}초를 낸다`],
      art(g, o, th) { drawTick(g, -16, -14, 1.9, 0.6); arrow(g, -4, -17, 9, -17, 0, 3.2, PAPER); for (const [x, y, k] of [[17, -24, 1.3], [26, -10, 0.9], [13, -3, 1]]) drawFire(g, x, y, k, x); cut(g, nick(-28, -30, -5, 1, 2.6), RED); } },
    blood: { name: '체력으로 사는 스킬', kind: 'rule', not: ['haste'],
      text: () => ['스킬이 절반 만에 다시 찬다', '대신 쓸 때마다 제 체력을 조금 낸다'], all: { cool: PLAY.blood.cool },
      art(g, o, th) { heart(g, -14, -14, 2.3); cut(g, strip([-15, -27, -11, -18, -17, -12, -13, -2], 1.4), INK); drawFire(g, 16, -11, 2, 1); gusts(g, [[2, -28, 8, -20, 2], [3, 3, 9, -3, 2]]); } },
    echo: { name: '메아리', kind: 'rule', not: ['haste'],
      text: () => [`쓴 스킬이 ${PLAY.echo.wait}초 뒤에 한 번 더 나온다`, '대신 스킬이 더 늦게 찬다'], all: { cool: PLAY.echo.cool },
      art(g, o, th) { for (const [x, y, a, q] of [[19, -20, 0.2, 0.35], [6, -17, 0.05, 0.65], [-10, -13, -0.1, 1]]) { g.globalAlpha = q; panel(g, x, y, 11.6, 15.6, th.floor, a); drawFire(g, x, y + 4, 1.5, x); g.globalAlpha = 1; } } },
    brew: { name: '묵힌 스킬', kind: 'rule', not: ['haste'],
      text: () => [`스킬은 묵힐수록 세져서 ${PLAY.brew.sec}초면 두 배가 넘는다`, '대신 차자마자 쓰면 약하다'],
      art(g, o, th) { for (const [x, y, k] of [[-23, 1, 0.8], [-8, -2, 1.5], [15, -7, 2.7]]) { cut(g, blob(x + k * 2, y + 4 * k, 5 * k, 9, 0.2, 0.3), 'rgba(20,18,10,.25)'); drawFire(g, x, y, k, x); } } },
    ember: { name: '참는 불꽃', kind: 'rule', not: ['haste'],
      text: () => ['스킬을 쓰지 않고 참으면 둘레의 몬스터가 탄다', '대신 스킬이 조금 늦게 찬다'], all: { cool: PLAY.ember.cool },
      art(g, o, th) { cut(g, halo(0, -3, 24, 13, 2.4, 20), FIRE); doll(g, o.who || 'miner', 0, 2, 1.04, th, { fire: 1.2, lid: 0.2 }); for (const a of [0.4, 1.5, 2.6, 3.9, 5.4]) drawFire(g, Math.cos(a) * 24, -3 + Math.sin(a) * 13, 0.8, a); bug(g, 'spider', 25, -22, 0.6, 2.4); } },
    chorus: { name: '한꺼번에', kind: 'rule', not: ['haste', 'order'],
      text: () => ['카드 하나를 누르면 모두가 스킬을 쓴다', '대신 가장 늦은 스킬에 맞춰 함께 찬다'],
      art(g, o, th) { for (const [x, y, a] of [[-20, -18, -0.16], [0, -21, 0], [20, -18, 0.16]]) { panel(g, x, y, 9.4, 13.6, th.floor, a); drawFire(g, x, y + 4, 1.25, x); } g.save(); g.translate(3, -3); g.scale(0.62, 0.62); drawHand(g, 0, 0, 1); g.restore(); } },
    order: { name: '차례 지키기', kind: 'rule', can: d => d.team.length > 2, not: ['haste', 'chorus'],
      text: () => ['카드를 왼쪽부터 차례로 쓰면 다음 카드가 금세 찬다', '대신 차례를 어기면 그 카드가 늦게 찬다'],
      art(g, o, th) { [[-22, 0.7], [0, 1], [22, 0.5]].forEach(([x, k], n) => { panel(g, x, -12, 9, 13.4, n === 1 ? GOLD : th.floor); drawFire(g, x, -8, n === 1 ? 1.5 : 0.9, n); }); arrow(g, -22, -30, -3, -30, 7, 2.6, PAPER); arrow(g, 3, -30, 22, -30, 7, 2.6, PAPER); } },
    rooster: { name: '닭이 눈뜨면', kind: 'rule', not: ['hunt'],
      text: () => [`${PLAY.rooster.at}초 아래로 남으면 모두 두 배로 빨라진다`, `대신 문이 주는 시간이 ${-PLAY.rooster.gain}초 줄어든다`],
      art(g, o, th) { g.save(); g.translate(5, 9); g.scale(1.42, 1.42); drawCock(g, 1, PAPER, '#d8c9a2'); g.restore(); gusts(g, [[-31, -28, -14, -26, 2.8], [-32, -16, -17, -15, 3.4], [-30, -4, -16, -4, 2.6]]); } },
    thick: { name: '느린 시계', kind: 'rule', not: ['hunt'],
      text: () => ['시계가 절반 빠르기로 간다', '대신 문이 주는 시간도 절반이다'],
      art(g, o, th) { drawTick(g, -6, -15, 2.9, 0.62); for (const [x, y] of [[13, -31], [22, -37]]) for (const [c, q] of [[INK, 0.8], [PAPER, 0]]) cut(g, ZED, c, x + q, y + q, 1.1); g.save(); g.beginPath(); g.rect(20, -20, 14, 34); g.clip(); drawTick(g, 20, -3, 1.7, 0.2); g.restore(); cut(g, nick(20, -15, 20, 8, 1.6), INK); } },

    /* ---------- 몸 ---------- */
    phoenix: { name: '마지막 스킬', kind: 'rule',
      text: () => [`쓰러지는 연장이 스킬을 쓰고 ${PLAY.phoenix.back}초 뒤에 일어난다`, `대신 모두 체력이 ${won(1 - PLAY.phoenix.all)} 줄어든다`], all: { hp: PLAY.phoenix.all },
      art(g, o, th) { drawFire(g, -8, -16, 3.1, 0.6); doll(g, o.who || 'sword', 14, 4, 1, th, { tilt: -1.28, dim: 0.2, fire: 1.1, slant: 0.3 }); arrow(g, 22, -15, 24, -36, 0, 2.8, GOLD); } },
    bond: { name: '이어진 목숨', kind: 'rule', can: d => d.team.length > 1 && !d.team.some(t => t.glass),
      text: () => ['모두의 체력이 하나로 이어지고 더 늘어난다', '대신 다 떨어지면 함께 쓰러진다'], all: { hp: PLAY.bond },
      art(g, o, th) { const [a, b, c] = o.all || ['miner', 'sword', 'shield']; for (const [x, y] of [[-22, -6], [0, -4], [22, -6]]) { cut(g, strip([0, -28, x * 0.6, -20, x, y], 3), INK); cut(g, strip([0, -28, x * 0.6, -20, x, y], 1.6), RED); } doll(g, a, -22, 6, 0.68, th); doll(g, b, 0, 8, 0.68, th); if (c) doll(g, c, 22, 6, 0.68, th, { flip: true }); heart(g, 0, -30, 1.5); } },
    wings: { name: '돋아난 날개', kind: 'rule', can: d => d.team.some(t => !HEROES.find(h => h.id === t.id).air),
      text: () => ['모두 날개가 돋아 바위를 넘어 다닌다', `대신 체력이 ${won(1 - PLAY.wings.hp)} 줄어든다`], all: PLAY.wings,
      art(g, o, th) { const s = { ...inks(PAPER, th), t: 1.1 }; g.save(); g.translate(0, -4); g.scale(1.24, 1.24); for (const l of feathers(s, WINGS)) paint(g, l, s, c => c); g.restore(); doll(g, o.who || 'shield', 0, -2, 1.24, th, { joy: true, air: true }); cut(g, blob(5, 7, 11, 10, 0.2, 0.3), 'rgba(20,18,10,.27)'); stone4(g, -24, 8, 0.7, th); stone4(g, 25, 8, 0.6, th); } },
    trail: { name: '흘린 못', kind: 'rule',
      text: () => ['연장이 지나간 자리에 못이 남아 몬스터가 밟는다', '대신 걸음이 조금 느려진다'], all: { speed: PLAY.trail.speed },
      art(g, o, th) { doll(g, o.who || 'miner', 17, -4, 0.98, th, { tilt: 0.08 }); for (const [x, y, a] of [[1, -2, 0.1], [-6, 6, -0.2], [8, 7, 0.25], [-14, -4, 0.15]]) drawNail(g, x, y, 1.1, a); bug(g, 'spider', -21, 3, 0.84, -0.2, FOE, { up: 2 }); sparks(g, [[-14, -10, 4.4]], RED); } },

    /* ---------- 몬스터 ---------- */
    ghost: { name: '돌아온 거미', kind: 'rule',
      text: () => ['잡은 거미가 가끔 하얗게 돌아와 함께 싸운다', '대신 거미가 더 많이 나온다'], law: l => { l.pack = add(l.pack, 1); },
      art(g, o, th) { bug(g, 'spider', 14, -2, 1.02, 2.9); bug(g, 'spider', -13, 1, 1.12, -0.2, TAMED); sparks(g, [[1, -11, 5]], RED); sparks(g, [[1, -11, 2.8]]); gusts(g, [[-20, -16, -21, -32, 2.6], [-10, -19, -9, -34, 2.2]]); } },
    brawl: { name: '서로 물기', kind: 'rule',
      text: () => ['몬스터끼리 부딪히면 서로 문다', '대신 한 떼에 하나씩 더 온다'], law: l => { l.pack = add(l.pack, 1); l.crowd = add(l.crowd, 1); },
      art(g, o, th) { bug(g, 'spider', -15, 1, 1.14, -0.1); bug(g, 'spider', 15, -1, 1.14, 3.1); burst(g, 0, -9, 9); bug(g, 'bat', -4, -31, 0.8, 0); } },
    knock: { name: '날아가는 몬스터', kind: 'rule',
      text: () => ['쓰러진 몬스터가 날아가 다른 몬스터를 친다', '대신 몬스터가 조금 더 단단하다'], law: l => { l.monHp = mul(l.monHp, PLAY.knock.hp); },
      art(g, o, th) { gusts(g, [[-32, -8, -13, -16, 3.4], [-31, -1, -12, -10, 2.6], [-29, -17, -13, -22, 2.4]]); bug(g, 'spider', -6, -11, 0.96, 1.6, FOE, { up: 4 }); bug(g, 'spider', 18, 0, 1, 2.8); burst(g, 7, -10, 8); } },
    onepit: { name: '하나 남은 구멍', kind: 'rule',
      text: () => ['몬스터가 구멍 하나로만 나온다', '대신 더 자주 나온다'], law: l => { l.wave = mul(l.wave, PLAY.onepit); },
      art(g, o, th) { g.save(); g.translate(9, -10); g.scale(2, 2); drawPit(g, 0, 0, th); g.restore(); for (const [x, y] of [[-7.2, -2.4], [6.8, -1.8], [0, 3.4]]) for (const s of [-2.2, 2.2]) cut(g, blob(9 + x + s, -9 + y, 1.8, 6), RED); for (const [x, y] of [[-23, -27], [-22, 3]]) { g.save(); g.translate(x, y); g.scale(0.9, 0.9); drawPit(g, 0, 0, th); g.restore(); stone4(g, x, y + 1, 0.72, th); } } },

    /* ---------- 길들이기 ---------- */
    ant: { name: '길들인 도둑개미', kind: 'tame', text: () => ['도둑개미가 광물을 캐서 문으로 나른다', feed()],
      art(g, o, th) { bug(g, 'ant', -4, -1, 1.5, -0.12, TAMED); gemAt(g, 'gold', -7, -19, 0.92); door(g, 25, -26, 0.56, th, { fill: ['gold'] }); } },
    shaman: { name: '길들인 무당벌레', kind: 'tame', text: () => ['무당벌레가 굿을 해서 모두의 체력을 채운다', feed()],
      art(g, o, th) { bug(g, 'shaman', 0, 0, 1.5, 0.5, TAMED, { dance: 1 }); heart(g, -21, -22, 1.1); heart(g, 21, -27, 1.4); heart(g, 25, -4, 0.8); } },
    roller: { name: '길들인 쇠똥구리', kind: 'tame', text: () => ['쇠똥구리가 바위를 굴려 몬스터를 깔아뭉갠다', feed()],
      art(g, o, th) { g.save(); g.translate(21, 4); g.scale(1, 0.42); drawBug(g, 'spider', { ...FOE, turn: 0.4, run: 0.4, bite: 0 }); g.restore(); bug(g, 'roller', -14, 2, 1.14, 0, TAMED); drawBall(g, 8, -4, 12.4, 0.6, 0, th, 1); gusts(g, [[-31, -20, -17, -21, 2.4], [-30, 9, -17, 9, 2]]); } },
    fuse: { name: '길들인 폭탄벌레', kind: 'tame', text: () => ['폭탄벌레가 몬스터 떼로 뛰어들어 터진다', feed()],
      art(g, o, th) { burst(g, 14, -14, 17); bug(g, 'spider', 25, 2, 0.6, 2.8); bug(g, 'spider', 23, -32, 0.6, 2); bug(g, 'fuse', -15, 1, 1.36, -0.25, TAMED, { t: 0 }); } },
    moth: { name: '길들인 불나방', kind: 'tame', text: () => ['불나방이 불꽃을 물어 와 스킬 하나를 빨리 채운다', feed()],
      art(g, o, th) { bug(g, 'moth', -5, -17, 1.5, 0, TAMED, { fire: true, up: 0 }); arrow(g, 11, -8, 23, 4, -3, 2.4, PAPER); drawFire(g, 25, -9, 1.3, 1); } },
    grub: { name: '길들인 밤벌레', kind: 'tame', text: () => [`밤벌레가 이따금 시간을 ${PLAY.grub.sec}초씩 토해 낸다`, feed()],
      art(g, o, th) { g.save(); g.translate(-8, 3); g.scale(1.5, 1.5); drawPit(g, 0, 0, th); drawGrub(g, { rise: 1, sway: 0.3, open: 0.8, fat: 0.8 }, grubInk(th), th); g.restore(); drawTick(g, 17, -27, 1.4, 0.2); drawTick(g, 25, -9, 1, 0.6); } },
    beetle: { name: '길들인 사슴벌레', kind: 'tame', text: () => ['사슴벌레가 몬스터를 뿔로 집어 멀리 던진다', feed()],
      art(g, o, th) { bug(g, 'beetle', -8, 0, 1.5, -0.3, TAMED); bug(g, 'spider', 20, -29, 0.84, 1.2); gusts(g, [[8, -12, 13, -23, 2.6], [15, -9, 21, -19, 2.4]]); } },
    cricket: { name: '길들인 땅강아지', kind: 'tame', text: () => ['땅강아지가 몬스터를 땅속으로 끌고 들어간다', feed()],
      art(g, o, th) { cut(g, blob(0, 1, 21, 14, 0.2, 0.5), th.shade); cut(g, blob(0, 0, 17, 13, 0.2, 0.46), INK); bug(g, 'cricket', -5, -5, 1.18, -0.4, TAMED); g.save(); g.beginPath(); g.rect(-32, -60, 64, 63); g.clip(); bug(g, 'spider', 13, -2, 0.84, 0.8); g.restore(); gusts(g, [[14, -31, 14, -19, 2.4], [22, -28, 21, -17, 2]]); } },

    /* ---------- 연장 ---------- */
    tool: { name: o => `${nameOf(o.a)} 데려가기`, kind: 'tool', can: d => d.team.length < DEEP.most, text: (o, say) => [say(o.a), HEROES.find(h => h.id === o.a).self], art: null },
    trade: { name: '연장 바꾸기', kind: 'tool', can: d => d.team.length >= DEEP.most - 1, text: (o, say) => [`${ga(o.b)} 나가고 ${ga(o.a)} 들어온다`, say(o.a)],
      art(g, o, th) { doll(g, o.b, -19, -4, 0.8, th, { flip: true, dim: 0.45, lid: 0.5 }); arrow(g, -30, -26, -31, -38, 0, 2.4, th.shade); doll(g, o.a, 9, 6, 1.24, th, { joy: true }); sparks(g, [[26, -30, 4.4], [-3, -36, 3]], GOLD); } },
    duo: { name: '한꺼번에 둘', kind: 'tool', can: d => d.team.length <= DEEP.most - 2 && d.time > PLAY.duo + 14, text: o => [`${wa(o.a)} ${ga(o.b)} 함께 내려간다`, `대신 ${PLAY.duo}초를 낸다`],
      art(g, o, th) { doll(g, o.a, -15, 5, 1.06, th, { joy: true }); doll(g, o.b, 13, 5, 1.06, th, { joy: true, flip: true }); drawTick(g, 27, -33, 1.05, 0.6); cut(g, nick(20, -26, 34, -40, 2), RED); } },
    blind: { name: '뒤집힌 카드 둘', kind: 'rule', can: d => d.floor > 1, text: () => ['무엇인지 모르는 카드 둘을 한꺼번에 얻는다', '고르고 나서야 보인다'],
      art(g, o, th) { for (const [x, y, a] of [[13, -15, 0.2], [-10, -13, -0.14]]) { panel(g, x, y, 13.4, 18.4, th.face, a); g.save(); g.translate(x, y); g.rotate(a); g.scale(2.1, 2.1); for (const p of ASK) cut(g, p, GOLD); g.restore(); } } },
  };
  const ICON = { check: [[-9, 0.4, -5.6, -3, -2, 1.2, 6.2, -7.8, 9.2, -4.6, -1.8, 7.6]] };
  const feed = () => `먹이값으로 층마다 ${PLAY.feed}초를 낸다`;
  /* 규칙이 바꾸는 숫자. 값일 때도 함수일 때도 있다 */
  const add = (f, n) => x => f(x) + n, mul = (f, n) => x => f(x) * n, most = (f, n, top) => x => Math.min(top, Math.round(f(x) * n));
  const burstAt = (g, x, y) => { cut(g, star4(x, y, 5.4), INK); cut(g, star4(x, y, 4.2), GOLD); cut(g, star4(x, y, 2), PAPER); };
  for (const id in L) L[id].id = id;
  return L;
})();
/* 날개. 연장의 등 뒤에 붙는다 [각도, 크기, x, y] */
const WINGS = [[0.3, 0.5, 3, -10], [-0.5, 0.66, 3, -14]];
/* 발 달린 광물. q는 걸음 */
function walker(g, id, x, y, k, q) {
  const w = Math.sin(q * 6.28) * 2.2;
  cut(g, blob(x + 2 * k, y + 0.6, 7.6 * k, 9, 0.2, 0.34), 'rgba(20,18,10,.27)');
  for (const m of [-1, 1]) cut(g, strip([x + m * 2.6 * k, y - 4 * k, x + (m * 3.2 + w * m) * k, y - 1.4 * k, x + (m * 3.2 + w * m + 1.8) * k, y - 0.4 * k], 1.7 * k), INK);
  gemAt(g, id, x, y - 8.4 * k - Math.abs(w) * 0.3 * k, k * 0.92);
}
