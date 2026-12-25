/* 60초 광산의 소리. 소리 파일은 하나도 없고 그때그때 만들어 낸다.
   play(이름)은 효과음, beat(지난 시간, 다급함)은 장단이다. 빛이 가까울수록 장단이 빨라져서 눈을 떼지 않아도 남은 시간이 들린다. */
'use strict';
const SOUND = (() => {
  let ac = null, out = null, noiseBuf = null, mute = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  /* 브라우저는 손가락이 닿은 다음에야 소리를 허락한다 */
  const wake = () => {
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 1.7; out.connect(ac.destination); }
      if (ac.state === 'suspended') ac.resume();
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
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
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
    tick: () => { hiss(0.04, 2400, { vol: 0.06 }); tone(rnd(300, 360), 0.03, { vol: 0.012 }); },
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
  };
  /* 진동을 아는 전화기에서는 손에도 전해진다(1000분의 1초). 소리를 끄면 진동도 끈다 */
  const BUZZ = { morph: [20, 60, 20, 40, 20, 20, 160], squash: 16, gulp: 22, quake: [60, 30, 60, 30, 120], roar: 120, twice: 14, slam: 18, close: [24, 30, 60], burn: 24, fall: 90, boom: 45, gong: 30, rumble: [40, 30, 40, 30, 40], crow: [40, 60, 40, 60, 160] };
  /* 여럿이 한꺼번에 캐므로 같은 소리는 잠깐 쉬었다가 다시 낸다 */
  const heard = {};
  const play = (k, ...a) => {
    const t = performance.now();
    if (!ac || mute || t - (heard[k] || -999) < 60) return;
    heard[k] = t;
    SOUNDS[k](...a);
    if (BUZZ[k]) navigator.vibrate?.(BUZZ[k]);
  };

  /* ---------- 장단 ----------
     D 쿵(왼손, 낮은 소리), K 덕(오른손, 높은 소리), B 덩(양손), . 쉼. 여유로우면 자진모리, 빛이 코앞이면 휘모리로 몰아친다 */
  const LOOPS = ['B..D..D.KD..', 'B.KKDKD.'];
  const HITS = {
    D: v => { tone(118, 0.2, { to: 62, type: 'sine', vol: 0.2 * v }); tone(236, 0.12, { to: 150, type: 'triangle', vol: 0.1 * v }); hiss(0.03, 420, { vol: 0.1 * v }); },   // 작은 스피커에서도 들리게 높은 소리를 섞는다
    K: v => { hiss(0.045, 2900, { vol: 0.1 * v }); tone(410, 0.05, { to: 300, type: 'triangle', vol: 0.06 * v }); },
    B: v => { HITS.D(v * 1.1); HITS.K(v); },
  };
  let phase = 0, turn = 0;
  /* heat는 0(여유)에서 1(코앞)까지 */
  const beat = (dt, heat) => {
    if (!ac || mute) return;
    if ((phase += dt * (5.6 + heat * heat * 7.4)) < 1) return;
    phase %= 1;
    const loop = LOOPS[heat > 0.62 ? 1 : 0], c = loop[turn % loop.length];
    turn = (turn + 1) % 24;
    HITS[c]?.(0.42 + heat * 0.5);
    /* 다급해지면 꽹과리가 끼어든다 */
    if (heat > 0.5 && turn % 2) { tone(1180, 0.07, { type: 'square', vol: 0.012 * heat }); tone(1770, 0.09, { type: 'triangle', vol: 0.03 * heat }); }
  };
  return { wake, play, beat, get mute() { return mute; }, set mute(v) { mute = v; }, get on() { return !!ac && !mute; } };
})();
