/* 빛 피하기 광산의 배경음악. 진짜 악기를 녹음한 소리로 연주하고 섞어 만든 노래 파일을 튼다(music 폴더, 악기 출처는 music/LICENSE.txt).
   yard 첫 화면 · mine 굴 · heat 빛이 문에 다가올수록 굴 노래 위에 커지는 북과 낮은 활 · rush 닭이 운 다음.
   joseon, goblin, pirate, west, fantasy, divine은 한 테마로 연장을 꾸렸을 때 굴 노래 대신 나온다. 악기와 꾸밈은 다르지만 빠르기, 화음, 마디 수가 굴 노래와 같다.
   파일을 못 받으면 예전 국악(music.js)이 대신 나온다 */
'use strict';
const MUSIC = (() => {
  /* vol 크기, bar 한 마디(초, 네 박), from~to 되풀이할 마디, over 위에 얹는 노래, alt 아직 못 받았을 때 대신 부를 노래 */
  const CAVE = { vol: 0.6, bar: 571 / 300, from: 4, to: 28, over: 'heat' }, THEME = { ...CAVE, alt: 'mine' };
  const SONGS = { yard: { vol: 0.56, bar: 857 / 300, from: 2, to: 26 }, mine: CAVE, joseon: THEME, goblin: THEME, pirate: THEME, west: THEME, fantasy: THEME, divine: THEME, rush: { vol: 0.7, bar: 462 / 300, from: 2, to: 10 } };
  const FILES = ['yard', 'mine', 'heat', 'rush'];   // 받는 차례
  let ac = null, out = null, gate = null, dim = null, veil = null, mute = false, soft = false, now = null, begun = false, warm = 0, was = 0, broken = false, old = false;
  const bytes = {}, sound = {}, spot = {}, busy = {};   // 받은 파일, 푼 소리, 멈춘 자리, 지금 풀고 있는가
  let tail = null;   // 다음 노래가 시작할 때까지 아직 울리고 있는 앞 노래
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  /* 파일은 켜자마자 받기 시작하고, 손가락이 닿아 소리가 열리면 하나씩 푼다 */
  const get = f => fetch(`music/${f}.mp3`).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); });
  for (const f of FILES) { bytes[f] = get(f); bytes[f].catch(() => { broken = true; }); }
  /* 테마 노래는 그 테마로 덱을 짰을 때 받고, 푼 소리는 하나만 들고 있는다. 못 받으면 조금 쉬었다가 다시 받아 본다 */
  const later = {}, fail = f => { delete bytes[f]; later[f] = performance.now() + 8000; };
  const want = f => {
    if (!SONGS[f]?.alt || broken || sound[f] || busy[f] || performance.now() < (later[f] || 0)) return;
    if (!bytes[f]) { bytes[f] = get(f); bytes[f].catch(() => fail(f)); }
    if (!ac) return;
    busy[f] = true;
    bytes[f].then(b => ac.decodeAudioData(b.slice(0))).then(s => { for (const k in sound) if (SONGS[k]?.alt && now?.name !== k) delete sound[k]; sound[f] = s; }).catch(() => fail(f)).finally(() => { busy[f] = false; });
  };
  const open = (context, to) => {
    ac = context; out = to; now = null; old = false;
    try {
      gate = gain(mute ? 0 : 1, out); dim = gain(1, gate);
      veil = ac.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 20000; veil.Q.value = 0.3; veil.connect(dim);
      (async () => { for (const f of FILES) sound[f] = await ac.decodeAudioData((await bytes[f]).slice(0)); })().catch(() => { broken = true; });
    } catch { ac = null; }   // 음악을 못 내는 기계에서도 효과음은 난다
  };
  /* 노래를 at초에 시작한다. from은 노래의 어디부터인가 */
  const begin = (name, at, from = 0) => {
    const S = SONGS[name], one = { name, at, from, vol: gain(S.vol, veil), hot: null, src: [] };
    if (S.over) one.hot = gain(0, one.vol);
    for (const [f, to] of [[name, one.vol], [S.over, one.hot]]) {
      if (!f) continue;
      const s = ac.createBufferSource(); s.buffer = sound[f]; s.loop = true; s.loopStart = S.from * S.bar; s.loopEnd = S.to * S.bar; s.connect(to); s.start(at, from); one.src.push(s);
    }
    now = one;
  };
  const place = (t = ac.currentTime) => { if (!now) return 0; const S = SONGS[now.name], a = S.from * S.bar, z = S.to * S.bar, p = now.from + Math.max(0, t - now.at); return p < z ? p : a + (p - a) % (z - a); };
  const finish = (at, slow) => { if (!now) return; const t = place(at), S = SONGS[now.name]; spot[now.name] = Math.round(t / S.bar) * S.bar; now.vol.gain.setTargetAtTime(0, at, slow); for (const s of now.src) s.stop(at + slow * 7); tail = { ...now, end: at }; now = null; };
  /* 바꾸기로 한 마디가 오기 전에 또 바뀌면, 기다리던 앞 노래도 지금 멈춘다 */
  const hush = t => { if (!tail || tail.end <= t) return; const v = tail.vol.gain; v.cancelScheduledValues(t); v.setTargetAtTime(0, t, 0.03); for (const s of tail.src) s.stop(t + 0.25); tail = null; };
  const ready = name => sound[name] && (!SONGS[name].over || sound[SONGS[name].over]);
  /* 노래 바꾸기. 마지막 10초에는 굴 노래의 다음 박에 맞춰 갈아탄다. 굴 노래끼리는 다음 마디에서 부르던 자리를 이어 부른다 */
  const turnTo = (name, t) => {
    const prev = now && now.name, cave = SONGS[prev]?.over; hush(t);
    if (cave && SONGS[name]?.over) { const bar = SONGS[prev].bar, p = place(t + 0.03), at = t + 0.03 + (Math.ceil(p / bar) * bar - p), from = place(at); finish(at, 0.03); begin(name, at, from); return; }
    if (cave && name === 'rush') { const beat = SONGS[prev].bar / 4, p = place(t + 0.03), at = t + 0.03 + (Math.ceil(p / beat) * beat - p); finish(at, 0.02); begin(name, at); return; }
    finish(t, name ? 0.05 : 0.035);
    if (name) begin(name, t + (name === 'yard' && begun ? 0.45 : 0.05), name === 'yard' || prev === 'rush' ? (spot[name] || 0) : 0);
  };
  /* 화면이 바뀔 때마다 부른다. o.song 부를 노래, next 미리 받아 둘 노래, heat 급한 정도, night 시간이 지난 정도, king 왕이 나와 있는가, soft 멈춰 있는가 */
  const tick = o => { if (!ac || mute) return; try { broken ? elder(o) : march(o); } catch { broken = true; } };
  const elder = o => { if (!old) { finish(ac.currentTime, 0.05); GUGAK.open(ac, out); GUGAK.mute = mute; old = true; } GUGAK.tick({ ...o, song: SONGS[o.song]?.alt || o.song }); };
  const march = o => {
    const t = ac.currentTime, dt = Math.min(0.2, Math.max(0, t - was)); was = t;
    let name = o.song || null; if (o.next) want(o.next);
    if (SONGS[name]?.alt && !ready(name)) { want(name); name = SONGS[name].alt; }
    if (name !== (now && now.name) && (!name || ready(name))) { turnTo(name, t); begun = begun || !!name; warm = 0; }
    if (!!o.soft !== soft) { soft = !!o.soft; veil.frequency.setTargetAtTime(soft ? 700 : 20000, t, 0.12); }
    if (!now || !now.hot) return;
    const full = Math.min(1, Math.max(o.king ? 0.75 : 0, (o.heat || 0) * 0.85 + (o.night || 0) * 0.25)), next = warm + (full - warm) * (1 - Math.exp(-dt / 0.45));
    if (Math.abs(next - warm) > 0.0005) now.hot.gain.setTargetAtTime(next, t, 0.05); warm = next;
  };
  /* 큰 소리가 날 때 음악이 잠깐 비켜 준다 */
  const dip = (to, sec) => { if (!ac) return; if (old) { GUGAK.dip(to, sec); return; } const t = ac.currentTime; dim.gain.cancelScheduledValues(t); dim.gain.setTargetAtTime(to, t, 0.03); dim.gain.setTargetAtTime(1, t + sec, 0.22); };
  return {
    open, tick, dip, want, prep: GUGAK.prep, get left() { return broken ? GUGAK.left : 0; }, get song() { return old ? GUGAK.song : now && now.name; }, get pos() { return old ? GUGAK.pos : ac ? place() : 0; }, get warm() { return warm; }, get broken() { return broken; },
    get mute() { return mute; }, set mute(v) { mute = v; GUGAK.mute = v; if (ac) { gate.gain.setTargetAtTime(v ? 0 : 1, ac.currentTime, 0.04); if (v) finish(ac.currentTime, 0.04); } },
  };
})();
