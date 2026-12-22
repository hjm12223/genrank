# 화장대 3D 모델링 프롬프트

현재 웹 화면의 화장대(조명 거울, 상판과 서랍, 8칸 수납장, 제품 8종)를 3D로 옮기기 위한 프롬프트입니다.
색상 값은 `app/globals.css`, 제품 모양은 `components/art/ProductArt.tsx`와 같습니다.

쓰는 방법은 두 가지입니다.

- **AI 3D 생성 도구** (Meshy, Tripo, Rodin, Spline AI 등): 아래 1번과 2번의 영어 프롬프트를 붙여 넣습니다. 이런 도구는 한 번에 물체 하나를 잘 만들기 때문에 **화장대 본체 1개 + 제품 8개를 따로** 만듭니다.
- **Blender로 직접 만들거나 맡길 때**: 3번 상세 명세를 그대로 전달합니다.

---

## 1. 화장대 본체 (AI 3D 생성용, 영어)

```
A modern Korean-style makeup vanity, stylized product-render look, clean and soft, single object, front three-quarter view.

Structure (top to bottom):
- An arched "Hollywood" mirror standing on the back of the counter: tall arch shape (semicircle top, straight sides, slightly rounded bottom corners), width 60 cm, height 80 cm. Thick brushed-silver frame (light silver #D9DBE0 fading to #A8ACB6). 12 round vanity bulbs set into the frame: 6 evenly spaced along the top arc and 3 down each straight side. Bulbs are warm white, glowing softly (emissive #FFF1D4).
- A wide counter top, 100 cm wide, 45 cm deep, glossy white lacquer (#FBFAFB) with softly rounded front corners.
- One wide shallow drawer across the front of the counter (#E4DEE6), with a slim horizontal pill-shaped brushed-silver handle in the center.
- Below the counter, an open cubby cabinet in matte white lacquer (#F7F5F8), two rows: top row has 5 equal open cubbies, bottom row has 3 wider open cubbies. Each cubby has rounded inner corners (radius about 2 cm) and a slightly darker lilac-grey interior (#E6E1E8). All cubbies are empty.
- Total height about 175 cm including the mirror.

Style: minimal, soft, premium cosmetics showroom, rounded edges everywhere, no ornaments, no text, no logos, no people, no extra props. Materials: lacquer, brushed metal, glass mirror with a faint cool reflection (#E8EDF3). Soft studio lighting, pastel pink-lilac background (#EFE6EC).
Low-poly friendly, clean quad topology, separate parts, PBR materials.
```

**제외 프롬프트** (지원하는 도구만)

```
ornate, baroque, wood grain, dark wood, gold, brass, clutter, text, logo, people, chair, stool, plants, cosmetics on the counter, sharp edges, photorealistic dust, scratches
```

---

## 2. 제품 8종 (AI 3D 생성용, 영어)

공통 문장을 앞에 붙이고, 종류별 문장을 하나씩 바꿔 가며 8번 생성합니다.

**공통**

```
A single stylized cosmetic product, soft product-render style, smooth rounded forms, glossy plastic and glass materials, no text, no brand logo, small blank white label area, standing upright, centered, neutral light-grey background, clean quad topology, PBR materials, about 12 cm tall.
```

| 종류 | 종류별 문장 | 기본 색 |
|---|---|---|
| 클렌징 | `A pump-dispenser cleanser bottle: rounded rectangular body, white pump head with a short side nozzle.` | 몸체 #9CCFE0, 펌프 #F7F6F8 |
| 토너 | `A tall slim toner bottle with soft shoulders and a short neck, dark cylindrical screw cap.` | 몸체 #CBE5D6, 뚜껑 #2A2730 |
| 세럼 | `A small square serum bottle with a dropper: silver collar and a dark rubber dropper bulb on top.` | 몸체 #E8B44A, 스포이트 #2A2730 |
| 크림 | `A wide low cream jar with a thick brushed-silver lid slightly wider than the jar.` | 몸체 #F3EDE8, 뚜껑 은색 |
| 선크림 | `A squeeze sunscreen tube standing on its cap: flat crimped end at the top, tapering down to a round white flip cap at the bottom.` | 몸체 #F5AE66, 뚜껑 #F7F6F8 |
| 베이스 | `A rectangular glass foundation bottle with a short silver neck and a tall dark square cap.` | 몸체 #E5B697, 뚜껑 #2A2730 |
| 아이 | `A slim mascara tube: long dark cap on top, thin silver ring, colored lower tube with rounded ends.` | 몸체 #5B4B8A, 뚜껑 #2A2730 |
| 립 | `A classic lipstick: dark rectangular base case, short silver collar, angled-tip lipstick bullet exposed.` | 립 #C2415D, 케이스 #2A2730 |

몸체 색은 나중에 웹에서 제품마다 바꿀 수 있도록 **몸체 재질을 따로 분리**해 달라고 요청하세요. 같은 종류 안에서 쓰는 색은 `ProductArt.tsx`의 `TONES`에 3가지씩 있습니다.

---

## 3. 상세 명세 (Blender 작업, 외주 전달용)

### 목적
웹(Three.js, React Three Fiber)에서 화면 왼쪽 장면을 3D로 바꿉니다. 사용자는 수납장 칸을 눌러 추천을 열고, 담은 제품이 상판 위에 놓입니다. 따라서 **누를 수 있는 부분과 제품이 놓일 자리가 이름 붙은 별도 오브젝트**여야 합니다.

### 단위와 기준
- 단위는 미터, 위쪽 축은 Y입니다(glTF 기준). 바닥 가운데가 원점(0, 0, 0)입니다.
- 정면이 +Z를 보게 놓습니다.

### 크기
| 부분 | 크기 (가로 × 높이 × 깊이) |
|---|---|
| 수납장 | 1.00 × 0.70 × 0.42 m |
| 상판 | 1.04 × 0.04 × 0.45 m, 앞 모서리 반지름 0.02 m |
| 서랍 앞판 | 0.96 × 0.09 m, 상판 바로 아래 |
| 거울 | 0.60 × 0.80 m, 테두리 두께 0.056 m, 상판 뒤쪽에 세움 |
| 전구 | 지름 0.028 m, 12개 (위쪽 호에 6개, 양옆에 3개씩) |
| 수납장 칸 | 윗줄 5칸(같은 너비), 아랫줄 3칸(같은 너비), 칸 사이 벽 두께 0.015 m, 안쪽 모서리 반지름 0.02 m |

### 오브젝트 이름 (반드시 지켜 주세요)
웹 코드가 이 이름으로 오브젝트를 찾습니다.

```
Vanity
├─ cabinet_body
├─ cubby_cleansing   cubby_toner   cubby_serum   cubby_cream   cubby_sun     (윗줄, 왼쪽부터)
├─ cubby_base        cubby_eye     cubby_lip                                (아랫줄, 왼쪽부터)
├─ counter_top
├─ drawer_front      drawer_handle
├─ mirror_frame      mirror_glass
├─ bulb_01 … bulb_12 (왼쪽 아래에서 시작해 위쪽 호를 지나 오른쪽 아래까지 시계 방향)
├─ slot_table_01 … slot_table_06   (빈 오브젝트: 상판 위 제품이 놓일 자리, 왼쪽부터 같은 간격)
└─ slot_cubby_cleansing … slot_cubby_lip (빈 오브젝트: 각 칸 바닥 가운데)
```

- `cubby_*`는 칸의 안쪽 면만 따로 떼어 낸 메시입니다. 눌렀을 때 테두리를 강조하고 색을 바꾸는 데 씁니다.
- `slot_*`는 메시가 없는 빈 오브젝트(Empty)입니다. 위치만 있으면 됩니다.
- 제품 8종은 별도 파일로, 이름은 `product_cleansing` … `product_lip`, 기준점은 **바닥 가운데**입니다. 몸체 재질 이름은 `mat_body`로 통일합니다(웹에서 색을 바꿈).

### 재질 (PBR)
| 재질 이름 | 색 | 거칠기 | 금속성 | 비고 |
|---|---|---|---|---|
| mat_lacquer_white | #FBFAFB | 0.25 | 0 | 상판 |
| mat_cabinet | #F7F5F8 | 0.45 | 0 | 수납장 겉면 |
| mat_cubby | #E6E1E8 | 0.6 | 0 | 칸 안쪽, 웹에서 제품 색으로 바꿈 |
| mat_drawer | #E4DEE6 | 0.4 | 0 | 서랍 앞판 |
| mat_brushed_silver | #C4C7CE | 0.35 | 1 | 거울 테두리, 손잡이 |
| mat_mirror | #E8EDF3 | 0.05 | 1 | 거울 유리 |
| mat_bulb | #FFF1D4 | 0.3 | 0 | 발광(emissive) #FFE0AA, 세기는 웹에서 조절 |

다크 모드에서도 쓰므로 텍스처에 조명을 굽지(bake) 말고 **재질 색만** 써 주세요.

### 웹용 최적화
- 화장대 전체 삼각형 1만 5천 개 이하, 제품 하나당 3천 개 이하
- 텍스처를 쓴다면 1024px 이하, 상판의 은은한 반사 정도만
- 내보내기: **GLB**, Draco 압축, 적용된 변형(Apply transforms), 애니메이션 없음
- 파일 이름: `public/models/vanity.glb`, `public/models/products.glb` (제품 8개를 한 파일에)

### 확인용 렌더
- 카메라: 정면에서 오른쪽으로 15도, 위에서 10도 내려다보는 각도, 화면 비율 4:5
- 배경 #EFE6EC, 전구를 켠 것과 끈 것 각각 1장

---

## 4. 이미지 먼저 만들 때 (참고 이미지용, 영어)

3D 도구가 이미지를 입력으로 받는 경우(이미지에서 3D 만들기), 먼저 이미지 생성 도구로 아래 이미지를 만든 뒤 넣으면 모양이 더 정확합니다.

```
Product design render of a minimal white makeup vanity, front three-quarter view, isolated on a soft pastel pink-lilac background (#EFE6EC). Arched Hollywood mirror with a thick brushed-silver frame and 12 warm glowing round bulbs (6 along the arch, 3 on each side). Glossy white counter with one wide shallow drawer and a slim silver pill handle. Below, an open white cabinet with 5 small rounded cubbies on the top row and 3 wider cubbies on the bottom row, all empty with lilac-grey interiors. Soft studio lighting, gentle shadows, rounded edges, no text, no logos, no people, no clutter. Orthographic-like clean look, high detail, 4:5.
```
