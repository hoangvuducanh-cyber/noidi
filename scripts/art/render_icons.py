#!/usr/bin/env python3
"""
Render all hand-written SVG icons in scripts/art/icons-src/*.svg to crisp
transparent PNGs using headless Chromium (Playwright), and build a contact
sheet at scripts/art/icons-sheet.png showing every icon on #fffaf0 and #171e19
at both large and 24px preview sizes.
"""

from __future__ import annotations

import io
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SRC_DIR = ROOT / "scripts" / "art" / "icons-src"
ICONS_DIR = ROOT / "public" / "icons"
MASCOT_DIR = ROOT / "public" / "mascot"
SHEET_PATH = ROOT / "scripts" / "art" / "icons-sheet.png"

ICON_NAMES = [
    "home",
    "review",
    "mic",
    "library",
    "notebook",
    "flame",
    "gear",
    "level",
    "music",
    "music-off",
    "read",
    "play",
    "check",
    "lock",
    "game",
    "chat",
    "target",
    "clock",
    "calendar",
    "heart",
    "sparkle",
]

MASCOT_NAMES = [
    "fire",
    "trophy",
    "100",
    "star",
    "sparkles",
    "seedling",
    "tree",
    "book",
    "headphone",
    "speak",
]


def save_optimized_png(png_bytes: bytes, out_path: Path, max_kb: int = 120) -> int:
    img = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True, compress_level=9)
    data = buf.getvalue()
    if len(data) > max_kb * 1024:
        q = img.quantize(colors=256, method=Image.Quantize.FASTOCTREE)
        buf = io.BytesIO()
        q.save(buf, format="PNG", optimize=True, compress_level=9)
        data = buf.getvalue()
    out_path.write_bytes(data)
    return len(data)


def render_all() -> list[tuple[str, Path, int]]:
    jobs: list[tuple[str, Path, int]] = []
    for name in ICON_NAMES:
        jobs.append((name, ICONS_DIR / f"{name}.png", 192))
    for name in MASCOT_NAMES:
        jobs.append((name, MASCOT_DIR / f"{name}.png", 256))

    missing = [name for name, _, _ in jobs if not (SRC_DIR / f"{name}.svg").exists()]
    if missing:
        raise FileNotFoundError(f"Missing SVG sources: {missing}")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(device_scale_factor=1)
        page = context.new_page()

        for name, out_path, size in jobs:
            svg_text = (SRC_DIR / f"{name}.svg").read_text(encoding="utf-8")
            page.set_viewport_size({"width": size, "height": size})
            html = (
                "<!doctype html><html><head><style>"
                "html,body{margin:0;padding:0;width:100%;height:100%;background:transparent;overflow:hidden;}"
                "svg{display:block;width:100%;height:100%;}"
                "</style></head><body>"
                f"{svg_text}"
                "</body></html>"
            )
            page.set_content(html)
            raw = page.screenshot(omit_background=True, type="png")
            nbytes = save_optimized_png(raw, out_path)
            print(f"[svg->png] {out_path.relative_to(ROOT)}: {size}x{size}, {nbytes / 1024:.1f} KB")

        browser.close()
    return jobs


def build_contact_sheet(jobs: list[tuple[str, Path, int]]) -> None:
    """Build contact sheet with each icon on #fffaf0 and #171e19 at both 64px and 24px."""
    cols = 6
    rows = math.ceil(len(jobs) / cols)
    pad = 10
    big = 64
    small = 24
    # Each tile shows: [light 64px | light 24px] [dark 64px | dark 24px] + label
    tile_w = (big + small + 14) * 2 + 12
    tile_h = big + 28
    sheet_w = cols * tile_w + pad * 2
    sheet_h = rows * tile_h + pad * 2 + 28

    sheet = Image.new("RGB", (sheet_w, sheet_h), (46, 42, 38))
    draw = ImageDraw.Draw(sheet)
    draw.text((pad, 8), "SVG Icon Contact Sheet — #fffaf0 (light) & #171e19 (dark) at 64px + 24px", fill=(255, 250, 240))

    light_col = (0xFF, 0xFA, 0xF0, 255)
    dark_col = (0x17, 0x1E, 0x19, 255)

    for idx, (name, out_path, size) in enumerate(jobs):
        r = idx // cols
        c = idx % cols
        x0 = pad + c * tile_w
        y0 = pad + 26 + r * tile_h

        im = Image.open(out_path).convert("RGBA")
        im_big = im.resize((big, big), Image.Resampling.LANCZOS)
        im_small = im.resize((small, small), Image.Resampling.LANCZOS)

        half_w = big + small + 14
        # Light panel
        l_panel = Image.new("RGBA", (half_w, big + 6), light_col)
        l_panel.alpha_composite(im_big, (3, 3))
        l_panel.alpha_composite(im_small, (big + 8, (big + 6 - small) // 2))
        sheet.paste(l_panel.convert("RGB"), (x0, y0))

        # Dark panel
        d_panel = Image.new("RGBA", (half_w, big + 6), dark_col)
        d_panel.alpha_composite(im_big, (3, 3))
        d_panel.alpha_composite(im_small, (big + 8, (big + 6 - small) // 2))
        sheet.paste(d_panel.convert("RGB"), (x0 + half_w + 4, y0))

        tag = "icons" if size == 192 else "mascot"
        draw.text((x0 + 2, y0 + big + 9), f"{tag}/{name} ({size})", fill=(235, 228, 215))

    SHEET_PATH.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(SHEET_PATH)
    print(f"[sheet] {SHEET_PATH.relative_to(ROOT)} ({len(jobs)} icons)")


def main() -> int:
    jobs = render_all()
    build_contact_sheet(jobs)
    return 0


if __name__ == "__main__":
    sys.exit(main())
