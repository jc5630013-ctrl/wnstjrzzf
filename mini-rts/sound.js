/* 소리. 음악은 새로 지은 것이고, 효과음은 《가스등의 제국》이 만들던 법을 가져와 다듬었다. 만드는 법은 music/src에 있다.
   소리는 덤이다. 파일을 못 받거나 브라우저가 막으면 조용히 지나가고 게임은 그대로 돈다 */
(function (root) {
'use strict';
/* 음악을 풀어 두는 자리를 줄이려고 낮은 표본으로 돌린다 */
const SAVE = 'mini-rts-sound', RATE = 32000;
/* 곡은 앞뒤로 PAD초씩 더 들어 있다. 압축이 앞에 덧붙이는 빈 소리까지 되풀이하지 않게 안쪽에서만 돈다 */
const PAD = .25, LONG = { lobby: 76.8, era: 92.8 };
/* 음악은 효과음 밑에 깔린다. 멈춘 동안과 신호곡이 울리는 동안에는 더 낮춘다 */
const MUSIC = .62, FX = .86, WAR = .7, HUSH = .4, DUCK = .3;
/* 신호곡은 calls.mp3 하나에 이어 붙여 두었다. [몇 초부터, 몇 초 동안] */
const CALLS = { start: [.1, 2.52], muster: [2.78, 1.95], era: [4.89, 5.51], boon: [10.56, 1.94], win: [12.67, 9.5], lose: [22.33, 6.73] };
/* 효과음은 fx.mp3 하나에 이어 붙여 두었다. [몇 초부터, 길이, 벌 수, 크기, 다시 울리기까지 사이]. 자주 나는 것은 여러 벌이라야 기계처럼 들리지 않는다 */
const STEP = .06, CUTS = {
  musket: [0.1, 0.58, 5, 0.321, 0.035], smg: [3.3, 0.34, 5, 0.355, 0.055], auto: [5.3, 0.4, 5, 0.347, 0.055], mg: [7.6, 0.4, 5, 0.341, 0.065],
  crack: [9.9, 0.99, 3, 0.46, 0.06], flak: [13.05, 0.48, 4, 0.358, 0.08], tank: [15.21, 0.98, 3, 0.388, 0.1], cannon: [18.33, 1.35, 3, 0.407, 0.1],
  siege: [22.56, 1.68, 3, 0.4, 0.1], rocket: [27.78, 1.3, 3, 0.248, 0.1], boom: [31.86, 1.57, 4, 0.33, 0.07], sabre: [38.38, 0.56, 3, 0.233, 0.09],
  pick: [40.24, 0.32, 5, 0.129, 0.26], knock: [42.14, 0.3, 4, 0.243, 0.16], build: [43.58, 1.03, 1, 0.393, 0.3], clank: [44.67, 0.86, 2, 0.211, 0.2],
  steam: [46.51, 1.52, 1, 0.14, 2], crumble: [48.09, 1.24, 2, 0.359, 0.3], tick: [50.69, 0.07, 1, 0.296, 0.05], drum: [50.82, 0.51, 1, 0.344, 0.12],
  back: [51.39, 0.66, 1, 0.265, 0.12], no: [52.11, 0.42, 1, 0.124, 0.25], ding: [52.59, 1.06, 1, 0.089, 0.8], chime: [53.71, 1.96, 1, 0.132, 0.8],
  coin: [55.73, 1.77, 1, 0.13, 0.5], alarm: [57.56, 2.17, 1, 0.29, 4], toll: [59.79, 3.03, 1, 0.239, 1], pipe: [62.88, 0.85, 1, 0.074, 2], whistle: [63.79, 2.63, 1, 0.213, 5]
};
/* 무기마다 [소리, 높낮이, 크기]. 이름은 병과, 갈래, 시대를 이은 것이다 */
const ARMS = {
  rifle00: ['musket'], rifle01: ['smg', .9], rifle02: ['smg'], rifle03: ['auto'], rifle10: ['musket', 1.12], rifle11: ['crack'], rifle12: ['crack', .94], rifle13: ['crack', .86, 1.1], rifle21: ['mg'], rifle22: ['mg', .94], rifle23: ['mg', 1.08],
  gun00: ['cannon'], gun01: ['tank', 1.08, .85], gun02: ['tank'], gun03: ['tank', .92, 1.1], gun10: ['siege'], gun11: ['siege', 1.1], gun12: ['siege', 1.03], gun13: ['rocket'], gun21: ['flak', 1.08], gun22: ['flak'], gun23: ['flak', 1.16],
  horse01: ['mg', 1.12, .9], horse02: ['mg', 1.06], horse03: ['flak', 1.24, .9], horse11: ['mg', 1.2, .85], horse12: ['mg', 1.14, .9], horse13: ['mg', 1.02], horse21: ['mg', 1.16, .8], horse22: ['mg', 1.02], horse23: ['flak', 1.3, .9],
  /* 나라마다 하나뿐인 갈래. 보병은 이름 끝에 나라가 붙는다. 폭격기는 폭탄이 떨어지는 바람 소리만 낸다 */
  rifle32fr: ['smg', 1.14, .95], rifle33fr: ['auto', 1.1], rifle32de: ['rocket', 1.18, .9], rifle33de: ['rocket', .94, 1.15], gun32: ['tank', .93], gun33: ['tank', .84, 1.15], horse32: ['rocket', .72, .4], horse33: ['rocket', .78, .4],
  bandit00: ['musket', .94], loco00: ['mg', .84]
};
const on = { music: true, fx: true };
try { Object.assign(on, JSON.parse(localStorage.getItem(SAVE))); } catch (_) { /* 저장을 막아 둔 창 */ }

/* ---------- 받아 오기 ---------- */
const files = {}, Off = root.OfflineAudioContext || root.webkitOfflineAudioContext;
/* 소리를 푸는 일은 사람이 건드리기 전에도 할 수 있어서, 첫 손길에 곧바로 울리게 미리 해 둔다 */
function load(name) {
  if (!Off) return Promise.resolve(null);
  return files[name] || (files[name] = fetch('music/' + name + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
    .then(b => new Promise((ok, no) => { const p = new Off(1, 1, RATE).decodeAudioData(b, ok, no); if (p) p.catch(no); })).catch(() => { delete files[name]; return null; }));
}
let fxs = null, calls = null, lead = 0;
function stock() {
  load('calls').then(b => { calls = b; });
  load('fx').then(b => {
    /* 맨 앞 .05초에 표시를 하나 넣어 두었다. 브라우저마다 압축을 풀면서 앞에 붙이는 빈 소리가 달라서, 표시가 나온 자리로 맞춘다 */
    if (b) { const x = b.getChannelData(0); let i = 0; while (i < RATE * .2 && Math.abs(x[i]) < .25) i++; lead = i < RATE * .2 ? i / RATE - .05 : 0; }
    fxs = b;
  });
  if (want && on.music) load(want);
}

/* ---------- 울리기 ---------- */
let ctx = null, out, music, duck, fx, voices = 0, hushed = false;
const late = {};
/* 브라우저는 사람이 화면을 건드린 뒤에만 소리를 내게 해 준다 */
function touch() {
  if (!on.music && !on.fx) return;
  if (!ctx) {
    const A = root.AudioContext || root.webkitAudioContext;
    if (!A) return;
    try { ctx = new A({ sampleRate: RATE }); } catch (_) { try { ctx = new A(); } catch (_) { return; } }
    const cap = ctx.createDynamicsCompressor(), calm = ctx.createDynamicsCompressor();
    cap.threshold.value = -3; cap.knee.value = 0; cap.ratio.value = 20; cap.attack.value = .002; cap.release.value = .12;
    /* 여럿이 한꺼번에 쏠 때만 눌러 준다 */
    calm.threshold.value = -14; calm.knee.value = 8; calm.ratio.value = 4; calm.attack.value = .004; calm.release.value = .18;
    out = ctx.createGain(); out.connect(cap); cap.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0; duck = ctx.createGain(); music.connect(duck); duck.connect(out);
    fx = ctx.createGain(); fx.gain.value = on.fx ? FX : 0; fx.connect(calm); calm.connect(out);
    stock(); level(); swap();
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
}
const live = () => ctx && ctx.state === 'running';
const glide = (p, v, sec) => { const t = ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, sec / 3); };
const level = () => { if (ctx) glide(music.gain, on.music ? MUSIC * (hushed ? HUSH : 1) : 0, .5); };

/* name은 효과음, v는 크기, pan은 왼쪽 -1에서 오른쪽 1까지 */
function cut(name, v = 1, pan = 0, pitch = 1) {
  if (!fxs || !on.fx || !live() || v < .04) return;
  const [from, len, n, loud, gap] = CUTS[name], t = ctx.currentTime;
  if (t < (late[name] || 0) || voices > 26) return;
  late[name] = t + gap;
  const s = ctx.createBufferSource(), k = ctx.createGain(), p = ctx.createStereoPanner(), i = Math.random() * n | 0;
  s.buffer = fxs; s.playbackRate.value = pitch * (n > 1 ? .97 + Math.random() * .06 : 1); k.gain.value = loud * v; p.pan.value = Math.max(-.7, Math.min(.7, pan * .7));
  s.connect(k); k.connect(p); p.connect(fx); voices++; s.onended = () => { voices--; p.disconnect(); };
  s.start(t, Math.max(0, from + lead + i * (len + STEP)), len);
}
const shot = (arm, v, pan) => { const a = ARMS[arm]; if (a) cut(a[0], v * (a[2] || 1), pan, a[1] || 1); };
/* 짧은 신호곡이 울리는 동안 음악은 비켜 준다. 막 켜서 아직 못 받았으면 조금만 기다린다 */
function call(name) {
  if (!ctx || !on.fx) return;
  const asked = performance.now();
  load('calls').then(b => {
    if (!b || !live() || performance.now() - asked > 1500) return;
    const [from, len] = CALLS[name], s = ctx.createBufferSource(), k = ctx.createGain(), t = ctx.currentTime;
    s.buffer = b; k.gain.value = .8; s.connect(k); k.connect(out); s.start(t, from, len);
    duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(DUCK, t, .06); duck.gain.setTargetAtTime(1, t + len * .7, .7);
  });
}

/* ---------- 음악 ----------
   시대마다 같은 곡을 다른 악기로 연주한다. 길이가 똑같아서 시대가 바뀌면 부르던 자리에서 그대로 갈아탄다.
   싸우는 동안에는 같은 박자의 북과 금관을 위에 얹는다 */
let want = null, now = null, hot = -99, high = false;
const layerOf = name => 'fight' + (name.slice(-1) > 1 ? 1 : 0);
function tune(name) { if (want === name) return; want = name; if (ctx) swap(); }
function swap() {
  if (now && now.name === want) return;
  const name = want;
  if (!name) { drop(now, 2.4); now = null; return; }
  if (!on.music) return;
  load(name).then(b => {
    if (!b || name !== want || !on.music || (now && now.name === name)) return;
    const war = name !== 'lobby', L = war ? LONG.era : LONG.lobby, t = ctx.currentTime + .06, prior = now;
    const next = now = { name, L, t0: prior && prior.L === L ? prior.t0 : t, g: ctx.createGain(), top: ctx.createGain(), src: [], gone: false };
    high = false; next.g.gain.value = 0; next.top.gain.value = 0; next.g.connect(music); next.top.connect(next.g);
    drop(prior, 2.4); run(next, b, next.g); glide(next.g.gain, 1, prior ? 2 : 1.2);
    if (war) load(layerOf(name)).then(f => { if (f && !next.gone) run(next, f, next.top); });
    /* 지난 곡은 자리를 많이 차지한다 */
    for (const k in files) if (k !== name && k !== 'calls' && k !== 'fx' && !(war && k === layerOf(name))) delete files[k];
  });
}
/* 압축하면서 앞뒤가 아주 조금 달라진다. 되풀이하는 자리 바로 앞 20밀리초를 겹쳐 붙여 딱 소리를 없앤다 */
function weld(b, L) { const n = RATE * .02 | 0, a = PAD * RATE, z = Math.round((PAD + L) * RATE); if (!b.welded) for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < n; i++) x[z - n + i] += (x[a - n + i] - x[z - n + i]) * i / n; } b.welded = true; return b; }
function run(m, b, into) { const s = ctx.createBufferSource(), t = Math.max(m.t0, ctx.currentTime + .06); s.buffer = weld(b, m.L); s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + m.L; s.connect(into); s.start(t, PAD + (t - m.t0) % m.L); m.src.push(s); }
function drop(m, sec) { if (!m) return; m.gone = true; glide(m.g.gain, 0, sec); for (const s of m.src) s.stop(ctx.currentTime + sec * 1.6); setTimeout(() => m.g.disconnect(), sec * 1700); }
/* 곧 쓸 곡을 미리 받아 둔다 */
function ready(name) { if (ctx && on.music) { load(name); load(layerOf(name)); } }
/* 우리가 싸울 때마다 부른다. 총소리가 그치고 5초가 지나면 북이 물러난다 */
const fight = () => { if (ctx) hot = ctx.currentTime; };
function beat() {
  if (!now || now.name === 'lobby') return;
  const up = ctx.currentTime - hot < 5 && !hushed;
  if (up !== high) { high = up; glide(now.top.gain, up ? WAR : 0, up ? .7 : 3); }
}

function set(kind, v) {
  on[kind] = v; try { localStorage.setItem(SAVE, JSON.stringify(on)); } catch (_) { /* 저장을 막아 둔 창 */ }
  touch(); if (!ctx) return;
  level(); glide(fx.gain, on.fx ? FX : 0, .05);
  /* 끈 음악은 자리까지 비운다. 다시 켜면 처음부터 받는다 */
  if (kind === 'music') { if (v) swap(); else { drop(now, .5); now = null; for (const k in files) if (k !== 'calls' && k !== 'fx') delete files[k]; } }
}
function hush(v) { if (hushed !== v) { hushed = v; level(); } }
/* 손가락은 뗄 때, 마우스는 누를 때부터 사람이 건드린 것으로 쳐 준다 */
for (const k of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(k, touch, true);
document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
/* 첫 화면이 다 뜬 다음에 받는다 */
addEventListener('load', () => setTimeout(() => { if (!ctx && (on.music || on.fx)) stock(); }, 600));

root.Sound = { on, set, cut, shot, call, tune, ready, fight, beat, hush, get state() { return { ctx, want, now, fxs, lead, high, voices, files: Object.keys(files) }; } };
})(typeof self !== 'undefined' ? self : this);
