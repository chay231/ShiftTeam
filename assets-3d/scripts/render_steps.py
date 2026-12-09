# -*- coding: utf-8 -*-
"""Render context-rich 3D technical illustration layers for all 6 manual steps.

Reads the animated VAZ-2107 scene (read-only), keeps full engine context
(cylinder head, valve cover, block, ignition coil, neighboring plugs), adds
aligned procedural 3D tools where appropriate (air blow gun in Step 3, 21 mm
spark plug socket wrench in Steps 4 & 6A), and exports PNG renders plus exact
3D-to-2D projected anchor coordinates in `shots.json`.
"""

import json
import os
import sys
import bpy
from mathutils import Vector

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPTS_DIR)
import scheme_rig as R

ROOT = os.path.dirname(os.path.dirname(SCRIPTS_DIR))
OUT = os.path.join(ROOT, "assets-3d", "2d", "renders")
os.makedirs(OUT, exist_ok=True)

sc, cam = R.build(res=(2200, 1552), exposure=-0.85, transparent=True)

AX = R.PLUG_AXIS
ORIG = R.PLUG_ORIGIN
ROW = R.PLUG_ROW
BREATHER = "ATTACH_21010-1014200_CrankcaseBreather"


def centroid(name):
    ob = bpy.data.objects.get(name)
    if ob is None:
        return None
    mw = ob.matrix_world
    vs = [mw @ v.co for v in ob.data.vertices]
    return sum(vs, Vector()) / len(vs) if vs else ob.location.copy()


def wire_boot_and_cable(wire_name, near_point):
    ob = bpy.data.objects[wire_name]
    mw = ob.matrix_world
    vs = [mw @ v.co for v in ob.data.vertices]
    boot = min(vs, key=lambda v: (v - near_point).length)
    mid_pts = [v for v in vs if 0.210 < v.z < 0.245]
    cable = sum(mid_pts, Vector()) / len(mid_pts) if mid_pts else (boot + Vector((0.0, -0.08, -0.05)))
    return boot, cable


def set_frame_visibility(hide_breather=True, extra_hide=()):
    for o in sc.objects:
        if o.type != "MESH":
            continue
        if o.name == BREATHER:
            o.hide_render = hide_breather
        elif o.name in extra_hide:
            o.hide_render = True
        elif ("SparkPlug_" in o.name or "SPARKPLUG_NEW_" in o.name) and o.scale[0] < 0.05:
            o.hide_render = True
        else:
            o.hide_render = False


shots_path = os.path.join(OUT, "shots.json")
only_env = os.environ.get("ONLY_SHOTS", "").strip()
ONLY = set(only_env.split(",")) if only_env else None
if ONLY and os.path.exists(shots_path):
    with open(shots_path, encoding="utf-8") as f:
        shots = json.load(f).get("shots", {})
else:
    shots = {}


def want(name):
    return ONLY is None or name in ONLY


def render_shot(name, frame, cam_loc, cam_target, lens, anchors, res=(2200, 1552),
                hide_breather=True, extra_hide=(), arcs=None):
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.frame_set(frame)
    bpy.context.view_layer.update()
    set_frame_visibility(hide_breather=hide_breather, extra_hide=extra_hide)
    R.aim(cam, cam_loc, cam_target, lens=lens)

    sc.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)

    pts = {}
    for k, v in anchors.items():
        if isinstance(v, list):
            pts[k] = [R.proj(sc, cam, q) for q in v]
        else:
            pts[k] = R.proj(sc, cam, v)
    if arcs:
        for arc_name, cfg in arcs.items():
            pts[arc_name] = R.arc_points(
                sc, cam,
                cfg["center"], cfg["axis"],
                radius=cfg.get("radius", 0.028),
                a0=cfg["a0"], a1=cfg["a1"],
                steps=cfg.get("steps", 32),
                cam_loc=cam_loc, target=cam_target,
            )

    shots[name] = {
        "frame": frame,
        "res": list(res),
        "points": pts,
    }


# ------------------------------------------------------------------ Step 1 (f=1)
# Full engine 3/4 view showing all 4 spark plugs in a row, coil, head, valve cover
if want("s1"):
    sc.frame_set(1)
    bpy.context.view_layer.update()
    cam1_loc = Vector((-0.54, -0.62, 0.46))
    cam1_tgt = Vector((-0.02, 0.01, 0.21))
    render_shot(
        "s1", 1, cam1_loc, cam1_tgt, lens=46.0,
        hide_breather=False,
        anchors={
            "plug1": ROW[0] + AX * 0.015,
            "plug2": ROW[1] + AX * 0.015,
            "plug3": ROW[2] + AX * 0.015,
            "plug4": ROW[3] + AX * 0.015,
            "coil": centroid("ATTACH_21110-3705010_IgnitionCoil"),
            "head": Vector((-0.035, 0.000, 0.285)),
            "valve_cover": Vector((-0.020, 0.020, 0.385)),
        },
    )

# ------------------------------------------------------------------ Step 2 (f=46)
# Wire 1 boot pulled 30 mm straight off Plug 1 along PLUG_AXIS; Plug 2 still wired
if want("s2"):
    sc.frame_set(46)
    bpy.context.view_layer.update()
    boot2, cable2 = wire_boot_and_cable("WIRE_21074-3724026_01", ORIG + AX * 0.055)
    cam2_loc = Vector((-0.38, -0.12, 0.37))
    cam2_tgt = Vector((-0.108, 0.110, 0.274))
    render_shot(
        "s2", 46, cam2_loc, cam2_tgt, lens=58.0,
        hide_breather=True,
        anchors={
            "boot": boot2,
            "cable": cable2,
            "ceramic": ORIG + AX * R.T_CERAMIC,
            "plug2_boot": ROW[1] + AX * 0.048,
            "pull_from": ORIG + AX * (R.T_TIP + 0.022),
            "pull_to": ORIG + AX * (R.T_TIP + 0.068),
            "wobble": ORIG + AX * (R.T_TIP + 0.036),
        },
    )

# ------------------------------------------------------------------ Step 3 (f=120)
# Wires parked aside; procedural air blow gun cleaning around Plug 1 well
if want("s3"):
    sc.frame_set(120)
    bpy.context.view_layer.update()
    cam3_loc = Vector((-0.34, -0.01, 0.355))
    cam3_tgt = Vector((-0.088, 0.105, 0.264))
    _, air_anchors = R.build_air_nozzle(ORIG + AX * R.T_WELL, AX, cam_loc=cam3_loc)
    well3 = ORIG + AX * R.T_WELL
    render_shot(
        "s3", 120, cam3_loc, cam3_tgt, lens=66.0,
        hide_breather=True,
        extra_hide=("WIRE_21074-3724026_01",),
        anchors={
            "well": well3,
            "plug_hex": ORIG + AX * R.T_HEX,
            "ceramic": ORIG + AX * R.T_CERAMIC,
            "nozzle_tip": air_anchors["nozzle_tip"],
            "nozzle_body": air_anchors["nozzle_body"],
            "air_out1": well3 + AX * 0.038 + Vector((0.0, -0.024, 0.016)),
            "air_out2": well3 + AX * 0.045 + Vector((0.0, -0.016, -0.018)),
            "air_out3": well3 + AX * 0.042 + Vector((0.0, 0.024, 0.018)),
        },
    )
    R.remove_tool("TOOL_AirNozzle")

# ------------------------------------------------------------------ Step 4 (f=152)
# Old Plug 1 backed out 5.5 mm coaxially; 21 mm socket wrench seated on hex
if want("s4"):
    sc.frame_set(152)
    bpy.context.view_layer.update()
    p1_f152 = bpy.data.objects["ATTACH_21110-3707010_SparkPlug_01"].location.copy()
    cam4_loc = Vector((-0.40, -0.20, 0.39))
    cam4_tgt = Vector((-0.112, 0.112, 0.285))
    _, wr4_anchors = R.build_spark_wrench(p1_f152, AX, cam_loc=cam4_loc, t_start=0.004, tube_len=0.094, bar_len=0.130)
    render_shot(
        "s4", 152, cam4_loc, cam4_tgt, lens=55.0,
        hide_breather=True,
        extra_hide=("WIRE_21074-3724026_01",),
        anchors={
            "wrench_socket": wr4_anchors["wrench_socket"],
            "wrench_bar": wr4_anchors["wrench_bar"],
            "well": ORIG + AX * R.T_WELL,
            "plug2": ROW[1] + AX * R.T_CERAMIC,
            "axis_in": ORIG - AX * 0.015,
            "axis_out": p1_f152 + AX * 0.135,
            "extract_from": wr4_anchors["bar_center"] + AX * 0.016,
            "extract_to": wr4_anchors["bar_center"] + AX * 0.064,
        },
        arcs={
            # CCW when looking down onto the plug (toward -AX)
            "ccw_arc": {
                "center": wr4_anchors["wrench_shaft"],
                "axis": AX,
                "radius": 0.028,
                "a0": -35.0,
                "a1": 165.0,
            },
        },
    )
    R.remove_tool("TOOL_SparkWrench")

# ------------------------------------------------------------------ Step 5 (f=346)
# New bright porcelain plug entering open Cylinder 1 port coaxially
if want("s5"):
    sc.frame_set(346)
    bpy.context.view_layer.update()
    n1_pos = bpy.data.objects["SPARKPLUG_NEW_21110-3707010_01"].location.copy()
    cam5_loc = Vector((-0.36, -0.02, 0.36))
    cam5_tgt = Vector((-0.096, 0.105, 0.268))
    render_shot(
        "s5", 346, cam5_loc, cam5_tgt, lens=64.0,
        hide_breather=True,
        extra_hide=("WIRE_21074-3724026_01",),
        anchors={
            "new_plug": n1_pos + AX * 0.020,
            "new_ceramic": n1_pos + AX * 0.034,
            "port": ORIG + AX * R.T_WELL,
            "plug2_new": ROW[1] + AX * R.T_CERAMIC,
            "push_from": n1_pos + AX * 0.072,
            "push_to": n1_pos + AX * 0.046,
        },
        arcs={
            # CW when looking down onto the plug (reverse angle sweep)
            "cw_arc": {
                "center": n1_pos + AX * 0.028,
                "axis": AX,
                "radius": 0.022,
                "a0": 150.0,
                "a1": -40.0,
            },
        },
    )

# ------------------------------------------------------------------ Step 6A (f=361)
# Half-panel A: final wrench tightening 1/2 - 2/3 turn (wire hidden cleanly)
if want("s6a"):
    sc.frame_set(361)
    bpy.context.view_layer.update()
    cam6a_loc = Vector((-0.34, -0.17, 0.37))
    cam6a_tgt = Vector((-0.112, 0.132, 0.278))
    _, wr6_anchors = R.build_spark_wrench(ORIG, AX, cam_loc=cam6a_loc, t_start=0.007, tube_len=0.090, bar_len=0.126)
    render_shot(
        "s6a", 361, cam6a_loc, cam6a_tgt, lens=56.0,
        res=(1100, 1552),
        hide_breather=True,
        extra_hide=("WIRE_21074-3724026_01",),
        anchors={
            "wrench_socket": wr6_anchors["wrench_socket"],
            "wrench_bar": wr6_anchors["wrench_bar"],
            "well": ORIG + AX * R.T_WELL,
        },
        arcs={
            "cw_arc": {
                "center": wr6_anchors["wrench_shaft"],
                "axis": AX,
                "radius": 0.027,
                "a0": 155.0,
                "a1": -50.0,
            },
        },
    )
    R.remove_tool("TOOL_SparkWrench")

# ------------------------------------------------------------------ Step 6B (f=370)
# Half-panel B: pushing rubber boot onto new plug until click
if want("s6b"):
    sc.frame_set(370)
    bpy.context.view_layer.update()
    boot6, _ = wire_boot_and_cable("WIRE_21074-3724026_01", ORIG + AX * 0.055)
    cam6b_loc = Vector((-0.33, -0.10, 0.35))
    cam6b_tgt = Vector((-0.105, 0.128, 0.272))
    render_shot(
        "s6b", 370, cam6b_loc, cam6b_tgt, lens=60.0,
        res=(1100, 1552),
        hide_breather=True,
        anchors={
            "boot": boot6,
            "terminal": ORIG + AX * R.T_TIP,
            "new_ceramic": ORIG + AX * R.T_CERAMIC,
            "push_from": ORIG + AX * (R.T_TIP + 0.072),
            "push_to": ORIG + AX * (R.T_TIP + 0.034),
            "click": ORIG + AX * (R.T_TIP + 0.004),
        },
    )

with open(os.path.join(OUT, "shots.json"), "w", encoding="utf-8") as f:
    json.dump({"shots": shots}, f, ensure_ascii=False, indent=2)
print("RENDER_ALL_OK")
