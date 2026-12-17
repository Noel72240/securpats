"""Cover the hero defect with a clean white brand panel (no visible oval blur)."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'

src = PUBLIC / 'orig-1780240460593-unnamed.png'
base = Image.open(src).convert('RGBA')
w, h = base.size

# Solid white panel over the entire former watermark / blur zone
panel_box = (735, 45, 1225, 430)  # left, top, right, bottom
panel = Image.new('RGBA', (w, h), (0, 0, 0, 0))
pd = ImageDraw.Draw(panel)
pd.rounded_rectangle(panel_box, radius=36, fill=(255, 255, 255, 255))
# Soft outer edge so it blends a little with the photo
edge = Image.new('RGBA', (w, h), (0, 0, 0, 0))
ed = ImageDraw.Draw(edge)
ed.rounded_rectangle(
    (panel_box[0] - 6, panel_box[1] - 6, panel_box[2] + 6, panel_box[3] + 6),
    radius=40,
    fill=(255, 255, 255, 90),
)
edge = edge.filter(ImageFilter.GaussianBlur(10))
base = Image.alpha_composite(base, edge)
base = Image.alpha_composite(base, panel)

# Logo content centered in panel
shield = Image.open(PUBLIC / 'logo-shield.png').convert('RGBA')
shield.thumbnail((200, 200), Image.Resampling.LANCZOS)

try:
    font_title = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 52)
    font_sub = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 26)
except OSError:
    font_title = ImageFont.load_default()
    font_sub = font_title

content = Image.new('RGBA', (420, 220), (0, 0, 0, 0))
cd = ImageDraw.Draw(content)
# shield centered top
sx = (420 - shield.width) // 2
content.paste(shield, (sx, 0), shield)
# text centered under shield
title = 'SécurPats'
sub = 'Protection animale'
# measure
tb = cd.textbbox((0, 0), title, font=font_title)
sb = cd.textbbox((0, 0), sub, font=font_sub)
cd.text(((420 - (tb[2] - tb[0])) // 2, 155), title, fill=(15, 23, 42, 255), font=font_title)
cd.text(((420 - (sb[2] - sb[0])) // 2, 210 - 20), sub, fill=(100, 116, 139, 255), font=font_sub)

# Center content in panel
pw = panel_box[2] - panel_box[0]
ph = panel_box[3] - panel_box[1]
cx = panel_box[0] + (pw - 420) // 2
cy = panel_box[1] + (ph - 220) // 2 - 8
base.paste(content, (cx, cy), content)

out = PUBLIC / 'hero-home.png'
base.convert('RGB').save(out, format='PNG', optimize=True)
print('written', out)
base.crop((700, 20, 1254, 460)).save(PUBLIC / '_hero-fixed-preview.png')
