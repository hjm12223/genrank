"""
랜딩 페이지 그림을 Blender로 렌더합니다. build_vanity.py가 만든 GLB를 불러와 씁니다.

    blender -b --factory-startup --python scripts/blender/render_landing.py -- public/models public/landing [--fast]

만드는 파일 (public/landing/):
  hero.webp           장미빛 벽 앞의 화장대, 제품이 선반과 트레이에 놓인 장면
  step-mirror.webp    조명이 켜진 거울 (내 정보 고르기)
  step-shelf.webp     유리 선반의 제품 (추천 꺼내 보기)
  step-tray.webp      트레이에 담긴 제품 (담기)
  (product-*, cut-*, lineup은 scripts/photos/prepare_products.py가 사진에서 만듭니다.
   --products-only, --cuts-only를 주면 예전처럼 3D로 렌더합니다.)
  cut-lip.webp, cut-serum.webp  그림자 없는 제품 (히어로 앞에 띄움). --cuts-only로 이것만 렌더
"""

import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
MODELS = os.path.abspath(argv[0] if argv else "public/models")
OUT = os.path.abspath(argv[1] if len(argv) > 1 else "public/landing")
FAST = "--fast" in argv
CUTS_ONLY = "--cuts-only" in argv
PRODUCTS_ONLY = "--products-only" in argv
os.makedirs(OUT, exist_ok=True)

CATS = ["cleansing", "toner", "serum", "cream", "sun", "base", "eye", "lip"]
# 웹(components/art/ProductArt.tsx의 productTone 기본색)과 맞춘 종류별 색
TONES = {
    "cleansing": "#8FC1D6",
    "toner": "#F2A9BC",
    "serum": "#E7A93A",
    "cream": "#F3E9DE",
    "sun": "#F5CF4E",
    "base": "#E2B38F",
    "eye": "#3B3545",
    "lip": "#C2364F",
}
# 랜딩 장면용 벽 색 (웹 화면보다 진한 장밋빛)
SCENE = {"mat_wall": "#E7C3CF", "mat_niche": "#F2DCE3", "mat_flute": "#D99AAD", "mat_tray": "#F1D7DF"}


def hex_rgb(h):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb) + (1.0,)


def bsdf(m):
    return next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m and m.use_nodes else None


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = 24 if FAST else 96
    s.cycles.use_denoising = True
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.render.image_settings.file_format = "WEBP"
    s.render.image_settings.quality = 84
    return s


def world(s, color, strength):
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = hex_rgb(color)
    w.node_tree.nodes["Background"].inputs[1].default_value = strength
    s.world = w


def area(s, name, energy, size, loc, target, color="#FFFFFF"):
    l = bpy.data.lights.new(name, "AREA")
    l.energy = energy
    l.size = size
    l.color = hex_rgb(color)[:3]
    o = bpy.data.objects.new(name, l)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    s.collection.objects.link(o)
    return o


def camera(s, loc, target, lens=50, ortho=None):
    c = bpy.data.cameras.new("cam")
    if ortho:
        c.type = "ORTHO"
        c.ortho_scale = ortho
    else:
        c.lens = lens
    o = bpy.data.objects.new("cam", c)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    s.collection.objects.link(o)
    s.camera = o
    return o


def tint(obj, cat):
    """제품 몸체 재질을 종류 색으로 바꿉니다 (복사본이라 다른 제품에 번지지 않음)."""
    for i, m in enumerate(obj.data.materials):
        if m and m.name.startswith("mat_body"):
            c = m.copy()
            b = bsdf(c)
            b.inputs["Base Color"].default_value = hex_rgb(TONES[cat])
            b.inputs["Roughness"].default_value = 0.22
            if "Coat Weight" in b.inputs:
                b.inputs["Coat Weight"].default_value = 0.35
            obj.data.materials[i] = c


def import_glb(name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, name))
    bpy.context.view_layer.update()
    return {o.name: o for o in bpy.data.objects if o not in before}


def bbox(obj):
    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def place_on(obj, target: Vector):
    """물체의 바닥 가운데가 target에 오게 옮깁니다."""
    lo, hi = bbox(obj)
    base = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    obj.location += target - base
    bpy.context.view_layer.update()


def render(s, name, w, h):
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 50 if FAST else 100
    s.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)
    print("렌더:", name)


# ---------- 화장대 장면 ----------
def vanity_scene(tray_cats):
    s = fresh()
    world(s, "#F4E4EA", 0.45)
    v = import_glb("vanity.glb")
    p = import_glb("products.glb")
    for m in bpy.data.materials:
        b = bsdf(m)
        if not b:
            continue
        if m.name in SCENE:
            b.inputs["Base Color"].default_value = hex_rgb(SCENE[m.name])
        if m.name.startswith("mat_mirror_light"):
            b.inputs["Emission Strength"].default_value = 9.0
        if m.name == "mat_mirror" or m.name.startswith("mat_mirror."):
            # 빈 배경을 비추면 회색 띠가 생겨서, 은은한 은빛 거울로 바꿉니다
            b.inputs["Base Color"].default_value = hex_rgb("#F3EEF2")
            b.inputs["Metallic"].default_value = 0.35
            b.inputs["Roughness"].default_value = 0.12
    slots = {n: o.matrix_world.translation.copy() for n, o in v.items() if n.startswith("slot_")}
    products = {n[len("product_") :]: o for n, o in p.items() if n.startswith("product_") and o.type == "MESH"}
    for cat, o in products.items():
        tint(o, cat)
        place_on(o, slots[f"slot_shelf_{cat}"])
    # 트레이에 담은 제품은 선반 제품을 복제해 둡니다
    for k, cat in enumerate(tray_cats):
        src = products[cat]
        d = src.copy()
        d.data = src.data.copy()
        s.collection.objects.link(d)
        place_on(d, slots[f"slot_tray_{k + 1}"])
        d.rotation_euler.z += math.radians(-18 + 12 * k)
    bpy.context.view_layer.update()
    # 부드러운 큰 정면 빛 + 거울 쪽 따뜻한 보조광 + 뒤쪽 테두리 빛
    area(s, "key", 220, 2.4, (0.9, -2.4, 2.6), (0, 0, 1.2))
    area(s, "fill", 60, 3.0, (-1.8, -1.6, 1.4), (0, 0, 1.1), "#FFE6EE")
    area(s, "rim", 40, 1.0, (0.0, -0.4, 2.8), (0, 0, 1.0), "#FFF2E0")
    return s, slots


def render_vanity():
    s, slots = vanity_scene(["serum", "lip", "cream", "toner"])
    camera(s, (0.62, -2.3, 1.5), (0.04, 0.0, 1.24), lens=58)
    render(s, "hero.webp", 1200, 1440)

    m = slots["slot_mirror"]
    camera(s, (m.x + 0.32, m.y - 1.15, m.z + 0.05), (m.x, m.y, m.z - 0.02), lens=55)
    render(s, "step-mirror.webp", 1000, 1000)

    sh = slots["slot_shelf_serum"]
    camera(s, (sh.x - 0.35, sh.y - 0.8, sh.z + 0.22), (sh.x + 0.04, sh.y, sh.z + 0.05), lens=60)
    render(s, "step-shelf.webp", 1000, 1000)

    trays = [slots[f"slot_tray_{k}"] for k in range(1, 5)]
    c = sum(trays, Vector()) / len(trays)
    camera(s, (c.x + 0.25, c.y - 0.85, c.z + 0.42), (c.x, c.y, c.z + 0.05), lens=55)
    render(s, "step-tray.webp", 1000, 1000)


# ---------- 제품 컷 (배경 없음) ----------
def product_scene():
    s = fresh()
    s.render.film_transparent = True
    # 바닥 반사광이 없어도 파스텔 색이 살도록 주변광을 밝게
    world(s, "#FFF6F8", 1.25)
    p = import_glb("products.glb")
    products = {n[len("product_") :]: o for n, o in p.items() if n.startswith("product_") and o.type == "MESH"}
    for cat, o in products.items():
        tint(o, cat)
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.is_shadow_catcher = True
    area(s, "key", 150, 1.4, (0.8, -1.4, 1.4), (0, 0, 0.08))
    area(s, "fill", 70, 2.0, (-1.2, -0.8, 0.6), (0, 0, 0.08), "#FFE6EE")
    area(s, "rim", 30, 0.8, (0.2, 1.0, 1.0), (0, 0, 0.1))
    return s, products


def render_cuts():
    """그림자 바닥 없이 제품만 (히어로 앞에 띄우는 용도)."""
    s, products = product_scene()
    for o in bpy.data.objects:
        if getattr(o, "is_shadow_catcher", False):
            o.hide_render = True
    for o in products.values():
        o.hide_render = True
    cam = None
    for cat in ["lip", "serum"]:
        o = products[cat]
        o.hide_render = False
        o.rotation_euler.z = math.radians(-24)
        bpy.context.view_layer.update()
        place_on(o, Vector((0, 0, 0)))
        lo, hi = bbox(o)
        h = hi.z - lo.z
        if cam:
            bpy.data.objects.remove(cam)
        el = math.radians(14)
        cam = camera(s, (0, -3 * math.cos(el), h * 0.5 + 3 * math.sin(el)), (0, 0, h * 0.5), ortho=max(h, hi.x - lo.x) * 1.12)
        render(s, f"cut-{cat}.webp", 480, 600)
        o.hide_render = True


def render_products():
    s, products = product_scene()
    # 제품 한 장씩은 그림자 바닥 없이 (넓은 보조광 그림자가 회색 상자로 보여서). 그림자는 웹에서 CSS로 줍니다.
    catchers = [o for o in bpy.data.objects if getattr(o, "is_shadow_catcher", False)]
    for o in catchers:
        o.hide_render = True
    for o in products.values():
        o.hide_render = True
    cam = None
    for cat, o in products.items():
        o.hide_render = False
        o.rotation_euler.z = math.radians(-24)
        bpy.context.view_layer.update()
        place_on(o, Vector((0, 0, 0)))
        lo, hi = bbox(o)
        h = hi.z - lo.z
        size = max(h, hi.x - lo.x) * 1.35
        if cam:
            bpy.data.objects.remove(cam)
        tgt = (0, 0, h * 0.48)
        el = math.radians(14)
        cam = camera(s, (0, -3 * math.cos(el), h * 0.48 + 3 * math.sin(el)), tgt, ortho=size)
        render(s, f"product-{cat}.webp", 640, 800)
        o.hide_render = True

    # 한 줄로 세운 제품 8종 (바닥 그림자 있음)
    for o in catchers:
        o.hide_render = False
    x = 0.0
    gap = 0.035
    for cat in CATS:
        o = products[cat]
        o.hide_render = False
        o.rotation_euler.z = math.radians(-20)
        bpy.context.view_layer.update()
        lo, hi = bbox(o)
        wdt = hi.x - lo.x
        place_on(o, Vector((x + wdt / 2, 0, 0)))
        x += wdt + gap
    total = x - gap
    tallest = max(bbox(products[c])[1].z for c in CATS)
    for o in products.values():
        o.location.x -= total / 2
    bpy.context.view_layer.update()
    if cam:
        bpy.data.objects.remove(cam)
    el = math.radians(10)
    camera(s, (0, -4 * math.cos(el), tallest * 0.5 + 4 * math.sin(el)), (0, 0, tallest * 0.5), ortho=total * 1.08)
    render(s, "lineup.webp", 1800, int(1800 * (tallest * 1.5) / (total * 1.08)))


# 제품 단독 그림(product-*, cut-*, lineup)은 이제 사진에서 만듭니다 (scripts/photos/prepare_products.py).
# 3D로 그린 제품 그림이 필요하면 --products-only, --cuts-only로 예전처럼 렌더합니다.
if PRODUCTS_ONLY:
    render_products()
elif CUTS_ONLY:
    render_cuts()
else:
    render_vanity()
print("완료:", OUT)
