# 60초 광산 맛보기 판을 만든다: 연장이 알아서 캐던 판(b8abbdc)에 "닭 몰래 더 캐기"를 얹는다.
# 쓰는 법: python3 make.py 결과폴더
# logic.js는 규칙과 그리기, roost.js는 숫자와 닭 그림, taste.js는 광물을 나누는 정도와 미리 채워 둔 저장이다.
import io, os, subprocess, sys, tarfile
S = os.path.dirname(os.path.abspath(__file__)); D = os.path.abspath(sys.argv[1]); BASE = 'b8abbdc'
root = subprocess.run(['git', '-C', S, 'rev-parse', '--show-toplevel'], capture_output=True, text=True, check=True).stdout.strip()
pack = subprocess.run(['git', '-C', root, 'archive', BASE, 'mine-prototype'], capture_output=True, check=True).stdout
with tarfile.open(fileobj=io.BytesIO(pack)) as tar:
    for m in tar.getmembers():
        name = m.name[len('mine-prototype/'):]
        if not m.isfile() or name.startswith('draft/') or name == 'board.html': continue
        os.makedirs(os.path.dirname(os.path.join(D, name)) or D, exist_ok=True)
        with open(os.path.join(D, name), 'wb') as f: f.write(tar.extractfile(m).read())
with open(S + '/roost.js', 'rb') as a, open(D + '/roost.js', 'wb') as b: b.write(a.read())
ABOUT = '60초 광산의 맛보기 판. 낡은 연장들이 알아서 광물을 캐고 몬스터를 잡는 스마트폰용 오토배틀러로, 광물을 다 채워 문이 열리면 닭이 자는 동안 금을 더 캔다. 닭이 눈을 뜨기 전에 굴을 누르고 있으면 모두 낡은 연장인 척 눕고, 들키지 않고 버틸 때마다 자루의 배수가 오른다. 문을 누르면 들고 나가고, 들키거나 날이 밝으면 쏟는다. 저장은 본 게임과 따로 둔다.'
def edit(name, pairs):
    p=D+'/'+name; s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        n=s.count(a)
        if n!=1: raise SystemExit(f'{name}: {n}번 나옴: {a[:90]}')
        s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)

logic=open(S+'/logic.js',encoding='utf-8').read()
edit('game.js', [
 # 저장은 따로 둔다
 ("const KEY = 'sixty-mine-3', BEFORE = 'sixty-mine-2', BOOK = 'sixty-mine-book'", "const KEY = 'sixty-mine-taste', BEFORE = 'sixty-mine-none', BOOK = 'sixty-mine-taste-book'"),
 ("open3 = n => tidy(read(pageOf(n)) || (n ? null : read(BEFORE)));", "open3 = n => tidy(read(pageOf(n)) || (n ? null : TASTE));"),
 ("for (const k of ['gold', 'top', 'runs', 'pending', 'know', 'met', 'poke', 'bars', 'lode', 'swap', 'seat', 'epic']) o[k]", "for (const k of ['gold', 'top', 'runs', 'pending', 'know', 'met', 'poke', 'bars', 'lode', 'swap', 'seat', 'epic', 'sly', 'exit', 'loud']) o[k]"),
 # 본체
 ("const earn = n => { run.gold += n;", logic+"const earn = n => { run.gold += n;"),
 ("function gain(x, y, id, rich = 1) {\n", "function gain(x, y, id, rich = 1) {\n  if (run.roost) return pocket(x, y, id);\n"),
 ("    e.open = e.past; thud(0.8); play('gate');\n", "    e.open = e.past; thud(0.8); play('gate');\n"),
 ("  e.t = 2;\n  if (!e.open) {", "  e.t = 2;\n  if (!e.open && run.roost) { e.open = Math.max(0.001, e.past); for (const u of run.heroes) u.joy = 99; }   /* 문은 벌써 열려 있다 */\n  if (!e.open) {"),
 ("const q = e.past - e.open; o.open = ease(q / 0.4);", "const q = e.past - e.open; o.open = run.roost ? 1 : ease(q / 0.4);"),
 ("  if (q > (run.dive || run.slip ? 0.5 : 0.75) && !e.out)", "  if (q > (run.roost ? 0.12 : run.dive || run.slip ? 0.5 : 0.75) && !e.out)"),
 # 한 판 진행
 ("  if ((run.spreeT -= dt) < 0) run.spree = 0;\n", "  if ((run.spreeT -= dt) < 0) run.spree = 0;\n  if (run.roost) { roost(dt); if (run.end) return; const r = run.roost; if (r.st === 'crow' || r.hands.size || r.lie > 0) { fx(dt); for (const u of run.heroes) liven(u, dt, 0); return; } }   /* 누워 있거나 들킨 동안에는 연장이 멈춰 있다 */\n"),
 ("  if (!run.toy) teach();\n  const from", "  if (!run.toy && !run.roost) teach();\n  const from"),
 ("  else if (run.rich) { if (dug || run.time <= 0) over(true, 'rich'); }\n", "  else if (run.roost) { /* 끝은 roost와 bolt가 정한다 */ }\n  else if (run.rich) { if (dug || run.time <= 0) over(true, 'rich'); }\n"),
 ("{ if (!run.road || !run.heroes.some(u => u.tag > 1.1)) over(true); }", "{ if (!run.road || !run.heroes.some(u => u.tag > 1.1)) { if (cosy()) settle(); else over(true); } }"),
 # 스킬
 ("  if (!u || still()) return false;\n  if (u.jail)", "  if (!u || still()) return false;\n  if (run.roost && (run.roost.hands.size || run.roost.st !== 'nap')) return false;   /* 닭이 깨려 하거나 누워 있을 때는 스킬이 나가지 않는다 */\n  if (u.jail)"),
 ("lack = run.rich && u.h.role !== 'dig' ? zeal(u)", "lack = (run.rich || run.roost) && u.h.role !== 'dig' ? zeal(u)"),
 ("  run.focus = { u, lit, t: CFG.focus }; beam(u);\n  spend(u);\n  if (!run.toy && save.know", "  run.focus = { u, lit, t: CFG.focus }; beam(u);\n  spend(u); if (run.roost) fuss();\n  if (!run.toy && save.know"),
 # 길 찾기
 ("      if (k === BED || k === POST || k === undefined || seen[j] ||", "      if (k === BED || k === POST || k === undefined || seen[j] || (run.roost && run.roost.shade.has(j)) ||"),
 ("const dash = u => u.rush > 0 ? u.brisk : 1;", "const dash = u => (u.rush > 0 ? u.brisk : 1) * (run.roost && !u.k ? ROOST.dash : 1);"),
 ("const hurry = u => (u.rush > 0 ? 1 + (u.brisk - 1) * 0.3 : 1) * lively(u)", "const hurry = u => (u.rush > 0 ? 1 + (u.brisk - 1) * 0.3 : 1) * (run.roost && !u.k ? ROOST.hurry : 1) * lively(u)"),
 # 자세
 ("const dawn = end && end.why === 'dawn' ? ease((1.5 - end.t) / 0.4) : 0, lie = u.down ? ease(u.fell) : dawn;", "const dawn = end && end.why === 'dawn' ? ease((1.5 - end.t) / 0.4) : 0, flat = run.roost && !end ? ease(run.roost.lie) : 0, lie = Math.max(u.down ? ease(u.fell) : dawn, flat);   /* 닭이 볼 때는 낡은 연장인 척 눕는다 */"),
 ("  if (u.jail) { s.slant = -0.3; s.lid = 0;", "  if (run.roost?.st === 'crow' && !lie) { const z = clamp(1.25 - run.roost.at - (u.x % 9) * 0.012, 0, 0.34) / 0.34; s.slant = -0.34; s.lid = 0; s.joy = false; s.look = [0, -0.9]; p.up += Math.sin(z * Math.PI) * 9; p.tilt = calm ? 0 : Math.sin(run.clock * 46 + u.x) * 0.05; }   /* 들켰다 */\n  if (u.jail) { s.slant = -0.3; s.lid = 0;"),
 # 그리기
 ("  if (run.dark) drawNight(g);\n", "  if (run.dark) drawNight(g);\n  if (run.roost) drawRoost(g);\n"),
 ("  if (end?.win) {\n    const q = end.past;\n", "  if (end?.win && end.why !== 'seen') {\n    const q = end.past;\n"),
 # 위쪽 숫자
 ("  for (const k of run.need.mon ? ['ore', 'mon'] : ['ore']) {\n    const had", "  if (run.roost) { const r = run.roost; put('gore', r.st === 'crow' ? 0 : r.bag, v => { $('g-ore').lastElementChild.textContent = v; }); put('gmon', '×' + r.mult, v => { $('g-mon').lastElementChild.textContent = v; }); }\n  else for (const k of run.need.mon ? ['ore', 'mon'] : ['ore']) {\n    const had"),
 ("run.nap > 0 || halt ? 0 : hot ? 1 : 0, v =>", "run.roost ? run.roost.st === 'crow' ? 2 : run.roost.open > 0.5 ? 1 : 0 : run.nap > 0 || halt ? 0 : hot ? 1 : 0, v =>"),
 # 손
 ("mapCv.addEventListener('pointerdown', e => {\n  wake();\n  if (paused || !run) return;\n", "mapCv.addEventListener('pointerdown', e => {\n  wake();\n  if (paused || !run) return;\n  if (run.roost && !run.end) { const b = mapCv.getBoundingClientRect(); return lurk(e.pointerId, { x: (e.clientX - b.left) / main.k - main.x, y: (e.clientY - b.top) / main.k - main.y }); }\n"),
 ("$('hand').addEventListener('pointerdown', tapHand);\n", "/* 닭이 깨려 할 때는 카드 위를 눌러도 눕는다 */\n$('hand').addEventListener('pointerdown', e => { if (run?.roost && !run.end && !paused && run.roost.st !== 'nap') { wake(); lurk(e.pointerId); } else tapHand(e); });\nfor (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => lift(e.pointerId));\naddEventListener('blur', () => { for (const id of [...(run?.roost?.hands || [])]) lift(id); });\naddEventListener('keyup', e => { if (e.code === 'Space') lift('key'); });\n"),
 ("  if (paused || e.repeat || !/^Digit[1-9]$/.test(e.code)) return;\n", "  if (run?.roost && !run.end && !paused && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); wake(); if (e.code === 'Space') lurk('key'); else if (run.roost.st === 'nap' && run.roost.gate >= 1 && !run.roost.hands.size) bolt(); return; }\n  if (paused || e.repeat || !/^Digit[1-9]$/.test(e.code)) return;\n"),
 ("    if (run.hint.top) { const r", "    if (run.hint.hush || run.hint.exit) { x = (W * T / 2 + main.x) * main.k; y = ((run.hint.exit ? run.hatch.y + 3 : run.hatch.y + hatchOf(run.hatch.need).h + 37) + main.y) * main.k; on = 'roost'; }\n    else if (run.hint.top) { const r"),
 ("function pause() {\n  paused = true;\n", "function pause() {\n  paused = true;\n  if (run.roost && !run.end) { const r = run.roost; r.hands.clear(); if (r.st !== 'nap' && r.st !== 'crow') Object.assign(r, { st: 'nap', at: 1 }); }   /* 멈췄다 돌아오면 닭은 다시 자고 있다 */\n"),
 # 시작과 끝
 ("  $('g-mon').classList.remove('full');\n  newRun(save.floor);", "  $('g-mon').classList.remove('full'); $('g-mon').firstElementChild.style.display = ''; $('g-ore').style.minWidth = '';\n  newRun(save.floor); if (!save.runs) { run.need.ore = Math.min(9, run.need.ore); run.need.mon = Math.min(7, run.need.mon); run.hatch.need = run.need.ore; drawMap(); }\n "),
 ("  if (sack) Object.assign(run, { sack, fall: true });", "  if (sack) Object.assign(run, { sack, fall: true });"),
 ("left: (t, r) => r.time >= t.sec", "left: (t, r) => (r.clear ?? r.time) >= t.sec"),
 ("win ? `<p class=\"left\" aria-label=\"${sec}초 남기고 끝냈다\">${small('tick', 34)}${sec}초 남았다</p>${room", "win ? `${run.roost && (run.roost.bag || why !== 'door') ? swag() : `<p class=\"left\" aria-label=\"${sec}초 남기고 끝냈다\">${small('tick', 34)}${sec}초 남았다</p>`}${room"),
 ("drawCock(g, dawn ? 2 : 0, PAPER, '#d8c9a2'); g.restore();\n  return cv.toDataURL();", "drawCock(g, dawn || why === 'seen' ? 2 : 0, PAPER, '#d8c9a2'); g.restore();\n  return cv.toDataURL();"),
 ("/* 졌을 때. 목표를 얼마나 채웠는지", "/* 몰래 캔 자루. 들고 나왔으면 얼마인지, 쏟았으면 쏟았다고 적는다 */\nconst swag = () => { const r = run.roost; return run.end.why === 'door' ? `<p class=\"left\" aria-label=\"몰래 캔 자루 ${r.sum}냥\">${packPic('sack', 36)}${r.bag} × ${r.mult}<b style=\"color:#a35f00\">+${r.sum}</b></p>` : `<p class=\"left\">${packPic('sack', 36)}${r.why === 'dawn' ? '날이 밝아' : '들켜서'} ${r.bag ? '쏟았다' : '빈손이다'}</p>`; };\n/* 졌을 때. 목표를 얼마나 채웠는지"),
 # 노래. 닭이 자는 동안에는 벽 너머처럼 작게 들린다
 ("  : mode === 'lobby' || run?.done ? { song: 'yard', next: rally(save.deck) } : !run || run.end ? {}\n", "  : mode === 'lobby' || run?.done ? { song: 'yard', next: rally(save.deck) } : !run || run.end || run.roost?.st === 'crow' ? {}\n  : run.roost ? { song: run.power || 'mine', heat: 0, night: 0, cave: Math.max(0, CAVES.indexOf(run.th)), king: false, soft: true }\n"),
 ("window.MINE = { overture,", "window.MINE = { lurk, lift, bolt, settle, overture,"),
])
edit('sound.js', [
 ("    snore: () => {", "    /* 닭 몰래 더 캐기: 모두 눕는다, 콧방울이 터진다, 눈을 뜬다, 그냥 지나갔다, 금이 솟는다 */\n    clatter: () => { [[210, 0], [260, 0.035], [180, 0.07], [300, 0.1]].forEach(([f, at]) => { hiss(0.05, 1500 + f * 4, { vol: 0.16, at }); tone(f, 0.07, { to: f * 0.6, type: 'triangle', vol: 0.1, at }); }); },\n    bubble: () => { hiss(0.05, 3600, { vol: 0.34 }); tone(620, 0.07, { to: 1500, type: 'sine', vol: 0.16 }); tone(196, 0.5, { to: 262, type: 'triangle', vol: 0.09, at: 0.1 }); },\n    glare: () => { [[185, 0], [196, 0.01], [277, 0.02]].forEach(([f, at]) => tone(f, 0.85, { to: f * 1.02, type: 'sawtooth', vol: 0.045, at })); hiss(0.12, 900, { vol: 0.2 }); },\n    phew: n => { const k = 2 ** (Math.min(n, 9) / 12); [523, 659, 784, 1047].forEach((f, i) => tone(f * k, 0.16, { type: 'triangle', vol: 0.1, at: i * 0.055 })); tone(2093 * k, 0.2, { type: 'sine', vol: 0.04, at: 0.2 }); },\n    thump: () => { tone(74, 0.1, { to: 46, type: 'sine', vol: 0.3 }); tone(66, 0.12, { to: 42, type: 'sine', vol: 0.22, at: 0.15 }); },\n    nugget: n => { hiss(0.05, 900 + n * 120, { vol: 0.13 }); tone([659, 740, 784, 880, 988, 1047][n], 0.07, { type: 'triangle', vol: 0.045, at: 0.02 }); },\n    snore: () => {"),
])
# 잘게 나눈 광물
edit('config.js', [
 ("  ore: f => early(f, 'ore', Math.round(([12, 14, 15, 17, 18][cave(f)] + Math.floor(deep(f) * 0.4)) * share('ore', f))),", "  ore: f => Math.round(FINE.many * early(f, 'ore', Math.round(([12, 14, 15, 17, 18][cave(f)] + Math.floor(deep(f) * 0.4)) * share('ore', f)))),"),
 ("gold: 2,  hp: 28,", "gold: 1,  hp: 28 * FINE.hp,"), ("gold: 4,  hp: 40, from: 1, many: 30", "gold: 3,  hp: 40 * FINE.hp, from: 1, many: 30"), ("gold: 8,  hp: 52,", "gold: 5,  hp: 52 * FINE.hp,"), ("gold: 16, hp: 72,", "gold: 10, hp: 72 * FINE.hp,"),
 ("  light: '',", "  light: 'https://claude.ai/artifact/JkAUJZ2owwJtr4Qt5ZrF4w',"),
])
s=open(D+'/config.js',encoding='utf-8').read(); i=s.index("*/")+2
taste=open(S+'/taste.js',encoding='utf-8').read()
s=s[:i]+"\n"+taste+s[i:]; open(D+'/config.js','w',encoding='utf-8').write(s)
edit('west.js', [("{ p: say(-8.3, -28, 0.76), c: ink },", "{ p: s.flip ? say(-6.1, -28, 0.76).map(q => q.map((v, i) => i % 2 ? v : -v)) : say(-8.3, -28, 0.76), c: ink },")])
import re
s=open(D+'/index.html',encoding='utf-8').read(); s=re.sub(r'(<meta name="claude:search" content=")[^"]*', lambda m: m.group(1)+ABOUT, s, count=1); open(D+'/index.html','w',encoding='utf-8').write(s)
edit('index.html', [("<script src=\"config.js\"></script>\n<script src=\"art.js\"></script>\n", "<script src=\"config.js\"></script>\n<script src=\"art.js\"></script>\n<script src=\"roost.js\"></script>\n"),
 ("<title>60초 광산</title>", "<title>60초 광산 맛보기</title>"), ("      <p>닭이 울기 전에 캐라</p>", "      <p>맛보기. 닭 몰래 더 캐라</p>")])
print('ok')
