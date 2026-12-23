/* 그림. 이미지 파일 없이 전부 코드로 그린다.
   단위는 1칸 = 1. 원점은 캐릭터는 발밑, 기지와 광물은 한가운데다. 빛은 왼쪽 위에서 온다. */
(function (root) {
'use strict';

const INK = '#2b211d', TAU = Math.PI * 2;
const TEAM = [
  { main: '#3a8bf7', dark: '#1f5fc4', light: '#9acbff', beard: '#e08a45', beardD: '#b9652a' },
  { main: '#ec5145', dark: '#b22f2f', light: '#ffab98', beard: '#54403a', beardD: '#3a2a26' }
];
const BLUE = { hi: '#f0fdff', a: '#a5ecff', b: '#49bdf2', c: '#2680cc', ink: '#143f70' };
const GOLD = { hi: '#fffdea', a: '#ffec8c', b: '#ffc531', c: '#ea8b28', ink: '#7d3f0e' };

/* ---------- 도형 도우미 ---------- */
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function poly(g, pts) {
  g.beginPath();
  pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
  g.closePath();
}
function oval(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); }
function fill(g, c) { g.fillStyle = c; g.fill(); }
function line(g, c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
/* 칠하고, 그 안에만 그늘을 넣고, 테두리를 두른다 */
function shape(g, trace, color, shade, ink, w) {
  trace(); fill(g, color);
  if (shade) { g.save(); g.clip(); shade(); g.restore(); trace(); }
  if (ink !== null) line(g, ink || INK, w || .035);
}
function bar(g, x1, y1, x2, y2, w, c, ink) {
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); line(g, ink || INK, w + .06);
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); line(g, c, w);
}
function rng(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* 잘 안 변하는 덩어리는 한 번만 그려 두고 도장처럼 찍는다. 상자 [x, y, 너비, 높이]는 칸 단위 */
let sharp = 0;
const kept = new Map();
function setScale(px) { if (px !== sharp) { sharp = px; kept.clear(); } }
function stamp(g, key, box, draw) {
  let c = kept.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.ceil(box[2] * sharp); c.height = Math.ceil(box[3] * sharp);
    const k = c.getContext('2d');
    k.scale(c.width / box[2], c.height / box[3]); k.translate(-box[0], -box[1]);
    draw(k);
    kept.set(key, c);
  }
  g.drawImage(c, box[0], box[1], box[2], box[3]);
}

/* ---------- 광물 ---------- */
function prism(g, x, y, w, h, tilt, c) {
  const l = -w / 2, r = w / 2, m = w * .12, sl = -h * .76, sr = -h * .68, sm = -h * .6, b = w * .16;
  g.save(); g.translate(x, y); g.rotate(tilt); g.lineJoin = 'round';
  poly(g, [[l, 0], [l, sl], [m, sm], [m, b]]); fill(g, c.b);
  poly(g, [[m, b], [m, sm], [r, sr], [r, 0]]); fill(g, c.c);
  poly(g, [[l, sl], [-w * .06, -h], [r, sr], [m, sm]]); fill(g, c.a);
  poly(g, [[l + w * .14, -h * .06], [l + w * .14, sl + h * .1], [l + w * .27, sl + h * .13], [l + w * .27, -h * .06]]);
  g.globalAlpha *= .6; fill(g, c.hi); g.globalAlpha /= .6;
  poly(g, [[l, 0], [l, sl], [-w * .06, -h], [r, sr], [r, 0], [m, b]]); line(g, c.ink, .032);
  g.restore();
}
const BLUE_SET = [[.03, -.03, .28, .84, .03], [-.21, .07, .23, .56, -.27], [.25, .09, .24, .62, .25], [.03, .16, .18, .32, -.08]];
const GOLD_SET = [
  [-.3, -.12, .36, .92, -.09], [.24, -.14, .42, 1.06, .06], [-.66, 0, .33, .72, -.26], [.7, .02, .35, .76, .24],
  [-.1, .12, .38, .8, -.03], [-.93, .13, .21, .38, -.42], [.96, .15, .21, .4, .42], [.38, .18, .28, .5, .16], [-.44, .21, .27, .46, -.18]
];
const STONES = [[-.38, .16, .1], [-.1, .24, .08], [.2, .24, .1], [.43, .15, .07]];
function ore(g, gold, left) {
  const step = Math.ceil(left * 16);
  stamp(g, 'ore' + gold + step, gold ? [-1.5, -1.4, 3, 2] : [-.75, -1.15, 1.5, 1.6], k => drawOre(k, gold, step / 16));
}
function drawOre(g, gold, left) {
  const c = gold ? GOLD : BLUE, sx = gold ? 2.5 : 1;
  oval(g, .08, .13, gold ? 1.22 : .5, gold ? .33 : .19); fill(g, 'rgba(35,40,30,.26)');
  for (const [x, y, r] of STONES) {
    const px = x * sx, py = y * (gold ? 1.25 : 1);
    poly(g, [[px - r, py + r * .5], [px - r * .7, py - r * .5], [px + r * .2, py - r * .8], [px + r, py - r * .1], [px + r * .8, py + r * .6]]);
    fill(g, '#9b9082'); line(g, '#5d554c', .025);
  }
  if (left <= 0) return;
  const k = .45 + .55 * left;
  for (const [x, y, w, h, t] of gold ? GOLD_SET : BLUE_SET) prism(g, x * (.8 + .2 * k), y, w * (.6 + .4 * k), h * k, t, c);
}

/* ---------- 광부 ---------- */
function pick(g) {
  bar(g, 0, 0, .5, 0, .045, '#a9713f');
  g.lineJoin = 'round';
  g.beginPath(); g.moveTo(.35, -.27); g.quadraticCurveTo(.58, -.12, .56, 0); g.quadraticCurveTo(.58, .12, .35, .27);
  g.quadraticCurveTo(.47, .1, .46, 0); g.quadraticCurveTo(.47, -.1, .35, -.27); g.closePath();
  fill(g, '#dfe6ea'); line(g, INK, .032);
}
function hand(g, x, y) { oval(g, x, y, .06, .06); fill(g, '#ffd3a6'); line(g, INK, .028); }
function helmet(g, c) {
  shape(g, () => { g.beginPath(); g.moveTo(-.27, -.7); g.bezierCurveTo(-.28, -1.02, .3, -1.02, .29, -.7); g.closePath(); },
    c.main, () => {
      oval(g, .24, -.7, .2, .3); fill(g, c.dark);
      oval(g, -.12, -.88, .1, .05); fill(g, c.light);
    });
  shape(g, () => rr(g, -.31, -.745, .68, .085, .04), c.dark, null);
  oval(g, .17, -.83, .085, .085); fill(g, '#fff3b0'); line(g, INK, .03);
  oval(g, .16, -.845, .035, .035); fill(g, '#fff');
}
function head(g, c) {
  shape(g, () => oval(g, .02, -.63, .225, .2), '#ffd3a6', () => { oval(g, .2, -.56, .12, .16); fill(g, '#f3b483'); });
  /* 수염 */
  shape(g, () => {
    g.beginPath(); g.moveTo(-.2, -.62); g.quadraticCurveTo(-.2, -.36, .06, -.36); g.quadraticCurveTo(.27, -.38, .25, -.55);
    g.quadraticCurveTo(.15, -.62, .06, -.55); g.quadraticCurveTo(-.08, -.52, -.2, -.62); g.closePath();
  }, c.beard, () => { oval(g, .2, -.4, .14, .08); fill(g, c.beardD); }, c.beardD, .026);
  oval(g, .045, -.615, .03, .046); fill(g, INK);
  oval(g, .19, -.615, .028, .044); fill(g, INK);
  oval(g, .14, -.55, .052, .042); fill(g, '#f0976a'); line(g, INK, .022);
}
/* 상체는 어떤 동작에서도 모양이 같다 */
function bust(g, c) {
  shape(g, () => rr(g, -.205, -.46, .41, .37, .15), c.main, () => {
    oval(g, .2, -.24, .14, .3); fill(g, c.dark);
    g.fillStyle = '#5a3d2e'; g.fillRect(-.25, -.2, .5, .055);
    g.fillStyle = '#ffd23f'; g.fillRect(.02, -.21, .08, .075);
  });
  head(g, c);
  g.save(); g.translate(0, -.05); helmet(g, c); g.restore();
}
const pickaxe = g => stamp(g, 'pick', [-.1, -.35, .75, .7], pick);
/* m: team, face(-1~1), ph 걸음, move 0~1, pose(walk|mine|carry|idle), swing 각도, gold, time */
function miner(g, m) {
  const c = TEAM[m.team], mv = m.move, s = Math.sin(m.ph), co = Math.cos(m.ph);
  oval(g, .03, .01, .27, .1); fill(g, 'rgba(35,40,30,.3)');
  g.save();
  g.scale(Math.abs(m.face) < .12 ? .12 * (Math.sign(m.face) || 1) : m.face, 1);
  for (const d of [-1, 1]) {
    const f = s * d * .1 * mv, up = Math.max(0, co * d) * .075 * mv;
    shape(g, () => rr(g, d * .095 - .085 + f, -.13 - up, .19, .13, .055), '#5a3d2e', null, INK, .03);
  }
  g.translate(0, -Math.abs(co) * .045 * mv + (1 - mv) * Math.sin(m.time * 3 + m.team) * .008);
  g.rotate(.05 * mv + s * .03 * mv);
  if (m.pose === 'walk' || m.pose === 'idle') { g.save(); g.translate(.05, -.3); g.rotate(-2.3); pickaxe(g); g.restore(); }
  if (m.pose === 'carry') bar(g, .12, -.4, .17, -.93, .07, c.light);
  stamp(g, 'bust' + m.team, [-.4, -1.1, .85, 1.1], k => bust(k, c));
  if (m.pose === 'mine') {
    g.save(); g.translate(.13, -.33); g.rotate(m.swing);
    g.save(); g.translate(.1, 0); pickaxe(g); g.restore();
    bar(g, 0, 0, .2, 0, .075, c.light); hand(g, .24, 0);
    g.restore();
  } else if (m.pose === 'carry') {
    const lc = m.gold ? GOLD : BLUE, j = Math.sin(m.ph * 2) * .02 * mv;
    g.save(); g.translate(0, -.95 + j);
    stamp(g, 'load' + !!m.gold, [-.4, -.55, .85, .7], k => { prism(k, -.09, 0, .17, .3, -.3, lc); prism(k, .1, 0, .21, .4, .16, lc); });
    g.restore();
    bar(g, -.12, -.4, -.15, -.93, .07, c.light);
    hand(g, -.15, -.95); hand(g, .19, -.95);
  } else {
    bar(g, -.06, -.36, .06, -.27, .075, c.light); hand(g, .08, -.27);
  }
  g.restore();
}

/* ---------- 기지 ---------- */
function base(g, team, o) {
  const c = TEAM[team], b = o.bounce || 0, wave = o.time * 4;
  g.save(); g.translate(0, .8); g.scale(1 + b * .035, 1 - b * .06); g.translate(0, -.8);
  g.lineJoin = 'round';
  /* 깃발 */
  bar(g, -.72, -.8, -.72, -1.5, .045, '#c99a63');
  g.beginPath(); g.moveTo(-.7, -1.5);
  for (let i = 1; i <= 6; i++) g.lineTo(-.7 + i * .1, -1.5 + Math.sin(wave - i * .9) * .012 * i + i * .012);
  for (let i = 6; i >= 0; i--) g.lineTo(-.7 + i * .1, -1.17 + Math.sin(wave - i * .9) * .012 * i - i * .012);
  g.closePath(); fill(g, c.main); line(g, INK, .035);
  stamp(g, 'base' + team, [-1.5, -1.4, 3.25, 2.6], k => house(k, c));
  /* 쌓아 둔 광물 */
  const pile = Math.min(6, Math.ceil((o.money || 0) / 50));
  if (pile) stamp(g, 'pile' + pile, [-1.5, .4, .9, .75], k => {
    [[-1.12, .78], [-.93, .84], [-1.28, .87], [-1.06, .95], [-.82, .97], [-1.2, 1.02]].slice(0, pile).forEach(([x, y], i) => prism(k, x, y, .15, .24, (i % 3 - 1) * .25, BLUE));
  });
  g.restore();
}
function house(g, c) {
  g.lineJoin = 'round';
  oval(g, .14, .62, 1.5, .4); fill(g, 'rgba(35,40,30,.26)');
  /* 굴뚝 */
  shape(g, () => rr(g, .55, -1.22, .3, .55, .03), '#c07358', () => { g.fillStyle = '#95513c'; g.fillRect(.72, -1.3, .2, .7); });
  shape(g, () => rr(g, .5, -1.28, .4, .12, .04), '#8f8577', null);
  /* 돌 기단 */
  shape(g, () => rr(g, -1.3, .32, 2.6, .5, .14), '#c2b7a5', () => {
    g.fillStyle = '#9a8f7f'; g.fillRect(-1.4, .6, 2.8, .3);
    for (const x of [-.95, -.55, .6, 1]) { g.beginPath(); g.moveTo(x, .3); g.lineTo(x + .03, .62); line(g, '#8b8071', .025); }
  });
  /* 벽 */
  shape(g, () => rr(g, -1.1, -.25, 2.2, .85, .05), '#f3d6a2', () => {
    g.fillStyle = '#ddb279'; g.fillRect(.45, -.3, .8, 1);
    for (let x = -.85; x < 1.1; x += .25) { g.beginPath(); g.moveTo(x, -.3); g.lineTo(x, .65); line(g, 'rgba(150,100,50,.35)', .02); }
    g.fillStyle = 'rgba(80,45,20,.32)'; g.fillRect(-1.2, -.3, 2.4, .32);
  });
  for (const x of [-1.12, 1]) shape(g, () => rr(g, x, -.25, .13, .87, .03), '#97633a', null);
  /* 창문 */
  for (const x of [-.73, .73]) {
    shape(g, () => rr(g, x - .16, .1, .32, .28, .04), '#ffe28c', () => { oval(g, x - .08, .15, .12, .1); fill(g, '#fff7d2'); });
    g.beginPath(); g.moveTo(x, .1); g.lineTo(x, .38); g.moveTo(x - .16, .24); g.lineTo(x + .16, .24); line(g, '#97633a', .035);
  }
  /* 갱도 문과 선로 */
  const arch = (w, h, y) => { g.beginPath(); g.moveTo(-w, y); g.lineTo(-w, y - h * .5); g.bezierCurveTo(-w, y - h * 1.1, w, y - h * 1.1, w, y - h * .5); g.lineTo(w, y); g.closePath(); };
  shape(g, () => arch(.42, .74, .72), '#97633a', null);
  shape(g, () => arch(.3, .62, .72), '#33241e', () => { oval(g, 0, .72, .26, .2); fill(g, '#7a4a25'); }, INK, .03);
  for (let i = 0; i < 4; i++) bar(g, -.22 - i * .02, .7 + i * .1, .22 + i * .02, .7 + i * .1, .035, '#a9713f', '#6b4427');
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * .13, .62); g.lineTo(d * .19, 1.06); line(g, '#5f686d', .05); g.beginPath(); g.moveTo(d * .13, .62); g.lineTo(d * .19, 1.06); line(g, '#c4ced3', .022); }
  /* 지붕 */
  const roof = () => poly(g, [[-1.32, -.06], [-.94, -.9], [.94, -.9], [1.32, -.06]]);
  shape(g, roof, c.main, () => {
    poly(g, [[.25, -1], [1.4, -1], [1.4, 0], [.62, 0]]); fill(g, c.dark);
    g.globalAlpha = .45;
    for (let r = 0; r < 4; r++) {
      const y = -.72 + r * .2;
      g.beginPath(); g.moveTo(-1.4, y); g.lineTo(1.4, y); line(g, INK, .022);
      for (let x = -1.4 + (r % 2) * .16; x < 1.4; x += .32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + .2); line(g, INK, .018); }
    }
    g.globalAlpha = 1;
    poly(g, [[-1.1, -.42], [-.92, -.84], [-.8, -.84], [-.98, -.42]]); g.globalAlpha = .55; fill(g, c.light); g.globalAlpha = 1;
  });
  shape(g, () => rr(g, -1.02, -1, 2.04, .17, .08), c.light, () => { g.fillStyle = c.main; g.fillRect(-1.1, -.92, 2.3, .2); });
  shape(g, () => rr(g, -1.4, -.12, 2.8, .15, .07), c.dark, null);
  /* 광물 문장 */
  oval(g, 0, -.45, .27, .27); fill(g, '#fff6df'); line(g, INK, .04);
  prism(g, -.06, -.3, .12, .24, -.2, BLUE); prism(g, .05, -.29, .14, .34, .08, BLUE);
}

/* ---------- 땅 ---------- */
function tree(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  oval(g, .1, .04, .42, .15); fill(g, 'rgba(35,40,30,.26)');
  shape(g, () => rr(g, -.07, -.3, .14, .34, .04), '#8a5d3b', null, '#2c4a2c');
  const blob = () => { g.beginPath(); g.arc(-.2, -.42, .23, 0, TAU); g.closePath(); g.moveTo(.42, -.42); g.arc(.2, -.42, .23, 0, TAU); g.closePath(); g.moveTo(.27, -.68); g.arc(0, -.68, .27, 0, TAU); g.closePath(); };
  blob(); line(g, '#2c4a2c', .075); fill(g, '#5fae4d');
  g.save(); blob(); g.clip(); oval(g, .26, -.38, .3, .3); fill(g, '#458c43'); oval(g, -.1, -.78, .14, .09); fill(g, '#93d267'); oval(g, -.28, -.5, .1, .07); fill(g, '#93d267'); g.restore();
  g.restore();
}
function rock(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = 'round';
  oval(g, .08, .04, .38, .14); fill(g, 'rgba(35,40,30,.26)');
  const t = () => poly(g, [[-.34, .06], [-.3, -.18], [-.08, -.36], [.18, -.3], [.35, -.06], [.3, .08]]);
  shape(g, t, '#b3aa9b', () => { poly(g, [[.02, .2], [.08, -.2], [.4, -.3], [.4, .2]]); fill(g, '#8b8275'); poly(g, [[-.3, -.18], [-.08, -.36], [.18, -.3], [.06, -.2]]); fill(g, '#d3cbbd'); }, '#544c43', .035);
  g.restore();
}

/* 다져진 흙길. 한쪽만 적고 반대쪽은 180도 돌려 쓴다 */
const DIRT = [];
{
  const add = (x, y, r) => DIRT.push([x, y, r], [8 - x, 8 - y, r]);
  const path = (x1, y1, x2, y2, r) => { for (let i = 0; i <= 8; i++) add(x1 + (x2 - x1) * i / 8, y1 + (y2 - y1) * i / 8 + Math.sin(i * 2.1) * .05, r + Math.sin(i * 1.7) * .05); };
  path(2.6, 7.3, .9, 7, .5); path(4, 6.6, 4, 4.9, .58); path(3, 7.7, 5, 7.7, 1.05);
  add(1, 6, .62); add(.05, 7, .5); add(1, 8, .52); add(1.1, 7, .85); add(1.6, 6.2, .4);
}
const onDirt = (x, y, pad) => DIRT.some(d => Math.hypot(d[0] - x, d[1] - y) < d[2] + pad) || Math.hypot((x - 4) / 2.05, (y - 4) / 1.45) < 1 + pad * .5;

/* 바다와 섬. g는 화면 픽셀 단위, (ox, oy)는 (0,0)칸의 중심, C는 한 칸 크기 */
function ground(g, W, H, ox, oy, C) {
  const rnd = rng(7);
  const sea = g.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#2aa3b0'); sea.addColorStop(1, '#17768c');
  g.fillStyle = sea; g.fillRect(0, 0, W, H);
  g.save(); g.translate(ox, oy); g.scale(C, C); g.lineJoin = 'round';
  const isle = (grow, dy) => rr(g, -.5 - grow, -.5 - grow + dy, 9 + grow * 2, 9 + grow * 2, .45 + grow);
  isle(.62, .3); fill(g, 'rgba(120,232,218,.22)');
  isle(.3, .36); fill(g, 'rgba(170,246,230,.38)');
  isle(.09, .5); fill(g, 'rgba(255,255,255,.62)');
  isle(0, .48); fill(g, '#6b442f');
  isle(0, .3); fill(g, '#94623f');
  isle(0, .1); fill(g, '#b07a4e');
  for (let i = 0; i < 26; i++) {
    const x = -.2 + rnd() * 8.4, y = 8.6 + rnd() * .12;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * .08, y + .12 + rnd() * .2); line(g, 'rgba(70,40,25,.45)', .03);
  }
  isle(0, 0); fill(g, '#9ed063');
  g.save(); isle(0, 0); g.clip();
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2) { g.fillStyle = 'rgba(58,128,48,.17)'; g.fillRect(x - .5, y - .5, 1, 1); }
  const blobs = (list, grow, c) => { g.fillStyle = c; g.beginPath(); for (const [x, y, r] of list) { g.moveTo(x + r + grow, y); g.arc(x, y, r + grow, 0, TAU); } g.fill(); };
  blobs(DIRT, .07, '#b8955a'); blobs(DIRT, 0, '#e2c48d');
  /* 중앙 바위 지대 */
  const slab = k => {
    const p = i => { const a = i / 14 * TAU, r = k * (1 + Math.sin(i % 14 * 2.4) * .05); return [4 + Math.cos(a) * 2.06 * r, 4 + Math.sin(a) * 1.46 * r]; };
    const mid = i => { const a = p(i), b = p(i + 1); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    g.beginPath(); g.moveTo(...mid(0));
    for (let i = 1; i <= 14; i++) g.quadraticCurveTo(...p(i), ...mid(i));
    g.closePath();
  };
  slab(1.05); fill(g, '#7f766a'); slab(1); fill(g, '#b0a798');
  g.save(); slab(1); g.clip();
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3; g.beginPath(); g.moveTo(4 + Math.cos(a) * 1.15, 4 + Math.sin(a) * .8); g.lineTo(4 + Math.cos(a + .12) * 1.6, 4 + Math.sin(a + .12) * 1.12); g.lineTo(4 + Math.cos(a - .05) * 2.2, 4 + Math.sin(a - .05) * 1.6); line(g, 'rgba(90,80,70,.35)', .035); }
  g.restore();
  /* 9×9 칸이 흙 위에서도 은근히 보이게 */
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2) { g.fillStyle = 'rgba(70,45,20,.045)'; g.fillRect(x - .5, y - .5, 1, 1); }
  for (let i = 0; i < 150; i++) {
    const x = rnd() * 8.8 - .4, y = rnd() * 8.8 - .4, k = rnd();
    if (onDirt(x, y, .12)) continue;
    if (k < .72) { g.lineCap = 'round'; for (const d of [-1, 0, 1]) { g.beginPath(); g.moveTo(x + d * .03, y); g.lineTo(x + d * .075, y - .11 + Math.abs(d) * .03); line(g, 'rgba(62,128,52,.75)', .028); } }
    else { for (let p = 0; p < 5; p++) { oval(g, x + Math.cos(p / 5 * TAU) * .045, y + Math.sin(p / 5 * TAU) * .04, .032, .032); fill(g, k < .86 ? '#fff' : '#ffd9ec'); } oval(g, x, y, .026, .026); fill(g, '#ffc531'); }
  }
  for (let i = 0; i < 60; i++) {
    const d = DIRT[Math.floor(rnd() * DIRT.length)], a = rnd() * TAU, r = d[2] * Math.sqrt(rnd()) * .85;
    oval(g, d[0] + Math.cos(a) * r, d[1] + Math.sin(a) * r, .03 + rnd() * .035, .025 + rnd() * .02); fill(g, rnd() < .5 ? 'rgba(150,112,62,.5)' : 'rgba(255,240,205,.6)');
  }
  g.restore();
  isle(-.03, 0); line(g, 'rgba(255,255,255,.28)', .05);
  isle(0, 0); line(g, '#4f6b34', .04);
  const deco = [[tree, 8.05, 6.05, .95], [tree, 7.35, 6.6, .8], [tree, 8.1, 7.15, 1.05], [rock, 7.1, 8.15, .9], [tree, 7.9, 8.2, .85], [tree, .05, 3.55, .9], [rock, 6.35, 5.75, .55]];
  const all = deco.concat(deco.map(([f, x, y, s]) => [f, 8 - x, 8 - y + .35, s])).sort((a, b) => a[2] - b[2]);
  for (const [f, x, y, s] of all) f(g, x, y, s);
  g.restore();
}

root.Art = { INK, TEAM, BLUE, GOLD, rr, poly, oval, fill, line, rng, setScale, prism, ore, miner, helmet, base, ground };
})(self);
