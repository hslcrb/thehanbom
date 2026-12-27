"""Smaller colour maps for mobile and software rendering."""
from pathlib import Path
from PIL import Image
dst=Path('public/compact')
dst.mkdir(exist_ok=True)
for name in ('map00.webp','map01.webp','map10.webp','map11.webp','sky.jpg','dusk.jpg'):
    src=Image.open(dst.parent/name)
    src.thumbnail((2048,2048),Image.Resampling.LANCZOS)
    src.save(dst/name,quality=86)
