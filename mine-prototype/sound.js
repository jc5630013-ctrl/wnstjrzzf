/* 60초 광산의 효과음. 소리 파일은 하나도 없고 그때그때 만들어 낸다. play(이름)으로 낸다. 배경음악은 band.js에 있다 */
'use strict';
const SOUND = (() => {
  let ac = null, out = null, noiseBuf = null, mute = false, key = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);
  /* 브라우저는 손가락이 닿은 다음에야 소리를 허락한다 */
  const wake = () => {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        /* 음악과 효과음이 한꺼번에 몰려도 찢어지지 않게 마지막에서 눌러 준다 */
        const lid = ac.createDynamicsCompressor(); lid.threshold.value = -9; lid.knee.value = 6; lid.ratio.value = 12; lid.attack.value = 0.002; lid.release.value = 0.12;
        const trim = ac.createGain(); trim.gain.value = 0.76; lid.connect(trim); trim.connect(ac.destination);   /* 누르는 장치가 저절로 키운 만큼 도로 줄인다 */
        out = ac.createGain(); out.gain.value = 2.3; out.connect(lid);
        MUSIC.open(ac, lid);
      }
      if (ac.state !== 'running' && !document.hidden) ac.resume();
      if (!noiseBuf) {
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
    } catch { ac = null; }
  };
  const env = (vol, dur, at) => {
    const g = ac.createGain(), t = ac.currentTime + at;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    return [g, t];
  };
  const tone = (f, dur, { to = f, type = 'square', vol = 0.05, at = 0 } = {}) => {
    if (!ac || mute) return;
    const [g, t] = env(vol, dur, at), o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f * key, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to * key), t + dur);
    o.connect(g); o.start(t); o.stop(t + dur);
  };
  const hiss = (dur, freq, { vol = 0.12, at = 0 } = {}) => {
    if (!ac || mute) return;
    const [g, t] = env(vol, dur, at), s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noiseBuf;
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    s.connect(f); f.connect(g); s.start(t, Math.random() * 0.2, dur);
  };
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];   // 잇달아 캘 때 올라가는 음
  const SOUNDS = {
    tick: (q = 0) => { hiss(0.04, 2400 + q * 1800, { vol: 0.06 + q * 0.02 }); tone(rnd(300, 360) * (1 + q * 0.95), 0.03 + q * 0.012, { vol: 0.012 + q * 0.012 }); },   // 다 캐 갈수록 소리가 높아진다
    /* 광물이 문에 박히는 소리는 찰수록 높아진다 */
    stud: q => { const f = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319][Math.round(q * 9)]; hiss(0.03, 3400, { vol: 0.16 }); tone(f, 0.16, { type: 'triangle', vol: 0.09 }); tone(f * 2, 0.07, { type: 'sine', vol: 0.04 }); },
    croak: () => { [[190, 0], [150, 0.09]].forEach(([f, at]) => tone(f, 0.12, { to: f * 1.5, type: 'square', vol: 0.05, at })); },   /* 개구리 */
    /* 서부: 물을 퍼 올린다, 한 발 쏜다, 탄을 잰다, 바퀴가 둘러선다, 하모니카, 강물, 기적, 기차, 춤곡, 박차 */
    scoop: () => { hiss(0.14, 1300, { vol: 0.16 }); tone(520, 0.1, { to: 980, type: 'sine', vol: 0.09 }); [1568, 2093].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.05, at: 0.07 + i * 0.05 })); },
    bang: () => { hiss(0.05, 2600, { vol: 0.42 }); hiss(0.2, 520, { vol: 0.4 }); tone(240, 0.13, { to: 54, type: 'triangle', vol: 0.24 }); hiss(0.26, 1100, { vol: 0.07, at: 0.06 }); },
    reload: () => { for (let i = 0; i < 7; i++) { hiss(0.022, 4400, { vol: 0.2, at: i * 0.045 }); tone(1500 + i * 60, 0.025, { vol: 0.03, at: i * 0.045 }); } hiss(0.04, 1500, { vol: 0.34, at: 0.36 }); tone(320, 0.07, { to: 190, vol: 0.08, at: 0.36 }); },
    fort: () => { for (let i = 0; i < 4; i++) { hiss(0.07, 420 + i * 70, { vol: 0.34, at: i * 0.055 }); tone(150 + i * 18, 0.09, { to: 84, type: 'triangle', vol: 0.18, at: i * 0.055 }); } tone(410, 0.3, { to: 300, type: 'sawtooth', vol: 0.02, at: 0.1 }); },
    harp: () => { [[0, 0.42, [392, 494, 587]], [0.36, 0.3, [440, 523, 698]], [0.62, 0.95, [392, 494, 587, 784]]].forEach(([at, d, list]) => list.forEach(f => { tone(f, d, { to: f * 0.985, type: 'sawtooth', vol: 0.034, at }); tone(f * 1.006, d, { type: 'square', vol: 0.016, at }); })); },
    river: () => { hiss(0.5, 420, { vol: 0.5 }); hiss(0.5, 1500, { vol: 0.24, at: 0.06 }); for (let i = 1; i < 5; i++) { hiss(0.5, 380 + i * 60, { vol: 0.42 - i * 0.05, at: i * 0.26 }); hiss(0.4, 2100, { vol: 0.14, at: i * 0.26 + 0.1 }); } },
    whistle: () => { for (const [at, d] of [[0, 0.16], [0.22, 0.6]]) [587, 740, 880].forEach(f => { tone(f * 0.97, d, { to: f, type: 'triangle', vol: 0.085, at }); tone(f * 2, d * 0.8, { type: 'sine', vol: 0.02, at }); hiss(0.1, 3200, { vol: 0.05, at }); }); },
    train: () => { for (let i = 0; i < 12; i++) { const at = 0.12 * i - i * i * 0.0022; hiss(0.08, i % 2 ? 640 : 460, { vol: 0.4, at }); tone(i % 2 ? 92 : 74, 0.08, { to: 52, type: 'triangle', vol: 0.16, at }); } hiss(0.5, 160, { vol: 0.4 }); },
    hoedown: () => { [392, 494, 587, 784, 587, 494, 440, 523, 659, 880, 659, 523, 392, 587, 784, 988].forEach((f, i) => { tone(f, 0.12, { to: f * 0.99, type: 'triangle', vol: 0.11, at: i * 0.085 }); tone(f * 2, 0.05, { type: 'square', vol: 0.018, at: i * 0.085 }); if (i % 4 === 2) hiss(0.04, 1900, { vol: 0.16, at: i * 0.085 }); }); },
    spur: () => { tone(2637, 0.07, { type: 'sine', vol: 0.028 }); tone(3520, 0.09, { type: 'sine', vol: 0.022, at: 0.03 }); },
    halt: () => { [1568, 1175, 880, 587].forEach((f, i) => tone(f, 0.3, { to: f * 0.72, type: 'sine', vol: 0.08, at: i * 0.07 })); tone(110, 1.1, { to: 55, type: 'triangle', vol: 0.2, at: 0.2 }); },   /* 시간이 멈춘다 */
    apex: () => { tone(98, 0.9, { to: 196, type: 'sawtooth', vol: 0.1 }); [392, 523, 659, 784, 1047, 1568].forEach((f, i) => { tone(f, 0.7 - i * 0.06, { type: 'triangle', vol: 0.09, at: 0.05 + i * 0.045 }); tone(f * 2, 0.4, { type: 'sine', vol: 0.035, at: 0.05 + i * 0.045 }); }); hiss(0.7, 4200, { vol: 0.09, at: 0.04 }); },   /* 초월 */
    full: () => { [784, 1047, 1319, 1568].forEach((f, i) => { tone(f, 0.3, { type: 'triangle', vol: 0.09, at: 0.06 + i * 0.05 }); tone(f * 2, 0.2, { type: 'sine', vol: 0.03, at: 0.06 + i * 0.05 }); }); },
    clasp: () => { hiss(0.05, 3000, { vol: 0.26 }); tone(1180, 0.12, { to: 420, vol: 0.05 }); tone(210, 0.14, { to: 90, type: 'triangle', vol: 0.14, at: 0.02 }); },
    gate: () => { hiss(0.55, 240, { vol: 0.46 }); hiss(0.4, 1300, { vol: 0.12, at: 0.04 }); tone(74, 0.5, { to: 52, type: 'sawtooth', vol: 0.06 }); tone(110, 0.2, { to: 44, type: 'triangle', vol: 0.2, at: 0.42 }); [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.08, at: 0.4 + i * 0.05 })); },
    hop: n => { const f = [523, 587, 659, 784, 880, 1047][Math.min(n, 5)]; tone(f * 0.5, 0.12, { to: f, type: 'triangle', vol: 0.12 }); tone(f, 0.26, { to: f * 0.4, type: 'sine', vol: 0.07, at: 0.1 }); hiss(0.06, 700, { vol: 0.1 }); },
    /* 창살거미: 줄을 타고 내려온다, 창살이 땅에 박힌다, 창살에 맞는다, 창살이 부러진다, 다 부러져 쏟아진다 */
    thread: () => { tone(1500, 0.7, { to: 420, type: 'triangle', vol: 0.05 }); hiss(0.6, 4200, { vol: 0.05 }); },
    clang: () => { hiss(0.09, 2400, { vol: 0.34 }); hiss(0.2, 240, { vol: 0.36 }); [233, 349, 587, 831].forEach((f, i) => tone(f, 0.5 - i * 0.08, { to: f * 0.985, type: i ? 'triangle' : 'sawtooth', vol: i ? 0.085 : 0.05 })); },
    clink: () => { hiss(0.03, 4200, { vol: 0.12 }); tone(1245, 0.08, { to: 1180, type: 'triangle', vol: 0.05 }); },
    bar: n => { const f = 740 * 2 ** (n * 2 / 12); hiss(0.05, 3400, { vol: 0.3 }); tone(f, 0.22, { to: f * 0.98, type: 'triangle', vol: 0.12 }); tone(f * 2.76, 0.12, { type: 'sine', vol: 0.05 }); tone(180, 0.07, { to: 90, vol: 0.05 }); },
    unbar: () => { hiss(0.12, 2600, { vol: 0.34 }); [1568, 1245, 1760, 1397, 1109].forEach((f, i) => { tone(f, 0.12, { type: 'triangle', vol: 0.07, at: 0.03 + i * 0.045 }); hiss(0.03, 3800, { vol: 0.12, at: 0.03 + i * 0.045 }); }); [523, 784, 1047].forEach((f, i) => tone(f, 0.24, { type: 'triangle', vol: 0.09, at: 0.12 + i * 0.05 })); },
    crash: () => { hiss(0.14, 700, { vol: 0.14 }); tone(120, 0.1, { to: 60, type: 'triangle', vol: 0.06 }); },
    /* 광물을 얻는다. 잇달아 캘수록 소리가 한 음씩 올라간다 */
    gem: (n = 0) => { const f = SCALE[Math.min(n, SCALE.length - 1)]; tone(f * 1.26, 0.06, { vol: 0.025 }); tone(f * 1.89, 0.14, { type: 'triangle', vol: n ? 0.07 : 0.05, at: 0.04 }); if (n) tone(f * 2.52, 0.16, { type: 'sine', vol: 0.04, at: 0.07 }); },
    /* 손으로 캐기: 연장을 잡는다, 튕긴다, 쇠가 부딪친다, 철에 튕긴다, 내리찍는다, 다이아몬드가 깨진다, 내려선다, 다 쉬었다 */
    grab: () => { tone(210, 0.09, { to: 330, type: 'triangle', vol: 0.09 }); },
    fling: () => { hiss(0.2, 1500, { vol: 0.2 }); hiss(0.14, 3200, { vol: 0.07, at: 0.03 }); tone(330, 0.16, { to: 820, type: 'triangle', vol: 0.06 }); },
    ting: (n = 0) => { const f = 1180 + Math.min(n, 7) * 95; hiss(0.035, 4600, { vol: 0.2 }); tone(f, 0.11, { type: 'triangle', vol: 0.07 }); tone(f * 2.76, 0.07, { type: 'sine', vol: 0.05 }); tone(240, 0.05, { to: 120, type: 'triangle', vol: 0.13 }); },
    boing: (n = 0) => { const f = 520 + Math.min(n, 7) * 60; hiss(0.03, 5200, { vol: 0.16 }); tone(f, 0.2, { to: f * 1.9, type: 'triangle', vol: 0.1 }); tone(f * 3.1, 0.12, { type: 'sine', vol: 0.05 }); },
    pound: () => { hiss(0.1, 340, { vol: 0.5 }); hiss(0.05, 2600, { vol: 0.14 }); tone(165, 0.15, { to: 52, type: 'triangle', vol: 0.26 }); },
    shard: () => { [2093, 2637, 3136, 2349].forEach((f, i) => tone(f, 0.1, { type: 'sine', vol: 0.05, at: i * 0.028 })); hiss(0.12, 6800, { vol: 0.1 }); },
    land: () => { hiss(0.06, 620, { vol: 0.13 }); tone(190, 0.07, { to: 110, type: 'triangle', vol: 0.08 }); },
    open: () => { hiss(0.25, 420, { vol: 0.25 }); [392, 523, 784].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.1, at: 0.04 + i * 0.06 })); },
    slap: () => { hiss(0.05, 1500, { vol: 0.12 }); tone(210, 0.04, { to: 130, vol: 0.02 }); },
    kill: () => { hiss(0.16, 900, { vol: 0.17 }); tone(260, 0.16, { to: 90, vol: 0.05 }); },
    hurt: () => { hiss(0.06, 500, { vol: 0.13 }); tone(170, 0.08, { to: 100, vol: 0.03 }); },
    leap: n => { hiss(0.07, 620 + n * 90, { vol: 0.2 }); tone(150 + n * 24, 0.13, { to: 300 + n * 40, type: 'triangle', vol: 0.1 }); },
    beep: n => { const f = n < 6 ? 988 : 784; tone(f, 0.07, { vol: n < 6 ? 0.055 : 0.04 }); hiss(0.05, 220, { vol: 0.24 }); if (n < 4) tone(f, 0.06, { vol: 0.05, at: 0.12 }); },
    back: () => { tone(1047, 0.05, { type: 'triangle', vol: 0.08 }); tone(1568, 0.1, { type: 'triangle', vol: 0.07, at: 0.04 }); },
    snore: () => { tone(120, 0.5, { to: 82, type: 'triangle', vol: 0.12 }); tone(1300, 0.3, { to: 900, type: 'sine', vol: 0.04, at: 0.5 }); },
    mark: () => { tone(880, 0.04, { vol: 0.03 }); tone(1320, 0.05, { vol: 0.02, at: 0.03 }); },
    fall: () => { hiss(0.1, 1800, { vol: 0.16 }); tone(300, 0.4, { to: 60, type: 'triangle', vol: 0.1 }); },
    card: () => { tone(520, 0.06, { vol: 0.04 }); tone(780, 0.1, { vol: 0.04, at: 0.05 }); },
    boom: () => { hiss(0.45, 260, { vol: 0.45 }); tone(110, 0.4, { to: 30, type: 'triangle', vol: 0.2 }); },
    drill: () => { tone(90, 0.6, { to: 160, type: 'sawtooth', vol: 0.07 }); hiss(0.6, 1600, { vol: 0.12 }); },
    slash: () => { hiss(0.2, 3200, { vol: 0.2 }); tone(700, 0.14, { to: 200, vol: 0.04 }); },
    shoot: () => { tone(900, 0.07, { to: 420, vol: 0.02 }); hiss(0.05, 2600, { vol: 0.08 }); },
    gong: () => { hiss(0.06, 3000, { vol: 0.14 }); tone(196, 1.2, { to: 190, type: 'triangle', vol: 0.18 }); tone(523, 0.8, { to: 516, type: 'sine', vol: 0.07 }); },
    wind: () => { hiss(0.7, 1500, { vol: 0.16 }); [1568, 1319, 1047].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.05, at: 0.1 + i * 0.06 })); },
    pour: () => { hiss(0.5, 900, { vol: 0.1 }); [440, 587, 740, 880].forEach((f, i) => tone(f, 0.12, { type: 'sine', vol: 0.06, at: i * 0.09 })); },
    crow: () => { [[620, 700, 0.12, 0], [740, 820, 0.12, 0.15], [900, 1080, 0.18, 0.3], [1100, 640, 0.62, 0.5]].forEach(([f, to, d, at]) => tone(f, d, { to, type: 'sawtooth', vol: 0.06, at })); },
    ready: () => { tone(660, 0.06, { type: 'triangle', vol: 0.05 }); tone(990, 0.1, { type: 'triangle', vol: 0.05, at: 0.05 }); },
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, { vol: 0.045, at: i * 0.09 })),
    over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.12, at: i * 0.16 })),
    buy: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.1, { vol: 0.045, at: i * 0.06 })),
    no: () => tone(150, 0.14, { vol: 0.05 }),
    seat: () => { hiss(0.06, 1200, { vol: 0.2 }); [392, 523, 659, 1047].forEach((f, i) => tone(f, 0.14, { type: 'triangle', vol: 0.1, at: 0.05 + i * 0.07 })); },
    morph: () => { for (let i = 0; i < 9; i++) { const at = 0.72 * (1 - (1 - i / 9) ** 1.7); tone(118, 0.12, { to: 70, type: 'sine', vol: 0.1 + i * 0.016, at }); hiss(0.03, 900, { vol: 0.05 + i * 0.01, at }); } hiss(0.5, 3400, { vol: 0.2, at: 0.75 }); tone(196, 1.4, { to: 190, type: 'triangle', vol: 0.18, at: 0.75 }); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.09, at: 0.78 + i * 0.07 })); },
    peep: n => { const f = 380 + (n % 6) * 55; tone(f, 0.13, { to: f * 2.1, type: 'triangle', vol: 0.09, at: (n % 6) * 0.03 }); hiss(0.05, 900, { vol: 0.1 }); },
    rip: () => { hiss(0.12, 1900, { vol: 0.14 }); tone(520, 0.24, { to: 170, type: 'sawtooth', vol: 0.025 }); },
    gulp: big => { hiss(0.05, big ? 600 : 1100, { vol: 0.22 }); hiss(0.05, big ? 500 : 900, { vol: 0.18, at: 0.07 }); tone(big ? 130 : 230, 0.13, { to: big ? 60 : 110, type: 'triangle', vol: 0.16 }); },
    thud: () => { hiss(0.07, 520, { vol: 0.22 }); tone(170, 0.09, { to: 90, type: 'triangle', vol: 0.12 }); },
    squash: n => { const f = [392, 440, 523, 587, 659, 784, 880, 1047, 1175][Math.min(n, 8)]; hiss(0.09, 700, { vol: 0.26 }); tone(f * 0.5, 0.09, { to: f * 1.5, type: 'triangle', vol: 0.13 }); tone(f * 2, 0.16, { type: 'triangle', vol: 0.07, at: 0.07 }); },
    dive: () => { tone(420, 0.2, { to: 120, type: 'triangle', vol: 0.07 }); hiss(0.12, 500, { vol: 0.08 }); },
    roar: () => { tone(150, 0.7, { to: 58, type: 'sawtooth', vol: 0.12 }); tone(226, 0.6, { to: 84, type: 'square', vol: 0.05 }); hiss(0.6, 420, { vol: 0.34 }); },
    cheer: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.08, at: 0.05 + i * 0.05 })); },
    snip: () => { hiss(0.04, 5200, { vol: 0.22 }); tone(1900, 0.05, { to: 1100, vol: 0.05 }); hiss(0.07, 3600, { vol: 0.24, at: 0.07 }); tone(1300, 0.12, { to: 320, vol: 0.06, at: 0.07 }); },
    hide: () => { hiss(0.5, 1000, { vol: 0.14 }); [988, 784, 587, 440].forEach((f, i) => tone(f, 0.16, { type: 'sine', vol: 0.07, at: i * 0.07 })); },
    duck: () => hiss(0.09, 2800, { vol: 0.09 }),
    jackpot: () => { hiss(0.2, 300, { vol: 0.36 }); tone(120, 0.2, { to: 50, type: 'triangle', vol: 0.18 }); [988, 1319, 1568, 1976, 2637].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.07, at: 0.06 + i * 0.05 })); },
    roll: () => { hiss(0.6, 170, { vol: 0.42 }); tone(74, 0.6, { to: 58, type: 'sawtooth', vol: 0.05 }); },
    flat: () => { hiss(0.08, 460, { vol: 0.3 }); tone(190, 0.1, { to: 60, type: 'triangle', vol: 0.16 }); },
    jing: () => { hiss(0.08, 2400, { vol: 0.2 }); tone(131, 1.9, { to: 127, type: 'triangle', vol: 0.24 }); tone(262, 1.4, { to: 255, type: 'triangle', vol: 0.1 }); tone(415, 0.9, { to: 408, type: 'sine', vol: 0.07 }); },
    sweep: () => { hiss(0.22, 2000, { vol: 0.24 }); hiss(0.32, 1300, { vol: 0.26, at: 0.12 }); },
    knock: () => { for (const at of [0, 0.13]) { hiss(0.04, 700, { vol: 0.12, at }); tone(250, 0.05, { to: 170, type: 'triangle', vol: 0.08, at }); } },
    free: () => { hiss(0.3, 500, { vol: 0.34 }); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.24, { type: 'triangle', vol: 0.1, at: 0.08 + i * 0.07 })); },
    rumble: () => { hiss(0.5, 130, { vol: 0.5 }); hiss(0.5, 90, { vol: 0.4, at: 0.35 }); tone(52, 0.9, { to: 38, type: 'triangle', vol: 0.22 }); tone(104, 0.8, { to: 70, type: 'sawtooth', vol: 0.03 }); },
    /* 별난 몬스터와 왕: 광물을 당긴다, 뽑혔다, 바위에 묻는다, 심지가 탄다, 불씨가 꺼진다, 불꽃을 빤다, 불꽃이 꺼진다 */
    tug: () => { hiss(0.03, 2600, { vol: 0.1 }); tone(rnd(420, 520), 0.05, { to: 380, type: 'triangle', vol: 0.05 }); },
    pluck: () => { hiss(0.06, 1900, { vol: 0.24 }); tone(880, 0.09, { to: 1320, type: 'triangle', vol: 0.12 }); [784, 622, 466].forEach((f, i) => tone(f, 0.13, { type: 'triangle', vol: 0.09, at: 0.08 + i * 0.075 })); },
    bury: () => { hiss(0.2, 620, { vol: 0.28 }); hiss(0.12, 380, { vol: 0.24, at: 0.12 }); tone(392, 0.2, { to: 196, type: 'triangle', vol: 0.1 }); },
    fizz: () => { hiss(0.5, 5200, { vol: 0.13 }); hiss(0.5, 5600, { vol: 0.15, at: 0.45 }); hiss(0.5, 6200, { vol: 0.17, at: 0.9 }); for (let i = 0; i < 7; i++) tone(330 * 2 ** (i / 7), 0.07, { type: 'triangle', vol: 0.05 + i * 0.008, at: 0.24 * i * (1 - i * 0.03) }); },
    fizzle: () => { hiss(0.3, 2400, { vol: 0.16 }); tone(520, 0.24, { to: 150, type: 'triangle', vol: 0.08 }); },
    sip: () => { tone(420, 0.9, { to: 1180, type: 'sine', vol: 0.055 }); hiss(0.9, 3000, { vol: 0.05 }); for (let i = 0; i < 5; i++) tone(560 + i * 130, 0.06, { type: 'triangle', vol: 0.045, at: 0.12 + i * 0.17 }); },
    snuff: () => { hiss(0.3, 900, { vol: 0.24 }); tone(880, 0.32, { to: 165, type: 'triangle', vol: 0.13 }); },
    /* 땅을 파고든다, 흙이 들썩인다, 솟구친다, 방울을 흔든다, 바위를 겨눈다, 굴린다, 바위가 깨진다 */
    dig: () => { for (let i = 0; i < 4; i++) hiss(0.07, 760 - i * 110, { vol: 0.22, at: i * 0.08 }); tone(260, 0.3, { to: 90, type: 'triangle', vol: 0.1 }); },
    rustle: () => { for (let i = 0; i < 4; i++) hiss(0.09, 300 + i * 90, { vol: 0.2 + i * 0.03, at: i * 0.11 }); tone(82, 0.46, { to: 130, type: 'triangle', vol: 0.12 }); },
    pop: () => { hiss(0.14, 620, { vol: 0.36 }); tone(150, 0.16, { to: 420, type: 'triangle', vol: 0.16 }); },
    bells: () => { for (let i = 0; i < 6; i++) { const f = [2093, 2637, 2349, 3136, 2637, 3520][i]; tone(f, 0.16, { type: 'sine', vol: 0.05, at: i * 0.075 }); hiss(0.03, 6800, { vol: 0.08, at: i * 0.075 }); } },
    grind: () => { hiss(0.8, 210, { vol: 0.34 }); hiss(0.8, 900, { vol: 0.08 }); tone(64, 0.8, { to: 104, type: 'sawtooth', vol: 0.05 }); },
    kick: () => { hiss(0.06, 1300, { vol: 0.26 }); tone(190, 0.16, { to: 70, type: 'triangle', vol: 0.22 }); hiss(0.6, 190, { vol: 0.36, at: 0.06 }); },
    shatter: () => { hiss(0.16, 1100, { vol: 0.32 }); for (let i = 0; i < 5; i++) hiss(0.04, rnd(700, 2300), { vol: 0.14, at: 0.05 + i * 0.045 }); tone(140, 0.2, { to: 58, type: 'triangle', vol: 0.18 }); },
    /* 겨눈다, 거미줄을 뱉는다, 거미줄이 붙는다, 거미줄이 찢어진다, 발을 구른다, 뿔이 박힌다 */
    hiss: () => { hiss(0.5, 3600, { vol: 0.17 }); tone(230, 0.5, { to: 340, type: 'sawtooth', vol: 0.03 }); },
    spit: () => { hiss(0.09, 1900, { vol: 0.22 }); tone(640, 0.14, { to: 210, type: 'triangle', vol: 0.12 }); },
    splat: () => { hiss(0.1, 520, { vol: 0.28 }); hiss(0.14, 1700, { vol: 0.12, at: 0.03 }); tone(300, 0.12, { to: 130, type: 'triangle', vol: 0.12 }); },
    tear: () => { for (let i = 0; i < 4; i++) hiss(0.045, 2500 + i * 700, { vol: 0.24, at: i * 0.04 }); tone(620, 0.16, { to: 1240, type: 'triangle', vol: 0.08 }); },
    paw: () => { for (const at of [0, 0.34, 0.68]) { hiss(0.16, 420, { vol: 0.28, at }); tone(96, 0.12, { to: 62, type: 'triangle', vol: 0.12, at }); } },
    bonk: () => { hiss(0.1, 420, { vol: 0.46 }); tone(120, 0.34, { to: 46, type: 'triangle', vol: 0.26 }); [622, 933, 1244].forEach((f, i) => tone(f, 0.5 - i * 0.1, { to: f * 0.98, type: 'triangle', vol: 0.06, at: 0.02 })); },
    /* 신성과 판타지 연장 */
    holy: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 1.3 - i * 0.12, { type: 'sine', vol: 0.075, at: i * 0.05 }); tone(f * 1.004, 1.1, { type: 'triangle', vol: 0.03, at: i * 0.05 }); }); hiss(0.8, 5200, { vol: 0.07 }); },
    burn: () => { hiss(0.9, 340, { vol: 0.42 }); hiss(0.5, 1900, { vol: 0.16, at: 0.05 }); for (let i = 0; i < 7; i++) hiss(0.03, rnd(2200, 4200), { vol: 0.13, at: 0.1 + i * 0.09 + rnd(0, 0.04) }); tone(92, 0.8, { to: 48, type: 'sawtooth', vol: 0.08 }); },
    crack: () => { hiss(0.09, 1500, { vol: 0.3 }); hiss(0.7, 150, { vol: 0.46, at: 0.04 }); for (let i = 0; i < 6; i++) hiss(0.04, rnd(700, 1700), { vol: 0.16, at: 0.07 + i * 0.055 }); tone(70, 0.7, { to: 36, type: 'triangle', vol: 0.2 }); },
    halo: () => [784, 988, 1175, 1568].forEach((f, i) => { tone(f, 0.7, { type: 'sine', vol: 0.085, at: i * 0.07 }); tone(f * 2.76, 0.25, { type: 'sine', vol: 0.018, at: i * 0.07 }); }),
    stir: () => { hiss(0.3, 3600, { vol: 0.16 }); [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.34, { type: 'triangle', vol: 0.1, at: i * 0.045 })); },
    breath: () => { hiss(1, 420, { vol: 0.46 }); hiss(0.9, 1300, { vol: 0.24, at: 0.04 }); tone(124, 0.9, { to: 66, type: 'sawtooth', vol: 0.06 }); },
    hatch: () => { hiss(0.06, 1700, { vol: 0.3 }); hiss(0.05, 1100, { vol: 0.26, at: 0.07 }); tone(420, 0.34, { to: 980, type: 'sawtooth', vol: 0.05, at: 0.1 }); tone(300, 0.42, { to: 640, type: 'triangle', vol: 0.12, at: 0.1 }); tone(980, 0.3, { to: 520, type: 'sawtooth', vol: 0.045, at: 0.42 }); hiss(0.5, 700, { vol: 0.16, at: 0.12 }); },
    clap: () => { hiss(0.04, 1500, { vol: 0.24 }); tone(340, 0.07, { to: 180, type: 'triangle', vol: 0.12 }); hiss(0.03, 900, { vol: 0.14, at: 0.06 }); },
    zap: () => { hiss(0.07, 5600, { vol: 0.2 }); tone(rnd(1500, 2100), 0.1, { to: 180, type: 'sawtooth', vol: 0.055 }); tone(rnd(700, 950), 0.12, { to: 90, vol: 0.04, at: 0.012 }); },
    charge: () => { for (let i = 0; i < 6; i++) { const at = i * 0.062 + (i % 2) * 0.018; hiss(0.05, 300, { vol: 0.24, at }); tone(150, 0.05, { to: 80, type: 'triangle', vol: 0.12, at }); } hiss(0.4, 1500, { vol: 0.12 }); },
    pierce: () => { hiss(0.05, 4300, { vol: 0.2 }); hiss(0.09, 620, { vol: 0.24, at: 0.02 }); tone(860, 0.09, { to: 210, vol: 0.045 }); },
    zest: () => { hiss(0.05, 900, { vol: 0.2 }); tone(150, 0.12, { to: 92, type: 'triangle', vol: 0.18 }); hiss(0.04, 2100, { vol: 0.16, at: 0.13 }); tone(330, 0.07, { to: 260, type: 'triangle', vol: 0.09, at: 0.13 }); hiss(0.05, 900, { vol: 0.18, at: 0.2 }); tone(170, 0.12, { to: 100, type: 'triangle', vol: 0.15, at: 0.2 }); },
    smite: () => { hiss(0.06, 4600, { vol: 0.2 }); hiss(0.3, 300, { vol: 0.34, at: 0.02 }); tone(1568, 0.3, { to: 392, type: 'triangle', vol: 0.09 }); tone(98, 0.3, { to: 44, type: 'triangle', vol: 0.18, at: 0.02 }); },
    mana: () => [659, 988, 1319, 1760, 2349].forEach((f, i) => tone(f, 0.22, { type: 'sine', vol: 0.075, at: i * 0.04 })),
    power: () => { hiss(0.4, 3000, { vol: 0.12 }); [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.1, at: i * 0.05 })); tone(196, 0.9, { to: 192, type: 'triangle', vol: 0.14 }); },
    /* 굴마다 누르는 물건: 쐐기가 빠진다, 바위가 구른다, 바위가 부딪쳐 부서진다, 얼음이 깨지고 물이 튄다, 심지가 탄다, 등불이 켜진다, 빛이 수정에 부딪친다 */
    fade: () => { [784, 659, 523, 392, 294].forEach((f, i) => { tone(f, 0.24, { to: f * 0.86, type: 'triangle', vol: 0.12, at: i * 0.085 }); tone(f * 2, 0.1, { type: 'sine', vol: 0.03, at: i * 0.085 }); }); hiss(0.6, 900, { vol: 0.14 }); tone(147, 0.7, { to: 74, type: 'triangle', vol: 0.16, at: 0.34 }); },   /* 힘이 빠진다 */
    wedge: () => { hiss(0.03, 2600, { vol: 0.3 }); tone(410, 0.08, { to: 250, type: 'triangle', vol: 0.2 }); tone(620, 0.07, { to: 390, type: 'triangle', vol: 0.12, at: 0.07 }); hiss(0.16, 480, { vol: 0.18, at: 0.05 }); },
    tumble: () => { hiss(0.9, 150, { vol: 0.42 }); for (let i = 0; i < 8; i++) { const at = 0.02 + i * 0.13 - i * i * 0.004; hiss(0.07, 260 + i * 22, { vol: 0.2 + i * 0.015, at }); tone(66 + i * 5, 0.1, { to: 44, type: 'triangle', vol: 0.14, at }); } },
    slam: () => { hiss(0.12, 520, { vol: 0.5 }); hiss(0.5, 170, { vol: 0.5, at: 0.02 }); tone(104, 0.42, { to: 34, type: 'triangle', vol: 0.3 }); for (let i = 0; i < 5; i++) hiss(0.04, rnd(600, 1700), { vol: 0.15, at: 0.12 + i * 0.06 }); },
    splash: () => { for (let i = 0; i < 4; i++) hiss(0.04, 3600 + i * 900, { vol: 0.24, at: i * 0.03 }); [2093, 2637, 1760].forEach((f, i) => tone(f, 0.12, { type: 'sine', vol: 0.05, at: i * 0.035 })); hiss(0.34, 1100, { vol: 0.34, at: 0.08 }); hiss(0.5, 480, { vol: 0.22, at: 0.12 }); for (let i = 0; i < 4; i++) tone(230 + i * 70, 0.09, { to: 460 + i * 120, type: 'sine', vol: 0.09, at: 0.3 + i * 0.1 }); },
    fuse: () => { hiss(0.48, 5400, { vol: 0.16 }); hiss(0.4, 3000, { vol: 0.08, at: 0.05 }); for (let i = 0; i < 4; i++) tone(440 * 2 ** (i / 6), 0.06, { type: 'triangle', vol: 0.06, at: i * 0.12 }); },
    flare: () => { hiss(0.05, 4200, { vol: 0.2 }); hiss(0.42, 800, { vol: 0.2, at: 0.04 }); [392, 587, 784, 988].forEach((f, i) => tone(f, 0.5 - i * 0.06, { type: 'triangle', vol: 0.085, at: 0.06 + i * 0.045 })); },
    ray: n => { const f = [1047, 1319, 1568][n % 3]; hiss(0.04, 6200, { vol: 0.16 }); tone(f, 0.5, { type: 'sine', vol: 0.11 }); tone(f * 2.76, 0.2, { type: 'sine', vol: 0.035 }); tone(f * 2, 0.12, { to: f, type: 'triangle', vol: 0.06 }); },
    /* 해적과 서부: 상자 뚜껑이 열리고 엽전이 쏟아진다, 기관차가 김을 뿜는다, 전단에 못을 박는다 */
    chest: () => { hiss(0.05, 900, { vol: 0.34 }); tone(150, 0.16, { to: 260, type: 'sawtooth', vol: 0.05 }); hiss(0.12, 1600, { vol: 0.12, at: 0.05 }); for (let i = 0; i < 9; i++) { const f = [1568, 1976, 2349, 2093, 2637, 1760, 2794, 2349, 3136][i]; tone(f, 0.13, { type: 'triangle', vol: 0.06, at: 0.09 + i * 0.045 }); hiss(0.02, 6200, { vol: 0.08, at: 0.09 + i * 0.045 }); } },
    toot: () => { for (const f of [587, 740]) { tone(f, 0.16, { type: 'triangle', vol: 0.1 }); tone(f, 0.34, { to: f * 0.985, type: 'triangle', vol: 0.12, at: 0.22 }); tone(f * 2, 0.3, { type: 'sine', vol: 0.03, at: 0.22 }); } hiss(0.16, 2600, { vol: 0.12 }); for (let i = 0; i < 4; i++) hiss(0.09, i % 2 ? 620 : 900, { vol: 0.3, at: 0.6 + i * 0.13 }); },
    post: () => { hiss(0.1, 3000, { vol: 0.16 }); for (const at of [0.12, 0.3]) { hiss(0.03, 1500, { vol: 0.4, at }); tone(310, 0.07, { to: 150, type: 'triangle', vol: 0.2, at }); tone(1480, 0.05, { type: 'sine', vol: 0.05, at }); } [196, 294, 392, 587].forEach((f, i) => tone(f, 0.7 - i * 0.08, { to: f * 0.992, type: 'triangle', vol: 0.1, at: 0.46 + i * 0.028 })); },
    page: () => { for (let i = 0; i < 6; i++) hiss(0.055, 2700 + i * 260, { vol: 0.12, at: i * 0.045 }); [587, 880, 1175].forEach((f, i) => tone(f, 0.22, { type: 'sine', vol: 0.05, at: 0.1 + i * 0.06 })); },
  };
  /* 진동을 아는 전화기에서는 손에도 전해진다(1000분의 1초). 소리를 끄면 진동도 끈다 */
  const BUZZ = { pound: 20, ting: 7, boing: 9, fling: 10, shard: 12, chest: [20, 40, 20], post: 20, bang: 14, train: [40, 20, 40, 20, 60], river: 40, apex: [30, 30, 90], halt: 40, slam: 60, splash: 30, flare: 14, ray: 12, morph: [20, 60, 20, 40, 20, 20, 160], squash: 16, gulp: 22, roar: 120, fall: 90, boom: 45, gong: 30, jing: 60, free: [30, 40, 30, 40, 80], jackpot: 40, flat: 18, snip: 24, rumble: [40, 30, 40], burn: [20, 30, 60], crack: [50, 20, 30, 20, 30], stir: [20, 30, 60], breath: 30, hatch: [24, 40, 60], clap: 16, zap: 14, pierce: 22, zest: 18, smite: 28, mana: [14, 30, 20], power: [20, 40, 70], holy: 30, crow: [40, 60, 40, 60, 160], beep: 18, win: [30, 40, 30, 40, 90], clasp: 16, clang: [50, 30, 30], bar: 18, unbar: [24, 24, 60], full: [14, 30, 14], gate: [40, 40, 90], hop: 12, pluck: [16, 24, 16], snuff: 26, pop: 24, kick: 20, shatter: 26, bonk: [60, 30, 30], tear: 12, bury: 18 };
  /* 큰 소리가 날 때는 음악이 비켜 준다. [남길 크기, 비켜 있을 시간(초)] */
  const HUSH = { chest: [0.55, 0.5], toot: [0.5, 0.7], post: [0.5, 0.7], harp: [0.35, 1.3], hoedown: [0.3, 1.3], whistle: [0.4, 0.8], train: [0.5, 1], apex: [0.4, 0.8], halt: [0.3, 1.2], slam: [0.55, 0.25], splash: [0.7, 0.2], roar: [0.4, 0.7], crow: [0.4, 1], morph: [0.2, 1.7], win: [0.3, 0.8], over: [0.3, 0.8], boom: [0.55, 0.25], rumble: [0.65, 0.4], jing: [0.5, 0.7], holy: [0.6, 0.6], burn: [0.6, 0.4], crack: [0.6, 0.4], breath: [0.75, 0.4], hatch: [0.55, 0.6], stir: [0.6, 0.4], free: [0.35, 0.8], seat: [0.5, 0.4], gate: [0.4, 0.9], clang: [0.55, 0.35], bonk: [0.55, 0.4] };
  /* 여럿이 한꺼번에 캐므로 같은 소리는 잠깐 쉬었다가 다시 낸다 */
  const heard = {};
  const play = (k, ...a) => {
    const t = performance.now();
    if (!ac || mute || t - (heard[k] || -999) < 60) return;
    heard[k] = t;
    SOUNDS[k](...a);
    if (BUZZ[k]) navigator.vibrate?.(BUZZ[k]);
    if (HUSH[k]) MUSIC.dip(...HUSH[k]);
  };

  /* 화면이 가려지면 소리도 멎는다 */
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
  for (const e of ['pointerup', 'touchend', 'keydown']) document.addEventListener(e, wake, { passive: true });
  return { wake, play, get key() { return key; }, set key(v) { key = v; }, get mute() { return mute; }, set mute(v) { mute = v; }, get on() { return !!ac && !mute; } };
})();
