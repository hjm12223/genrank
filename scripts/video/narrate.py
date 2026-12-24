"""나레이션을 Gemini TTS로 만듭니다. 대본 전체를 한 번에 읽혀 억양을 잇고, 긴 쉼에서 문장별로 자릅니다.
키는 환경 변수 GEMINI_API_KEY에서만 읽습니다. 한 번에 1센트가 안 듭니다.
사용: python scripts/video/narrate.py <작업 폴더> [목소리]   → <작업 폴더>/voice/<목소리>/all.wav, 0.wav ...
목소리 목록: GET https://generativelanguage.googleapis.com/v1beta/voices?language_code=ko-KR"""
import base64, json, os, sys, urllib.error, urllib.request, wave
import numpy as np

MODEL = 'gemini-3.8-flash-tts'
VOICE = 'ko-kr-storyteller-4'  # 서울말, 20대 후반, 따뜻한 말투
# (시작 기준, 기준에서 몇 초 뒤, 대본). 기준은 sound.py의 cue
LINES = [
    ('landing', .3, '선크림, 하나 더 살까 고민되시죠?'),
    ('search', .2, '사려는 제품을 먼저 고르고,'),
    ('own', .15, '집에 있는 것도 알려 주세요.'),
    ('verdict', .6, '그럼 바로 답이 나와요. 있는 것부터 쓰기!'),
    ('proof', .25, '젠랭크가 모은 답을 보면, AI 여섯 곳 중 세 곳이 두 제품을 함께 꼽았거든요.'),
    ('back', .1, '다 쓰고 나면, 답도 바뀌어요.'),
    ('buy', .95, '이제 사도 돼요!'),
    ('map', .2, '내 피부 고민을 맡은 제품도, 한눈에 보이고요.'),
    ('end', .9, '겹치는 화장품은 덜고, 한 겹만.'),
]


def speak(voice, style=''):
    note = [{'type': 'speech_metadata', 'style': style}] if style else []
    text = ' <long pause> '.join(t for _, _, t in LINES)
    body = {'model': MODEL, 'input': [{'type': 'user_input', 'content': [{'type': 'text', 'text': text, **({'annotations': note} if note else {})}]}],
            'response_format': {'type': 'audio'}, 'generation_config': {'speech_config': [{'voice': voice}]}}
    req = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/interactions', json.dumps(body).encode(),
                                 {'x-goog-api-key': os.environ['GEMINI_API_KEY'], 'Content-Type': 'application/json'})
    try:
        r = json.load(urllib.request.urlopen(req, timeout=90))
    except urllib.error.HTTPError as e:
        raise SystemExit(f'{voice}: {e.code} {e.read().decode()[:400]}')
    return base64.b64decode([c for s in r['steps'] if s['type'] == 'model_output' for c in s['content'] if c['type'] == 'audio'][-1]['data'])


def split(path):
    """쉼 가운데 문장 경계를 고릅니다. 쉼이 길고, 대본 글자 수로 어림한 위치에 가까울수록 좋습니다."""
    with wave.open(path) as w:
        sr, x = w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), '<i2')
    h = sr // 100
    e = np.sqrt((x[:len(x) // h * h].reshape(-1, h).astype(float) ** 2).mean(1))
    loud = np.where(e > max(60, e.max() * .02))[0]
    # (쉼 앞까지 말한 시간, 쉼 길이, 시작, 끝)
    gaps = [(k + 1, b - a, a, b) for k, (a, b) in enumerate(zip(loud, loud[1:])) if b - a >= 10]
    n = np.cumsum([sum(c.isalnum() for c in t) for _, _, t in LINES])
    best = {-1: (0, [])}
    for want in n[:-1] / n[-1] * len(loud):
        best = {k: min(((c + abs(g[0] - want) / 100 - 1.5 * min(g[1], 80) / 100, p + [g]) for q, (c, p) in best.items() if q < k), key=lambda v: v[0])
                for k, g in enumerate(gaps) if any(q < k for q in best)}
    cut = min(best.values(), key=lambda v: v[0])[1]
    edges = [loud[0]] + [v for g in cut for v in g[2:]] + [loud[-1]]
    print(f'{os.path.basename(os.path.dirname(path))}: 전체 {len(x) / sr:.1f}초, 문장 길이', ' '.join(f'{(b - a) / 100:.1f}' for a, b in zip(edges[::2], edges[1::2])))
    for i in range(len(LINES)):
        part = x[max(0, edges[2 * i] * h - sr // 25):(edges[2 * i + 1] + 1) * h + sr // 12]
        with wave.open(os.path.join(os.path.dirname(path), f'{i}.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(part.tobytes())


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    v = sys.argv[2] if len(sys.argv) > 2 else VOICE
    out = f'{sys.argv[1]}/voice/{v}'
    os.makedirs(out, exist_ok=True)
    open(f'{out}/all.wav', 'wb').write(speak(v, sys.argv[3] if len(sys.argv) > 3 else ''))
    split(f'{out}/all.wav')
