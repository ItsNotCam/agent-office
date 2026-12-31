"""Cuts what stands on the wasteland's map out of large sheets, which an image model made, and brings it down to our pixels: python3 -B pixel/wastecut.py SHEETS

SHEETS is a folder with those sheets. They aren't in the repo, see "Cut art" in docs/BIOMES.md, and can't be made again: a model gives another picture each time. What comes out is in pixel/wasteart/, one small picture a piece, and that's all that pixel/build.py needs, see wastemap.py.
Every dot takes the colour that most of its spot in the large picture has, out of the few below, so edges stay hard and nothing is blurred. A dark line goes round the whole.
"""
import os
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
# All that stands on the map is made of these, dark to light.
INKS = {
    "ink": "#15111d #241f22", "rock": "#38332f #524b43 #70675a #918773 #b3a88f", "earth": "#33271c #4c3b28 #685238 #85694a #a3865f", "rust": "#381c14 #5a2a1a #81402a #a95c36", "wood": "#3e2f23 #5f4a36 #80684c", "ochre": "#745834 #8f6e42",
    "red": "#4d1819 #7c2724 #ab3f33", "green": "#1c2a24 #2f463a #48665a #6f8b78", "blue": "#2c3c4a #48647a #7892a2", "pale": "#a39c8b #c9c2ad #e6dfc9", "must": "#7d6126 #b08c37",
    "glow": "#2f4a17 #55801f #8bbb2f #c1f360", "lamp": "#eba93b #ffd571", "fire": "#dc6a24 #f8a63c",
}
RAMPS = {k: [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in v.split()] for k, v in INKS.items()}
ROCK, JUNK = "ink rock earth rust", "ink rock earth rust wood red green blue pale"
W = np.array([.9, 1.2, .8])

# name: the sheet, its box there [left, top, right, bottom], how many dots across it becomes, and the ramps it may use
PIECES = {
    "hill0": ("hills", (1064, 192, 1508, 484), 196, ROCK), **{f"hill{k + 1}": ("vault", (8, 164, 1528, 892), wide, ROCK) for k, wide in enumerate((260, 320, 385, 450))},
    **{f"yard{k}": ("yard", (44, 40, 1500, 920), wide, JUNK + " ochre") for k, wide in enumerate((260, 340, 400))},
    **{f"town{k}": ("town", (16, 20, 1520, 928), wide, JUNK + " ochre") for k, wide in enumerate((450, 560, 670))},
    **{f"junk{k}": ("clutter", box, round((box[2] - box[0]) / 5.4), JUNK) for k, box in enumerate((
        (40, 108, 308, 328), (376, 68, 644, 328), (708, 96, 960, 332), (1072, 88, 1272, 328), (52, 380, 296, 616), (352, 428, 664, 616), (696, 408, 976, 620), (1032, 400, 1316, 632),
        (44, 736, 328, 916), (372, 700, 664, 920), (760, 668, 912, 956), (1008, 724, 1320, 928)))},
    "ridge": ("hills", (24, 648, 528, 936), 200, ROCK), "crag": ("hills", (568, 556, 976, 980), 150, ROCK), "heap": ("hills", (1060, 688, 1496, 940), 130, ROCK),
    **{f"bowl{k}": ("crater", (52, 84, 1484, 924), wide, JUNK + " glow") for k, wide in enumerate((330, 450, 590))},
    **{f"park{k}": ("ball", (96, 48, 1440, 972), wide, JUNK) for k, wide in enumerate((330, 420, 530, 650))},
    **{f"shack{k}": ("shacks", box, round((box[2] - box[0]) / 5), JUNK + " lamp") for k, box in enumerate((
        (388, 28, 636, 336), (688, 60, 988, 320), (1040, 68, 1316, 336), (32, 92, 328, 312), (752, 356, 932, 668), (32, 360, 336, 652), (1028, 392, 1324, 648), (384, 420, 668, 640),
        (392, 692, 656, 952), (28, 696, 320, 932), (716, 704, 980, 952), (1032, 748, 1312, 940)))},
    **{f"ruin{k}": ("ruins", box, round((box[2] - box[0]) / 3.1), JUNK) for k, box in enumerate((
        (36, 28, 420, 328), (496, 48, 860, 312), (964, 28, 1300, 312), (28, 388, 388, 616), (464, 364, 904, 628), (980, 364, 1312, 632), (20, 636, 424, 968), (496, 648, 876, 964), (940, 736, 1308, 960)))},
    **{f"tower{k}": ("city", box, round((box[2] - box[0]) / 2.3), "ink rock earth rust") for k, box in enumerate((
        (56, 52, 300, 516), (408, 76, 712, 504), (764, 84, 1100, 508), (1160, 144, 1500, 516), (24, 608, 344, 940), (404, 548, 684, 948), (736, 664, 1116, 904), (1136, 684, 1516, 932)))},
    "plane": ("big", (772, 36, 1456, 452), 250, JUNK), "mast": ("big", (76, 420, 388, 984), 96, JUNK + " fire"),
    **{f"sunk{k}": ("big", (1096, 472, 1464, 880), wide, JUNK) for k, wide in enumerate((62, 84, 108))},  # the same dish without its foot, for the pool of a crater
    "dish": ("big", (1096, 472, 1464, 980), 116, JUNK), "tank": ("big", (612, 492, 880, 984), 72, JUNK),
    **{f"deck{k}": ("road", box, round((box[2] - box[0]) / 1.6), "ink rock earth rust pale") for k, box in enumerate(((24, 88, 520, 392), (540, 136, 1008, 392), (1096, 212, 1312, 408)))},
    "pylon": ("road", (736, 444, 844, 644), 58, "ink rock rust"), "fallen": ("road", (880, 528, 1044, 628), 84, "ink rock rust"), "board": ("road", (1068, 472, 1172, 640), 34, "ink rock rust wood pale"),
    "bus": ("road", (16, 484, 208, 628), 62, JUNK), "car0": ("road", (224, 524, 384, 628), 42, JUNK), "car1": ("road", (396, 504, 520, 624), 36, JUNK), "tyres": ("road", (540, 504, 716, 636), 46, JUNK),
    "rubble": ("road", (1188, 532, 1336, 652), 42, ROCK), **{f"dead{k}": ("road", box, round((box[2] - box[0]) / 3.6), "ink rock wood") for k, box in enumerate((
        (32, 696, 132, 912), (188, 736, 264, 916), (320, 740, 428, 916), (484, 736, 536, 916)))},
    "stump": ("road", (592, 828, 692, 916), 22, "ink rock wood"), "bones": ("road", (736, 796, 936, 900), 48, "ink rock earth pale"), "camp": ("road", (972, 784, 1124, 908), 40, "ink rock rust wood fire lamp"),
    "fence": ("road", (1156, 784, 1320, 912), 40, "ink rock wood"),
}


def solid(im):
    a = np.asarray(im.convert("RGBA"), float)
    r, g, b, t = (a[..., n] for n in range(4))
    return (t > 200) & ~((r > 110) & (b > 110) & (g < .62 * np.minimum(r, b)) & (abs(r - b) < 90))


def cut(sheet, box, wide, ramps):
    im = sheet.crop(box)
    on, rgb = solid(im), np.asarray(im.convert("RGB").filter(ImageFilter.MedianFilter(3)), float)
    H, L = on.shape
    w, h = wide, round(H * wide / L)
    small = lambda layer: np.asarray(Image.fromarray(layer.astype(np.float32)).resize((w, h), Image.BOX))
    lit = (rgb[..., 0] > 205) & (rgb[..., 2] < 120) & (rgb[..., 0] - rgb[..., 2] > 125)
    grey = rgb.mean(-1, keepdims=True)
    rgb = np.clip((grey + (rgb - grey) * .96 - 34) * 1.2 + 36, 0, 255)  # a bit lighter, and with more between dark and light, as much of that goes when it's made small
    inks = np.array([c for r in ramps.split() for c in RAMPS[r]], float)
    names = [r for r in ramps.split() for _ in RAMPS[r]]
    near = np.stack([(((rgb - c) * W) ** 2).sum(-1) for c in inks]).argmin(0)
    full = small(on)
    much = np.stack([small(on & (near == k)) for k in range(len(inks))]) / np.maximum(full, 1e-6)
    mean = np.stack([small(np.where(on, rgb[..., k], 0)) for k in range(3)], -1) / np.maximum(full, 1e-6)[..., None]
    far = np.stack([np.sqrt((((mean - c) * W) ** 2).sum(-1)) for c in inks])
    score = much - far / 80  # what most of it is, but near the middle of all of it
    for k, name in enumerate(names):
        if name in ("lamp", "fire"):  # a lit window stays a window, however small, and nothing else becomes one
            m = small(on & (near == k) & lit) / np.maximum(full, 1e-6)
            score[k] = np.where(m > .3, m + 1, -9)
    which = score.argmax(0)
    out = np.zeros((h, w, 4), np.uint8)
    out[full > .5] = np.concatenate([inks[which], np.full((h, w, 1), 255)], -1)[full > .5]
    return lined(single(out))


def single(px):
    """Without the dots that stand alone among others: they take the colour of those round them."""
    was = px.copy()
    h, w = px.shape[:2]
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if not was[y, x, 3]:
                continue
            by = [tuple(was[y + a, x + b]) for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0))]
            if tuple(was[y, x]) not in by:
                best = max(by, key=by.count)
                if best[3] and by.count(best) > 1:
                    px[y, x] = best
    return px


def lined(px):
    """The same with a dark line round it."""
    out = np.zeros((px.shape[0] + 2, px.shape[1] + 2, 4), np.uint8)
    out[1:-1, 1:-1] = px
    full = out[..., 3] > 0
    near = np.zeros_like(full)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        near |= np.roll(full, (dy, dx), (0, 1))
    out[near & ~full] = (*RAMPS["ink"][0], 255)
    ys, xs = np.nonzero(out[..., 3])
    return Image.fromarray(out[ys.min():ys.max() + 1, xs.min():xs.max() + 1])


def one(name):
    sheet, box, wide, ramps = PIECES[name]
    im = cut(Image.open(f"{sys.argv[1]}/{sheet}.png"), box, wide, ramps)
    im.save(f"{HERE}/wasteart/{name}.png", optimize=True)
    return f"{name} {im.size}"


if __name__ == "__main__":
    only = sys.argv[2:]
    os.makedirs(HERE + "/wasteart", exist_ok=True)
    with Pool(8) as pool:
        print(*pool.map(one, [n for n in PIECES if not only or any(n.startswith(o) for o in only)]), sep="  ")
