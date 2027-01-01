"""The buildings of an archipelago's cities: nine kinds of island resort, and its data center. Like the meadow's in city.py, a building is a ground
floor, one floor for the main agent and each subagent, and a roof, and only its windows say what they're doing. What each is made of is said once more
in web/biomes/archipelago/looks.js, for the view from a train. Every name begins with isle."""
import numpy as np

from city import A, B, FLOOR, STREET, looks, panes, ring, rounded
from engine import LEFT, RIGHT, TOP, Sprite, noise
from islehouse import hip, part, planks, straw
from tiles import ALL, keep

rail = lambda f, x, y, z: -1 * (np.floor(x + y) % 3 == 0)
tiles = lambda f, x, y, z: -1 * ((np.floor((x if f == LEFT else y) / 3) % 2 == 0) & (f != TOP))
STATES = tuple(looks("paper"))


def box(s, x, y, z, w, d, h, ramp, lit=0, tex=None, line=False):
    return part(s, x, y, z, w, d, h, ramp, lit, tex, line)


def pane(s, side, a, at, z, w, h, pick):
    """One window on a wall that faces down and left (at y = `at`) or down and right (at x = `at`), `a` along it."""
    ramp, step = pick
    box(s, *((a, at, z) if side == LEFT else (at, a, z)), *((w, .1, h) if side == LEFT else (.1, w, h)), ramp, step + (side == RIGHT))


def row(s, look, lo, hi, at, z, w, gap, h, seed, sides=(LEFT, RIGHT), frame=None, shutters=None, arched=False):
    """A row of windows from `lo` to `hi` along walls at `at`, with a frame round each, shutters beside them or a round head."""
    n = int((hi - lo - 1 + gap) // (w + gap))
    start = lo + (hi - lo - n * (w + gap) + gap) / 2
    for i in range(n):
        a = start + i * (w + gap)
        for side in sides:
            face = (lambda u, v, ramp, lit, tall, up: box(s, u, at, up, v, .2, tall, ramp, lit)) if side == LEFT else (lambda u, v, ramp, lit, tall, up: box(s, at, u, up, .2, v, tall, ramp, lit))
            if frame:
                face(a - .8, w + 1.6, frame, 0, h + 1.6, z - .8)
            if shutters:
                for u in (a - 1.5, a + w + .1):
                    face(u, 1.4, shutters, 0, h, z)
            pane(s, side, a, at + (.2 if frame else 0), z, w, h, look(float(noise(i + int(lo), seed + 7 * (side == RIGHT)))))
            if arched:
                pane(s, side, a + .8, at + (.2 if frame else 0), z + h, w - 1.6, 1.2, look(float(noise(i + int(lo), seed + 7 * (side == RIGHT)))))


def balcony(s, lo, hi, out, ramp, posts="paper", z=0, lit=0):
    """A slab all round, with a rail along the two sides we see."""
    wide = hi - lo + 2 * out
    box(s, lo - out, lo - out, z, wide, wide, 1.6, ramp, lit)
    for u in np.arange(lo - out + .2, hi + out, 4.6):
        box(s, u, hi + out - .7, z + 1.6, .7, .7, 2.2, posts, 0), box(s, hi + out - .7, u, z + 1.6, .7, .7, 2.2, posts, 0)
    box(s, lo - out, hi + out - .7, z + 3.4, wide, .7, .7, posts, 1), box(s, hi + out - .7, lo - out, z + 3.4, .7, wide, .7, posts, 1)


def doors(s, y, x=19, w=10, h=10, frame="paper"):
    box(s, x - 1, y, 0, w + 2, .4, h + 1, frame, 0)
    for u in (0, w / 2 + .2):
        box(s, x + u + .2, y + .4, 0, w / 2 - .4, .1, h, "glass", 0)


def bush(s, x, y, z, r=2.4, ramp="leaf"):
    s.ball(x, y, z, r, ramp, lit=-1, line=False).ball(x - .6, y + .4, z + r * .5, r * .6, ramp, lit=0, line=False)


def palm(s, x, y, z, tall=10):
    """A little palm on a roof."""
    box(s, x, y, z, 1.4, 1.4, tall, "oak", 0)
    top = z + tall
    for dx, dy, lit in ((-5, -1, -1), (1, -5, -1), (5, 1, 0), (-1, 5, 0)):
        for k in (1, 2, 3):
            box(s, x + dx * k / 3, y + dy * k / 3, top + 1.4 - k * k * .35, 2.2, 2.2, 1.2, "palm", 4 + lit - (k == 3))
    s.ball(x + .7, y + .7, top + .8, 1.6, "palm", lit=3, line=False)


def parasol(s, x, y, z, ramp):
    box(s, x - .3, y - .3, z, .7, .7, 6, "paper", 0)
    s.tube(x, y, z + 6, 4, 1.2, ramp, lit=0).tube(x, y, z + 7.2, 2.2, 1.1, ramp, lit=1)


class Style:
    """A square kind: `lo` to `hi` is where its walls stand. `floor` draws one, `over` the footbridge of wood that joins two."""
    def __init__(self, name, inset, light):
        self.name, self.lo, self.hi, self.light = name, A + inset, B - inset, light

    def build(self, floor, base, roof, bridge=None, over_roof=None):
        for k, (state, look) in enumerate(looks(self.light).items()):
            s = Sprite(f"{self.name}-{state}", (3, 3))
            floor(s, look, len(self.name) * 90 + k * 17)
            keep(s)
            if bridge:
                far = self.hi + STREET + 2 * (self.lo - A)
                s = Sprite(f"{self.name}-over-x-{state}", (4, 3))
                bridge(s, look, self.hi, far, len(self.name) * 90 + k * 17 + 50)
                keep(s), keep(s.turned(f"{self.name}-over-y-{state}"))
        s = Sprite(f"{self.name}-base", (3, 3))
        base(s)
        keep(s)
        s = Sprite(f"{self.name}-roof", (3, 3))
        roof(s)
        keep(s)
        if bridge:
            far = self.hi + STREET + 2 * (self.lo - A)
            s = Sprite(f"{self.name}-over-x-under", (4, 3))  # the deck of the footbridge
            box(s, self.hi, 13, 0, far - self.hi, 22, 2, "wood", 0, planks)
            keep(s), keep(s.turned(f"{self.name}-over-y-under"))
            s = Sprite(f"{self.name}-over-x-roof", (4, 3))
            over_roof(s, self.hi - 1, far + 1)
            keep(s), keep(s.turned(f"{self.name}-over-y-roof"))


def walkway(wall, posts, lit=0):
    """One storey of a footbridge: a timber gallery with windows, narrower than the building."""
    def draw(s, look, lo, far, seed):
        box(s, lo, 16, 0, far - lo, 16, FLOOR, wall, lit, planks)
        row(s, look, lo, far, 32, 3, 4, 2.4, 5, seed, (LEFT,))
        for u in np.arange(lo, far, 13):
            box(s, u, 32, 0, 1.4, 1.4, FLOOR, posts, 0)
        box(s, lo, 32.6, 0, far - lo, 1.2, 1.6, "wood", 1), box(s, lo, 33.2, 4, far - lo, .5, .7, posts, 1)
    return draw


def walkroof(ramp, tex=None, lit=0):
    def draw(s, lo, far):
        box(s, lo, 13, 0, far - lo, 22, 1.4, "wood", 0)
        for k in range(4):
            box(s, lo, 14 + k * 2.6, 1.4 + k * 1.4, far - lo, 20 - k * 5.2, 1.4, ramp, lit - (k % 2), tex)
    return draw


# ---------- the five that join ----------

# A colonial block: butter walls, white shutters and cornices, an arcade at the foot and a hipped roof of coral tiles.
c = Style("islecolonial", 1, "paper")


def colonial(s, look, seed):
    box(s, c.lo, c.lo, 0, c.hi - c.lo, c.hi - c.lo, FLOOR, "amber", 1)
    box(s, c.lo - .8, c.lo - .8, 0, c.hi - c.lo + 1.6, c.hi - c.lo + 1.6, 1.4, "paper", 1)
    row(s, look, c.lo, c.hi, c.hi, 3, 4, 5.4, 6.2, seed, shutters="teal")


def colonial_base(s):
    box(s, c.lo + 2, c.lo + 2, 0, c.hi - c.lo - 4, c.hi - c.lo - 4, 14, "paper", -1)
    for k, u in enumerate(np.arange(c.lo + 4, c.hi - 6, 9)):  # shop windows behind the arches
        box(s, u + 1, c.hi - 2, 1, 6, .2, 9, "glass", -1), box(s, c.hi - 2, u + 1, 1, .2, 6, 9, "glass", -2)
    for u in np.linspace(c.lo, c.hi - 2.4, 5):
        box(s, u, c.hi - 2.4, 0, 2.4, 2.4, 11.5, "paper", 1, line=True), box(s, c.hi - 2.4, u, 0, 2.4, 2.4, 11.5, "paper", 1, line=True)
        box(s, u - .9, c.hi - 2.4, 9.5, 4.2, 2.4, 2, "paper", 1), box(s, c.hi - 2.4, u - .9, 9.5, 2.4, 4.2, 2, "paper", 1)
    box(s, c.lo, c.lo, 11.5, c.hi - c.lo, c.hi - c.lo, 2.5, "paper", 0, line=True)


def colonial_roof(s):
    box(s, c.lo - 1.4, c.lo - 1.4, 0, c.hi - c.lo + 2.8, c.hi - c.lo + 2.8, 2, "paper", 1, line=True)
    hip(s, c.lo - .5, c.lo - .5, 2, c.hi - c.lo + 1, c.hi - c.lo + 1, 7, "red", 1.7, 2.5, 2.5, 1, tiles)
    box(s, 20, 20, 13.9, 8, 8, 6, "paper", 0, line=True), box(s, 22, 28, 15, 4, .2, 3.5, "navy", -1), box(s, 28, 22, 15, .2, 4, 3.5, "navy", 0)
    hip(s, 19, 19, 19.9, 10, 10, 3, "red", 1.6, 1.7, 1.7, 1)
    box(s, 23.5, 23.5, 24.7, 1, 1, 4, "oak", 1)


c.build(colonial, colonial_base, colonial_roof, walkway("oak", "paper"), walkroof("red", tiles, 1))

# Terraces: white floors with deep balconies, planted, and a garden with a pool and parasols on top.
t = Style("isleterrace", 4, "sky")


def terrace(s, look, seed):
    box(s, t.lo, t.lo, 0, t.hi - t.lo, t.hi - t.lo, FLOOR, "paper", 1)
    row(s, look, t.lo, t.hi, t.hi, 2.6, 7, 2.2, 7.4, seed)
    balcony(s, t.lo, t.hi, 3.4, "sand", lit=1)
    for k, (x, y) in enumerate(((t.hi + 1, t.hi + 1), (t.lo + 1, t.hi + 1.4), (t.hi + 1.4, t.lo + 1))):
        box(s, x - 1.6, y - 1.6, 1.6, 3.2, 3.2, 1.6, "wood", 1), bush(s, x, y, 4.2, 2.4, "leaf" if k else "pink")


def terrace_base(s):
    box(s, t.lo - 3, t.lo - 3, 0, t.hi - t.lo + 6, t.hi - t.lo + 6, 3, "slab", 0, line=True)
    box(s, t.lo, t.lo, 3, t.hi - t.lo, t.hi - t.lo, 11, "teal", 1)
    for u in np.arange(t.lo + 2, t.hi - 6, 8):
        box(s, u, t.hi, 4, 6, .2, 8, "glass", -1), box(s, t.hi, u, 4, .2, 6, 8, "glass", -2)
    doors(s, t.hi, 19, 10, 9)
    box(s, 16, t.hi, 11.6, 16, 6, 1.4, "paper", 1, line=True)
    for x, y in ((t.lo - 1.5, t.hi + 1.5), (t.hi + 1.5, t.hi + 1.5), (t.hi + 1.5, t.lo - 1.5)):
        bush(s, x, y, 5, 2.8)


def terrace_roof(s):
    box(s, t.lo - 3.4, t.lo - 3.4, 0, t.hi - t.lo + 6.8, t.hi - t.lo + 6.8, 2, "sand", 1, line=True)
    box(s, t.lo - 1, t.lo - 1, 2, t.hi - t.lo + 2, t.hi - t.lo + 2, .4, "oak", 0, planks)
    box(s, 24, 11, 2, 14, 17, 1.6, "paper", 1, line=True), box(s, 25.4, 12.4, 3.6, 11.2, 14.2, .2, "sky", 1, lambda f, x, y, z: (np.floor(x + y) % 6 == 0) * 1)
    palm(s, 12, 12, 2, 13), bush(s, 9, 24, 4.4, 3), bush(s, 9, 32, 4.4, 2.6, "pink"), bush(s, 32, 7, 4.4, 2.6)
    parasol(s, 18, 34, 2.4, "red"), parasol(s, 34, 34, 2.4, "teal")


t.build(terrace, terrace_base, terrace_roof, walkway("oak", "paper"), walkroof("sand", straw, -1))

# Timber pavilions on stilts, one stacked on the next, each under a skirt of thatch.
p = Style("islestilts", 6, "paper")


def stilts(s, look, seed):
    box(s, p.lo, p.lo, 0, p.hi - p.lo, p.hi - p.lo, FLOOR, "wood", 1, planks)
    row(s, look, p.lo + 1, p.hi - 1, p.hi, 3.6, 5.6, 2.4, 5.6, seed, frame="oak")
    for u in (p.lo, p.hi - 1.6):
        box(s, u, p.hi, 0, 1.6, 1.2, FLOOR, "oak", 1), box(s, p.hi, u, 0, 1.2, 1.6, FLOOR, "oak", 1)
    for k in range(2):  # the eaves of the floor below
        out = 3 - k * 1.5
        box(s, p.lo - out, p.lo - out, k * 1.1, p.hi - p.lo + 2 * out, p.hi - p.lo + 2 * out, 1.1, "sand", -(k % 2), straw)


def stilts_base(s):
    for x in np.linspace(p.lo, p.hi - 2.4, 4):
        for y in np.linspace(p.lo, p.hi - 2.4, 4):
            box(s, x, y, 0, 2.4, 2.4, 9, "wood", 0, line=True)
    for u in np.linspace(p.lo, p.hi - 2.4, 4)[:-1]:  # cross braces
        for k in range(8):
            box(s, u + 2 + k * (p.hi - p.lo - 2.4) / 3 / 9, p.hi - 1, 1 + k, 1.4, .6, 1.4, "oak", -1)
    box(s, p.lo - 3, p.lo - 3, 9, p.hi - p.lo + 6, p.hi - p.lo + 6, 2, "oak", 0, planks, line=True)
    box(s, p.lo + 2, p.lo + 2, 11, p.hi - p.lo - 4, p.hi - p.lo - 4, 3, "wood", 1)
    for k in range(6):
        box(s, 20, p.hi + 6.5 - k * 1.2, k * 1.5, 8, 1.4, 1.8, "oak", 1)
    box(s, 20, p.hi - 2, 11, 8, .4, 3, "glass", -1)


def stilts_roof(s):
    for k in range(3):
        out = 4.6 - k * 1.5
        box(s, p.lo - out, p.lo - out, k * 1.1, p.hi - p.lo + 2 * out, p.hi - p.lo + 2 * out, 1.1, "sand", -(k % 2), straw)
    hip(s, p.lo, p.lo, 3.3, p.hi - p.lo, p.hi - p.lo, 8, "sand", 2.1, 2, 2, 0, straw)
    box(s, 23, 23, 20, 2, 2, 5, "oak", 0), box(s, 25, 23.5, 23, 6, .6, 2.6, "red", 1)


p.build(stilts, stilts_base, stilts_roof, walkway("wood", "oak", 1), walkroof("sand", straw, -1))

# A market hall of big timbers on white, with a long roof that has a second one raised along it.
h = Style("islehall", 0, "paper")


def hall(s, look, seed):
    lo, hi = h.lo, h.hi
    box(s, lo, lo, 0, hi - lo, hi - lo, FLOOR, "paper", 0)
    row(s, look, lo + 2, hi - 2, hi, 2.2, 4.4, 2.6, 6.4, seed, arched=True)
    for u in np.linspace(lo, hi - 1.8, 4):
        box(s, u, hi, 0, 1.8, 1, FLOOR, "wood", 1), box(s, hi, u, 0, 1, 1.8, FLOOR, "wood", 1)
    box(s, lo - .6, lo - .6, 0, hi - lo + 1.2, hi - lo + 1.2, 1.6, "wood", 1)


def hall_base(s):
    lo, hi = h.lo, h.hi
    box(s, lo, lo, 0, hi - lo, hi - lo, 14, "slab", 1)
    for k, u in enumerate(np.linspace(lo + 2, hi - 11, 3)):  # open stalls all along
        box(s, u, hi, 0, 9, .3, 9, "black", 0), box(s, hi, u, 0, .3, 9, 9, "black", 0)
        for q in range(3):
            box(s, u + 1 + q * 2.6, hi + .3, 1, 2, 1.4, 2.4, ("oak", "amber", "red")[(q + k) % 3], 1), box(s, hi + .3, u + 1 + q * 2.6, 1, 1.4, 2, 2.4, ("teal", "oak", "amber")[(q + k) % 3], 0)
        for q in range(4):  # striped awnings
            box(s, u + q * 2.4, hi, 9, 2.4, 3.4, 1.4, "paper" if q % 2 else ("red", "teal", "amber")[k], 0), box(s, hi, u + q * 2.4, 9, 3.4, 2.4, 1.4, "paper" if q % 2 else ("teal", "amber", "red")[k], -1)


def hall_roof(s):
    lo, hi = h.lo, h.hi
    box(s, lo - 1, lo - 1, 0, hi - lo + 2, hi - lo + 2, 2, "wood", 1, line=True)
    for k in range(6):
        box(s, lo - 1, lo - 1 + k * 3, 2 + k * 1.6, hi - lo + 2, hi - lo + 2 - k * 6, 1.6, "oak", -(k % 2), planks)
    box(s, lo + 7, 17, 11.6, hi - lo - 14, 14, 5, "paper", 0, line=True)
    for u in np.arange(lo + 9, hi - 12, 6.4):
        box(s, u, 31, 12.6, 4, .2, 3, "navy", -1)
    for k in range(4):
        box(s, lo + 5, 15 + k * 2.4, 16.6 + k * 1.4, hi - lo - 10, 18 - k * 4.8, 1.4, "teal", -(k % 2))


h.build(hall, hall_base, hall_roof, walkway("oak", "wood"), walkroof("oak", planks))

# A pavilion off a pier: white, with round-headed windows and blue bands, under a dome of turquoise.
d = Style("isledome", 3, "glass")


def dome(s, look, seed):
    lo, hi = d.lo, d.hi
    box(s, lo, lo, 0, hi - lo, hi - lo, FLOOR, "paper", 1)
    row(s, look, lo, hi, hi, 2.6, 4, 3.4, 5.4, seed, frame="sky", arched=True)
    box(s, lo - .8, lo - .8, 0, hi - lo + 1.6, hi - lo + 1.6, 1.4, "sky", 1)
    for u in (lo - .4, hi - 2):
        box(s, u, hi - 2, 0, 2.4, 2.4, FLOOR, "paper", 1), box(s, hi - 2, u, 0, 2.4, 2.4, FLOOR, "paper", 1)


def dome_base(s):
    lo, hi = d.lo, d.hi
    box(s, lo - 2, lo - 2, 0, hi - lo + 4, hi - lo + 4, 3, "wood", 1, planks, line=True)
    box(s, lo, lo, 3, hi - lo, hi - lo, 11, "paper", 0)
    for u in np.arange(lo + 2, hi - 5, 7.4):
        box(s, u, hi, 5, 5, .2, 6, "glass", -1), box(s, u + .8, hi, 11, 3.4, .2, 1.2, "glass", -1)
        box(s, hi, u, 5, .2, 5, 6, "glass", -2), box(s, hi, u + .8, 11, .2, 3.4, 1.2, "glass", -2)
    doors(s, hi + .2, 19, 10, 8, "sky")
    for u in np.arange(lo - 2, hi + 2, 5.4):
        box(s, u, hi + 1, 3, .8, .8, 3, "paper", 0), box(s, hi + 1, u, 3, .8, .8, 3, "paper", 0)


def dome_roof(s):
    lo, hi = d.lo, d.hi
    box(s, lo - 1, lo - 1, 0, hi - lo + 2, hi - lo + 2, 2, "sky", 1, line=True)
    for x, y in ((lo, hi - 6), (hi - 6, lo), (hi - 6, hi - 6), (lo, lo)):
        box(s, x, y, 2, 6, 6, 4, "paper", 0, line=True), s.ball(x + 3, y + 3, 6, 3.4, "teal", lit=1, rz=4)
    s.tube(24, 24, 2, 13, 5, "paper", lambda f, x, y, z: -2 * (np.floor(np.arctan2(y - 24, x - 24) * 5) % 2 == 0), 0)
    s.ball(24, 24, 7, 13.5, "teal", lit=1, rz=13)
    box(s, 23.4, 23.4, 19.6, 1.2, 1.2, 7, "amber", 1), s.ball(24, 24, 22, 1.8, "amber", lit=1), box(s, 24.6, 24, 25, 5, .6, 2.4, "red", 1)


d.build(dome, dome_base, dome_roof, walkway("oak", "sky"), walkroof("teal"))

# ---------- the four that stand alone ----------


def curved(name, shape, wall, lit, trim, tl, cut, light, ledge, seed, base, roof, ledge_high=2, smooth=True):
    """A kind with a curved outline, as the meadow's round ones have. `shape(o)` is its outline, `o` outside the wall."""
    w, gap, high = cut
    for k, (state, look) in enumerate(looks(light).items()):
        s = Sprite(f"{name}-{state}-0", (3, 3)).prism(shape(0), 0, FLOOR, wall, lit, panes(cut, look, seed + k * 17, (FLOOR - high) / 2 + .5), smooth, line=False)
        if ledge:
            s.prism(shape(ledge), 0, ledge_high, trim, tl, smooth=smooth, line=False)
        keep(s)
    s = Sprite(f"{name}-base", (3, 3))
    base(s)
    keep(s)
    s = Sprite(f"{name}-roof-0", (3, 3))
    roof(s)
    keep(s)


def front(s, y, w=12):
    box(s, 24 - w / 2, y - 5, 0, w, 6, 11, "black", 1)
    doors(s, y + 1, 24 - w / 2 + 1.6, w - 3.2, 9)


# The round hotel: white with balconies all round, under a great round roof of thatch.
round_ = lambda o: ring(48, 18.5 + o)


def rondo_base(s):
    s.prism(round_(2.4), 0, 3, "slab", 0, smooth=True)
    s.prism(round_(0), 3, 11, "pink", 0, panes((5, 3, 7), looks("glass")["on"], 311, 4), True)
    front(s, 43.6)
    s.prism(round_(3), 12.4, 1.6, "paper", 1, smooth=True)
    for x, y in ((8, 40), (40, 8)):
        bush(s, x, y, 5, 3.2)


def rondo_roof(s):
    s.prism(round_(3), 0, 1.6, "paper", 1, smooth=True)
    for k, r in enumerate((23, 19.5, 16, 12.5, 9, 5.5)):
        s.tube(24, 24, 1.6 + k * 2.4, r, 2.4, "sand", straw, -(k % 2))
    s.tube(24, 24, 16, 3, 3, "wood", lit=1).tube(24, 24, 19, 4.6, 1.4, "sand", straw).ball(24, 24, 21.6, 1.8, "amber", lit=1)


curved("islerondo", round_, "paper", 1, "sand", 1, (4.6, 2.2, 7.4), "paper", 3, 410, rondo_base, rondo_roof, 1.8)

# The lighthouse: a slim tower banded in blue and white, with a gallery and a lantern on top.
slim = lambda o: ring(40, 14.5 + o)


def beacon_base(s):
    s.prism(ring(8, 23, 22.5), 0, 4, "slab", 0).prism(ring(8, 19, 22.5), 4, 10, "paper", 0, panes((5, 4, 6), looks("glass")["on"], 320, 6))
    front(s, 41.4, 11)
    bush(s, 10, 38, 7, 2.8), bush(s, 38, 10, 7, 2.8)


def beacon_roof(s):
    s.prism(slim(4), 0, 2.4, "sky", 1, smooth=True)
    for a in np.arange(0, 6.28, .52):
        box(s, 23.6 + 17.5 * np.cos(a), 23.6 + 17.5 * np.sin(a), 2.4, .8, .8, 3, "paper", 0)
    s.tube(24, 24, 2.4, 11, 2, "paper", lit=0)
    s.tube(24, 24, 4.4, 9, 9, "amber", lambda f, x, y, z: -2 * (np.floor(np.arctan2(y - 24, x - 24) * 3) % 3 == 0), 1)
    for k, r in enumerate((11.5, 8.5, 5.5, 2.8)):
        s.tube(24, 24, 13.4 + k * 2.2, r, 2.2, "red", lit=1 - (k % 2))
    box(s, 23.5, 23.5, 22.2, 1, 1, 6, "amber", 1)


curved("islebeacon", slim, "paper", 1, "sky", 1, (3.4, 6, 6.4), "sky", 1.6, 420, beacon_base, beacon_roof, 3.2)

# The sail: glass that bellies out towards the sea, with a sail of white standing on top of it.
sail = lambda o: [(6 - o, 6 - o), (34 + o, 6 - o)] + [(6 - o + (34 + 2 * o) * np.cos(a) ** .62 * 1.04, 6 - o + (34 + 2 * o) * np.sin(a) ** .62 * 1.04) for a in np.linspace(.12, np.pi / 2 - .12, 17)] + [(6 - o, 34 + o)]


def sail_base(s):
    s.prism(sail(2.5), 0, 4, "slab", 0, smooth=True)
    s.prism(sail(0), 4, 10, "paper", 0, panes((6, 2, 7), looks("glass")["on"], 330, 5), True)
    front(s, 37, 11)
    bush(s, 7, 41, 6, 3), bush(s, 41, 7, 6, 3)


def sail_roof(s):
    s.prism(sail(1.6), 0, 2.4, "paper", 1, smooth=True)
    for k in range(14):  # the sail, a slat at a time
        box(s, 9, 9, 2.4 + k * 2.1, 2 + 25 * (1 - k / 14) ** .8, 2, 2.1, "paper", 1 - (k % 4 == 3))
        box(s, 9, 9, 2.4 + k * 2.1, 2, 2 + 25 * (1 - k / 14) ** .8, 2.1, "sky", 1 - (k % 4 == 3))
    box(s, 8.6, 8.6, 2.4, 1.4, 1.4, 34, "steel", 2), box(s, 10, 9.4, 34, 5, .6, 2.6, "red", 1)
    parasol(s, 27, 27, 2.4, "teal")


curved("islesail", sail, "sky", 1, "paper", 1, (6, 1, 8.6), "glass", 1.2, 430, sail_base, sail_roof, 1.4)

# The wave: coral pink with rounded corners and wide white balconies, a pool on top with its cabanas.
wave = lambda o: rounded(8 - o, 40 + o, 13)


def wave_base(s):
    s.prism(wave(3), 0, 3, "slab", 0, smooth=True)
    s.prism(wave(0), 3, 11, "paper", -1, panes((7, 2, 7), looks("glass")["on"], 340, 4), True)
    front(s, 40)
    box(s, 15, 37, 12, 18, 8, 1.4, "red", 1, line=True)
    palm(s, 4, 40, 3, 12), palm(s, 42, 5, 3, 12)


def wave_roof(s):
    s.prism(wave(3.4), 0, 2, "paper", 1, smooth=True).prism(wave(0), 2, .4, "sand", 1, smooth=True)
    s.tube(21, 27, 2.4, 10, 1.2, "paper", lit=1).tube(21, 27, 3.6, 8.4, .2, "sky", lambda f, x, y, z: (np.floor(x + y) % 6 == 0) * 1, 1)
    for x, y, ramp in ((12, 10, "red"), (27, 9, "amber")):
        for dx in (0, 8):
            box(s, x + dx, y, 2, 1, 1, 7, "wood", 1), box(s, x + dx, y + 8, 2, 1, 1, 7, "wood", 1)
        hip(s, x - 1, y - 1, 9, 11, 11, 3, ramp, 1.6, 1.7, 1.7, 0)
    palm(s, 37, 32, 2.4, 11), bush(s, 36, 19, 4.4, 2.4, "pink")


curved("islewave", wave, "pink", 1, "paper", 1, (5, 2.4, 7), "paper", 3.2, 440, wave_base, wave_roof, 1.8)


# ---------- the data center ----------

# A cooled white hall that stands clear of the ground on stilts, with the sea's water piped up its side and sails over its fans. Its gauges and its
# lights lie on the walls just where the meadow's do, as that's where the page puts them.
louvres = lambda f, x, y, z: -1 * ((np.floor(z) % 5 == 0) & (f != TOP))
KINDS = (("cpu", "teal"), ("gpu", "plum"), ("ram", "sky"), ("disk", "amber"))


def stilted(s):
    for x in (3, 16, 29, 42):
        for y in (3, 16, 29, 42):
            if x in (3, 42) or y in (3, 42):
                box(s, x, y, 0, 3, 3, 4, "oak", 0, line=True)
    box(s, 1, 1, 4, 46, 46, 2.4, "wood", 0, planks, line=True)


def pipes(s):
    """Sea water goes up one and comes down the other, beside the door."""
    for y, ramp in ((19, "navy"), (23, "moss")):
        s.tube(46.6, y, 0, 1.5, 30, ramp, lit=0)
        for z in (8, 17, 26):
            s.tube(46.6, y, z, 2, 1.4, "steel", lit=1)


for hot in (False, True):
    edge = "red" if hot else "teal"
    s = Sprite(f"isledc{'-hot' if hot else ''}", (3, 3))
    stilted(s)
    box(s, A, A, 6.4, B - A, B - A, 23.6, "paper", 0, louvres)
    box(s, B, 5, 6.4, .5, 9, 14, "wood", -1), box(s, B + .5, 6, 6.4, .1, 7, 12, "glass", 0)
    for k in range(4):
        box(s, B + 3.6 - k * 1.2, 5.5, k * 1.6, 1.4, 8, 1.6, "oak", 1)
    pipes(s)
    box(s, A - .6, B, 27.6, B - A + 1.2, .8, 2.4, edge, 1), keep(box(s, B, A - .6, 27.6, .8, B - A + 1.2, 2.4, edge, 2))
for i, (kind, ramp) in enumerate(KINDS):
    for hot in (False, True):
        for level in range(7):
            s = Sprite(f"isledc-{kind}-{'hot-' if hot else ''}{level}", (3, 3), outline=False)
            box(s, 5.5 + i * 9.7, B, 6.5, 8, .3, 19, "paper", 0), box(s, B, 38.6 - i * 6, 6.5, .3, 5, 19, "paper", 0)
            for level_row in range(6):
                on = level_row < level
                r, k = ("red" if hot else ramp) if on else "steel", 1 if on else 2
                box(s, 6.3 + i * 9.7, B + .3, 7.5 + level_row * 3, 6.4, .2, 2, r, k), box(s, B + .3, 39.2 - i * 6, 7.5 + level_row * 3, .2, 3.8, 2, r, k + 1)
            keep(s)
for lit in range(5):
    for failed in (0, 1):
        s = Sprite(f"isledc-up-{lit}-{failed}", (3, 3))
        box(s, A, A, 0, B - A, B - A, 14, "paper", 0, louvres)
        for i in range(4):
            r, k = ("teal", 1) if i < lit else ("steel", 2)
            box(s, 5.5 + i * 9.7, B, 3.5, 8, .3, 6, r, k), box(s, B, 38.6 - i * 6, 3.5, .3, 5, 6, r, k + 1 if i < lit else 0)
        edge = "red" if failed else "teal"
        box(s, A - .6, B, 11.6, B - A + 1.2, .8, 2.4, edge, 1), keep(box(s, B, A - .6, 11.6, .8, B - A + 1.2, 2.4, edge, 2))
for turn in (0, 1):  # a deck with two great fans under it and two sails of canvas over the other half
    s = Sprite(f"isledc-roof-{turn}", (3, 3))
    box(s, A - 1.4, A - 1.4, 0, B - A + 2.8, B - A + 2.8, 2, "paper", 1, line=True), box(s, A + 1, A + 1, 2, B - A - 2, B - A - 2, .2, "oak", 0, planks)
    blades = lambda cx, cy: lambda f, x, y, z: np.where((f == TOP) & (np.floor(np.arctan2(y - cy, x - cx) / (np.pi / 4) + turn) % 2 == 0), 3, 0)
    for x, y in ((14, 33), (33, 14)):
        s.tube(x, y, 2, 9, 5, "paper", louvres, 0).tube(x, y, 7, 7.4, .6, "steel", blades(x, y), -1).tube(x, y, 7.6, 1.6, 1, "paper", lit=1)
    for x, y, ramp, high in ((6, 6, "paper", 17), (28, 28, "pink", 14)):  # sails, each on its mast, higher at one corner
        for dx, dy, z in ((0, 0, high), (15, 0, high - 5), (0, 15, high - 5), (15, 15, high - 8)):
            box(s, x + dx, y + dy, 2, .9, .9, z, "oak", 1)
        for u in range(5):
            for v in range(5):
                if u + v < 8:
                    box(s, x + u * 3, y + v * 3, 2 + high - (u + v) * 1.1, 3.1, 3.1, .9, ramp, 1 - (u + v) % 2 * (ramp == "pink"))
    keep(s)


# White and pale blue take up most of these walls and roofs, so they're a step down from what the sun would make them.
for s in ALL:
    if s.name.startswith(("islecolonial", "isleterrace", "islestilts", "islehall", "isledome", "islerondo", "islebeacon", "islesail", "islewave", "isledc")):
        s.parts = [(k, g, ramp, tex, lit - (ramp in ("paper", "sky")), faces, line) for k, g, ramp, tex, lit, faces, line in s.parts]
