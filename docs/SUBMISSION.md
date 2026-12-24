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

## 제출 칸 ‘설명’ (2026-12-25, 2,000자 이내)

```text
한 겹은 화장품을 사기 직전에, 이미 가진 것과 겹치는지 확인하는 웹앱입니다. 살 제품과 가진 제품을 고르면 '있는 것부터 쓰기', '사도 돼요', '아직 비교할 수 없어요' 중 하나로 답합니다. 겹치면 다 쓸 무렵에 맞춰 다시 볼 날을 정하고, 그날 새 측정으로 다시 답합니다. 가입은 필요 없습니다.

■ AI 말대로 샀더라면
같은 AI에게 같은 질문을 8주 동안 물었을 때, 맨 먼저 꼽은 제품을 매번 샀다면 몇 개가 쌓일까요? GPT-6 Luna의 '지성 피부에 좋은 수분 젤 크림'은 5통, 같은 AI의 건성 수분크림은 1통이었습니다. AI와 질문 105가지 중 78가지에서 3개 이상 쌓였습니다. 실제 구매가 아니라 가정이고, 이미 산 제품은 다시 세지 않았습니다. 쌓인 것 중 집에 있는 것을 누르면 이번 주 답을 살지 그 자리에서 판정합니다.

■ 데이터에서 찾은 것
같은 질문 28개의 8주 기록을 이어 보니, AI 1곳만 추천한 제품은 다음 주에 37%만 남았습니다(3,575번 중 1,313번). 3곳 이상이 추천하면 97%가 남았습니다(208번 중 202번). 그래서 2곳 이상이 꼽은 제품끼리만 겹친다고 분명히 말하고, 두 제품이 최근 8번 중 몇 번 함께 꼽혔는지 보여 줍니다.

■ GenRank API를 쓴 곳 (한국어, 호출 코드: lib/genrank-api.ts)
1. GET /questions/results: 질문 28개의 이번 주 AI 답변. 두 제품을 함께 꼽은 AI 수로 판정하고, 답변 문장을 근거로 보여 줍니다.
2. GET /questions/{질문}/results?week=: 지난 7주의 답변. 샀더라면, 남은 비율, '최근 8번 중 N번' 기록
3. GET /categories/{분야}/rankings: 8개 분야의 순위와 순위 변화
4. GET /runs: 측정이 끝난 최신 주 찾기
받은 데이터는 data/에 저장하고 화면은 이 파일만 읽습니다. 근거마다 GenRank.com 링크와 측정 주를 붙였습니다.

■ 써 보는 순서
0. https://genrank-rosy.vercel.app 첫 화면의 쌓인 크림 중 하나를 누르면 판정이 열립니다. AI와 질문도 바꿔 보세요.
1. 아래 입력칸에서 '자작나무'를 검색해 '라운드랩 자작나무 수분 선크림'을 고릅니다.
2. 가진 선크림으로 '닥터지 그린 마일드 업 선 플러스'를 고르면 '있는 것부터 쓰기'가 나옵니다.
3. '미루고 다시 볼 날 정하기'에서 '한두 달 전', '절반쯤'을 고르고 저장합니다. 달력에도 넣을 수 있습니다.
4. 새로고침하면 미뤄 둔 제품이 맨 위에 있습니다.
5. 다시 눌러 닥터지의 '다 썼어요'를 누르면 답이 '사도 돼요'로 바뀝니다.

■ 실행 방법 (Node.js 20.9 이상)
npm install
npm run dev → http://localhost:3000
데이터가 저장소에 있어 API 키 없이 실행됩니다. 새로 받을 때만 .env.local에 GENRANK_API_KEY를 넣고 npm run sync를 실행합니다.

■ 한계
성분과 사용감은 비교하지 않습니다. 남은 비율은 제품의 품질이 아닙니다. GenRank의 공식 추천이 아니라 이 서비스가 정한 규칙의 결과입니다.
```

> 지금 올린 시연 영상에는 ‘미루고 다시 볼 날 정하기’가 나오지 않습니다. 판정 장면 뒤에 그 장면을 넣어 다시 찍어야 합니다.
