"""The space station: towers of hull plates, capsules and trusses, the hub with its fans that is the data center, and what stands about on the decks."""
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

# There's no air out there, so nothing stands open and nothing is soft: it's all flat plates, slits for windows, trusses and gear that's bolted on. There are three kinds: armoured
# blocks, capsules clamped round a core of lattice, and slim ones like the hull of a ship.

def windows(state):
    """How a window looks for a number from 0 to 1, for every state."""
    on = lambda v: ("amber", 1) if v > .5 else ("amber", 0) if v > .18 else ("navy", -1)
    return {"on": on, "on2": on, "on3": on, "off": lambda v: ("navy", 0) if v > .8 else ("navy", -1),
            "red": lambda v: ("red", 1 if v > .4 else 0), "calm": lambda v: ("leaf", 1 if v > .4 else 0)}[state]


STATES, HULL = ("on", "on2", "on3", "off", "red", "calm"), NAMES.index("sthull")


def octo(half, cut, o=0):
    """A square with its corners cut off."""
    a, b = 24 - half - o, 24 + half + o
    return [(b, b - cut), (b - cut, b), (a + cut, b), (a, b - cut), (a, a + cut), (a + cut, a), (b - cut, a), (b, a + cut)]


def armour(wall, accent, seed, look, low=6.4, high=9):
    """Plates with seams between them: most have a slit of a window, some are bare in another colour, and some are louvres."""
    def skin(side, along, length, z):
        name, step, on = np.full(z.shape, NAMES.index(wall)), np.zeros(z.shape, int), np.zeros(z.shape, bool)
        wide = length / max(1, round(length / 10.4))
        plate = np.floor(along / wide)
        u = along - plate * wide
        seam = (u < .8) | (z % 11 < .9)
        step[seam], on = -1, on | seam
        for c in np.unique(plate):
            m, luck = (plate == c) & ~seam, float(noise(int(c), side, seed))
            if luck > .74:
                m &= (z > 1.6) & (z < 9.8)
                name[m], on = NAMES.index(accent), on | m
            elif luck < .2 and length > 12:
                m &= (np.floor(z) % 2 == 1) & (z > 2) & (z < 9) & (u > 2) & (u < wide - 1.4)
                name[m], step[m], on = HULL, -1, on | m
            else:
                m &= (z > low) & (z < high) & (u > 1.8) & (u < wide - 1.2)
                ramp, k = look(float(noise(int(c), side, seed + 7)))
                name[m], step[m], on = NAMES.index(ramp), k, on | m
        return on, name, step
    return skin


def sparks(wall, seed, look):
    """A dark hull full of tiny lights."""
    def skin(side, along, length, z):
        i, j = np.floor(along / 3), np.floor(z / 3.4)
        on = (along % 3 < 1.5) & (z % 3.4 > 1.5) & (z > 1.4) & (along > 2) & (along < length - 2) & (noise(i, j, side, seed) > .46)
        name, step = np.full(z.shape, NAMES.index(wall)), np.where(z < 1, -1, 0)
        for a, b in {(int(a), int(b)) for a, b in zip(i[on], j[on])}:
            m = on & (i == a) & (j == b)
            ramp, k = look(float(noise(a, b, seed + side)))
            name[m], step[m] = NAMES.index(ramp), k
        return on | (z < 1), name, step
    return skin


def plates(s):
    """The square of deck a tower is bolted on, with a line of yellow along the side where you arrive."""
    seams = lambda f, x, y, z: np.where((f == TOP) & ((np.floor(x) % 12 == 6) | (np.floor(y) % 12 == 6)), -1, 0)
    s.box(-6, -6, 0, 60, 60, 2, "sthull", seams, 0)
    for x in range(-6, 54, 6):
        s.box(x, 51, 1.9, 3, 3, .2, "amber", lit=-1, line=False)


def hatch(s, y, frame="stcream", door="storange"):
    s.box(18, y - 3, 2, 12, 8, 10, frame, lit=0).box(20, y + 5, 2.6, 8, .4, 8, door, lit=0, line=False)
    s.box(21.4, y + 5.3, 3.4, 5.2, .3, 6.4, "sthull", lit=-1, line=False).box(22.6, y + 5.5, 6.6, 2.8, .2, 1.8, "amber", lit=1, line=False)


def mast(s, x, y, z, h):
    s.box(x - .7, y - .7, z, 1.4, 1.4, h, "sthull", lit=1).box(x - 3, y - .5, z + h * .6, 6, 1, 1, "sthull", lit=1)
    return s.dot(x, y, z + h + 1, "red", 4).dot(x, y, z + h + 2, "red", 4)


fins = lambda f, x, y, z: -1 * (np.floor(y) % 4 == 0)
cells = lambda f, x, y, z: np.where((f == TOP) & ((np.floor(x) % 5 == 0) | (np.floor(y) % 6 == 0)), 2, 0)


def radiators(s, accent):
    s.box(10, 10, 2.4, 18, 12, 6, "stcream", lambda f, x, y, z: -1 * (np.floor(x) % 6 == 0), -1).box(32, 8, 2.4, 2, 30, 11, "stcream", fins, 0).box(38, 8, 2.4, 2, 30, 11, "stcream", fins, 0)
    mast(s.box(12, 30, 2.4, 8, 8, 4, accent, lit=-1), 16, 16, 8, 14)


def dish(s, accent):
    s.box(17, 17, 2.4, 14, 14, 4, accent, lit=-1).box(21, 21, 6, 6, 6, 5, "sthull", lit=0).ball(24, 24, 18, 13, "stcream", rz=10, lit=0).ball(23, 26.4, 21, 10.4, "stdeck", rz=7.4, lit=0, line=False)
    s.box(23, 26, 20, 1.4, 1.4, 11, "sthull", lit=1).dot(23.6, 26.6, 32, "red", 4)


def keep_all(name, turns, floor, base, roof):
    for k in range(turns):
        for j, state in enumerate(STATES):
            keep(floor(Sprite(f"{name}-{state}-{k}", (3, 3)), k, windows(state), len(name) * 91 + k * 40 + j * 17))
        keep(roof(Sprite(f"{name}-roof-{k}", (3, 3)), k))
    s = Sprite(f"{name}-base", (3, 3))
    plates(s)
    keep(base(s))


def block(name, wall, accent, foot, top):
    """Armoured blocks, with a dark gap from one to the next."""
    def floor(s, k, look, seed):
        s.prism(octo(17, 6), 0, 2, "black", -1, line=False).prism(octo(20, 7), 2, 9, wall, -1, armour(wall, accent, seed, look))
        return s if k else s.box(41, 14, 1, 4.6, 9, 8, "sthull", lit=1).box(10, 43, 2, 12, 3, 7, foot, lambda f, x, y, z: -1 * (np.floor(x) % 3 == 0), 0)

    def base(s):
        hatch(s.prism(octo(22, 8), 2, 12, foot, -1, armour(foot, accent, 60 + len(name), windows("on"), 5, 8.6)), 46, door=accent)
        return s

    def roof(s, k):
        top(s.prism(octo(20, 7, .8), 0, 2.4, "sthull", 1), accent)
        return s
    keep_all(name, 2, floor, base, roof)


def rack(name, inks, accent):
    """Capsules, each a box of its own with one window, clamped on all sides of a core of lattice. Every other floor has them elsewhere."""
    lattice = lambda f, x, y, z: np.where(f == TOP, 0, np.where((np.floor((x if f == LEFT else y) + z) % 6 == 0) | (np.floor((x if f == LEFT else y) - z) % 6 == 0), 1, -2))
    PLACES = ((4, 29, 14, 12, "l"), (20, 33, 14, 14, "l"), (32, 12, 15, 14, "r")), ((10, 30, 13, 15, "l"), (31, 25, 14, 12, "r"), (32, 8, 11, 14, "r"))

    def floor(s, k, look, seed):
        s.box(12, 12, 0, 24, 24, 11, "sthull", lattice, 0)
        for n, (x, y, w, d, face) in enumerate(PLACES[k % 2]):
            ink, (ramp, on) = inks[(k * 3 + n) % len(inks)], look(float(noise(n, k, seed)))
            s.box(x, y, 1, w, d, 9, ink, lambda f, a, b, c: np.where((f != TOP) & ((c < 2) | (c > 9)), -1, 0), -1)
            if face == "l":
                s.box(x + w / 2 - 3.4, y + d, 3, 6.8, .3, 5, "sthull", lit=-1, line=False).box(x + w / 2 - 2.4, y + d + .2, 4, 4.8, .3, 3, ramp, lit=on, line=False)
            else:
                s.box(x + w, y + d / 2 - 3.4, 3, .3, 6.8, 5, "sthull", lit=-1, line=False).box(x + w + .2, y + d / 2 - 2.4, 4, .3, 4.8, 3, ramp, lit=on, line=False)
        return s

    def base(s):
        hatch(s.box(8, 8, 2, 32, 32, 12, "sthull", lambda f, x, y, z: -1 * (np.floor(z) % 4 == 3), 0), 40, door=accent)
        return s

    def roof(s, k):  # solar wings on a truss
        s.box(9, 9, 0, 30, 30, 2.4, "sthull", lit=1).box(12, 12, 2.4, 13, 13, 7, "stcream", lit=-1).box(28, 16, 2.4, 8, 16, 4, accent, lit=-1)
        for x in (17, 21.4):
            for y in (17, 21.4):
                s.box(x, y, 9, 1.6, 1.6, 14, "sthull", lit=1, line=False)
        s.box(14, -10, 16, 12, 24, 1, "stslate", cells, -1).box(14, 26, 16, 12, 24, 1, "stslate", cells, -1)
        return s.box(16, 16, 22, 8, 8, 1.4, "sthull", lit=1).dot(20, 20, 24.6, "red", 4)
    keep_all(name, 4, floor, base, roof)


SLIM = (21, 21, 18, 18, 15, 15, 12, 12)


def spire(name, wall, accent):
    """Like the hull of a ship: slimmer every other floor, full of tiny lights, with fins along its edges."""
    def floor(s, k, look, seed):
        h = SLIM[k]
        s.prism(octo(h, h * .42), 0, 11, wall, -1, sparks(wall, seed, look)).box(23 + h, 22, 0, 4, 4, 11, accent, lit=-1).box(22, 23 + h, 0, 4, 4, 11, accent, lit=-1)
        return s.prism(octo(h, h * .42, 1.4), 9, 2, "sthull", 1) if k % 2 else s

    def base(s):
        hatch(s.prism(octo(23, 9), 2, 12, "sthull", 0, sparks("sthull", 5 + len(name), windows("on"))), 47, accent, "stcream")
        return s

    def roof(s, k):
        h = SLIM[k]
        s.prism(octo(h, h * .42), 0, 3, "sthull", 1).box(17, 17, 3, 14, 14, 8, wall, lit=-1).box(20, 20, 11, 8, 8, 6, "sthull", lit=0)
        return mast(s, 24, 24, 17, 12)
    keep_all(name, 8, floor, base, roof)


rack("stnband", ("stcream", "storange", "stcream", "stdeck", "stcream"), "storange")
spire("stnteal", "stteal", "stcream")
rack("stncoral", ("stcoral", "stcream", "stdeck", "stcoral", "stslate"), "stcoral")
block("stnrose", "stcream", "strose", "strose", radiators)
block("stndish", "stcream", "stteal", "stslate", dish)
spire("stnslate", "stslate", "storange")
block("stnamber", "stdeck", "stamber", "stamber", radiators)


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
def glasshouse(s, x, y, z, w, d, ribs):
    """What's green grows under glass: upright panes, and a roof of them that leans in from both sides to a pale ridge."""
    leaves = lambda f, a, b, c: (noise(np.floor(a / 2.4), np.floor(b / 2.4), np.floor(c / 2.4)) > .6) * 1
    parts = [(0, 4, 0)] + [(4 + k, 1, (k + 1) * d * .055) for k in range(7)]
    for at, h, off in parts:
        s.box(x, y + off, z + at, w, d - 2 * off, h, "leaf", leaves, -1, line=False)
    for k in range(ribs + 1):
        for at, h, off in parts:
            s.box(x - .4 + k * (w - .8) / ribs, y + off - .3, z + at, 1.4, d - 2 * off + .6, h + .2, "stcream", lit=-1, line=False)
    s.box(x - .4, y - .4, z, w + 1, d + .8, 1.4, "stcream", lit=-1).box(x + 2, y + d + .1, z + 2, w * .4, .2, 1.2, "sky", lit=1, line=False)
    return s.box(x - .4, y + d / 2 - 1, z + 11, w + 1, 2, 1, "stcream", lit=0)


s = Sprite("stn-low-green", (3, 3)).box(0, 1, 0, 42, 40, 2, "sthull", lit=0)
glasshouse(s, 2, 3, 2, 38, 16, 5), glasshouse(s, 2, 23, 2, 38, 16, 5)
keep(s)
s = Sprite("stn-low-crates", (3, 3))  # what the shuttles bring
for x, y, z, w, d, h, ramp, k in ((2, 3, 0, 18, 11, 9, "storange", -2), (23, 4, 0, 16, 11, 9, "stdeck", 0), (3, 20, 0, 18, 11, 9, "stteal", -2), (5, 21, 9, 14, 9, 8, "stdeck", 0), (26, 22, 0, 11, 16, 9, "stslate", -2)):
    s.box(x, y, z, w, d, h, ramp, lambda f, x, y, z: np.where(f == TOP, 0, -1 * (np.floor(x if f == LEFT else y) % 4 == 0)), k)
keep(s)
s = Sprite("stn-low-vents", (3, 3)).box(2, 4, 0, 36, 32, 8, "stdeck", ribs, 0)  # what keeps the air fresh
for x, y in ((11, 13), (29, 13), (11, 28), (29, 28)):
    s.tube(x, y, 8, 6.4, 2.6, "sthull", lit=1).tube(x, y, 10.5, 5, .2, "sthull", lambda f, a, b, z, x=x, y=y: np.where(np.floor((np.arctan2(b - y, a - x) / np.pi + 2) * 3 % 2) == 0, 0, -2), -1)
keep(s)
low = lambda half, cut: [(x - 3, y - 3) for x, y in octo(half, cut)]
s = Sprite("stn-low-cafe", (3, 3)).box(1, 1, 0, 40, 40, 1.6, "sthull", lit=0)  # a lounge with a view, its roof all panes
s.prism(low(18, 7), 1.6, 8, "stdeck", 0, armour("stdeck", "stcoral", 5, windows("on"), 4, 7.4)).prism(low(18.8, 7), 9.6, 1.6, "stcoral", 0)
for k in range(5):
    s.prism(low(15 - k * 1.8, 6 - k * .6), 11.2 + k, 1, "sky", -2 + k % 2, line=False)
keep(s.prism(low(6.4, 2.4), 16.2, 1.4, "stcream", 0))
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

s = Sprite("stn-park", (3, 3))  # gardens to walk in, with a hall between them
plates(s)
glasshouse(s, -3, -2, 2, 54, 20, 7), glasshouse(s, -3, 29, 2, 54, 20, 7)
keep(s.box(18, 18.6, 2, 12, 10.4, 9, "stcream", lit=0).box(17, 18.2, 11, 14, 11, 1.6, "storange", lit=0))
keep(Sprite("stn-lamp").box(7.4, 7.4, 0, 1.2, 1.2, 11, "sthull", lit=0).ball(8, 8, 12.4, 1.8, "amber", lit=1).dot(8, 8, 13, "amber", 5))
s = Sprite("stn-planter").box(1.6, 3, 0, 13, 10, 2, "stcream", lit=-1).box(2.6, 4, 2, 11, 8, 4.4, "leaf", lambda f, x, y, z: (noise(np.floor(x / 2), np.floor(y / 2), np.floor(z / 2)) > .6) * 1, -1)
for x in (2.2, 7.4, 12.6):
    s.box(x, 3.6, 2, 1.2, 8.8, 5, "stcream", lit=-1, line=False)
keep(s)
keep(Sprite("stn-boxes").box(2, 3, 0, 6, 6, 5, "storange", lit=-1).box(9, 5, 0, 5, 5, 4, "stteal", lit=-1).box(3, 4, 5, 4.4, 4.4, 3.6, "stdeck", lit=1))


# ---------- who walks about ----------

# In suits, with a white helmet and a dark visor.
for i, suit in enumerate(("storange", "stteal", "stcream", "stslate")):
    for k in (0, 1):
        up = k * .6
        s = Sprite(f"stn-crew-{i}-{k}").box(7.2, 7.2, 1 + up, 1.6, 1.6, 3, suit, lit=-2).box(6.7, 6.7, 4 + up, 2.6, 2.6, 3.2, suit, lit=0).box(6, 6.2, 4.6 + up, 1, 2.2, 3, "stdeck", lit=0)
        keep(s.ball(8, 8, 9.2 + up, 2.1, "stcream", 0).ball(8.9, 8.9, 9.2 + up, 1.3, "navy", 1, line=False))
