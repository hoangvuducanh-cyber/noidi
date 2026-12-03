# Nói Đi — Kawaii Sticker Art Assets

All stickers follow the flat cel kawaii sticker style: thick even dark-brown outline (`#33261f`), flat fills from the app palette (`#fffaf0`, `#f6c744`, `#f7b59a`, `#9fd3ec`, `#7cc7a5`, `#f5a6b8`), transparent PNG with clean cutout.

## Sư phụ Hạc (`feat/stk-b`)

Generated via `image-generator` from the BASE pose (`public/mascot/dog.png`) and cut out to 512×512 transparent PNGs via `scripts/art/cutout.py`:

| File | Size | Usage / Pose |
|---|---|---|
| `public/mascot/dog.png` | 512×512 | BASE: Sư phụ Hạc stroking his beard, pleased smile |
| `public/mascot/dog-full.png` | 512×512 | Full body sitting cross-legged on a small cloud, sipping from tea gourd |
| `public/mascot/clown.png` | 512×512 | Facepalm with sweat drop (reaction to a wrong answer) |
| `public/mascot/mindblown.png` | 512×512 | Shocked, beard and eyebrows blown up, wide eyes (wow) |
| `public/mascot/monocle.png` | 512×512 | Squinting through a round magnifying glass (inspecting / thinking) |
| `public/stickers/master-angry.png` | 512×512 | Furious comic rage with flat cartoon fire behind him and anger mark (streak lost) |
| `public/stickers/master-music.png` | 512×512 | Playing a guqin zither on his lap, eyes closed, floating music notes (background music) |
| `public/stickers/master-teach.png` | 512×512 | Holding an open scroll and pointing a calligraphy brush, teacher pose (reading lessons) |

## Hand-written SVG Icon Set (`feat/stk-b`)

31 clean `viewBox="0 0 64 64"` SVGs authored by hand in `scripts/art/icons-src/<name>.svg`, rendered via headless Chromium (`scripts/art/render_icons.py`) with contact sheet at `scripts/art/icons-sheet.png`:

- `public/icons/*.png` (21 icons, 192×192): `home`, `review`, `mic`, `library`, `notebook`, `flame`, `gear`, `level`, `music`, `music-off`, `read`, `play`, `check`, `lock`, `game`, `chat`, `target`, `clock`, `calendar`, `heart`, `sparkle`
- `public/mascot/*.png` (10 badge icons, 256×256): `fire`, `trophy`, `100`, `star`, `sparkles`, `seedling`, `tree`, `book`, `headphone`, `speak`
