"""The moon: buildings of white, orange and gold modules with round windows, the cold vault that is their data center, and what stands about outside."""
import numpy as np

from engine import LEFT, NAMES, RIGHT, TOP, Sprite, colours, noise
from city import door, fan, looks, ring, rounded  # noqa: F401
from tiles import keep

# The moon's own colours: white shells, orange and gold foil, solar panels, dust and ice.
colours(
    shell="#363a4e #5f657c #9197a9 #c3c6cf #e8e7e4 #ffffff",
    flame="#401a1c #76301f #ab4a21 #d96f2c #f29a4d #fccb8c",
    foil="#37210f #684315 #9c6a1d #cc9833 #eec45d #fff0ae",
    panel="#0b1030 #141d52 #1f2f7d #2f4aa8 #5577cf #9cb9f0",
    dust="#1a1826 #383548 #57546a #7a788b #a5a3b2 #d6d4dc",
    frost="#17324a #265676 #3f8bad #76c2d8 #b4e6ef #f2ffff",
)

FLOOR = 11  # how high one floor is, as in the city


# ---------- the walls ----------

def lit(light):
    """How a window looks for a number from 0 to 1, for every state, as in the city: warm where somebody is at work, dark where nobody is."""
    warm = {"amber": (("amber", 1), ("amber", 0), ("glass", 0)), "sky": (("glass", 0), ("sky", 1), ("amber", 1)), "paper": (("paper", 1), ("amber", 1), ("amber", 0))}[light]
    on = lambda v: warm[0] if v > .62 else warm[1] if v > .34 else warm[2] if v > .24 else ("navy", -1)
    return {**looks("sky"), "on": on, "on2": on, "on3": on, "off": lambda v: ("panel", -1) if v > .8 else ("navy", -1)}


def ports(gap, r, look, seed, mid=5.6, square=False, bands=()):
    """Round windows with a rim in a wall, `gap` apart and `r` large. `bands` are (from, to, colour, steps) that run round the wall."""
    def skin(wall, along, length, z):
        n = max(1, int((length - 1.5) // gap))
        a = along - (length - n * gap) / 2
        cell = np.floor(a / gap)
        u, v = a - (cell + .5) * gap, z - mid
        d = np.maximum(np.abs(u), np.abs(v)) if square else np.hypot(u, v)
        fits = (cell >= 0) & (cell < n)
        glass, rim = fits & (d < r), fits & (d < r + 1.1) & (d >= r)
        name, step = np.full(z.shape, NAMES.index("shell")), np.zeros(z.shape, int)
        on = glass | rim
        for lo, hi, ramp, k in bands:
            m = (z >= lo) & (z < hi) & ~on
            name[m], step[m], on = NAMES.index(ramp), k, on | m
        name[rim], step[rim] = NAMES.index("shell"), -2
        for c in np.unique(cell[glass]):
            ramp, k = look(float(noise(int(c), wall, seed)))
            m = glass & (cell == c)
            name[m], step[m] = NAMES.index(ramp), k
        return on, name, step
    return skin


def wall_at(points, x=24):
    """How far towards us an outline comes at `x`, which is where its door goes."""
    inside = lambda y: all((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) >= 0 for p, q in zip(points, points[1:] + points[:1]))
    return next(y for y in np.arange(52, 0, -.25) if inside(y))


def airlock(s, y, x=24):
    """The way in: a round-shouldered lock that stands out of the wall, with a heavy door and a light over it."""
    s.box(x - 7, y - 6, 0, 14, 10, 11, "shell", lit=0).box(x - 6, y - 6, 11, 12, 9.4, 1.6, "flame", lit=0)
    s.box(x - 4.4, y + 4, 1, 8.8, .2, 8.4, "flame", lit=0, line=False).box(x - 3.4, y + 4.2, 1, 6.8, .2, 7.4, "navy", lambda f, a, b, z: np.where(np.abs(a - x) < .5, -1, np.where((np.abs(z - 5.6) < 1.3) & (np.abs(a - x) > 1), 3, 0)), 0, line=False)
    return s.dot(x, y + 4.4, 10, "amber", 5).dot(x - 1, y + 4.4, 10, "amber", 5)


# Which floor has which turn is in looks.js, and so are the same shapes in 3D.
def style(name, shape, light, turns=1, wall="shell", lift=0, smooth=True, gap=9, r=2.7, square=False, mid=5.6, bands=(), extra=None, foot=None, foot_ramp="shell", front=24, roof=None):
    """A building: `shape(k, o)` is the outline of floor k, `o` outside the wall. `extra(s, k)` adds to a floor, and `roof(s, k)` stands on top."""
    for k in range(turns):
        for j, (state, look) in enumerate(lit(light).items()):
            s = Sprite(f"{name}-{state}-{k}", (3, 3)).prism(shape(k, 0), 0, FLOOR, wall, lift, ports(gap, r, look, len(name) * 91 + k * 40 + j * 17, mid, square, bands), smooth, line=False)
            if extra:
                extra(s, k)
            keep(s)
        s = Sprite(f"{name}-roof-{k}", (3, 3)).prism(shape(k, 1), 0, 2, "shell", 0, smooth=smooth).prism(shape(k, -1.4), 2, .1, "steel", lit=0, line=False)
        roof(s, k)
        keep(s)
    out = (foot or shape)(0, 1.5)
    s = Sprite(f"{name}-base", (3, 3)).prism(out, 0, 14, foot_ramp, -1 if foot_ramp == "shell" else 0, ports(10, 3, lit(light)["on"], 60 + len(name), 7, bands=((0, 2.4, "steel", -2), (12, 14, "flame", 0))), smooth)
    keep(airlock(s, wall_at(out, front) - 1, front))


def mast(s, x, y, z, h, ramp="shell"):
    return s.box(x - .5, y - .5, z, 1, 1, h, ramp, lit=0).dot(x, y, z + h + 1, "red", 4).dot(x, y, z + h + 2, "red", 4)


def dish(s, x, y, z, r):
    """A dish that looks up and to the left, on a stem."""
    s.box(x - 1, y - 1, z, 2, 2, r * .8, "steel", lit=0).ball(x, y, z + r * 1.25, r, "shell", rz=r * .8, lit=0).ball(x - .5, y + 1.7, z + r * 1.5, r * .78, "steel", rz=r * .56, lit=0, line=False)
    return s.box(x - .4, y + 1.6, z + r * 1.5, .9, .9, r * .9, "flame", lit=1)


# Rounded modules, one on the other, with an orange belt round each.
def hab_roof(s, k):
    s.prism(rounded(11, 37, 9), 2, 5, "shell", 0, smooth=True).tube(18, 30, 7, 4, 3, "flame", lit=0).box(27, 14, 7, 7, 7, 4, "steel", lit=0)
    mast(s, 18, 17, 7, 13)


style("lunahab", lambda k, o: rounded(4 - o, 44 + o, 13), "amber", gap=9.4, r=2.9, bands=((0, 1.6, "flame", 0),), roof=hab_roof)


# A tall tank with ribs.
def can_roof(s, k):
    s.tube(24, 24, 2, 16, 3, "foil", lit=0).tube(24, 24, 5, 12, 2, "shell", lit=0)
    dish(s, 24, 24, 7, 9)


style("lunacan", lambda k, o: ring(64, 20 + o), "sky", gap=10.4, r=2.5, bands=((0, 1.3, "steel", -1), (9.4, 11, "foil", 0)), extra=lambda s, k: s.prism(ring(64, 21.4), 0, 1.6, "steel", 0, smooth=True, line=False), roof=can_roof)


# An observatory: eight sides, and a dome with a slit in it.
def scope(s, k):
    slit = lambda f, x, y, z: np.where((np.abs((x - 24) - (y - 24) * .35 - 1) < 2.6) & (y > 20) & (z > 9), -9, np.where(np.abs(np.abs((x - 24) - (y - 24) * .35 - 1) - 3.1) < .6, -2, 0))
    s.tube(24, 24, 2, 17, 4, "steel", lambda f, x, y, z: -1 * (np.floor(z) % 2 == 0), 0).ball(24, 24, 6, 16, "shell", lit=1, rz=15, tex=slit)
    s.box(23.6, 31, 15, 2.4, 6, 2.4, "foil", lit=0)


style("lunaobs", lambda k, o: ring(8, 21.5 + o, 22.5), "paper", wall="steel", lift=1, smooth=False, gap=7.4, r=2.5, square=True, bands=((0, 1.4, "shell", 0),), foot_ramp="shell", roof=scope)


# A tower of gardens: a terrace of plants runs round every floor.
def terrace(s, k):
    s.prism(rounded(4.6, 43.4, 9), 0, 2, "shell", -1, smooth=True)
    for n in range(14):
        a, b = 9 + n % 7 * 4.6, 42 - .4 * (n % 7 in (0, 6))
        s.ball(*((a, b) if n > 6 else (b, a)), 2.2, 1.3 + .5 * noise(n, 5).item(), "leaf", lit=-1 + int(noise(n, 8).item() > .5), line=False)


def garden(s, k):
    s.prism(rounded(9, 39, 10), 2, 2, "palm", 0, smooth=True)
    for x, y, q in ((16, 17, 4), (27, 14, 3.4), (33, 24, 4), (18, 30, 3.4), (28, 32, 4), (24, 23, 3)):
        s.ball(x, y, 6.4, q, "leaf", rz=q, lit=0)
    ribs = lambda f, x, y, z: np.where((np.floor(x) % 9 == 0) | (np.floor(y) % 9 == 0), 1, 0)
    s.box(8.4, 8.4, 4, 1, 1, 9, "shell").box(38.6, 8.4, 4, 1, 1, 9, "shell").box(8.4, 38.6, 4, 1, 1, 9, "shell").box(38.6, 38.6, 4, 1, 1, 9, "shell")
    for a in (8.4, 23.5, 38.6):
        s.box(8.4, a, 13, 31.2, 1, 1, "shell", ribs, 0).box(a, 8.4, 13, 1, 31.2, 1, "shell", ribs, 0)


style("lunagarden", lambda k, o: rounded(8 - o, 40 + o, 9), "sky", gap=7.6, r=2.4, square=True, mid=6.9, extra=terrace, foot=lambda k, o: rounded(6 - o, 42 + o, 10), roof=garden)


# Six sides in gold foil, with wings of solar panels on the roof.
def wings(s, k):
    s.tube(24, 24, 2, 9, 4, "steel", lit=0).box(23, 23, 6, 2, 2, 11, "shell", lit=0)
    cells = lambda f, x, y, z: np.where((np.floor(x) % 6 == 0) | (np.floor(y) % 7 == 0), 2, 0)
    s.box(2, 14, 15, 18, 20, 1.2, "panel", cells, 0).box(28, 14, 15, 18, 20, 1.2, "panel", cells, 0).box(20, 23, 15, 8, 2, 1, "shell", lit=0)
    mast(s, 24, 24, 17, 8)


crease = lambda s, k: s.prism(ring(6, 22.6, 30), 0, 1.4, "foil", -2, line=False)
style("lunafoil", lambda k, o: ring(6, 21.5 + o, 30), "amber", wall="foil", lift=-1, smooth=False, gap=8, r=2.5, extra=crease, foot=lambda k, o: ring(6, 22.5 + o, 30), foot_ramp="shell", roof=wings)


# Long modules laid across each other: every other floor goes the other way.
def crossed(k, o):
    w, d = ((3, 9), (9, 3))[k % 2]
    return [(48 - w + o, 48 - d + o), (w - o, 48 - d + o), (w - o, d - o), (48 - w + o, d - o)]


def caps(s, k):
    """The ends of a module are orange, and it has a rail along its top where the next one leaves it bare."""
    for a in (3, 42):
        s.box(*((a, 8.6, 0, 3, 30.8, FLOOR) if k % 2 == 0 else (8.6, a, 0, 30.8, 3, FLOOR)), "flame", lambda f, x, y, z: -1 * (np.floor(z) % 4 == 0), 0, line=False)


def tanks(s, k):
    s.box(12, 12, 2, 24, 24, 3, "steel", lit=0)
    for x in (17, 27):
        s.box(x - 3.6, 13, 5, 7.6, 22, 1, "steel", lit=-1)
        for q in range(4):
            s.ball(x, 17 + q * 5, 9.4, 4.2, "foil" if x < 20 else "shell", ry=3.4, lit=0, line=False)
    mast(s, 34, 15, 5, 14)


style("lunacross", crossed, "sky", turns=2, smooth=False, gap=9.6, r=2.7, bands=((0, 1.2, "steel", 0), (9.8, 11, "steel", 1)), extra=caps, foot=lambda k, o: rounded(5 - o, 43 + o, 6), roof=tanks)


# Saucers: every floor is a disc with a wide brim.
def brim(s, k):
    s.prism(ring(64, 20.4), 0, 1.4, "shell", -1, smooth=True, line=False).prism(ring(64, 22.6), 1.4, 2, "flame", 0, smooth=True, line=False).prism(ring(64, 20.4), 3.4, .8, "shell", 0, smooth=True, line=False)


def saucer(s, k):
    s.ball(24, 24, 2, 19, "shell", lit=0, rz=8).tube(24, 24, 8, 6, 3, "flame", lit=0).tube(24, 24, 11, 3.4, 4, "shell", lit=0)
    s.box(23.5, 23.5, 15, 1, 1, 9, "steel", lit=1).ball(24, 24, 25, 2.2, "flame", lit=1)


style("lunadisk", lambda k, o: ring(64, 18 + o), "amber", gap=7.8, r=2.3, mid=7.2, extra=brim, foot=lambda k, o: ring(64, 19 + o), roof=saucer)


# Blown up like a cushion, floor on floor, with straps round it.
def cushion(s, k):
    straps = lambda f, x, y, z: np.where(np.floor((np.arctan2(y - 24, x - 24) + np.pi) / np.pi * 8 + .5) != np.floor((np.arctan2(y - 24, x - 24) + np.pi) / np.pi * 8 + .36), -2, 0)
    s.ball(24, 24, 5.4, 22.6, "shell", rz=7.2, lit=0, tex=straps, line=False)


# Slim as a rocket, with four fins.
def fins(s, k):
    for x, y, w, d in ((3, 22, 7, 4), (38, 22, 7, 4), (22, 3, 4, 7), (22, 38, 4, 7)):
        s.box(x, y, 0, w, d, FLOOR, "flame", lit=0, line=False)


def nose(s, k):
    for q, (r, h) in enumerate(((14.6, 4), (12.6, 4), (10, 4), (7, 4), (4, 4))):
        s.tube(24, 24, 2 + 4 * q, r, h, "flame" if q > 2 else "shell", lit=0)
    s.box(23.5, 23.5, 22, 1, 1, 9, "steel", lit=1).dot(24, 24, 32, "red", 4).dot(24, 24, 33, "red", 4)


style("lunaspire", lambda k, o: ring(64, 16 + o), "paper", gap=8.8, r=2.7, bands=((9.6, 11, "steel", 0),), extra=fins, foot=lambda k, o: ring(64, 19 + o), roof=nose)


# ---------- the data center ----------

# A cold vault, as deep space is where heat can go: a dark hall with white ribs, frost along its edges, and radiators on the roof. Its gauges are where
# those of every data center are, see city.py.
GAUGES = (("cpu", "teal"), ("gpu", "plum"), ("ram", "navy"), ("disk", "amber"))
hull = lambda f, x, y, z: np.where(np.floor(x if f == LEFT else y) % 7 == 3, 2, -1 * (np.floor(z) % 5 == 0))
for hot in (False, True):
    edge = "red" if hot else "frost"
    s = Sprite(f"lunavault{'-hot' if hot else ''}", (3, 3)).box(2, 2, 0, 44, 44, 4, "shell", lit=-1)
    s.box(3, 3, 4, 42, 42, 26, "navy", hull, 0, line=False)
    for x, y in ((3, 42), (42, 42), (42, 3)):  # white posts at the corners
        s.box(x, y, 4, 3.4, 3.4, 26, "shell", lit=0, line=False)
    s.box(45, 7, 4, .6, 10, 15, "shell", lit=0, line=False).box(45.6, 8, 4, .1, 8, 13, "frost", lambda f, x, y, z: np.where(np.floor(y) == 12, -3, 0), 1, line=False)
    keep(s.box(3, 45, 26.5, 42, .5, 2, edge, lit=1, line=False).box(45, 3, 26.5, .5, 42, 2, edge, lit=2, line=False))
for i, (kind, ramp) in enumerate(GAUGES):
    for hot in (False, True):
        for level in range(7):
            s = Sprite(f"lunavault-{kind}-{'hot-' if hot else ''}{level}", (3, 3), outline=False)
            s.box(5.5 + i * 9.7, 45, 6.5, 8, .3, 19, "black", lit=-1, line=False).box(45, 38.6 - i * 6, 6.5, .3, 5, 19, "black", lit=0, line=False)
            for row in range(6):
                on = row < level
                r, k = ("red" if hot else ramp) if on else "black", 1 if on else 0
                s.box(6.3 + i * 9.7, 45.3, 7.5 + row * 3, 6.4, .2, 2, r, lit=k, line=False).box(45.3, 39.2 - i * 6, 7.5 + row * 3, .2, 3.8, 2, r, lit=k + 1, line=False)
            keep(s)
for many in range(5):  # storeys added while chats are running things, with a light for each
    for failed in (0, 1):
        s = Sprite(f"lunavault-up-{many}-{failed}", (3, 3)).box(3, 3, 0, 42, 42, 14, "navy", hull, 0, line=False)
        for x, y in ((3, 42), (42, 42), (42, 3)):
            s.box(x, y, 0, 3.4, 3.4, 14, "shell", lit=0, line=False)
        for i in range(4):
            r, k = ("frost", 1) if i < many else ("black", 0)
            s.box(7.5 + i * 8.7, 45, 3.5, 6, .3, 6, r, lit=k, line=False).box(45, 37.6 - i * 6, 3.5, .3, 4.4, 6, r, lit=k + 1 if i < many else 0, line=False)
        edge = "red" if failed else "frost"
        keep(s.box(3, 45, 11.5, 42, .5, 2, edge, lit=1, line=False).box(45, 3, 11.5, .5, 42, 2, edge, lit=2, line=False))
for turn in (0, 1):  # radiators, whose pipes glow by turns
    s = Sprite(f"lunavault-roof-{turn}", (3, 3)).box(2, 2, 0, 44, 44, 2, "shell", lit=0).box(4, 4, 2, 40, 40, .1, "steel", lit=-1, line=False)
    for k in range(6):
        s.box(6 + k * 6.4, 6, 2, 2, 36, 1.4, "frost", lit=1 if (k + turn) % 2 else -2, line=False)
        s.box(6.4 + k * 6.4, 6, 3.4, 1.2, 36, 9, "shell", lambda f, x, y, z: np.where(f == RIGHT, np.where(np.floor(y) % 6 == 0, -1, 1) - (z < 5.5), 0), 0)
    keep(s.box(5, 42.4, 2, 38, 2.4, 3, "flame", lit=0))


# ---------- small ones ----------

def barrel(s, x, y, long, r, ramp="shell", tex=None, lit=0, z=0):
    """Half a cylinder that lies along x, in layers."""
    for q in range(r):
        w = (r * r - q * q) ** .5
        s.box(x, y - w, z + q, long, 2 * w, 1, ramp, tex or (lambda f, x, y, z: np.where((f == TOP) | (f == LEFT), -1 * (np.floor(x) % 6 == 0), 0)), lit, line=False)
    return s


def hatch(s, x, y, z=0, ramp="dust"):
    """A small door on a wall that faces x."""
    return s.box(x, y - 3, z, .3, 6, 7.5, ramp, lit=1, line=False).box(x + .3, y - 2, z, .1, 4, 6.4, "panel", lit=0, line=False)


# The inks 'solar 3' and 'sky 4' are their windows, and nothing else on them has those: see looks.js.
def pane(s, x, y, z, w, side):
    return s.box(*((x, y, z, w, .1, 3) if side == LEFT else (x, y, z, .1, w, 3)), "sky", lit=1 if side == LEFT else 2, line=False)


# They're dull on purpose, as are the trees: what's bright are the offices, so they come first.
s = Sprite("luna-low-vault", (3, 3))  # two barrel vaults half under dust
for y in (11, 30):
    s.ball(18, y, 0, 21, "dust", lit=0, ry=12, rz=7, line=False)
    barrel(s, 2, y, 36, 9, "steel")
    s.box(38, y - 8.5, 0, 1.4, 17, 2, "dust", lit=0, line=False)
    hatch(s, 38.2, y)
    for x in (8, 17, 26):
        pane(s, x, y + 8.2, 4, 4, LEFT)
keep(s)
s = Sprite("luna-low-green", (3, 3))  # greenhouses
geo = lambda cx, cy, r: lambda f, x, y, z: np.where((np.abs((x - cx + y - cy + 60) % 7 - 3) < .55) | (np.abs((x - cx - y + cy + 60) % 7 - 3) < .55), 1, -1 * (noise(np.floor(x / 3), np.floor(y / 3), np.floor(z / 3)) > .5))
for x, y, r in ((14, 14, 13), (31, 31, 9), (32, 9, 7), (9, 33, 7)):
    s.tube(x, y, 0, r + 1, 2, "steel", lit=0).ball(x, y, 2, r, "moss", rz=r * .85, tex=geo(x, y, r), lit=0)
keep(s.box(22, 18, 0, 5, 10, 4, "steel", lit=0))
s = Sprite("luna-low-tanks", (3, 3))  # what they breathe and burn
for x, y, r, ramp in ((12, 12, 9, "steel"), (32, 12, 7.5, "dust"), (12, 32, 7.5, "dust"), (32, 32, 7.5, "steel")):
    s.tube(x, y, 0, r * .6, 5, "steel", lit=0).ball(x, y, 4 + r, r, ramp, lit=0, tex=lambda f, a, b, z, r=r: np.where(np.abs(z - 4 - r) < .8, -2, 0))
keep(s.box(11, 19, 3, 2, 8, 2, "dust", lit=0).box(18, 11, 3, 8, 2, 2, "dust", lit=0).box(31, 19, 3, 2, 8, 2, "dust", lit=0).box(18, 31, 3, 8, 2, 2, "dust", lit=0))
s = Sprite("luna-low-homes", (3, 3))  # printed out of dust, with a white lock in front of each
layers = lambda f, x, y, z: -1 * (np.floor(z) % 3 == 0)
for x, y, r in ((12, 11, 11), (31, 13, 8), (13, 31, 8.6), (32, 32, 8)):
    s.ball(x, y, 0, r, "dust", lit=1, rz=r * .95, tex=layers).box(x - 3, y + r * .5, 0, 6, r * .5 + 2, 5.4, "steel", lit=0).box(x - 2, y + r + 2, 0, 4, .1, 4.4, "dust", lit=0, line=False)
    s.tube(x, y, r * .85, 2.2, 1.6, "sky", lit=1)
keep(s)
s = Sprite("luna-low-power", (3, 3)).box(26, 26, 0, 13, 13, 8, "steel", lit=0).box(27, 39, 2, 4, .2, 4, "dust", lit=0, line=False)  # panels and what stores their power
pane(s, 33, 39, 3, 4, LEFT), pane(s, 39, 30, 3, 5, RIGHT)
cells = lambda f, x, y, z: np.where((np.floor(x) % 5 == 0) | (np.floor(y) % 6 == 0), 2, 0)
for x, y, w, d in ((2, 2, 18, 12), (22, 2, 18, 12), (2, 20, 18, 12)):
    s.box(x + w / 2 - 1, y + d / 2 - 1, 0, 2, 2, 5, "steel", lit=0).box(x, y, 5, w, d, 1.2, "navy", cells, 0)
keep(s)
s = Sprite("luna-low-lab", (3, 3))  # a long module on legs, and a dish
for x in (5, 31):
    for y in (7, 19):
        s.box(x, y, 0, 2, 2, 5, "steel", lit=0)
s.box(2, 4, 5, 36, 20, 11, "steel", lambda f, x, y, z: np.where(f == TOP, 0, -1 * (np.floor(x if f == LEFT else y) % 9 == 0)), 0).box(2, 4, 14, 36, 20, 1.6, "dust", lit=0, line=False)
for x in (8, 17, 26):
    pane(s, x, 24, 9, 4, LEFT)
for y in (8, 15):
    pane(s, 38, y, 9, 4, RIGHT)
dish(s, 13, 33, 0, 7)
keep(s.box(24, 28, 0, 12, 9, 6, "dust", lit=0))


# ---------- out on the dust ----------

def boulder(n, parts):
    s = Sprite(f"luna-rock-{n}")
    for x, y, z, r, k in parts:
        chips = lambda f, a, b, c, n=n, r=r: np.where(noise(np.floor(a / 3), np.floor(b / 3), np.floor(c / 2.6), n) > .8, -1, 0)
        s.ball(x, y, z, r, "dust", lit=k, rz=r * .8, ry=r * .9, tex=chips)
    keep(s)


for n, parts in enumerate((((8, 8, 1.6, 3.2, 1),), ((7, 7, 2.4, 4.8, 1), (11.5, 10, 1, 2.4, 1)), ((8, 8, 1, 2, 1), (4.6, 10, .8, 1.5, 0)), ((7, 6, 4, 7.4, 0), (12, 11, 2, 4, 1)), ((8, 6, 6, 6.6, 1), (5, 11, 2.4, 4.6, 0), (12.6, 9.6, 1.6, 3.4, 1)), ((8, 8, .8, 1.6, 0),))):
    boulder(n, parts)

s = Sprite("luna-lander", (3, 3))  # it brings people and stores
for x, y in ((9, 9), (37, 9), (9, 37), (37, 37)):
    s.tube(x, y, 0, 3, 1.4, "steel", lit=0).box(x - .8, y - .8, 1, 1.6, 1.6, 8, "foil", lit=0)
    s.box(min(x, 23), min(y, 23), 7, abs(x - 23) + 1, abs(y - 23) + 1, 1.4, "foil", lit=-1, line=False) if x == y else None
s.prism(ring(8, 14.6, 22.5, 23, 23), 6, 8, "foil", 0, lambda wall, a, length, z: (np.abs(a - length / 2) < 2.2, np.full(z.shape, NAMES.index("steel")), np.zeros(z.shape, int)))
s.prism(ring(8, 12, 22.5, 23, 23), 14, 12, "shell", 0, ports(9, 2.4, lit("amber")["on"], 7, 21)).tube(23, 23, 26, 8, 3, "shell", lit=0).tube(23, 23, 29, 4.6, 2, "flame", lit=0)
dish(s, 31, 17, 26, 4)
keep(mast(s, 17, 29, 26, 7))
s = Sprite("luna-first", (2, 2))  # the first one that ever came: only its lower half is left, and the flag
for x, y in ((3, 13), (23, 13), (13, 3), (13, 23)):
    s.tube(x, y, 0, 2, 1, "steel", lit=0).box(x - .6, y - .6, 1, 1.2, 1.2, 5, "foil", lit=0).box(min(x, 13) - .4, min(y, 13) - .4, 5, abs(x - 13) + .8, abs(y - 13) + .8, 1, "foil", lit=-1, line=False)
keep(s.prism(ring(8, 7.6, 22.5, 13, 13), 4, 6, "foil", 0).box(8, 11, 10, 9, 4, .8, "steel", lit=0).box(12.6, 21, 1, 1, .3, 8, "shell", lit=0, line=False))
s = Sprite("luna-flag").box(7.5, 7.5, 0, 1, 1, 17, "shell", lit=0).box(8.5, 7.6, 10, 11, .6, 7, "shell", lambda f, x, y, z: np.where((x < 13) & (z > 13), -9, 0), 1).box(8.5, 8.2, 13.4, 4.6, .2, 3.6, "panel", lit=1, line=False)
keep(s.box(13.2, 8.2, 15, 6, .2, 1, "red", lit=0, line=False).box(8.6, 8.2, 11.6, 10.6, .2, 1, "red", lit=0, line=False))
s = Sprite("luna-rocket", (2, 2))
for x, y, w, d in ((3, 14.6, 8, 2.8), (21, 14.6, 8, 2.8), (14.6, 3, 2.8, 8), (14.6, 21, 2.8, 8)):
    s.box(x, y, 2, w, d, 13, "flame", lit=0)
s.tube(16, 16, 1, 5, 4, "steel", lit=-1).tube(16, 16, 5, 8, 30, "shell", lambda f, x, y, z: np.where((z > 12) & (z < 16), -9, 0), 0).tube(16, 16, 11.9, 8.1, 4.2, "flame", lit=0)
for q, (r, h) in enumerate(((7.6, 4), (6.6, 4), (5.2, 4), (3.6, 4), (1.8, 4))):
    s.tube(16, 16, 35 + 4 * q, r, h, "flame" if q > 1 else "shell", lit=0)
for z in (20, 28):
    s.ball(20.8, 22.6, z, 2.6, "steel", lit=0, line=False).ball(21.4, 23.4, z, 1.9, "sky", lit=1, line=False)
keep(s)
rings = lambda f, x, y, z: np.where(np.abs(np.hypot(x - 40, y - 40) - 34) < 1.4, 3, np.where((np.abs(np.hypot(x - 40, y - 40) - 18) < 1) | ((np.abs(x - 40) < 1) & (np.abs(y - 40) < 11)) | ((np.abs(y - 40) < 1) & (np.abs(x - 40) < 11)), 2, -1 * (noise(np.floor(x / 5), np.floor(y / 5), 3) > .7)))
s = Sprite("luna-pad", (5, 5), outline=False).tube(40, 40, -1, 38, 2.6, "steel", rings, -2)
for k in range(12):
    a = k / 12 * 2 * np.pi
    s.box(40 + 36 * np.cos(a) - .8, 40 + 36 * np.sin(a) - .8, 1.6, 1.6, 1.6, 1.6, "amber", lit=1, line=False)
keep(s)
s = Sprite("luna-ear", (3, 3)).tube(20, 20, 0, 9, 4, "steel", lit=0).box(17, 17, 4, 6, 6, 12, "steel", lit=0)  # a big dish that listens
s.ball(20, 20, 30, 19, "steel", lit=0, rz=15).ball(18.6, 23.5, 34, 15.4, "steel", rz=11, lit=0, tex=lambda f, x, y, z: -1 * ((np.floor(x) % 6 == 0) | (np.floor(y) % 6 == 0)), line=False)
keep(s.box(18, 22, 34, 1.4, 1.4, 15, "steel", lit=0).ball(18.6, 22.6, 50, 2.2, "flame", lit=0))
s = Sprite("luna-panel", (2, 1)).box(15, 6, 0, 2, 2, 8, "steel", lit=0)  # it's turned towards the sun, on the left
for k in range(7):
    s.box(2, 2 + k * 1.6, 13 - k * 1.3, 28, 1.7, 1.3, "navy", lambda f, x, y, z, k=k: np.where((np.floor(x) % 7 == 2) | (k in (0, 6)), 2, 0), 0, line=False)
keep(s)
s = Sprite("luna-digger", (3, 3)).box(6, 14, 1, 26, 14, 5, "black", lambda f, x, y, z: -1 * (np.floor(x) % 3 == 0), 2).box(8, 13, 6, 22, 16, 8, "flame", lit=0).box(10, 15, 14, 9, 12, 7, "shell", lit=0)
pane(s, 12, 27, 16, 5, LEFT), pane(s, 19, 18, 16, 6, RIGHT)
wheel = lambda f, x, y, z: np.where(np.floor(np.arctan2(z - 9, x - 44) / (np.pi / 6)) % 2 == 0, -2, 0)
for k in range(5):
    s.box(28 + k * 3, 19, 12 - k * .8, 4, 3, 3, "foil", lit=0, line=False)
keep(s.ball(44, 21, 9, 9, "steel", ry=2, tex=wheel, lit=1).ball(44, 22.4, 9, 3, "flame", ry=1.4, lit=0))
keep(Sprite("luna-heap", (2, 2)).ball(16, 16, 0, 13, "dust", rz=8, lit=0, tex=lambda f, x, y, z: -1 * (noise(np.floor(x), np.floor(y), np.floor(z)) > .8)))
s = Sprite("luna-drill", (2, 2))  # it goes down for ice
for x, y in ((5, 5), (25, 5), (5, 25), (25, 25)):
    s.box(x, y, 0, 2, 2, 12, "shell", lit=0)
s.box(4, 4, 12, 24, 24, 2.4, "steel", lit=0).box(13.5, 13.5, 0, 5, 5, 12, "frost", lit=0).box(12, 12, 14.4, 8, 8, 26, "flame", lambda f, x, y, z: np.where((np.floor((x if f == LEFT else y) + z) % 6 < 2), -2, 0), 0).box(11, 11, 40, 10, 10, 3, "shell", lit=0)
keep(mast(s, 16, 16, 43, 5))
keep(Sprite("luna-mast").box(7.4, 7.4, 0, 1.2, 1.2, 15, "steel", lit=1).box(6, 6, 15, 4, 4, 2, "amber", lit=2))  # a floodlight
keep(Sprite("luna-crates").box(1, 2, 0, 7, 7, 6, "flame", lit=0).box(9, 1, 0, 6, 6, 5, "shell", lit=0).box(5, 9, 0, 6, 6, 5, "foil", lit=0).box(2, 3, 6, 5, 5, 4, "shell", lit=0))


# ---------- what drives and walks ----------

from city import heading  # noqa: E402


def rover(s, away):
    """An open frame on six wheels with a bubble for a cab."""
    for x in (2.5, 8, 13.5):
        s.ball(x, 3.4, 2.2, 2.2, "black", ry=.8, lit=1).ball(x, 12.6, 2.2, 2.2, "black", ry=.8, lit=2)
    s.box(1, 4.4, 3, 14, 7.2, 2, "shell", lit=0)
    a, b = (3.6, 10.6) if away else (10.8, 3)
    s.box(b - 1.6, 5, 5, 6, 6, 3, "foil", lit=0).ball(a, 8, 5.6, 4, "sky", rz=4.4, ry=3.6, lit=0).box(a - 3.4, 5, 5, 6.8, 6, 1, "flame", lit=0, line=False)
    lamp = ("red", 3) if away else ("amber", 5)
    return s.dot(15.2, 9.8, 4.4, *lamp).dot(15.2, 6, 4.4, *lamp)


def truck(s, away):
    """It takes dust from the digger to the works."""
    s.foot = (2, 1)
    for x in (4, 11, 18, 25):
        s.ball(x, 13.6, 2.8, 2.8, "black", ry=.8, lit=2)
    s.box(1, 3, 3, 26, 10, 3, "steel", lit=0)
    a = 1 if away else 20
    s.box(8.4 if away else 1, 3, 6, 18, 10, 5, "flame", lit=0).ball(17 if away else 10, 8, 11, 7.6, "dust", ry=4, rz=2.6, lit=0).box(a, 3.6, 6, 6.4, 8.8, 8, "shell", lit=0)
    if not away:
        s.box(26.4, 4.4, 9, .1, 7.2, 3.6, "sky", lit=1, line=False)
    lamp = ("red", 3) if away else ("amber", 5)
    return s.dot(27.4, 11.6, 4.4, *lamp).dot(27.4, 4.6, 4.4, *lamp)


def cart(ramp):
    """A small electric cart, for inside."""
    def draw(s, away):
        for x in (4, 11.4):
            s.ball(x, 11.2, 1.4, 1.4, "black", ry=.6, lit=1)
        s.box(1.6, 5, 1.4, 12.4, 6, 2.2, ramp, lit=0)
        for x in (3, 11.6):
            s.box(x, 5.2, 3.6, .7, .7, 5, "shell", lit=0, line=False).box(x, 10, 3.6, .7, .7, 5, "shell", lit=0, line=False)
        s.box(5, 6, 3.6, 4, 4, 2.4, "navy", lit=1, line=False).box(2, 4.8, 8.4, 11, 6.4, 1, "shell", lit=0)
        lamp = ("red", 3) if away else ("amber", 5)
        return s.dot(14.2, 9.6, 2.6, *lamp).dot(14.2, 6, 2.6, *lamp)
    return draw


heading("luna-rover", rover)
heading("luna-truck", truck)
heading("luna-cart", cart("flame"))
heading("luna-van", cart("teal"))
for i, stripe in enumerate(("red", "panel", "flame", "teal")):
    for k in (0, 1):  # an astronaut in a suit with a gold visor and a pack on the back
        s = Sprite(f"luna-suit-{i}-{k}").box(6.4, 7, 0, 1.4, 2, 3.6 + k, "shell", lit=0).box(8.4, 7, 0, 1.4, 2, 4.6 - k, "shell", lit=-1).box(6, 6.4, 3.6 + k * .5, 4.2, 3.4, 4.2, "shell", lit=0).box(6, 9.8, 5.4 + k * .5, 4.2, .1, 1, stripe, lit=1, line=False)
        s.box(6.6, 5, 4 + k * .5, 3, 1.6, 4.4, "steel", lit=0)
        keep(s.ball(8.1, 8.1, 10 + k * .5, 2.5, "shell", lit=0).ball(8.5, 9.2, 10 + k * .5, 1.8, "foil", lit=0, line=False))
for i, (suit, hair) in enumerate((("flame", "black"), ("panel", "wood"), ("shell", "amber"), ("teal", "black"))):
    for k in (0, 1):  # and people inside, in overalls
        keep(Sprite(f"luna-crew-{i}-{k}").box(7.2, 7.2, 1 + k * .6, 1.6, 1.6, 3, suit, lit=-1).box(6.8, 6.8, 4 + k * .6, 2.4, 2.4, 3.2, suit, lit=0).ball(8, 8, 8.6 + k * .6, 1.5, "skin1").ball(7.7, 7.7, 9.2 + k * .6, 1.5, hair))


# ---------- what grows inside ----------

planter = lambda s, w, d: s.box(8 - w / 2, 8 - d / 2, 0, w, d, 3, "steel", lit=0).box(8 - w / 2 + 1, 8 - d / 2 + 1, 3, w - 2, d - 2, .1, "wood", lit=-1, line=False)
keep(planter(Sprite("luna-tree-0"), 9, 9).box(7.4, 7.4, 3, 1.2, 1.2, 4, "wood").ball(8, 8, 11, 5, "moss", lit=0, rz=5.4).ball(6.8, 9, 14, 3.2, "moss", lit=1))
keep(planter(Sprite("luna-tree-1"), 9, 9).box(7.4, 7.4, 3, 1.2, 1.2, 4, "wood").ball(8, 8, 10.6, 4.6, "moss", lit=-1, rz=4.8).ball(7, 9, 13, 2.8, "moss", lit=0))
keep(planter(Sprite("luna-tree-2"), 8, 8).box(7.4, 7.4, 3, 1.2, 1.2, 3, "wood").ball(8, 8, 8, 3.6, "moss", lit=0, rz=3.4).ball(8, 8, 12, 2.9, "moss", lit=0, rz=3).ball(8, 8, 15.4, 1.9, "moss", lit=1, rz=2.4))
s = Sprite("luna-bed").box(0, 3, 0, 16, 10, 2.4, "steel", lit=0)
for k in range(4):
    for j in range(2):
        s.ball(2.6 + k * 3.6, 5.6 + j * 4.6, 3.4, 1.9, "moss", lit=0 if (k + j) % 3 else 1, line=False)
keep(s)
keep(Sprite("luna-pool").tube(8, 8, 0, 8, 2, "steel", lit=0).tube(8, 8, 1.9, 6.4, .2, "sky", lambda f, x, y, z: 1 * (np.floor(x - y) % 5 == 0), -1).tube(8, 8, 2, 1, 3, "shell", lit=0))


# ---------- what goes through the city ----------

# A tube on stilts for the metro. The parts are those of metro.py, and stand in the same places. Its glass is drawn by the page, see dome.js.
DECK, TOPS, LONG = 24, 27, 36  # how high the track's underside and top are, and how long one car is
strip = lambda f, x, y, z: np.where(f == TOP, np.where(np.abs(y - 8) < 1.2, -4, np.where((np.abs(y - 8) > 4.4) & (np.floor(x) % 8 < 3), 1, 0)), np.where(z < DECK + 1, -2, 0))
keep(Sprite("lunarail-track", outline=False).box(0, 1, DECK, 16, 14, TOPS - DECK, "shell", strip, -2, line=False).box(0, 15, DECK + 1, 16, .1, 1, "frost", lit=1, line=False))
keep(Sprite("lunarail-pier").tube(8, 8, 0, 4, 2, "steel", lit=-1).tube(8, 8, 2, 2, 18, "shell", lit=-1).box(5.6, 2, 20, 4.8, 12, 4, "steel", lit=-1))
s = Sprite("lunarail-station", (5, 1))
for x in (6, 34, 50):
    s.box(x, 5, 0, 3, 4, 25, "shell", lit=-1)
edge = lambda f, x, y, z: np.where((f == TOP) & (y < 2) & (np.floor(x / 3) % 2 == 0), -2, -1 * ((f == TOP) & (np.floor(x) % 8 == 0)))
s.box(0, 0, 25, 72, 14, 4, "shell", edge, -1).box(0, 0, 29, 72, 1.6, .1, "flame", lit=0, line=False).box(0, 14, 26, 58, .3, 2, "flame", lit=0, line=False)
for k in range(9):  # moving stairs come down towards us
    s.box(59, 14 + 3 * k, 0 if k > 6 else 26 - 3 * k - 5, 12, 3, 3 if k == 8 else 6 if k == 7 else 5, "steel", lambda f, x, y, z: np.where((f == TOP) & ((x < 61) | (x > 69)), 2, 0), 0)
s.box(16, 9, 29, 12, 3, 1.4, "flame", lit=0).box(36, 8.6, 29, 4, 4, 9, "shell", lit=0).box(37, 12.7, 31, 2, .1, 5, "frost", lit=1, line=False)  # a bench, and what tells you when the next one comes
s.box(66, 40, 0, 1.4, 1.4, 21, "steel", lit=0).box(60, 40, 21, 13, 1.6, 12, "panel", lit=0)
for z, row in enumerate(reversed(("#.....#", "##...##", "###.###", "#.###.#", "#..#..#", "#.....#", "#.....#", "#.....#"))):  # the same M as elsewhere
    for k, on in enumerate(row):
        if on == "#":
            s.dot(63 + k, 41.7, 23.2 + z, "paper", 5)
keep(s)


def cars(name, body, belt, ry, rz, windows):
    """A train of two: `body` is the layers of its hull, `belt` the colour round it, and `windows` how far apart, long and high they are."""
    for part in ("car", "front", "back"):
        s, near = Sprite(f"{name}-{part}", (2, 1)), part != "car"
        a, b = (0, LONG - 8) if near else (8, LONG)
        nose = (lambda f, x, y, z: np.where((x > LONG - 6) & (z > TOPS + 4) & (z < TOPS + 9), -9, 0)) if near else (lambda f, x, y, z: np.zeros(x.shape, int))
        s.box(1, 5, TOPS, LONG - 2, 6, 1, "navy", lit=0, line=False).ball(b if near else a, 8, TOPS + 1 + rz, 8, "shell", 0, ry=ry, rz=rz, tex=nose)
        for y, z, h, k in body:
            s.box(a, y, TOPS + z, b - a, 16 - 2 * y, h, "shell", lambda f, x, y, z: -1 * (np.floor(x) % 12 == 0), k, line=False)
        edge = min(y for y, *_ in body)
        s.box(a, 16 - edge, TOPS + 2.6, b - a, .1, 1.6, belt, lit=0, line=False)
        gap, wide, high = windows
        for q in range(int((b - a - 2) // gap)):
            s.box(a + 1.6 + q * gap, 16 - edge, TOPS + 5.6, wide, .1, high, "amber", lit=1, line=False)
        if near:
            lamp = ("amber", 5) if part == "front" else ("red", 4)
            s.dot(LONG - 1.2, 11, TOPS + 3.4, *lamp).dot(LONG - 1.2, 5, TOPS + 3.4, *lamp)
        keep(s)


cars("lunarail", ((4.4, 1, 1.2, -2), (3.4, 2.2, 1.2, 0), (2.8, 3.4, 5.6, 0), (3.6, 9, 1.4, 0), (4.8, 10.4, 1.2, 0)), "flame", 5.2, 5.6, (5, 3, 3))
cars("lunamag", ((4.6, 1, 1.2, -2), (3.2, 2.2, 5, 0), (3.9, 7.2, 1.4, -1), (5.2, 8.6, 1.2, 0)), "frost", 4.8, 4.6, (9, 7.4, 1.6))


# A bridge high up between two buildings of one chat: a plain tube of steel, like all that joins things here, and its windows lit like theirs. It comes in two halves, for along x and y.
for look, (ramp, k) in {"on": ("amber", 1), "red": ("red", 2), "calm": ("sky", 0), "off": ("navy", 0)}.items():
    for half in (0, 1):
        s = Sprite(f"luna-bridge-x-{look}-{half}", (2, 1))
        for y, z, h, r, n in ((3.4, 0, 1.4, "steel", -1), (2, 1.4, 2, "steel", 0), (1.4, 3.4, 4.8, ramp, k), (2, 8.2, 1.4, "steel", 0), (3.6, 9.6, 1, "steel", 1)):
            s.box(0, y, z, 32, 16 - 2 * y, h, r, lambda f, x, y, z, r=r: np.where((np.floor(x) % 8 == 7) & (r == ramp), -2, 0), n, line=False)
        for x in (0, 10, 21, 30.4):
            for y, z, h in ((3, -.4, 1.8), (1.6, 1.4, 2), (1, 3.4, 4.8), (1.6, 8.2, 1.8), (3.2, 10, 1.2)):
                s.box(x, y, z, 1.6, 16 - 2 * y, h, "steel", lit=1, line=False)
        keep(s), keep(s.turned(f"luna-bridge-y-{look}-{half}"))
