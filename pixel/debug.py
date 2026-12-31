"""Pink checkered cubes for whatever a biome has left out, see web/biomes/debug/. All biomes share them, as any of them may have forgotten something. The shapes are in looks.js there."""
import numpy as np

from engine import TOP, Sprite, colours
from tiles import keep

colours(glare="#3a0c2c #4f123b #66184c #d42a98 #f552b8 #ff8ed6")
CELL = 7


def checks(f, x, y, z):
    """Every other square is dark. The sums are a little off the edges, so that no square ends up a dot wide."""
    a, b, c = (np.floor((v + .01) / CELL) for v in (x, y, z))
    return np.where((a + b + (0 if f == TOP else c)) % 2 == 0, 1, -2)


def cube(name, x, y, z, w, d, h, foot=(1, 1), outline=True):
    return keep(Sprite(name, foot, outline=outline).box(x, y, z, w, d, h, "glare", checks))


cube("debug-cube", 2, 2, 0, 12, 12, 12)
cube("debug-tree", 3, 3, 0, 10, 10, 22)
cube("debug-lamp", 6, 6, 0, 4, 4, 18)
for who in range(4):
    for step in (0, 1):
        cube(f"debug-walker-{who}-{step}", 6, 6, 0, 4, 4, 12)
keep(Sprite("debug-street", outline=False).box(0, 0, -1, 16, 16, 1, "glare", lambda f, x, y, z: np.where((x < 8) == (y < 8), -1, -2), 0, line=False))
keep(Sprite("debug-floor", outline=False).box(0, 0, -1, 16, 16, 1, "steel", lambda f, x, y, z: np.where((x < 8) == (y < 8), -1, 0), -2, line=False))
cube("debug-low", 0, 0, 0, 40, 40, 14, (3, 3))

# An office: what a chat is doing still shows, as a band round each floor.
cube("debug-base", 2, 2, 0, 44, 44, 14, (3, 3))
LOOKS = {"on": ("amber", 1), "on2": ("amber", 1), "on3": ("amber", 1), "red": ("red", 1), "calm": ("sky", 0), "off": ("navy", -1)}
for look, (ramp, step) in LOOKS.items():
    s = cube(f"debug-{look}", 3, 3, 0, 42, 42, 11, (3, 3))
    s.box(3, 45, 4, 42, .2, 4, ramp, lit=step, line=False).box(45, 3, 4, .2, 42, 4, ramp, lit=step + 1, line=False)
cube("debug-roof", 2, 2, 0, 44, 44, 2, (3, 3))
# Where two blocks are one building, its floors go on over the street, 70 wide.
for name, z in (("under", 2), *((look, 11) for look in LOOKS), ("roof", 2)):
    s = cube(f"debug-over-x-{name}", 45, 3, 0, 70, 42, z, (4, 3))
    if name in LOOKS:
        s.box(45, 45, 4, 70, .2, 4, LOOKS[name][0], lit=LOOKS[name][1], line=False)
    keep(s.turned(f"debug-over-y-{name}"))

# And the data center, with a column for each gauge.
for hot in ("", "-hot"):
    s = cube(f"debugdc{hot}", 2, 2, 0, 44, 44, 30, (3, 3))
    if hot:
        s.box(2, 46, 27, 44, .2, 2, "red", lit=1, line=False).box(46, 2, 27, .2, 44, 2, "red", lit=2, line=False)
for lit in range(5):
    for failed in (0, 1):
        cube(f"debugdc-up-{lit}-{failed}", 3, 3, 0, 42, 42, 14, (3, 3))
for turn in (0, 1):
    cube(f"debugdc-roof-{turn}", 2, 2, 0, 44, 44, 2, (3, 3))
for i, kind in enumerate(("cpu", "gpu", "ram", "disk")):
    for hot in ("", "hot-"):
        for level in range(7):
            s = keep(Sprite(f"debugdc-{kind}-{hot}{level}", (3, 3), outline=False)).box(6 + i * 10, 46, 6, 7, .3, 19, "black", lit=0, line=False)
            if level:
                s.box(7 + i * 10, 46.3, 7, 5, .2, 3 * level - 1, "red" if hot else "amber", lit=1, line=False)
