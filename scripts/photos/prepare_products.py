"""
제품 사진(흰 배경)을 웹과 3D에 쓸 수 있게 정리합니다.

    python scripts/photos/prepare_products.py <사진 폴더>

사진 폴더에는 종류 이름의 파일(cleansing.png, toner.png ...)이 있어야 합니다. 없으면 아래 SOURCES의 원래 파일 이름을 찾습니다.

만드는 파일:
  assets/products/<종류>.webp        배경을 지운 원본 크기 컷 (3D 텍스처와 다른 그림의 원본)
  assets/products/tex-<종류>.jpg     3D 모델에 입힐 텍스처 (컷 영역, 세로 1024px)
  assets/products/profiles.json      줄마다 왼쪽, 오른쪽 끝 (3D 모양을 만들 때 씀)
  public/landing/product-<종류>.webp 랜딩용 640×800, 바닥선과 크기를 맞춘 컷
  public/landing/cut-lip.webp, cut-serum.webp  히어로 앞에 띄우는 컷 (480×600)
"""

import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "assets", "products-src"))
OUT = os.path.join(ROOT, "assets", "products")
LANDING = os.path.join(ROOT, "public", "landing")
os.makedirs(OUT, exist_ok=True)
os.makedirs(LANDING, exist_ok=True)

# Gemini로 만든 사진 파일 이름 → 종류
SOURCES = {
    "eye": "Gemini_Generated_Image_4440b499b443b233 (1).png",
    "base": "Gemini_Generated_Image_4440b499b443b233 (2).png",
    "sun": "Gemini_Generated_Image_4440b499b443b233 (3).png",
    "cream": "Gemini_Generated_Image_4440b499b443b233 (4).png",
    "toner": "Gemini_Generated_Image_4440b499b443b233 (5).png",
    "cleansing": "Gemini_Generated_Image_4440b499b443b233 (6).png",
    "serum": "Gemini_Generated_Image_4440b499b443b233 (7).png",
    "lip": "Gemini_Generated_Image_4440b499b443b233.png",
}


def find_source(cat):
    for name in (f"{cat}.png", f"{cat}.jpg", SOURCES[cat]):
        p = os.path.join(SRC, name)
        if os.path.exists(p):
            return p
    raise FileNotFoundError(f"{cat} 사진이 없어요: {SRC}")


# 제품별 예외: 그림자로 볼 높이(아래에서 몇 %부터), 남길 가로 범위(사진 폭 비율)
SHADOW_FROM = {"sun": 0.985}
KEEP_X = {"lip": (0.0, 0.505)}  # 오른쪽에 놓인 립스틱 뚜껑은 뺌


def mask_of(rgb, cat=""):
    """배경은 순수한 흰색(Gemini 사진은 255)이라, 거의 흰 픽셀만 배경으로 봅니다.
    그러면 흰 뚜껑과 펌프는 남지만 바닥 그림자도 남으므로, 제품 아래쪽에 있는
    '매끈하고 색이 없는 밝은 덩어리'를 그림자로 보고 지웁니다."""
    a = rgb.astype(np.int16)
    lo = a.min(axis=2)
    sat = a.max(axis=2) - lo
    lum = rgb.astype(np.float32) @ np.array([0.299, 0.587, 0.114], np.float32)
    grad = np.hypot(ndimage.sobel(ndimage.gaussian_filter(lum, 1.5), 0), ndimage.sobel(ndimage.gaussian_filter(lum, 1.5), 1)) / 8

    fg = lo < 249
    if cat in KEEP_X:
        a0, a1 = KEEP_X[cat]
        fg[:, : int(a0 * fg.shape[1])] = False
        fg[:, int(a1 * fg.shape[1]) :] = False
    fg = ndimage.binary_opening(fg, iterations=1)
    ys = np.nonzero(fg.any(axis=1))[0]
    top, bot = ys.min(), ys.max()

    shadowish = fg & (lum >= 212) & (sat <= 12) & (grad < 3.0)
    lab, n = ndimage.label(shadowish)
    if n:
        cy = ndimage.center_of_mass(shadowish, lab, range(1, n + 1))
        sizes = ndimage.sum(shadowish, lab, range(1, n + 1))
        drop = [i + 1 for i, ((y, _), sz) in enumerate(zip(cy, sizes)) if y > top + SHADOW_FROM.get(cat, 0.72) * (bot - top) and sz > 400]
        fg &= ~np.isin(lab, drop)
    # 그림자 가장자리의 아주 옅은 띠
    fg &= ~((lum >= 238) & (sat <= 8) & (grad < 1.2))

    fg = ndimage.binary_opening(fg, iterations=2)
    fg = ndimage.binary_fill_holes(fg)
    lab, n = ndimage.label(fg)
    if n == 0:
        raise RuntimeError("제품을 찾지 못했어요")
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    return lab == (int(np.argmax(sizes)) + 1)  # 가장 큰 덩어리 하나 (립스틱 뚜껑은 빠짐)


ASYMMETRIC = {"cleansing"}
# 흰 뚜껑이 아래에 있어 그림자와 섞이는 제품: 아래쪽 이 비율만큼은 바로 위 뚜껑 폭으로 반듯하게 채움
CAP_FILL = {"sun": (0.13, 0.04)}  # 펌프 노즐이 한쪽으로 튀어나와 좌우를 맞추지 않음


def symmetrize(mask, cat, strict=None):
    """정면에서 좌우가 같은 제품은 줄마다 짧은 쪽에 맞춰 자릅니다 (한쪽으로만 번진 그림자 제거)."""
    if cat in ASYMMETRIC:
        return mask
    rows = np.nonzero(mask.any(axis=1))[0]
    mid = rows[int(len(rows) * 0.2) : int(len(rows) * 0.8)]
    centers = []
    for r in mid:
        c = np.nonzero(mask[r])[0]
        centers.append((c.min() + c.max()) / 2)
    axis = float(np.median(centers))
    halves = {}
    for r in rows:
        c = np.nonzero(mask[r])[0]
        halves[r] = min(axis - c.min(), c.max() - axis)
    out = np.zeros_like(mask)
    for r, half in halves.items():
        if half > 0:
            out[r, int(round(axis - half)) : int(round(axis + half)) + 1] = True
    out &= ndimage.binary_dilation(mask, iterations=1)
    if cat in CAP_FILL and strict is not None:
        frac, _ = CAP_FILL[cat]
        top, bot = rows.min(), rows.max()
        start = int(bot - frac * (bot - top))
        # 그림자는 오른쪽에만 번져 있어서, 왼쪽 끝(배경이 아닌 첫 픽셀)을 기준으로 좌우를 맞춥니다
        hs = []
        for r in range(start, bot + 1):
            c = np.nonzero(strict[r, : int(axis) + 1])[0]
            hs.append(axis - c.min() if len(c) else 0)
        hs = ndimage.median_filter(np.array(hs, float), size=21, mode="nearest")
        for r, h in zip(range(start, bot + 1), hs):
            out[r] = False
            if h > 0:
                out[r, int(round(axis - h)) : int(round(axis + h)) + 1] = True
    return out


def soft_alpha(mask):
    m = Image.fromarray((mask * 255).astype(np.uint8))
    # 가장자리를 1px 안쪽으로 줄이고 살짝 흐리게 해 흰 테두리를 없앱니다
    return m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))


def place(cut, w, h, fill_h=0.86, fill_w=0.86, bottom=0.95):
    """바닥선을 맞추고 가운데에 놓은 투명 캔버스"""
    s = min(fill_h * h / cut.height, fill_w * w / cut.width)
    c = cut.resize((max(1, round(cut.width * s)), max(1, round(cut.height * s))), Image.LANCZOS)
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    canvas.alpha_composite(c, ((w - c.width) // 2, round(bottom * h) - c.height))
    return canvas


profiles = {}
for cat in SOURCES:
    im = Image.open(find_source(cat)).convert("RGB")
    rgb = np.asarray(im)
    mask = symmetrize(mask_of(rgb, cat), cat, strict=rgb.min(axis=2) < 249)
    ys, xs = np.nonzero(mask)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    pad = 6
    y0, x0 = max(0, y0 - pad), max(0, x0 - pad)
    y1, x1 = min(rgb.shape[0], y1 + pad), min(rgb.shape[1], x1 + pad)

    rgba = im.copy()
    rgba.putalpha(soft_alpha(mask))
    cut = rgba.crop((x0, y0, x1, y1))
    cut.save(os.path.join(OUT, f"{cat}.webp"), quality=92, method=6)

    # 3D 텍스처: 컷 영역 그대로(배경은 흰색), 세로 1024px
    tex = im.crop((x0, y0, x1, y1))
    s = 1024 / tex.height
    tex.resize((round(tex.width * s), 1024), Image.LANCZOS).save(os.path.join(OUT, f"tex-{cat}.jpg"), quality=88)

    # 윤곽: 줄마다 제품의 왼쪽, 오른쪽 끝 (컷 좌표, 위에서 아래로)
    m = mask[y0:y1, x0:x1]
    rows = []
    for r in range(m.shape[0]):
        cols = np.nonzero(m[r])[0]
        rows.append([int(cols.min()), int(cols.max()) + 1] if len(cols) else None)
    profiles[cat] = {"w": int(x1 - x0), "h": int(y1 - y0), "rows": rows}

    place(cut, 640, 800).save(os.path.join(LANDING, f"product-{cat}.webp"), quality=88, method=6)
    if cat in ("lip", "serum"):
        place(cut, 480, 600, fill_h=0.94, fill_w=0.94, bottom=0.97).save(os.path.join(LANDING, f"cut-{cat}.webp"), quality=88, method=6)
    print(f"{cat}: {x1 - x0}×{y1 - y0}px")

with open(os.path.join(OUT, "profiles.json"), "w", encoding="utf8") as f:
    json.dump(profiles, f)

# 한 줄로 세운 제품 (마지막 구역): 같은 바닥선, 높이는 실제 비율을 대충 맞춤
ORDER = ["cleansing", "toner", "serum", "cream", "sun", "base", "eye", "lip"]
REL_H = {"cleansing": 1.0, "toner": 1.0, "serum": 0.8, "cream": 0.55, "sun": 0.9, "base": 0.78, "eye": 0.82, "lip": 0.68}
H = 520
cuts = []
for cat in ORDER:
    c = Image.open(os.path.join(OUT, f"{cat}.webp"))
    th = round(H * 0.86 * REL_H[cat])
    cuts.append(c.resize((round(c.width * th / c.height), th), Image.LANCZOS))
gap = 46
W = sum(c.width for c in cuts) + gap * (len(cuts) + 1)
line = Image.new("RGBA", (W, H), (0, 0, 0, 0))
x = gap
for c in cuts:
    line.alpha_composite(c, (x, H - 24 - c.height))
    x += c.width + gap
# 페이지가 1800×528 비율로 자리를 잡아 두므로 그 크기 캔버스 가운데에 놓습니다
CW, CH = 1800, 528
k = min(CW / line.width, CH / line.height)
line = line.resize((round(line.width * k), round(line.height * k)), Image.LANCZOS)
canvas = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
canvas.alpha_composite(line, ((CW - line.width) // 2, CH - line.height))
canvas.save(os.path.join(LANDING, "lineup.webp"), quality=88, method=6)
print("lineup:", canvas.size)
