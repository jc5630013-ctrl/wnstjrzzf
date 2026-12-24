"""음악을 연주해 mp3로 내보낸다. python3 make.py [곡 ...], 곡은 era0~3(시대), fight0~1(싸울 때 얹는 북과 금관), lobby.
악기마다 따로 연주해 목표 크기로 맞춘 다음 섞는다. 두 바퀴를 연주해 둘째 바퀴만 써서, 끝의 여운이 처음으로 이어진다"""
import sys, multiprocessing as mp
from kit import *
import score, lobby
PAD = .25  # 되풀이할 때 압축이 덧붙이는 빈 소리를 피하려고 앞뒤로 더 넣는다. sound.js의 PAD와 같아야 한다

def piece(tag):
    if tag == 'lobby': P, H, beat, beats, secs = lobby.piece(); return P, None, 0, beat, beats, -20.
    n = int(tag[-1]); P, H = (score.era if tag.startswith('era') else score.fight)(n)
    return P, score.lay(H) if H else None, score.CLANG[n] if tag.startswith('era') else 0, score.BEAT, score.BEATS, -18.
def stem(a):
    tag, i = a; P, H, cl, beat, beats, want = piece(tag); p = P[i]; x = play([p], beat, beats, 2, f'{tag}{i}')[int(round(beat * beats * SR)):]
    np.save(f'{TMP}/{tag}-{i}.npy', x * 10 ** ((p.level - 20 - loud(x)) / 20))
def mix(tag):
    P, H, cl, beat, beats, want = piece(tag); dry = wet = 0
    for i, p in enumerate(P): x = np.load(f'{TMP}/{tag}-{i}.npy'); os.remove(f'{TMP}/{tag}-{i}.npy'); dry = dry + x; wet = wet + x * p.send
    if H is not None: H = H * 10 ** ((cl - 20 - loud(H)) / 20); dry = dry + H; wet = wet + H * .35
    x = shape(dry + ring(wet, hall()) * .8, lambda f: hp(38, 2)(f) * bell(300, -1.5, 1.)(f) * bell(2800, 2., 1.)(f))
    x = squeeze(x * 10 ** ((want - loud(x)) / 20), -18, 2.); x *= 10 ** ((want - loud(x)) / 20)
    if np.abs(x).max() > .89: x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .22 * np.tanh((np.abs(x) - .7) / .22)), x)
    if tag.startswith('fight'): x = x.mean(1)
    k = int(PAD * SR); save(f'{DST}/{tag}.mp3', np.concatenate([x[-k:], x, x[:k]]).astype(np.float32), 32000, 64 if x.ndim == 1 else 96)
    return f'{tag} {beat * beats:.1f}초'
if __name__ == '__main__':
    T = sys.argv[1:] or ['era0', 'era1', 'era2', 'era3', 'fight0', 'fight1', 'lobby']
    with mp.Pool(4) as pool: pool.map(stem, [(t, i) for t in T for i in range(len(piece(t)[0]))], chunksize=1); print(*pool.map(mix, T, chunksize=1), sep='\n')
