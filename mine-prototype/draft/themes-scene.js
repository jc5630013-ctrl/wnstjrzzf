/* 회의 그림: 테마마다 넷 */
const poster = T => g => { const w = 104, h = 142, y = 62; T.land(g, w, h, y, 0.7); [[29, 97, 0.98], [77, 96, 0.98], [29, 137, 1.06], [77, 137, 1.06]].forEach(([x, v, k], i) => stand(g, T, i, x, v, k, { look: [x < 50 ? 0.7 : -0.6, 0.06], t: 1 + i })); };
/* 쉬는 넷. 선반에서 자고 있다 */
const REST = [['snips', '엿가위'], ['gong', '징'], ['mole', '삽'], ['robot', '드릴']];
const nap = g => {
  const th = CAVES[0]; cut(g, [0, 0, 172, 0, 172, 70, 0, 70], '#2a1d16'); for (let x = 0; x < 172; x += 21.5) { cut(g, block(x + 0.6, 0, x + 20.9, 70), '#4a3120'); cut(g, block(x + 0.6, 0, x + 2, 70), '#5d4029'); }
  cut(g, block(0, 52, 172, 58), '#8a5a30'); cut(g, block(0, 52, 172, 53.6), '#c08a4c'); cut(g, block(0, 58, 172, 60.4), '#1c120c');
  REST.forEach(([id, name], i) => { const x = 24 + i * 41.4; put(g, id, x - 1, 52, { ...th, shade: '#2c1c12' }, { k: 0.92, form: 0, lid: 1, dim: '#5d3c20' }); g.save(); g.translate(x + 12, 27); g.scale(0.58, 0.58); cut(g, ZED, PAPER, 0, 0, 1); cut(g, ZED, PAPER, 7.4, -7, 0.68); g.restore(); digits(g, name, x, 67.6, 7.4, PAPER); });
};
var SHEET = { title: '테마마다 넷', sub: '캐기, 싸우기, 막기, 돕기가 하나씩 들어간다', cards: [
  ...SIX.map(T => ({ name: T.name, size: 27, dark: T.tint, tall: 229, ...(T.fresh ? { no: '새 테마', noSize: 15, fresh: true } : {}), text: (T.brief || T.power).join('<br>'), draw: poster(T) })),
  { wide: 140, name: '쉬는 넷', size: 24, dark: '#1c120c', text: '지우지 않는다. 다음 테마를 만들 때 옷을 갈아입힌다', draw: nap },
] };
