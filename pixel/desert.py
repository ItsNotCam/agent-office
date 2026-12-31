"""The desert's wild things, its camels, its tents and the walls of its towns. What's too thin or too soft to be built of solids is painted dot by dot."""
import numpy as np
from PIL import Image

from engine import INK, LEFT, PAL, RIGHT, TOP, Sprite, colours, noise
from tiles import keep

# The desert's own colours, chosen by what a thing is: the ground is pale and quiet, lanes and bridges are one warm earth family, small buildings and walls
# are dull mud, and only the offices are bright: gold, turquoise, white, rose and cobalt.
colours(
    dzground="#a68b6c #b99e7c #ccb18d #ddc29c #e5cfac #edddbd",
    dzway="#4a3226 #654536 #825b46 #9e7258 #ba8c6c #d0a987",
    dzmud="#33241f #49352c #604739 #775a47 #8d6f59 #a5866d",
    dzsage="#5d5c3e #77764f #918f60 #aaa672 #bcb783 #cfca97",  # a garden
    dzgold="#4d220c #7e3b0c #b4610f #e28f17 #ffbd2e #ffe37c",
    dzsand="#76544c #a27a65 #c8a07c #dfc092 #edd4a6 #f9e8c0",
    dzrose="#3a1036 #611c48 #8d2c58 #b84468 #dd687c #f49894",  # rose plaster
    dzlime="#585670 #8a8698 #bcb6ba #e4ded6 #f8f4ea #ffffff",  # lime plaster
    dztile="#0c2c40 #0f4b5b #14706f #1f9688 #43bea3 #8fe3c4",  # glazed turquoise
    dzblue="#121338 #1b2156 #253479 #324d9e #4a72bf #73a0da",  # cobalt
    dzwood="#1d0f12 #33191a #4e2a1f #6d4026 #8e5a31 #ad7a45",
    dzbrass="#3c2110 #654013 #8f641a #bb8f26 #e3bb44 #fbe58a",
    dzleaf="#0e2624 #153a32 #20563a #317a3c #529a40 #92bf4e",
    dzred="#3b0f20 #651a2b #8f2633 #bb3b3b #da5c48 #f08b66",
    dzsun="#5a2414 #8c3d13 #c06216 #e68a22 #f8b23c #ffd873",  # saffron
    dzink="#141232 #221e4e #332e70 #474295 #625fb8 #8a8bd6",  # indigo
)

LINE = tuple(int(INK[i:i + 2], 16) for i in (1, 3, 5))


class Drawn:
    """A sprite painted with `paint(put)`, where `put(x, y, ramp, step)` sets a dot, x to the right of the spot that stands on the floor and y above it
    being below 0. It gets the same dark line round it as the built ones."""

    def __init__(self, name, paint, foot=(1, 1), outline=True):
        self.name, self.paint, self.foot, self.outline = name, paint, foot, outline

    def draw(self):
        W, H, X, Y = 96, 96, 48, 80
        im = Image.new("RGBA", (W, H))

        def put(x, y, ramp, step):
            u, v = X + int(round(x)), Y + int(round(y))
            if 0 <= u < W and 0 <= v < H:
                im.putpixel((u, v), (*PAL[ramp][max(0, min(5, step))], 255))
        self.paint(put)
        if self.outline:
            full = {(x, y) for x in range(W) for y in range(H) if im.getpixel((x, y))[3]}
            for x, y in {(x + a, y + b) for x, y in full for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0))} - full:
                if 0 <= x < W and 0 <= y < H:
                    im.putpixel((x, y), (*LINE, 255))
        l, t, r, b = im.getbbox()
        return im.crop((l, t, r, b)), (X - l, Y - t - 8)  # like a sprite in the middle of its tile, which is 8 lower than its corner


def line(put, a, b, ramp, step, wide=1):
    (x0, y0), (x1, y1) = a, b
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    for k in range(n + 1):
        x, y = x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n
        for d in range(wide):
            put(x + d, y, ramp, step - (d > 0))


# ---------- date palms ----------

def palm(lean, tall, fronds, dates=True):
    """`lean` is how far the crown is to the side of the foot, `tall` how high it is, and `fronds` are (how far out, how far up it bends, how far down it ends)."""
    def paint(put):
        for n in range(tall + 1):  # the trunk, ringed with the stumps of old fronds
            x = round(lean * (1 - (1 - n / tall) ** 1.7))
            ring = n % 3 == 0
            put(x - 1, -n, "dzwood", 4 if not ring else 2), put(x, -n, "dzwood", 5 if not ring else 3), put(x + 1, -n, "dzwood", 3 if not ring else 1)
            if n < 2:
                put(x - 2, -n, "dzwood", 4), put(x + 2, -n, "dzwood", 1)
        cx, cy = lean, -tall
        for k, (out, up, down) in enumerate(fronds):  # those at the back come first, and are darker
            back, steps = k < 3, abs(out) * 3
            for s in range(steps + 1):
                t = s / max(1, steps)
                x, y = cx + round(out * t), cy - round(4 * up * t * (1 - t) - down * t * t)
                put(x, y + 1, "dzleaf", 1 if back or t > .8 else 2)
                if .2 < t < .92 and s % 2 == 0:  # leaflets hang from the rib
                    put(x, y + 2, "dzleaf", 1 if back else 2)
                    if s % 4 == 0 and t < .7:
                        put(x, y + 3, "dzleaf", 1)
                put(x, y, "dzleaf", 2 if back else 5 if out < 0 and t < .6 else 4 if t < .7 else 3)
        for x, y in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)):
            put(cx + x, cy + y, "dzleaf", 4 if y <= 0 else 1)
        if dates:
            for x, y, s in ((-2, 2, 4), (-1, 3, 3), (-2, 3, 3), (2, 2, 3), (2, 3, 2), (1, 2, 4), (3, 3, 2)):
                put(cx + x, cy + y, "dzsun", s)
    return paint


keep(Drawn("dz-palm-0", palm(3, 19, [(4, 5, 2), (-3, 5, 2), (1, 6, 2), (7, 3, 6), (-8, 4, 5), (10, 2, 6), (-10, 2, 4), (6, 1, 9), (-5, 1, 9), (2, 2, 7)])))
keep(Drawn("dz-palm-1", palm(-4, 15, [(-4, 5, 1), (4, 5, 2), (0, 6, 1), (-8, 3, 5), (8, 3, 4), (-10, 1, 6), (10, 2, 5), (-6, 1, 8), (5, 1, 8)])))
keep(Drawn("dz-palm-2", palm(1, 11, [(3, 4, 1), (-3, 4, 1), (6, 3, 4), (-6, 3, 4), (8, 1, 5), (-8, 1, 5), (4, 1, 6), (-4, 1, 6)], dates=False)))


# ---------- what else grows ----------

def acacia(wide, tall, seed):
    """An umbrella thorn: a forked trunk, and flat layers of fine leaves."""
    def paint(put):
        line(put, (0, 0), (-1, -tall * .5), "dzwood", 4, 2)
        line(put, (-1, -tall * .5), (-wide * .45, -tall), "dzwood", 4, 1)
        line(put, (0, -tall * .45), (wide * .4, -tall - 1), "dzwood", 3, 1)
        line(put, (-1, -tall * .55), (1, -tall - 3), "dzwood", 3, 1)
        for n, (cx, cy, rx, ry) in enumerate(((-wide * .38, -tall - 1, wide * .55, 2.6), (wide * .36, -tall - 2, wide * .6, 2.8), (0, -tall - 4.5, wide * .62, 3))):
            for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
                for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                    d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                    g = float(noise(x, y, seed + n))
                    if d > 1 - (g > .6) * .35 or (d > .5 and g < .12):
                        continue
                    put(x, y, "dzleaf", 5 if y < cy - ry * .35 and g > .5 else 4 if y < cy and g > .25 else 3 if y <= cy + 1 else 2 - (g > .7))
    return paint


keep(Drawn("dz-acacia-0", acacia(11, 11, 3)))
keep(Drawn("dz-acacia-1", acacia(8, 9, 11)))

cactus = Sprite("dz-cactus").tube(8, 8, 0, 1.7, 15, "dzleaf", lit=0).ball(8, 8, 15, 1.7, "dzleaf", lit=0)
cactus.box(4.4, 7.4, 6.4, 3, 1.4, 1.8, "dzleaf", lit=-1).tube(4.4, 8, 6.4, 1.2, 6.4, "dzleaf").ball(4.4, 8, 12.8, 1.2, "dzleaf")
keep(cactus.box(9, 7.4, 8.6, 3, 1.4, 1.8, "dzleaf", lit=0).tube(12, 8, 8.6, 1.2, 4.6, "dzleaf").ball(12, 8, 13.2, 1.2, "dzleaf").dot(8, 8, 17, "dzred", 4).dot(4.4, 8, 14.2, "dzsun", 4))


def agave(n, long):
    def paint(put):
        for k in range(n):
            a = np.pi * (k / (n - 1))  # a fan from one side to the other
            out, up = np.cos(a) * long, np.sin(a) * long * .85 + 2
            line(put, (np.cos(a), -1), (out, -up), "dzleaf", 3 + (k > n / 2) - (k % 2), 2 if k % 2 == 0 else 1)
            put(out, -up - 1, "dzsun", 3)
        for x in range(-2, 3):
            put(x, 0, "dzleaf", 2), put(x, -1, "dzleaf", 3)
    return paint


keep(Drawn("dz-agave", agave(9, 6)))


def tuft(n, seed, ramp):
    def paint(put):
        for k in range(n):
            g, h = float(noise(k, seed)), float(noise(k, seed, 7))
            x = (k - n / 2) * .8
            line(put, (x * .5, 0), (x * 1.5 + (g - .5) * 2, -2 - h * 4), ramp, 3 + int(g * 2.4))
    return paint


keep(Drawn("dz-tuft-0", tuft(9, 1, "dzsand"), outline=False))
keep(Drawn("dz-tuft-1", tuft(7, 5, "dzbrass"), outline=False))


def shrub(seed):
    def paint(put):
        for y in range(-7, 1):
            for x in range(-6, 7):
                g = float(noise(x, y, seed))
                if (x / 6) ** 2 + ((y + 2.5) / 4.6) ** 2 < 1 - g * .5:
                    put(x, y, "dzleaf", 3 + (y < -3) - (x > 2) + (g > .7) - (g < .2))
                    if g > .9:
                        put(x, y, "dzred", 4)  # oleander in flower
    return paint


keep(Drawn("dz-shrub", shrub(9)))

boulder = lambda f, x, y, z: -1 * (np.floor(z) % 3 == 0) - (noise(np.floor(x / 2), np.floor(y / 2), np.floor(z)) > .82)
keep(Sprite("dz-boulder-0").ball(8, 8, 2.4, 5.4, "dzmud", ry=4.6, rz=4.2, tex=boulder).ball(12.5, 10, 1.4, 2.8, "dzmud", rz=2.4, tex=boulder, lit=-1))
keep(Sprite("dz-boulder-1").ball(7, 9, 2, 3.8, "dzmud", ry=3.4, rz=3.2, tex=boulder, lit=0).ball(11, 7, 1, 2.6, "dzmud", rz=2, tex=boulder))


SKULL = ["h.........h", "hh.......hh", ".hhlllllhh.", "...lllll...", "...lelel...", "....lll....", "....lll....", "....d.d...."]


def bones(put):  # the horned skull of something that didn't make it, and two ribs
    for y, row in enumerate(SKULL):
        for x, c in enumerate(row):
            if c != ".":
                put(x - 8, y - 6, *{"h": ("dzsand", 2), "l": ("dzlime", 4 if x < 6 else 3), "d": ("dzlime", 2), "e": ("dzwood", 1)}[c])
    for x in (5, 9):
        for t in range(7):
            a = t / 6 * np.pi
            put(x + np.cos(a) * 2.2, 1 - np.sin(a) * 3.4, "dzlime", 3 if t < 4 else 2)


keep(Drawn("dz-bones", bones))


# ---------- tents, and a well ----------

def tent(name, cloth, stripe, lit=0):
    s = Sprite(name)
    weave = lambda f, x, y, z: np.where(np.floor((x + 1) / 2.6) % 2 == 0, 0, -1)
    s.box(2, 4.5, 0, 12, 7, 5, "dzwood", lit=-3, line=False)  # the dark inside
    for k in range(4):
        s.box(.6 + k * .5, 2 + 1.6 * k, 5 + 1.3 * k, 14.8 - k, 12 - 3.2 * k, 1.4, stripe if k == 1 else cloth, weave, lit=(1 if k % 2 == 0 else 0) + lit, line=False)
    for x in (1, 7.6, 14.4):
        s.box(x, 12.6, 0, .8, .8, 6, "dzwood", lit=1, line=False)
    s.box(2, 11.6, 0, 3, .4, 4.6, cloth, weave, lit=-1, line=False).box(11.5, 11.6, 0, 2.6, .4, 4.6, cloth, weave, lit=-1, line=False)
    return keep(s.box(5.5, 12.6, 0, 5, 3, .5, "dzway", lit=0, line=False))  # a rug before it


tent("dz-tent-0", "dzmud", "dzground", -1)
tent("dz-tent-1", "dzmud", "dzground")
tent("dz-tent-2", "dzway", "dzground")

stone = lambda f, x, y, z: -1 * ((np.floor(z) % 3 == 0) | (np.floor((x + y) / 3 + np.floor(z / 3) * .5) % 2 == 0) & (np.floor(x + y) % 3 == 0))
well = Sprite("dz-well").tube(8, 8, 0, 5.2, 5, "dzlime", stone, -1).tube(8, 8, 5, 5.8, 1.2, "dzlime", lit=-1).tube(8, 8, 6.2, 3.8, .1, "dztile", lit=-2)
for x in (2.8, 12.4):
    well.box(x, 7.4, 5, 1, 1.2, 11, "dzwood", lit=0)
keep(well.box(2.6, 7.2, 15.4, 11, 1.6, 1.4, "dzwood", lit=1).box(7.6, 7.8, 10, .5, .5, 5.4, "dzbrass", lit=1, line=False).box(6.6, 6.8, 8, 2.6, 2.6, 2.6, "dzwood", lit=-1))


# ---------- camels ----------

CAMEL = [  # facing right: b body, l lit, d dark, e eye, n nose
    "............lll....",
    "...........lbebb...",
    "...........lbbbbbn.",
    "...........lb.ddd..",
    "...........lb......",
    ".....lll...lb......",
    "...llbbbl..lb......",
    "..lbbbbbbl.lbb.....",
    ".lbbbbbbbbllbb.....",
    ".lbbbbbbbbbbbb.....",
    "dbbbbbbbbbbbbd.....",
    "d.dbbbbbbbbbd......",
]
LEGS = [["..db.ddddd.bd......", "..d..d.....d.d.....", "..d..d.....d.d.....", "..d..d.....d.d.....", "..dd.dd....dd.dd..."],
        ["..db.ddddd.bd......", ".d...d......d.d....", ".d....d....d..d....", "d.....d....d...d...", "dd....dd...dd..dd.."]]
DOTS = {"b": ("dzwood", 4), "l": ("dzwood", 5), "d": ("dzwood", 2), "e": ("dzwood", 0), "n": ("dzwood", 3)}
BLANKET = {(5, 5): 3, (6, 5): 3, (7, 5): 2, (3, 6): 4, (4, 6): 3, (5, 6): 3, (6, 6): 3, (7, 6): 3, (8, 6): 2, (3, 7): 3, (4, 7): 3, (5, 7): 3, (6, 7): 3, (7, 7): 3, (8, 7): 2,
           (3, 8): 2, (4, 8): 3, (5, 8): 2, (6, 8): 3, (7, 8): 2, (8, 8): 2, (3, 9): 4, (5, 9): 4, (7, 9): 4}
RIDER = {(5, -1): ("dzink", 4), (6, -1): ("dzink", 4), (4, 0): ("dzink", 3), (5, 0): ("dzink", 4), (6, 0): ("skin1", 4), (7, 0): ("skin1", 3), (4, 1): ("dzink", 3), (5, 1): ("dzink", 2), (6, 1): ("skin1", 2),
         (4, 2): ("dzlime", 3), (5, 2): ("dzlime", 4), (6, 2): ("dzlime", 4), (3, 3): ("dzlime", 3), (4, 3): ("dzlime", 4), (5, 3): ("dzlime", 5), (6, 3): ("dzlime", 4), (7, 3): ("dzlime", 3), (8, 4): ("skin1", 3),
         (3, 4): ("dzlime", 3), (4, 4): ("dzlime", 4), (5, 4): ("dzlime", 4), (6, 4): ("dzlime", 3), (7, 4): ("dzlime", 4), (6, 5): ("dzlime", 3), (7, 5): ("dzlime", 2), (7, 6): ("dzlime", 2), (7, 7): ("dzwood", 3)}
PACK = {(x, y): ("dzwood", 4 if y == 5 else 2 if x in (3, 8) else 3) for x in range(3, 9) for y in range(5, 9)}
PACK.update({(x, 4): ("dzred" if x < 6 else "dztile", 4) for x in range(3, 9)})
PACK.update({(2, 7): ("dzbrass", 3), (2, 8): ("dzbrass", 4), (2, 9): ("dzbrass", 2), (9, 6): ("dzsun", 4), (9, 7): ("dzsun", 3)})


def camel(frame, left, load):
    def paint(put):
        rows = CAMEL + LEGS[frame]
        tall = len(rows)

        def dot(x, y, ramp, step):
            put((9 - x) if left else (x - 9), y - tall + 1, ramp, step)
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c != ".":
                    dot(x, y, *DOTS[c])
        if load:
            for (x, y), s in BLANKET.items():
                dot(x, y, "dzred" if y < 9 else "dzsun", s)
        for (x, y), ink in (RIDER if load == "rider" else PACK if load == "pack" else {}).items():
            dot(x, y, *ink)
    return paint


for heading, left in (("dr", False), ("ur", False), ("dl", True), ("ul", True)):
    for k in (0, 1):
        keep(Drawn(f"dz-camel-{heading}-{k}", camel(k, left, "pack"), (1, 1)))
        keep(Drawn(f"dz-rider-{heading}-{k}", camel(k, left, "rider"), (1, 1)))

LYING = [
    "............lll....",
    "...........lbebbn..",
    "...........lb.dd...",
    ".....lll...lb......",
    "...llbbbl..lb......",
    "..lbbbbbbllbb......",
    ".lbbbbbbbbbbb......",
    "lbbbbbbbbbbbbd.....",
    "dbbdddbbbbbddddd...",
    ".dddd.ddddddddd....",
]


def lying(left, blanket):
    def paint(put):
        for y, row in enumerate(LYING):
            for x, c in enumerate(row):
                if c != ".":
                    put((9 - x) if left else (x - 9), y - len(LYING) + 2, *DOTS[c])
        if blanket:
            for (x, y), s in BLANKET.items():
                if y < 9:
                    put((9 - x) if left else (x - 9), y - len(LYING) - 1, "dzway" if blanket == 2 else "dzmud", s)
    return paint


for k, (left, cloth) in enumerate(((False, 1), (True, 0), (False, 2))):
    keep(Drawn(f"dz-lying-{k}", lying(left, cloth)))
keep(Drawn("dz-couch-ur", lying(False, 1))), keep(Drawn("dz-couch-dl", lying(True, 2)))  # those waiting where cars are parked


# ---------- the walls of a town ----------

# Plain walls of mud, a shade darker than the sand, with a pale coping: enough to say where a town ends, and no more.
wall = Sprite("dz-wall-x", outline=False).box(0, 6, 0, 16, 4, 5, "dzmud", lit=1, line=False).box(0, 5.6, 5, 16, 4.8, 1, "dzground", lit=-1, line=False)
keep(wall), keep(wall.turned("dz-wall-y"))
long = Sprite("dz-rampart-x", (2, 1), outline=False).box(0, 6, 0, 32, 4, 5, "dzmud", lit=1, line=False).box(0, 5.6, 5, 32, 4.8, 1, "dzground", lit=-1, line=False)
keep(long), keep(long.turned("dz-rampart-y"))
tower = Sprite("dz-wall-tower").box(3.5, 3.5, 0, 9, 9, 9, "dzmud", lit=1).box(2.8, 2.8, 9, 10.4, 10.4, 1.4, "dzground", lit=-1)
keep(tower.box(6.4, 12.5, 3, 3, .2, 4, "dzwood", lit=-2, line=False).box(12.5, 6.4, 3, .2, 3, 4, "dzwood", lit=-2, line=False))
