/* 60초 광산의 숫자 모음. 여기 숫자를 바꾸고 새로 고침하면 게임이 바뀐다. */
const CFG = {
  time: {
    start: 60,       // 입장할 때 받는 시간(초)
    /* f층으로 내려갈 때 더 받는 시간(초). 깊을수록 줄어서 언젠가는 끝난다 */
    floorBonus: f => Math.max(4, 14 - f),
    warn: 10,        // 이 시간부터 화면이 붉어진다(초)
  },

  player: {
    speed: 64,       // 걷는 속도. 한 칸이 16이라 64면 1초에 네 칸
    swing: 0.3,      // 곡괭이를 한 번 휘두르는 시간(초). 작을수록 빠르다
    dig: 1,          // 바위를 한 번에 깎는 힘
    hit: 1,          // 몬스터를 한 번에 때리는 힘
    reach: 17,       // 곡괭이가 몬스터에게 닿는 거리
    safe: 1.2,       // 한 번 물린 뒤 다시 물리지 않는 시간(초)
  },

  map: { w: 13, h: 19 },  // 한 층의 가로, 세로 칸 수(벽 포함)

  /* f는 지하 몇 층인지. 다음 층 계단을 열려면 채워야 하는 수 */
  goal: {
    ore: f => Math.min(4 + f, 12),
    mon: f => Math.min(1 + Math.ceil(f * 0.7), 8),
  },
  extraOre: 8,   // 목표보다 더 묻혀 있는 광물 수
  extraMon: 1,   // 목표보다 더 나오는 몬스터 수

  /* 층이 깊어질수록 몬스터 체력이 이만큼씩 늘어난다(0.22 = 22%) */
  monGrow: 0.22,

  deck: {
    size: 5,
    start: ['drill', 'bomb', 'boots', 'sword', 'sand'],
  },
  upCost: [40, 90, 160, 260],  // 카드 강화 값. 1->2, 2->3, 3->4, 4->5단계
};

/* 바위의 단단함(몇 번 쳐야 깨지는가). deep은 한 층 내려갈 때마다 더해진다 */
const ROCKS = {
  dirt: { hp: 1, deep: 0 },
  rock: { hp: 2, deep: 0.2 },
};

/* gold 값, hp 단단함, from 나오기 시작하는 층,
   many 1층(또는 from층)에서 나오는 비율, more 한 층마다 바뀌는 비율 */
const ORES = [
  { id: 'copper',  name: '구리',     gold: 4,  hp: 3, from: 1, many: 60, more: -9 },
  { id: 'iron',    name: '철',       gold: 8,  hp: 4, from: 1, many: 30, more: 2 },
  { id: 'gold',    name: '금',       gold: 18, hp: 5, from: 1, many: 6,  more: 6 },
  { id: 'diamond', name: '다이아몬드', gold: 45, hp: 7, from: 3, many: 4,  more: 4 },
];

/* bite 물렸을 때 잃는 시간(초), speed 속도, size 몸 크기, see 알아채는 거리(칸) */
const MONS = [
  { id: 'slime', name: '슬라임', hp: 3, speed: 46, bite: 3, gold: 3,  size: 6, see: 9, from: 1, many: 60, more: -4 },
  { id: 'bat',   name: '박쥐',   hp: 2, speed: 40, bite: 2, gold: 4,  size: 5, see: 7, from: 2, many: 30, more: 4 },
  { id: 'golem', name: '골렘',   hp: 9, speed: 20, bite: 5, gold: 12, size: 9, see: 6, from: 3, many: 12, more: 5 },
];

/* type: dig 채굴, fight 전투, time 시간
   cool: 다시 쓰기까지 걸리는 시간(초). 없으면 늘 켜져 있는 카드
   val: 1~5단계 효과. price: 처음 살 때 값(없으면 처음부터 갖고 있다) */
const CARDS = [
  { id: 'drill',  name: '드릴',     type: 'dig',   cool: 16, val: [5, 6, 7, 8, 9],
    text: v => `${v}초 동안 3배 빠르게 캐고 때린다.` },
  { id: 'bomb',   name: '폭탄',     type: 'dig',   cool: 14, val: [4, 6, 8, 11, 14],
    text: v => `둘레의 바위와 광물을 한꺼번에 부순다. 몬스터 피해 ${v}.` },
  { id: 'double', name: '곱빼기',   type: 'dig',   val: [40, 50, 60, 70, 80],
    text: v => `광물을 캘 때 ${v}% 확률로 두 개를 얻는다.` },
  { id: 'boots',  name: '장화',     type: 'dig',   val: [15, 20, 25, 30, 35],
    text: v => `${v}% 빠르게 걷는다.` },
  { id: 'sword',  name: '칼',       type: 'fight', val: [2, 2.3, 2.6, 3, 3.5],
    text: v => `몬스터를 ${v}배 세게 때린다.` },
  { id: 'bolt',   name: '번개',     type: 'fight', cool: 12, val: [4, 5, 6, 8, 10], price: 120,
    text: v => `가까운 몬스터 셋에게 번개를 떨어뜨린다. 피해 ${v}.` },
  { id: 'saw',    name: '톱날',     type: 'fight', cool: 15, val: [5, 6, 7, 8, 9], price: 200,
    text: v => `${v}초 동안 톱날이 몸 둘레를 돌며 몬스터를 벤다.` },
  { id: 'sand',   name: '모래시계', type: 'time',  cool: 45, val: [10, 11, 12, 13, 15],
    text: v => `남은 시간을 ${v}초 늘린다.` },
  { id: 'hunter', name: '사냥꾼',   type: 'time',  val: [1, 1.2, 1.5, 1.8, 2.2], price: 150,
    text: v => `몬스터를 잡을 때마다 시간이 ${v}초 늘어난다.` },
  { id: 'freeze', name: '얼음',     type: 'time',  cool: 26, val: [3, 3.5, 4, 4.5, 5], price: 260,
    text: v => `${v}초 동안 몬스터와 시계를 함께 멈춘다.` },
];
const TYPES = { dig: '채굴', fight: '전투', time: '시간' };
