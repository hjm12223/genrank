"""시연 영상의 배경음악과 효과음을 계산으로 만듭니다. 다른 사람의 음원이나 샘플은 쓰지 않습니다.
사용: python scripts/video/sound.py <작업 폴더>   (compose.py를 먼저 실행)   → <작업 폴더>/sound.wav
나레이션(narrate.py)이 있으면 함께 섞고, 말하는 동안 음악을 낮춥니다. 목소리는 둘째 인자로 고릅니다."""
import json, os, sys, wave
import numpy as np

ROOT, SR = sys.argv[1], 48000
line = json.load(open(f'{ROOT}/timeline.json'))
mark = {n: json.load(open(f'{ROOT}/raw/{n}.json'))['marks'] for n in ('check', 'map')}
TOTAL = line[-1]['at'] + line[-1]['dur']
N = round(TOTAL * SR)
rng = np.random.default_rng(7)


def at(src, t):
    """촬영한 시각을 영상 속 시각으로"""
    c = next(c for c in line if c['src'] == src and c['t0'] - .4 <= t <= c['t0'] + c['dur'])
    return max(c['at'], c['at'] + t - c['t0'])


music, fx = np.zeros((N, 2)), np.zeros((N, 2))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def put(bus, t, x, gain=1., pan=0.):
    i = round(t * SR)
    x = x[:max(0, N - i)]
    bus[i:i + len(x), 0] += x * gain * np.cos((pan + 1) * np.pi / 4)
    bus[i:i + len(x), 1] += x * gain * np.sin((pan + 1) * np.pi / 4)


def env(d, a=.004, k=3.):
    t = np.arange(round(d * SR)) / SR
    return t, np.minimum(t / a, 1) * np.exp(-k * t) * np.minimum((d - t) / .03, 1).clip(0, 1)


def keys(m, d=2.4, bright=1.):  # 부드러운 전자피아노
    t, e = env(d, .006, 1.7)
    f = hz(m)
    return e * (np.sin(2 * np.pi * f * t + bright * np.exp(-5 * t) * np.sin(2 * np.pi * f * t)) + .25 * np.exp(-7 * t) * np.sin(2 * np.pi * f * 4 * t))


def mallet(m, d=1.2):  # 유리구슬 같은 소리
    t, e = env(d, .002, 5.)
    f = hz(m)
    return e * (np.sin(2 * np.pi * f * t) + .35 * np.exp(-14 * t) * np.sin(2 * np.pi * f * 3.93 * t))


def bass(m, d):
    t, e = env(d, .012, 1.4)
    return e * np.tanh(1.4 * np.sin(2 * np.pi * hz(m) * t))


def kick():
    t, e = env(.3, .002, 13)
    return e * np.sin(2 * np.pi * (48 * t + 5.5 * (1 - np.exp(-28 * t))))


def noise(d, k, lo, hi, a=.002):
    t, e = env(d, a, k)
    f = np.fft.rfft(rng.standard_normal(len(t)))
    w = np.fft.rfftfreq(len(t), 1 / SR)
    x = np.fft.irfft(f * ((w > lo) & (w < hi)), len(t))
    return e * x / np.abs(x).max()


# 음악: 네 마디 뒤가 정확히 첫 판정이 나오는 순간이 되도록 빠르기를 정합니다
verdict = at('check', mark['check']['verdict'] + .15)
BAR = verdict / 4
B = BAR / 4
END = next(c['at'] for c in line if c['src'] == 'end')
CH = [(41, [57, 60, 64, 67]), (38, [57, 60, 65, 69]), (46, [58, 62, 65, 69]), (36, [58, 60, 64, 67])]  # Fmaj9, Dm7, Bbmaj7, C7
RIFF = [2, 3, 1, 2, 3, 1, 2, 0]
b = 0
while b * BAR < END - .2:
    root, ch = CH[b % 4]
    t0, full = b * BAR, b >= 4
    for i, m in enumerate(ch):
        put(music, t0 + i * .014, keys(m, BAR * 1.05), .10, -.3 + .2 * i)
    for i, k in enumerate(RIFF):  # 여덟 번의 가벼운 분산음
        t = t0 + i * B / 2 + (.03 if i % 2 else 0)
        if t < END - .1 and (full or i % 2 == 0):
            put(music, t, mallet(ch[k] + 12, .9), .075 if i % 2 == 0 else .05, .45 if i % 2 else -.35)
    if full:
        for i, (q, d) in enumerate([(0, 1.4), (1.5, .5), (2.5, 1.3)]):
            if t0 + q * B < END - .1:
                put(music, t0 + q * B, bass(root if i != 1 else root + 12, d * B), .15)
        for q in (0, 2, 2.75):
            if t0 + q * B < END - .1: put(music, t0 + q * B, kick(), .30)
        for q in (1, 3):
            if t0 + q * B < END - .1: put(music, t0 + q * B, noise(.12, 30, 1400, 7000), .07, .1)
        for i in range(8):
            if t0 + i * B / 2 < END - .1: put(music, t0 + i * B / 2 + (.03 if i % 2 else 0), noise(.05, 70, 7000, 15000), .022 + .014 * (i % 2), .3)
    b += 1
for i, m in enumerate([41, 53, 60, 64, 67, 72]):  # 마지막 화면에서 한 번 길게
    put(music, END + .3 + i * .05, keys(m, 5.2, .7), .13, -.4 + .16 * i)

# 효과음
click = lambda t: (put(fx, t, noise(.03, 160, 1800, 9000), .20), put(fx, t, mallet(84, .09), .07))
click(next(c['at'] for c in line if c['src'] == 'check') - .28)  # 화장대 열기
p = mark['check']['picked']
click(at('check', p - 2.62))
for k in (2.47, 2.27, 2.08, 1.88):  # 자, 작, 나, 무
    put(fx, at('check', p - k), noise(.035, 120, 900, 5000), .13, rng.uniform(-.2, .2))
click(at('check', p))
click(verdict - .12)
for i, m in enumerate([72, 69]):  # 있는 것부터 쓰기: 차분하게 내려오는 두 음
    put(fx, verdict + .12 + i * .16, mallet(m, 1.5), .24)
z = next(c['at'] for c in line if c['src'] == 'still')
for t, g in ((z, .05), (z + 3.8, .035)):  # 확대와 이동
    put(fx, t, noise(.85, 2.2, 250, 1600, .4), g)
f = at('check', mark['check']['finish'])
click(f)
for i, m in enumerate([69, 72, 77]):  # 사도 돼요: 올라가는 세 음
    put(fx, f + .22 + i * .12, mallet(m, 1.5), .22)
g = at('map', mark['map']['glow'])
click(g)
for i, m in enumerate([76, 79, 84, 88]):
    put(fx, g + .15 + i * .07, mallet(m, 1.1), .09, -.3 + .2 * i)
for i, m in enumerate([65, 72]):  # 로고의 두 겹이 만나는 소리
    put(fx, END + .3 + i * .22, mallet(m, 1.6), .16, -.3 + .6 * i)


def reverb(x, d=1.5, mix=.2):
    t = np.arange(round(d * SR)) / SR
    out = x.copy()
    for ch in (0, 1):
        ir = rng.standard_normal(len(t)) * np.exp(-4.5 * t)
        n = N + len(ir)
        w = np.fft.rfftfreq(n, 1 / SR)
        wet = np.fft.irfft(np.fft.rfft(x[:, ch], n) * np.fft.rfft(ir / np.sqrt((ir ** 2).sum()), n) * ((w > 200) / (1 + (w / 4500) ** 2)), n)[:N]
        out[:, ch] += mix * wet
    return out


# 판정이 나올 때는 음악을 살짝 낮춥니다
t = np.arange(N) / SR
duck = np.ones(N)
for c in (verdict + .1, f + .2):
    duck -= .35 * np.where(t < c, np.exp(-((t - c) / .08) ** 2), np.exp(-((t - c) / .8) ** 2))

# 나레이션
VOICE = f"{ROOT}/voice/{sys.argv[2] if len(sys.argv) > 2 else 'ko-kr-storyteller-4'}"
voice, talk = np.zeros((N, 2)), np.zeros(N)
if os.path.isdir(VOICE):
    from narrate import LINES
    ck = [c for c in line if c['src'] == 'check']
    cue = {'landing': 0, 'search': ck[0]['at'], 'own': ck[1]['at'], 'verdict': verdict, 'proof': ck[3]['at'], 'back': ck[4]['at'], 'buy': f, 'map': next(c['at'] for c in line if c['src'] == 'map'), 'end': END}
    clips = []
    for i, (k, d, text) in enumerate(LINES):
        with wave.open(f'{VOICE}/{i}.wav') as w:
            sr, x = w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
        loud = np.where(np.abs(x) > .012)[0]
        x = x[max(0, loud[0] - sr // 40):loud[-1] + sr // 12]
        m = round(len(x) * SR / sr)  # 48kHz로 바꾸기
        x = np.interp(np.arange(m) * sr / SR, np.arange(len(x)), x)
        x *= .11 / np.sqrt((x[np.abs(x) > .02] ** 2).mean())
        clips.append((cue[k] + d, cue[k] + d + m / SR, x, text))
    for i, (a, z, x, text) in enumerate(clips):
        nxt = clips[i + 1][0] if i + 1 < len(clips) else TOTAL - .8
        print(f'{a:5.2f}~{z:5.2f}초 (다음까지 {nxt - z:.2f}초) {text}')
        assert z <= nxt, '말이 다음 줄과 겹칩니다. 대본을 줄이세요'
        put(voice, a, x, 1.414)
        talk = np.maximum(talk, np.clip(np.minimum((t - a + .2) / .2, (z + .35 - t) / .35), 0, 1))
    json.dump([(a, z) for a, z, _, _ in clips], open(f'{ROOT}/voice.json', 'w'))  # subtitles.py가 자막 시각을 맞출 때 씁니다
bed = duck * (1 - .62 * talk)
mix = reverb(music) * bed[:, None] + reverb(fx, mix=.15) * (1.15 - .4 * talk)[:, None] + voice
if talk.any():
    db = lambda x: 20 * np.log10(np.sqrt((x[talk > .99] ** 2).mean()))
    print('말하는 동안: 목소리 %.1fdB, 음악 %.1fdB' % (db(voice), db(reverb(music) * bed[:, None])))
mix *= (np.minimum(t / .4, 1) * np.clip((TOTAL - t) / 1.6, 0, 1))[:, None]
mix *= .7 / np.abs(mix).max()
with wave.open(f'{ROOT}/sound.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
rms = lambda a, z: 20 * np.log10(np.sqrt((mix[round(a * SR):round(z * SR)] ** 2).mean()))
sys.stdout.reconfigure(encoding='utf-8')
print(f'{TOTAL:.2f}초, {240 / BAR:.0f}BPM, 판정 {verdict:.2f}초, 다 썼어요 {f:.2f}초, 고민 {g:.2f}초, 마지막 {END:.2f}초')
print('크기(dB) 도입 %.1f / 판정 뒤 %.1f / 마지막 %.1f' % (rms(2, 9), rms(12, 30), rms(END + .5, END + 3)))
