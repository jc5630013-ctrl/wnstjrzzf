/* 조선 테마의 노래(예전 기본 음악). 소리 파일은 하나도 없다. 악기 소리를 한 번 빚어 두고, 아래 악보대로 그때그때 친다.
   첫 화면은 느긋한 굿거리다. 광산은 자진모리로 시작해 밤이 깊을수록 빨라지고, 닭이 울면 한 음 올려 휘모리로 몰아친다.
   몬스터가 몰리고 시간이 없을수록 악기가 하나씩 끼어들고, 굴마다 조와 악기가 바뀐다. 악보를 고치면 노래가 바뀐다.
   지금은 band.js의 노래 파일을 못 받았을 때만 이 노래가 대신 나온다 */
'use strict';
const GUGAK = (() => {
  /* ================= 악보 =================
     낱말 하나가 한 칸이다. 굿거리와 자진모리는 열두 칸, 휘모리는 여덟 칸이 한 장단이다. 세로 금은 보기 좋으라고 넣었다.
     도레미파솔라시가 음이고 '는 한 옥타브 위, ,는 한 옥타브 아래, #은 반음 위, .은 쉼이다. +로 이으면 함께 울리고, x에서 숨을 끊는다.
     뒤에 ~가 붙으면 줄을 떨고, >가 붙으면 꺾는다.
     vol은 크기, again은 두 바퀴째의 크기, cut은 울리다 그치는 시간(초)이다.
     덩 쿵 덕 기덕 더러 톡은 장구, 둥은 북, 갱 개는 꽹과리, 징은 징, 뚝 딱은 도깨비방망이다 */
  const x = (n, text) => Array(n).fill(text).join(' ');

  /* 첫 화면. 앞은 가야금이 부르고 뒤는 대금이 받는다 */
  const YARD = {
    bar: 12, pace: () => 3.25,
    parts: [
      { by: 'gaya', vol: 0.62, again: 0.4, line: `
        라 . 라 | 도' . 라 | 솔 . 라~ | . . .     라 . 라 | 도' . 레' | 미'~ . . | 레' . 도'>
        라 . 라 | 도' . 라 | 솔 . 미~ | . . .     솔 . 솔 | 라~ . . | . . . | . . .
        미' . 미' | 레' . 도' | 라 . 도' | 레'~ . .   미' . 미' | 솔' . 미' | 레'~ . . | 도' . 레'
        미' . 레' | 도' . 라 | 솔 . 라 | 도' . 라   솔 . 미 | 라~ . . | . . . | . . .
        ${x(48, '.')}
        ${x(48, '.')}` },
      { by: 'flute', vol: 0.3, line: `
        ${x(96, '.')}
        라' . . | . . 솔' | 미' . . | . . 레'     미' . . | 솔' . 미' | 레' . . | . . x
        도' . . | . . 레' | 미' . . | 레' . 도'     라 . . | . . . | x . . | . . .
        라' . . | . . 솔' | 미' . . | . . 솔'     라' . . | 도'' . 라' | 솔' . . | . . 미'
        레' . 미' | 레' . 도' | 라 . 도' | 레' . 도'   라 . . | . . . | x . . | . . .` },
      /* 두 바퀴째에는 대금이 앞 가락까지 부르고 가야금은 물러난다 */
      { by: 'flute', vol: 0, again: 0.27, line: `
        라 . . | 도' . 라 | 솔 . 라 | . . x     라 . . | 도' . 레' | 미' . . | 레' . 도'
        라 . . | 도' . 라 | 솔 . 미 | . . x     솔 . . | 라 . . | . . . | x . .
        미' . . | 레' . 도' | 라 . 도' | 레' . x   미' . . | 솔' . 미' | 레' . . | 도' . 레'
        미' . 레' | 도' . 라 | 솔 . 라 | 도' . 라   솔 . 미 | 라 . . | . . . | x . .
        ${x(96, '.')}` },
      { by: 'gaya', vol: 0.36, pan: 0.35, line: `
        . . . | 미 . 라 | . . . | 도 . 미     . . . | 미 . 라 | . . . | 솔 . 미
        . . . | 도 . 라 | . . . | 솔, . 레    . . . | . . 도 | 미 . 라 | . . .
        . . . | 솔 . 미 | . . . | 라 . 라     . . . | 솔 . 도' | . . . | 솔 . 레
        . . . | 미 . 도 | . . . | 라, . 도     . . . | . . 도 | 미 . 라 | . . .
        파, . 도 | 라 . 도 | 미 . 도 | 라 . 도     도 . 솔 | 도' . 솔 | 솔, . 레 | 솔 . 레
        레, . 라, | 레 . 라 | 레 . 라, | 솔, . 미    라, . 미 | 라 . 미 | 도' . 라 | 미 . 도
        파, . 도 | 라 . 도 | 미 . 도 | 라 . 도     도 . 솔 | 도' . 솔 | 솔, . 레 | 솔 . 레
        레, . 라, | 레 . 라 | 미, . 솔, | 미 . 솔    라, . 미 | 라 . . | . . . | . . .` },
      { by: 'saeng', vol: 0.045, line: `
        ${x(48, '.')}
        솔+도' . . | . . . | 라+레' . . | . . .     솔+미' . . | . . . | 솔+레' . . | . . .
        라+미' . . | . . . | 라+도' . . | . . .     솔+미' . . | 라+미' . . | . . . | x . .
        라+도'+미' . . | . . . | . . . | . . .     솔+도'+미' . . | . . . | 솔+레' . . | . . .
        라+레' . . | . . . | . . . | 솔+레' . .     라+미' . . | . . . | . . . | . . x
        라+도'+미' . . | . . . | . . . | . . .     솔+도'+미' . . | . . . | 솔+레' . . | . . .
        라+레' . . | . . . | 솔+레' . . | . . .     라+도'+미' . . | . . . | x . . | . . .` },
      { by: 'komun', vol: 0.68, line: `
        라,, . . | . . . | 라,, . . | . . .     라,, . . | . . . | 도, . . | . . .
        파,, . . | . . . | 미,, . . | . . .     솔,, . . | 라,, . . | . . . | . . .
        도, . . | . . . | 레, . . | . . .     도, . . | . . . | 솔,, . . | . . .
        라,, . . | . . . | 파,, . . | . . .     미,, . . | 라,, . . | . . . | . . .
        파,, . . | . . . | 파,, . . | . . .     도, . . | . . . | 솔,, . . | . . .
        레, . . | . . . | 레, . . | 미,, . .     라,, . . | . . . | 라,, . . | . . .
        파,, . . | . . . | 파,, . . | . . .     도, . . | . . . | 솔,, . . | . . .
        레, . . | . . . | 미,, . . | . . .     라,, . . | . . . | . . . | . . .` },
      { by: 'drum', vol: 0.5, line: `
        ${x(3, '덩 . 톡 | 쿵 . . | 쿵 . 톡 | 쿵 . 톡')}     덩 . 톡 | 쿵 . . | 뚝 . . | 딱 . .
        ${x(3, '덩 . 기덕 | 쿵 . 더러 | 쿵 . 기덕 | 쿵 . 더러')}   덩 . 기덕 | 쿵 . . | 뚝 . . | 딱 . .
        ${x(3, '덩 . 톡 | 쿵 . . | 쿵 . 톡 | 쿵 . .')}     덩 . 톡 | 쿵 . . | . . . | . . .
        ${x(3, '덩 . 톡 | 쿵 . 더러 | 쿵 . 톡 | 쿵 . 더러')}   덩 . 톡 | 쿵 . . | 뚝 . . | 딱 . .` },
    ],
  };

  /* 광산. night는 시간이 지난 정도, heat는 급한 정도다(둘 다 0에서 1). from은 그 악기가 끼어드는 heat다 */
  const MINE = {
    bar: 12, pace: (night, heat) => 5.7 * (1 + night * 0.32) * (1 + heat * 0.2),
    parts: [
      { by: 'gaya', lead: true, vol: 0.6, cut: 0.6, line: `
        라 . 라 | 도' . 라 | 솔 . 라 | . . .     라 . 라 | 도' . 레' | 미' . . | 레' . 도'
        라 . 라 | 도' . 라 | 솔 . 미 | . . .     솔 . 솔 | 라 . . | . . . | . . .
        미' . 미' | 레' . 도' | 라 . 도' | 레' . .   미' . 미' | 솔' . 미' | 레' . . | 도' . 레'
        미' . 레' | 도' . 라 | 솔 . 라 | 도' . 라   솔 . 미 | 라 . . | . . . | . . .
        라 . 미' | . 레' . | 도' . 라 | . 솔 .     라 . 도' | . 레' . | 미' . 레' | . 도' .
        라 . 미' | . 레' . | 도' . 라 | . 솔 .     미 . 솔 | . 라 . | 도' . 레' | . 미' .
        라' . . | 솔' . 미' | 솔' . . | 미' . 레'   미' . . | 레' . 도' | 레' . . | 도' . 라
        도' . 레' | 미' . 솔' | 미' . 레' | 도' . 라   솔 . 라 | 도' . 라 | 솔 . 미 | 솔 . .` },
      { by: 'komun', vol: 0.62, king: false, line: `
        ${x(3, '라,, . . | . . 라,, | . . 도, | 레, . 미,   라,, . . | . . 라,, | . . 솔,, | 솔,, . 미,,')}
        도, . . | . . 도, | 레, . . | . . 레,     미,, . . | 라,, . . | . . . | . . .
        라,, . 라, | . 솔, . | 미, . 레, | . 도, .     라,, . 도, | . 레, . | 미, . 레, | . 도, .
        라,, . 라, | . 솔, . | 미, . 레, | . 도, .     미,, . 솔,, | . 라,, . | 도, . 레, | . 미, .
        라,, . . | . . 라,, | . . 도, | 레, . 미,   솔,, . . | . . 솔,, | . . 라,, | 도, . 레,
        라,, . . | . . 라,, | . . 도, | 레, . 미,   솔,, . . | . . 솔,, | 미,, . . | 솔,, . .` },
      /* 왕밤벌레가 나와 있는 동안의 거문고. 반음이 끼어들어 으스스하다 */
      { by: 'komun', vol: 0.8, king: true, line: `
        라,, . 라,, | 라#,, . 라,, | . . 라,, | 도, . 라#,,   라,, . 라,, | 라#,, . 라,, | 솔,, . . | 솔,, . 미,,` },
      { by: 'flute', vol: 0.26, line: `
        ${x(144, '.')}
        라' . . | . . . | 솔' . . | . . .     미' . . | . . . | 레' . . | . . .
        도' . . | 미' . . | 솔' . . | 미' . .     레' . . | . . . | 미' . . | x . .` },
      { by: 'flute', vol: 0, again: 0.22, line: `
        라 . . | 도' . . | 솔 . . | 라 . .     라 . . | 도' . 레' | 미' . . | 레' . 도'
        라 . . | 도' . . | 솔 . . | 미 . .     솔 . . | 라 . . | . . . | x . .
        미' . . | 레' . 도' | 라 . . | 레' . .   미' . . | 솔' . . | 레' . . | 도' . 레'
        미' . . | 도' . . | 솔 . . | 도' . .   솔 . 미 | 라 . . | . . . | x . .
        ${x(96, '.')}` },
      { by: 'gaya', vol: 0.36, pan: 0.4, from: 0.22, cut: 0.3, line: `
        ${x(4, '. . 미 | . . 라 | . . 미 | . . 라   . . 미 | . . 라 | . . 레 | . . 솔')}
        ${x(2, '. 라 . | 라 . 라 | . 라 . | 라 . 라   . 라 . | 라 . 라 | . 솔 . | 솔 . 솔')}
        ${x(2, '. . 미 | . . 라 | . . 미 | . . 라   . . 레 | . . 솔 | . . 레 | . . 솔')}` },
      { by: 'gaya', vol: 0.32, pan: -0.45, from: 0.5, cut: 0.2, line: `. 라' . | . 미' . | . 라' . | . 미' .   . 라' . | . 미' . | . 솔' . | . 레' .` },
      { by: 'drum', vol: 0.66, line: `
        ${x(3, '덩 . . | 쿵 . . | 쿵 . 덕 | 쿵 . .')}     덩 . . | 쿵 . . | 뚝 . . | 딱 . .
        ${x(3, '덩 . . | 쿵 . . | 쿵 . 덕 | 쿵 . .')}     덩 . . | 쿵 . . | 뚝 . . | 딱 . .
        ${x(3, '덩 . 덕 | . 쿵 . | 덕 . 쿵 | . 덕 .')}     덩 . 덕 | . 쿵 . | 덩 . 덕 | 덩 덕 덕
        ${x(3, '덩 . . | 쿵 . . | 쿵 . 덕 | 쿵 . .')}     덩 . 덕 | 쿵 . 덕 | 쿵 덕 덕 | 쿵 덕 덕` },
      { by: 'drum', vol: 0.56, from: 0.35, line: '. . 덕 | . . 덕 | . . . | . . 덕' },
      { by: 'drum', vol: 0.75, from: 0.55, line: '. 톡 . | . 톡 . | . 톡 . | . 톡 .' },
      { by: 'drum', vol: 0.42, from: 0.45, line: '둥 . . | . . . | 둥 . . | . . 둥' },
      { by: 'drum', vol: 0.19, from: 0.68, line: '갱 . 개 | 갱 . 개 | 갱 . 개 | 갱 개 개' },
      { by: 'drum', vol: 0.6, from: 0.8, line: `. . . | . . . | . . . | . . .   . . . | . . . | . . . | 더러 . .` },
    ],
  };

  /* 닭이 운 뒤 */
  const RUSH = {
    bar: 8, key: 2, pace: (night, heat) => 10.2 * (1 + heat * 0.12),
    parts: [
      { by: 'gaya', lead: true, vol: 0.6, cut: 0.4, line: `
        라 라 도' 라 | 솔 라 . 라     라 라 도' 레' | 미' . 레' 도'
        라 라 도' 라 | 솔 미 . 미     솔 솔 라 . | 라 라 라 .
        미' 미' 레' 도' | 라 도' 레' .   미' 미' 솔' 미' | 레' . 도' 레'
        미' 레' 도' 라 | 솔 라 도' 라   솔 미 라 . | 라 라 라 .
        라 미' 라 레' | 라 도' 라 레'   라 미' 라 솔' | 라 미' 라 레'
        솔 레' 솔 도' | 솔 라 솔 도'   미 레' 미 도' | 미 라 미 솔
        라' . 라' 솔' | 미' . 솔' .   미' . 미' 레' | 도' . 레' .
        도' 레' 미' 레' | 도' 라 솔 미   라 도' 레' 미' | 솔' 라' 솔' 라'` },
      { by: 'komun', vol: 0.62, line: `
        ${x(3, '라,, . . 라,, | . . 라,, .   라,, . . 라,, | 솔,, . 미,, .')}
        도, . . 도, | . . 레, .     미,, . 라,, . | 라,, . . .
        라,, . . 라,, | . . 라,, .   라,, . . 라,, | . . 라,, .
        솔,, . . 솔,, | . . 솔,, .   미,, . . 미,, | . . 미,, .
        라,, . . 라,, | . . 라,, .   도, . . 도, | . . 도, .
        레, . . 레, | . . 도, .     라,, . 라,, . | 솔,, . 미,, .` },
      { by: 'gaya', vol: 0.34, pan: 0.4, line: `. . 라' . | . . 미' .   . . 라' . | . . 레' .` },
      { by: 'drum', vol: 0.6, line: `${x(3, '덩 . 덕 덕 | 쿵 덕 쿵 .')}   덩 . 덕 덕 | 쿵 덕 덕 덕` },
      { by: 'drum', vol: 0.38, line: '둥 . . . | 둥 . . 둥' },
      { by: 'drum', vol: 0.17, from: 0.3, line: '갱 . 개 . | 갱 . 개 개' },
    ],
  };

  /* 굴마다 다른 빛깔. turn은 가락을 다섯 음 안에서 몇 칸 옮기는가(조가 바뀐다), also는 가락을 거드는 악기, up은 그 악기의 옥타브 */
  const COLORS = [
    { turn: 0 },                                          // 이끼굴
    { turn: -2, also: 'chime', up: 1, vol: 0.2 },         // 얼음굴: 돌로 만든 편경
    { turn: 2, also: 'komun', up: -1, vol: 0.4, big: 1 }, // 불굴: 큰북이 늘 따라붙는다
    { turn: -1, also: 'komun', up: -1, vol: 0.5 },        // 숯굴: 거문고가 가락을 함께 끈다
    { turn: 1, also: 'yang', up: 1, vol: 0.24 },          // 자수정굴: 쇠줄을 두드리는 양금
  ];

  /* ================= 악기 빚기 =================
     모두 1초에 RATE개의 숫자로 된 짧은 소리다. 음마다 하나씩 만들어 두고 다시 쓴다 */
  const RATE = 32000, TAU = Math.PI * 2;
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const blank = sec => new Float32Array(Math.round(RATE * sec));
  /* 가장 큰 곳을 top에 맞추고 끝을 부드럽게 닫는다 */
  const seal = (a, top = 0.9) => {
    let m = 0; for (const v of a) m = Math.max(m, Math.abs(v));
    const n = a.length, end = Math.min(n, 900);
    for (let i = 0; i < n; i++) a[i] *= top / (m || 1) * Math.min(1, (n - 1 - i) / end);
    return a;
  };
  /* 울림통. 몇 군데 높이에서만 더 크게 운다 */
  const body = (a, list) => {
    const out = a.slice();
    for (const [f, q, amt] of list) {
      const w = TAU * f / RATE, al = Math.sin(w) / (2 * q), b0 = al / (1 + al), a1 = -2 * Math.cos(w) / (1 + al), a2 = (1 - al) / (1 + al);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < a.length; i++) { const v = a[i], y = b0 * (v - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; out[i] += y * amt; }
    }
    return out;
  };
  /* 줄. 뜯긴 모양 하나를 줄 길이만큼 되돌리면서 조금씩 무디게 한다. ring 울리는 시간, high 높은 소리가 남는 시간, at 뜯는 자리, soft 손끝의 무르기, grit 거친 정도 */
  const string = (n, { sec, ring, high, at, soft, grit, wood }) => {
    const f = hz(n), out = blank(sec), loss = 10 ** (-3 / (f * ring)), want = Math.min(1, 10 ** (-3 / (f * high)) / loss), c = 1 - Math.cos(TAU * 4000 / RATE);
    const m = Math.min(0.25, (1 - want * want) / (2 * c)), damp = 0.5 - Math.sqrt(0.25 - m), span = RATE / f - damp;
    const len = Math.floor(span - 0.3), rest = span - len, k = (1 - rest) / (1 + rest), line = new Float32Array(len), p = Math.max(1, Math.round(len * at));
    for (let i = 0; i < len; i++) line[i] = (i < p ? 1 - at : -at) + rand() * grit;
    for (let r = 0; r < soft; r++) { let last = line[len - 1]; for (let i = 0; i < len; i++) { const v = line[i]; line[i] = (v + last) / 2; last = v; } }
    let j = 0, old = 0, px = 0, py = 0;
    for (let i = 0; i < out.length; i++) {
      const v = line[j], low = (v * (1 - damp) + old * damp) * loss, y = k * low + px - k * py;
      old = v; px = low; py = y; line[j] = y; out[i] = v; j = (j + 1) % len;
    }
    /* 손끝이나 술대가 통을 건드리는 소리 */
    for (let i = 0; i < 1600; i++) { const t = i / RATE; out[i] += wood * (Math.sin(TAU * 236 * t) * Math.exp(-t / 0.018) + Math.sin(TAU * 518 * t) * Math.exp(-t / 0.011) * 0.7 + rand() * Math.exp(-t / 0.0028) * 0.8); }
    return out;
  };
  /* 두드리는 것. 여러 높이가 저마다 다른 빠르기로 사그라든다. list는 [높이, 크기, 사그라드는 시간] */
  const struck = (sec, list, { drop = 0, fall = 0.03, click = 0, dry = 0.004, bite = 0.6, push = 0 } = {}) => {
    const a = blank(sec);
    for (const [f, v, d] of list) {
      const w = TAU * f / RATE, dies = Math.exp(-1 / RATE / d), sinks = Math.exp(-1 / RATE / fall), n = Math.min(a.length, Math.round(RATE * d * 9));
      let ph = rand() * 0.4, e = v, s = drop;
      for (let i = 0; i < n; i++) { ph += w * (1 + s); a[i] += Math.sin(ph) * e; e *= dies; s *= sinks; }
    }
    let low = 0; for (let i = 0; i < a.length; i++) { const e = Math.exp(-i / RATE / dry); if (e < 0.001) break; const r = rand(); low += (r - low) * bite; a[i] += low * click * e; }
    for (let i = 0; i < 24; i++) a[i] *= i / 24;
    /* 전화기의 작은 스피커는 낮은 소리를 못 낸다. 세게 눌러 뭉개면 그 위의 소리가 생겨서 북소리로 들린다 */
    if (push) for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * push);
    return a;
  };
  /* 대금. 아래에서 밀어 올리며 들어와 뒤로 갈수록 크게 떤다 */
  const blow = n => {
    const f = hz(n), a = blank(2.6), part = [1, 0.42, 0.2, 0.09, 0.045, 0.02], w = TAU * f / RATE, al = Math.sin(w) / 7, b0 = al / (1 + al), a1 = -2 * Math.cos(w) / (1 + al), a2 = (1 - al) / (1 + al);
    let ph = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / RATE, sway = Math.min(1, Math.max(0, t - 0.28) / 0.6), cents = -70 * Math.exp(-t / 0.045) + Math.sin(TAU * 4.9 * t) * 26 * sway;
      ph += w * (1 + cents * 0.00057779);
      /* 배음 여섯을 사인 한 번으로 셈한다 */
      const two = 2 * Math.cos(ph); let s0 = 0, s1 = Math.sin(ph), v = 0; for (let h = 0; h < 6; h++) { v += part[h] * s1; const s2 = two * s1 - s0; s0 = s1; s1 = s2; }
      const r = rand(), y = b0 * (r - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = r; y2 = y1; y1 = y;
      const e = 1 - Math.exp(-t / 0.045);
      a[i] = e * (v * (0.5 + 0.06 * Math.sin(TAU * 4.9 * t + 1) * sway) + y * (0.5 + 1.6 * Math.exp(-t / 0.05)) + r * 0.012);
    }
    return a;
  };
  const GAYA = [[212, 6, 0.9], [430, 7, 0.7], [905, 6, 0.5]], KOMUN = [[168, 5, 0.9], [340, 6, 0.9], [690, 5, 0.6]];
  const near = (n, list) => list.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a);
  /* [만들어 두는 음들, 만드는 법]. 없는 음은 가까운 것을 늘이거나 줄여 쓴다 */
  const MAKE = {
    gaya: [[41, 43, 45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88], n => seal(body(string(n, { sec: 1.7, ring: 2.1 - (n - 45) * 0.02, high: 0.3, at: 0.14, soft: n < 60 ? 3 : 2, grit: 0.12, wood: 0.05 }), GAYA))],
    komun: [[40, 41, 43, 45, 48, 50, 52, 55, 57, 60, 64, 67], n => seal(body(string(n, { sec: 1.4, ring: 1.3, high: 0.16, at: 0.1, soft: 2, grit: 0.3, wood: 0.16 }), KOMUN))],
    yang: [[69, 74, 79, 84, 88], n => { const a = string(n, { sec: 1.9, ring: 2.4, high: 0.7, at: 0.08, soft: 1, grit: 0.1, wood: 0.02 }), b = string(n + 0.05, { sec: 1.9, ring: 2.2, high: 0.6, at: 0.11, soft: 1, grit: 0.1, wood: 0 }); return seal(a.map((v, i) => v + b[i])); }],
    chime: [[81], n => { const f = hz(n); return seal(struck(1.9, [[f, 1, 0.42], [f * 1.003, 0.5, 0.5], [f * 2.76, 0.32, 0.16], [f * 5.4, 0.12, 0.05]], { click: 0.25, dry: 0.0015 })); }],
    flute: [[69, 72, 74, 76, 79, 81, 84], n => seal(blow(n), 0.7)],
  };
  const PARTS = {
    쿵: () => struck(0.5, [[104, 0.6, 0.11], [168, 0.5, 0.08], [236, 0.7, 0.065], [352, 0.78, 0.05], [512, 0.6, 0.036], [742, 0.38, 0.022]], { drop: 0.35, fall: 0.02, click: 1.1, dry: 0.005, bite: 0.4, push: 1.3 }),
    덕: () => struck(0.2, [[452, 0.6, 0.034], [716, 0.6, 0.028], [1040, 0.5, 0.02], [1610, 0.4, 0.012]], { drop: 0.08, fall: 0.008, click: 1.9, dry: 0.011, bite: 0.8, push: 1.2 }),
    둥: () => struck(0.8, [[78, 0.55, 0.18], [118, 0.5, 0.12], [176, 0.6, 0.1], [268, 0.78, 0.08], [404, 0.7, 0.055], [610, 0.45, 0.034]], { drop: 0.45, fall: 0.026, click: 1, dry: 0.007, bite: 0.35, push: 1.4 }),
    갱: () => struck(0.7, [[1046, 0.7, 0.2], [1572, 0.6, 0.16], [2093, 1, 0.15], [2790, 0.6, 0.1], [3520, 0.5, 0.08], [4600, 0.35, 0.05]], { drop: -0.012, fall: 0.05, click: 0.8, dry: 0.004 }),
    개: () => struck(0.14, [[1046, 0.6, 0.022], [1572, 0.6, 0.02], [2093, 1, 0.02], [2790, 0.5, 0.015], [3520, 0.4, 0.012]], { click: 0.9, dry: 0.004 }),
    징: () => struck(3.6, [[219.2, 1, 1.1], [220.8, 0.8, 1.2], [437, 0.45, 0.7], [533, 0.3, 0.5], [662, 0.28, 0.35], [871, 0.18, 0.22], [1190, 0.1, 0.12]], { drop: -0.022, fall: 0.35, click: 0.5, dry: 0.012, bite: 0.3 }),
    뚝: () => struck(0.16, [[587, 1, 0.022], [1430, 0.45, 0.01], [2380, 0.15, 0.005]], { click: 0.7, dry: 0.0015 }),
    딱: () => struck(0.16, [[880, 1, 0.024], [2170, 0.5, 0.01], [3600, 0.2, 0.005]], { click: 0.9, dry: 0.0015 }),
    똑: () => { const a = blank(0.3); let ph = 0; for (let i = 0; i < a.length; i++) { const t = i / RATE; ph += TAU * (760 + 900 * Math.min(1, t / 0.05)) / RATE; a[i] = Math.sin(ph) * Math.exp(-t / 0.035) * Math.min(1, t / 0.002); } return a; },
    찌르: () => { const a = blank(0.5); for (let k = 0; k < 9; k++) { const s = Math.round(RATE * (k * 0.046 + (k > 3 ? 0.05 : 0))); for (let i = 0; i < 800; i++) a[s + i] += Math.sin(TAU * 4380 * i / RATE) * Math.sin(Math.PI * i / 800) ** 2; } return a; },
  };

  const bank = {}, jobs = [];
  const wrap = a => { const b = new AudioBuffer({ length: a.length, numberOfChannels: 1, sampleRate: RATE }); b.copyToChannel(a, 0); return b; };
  const drumOf = k => bank[k] || (bank[k] = wrap(seal(PARTS[k]())));
  const noteOf = (by, n) => { const m = near(n, MAKE[by][0]), k = by + m; return [bank[k] || (bank[k] = wrap(MAKE[by][1](m))), 2 ** ((n - m) / 12)]; };
  for (const k of ['뚝', '딱', '쿵', '덕', '똑', '찌르']) jobs.push(() => drumOf(k));
  for (const by of ['gaya', 'komun', 'flute']) for (const n of MAKE[by][0]) jobs.push(() => noteOf(by, n));
  for (const k of ['둥', '갱', '개', '징']) jobs.push(() => drumOf(k));
  for (const by of ['chime', 'yang']) for (const n of MAKE[by][0]) jobs.push(() => noteOf(by, n));
  /* 한 번에 하나씩, 화면이 멎지 않게 나눠서 만든다 */
  const prep = () => { try { jobs.shift()?.(); } catch { jobs.length = 0; } };

  /* ================= 악보 읽기 ================= */
  const STEP = { 도: 0, 레: 2, 미: 4, 파: 5, 솔: 7, 라: 9, 시: 11 }, FIVE = [0, 2, 4, 7, 9];
  const count = (w, c) => w.split(c).length - 1;
  const read = line => {
    const one = w => ({ n: 60 + STEP[w[0]] + (count(w, "'") - count(w, ',')) * 12, sharp: count(w, '#'), shake: w.includes('~'), bend: w.includes('>') });
    const all = line.trim().split(/[\s|]+/).map(w => { if (w === '.') return null; if (!(w[0] in STEP)) return { hit: w }; const [first, ...with_] = w.split('+').map(one); return { ...first, with: with_ }; });
    /* 다음 음이 나올 때까지 몇 칸인가. 부는 악기가 숨을 끊을 때를 안다 */
    all.forEach((w, i) => { if (w) for (w.len = 1; w.len < all.length && !all[(i + w.len) % all.length]; w.len++); });
    return all;
  };
  for (const s of [YARD, MINE, RUSH]) for (const p of s.parts) p.line = read(p.line);
  /* 다섯 음(도레미솔라) 안에서 by칸 옮긴다. 가락의 모양은 그대로인데 조가 바뀐다 */
  const shift = (n, by) => { const i = FIVE.indexOf(n % 12); if (!by || i < 0) return n; const k = i + by; return (Math.floor(n / 12) + Math.floor(k / 5)) * 12 + FIVE[(k % 5 + 5) % 5]; };

  /* ================= 치기 ================= */
  const LOUD = 0.4;   // 음악 전체의 크기. 효과음보다 작아야 손맛이 산다
  const AHEAD = 0.2;   // 이만큼(초) 앞서 악보를 읽어 둔다. 화면이 잠깐 버벅여도 박자는 흔들리지 않는다
  let ac = null, gate = null, dim = null, veil = null, room = null, song = null, next = 0, pos = 0, warm = 0, was = 0, mute = false, soft = false, chirp = 0, drip = 0;
  const live = new Set();
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  /* 소리를 내보낼 곳을 잇는다. 악기 > 흐림막(멈췄을 때) > 눈치(큰 효과음이 날 때 비켜 준다) > 음량. room은 굴의 울림이다 */
  const open = (context, out) => { try { ac = context; wire(out); } catch { ac = null; } };   // 음악을 못 내는 기계에서도 효과음은 난다
  const wire = out => {
    gate = gain(mute ? 0 : LOUD, out); dim = gain(1, gate);
    veil = ac.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 15000; veil.Q.value = 0.3; veil.connect(dim);
    const echo = ac.createConvolver(), n = Math.round(ac.sampleRate * 1.3), b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const t = i / ac.sampleRate; low += (rand() - low) * (0.5 * Math.exp(-t * 2.2) + 0.08); d[i] = t < 0.016 ? 0 : low * Math.exp(-t * 5.2); } }
    echo.buffer = b; echo.connect(veil); room = gain(0.55, echo);
    song = null; live.clear();
  };
  const WET = { gaya: 0.3, komun: 0.12, flute: 0.5, chime: 0.5, yang: 0.35, drum: 0.1 };
  /* 소리 하나. rate 빠르기(높이), cut초 뒤부터 잦아든다 */
  const ring = (buf, t, v, { rate = 1, pan = 0, wet = 0.1, cut = 0, off = 0.09, shake = 0, bend = 0 } = {}) => {
    const s = ac.createBufferSource(), g = ac.createGain(), p = s.playbackRate;
    s.buffer = buf; p.setValueAtTime(rate, t); g.gain.setValueAtTime(v, t);
    /* 농현: 뜯고 나서 왼손으로 줄을 눌러 떤다. 꺾기: 반음 위에서 툭 떨어진다 */
    if (shake) p.setValueAtTime(rate, t + 0.16);
    if (shake) for (let k = 1; k < 13; k++) p.linearRampToValueAtTime(rate * 2 ** ((k % 2 ? 1 : -0.35) * Math.min(1, k / 4) * 0.42 / 12), t + 0.16 + k * 0.088);
    if (bend) { p.setValueAtTime(rate, t + bend * 0.45); p.linearRampToValueAtTime(rate * 2 ** (-1 / 12), t + bend * 0.45 + 0.05); }
    s.connect(g);
    let end = g;
    if (pan && ac.createStereoPanner) { end = ac.createStereoPanner(); end.pan.value = pan; g.connect(end); }
    end.connect(veil);
    if (wet) { const w = ac.createGain(); w.gain.value = wet; end.connect(w); w.connect(room); }
    s.start(t);
    if (cut) { g.gain.setTargetAtTime(0, t + cut, off); s.stop(t + cut + off * 6); }
    live.add(s); s.onended = () => { live.delete(s); g.disconnect(); };
  };
  /* 생황. 대나무 통 여럿을 한꺼번에 불어 화음을 길게 끈다. 길이가 제각각이라 만들어 두지 않고 바로 낸다 */
  let reed = null;
  const drone = (n, t, v, len) => {
    reed = reed && reed.ac === ac ? reed : { ac, wave: ac.createPeriodicWave(new Float32Array(9), Float32Array.of(0, 1, 0.5, 0.42, 0.24, 0.2, 0.08, 0.06, 0.03)) };
    const g = ac.createGain(), w = ac.createGain(), end = t + len;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.22, len * 0.4)); g.gain.setValueAtTime(v, Math.max(t + len * 0.5, end - 0.05)); g.gain.linearRampToValueAtTime(0, end + 0.2);
    g.connect(veil); w.gain.value = 0.5; g.connect(w); w.connect(room);
    for (const cents of [-5, 5]) { const s = ac.createOscillator(); s.setPeriodicWave(reed.wave); s.frequency.value = hz(n) * 2 ** (cents / 1200); s.connect(g); s.start(t); s.stop(end + 0.22); live.add(s); s.onended = () => { live.delete(s); g.disconnect(); }; }
  };
  const HITS = {
    쿵: (t, v) => ring(drumOf('쿵'), t, v, { pan: -0.12, rate: 1 + rand() * 0.012 }),
    덕: (t, v) => ring(drumOf('덕'), t, v * 0.62, { pan: 0.18, rate: 1 + rand() * 0.02 }),
    톡: (t, v) => ring(drumOf('덕'), t, v * 0.26, { pan: 0.22, rate: 1.08 + rand() * 0.03 }),
    덩: (t, v) => { HITS.쿵(t, v * 1.1); HITS.덕(t + 0.004, v * 0.9); },
    기덕: (t, v) => { HITS.톡(t - 0.055, v * 0.9); HITS.덕(t, v * 0.85); },
    더러: (t, v, step) => { for (let k = 0; k < 4; k++) HITS.톡(t + k * step * 0.27, v * [1.1, 0.75, 0.85, 1][k]); },
    둥: (t, v) => ring(drumOf('둥'), t, v, { wet: 0.16, rate: 1 + rand() * 0.01 }),
    갱: (t, v) => ring(drumOf('갱'), t, v, { pan: -0.25, cut: 0.16 }),
    개: (t, v) => ring(drumOf('개'), t, v * 0.8, { pan: -0.25 }),
    뚝: (t, v) => ring(drumOf('뚝'), t, v * 0.8, { pan: -0.2, wet: 0.5 }),
    딱: (t, v) => ring(drumOf('딱'), t, v * 0.95, { pan: 0.2, wet: 0.5 }),
    징: (t, v) => ring(drumOf('징'), t, v, { wet: 0.3 }),
  };
  const COOL = { turn: 0 };
  /* 한 칸에 적힌 것을 모두 친다 */
  const strike = (S, at, t, o, step) => {
    const c = S === YARD ? COOL : COLORS[o.cave] || COOL, key = S.key || 0, round = Math.floor(at / S.parts[0].line.length), full = Math.min(1, warm * 0.85 + o.night * 0.25);
    for (const p of S.parts) {
      const w = p.line[at % p.line.length];
      if (!w || w.hit === 'x' || (p.king !== undefined && p.king !== !!o.king)) continue;
      const open = p.from ? Math.min(1, Math.max(0, (full - p.from) / 0.14)) : 1, beat = at % (S.bar / (S.bar > 8 ? 4 : 2)) ? 0.86 : 1, v = (round % 2 && p.again !== undefined ? p.again : p.vol) * open * beat * (1 + rand() * 0.07);
      if (v < 0.015) continue;
      const when = t + 0.004 + (at % S.bar ? Math.abs(rand()) * 0.006 : 0);
      if (w.hit) { HITS[w.hit](when, v, step); continue; }
      const say = (by, n, vol, more = {}) => { const [b, r] = noteOf(by, n + key); ring(b, when, vol, { rate: r, pan: p.pan || 0, wet: WET[by], cut: p.cut || 0, shake: w.shake, bend: w.bend ? w.len * step : 0, ...more }); };
      const n = shift(w.n, c.turn) + w.sharp;
      if (p.by === 'saeng') { for (const q of [w, ...w.with]) drone(q.n + key, when, v, w.len * step); continue; }
      if (p.by === 'flute') { say('flute', n, v, { cut: Math.min(2.3, w.len * step * 0.96), off: 0.05, pan: 0.12 }); continue; }
      say(p.by, p.by === 'komun' && n < 40 ? n + 12 : n, v);
      if (p.lead && c.also) say(c.also, n + c.up * 12, v * c.vol / 0.6, { pan: 0.25, shake: false, bend: 0 });
    }
    if (c.big && !(at % 6) && S === MINE) HITS.둥(t + 0.004, 0.36);
    /* 노래가 한 바퀴 돌 때마다 징을 울린다 */
    if (S !== YARD && !(at % S.parts[0].line.length)) HITS.징(t + 0.004, 0.26);
  };
  const SONGS = { yard: YARD, mine: MINE, rush: RUSH };
  /* 노래 바꾸기. 울리던 것은 얼른 거두고 처음부터 시작한다. 자진모리에서 휘모리로 넘어갈 때는 끊지 않고 이어 친다 */
  const turnTo = (name, now) => {
    const flow = song === 'mine' && name === 'rush';
    if (!flow) for (const s of live) { try { s.stop(now + 0.03); } catch { /* 이미 멎었다 */ } }
    if (!flow || next < now) next = now + (name === 'yard' && was ? 0.5 : 0.06);
    song = name; pos = 0; warm = 0;
    if (name === 'yard') { chirp = now + 1.2; drip = now + 3; }
  };
  /* 화면이 바뀔 때마다 부른다. o.song 부를 노래, heat 급한 정도, night 시간이 지난 정도, cave 몇 번째 굴, king 왕이 나와 있는가, soft 멈춰 있는가 */
  const tick = (...a) => { if (ac && !mute) try { march(...a); } catch { ac = null; } };   // 음악이 잘못되어도 게임은 멈추지 않는다
  const march = (o, now = ac.currentTime) => {
    const dt = Math.min(0.2, Math.max(0, now - was));
    if ((o.song || null) !== song) turnTo(o.song || null, now);
    was = now;
    if (!!o.soft !== soft) { soft = !!o.soft; veil.frequency.setTargetAtTime(soft ? 620 : 15000, now, 0.12); }
    if (!song) return;
    const S = SONGS[song];
    warm += ((o.heat || 0) - warm) * (1 - Math.exp(-dt / 0.45));
    if (next < now - 0.05) next = now + 0.05;   // 화면이 가려졌다가 돌아왔다
    while (next < now + AHEAD) {
      const step = 1 / S.pace(o.night || 0, warm);
      strike(S, pos++, next, { cave: 0, night: 0, ...o }, step);
      next += step;
    }
    /* 첫 화면의 밤. 풀벌레가 울고 물방울이 떨어진다 */
    if (S === YARD) {
      if (now > chirp) { ring(drumOf('찌르'), now + 0.02, 0.035, { pan: rand() * 0.8, wet: 0.25, rate: 1 + rand() * 0.02 }); chirp = now + 1.5 + Math.abs(rand()) * 2.4; }
      if (now > drip) { ring(drumOf('똑'), now + 0.02, 0.09, { pan: rand() * 0.7, wet: 1.2, rate: 1 + rand() * 0.25 }); drip = now + 4 + Math.abs(rand()) * 5; }
    }
  };
  /* 큰 소리가 날 때 음악이 잠깐 비켜 준다 */
  const dip = (to, sec) => { if (!ac) return; const t = ac.currentTime; dim.gain.cancelScheduledValues(t); dim.gain.setTargetAtTime(to, t, 0.03); dim.gain.setTargetAtTime(1, t + sec, 0.22); };
  return {
    open, tick, dip, prep, get left() { return jobs.length; }, get song() { return song; }, get pos() { return pos; },
    get mute() { return mute; }, set mute(v) { mute = v; if (ac) { gate.gain.setTargetAtTime(v ? 0 : LOUD, ac.currentTime, 0.04); if (v) { for (const s of live) { try { s.stop(ac.currentTime + 0.25); } catch { /* 이미 멎었다 */ } } song = null; } } },
  };
})();
