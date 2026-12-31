"""The space station: chunky towers in bright colours, each on a small garden, the hub with its fans that is the data center, and what stands about on the decks."""
import numpy as np

from engine import LEFT, NAMES, TOP, Sprite, colours, noise
from city import ring, rounded
from tiles import keep

# The station's own colours: the towers', and the pale plates of its decks. The towers are the brightest things there are, so a deck is a step darker than any of them.
colours(
    stcream="#6a5a66 #a08f90 #cdbcb0 #ece0cd #fbf3e3 #ffffff",
    storange="#57222a #93392e #cf5a30 #f0813f #ffab62 #ffd79c",
    stteal="#143844 #1f5f69 #2f8a8c #4cb1ab #7fd3c4 #c2f0df",
    stcoral="#5c2434 #9a3d44 #d3604f #f08468 #ffae8e #ffd8c0",
    strose="#4f2146 #873a69 #c4588d #e67eac #f7a9ca #ffd9e8",
    stslate="#1d2540 #2f3f66 #46608f #6283b4 #8fb0d6 #c9def2",
    stamber="#5a3218 #925620 #cc8a2a #eeb03f #fbd06d #ffecb0",
    stdeck="#3f3a50 #6b6478 #8f8792 #ada2a5 #c9bdb8 #e6dacc",
    sthull="#1d1e30 #2f3148 #474a63 #62667f #858aa3 #b4b9cc",
)
FLOOR = 11  # how high one floor is, as in the city


# ---------- the towers ----------

# There's no air out there, so nothing stands open: a tower is a stack of pressure hulls with a steel ring where two of them join, round windows, and a hatch to get in by. What's
# green grows under glass.

def windows(state):
    """How a window looks for a number from 0 to 1, for every state."""
    on = lambda v: ("amber", 1) if v > .55 else ("amber", 0) if v > .14 else ("navy", -1)
    return {"on": on, "on2": on, "on3": on, "off": lambda v: ("navy", 0) if v > .8 else ("navy", -1),
            "red": lambda v: ("red", 1 if v > .4 else 0), "calm": lambda v: ("leaf", 1 if v > .4 else 0)}[state]


STATES = ("on", "on2", "on3", "off", "red", "calm")


def ports(wall, gap, look, seed, mid=6.4, r=2.7, bands=()):
    """Round windows in a frame of steel, `gap` from one to the next. `bands` are (from, to, colour, steps) that run round the wall."""
    def skin(side, along, length, z):
        n = max(1, int((length - 2) // gap))
        a = along - (length - n * gap) / 2
        cell = np.floor(a / gap)
        far = np.hypot(a - cell * gap - gap / 2, z - mid)
        frame = (cell >= 0) & (cell < n) & (far < r + 1.1)
        name, step, on = np.full(z.shape, NAMES.index(wall)), np.zeros(z.shape, int), frame.copy()
        for lo, hi, ramp, k in bands:
            m = (z >= lo) & (z < hi) & ~frame
            name[m], step[m], on = NAMES.index(ramp), k, on | m
        name[frame], step[frame] = NAMES.index("sthull"), -1
        for c in np.unique(cell[frame]):
            ramp, k = look(float(noise(int(c), side, seed)))
            m = frame & (cell == c) & (far < r)
            name[m], step[m] = NAMES.index(ramp), k
        return on, name, step
    return skin


def front(points, x=24):
    """How far towards us an outline comes at `x`, which is where its hatch goes."""
    inside = lambda y: all((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) >= 0 for p, q in zip(points, points[1:] + points[:1]))
    return next(y for y in np.arange(52, 0, -.25) if inside(y))


def glass(x0, y0, rx, ry=None, hoops=0, spokes=0, glint=.3):
    """What a glasshouse shows: leaves in clumps behind pale ribs, `hoops` of them across it or `spokes` from its top down, and a streak of light."""
    ry = ry or rx

    def skin(x, y, z):
        u, v = (x - x0) / rx, (y - y0) / ry
        rib = (np.abs((u + 1) / 2 * hoops % 1 - .5) < hoops * .55 / rx / 2) if hoops else (np.abs(np.arctan2(v, u) / 2 / np.pi * spokes % 1 - .5) < .075 / np.maximum(np.hypot(u, v), .12)) & (np.hypot(u, v) > .1)
        shine = ~rib & (np.abs(v - glint) < .1) & (np.abs(u + .1) < .62)
        leaf = noise(np.floor(x / 2.4), np.floor(y / 2.4), np.floor(z / 2.4))
        name = np.where(rib, NAMES.index("stcream"), np.where(shine, NAMES.index("sky"), NAMES.index("leaf")))
        return np.ones(x.shape, bool), name, np.where(rib, -1, np.where(shine, 1, np.where(leaf > .66, 0, -1)))
    return skin


def bubble(s, x, y, r=5):
    """A bush under a glass of its own."""
    return s.tube(x, y, 1.6, r + .7, 1.6, "stcream", lit=-1).ball(x, y, 3.2, r, "leaf", 0, half=True, skin=glass(x, y, r, spokes=5))


def bottle(s, x, y, ramp, r=2.3, h=6):
    """Air, in a tank with a round top."""
    return s.tube(x, y, 1.6, r, h, ramp, lit=-1).ball(x, y, 1.6 + h, r, ramp, 0, half=True, line=False)


def plates(s):
    """The square of deck a tower is clamped on, with a pale kerb."""
    seams = lambda f, x, y, z: np.where((f == TOP) & ((np.floor(x) % 14 == 9) | (np.floor(y) % 14 == 9)), -1, 0)
    s.box(-6, -6, 0, 60, 60, 1.6, "stcream", lit=-1).box(-4, -4, 1.6, 56, 56, .2, "stdeck", seams, -1, line=False)


def mast(s, x, y, z, h):
    return s.box(x - .6, y - .6, z, 1.2, 1.2, h, "sthull", lit=1).dot(x, y, z + h + 1, "red", 4).dot(x, y, z + h + 2, "red", 4)


def style(name, wall, shape, turns=1, gap=9, smooth=True, lift=0, bands=lambda k: (), roof=None, trim="stcream"):
    """A tower: `shape(k, o)` is the outline of floor k, `o` outside its wall. `roof(s, k)` stands on top."""
    joint = lambda s, k, z=0: s.prism(shape(k, .9), z, 1.6, "sthull", 1, smooth=smooth, line=False)
    for k in range(turns):
        for j, state in enumerate(STATES):
            keep(joint(Sprite(f"{name}-{state}-{k}", (3, 3)).prism(shape(k, 0), 0, FLOOR, wall, lift, ports(wall, gap, windows(state), len(name) * 91 + k * 40 + j * 17, bands=bands(k)), smooth, line=False), k))
    for k in range(turns):
        s = Sprite(f"{name}-roof-{k}", (3, 3)).prism(shape(k, .9), 0, 2, "sthull", 1, smooth=smooth).prism(shape(k, -1.6), 2, .1, trim, lift - 1, smooth=smooth, line=False)
        roof(s, k)
        keep(s)
    out = shape(0, 1)
    s = Sprite(f"{name}-base", (3, 3))
    plates(s)
    bubble(s, 0, 48, 4.4), bottle(s, 47, -1, "storange"), bottle(s, 52, 3, "stcream")
    s.prism(shape(0, 2.4), 1.8, 2, "sthull", 0, smooth=smooth).prism(out, 3.8, 10.2, wall, lift - 1, ports(wall, 10, windows("on"), 60 + len(name), 9, 2.6), smooth)
    y = front(out)
    s.box(17.6, y - 3, 1.8, 12.8, 6, 11, trim, lit=0)  # the hatch: round, in orange, with a small window
    s.ball(24, y + 3, 7.2, 4.8, "storange", 1, ry=.8).ball(24, y + 3.7, 7.2, 3.5, "sthull", 0, ry=.6, line=False).ball(24, y + 4.2, 8, 1.5, "amber", 1, ry=.5, line=False)
    keep(bubble(s, 48, 48, 4.4))


def cap(ramp, r, high, lit=0):
    """A round end, as every hull has one, with the collar that a shuttle docks to."""
    def roof(s, k):
        q = r(k) if callable(r) else r
        s.ball(24, 24, 2, q, ramp, lit, rz=high, half=True).tube(24, 24, high - .6, 5.4, 3.6, "sthull", lit=0).tube(24, 24, high + 3, 3.8, 1.6, "storange", lit=0)
        mast(s, 24, 24, high + 4.6, 7)
    return roof


def radiators(s, k):  # what gets rid of the heat: pale fins that stand on edge, and two tanks
    for y in (12, 19, 26):
        s.box(9, y, 2, 21, 1.4, 9, "stcream", lambda f, x, y, z: -1 * (np.floor(x) % 5 == 0), 0)
    s.ball(37, 14, 7, 5, "stcoral", 1).ball(37, 27, 7, 5, "stcream", 0)
    mast(s, 14, 37, 2, 14)


def dish(s, k):
    s.tube(24, 24, 2, 7, 4, "sthull", lit=0).ball(24, 24, 16, 13, "stcream", rz=10, lit=0).ball(23, 26.4, 19, 10.4, "stdeck", rz=7.4, lit=0, line=False)
    s.box(23, 26, 18, 1.4, 1.4, 11, "sthull", lit=1).dot(23.6, 26.6, 30, "red", 4)


def wings(s, k):  # two sails of solar cells on a post
    cells = lambda f, x, y, z: np.where((f == TOP) & ((np.floor(x) % 6 == 0) | (np.floor(y) % 7 == 3)), 2, 0)
    s.tube(24, 24, 2, 9, 4, "stcream", lit=-1).box(22.6, 22.6, 6, 2.8, 2.8, 9, "sthull", lit=1)
    s.box(17, -8, 14, 14, 27, 1, "stslate", cells, -1).box(17, 29, 14, 14, 27, 1, "stslate", cells, -1).box(23.2, 19, 14, 1.6, 10, 1.4, "sthull", lit=1, line=False)
    mast(s, 24, 24, 15, 7)


soft = lambda half, r=13: lambda k, o: rounded(24 - half - o, 24 + half + o, r)
steps = lambda k, o: soft(21 - 1.7 * k, 14 - .8 * k)(k, o)  # each hull is a little slimmer than the one below
can = lambda r: lambda k, o: ring(64, r + o)
style("stnband", "stcream", can(20), turns=2, gap=10.4, bands=lambda k: () if k == 0 else ((1.6, 11, "storange", 0),), roof=cap("stcream", 18.4, 11))
style("stnteal", "stteal", steps, turns=8, gap=10, roof=cap("stteal", lambda k: 19 - 1.7 * k, 9), trim="stteal")
style("stncoral", "stcoral", soft(20), gap=11.5, roof=radiators, trim="stcoral")
style("stnrose", "strose", can(20.6), gap=10.4, roof=cap("strose", 19, 13), bands=lambda k: ((9.6, 11, "stcream", 0),), trim="strose")
style("stndish", "stcream", soft(19, 11), gap=11, roof=dish, bands=lambda k: ((1.6, 2.8, "stteal", 0),))
style("stnslate", "stslate", soft(19.5, 12), gap=10.4, roof=wings, bands=lambda k: ((9.8, 11, "stslate", 1),), trim="stslate")
style("stnamber", "stamber", steps, turns=8, gap=10, roof=cap("stamber", lambda k: 19 - 1.7 * k, 9), trim="stamber")


# ---------- the hub, which is the data center ----------

# A drum of dark plates with a belt of lit windows. Its gauges stand round the side that faces us, one beside the other, and on top are four fans.
GAUGES = (("cpu", "teal"), ("gpu", "plum"), ("ram", "sky"), ("disk", "amber"))
ribs = lambda f, x, y, z: np.where(f == TOP, 0, -1 * (np.floor(z) % 6 == 5))


def arc(a, wide, r):
    """A slim piece of a ring at angle `a` that reaches out to `r`."""
    ts = np.radians(np.linspace(a - wide / 2, a + wide / 2, 6))
    return [(24 + r * np.cos(t), 24 + r * np.sin(t)) for t in ts] + [(24 + (r - 2) * np.cos(t), 24 + (r - 2) * np.sin(t)) for t in (ts[-1], ts[0])]


drum = lambda s, h, r=21.5: s.prism(ring(64, r), 0, h, "sthull", 0, smooth=True)
for hot in (False, True):
    s = Sprite(f"stnhub{'-hot' if hot else ''}", (3, 3))
    s.prism(ring(64, 23), 0, 4, "stcream", -2, smooth=True).prism(ring(64, 21.5), 4, 26, "sthull", 0, lambda side, a, n, z: ((z > 26) | (z < 6), np.full(z.shape, NAMES.index("sthull")), np.where(z > 26, 1, -1)), smooth=True)
    keep(s.prism(ring(64, 21.8), 27.2, 1.8, "red" if hot else "storange", 0 if hot else -1, smooth=True, line=False))
for i, (kind, ramp) in enumerate(GAUGES):
    a = 108 - 42 * i
    for hot in (False, True):
        for level in range(7):
            s = Sprite(f"stnhub-{kind}-{'hot-' if hot else ''}{level}", (3, 3), outline=False).prism(arc(a, 30, 21.9), 6.6, 19.4, "black", -2, line=False)
            for row in range(6):
                on = row < level
                s.prism(arc(a, 23, 22.2), 7.8 + row * 3, 2, ("red" if hot else ramp) if on else "black", 1 if on else -1, line=False)
            keep(s)
for many in range(5):  # storeys added while chats are running things, with a light for each
    for failed in (0, 1):
        s = Sprite(f"stnhub-up-{many}-{failed}", (3, 3)).prism(ring(64, 21.5), 0, 14, "sthull", 0, smooth=True)
        for i in range(4):
            s.prism(arc(108 - 42 * i, 24, 22), 3.4, 6.4, "amber" if i < many else "black", 1 if i < many else -1, line=False)
        keep(s.prism(ring(64, 21.8), 11.6, 1.6, "red" if failed else "storange", 0 if failed else -1, smooth=True, line=False))
for turn in (0, 1):
    s = Sprite(f"stnhub-roof-{turn}", (3, 3)).prism(ring(64, 22.6), 0, 2, "sthull", 1, smooth=True)
    for x, y in ((13.5, 13.5), (34.5, 13.5), (13.5, 34.5), (34.5, 34.5)):
        blades = lambda f, a, b, z, x=x, y=y: np.where(np.hypot(a - x, b - y) < 2, 2, np.where(np.floor((np.arctan2(b - y, a - x) / np.pi + turn / 6 + 2) * 3 % 2) == 0, 0, -2))
        s.tube(x, y, 2, 8.4, 3, "sthull", lit=0).tube(x, y, 4.9, 6.8, .2, "sthull", blades, 0, )
    s.tube(24, 24, 2, 3.4, 8, "sthull", lit=0)
    keep(mast(s, 24, 24, 10, 9))


# ---------- small ones ----------

# They're of the same plates as the deck, a step darker than the towers, so those come first.
s = Sprite("stn-low-green", (3, 3)).box(0, 2, 0, 42, 38, 2, "stdeck", lit=0)  # two long glasshouses
for y in (11.5, 30.5):
    s.ball(21, y, 2, 20, "leaf", 0, ry=8.6, rz=9.5, half=True, skin=glass(21, y, 20, 8.6, hoops=6))
keep(s)
s = Sprite("stn-low-crates", (3, 3))  # what the shuttles bring
for x, y, z, w, d, h, ramp, k in ((2, 3, 0, 18, 11, 9, "storange", -2), (23, 4, 0, 16, 11, 9, "stdeck", 0), (3, 20, 0, 18, 11, 9, "stteal", -2), (5, 21, 9, 14, 9, 8, "stdeck", 0), (26, 22, 0, 11, 16, 9, "stslate", -2)):
    s.box(x, y, z, w, d, h, ramp, lambda f, x, y, z: np.where(f == TOP, 0, -1 * (np.floor(x if f == LEFT else y) % 4 == 0)), k)
keep(s)
s = Sprite("stn-low-vents", (3, 3)).box(2, 4, 0, 36, 32, 8, "stdeck", ribs, 0)  # what keeps the air fresh
for x, y in ((11, 13), (29, 13), (11, 28), (29, 28)):
    s.tube(x, y, 8, 6.4, 2.6, "sthull", lit=1).tube(x, y, 10.5, 5, .2, "sthull", lambda f, a, b, z, x=x, y=y: np.where(np.floor((np.arctan2(b - y, a - x) / np.pi + 2) * 3 % 2) == 0, 0, -2), -1)
keep(s)
s = Sprite("stn-low-cafe", (3, 3)).box(1, 1, 0, 40, 40, 1.6, "stdeck", lit=-1)  # a lounge with a view, all glass on top
s.prism(ring(64, 17, 0, 21, 21), 1.6, 8, "stcream", -1, ports("stcream", 9, windows("on"), 5, 5.8, 2.2), smooth=True).prism(ring(64, 17.8, 0, 21, 21), 9.6, 1.6, "stcoral", 0, smooth=True)
s.ball(21, 21, 11.2, 15, "sky", -2, rz=9, half=True, skin=lambda x, y, z: (np.abs(np.arctan2(y - 21, x - 21) / np.pi * 4 % 1 - .5) < .8 / np.maximum(np.hypot(x - 21, y - 21), 1.4), np.full(x.shape, NAMES.index("stcream")), np.full(x.shape, 0)))
keep(s.tube(21, 21, 19.6, 3.4, 2, "stcoral", lit=0))
s = Sprite("stn-low-tanks", (3, 3)).box(2, 2, 0, 38, 38, 1.6, "stdeck", lit=-1)  # air and water
for x, y, r, h in ((12, 12, 8.4, 15), (30, 12, 7, 11), (12, 30, 7, 11), (30, 30, 7.6, 13)):
    s.tube(x, y, 1.6, r, h, "stdeck", lambda f, a, b, z: -1 * (np.floor(z) % 5 == 4), 0).tube(x, y, 1.6 + h, r * .6, 2, "sthull", lit=1)
keep(s)


def pad(name, at, half):
    """Where the shuttles land, with one that's in."""
    lo, mid = at - half, at
    circle = lambda f, x, y, z: np.where(np.abs(np.hypot(x - mid, y - mid) - half * .68) < 1, 4, 0)
    s = Sprite(name, (3, 3)).box(lo, lo, 0, 2 * half, 2 * half, 2, "stdeck", lit=0).box(lo + 2, lo + 2, 2, 2 * half - 4, 2 * half - 4, .2, "sthull", circle, -1, line=False)
    s.ball(mid, mid, 7, 11, "stcream", ry=4.4, rz=4, lit=-1).ball(mid + 7, mid, 8.4, 3.6, "stslate", ry=3, rz=2.6, lit=-1).box(mid - 11, mid - 12, 6, 9, 24, 1.4, "stcream", lit=-1)
    s.box(mid - 11, mid - 13, 6, 9, 3, 1.6, "storange", lit=0).box(mid - 11, mid + 10, 6, 9, 3, 1.6, "storange", lit=0).box(mid - 13, mid - 1, 9, 7, 1.6, 7, "storange", lit=0)
    for x, y in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        s.dot(mid + x * (half - 2.6), mid + y * (half - 2.6), 3, "amber", 5)
    keep(s)


pad("stn-low-pad", 21, 21), pad("stn-pad", 24, 30)


# ---------- on the decks of a city ----------

s = Sprite("stn-park", (3, 3))  # a garden to walk in, under two long roofs of glass with a hall between them
plates(s)
for y in (9, 39):
    s.box(-3, y - 11.6, 1.6, 54, 23.2, 1.6, "stcream", lit=-1).ball(24, y, 3.2, 25.4, "leaf", 0, ry=10.8, rz=13, half=True, skin=glass(24, y, 25.4, 10.8, hoops=7))
keep(s.box(18, 19, 1.6, 12, 10, 8, "stcream", lit=0).box(17, 18.6, 9.6, 14, 10.8, 1.6, "storange", lit=0))
keep(Sprite("stn-lamp").box(7.4, 7.4, 0, 1.2, 1.2, 11, "sthull", lit=0).ball(8, 8, 12.4, 1.8, "amber", lit=1).dot(8, 8, 13, "amber", 5))
keep(bubble(Sprite("stn-planter"), 8, 8, 4.6))
keep(Sprite("stn-boxes").box(2, 3, 0, 6, 6, 5, "storange", lit=-1).box(9, 5, 0, 5, 5, 4, "stteal", lit=-1).box(3, 4, 5, 4.4, 4.4, 3.6, "stdeck", lit=1))


# ---------- who walks about ----------

# In suits, with a white helmet and a dark visor.
for i, suit in enumerate(("storange", "stteal", "stcream", "stslate")):
    for k in (0, 1):
        up = k * .6
        s = Sprite(f"stn-crew-{i}-{k}").box(7.2, 7.2, 1 + up, 1.6, 1.6, 3, suit, lit=-2).box(6.7, 6.7, 4 + up, 2.6, 2.6, 3.2, suit, lit=0).box(6, 6.2, 4.6 + up, 1, 2.2, 3, "stdeck", lit=0)
        keep(s.ball(8, 8, 9.2 + up, 2.1, "stcream", 0).ball(8.9, 8.9, 9.2 + up, 1.3, "navy", 1, line=False))
