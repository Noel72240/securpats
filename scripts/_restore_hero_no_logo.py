"""Restore hero photo without the SécurPats logo panel (original clean source)."""
from pathlib import Path
import shutil

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
src = PUBLIC / 'orig-1780240460593-unnamed.png'
dst = PUBLIC / 'hero-home.png'
shutil.copyfile(src, dst)
print('restored', dst, dst.stat().st_size)
