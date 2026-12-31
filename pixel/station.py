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

def windows(state):
    """How a window looks for a number from 0 to 1, for every state."""
    on = lambda v: ("amber", 1) if v > .55 else ("amber", 0) if v > .14 else ("navy", -1)
    return {"on": on, "on2": on, "on3": on, "off": lambda v: ("navy", 0) if v > .8 else ("navy", -1),
            "red": lambda v: ("red", 1 if v > .4 else 0), "calm": lambda v: ("leaf", 1 if v > .4 else 0)}[state]


STATES = ("on", "on2", "on3", "off", "red", "calm")


def panes(wall, gap, wide, look, seed, low=2.4, high=8.6, bands=()):
    """Large windows, `gap` from one to the next. `bands` are (from, to, colour, steps) that run round the wall."""
    def skin(side, along, length, z):
        n = max(1, int((length - 2) // gap))
        a = along - (length - n * gap) / 2
        cell = np.floor(a / gap)
        u = a - cell * gap - gap / 2
        glass = (cell >= 0) & (cell < n) & (np.abs(u) < wide / 2) & (z > low) & (z < high)
        name, step, on = np.full(z.shape, NAMES.index(wall)), np.zeros(z.shape, int), glass.copy()
        for lo, hi, ramp, k in bands:
            m = (z >= lo) & (z < hi) & ~glass
            name[m], step[m], on = NAMES.index(ramp), k, on | m
        for c in np.unique(cell[glass]):
            ramp, k = look(float(noise(int(c), side, seed)))
            m = glass & (cell == c)
            name[m], step[m] = NAMES.index(ramp), k
        return on, name, step
    return skin


def front(points, x=24):
    """How far towards us an outline comes at `x`, which is where its door goes."""
    inside = lambda y: all((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) >= 0 for p, q in zip(points, points[1:] + points[:1]))
    return next(y for y in np.arange(52, 0, -.25) if inside(y))


def tree(s, x, y, r=3.4):
    s.box(x - .6, y - .6, 1, 1.2, 1.2, 3, "wood", lit=0, line=False).ball(x, y, 4 + r, r, "leaf", lit=-1).ball(x - .6, y + .6, 5.4 + r, r * .6, "leaf", lit=0, line=False)


def garden(s):
    """A square of green with a pale kerb, a little larger than the tower on it."""
    s.box(-6, -6, 0, 60, 60, 1.6, "stcream", lit=-1).box(-4, -4, 1.6, 56, 56, .4, "moss", lambda f, x, y, z: (noise(np.floor(x / 3), np.floor(y / 3)) > .7) * 1, 0, line=False)


def mast(s, x, y, z, h):
    return s.box(x - .6, y - .6, z, 1.2, 1.2, h, "sthull", lit=1).dot(x, y, z + h + 1, "red", 4).dot(x, y, z + h + 2, "red", 4)


def style(name, wall, shape, turns=1, gap=9, wide=5.4, smooth=False, lift=0, bands=lambda k: (), roof=None, trim="stcream", foot=None):
    """A tower: `shape(k, o)` is the outline of floor k, `o` outside its wall. `roof(s, k)` stands on top."""
    for k in range(turns):
        for j, state in enumerate(STATES):
            keep(Sprite(f"{name}-{state}-{k}", (3, 3)).prism(shape(k, 0), 0, FLOOR, wall, lift, panes(wall, gap, wide, windows(state), len(name) * 91 + k * 40 + j * 17, bands=bands(k)), smooth, line=False))
    for k in range(turns):
        s = Sprite(f"{name}-roof-{k}", (3, 3)).prism(shape(k, .8), 0, 2, trim, -1, smooth=smooth).prism(shape(k, -1.4), 2, .1, wall, lift - 1, smooth=smooth, line=False)
        roof(s, k)
        keep(s)
    out = (foot or shape)(0, 1)
    s = Sprite(f"{name}-base", (3, 3))
    garden(s)
    tree(s, 1, 49, 3), tree(s, 49, 1, 3)
    s.prism(out, 1.8, 12.2, wall, lift - 1, panes(wall, 10, 6.4, windows("on"), 60 + len(name), 4.4, 11), smooth)
    y = front(out)
    s.box(19, y - 3, 1.8, 10, 4.4, 10, "sthull", lit=0).box(20.6, y + 1.4, 1.8, 6.8, .2, 8, "amber", lit=1, line=False)
    tree(s, 40, 51, 3.2), tree(s, 51, 40, 3.2)
    keep(s.box(9, 50, 2, 6, 2, 1.6, "wood", lit=1, line=False))


def lantern(s, k):
    s.tube(24, 24, 2, 11, 5, "sthull", lit=0).tube(24, 24, 7, 6, 4, "stcream", lit=-1)
    mast(s, 24, 24, 11, 9)


def stacked(s, k):
    s.box(19, 19, 2, 10, 10, 6, "sthull", lit=0)
    mast(s, 24, 24, 8, 10)


def vents(s, k):
    s.box(10, 12, 2, 13, 11, 5, "stcream", lit=-1).tube(33, 17, 2, 5, 3, "sthull", lit=0).box(14, 29, 2, 18, 8, 4, "sthull", lit=1)
    mast(s, 31, 32, 6, 10)


def dish(s, k):
    s.box(20, 20, 2, 8, 8, 4, "sthull", lit=0).ball(24, 24, 16, 13, "stcream", rz=10, lit=0).ball(23, 26.4, 19, 10.4, "stdeck", rz=7.4, lit=0, line=False)
    s.box(23, 26, 18, 1.4, 1.4, 11, "sthull", lit=1).dot(23.6, 26.6, 30, "red", 4)


def boxes(s, k):
    s.box(13, 13, 2, 22, 22, 6, "stslate", lit=-1).box(18, 18, 8, 12, 12, 5, "sthull", lit=0)
    mast(s, 24, 24, 13, 9)


square = lambda half: lambda k, o: [(24 + half + o, 24 + half + o), (24 - half - o, 24 + half + o), (24 - half - o, 24 - half - o), (24 + half + o, 24 - half - o)]
steps = lambda k, o: square(21 - 2.1 * k)(k, o)  # each floor stands a little further in than the one below
style("stnband", "stcream", lambda k, o: ring(64, 20 + o), turns=2, gap=9.6, wide=5.6, smooth=True, bands=lambda k: ((0, 1.4, "stcream", -1),) if k == 0 else ((0, 11, "storange", 0),), roof=lantern)
style("stnteal", "stteal", steps, turns=8, gap=9, wide=5.4, roof=stacked, trim="stteal")
style("stncoral", "stcoral", square(20), gap=11.5, wide=6.4, roof=vents, bands=lambda k: ((0, 1.2, "stcoral", -1),), trim="stcoral")
style("stnrose", "strose", lambda k, o: ring(6, 21.5 + o, 30), gap=9.6, wide=5.6, roof=lantern, trim="strose")
style("stndish", "stcream", square(18.5), gap=11, wide=6, roof=dish, bands=lambda k: ((0, 1.2, "stcream", -1),))
style("stnslate", "stslate", square(19.5), gap=9.4, wide=5.8, roof=boxes, bands=lambda k: ((9.8, 11, "stslate", 1),), trim="stslate")
style("stnamber", "stamber", steps, turns=8, gap=9, wide=5.4, roof=stacked, trim="stamber")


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
s = Sprite("stn-low-green", (3, 3)).box(1, 3, 0, 40, 34, 2, "stdeck", lit=0)  # two long beds under glass
for y in (5, 21):
    s.box(3, y, 2, 36, 13, 5, "moss", lambda f, x, y, z: (noise(np.floor(x / 3), np.floor(y / 3), np.floor(z / 3)) > .5) * 1, 0)
    for k in range(4):
        s.box(3 + k * 11.6, y - .4, 2, 1.2, 13.8, 7, "stdeck", lit=1, line=False)
    s.box(3, y + 6, 8, 36, 1.2, 1, "stdeck", lit=1, line=False)
keep(s)
s = Sprite("stn-low-crates", (3, 3))  # what the shuttles bring
for x, y, z, w, d, h, ramp, k in ((2, 3, 0, 18, 11, 9, "storange", -2), (23, 4, 0, 16, 11, 9, "stdeck", 0), (3, 20, 0, 18, 11, 9, "stteal", -2), (5, 21, 9, 14, 9, 8, "stdeck", 0), (26, 22, 0, 11, 16, 9, "stslate", -2)):
    s.box(x, y, z, w, d, h, ramp, lambda f, x, y, z: np.where(f == TOP, 0, -1 * (np.floor(x if f == LEFT else y) % 4 == 0)), k)
keep(s)
s = Sprite("stn-low-vents", (3, 3)).box(2, 4, 0, 36, 32, 8, "stdeck", ribs, 0)  # what keeps the air fresh
for x, y in ((11, 13), (29, 13), (11, 28), (29, 28)):
    s.tube(x, y, 8, 6.4, 2.6, "sthull", lit=1).tube(x, y, 10.5, 5, .2, "sthull", lambda f, a, b, z, x=x, y=y: np.where(np.floor((np.arctan2(b - y, a - x) / np.pi + 2) * 3 % 2) == 0, 0, -2), -1)
keep(s)
s = Sprite("stn-low-cafe", (3, 3)).box(4, 4, 0, 26, 18, 11, "stdeck", lit=0).box(3, 3, 11, 28, 20, 2, "stcoral", lit=-1)  # with tables outside
s.box(8, 22, 3, 14, .2, 6, "amber", lit=0, line=False).box(30, 8, 3, .2, 10, 6, "amber", lit=0, line=False)
for x, y in ((9, 32), (22, 34), (36, 12), (37, 27)):
    s.box(x - .5, y - .5, 0, 1, 1, 8, "sthull", lit=1).tube(x, y, 8, 5, 1.6, "stcoral" if x < 30 else "stteal", lit=-1)
keep(s)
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

s = Sprite("stn-park", (3, 3))
garden(s)
s.box(-4, 21, 2, 56, 6, .2, "stcream", lit=-1, line=False).box(21, -4, 2, 6, 56, .2, "stcream", lit=-1, line=False).tube(24, 24, 2, 7, 1.6, "stcream", lit=0).tube(24, 24, 3.6, 5.4, .2, "sky", lit=1)
for x, y, r in ((4, 4, 5), (12, 3, 3.6), (43, 5, 4.6), (5, 42, 4.6), (12, 12, 3.4), (44, 44, 4.8), (36, 46, 3.4), (47, 34, 3.4), (34, 8, 3.2), (8, 33, 3.2)):
    tree(s, x, y, r)
keep(s.box(31, 28.5, 2, 9, 2, 1.6, "wood", lit=1).box(28.5, 14, 2, 2, 8, 1.6, "wood", lit=1))
keep(Sprite("stn-lamp").box(7.4, 7.4, 0, 1.2, 1.2, 11, "sthull", lit=0).ball(8, 8, 12.4, 1.8, "amber", lit=1).dot(8, 8, 13, "amber", 5))
s = Sprite("stn-planter").box(2, 4, 0, 12, 8, 3, "stcream", lit=-1)
keep(s.ball(5, 8, 5, 3, "leaf", lit=0).ball(10.4, 8, 5.4, 3.4, "leaf", lit=-1))
keep(Sprite("stn-boxes").box(2, 3, 0, 6, 6, 5, "storange", lit=-1).box(9, 5, 0, 5, 5, 4, "stteal", lit=-1).box(3, 4, 5, 4.4, 4.4, 3.6, "stdeck", lit=1))


# ---------- who walks about ----------

for i, (suit, hair) in enumerate((("storange", "black"), ("stteal", "wood"), ("stcream", "amber"), ("stslate", "black"))):
    for k in (0, 1):
        keep(Sprite(f"stn-crew-{i}-{k}").box(7.2, 7.2, 1 + k * .6, 1.6, 1.6, 3, suit, lit=-2).box(6.8, 6.8, 4 + k * .6, 2.4, 2.4, 3.2, suit, lit=0).ball(8, 8, 8.6 + k * .6, 1.5, "skin1").ball(7.7, 7.7, 9.2 + k * .6, 1.5, hair))
