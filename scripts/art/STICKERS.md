# Tiểu Vân + Bánh Mây Sticker Set

Kawaii 2D flat-cel chibi sticker set for **Nói Đi** (`512×512` transparent WebP, thick even `#33261f` outlines, `< 120 KB` each).

## Characters
- **Tiểu Vân**: Young chibi cultivator girl with black hair in two round buns tied with sky-blue ribbons, short fringe, sky-blue and cream hanfu with wide sleeves, and a jade-green sash with a small round jade pendant.
- **Bánh Mây**: Tiểu Vân's floating cream-white mochi/cloud spirit pet with a soft sky-blue bottom shadow, dot eyes, blush, and a tiny jade leaf on top.

## Stickers

| # | File | What it shows | Status |
|---|---|---|---|
| 1 | `public/mascot/cat.webp` | **BASE** — Tiểu Vân waving "hi" with a big cheerful smile | Generated (`image-generator`) |
| 2 | `public/stickers/pet.webp` | **BASE** — Bánh Mây alone, happy and floating | Generated (`image-generator`) |
| 3 | `public/mascot/cat-happy.webp` | Tiểu Vân cheering with both fists raised and happy closed eyes (`^ ^`) | Generated (`image-generator`) |
| 4 | `public/mascot/cat-weary.webp` | Tiểu Vân dizzy with spiral eyes and a sweat drop ("oops, sai rồi") | Generated (`image-generator`) |
| 5 | `public/mascot/cat-cry.webp` | Tiểu Vân crying comically with two waterfall tear streams | Generated (`image-generator`) |
| 6 | `public/mascot/cat-pout.webp` | Tiểu Vân pouting with crossed arms, puffed cheeks, and a red anger mark | Generated (`image-generator`) |
| 7 | `public/mascot/cat-love.webp` | Tiểu Vân with hands on cheeks, heart eyes, blushing | Pending (image-generator HTTP 429 quota hit; previous file left intact) |
| 8 | `public/mascot/brain.webp` | Tiểu Vân thinking with a finger on her chin and a small yellow lightbulb | Generated (`image-generator`) |
| 9 | `public/mascot/sleep.webp` | Tiểu Vân asleep lying on Bánh Mây with simple `z z` shapes | Pending (image-generator HTTP 429 quota hit; previous file left intact) |
| 10 | `public/mascot/cat-full.webp` | Tiểu Vân full body standing on Bánh Mây, waving | Pending (image-generator HTTP 429 quota hit; previous file left intact) |
| 11 | `public/stickers/van-sword.webp` | Tiểu Vân riding a flying sword fast like a motorbike, hair streaming, comic face, speed lines | Pending (image-generator HTTP 429 quota hit; not created) |
| 12 | `public/mascot/party.webp` | Tiểu Vân and Bánh Mây celebrating with firecrackers / confetti | Pending (image-generator HTTP 429 quota hit; previous file left intact) |
| 13 | `public/stickers/van-study.webp` | Tiểu Vân sitting with a laptop and scroll, focused, Bánh Mây beside her | Pending (image-generator HTTP 429 quota hit; not created) |

# Nói Đi — Kawaii Sticker Art Assets

All stickers follow the flat cel kawaii sticker style: thick even dark-brown outline (`#33261f`), flat fills from the app palette (`#fffaf0`, `#f6c744`, `#f7b59a`, `#9fd3ec`, `#7cc7a5`, `#f5a6b8`), transparent WebP with clean cutout.

## Sư phụ Hạc (`feat/stk-b`)

Generated via `image-generator` from the BASE pose (`public/mascot/dog.webp`) and cut out to 512×512 transparent WebPs via `scripts/art/cutout.py`:

| File | Size | Usage / Pose |
|---|---|---|
| `public/mascot/dog.webp` | 512×512 | BASE: Sư phụ Hạc stroking his beard, pleased smile |
| `public/mascot/dog-full.webp` | 512×512 | Full body sitting cross-legged on a small cloud, sipping from tea gourd |
| `public/mascot/clown.webp` | 512×512 | Facepalm with sweat drop (reaction to a wrong answer) |
| `public/mascot/mindblown.webp` | 512×512 | Shocked, beard and eyebrows blown up, wide eyes (wow) |
| `public/mascot/monocle.webp` | 512×512 | Squinting through a round magnifying glass (inspecting / thinking) |
| `public/stickers/master-angry.webp` | 512×512 | Furious comic rage with flat cartoon fire behind him and anger mark (streak lost) |
| `public/stickers/master-music.webp` | 512×512 | Playing a guqin zither on his lap, eyes closed, floating music notes (background music) |
| `public/stickers/master-teach.webp` | 512×512 | Holding an open scroll and pointing a calligraphy brush, teacher pose (reading lessons) |

## Hand-written SVG Icon Set (`feat/stk-b`)

31 clean `viewBox="0 0 64 64"` SVGs authored by hand in `scripts/art/icons-src/<name>.svg`, rendered via headless Chromium (`scripts/art/render_icons.py`) with contact sheet at `scripts/art/icons-sheet.webp`:

- `public/icons/*.webp` (21 icons, 192×192): `home`, `review`, `mic`, `library`, `notebook`, `flame`, `gear`, `level`, `music`, `music-off`, `read`, `play`, `check`, `lock`, `game`, `chat`, `target`, `clock`, `calendar`, `heart`, `sparkle`
- `public/mascot/*.webp` (10 badge icons, 256×256): `fire`, `trophy`, `100`, `star`, `sparkles`, `seedling`, `tree`, `book`, `headphone`, `speak`
