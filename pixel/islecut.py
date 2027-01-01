"""Cuts what stands on and around the islands of the archipelago out of large sheets, which an image model made, and brings it down to our pixels, as wastecut.py does for the wasteland: python3 -B pixel/islecut.py

Those sheets are in pixel/sheets/archipelago/, see "Cut art" in docs/BIOMES.md, and can't be made again: a model gives another picture each time. What comes out is in pixel/isleart/, one small picture a piece, and that's
all that pixel/build.py needs, see islemap.py.
"""
import os
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

import wastecut
from overcut import named, row
from wastecut import HERE

ART = HERE + "/isleart"
# The sunny inks of the islands. None of them is as yellow as a lamp, so what's lit stays apart from a wall in the sun.
INKS = {
    "sand": "#86663f #b08a56 #d3b178 #e9d19c #f7e8c2", "white": "#59627a #8891a6 #b3bac8 #d8dce0 #f6f3e8", "lime": "#35353c #55555a #7b7871 #a49c8b #cabfa5 #e6ddc4", "ash": "#19171d #2b2930 #423f47 #5d5960",
    "teak": "#25160f #42281a #633f27 #875a36 #ab7e4f", "thatch": "#523a20 #78582d #a07c3e #c4a159 #dfc583", "tile": "#5e2419 #8a3b27 #b25634 #d37a4c", "gold": "#70480f #a8701c #d19a2c #e8c766",
    "jungle": "#10261d #193c28 #275630 #3e7a38 #64a043 #97c45a", "lagoon": "#0d4456 #12687a #1b959c #3fc0b8 #8de2d2", "foam": "#c5ece8 #f0fbf7", "blue": "#1f3766 #2f5a9c #4a86c8 #86b9e2",
    "butter": "#9a6a2a #c9953f #e6bd62 #f0d48c", "coral": "#8c3a33 #b9534a #dc7a68 #eda28c", "mint": "#2f6b53 #5a9d79 #93c79f #c0e0b9", "bloom": "#8a1a1f #c8282b #ec4b3c", "moss": "#33402c #54603d #7a8256", "lava": "#c2371a #f4711f #ffb52e",
}
wastecut.RAMPS.update({f"i{k}": [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in v.split()] for k, v in INKS.items()})
ramps = lambda names: " ".join(n if n in ("ink", "lamp", "fire") else f"i{n}" for n in names.split())
GREEN = ramps("ink jungle teak")
ROCKS = ramps("ink lime jungle sand lagoon foam")
WOOD = ramps("ink teak thatch")
TOWN = ramps("ink white teak thatch tile jungle sand lime")
SEA = ramps("ink teak thatch lagoon white blue")
HOMES = ramps("ink white teak thatch tile jungle bloom lime lamp")
GREAT = ramps("ink white lime teak thatch tile jungle sand lagoon lamp bloom")


def grid(tops, lefts, wide):
    return [(x, t, x + wide, b) for t, b in tops for x in lefts]


# What each house of the first sheet is plastered with, as its box there and the inks that only it may have.
PLASTER = (((60, 16, 312, 320), "butter"), ((448, 16, 700, 320), "mint"), ((840, 16, 1088, 320), "white"), ((1224, 16, 1472, 320), "coral blue"), ((60, 348, 312, 652), "mint blue"), ((452, 344, 696, 652), "blue"),
           ((840, 328, 1088, 652), "white"), ((1224, 320, 1472, 654), "butter"), ((64, 680, 312, 988), "blue white"), ((452, 676, 700, 988), "coral"), ((836, 664, 1092, 988), "mint"), ((1224, 658, 1472, 988), "blue"))
PLACES = ("market", "chapel", "boathouse", "theatre", "pool", "rice", "garden", "shops", "pavilion", "bungalows", "shrine", "pottery")
# As in wastecut.py: the sheet, the box there, how many dots across it becomes, and the ramps it may use.
PIECES = {
    **named("home", [("homes", box, 62, HOMES + " " + ramps(more)) for box, more in PLASTER]),
    **{f"home{k + 12}": ("homes2", box, round((box[2] - box[0]) / 4.5), HOMES + " " + ramps("blue" if k in (7, 8, 9) else "moss")) for k, box in enumerate((
        (48, 8, 328, 344), (428, 8, 724, 336), (824, 12, 1076, 340), (1188, 16, 1476, 344), (40, 360, 340, 664), (424, 348, 724, 680), (828, 360, 1088, 680), (1192, 368, 1492, 672), (36, 688, 336, 980), (428, 680, 732, 992), (804, 672, 1120, 988), (1192, 672, 1496, 996)))},
    **{f"{name}{k}": (name, box, wide, GREAT + " " + ramps(more)) for name, box, more, sizes in (
        ("harbour", (8, 8, 1528, 992), "mint", (246, 332, 425)), ("lagoon", (0, 28, 1536, 1012), "foam", (246, 332, 425)), ("temple", (36, 4, 1500, 1024), "gold moss", (225, 300, 385)),
        ("fort", (28, 0, 1508, 1024), "gold", (225, 300, 385)), ("hilltown", (104, 28, 1432, 1004), "blue butter coral foam", (225, 300, 385))) for k, wide in enumerate(sizes)},
    **{f"volcano{k}": ("volcano", (40, 20, 1492, 1004), wide, ramps("ink ash jungle lava lagoon foam moss")) for k, wide in enumerate((190, 270, 360))},
    **named("palm", row("plants", 4.6, GREEN, (72, 8, 228, 256), (340, 16, 540, 252), (664, 20, 860, 252), (968, 64, 1140, 252), (1264, 24, 1484, 252))),
    "banyan": row("plants", 4, GREEN, (20, 272, 320, 504))[0], "mango": row("plants", 4.6, GREEN + " " + ramps("butter"), (368, 272, 592, 512))[0], "flame": row("plants", 4.4, GREEN + " " + ramps("bloom"), (632, 292, 904, 508))[0],
    "banana": row("plants", 5, GREEN, (940, 276, 1208, 508))[0], "bamboo": row("plants", 4.4, GREEN, (1276, 272, 1488, 516))[0], **named("jungle", row("plants", 4, GREEN, (52, 528, 324, 760), (428, 528, 720, 760))),
    "fan": row("plants", 4.8, GREEN, (820, 528, 1076, 764))[0], "screw": row("plants", 4.6, GREEN, (1220, 528, 1444, 760))[0], "hibiscus": row("plants", 6, GREEN + " " + ramps("bloom"), (36, 800, 260, 988))[0],
    "marigold": row("plants", 6, GREEN + " " + ramps("bloom butter"), (336, 804, 560, 988))[0], "fern": row("plants", 5.4, GREEN, (632, 800, 892, 988))[0], "grass": row("plants", 5, GREEN + " " + ramps("sand"), (948, 804, 1172, 988))[0],
    "mangrove": row("plants", 4.4, GREEN + " " + ramps("lagoon foam"), (1252, 776, 1504, 1004))[0],
    **named("karst", row("rocks", 2.9, ROCKS, (84, 44, 240, 448), (376, 52, 708, 472), (804, 56, 1088, 464), (1144, 84, 1512, 464), (48, 504, 308, 960), (376, 640, 736, 932), (812, 552, 1092, 964), (1172, 656, 1496, 920))),
    "wreck": row("sea", 2.9, SEA + " " + ramps("sand lime"), (56, 52, 488, 400))[0], "ship": row("sea", 2.7, SEA + " " + ramps("sand gold"), (616, 32, 912, 376))[0], "freighter": row("sea", 2.8, SEA + " " + ramps("tile sand lime"), (1044, 68, 1492, 396))[0],
    "stilts": row("sea", 2.8, SEA, (24, 432, 336, 680))[0], "fishfarm": row("sea", 3.4, SEA, (372, 456, 668, 680))[0], "liftnet": row("sea", 3.2, SEA, (704, 452, 968, 684))[0], "floating": row("sea", 4, SEA + " " + ramps("bloom butter jungle"), (992, 476, 1220, 668))[0],
    "yacht": row("sea", 3.6, SEA, (1244, 460, 1504, 692))[0], "buoy": row("sea", 4.6, ramps("ink bloom white lagoon"), (48, 792, 124, 940))[0], "trawler": row("sea", 4, SEA + " " + ramps("bloom"), (172, 752, 372, 952))[0],
    "outrigger": row("sea", 4.4, SEA + " " + ramps("bloom"), (408, 752, 612, 956))[0], "rowboat": row("sea", 4.8, SEA, (656, 820, 804, 936))[0], "raft": row("sea", 4.6, SEA, (844, 812, 1032, 948))[0], "jetty": row("sea", 4, SEA + " lamp", (1076, 764, 1216, 948))[0],
    "catamaran": row("sea", 4.2, SEA + " " + ramps("sand"), (1268, 724, 1504, 972))[0],
    **{name: row("beach", by, ramps(r), box)[0] for name, by, r, box in (
        ("lounge", 5.4, "ink thatch teak blue white", (32, 32, 228, 256)), ("shade0", 5.4, "ink teak bloom white blue", (308, 44, 468, 244)), ("shade1", 5.4, "ink teak white blue", (560, 44, 712, 232)), ("boards", 5.4, "ink teak white lagoon butter bloom", (800, 44, 988, 260)),
        ("guard", 5, "ink teak white bloom", (1340, 32, 1496, 268)), ("fruit", 5, "ink teak white jungle bloom butter", (32, 292, 228, 504)), ("fish", 5, "ink teak white blue", (300, 292, 480, 504)), ("bar", 4.6, "ink teak thatch", (540, 276, 744, 500)),
        ("fire", 6.4, "ink teak lime fire", (784, 332, 1012, 472)), ("hammock", 5, "ink teak jungle blue white", (1044, 308, 1300, 480)), ("rack", 5.6, "ink teak blue white", (1320, 312, 1516, 492)), ("crates", 6.4, "ink teak thatch", (36, 560, 224, 712)),
        ("pots", 6.4, "ink teak thatch white bloom", (540, 560, 744, 712)), ("canoe", 5.4, "ink teak thatch sand", (796, 564, 1000, 704)), ("torch", 5, "ink teak fire", (1116, 536, 1220, 740)), ("tiki", 4.6, "ink teak thatch", (1372, 536, 1448, 720)),
        ("well", 5.2, "ink teak lime jungle", (32, 760, 216, 972)), ("patch", 6, "ink teak jungle bloom", (276, 800, 492, 964)), ("bench", 5.2, "ink teak lamp", (540, 760, 716, 976)), ("flowers", 6, "ink lime jungle bloom", (816, 800, 980, 964)),
        ("scooter", 6, "ink bloom ash white", (1076, 792, 1240, 960)), ("buggy", 5.4, "ink blue ash sand", (1304, 780, 1512, 972)))},
    **{name: ("places", box, 99, TOWN + " " + ramps(more)) for name, box, more in zip(PLACES, (
        (16, 24, 380, 320), (416, 20, 748, 312), (776, 24, 1140, 332), (1172, 20, 1516, 320), (12, 352, 380, 640), (396, 352, 764, 640), (772, 352, 1140, 640), (1172, 352, 1520, 656), (12, 684, 376, 976), (400, 684, 764, 976), (804, 676, 1112, 980), (1160, 692, 1524, 984)),
        ("blue bloom", "blue", "lagoon", "moss", "blue lagoon", "lagoon foam", "lagoon foam", "butter lagoon coral bloom blue", "moss", "moss", "gold", "moss"))},
    "heads": row("marks", 2.9, ramps("ink lime moss jungle sand"), (28, 56, 744, 468))[0], "light": row("marks", 2.9, ROCKS + " " + ramps("bloom white tile"), (844, 12, 1488, 560))[0],
    "sunken": row("marks", 2.9, ramps("ink lime moss jungle lagoon foam"), (20, 528, 756, 992))[0], "serpent": row("marks", 2.9, ramps("ink lime sand jungle white"), (792, 568, 1508, 996))[0],
}
# The walls of a tower close by, flat, of seven storeys with three windows each, see overcut.py: where each begins and how wide it is.
WALLS = ((6, 238), (262, 242), (518, 240), (774, 242), (1032, 242), (1292, 240))
SKINS = ("white blue jungle bloom", "butter teak jungle bloom", "thatch teak jungle bloom", "teak gold jungle bloom", "sand coral jungle bloom lime", "lagoon white jungle bloom")




def solid(im, usual=wastecut.solid):
    """Nothing on these islands is purple, so what is comes from the sheet's background, which shines through the edge of the foam and of leaves."""
    a = np.asarray(im.convert("RGB"), float)
    return usual(im) & ~(np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 24)


wastecut.solid = solid
WET = [tuple(c) for c in (*wastecut.RAMPS["ilagoon"], *wastecut.RAMPS["ifoam"])]


def unlit(px, most):
    """What's lit is never as large as a roof in the sun, so whatever is becomes straw."""
    lamp, straw = wastecut.RAMPS["lamp"], [wastecut.RAMPS["ithatch"][3], wastecut.RAMPS["ithatch"][4]]
    on = np.any([(px[..., :3] == c).all(-1) for c in lamp], 0) & (px[..., 3] > 0)
    seen = np.zeros_like(on)
    for y, x in zip(*np.nonzero(on)):
        if seen[y, x]:
            continue
        seen[y, x], all_ = True, [(y, x)]
        for j, i in all_:
            for q in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if 0 <= q[0] < on.shape[0] and 0 <= q[1] < on.shape[1] and on[q] and not seen[q]:
                    seen[q] = True
                    all_.append(q)
        if len(all_) > most:
            for q in all_:
                px[q][:3] = straw[lamp.index(tuple(int(v) for v in px[q][:3]))]
    return px


def afloat(px):
    """Without the dark line, and the pale fringe in it, where a piece ends in foam or shallow water, so that it lies in the sea and not on it."""
    near = lambda m, far: np.any([np.roll(m, (j, i), (0, 1)) for j in range(-far, far + 1) for i in range(-far, far + 1)], 0)
    px = np.pad(px, ((4, 4), (4, 4), (0, 0)))
    of = lambda inks: np.any([(px[..., :3] == c).all(-1) for c in inks], 0)
    wet, rim = of(WET), of([wastecut.RAMPS["ink"][0], wastecut.RAMPS["ilime"][3]])
    for _ in range(4):
        there = px[..., 3] > 0
        edge = there & rim & np.any([np.roll(~there, d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0))], 0)
        px[edge & near(there & wet, 2) & ~near(there & ~wet & ~rim, 1)] = 0
    return crumbs(px)


def crumbs(px, least=14):
    """Without the specks that hang together with nothing, or only by a corner."""
    h, w = px.shape[:2]
    left = {(y, x) for y, x in zip(*np.nonzero(px[..., 3]))}
    while left:
        part = [left.pop()]
        for y, x in part:  # it grows as it's read
            for q in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if q in left:
                    left.remove(q), part.append(q)
        if len(part) < least and not all(tuple(px[q][:3]) in WET for q in part):
            for q in part:
                px[q] = 0
    return px


def one(name):
    if name.startswith("wall"):
        k = int(name[4:])
        x, w = WALLS[k]
        im = Image.open(f"{HERE}/sheets/archipelago/walls.png").convert("RGB").crop((x, 6, x + w, 1018)).resize((336, 616), Image.LANCZOS)  # as wide as a tower's side and a storey 11 high, so it's squeezed first
        im = wastecut.cut(im, (0, 0, *im.size), 42, ramps("ink " + SKINS[k])).crop((1, 1, 43, 78))
        px = np.asarray(im).copy()
        px[(px[..., :3] == wastecut.RAMPS["ijungle"][0]).all(-1), :3] = wastecut.RAMPS["ink"][0]  # the black of a window
        im = Image.fromarray(px)
    else:
        sheet, box, wide, inks = PIECES[name]
        im = wastecut.cut(Image.open(f"{HERE}/sheets/archipelago/{sheet}.png"), box, wide, inks)
        px = unlit(np.asarray(im).copy(), 70 if sheet.startswith("homes") else 9 + wide // 20)
        im = Image.fromarray(afloat(px) if sheet in ("rocks", "sea") or name in ("light", "sunken", "mangrove") else px)
        im = im.crop(im.getbbox())
    im.save(f"{ART}/{name}.png", optimize=True)
    return f"{name} {im.size}"


if __name__ == "__main__":
    only = sys.argv[1:]
    os.makedirs(ART, exist_ok=True)
    with Pool(8) as pool:
        print(*pool.map(one, [n for n in [*PIECES, *(f"wall{k}" for k in range(6))] if not only or any(n.startswith(o) for o in only)], chunksize=1), sep="  ")
