"""악보를 미디로 적고 fluidsynth로 연주해 섞는 도구"""
import numpy as np, struct, subprocess, os, tempfile
SR = 48000
SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'  # apt install fluidsynth fluid-soundfont-gm ffmpeg
TMP = tempfile.mkdtemp(prefix='rts-music-')
DST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

def vlq(n):
    out = [n & 127]
    while n > 127:
        n >>= 7; out.append((n & 127) | 128)
    return bytes(reversed(out))

class Part:
    """한 악기. level은 가락을 0으로 본 크기(데시벨), pan은 -1 왼쪽 ~ 1 오른쪽, send는 울림으로 보내는 몫. notes는 (박, 길이, 음, 세기)"""
    def __init__(s, name, program, level=0., pan=0., send=.25, drum=False):
        s.name, s.program, s.level, s.pan, s.send, s.drum = name, program, level, pan, send, drum
        s.notes, s.swells, s.lead = [], [], False
    def add(s, t, d, p, v): s.notes.append((t, d, p, v)); return s
    def line(s, t, seq, v=90, legato=.94, up=0, accent=8):
        """seq는 (음 또는 None, 길이). 첫 박과 셋째 박을 조금 세게 친다"""
        s.lead = True
        for p, d in seq:
            if p is not None:
                on = (t % 4) in (0, 2)
                s.add(t, d * legato, p + up, v + (accent if on else 0))
            t += d
        return t
    def swell(s, t0, t1, a, b): s.swells.append((t0, t1, a, b)); return s

TPB = 480
def midi(parts, beat, beats, passes):
    ev = []; chans = [c for c in range(16) if c != 9]; k = 0
    for p in parts:
        ch = 9 if p.drum else chans[k]
        if not p.drum: k += 1
        cc7 = 112
        ev += [(0, 0, bytes([0xC0 | ch, p.program])), (0, 1, bytes([0xB0 | ch, 7, cc7])), (0, 1, bytes([0xB0 | ch, 10, round(64 + 63 * p.pan)])), (0, 1, bytes([0xB0 | ch, 11, 110])), (0, 1, bytes([0xB0 | ch, 91, 0])), (0, 1, bytes([0xB0 | ch, 93, 0]))]
        rng = np.random.default_rng(sum(map(ord, p.name)))
        body = [(t + (rng.normal(0, .006) if not p.drum else rng.normal(0, .003)) / beat, d, n, max(1, min(127, int(v + rng.normal(0, 3))))) for t, d, n, v in p.notes]
        for q in range(passes):
            o = q * beats
            for t, d, n, v in body:
                a = max(0, round((t + o) * TPB)); b = max(a + 10, round((t + d + o) * TPB))
                ev += [(a, 3, bytes([0x90 | ch, n, v])), (b, 2, bytes([0x80 | ch, n, 0]))]
            for t0, t1, a, b in p.swells:
                steps = max(2, int((t1 - t0) * 8))
                for i in range(steps + 1):
                    u = i / steps; ev.append((round((t0 + (t1 - t0) * u + o) * TPB), 1, bytes([0xB0 | ch, 11, round(110 * (a + (b - a) * u))])))
    ev.sort(key=lambda e: (e[0], e[1]))
    trk = bytearray(b'\x00\xff\x51\x03' + struct.pack('>I', round(beat * 1e6))[1:]); last = 0
    for t, _, b in ev: trk += vlq(t - last) + b; last = t
    end = round(beats * passes * TPB) + TPB * 8
    trk += vlq(max(0, end - last)) + b'\xff\x2f\x00'
    return b'MThd' + struct.pack('>IHHH', 6, 0, 1, TPB) + b'MTrk' + struct.pack('>I', len(trk)) + bytes(trk)

def play(parts, beat, beats, passes, tag):
    """미디를 연주해 (표본, 2) 배열로 돌려준다"""
    if not parts: return np.zeros((int(beat * beats * passes * SR), 2), np.float32)
    base = f'{TMP}/{tag}'
    open(base + '.mid', 'wb').write(midi(parts, beat, beats, passes))
    subprocess.run(['fluidsynth', '-ni', '-g', '0.6', '-R', '0', '-C', '0', '-r', str(SR), '-z', '64', '-o', 'synth.polyphony=512', '-T', 'raw', '-O', 'float', '-F', base + '.raw', SF, base + '.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    x = np.fromfile(base + '.raw', dtype=np.float32).reshape(-1, 2)
    os.remove(base + '.raw'); os.remove(base + '.mid')
    n = int(round(beat * beats * passes * SR))
    if len(x) < n: x = np.vstack([x, np.zeros((n - len(x), 2), np.float32)])
    return x[:n].astype(np.float32)

# ---------- 거르기와 울림. 되풀이되는 곡이라 한 바퀴를 원으로 보고 푸리에로 한 번에 거른다 ----------
def shape(x, fn):
    n = len(x); f = np.fft.rfftfreq(n, 1 / SR); h = fn(np.maximum(f, 1e-3))
    return np.fft.irfft(np.fft.rfft(x, axis=0) * (h[:, None] if x.ndim > 1 else h), n, axis=0).astype(np.float32)
hp = lambda fc, o=2: (lambda f: 1 / np.sqrt(1 + (fc / f) ** (2 * o)))
lp = lambda fc, o=2: (lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * o)))
def bell(fc, db, q=1.): return lambda f: 10 ** (db / 20 * np.exp(-(np.log2(f / fc) * q) ** 2 * 1.4))
def hall(sec=1.9, dark=3600, seed=5, pre=.018):
    """벽돌 공장 안에서 치는 것처럼 짧고 어두운 울림"""
    n = int(SR * sec); rng = np.random.default_rng(seed); t = np.arange(n) / SR; ir = np.zeros((n + int(pre * SR), 2))
    for c in (0, 1):
        z = rng.normal(0, 1, n) * np.exp(-t * 6.2 / sec); z[:int(.004 * SR)] *= np.linspace(0, 1, int(.004 * SR))
        late = np.fft.irfft(np.fft.rfft(z) * lp(dark, 1)(np.maximum(np.fft.rfftfreq(n, 1 / SR), 1)), n)
        for d, a in ((.011, .6), (.019, .5), (.029, .42), (.041, .33)): late[int(SR * (d + c * .0023))] += a * 3
        ir[int(pre * SR):, c] = late
    return ir / np.sqrt((ir ** 2).sum(0)).mean()
def ring(x, ir):
    """원형 합성곱. 끝의 여운이 처음으로 이어진다"""
    n = len(x); h = np.zeros((n, 2)); h[:len(ir)] = ir
    return np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(h, axis=0), n, axis=0).astype(np.float32)
def squeeze(x, thr=-20., ratio=2.5, att=.012, rel=.16):
    """큰 소리를 눌러 휴대폰 스피커에서도 작은 소리가 들리게 한다. 두 바퀴 돌려 이음매를 맞춘다"""
    step = 64; m = np.abs(x).max(1); m = m[:len(m) // step * step].reshape(-1, step).max(1); lv = 20 * np.log10(np.maximum(m, 1e-6)); over = np.maximum(0, lv - thr) * (1 - 1 / ratio)
    ka, kr = np.exp(-step / SR / att), np.exp(-step / SR / rel); g = np.zeros(len(over)); s = 0.
    for _ in (0, 1):
        for i, o in enumerate(over): k = ka if o > s else kr; s = o + (s - o) * k; g[i] = s
    g = 10 ** (-np.interp(np.arange(len(x)) / step, np.arange(len(g)) + .5, g) / 20)
    return (x * g[:, None]).astype(np.float32)
db = lambda v: 20 * np.log10(max(1e-9, float(v)))
def loud(x):
    """귀에 들리는 크기(LUFS 비슷하게). 낮은 소리는 덜 친다"""
    y = shape(x, lambda f: hp(60, 1)(f) * (1 + .58 * (f ** 2 / (f ** 2 + 1500 ** 2)))); b = int(.4 * SR); p = [(y[i:i + b] ** 2).mean(0).sum() for i in range(0, len(y) - b, b // 4)]
    p = np.array(p); L = -.691 + 10 * np.log10(np.maximum(p, 1e-12)); ok = L > -70; r = -.691 + 10 * np.log10(p[ok].mean()) - 10 if ok.any() else 0
    return -.691 + 10 * np.log10(p[L > r].mean()) if ok.any() else -99.
def save(path, x, rate=32000, kbps=96):
    raw = path + '.raw'; np.clip(x, -1, 1).astype(np.float32).tofile(raw); ch = 1 if x.ndim == 1 else x.shape[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', raw, '-ar', str(rate), '-af', 'aresample=resampler=swr:filter_size=64', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', path], check=True); os.remove(raw)
