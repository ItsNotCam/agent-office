"""The desert's town: towers of mud brick, sandstone, lime and glazed tile, the small houses, the fort that's its data center, and what's in its streets.

The same rules as city.py: a building fills the middle of its 3 by 3 tiles, a floor is 11 high, and which pixels differ from `-off` are its windows."""
import numpy as np

from engine import LEFT, NAMES, PAL, RIGHT, TOP, Sprite, noise
from tiles import both, keep

A, B = 3, 45
FLOOR = 11
STREET = 7 * 16 - (B - A)  # from one block's wall to the next one's
flat = lambda f, x, y, z: np.zeros(np.shape(x), int)


# ---------- what walls are made of ----------

def along(f, x, y):
    return x if f == LEFT else y


def adobe(seed):
    """Mud brick under a coat of mud: patched, and worn where water has run off the roof."""
    def tex(f, x, y, z):
        a = along(f, x, y)
        patch = noise(np.floor(a / 5), np.floor(z / 3), seed, f)
        return 1 * (patch < .07) - 1 * (patch > .86)
    return tex


def ashlar(seed):
    """Cut blocks of sandstone, a course every 4."""
    def tex(f, x, y, z):
        a = along(f, x, y)
        course = np.floor(z / 4)
        joint = ((np.floor(z) % 4 == 3) | (np.floor(a + course * 5) % 9 == 0)) & (f != TOP)
        return -1 * joint + 1 * ((noise(np.floor((a + course * 5) / 9), course, seed) > .8) & ~joint)
    return tex


def lime(seed):
    return lambda f, x, y, z: -1 * ((noise(np.floor(along(f, x, y) / 6), np.floor(z / 2), seed, f) > .9) & (f != TOP))


# ---------- windows ----------

def looks(light):
    """How a window is lit, as (ramp, steps) for a number from 0 to 1. `light` is the ramp of a lamp in the room."""
    on = lambda v: ("amber", 2) if v > .93 else (light, (v > .62) * 1) if v > .28 else ("dzink", -2)
    return {"on": on, "on2": on, "on3": on,
            "off": lambda v: (light, -1) if v > .93 else ("dzink", -2),
            "red": lambda v: ("red", 1 if v > .4 else 0),
            "calm": lambda v: ("leaf", 1 if v > .4 else 0)}


def window(s, side, a, at, z, w, h, ramp, k, arch=True, deep=.12):
    """One window on the wall at `at`: LEFT is the wall that runs along x, RIGHT the one along y. `arch` gives it a pointed head."""
    k += side == RIGHT

    def part(a0, z0, wide, high):
        s.box(*((a0, at, z0, wide, deep, high) if side == LEFT else (at, a0, z0, deep, wide, high)), ramp, lit=k, line=False)
    if not arch or w < 3:
        part(a, z, w, h)
    elif w >= 6:
        part(a, z, w, h - 2), part(a + 1, z + h - 2, w - 2, 1), part(a + 2, z + h - 1, w - 4, 1)
    else:
        part(a, z, w, h - 1), part(a + 1, z + h - 1, w - 2, 1)


def plank(s, side, a, at, z, wide, out, high, ramp, lit=0, line=False):
    """A piece that sticks `out` from a wall."""
    s.box(*((a, at, z, wide, out, high) if side == LEFT else (at, a, z, out, wide, high)), ramp, lit=lit, line=line)


def row(s, z, cut, lo, hi, at, look, seed, sides=(LEFT, RIGHT), arch=True, trim=None):
    """A row of windows from `lo` to `hi`, on each of the two walls we see. `trim(s, side, a, at, z, i)` adds what's round each."""
    w, gap, h = cut
    n = int((hi - lo - 1 + gap) // (w + gap))
    start = lo + (hi - lo - n * (w + gap) + gap) / 2
    for i in range(n):
        a = start + i * (w + gap)
        for side in sides:
            r, k = look(float(noise(i + int(lo), seed + 7 * (side == RIGHT))))
            window(s, side, a, at, z, w, h, r, k, arch)
            if trim:
                trim(s, side, a, at, z, i + 3 * (side == RIGHT))


def vigas(s, lo, hi, at, z, sides=(LEFT, RIGHT), step=6.5):
    """The ends of a floor's beams, which stick out of the wall."""
    n = int((hi - lo - 6) // step) + 1
    start = lo + (hi - lo - (n - 1) * step) / 2
    for i in range(n):
        for side in sides:
            plank(s, side, start + i * step - .8, at, z, 1.6, 2.2, 1.6, "dzwood", 1 if side == RIGHT else 0)


def cloth(s, side, a, at, z, wide, ramp, stripe, out=4.4):
    """An awning of striped cloth, lower at its front."""
    for k in range(3):
        n = int(wide // 2) + 1
        for i in range(n):
            w = min(2, wide - i * 2)
            if w > 0:
                plank(s, side, a + i * 2, at + k * out / 3, z - k, w, out / 3 + .2, 1, ramp if i % 2 == 0 else stripe, 0, False)


def dome(s, cx, cy, z, r, ramp, tall=None, ribs=True, finial=True, lit=0):
    """A dome of glazed tiles, or plaster, with a knob of brass on it."""
    tall = tall or r
    band = (lambda f, x, y, z2: -1 * ((np.floor(np.arctan2(y - cy, x - cx) * 7 / np.pi) % 2 == 0) & (z2 < z + tall * .7))) if ribs else flat
    s.ball(cx, cy, z, r, ramp, lit=lit, rz=tall, tex=band)
    if finial:
        s.ball(cx, cy, z + tall + .6, 1.3, "dzbrass", lit=1).box(cx - .3, cy - .3, z + tall + 1.4, .6, .6, 4, "dzbrass", lit=1, line=False)


def merlons(s, x0, y0, x1, y1, z, ramp, step=6, size=2.6, high=3):
    """A crenellated edge all round: little stepped teeth."""
    for k in range(int((x1 - x0 - size) // step) + 1):
        for x, y in ((x0 + k * step, y0), (x0 + k * step, y1 - size)):
            s.box(x, y, z, size, size, high - 1.2, ramp, lit=0, line=False).box(x + .7, y + .7, z + high - 1.2, size - 1.4, size - 1.4, 1.2, ramp, lit=1, line=False)
    for k in range(1, int((y1 - y0 - size) // step)):
        for x, y in ((x0, y0 + k * step), (x1 - size, y0 + k * step)):
            s.box(x, y, z, size, size, high - 1.2, ramp, lit=0, line=False).box(x + .7, y + .7, z + high - 1.2, size - 1.4, size - 1.4, 1.2, ramp, lit=1, line=False)


def pot(s, x, y, z, big=False):
    r = 2.2 if big else 1.6
    s.tube(x, y, z, r, r * 1.3, "dzrose", lit=1).ball(x, y, z + r * 1.3 + r * .7, r * 1.15, "dzleaf", lit=0, rz=r)


def jar(s, x, y, z, r=2):
    s.ball(x, y, z + r, r, "dzclay", lit=0, rz=r * 1.2).tube(x, y, z + r * 1.9, r * .55, r * .7, "dzclay", lit=1)


def windtower(s, x, y, z, w, h, ramp="dzlime", slot="dzink"):
    """A wind catcher: a shaft with tall openings near the top, to bring the air down into the house."""
    s.box(x, y, z, w, w, h, ramp, lime(3), 0)
    top = z + h - 9
    n = max(2, int(w // 3.4))
    for i in range(n):
        a = i * (w - 1.2) / n + 1.1
        s.box(x + a, y + w, top, w / n - 1.3, .15, 7.4, slot, lit=-1, line=False).box(x + w, y + a, top, .15, w / n - 1.3, 7.4, slot, lit=0, line=False)
    s.box(x - .9, y - .9, z + h, w + 1.8, w + 1.8, 1.4, "dzsand", lit=-1).box(x - .9, y - .9, top - 2.4, w + 1.8, w + 1.8, 1, "dzsand", lit=-1, line=False)
    for k in (.15, .5, .85):
        plank(s, LEFT, x + w * k - .5, y + w, z + h - 1.6, 1, 2, 1, "dzwood")
        plank(s, RIGHT, y + w * k - .5, x + w, z + h - 1.6, 1, 2, 1, "dzwood", 1)


def arched_door(s, at, mid, w, h, frame="dzlime", leaf="dzwood", side=LEFT):
    """A great door with a pointed head, in a frame."""
    def part(a, z, wide, high, out, ramp, lit=0, line=False):
        plank(s, side, mid - wide / 2 + a, at, z, wide, out, high, ramp, lit, line)
    part(0, 0, w, h - 3, .7, leaf, 0), part(0, h - 3, w - 2, 2, .7, leaf, 0), part(0, h - 1, w - 5, 1, .7, leaf, 0)
    part(0, 0, .6, h - 2, .9, "dzwood", -2)
    for k in (-1, 1):
        part(k * w / 4, 4, .9, .9, 1, "dzbrass", 1), part(k * (w / 2 + .8), 0, 1.6, h - 2, 1.4, frame)
    part(0, h, w - 3, 1.4, 1.2, frame), part(-(w / 2 - .6), h - 2.4, 2, 1.6, 1.2, frame), part(w / 2 - .6, h - 2.4, 2, 1.6, 1.2, frame)


# ---------- the square towers, which can be joined ----------

def kasbah_wall(s, state, look, seed, lo, hi, far=None):
    """Mud brick, with small pointed windows under wooden lintels, and the beam ends above."""
    def lintel(s, side, a, at, z, i):
        plank(s, side, a - .8, at, z + 6.1, 5.6, .8, 1, "dzwood", 1)
        plank(s, side, a - .5, at, z - .9, 5, .9, .9, "dzsand", 0)
    if far is None:
        row(s, 2.4, (4, 5.4, 6), lo, hi, hi, look, seed, trim=lintel)
        vigas(s, lo, hi, hi, 9.2)
    else:
        row(s, 2.4, (4, 5.4, 6), lo, far, hi, look, seed + 50, (LEFT,), trim=lintel)
        vigas(s, lo, far, hi, 9.2, (LEFT,))


def arcade_wall(s, state, look, seed, lo, hi, far=None):
    """Sandstone, with a row of arched openings on little columns."""
    end = far or hi
    def column(s, side, a, at, z, i):
        plank(s, side, a - 2, at, 1, 1.4, 1, 7, "dzlime", 0)
        plank(s, side, a - 2.3, at, 7.6, 2, 1.2, 1, "dzlime", 1)
        plank(s, side, a + 5.6, at, 1, 1.4, 1, 7, "dzlime", 0)
    for side in ((LEFT,) if far else (LEFT, RIGHT)):
        plank(s, side, lo, hi, 0, end - lo, .8, 1.1, "dzlime", -1 if side == RIGHT else 0)
    row(s, 1.4, (5, 3.4, 8.4), lo, end, hi, look, seed + (50 if far else 0), (LEFT,) if far else (LEFT, RIGHT), trim=column)


def white_wall(s, state, look, seed, lo, hi, far=None):
    """Lime plaster, blue lattice windows, and here and there an awning."""
    end = far or hi
    def lattice(s, side, a, at, z, i):
        for k in (1.6, 3.4):
            plank(s, side, a + k - .3, at, z, .6, .3, 6, "dztile", 0)
        plank(s, side, a - .7, at, z - .9, 6.4, .9, .9, "dztile", 1), plank(s, side, a, at, z + 3, 5, .35, .6, "dztile", 0)
        if int(noise(i, seed // 17, 9) * 5) == 0:
            cloth(s, side, a - .8, at, z + 8.4, 6.6, "dzred" if i % 2 else "dzsun", "dzlime", 3.6)
    row(s, 2, (5, 4.6, 7), lo, end, hi, look, seed + (50 if far else 0), (LEFT,) if far else (LEFT, RIGHT), arch=True, trim=lattice)


def rose_wall(s, state, look, seed, lo, hi, far=None):
    """Red sandstone carved: tall slender windows in pale frames, under a band of small arches."""
    end = far or hi
    def frame(s, side, a, at, z, i):
        for k in (-.9, 3):
            plank(s, side, a + k, at, z - .4, .9, .7, 7.6, "dzsand", 1)
        plank(s, side, a - .9, at, z - 1.2, 4.8, 1, .9, "dzsand", 1)
    for side in ((LEFT,) if far else (LEFT, RIGHT)):
        plank(s, side, lo, hi, 10, end - lo, 1, 1, "dzsand", 0 if side == LEFT else -1)
        for k in range(int((end - lo) // 3)):
            plank(s, side, lo + 1 + k * 3, hi, 9.2, 1.4, .8, .8, "dzsand", 0 if side == LEFT else -1)
    row(s, 1.8, (3, 5, 7.6), lo, end, hi, look, seed + (50 if far else 0), (LEFT,) if far else (LEFT, RIGHT), trim=frame)


def solar_wall(s, state, look, seed, lo, hi, far=None):
    """A new house in the old stuff: long windows, each under a wooden shade."""
    end = far or hi
    def shade(s, side, a, at, z, i):
        plank(s, side, a - .6, at, z + 5.4, 15.2, 2.6, .8, "dzwood", 1)
        for k in (4.6, 9.4):
            plank(s, side, a + k - .3, at, z, .6, .3, 5, "dzlime", 0)
    row(s, 2.4, (14, 4, 5), lo, end, hi, look, seed + (50 if far else 0), (LEFT,) if far else (LEFT, RIGHT), arch=False, trim=shade)


SQUARES = {  # wall, its steps, what it's made of, how its floors look, the light in its windows
    "dzkasbah": ("dzclay", 0, adobe(1), kasbah_wall, "amber"),
    "dzarcade": ("dzsand", 0, ashlar(2), arcade_wall, "amber"),
    "dzwhite": ("dzlime", 0, lime(3), white_wall, "amber"),
    "dzrose": ("dzrose", 1, ashlar(4), rose_wall, "dzsun"),
    "dzsolar": ("dzsand", 1, lime(5), solar_wall, "amber"),
}


def square_roof(style, s):
    lo, hi = A, B
    if style == "dzkasbah":
        merlons(s, lo - 1, lo - 1, hi + 1, hi + 1, 2, "dzclay", 6.6, 3, 4)
        for x, y in ((lo - 1, lo - 1), (hi - 7, lo - 1), (lo - 1, hi - 7)):  # corner towers
            s.box(x, y, 2, 8, 8, 6, "dzclay", adobe(7), 0)
            merlons(s, x, y, x + 8, y + 8, 8, "dzclay", 5.4, 2.4, 3)
        s.box(27, 26, 2, 11, 11, 7, "dzclay", adobe(8), -1).box(26.2, 25.2, 9, 12.6, 12.6, 1.4, "dzsand", lit=-1)
        for x, y in ((14, 24), (14, 36), (24, 36)):
            s.box(x, y, 2, .8, .8, 6, "dzwood", lit=1, line=False)
        for i in range(6):
            s.box(13.4 + i * 1.9, 23.4, 8, 1.9, 13.6, .7, "dzred" if i % 2 == 0 else "dzlime", lit=0, line=False)
        jar(s, 33, 17, 2), jar(s, 37, 19, 2, 1.5)
    elif style == "dzarcade":
        for x in (7, 18, 29):
            for y in (8, 21):
                s.box(x, y, 2, 1.6, 1.6, 9, "dzlime", lit=0, line=False)
            s.box(x - .4, 20.6, 10, 2.4, 2.4, 1, "dzlime", lit=1, line=False)
        s.box(5.6, 6.6, 11, 26.6, 17.4, 1.4, "dzsand", lit=0).box(5.6, 6.6, 12.4, 26.6, 17.4, .6, "dzrose", lit=1, line=False)
        for x, y in ((38, 10), (38, 22), (38, 34), (26, 37), (12, 37)):
            pot(s, x, y, 2, x == 38)
    elif style == "dzwhite":
        s.tube(16, 16, 2, 11, 3, "dzlime", lit=0)
        dome(s, 16, 16, 5, 10.4, "dztile", 10)
        for k, (x, ramp) in enumerate(((24, "dzred"), (28.4, "dzlime"), (32.6, "dzblue"), (36.8, "dzsun"))):  # washing
            s.box(x, 33.6, 6 + k % 2, 3.2, .3, 3.4, ramp, lit=1, line=False)
        for x in (22.6, 40.6):
            s.box(x, 33.4, 2, .8, .8, 9, "dzwood", lit=1, line=False)
        s.box(22.6, 33.6, 10, 18.6, .3, .4, "dzwood", lit=0, line=False)
        jar(s, 36, 10, 2), jar(s, 39.6, 14, 2, 1.6), pot(s, 12, 37, 2)
    elif style == "dzrose":
        for x, y, r in ((24, 24, 1), (8.4, 37.6, .5), (37.6, 8.4, .5), (37.6, 37.6, .5), (8.4, 8.4, .5)):
            w = 12 * r
            for u, v in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
                s.box(x + u * w / 2 - .8, y + v * w / 2 - .8, 2, 1.6, 1.6, 9 * r + 1, "dzsand", lit=1, line=False)
            s.box(x - w / 2 - 1.6, y - w / 2 - 1.6, 9 * r + 3, w + 3.2, w + 3.2, 1.2, "dzsand", lit=0)
            dome(s, x, y, 9 * r + 4.2, w / 2 + .4, "dzrose", w / 2 + 1, ribs=r == 1, finial=r == 1, lit=1)
    else:  # panels on racks, a water tank, and a little wind tower
        for y in (7, 17, 27):
            for x in (7, 19):
                for k in range(4):  # each rises to the back
                    s.box(x, y + k * 1.8, 6.4 - k * 1.1, 10.6, 1.8, .7, "dzblue", lambda f, x, y, z: 1 * (np.floor(x) % 4 == 0), 1 - (k % 2), line=False)
                s.box(x + .6, y + .6, 2, .8, .8, 4, "steel", lit=0, line=False).box(x + 9.4, y + .6, 2, .8, .8, 4, "steel", lit=0, line=False)
        windtower(s, 32, 30, 2, 9, 17, "dzsand")
        s.tube(37, 13, 4, 5, 8, "dzlime", lit=0).tube(37, 13, 12, 5.6, 1, "dzsand", lit=0)
        for x, y in ((34, 10), (39, 10), (34, 15), (39, 15)):
            s.box(x, y, 2, .8, .8, 2, "dzwood", lit=0, line=False)


def square_base(style, s, wall, lit, tex, light):
    s.box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 14, wall, tex, lit - 1)
    glow = looks(light)["on"]
    if style == "dzkasbah":
        for side in (LEFT, RIGHT):
            plank(s, side, A - 1, B + 1, 0, B - A + 2, .8, 3, "dzsand", -1 if side == RIGHT else 0)
        arched_door(s, B + 1, 24, 11, 12, "dzsand")
        for side, a in ((LEFT, 6), (LEFT, 36), (RIGHT, 9), (RIGHT, 21), (RIGHT, 33)):
            window(s, side, a, B + 1, 5, 4, 6, "amber", 0, deep=.3)
            plank(s, side, a - .8, B + 1, 11.2, 5.6, .9, 1, "dzwood", 1)
        vigas(s, A, B, B + 1, 12, (RIGHT,))
    elif style == "dzarcade":
        for side in (LEFT, RIGHT):
            for i in range(3):
                a = 5.4 + i * 13
                if side == LEFT and i == 1:
                    continue
                window(s, side, a, B + 1, 1, 10, 11, "dzink", -2 + (side == LEFT) * 0, deep=.3)
                window(s, side, a + 2.6, B + 1.3, 1, 5, 6, "amber", -1, deep=.3)
            for i in range(4):
                a = 3.4 + i * 12.6
                plank(s, side, a, B + 1, 0, 2, 2, 10, "dzlime", 0 if side == LEFT else -1)
                plank(s, side, a - .5, B + 1, 10, 3, 2.4, 1.2, "dzlime", 1 if side == LEFT else 0)
        arched_door(s, B + 1, 23.4, 9, 12, "dzlime")
    elif style == "dzwhite":
        arched_door(s, B + 1, 24, 10, 11, "dztile", "dzblue")
        cloth(s, LEFT, 16, B + 2, 14, 16, "dzsun", "dzlime", 5)
        for side, a in ((LEFT, 6), (LEFT, 37), (RIGHT, 8), (RIGHT, 20), (RIGHT, 32)):
            window(s, side, a, B + 1, 4, 5, 7, "amber", 0, deep=.3)
            plank(s, side, a - .7, B + 1, 3, 6.4, 1, 1, "dztile", 1)
        for x, y in ((6, B + 4), (11, B + 3.6), (37, B + 4)):
            pot(s, x, y, 0)
        cloth(s, RIGHT, 6, B + 1.4, 13.4, 22, "dzred", "dzlime", 5.4)
    elif style == "dzrose":
        # A tall portal in a pale frame, inlaid with blue.
        s.box(14, B + 1, 0, 20, 2, 14, "dzsand", ashlar(9), 0)
        for x in (15, 30.4):
            s.box(x, B + 3, 2, 2.6, .2, 10, "dztile", lambda f, x, y, z: 1 * ((np.floor(x) + np.floor(z)) % 2 == 0), 0, line=False)
        arched_door(s, B + 3, 24, 9, 12, "dzlime", "dzwood")
        for side, a in ((LEFT, 6), (LEFT, 38), (RIGHT, 8), (RIGHT, 18), (RIGHT, 28), (RIGHT, 38)):
            window(s, side, a - 1, B + 1, 3, 4, 8, "dzsun", 0, deep=.3)
        for side in (LEFT, RIGHT):
            plank(s, side, A - 1, B + 1, 12.4, B - A + 2, 1, 1.2, "dzlime", 0 if side == LEFT else -1)
    else:
        s.box(14, B + 1, 0, 20, .5, 11, "dzink", lit=-2, line=False)
        for x in (15, 21.4, 27.8):
            s.box(x, B + 1.4, 0, 5.2, .2, 10, "amber", lit=-1, line=False)
        for k in range(5):
            s.box(12 + k * 5, B + 1, 12, 4.6, 6, .8, "dzblue", lit=1, line=False)
        for x in (12.4, 35):
            s.box(x, B + 6, 0, .9, .9, 12, "dzwood", lit=1, line=False)
        row(s, 3, (8, 3, 8), B - 40, B - 30, B + 1, glow, 71, (LEFT,), arch=False)
        row(s, 3, (8, 3, 8), A, B, B + 1, glow, 73, (RIGHT,), arch=False)


for i, (style, (wall, lit, tex, floor, light)) in enumerate(SQUARES.items()):
    lo, hi = A, B
    far = hi + STREET
    for k, (state, look) in enumerate(looks(light).items()):
        seed = i * 50 + k * 17 + 500
        s = Sprite(f"{style}-{state}", (3, 3)).box(lo, lo, 0, hi - lo, hi - lo, FLOOR, wall, tex, lit, line=False)
        floor(s, state, look, seed, lo, hi)
        keep(s)
        s = Sprite(f"{style}-over-x-{state}", (4, 3)).box(hi, lo + 4, 0, far - hi, hi - lo - 8, FLOOR, wall, tex, lit, line=False)  # the bridge, set back a little
        floor(s, state, look, seed, hi, hi - 4, far)
        keep(s), keep(s.turned(f"{style}-over-y-{state}"))
    s = Sprite(f"{style}-base", (3, 3))
    square_base(style, s, wall, lit, tex, light)
    keep(s)
    trim = "dzsand" if style in ("dzkasbah", "dzarcade", "dzrose") else "dzlime"
    s = Sprite(f"{style}-roof", (3, 3)).box(lo - 1, lo - 1, 0, hi - lo + 2, hi - lo + 2, 2, trim, lit=-1).box(lo + 1.4, lo + 1.4, 2, hi - lo - 2.8, hi - lo - 2.8, .1, "dzsand", adobe(11), -2, line=False)
    square_roof(style, s)
    keep(s)
    # Under the bridge: beams, and the foot of an arch against each house.
    s = Sprite(f"{style}-over-x-under", (4, 3)).box(hi, lo + 3, 0, far - hi, hi - lo - 6, 2, "dzsand" if wall != "dzsand" else "dzclay", ashlar(12), -1, line=False)
    for x, w in ((hi, 8), (hi + 8, 5), (hi + 13, 3)):
        for u in (x, far - (x - hi) - w):
            s.box(u, hi - 5, -(16 - (x - hi)) / 3, w, 2, (16 - (x - hi)) / 3, wall, tex, lit, line=False)
    keep(s), keep(s.turned(f"{style}-over-y-under"))
    s = Sprite(f"{style}-over-x-roof", (4, 3)).box(hi - 1, lo + 3, 0, far - hi + 2, hi - lo - 6, 2, trim, lit=-1).box(hi, lo + 5, 2, far - hi, hi - lo - 10, .1, "dzsand", adobe(13), -2, line=False)
    merlons(s, hi + 1, lo + 3, far - 1, hi - 3, 2, wall, 7, 2.6, 3)
    for x, ramp in ((hi + 16, "dzred"), (hi + 36, "dztile"), (hi + 54, "dzsun")):
        s.box(x, lo + 14, 4.4, 9, 12, .6, ramp, lambda f, x, y, z: -1 * (np.floor(x) % 3 == 0), 0, line=False)
        for u in (x, x + 8.4):
            s.box(u, lo + 25.4, 2, .6, .6, 3, "dzwood", lit=1, line=False)
    keep(s), keep(s.turned(f"{style}-over-y-roof"))


# ---------- round and faceted towers ----------

def ring(n, r, turn=0, cx=24, cy=24):
    return [(cx + r * np.cos(t), cy + r * np.sin(t)) for t in (np.arange(n) / n * 2 * np.pi + np.radians(turn))]


def rounded(lo, hi, r):
    return [(cx + r * np.cos(t), cy + r * np.sin(t)) for k, (cx, cy) in enumerate(((hi - r, hi - r), (lo + r, hi - r), (lo + r, lo + r), (hi - r, lo + r)))
            for t in np.radians(np.linspace(k * 90, k * 90 + 90, 9))]


def panes(cut, look, seed, up, holes=False):
    """Pointed windows round a tower. With `holes`, rows of small dark holes for pigeons under them."""
    w, gap, h = cut

    def skin(wall, a0, length, z):
        n = max(1, int((length - 1 + gap) // (w + gap)))
        a = a0 - (length - n * (w + gap) + gap) / 2
        cell = np.floor(a / (w + gap))
        q = a % (w + gap)
        picks = [look(float(noise(int(c), wall, seed))) for c in cell]
        mask = (a >= 0) & (cell < n) & (q < w) & (z > up) & (z < up + h) & ~((z > up + h - 1.4) & ((q < 1.2) | (q > w - 1.2)))
        ramps, steps = np.array([NAMES.index(p[0]) for p in picks], int), np.array([p[1] for p in picks], int)
        if holes:
            hole = (np.floor(z) % 4 == 1) & (np.floor(a0) % 4 < 1.4) & ~mask & ((z < up - 1) | (z > up + h + 1))
            mask, ramps, steps = mask | hole, np.where(hole, NAMES.index("dzwood"), ramps), np.where(hole, -1, steps)
        return mask, ramps, steps
    return skin


TOWERS = {  # outline on a floor `o` outside the wall, curved or not, wall and its steps, windows, light, ledge and its ramp, roof
    "dzdome": (lambda o: ring(8, 21.5 + o, 22.5), False, "dzlime", 0, (4.4, 3, 8), "amber", 1.2, "dztile", "dome"),
    "dzbadgir": (lambda o: rounded(5 - o, 43 + o, 4), True, "dzclay", 0, (3, 5, 7), "amber", 0, "dzsand", "badgir"),
    "dzminar": (lambda o: ring(64, 19 + o), True, "dzsand", 0, (4, 4.4, 8), "amber", 2.8, "dzlime", "onion"),
    "dzpigeon": (lambda o: ring(64, 20.5 + o), True, "dzrose", 1, (3, 8, 6), "dzsun", 1.4, "dzlime", "turrets"),
    "dzriad": (lambda o: rounded(5 - o, 43 + o, 15), True, "dzlime", 0, (6, 4, 7), "amber", 2.4, "dzrose", "court"),
}


def tower_roof(kind, s, shape):
    if kind == "dome":
        s.tube(24, 24, 2, 15, 6, "dzlime", lambda f, x, y, z: -3 * ((np.floor(x - y) % 7 < 2) & (z > 3.6) & (z < 7)), 0).tube(24, 24, 8, 16, 1.4, "dztile", lit=-1)
        dome(s, 24, 24, 9.4, 14.6, "dztile", 15)
        for x, y in ((24, 43), (43, 24)):
            dome(s, x - 1.6 if x > y else x, y - 1.6 if y > x else y, 2, 3, "dztile", 3.4, ribs=False, finial=False)
    elif kind == "badgir":
        merlons(s, 6, 6, 42, 42, 2, "dzclay", 6.6, 2.8, 3.4)
        windtower(s, 10, 10, 2, 15, 28, "dzlime")
        windtower(s, 28, 12, 2, 9, 17, "dzsand")
        dome(s, 16, 34, 2, 7, "dzsand", 6, ribs=False, finial=False)
        jar(s, 34, 34, 2)
    elif kind == "onion":
        s.tube(24, 24, 2, 11, 10, "dzlime", lambda f, x, y, z: -4 * ((np.floor(x - y) % 6 < 2) & (z > 4) & (z < 10)), 0).tube(24, 24, 12, 13.4, 1.6, "dzsand", lit=0)
        s.tube(24, 24, 13.6, 8, 3, "dzlime", lit=0)
        s.ball(24, 24, 21, 10.4, "dzbrass", lit=0, rz=8, tex=lambda f, x, y, z: -1 * (np.floor(np.arctan2(y - 24, x - 24) * 8 / np.pi) % 3 == 0))
        s.ball(24, 24, 28, 4.4, "dzbrass", lit=1, rz=4).ball(24, 24, 32.6, 1.6, "dzbrass", lit=1).box(23.6, 23.6, 34, .8, .8, 6, "dzbrass", lit=1, line=False)
        for x, y in ring(8, 17.4, 22.5):
            s.box(x - .9, y - .9, 2, 1.8, 1.8, 5, "dzlime", lit=1, line=False).ball(x, y, 7, 1.4, "dztile", lit=1)
    elif kind == "turrets":
        for x, y in ring(10, 18, 9):
            s.tube(x, y, 2, 2.6, 5, "dzlime", lit=0).ball(x, y, 7, 2.6, "dzlime", lit=0, rz=2.4)
        s.tube(24, 24, 2, 11, 7, "dzrose", lambda f, x, y, z: -3 * ((np.floor(x - y) % 5 < 1.6) & (np.floor(z) % 3 == 1)), 1)
        for x, y in ring(6, 8, 30):
            s.tube(x, y, 9, 1.9, 4, "dzlime", lit=0).ball(x, y, 13, 1.9, "dzlime", lit=0, rz=1.8)
        dome(s, 24, 24, 9, 6, "dzlime", 7, ribs=False)
    else:  # a garden round a pool, under an awning
        s.prism(shape(-3), 2, 1.2, "dzsand", -1)
        s.box(15, 15, 3.2, 18, 18, 1.4, "dzlime", lit=0).box(17, 17, 4.6, 14, 14, .2, "dztile", lambda f, x, y, z: 1 * (np.floor(x + y) % 6 == 0), 1, line=False)
        for x, y in ((10, 10), (38, 12), (11, 37)):
            s.box(x - .7, y - .7, 3, 1.4, 1.4, 12, "dzwood", lit=1, line=False)
            for dx, dy, z in ((-4, 0, 13), (4, 0, 13), (0, -4, 14), (0, 4, 13), (-2.6, -2.6, 15), (2.6, 2.6, 14)):
                s.ball(x + dx / 1.3, y + dy / 1.3, z, 2.8, "dzleaf", lit=0, rz=1.2)
            s.ball(x, y, 16, 2.4, "dzleaf", lit=1, rz=1.6)
        for x in (34, 41):
            for y in (30, 39):
                s.box(x, y, 3, .8, .8, 9, "dzwood", lit=1, line=False)
        for i in range(5):
            s.box(33.4 + i * 1.8, 29.4, 12, 1.8, 11, .8, "dzred" if i % 2 == 0 else "dzlime", lit=0, line=False)
        for x, y in ((24, 37), (37, 22), (20, 8)):
            pot(s, x, y, 3)


for i, (style, (shape, smooth, wall, lit, cut, light, ledge, trim, roof)) in enumerate(TOWERS.items()):
    for j, (state, look) in enumerate(looks(light).items()):
        holes = style == "dzpigeon"
        s = Sprite(f"{style}-{state}-0", (3, 3)).prism(shape(0), 0, FLOOR, wall, lit, panes(cut, look, i * 90 + j * 17 + 900, (FLOOR - cut[2]) / 2 + .4, holes), smooth, line=False)
        if ledge:
            s.prism(shape(ledge), 0, 1.6, trim, -1 if trim != "dzlime" else 0, smooth=smooth, line=False)
        keep(s)
    s = Sprite(f"{style}-roof-0", (3, 3)).prism(shape(1), 0, 2, trim, -1, smooth=smooth).prism(shape(-1.5), 2, .1, "dzsand", -2, line=False)
    tower_roof(roof, s, shape)
    keep(s)
    out = shape(1.5)
    inside = lambda y: all((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (24 - p[0]) >= 0 for p, q in zip(out, out[1:] + out[:1]))
    wall_at = next(y for y in np.arange(48, 0, -.25) if inside(y))  # where the front door goes
    s = Sprite(f"{style}-base", (3, 3)).prism(out, 0, 14, wall, lit - 1, panes((7, 5, 10), looks(light)["on"], 960 + i, 1.4), smooth)
    s.box(17, wall_at - 5, 0, 14, 6, 13, "dzsand", ashlar(14), 0)
    arched_door(s, wall_at + 1, 24, 9, 11, "dzlime", "dzwood")
    keep(s)


# ---------- the small buildings, for the map and for empty blocks ----------

LOW = {"dzsand": -1, "dzclay": -1, "dzlime": -1, "dzrose": 0}


def house(s, x, y, w, d, h, wall, seed, light=200, door=False):
    """A plain house with a flat roof, a low parapet, and small windows. `light` in 1000 of those are lit at night: those are indigo."""
    s.box(x, y, 0, w, d, h, wall, adobe(seed), LOW[wall], line=False)
    for side, long, at in ((LEFT, w, y + d), (RIGHT, d, x + w)):
        start = x if side == LEFT else y
        for i in range(int((long - 3) // 7)):
            for z in (3, 11):
                if z + 6 > h or door and side == LEFT and abs(i * 7 + 3 - w / 2) < 5:
                    continue
                lit = noise(i, z, seed, side) * 1000 < light
                k = -2 if side == LEFT else -1
                plank(s, side, start + 2.6 + i * 7, at, z, 2, .25, 3.6, "dzink" if lit else "dzwood", k if lit else k - 1)
    s.box(x - .4, y - .4, h, w + .8, d + .8, 1.2, wall, lit=LOW[wall] + 1)
    s.box(x + 1.2, y + 1.2, h + 1.2, w - 2.4, d - 2.4, .1, "dzsand", lit=-2, line=False)
    for k in range(int(w // 5)):
        s.box(x + 2 + k * 5, y + d, h - 2.4, 1.2, 1.4, 1.2, "dzwood", lit=0, line=False)
    if door:
        s.box(x + w / 2 - 2, y + d, 0, 4, .3, 6, "dzwood", lit=-1, line=False).box(x + w / 2 - 1, y + d, 6, 2, .3, 1, "dzwood", lit=-1, line=False)


def stall(s, x, y, ramp, stripe, goods):
    for u in (x, x + 13):
        for v in (y, y + 9):
            s.box(u, v, 0, .8, .8, 10 if v == y else 8, "dzwood", lit=1, line=False)
    for k in range(4):
        for i in range(7):
            s.box(x - .4 + i * 2.1, y - .4 + k * 2.7, 10 - k * .7, 2.1, 2.8, .7, ramp if i % 2 == 0 else stripe, lit=0 - (k > 2), line=False)
    s.box(x + 1, y + 7, 0, 12, 3, 4, "dzwood", lit=0)
    for i, (g, step) in enumerate(goods):
        s.ball(x + 2.6 + i * 2.9, y + 8.4, 4, 1.5, g, lit=step, rz=1.4)


def camel(s, x, y, ramp="dzsand", pack=None):
    """One that's lying down, built of blocks."""
    s.box(x, y, 0, 7, 4, 3.4, ramp, lit=0).ball(x + 3, y + 2, 3.6, 2.2, ramp, lit=0, rz=1.8)
    s.box(x + 6.4, y + 1.2, 2.4, 1.6, 1.6, 5, ramp, lit=0, line=False).box(x + 6.4, y + 1.2, 6.6, 3.4, 1.6, 1.8, ramp, lit=1)
    if pack:
        s.box(x + 1.4, y - .4, 3.4, 3.4, 4.8, 1.2, pack, lit=0, line=False)


# A market: stalls with striped awnings, sacks of spice and pots.
s = Sprite("dz-low-souk", (3, 3))
house(s, 0, 0, 40, 9, 12, "dzclay", 21, 260)
stall(s, 2, 13, "dzred", "dzlime", (("dzsun", 1), ("dzred", 1), ("dzleaf", 1), ("dzsun", 0)))
stall(s, 23, 13, "dztile", "dzlime", (("dzrose", 1), ("dzlime", 0), ("dzsun", 1), ("dzblue", 1)))
stall(s, 3, 28, "dzsun", "dzrose", (("dzlime", 0), ("dzsun", 1), ("dzred", 0), ("dzleaf", 0)))
stall(s, 24, 29, "dzblue", "dzlime", (("dzsun", 1), ("dzleaf", 1), ("dzsun", 0), ("dzred", 1)))
for x, y in ((19, 32), (20, 37), (37, 25)):
    jar(s, x, y, 0)
keep(s)
# A house round its own court, with a pool and a palm in it.
s = Sprite("dz-low-riad", (3, 3))
house(s, 0, 0, 40, 9, 15, "dzlime", 22, 180)
house(s, 0, 9, 9, 22, 13, "dzlime", 23, 180)
house(s, 31, 9, 9, 22, 13, "dzlime", 24, 180)
house(s, 0, 31, 40, 9, 10, "dzlime", 25, 180, door=True)
s.box(14, 14, 0, 12, 12, 1.4, "dzrose", lit=0).box(16, 16, 1.4, 8, 8, .2, "dztile", lit=1, line=False)
s.box(27, 27, 0, 1.4, 1.4, 16, "dzwood", lit=1, line=False)
for dx, dy, z in ((-4, 0, 16), (4, 0, 16), (0, -4, 17), (0, 4, 16), (-3, -3, 18), (3, 3, 17)):
    s.ball(27.7 + dx, 27.7 + dy, z, 3.4, "dzleaf", lit=0, rz=1.3)
s.ball(27.7, 27.7, 19, 2.8, "dzleaf", lit=1, rz=1.6)
keep(s)
# Four small houses, huddled: two with domes, one with a ladder to its roof.
s = Sprite("dz-low-houses", (3, 3))
house(s, 1, 1, 17, 16, 11, "dzclay", 26, 220, door=True)
house(s, 22, 0, 17, 17, 16, "dzsand", 27, 220)
house(s, 0, 22, 16, 16, 9, "dzlime", 28, 220, door=True)
house(s, 23, 23, 16, 15, 12, "dzrose", 29, 220, door=True)
dome(s, 9.5, 9, 12, 6, "dzlime", 5, ribs=False, finial=False)
dome(s, 30.5, 8, 17, 6.4, "dztile", 6)
for k in range(5):
    s.box(17.2, 26 + .2 * k, k * 2.2, 1.4, 4, .6, "dzwood", lit=1, line=False)
jar(s, 20, 36, 0), pot(s, 19, 6, 0)
keep(s)
# A walled yard where caravans put up for the night.
s = Sprite("dz-low-caravan", (3, 3))
house(s, 0, 0, 40, 10, 13, "dzsand", 30, 160)
house(s, 0, 10, 8, 30, 9, "dzsand", 31, 100)
for x, w in ((8, 9), (29, 11)):
    s.box(x, 36, 0, w, 4, 9, "dzsand", ashlar(32), -1).box(x - .3, 35.6, 9, w + .6, 4.8, 1, "dzsand", lit=0)
s.box(17, 36, 9, 12, 4, 3, "dzsand", ashlar(33), -1)
camel(s, 12, 14, "dzsand", "dzred"), camel(s, 24, 19, "dzclay", "dztile"), camel(s, 14, 26, "dzsand")
for x, y in ((35, 15), (36, 21)):
    jar(s, x, y, 0, 2.4)
s.box(30, 28, 0, 7, 5, 4, "dzwood", lit=0).box(31, 29, 4, 5, 3, 2.4, "dzsun", lit=0)
keep(s)
# The baths: a long hall under rows of little domes, and a chimney.
s = Sprite("dz-low-hammam", (3, 3))
house(s, 0, 4, 34, 32, 9, "dzrose", 34, 140, door=True)
for x in (7, 18, 28):
    for y in (11, 28):
        dome(s, x, y, 10.2, 5.4, "dzlime" if (x + y) % 2 else "dztile", 5, ribs=False, finial=False)
dome(s, 18, 20, 10.2, 8, "dztile", 8)
s.tube(37, 8, 0, 2.6, 24, "dzclay", adobe(35), 0).tube(37, 8, 24, 3.2, 1.6, "dzsand", lit=0)
jar(s, 37, 32, 0), jar(s, 37, 38, 0, 1.6)
keep(s)
# A tall old house with its wind catcher, and a low one beside it.
s = Sprite("dz-low-tower", (3, 3))
house(s, 0, 0, 20, 22, 22, "dzclay", 36, 220, door=True)
windtower(s, 4, 4, 23.2, 10, 18, "dzlime", "dzwood")
house(s, 22, 14, 17, 24, 12, "dzsand", 37, 220, door=True)
for i in range(7):
    s.box(22.4 + i * 2.3, 16, 17, 2.3, 14, .6, "dzred" if i % 2 == 0 else "dzlime", lit=0, line=False)
for x in (22.6, 37.4):
    s.box(x, 29, 13, .8, .8, 4, "dzwood", lit=1, line=False)
keep(s)


# ---------- the fort that holds the data center ----------

def fort_towers(s, z0, high, r=2.6):
    for x, y in ((A - .4, B + .4), (B + .4, A - .4), (B + .6, B + .6), (A - .4, A - .4)):
        s.tube(x, y, z0, r, high, "dzclay", adobe(42), 0).tube(x, y, z0 + high, r + .5, 1.2, "dzsand", lit=0)


for hot in (False, True):
    band = "dzred" if hot else "dztile"
    s = Sprite(f"dzdc{'-hot' if hot else ''}", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 4, "dzsand", ashlar(40), -1)
    s.box(A, A, 4, B - A, B - A, 26, "dzclay", adobe(43), 0, line=False)
    arched_door(s, B, 12, 9, 14, "dzsand", "dzwood", RIGHT)
    for side in (LEFT, RIGHT):
        plank(s, side, A, B, 26.4, B - A, .8, 1.8, band, 1 if side == LEFT else 2)
        for k in range(10):
            plank(s, side, A + 1 + k * 4.2, B, 28.4, 2, .9, 1.6, "dzsand", 0 if side == LEFT else -1)
    fort_towers(s, 0, 33)
    keep(s)
for i, (kind, ramp) in enumerate((("cpu", "dztile"), ("gpu", "plum"), ("ram", "dzblue"), ("disk", "dzsun"))):
    for hot in (False, True):
        for level in range(7):
            s = Sprite(f"dzdc-{kind}-{'hot-' if hot else ''}{level}", (3, 3), outline=False)
            s.box(5.5 + i * 9.7, B, 6.5, 8, .3, 19, "dzwood", lit=-3, line=False).box(B, 38.6 - i * 6, 6.5, .3, 5, 19, "dzwood", lit=-2, line=False)
            for row_ in range(6):
                on = row_ < level
                r, k = ("red" if hot else ramp) if on else "dzwood", 1 if on else -2
                s.box(6.3 + i * 9.7, B + .3, 7.5 + row_ * 3, 6.4, .2, 2, r, lit=k, line=False).box(B + .3, 39.2 - i * 6, 7.5 + row_ * 3, .2, 3.8, 2, r, lit=k + 1, line=False)
            keep(s)
for lit_ in range(5):  # storeys added while chats run things
    for failed in (0, 1):
        s = Sprite(f"dzdc-up-{lit_}-{failed}", (3, 3)).box(A, A, 0, B - A, B - A, 14, "dzclay", adobe(44), 0, line=False)
        for i in range(4):
            on = i < lit_
            for side, a, at in ((LEFT, 7 + i * 9.7, B), (RIGHT, 38.6 - i * 6, B)):
                window(s, side, a, at, 3, 5, 8, "dztile" if on else "dzwood", 1 if on else -2, deep=.3)
        for side in (LEFT, RIGHT):
            plank(s, side, A, B, 12, B - A, .8, 1.6, "dzred" if failed else "dztile", 1 if side == LEFT else 2)
        keep(s)
for turn in (0, 1):  # wind catchers at the corners, with vanes that swing, and a tank of water
    s = Sprite(f"dzdc-roof-{turn}", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 2, "dzsand", ashlar(45), -1).box(A + 1, A + 1, 2, B - A - 2, B - A - 2, .1, "dzsand", adobe(46), -2, line=False)
    merlons(s, A - 1, A - 1, B + 1, B + 1, 2, "dzclay", 6.6, 2.8, 3.4)
    s.tube(24, 24, 2, 8, 6, "dzlime", ashlar(47), 0).tube(24, 24, 8, 6.6, .2, "dztile", lambda f, x, y, z, t=turn: 1 * (np.floor(x + y + t * 2) % 5 == 0), 1)
    for x, y in ((7, 7), (31, 7), (7, 31), (31, 31)):
        windtower(s, x, y, 2, 10, 16, "dzlime")
        s.box(x + 4.6, y + 4.6, 19.4, .8, .8, 4, "dzwood", lit=1, line=False)
        if turn == 0:
            s.box(x + 5.4, y + 4.8, 21.6, 5, .5, 2, "dzred", lit=1, line=False)
        else:
            s.box(x + 5.4, y + 4.8, 21, 4, .5, 2, "dzred", lit=1, line=False).box(x + 9.4, y + 4.8, 21.8, 2, .5, 1.6, "dzred", lit=0, line=False)
    keep(s)


# ---------- on the ground ----------

def tile(name, ramp, tex, lit=-1):
    keep(Sprite(name, outline=False).box(0, 0, -1, 16, 16, 1, ramp, tex, lit, line=False))


def grit(seed, dark=.92, light=.95):
    def tex(f, x, y, z):
        n = noise(np.floor(x), np.floor(y), seed)
        return 1 * (n > light) - 1 * (noise(np.floor(x), np.floor(y), seed + 1) > dark)
    return tex


def lane(across):
    """Packed earth, with two ruts of wheels along it."""
    def tex(f, x, y, z):
        a = y if across == "x" else x
        rut = (np.abs(a - 4.5) < 1) | (np.abs(a - 11.5) < 1)
        return grit(51)(f, x, y, z) - 1 * (rut & (noise(np.floor(x / 2), np.floor(y / 2), 52) > .25))
    return tex


tile("dz-lane", "dzsand", grit(50), -2)
tile("dz-track", "dzsand", grit(58), -2)  # where lanes cross
tile("dz-lane-x", "dzsand", lane("x"), -2)
tile("dz-lane-y", "dzsand", lane("y"), -2)
# Flagstones, of which a few are a different stone.
tile("dz-pave", "dzsand", lambda f, x, y, z: np.where((np.floor(y) % 8 == 0) | (np.floor(x + (np.floor(y / 8) % 2) * 4) % 8 == 0), -1,
                                                        1 * (noise(np.floor((x + (np.floor(y / 8) % 2) * 4) / 8), np.floor(y / 8), 53) > .72)), -1)
tile("dz-court", "dzclay", grit(54, .86, .9), 0)
tile("dz-sand", "dzsand", lambda f, x, y, z: 1 * (noise(np.floor((x + y) / 3), np.floor(y), 55) > .86) - 1 * (noise(np.floor(x), np.floor(y), 56) > .95), -1)
tile("dz-water", "dztile", lambda f, x, y, z: 1 * (noise(np.floor(x / 4), np.floor(y), 57) > .86), -1)


class Bank:
    """The sides of a tiled pool along one tile of its water, like city.py's."""

    def __init__(self, dry):
        self.name, self.foot, self.dry = f"dz-bank-{dry}", (1, 1), dry

    def draw(self):
        from PIL import Image
        a = np.zeros((16, 32, 4), np.uint8)
        for row_ in range(16):
            for col in range(32):
                x, y = row_ + .5 + (col - 15.5) / 2, row_ + .5 - (col - 15.5) / 2
                if not (0 < x < 16 and 0 < y < 16):
                    continue
                for down in range(1, 6):  # along the line of sight, to the water
                    u, v = x - down, y - down
                    if self.dry & {(False, False): 0, (True, False): 1, (False, True): 2, (True, True): 4}[u < 0, v < 0]:
                        ink = PAL["dzlime"][4] if down == 1 else PAL["dzblue"][3 if (col // 3 + down) % 2 else 2] if down < 4 else PAL["dzsand"][1]
                        a[row_, col] = (*ink, 255)
                        break
        ys, xs = np.nonzero(a[..., 3])
        return Image.fromarray(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]), (int(16 - xs.min()), int(-ys.min()))


for dry in range(1, 8):
    keep(Bank(dry))

# A fountain: an eight-sided basin with water falling from a smaller one.
s = Sprite("dz-fountain", (2, 2))
s.prism(ring(8, 14.4, 22.5, 16, 16), 0, 3.4, "dzlime", -1).prism(ring(8, 12, 22.5, 16, 16), 3.4, .1, "dztile", 0, line=False)
s.tube(16, 16, 3.4, 2, 6, "dzlime", lit=0).tube(16, 16, 9.4, 5.6, 1.8, "dzlime", lit=0).tube(16, 16, 11.2, 4.4, .1, "dztile", lit=1).tube(16, 16, 11.2, .9, 4, "dzlime", lit=0)
for x, y in ((16, 17), (18.5, 16), (16, 13.5), (13.5, 16)):
    s.dot(x, y, 16, "dztile", 5)
for x, y in ((21.6, 16), (16, 21.6), (10.4, 16), (16, 10.4)):
    s.box(x, y, 3.6, .5, .5, 6, "dztile", lit=2, line=False)
keep(s)

# A square with a market on it.
s = Sprite("dz-bazaar", (3, 3))
stall(s, 1, 2, "dzred", "dzlime", (("dzsun", 1), ("dzred", 1), ("dzleaf", 1), ("dzsun", 0)))
stall(s, 22, 2, "dzsun", "dzblue", (("dzrose", 1), ("dzlime", 0), ("dzsun", 1), ("dzred", 1)))
stall(s, 1, 23, "dztile", "dzlime", (("dzlime", 0), ("dzsun", 1), ("dzred", 0), ("dzleaf", 0)))
for i, ramp in enumerate(("dzred", "dzblue", "dzsun", "dztile")):  # carpets laid out
    s.box(22 + (i % 2) * 8, 24 + (i // 2) * 8, 0, 6.4, 6.4, .6, ramp, lambda f, x, y, z: 1 * ((np.floor(x) % 3 == 0) | (np.floor(y) % 3 == 0)), 0, line=False)
jar(s, 19, 34, 0), jar(s, 38, 40, 0, 1.6), jar(s, 19, 16, 0, 1.6)
keep(s)

# Where camels and cars stand: a rail to tie them to, a trough, and straw.
s = Sprite("dz-stable", (3, 3), outline=False)
for k in range(0, 72, 12):
    s.box(k + 2, 35.4, 0, .9, .9, 6, "dzwood", lit=1, line=False).box(k + 2, 35.6, 5, 12, .5, .6, "dzwood", lit=0, line=False)
    s.box(k + 4, 33, 0, 8, 2, 2, "dzclay", lit=0, line=False).box(k + 4.6, 33.3, 2, 6.8, 1.4, .2, "dztile", lit=0, line=False)
keep(s)

both(Sprite("dz-bench").box(3, 6, 1, 10, 4, 2, "dzlime", lit=0).box(3, 6, 3, 10, 1.2, 3, "dzlime", lit=0).box(3.6, 7.2, 3, 4, 2.6, .8, "dzred", lit=0, line=False).box(8.4, 7.2, 3, 4, 2.6, .8, "dztile", lit=0, line=False))
lantern = Sprite("dz-lantern").box(7.5, 7.5, 0, 1, 1, 13, "dzwood", lit=0).box(8, 7.5, 12, 3.4, 1, 1, "dzwood", lit=1, line=False)
keep(lantern.box(9.6, 6.8, 8.4, 2.4, 2.4, 3, "amber", lit=1).box(9.3, 6.5, 11.4, 3, 3, .8, "dzbrass", lit=0, line=False).box(9.9, 7.1, 7.6, 1.8, 1.8, .8, "dzbrass", lit=0, line=False))

shade = Sprite("dz-shade-x", (2, 1))
for x in (1, 24):
    for y in (.4, 5):
        shade.box(x, y, 0, 1, 1, 12, "dzwood", lit=1, line=False)
shade.box(2, .6, 0, 22, 1.4, 7, "dzsand", ashlar(60), 0).box(4, 2.2, 0, 14, 2, 3, "dzwood", lit=0)
for i in range(9):
    shade.box(i * 2.9, 0, 12, 2.9, 6, 1, "dzred" if i % 2 == 0 else "dzlime", lit=0, line=False)
shade.box(28, 2, 0, 1, 1, 14, "dzwood", lit=1).box(26.6, 2, 12, 4, 1, 3.6, "dztile", lit=1)
keep(shade), keep(shade.turned("dz-shade-y"))
spot = lambda f, x, y, z: np.where((x < 1.4) | (x > 30.6) | (y < 1.4) | (y > 12.6), 1, grit(61)(f, x, y, z))
keep(Sprite("dz-bay-x", (2, 1), outline=False).box(0, 1, -1, 32, 14, 1, "dzsand", spot, -2, line=False))
keep(Sprite("dz-bay-y", (1, 2), outline=False).box(1, 0, -1, 14, 32, 1, "dzsand", lambda f, x, y, z: spot(f, y, x, z), -2, line=False))


# ---------- what drives ----------

def heading(name, draw):
    for away, (a, c) in ((False, ("dr", "dl")), (True, ("ul", "ur"))):
        s = draw(Sprite(f"{name}-{a}"), away)
        keep(s), keep(s.turned(f"{name}-{c}"))


def jeep(ramp, lit=0):
    """A high four-by-four with what it needs on its roof, dusty below."""
    def draw(s, away):
        x = lambda u, w: 16 - u - w if away else u  # drawn heading for larger x
        s.box(1, 4.5, 2, 14, 7, 3.2, ramp, lambda f, a, b, z: -1 * (z < 3.4), lit)
        s.box(x(2, 8), 5, 5.2, 8, 6, 3.2, "dzink", lit=0).box(x(2, 8), 5, 8.2, 8, 6, .8, ramp, lit=lit)
        s.box(x(2.6, 6), 5.6, 9, 6.4, 4.8, .5, "dzwood", lit=1, line=False).box(x(3, 3), 6, 9.5, 3, 3, 1.6, "dzsand", lit=0).box(x(6.6, 2), 6.6, 9.5, 2, 2.4, 1.2, "dzred", lit=0, line=False)
        for u in (3.6, 12.4):
            s.ball(x(u, 0), 11.4, 2, 2.1, "dzwood", ry=.8, lit=-2)
            s.ball(x(u, 0), 11.6, 2, .9, "dzsand", ry=.8, line=False)
        s.ball(x(.6, 0), 8, 5, 2, "dzwood", ry=2, rz=2, lit=-2)
        lamp = ("red", 3) if away else ("amber", 5)
        s.dot(15.2, 10, 3.8, *lamp).dot(15.2, 6, 3.8, *lamp)
        return s
    return draw


def cart(s, away):
    """A donkey's cart, heaped."""
    x = lambda u, w: 16 - u - w if away else u
    s.box(x(1, 8), 5, 3, 8, 6, 1.4, "dzwood", lit=1)
    for u, w, v, d, z, ramp in ((1.6, 3, 5.4, 3, 4.4, "dzsun"), (4.8, 3.4, 5.4, 5, 4.4, "dzsand"), (1.6, 3, 8.6, 2, 4.4, "dzleaf"), (3, 3, 6, 3, 6.6, "dzred")):
        s.box(x(u, w), v, z, w, d, 2.2, ramp, lit=0)
    s.ball(x(4, 0), 11.4, 2.4, 2.4, "dzwood", ry=.7, lit=0).ball(x(4, 0), 11.8, 2.4, .8, "dzbrass", ry=.6, line=False)
    s.box(x(9, 3), 6, 3.4, 3, .5, .5, "dzwood", lit=0, line=False)
    for u in (10.4, 13.2):
        s.box(x(u, 1), 7, 1, 1, 1, 3, "dzsand", lit=-2, line=False).box(x(u, 1), 9, 1, 1, 1, 3, "dzsand", lit=-2, line=False)
    s.box(x(10, 4.6), 6.6, 4, 4.6, 3, 2.6, "dzlime", lit=-2)
    s.box(x(13.4, 1.4), 7.2, 6, 1.4, 1.8, 2.6, "dzlime", lit=-2).box(x(13.8, 2.6), 7.2, 7.8, 2.6, 1.8, 1.4, "dzlime", lit=-1)
    for v in (7.2, 8.6):
        s.box(x(13.6, .6), v, 9.2, .6, .5, 2, "dzlime", lit=-2, line=False)
    return s


def bus(s, away):
    """An old bus, cream and turquoise, with everyone's luggage on top."""
    s.foot = (2, 1)
    x = lambda u, w: 28 - u - w if away else u
    s.box(0, 4, 2, 28, 8, 4.6, "dztile", lit=1).box(0, 4, 6.6, 28, 8, 5.4, "dzlime", lit=0).box(1, 4.6, 12, 26, 6.8, .8, "dzlime", lit=1)
    s.box(1.5, 12, 7, 25, .1, 3.8, "dzink", lambda f, a, b, z: 4 * (np.floor(a) % 5 == 0), 0, line=False)
    s.box(3, 5, 12.8, 20, 6, .5, "dzwood", lit=0, line=False)
    for u, w, h, ramp in ((3.6, 5, 2.6, "dzred"), (9.4, 4, 3.6, "dzsand"), (14, 5, 2.2, "dzblue"), (19.4, 3, 3, "dzsun")):
        s.box(u, 5.6, 13.3, w, 4.4, h, ramp, lit=0)
    for u in (5, 22):
        s.ball(u, 11.8, 2, 2, "dzwood", ry=.7, lit=-2)
        s.ball(u, 12.1, 2, .9, "dzlime", ry=.6, line=False)
    if away:
        return s.box(28, 5.5, 7.5, .1, 5, 3, "dzink", lit=1, line=False).dot(28.2, 10.6, 3.6, "red", 3).dot(28.2, 5, 3.6, "red", 3)
    return s.box(28, 5, 6.6, .1, 6, 4, "glass", lit=-1, line=False).dot(28.2, 10.6, 3.2, "amber", 5).dot(28.2, 5, 3.2, "amber", 5)


def trot(ramp, rug, robe, wrap):
    """A camel with its rider, going at a trot: the city's quick traffic."""
    def draw(s, away):
        x = lambda u, w: 16 - u - w if away else u
        for u, v in ((3.4, 6), (5, 9), (10, 6), (11.6, 9)):
            s.box(x(u, 1), v, 0, 1, 1, 5.4, ramp, lit=-1, line=False)
        s.box(x(2.6, 10), 6, 5, 10, 4, 3.2, ramp, lit=0).ball(x(7, 0), 8, 8, 2.6, ramp, lit=0, rz=2.2)
        s.box(x(11.6, 2), 7, 7, 2, 2, 5.4, ramp, lit=0, line=False).box(x(12, 4), 7, 11.4, 4, 2, 2, ramp, lit=1)
        s.box(x(1.4, 1.4), 7.6, 4, 1.4, .8, 3.4, ramp, lit=-2, line=False)
        s.box(x(4.6, 5), 5.4, 7.4, 5, 5.2, 1.4, rug, lit=0, line=False)
        s.box(x(5.8, 2.6), 6.8, 9, 2.6, 2.4, 4.4, robe, lit=1).ball(x(7.1, 0), 8, 15, 1.5, "skin1").ball(x(6.8, 0), 7.7, 15.9, 1.6, wrap, lit=1)
        return s
    return draw


heading("dz-jeep-sand", jeep("dzsand", 1))
heading("dz-jeep-white", jeep("dzlime"))
heading("dz-jeep-rust", jeep("dzrose", 1))
heading("dz-cart", cart)
heading("dz-bus", bus)
heading("dz-trot-red", trot("dzsand", "dzred", "dzlime", "dzink"))
heading("dz-trot-blue", trot("dzclay", "dztile", "dzink", "dzlime"))
for i, (robe, wrap) in enumerate((("dzlime", "dzred"), ("dzink", "dzlime"), ("dzsun", "dzlime"), ("dztile", "dzsand"))):
    for k in (0, 1):
        keep(Sprite(f"dz-walker-{i}-{k}").box(6.8, 7, 1 + k * .5, 2.6, 2.2, 3.6, robe, lit=-1).box(7, 7.1, 4.6 + k * .5, 2.2, 2, 3, robe, lit=1).ball(8, 8, 8.8 + k * .5, 1.4, "skin1").ball(7.7, 7.7, 9.6 + k * .5, 1.6, wrap, lit=1))


# ---------- the town wall in the city, and its gates ----------

def citywall(s, length):
    s.box(0, 5.5, 0, length, 5, 11, "dzclay", adobe(70), -1, line=False).box(0, 5, 0, length, 6, 2.4, "dzsand", ashlar(71), -2, line=False)
    s.box(0, 5, 11, length, 6, 1.2, "dzsand", lit=-2, line=False)
    for k in range(int(length // 5.33)):
        s.box(.8 + k * 5.33, 5.6, 12.2, 3.2, 4.8, 2.6, "dzclay", lit=-1, line=False)
    for x in range(3, int(length), 8):
        s.box(x, 10.4, 7.8, 1.2, 1.8, 1.2, "dzwood", lit=1, line=False)


wall = Sprite("dz-citywall-x", outline=False)
citywall(wall, 16)
keep(wall), keep(wall.turned("dz-citywall-y"))
tower = Sprite("dz-citytower").box(2, 2, 0, 12, 12, 17, "dzclay", adobe(72), -1).box(1.4, 1.4, 0, 13.2, 13.2, 2.6, "dzsand", ashlar(73), -2).box(1.2, 1.2, 17, 13.6, 13.6, 1.2, "dzsand", lit=-2)
for x, y in ((1.2, 1.2), (11.6, 1.2), (1.2, 11.6), (11.6, 11.6)):
    tower.box(x, y, 18.2, 3.2, 3.2, 2.4, "dzclay", lit=-1, line=False)
window(tower, LEFT, 6.5, 14, 8, 3, 6, "amber", 0, deep=.3), window(tower, RIGHT, 6.5, 14, 8, 3, 6, "amber", 0, deep=.3)
for x in (4, 8, 11):
    tower.box(x, 14, 15, 1.2, 1.8, 1.2, "dzwood", lit=1, line=False).box(14, x, 15, 1.8, 1.2, 1.2, "dzwood", lit=1, line=False)
keep(tower)
# A gate: a pointed arch over a street two tiles wide, in a wall that runs along x, with the lane going through towards y.
gate = Sprite("dz-gate-x", (2, 1))
for x, w, z in ((0, 4, 0), (28, 4, 0), (4, 3, 9), (25, 3, 9), (7, 4, 13), (21, 4, 13), (11, 10, 15.6)):
    gate.box(x, 4, z, w, 8, 19 - z, "dzclay", adobe(74), -1, line=False)
gate.box(0, 3.4, 19, 32, 9.2, 1.4, "dzsand", lit=-2).box(11, 12, 16.4, 10, .3, 2.2, "dztile", lambda f, x, y, z: 1 * (np.floor(x) % 2 == 0), 0, line=False)
for k in range(6):
    gate.box(.8 + k * 5.4, 4.4, 20.4, 3.2, 7.2, 2.6, "dzclay", lit=-1, line=False)
for x in (1.4, 29.4):
    gate.box(x, 12, 8, 1.2, .8, 1.2, "dzbrass", lit=0, line=False).box(x - .2, 12.4, 5.4, 1.6, 1.4, 2.4, "amber", lit=1)
keep(gate), keep(gate.turned("dz-gate-y"))


# A string of lanterns across a lane, from a post on each side.
string = Sprite("dz-string-x", (2, 1))
for x in (.2, 30.8):
    string.box(x, 7.6, 0, 1, 1, 18, "dzwood", lit=0, line=False)
for k in range(1, 31):
    string.dot(k, 8, 17.5 - 4 * np.sin(np.pi * k / 31), "dzwood", 3)
for i, k in enumerate((4, 9, 14, 19, 24, 27)):
    z = 14.4 - 4 * np.sin(np.pi * k / 31)
    ramp, step = (("amber", 4), ("dzred", 4), ("amber", 3), ("dztile", 4))[i % 4]
    for u, v in ((0, 0), (1, 0), (0, 1), (1, 1), (0, 2), (1, 2)):
        string.dot(k + u * .8, 8, z + v, ramp, min(5, step + (v == 1)))
keep(string), keep(string.turned("dz-string-y"))


# ---------- the metro: a tram on a viaduct of sandstone ----------

DECK, TOPS = 24, 27  # as in metro.py, so the train and the station fit

sleepers = lambda f, x, y, z: np.where(f == TOP, np.where((np.floor(x) % 4 < 2) & (y > 3) & (y < 13), -2, 0), np.where(z < DECK + 1, -1, 0))
s = Sprite("dz-metro-track", outline=False).box(0, 1, DECK, 16, 14, TOPS - DECK, "dzsand", sleepers, -1, line=False)
s.box(0, 1, TOPS, 16, 1.4, 1.6, "dzlime", lit=-1, line=False).box(0, 13.6, TOPS, 16, 1.4, 1.6, "dzlime", lit=-1, line=False)
keep(s.box(0, 4.5, TOPS, 16, .8, .8, "dzwood", lit=1, line=False).box(0, 10.5, TOPS, 16, .8, .8, "dzwood", lit=1, line=False))
keep(Sprite("dz-metro-pier").box(3, 3, 0, 10, 10, 3, "dzsand", ashlar(80), -1).box(4.4, 4, 3, 7.2, 8, 15, "dzsand", ashlar(81), 0).box(2, 2.6, 18, 12, 11, 2.6, "dzsand", ashlar(82), 0).box(0, 2, 20.6, 16, 12, 3.4, "dzsand", ashlar(83), 0))
s = Sprite("dz-metro-station", (5, 1))
for x in (6, 34, 50):
    s.box(x, 4, 0, 4, 6, 25, "dzsand", ashlar(84), -1)
edge = lambda f, x, y, z: np.where((f == TOP) & (y < 2), 2, ashlar(85)(f, x, y, z))
s.box(0, 0, 25, 72, 14, 4, "dzsand", edge, 0).box(0, 14, 26, 58, .3, 2, "dztile", lit=1, line=False)
for k in range(9):  # the stairs come down towards us
    s.box(59, 14 + 3 * k, 0 if k > 6 else 26 - 3 * k - 5, 12, 3, 3 if k == 8 else 6 if k == 7 else 5, "dzsand", lit=0)
for x in (8, 22, 36, 50):
    s.box(x, 1.4, 29, 1, 1, 13, "dzwood", lit=1, line=False).box(x, 11.4, 29, 1, 1, 11, "dzwood", lit=1, line=False)
for i in range(12):  # a shade of striped cloth
    for k in range(4):
        s.box(5 + i * 4.2, .6 + k * 3, 42 - k * .7, 4.2, 3.1, .8, "dzred" if i % 2 == 0 else "dzlime", lit=0, line=False)
s.box(24, 3, 29, 12, 3, 1.6, "dzwood", lit=1)
for x in (2, 55):
    s.box(x, 11.5, 29, 1, 1, 9, "dzwood", lit=1).box(x - .8, 10.7, 38, 2.6, 2.6, 2.6, "amber", lit=1)
s.box(66, 40, 0, 1.4, 1.4, 21, "dzwood", lit=1).box(60, 40, 21, 13, 1.6, 12, "dztile", lit=0)
M = ("#.....#", "##...##", "###.###", "#.###.#", "#..#..#", "#.....#", "#.....#", "#.....#", "#.....#")
for z, line_ in enumerate(reversed(M[:8])):
    for k, on in enumerate(line_):
        if on == "#":
            s.dot(63 + k, 41.7, 23.2 + z, "dzlime", 5)
keep(s)

LONG = 36
for name in ("car", "front", "back"):
    s = Sprite(f"dz-metro-{name}", (2, 1)).box(2, 4, TOPS, LONG - 4, 8, 2, "dzwood", lit=-2)
    s.box(0, 3, TOPS + 2, LONG, 10, 4, "dzrose", lit=1).box(0, 3, TOPS + 6, LONG, 10, 7, "dzlime", lit=0).box(1, 4, TOPS + 13, LONG - 2, 8, 1.4, "dzrose", lit=0).box(5, 5.6, TOPS + 14.4, LONG - 10, 4.8, 1, "dzlime", lit=0)
    s.box(0, 13, TOPS + 5.4, LONG, .1, 1.2, "dzbrass", lit=1, line=False)
    for x in (3, 10, 18, 26, 31):  # arched windows
        window(s, LEFT, x, 13, TOPS + 7, 4, 5, "amber", 0, deep=.15)
    if name != "car":
        s.box(LONG, 4.6, TOPS + 7, .1, 6.8, 4.6, "glass" if name == "front" else "dzink", lit=0, line=False).box(LONG, 3, TOPS + 3, .1, 10, 1.4, "dzlime", lit=1, line=False)
        lamp = ("amber", 5) if name == "front" else ("red", 4)
        s.dot(LONG + .2, 11.4, TOPS + 3.5, *lamp).dot(LONG + .2, 4.6, TOPS + 3.5, *lamp)
    keep(s)

# The other kind hangs from a beam on forked posts: white and copper.
FLOOR_, BEAM = TOPS + 2, 43
keep(Sprite("dz-metro-beam", outline=False).box(0, 6.6, BEAM, 16, 2.8, 2.6, "dzrose", lambda f, x, y, z: -1 * (np.floor(x) == 0), 1, line=False))
FORK = 35
s = Sprite("dz-metro-pylon").box(5, -.5, 0, 6, 4, 2, "dzsand", lit=-1).box(6.7, 0, 2, 2.6, 2.4, FORK, "dzlime", lit=-1)
for k in range(8):
    for side in (-1, 1):
        s.box(7 + side * k * .9, .3 + k * .85, FORK + 1 + k * 1.05, 2, 2, 1.6, "dzlime", lit=-1, line=False)
keep(s)
nose = lambda f, x, y, z: np.where((x > LONG - 6.5) & (z > FLOOR_ + 2.5) & (z < FLOOR_ + 9), -4, 0)
for name in ("rear", "front", "back"):
    s, near = Sprite(f"dz-metro-tube-{name}", (2, 1)), name != "rear"
    a, b = (0, LONG - 7) if near else (7, LONG)
    s.ball(b if near else a, 8, FLOOR_ + 5.8, 7.5, "dzlime", 0, ry=5, rz=5.8, tex=nose if near else flat)
    for y, z, h, ramp, lit in ((5, 0, 1.2, "dzrose", 0), (4, 1.2, 1.4, "dzrose", 1), (3, 2.6, 6.4, "dzlime", 0), (4, 9, 1.4, "dzlime", 1), (5, 10.4, 1.2, "dzlime", 1)):
        s.box(a, y, FLOOR_ + z, b - a, 16 - 2 * y, h, ramp, lambda f, x, y, z: -1 * (np.floor(x) % 9 == 0), lit, line=False)
    s.box(a + 1, 13, FLOOR_ + 5, b - a - 2, .1, 3.4, "dzink", lambda f, x, y, z: 3 * (np.floor(x) % 7 == 0), 0, line=False)
    for x in (9, 23):
        s.box(x, 7, FLOOR_ + 11.6, 3, 2, 1.4, "dzwood", lit=1, line=False).box(x - 2, 6.8, FLOOR_ + 13, 7, 2.4, 1.2, "dzwood", lit=1, line=False)
    if near:
        lamp = ("amber", 5) if name == "front" else ("red", 4)
        s.dot(LONG - 1.4, 10.6, FLOOR_ + 2, *lamp).dot(LONG - 1.4, 5.4, FLOOR_ + 2, *lamp)
    keep(s)
