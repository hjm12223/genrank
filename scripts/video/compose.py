"""찍은 화면을 30fps 1920x1080 프레임으로 엮습니다. 위 960px는 앱, 아래 120px는 자막 띠입니다.
사용: python scripts/video/compose.py <작업 폴더>   → <작업 폴더>/frames/f_00000.jpg ..."""
import bisect, glob, json, os, shutil, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

FPS = 30
ROOT = sys.argv[1]
RAW = f'{ROOT}/raw'


def ease(k):
    k = min(1, max(0, k))
    return 4 * k ** 3 if k < .5 else 1 - (2 - 2 * k) ** 3 / 2


def plan():
    """장면마다 (자막 번호, 원본, 시작, 길이). 원본이 still이면 근거 화면을 확대합니다."""
    m = {n: json.load(open(f'{RAW}/{n}.json')) for n in ('landing', 'check', 'map', 'end')}
    c, l, g = m['check']['marks'], m['landing']['marks'], m['map']['marks']
    cuts = [
        (0, 'landing', l['open'] + .3, m['landing']['t'][-1] - l['open'] - .35),
        (1, 'check', c['begin'], c['picked'] + .35 - c['begin']),
        (2, 'check', c['picked'] + .35, c['verdict'] - c['picked'] - .2),
        (3, 'check', c['verdict'] + .15, c['evidence'] - c['verdict'] - .15),
        (4, 'check', c['evidence'], c['scrolled'] - c['evidence'] + .1),
        (4, 'still', 0, 6.4),
        (5, 'check', c['back'], c['finish'] + 3.5 - c['back']),
        (6, 'map', g['begin'], g['glow'] + 3.8 - g['begin']),
        (None, 'end', m['end']['marks']['begin'], 6.0),
    ]
    jobs, line = [], []
    for cap, src, t0, dur in cuts:
        line.append({'src': src, 't0': t0, 'at': len(jobs) / FPS, 'dur': dur})
        files = sorted(glob.glob(f'{RAW}/{src}/*.jpg')) if src != 'still' else None
        print(f"{len(jobs) / FPS:5.1f}초  {src:8} {dur:.1f}초  자막 {cap}")
        for i in range(round(dur * FPS)):
            t = i / FPS
            f = t if files is None else files[max(0, bisect.bisect_right(m[src]['t'], t0 + t) - 1)]
            jobs.append((len(jobs), cap, src, f))
    json.dump(line, open(f'{ROOT}/timeline.json', 'w'))  # sound.py가 효과음 시각을 맞출 때 씁니다
    return jobs, c['evidenceRect'], c['linkRect']


def zoom(t, ev, link):
    """근거 위쪽(질문과 AI 수)으로 다가간 뒤 GenRank.com 링크까지 내려갑니다. 돌려주는 값은 1920x960 기준 자를 곳."""
    w = 1180
    h = w / 2
    x = ev[0] + ev[2] / 2 - w / 2
    a = (0, 0, 1920)
    b = (min(x, 1920 - w), max(0, ev[1] - 40), w)
    d = (b[0], min(960 - h, link[1] + link[3] + 50 - h), w)
    p, q, k = (a, b, ease(t / .8)) if t < 3.8 else (b, d, ease((t - 3.8) / .8))
    return [u + (v - u) * k for u, v in zip(p, q)]


def draw(job):
    n, cap, src, f, ev, link = job
    out = Image.new('RGB', (1920, 1080), 'white')
    if src == 'still':
        im = still()
        s = im.width / 1920
        x, y, w = zoom(f, ev, link)
        out.paste(im.resize((1920, 960), Image.LANCZOS, box=(x * s, y * s, (x + w) * s, (y + w / 2) * s)), (0, 0))
    else:
        im = Image.open(f).convert('RGB')
        assert im.size == (1920, 960), (f, im.size)
        out.paste(im, (0, 60 if src == 'end' else 0))
    if cap is not None:
        out.paste(band(cap), (0, 960))
    out.save(f'{ROOT}/frames/f_{n:05d}.jpg', quality=95, subsampling=0)


_c = {}


def still():
    if 's' not in _c:
        _c['s'] = Image.open(f'{RAW}/evidence.png').convert('RGB')
    return _c['s']


def band(i):
    if i not in _c:
        _c[i] = Image.open(f'{RAW}/captions.png').convert('RGB').resize((1920, 960)).crop((0, 120 * i, 1920, 120 * i + 120))
    return _c[i]


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    shutil.rmtree(f'{ROOT}/frames', ignore_errors=True)
    os.makedirs(f'{ROOT}/frames')
    jobs, ev, link = plan()
    with ProcessPoolExecutor(6) as ex:
        list(ex.map(draw, [(*j, ev, link) for j in jobs], chunksize=16))
    print(f'모두 {len(jobs)}장, {len(jobs) / FPS:.1f}초')
