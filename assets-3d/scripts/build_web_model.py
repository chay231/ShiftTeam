# -*- coding: utf-8 -*-
"""
Сборка анимированной 3D-модели двигателя ВАЗ-2107 для веба.

Вход:  assets-3d/src/VAZ_2107_Engine_15L.blend
Выход:
  assets-3d/engine_vaz2107.blend
  frontend/public/models/engine_vaz2107.glb
  frontend/public/models/parts.json

Запуск: blender --background --factory-startup --python build_web_model.py
"""

import bpy
import bmesh
import collections
import json
import math
import os
from mathutils import Vector, Quaternion

# --------------------------------------------------------------------------------------
# Пути и параметры
# --------------------------------------------------------------------------------------
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC_BLEND = os.path.join(ROOT, "assets-3d", "src", "VAZ_2107_Engine_15L.blend")
OUT_BLEND = os.path.join(ROOT, "assets-3d", "engine_vaz2107.blend")
OUT_GLB = os.path.join(ROOT, "frontend", "public", "models", "engine_vaz2107.glb")
OUT_MANIFEST = os.path.join(ROOT, "frontend", "public", "models", "parts.json")

FPS = 24
CLIP_NAME = "spark_plug_replacement"
FRAME_START = 1
FRAME_END = 440

WIRE_SRC = "ATTACH_21074-3724026_HighTensionWires"
PLUG_PN = "21110-3707010"
WIRE_PN = "21074-3724026"

KEEP_DETAIL_PREFIXES = ("HEAD_", "WIRE_", "SPARKPLUG_", "ATTACH_21110-3707010")
DECIMATE_RATIO = 0.55
USE_DRACO = True

log = []


def say(msg):
    log.append(msg)
    print("[build] " + msg)


# --------------------------------------------------------------------------------------
# 0. Чистая сцена
# --------------------------------------------------------------------------------------
def clean_scene():
    for ob in [o for o in bpy.data.objects if o.name.startswith("EXP_")]:
        bpy.data.objects.remove(ob, do_unlink=True)
    for col in [c for c in bpy.data.collections if c.name.startswith("EXP_")]:
        bpy.data.collections.remove(col)
    for ob in [o for o in bpy.data.objects if o.name.startswith("REF_")]:
        bpy.data.objects.remove(ob, do_unlink=True)
    for ob in [o for o in bpy.data.objects if o.type in ("LIGHT", "CAMERA")]:
        bpy.data.objects.remove(ob, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)
    say("clean_scene: экспортируемая сцена очищена")


# --------------------------------------------------------------------------------------
# 1. Разделение бронепроводов на четыре детали
# --------------------------------------------------------------------------------------
def split_wires():
    """HighTensionWires — один объект из 16 связных компонент (4 провода x 4 части).

    Делим текущую ручную геометрию по компонентам связности и группируем по свече.
    Каждому проводу даём собственный origin в центре его геометрии, чтобы покачивания
    при снятии вращались вокруг провода, а не вокруг общей точки.
    """
    src = bpy.data.objects[WIRE_SRC]
    me = src.data
    src_loc = src.location.copy()

    adj = collections.defaultdict(set)
    for e in me.edges:
        a, b = e.vertices
        adj[a].add(b)
        adj[b].add(a)

    seen = set()
    comps = []
    for v in range(len(me.vertices)):
        if v in seen:
            continue
        stack = [v]
        comp = []
        seen.add(v)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for nb in adj[cur]:
                if nb not in seen:
                    seen.add(nb)
                    stack.append(nb)
        comps.append(sorted(comp))

    plug_local_y = []
    for i in range(4):
        p = bpy.data.objects["ATTACH_%s_SparkPlug_%02d" % (PLUG_PN, i + 1)]
        plug_local_y.append(p.location.y - src_loc.y)

    slot_comps = {i: {"end": [], "trunk": []} for i in range(4)}
    for comp in comps:
        ys = [me.vertices[j].co.y for j in comp]
        lo, hi = min(ys), max(ys)
        if (hi - lo) < 0.03:
            cc = (lo + hi) / 2.0
            slot = min(range(4), key=lambda k: abs(cc - plug_local_y[k]))
            slot_comps[slot]["end"].append(comp)
        else:
            d = sorted((min(abs(lo - plug_local_y[k]), abs(hi - plug_local_y[k])), k)
                       for k in range(4))
            slot_comps[d[0][1]]["trunk"].append(comp)

    made = []
    for slot in range(4):
        vidx = set()
        for c in slot_comps[slot]["end"] + slot_comps[slot]["trunk"]:
            vidx.update(c)
        vlist = sorted(vidx)
        remap = {v: i for i, v in enumerate(vlist)}

        bm = bmesh.new()
        for v in vlist:
            bm.verts.new(me.vertices[v].co.copy())
        bm.verts.ensure_lookup_table()
        bm.verts.index_update()
        for poly in me.polygons:
            if all(v in remap for v in poly.vertices):
                try:
                    bm.faces.new([bm.verts[remap[v]] for v in poly.vertices])
                except ValueError:
                    pass

        # origin в центре геометрии провода
        cen = Vector((0.0, 0.0, 0.0))
        for v in bm.verts:
            cen += v.co
        cen /= max(1, len(bm.verts))
        bmesh.ops.translate(bm, vec=-cen, verts=bm.verts)

        name = "WIRE_%s_%02d" % (WIRE_PN, slot + 1)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        ob = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(ob)
        ob.location = src_loc + cen
        mesh.materials.append(bpy.data.materials["MAT_RubberSeal"])
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        bpy.data.collections["04_Attachment"].objects.link(ob)
        made.append(ob)

    bpy.data.objects.remove(src, do_unlink=True)
    say("split_wires: %s разделён на %d деталей, origin у каждого свой" % (WIRE_SRC, len(made)))
    return made


# --------------------------------------------------------------------------------------
# 2. Свечи: ось резьбы, копии «новых» свечей
# --------------------------------------------------------------------------------------
def _plug_centers(ob):
    """Центры стальной части (резьба) и керамики в локальных координатах меша."""
    me = ob.data
    groups = collections.defaultdict(list)
    for poly in me.polygons:
        groups[me.materials[poly.material_index].name].append(poly)
    cen = {}
    for mat_name, polys in groups.items():
        pts = [me.vertices[vi].co for poly in polys for vi in poly.vertices]
        cen[mat_name] = Vector((
            sum(p.x for p in pts) / len(pts),
            sum(p.y for p in pts) / len(pts),
            sum(p.z for p in pts) / len(pts)))
    return cen["MAT_ForgedSteel"], cen["MAT_CeramicSpark"]


def plug_axis(ob):
    """Направление от резьбы к терминалу (наружу) в мировых координатах.

    Ось резьбы = вектор от центра стальной части (резьба/шестигранник) к центру
    керамики (терминал). Свеча стоит в ГБЦ с наклоном, терминалом наружу.
    """
    cs, cc = _plug_centers(ob)
    local = (cc - cs).normalized()
    return (ob.matrix_world.to_3x3() @ local).normalized()


def center_plug_origin(ob):
    """Совмещает origin объекта с геометрической осью свечи без сдвига геометрии в мире."""
    cs, cc = _plug_centers(ob)
    local_axis = (cc - cs).normalized()
    closest = cs - local_axis * cs.dot(local_axis)
    if closest.length < 1e-7:
        return
    world_shift = ob.matrix_world.to_3x3() @ closest
    for v in ob.data.vertices:
        v.co -= closest
    ob.data.update()
    ob.location = ob.location + world_shift


def make_new_plug_material():
    mat = bpy.data.materials.get("MAT_CeramicSparkNew")
    if mat:
        return mat
    mat = bpy.data.materials["MAT_CeramicSpark"].copy()
    mat.name = "MAT_CeramicSparkNew"
    for n in mat.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            n.inputs["Base Color"].default_value = (0.99, 0.99, 1.0, 1.0)
            n.inputs["Roughness"].default_value = 0.06
    return mat


def prepare_plugs():
    """Возвращает (старые свечи, новые свечи, оси резьбы, rest-позиции)."""
    plugs = []
    for i in range(4):
        ob = bpy.data.objects["ATTACH_%s_SparkPlug_%02d" % (PLUG_PN, i + 1)]
        ob.rotation_mode = "QUATERNION"
        ob.rotation_quaternion = Quaternion()
        center_plug_origin(ob)
        axis = plug_axis(ob)
        plugs.append({"obj": ob, "axis": axis, "rest": ob.location.copy()})
    bpy.context.view_layer.update()
    say("prepare_plugs: ось резьбы свечей выровнена по центру меша")

    mat_new = make_new_plug_material()
    new_plugs = []
    for i, p in enumerate(plugs):
        ob = p["obj"]
        dup = bpy.data.objects.new("SPARKPLUG_NEW_%s_%02d" % (PLUG_PN, i + 1), ob.data.copy())
        bpy.context.scene.collection.objects.link(dup)
        dup.location = ob.location.copy()
        dup.rotation_mode = "QUATERNION"
        dup.rotation_quaternion = Quaternion()
        for slot in dup.material_slots:
            if slot.material and slot.material.name == "MAT_CeramicSpark":
                slot.material = mat_new
        for c in list(dup.users_collection):
            c.objects.unlink(dup)
        bpy.data.collections["04_Attachment"].objects.link(dup)
        new_plugs.append({"obj": dup, "axis": p["axis"], "rest": p["rest"]})
    say("prepare_plugs: создано 4 детали новых свечей (свой меш и материал)")
    return plugs, new_plugs


# --------------------------------------------------------------------------------------
# 3. Анимация
# --------------------------------------------------------------------------------------
def clear_anim(ob):
    if ob.animation_data:
        ob.animation_data_clear()


def key(ob, frame, loc=None, rot=None, scale=None):
    if loc is not None:
        ob.location = loc
        ob.keyframe_insert("location", frame=frame)
    if rot is not None:
        ob.rotation_euler = rot
        ob.keyframe_insert("rotation_euler", frame=frame)
    if scale is not None:
        ob.scale = scale
        ob.keyframe_insert("scale", frame=frame)


def ease(t):
    """Плавная S-кривая на [0,1]."""
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def animate_wires(wires, axes):
    """Шаг 2 — снятие проводов; шаг 6 — возврат проводов на место."""
    for i, ob in enumerate(wires):
        clear_anim(ob)
        base = ob.location.copy()
        axis = axes[i]
        ob.rotation_mode = "XYZ"
        t0 = 37 + i * 18
        r0 = 361 + i * 16
        wobble = 0.20 * (1 if i % 2 == 0 else -1)

        # снятие: тянем вдоль оси терминала, с покачиванием, затем уводим в сторону
        key(ob, FRAME_START, loc=base, rot=(0, 0, 0))
        key(ob, t0, loc=base, rot=(0, 0, 0))
        key(ob, t0 + 9, loc=base + axis * 0.030, rot=(wobble, 0.0, 0.12))
        park = base + axis * 0.034 + Vector((0.010, -0.070 - 0.008 * i, 0.0))
        key(ob, t0 + 19, loc=park, rot=(wobble * 0.3, 0.0, -0.07))
        key(ob, r0 - 1, loc=park, rot=(wobble * 0.3, 0.0, -0.07))
        # возврат
        key(ob, r0 + 9, loc=base + axis * 0.030, rot=(wobble, 0.0, 0.12))
        key(ob, r0 + 17, loc=base, rot=(0, 0, 0))
        key(ob, FRAME_END, loc=base, rot=(0, 0, 0))
    say("animate_wires: снятие и возврат 4 проводов")


def _keyframe_plug_pose(ob, frame, loc, quat, scale, prev_q):
    """Фиксирует позу свечи с сохранением знаковой непрерывности кватерниона."""
    if prev_q is not None and quat.dot(prev_q) < 0.0:
        quat = -quat
    ob.location = loc
    ob.rotation_quaternion = quat
    ob.scale = scale
    ob.keyframe_insert("location", frame=frame)
    ob.keyframe_insert("rotation_quaternion", frame=frame)
    ob.keyframe_insert("scale", frame=frame)
    return quat.copy()


def animate_plugs(plugs, new_flag=False):
    """Соосное выкручивание и извлечение старых свечей без паразитных биений."""
    for i, p in enumerate(plugs):
        ob = p["obj"]
        axis = p["axis"]
        base = p["rest"]
        clear_anim(ob)
        ob.rotation_mode = "QUATERNION"

        if not new_flag:
            t0 = 133 + i * 33
            t_screw_end = t0 + 20
            t_fly_end = t0 + 34
            prev_q = None
            for f in range(FRAME_START, FRAME_END + 1):
                if f <= t0:
                    loc = base
                    q = Quaternion()
                    s = (1.0, 1.0, 1.0)
                elif f <= t_screw_end:
                    # плавное соосное выкручивание: полтора оборота + выход по оси резьбы
                    u = ease((f - t0) / float(t_screw_end - t0))
                    ang = u * 3.0 * math.pi
                    q = Quaternion(axis, ang)
                    loc = base + axis * (0.022 * u)
                    s = (1.0, 1.0, 1.0)
                elif f <= t_fly_end:
                    # соосное извлечение из колодца вверх без кувырков и ухода вбок
                    u = (f - t_screw_end) / float(t_fly_end - t_screw_end)
                    eu = ease(u)
                    ang = 3.0 * math.pi + u * 0.75 * math.pi
                    q = Quaternion(axis, ang)
                    loc = base + axis * (0.022 + 0.056 * eu)
                    sc = 1.0 - ease((u - 0.65) / 0.35) if u > 0.65 else 1.0
                    s = (sc, sc, sc)
                else:
                    q = Quaternion(axis, 3.75 * math.pi)
                    loc = base + axis * 0.078
                    s = (0.001, 0.001, 0.001)
                prev_q = _keyframe_plug_pose(ob, f, loc, q, s, prev_q)
    say("animate_plugs: %s" % ("4 старые свечи выкручены соосно" if not new_flag
                                else "4 новые свечи установлены и дотянуты"))


def animate_new_plugs(plugs):
    """Соосное вкручивание новых свечей в обратном порядке 4→3→2→1 и дотяжка."""
    for i, p in enumerate(plugs):
        ob = p["obj"]
        axis = p["axis"]
        base = p["rest"]
        clear_anim(ob)
        ob.rotation_mode = "QUATERNION"

        t0 = 265 + (3 - i) * 24        # цилиндры ставятся в обратном порядке
        t_screw_end = t0 + 24
        approach = base + axis * 0.068
        prev_q = None

        for f in range(FRAME_START, FRAME_END + 1):
            if f <= t0:
                loc = approach
                q = Quaternion(axis, 2.0 * math.pi)
                s = (0.001, 0.001, 0.001)
            elif f <= t0 + 5:
                u = (f - t0) / 5.0
                loc = approach.lerp(base + axis * 0.028, ease(u))
                q = Quaternion(axis, 2.0 * math.pi)
                sc = ease(u)
                s = (sc, sc, sc)
            elif f <= t_screw_end:
                u = ease((f - t0 - 5) / float(t_screw_end - t0 - 5))
                loc = (base + axis * 0.028).lerp(base, u)
                q = Quaternion(axis, 2.0 * math.pi - u * 3.0 * math.pi)
                s = (1.0, 1.0, 1.0)
            else:
                loc = base
                q = Quaternion(axis, -1.0 * math.pi)
                s = (1.0, 1.0, 1.0)
                if f >= 361 + i * 4:
                    u2 = min(1.0, (f - (361 + i * 4)) / 19.0)
                    q = Quaternion(axis, -1.0 * math.pi - u2 * 0.5 * math.pi)
            prev_q = _keyframe_plug_pose(ob, f, loc, q, s, prev_q)
    say("animate_new_plugs: 4 новые свечи установлены и дотянуты")


def push_to_nla(animated):
    """Каждому анимированному объекту — NLA-трек с именем клипа.

    В режиме export_animation_mode=NLA_TRACKS треки с одинаковым именем
    сливаются экспортёром в один glTF-клип.
    """
    for ob in animated:
        ad = ob.animation_data
        if not ad or not ad.action:
            continue
        action = ad.action
        ad.action = None
        track = ad.nla_tracks.new()
        track.name = CLIP_NAME
        strip = track.strips.new(CLIP_NAME, FRAME_START, action)
        slot = action.slots[0] if len(action.slots) else None
        if slot is not None and hasattr(strip, "action_slot"):
            try:
                strip.action_slot = slot
            except Exception as exc:  # noqa: BLE001
                say("push_to_nla: не удалось назначить слот для %s (%s)" % (ob.name, exc))
        strip.frame_start = FRAME_START
        strip.frame_end = FRAME_END
    say("push_to_nla: %d объектов собраны в клип %r" % (len(animated), CLIP_NAME))


def get_fcurves_compat(action):
    if hasattr(action, "fcurves"):
        return list(action.fcurves)
    out = []
    for layer in action.layers:
        for strip in layer.strips:
            if hasattr(strip, "channelbags"):
                for cb in strip.channelbags:
                    out.extend(cb.fcurves)
    return out


def smooth_interpolation(animated):
    """Вращение — линейное (механика), перемещения — с плавными ручками."""
    for ob in animated:
        ad = ob.animation_data
        if not ad:
            continue
        for track in ad.nla_tracks:
            for strip in track.strips:
                if not strip.action:
                    continue
                for fc in get_fcurves_compat(strip.action):
                    spin = (fc.data_path == "rotation_euler" and fc.array_index == 0) or fc.data_path == "rotation_quaternion"
                    for kp in fc.keyframe_points:
                        if spin:
                            kp.interpolation = "LINEAR"
                        else:
                            kp.interpolation = "BEZIER"
                            kp.handle_left_type = "AUTO_CLAMPED"
                            kp.handle_right_type = "AUTO_CLAMPED"
    say("smooth_interpolation: вращение линейное, перемещения с плавными ручками")


# --------------------------------------------------------------------------------------
# 4. Упрощение геометрии для веба
# --------------------------------------------------------------------------------------
def decimate_for_web():
    """Зона ГБЦ/свечей остаётся подробной, остальное упрощается."""
    dec = 0
    for ob in bpy.data.objects:
        if ob.type != "MESH":
            continue
        if any(ob.name.startswith(p) for p in KEEP_DETAIL_PREFIXES):
            continue
        if len(ob.data.polygons) < 400:
            continue
        mod = ob.modifiers.new("WebDecimate", "DECIMATE")
        mod.ratio = DECIMATE_RATIO
        mod.use_collapse_triangulate = True
        dec += 1
    say("decimate_for_web: упрощение %d объектов (ratio %s), зона ГБЦ не тронута"
        % (dec, DECIMATE_RATIO))


# --------------------------------------------------------------------------------------
# 5. Сцена, свет, камера
# --------------------------------------------------------------------------------------
def setup_scene():
    sc = bpy.context.scene
    sc.name = "ShiftTeam"
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.fps = FPS
    sc.frame_start = FRAME_START
    sc.frame_end = FRAME_END
    sc.render.resolution_x = 1200
    sc.render.resolution_y = 900
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Base Contrast"

    world = bpy.data.worlds[0]
    world.use_nodes = True
    for n in world.node_tree.nodes:
        if n.type == "BACKGROUND":
            n.inputs[0].default_value = (0.030, 0.032, 0.036, 1.0)
            n.inputs[1].default_value = 1.0

    def area(name, loc, rot, energy, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        ob = bpy.data.objects.new(name, ld)
        ob.location = loc
        ob.rotation_euler = rot
        sc.collection.objects.link(ob)
        return ob

    area("Key", (-0.55, -0.45, 0.70), (0.95, 0.0, -0.85), 150, 0.6)
    area("Fill", (-0.70, 0.50, 0.40), (1.15, 0.0, -1.35), 55, 0.8, (0.86, 0.90, 1.0))
    area("Rim", (0.35, 0.15, 0.75), (0.55, 0.0, 2.45), 120, 0.5, (1.0, 0.94, 0.86))

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 70
    cam_data.clip_start = 0.01
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam

    target = bpy.data.objects.new("PreviewTarget", None)
    sc.collection.objects.link(target)
    target.location = (-0.07, 0.0, 0.27)
    target.empty_display_size = 0.04

    con = cam.constraints.new("TRACK_TO")
    con.target = target
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"
    cam.location = (-0.44, -0.30, 0.42)
    say("setup_scene: свет, камера и тайминг настроены")
    return cam, target


# --------------------------------------------------------------------------------------
# 6. Манифест деталей
# --------------------------------------------------------------------------------------
def build_manifest(plugs, new_plugs, wires):
    parts = []
    for i, p in enumerate(plugs):
        parts.append({
            "mesh": p["obj"].name,
            "label": "Свеча зажигания, цилиндр %d" % (i + 1),
            "pn": PLUG_PN, "group": "spark-plug", "stepIndex": 4, "kind": "old",
            "pickable": True,
        })
    for i, p in enumerate(new_plugs):
        parts.append({
            "mesh": p["obj"].name,
            "label": "Новая свеча зажигания, цилиндр %d" % (i + 1),
            "pn": PLUG_PN, "group": "spark-plug", "stepIndex": 5, "kind": "new",
            "pickable": True,
        })
    for i, ob in enumerate(wires):
        parts.append({
            "mesh": ob.name,
            "label": "Бронепровод, цилиндр %d" % (i + 1),
            "pn": WIRE_PN, "group": "high-tension-wire", "stepIndex": 2, "kind": "wire",
            "pickable": True,
        })
    return parts


def write_manifest(parts):
    doc = {
        "model": "engine_vaz2107.glb",
        "clip": CLIP_NAME,
        "fps": FPS,
        "frameStart": FRAME_START,
        "frameEnd": FRAME_END,
        "steps": [
            {"stepNumber": 1, "from": FRAME_START, "to": 36, "title": "Подготовка"},
            {"stepNumber": 2, "from": 37, "to": 108, "title": "Снятие высоковольтного провода"},
            {"stepNumber": 3, "from": 109, "to": 132, "title": "Очистка свечного колодца"},
            {"stepNumber": 4, "from": 133, "to": 264, "title": "Выкручивание старой свечи"},
            {"stepNumber": 5, "from": 265, "to": 360, "title": "Установка новой свечи"},
            {"stepNumber": 6, "from": 361, "to": FRAME_END, "title": "Затяжка и подключение провода"},
        ],
        "parts": parts,
    }
    os.makedirs(os.path.dirname(OUT_MANIFEST), exist_ok=True)
    with open(OUT_MANIFEST, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, indent=2)
    say("write_manifest: %s (%d деталей)" % (OUT_MANIFEST, len(parts)))


# --------------------------------------------------------------------------------------
# 7. Экспорт
# --------------------------------------------------------------------------------------
def export_glb():
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_apply=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_yup=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_merge_animation="NLA_TRACK",
        export_frame_range=True,
        export_force_sampling=True,
        export_optimize_animation_size=True,
        export_nla_strips_merged_animation_name=CLIP_NAME,
        export_cameras=False,
        export_lights=False,
        export_extras=True,
        export_draco_mesh_compression_enable=USE_DRACO,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_texcoords=True,
        export_normals=True,
    )
    size_mb = os.path.getsize(OUT_GLB) / (1024 * 1024)
    say("export_glb: %s — %.2f МБ (Draco=%s)" % (OUT_GLB, size_mb, USE_DRACO))


# --------------------------------------------------------------------------------------
# MAIN
# --------------------------------------------------------------------------------------
def main():
    bpy.ops.wm.open_mainfile(filepath=SRC_BLEND)
    clean_scene()

    wires = split_wires()
    plugs, new_plugs = prepare_plugs()

    axes = [p["axis"] for p in plugs]

    animated = wires + [p["obj"] for p in plugs] + [p["obj"] for p in new_plugs]

    animate_wires(wires, axes)
    animate_plugs(plugs, new_flag=False)
    animate_new_plugs(new_plugs)
    push_to_nla(animated)
    smooth_interpolation(animated)

    setup_scene()
    write_manifest(build_manifest(plugs, new_plugs, wires))

    decimate_for_web()

    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    say("saved blend: %s" % OUT_BLEND)

    export_glb()
    print("BUILD_OK")


main()
