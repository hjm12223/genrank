# 내 화장대

**올리브영에 가기 전날 밤, "건성인데 세럼 뭐 사지?"를 검색창 대신 화장대에 묻는 웹앱입니다.**

피부 타입과 고민을 고르면, GenRank.com이 매주 AI 6곳(GPT-6 Luna, Claude Haiku 5.5, Gemini 3.5 Flash-Lite, Google AI 개요, 네이버 AI 답변 2종)에 물어 모은 화장품 답변 가운데 내 조건에 맞는 질문만 골라 다시 읽어 줍니다. 클렌징부터 립까지 8종을 **맞춤, 핫한, 새로 뜬, 가성비**로 나눠 보여 주고, 마음에 드는 제품은 3D 화장대 위에 담아 두었다가 매장이나 쇼핑 검색에서 꺼내 봅니다.

| 제출 항목 | 주소 |
|---|---|
| 배포 주소 | (배포 후 적기) |
| GitHub 커밋 | (첫 커밋 후 적기) |
| 시연 영상 | (공개 후 적기) |

![첫 화면: 3D 화장대와 사진으로 만든 3D 제품](docs/screens/landing-hero.png)

| 화장대와 추천 | 탭 네 개 예시 | 이번 주 발견 |
|---|---|---|
| ![화장대](docs/screens/vanity-3d.png) | ![탭 예시](docs/screens/landing-tabs.png) | ![발견](docs/screens/landing-found.png) |

---

## 1. 누가, 언제 여는가

- **누가**: 피부 타입은 알지만 제품이 너무 많아 고르기 어려운 20~30대. 리뷰를 오래 읽을 시간은 없고, "AI는 뭘 추천하지?"가 궁금한 사람.
- **언제**: 화장품을 사기 전날 밤, 또는 매장에 들어가기 직전. 전날 밤 담아 둔 제품을 휴대폰으로 꺼내 보고, '쇼핑 검색'으로 바로 넘어갑니다.
- **다시 오는 이유**: GenRank 측정은 매주 일요일에 새로 시작합니다. 매주 '핫한'과 '새로 뜬' 제품이 바뀌고, 담아 둔 제품의 순위 변화는 비교 화면에서 확인합니다.

첫 화면(`/`)의 첫 줄은 "AI 6곳이 꼽은 화장품, 내 피부로 다시 골라요"입니다. 피부 타입 버튼(건성, 지성, 민감성)을 누르면 그 값을 골라 둔 채 화장대(`/vanity`)가 열려서, 설명을 읽지 않아도 바로 쓸 수 있습니다.

## 2. 이 서비스에서만 볼 수 있는 것

순위표는 "많이 언급된 제품"만 알려 줍니다. 이 서비스는 **같은 종류를 묻는 질문끼리 AI 답을 견줘서**, 무엇을 묻느냐에 따라 AI의 답이 갈리는 제품을 찾아 근거와 함께 보여 줍니다(`scripts/sync.ts`의 `findDiscoveries`).

- 2026년 12월 20일 주: **에스트라 아토베리어365 크림**은 '건성 피부에 좋은 수분크림' 질문에서 AI 6곳 중 5곳이 꼽았지만, '대용량 가성비 수분크림' 질문에서는 **한 곳도** 꼽지 않았습니다.
- **에스쁘아 프로 테일러 비글로우 볼륨 쿠션**도 '건성 피부에 촉촉한 쿠션'에서는 6곳 중 4곳, '커버력 좋은 쿠션 팩트'에서는 0곳이었습니다.
- 워터와 오일, 파운데이션과 쿠션처럼 애초에 다른 제품을 묻는 질문끼리는 견주지 않습니다. 두 질문에서 함께 꼽힌 제품이 2개 이상이고 제품 형태가 같은 쌍만 씁니다. 이번 주에는 이런 발견이 9개 있습니다.

그래서 이 화장대는 인기 순위를 다시 늘어놓지 않고, **내 조건에 맞는 질문을 골라 그 질문의 AI 답을 문장으로** 읽어 줍니다. 발견은 첫 화면의 "같은 크림인데, 묻는 말에 따라 AI 답이 갈려요"와 종류별 페이지 아래 "AI 답에서 찾은 것"에 있습니다.

## 3. 핵심 기능

| 기능 | 하는 일 |
|---|---|
| 내 정보 3가지 | 피부 타입(건성, 지성, 민감성), 가장 큰 고민(수분 부족, 모공, 잡티, 탄력, 진정), 먼저 볼 기준(맞춤, 가성비)을 고르면 거울 조명이 켜지고 추천이 바로 바뀝니다. 가입 없이 브라우저에만 저장합니다. |
| 선반 8칸 × 탭 4개 | **맞춤**: 내 조건에 맞는 질문에서 AI 2곳 이상이 꼽은 제품. **핫한**: 이번 주 30위 안이면서 2계단 이상 오른 제품. **새로 뜬**: 이번 주 처음 50위 안에 든 제품. **가성비**: 가성비, 가격 조건을 묻는 질문에서 AI 2곳 이상이 꼽은 제품. 탭마다 최대 3개를 보여 주고, 추천 이유는 문장으로 씁니다. |
| 3D 화장대 | Blender로 만든 화장대입니다. 선반의 제품을 누르면 추천이 열리고, 담은 제품은 사진 그대로의 3D 모델로 트레이에 놓입니다. 드래그해서 돌려 볼 수 있습니다. |
| 담은 제품 | '살 거예요'와 '가지고 있어요'로 나누고, 빼고, 쇼핑 검색으로 엽니다. |
| 비교 | 담은 제품 2~3개를 골라 AI 몇 곳이 꼽았는지, 지난주보다 순위가 올랐는지, 최근 4주 언급 수를 한 표로 봅니다. |
| 루틴 | 담은 제품을 아침, 저녁에 바르는 순서로 놓고, 빠진 단계는 추천으로 채우도록 안내합니다. |
| 공유 | 내 화장대를 링크 하나로 보냅니다. 받은 사람은 마음에 드는 제품만 골라 담습니다. 서버 없이 주소에 담습니다. |

**결과를 보고 바로 할 일**: 추천 카드의 '담기'를 누른 뒤, 담은 제품에서 '쇼핑 검색', '비교', '루틴'으로 화면 안에서 이어집니다.

## 4. GenRank.com 데이터 활용과 연결

- 화면의 추천, 순위 변화, 4주 언급 수, 발견은 모두 **GenRank API 응답으로 만든 `data/catalog.json`**에서 나옵니다. 지어내거나 코드에 적어 둔 추천은 없습니다.
- 데이터를 보여 주는 곳마다 **GenRank.com의 분야, 질문, 제품 페이지 링크**와 **측정 주("12월 20일 주 측정")**를 붙입니다. 링크는 서버에서 그린 첫 HTML에 들어 있습니다.
- 응답은 `data/.cache/<주>/`에 저장해 두고 씁니다. 새 주 측정이 나오면 GitHub Actions(`.github/workflows/sync.yml`)가 매일 확인해 다시 받아 커밋합니다.

### 사용한 GenRank.com API

주소는 `https://www.genrank.com/api/v2`이고, 모든 요청에 `language=ko`와 `Authorization: Bearer <GENRANK_API_KEY>`를 붙입니다. 호출은 `scripts/sync.ts`에서만 하고, 브라우저 코드는 API를 부르지 않습니다.

| 경로 | 쓰는 곳 | 쓰는 항목 |
|---|---|---|
| `GET /runs?language=ko&weeks=2` | 갱신할 주 고르기 | `runs[].week_start`, `status === "completed"`, `scope` |
| `GET /categories/products-beauty-{종류}/rankings?language=ko&limit=100&week={주}` | 핫한, 새로 뜬, 비교 화면의 순위 | `rankings[].id`, `slug`, `name`, `rank`, `previous_rank` |
| `GET /questions/results?language=ko&slugs={질문 slug, 10개씩}` | 맞춤, 가성비, 질문 페이지, 이번 주 발견 | `results[].question`, `responses[].model_id`, `responses[].entities[]`, `cells_4w.cells[].entity_id`, `mentions` |

- `{종류}`는 `cleansing`, `toner`, `serum`, `moisturizer`, `suncare`, `base-makeup`, `eye-makeup`, `lip` 8개입니다.
- 질문 slug 28개는 `lib/config.ts`의 `FIT_RULES`(맞춤)와 `VALUE_SLUGS`(가성비)에 있습니다.
- 한도: `/questions/results`는 질문 1개당 1건으로 셉니다. 한 번 갱신하면 `/runs` 1건, 순위 8건, 질문 28건으로 약 37건입니다. 요청 사이에 7초를 쉬고, 429 응답이 오면 `Retry-After`만큼 기다립니다. 시작 전에 남은 한도(`X-Quota-Remaining`)가 모자라면 요청하지 않고 멈춥니다.

### 데이터 정리

GenRank 목록에는 추천에 그대로 쓰면 안 되는 항목이 섞여 있어서 `data/overrides.json`으로 거릅니다.

- 화장품이 아닌 것(토너 분야의 프린터용 재생 토너)과 제품이 아닌 것(브랜드나 판매처 이름만 있는 항목)은 뺍니다.
- 같은 제품의 다른 이름은 하나로 합칩니다(예: 'Aestura Atobarrier 365 Cream' → '에스트라 아토베리어365 크림').
- 민감성 크림 질문에 섞인 클렌저처럼 종류가 다른 제품은 뺍니다.

## 5. 검색 노출

- 모든 페이지를 서버에서 미리 그립니다(정적 생성). 로그인 없이 열리고, `noindex`나 robots.txt 차단이 없습니다.
- 따로 열리는 주소: 첫 화면 `/`, 화장대 `/vanity`, 종류별 8개(`/c/serum` 등), 질문별 28개(`/q/beauty-serum-best-general` 등).
- 페이지마다 제목, 설명(meta description), 공유 그림(og:image)이 다릅니다. 공유 그림은 빌드할 때 G마켓 산스로 그립니다.
- `sitemap.xml`과 `robots.txt`를 만듭니다.

## 6. 디자인

- **색**: 장밋빛 강조색 하나(`#B83A57`)와 블러시, 버터, 스카이, 민트의 옅은 배경을 씁니다. 다크 모드도 같은 구성으로 맞췄습니다.
- **글꼴**: 제목과 본문 모두 G마켓 산스입니다(파일을 직접 제공).
- **3D**
  - 화장대는 Blender 스크립트(`scripts/blender/build_vanity.py`)로 직접 모델링했습니다.
  - 제품 8종은 이미지 생성 도구로 만든 제품 사진에서 윤곽을 읽어 3D로 만들고, 그 사진을 입혔습니다(`scripts/blender/build_products_photo.py`).
- **움직임**: 제목은 줄마다 올라오고, 쓰는 법은 읽는 단계에 맞춰 그림이 바뀝니다. 첫 화면의 제품은 천천히 흔들리며 마우스 쪽을 돌아봅니다. '동작 줄이기'를 켠 사용자에게는 모두 멈춥니다.
- **휴대폰**
  - 390px 너비에서 가로 스크롤이 없고, 추천은 아래에서 올라오는 창으로 엽니다. 키보드만으로도 쓸 수 있습니다.
  - 휴대폰에서는 화장대만 3D로 두고, 첫 화면의 제품은 사진으로 보여 줍니다.

## 7. 안정성: 화면에서 알리는 상태

| 상황 | 화면 |
|---|---|
| 탭에 보여 줄 제품이 없음 | 이유를 적은 안내 (예: "아직 가성비 데이터가 없어요. 베이스 제품의 가성비를 묻는 질문이 GenRank에 없어요.") |
| 딱 맞는 질문이 없음 | "딱 맞는 질문이 없어 일반 질문으로 골랐어요." |
| 데이터가 2주 넘게 갱신되지 않음 | 위쪽 안내 "새 주 데이터로 아직 갱신되지 않았어요" |
| 3D를 불러오는 중이거나 8초 넘게 걸림 | "불러오는 중이에요", "연결이 느려 늦어지고 있어요. 아래 버튼으로 먼저 골라도 돼요" |
| 3D 모델을 받지 못함, 그래픽 메모리 부족, WebGL 없음 | 2D 화장대로 바꾸고 이유를 알림. 기능은 같음 |
| 공유 링크가 잘림, 이번 주 데이터에 없는 제품 | 알림과 "빠진 제품 N개" 안내 |
| GenRank API 오류, 한도 초과 (갱신 스크립트) | 남은 한도와 다시 실행할 수 있는 시각(한국 시간)을 출력하고, 받은 응답은 보존 |

화면은 커밋된 `data/catalog.json`만 읽습니다. 그래서 GenRank API가 느리거나 멈춰도 서비스는 그대로 동작합니다.

**API 키**: `.env.local`의 `GENRANK_API_KEY`에만 넣고(`.gitignore`에 포함), 배포 환경에는 넣지 않습니다. `npm run check-key`가 저장소와 빌드 결과에 키가 없는지 확인합니다.

## 실행

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
npm test             # 선반 8칸 × 탭 4개 × 모든 프로필 조합(992개), 비교, 루틴, 공유, 발견 확인
npm run check-key    # 저장소에 API 키가 없는지 확인
```

배포(Vercel)할 때 환경 변수 `NEXT_PUBLIC_SITE_URL`에 배포 주소를 넣으면, 공유 그림과 sitemap, robots.txt의 주소가 그 주소로 맞춰집니다.

### 데이터 갱신

1. `.env.local`에 `GENRANK_API_KEY=grk_...`를 넣습니다.
2. `npm run sync`를 실행합니다. 이미 받은 주면 `/runs` 1건만 쓰고 끝납니다. 응답은 `data/.cache/<주>/`에 남아서, 도중에 멈춰도 이어서 받습니다.
3. 출력되는 "제외한 항목"과 "상위 후보"를 확인합니다. 이상한 이름은 `data/overrides.json`에 넣고 `npm run sync -- --offline`(API 호출 없음)으로 다시 만듭니다.
4. `data/catalog.json`을 커밋하면 배포에 반영됩니다.

자동 갱신은 GitHub 저장소의 Secrets에 `GENRANK_API_KEY`를 넣으면 동작합니다.

### 3D 모델과 그림 다시 만들기 (Blender 4.2 이상, 5.3에서 확인)

```bash
# 화장대 (vanity.glb)와 단색 제품
blender -b --factory-startup --python scripts/blender/build_vanity.py -- public/models

# 제품 사진에서 배경 지우기, 윤곽, 텍스처, 첫 화면 제품 그림 만들기
python scripts/photos/prepare_products.py <사진 폴더>
# 윤곽과 사진으로 3D 제품 만들기 (products.glb)
blender -b --factory-startup --python scripts/blender/build_products_photo.py -- assets/products public/models

# 첫 화면 장면 그림 (히어로, 쓰는 법 세 장면). Cycles로 약 7분
blender -b --factory-startup --python scripts/blender/render_landing.py -- public/models public/landing
```

## 구조

| 파일 | 내용 |
|---|---|
| `scripts/sync.ts` | GenRank API → `data/catalog.json` (서버 전용, 키 사용), 이번 주 발견 계산 |
| `data/catalog.json`, `data/overrides.json` | 화면이 읽는 유일한 데이터, 제외와 이름 통일 규칙 |
| `lib/config.ts` | 선반 종류, 맞춤과 가성비 질문 연결표 |
| `lib/recommend.ts` | 탭별 추천 규칙과 추천 이유 문장 |
| `lib/insights.ts`, `lib/share.ts` | 비교, 루틴, 공유 링크 |
| `lib/genrank-links.ts` | GenRank.com 분야, 질문, 제품 페이지 주소 |
| `components/VanityApp.tsx`, `components/Vanity3D.tsx` | 화장대 화면과 3D 장면 |
| `components/Report.tsx` | 첫 HTML에 들어가는 발견, 질문, 순위 요약 |
| `components/landing/` | 첫 화면. 서버에서 그리는 `Landing.tsx`와 움직이는 부분(`Motion.tsx`, `Hero3D.tsx`, `Spin3D.tsx`, `SpinStage.tsx`) |
| `app/vanity`, `app/c/[category]`, `app/q/[slug]` | 공개 페이지와 공유 그림 |
| `scripts/blender/`, `scripts/photos/` | 3D 모델과 그림을 만드는 스크립트 |
| `tests/` | 추천 조합, 기능 테스트 |
| `docs/PROGRESS.md` | 진행 상황과 남은 일 |

---

출처: GenRank.com. 추천은 GenRank 데이터를 바탕으로 이 서비스가 정한 규칙에 따라 고른 결과이며, GenRank의 공식 추천이 아닙니다.
