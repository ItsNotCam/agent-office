#!/usr/bin/env python3
"""Cut the decor sheets into pictures for the office.

sheets/<sheet>.png  one drawing from OpenArt: a grid of objects on a flat key colour, no white border, never modified
  -> ../web/img/decor-<name>.webp   trimmed, transparent, slightly softer than the mascots
  -> ../web/decor.js                its `const SIZE` line: every picture's width and height
  -> contact.png                    everything on cream and on dark

Usage: python3 decor/build.py     the same input gives the same files

To draw another sheet: the model, settings and reference in cast/RECIPE.md, with "Use the reference image ONLY as the style
guide", "exactly 12 separate objects in a strict grid of 4 columns by 3 rows", "seen straight from the front and very slightly
from above" (or "perfectly flat and straight-on" for pictures, shelves and rugs), "NO white sticker border" and a flat #FF00FF
background (#00FF00 if anything is purple). Then list its names in SHEETS, and give standing pieces a width in decor.js.
"""
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "cast"))
from masks import components, paint_runs  # noqa: E402

IMG, JS = HERE.parent / "web/img", HERE.parent / "web/decor.js"
CREAM, DARK = "#fff8ef", "#382d27"

# sheet: columns, then the names in reading order. In "iso" the long front edge faces the lower left.
SHEETS = {
    "cosy": (4, "lamp monstera fig snake gold teal cattree boxes stack blankets teatable pouf"),
    "paint-a": (4, "p-greenhouse p-nook p-whale p-cake p-leaf p-books p-lighthouse p-bread p-cacti p-story p-goldfish p-doughnut"),
    "paint-b": (4, "p-planet p-park p-shapes p-piano p-rocket p-maple p-vase p-guitar p-moon p-pumpkins p-sunset p-record"),
    "rugs": (4, "r-garden r-books r-ocean r-bakery r-space r-autumn r-studio r-music r-cream r-jute r-paw r-teal"),
    "shelves": (3, "s-garden s-books s-ocean s-bakery s-space s-autumn s-studio s-music w-cork w-photos w-pegs w-macrame"),
    "theme-a": (4, "cactus ladder geranium bookcase globe wingchair aquarium chest lighthouse cart baguettes flour"),
    "theme-b": (4, "telescope rocket planet maple pumpkins apples easel paints canvases guitar records drum"),
    "desk": (5, "d-yarn d-fish d-mug d-post d-tin d-bowl d-lily d-pearl d-pebbles d-shell d-bamboo d-apples d-acorns d-mushrooms d-cactus "
                "d-lamp d-pencils d-succulent d-books d-globe"),
    "iso": (4, "sofa armchair coffeetable lowcase kitchen fridge coffeebar meeting bench bed rack stool"),
    "theme-c": (4, "bonsai paperlamp tealow tent backpack campfire arcade boardgames tv xmas sled stove"),
    "paint-c": (4, "p-fuji p-lake p-castle p-cabin p-tea p-firs p-knight p-mittens p-bamboo p-campfire p-puzzle p-snowflake"),
    "mixed": (4, "s-tea s-camp s-games s-winter r-tea r-camp r-games r-winter coats umbrellas sideboard folders"),
    "office": (4, "cooler copier cabinet server board vending bins archive officeplant binders swivel screen"),
    "office-wall": (4, "o-whiteboard o-kanban o-cork o-map o-screen o-planner o-shelf o-mail o-clock o-cert o-poster o-chart"),
    "office-iso": (4, "conference lounge loungechair lowtable printer files kitchenette booth reception roundtable binderlow planter"),
    "garden": (4, "bush hedge flowerbush daisies tree blossom fir post tulips rocks pond lantern"),
}


# Red flags mean "needs you" in the office, so the castle painting loses its pennants: boxes filled with the sky on either side.
ERASE = {"paint-c": [(985, 133, 1003, 147), (1015, 110, 1038, 124), (1043, 133, 1060, 147)]}


def erase(px, boxes):
    for x0, y0, x1, y1 in boxes:
        t = np.linspace(0, 1, x1 - x0)[None, :, None]
        px[y0:y1, x0:x1] = px[y0:y1, x0 - 1][:, None] * (1 - t) + px[y0:y1, x1][:, None] * t


def unkey(px):
    """Take the key colour out: colour and opacity per pixel, with edge pixels unmixed so no key colour survives."""
    edge = np.concatenate([px[:4].reshape(-1, 3), px[-4:].reshape(-1, 3)])
    key = np.median(edge, axis=0)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    spill = g - np.maximum(r, b) if key[1] > 128 else np.minimum(r, b) - g
    full = np.median(spill[:4])
    alpha = 1 - np.clip((spill - 45) / (full - 25 - 45), 0, 1)
    out = (px - (1 - alpha[..., None]) * key) / np.maximum(alpha[..., None], .05)
    return np.clip(out, 0, 255), np.clip((alpha - .3) / .6, 0, 1)


def soften(rgb):
    """A little paler and greyer than the mascots, so they stand out in front."""
    grey = rgb @ [.3, .59, .11]
    return (grey[..., None] + (rgb - grey[..., None]) * .86) * .9 + np.array([255, 246, 230]) * .1


def square_up(img):
    """Shear and stretch a piece of furniture until both of its floor edges run at exactly 2:1."""
    a = np.asarray(img)[..., 3] > 127
    pts = [(x, int(np.flatnonzero(a[:, x])[-1])) for x in range(a.shape[1]) if a[:, x].any()]
    hull = []
    for p in pts:  # the lower outline, wrapped tight
        while len(hull) > 1 and (hull[-1][0] - hull[-2][0]) * (p[1] - hull[-2][1]) - (hull[-1][1] - hull[-2][1]) * (p[0] - hull[-2][0]) >= 0:
            hull.pop()
        hull.append(p)
    edges = [(q[0] - p[0], (q[1] - p[1]) / (q[0] - p[0])) for p, q in zip(hull, hull[1:])]
    down = max(e for e in edges if .2 < e[1] < .8)[1]
    up = -max(e for e in edges if -.8 < e[1] < -.2)[1]
    shear, tall = (up - down) / 2, 1 / (up + down)
    w, h = img.size
    drop = min(0, shear * w)
    size = (w, round((h + abs(shear) * w) * tall))
    return img.transform(size, Image.AFFINE, (1, 0, 0, -shear, 1 / tall, drop), Image.BICUBIC), down, up


def cut(job):
    sheet, (cols, names) = job
    names = names.split()
    px = np.asarray(Image.open(HERE / f"sheets/{sheet}.png").convert("RGB"), float).copy()
    erase(px, ERASE.get(sheet, []))
    rgb, alpha = unkey(px)
    rgb = soften(rgb)
    h, w = alpha.shape
    rows, cells = len(names) // cols, {}
    for runs in components(alpha > .5):
        if sum(x1 - x0 for _, x0, x1 in runs) < 60:
            break
        cy = (runs[0][0] + runs[-1][0]) / 2
        cx = (min(x0 for _, x0, _ in runs) + max(x1 for *_, x1 in runs)) / 2
        cells.setdefault(int(cy * rows / h) * cols + int(cx * cols / w), []).extend(runs)
    assert set(cells) == set(range(len(names))), f"{sheet}: found cells {sorted(cells)}"
    done, notes = {}, []
    for i, name in enumerate(names):
        mask = np.asarray(Image.fromarray(paint_runs((h, w), cells[i])).convert("L").resize((w, h))) > 0
        near = mask.copy()
        near[1:] |= mask[:-1]; near[:-1] |= mask[1:]; near[:, 1:] |= mask[:, :-1]; near[:, :-1] |= mask[:, 1:]
        img = Image.fromarray(np.dstack([rgb, alpha * near * 255]).round().astype(np.uint8), "RGBA")
        img = img.crop(Image.fromarray((mask * 255).astype(np.uint8)).getbbox())
        if sheet in ("iso", "office-iso") and name not in ("conference", "roundtable"):  # those two have no straight floor edge
            img, down, up = square_up(img)
            notes.append(f"{name} {down:.2f}/{up:.2f}")
        if name[:2] == "p-":
            img = img.crop((2, 2, img.width - 2, img.height - 2))  # inside the frame's own outline, so it hangs with crisp edges
        img.save(IMG / f"decor-{name}.webp", "WEBP", quality=88, method=6)
        done[name] = img
    if notes:
        print("floor edges before squaring up:", ", ".join(notes))
    return done


def contact(all_):
    cell, cols = 150, 12
    rows = -(-len(all_) // cols)
    sheet = Image.new("RGB", (cell * cols, cell * rows * 2), CREAM)
    sheet.paste(DARK, (0, cell * rows, cell * cols, cell * rows * 2))
    for i, img in enumerate(all_.values()):
        small = img.copy()
        small.thumbnail((cell - 14, cell - 14), Image.LANCZOS)
        for y in (0, cell * rows):
            sheet.paste(small, (i % cols * cell + (cell - small.width) // 2, y + i // cols * cell + (cell - small.height) // 2), small)
    sheet.save(HERE / "contact.png")


def main():
    with ProcessPoolExecutor() as pool:
        all_ = {k: v for part in pool.map(cut, SHEETS.items()) for k, v in part.items()}
    contact(all_)
    line = "const SIZE = {" + ", ".join(f"{n if n.isalpha() else repr(n)}: [{i.width}, {i.height}]" for n, i in all_.items()) + "};"
    if JS.exists():
        JS.write_text(re.sub(r"^const SIZE = .*$", lambda _: line, JS.read_text(), flags=re.M))
    print(f"{len(all_)} pictures, {sum((IMG / f'decor-{n}.webp').stat().st_size for n in all_) // 1024} KB")


if __name__ == "__main__":
    main()
