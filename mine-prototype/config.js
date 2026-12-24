/* 60초 광산의 숫자 모음. 여기 숫자를 바꾸고 새로 고침하면 게임이 바뀐다.
   f는 지하 몇 층인지를 뜻한다. */
const CFG = {
  time: 60,          // 한 층의 제한시간(초)
  warn: 10,          // 이 시간부터 화면이 붉어진다(초)
  map: { w: 9, h: 10 },    // 광산의 가로, 세로 칸 수(벽 포함). 줄이면 캐릭터가 크게 보인다

  ore: f => Math.min(5 + Math.ceil(f * 0.7), 14), // 이기려면 캐야 하는 광물 수
  extraOre: 3,                                   // 목표보다 더 묻혀 있는 광물 수
  mon: f => Math.min(4 + Math.floor(f * 0.6), 12),   // 잡아야 하는 몬스터 수
  wave: f => Math.max(2.8, 5 - f * 0.15),        // 몬스터가 나오는 간격(초)
  crowd: 4,                                      // 한꺼번에 나와 있는 몬스터 수. 늘리면 정신없어진다
  focus: 0.45,                                   // 스킬을 쓸 때 시간이 느려지는 길이(초)
  monHp: f => 1 + (f - 1) * 0.17 + (f - 1) ** 2 * 0.006,   // 층마다 몬스터 체력 배수
  monAtk: f => 1 + (f - 1) * 0.1,                // 층마다 몬스터 공격 배수
  rockHp: f => 1 + (f - 1) * 0.1,                // 층마다 바위 단단함 배수
  boss: 5,                                       // 몇 층마다 대왕 골렘이 나오는가

  deck: { size: 5, start: ['miner', 'bomber', 'shield', 'sword', 'healer'] },
  maxLv: 10,
  grow: 0.13,                      // 1단계 오를 때마다 체력, 공격, 캐기가 13%씩 는다
  upCost: lv => 30 + lv * 25,      // lv단계에서 다음 단계로 올리는 값
  firstClear: f => 20 + f * 10,    // 처음 깬 층에서 더 받는 금화
};

/* 바위와 광물. hp 단단함, gold 값, from 나오기 시작하는 층,
   many 처음 나오는 비율, more 한 층마다 바뀌는 비율 */
const ROCKS = { dirt: 4, rock: 8 };
const ORES = [
  { id: 'copper',  name: '구리',       gold: 6,  hp: 28, from: 1, many: 60, more: -5 },
  { id: 'iron',    name: '철',         gold: 12, hp: 40, from: 1, many: 30, more: 1 },
  { id: 'gold',    name: '금',         gold: 24, hp: 52, from: 1, many: 6,  more: 4 },
  { id: 'diamond', name: '다이아몬드', gold: 50, hp: 72, from: 3, many: 3,  more: 2.5 },
];

/* atk 한 번에 주는 피해, gap 때리는 간격(초), speed 걷는 속도(한 칸이 16),
   dig 바위를 부수는 힘, size 몸 크기, gold 잡으면 받는 금화 */
const MONS = [
  { id: 'slime', name: '슬라임', hp: 42, atk: 7,  gap: 1,   speed: 24, dig: 2, size: 6, gold: 5,  from: 1, many: 60, more: -3 },
  { id: 'bat',   name: '박쥐',   hp: 28, atk: 6,  gap: 0.9, speed: 33, dig: 0, size: 5, gold: 6,  from: 2, many: 30, more: 2 },
  { id: 'golem', name: '골렘',   hp: 140, atk: 17, gap: 1.5, speed: 15, dig: 8, size: 9, gold: 15, from: 3, many: 10, more: 3 },
];
const BOSS = { id: 'golem', name: '대왕 골렘', hp: 340, atk: 18, gap: 1.7, speed: 12, dig: 14, size: 16, gold: 60, big: 2 };

/* 역할마다 알아서 하는 일이 다르다. color는 카드, 머리 옆 그림, 갈 길에 똑같이 쓴다 */
const ROLES = {
  dig:   { name: '채굴', color: '#ee9440', does: '몬스터를 무시하고 광물부터 캔다.' },
  guard: { name: '방어', color: '#5a96d6', does: '몬스터를 앞에서 막는다.' },
  fight: { name: '공격', color: '#e0564a', does: '몬스터부터 잡는다.' },
  help:  { name: '지원', color: '#86b84c', does: '동료를 돕는다.' },
};

/* hp 체력, atk 공격, gap 때리는 간격(초), range 닿는 거리, mine 캐는 속도, speed 걷는 속도
   cool: 스킬을 다시 쓰기까지 걸리는 시간(초)
   val: 스킬 세기 [1단계 값, 한 단계마다 더하는 값]
   price: 처음 데려올 때 값(없으면 처음부터 함께한다) */
const HEROES = [
  { id: 'miner',  name: '광부',   role: 'dig',   hp: 70,  atk: 4,  gap: 0.8, range: 9,  mine: 5,   speed: 36,
    skill: '폭풍 곡괭이', icon: 'pick',   cool: 14, val: [5, 0.4],  text: v => `${v}초 동안 3배 빠르게 캔다.` },
  { id: 'bomber', name: '폭파병', role: 'dig',   hp: 65,  atk: 5,  gap: 0.9, range: 9,  mine: 3.2, speed: 34,
    skill: '폭탄',        icon: 'bomb',   cool: 15, val: [48, 10],  text: v => `광물이 모인 곳을 통째로 터뜨린다. 피해 ${Math.round(v)}.` },
  { id: 'mole',   name: '두더지', role: 'dig',   hp: 60,  atk: 4,  gap: 0.7, range: 9,  mine: 4,   speed: 44, price: 150,
    skill: '땅굴',        icon: 'diamond', cool: 11, val: [1, 0.25], text: v => `가장 비싼 광물 ${Math.floor(v)}개를 순식간에 캐 온다.` },
  { id: 'robot',  name: '드릴봇', role: 'dig',   hp: 110, atk: 6,  gap: 1,   range: 10, mine: 7.5, speed: 20, price: 350,
    skill: '일직선 드릴', icon: 'drill',  cool: 17, val: [68, 13],  text: v => `광물이 많은 줄을 끝까지 뚫는다. 피해 ${Math.round(v)}.` },
  { id: 'shield', name: '방패병', role: 'guard', hp: 210, atk: 6,  gap: 0.9, range: 9,  mine: 1.6, speed: 32,
    skill: '도발',        icon: 'guard',  cool: 15, val: [5, 0.35], text: v => `${v}초 동안 몬스터를 모두 끌어모으고 단단해진다.` },
  { id: 'sword',  name: '검사',   role: 'fight', hp: 115, atk: 11, gap: 0.65, range: 10, mine: 1.6, speed: 38,
    skill: '회전 베기',   icon: 'sword',  cool: 9,  val: [50, 10],  text: v => `몬스터에게 뛰어들어 둘레를 벤다. 피해 ${Math.round(v)}.` },
  { id: 'archer', name: '궁수',   role: 'fight', hp: 65,  atk: 9,  gap: 0.75, range: 62, mine: 1.3, speed: 34,
    skill: '화살비',      icon: 'arrows', cool: 13, val: [33, 7],   text: v => `모든 몬스터에게 화살을 퍼붓는다. 피해 ${Math.round(v)}.` },
  { id: 'mage',   name: '마법사', role: 'fight', hp: 60,  atk: 17, gap: 1.35, range: 54, mine: 1.2, speed: 30, price: 200,
    skill: '얼음 폭풍',   icon: 'freeze', cool: 16, val: [3, 0.25], text: v => `모든 몬스터를 ${v}초 동안 얼린다.` },
  { id: 'healer', name: '치료사', role: 'help',  hp: 75,  atk: 4,  gap: 1,   range: 34, mine: 1.8, speed: 34, heal: 7,
    skill: '치유의 빛',   icon: 'heart',  cool: 17, val: [35, 4],   text: v => `모두의 체력을 ${Math.round(v)}% 채우고 쓰러진 동료 하나를 일으킨다.` },
  { id: 'clock',  name: '시계공', role: 'help',  hp: 70,  atk: 6,  gap: 0.9, range: 40, mine: 2.6, speed: 34, price: 260,
    skill: '시간 늘리기', icon: 'sand',   cool: 24, val: [7, 0.5],  text: v => `남은 시간을 ${v}초 늘린다.` },
];
