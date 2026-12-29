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

# Everything that drives is drawn twice, coming towards us and going away, and turned for the other street.
# Named for where it's heading on screen: dr and dl come closer, ul and ur go away.
def heading(name, draw):
    for away, (along, across) in ((False, ("dr", "dl")), (True, ("ul", "ur"))):
        s = draw(Sprite(f"{name}-{along}"), away)
        keep(s), keep(s.turned(f"{name}-{across}"))


def car(ramp, taxi=False):
    def draw(s, away):
        cab = 5 if away else 4  # the bonnet is longer than the boot
        s.box(1, 4.5, 1.5, 14, 7, 3.4, ramp, lit=0).box(cab, 5, 4.9, 7, 6, 2.8, "black", lit=1).box(cab + .4, 5.4, 7.7, 6.2, 5.2, .5, ramp, lit=0)
        for x in (4, 12):
            s.ball(x, 11.4, 1.8, 1.7, "black", ry=.7)
        lamp = ("red", 3) if away else ("amber", 5)
        s.dot(15.2, 10, 3.6, *lamp).dot(15.2, 6, 3.6, *lamp)
        if taxi:
            s.box(cab + 2.5, 7, 8.2, 2, 2, 1.2, "paper", lit=1)
        return s
    return draw


def bus(s, away):
    s.foot = (2, 1)
    s.box(0, 4, 1.5, 28, 8, 11, "teal", lit=1).box(1.5, 12, 6.5, 25, .1, 4, "amber", lambda f, x, y, z: -3 * (np.floor(x) % 5 == 0), 1, line=False)
    for x in (5, 22):
        s.ball(x, 11.8, 1.9, 1.9, "black", ry=.7)
    if away:
        return s.box(28, 5.5, 7.5, .1, 5, 3, "navy", lit=1, line=False).dot(28.2, 10.6, 3.6, "red", 3).dot(28.2, 5, 3.6, "red", 3)
    return s.box(28, 5, 5, .1, 6, 5, "glass", lit=0, line=False).box(28, 5.5, 10.6, .1, 5, 1.4, "amber", lit=2, line=False).dot(28.2, 10.6, 3.2, "amber", 5).dot(28.2, 5, 3.2, "amber", 5)


def motorcycle(ramp, helmet):
    def draw(s, away):
        def part(x, y, z, w, d, h, colour, lit):  # drawn heading for larger x
            s.box(15 - x - w if away else x, y, z, w, d, h, colour, lit=lit, line=False)
        for x in (2.8, 12.2):
            s.ball(15 - x if away else x, 8, 2.1, 2.2, "black", ry=.8, lit=1, line=False)
        part(3, 7.3, 3.4, 9, 1.4, 1.2, "steel", 0)
        part(7.6, 6.9, 4.4, 4, 2.2, 2, ramp, 1)        # the tank and the front
        part(1.6, 7.1, 4.6, 3.4, 1.8, 1.2, ramp, 0)     # the tail
        part(6, 6.2, 2.6, 2, 3.6, 2.6, "navy", 1)      # the rider's legs, back and arms
        part(4, 6.6, 5.6, 2.6, 2.8, 4, "black", 2)
        part(6.6, 6.2, 7.8, 3.6, 3.6, 1, "black", 2)
        part(9.6, 6, 7, .8, 4, .8, "steel", 1)          # the handlebar
        s.ball(9.4 if away else 5.6, 8, 11.2, 1.9, helmet, line=False)
        for y in (7.4, 8.4):
            s.dot(13.4 if away else 11.8, y, 5.4, *(("red", 4) if away else ("amber", 5)))
        return s
    return draw


for n, r in (("car-red", "red"), ("car-white", "paper"), ("car-blue", "navy"), ("car-taxi", "amber")):
    heading(n, car(r, n == "car-taxi"))
heading("bus", bus)
heading("moto-red", motorcycle("red", "paper"))
heading("moto-teal", motorcycle("teal", "amber"))

for state, z, ramp in (("red", 13, "red"), ("amber", 10.8, "amber"), ("green", 8.6, "leaf")):  # traffic lights
    s = Sprite(f"signal-{state}").box(7.5, 7.5, 0, 1, 1, 8, "black", lit=1).box(6.5, 6.5, 8, 3, 3, 7.4, "black", lit=-1)
    keep(s.box(6.8, 9.5, z, 2.4, .1, 2, ramp, lit=2, line=False).box(9.5, 6.8, z, .1, 2.4, 2, ramp, lit=2, line=False))
shelter = Sprite("shelter-x", (2, 1))
for x in (1, 24):
    shelter.box(x, .6, 0, 1, 1, 13, "steel", lit=1)
shelter.box(2, .6, 3, 22, .4, 8, "glass", lit=-2, line=False).box(4, 1.4, 3, 14, 2.4, 1, "wood", lit=1).box(0, 0, 13, 26, 5.4, 1.2, "teal", lit=1)
shelter.box(28, 2, 0, 1, 1, 17, "steel", lit=1).box(26.8, 2, 15, 3.6, 1, 4.4, "amber", lit=1)
keep(shelter), keep(shelter.turned("shelter-y"))
bay = lambda f, x, y, z: np.where((x < 1) | (x > 31) | (y < 1) | (y > 13), 3, -1)  # where a bus stops
keep(Sprite("bay-x", (2, 1), outline=False).box(0, 1, -1, 32, 14, 1, "floor", bay, 0, line=False))
keep(Sprite("bay-y", (1, 2), outline=False).box(1, 0, -1, 14, 32, 1, "floor", lambda f, x, y, z: bay(f, y, x, z), 0, line=False))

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


# ---------- around the city ----------

# What lies past the last chat. All of it is low, so it never hides a street behind it, and darker than the chats' own buildings.
DIM = {"moss": -2, "wood": -1, "steel": -3, "navy": 0, "oak": -2, "teal": -1}


def low(name, wall, roof, parts, lights):
    """`parts` is [(x, y, wide, deep, tall)], `lights` how many of 1000 windows are lit."""
    s = Sprite(name, (3, 3))
    for i, (x, y, w, d, h) in enumerate(parts):
        def panes(f, a, b, z, h=h, i=i):
            along = a if f == LEFT else b
            lit = noise(np.floor(along / 5), np.floor(z / 7), i, f) * 1000 < lights
            return np.where((f != TOP) & (np.floor(along) % 5 < 3) & (np.floor(z) % 7 > 1) & (np.floor(z) % 7 < 6) & (z < h - 1), np.where(lit, 2, -1), 0)
        s.box(x, y, 0, w, d, h, wall, panes, DIM[wall], line=False).box(x - .8, y - .8, h, w + 1.6, d + 1.6, 1.4, roof, lit=DIM[roof])
    return keep(s)


low("low-shops", "wood", "steel", [(0, 0, 40, 16, 15), (0, 24, 40, 15, 9)], 120).box(6, 4, 16.4, 8, 6, 3, "steel", lit=-2)
depot = low("low-depot", "steel", "navy", [(0, 0, 40, 40, 14)], 60)
for y in (3, 15, 27):  # skylights
    depot.box(4, y, 15.4, 32, 7, 2.4, "navy", lit=0)
low("low-school", "oak", "moss", [(0, 0, 40, 15, 19), (0, 15, 15, 25, 12)], 90)
low("low-flats", "teal", "steel", [(0, 0, 17, 17, 22), (22, 20, 17, 18, 15)], 110).box(4, 4, 23.4, 6, 6, 3, "steel", lit=-2)
s = Sprite("low-houses", (3, 3))  # four small houses
for i, (x, y) in enumerate(((0, 0), (23, 0), (0, 22), (23, 22))):
    s.box(x + 1, y + 1, 0, 14, 14, 8, ("oak", "steel", "steel", "oak")[i], lit=-2, line=False).box(x + 9, y + 15, 0, 3, .3, 5, "black", lit=0, line=False)
    s.box(x + 3, y + 15, 3, 4, .3, 3, "amber" if i in (1, 2) else "navy", lit=-1, line=False).box(x + 15, y + 4, 3, .3, 4, 3, "navy", lit=0, line=False)
    for k in range(5):
        s.box(x, y + 1.6 * k, 8 + 1.4 * k, 16, 16 - 3.2 * k, 1.4, ("wood", "navy", "wood", "plum")[i], lit=-1, line=False)
keep(s)
flat = lambda name, w, d, ramp, tex, lit: keep(Sprite(name, (3, 3), outline=False).box(0, 0, 0, w, d, 1, ramp, tex, lit, line=False))
flat("court", 60, 40, "teal", lambda f, x, y, z: np.where((np.abs(x - 30) > 27) | (np.abs(y - 20) > 17), -1, np.where((np.abs(x - 30) > 26) | (np.abs(y - 20) > 16) | (np.abs(x - 30) < .6) | (np.abs(np.hypot(x - 30, y - 20) - 6) < .7), 2, 0)), -2)
flat("bays", 72, 72, "floor", lambda f, x, y, z: np.where((np.floor(x) % 12 == 0) & (np.abs(y - 36) > 12) & (x > 5), 2, 0), -1)
ripple = lambda f, x, y, z: (noise(np.floor(x / 5), np.floor(y), 4) > .9).astype(int)
keep(Sprite("water", outline=False).box(0, 0, -1, 16, 16, 1, "navy", ripple, -2, line=False))
keep(Sprite("bush").ball(8, 8, 3, 3.4, "leaf", lit=-1, rz=3))


# ---------- the data center ----------

# In the city: a low hall whose glass front has a column of lights each for the CPU, GPU, RAM and disk.
# The columns are separate pictures, six rows of lights that fill up from the bottom. `hot` is when something needs a look.
for hot in (False, True):
    edge = "red" if hot else "teal"
    s = Sprite(f"dc{'-hot' if hot else ''}", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 4, "steel", lit=-2)
    s.box(A, A, 4, B - A, B - A, 26, "steel", lambda f, x, y, z: -1 * (np.floor(x if f == LEFT else y) % 4 == 0), 0, line=False)
    s.box(B, 7, 4, .5, 10, 14, "black", lit=1, line=False).box(B + .5, 8, 4, .1, 8, 12, "glass", lit=0, line=False)  # the door
    keep(s.box(A, B, 26.5, B - A, .4, 1.5, edge, lit=1, line=False).box(B, A, 26.5, .4, B - A, 1.5, edge, lit=2, line=False))
for i, (kind, ramp) in enumerate((("cpu", "teal"), ("gpu", "plum"), ("ram", "navy"), ("disk", "amber"))):
    for hot in (False, True):
        for level in range(7):
            s = Sprite(f"dc-{kind}-{'hot-' if hot else ''}{level}", (3, 3), outline=False)
            s.box(5.5 + i * 9.7, B, 6.5, 8, .3, 19, "black", lit=-1, line=False).box(B, 38.6 - i * 6, 6.5, .3, 5, 19, "black", lit=0, line=False)
            for row in range(6):
                on = row < level
                r, k = ("red" if hot else ramp) if on else "black", 1 if on else 0
                s.box(6.3 + i * 9.7, B + .3, 7.5 + row * 3, 6.4, .2, 2, r, lit=k, line=False).box(B + .3, 39.2 - i * 6, 7.5 + row * 3, .2, 3.8, 2, r, lit=k + 1, line=False)
            keep(s)
for turn in (0, 1):  # four big fans
    s = Sprite(f"dc-roof-{turn}", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 2, "steel", lit=-1).box(A + 1, A + 1, 2, B - A - 2, B - A - 2, .1, "floor", lit=0, line=False)
    blades = lambda cx, cy: lambda f, x, y, z: np.where((f == TOP) & (np.floor(np.arctan2(y - cy, x - cx) / (np.pi / 4) + turn) % 2 == 0), 2, 0)
    for x in (6, 25):
        for y in (6, 25):
            s.box(x, y, 2, 16, 16, 7, "steel", lambda f, x, y, z: -1 * ((f != TOP) & (np.floor(z) % 2 == 0)), 0).tube(x + 8, y + 8, 9, 6.6, .6, "black", blades(x + 8, y + 8), 0)
    keep(s)

# Inside: racks whose front is a gauge, ten rows of lights that fill up from the bottom.
KINDS = {"cpu": "teal", "gpu": "plum", "ram": "navy", "disk": "amber"}
for kind, ramp in KINDS.items():
    for hot in (False, True):
        for level in range(11):
            s = Sprite(f"gauge-{kind}-{'hot-' if hot else ''}{level}", (2, 1)).box(1, 1, 0, 30, 14, 45, "black", lit=1)
            s.box(2.5, 15, 2, 27, .4, 41, "black", lit=-1, line=False)
            for row in range(10):
                on = row < level
                if kind == "cpu":
                    cells = [(4 + i * 4.2, 3) for i in range(6)]
                elif kind == "gpu":
                    cells = [(4, 11.2), (16.8, 11.2)]
                elif kind == "ram":
                    cells = [(4 + i * 3.1, 1.6) for i in range(8)]
                else:
                    cells = [(4, 18), (24, 4)]
                for x, w in cells:
                    s.box(x, 15.4, 4 + row * 3.8, w, .2, 2.6, ("red" if hot else ramp) if on else "black", lit=1 if on else 0, line=False)
            keep(s)
keep(Sprite("gauge-net", (2, 1)).box(1, 1, 0, 30, 14, 45, "black", lit=1).box(2.5, 15, 2, 27, .4, 41, "black", lit=-1, line=False)
     .box(4, 15.4, 34, 24, .3, 6, "steel", lambda f, x, y, z: np.where((np.floor(x) % 3 != 0) & (np.floor(z) % 3 != 0), -3, 0), 0, line=False)
     .box(4, 15.4, 24, 24, .3, 6, "steel", lambda f, x, y, z: np.where((np.floor(x) % 3 != 0) & (np.floor(z) % 3 != 0), -3, 0), 0, line=False)
     .box(7, 15.6, 6, 1, .4, 19, "teal", lit=1, line=False).box(11, 15.6, 10, 1, .4, 15, "amber", lit=1, line=False).box(15, 15.6, 4, 1, .4, 21, "red", lit=0, line=False).box(21, 15.6, 8, 1, .4, 17, "teal", lit=1, line=False).box(25, 15.6, 5, 1, .4, 20, "plum", lit=1, line=False))
for k in (0, 1):  # small lights that flicker on the network rack
    s = Sprite(f"blink-{k}", (2, 1), outline=False)
    for i in range(8):
        for z in (32, 42):
            if noise(i * 3 + z, k) > .4:
                s.box(5 + i * 3, 15.8, z, 1, .1, 1, "leaf", lit=2, line=False)
    keep(s)
for hot in (False, True):
    for turn in (0, 1):  # a cooler with two fans
        s = Sprite(f"cooling-{'hot-' if hot else ''}{turn}", (2, 1)).box(1, 1, 0, 30, 14, 45, "steel", lit=0)
        for z in (12, 32):
            fan = lambda f, x, y, z2, z=z: np.where(np.hypot(x - 16, z2 - z) > 8.4, -1, np.where(np.hypot(x - 16, z2 - z) < 1.8, 3, np.where(np.floor(np.arctan2(z2 - z, x - 16) / (np.pi / 4) + turn) % 2 == 0, 2, 0)))
            s.box(7, 15, z - 9, 18, .4, 18, "black", fan, 0, line=False)
        s.box(26.5, 15, 38, 3, .4, 3, "red" if hot else "leaf", lit=1, line=False)
        keep(s)
for hot in (False, True):
    for level in range(6):
        s = Sprite(f"battery-{'hot-' if hot else ''}{level}", (2, 1)).box(1, 1, 0, 30, 14, 20, "steel", lit=-1).box(3, 15, 4, 26, .4, 11, "black", lit=-1, line=False)
        for i in range(5):
            s.box(4.4 + i * 4.8, 15.4, 5.5, 3.8, .2, 8, ("red" if hot else "leaf") if i < level else "black", lit=1 if i < level else 0, line=False)
        keep(s)
grid = lambda f, x, y, z: np.where(f == TOP, -1 * ((np.floor(x) == 0) | (np.floor(y) == 0)), 0)
keep(Sprite("raised", outline=False).box(0, 0, -1, 16, 16, 1, "steel", grid, -1, line=False))
keep(Sprite("raised-vent", outline=False).box(0, 0, -1, 16, 16, 1, "steel", lambda f, x, y, z: grid(f, x, y, z) - 2 * ((np.floor(x) % 3 == 1) & (np.floor(y) % 3 != 0)), -1, line=False))
