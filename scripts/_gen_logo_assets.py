from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
public = root / 'public'
res = root / 'resources'

shield = Image.open(res / 'logo-clean.png').convert('RGBA')
bbox = shield.getbbox()
if bbox:
    shield = shield.crop(bbox)
shield.save(public / 'logo-shield.png', optimize=True)
print('shield', shield.size)

def make_square(size: int, pad: float = 0.86) -> Image.Image:
    canvas = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    s = shield.copy()
    max_side = int(size * pad)
    s.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    x = (size - s.width) // 2
    y = (size - s.height) // 2
    canvas.paste(s, (x, y), s)
    return canvas


for size, name in [
    (32, 'favicon-32.png'),
    (48, 'favicon-48.png'),
    (96, 'favicon-96.png'),
    (180, 'apple-touch-icon.png'),
    (192, 'logo-192.png'),
    (512, 'logo-512.png'),
]:
    im = make_square(size)
    im.save(public / name, optimize=True)
    print(name, im.size)

ico_sizes = [16, 32, 48]
ico_imgs = [make_square(s) for s in ico_sizes]
ico_imgs[0].save(
    public / 'favicon.ico',
    format='ICO',
    sizes=[(s, s) for s in ico_sizes],
    append_images=ico_imgs[1:],
)
make_square(48).save(public / 'favicon.png', optimize=True)
print('favicon.ico / favicon.png')

wm_src = Path(
    r'c:\Users\noel7\.cursor\projects\c-Users-noel7-Documents-Projets-securpats\assets\image-afc6b2ce-a1ca-4520-b47c-b1c14d1e2808.png'
)
wm = Image.open(wm_src).convert('RGBA')
pixels = wm.load()
w, h = wm.size
for y in range(h):
    for x in range(w):
        r, g, b, a = pixels[x, y]
        if r > 245 and g > 245 and b > 245:
            pixels[x, y] = (255, 255, 255, 0)
bbox = wm.getbbox()
if bbox:
    wm = wm.crop(bbox)
wm.save(public / 'logo-wordmark.png', optimize=True)
print('wordmark', wm.size)

shield.save(public / 'logo.png', optimize=True)
svg = public / 'favicon.svg'
if svg.exists():
    svg.unlink()
print('done')
