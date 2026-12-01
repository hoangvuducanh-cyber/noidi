#!/usr/bin/env python3
"""
Post-processing pipeline for Nói Đi xianxia art assets.
Uses Python 3 + Pillow only (no extra dependencies).

Subcommands:
  cutout  <in> <out> --size 256 --max-kb 70 [--chroma-holes]
  cloud   <in> <out> --width 600 --height 240 --max-kb 60
  hero    <in> <out> --width 1170 --height 660 --max-kb 220
  sheet   <dir> <out_png> [--cols 5] [--thumb 128]
  check   <dir> --max-kb 70 [--size 256]
"""

from __future__ import annotations

import argparse
import collections
import io
import math
import os
import sys
from pathlib import Path
from typing import Iterable

from PIL import Image, ImageFilter


def color_dist(a: tuple[int, int, int], b: tuple[int, int, int]) -> float:
    dr = a[0] - b[0]
    dg = a[1] - b[1]
    db = a[2] - b[2]
    return math.sqrt(dr * dr + dg * dg + db * db)


def is_magenta_bg(r: int, g: int, b: int) -> bool:
    return r >= 165 and b >= 165 and g <= 110 and (r - g) >= 85 and (b - g) >= 85


def sample_border_bg(img: Image.Image) -> tuple[int, int, int]:
    """Median RGB of corner patches to detect flat background color."""
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    pts: list[tuple[int, int, int]] = []
    margin = max(2, min(12, w // 40, h // 40))
    corners = [
        (0, 0),
        (w - margin, 0),
        (0, h - margin),
        (w - margin, h - margin),
    ]
    for cx, cy in corners:
        for y in range(cy, min(h, cy + margin)):
            for x in range(cx, min(w, cx + margin)):
                pts.append(px[x, y])
    rs = sorted(p[0] for p in pts)
    gs = sorted(p[1] for p in pts)
    bs = sorted(p[2] for p in pts)
    mid = len(pts) // 2
    return (rs[mid], gs[mid], bs[mid])


def has_transparent_corners(img: Image.Image) -> bool:
    if img.mode != "RGBA":
        return False
    w, h = img.size
    px = img.load()
    corners = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    return all(px[x, y][3] == 0 for x, y in corners)


def flood_fill_cutout(
    img: Image.Image,
    bg_rgb: tuple[int, int, int],
    tol: float = 72.0,
    soft_band: float = 48.0,
    chroma_holes: bool = True,
) -> Image.Image:
    """Remove flat background via border flood-fill + optional chroma holes + edge de-fringing."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    magenta_mode = is_magenta_bg(*bg_rgb)
    bg_mask = bytearray(w * h)  # 1 = definitely background

    def matches_bg(r: int, g: int, b: int, extra: float = 0.0) -> bool:
        d = color_dist((r, g, b), bg_rgb)
        if d <= tol + extra:
            return True
        if magenta_mode:
            # High-saturation magenta/pink near pure chroma key
            rg = r - g
            bg_diff = b - g
            if rg > 70 and bg_diff > 65 and abs(r - b) < 75 and g < 135:
                return True
        return False

    q: collections.deque[tuple[int, int]] = collections.deque()

    # Seed from all border pixels matching background
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if matches_bg(r, g, b, extra=18.0):
                idx = y * w + x
                if not bg_mask[idx]:
                    bg_mask[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if matches_bg(r, g, b, extra=18.0):
                idx = y * w + x
                if not bg_mask[idx]:
                    bg_mask[idx] = 1
                    q.append((x, y))

    # BFS flood fill from borders
    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not bg_mask[idx]:
                    r, g, b, _ = px[nx, ny]
                    if matches_bg(r, g, b):
                        bg_mask[idx] = 1
                        q.append((nx, ny))

    # Optional interior chroma holes (e.g., enclosed gaps between arms/ribbons)
    if chroma_holes and magenta_mode:
        for y in range(h):
            row = y * w
            for x in range(w):
                if not bg_mask[row + x]:
                    r, g, b, _ = px[x, y]
                    # Strict threshold so interior rosy cheeks/hearts are untouched
                    if color_dist((r, g, b), bg_rgb) <= 58.0 or (
                        r >= 195 and b >= 190 and g <= 75 and abs(r - b) <= 45
                    ):
                        bg_mask[row + x] = 1

    # Build alpha channel and collect 1-2px fringe around background
    alpha = bytearray(w * h)
    for i in range(w * h):
        alpha[i] = 0 if bg_mask[i] else 255

    # Identify edge pixels (up to 2px inward from background) for soft matting & spill removal
    dist_map = bytearray([3] * (w * h))
    edge_q: collections.deque[tuple[int, int]] = collections.deque()
    for y in range(h):
        row = y * w
        for x in range(w):
            if bg_mask[row + x]:
                dist_map[row + x] = 0
                edge_q.append((x, y))

    while edge_q:
        x, y = edge_q.popleft()
        d_cur = dist_map[y * w + x]
        if d_cur >= 2:
            continue
        nd = d_cur + 1
        for nx, ny in (
            (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1),
            (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1), (x + 1, y + 1),
        ):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if dist_map[idx] > nd:
                    dist_map[idx] = nd
                    edge_q.append((nx, ny))

    # De-fringe and despill edge pixels
    br, bg_g, bb = bg_rgb
    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            if bg_mask[idx]:
                px[x, y] = (0, 0, 0, 0)
                continue

            d_edge = dist_map[idx]
            if d_edge <= 2:
                r, g, b, _ = px[x, y]
                c_dist = color_dist((r, g, b), bg_rgb)
                a = 255

                if magenta_mode:
                    # Measure magenta excess
                    mag_excess = min(r, b) - g
                    if d_edge == 1 and (c_dist < tol + soft_band or mag_excess > 35):
                        # Soft alpha ramp based on distance from background
                        t = max(0.0, min(1.0, (c_dist - tol * 0.7) / (soft_band + 35.0)))
                        if mag_excess > 70 and abs(r - b) < 70:
                            t = min(t, max(0.0, 1.0 - (mag_excess - 55.0) / 90.0))
                        a = int(round(t * 255))
                        if a <= 10:
                            px[x, y] = (0, 0, 0, 0)
                            continue
                        # Un-premultiply background color out of pixel
                        af = a / 255.0
                        ur = int(max(0, min(255, round((r - (1.0 - af) * br) / af))))
                        ug = int(max(0, min(255, round((g - (1.0 - af) * bg_g) / af))))
                        ub = int(max(0, min(255, round((b - (1.0 - af) * bb) / af))))
                        r, g, b = ur, ug, ub

                    # Spill suppression for magenta fringe on edge pixels (1-2px)
                    if min(r, b) > g + 16:
                        excess = min(r, b) - g
                        strength = 0.85 if d_edge == 1 else 0.5
                        cut = int(round(excess * strength))
                        r = max(g, r - cut)
                        b = max(g, b - cut)
                else:
                    if d_edge == 1 and c_dist < tol + soft_band:
                        t = max(0.0, min(1.0, (c_dist - tol * 0.7) / soft_band))
                        a = int(round(t * 255))
                        if a <= 10:
                            px[x, y] = (0, 0, 0, 0)
                            continue
                        af = a / 255.0
                        r = int(max(0, min(255, round((r - (1.0 - af) * br) / af))))
                        g = int(max(0, min(255, round((g - (1.0 - af) * bg_g) / af))))
                        b = int(max(0, min(255, round((b - (1.0 - af) * bb) / af))))

                px[x, y] = (r, g, b, a)

    return rgba


def trim_and_pad_square(img: Image.Image, target_size: int, pad_ratio: float = 0.055) -> Image.Image:
    """Trim transparent borders, center on a square canvas with padding, resize cleanly."""
    rgba = img.convert("RGBA")
    alpha = rgba.getchannel("A")
    # Threshold faint noise pixels when computing bounding box
    mask = alpha.point(lambda a: 255 if a > 12 else 0)
    bbox = mask.getbbox()
    if not bbox:
        return Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))

    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    inner_max = int(round(target_size * (1.0 - 2.0 * pad_ratio)))
    scale = min(inner_max / cw, inner_max / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    # Premultiply alpha before Lanczos resize so transparent pixels never bleed dark/pink halos
    r, g, b, a = cropped.split()
    premul = Image.new("RGBA", cropped.size)
    cpx = cropped.load()
    ppx = premul.load()
    for y in range(ch):
        for x in range(cw):
            cr, cg, cb, ca = cpx[x, y]
            if ca == 0:
                ppx[x, y] = (0, 0, 0, 0)
            elif ca == 255:
                ppx[x, y] = (cr, cg, cb, 255)
            else:
                ppx[x, y] = (
                    (cr * ca + 127) // 255,
                    (cg * ca + 127) // 255,
                    (cb * ca + 127) // 255,
                    ca,
                )

    resized_p = premul.resize((nw, nh), Image.Resampling.LANCZOS)
    rpx = resized_p.load()
    unpremul = Image.new("RGBA", (nw, nh))
    upx = unpremul.load()
    for y in range(nh):
        for x in range(nw):
            pr, pg, pb, pa = rpx[x, y]
            if pa <= 4:
                upx[x, y] = (0, 0, 0, 0)
            elif pa == 255:
                upx[x, y] = (pr, pg, pb, 255)
            else:
                upx[x, y] = (
                    min(255, (pr * 255 + pa // 2) // pa),
                    min(255, (pg * 255 + pa // 2) // pa),
                    min(255, (pb * 255 + pa // 2) // pa),
                    pa,
                )

    canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    ox = (target_size - nw) // 2
    oy = (target_size - nh) // 2
    canvas.paste(unpremul, (ox, oy))
    return canvas


def save_optimized_png(img: Image.Image, out_path: Path, max_kb: int) -> int:
    """Save RGBA PNG under max_kb using lossless first, then high-quality RGBA quantization."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    max_bytes = max_kb * 1024

    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True, compress_level=9)
    data = buf.getvalue()
    if len(data) <= max_bytes:
        out_path.write_bytes(data)
        return len(data)

    # Quantize preserving smooth alpha with FASTOCTREE
    for colors in (256, 224, 192, 160, 128, 96):
        q = img.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
        buf = io.BytesIO()
        q.save(buf, format="PNG", optimize=True, compress_level=9)
        data = buf.getvalue()
        if len(data) <= max_bytes:
            out_path.write_bytes(data)
            return len(data)

    # Fallback: write smallest achieved
    out_path.write_bytes(data)
    return len(data)


def process_cutout(
    in_path: Path,
    out_path: Path,
    size: int,
    max_kb: int,
    chroma_holes: bool,
    tol: float,
) -> None:
    img = Image.open(in_path)
    if has_transparent_corners(img):
        cut = img.convert("RGBA")
    else:
        bg = sample_border_bg(img)
        cut = flood_fill_cutout(img, bg, tol=tol, chroma_holes=chroma_holes)

    final = trim_and_pad_square(cut, size)
    # Double check corners are alpha 0
    fpx = final.load()
    for cx, cy in ((0, 0), (size - 1, 0), (0, size - 1), (size - 1, size - 1)):
        if fpx[cx, cy][3] != 0:
            fpx[cx, cy] = (0, 0, 0, 0)

    nbytes = save_optimized_png(final, out_path, max_kb)
    print(f"[cutout] {out_path.name}: {size}x{size}, {nbytes / 1024:.1f} KB")


def process_cloud(in_path: Path, out_path: Path, width: int, height: int, max_kb: int) -> None:
    """Extract a soft transparent cloud sprite from a black-background image."""
    img = Image.open(in_path).convert("RGB")
    w, h = img.size
    px = img.load()

    rgba = Image.new("RGBA", (w, h))
    rpx = rgba.load()

    # Estimate black floor from corners
    bg = sample_border_bg(img)
    floor = max(bg[0], bg[1], bg[2], 14)

    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            m = max(r, g, b)
            if m <= floor:
                rpx[x, y] = (0, 0, 0, 0)
                continue
            # Smooth luminance alpha
            a_f = min(1.0, (m - floor) / (255.0 - floor))
            # Gentle gamma for soft wispy edges
            a_f = math.pow(a_f, 0.88)
            a = int(round(a_f * 255))
            if a <= 3:
                rpx[x, y] = (0, 0, 0, 0)
                continue
            # Un-premultiply from black so wispy cloud edges stay luminous, not grey
            ur = min(255, int(round(r / a_f)))
            ug = min(255, int(round(g / a_f)))
            ub = min(255, int(round(b / a_f)))
            # Keep color bright and airy
            ur = max(ur, 225)
            ug = max(ug, 232)
            ub = max(ub, 244)
            rpx[x, y] = (ur, ug, ub, a)

    # Fade very outer 4% border smoothly to 0 so cloud never hard-clips
    edge_x = max(8, w // 25)
    edge_y = max(8, h // 20)
    for y in range(h):
        fy = min(1.0, y / edge_y, (h - 1 - y) / edge_y)
        for x in range(w):
            fx = min(1.0, x / edge_x, (w - 1 - x) / edge_x)
            f = fx * fy
            if f < 1.0:
                r, g, b, a = rpx[x, y]
                rpx[x, y] = (r, g, b, int(round(a * f)))

    # Trim and fit into target width x height with slight padding
    alpha = rgba.getchannel("A")
    bbox = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:
        rgba = rgba.crop(bbox)

    cw, ch = rgba.size
    inner_w = int(width * 0.94)
    inner_h = int(height * 0.90)
    scale = min(inner_w / cw, inner_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = rgba.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    canvas.paste(resized, ((width - nw) // 2, (height - nh) // 2))
    nbytes = save_optimized_png(canvas, out_path, max_kb)
    print(f"[cloud] {out_path.name}: {width}x{height}, {nbytes / 1024:.1f} KB")


def process_hero(in_path: Path, out_path: Path, width: int, height: int, max_kb: int) -> None:
    """Cover-resize hero background to exact dimensions and export optimized WebP."""
    img = Image.open(in_path).convert("RGB")
    iw, ih = img.size
    target_ar = width / height
    src_ar = iw / ih

    if src_ar > target_ar:
        # Wider than target: crop left/right gently (keep right focal area slightly biased)
        new_w = int(round(ih * target_ar))
        left = (iw - new_w) // 2
        img = img.crop((left, 0, left + new_w, ih))
    else:
        new_h = int(round(iw / target_ar))
        top = (ih - new_h) // 2
        img = img.crop((0, top, iw, top + new_h))

    resized = img.resize((width, height), Image.Resampling.LANCZOS)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    max_bytes = max_kb * 1024

    for q in (88, 84, 80, 76, 72, 68, 62):
        buf = io.BytesIO()
        resized.save(buf, format="WEBP", quality=q, method=6)
        data = buf.getvalue()
        if len(data) <= max_bytes:
            out_path.write_bytes(data)
            print(f"[hero] {out_path.name}: {width}x{height}, q={q}, {len(data) / 1024:.1f} KB")
            return

    out_path.write_bytes(data)
    print(f"[hero] {out_path.name}: {width}x{height}, fallback {len(data) / 1024:.1f} KB")


def make_sheet(folder: Path, out_png: Path, cols: int, thumb: int) -> None:
    """Composite every PNG in folder onto BOTH #181d27 and #f8f6f1 side-by-side for halo inspection."""
    files = sorted(p for p in folder.glob("*.png"))
    if not files:
        print("No PNGs found.")
        return

    cell_w = thumb * 2 + 12
    cell_h = thumb + 24
    rows = math.ceil(len(files) / cols)
    sheet = Image.new("RGB", (cols * cell_w + 12, rows * cell_h + 12), (40, 44, 52))

    dark_bg = Image.new("RGBA", (thumb, thumb), (0x18, 0x1D, 0x27, 255))
    light_bg = Image.new("RGBA", (thumb, thumb), (0xF8, 0xF6, 0xF1, 255))

    for idx, p in enumerate(files):
        r = idx // cols
        c = idx % cols
        x0 = 6 + c * cell_w
        y0 = 6 + r * cell_h

        im = Image.open(p).convert("RGBA")
        im.thumbnail((thumb, thumb), Image.Resampling.LANCZOS)

        d_tile = dark_bg.copy()
        d_tile.alpha_composite(im, ((thumb - im.width) // 2, (thumb - im.height) // 2))
        l_tile = light_bg.copy()
        l_tile.alpha_composite(im, ((thumb - im.width) // 2, (thumb - im.height) // 2))

        sheet.paste(d_tile.convert("RGB"), (x0, y0))
        sheet.paste(l_tile.convert("RGB"), (x0 + thumb + 4, y0))

    out_png.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_png)
    print(f"[sheet] {out_png} ({len(files)} sprites)")


def check_dir(folder: Path, max_kb: int, expected_size: int | None) -> int:
    errs = 0
    for p in sorted(folder.glob("*.png")):
        im = Image.open(p)
        kb = p.stat().st_size / 1024.0
        w, h = im.size
        rgba = im.convert("RGBA")
        px = rgba.load()
        corners = [px[0, 0][3], px[w - 1, 0][3], px[0, h - 1][3], px[w - 1, h - 1][3]]
        bad: list[str] = []
        if kb > max_kb:
            bad.append(f"size {kb:.1f}KB > {max_kb}KB")
        if expected_size and (w != expected_size or h != expected_size):
            bad.append(f"dim {w}x{h} != {expected_size}x{expected_size}")
        if any(a != 0 for a in corners):
            bad.append(f"corners alpha={corners}")
        if bad:
            print(f"FAIL {p.name}: {', '.join(bad)}")
            errs += 1
        else:
            print(f"OK   {p.name}: {w}x{h}, {kb:.1f} KB, corners alpha=0")
    return errs


def main() -> int:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_cut = sub.add_parser("cutout")
    p_cut.add_argument("input", type=Path)
    p_cut.add_argument("output", type=Path)
    p_cut.add_argument("--size", type=int, default=256)
    p_cut.add_argument("--max-kb", type=int, default=70)
    p_cut.add_argument("--tol", type=float, default=72.0)
    p_cut.add_argument("--no-chroma-holes", action="store_true")

    p_cloud = sub.add_parser("cloud")
    p_cloud.add_argument("input", type=Path)
    p_cloud.add_argument("output", type=Path)
    p_cloud.add_argument("--width", type=int, default=600)
    p_cloud.add_argument("--height", type=int, default=240)
    p_cloud.add_argument("--max-kb", type=int, default=60)

    p_hero = sub.add_parser("hero")
    p_hero.add_argument("input", type=Path)
    p_hero.add_argument("output", type=Path)
    p_hero.add_argument("--width", type=int, default=1170)
    p_hero.add_argument("--height", type=int, default=660)
    p_hero.add_argument("--max-kb", type=int, default=220)

    p_sheet = sub.add_parser("sheet")
    p_sheet.add_argument("folder", type=Path)
    p_sheet.add_argument("output", type=Path)
    p_sheet.add_argument("--cols", type=int, default=5)
    p_sheet.add_argument("--thumb", type=int, default=128)

    p_chk = sub.add_parser("check")
    p_chk.add_argument("folder", type=Path)
    p_chk.add_argument("--max-kb", type=int, default=70)
    p_chk.add_argument("--size", type=int, default=None)

    args = ap.parse_args()
    if args.cmd == "cutout":
        process_cutout(args.input, args.output, args.size, args.max_kb, not args.no_chroma_holes, args.tol)
    elif args.cmd == "cloud":
        process_cloud(args.input, args.output, args.width, args.height, args.max_kb)
    elif args.cmd == "hero":
        process_hero(args.input, args.output, args.width, args.height, args.max_kb)
    elif args.cmd == "sheet":
        make_sheet(args.folder, args.output, args.cols, args.thumb)
    elif args.cmd == "check":
        return 1 if check_dir(args.folder, args.max_kb, args.size) else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
