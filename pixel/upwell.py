"""The Upwell: a dwarven town round an underground lake. Seven kinds of office in bronze and stone, each with a roof of its own in brass, copper or slate, its data center, the small
forges and huts between them, and what stands and drives in its streets. Plain shapes in few colours, like the archipelago's. What each is made of is said once more in
web/biomes/upwell/looks.js, for the view from a train. Every name begins with upw."""
import numpy as np

from city import A, B, FLOOR, STREET, heading, panes, ring, rounded
from engine import LEFT, RIGHT, TOP, Sprite, colours, noise
from tiles import both, keep

# Brass is the brightest and only for what's on top or round an edge. Walls are two steps down from it, so lit windows are what one sees first.
colours(
    dwarfbrass="#3a2412 #6a4519 #9c6c24 #cb9637 #ecc25a #fbe59c",
    dwarfbronze="#1d1712 #30261c #493929 #665138 #87704d #ad9670",
    dwarfstone="#202522 #333a35 #4c554d #69736a #8b9487 #b2b9a8",
    dwarfcopper="#2b1612 #4f281d #7d4129 #a95f3a #cd8857 #edb98a",
    dwarfgreen="#0f2b28 #1b4640 #2d675c #478c7d #74b29f #aed9c8",
    dwarfslate="#121b20 #1d2a30 #2b3c43 #3d525a #566f76 #7b9599",
    cavern="#0a2424 #0f3331 #174541 #215a52 #2f7366 #4b917f",
    gleam="#0d4746 #14776f #27b9a6 #63ecd0 #affdeb #effffb",
    furnace="#3a2113 #7a4317 #cf7d22 #ffb338 #ffd76a #fff2bd",
    coldpane="#0a1519 #101f24 #182d32 #223f43 #325557 #4d7371",
    alarm="#4a0f16 #8c1d22 #d93831 #ff5b45 #ff9070 #ffd3bd",
    allwell="#12371f #1e6831 #36a44a #66da6e #a3f29c #e2ffd9",
)


def box(s, x, y, z, w, d, h, ramp, lit=0, tex=None, line=False):
    return s.box(x, y, z, w, d, h, ramp, *([tex] if tex else []), lit=lit, line=line)


blocks = lambda f, x, y, z: -1 * ((np.floor(z) % 5 == 0) | ((np.floor((x if f == LEFT else y) + 4 * (np.floor(z / 5) % 2)) % 9 == 0))) * (f != TOP)
plates = lambda f, x, y, z: -1 * ((np.floor((x if f == LEFT else y)) % 8 == 0) & (f != TOP))
boards = lambda f, x, y, z: -1 * (np.floor(x if f == LEFT else y) % 4 == 0)
slates = lambda f, x, y, z: -1 * (np.floor(x if f == LEFT else y) % 5 == 0)
ribs = lambda cx, cy, many: lambda x, y, z: (np.floor((np.arctan2(y - cy, x - cx) / (2 * np.pi) + .5) * many * 4) % 4 == 0, _n("dwarfbrass"), -1)


def _n(name):
    from engine import NAMES
    return NAMES.index(name)


def looks():
    """How a floor's windows are lit, as (colour, steps) for a number from 0 to 1."""
    on = lambda v: ("furnace", 1 if v > .8 else 0) if v > .24 else ("coldpane", -1)
    return {"on": on, "on2": on, "on3": on,
            "off": lambda v: ("coldpane", 0 if v > .8 else -1),
            "red": lambda v: ("alarm", 1 if v > .6 else 0),
            "calm": lambda v: ("allwell", 1 if v > .6 else 0)}


def pane(s, side, a, at, z, w, h, pick):
    ramp, step = pick
    box(s, *((a, at, z) if side == LEFT else (at, a, z)), *((w, .1, h) if side == LEFT else (.1, w, h)), ramp, step + (side == RIGHT))


def row(s, look, lo, hi, at, z, w, gap, h, seed, sides=(LEFT, RIGHT), arched=False, frame=None):
    """A row of windows from `lo` to `hi` along the walls at `at`, with a frame round each or a round head."""
    n = int((hi - lo - 1 + gap) // (w + gap))
    start = lo + (hi - lo - n * (w + gap) + gap) / 2
    for i in range(n):
        a = start + i * (w + gap)
        for side in sides:
            pick = look(float(noise(i + int(lo), seed + 7 * (side == RIGHT))))
            if frame:
                u, v = a - .9, w + 1.8
                box(s, *((u, at, z - .9) if side == LEFT else (at, u, z - .9)), *((v, .2, h + 1.8) if side == LEFT else (.2, v, h + 1.8)), frame, 0)
            pane(s, side, a, at + (.2 if frame else 0), z, w, h, pick)
            if arched:
                pane(s, side, a + .9, at + (.2 if frame else 0), z + h, w - 1.8, 1.2, pick)


def belt(s, lo, hi, z, out, h, ramp, lit=0, line=False):
    box(s, lo - out, lo - out, z, hi - lo + 2 * out, hi - lo + 2 * out, h, ramp, lit, line=line)


def hip(s, x, y, z, w, d, levels, ramp, h=1.6, inx=2, iny=2, lit=0, tex=None):
    """A roof in steps, each a little smaller. With `inx` or `iny` 0 it has gables there."""
    for k in range(levels):
        box(s, x + k * inx, y + k * iny, z + k * h, w - 2 * k * inx, d - 2 * k * iny, h, ramp, lit - (k % 2), tex)


def dome(s, x, y, z, r, high, ramp="dwarfbrass", knob=True, many=12):
    """A dome of brass plates with a knob on it."""
    s.ball(x, y, z, r, ramp, lit=0, rz=high, half=True, skin=ribs(x, y, many) if ramp == "dwarfbrass" and r > 8 else None)
    if knob:
        s.tube(x, y, z + high - .6, max(1.3, r * .2), 2.4, "dwarfbrass", lit=0).ball(x, y, z + high + 3, max(1, r * .13), "dwarfbrass", lit=1, line=False)


def chimney(s, x, y, z, h, w=5, ramp="dwarfslate"):
    box(s, x, y, z, w, w, h, ramp, 0, blocks, line=True)
    box(s, x - .8, y - .8, z + h, w + 1.6, w + 1.6, 1.8, "dwarfbrass", -1, line=True), box(s, x + 1, y + 1, z + h + 1.8, w - 2, w - 2, .2, "furnace", -1)


def gate(s, y, x=24, w=9, h=8, side=LEFT, frame="dwarfbrass"):
    """A round-headed door with a furnace's light in it."""
    put = (lambda u, z, v, t, d, ramp, lit: box(s, u, y + d, z, v, .2, t, ramp, lit)) if side == LEFT else (lambda u, z, v, t, d, ramp, lit: box(s, y + d, u, z, .2, v, t, ramp, lit + 1))
    put(x - w / 2 - 1.3, 0, w + 2.6, h, 0, frame, 0), put(x - w / 2, h, w, 2.4, 0, frame, 0)
    put(x - w / 2, 0, w, h - .8, .2, "furnace", 0), put(x - w / 2 + 1.4, h - .8, w - 2.8, 1.5, .2, "furnace", 0), put(x - w / 2 + 2, 0, w - 4, h - 2.6, .4, "furnace", 1)


def gear(s, x, y, z, r, h=2, ramp="dwarfbrass", turn=0., lit=0):
    """A gear that lies flat."""
    for k in range(8):
        a = (k + turn) / 8 * 2 * np.pi
        box(s, x + np.cos(a) * r - 1.5, y + np.sin(a) * r - 1.5, z, 3, 3, h, ramp, lit)
    s.tube(x, y, z, r, h, ramp, lit=lit).tube(x, y, z + h, r * .62, .3, "dwarfbronze", lit=-1).tube(x, y, z + h, r * .26, 1.4, ramp, lit=1)
    for k in range(4):
        a = (k + turn) / 4 * 2 * np.pi
        for q in (.38, .52):
            box(s, x + np.cos(a) * r * q - .8, y + np.sin(a) * r * q - .8, z + h, 1.6, 1.6, .7, ramp, lit)


# ---------- the offices that can be joined ----------

class Style:
    """A square kind: `lo` to `hi` is where its walls stand. `floor` draws one, `bridge` the gallery that joins two."""
    def __init__(self, name, inset):
        self.name, self.lo, self.hi = name, A + inset, B - inset

    def build(self, floor, base, roof, bridge, over_roof):
        far = self.hi + STREET + 2 * (self.lo - A)
        for k, (state, look) in enumerate(looks().items()):
            s = Sprite(f"{self.name}-{state}", (3, 3))
            floor(s, look, len(self.name) * 90 + k * 17), keep(s)
            s = Sprite(f"{self.name}-over-x-{state}", (4, 3))
            bridge(s, look, self.hi, far, len(self.name) * 90 + k * 17 + 50), keep(s), keep(s.turned(f"{self.name}-over-y-{state}"))
        s = Sprite(f"{self.name}-base", (3, 3))
        base(s), keep(s)
        s = Sprite(f"{self.name}-roof", (3, 3))
        roof(s), keep(s)
        s = Sprite(f"{self.name}-over-x-under", (4, 3))  # what the gallery rests on
        box(s, self.hi, 14, 0, far - self.hi, 20, 2, "dwarfbrass", -1, boards), keep(s), keep(s.turned(f"{self.name}-over-y-under"))
        s = Sprite(f"{self.name}-over-x-roof", (4, 3))
        over_roof(s, self.hi - 1, far + 1), keep(s), keep(s.turned(f"{self.name}-over-y-roof"))


def gallery(wall):
    def draw(s, look, lo, far, seed):
        box(s, lo, 16, 0, far - lo, 16, FLOOR, wall, 0)
        row(s, look, lo, far, 32, 3, 4, 3, 5.4, seed, (LEFT,))
        for u in np.arange(lo, far, 14):
            box(s, u, 32, 0, 1.6, 1, FLOOR, "dwarfbrass", 0)
        box(s, lo, 32, 0, far - lo, .8, 1.4, "dwarfbrass", 0)
    return draw


def galleryroof(ramp, tex=None):
    def draw(s, lo, far):
        box(s, lo, 14, 0, far - lo, 20, 1.6, "dwarfbrass", 0)
        for k in range(3):
            box(s, lo, 15 + k * 3, 1.6 + k * 1.5, far - lo, 18 - k * 6, 1.5, ramp, -(k % 2), tex)
    return draw


# The guildhall: bronze between pillars of brass, under a great dome.
g = Style("upwguild", 2)


def guild(s, look, seed):
    lo, hi = g.lo, g.hi
    box(s, lo, lo, 0, hi - lo, hi - lo, FLOOR, "dwarfbronze", 0)
    row(s, look, lo + 4, hi - 4, hi, 2.6, 4.4, 4.2, 5, seed, arched=True)
    for u in np.linspace(lo - .4, hi - 2.6, 3):
        box(s, u, hi - 1, 0, 3, 2, FLOOR, "dwarfbrass", 0), box(s, hi - 1, u, 0, 2, 3, FLOOR, "dwarfbrass", 0)
    belt(s, lo, hi, 0, .8, 1.4, "dwarfbrass", 0)


def guild_base(s):
    lo, hi = g.lo, g.hi
    belt(s, lo, hi, 0, 2, 2.4, "dwarfstone", 0, True), box(s, lo, lo, 2.4, hi - lo, hi - lo, 11.6, "dwarfbronze", -1)
    for u in np.linspace(lo - .4, hi - 2.6, 5):
        if abs(u + 1.5 - 24) > 4:
            box(s, u, hi - 1, 2.4, 3, 2, 11.6, "dwarfbrass", 0, line=True), box(s, hi - 1, u, 2.4, 2, 3, 11.6, "dwarfbrass", 0, line=True)
    gate(s, hi + .4, w=10, h=9), gate(s, hi + .4, w=7, h=7, side=RIGHT)
    for k in range(2):
        box(s, 17, hi + 4 - 2 * k, 0, 14, 2, 1.2 + 1.2 * k, "dwarfbrass", 0)


def guild_roof(s):
    lo, hi = g.lo, g.hi
    belt(s, lo, hi, 0, 1.4, 2.4, "dwarfbrass", 0, True)
    for x, y in ((lo, lo), (lo, hi - 7), (hi - 7, lo), (hi - 7, hi - 7)):
        box(s, x, y, 2.4, 7, 7, 3.4, "dwarfbronze", 0, line=True), dome(s, x + 3.5, y + 3.5, 5.8, 3.6, 3.6)
    s.tube(24, 24, 2.4, 15, 5, "dwarfbronze", lambda f, x, y, z: -1 * (np.floor(np.arctan2(y - 24, x - 24) * 5) % 2 == 0), 0).tube(24, 24, 7.4, 15.8, 1.4, "dwarfbrass", lit=0)
    dome(s, 24, 24, 8.8, 14.6, 13)


g.build(guild, guild_base, guild_roof, gallery("dwarfbronze"), galleryroof("dwarfbrass", slates))

# The forge: blocks of stone with small windows, a steep roof of slate and two chimneys. At its foot a furnace stands open.
f_ = Style("upwforge", 0)


def forge(s, look, seed):
    lo, hi = f_.lo, f_.hi
    box(s, lo, lo, 0, hi - lo, hi - lo, FLOOR, "dwarfstone", -1, blocks)
    row(s, look, lo + 2, hi - 2, hi, 3, 5, 5, 5, seed, frame="dwarfbronze")
    for u in (lo, hi - 3):
        box(s, u, hi - 1, 0, 3, 1.6, FLOOR, "dwarfstone", 0), box(s, hi - 1, u, 0, 1.6, 3, FLOOR, "dwarfstone", 0)


def forge_base(s):
    lo, hi = f_.lo, f_.hi
    box(s, lo, lo, 0, hi - lo, hi - lo, 14, "dwarfstone", -1, blocks), belt(s, lo, hi, 0, 1, 2, "dwarfstone", 0)
    gate(s, hi + 1, x=17, w=16, h=8, frame="dwarfslate"), gate(s, hi + 1, x=37, w=6, h=7, frame="dwarfslate"), gate(s, hi + 1, x=24, w=16, h=8, side=RIGHT, frame="dwarfslate")
    belt(s, lo, hi, 12, .8, 2, "dwarfbrass", -1)


def forge_roof(s):
    lo, hi = f_.lo, f_.hi
    belt(s, lo, hi, 0, 1.2, 2, "dwarfbrass", -1, True)
    hip(s, lo - 1, lo - 1, 2, hi - lo + 2, hi - lo + 2, 8, "dwarfslate", 1.8, 0, 2.7, 1, slates)
    box(s, lo - 1, 22.6, 16, hi - lo + 2, 2.8, 1.4, "dwarfbrass", 0)
    chimney(s, 8, 9, 6, 20), chimney(s, 31, 9, 6, 15)


f_.build(forge, forge_base, forge_roof, gallery("dwarfstone"), galleryroof("dwarfslate", slates))

# The hall of elders: pale stone that stands on buttresses, under a hipped roof of copper gone green.
e = Style("upwelder", 3)


def elder(s, look, seed):
    lo, hi = e.lo, e.hi
    box(s, lo, lo, 0, hi - lo, hi - lo, FLOOR, "dwarfstone", 1)
    row(s, look, lo + 2, hi - 2, hi, 2.2, 3.4, 3.8, 7, seed)
    for u in np.linspace(lo - .4, hi - 2, 6)[::5]:
        box(s, u, hi - 1, 0, 2.4, 3, FLOOR, "dwarfstone", 1), box(s, hi - 1, u, 0, 3, 2.4, FLOOR, "dwarfstone", 1)
    belt(s, lo, hi, 9.6, .6, 1.4, "dwarfgreen", 0)


def elder_base(s):
    lo, hi = e.lo, e.hi
    for k in range(3):
        belt(s, lo, hi, k * 1.6, 3 - k, 1.6, "dwarfstone", 0, k == 0)
    box(s, lo, lo, 4.8, hi - lo, hi - lo, 9.2, "dwarfstone", 0)
    for u in np.linspace(lo, hi - 3, 5):
        box(s, u, hi - .6, 4.8, 3, 2, 9.2, "dwarfstone", 1, line=True), box(s, hi - .6, u, 4.8, 2, 3, 9.2, "dwarfstone", 1, line=True)
    gate(s, hi + 1.6, w=8, h=10), belt(s, lo, hi, 12.4, 1.8, 1.6, "dwarfgreen", 0)


def elder_roof(s):
    lo, hi = e.lo, e.hi
    belt(s, lo, hi, 0, 1.6, 2, "dwarfbrass", 0, True)
    hip(s, lo - 1, lo - 1, 2, hi - lo + 2, hi - lo + 2, 5, "dwarfgreen", 1.7, 2.6, 2.6, 1, slates)
    box(s, 14, 14, 10.5, 20, 20, 6, "dwarfstone", 0, line=True)
    for u in (16.6, 22.4, 28.2):
        pane(s, LEFT, u, 34, 11.6, 3.2, 3.4, ("furnace", 0)), pane(s, RIGHT, u, 34, 11.6, 3.2, 3.4, ("furnace", 0))
    hip(s, 12.4, 12.4, 16.5, 23.2, 23.2, 5, "dwarfgreen", 1.7, 2.2, 2.2, 1, slates)
    s.tube(24, 24, 25, 1.4, 4, "dwarfbrass", lit=0).ball(24, 24, 30, 1.8, "dwarfbrass", lit=1)


e.build(elder, elder_base, elder_roof, gallery("dwarfstone"), galleryroof("dwarfgreen", slates))

# The gearworks: dark iron with bands of copper, and the great gear that it all turns on.
w_ = Style("upwworks", 1)


def works(s, look, seed):
    lo, hi = w_.lo, w_.hi
    box(s, lo, lo, 0, hi - lo, hi - lo, FLOOR, "dwarfslate", 0, plates)
    row(s, look, lo + 1, hi - 1, hi, 3, 6.4, 2.6, 5.6, seed)
    belt(s, lo, hi, 0, .8, 1.8, "dwarfcopper", 0)


def works_base(s):
    lo, hi = w_.lo, w_.hi
    belt(s, lo, hi, 0, 1.4, 3, "dwarfslate", 1, True), box(s, lo, lo, 3, hi - lo, hi - lo, 11, "dwarfslate", -1, plates)
    gate(s, hi, w=12, h=9, frame="dwarfcopper")
    for u in (9, 36):  # pipes
        s.tube(u, hi + 1.4, 0, 1.8, 14, "dwarfcopper", lit=0), s.tube(u, hi + 1.4, 6, 2.4, 1.6, "dwarfbrass", lit=0)
    for u in (10, 20, 30):
        pane(s, RIGHT, u, hi, 5, 6.5, 5, ("furnace", 0))


def works_roof(s):
    lo, hi = w_.lo, w_.hi
    belt(s, lo, hi, 0, 1, 2, "dwarfcopper", 0, True), belt(s, lo, hi, 2, -2, .2, "dwarfslate", 0)
    s.tube(25, 25, 2, 7, 6, "dwarfslate", lit=1), gear(s, 25, 25, 8, 14, 3)
    s.tube(9, 9, 2, 4, 15, "dwarfcopper", lit=0), dome(s, 9, 9, 17, 4, 3.6)


w_.build(works, works_base, works_roof, gallery("dwarfslate"), galleryroof("dwarfcopper", slates))


# ---------- those that stand alone ----------

def curved(name, shape, wall, lit, trim, cut, ledge, ledge_high, seed, base, roof, smooth=True):
    """A kind with an outline of its own, as the meadow's round ones have. `shape(o)` is its outline, `o` outside the wall."""
    w, gap, high = cut
    for k, (state, look) in enumerate(looks().items()):
        s = Sprite(f"{name}-{state}-0", (3, 3)).prism(shape(0), 0, FLOOR, wall, lit, panes(cut, look, seed + k * 17, (FLOOR - high) / 2 + .8), smooth, line=False)
        keep(s.prism(shape(ledge), 0, ledge_high, trim, 0, smooth=smooth, line=False))
    s = Sprite(f"{name}-base", (3, 3))
    base(s), keep(s)
    s = Sprite(f"{name}-roof-0", (3, 3))
    roof(s), keep(s)


def porch(s, y, w=12, frame="dwarfbrass"):
    box(s, 24 - w / 2, y - 5, 0, w, 6, 12, "dwarfbronze", 0, line=True), gate(s, y + 1, w=w - 4.4, h=7.4, frame=frame), box(s, 24 - w / 2 - 1, y - 5, 12, w + 2, 7, 1.6, "dwarfbrass", 0, line=True)


# The rotunda: a drum of bronze with a wide dome, and a second, smaller one on that.
drum = lambda o: ring(40, 18.5 + o)


def drum_base(s):
    s.prism(drum(3), 0, 3, "dwarfstone", 0, smooth=True).prism(drum(0), 3, 11, "dwarfbronze", 0, panes((3, 5, 7), looks()["on"], 211, 4.6), True)
    s.prism(drum(1.6), 12.4, 1.6, "dwarfbrass", 0, smooth=True), porch(s, 43.4)


def drum_roof(s):
    s.prism(drum(2.4), 0, 2.4, "dwarfbrass", 0, smooth=True)
    dome(s, 24, 24, 2.4, 19.4, 12, knob=False, many=14)
    s.tube(24, 24, 12.4, 6, 5.4, "furnace", lambda f, x, y, z: -3 * (np.floor(np.arctan2(y - 24, x - 24) * 4) % 3 == 0), 0).tube(24, 24, 17.8, 7, 1.2, "dwarfbrass", lit=0)
    dome(s, 24, 24, 19, 6, 5)


curved("upwrotunda", drum, "dwarfbronze", 1, "dwarfbrass", (4, 2.6, 6.4), 1.4, 1.8, 310, drum_base, drum_roof)

# The beacon: a slim tower with eight sides, a pointed roof of copper and a great lamp under it.
slim = lambda o: ring(8, 16 + o, 22.5)


def spire_base(s):
    s.prism(ring(8, 21.5, 22.5), 0, 3, "dwarfstone", 0).prism(ring(8, 18, 22.5), 3, 11, "dwarfstone", 0, panes((4, 4, 6), looks()["on"], 221, 5)), porch(s, 41.4, 11)


def spire_roof(s):
    s.prism(slim(3), 0, 2.4, "dwarfbrass", 0)
    s.prism(ring(8, 11.5, 22.5), 2.4, 13, "furnace", 0, lambda wall, a, length, z: ((a < 1.2) | (a > length - 1.2), _n("dwarfbronze"), 0))
    for k in range(7):
        s.prism(ring(8, 13.6 - k * 1.9, 22.5), 15.4 + k * 2.7, 2.7, "dwarfcopper", -(k % 2), line=False)
    s.tube(24, 24, 33.6, 1, 5, "dwarfbrass", lit=0).ball(24, 24, 39.6, 1.7, "dwarfbrass", lit=1)


curved("upwbeacon", slim, "dwarfstone", 1, "dwarfcopper", (3.6, 3.4, 6), 1.4, 2.2, 320, spire_base, spire_roof, False)

# The crystal garden: a soft-cornered hall of bronze, with what grows in the cavern on top of it.
soft = lambda o: rounded(6 - o, 42 + o, 11)


def crystal(s, x, y, z, h, r=2.6, ramp="gleam", lit=0):
    s.prism(ring(6, r, 15, x, y), z, h * .7, ramp, lit - 1, line=False).prism(ring(6, r * .72, 15, x, y), z + h * .7, h * .18, ramp, lit, line=False).prism(ring(6, r * .36, 15, x, y), z + h * .88, h * .12, ramp, lit + 1, line=False)


def soft_base(s):
    s.prism(soft(2.4), 0, 3, "dwarfstone", 0, smooth=True).prism(soft(0), 3, 11, "dwarfbronze", -1, panes((6, 3, 7), looks()["on"], 231, 4.4), True), porch(s, 42.4)


def soft_roof(s):
    s.prism(soft(2), 0, 2.4, "dwarfbrass", 0, smooth=True).prism(soft(-2), 2.4, 1.4, "cavern", 1, smooth=True)
    for x, y, h, r in ((17, 15, 16, 3.4), (24, 21, 26, 4.6), (31, 16, 13, 3), (17, 27, 12, 3), (31, 29, 17, 3.6), (22, 34, 9, 2.6)):
        crystal(s, x, y, 3.4, h, r)


curved("upwcrystal", soft, "dwarfbronze", 0, "dwarfbrass", (5.4, 2, 6), 1.6, 2, 330, soft_base, soft_roof)


# ---------- the data center ----------

# The engine hall: bronze from wall to wall, under three domes, with two gears that turn. Its gauges and lights lie on the walls just where the meadow's do, as that's where the page puts them.
C, GAUGES = "upwdc", (("cpu", "gleam", 0), ("gpu", "plum", 1), ("ram", "sky", 0), ("disk", "furnace", 0))
for hot in (False, True):
    edge = "alarm" if hot else "dwarfbrass"
    s = Sprite(f"{C}{'-hot' if hot else ''}", (3, 3))
    belt(s, A, B, 0, 1.6, 3.4, "dwarfstone", 0, True), box(s, A, A, 3.4, B - A, B - A, 26.6, "dwarfbronze", 0, plates)
    for u in (A - .6, B - 2.4):
        box(s, u, B - 1, 3.4, 2.4, 2, 24, "dwarfbrass", 0), box(s, B - 1, u, 3.4, 2, 2.4, 24, "dwarfbrass", 0)
    gate(s, B + .4, x=9, w=6, h=11, side=RIGHT)
    box(s, A - .8, B, 27.4, B - A + 1.6, 1, 2.6, edge, 0), keep(box(s, B, A - .8, 27.4, 1, B - A + 1.6, 2.6, edge, 1))
for i, (kind, ramp, up) in enumerate(GAUGES):
    for hot in (False, True):
        for level in range(7):
            s = Sprite(f"{C}-{kind}-{'hot-' if hot else ''}{level}", (3, 3), outline=False)
            box(s, 5.5 + i * 9.7, B, 6.5, 8, .3, 19, "coldpane", -2), box(s, B, 38.6 - i * 6, 6.5, .3, 5, 19, "coldpane", -1)
            for k in range(6):
                r, n = (("alarm", 0) if hot else (ramp, up)) if k < level else ("coldpane", 0)
                box(s, 6.3 + i * 9.7, B + .3, 7.5 + k * 3, 6.4, .2, 2, r, n), box(s, B + .3, 39.2 - i * 6, 7.5 + k * 3, .2, 3.8, 2, r, n + 1)
            keep(s)
for lit in range(5):
    for failed in (0, 1):
        s = Sprite(f"{C}-up-{lit}-{failed}", (3, 3))
        box(s, A, A, 0, B - A, B - A, 14, "dwarfbronze", 0, plates)
        for i in range(4):
            r, k = ("gleam", 0) if i < lit else ("coldpane", -1)
            box(s, 5.5 + i * 9.7, B, 3.5, 8, .3, 6, r, k), box(s, B, 38.6 - i * 6, 3.5, .3, 5, 6, r, k + 1)
        edge = "alarm" if failed else "dwarfbrass"
        box(s, A - .8, B, 11.4, B - A + 1.6, 1, 2.6, edge, 0), keep(box(s, B, A - .8, 11.4, 1, B - A + 1.6, 2.6, edge, 1))
for turn in (0, 1):
    s = Sprite(f"{C}-roof-{turn}", (3, 3))
    belt(s, A, B, 0, 1.6, 2.4, "dwarfbrass", 0, True), belt(s, A, B, 2.4, -2, .2, "dwarfbronze", 0)
    s.tube(22, 22, 2.4, 14.6, 5, "dwarfbronze", lit=0).tube(22, 22, 7.4, 15.4, 1.6, "dwarfbrass", lit=0), dome(s, 22, 22, 9, 14.2, 12.6)
    for x, y in ((11, 38), (38, 11)):
        gear(s, x, y, 2.6, 6, 2.4, turn=turn / 2)
    s.tube(38, 38, 2.4, 5, 4, "dwarfbronze", lit=0), dome(s, 38, 38, 6.4, 5.2, 4.6), keep(s)


# ---------- the small houses ----------

# Half as high as an office and a step duller.
def house(name):
    return keep(Sprite(f"upw-low-{name}", (3, 3)))


def left(s, x, y, z, w=3.4, h=4):
    box(s, x, y, z, w, .3, h, "furnace", -1)


def right(s, x, y, z, w=3.4, h=4):
    box(s, x, y, z, .3, w, h, "furnace", 0)


s = house("forge")  # a forge with its chimney, and the anvil in front of it
box(s, 3, 3, 0, 30, 22, 11, "dwarfstone", -2, blocks), hip(s, 1.5, 1.5, 11, 33, 25, 6, "dwarfslate", 1.8, 0, 2, 0, slates)
box(s, 5, 25, 0, 12, .4, 8, "dwarfslate", -1), box(s, 6.4, 25.4, 0, 9.2, .2, 6.6, "furnace", -1), box(s, 8.4, 25.6, 0, 5.2, .2, 4.4, "furnace", 0)
left(s, 21, 25, 4), left(s, 27, 25, 4), right(s, 33, 7, 4), right(s, 33, 15, 4)
chimney(s, 24, 5, 12, 13, 5), box(s, 10, 32, 0, 4, 3, 3, "oak", -1), box(s, 8.4, 31.6, 3, 7.6, 3.6, 2, "dwarfslate", 0)
for x, y in ((24, 32), (29, 34)):
    s.tube(x, y, 0, 2.4, 4.6, "oak", lit=-1)

s = house("huts")  # four huts, each under a dome of its own
for i, (x, y, r, ramp) in enumerate(((11, 11, 8.5, "dwarfbrass"), (31, 12, 7, "dwarfgreen"), (12, 31, 7, "dwarfcopper"), (31, 32, 8, "dwarfbrass"))):
    s.tube(x, y, 0, r + 1, 1.4, "dwarfstone", lit=-1).tube(x, y, 1.4, r - .6, 7, "dwarfbronze", lit=0).tube(x, y, 8.4, r + .4, 1.2, ramp, lit=-1)
    s.ball(x, y, 9.6, r - .4, ramp, lit=-1, rz=r * .8, half=True).ball(x, y, 10 + r * .8, 1.1, "dwarfbrass", lit=0, line=False)
    box(s, x - 1.6, y + r - 1, 1.4, 3.2, .4, 5, "furnace", -1), box(s, x + r - 1, y - 1.4, 3, .4, 3, 3.4, "furnace", 0)

s = house("mill")  # a workshop and the wheel that drives it
box(s, 2, 2, 0, 26, 24, 10, "oak", -2, boards), hip(s, .5, .5, 10, 29, 27, 6, "dwarfcopper", 1.8, 2.2, 2.2, -1, slates)
for x in (6, 13, 20):
    left(s, x, 26, 4)
right(s, 28, 20, 4)
for k in range(10):  # upright, beside the wall
    a = k / 10 * 2 * np.pi
    box(s, 31, 10 + np.cos(a) * 8 - 1.5, 9 + np.sin(a) * 8 - 1.5, 4, 3, 3, "dwarfbrass", -1 + (k % 2))
box(s, 28, 9, 8, 9, 2, 2, "dwarfslate", 0)
for k in range(4):
    a = k / 4 * np.pi
    for q in (-5, -2.5, 2.5, 5):
        box(s, 32, 10 + np.cos(a) * q - .7, 9 + np.sin(a) * q - .7, 2, 1.4, 1.4, "oak", -1)
box(s, 6, 31, 0, 12, 7, 3, "oak", -1, boards), box(s, 7, 32, 3, 10, 5, 1, "gleam", -2)

s = house("store")  # a shed of ore and ingots
box(s, 2, 3, 0, 36, 14, 10, "dwarfstone", -2, blocks)
for x in (2, 19, 36):
    box(s, x, 27, 0, 2, 2, 10, "dwarfbrass", -1)
hip(s, .5, 1.5, 10, 39, 29, 5, "dwarfgreen", 1.6, 0, 2.8, -1, slates)
left(s, 6, 17, 4), left(s, 30, 17, 4), right(s, 38, 7, 4)
for x, y, ramp in ((5, 20, "gleam"), (22, 20, "dwarfbrass"), (30, 20, "dwarfcopper")):
    box(s, x, y, 0, 6, 6, 3.4, "oak", -1, boards), box(s, x + .8, y + .8, 3.4, 4.4, 4.4, 1.2, ramp, -1)
for k, (x, y, z) in enumerate(((8, 33, 0), (14, 33, 0), (11, 33, 2.4))):
    box(s, x, y, z, 5.4, 3, 2.2, "dwarfbrass", -1)

s = house("caps")  # a garden of mushrooms that glow, inside a low wall
box(s, 1, 1, 0, 38, 38, 2, "dwarfstone", -2, blocks), box(s, 3, 3, 2, 34, 34, .4, "cavern", 0)
for x, y, h, r in ((11, 11, 12, 7), (27, 9, 8, 5), (29, 25, 14, 7.5), (11, 28, 8, 5.4), (20, 19, 5, 3.4), (20, 33, 5, 3.4), (34, 35, 4, 2.6)):
    s.tube(x, y, 2, r * .24, h, "paper", lit=-2).ball(x, y, h + 1.4, r, "gleam", lit=-2, rz=r * .6, half=True)
box(s, 16, 37, 0, 8, 2.6, 3.4, "dwarfbrass", -1)

s = house("pump")  # the pump: a boiler of copper, and the pipes that lift the lake's water into it
box(s, 2, 2, 0, 36, 36, 2, "dwarfstone", -2, blocks)
s.tube(15, 15, 2, 11, 12, "dwarfcopper", lit=-1).tube(15, 15, 5, 11.6, 1.6, "dwarfbrass", lit=-1).tube(15, 15, 11.6, 11.6, 1.6, "dwarfbrass", lit=-1).ball(15, 15, 14, 10.8, "dwarfcopper", lit=-1, rz=6.4, half=True).tube(15, 15, 20, 2, 5, "dwarfbrass", lit=-1)
for x, y in ((31, 9), (31, 16), (9, 32)):
    s.tube(x, y, 2, 2, 9, "dwarfbrass", lit=-1), box(s, *((x - 9, y - 1.4, 8, 9, 2.8, 2.8) if x > 20 else (x - 1.4, y - 8, 8, 2.8, 8, 2.8)), "dwarfbrass", -1)
box(s, 22, 25, 2, 13, 11, 8, "dwarfbronze", -1), hip(s, 21, 24, 10, 15, 13, 3, "dwarfslate", 1.6, 2, 2, 0), left(s, 26, 36, 4, 4), right(s, 35, 29, 4)


# ---------- the ground of a town ----------

# What's round the buildings is darkened in a city, so all this starts out brighter than it's seen.
def floor(name, ramp, tex, lit=0, high=1):
    keep(Sprite(name, outline=False).box(0, 0, -1, 16, 16, high, ramp, tex, lit, line=False))


plank = lambda along: lambda f, x, y, z: -1 * (np.floor(x if along == "x" else y) % 4 == 0) - 1 * (noise(np.floor((x if along == "x" else y) / 4), 3 if along == "x" else 5) > .8)
mark = lambda along: lambda f, x, y, z: np.where(((y if along == "x" else x) > 15) & (np.floor(x if along == "x" else y) % 8 < 4), 2, plank(along)(f, x, y, z))
floor("upwpave", "dwarfstone", lambda f, x, y, z: -1 * ((np.floor(x) % 8 == 0) | (np.floor(y) % 8 == 0)) * (f == TOP), 0, 2)
floor("upwmoss", "cavern", lambda f, x, y, z: (noise(np.floor(x / 2), np.floor(y / 2), 5) > .8).astype(int), 0, 2)
floor("upwrock", "cavern", lambda f, x, y, z: -1 * (noise(np.floor(x / 4), np.floor(y / 4), 9) > .6), 0, 1)
floor("upwwater", "gleam", lambda f, x, y, z: (noise(np.floor(x / 5), np.floor(y), 4) > .88).astype(int), -3)
floor("upwroad", "dwarfbronze", lambda f, x, y, z: -1 * (noise(np.floor(x), np.floor(y), 3) > .93), 0)
floor("upwroad-x", "dwarfbronze", mark("x"), 0), floor("upwroad-y", "dwarfbronze", mark("y"), 0)
for along in "xy":
    floor(f"upwzebra-{along}", "dwarfbronze", lambda f, x, y, z, a=along: np.where((np.floor(y if a == "x" else x) % 4 < 2) & ((x if a == "x" else y) > 4) & ((x if a == "x" else y) < 12), 2, 0), 0)


# ---------- what stands along the streets ----------

s = Sprite("upwlantern")
box(s, 7.3, 7.3, 1, 1.4, 1.4, 13, "dwarfbrass", 0), box(s, 6, 6, 14, 4, 4, 1, "dwarfbrass", 0), box(s, 6.6, 6.6, 15, 2.8, 2.8, 3.4, "furnace", 1)
keep(box(s, 6, 6, 18.4, 4, 4, 1.2, "dwarfbrass", 0))
for state, z, ramp in (("red", 13, "alarm"), ("amber", 10.8, "furnace"), ("green", 8.6, "allwell")):
    s = Sprite(f"upwsignal-{state}")
    box(s, 7.3, 7.3, 0, 1.4, 1.4, 8, "dwarfbrass", -1), box(s, 6.5, 6.5, 8, 3, 3, 7.4, "dwarfslate", -1, line=True)
    box(s, 6.8, 9.5, z, 2.4, .1, 2, ramp, 1), box(s, 9.5, 6.8, z, .1, 2.4, 2, ramp, 2), keep(s.tube(8, 8, 15.4, 2.6, 1.4, "dwarfbrass", lit=0))
s = Sprite("upwshelter-x", (2, 1))
for x in (1, 24):
    box(s, x, .6, 0, 1.4, 1.4, 12, "dwarfbrass", 0), box(s, x, 4.4, 0, 1.4, 1.4, 12, "dwarfbrass", 0)
box(s, 4, 1.4, 3, 16, 2.4, 1, "oak", 1), box(s, -1, -.6, 12, 28, 7.4, 1.4, "dwarfcopper", 0, line=True), box(s, 1, 1, 13.4, 24, 4, 1.4, "dwarfcopper", 1)
box(s, 29, 2, 0, 1, 1, 13, "dwarfbrass", 0), box(s, 27.6, 2, 13, 3.8, 1, 4, "furnace", 1), keep(s), keep(s.turned("upwshelter-y"))
bench = Sprite("upwbench-r")
box(bench, 3, 6, 3, 10, 3.4, 1.4, "dwarfstone", 1), box(bench, 3.6, 6.4, 0, 2, 2.6, 3, "dwarfstone", -1), box(bench, 10.4, 6.4, 0, 2, 2.6, 3, "dwarfstone", -1)
both(bench)


def cap(name, stems):
    s = Sprite(name)
    for x, y, h, r in stems:
        s.tube(x, y, 0, max(.8, r * .26), h, "paper", lit=-1).ball(x, y, h - .4, r, "gleam", lit=-1, rz=r * .7, half=True)
    keep(s)


cap("upw-cap-0", ((8, 8, 11, 5.6), (12.4, 11, 5, 2.6))), cap("upw-cap-1", ((7, 7, 7, 4.4), (11, 11, 10, 4))), cap("upw-cap-2", ((6, 9, 5, 2.8), (10, 7, 6, 3), (10.5, 12, 3.4, 2)))
for k, many in enumerate((((7, 7, 13, 2.4), (10.6, 9, 9, 2), (7, 11.4, 6, 1.7)), ((8, 8, 9, 2.2), (11, 10.6, 5, 1.6)))):
    s = Sprite(f"upw-gem-{k}")
    for x, y, h, r in many:
        crystal(s, x, y, 0, h, r)
    keep(s)
for k, all_ in enumerate((((8, 8, 9, 7, 6), (11, 12, 6, 5, 4), (5, 12, 4, 4, 2.6)), ((8, 9, 11, 9, 9), (5, 5, 6, 5, 14), (13, 13, 5, 4, 4)), ((8, 8, 7, 6, 3.4), (12, 6, 4, 4, 2.4)))):  # rocks, in facets
    s = Sprite(f"upw-rock-{k}")
    for x, y, a, b, h in all_:
        s.prism(ring(5, a / 1.5, 20 + 30 * k, x, y), 0, h * .6, "cavern", -1).prism(ring(5, b / 2.2, 40 + 30 * k, x, y), h * .6, h * .4, "cavern", 0)
    keep(s)
s = Sprite("upwpool", (2, 2))
s.prism(ring(8, 14.5, 22.5, 16, 16), 0, 2.4, "dwarfstone", 0).prism(ring(8, 12, 22.5, 16, 16), 2.4, .2, "gleam", -2).tube(16, 16, 2.4, 2.6, 7, "dwarfbrass", lit=0), keep(s.ball(16, 16, 11.4, 2.6, "gleam", lit=1))
s = Sprite("upwforum", (3, 3), outline=False)  # an open floor with a gear laid in it
wheel = lambda f, x, y, z: np.where(np.abs(np.hypot(x - 30, y - 20) - 12) < 1.6, 2, np.where((np.hypot(x - 30, y - 20) < 17) & (np.hypot(x - 30, y - 20) > 12) & (np.floor(np.arctan2(y - 20, x - 30) / np.pi * 8) % 2 == 0), 2, np.where(np.hypot(x - 30, y - 20) < 3, 2, 0)))
keep(box(s, 0, 0, 0, 60, 40, 1, "dwarfbronze", 0, wheel))
s = Sprite("upwmarket", (3, 3))  # stalls of ore and gems
box(s, 0, 0, 0, 66, 66, 1, "dwarfstone", -1)
for k, (x, y, ramp) in enumerate(((8, 8, "dwarfcopper"), (36, 6, "dwarfgreen"), (6, 38, "dwarfbrass"), (38, 40, "dwarfcopper"), (24, 24, "dwarfgreen"))):
    for dx in (0, 16):
        for dy in (0, 11):
            box(s, x + dx, y + dy, 1, 1.2, 1.2, 9, "oak", 0)
    box(s, x + 1, y + 6, 1, 15, 5, 4, "oak", 0, boards, line=True)
    for q in range(4):
        box(s, x + 2.4 + q * 3.4, y + 7, 5, 2.4, 3, 1.4, ("gleam", "dwarfbrass", "alarm", "dwarfcopper")[(q + k) % 4], 0)
    box(s, x - 1, y - 1, 10, 19, 14, 1.4, ramp, 0, slates, line=True), box(s, x + 1, y + 1.4, 11.4, 15, 9, 1.4, ramp, 1, slates)
keep(s)


# ---------- what drives ----------

def cart(load):
    """A mine cart, and what's in it."""
    def draw(s, away):
        for x in (4, 12):
            s.ball(x, 11, 1.8, 1.8, "dwarfslate", ry=.7, lit=1)
        box(s, 2, 4.8, 2, 12, 6.4, 4.6, "dwarfbrass", -1, boards, line=True), box(s, 1.4, 4.2, 6.6, 13.2, 7.6, 1, "dwarfbrass", 0)
        for x, y, r in ((5, 7, 2.2), (8.4, 9, 2.4), (11, 7, 2.1)):
            s.ball(x, y, 7.2, r, load, lit=0, line=False)
        lamp = ("alarm", 3) if away else ("furnace", 5)
        return s.dot(14.3, 10, 4.4, *lamp).dot(14.3, 6, 4.4, *lamp)
    return draw


def handcar(shirt):
    """Somebody who pumps along on a trolley."""
    def draw(s, away):
        flip = lambda x, w: 15 - x - w if away else x
        for x in (4, 11):
            s.ball(x, 10, 1.6, 1.6, "dwarfslate", ry=.7, lit=1, line=False)
        box(s, 2, 5.4, 2, 11, 5, 1.2, "oak", 0), box(s, flip(8.6, 1), 7.4, 3, 1, 1, 5, "dwarfbrass", 0), box(s, flip(6, 5), 7.4, 8, 5, 1, .9, "dwarfbrass", 1)
        dwarf(s, 15 - 4.6 if away else 4.6, 8, 3, shirt, -1 if away else 1)
        return s
    return draw


def dwarf(s, x, y, z, coat, way=1, step=0):
    """Broad and short, with a beard and a helmet."""
    box(s, x - 1.7, y - 1.9, z, 3.4, 3.8, 1.6, "dwarfslate", 0), box(s, x - 1.9, y - 2.2, z + 1.6, 3.8, 4.4, 3.4, coat, 0)
    s.ball(x, y, z + 6, 1.9, "skin1", line=False).ball(x + .7, y + .7, z + 4.9, 1.6, ("amber", "paper", "dwarfcopper")[step], line=False).ball(x, y, z + 7.1, 2, "dwarfbrass", lit=0, rz=1.8, line=False, half=True)


def tram(s, away):
    s.foot = (2, 1)
    box(s, 0, 4, 1.6, 28, 8, 11, "dwarfbrass", -1, line=True), box(s, 1, 12, 6, 26, .2, 4.4, "furnace", 0, lambda f, x, y, z: -3 * (np.floor(x) % 5 == 0))
    box(s, -.6, 3.4, 12.6, 29.2, 9.2, 1.4, "dwarfcopper", 0, line=True), box(s, 3, 5, 14, 22, 6, 1.2, "dwarfcopper", 1)
    for x in (5, 22):
        s.ball(x, 11.8, 1.9, 1.9, "dwarfslate", ry=.7)
    lamp = ("alarm", 3) if away else ("furnace", 5)
    return box(s, 28, 5.4, 6, .2, 5.2, 4.4, "furnace", 1).dot(28.4, 10.6, 3.4, *lamp).dot(28.4, 5, 3.4, *lamp)


for n, load in (("ore", "dwarfslate"), ("gold", "furnace"), ("gems", "gleam"), ("copper", "dwarfcopper")):
    heading(f"upwcart-{n}", cart(load))
heading("upwhand-red", handcar("alarm")), heading("upwhand-teal", handcar("teal")), heading("upwtram", tram)
for i, (coat, beard) in enumerate((("alarm", 0), ("teal", 1), ("dwarfbronze", 2), ("plum", 0))):
    for k in (0, 1):
        s = Sprite(f"upw-dwarf-{i}-{k}")
        dwarf(s, 8, 8, 1 + k * .6, coat, step=beard), keep(s)
