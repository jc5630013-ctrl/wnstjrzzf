/* 회의 그림: 새 놀이 둘. 도깨비 체스의 새 이름과 실시간 굴 건너기. turns-scene.js와 cross.js 뒤에 읽는다 */
/* 굴 건너기를 돌리다가 그 연장이 스킬을 쓴 순간에서 멈춘다 */
const caught = (id, zone, after) => { for (let seed = 1; seed < 60; seed++) { const c = crossing(seed); let last = null; for (let i = 0; i < 60 * 40; i++) { c.step(1 / 60); const p = c.tap; if (p?.card !== undefined && p !== last) { last = p; const near = [0, 1, 2, 3].every(n => c.lane(c.me.row + n).zone === zone); if (c.me.id === id && near && Math.abs(c.me.x - 86) < 40) { for (let j = 0; j < after * 60; j++) c.step(1 / 60); return c; } } } } return crossing(1); };
const strips = g => { const H = 150, W = 172 / 3; [['sword', 0, 0.2], ['shield', 1, 0.34], ['healer', 2, 0.4]].forEach(([id, zone, after], i) => { const c = caught(id, zone, after); g.save(); g.beginPath(); g.rect(i * W, 0, W, H); g.clip(); g.translate(i * W, 0); c.draw(g, W, H, 6, { low: 0.74 }); g.restore(); if (i) cut(g, block(i * W - 1, 0, i * W + 1, H), '#1b2f28'); }); };
var SHEET = { title: '새 놀이 둘', sub: '아직 그림이다. 만들지 않았다', cards: [
  { wide: 340, name: '연장전', size: 44, no: '새 이름', noSize: 17, fresh: true, dark: '#15293a', text: '폰은 그대로 폰이고 뒷줄에 연장이 선다<br>차례마다 움직이거나 스킬을 쓴다', draw: PLAY2.chess },
  { big: true, name: '굴 건너기', size: 40, dark: '#17191c', text: '쉬지 않고 움직인다. 누르면 앞으로 뛴다<br>카드를 누르면 그 연장이 뛰어들며 스킬을 쓴다', draw: strips },
] };
