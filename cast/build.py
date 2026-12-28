#!/usr/bin/env python3
"""Cut the mascot sheets into sprites.

species/<group>.py     who is in the cast, one file per species, with fixes for faults in their sheets
sheets/<id>.png        one drawing from OpenArt, 3 x 2 poses on a flat key colour, never modified
  -> out/<id>-<pose>.webp     360 px tall, transparent, white sticker border kept
  -> out/contact-<group>.png  its sprites on cream and on dark, plus a 60 px strip

Usage: python3 cast/build.py [group ...]    every group if none is named; the same input gives the same files
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from importlib import import_module
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from masks import components, dilate, erode, paint_runs

CAST = Path(__file__).resolve().parent
SHEETS, OUT = CAST / "sheets", CAST / "out"
GROUPS = ["cats", "axolotls", "otters", "red_pandas", "foxes"]

POSES = ["typing", "thinking", "handup", "worried", "cheering", "running"]
HEIGHT = 360          # sprite height; the tallest pose of each mascot fills it
GAP = 6               # background slits narrower than twice this become border
PINHOLE = 1500        # and so do enclosed background holes smaller than this many pixels
RING = 5              # outermost pixels forced to pure white, so no key colour survives
CREAM, DARK = "#fff8ef", "#382d27"

# In a species file, `mirror` names poses drawn facing left; they're flipped so that everyone runs to the right.


# ---------- cutting ----------

def cut(mascot, retouch=None):
    """Return the six poses as full-size RGBA images, border clean, tightly trimmed."""
    px = np.asarray(Image.open(SHEETS / f"{mascot['id']}.png").convert("RGB"), float).copy()
    if retouch:
        retouch(px)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    spill = g - np.maximum(r, b) if mascot["key"] == "green" else b - np.maximum(r, g)
    h, w = spill.shape
    px[dilate(spill > 45, 1) & (spill > 8)] = 255     # traces of key colour too thin to cut out are border

    found = components(spill < 110)[:6]
    assert len(found) == 6 and sum(x1 - x0 for _, x0, x1 in found[5]) > 20000, f"{mascot['id']}: need 6 figures"
    cells = {}
    for runs in found:
        ys, xs = [y for y, _, _ in runs], [x for _, x0, x1 in runs for x in (x0, x1)]
        cells[(min(ys) + max(ys)) // h, (min(xs) + max(xs)) * 3 // (2 * w)] = runs
    assert len(cells) == 6, f"{mascot['id']}: figures are not in a 3 x 2 grid"

    poses = {}
    for name, cell in zip(POSES, sorted(cells)):
        runs = cells[cell]
        window = np.s_[min(y for y, _, _ in runs):max(y for y, _, _ in runs) + 1,
                       min(x for _, x, _ in runs):max(x for _, _, x in runs)]
        body = np.pad(paint_runs((h, w), runs)[window], 20)
        art = np.pad(px[window], ((20, 20), (20, 20), (0, 0)), constant_values=255)
        solid = erode(dilate(body, GAP), GAP)                     # close slits
        solid = dilate(erode(solid, 4), 4)                        # drop specks and hairs
        for hole in components(~solid)[1:]:
            if sum(x1 - x0 for _, x0, x1 in hole) < PINHOLE:
                solid |= paint_runs(solid.shape, hole)
        art[dilate(solid & ~body, 3)] = 255                       # whatever was closed becomes border
        art[~erode(solid, RING)] = 255                            # clean white rim, no fringe
        soft = Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))
        alpha = np.clip((np.asarray(soft, float) - 127.5) * 1.8 + 127.5, 0, 255)
        img = Image.fromarray(np.dstack([art, alpha]).round().astype(np.uint8), "RGBA")
        img = img.crop(img.getchannel("A").getbbox())
        poses[name] = img.transpose(Image.FLIP_LEFT_RIGHT) if name in mascot.get("mirror", []) else img
    return poses


def shrink(img, scale):
    """Resize with premultiplied alpha, then refill transparent pixels with white."""
    size = [max(1, round(v * scale)) for v in img.size]
    a = np.asarray(img, float)
    alpha = a[..., 3:] / 255
    layers = [Image.fromarray(ch.astype(np.float32)).resize(size, Image.LANCZOS)
              for ch in np.moveaxis(np.dstack([a[..., :3] * alpha, alpha]), 2, 0)]
    out = np.dstack([np.asarray(x, float) for x in layers])
    alpha = np.clip(out[..., 3:], 0, 1)
    rgb = np.where(alpha > 0.004, out[..., :3] / np.maximum(alpha, 0.004), 255)
    return Image.fromarray(np.clip(np.dstack([rgb, alpha * 255]), 0, 255).round().astype(np.uint8), "RGBA")


def feet_centre(img):
    """Middle of whatever touches the ground, so poses swap in place without a sideways jump."""
    a = np.asarray(img)[..., 3] > 127
    cols = np.flatnonzero(a[-max(1, img.height // 12):].any(axis=0))
    return (cols[0] + cols[-1]) / 2


def sprites(mascot, retouch=None):
    """One scale per mascot. Sitting poses share one canvas; running gets its own width."""
    poses = cut(mascot, retouch)
    scale = HEIGHT / max(p.height for p in poses.values())
    small = {n: shrink(p, scale) for n, p in poses.items()}
    sitting = {n: feet_centre(p) for n, p in small.items() if n != "running"}
    half = int(np.ceil(max(max(c, small[n].width - c) for n, c in sitting.items())))
    out = {}
    for name, img in small.items():
        width = 2 * half if name in sitting else img.width
        x = round(half - sitting[name]) if name in sitting else 0
        canvas = Image.new("RGBA", (width, HEIGHT), (255, 255, 255, 0))
        canvas.paste(img, (max(0, min(x, width - img.width)), HEIGHT - img.height))
        out[name] = canvas
    return out


# ---------- contact sheet ----------

def contact(cast):
    big, cell, small, left, top = 200, 226, 60, 120, 40
    w = left + 6 * cell + 20
    strip_y = top + len(cast) * (big + 16) + 34
    h = strip_y + 6 * (small + 12) + 20
    font = ImageFont.load_default(18)
    sheet = Image.new("RGB", (2 * w, h))
    draw = ImageDraw.Draw(sheet)

    def put(img, size, cx, bottom):
        s = shrink(img, size / HEIGHT)
        sheet.paste(s, (round(cx - s.width / 2), bottom - s.height), s)

    for side, (bg, ink) in enumerate(((CREAM, DARK), (DARK, CREAM))):
        ox = side * w
        draw.rectangle([ox, 0, ox + w, h], fill=bg)
        for i, pose in enumerate(POSES):
            draw.text((ox + left + (i + .5) * cell, 22), pose, ink, font, anchor="mm")
            draw.text((ox + 14, strip_y + i * (small + 12) + small // 2), pose, ink, font, anchor="lm")
        draw.text((ox + 14, strip_y - 16), "60 px, actual size", ink, font, anchor="lm")
        for j, (m, imgs) in enumerate(cast):
            bottom = top + (j + 1) * (big + 16) - 8
            draw.text((ox + 14, bottom - big // 2), m["name"], ink, font, anchor="lm")
            for i, pose in enumerate(POSES):
                put(imgs[pose], big, ox + left + (i + .5) * cell, bottom)
                put(imgs[pose], small, ox + left + 50 + j * 100, strip_y + i * (small + 12) + small)
    return sheet


def build(group):
    species = import_module(f"species.{group}")
    cast = [(m, sprites(m, species.RETOUCH.get(m["id"]))) for m in species.MASCOTS if (SHEETS / f"{m['id']}.png").exists()]
    for m, imgs in cast:
        for pose, img in imgs.items():
            img.save(OUT / f"{m['id']}-{pose}.webp", "WEBP", quality=92, alpha_quality=100, method=4, exact=True)
    contact(cast).save(OUT / f"contact-{group}.png")
    return f"{group}: {', '.join(m['name'] for m, _ in cast)}"


def main():
    OUT.mkdir(exist_ok=True)
    with ProcessPoolExecutor(4) as pool:
        print(*pool.map(build, sys.argv[1:] or GROUPS), sep="\n")


if __name__ == "__main__":
    main()
