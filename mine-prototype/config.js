/* 60초 광산의 숫자와 이름 모음. 여기를 바꾸고 새로 고침하면 게임이 바뀐다.
   f는 지하 몇 층인지를 뜻한다. */
const CFG = {
  time: 60,          // 닭이 울 때까지 걸리는 시간(초)
  warn: 10,          // 이 시간부터 닭이 깨고 시간이 붉어진다(초)
  size: { tool: 0.8, bug: 0.82 },   // 화면에 보이는 연장과 몬스터의 크기 배수

  ore: f => Math.min(6 + Math.ceil(f * 0.5), 10),  // 이기려면 캐야 하는 광물 수
  extraOre: 2,                                     // 목표보다 더 묻혀 있는 광물 수
  mon: f => Math.min(4 + Math.floor(f * 0.4), 9),  // 잡아야 하는 몬스터 수
  wave: f => Math.max(2.4, 4.6 - f * 0.15),        // 몬스터가 나오는 간격(초)
  crowd: 2,                                        // 한꺼번에 나와 있는 몬스터 수. 늘리면 보기 힘들어진다
  focus: 0.45,                                     // 스킬을 쓸 때 시간이 느려지는 길이(초)
  monHp: f => 1 + (f - 1) * 0.13 + (f - 1) ** 2 * 0.004,   // 층마다 몬스터 체력 배수
  monAtk: f => 1 + (f - 1) * 0.08,                 // 층마다 몬스터 공격 배수
  rock: 6,                                         // 바위의 단단함
  rockHp: f => 1 + (f - 1) * 0.08,                 // 층마다 바위와 광물 단단함 배수
  boss: 5,                                         // 몇 층마다 왕지네가 나오는가

  deck: { size: 3, start: ['miner', 'sword', 'shield'] },   // 데려가는 연장 수, 처음 연장통
  maxLv: 10,
  grow: 0.13,                      // 1단계 오를 때마다 체력, 공격, 캐기가 13%씩 는다
  upCost: lv => 30 + lv * 15 + lv * lv * 10,   // lv단계에서 다음 단계로 올리는 값(냥). 55, 100, 165, 250, 355처럼 오른다
  firstClear: f => 20 + f * 10,    // 처음 깬 층에서 더 받는 값(냥)
};

/* 굴의 색. rock 바위 윗면, edge 빛 받는 모서리, face 바위 앞면, floor 바닥, shade 바닥에 진 그림자, glow 빛의 색.
   바위는 어둡게, 바닥은 밝게 두어야 연장과 몬스터가 바로 보인다 */
const CAVES = [
  { name: '이끼굴', from: 1,  rock: '#3b5a4c', edge: '#8aa88c', face: '#1b2f28', floor: '#d8c792', shade: '#a4956a', glow: '#fff0c4' },
  { name: '얼음굴', from: 6,  rock: '#45607a', edge: '#a3c0cf', face: '#1d2b3b', floor: '#d9dfd2', shade: '#9aa8a3', glow: '#f6fcf4' },
  { name: '불굴',   from: 11, rock: '#6e3f2c', edge: '#d08a5a', face: '#32180f', floor: '#e3bf86', shade: '#ad8653', glow: '#ffe9b8' },
  { name: '숯굴',   from: 16, rock: '#4b4a45', edge: '#a7a294', face: '#22221f', floor: '#cbc1a9', shade: '#968c76', glow: '#fff4d6' },
];

/* 광산 지도. 한 판마다 하나를 골라 좌우나 위아래로 뒤집어 쓴다. 줄과 칸 수만 모두 같으면 마음대로 그려도 된다.
   . 빈 바닥   # 바위   P 몬스터가 나오는 구멍   1 2 3 연장이 서는 자리(막기, 싸우기, 캐기, 돕기 차례)
   a부터 z까지는 광물 줄기. 같은 글자끼리 같은 광물이 되고, 목표 수만큼만 채운 뒤 나머지는 바위가 된다.
   구멍 앞은 두 칸 넘게 비워 두어야 싸울 때 겹치지 않는다 */
const MAPS = [
  ['P..#aa',
   '...#a#',
   'b.1...',
   'b..3.c',
   'b.2..c',
   'dd#...',
   'dd#..P'],
  ['aa#bbb',
   'a..1.#',
   'P...3.',
   '...2.P',
   '#....c',
   'ed..cc',
   'eed##c'],
  ['P.aa.P',
   '..#a..',
   '...1..',
   'b.3..c',
   'b..2.c',
   'bdd#ec',
   '#d##ee'],
  ['aaa#.P',
   '#b#...',
   'bb.1..',
   '....3c',
   '..2.cc',
   '...#dd',
   'P..#d#'],
  ['#aabb#',
   '##ab##',
   'P....P',
   '..1.3.',
   '...2..',
   'cc..dd',
   'c#ee#d'],
  ['aab#cc',
   'a#bb#c',
   '...1..',
   '..3...',
   'd...2e',
   'd....e',
   'P.ff.P'],
];

/* 광물. hp 단단함, gold 값(냥), from 나오기 시작하는 층,
   many 처음 나오는 비율, more 한 층마다 바뀌는 비율 */
const ORES = [
  { id: 'copper',  name: '구리',       gold: 6,  hp: 28, from: 1, many: 60, more: -5 },
  { id: 'iron',    name: '철',         gold: 12, hp: 40, from: 1, many: 30, more: 1 },
  { id: 'gold',    name: '금',         gold: 24, hp: 52, from: 1, many: 6,  more: 4 },
  { id: 'diamond', name: '다이아몬드', gold: 50, hp: 72, from: 3, many: 3,  more: 2.5 },
];

/* atk 한 번에 주는 피해, gap 때리는 간격(초), speed 걷는 속도(한 칸이 16),
   dig 바위를 부수는 힘(0이면 날아다닌다), size 몸 크기, gold 잡으면 받는 값(냥) */
const MONS = [
  { id: 'spider', name: '거미',     hp: 42,  atk: 6,  gap: 1,   speed: 24, dig: 2, size: 6, gold: 5,  from: 1, many: 60, more: -3 },
  { id: 'bat',    name: '박쥐',     hp: 28,  atk: 5,  gap: 0.9, speed: 33, dig: 0, size: 5, gold: 6,  from: 2, many: 30, more: 2 },
  { id: 'beetle', name: '사슴벌레', hp: 140, atk: 15, gap: 1.5, speed: 15, dig: 8, size: 9, gold: 15, from: 3, many: 10, more: 3 },
];
const BOSS = { id: 'centipede', name: '왕지네', hp: 230, atk: 12, gap: 1.7, speed: 14, dig: 14, size: 12, gold: 60 };

/* 역할마다 알아서 하는 일이 다르다. color는 몸, 카드, 스킬 효과에 똑같이 쓴다 */
const ROLES = {
  dig:   { name: '캐기',   color: '#e06c1e', does: '광물부터 캔다.' },
  fight: { name: '싸우기', color: '#c2233f', does: '몬스터부터 잡는다.' },
  guard: { name: '막기',   color: '#2f66c4', does: '몬스터를 앞에서 막는다.' },
  help:  { name: '돕기',   color: '#3a9430', does: '다른 연장을 돕는다.' },
};

/* hp 체력, atk 공격, gap 때리는 간격(초), range 닿는 거리, mine 캐는 속도, speed 걷는 속도
   skill 스킬 이름, shout 스킬을 쓸 때 튀어나오는 소리, cool 다시 쓰기까지 걸리는 시간(초)
   val 스킬 세기 [1단계 값, 한 단계마다 더하는 값]
   price 처음 데려올 때 값(없으면 처음부터 함께한다) */
const HEROES = [
  { id: 'miner',  name: '곡괭이',   role: 'dig',   hp: 70,  atk: 4,  gap: 0.8,  range: 15, mine: 7,   speed: 36,
    skill: '마구 찍기',     shout: '파바박!',   cool: 14, val: [5, 0.4],  text: v => `${v}초 동안 3배 빠르게 캔다.` },
  { id: 'sword',  name: '낫',       role: 'fight', hp: 115, atk: 11, gap: 0.65, range: 16, mine: 2.2, speed: 38,
    skill: '낫 돌리기',     shout: '휘리릭!',   cool: 9,  val: [50, 10],  text: v => `몬스터에게 뛰어들어 둘레를 벤다. 피해 ${Math.round(v)}.` },
  { id: 'shield', name: '솥뚜껑',   role: 'guard', hp: 210, atk: 6,  gap: 0.9,  range: 15, mine: 2.2, speed: 32,
    skill: '뚜껑 두드리기', shout: '대앵!',     cool: 15, val: [5, 0.35], text: v => `${v}초 동안 몬스터를 모두 끌어모으고 단단해진다.` },
  { id: 'healer', name: '주전자',   role: 'help',  hp: 75,  atk: 4,  gap: 1,    range: 34, mine: 2.5, speed: 34, heal: 7,
    skill: '보리차 한 잔',  shout: '쪼르륵',    cool: 17, val: [35, 4],   text: v => `모두의 체력을 ${Math.round(v)}% 채우고 쓰러진 연장 하나를 일으킨다.` },
  { id: 'bomber', name: '폭탄',     role: 'dig',   hp: 65,  atk: 5,  gap: 0.9,  range: 15, mine: 4.5, speed: 34,
    skill: '펑 터뜨리기',   shout: '콰앙!',     cool: 15, val: [48, 10],  text: v => `광물이 모인 곳을 통째로 터뜨린다. 피해 ${Math.round(v)}.` },
  { id: 'archer', name: '새총',     role: 'fight', hp: 65,  atk: 9,  gap: 0.75, range: 62, mine: 1.8, speed: 34,
    skill: '돌멩이 비',     shout: '두두두두!', cool: 13, val: [33, 7],   text: v => `모든 몬스터에게 돌멩이를 퍼붓는다. 피해 ${Math.round(v)}.` },
  { id: 'mole',   name: '삽',       role: 'dig',   hp: 60,  atk: 4,  gap: 0.7,  range: 15, mine: 5.6,   speed: 44, price: 150,
    skill: '땅굴 파기',     shout: '푸욱!',     cool: 11, val: [1, 0.25], text: v => `가장 비싼 광물 ${Math.floor(v)}개를 순식간에 캐 온다.` },
  { id: 'mage',   name: '부채',     role: 'fight', hp: 60,  atk: 17, gap: 1.35, range: 54, mine: 1.7, speed: 30, price: 200,
    skill: '찬바람',        shout: '휘이잉!',   cool: 16, val: [3, 0.25], text: v => `모든 몬스터를 ${v}초 동안 얼린다.` },
  { id: 'clock',  name: '모래시계', role: 'help',  hp: 70,  atk: 6,  gap: 0.9,  range: 40, mine: 3.6, speed: 34, price: 260,
    skill: '닭 다시 재우기', shout: '쿨쿨',     cool: 24, val: [7, 0.5],  text: v => `남은 시간을 ${v}초 늘린다.` },
  { id: 'robot',  name: '드릴',     role: 'dig',   hp: 110, atk: 6,  gap: 1,    range: 16, mine: 10.5, speed: 20, price: 350,
    skill: '끝까지 뚫기',   shout: '드르르륵!', cool: 17, val: [68, 13],  text: v => `광물이 많은 줄을 끝까지 뚫는다. 피해 ${Math.round(v)}.` },
];
