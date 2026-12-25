/* 60초 광산의 숫자와 이름 모음. 여기를 바꾸고 새로 고침하면 게임이 바뀐다.
   f는 지하 몇 층인지, t는 밤이 시작된 지 몇 초인지를 뜻한다. 길이는 한 칸이 16이다. */
const CFG = {
  /* ---- 긴박감: 새벽빛 ---- */
  night: 60,         // 닭이 울 때까지 걸리는 시간(초). 이때부터 빛이 훨씬 빨라진다
  sweep: t => t < 60 ? 9.2 - t * 0.045 : Math.max(3, 6.5 * 0.98 ** (t - 60)),   // 빛이 굴 하나를 다 덮는 데 걸리는 시간(초). 줄이면 더 쫓긴다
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
  pounce: 0.9,       // 밤벌레를 덮칠 때의 힘(1초에 캐는 힘의 몇 배)
  tap: 0.8,          // 캐는 중인 광물을 한 번 두드릴 때마다 더 들어가는 힘(한 번 캐는 힘의 몇 배)
  focus: 0.26,       // 스킬을 쓸 때 시간이 느려지는 길이(초)
  shade: 19,         // 솥뚜껑이 만드는 그늘의 반쪽 폭
  slide: 0.5,        // 다음 층으로 넘어가는 시간(초)
  hurry: 0.9,        // 아무도 시키지 않으면 문이 덮이기 몇 초 앞서 떠나는가. 줄이면 더 위험하게 버틴다

  size: 0.8,         // 화면에 보이는 연장의 크기 배수
  deck: { size: 3, start: ['miner', 'sword', 'shield'], price: [600, 2400] },   // 데려가는 연장 수, 처음 연장통, 넷째와 다섯째 자리의 값(냥)
  maxLv: 10,
  forms: [3, 6, 10], // 이 단계가 되면 겉모습이 바뀐다. 띠, 쇠날, 금빛 날과 상모 차례다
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
  { name: '자수정굴', from: 21, rock: '#61435a', edge: '#bf93ad', face: '#2d1c2a', floor: '#dcc6bd', shade: '#a58a86', glow: '#fff0e4' },
];

/* 굴 지도. 다섯 층마다 굴이 넓어진다. from은 그 크기가 나오기 시작하는 층이다.
   네 개씩 나란히 그려 두었고, 층마다 하나를 골라 좌우나 위아래로 뒤집어 쓴다. 한 묶음 안에서 줄과 칸 수만 같으면 마음대로 그려도 된다.
   . 빈 바닥   # 바위   1부터 5까지 연장이 내려서는 자리   a부터 z까지는 광물 줄기(같은 글자끼리 같은 광물)
   아래로 가는 문은 빛에서 가장 먼 바닥에 저절로 놓인다 */
const sheet4 = text => text.trim().split(/\n\s*\n/).flatMap(part => { const rows = part.trim().split('\n').map(r => r.trim().split(/\s+/)); return rows[0].map((_, n) => rows.map(r => r[n])); });
const MAPS = [
  { from: 1, maps: sheet4(`
..aa.   ##a.#   #.aa.   .a#..
..aaa   ..aaa   ##a.#   aa..b
b2.5.   b5.3#   b1.3c   #2.5b
b.1##   b.1.c   b.2.c   c.1.b
b3.4c   b2.4c   b5#4c   c4.3.
#d..c   .#..c   ..d..   c.#dd
.dd##   dd...   .dd..   #.#.d

.aaaa   .##aa   aa...   aa..#
.....   bb4.a   .a.bb   .aa.#
#4.2b   b3.5.   .1.4b   b5.2.
c#1.b   #.2#.   5.2##   b.1.c
c3.5b   .1.#c   c3..d   b3.4c
c..#.   .d..c   c.#.d   ##.d.
.dd##   dd..c   c##.d   #..dd`) },
  { from: 6, maps: sheet4(`
aa.#bb   .aa#b.   aaa..b   a..b..
a..5#b   #a.4bb   #a..bb   aa.bb#
.2...#   .3...b   ..1.5.   #4.3b.
#..1..   c...2#   .#...#   ......
c4...d   cc1...   c.3.2.   c1.2#.
cc.3#d   .c#.5d   cc#..d   cc...d
#c..dd   ....dd   #c.4dd   #c#5dd
.#....   #.#..d   ...#..   ....d.

#aabb#   aa#.bb   a.#b.c   aab.cc
.a.5b.   .a.3#b   aa.b#c   .a.3#c
.3....   #.....   .4.3b.   .5....
c#.1#d   5.1.4c   ..#...   ##.1##
c4...d   d#..cc   d.1.2.   .4.#..
cc.2dd   dd.2#c   dd.#ee   dd.2ee
#....#   #d....   #d.5e.   #d.#.e
.ee.f.   ..#ee.   .#....   .#....`) },
  { from: 11, maps: sheet4(`
aa.....   #.aa...   .....aa   aa..##.
a.##b.#   b#aa...   .bb.#..   a.b..cc
a.##b.c   b....cc   .b..#cc   ##bb...
a.1.4.c   b#1.4.c   .b2.5c#   .#2.4d.
.d...#c   .d....c   d#....#   .....dd
.d2.3.#   dd2.3e.   dd3.1..   e#1.3.d
.....e.   .d..#ee   .....ee   e......
.#.5eee   #..5#e.   ff#4.e.   e..5..f
ff.g..e   #.#...f   #f#....   ..gg#.f
f..g..#   #gg..ff   .#.ggg.   #..g#.f

#.....a   aa.b..#   aa.....   .#aa..b
##bbb.a   .a.b...   .a.b.##   c.#...b
.c.b..a   ...5.cc   .#.b#..   c.#5#.b
cc4.1#.   ##..#c.   cc3.#d.   c3..#.b
......d   d#1.2.e   ....4dd   c..1#d.
e3.2#5d   dd....e   e.1..#d   .4..#d.
ee..#..   dd3.4#.   ee..2f#   #..2..e
#...##f   ...f#g.   e.5.#ff   ..f...e
g...fff   ...f#g.   .......   .ff...#
gg.....   ....gg#   ..#ggg.   ff..ggg`) },
  { from: 16, maps: sheet4(`
a.....bb   a.....#.   .#a...bb   .aa#b...
a.##...b   a.......   ..a.#.#.   #aa.b...
#c.d#.e.   a#bb.cc.   c...5.dd   ....b.cc
#c.d2.e.   a#b3.c.#   c......d   d....4c#
#.5...e.   .....5dd   cc.1.3e.   dd#1...e
ff..1.e#   e#.1..d.   .#....ee   #.##.3ee
ff3.....   e....2.f   ff.2.4..   ...2..ee
....4.gg   .#.4g..f   ####g.hh   f#.#.5..
hh....g.   ##..g##f   i..#g.h#   ff.gg.#.
h##....i   hh....#.   i..gg..#   ff....h.
.##..iii   .hh.ii..   ii......   ..ii#hh.

#.aa..#b   #.aa....   .aa.#bb.   a....bbb
c....d.b   #b..cc.d   c..dd..e   aa#cc...
c.e..dd.   bb..c..d   c......e   a#.#5.dd
c.e2..d.   ....2..d   c.#.2...   ...ee.dd
.5......   e.4...f.   c.4....f   ...1.2..
.f.1#4..   e...1.ff   c...1.ff   ff....#.
ff..####   e.3..#.#   #.3..##f   f#.3.4gg
.f.3#.g#   .g..5.h#   gg..5.h.   f#.##..g
h#....gg   gg....h#   .g##..hh   f#.....g
h#...i.g   ##i...hh   #.##..hh   .h.ii..g
h...ii..   .ii###h.   #iiii...   hhh#i.#.`) },
  { from: 21, maps: sheet4(`
.aa...#bb   aa.bb##.#   .aaa.bb##   aaa#.....
.a......b   .#.....cc   ...#....c   .....bb#c
c..dd....   dd...e##.   dd..#.#.c   d.#..b##c
c.#dd....   d...5eee#   ...ee.#.c   dd.#..ee.
.e.3...f.   d....#..f   ff.3.5#g.   d#.#2#.ee
.e..#2.ff   .##1.3.ff   .f.....gg   #f5..#..#
g#.1##.#f   g......#.   h..2.1.gg   .f..1....
g#...5.h.   g..2.4.hh   hh....#..   .f3....gg
g#.4.i.hh   g....i.h.   hh..4ii#.   .f..4....
g#..ii..#   ....ii.#j   .#...i#..   h#ii..j..
....#..jj   kk..i#..j   #jj.#i..k   h#ii.jj.k
##kkk...j   .kkk.#...   .#j....kk   .......kk

.aa.bb..#   .a..b.cc.   #a#bbb..#   ##aa.b.cc
.aa....c#   aa..b..##   .a.b...cc   .d.a#b.c.
...dd..c#   ....bb.dd   #.d....cc   .d...b.c.
.#.dd...e   ee.5#...d   e.d.5##.c   .d.##...e
ff.3#4..e   ee.......   e....#...   ...#...#e
f#....#..   e..2.1#ff   .#3.1##.f   f.5#1.3g.
f.5#1.2.g   .g.....#f   gg......f   f......gg
.###....g   gg.3.4...   gg.4.2.#.   ff.2.4.g.
h#iii...g   ...##hh.i   ...#hh.ii   #.h...i.j
h#....jj.   .j.##.h.i   ..j.h...i   #.h#..i.j
....#..jj   jj.#kk#..   #.j......   k.h......
...kkk..j   j...k##.#   ..j...#kk   kk..#.#.#`) },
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

/* 밤벌레. 밤을 갉아 먹고 사는 벌레다. 한 층에 한 번, 땅이 울리고 나서 떼로 한꺼번에 튀어나온다.
   한 입 먹을 때마다 빛이 앞당겨지고 밤이 짧아진다. 잡으면 먹은 것을 도로 토해 낸다 */
const GRUBS = {
  from: 2,           // 나오기 시작하는 층
  many: f => f < 4 ? 3 : f < 7 ? 4 : f < 11 ? 5 : f < 16 ? 6 : f < 21 ? 7 : 8,   // 한꺼번에 나오는 수
  when: [0.12, 0.4], // 빛이 굴을 얼마나 덮었을 때 나오는가(0~1)
  warn: 0.8,         // 땅이 울리기 시작해서 튀어나오기까지(초)
  first: 0.9,        // 나와서 처음 한 입 먹기까지(초)
  again: 1.1,        // 다음 한 입까지(초)
  sense: 26,         // 한 입 먹은 벌레가 이 거리 안에 있으면 연장이 알아서 덮친다
  bites: 3,          // 몇 입 먹으면 배가 불러 달아나는가
  eat: 0.35,         // 한 입에 빛이 앞당겨지는 만큼(초)
  night: 0.5,        // 한 입에 밤이 짧아지는 만큼(초)
  back: 0.15,        // 한 마리 잡을 때마다 먹은 것에 더해 빛이 물러나는 만큼(초)
  all: 0.6,          // 한 떼를 모두 잡으면 빛이 이만큼 더 물러난다(칸)
  hp: 7, gold: 3,
  /* 다섯 층마다 나오는 왕밤벌레. 밤송이를 쓰고 있고, 잡을 때까지 먹는다 */
  king: { every: 5, hp: 85, first: 1.4, again: 1.5, eat: 0.6, night: 1.5, push: 3, gold: 30 },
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
   price 처음 데려올 때 값(없으면 처음부터 함께한다)
   text는 스킬 설명, who는 어떤 연장인지다. 연장통과 멈춤 창에 한 줄씩 나오므로 스무 자 안쪽으로 짧게 쓴다 */
const HEROES = [
  { id: 'miner',  name: '곡괭이',   role: 'dig',   mine: 14, speed: 44, stand: 0.9,
    cool: 9,  val: [2.6, 0.15], text: v => `신이 나서 ${v}초 동안 네 배로 캔다`, who: '성격이 급해서 늘 먼저 뛰어간다' },
  { id: 'sword',  name: '낫',       role: 'reap',  mine: 9,  speed: 48, stand: 0.9,
    cool: 8,  val: [24, 5],     text: () => '뛰어들어 둘레 여덟 칸을 벤다', who: '흥이 많아 빙글빙글 춤을 춘다' },
  { id: 'shield', name: '솥뚜껑',   role: 'guard', mine: 9,  speed: 42, stand: 2.4,
    cool: 12, val: [4.5, 0.3],   text: v => `${v}초 동안 빛을 막아선다`, who: '듬직하다. 빛을 가장 오래 버틴다' },
  { id: 'healer', name: '주전자',   role: 'help',  mine: 9,  speed: 42, stand: 1.2,
    cool: 15, val: [3, 0.25],   text: v => `잡힌 연장을 깨우고 ${v}초간 모두 빨라진다`, who: '정이 많아 친구를 두고 못 간다' },
  { id: 'bomber', name: '폭탄',     role: 'dig',   mine: 11, speed: 42, stand: 0.8,
    cool: 10, val: [32, 6],     text: () => '광물이 몰린 아홉 칸을 터뜨린다', who: '참을성이 없다. 건드리면 터진다' },
  { id: 'archer', name: '새총',     role: 'reap',  mine: 9,  speed: 42, stand: 0.8,
    cool: 8,  val: [24, 4.5],   text: () => '멀리서 광물 셋을 한꺼번에 맞힌다', who: '겁쟁이라서 멀찍이 서서 쏜다' },
  { id: 'mole',   name: '삽',       role: 'dig',   mine: 12, speed: 56, stand: 1,   price: 150,
    cool: 8,  val: [1, 0.25],   text: v => `땅속으로 들어가 광물 ${Math.floor(v)}개를 캐 온다`, who: '발이 가장 빠르다. 땅속이 제집이다' },
  { id: 'mage',   name: '부채',     role: 'guard', mine: 9,  speed: 42, stand: 0.8, price: 200,
    cool: 12, val: [1.8, 0.12], text: v => `부채질로 빛을 ${v}칸 밀어낸다`, who: '더운 것이 질색이라 빛을 내쫓는다' },
  { id: 'clock',  name: '모래시계', role: 'help',  mine: 9,  speed: 40, stand: 1.2, price: 260,
    cool: 13, val: [3.4, 0.22], text: v => `${v}초 동안 빛을 멈춘다`, who: '느긋하다. 서두르는 법이 없다' },
  { id: 'robot',  name: '드릴',     role: 'dig',   mine: 19, speed: 28, stand: 1.6, price: 350,
    cool: 11, val: [36, 6.5],   text: () => '한 줄을 끝까지 뚫고 나간다', who: '힘은 가장 세고 걸음은 가장 느리다' },
];
