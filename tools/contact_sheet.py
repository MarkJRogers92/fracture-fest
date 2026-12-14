#!/usr/bin/env python3
"""One labelled grid of textured thumbnails per project (falls back to preview)."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CELL = 256
for proj in sorted(p for p in ROOT.iterdir() if p.is_dir() and p.name not in ("tools", "manifests")):
    items = []
    for a in sorted(d for d in proj.iterdir() if d.is_dir()):
        thumb = None
        for sub, name in (("textured", "textured_thumbnail_url.png"), ("preview", "preview_thumbnail_url.png")):
            f = a / sub / name
            if f.exists():
                thumb = (f, sub)
                break
        items.append((a.name, thumb))
    if not items:
        continue
    cols = 6
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * CELL, rows * (CELL + 22)), (30, 30, 34))
    d = ImageDraw.Draw(sheet)
    for i, (name, thumb) in enumerate(items):
        x, y = (i % cols) * CELL, (i // cols) * (CELL + 22)
        if thumb:
            im = Image.open(thumb[0]).convert("RGBA")
            im.thumbnail((CELL, CELL))
            bg = Image.new("RGBA", (CELL, CELL), (60, 60, 66, 255))
            bg.alpha_composite(im, ((CELL - im.width) // 2, (CELL - im.height) // 2))
            sheet.paste(bg.convert("RGB"), (x, y))
            label = name + ("" if thumb[1] == "textured" else " (untextured)")
        else:
            label = name + " (pending)"
        d.text((x + 6, y + CELL + 4), label, fill=(230, 230, 230))
    out = ROOT / f"contact-sheet-{proj.name}.png"
    sheet.save(out)
    print(out)
