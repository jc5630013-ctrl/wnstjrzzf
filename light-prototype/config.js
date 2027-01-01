/* 빛 피하기 광산의 숫자와 이름 모음. 여기를 바꾸고 새로 고침하면 게임이 바뀐다.
   f는 지하 몇 층인지, t는 밤이 시작된 지 몇 초인지를 뜻한다. 길이는 한 칸이 16이다. */
const CFG = {
  /* ---- 빛 ---- */
  night: 60,         // 닭이 울 때까지 걸리는 시간(초). 이때부터 빛이 훨씬 빨라진다
  sweep: t => t < 60 ? 12.5 - t * 0.065 : Math.max(4, 8.6 * 0.98 ** (t - 60)),   // 빛이 굴 하나를 가로로 다 덮는 데 걸리는 시간(초). 줄이면 더 쫓긴다
  ways: f => f < 3 ? [0] : f < 5 ? [0, 180] : f < 8 ? [0, 180, 28, 152, 208, 332] : [0, 180, 28, 152, 208, 332, 90, 270],   // 빛이 가는 쪽(도). 0이면 왼쪽에서 오른쪽, 90이면 위에서 아래로. 휴대전화처럼 긴 화면에서는 굴과 함께 눕힌다
  lead: 0.3,         // 일찍 떠나면 남은 시간의 이만큼을 다음 층에서 앞서 시작한다
  edge: 32,          // 빛 끝 금빛 띠의 폭. 이 안에서 캔 광물은 두 배로 튀어나온다
  soft: 1.8,         // 볕을 쬔 광물은 물러진다. 금빛 띠 안에서는 이만큼 잘 부서진다
  most: 5,           // 금빛 띠 안에서 잇달아 캐면 값이 2배, 3배로 불어난다. 가장 많이 불어나는 배수
  link: 3,           // 앞의 것을 캐고 이 시간(초) 안에 또 캐야 이어진다
  close: 1.3,        // 문이 덮이기까지 이 시간(초) 안에 빠져나가면 아슬아슬하게 산 것으로 친다
  thrill: f => 2 + f,       // 아슬아슬하게 빠져나갔을 때 받는 값(냥)

  /* ---- 내려가는 문 ---- */
  locks: f => Math.min(5 + Math.floor(f * 0.5), 9),   // 문을 열려면 필요한 광물 수
  hard: f => 1 + (f - 1) * 0.08 + Math.max(0, f - 6) * 0.035,   // 깊어질수록 광물과 바위가 단단해지는 배수
  rock: 7,           // 바위의 단단함
  rich: 5,           // 몇 층마다 비싼 광물만 묻힌 층이 나오는가

  /* ---- 손으로 하는 일 ---- */
  marks: 5,          // 한꺼번에 찍어 둘 수 있는 광물 수
  dash: 1.6,         // 찍은 광물로 달려갈 때, 모일 때, 달아날 때는 이만큼 빨리 걷는다
  called: 1.6,       // 찍은 광물은 이만큼 빨리 캔다
  pounce: 0.9,       // 밤벌레를 덮칠 때의 힘(1초에 캐는 힘의 몇 배)
  aim: 48,           // 숫자 자판으로 스킬을 쓰면 마우스에서 이 거리 안에서 먼저 쓸 데를 찾는다
  focus: 0.26,       // 스킬을 쓸 때 시간이 느려지는 길이(초)
  shade: 19,         // 솥뚜껑이 만드는 그늘의 반쪽 폭
  ward: 37,          // 보안관 별이 두르는 자리의 반지름
  pillar: 37,        // 대천사의 빛기둥이 덮는 자리의 반지름
  anchor: 0.35,      // 닻이 걸린 동안 빛의 빠르기(배)
  find: 4,           // 보물 삽이 캐낸 보물 하나의 값(냥). 문의 구멍을 다 메운 뒤에 나온 것만 엽전이 된다
  slide: 0.5,        // 다음 층으로 넘어가는 시간(초)
  hurry: 0.9,        // 아무도 시키지 않으면 문이 덮이기 몇 초 앞서 떠나는가. 줄이면 더 위험하게 버틴다

  size: 0.8,         // 화면에 보이는 연장의 크기 배수
  deck: { size: 3, start: ['miner', 'sword', 'shield'], price: [600] },   // 데려가는 연장 수, 처음 연장통, 더 살 수 있는 자리의 값(냥). 값을 하나 더 적으면 자리도 하나 더 생긴다
  maxLv: 10,
  forms: [3, 6, 10], // 이 단계가 되면 겉모습이 바뀐다. 띠, 쇠날, 금빛 날과 상모 차례다
  grow: 0.15,        // 1단계 오를 때마다 캐는 힘과 빛 버티기가 15%씩 는다
  upCost: lv => lv * 40 + lv * lv * 12,   // lv단계에서 다음 단계로 올리는 값(냥). 52, 128, 228, 352, 500처럼 오른다
  firstClear: f => 6 + f * 3,      // 처음 가 본 층마다 더 받는 값(냥)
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
   여러 개씩 나란히 그려 두었고, 층마다 하나를 골라 좌우나 위아래로 뒤집어 쓴다. 한 묶음 안에서 줄과 칸 수만 같으면 마음대로 그려도 된다.
   . 빈 바닥   # 바위   1부터 5까지 연장이 내려서는 자리   a부터 z까지는 광물 줄기(같은 글자끼리 같은 광물)
   아래로 가는 문은 빛에서 가장 먼 바닥 두 칸에 저절로 놓인다 */
const sheet = text => text.trim().split(/\n\s*\n/).flatMap(part => { const rows = part.trim().split('\n').map(r => r.trim().split(/\s+/)); return rows[0].map((_, n) => rows.map(r => r[n])); });
const MAPS = [
  { from: 1, maps: sheet(`
..a###..bbb   ..a#b5.c###   aaa..bbb#c.   ..aaa..##bb
..aa.2.4b..   ..a#b..cccc   .....b..cc.   ....#..4..b
...a.ccc...   d.a#b1.2...   .d.2.1.3c#.   ccc3.1dd#.b
dd.3.1c#.ee   d..3...ee..   .ddd.e#....   #c#ee.d##..
#d..f..5..e   d..fff4.e..   ..#d4ee5..#   ..ee#2.5...
#d..fff#..e   ..###f..ee#   #....##fff#   ......ffff#

#..#aaaa#b.   .....aaaa##   a....5.b###   ##..##a..b#
#.......bb.   .bb#..3...c   a.cc#..bbbb   ...5.aaa.b#
ccc#1d#2...   .b#.1ddd#.c   a.#c#1.2...   ..cc.1.2.bb
..5..dd.e..   ....##d#e.c   ...3..d#.ee   dd#c.ee.#..
...f3d#4eee   fff4.2.5e.c   ..f..dd4..e   d...3e4....
##ff....e##   ##f.....e..   #ff..#d...e   d..#...ffff`) },
  { from: 6, maps: sheet(`
##aaa#...bbb   #..aa..b..##   ###aaa..#...   aaaaa#bbb...
#c..aa3#....   c..a#4.b..d#   bbb..a3...#.   #....3..b.#.
cc..2...##d.   c..a..#b.ddd   ...5.a.ccc..   #..ccc.2....
....#e1.#dd.   c..3.1.2....   ..#d.1.2c#..   #d.#c1.##...
..f5eee.....   c.#e.#.ff#.g   ..ddd.e....f   dd.5...ee.ff
fff.e4..g...   ..ee.5..f#.g   .....4ee..ff   ...ggg4.e..f
###.....gggg   ..e#hhh....g   ..gggg###ff#   ...g#g..ee##

#aaa###bbb..   ###...aaaa##   a...b##....#   ..#..a#bbb##
.....4.5....   .....3......   a...b#4.cc.#   ....5aa#...#
..#.cc.#ddd#   ..bbb#..5...   aaa.bb.cc#..   cc##...2...d
.#e2c#1.3.##   c###bb1dddd.   ...3.1.2.#..   cc.4.1.ee#dd
.ee.#ffff..g   ccc.2#..d...   ....#.dd...e   ...f.g.3ee..
....h#f....g   c.....4...ee   ..f..5d..eee   .fff.gg.....
#hhhh##....g   #..fffff#ee#   ffff#dd..e##   .....##hhhh#`) },
  { from: 11, maps: sheet(`
a..bbbbb##c..   #aaa#b..ccc##
a...5...#cc..   .....bb5.....
a.dd..1.4c...   ....3.#.dddd.
..#d3#e#....#   eeee#.1.2....
.##..ee2.#f.g   e..#4.f.g#.hh
.....e#.fff.g   e.....f.gg.h#
hhh..ee.....g   ##iii#f....h#

##a..bb#ccccc   a..##bb..cc..
..a..b4...c..   a.....b..#c..
..a#.b..3....   a...2...3d#.#
#...2.1.d..#e   a..#ee1.ddd..
..ffff..d#.ee   #fff#ee.4....
..##f.5.dd...   ff#...5.....g
ggg#f..##d...   ....#hhhhh#gg

a.#bbb..cc...   #aaaaa..bb..#
a.....4.#c...   .....#.4#b..c
aa###.#dd..ee   .##..2..#bb.c
....2.1.d..e#   ...5.d#1....c
..fff.g.3.h##   .e#dddd.ff.cc
#..f.5gg.hhhh   ee....3.f....
#..f..g#.....   #e..##fff....

..aaa###b....   aaa##b..#c...
......bbb.cc.   ...bbb4.cc.#.
dd#..2..#.c#e   ....#b.cc....
#d...#f1.5..e   ##..2#1.3.d#d
...g3ff.#.#.e   #..e...f.dddd
..gg..4.....e   ..ee.5ff.....
..#g..hhhhhh#   ..#ee###ggg..`) },
  { from: 16, maps: sheet(`
#aa..bbb#c..d#   ..###aaa..bb..
..a....##c..dd   ..ccc..a..b#..
.....3...cc...   d...4..a..#e.#
ee#fff#1.5....   d.#.#.1a2eee..
#ee##ff..#g#.h   d...f#........
.....4f2..gg.h   ..fffff3#5g#g#
..i.......#..h   ........#.ggg#
#ii..##jjjj..h   hhhh#iiii.....

##a......b#ccc   ..aaa..bbb##..
aaa..dd5.b#c..   ....a#.b..cc..
..aa.d#..b#...   ddd.a...3.c#.#
....4.1.2#..ee   #d..4.1#e....f
fff.g.#......e   #d..gg..eeee.f
f#..g.3.hh#..e   h...5gg2.....f
...gggg.h#i..#   h.#..#..#..ii#
........h#iii#   h....#..iiii##

#aaa..b#ccc#d.   #aaa...b#cccc#
...a..b#...#d.   .....d.bb....#
...a.#b.3..dd.   ..dddd.#b....#
e#.#4.1.ff....   ...d#.1.2.e#..
e.......f#g.hh   ##..4...#.ee..
e.ii5.2ff#g..h   ..ffff3gg5##.h
e..ii#...gg..h   ........g....h
##.......#g###   iii..#..ggg#hh

#a...bbbb#ccc#   #...aa#bbbbb##
aa.#.b.......d   c.#.a...b...d#
.....4..#.#..d   c...4...3...dd
..e.fff1.5...d   c..#ee1ff.....
eee..2.....###   #eeee#.f##g...
e#e##gg3.hhhhh   ....5.2.gggg.h
.....#g.......   ..ii.##.#....h
iii#....jjjj..   ..i#.......hhh`) },
  { from: 21, maps: sheet(`
a...b#ccc..#....   aaa..#bbb#ccc..d
a.#.bb..c..d.e#.   ..#.........c..d
a......4c#.d.e#.   ..#.eee3##f#c..d
#..ffff.#..d.ee.   .....5..fff#c#.#
#g##.3.1.2.d.#..   ..#ggg#1.2......
#ggg.hhh.......i   .h#..##.##.iiii.
.....###5.jjjj.i   .hh....4jj.##i#.
......kk.......i   .........j......
#lll..k#mmmm#..i   #kkkkkk..jjj#lll

..#aaaa###bbb...   #a...###bbb....c
.......cc...#...   #a.#.dd........c
dd..#..c#...ee.#   #a...#d3e5....cc
#dd...2#f3.ee..#   aa.#.dd.ee.fff##
...gg..ff#.5e.h#   .....##1.2...ff#
...#g#.1.4....hh   .....4..g#g#....
i......jj.k#k..h   hhh.#..gggg#.iii
i......#j.kkkk.h   h...jj.........i
iii#lll#j......h   h...#j..#kkkk..i

....a##b..cc..d#   #aaa..bbb..#c...
.#.#aa#b..c#..dd   ...a.......cc...
......bb.ccc#...   .#.a.#.dd##c#.ee
#..ee4.1........   ...#.4.#ddd....e
f.##ee.gg3.#h.#i   ff...g.1.2.5h..#
f.jj##.2g..#h..i   #ff#.gg..i.hh#.j
f.j..5...k.hh..i   k....g#3#i.#...j
f...l....k..h..i   k.......ii.....j
###ll...kk..h..i   k...lll##i..mmm#

##a...b###cccc..   ###a.....#b..ccc
#aa...bb........   ..aa.d#..bb..c..
..#d..#b4..#ee..   ..a..dd4##bb.#..
..ddd.bb.eeee...   .........2.....e
f....3.1.2....gg   #.f#f#g1#hhhh#.e
f.hh..#..#....g#   ..fff#g..3h#h..e
f.h#...5iiii##gg   ..f..gg5i......e
f....jj.........   j.......i..#...e
ff#..j#kkk#lll..   jj##....iii#kkk#`) },
];

/* 광물. hp 단단함, gold 값(냥), gems 문을 여는 데 쓰이는 개수, from 나오기 시작하는 층,
   many 처음 나오는 비율, more 한 층마다 바뀌는 비율. 비싼 것일수록 빛 가까이에 묻힌다 */
const ORES = [
  { id: 'copper',  name: '구리',       gold: 1,  hp: 30, gems: 1, from: 1, many: 60, more: -5 },
  { id: 'iron',    name: '철',         gold: 2,  hp: 40, gems: 1, from: 1, many: 30, more: 1 },
  { id: 'gold',    name: '금',         gold: 3,  hp: 52, gems: 1, from: 1, many: 6,  more: 4 },
  { id: 'diamond', name: '다이아몬드', gold: 5,  hp: 70, gems: 1, from: 3, many: 3,  more: 2.5 },
];
/* 가끔 섞여 있는 것. rate 한 층에 나올 확률, deep 빛 쪽(0)에서 문 쪽(1) 사이 어디에 묻히는가 */
const GIFTS = {
  nugget: { id: 'nugget', name: '노다지', gold: 9,  hp: 105, gems: 3, from: 2, rate: 0.35, deep: [0, 0.5] },
  moon:   { id: 'moon',   name: '달돌',   gold: 2,  hp: 34, gems: 1, from: 3, rate: 0.3,  deep: [0.2, 0.8], push: 2 },   // 캐면 빛이 push칸 물러난다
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
  hp: 7, gold: 1,
  /* 다섯 층마다 나오는 왕밤벌레. 밤송이를 쓰고 있고, 잡을 때까지 먹는다 */
  king: { every: 5, hp: 85, first: 1.4, again: 1.5, eat: 0.6, night: 1.5, push: 3, gold: 15 },
};

/* 역할마다 색이 다르다. color는 몸, 카드, 스킬 효과에 똑같이 쓴다 */
const ROLES = {
  dig:   { name: '캐기', color: '#e06c1e' },   // 한 곳을 빠르게
  reap:  { name: '쓸기', color: '#c2233f' },   // 여러 개를 한꺼번에
  guard: { name: '막기', color: '#2f66c4' },   // 빛을 막는다
  help:  { name: '돕기', color: '#3a9430' },   // 다른 연장을 돕는다
};

/* ---- 테마 ----
   한 테마의 연장을 TEAM개 넘게 데려가면 그 테마의 힘이 켜지고 굴의 노래가 바뀐다. 노래 파일 이름은 테마 이름과 같다.
   name은 이름, text는 힘이 하는 일을 두 줄로 나눠 적은 것이다 */
const TEAM = 3;
const THEMES = {
  joseon:  { name: '조선',   text: ['스킬을 쓰면', '모두 빨라진다'] },
  goblin:  { name: '도깨비', text: ['빛이 가까울수록', '모두 세진다'] },
  pirate:  { name: '해적',   text: ['밤벌레를 잡으면', '빛이 더 물러난다'] },
  west:    { name: '서부',   text: ['광물을 캘 때마다', '스킬이 조금씩 찬다'] },
  fantasy: { name: '판타지', text: ['스킬을 네 번 쓰면', '하나가 바로 다시 찬다'] },
  divine:  { name: '신성',   text: ['스킬을 쓸 때마다', '하늘의 빛이 내리친다'] },
};
const POWER = {
  zest: { time: 2, fast: 1.2 },     // 조선: 스킬을 쓰면 이 시간(초) 동안 모두 이 배수로 빨리 걷고 캔다
  dusk: 0.5,         // 도깨비: 빛이 문에 다 왔을 때 걷기와 캐기에 더해지는 몫. 멀리 있을 때는 0이고 다가올수록 는다
  loot: 0.6,         // 해적: 밤벌레를 하나 잡을 때마다 빛이 이만큼(초) 더 물러난다
  rush: 0.3,         // 서부: 광물을 하나 캘 때마다 모두의 스킬이 이만큼(초) 앞당겨진다
  round: 4,          // 판타지: 스킬을 몇 번 쓸 때마다 마지막에 쓴 것이 바로 다시 차는가
  smite: 1.8,        // 신성: 스킬을 쓸 때마다 내리치는 빛의 힘(데려간 연장들이 1초에 캐는 힘의 평균의 몇 배)
};

/* 연장. 테마마다 넷이고 캐기, 쓸기, 막기, 돕기 차례다.
   mine 1초에 캐는 힘, speed 걷는 속도(한 칸이 16), stand 빛 속에서 버티는 시간(초)
   cool 스킬을 다시 쓰기까지 걸리는 시간(초), val 스킬 세기 [1단계 값, 한 단계마다 더하는 값]
   price 처음 데려올 때 값(없으면 처음부터 함께한다)
   text는 스킬 설명이다. 연장통과 멈춤 창에 한 줄로 나오므로 스무 자 안쪽으로 짧게 쓴다 */
const many = v => Math.floor(v + 0.001);
const HEROES = [
  /* 조선 */
  { id: 'miner',  theme: 'joseon', name: '곡괭이', role: 'dig',   mine: 14, speed: 44, stand: 0.9,
    cool: 9,  val: [2.6, 0.15],  text: v => `${v}초 동안 네 배로 캔다` },
  { id: 'sword',  theme: 'joseon', name: '낫',     role: 'reap',  mine: 9,  speed: 48, stand: 0.9,
    cool: 8,  val: [24, 5],      text: () => '뛰어들어 둘레 여덟 칸을 벤다' },
  { id: 'shield', theme: 'joseon', name: '솥뚜껑', role: 'guard', mine: 9,  speed: 42, stand: 2.4,
    cool: 12, val: [4.5, 0.3],   text: v => `${v}초 동안 빛을 막아선다` },
  { id: 'healer', theme: 'joseon', name: '주전자', role: 'help',  mine: 9,  speed: 42, stand: 1.2,
    cool: 15, val: [3, 0.25],    text: v => `잡힌 연장을 깨우고 ${v}초간 모두 빨라진다` },
  /* 도깨비 */
  { id: 'club',   theme: 'goblin', name: '방망이', role: 'dig',   mine: 13, speed: 40, stand: 1,   price: 180,
    cool: 10, val: [3, 0.34],    text: v => `광물 ${many(v)}개를 무른 금으로 바꾼다` },
  { id: 'broom',  theme: 'goblin', name: '빗자루', role: 'reap',  mine: 9,  speed: 48, stand: 0.9, price: 150,
    cool: 8,  val: [24, 5],      text: () => '뛰어들어 앞을 부채꼴로 쓴다' },
  { id: 'mage',   theme: 'goblin', name: '부채',   role: 'guard', mine: 9,  speed: 42, stand: 0.8, price: 200,
    cool: 12, val: [1.8, 0.12],  text: v => `부채질로 빛을 ${v}칸 밀어낸다` },
  { id: 'hat',    theme: 'goblin', name: '감투',   role: 'help',  mine: 10, speed: 44, stand: 1,   price: 240,
    cool: 14, val: [3.6, 0.28],  text: v => `${v}초 동안 빛이 아무도 못 잡는다` },
  /* 해적 */
  { id: 'bomber', theme: 'pirate', name: '해골 폭탄', role: 'dig', mine: 11, speed: 42, stand: 0.8, price: 280,
    cool: 10, val: [32, 6],      text: () => '광물이 몰린 아홉 칸을 터뜨린다' },
  { id: 'archer', theme: 'pirate', name: '대포',   role: 'reap',  mine: 9,  speed: 42, stand: 0.8, price: 260,
    cool: 8,  val: [24, 4.5],    text: () => '멀리서 광물 셋에 대포알을 쏜다' },
  { id: 'mill',   theme: 'pirate', name: '닻',     role: 'guard', mine: 10, speed: 38, stand: 2,   price: 320,
    cool: 13, val: [5, 0.35],    text: v => `닻을 걸어 ${v}초 동안 빛을 늦춘다` },
  { id: 'mole',   theme: 'pirate', name: '보물 삽', role: 'help', mine: 12, speed: 52, stand: 1,   price: 340,
    cool: 12, val: [2, 0.25],    text: v => `보물을 파내 문의 구멍 ${many(v)}개를 메운다` },
  /* 서부 */
  { id: 'pan',    theme: 'west',   name: '기관차', role: 'dig',   mine: 19, speed: 28, stand: 1.6, price: 420,
    cool: 11, val: [30, 5.5],    text: () => '두 줄을 한꺼번에 뚫고 지나간다' },
  { id: 'gun',    theme: 'west',   name: '육혈포', role: 'reap',  mine: 9,  speed: 42, stand: 0.8, price: 380,
    cool: 9,  val: [15, 2.8],    text: () => '여섯 발을 쏜다. 깨뜨리면 한 발 더' },
  { id: 'wheel',  theme: 'west',   name: '보안관 별', role: 'guard', mine: 9, speed: 46, stand: 1.4, price: 440,
    cool: 13, val: [4, 0.3],     text: v => `별을 둘러 ${v}초 동안 빛을 막는다` },
  { id: 'harp',   theme: 'west',   name: '수배지', role: 'help',  mine: 9,  speed: 40, stand: 1.2, price: 460,
    cool: 13, val: [3.4, 0.22],  text: v => `수배지로 ${v}초 동안 빛을 멈춘다` },
  /* 판타지 */
  { id: 'egg',    theme: 'fantasy', name: '용의 알', role: 'dig', mine: 16, speed: 30, stand: 1.4, price: 560,
    cool: 12, val: [2.6, 0.16],  text: v => `용이 나와 ${v}초 동안 불을 뿜는다` },
  { id: 'staff',  theme: 'fantasy', name: '마법 지팡이', role: 'reap', mine: 9, speed: 40, stand: 0.8, price: 520,
    cool: 9,  val: [18, 3.5],    text: () => '번개가 광물 여섯을 타고 튄다' },
  { id: 'helm',   theme: 'fantasy', name: '기사 투구', role: 'guard', mine: 10, speed: 44, stand: 2, price: 600,
    cool: 12, val: [1.5, 0.1],   text: v => `창을 들고 달려가 빛을 ${v}칸 민다` },
  { id: 'tome',   theme: 'fantasy', name: '마도서', role: 'help', mine: 10, speed: 40, stand: 1,   price: 640,
    cool: 13, val: [80, 7],      text: v => `마지막 스킬을 ${v}% 힘으로 또 쓴다` },
  /* 신성 */
  { id: 'trident', theme: 'divine', name: '삼지창', role: 'dig',  mine: 13, speed: 42, stand: 1,   price: 720,
    cool: 14, val: [40, 3.5],    text: v => `모든 광물을 ${v}% 쪼개 놓는다` },
  { id: 'demon',  theme: 'divine', name: '대악마', role: 'reap',  mine: 9,  speed: 44, stand: 1.2, price: 760,
    cool: 11, val: [26, 5],      text: () => '금빛 띠의 광물을 모두 불태운다' },
  { id: 'angel',  theme: 'divine', name: '대천사', role: 'guard', mine: 9,  speed: 42, stand: 1.6, price: 800,
    cool: 15, val: [3.6, 0.28],  text: v => `${v}초간 빛기둥 안은 늘 두 배다` },
  { id: 'grail',  theme: 'divine', name: '성배',   role: 'help',  mine: 9,  speed: 40, stand: 1.2, price: 850,
    cool: 16, val: [1.2, 0.1],   text: v => `잡혀도 한 번 일어나 빛을 ${v}칸 민다` },
];
