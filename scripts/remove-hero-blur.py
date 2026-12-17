"""Erase the blur oval with a solid reconstructed wall + restored ear tip."""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
src = PUBLIC / 'orig-1780240460593-unnamed.png'

base = Image.open(src).convert('RGB')
w, h = base.size
arr = np.array(base)

# Wall color from clean neighborhood (left of defect, above dog)
wall_samples = np.concatenate(
    [
        arr[60:140, 620:740].reshape(-1, 3),
        arr[140:220, 640:760].reshape(-1, 3),
        arr[40:100, 500:620].reshape(-1, 3),
    ],
    axis=0,
)
wall = np.median(wall_samples, axis=0).astype(np.uint8)
print('wall', tuple(wall.tolist()))

# Soft vertical gradient for the reconstructed wall (top slightly lighter)
recon = np.zeros((h, w, 3), np.uint8)
for y in range(h):
    t = y / max(h - 1, 1)
    shade = wall.astype(np.float32) * (1.05 - 0.12 * t)
    recon[y, :] = np.clip(shade, 0, 255)

# Optional: faint house silhouette suggestion (very subtle) so area isn't empty void
recon_img = Image.fromarray(recon)
rd = ImageDraw.Draw(recon_img)
# soft roof line / wall edge (muted)
rd.line([(900, 120), (1100, 120), (1180, 220)], fill=tuple(int(c * 0.92) for c in wall), width=3)
recon = np.array(recon_img)
recon = cv2.GaussianBlur(recon, (21, 21), 0)

# Mask: rectangular defect zone, excluding dog face
mask = np.zeros((h, w), np.float32)
mask[30:540, 790:1250] = 1.0

# Dog face protection (ellipse)
yy, xx = np.mgrid[:h, :w]
face = ((xx - 640) / 290) ** 2 + ((yy - 560) / 330) ** 2 <= 1.0
# also protect lower ear / cheek
face |= ((xx - 720) / 160) ** 2 + ((yy - 430) / 140) ** 2 <= 1.0
mask[face] = 0

# Soften mask edge
mask = cv2.GaussianBlur(mask, (61, 61), 0)
mask = np.clip(mask, 0, 1)

out = arr.astype(np.float32) * (1 - mask[..., None]) + recon.astype(np.float32) * mask[..., None]
out = np.clip(out, 0, 255).astype(np.uint8)

# Restore ear tip: clone a small patch from the visible spotted ear upward into the blend zone
ear_src = out[380:460, 780:860].copy()  # visible spotted ear area
if ear_src.size:
    ear_up = cv2.resize(ear_src, (100, 110), interpolation=cv2.INTER_CUBIC)
    # place above, with soft alpha
    y0, x0 = 290, 800
    eh, ew = ear_up.shape[:2]
    alpha = np.zeros((eh, ew), np.float32)
    cv2.ellipse(alpha, (ew // 2, eh // 2), (ew // 2 - 4, eh // 2 - 4), 0, 0, 360, 1.0, -1)
    alpha = cv2.GaussianBlur(alpha, (15, 15), 0)
    roi = out[y0 : y0 + eh, x0 : x0 + ew].astype(np.float32)
    blended = roi * (1 - alpha[..., None] * 0.85) + ear_up.astype(np.float32) * (alpha[..., None] * 0.85)
    out[y0 : y0 + eh, x0 : x0 + ew] = np.clip(blended, 0, 255).astype(np.uint8)

# Final light inpaint on seams only
bgr = cv2.cvtColor(out, cv2.COLOR_RGB2BGR)
seam = np.zeros((h, w), np.uint8)
# thin band around mask edge
m8 = (mask * 255).astype(np.uint8)
edges = cv2.Canny(m8, 50, 150)
edges = cv2.dilate(edges, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
edges[face] = 0
if edges.sum() > 0:
    bgr = cv2.inpaint(bgr, edges, 3, cv2.INPAINT_TELEA)

rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
out_img = Image.fromarray(rgb)
out_path = PUBLIC / 'hero-home.png'
out_img.save(out_path, format='PNG', optimize=True)
out_img.crop((700, 30, 1254, 520)).save(PUBLIC / '_blur-removed-preview.png')
Image.fromarray((mask * 255).astype(np.uint8)).save(PUBLIC / '_blur-mask-used.png')
print('written', out_path, out_path.stat().st_size)
