"""
제품 사진으로 3D 제품 모델을 만듭니다 (public/models/products.glb를 바꿈).

    python scripts/photos/prepare_products.py <사진 폴더>      # 먼저: 윤곽과 텍스처
    blender -b --factory-startup --python scripts/blender/build_products_photo.py -- assets/products public/models

만드는 방법:
- 사진의 줄마다 제품의 왼쪽, 오른쪽 끝(profiles.json)을 읽어, 그 폭의 단면을 위로 쌓아 몸체를 만듭니다.
  둥근 병은 원, 파운데이션은 모서리가 둥근 네모, 선크림 튜브는 위로 갈수록 납작해지는 타원입니다.
- 사진을 앞에서 비추듯 입힙니다(정면 투영). 그래서 앞에서 보면 사진 그대로의 라벨과 재질이 보입니다.
- 오브젝트 이름은 product_<종류>, 재질 이름은 mat_photo_<종류>입니다. 바닥 가운데가 원점입니다.
"""

import json
import math
import os
import sys

import bpy

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
SRC = os.path.abspath(argv[0] if argv else "assets/products")
OUT = os.path.abspath(argv[1] if len(argv) > 1 else "public/models")

# 실제 높이(m)와 단면 모양
#   depth: 앞뒤 두께 / 좌우 폭
#   power: 2는 원, 클수록 네모에 가까움
SPEC = {
    "cleansing": dict(h=0.115, depth=0.82, power=2.0),
    "toner": dict(h=0.12, depth=1.0, power=2.0),
    "serum": dict(h=0.105, depth=1.0, power=2.0),
    "cream": dict(h=0.052, depth=1.0, power=2.0),
    "sun": dict(h=0.11, depth=1.0, power=2.0, flat_top=True),
    "base": dict(h=0.092, depth=0.62, power=5.0),
    "eye": dict(h=0.11, depth=1.0, power=2.0),
    "lip": dict(h=0.082, depth=1.0, power=2.0),
}
SEG = 44  # 단면의 점 수
ROWS = 100  # 위아래로 나눌 줄 수


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def median(xs):
    xs = sorted(xs)
    return xs[len(xs) // 2]


def photo_material(cat, tex_path):
    m = bpy.data.materials.new(f"mat_photo_{cat}")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    img = bpy.data.images.load(tex_path)
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    t.extension = "EXTEND"
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.35
    b.inputs["Metallic"].default_value = 0.0
    return m


def superellipse(cx, a, b, n, k):
    """k번째 점 (앞쪽이 -y). 반환: (x, y)"""
    th = 2 * math.pi * k / SEG
    c, s = math.cos(th), math.sin(th)
    e = 2.0 / n
    x = cx + a * math.copysign(abs(s) ** e, s)
    y = -b * math.copysign(abs(c) ** e, c)
    return x, y


def build(cat, prof, coll):
    spec = SPEC[cat]
    w, h, rows = prof["w"], prof["h"], prof["rows"]
    filled = [(i, r) for i, r in enumerate(rows) if r]
    top_i, bot_i = filled[0][0], filled[-1][0]
    mid = [r for i, r in filled if top_i + 0.3 * (bot_i - top_i) < i < top_i + 0.8 * (bot_i - top_i)]
    axis = median([(l + r) / 2 for l, r in mid])
    scale = spec["h"] / (bot_i - top_i)  # px → m
    body_half = max((r - l) / 2 for l, r in mid)

    # 줄을 고르게 뽑되, 폭이 갑자기 바뀌는 곳(뚜껑 경계)은 빠짐없이 넣습니다
    picks = set(round(top_i + (bot_i - top_i) * k / ROWS) for k in range(ROWS + 1))
    prev = None
    for i, r in filled:
        wd = r[1] - r[0]
        if prev is not None and abs(wd - prev) > 0.04 * body_half:
            picks.update((i - 1, i))
        prev = wd
    picks = sorted(p for p in picks if rows[p])

    verts, faces, uvs = [], [], []
    for p in picks:
        l, r = rows[p]
        a = max((r - l) / 2, 0.5)
        cx = (l + r) / 2
        b = a * spec["depth"]
        if spec.get("flat_top"):
            # 튜브: 아래(뚜껑)는 둥글고, 위로 갈수록 납작해져 끝에서 거의 한 장
            t = (bot_i - p) / (bot_i - top_i)
            cap_top = 0.14
            if t > cap_top:
                f = (t - cap_top) / (1 - cap_top)
                b = a * (1 - 0.86 * f**1.15)
        b = min(b, body_half * spec["depth"])  # 펌프 노즐처럼 옆으로 튀어나온 줄은 두께를 몸체만큼으로
        z = (bot_i - p) * scale
        for k in range(SEG):
            x, y = superellipse(cx, a, b, spec["power"], k)
            verts.append(((x - axis) * scale, y * scale, z))
            uvs.append((x / w, 1 - p / h))
    n_rings = len(picks)
    for ri in range(n_rings - 1):
        for k in range(SEG):
            a0 = ri * SEG + k
            a1 = ri * SEG + (k + 1) % SEG
            faces.append((a0 + SEG, a1 + SEG, a1, a0))
    # 위, 아래 뚜껑 면
    top_c = len(verts)
    verts.append((((rows[picks[0]][0] + rows[picks[0]][1]) / 2 - axis) * scale, 0, (bot_i - picks[0]) * scale))
    uvs.append((((rows[picks[0]][0] + rows[picks[0]][1]) / 2) / w, 1 - picks[0] / h))
    bot_c = len(verts)
    verts.append((((rows[picks[-1]][0] + rows[picks[-1]][1]) / 2 - axis) * scale, 0, 0.0))
    uvs.append((((rows[picks[-1]][0] + rows[picks[-1]][1]) / 2) / w, 1 - picks[-1] / h))
    last = (n_rings - 1) * SEG
    for k in range(SEG):
        faces.append((top_c, (k + 1) % SEG, k))
        faces.append((bot_c, last + k, last + (k + 1) % SEG))

    me = bpy.data.meshes.new(f"product_{cat}")
    me.from_pydata(verts, [], faces)
    me.update()
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            uv.data[li].uv = uvs[me.loops[li].vertex_index]
    me.materials.append(photo_material(cat, os.path.join(SRC, f"tex-{cat}.jpg")))
    o = bpy.data.objects.new(f"product_{cat}", me)
    coll.objects.link(o)
    # 각진 모서리(뚜껑 경계)는 또렷하게, 나머지는 부드럽게
    mod = o.modifiers.new("smooth", "EDGE_SPLIT")
    mod.split_angle = math.radians(50)
    return o


reset()
coll = bpy.data.collections.new("Products")
bpy.context.scene.collection.children.link(coll)
with open(os.path.join(SRC, "profiles.json"), encoding="utf8") as f:
    profiles = json.load(f)
x = 0.0
for cat in SPEC:
    o = build(cat, profiles[cat], coll)
    o.location.x = x  # 보기 좋게 나란히 (웹에서는 위치를 다시 정함)
    x += 0.12
    print(cat, "점", len(o.data.vertices))

bpy.ops.object.select_all(action="DESELECT")
for o in coll.all_objects:
    o.select_set(True)
os.makedirs(OUT, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, "products.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_yup=True,
    export_image_format="JPEG",
    export_jpeg_quality=86,
)
print("완료:", os.path.join(OUT, "products.glb"))
