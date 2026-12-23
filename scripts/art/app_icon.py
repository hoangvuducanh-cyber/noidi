"""Build the home-screen icon from the sticker art: Tiểu Vân peeking up from the bottom on Mochi yellow,
with Bánh Mây floating beside her. Writes every PWA/iOS icon size. Run: python scripts/art/app_icon.py"""
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path

PUB = Path(__file__).resolve().parents[2] / 'public'
S = 1024


def background():
    bg = Image.new('RGB', (S, S), '#f6c744')
    glow = Image.new('L', (S, S), 0)
    ImageDraw.Draw(glow).ellipse((S * .12, S * .02, S * .88, S * .78), fill=255)
    glow = glow.filter(ImageFilter.GaussianBlur(S * .09))
    bg.paste(Image.new('RGB', (S, S), '#ffe28a'), (0, 0), glow)
    d = ImageDraw.Draw(bg)
    step = S // 16  # faint dot pattern like the app canvas
    for y in range(step // 2, S, step):
        for x in range(step // 2 + (step // 2 if (y // step) % 2 else 0), S, step):
            d.ellipse((x - 5, y - 5, x + 5, y + 5), fill='#f0bb2f')
    return bg


def trimmed(path):
    im = Image.open(path).convert('RGBA')
    return im.crop(im.getbbox())


def icon(scale):
    """scale < 1 keeps the art inside the maskable safe zone."""
    bg = background().convert('RGBA')
    van = trimmed(PUB / 'mascot' / 'cat.webp')
    w = int(S * .80 * scale)
    van = van.resize((w, int(van.height * w / van.width)), Image.LANCZOS)
    top = int(S * (.13 + (1 - scale) * .35))
    x = (S - w) // 2 - int(S * .03)
    shadow = Image.new('RGBA', van.size, (51, 38, 31, 0))
    shadow.putalpha(van.getchannel('A').point(lambda a: int(a * .22)))
    bg.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(14)), (x + 10, top + 18))
    bg.alpha_composite(van, (x, top))  # bottom of the body runs off the edge: she "peeks" into the icon
    pet = trimmed(PUB / 'stickers' / 'pet.webp')
    pw = int(S * .26 * scale)
    pet = pet.resize((pw, int(pet.height * pw / pet.width)), Image.LANCZOS).rotate(-8, expand=True, resample=Image.BICUBIC)
    bg.alpha_composite(pet, (int(S * (.70 - (1 - scale) * .2)), int(S * (.08 + (1 - scale) * .25))))
    return bg.convert('RGB')


full, safe = icon(.9), icon(.76)  # iOS rounds the corners, so even the full icon keeps a margin
for name, img, size in [('pwa-512x512.png', full, 512), ('pwa-192x192.png', full, 192), ('pwa-64x64.png', full, 64),
                        ('apple-touch-icon-180x180.png', full, 180), ('maskable-icon-512x512.png', safe, 512)]:
    img.resize((size, size), Image.LANCZOS).save(PUB / name, optimize=True)
full.resize((256, 256), Image.LANCZOS).save(PUB / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
print('ok')
