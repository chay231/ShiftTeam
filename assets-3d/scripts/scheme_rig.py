# -*- coding: utf-8 -*-
"""Technical-manual studio rig and procedural 3D tools for VAZ-2107 schemes.

Configures BLENDER_EEVEE with Freestyle technical line-art, non-destructive
in-memory matte/satin illustration materials, studio 3-point lighting, camera
framing/projection helpers, and procedural 3D tools (21 mm spark plug socket
wrench and compressed-air blow gun) aligned to the spark plug axis.
"""

import math
import bpy
import bmesh
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view

PLUG_ORIGIN = Vector((-0.0735, 0.1425, 0.2551))
PLUG_AXIS = Vector((-0.8531, -0.0028, 0.5217)).normalized()
PLUG_STEP_Y = 0.0950
PLUG_ROW = [Vector((-0.0735, 0.1425 - i * PLUG_STEP_Y, 0.2551)) for i in range(4)]

# Offsets along PLUG_AXIS measured from a seated plug origin
T_WELL = 0.0045
T_HEX = 0.0115
T_CERAMIC = 0.0320
T_TIP = 0.0505

RIG_NAME = "SCHEME_RIG"

# Technical illustration material palette (base_color_rgb, metallic, roughness)
TECH_MATS = {
    "MAT_CastAlu":          ((0.58, 0.57, 0.54), 0.12, 0.72),
    "MAT_CastIronBlock":    ((0.30, 0.38, 0.47), 0.05, 0.75),
    "MAT_CastIron":         ((0.34, 0.35, 0.37), 0.12, 0.70),
    "MAT_PaintedBlack":     ((0.12, 0.13, 0.14), 0.05, 0.60),
    "MAT_RubberSeal":       ((0.07, 0.075, 0.085), 0.00, 0.75),
    "MAT_ForgedSteel":      ((0.30, 0.33, 0.37), 0.25, 0.48),
    "MAT_FastenerSteel":    ((0.38, 0.40, 0.43), 0.20, 0.54),
    "MAT_PolishedJournal":  ((0.52, 0.54, 0.57), 0.22, 0.46),
    "MAT_CeramicSpark":     ((0.88, 0.83, 0.74), 0.00, 0.30),
    "MAT_CeramicSparkNew":  ((0.99, 0.99, 1.00), 0.00, 0.18),
    "MAT_BrassPlug":        ((0.72, 0.52, 0.16), 0.35, 0.38),
    "MAT_Copper":           ((0.70, 0.40, 0.20), 0.30, 0.42),
    "MAT_PlasticYellow":    ((0.80, 0.58, 0.08), 0.00, 0.44),
    "MAT_RadiatorAlu":      ((0.48, 0.50, 0.53), 0.12, 0.65),
    "MAT_RadiatorPlastic":  ((0.11, 0.12, 0.13), 0.00, 0.68),
    "MAT_ExhaustCastIron":  ((0.38, 0.30, 0.25), 0.05, 0.78),
    "MAT_HeadGasket":       ((0.18, 0.17, 0.15), 0.00, 0.76),
    "MAT_CorkGasket":       ((0.38, 0.29, 0.20), 0.00, 0.86),
    "MAT_PaintedFilter":    ((0.16, 0.34, 0.58), 0.00, 0.44),
    "MAT_FuelInjector":     ((0.18, 0.46, 0.64), 0.00, 0.42),
    "MAT_PistonAlu":        ((0.60, 0.62, 0.65), 0.15, 0.54),
    "MAT_BabbittBearing":   ((0.56, 0.54, 0.48), 0.15, 0.56),
}


def get_or_create_rig():
    rig = bpy.data.collections.get(RIG_NAME)
    if rig is None:
        rig = bpy.data.collections.new(RIG_NAME)
        bpy.context.scene.collection.children.link(rig)
    return rig


def recalc_all_normals():
    """Ensure outward-facing normals on every mesh in memory."""
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or o.data.users == 0:
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()


def _set_bsdf(mat, rgb, metallic, roughness):
    if not mat.use_nodes:
        mat.use_nodes = True
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return
    bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness


def make_material(name, rgb, metallic=0.1, roughness=0.45):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
    _set_bsdf(mat, rgb, metallic, roughness)
    return mat


def apply_tech_materials():
    """Apply clean technical-illustration PBR values without blown highlights."""
    for name, (rgb, met, rgh) in TECH_MATS.items():
        mat = bpy.data.materials.get(name)
        if mat is not None:
            _set_bsdf(mat, rgb, met, rgh)


def setup_freestyle(sc):
    """Enable subtle dark ink contours and creases via Freestyle."""
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = "ABSOLUTE"
    sc.render.line_thickness = 1.4
    vl = sc.view_layers[0]
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(130.0)
    ls = fs.linesets[0] if fs.linesets else fs.linesets.new("TechInk")
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_contour = True
    ls.select_edge_mark = False
    ls.select_external_contour = True
    ls.linestyle.color = (0.015, 0.014, 0.013)
    ls.linestyle.alpha = 0.85
    ls.linestyle.thickness = 1.4


def build(res=(2200, 1552), exposure=-0.85, transparent=True):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = exposure

    if sc.world and sc.world.use_nodes:
        for n in sc.world.node_tree.nodes:
            if n.type == "BACKGROUND":
                n.inputs[0].default_value = (0.85, 0.84, 0.81, 1.0)
                n.inputs[1].default_value = 0.28

    for o in sc.objects:
        if o.type == "LIGHT":
            o.hide_render = True

    rig = get_or_create_rig()

    def light(name, loc, energy, size):
        ob = bpy.data.objects.get(name)
        if ob is None:
            ob = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
            rig.objects.link(ob)
        ob.hide_render = False
        ob.data.type = "AREA"
        ob.data.energy = energy
        ob.data.size = size
        ob.location = Vector(loc)
        ob.rotation_euler = (PLUG_ORIGIN - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return ob

    # Balanced soft studio lighting that preserves aluminum surface detail
    light("SCH_Key",  (-0.58, 0.34, 0.68), 22.0, 0.55)
    light("SCH_Fill", (-0.18, 0.52, 0.30), 8.0, 0.90)
    light("SCH_Rim",  (-0.15, -0.50, 0.50), 12.0, 0.45)

    front = bpy.data.objects.get("SCH_Front")
    if front is None:
        front = bpy.data.objects.new("SCH_Front", bpy.data.lights.new("SCH_Front", "AREA"))
        rig.objects.link(front)
    front.hide_render = False
    front.data.type = "AREA"
    front.data.energy = 4.0
    front.data.size = 1.0
    front.data.shape = "RECTANGLE"
    front.data.size_y = 0.7

    cam = bpy.data.objects.get("SCH_Cam")
    if cam is None:
        cam = bpy.data.objects.new("SCH_Cam", bpy.data.cameras.new("SCH_Cam"))
        rig.objects.link(cam)
    cam.data.lens = 65.0
    cam.data.clip_start = 0.004
    cam.data.clip_end = 100.0
    sc.camera = cam

    recalc_all_normals()
    apply_tech_materials()
    setup_freestyle(sc)
    return sc, cam


def aim(cam, loc, target, lens=65.0):
    loc = Vector(loc)
    target = Vector(target)
    cam.data.lens = lens
    cam.location = loc
    cam.rotation_euler = (target - loc).to_track_quat("-Z", "Y").to_euler()
    front = bpy.data.objects.get("SCH_Front")
    if front is not None:
        front.location = loc + (target - loc).normalized() * 0.03
        front.rotation_euler = cam.rotation_euler


def _ortho_basis(axis, cam_loc=None, target=None):
    """Build orthonormal basis (u, v, w) where w = axis."""
    w = Vector(axis).normalized()
    if cam_loc is not None and target is not None:
        view = (Vector(target) - Vector(cam_loc)).normalized()
        u = w.cross(view)
        if u.length < 1e-5:
            u = w.cross(Vector((0, 1, 0)))
        u.normalize()
    else:
        ref = Vector((0, 1, 0)) if abs(w.y) < 0.9 else Vector((1, 0, 0))
        u = w.cross(ref).normalized()
    v = w.cross(u).normalized()
    return u, v, w


def _add_tube(bm, p0, p1, r0, r1=None, segs=24, mat_idx=0):
    """Add a closed tapered cylinder between p0 and p1."""
    if r1 is None:
        r1 = r0
    d = p1 - p0
    L = d.length
    if L < 1e-6:
        return
    u, v, _ = _ortho_basis(d)
    ring0, ring1 = [], []
    for k in range(segs):
        a = 2.0 * math.pi * k / segs
        dir_uv = u * math.cos(a) + v * math.sin(a)
        ring0.append(bm.verts.new(p0 + dir_uv * r0))
        ring1.append(bm.verts.new(p1 + dir_uv * r1))
    for k in range(segs):
        kn = (k + 1) % segs
        f = bm.faces.new((ring0[k], ring0[kn], ring1[kn], ring1[k]))
        f.material_index = mat_idx
    f0 = bm.faces.new(list(reversed(ring0)))
    f0.material_index = mat_idx
    f1 = bm.faces.new(ring1)
    f1.material_index = mat_idx


def _link_rig_mesh(name, bm, materials):
    old = bpy.data.objects.get(name)
    if old is not None:
        bpy.data.objects.remove(old, do_unlink=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in materials:
        mesh.materials.append(m)
    ob = bpy.data.objects.new(name, mesh)
    get_or_create_rig().objects.link(ob)
    return ob


def remove_tool(name):
    ob = bpy.data.objects.get(name)
    if ob is not None:
        bpy.data.objects.remove(ob, do_unlink=True)


def build_spark_wrench(base_pos, axis, cam_loc=None, t_start=0.006, tube_len=0.092, bar_len=0.132):
    """Build a 21 mm tubular spark plug wrench + transverse T-handle bar."""
    base_pos = Vector(base_pos)
    ax = Vector(axis).normalized()
    u, v, _ = _ortho_basis(ax, cam_loc, base_pos)
    # Tilt T-bar slightly in camera plane so both arms are clearly readable
    bar_dir = (u * 0.92 + v * 0.39).normalized()

    mat_chrome = make_material("MAT_ToolChrome", (0.46, 0.50, 0.55), metallic=0.35, roughness=0.32)
    mat_grip = make_material("MAT_ToolOrange", (0.78, 0.22, 0.04), metallic=0.02, roughness=0.45)

    bm = bmesh.new()
    # Lower socket bell (fits over 21 mm hex)
    p_a = base_pos + ax * t_start
    p_b = base_pos + ax * (t_start + 0.022)
    p_c = base_pos + ax * (t_start + tube_len)
    _add_tube(bm, p_a, p_b, 0.0148, 0.0142, segs=12, mat_idx=0)
    # Main shaft
    _add_tube(bm, p_b, p_c, 0.0124, 0.0124, segs=24, mat_idx=0)
    # Orange knurled collar ring near top of shaft
    _add_tube(bm, base_pos + ax * (t_start + tube_len - 0.032),
              base_pos + ax * (t_start + tube_len - 0.018), 0.0134, 0.0134, segs=24, mat_idx=1)
    # Top T-handle boss
    bar_c = base_pos + ax * (t_start + tube_len - 0.008)
    _add_tube(bm, bar_c - ax * 0.009, bar_c + ax * 0.010, 0.0142, 0.0138, segs=24, mat_idx=0)
    # Transverse T-handle bar + orange grip sleeves
    half = bar_len * 0.5
    _add_tube(bm, bar_c - bar_dir * half, bar_c + bar_dir * half, 0.0048, 0.0048, segs=20, mat_idx=0)
    _add_tube(bm, bar_c - bar_dir * (half + 0.002), bar_c - bar_dir * (half - 0.026), 0.0064, 0.0064, segs=20, mat_idx=1)
    _add_tube(bm, bar_c + bar_dir * (half - 0.026), bar_c + bar_dir * (half + 0.002), 0.0064, 0.0064, segs=20, mat_idx=1)

    ob = _link_rig_mesh("TOOL_SparkWrench", bm, [mat_chrome, mat_grip])
    anchors = {
        "wrench_socket": p_a + ax * 0.012,
        "wrench_shaft": bar_c - ax * 0.035,
        "wrench_bar": bar_c + bar_dir * (half * 0.72),
        "bar_center": bar_c,
    }
    return ob, anchors


def build_air_nozzle(well_pos, axis, cam_loc=None):
    """Build an angled compressed-air blow gun nozzle aimed at the plug well."""
    well_pos = Vector(well_pos)
    ax = Vector(axis).normalized()
    u, v, _ = _ortho_basis(ax, cam_loc, well_pos)

    # Approach from front-left/above so the gun never hides the spark plug
    aim_dir = (ax * 0.72 + u * 0.58 + v * 0.38).normalized()
    tip_pos = well_pos + ax * 0.010 + u * 0.016 + v * 0.008
    bend_pos = tip_pos + aim_dir * 0.068
    grip_end = bend_pos + (aim_dir * 0.45 + u * 0.85 + v * 0.25).normalized() * 0.055

    mat_metal = make_material("MAT_NozzleSteel", (0.44, 0.47, 0.51), metallic=0.30, roughness=0.38)
    mat_orange = make_material("MAT_ToolOrange", (0.78, 0.22, 0.04), metallic=0.02, roughness=0.45)
    mat_body = make_material("MAT_NozzleBody", (0.14, 0.16, 0.18), metallic=0.05, roughness=0.55)

    bm = bmesh.new()
    # Brass/orange safety air tip
    _add_tube(bm, tip_pos, tip_pos + aim_dir * 0.012, 0.0036, 0.0032, segs=18, mat_idx=1)
    # Thin curved steel lance
    _add_tube(bm, tip_pos + aim_dir * 0.012, bend_pos, 0.0028, 0.0028, segs=18, mat_idx=0)
    # Gun body collar & handle stub
    _add_tube(bm, bend_pos - aim_dir * 0.004, grip_end, 0.0075, 0.0105, segs=18, mat_idx=2)

    ob = _link_rig_mesh("TOOL_AirNozzle", bm, [mat_metal, mat_orange, mat_body])
    anchors = {
        "nozzle_tip": tip_pos,
        "nozzle_body": bend_pos,
    }
    return ob, anchors


def proj(sc, cam, p):
    co = world_to_camera_view(sc, cam, Vector(p))
    return [round(co.x, 5), round(co.y, 5)]


def arc_points(sc, cam, centre, axis, radius=0.028, a0=0.0, a1=220.0, steps=32, cam_loc=None, target=None):
    """Project a 3D circular arc around `axis` into normalized camera space."""
    u, v, _ = _ortho_basis(axis, cam_loc, target)
    out = []
    for i in range(steps):
        a = math.radians(a0 + i * (a1 - a0) / (steps - 1.0))
        p = Vector(centre) + (u * math.cos(a) + v * math.sin(a)) * radius
        out.append(proj(sc, cam, p))
    return out
