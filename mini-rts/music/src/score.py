"""전투 음악. 라단조 행진곡 하나를 시대마다 다른 악기로 편곡한다. 빠르기와 화성이 같아서 시대가 바뀌어도 같은 마디에서 이어진다"""
import numpy as np
from kit import *
BEAT, BARS = .58, 40; BEATS = BARS * 4; N = int(round(BEAT * BEATS * SR))
# ---------- 화성. 한 마디에 하나, 갈라지면 두 박씩 ----------
CH = {'Dm': (38, (57, 62, 65)), 'Gm': (43, (58, 62, 67)), 'A': (45, (57, 61, 64)), 'A7': (45, (55, 61, 64)), 'Bb': (46, (58, 62, 65)), 'F': (41, (57, 60, 65)), 'C': (36, (55, 60, 64)), 'Gm/D': (38, (58, 62, 67)), 'Bb/D': (38, (58, 62, 65)), 'C/E': (40, (55, 60, 64)), 'F/A': (45, (57, 60, 65)), 'A/C#': (37, (57, 61, 64)), 'Dm/F': (41, (57, 62, 65))}
ROOT = {'Gm/D': 43, 'Bb/D': 46, 'C/E': 48, 'F/A': 41, 'A/C#': 45, 'Dm/F': 38}
MINOR = {'Dm', 'Gm', 'Gm/D', 'Dm/F'}
PLAN = ['Dm', 'Gm', 'Dm', 'A/C#', 'Dm', 'Bb', 'Gm A7', 'Dm',
        'Dm', 'Gm', 'Dm', 'A', 'Dm', 'Bb', 'Gm A7', 'Dm C',
        'F', 'C/E', 'Dm', 'Bb', 'F/A', 'Gm', 'Bb C', 'A',
        'Dm', 'Dm', 'Bb/D', 'Bb/D', 'Gm/D', 'Gm/D', 'A', 'A7',
        'Dm', 'Gm', 'Dm/F', 'A', 'Dm', 'Bb', 'Gm A7', 'Dm']
def spans():
    for i, s in enumerate(PLAN):
        k = s.split(); w = 4 / len(k)
        for j, c in enumerate(k): yield i * 4 + j * w, w, c
def at(beat):
    for t, w, c in spans():
        if t <= beat < t + w: return c
SEC = {'a': 0, 'a2': 32, 'b': 64, 'c': 96, 'a3': 128}
# ---------- 가락 ----------
D4, E4, F4, G4, A4, Bb4, C5, Cs5, D5, E5, F5, Cs4, A3, Bb3, C4, D3, F3, G3 = 62, 64, 65, 67, 69, 70, 72, 73, 74, 76, 77, 61, 57, 58, 60, 50, 53, 55
_ = None
A = [(D4, 1.5), (A4, .5), (A4, 1), (G4, .5), (F4, .5), (G4, 1.5), (Bb4, .5), (A4, 1), (G4, 1), (F4, 1.5), (E4, .5), (D4, 1), (E4, .5), (F4, .5), (E4, 3), (_, 1),
     (D4, 1.5), (A4, .5), (D5, 1), (C5, .5), (A4, .5), (Bb4, 1.5), (C5, .5), (D5, 1), (Bb4, 1), (G4, 1), (Bb4, 1), (A4, .5), (G4, .5), (E4, 1), (D4, 3), (_, 1)]
A_END = A[:-7] + [(G4, 1), (Bb4, 1), (A4, 1), (Cs5, 1), (D5, 3), (_, 1)]
AH = [(A3, 1.5), (F4, .5), (F4, 1), (E4, .5), (D4, .5), (D4, 1.5), (G4, .5), (D4, 1), (D4, 1), (D4, 1.5), (C4, .5), (A3, 1), (C4, .5), (D4, .5), (Cs4, 3), (_, 1),
      (A3, 1.5), (F4, .5), (F4, 1), (A4, .5), (F4, .5), (F4, 1.5), (F4, .5), (Bb4, 1), (F4, 1), (D4, 1), (G4, 1), (E4, .5), (E4, .5), (Cs4, 1), (A3, 3), (_, 1)]
AH_END = AH[:-7] + [(D4, 1), (G4, 1), (E4, 1), (G4, 1), (F4, 3), (_, 1)]
B = [(F4, 1), (A4, 1), (C5, 2), (E4, 1), (G4, 1), (C5, 2), (D5, 1.5), (C5, .5), (A4, 2), (Bb4, 1), (A4, 1), (G4, 1), (F4, 1),
     (F4, 1), (A4, 1), (C5, 2), (D5, 1.5), (C5, .5), (Bb4, 2), (Bb4, 1), (D5, 1), (C5, 1), (E5, 1), (E5, 2), (Cs5, 1), (A4, 1)]
# 가락 밑을 받치는 긴 음
BC = [(A3, 4), (G3, 4), (F3, 4), (F3, 4), (A3, 4), (G3, 2), (Bb3, 2), (F3, 2), (G3, 2), (A3, 4)]
CALL = [(_, 4), (D4, 1.5), (A4, .5), (A4, 2), (_, 4), (D4, 1.5), (Bb4, .5), (Bb4, 2), (_, 4), (D4, 1.5), (G4, .5), (Bb4, 2), (Cs4, 1), (E4, 1), (A4, 2), (G4, 1), (A4, 1), (Cs5, 1), (E5, 1)]
for name, m in dict(A=A, A_END=A_END, AH=AH, AH_END=AH_END, B=B, BC=BC, CALL=CALL).items(): assert abs(sum(d for _p, d in m) - 32) < 1e-9, (name, sum(d for _p, d in m))

# ---------- 반주 틀 ----------
def cells(a, b):
    for t, w, c in spans():
        if a <= t < b: yield t, w, c
def ostinato(p, a, b, v, up=0, step=.5, short=.5, acc=16):
    """세 번, 세 번, 두 번으로 끊는 피스톤 같은 음형"""
    for t, w, c in cells(a, b):
        r = ROOT.get(c, CH[c][0]); r = r + 12 if r < 38 else r; third = 15 if c in MINOR else 16; pat = [0, 7, 12, 0, 7, 12, third, 12]; n = int(w / step)
        for i in range(n): p.add(t + i * step, step * short, r + pat[i % 8] + up, v + (acc if i % 8 in (0, 3, 6) else 0))
def pads(p, a, b, v, up=0, hold=.97, skip=()):
    for t, w, c in cells(a, b):
        for i, n in enumerate(CH[c][1]):
            if i not in skip: p.add(t, w * hold, n + up, v)
def bass(p, a, b, v, up=0, kind='march', short=.8):
    """march 첫 박과 셋째 박, walk 네 박, long 길게"""
    L = list(cells(a, b))
    for i, (t, w, c) in enumerate(L):
        lo = CH[c][0]; r = ROOT.get(c, lo); r = r - 12 if r > 45 else r; fifth = lo + 7 if lo + 7 <= 45 else lo - 5
        if '/' in c: fifth = r if r != lo else fifth
        nx = CH[L[(i + 1) % len(L)][2]][0]
        if kind == 'long': p.add(t, w * .97, lo + up, v)
        elif kind == 'march':
            p.add(t, short, lo + up, v + 10)
            if w >= 4: p.add(t + 2, short, fifth + up, v)
        else:
            q = [lo, fifth, lo, fifth] if w >= 4 else [lo, fifth]
            for j, n in enumerate(q): p.add(t + j, short, n + up, v + (10 if j % 2 == 0 else 0))
def stabs(p, a, b, v, on, short=.3, up=0, only=None):
    """화음을 짧게 끊어 친다. on은 마디 안의 박 자리"""
    for t, w, c in cells(a, b):
        for o in on:
            if o < w:
                for i, n in enumerate(CH[c][1]):
                    if only is None or i in only: p.add(t + o, short, n + up, v)
SNARE, SIDE, KICK, CRASH, CYM, RIDE, TAMB, LOWTOM, MIDTOM, HAT, OPENHAT = 38, 37, 36, 49, 57, 51, 54, 41, 45, 42, 46
def march_snare(p, a, b, v, busy=1):
    """군악대 작은북. 네 마디마다 굴린다"""
    for bar in range(a // 4, b // 4):
        t = bar * 4
        pat = [(0, 1.), (.75, .5), (1, .8), (1.5, .55), (2, .95), (2.75, .5), (3, .8), (3.25, .45), (3.5, .6), (3.75, .5)] if busy else [(1, .8), (2.75, .45), (3, .85), (3.5, .5)]
        for o, k in pat: p.add(t + o, .1, SNARE, v * k)
        if bar % 4 == 3:
            for i in range(8): p.add(t + 3 + i / 8, .08, SNARE, v * (.35 + .07 * i))
def once(p, beats_, n, v, d=1): [p.add(t, d, n, v) for t in beats_]; return p

# ---------- 직접 만든 쇳소리와 김 소리 ----------
def ping(freqs, sec, v=1., tau=.25, noise=.4, seed=1):
    n = int(SR * sec); t = np.arange(n) / SR; x = np.zeros(n); rng = np.random.default_rng(seed)
    for i, (f, a) in enumerate(freqs): x += a * np.sin(2 * np.pi * f * t + i) * np.exp(-t / (tau / (1 + i * .35)))
    x += noise * rng.normal(0, 1, n) * np.exp(-t / .006); x[:24] *= np.linspace(0, 1, 24); return v * x
def anvil(v=1., f=1, seed=1): return ping([(1180 * f, .5), (1873 * f, .42), (2935 * f, .34), (4120 * f, .22), (5630 * f, .12)], .9, v, .2, .5, seed)
def chuff(v=1., sec=.26, fc=900, seed=2):
    n = int(SR * sec); t = np.arange(n) / SR; z = np.random.default_rng(seed).normal(0, 1, n); f = np.fft.rfftfreq(n, 1 / SR)
    z = np.fft.irfft(np.fft.rfft(z) * np.exp(-(np.log2(np.maximum(f, 1) / fc)) ** 2 * .9), n); e = np.minimum(1, t / .012) * np.exp(-t / (sec * .32)); return v * z / np.abs(z).max() * e
def thud(v=1., f0=92, f1=46, sec=.42):
    n = int(SR * sec); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .045)) / SR; return v * np.sin(ph) * np.exp(-t / .13) * np.minimum(1, t / .002)
def tick(v=1., f=2100, seed=3): return ping([(f, .6), (f * 1.51, .3)], .08, v, .012, .3, seed)
def lay(hits):
    """(박, 소리, 좌우) 들을 한 바퀴에 놓는다. 끝을 넘으면 처음으로 돌린다"""
    x = np.zeros((N, 2), np.float32)
    for b, s, pan in hits:
        i = int(round(b * BEAT * SR)) % N; idx = (i + np.arange(len(s))) % N; a = (pan + 1) * np.pi / 4
        x[idx, 0] += s * np.cos(a); x[idx, 1] += s * np.sin(a)
    return x
bars = lambda a, b, step=1, off=0: [t + off for t in range(a, b, 4 * step)]

CLANG = [-9, -13, -13, -11]
def era(n):
    """(악기들, 직접 만든 소리들). 직접 만든 소리의 크기는 CLANG에 있다"""
    P = []; H = []
    def part(*k, **o): q = Part(*k, **o); P.append(q); return q
    a, a2, b, c, a3 = 0, 32, 64, 96, 128
    if n == 0:   # 가스등 시대: 목관과 풍금, 뜯는 현, 모루
        cl = part('clarinet', 71, 0, -.12, .35); hn = part('horn', 60, 0, .2, .45); vn = part('strings', 48, -1, -.3, .4); org = part('harmonium', 20, -9, .1, .3); pz = part('pizz', 45, -5, .1, .22); ce = part('cello', 42, -7, .25, .22); low = part('strings low', 48, -11, .2, .3); dr = part('drum', 48, -8, 0, .3, True)
        cl.line(a, A, 88); cl.line(a2, AH, 74, up=12); hn.line(a2, A, 84); vn.line(b, B, 84); cl.line(b, B, 74); hn.line(b, BC, 70); hn.line(c, CALL, 78); vn.line(a3, A_END, 92, up=12); hn.line(a3, A_END, 92); cl.line(a3, AH_END, 80, up=12)
        pads(org, a, a2, 66); pads(org, a2, c, 70); pads(org, a3, BEATS, 76); pads(low, c, a3, 60, up=-12); low.swell(c, a3, .45, 1.)
        bass(pz, a, a2, 92); bass(pz, a2, c, 92, kind='walk', short=.6); bass(pz, c, a3, 88); bass(pz, a3, BEATS, 100, kind='walk', short=.6)
        ostinato(ce, a2, b, 62); ostinato(ce, c, a3, 74); ostinato(ce, a3, BEATS, 78); ostinato(pz, b, c, 58, up=12)
        march_snare(dr, a3, BEATS, 62, 0); once(dr, bars(a3, BEATS), KICK, 84); once(dr, [a3], CYM, 70, 3)
        for t in range(a, BEATS): H.append((t, tick(.035 if t % 2 else .05, 1900 if t % 2 else 2300), -.4))
        for t in bars(a, a2, 2, 6): H.append((t, anvil(.05), .35))
        for t in range(c, a3, 2): H.append((t + 1, anvil(.11 if t % 4 else .08, 1 if t % 4 else .84), .35)); H.append((t, chuff(.10), -.3))
        for t in bars(a3, BEATS): H += [(t + 1, anvil(.09), .35), (t + 3, anvil(.09, .84), .35)]
    if n == 1:   # 1차 대전: 군악대
        ct = part('cornet', 56, 0, .15, .35); fl = part('fife', 72, -6, .3, .4); hn = part('horn', 60, -2, -.25, .4); tb = part('trombone', 57, -3, .3, .35); tu = part('tuba', 58, -4, 0, .2); cl = part('clarinet', 71, -2, -.3, .3); ce = part('cello', 42, -9, .2, .2); st = part('strings', 48, -9, -.2, .35); dr = part('drum', 48, -5, 0, .28, True)
        ct.line(a, A, 86); ct.line(a2, A, 92); hn.line(a2, AH, 84); tb.line(b, B, 84, up=-12); cl.line(b, B, 80); ct.line(b, BC, 62); ct.line(c, CALL, 84); ct.line(a3, A_END, 100); hn.line(a3, AH_END, 92); tb.line(a3, A_END, 90, up=-12); fl.line(a3, A_END, 84, up=12)
        fl.line(a2 + 16, A[16:], 72, up=12); pads(st, a2, c, 58); pads(st, c, a3, 62, up=-12); st.swell(c, a3, .4, 1.); st.swell(a3, a3 + .5, 1., .9); pads(st, a3, BEATS, 66)
        bass(tu, a, c, 88, short=.75); bass(tu, c, a3, 80, kind='long'); bass(tu, a3, BEATS, 96, kind='walk', short=.7)
        stabs(tb, a, b, 66, (1, 3)); stabs(hn, b, c, 62, (1, 3)); ostinato(ce, c, BEATS, 74)
        march_snare(dr, a, a2, 58, 0); march_snare(dr, a2, c, 66, 1); march_snare(dr, c, a3, 52, 0); march_snare(dr, a3, BEATS, 78, 1)
        once(dr, bars(a, BEATS), KICK, 86); once(dr, bars(a, BEATS, 1, 2), KICK, 70); once(dr, [a2, a3], CYM, 84, 3); once(dr, [b, c], CYM, 62, 3)
        for t in range(c, a3, 4): H += [(t + 1, chuff(.09), -.3), (t + 3, anvil(.07), .35)]
    if n == 2:   # 2차 대전: 큰 관현악
        hn = part('horns', 60, 0, -.2, .45); tr = part('trumpet', 56, -2, .25, .4); tb = part('trombone', 57, -3, .3, .35); st = part('strings', 48, -2, -.3, .4); lo = part('strings low', 48, -7, .25, .25); ce = part('cello', 42, -6, .1, .18); tm = part('timpani', 47, -6, 0, .35); tu = part('tuba', 58, -7, .05, .2); tre = part('tremolo', 44, -9, -.1, .4); pn = part('piano', 0, -9, 0, .25); dr = part('drum', 48, -6, 0, .3, True)
        hn.line(a, A, 92, up=-12); hn.line(a, A, 86); hn.line(a2, A, 94); tb.line(a2, AH, 84, up=-12); st.line(b, B, 92, up=12); hn.line(b, B, 80); tb.line(b, BC, 78); tr.line(c, CALL, 88); hn.line(a3, A_END, 104); tr.line(a3, A_END, 98); tb.line(a3, AH_END, 94, up=-12); st.line(a3, A_END, 98, up=12)
        pads(tre, a, a2, 58, up=-12); pads(st, a2, b, 66); pads(tre, c, a3, 80); tre.swell(c, a3, .3, 1.1); tre.swell(0, .5, .8, .8); pads(lo, b, c, 64, up=-12)
        ostinato(lo, a, b, 74, short=.55); ostinato(ce, a, BEATS, 78); ostinato(lo, c, BEATS, 80, short=.55)
        bass(tu, a, c, 78, short=1.4); bass(tu, c, a3, 80, kind='long'); bass(tu, a3, BEATS, 94, kind='walk', short=.8)
        for t in bars(a, BEATS): bass_n = CH[at(t)][0]; tm.add(t, 1.5, bass_n if bass_n >= 41 else bass_n + 0, 92); tm.add(t + 1.5, .5, bass_n, 66); tm.add(t + 3, 1, bass_n, 74)
        for i in range(24): tm.add(a3 - 4 + i / 6, .2, 45, 44 + i * 2.6)
        for t in bars(c, a3): pn.add(t, 3, CH[at(t)][0] - 12, 92); pn.add(t, 3, CH[at(t)][0], 84)
        march_snare(dr, a2, c, 60, 1); march_snare(dr, a3, BEATS, 84, 1); once(dr, bars(a2, c) + bars(a3, BEATS), KICK, 92); once(dr, [a2, b, a3], CYM, 88, 4); once(dr, [a3 + 16], CYM, 78, 4)
        for t in range(c, a3, 4): H += [(t + 1, chuff(.11, .3, 700), -.3), (t + 3, chuff(.11, .3, 700), .3)]
    if n == 3:   # 현대: 전자 저음과 큰북, 짧게 끊는 현
        hn = part('horns', 60, 0, -.15, .45); st = part('strings', 48, -2, -.3, .35); lo = part('strings low', 48, -6, .25, .22); sb = part('synth bass', 38, -7, 0, .08); pd = part('choir', 52, -9, 0, .5); tk = part('taiko', 116, -3, 0, .3); tb = part('trombone', 57, -3, .25, .35); tre = part('tremolo', 44, -9, .1, .4); bs = part('brass', 61, -7, .1, .35); dr = part('drum', 0, -12, 0, .15, True)
        hn.line(a, A, 88, up=-12); hn.line(a2, A, 94); st.line(a2, AH, 78, up=12); st.line(b, B, 90, up=12); hn.line(b, BC, 80); hn.line(c, CALL, 76); hn.line(a3, A_END, 102); st.line(a3, A_END, 96, up=12); tb.line(a3, AH_END, 92, up=-12); bs.line(a3, A_END, 84)
        pads(pd, a, a2, 62, up=12); pads(pd, a2, a3, 68, up=12); pads(pd, a3, BEATS, 74, up=12); pads(tre, c, a3, 76); tre.swell(c, a3, .3, 1.1)
        ostinato(lo, a, BEATS, 74, short=.45); ostinato(st, a, a2, 56, up=12, short=.4)
        for t, w, k in cells(a, BEATS):
            r = CH[k][0]; r = r if r <= 45 else r - 12
            for i in range(int(w * 4)): sb.add(t + i / 4, .18, r, 96 if i % 4 == 0 else 66)
        for t in bars(a, BEATS):
            quiet = a <= t < a2 or c <= t < a3
            for o, v in ((0, 104), (1.5, 78), (3, 88)) if quiet else ((0, 112), (.75, 66), (1.5, 88), (2.5, 80), (3, 98), (3.5, 74)): tk.add(t + o, .8, 41 if o in (0, 3) else 45, v)
            for i in range(8): dr.add(t + i / 2, .1, HAT, 62 if i % 2 else 46)
            if not quiet: dr.add(t + 1, .1, SNARE, 74); dr.add(t + 3, .1, SNARE, 78)
        once(dr, [a2, b, a3], CRASH, 84, 4)
        for t in range(c, a3, 4): H += [(t, thud(.3, 70, 36, .7), 0), (t + 2.5, thud(.2, 70, 36, .6), 0)]
    return P, H

def fight(n):
    """싸움이 붙었을 때만 얹는 북과 금관. 앞의 두 시대와 뒤의 두 시대가 다르다"""
    P = []; H = []
    def part(*k, **o): q = Part(*k, **o); P.append(q); return q
    if n == 0:
        dr = part('drum', 48, 0, 0, .25, True); tm = part('timpani', 47, -3, 0, .3); tb = part('trombone', 57, -4, 0, .3)
        march_snare(dr, 0, BEATS, 92, 1); once(dr, bars(0, BEATS) + bars(0, BEATS, 1, 2), KICK, 98); once(dr, [0, 32, 64, 96, 128], CYM, 92, 4)
        for t in bars(0, BEATS):
            r = CH[at(t)][0]; r2 = ROOT.get(at(t), r); r2 = r2 - 12 if r2 > 47 else r2
            for o, q, v in ((0, r, 104), (1.5, r2, 84), (3, r, 92), (3.5, r, 76)): tm.add(t + o, .5, q, v)
        stabs(tb, 0, BEATS, 88, (0, 1.5, 3), .28, up=-12)
    else:
        dr = part('drum', 16, -4, 0, .2, True); tk = part('taiko', 116, 0, 0, .28); tb = part('trombone', 57, -4, -.1, .3); bs = part('brass', 61, -8, .1, .3); tre = part('tremolo', 44, -10, 0, .35)
        for t in bars(0, BEATS):
            for o, q, v in ((0, 41, 116), (.5, 45, 74), (.75, 45, 82), (1.5, 41, 98), (2, 45, 84), (2.5, 45, 76), (3, 41, 108), (3.25, 45, 72), (3.5, 45, 84), (3.75, 45, 92)): tk.add(t + o, .5, q, v)
            for i in range(16): dr.add(t + i / 4, .08, SNARE, (84 if i % 8 in (0, 3, 6) else 44) + (i if t % 16 == 12 else 0))
            dr.add(t, .2, KICK, 104); dr.add(t + 2.5, .2, KICK, 92)
        once(dr, [0, 32, 64, 96, 128], CRASH, 92, 4); stabs(tb, 0, BEATS, 92, (0, 1.5, 3), .26, up=-12); stabs(bs, 0, BEATS, 80, (0, 1.5, 3), .22); pads(tre, 0, BEATS, 60, up=12, skip=(0,))
    return P, H
