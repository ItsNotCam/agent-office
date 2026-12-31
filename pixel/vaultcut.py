"""Cuts the vault's furniture out of large sheets, which an image model made, and brings it down to our pixels: python3 -B pixel/vaultcut.py SHEETS

SHEETS is a folder with those sheets. They aren't in the repo, see "Cut art" in docs/BIOMES.md, and can't be made again: a model gives another picture each time. What comes out is in pixel/vault/, one small picture a piece, and that's all that pixel/build.py needs. Every dot takes the
colour that most of its spot in the large picture has, out of the vault's own few colours, so edges stay hard. A dark line goes round the whole.
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
# The vault's colours, dark to light. Everything in it is made of these.
INKS = {
    "ink": "#0b0d0c", "steel": "#161d1a #232d29 #36433d #4e5f57 #6c8075 #93a698 #c2d0c2", "rust": "#36190f #5f2c16 #8c4822 #b87339", "must": "#5a4110 #93701c #cda12e #edcb62",
    "green": "#0f2c1e #1c6440 #38c274 #b2ffcc", "amber": "#7a4210 #d9821f #ffbe4a #ffeaad", "red": "#360f12 #6b1c1c #a83029 #de6248", "blue": "#14213d #23417c #3b69b3 #7ba3d8",
    "skin": "#7c4a34 #bd8660 #e4ba90", "wood": "#271810 #432c1c #65452a #8c653f", "cream": "#6f6a52 #aba487 #e4dec3", "olive": "#23281a #3b4125 #5b6135 #83854f", "leaf": "#16301a #2c5a26 #539036 #8cc14e",
    "violet": "#4a3f78 #8f7fd0 #d9cffc",
}
RAMPS = {k: [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in v.split()] for k, v in INKS.items()}
ALL = np.array([c for r in RAMPS.values() for c in r], float)

# sheet, its spot there [left, top, right, bottom], how many of its dots go into one of ours, and the ramps it may use
PIECES = {
    "bunk": ("bunk1", (110, 70, 520, 540), 10, "ink steel cream olive rust"),
    "locker": ("bunk1", (640, 50, 910, 540), 12.5, "ink steel rust"),
    "desk": ("bunk1", (1030, 130, 1440, 550), 11, "ink steel rust green cream amber"),
    "trunk": ("bunk1", (120, 620, 460, 920), 11.5, "ink steel must rust"),
    "stool": ("bunk1", (670, 640, 870, 910), 15, "ink steel rust"),
    "sprout": ("bunk1", (1150, 650, 1330, 900), 12, "ink steel rust leaf"),
    "jukebox": ("hall1", (130, 90, 400, 480), 10, "ink rust must amber red steel"),
    "table": ("hall1", (560, 130, 900, 450), 10.4, "ink wood steel cream"),
    "sofa": ("hall1", (980, 100, 1430, 510), 10.6, "ink red rust must steel"),
    "chair": ("hall1", (140, 530, 420, 900), 17, "ink steel red"),
    "chairback": ("hall1", (590, 550, 860, 900), 17, "ink steel red"),
    "plant": ("hall1", (1070, 520, 1350, 920), 11.5, "ink steel leaf"),
    "sickbed": ("rooms1", (88, 98, 433, 407), 8.4, "ink steel cream"),
    "screen": ("rooms1", (625, 87, 929, 421), 10.1, "ink steel cream"),
    "cabinet": ("rooms1", (1183, 61, 1398, 440), 8.6, "ink steel olive cream leaf blue"),
    "bench": ("rooms1", (63, 564, 447, 871), 8.7, "ink wood rust steel blue"),
    "lathe": ("rooms1", (593, 558, 950, 907), 9.4, "ink olive steel"),
    "hoist": ("rooms1", (1089, 512, 1454, 920), 8.7, "ink rust red steel"),
    "bank": ("rooms2", (80, 73, 471, 468), 8.0, "ink steel green amber cream"),
    "mic": ("rooms2", (623, 160, 934, 459), 9.1, "ink wood rust steel amber"),
    "reels": ("rooms2", (1150, 134, 1386, 461), 8.7, "ink wood rust steel cream"),
    "trough": ("rooms2", (80, 622, 484, 903), 8.1, "ink steel cream leaf wood rust"),
    "tube": ("rooms2", (611, 593, 918, 855), 8.1, "ink steel violet"),
    "barrel": ("rooms2", (1183, 618, 1358, 904), 10.3, "ink blue rust"),
    "tank": ("rooms3", (139, 110, 387, 429), 6.5, "ink steel rust"),
    "valve": ("rooms3", (632, 109, 903, 418), 9.7, "ink steel red"),
    "pipe": ("rooms3", (1061, 160, 1464, 435), 9.6, "ink steel rust"),
    "pupil": ("rooms3", (139, 617, 393, 885), 10.6, "ink wood rust steel cream"),
    "board": ("rooms3", (577, 544, 940, 939), 10.1, "ink wood rust green cream"),
    "globe": ("rooms3", (1115, 559, 1404, 937), 10.3, "ink wood rust steel blue must"),
}


def nearest(rgb, inks):
    """Which of the inks each dot is nearest to, where lightness counts most."""
    w = np.array([.9, 1.25, .7])
    return np.argmin((((rgb[..., None, :] - inks) * w) ** 2).sum(-1), -1)


def cut(sheet, spot, by, ramps, way="most"):
    im = np.asarray(sheet.convert("RGBA").crop(spot), float)
    rgb, a = im[..., :3], im[..., 3] > 200
    pink = (rgb[..., 0] > 150) & (rgb[..., 2] > 150) & (rgb[..., 1] < 90) & (np.abs(rgb[..., 0] - rgb[..., 2]) < 90)
    solid = a & ~pink
    ys, xs = np.nonzero(solid)
    rgb, solid = rgb[ys.min():ys.max() + 1, xs.min():xs.max() + 1], solid[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    rgb = np.clip((rgb - 20) * 1.16 + 12, 0, 255)  # a little more contrast, as much of it goes when it's made small
    inks = np.array([c for r in ramps.split() for c in RAMPS[r]], float)
    H, W = solid.shape
    h, w = round(H / by), round(W / by)
    out = np.zeros((h, w, 4), np.uint8)
    for j in range(h):
        for i in range(w):
            part = np.s_[int(j * H / h):int((j + 1) * H / h), int(i * W / w):int((i + 1) * W / w)]
            on = solid[part]
            if on.mean() < .5:
                continue
            dots = rgb[part][on]
            if way == "mean":
                c = inks[nearest(dots.mean(0), inks)]
            else:
                which = nearest(dots, inks)
                n = np.bincount(which, minlength=len(inks)).astype(float)
                if way == "mix":  # what most of it is, but near the middle of all of it
                    far = np.sqrt((((inks - dots.mean(0)) * [.9, 1.25, .7]) ** 2).sum(-1))
                    n = n / len(dots) - far / 90
                c = inks[np.argmax(n)]
            out[j, i] = (*c.astype(int), 255)
    if "green" in ramps and "must" not in ramps and "wood" not in ramps:  # a screen glows
        for dark, light in zip(RAMPS["green"][-2::-1], RAMPS["green"][:0:-1]):
            out[(out[..., :3] == dark).all(-1) & (out[..., 3] > 0), :3] = light
    return lined(out)


def lined(px):
    """The same with a dark line round it."""
    out = np.zeros((px.shape[0] + 2, px.shape[1] + 2, 4), np.uint8)
    out[1:-1, 1:-1] = px
    full = out[..., 3] > 0
    near = np.zeros_like(full)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        near |= np.roll(full, (dy, dx), (0, 1))
    out[near & ~full] = (*RAMPS["ink"][0], 255)
    return Image.fromarray(out)


if __name__ == "__main__":
    way = sys.argv[2] if len(sys.argv) > 2 else "mix"
    to = sys.argv[3] if len(sys.argv) > 3 else HERE + "/vault"
    os.makedirs(to, exist_ok=True)
    for name, (sheet, spot, by, ramps) in PIECES.items():
        im = cut(Image.open(f"{sys.argv[1]}/{sheet}.png"), spot, by, ramps, way)
        im.save(f"{to}/{name}.png", optimize=True)
        print(name, im.size)
