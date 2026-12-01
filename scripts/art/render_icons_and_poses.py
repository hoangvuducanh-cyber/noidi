#!/usr/bin/env python3
"""
Renders high-detail 2.5D xianxia game icons and character pose composites
using Playwright Chromium (native 8-bit alpha, multi-stop metallic/jade shading)
and Pillow optimization from cutout.py.
"""

from __future__ import annotations

import base64
import sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from cutout import save_optimized_png  # noqa: E402

HIRES_DIR = Path(
    r"C:\Users\Admin\.gemini\antigravity-cli\brain\9cc9fbd9-a5c0-4e6e-a8fd-b0e9892319e9\scratch\hires"
)


def b64_img(path: Path) -> str:
    data = path.read_bytes()
    return "data:image/png;base64," + base64.b64encode(data).decode("ascii")


COMMON_DEFS = """
  <defs>
    <!-- Antique Gold metallic gradients -->
    <linearGradient id="goldV" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff4b8"/>
      <stop offset="28%" stop-color="#f9c846"/>
      <stop offset="68%" stop-color="#d98a12"/>
      <stop offset="100%" stop-color="#8f4c06"/>
    </linearGradient>
    <linearGradient id="goldD" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff6c4"/>
      <stop offset="35%" stop-color="#f7be38"/>
      <stop offset="75%" stop-color="#c97a0e"/>
      <stop offset="100%" stop-color="#7c3d05"/>
    </linearGradient>
    <linearGradient id="goldRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff8d6"/>
      <stop offset="50%" stop-color="#f5b731"/>
      <stop offset="100%" stop-color="#9e5807"/>
    </linearGradient>
    <!-- Translucent Celestial Jade -->
    <linearGradient id="jadeD" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#c9fff0"/>
      <stop offset="30%" stop-color="#4ee6b8"/>
      <stop offset="72%" stop-color="#14a37f"/>
      <stop offset="100%" stop-color="#095c4d"/>
    </linearGradient>
    <radialGradient id="jadeOrb" cx="35%" cy="30%" r="68%">
      <stop offset="0%" stop-color="#e3fff8"/>
      <stop offset="35%" stop-color="#5ff2c5"/>
      <stop offset="72%" stop-color="#159f7c"/>
      <stop offset="100%" stop-color="#084c42"/>
    </radialGradient>
    <!-- Celestial Blue -->
    <linearGradient id="skyD" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#d8f4ff"/>
      <stop offset="32%" stop-color="#5cc5ff"/>
      <stop offset="72%" stop-color="#2272d9"/>
      <stop offset="100%" stop-color="#123978"/>
    </linearGradient>
    <radialGradient id="skyOrb" cx="36%" cy="28%" r="70%">
      <stop offset="0%" stop-color="#eefaff"/>
      <stop offset="40%" stop-color="#60c8ff"/>
      <stop offset="80%" stop-color="#1e63c5"/>
      <stop offset="100%" stop-color="#0e2c63"/>
    </radialGradient>
    <!-- Warm Peach / Vermilion Seal -->
    <linearGradient id="peachD" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffe5c4"/>
      <stop offset="40%" stop-color="#ff9b6a"/>
      <stop offset="82%" stop-color="#de4b39"/>
      <stop offset="100%" stop-color="#8c1d18"/>
    </linearGradient>
    <linearGradient id="crimsonD" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ff7a6b"/>
      <stop offset="45%" stop-color="#e0312d"/>
      <stop offset="100%" stop-color="#8c1118"/>
    </linearGradient>
    <!-- Paper / Ivory -->
    <linearGradient id="paperD" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fffdf2"/>
      <stop offset="55%" stop-color="#fbe7b0"/>
      <stop offset="100%" stop-color="#e0b25c"/>
    </linearGradient>
    <linearGradient id="woodD" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#a86438"/>
      <stop offset="50%" stop-color="#6e3a1c"/>
      <stop offset="100%" stop-color="#3d1e0d"/>
    </linearGradient>
    <!-- Soft inner drop shadow for 2.5D depth (never bleeds outside canvas) -->
    <filter id="ds" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="8" stdDeviation="6" flood-color="#0b1220" flood-opacity="0.34"/>
    </filter>
    <filter id="glowGold" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="8" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="glowCyan" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="7" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
"""


def wrap_svg(body: str, size: int = 512) -> str:
    return f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
html,body{{margin:0;padding:0;width:{size}px;height:{size}px;background:transparent;overflow:hidden;}}
svg{{display:block;width:{size}px;height:{size}px;}}
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="{size}" height="{size}">
{COMMON_DEFS}
{body}
</svg>
</body></html>"""


# ---------------- ICONS & OBJECTS ----------------

def svg_fire() -> str:
    return wrap_svg("""
  <defs>
    <linearGradient id="flBlue" x1="0.5" y1="0" x2="0.5" y2="1">
      <stop offset="0%" stop-color="#a8f5ff"/>
      <stop offset="35%" stop-color="#38b6ff"/>
      <stop offset="75%" stop-color="#1b5fd1"/>
      <stop offset="100%" stop-color="#132f7a"/>
    </linearGradient>
    <linearGradient id="flGold" x1="0.5" y1="0" x2="0.5" y2="1">
      <stop offset="0%" stop-color="#fffbe0"/>
      <stop offset="35%" stop-color="#ffd54f"/>
      <stop offset="72%" stop-color="#ff7b1c"/>
      <stop offset="100%" stop-color="#d9381e"/>
    </linearGradient>
    <radialGradient id="flCore" cx="50%" cy="62%" r="48%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="45%" stop-color="#fff099"/>
      <stop offset="100%" stop-color="#ff8c1a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g filter="url(#ds)">
    <!-- Outer celestial blue spirit flame -->
    <path d="M258,42 C292,102 346,136 376,204 C408,274 398,370 338,422 C294,460 218,464 170,424 C112,374 102,282 134,212 C152,174 178,150 184,116 C206,136 210,164 212,176 C214,124 234,78 258,42 Z"
          fill="url(#flBlue)" stroke="#d9fbff" stroke-width="10" stroke-linejoin="round"/>
    <!-- Left blue wisp curl -->
    <path d="M138,242 C108,212 104,168 128,136 C126,170 144,188 164,200 Z" fill="url(#flBlue)" stroke="#b8f4ff" stroke-width="6" stroke-linejoin="round"/>
    <!-- Right blue wisp curl -->
    <path d="M372,226 C404,194 406,144 380,114 C384,148 366,172 346,184 Z" fill="url(#flBlue)" stroke="#b8f4ff" stroke-width="6" stroke-linejoin="round"/>
    <!-- Inner golden-orange spirit core -->
    <path d="M256,128 C294,188 338,236 336,314 C334,378 298,424 256,426 C212,426 174,380 176,316 C178,256 206,222 214,192 C226,206 230,224 232,232 C236,192 244,158 256,128 Z"
          fill="url(#flGold)" stroke="#fff3b0" stroke-width="7" stroke-linejoin="round"/>
    <!-- Bright inner flame -->
    <path d="M256,220 C282,262 302,304 294,352 C288,388 272,406 256,406 C238,406 220,386 218,352 C214,308 234,264 256,220 Z"
          fill="url(#flCore)"/>
    <!-- Crisp spirit sparks -->
    <path d="M168,94 L176,112 L194,120 L176,128 L168,146 L160,128 L142,120 L160,112 Z" fill="#fff3a8" stroke="#f59e0b" stroke-width="3"/>
    <circle cx="352" cy="96" r="10" fill="#a8f5ff"/>
    <circle cx="332" cy="70" r="6" fill="#fff4b8"/>
  </g>
""")


def svg_home() -> str:
    return wrap_svg("""
  <defs>
    <linearGradient id="roofJade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#8cf7df"/>
      <stop offset="45%" stop-color="#22b595"/>
      <stop offset="100%" stop-color="#0d5c55"/>
    </linearGradient>
    <radialGradient id="doorGlow" cx="50%" cy="55%" r="55%">
      <stop offset="0%" stop-color="#fffbe6"/>
      <stop offset="45%" stop-color="#ffd15c"/>
      <stop offset="100%" stop-color="#e87a1c"/>
    </radialGradient>
  </defs>
  <g filter="url(#ds)">
    <!-- Cloud pedestal base -->
    <path d="M84,418 C64,418 54,394 74,380 C84,356 122,350 144,364 C168,342 224,342 256,356 C288,342 344,342 368,364 C390,350 428,356 438,380 C458,394 448,418 428,418 Z"
          fill="#eef6ff" stroke="#8ac4f0" stroke-width="8" stroke-linejoin="round"/>
    <!-- Stone steps -->
    <rect x="130" y="366" width="252" height="34" rx="10" fill="url(#goldD)" stroke="#7c3d05" stroke-width="7"/>
    <!-- Main hall walls -->
    <rect x="150" y="258" width="212" height="114" rx="8" fill="#fff3dc" stroke="#8f4c06" stroke-width="8"/>
    <!-- Red lacquered pillars -->
    <rect x="166" y="264" width="22" height="104" rx="5" fill="url(#crimsonD)" stroke="#6e1114" stroke-width="5"/>
    <rect x="324" y="264" width="22" height="104" rx="5" fill="url(#crimsonD)" stroke="#6e1114" stroke-width="5"/>
    <!-- Glowing arched sect doorway -->
    <path d="M214,368 L214,298 C214,274 298,274 298,298 L298,368 Z" fill="url(#doorGlow)" stroke="#9e5807" stroke-width="7"/>
    <!-- Lower curved jade roof -->
    <path d="M62,254 C112,244 152,216 176,188 L336,188 C360,216 400,244 450,254 C422,276 382,282 344,276 L168,276 C130,282 90,276 62,254 Z"
          fill="url(#roofJade)" stroke="url(#goldRim)" stroke-width="10" stroke-linejoin="round"/>
    <!-- Upper story -->
    <rect x="184" y="148" width="144" height="50" rx="6" fill="#fff0cf" stroke="#8f4c06" stroke-width="7"/>
    <rect x="234" y="156" width="44" height="36" rx="8" fill="url(#doorGlow)" stroke="#9e5807" stroke-width="5"/>
    <!-- Upper pagoda roof -->
    <path d="M108,158 C154,146 196,118 228,84 L284,84 C316,118 358,146 404,158 C378,176 346,180 314,174 L198,174 C166,180 134,176 108,158 Z"
          fill="url(#roofJade)" stroke="url(#goldRim)" stroke-width="10" stroke-linejoin="round"/>
    <!-- Golden spire finial -->
    <path d="M256,42 L272,78 L240,78 Z" fill="url(#goldV)" stroke="#7c3d05" stroke-width="6" stroke-linejoin="round"/>
    <circle cx="256" cy="54" r="14" fill="url(#goldV)" stroke="#7c3d05" stroke-width="5"/>
    <!-- Hanging warm lanterns -->
    <ellipse cx="114" cy="296" rx="16" ry="20" fill="url(#peachD)" stroke="#fff4b8" stroke-width="5"/>
    <ellipse cx="398" cy="296" rx="16" ry="20" fill="url(#peachD)" stroke="#fff4b8" stroke-width="5"/>
  </g>
""")


def svg_review() -> str:
    return wrap_svg("""
  <defs>
    <linearGradient id="glassC" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#e3faff" stop-opacity="0.92"/>
      <stop offset="45%" stop-color="#8de2ff" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#2a86d6" stop-opacity="0.72"/>
    </linearGradient>
    <radialGradient id="sandGlow" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#fffbe0"/>
      <stop offset="45%" stop-color="#ffd047"/>
      <stop offset="100%" stop-color="#e8800c"/>
    </radialGradient>
  </defs>
  <g filter="url(#ds)">
    <!-- Side pillars -->
    <rect x="128" y="92" width="22" height="328" rx="11" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
    <rect x="362" y="92" width="22" height="328" rx="11" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
    <!-- Glass hourglass bulbs -->
    <path d="M160,104 L352,104 C352,184 294,226 270,256 C294,286 352,328 352,408 L160,408 C160,328 218,286 242,256 C218,226 160,184 160,104 Z"
          fill="url(#glassC)" stroke="#d6f7ff" stroke-width="9" stroke-linejoin="round"/>
    <!-- Golden sand upper -->
    <path d="M188,158 C216,148 296,148 324,158 C312,202 276,228 256,246 C236,228 200,202 188,158 Z" fill="url(#sandGlow)"/>
    <!-- Golden sand falling stream -->
    <line x1="256" y1="244" x2="256" y2="338" stroke="#fff3a8" stroke-width="10" stroke-linecap="round"/>
    <!-- Golden sand mound lower -->
    <path d="M178,396 C196,350 232,324 256,314 C280,324 316,350 334,396 Z" fill="url(#sandGlow)"/>
    <!-- Glass highlight arcs -->
    <path d="M184,126 C188,162 204,192 222,212" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" opacity="0.8"/>
    <path d="M186,384 C190,348 206,318 222,298" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity="0.65"/>
    <!-- Top & bottom ornate golden caps -->
    <rect x="98" y="64" width="316" height="44" rx="20" fill="url(#goldD)" stroke="#7c3d05" stroke-width="8"/>
    <rect x="98" y="404" width="316" height="44" rx="20" fill="url(#goldD)" stroke="#7c3d05" stroke-width="8"/>
    <!-- Jade gems on caps -->
    <circle cx="256" cy="86" r="14" fill="url(#jadeOrb)" stroke="#fff4b8" stroke-width="4"/>
    <circle cx="256" cy="426" r="14" fill="url(#jadeOrb)" stroke="#fff4b8" stroke-width="4"/>
    <!-- Spirit sparkle at waist -->
    <path d="M256,228 L266,248 L286,256 L266,264 L256,284 L246,264 L226,256 L246,248 Z" fill="#fffbe0" stroke="#f5b731" stroke-width="4"/>
    <path d="M398,144 L406,162 L424,170 L406,178 L398,196 L390,178 L372,170 L390,162 Z" fill="#fff3a8" stroke="#e8800c" stroke-width="3"/>
  </g>
""")


def svg_mic(with_waves: bool = False) -> str:
    waves = ""
    if with_waves:
        waves = """
    <path d="M104,148 C68,184 68,244 104,280" fill="none" stroke="#fff3a8" stroke-width="14" stroke-linecap="round"/>
    <path d="M72,116 C24,166 24,262 72,312" fill="none" stroke="#60d5ff" stroke-width="12" stroke-linecap="round"/>
    <path d="M408,148 C444,184 444,244 408,280" fill="none" stroke="#fff3a8" stroke-width="14" stroke-linecap="round"/>
    <path d="M440,116 C488,166 488,262 440,312" fill="none" stroke="#60d5ff" stroke-width="12" stroke-linecap="round"/>
        """
    return wrap_svg(f"""
  <g filter="url(#ds)">
    {waves}
    <!-- Gold cradle U-arm -->
    <path d="M150,218 L150,256 C150,320 362,320 362,256 L362,218" fill="none" stroke="url(#goldD)" stroke-width="24" stroke-linecap="round"/>
    <path d="M150,218 L150,256 C150,320 362,320 362,256 L362,218" fill="none" stroke="#fff5be" stroke-width="6" stroke-linecap="round" opacity="0.7"/>
    <!-- Stand stem + lotus base -->
    <rect x="242" y="306" width="28" height="82" rx="10" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
    <path d="M168,420 C176,382 216,374 256,374 C296,374 336,382 344,420 C346,434 334,444 316,444 L196,444 C178,444 166,434 168,420 Z"
          fill="url(#goldD)" stroke="#7c3d05" stroke-width="8"/>
    <ellipse cx="256" cy="408" rx="46" ry="12" fill="url(#jadeD)" stroke="#fff4b8" stroke-width="4"/>
    <!-- Main Jade Microphone Capsule -->
    <rect x="180" y="66" width="152" height="224" rx="76" fill="url(#jadeD)" stroke="url(#goldRim)" stroke-width="12"/>
    <!-- Specular jade highlight -->
    <path d="M214,104 C202,130 200,178 206,222" fill="none" stroke="#e6fff9" stroke-width="14" stroke-linecap="round" opacity="0.78"/>
    <!-- Gold filigree grille bars -->
    <line x1="208" y1="126" x2="304" y2="126" stroke="url(#goldV)" stroke-width="10" stroke-linecap="round"/>
    <line x1="202" y1="158" x2="310" y2="158" stroke="url(#goldV)" stroke-width="10" stroke-linecap="round"/>
    <line x1="208" y1="190" x2="304" y2="190" stroke="url(#goldV)" stroke-width="10" stroke-linecap="round"/>
    <!-- Center golden band + glowing gem -->
    <rect x="176" y="212" width="160" height="24" rx="10" fill="url(#goldD)" stroke="#7c3d05" stroke-width="6"/>
    <circle cx="256" cy="224" r="14" fill="#fff4b8" stroke="#9e5807" stroke-width="5"/>
  </g>
""")


def svg_library() -> str:
    return wrap_svg("""
  <g filter="url(#ds)">
    <!-- Back Jade Scroll (angled) -->
    <g transform="translate(264 216) rotate(-14)">
      <rect x="-156" y="-54" width="312" height="108" rx="22" fill="url(#jadeD)" stroke="#095c4d" stroke-width="8"/>
      <rect x="-182" y="-36" width="34" height="72" rx="14" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
      <rect x="148" y="-36" width="34" height="72" rx="14" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
      <rect x="-24" y="-56" width="48" height="112" rx="8" fill="url(#goldD)" stroke="#7c3d05" stroke-width="6"/>
    </g>
    <!-- Middle Celestial Blue Scroll -->
    <g transform="translate(248 296) rotate(6)">
      <rect x="-162" y="-56" width="324" height="112" rx="24" fill="url(#skyD)" stroke="#123978" stroke-width="8"/>
      <rect x="-188" y="-38" width="36" height="76" rx="14" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
      <rect x="152" y="-38" width="36" height="76" rx="14" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
      <rect x="-28" y="-58" width="56" height="116" rx="8" fill="url(#crimsonD)" stroke="#fff4b8" stroke-width="6"/>
      <circle cx="0" cy="0" r="16" fill="url(#goldV)" stroke="#7c3d05" stroke-width="4"/>
    </g>
    <!-- Front Warm Peach-Gold Scroll -->
    <g transform="translate(262 372) rotate(-3)">
      <rect x="-156" y="-50" width="312" height="100" rx="22" fill="url(#paperD)" stroke="#9e5807" stroke-width="8"/>
      <rect x="-182" y="-34" width="34" height="68" rx="13" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
      <rect x="148" y="-34" width="34" height="68" rx="13" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
      <rect x="-24" y="-52" width="48" height="104" rx="8" fill="url(#jadeD)" stroke="#fff4b8" stroke-width="5"/>
    </g>
    <!-- Sparkle -->
    <path d="M120,98 L130,120 L152,130 L130,140 L120,162 L110,140 L88,130 L110,120 Z" fill="#fff4b8" stroke="#d98a12" stroke-width="4"/>
  </g>
""")


def svg_notebook() -> str:
    return wrap_svg("""
  <g filter="url(#ds)">
    <!-- Back pages block -->
    <rect x="120" y="74" width="296" height="368" rx="28" fill="url(#paperD)" stroke="#8f4c06" stroke-width="8"/>
    <!-- Front Celestial Indigo-Blue Cover -->
    <rect x="104" y="62" width="294" height="368" rx="26" fill="url(#skyD)" stroke="#fff2b2" stroke-width="9"/>
    <!-- Traditional Chinese thread-bound spine -->
    <rect x="104" y="62" width="60" height="368" rx="20" fill="#143a78" stroke="#0d2552" stroke-width="6"/>
    <line x1="104" y1="138" x2="164" y2="138" stroke="#ffe794" stroke-width="8"/>
    <line x1="104" y1="212" x2="164" y2="212" stroke="#ffe794" stroke-width="8"/>
    <line x1="104" y1="286" x2="164" y2="286" stroke="#ffe794" stroke-width="8"/>
    <line x1="104" y1="360" x2="164" y2="360" stroke="#ffe794" stroke-width="8"/>
    <!-- Golden corner brackets -->
    <path d="M342,68 L392,68 L392,118" fill="none" stroke="url(#goldV)" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M392,374 L392,424 L342,424" fill="none" stroke="url(#goldV)" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Talisman title strip on cover -->
    <rect x="206" y="106" width="132" height="196" rx="14" fill="url(#paperD)" stroke="url(#goldRim)" stroke-width="8"/>
    <rect x="224" y="124" width="96" height="160" rx="8" fill="none" stroke="#c97a0e" stroke-width="4" stroke-dasharray="10 6"/>
    <!-- Calligraphy brush bars -->
    <rect x="246" y="148" width="52" height="14" rx="7" fill="#182a4a"/>
    <rect x="240" y="180" width="64" height="14" rx="7" fill="#182a4a"/>
    <rect x="252" y="212" width="40" height="14" rx="7" fill="#182a4a"/>
    <!-- Prominent glowing Vermilion Red Wax/Jade Seal -->
    <circle cx="328" cy="336" r="52" fill="url(#crimsonD)" stroke="#fff4b8" stroke-width="8"/>
    <circle cx="328" cy="336" r="34" fill="none" stroke="#ffd8b8" stroke-width="5" stroke-dasharray="12 6"/>
    <path d="M312,336 L328,318 L344,336 L328,354 Z" fill="#fff4b8"/>
    <!-- Bookmark tassel -->
    <path d="M238,430 L238,466 L256,454 L274,466 L274,430 Z" fill="url(#crimsonD)" stroke="#7c1515" stroke-width="5"/>
  </g>
""")


def svg_gear() -> str:
    # Bagua / celestial compass gear: 8 sturdy golden gear teeth + octagonal jade-navy compass face
    import math
    teeth = []
    for i in range(8):
        ang = i * 45
        teeth.append(
            f'<rect x="222" y="40" width="68" height="72" rx="18" fill="url(#goldD)" stroke="#7c3d05" stroke-width="8" transform="rotate({ang} 256 256)"/>'
        )
    trigrams = []
    for i in range(8):
        ang = i * 45 + 22.5
        trigrams.append(
            f'<g transform="rotate({ang} 256 256)"><rect x="240" y="128" width="32" height="7" rx="3" fill="#fff3b0"/><rect x="240" y="140" width="13" height="7" rx="3" fill="#fff3b0"/><rect x="259" y="140" width="13" height="7" rx="3" fill="#fff3b0"/></g>'
        )
    return wrap_svg(f"""
  <g filter="url(#ds)">
    {''.join(teeth)}
    <!-- Main golden wheel -->
    <circle cx="256" cy="256" r="176" fill="url(#goldD)" stroke="#7c3d05" stroke-width="10"/>
    <!-- Celestial navy bagua ring -->
    <circle cx="256" cy="256" r="144" fill="#172c4d" stroke="#fff4b8" stroke-width="7"/>
    {''.join(trigrams)}
    <!-- Inner golden bezel -->
    <circle cx="256" cy="256" r="88" fill="url(#goldV)" stroke="#7c3d05" stroke-width="7"/>
    <!-- Luminous jade compass core -->
    <circle cx="256" cy="256" r="68" fill="url(#jadeOrb)" stroke="#e0fff8" stroke-width="5"/>
    <!-- Compass needle -->
    <polygon points="256,196 274,256 256,316 238,256" fill="#fff8d6" stroke="#7c3d05" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="256,196 274,256 256,256 238,256" fill="url(#crimsonD)"/>
    <circle cx="256" cy="256" r="14" fill="url(#goldV)" stroke="#7c3d05" stroke-width="5"/>
  </g>
""")


def svg_level() -> str:
    return wrap_svg("""
  <g filter="url(#ds)">
    <!-- Cloud side wings -->
    <path d="M56,256 C56,214 96,196 132,208 L132,304 C96,316 56,298 56,256 Z" fill="url(#goldD)" stroke="#7c3d05" stroke-width="8"/>
    <path d="M456,256 C456,214 416,196 380,208 L380,304 C416,316 456,298 456,256 Z" fill="url(#goldD)" stroke="#7c3d05" stroke-width="8"/>
    <!-- Hexagonal golden cultivation realm badge -->
    <polygon points="256,52 414,144 414,368 256,460 98,368 98,144"
             fill="url(#goldD)" stroke="#fff6c4" stroke-width="12" stroke-linejoin="round"/>
    <polygon points="256,84 384,158 384,354 256,428 128,354 128,158"
             fill="url(#jadeD)" stroke="#8f4c06" stroke-width="8" stroke-linejoin="round"/>
    <!-- Inner luminous celestial core -->
    <polygon points="256,124 348,178 348,334 256,388 164,334 164,178"
             fill="url(#skyOrb)" stroke="#fff4b8" stroke-width="6" stroke-linejoin="round"/>
    <!-- Radiant 4-point realm star -->
    <path d="M256,144 L286,226 L368,256 L286,286 L256,368 L226,286 L144,256 L226,226 Z"
          fill="url(#goldV)" stroke="#fffbe0" stroke-width="7" stroke-linejoin="round"/>
    <circle cx="256" cy="256" r="24" fill="#ffffff" opacity="0.9"/>
  </g>
""")


def svg_trophy() -> str:
    return wrap_svg("""
  <g filter="url(#ds)">
    <!-- Ornate cloud handles -->
    <path d="M148,130 C76,126 68,214 114,250 C142,272 172,262 184,242" fill="none" stroke="url(#goldD)" stroke-width="24" stroke-linecap="round"/>
    <path d="M364,130 C436,126 444,214 398,250 C370,272 340,262 328,242" fill="none" stroke="url(#goldD)" stroke-width="24" stroke-linecap="round"/>
    <!-- Pedestal & stem -->
    <rect x="226" y="316" width="60" height="72" rx="14" fill="url(#goldV)" stroke="#7c3d05" stroke-width="8"/>
    <path d="M148,432 C156,388 198,376 256,376 C314,376 356,388 364,432 C366,446 352,456 332,456 L180,456 C160,456 146,446 148,432 Z"
          fill="url(#goldD)" stroke="#7c3d05" stroke-width="8"/>
    <rect x="192" y="406" width="128" height="22" rx="11" fill="url(#jadeD)" stroke="#fff4b8" stroke-width="4"/>
    <!-- Main Golden Chalice Cup -->
    <path d="M128,96 L384,96 L364,234 C354,302 312,336 256,336 C200,336 158,302 148,234 Z"
          fill="url(#goldD)" stroke="#7c3d05" stroke-width="9" stroke-linejoin="round"/>
    <!-- Rim ellipse -->
    <ellipse cx="256" cy="96" rx="128" ry="26" fill="#fff4b8" stroke="#9e5807" stroke-width="8"/>
    <ellipse cx="256" cy="96" rx="102" ry="14" fill="#d98a12"/>
    <!-- Specular shine -->
    <path d="M168,144 L182,254" stroke="#fffbe6" stroke-width="14" stroke-linecap="round" opacity="0.68"/>
    <!-- Central Jade Medallion -->
    <circle cx="256" cy="216" r="46" fill="url(#jadeOrb)" stroke="#fff4b8" stroke-width="8"/>
    <path d="M256,184 L268,208 L292,216 L268,224 L256,248 L244,224 L220,216 L244,208 Z" fill="#fffbe0"/>
    <!-- Sparkles -->
    <path d="M406,64 L414,84 L434,92 L414,100 L406,120 L398,100 L378,92 L398,84 Z" fill="#fff4b8" stroke="#d98a12" stroke-width="3"/>
    <path d="M104,76 L110,90 L124,96 L110,102 L104,116 L98,102 L84,96 L98,90 Z" fill="#9bf6ff" stroke="#2272d9" stroke-width="3"/>
  </g>
""")


def svg_100() -> str:
    return wrap_svg("""
  <g filter="url(#ds)" transform="rotate(-7 256 256)">
    <!-- Glowing Golden Xianxia Talisman Paper -->
    <rect x="92" y="54" width="328" height="404" rx="26" fill="url(#goldV)" stroke="#8f4c06" stroke-width="10"/>
    <rect x="114" y="76" width="284" height="360" rx="18" fill="url(#paperD)" stroke="#e0312d" stroke-width="8"/>
    <!-- Ornate top & bottom crimson talisman runes -->
    <path d="M164,114 L348,114 M200,132 L312,132" stroke="#e0312d" stroke-width="8" stroke-linecap="round"/>
    <path d="M164,398 L348,398 M200,380 L312,380" stroke="#e0312d" stroke-width="8" stroke-linecap="round"/>
    <!-- Bold calligraphy "100" -->
    <text x="256" y="290" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="900" font-size="146" letter-spacing="-6" fill="#d92020" stroke="#fff4b8" stroke-width="6" paint-order="stroke">100</text>
    <!-- Double brush underline -->
    <path d="M150,334 Q256,316 362,334" fill="none" stroke="#e0312d" stroke-width="12" stroke-linecap="round"/>
    <path d="M174,354 Q256,342 338,354" fill="none" stroke="#f59e0b" stroke-width="8" stroke-linecap="round"/>
  </g>
  <!-- Crisp sparkles -->
  <path d="M428,90 L438,116 L464,126 L438,136 L428,162 L418,136 L392,126 L418,116 Z" fill="#fff4b8" stroke="#d98a12" stroke-width="4"/>
  <path d="M84,354 L92,374 L112,382 L92,390 L84,410 L76,390 L56,382 L76,374 Z" fill="#9bf6ff" stroke="#1e63c5" stroke-width="4"/>
""")


def svg_star() -> str:
    return wrap_svg("""
  <g filter="url(#ds)">
    <!-- Plump beveled golden immortal star -->
    <path d="M256,54 L310,168 L436,184 L344,272 L368,396 L256,336 L144,396 L168,272 L76,184 L202,168 Z"
          fill="url(#goldD)" stroke="#8f4c06" stroke-width="12" stroke-linejoin="round"/>
    <!-- Faceted inner light planes -->
    <polygon points="256,82 298,176 256,246" fill="#fff7cc" opacity="0.88"/>
    <polygon points="256,82 214,176 256,246" fill="#ffd452" opacity="0.9"/>
    <polygon points="410,192 298,176 256,246" fill="#ffe785" opacity="0.85"/>
    <polygon points="102,192 214,176 256,246" fill="#fff4b8" opacity="0.88"/>
    <polygon points="354,376 326,268 256,246" fill="#d98010" opacity="0.72"/>
    <polygon points="158,376 186,268 256,246" fill="#e69217" opacity="0.75"/>
    <!-- Luminous jade-white core jewel -->
    <circle cx="256" cy="244" r="34" fill="url(#jadeOrb)" stroke="#fff8d6" stroke-width="7"/>
    <!-- Twin sparkles -->
    <path d="M412,96 L422,118 L444,128 L422,138 L412,160 L402,138 L380,128 L402,118 Z" fill="#fffbe0" stroke="#e8800c" stroke-width="4"/>
    <path d="M104,332 L112,350 L130,358 L112,366 L104,384 L96,366 L78,358 L96,350 Z" fill="#9bf6ff" stroke="#1e63c5" stroke-width="4"/>
  </g>
""")


def svg_seedling() -> str:
    return wrap_svg("""
  <g filter="url(#ds)">
    <!-- Golden spirit soil mound / jade bowl -->
    <path d="M132,374 C162,334 350,334 380,374 C394,394 374,432 256,432 C138,432 118,394 132,374 Z"
          fill="url(#goldD)" stroke="#7c3d05" stroke-width="9"/>
    <ellipse cx="256" cy="378" rx="98" ry="22" fill="#4f2912"/>
    <!-- Stem -->
    <path d="M256,374 Q252,272 262,188" fill="none" stroke="url(#jadeD)" stroke-width="24" stroke-linecap="round"/>
    <!-- Left luminous spirit leaf -->
    <path d="M254,288 C178,292 104,242 98,158 C178,152 246,196 254,288 Z"
          fill="url(#jadeD)" stroke="#e3fff8" stroke-width="9" stroke-linejoin="round"/>
    <path d="M242,276 C192,246 154,212 126,180" fill="none" stroke="#fff4b8" stroke-width="7" stroke-linecap="round"/>
    <!-- Right luminous spirit leaf -->
    <path d="M260,256 C334,252 406,202 414,120 C334,116 268,162 260,256 Z"
          fill="url(#jadeD)" stroke="#e3fff8" stroke-width="9" stroke-linejoin="round"/>
    <path d="M270,244 C318,212 356,178 384,146" fill="none" stroke="#fff4b8" stroke-width="7" stroke-linecap="round"/>
    <!-- Floating glowing spirit dewdrop pearl above sprout -->
    <circle cx="262" cy="116" r="34" fill="url(#skyOrb)" stroke="#fff4b8" stroke-width="7"/>
    <circle cx="250" cy="104" r="10" fill="#ffffff" opacity="0.9"/>
    <path d="M148,88 L156,106 L174,114 L156,122 L148,140 L140,122 L122,114 L140,106 Z" fill="#fff4b8" stroke="#d98a12" stroke-width="3"/>
  </g>
""")


def svg_tree() -> str:
    return wrap_svg("""
  <g filter="url(#ds)">
    <!-- Floating jade-stone island pedestal -->
    <path d="M116,392 C146,358 366,358 396,392 C370,446 312,460 256,460 C200,460 142,446 116,392 Z"
          fill="url(#goldD)" stroke="#7c3d05" stroke-width="8"/>
    <ellipse cx="256" cy="390" rx="138" ry="30" fill="url(#jadeD)" stroke="#095c4d" stroke-width="7"/>
    <!-- Sculptural bonsai trunk -->
    <path d="M214,394 C226,342 238,296 226,246 L286,246 C276,296 286,344 302,394 Z"
          fill="url(#woodD)" stroke="#3d1e0d" stroke-width="8" stroke-linejoin="round"/>
    <path d="M242,276 L178,226 M270,276 L336,222" stroke="#522912" stroke-width="18" stroke-linecap="round"/>
    <!-- Lush Jade & Celestial Spirit Canopy -->
    <circle cx="164" cy="216" r="76" fill="url(#jadeD)" stroke="#d9fff5" stroke-width="8"/>
    <circle cx="348" cy="216" r="76" fill="url(#jadeD)" stroke="#d9fff5" stroke-width="8"/>
    <circle cx="256" cy="144" r="92" fill="url(#jadeD)" stroke="#e6fff9" stroke-width="9"/>
    <circle cx="212" cy="196" r="64" fill="#32d4a4" opacity="0.65"/>
    <circle cx="304" cy="196" r="64" fill="#32d4a4" opacity="0.65"/>
    <!-- Glowing Golden Spirit Peaches / Blossoms -->
    <circle cx="256" cy="126" r="22" fill="url(#peachD)" stroke="#fff4b8" stroke-width="5"/>
    <circle cx="170" cy="204" r="20" fill="url(#peachD)" stroke="#fff4b8" stroke-width="5"/>
    <circle cx="342" cy="198" r="20" fill="url(#peachD)" stroke="#fff4b8" stroke-width="5"/>
    <circle cx="222" cy="232" r="16" fill="url(#goldV)" stroke="#fffbe0" stroke-width="4"/>
    <circle cx="294" cy="230" r="16" fill="url(#goldV)" stroke="#fffbe0" stroke-width="4"/>
    <!-- Sparkle -->
    <path d="M388,78 L398,100 L420,110 L398,120 L388,142 L378,120 L356,110 L378,100 Z" fill="#fff4b8" stroke="#d98a12" stroke-width="3"/>
  </g>
""")


def svg_book() -> str:
    return wrap_svg("""
  <g filter="url(#ds)">
    <!-- Open / Angled Cultivation Manual -->
    <g transform="rotate(-6 256 266)">
      <!-- Thick pages stack -->
      <rect x="114" y="88" width="302" height="352" rx="24" fill="url(#paperD)" stroke="#8f4c06" stroke-width="8"/>
      <!-- Front ornate jade-blue tome cover -->
      <rect x="96" y="72" width="298" height="352" rx="22" fill="url(#skyD)" stroke="#fff4b8" stroke-width="9"/>
      <!-- Spine binding -->
      <rect x="96" y="72" width="54" height="352" rx="18" fill="#102e63" stroke="#081a3b" stroke-width="6"/>
      <line x1="96" y1="148" x2="150" y2="148" stroke="#f9c846" stroke-width="8"/>
      <line x1="96" y1="248" x2="150" y2="248" stroke="#f9c846" stroke-width="8"/>
      <line x1="96" y1="348" x2="150" y2="348" stroke="#f9c846" stroke-width="8"/>
      <!-- Gold inner border frame -->
      <rect x="174" y="102" width="194" height="292" rx="14" fill="none" stroke="url(#goldV)" stroke-width="7"/>
      <!-- Glowing Jade Bagua Emblem in center -->
      <circle cx="271" cy="248" r="64" fill="url(#jadeOrb)" stroke="#fff4b8" stroke-width="8"/>
      <path d="M271,200 L286,234 L320,248 L286,262 L271,296 L256,262 L222,248 L256,234 Z" fill="#fffbe0"/>
      <!-- Golden book clasp on right edge -->
      <rect x="366" y="218" width="52" height="60" rx="14" fill="url(#goldD)" stroke="#7c3d05" stroke-width="7"/>
      <circle cx="392" cy="248" r="12" fill="url(#crimsonD)" stroke="#fff4b8" stroke-width="3"/>
    </g>
    <!-- Floating spirit glints -->
    <path d="M402,82 L412,106 L436,116 L412,126 L402,150 L392,126 L368,116 L392,106 Z" fill="#fff4b8" stroke="#d98a12" stroke-width="3"/>
  </g>
""")


def svg_headphone() -> str:
    return wrap_svg("""
  <g filter="url(#ds)">
    <!-- Curved Celestial-Jade & Gold Headband -->
    <path d="M98,274 C98,136 162,74 256,74 C350,74 414,136 414,274"
          fill="none" stroke="url(#goldD)" stroke-width="40" stroke-linecap="round"/>
    <path d="M104,270 C104,142 164,84 256,84 C348,84 408,142 408,270"
          fill="none" stroke="url(#jadeD)" stroke-width="22" stroke-linecap="round"/>
    <path d="M144,148 C176,108 216,92 256,92" fill="none" stroke="#e6fff9" stroke-width="8" stroke-linecap="round" opacity="0.8"/>
    <!-- Left Earcup -->
    <rect x="64" y="236" width="84" height="162" rx="42" fill="url(#jadeD)" stroke="url(#goldRim)" stroke-width="11"/>
    <rect x="122" y="254" width="38" height="126" rx="19" fill="url(#peachD)" stroke="#7c3d05" stroke-width="7"/>
    <circle cx="98" cy="317" r="24" fill="url(#skyOrb)" stroke="#fff4b8" stroke-width="6"/>
    <!-- Right Earcup -->
    <rect x="364" y="236" width="84" height="162" rx="42" fill="url(#jadeD)" stroke="url(#goldRim)" stroke-width="11"/>
    <rect x="352" y="254" width="38" height="126" rx="19" fill="url(#peachD)" stroke="#7c3d05" stroke-width="7"/>
    <circle cx="414" cy="317" r="24" fill="url(#skyOrb)" stroke="#fff4b8" stroke-width="6"/>
    <!-- Spirit sound note sparkle -->
    <path d="M256,162 L266,184 L288,194 L266,204 L256,226 L246,204 L224,194 L246,184 Z" fill="#fff4b8" stroke="#d98a12" stroke-width="4"/>
  </g>
""")


# ---------------- CHARACTER COMPOSITES (using REAL AI sprites!) ----------------

def svg_cat_full(cat_happy_b64: str, cloud_b64: str, sparkles_b64: str) -> str:
    return wrap_svg(f"""
  <defs>
    <radialGradient id="auraCyan" cx="50%" cy="48%" r="46%">
      <stop offset="0%" stop-color="#8be9ff" stop-opacity="0.34"/>
      <stop offset="65%" stop-color="#fff4b8" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#8be9ff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <!-- Soft spirit aura behind -->
  <circle cx="256" cy="236" r="204" fill="url(#auraCyan)"/>
  <!-- Sculpted sky-tinted cloud base shadow so cloud reads on both dark and light -->
  <ellipse cx="256" cy="430" rx="188" ry="42" fill="#b8d9f8" opacity="0.62"/>
  <!-- Fluffy luminous cloud pedestal -->
  <image href="{cloud_b64}" x="8" y="330" width="496" height="178" preserveAspectRatio="xMidYMid meet"/>
  <!-- Soft contact shadow on cloud -->
  <ellipse cx="254" cy="408" rx="94" ry="16" fill="#1b3a66" opacity="0.24"/>
  <!-- Full-body AI Tiểu Vân standing on her cloud -->
  <image href="{cat_happy_b64}" x="46" y="10" width="420" height="416" preserveAspectRatio="xMidYMid meet"/>
  <!-- Wispy front cloud curl hugging feet -->
  <image href="{cloud_b64}" x="96" y="388" width="320" height="114" opacity="0.7" preserveAspectRatio="xMidYMid meet"/>
  <!-- Tiny AI sparkles accent -->
  <image href="{sparkles_b64}" x="382" y="24" width="102" height="102" preserveAspectRatio="xMidYMid meet"/>
""")


def svg_dog_full(dog_b64: str, cloud_b64: str, sparkles_b64: str) -> str:
    return wrap_svg(f"""
  <defs>
    <radialGradient id="auraGold" cx="50%" cy="46%" r="48%">
      <stop offset="0%" stop-color="#ffe794" stop-opacity="0.38"/>
      <stop offset="60%" stop-color="#7ce8d0" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#ffe794" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <!-- Immortal golden halo behind master -->
  <circle cx="256" cy="228" r="206" fill="url(#auraGold)"/>
  <circle cx="256" cy="200" r="154" fill="none" stroke="#fff2b2" stroke-width="5" stroke-dasharray="14 10" opacity="0.52"/>
  <!-- Soft sky-tinted underside so cloud reads on both dark and light -->
  <ellipse cx="256" cy="430" rx="194" ry="44" fill="#b8d9f8" opacity="0.62"/>
  <!-- Fluffy luminous cloud underneath -->
  <image href="{cloud_b64}" x="6" y="328" width="500" height="182" preserveAspectRatio="xMidYMid meet"/>
  <ellipse cx="256" cy="406" rx="112" ry="18" fill="#1b3a66" opacity="0.24"/>
  <!-- Full-body AI Sư phụ Hạc floating on cloud -->
  <image href="{dog_b64}" x="48" y="8" width="416" height="416" preserveAspectRatio="xMidYMid meet"/>
  <!-- Front cloud wisps -->
  <image href="{cloud_b64}" x="88" y="388" width="336" height="116" opacity="0.72" preserveAspectRatio="xMidYMid meet"/>
  <!-- Sparkles -->
  <image href="{sparkles_b64}" x="24" y="28" width="98" height="98" preserveAspectRatio="xMidYMid meet"/>
""")


def svg_party(cat_happy_b64: str, dog_b64: str, sparkles_b64: str) -> str:
    return wrap_svg(f"""
  <defs>
    <radialGradient id="partyGlow" cx="50%" cy="54%" r="48%">
      <stop offset="0%" stop-color="#ffe896" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#ffe896" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="256" cy="274" r="224" fill="url(#partyGlow)"/>
  <!-- Hanging festival lanterns -->
  <g filter="url(#ds)">
    <line x1="88" y1="18" x2="88" y2="54" stroke="#f5b731" stroke-width="6"/>
    <ellipse cx="88" cy="86" rx="32" ry="38" fill="url(#crimsonD)" stroke="#fff4b8" stroke-width="6"/>
    <rect x="72" y="46" width="32" height="11" rx="4" fill="url(#goldV)"/>
    <rect x="72" y="120" width="32" height="11" rx="4" fill="url(#goldV)"/>
    <line x1="88" y1="131" x2="88" y2="160" stroke="#f9c846" stroke-width="6" stroke-linecap="round"/>

    <line x1="424" y1="18" x2="424" y2="54" stroke="#f5b731" stroke-width="6"/>
    <ellipse cx="424" cy="86" rx="32" ry="38" fill="url(#crimsonD)" stroke="#fff4b8" stroke-width="6"/>
    <rect x="408" y="46" width="32" height="11" rx="4" fill="url(#goldV)"/>
    <rect x="408" y="120" width="32" height="11" rx="4" fill="url(#goldV)"/>
    <line x1="424" y1="131" x2="424" y2="160" stroke="#f9c846" stroke-width="6" stroke-linecap="round"/>
  </g>
  <!-- Sparkles fireworks behind top -->
  <image href="{sparkles_b64}" x="190" y="16" width="132" height="132" preserveAspectRatio="xMidYMid meet"/>
  <!-- Both AI characters celebrating side by side, larger and closer -->
  <image href="{cat_happy_b64}" x="0" y="130" width="318" height="360" preserveAspectRatio="xMidYMid meet"/>
  <image href="{dog_b64}" x="206" y="134" width="312" height="356" preserveAspectRatio="xMidYMid meet"/>
  <!-- Confetti accents -->
  <circle cx="152" cy="122" r="10" fill="#60d5ff"/>
  <circle cx="356" cy="126" r="10" fill="#4ee6b8"/>
""")


def svg_brain(cat_b64: str, sparkles_b64: str) -> str:
    return wrap_svg(f"""
  <!-- AI Tiểu Vân consistent full size with glowing spirit idea orb -->
  <image href="{cat_b64}" x="28" y="76" width="420" height="426" preserveAspectRatio="xMidYMid meet"/>
  <!-- Thought cloud pips -->
  <circle cx="336" cy="176" r="12" fill="#e6fff9" stroke="#14a37f" stroke-width="4"/>
  <circle cx="364" cy="144" r="16" fill="#e6fff9" stroke="#14a37f" stroke-width="4"/>
  <!-- Luminous glowing golden-jade Spirit Idea Orb -->
  <g filter="url(#ds)">
    <circle cx="404" cy="92" r="64" fill="url(#goldV)" stroke="#fffbe0" stroke-width="8"/>
    <circle cx="404" cy="92" r="44" fill="url(#jadeOrb)" stroke="#fff4b8" stroke-width="5"/>
    <path d="M404,54 L414,80 L440,92 L414,104 L404,130 L394,104 L368,92 L394,80 Z" fill="#ffffff"/>
  </g>
  <image href="{sparkles_b64}" x="28" y="34" width="96" height="96" preserveAspectRatio="xMidYMid meet"/>
""")


def svg_cat_pout(cat_b64: str) -> str:
    return wrap_svg(f"""
  <!-- AI Tiểu Vân consistent full size with comical grumpy-pout steam puff -->
  <g transform="translate(244 276) rotate(-4) translate(-244 -276)">
    <image href="{cat_b64}" x="24" y="48" width="436" height="446" preserveAspectRatio="xMidYMid meet"/>
  </g>
  <!-- Cute comic huff/pout puff cloud -->
  <g filter="url(#ds)">
    <path d="M342,96 C332,72 362,50 388,62 C408,40 452,52 452,86 C472,96 466,132 438,136 C426,152 394,152 380,138 C354,144 330,120 342,96 Z"
          fill="#fff5f5" stroke="#e0312d" stroke-width="7" stroke-linejoin="round"/>
    <path d="M388,76 Q400,88 388,100 M424,76 Q412,88 424,100 M388,116 Q406,104 424,116"
          fill="none" stroke="#e0312d" stroke-width="8" stroke-linecap="round"/>
    <path d="M54,144 L88,158 M46,176 L82,180" stroke="#ff7a6b" stroke-width="9" stroke-linecap="round"/>
  </g>
""")


def svg_monocle(dog_b64: str) -> str:
    return wrap_svg(f"""
  <!-- AI Sư phụ Hạc leaning slightly forward inspecting -->
  <g transform="translate(242 268) rotate(3) translate(-242 -268)">
    <image href="{dog_b64}" x="36" y="48" width="406" height="420" preserveAspectRatio="xMidYMid meet"/>
  </g>
  <!-- Ornate Antique-Gold & Jade Magnifying Glass / Monocle held up -->
  <g filter="url(#ds)">
    <line x1="398" y1="226" x2="454" y2="306" stroke="url(#woodD)" stroke-width="24" stroke-linecap="round"/>
    <line x1="398" y1="226" x2="454" y2="306" stroke="#d98a12" stroke-width="8" stroke-linecap="round"/>
    <circle cx="352" cy="168" r="70" fill="url(#skyOrb)" fill-opacity="0.38" stroke="url(#goldD)" stroke-width="18"/>
    <circle cx="352" cy="168" r="58" fill="none" stroke="#fff4b8" stroke-width="4"/>
    <!-- Lens specular glare -->
    <path d="M316,144 C324,128 344,120 364,124" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.88"/>
    <!-- Curiosity sparkle -->
    <text x="96" y="142" font-family="Georgia, serif" font-weight="900" font-size="92" fill="url(#goldV)" stroke="#7c3d05" stroke-width="6" paint-order="stroke">?</text>
  </g>
""")


def svg_mindblown(dog_b64: str, sparkles_b64: str) -> str:
    return wrap_svg(f"""
  <defs>
    <radialGradient id="burstG" cx="50%" cy="46%" r="50%">
      <stop offset="0%" stop-color="#fffbe0" stop-opacity="0.95"/>
      <stop offset="45%" stop-color="#ffd047" stop-opacity="0.65"/>
      <stop offset="78%" stop-color="#38b6ff" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#38b6ff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <!-- Breakthrough celestial energy burst behind master -->
  <circle cx="256" cy="236" r="236" fill="url(#burstG)"/>
  <polygon points="256,18 292,138 408,76 346,186 482,216 364,274 446,380 322,344 294,468 232,356 122,424 166,304 42,276 154,212 86,102 206,154"
           fill="#fff2a6" opacity="0.72" stroke="#f59e0b" stroke-width="6" stroke-linejoin="round"/>
  <!-- AI Sư phụ Hạc popping forward -->
  <image href="{dog_b64}" x="66" y="72" width="380" height="398" preserveAspectRatio="xMidYMid meet"/>
  <!-- Lightning & AI sparkles bursting out -->
  <image href="{sparkles_b64}" x="24" y="24" width="128" height="128" preserveAspectRatio="xMidYMid meet"/>
  <image href="{sparkles_b64}" x="360" y="28" width="126" height="126" preserveAspectRatio="xMidYMid meet"/>
  <path d="M402,212 L446,178 L428,224 L472,210 L414,270 L432,232 Z" fill="#60e0ff" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
  <path d="M110,206 L64,174 L84,220 L40,208 L98,266 L80,228 Z" fill="#60e0ff" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>
""")


def svg_clown(dog_b64: str) -> str:
    return wrap_svg(f"""
  <!-- AI Sư phụ Hạc tilted in comical "oops / tẩu hỏa" reaction -->
  <g transform="translate(256 276) rotate(-7) translate(-256 -276)">
    <image href="{dog_b64}" x="52" y="64" width="400" height="416" preserveAspectRatio="xMidYMid meet"/>
  </g>
  <!-- Comical glowing golden "Oops" talisman stuck sideways + big shiny anime sweat drop -->
  <g filter="url(#ds)">
    <!-- Big glossy blue sweat drop -->
    <path d="M412,102 C412,102 456,168 456,204 C456,232 436,252 412,252 C388,252 368,232 368,204 C368,168 412,102 412,102 Z"
          fill="url(#skyOrb)" stroke="#ffffff" stroke-width="7"/>
    <ellipse cx="396" cy="184" rx="10" ry="20" fill="#ffffff" opacity="0.85" transform="rotate(-14 396 184)"/>
    <!-- Tilted golden oops talisman floating near brow -->
    <g transform="translate(114 146) rotate(-18)">
      <rect x="-46" y="-66" width="92" height="132" rx="12" fill="url(#goldV)" stroke="#8f4c06" stroke-width="7"/>
      <rect x="-34" y="-54" width="68" height="108" rx="7" fill="url(#paperD)" stroke="#e0312d" stroke-width="5"/>
      <path d="M-16,-24 L16,8 M16,-24 L-16,8" stroke="#e0312d" stroke-width="11" stroke-linecap="round"/>
      <path d="M-18,32 Q0,20 18,32" fill="none" stroke="#e0312d" stroke-width="7" stroke-linecap="round"/>
    </g>
  </g>
""")


def main() -> int:
    cat_b64 = b64_img(HIRES_DIR / "cat_512.png")
    cat_happy_b64 = b64_img(HIRES_DIR / "cat_happy_512.png")
    dog_b64 = b64_img(HIRES_DIR / "dog_512.png")
    sparkles_b64 = b64_img(HIRES_DIR / "sparkles_512.png")
    cloud_b64 = b64_img(HIRES_DIR / "cloud_600.png")

    jobs: list[tuple[str, Path, int, int]] = [
        # public/icons (192x192, < 40 KB)
        (svg_home(), ROOT / "public/icons/home.png", 192, 40),
        (svg_review(), ROOT / "public/icons/review.png", 192, 40),
        (svg_mic(with_waves=False), ROOT / "public/icons/mic.png", 192, 40),
        (svg_library(), ROOT / "public/icons/library.png", 192, 40),
        (svg_notebook(), ROOT / "public/icons/notebook.png", 192, 40),
        (svg_fire(), ROOT / "public/icons/flame.png", 192, 40),
        (svg_gear(), ROOT / "public/icons/gear.png", 192, 40),
        (svg_level(), ROOT / "public/icons/level.png", 192, 40),
        # public/mascot objects (256x256, < 70 KB)
        (svg_fire(), ROOT / "public/mascot/fire.png", 256, 70),
        (svg_trophy(), ROOT / "public/mascot/trophy.png", 256, 70),
        (svg_100(), ROOT / "public/mascot/100.png", 256, 70),
        (svg_star(), ROOT / "public/mascot/star.png", 256, 70),
        (svg_seedling(), ROOT / "public/mascot/seedling.png", 256, 70),
        (svg_tree(), ROOT / "public/mascot/tree.png", 256, 70),
        (svg_book(), ROOT / "public/mascot/book.png", 256, 70),
        (svg_headphone(), ROOT / "public/mascot/headphone.png", 256, 70),
        (svg_mic(with_waves=True), ROOT / "public/mascot/speak.png", 256, 70),
        # public/mascot character composites from AI art (256x256, < 70 KB)
        (svg_cat_full(cat_happy_b64, cloud_b64, sparkles_b64), ROOT / "public/mascot/cat-full.png", 256, 70),
        (svg_dog_full(dog_b64, cloud_b64, sparkles_b64), ROOT / "public/mascot/dog-full.png", 256, 70),
        (svg_party(cat_happy_b64, dog_b64, sparkles_b64), ROOT / "public/mascot/party.png", 256, 70),
        (svg_brain(cat_b64, sparkles_b64), ROOT / "public/mascot/brain.png", 256, 70),
        (svg_cat_pout(cat_b64), ROOT / "public/mascot/cat-pout.png", 256, 70),
        (svg_monocle(dog_b64), ROOT / "public/mascot/monocle.png", 256, 70),
        (svg_mindblown(dog_b64, sparkles_b64), ROOT / "public/mascot/mindblown.png", 256, 70),
        (svg_clown(dog_b64), ROOT / "public/mascot/clown.png", 256, 70),
    ]

    tmp_png = HIRES_DIR / "_render_tmp.png"

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 512, "height": 512})
        for html, out_path, size, max_kb in jobs:
            page.set_content(html, wait_until="load")
            page.screenshot(path=str(tmp_png), omit_background=True)
            im = Image.open(tmp_png).convert("RGBA")
            resized = im.resize((size, size), Image.Resampling.LANCZOS)
            # Ensure corners have alpha 0
            px = resized.load()
            for cx, cy in ((0, 0), (size - 1, 0), (0, size - 1), (size - 1, size - 1)):
                if px[cx, cy][3] != 0:
                    px[cx, cy] = (0, 0, 0, 0)
            nbytes = save_optimized_png(resized, out_path, max_kb)
            print(f"[render] {out_path.relative_to(ROOT)}: {size}x{size}, {nbytes / 1024:.1f} KB")
        browser.close()

    if tmp_png.exists():
        tmp_png.unlink()
    return 0


if __name__ == "__main__":
    sys.exit(main())
