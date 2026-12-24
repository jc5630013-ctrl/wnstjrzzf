/* 도트 그림. 글자 하나가 점 하나이고, 색은 PAL에 있다. */
const PAL = {
  k: '#1f1020', K: '#3d2638', w: '#fff4e2', s: '#f4b98a', S: '#cf8660',
  r: '#e0483f', R: '#9f2c3a', o: '#ee9440', O: '#ad5a2a', y: '#ffd55e', Y: '#d79a34',
  b: '#4a86c8', B: '#2d5a94', t: '#4fdcc6', T: '#1f958f',
  g: '#cfc6d2', G: '#968b9e', d: '#5f5468', p: '#a672d6', P: '#6b4099',
  n: '#9c6440', N: '#643b2a', l: '#a9dc5c', L: '#649c3a',
};

/* 캐릭터는 모두 오른쪽을 보고 있다. 아래 두 줄(다리)은 LEGS에서 가져와 걷는 모습을 만든다.
   다리 색 b는 캐릭터마다 pal로 바꾼다. */
const LEGS = {
  foot: [
    ['....kbbkbbk.....', '....kNNkNNNk....'],
    ['...kbbk.kbbk....', '...kNk..kNNk....'],
    ['.....kbbbk......', '.....kNNNk......']],
  wheel: [
    ['..kdGdGdGdGk....', '..kkkkkkkkkk....'],
    ['..kGdGdGdGdk....', '..kkkkkkkkkk....'],
    ['..kdGdGdGdGk....', '..kkkkkkkkkk....']],
};
const HERO_ART = {
  miner: { legs: 'foot', tool: 'pick', rows: [
    '................', '.....kkkkkk.....', '....kyyyyyyk....', '...kyyyyyywwk...',
    '...kyyyyyywwk...', '...kYYYYYYYYYk..', '...knnsssssk....', '...knnssskssk...',
    '...knsssssssk...', '....kSSSSSk.....', '....krrbbrk.....', '....krrbbbk.....',
    '....kssbbbk.....', '....kbbbbbk.....'] },
  bomber: { legs: 'foot', tool: 'pick', pal: { b: '#5f5468' }, rows: [
    '................', '.....kkkkkk.....', '....krrrrrrk....', '...krrrrrrrrk...',
    '...krrkkkkkkk...', '...kRRktwktwk...', '...knnkkkkkkk...', '...knnssskssk...',
    '...knsnnnnnsk...', '....knnnnnk.....', '....kddyddk.....', '....kdddddk.....',
    '....kssdddk.....', '....kdddddk.....'] },
  mole: { legs: 'foot', pal: { b: '#8a5a44', n: '#a8735a', N: '#7a4c3a' }, rows: [
    '................', '................', '.....kkkkk......', '....kyyyyyk.....',
    '...kYYYYYYYk....', '...knnnnnnnkk...', '..knnnnknnnnrk..', '..knnnnnnnnrrk..',
    '..knnnnnnwwkk...', '..knNnnnnnnk....', '.knNnnsssnnwk...', '.knNnnsssnnwwk..',
    '.knnnnsssnnwk...', '..knnnnnnnnk....'] },
  robot: { legs: 'wheel', rows: [
    '.......r........', '.......k........', '...kkkkkkkkk....', '..kggggggggGk...',
    '..kgkkkkkkkGk...', '..kgkttkttkGk...', '..kgkkkkkkkGk...', '..kGGGGGGGGdk...',
    '...kkkkkkkkk....', '..koooooooOkkk..', '..koookkooOGgGk.', '..kooOkkooOgGgGk',
    '..koooooooOGgGk.', '..kOOOOOOOOkkk..'] },
  shield: { legs: 'foot', pal: { b: '#968b9e' }, rows: [
    '......rr........', '.....krrkk......', '....kggggggk....', '...kggggggGGk...',
    '...kgggkkkkkk...', '...kggGskskkk...', '...kGGGsssskkk..', '....kGGGGGkwyk..',
    '....kkkkkkgggyk.', '....kggggkgbbgk.', '...kggggGkgBBgk.', '...kgggGGkgyygk.',
    '...kssGGGkgBBgk.', '....kGGGGkkggkk.'], keep: { b: '#4a86c8' } },
  sword: { legs: 'foot', tool: 'blade', pal: { b: '#643b2a' }, rows: [
    '................', '.....kkkkkk.....', '....kOOoooOk....', '...kOooooooOk...',
    '..kkwwwwwwwwk...', '..kwkOosssssk...', '..kkkOosskssk...', '...kkossssssk...',
    '....kkSSSSSk....', '...krkttttk.....', '..krrktttttk....', '..krrktyyttk....',
    '..krRkssttTk....', '...kkkTTTTTk....'] },
  archer: { legs: 'foot', tool: 'bow', pal: { b: '#643b2a' }, rows: [
    '................', '.....kkkkk......', '....klllllk.....', '...kllllllLk....',
    '..klllLkkkkLk...', '..kllLksssskk...', '..kllLksskssk...', '..klLLksssssk...',
    '...kLLkSSSSk....', '....kkllllk.....', '...kNklllllk....', '...kNkNNNNNk....',
    '...kkkssllLk....', '.....kLLLLLk....'] },
  mage: { legs: 'foot', tool: 'staffIce', pal: { b: '#6b4099' }, rows: [
    '.......kk.......', '......kppk......', '.....kppppk.....', '.....kpppPk.....',
    '....kppppyPk....', '..kkpppppppPkk..', '..kPPPPPPPPPPk..', '...kkssssksk....',
    '....kswwwwsk....', '....kwwwwwwk....', '...kpwwwwwPk....', '...kppwwwpPk....',
    '...ksspwppPk....', '...kppppppPk....'] },
  healer: { legs: 'foot', tool: 'staffHeal', pal: { b: '#cfc6d2' }, rows: [
    '................', '.....kkkkkk.....', '....kwwwwwwk....', '...kwwwrrwwwk...',
    '...kwwrrrrwwk...', '..kwwwwrrwwwwk..', '..kwgssssssgk...', '..kwgsssksskk...',
    '..kwgsssssskk...', '...kkSSSSSk.....', '....kwwrwwk.....', '...kwwrrrwwk....',
    '...ksswrwwgk....', '...kwwwwwwgk....'] },
  clock: { legs: 'foot', tool: 'staffTime', pal: { b: '#5f5468' }, rows: [
    '.....kkkkkkk....', '.....kNNNNNk....', '.....kNwwwNk....', '.....kNwkwNk....',
    '.....kNwwkNk....', '...kkkkkkkkkkk..', '....knsssssk....', '....knskyykk....',
    '....knssyyssk...', '....knnnnnsk....', '...kOOwwwOOk....', '...kOOwyyOOk....',
    '...kssOwOOOk....', '...kOOOOOOOk....'] },
};

const ART = {
  slime: [
    '................', '................', '................', '................',
    '................', '......kkkk......', '....kkllllkk....', '...kllwwllllk...',
    '..klllwlllllLk..', '..kllkllllkllk..', '.klllkllllklllk.', '.kllllllllllLLk.',
    '.klllllkkllLLLk.', '.kLLLLLLLLLLLLk.', '..kkkkkkkkkkkk..', '................'],
  bat0: [
    '................', '................', '.kk..........kk.', 'kppk..k..k..kppk',
    'kpppk.kkkk.kpppk', 'kPpppkppppkpppPk', '.kPppppppppppPk.', '..kPpywppwypPk..',
    '...kkppppppkk...', '.....kpwwpk.....', '......kPPk......', '.......kk.......',
    '................', '................', '................', '................'],
  bat1: [
    '................', '................', '................', '................',
    '......k..k......', '......kkkk......', '...kkkppppkkk...', '..kppppppppppk..',
    '.kPppywppwyppPk.', 'kPppPkppppkPppPk', 'kPPk.kpwwpk.kPPk', '.kk...kPPk...kk.',
    '.......kk.......', '................', '................', '................'],
  golem: [
    '....................', '......kkkkkkkk......', '.....kggggggGGk.....', '.....kgGGGGGGdk.....',
    '.....kGrrGGrrdk.....', '.....kGryGGyrdk.....', '..kkkkGGGGGGGdkkkk..', '.kgggkdGkkkkGdkGGGk.',
    'kggGGkkddddddkkGGddk', 'kgGGGkggggggGGkGGGdk', 'kGGGdkgGGGGGGdkGGGdk', 'kGGddkGGGtTGGdkGGddk',
    '.kkkkkGGGTTGGdkkkkk.', 'kGGGdkGGGGGGddkGGGdk', 'kGGGdkddddddddkGGGdk', 'kGddkkkkkkkkkkkkGddk',
    '.kkk.kGGGkkGGGk.kkk.', '.....kGGdkkGGdk.....', '....kGGGdkkGGGdk....', '....kkkkkkkkkkkk....'],
  pick: [
    '...kkkkk....', '..kggggGkk..', '...kkkGGGGk.', '.....kknGGk.', '.....knNkGGk', '....knNk.kGk',
    '...knNk..kGk', '..knNk...kGk', '.knNk....kgk', 'knNk......k.', 'kNk.........', '.k..........'],

  /* 광물: a 밝은 곳, b 가운데, c 어두운 곳. 멀리서도 갈리게 넷의 생김새가 다르다 */
  copper: [
    '................', '................', '......kkkk......', '.....kaaabk.....',
    '....kaabbbck....', '....kabbbbck....', '..kkkbbbbcckkk..', '.kaabkbbcckaabk.',
    'kaabbbkcckaabbck', 'kabbbbckkabbbbck', 'kbbbbcckkbbbbcck', 'kbbbccckkbbbccck',
    '.kkccckk.kkcckk.', '..kkkkk...kkkk..', '................', '................'],
  iron: [
    '................', '................', '.....kkkkkk.....', '....kaaaabbk....',
    '...kaaaabbbck...', '..kaaaabbbbcck..', '.kaaaabbbbbccck.', '.kaaabbbbbbccck.',
    '.kbbbkbbbbcccck.', '.kbbbbkbbccccck.', '..kbbbckcccccck.', '..kkbccckcccck..',
    '....kkkkkkkkk...', '................', '................', '................'],
  gold: [
    '................', '................', '...kkkkk........', '..kaaaabkk......',
    '.kaawabbbbk.....', 'kaawabbbbbck....', 'kaabbbbbbcckkk..', 'kabbbbbbbckaabk.',
    'kbbbbbbbckaabbck', 'kbbbbbbcckabbbck', '.kbbbbcckbbbbcck', '.kkccccckkbbccck',
    '...kkkkk..kkkkk.', '................', '................', '................'],
  diamond: [
    '................', '...kkkkkkkkkk...', '..kwaabbbbabck..', '.kwaabbbbbbabck.',
    'kwaabbbbbbbbabck', 'kcccccccccccccck', '.kaabbbwabbbcck.', '..kaabbwabbcck..',
    '...kaabwabcck...', '....kaawabck....', '.....kawack.....', '......kack......',
    '.......kk.......', '................', '................', '................'],

  /* 카드 그림 */
  drill: [
    '................', '..kkkk..........', '.kooookk........', '.koooooGkk......',
    '.kOooooGgGkk....', '.kOOoooGgGgGkk..', '.kkOOooGgGgGgGk.', '..kkOOoGgGgGkk..',
    '..kNkkOGgGkk....', '..knNkkGkk......', '..knNk.k........', '..knNk..........',
    '..kNNk..........', '...kk...........', '................', '................'],
  bomb: [
    '..........kyk...', '.........kyryk..', '........kNkyk...', '.......kNkkk....',
    '......kkNk......', '....kkddddkk....', '...kdwwdddddk...', '..kdwwddddddKk..',
    '..kdwddddddKKk..', '..kdddddddddKk..', '..kddddddddKKk..', '..kKdddddddKKk..',
    '...kKdddddKKk...', '....kkKKKKkk....', '......kkkk......', '................'],
  sword: [
    '.............kk.', '............kwgk', '...........kwgGk', '..........kwgGk.',
    '.........kwgGk..', '........kwgGk...', '.......kwgGk....', '..k...kwgGk.....',
    '.kyk.kwgGk......', '.kYykwgGk.......', '..kYykGk........', '...kYykk........',
    '..knkYyk........', '.knNkkYk........', '.kNk..kk........', '..k.............'],
  sand: [
    '..kkkkkkkkkkkk..', '..koooooooooOk..', '..kkkkkkkkkkkk..', '...kwwwwwwwwk...',
    '...kwyyyyyywk...', '....kyyyyyyk....', '.....kyyyyk.....', '......kyyk......',
    '......kwyk......', '.....kwwywk.....', '....kwwwywwk....', '...kwwwyywwwk...',
    '...kwyyyyyywk...', '..kkkkkkkkkkkk..', '..koooooooooOk..', '..kkkkkkkkkkkk..'],
  freeze: [
    '.......kk.......', '......kttk......', '...kk.kttk.kk...', '..kttkkttkkttk..',
    '...kttkttkttk...', '....kttttttk....', '.kkkkttttttkkkk.', 'ktttttwwwwtttttk',
    'ktttttwwwwtttttk', '.kkkkttttttkkkk.', '....kttttttk....', '...kttkttkttk...',
    '..kttkkttkkttk..', '...kk.kttk.kk...', '......kttk......', '.......kk.......'],

  /* 손에 드는 것 */
  bow: [
    '.kkk....', '.kOOkk..', '..kkOOk.', '...wkOk.', '...w.kOk', '...w.kOk',
    '...w.kOk', '...w.kOk', '...wkOk.', '..kkOOk.', '.kOOkk..', '.kkk....'],
  blade: [
    '..k..', '.kwk.', '.kwk.', '.kwk.', '.kwk.', '.kwk.', '.kwk.', '.kGk.', 'kyyyk', '.kNk.', '.kNk.', '..k..'],
  staff: [
    '.kkk.', 'kawak', 'kaack', '.kkk.', '.kNk.', '.kNk.', '.kNk.', '.kNk.', '.kNk.', '.kNk.', '.kNk.', '.kkk.'],

  /* 스킬 그림 */
  guard: [
    '................', '..kkkkkkkkkkkk..', '..kggggggggggk..', '..kgbbbyybbbgk..',
    '..kgbbbyybbbgk..', '..kgbbbyybbbgk..', '..kgyyyyyyyygk..', '..kgyyyyyyyygk..',
    '..kgBBByyBBBgk..', '..kgBBByyBBBgk..', '...kgBByyBBgk...', '...kgBByyBBgk...',
    '....kgByyBgk....', '.....kgyygk.....', '......kggk......', '.......kk.......'],
  arrows: [
    '....k.....k.....', '...kNk...kNk....', '...kNk...kNk....', '...kNk...kNk..k.',
    '...kNk...kNk.kNk', '...kNk...kNk.kNk', '..kgNgk.kgNgkkNk', '..kggGk.kggGkkNk',
    '...kGk...kGk.kNk', '....k.....k.kgNg', '............kggG', '.............kGk',
    '..............k.', '................', '................', '................'],
  heart: [
    '..........', '.kkk..kkk.', 'krrrkkrrrk', 'krwrrrrrrk', 'krrrrrrrRk',
    '.krrrrrRk.', '..krrrRk..', '...krRk...', '....kk....', '..........'],
  /* 하는 일: 캐기, 싸우기, 치료, 막기 */
  doDig: ['.wwww..', '....yy.', '...NyyY', '..NN.yY', '.NN..yY', 'NN...Y.', 'N......'],
  doFight: ['.....ww', '....wwg', '...wwg.', 'y.wwg..', '.yyg...', '.Nyy...', 'N...y..'],
  doHeal: ['..rrr..', '..rrr..', 'rrrrrrr', 'rrrrrrr', 'rrrrrrr', '..rrr..', '..rrr..'],
  doGuard: ['ggggggg', 'gbbybbg', 'gbbybbg', 'gyyyyyg', 'gbbybbg', '.gbybg.', '..ggg..'],
  /* 치료사가 동료에게 던지는 것 */
  cross: [
    '..kkkkk..', '..kllLk..', 'kkkllLkkk', 'kllllllLk', 'kllllllLk', 'kLLllLLLk', 'kkkllLkkk', '..klLLk..', '..kkkkk..'],
  /* 스킬이 준비된 캐릭터의 발밑 */
  ready: [
    '......tttttt......', '...ttt......ttt...', '.tt............tt.', 't................t',
    't................t', '.tt............tt.', '...ttt......ttt...', '......tttttt......'],
  arrow: ['kk......kk.', 'kNNNNNNNggk', 'kk......kk.'],
  prev: [
    '......kk..', '.....kwk..', '....kwwk..', '...kwwwk..', '..kwwwwk..',
    '..kwwwwk..', '...kwwwk..', '....kwwk..', '.....kwk..', '......kk..'],

  /* 작은 아이콘 */
  clock: [
    '..kkkkkk..', '.kwwwwwwk.', 'kwwwkwwwwk', 'kwwwkwwwwk', 'kwwwkwwwwk',
    'kwwwkkkwwk', 'kwwwwwwwwk', 'kwwwwwwwwk', '.kwwwwwwk.', '..kkkkkk..'],
  coin: [
    '..kkkkkk..', '.kyyyyyyk.', 'kywwyyyyYk', 'kywyYYyyYk', 'kyyyYYyyYk',
    'kyyyYYyyYk', 'kyyyYYyyYk', 'kyyyyyyYYk', '.kYYYYYYk.', '..kkkkkk..'],
  stone: [
    '..........', '...kkkk...', '..ktttTk..', '.ktwttTTk.', 'kttwtttTTk',
    'kTtttttTTk', '.kTtttTTk.', '..kTtTTk..', '...kTTk...', '....kk....'],
  foe: [
    '..........', '...kkkk...', '..kllllk..', '.kllllllk.', 'kllkllkllk',
    'kllkllkllk', 'klllllllLk', 'klLLLLLLLk', '.kkkkkkkk.', '..........'],
  check: [
    '..........', '........kk', '.......ktk', '......kttk', '.kk..kttk.',
    'ktk.kttk..', 'kttkttk...', '.ktttk....', '..ktk.....', '...k......'],
  pause: [
    '..........', '.www..www.', '.www..www.', '.www..www.', '.www..www.',
    '.www..www.', '.www..www.', '.www..www.', '.www..www.', '..........'],
  soundOn: [
    '....w.....', '...ww..w..', 'wwwww...w.', 'wwwww.w.w.', 'wwwww.w.w.',
    'wwwww.w.w.', 'wwwww.w.w.', 'wwwww...w.', '...ww..w..', '....w.....'],
  soundOff: [
    '....w.....', '...ww.....', 'wwwww.....', 'wwwww.r.r.', 'wwwww.r.r.',
    'wwwww..r..', 'wwwww.r.r.', 'wwwww.r.r.', '...ww.....', '....w.....'],
  lock: [
    '...kkkk...', '..kggggk..', '..kgkkgk..', '..kgkkgk..', '.kkkkkkkk.',
    '.kyyyyyYk.', '.kyykkyYk.', '.kyykkyYk.', '.kYYYYYYk.', '.kkkkkkkk.'],
};

const ORE_PAL = {
  copper:  { a: '#ffc08a', b: '#e07a3c', c: '#a14a2a' },
  iron:    { a: '#f1f3f7', b: '#aab4c4', c: '#6b7488' },
  gold:    { a: '#fff2a8', b: '#ffce3d', c: '#c98a1e' },
  diamond: { a: '#d8fff6', b: '#4fdcc6', c: '#1f958f' },
};

function mkSprite(rows, extra) {
  const pal = { ...PAL, ...extra };
  const cv = document.createElement('canvas');
  cv.width = rows[0].length;
  cv.height = rows.length;
  const g = cv.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = pal[row[x]];
      if (c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
    }
  });
  return cv;
}
/* 한 색을 덧칠한 그림. much가 1이면 그 색으로만 보인다 */
function tintSprite(src, color, much = 1) {
  const cv = document.createElement('canvas');
  cv.width = src.width;
  cv.height = src.height;
  const g = cv.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = much;
  g.fillStyle = color;
  g.fillRect(0, 0, cv.width, cv.height);
  return cv;
}
function flipSprite(src) {
  const cv = document.createElement('canvas');
  cv.width = src.width;
  cv.height = src.height;
  const g = cv.getContext('2d');
  g.translate(cv.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return cv;
}

const SPR = {};
for (const k in ART) if (!ORE_PAL[k] && k !== 'staff') SPR[k] = mkSprite(ART[k]);
SPR.ore = {};
for (const k in ORE_PAL) SPR.ore[k] = mkSprite(ART[k], ORE_PAL[k]);
SPR.next = flipSprite(SPR.prev);
SPR.staffIce = mkSprite(ART.staff, ORE_PAL.diamond);
SPR.staffHeal = mkSprite(ART.staff, { a: '#ffb3a8', c: '#e0483f' });
SPR.staffTime = mkSprite(ART.staff, ORE_PAL.gold);

/* 캐릭터마다 걷는 그림 석 장. 방패병처럼 몸에 b색을 따로 쓰면 keep으로 지킨다 */
SPR.hero = {};
SPR.down = {};
for (const id in HERO_ART) {
  const h = HERO_ART[id];
  SPR.hero[id] = LEGS[h.legs].map(legs => {
    const cv = mkSprite([...h.rows, ...legs], h.pal);
    if (h.keep) cv.getContext('2d').drawImage(mkSprite(h.rows, h.keep), 0, 0);
    return cv;
  });
  SPR.down[id] = tintSprite(SPR.hero[id][0], '#5d4a63', 0.7);
}
SPR.white = {};
SPR.ice = {};
for (const k of ['slime', 'bat0', 'bat1', 'golem']) {
  SPR.white[k] = tintSprite(SPR[k], '#fff4e2', 0.42);
  SPR.ice[k] = tintSprite(SPR[k], '#8ff0e2', 0.62);
}
