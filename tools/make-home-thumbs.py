#!/usr/bin/env python3
"""Thumbnails for the home page's study wall (2026-12-05, launch plan item 16): the tiles are about 200 x 148 CSS pixels, but the
source pictures in mvp/img/home are 1672 x 941. Each becomes mvp/img/home/thumbs/<name>.webp, 480 pixels wide (enough for a 2x screen)."""
import pathlib
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
src, out = ROOT / 'mvp/img/home', ROOT / 'mvp/img/home/thumbs'
out.mkdir(exist_ok=True)
for f in sorted([*src.glob('*.webp'), *src.glob('*.jpg')]):
    if f.stem.startswith('illustration'): continue
    im = Image.open(f).convert('RGB'); w = 480; im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(out / (f.stem + '.webp'), 'WEBP', quality=78, method=6)
print(len(list(out.glob('*.webp'))), 'thumbnails,', sum(p.stat().st_size for p in out.glob('*.webp')) // 1024, 'kB')
