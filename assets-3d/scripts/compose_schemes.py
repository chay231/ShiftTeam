# -*- coding: utf-8 -*-
"""Compose 2x-supersampled ShiftTeam 2D instruction cards for VAZ-2107 spark plugs.

Reads the 3D Blender renders and exact anchor projections from
`assets-3d/2d/renders/shots.json`, draws crisp vector motion overlays,
collision-free numbered callout pins, technical sidebar diagrams (firing order,
do/don't strip, electrode feeler-gauge gap diagram, tightening angle dial),
and saves 1600x1000 JPEGs to `frontend/public/images/` plus a 2x3 contact sheet.
"""

import json
import math
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REND = os.path.join(ROOT, "assets-3d", "2d", "renders")
OUT_JPG = os.path.join(ROOT, "frontend", "public", "images")
CONTACT_PATH = os.path.join(ROOT, "assets-3d", "2d", "contact_sheet.png")

os.makedirs(OUT_JPG, exist_ok=True)

# Logical canvas 1600x1000, drawn at S=2 (3200x2000) and downsampled with LANCZOS
S = 2
W, H = 1600, 1000

# ShiftTeam technical-manual palette
C_PAPER       = (250, 249, 245)  # #FAF9F5
C_VIEWPORT    = (242, 240, 232)  # #F2F0E8
C_SIDEBAR_BG  = (246, 244, 238)
C_INK         = (31, 30, 29)     # #1F1E1D
C_MUTED       = (92, 90, 85)
C_LINE        = (221, 217, 206)  # #DDD9CE
C_ORANGE      = (217, 88, 26)    # #D9581A action accent
C_ORANGE_BG   = (252, 240, 233)
C_BURGUNDY    = (140, 35, 40)    # #8C2328 warning/prohibition
C_BURG_BG     = (251, 236, 235)
C_BURG_BORDER = (217, 155, 158)
C_GREEN       = (42, 114, 48)    # #2A7230 OK/new
C_GREEN_BG    = (234, 244, 234)
C_LIME        = (173, 242, 85)   # #ADF255 ShiftTeam step indicator
C_WHITE       = (255, 255, 255)
C_AIR         = (44, 128, 178)   # compressed air streamline

FONT_DIR = "C:/Windows/Fonts"


def load_font(name, size):
    p = os.path.join(FONT_DIR, name)
    if not os.path.exists(p):
        raise FileNotFoundError(f"Font not found: {p}")
    return ImageFont.truetype(p, size * S)


F_TITLE     = load_font("segoeuib.ttf", 30)
F_BADGE     = load_font("segoeuib.ttf", 16)
F_META      = load_font("seguisb.ttf", 16)
F_SEC_HDR   = load_font("segoeuib.ttf", 15)
F_SUB_HDR   = load_font("segoeuib.ttf", 17)
F_BODY      = load_font("segoeui.ttf", 17)
F_BODY_B    = load_font("segoeuib.ttf", 17)
F_SMALL     = load_font("segoeui.ttf", 15)
F_SMALL_B   = load_font("seguisb.ttf", 15)
F_PIN       = load_font("segoeuib.ttf", 16)
F_ARROW_LBL = load_font("segoeuib.ttf", 16)
F_FOOT      = load_font("segoeui.ttf", 19)
F_FOOT_B    = load_font("segoeuib.ttf", 19)


def px(v):
    return int(round(v * S))


def pt(x, y):
    return (x * S, y * S)


def text_wh(d, txt, f):
    b = d.textbbox((0, 0), txt, font=f)
    return (b[2] - b[0]) / S, (b[3] - b[1]) / S


def wrap_lines(d, txt, f, max_w_logical):
    lines, cur = [], ""
    for word in txt.split():
        cand = (cur + " " + word).strip()
        if text_wh(d, cand, f)[0] <= max_w_logical:
            cur = cand
        else:
            if cur:
                lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def draw_wrapped(d, x, y, txt, f, fill, max_w, line_h):
    lines = wrap_lines(d, txt, f, max_w)
    for i, ln in enumerate(lines):
        d.text(pt(x, y + i * line_h), ln, font=f, fill=fill, anchor="la")
    return y + len(lines) * line_h


def draw_pill(d, x, y, w, h, fill, outline=None, radius=8, width=1.5):
    d.rounded_rectangle([px(x), px(y), px(x + w), px(y + h)], radius=px(radius),
                        fill=fill, outline=outline, width=px(width) if outline else 0)


def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def seg_point_dist(p, a, b):
    abx, aby = b[0] - a[0], b[1] - a[1]
    l2 = abx * abx + aby * aby
    if l2 < 1e-6:
        return dist(p, a)
    t = max(0.0, min(1.0, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / l2))
    proj_p = (a[0] + t * abx, a[1] + t * aby)
    return dist(p, proj_p)


# ------------------------------------------------------------------ Vector overlays

def draw_arrow(d, p1, p2, color=C_ORANGE, width=5.5, head_len=20, head_w=10, label=None, label_side=1):
    """Draw a clean haloed vector arrow with an optional pill label."""
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    L = math.hypot(dx, dy)
    if L < 4:
        return None
    ux, uy = dx / L, dy / L
    base = (p2[0] - ux * (head_len * 0.85), p2[1] - uy * (head_len * 0.85))
    nx, ny = -uy, ux

    # White contrast halo under arrow
    d.line([pt(*p1), pt(*base)], fill=C_WHITE, width=px(width + 3.5))
    d.polygon([
        pt(p2[0] + ux * 2, p2[1] + uy * 2),
        pt(base[0] - nx * (head_w + 2.5) - ux * 2, base[1] - ny * (head_w + 2.5) - uy * 2),
        pt(base[0] + nx * (head_w + 2.5) - ux * 2, base[1] + ny * (head_w + 2.5) - uy * 2),
    ], fill=C_WHITE)

    d.line([pt(*p1), pt(*base)], fill=color, width=px(width))
    d.polygon([
        pt(*p2),
        pt(base[0] - nx * head_w, base[1] - ny * head_w),
        pt(base[0] + nx * head_w, base[1] + ny * head_w),
    ], fill=color)

    if label:
        tw, th = text_wh(d, label, F_ARROW_LBL)
        mx = (p1[0] + p2[0]) * 0.5 + nx * (26 * label_side)
        my = (p1[1] + p2[1]) * 0.5 + ny * (26 * label_side)
        pw, ph = tw + 18, th + 12
        draw_pill(d, mx - pw * 0.5, my - ph * 0.5, pw, ph, fill=C_WHITE, outline=color, radius=6, width=2.0)
        d.text(pt(mx, my), label, font=F_ARROW_LBL, fill=color, anchor="mm")
        return (mx - pw * 0.5, my - ph * 0.5, mx + pw * 0.5, my + ph * 0.5)
    return None


def draw_dashed_line(d, p1, p2, color=C_INK, width=2.2, dash=10, gap=7):
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    L = math.hypot(dx, dy)
    if L < 2:
        return
    ux, uy = dx / L, dy / L
    pos = 0.0
    while pos < L:
        end = min(L, pos + dash)
        a = (p1[0] + ux * pos, p1[1] + uy * pos)
        b = (p1[0] + ux * end, p1[1] + uy * end)
        d.line([pt(*a), pt(*b)], fill=C_WHITE, width=px(width + 2.2))
        d.line([pt(*a), pt(*b)], fill=color, width=px(width))
        pos += dash + gap


def draw_projected_arc(d, pts, color=C_ORANGE, width=5.0, label=None, label_offset=(0, -24), double_head=False):
    if len(pts) < 4:
        return None
    spts = [pt(x, y) for x, y in pts]
    d.line(spts, fill=C_WHITE, width=px(width + 3.5), joint="curve")
    d.line(spts, fill=color, width=px(width), joint="curve")

    def arrow_head(p_end, p_prev):
        ang = math.atan2(p_end[1] - p_prev[1], p_end[0] - p_prev[0])
        hl, hw = 16, 0.52
        d.polygon([
            pt(*p_end),
            pt(p_end[0] - hl * math.cos(ang - hw), p_end[1] - hl * math.sin(ang - hw)),
            pt(p_end[0] - hl * math.cos(ang + hw), p_end[1] - hl * math.sin(ang + hw)),
        ], fill=color)

    arrow_head(pts[-1], pts[-2])
    if double_head:
        arrow_head(pts[0], pts[1])

    if label:
        mid = pts[len(pts) // 2]
        lx, ly = mid[0] + label_offset[0], mid[1] + label_offset[1]
        tw, th = text_wh(d, label, F_ARROW_LBL)
        pw, ph = tw + 18, th + 12
        draw_pill(d, lx - pw * 0.5, ly - ph * 0.5, pw, ph, fill=C_WHITE, outline=color, radius=6, width=2.0)
        d.text(pt(lx, ly), label, font=F_ARROW_LBL, fill=color, anchor="mm")
        return (lx - pw * 0.5, ly - ph * 0.5, lx + pw * 0.5, ly + ph * 0.5)
    return None


def draw_air_burst(d, well_pt, outs):
    """Draw clean compressed-air streamlines and debris specks blowing outward."""
    for idx, out in enumerate(outs):
        dx, dy = out[0] - well_pt[0], out[1] - well_pt[1]
        L = math.hypot(dx, dy) or 1.0
        ux, uy = dx / L, dy / L
        nx, ny = -uy, ux
        curve = []
        steps = 16
        amp = (10 if idx % 2 == 0 else -10)
        for k in range(steps):
            t = k / (steps - 1.0)
            cx = well_pt[0] + dx * t + nx * math.sin(t * math.pi) * amp
            cy = well_pt[1] + dy * t + ny * math.sin(t * math.pi) * amp
            curve.append((cx, cy))
        scurve = [pt(x, y) for x, y in curve]
        d.line(scurve, fill=C_WHITE, width=px(5.2))
        d.line(scurve, fill=C_AIR, width=px(3.0))
        ang = math.atan2(curve[-1][1] - curve[-2][1], curve[-1][0] - curve[-2][0])
        hl = 12
        d.polygon([
            pt(*curve[-1]),
            pt(curve[-1][0] - hl * math.cos(ang - 0.5), curve[-1][1] - hl * math.sin(ang - 0.5)),
            pt(curve[-1][0] - hl * math.cos(ang + 0.5), curve[-1][1] - hl * math.sin(ang + 0.5)),
        ], fill=C_AIR)
        # Small blown-out dust specks
        for s_t, off in ((0.65, 9), (0.88, -8), (1.06, 5)):
            sx = well_pt[0] + dx * s_t + nx * off
            sy = well_pt[1] + dy * s_t + ny * off
            r = 2.6
            d.ellipse([px(sx - r), px(sy - r), px(sx + r), px(sy + r)], fill=C_MUTED)


def draw_click_burst(d, c_pt, label="До щелчка"):
    """Draw crisp radiating click arcs near the wire-to-terminal snap."""
    for ang_deg in (-145, -110, -75, 145, 110):
        a = math.radians(ang_deg)
        p1 = (c_pt[0] + math.cos(a) * 14, c_pt[1] + math.sin(a) * 14)
        p2 = (c_pt[0] + math.cos(a) * 26, c_pt[1] + math.sin(a) * 26)
        d.line([pt(*p1), pt(*p2)], fill=C_WHITE, width=px(4.5))
        d.line([pt(*p1), pt(*p2)], fill=C_GREEN, width=px(2.6))
    tw, th = text_wh(d, label, F_ARROW_LBL)
    lx, ly = c_pt[0] + 64, c_pt[1] - 32
    pw, ph = tw + 16, th + 10
    draw_pill(d, lx - pw * 0.5, ly - ph * 0.5, pw, ph, fill=C_GREEN_BG, outline=C_GREEN, radius=6, width=2.0)
    d.text(pt(lx, ly), label, font=F_ARROW_LBL, fill=C_GREEN, anchor="mm")


# ------------------------------------------------------------------ Callout pin solver

def place_and_draw_pins(d, pins, box, avoid_segs=(), avoid_boxes=()):
    """Place numbered callout pins without overlapping targets, lines, or labels."""
    vx0, vy0, vx1, vy1 = box
    placed = []
    all_targets = [p["target"] for p in pins]

    for p in pins:
        tx, ty = p["target"]
        base_dx, base_dy = p["prefer"]
        base_ang = math.atan2(base_dy, base_dx)
        base_rad = math.hypot(base_dx, base_dy) or 65.0

        best_pos = None
        best_score = 1e12
        for r_mul in (1.0, 1.25, 1.5, 0.85, 1.75):
            rad = base_rad * r_mul
            for a_deg in (0, 20, -20, 40, -40, 65, -65, 95, -95, 130, -130):
                ang = base_ang + math.radians(a_deg)
                cx = tx + math.cos(ang) * rad
                cy = ty + math.sin(ang) * rad
                if cx < vx0 + 26 or cx > vx1 - 26 or cy < vy0 + 26 or cy > vy1 - 26:
                    continue
                score = abs(a_deg) * 1.4 + abs(r_mul - 1.0) * 60.0
                for prev in placed:
                    dd = dist((cx, cy), prev)
                    if dd < 46:
                        score += (46 - dd) * 40.0
                for ot in all_targets:
                    dd = dist((cx, cy), ot)
                    if dd < 32:
                        score += (32 - dd) * 35.0
                for s0, s1 in avoid_segs:
                    sd = seg_point_dist((cx, cy), s0, s1)
                    if sd < 30:
                        score += (30 - sd) * 35.0
                for bx0, by0, bx1, by1 in avoid_boxes:
                    if bx0 - 20 <= cx <= bx1 + 20 and by0 - 20 <= cy <= by1 + 20:
                        score += 2000.0
                if score < best_score:
                    best_score = score
                    best_pos = (cx, cy)

        if best_pos is None:
            best_pos = (
                max(vx0 + 26, min(vx1 - 26, tx + base_dx)),
                max(vy0 + 26, min(vy1 - 26, ty + base_dy)),
            )
        placed.append(best_pos)

        # Leader line + anchor dot + numbered badge
        cx, cy = best_pos
        d.line([pt(tx, ty), pt(cx, cy)], fill=C_WHITE, width=px(4.5))
        d.line([pt(tx, ty), pt(cx, cy)], fill=C_INK, width=px(2.2))

        dot_col = p.get("badge_color", C_INK)
        d.ellipse([px(tx - 5.5), px(ty - 5.5), px(tx + 5.5), px(ty + 5.5)], fill=C_WHITE)
        d.ellipse([px(tx - 3.8), px(ty - 3.8), px(tx + 3.8), px(ty + 3.8)], fill=dot_col)

        r = 16
        d.ellipse([px(cx - r - 2.5), px(cy - r - 2.5), px(cx + r + 2.5), px(cy + r + 2.5)], fill=C_WHITE)
        d.ellipse([px(cx - r), px(cy - r), px(cx + r), px(cy + r)], fill=dot_col)
        d.text(pt(cx, cy - 0.5), p["num"], font=F_PIN, fill=C_WHITE, anchor="mm")


# ------------------------------------------------------------------ Sidebar mini-diagrams

def draw_sidebar_step1(d, x, y, w):
    d.text(pt(x, y), "ПОРЯДОК РАБОТЫ И ЦИЛИНДРЫ", font=F_SEC_HDR, fill=C_MUTED, anchor="la")
    y += 24
    checks = [
        "1. Двигатель остыл до тёплого состояния",
        "2. Упор капота надёжно зафиксирован",
        "3. При необходимости снят «−» АКБ",
    ]
    bh = len(checks) * 28 + 18
    draw_pill(d, x, y, w, bh, fill=C_WHITE, outline=C_LINE, radius=8, width=1.2)
    for i, ln in enumerate(checks):
        d.text(pt(x + 14, y + 12 + i * 28), ln, font=F_SMALL, fill=C_INK, anchor="la")
    y += bh + 14

    # Firing order diagram 1-3-4-2
    draw_pill(d, x, y, w, 74, fill=C_WHITE, outline=C_LINE, radius=8, width=1.2)
    d.text(pt(x + 14, y + 10), "ПОРЯДОК ЗАЖИГАНИЯ: 1 – 3 – 4 – 2", font=F_SMALL_B, fill=C_INK, anchor="la")
    labels = ["1", "2", "3", "4"]
    order = ["1-й", "3-й", "4-й", "2-й"]
    for i in range(4):
        cx = x + 36 + i * 94
        cy = y + 49
        col = C_ORANGE if i == 0 else C_INK
        d.ellipse([px(cx - 13), px(cy - 13), px(cx + 13), px(cy + 13)], fill=col)
        d.text(pt(cx, cy - 0.5), labels[i], font=F_SMALL_B, fill=C_WHITE, anchor="mm")
        d.text(pt(cx + 20, cy - 0.5), order[i], font=F_SMALL, fill=C_MUTED, anchor="lm")
    return y + 86


def draw_check_badge(d, cx, cy, ok=True, r=12):
    col = C_GREEN if ok else C_BURGUNDY
    d.ellipse([px(cx - r), px(cy - r), px(cx + r), px(cy + r)], fill=col)
    if ok:
        d.line([pt(cx - r * 0.45, cy + r * 0.05), pt(cx - r * 0.1, cy + r * 0.4),
                pt(cx + r * 0.48, cy - r * 0.35)], fill=C_WHITE, width=px(2.4), joint="curve")
    else:
        s = r * 0.38
        d.line([pt(cx - s, cy - s), pt(cx + s, cy + s)], fill=C_WHITE, width=px(2.4))
        d.line([pt(cx - s, cy + s), pt(cx + s, cy - s)], fill=C_WHITE, width=px(2.4))


def draw_sidebar_step2(d, x, y, w):
    d.text(pt(x, y), "ТЕХНИКА СНЯТИЯ КОЛПАЧКА", font=F_SEC_HDR, fill=C_MUTED, anchor="la")
    y += 24
    # Two-row visual comparison: OK vs Forbidden
    draw_pill(d, x, y, w, 60, fill=C_GREEN_BG, outline=C_GREEN, radius=8, width=1.4)
    draw_check_badge(d, x + 26, y + 30, ok=True, r=12)
    d.text(pt(x + 48, y + 12), "Беритесь за резиновый колпачок", font=F_SMALL_B, fill=C_GREEN, anchor="la")
    d.text(pt(x + 48, y + 34), "Тяните вдоль оси, слегка покачивая", font=F_SMALL, fill=C_INK, anchor="la")
    y += 70

    draw_pill(d, x, y, w, 60, fill=C_BURG_BG, outline=C_BURG_BORDER, radius=8, width=1.4)
    draw_check_badge(d, x + 26, y + 30, ok=False, r=12)
    d.text(pt(x + 48, y + 12), "Не тяните за сам кабель!", font=F_SMALL_B, fill=C_BURGUNDY, anchor="la")
    d.text(pt(x + 48, y + 34), "Возможен обрыв токопроводящей жилы", font=F_SMALL, fill=C_INK, anchor="la")
    y += 70

    draw_pill(d, x, y, w, 40, fill=C_WHITE, outline=C_LINE, radius=8, width=1.2)
    d.text(pt(x + 14, y + 20), "Меняйте свечи по одной (1–3–4–2)", font=F_SMALL_B, fill=C_INK, anchor="lm")
    return y + 52


def draw_sidebar_step3(d, x, y, w):
    d.text(pt(x, y), "ИНСТРУМЕНТЫ ДЛЯ ОЧИСТКИ", font=F_SEC_HDR, fill=C_MUTED, anchor="la")
    y += 24
    draw_pill(d, x, y, w, 174, fill=C_WHITE, outline=C_LINE, radius=8, width=1.2)
    items = [
        "• Сжатый воздух (оптимально)",
        "• Жёсткая кисточка с длинным ворсом",
        "• Чистая безворсовая ветошь",
    ]
    for i, ln in enumerate(items):
        d.text(pt(x + 14, y + 14 + i * 25), ln, font=F_SMALL, fill=C_INK, anchor="la")

    # Mini cross-section diagram of plug seat + dirt swept outward
    gx, gy = x + 18, y + 122
    d.rectangle([px(gx), px(gy + 16), px(gx + w - 36), px(gy + 38)], fill=(214, 210, 200), outline=C_INK, width=px(1.2))
    d.rectangle([px(gx + 135), px(gy - 4), px(gx + 195), px(gy + 16)], fill=(140, 144, 150), outline=C_INK, width=px(1.2))
    d.rectangle([px(gx + 148), px(gy - 18), px(gx + 182), px(gy - 4)], fill=C_WHITE, outline=C_INK, width=px(1.2))
    # Outward blue arrows from plug collar
    draw_arrow(d, (gx + 125, gy + 6), (gx + 55, gy - 8), color=C_AIR, width=3.0, head_len=11, head_w=6)
    draw_arrow(d, (gx + 205, gy + 6), (gx + 275, gy - 8), color=C_AIR, width=3.0, head_len=11, head_w=6)
    d.text(pt(gx + 165, gy + 27), "ГБЦ (пыль выдуть наружу)", font=F_SMALL, fill=C_INK, anchor="mm")
    return y + 184


def draw_sidebar_step4(d, x, y, w):
    d.text(pt(x, y), "ИНСТРУМЕНТ И ПОСАДКА КЛЮЧА", font=F_SEC_HDR, fill=C_MUTED, anchor="la")
    y += 24
    draw_pill(d, x, y, w, 62, fill=C_WHITE, outline=C_LINE, radius=8, width=1.2)
    d.text(pt(x + 14, y + 12), "Свечной ключ: 21 мм (глубокая головка)", font=F_SMALL_B, fill=C_INK, anchor="la")
    d.text(pt(x + 14, y + 35), "С резиновым фиксатором или магнитом", font=F_SMALL, fill=C_MUTED, anchor="la")
    y += 72

    # Mini Coaxial vs Tilted comparison
    hw = (w - 10) / 2.0
    draw_pill(d, x, y, hw, 88, fill=C_GREEN_BG, outline=C_GREEN, radius=8, width=1.4)
    draw_check_badge(d, x + 28, y + 16, ok=True, r=9)
    d.text(pt(x + 44, y + 16), "Ровно", font=F_SMALL_B, fill=C_GREEN, anchor="lm")
    d.line([pt(x + hw * 0.5, y + 32), pt(x + hw * 0.5, y + 76)], fill=C_GREEN, width=px(2.5))
    d.rectangle([px(x + hw * 0.5 - 10), px(y + 44), px(x + hw * 0.5 + 10), px(y + 70)],
                fill=C_WHITE, outline=C_GREEN, width=px(1.5))

    x2 = x + hw + 10
    draw_pill(d, x2, y, hw, 88, fill=C_BURG_BG, outline=C_BURG_BORDER, radius=8, width=1.4)
    draw_check_badge(d, x2 + 28, y + 16, ok=False, r=9)
    d.text(pt(x2 + 44, y + 16), "Перекос", font=F_SMALL_B, fill=C_BURGUNDY, anchor="lm")
    d.line([pt(x2 + hw * 0.5 - 12, y + 34), pt(x2 + hw * 0.5 + 12, y + 66)], fill=C_BURGUNDY, width=px(2.5))
    d.text(pt(x2 + hw * 0.5, y + 79), "скол изолятора", font=F_SMALL, fill=C_BURGUNDY, anchor="mb")
    return y + 98


def draw_sidebar_step5(d, x, y, w):
    d.text(pt(x, y), "ПРОВЕРКА ЗАЗОРА НОВОЙ СВЕЧИ", font=F_SEC_HDR, fill=C_MUTED, anchor="la")
    y += 24
    draw_pill(d, x, y, w, 178, fill=C_WHITE, outline=C_LINE, radius=8, width=1.2)

    # Vector spark plug electrode tip + feeler gauge diagram
    cx = x + 98
    # Thread shell top
    d.rectangle([px(cx - 34), px(y + 14), px(cx + 34), px(y + 38)], fill=(156, 160, 168), outline=C_INK, width=px(1.5))
    # Ceramic tip nose
    d.polygon([pt(cx - 18, y + 38), pt(cx + 18, y + 38), pt(cx + 12, y + 58), pt(cx - 12, y + 58)],
              fill=C_PAPER, outline=C_INK, width=px(1.5))
    # Center electrode
    d.rectangle([px(cx - 6), px(y + 58), px(cx + 6), px(y + 78)], fill=(180, 145, 72), outline=C_INK, width=px(1.4))
    # Ground L-electrode
    d.polygon([
        pt(cx + 22, y + 38), pt(cx + 31, y + 38),
        pt(cx + 31, y + 100), pt(cx - 10, y + 100),
        pt(cx - 10, y + 91), pt(cx + 22, y + 91),
    ], fill=(120, 124, 130), outline=C_INK, width=px(1.4))
    # Feeler gauge blade inside gap (y+79 .. y+90)
    d.rectangle([px(cx - 56), px(y + 80), px(cx + 8), px(y + 89)], fill=C_ORANGE, outline=C_INK, width=px(1.2))
    d.text(pt(cx - 62, y + 84), "Щуп", font=F_SMALL_B, fill=C_ORANGE, anchor="rm")
    # Gap dimension bracket on right
    d.line([pt(cx + 42, y + 78), pt(cx + 56, y + 78)], fill=C_INK, width=px(1.4))
    d.line([pt(cx + 42, y + 91), pt(cx + 56, y + 91)], fill=C_INK, width=px(1.4))
    d.line([pt(cx + 49, y + 72), pt(cx + 49, y + 97)], fill=C_INK, width=px(1.4))
    d.text(pt(cx + 62, y + 84), "Зазор", font=F_SMALL_B, fill=C_INK, anchor="lm")

    # Specs box on right / bottom of diagram
    sx = x + 224
    d.text(pt(sx, y + 20), "Карбюратор:", font=F_SMALL, fill=C_MUTED, anchor="la")
    d.text(pt(sx, y + 40), "0,7 – 0,8 мм", font=F_BODY_B, fill=C_INK, anchor="la")
    d.text(pt(sx, y + 76), "Инжектор:", font=F_SMALL, fill=C_MUTED, anchor="la")
    d.text(pt(sx, y + 96), "1,0 – 1,13 мм", font=F_BODY_B, fill=C_INK, anchor="la")

    d.line([pt(x + 14, y + 124), pt(x + w - 14, y + 124)], fill=C_LINE, width=px(1.0))
    d.text(pt(x + 14, y + 136), "Закручивайте новую свечу строго", font=F_SMALL_B, fill=C_GREEN, anchor="la")
    d.text(pt(x + 14, y + 156), "от руки до касания уплотнителя", font=F_SMALL, fill=C_INK, anchor="la")
    return y + 190


def draw_sidebar_step6(d, x, y, w):
    d.text(pt(x, y), "УГОЛ ДОВОРОТА И МОМЕНТ", font=F_SEC_HDR, fill=C_MUTED, anchor="la")
    y += 24
    draw_pill(d, x, y, w, 148, fill=C_WHITE, outline=C_LINE, radius=8, width=1.2)

    # Top-down tightening dial (180 - 240 deg = 1/2 - 2/3 turn)
    cx, cy, r = x + 68, y + 74, 48
    d.ellipse([px(cx - r), px(cy - r), px(cx + r), px(cy + r)], fill=C_VIEWPORT, outline=C_LINE, width=px(2.0))
    # Shaded 210 deg sector starting from -90 (12 o'clock) CW to +120
    d.pieslice([px(cx - r), px(cy - r), px(cx + r), px(cy + r)], start=-90, end=120,
               fill=C_ORANGE_BG, outline=C_ORANGE, width=px(2.5))
    d.ellipse([px(cx - 6), px(cy - 6), px(cx + 6), px(cy + 6)], fill=C_INK)
    d.text(pt(cx, cy + 24), "180–240°", font=F_SMALL_B, fill=C_ORANGE, anchor="mm")

    tx = x + 134
    d.text(pt(tx, y + 20), "Дотяжка новой свечи:", font=F_SMALL, fill=C_MUTED, anchor="la")
    d.text(pt(tx, y + 42), "1/2 – 2/3 оборота", font=F_BODY_B, fill=C_INK, anchor="la")
    d.text(pt(tx, y + 68), "Момент: ~20–25 Н·м", font=F_SMALL_B, fill=C_ORANGE, anchor="la")
    d.text(pt(tx, y + 96), "Затем повторите шаги 2–6", font=F_SMALL, fill=C_INK, anchor="la")
    d.text(pt(tx, y + 116), "для цилиндров 2, 3 и 4.", font=F_SMALL, fill=C_INK, anchor="la")
    return y + 160


SIDEBAR_DRAWERS = {
    1: draw_sidebar_step1,
    2: draw_sidebar_step2,
    3: draw_sidebar_step3,
    4: draw_sidebar_step4,
    5: draw_sidebar_step5,
    6: draw_sidebar_step6,
}


# ------------------------------------------------------------------ Step definitions

STEPS = [
    {
        "step": 1,
        "file": "step1.jpg",
        "title": "Подготовка двигателя и безопасность",
        "foot": "Заглушите двигатель и дайте ему остыть до тёплого состояния. Откройте капот, зафиксируйте упор и при необходимости снимите минусовую клемму АКБ.",
        "legend": [
            ("1", "Свеча цилиндра 1", C_ORANGE),
            ("2", "Свеча цилиндра 2", C_INK),
            ("3", "Свеча цилиндра 3", C_INK),
            ("4", "Свеча цилиндра 4", C_INK),
            ("5", "Модуль зажигания (выводы 1–4)", C_INK),
            ("6", "Головка блока цилиндров (ГБЦ)", C_INK),
        ],
        "warn": "На горячей алюминиевой ГБЦ легко повредить резьбу при выкручивании свечи. Дождитесь остывания мотора.",
        "shot": "s1",
    },
    {
        "step": 2,
        "file": "step2.jpg",
        "title": "Снятие высоковольтного провода",
        "foot": "Возьмитесь строго за резиновый колпачок провода 1-го цилиндра и снимите его вдоль оси свечи, слегка покачивая. Меняйте свечи по одной.",
        "legend": [
            ("1", "Резиновый колпачок (тянуть за него)", C_GREEN),
            ("2", "Керамический изолятор свечи №1", C_ORANGE),
            ("3", "Высоковольтный кабель (не тянуть!)", C_BURGUNDY),
            ("4", "Соседний провод цилиндра 2 (надет)", C_INK),
        ],
        "warn": "Не тяните за сам провод — внутренний токоведущий сердечник оборвётся. Снимайте только за резиновый колпачок.",
        "shot": "s2",
    },
    {
        "step": 3,
        "file": "step3.jpg",
        "title": "Очистка свечного колодца",
        "foot": "Перед выкручиванием удалите пыль, песок и масляный нагар вокруг свечи кисточкой, ветошью или сжатым воздухом.",
        "legend": [
            ("1", "Посадка свечи и кромка колодца в ГБЦ", C_ORANGE),
            ("2", "Продувочный пистолет / сжатый воздух", C_AIR),
            ("3", "Шестигранник свечи под ключ 21 мм", C_INK),
        ],
        "warn": "Песок и грязь из колодца при выкручивании свечи попадут прямо в цилиндр и оставят задиры на стенках.",
        "shot": "s3",
    },
    {
        "step": 4,
        "file": "step4.jpg",
        "title": "Выкручивание старой свечи",
        "foot": "Наденьте свечной ключ на 21 мм ровно по оси свечи, без перекоса. Сорвите свечу против часовой стрелки, полностью выкрутите и извлеките её.",
        "legend": [
            ("1", "Свечной ключ на 21 мм (ровно по оси)", C_ORANGE),
            ("2", "Вороток (рычаг вращения)", C_INK),
            ("3", "Резьбовой колодец цилиндра 1", C_INK),
            ("4", "Свеча цилиндра 2 (остаётся на месте)", C_INK),
        ],
        "warn": "Перекос ключа при срыве расколет керамический изолятор — осколки попадут в цилиндр.",
        "shot": "s4",
    },
    {
        "step": 5,
        "file": "step5_install.jpg",
        "title": "Установка новой свечи от руки",
        "foot": "Проверьте зазор новой свечи, вставьте её в резиновый держатель ключа, аккуратно опустите в колодец и закрутите строго вручную до упора.",
        "legend": [
            ("1", "Новая свеча зажигания (чистый изолятор)", C_GREEN),
            ("2", "Открытый резьбовой колодец цилиндра 1", C_ORANGE),
            ("3", "Установленная свеча цилиндра 2", C_INK),
        ],
        "warn": "Никогда не наживляйте свечу воротком с рычагом — так легко сорвать резьбу в алюминиевой ГБЦ.",
        "shot": "s5",
    },
    {
        "step": 6,
        "file": "step6_finish.jpg",
        "title": "Затяжка и подключение провода",
        "foot": "Вставьте вороток в ключ и дотяните свечу на 1/2–2/3 оборота для обжатия кольца. Наденьте провод до щелчка и повторите шаги 2–6 для цилиндров 2–4.",
        "legend": [
            ("1", "Свечной ключ 21 мм: доворот 1/2–2/3 об.", C_ORANGE),
            ("2", "Резиновый колпачок провода цилиндра 1", C_GREEN),
            ("3", "Контактный вывод новой свечи", C_INK),
        ],
        "warn": "Не перетягивайте свечу: чрезмерное усилие вытягивает резьбу ГБЦ, а недотяжка вызывает утечку газов.",
        "shot": ("s6a", "s6b"),
    },
]


# ------------------------------------------------------------------ Image placement

def paste_render(card, draw, shot_name, shots, box):
    """Paste transparent Blender render centered in `box`, return UV->logical-px mapper."""
    vx0, vy0, vx1, vy1 = box
    draw_pill(draw, vx0, vy0, vx1 - vx0, vy1 - vy0, fill=C_VIEWPORT, outline=C_LINE, radius=10, width=1.4)

    img = Image.open(os.path.join(REND, shot_name + ".png")).convert("RGBA")
    iw, ih = img.size
    bw, bh = px(vx1 - vx0 - 4), px(vy1 - vy0 - 4)
    scale = min(bw / iw, bh / ih)
    nw, nh = int(round(iw * scale)), int(round(ih * scale))
    if (nw, nh) != (iw, ih):
        img = img.resize((nw, nh), Image.LANCZOS)

    ox_s = px(vx0) + (px(vx1 - vx0) - nw) // 2
    oy_s = px(vy0) + (px(vy1 - vy0) - nh) // 2
    card.paste(img, (ox_s, oy_s), img)

    pts = shots[shot_name]["points"]

    def to_px(key):
        v = pts.get(key)
        if v is None:
            return None
        if isinstance(v[0], list):
            return [((ox_s + q[0] * nw) / S, (oy_s + (1.0 - q[1]) * nh) / S) for q in v]
        return ((ox_s + v[0] * nw) / S, (oy_s + (1.0 - v[1]) * nh) / S)

    return to_px


# ------------------------------------------------------------------ Step composers

def compose_step(step_cfg, shots):
    card = Image.new("RGB", (W * S, H * S), C_PAPER)
    d = ImageDraw.Draw(card)
    num = step_cfg["step"]

    # Header band (y = 0..88)
    draw_pill(d, 32, 22, 128, 42, fill=C_LIME, outline=C_INK, radius=8, width=1.6)
    d.text(pt(96, 43), f"ШАГ 0{num} / 06", font=F_BADGE, fill=C_INK, anchor="mm")
    d.text(pt(176, 43), step_cfg["title"], font=F_TITLE, fill=C_INK, anchor="lm")

    # Right header: model tag + 6-segment step bar
    d.text(pt(1568, 28), "ВАЗ-2107 · 1.5L · Замена свечей зажигания", font=F_META, fill=C_MUTED, anchor="rt")
    bar_w, bar_gap = 34, 6
    bar_x0 = 1568 - (6 * bar_w + 5 * bar_gap)
    for idx in range(6):
        bx = bar_x0 + idx * (bar_w + bar_gap)
        col = C_ORANGE if (idx + 1) == num else (C_LIME if (idx + 1) < num else C_LINE)
        draw_pill(d, bx, 56, bar_w, 8, fill=col, outline=C_INK if (idx + 1) <= num else None, radius=4, width=0.8)
    d.line([pt(32, 86), pt(1568, 86)], fill=C_LINE, width=px(1.5))

    # Main illustration panel(s)
    main_box = (32, 104, 1132, 880)
    if num != 6:
        m = paste_render(card, d, step_cfg["shot"], shots, main_box)
        avoid_segs = []
        avoid_boxes = []

        if num == 1:
            pins = [
                {"num": "1", "target": m("plug1"), "prefer": (-48, -68), "badge_color": C_ORANGE},
                {"num": "2", "target": m("plug2"), "prefer": (-26, -74), "badge_color": C_INK},
                {"num": "3", "target": m("plug3"), "prefer": (20, -76),  "badge_color": C_INK},
                {"num": "4", "target": m("plug4"), "prefer": (64, -68),  "badge_color": C_INK},
                {"num": "5", "target": m("coil"),  "prefer": (66, 60),   "badge_color": C_INK},
                {"num": "6", "target": m("head"),  "prefer": (72, -62),  "badge_color": C_INK},
            ]
        elif num == 2:
            p_from, p_to = m("pull_from"), m("pull_to")
            b1 = draw_arrow(d, p_from, p_to, color=C_ORANGE, width=6.0, head_len=20, head_w=10,
                            label="Тянуть вдоль оси", label_side=-1)
            avoid_segs.append((p_from, p_to))
            if b1:
                avoid_boxes.append(b1)
            # Small wobble double-arrow near boot
            wob = m("wobble")
            w_arc = [(wob[0] + math.cos(a) * 34, wob[1] + math.sin(a) * 22)
                     for a in [math.radians(g) for g in range(-140, -35, 8)]]
            b2 = draw_projected_arc(d, w_arc, color=C_INK, width=3.5, label="Слегка покачивая",
                                    label_offset=(82, -16), double_head=True)
            if b2:
                avoid_boxes.append(b2)
            pins = [
                {"num": "1", "target": m("boot"),       "prefer": (-76, -52), "badge_color": C_GREEN},
                {"num": "2", "target": m("ceramic"),    "prefer": (-64, 72),  "badge_color": C_ORANGE},
                {"num": "3", "target": m("cable"),      "prefer": (-84, 34),  "badge_color": C_BURGUNDY},
                {"num": "4", "target": m("plug2_boot"), "prefer": (64, -74),  "badge_color": C_INK},
            ]
        elif num == 3:
            well_pt = m("well")
            outs = [m("air_out1"), m("air_out2"), m("air_out3")]
            draw_air_burst(d, well_pt, outs)
            for o in outs:
                avoid_segs.append((well_pt, o))
            lbl_box = (outs[0][0] - 10, outs[0][1] - 48)
            tw, th = text_wh(d, "Выдуть пыль наружу", F_ARROW_LBL)
            draw_pill(d, lbl_box[0] - tw * 0.5 - 8, lbl_box[1] - 16, tw + 16, 30,
                      fill=C_WHITE, outline=C_AIR, radius=6, width=2.0)
            d.text(pt(lbl_box[0], lbl_box[1] - 1), "Выдуть пыль наружу", font=F_ARROW_LBL, fill=C_AIR, anchor="mm")
            avoid_boxes.append((lbl_box[0] - tw * 0.5 - 8, lbl_box[1] - 16, lbl_box[0] + tw * 0.5 + 8, lbl_box[1] + 14))
            pins = [
                {"num": "1", "target": well_pt,          "prefer": (70, -76),  "badge_color": C_ORANGE},
                {"num": "2", "target": m("nozzle_body"), "prefer": (-88, -36), "badge_color": C_AIR},
                {"num": "3", "target": m("plug_hex"),    "prefer": (86, 46),   "badge_color": C_INK},
            ]
        elif num == 4:
            a_in, a_out = m("axis_in"), m("axis_out")
            draw_dashed_line(d, a_in, a_out, color=C_INK, width=2.4)
            avoid_segs.append((a_in, a_out))
            b_arc = draw_projected_arc(d, m("ccw_arc"), color=C_ORANGE, width=5.5,
                                       label="Против часовой", label_offset=(98, -76))
            if b_arc:
                avoid_boxes.append(b_arc)
            ef, et = m("extract_from"), m("extract_to")
            b_arr = draw_arrow(d, ef, et, color=C_ORANGE, width=5.5, head_len=18, head_w=9,
                               label="Выкрутить", label_side=1)
            avoid_segs.append((ef, et))
            if b_arr:
                avoid_boxes.append(b_arr)
            pins = [
                {"num": "1", "target": m("wrench_socket"), "prefer": (80, 56),   "badge_color": C_ORANGE},
                {"num": "2", "target": m("wrench_bar"),    "prefer": (78, -36),  "badge_color": C_INK},
                {"num": "3", "target": m("well"),          "prefer": (-34, 92),  "badge_color": C_INK},
                {"num": "4", "target": m("plug2"),         "prefer": (52, -74),  "badge_color": C_INK},
            ]
        elif num == 5:
            pf, pt_to = m("push_from"), m("push_to")
            b_arr = draw_arrow(d, pf, pt_to, color=C_ORANGE, width=5.5, head_len=18, head_w=9,
                               label="Опустить в колодец", label_side=-1)
            avoid_segs.append((pf, pt_to))
            if b_arr:
                avoid_boxes.append(b_arr)
            b_arc = draw_projected_arc(d, m("cw_arc"), color=C_GREEN, width=5.0,
                                       label="От руки до упора", label_offset=(12, 42))
            if b_arc:
                avoid_boxes.append(b_arc)
            pins = [
                {"num": "1", "target": m("new_ceramic"), "prefer": (-76, -64), "badge_color": C_GREEN},
                {"num": "2", "target": m("port"),        "prefer": (96, 54),   "badge_color": C_ORANGE},
                {"num": "3", "target": m("plug2_new"),   "prefer": (56, -78),  "badge_color": C_INK},
            ]
        place_and_draw_pins(d, pins, main_box, avoid_segs=avoid_segs, avoid_boxes=avoid_boxes)
    else:
        # Step 6: side-by-side panels A and B
        box_a = (32, 104, 574, 880)
        box_b = (590, 104, 1132, 880)
        ma = paste_render(card, d, "s6a", shots, box_a)
        mb = paste_render(card, d, "s6b", shots, box_b)

        # Panel A sub-headers
        draw_pill(d, 48, 120, 290, 34, fill=C_WHITE, outline=C_LINE, radius=7, width=1.2)
        d.text(pt(62, 137), "А. Затяжка ключом 21 мм", font=F_SMALL_B, fill=C_INK, anchor="lm")
        b_arc = draw_projected_arc(d, ma("cw_arc"), color=C_ORANGE, width=5.5,
                                   label="1/2–2/3 оборота", label_offset=(18, 56))
        pins_a = [
            {"num": "1", "target": ma("wrench_socket"), "prefer": (92, 18), "badge_color": C_ORANGE},
        ]
        place_and_draw_pins(d, pins_a, box_a, avoid_boxes=[b_arc] if b_arc else [])

        # Panel B sub-headers
        draw_pill(d, 606, 120, 316, 34, fill=C_WHITE, outline=C_LINE, radius=7, width=1.2)
        d.text(pt(620, 137), "Б. Подключение провода", font=F_SMALL_B, fill=C_INK, anchor="lm")
        # Keep arrow cleanly inside box_b (offset away from left panel divider)
        pf, pt_to = mb("push_from"), mb("push_to")
        if pf[0] < box_b[0] + 24:
            dx, dy = pt_to[0] - pf[0], pt_to[1] - pf[1]
            t_clamp = (box_b[0] + 24 - pf[0]) / (dx or 1.0)
            pf = (box_b[0] + 24, pf[1] + dy * max(0.0, min(0.8, t_clamp)))
        b_arr = draw_arrow(d, pf, pt_to, color=C_GREEN, width=5.5, head_len=18, head_w=9,
                           label="Надеть до упора", label_side=-1)
        draw_click_burst(d, mb("click"), label="До щелчка")
        pins_b = [
            {"num": "2", "target": mb("boot"),     "prefer": (76, -54), "badge_color": C_GREEN},
            {"num": "3", "target": mb("terminal"), "prefer": (72, 62),  "badge_color": C_INK},
        ]
        place_and_draw_pins(d, pins_b, box_b, avoid_segs=[(pf, pt_to)], avoid_boxes=[b_arr] if b_arr else [])

    # Right sidebar (x = 1152..1568, y = 104..880)
    sx, sy, sw = 1152, 104, 416
    draw_pill(d, sx, sy, sw, 776, fill=C_SIDEBAR_BG, outline=C_LINE, radius=10, width=1.4)
    ix, iy, iw = sx + 18, sy + 18, sw - 36

    # Section 1: Legend
    d.text(pt(ix, iy), "ОБОЗНАЧЕНИЯ", font=F_SEC_HDR, fill=C_MUTED, anchor="la")
    iy += 24
    leg_h = len(step_cfg["legend"]) * 32 + 16
    draw_pill(d, ix, iy, iw, leg_h, fill=C_WHITE, outline=C_LINE, radius=8, width=1.2)
    for idx, (pnum, lbl, col) in enumerate(step_cfg["legend"]):
        ry = iy + 22 + idx * 32
        d.ellipse([px(ix + 14), px(ry - 11), px(ix + 36), px(ry + 11)], fill=col)
        d.text(pt(ix + 25, ry - 0.5), pnum, font=F_SMALL_B, fill=C_WHITE, anchor="mm")
        d.text(pt(ix + 46, ry), lbl, font=F_SMALL, fill=C_INK, anchor="lm")
    iy += leg_h + 18

    # Section 2: Step-specific technical diagram / checklist
    iy = SIDEBAR_DRAWERS[num](d, ix, iy, iw)
    iy += 8

    # Section 3: Warning box pinned near bottom of sidebar
    warn_lines = wrap_lines(d, step_cfg["warn"], F_SMALL, iw - 28)
    wh = 38 + len(warn_lines) * 22 + 14
    wy = 880 - 18 - wh
    draw_pill(d, ix, wy, iw, wh, fill=C_BURG_BG, outline=C_BURG_BORDER, radius=8, width=1.5)
    d.text(pt(ix + 14, wy + 12), "ВНИМАНИЕ", font=F_SEC_HDR, fill=C_BURGUNDY, anchor="la")
    for i, ln in enumerate(warn_lines):
        d.text(pt(ix + 14, wy + 36 + i * 22), ln, font=F_SMALL, fill=C_INK, anchor="la")

    # Bottom summary strip (y = 896..982)
    draw_pill(d, 32, 896, 1536, 84, fill=C_WHITE, outline=C_LINE, radius=10, width=1.4)
    d.rectangle([px(32), px(896), px(40), px(980)], fill=C_ORANGE)
    d.text(pt(58, 912), "Действие:", font=F_FOOT_B, fill=C_ORANGE, anchor="la")
    foot_lines = wrap_lines(d, step_cfg["foot"], F_FOOT, 1390)
    for i, ln in enumerate(foot_lines[:2]):
        d.text(pt(164, 912 + i * 28), ln, font=F_FOOT, fill=C_INK, anchor="la")

    return card.resize((W, H), Image.LANCZOS)


def main():
    with open(os.path.join(REND, "shots.json"), encoding="utf-8") as f:
        shots = json.load(f)["shots"]

    cards = []
    for cfg in STEPS:
        im = compose_step(cfg, shots)
        out_path = os.path.join(OUT_JPG, cfg["file"])
        im.save(out_path, "JPEG", quality=94, subsampling=0, optimize=True)
        cards.append(im)
        print("WROTE", out_path)

    # 2x3 contact sheet at 800x500 per card -> 1600x1500
    tw, th = 800, 500
    sheet = Image.new("RGB", (tw * 2, th * 3), (235, 232, 224))
    for idx, im in enumerate(cards):
        col, row = idx % 2, idx // 2
        sheet.paste(im.resize((tw, th), Image.LANCZOS), (col * tw, row * th))
    sheet.save(CONTACT_PATH, "PNG", optimize=True)
    print("WROTE", CONTACT_PATH)


if __name__ == "__main__":
    main()
