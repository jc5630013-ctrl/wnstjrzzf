/* 빛 피하기 광산의 효과음. 소리 파일은 하나도 없고 그때그때 만들어 낸다. play(이름)으로 낸다. 배경음악은 band.js에 있다 */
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
  /* 빛 끝에서 이어서 캘수록 한 음씩 올라간다 */
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  const SOUNDS = {
    tick: (q = 0) => { hiss(0.04, 2400 + q * 1800, { vol: 0.06 + q * 0.02 }); tone(rnd(300, 360) * (1 + q * 0.95), 0.03 + q * 0.012, { vol: 0.012 + q * 0.012 }); },   // 다 캐 갈수록 소리가 높아진다
    call: () => { tone(440, 0.06, { type: 'triangle', vol: 0.07 }); tone(587, 0.08, { type: 'triangle', vol: 0.06, at: 0.05 }); },   // 빈 바닥을 눌러 부른다
    crash: () => { hiss(0.14, 700, { vol: 0.14 }); tone(120, 0.1, { to: 60, type: 'triangle', vol: 0.06 }); },
    gem: () => { tone(660, 0.06, { vol: 0.025 }); tone(990, 0.1, { vol: 0.025, at: 0.05 }); },
    twice: n => { const f = SCALE[Math.min(n, SCALE.length - 1)]; tone(f, 0.09, { vol: 0.04 }); tone(f * 2, 0.22, { type: 'triangle', vol: 0.09, at: 0.05 }); hiss(0.08, 5200, { vol: 0.07 }); },
    lock: n => { hiss(0.03, 3600, { vol: 0.1 }); tone(320 + n * 46, 0.07, { type: 'triangle', vol: 0.09 }); },
    open: () => { hiss(0.25, 420, { vol: 0.25 }); [392, 523, 784].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.1, at: 0.04 + i * 0.06 })); },
    mark: () => { tone(880, 0.04, { vol: 0.03 }); tone(1320, 0.05, { vol: 0.02, at: 0.03 }); },
    leave: () => { tone(523, 0.07, { vol: 0.045 }); tone(392, 0.07, { vol: 0.045, at: 0.06 }); tone(262, 0.12, { vol: 0.045, at: 0.12 }); },
    hop: () => { tone(420, 0.12, { to: 150, type: 'triangle', vol: 0.09 }); },
    slam: () => { hiss(0.1, 260, { vol: 0.32 }); tone(95, 0.16, { to: 48, type: 'triangle', vol: 0.2 }); },
    close: () => { [784, 988, 1319, 1568].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.09, at: i * 0.045 })); },
    wither: () => { hiss(0.22, 5200, { vol: 0.05 }); },
    burn: () => { hiss(0.1, 6400, { vol: 0.07 }); },
    fall: () => { hiss(0.1, 1800, { vol: 0.16 }); tone(300, 0.4, { to: 60, type: 'triangle', vol: 0.1 }); },
    card: () => { tone(520, 0.06, { vol: 0.04 }); tone(780, 0.1, { vol: 0.04, at: 0.05 }); },
    boom: () => { hiss(0.45, 260, { vol: 0.45 }); tone(110, 0.4, { to: 30, type: 'triangle', vol: 0.2 }); },
    drill: () => { tone(90, 0.6, { to: 160, type: 'sawtooth', vol: 0.07 }); hiss(0.6, 1600, { vol: 0.12 }); },
    slash: () => { hiss(0.2, 3200, { vol: 0.2 }); tone(700, 0.14, { to: 200, vol: 0.04 }); },
    shoot: () => { tone(900, 0.07, { to: 420, vol: 0.02 }); hiss(0.05, 2600, { vol: 0.08 }); },
    gong: () => { hiss(0.06, 3000, { vol: 0.14 }); tone(196, 1.2, { to: 190, type: 'triangle', vol: 0.18 }); tone(523, 0.8, { to: 516, type: 'sine', vol: 0.07 }); },
    wind: () => { hiss(0.7, 1500, { vol: 0.16 }); [1568, 1319, 1047].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.05, at: 0.1 + i * 0.06 })); },
    pour: () => { hiss(0.5, 900, { vol: 0.1 }); [440, 587, 740, 880].forEach((f, i) => tone(f, 0.12, { type: 'sine', vol: 0.06, at: i * 0.09 })); },
    stop: () => { [1200, 900, 600].forEach((f, i) => tone(f, 0.08, { vol: 0.04, at: i * 0.07 })); tone(300, 0.4, { type: 'sine', vol: 0.08, at: 0.2 }); },
    crow: () => { [[620, 700, 0.12, 0], [740, 820, 0.12, 0.15], [900, 1080, 0.18, 0.3], [1100, 640, 0.62, 0.5]].forEach(([f, to, d, at]) => tone(f, d, { to, type: 'sawtooth', vol: 0.06, at })); },
    ready: () => { tone(660, 0.06, { type: 'triangle', vol: 0.05 }); tone(990, 0.1, { type: 'triangle', vol: 0.05, at: 0.05 }); },
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, { vol: 0.045, at: i * 0.09 })),
    over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.12, at: i * 0.16 })),
    buy: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.1, { vol: 0.045, at: i * 0.06 })),
    no: () => tone(150, 0.14, { vol: 0.05 }),
    seat: () => { hiss(0.06, 1200, { vol: 0.2 }); [392, 523, 659, 1047].forEach((f, i) => tone(f, 0.14, { type: 'triangle', vol: 0.1, at: 0.05 + i * 0.07 })); },
    morph: () => { for (let i = 0; i < 9; i++) { const at = 0.72 * (1 - (1 - i / 9) ** 1.7); tone(118, 0.12, { to: 70, type: 'sine', vol: 0.1 + i * 0.016, at }); hiss(0.03, 900, { vol: 0.05 + i * 0.01, at }); } hiss(0.5, 3400, { vol: 0.2, at: 0.75 }); tone(196, 1.4, { to: 190, type: 'triangle', vol: 0.18, at: 0.75 }); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.09, at: 0.78 + i * 0.07 })); },
    quake: () => { hiss(0.5, 90, { vol: 0.6 }); hiss(0.5, 70, { vol: 0.6, at: 0.4 }); hiss(0.4, 110, { vol: 0.5, at: 0.8 }); tone(44, 1.4, { to: 60, type: 'triangle', vol: 0.3 }); tone(88, 1.3, { to: 130, type: 'sawtooth', vol: 0.04 }); },
    peep: n => { const f = 380 + (n % 6) * 55; tone(f, 0.13, { to: f * 2.1, type: 'triangle', vol: 0.09, at: (n % 6) * 0.03 }); hiss(0.05, 900, { vol: 0.1 }); },
    rip: () => { hiss(0.12, 1900, { vol: 0.14 }); tone(520, 0.24, { to: 170, type: 'sawtooth', vol: 0.025 }); },
    gulp: big => { hiss(0.05, big ? 600 : 1100, { vol: 0.22 }); hiss(0.05, big ? 500 : 900, { vol: 0.18, at: 0.07 }); tone(big ? 130 : 230, 0.13, { to: big ? 60 : 110, type: 'triangle', vol: 0.16 }); },
    thud: () => { hiss(0.07, 520, { vol: 0.22 }); tone(170, 0.09, { to: 90, type: 'triangle', vol: 0.12 }); },
    squash: n => { const f = [392, 440, 523, 587, 659, 784, 880, 1047, 1175][Math.min(n, 8)]; hiss(0.09, 700, { vol: 0.26 }); tone(f * 0.5, 0.09, { to: f * 1.5, type: 'triangle', vol: 0.13 }); tone(f * 2, 0.16, { type: 'triangle', vol: 0.07, at: 0.07 }); },
    dive: () => { tone(420, 0.2, { to: 120, type: 'triangle', vol: 0.07 }); hiss(0.12, 500, { vol: 0.08 }); },
    roar: () => { tone(150, 0.7, { to: 58, type: 'sawtooth', vol: 0.12 }); tone(226, 0.6, { to: 84, type: 'square', vol: 0.05 }); hiss(0.6, 420, { vol: 0.34 }); },
    cheer: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.08, at: 0.05 + i * 0.05 })); },
    rumble: () => { hiss(0.5, 130, { vol: 0.5 }); hiss(0.5, 90, { vol: 0.4, at: 0.35 }); tone(52, 0.9, { to: 38, type: 'triangle', vol: 0.22 }); tone(104, 0.8, { to: 70, type: 'sawtooth', vol: 0.03 }); },
    /* 테마 연장의 스킬과 테마의 힘 */
    jackpot: () => { hiss(0.2, 300, { vol: 0.36 }); tone(120, 0.2, { to: 50, type: 'triangle', vol: 0.18 }); [988, 1319, 1568, 1976, 2637].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.07, at: 0.06 + i * 0.05 })); },
    sweep: () => { hiss(0.22, 2000, { vol: 0.24 }); hiss(0.32, 1300, { vol: 0.26, at: 0.12 }); },
    hide: () => { hiss(0.5, 1000, { vol: 0.14 }); [988, 784, 587, 440].forEach((f, i) => tone(f, 0.16, { type: 'sine', vol: 0.07, at: i * 0.07 })); },
    bang: () => { hiss(0.05, 2600, { vol: 0.42 }); hiss(0.2, 520, { vol: 0.4 }); tone(240, 0.13, { to: 54, type: 'triangle', vol: 0.24 }); hiss(0.26, 1100, { vol: 0.07, at: 0.06 }); },
    clang: () => { hiss(0.09, 2400, { vol: 0.34 }); hiss(0.2, 240, { vol: 0.36 }); [233, 349, 587, 831].forEach((f, i) => tone(f, 0.5 - i * 0.08, { to: f * 0.985, type: i ? 'triangle' : 'sawtooth', vol: i ? 0.085 : 0.05 })); },
    dig: () => { for (let i = 0; i < 4; i++) hiss(0.07, 760 - i * 110, { vol: 0.22, at: i * 0.08 }); tone(260, 0.3, { to: 90, type: 'triangle', vol: 0.1 }); },
    chest: () => { hiss(0.05, 900, { vol: 0.34 }); tone(150, 0.16, { to: 260, type: 'sawtooth', vol: 0.05 }); hiss(0.12, 1600, { vol: 0.12, at: 0.05 }); for (let i = 0; i < 9; i++) { const f = [1568, 1976, 2349, 2093, 2637, 1760, 2794, 2349, 3136][i]; tone(f, 0.13, { type: 'triangle', vol: 0.06, at: 0.09 + i * 0.045 }); hiss(0.02, 6200, { vol: 0.08, at: 0.09 + i * 0.045 }); } },
    toot: () => { for (const f of [587, 740]) { tone(f, 0.16, { type: 'triangle', vol: 0.1 }); tone(f, 0.34, { to: f * 0.985, type: 'triangle', vol: 0.12, at: 0.22 }); tone(f * 2, 0.3, { type: 'sine', vol: 0.03, at: 0.22 }); } hiss(0.16, 2600, { vol: 0.12 }); for (let i = 0; i < 4; i++) hiss(0.09, i % 2 ? 620 : 900, { vol: 0.3, at: 0.6 + i * 0.13 }); },
    train: () => { for (let i = 0; i < 12; i++) { const at = 0.12 * i - i * i * 0.0022; hiss(0.08, i % 2 ? 640 : 460, { vol: 0.4, at }); tone(i % 2 ? 92 : 74, 0.08, { to: 52, type: 'triangle', vol: 0.16, at }); } hiss(0.5, 160, { vol: 0.4 }); },
    spur: () => { tone(2637, 0.07, { type: 'sine', vol: 0.028 }); tone(3520, 0.09, { type: 'sine', vol: 0.022, at: 0.03 }); },
    fort: () => { for (let i = 0; i < 4; i++) { hiss(0.07, 420 + i * 70, { vol: 0.34, at: i * 0.055 }); tone(150 + i * 18, 0.09, { to: 84, type: 'triangle', vol: 0.18, at: i * 0.055 }); } tone(410, 0.3, { to: 300, type: 'sawtooth', vol: 0.02, at: 0.1 }); },
    post: () => { hiss(0.1, 3000, { vol: 0.16 }); for (const at of [0.12, 0.3]) { hiss(0.03, 1500, { vol: 0.4, at }); tone(310, 0.07, { to: 150, type: 'triangle', vol: 0.2, at }); tone(1480, 0.05, { type: 'sine', vol: 0.05, at }); } [196, 294, 392, 587].forEach((f, i) => tone(f, 0.7 - i * 0.08, { to: f * 0.992, type: 'triangle', vol: 0.1, at: 0.46 + i * 0.028 })); },
    zap: () => { hiss(0.07, 5600, { vol: 0.2 }); tone(rnd(1500, 2100), 0.1, { to: 180, type: 'sawtooth', vol: 0.055 }); tone(rnd(700, 950), 0.12, { to: 90, vol: 0.04, at: 0.012 }); },
    hatch: () => { hiss(0.06, 1700, { vol: 0.3 }); hiss(0.05, 1100, { vol: 0.26, at: 0.07 }); tone(420, 0.34, { to: 980, type: 'sawtooth', vol: 0.05, at: 0.1 }); tone(300, 0.42, { to: 640, type: 'triangle', vol: 0.12, at: 0.1 }); tone(980, 0.3, { to: 520, type: 'sawtooth', vol: 0.045, at: 0.42 }); hiss(0.5, 700, { vol: 0.16, at: 0.12 }); },
    breath: () => { hiss(1, 420, { vol: 0.46 }); hiss(0.9, 1300, { vol: 0.24, at: 0.04 }); tone(124, 0.9, { to: 66, type: 'sawtooth', vol: 0.06 }); },
    charge: () => { for (let i = 0; i < 6; i++) { const at = i * 0.062 + (i % 2) * 0.018; hiss(0.05, 300, { vol: 0.24, at }); tone(150, 0.05, { to: 80, type: 'triangle', vol: 0.12, at }); } hiss(0.4, 1500, { vol: 0.12 }); },
    pierce: () => { hiss(0.05, 4300, { vol: 0.2 }); hiss(0.09, 620, { vol: 0.24, at: 0.02 }); tone(860, 0.09, { to: 210, vol: 0.045 }); },
    page: () => { for (let i = 0; i < 6; i++) hiss(0.055, 2700 + i * 260, { vol: 0.12, at: i * 0.045 }); [587, 880, 1175].forEach((f, i) => tone(f, 0.22, { type: 'sine', vol: 0.05, at: 0.1 + i * 0.06 })); },
    crack: () => { hiss(0.09, 1500, { vol: 0.3 }); hiss(0.7, 150, { vol: 0.46, at: 0.04 }); for (let i = 0; i < 6; i++) hiss(0.04, rnd(700, 1700), { vol: 0.16, at: 0.07 + i * 0.055 }); tone(70, 0.7, { to: 36, type: 'triangle', vol: 0.2 }); },
    holy: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 1.3 - i * 0.12, { type: 'sine', vol: 0.075, at: i * 0.05 }); tone(f * 1.004, 1.1, { type: 'triangle', vol: 0.03, at: i * 0.05 }); }); hiss(0.8, 5200, { vol: 0.07 }); },
    halo: () => [784, 988, 1175, 1568].forEach((f, i) => { tone(f, 0.7, { type: 'sine', vol: 0.085, at: i * 0.07 }); tone(f * 2.76, 0.25, { type: 'sine', vol: 0.018, at: i * 0.07 }); }),
    zest: () => { hiss(0.05, 900, { vol: 0.2 }); tone(150, 0.12, { to: 92, type: 'triangle', vol: 0.18 }); hiss(0.04, 2100, { vol: 0.16, at: 0.13 }); tone(330, 0.07, { to: 260, type: 'triangle', vol: 0.09, at: 0.13 }); hiss(0.05, 900, { vol: 0.18, at: 0.2 }); tone(170, 0.12, { to: 100, type: 'triangle', vol: 0.15, at: 0.2 }); },
    smite: () => { hiss(0.06, 4600, { vol: 0.2 }); hiss(0.3, 300, { vol: 0.34, at: 0.02 }); tone(1568, 0.3, { to: 392, type: 'triangle', vol: 0.09 }); tone(98, 0.3, { to: 44, type: 'triangle', vol: 0.18, at: 0.02 }); },
    mana: () => [659, 988, 1319, 1760, 2349].forEach((f, i) => tone(f, 0.22, { type: 'sine', vol: 0.075, at: i * 0.04 })),
    power: () => { hiss(0.4, 3000, { vol: 0.12 }); [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', vol: 0.1, at: i * 0.05 })); tone(196, 0.9, { to: 192, type: 'triangle', vol: 0.14 }); },
    hell: () => { hiss(0.9, 340, { vol: 0.42 }); hiss(0.5, 1900, { vol: 0.16, at: 0.05 }); for (let i = 0; i < 7; i++) hiss(0.03, rnd(2200, 4200), { vol: 0.13, at: 0.1 + i * 0.09 + rnd(0, 0.04) }); tone(92, 0.8, { to: 48, type: 'sawtooth', vol: 0.08 }); },
  };
  /* 진동을 아는 전화기에서는 손에도 전해진다(1000분의 1초). 소리를 끄면 진동도 끈다 */
  const BUZZ = { morph: [20, 60, 20, 40, 20, 20, 160], squash: 16, gulp: 22, quake: [60, 30, 60, 30, 120], roar: 120, twice: 14, slam: 18, close: [24, 30, 60], burn: 24, fall: 90, boom: 45, gong: 30, rumble: [40, 30, 40, 30, 40], crow: [40, 60, 40, 60, 160], jackpot: 40, bang: 14, clang: [50, 30, 30], chest: [20, 40, 20], train: [40, 20, 40, 20, 60], post: 20, zap: 14, hatch: [24, 40, 60], breath: 30, pierce: 22, crack: [50, 20, 30, 20, 30], holy: 30, zest: 18, smite: 28, mana: [14, 30, 20], power: [20, 40, 70], hell: [20, 30, 60] };
  /* 큰 소리가 날 때는 음악이 비켜 준다. [남길 크기, 비켜 있을 시간(초)] */
  const HUSH = { slam: [0.35, 0.22], quake: [0.45, 1.2], roar: [0.4, 0.7], crow: [0.4, 1], morph: [0.2, 1.7], win: [0.3, 0.8], over: [0.3, 0.8], boom: [0.55, 0.25], rumble: [0.6, 0.6], close: [0.6, 0.3], seat: [0.5, 0.4], clang: [0.55, 0.35], chest: [0.55, 0.5], toot: [0.5, 0.7], train: [0.5, 1], post: [0.5, 0.7], hatch: [0.55, 0.6], breath: [0.75, 0.4], crack: [0.6, 0.4], holy: [0.6, 0.6], hell: [0.6, 0.4] };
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
