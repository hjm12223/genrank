"""
화장대 3D 모델 생성 스크립트 (Blender 4.2 이상, 5.x에서 확인).

    blender -b --factory-startup --python scripts/blender/build_vanity.py -- <출력 폴더> [--render]

출력:
  vanity.glb    화장대 본체 (벽, 아치 벽감, 거울, 유리 선반, 상판, 세로 홈 앞판, 트레이)와 자리 표시 빈 오브젝트
  products.glb  제품 8종 (product_<종류>), 바닥 가운데가 원점. 몸체 재질 이름은 mat_body (웹에서 색을 바꿈)
  preview.png   --render를 주면 Cycles로 확인용 렌더

좌표: Blender는 Z가 위. glTF로 내보낼 때 Y가 위로 바뀝니다. 정면은 -Y 방향입니다. 단위는 미터입니다.
색상 값은 app/globals.css의 화면 색과 맞췄습니다.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "public/models")
RENDER = "--render" in argv
os.makedirs(OUT, exist_ok=True)


# ---------------------------------------------------------------- 기본 도구

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    # 셰이더 색은 선형 공간
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb) + (1.0,)


_mats = {}


def mat(name, color, rough=0.5, metal=0.0, transmission=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = hex_rgb(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if transmission:
        b.inputs["Transmission Weight"].default_value = transmission
        b.inputs["IOR"].default_value = 1.45
    if emission:
        b.inputs["Emission Color"].default_value = hex_rgb(emission)
        b.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    _mats[name] = m
    return m


def assign(obj, material):
    obj.data.materials.clear()
    obj.data.materials.append(material)
    return obj


def link(obj, coll):
    for c in obj.users_collection:
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


def apply_mods(obj):
    bpy.context.view_layer.objects.active = obj
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def smooth(obj, angle=35):
    for p in obj.data.polygons:
        p.use_smooth = True
    try:
        obj.data.set_sharp_from_angle(angle=math.radians(angle))
    except Exception:
        pass


def bevel(obj, width, segments=4):
    m = obj.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    apply_mods(obj)
    smooth(obj)
    return obj


def box(name, size, loc, material, coll, bev=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bev:
        bevel(o, bev)
    return link(assign(o, material), coll)


def cyl(name, r, h, loc, material, coll, verts=48, bev=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if bev:
        bevel(o, bev)
    else:
        smooth(o)
    return link(assign(o, material), coll)


def prism(name, pts, y0, y1, material, coll):
    """XZ 평면의 다각형(pts)을 Y 방향(y0→y1)으로 밀어 만든 입체."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    front = [bm.verts.new((x, y0, z)) for x, z in pts]
    back = [bm.verts.new((x, y1, z)) for x, z in pts]
    bm.faces.new(front[::-1])
    bm.faces.new(back)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], front[j], back[j], back[i]))
    # 면 방향을 바깥쪽으로 맞춥니다. 뒤집혀 있으면 불리언 자르기가 실패합니다.
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return assign(o, material)


def arch_pts(w, z0, zs, seg=48):
    """아래는 평평하고 위는 반원인 아치 (폭 w, 바닥 z0, 반원 시작 zs)."""
    r = w / 2
    pts = [(-r, z0), (r, z0)]
    for i in range(seg + 1):
        a = math.pi * i / seg
        pts.append((r * math.cos(a), zs + r * math.sin(a)))
    return pts


def pill_pts(w, h, cx, z0, seg=32):
    """알약(스타디움) 모양. 폭 w, 높이 h, 가운데 x=cx, 바닥 z0."""
    r = w / 2
    pts = []
    top_c, bot_c = z0 + h - r, z0 + r
    for i in range(seg + 1):
        a = math.pi * i / seg
        pts.append((cx + r * math.cos(a), top_c + r * math.sin(a)))
    for i in range(seg + 1):
        a = math.pi + math.pi * i / seg
        pts.append((cx + r * math.cos(a), bot_c + r * math.sin(a)))
    return pts


def boolean_diff(target, cutter):
    m = target.modifiers.new("Cut", "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.object = cutter
    m.solver = "EXACT"
    apply_mods(target)
    bpy.data.objects.remove(cutter, do_unlink=True)


def empty(name, loc, coll):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.03
    e.location = loc
    coll.objects.link(e)
    return e


def export(path, coll):
    bpy.ops.object.select_all(action="DESELECT")
    for o in coll.all_objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_extras=True,
        export_draco_mesh_compression_enable=False,
    )


# ---------------------------------------------------------------- 화장대

C = {
    "wall": "#F1EAEE",
    "niche": "#E7DCE3",
    "rim": "#F6F3F7",
    "glass_mirror": "#E8EDF3",
    "shelf": "#FFFFFF",
    "slab": "#F8F5F7",
    "slab_edge": "#E6DEE5",
    "flute": "#E2BDC7",
    "silver": "#C4C7CE",
    "tray": "#E9D3DC",
}

# 치수 (미터)
COUNTER_TOP = 0.90
NICHE_W, NICHE_STRAIGHT_TOP = 1.12, 1.52
MIRROR = dict(w=0.42, h=0.80, cx=-0.25, z0=COUNTER_TOP + 0.10)
SHELF_X, SHELF_W, SHELF_D = 0.27, 0.42, 0.15
SHELF_Z = [COUNTER_TOP + 0.10, COUNTER_TOP + 0.32, COUNTER_TOP + 0.54, COUNTER_TOP + 0.76]
SHELF_ROWS = [("cleansing", "toner"), ("serum", "cream"), ("sun", "base"), ("eye", "lip")]
BACK_Y = 0.0  # 벽감 안쪽 면
WALL_Y = -0.10  # 벽 앞면 (벽감 깊이 10cm)


def build_vanity():
    reset()
    coll = bpy.data.collections.new("Vanity")
    bpy.context.scene.collection.children.link(coll)

    m_wall = mat("mat_wall", C["wall"], rough=0.92)
    m_niche = mat("mat_niche", C["niche"], rough=0.95)
    m_rim = mat("mat_mirror_rim", C["rim"], rough=0.3, metal=0.2)
    m_mirror = mat("mat_mirror", C["glass_mirror"], rough=0.04, metal=1.0)
    m_halo = mat("mat_mirror_light", "#FFE3C8", rough=0.5, emission="#FFD9B0", emission_strength=6.0)
    m_glass = mat("mat_glass_shelf", C["shelf"], rough=0.05, transmission=1.0)
    m_slab = mat("mat_marble", C["slab"], rough=0.22)
    m_edge = mat("mat_slab_edge", C["slab_edge"], rough=0.3)
    m_flute = mat("mat_flute", C["flute"], rough=0.55)
    m_silver = mat("mat_silver", C["silver"], rough=0.32, metal=1.0)
    m_tray = mat("mat_tray", C["tray"], rough=0.28)

    # 벽: 판에서 아치 모양을 파내 벽감을 만듭니다.
    wall = box("wall", (2.2, 0.10, 2.6), (0, (WALL_Y + BACK_Y) / 2 - 0.0, 1.3), m_wall, coll)
    cutter = prism("cut", arch_pts(NICHE_W, COUNTER_TOP - 0.02, NICHE_STRAIGHT_TOP), WALL_Y - 0.05, BACK_Y + 0.001, m_wall, coll)
    boolean_diff(wall, cutter)
    smooth(wall, 30)
    # 벽감 안쪽 면 (조금 더 진한 색)
    prism("niche_back", arch_pts(NICHE_W, COUNTER_TOP - 0.02, NICHE_STRAIGHT_TOP), BACK_Y, BACK_Y + 0.02, m_niche, coll)

    # 알약형 거울: 뒤쪽 조명 링 + 얇은 테두리 + 거울면
    mp = MIRROR
    prism(
        "mirror_light",
        pill_pts(mp["w"] + 0.03, mp["h"] + 0.03, mp["cx"], mp["z0"] - 0.015),
        BACK_Y - 0.004,
        BACK_Y - 0.001,
        m_halo,
        coll,
    )
    rim = prism("mirror_frame", pill_pts(mp["w"], mp["h"], mp["cx"], mp["z0"]), BACK_Y - 0.035, BACK_Y - 0.005, m_rim, coll)
    bevel(rim, 0.006, 3)
    prism(
        "mirror_glass",
        pill_pts(mp["w"] - 0.02, mp["h"] - 0.02, mp["cx"], mp["z0"] + 0.01),
        BACK_Y - 0.037,
        BACK_Y - 0.03,
        m_mirror,
        coll,
    )
    empty("slot_mirror", (mp["cx"], BACK_Y - 0.04, mp["z0"] + mp["h"] / 2), coll)

    # 유리 선반 4단과 작은 은색 받침
    for i, z in enumerate(SHELF_Z):
        box(f"shelf_{i + 1}", (SHELF_W, SHELF_D, 0.012), (SHELF_X, BACK_Y - SHELF_D / 2, z), m_glass, coll, bev=0.003)
        for sx in (-1, 1):
            box(
                f"shelf_{i + 1}_pin_{'l' if sx < 0 else 'r'}",
                (0.012, 0.03, 0.02),
                (SHELF_X + sx * (SHELF_W / 2 - 0.04), BACK_Y - 0.015, z - 0.014),
                m_silver,
                coll,
                bev=0.002,
            )
        for j, cat in enumerate(SHELF_ROWS[i]):
            x = SHELF_X + (-0.1 if j == 0 else 0.1)
            empty(f"slot_shelf_{cat}", (x, BACK_Y - SHELF_D / 2, z + 0.006), coll)

    # 상판: 대리석 느낌의 흰 판, 앞면 두께선
    slab = box("counter_top", (1.28, 0.44, 0.045), (0, BACK_Y - 0.22, COUNTER_TOP - 0.0225), m_slab, coll, bev=0.012)
    box("counter_edge", (1.24, 0.01, 0.012), (0, BACK_Y - 0.445, COUNTER_TOP - 0.035), m_edge, coll, bev=0.003)

    # 세로 홈 앞판 (벽에 떠 있는 서랍장)
    body_h = 0.30
    body_top = COUNTER_TOP - 0.045
    box("console_body", (1.16, 0.38, body_h), (0, BACK_Y - 0.2, body_top - body_h / 2), m_flute, coll, bev=0.02)
    n = 40
    span = 1.10
    for k in range(n):
        x = -span / 2 + span * (k + 0.5) / n
        cyl(
            f"flute_{k:02d}",
            0.0135,
            body_h - 0.05,
            (x, BACK_Y - 0.39, body_top - body_h / 2),
            m_flute,
            coll,
            verts=16,
        )
    # 하나로 합쳐 오브젝트 수를 줄입니다.
    flutes = [o for o in coll.objects if o.name.startswith("flute_")]
    bpy.ops.object.select_all(action="DESELECT")
    for o in flutes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = flutes[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = "console_flutes"
    # 손잡이
    handle = cyl("drawer_handle", 0.008, 0.16, (0, BACK_Y - 0.42, body_top - 0.06), m_silver, coll, verts=24, rot=(0, math.pi / 2, 0))

    # 둥근 트레이와 담은 제품 자리 6개
    tray = cyl("tray", 0.24, 0.012, (0.02, BACK_Y - 0.25, COUNTER_TOP + 0.006), m_tray, coll, verts=64, bev=0.004)
    tray.scale = (1.0, 0.55, 1.0)
    bpy.context.view_layer.objects.active = tray
    bpy.ops.object.transform_apply(scale=True)
    for k in range(6):
        x = 0.02 + (-0.2 + 0.08 * k)
        empty(f"slot_tray_{k + 1}", (x, BACK_Y - 0.25, COUNTER_TOP + 0.012), coll)

    export(os.path.join(OUT, "vanity.glb"), coll)
    return coll


# ---------------------------------------------------------------- 제품 8종 (바닥 가운데가 원점, 키 약 12cm)

def build_products():
    reset()
    coll = bpy.data.collections.new("Products")
    bpy.context.scene.collection.children.link(coll)
    body = mat("mat_body", "#E8B44A", rough=0.25)
    cap = mat("mat_cap", "#2A2730", rough=0.35)
    capw = mat("mat_cap_white", "#F7F6F8", rough=0.3)
    metal = mat("mat_metal", "#C4C7CE", rough=0.25, metal=1.0)
    label = mat("mat_label", "#FFFFFF", rough=0.6)

    def group(name, parts, x):
        bpy.ops.object.select_all(action="DESELECT")
        for p in parts:
            p.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        bpy.ops.object.join()
        o = bpy.context.active_object
        o.name = f"product_{name}"
        # 바닥 가운데를 원점으로
        bpy.context.scene.cursor.location = (0, 0, 0)
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
        o.location.x = x  # 보기 좋게 나란히 (웹에서는 위치를 다시 정함)
        return o

    spacing = 0.12
    items = []

    # 클렌징: 펌프 병
    p = [
        box("b", (0.05, 0.034, 0.072), (0, 0, 0.036), body, coll, bev=0.01),
        box("l", (0.032, 0.002, 0.03), (0, -0.0175, 0.036), label, coll),
        cyl("n", 0.009, 0.014, (0, 0, 0.078), capw, coll, verts=24),
        cyl("s", 0.0035, 0.016, (0, 0, 0.092), capw, coll, verts=16),
        box("h", (0.026, 0.014, 0.01), (0, 0, 0.103), capw, coll, bev=0.003),
        box("z", (0.018, 0.005, 0.004), (0.018, 0, 0.104), capw, coll, bev=0.0015),
    ]
    items.append(group("cleansing", p, 0))

    # 토너: 어깨가 있는 키 큰 병
    p = [
        cyl("b", 0.02, 0.085, (0, 0, 0.0425), body, coll, bev=0.006),
        cyl("sh", 0.012, 0.012, (0, 0, 0.09), body, coll),
        cyl("c", 0.012, 0.024, (0, 0, 0.108), cap, coll, bev=0.002),
        box("l", (0.026, 0.002, 0.034), (0, -0.0198, 0.04), label, coll),
    ]
    items.append(group("toner", p, spacing))

    # 세럼: 스포이트 병
    p = [
        box("b", (0.036, 0.036, 0.058), (0, 0, 0.029), body, coll, bev=0.007),
        box("l", (0.026, 0.002, 0.022), (0, -0.0182, 0.03), label, coll),
        cyl("m", 0.012, 0.014, (0, 0, 0.065), metal, coll, verts=32),
        cyl("d", 0.0085, 0.026, (0, 0, 0.085), cap, coll, verts=24),
    ]
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0085, location=(0, 0, 0.098))
    s = bpy.context.active_object
    smooth(s)
    p.append(link(assign(s, cap), coll))
    items.append(group("serum", p, spacing * 2))

    # 크림: 낮은 단지와 은색 뚜껑
    p = [
        cyl("b", 0.032, 0.034, (0, 0, 0.017), body, coll, verts=64, bev=0.006),
        cyl("lid", 0.034, 0.018, (0, 0, 0.043), metal, coll, verts=64, bev=0.004),
    ]
    items.append(group("cream", p, spacing * 3))

    # 선크림: 뚜껑을 아래로 세운 튜브
    p = [cyl("c", 0.016, 0.026, (0, 0, 0.013), capw, coll, verts=32, bev=0.003)]
    bpy.ops.mesh.primitive_cylinder_add(radius=0.018, depth=0.075, vertices=32, location=(0, 0, 0.0635))
    t = bpy.context.active_object
    # 위쪽을 납작하게 눌러 튜브 끝 모양을 만듭니다.
    for v in t.data.vertices:
        if v.co.z > 0:
            v.co.y *= 0.12
            v.co.x *= 1.25
    smooth(t)
    p.append(link(assign(t, body), coll))
    p.append(box("crimp", (0.046, 0.006, 0.008), (0, 0, 0.102), body, coll, bev=0.002))
    items.append(group("sun", p, spacing * 4))

    # 베이스: 각진 파운데이션 병
    p = [
        box("b", (0.042, 0.024, 0.06), (0, 0, 0.03), body, coll, bev=0.006),
        box("l", (0.03, 0.002, 0.01), (0, -0.0125, 0.045), label, coll),
        cyl("n", 0.007, 0.01, (0, 0, 0.065), metal, coll, verts=24),
        box("c", (0.022, 0.022, 0.03), (0, 0, 0.085), cap, coll, bev=0.004),
    ]
    items.append(group("base", p, spacing * 5))

    # 아이: 마스카라
    p = [
        cyl("b", 0.008, 0.06, (0, 0, 0.03), body, coll, verts=32, bev=0.004),
        cyl("r", 0.0085, 0.004, (0, 0, 0.062), metal, coll, verts=32),
        cyl("c", 0.008, 0.05, (0, 0, 0.089), cap, coll, verts=32, bev=0.004),
    ]
    items.append(group("eye", p, spacing * 6))

    # 립: 립스틱
    p = [
        box("case", (0.022, 0.022, 0.05), (0, 0, 0.025), cap, coll, bev=0.003),
        cyl("m", 0.0105, 0.016, (0, 0, 0.058), metal, coll, verts=32),
    ]
    bpy.ops.mesh.primitive_cylinder_add(radius=0.008, depth=0.03, vertices=32, location=(0, 0, 0.081))
    bullet = bpy.context.active_object
    for v in bullet.data.vertices:
        if v.co.z > 0:
            v.co.z += -0.012 * (v.co.x / 0.008) - 0.004  # 비스듬히 깎인 끝
    smooth(bullet)
    p.append(link(assign(bullet, body), coll))
    items.append(group("lip", p, spacing * 7))

    export(os.path.join(OUT, "products.glb"), coll)
    return coll


# ---------------------------------------------------------------- 확인용 렌더

def render_preview():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, "vanity.glb"))
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, "products.glb"))
    objs = {o.name: o for o in bpy.data.objects}
    # 제품을 선반 자리로 옮겨 봅니다.
    bpy.context.view_layer.update()
    tones = {"cleansing": "#9FC7D9", "toner": "#F2B8C6", "serum": "#E8B44A", "cream": "#F4EDE4",
             "sun": "#F6D86B", "base": "#E9C3A6", "eye": "#3B3545", "lip": "#C2364F"}
    for cat in ["cleansing", "toner", "serum", "cream", "sun", "base", "eye", "lip"]:
        p, s = objs.get(f"product_{cat}"), objs.get(f"slot_shelf_{cat}")
        if p:
            # 렌더에서도 종류마다 색을 다르게
            for i, m in enumerate(p.data.materials):
                if m and m.name.startswith("mat_body"):
                    c = m.copy()
                    c.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = hex_rgb(tones[cat])
                    p.data.materials[i] = c
        if p and s:
            p.location = s.matrix_world.translation.copy()
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 800, 1000
    scene.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("w")
    world.use_nodes = True  # 5.x에서는 경고만 납니다
    world.node_tree.nodes["Background"].inputs[0].default_value = hex_rgb("#F3EDF0")
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.35
    scene.world = world
    # 부드러운 정면 조명 + 거울 백라이트 느낌의 따뜻한 빛
    light = bpy.data.lights.new("key", "AREA")
    light.energy = 140
    light.size = 2.0
    lo = bpy.data.objects.new("key", light)
    lo.location = (0.6, -2.2, 2.4)
    lo.rotation_euler = (math.radians(55), 0, math.radians(15))
    scene.collection.objects.link(lo)
    cam = bpy.data.cameras.new("cam")
    cam.lens = 50
    co = bpy.data.objects.new("cam", cam)
    co.location = (0.45, -2.5, 1.5)
    target = Vector((0.02, 0.0, 1.22))
    co.rotation_euler = (target - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(co)
    scene.camera = co
    scene.render.filepath = os.path.join(OUT, "preview.png")
    bpy.ops.render.render(write_still=True)


build_vanity()
build_products()
if RENDER:
    render_preview()
print("완료:", OUT)
