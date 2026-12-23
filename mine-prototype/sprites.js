/* 도트 그림. 글자 하나가 점 하나이고, 색은 PAL에 있다. */
const PAL = {
  k: '#1f1020', K: '#3d2638', w: '#fff4e2', s: '#f4b98a', S: '#cf8660',
  r: '#e0483f', R: '#9f2c3a', o: '#ee9440', O: '#ad5a2a', y: '#ffd55e', Y: '#d79a34',
  b: '#4a86c8', B: '#2d5a94', t: '#4fdcc6', T: '#1f958f',
  g: '#cfc6d2', G: '#968b9e', d: '#5f5468', p: '#a672d6', P: '#6b4099',
  n: '#9c6440', N: '#643b2a', l: '#a9dc5c', L: '#649c3a',
};

const MINER_LEGS = {
  d: ['....kbbkkbbk....', '....kNNkkNNk....'],
  da: ['....kNNkkbbk....', '.....kk.kNNk....'],
  db: ['....kbbkkNNk....', '....kNNk.kk.....'],
  r: ['....kbbkbbk.....', '....kNNkNNNk....'],
  ra: ['...kbbk.kbbk....', '...kNk..kNNk....'],
  rb: ['.....kbbbk......', '.....kNNNk......'],
};
const MINER = {
  d: [
    '................', '.....kkkkkk.....', '....kyyyyyyk....', '...kyywwwwyyk...',
    '...kyywwwwyyk...', '..kYYYYYYYYYYk..', '...kssssssssk...', '...kskssssksk...',
    '...kssssssssk...', '....kSSSSSSk....', '...krbrrrrbrk...', '..krrbbbbbbrrk..',
    '..ksskbbbbkssk..', '...kkbbbbbbkk...'],
  u: [
    '................', '.....kkkkkk.....', '....kyyyyyyk....', '...kyyyyyyyyk...',
    '...kyyyyyyyyk...', '..kYYYYYYYYYYk..', '...knnnnnnnnk...', '...knnnnnnnnk...',
    '...ksnnnnnnsk...', '....kSSSSSSk....', '...krbrrrrbrk...', '..krrbbbbbbrrk..',
    '..ksskbbbbkssk..', '...kkbbbbbbkk...'],
  r: [
    '................', '.....kkkkkk.....', '....kyyyyyyk....', '...kyyyyyywwk...',
    '...kyyyyyywwk...', '...kYYYYYYYYYk..', '...knnsssssk....', '...knnssskssk...',
    '...knsssssssk...', '....kSSSSSk.....', '....krrbbrk.....', '....krrbbbk.....',
    '....kssbbbk.....', '....kbbbbbk.....'],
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

  /* 광물: a 밝은 곳, b 가운데, c 어두운 곳 */
  nugget: [
    '................', '................', '...kkk..........', '..kaabk...kk....',
    '..kabbck.kabk...', '..kbbcck.kbck...', '...kkkk...kk....', '........kkkk....',
    '.......kaabbk...', '..kk...kabbbck..', '.kabk..kbbbcck..', '.kbck..kbbccck..',
    '..kk....kkkkk...', '................', '................', '................'],
  gem: [
    '................', '....kkkkk.......', '...kawabbk......', '..kaabbbcck.....',
    '...kabbcck......', '....kbcck..kk...', '.....kck..kabk..', '......k..kabbck.',
    '..kkk.....kbck..', '.kabbk.....kk...', '..kbck..kkkk....', '...kk..kaabck...',
    '........kbck....', '.........kk.....', '................', '................'],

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
  double: [
    '................', '.....kkkkk......', '....kwyyyyk.....', '...kwyyyyyYk....',
    '...kyyyyyYYk....', '...kyyyyYYYk....', '....kYYYYYkkkk..', '.....kkkkkwyyyk.',
    '..kkkk..kwyyyyYk', '.kwyyyk.kyyyyYYk', 'kwyyyyYkkyyyYYYk', 'kyyyyYYk.kYYYYk.',
    'kyyyYYYk..kkkk..', '.kYYYYk.........', '..kkkk..........', '................'],
  boots: [
    '................', '....kkkkkk......', '....kwwwwk......', '....krrrrk......',
    '....krrrRk......', '....krrrRk......', '....krrrRk......', '....krrrRk......',
    '...krrrrRkk.....', '...krrrrrrrkk...', '..krrrrrrrrrrk..', '..kRRRRRRRRRRk..',
    '..kNNNNNNNNNNk..', '..kkkkkkkkkkkk..', '................', '................'],
  sword: [
    '.............kk.', '............kwgk', '...........kwgGk', '..........kwgGk.',
    '.........kwgGk..', '........kwgGk...', '.......kwgGk....', '..k...kwgGk.....',
    '.kyk.kwgGk......', '.kYykwgGk.......', '..kYykGk........', '...kYykk........',
    '..knkYyk........', '.knNkkYk........', '.kNk..kk........', '..k.............'],
  saw: [
    '.......kk.......', '...kk.kggk.kk...', '..kggkkggkkggk..', '..kgGGggggGGgk..',
    '...kGggggggGk...', '.kkkggkkkkggkkk.', 'kggggkrrrrkggggk', '.kkggkrwwrkggkk.',
    '.kkggkrwwrkggkk.', 'kggggkrrrrkggggk', '.kkkggkkkkggkkk.', '...kGggggggGk...',
    '..kgGGggggGGgk..', '..kggkkggkkggk..', '...kk.kggk.kk...', '.......kk.......'],
  bolt: [
    '........kkkkk...', '.......kwyyk....', '......kwyyk.....', '.....kwyyk......',
    '....kwyyk.......', '...kwyykkkk.....', '..kwyyyyyyk.....', '..kkkkyyyk......',
    '.....kyyk.......', '....kyyk........', '....kyk.........', '...kyk..........',
    '...kk...........', '..kk............', '..k.............', '................'],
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
  hunter: [
    '................', '...kkkkkkkkkk...', '..kwwwwwwwwwwk..', '.kwwwwwwwwwwggk.',
    '.kwwwwwwwwwwggk.', '.kwkkkwwwkkkwgk.', '.kwkrkwwwkrkwgk.', '.kwkkkwwwkkkwgk.',
    '.kwwwwkkwwwwggk.', '..kwwwwwwwwggk..', '...kwkwkwkwgk...', '...kwkwkwkwgk...',
    '...kkkkkkkkkk...', '................', '................', '................'],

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
for (const k in ART) if (k !== 'nugget' && k !== 'gem') SPR[k] = mkSprite(ART[k]);
SPR.ore = {};
for (const k in ORE_PAL) SPR.ore[k] = mkSprite(k === 'diamond' ? ART.gem : ART.nugget, ORE_PAL[k]);
SPR.miner = {};
for (const [dir, legs] of [['d', 'd'], ['u', 'd'], ['r', 'r']]) {
  SPR.miner[dir] = ['', 'a', 'b'].map(f => mkSprite([...MINER[dir], ...MINER_LEGS[legs + f]]));
}
SPR.miner.l = SPR.miner.r.map(flipSprite);
SPR.white = {};
for (const k of ['slime', 'bat0', 'bat1', 'golem']) SPR.white[k] = tintSprite(SPR[k], '#fff4e2');
SPR.ice = {};
for (const k of ['slime', 'bat0', 'bat1', 'golem']) SPR.ice[k] = tintSprite(SPR[k], '#8ff0e2', 0.62);
