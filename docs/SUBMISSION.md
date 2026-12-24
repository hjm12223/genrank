# 시연 영상과 제출

마감은 **2027년 1월 11일(월) 23:59**입니다. 마감 전까지 몇 번이든 다시 낼 수 있고, 고쳐서 낸 작품은 하루에 한 번 다시 심사합니다.

## 꼭 있어야 하는 것

하나라도 빠지면 예선을 통과하지 못합니다.

- [ ] **배포 주소**가 로그인 없이 열린다: https://genrank-rosy.vercel.app
- [ ] **GitHub 커밋 주소**가 열린다 (저장소는 공개 상태)
- [ ] **시연 영상**이 공개로 열린다
- [x] GenRank.com API를 쓴다
- [x] 화면에 “출처: GenRank.com”이 보인다

## 시연 영상 (약 39초)

영상은 `video/hangyeop-demo.mp4`입니다(git에는 넣지 않음). 화면이나 데이터가 바뀌면 다시 만듭니다.

```bash
npm run build && npx next start -p 3107        # 다른 터미널에서 켜 두기
node scripts/video/record.mjs video/work       # 실제 화면을 눌러 가며 촬영
python scripts/video/compose.py video/work     # 장면, 확대, 자막을 엮어 frames/ 만들기
python scripts/video/narrate.py video/work    # 나레이션 만들기 (환경 변수 GEMINI_API_KEY 필요)
python scripts/video/sound.py video/work         # 배경음악과 효과음 sound.wav 만들기
ffmpeg -framerate 30 -i video/work/frames/f_%05d.jpg -i video/work/sound.wav -af loudnorm=I=-14:TP=-1.5 -ar 48000 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart video/hangyeop-demo.mp4
ffmpeg -i video/hangyeop-demo.mp4 -vn video/work/final.wav
python scripts/video/subtitles.py video/work/final.wav video/hangyeop-demo.ko.srt video/work/voice.json   # 위스퍼로 확인한 자막 (먼저 pip install faster-whisper)
```

| 시간 | 화면 | 자막 |
|---|---|---|
| 0~4초 | 첫 화면 “이 화장품, 사도 될까요?” | 선크림, 하나 더 살까 고민된다면 |
| 4~8초 | 라운드랩 자작나무 수분 선크림 검색 | 사려는 제품을 고르고 |
| 8~10초 | 닥터지 그린 마일드 업 선 플러스 고르기 | 집에 있는 걸 알려 주면 |
| 10~15초 | “있는 것부터 쓰기” | 겹치는지 바로 답해 줘요 |
| 15~22초 | 꼽은 AI 수, AI가 한 말, GenRank.com 링크 확대 | 근거는 GenRank.com이 모은 AI 6곳의 답 |
| 22~28초 | ‘다 썼어요’를 누르면 “사도 돼요” | 다 쓰면 답도 바뀌어요 |
| 28~33초 | 내 고민을 맡은 제품 | 내 고민을 맡은 제품도 한눈에 |
| 33~39초 | 「한 겹」 로고, 주소 | 겹치는 화장품은 덜고, 한 겹만 |

- 새 주 데이터가 들어오면 판정과 숫자가 달라질 수 있습니다. 다시 찍기 전에 화면과 맞는지 확인합니다.
- YouTube에 올릴 때 `video/hangyeop-demo.ko.srt`를 한국어 자막으로 함께 올립니다.
- 나레이션은 Google Gemini 3.8 Flash TTS의 AI 음성(ko-kr-storyteller-4)입니다. 읽을 때마다 조금씩 달라서, 고른 음성을 `video/voice/`에 두었습니다. 다시 엮을 때는 이 폴더를 `video/work/voice/`로 복사하면 됩니다. 영상 마지막 화면과 YouTube 설명에 AI 음성이라고 적습니다. 대본은 `scripts/video/narrate.py`에 있습니다.
- 음악과 효과음은 `scripts/video/sound.py`가 계산으로 만든 소리라, 다른 사람의 음원을 쓰지 않습니다.
- 새 버전을 배포한 뒤 YouTube에 **공개**로 올립니다.

## 제출 순서

1. 확인하고 올리기

   ```bash
   npm test
   npm run typecheck
   npm run build
   npm run check-key    # 저장소와 빌드 결과에 API 키가 없는지 확인
   ```

2. 커밋하고 GitHub에 올립니다.
3. 배포된 사이트를 열어 새 화면이 나오는지 봅니다.
   - `/vanity`에서 제품을 누르면 확대되는지
   - `/sitemap.xml`의 주소가 `localhost`가 아니라 배포 주소인지
4. 영상을 찍어 올립니다.
5. README 맨 위 표에 배포 주소와 영상 주소를 적고 다시 커밋합니다.
6. 공모전 페이지에 배포 주소, **마지막 커밋 주소**, 영상 주소를 냅니다. 심사는 제출한 커밋만 봅니다.

## 제출 전에 직접 눌러 볼 것

자동으로 확인하지 못한 것들입니다.

- [ ] GenRank.com 링크 세 종류: [질문](https://www.genrank.com/ko-kr/q/sunscreens-ko), [분야](https://www.genrank.com/ko-kr/c/products-beauty-serum), 제품(상세 화면의 GenRank.com 링크)
- [ ] 실제 휴대폰에서 첫 화면, 3D 화장대, 달력에 넣기
- [ ] 글로우픽 이용약관이 정보 수집을 금지하는지 (금지하면 성분표를 뺍니다)

## 제출할 때 적을 것

공모전은 쓴 도구와 다른 사이트의 데이터를 밝히라고 안내합니다.

- **GenRank.com API**: 순위, 질문별 AI 답변
- **글로우픽**: 제품 7개의 전성분. 직접 찾아 넣었고 출처와 확인한 날짜를 화면에 표시
- **AI 도구**: 코드 작성에 Claude Code, 제품 사진에 Gemini. 영상 나레이션에 Gemini TTS. 직접 한 범위는 제출하는 분이 적어 주세요.
