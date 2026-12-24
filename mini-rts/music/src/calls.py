"""짧은 신호곡. 모두 전투 음악과 같은 조라서 음악 위에 얹어도 부딪치지 않는다. python3 calls.py"""
from kit import *
from score import SNARE, KICK, CYM
_ = None
def brass(P, seq, chords, t0=0, v=100, low=True):
    """seq는 나팔 가락, chords는 (박, 길이, 음들)"""
    tr = Part('trumpet', 56, 0, .15, .4); hn = Part('horns', 60, -2, -.2, .45); tr.line(t0, seq, v); hn.line(t0, seq, v - 6, up=-12); P += [tr, hn]
    if chords:
        tb = Part('trombone', 57, -4, .25, .4); st = Part('strings', 48, -5, -.1, .4); P += [tb, st]
        for t, d, ns in chords:
            for n in ns: tb.add(t, d * .95, n - 12, v - 8); st.add(t, d * .97, n, v - 14)
    return P
def roll(dr, a, b, v0, v1, n=8):
    k = int((b - a) * n); [dr.add(a + i / n, .06, SNARE, v0 + (v1 - v0) * i / max(1, k - 1)) for i in range(k)]
def calls():
    C = {}
    P = brass([], [(62, .5), (62, .25), (62, .25), (65, .5), (69, 2)], None); dr = Part('drum', 48, -4, 0, .3, True); [dr.add(t, .1, SNARE, v) for t, v in ((0, 96), (.5, 70), (.75, 74), (1, 92), (1.5, 100))]; dr.add(1.5, 1, KICK, 100); C['start'] = (P + [dr], .46, 5, -15)
    P = brass([], [(69, .25), (69, .25), (74, 1)], None, .5); dr = Part('drum', 48, -2, 0, .3, True); roll(dr, 0, .5, 50, 90, 16); [dr.add(t, .1, SNARE, v) for t, v in ((.5, 88), (.75, 74), (1, 104))]; C['muster'] = (P + [dr], .5, 3, -17)
    P = brass([], [(70, 1), (72, 1), (74, 3.6)], [(0, 1, (62, 65, 70)), (1, 1, (64, 67, 72)), (2, 3.6, (62, 66, 69))], v=106); dr = Part('drum', 48, -5, 0, .35, True); dr.add(0, 1, KICK, 100); dr.add(1, 1, KICK, 100); roll(dr, 1, 2, 60, 104); dr.add(2, 1, KICK, 118); dr.add(2, 4, CYM, 106); tm = Part('timpani', 47, -4, 0, .3); [tm.add(t, 1, n, v) for t, n, v in ((0, 46, 100), (1, 36, 100), (2, 38, 112), (2.5, 38, 70), (3, 38, 80))]; C['era'] = (P + [dr, tm], .55, 7, -14.5)
    P = brass([], [(74, .25), (77, .25), (81, 1.4)], None, .25); dr = Part('drum', 48, -4, 0, .3, True); roll(dr, 0, .25, 60, 80, 16); [dr.add(t, .1, SNARE, v) for t, v in ((.25, 86), (.5, 80), (.75, 104))]; C['boon'] = (P + [dr], .52, 3.4, -17)
    P = brass([], [(62, 1.5), (69, .5), (69, 1), (67, .5), (66, .5), (67, 1), (71, 1), (69, 1), (73, 1), (74, 4)], [(0, 4, (62, 66, 69)), (4, 2, (62, 67, 71)), (6, 2, (61, 64, 69)), (8, 4, (62, 66, 69))], v=106); dr = Part('drum', 48, -5, 0, .35, True); [(dr.add(t, .1, SNARE, 84), dr.add(t + .75, .1, SNARE, 60), dr.add(t, 1, KICK, 92)) for t in range(8)]; roll(dr, 7, 8, 60, 108); dr.add(0, 4, CYM, 96); dr.add(8, 4, CYM, 112); dr.add(8, 1, KICK, 120); tm = Part('timpani', 47, -4, 0, .3); [tm.add(t, 1.2, n, v) for t, n, v in ((0, 38, 104), (2, 45, 88), (4, 43, 100), (6, 45, 104), (8, 38, 116), (9, 38, 80), (9.5, 38, 80), (10, 38, 108))]; C['win'] = (P + [dr, tm], .56, 14, -14.5)
    hn = Part('horns', 60, 0, -.15, .5); ce = Part('cello', 42, -1, .15, .45); st = Part('strings', 48, -5, 0, .5); seq = [(57, 1.5), (55, .5), (53, 1), (52, 1), (50, 4)]; hn.line(0, seq, 92); ce.line(0, seq, 88, up=-12)
    for t, d, ns in ((0, 2, (50, 57, 62, 65)), (2, 1, (50, 55, 58, 62)), (3, 1, (49, 52, 57, 61)), (4, 4, (50, 53, 57, 62))): [st.add(t, d * .97, n, 78) for n in ns]
    tm = Part('timpani', 47, -6, 0, .35); [tm.add(t, 1.4, 38, v) for t, v in ((0, 96), (4, 108), (5.5, 66), (6, 76))]; hn.lead = True; C['lose'] = ([hn, ce, st, tm], .72, 10, -17)
    return C
def make(a):
    name, i = a; P, beat, beats, want = calls()[name]; x = play([P[i]], beat, beats, 1, f'c{name}{i}'); return name, i, x * 10 ** ((P[i].level - 20 - loud(x)) / 20)
if __name__ == '__main__':
    import multiprocessing as mp
    C = calls(); J = [(n, i) for n in C for i in range(len(C[n][0]))]
    with mp.Pool(4) as pool: S = pool.map(make, J)
    room = hall(1.6); sheet = []; at = 0; table = {}
    for n, (P, beat, beats, want) in C.items():
        x = sum(s for m, i, s in S if m == n); w = sum(s * P[i].send for m, i, s in S if m == n); k = int(1.6 * SR); pad = np.zeros((k, 2)); x = np.vstack([x, pad]) + ring(np.vstack([w, pad]), room) * .8
        x = x.mean(1); x = shape(x, lambda f: hp(45, 2)(f) * bell(2800, 2., 1.)(f)); x *= 10 ** ((want - loud(np.stack([x, x], 1))) / 20); x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .22 * np.tanh((np.abs(x) - .7) / .22)), x)
        e = np.nonzero(np.abs(x) > .004)[0]; x = x[:e[-1] + 1]; f = min(len(x), int(.25 * SR)); x[-f:] *= np.linspace(1, 0, f) ** 1.5; lead = np.zeros(int(.12 * SR)); table[n] = (round(at / SR + .1, 2), round(len(x) / SR + .06, 2)); sheet += [lead, x, np.zeros(int(.1 * SR))]; at += len(lead) + len(x) + int(.1 * SR); print(n, f'길이{len(x) / SR:.2f} 봉우리{db(np.abs(x).max()):.1f}')
    y = np.concatenate(sheet); save(DST + '/calls.mp3', y, 32000, 80); print('sound.js의 CALLS:', table)
