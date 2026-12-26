/* 게임 규칙. 화면을 모르고, 상태(S)는 순수 JSON이다.
   나도 적도 명령으로만 움직이고 같은 명령이면 항상 같은 결과가 나온다.
   광부 명령은 train, send, pull, 기지 명령은 build, upgrade, advance, lamp, 부대 명령은 draft, branch, march, steer, retreat이다.
   나라마다 건물을 놓는 법이 달라서, build에는 놓을 자리(x, y)도 적는다. 영국은 터가 정해져 있어 안 적어도 된다.
   부대는 병과마다 둘까지 있어서, branch에는 부대 번호(squad)를, march와 steer와 retreat에는 번호들(squads)이나 병과(kind)를 적는다.
   march의 (x, y)는 갈 곳이고 hit은 콕 집어 누른 적의 번호다. steer의 (x, y)는 조이스틱으로 민 쪽이고, 미는 동안 매번 보낸다.
   재화마다 쓸 곳이 갈린다. 철은 광부와 건물에 쓸지 부대에 쓸지, 석탄은 제철소에서 태울지 대포를 뽑을지, 금은 곡괭이와 시대를 올릴지 기병을 뽑을지 고른다. */
(function (root) {
'use strict';
const World = typeof module !== 'undefined' && module.exports ? require('./map.js') : root.World;
const { N, E, FLAT, GOLD, BASES, LOT, PLOTS, RALLY } = World;

const R = {
  version: 11,
  tps: 20,
  /* 적 기지를 부숴야 끝난다. 시간 제한은 없고, 기지는 스스로 낫지 않아서 때린 만큼 언젠가 무너진다 */
  baseHp: 12000,
  start: { iron: 100, coal: 0, gold: 0 },
  startMiners: 2,
  cost: 50,
  trainSec: 4,
  queueMax: 5,
  /* 주택이 없을 때 들일 수 있는 광부와, 주택이 한 단계 오를 때마다 느는 수 */
  cap: 5,
  room: 4,
  speed: 2.2,
  dropSec: .25,
  /* 등은 시대가 오르면 더 멀리 비춘다 */
  sight: { unit: 5.2, base: 8.2, site: 4.6, lamp: [6.4, 7, 7.6, 8.2] },
  /* load 한 번에 나르는 양, sec 캐는 시간, amt 묻힌 양. 시간 제한이 없으니 철과 석탄은 마르지 않고, 작은 금맥만 바닥난다 */
  iron: { load: 6, sec: 2, amt: 1e6 },
  coal: { load: 10, sec: 2, amt: 1e6 },
  gold: { load: 20, sec: 3, amt: 360, hill: 1e6 },
  /* 제철소는 철 burn에 석탄 하나를 태워 철을 boost배로 만든다. 탄광에 둘을 두면 여섯이 캐는 철을 겨우 대고, 대포를 뽑으려면 더 보내야 한다 */
  boost: 2,
  burn: 3,
  /* 건물의 단계별 값과 짓는 시간. home 노동자 주택, hall 모병소, mill 제철소, shop 총포 공방.
     제철소는 석탄이, 총포 공방은 금이 조금 들어서 그것을 찾은 다음에야 지을 수 있다 */
  build: {
    home: { sec: 8, cost: [{ iron: 100 }, { iron: 250 }, { iron: 500 }] },
    hall: { sec: 10, cost: [{ iron: 150 }] },
    mill: { sec: 10, cost: [{ iron: 200, coal: 20 }] },
    shop: { sec: 12, cost: [{ iron: 250, gold: 40 }] }
  },
  /* 건물의 체력. 조용한 지 calm초가 지나면 1초에 mend씩 저절로 고쳐진다. 기지에서 fold 안에 있으면 콕 집어 치라고 해야 맞고, 그보다 멀리 나가 있으면
     지나던 적도 친다. 앞에 지을수록 쓸모가 크지만 지켜야 한다. snap은 못 짓는 데를 눌렀을 때 옆으로 비켜 놓아 주는 거리다 */
  site: { hp: 1400, mend: 10, calm: 8, fold: 10, snap: 3 },
  /* 나라. lay는 건물을 놓는 법이다. plot은 닦아 둔 터에만, chain은 기지나 다 지은 건물에서 span 안에, rail은 제 철길에서 span 안에, free는 가 본 데면 어디든 짓는다.
     나머지는 곱하는 값이라 안 적으면 1이다. time 짓는 시간, price 건물값, dig 자리 다지는 시간, step 걸음, bore 대포의 위력, fill 빈자리를 채우는 값, muster 부대를 뽑고 채우는 시간.
     own은 그 나라에만 있는 갈래다. 2차 대전 때 첫 줄기에서 갈라진다. 숫자보다 싸우는 법이 다르다 */
  nations: {
    /* 보병 전차. 느린 대신 두껍다 */
    uk: { lay: 'plot', time: .6, own: { kind: 'gun', line: [null, null,
      { hp: 415, dmg: 36, skin: .34, near: 4.6, range: 6.4, sight: 6.8, aim: .9, load: 2.6, speed: 1.5, back: 2, hurt: 1, roam: true, shell: .2, crush: true },
      { hp: 520, dmg: 44, near: 5.8, range: 8, sight: 8.2, load: 2.1, speed: 1.9, back: 2.4 }] } },
    /* 레지스탕스. 숲가에 숨어 다니며 기지와 건물을 폭파한다. 맞붙어 싸우면 돌격병에게 진다 */
    fr: { lay: 'chain', span: 9, dig: .5, step: .92, own: { kind: 'rifle', line: [null, null,
      { hp: 115, dmg: 9, wall: 1.25, near: 4.8, range: 5.8, sight: 8.8, clip: 8, gap: .18, load: 2.2, speed: 2.5, back: 3.1, hurt: 1, roam: true, hide: true },
      { hp: 150, dmg: 11, near: 5.6, range: 7.2, sight: 9.8, clip: 10, speed: 2.8, back: 3.3 }] } },
    /* 대전차병. 전차와 장갑차를 잡지만 보병에게는 진다 */
    de: { lay: 'rail', span: 4.2, bore: 1.15, fill: 1.5, own: { kind: 'rifle', line: [null, null,
      { hp: 170, dmg: 60, wall: .4, near: 6, range: 7.4, sight: 7.8, aim: .8, load: 3, set: .8, hurt: 1.2, edge: { gun: 3.4, horse: 2.2, rifle: .3 } },
      { hp: 205, dmg: 88, near: 7.8, range: 9.6, sight: 9.8, load: 3.6 }] } },
    /* 폭격기. 날아가서 기지와 건물과 참호를 때린다. 하늘에 뜬 것은 못 친다 */
    us: { lay: 'free', muster: .6, price: 1.3, time: 1.3, own: { kind: 'horse', line: [null, null,
      { hp: 195, dmg: 24, wall: 2.6, edge: { gun: 1.3, miner: 1 }, skin: .8, near: 2.4, range: 3.4, sight: 8.8, clip: 4, gap: .3, load: 7, speed: 2.8, back: 3.4, shell: .5, fly: true, crush: true },
      { hp: 270, dmg: 32, near: 3, range: 4, sight: 9.8, clip: 5, load: 6.4, speed: 3.6, back: 4.2 }] } }
  },
  /* 곡괭이 강화 값. 한 단계마다 한 번에 캐는 양이 처음 양의 절반씩 는다 */
  up: [{ gold: 80 }, { gold: 160 }, { gold: 320 }],
  /* 시대를 올리는 값과 걸리는 시간. 0 가스등 시대, 1 1차 대전, 2 2차 대전, 3 현대 */
  era: { sec: 12, cost: [{ iron: 300, gold: 100 }, { iron: 600, gold: 150 }, { iron: 1100, gold: 220 }] },
  /* 광부는 총 든 적이 fear 안에 들어오면 달아나고, 그 일터에는 alarm초 동안 안 간다 */
  miner: { hp: 50, fear: 5, alarm: 25 },
  /* 가스등. 시대가 오르면 탐조등, 레이더, CCTV가 된다. 점등원이 기지에서 걸어 나가 켜면 그 둘레가 내내 보인다. 총에 맞으면 부서지고, max개를 넘기면 먼저 켠 것부터 치운다 */
  lamp: { cost: { coal: 20 }, max: 4, sec: 1, hp: 150, speed: 3 },
  /* 의무병은 from 시대부터 소총 부대에 한 명 있다. 쏘지 않고, 부대가 서 있으면 다친 사람을 1초에 heal씩 낫게 한다 */
  aid: { from: 1, heal: 12 },
  /* from 시대부터 부대를 조용히 sec초 세워 두면 자리를 잡는다. 보병은 참호를 파서 guard배로 덜 다치고, 포병은 포좌를 다져 reach배로 멀리 쏘고,
     기병은 망을 봐서 watch배로 멀리 본다. 시대마다 값이 다르고, 움직이면 처음부터 다시다. 버튼은 없다. 세워 둘지 움직일지가 고르는 일이다 */
  dig: { from: 1, sec: 6, guard: [1, .65, .6, .55], reach: [1, 1.15, 1.2, 1.25], watch: [1, 1.4, 1.5, 1.6] },
  /* 시대가 올라야 열리는 것. 주택과 곡괭이를 몇 단계째 올리려면 어느 시대여야 하는가 */
  need: { home: [0, 0, 1], up: [0, 1, 2] },
  /* 병과의 능력. 병과마다 갈래(lines)가 있고 갈래마다 시대 순서로 적되, 앞 시대에서 달라진 것만 적는다. null이면 아직 없는 갈래다.
     첫 갈래는 누구나 쓰고, 나머지는 로비에서 연 사람만 고를 수 있다. 숫자보다 싸우는 법이 달라야 한다.
     적이 near 안에 들어오면 멈춰 서서 range 안을 쏜다. 멈춘 지 set초면 첫 발이 나가고, 걷는 동안에는 쏘지 못하고 hurt배로 아프게 맞는다.
     그다음부터는 aim초 겨누고, clip발을 gap초마다 쏘고, load초 동안 다시 잰다. roam이면 걸으면서도 쏜다. shell은 포탄이 날아가는 시간이다.
     wall은 기지를 때릴 때, skin은 총알을 맞을 때, edge는 그 병과(miner는 광부)를 때릴 때 곱하는 값이다.
     steady는 오래 서 있으면 재는 시간이 줄고, hide는 숲가에 서면 안 보이고, least 안쪽은 너무 가까워 못 쏜다.
     melee는 달려들어 베고 멀리서 달려온 첫 칼이 charge배로 아프다. raid는 광부부터 노리고, fly는 물과 숲을 넘고 포탄에 안 맞는다.
     fat은 몸이 넓어 바위와 나무 곁을 피해 다니고, crush는 참호를 깔아뭉개서 참호 속 보병도 제대로 다친다 */
  /* 병과마다 둘 수 있는 부대의 수 */
  corps: 2,
  arms: {
    rifle: {
      root: { men: 6, sec: 10, fillSec: 1.5, wall: .5, skin: 1, aim: .7, clip: 1, gap: 0, set: .4, speed: 2, back: 2.6, hurt: 1.5, edge: { horse: 1.5 } },
      cost: [{ iron: 120 }, { iron: 180 }, { iron: 300 }, { iron: 450 }], refill: [{ iron: 15 }, { iron: 25 }, { iron: 40 }, { iron: 60 }],
      lines: [
        [{ hp: 120, dmg: 25, near: 4.4, range: 6.2, sight: 6.6, load: 2.2, steady: .6 }, { hp: 145, dmg: 9, wall: .4, near: 3.6, range: 5.2, clip: 8, gap: .22, load: 2, hurt: 1, roam: true, steady: 0 }, { hp: 165, dmg: 10, near: 4.2, range: 5.8, clip: 10, gap: .2 }, { hp: 195, dmg: 12, near: 5.4, range: 7.2, sight: 8, speed: 2.2, back: 2.8 }],
        [{ hp: 95, dmg: 24, near: 5.8, range: 7.6, sight: 8, load: 2.6, speed: 2.2, hide: true }, { hp: 105, dmg: 48, wall: .25, near: 7.2, range: 9, sight: 9.4, aim: 1, load: 3.4, set: .8 }, { hp: 120, dmg: 62, near: 7.8, range: 9.8, sight: 10 }, { hp: 145, dmg: 84, near: 8.6, range: 11, sight: 11 }],
        [null, { hp: 135, dmg: 6, wall: .3, near: 5.4, range: 7, sight: 7.4, aim: .9, clip: 20, gap: .12, load: 3.4, set: 1.6, speed: 1.8 }, { hp: 150, dmg: 8 }, { hp: 180, dmg: 11, near: 6, range: 7.8, sight: 8.2, set: .9 }]
      ]
    },
    gun: {
      root: { men: 3, sec: 14, fillSec: 3.4, wall: 3, skin: 1, aim: 1.2, clip: 1, gap: 0, hurt: 1.5, edge: { rifle: 1.25 }, fat: true },
      cost: [{ iron: 200, coal: 100 }, { iron: 300, coal: 120 }, { iron: 600, coal: 160 }, { iron: 900, coal: 200 }], refill: [{ iron: 40, coal: 20 }, { iron: 60, coal: 25 }, { iron: 120, coal: 35 }, { iron: 180, coal: 40 }],
      lines: [
        [{ hp: 120, dmg: 28, near: 7, range: 8.4, sight: 8.4, load: 4.2, set: 1, speed: 1.6, back: 2, shell: .55 }, { hp: 225, dmg: 31, skin: .5, near: 4.6, range: 6.4, sight: 6.6, aim: .9, load: 2.9, hurt: 1, roam: true, shell: .2, crush: true }, { hp: 285, dmg: 40, near: 5.6, range: 7.4, sight: 7.4, load: 2.4, speed: 2.2, back: 2.8 }, { hp: 345, dmg: 47, near: 6.6, range: 9, sight: 9, load: 1.9, speed: 2.5, back: 3 }],
        [{ hp: 100, dmg: 31, wall: 5.6, near: 8.4, range: 9.8, sight: 9.8, load: 6, set: 2.2, least: 3, speed: 1.3, back: 1.7, shell: .9 }, { hp: 125, dmg: 39, near: 9, range: 10.6, sight: 10.6, load: 4.8 }, { hp: 200, dmg: 49, skin: .8, near: 9.6, range: 11.2, sight: 11.2, load: 4.2, set: 1.4, speed: 2, back: 2.6 }, { hp: 240, dmg: 33, near: 10, range: 12, sight: 12, clip: 6, gap: .24, load: 9, speed: 2.5, back: 3 }],
        [null, { hp: 215, dmg: 12, wall: .7, near: 6.4, range: 8.2, sight: 8.4, aim: .4, clip: 8, gap: .18, load: 2.2, set: .5, speed: 1.8, back: 2.4, edge: { horse: 3.8, rifle: .6 } }, { hp: 245, dmg: 11.5, skin: .6, edge: { horse: 3, rifle: .65 }, hurt: 1, roam: true, speed: 2.3, back: 2.9 }, { hp: 305, dmg: 16, near: 6.8, range: 9, sight: 9, speed: 2.6, back: 3.1 }]
      ]
    },
    horse: {
      root: { men: 4, sec: 12, fillSec: 2.3, wall: .3, skin: 1, aim: .3, clip: 1, gap: 0, hurt: 1, roam: true, edge: { gun: 1.7, rifle: .55, miner: 1.5 } },
      cost: [{ iron: 150, gold: 30 }, { iron: 240, gold: 40 }, { iron: 420, gold: 60 }, { iron: 700, gold: 80 }], refill: [{ iron: 30, gold: 5 }, { iron: 45, gold: 10 }, { iron: 80, gold: 10 }, { iron: 130, gold: 15 }],
      lines: [
        [{ hp: 170, dmg: 22, skin: .85, edge: { gun: 2.4, rifle: .55, miner: 1.5 }, melee: true, charge: 2, near: 3.8, range: 4.6, sight: 6.6, gap: 1.1, speed: 3, back: 3.6 }, { hp: 225, dmg: 6, edge: { gun: 1.7, rifle: .55, miner: 1.5 }, melee: false, fat: true, skin: .7, near: 3.8, range: 5.4, sight: 7, clip: 12, gap: .16, load: 2, speed: 2.8, back: 3.4 }, { hp: 285, dmg: 8, near: 4.4, range: 6, sight: 7.4 }, { hp: 360, dmg: 11, near: 5.4, range: 7.2, sight: 8.4, speed: 3, back: 3.6 }],
        [{ hp: 130, dmg: 19.5, edge: { gun: 2.4, rifle: .55, miner: 2 }, melee: true, charge: 1.5, near: 3.8, range: 5, sight: 7.4, gap: .9, speed: 3.8, back: 4.4, raid: true }, { hp: 165, dmg: 5, edge: { gun: 1.7, rifle: .55, miner: 2 }, melee: false, fat: true, near: 3.4, range: 5, sight: 7.6, clip: 10, gap: .16, load: 1.8, speed: 3.9 }, { hp: 210, dmg: 7.5, near: 3.8, range: 5.6, speed: 4 }, { hp: 270, dmg: 10, near: 4.8, range: 6.8, sight: 9, speed: 4.2, back: 4.6 }],
        [null, { hp: 160, dmg: 6, skin: .75, near: 3.4, range: 4.8, sight: 9, clip: 14, gap: .1, load: 2.6, speed: 4, back: 4.6, fly: true }, { hp: 200, dmg: 8, speed: 4.6, back: 5 }, { hp: 280, dmg: 10.5, near: 4.8, range: 6.6, sight: 9.6, speed: 4 }]
      ]
    },
    bandit: { lines: [[{ hp: 80, dmg: 16, wall: 0, skin: 1, near: 4.4, range: 6.2, sight: 6.6, aim: .7, clip: 1, gap: 0, load: 2.2, set: .4, speed: 2, back: 2.6, hurt: 1.5 }]] },
    loco: { lines: [[{ hp: 900, dmg: 7, wall: 0, skin: .8, near: 6.2, range: 6.8, sight: 7, aim: .9, clip: 6, gap: .16, load: 2.6, speed: 0, back: 0, hurt: 1, roam: true }]] }
  },
  /* 숲가에 숨은 사람이 보이는 거리 */
  veil: 3.2,
  /* 도적의 장갑열차. first초에 처음 들어오고, 부서지면 gap초 뒤 반대쪽 역으로 다시 온다. 부순 쪽은 다친 병사가 다 낫고, boon초 동안 탄약이 넉넉해 두 배로 빨리 쏜다.
     본진에서 멀리 떨어진 양옆에 서서, 부대를 옆으로 보낼 까닭이 된다 */
  loco: { first: 225, gap: 80, boon: 90, cars: 3, span: 2.5, from: 15, speed: 2.4 },
  /* 포탄이 터지는 넓이. core 안은 다 맞고, 그 바깥은 rim배만 맞는다 */
  blast: { r: 1.25, core: .45, rim: .6 },
  /* 적은 쉬운 상대다. 광부도 부대도 우리보다 적고, 건물도 시대도 느지막이 올린다. plan은 [몇 초에, 무엇을] 짓는가 */
  ai: {
    gap: 26, cap: 9, coalAt: 90, goldAt: 210, sendGap: 45, goldMen: 3, upAt: 360, upGap: 90,
    plan: [[70, 'home'], [105, 'hall'], [160, 'mill'], [240, 'home'], [290, 'shop'], [420, 'home']],
    era: [350, 480, 590], men: { rifle: 5, gun: 2, horse: 2 }, draftAt: { rifle: 120, gun: 400, horse: 320 }, redraft: 32, stay: 26, raidAt: 190, prey: 2, siegeAt: 440, bite: 2500, tire: 45, locoAt: 370, behind: 2,
    /* 등을 세우는 자리와 때. 제 쪽 다리 앞, 가운데 금광, 양옆 큰길이다. 부서지면 lampRest초 뒤에 다시 세운다 */
    lampAt: 200, lampGap: 50, lampRest: 120, lamps: [[43.4, 31.8], [36.4, 36.6], [57.4, 22.4]]
  }
};
/* 값에 k를 곱하고 5로 끊는다 */
const bill = (cost, k) => Object.fromEntries(Object.entries(cost).map(([r, n]) => [r, Math.round(n * k / 5) * 5]));
/* ARMY[나라][병과][갈래][시대]. ARMS는 잣대로 삼는 영국 것이다. 넷째 갈래(3)는 그 나라에만 있다 */
const KINDS = ['rifle', 'gun', 'horse'], OWN = 3, ARMY = {};
for (const [nation, { step = 1, bore = 1, fill = 1, own }] of Object.entries(R.nations)) {
  ARMY[nation] = {};
  for (const k of Object.keys(R.arms)) {
    const { root, cost = [], refill = [], lines } = R.arms[k], ours = KINDS.includes(k);
    ARMY[nation][k] = (own.kind === k ? [...lines, own.line] : lines).map(line => {
      let a = root;
      return line.map((v, era) => {
        if (!v) return null;
        a = Object.assign({}, a, v, { cost: cost[era], refill: refill[era] });
        return ours ? Object.assign({}, a, { speed: a.speed * step, back: a.back * step, dmg: a.dmg * (k === 'gun' ? bore : 1), refill: bill(a.refill, fill) }) : a;
      });
    });
  }
}
const ARMS = ARMY.uk;
const each = f => Object.fromEntries(KINDS.map(k => [k, f(k)]));
/* 부대가 모이는 자리의 이름. 그 병과의 둘째 부대 것에는 1을 붙인다 */
const CAMPS = KINDS.flatMap(k => [k, k + 1]), kindOf = key => key.replace('1', '');
/* 그 나라가 곱하는 값 */
const trait = (t, k) => R.nations[t.nation][k] || 1;

const DT = 1 / R.tps, DOCK_R = [2.15, 1.3], PIER = [1.85, 1.1];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/* 비스듬히 내려다보므로 둥근 시야와 사거리가 화면에서는 납작하다 */
const reach = (dx, dy) => Math.hypot(dx, dy / FLAT), far = (a, b) => reach(a.x - b.x, a.y - b.y);
const IRON = o => o.k === 'iron', COAL = o => o.k === 'coal', isGold = o => o.k === 'gold';

/* map은 광물 배치 번호, open은 편마다 병과별로 고를 수 있는 갈래, nations는 편마다 어느 나라인가 */
function newGame(map = 0, open = [], nations = []) {
  const { sites, camps } = World.plan(map), half = (sites.length - 1) / 2;
  /* 첫 열차는 우리 큰 금맥의 반대쪽으로 들어온다. 그래야 양옆을 다 쓰게 된다 */
  const S = { v: R.version, map, loco: { side: World.LAYOUTS[map][3] === 'fw' ? 1 : 0, due: R.loco.first * R.tps }, tick: 0, over: -1, nextId: 1, aiAt: R.ai.gap * R.tps, teams: [], lots: [], ores: [], units: [], lamps: [], squads: [], men: [], shells: [] };
  for (const [team, { x, y }] of BASES.entries()) {
    const nation = nations[team] || 'uk', site = Object.fromEntries(BUILDS.map(b => [b, bare(team, nation, b)])), zeros = () => sites.map(() => 0);
    const t = { nation, base: { x, y }, camp: Object.fromEntries(CAMPS.map(k => [k, Object.assign({}, RALLY[team][k])])), have: Object.assign({}, R.start), got: { iron: 0, coal: 0, gold: 0 }, lost: 0, lvl: 0, era: 0, study: -1, site, lit: false, queue: 0, prog: 0, trained: 0, hp: R.baseHp, hit: 0, drill: each(() => -1), rest: each(() => 0), line: each(() => 0), open: each(k => ((open[team] || {})[k] || [0, OWN]).filter(l => l !== OWN || R.nations[nation].own.kind === k)), boon: 0, marched: 0, alarm: zeros(), manned: zeros(), seen: new Array(N * N).fill(0) };
    see(t, t.base, R.sight.base);
    S.teams.push(t);
  }
  S.lots = taken(S); World.use(map, S.lots);
  /* 광물이 어디 있는지는 처음부터 다 안다. manned는 사람을 보낸 적이 있는 광물이다. side는 어느 편 땅에 있는가. 철은 자기 편만 캐고, 석탄과 금은 먼저 자리를 잡는 쪽이 캔다 */
  sites.forEach((p, i) => {
    const side = p.big ? -1 : i < half ? 0 : 1, { x, y, r } = p, slots = [], amt = p.big ? R.gold.hill : R[p.k].amt;
    const put = (team, deg, rx, ry) => { for (const d of deg) { const a = d * Math.PI / 180; slots.push({ x: x + Math.cos(a) * rx, y: y + Math.sin(a) * ry, team, by: 0 }); } };
    if (p.big) for (const team of [0, 1]) put(team, [74, 106, 42, 138, 14, 166].map(d => team ? d + 180 : d), 2.9, 1.6);
    else if (p.k === 'coal') put(-1, [74, 106, 42, 138].map(d => side ? d + 180 : d), 2.3, 1.45);
    else if (p.k === 'gold') put(-1, [35, 145].map(d => side ? d + 180 : d), .95, .8);
    else { const b = BASES[side], a = Math.atan2(b.y - y, b.x - x) * 180 / Math.PI; put(side, [a - 35.5, a + 35.5], .86, .8); }
    S.ores.push({ id: i, k: p.k, x, y, r, side, big: !!p.big, amt, max: amt, slots });
  });
  for (const team of [0, 1]) for (let i = 0; i < R.startMiners; i++) spawn(S, team);
  for (const c of camps) { const q = squad(S, 2, 'bandit', c, c.ore); c.men.forEach((p, i) => enlist(S, q, i, p)); }
  return S;
}

/* ---------- 안개 ---------- */
/* 한 번이라도 본 칸은 seen에 남는다. 지금 보이는지는 사람과 지은 건물과 켜 둔 등의 자리로 그때그때 잰다 */
function see(t, p, r) {
  const h = r * FLAT;
  for (let y = Math.max(0, Math.ceil(p.y - h)); y <= Math.min(E, p.y + h); y++) {
    const w = Math.sqrt(Math.max(0, r * r - (y - p.y) * (y - p.y) / FLAT / FLAT));
    for (let x = Math.max(0, Math.ceil(p.x - w)); x <= Math.min(E, p.x + w); x++) t.seen[y * N + x] = 1;
  }
}
const seen = (S, team, p) => !!S.teams[team].seen[World.cell(p.x, p.y)];
const eyes = (S, team) => {
  const ours = e => e.team === team, eye = (r, id) => e => ({ id: id ? e.id : 0, x: e.x, y: e.y, r: typeof r === 'number' ? r : r(e) }), t = S.teams[team];
  return [eye(R.sight.base)(t.base)].concat(BUILDS.map(b => t.site[b]).filter(s => s.lvl).map(eye(R.sight.site)), S.lamps.filter(l => ours(l) && l.on).map(eye(R.sight.lamp[t.era])), S.units.filter(ours).map(eye(R.sight.unit, true)), S.squads.filter(ours).map(eye(q => gaze(S, q), true)));
};

/* ---------- 값과 건물 ---------- */
/* 모자란 재화가 있으면 그 이름, 다 있으면 undefined */
const lacks = (t, cost) => Object.keys(cost).find(k => t.have[k] < cost[k]);
const pay = (t, cost) => { for (const k of Object.keys(cost)) t.have[k] -= cost[k]; };
const LACK = { iron: 'poor', coal: 'noCoal', gold: 'noGold' };
const cap = t => R.cap + R.room * t.site.home.lvl;
/* 다음 단계를 올리려면 와 있어야 하는 시대. 이미 와 있으면 0 */
const early = (t, what) => { const lvl = what === 'up' ? t.lvl : t.site[what].lvl, e = (R.need[what] || [])[lvl] || 0; return e > t.era ? e : 0; };
/* 그 병과를 뽑는 건물 */
const FROM = { rifle: 'hall', horse: 'hall', gun: 'shop' };
/* 곡괭이가 좋아지면 한 짐이 커지는 만큼 석탄도 더 든다 */
const fuel = t => R.iron.load * (1 + t.lvl / 2) / R.burn, burning = t => t.site.mill.lvl > 0 && t.have.coal >= fuel(t);
/* 다음 단계의 값. 다 올렸으면 undefined */
const price = (t, b) => { const c = R.build[b].cost[t.site[b].lvl]; return c && bill(c, trait(t, 'price')); };
/* 짓는 사람이 서고 부대가 나오는 자리. 건물에 가려지지 않게 앞쪽 왼편이다 */
const porch = (t, b) => ({ x: t.site[b].x - 1.25, y: t.site[b].y + .75 });
/* 새 일을 하러 간다. 짐을 들고 있으면 그것부터 내려놓는다 */
function start(S, u, st) {
  if (u.st === 'back' || u.st === 'drop') return;
  u.hid = 0; turn(u, u.load ? 'back' : st);
  if (u.load) stow(S, u);
}
/* 광부 하나를 짓는 데 붙인다 */
function hire(S, team, b) {
  const u = nearest(S, myUnits(S, team).filter(v => !v.job && !v.hid && v.st !== 'run'), porch(S.teams[team], b));
  if (!u) return;
  release(S, u); u.not = -1; u.job = b; S.teams[team].site[b].by = u.id;
  start(S, u, 'job');
}

/* ---------- 건물 자리 ---------- */
/* 적과 총알이 건물을 부를 때 쓰는 번호. 기지가 -1이고 그다음은 BUILDS 차례다 */
const BUILDS = Object.keys(R.build), wall = b => -2 - BUILDS.indexOf(b), walled = id => BUILDS[-2 - id];
/* 비어 있는 건물. 영국은 짓기 전에도 터가 있고, 다른 나라는 놓을 때 자리가 정해진다 */
function bare(team, nation, b) {
  const p = R.nations[nation].lay === 'plot' ? PLOTS[team].find(v => v.b === b) : { x: null, y: null };
  return { lvl: 0, up: -1, by: 0, hp: 0, hit: 0, x: p.x, y: p.y };
}
const stands = s => s.lvl > 0 || s.up >= 0;
/* 양쪽 건물이 차지한 땅. 영국의 터는 비어 있어도 말뚝을 박아 두었으니 돌아간다 */
const taken = S => S.teams.flatMap((t, team) => BUILDS.filter(b => t.site[b].x !== null).map(b => ({ team, b, x: t.site[b].x, y: t.site[b].y, r: LOT })));
/* 건물이 기지에서 멀리 나가 있는가 */
const afield = (t, s) => dist(s, t.base) > R.site.fold;
/* 지금 새 건물을 놓을 수 있는 칸. 가 본 땅이어야 하고, 다른 건물과는 탈것이 지나갈 만큼 떨어져야 하고, 적이 보이는 데는 안 된다 */
function lots(S, team) {
  const t = S.teams[team], { lay, span } = R.nations[t.nation], own = [t.base].concat(BUILDS.map(b => t.site[b]).filter(s => s.lvl)), near = (p, q, a, b) => Math.hypot((p.x - q.x) / a, (p.y - q.y) / b) < 1;
  if (lay === 'plot') return BUILDS.map(b => t.site[b]).filter(s => !stands(s)).map(s => ({ x: s.x, y: s.y }));
  const watch = eyes(S, team), foes = S.squads.filter(q => q.team !== team && watch.some(e => far(q, e) < e.r));
  return World.plan(S.map).vacant.filter(c => t.seen[c] && (lay !== 'rail' || World.railD[team][c] < span)).map(c => ({ x: c % N, y: (c - c % N) / N }))
    .filter(p => (lay !== 'chain' || own.some(o => far(o, p) < span)) && !S.lots.some(l => near(p, l, 4.7, 2.9)) && !S.lamps.some(l => near(p, l, 2.5, 1.7)) && !foes.some(q => far(q, p) < 7));
}
/* 누른 데서 가장 가까운, 지을 수 있는 자리. 너무 멀면 없는 것으로 친다. list는 이미 구해 둔 자리들이다 */
function settle(S, team, c, list = lots(S, team)) {
  const best = list.reduce((a, p) => !a || dist(p, c) < dist(a, c) ? p : a, null);
  return best && dist(best, c) < R.site.snap ? best : null;
}
/* 건물이 서거나 사라져 길이 달라졌다. 새 건물(lot)이 덮은 자리에 있던 부대는 비켜 서고, 그리로 가던 부대는 그 앞까지만 간다 */
function relot(S, lot) {
  S.lots = taken(S); World.use(S.map, S.lots);
  for (const u of S.units) u.way = null;
  const on = p => Math.hypot((p.x - lot.x) / (LOT[0] + .8), (p.y - lot.y) / (LOT[1] + .7)) < 1;
  for (const q of S.squads) {
    q.way = null;
    if (!lot || q.team > 1 || arm(S, q).fly) continue;
    if (dist(q, lot) < 6) q.row = null;
    if (q.to) { if (on(q.to)) { const p = front(S, q, q.to, arm(S, q).fat); q.to = { x: p.x, y: p.y }; } } else if (on(q)) depart(S, q, 'move', front(S, q, q, arm(S, q).fat));
  }
  if (lot) S.teams.forEach((t, team) => { for (const key of CAMPS) if (on(t.camp[key])) gather(S, team, key); });
}
/* 부대가 모이고, 물러나고, 빈자리를 채우는 곳. 영국은 큰길 어귀로 늘 같고, 다른 나라는 그 부대를 뽑는 건물 앞이다. 그래서 앞에 지을수록 싸우던 부대가 빨리 돌아온다 */
function gather(S, team, key) {
  const t = S.teams[team], kind = kindOf(key), s = t.site[FROM[kind]], fat = kind !== 'rifle', home = RALLY[team][key];
  if (R.nations[t.nation].lay === 'plot') return;
  if (!s.lvl) { t.camp[key] = front(S, t.base, home, fat); return; }
  const walls = solids(S), door = porch(t, FROM[kind]), f = World.flow(World.cell(door.x, door.y)), up = team ? 1 : -1, slots = S.ores.flatMap(o => o.slots);
  let best = null, low = 1e9;
  for (const r of [2.9, 3.6, 4.3, 5, 5.8, 6.6]) for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, p = { x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r * .85 }, c = World.cell(p.x, p.y);
    if (!World.open[c] || (fat && World.snug[c]) || f[c] > 200 || World.offTrack(p.x, p.y) < 1.8 || walls.some(w => Math.hypot((p.x - w.x) / (w.r[0] + 1), (p.y - w.y) / (w.r[1] + .8)) < 1) || slots.some(v => dist(v, p) < 1.5)) continue;
    /* 적 쪽으로 난 자리를 좋아하고, 다른 부대가 모이는 데는 피한다 */
    const v = r - (p.y - s.y) * up * .5 + CAMPS.reduce((n, o) => o !== key && t.site[FROM[kindOf(o)]].lvl ? n + Math.max(0, 3.2 - dist(p, t.camp[o])) * 3 : n, 0);
    if (v < low) { low = v; best = p; }
  }
  t.camp[key] = best || front(S, s, s, fat);
}
/* 건물이 무너진다. 거기서 하던 일은 멈추고 값을 돌려받는다. 다시 지으려면 처음부터다 */
function raze(S, team, b, ev, from) {
  const t = S.teams[team], { x, y } = t.site[b], refund = cost => { for (const k of Object.keys(cost)) t.have[k] += cost[k]; };
  for (const u of S.units) if (u.team === team) {
    if (u.job === b) { release(S, u); if (u.st === 'job' || u.st === 'raise') turn(u, 'idle'); }
    if (b === 'home' && u.den) { u.den = u.hid = 0; if (u.st === 'hide' || u.st === 'run') { turn(u, 'run'); u.dock = dock(t.base, u); } }
    if (b === 'mill' && u.st === 'back' && dist(u.dock, { x, y }) < 3) { u.dock = dock(t.base, u); u.way = null; }
  }
  for (const kind of KINDS) if (FROM[kind] === b && t.drill[kind] >= 0) { t.drill[kind] = -1; refund(ARMY[t.nation][kind][t.line[kind]][t.era].cost); }
  if (b === 'shop' && t.study >= 0) { t.study = -1; refund(R.era.cost[t.era]); }
  t.site[b] = bare(team, t.nation, b);
  for (const q of S.squads) if (q.team !== team && q.prey === wall(b)) q.prey = 0;
  relot(S, null);
  for (const key of CAMPS) if (FROM[kindOf(key)] === b) gather(S, team, key);
  ev.push({ k: 'razed', team, b, x, y, by: from });
}
/* 기지와 건물 s 가운데 u가 걸어서 가까운 쪽. 한가운데까지 잰 길에서 건물 안쪽 몫은 뺀다 */
function closer(u, base, s) {
  const way = (p, a, b) => { const f = World.flow(World.cell(p.x, p.y)), at = (x, y) => f[World.cell(x, y)]; return at(u.x, u.y) - Math.min(at(p.x - a, p.y), at(p.x + a, p.y), at(p.x, p.y - b), at(p.x, p.y + b)); };
  return s.lvl && way(s, 2.4, 1.6) < way(base, 3, 2) ? s : null;
}

/* ---------- 캘 자리 ---------- */
/* 광부들. 등을 켜러 나간 점등원(wick)은 광부가 아니라서 광산에도 집 짓는 데도 불려 가지 않는다 */
const myUnits = (S, team) => S.units.filter(u => u.team === team && !u.wick);
const ours = (s, team) => s.team === team || s.team < 0;
/* 도적이 지키는 금맥은 물리쳐야 캔다 */
const guarded = (S, ore) => S.squads.some(q => q.ore === ore);
const usable = (S, o) => o.amt > 0 && !guarded(S, o.id);
/* 본진 철은 세 덩이를 한 묶음으로 친다 */
const kin = (o, p) => o.id === p.id || (IRON(o) && IRON(p) && o.side === p.side);
/* 그곳에서 일하는 우리 광부와, 우리가 쓸 수 있는 자리 수. away는 그곳을 맡았는데 잠깐 비운 사람이다 */
function crew(S, team, ore) {
  let used = 0, max = 0;
  for (const o of S.ores) if (kin(o, S.ores[ore]) && usable(S, o)) for (const s of o.slots) {
    if (!ours(s, team)) continue;
    const mine = s.by && S.units.find(u => u.id === s.by).team === team;
    if (mine) used++;
    if (mine || !s.by) max++;
  }
  return { used, max, away: S.units.filter(u => u.team === team && u.duty >= 0 && kin(S.ores[u.duty], S.ores[ore]) && !(u.ore >= 0 && kin(S.ores[u.ore], S.ores[ore]))).length };
}
/* 조건에 맞는 빈자리 가운데 기지에서 가장 가까운 곳 */
function freeSlot(S, team, ok) {
  let best = null, bd = 1e9;
  for (const o of S.ores) if (usable(S, o) && ok(o)) o.slots.forEach((s, i) => {
    const d = dist(s, S.teams[team].base);
    if (ours(s, team) && !s.by && d < bd - 1e-9) { bd = d; best = { ore: o.id, slot: i }; }
  });
  return best;
}
/* 맡은 일을 내려놓는다. 캐던 자리도, 짓던 건물도 비운다 */
function release(S, u) {
  if (u.ore >= 0) S.ores[u.ore].slots[u.slot].by = 0;
  if (u.job) S.teams[u.team].site[u.job].by = 0;
  u.ore = u.slot = -1; u.job = '';
}
/* 앞에 적은 조건부터 차례로 자리를 찾아 맡는다 */
function assign(S, u, ...wants) {
  for (const ok of wants) {
    const s = ok && freeSlot(S, u.team, ok);
    if (!s) continue;
    release(S, u);
    u.ore = s.ore; u.slot = s.slot;
    slotOf(S, u).by = u.id;
    return true;
  }
  return false;
}
/* 시키지 않아도 찾아 하는 일. 철이 먼저고, 석탄에 두 명, 그다음이 금이다. 위험한 곳과 방금 빠져나온 곳은 뺀다.
   석탄과 금은 한 번이라도 사람을 보낸 곳만 제 발로 간다. 안 그러면 시키지도 않은 사람이 멀리 나간다 */
function work(S, u, first) {
  const t = S.teams[u.team], ok = f => f && (o => f(o) && (IRON(o) || t.manned[o.id]) && t.alarm[o.id] < S.tick && !(u.not >= 0 && kin(o, S.ores[u.not])));
  return assign(S, u, ok(first), ok(IRON), ok(S.units.filter(v => v.team === u.team && v.ore >= 0 && COAL(S.ores[v.ore])).length < 2 && COAL), ok(isGold), ok(COAL));
}
/* 플레이어가 맡긴 일터(duty)로 돌아간다. 적을 피하거나 건물을 짓느라 자리를 비웠어도, 조용해지면 다시 시키지 않아도 된다 */
function resume(S, u, ev) {
  if (u.duty < 0 || u.job || (u.ore >= 0 && kin(S.ores[u.ore], S.ores[u.duty]))) return false;
  const o = S.ores[u.duty];
  if (o.amt <= 0) { u.duty = -1; return false; }
  if (S.teams[u.team].alarm[o.id] >= S.tick || !assign(S, u, p => kin(p, o))) return false;
  ev.push({ k: 'resumed', team: u.team, unit: u.id, ore: o.id });
  return true;
}
/* 그 일터를 맡고 있다고 적는다 */
const duty = (S, u, ore) => { u.duty = ore; S.teams[u.team].manned[ore] = 1; };
const slotOf = (S, u) => u.ore >= 0 ? S.ores[u.ore].slots[u.slot] : null;
/* 하던 일을 바꾼다. 가던 길도 새로 잡는다 */
function turn(u, st) { u.st = st; u.way = null; }

/* 둥근 것의 둘레에서 p 쪽으로 가장 가까운 지점 */
function rim(b, p, r) {
  const dx = p.x - b.x, dy = p.y - b.y, k = 1 / (Math.hypot(dx / r[0], dy / r[1]) || 1);
  return { x: b.x + dx * k, y: b.y + dy * k };
}
/* 캔 것을 내려놓을 자리. 광부마다 조금씩 비키고, 건물 뒤에 가려지지 않게 옆이나 앞을 쓴다 */
function dock(b, u, r = DOCK_R) {
  const a = (u.id * 7 % 5 - 2) * .16, dx = u.x - b.x, dy = u.y - b.y;
  let x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  if (y < -.1 * Math.abs(x)) { x = Math.abs(dx) > 1 ? Math.sign(dx) : u.id % 2 ? 1 : -1; y = -.1 + u.id % 3 * .2; }
  return rim(b, { x: b.x + x, y: b.y + y }, r);
}
/* 캔 것은 기지나 제철소 가운데 가까운 쪽에 내려놓고, 겁먹으면 기지나 노동자 주택 가운데 가까운 쪽으로 달아난다 */
const stow = (S, u) => { const { base, site } = S.teams[u.team], m = closer(u, base, site.mill); u.dock = m ? dock(m, u, PIER) : dock(base, u); };
const shelter = (S, u) => { const { base, site } = S.teams[u.team], h = closer(u, base, site.home); u.den = h ? 1 : 0; u.dock = h ? dock(h, u, PIER) : dock(base, u); };
/* 숨은 곳 둘레에 아직 적이 있는가 */
const besieged = (S, u) => { const t = S.teams[u.team]; return threat(S, u.team, u.den ? t.site.home : t.base, R.sight.base); };
/* 달아났던 사람이 숨을 돌린다. 들고 온 짐이 있으면 그것부터 내려놓으러 간다 */
const recover = (S, u) => { u.hid = 0; turn(u, u.load ? 'back' : 'idle'); if (u.load) stow(S, u); };
/* 할 일이 없으면 기지 앞에 늘어선다 */
const waitAt = (b, u) => ({ x: b.x - 2.3 + u.id % 6 * .62, y: b.y + 1.8 + u.id % 2 * .4 });
const person = (S, team, wick = 0) => ({ id: S.nextId++, team, x: S.teams[team].base.x, y: S.teams[team].base.y, st: 'go', t: 0, hp: R.miner.hp, hid: 0, ore: -1, slot: -1, duty: -1, job: '', not: -1, den: 0, wick, way: null, load: 0, kind: '', face: team ? 1 : -1, born: S.tick });
function spawn(S, team) {
  const b = S.teams[team].base, u = person(S, team);
  if (!work(S, u)) u.st = 'idle';
  const p = rim(b, slotOf(S, u) || waitAt(b, u), BASES[team].r);
  u.x = p.x; u.y = p.y;
  S.units.push(u);
  return u;
}

/* ---------- 명령 ---------- */
/* 누구를 보낼지는 거리에 이 값을 더해 고른다. 손이 빈 광부가 먼저고, 석탄과 금을 캐던 광부는 나중이고, 짓던 사람은 맨 나중이다 */
const BUSY = { idle: 0, go: 0, hide: 1, run: 1, drop: 2, mine: 4, back: 6, job: 40, raise: 40 };
const bother = (S, u, p) => dist(u, p) + BUSY[u.st] + (u.ore >= 0 && !IRON(S.ores[u.ore]) ? 14 : 0);
const nearest = (S, list, p) => list.sort((a, b) => bother(S, a, p) - bother(S, b, p) || a.id - b.id)[0];

/* ev에는 화면이 연출에 쓸 일들이 쌓인다 */
function apply(S, c, ev) {
  const t = S.teams[c.team], say = (k, more) => ev.push(Object.assign({ k, team: c.team }, more));
  /* 값을 치른다. 모자라면 무엇이 모자란지 알리고 false를 돌려준다 */
  const buy = cost => { const k = lacks(t, cost); if (k) { say(LACK[k]); return false; } pay(t, cost); return true; };
  if (c.k === 'train') {
    if (myUnits(S, c.team).length + t.queue >= cap(t)) return say('cap');
    if (t.queue >= R.queueMax) return say('queueFull');
    if (!buy({ iron: R.cost })) return;
    t.queue++;
    return say('queued');
  }
  if (c.k === 'build') {
    const s = t.site[c.b], cost = price(t, c.b);
    if (!cost) return say('done');
    if (s.up >= 0) return say('busy');
    if (early(t, c.b)) return say('early', { era: early(t, c.b) });
    /* 자리가 없다는 말은 살 돈이 있을 때만 한다 */
    const p = s.x !== null ? s : !lacks(t, cost) && settle(S, c.team, c);
    if (!p && !lacks(t, cost)) return say('nospot', { b: c.b });
    if (!buy(cost)) return;
    const fresh = s.x === null;
    Object.assign(s, { x: p.x, y: p.y, up: 0, hp: R.site.hp });
    if (fresh) relot(S, p);
    hire(S, c.team, c.b);
    return say('building', { b: c.b, x: s.x, y: s.y });
  }
  if (c.k === 'upgrade') {
    if (!t.site.mill.lvl) return say('noMill');
    if (t.lvl >= R.up.length) return say('done');
    if (early(t, 'up')) return say('early', { era: early(t, 'up') });
    if (!buy(R.up[t.lvl])) return;
    t.lvl++;
    return say('upgraded', { lvl: t.lvl });
  }
  if (c.k === 'advance') {
    if (!t.site.shop.lvl) return say('noShop');
    if (t.study >= 0) return say('busy');
    if (t.era >= R.era.cost.length) return say('done');
    if (!buy(R.era.cost[t.era])) return;
    t.study = 0;
    return say('advancing');
  }
  if (c.k === 'send') {
    const goal = S.ores[c.ore];
    if (guarded(S, c.ore)) return say('guarded');
    const f = crew(S, c.team, c.ore);
    if (!f.max) return say('empty');
    if (f.used >= f.max) return say('full');
    /* 그곳을 맡았다가 피해 있는 사람이 있으면 그 사람부터 보낸다 */
    const to = freeSlot(S, c.team, o => kin(o, goal)), rest = myUnits(S, c.team).filter(u => u.ore < 0 || !kin(S.ores[u.ore], goal)), away = rest.filter(u => u.duty === c.ore);
    const pick = nearest(S, away.length ? away : rest, S.ores[to.ore].slots[to.slot]);
    if (!pick) return say('nobody');
    pick.not = -1; assign(S, pick, o => kin(o, goal)); duty(S, pick, c.ore);
    start(S, pick, 'go');
    return say('sent', { unit: pick.id, ore: c.ore });
  }
  if (c.k === 'pull') {
    const goal = S.ores[c.ore], men = myUnits(S, c.team).filter(u => u.ore >= 0 && kin(S.ores[u.ore], goal));
    /* 아직 가는 길인 사람이 먼저 빠진다. 다 피해 있으면 돌아오지 말라는 말로 듣는다 */
    const pick = men.sort((a, b) => dist(b, goal) - dist(a, goal) || b.id - a.id)[0], off = myUnits(S, c.team).find(u => u.duty === c.ore);
    if (!pick && off) { off.duty = -1; return say('pulled', { unit: off.id, ore: c.ore }); }
    if (!pick) return say('nobody');
    release(S, pick); pick.not = c.ore; pick.duty = -1;
    start(S, pick, work(S, pick) ? 'go' : 'idle');
    return say('pulled', { unit: pick.id, ore: c.ore });
  }
  if (c.k === 'lamp') {
    if (!buy(R.lamp.cost)) return;
    const mine = S.lamps.filter(l => l.team === c.team), p = front(S, t.base, c), l = { id: S.nextId++, team: c.team, x: p.x, y: p.y, on: 0, hp: R.lamp.hp, hit: 0, by: -1 }, u = person(S, c.team, l.id), b = rim(t.base, l, BASES[c.team].r);
    if (mine.length >= R.lamp.max) douse(S, mine[0]);
    S.lamps.push(l); u.x = b.x; u.y = b.y; S.units.push(u);
    return say('lamp', { unit: u.id, x: p.x, y: p.y });
  }
  if (c.k === 'draft') {
    const line = c.line || 0;
    if (!t.site[FROM[c.kind]].lvl) return say(FROM[c.kind] === 'shop' ? 'noShop' : 'noHall');
    if (t.drill[c.kind] >= 0) return say('drilling');
    if (squadsOf(S, c.team, c.kind).length >= R.corps) return say('hasSquad');
    if (!choices(S, c.team, c.kind).includes(line)) return say('shut');
    if (!buy(ARMY[t.nation][c.kind][line][t.era].cost)) return;
    t.drill[c.kind] = 0; t.line[c.kind] = line;
    return say('drafted', { kind: c.kind, line });
  }
  /* 시대가 올라 갈라진 자리에서 어느 갈래로 갈지 정한다. 한번 정하면 그 부대가 쓰러질 때까지 그대로다 */
  if (c.k === 'branch') {
    const q = squadsOf(S, c.team, c.kind).find(v => v.fork && (!c.squad || v.id === c.squad));
    if (!q || !choices(S, c.team, c.kind, q).includes(c.line)) return say('shut');
    q.fork = 0;
    if (c.line !== q.line) refit(S, q, c.line, t.era, t.era);
    return say('branched', { kind: c.kind, line: c.line, squad: q.id });
  }
  /* 번호도 병과도 안 적으면 있는 부대 모두에게 하는 말이다. 여럿을 적어도 된다 */
  const list = S.squads.filter(q => q.team === c.team && (!c.squads || c.squads.includes(q.id)) && (!c.kind || [].concat(c.kind).includes(q.kind))).sort((a, b) => rank(a) - rank(b));
  if (!list.length) return say('noSquad');
  if (c.k === 'march') {
    /* 같이 가면 느린 쪽에 걸음을 맞추고, 탈것이 끼었으면 모두 탈것이 다닐 만한 길로 간다. 안 그러면 뿔뿔이 흩어져 닿는다.
       대포는 두어 걸음 뒤에, 기병은 그 뒤에 선다. 뒤는 곧은 줄이 아니라 걸어온 길로 잰다. 곧은 줄로 재면 강 건너편에 서기도 한다.
       깃발은 누른 자리에 하나만 꽂힌다. 부대마다 서는 자리는 조금씩 다르다 */
    const p = spot(S, list[0], c), way = { pace: Math.min(...list.map(q => arm(S, q).speed)), road: list.some(q => arm(S, q).fat), flag: { x: p.x, y: p.y } };
    let lead = null; const walls = solids(S);
    /* 적 건물을 콕 집어 눌렀으면 가서 그것부터 친다 */
    const foe = S.teams[1 - c.team], prey = BUILDS.find(b => stands(foe.site[b]) && seen(S, c.team, foe.site[b]) && Math.hypot((c.x - foe.site[b].x) / 2.3, (c.y - foe.site[b].y) / 1.7) < 1);
    for (const q of list) {
      const { fly } = arm(S, q), back = list.length > 1 && dist(q, p) > 5 ? BEHIND[q.kind] : 0, path = fly ? [p, { x: q.x, y: q.y }] : World.trace(q.x, q.y, p.x, p.y, way.road);
      /* 모여 있던 부대가 다른 다리로 갈라지지 않게, 앞장선 부대가 지날 길 한가운데를 거쳐 가게 한다 */
      let via = null;
      if (!fly && !lead) lead = { q, mid: partway(path, stretch(path) / 2) };
      else if (!fly && dist(q, lead.q) < 9 && !path.some((a, i) => i && offset(lead.mid, a, path[i - 1]) < 4)) via = lead.mid;
      const aim = ahead(path, back), to = place(S, q, path, back, walls, list);
      /* 땅을 눌렀으면 총에 맞는 중이라도 간다. 적을 눌렀으면 서서 쏜다 */
      const more = Object.assign({ via, aim, prey: prey ? wall(prey) : 0, bold: c.hit === undefined && target(S, q, arm(S, q).range) ? 1 : 0 }, way);
      if (c.hit === undefined || !brace(S, q, c, to, more)) depart(S, q, 'move', to, more);
    }
    t.marched++;
    return say('marched', { squad: list[0].id, x: p.x, y: p.y, hit: c.hit });
  }
  if (c.k === 'steer') return steer(S, list, c.x, c.y);
  if (c.k === 'retreat') { for (const q of list) depart(S, q, 'back', campOf(S, q)); return say('retreated', { squad: list[0].id }); }
}
/* 콕 집은 적(id)이 부대 q가 쏘면 닿는 거리에 있는가. 병사를 집었으면 그 부대의 누구든 닿으면 된다 */
function within(S, q, id) {
  const r = arm(S, q).range * dug(S, q, 'reach'), near = e => far(e, q) < r, t = S.teams[1 - q.team], m = S.men.find(e => e.id === id);
  if (id < 0) return near(id === -1 ? rim(t.base, q, BASES[1 - q.team].r) : rim(t.site[walled(id)], q, LOT));
  return m ? S.men.some(e => e.sq === m.sq && near(e)) : S.lamps.some(l => l.id === id && near(l));
}
/* 적을 누른 부대가 걸음을 떼지 않아도 되면 true. 닿는 거리면 그대로 서서 쏘고, 길을 막아선 적이 있으면 그 적부터 쏘고 나서 간다. 그럴 때 걸으면 쏘던 것만 끊긴다 */
function brace(S, q, c, to, more) {
  if (within(S, q, c.hit)) {
    if (q.st !== 'hold') halt(S, q, c);
    Object.assign(q, { to: null, flag: null, via: null, prey: more.prey });
    return true;
  }
  if (q.st !== 'hold') return false;
  Object.assign(q, more, { to: { x: to.x, y: to.y }, quiet: 0 });
  return bars(q, target(S, q, arm(S, q).near), to);
}
/* 가는 길(on)을 막아선 적인가. 적 쪽으로 가다가 만나면 서고, 물러나는 길이면 그냥 간다. 기병은 광부를 만나도 서지 않고 지나가며 친다.
   기지는 치러 가는 길일 때만 막아선 것으로 친다 */
const bars = (q, foe, on) => !!foe && !(q.kind === 'horse' && !foe.sq && foe.id > 0) && (foe.x - q.x) * (on.x - q.x) + (foe.y - q.y) * (on.y - q.y) > 0;
/* 앞뒤를 가리는 차례. 소총, 대포, 기병이고 같은 병과면 첫째 부대가 앞이다 */
const rank = q => KINDS.indexOf(q.kind) * 2 + q.no;
/* 소총 부대가 다른 소총 부대와 나란히 설 자리. 겹치면 옆으로 비켜 서고, 옆이 막혔으면 뒤에 선다. list에 있는 부대는 아직 자리를 안 정한 것이면 빼고 본다 */
function abreast(S, q, p, dir, walls, list) {
  const all = S.squads.filter(o => o !== q && o.team === q.team && o.kind === 'rifle' && !(list.includes(o) && rank(o) > rank(q))).map(o => o.to || o), clash = c => all.some(o => gap(o, c) < 2.7);
  if (!clash(p)) return p;
  for (const [side, back] of [[2.9, 0], [-2.9, 0], [2.9, 1], [-2.9, 1], [0, 2.7], [3.4, -1], [-3.4, -1], [2.4, 2.4], [-2.4, 2.4], [0, 5.2]]) {
    const c = { x: p.x - dir.y * side - dir.x * back, y: p.y + (dir.x * side - dir.y * back) * .88 };
    if (!clash(c) && World.offTrack(c.x, c.y) > 1.7 && fit(c, p, false, walls)) return c;
  }
  return p;
}
/* 길(path)에서 목적지를 back만큼 남기고 설 자리. 소총은 다른 소총 부대와 나란히, 대포와 기병은 다 벌려 설 데에 선다. face는 서서 볼 쪽이고, 안 적으면 걸어온 쪽을 그대로 본다 */
const place = (S, q, path, back, walls, list, face) => {
  const p = partway(path, back);
  return arm(S, q).fly ? spot(S, q, p) : q.kind === 'rifle' ? abreast(S, q, spot(S, q, p), face || ahead(path, back) || q.dir, walls, list) : stand(S, q, path, back, walls, face);
};
const BEHIND = { rifle: 0, gun: 2.4, horse: 4.2 };
/* 걸을 때 앞 부대의 꼬리를 밟지 않으려면 떨어져야 하는 거리 */
const TAIL = { rifle: 3.1, gun: 5.4, horse: 6 };
/* 한 깃발로 함께 가는 부대는 포개지지 않게 차례로 줄을 짓는다. 깃발에 가까운 부대가 앞이고, 비슷하면 소총이 앞이다. 병과가 같은 두 부대는 넓은 데서 나란히 간다.
   바짝 따라붙은 부대는 멈추지 않고 걸음만 늦춘다. 멈추면 명령을 못 들은 것처럼 보인다 */
function lane(S, q) {
  if (!q.flag || arm(S, q).fly) return 1;
  const f = World.flow(World.cell(q.flag.x, q.flag.y), q.road), key = o => f[World.cell(o.x, o.y)] + KINDS.indexOf(o.kind) * 15.3 + (o.kind === q.kind ? o.no * 6 : 0), mine = key(q);
  return S.squads.some(o => o !== q && abreastOf(q, o) && !arm(S, o).fly && dist(o, q) < TAIL[o.kind] && !(o.kind === q.kind && q.side && o.side) && key(o) < mine) ? .4 : 1;
}
/* 한 깃발을 보고 함께 가는 중인가 */
const abreastOf = (q, o) => o.team === q.team && o.st === 'move' && !!o.flag && !!q.flag && o.flag.x === q.flag.x && o.flag.y === q.flag.y;
/* 짝이 되는 부대와 나란히 걸을 때 길 한가운데에서 비켜 서는 거리. 지금 선 데나 다음에 디딜 데가 좁으면 0이고, 그러면 한 줄로 간다 */
function sidle(S, q, walls) {
  const { fly, fat } = arm(S, q), mate = !fly && q.st === 'move' && S.squads.find(o => o !== q && o.kind === q.kind && abreastOf(q, o) && dist(o, q) < 7);
  if (!mate) return 0;
  const w = q.kind === 'rifle' ? .8 : .95, to = q.way || q.to, L = dist(to, q), step = L > .1 ? { x: (to.x - q.x) / L, y: (to.y - q.y) / L } : q.dir, k = Math.min(3, L);
  const wide = p => [1.7, -1.7].every(s => fit({ x: p.x - step.y * s, y: p.y + step.x * s * .85 }, p, fat, walls));
  return wide(q) && wide({ x: q.x + step.x * k, y: q.y + step.y * k }) ? q.no ? w : -w : 0;
}
/* 목적지부터 거꾸로 적힌 길(path)의 길이, 목적지에서 back만큼 못 미친 자리, p가 a와 b를 잇는 줄에서 떨어진 거리 */
const stretch = path => path.reduce((n, a, i) => i ? n + dist(a, path[i - 1]) : 0, 0);
/* 길에서 목적지를 back만큼 남기고 섰을 때 보는 쪽 */
function ahead(path, back) { const a = partway(path, back), b = partway(path, back + .8), L = dist(a, b); return L > .01 ? { x: (a.x - b.x) / L, y: (a.y - b.y) / L } : null; }
/* 대포와 기병이 멈출 자리. 목적지에서 back만큼 못 미친 곳부터 물러나며, 앞 부대와 포개지지 않고 다 벌려 설 데를 고른다. 좁은 길에서는 그만큼 길게 늘어선다.
   몰다가 손을 뗐으면(face) 지나온 자리 가운데서만 고른다. 가까운 빈터를 찾으면 바위 너머일 때가 있어서 한참을 돌아간다 */
function stand(S, q, path, back, walls, face) {
  let best = null, top = -Infinity; const mob = crowd(S, q, walls, 99);
  for (let b = back; b < back + 18 && top < 0; b += .9) {
    const p = partway(path, b), c = face ? p : spot(S, q, p), trail = [];
    for (let k = 4.8; k > 0; k -= .4) trail.push(partway(path, b + k));
    const v = Object.assign({}, q, { x: c.x, y: c.y, dir: face || ahead(path, b) || q.dir, st: 'hold', to: null, trail }), all = mob.filter(p => dist(p, c) < 9), r = room(park(S, v, walls, all), all) - (World.offTrack(c.x, c.y) < 1.7 ? 9 : 0);
    if (r > top) { top = r; best = c; }
  }
  return best;
}
function partway(path, back) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], L = dist(a, b);
    if (L && L >= back) return { x: a.x + (b.x - a.x) * back / L, y: a.y + (b.y - a.y) * back / L };
    back -= L;
  }
  return path[path.length - 1];
}
function offset(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k);
}
/* 지금 고를 수 있는 갈래. 새로 뽑을 때는 열린 것을 다 고르고, 이미 있는 부대(q)는 첫 줄기에서, 그 갈래가 처음 나온 시대에만 갈아탄다 */
function choices(S, team, kind, q) {
  const t = S.teams[team], lines = ARMY[t.nation][kind], ok = t.open[kind].filter(l => lines[l][t.era]);
  return q ? ok.filter(l => l === q.line || (q.line === 0 && lines[l].findIndex(Boolean) === t.era)) : ok;
}
/* 하늘을 나는 부대는 물 위든 숲 위든 간다 */
const spot = (S, q, c) => arm(S, q).fly ? { x: Math.max(1, Math.min(E - 1, c.x)), y: Math.max(1, Math.min(E - 1, c.y)) } : front(S, q, World.trackside(c.x, c.y), arm(S, q).fat);
/* 갈 수 있는 자리 가운데 찍은 곳에서 가장 가까운 곳. 건물이나 광산 위를 찍었으면 그 앞까지 간다 */
function front(S, from, c, fat) {
  const walls = solids(S), hit = p => walls.find(w => inside(p, w, fat));
  let p = World.nearest(c.x, c.y, fat);
  for (let i = 0, w; i < 4 && (w = hit(p)); i++) { const [a, b] = girth(w, fat); p = rim(w, from, [a + .3, b + .3]); }
  if (!hit(p) && World.open[World.cell(p.x, p.y)]) return p;
  /* 건물과 건물 틈을 찍었으면 둘레에서 비어 있는 자리를 찾는다 */
  for (let r = .5; r < 9; r += .5) for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, o = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
    if (o.x > 0 && o.y > 0 && o.x < E && o.y < E && World.open[World.cell(o.x, o.y)] && !(fat && World.snug[World.cell(o.x, o.y)]) && !hit(o)) return o;
  }
  return p;
}
/* 등을 치운다. 아직 켜러 가는 길이면 점등원은 빈손으로 돌아온다 */
const douse = (S, l) => { S.lamps.splice(S.lamps.indexOf(l), 1); };

/* ---------- 움직임 ---------- */
/* 몸으로 막는 것들. 작은 덩이는 다 캐면 사라지고, 광산과 바위산은 남는다 */
const solids = S => BASES.concat(S.lots, S.ores.filter(o => o.amt > 0 || o.r[0] > 1));
/* 탈것은 제 몸이 건물에 겹치지 않게 조금 떨어져 돈다 */
const girth = (w, fat) => fat ? [w.r[0] + .5, w.r[1] + .35] : w.r;
const inside = (p, w, fat) => { const [a, b] = girth(w, fat); return Math.hypot((p.x - w.x) / a, (p.y - w.y) / b) < 1; };
/* 광산이나 건물에 닿으면 둘레를 따라 비껴간다. (dx, dy)는 가려는 쪽, d는 한 걸음 */
function skirt(u, dx, dy, d, walls, fat, met) {
  for (const w of walls) {
    const [a, b] = girth(w, fat), nx = (u.x - w.x) / a, ny = (u.y - w.y) / b, n = Math.hypot(nx, ny);
    if (n >= 1 || !n) continue;
    const side = Math.sign(-ny * dx + nx * dy) || (u.id % 2 ? 1 : -1);
    u.x = w.x + nx / n * a - ny / n * side * d * .6;
    u.y = w.y + ny / n * b + nx / n * side * d * .6;
    if (met) met(w);
  }
}
/* 길을 따라 걷고, 다 왔으면 true. road면 몸집과 상관없이 탈것이 다닐 만한 길로 간다 */
function walk(u, p, walls, speed = R.speed, fat = false, road = fat) {
  if (!u.way) u.way = World.guide(u.x, u.y, p.x, p.y, road);
  const q = u.way, d = speed * DT, dx = q.x - u.x, dy = q.y - u.y, L = Math.hypot(dx, dy);
  if (Math.abs(dx) > L * .25 && L > .05) u.face = dx > 0 ? 1 : -1;
  if (L <= d) {
    u.x = q.x; u.y = q.y; u.way = null;
    return q.x === p.x && q.y === p.y;
  }
  u.x += dx / L * d; u.y += dy / L * d;
  /* 다음에 디딜 점이 광석이나 건물에 걸려 있으면 그 점은 건너뛴다. 닿을 수 없는 점을 보고 걸으면 제자리에서 맴돈다 */
  skirt(u, dx, dy, d, walls, fat, w => { if (inside(q, w, fat)) u.way = q.x === p.x && q.y === p.y ? null : World.guide(q.x, q.y, p.x, p.y, road); });
  return false;
}

/* 기지나 제철소에 내려놓는다. 제철소가 있으면 석탄을 태워 철을 두 배로 녹여 낸다 */
function deliver(S, u, ev) {
  const t = S.teams[u.team], hot = u.kind === 'iron' && burning(t), n = u.load * (hot ? R.boost : 1), m = t.site.mill, at = m.lvl && dist(u, m) < dist(u, t.base) ? 'mill' : '';
  if (hot) t.have.coal -= u.load / R.burn;
  t.got[u.kind] += u.load; t.have[u.kind] += n;
  ev.push({ k: 'drop', team: u.team, unit: u.id, x: u.x, y: u.y, n, kind: u.kind, hot, at });
  u.load = 0; u.kind = '';
}
function win(S, team, ev) {
  if (S.over >= 0) return;
  S.over = team; ev.push({ k: 'over', team });
}

const threat = (S, team, p, r) => S.men.some(m => m.team !== team && far(m, p) < r);
/* 총 든 적이 다가오면 하던 일을 놓고 기지로 달아난다. 짐은 들고 간다 */
function fright(S, u, ev) {
  if (u.st === 'run' || u.st === 'hide' || (u.st === 'back' && u.ore < 0 && !u.job)) return;
  const foe = S.men.find(m => m.team !== u.team && far(m, u) < R.miner.fear);
  if (!foe) return;
  if (u.ore >= 0) for (const o of S.ores) if (kin(o, S.ores[u.ore])) S.teams[u.team].alarm[o.id] = S.tick + R.miner.alarm * R.tps;
  if (u.ore >= 0 || u.job) ev.push({ k: 'flee', team: u.team, unit: u.id, from: foe.team, ore: S.squads.find(q => q.id === foe.sq).ore, x: u.x, y: u.y });
  release(S, u);
  if (u.st === 'drop') return;
  shelter(S, u); turn(u, u.load && !u.den ? 'back' : 'run');
}

/* 점등원. 등을 세울 자리까지 걸어가 불을 켜고 기지로 돌아간다. 가는 길에 적을 보면 그만두고, 안 쓴 석탄은 돌려놓는다 */
function stepLighter(S, u, walls, ev) {
  const t = S.teams[u.team], l = S.lamps.find(v => v.id === u.wick);
  if (u.st !== 'home' && (!l || threat(S, u.team, u, R.miner.fear))) {
    /* 놀란 까닭이 지도에 남게, 겁낸 거리보다 조금 넓게 본 것으로 친다 */
    if (l) { douse(S, l); see(t, u, R.miner.fear + 1.2); for (const k of Object.keys(R.lamp.cost)) t.have[k] += R.lamp.cost[k]; ev.push({ k: 'shy', team: u.team, x: u.x, y: u.y }); }
    turn(u, 'home');
  }
  if (u.st === 'go') {
    /* 등 바로 옆에 선다. 걸어온 쪽이 막혔으면 반대쪽에 선다 */
    const by = k => ({ x: l.x + k * .42, y: l.y + .1 }), ok = p => World.open[World.cell(p.x, p.y)], came = t.base.x < l.x ? -1 : 1, side = ok(by(came)) ? came : -came;
    if (walk(u, ok(by(side)) ? by(side) : l, walls, R.lamp.speed)) { turn(u, 'light'); u.t = R.lamp.sec; u.face = -side; }
  } else if (u.st === 'light') {
    if ((u.t -= DT) > 0) return;
    l.on = S.tick; see(t, l, R.sight.lamp[t.era]); turn(u, 'home'); ev.push({ k: 'lit', team: u.team, x: l.x, y: l.y });
  } else { u.dock = u.dock || rim(t.base, u, DOCK_R); if (walk(u, u.dock, walls, R.lamp.speed)) u.off = 1; }
}

function stepUnit(S, u, walls, ev) {
  if (u.wick) return stepLighter(S, u, walls, ev);
  fright(S, u, ev);
  const o = u.ore >= 0 ? S.ores[u.ore] : null, t = S.teams[u.team];
  if (o && o.amt <= 0) {
    release(S, u);
    const more = work(S, u, p => p.k === o.k), next = more && S.ores[u.ore];
    /* 맡긴 금맥이 바닥나면 옮겨 간 금맥을 맡은 것으로 친다 */
    if (u.duty >= 0) u.duty = next && next.k === o.k ? next.id : -1;
    if (u.st === 'go' || u.st === 'mine') turn(u, more ? 'go' : 'idle');
  }
  if (u.st === 'go') {
    if (walk(u, slotOf(S, u), walls)) {
      const src = S.ores[u.ore], dx = src.x - u.x;
      turn(u, 'mine'); u.t = R[src.k].sec;
      if (Math.abs(dx) > .05) u.face = dx > 0 ? 1 : -1;
    }
  } else if (u.st === 'mine') {
    if ((u.t -= DT) <= 0) {
      const src = S.ores[u.ore];
      u.load = Math.min(R[src.k].load * (1 + t.lvl / 2), src.amt); u.kind = src.k;
      src.amt -= u.load;
      turn(u, 'back'); stow(S, u);
      if (src.amt <= 0) ev.push({ k: 'gone', ore: src.id });
    }
  } else if (u.st === 'back') {
    if (walk(u, u.dock, walls)) { turn(u, 'drop'); u.t = R.dropSec; }
  } else if (u.st === 'drop') {
    if ((u.t -= DT) <= 0) { deliver(S, u, ev); resume(S, u, ev); turn(u, u.job ? 'job' : u.ore >= 0 ? 'go' : 'idle'); }
  } else if (u.st === 'job') {
    if (walk(u, porch(t, u.job), walls)) { turn(u, 'raise'); u.face = 1; }
  } else if (u.st === 'raise') {
    const b = u.job, s = t.site[b];
    if ((s.up += DT / R.build[b].sec / trait(t, 'time')) >= 1) {
      s.up = -1; s.lvl++; s.hp = R.site.hp; see(t, s, R.sight.site); release(S, u);
      for (const key of CAMPS) if (FROM[kindOf(key)] === b) gather(S, u.team, key);
      turn(u, resume(S, u, ev) || work(S, u) ? 'go' : 'idle');
      ev.push({ k: 'built', team: u.team, b, lvl: s.lvl });
    }
  } else if (u.st === 'run') {
    /* 거기까지 쫓아왔으면 안으로 숨는다 */
    if (walk(u, u.dock, walls)) { if (besieged(S, u)) { turn(u, 'hide'); u.hid = 1; } else recover(S, u); }
  } else if (u.st === 'hide') {
    if (!besieged(S, u)) recover(S, u);
  } else if (resume(S, u, ev) || work(S, u)) turn(u, 'go');
  else { const p = waitAt(t.base, u); if (dist(u, p) > .05) walk(u, p, walls); }
}

/* ---------- 부대 ---------- */
/* 편은 셋이다. 0은 나, 1은 적, 2는 금맥을 지키는 도적. 부대(squad)는 길을 찾아 움직이고 병사(men)는 그 안의 제 자리로 걷는다.
   대포와 전차도 병사 하나로 친다 */
const squadsOf = (S, team, kind) => S.squads.filter(q => q.team === team && (!kind || q.kind === kind)).sort((a, b) => rank(a) - rank(b)), squadOf = (S, team, kind = 'rifle') => squadsOf(S, team, kind)[0], menOf = (S, q) => S.men.filter(m => m.sq === q.id);
/* 그 부대가 모이고 물러나는 자리 */
const campOf = (S, q) => S.teams[q.team].camp[q.kind + (q.no || '')];
/* 부대나 병사가 지금 시대에 지닌 능력 */
const arm = (S, q) => q.team > 1 ? ARMS[q.kind][q.line][0] : ARMY[S.teams[q.team].nation][q.kind][q.line][S.teams[q.team].era];
const full = (team, kind) => team ? R.ai.men[kind] : R.arms[kind].root.men;
/* 자리를 잡은 부대가 얻는 것. 아직이거나 그 병과의 것이 아니면 1이다 */
const DUG = { rifle: 'guard', gun: 'reach', horse: 'watch' };
const dug = (S, q, what) => q.dug >= 1 && DUG[q.kind] === what ? R.dig[what][S.teams[q.team].era] : 1;
/* 부대가 보는 거리. 멀리 쏘게 된 포병은 그만큼 멀리 본다 */
const gaze = (S, q) => arm(S, q).sight * dug(S, q, 'reach') * dug(S, q, 'watch');
function squad(S, team, kind, p, ore, line = 0) {
  /* no는 그 병과의 몇째 부대인가. 첫째가 없어졌으면 새 부대가 첫째다. fork는 갈래를 고를 때가 됐다는 표시다 */
  const no = team < 2 && S.squads.some(v => v.team === team && v.kind === kind && !v.no) ? 1 : 0, q = { id: S.nextId++, team, kind, no, line, fork: 0, ore, x: p.x, y: p.y, st: 'hold', to: null, dug: 0, via: null, way: null, pace: 0, road: false, flag: null, aim: null, prey: 0, bold: 0, look: null, helm: null, side: 0, row: null, dir: { x: 0, y: team ? 1 : -1 }, trail: [], quiet: 0, since: S.tick, fill: 0, toll: 0 };
  S.squads.push(q);
  return q;
}
/* 소총 부대에 의무병이 있어야 하는데 없는가 */
const unaided = (S, q) => q.kind === 'rifle' && q.team < 2 && S.teams[q.team].era >= R.aid.from && !menOf(S, q).some(m => m.aid);
function enlist(S, q, i, p, aid = 0) {
  const A = arm(S, q), m = { id: S.nextId++, team: q.team, kind: q.kind, line: q.line, sq: q.id, i, x: p.x, y: p.y, hp: A.hp, st: 'stand', t: 0, load: 0, n: A.clip, at: 0, run: 0, jam: 0, shown: 0, aid, pal: 0, face: q.ore >= 0 ? Math.sign(S.ores[q.ore].x - p.x) || 1 : q.team ? -1 : 1 };
  S.men.push(m);
  return m;
}
/* 새 무기를 든다. 다친 만큼은 그대로 다친 채다 */
function refit(S, q, line, from, to) {
  const lines = ARMY[S.teams[q.team].nation][q.kind], A = lines[q.line][from], B = lines[line][to];
  q.line = line;
  for (const m of menOf(S, q)) { m.line = line; m.hp = Math.max(1, m.hp + B.hp - A.hp); m.n = B.clip; m.load = 0; m.t = Math.min(m.t, 0); }
}
/* 시대가 오르면 가던 갈래로 그대로 올라간다. 옆 갈래가 열려 있으면 고를 수 있다고 적어 둔다 */
function equip(S, team) {
  const t = S.teams[team];
  for (const q of S.squads) if (q.team === team) {
    refit(S, q, q.line, t.era - 1, t.era);
    /* 맨 뒷사람이 총을 내려놓고 구급 가방을 멘다. 셋도 안 남았으면 총이 급하다 */
    const men = menOf(S, q).sort((a, b) => b.i - a.i);
    if (men.length > 2 && unaided(S, q)) men[0].aid = 1;
    q.fork = choices(S, team, q.kind, q).length > 1 ? 1 : 0;
  }
  for (const l of S.lamps) if (l.team === team && l.on) see(t, l, R.sight.lamp[t.era]);
}
/* 마지막 것은 이동 명령에서 온 걸음(pace), 길(road), 거쳐 갈 곳(via), 깃발(flag), 닿았을 때 볼 쪽(aim), 가서 칠 건물(prey)이다.
   bold면 싸우던 자리에서 보낸 것이라 적의 사거리를 벗어날 때까지 서지 않는다. look은 걸어온 쪽이 아니라 그쪽을 보며 서라는 것이다 */
function depart(S, q, st, to, { pace = 0, road = false, via = null, flag = null, aim = null, prey = 0, bold = 0, look = null } = {}) {
  Object.assign(q, { st, to: to && { x: to.x, y: to.y }, way: null, quiet: 0, pace, road, via, flag, aim, prey, bold, look, row: null });
  menOf(S, q).sort((a, b) => a.i - b.i).forEach((m, i) => { m.i = i; });
}
/* 멈춰 서서 p 쪽을 본다 */
function halt(S, q, p) {
  const L = p ? dist(p, q) : 0;
  if (L > .1) q.dir = { x: (p.x - q.x) / L, y: (p.y - q.y) / L };
  q.st = 'hold'; q.way = q.row = null; q.quiet = 0; q.since = S.tick;
}
/* 같이 다니는 부대가 서 있거나 설 자리. 대포는 소총을, 기병은 소총이나 대포를 앞세운다 */
const escort = (S, q) => { const s = q.kind !== 'rifle' && (squadOf(S, q.team) || (q.kind === 'horse' && squadOf(S, q.team, 'gun'))); return s ? s.to || s : null; };
/* 대포와 기병이 서서 벌려 설 자리. [옆, 뒤]로 적고 앞의 것부터 고른다. 둘째 줄은 앞세운 부대와 겹쳐 설 때 쓴다. 그때 대포는 그 양옆에, 기병은 뒤에 선다 */
const BAYS = {
  gun: [[[-1.8, .3], [0, 0], [1.8, .3], [-.9, 2], [.9, 2], [2.7, 2], [-2.7, 2], [3.6, .3], [-3.6, .3]], [[-2.3, 0], [2.3, 0], [0, 2.9], [-2.3, 2], [2.3, 2], [-4.2, 0], [4.2, 0], [-1.8, 3.9], [1.8, 3.9]]],
  horse: [[[-1.6, .5], [0, 0], [1.6, .5], [0, 2], [-1.6, 2.5], [1.6, 2.5], [3.2, .5], [-3.2, .5]], [[-1.6, 3.1], [0, 2.6], [1.6, 3.1], [0, 4.6], [3.2, 2.6], [-3.2, 2.6], [-3.2, 0], [3.2, 0], [-1.6, 5], [1.6, 5]]]
};
/* 부대가 보는 쪽을 앞으로 놓았을 때 [옆, 뒤]로 비킨 자리 */
const bay = ({ x, y, dir: f }, side, back) => ({ x: x - f.y * side * .95 - f.x * back * 1.05 - (Math.abs(f.x) > Math.abs(f.y) ? Math.sign(f.x) * side * .3 : 0), y: y + (f.x * side * .95 - f.y * back * 1.05) * .88 });
const gap = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / .85);
/* p에 설 만한가. 부대 한가운데 c에서 곧장 걸어 나올 수 있어야 한다. 그래야 바위 너머에 자리를 잡고 바위를 넘어가는 일이 없다. 선로 위에는 열차가 들어오니 서지 않는다 */
const fit = (p, c, fat, walls) => World.open[World.cell(p.x, p.y)] && !(fat && World.snug[World.cell(p.x, p.y)]) && !walls.some(w => inside(p, w, fat)) && World.free(c.x, c.y, p.x, p.y, fat ? .6 : .2) && (World.offTrack(p.x, p.y) > .8 || World.offTrack(c.x, c.y) < 1);
/* 가까이(far) 있는 앞세운 부대들이 서 있거나 설 자리. need는 거기서 떨어져야 하는 거리다 */
function crowd(S, q, walls, far = 9) {
  const out = [];
  for (const o of S.squads) {
    if (o.team !== q.team || rank(o) >= rank(q) || arm(S, o).fly || dist(o.to || o, q) > far) continue;
    const c = o.to ? Object.assign({}, o, o.to, { st: 'hold', row: null, to: null, dir: o.aim || o.dir }) : o;
    for (const m of menOf(S, o)) { const p = post(S, c, m, walls); out.push({ x: p.x, y: p.y, need: o.kind === 'rifle' ? 1 : 1.5 }); }
  }
  return out;
}
/* p가 list의 자리들에서 얼마나 넉넉히 떨어져 있는가. 0보다 작으면 포개져 있다. room은 줄 전체를 본다 */
function spare(p, list, need) { let d = 9; for (const v of list) d = Math.min(d, gap(p, v) - (need || v.need)); return d; }
const room = (row, all) => row.reduce((d, p, i) => Math.min(d, spare(p, row.slice(0, i), 1.5), spare(p, all)), 9);
/* 탈것이 설 자리를 부대째로 정한다. 저마다 고르면 한쪽이 막혔을 때 모두 같은 자리로 몰려 포개진다. 옆으로 벌려 설 데가 모자라면 온 길에 앞뒤로 선다 */
function park(S, q, walls, all = crowd(S, q, walls)) {
  const { fat } = arm(S, q), p = escort(S, q), row = [];
  const list = BAYS[q.kind][+(!!p && dist(p, q) < 2.6)].map(([side, back]) => bay(q, side, back)).filter(p => fit(p, q, fat, walls));
  for (let b = 0; b < 4.4; b += .4) { const p = along(q, b); if (!b || World.offTrack(p.x, p.y) > 1.5) list.push({ x: p.x, y: p.y }); }
  /* 넉넉한 자리가 있으면 앞의 것부터, 없으면 그나마 덜 포개지는 자리를 고른다 */
  const lone = list.map(p => spare(p, all));
  for (let i = full(q.team, q.kind), low = 9; i > 0; i--) {
    let at = 0, top = -Infinity;
    for (let k = 0; k < list.length && top < 0; k++) { const d = Math.min(low, lone[k], spare(list[k], row, 1.5)); if (d > top) { top = d; at = k; } }
    low = top; row.push(list[at]);
  }
  return row;
}
/* 숲가에 가만히 서 있어서 안 보이는가. 쏘고 나면 잠깐 들킨다 */
const veiled = (S, m) => !!arm(S, m).hide && m.st !== 'walk' && S.tick > m.shown && !!World.leaf[World.cell(m.x, m.y)];
/* 부대 q에서 r 안에 있는 적 가운데 m이 쏠 가장 가까운 상대. 사거리는 부대끼리 한가운데로 재서, 뒷줄도 같이 쏘고
   앞줄이 쓰러진 부대의 뒷줄도 맞는다. 총 든 적이 먼저고, 그다음이 광부, 콕 집은 건물, 등, 기지, 멀리 나와 있는 건물 차례다. 광부를 노리는 부대만 광부가 먼저다.
   포탄은 광부에게 쓰지 않고 하늘을 나는 것에는 닿지 않는다 */
function target(S, q, r, m = q) {
  const A = arm(S, q);
  let best = null, bd = 1e9;
  const pick = e => { const d = far(e, m); if (d < bd && !(A.least && far(e, q) < A.least)) { bd = d; best = e; } };
  const folk = () => { for (const u of S.units) if (u.team !== q.team && u.hp > 0 && !u.hid && far(u, q) < r) pick(u); };
  if (A.raid) folk();
  if (!best) for (const s of S.squads) if (s.team !== q.team && !(A.shell && arm(S, s).fly)) {
    const all = far(s, q) < r;
    for (const e of menOf(S, s)) if (e.hp > 0 && (all || far(e, q) < r) && !(veiled(S, e) && far(e, q) > R.veil)) pick(e);
  }
  if (!best && !A.shell && !A.raid) folk();
  if (best || q.team > 1) return best;
  /* 지나가는 길에 있는 기지나 건물은 안 친다. 기병이 거기 달라붙으면 부대가 갈라져 어느 쪽으로도 못 간다 */
  const team = 1 - q.team, t = S.teams[team], hit = (id, p, w) => { if (aside(S, q, id) || far(rim(p, q, w), q) >= r) return null; const e = rim(p, m, w); return { id, team, x: e.x, y: e.y }; }, site = b => hit(wall(b), t.site[b], LOT);
  const mark = q.prey && site(walled(q.prey));
  if (mark) return mark;
  for (const l of S.lamps) if (l.on && l.team === team && far(l, q) < r) pick(l);
  return best || hit(-1, t.base, BASES[team].r) || BUILDS.reduce((e, b) => e || (stands(t.site[b]) && afield(t, t.site[b]) ? site(b) : null), null);
}
/* 지나온 길을 back만큼 거슬러 올라간 자리와 그때의 방향 */
function along(q, back) {
  let a = q;
  for (let i = q.trail.length - 1; i >= 0; i--) {
    const b = q.trail[i], L = dist(a, b);
    if (L > .01 && (L >= back || !i)) { const k = Math.min(1, back / L); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: (a.x - b.x) / L, dy: (a.y - b.y) / L }; }
    back -= L; a = b;
  }
  return { x: q.x, y: q.y, dx: q.dir.x, dy: q.dir.y };
}
/* 병사가 설 자리. 걸을 때는 두 줄로 길을 따라가고, 서면 적을 보고 앞뒤 두 줄로 벌려 선다. 대포와 기병은 한 줄로 가서 나란히 선다.
   손으로 모는 부대는 선 모양 그대로 덩어리째 움직인다. 그래야 민 쪽으로 모두 한꺼번에 걷고, 손을 떼면 바로 쏜다. 나무나 물이면 안쪽으로 당기거나 줄을 짓는다 */
function post(S, q, m, walls) {
  if (q.team > 1) return m;
  const foot = q.kind === 'rifle', { fly, fat } = arm(S, q);
  if (!foot && !fly && q.st === 'hold') return (q.row = q.row || park(S, q, walls))[m.i] || { x: q.x, y: q.y };
  /* 의무병은 싸울 때 두 줄 뒤에 물러나 있는다 */
  if (m.aid && (q.st === 'hold' || q.st === 'steer')) { const p = { x: q.x - q.dir.x * 1.9, y: q.y - q.dir.y * 1.7 }; if (fit(p, q, fat, walls)) return p; }
  const [side, back] = foot ? [m.i % 3 - 1, m.i < 3 ? 0 : 1] : BAYS[q.kind][0][m.i];
  let c = q, p = bay(q, side, back);
  if (q.st === 'steer' && (fly || fit(p, q, fat, walls))) return p;
  if (q.st !== 'hold') {
    const off = (foot ? m.i % 2 ? .36 : -.36 : 0) + q.side; c = along(q, .15 + (foot ? (m.i >> 1) * .82 : m.i * (q.kind === 'gun' ? 2 : 1.6)));
    p = { x: c.x - c.dy * off, y: c.y + c.dx * off * .85 };
  }
  if (fly) return p;
  for (const k of [1, .6, .3]) { const o = { x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k }; if (fit(o, c, fat, walls)) return o; }
  return { x: c.x, y: c.y };
}
/* 하늘에서는 곧장 간다 */
function soar(q, p, speed) {
  const dx = p.x - q.x, dy = p.y - q.y, L = Math.hypot(dx, dy), d = speed * DT;
  if (L <= d) { q.x = p.x; q.y = p.y; return true; }
  q.x += dx / L * d; q.y += dy / L * d;
  return false;
}
/* 치러 가는 것이 아니라 지나가는 길에 있는 기지나 건물인가. 그러면 거기 멈춰 서서 두드리지 않는다. 기지는 가는 곳이 거기서 멀면 지나가는 것이다 */
function aside(S, q, id) {
  if (!q.to || id >= 0) return false;
  if (id < -1) return q.prey !== id;
  const e = 1 - q.team, r = rim(S.teams[e].base, q.to, BASES[e].r); return !!q.prey || far(r, q.to) > arm(S, q).range + 2;
}
/* 걸어온 길을 남긴다. 뒤따르는 사람들이 이 길을 밟는다 */
function track(q) {
  const last = q.trail[q.trail.length - 1];
  if (!last || dist(last, q) > .3) { q.trail.push({ x: q.x, y: q.y }); if (q.trail.length > 20) q.trail.shift(); }
}

/* ---------- 직접 몰기. 조이스틱이나 WASD로 민 쪽으로 간다 ---------- */
/* 함께 모는 부대가 바로 앞 부대에서 떨어지는 거리. 앞 부대의 뒷줄과 포개지지 않을 만큼이다 */
const ROW = { rifle: 2.9, gun: 2.1, horse: 4.1 };
/* 미는 동안 매번 불리고, 안 불리면 손을 뗀 것이다. 적을 만나도 저절로 서지 않는다.
   앞장선 부대(lead)만 민 쪽으로 가고, 나머지는 그 걸음을 따라 하며 앞장선 부대가 보는 쪽으로 소총, 대포, 기병 차례로 줄을 맞춘다. 저마다 민 쪽으로 가면 바위 하나에도 뿔뿔이 흩어진다.
   걸음은 곁에 있는 부대 가운데 느린 쪽에 맞춘다. 멀리 있는 부대까지 기다리면 눌러도 굼떠 보인다 */
function steer(S, list, x, y) {
  const L = Math.hypot(x, y), lead = list.find(q => !arm(S, q).fly) || list[0], pace = Math.min(...list.filter(q => dist(q, lead) < 9).map(q => arm(S, q).speed));
  if (!L) return;
  let back = 0, prev = lead;
  for (const q of [lead, ...list.filter(q => q !== lead)]) {
    const { fly } = arm(S, q);
    if (q.st !== 'steer') { S.teams[q.team].marched++; depart(S, q, 'steer', null); q.helm = { lean: 1, kept: R.tps, u: 0, v: 0, goal: null, wait: 0 }; }
    if (q !== lead && !fly && q.kind !== 'rifle') back += ROW[prev.kind];
    Object.assign(q.helm, { x: x / L, y: y / L, at: S.tick, lead: lead.id, prev: prev.id, side: fly ? q.no * 3.6 : q.kind === 'rifle' ? 3.1 : 0, back: fly ? 2 : back });
    q.pace = pace; if (!fly) prev = q;
  }
}
/* 줄에서 q가 설 자리. 앞장선 부대의 옆이나 뒤고, 거기가 막혔으면 바로 앞 부대가 걸어온 길 위다. 옆은 가까운 쪽으로 붙는다. 보병이 지난 좁은 틈에 탈것이 못 들어가면 그 곁까지만 간다 */
function slot(S, q, lead, walls) {
  const { side, back } = q.helm, { fly, fat } = arm(S, q), prev = S.squads.find(o => o.id === q.helm.prev) || lead;
  const p = (side && !fly ? [side, -side] : [side]).map(v => bay(lead, v, back)).sort((a, b) => dist(a, q) - dist(b, q)).find(p => fly || fit(p, lead, fat, walls));
  if (p) return p;
  const c = along(prev, ROW[prev.kind]);
  return fat && World.snug[World.cell(c.x, c.y)] ? World.nearest(c.x, c.y, true) : c;
}
/* 모는 부대의 한 걸음. k는 걸음을 늦추는 만큼이다 */
const EASY = [0, .26, .52], HARD = [.79, 1.05, 1.31], ALL = [...EASY, ...HARD];
function drive(S, q, A, walls, k) {
  const { helm } = q, { x, y } = q, lead = S.squads.find(o => o.id === helm.lead);
  helm.kept++;
  if (!lead || lead === q) {
    const d = q.pace * k * DT, { goal } = helm;
    /* 조금 비껴서 갈 수 있으면 그대로 가고, 막혔으면 그 너머로 난 길을 찾아 민 쪽이 바뀔 때까지 밟는다. 길도 없으면 둘레를 타고 간다 */
    if (goal && goal.u * helm.x + goal.v * helm.y > .75) { if (walk(q, goal, walls, q.pace * k, A.fat)) helm.goal = null; }
    else if (helm.goal = null, !shove(q, helm.x, helm.y, d, A, walls, EASY)) {
      const p = helm.wait-- > 0 ? null : beyond(q, helm.x, helm.y, A.fat, walls);
      if (p) { helm.goal = { x: p.x, y: p.y, u: helm.x, v: helm.y }; q.way = null; }
      else { if (helm.wait < 0) helm.wait = R.tps / 4; shove(q, helm.x, helm.y, d, A, walls, HARD); }
    }
  } else {
    /* 앞장선 부대의 걸음에 제 줄로 가는 걸음을 더한다. 가로막혔으면 앞장선 부대의 걸음은 잊고 길을 찾아 돌아간다. 앞질러 있으면 뒤로 뛰지 않고 걸음만 늦춰서 앞장선 부대가 지나가게 둔다 */
    const p = slot(S, q, lead, walls), d = dist(q, p), seen = A.fly || World.free(x, y, p.x, p.y, A.fat ? World.BODY * .9 : World.SLIM), on = dist(q, lead) > helm.back + 3 ? lead : p, to = seen ? p : World.guide(x, y, on.x, on.y, A.fat);
    const { u, v } = seen && lead.helm || { u: 0, v: 0 }, L = dist(to, q) || 1, ex = (to.x - x) / L, ey = (to.y - y) / L, w = Math.min(d * 1.5, ex * u + ey * v < 0 ? q.pace * .8 : A.speed);
    /* 가려는 쪽이 자주 바뀌어도 떨지 않게, 가던 걸음을 섞어서 천천히 돌린다 */
    const dx = helm.u * .6 + (u + ex * w) * .4, dy = helm.v * .6 + (v + ey * w) * .4, D = Math.hypot(dx, dy);
    if (D > .05) { shove(q, dx / D, dy / D, Math.min(D, A.speed * 1.3) * k * DT, A, walls, ALL, !seen); q.pace = Math.max(q.pace, D * .9); }
  }
  helm.u = (q.x - x) / DT; helm.v = (q.y - y) / DT;
}
/* 민 쪽을 가로막은 것 너머로 난 길이 있으면 그 너머의 자리. 다리와 여울은 어귀가 좁아서 손가락으로 꼭 맞추기 어렵고, 탈것은 몸이 넓어서 맞추어도 못 들어선다.
   열 걸음 안에 닿는 데서만 찾고, 눌러 보냈을 때 한참 돌아가는 자리면 아니다 */
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
function beyond(q, x, y, fat, walls) {
  const from = World.cell(q.x, q.y), seen = new Set([from]);
  for (let n = 0, ring = [from]; n < 10; n++) {
    const next = [];
    for (const c of ring) {
      const i = c % N, j = (c - i) / N, a = i - q.x, b = j - q.y;
      if (a * x + b * y > 4 && Math.abs(a * y - b * x) < 2.5 && !(fat && World.snug[c]) && !walls.some(w => inside({ x: i, y: j }, w, fat))) return stretch(World.trace(q.x, q.y, i, j, fat)) < Math.hypot(a, b) * 1.6 + 2 ? { x: i, y: j } : null;
      for (const [u, v] of AROUND) {
        const k = (j + v) * N + i + u;
        if (i + u < 0 || j + v < 0 || i + u > E || j + v > E || seen.has(k) || !World.open[k] || !World.open[j * N + i + u] || !World.open[(j + v) * N + i]) continue;
        seen.add(k); next.push(k);
      }
    }
    ring = next;
  }
  return null;
}
/* 부대가 온 길을 거꾸로 적는다. 걸어온 자취 다음은 모이는 자리로 돌아가는 길이다 */
function wake(S, q, fat) {
  const old = q.trail[0] || q, camp = campOf(S, q);
  return [{ x: q.x, y: q.y }, ...q.trail.slice().reverse(), ...World.trace(old.x, old.y, camp.x, camp.y, fat).reverse()];
}
/* 손을 떼면 그 자리에 선다. 앞 부대부터 차례로 정해서, 선로 위거나 서로 포개졌으면 온 길로 조금 물러난다. 아직 줄에 못 든 부대는 마저 쫓아와서 선다 */
function rest(S, list, walls) {
  for (const q of list) {
    const { helm } = q, { fly, fat, sight } = arm(S, q), lead = S.squads.find(o => o.id === helm.lead) || q, late = lead !== q && dist(q, slot(S, q, lead, walls)) > 1.6, foe = target(S, q, sight), L = foe ? dist(foe, q) : 0;
    const face = L > .1 ? { x: (foe.x - q.x) / L, y: (foe.y - q.y) / L } : late ? lead.dir : q.dir, path = fly ? [q, q] : !late ? wake(S, q, fat) : dist(q, lead) > helm.back + 3 ? World.trace(q.x, q.y, lead.x, lead.y, fat) : wake(S, lead, fat);
    const to = place(S, q, path, late ? helm.back : 0, walls, list, face);
    q.helm = null;
    if (dist(q, to) > .3) depart(S, q, 'move', to, { bold: 1, aim: face, look: face }); else halt(S, q, { x: q.x + face.x, y: q.y + face.y });
  }
}
/* (x, y)에 몸 너비 w로 설 수 있는가 */
const roomy = (x, y, w) => [[0, 0], [w, 0], [-w, 0], [0, w], [0, -w], [w * .7, w * .7], [-w * .7, w * .7], [w * .7, -w * .7], [-w * .7, -w * .7]].every(([a, b]) => !World.blocked(x + a, y + b));
/* 민 쪽으로 d만큼 간다. 막혔으면 turns에 적힌 각만큼 비껴 보며 둘레를 타고 간다.
   lean은 지난번에 비낀 쪽이고 kept는 그 쪽을 지킨 틱 수다. 그쪽부터 보고, 비끼는 쪽을 바꾼 지 얼마 안 됐으면 다시 바꾸지 않아야 막다른 데서 좌우로 떨지 않는다. 꼼짝 못 하면 false다 */
function shove(q, x, y, d, { fly, fat }, walls, turns, slim) {
  const { helm } = q, { lean } = helm, sides = helm.kept > R.tps / 2 ? [lean, -lean] : [lean];
  if (fly) { q.x = Math.max(1, Math.min(E - 1, q.x + x * d)); q.y = Math.max(1, Math.min(E - 1, q.y + y * d)); return true; }
  /* 처음부터 비좁은 데에 섰거나 건물 곁에 붙어 있었으면 거기서 빠져나오게 둔다. slim이면 길을 찾아 가는 중이라 다리처럼 몸이 꽉 끼는 데도 지나간다 */
  const body = fat ? World.BODY : World.SLIM, w = !slim && [body, body / 2].find(w => roomy(q.x, q.y, w)) || 0, rest = walls.filter(v => !inside(q, v, fat)), ok = (a, b) => roomy(a, b, w) && !rest.some(v => inside({ x: a, y: b }, v, fat));
  for (const a of turns) for (const s of a ? sides : [lean]) {
    const c = Math.cos(a), n = Math.sin(a) * s, u = x * c - y * n, v = x * n + y * c, k = d * Math.max(.45, c);
    if (![.4, .2].every(k => ok(q.x + u * k, q.y + v * k)) || !ok(q.x + u * k, q.y + v * k)) continue;
    q.x += u * k; q.y += v * k;
    if (s !== lean) { helm.lean = s; helm.kept = 0; }
    return true;
  }
  return false;
}
/* 덩어리가 보는 쪽을 p로 조금씩 돌린다. 한꺼번에 돌면 사람들이 자리를 바꾸느라 손을 떼도 바로 못 쏜다 */
function wheel(q, p) {
  const a = Math.atan2(q.dir.y, q.dir.x), b = Math.atan2(p.y - q.y, p.x - q.x), d = ((b - a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI, n = a + Math.max(-.09, Math.min(.09, d));
  q.dir = { x: Math.cos(n), y: Math.sin(n) };
}
function stepSquad(S, q, walls, ev) {
  if (q.team > 1) return;
  const A = arm(S, q), t = S.teams[q.team], men = menOf(S, q), x = q.x, y = q.y, camp = campOf(S, q);
  /* 뒤처진 사람이 있으면 걸음을 늦춘다. 멈춰 서서 기다리면 명령을 못 들은 것처럼 보인다 */
  const drag = q.st !== 'hold' && men.some(m => dist(m, q) > (q.kind === 'rifle' ? 3.4 : 6.6)) ? .4 : 1;
  if (q.st === 'hold') {
    /* 싸움이 끝나면 가던 길을 마저 간다 */
    const calm = !men.some(m => m.at);
    q.quiet = calm ? q.quiet + DT : 0;
    /* 앞세운 부대가 뒤늦게 와서 자리가 겹치면 비켜 선다. 싸우는 도중에는 자리를 바꾸지 않는다. 옮긴 자리는 처음부터 다시 다진다 */
    if (q.row && q.quiet > 1 && S.tick % 10 === 0) {
      const all = crowd(S, q, walls), now = room(q.row, all), row = now < -.2 && park(S, q, walls);
      if (row && room(row, all) > now + .2) { q.row = row; q.dug = 0; }
    }
    /* 조용할 때만 자리를 다진다. 싸움이 붙은 뒤에는 그때까지 다진 만큼으로 싸운다 */
    if (calm && t.era >= R.dig.from && q.dug < 1 && (q.dug += DT / R.dig.sec / trait(t, 'dig')) >= 1) { q.dug = 1; ev.push({ k: 'dug', team: q.team, kind: q.kind, squad: q.id, x: q.x, y: q.y }); }
    if (q.prey && !stands(S.teams[1 - q.team].site[walled(q.prey)])) q.prey = 0;
    if (q.to && q.quiet > .9) depart(S, q, 'move', q.to, q);
  } else if (q.st === 'steer') {
    q.dug = 0; q.side = 0;
    drive(S, q, A, walls, drag); track(q);
    wheel(q, target(S, q, A.sight) || { x: q.x + q.helm.x, y: q.y + q.helm.y });
  } else {
    q.dug = 0; q.side = sidle(S, q, walls);
    if (q.via && dist(q, q.via) < 2) q.via = q.way = null;
    const foe = q.st === 'move' && target(S, q, A.near), on = q.way || q.to;
    const v = (q.st === 'back' ? A.back : (q.pace || A.speed) * lane(S, q)) * drag;
    if (q.bold && !target(S, q, A.range)) q.bold = 0;
    if (!q.bold && bars(q, foe, on)) halt(S, q, foe);
    else if (A.fly ? soar(q, q.to, v) : walk(q, q.via || q.to, walls, v, A.fat, A.fat || q.road)) {
      const home = dist(q, camp) < 1, lead = escort(S, q), { look } = q;
      /* 볼 적이 없으면 대포는 앞에 선 소총 부대 쪽을 본다 */
      q.to = q.flag = null; halt(S, q, target(S, q, A.sight) || (home ? { x: q.x, y: q.y + (q.team ? 1 : -1) } : look ? { x: q.x + look.x, y: q.y + look.y } : lead && dist(lead, q) < 4 ? lead : null));
    }
    const L = Math.hypot(q.x - x, q.y - y);
    if (L > .02 && q.st !== 'hold') q.dir = { x: (q.x - x) / L, y: (q.y - y) / L };
    track(q);
  }
  /* 모이는 자리에 서 있으면 다친 사람이 낫고, 뽑은 건물이 남아 있으면 값을 내고 빈자리를 채운다 */
  if (q.st !== 'hold' || dist(q, camp) > 3.5 || men.some(m => m.at)) { q.fill = 0; return; }
  for (const m of men) m.hp = Math.min(A.hp, m.hp + A.hp / 6 * DT);
  const from = t.site[FROM[q.kind]];
  if (!from.lvl || men.length >= full(q.team, q.kind) || lacks(t, A.refill)) { q.fill = 0; return; }
  if ((q.fill += DT / A.fillSec / trait(t, 'muster')) < 1) return;
  q.fill = 0; pay(t, A.refill);
  let i = 0; while (men.some(m => m.i === i)) i++;
  enlist(S, q, i, porch(t, FROM[q.kind]), men.length === full(q.team, q.kind) - 1 && unaided(S, q) ? 1 : 0);
  ev.push({ k: 'refill', team: q.team, kind: q.kind, squad: q.id, cost: A.refill });
}
/* 얼마나 다치는가. by는 때린 쪽이다. 병과끼리 물고 물리고, 총알은 걷는 사람에게 더 아프고 장갑에는 약하다.
   포탄은 걷는다고 더 아프지 않아서, 움직이면 덜 맞는다 */
function wound(S, e, dmg, by) {
  /* 등은 누가 때려도 똑같이 부서진다 */
  if (e.on !== undefined) { e.hp -= dmg; e.hit = S.tick; e.by = by.team; return; }
  dmg *= by.edge && by.edge[e.sq ? e.kind : 'miner'] || 1;
  if (e.sq && !by.shell) { const A = arm(S, e); dmg *= (e.st === 'walk' ? A.hurt : 1) * A.skin; }
  /* 참호 속에 있으면 총알에도 포탄에도 덜 다친다. 전차는 참호를 깔아뭉갠다 */
  if (e.kind === 'rifle' && !by.crush) dmg *= dug(S, S.squads.find(q => q.id === e.sq), 'guard');
  if (e.kind === 'loco') S.loco.by = by.team;
  e.hp -= dmg;
}
/* 기지나 건물을 때린다. id는 어느 것인가 */
function batter(S, from, id, dmg, ev) {
  const t = S.teams[1 - from], b = walled(id);
  if (!b) { t.hp = Math.max(0, t.hp - dmg); t.hit = S.tick; if (!t.hp) win(S, from, ev); return; }
  const s = t.site[b];
  if (!stands(s)) return;
  s.hp -= dmg; s.hit = S.tick;
  if (s.hp <= 0) raze(S, 1 - from, b, ev, from);
}
/* p로 가려면 지금 어디를 보고 걸어야 하는가. 곧장 못 가면 부대가 지나온 길을 따라간다. 부대 한가운데가 걸어간 길이라 반드시 갈 수 있다.
   제 곁의 자취보다 앞의 것만 보고 가야 되돌아가지 않는다. hunt는 부대를 떠나 상대에게 달려드는 때라서 제 길을 따로 찾는다.
   부대가 섰으면 갈 자리가 정해져 있으니 그때도 길을 찾는다. 자취를 보고 가면 좁은 데서 자취와 제자리 사이를 끝없이 오간다 */
function heading(q, m, p, fat, hunt) {
  const wide = fat ? [World.BODY * .9, World.SLIM] : [World.SLIM], path = q.trail.concat({ x: q.x, y: q.y }), last = path.length - 1;
  for (const w of wide) if (World.free(m.x, m.y, p.x, p.y, w)) return p;
  if (hunt || q.st === 'hold') return World.guide(m.x, m.y, p.x, p.y, fat);
  /* 옆으로 벌려 설 데가 없으면 설 자리도 지나온 길 위에 있다. 그때는 길을 되짚어 간다 */
  let at = 0, to = last, bd = 1e9, pd = .5;
  path.forEach((t, i) => { const d = dist(t, m), e = dist(t, p); if (d <= bd) { bd = d; at = i; } if (e <= pd) { pd = e; to = i; } });
  if (at === to && bd < .35) return p;
  const s = to < at ? -1 : 1;
  for (const w of wide) for (let i = to; i !== at; i -= s) if (World.free(m.x, m.y, path[i].x, path[i].y, w)) return path[i];
  return bd < 1 ? path[at === to ? at : at + s] : World.guide(m.x, m.y, path[to].x, path[to].y, fat);
}
/* p 쪽으로 한 걸음. 간 거리를 돌려준다. 나무, 바위, 물, 건물은 넘지 않는다. 어쩌다 끼어서 2초 넘게 꼼짝 못 하면 그때만 빠져나오게 둔다 */
function stride(S, q, m, p, v, walls, hunt) {
  const { fly, fat } = arm(S, q), stuck = m.jam > 2 * R.tps, d = dist(m, p), to = fly || stuck || d < .05 ? p : heading(q, m, p, fat, hunt);
  const L = dist(m, to), k = L > .01 ? Math.min(L, v) / L : 0, x = m.x, y = m.y, dx = to.x - x, dy = to.y - y, ok = (x, y) => World.open[World.cell(x, y)];
  m.x += dx * k; m.y += dy * k; m.st = 'walk';
  if (!fly && !stuck) {
    skirt(m, dx, dy, v, walls, fat);
    if (!ok(m.x, m.y) && ok(x, y)) { if (ok(m.x, y)) m.y = y; else if (ok(x, m.y)) m.x = x; else { m.x = x; m.y = y; } }
  }
  const gone = Math.hypot(m.x - x, m.y - y);
  m.jam = stuck ? d < .3 ? 0 : m.jam : d > .8 && gone < v * .3 ? m.jam + 1 : 0;
  if (Math.abs(dx) > L * .25) m.face = dx > 0 ? 1 : -1;
  return gone;
}
/* 부대끼리 길이 겹치면 걷는 탈것이 옆으로 조금씩 비켜서 포개지지 않는다. 다 와서 제자리에 들어갈 때는 비키지 않는다. 안 그러면 언제까지나 맴돈다 */
function jostle(S, m, A, v, walls) {
  let x = 0, y = 0;
  for (const o of S.men) if (o !== m && o.team === m.team && o.kind !== 'rifle') {
    const dx = m.x - o.x, dy = (m.y - o.y) / .85, d = Math.hypot(dx, dy);
    if (d < 1.35 && !arm(S, o).fly) { const k = (1.35 - d) / (d || 1); x += (dx || (m.id < o.id ? -.1 : .1)) * k; y += dy * k; }
  }
  const L = Math.hypot(x, y);
  if (!L) return;
  const k = Math.min(L, v * .75) / L, p = { x: m.x + x * k, y: m.y + y * k * .85 }, c = World.cell(p.x, p.y);
  if (World.open[c] && !(A.fat && World.snug[c]) && !walls.some(w => inside(p, w, A.fat))) { m.x = p.x; m.y = p.y; }
}
/* 칼을 든 기병. 서서 쏘지 않고 상대에게 달려들었다가 끝나면 제자리로 돌아온다 */
function slash(S, m, q, A, walls, ev) {
  /* 싸우던 데서 떠나라고 했으면 지나는 길에 닿는 상대만 벤다. 안 그러면 부대는 가는데 말은 남는다 */
  const e = q.st === 'back' ? null : target(S, q, q.bold || q.st === 'steer' ? Math.min(A.range, 2.2) : A.range, m), c = e ? rimOf(e, m) : post(S, q, m, walls), d = dist(m, c);
  m.at = e ? e.id : 0;
  if (d > .07) {
    const v = (e ? A.back : (q.st === 'back' ? A.back : q.pace || A.speed) * (1 + Math.min(.8, d * .6))) * DT;
    m.run += stride(S, q, m, c, v, walls, !!e);
    if (!e && (q.st !== 'hold' || d > 1.5)) jostle(S, m, A, v, walls);
  }
  else { m.st = e ? 'aim' : 'stand'; if (!e) { m.x = c.x; m.y = c.y; m.run = 0; if (Math.abs(q.dir.x) > .3) m.face = q.dir.x > 0 ? 1 : -1; } }
  m.t += DT * (S.teams[m.team].boon > S.tick ? 2 : 1);
  if (!e || d > .45 || m.t < A.gap) return;
  const dmg = A.dmg * (m.run > 2.5 ? A.charge : 1);
  m.t = 0; m.run = 0; m.face = e.x < m.x ? -1 : 1;
  ev.push({ k: 'slash', team: m.team, man: m.id, x: m.x, y: m.y, face: m.face, tx: e.x, ty: e.y, foe: e.team, unit: e.id });
  if (e.id < 0) batter(S, m.team, e.id, dmg * A.wall, ev); else wound(S, e, dmg, { team: m.team, edge: A.edge });
}
/* 의무병. 부대가 서면 가장 많이 다친 사람 곁으로 가서 한 명씩 낫게 한다. 고치던 사람은 웬만큼 나을 때까지 놓지 않는다 */
function tend(S, m, q, A, walls) {
  const hurt = q.st === 'hold' ? menOf(S, q).filter(e => e !== m && e.hp > 0 && e.hp < A.hp).sort((a, b) => a.hp - b.hp || a.id - b.id) : [];
  let e = hurt.find(v => v.id === m.pal);
  if (!e || (e.hp > A.hp * .6 && hurt[0].hp < A.hp * .4)) e = hurt[0];
  m.pal = e ? e.id : 0; m.at = 0;
  const by = e && { x: e.x - q.dir.x * .5 + (e.x < q.x ? .3 : -.3), y: e.y - q.dir.y * .5 + .06 }, c = !e ? post(S, q, m, walls) : World.open[World.cell(by.x, by.y)] ? by : { x: e.x, y: e.y }, d = dist(m, c);
  if (d > .07) stride(S, q, m, c, (q.st === 'back' ? A.back : q.pace || A.speed) * (1 + Math.min(.8, d * .6)) * DT, walls);
  else { m.x = c.x; m.y = c.y; m.st = e ? 'aid' : 'stand'; if (e) m.face = e.x < m.x ? -1 : 1; else if (Math.abs(q.dir.x) > .3) m.face = q.dir.x > 0 ? 1 : -1; }
  if (e && d < .4) e.hp = Math.min(A.hp, e.hp + R.aid.heal * DT);
}
/* 상대 바로 옆, 내가 달려온 쪽 */
const rimOf = (e, m) => { const L = dist(e, m) || 1, k = Math.min(1, .7 / L); return { x: e.x + (m.x - e.x) * k, y: e.y + (m.y - e.y) * k }; };
/* 다음 한 발까지 기다리는 시간. 새로 겨눌 때는 aim초, 쏘던 탄이 남았으면 gap초다 */
const lag = (A, m) => m.n < A.clip ? A.gap : A.aim;
function stepMan(S, m, walls, ev) {
  if (m.hp <= 0 || m.kind === 'loco' && S.loco.a > 0) return;
  const q = S.squads.find(s => s.id === m.sq), A = arm(S, q);
  if (m.aid) return tend(S, m, q, A, walls);
  if (A.melee) return slash(S, m, q, A, walls, ev);
  const p = post(S, q, m, walls), d = dist(m, p), going = q.st !== 'hold' || d > .07, dt = m.team < 2 && S.teams[m.team].boon > S.tick ? DT * 2 : DT;
  if (going) {
    /* 뒤처졌으면 조금 서둘러 걷는다. 걸으면서 못 쏘는 무기도 걷는 동안 탄은 재고, 멈춘 지 set초면 첫 발이 나간다. 늦게 쏘면 옮길 때마다 손해라 명령을 내리기가 겁난다 */
    const v = (q.st === 'back' ? A.back : q.pace || A.speed) * (1 + Math.min(.8, d * .6)) * DT;
    stride(S, q, m, p, v, walls);
    if (m.kind !== 'rifle' && !A.fly && (q.st !== 'hold' || d > 1.5)) jostle(S, m, A, v, walls);
    if (!A.roam) { if (m.load > 0 && (m.load -= dt) <= 0) m.n = A.clip; m.t = lag(A, m) - A.set; m.at = 0; return; }
  } else { m.x = p.x; m.y = p.y; }
  if (m.load > 0 && (m.load -= dt) <= 0) m.n = A.clip;
  const e = target(S, q, A.range * dug(S, q, 'reach'), m);
  m.at = e ? e.id : 0;
  if (!going) m.st = m.load > 0 ? 'load' : e ? 'aim' : 'stand';
  if (e) m.face = e.x < m.x ? -1 : 1; else if (!going && Math.abs(q.dir.x) > .3 && q.team < 2) m.face = q.dir.x > 0 ? 1 : -1;
  /* 쓰다 남은 탄은 쉴 때 채워 둔다 */
  if (!e && m.n < A.clip && m.load <= 0) m.load = A.load;
  if (!e || m.load > 0) { m.t = Math.min(m.t + dt, 0); return; }
  /* 첫 발은 겨눈 다음에 쏘고, 한꺼번에 쏘지 않고 차례로 번진다. 이어지는 발은 gap초마다 나간다 */
  if ((m.t += dt) < lag(A, m) + (m.n < A.clip ? 0 : m.i * .11)) return;
  m.t = 0; m.shown = S.tick + 1.6 * R.tps;
  if (--m.n <= 0) m.load = A.load * (A.steady && S.tick - q.since > 4 * R.tps ? A.steady : 1);
  ev.push({ k: 'shot', team: m.team, arm: m.kind, line: m.line, man: m.id, x: m.x, y: m.y, face: m.face, tx: e.x, ty: e.y, foe: e.team, unit: e.id });
  if (A.shell) S.shells.push({ team: m.team, x: e.x, y: e.y, wall: Math.min(0, e.id), dmg: A.dmg * (e.id < 0 ? A.wall : 1), t: A.shell, edge: A.edge, crush: A.crush });
  else if (e.id < 0) batter(S, m.team, e.id, A.dmg * A.wall, ev);
  else wound(S, e, A.dmg, { team: m.team, edge: A.edge });
}
/* 날아가던 포탄이 떨어진다. 쏠 때 보던 자리에 떨어지므로 그사이 움직인 부대는 덜 맞는다 */
function land(S, ev) {
  for (const s of S.shells) if ((s.t -= DT) <= 0) {
    if (s.wall) batter(S, s.team, s.wall, s.dmg, ev);
    else for (const e of S.men.concat(S.units, S.lamps.filter(l => l.on))) if (e.team !== s.team && !e.hid && !(e.sq && arm(S, e).fly)) { const d = far(e, s); if (d < R.blast.r) wound(S, e, s.dmg * (d < R.blast.core ? 1 : R.blast.rim), { team: s.team, edge: s.edge, shell: true, crush: s.crush }); }
    ev.push({ k: 'burst', team: s.team, x: s.x, y: s.y, wall: s.wall });
  }
  S.shells = S.shells.filter(s => s.t > 0);
}
/* 쓰러진 사람을 치우고, 아무도 안 남은 부대는 없앤다 */
function bury(S, ev) {
  const dead = e => e.hp <= 0;
  for (const e of S.men.filter(dead)) ev.push({ k: 'fall', team: e.team, man: 1, arm: e.kind, line: e.line, aid: e.aid, unit: e.id, x: e.x, y: e.y, face: e.face });
  for (const u of S.units.filter(dead)) {
    const l = u.wick && S.lamps.find(v => v.id === u.wick);
    if (l && !l.on) douse(S, l);
    if (!u.wick) { release(S, u); S.teams[u.team].lost++; }
    ev.push({ k: 'fall', team: u.team, man: 0, wick: u.wick, unit: u.id, x: u.x, y: u.y, face: u.face });
  }
  S.men = S.men.filter(e => !dead(e)); S.units = S.units.filter(u => !dead(u));
  for (const l of S.lamps.filter(dead)) { douse(S, l); S.teams[l.team].rest.lamp = S.tick + R.ai.lampRest * R.tps; ev.push({ k: 'broke', team: l.team, x: l.x, y: l.y, by: l.by }); }
  for (const q of S.squads.slice()) if (!menOf(S, q).length) {
    S.squads.splice(S.squads.indexOf(q), 1);
    if (q.team < 2) S.teams[q.team].rest[q.kind] = S.tick + R.ai.redraft * R.tps;
    ev.push({ k: 'wiped', team: q.team, kind: q.kind, squad: q.id, ore: q.ore, x: q.x, y: q.y });
    if (q.kind !== 'loco') continue;
    const L = S.loco;
    S.teams[L.by].boon = S.tick + R.loco.boon * R.tps;
    for (const m of S.men) if (m.team === L.by) m.hp = arm(S, m).hp;
    ev.push({ k: 'boon', team: L.by, side: L.side, x: q.x, y: q.y });
    S.loco = { side: 1 - L.side, due: S.tick + R.loco.gap * R.tps };
  }
}

/* ---------- 장갑열차 ---------- */
/* 역에 선 열차의 i번째 칸. a는 역까지 남은 거리다 */
const car = (side, a, i) => World.berth(side, a + .6 + i * R.loco.span);
/* 부대가 열차를 치러 갈 때 설 자리. 선로 안쪽이다 */
const depot = side => { const b = car(side, 0, 1), k = side ? -1 : 1; return World.nearest(b.x + k * 1.6, b.y + k * 3); };
function rails(S, ev) {
  const L = S.loco;
  let q = S.squads.find(s => s.kind === 'loco');
  if (!q) {
    if (S.tick < L.due) return;
    L.a = R.loco.from; L.by = 0;
    q = squad(S, 2, 'loco', car(L.side, L.a, 1), -1);
    for (let i = 0; i < R.loco.cars; i++) enlist(S, q, i, car(L.side, L.a, i));
    ev.push(Object.assign({ k: 'loco', team: 2, side: L.side }, car(L.side, 0, 1)));
  }
  if (!L.a) return;
  /* 역에 다가올수록 느려진다 */
  L.a = Math.max(0, L.a - Math.max(.5, R.loco.speed * Math.min(1, L.a / 4)) * DT);
  Object.assign(q, car(L.side, L.a, 1), { since: S.tick });
  for (const m of menOf(S, q)) Object.assign(m, car(L.side, L.a, m.i));
}

/* ---------- 적 ---------- */
/* 적 부대. 먼저 자기 땅 금맥을 되찾고, 그다음에는 우리가 석탄이나 금을 캐는 곳 가운데 저희 쪽에서 가까운 데부터 치고,
   때가 되면 우리 기지로 온다. 대포는 소총 부대를 따라다니고, 기병은 따로 나가 우리 기지에서 가장 먼 일터를 덮친다 */
function general(S, give) {
  const t = S.teams[1], a = R.ai, sec = S.tick / R.tps, main = ['rifle', 'gun'], few = squadsOf(S, 1).length + a.behind <= squadsOf(S, 0).length;
  for (const [n, kind] of KINDS.entries()) {
    /* 둘째 부대는 우리 부대가 behind만큼 더 많을 때만 뽑는다. 느긋하게 두는 사람에게 떼로 몰려오지 않게 한다 */
    const have = squadsOf(S, 1, kind);
    if ((!have.length || (few && have.length < R.corps)) && sec >= a.draftAt[kind] && S.tick >= t.rest[kind] && t.drill[kind] < 0 && t.site[FROM[kind]].lvl && !lacks(t, ARMY[t.nation][kind][0][t.era].cost)) give('draft', { kind, line: taste(S, kind, n + have.length) });
    for (const v of have) if (v.fork) give('branch', { kind, squad: v.id, line: taste(S, kind, n + v.no, v) });
  }
  cavalry(S, give);
  const q = squadOf(S, 1), g = squadOf(S, 1, 'gun');
  if (!q) { if (g && g.st !== 'back' && dist(g, campOf(S, g)) > 2.5) give('retreat', { kind: 'gun' }); return; }
  const men = menOf(S, q), home = dist(q, campOf(S, q)) < 2.5, march = p => give('march', { kind: main, x: p.x, y: p.y });
  if (q.st === 'back') return;
  /* 우리 기지를 bite만큼 때렸거나 한자리에서 tire초 넘게 맞붙어 있으면 물러났다가 다시 온다. 눌러앉으면 느긋하게 두는 사람이 되돌릴 틈이 없다 */
  if (!home && (men.length < 3 || (q.toll && S.teams[0].hp < q.toll - a.bite) || (q.st === 'hold' && S.tick - q.since > a.tire * R.tps))) { q.toll = 0; return give('retreat', { kind: main }); }
  if (q.to || men.some(m => m.at)) return;
  /* 보이는 부대에는 다가가고, 기지가 맞으면 돌아와 막는다 */
  const foe = S.men.filter(m => !m.team && far(m, q) < arm(S, q).sight + 2 && !veiled(S, m))[0];
  if (foe) return march(foe);
  if (t.hit && S.tick - t.hit < 4 * R.tps && far(q, t.base) > 6) return march({ x: t.base.x, y: t.base.y + 3 });
  const hurt = BUILDS.map(b => t.site[b]).find(s => s.hit && S.tick - s.hit < 4 * R.tps && far(q, s) > 5);
  if (hurt) return march(hurt);
  if (men.length < a.men.rifle && home && !lacks(t, arm(S, q).refill)) return;
  if (S.tick - q.since < (home ? 4 : a.stay) * R.tps) return;
  if (men.length < a.men.rifle - 1) return march(campOf(S, q));
  /* 등이 우리 부대를 비추면 그리로 마중 나간다. 등부터 부수면 모르게 다가갈 수 있다 */
  const lit = S.lamps.find(l => l.team && l.on && S.men.some(m => !m.team && far(m, l) < R.sight.lamp[t.era] && !veiled(S, m)));
  if (lit) return march(lit);
  const camp = S.squads.filter(s => s.ore >= 0 && S.ores[s.ore].side === 1 && menOf(S, s).length < 5).sort((c, d) => menOf(S, c).length - menOf(S, d).length)[0];
  if (camp) return march(S.ores[camp.ore]);
  /* 우리가 한참 내버려 둔 장갑열차는 적이 챙긴다 */
  const rail = S.squads.find(s => s.kind === 'loco');
  if (rail && g && t.era && sec >= a.locoAt && S.tick - rail.since > 50 * R.tps) return march(depot(S.loco.side));
  if (sec >= a.siegeAt) { q.toll = S.teams[0].hp; return march({ x: S.teams[0].base.x, y: S.teams[0].base.y - 3.4 }); }
  /* 우리 땅의 일터를 한 군데 치고 나면 가운데로 물러났다가 다시 온다. 잇달아 치면 느긋하게 두는 사람이 숨 돌릴 틈이 없다 */
  const mid = { x: GOLD.x, y: GOLD.y - 3.6 };
  march(q.y > GOLD.y + 4 ? mid : digs(S, sec).concat(outposts(S, sec)).sort((o, p) => dist(o, RALLY[1].rifle) - dist(p, RALLY[1].rifle))[0] || mid);
}
/* 우리가 캐고 있는 석탄과 금, 그리고 기지에서 멀리 내다 지은 건물 */
const digs = (S, sec) => sec < R.ai.raidAt ? [] : S.ores.filter(o => !IRON(o) && o.slots.some(s => s.by && S.units.some(u => u.id === s.by && !u.team)));
const outposts = (S, sec) => sec < R.ai.raidAt ? [] : BUILDS.map(b => S.teams[0].site[b]).filter(s => stands(s) && afield(S.teams[0], s));
/* 적이 고르는 갈래. 열린 것 가운데 배치마다 다르게 고른다. 대전차병은 우리에게 대포나 기병이 있을 때만 뽑는다 */
const taste = (S, kind, n, q) => { const list = choices(S, 1, kind, q).filter(l => !(ARMY[S.teams[1].nation][kind][l][S.teams[1].era].edge || {}).gun || kind !== 'rifle' || squadOf(S, 0, 'gun') || squadOf(S, 0, 'horse')); return list[(S.map + n) % list.length] || 0; };
function cavalry(S, give) {
  const h = squadOf(S, 1, 'horse'), a = R.ai;
  if (!h || h.st === 'back') return;
  const men = menOf(S, h), home = dist(h, campOf(S, h)) < 2.5, wait = S.tick - h.since, us = S.teams[0];
  /* 폭격기는 광부를 못 맞힌다. 우리 기지로 날아와 폭탄을 두 번 쏟고 돌아간다 */
  if (arm(S, h).shell) {
    if (!home && (men.length < 2 || (h.st === 'hold' && wait > 11 * R.tps))) give('retreat', { kind: 'horse' });
    else if (home && h.st === 'hold' && men.length > 1 && wait > 25 * R.tps) give('march', { kind: 'horse', x: us.base.x, y: us.base.y });
    return;
  }
  /* 한 번 나와서 광부 둘을 베면 돌아간다. 일터 하나가 통째로 쓸려 나가면 되살리기 어렵다 */
  if (!home && us.lost - h.toll >= a.prey) return give('retreat', { kind: 'horse' });
  if (h.to || h.st !== 'hold' || men.some(m => m.at) || wait < (home ? 15 : 7) * R.tps) return;
  if (men.length < 2 || !home) { if (!home) give('retreat', { kind: 'horse' }); return; }
  const o = digs(S, 1e9).sort((c, d) => dist(d, S.teams[0].base) - dist(c, S.teams[0].base))[0];
  if (o) { h.toll = us.lost; give('march', { kind: 'horse', x: o.x, y: o.y }); }
}
/* 쉬운 적. 1초에 한 번 생각한다. 정해 둔 때가 되면 건물을 하나씩 짓고, 석탄과 금에 한 명씩 더 보내고, 느지막이 시대를 올린다 */
function think(S, ev) {
  if (S.tick % R.tps) return;
  const t = S.teams[1], a = R.ai, sec = S.tick / R.tps, due = (from, gap) => sec >= from && (sec - from) % gap === 0, give = (k, more) => apply(S, Object.assign({}, more, { k, team: 1 }), ev);
  /* 계획에서 아직 안 한 것. 지은 것이 무너졌으면 그것부터 다시 짓는다. 지을 때가 됐는데 값이 모자라면 광부를 뽑지 않고 모은다 */
  const left = Object.fromEntries(BUILDS.map(b => [b, t.site[b].lvl + (t.site[b].up >= 0 ? 1 : 0)])), next = a.plan.find(([, b]) => left[b]-- <= 0), save = next && sec >= next[0] && t.site[next[1]].up < 0 && !early(t, next[1]);
  if (save) { const b = next[1], p = !lacks(t, price(t, b)) && (t.site[b].x !== null ? t.site[b] : pitch(S, b)); if (p) give('build', { b, x: p.x, y: p.y }); }
  else if (S.tick >= S.aiAt && t.have.iron >= R.cost && myUnits(S, 1).length + t.queue < Math.min(a.cap, cap(t))) { give('train'); S.aiAt = S.tick + a.gap * R.tps; }
  const coal = S.ores.find(o => COAL(o) && o.side === 1), vein = S.ores.find(o => isGold(o) && o.side === 1 && usable(S, o)), gold = vein || S.ores[S.ores.length - 1];
  for (const [o, from, men] of [[coal, a.coalAt, 2], [gold, a.goldAt, vein ? 2 : a.goldMen]]) if (due(from, a.sendGap) && t.alarm[o.id] <= S.tick && crew(S, 1, o.id).used < men) give('send', { ore: o.id });
  /* 1차 대전까지는 때가 되면 먼저 올리고, 그 뒤로는 우리보다 앞서 가지 않는다. 느긋하게 두는 사람이 한 시대 낡은 총으로 맞서는 일이 없게 한다 */
  if (sec >= a.era[t.era] && t.era < Math.max(1, S.teams[0].era) && t.site.shop.lvl && t.study < 0 && !lacks(t, R.era.cost[t.era])) give('advance');
  else if (due(a.upAt, a.upGap) && t.site.mill.lvl && R.up[t.lvl] && !early(t, 'up') && t.have.gold >= R.up[t.lvl].gold + 150) give('upgrade');
  /* 등은 정해 둔 자리에 하나씩 세운다. 비추는 데로 우리가 들어서면 안다 */
  if (due(a.lampAt, a.lampGap) && t.have.coal >= 60 && !(S.tick < t.rest.lamp)) {
    const p = a.lamps.find(([x, y]) => !S.lamps.some(l => l.team && Math.hypot(l.x - x, l.y - y) < 5) && !threat(S, 1, { x, y }, 9));
    if (p) give('lamp', { x: p[0], y: p[1] });
  }
  general(S, give);
}

/* 적이 건물 놓을 자리. 저희 터 곁이 먼저고, 미국은 제철소를 탄광 곁에, 독일은 총포 공방을 철길을 따라 앞에 낸다 */
function pitch(S, b) {
  const { nation } = S.teams[1], coal = S.ores.find(o => COAL(o) && o.side === 1), p = nation === 'us' && b === 'mill' ? coal : nation === 'de' && b === 'shop' ? { x: 41, y: 25 } : PLOTS[1].find(v => v.b === b);
  return lots(S, 1).sort((c, d) => dist(c, p) - dist(d, p))[0];
}

/* 우리 눈에 보이는데 적이 없으면 그 일터는 다시 안전하다 */
function calm(S) {
  S.teams.forEach((t, team) => S.ores.forEach(o => {
    if (t.alarm[o.id] > S.tick && !threat(S, team, o, ARMS.rifle[0][0].range + 1) && eyes(S, team).some(e => far(o, e) < e.r)) t.alarm[o.id] = 0;
  }));
}

/* 기지에서 시간이 걸리는 일. 부대와 광부를 뽑고, 시대를 올리고, 짓던 사람이 달아났으면 다른 사람을 붙인다 */
function toil(S, t, team, ev) {
  for (const kind of KINDS) if (t.drill[kind] >= 0 && (t.drill[kind] += DT / R.arms[kind].root.sec / trait(t, 'muster')) >= 1) {
    const b = porch(t, FROM[kind]), q = squad(S, team, kind, b, -1, t.line[kind]);
    t.drill[kind] = -1;
    for (let i = 0; i < full(team, kind); i++) enlist(S, q, i, { x: b.x + (i % 3 - 1) * .4, y: b.y + (i < 3 ? 0 : .3) }, i === full(team, kind) - 1 && unaided(S, q) ? 1 : 0);
    depart(S, q, 'move', campOf(S, q)); ev.push({ k: 'mustered', team, kind, line: q.line, squad: q.id, x: b.x, y: b.y });
  }
  if (t.study >= 0 && (t.study += DT / R.era.sec) >= 1) { t.study = -1; t.era++; equip(S, team); ev.push({ k: 'era', team, era: t.era }); }
  if (S.tick % R.tps === 0) for (const b of BUILDS) {
    const s = t.site[b];
    if (s.up >= 0 && !s.by && !threat(S, team, s, R.miner.fear + 2)) hire(S, team, b);
    if (stands(s) && s.hp < R.site.hp && S.tick - s.hit > R.site.calm * R.tps) s.hp = Math.min(R.site.hp, s.hp + R.site.mend);
  }
  if (burning(t) !== t.lit) { t.lit = !t.lit; ev.push({ k: t.lit ? 'run' : 'stop', team }); }
  if (!t.queue || (t.prog += DT / R.trainSec) < 1 - 1e-9) return;
  t.prog = 0; t.queue--; t.trained++;
  const u = spawn(S, team);
  ev.push({ k: 'born', team, unit: u.id, x: u.x, y: u.y });
}

function step(S, cmds) {
  const ev = [];
  if (S.over >= 0) return ev;
  World.use(S.map, S.lots);
  S.tick++;
  for (const c of cmds || []) apply(S, c, ev);
  think(S, ev);
  rails(S, ev);
  S.teams.forEach((t, team) => toil(S, t, team, ev));
  const walls = solids(S);
  for (const team of [0, 1]) rest(S, squadsOf(S, team).filter(q => q.st === 'steer' && q.helm.at < S.tick), walls);
  for (const q of S.squads) stepSquad(S, q, walls, ev);
  for (const m of S.men) stepMan(S, m, walls, ev);
  land(S, ev);
  bury(S, ev);
  for (const u of S.units) stepUnit(S, u, walls, ev);
  S.units = S.units.filter(u => !u.off);
  if (S.tick % 4 === 0) {
    for (const u of S.units) see(S.teams[u.team], u, R.sight.unit);
    for (const q of S.squads) if (q.team < 2) see(S.teams[q.team], q, gaze(S, q));
    calm(S);
  }
  return ev;
}

const api = { R, ARMS, ARMY, KINDS, OWN, FROM, BUILDS, newGame, step, crew, cap, early, choices, veiled, depot, lacks, burning, price, lots, settle, stands, afield, walled, porch, arm, gaze, myUnits, squadOf, squadsOf, campOf, menOf, guarded, seen, eyes, reach };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
