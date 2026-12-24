"""완성본의 나레이션을 위스퍼로 받아써서 유튜브용 자막(.srt)을 만듭니다.
글자는 대본을 쓰고, 위스퍼가 들은 말과 다르면 멈춥니다. 위스퍼는 말 앞의 빈 시간까지 잡을 때가 있어,
sound.py가 남긴 voice.json(나레이션을 넣은 시각)으로 시작과 끝을 바로잡습니다.
준비: pip install faster-whisper
사용: python scripts/video/subtitles.py <소리.wav> <자막.srt> <voice.json>"""
import difflib, json, sys, wave
import numpy as np
from faster_whisper import WhisperModel

# (화면에 보일 자막, 귀에 들리는 말)
CUES = [
    ('선크림, 하나 더 살까 고민되시죠?', ''),
    ('사려는 제품을 먼저 고르고,', ''),
    ('집에 있는 것도 알려 주세요.', ''),
    ('그럼 바로 답이 나와요.\n있는 것부터 쓰기!', ''),
    ('GenRank가 모은 답을 보면,', '젠랭크가 모은 답을 보면'),
    ('AI 여섯 곳 중 세 곳이\n두 제품을 함께 꼽았거든요.', 'AI 6곳 중 3곳이 두 제품을 함께 꼽았거든요'),
    ('다 쓰고 나면, 답도 바뀌어요.', ''),
    ('이제 사도 돼요!', ''),
    ('내 피부 고민을 맡은 제품도,\n한눈에 보이고요.', ''),
    ('겹치는 화장품은 덜고, 한 겹만.', ''),
]
plain = lambda s: ''.join(c for c in s if c.isalnum())
sys.stdout.reconfigure(encoding='utf-8')
with wave.open(sys.argv[1]) as w:
    sr = w.getframerate()
    x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, w.getnchannels()).mean(1) / 32768
n = round(len(x) * 16000 / sr)
x = (np.fft.irfft(np.fft.rfft(x)[:n // 2 + 1], n) * 16000 / sr).astype('float32')
words = [w for s in WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=6).transcribe(x, language='ko', word_timestamps=True)[0] for w in s.words]

# 들은 낱말을 순서대로 나눠 각 줄에 붙입니다
heard, i, cues = '', 0, []
for k, (show, say) in enumerate(CUES):
    want, best = plain(say or show), (0, i + 1)
    for j in range(i + 1, len(words) + 1):
        r = difflib.SequenceMatcher(None, want, plain(''.join(w.word for w in words[i:j]))).ratio()
        best = max(best, (r, j), key=lambda v: v[0])
    r, j = best
    print(f'{words[i].start:5.2f}~{words[j - 1].end:5.2f}초 일치 {r:.0%} 들은 말:{"".join(w.word for w in words[i:j])}')
    assert r > .85, f'대본과 다르게 들립니다: {show}'
    cues.append([words[i].start, words[j - 1].end, show])
    i = j
assert i == len(words), '대본에 없는 말이 들립니다'
known = json.load(open(sys.argv[3]))
for c in cues:
    for e in (0, 1):
        near = min((v[e] for v in known), key=lambda v: abs(v - c[e]))
        if abs(near - c[e]) < .9:
            c[e] = near
for a, b in zip(cues, cues[1:] + [[len(x) / 16000, 0, '']]):  # 읽을 시간을 조금 더 주되 다음 줄과 겹치지 않게
    a[1] = min(max(a[1] + .4, a[0] + 1.2), b[0] - .05)
ts = lambda s: f'{int(s // 3600):02}:{int(s // 60 % 60):02}:{int(s % 60):02},{round(s % 1 * 1000) % 1000:03}'
open(sys.argv[2], 'w', encoding='utf-8', newline='\n').write('\n'.join(f'{k + 1}\n{ts(a)} --> {ts(b)}\n{t}\n' for k, (a, b, t) in enumerate(cues)))
