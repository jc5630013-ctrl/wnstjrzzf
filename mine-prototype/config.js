/* 60초 광산의 숫자와 이름 모음. 여기를 바꾸고 새로 고침하면 게임이 바뀐다.
   f는 지하 몇 층인지, t는 밤이 시작된 지 몇 초인지를 뜻한다. 길이는 한 칸이 16이다. */
const CFG = {
  /* ---- 긴박감: 새벽빛 ---- */
  night: 60,         // 닭이 울 때까지 걸리는 시간(초). 이때부터 빛이 훨씬 빨라진다
  sweep: t => t < 60 ? 10 - t * 0.05 : Math.max(3, 7 * 0.98 ** (t - 60)),   // 빛이 굴 하나를 다 덮는 데 걸리는 시간(초). 줄이면 더 쫓긴다
  ways: f => f < 2 ? [90] : f < 4 ? [90, 60, 120] : [90, 60, 120, 32, 148],       // 빛이 가는 쪽(도). 90이면 위에서 아래로
  lead: 0.3,         // 일찍 떠나면 남은 시간의 이만큼을 다음 층에서 앞서 시작한다
  edge: 32,          // 빛 끝 금빛 띠의 폭. 이 안에서 캔 광물은 두 배로 튀어나온다
  soft: 1.8,         // 볕을 쬔 광물은 물러진다. 금빛 띠 안에서는 이만큼 잘 부서진다
  most: 5,           // 금빛 띠 안에서 잇달아 캐면 값이 2배, 3배로 불어난다. 가장 많이 불어나는 배수
  link: 3,           // 앞의 것을 캐고 이 시간(초) 안에 또 캐야 이어진다
  close: 1.3,        // 문이 덮이기까지 이 시간(초) 안에 빠져나가면 아슬아슬하게 산 것으로 친다
  thrill: f => 4 + f * 2,   // 아슬아슬하게 빠져나갔을 때 받는 값(냥)

  /* ---- 내려가는 문 ---- */
  locks: f => Math.min(5 + Math.floor(f * 0.5), 9),   // 문을 열려면 필요한 광물 수
  hard: f => 1 + (f - 1) * 0.085,                     // 깊어질수록 광물과 바위가 단단해지는 배수
  rock: 7,           // 바위의 단단함
  rich: 5,           // 몇 층마다 비싼 광물만 묻힌 층이 나오는가

  /* ---- 손으로 하는 일 ---- */
  marks: 4,          // 한꺼번에 찍어 둘 수 있는 광물 수
  dash: 1.6,         // 찍은 광물로 달려갈 때와 달아날 때는 이만큼 빨리 걷는다
  called: 1.6,       // 찍은 광물은 이만큼 빨리 캔다
  tap: 0.8,          // 캐는 중인 광물을 한 번 두드릴 때마다 더 들어가는 힘(한 번 캐는 힘의 몇 배)
  focus: 0.26,       // 스킬을 쓸 때 시간이 느려지는 길이(초)
  shade: 19,         // 솥뚜껑이 만드는 그늘의 반쪽 폭
  slide: 0.5,        // 다음 층으로 넘어가는 시간(초)
  hurry: 0.9,        // 아무도 시키지 않으면 문이 덮이기 몇 초 앞서 떠나는가. 줄이면 더 위험하게 버틴다

  size: 0.8,         // 화면에 보이는 연장의 크기 배수
  deck: { size: 3, start: ['miner', 'sword', 'shield'] },   // 데려가는 연장 수, 처음 연장통
  maxLv: 10,
  grow: 0.15,        // 1단계 오를 때마다 캐는 힘과 빛 버티기가 15%씩 는다
  upCost: lv => lv * 40 + lv * lv * 12,   // lv단계에서 다음 단계로 올리는 값(냥). 52, 128, 228, 352, 500처럼 오른다
  firstClear: f => 10 + f * 5,     // 처음 가 본 층마다 더 받는 값(냥)
};

/* 굴의 색. rock 바위 윗면, edge 빛 받는 모서리, face 바위 앞면, floor 바닥, shade 바닥에 진 그림자, glow 빛의 색.
   from은 그 굴이 시작되는 층이다. 한 번 가 본 굴은 그 층부터 시작할 수 있다 */
const CAVES = [
  { name: '이끼굴', from: 1,  rock: '#3b5a4c', edge: '#8aa88c', face: '#1b2f28', floor: '#d8c792', shade: '#a4956a', glow: '#fff0c4' },
  { name: '얼음굴', from: 6,  rock: '#45607a', edge: '#a3c0cf', face: '#1d2b3b', floor: '#d9dfd2', shade: '#9aa8a3', glow: '#f6fcf4' },
  { name: '불굴',   from: 11, rock: '#6e3f2c', edge: '#d08a5a', face: '#32180f', floor: '#e3bf86', shade: '#ad8653', glow: '#ffe9b8' },
  { name: '숯굴',   from: 16, rock: '#4b4a45', edge: '#a7a294', face: '#22221f', floor: '#cbc1a9', shade: '#968c76', glow: '#fff4d6' },
];

/* 굴 지도. 층마다 하나를 골라 좌우나 위아래로 뒤집어 쓴다. 줄과 칸 수만 모두 같으면 마음대로 그려도 된다.
   . 빈 바닥   # 바위   1 2 3 연장이 내려서는 자리   a부터 z까지는 광물 줄기(같은 글자끼리 같은 광물)
   아래로 가는 문은 빛에서 가장 먼 바닥에 저절로 놓인다 */
const MAPS = [
  ['aa.#bb',
   'a...#b',
   '..1..#',
   '#..3..',
   'c.2..d',
   'cc..#d',
   '#c..dd',
   '.#....'],
  ['.aa#b.',
   '#a..bb',
   '.....b',
   'c.1.3#',
   'cc.2..',
   '.c#..d',
   '....dd',
   '#.#..d'],
  ['aaa..b',
   '#a..bb',
   '..1...',
   '.#..3#',
   'c..2..',
   'cc#..d',
   '#c..dd',
   '...#..'],
  ['a..b..',
   'aa.bb#',
   '#...b.',
   '.1.3..',
   'c.2.#.',
   'cc...d',
   '#c#.dd',
   '....d.'],
  ['#aabb#',
   '.a..b.',
   '..1...',
   'c#..#d',
   'c..3.d',
   'cc2.dd',
   '#....#',
   '.ee.f.'],
  ['aa#.bb',
   '.a..#b',
   '#..1..',
   '..3..c',
   'd#..cc',
   'dd.2#c',
   '#d....',
   '..#ee.'],
  ['a.#b.c',
   'aa.b#c',
   '....b.',
   '.1#..3',
   'd..2..',
   'dd.#ee',
   '#d..e.',
   '.#....'],
  ['aab.cc',
   '.a..#c',
   '..1.3.',
   '##.2##',
   '...#..',
   'dd..ee',
   '#d.#.e',
   '.#....'],
  ['..aaa.',
   '#.#a#.',
   'b..1..',
   'bb...c',
   '#.3..c',
   '.2.#cc',
   '.#d...',
   '.ddd#.'],
  ['.a..b.',
   'aa#.bb',
   '.#.1..',
   '..3.#.',
   'c..2.d',
   'cc.#dd',
   '.c.#d.',
   '..#...'],
];

/* 광물. hp 단단함, gold 값(냥), gems 문을 여는 데 쓰이는 개수, from 나오기 시작하는 층,
   many 처음 나오는 비율, more 한 층마다 바뀌는 비율. 비싼 것일수록 빛 가까이에 묻힌다 */
const ORES = [
  { id: 'copper',  name: '구리',       gold: 2,  hp: 30, gems: 1, from: 1, many: 60, more: -5 },
  { id: 'iron',    name: '철',         gold: 4,  hp: 40, gems: 1, from: 1, many: 30, more: 1 },
  { id: 'gold',    name: '금',         gold: 7,  hp: 52, gems: 1, from: 1, many: 6,  more: 4 },
  { id: 'diamond', name: '다이아몬드', gold: 12, hp: 70, gems: 1, from: 3, many: 3,  more: 2.5 },
];
/* 가끔 섞여 있는 것. rate 한 층에 나올 확률, deep 빛 쪽(0)에서 문 쪽(1) 사이 어디에 묻히는가 */
const GIFTS = {
  nugget: { id: 'nugget', name: '노다지', gold: 20, hp: 105, gems: 3, from: 2, rate: 0.35, deep: [0, 0.5] },
  moon:   { id: 'moon',   name: '달돌',   gold: 4,  hp: 34, gems: 1, from: 3, rate: 0.3,  deep: [0.2, 0.8], push: 2 },   // 캐면 빛이 push칸 물러난다
  keg:    { id: 'keg',    name: '화약통', gold: 0,  hp: 1,  gems: 0, from: 2, rate: 0.45, blast: 60 },                   // 건드리면 둘레 여덟 칸이 터진다
};

/* 역할마다 색이 다르다. color는 몸, 카드, 스킬 효과에 똑같이 쓴다 */
const ROLES = {
  dig:   { name: '캐기', color: '#e06c1e' },   // 한 곳을 빠르게
  reap:  { name: '쓸기', color: '#c2233f' },   // 여러 개를 한꺼번에
  guard: { name: '막기', color: '#2f66c4' },   // 빛을 막는다
  help:  { name: '돕기', color: '#3a9430' },   // 다른 연장을 돕는다
};

/* mine 1초에 캐는 힘, speed 걷는 속도(한 칸이 16), stand 빛 속에서 버티는 시간(초)
   cool 스킬을 다시 쓰기까지 걸리는 시간(초), val 스킬 세기 [1단계 값, 한 단계마다 더하는 값]
   price 처음 데려올 때 값(없으면 처음부터 함께한다). text는 화면을 읽어 주는 기능에만 쓰인다 */
const HEROES = [
  { id: 'miner',  name: '곡괭이',   role: 'dig',   mine: 14, speed: 44, stand: 0.9,
    cool: 9,  val: [2.6, 0.15], text: v => `${v}초 동안 네 배 빠르게 캔다` },
  { id: 'sword',  name: '낫',       role: 'reap',  mine: 9,  speed: 48, stand: 0.9,
    cool: 8,  val: [24, 5],     text: v => `뛰어들어 둘레 여덟 칸을 벤다. 힘 ${Math.round(v)}` },
  { id: 'shield', name: '솥뚜껑',   role: 'guard', mine: 9,  speed: 42, stand: 2.4,
    cool: 12, val: [4.5, 0.3],   text: v => `${v}초 동안 빛을 막아 뒤에 그늘을 만든다` },
  { id: 'healer', name: '주전자',   role: 'help',  mine: 9,  speed: 42, stand: 1.2,
    cool: 15, val: [3, 0.25],   text: v => `잡힌 연장 하나를 깨우고, 모두 ${v}초 동안 빨라진다` },
  { id: 'bomber', name: '폭탄',     role: 'dig',   mine: 11, speed: 42, stand: 0.8,
    cool: 10, val: [32, 6],     text: v => `광물이 모인 곳으로 날아가 아홉 칸을 터뜨린다. 힘 ${Math.round(v)}` },
  { id: 'archer', name: '새총',     role: 'reap',  mine: 9,  speed: 42, stand: 0.8,
    cool: 8,  val: [24, 4.5],   text: v => `멀리서 빛 끝의 광물 셋을 맞힌다. 힘 ${Math.round(v)}` },
  { id: 'mole',   name: '삽',       role: 'dig',   mine: 12, speed: 56, stand: 1,   price: 150,
    cool: 8,  val: [1, 0.25],   text: v => `땅속으로 다녀와 빛 끝의 광물 ${Math.floor(v)}개를 바로 캔다` },
  { id: 'mage',   name: '부채',     role: 'guard', mine: 9,  speed: 42, stand: 0.8, price: 200,
    cool: 12, val: [1.8, 0.12], text: v => `빛을 ${v}칸 밀어낸다` },
  { id: 'clock',  name: '모래시계', role: 'help',  mine: 9,  speed: 40, stand: 1.2, price: 260,
    cool: 13, val: [3.4, 0.22], text: v => `빛을 ${v}초 동안 멈춘다` },
  { id: 'robot',  name: '드릴',     role: 'dig',   mine: 19, speed: 28, stand: 1.6, price: 350,
    cool: 11, val: [36, 6.5],   text: v => `광물이 많은 줄을 끝까지 뚫는다. 힘 ${Math.round(v)}` },
];
