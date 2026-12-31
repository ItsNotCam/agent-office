"""The places of the wasteland's map, each known by one large shape: a shelter's six-bladed shutter in its mountain, a town in a crater round a fallen satellite, a town round an
old big wheel, fenced settlements with their crops, and shanty towns under a broken motorway. And what travels between them: a van-sized beetle before a covered wagon."""
import numpy as np

from waste import (WAYS, Lump, autumn, ball, bar, barrel, block, crater, dead, facing, fence, fire, massif, noise, pole, scrapwall, shack, stall, tiers, tower, wagon, watertower, wheel)
from wastelife import station

MUCH = {"open": .8, "ajar": .56, "shut": .2, "asleep": 0}
PAINTS = ["wsteal", "wsmust", "wsred", "wscream", "wsblue"]


# ---------- a shelter ----------

def six(u, z):
    """How far a point is from the middle of an upright hexagon that stands on a flat side."""
    return np.max([u * np.cos(a) + z * np.sin(a) for a in np.pi / 6 + np.arange(6) * np.pi / 3], axis=0)


def shutter(state="open", r=25):
    """The way into a shelter: a hexagon of pale concrete with a lamp on every corner, and in it six blades of red and cream that turn aside like a camera's shutter.
    Wide open = at work, half = waiting, shut = done, shut and dark = asleep. It stands on z = 0, the face of the rock at w = 0."""
    zc, rest = r * .87 + 4, state == "asleep"
    gap = {"open": .74, "ajar": .4}.get(state, 0) * r * .87

    def blades(u, w, z, side):
        x, y = u, z - zc
        h, far = six(x, y), np.hypot(x, y)
        turn = np.mod(np.arctan2(y, x) + far / r * 1.25 + (r - gap) / r, 2 * np.pi) / (np.pi / 3)
        k = np.floor(turn)
        inside = (side == 0) & (h < gap)
        return [((side == 0) & (np.mod(k, 2) == 0), "wsred", -.4 if rest else .4), ((side == 0) & (np.mod(k, 2) == 1), "wscream", -1.4 if rest else -.2), ((side == 0) & (turn - k < .09), "wsblack", 1), ((side == 0) & (h > gap) & (h < gap + 1.6), "wsteel", 1),
                (inside, "wslight" if state == "open" else "wsamber", 1 if state == "open" else .6), (inside & (y < -r * .34), "wsamber", 1), (inside & (y < -r * .34) & (np.mod(y, 4) < 1.2), "wsrust", 0)]
    ring = wheel(0, zc, r + 7, -4, 9, "wscon", 6, lit=-1 if rest else 0).cut(wheel(0, zc, r, -6, 60, "wscon", 6))
    out = [ring, wheel(0, zc, r + 1, -7, 3, "wsred", 6, skin=blades, glow=not rest)]
    say = {"open": "wslight", "ajar": "wsamber", "shut": "wsglow", "asleep": "wsblack"}[state]
    for a in np.arange(6) * np.pi / 3:
        out.append(ball(np.cos(a) * (r + 5.6) * 1.1, 4, zc + np.sin(a) * (r + 5.6) * 1.1, 2.7, say, glow=not rest, lit=.6))
    yard = lambda u, w, z, side: [((side == 4) & ((np.mod(u, 17) < 1) | (np.mod(w, 17) < 1)), None, -.7)]
    out += [block(-r - 14, 4, 0, 2 * r + 28, 46, 2, "wsroad", lit=.4, skin=yard), block(-r * .5, 5, 2, r, 8, 2, "wsteel", lit=1)]
    for s in (-1, 1):                                                          # posts with a red band, and a lamp on the two in front
        out += [pole(s * (r + 10), w, 2, 2, 8, "wscream", 8, skin=lambda u, w_, z, side: [((z > 5) & (z < 8), "wsred", 0)]) for w in (14, 30, 46)]
        out.append(ball(s * (r + 10), 46, 12, 2.4, say, glow=not rest, lit=.6))
    lamps = [] if rest else [(np.array((0, 22, zc)), 74, .75 if state == "open" else .5 if state == "ajar" else .2, (255, 236, 190) if state != "ajar" else (255, 176, 60))]
    return out, lamps


def shelter(states, seed=0, r=36, across=52, up=43):
    """A city in a mountain, as the map shows it: the rock, its one shutter and the yard before it. Only the size of the mountain says how many chats there are, and the shutter
    how the repo is as a whole. Returns lumps and lamps."""
    c, rows = tiers(max(len(states), 1))
    rest = all(s == "asleep" for s in states)
    left, tall, dim = -c * across / 2, 84 + up * max(len(rows) - 1, 0), -1 if rest else 0
    way = "asleep" if rest else "ajar" if "ajar" in states else "open" if "open" in states else "shut"      # what waits for somebody comes first
    du = -across * .3
    door, lamps = shutter(way, r)
    out, lamps = [l.put((du, 0, 0)) for l in door], [(np.array((du, 0, 0)) + a[0], *a[1:]) for a in lamps]
    rock, on = massif(left, -left, max(tall * .86, r * 2.3), seed, c - 4 + len(rows) // 2, dim)
    hole = wheel(0, r * .87 + 4, r + 6.4, -9, 200, "wsrock", 6).put((du, 0, 0))
    return out + [l.cut(hole) for l in rock] + on, lamps


# ---------- towns ----------

def satellite():
    """What fell out of the sky and made the crater: a box in gold foil, nose down, one wing of blue panels up in the air and one broken off, and a white dish."""
    t = np.radians(28)
    m = np.array([[np.cos(t), 0, np.sin(t)], [0, 1, 0], [-np.sin(t), 0, np.cos(t)]])
    foil = lambda u, w, z, side: [((np.mod(u + z, 9) < 1.2), None, -1), (noise(np.floor(u / 5), np.floor(z / 5), np.floor(w / 5)) > .8, None, 1)]
    cells = lambda u, w, z, side: [((np.mod(u, 11) < 1.2) | (np.mod(z, 11) < 1.2), "wscream", -.6)]
    body = [block(-14, -13, 0, 28, 26, 40, "wsmust", skin=foil), block(-15, -14, 38, 30, 28, 4, "wsteel", lit=1), pole(0, 0, 42, 4, 8, "wsteel", 8), pole(0, 0, 50, 5, 9, "wscream", 14, taper=-13, lit=.4), ball(0, 0, 63, 2.6, "wsred", glow=True, lit=1),
            bar((14, 0, 22), (22, 0, 22), 2, "wsteel"), block(22, -1.6, 6, 58, 3.2, 32, "wsblue", lit=.4, skin=cells), bar((-14, 0, 22), (-20, 0, 22), 2, "wsteel"), block(-34, -1.6, 6, 14, 3.2, 32, "wsblue", lit=.4, skin=cells)]
    way = np.array([[.7071, -.7071, 0], [.7071, .7071, 0], [0, 0, 1.]])         # its wings across the eye
    return [l.put((0, 0, 4), m @ way) for l in body] + [l.put((-30, 34, 1), np.array([[1, 0, 0], [0, .25, .97], [0, -.97, .25]])) for l in [block(0, 0, 0, 30, 3, 30, "wsblue", skin=cells)]]


def houses(spots, states, seed=0, tall=(1, 2)):
    out, lamps = [], []
    for i, ((x, y, z), state) in enumerate(zip(spots, states)):
        way = "L" if i % 2 else "R"
        p = np.array((x, y, z), float)
        out += [l.put(p, way) for l in shack(i + seed, tall[0] + (i * 7 + seed) % (tall[1] - tall[0] + 1), PAINTS[(i * 3 + seed) % 5], state)]
        if MUCH[state]:
            lamps.append((p + np.array((0, 20, 14.)) @ WAYS[way], 52, MUCH[state]))
    return out, lamps


def ringed(n, r, a=128, b=342, z=0):
    return [(np.cos(t) * r, np.sin(t) * r, z) for t in np.radians(a + (b - a) * (np.arange(n) + .5) / max(n, 1))]


def crater_town(states, seed=0):
    """Down in the crater, on steps round the satellite and its pool of clear water. Returns lumps, lamps, how wide it is and how many steps it has."""
    n = len(states)
    rings = 1 if n <= 6 else 2 if n <= 14 else 3
    r, fits, spots, more = 56 + 50 * rings, {1: [6], 2: [5, 9], 3: [5, 8, 12]}[rings], [], n
    for i, k in enumerate(fits):
        have = more if i == rings - 1 else round(n * k / sum(fits))
        more -= have
        spots += ringed(have, r - 50 * (rings - 1 - i) - 27, *((150, 300) if rings > 1 and i == 0 else (128, 348)), z=-16 - 18 * (rings - 1 - i))
    out, lamps = houses(spots, states, seed, (2, 4))
    bowl = crater(r, seed + 5, np.radians(82), rings)
    deep, old = -16 - 18 * rings, bowl[0].skin

    def wet(p):
        e = np.hypot(p[:, 0], p[:, 1])
        pool = (e < 38 + 4 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 3)) & (p[:, 2] < deep + 1)
        return old(p) + [(pool, "wspanel", -.4 + (e < 26))]
    wet.world = True
    bowl[0].skin = wet
    return bowl + [l.put((0, -6, deep)) for l in satellite()] + out, lamps, r


def bigwheel(r=62, turn=.2):
    """The big wheel of an old fair: a red rim, cream spokes, a cabin at the end of each, on two splayed legs."""
    mid, at = r + 18, lambda a, far, w=0: (np.cos(a) * far, w, r + 18 + np.sin(a) * far)
    out = []
    for w in (-5, 5):
        ring = np.linspace(0, 2 * np.pi, 25) + turn
        out += [bar(at(a, r, w), at(b, r, w), 1.7, "wsred", lit=.6) for a, b in zip(ring, ring[1:])] + [bar(at(a, 4, w), at(a, r, w), .9, "wscream", lit=.4) for a in turn + np.arange(10) * np.pi / 5]
        out += [bar((s * 30, w * 2.6, 0), (0, w * 1.5, mid), 2.2, "wsteal", lit=.6) for s in (-1, 1)]
    out.append(bar((0, -9, mid), (0, 9, mid), 4, "wsmust", 10))
    for i, a in enumerate(turn + np.arange(10) * np.pi / 5):
        x, _, z = at(a, r)
        c = ("wsmust", "wsteal", "wscream", "wsblue", "wsred")[i % 5]
        out += [block(x - 6, -5, z - 13, 12, 10, 5, c, lit=.4), *[bar((x + u, 4.4, z - 8), (x + u, 4.4, z - 3), .7, "wscream") for u in (-5.4, 5.4)], pole(x, 0, z - 3, 8, 4.6, c, 8, taper=6.4, lit=.6), ball(x, 5, z + 2, 1.4, "wslight", glow=True, lit=1)]
    return out


def tent(r=26, tall=30, a="wsred", b="wscream"):
    stripe = lambda u, w, z, side: [((side > 1) & (np.mod(side, 2) == 0), b, 0)]
    return [pole(0, 0, 0, r - 2, tall * .46, b, 16, skin=lambda u, w, z, side: [((side > 1) & (np.mod(side, 2) == 0), a, 0)]), pole(0, 0, tall * .46, r + 2, tall * .6, a, 16, taper=r, skin=stripe), bar((0, 0, tall), (0, 0, tall + 12), .8, "wswood"),
            Lump([[0, 1, 0], [0, -1, 0], [-1, 0, 0], [.4, 0, 1], [.4, 0, -1]], [.6, .6, 0, tall + 12, -tall - 4], "wsmust")]


def fair_town(states, seed=0):
    """A town in what's left of a fairground, round its big wheel: a striped tent, stalls, bunting, a wooden fence. Returns lumps, lamps and how wide it is."""
    n = len(states)
    r = 118 if n <= 7 else 156 if n <= 15 else 196
    spots = ringed(n, r - 26, 116, 340) if n <= 7 else ringed(n - n // 3, r - 26, 108, 344) + ringed(n // 3, r - 78, 135, 318)
    out, lamps = houses(spots, states, seed + 2, (1, 3))
    wheel_at = (10, 6, 0)
    m = np.array([[.94, -.34, 0], [.34, .94, 0], [0, 0, 1.]])
    out += [l.put(wheel_at, m) for l in bigwheel()] + [l.put((r * .52, r * .1, 0)) for l in tent()] + fence(r, np.radians(70))
    for i, (x, y) in enumerate(((-.12, .56), (.2, .6), (.62, -.32))):
        out += [l.put((x * r, y * r, 0), "L" if i < 2 else "R") for l in stall(0, ("wsteal", "wsmust", "wsred")[i])]
    way = facing(np.radians(70))
    arch = [block(s * 24 - 3, -3, 0, 6, 6, 34, "wsteal") for s in (-1, 1)] + [block(-30, -2, 34, 60, 5, 10, "wsred", skin=lambda u, w, z, side: [((side == 2) & (np.mod(u, 6) < 3) & (z > 37) & (z < 41), "wslight", 1)])] + [ball(s * 27, 1, 48, 3.2, "wslight", glow=True, lit=1) for s in (-1, 1)]
    out += [l.put((np.cos(np.radians(70)) * r, np.sin(np.radians(70)) * r, 0), way) for l in arch]
    return out, lamps + [(np.array((10, 40, 30.)), 90, .3)], r


def crops(long=44, rows=4):
    out = [block(-long / 2 - 3, -2, 0, long + 6, rows * 9 + 1, 1, "wsearth", lit=.4)]
    for j in range(rows):
        out += [ball(u, 3 + j * 9, 3, 3, ("wslawn", "wslawn", "wsgreen")[j % 3], lit=1) for u in np.arange(-long / 2, long / 2 + 1, 7)] + [ball(u + 2, 5 + j * 9, 5, 1.4, ("wsmust", "wsred")[j % 2], lit=1) for u in np.arange(-long / 2, long / 2 + 1, 14)]
    return out


def windpump(turn=.3):
    """A pump on four legs under a wheel of blades, with a trough."""
    out = [bar((a * 7, b * 7, 0), (a * 2, b * 2, 50), 1.1, "wswood", lit=.6) for a in (-1, 1) for b in (-1, 1)] + [bar((0, 0, 0), (0, 0, 50), .8, "wsteel"), block(8, 2, 0, 16, 8, 4, "wsteel", skin=lambda u, w, z, side: [((side == 4) & (u > 9) & (u < 23) & (w > 3) & (w < 9), "wspanel", 0)])]
    for i in range(8):
        a = turn + i * np.pi / 4
        out.append(Lump([[np.cos(a), 0, np.sin(a)], [-np.cos(a), 0, -np.sin(a)], [-np.sin(a), .3, np.cos(a)], [np.sin(a), -.3, -np.cos(a)], [0, 1, 0], [0, -1, 0]], [14 + 52 * np.sin(a), -3 - 52 * np.sin(a), 2.8 + 52 * np.cos(a) + 1.2, 2.8 - 52 * np.cos(a) - 1.2, 6, -2.4], ("wscream", "wsred")[i % 2], lit=.4))
    return out + [ball(0, 5, 52, 2.4, "wsteel")]


def settlement(states, seed=0, pumps=False):
    """Tidy: sound houses round a yard, a fence, beds of vegetables, a pump, a tower. With `pumps` it lies round an old filling station."""
    n = len(states)
    r = 78 if n < 4 else 112 if n < 9 else 150
    far = r - 26
    spots = ringed(n, far, 130 if n > 3 else 160, 325 if n > 3 else 290)
    out, lamps = houses(spots, states, seed, (1, 2))
    out += fence(r, np.radians(64)) + [l.put((np.cos(np.radians(-18)) * (r - 4), np.sin(np.radians(-18)) * (r - 4), 0)) for l in tower(40)] + [l.put((-r * .1, r * .42, 0), "L") for l in crops(40 if n < 9 else 60, 4)]
    if pumps:
        out += [l.put((r * .2, -r * .12, 0)) for l in station()]
    else:
        out += [l.put((r * .42, -r * .06, 0)) for l in windpump()]
    return out, lamps + [(np.array((0, 10, 20.)), 70, .25)], r


def tilted(l, at, a, b):
    """Leaning: by `a` to the right and by `b` towards us."""
    ca, sa, cb, sb = np.cos(a), np.sin(a), np.cos(b), np.sin(b)
    return l.put(at, np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]]) @ np.array([[1, 0, 0], [0, cb, -sb], [0, sb, cb]]))


def motorway(long=300, tall=66, gap=(.44, .6)):
    """A motorway on piers, broken off at both ends and with a piece missing: along u, its middle at 0."""
    road = lambda u, w, z, side: [((side == 4), "wsroad", .2), ((side == 4) & (np.abs(w) < 1) & (np.mod(u, 18) < 9), "wsmust", 0), ((side == 2) & (noise(np.floor(u / 9), np.floor(z / 5), 3) > .8), "wsrust", 0)]
    out, a, b, c, d = [], -long / 2, -long / 2 + long * gap[0], -long / 2 + long * gap[1], long / 2
    for p, q in ((a, b), (c, d)):
        out.append(Lump([[1, .3, .4], [-1, .2, .3], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], [q + .4 * tall, -p + .3 * tall, 20, 20, tall + 9, -tall], "wscon", skin=road))
        out += [block(p + 6, s * 19 - 1, tall + 9, q - p - 14, 2, 5, "wscon", lit=.4) for s in (-1, 1)]
        for u in np.linspace(p + 22, q - 22, max(int((q - p) / 80) + 1, 2)):
            out += [pole(u, 0, 0, 6.4, tall - 6, "wscon", 10), Lump([[1, 0, -.7], [-1, 0, -.7], [0, 1, -.8], [0, -1, -.8], [0, 0, 1], [0, 0, -1]], [u + 9 - .7 * (tall - 10), -u + 9 - .7 * (tall - 10), 15 - .8 * (tall - 8), 15 - .8 * (tall - 8), tall, -tall + 9], "wscon")]
    return out + [tilted(block(-long * .07, -18, 0, long * .13, 34, 8, "wscon", skin=road), (.02 * long, 4, 3), .3, .1)]


def washing(p, q, seed=0):
    p, q = np.array(p, float), np.array(q, float)
    g, out, n = np.random.default_rng(seed), [bar(tuple(p), tuple(q), .4, "wscloth", line=False)], int(np.linalg.norm(q - p) / 8)
    for i in range(1, n):
        m = p + (q - p) * i / n
        out.append(block(m[0] - 2.4, m[1] - 2.4, m[2] - 7, 4.8, 4.8, 6.6, g.choice(["wscream", "wsred", "wsteal", "wsmust", "wsblue"]), lit=.4))
    return out


def shanty(states, seed=0, over=True):
    """No plan at all: huts piled up and leaning on one another, planks from roof to roof, washing, fires in drums. `over` puts it under a broken motorway, or else it leans on a fallen plane."""
    n, g = len(states), np.random.default_rng(seed + 3)
    out, lamps, tops = [], [], []
    wide = 60 + n * 17
    for i, state in enumerate(states):
        back = i % 2
        u, w = -wide / 2 + (i + .5) * wide / n + g.uniform(-3, 3), (-16 if back else 20) + g.uniform(-5, 5)
        floors, at = 1 + (i * 5 + seed) % 3 if not back else 2, np.array((u, w, 0.))
        a, b = g.uniform(-.13, .13), g.uniform(-.05, .08)
        out += [tilted(l, at, a, b) for l in shack(i * 3 + seed, floors, ["wsrust", "wsteal", "wswood", "wsred", "wsrust", "wsmust"][(i + seed) % 6], state, 24, 21)]
        tops.append(at + (-19 * floors * np.sin(a), 0, 19 * floors + 1))
        if MUCH[state]:
            lamps.append((at + (0, 20, 14), 48, MUCH[state]))
    for i in range(0, n - 2, 2):
        p, q = tops[i], tops[i + 2]
        out.append(bar(tuple(p), tuple(q), 1.5, "wswood", 4, lit=1.4))
    for i in range(1, n - 1, 3):
        out += washing(tops[i] + (0, 8, 3), tops[i + 1] + (0, 8, 3), i)
    for u in (-wide * .34, wide * .3):
        q = np.array((u, 54, 0.))
        out += [l.put(q) for l in (pole(0, 0, 0, 4, 9, "wsrust", 10), pole(0, 0, 9, 3.4, 8, "wsfire", 6, taper=3.2, glow=True), pole(0, 0, 9, 2, 5, "wsmust", 6, taper=1.8, glow=True, lit=1))]
        lamps.append((q + (0, 4, 14), 50, .8, (255, 150, 60)))
    if over:
        out += [l.put((0, -14, 0)) for l in motorway(wide + 130, 70)]
    else:
        out += [l.put((10, -62, 0)) for l in airliner()]
    return out, lamps, wide / 2 + 40


def airliner(paint="wscream"):
    """A passenger plane that came down in one piece, or nearly: a long round body with a teal stripe, a tail, one wing left."""
    side = lambda u, w, z, s: [((z > 17) & (z < 21), "wsteal", 0), ((z > 22) & (z < 26) & (np.mod(u, 9) > 4) & (u < 80), "wsblack", 1), (noise(np.floor(u / 9), np.floor(z / 6), 6) > .87, "wsrust", 0)]
    out = [bar((-96, 0, 19), (-40, 0, 19), 9, paint, 14, r2=17, skin=side), bar((-40, 0, 19), (70, 0, 19), 17, paint, 14, skin=side), bar((70, 0, 19), (104, 0, 16), 17, paint, 14, r2=6, skin=side), block(82, -9, 22, 9, 18, 6, "wsblack", lit=.6)]
    out += [Lump([[0, 1, 0], [0, -1, 0], [-1, 0, .5], [1, 0, .15], [0, 0, 1], [0, 0, -1]], [2, 2, 98 - .0 + 13, -66 + 9, 76, -22], "wsteal", lit=.4)]
    out += [Lump([[-1, .5, 0], [1, .2, 0], [0, 1, 0], [0, -1, 0], [0, -.06, 1], [0, .06, -1]], [26, 26, 84, -10, 15, -11.4], paint, skin=lambda u, w, z, s: [((s == 4) & (np.mod(u, 14) < 1.2), None, -1)])]
    return out + [bar((-6, 52, 8), (22, 52, 8), 6, "wsteel", 10)]


# ---------- on the road ----------

def beetle(step=0, shell="wsteal", look=0.):
    """A beetle as large as a van, meek as a cow, that pulls the wagon: a round shell with a seam, six legs that go in threes, two feelers, a red harness."""
    out = []
    for i, u in enumerate((-8, 1, 10)):
        for e in (-1, 1):
            s = 2.4 * np.sin(np.pi / 2 * step + (np.pi if (i + (e > 0)) % 2 else 0))
            out += [bar((u, e * 7, 9), (u + s, e * 14, 11), 1.5, "wsblack", r2=1.2, lit=1), bar((u + s, e * 14, 11), (u + s * 1.6 + 1, e * 16, 0), 1.2, "wsblack", r2=.7, lit=1)]
    seam = lambda u, w, z, side: [((np.abs(w) < .9) & (u < 9), "wsblack", 1), ((np.hypot(np.mod(u + 13, 11) - 5.5, np.abs(w) - 6) < 2) & (u < 8), "wsmust", 0)]
    out += [ball(-1, 0, 10, 16, shell, 11.6, 11.4, lit=.3, skin=seam), ball(13, 0, 9.6, 6.4, "wsblack", 7.6, 6.2, lit=1.4), ball(19, look * 2, 8.4, 4, "wsblack", 4.6, 4, lit=1.6)]
    for e in (-1, 1):
        out += [ball(21, e * 3 + look * 2, 10.4, 1.5, "wscream", lit=1, line=False), bar((20, e * 2 + look * 2, 11), (25, e * 6 + look * 3, 17), .6, "wsblack", lit=1), ball(25, e * 6 + look * 3, 17, 1.1, "wsmust"), bar((10, e * 7, 13), (-10, e * 8, 9), .8, "wsred", lit=.4)]
    return out + [bar((8, -8, 14), (8, 8, 14), 1, "wsred", lit=.4)]


def haul(step=0, turn=0., **k):
    """Beetle, shafts and wagon, the middle of it all at 0."""
    return [l.put((22, 0, 0)) for l in beetle(step, **k)] + [l.put((-22, 0, 0)) for l in wagon(turn)] + [bar((-6, w, 8), (14, w * 1.6, 10), .8, "wswood", lit=1) for w in (-4.6, 4.6)]
