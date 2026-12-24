"""효과음. 《가스등의 제국》이 그 자리에서 만들던 소리(대포, 머스킷, 짓기, 무너짐, 동전, 종)를 같은 재료로 다시 만들되,
휴대폰 스피커에서 들리게 가운데 음을 살리고 총과 포를 시대마다 나눈다. python3 fx.py"""
from kit import *
rng = np.random.default_rng(11)
u = lambda a, b: a + (b - a) * rng.random()
T = lambda d: np.arange(int(d * SR)) / SR
def put(dst, t, x, v=1.):
    a = int(t * SR); n = min(len(x), len(dst) - a)
    if n > 0: dst[a:a + n] += x[:n] * v
    return dst
def filt(x, fn): n = len(x); m = 1 << int(np.ceil(np.log2(n * 1.2 + 64))); return np.fft.irfft(np.fft.rfft(x, m) * fn(np.maximum(np.fft.rfftfreq(m, 1 / SR), 1.)), m)[:n]
BANDS = [90, 180, 360, 720, 1440, 2880, 5760, 11000]
one = lambda c: (lambda f: np.cos(np.clip(np.abs(np.log2(f / c)), 0, 1) * np.pi / 2))
def blast(d, amp, ms, att=.0006, wob=1.):
    """터지는 소리. 높은 소리일수록 빨리 죽는다. 띠마다 크기(데시벨)와 죽는 빠르기(밀리초)를 따로 정한다"""
    t = T(d); w = rng.standard_normal(len(t)); y = np.zeros(len(t))
    for c, a, m in zip(BANDS, amp, ms):
        b = filt(w, one(c)); y += b / b.std() * 10 ** ((a + rng.normal(0, 1.2 * wob)) / 20) * np.exp(-t / (m / 1000 * u(1 - .12 * wob, 1 + .12 * wob)))
    return y * (1 - np.exp(-t / att))
def thump(d, f0, f1, ms, v=1.):
    """배에 울리는 낮은 소리. 살짝 찌그러뜨려 배음을 만들면 작은 스피커에서도 느껴진다"""
    t = T(d); k = ms / 1000; f = f1 + (f0 - f1) * np.exp(-t / (k * .55)); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / k) * (1 - np.exp(-t / .0015)); return np.tanh(y * 2.6) * v
def sine(d, f, ms, v=1., to=None, glide=None, att=.003, hold=None):
    t = T(d); fr = np.full(len(t), float(f)) if to is None else f * (to / f) ** np.clip(t / (glide or d), 0, 1); e = np.exp(-np.maximum(0, t - (hold or 0)) / (ms / 1000)) * np.clip(t / att, 0, 1); return np.sin(2 * np.pi * np.cumsum(fr) / SR + u(0, 6.28)) * e * v
def hiss(d, lo, hi, ms, v=1., att=.002, hold=0):
    t = T(d); y = filt(rng.standard_normal(len(t)), lambda f: hp(lo, 2)(f) * lp(hi, 2)(f)); return y / y.std() * np.exp(-np.maximum(0, t - hold) / (ms / 1000)) * np.clip(t / att, 0, 1) * v
def metal(d, f, ms, v=1.):
    """두드린 쇠. 배수가 딱 떨어지지 않는 음을 겹친다"""
    return sum(sine(d, f * m, ms * k, v * a, att=.0012) for m, a, k in ((1, 1, 1), (1.48, .5, .7), (2.12, .34, .45), (3.03, .2, .3), (4.27, .1, .2)))
def echo(x, taps):
    """들판 건너에서 되돌아오는 소리. [몇 초 뒤, 데시벨, 몇 헤르츠 아래만]"""
    y = x.copy()
    for s, a, c in taps:
        n = int(.06 * SR); sm = rng.standard_normal(n) * np.exp(-np.arange(n) / (.016 * SR)); sm /= np.sqrt((sm ** 2).sum()); m = len(x) + n; z = np.fft.irfft(np.fft.rfft(filt(x, lp(c, 2)), m) * np.fft.rfft(sm, m), m)[:len(x)]; put(y, s, z, 10 ** (a / 20))
    return y
def air(x, send=.2, sec=.7):
    n = int(sec * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 7 / sec) * np.clip(np.arange(n) / (.012 * SR), 0, 1); ir = filt(ir, lambda f: lp(3000, 1)(f) * hp(200, 1)(f)); ir /= np.sqrt((ir ** 2).sum()); m = len(x) + n; return x + np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)] * send
def sat(x, k): p = np.abs(x).max(); return np.tanh(x / p * k) / np.tanh(k)
def gun(d, amp, ms, low, drive=2.2, taps=(), send=.16, att=.0006):
    y = blast(d, amp, ms, att); y /= np.abs(y).max(); w = u(.94, 1.06); f0, f1, k, v = low; y += thump(d, f0 * w, f1 * w, k, v); return air(echo(sat(y, drive), taps), send)

# ---------- 총과 포. 흑색 화약은 둔하고 길게, 뒷날의 총은 짧고 날카롭게 ----------
def musket(i): return gun(.95, [-5, -3, 0, 0, -2, -6, -10, -16], [80, 70, 58, 46, 36, 26, 16, 9], (150, 62, 46, .55), 2.6, ((.12, -17, 2400), (.26, -23, 1500)))
def smg(i): return gun(.34, [-14, -9, -4, -1, 0, -2, -6, -12], [26, 25, 23, 19, 15, 11, 7, 5], (210, 100, 14, .3), 2.4, ((.08, -22, 2600),))
def auto(i): return gun(.4, [-13, -9, -5, -2, 0, 0, -3, -8], [30, 28, 26, 22, 18, 13, 8, 5], (195, 92, 16, .35), 2.8, ((.1, -20, 3000), (.19, -26, 2000)))
def mg(i): return gun(.4, [-10, -7, -2, 1, 1, -2, -7, -13], [38, 36, 33, 28, 22, 14, 8, 5], (150, 72, 24, .42), 2.8, ((.1, -21, 2400),))
def crack(i): return gun(1.5, [-11, -8, -5, -2, 0, 0, -2, -6], [58, 54, 45, 36, 30, 23, 15, 9], (190, 82, 26, .4), 3., ((.17, -13, 3200), (.34, -17, 2200), (.55, -22, 1500), (.8, -28, 1000)), .22)
def flak(i): y = gun(.6, [-7, -4, -1, 1, 0, -4, -9, -14], [58, 54, 46, 38, 28, 17, 9, 5], (122, 54, 38, .5), 2.8, ((.14, -19, 2200),)); return put(y, .002, metal(.4, 930 * u(.97, 1.03), 60), .1)
def tank(i): return gun(1.35, [-3, -2, -1, 1, 0, -3, -7, -13], [170, 150, 122, 92, 66, 40, 23, 11], (105, 40, 85, .7), 3., ((.21, -15, 1900), (.44, -21, 1200)))
def cannon(i): return gun(1.7, [-2, -1, 0, 1, -1, -6, -13, -21], [260, 220, 180, 135, 92, 50, 24, 10], (84, 33, 125, .8), 2.8, ((.28, -15, 1300), (.58, -21, 800)), .2, .0012)
def siege(i): return gun(2.1, [-1, 0, 1, 0, -2, -8, -16, -25], [340, 290, 230, 170, 110, 54, 26, 10], (70, 28, 165, .9), 2.8, ((.34, -14, 1000), (.72, -20, 650)), .22, .002)
def boom(i):
    y = gun(1.7, [-3, -1, 0, 1, 0, -4, -9, -15], [300, 260, 215, 160, 110, 64, 32, 14], (92, 31, 130, .7), 3., ((.24, -17, 1200), (.5, -23, 800)), .2, .003)
    for j in range(12): c = u(500, 2400); put(y, u(.09, .75), hiss(.09, c * .7, c * 1.4, u(8, 26), att=.001), .055 * u(.4, 1))
    return y
def rocket(i):
    t = T(1.3); w = rng.standard_normal(len(t)); y = np.zeros(len(t))
    for c, a, on, m in zip(BANDS, [-12, -8, -4, 0, -1, -4, -8, -14], [5, 8, 14, 30, 60, 90, 110, 120], [120, 150, 190, 230, 240, 200, 130, 80]): b = filt(w, one(c)); k = np.clip(t / (on / 1000), 0, 1); y += b / b.std() * 10 ** (a / 20) * k * np.exp(-np.maximum(0, t - on / 1000) / (m / 1000))
    y /= np.abs(y).max(); return air(sat(y + thump(1.3, 150, 60, 50, .4), 2.), .2)
def sabre(i): y = hiss(.55, 1500, 4200, 28, .4, .03); return air(put(y, .045, metal(.5, u(1650, 2250), 95), .55), .2)

# ---------- 일하는 소리 ----------
def pick(i): f = u(1500, 2100); return air(metal(.32, f, 42, .5) + hiss(.32, 700, 2600, 7, .22, .0008) + thump(.32, 260, 130, 14, .35), .12)
def wood(v=1.): return (sine(.3, u(360, 420), 20, .7, att=.0008) + sine(.3, u(800, 900), 12, .4, att=.0008) + hiss(.3, 900, 3200, 6, .22, .0008) + thump(.3, 190, 92, 26, .5)) * v
def knock(i): return air(wood(), .14)
def build(i):
    y = np.zeros(int(1.3 * SR)); [put(y, j * .17 + u(0, .02), wood(), .9) for j in range(3)]; put(y, .53, hiss(.6, 150, 900, 120, .16, .02)); return air(y, .18)
def clank(i): y = np.zeros(int(.95 * SR)); put(y, 0, wood(), .6); put(y, .015, metal(.9, 740, 150), .5); put(y, .16, metal(.7, 555, 130), .4); return air(y, .2)
def steam(i): y = hiss(1.6, 1500, 9000, 260, .26, .06, .25); put(y, .12, metal(.8, 440, 130), .4); put(y, .42, metal(.8, 392, 120), .32); return air(y, .2)
def crumble(i):
    y = np.zeros(int(1.8 * SR)); put(y, 0, blast(1.2, [-2, 0, 0, -2, -5, -9, -15, -22], [210, 180, 150, 110, 70, 40, 20, 10], .004), .16); put(y, 0, thump(.8, 96, 40, 90), .5)
    for j in range(22): c = u(350, 1700); put(y, j * .045 + u(0, .05), hiss(.2, c * .7, c * 1.5, u(14, 42), att=.001), .22 * (1 - j / 26) * u(.5, 1.1))
    return air(sat(y, 1.8), .2)

# ---------- 답하는 소리와 알리는 소리. 음악과 같은 조라서 겹쳐 울려도 어긋나지 않는다 ----------
def tick(i): return sine(.12, 1500, 9, .5, att=.0008) + hiss(.12, 1800, 4000, 5, .16, .0008)
def snare(seq, d, v0=1.):
    p = Part('tap', 0, 0, 0, 0, True); [p.add(t, .1, 38, v) for t, v in seq]; x = play([p], 1., d + .3, 1, 'fxdrum').mean(1); return x[:int(d * SR)] / np.abs(x).max() * v0
def drum(i): return snare([(0, 74), (.11, 62), (.22, 108)], .62)
def back(i): return snare([(j * .072, 58 + j * 9) for j in range(6)], .85)
def no(i): t = np.zeros(int(.42 * SR)); put(t, 0, np.tanh(sine(.3, 494, 40, 1., 440, .1) * 2)); put(t, .115, np.tanh(sine(.3, 370, 55, 1., 311, .14) * 2)); return filt(t, lp(1800, 1))
def ding(i): return air(sine(1.1, 1174.7, 210, .6) + sine(1.1, 1174.7 * 2.76, 45, .14), .3)
def chime(i): y = np.zeros(int(2.1 * SR)); [(put(y, j * .11, sine(1.8, f, 330, .5)), put(y, j * .11, sine(.5, f * 3.01, 80, .1))) for j, f in enumerate((587.3, 880, 1174.7))]; return air(y, .4)
def coin(i):
    y = np.zeros(int(1.9 * SR)); [(put(y, j * .06 + u(0, .025), sine(.6, f, 85, .4)), put(y, j * .06, sine(.2, f * 2.76, 25, .1))) for j, f in enumerate((1760, 2349.3, 1760, 2793.8, 3520))]; put(y, .35, sine(1.4, 1174.7, 280, .4)); put(y, .35, sine(1.4, 880, 280, .3)); return air(y, .3)
def tolled(d, f, ms, v=1.): return sum(sine(d, f * m, ms * k, v * a, att=.0015) for m, a, k in ((.5, .5, 1), (1, .8, .8), (1.19, .4, .6), (1.5, .3, .5), (2, .42, .42), (2.76, .26, .3), (3.76, .14, .2)))
def alarm(i): y = np.zeros(int(2.6 * SR)); [(put(y, j * .2, tolled(1.4, 587.3, 260, .6)), put(y, j * .2, hiss(.05, 2200, 6000, 5, .2, .0005))) for j in range(6)]; return air(y, .25)
def toll(i): return air(tolled(3.2, 220 * 1.3348, 700) + hiss(3.2, 600, 2400, 9, .3, .0008), .3)
def pipe(i): y = np.zeros(int(.85 * SR)); [put(y, a, sum(sine(d + .12, f, 28, .5, att=.014, hold=d) for f in (2350, 2391)) + hiss(d + .12, 1800, 4200, 25, .07, .01, d)) for a, d in ((0, .12), (.2, .4))]; return air(y, .25)
def whistle(i):
    """장갑열차의 기적. 세 음이 함께 울리고 김 새는 소리가 섞인다"""
    y = np.zeros(int(3.1 * SR))
    for a, d in ((0, .38), (.58, 1.5)):
        t = T(d + .5); bend = 1 - .045 * np.exp(-t / .05) - .03 * np.clip((t - d) / .4, 0, 1); e = np.clip(t / .07, 0, 1) * np.exp(-np.maximum(0, t - d) / .09); z = np.zeros(len(t))
        for f in (440, 554.4, 659.3):
            for w in (.9965, 1.0035): ph = 2 * np.pi * np.cumsum(f * w * bend) / SR + u(0, 6); z += np.sin(ph) + .34 * np.sin(2 * ph) + .16 * np.sin(3 * ph)
        put(y, a, z / 6 * e * (1 + .06 * np.sin(2 * np.pi * 6.3 * t)), .5); put(y, a, hiss(d + .5, 900, 5200, 90, .09, .05, d))
    return air(y, .4)

# 이름: [벌 수, 다시 울리기까지 사이, 들리는 크기]. 크기는 음악(-21)을 0으로 놓고 맞춘 값이다
LIST = dict(musket=(5, .035, -21.5), smg=(5, .055, -25), auto=(5, .055, -24), mg=(5, .065, -23.5), crack=(3, .06, -20), flak=(4, .08, -22), tank=(3, .1, -18), cannon=(3, .1, -17.5), siege=(3, .1, -17), rocket=(3, .1, -20), boom=(4, .07, -18.5), sabre=(3, .09, -26),
    pick=(5, .26, -36), knock=(4, .16, -31), build=(1, .3, -23), clank=(2, .2, -25), steam=(1, 2, -26), crumble=(2, .3, -19), tick=(1, .05, -32), drum=(1, .12, -26), back=(1, .12, -26), no=(1, .25, -26), ding=(1, .8, -30), chime=(1, .8, -24), coin=(1, .5, -24), alarm=(1, 4, -21), toll=(1, 1, -21), pipe=(1, 2, -26), whistle=(1, 5, -22))
MARK, GAP = .1, .06
def level(y): z = np.concatenate([y, np.zeros(max(0, int(.45 * SR) - len(y)) + int(.12 * SR))]); return loud(np.stack([z, z], 1))
def peak400(y):
    """0.4초 창으로 잰 가장 큰 크기"""
    z = shape(np.concatenate([y, np.zeros(int(.4 * SR))]), lambda f: hp(60, 1)(f) * (1 + .58 * (f ** 2 / (f ** 2 + 1500 ** 2)))); b = int(.4 * SR); return -.691 + 10 * np.log10(max((z[i:i + b] ** 2).mean() * 2 for i in range(0, len(z) - b, 960)))
if __name__ == '__main__':
    sheet = np.zeros(int(MARK * SR)); sheet[0] = 0; mark = np.zeros(int(.05 * SR)); mark[:48] = .9 * np.sin(np.arange(48) / 48 * np.pi * 6); sheet = np.concatenate([np.zeros(int(.05 * SR)), mark]); rows = []; J = {}
    for name, (n, gap, want) in LIST.items():
        cut = [globals()[name](i) for i in range(n)]; ends = []
        for y in cut: e = np.abs(y); e = np.nonzero(e > e.max() * .006)[0][-1]; ends.append(e)
        L = min(max(ends) / SR + .02, len(cut[0]) / SR); L = round(float(np.ceil(L * 100)) / 100, 2); m = int(L * SR); out = []; lv = []
        for y in cut:
            z = np.zeros(m); z[:min(m, len(y))] = y[:m]; k = int(.02 * SR); z[-k:] *= np.linspace(1, 0, k); z *= .89 / np.abs(z).max(); out.append(z); lv.append(peak400(z))
        mean = float(np.mean(lv)); out = [z * 10 ** ((mean - l) / 20) for z, l in zip(out, lv)]; top = max(np.abs(z).max() for z in out)
        if top > .95: out = [z * .95 / top for z in out]; mean += db(.95 / top)
        at = len(sheet) / SR
        for z in out: sheet = np.concatenate([sheet, z, np.zeros(int(round(GAP * SR)))])
        v = 10 ** ((want - mean) / 20); a = out[0]; f = np.abs(np.fft.rfft(a)) ** 2; fr = np.fft.rfftfreq(len(a), 1 / SR); ph = peak400(shape(np.concatenate([a, np.zeros(9000)]), hp(450, 3))) - peak400(a)
        J[name] = [round(at, 3), L, n, round(float(v), 3), gap]; rows.append(f'{name:9s} 길이{L:.2f} 벌{n} 크기{v:.3f} 울릴 때{want} 봉우리{db(v * .9):.1f} | 휴대폰에서 줄어드는 만큼{ph:.1f}dB')
    save(DST + '/fx.mp3', sheet, 32000, 112); print('\n'.join(rows)); print('sound.js의 CUTS:', ', '.join(f'{k}: {v}' for k, v in J.items()))
