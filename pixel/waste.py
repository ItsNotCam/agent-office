"""The wasteland: vaults in the rock, the pack cow and its wagon, and what the bombs left.

The shared engine knows boxes, tubes and prisms that stand upright. A vault door is a wheel on its edge and a crag is all slanted facets, so here
every solid is a lump with flat sides, given by its planes, or a ball. Lumps may have holes cut in them (a tunnel), and they throw shadows on one another.
Same slant, same light and same units as in engine.py: x runs down to the right, y down to the left, z up, and one unit up is one pixel.
"""
import numpy as np
from PIL import Image

import engine
from engine import INK, NAMES, PAL, RAMPS, next_to, noise

OWN = {  # by what a thing is: ground dull and even, rock dark, roads pale grey, and only the vaults bright: enamel, chrome and light
    "wsground": "#4b4334 #5d5440 #6f654c #807558 #918666 #a49978",
    "wsgrass": "#474128 #595233 #6c643e #80774b #958b5b #aca172",
    "wslawn": "#2f3a24 #40502d #546638 #697d44 #829555 #a3b172",
    "wsrock": "#2b2c34 #45474d #64666a #878884 #a9a89d #c8c5b6",
    "wsearth": "#2a201d #3d2f29 #54423a #6d584c #877064 #a18b7c",
    "wsochre": "#2a1d1a #46302a #67493a #8a664c #ab8664 #c6a582",
    "wscog": "#11151d #202833 #36424f #51606e #74848f #a3b0b4",
    "wsdisc": "#3b2d0f #665018 #96791f #c3a02c #dfc04c #f3de85",
    "wsbrass": "#43310f #6f5418 #a07d23 #cba636 #e8cb5e #f8e79c",
    "wspanel": "#10233b #1d3f62 #33668f #5b93b6 #94c3d6 #d3edf0",
    "wsleaf": "#4a2412 #7a3d18 #a65a20 #cc7f31 #e3a551 #f1cb85",
    "wsroad": "#2d3036 #41454b #565b60 #6c7174 #858a89 #a2a69f",
    "wscon": "#45413c #676258 #8d8778 #b3ac98 #d3ccb5 #ece6d2",
    "wsteel": "#12161e #232a34 #3a4450 #586571 #83929a #c3d1cf",
    "wsteal": "#0b2f33 #125052 #1c7876 #33a39a #6fceba #baf0da",
    "wscream": "#574536 #877055 #baa27a #dfcb9e #f5e9c6 #fffcea",
    "wsmust": "#46270d #7a4711 #b67417 #e4a226 #fac94e #ffe998",
    "wsred": "#38101a #641a20 #982a25 #ca4632 #e97652 #f9ae88",
    "wsblue": "#0e1838 #172b5d #22468b #346ab7 #5c99da #a6cff2",
    "wsrust": "#2a1513 #4b2419 #733920 #9a532a #bd753e #da9f66",
    "wslight": "#5c3012 #a8641b #eba93b #ffd571 #fff0b2 #fffdec",
    "wsglow": "#152d14 #28571b #4b9124 #84cd33 #c1f360 #f0ffb8",
    "wswood": "#1c1514 #33261f #4d3a2c #6a523c #896e51 #aa8f6d",
    "wshide": "#34191c #552a2b #7d3f3b #a35c50 #c28270 #dcab96",
    "wspink": "#4d252b #7a3f43 #a96060 #cf8882 #e8b2a7 #f6d6cb",
    "wscloth": "#51463a #7a6a55 #a59276 #cab893 #e6d8b5 #f8f0d8",
    "wsgreen": "#12291f #1d4530 #2c6242 #438055 #689f6d #9cc495",
    "wsbomb": "#1b2422 #2f3d38 #4b5e54 #6d8272 #93a690 #c2cdb2",
    "wsfire": "#6e1f18 #a83a1c #dc6a24 #f8a63c #ffd977 #fff8d8",
    "wssmoke": "#2e2226 #503a38 #7c5d50 #a88570 #d2b297 #f2dfc4",
    "wsdust": "#4b4132 #665a43 #847555 #a3936c #c0b18a #dacfaa",
    "wsbrick": "#2c1518 #4a2424 #6a3932 #8a5344 #aa725b #cc9a7e",
    "wsblack": "#0c0b12 #15131b #211e27 #312d36 #454048 #5c565c",
}
for k, v in OWN.items():
    RAMPS[k] = v
    PAL[k] = [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in v.split()]
    if k not in NAMES:
        NAMES.append(k)

SUN = np.array([-.38, .56, .74]) / np.linalg.norm([-.38, .56, .74])
WAYS = {"L": np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1.]]), "R": np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.]])}  # along the wall to the right on screen, out of it, up
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32


def light(n):
    """How light a side is by the way it looks: 4 for a top, 3 for a left wall and 2 for a right one, as in the engine."""
    return 1.6 + 2.4 * n[..., 2] + 1.4 * n[..., 1] + .4 * n[..., 0]


class Lump:
    """Something convex. `n` and `d` are its planes: inside is where n . p <= d for all of them. `skin(u, w, z, side)` gives (where, ramp, steps) or a list of such,
    measured from its own place and turned with it. `cuts` are lumps that are taken out of it. `glow` is lit by itself, with no shadow on it, and what is `indoors` gets no
    shadow from the sun but is lit by lamps."""

    def __init__(self, n, d, ramp, lit=0, skin=None, line=True, glow=False, soft=0, shadow=True, indoors=False):
        self.n, self.d = np.array(n, float), np.array(d, float)
        self.n, self.d = self.n / np.linalg.norm(self.n, axis=1)[:, None], self.d / np.linalg.norm(self.n, axis=1)
        self.ramp, self.lit, self.skin, self.line, self.glow, self.soft, self.shadow, self.indoors = ramp, lit, skin, line, glow, soft, shadow, indoors
        self.cuts, self.at, self.way, self.ball = [], np.zeros(3), WAYS["L"], None

    def cut(self, *others):
        self.cuts += others
        return self

    def put(self, at, way="L"):
        """The same lump, turned to a wall and moved there."""
        m = WAYS[way] if isinstance(way, str) else way
        s = Lump.__new__(Lump)
        s.__dict__.update(self.__dict__)
        at = np.array(at, float)
        s.way, s.at = self.way @ m, self.at @ m + at
        if self.ball is None:
            s.n = self.n @ m
            s.d = self.d + s.n @ at
        else:
            s.ball = (self.ball[0] @ m + at, np.sqrt(self.ball[1] ** 2 @ m ** 2))   # an egg stays along the axes: it's turned right by quarter turns only
        s.cuts = [c.put(at, way) for c in self.cuts]
        s.box = None
        return s

    def bounds(self):
        """The corners of the box round it."""
        if getattr(self, "box", None) is not None:
            return self.box
        if self.ball is not None:
            c, r = self.ball
            self.box = np.stack([c - r, c + r])
            return self.box
        pts = []
        n, d, N = self.n, self.d, len(self.d)
        i, j, k = np.array([(a, b, c) for a in range(N) for b in range(a + 1, N) for c in range(b + 1, N)]).T
        m = np.stack([n[i], n[j], n[k]], 1)
        ok = np.abs(np.linalg.det(m)) > 1e-7
        p = np.linalg.solve(m[ok], np.stack([d[i], d[j], d[k]], 1)[ok][..., None])[..., 0]
        p = p[(p @ n.T <= d + 1e-4).all(1)]
        self.box = np.stack([p.min(0), p.max(0)])
        return self.box

    def cross(self, o, v):
        """Where the lines o + h v go in and out: (low h, high h, side at the high end, side at the low end)."""
        if self.ball is not None:
            c, r = self.ball
            a, q = (o - c) / r, v / r
            A, B, C = (q * q).sum(-1), 2 * (a * q).sum(-1), (a * a).sum(-1) - 1
            root = B * B - 4 * A * C
            with np.errstate(invalid="ignore"):
                s = np.sqrt(root)
            z = np.zeros(len(o), int)
            return np.where(root > 0, (-B - s) / (2 * A), 1e9), np.where(root > 0, (-B + s) / (2 * A), -1e9), z, z
        lo, hi, i, j = np.full(len(o), -1e9), np.full(len(o), 1e9), np.zeros(len(o), int), np.zeros(len(o), int)
        for e, (n, d) in enumerate(zip(self.n, self.d)):
            k, c = float(n @ v), o @ n
            if abs(k) < 1e-9:
                lo = np.where(c > d + 1e-6, 1e9, lo)
                continue
            h = (d - c) / k
            if k > 0:
                m = h < hi
                hi, i = np.where(m, h, hi), np.where(m, e, i)
            else:
                m = h > lo
                lo, j = np.where(m, h, lo), np.where(m, e, j)
        return lo, hi, i, j

    def normal(self, p, side):
        if self.ball is not None:
            c, r = self.ball
            g = (p - c) / r / r
            return g / np.linalg.norm(g, axis=1)[:, None]
        return self.n[side]

    def hit(self, o, v):
        """The first thing the eye meets: (h, normal there, which side, whether in a hole)"""
        lo, hi, i, _ = self.cross(o, v)
        ok = hi > lo + 1e-6
        h, side, hole = np.where(ok, hi, -1e9), i, np.zeros(len(o), int)
        n = self.normal(o + np.where(ok, h, 0)[:, None] * v, side)
        for _ in range(3):  # a hole may open into another
            for q, c in enumerate(self.cuts):
                a, b, _, j = c.cross(o, v)
                m = ok & (h > a + 1e-6) & (h <= b + 1e-6) & (b > a)
                if m.any():
                    h = np.where(m, a, h)
                    n = np.where(m[:, None], -c.normal(o + np.where(m, a, 0)[:, None] * v, j), n)
                    side, hole = np.where(m, j, side), np.where(m, q + 1, hole)
                    ok &= ~(m & (h <= lo))
        return np.where(ok, h, -1e9), n, side, hole


# ---------- lumps, each measured in the wall's own way: u along it, w out of it, z up ----------

def block(u, w, z, wide, deep, tall, ramp, **k):
    return Lump([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], [u + wide, -u, w + deep, -w, z + tall, -z], ramp, **k)


def wheel(u, z, r, w, deep, ramp, sides=20, turn=0, slim=0, **k):
    """A wheel on its edge, its face out of the wall. Side number 0 is the face. `slim` narrows it to the front."""
    a = (np.arange(sides) + .5) * 2 * np.pi / sides + turn
    n = np.stack([np.cos(a), np.full(sides, slim), np.sin(a)], 1)
    return Lump([[0, 1, 0], [0, -1, 0], *n], [w + deep, -w, *(r + np.cos(a) * u + np.sin(a) * z + slim * w)], ramp, **k)


def pole(u, w, z, r, tall, ramp, sides=8, taper=0, turn=0, **k):
    """Upright, and narrower at the top by `taper`."""
    a = (np.arange(sides) + .5) * 2 * np.pi / sides + turn
    n = np.stack([np.cos(a), np.sin(a), np.full(sides, taper / tall)], 1)
    return Lump([[0, 0, 1], [0, 0, -1], *n], [z + tall, -z, *(r + np.cos(a) * u + np.sin(a) * w + z * taper / tall)], ramp, **k)


def bar(p, q, r, ramp, sides=6, r2=None, **k):
    """From one point to another: a pipe, a leg, a branch."""
    p, q = np.array(p, float), np.array(q, float)
    ax = q - p
    far = np.linalg.norm(ax)
    ax /= far
    s = np.cross(ax, [0, 0, 1] if abs(ax[2]) < .9 else [1, 0, 0])
    s /= np.linalg.norm(s)
    t, slim = np.cross(ax, s), (r - (r if r2 is None else r2)) / far
    a = (np.arange(sides) + .5) * 2 * np.pi / sides
    n = np.cos(a)[:, None] * s + np.sin(a)[:, None] * t + slim * ax
    return Lump([ax, -ax, *n], [ax @ q, -ax @ p, *(r + n @ p)], ramp, **k)


def ball(u, w, z, r, ramp, rw=None, rz=None, **k):
    s = Lump([[0, 0, 1]], [0], ramp, **k)
    s.ball = np.array([u, w, z], float), np.array([r, rw or r, rz or r], float)
    return s


def crag(u, w, z, wide, deep, tall, seed, ramp="wsrock", lean=.16, sides=8, peak=.12, skin=None, **k):
    """A piece of rock with flat, uneven sides. `lean` is how much it narrows upward, `peak` how slanted its top is."""
    g = np.random.default_rng(seed)
    a = (np.arange(sides) + g.uniform(-.32, .32, sides)) * 2 * np.pi / sides + .4
    n = np.stack([np.cos(a), np.sin(a), lean * g.uniform(.2, 1.9, sides)], 1)
    r = np.hypot(np.cos(a) * wide / 2, np.sin(a) * deep / 2) * g.uniform(.86, 1.08, sides)
    ns, ds = [[0, 0, -1], *n], [-z, *(r + np.cos(a) * u + np.sin(a) * w + n[:, 2] * z)]
    for _ in range(4):
        b, s = g.uniform(0, 2 * np.pi), peak * g.uniform(.3, 1.8)
        m = np.array([np.cos(b) * s, np.sin(b) * s, 1])
        ns.append(m)
        ds.append(m @ [u, w, z + tall] + g.uniform(0, tall * .06))
    return Lump(ns, ds, ramp, skin=skin or strata(seed), **k)


def peak(u, w, wide, deep, tall, seed, sides=6, behind=None, **k):
    """A mountain top in a few large flat planes that lean towards one another, with a steep foot. No two of them reach the same height, so that they meet in a ridge.
    `behind` cuts it off in front, along a steep face there."""
    g = np.random.default_rng(seed)
    a = (np.arange(sides) + g.uniform(-.28, .28, sides)) * 2 * np.pi / sides + g.uniform(0, 1)
    r = np.hypot(np.cos(a) * wide / 2, np.sin(a) * deep / 2)
    n = np.stack([np.cos(a), np.sin(a), r / (tall * g.uniform(.96, 1.3, sides))], 1)
    b = a + g.uniform(.2, .8, sides)
    foot = np.stack([np.cos(b), np.sin(b), g.uniform(.15, .4, sides)], 1)
    q = np.hypot(np.cos(b) * wide / 2, np.sin(b) * deep / 2) * g.uniform(.74, .9, sides)
    here = np.array([u, w, 0])
    more = [] if behind is None else [[0, 1, .06]]
    return Lump([[0, 0, -1], *n, *foot, *more], [2, *(r + n @ here), *(q + foot @ here), *([behind] if more else [])], "wsrock", **k)


def strata(seed=0, tall=30):
    """What the rock is made of: a few broad, uneven layers, a little darker or lighter, and long cracks. Quiet, so that the entrance comes first."""
    def f(p):
        x, y, z = p.T
        q = z + 7 * np.sin(x / 31 + seed) + 6 * np.sin(y / 27 + seed * 2) + (x - y) * .15 + seed * 7
        k, h = np.floor(q / tall), np.mod(q, tall) / tall
        return [((noise(k, seed) < .3) & (h < .3 + .4 * noise(k, seed + 9)), None, -.4)]
    f.world = True
    return f


# ---------- drawing ----------

EYE = np.array([1., 1., 1.])


def shoot(lumps, wide, up, down, ground=None, shadows=True, lamps=()):
    """Every dot of a picture from -wide to wide and from -up to down: the ramp, the step and all that's known of the point it shows."""
    sx, sy = np.meshgrid(np.arange(-wide, wide) + .5, np.arange(-up, down) + .5)
    shape, sx, sy = sx.shape, sx.ravel(), sy.ravel()
    o = np.stack([sx / 2, -sx / 2, -sy], 1)
    N = len(sx)
    near, ramp, tone, part, side = np.full(N, -1e9), np.full(N, -1), np.zeros(N), np.full(N, -1), np.full(N, -1)
    norm, line, glow, soft, inside = np.zeros((N, 3)), np.zeros(N, bool), np.zeros(N, bool), np.zeros(N), np.zeros(N, bool)
    W = shape[1]
    if ground:
        near[:] = sy
        p = o + near[:, None]
        r, s = ground(p[:, 0], p[:, 1])
        ramp[:], tone[:], norm[:], part[:] = r, s, (0, 0, 1), 100000
        near[r < 0], part[r < 0] = -1e9, -1                       # a hole in it
    for i, l in enumerate(lumps):
        a, b = l.bounds()
        x0, x1 = int(np.floor(a[0] - b[1])) + wide, int(np.ceil(b[0] - a[1])) + wide + 1
        y0, y1 = int(np.floor((a[0] + a[1]) / 2 - b[2])) + up, int(np.ceil((b[0] + b[1]) / 2 - a[2])) + up + 1
        x0, x1, y0, y1 = max(x0, 0), min(x1, W), max(y0, 0), min(y1, shape[0])
        if x0 >= x1 or y0 >= y1:
            continue
        idx = (np.arange(y0, y1)[:, None] * W + np.arange(x0, x1)).ravel()
        h, n, sd, hole = l.hit(o[idx], EYE)
        m = h > near[idx] + 1e-6
        if not m.any():
            continue
        idx, h, n, sd, hole = idx[m], h[m], n[m], sd[m], hole[m]
        near[idx], norm[idx], part[idx], side[idx], line[idx], glow[idx], soft[idx], inside[idx] = h, n, i, sd + hole * 100, l.line, l.glow, l.soft, l.indoors
        ramp[idx], t = NAMES.index(l.ramp), light(n) + l.lit
        if l.skin:
            p = o[idx] + h[:, None]
            told = l.skin(p) if getattr(l.skin, "world", False) else l.skin(*((p - l.at) @ l.way.T).T, sd + hole * 100)
            for on, name, more in told:
                on = np.broadcast_to(on, h.shape)
                if name:
                    ramp[idx[on]] = NAMES.index(name)
                t = t + np.where(on, more, 0)
        tone[idx] = t
    full = ramp >= 0
    p = o + near[:, None]
    dark = np.zeros(N, bool)
    if shadows:
        q = p + norm * .6
        face = full & ~glow & ~inside & (norm @ SUN > .02)
        for l in lumps:
            if not l.shadow:
                continue
            a, b = l.bounds()
            c, r = (a + b) / 2, np.linalg.norm(b - a) / 2
            idx = np.flatnonzero(face & ~dark)
            v = q[idx] - c
            along = v @ SUN
            idx = idx[((v * v).sum(1) - along ** 2 < r * r) & (along < r)]
            if not len(idx):
                continue
            lo, hi, _, _ = l.cross(q[idx], SUN)
            in_ = (hi > np.maximum(lo, .5)) & (hi > lo + .5)
            for cut in l.cuts:  # light falls into a tunnel's mouth as far as it reaches
                a2, b2, _, _ = cut.cross(q[idx], SUN)
                in_ &= ~((a2 < np.maximum(lo, 0) + .5) & (b2 > hi - .5))
            dark[idx[in_]] = True
    tone = tone - np.where(dark, 1, 0)
    warm = np.zeros(N)
    tint = np.zeros((N, 3)) + (255, 196, 92)
    for (x, y, z), r, much, *of in lamps:
        v = np.array([x, y, z]) - p
        far = np.linalg.norm(v, axis=1)
        facing = np.clip((v * norm).sum(1) / np.maximum(far, 1), 0, 1) ** .5
        here = much * np.clip(1 - far / r, 0, 1) * facing
        if of:
            tint[here > warm] = of[0]
        warm = np.maximum(warm, here)
    B = np.tile(BAYER, (shape[0] // 4 + 1, W // 4 + 1))[:shape[0], :W].ravel()
    step = np.where(soft > 0, np.floor(tone + .5 + (B - .5) * soft), np.floor(tone + .5)).astype(int)
    g = lambda a: a.reshape(shape)
    near2, part2, side2, line2, full2, step2 = g(near), g(part), g(side), g(line), g(full), g(step)
    # The same rules as the engine's: a light edge where a top meets a wall, and a dark line where one thing stands in front of another.
    top = g(norm[:, 2] > .8)
    edge = top & line2 & (next_to(part2, 1, 0, -1) == part2) & ~next_to(top, 1, 0, True)
    rim = np.zeros(shape, bool)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        rim |= full2 & (next_to(near2, dy, dx, -1e9) > near2 + 2.2) & (next_to(part2, dy, dx, -1) != part2) & next_to(line2, dy, dx, False)
    step2 = np.clip(step2 + edge, 0, 5)
    step2 = np.where(rim, np.maximum(step2 - 2, 0), step2)
    table = np.array([PAL[k] for k in NAMES], np.uint8)
    rgb = np.zeros((*shape, 4), np.uint8)
    rgb[full2, :3], rgb[full2, 3] = table[ramp[full], step2[full2]], 255
    warm = g(np.where(glow | ~full, 0, np.floor(warm * 4 + B) / 4))
    lit = tint.reshape(*shape, 3)
    c = rgb[..., :3].astype(float)
    rgb[..., :3] = np.clip(c * (1 + warm[..., None] * lit / 255 * 1.1) + warm[..., None] * lit * .12, 0, 255)
    return rgb, full2, p.reshape(*shape, 3)


class Rock:
    """A sprite made of lumps, with what build.py asks of one: a name, a foot and draw()."""

    def __init__(self, name, foot=(1, 1), outline=True, lamps=()):
        self.name, self.foot, self.outline, self.lumps, self.lamps = name, foot, outline, [], list(lamps)

    def add(self, *lumps, at=(0, 0, 0), way="L"):
        for l in lumps:
            self.lumps.append(l.put(at, way))
        return self

    def draw(self):
        ends = np.array([l.bounds() for l in self.lumps])
        a, b = ends[:, 0], ends[:, 1]
        wide = int(max((b[:, 0] - a[:, 1]).max(), (b[:, 1] - a[:, 0]).max())) + 4
        up, down = int((b[:, 2] - (a[:, 0] + a[:, 1]) / 2).max()) + 4, max(int(((b[:, 0] + b[:, 1]) / 2 - a[:, 2]).max()) + 4, 4)
        rgb, full, _ = shoot(self.lumps, wide, up, down, lamps=self.lamps)
        if self.outline:
            rgb = outlined(rgb, full)
        ys, xs = np.nonzero(rgb[..., 3])
        t, l = ys.min(), xs.min()
        return Image.fromarray(rgb[t:ys.max() + 1, l:xs.max() + 1]), (int(wide - l), int(up - t))


def outlined(rgb, full):
    around = np.zeros(full.shape, bool)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        around |= next_to(full, dy, dx, False)
    rgb[around & ~full] = (*[int(INK[i:i + 2], 16) for i in (1, 3, 5)], 255)
    return rgb


# ---------- a vault's door and what's round it ----------


def stripes(wide=4):
    """Warning paint."""
    return lambda u, w, z, side: [(np.mod(np.floor((u + z + w) / wide), 2) == 0, "wsblack", 1)]


def slab(points, w, deep, ramp, **k):
    """A flat piece standing in the wall's way, with any convex outline of (u, z), counted against the clock as one looks at it."""
    ns, ds = [[0, 1, 0], [0, -1, 0]], [w + deep, -w]
    for (a, b), (c, d) in zip(points, points[1:] + points[:1]):
        n = [d - b, 0, a - c]
        ns.append(n)
        ds.append(n[0] * a + n[2] * b)
    return Lump(ns, ds, ramp, **k)


def long_round(u0, z0, u1, z1, w, deep, ramp, left=True, right=True, n=5, **k):
    """A slab whose ends are half round: a wing of the entrance, or a slot in it."""
    r, zc, a = (z1 - z0) / 2, (z0 + z1) / 2, np.linspace(-np.pi / 2, np.pi / 2, n + 1)
    pts = [(u1 - r + np.cos(t) * r, zc + np.sin(t) * r) for t in a] if right else [(u1, z0), (u1, z1)]
    pts += [(u0 + r - np.cos(t) * r, zc - np.sin(t) * r) for t in a] if left else [(u0, z1), (u0, z0)]
    return slab(pts, w, deep, ramp, **k)


def lookout(state="open", wide=32, tall=20):
    """A chat of a vault, as the map shows it: a window of concrete in the rock with a steel shutter. Up and white with someone at it = at work, half down over amber =
    waiting, shut under a green lamp = done, shut and dark = asleep. Its middle is at u = 0, its foot at z = 0 and the face of the rock at w = 0."""
    h, on, less = wide / 2, state != "asleep", -1 if state == "asleep" else 0
    drop = {"open": .84, "ajar": .5}.get(state, 0) * (tall - 7) + 4                # how far down the shutter comes
    slats = lambda u, w, z, side: [((side == 2) & (np.mod(z, 4) < 1), None, -1)]
    out = [block(-h, -30, 0, wide, 38, tall, "wscon", lit=less).cut(block(-h + 3.4, 2, 4, wide - 6.8, 40, tall - 7, "wscon")), block(-h - 2, -30, tall, wide + 4, 40, 2.6, "wscon", lit=.4 + less),
           block(-h - 1, 4, -2.4, wide + 2, 5.4, 2.4, "wscog", lit=1 + less), block(-h + 3.4, 2, drop, wide - 6.8, 2, tall - 3 - drop, "wsteel", lit=.6 + less * 1.6, skin=slats, line=False)]
    if drop > 4:
        out.append(block(-h + 3.4, 1, 4, wide - 6.8, 1.4, drop - 4, "wslight" if state == "open" else "wsmust", glow=True, lit=1 if state == "open" else .4, line=False))
    if state == "open":                                                       # someone's at the window
        out += [ball(h * .2, 4.4, 10.4, 2.7, "skin1", lit=.6, line=False), block(h * .2 - 3.2, 3, 4, 6.4, 2.6, 4, "wsblue", line=False)]
    say = {"open": "wslight", "ajar": "wsmust", "shut": "wsglow", "asleep": "wsblack"}[state]
    return out + [ball(0, 4.4, tall + 5.4, 3, say, glow=on, lit=.6 if on else 0)]


def tiers(n):
    """How a vault's chats stand in their rock: (how many side by side at most, how many in each row from the foot up). The lowest row has the door beside it, which takes the room of three."""
    for c, rows in ((4, 1), (5, 1), (4, 2), (5, 2), (5, 3), (6, 3), (6, 4), (7, 4), (7, 5)):
        room = [c - 3] + [c - k for k in range(rows - 1)]
        if sum(room) >= n:
            break
    out = []
    for i, k in enumerate(room):
        rest = sum(room[i + 1:])
        out.append(min(k, max(n - sum(out) - rest, (n - sum(out) + rest // 2) // (len(room) - i), 1), n - sum(out)))
    return c, [k for k in out if k]


def massif(left, right, tall, seed=0, more=0, dim=0):
    """The mountain of a vault, whose foot runs from `left` to `right`: a calm face up to `tall` for the door and the windows, peaks of different heights behind it,
    and ridges and a ledge on its right side. `more` is how many peaks stand beside them, so that a large one is a small range. Returns the rock, the face first, and what's on it."""
    g = np.random.default_rng(seed + 40)
    wide, mid = right - left, (left + right) / 2
    k = {"line": True, "lit": dim}
    planes = [([0, 1, .06], (0, 4, 0)), ([1, .22, .2], (right + 14, 0, 0)), ([-1, .3, .16], (left - 16, 0, 0)), ([0, -1, .1], (0, -wide * .3, 0)), ([0, 0, -1], (0, 0, -2)),
              ([-.16, 1.7, 1], (mid, -2, tall + 10)), ([.95, .3, 1], (right - wide * .12, 0, tall + 4)), ([-.9, .3, 1], (left + wide * .1, 0, tall + 4))]
    rock = [Lump([n for n, _ in planes], [np.dot(n, q) for n, q in planes], "wsrock", line=False, lit=dim)]
    high = tall + 16 + wide * .12
    for n, (u, a, b, h, off) in enumerate(((.05, 1.02, 1., 1.52, 30), (-.3, .66, .7, 1.2, 6), (.33, .7, .7, 1.26, 8), (.04, .5, .5, 1.12, 0), (-.16, .9, .9, 1.42, 90))):   # they rise from the upper edge of the face
        h *= high * g.uniform(.95, 1.06)
        rock.append(peak(mid + (u + g.uniform(-.03, .03)) * wide, -b * wide / 2 * max(1 - tall / h, 0) - off, a * wide, b * wide, h, seed * 13 + n, behind=3.4, **k))
    for n, (u, w, a, b, h) in enumerate(((.5, -.4, .34, .34, .62), (.56, -.56, .5, .5, .9))):   # ridges down the right side
        rock.append(peak(mid + u * wide, w * wide, a * wide, b * wide, h * high * g.uniform(.94, 1.06), seed * 13 + n + 10, **k))
    for n, (u, a, b, h, off) in enumerate(((.84, .72, .7, .86, 30), (-.62, .6, .6, .8, 60), (.5, .9, .8, 1.3, 150), (-.5, .8, .8, 1.16, 150), (1.16, .6, .6, .62, 70))[:more]):   # and the range
        rock.append(peak(mid + u * wide, -b * wide / 2 - off, a * wide, b * wide, h * high * g.uniform(.94, 1.06), seed * 13 + n + 20, **k))
    # a ledge with a bush and a vent of the vault's
    u, w, z = right + 18, -34, 40
    rock.append(Lump([[1, .2, .12], [-1, 0, 0], [0, 1, .3], [0, -1, .3], [0, 0, 1], [0, 0, -1], [1, 1, 0]], [u + 15 + .2 * w + .12 * z, -(u - 30), w + 17 + .3 * z, -w + 17 + .3 * z, z, 2, u + w + 24], "wsrock", **k))
    grey = -1 if dim else 0
    on = [l.put((u + 2, w + 8, z)) for l in dead(seed, 15)] + [l.put((u + 5, w - 8, z)) for l in (pole(0, 0, 0, 3.4, 8, "wsteel", 8, lit=grey), pole(0, 0, 8, 5, 2.4, "wsteel", 8, lit=.6 + grey, taper=2))]
    on += [l.put((right + 34, 4, 0)) for l in dead(seed + 1, 17)] + [l.put((left - 26, -4, 0)) for l in dead(seed + 2, 13)]
    return rock, on


def clear(u, w, z, wide, deep, tall):
    """All that would stand between the eye and a box: cut it out of the rock before a room, and every dot of the room is seen."""
    n = [[-1, 0, 0], [0, -1, 0], [0, 0, -1], [1, -1, 0], [-1, 1, 0], [1, 0, -1], [-1, 0, 1], [0, 1, -1], [0, -1, 1]]
    a, b = np.array([u, w, z], float), np.array([u + wide, w + deep, z + tall], float)
    cut = Lump(n, [np.where(np.array(m) > 0, b, a) @ m for m in n], "wsearth")
    cut.box = np.stack([a, b + 1000])                                         # it has no far end
    return cut


def person(coat="wswood", k=1.):
    """Someone with a hat, to show how large the rest is."""
    return [block(-2.2 * k, -1.4 * k, 0, 2 * k, 2.6 * k, 9 * k, "wsblack", lit=1), block(.4 * k, -1.4 * k, 0, 2 * k, 2.6 * k, 9 * k, "wsblack", lit=1), pole(0, 0, 7 * k, 3.4 * k, 10 * k, coat, 8, taper=.8 * k), ball(0, 0, 19.4 * k, 2.5 * k, "skin1", lit=1), pole(0, 0, 20.4 * k, 3.7 * k, 1 * k, "wsrust", 10), pole(0, 0, 21 * k, 2.3 * k, 2 * k, "wsrust", 8)]


# ---------- the land ----------

def dead(seed=0, tall=30, ramp="wswood"):
    """A dead tree: a bent trunk and a few bare arms."""
    g = np.random.default_rng(seed)
    mid, end = np.array([*g.uniform(-3, 3, 2), tall * .5]), np.array([*g.uniform(-7, 7, 2), tall])
    out = [bar((0, 0, -1), mid, 2.4, ramp, r2=1.8), bar(mid, end, 1.8, ramp, r2=.7)]
    for _ in range(5):
        t = g.uniform(.1, .9)
        p = mid + (end - mid) * t
        a, far = g.uniform(0, 2 * np.pi), tall * g.uniform(.2, .42)
        q = p + [np.cos(a) * far, np.sin(a) * far, far * g.uniform(.3, .9)]
        out.append(bar(p, q, 1.2, ramp, r2=.5))
        out.append(bar(q * .5 + p * .5, q * .5 + p * .5 + [np.cos(a + 1) * far * .5, np.sin(a + 1) * far * .5, far * .4], .8, ramp, r2=.4))
    return out


def autumn(seed=0, tall=34):
    """One that still has some of its leaves, rust red and orange."""
    g = np.random.default_rng(seed + 50)
    out = dead(seed, tall)
    for i in range(9):
        a, f = g.uniform(0, 2 * np.pi), tall * g.uniform(.05, .3)
        out.append(ball(np.cos(a) * f, np.sin(a) * f, tall * g.uniform(.6, .98), tall * g.uniform(.09, .16), "wsleaf", rz=tall * g.uniform(.07, .1), lit=-.3, line=False, skin=lambda u, w, z, side: [(noise(np.floor(u), np.floor(w), np.floor(z)) > .6, None, -1), (noise(np.floor(u), np.floor(w), np.floor(z), 3) > .9, None, 1)]))
    return out


def pylon(tall=92, lean=0., ramp="wsteel"):
    """A mast of the old power line, with two arms."""
    out, top = [], np.array([lean * tall, 0, tall])
    foot = [np.array([a * 9, b * 9, 0.]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    at = lambda i, t: foot[i] * (1 - t) + (top + foot[i] * .12) * t
    for i in range(4):
        out.append(bar(at(i, 0), at(i, 1), 1.1, ramp))
        for t, u in ((0, .25), (.25, .5), (.5, .75)):
            out.append(bar(at(i, t), at((i + 1) % 4, u), .6, ramp, line=False))
    for t, half in ((.78, 20), (.94, 14)):
        m = top * t
        out.append(bar(m + [0, -half, 0], m + [0, half, 0], 1.1, ramp))
        for s in (-1, 1):
            out.append(bar(m + [0, s * half, 0], m + [0, s * half, -6], 1, "wscream"))
    return out


def wreck(paint="wsteal", rust="wsrust"):
    """A round car from before, on flat tyres and half rust. It points along u."""
    worn = lambda u, w, z, side: [(noise(np.floor(u / 2.5), np.floor(z / 2), np.floor(w / 3)) > .68, rust, 0)]
    out = [block(-13, -6, 2, 26, 12, 5, paint, skin=worn), wheel(0, 0, 1, 0, 1, paint)]
    out[1] = Lump([[1, 0, .9], [-1, 0, .7], [0, 1, .35], [0, -1, .35], [0, 0, 1], [0, 0, -1]], [13.5, 11.5, 7.6, 7.6, 12.5, -6.5], "wsblack", skin=lambda u, w, z, side: [((z > 11.2), paint, 1), (np.abs(u - 1) < .9, paint, 1)])
    for s in (-1, 1):                                                      # tail fins
        out.append(Lump([[-1, 0, 0], [1, 0, 1.6], [0, 1, 0], [0, -1, 0], [0, 0, -1]], [14, -6 + 12.5, s * 5 + 1, -s * 5 + 1, -6.5], paint, skin=worn))
    out.append(block(12.5, -5.5, 2.5, 1.6, 11, 2, "wsteel", lit=1))
    for a in (-8, 8):
        out.append(wheel(a, 2.6, 2.9, 4.6, 2, "wsblack", 10))
    return out


def barrel(ramp="wsrust", glow=False):
    out = [pole(0, 0, 0, 3.4, 8.5, ramp, 10, skin=lambda u, w, z, side: [(np.mod(z, 3.4) < .9, None, -1), (side == 0, None, 0)])]
    return out + ([pole(0, 0, 8.2, 2.6, .8, "wsglow", 10, glow=True, lit=0)] if glow else [])


# ---------- the pack cow with two heads, and its covered wagon ----------

def wagon(turn=0., cloth="wscloth"):
    """The covered wagon behind it, also along u, its middle at 0."""
    planks = lambda u, w, z, side: [(np.mod(z, 3) < .8, None, -1)]
    out = [block(-15, -7, 7, 30, 14, 6, "wswood", lit=1, skin=planks), block(13, -6, 13, 5, 12, 1.6, "wswood", lit=1), block(17, -6, 7, 1.4, 12, 7, "wswood", lit=1)]
    for a, r in ((-9, 7.2), (10, 5.8)):
        for w in (-9.4, 7.4):
            spokes = lambda U, W, Z, side, a=a, r=r: [((side == 0) & (np.hypot(U - a, Z - r) < r - 1.6) & (np.abs(np.mod(np.arctan2(Z - r, U - a) - turn, np.pi / 3) - np.pi / 6) * np.hypot(U - a, Z - r) > .8) & (np.hypot(U - a, Z - r) > 1.6), "wsblack", 0)]
            out.append(wheel(a, r, r, w, 2, "wsrust", 16, turn, skin=spokes))
    # canvas over hoops, patched, with its two ends drawn in
    hoops = lambda u, w, z, side: [(np.mod(u + 14, 7) < 1.1, None, -1), ((u > 1) & (u < 6) & (z > 15) & (z < 21) & (w > 0), "wsmust", 0)]
    a = (np.arange(9) + .5) * np.pi / 9
    n = np.stack([np.zeros(9), np.cos(a), np.sin(a)], 1)
    out.append(Lump([[1, 0, .16], [-1, 0, .16], [0, 0, -1], *n], [13.5 + 13 * .16, 15.5 + 13 * .16, -13, *(8.6 + 17 * np.sin(a))], cloth, skin=hoops)
               .cut(Lump([[1, 0, 0], [-1, 0, 0], [0, 0, -1], *n], [40, -11, -12, *(6.4 + 17 * np.sin(a))], "wsblack")))
    out[-1].skin = lambda u, w, z, side, f=hoops: [*f(u, w, z, side), (side >= 100, "wsblack", 0)]
    out += [bar((-15.6, 5, 9), (-17.6, 5, 9), 2, "wsteel"), ball(-16.5, -4, 6.5, 1.8, "wslight", glow=True)]     # a barrel hoop and the tail lamp
    return out


# ---------- settlements ----------

def facing(a):
    """A wall's way whose front looks towards the angle `a` on the ground (0 is down to the right, a quarter turn is down to the left)."""
    return np.array([[np.sin(a), -np.cos(a), 0], [np.cos(a), np.sin(a), 0], [0, 0, 1.]])


def sheets(seed, paint, worn=.3, lit=True, floor=17, line=True):
    """A wall of metal sheets, each bolted on by itself: most in one enamel, some rust or bare, with ribs, and a row of windows on each floor."""
    def f(u, w, z, side):
        a = np.where(side <= 1, w, u)                     # along the wall: sides 0 and 1 of a block look along u
        k, j = np.floor(a / 9 + side * 7), np.floor(z / floor)
        r = noise(k + 50, j + seed, side + 3)
        wall = side < 4
        h, q = np.mod(z, floor), np.mod(a + seed, 11)
        win = wall & (h > 6) & (h < 13) & (q > 3) & (q < 8.5) & (noise(np.floor((a + seed) / 11) + 9, j + seed, side) > .22)
        return [(wall & (r < worn), "wsrust", 0), (wall & (r > .93), "wsteel", 0), (wall & (np.mod(a, 3) < 1), None, -.5), (wall & (h < 1.2), "wsteel", -1),
                (win, "wslight" if lit else "wsblack", 0 if lit else 0), (win & (h < 7.2), "wsblack", 1)]
    return f


def shack(seed=0, floors=3, paint="wsteal", state="open", wide=26, deep=24):
    """A tower of rooms piled on one another, each a little to the side, with tin roofs, a stair and a lamp that says how it is."""
    g = np.random.default_rng(seed + 100)
    lit = state in ("open", "ajar")
    out, z = [], 0
    u = w = 0.
    for i in range(floors):
        a, b = wide - i * 2 + g.uniform(-2, 3), deep - i * 2 + g.uniform(-2, 3)
        tall = 17
        out.append(block(u - a / 2, w - b / 2, z, a, b, tall, paint, skin=sheets(seed + i * 5, paint, lit=lit if i < 2 or state == "open" else lit, floor=17), lit=-1 if state == "asleep" else 0))
        if i < floors - 1:                                # a porch roof of tin where the next room stands back
            out.append(block(u - a / 2 - 2, w - b / 2 - 2, z + tall, a + 4, b + 4, 2, "wsrust", lit=0, skin=lambda U, W, Z, side: [((side == 4) & (np.mod(U, 4) < 1.3), None, -1)]))
        z += tall + (2 if i < floors - 1 else 0)
        last = a, b, u, w
        u, w = u + g.uniform(-3, 3), w + g.uniform(-3, 3)
    a, b, u, w = last
    s = g.choice([-1, 1]) * .28                           # a slanted tin roof
    out.append(Lump([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [s, 0, 1], [-s, 0, -1]], [u + a / 2 + 3, -(u - a / 2 - 3), w + b / 2 + 3, -(w - b / 2 - 3), z + 5 + s * u, -(z + 1) - s * u], "wsteel", lit=1 if state != "asleep" else -1,
                    skin=lambda U, W, Z, side: [((side == 4) & (np.mod(W, 4) < 1.3), None, -1), ((side == 4) & (noise(np.floor(U / 7), np.floor(W / 8), seed) > .7), "wsrust", 0)]))
    say = {"open": "wslight", "ajar": "wsmust", "shut": "wsglow", "asleep": "wsblack"}[state]
    out += [bar((u + 6, w - 5, z), (u + 6, w - 5, z + 21), .8, "wsteel"), ball(u + 6, w - 5, z + 22, 2.7, say, glow=state != "asleep", lit=.5)]
    kind = seed % 3
    if kind == 0:
        out += [pole(u - 6, w - 4, z + 3, 5, 10, "wsrust", 10), pole(u - 6, w - 4, z + 13, 5.6, 2.4, "wsteel", 10, taper=4)]            # a water tank
    elif kind == 1:
        out += [bar((u - 7, w, z), (u - 7, w, z + 13), 1.5, "wsteel"), pole(u - 7, w, z + 13, 2.6, 2, "wsteel", 8, taper=1.5)]          # a stove pipe
    else:
        out += [bar((u - 6, w, z), (u - 6, w, z + 8), .8, "wsteel"), wheel(u - 6, z + 11, 5.5, w, 1.6, "wscream", 12)]                   # an old dish
    out += [block(-5, deep / 2 - .5, 0, 9, 2.4, 11.5, "wsblack" if not lit else "wslight", lit=0, skin=lambda U, W, Z, side: [((side == 2) & ((np.abs(U + .5) > 3.3) | (Z > 10.2)), "wsteel", 0)]),
            Lump([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, .5, 1], [0, -.5, -1]], [8, 8, deep / 2 + 9, -deep / 2 + 1, 14.5 + deep / 4 + 2, -13 - deep / 4 - 2], "wscloth", skin=lambda U, W, Z, side: [(np.mod(U, 5) < 2.5, "wsred", 0)])]
    return out


def footbridge(p, q, wide=8, ramp="wscon"):
    """A straight, level walk of planks and steel between two places, with a rail."""
    p, q = np.array(p, float), np.array(q, float)
    v = q - p
    far, a = np.hypot(v[0], v[1]), np.arctan2(v[1], v[0])
    way = np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1.]])
    out = [block(0, -wide / 2, -3, far, wide, 3, ramp, skin=lambda u, w, z, side: [((side == 4) & (np.mod(u, 4) < 1), None, -1)])]
    for s in (-1, 1):
        out.append(bar((0, s * wide / 2, 7), (far, s * wide / 2, 7), .7, "wsrust", lit=1))
        out += [bar((u, s * wide / 2, 0), (u, s * wide / 2, 7), .6, "wsrust") for u in np.linspace(1, far - 1, max(int(far / 12), 2))]
    out += [bar((u, 0, -30), (u, 0, -3), 1, "wsteel") for u in np.linspace(8, far - 8, max(int(far / 40), 2))]
    return [l.put(p, way) for l in out]


def crater(r=150, seed=5, gate_at=np.pi / 4, rings=2):
    """The bowl itself, going down in steps to the pool, with a wall of scrap on its rim. Its towers stand on the steps: `rings` is how many there are above the pool."""
    step = lambda z: (z < -15) & (np.abs(np.mod(z + 16 + 9, 18) - 9) < .6)
    dirt = lambda p: [(~step(p[:, 2]), "wsochre", -.6), (~step(p[:, 2]) & (np.mod(p[:, 2] + 3 * np.sin(p[:, 0] / 9), 9) < 2), None, -1), (step(p[:, 2]) & (noise(np.floor(p[:, 0] / 6), np.floor(p[:, 1] / 6)) > .95), None, -1)]
    dirt.world = True
    # cut out: wide steps going down to the pool
    bowl = pole(0, 0, -36 - 18 * rings, r + 24, 36 + 18 * rings, "wsground", 28, skin=dirt)
    for i in range(rings + 1):
        a, b = r - 50 * i + (2 if i == rings else 0), 5 if i == 0 else 4
        bowl.cut(pole(0, 0, -16 - 18 * i, a - b, (80, 96, 114, 132, 150)[i], "wsground", 28, taper=-b * 5))
    return [bowl] + scrapwall(r, seed, gate_at)


def scrapwall(r=150, seed=5, gate_at=np.pi / 4, tall=1., gate=True):
    """A round wall of scrap, lower towards us, with a gate."""
    out = []
    g = np.random.default_rng(seed)
    n = int(44 * r / 150 + .5) if r != 156 else 44
    for i in range(n):
        a = i * 2 * np.pi / n
        near = max(0, np.cos(a - np.pi / 4))
        if abs(np.mod(a - gate_at + np.pi, 2 * np.pi) - np.pi) < .17 * 156 / r:             # the gate looks at us
            continue
        high = g.uniform(24, 40) * (1 - .52 * near) * tall
        paint = g.choice(["wsrust", "wsrust", "wsteel", "wscon", "wsrust", "wscream"])
        w = 2 * np.pi * (r + 8) / n / 2 + 2
        out.append(block(-w, -1.5 + g.uniform(-2, 2), -4, 2 * w, 3, high + 4, paint, lit=0, skin=lambda u, q, z, side, s=i: [(np.mod(u, 4) < 1.2, None, -1), (noise(np.floor(u / 6), np.floor(z / 9), s) > .8, "wsrust", -1), ((side == 4), None, 0)])
                   .put((np.cos(a) * (r + 8), np.sin(a) * (r + 8), 0), facing(a)))
        if i % 3 == 0:
            out.append(bar((np.cos(a) * (r + 4), np.sin(a) * (r + 4), 0), (np.cos(a) * (r + 4), np.sin(a) * (r + 4), high + 7), 1.3, "wsteel"))
    if not gate:
        return out
    # the gate: two posts, a beam with lamps, and doors of two old wings, drawn up
    way = facing(gate_at)
    m = (np.cos(gate_at) * (r + 8), np.sin(gate_at) * (r + 8), 0)
    gate = [block(-27, -4, -4, 8, 8, 46, "wscon"), block(19, -4, -4, 8, 8, 46, "wscon"), block(-30, -3, 40, 60, 6, 6, "wsmust", skin=stripes(5))]
    for s in (-1, 1):
        gate.append(Lump([[s, 0, 0], [-s, 0, .55], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], [30, -12 + 46 * .55, 6, -4, 72, -40], "wsteel", lit=1, skin=lambda u, w, z, side: [((side == 2) & (np.mod(z, 8) < 1), None, -1), ((z > 60) & (side == 2), "wsred", 0)]))
        gate.append(ball(s * 23, 2, 50, 3, "wslight", glow=True))
    return out + [l.put(m, way) for l in gate]


def stall(seed=0, cloth="wsred"):
    """A market stall: a counter under striped cloth."""
    return [block(-9, -4, 0, 18, 8, 6, "wswood", lit=1), *[bar((a, b, 0), (a, b, 14), .7, "wswood") for a in (-9, 9) for b in (-5, 6)],
            Lump([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, .35, 1], [0, -.35, -1]], [11, 11, 9, 7, 17, -14.5], cloth, skin=lambda u, w, z, side: [(np.mod(u, 6) < 3, "wscream", 0)])]


def boiler():
    """The machine in the middle of the market that gives them light: a round kettle with rings, pipes and one tall chimney."""
    return [pole(0, 0, 0, 17, 7, "wscon", 14), pole(0, 0, 7, 13, 26, "wsteel", 14, lit=1, skin=lambda u, w, z, side: [(np.abs(np.mod(z, 9) - 4) < .8, "wsmust", 0), ((z > 13) & (z < 20) & (np.mod(side, 3) == 0), "wslight", 0)]),
            ball(0, 0, 33, 13, "wsteel", rz=8, lit=1), pole(-4, -4, 36, 4.5, 40, "wsrust", 10, taper=1.2, skin=lambda u, w, z, side: [(z > 68, "wscream", 0)]),
            bar((12, 0, 20), (24, 0, 20), 2, "wsrust"), bar((24, 0, 20), (24, 0, 0), 2, "wsrust"), bar((0, 12, 24), (0, 23, 24), 2, "wsrust"), bar((0, 23, 24), (0, 23, 0), 2, "wsrust")]


# ---------- what the bombs do ----------

def fire():
    """A fire of logs in a ring of stones."""
    ring = [ball(np.cos(a) * 6.4, np.sin(a) * 6.4, 1, 2, "wscon", lit=-.5) for a in np.arange(8) * np.pi / 4]
    return ring + [bar((-4, -2, 1), (4, 2, 3), 1.2, "wswood"), bar((-4, 2, 1), (4, -2, 3), 1.2, "wswood"), pole(0, 0, 2, 3.6, 10, "wsfire", 6, taper=3.4, glow=True, lit=0), pole(.6, .6, 2, 2.2, 6, "wsmust", 6, taper=2, glow=True, lit=1)]


def tower(tall=44):
    """A lookout's tower: four legs, a hut with a railing and a lamp."""
    legs = [bar((a * 9, b * 9, 0), (a * 6, b * 6, tall), 1.2, "wswood") for a in (-1, 1) for b in (-1, 1)]
    legs += [bar((-9 + 3 * t, 8.6 - 3 * t, tall * t), (9 - 3 * t - 1, 8.6 - 3 * t, tall * (t + .3)), .7, "wswood") for t in (.1, .5)] + [bar((8.6 - 3 * t, -9 + 3 * t, tall * t), (8.6 - 3 * t, 8 - 3 * t, tall * (t + .3)), .7, "wswood") for t in (.1, .5)]
    return legs + [block(-10, -10, tall, 20, 20, 2, "wswood", lit=1), block(-8, -8, tall + 2, 16, 16, 6, "wsrust"), *[bar((a * 7, b * 7, tall + 8), (a * 7, b * 7, tall + 18), .8, "wswood") for a in (-1, 1) for b in (-1, 1)],
                   Lump([[1, 0, .9], [-1, 0, .9], [0, 1, .9], [0, -1, .9], [0, 0, -1]], [11 + .9 * (tall + 18)] * 4 + [-(tall + 18)], "wsteel", lit=.4), ball(0, 9, tall + 14, 2.4, "wslight", glow=True)]


# ---------- how a settlement grows ----------

def camp(states, seed=0):
    """A small settlement: a shack or two by a fire, from five a yard with a fence and a tower, from thirteen a town with a gate and a market. Returns lumps, lamps and how wide it is."""
    n = len(states)
    size = 0 if n < 5 else 1 if n < 13 else 2
    r = (46, 104, 172)[size]
    out, lamps = [l for l in fire()] if size < 2 else [], [(np.array((0, 0, 9.)), 60, .9, (255, 150, 60))] if size < 2 else []
    if size:
        out += scrapwall(r, seed + 9, np.radians(78), .62, gate=False) + buses(r + 8, np.radians(78)) if size == 2 else fence(r, np.radians(78))
        out += [l.put((np.cos(a) * (r - 6), np.sin(a) * (r - 6), 0)) for a in ([np.radians(-20)] if size == 1 else [np.radians(-20), np.radians(112)]) for l in tower()]
    if size == 2:
        out += watertower()
        for a, c in ((20, "wsred"), (75, "wsteal"), (130, "wsmust"), (320, "wsteal")):
            q = np.array((np.cos(np.radians(a)) * 44, np.sin(np.radians(a)) * 44, 0))
            out += [l.put(q, "L" if a % 20 else "R") for l in stall(0, c)]
            lamps.append((q + (0, 8, 12), 30, .5))
    rows = [(n, r - 26 if size else 44)] if size < 2 else [(n - n // 4, r - 26), (n // 4, r - 84)]
    paints, i = ["wsteal", "wsmust", "wsred", "wscream", "wsblue"], 0
    for k, far in rows:
        a, b = (165, 285) if size == 0 else (108, 342) if far > 100 or size == 1 else (150, 300)
        for j in range(k):
            t = np.radians(a + (b - a) * (j + .5) / k)
            p, way = np.array((np.cos(t) * far, np.sin(t) * far, 0)), "L" if np.cos(t) < .3 or j % 2 else "R"
            out += [l.put(p, way) for l in shack(i + seed + 40, 1 + (i * 5 + seed) % 2, paints[(i * 2 + seed) % 5], states[i])]
            lamps += [(p + np.array((0, 20, 14.)) @ WAYS[way], 48, much)] if (much := {"open": .8, "ajar": .56, "shut": .2, "asleep": 0}[states[i]]) else []
            i += 1
    return out, lamps, r


def bus(paint="wsmust"):
    """An old bus on flat tyres, its long side to us."""
    side = lambda u, w, z, s: [((s == 2) & (z > 9) & (z < 15) & (np.mod(u + 22, 8) > 1.6), "wsblack", 1), ((s == 2) & (z > 6) & (z < 7.4), "wscream", 0), ((s == 0) & (z > 9) & (z < 16) & (np.abs(w) < 5), "wsblack", 1), ((s < 4) & (noise(np.floor(u / 5), np.floor(z / 4), 7) > .84), "wsrust", 0)]
    return [block(-22, -7, 2.4, 44, 14, 15, paint, skin=side), block(-21, -6, 17.4, 42, 12, 2, "wscream", lit=-.4), *[wheel(u, 3, 3.4, 5.6, 2.4, "wsblack", 10, lit=.6) for u in (-14, 13)], ball(22, 4, 5.6, 1.4, "wslight"), ball(22, -4, 5.6, 1.4, "wslight")]


def buses(r, gate_at):
    """A gate of two old buses with a walk of planks from roof to roof, and a lamp at each end."""
    out = [l.put((s * 41, 6, 0)) for s, c in ((-1, "wsmust"), (1, "wsteal")) for l in bus(c)]
    out += [block(-42, 2, 19.4, 84, 9, 2, "wswood", lit=1, skin=lambda u, w, z, s: [((s == 4) & (np.mod(u, 5) < 1), None, -1)]), bar((-42, 10.6, 28), (42, 10.6, 28), .8, "wsrust"), *[bar((u, 10.6, 21), (u, 10.6, 28), .7, "wsrust") for u in np.linspace(-41, 41, 8)]]
    out += [l for s in (-1, 1) for l in (bar((s * 21, 11, 21), (s * 21, 11, 35), .8, "wsteel"), ball(s * 21, 11, 36.6, 2.7, "wslight", glow=True))]
    return [l.put((np.cos(gate_at) * r, np.sin(gate_at) * r, 0), facing(gate_at)) for l in out]


def watertower(tall=46):
    """A round tank of red and cream on four long legs, with a pointed lid."""
    legs = [bar((a * 13, b * 13, 0), (a * 9, b * 9, tall), 1.4, "wsteel") for a in (-1, 1) for b in (-1, 1)] + [bar((-13 + 4 * t, 13 - 4 * t, tall * t), (13 - 4 * t, 13 - 4 * t, tall * (t + .3)), .7, "wsteel") for t in (.1, .5)] + [bar((13 - 4 * t, -13 + 4 * t, tall * t), (13 - 4 * t, 13 - 4 * t, tall * (t + .3)), .7, "wsteel") for t in (.1, .5)]
    band = lambda u, w, z, s: [((z > tall + 9) & (z < tall + 16), "wscream", 0), ((s > 1) & (noise(s, np.floor(z / 6), 4) > .8), "wsrust", 0)]
    return legs + [pole(0, 0, 0, 2, tall, "wsrust", 8), pole(0, 0, tall, 16, 2, "wsteel", 14, lit=.4), pole(0, 0, tall + 2, 14, 20, "wsred", 14, skin=band), pole(0, 0, tall + 22, 15, 9, "wsteel", 14, taper=13, lit=.4), ball(0, 0, tall + 32, 1.8, "wsred", glow=True, lit=1)]


def fence(r, gate_at):
    """A ring of posts and rails with a gap to walk in by."""
    out, n = [], int(r / 4)
    at = lambda i: (np.cos(gate_at + i * 2 * np.pi / n) * r, np.sin(gate_at + i * 2 * np.pi / n) * r)
    for i in range(1, n):
        x, y = at(i)
        out.append(bar((x, y, 0), (x, y, 11), 1.2, "wswood"))
        if i < n - 1:
            out += [bar((x, y, z), (*at(i + 1), z), .9, "wsrust", lit=.4) for z in (5, 9)]
    return out


def cloud(t=.6, seed=3):
    """The cloud of a bomb, `t` from 0 (the flash is just over) to 1 (it stands in full, and drifts off): a cap of rolling lumps lit from below, a stem with a
    skirt, and dust that runs out over the ground."""
    g, k, out = np.random.default_rng(seed), dict(soft=.8, line=False), []
    high, cap = 24 + 96 * t ** .7, 18 + 36 * t ** .6                          # how high the cap's middle is, and how wide it is
    hot = max(0., 1 - t * 1.25)
    for i in range(16):                                                       # the stem, wide at its foot and where it opens into the cap
        q = i / 15
        rad = cap * (.2 + .3 * (1 - q) ** 4 + .16 * q ** 5)
        out.append(ball(*g.uniform(-.05, .05, 2) * cap, high * q * .94 + 2, rad, "wsfire" if q > .55 - hot * .5 else "wssmoke", rz=rad * .8, lit=-.2 + hot * .5 - .6 * (q > .55) * (1 - hot), **k))
    for ring, (n, far, up, size) in enumerate(((13, .78, -.12, .30), (13, .82, .10, .30), (11, .62, .36, .31), (7, .34, .56, .31), (1, 0, .64, .32))):   # the cap, from its hem up
        for i in range(n):
            a = (i + ring * .5) * 2 * np.pi / n
            f = cap * far * g.uniform(.93, 1.07)
            fire = ring == 0 or (hot > .3 and ring < 4)
            out.append(ball(np.cos(a) * f, np.sin(a) * f, high + cap * up + g.uniform(-1.5, 1.5), cap * size * g.uniform(.88, 1.12), "wsfire" if fire else "wssmoke", lit=(.35 + hot * .5 if ring else .9 - t * .5), **k))
    out.append(ball(0, 0, high + cap * .1, cap * .72, "wsfire", rz=cap * .5, line=False))
    far = 16 + 62 * t                                                         # the skirt of dust
    n = int(far * .62)
    for i in range(n):
        a, f = i * 2 * np.pi / n, far * g.uniform(.93, 1.05)
        out.append(ball(np.cos(a) * f, np.sin(a) * f, 1, 8.4 * g.uniform(.8, 1.15), "wsdust", rz=(8 - 4.5 * t) * g.uniform(.8, 1.1), **k))
    return out
