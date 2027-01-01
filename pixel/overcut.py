"""Cuts what stands in the overgrown city out of large sheets, which an image model made, and brings it down to our pixels, as wastecut.py does for the wasteland: python3 -B pixel/overcut.py

Those sheets are in pixel/sheets/overgrowth/, see "Cut art" in docs/BIOMES.md, and can't be made again: a model gives another picture each time. What comes out is in pixel/overart/, one small picture a piece, and that's
all that pixel/build.py needs, see overgrowth.py.
"""
import os
import re
import sys
from multiprocessing import Pool

from PIL import Image

import wastecut
from wastecut import HERE

ART = HERE + "/overart"
INKS = {
    "stone": "#26282a #3a3d3d #515450 #6b6d63 #878678 #a3a090 #bcb8a4", "brick": "#33201c #4e2d27 #6c3c30 #8a4e3c #a66a53", "leaf": "#17261b #243a22 #365127 #4d6b2e #6c8738 #94a54c", "straw": "#5a4b30 #7b6940 #9c8650 #b9a269",
    "pool": "#14292b #1f4142 #33605c #5a8a80", "bloom": "#a79c98 #dcd3cb", "sheet": "#2c4a72 #3f6fa3 #6d9cc4", "tent": "#48532f #67733f #8a9452", "cloth": "#94492f #bb6b3e", "slate": "#39434c #55636c #7d8b90",
}
wastecut.RAMPS.update({k: [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in v.split()] for k, v in INKS.items()})
HOUSE, GREEN, ALL = "ink stone brick leaf", "ink leaf straw wood", "ink stone brick earth leaf rust wood sheet tent"


def row(sheet, by, ramps, *boxes):
    """That many pictures of one sheet, each as many times smaller."""
    return [(sheet, box, round((box[2] - box[0]) / by), ramps) for box in boxes]


def named(name, all_):
    return {f"{name}{k}": p for k, p in enumerate(all_)}


# As in wastecut.py: the sheet, the box there, how many dots across it becomes, and the ramps it may use.
PIECES = {
    **named("ruin", row("ruins", 3.1, HOUSE + " rust pool slate", (96, 16, 448, 328), (604, 20, 932, 324), (1088, 20, 1460, 336), (68, 344, 444, 668), (580, 348, 952, 668), (1084, 372, 1472, 668), (68, 688, 448, 996), (580, 696, 956, 996), (1084, 696, 1468, 1000))),
    **named("tower", row("towers", 2.9, HOUSE + " rust slate", (8, 148, 248, 808), (268, 148, 512, 808), (532, 160, 772, 808), (784, 216, 1012, 808), (1028, 148, 1268, 808), (1284, 148, 1528, 808))),
    # The same buildings turned a third of the way to one side, for streets that run at a slant. Those turned the other way are these in a mirror, see one().
    **named("aslant", row("ruins2", 3.2, HOUSE + " rust pool slate sheet cloth", (64, 20, 448, 308), (564, 20, 956, 308), (1060, 32, 1472, 312), (52, 332, 460, 648), (548, 344, 972, 644), (1048, 392, 1472, 640), (68, 684, 460, 980), (564, 708, 968, 976), (1056, 700, 1472, 976))),
    **named("spire", row("towers2", 2.7, HOUSE + " rust slate", (18, 148, 230, 810), (270, 144, 504, 814), (544, 150, 776, 816), (808, 178, 994, 812), (1028, 184, 1258, 814), (1296, 184, 1512, 814))),
    **named("house", row("homes2", 4.2, ALL + " slate lamp", *((l, t, l + 230, b) for t, b in ((26, 314), (336, 642), (658, 979)) for l in (110, 472, 837, 1202)))),
    **{f"great{k * 3 + n}": (f"{name}2", box, wide, ALL + " straw cloth slate pool lamp fire pale") for k, (name, box, sizes) in enumerate((
        ("zone", (38, 8, 1467, 976), (246, 332, 425)), ("mall", (31, 40, 1449, 950), (230, 315, 408)), ("campus", (32, 0, 1416, 985), (246, 332, 425)), ("hospital", (52, 13, 1396, 970), (205, 275, 350)), ("hotel", (111, 9, 1395, 973), (225, 305, 390)))) for n, wide in enumerate(sizes)},
    **named("home", row("homes", 3.7, ALL + " slate lamp", (80, 12, 308, 324), (460, 4, 692, 324), (844, 12, 1072, 324), (1228, 16, 1456, 324), (80, 344, 312, 656), (460, 348, 692, 660), (844, 328, 1072, 660), (1228, 344, 1456, 660),
                        (80, 664, 308, 996), (460, 684, 692, 996), (844, 684, 1072, 996), (1228, 664, 1456, 1000))),
    **named("tree", row("plants", 4.6, GREEN, (40, 20, 268, 256), (340, 32, 588, 256), (672, 16, 864, 260), (960, 24, 1184, 260), (1276, 12, 1484, 264))),
    **named("pine", row("plants", 4.6, GREEN, (76, 280, 220, 516), (368, 268, 524, 520))), **named("bloom", row("plants", 4.6, GREEN + " bloom", (664, 280, 872, 516), (972, 280, 1160, 520))),
    "dead": row("plants", 4.6, "ink wood stone", (1292, 296, 1460, 520))[0], **named("copse", row("plants", 4, GREEN + " stone", (24, 532, 308, 768), (348, 536, 616, 768), (664, 520, 952, 768))),
    **named("bush", row("plants", 5, GREEN, (1032, 596, 1236, 752), (1324, 616, 1464, 740))), **named("straw", row("plants", 3.6, GREEN, (24, 792, 356, 1000), (396, 832, 592, 988))), "fern": row("plants", 4.6, GREEN, (636, 820, 880, 988))[0],
    "slabs": row("plants", 3.6, "ink stone leaf", (928, 808, 1248, 996))[0], "reeds": row("plants", 4.6, GREEN + " pool bloom", (1292, 792, 1508, 988))[0],
    "lean": row("marks", 2.7, HOUSE, (76, 20, 692, 504))[0], "church": row("marks", 2.7, HOUSE + " wood", (840, 12, 1404, 520))[0], "toppled": row("marks", 2.7, HOUSE, (40, 608, 796, 964))[0], "wheel": row("marks", 2.7, "ink stone rust leaf", (952, 536, 1424, 1004))[0],
    **named("deck", row("street", 2.6, "ink stone leaf rust straw cloth slate", (36, 20, 600, 440), (624, 72, 1012, 396), (1104, 132, 1412, 408))),
    "bus": row("street", 4, "ink stone rust leaf ochre must", (12, 460, 260, 656))[0], **named("car", row("street", 4.4, "ink stone rust brick leaf slate sheet pale", (260, 520, 436, 636), (432, 524, 604, 644), (600, 508, 788, 644), (996, 504, 1164, 644))),
    "truck": row("street", 4.2, "ink stone leaf tent", (788, 476, 996, 656))[0], "crane": row("street", 2.6, "ink stone rust cloth leaf", (1160, 432, 1524, 656))[0],
    **named("heap", row("street", 3.6, HOUSE + " rust", (12, 736, 260, 932), (272, 788, 436, 916), (456, 740, 640, 948))), "lamp": row("street", 4, "ink stone leaf", (632, 716, 772, 948))[0], "signal": row("street", 4, "ink stone leaf rust", (784, 720, 904, 948))[0],
    "board": row("street", 3.6, "ink stone leaf rust pale", (916, 708, 1056, 956))[0], "shelter": row("street", 4, "ink stone leaf slate rust", (1084, 752, 1268, 944))[0], "hole": row("street", 2.4, "ink stone leaf pool", (1292, 784, 1524, 932))[0],
    **{name: row("camp", by, ramps, box)[0] for name, by, ramps, box in (
        ("tent", 6.4, "ink tent leaf wood", (12, 20, 300, 228)), ("tarp", 6, "ink sheet wood", (340, 16, 600, 228)), ("barrels", 7, "ink sheet tent wood", (684, 16, 856, 224)), ("beds", 6, "ink wood leaf", (944, 32, 1212, 204)),
        ("fire", 6.4, "ink wood stone fire", (1264, 28, 1508, 216)), ("watch", 4, "ink wood slate stone", (64, 248, 216, 504)), ("bags", 6, "ink straw wood", (348, 308, 580, 456)), ("block", 5, "ink stone slate", (644, 280, 900, 484)),
        ("box0", 4, "ink brick rust red", (960, 264, 1192, 484)), ("box1", 4, "ink sheet wood", (1268, 264, 1500, 484)), ("crates", 6.4, "ink wood tent red", (32, 532, 252, 716)), ("line", 5.6, "ink wood pale sheet tent slate", (344, 516, 580, 708)),
        ("solar", 6, "ink sheet stone", (660, 524, 876, 736)), ("motor", 6.4, "ink stone must", (980, 544, 1192, 712)), ("flood", 5, "ink stone pale", (1336, 516, 1432, 748)), ("table", 7, "ink wood", (20, 796, 268, 976)),
        ("mesh", 5, "ink slate stone", (352, 752, 568, 1000)), ("stall", 5.6, "ink wood leaf red pale", (664, 756, 876, 1004)), ("boat", 6, "ink wood", (952, 800, 1192, 976)), ("horse", 7, "ink rust wood pale", (1268, 780, 1496, 1000)))},
    **{f"{name}{k}": (name, box, wide, ALL + " straw cloth slate pool lamp fire pale") for name, box, sizes in (("zone", (0, 12, 1536, 996), (290, 390, 500)), ("mall", (0, 20, 1536, 1004), (270, 370, 480)), ("campus", (40, 8, 1496, 1012), (290, 390, 500)),
                                                                                          ("hospital", (48, 0, 1468, 1024), (230, 310, 400)), ("hotel", (8, 12, 1528, 1020), (270, 360, 460))) for k, wide in enumerate(sizes)},
}
# The walls of a tower close by, flat, of seven storeys with three windows each: 42 dots wide, and a storey 11 high.
WALLS = (0, 260, 516, 768, 1028, 1286)


def one(name):
    if name.startswith("wall"):  # as wide as a tower's side and a storey 11 high, so it's squeezed first
        k = int(name[4:])
        im = Image.open(f"{HERE}/sheets/overgrowth/walls.png").convert("RGB").crop((WALLS[k] + 5, 31, WALLS[k] + 5 + 238, 979)).resize((336, 616), Image.LANCZOS)
        im = wastecut.cut(im, (0, 0, *im.size), 42, "ink stone brick leaf earth rust slate wood")
        im = im.crop((1, 1, 43, 78))
    else:
        sheet, box, wide, ramps = PIECES[name]
        im = wastecut.cut(Image.open(f"{HERE}/sheets/overgrowth/{sheet}.png"), box, wide, ramps)
        turned = re.fullmatch(r"(aslant|spire|house|great)(\d+)", name)
        if turned:  # ruin9 to 17 and in a mirror ruin18 to 26, and so on
            what, many = {"aslant": ("ruin", 9), "spire": ("tower", 6), "house": ("home", 12), "great": (("zone", "mall", "campus", "hospital", "hotel")[int(turned[2]) // 3], 3)}[turned[1]]
            nth = int(turned[2]) % (3 if turned[1] == "great" else 99)
            im.save(f"{ART}/{what}{nth + many}.png", optimize=True)
            im.transpose(Image.FLIP_LEFT_RIGHT).save(f"{ART}/{what}{nth + many * 2}.png", optimize=True)
            return f"{name} {im.size}"
    im.save(f"{ART}/{name}.png", optimize=True)
    return f"{name} {im.size}"


if __name__ == "__main__":
    only = sys.argv[1:]
    os.makedirs(ART, exist_ok=True)
    with Pool(4) as pool:
        print(*pool.map(one, [n for n in [*PIECES, *(f"wall{k}" for k in range(6))] if not only or any(n.startswith(o) for o in only)], chunksize=1), sep="  ")
