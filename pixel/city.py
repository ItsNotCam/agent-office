"""The city: streets, and office buildings put together from a ground floor, one floor for the main agent and each subagent, and a roof."""
import numpy as np

from engine import LEFT, TOP, Sprite, noise
from tiles import both, keep

A, B = 3, 45   # a building fills this much of its 3 by 3 tiles
FLOOR = 11     # how high one floor is


# ---------- the ground ----------

def tile(name, ramp, tex, lit=-1):
    keep(Sprite(name, outline=False).box(0, 0, -1, 16, 16, 1, ramp, tex, lit, line=False))


rough = lambda x, y: -(noise(np.floor(x), np.floor(y), 3) > .93).astype(int)
tile("road", "floor", lambda f, x, y, z: rough(x, y), -1)
tile("road-x", "floor", lambda f, x, y, z: np.where((y > 15) & (np.floor(x) % 8 < 4), 3, rough(x, y)), -1)  # the middle line, along x
tile("road-y", "floor", lambda f, x, y, z: np.where((x > 15) & (np.floor(y) % 8 < 4), 3, rough(x, y)), -1)
tile("zebra-x", "floor", lambda f, x, y, z: np.where((np.floor(y) % 4 < 2) & (x > 4) & (x < 12), 3, rough(x, y)), -1)
tile("zebra-y", "floor", lambda f, x, y, z: np.where((np.floor(x) % 4 < 2) & (y > 4) & (y < 12), 3, rough(x, y)), -1)
keep(Sprite("pave", outline=False).box(0, 0, -1, 16, 16, 2, "steel", lambda f, x, y, z: np.where(f == TOP, -1 * ((np.floor(x) % 8 == 0) | (np.floor(y) % 8 == 0)), 0), -2, line=False))
keep(Sprite("grass", outline=False).box(0, 0, -1, 16, 16, 2, "moss", lambda f, x, y, z: (noise(np.floor(x), np.floor(y)) > .9) * 1, -1, line=False))
keep(Sprite("dirt", outline=False).box(0, 0, -1, 16, 16, 2, "wood", lambda f, x, y, z: (noise(np.floor(x / 2), np.floor(y)) > .8) * -1, -2, line=False))
keep(Sprite("pond", (2, 2), outline=False).ball(16, 16, 1, 14, "navy", ry=11, rz=.6, lit=0, line=False).ball(18, 14, 1.3, 8, "navy", ry=5, rz=.5, lit=1, line=False))


# ---------- buildings ----------

STYLES = {  # walls, trim, how the windows are cut: width, gap, height
    "brick": ("wood", "oak", 4, 3, 6), "glass": ("navy", "steel", 6, 1, 8), "stone": ("steel", "paper", 3, 3, 7),
    "sand": ("oak", "wood", 5, 2, 5), "teal": ("teal", "steel", 4, 2, 7)}


def windows(s, z, w, gap, h, look, seed):
    """A row on each of the two sides we see. `look` picks (colour, steps) for a window."""
    n = int((B - A - gap) // (w + gap))
    start = A + (B - A - n * (w + gap) + gap) / 2
    for i in range(n):
        a = start + i * (w + gap)
        r, k = look(float(noise(i, seed)))
        s.box(a, B, z, w, .1, h, r, lit=k, line=False)
        r, k = look(float(noise(i, seed + 7)))
        s.box(B, a, z, .1, w, h, r, lit=k + 1, line=False)


LOOKS = {"on": lambda v: ("amber", 1 if v > .55 else 0) if v > .22 else ("navy", -1),   # somebody is at work
         "off": lambda v: ("amber", -1) if v > .93 else ("navy", -1),                   # quiet, or finished
         "red": lambda v: ("red", 1 if v > .4 else 0),                                  # this one needs you, or stopped
         "calm": lambda v: ("leaf", 1 if v > .4 else 0)}                                # done, your turn
for i, (style, (wall, trim, w, gap, h)) in enumerate(STYLES.items()):
    dark = -1 if wall != "navy" else 0
    for k, (state, look) in enumerate(LOOKS.items()):
        s = Sprite(f"{style}-{state}", (3, 3)).box(A, A, 0, B - A, B - A, FLOOR, wall, lit=dark - (wall in ("oak", "steel")), line=False)
        windows(s, (FLOOR - h) / 2 + .5, w, gap, h, look, i * 3 + k)
        keep(s)
    s = Sprite(f"{style}-base", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 14, trim, lit=-2)
    s.box(6, B + 1, 2, 11, .2, 9, "amber", lit=0, line=False).box(31, B + 1, 2, 11, .2, 9, "amber", lit=0, line=False)
    s.box(B + 1, 6, 2, .2, 36, 9, "amber", lambda f, x, y, z: -3 * (np.floor(y) % 9 == 0), 0, line=False)
    s.box(19, B + 1, 0, 10, .4, 11, "black", lit=1, line=False).box(20, B + 1.4, 0, 3.6, .1, 10, "glass", lit=0, line=False).box(24.4, B + 1.4, 0, 3.6, .1, 10, "glass", lit=0, line=False)
    keep(s.box(17, B + 1, 11.5, 14, 4, 1.5, ("red", "teal", "plum", "teal", "amber")[i], lit=0))
    s = Sprite(f"{style}-roof", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 2, trim, lit=-1).box(A + 1, A + 1, 2, B - A - 2, B - A - 2, .1, "floor", lit=0, line=False)
    if style in ("brick", "sand"):  # a water tank
        for x, y in ((9, 9), (17, 9), (9, 17), (17, 17)):
            s.box(x, y, 2, 1.4, 1.4, 5, "black", lit=1)
        s.tube(13.7, 13.7, 7, 6, 9, "wood", lambda f, x, y, z: -1 * (np.floor(z) % 4 == 0), 0).tube(13.7, 13.7, 16, 6.4, 1.5, "wood", lit=1)
        s.box(28, 10, 2, 10, 8, 5, "steel", lit=-1)
    elif style == "glass":  # a mast
        s.box(12, 12, 2, 22, 22, 6, "navy", lit=0).box(22, 22, 8, 2, 2, 18, "steel", lit=0).dot(23, 23, 27, "red", 4).dot(23.5, 22.5, 27, "red", 4)
    else:  # air conditioning and a few plants
        s.box(9, 9, 2, 12, 9, 6, "steel", lit=0).box(26, 9, 2, 12, 9, 6, "steel", lit=0).tube(15, 13.5, 8, 3, .5, "black", lit=1).tube(32, 13.5, 8, 3, .5, "black", lit=1)
        s.box(9, 32, 2, 28, 5, 2, "wood", lit=0)
        for x in (12, 19, 27, 34):
            s.ball(x, 34, 6, 3, "leaf", rz=2.6)
    keep(s)


# ---------- on the street ----------

def car(name, ramp, taxi=False):
    s = Sprite(name).box(1, 4.5, 1.5, 14, 7, 3.4, ramp, lit=0).box(4, 5, 4.9, 7, 6, 2.8, "black", lit=1).box(4.4, 5.4, 7.7, 6.2, 5.2, .5, ramp, lit=0)
    for x in (4, 12):
        s.ball(x, 11.4, 1.8, 1.7, "black", ry=.7)
    s.dot(15.2, 10, 3.6, "amber", 5).dot(15.2, 6, 3.6, "amber", 5).dot(1.5, 11.6, 3.8, "red", 4)
    if taxi:
        s.box(6.5, 7, 8.2, 2, 2, 1.2, "paper", lit=1)
    s.name = name + "-x"
    keep(s), keep(s.turned(name + "-y"))


for n, r in (("car-red", "red"), ("car-white", "paper"), ("car-blue", "navy"), ("car-taxi", "amber")):
    car(n, r, n == "car-taxi")
bus = Sprite("bus-x", (2, 1)).box(0, 4, 1.5, 28, 8, 11, "teal", lit=1).box(1.5, 12, 6.5, 25, .1, 4, "amber", lambda f, x, y, z: -3 * (np.floor(x) % 5 == 0), 1, line=False).box(28, 5, 6, .1, 6, 5, "glass", lit=0, line=False)
for x in (5, 22):
    bus.ball(x, 11.8, 1.9, 1.9, "black", ry=.7)
keep(bus), keep(bus.turned("bus-y"))

keep(Sprite("tree").tube(8, 8, 1, 1.2, 6, "wood").ball(8, 8, 12, 5.4, "leaf", lit=-1, rz=6).ball(6.5, 9, 15, 3.6, "leaf", lit=0))
keep(Sprite("tree-small").tube(8, 8, 1, 1, 4, "wood").ball(8, 8, 8, 3.8, "leaf", lit=-1, rz=4.4))
keep(Sprite("lamppost").box(7.5, 7.5, 1, 1, 1, 14, "black", lit=1).box(6.5, 6.5, 15, 3, 3, 2, "amber", lit=1))
both(Sprite("bench").box(3, 6, 3, 10, 3, 1, "wood", lit=1).box(3, 6, 4, 10, .8, 3, "wood", lit=0).box(4, 6.5, 1, 1, 2, 2, "black").box(11, 6.5, 1, 1, 2, 2, "black"))
for i, (top, hair) in enumerate((("red", "black"), ("teal", "wood"), ("paper", "amber"), ("plum", "black"))):
    for k in (0, 1):
        keep(Sprite(f"walker-{i}-{k}").box(7.2, 7.2, 1 + k * .6, 1.6, 1.6, 3, "navy", lit=0).box(6.8, 6.8, 4 + k * .6, 2.4, 2.4, 3.2, top, lit=1).ball(8, 8, 8.6 + k * .6, 1.5, "skin1").ball(7.7, 7.7, 9.2 + k * .6, 1.5, hair))

# A plot where the next chat's building goes: a steel frame and a crane.
site = Sprite("site", (3, 3))
for z in (0, 12):
    for x in (6, 23, 40):
        for y in (6, 23, 40):
            site.box(x, y, z + 1, 2, 2, 11, "amber", lit=-1)
    for k in (6, 23, 40):
        site.box(6, k, z + 12, 36, 2, 1.4, "amber", lit=-1).box(k, 6, z + 12, 2, 36, 1.4, "amber", lit=-1)
keep(site.box(6, 6, 13.4, 19, 36, .8, "steel", lit=-1))
hatch = lambda f, x, y, z: -2 * ((np.floor(x + y) + np.floor(z)) % 4 == 0)
keep(Sprite("crane").box(6.5, 6.5, 1, 3, 3, 62, "amber", hatch, 0).box(5.5, 5.5, 63, 5, 5, 5, "amber", lit=0).box(-14, 7, 68, 58, 2, 2, "amber", hatch, 0).box(-14, 6, 63, 6, 4, 5, "steel").box(36, 7.6, 46, .7, .7, 22, "black", lit=1).box(33.5, 6, 42, 6, 4, 4, "wood", lit=1))
