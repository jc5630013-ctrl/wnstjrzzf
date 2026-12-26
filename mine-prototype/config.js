/* 60초 광산의 숫자와 이름 모음. 여기를 바꾸고 새로 고침하면 게임이 바뀐다.
   f는 지하 몇 층인지를 뜻한다. 길이는 한 칸이 16이다. */
const cave = f => Math.min(Math.floor((f - 1) / 5), 4);   // 몇 번째 굴인가(0부터 4). 다섯 층마다 다음 굴로 넘어간다
const deep = f => f - 1 - cave(f) * 5;                    // 그 굴에 들어와서 몇 층을 더 내려왔는가(0부터)
const CFG = {
  link: 'https://claude.ai/artifact/ASUAJh5bu5e5ywR5iUe52g',   // 이 게임의 주소. 도전장에 붙는다. 게임을 다른 곳에 올리면 여기를 바꾼다
  /* ---- 시간 ---- */
  time: 60,          // 닭이 울 때까지 걸리는 시간(초). 줄이면 더 쫓긴다
  warn: 10,          // 이 시간부터 닭이 깨고, 새벽빛이 새어 들고, 음악이 몰아친다(초)

  /* ---- 이기려면 채워야 하는 수. 대괄호 안은 굴마다 정한 수다(이끼굴, 얼음굴, 불굴, 숯굴, 자수정굴 차례) ---- */
  ore: f => [12, 15, 18, 20, 22][cave(f)] + Math.floor(deep(f) * 0.5),  // 캐야 하는 광물 수
  extraOre: 2,                                                         // 목표보다 더 묻혀 있는 광물 수
  mon: f => [15, 25, 32, 37, 41][cave(f)] + Math.floor(deep(f) * 0.8) - (f % 5 ? 0 : 5 + Math.round(f / 3.4)),   // 잡아야 하는 몬스터 수. 왕이 나오는 층에는 밤벌레와 창살거미가 없으니 그만큼 덜 잡아도 된다

  /* ---- 몬스터 떼. 닭이 울 때까지 끝없이 온다 ---- */
  pack: f => Math.min(3 + Math.floor((f - 1) / 5), 6),   // 한꺼번에 튀어나오는 수
  first: 4,                                        // 첫 떼가 나오는 때(초)
  wave: f => Math.max(8, 11 - f * 0.15),           // 다음 떼가 나올 때까지(초). 줄이면 더 몰아친다
  hush: 3.4,                                       // 다 잡으면 이만큼만 쉬고 다음 떼가 나온다(초)
  crowd: f => Math.min(4 + Math.floor((f - 1) / 5), 8),  // 한꺼번에 나와 있을 수 있는 수. 늘리면 보기 힘들어진다
  peek: 1.3,                                       // 구멍에 눈이 뜨고 나서 튀어나오기까지(초)
  monHp: f => (1.15 + (f - 1) * 0.114) * (1 + Math.max(0, f - 8) * 0.046),   // 층마다 몬스터 체력 배수. 8층부터는 더 가파르게 단단해진다. 0.046을 줄이면 깊은 층이 쉬워진다
  monAtk: f => 1 + (f - 1) * 0.062,                // 층마다 몬스터 공격 배수
  odd: f => Math.min(0.3 + (f - 3) * 0.07, 0.9),   // 한 떼에 별난 몬스터(ODD)가 하나 섞일 확률. 앞의 것이나 밤벌레, 창살거미가 아직 있으면 나오지 않는다
  boss: 5,                                         // 몇 층마다 왕(KINGS)이 나오는가

  /* ---- 광산 ---- */
  rock: 6,                                         // 바위의 단단함
  rockHp: f => 1.1 + (f - 1) * 0.03,               // 층마다 바위와 광물 단단함 배수
  cage: f => 44 + f * 7,                            // 연장을 가둔 바위의 단단함. 줄이면 금방 캐낸다
  hire: f => 40 + f * 40,                          // 지하 f층 바위에서 꺼낸 연장을 데려오는 값(냥). 꺼낸 판에는 값을 받지 않고 함께 싸운다
  join: lv => Math.max(1, Math.floor(lv) - 1),     // 꺼낸 연장이 몇 단계인가. lv는 지금 데려가는 연장들의 평균 단계다
  gild: { hp: 12, gold: 22 },                      // 방망이가 만든 무른 금의 단단함과 값(냥)
  rolls: 6,                                        // 맷돌이 한 번에 깔아뭉개는 몬스터 수
  snipBoss: 0.3,                                   // 엿가위가 왕에게 내는 상처. 다 자란 체력에서 차지하는 비율
  holy: { r: 38, burn: 0.9, gap: 0.5 },            // 대천사의 빛기둥. 반지름, 안에 든 몬스터가 gap초마다 입는 피해(공격의 몇 배)
  pact: 2,                                         // 대악마가 불을 지르려고 바치는 시간(초)
  zap: 2.4,                                        // 마법 지팡이의 번개가 한 번에 주는 피해(공격의 몇 배)
  dragon: { speed: 150, wide: 17, many: 3, ore: 3.6, mon: 2.6 },   // 용의 알에서 나온 용. 나는 빠르기, 불이 닿는 반지름, 한꺼번에 태우는 광물 수, 1초에 광물을 태우는 힘(캐기의 몇 배), 몬스터를 태우는 힘(공격의 몇 배)
  charge: 112,                                     // 기사 투구가 달려 나가는 거리
  size: { tool: 0.8, bug: 0.82 },                  // 화면에 보이는 연장과 몬스터의 크기 배수
  focus: 0.3,                                      // 스킬을 쓸 때 시간이 느려지는 길이(초)
  wait: 5,                                         // 처음 하는 사람에게 누를 곳을 가리키며 멈춰 있는 길이(초)

  /* ---- 연장통 ---- */
  deck: { size: 3, start: ['miner', 'sword', 'shield'], price: [600, 1500] },   // 데려가는 연장 수, 처음 연장통, 넷째와 다섯째 자리의 값(냥)
  maxLv: 10,
  forms: [3, 6, 10],               // 이 단계가 되면 겉모습이 바뀐다. 띠, 쇠날, 금빛 날과 상모 차례다
  grow: 0.13,                      // 1단계 오를 때마다 체력, 공격, 캐기가 13%씩 는다
  upCost: lv => 40 + lv * 20 + lv * lv * 10,   // lv단계에서 다음 단계로 올리는 값(냥). 70, 120, 190, 280, 390처럼 오른다
  firstClear: f => 20 + f * 10,    // 처음 깬 층에서 더 받는 값(냥)
  fit: lv => Math.max(1, Math.round(lv * 2.6 - 3.5)),   // 연장이 평균 lv단계일 때 알맞은 층. 다른 규칙으로 하던 저장을 옮겨 올 때 여기서 시작한다
};

/* 굴의 색. rock 바위 윗면, edge 빛 받는 모서리, face 바위 앞면, floor 바닥, shade 바닥에 진 그림자, glow 빛의 색.
   바위는 어둡게, 바닥은 밝게 두어야 연장과 몬스터가 바로 보인다. from은 그 굴이 시작되는 층이다 */
const CAVES = [
  { name: '이끼굴', from: 1,  rock: '#3b5a4c', edge: '#8aa88c', face: '#1b2f28', floor: '#d8c792', shade: '#a4956a', glow: '#fff0c4' },
  { name: '얼음굴', from: 6,  rock: '#45607a', edge: '#a3c0cf', face: '#1d2b3b', floor: '#d9dfd2', shade: '#9aa8a3', glow: '#f6fcf4' },
  { name: '불굴',   from: 11, rock: '#6e3f2c', edge: '#d08a5a', face: '#32180f', floor: '#e3bf86', shade: '#ad8653', glow: '#ffe9b8' },
  { name: '숯굴',   from: 16, rock: '#4b4a45', edge: '#a7a294', face: '#22221f', floor: '#cbc1a9', shade: '#968c76', glow: '#fff4d6' },
  { name: '자수정굴', from: 21, rock: '#61435a', edge: '#bf93ad', face: '#2d1c2a', floor: '#dcc6bd', shade: '#a58a86', glow: '#fff0e4' },
];

/* 광산 지도. 다섯 층마다 굴이 넓어진다. from은 그 크기가 나오기 시작하는 층이다.
   나란히 그려 둔 것 가운데 판마다 하나를 골라 좌우나 위아래로 뒤집어 쓴다. 한 묶음 안에서 줄과 칸 수만 같으면 마음대로 그려도 된다.
   . 빈 바닥   # 바위   1부터 5까지 연장이 서는 자리(막기, 싸우기, 캐기, 돕기 차례)   P 몬스터가 나오는 구멍
   a부터 z까지는 광물 줄기. 같은 글자끼리 같은 광물이 되고, 목표 수만큼만 채운 뒤 나머지는 바위가 된다.
   P를 하나도 그리지 않으면 연장들에게서 먼 구석에 저절로 뚫린다 */
const sheet4 = text => text.trim().split(/\n\s*\n/).flatMap(part => { const rows = part.trim().split('\n').map(r => r.trim().split(/\s+/)); return rows[0].map((_, n) => rows.map(r => r[n])); });
const MAPS = [
  { from: 1, maps: sheet4(`
P..#aa   aa#bbb   P.aa.P
...#a#   a..1.#   ..#a..
b.1.4.   P...3.   .4.1..
b..3.c   ...2.P   b.3..c
b.2..c   #4..5c   b5.2.c
dd#.5.   ed..cc   bdd#ec
dd#..P   eed##c   #d##ee

aaa#.P   #aabb#   aab#cc
#b#...   ##ab##   a#bb#c
bb.1..   P....P   .5.1..
.4..3c   ..1.3.   ..3...
..2.cc   .4.2..   d4..2e
..5#dd   cc.5dd   d....e
P..#d#   c#ee#d   P.ff.P`) },
  { from: 6, maps: sheet4(`
.b...e#   a.ee.dd   b..d..c   #e..b##
.bb.ee#   a..e.#.   b..dd.c   #e..b##
...4#..   ...4...   b#.4..c   ce.#...
..2.3..   ..2.3..   ..2.3..   c.2.3.a
d..1..a   bb.1..#   ...1..f   cc.1..a
d.5..#a   ###.5cc   .a#.5.f   ..4.5aa
d.ccff#   ff...c#   aa##ee#   ddff.#.
..cc#f#   #f...c#   a##ee##   #dd....

eeccc..   b#eee..   ...#...   ..a..cc
e.....b   bb#.#..   .ff..bb   .aa..c.
...4.bb   .b.4..#   ...4...   ...4.c.
..2.3.#   ..2.3..   .e3.2d.   ..3.2..
.a.1...   ...1...   ee.1.dd   .#.1.d#
aa5.#..   .f5...c   ..5.##d   b#..5d#
#dd..f.   aff..cc   ...c###   bb.e.d#
#dd#ff.   a##dd##   aa#ccc#   ##ee.d#`) },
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

/* 광물. hp 단단함, gold 값(냥), from 나오기 시작하는 층,
   many 처음 나오는 비율, more 한 층마다 바뀌는 비율 */
const ORES = [
  { id: 'copper',  name: '구리',       gold: 6,  hp: 28, from: 1, many: 60, more: -5 },
  { id: 'iron',    name: '철',         gold: 12, hp: 40, from: 1, many: 30, more: 1 },
  { id: 'gold',    name: '금',         gold: 24, hp: 52, from: 1, many: 6,  more: 4 },
  { id: 'diamond', name: '다이아몬드', gold: 50, hp: 72, from: 3, many: 3,  more: 2.5 },
];

/* 몬스터. 한 떼는 모두 같은 구멍에서 한꺼번에 튀어나온다.
   atk 한 번에 주는 피해, gap 때리는 간격(초), speed 걷는 속도(한 칸이 16), dig 바위를 부수는 힘(0이면 날아다닌다),
   size 몸 크기, gold 잡으면 받는 값(냥) */
const MONS = [
  { id: 'spider', name: '거미',     hp: 40,  atk: 5,  gap: 1,   speed: 26, dig: 2, size: 6, gold: 5,  from: 1, many: 60, more: -1 },
  { id: 'bat',    name: '박쥐',     hp: 27,  atk: 4,  gap: 0.9, speed: 34, dig: 0, size: 5, gold: 6,  from: 2, many: 30, more: 1 },
];

/* 별난 몬스터. 저마다 하는 짓이 다르고, 한 떼에 하나까지만 섞여 나온다. 하는 짓은 game.js의 HABIT에 적혀 있다.
   text는 처음 만날 때와 첫 화면에서 그림을 눌렀을 때 나오는 두 줄이다. 첫 줄은 하는 짓, 둘째 줄은 상대하는 법 */
const ODD = {
  /* 사슴벌레. 느리고 단단하고 세게 문다 */
  beetle:  { text: ['느리지만 단단하고 세게 문다', '공격이 센 연장으로 잡아라'], id: 'beetle',  name: '사슴벌레', hp: 130, atk: 13, gap: 1.5, speed: 15, dig: 8, size: 9, gold: 15 },
  /* 도둑개미. 문에 박힌 광물을 grab초 동안 당겨 빼서 구멍으로 달아난다. 이고 갈 때는 load배로 느리다. 놓치면 광물이 다른 바위에 도로 묻힌다 */
  ant:     { text: ['문에 박힌 광물을 빼서 달아난다', '구멍에 닿기 전에 잡으면 돌아온다'], id: 'ant',     name: '도둑개미', hp: 84,  atk: 5,  gap: 1,   speed: 36, dig: 2, size: 6, gold: 10, grab: 0.6, load: 0.56 },
  /* 폭탄벌레. 연장 곁에서 fuse초 동안 부풀다가 터진다. blast 안의 연장, 몬스터, 바위, 광물이 모두 다친다. 터지기 전에 잡으면 그냥 꺼진다 */
  fuse:    { text: ['연장 곁에서 부풀다가 터진다', '터지기 전에 잡으면 그냥 꺼진다'], id: 'fuse',    name: '폭탄벌레', hp: 74,  atk: 25, gap: 1,   speed: 23, dig: 3, size: 7, gold: 11, fuse: 1.7, blast: 31, hurt: 60, ore: 0.5 },
  /* 불나방. 스킬이 준비된 연장에게 날아가 sip초 동안 파란 불꽃을 먹는다. 먹힌 스킬은 snuff만큼 다시 기다려야 한다. 잡으면 불꽃이 돌아온다 */
  moth:    { text: ['준비된 스킬의 파란 불꽃을 먹는다', '오기 전에 쓰거나, 잡아서 되찾아라'], id: 'moth',    name: '불나방',   hp: 58,  atk: 4,  gap: 1,   speed: 38, dig: 0, size: 6, gold: 10, sip: 0.9, snuff: 0.6 },
  /* 땅강아지. 땅속으로 deep의 빠르기로 다니다가 가장 약한 연장 곁에서 솟아 문다. stay초 싸우고 다시 들어간다 */
  cricket: { text: ['땅속으로 다니다 약한 연장을 덮친다', '땅 위에 있는 동안 잡아라'], id: 'cricket', name: '땅강아지', hp: 78,  atk: 9,  gap: 1.1, speed: 24, dig: 6, size: 7, gold: 12, deep: 58, stay: 6, first: 1.7 },
  /* 무당벌레. 몬스터 뒤에 숨어 rite초마다 굿을 해서 wide 안의 몬스터 체력을 mend만큼 채운다 */
  shaman:  { text: ['뒤에 숨어 몬스터의 체력을 채운다', '무당벌레부터 잡아라'], id: 'shaman',  name: '무당벌레', hp: 66,  atk: 4,  gap: 1.2, speed: 23, dig: 3, size: 7, gold: 13, rite: 2.8, mend: 0.24, wide: 62 },
  /* 쇠똥구리. 바위를 앞세우고 온다. 바위(ball)부터 깨야 다친다. 앞이 트이면 wait초 겨누다가 roll의 빠르기로 굴려 친다 */
  roller:  { text: ['바위를 앞세우고 와서 굴려 친다', '바위를 깨야 몸이 다친다'], id: 'roller',  name: '쇠똥구리', hp: 60,  atk: 10, gap: 1.2, speed: 18, dig: 6, size: 8, gold: 14, ball: 70, wait: 1, roll: 150, smash: 1.7 },
};
/* 어느 층에 어떤 별난 몬스터가 나오는지. 층마다 정해져 있어서 덱을 맞춰 갈 수 있고, 첫 화면에도 그림으로 보인다. 표에 없는 깊은 층은 16층부터 25층까지를 되풀이한다 */
const CAST = {
  3: ['beetle'], 4: ['beetle'], 6: ['ant'], 7: ['fuse'], 8: ['moth', 'beetle'], 9: ['cricket'], 11: ['shaman'], 12: ['roller'], 13: ['ant', 'fuse'], 14: ['moth', 'shaman'],
  16: ['cricket', 'beetle'], 17: ['roller', 'moth'], 18: ['shaman', 'fuse'], 19: ['ant', 'cricket'], 21: ['roller', 'shaman'], 22: ['moth', 'fuse'], 23: ['ant', 'beetle'], 24: ['cricket', 'roller'],
};

/* 왕. boss층마다 차례로 하나씩 둘째 떼를 이끌고 나온다. 모두 잡으면 다시 왕지네부터 나온다. king이면 밀리지도 한 번에 죽지도 않는다 */
const KINGS = [
  /* 왕지네. 지나가는 자리의 바위를 부순다 */
  { text: ['지나가는 자리의 바위를 부순다', '체력이 많으니 센 스킬을 모아 써라'], id: 'centipede',  name: '왕지네',     king: true, hp: 230, atk: 12, gap: 1.7, speed: 14, dig: 14, size: 12, gold: 60 },
  /* 왕거미. every초마다 연장이 모인 곳에 거미줄을 뱉는다. 줄에 걸리면 dur초 동안 slow배로 느려진다. 줄은 누르면 찢어진다 */
  { text: ['거미줄을 뱉어 연장의 발을 묶는다', '거미줄은 누르면 찢어진다'], id: 'kingspider', name: '왕거미',     king: true, hp: 240, atk: 11, gap: 1.6, speed: 17, dig: 10, size: 12, gold: 80, web: { first: 1.6, every: 4.6, wait: 0.7, r: 25, dur: 8, most: 3, slow: 0.12 } },
  /* 왕박쥐. every초마다 굴을 가로질러 날며 gap 간격으로 불을 떨군다. 불은 dur초 타고, 닿은 연장은 0.5초마다 공격의 burn배로 데인다 */
  { text: ['굴을 가로질러 날며 불을 떨군다', '주전자와 부채의 스킬은 불을 끈다'], id: 'kingbat',    name: '왕박쥐',     king: true, hp: 215, atk: 11, gap: 1.3, speed: 38, dig: 0,  size: 11, gold: 90, rain: { first: 2.5, every: 6.5, wait: 1, fast: 165, gap: 17, dur: 4.2, burn: 0.42 } },
  /* 왕사슴벌레. 등딱지 때문에 피해를 armor배만 입는다. every초마다 wait초 겨누다가 fast의 빠르기로 들이받는다. 벽에 뿔이 박히면 stuck초 동안 등딱지가 벌어져 soft배로 다친다 */
  { text: ['등딱지가 단단하고 곧게 들이받는다', '벽에 뿔이 박히면 등딱지가 벌어진다'], id: 'kingbeetle', name: '왕사슴벌레', king: true, hp: 250, atk: 16, gap: 1.7, speed: 13, dig: 14, size: 13, gold: 100, rush: { first: 2, every: 4.5, wait: 1.1, fast: 200, stuck: 3.2, armor: 0.4, soft: 1.7, ore: 0.4 } },
  /* 왕밤벌레. 시계를 bite초씩 뜯어 먹고, bites번 먹을 때마다 gone초 숨었다가 다른 데서 솟는다. 다칠 때마다(체력의 spit만큼) 한 입씩 토해 낸다. 달아나지 않는다 */
  { text: ['시계를 뜯어 먹고 달아나지 않는다', '때리면 먹은 시간을 토해 낸다'], id: 'kinggrub',   name: '왕밤벌레',   king: true, hp: 170, atk: 0,  gap: 1,   speed: 0,  dig: 0,  size: 12, gold: 120, gulp: { first: 1.2, again: 1.9, bite: 1.3, bites: 3, gone: 1.4, spit: 0.12 } },
];

/* 밤벌레. 시간을 뜯어 먹는 몬스터다. 땅이 울리고 나서 떼로 솟아 시계를 한 입씩 뜯어 먹고, 배가 부르면 달아난다.
   누르면 가까운 연장이 덮친다. 달아나기 전에 잡으면 먹은 시간을 도로 토해 낸다. 잡은 수는 몬스터 목표에도 들어간다 */
const GRUB = {
  id: 'grub', name: '밤벌레', size: 7, dig: 0, hp: 24, gold: 8,
  from: 2,                                         // 나오기 시작하는 층(왕이 나오는 층에는 나오지 않는다)
  many: f => Math.min(2 + Math.floor(f / 5), 6),   // 한꺼번에 솟는 수
  when: f => f < 7 ? [[16, 30]] : [[14, 24], [36, 46]],   // 몇 초에서 몇 초 사이에 솟는가. 하나 더 적으면 한 번 더 솟는다
  warn: 0.9,         // 땅이 울리기 시작해서 솟기까지(초)
  first: 1.1,        // 솟아서 처음 한 입 먹기까지(초)
  again: 1.3,        // 다음 한 입까지(초)
  bite: 1,           // 한 입에 없어지는 시간(초)
  bites: 3,          // 몇 입 먹으면 배가 불러 달아나는가
  sense: 26,         // 한 입 먹은 밤벌레가 이 거리 안에 있으면 연장이 알아서 덮친다
  pounce: 2.2,       // 덮칠 때의 힘(공격과 캐기를 더한 것의 몇 배)
};

/* 창살거미. 천장에서 줄을 타고 내려와 연장 하나를 쇠창살 다리로 가둔다. 갇힌 연장은 움직이지도 스킬을 쓰지도 못한다.
   손으로 두드릴 때마다 창살이 하나씩 부러지고, 동료가 때려도 부러진다. 다 부러지면 잡은 것으로 센다 */
const JAIL = {
  id: 'jail', name: '창살거미', size: 10, dig: 0, hp: 110, gold: 20,
  from: 4,                                         // 나오기 시작하는 층(왕이 나오는 층에는 나오지 않는다)
  many: f => f < 21 ? 1 : 2,                       // 한꺼번에 내려오는 수
  when: f => f < 9 ? [[32, 42]] : [[26, 33], [48, 53]],   // 몇 초에서 몇 초 사이에 내려오는가. 하나 더 적으면 한 번 더 내려온다
  bars: f => f < 10 ? 4 : 6,                       // 창살 수. 이만큼 두드리면 다 부러진다. 짝수로 적는다
  warn: 1.5,         // 머리 위를 따라다니다가 덮치기까지(초). 그 사이에 뛰거나 숨는 스킬을 쓰면 헛짚는다
  hold: 9,           // 아무도 안 구하면 이만큼 가두었다가 돌아간다(초)
};

/* 굴마다 누르는 물건. 안 눌러도 이길 수 있지만, 몬스터가 모였을 때 누르면 크게 남는다. 하나마다 한 번씩만 쓸 수 있다.
   cave 몇 번째 굴(CAVES)에 있는가, from 나오기 시작하는 층, many 한 판에 놓이는 수, r 닿는 반지름,
   pow 몬스터에게 주는 피해(그 층 거미 체력의 몇 배. 적지 않으면 바로 잡는다), king 왕에게 주는 피해(다 자란 체력에서 차지하는 비율)
   text는 처음 볼 때 나오는 두 줄이다. 첫 줄은 누르면 되는 일, 둘째 줄은 요령 */
const THINGS = {
  /* 이끼굴. 덩굴이 끊기고 fall초 뒤에 바닥에 닿는다 */
  boulder: { text: ['누르면 떨어져 몬스터를 깔아뭉갠다', '그림자 안에 모였을 때 눌러라'], cave: 0, from: 2, many: 2, r: 21, pow: 2.6, king: 0.22, fall: 0.3, name: '매달린 바위' },
  /* 얼음굴. 구멍은 open초 뒤에 도로 언다. 그동안 들어온 몬스터도 빠진다. 나는 몬스터는 안 빠지고, 왕은 hold초 동안 허우적거린다 */
  ice:     { text: ['누르면 깨져 몬스터가 물에 빠진다', '얼음 위에 모였을 때 눌러라'], cave: 1, from: 6, many: 2, r: 22, king: 0.2, hold: 2.5, open: 2.6, name: '살얼음' },
  /* 불굴. fuse초 뒤에 터진다. 둘레의 바위는 부서지고 광물은 ore만큼 깎인다. 가까운 화약통도 잇달아 터진다 */
  keg:     { text: ['누르면 터져 몬스터와 바위를 부순다', '가까운 화약통도 잇달아 터진다'], cave: 2, from: 11, many: 3, r: 33, pow: 1.8, king: 0.16, fuse: 0.55, ore: 0.7, dig: 27, name: '화약통' },
  /* 숯굴. 둘레가 환해지고, 그 안의 몬스터는 눈이 부셔 stun초 동안 멈춘다 */
  lamp:    { text: ['누르면 캄캄한 굴이 환해진다', '눈이 부신 몬스터는 잠깐 멈춘다'], cave: 3, from: 16, many: 4, r: 56, stun: 2.6, name: '등불' },
  /* 자수정굴. 빛이 수정 셋을 한 바퀴 돌며 지나간 몬스터를 벤다. r은 빛의 굵기의 반 */
  crystal: { text: ['누르면 빛이 수정 사이로 튄다', '빛이 지나갈 자리에 모였을 때 눌러라'], cave: 4, from: 21, many: 3, r: 8, pow: 1.5, king: 0.12, name: '수정' },
};

/* 황금굴. 마지막 황금굴 뒤로 wait판 넘게 이기면, 이길 때마다 odds의 확률로 다음 판에 한 번 나온다. 온통 무른 금이고 몬스터가 없다. time초 동안 캔 만큼 번다
   hp와 gold는 금 한 칸의 체력과 값(냥), gem은 다이아몬드가 섞이는 비율과 금의 몇 배인가, cool은 스킬이 몇 배 빨리 차는가, rush는 캐기가 아닌 연장이 스킬을 쓰면 세 배로 빨리 캐는 시간(초) */
const LODE = {
  text: ['온통 금이다. 30초 동안 캔 만큼 번다', '몬스터가 없으니 스킬을 아끼지 마라'], name: '황금굴', tag: '보너스',
  wait: 4, odds: 0.34, time: 30, hp: f => 13 + f * 1.1, gold: f => Math.min(12, 5.6 + f * 0.42), gem: [0.07, 5], cool: 3, rush: 3,
  rock: '#c08a1c', edge: '#ffe28a', face: '#5c3606', floor: '#f0dca6', shade: '#b8924a', glow: '#fff6cc',
};

/* 역할마다 알아서 하는 일이 다르다. color는 몸, 카드, 스킬 효과에 똑같이 쓴다 */
const ROLES = {
  dig:   { name: '캐기',   color: '#e06c1e' },   // 광물부터 캔다
  fight: { name: '싸우기', color: '#c2233f' },   // 몬스터부터 잡는다
  guard: { name: '막기',   color: '#2f66c4' },   // 몬스터를 앞에서 막는다
  help:  { name: '돕기',   color: '#3a9430' },   // 다른 연장을 돕는다
};

/* 테마. 연장통이 이 차례로 나뉜다. 연장마다 theme에 어느 테마인지 적고, 적지 않으면 첫 테마다.
   한 테마로 TEAM만큼 데려가면 그 테마의 힘이 켜지고 광산의 노래가 바뀐다. text는 연장통에 두 줄로 나오는 힘의 설명이다 */
const TEAM = 4;
const POWER = {
  zest: { time: 2, fast: 1.3 },   // 조선: 스킬을 쓰면 이 시간(초) 동안 모두 이 배수로 빨리 걷고 캐고 때린다
  smite: 7,                       // 신성: 스킬을 쓸 때마다 내리치는 빛의 피해(데려간 연장들의 평균 공격의 몇 배)
  round: 4,                       // 판타지: 스킬을 몇 번 쓸 때마다 마지막에 쓴 것이 바로 다시 차는가
};
const THEMES = {
  joseon:  { name: '조선',   text: ['스킬을 쓰면', '모두 빨라진다'] },
  divine:  { name: '신성',   text: ['스킬을 쓸 때마다 하늘의 빛이', '가장 센 몬스터를 내리친다'] },
  fantasy: { name: '판타지', text: ['스킬을 네 번 쓸 때마다', '마지막에 쓴 스킬이 바로 다시 찬다'] },
};

/* hp 체력, atk 공격, gap 때리는 간격(초), range 닿는 거리, mine 1초에 캐는 힘, speed 걷는 속도, heal 한 번에 채워 주는 체력
   cool 스킬을 다시 쓰기까지 걸리는 시간(초), val 스킬 세기 [1단계 값, 한 단계마다 더하는 값], quick 한 단계마다 줄어드는 cool
   at 몇 층 바위에 갇혀 있는가(없으면 처음부터 함께한다). 그 층에서 꺼내 주면 연장통에서 엽전을 내고 데려올 수 있다
   big 센 몬스터부터 고른다, dodge 맞지 않고 피할 확률, rich 캔 광물 값의 배수, push 때린 몬스터를 밀어내는 힘의 배수, blow 맞은 몬스터 둘레 이만큼 안의 몬스터도 함께 맞는다
   air 바위 위로 날아다닌다, fork 붙어 있는 광물도 함께 캐는 힘(제 힘의 몇 배), aura 가까운 연장의 체력을 1초에 이만큼 채운다
   text는 눌러서 쓰는 스킬, self는 알아서 하는 일이다. 연장통과 멈춤 창에 한 줄씩 나오므로 스무 자 안쪽으로 짧게 쓴다 */
const HEROES = [
  { id: 'miner',  name: '곡괭이',   role: 'dig',   hp: 70,  atk: 4,  gap: 0.8,  range: 15, mine: 8.2, speed: 36,
    cool: 14, val: [5, 0.7],  text: v => `${v}초 동안 세 배로 빨리 캔다`, self: '가까운 광물을 알아서 캔다' },
  { id: 'bomber', name: '폭탄',     role: 'dig',   hp: 65,  atk: 5,  gap: 0.9,  range: 15, mine: 4.5, speed: 34,
    cool: 15, quick: 0.5, val: [70, 15],  text: () => '광물이 몰린 아홉 칸을 터뜨린다', self: '가까운 광물을 알아서 캔다' },
  { id: 'mole',   name: '삽',       role: 'dig',   hp: 60,  atk: 4,  gap: 0.7,  range: 15, mine: 5.6, speed: 44, at: 4,
    cool: 13, quick: 0.3, val: [2, 0], text: v => `가장 비싼 광물 ${Math.floor(v)}개를 바로 캐 온다`, self: '빨라서 먼 광물도 금방 캔다' },
  { id: 'club',   name: '방망이',   role: 'dig',   hp: 95,  atk: 7,  gap: 0.9,  range: 16, mine: 5.6, speed: 32, rich: 1.4, at: 7,
    cool: 15, val: [4, 0.34], text: v => `광물 ${Math.floor(v)}개를 무른 금으로 바꾼다`, self: '광물을 캐면 엽전을 더 번다' },
  { id: 'robot',  name: '드릴',     role: 'dig',   hp: 110, atk: 6,  gap: 1,    range: 16, mine: 8.4, speed: 20, at: 19,
    cool: 17, val: [62, 12],  text: () => '광물이 많은 한 줄을 끝까지 뚫는다', self: '가장 잘 캐지만 걸음이 느리다' },
  { id: 'sword',  name: '낫',       role: 'fight', hp: 115, atk: 11, gap: 0.65, range: 16, mine: 2.9, speed: 38,
    cool: 10, val: [36, 7],   text: () => '뛰어들어 둘레의 몬스터를 벤다', self: '몬스터를 쫓아가서 싸운다' },
  { id: 'archer', name: '새총',     role: 'fight', hp: 80,  atk: 12, gap: 0.72, range: 62, mine: 2.8, speed: 34,
    cool: 12, val: [38, 9],   text: () => '모든 몬스터에게 돌을 퍼붓는다', self: '멀리서 몬스터를 쏜다' },
  { id: 'snips',  name: '엿가위',   role: 'fight', hp: 100, atk: 16, gap: 0.85, range: 16, mine: 2.9, speed: 38, big: true, at: 3,
    cool: 11, val: [1, 0.3],  text: v => `가장 센 몬스터 ${Math.floor(v)}마리를 두 동강 낸다`, self: '센 몬스터부터 쫓아가 싸운다' },
  { id: 'mage',   name: '부채',     role: 'fight', hp: 75,  atk: 31, gap: 1.35, range: 54, mine: 2.8, speed: 30, blow: 17, at: 8,
    cool: 14, val: [3.5, 0.3], text: v => `모든 몬스터를 ${v}초 동안 얼린다`, self: '바람으로 여럿을 함께 때린다' },
  { id: 'shield', name: '솥뚜껑',   role: 'guard', hp: 210, atk: 6,  gap: 0.9,  range: 15, mine: 2.9, speed: 32,
    cool: 15, val: [5, 0.35], text: v => `${v}초 동안 몬스터를 다 끌어모은다`, self: '앞에서 몬스터를 막아 준다' },
  { id: 'hat',    name: '갓',       role: 'guard', hp: 150, atk: 8,  gap: 0.85, range: 15, mine: 2.9, speed: 34, dodge: 0.35, at: 11,
    cool: 17, val: [4, 0.3],  text: v => `몬스터가 ${v}초 동안 아무도 못 찾는다`, self: '앞에서 막고 가끔 피한다' },
  { id: 'mill',   name: '맷돌',     role: 'guard', hp: 260, atk: 14, gap: 1.2,  range: 17, mine: 2.4, speed: 23, at: 16,
    cool: 13, val: [42, 9],   text: () => '굴러가서 몬스터를 깔아뭉갠다', self: '느리지만 가장 튼튼하게 막는다' },
  { id: 'healer', name: '주전자',   role: 'help',  hp: 85,  atk: 6,  gap: 0.9,  range: 34, mine: 4.4, speed: 34, heal: 7,
    cool: 16, val: [38, 4],   text: v => `모두 ${Math.round(v)}% 회복, 쓰러진 하나를 깨운다`, self: '다친 연장의 체력을 채워 준다' },
  { id: 'broom',  name: '빗자루',   role: 'help',  hp: 90,  atk: 8,  gap: 0.8,  range: 19, mine: 4,   speed: 36, push: 2.4, at: 14,
    cool: 14, val: [18, 5],   text: () => '몬스터와 밤벌레를 다 쓸어 낸다', self: '때릴 때마다 몬스터를 밀어낸다' },
  { id: 'clock',  name: '모래시계', role: 'help',  hp: 85,  atk: 10, gap: 0.9,  range: 40, mine: 4.4, speed: 34, at: 17,
    cool: 27, val: [5.5, 0.3],   text: v => `남은 시간을 ${v}초 늘린다`, self: '멀리서 싸우고 광물도 캔다' },
  { id: 'gong',   name: '징',       role: 'help',  hp: 80,  atk: 7,  gap: 0.95, range: 38, mine: 3.4, speed: 32, at: 18,
    cool: 30, quick: 1, val: [1, 0], text: () => '다른 스킬을 모두 다시 채운다', self: '소리로 때리고 광물도 캔다' },

  /* ---- 신성 ---- */
  { id: 'angel',  theme: 'divine',  name: '대천사', role: 'guard', hp: 185, atk: 10, gap: 0.9,  range: 16, mine: 2.6, speed: 36, air: true, at: 5,
    cool: 15, val: [4, 0.3], text: v => `${v}초 동안 빛기둥 안에서는 다치지 않는다`, self: '바위를 넘어 날아와 막는다' },
  { id: 'demon',  theme: 'divine',  name: '대악마', role: 'fight', hp: 105, atk: 16, gap: 0.8,  range: 17, mine: 2.8, speed: 38, air: true, at: 10,
    cool: 13, val: [98, 21], text: (v, sec = CFG.pact) => `${sec}초를 바치고 몬스터를 모두 태운다`, self: '바위를 넘어 날아가 싸운다' },
  { id: 'trident', theme: 'divine', name: '삼지창', role: 'dig',   hp: 90,  atk: 9,  gap: 0.85, range: 18, mine: 5.6, speed: 34, fork: 0.35, at: 13,
    cool: 30, quick: 0.8, val: [50, 0], text: () => '땅을 갈라 모든 광물을 반으로 쪼갠다', self: '붙어 있는 광물도 함께 캔다' },
  { id: 'grail',  theme: 'divine',  name: '성배',   role: 'help',  hp: 95,  atk: 10, gap: 0.95, range: 38, mine: 4,   speed: 33, aura: 2.4, at: 15,
    cool: 20, quick: 0.5, val: [45, 5], text: () => '쓰러져도 한 번 일어나는 후광을 준다', self: '가까운 연장의 체력을 채워 준다' },

  /* ---- 판타지 ---- */
  { id: 'staff',  theme: 'fantasy', name: '마법 지팡이', role: 'fight', hp: 75, atk: 12, gap: 0.82, range: 56, mine: 2.8, speed: 33, at: 2,
    cool: 12, val: [5, 0.5], text: v => `번개가 몬스터 사이를 ${Math.floor(v)}번 튄다`, self: '멀리서 빛 구슬을 쏜다' },
  { id: 'egg',    theme: 'fantasy', name: '용의 알', role: 'dig',   hp: 140, atk: 8,  gap: 1,    range: 15, mine: 6.6, speed: 26, at: 9,
    cool: 18, val: [5, 0.1], text: v => `용이 깨어나 ${v}초 동안 광물을 태운다`, self: '걸음은 느리지만 튼튼하다' },
  { id: 'helm',   theme: 'fantasy', name: '기사 투구', role: 'guard', hp: 180, atk: 8,  gap: 0.95, range: 24, mine: 2.4, speed: 32, at: 6,
    cool: 14, val: [40, 8],  text: () => '창을 들고 달려 몬스터를 꿰뚫는다', self: '긴 창으로 찌르며 막는다' },
  { id: 'tome',   theme: 'fantasy', name: '마도서', role: 'help',  hp: 80,  atk: 8,  gap: 0.95, range: 40, mine: 4,   speed: 33, at: 12,
    cool: 23, quick: 0.6, val: [1, 0], text: () => '방금 쓴 스킬을 한 번 더 쓴다', self: '책장을 날려 싸우고 캐기도 한다' },
];
for (const h of HEROES) h.theme = h.theme || Object.keys(THEMES)[0];

/* ================= 끝없는 굴 =================
   문이 열리면 바로 아래층이다. 남은 시간과 체력이 아래로 이어지고, 층을 깰 때마다 카드 셋 가운데 하나를 고른다.
   여기 적지 않은 것은 위의 CFG를 그대로 쓴다. f는 지하 몇 층인지를 뜻한다. 카드의 이름과 글과 그림은 cards.js에 있다 */
const DEEP = {
  ...CFG,
  time: 60,                                             // 처음 들고 내려가는 시간(초)
  gain: f => Math.max(4, 16 - Math.floor((f - 1) / 3)), // 지하 f층의 문이 주는 시간(초). 깊어질수록 줄어들어서 언젠가는 끝난다
  lv: f => 1 + (f - 1) * 0.5,                           // 지하 f층에서 연장이 몇 단계인가. 연장통의 단계와 상관없이 모두 똑같이 시작한다
  cap: 99,                                              // 가지고 있을 수 있는 가장 많은 시간(초)
  rest: 0.5,                                            // 아래층으로 내려가며 되찾는 체력. 다 자란 체력에서 차지하는 비율
  most: 5,                                              // 데려갈 수 있는 가장 많은 연장 수
  wide: 2,                                              // 굴이 넓어지는 끝(0부터 4). 목표가 적어서 너무 넓으면 걷기만 한다
  ore: f => Math.min(6 + Math.floor((f - 1) / 2), 16),
  extraOre: 3,
  mon: f => Math.min(5 + f, 26) - (f % 5 ? 0 : 3),
  pack: f => Math.min(3 + Math.floor((f - 1) / 3), 6),
  first: 1.4,
  wave: f => Math.max(5, 7.5 - f * 0.1),
  hush: 1.4,
  crowd: f => Math.min(4 + Math.floor((f - 1) / 3), 8),
  steep: f => 1.008 ** (Math.max(0, f - 14) ** 2),      // 깊은 층에서 몬스터의 체력과 바위의 단단함에 한 번 더 곱하는 수. 아무리 좋은 조합도 언젠가는 막히게 한다(20층 1.3배, 30층 8배, 40층 220배)
  fade: f => 0.92 ** Math.max(0, f - 8),                // 깊어질수록 모래시계가 돌려주는 시간에 곱하는 수. 줄지 않으면 시계만 돌려 끝없이 버틴다
  monHp: f => 0.95 * 1.13 ** (f - 1) * DEEP.steep(f),   // 층마다 몬스터 체력이 이 배수로 는다. 1.13을 키우면 금방 막힌다
  monAtk: f => 1.08 ** (f - 1),
  rockHp: f => 1.05 ** (f - 1) * DEEP.steep(f),         // 광물과 바위의 단단함
  odd: f => Math.min(0.45 + f * 0.04, 0.9),
  wild: { 3: ['beetle', 'ant', 'fuse'], 6: ['moth', 'shaman', 'cricket'], 8: ['roller'] },   // 이 층부터 나올 수 있는 별난 몬스터. 층마다 하나, 10층부터는 둘이 섞인다
  grub: { from: 3, odds: 0.5, when: [5, 9] },           // 밤벌레 떼가 나오는 층과 확률, 솟는 때(초)
  jail: { from: 4, odds: 0.4, when: [6, 11] },          // 창살거미
};
/* 카드마다의 숫자. 1보다 작으면 줄고 1보다 크면 는다 */
const PLAY = {
  swap: 0.7,                                            // 스킬을 맞바꾼 두 연장이 기다리는 시간
  many: 0.3,                                            // 스킬을 하나 더 가질 때마다 늘어나는 기다리는 시간
  clock: 0.5,                                           // 끝없는 굴에서 모래시계가 돌려주는 시간의 배수
  pact: 1,                                              // 끝없는 굴에서 대악마가 바치는 시간(초)
  merge: 0.8,                                           // 한 몸이 될 때 올라탄 쪽의 힘에서 더해지는 몫
  twin: { hp: 0.6, atk: 0.6, mine: 0.6 },               // 둘로 나뉜 연장 하나하나의 몫
  giant: { hp: 1.9, atk: 1.6, mine: 1.4, speed: 0.66 }, bulk: 1.52,   // 거인. bulk는 몸 크기
  glass: { atk: 3, mine: 3 }, frail: 3,                 // 유리 날. frail대 맞으면 깨진다
  maw: { ore: 2, every: 1.5, wide: 9 },                 // 삼키는 문. 더 드는 광물 수, 다시 입을 벌리기까지(초), 문에서 이만큼 떨어진 몬스터까지 삼킨다
  either: 1.45,                                         // 한쪽만 채울 때 목표의 배수
  bet: { sec: 16, more: 2 },                            // 내기. 이 안에 문을 열면 시간을 more배로 받는다
  hunt: { sec: 2, most: 18 },                           // 한 마리에 얻는 시간과 한 층에서 얻을 수 있는 끝(초)
  shard: { n: 3, pow: 2.2, wide: 74, rock: 1.12 },      // 튀는 조각 수, 피해(연장들의 평균 공격의 몇 배), 닿는 거리, 광물 단단함
  chain: { pow: 0.4, rock: 1.3 },                       // 곁의 광물이 잃는 단단함의 비율
  bounty: { every: 3, mon: 1.3 },
  geode: { odds: 0.34, rock: 1.15 },
  creep: { every: 4.5, speed: 17, mine: 0.8 },           // 기어가는 광물
  haste: { sec: 1, full: 1.6 },                         // 스킬 값(초), 그래도 기다리는 시간(초)
  blood: { hp: 0.2, cool: 0.5 },
  echo: { wait: 3, cool: 1.3 },
  brew: { low: 0.9, high: 2.2, sec: 5 },
  ember: { r: 32, pow: 0.8, gap: 0.5, cool: 1.1 },
  chorus: 0.6,
  order: { good: 0.2, bad: 1.4 },                       // 차례를 지켰을 때 다음 카드에 남는 시간, 어겼을 때 그 카드가 기다리는 시간
  rooster: { at: 20, fast: 2, gain: -3 },               // 이 시간 아래로 남으면 fast배로 빨라진다
  thick: { slow: 0.5, gain: 0.5 },                      // 느린 시계. 시계의 빠르기, 문이 주는 시간의 배수
  bond: 1.3,                                            // 이어진 목숨. 체력의 배수
  phoenix: { back: 6, hp: 0.4, all: 0.7 },
  wings: { hp: 0.9, speed: 1.2 },
  trail: { step: 17, life: 7, pow: 1.9, speed: 0.92 },  // 흘린 못. 몇 걸음마다, 남아 있는 시간(초), 피해
  ghost: { odds: 0.5, life: 11, pow: 1.1 },
  brawl: { gap: 1, pow: 1.1 },
  knock: { pow: 0.45, hp: 1.12 },                       // 날아가는 몬스터가 주는 피해(제 체력의 몇 배)
  onepit: 0.75,                                         // 다음 떼까지의 시간
  duo: 20,                                              // 연장 둘을 한꺼번에 데려오는 값(초)
  feed: 2,                                              // 길들인 몬스터의 먹이값. 문이 주는 시간에서 뺀다(초)
  /* 길들인 몬스터 */
  ant: { mine: 11 }, shaman: { every: 5, heal: 0.18 }, roller: { pow: 3, every: 2.4 }, fuse: { every: 8, pow: 7, ore: 0.5, r: 32 }, moth: { every: 7, sec: 6 }, grub: { every: 10, sec: 2 }, beetle: { every: 2.6, pow: 3 }, cricket: { every: 5 },
};
