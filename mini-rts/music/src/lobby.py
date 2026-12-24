"""로비 음악. 같은 주제를 느리게, 밤의 도시처럼 낮고 성기게 편곡한다"""
from kit import *
from score import CH, ROOT, PLAN, A, AH_END, A_END, B, BC, CYM, KICK, march_snare, Part as _P
BEAT, BEATS = .8, 96
LP = PLAN[:8] + PLAN[16:24] + PLAN[32:40]
def spans():
    for i, s in enumerate(LP):
        k = s.split(); w = 4 / len(k)
        for j, c in enumerate(k): yield i * 4 + j * w, w, c
def piece():
    P = []
    def part(*k, **o): q = Part(*k, **o); P.append(q); return q
    ce = part('cello', 42, 0, .15, .5); org = part('harmonium', 20, -9, -.1, .5); st = part('slow strings', 49, -6, -.2, .55); cb = part('contrabass', 43, -7, .1, .3); pz = part('pizz', 45, -9, .1, .35); cl = part('clarinet', 71, -1, -.25, .5); hn = part('horn', 60, -1, .2, .6); pn = part('piano', 0, -10, 0, .5); tb = part('bell', 14, -13, -.35, .8); dr = part('drum', 48, -13, .1, .7, True)
    ce.line(0, A, 82, up=-12); cl.line(32, B, 76); ce.line(32, BC, 70, up=-12); hn.line(64, A_END, 78); ce.line(64, AH_END, 74, up=-12)
    ce.swell(0, 8, .8, 1.); hn.swell(80, 92, .85, 1.1)
    for t, w, c in spans():
        lo = CH[c][0]; top = CH[c][1]
        for n in top: org.add(t, w * .97, n, 62)
        if t >= 32:
            for n in top: st.add(t, w * .99, n - (0 if t < 64 else 12), 60)
        cb.add(t, w * .95, lo, 66); pz.add(t, 1, lo, 78)
        if w >= 4: pz.add(t + 2, 1, lo + 7 if lo + 7 <= 45 else lo - 5, 62) if '/' not in c else pz.add(t + 2, 1, lo, 62)
        if t % 8 == 0: pn.add(t, 6, lo - 12, 70); pn.add(t, 6, lo, 58)
    for t in (0, 32, 64): tb.add(t, 6, 62, 70)
    march_snare(dr, 64, 96, 40, 0); [dr.add(t, 1, KICK, 52) for t in range(64, 96, 4)]
    return P, None, BEAT, BEATS, {'A': (0, 32), 'B': (32, 64), "A''": (64, 96)}
