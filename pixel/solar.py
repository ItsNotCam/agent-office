"""The garden cities of the solarpunk biome: white marble with thin lines of gold, glass from floor to ceiling, gardens on the roofs and solar panels. And
what's left of the old world outside their domes: ruins, wrecks and dead trees. The names of all but the buildings begin with sol-."""
import numpy as np
from PIL import Image

from city import ring, rounded
from engine import INK, LEFT, NAMES, RIGHT, TOP, Sprite, colours, noise
from isles import Palm
from tiles import ALL, keep

# Solarpunk's own colours: white marble and gold, glass, green, blossom, and solar panels.
colours(
    marble="#70748a #a6aabb #d2d5dd #ecedf0 #faf9f7 #ffffff",
    gold="#6b4512 #a06f1c #cf9a2e #ecc04f #ffe08a #fff4c9",
    pane="#1b3549 #2b5a77 #4a8dab #7fbdd2 #b7e2ec #f0fbfb",
    aqua="#0e4650 #137078 #1f9c98 #4cc6b6 #90e4d1 #d9faf0",
    verd="#12332a #1a5037 #2a7440 #4a9a48 #7fc04e #bfe06c",
    bloom="#5c1d4a #932a69 #ca3f8b #ea6cab #f8a4ca #ffdbe9",
    flag="#87775f #a8977b #c5b494 #dacbad #ebdec4 #f8f0dd",
    ash="#2c282a #433d3c #5b534f #756b63 #918577 #ada08d",
    rust="#331a1b #58291f #83412a #ad6139 #cc8853 #e5b382",
    solar="#10223d #193860 #25558c #3c7db8 #74b0d9 #bde0f1",
    cast="#3a393f #535258 #706e73 #8e8c8f #adaaaa #cdc9c4",
)

FLOOR = 11
C = 24  # the middle of a building
MARBLE, GOLD, PANE, GREEN = (NAMES.index(n) for n in ("marble", "gold", "pane", "verd"))


class Storey(Sprite):
    """A floor of a building. It only has a dark line down its sides, so that the floors run on into each other as one white tower."""

    def draw(self):
        im, at = super().draw()
        a = np.array(im)
        ink = np.array([int(INK[i:i + 2], 16) for i in (1, 3, 5)])
        solid = a[..., 3] > 0
        edge, here = np.zeros_like(solid), np.arange(a.shape[1])
        for row in np.nonzero(solid.any(1))[0]:
            edge[row, [here[solid[row]][0], here[solid[row]][-1]]] = True
        for col in here:  # where it runs straight up, and not where the floor curves round at the bottom
            rows = np.nonzero(edge[:, col])[0]
            for run in np.split(rows, np.nonzero(np.diff(rows) > 1)[0] + 1):
                if len(run) < 4:
                    edge[run, col] = False
        a[solid & (a[..., :3] == ink).all(-1) & ~edge] = 0
        return Image.fromarray(a), at


# ---------- glass and marble ----------

# How the glass of a floor looks. It mirrors the sky, and where somebody is at work there's warm light behind some of it.
at_work = lambda v: ("gold", 1) if v > .95 else ("gold", 2) if v > .84 else ("pane", 1) if v > .3 else ("pane", 0)
LOOKS = {"on": at_work, "on2": at_work, "on3": at_work, "off": lambda v: ("pane", -2) if v > .7 else ("pane", -3),
         "red": lambda v: ("red", 1 if v > .4 else 0), "calm": lambda v: ("leaf", 1 if v > .4 else 0)}
# Marble has thin grey veins.
vein = lambda f, x, y, z: -(np.abs(np.sin((x - y) * .31 + np.sin(z * .37 + x * .11) * 1.7 + np.sin(y * .23) * 1.3)) < .045).astype(int)


def glazed(look, seed, wide=5., lo=2.2, hi=10., post=.9, kind="square", every=1):
    """A wall of glass between slim marble posts, `wide` apart, from `lo` to `hi` up. `kind` is 'arch' for a round top. Panes have a glint across them."""
    def skin(wall, along, length, z):
        n = max(1, round(length / wide))
        w = length / n
        cell, u = np.floor(along / w), along % w
        picks = [look(float(noise(int(c) // every, wall, seed))) for c in cell]
        inside = (u > post) & (z > lo) & (z < hi)
        if kind == "arch":
            r = (w - post) / 2
            inside &= (z < hi - r) | (np.hypot(u - post - r, z - hi + r) < r)
        glint = ((u + z * .7) % 9 < 1.5) & np.array([p[0] == "pane" and p[1] > -2 for p in picks])
        return inside, np.array([NAMES.index(p[0]) for p in picks]), np.array([p[1] for p in picks]) + glint
    return skin


def portholes(look, seed, wide=9., r=3.):
    """Marble with round windows in rings of gold."""
    def skin(wall, along, length, z):
        n = max(1, round(length / wide))
        w = length / n
        cell, d = np.floor(along / w), np.hypot(along % w - w / 2, z - 6.4) - r
        picks = [look(float(noise(int(c), wall, seed))) for c in cell]
        return d < 1, np.where(d < 0, np.array([NAMES.index(p[0]) for p in picks]), GOLD), np.where(d < 0, np.array([p[1] for p in picks]), 0)
    return skin


def slab(s, shape, z, h=2.4, gold=True):
    """The edge of a floor: a band of marble, with a thin line of gold under it."""
    if gold:
        s.prism(shape, z, .9, "gold", 0, smooth=True, line=False)
    return s.prism(shape, z + (.9 if gold else 0), h, "marble", 1, smooth=True, line=False)


def tufts(s, points, z, seed, many=.4, blooms=.25, size=1.5):
    """What grows along the edge of a terrace: small green cushions, some of them in blossom, and a few that hang over it."""
    for k, (x, y) in enumerate(points):
        if x + y < 2 * C - 6 or float(noise(k, seed, 3)) > many:  # nobody sees the back
            continue
        r = size * (.75 + .5 * float(noise(k, seed, 5)))
        ramp = "bloom" if float(noise(k, seed, 7)) < blooms else "verd"
        s.ball(x, y, z + r * .4, r, ramp, lit=1, rz=r * .8, line=False)
        if float(noise(k, seed, 9)) < .3:
            s.ball(x + .5, y + .5, z - 1.2, r * .55, ramp, lit=0, rz=1.8, line=False)
    return s


def panel(s, x, y, z, w, d):
    """A solar panel in a white frame, in three steps up towards the back."""
    cells = lambda f, a, b, c: np.where(f == TOP, np.where((np.floor(a - x) % 4 == 0) | (np.floor(b - y) % 4 == 0), 1, -1), -1)
    for k in range(3):
        s.box(x, y + d * (2 - k) / 3, z + .6 + k * 1.2, w, d / 3, .9, "solar", cells, 0, line=False)
    return s


def little_tree(s, x, y, z, r=3.6, ramp="verd", trunk=3):
    return s.box(x - .5, y - .5, z, 1, 1, trunk, "wood", lit=0, line=False).ball(x, y, z + trunk + r * .7, r, ramp, rz=r, line=False).ball(x - r * .3, y + r * .35, z + trunk + r * 1.2, r * .6, ramp, lit=1, line=False)


def ribbed(x0, y0, n, look=None, seed=0, thick=.17, rows=6, turn=0.):
    """The skin of a dome: glass between ribs of marble that run up to its top, with a ring of gold now and then."""
    def skin(x, y, z):
        t = (np.arctan2(y - y0, x - x0) / 2 / np.pi * n + turn) % 1
        rib, ringed = np.abs(t - .5) > .5 - thick, np.floor(z) % rows == 0
        return ~rib, np.where(ringed, GOLD, PANE), np.where(ringed, 0, 1 + (noise(np.floor(t * 2), np.floor(z / 3), seed) > .7))
    return skin


# ---------- the tall buildings ----------

ellipse = lambda a, b, turn, n=40: [(C + a * np.cos(t) * np.cos(q) - b * np.sin(t) * np.sin(q), C + a * np.cos(t) * np.sin(q) + b * np.sin(t) * np.cos(q))
                                    for q in (np.radians(turn),) for t in np.arange(n) / n * 2 * np.pi]
STYLES = {}  # name: how many different floors there are


def style(name, variants, shape, wall, garden, roof, smooth=True, foot=2.4, wide=.6):
    """`shape(k, o)` is the outline of floor k, `o` outside its wall. The others draw a floor's walls, what grows on it, and the roof."""
    seed = len(STYLES) * 90
    for k in range(variants):
        for j, (state, look) in enumerate(LOOKS.items()):
            s = Storey(f"{name}-{state}-{k}", (3, 3))
            wall(s, k, look, seed + k * 40 + j * 17)
            garden(s, k)
            keep(s)
        s = Sprite(f"{name}-roof-{k}", (3, 3))
        roof(s, k)
        keep(s)
    # The ground floor is a hall of glass behind marble arches, on two steps.
    s, out = Sprite(f"{name}-base", (3, 3)), shape(0, wide)
    s.prism(shape(0, foot), 0, 1, "marble", -1, smooth=smooth).prism(shape(0, foot - 1.2), 1, 1, "marble", 0, smooth=smooth, line=False)
    s.prism(out, 2, 12, "marble", 0, glazed(at_work, seed + 7, 7.4, 2, 12.4, 1.5, "arch"), smooth, line=False)
    slab(s, shape(0, wide + 1), 12.2, 1.2)
    inside = lambda y: all((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (C - p[0]) >= 0 for p, q in zip(out, out[1:] + out[:1]))
    at = next(y for y in np.arange(48, 0, -.25) if inside(y))
    s.box(19, at - 5, 2, 10, 5.6, 9.4, "gold", lit=0, line=False).box(20, at + .6, 2, 3.7, .1, 8.4, "pane", lit=2, line=False).box(24.3, at + .6, 2, 3.7, .1, 8.4, "pane", lit=1, line=False)  # the door
    s.box(17.5, at - 5, 11.4, 13, 8, 1.3, "marble", lit=1)
    keep(s)
    STYLES[name] = variants


def fins(s, points, h=FLOOR, r=1.1, z=0):
    """Slim marble fins that run up a tower."""
    for x, y in points:
        if x + y > 2 * C - 10:
            s.tube(x, y, z, r, h, "marble", lit=1)
    return s


# A slender tower like a bullet: marble fins from the ground up with glass between them, which close over its top.
spire = lambda k, o: ring(40, 15.5 + o)


def spire_wall(s, k, look, seed):
    s.prism(spire(k, 0), 0, FLOOR, "marble", 0, glazed(look, seed, 4.6, 1.4, 11, .7), True, line=False)
    s.prism(spire(k, .5), 0, .8, "gold", 0, smooth=True, line=False)
    fins(s, ring(12, 16.4, 15))


def spire_roof(s, k):
    s.prism(spire(k, 1.4), 0, 1.4, "marble", 1, smooth=True).prism(spire(k, .6), 1.4, .8, "gold", 0, smooth=True, line=False)
    s.ball(C, C, 2, 15.6, "marble", 1, rz=36, half=True, skin=ribbed(C, C, 12, thick=.2, rows=9, turn=.5 - 15 / 30))
    s.box(C - .5, C - .5, 36, 1, 1, 9, "gold", lit=1)


style("sunspire", 1, spire, spire_wall, lambda s, k: None, spire_roof, foot=5, wide=2.4)

# Round terraces, one on top of the other and each a bit smaller: broad white slabs with glass set back between them.
tier = lambda k, o: ring(48, max(12, 21.5 - 1.3 * k) + o)


def tier_wall(s, k, look, seed):
    s.prism(tier(k, -1.6), 0, FLOOR, "marble", 0, glazed(look, seed, 5, 1, 8.2, .8), True, line=False)
    slab(s, tier(k, 1), FLOOR - 3.6, 2.7)


def tier_roof(s, k):
    r = max(12, 21.5 - 1.3 * k)
    s.prism(tier(k, 1), 0, 1.4, "marble", 1, smooth=True).prism(tier(k, -.6), 1.4, .3, "verd", 0, smooth=True, line=False)
    s.prism(ring(32, r * .55), 1.4, 6, "marble", 0, glazed(at_work, 5, 4.4, 1.4, 7, .8), True).prism(ring(32, r * .62), 7.2, 1.4, "marble", 1, smooth=True)
    s.ball(C, C, 8.6, r * .5, "marble", 1, rz=r * .42, half=True, skin=ribbed(C, C, 10, rows=40)).box(C - .5, C - .5, 8 + r * .42, 1, 1, 4, "gold", lit=1)
    tufts(s, tier(k, -2)[::2], 1.6, 21 + k, .75, .3, 1.9)


style("tiers", 8, tier, tier_wall, lambda s, k: tufts(s, tier(k, .2)[::2], FLOOR, 50 + k, .34, .3, 1.5), tier_roof)

# Flats with deep balconies: every other floor sticks out further, and has a garden on it.
terrace = lambda k, o: rounded(5 - o, 43 + o, 9)


def terrace_wall(s, k, look, seed):
    out = 2.4 if k % 2 else .6
    s.prism(terrace(k, -2), 0, FLOOR, "marble", 0, glazed(look, seed, 5.6, 1, 8.2, .8), True, line=False)
    slab(s, terrace(k, out), FLOOR - 3.6, 2.7)


def terrace_garden(s, k):
    if k % 2:
        edge = [(44, t) for t in range(9, 44, 3)] + [(t, 44) for t in range(9, 44, 3)]
        tufts(s, edge, FLOOR, 80 + k, .5, .3, 1.7)


def terrace_roof(s, k):
    s.prism(terrace(k, 1.4), 0, 1.6, "marble", 1, smooth=True).prism(terrace(k, 0), 1.6, .3, "verd", 0, smooth=True, line=False)
    s.prism(rounded(8, 27, 6), 1.8, 8, "marble", 0, glazed(at_work, 9, 5, 2.4, 8.6, .9), True).prism(rounded(7, 28, 7), 9.8, 1.8, "marble", 1, smooth=True)
    panel(s, 10, 10, 11.4, 15, 14)
    s.prism(rounded(31, 40, 3), 1.8, .7, "aqua", 1, smooth=True)
    little_tree(s, 35, 21, 1.8, 3.6), little_tree(s, 15, 36, 1.8, 4), little_tree(s, 24, 38, 1.8, 2.8, "bloom")
    tufts(s, [(42, t) for t in range(9, 43, 4)] + [(t, 42) for t in range(9, 43, 4)], 1.8, 91, .7, .3, 1.8)


style("terrace", 2, terrace, terrace_wall, terrace_garden, terrace_roof)

# A hall of glass: eight sides, held by marble at the corners, under a dome.
crystal = lambda k, o: ring(8, 21 + o, 22.5)


def crystal_wall(s, k, look, seed):
    s.prism(crystal(k, 0), 0, FLOOR, "marble", 1, glazed(look, seed, 5.2, .9, 11, .6), line=False).prism(crystal(k, .5), 0, .8, "gold", 0, line=False)
    fins(s, ring(8, 21.2, 22.5), r=1.2)


def crystal_roof(s, k):
    s.prism(crystal(k, 1.6), 0, 2.2, "marble", 1).ball(C, C, 2.2, 19, "marble", 1, rz=17, half=True, skin=ribbed(C, C, 16, thick=.12, rows=6))
    s.tube(C, C, 18, 3.6, 2, "marble", lit=1).ball(C, C, 20, 2.4, "gold", 1, rz=2.4)


style("crystal", 1, crystal, crystal_wall, lambda s, k: None, crystal_roof, smooth=False)

# A white house of curves, with round windows ringed with gold and a corner of glass.
villa = lambda k, o: rounded(5 - o, 43 + o, 15)


def villa_wall(s, k, look, seed):
    round_, open_ = portholes(look, seed), glazed(look, seed + 3, 5, 1.6, 8.8, .8)

    def skin(wall, along, length, z):
        a, b = round_(wall, along, length, z), open_(wall, along, length, z)
        glass = np.abs(along / length - (.125 if k % 2 else .25)) < .115
        return np.where(glass, b[0], a[0]), np.where(glass, b[1], a[1]), np.where(glass, b[2], a[2])
    s.prism(villa(k, 0), 0, FLOOR, "marble", 0, skin, True, line=False)
    slab(s, villa(k, 1.4), FLOOR - 2.2, 1.3)


def villa_roof(s, k):
    s.prism(villa(k, 1.6), 0, 2, "marble", 1, smooth=True).prism(villa(k, -.4), 2, .3, "verd", 0, smooth=True, line=False)
    s.prism(rounded(9, 28, 9), 2.3, 7, "marble", 0, portholes(at_work, 5, 8, 2.2), True).prism(rounded(8, 29, 10), 9.3, 1.6, "marble", 1, smooth=True)
    panel(s, 11, 11, 10.6, 15, 14)
    s.prism(rounded(31, 40, 4), 2.3, .7, "aqua", 1, smooth=True)
    little_tree(s, 34, 20, 2.3, 3), little_tree(s, 18, 36, 2.3, 4, "bloom"), little_tree(s, 27, 39, 2.3, 2.6)
    tufts(s, villa(k, -2)[::2], 2.4, 60 + k, .7, .3, 1.8)


style("villa", 2, villa, villa_wall, lambda s, k: tufts(s, villa(k, .8)[::2], FLOOR, 70 + k, .22, .5, 1.5), villa_roof)

# Town houses: a frame of marble round deep windows from floor to ceiling, with a rail of gold.
frame = lambda k, o: [(44 + o, 44 + o), (4 - o, 44 + o), (4 - o, 4 - o), (44 + o, 4 - o)]


def frame_wall(s, k, look, seed):
    s.prism(frame(k, -1.6), 0, FLOOR, "marble", -1, glazed(look, seed, 6.4, .8, 9.4, .5), line=False)
    for t in (4, 17, 30.4, 42.6):  # the posts, from floor to floor
        s.box(t, 42.6, 0, 1.6, 1.6, FLOOR, "marble", vein, 1, line=False).box(42.6, t, 0, 1.6, 1.6, FLOOR, "marble", vein, 1, line=False)
    s.box(4, 4, FLOOR - 1.8, 40.2, 40.2, 1.8, "marble", vein, 0, line=False)
    s.box(5.6, 43.6, 2.6, 37, .3, .7, "gold", lit=1, line=False).box(43.6, 5.6, 2.6, .3, 37, .7, "gold", lit=1, line=False)


def frame_garden(s, k):
    tufts(s, [(43.4, t) for t in range(7, 42, 3)] + [(t, 43.4) for t in range(7, 42, 3)], 1, 15 + k, .2, .35, 1.3)


def frame_roof(s, k):
    s.prism(frame(k, .8), 0, 2, "marble", 1).prism(frame(k, -1), 2, .3, "flag", 1, line=False)
    for x in (8, 23, 38):  # a pergola, white, with blossom on it
        for y in (26, 40):
            s.box(x, y, 2.3, 1.2, 1.2, 7.4, "marble", lit=1)
    for y in range(25, 42, 3):
        s.box(6, y, 9.7, 36, 1.2, 1, "marble", lit=1, line=False)
    for n in range(10):
        s.ball(8 + 32 * float(noise(n, 1, 12)), 26 + 14 * float(noise(n, 2, 12)), 11, 2.4, "bloom" if n % 3 == 0 else "verd", lit=1, rz=1.6, line=False)
    panel(s, 8, 7, 2.3, 15, 14), panel(s, 26, 7, 2.3, 15, 14)


style("frame", 2, frame, frame_wall, frame_garden, frame_roof, smooth=False, foot=1.6)

# An office of glass in a net of gold, with marble round every fourth floor.
lattice = lambda k, o: rounded(5 - o, 43 + o, 5)


def lattice_wall(s, k, look, seed):
    pane = glazed(look, seed, 4.7, 0, 11, .4, every=2)

    def skin(wall, along, length, z):
        on, ramp, more = pane(wall, along, length, z)
        up = z + FLOOR * (k % 2)
        net = (np.abs((along * 22 / 18 + up) % 22 - 11) < .75) | (np.abs((along * 22 / 18 - up) % 22 - 11) < .75)
        return np.ones(z.shape, bool), np.where(net, GOLD, np.where(on, ramp, MARBLE)), np.where(net, 1, np.where(on, more, 1))
    s.prism(lattice(k, 0), 0, FLOOR, "marble", 0, skin, True, line=False)
    slab(s, lattice(k, .9), FLOOR - 1.5 if k % 2 else -.4, 1.4 if k % 2 else .9, False)


def lattice_roof(s, k):
    s.prism(lattice(k, 1.4), 0, 2.2, "marble", 1, smooth=True).prism(lattice(k, -.8), 2.2, .3, "verd", 0, smooth=True, line=False)
    for y in (9, 23):
        panel(s, 9, y, 2.4, 17, 12)
    for n, (x, y) in enumerate(((34, 12), (35, 24), (33, 36), (22, 39))):
        little_tree(s, x, y, 2.4, 3.4, "bloom" if n == 1 else "verd")
    tufts(s, [(41, t) for t in range(8, 42, 4)] + [(t, 41) for t in range(8, 42, 4)], 2.4, 35, .7, .3, 1.8)


style("lattice", 2, lattice, lattice_wall, lambda s, k: None, lattice_roof)

# Three slender towers grown together, each closing like a bud.
LOBES = ((C - 9, C + 8, 11), (C + 8, C - 9, 11), (C + 6, C + 6, 12))


def petal_wall(s, k, look, seed):
    s.tube(C - 6, C - 6, 0, 11, FLOOR, "marble", lit=-1)
    for n, (x, y, r) in enumerate(LOBES):
        s.prism(ring(28, r, 0, x, y), 0, FLOOR, "marble", 0, glazed(look, seed + n, 4.2, 1.2, 11, .7), True, line=False).prism(ring(28, r + .4, 0, x, y), 0, .8, "gold", 0, smooth=True, line=False)
        for p, q in ring(8, r + .6, 0, x, y):
            if p + q > x + y - 6:
                s.tube(p, q, 0, 1, FLOOR, "marble", lit=1)


def petal_roof(s, k):
    s.tube(C - 6, C - 6, 0, 12, 1.6, "marble", lit=0)
    for (x, y, r), high in zip(LOBES, (20, 20, 31)):
        s.prism(ring(28, r + 1, 0, x, y), 0, 1.6, "marble", 1, smooth=True)
        s.ball(x, y, 1.6, r, "marble", 1, rz=high, half=True, skin=ribbed(x, y, 8, thick=.2, rows=8, turn=.5)).box(x - .5, y - .5, high + .6, 1, 1, 4, "gold", lit=1)


style("petal", 1, lambda k, o: ring(24, 20.5 + o), petal_wall, lambda s, k: None, petal_roof, foot=4.6, wide=2.6)


# ---------- the small houses, on the map and in the parks ----------

def roof_garden(s, shape, z, seed, bushes=6, span=(4, 30)):
    s.prism(shape, z, .3, "verd", 0, smooth=True, line=False)
    for n in range(bushes):
        x, y = (span[0] + (span[1] - span[0]) * float(noise(n, seed, q)) for q in (1, 2))
        s.ball(x, y, z + 1, 1.8, "bloom" if n % 3 == 0 else "verd", lit=1, rz=1.6, line=False)
    return s


def low_house(s, shape, h, seed, look=at_work, wide=5.4):
    s.prism(shape(1.6), 0, 1, "marble", -1, smooth=True).prism(shape(0), 1, h, "marble", 0, glazed(look, seed, wide, 2.6, h - .6, 1.), True)
    return slab(s, shape(1.4), h + 1, 1.8)


# A round house in two storeys, with a dome of glass.
s = Sprite("sol-rotunda", (3, 3))
low_house(s, lambda o: ring(40, 17 + o, 0, 20, 20), 9, 200)
s.prism(ring(40, 16.4, 0, 20, 20), 12.8, .3, "verd", 0, smooth=True, line=False).prism(ring(32, 10, 0, 20, 20), 13, 5, "marble", 0, glazed(at_work, 201, 4.4, 13.6, 18, .9), True)
s.prism(ring(32, 11, 0, 20, 20), 18, 1.4, "marble", 1, smooth=True).ball(20, 20, 19.4, 9, "marble", 1, rz=8, half=True, skin=ribbed(20, 20, 12, rows=40)).box(19.5, 19.5, 27, 1, 1, 3, "gold", lit=1)
keep(tufts(s, ring(24, 14.6, 0, 20, 20), 13, 5, .7, .35, 1.7))

# A villa in two halves of different height, with a pool.
s = Sprite("sol-villa", (3, 3))
low_house(s, lambda o: rounded(3 - o, 25 + o, 8), 10, 210)
s.prism(rounded(4, 24, 7), 13.8, .3, "flag", 1, smooth=True, line=False)
panel(s, 6, 6, 14, 16, 14)
part = lambda o: [(x + 2, y + 21) for x, y in rounded(-o, 17 + o, 6)]
low_house(s, part, 6, 211)
roof_garden(s, part(-.4), 9.8, 3, 4, (4, 16))
for x, y in ((6, 27), (14, 32)):
    s.ball(x, y, 11, 2, "bloom" if x == 6 else "verd", lit=1, rz=1.6, line=False)
s.prism([(x + 24, y + 24) for x, y in rounded(0, 14, 5)], 0, 1, "marble", 1, smooth=True).prism([(x + 24, y + 24) for x, y in rounded(1.4, 12.6, 4)], 1, .2, "aqua", 1, smooth=True, line=False)
keep(s)

# Town houses in a row, each with a garden on its roof.
s = Sprite("sol-row", (3, 3))
for n, (y, h) in enumerate(((2, 15), (15, 11), (28, 15))):
    out = [(x, y + v) for x, v in ((36, 0), (36, 12), (4, 12), (4, 0))]
    s.prism(out, 0, h, "marble", 0, glazed(at_work, 220 + n, 4.2, 1.6, h - 1.4, 1.1), line=False)
    s.prism([(37, y - .4), (37, y + 12.6), (3, y + 12.6), (3, y - .4)][::1], h, 1.4, "marble", 1).box(4, y + .6, h + 1.4, 32, 11, .3, "verd", lit=0, line=False)
    panel(s, 6, y + 1.5, h + 1.6, 13, 9)
    little_tree(s, 30, y + 6, h + 1.6, 2.6, "bloom" if n == 1 else "verd", 2)
keep(s)

# A glasshouse with rows of vegetables behind the panes.
s = Sprite("sol-glass", (3, 3)).box(1, 5, 0, 38, 28, 1.4, "marble", lit=0)
crops = lambda wall, a, length, z: (np.ones(z.shape, bool), np.where((a % 6 < .9) | (z > 8.6), MARBLE, np.where(z < 2.2 + 3 * noise(np.floor(a), wall, 7), GREEN, PANE)), np.where((a % 6 < .9) | (z > 8.6), 1, np.where(z < 5, 0, 1)))
s.prism([(38, 6), (38, 32), (2, 32), (2, 6)], 1.4, 8, "marble", 0, crops, line=False)
bars = lambda f, x, y, z: np.where((np.floor(x) % 6 == 2) | (np.abs(y - 19) < .8), 2, np.where(noise(np.floor(x / 2), np.floor(y / 2), 3) > .7, -1, 0))
for k in range(6):
    s.box(2, 6 + 2 * k, 9.4 + 1.5 * k, 36, 26 - 4 * k, 1.5, "pane", bars, 0, line=False)
keep(s.box(2, 18.2, 18, 36, 1.6, 1, "marble", lit=1, line=False))

# A market: stalls under white and gold awnings round a tree.
s = Sprite("sol-market", (3, 3)).prism(rounded(1, 39, 12), 0, .8, "flag", 1, smooth=True)
little_tree(s, 14, 14, .8, 7, "verd", 6)
for n, (x, y, ramp) in enumerate(((22, 4, "gold"), (4, 24, "bloom"), (23, 23, "aqua"))):
    s.box(x, y, .8, 13, 9, 4, "marble", lit=0)
    for k in range(5):
        s.ball(x + 1.8 + 2.4 * k, y + 7.6, 5.4, 1.3, ("red", "amber", "verd", "bloom", "gold")[(k + n) % 5], lit=1, line=False)
    s.box(x, y, .8, .8, .8, 11, "marble", lit=1, line=False).box(x + 12.4, y + 8.6, .8, .8, .8, 9, "marble", lit=1, line=False).box(x, y + 8.6, .8, .8, .8, 9, "marble", lit=1, line=False)
    for k in range(3):
        s.box(x - 1, y - 1 + 3.8 * k, 12.4 - k * 1.3, 15, 4, 1.2, ramp, lambda f, a, b, z: np.where(np.floor(a / 2.5) % 2 == 0, 9, 0), 0, line=k == 2)
keep(s)

# A pavilion by an orchard: a marble shell on slim posts, with fruit trees.
s = Sprite("sol-orchard", (3, 3)).prism(rounded(0, 40, 9), 0, .6, "verd", -1, smooth=True)
for x, y in ((33, 7), (33, 19), (33, 31), (8, 33), (20, 33)):
    little_tree(s, x, y, .6, 4.4)
    for k in range(5):
        s.dot(x + 3 * float(noise(x, k, 1)) + 1, y + 3 * float(noise(y, k, 2)), 7 + 4 * float(noise(x, y, k)), "amber", 3)
s.prism(ring(24, 11, 0, 13, 13), .6, 1, "marble", 0, smooth=True).prism(ring(24, 8.4, 0, 13, 13), 1.6, 7, "marble", 0, glazed(at_work, 230, 4.6, 2, 8.4, .8), True)
keep(s.ball(13, 13, 8.6, 12, "marble", 1, rz=7, half=True).ball(13, 13, 15.4, 1.6, "gold", 1))


# ---------- the data center ----------

# A cool hall of glass and marble with plants inside, and water that falls down over its corner into a basin. Its columns of light are in the glass, one each
# for the CPU, GPU, RAM and disk. They're separate pictures, six rows that fill up from the bottom. `hot` is when something needs a look.
A, B = 3, 45
hall = lambda o: rounded(A - o, B + o, 7)


def inside(wall, along, length, z):
    """Ferns behind the panes, low down and dark, so that the columns of light stand out."""
    u = along % 6
    post, leaf = u < .9, z < 7 + 5 * noise(np.floor(along / 2), wall, 9)
    return np.ones(z.shape, bool), np.where(post, MARBLE, np.where(leaf, GREEN, PANE)), np.where(post, 0, np.where(leaf, -1 - (noise(np.floor(along), np.floor(z), 4) > .5), -1))


falls = lambda f, x, y, z: np.where(noise(np.floor(y), np.floor(z / 6)) > .55, 2, np.where(noise(np.floor(y), 3) > .6, 1, 0))
for hot in (False, True):
    s = Sprite(f"glade{'-hot' if hot else ''}", (3, 3)).prism(hall(1.6), 0, 2, "marble", -1, smooth=True).prism(hall(.8), 2, 2, "marble", 0, smooth=True, line=False)
    s.prism(hall(0), 4, 23, "marble", 0, inside, True, line=False)
    s.prism(hall(.5), 26.4, 1, "red" if hot else "gold", 1, smooth=True, line=False).prism(hall(.8), 27.4, 2.6, "marble", 1, smooth=True, line=False)
    s.box(B, 6, 0, 3.6, 13, 3, "marble", lit=1).box(B + .8, 7, 3, 2, 11, .2, "aqua", lit=1, line=False)  # the basin
    keep(s.box(B, 9, 3, 1.3, 7, 27, "aqua", falls, 0, line=False).box(B + 1, 8.4, 3, 1, 8, 1.6, "aqua", lit=2, line=False))
for i, (kind, ramp) in enumerate((("cpu", "aqua"), ("gpu", "bloom"), ("ram", "solar"), ("disk", "gold"))):
    for hot in (False, True):
        for level in range(7):
            s = Sprite(f"glade-{kind}-{'hot-' if hot else ''}{level}", (3, 3), outline=False)
            s.box(5.5 + i * 9.7, B, 6.5, 8, .3, 19, "marble", lit=1, line=False).box(B, 38.6 - i * 6, 6.5, .3, 5, 19, "marble", lit=1, line=False)
            for row in range(6):
                on = row < level
                r, k = ("red" if hot else ramp) if on else "solar", 1 if on else -2
                s.box(6.3 + i * 9.7, B + .3, 7.5 + row * 3, 6.4, .2, 2, r, lit=k, line=False).box(B + .3, 39.2 - i * 6, 7.5 + row * 3, .2, 3.8, 2, r, lit=k + 1, line=False)
            keep(s)
for lit in range(5):  # storeys for what chats are running: a light each for up to four of them
    for failed in (0, 1):
        s = Sprite(f"glade-up-{lit}-{failed}", (3, 3)).prism(hall(-1), 0, 12, "marble", 0, inside, True, line=False)
        for i in range(4):
            r, k = ("aqua", 1) if i < lit else ("solar", -2)
            s.box(5.5 + i * 9.7, B - 1, 3.5, 8, .3, 6, r, lit=k, line=False).box(B - 1, 38.6 - i * 6, 3.5, .3, 5, 6, r, lit=k + 1 if i < lit else 0, line=False)
        s.prism(hall(0), 11, .9, "red" if failed else "gold", 1, smooth=True, line=False).prism(hall(.4), 11.9, 2.1, "marble", 1, smooth=True, line=False)
        keep(s.box(B - 1, 9, 0, 2.3, 7, 14, "aqua", falls, 0, line=False))
for turn in (0, 1):  # a garden with a pond that runs over the edge, and a dome of glass
    s = Sprite(f"glade-roof-{turn}", (3, 3)).prism(hall(1), 0, 2, "marble", 1, smooth=True).prism(hall(-1), 2, .3, "verd", 0, smooth=True, line=False)
    wave = lambda f, x, y, z: np.where((np.floor(np.hypot(x - 30, y - 30) - turn * 2) % 4 == 0), 1, 0)
    s.prism([(x, y) for x, y in ring(32, 11.4, 0, 31, 31)], 2, .8, "marble", 1, smooth=True).tube(31, 31, 2.8, 9.8, .2, "aqua", wave, 0)
    s.box(34, 9.6, 2.2, 13, 5.8, .7, "aqua", lambda f, x, y, z: (np.floor(x + turn * 2) % 4 == 0) * 1, 1, line=False).box(33, 10, 2.2, 5, 14, .7, "aqua", lambda f, x, y, z: (np.floor(y + turn * 2) % 4 == 0) * 1, 1, line=False)
    s.prism(ring(32, 10.6, 0, 15, 15), 2, 3, "marble", 0, smooth=True).ball(15, 15, 5, 9.8, "marble", 1, rz=10, half=True, skin=ribbed(15, 15, 12, rows=5)).ball(15, 15, 15, 1.6, "gold", 1)
    for x, y, r, ramp in ((27, 8, 3.4, "verd"), (11, 35, 4, "verd"), (42, 22, 2.4, "bloom"), (19, 41, 2.4, "bloom")):
        little_tree(s, x, y, 2, r, ramp)
    keep(tufts(s, [(42.6, t) for t in range(26, 42, 4)] + [(t, 42.6) for t in range(8, 42, 4)], 2.2, 36, .7, .3, 1.8))


# ---------- what grows inside the domes ----------

for n, (r, tall, tilt) in enumerate(((5.6, 6, 0), (4.6, 5, 1), (6.4, 7, 2))):
    s = Sprite(f"sol-tree-{n}").tube(8, 8, 0, 1.1, tall, "wood")
    for x, y, z, q, lit in ((0, 0, r * .6, 1, -1), (-r * .55, r * .35, r * .5, .66, 0), (r * .55, -r * .2, r * .45, .66, -1), (-r * .15, r * .2, r * 1.25, .68, 1)):
        s.ball(8 + x, 8 + y, tall + z, r * q, "verd", lit=lit, rz=r * q * .86, line=False)
    keep(s)
for n, (r, tall) in enumerate(((5, 5), (4, 4))):  # in blossom
    s = Sprite(f"sol-blossom-{n}").tube(8, 8, 0, 1, tall, "wood")
    for x, y, z, q, lit in ((0, 0, r * .6, 1, -1), (-r * .5, r * .4, r * .6, .66, 1), (r * .5, -r * .1, r * .5, .6, 0), (0, r * .1, r * 1.25, .62, 1)):
        s.ball(8 + x, 8 + y, tall + z, r * q, "bloom", lit=lit, rz=r * q * .86, line=False)
    keep(s)
s = Sprite("sol-cypress").tube(8, 8, 0, .8, 2, "wood")
for k, r in enumerate((2.6, 2.8, 2.4, 1.8, 1.1)):
    s.ball(8, 8, 4 + 3.2 * k, r, "verd", lit=-1 + (k > 2), rz=3, line=False)
keep(s)
s = Sprite("sol-fruit").tube(8, 8, 0, 1, 4, "wood").ball(8, 8, 7.4, 4.4, "verd", lit=0, rz=3.8)
for x, y, z in ((10, 11, 8), (7, 12, 9.4), (11, 7, 9.6), (9, 11, 5.6), (5, 11, 7)):
    s.dot(x, y, z, "amber", 3)
keep(s)
keep(Sprite("sol-bush").ball(8, 8, 1.6, 3, "verd", lit=0, rz=2.6).ball(6, 9.4, 2.6, 1.8, "verd", lit=1, line=False))
keep(Sprite("sol-flower").ball(8, 8, 1.4, 2.8, "bloom", lit=0, rz=2.4).ball(6.4, 9.4, 2.2, 1.6, "bloom", lit=1, line=False).ball(10.4, 7, 1.2, 1.7, "verd", lit=0, line=False))
keep(Palm("sol-palm-0", 2, 17, [(5, 3, 1), (-5, 3, 1), (9, 2, 5), (-8, 3, 4), (6, 1, 7), (-5, 1, 7), (1, 3, 5)], nuts=False))
keep(Palm("sol-palm-1", -3, 13, [(-5, 3, 0), (5, 3, 2), (-9, 2, 5), (8, 2, 4), (-6, 1, 7), (5, 1, 6), (-1, 2, 5)], nuts=False))
s = Sprite("sol-sprout").box(7.6, 7.6, 0, .8, .8, 4, "wood", lit=1, line=False).ball(8, 8, 5, 1.7, "verd", lit=1, line=False)  # one of the young trees that go out into the waste
keep(s)


# ---------- the old world outside ----------

for n, (tall, arms) in enumerate((((17, ((5, 6, -5), (9, 5, 5), (12, 4, -4))), (12, ((4, 5, 5), (7, 4, -5))), (22, ((7, 7, 6), (11, 6, -6), (16, 4, 4)))))):  # burnt trees
    s = Sprite(f"sol-dead-{n}").tube(8, 8, 0, 1.4, 3, "ash", lit=-2).box(7.4, 7.4, 2, 1.3, 1.3, tall - 2, "ash", lit=-2, line=False)
    for z, long, way in arms:
        for k in range(long):
            u = way / abs(way) * (k + 1) * .8
            s.box(7.6 + u, 7.6 - u, z + k * .9, .9, .9, 1.3, "ash", lit=-2 if k < long - 2 else -1, line=False)
    keep(s)
char = lambda f, x, y, z: np.where(f == TOP, np.where(np.hypot(x - 8, y - 8) < 1.2, 1, -1), -(noise(np.floor(x - y), 3) > .6).astype(int))
keep(Sprite("sol-stump-0").tube(8, 8, 0, 2.6, 4, "ash", char, -1).box(9, 6, 4, .8, .8, 2.4, "ash", lit=-2, line=False))
keep(Sprite("sol-stump-1").tube(8, 8, 0, 1.9, 2.6, "ash", char, -1).box(3, 9, 0, 9, 1.8, 1.7, "ash", char, -2))
for n, blocks in enumerate((((4, 4, 6, 5, 3), (9, 8, 4, 4, 2), (3, 10, 3, 3, 4)), ((5, 6, 5, 6, 4), (11, 5, 3, 3, 2)))):
    s = Sprite(f"sol-rubble-{n}")
    for x, y, w, d, h in blocks:
        s.box(x, y, 0, w, d, h, "cast", lambda f, x, y, z: -(noise(np.floor(x), np.floor(y), np.floor(z)) > .75).astype(int), -1)
    keep(s.box(6, 7, 3, .6, .6, 5, "rust", lit=0, line=False))


def ruin(name, parts, seed):
    """What's left of tall buildings: walls with holes for windows, broken off at the top, some of them only a frame. `parts` is [(x, y, wide, deep, tall, how much of it is only frame)]."""
    s = Sprite(name, (3, 3))
    for i, (x, y, w, d, h, bare) in enumerate(parts):
        def holes(f, a, b, z, i=i, h=h):
            u = np.floor(a if f == LEFT else b)
            stain = -(noise(np.floor(u / 2), np.floor(z / 9), i, seed) > .7).astype(int)
            gap = (u % 5 > 1) & (np.floor(z) % 7 > 2) & (z < h - 2)
            return np.where(f == TOP, -1, np.where(gap, -9, stain))
        s.box(x, y, 0, w, d, h, "cast", holes, -1, line=False)
        for u in range(0, w, 3):  # its broken edge
            for v in range(0, d, 3):
                up = float(noise(u, v, i + seed)) * 8 - 2
                if up > 0 and (u + 3 >= w or v + 3 >= d or up > 4):
                    s.box(x + u, y + v, h, min(3, w - u), min(3, d - v), up, "cast", lit=-1, line=False)
        for u in (0, w - 1.2):  # steel that still stands above it
            for v in (0, d - 1.2):
                s.box(x + u, y + v, h, 1.2, 1.2, bare, "rust", lit=-1, line=False)
        if bare > 8:
            s.box(x, y + d - 1.2, h + bare * .6, w, 1.2, 1.2, "rust", lit=0, line=False).box(x + w - 1.2, y, h + bare * .6, 1.2, d, 1.2, "rust", lit=0, line=False)
    for n in range(7):
        a, b = 40 * float(noise(n, seed, 1)), 40 * float(noise(n, seed, 2))
        s.box(a, b, 0, 4, 3, 2, "cast", lit=-2, line=False)
    return keep(s)


ruin("sol-ruin-0", [(8, 8, 15, 15, 62, 14)], 1)
ruin("sol-ruin-1", [(4, 4, 18, 12, 40, 4), (24, 14, 12, 15, 22, 10)], 2)
ruin("sol-ruin-2", [(6, 6, 12, 12, 30, 12), (22, 22, 14, 12, 12, 0)], 3)
ruin("sol-ruin-3", [(5, 5, 21, 21, 78, 9)], 4)
ruin("sol-ruin-4", [(3, 12, 30, 12, 17, 9)], 5)


def wreck(name, long, wide, high, house, lean):
    """A ship that ran aground, rusting. It lies with its bow towards larger x, and its hull shows ribs where the plates are gone."""
    s = Sprite(name, (long // 16 + 1, 2))
    for k in range(long):
        t = k / long
        half = wide / 2 * (1 if t < .62 else max(.08, 1 - ((t - .62) / .38) ** 1.7)) * (.8 + .2 * min(1, t * 6))
        up = high + (3 * max(0, t - .6) ** 1.2 * 5) + lean * t
        gone = .3 < t < .46
        for z0, z1, inset in ((0, up * .35, 1.6), (up * .35, up, 0)):
            w = max(.6, half - inset)
            if gone and z0 and k % 3:
                continue
            s.box(k, 10 - w, z0, 1.02, 2 * w, z1 - z0, "rust", lambda f, x, y, z: -(noise(np.floor(x / 2), np.floor(z / 2), 5) > .62).astype(int) - (noise(np.floor(x), 6) > .8), -1 if z0 else -2, line=False)
        if not gone and up > 3:
            s.box(k, 10 - max(.6, half) + .5, up, 1.02, max(.4, 2 * half - 1), .4, "ash", lit=-1, line=False)
    for x, w, d, h, ramp in house:
        s.box(x, 10 - d / 2, high, w, d, h, ramp, lambda f, x, y, z: np.where((f != TOP) & (np.floor(z) % 5 == 3) & (np.floor(x + y) % 3 > 0), -3, -(noise(np.floor(x), np.floor(z / 3), 8) > .8).astype(int)), -1)
    return keep(s)


wreck("sol-wreck-0", 58, 13, 8, ((4, 9, 9, 9, "cast"), (6, 5, 6, 14, "cast"), (30, 1.4, 1.4, 17, "rust")), 2)
wreck("sol-wreck-1", 34, 9, 6, ((5, 7, 6, 7, "cast"), (20, 1.2, 1.2, 12, "rust")), 1)
wreck("sol-wreck-2", 104, 22, 14, ((6, 17, 15, 16, "cast"), (9, 9, 10, 25, "cast"), (12, 5, 5, 36, "rust"), (46, 2, 2, 30, "rust"), (52, 14, 1.6, 5, "rust")), 3)
s = Sprite("sol-pylon", (2, 2))  # a mast for wires that are long gone, bent over
for k in range(17):
    x, y, z, w = 6 + k * k * .035, 14 - k * k * .02, k * 2.6, 4.4 - k * .2
    for a, b in ((0, 0), (w, 0), (0, w), (w, w)):
        s.box(x + a, y + b, z, .8, .8, 2.8, "rust", lit=-1, line=False)
    if k % 3 == 0:
        s.box(x, y + w, z, w + .8, .6, .8, "rust", lit=0, line=False).box(x + w, y, z, .6, w + .8, .8, "rust", lit=0, line=False)
    if k in (11, 14):
        s.box(x - 7, y + 1, z, 18, .9, .9, "rust", lit=0, line=False)
keep(s)


# ---------- inside the city ----------

# What joins the towers of chats that belong together: gardens over the way, one above the other, on arches of marble. A tile's gap on either side is under
# the towers' own edges. The glass at the back of each one shows how its chat is doing, like a floor does.
LO, HI, FROM, FAR = 15, 33, 42, 118  # across, and from the one tower's wall into the other's
class Along:
    """Draws on a sprite the way it's told, or with x and y the other way round."""

    def __init__(self, s, way):
        self.s, self.way = s, way

    def box(self, x, y, z, w, d, h, *a, **k):
        self.s.box(*((x, y, z, w, d, h) if self.way == "x" else (y, x, z, d, w, h)), *a, **k)
        return self

    def tree(self, x, y, *a):
        little_tree(self.s, *((x, y) if self.way == "x" else (y, x)), *a)

    def ball(self, x, y, *a, **k):
        self.s.ball(*((x, y) if self.way == "x" else (y, x)), *a, **k)


for way in ("x", "y"):
    size = (8, 3) if way == "x" else (3, 8)
    for state, look in LOOKS.items():
        s = Storey(f"sol-sky-{way}-{state}", size, outline=False)
        t = Along(s, way).box(FROM, LO, 0, FAR - FROM, HI - LO, 2, "marble", lit=1, line=False).box(FROM, HI, 0, FAR - FROM, .3, .8, "gold", lit=1, line=False)
        t.box(FROM, LO, 2, FAR - FROM, 7, 9, "marble", lit=0, line=False)
        for k, x in enumerate(np.arange(FROM + 1, FAR - 4, 6.4)):
            ramp, lit = look(float(noise(k, len(state), 4)))
            t.box(x, LO + 7, 2.6, 5.3, .3, 6.8, ramp, lambda f, a, b, z: np.where((a + b + z * .7) % 9 < 1.5, 1, 0) if ramp == "pane" and lit > -2 else 0 * a, lit, line=False)
        for x in range(FROM + 2, FAR - 2, 3):  # what grows along the edge
            n = float(noise(x, 5, 3))
            t.ball(x, HI - 2, 2.6, 1.7, "bloom" if n > .74 else "verd", lit=1 if n > .4 else 0, rz=1.6 + n, line=False)
            if n > .55:
                t.box(x, HI + .1, -2.4 * n, 1.4, .4, 2.6 * n, "verd", lit=0, line=False)
        keep(s)
    s = Sprite(f"sol-sky-{way}-under", size)
    t = Along(s, way).box(FROM, LO - 1, 11, FAR - FROM, HI - LO + 2, 3.4, "marble", lit=1, line=False).box(FROM, HI + 1, 11.6, FAR - FROM, .3, .8, "gold", lit=1, line=False)
    for x in (62, 80, 98):
        t.box(x - 2.4, LO + 1, 0, 4.8, HI - LO - 2, 11, "marble", lit=0, line=False)
        for k in range(6):  # its arches
            z = 1.2 + 3.6 * (1 - k / 6) ** 2
            t.box(x - 3.4 - k, LO + 1, 11 - z, 6.8 + 2 * k, HI - LO - 2, z, "marble", lit=0, line=False)
    keep(s)
    s = Sprite(f"sol-sky-{way}-roof", size)
    t = Along(s, way).box(FROM, LO - 1, 0, FAR - FROM, HI - LO + 2, 2, "marble", lit=1).box(FROM, LO + 1, 2, FAR - FROM, HI - LO - 2, .3, "verd", lit=0, line=False)
    for k, x in enumerate(range(FROM + 6, FAR - 4, 9)):
        t.tree(x, 21 + 5 * (k % 2), 2, 3 + (k % 3) * .4, "bloom" if k % 3 == 1 else "verd", 2)
    keep(s)

# The metro runs along a white arcade with a hedge on either side of it, straight and level. HIGH is how high its platform is.
HIGH = 16
s = Sprite("sol-metro-track", outline=False).box(0, 1, HIGH - 5, 16, 14, 5, "marble", lit=0, line=False)
for x, w in ((0, 2), (14, 2)):
    s.box(x, 2, 0, w, 12, HIGH - 5, "marble", lit=-1, line=False)
for k in range(5):
    z = HIGH - 5 - 5 * (1 - k / 5) ** 1.8
    s.box(2 + k, 2, z, .001 + 1, 12, HIGH - 5 - z, "marble", lit=-1, line=False).box(13 - k, 2, z, 1, 12, HIGH - 5 - z, "marble", lit=-1, line=False)
s.box(0, 15, HIGH - 2, 16, .3, .8, "gold", lit=1, line=False).box(0, 4.6, HIGH, 16, 6.8, .4, "solar", lambda f, x, y, z: np.where(np.floor(x) % 4 < 1, 1, 0), -2, line=False)
s.box(0, 5.4, HIGH, 16, .8, .9, "steel", lit=1, line=False).box(0, 9.8, HIGH, 16, .8, .9, "steel", lit=1, line=False)
for x in range(1, 16, 3):
    for y in (2.6, 13):
        n = float(noise(x, y, 6))
        s.ball(x, y, HIGH + .8, 1.8, "bloom" if n > .72 else "verd", lit=1 if n > .4 else 0, rz=1.5 + n, line=False)
s.box(4, 15.2, HIGH - 6.4, 2, .4, 4, "verd", lit=0, line=False).box(10, 15.2, HIGH - 4.6, 2, .4, 2.4, "verd", lit=-1, line=False)
keep(s)

# Its station: a platform with stairs, under a roof of glass on timber, with plants hanging from it.
s = Sprite("sol-metro-station", (5, 3)).box(0, 0, HIGH - 3, 72, 14, 4, "marble", lambda f, x, y, z: np.where((f == TOP) & (y < 2), 0, -((f == TOP) & (np.floor(x) % 9 == 0)).astype(int)), 1)
s.box(0, 0, HIGH + 1, 58, 1.6, .2, "gold", lit=1, line=False)
for x in (3, 20, 37, 53):
    s.box(x, 2, 0, 4, 10, HIGH - 3, "marble", lit=0)
for k in range(9):  # the stairs come down towards us
    s.box(59, 14 + 3 * k, 0, 12, 3, HIGH - 1 - k * 1.8, "marble", lit=1 if k % 2 else 0, line=False)
s.box(58, 14, 0, 1.2, 27, 2, "gold", lit=1, line=False)
for x in (5, 28, 51):
    s.box(x, 11.6, HIGH + 1, 1.4, 1.4, 21, "wood", lit=1, line=False)
glassy = lambda f, x, y, z: np.where(np.floor(x) % 8 < 1.2, 1, np.where((np.floor(x + y) % 11) < 2, 2, 0))
for k in range(8):  # the roof curves up over them
    y, z = 15 - 2 * k, HIGH + 20 + 6 * np.sin((k + .5) / 8 * np.pi * .62)
    s.box(-1, y - 1, z - 1.2, 60, 2.1, 2.3, "pane", glassy, 1, line=False)
for x in range(0, 60, 8):
    for k in range(8):
        s.box(x - .6, 14 - 2 * k, HIGH + 20.6 + 6 * np.sin((k + .5) / 8 * np.pi * .62), 1.3, 2.1, 1, "wood", lit=1, line=False)
s.box(-1, 15.6, HIGH + 19.4, 60, 1, 1.4, "gold", lit=1, line=False)
for x in (9, 17, 24, 35, 42, 48):
    s.ball(x, 14.6, HIGH + 18.4, 2, "bloom" if x in (17, 42) else "verd", lit=1, rz=2.4, line=False)
for x in (11, 34):  # benches between planters
    s.box(x, 9.4, HIGH + 1, 9, 2.6, 1.6, "wood", lit=1).ball(x + 11.4, 10.6, HIGH + 2.6, 2.2, "verd", lit=0, rz=2.6)
keep(s)

wide = 36  # one car
for name in ("car", "front", "back"):
    end = name != "car"
    for kind in ("metro", "mag"):
        s, z0 = Sprite(f"sol-{kind}-{name}", (2, 1)), HIGH + (1 if kind == "metro" else 1.8)
        a = wide - (6 if end else 0)
        for k in range(12):  # rounded along its top
            half = 5.2 * (1 if k < 7 else np.sqrt(max(.1, 1 - ((k - 7) / 5.4) ** 2)))
            nose = (6 * np.sqrt(max(0, 1 - (max(0, k - 3) / 9) ** 2)) if kind == "metro" else 6 * np.sqrt(max(0, 1 - (k / 12) ** 1.4)) + (2 if k < 6 else 0)) if end else 0
            s.box(0, 8 - half, z0 + k, a + nose, 2 * half, 1, "gold" if k == (2 if kind == "metro" else 3) else "marble", lit=0 if k < 2 else 1, line=False)
        front = z0 + 4.4
        if kind == "metro":
            for x in range(4, int(a) - 2, 6):  # round windows, with a ring of gold
                for u in range(-3, 4):
                    for v in range(-3, 4):
                        d = np.hypot(u, v)
                        if d < 2.9:
                            s.dot(x + u * .9, 13.3, front + 2.2 + v * .9, "gold" if d > 2.1 else "amber", 3 if d > 2.1 else 5 if v > 0 else 4)
            for x in range(3, int(a) - 1, 3):
                n = float(noise(x, 11))
                s.ball(x, 8 + (x % 2), z0 + 12, 1.9, "bloom" if n > .7 else "verd", lit=1 if n > .4 else 0, rz=1.6 + n, line=False)
        else:
            s.box(1, 13.2, front, a - 2, .2, 3.4, "amber", lambda f, x, y, z: np.where(np.floor(x) % 9 == 0, -3, 0), 1, line=False)
            s.box(1, 6, z0 + 11.4, a - 2, 4.4, .8, "solar", lambda f, x, y, z: np.where((np.floor(x) % 4 == 0) | (np.floor(y) == 8), 2, 0), 0, line=False)
            s.box(0, 4, z0 - 1.2, a + 2, 8.6, .8, "aqua", lit=1, line=False)
        if end:
            lamp = ("amber", 5) if name == "front" else ("red", 4)
            for u in (0, .8):
                for v in range(7):  # the driver's window
                    s.dot(a + 5.4 - u, 5 + v, z0 + 6 + u * 2, "pane", 2 if v % 3 else 4).dot(a + 4.6 - u, 5 + v, z0 + 7.4 + u * 2, "pane", 3)
            s.dot(a + 6.6, 11, z0 + 2.4, *lamp).dot(a + 6.6, 5, z0 + 2.4, *lamp)
        keep(s)

# A fountain of marble, with three bowls. The water moves.
for turn in range(3):
    s = Sprite(f"sol-fountain-{turn}", (3, 3))
    wave = lambda f, x, y, z: np.where((np.floor(np.hypot(x - 24, y - 24) * .9 - turn) % 3 == 0), 1, 0)
    s.prism(ring(32, 21, 0, 24, 24), 0, 2.6, "marble", 0, smooth=True).prism(ring(32, 19.6, 0, 24, 24), 2.6, .8, "marble", 1, smooth=True, line=False).tube(24, 24, 3, 17.6, .5, "aqua", wave, 0)
    s.tube(24, 24, 3, 3, 7, "marble").tube(24, 24, 10, 9, 1.6, "marble", lit=1).tube(24, 24, 11.4, 7.8, .4, "aqua", wave, 1).tube(24, 24, 11.6, 1.8, 6, "marble").tube(24, 24, 17.6, 4.6, 1.4, "gold", lit=0).tube(24, 24, 19, 3.6, .3, "aqua", wave, 1).ball(24, 24, 20.6, 1.6, "gold", 1)
    for k in range(9):
        a = k / 9 * 6.283
        for v in range(6):
            r = 8.6 + v * 1.1
            s.dot(24 + r * np.cos(a), 24 + r * np.sin(a), 10.6 - v * v * .3 - (k + turn) % 3 * .3, "aqua", 5 if (v + turn) % 3 else 4)
    for v in range(7):
        s.dot(24, 24, 22 + v, "aqua", 5).dot(24 + (v % 2), 24 - (v % 2), 21 + v + (turn % 2), "aqua", 4)
    keep(s)

# A waterfall over mossy rocks, for the far shore of a lake.
for turn in range(3):
    s = Sprite(f"sol-fall-{turn}", (3, 2))
    lines = lambda f, x, y, z: np.where(noise(np.floor(x), 5) > .62, 1, np.where(noise(np.floor(x), 9) > .72, -1, 0)) + (noise(np.floor(x), np.floor((z + turn * 1.6) / 3.2)) > .82)
    rock = lambda f, x, y, z: -(noise(np.floor(x / 3), np.floor(y / 3), np.floor(z / 3)) > .6).astype(int)
    for x, y, r, h in ((6, 7, 6, 13), (42, 7, 6, 14), (13, 4, 6, 17), (35, 4, 6.4, 16), (24, 3, 7, 14), (2, 13, 4.6, 7), (46, 14, 4.6, 8), (12, 13, 4.4, 8), (37, 13, 4.2, 9)):  # the rocks, green on top
        s.tube(x, y, 0, r, h, "flag", rock, -1).ball(x, y, h, r * .92, "verd", lit=0, rz=2.6, line=False)
    s.box(17, 3, 0, 14, 10, 15, "flag", rock, -1, line=False).box(18, 3, 15, 12, 10.2, .6, "aqua", lit=1, line=False).box(18, 13, 6.4, 12, .6, 9, "aqua", lines, 0, line=False)  # over the edge, down into a basin
    s.box(15.4, 13, 0, 17, 7, 6, "flag", rock, 0, line=False).box(16.4, 13.4, 6, 15, 6.8, .5, "aqua", lit=1, line=False).box(16.4, 20, 0, 15, .6, 6.4, "aqua", lines, 0, line=False)
    for k in range(9):  # foam
        n = float(noise(k, turn, 2))
        s.ball(17.6 + k * 1.6, 14.4 + n, 6.8, 1.1, "aqua", 2, line=False).ball(16.8 + k * 1.8, 21 + n, .6, 1.3, "aqua", 2, line=False)
    for x, y, z, r in ((8, 12, 12, 2.2), (41, 11, 13, 2.4), (15, 9, 16, 1.7)):
        s.ball(x, y, z, r, "bloom", lit=1, line=False)
    keep(s)

# Market stalls, a table under a parasol, bicycles in a rack, a tree of solar cells, beehives and planters.
for n, (ramp, goods) in enumerate((("gold", ("red", "amber", "verd")), ("aqua", ("bloom", "verd", "amber")), ("bloom", ("verd", "red", "gold")), ("verd", ("amber", "bloom", "red")))):
    s = Sprite(f"sol-stall-{n}", (2, 2)).box(3, 6, 0, 24, 12, 6, "wood", lambda f, x, y, z: -(np.floor(x) % 4 == 0).astype(int), 0)
    for k in range(6):
        for j in range(3):
            s.ball(5 + 4 * k, 9 + 3.4 * j, 6.6, 1.6, goods[(k // 2 + j) % 3], lit=(k + j) % 2, line=False)
    for x, y in ((3, 4), (26, 4), (3, 19), (26, 19)):
        s.box(x, y, 0, 1.2, 1.2, 15 if y > 9 else 19, "marble", lit=1, line=False)
    for k in range(5):
        s.box(1, 2 + 4 * k, 19.6 - k * 1.2, 28, 4.2, 1.3, ramp, lambda f, a, b, z: np.where(np.floor(a / 4) % 2 == 0, 9, 0), 0, line=k == 4)
    keep(s)
s = Sprite("sol-table").tube(8, 8, 0, 3.4, .8, "marble").tube(8, 8, 0, .8, 4, "wood").tube(8, 8, 4, 3.6, .8, "wood", lit=1).box(7.6, 7.6, 4, .8, .8, 10, "marble", lit=1, line=False)
for k in range(4):
    s.tube(8, 8, 12 + k, 6.6 - 1.8 * k, 1, "marble" if k % 2 else "gold", lit=1)
keep(s)


def bicycle(s, x, y, ramp, along=True):
    for u in (0, 6):
        for k in range(10):
            a = k / 10 * 6.283
            p, z = x + u + 2 * np.cos(a), 2 + 2 * np.sin(a)
            s.dot(*(p, y) if along else (y, p), z, "navy", 1)
    for u, z in ((1, 3), (2, 4), (3, 4.4), (4, 4.4), (5, 4), (1.6, 5.4), (5.6, 5.6), (3, 3), (4, 2.6)):
        s.dot(*(x + u, y) if along else (y, x + u), z, ramp, 3)
    return s


s = Sprite("sol-bikes", (2, 1)).box(2, 5, 0, 28, 6, .5, "flag", lit=1, line=False)
for k, ramp in enumerate(("bloom", "gold", "aqua", "red", "marble")):
    bicycle(s, 4, 4 + 5.4 * k, ramp, False)
keep(s)
s = Sprite("sol-suntree").tube(8, 8, 0, 3, 1, "marble").tube(8, 8, 1, .9, 17, "marble", lit=1)
for x, y, z in ((1, 3, 17), (9, 1, 20), (4, 9, 15), (12, 9, 17)):
    s.box(x - 1, y - 1, z, 8, 7, .8, "gold", lit=0, line=False).box(x - .4, y - .4, z + .8, 6.8, 5.8, .3, "solar", lambda f, a, b, c: np.where((np.floor(a) % 3 == 0) | (np.floor(b) % 3 == 0), 1, 0), 1, line=False)
keep(s)
s = Sprite("sol-hives", (2, 1))
for k, ramp in enumerate(("gold", "marble", "bloom")):
    s.box(3 + 9 * k, 5, 1.4, 6, 6, 3, ramp, lit=1).box(3 + 9 * k, 5, 4.4, 6, 6, 3, ramp, lit=0).box(2.4 + 9 * k, 4.4, 7.4, 7.2, 7.2, .9, "wood", lit=1).box(5 + 9 * k, 11, 2, 2, .2, .8, "navy", lit=-1, line=False)
keep(s)
s = Sprite("sol-planter").box(3, 4, 0, 10, 8, 3.4, "marble", lit=1).box(3, 12, 2.4, 10, .2, .6, "gold", lit=1, line=False)
for k, (x, y) in enumerate((x, y) for x in (4.6, 7.4, 10.4) for y in (6, 9.6)):
    s.ball(x, y, 4.6, 2, "bloom" if k in (1, 4) else "verd", lit=1 if k % 2 else 0, rz=2.4, line=False)
keep(s)
s = Sprite("sol-bench").box(2, 6, 3, 12, 3.6, 1, "wood", lit=1).box(2, 5.4, 4, 12, .8, 3.4, "wood", lit=0)
keep(s.box(3, 6.4, 0, 1.4, 3, 3, "marble", lit=1).box(11.6, 6.4, 0, 1.4, 3, 3, "marble", lit=1))
# A curved bench round a small bed.
s = Sprite("sol-nook", (2, 2)).prism(ring(24, 8, 0, 15, 15), 0, 1.6, "marble", 0, smooth=True).prism(ring(24, 7, 0, 15, 15), 1.6, .3, "verd", -1, smooth=True, line=False)
little_tree(s, 15, 15, 1.6, 5.4, "bloom", 5)
for k in range(9):
    a = (k / 9 * 210 - 10) * np.pi / 180
    s.box(15 + 11 * np.cos(a) - 1.4, 15 + 11 * np.sin(a) - 1.4, 0, 2.8, 2.8, 3, "wood", lit=1, line=False)
keep(s)
s = Sprite("sol-pad", outline=False).tube(6, 8, 0, 3.2, .3, "verd", lit=0).tube(11, 10, 0, 2.2, .3, "verd", lit=1).ball(6, 8, 1.2, 1.3, "bloom", lit=1, line=False)
keep(s)

# People in light clothes, most of them with a sun hat, or with something they carry.
for i, (top, legs, hat) in enumerate((("marble", "aqua", "gold"), ("bloom", "marble", None), ("verd", "wood", "gold"), ("gold", "navy", None), ("aqua", "marble", "marble"), ("marble", "verd", None))):
    for k in (0, 1):
        s = Sprite(f"sol-walker-{i}-{k}").box(7.2, 7.2, 1 + k * .6, 1.6, 1.6, 3, legs, lit=0).box(6.8, 6.8, 4 + k * .6, 2.4, 2.4, 3.2, top, lit=1).ball(8, 8, 8.6 + k * .6, 1.5, "skin1")
        if hat:
            s.tube(8, 8, 9.2 + k * .6, 2.6, .6, hat, lit=1).tube(8, 8, 9.8 + k * .6, 1.4, 1, hat, lit=1)
        else:
            s.ball(7.7, 7.7, 9.2 + k * .6, 1.5, "wood" if i == 1 else "black")
            s.ball(9.4, 9.4, 5.4 + k * .6, 1.3, "bloom" if i == 3 else "verd", lit=1, line=False)  # flowers, or greens from the market
        keep(s)


# ---------- what isn't an office ----------

def quiet(rgb, keep, much=1):
    """A colour made duller and darker, the lighter it is the more, so that only the offices are bright. `keep` is how much of its hue is left, and `much` how far it goes."""
    grey = rgb @ np.array([.3, .59, .11])
    return np.round((grey[..., None] + (rgb - grey[..., None]) * keep) * (1 - much * (.2 + .18 * grey[..., None] / 255)))


# Everything in the gardens but the chats' buildings, and half as much the bridges that join those. What's outside the domes is dull as it is.
LOUD = ("sol-walker", "sol-ruin", "sol-wreck", "sol-dead", "sol-stump", "sol-rubble", "sol-pylon")
def hushed(draw, keep, much=1):
    def drawn():
        im, at = draw()
        a = np.array(im)
        ink = (a[..., :3] == [int(INK[i:i + 2], 16) for i in (1, 3, 5)]).all(-1) | (a[..., 3] == 0)
        a[..., :3] = np.where(ink[..., None], a[..., :3], quiet(a[..., :3].astype(float), keep, much))
        return Image.fromarray(a), at
    return drawn


for s in ALL:
    if s.name.startswith("sol-sky"):
        s.draw = hushed(s.draw, .85, .5)
    elif s.name.startswith("sol-") and not s.name.startswith(LOUD):
        s.draw = hushed(s.draw, .82 if s.name.startswith(("sol-tree", "sol-palm", "sol-cypress", "sol-bush", "sol-blossom", "sol-flower")) else .62)
