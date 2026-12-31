"""The city under the sea: dark deco towers full of small gold windows, the low buildings between them, its power house, and what lies and grows on the sea floor."""
import numpy as np
from PIL import Image

import engine
from engine import INK, LEFT, NAMES, PAL, RIGHT, TOP, noise
from tiles import keep

A, B, FLOOR, BASE = 3, 45, 11, 14  # the same room as in city.py: a building fills this much of its 3 by 3 tiles, and a storey is this high
STATES = ("on", "on2", "on3", "off", "red", "calm")


class Sprite(engine.Sprite):
    """Like any other, but the skin of an upright solid counts its height from that solid's own foot."""

    def prism(self, points, z, h, ramp, lit=0, skin=None, smooth=False, line=True):
        return super().prism(points, z, h, ramp, lit, skin and (lambda wall, a, length, up: skin(wall, a, length, up - z)), smooth, line)


# ---------- outlines ----------

def ring(n, r, turn=0, cx=24, cy=24):
    return [(cx + r * np.cos(t), cy + r * np.sin(t)) for t in (np.arange(n) / n * 2 * np.pi + np.radians(turn))]


def square(half, cut=0, cx=24, cy=24):
    """`half` as wide as given, with its corners cut off."""
    if not cut:
        return [(cx + half, cy + half), (cx - half, cy + half), (cx - half, cy - half), (cx + half, cy - half)]
    h, c = half, half - cut
    return [(cx + a, cy + b) for a, b in ((h, c), (c, h), (-c, h), (-h, c), (-h, -c), (-c, -h), (c, -h), (h, -c))]


def oblong(x0, y0, x1, y1):
    return [(x1, y1), (x0, y1), (x0, y0), (x1, y0)]


# ---------- painted walls ----------

def coat(*layers):
    """A wall painted in layers: each is f(wall, along, length, z) -> (where, colour, steps), and a later one covers what's before it. Colour and steps
    can differ from dot to dot."""
    def skin(wall, a, length, z):
        on, ramp, step = np.zeros(a.shape, bool), np.zeros(a.shape, int), np.zeros(a.shape, int)
        for f in layers:
            m, r, k = f(wall, a, length, z)
            r = NAMES.index(r) if isinstance(r, str) else r
            on, ramp, step = on | m, np.where(m, r, ramp), np.where(m, k, step)
        return on, ramp, step
    return skin


def shades(state, seed, wall, col, row, light="lamp"):
    """How a window is lit: its colour and steps, on top of the wall's own 3 on the left and 2 on the right."""
    v = noise(col, row, wall, seed)
    if state in ("red", "calm"):
        return np.full(v.shape, NAMES.index("neon" if state == "red" else "leaf")), np.where(v > .35, 1, 0)
    if state == "off":
        return np.full(v.shape, NAMES.index("iron")), np.where(v > .8, 0, -1)
    return np.full(v.shape, NAMES.index(light)), np.where(v > .8, 2, np.where(v > .22, 1, np.where(v > .1, 0, -2)))


def rows(state, seed, wide, gap, high, step, up=1.5, light="lamp", margin=2, on=None):
    """Rows of windows: how wide, how far apart, how high, how far from one row to the next, and where the first begins."""
    def f(wall, a, length, z):
        n = max(1, int((length - 2 * margin + gap) // (wide + gap)))
        b = a - (length - n * (wide + gap) + gap) / 2
        col, row = np.floor(b / (wide + gap)), np.floor((z - up) / step)
        m = (col >= 0) & (col < n) & (b % (wide + gap) < wide) & (z >= up) & ((z - up) % step < high) & (z < FLOOR - .4)
        r, k = shades(state, seed, wall, col, row, light)
        return m & (on(wall, a, length, z) if on else True), r, k
    return f


def bars(ramp, every, wide, step, off=0):
    """Upright ribs, counted from the middle of the wall."""
    return lambda wall, a, length, z: (((a - length / 2 + off) % every) < wide, ramp, step)


def band(ramp, z0, z1, step):
    return lambda wall, a, length, z: ((z >= z0) & (z < z1), ramp, step)


def wash(ramp, high, step=1):
    """Light from below, that climbs the wall and thins out."""
    def f(wall, a, length, z):
        t = 1 - z / high
        grain = ((np.floor(a) + 2 * np.floor(z)) % 4) / 4
        return z < high, ramp, np.where(t > .66 + grain * .3, step + 1, np.where(t > .1 + grain * .5, step, 0))
    return f


def ends(ramp, wide, step):
    """The corners of a wall."""
    return lambda wall, a, length, z: ((a < wide) | (a > length - wide), ramp, step)


# ---------- letters ----------

FONT = {
    "A": "010 101 111 101 101", "B": "110 101 110 101 110", "C": "111 100 100 100 111", "D": "110 101 101 101 110", "E": "111 100 110 100 111",
    "H": "101 101 111 101 101", "I": "1 1 1 1 1", "L": "100 100 100 100 111", "N": "101 111 111 111 101", "O": "111 101 101 101 111",
    "P": "111 101 111 100 100", "R": "110 101 110 101 101", "S": "111 100 111 001 111", "T": "111 010 010 010 010", "V": "101 101 101 101 010",
    "U": "101 101 101 101 111", "K": "101 110 100 110 101", "Y": "101 101 010 010 010", "G": "111 100 101 101 111", "M": "101 111 111 101 101",
}


def across(s, word, x, y, z, ramp, step=3):
    """A word of light on a face towards the left, from `x` on, with its foot at `z`."""
    for c in word:
        glyph = FONT[c].split()
        for j, line in enumerate(glyph):
            for i, on in enumerate(line):
                if on == "1":
                    s.dot(x + i + .5, y, z + 4 - j + .5, ramp, step)
        x += len(glyph[0]) + 1
    return s


def down(s, word, x, y, z, ramp, step=3):
    """The same a letter under the other, on a face towards the right, with its top at `z`. It reads away from us."""
    for c in word:
        glyph = FONT[c].split()
        off = (3 - len(glyph[0])) / 2
        for j, line in enumerate(glyph):
            for i, on in enumerate(line):
                if on == "1":
                    s.dot(x, y - i - .5 - off, z - j - .5, ramp, step)
        z -= 6
    return s


# ---------- towers ----------

# Every tower stands on the foot that a style gives it. `half` is how far the walls of storey k are from its middle.
SPIRE = (21, 21, 18.5, 18.5, 16, 16, 13.5, 13.5)
def spire(k, o=0): return square(SPIRE[min(k, 7)] + o, 4)


def door(wall_at):
    """A round pressure door in a brass ring, in the middle of the wall towards the left."""
    def f(wall, a, length, z):
        d = np.hypot(a - length / 2, z - 5.6)
        ring_ = (d < 5.6) & (d >= 4.2)
        return (wall == wall_at) & (d < 5.6), np.where(ring_, NAMES.index("brass"), np.where(d < 1.1, NAMES.index("brass"), NAMES.index("tide"))), np.where(ring_, 1, np.where(d < 1.1, 2, np.where((np.abs(a - length / 2) < .6) | (np.abs(z - 5.6) < .5), -1, 1)))
    return f


def lobby(ramp, lit, trim, tlit, every=7, wide=4, wall_at=0, light="lamp"):
    """A ground floor: light from the foot up, tall lit windows with a pointed top, a brass band and a round door."""
    def arches(wall, a, length, z):
        n = max(1, int((length - 3) // every))
        b = a - (length - n * every) / 2
        c, col = np.abs(b % every - every / 2), np.floor(b / every)
        m = (col >= 0) & (col < n) & (c < wide / 2) & (z > 2) & (z < 10.5 - c * 1.2)
        return m, light, np.where(noise(col, wall, 3) > .25, 1 + (z > 5), 0)
    return coat(wash("tide", 5, -1), arches, band(trim, 11.6, 13, tlit), band(ramp, 0, 1.2, lit - 1), door(wall_at))


class Storey(Sprite):
    """One storey of a tower. It has no dark line at its foot, so the walls run up without a seam."""

    def draw(self):
        im, at = super().draw()
        d = np.array(im)
        ink = (d[..., :3] == [int(INK[i:i + 2], 16) for i in (1, 3, 5)]).all(-1) & (d[..., 3] > 0)
        over = np.vstack([np.zeros_like(ink[:1]), (d[:-1, :, 3] > 0) & ~ink[:-1]])
        d[ink & over] = 0
        return Image.fromarray(d), at


def build(style, wall, lit, outline, skin, base, crown, many=1, ledge=None, i=0):
    """All pictures of a tower. `outline(k)` is a list of upright solids that make up storey k, `skin(state, seed, k)` how they're painted."""
    for k in range(many):
        end = f"-{k}" if many > 1 else ""
        for j, state in enumerate(STATES):
            s = Storey(f"{style}-{state}{end}", (3, 3))
            for points in outline(k):
                s.prism(points, 0, FLOOR, wall, lit, skin(state, i * 90 + k * 40 + j * 17, k), line=False)
            if ledge:
                ledge(s, k)
            keep(s)
        s = Sprite(f"{style}-roof{end}", (3, 3))
        crown(s, k)
        keep(s)
    s = Sprite(f"{style}-base", (3, 3))
    base(s)
    keep(s)


def fins(s, points, z, h, ramp="brass", lit=0):
    for x, y in points:
        s.box(x - .7, y - .7, z, 1.4, 1.4, h, ramp, lit=lit)


# A stepped tower of pale stone with brass between its windows, that gets narrower as it rises, up to a needle in a sunburst.
def spire_skin(state, seed, k):
    set_back = k in (2, 4, 6)
    return coat(*([wash("tide", 7, -1)] if set_back else [wash("deco", 4, 1)] if k == 0 else []),
                rows(state, seed, 1.9, 1.05, 3.1, 5, 1.6), bars("deco", 11.8, 2, 1, 1), band("brass", 10.2, 11, 0) if k % 2 else band("deco", 10.2, 11, -1), ends("deco", 1.2, 1))


def needle(s, z, high, ramp="brass"):
    s.box(23.3, 23.3, z, 1.4, 1.4, high, ramp, lit=1).dot(24, 24, z + high + 1, "neon", 4).dot(24.5, 23.5, z + high + 1, "neon", 3).dot(24, 24, z + high + 2, "neon", 5)


def spire_crown(s, k):
    h = SPIRE[min(max(k - 1, 0), 7)]
    s.prism(square(h + 1, 4), 0, 2, "deco", -1, coat(band("brass", 0, 2, 1)))
    z = 2
    for part, high in ((.78, 9), (.6, 11), (.42, 12), (.24, 9)):  # steps, each lit from the one below, with slits of light
        r = h * part
        s.prism(square(r, 3 if r > 8 else 1.2), z, high, "deco", -1, coat(wash("tide", 5, 0), bars("lamp", 3, 1.1, 1, .5) if r > 5 else bars("brass", 3, 1, 1), lambda wall, a, length, z, high=high: (z > high - 1.6, "deco", 0)))
        for a, b in ((1, 1), (-1, 1), (1, -1)):  # and a fin at each corner
            s.box(24 + a * (r - .6) - .7, 24 + b * (r - .6) - .7, z, 1.4, 1.4, high + 5, "brass", lit=0)
        z += high
    needle(s, z, 15)


build("spire", "deco", 0, lambda k: [spire(k)], spire_skin,
      lambda s: s.prism(square(22.5, 4), 0, BASE, "deco", -1, lobby("deco", 0, "brass", 1, wall_at=1)), spire_crown, 8, i=0)


# A black iron tower on the plan of a cross, whose windows are strips of light from top to bottom, with a lamp house on its roof.
CROSS = [oblong(A, 11.5, B, 36.5), oblong(11.5, A, 36.5, B)]


def pier_skin(state, seed, k):
    return coat(*([wash("iron", 5, 1)] if k == 0 else []), rows(state, seed, 1.6, 1.5, 9.2, 11, .9, margin=2.4), band("iron", 4.8, 6, 0), ends("brass", 1.1, 0))


def pier_crown(s, k):
    for points in CROSS:
        s.prism([(24 + (x - 24) * 1.04, 24 + (y - 24) * 1.04) for x, y in points], 0, 2, "iron", 0, coat(band("brass", 0, 2, 1)))
    for q in (13, 18.5, 24, 29.5, 35):  # ribs that go on over the edge
        s.box(q - .7, B - 1.6, 2, 1.4, 1.4, 8 - abs(q - 24) * .5, "brass", lit=0).box(B - 1.6, q - .7, 2, 1.4, 1.4, 8 - abs(q - 24) * .5, "brass", lit=0)
    s.prism(square(14, 4), 2, 17, "iron", 0, coat(wash("tide", 6, 0), lambda wall, a, length, z: ((np.abs((a - length / 2 + 40) % 3.2 - 1.6) < .8) & (z % 5 > 1.2) & (z < 15), "lamp", np.where(noise(np.floor((a - length / 2 + 40) / 3.2), np.floor(z / 5), wall) > .3, 1, -1)), band("brass", 15.6, 17, 0)))
    s.prism(square(10.4, 3), 19, 4, "iron", 0, coat(wash("tide", 4, 0)))
    s.prism(square(8.6, 2), 23, 10, "iron", 1, coat(wash("cyan", 3, 0), rows("on", 5, 2, 1, 7.6, 11, 1.2, "cyan", 1)))
    s.prism(square(9.8, 2.4), 33, 1.6, "brass", -1).prism(square(6.4, 1.5), 34.6, 5, "iron", 0, coat(bars("lamp", 2.4, 1.2, 1)))
    s.prism(square(7.2, 1.5), 39.6, 1.4, "brass", -1).ball(24, 24, 41, 4.4, "lamp", rz=5, lit=1)
    needle(s, 45, 9)


build("pier", "iron", 1, lambda k: CROSS, pier_skin, lambda s: s.prism(square(22.5), 0, BASE, "iron", 1, lobby("iron", 1, "brass", 1, 6, 3)), pier_crown, i=1)


# A round tower of copper gone green, with a restaurant that turns on its roof, and a globe in a ring over that.
def drum_skin(state, seed, k):
    return coat(*([wash("tide", 5, 0)] if k == 0 else []), rows(state, seed, 3.3, 1, 5.4, 11, 2.6, margin=0), band("brass", 9.6, 11, 0), band("verdi", 8.6, 9.6, -1))


def drum_crown(s, k):
    s.prism(ring(64, 21.6), 0, 2, "verdi", -1, coat(band("brass", 0, 2, 1)), smooth=True)
    s.prism(ring(64, 15), 2, 6, "verdi", -1, coat(wash("tide", 5, 1), bars("lamp", 3.2, 1.4, 1)), smooth=True)
    s.prism(ring(64, 9), 8, 9, "verdi", -1, coat(wash("tide", 7, 1), bars("verdi", 3, 1, 1)), smooth=True)
    s.prism(ring(64, 17), 17, 1.6, "brass", -1, smooth=True)
    s.prism(ring(64, 18.6), 18.6, 7, "verdi", -1, coat(rows("on", 8, 2.6, .8, 5.6, 11, .7, margin=0)), smooth=True)
    s.prism(ring(64, 19.8), 25.6, 1.8, "verdi", -1, coat(band("neon", 0, 40, 0)), smooth=True)
    s.prism(ring(48, 11), 27.4, 2.4, "verdi", -1, coat(wash("neon", 3, -1)), smooth=True).tube(24, 24, 29.8, 2.4, 4, "brass", lit=0)
    s.ball(24, 24, 41, 7.8, "tide", tex=lambda f, x, y, z: -1 * ((np.floor(z) % 4 == 0) | (np.floor(np.arctan2(y - 24, x - 24) * 3) % 3 == 0)))
    s.tube(24, 24, 40.4, 12.2, 1.2, "brass", lit=0)
    needle(s, 48, 6)


def drum_base(s):
    s.prism(ring(64, 22), 0, BASE, "verdi", -1, coat(wash("tide", 5, 0), rows("on", 4, 4.4, 2.4, 7.4, 20, 2.2, margin=0), band("brass", 11.4, 13, 1)), smooth=True)
    s.box(18, 40, 0, 12, 6.4, 11.4, "brass", lit=-1, line=False)
    disc = lambda f, x, y, z: np.where(np.hypot(x - 24, z - 5.7) < 4.4, np.where((np.abs(x - 24) < .7) | (np.abs(z - 5.7) < .6), 0, 2), -1)
    s.box(18.6, 46.4, .4, 10.8, .1, 10.6, "tide", disc, 0, line=False)


build("drum", "verdi", 0, lambda k: [ring(64, 20.5)], drum_skin, drum_base, drum_crown, i=2)
# A grand hotel of wine-red stone, with a sign in lights on its roof that can be read from far off, and another down its side.
def rounded(lo, hi, r):
    return [(cx + r * np.cos(t), cy + r * np.sin(t)) for k, (cx, cy) in enumerate(((hi - r, hi - r), (lo + r, hi - r), (lo + r, lo + r), (hi - r, lo + r)))
            for t in np.radians(np.linspace(k * 90, k * 90 + 90, 9))]


def marquee_skin(state, seed, k):
    return coat(*([wash("coral", 5, -1)] if k == 0 else []), band("wine", 0, 1, -1), rows(state, seed, 2.8, 1.8, 5, 11, 3, margin=1), band("brass", 9.6, 10.6, 0))


def marquee_crown(s, k):
    s.prism(rounded(A - 1, B + 1, 9), 0, 2, "wine", -1, coat(band("brass", 0, 2, 2)), smooth=True)
    s.prism(rounded(8, 40, 7), 2, 11, "wine", 0, coat(wash("coral", 5, -1), rows("on", 12, 2.2, 1.6, 6, 11, 2.6, margin=0), band("brass", 9.6, 10.6, 0)), smooth=True)
    s.prism(rounded(14, 34, 5), 13, 9, "wine", -1, coat(wash("neon", 4, -1), bars("lamp", 3, 1.3, 1), band("brass", 7.6, 9, 1)), smooth=True).prism(rounded(18.5, 29.5, 3), 22, 6, "wine", -1, coat(bars("brass", 3, 1, 1)), smooth=True)
    for x in (6, 23.4, 40.6):  # the frame that holds the sign
        s.box(x, 40.4, 2, 1.2, 1.2, 22, "iron", lit=1)
    s.box(4, 41.6, 12, 40, .8, 13.4, "iron", lit=0, line=False)
    big(s, "TIDES", 5.5, 42.6, 13.6, "neon")
    s.box(B + 1, 20, -9, 1, 7, 33, "iron", lit=0)
    down(s, "BATHS", B + 2.2, 25.4, 22.6, "cyan")
    needle(s, 28, 9)


def big(s, word, x, y, z, ramp):
    """A word twice as large, its light yellower in the middle of each stroke."""
    for c in word:
        glyph = FONT[c].split()
        for j, line in enumerate(glyph):
            for i, on in enumerate(line):
                if on == "1":
                    for a in (0, 1):
                        for b in (0, 1):
                            s.dot(x + 2 * i + a + .5, y, z + 2 * (4 - j) + b + .5, ramp, 4 if a and b else 3)
        x += 2 * len(glyph[0]) + 2


build("marquee", "wine", 1, lambda k: [rounded(A, B, 8)], marquee_skin,
      lambda s: s.prism(rounded(A - 1.5, B + 1.5, 8), 0, BASE, "wine", 0, coat(wash("coral", 5, 0), rows("on", 9, 4, 2.4, 7, 20, 2.4, margin=0), band("brass", 11.2, 13, 1)), smooth=True)
      .box(17, 41, 0, 14, 5.8, 11.4, "brass", lit=-1, line=False).box(18.6, 46.8, .4, 10.8, .1, 10.6, "tide", lambda f, x, y, z: np.where(np.hypot(x - 24, z - 5.7) < 4.4, np.where((np.abs(x - 24) < .7) | (np.abs(z - 5.7) < .6), 0, 2), -1), 0, line=False)
      .box(13, 41, 11.4, 22, 9, 2, "neon", lit=0), marquee_crown, i=3)


# A tower that's all glass between iron ribs, lit through and through, with a garden under a dome on top.
def lantern_skin(state, seed, k):
    return coat(rows(state, seed, 3.2, 1, 4.4, 5.2, .8, margin=.8), band("iron", 5, 6, 1), ends("verdi", 1.3, 1), band("verdi", 10, 11, 1))


def lantern_crown(s, k):
    s.prism(ring(8, 22.6, 22.5), 0, 2, "verdi", -1, coat(band("brass", 0, 2, 1))).prism(ring(8, 19.5, 22.5), 2, 9, "iron", 0, coat(wash("tide", 4, 0), rows("on", 3, 2.4, 1, 5.4, 11, 2, margin=.5), band("brass", 8, 9, 0)))
    def ribs(f, x, y, z):
        t = np.arctan2(y - 24, x - 24) / np.pi * 8 + 32
        return np.where((t % 1 < .2) | (np.abs(z - 17) < .6) | (np.abs(z - 23) < .6), -3, np.where(noise(np.floor(x / 3), np.floor(y / 3), np.floor(z / 3)) > .75, 1, 0))
    s.ball(24, 24, 11, 18, "tide", 0, rz=17, tex=ribs).tube(24, 24, 27, 4.6, 4, "brass", lit=-1).ball(24, 24, 32, 3.4, "lamp", 1, rz=4)
    needle(s, 36, 9)


build("lantern", "iron", 1, lambda k: [ring(8, 21.5, 22.5)], lantern_skin, lambda s: s.prism(ring(8, 23, 22.5), 0, BASE, "iron", 1, lobby("iron", 1, "verdi", 1, 7, 4.4, wall_at=1)), lantern_crown, i=4)


# The old city's marble below, the new one's windows above, and a round temple with a gold dome for a crown.
def columns(every, wide, z0, z1):
    def f(wall, a, length, z):
        b = (a - length / 2 + every / 2) % every
        return (b < wide) & (z >= z0) & (z < z1), "marble", np.where(b < wide * .4, 0, np.where(b > wide * .75, -2, -1))
    return f


def temple_skin(state, seed, k):
    return coat(*([wash("tide", 6, 1)] if k == 0 else []), rows(state, seed, 2, 1.2, 7, 11, 1.6, margin=2.6), columns(8, 1.8, 0, 11), band("marble", 9.6, 10.4, -2), ends("marble", 1.4, 0))


def temple_crown(s, k):
    s.prism(square(20), 0, 2.4, "marble", -2, coat(band("brass", 0, 1, 1), band("marble", 1, 3, 0)))
    s.prism(square(15), 2.4, 12, "marble", -2, coat(wash("tide", 7, 0), lambda wall, a, length, z: ((np.abs((a - length / 2 + 40) % 4 - 2) < 1) & (z > 1.5) & (z < 9.5), "lamp", np.where(noise(np.floor((a - length / 2 + 40) / 4), wall, 6) > .25, 1, -1)), columns(8, 1.6, 0, 12), band("marble", 10.6, 12, 0)))
    s.tube(24, 24, 14.4, 12.5, 1.6, "marble", lit=-2)
    s.tube(24, 24, 16, 5.6, 10, "lamp", lit=1)  # light from within
    for t in np.radians(np.arange(8) * 45 + 22.5):
        s.tube(24 + 9.4 * np.cos(t), 24 + 9.4 * np.sin(t), 16, 1.3, 10, "marble", lit=0)
    s.tube(24, 24, 26, 11.6, 2.4, "marble", lit=-1).ball(24, 24, 28.4, 9.8, "brass", lit=0, rz=9.6, tex=lambda f, x, y, z: -1 * (np.floor(np.arctan2(y - 24, x - 24) * 4) % 3 == 0))
    s.tube(24, 24, 37.4, 2, 2, "marble", lit=0)
    needle(s, 39.4, 8)


def temple_base(s):
    s.prism(square(22.5), 0, 2, "marble", 0).prism(square(20.5), 2, 9, "deco", -2, coat(wash("lamp", 8, 0), door(0)))
    for q in np.linspace(4.6, 43.4, 7):
        s.tube(q, 43.4, 2, 1.7, 8.4, "marble", lit=0).tube(43.4, q, 2, 1.7, 8.4, "marble", lit=0)
    s.prism(square(22.5), 10.4, 3.6, "marble", 0, coat(band("marble", 12.6, 13.2, -1), lambda wall, a, length, z: ((z < 12.4) & (a % 4 < 2), "marble", -1)))


build("temple", "marble", -2, lambda k: [square(19)], temple_skin, temple_base, temple_crown, i=5)


# ---------- the low buildings between them ----------

def low(name):
    return Sprite(name, (3, 3))


# Lit windows have one ink on the left and one on the right, which is how the light of the hour finds them: see looks.js.
panes = lambda every, wide, z0, z1, on=lambda i: True: lambda f, x, y, z: np.where((f != TOP) & (np.floor((x if f == LEFT else y) % every) < wide) & (z >= z0) & (z < z1), 1, -99)


def lit_windows(s, x0, x1, at, z, wide, gap, high, side=LEFT, dark=()):
    n = int((x1 - x0 + gap) // (wide + gap))
    start = x0 + (x1 - x0 - n * (wide + gap) + gap) / 2
    for i in range(n):
        q, on = start + i * (wide + gap), i not in dark
        r, k = ("lamp", 1) if on else ("iron", -2)
        s.box(*((q, at, z, wide, .1, high) if side == LEFT else (at, q, z, .1, wide, high)), r, lit=k, line=False)
    return s


rivets = lambda every: lambda f, x, y, z: np.where((f != TOP) & (np.floor(x if f == LEFT else y) % every == 0) & (np.floor(z) % 4 == 1), 1, 0)
hoops = lambda every, k=-2: lambda f, x, y, z: k * (np.floor(z) % every == 0)

s = low("atl-pump").box(0, 0, 0, 40, 24, 12, "iron", rivets(4), 1).box(-.8, -.8, 12, 41.6, 25.6, 1.4, "brass", lit=-1)  # pumps that keep the water out
lit_windows(lit_windows(s, 4, 38, 24, 4, 3, 3, 5, dark=(2,)), 3, 22, 40, 4, 3, 3, 5, RIGHT)
for x in (9, 24):
    s.tube(x, 32, 0, 6.4, 15, "verdi", hoops(5), 0).ball(x, 32, 15, 6.4, "verdi", rz=4, lit=0).tube(x, 32, 18.4, 1.2, 4, "brass", lit=0)
s.tube(35, 32, 0, 3.4, 9, "brass", hoops(4, -1), -1).tube(35, 32, 9, 1.4, 5, "lamp", lit=1)
s.box(6, 5, 13.4, 14, 12, 6, "iron", rivets(3), 0).box(24, 4, 13.4, 3, 3, 12, "iron", hoops(4), 1).box(31, 4, 13.4, 3, 3, 9, "iron", hoops(4), 1).dot(25.5, 5.5, 26, "neon", 3).dot(26, 5, 26, "neon", 4)
keep(s)

s = low("atl-dock").box(0, 0, 0, 40, 40, 3, "iron", rivets(5), 0).box(0, 0, 3, 16, 40, 13, "deco", lit=-1).box(-.8, -.8, 16, 17.6, 41.6, 1.4, "brass", lit=-1)  # where bathyspheres tie up
lit_windows(lit_windows(s, 2, 14, 40, 6, 3, 2, 6), 4, 37, 16, 6, 3, 3, 6, RIGHT, (3,))
for y in (6, 32):
    s.box(20, y, 3, 1.6, 1.6, 21, "iron", lit=1).box(37, y, 3, 1.6, 1.6, 21, "iron", lit=1).box(20, y, 23, 18.6, 1.8, 2, "brass", lit=0)
s.box(28, 6, 25, 1.6, 27, 1.6, "brass", lit=0).box(28.4, 19, 19, .8, .8, 7, "iron", lit=2)
s.ball(28.8, 19.4, 12, 7.4, "brass", lit=0, tex=lambda f, x, y, z: -1 * (np.abs(z - 12) < .8)).tube(28.8, 19.4, 18, 3, 2, "brass", lit=1)
s.tube(28.8, 19.4, 3, 4.6, 2, "iron", lit=1)
for x, y, z in ((33.4, 25, 12), (28, 26.8, 12.4), (36, 19, 12.4)):
    s.ball(x, y, z, 2.2, "lamp", lit=1)
keep(s)

s = low("atl-garden").prism(ring(16, 20, 11, 20, 20), 0, 5, "marble", -2, coat(wash("tide", 5, 0), band("brass", 4, 5, 0)))  # palms and ferns under glass
ribs = lambda f, x, y, z: np.where(((np.arctan2(y - 20, x - 20) / np.pi * 7 + 28) % 1 < .16) | (np.abs(z - 11) < .5), -3, np.where(noise(np.floor(x / 4), np.floor(y / 4), np.floor(z / 4), 3) > .62, 1, 0))
green = lambda f, x, y, z: ribs(f, x, y, z) + (noise(np.floor(x), np.floor(z), 5) > .5)
s.ball(20, 20, 5, 17, "kelp", 1, rz=15, tex=green).tube(20, 20, 18.6, 4, 2.4, "brass", lit=0).ball(20, 20, 21, 2.6, "lamp", lit=1)
s.box(15, 36, 0, 10, 4, 9, "brass", lit=-1).box(17, 40, .5, 6, .1, 7, "lamp", lit=1, line=False)
keep(s)

s = low("atl-farm").box(0, 0, 0, 40, 40, 2.4, "iron", rivets(5), 0)  # kelp in rows, and the keeper's hut
for x in (3, 13, 23):
    s.box(x, 3, 2.4, 6, 34, 2, "brass", lit=-2)
    for q in range(9):
        h = 9 + int(float(noise(q, x, 5)) * 9)
        s.box(x + 1 + q % 2 * 2, 4 + q * 3.7, 4.4, 1.6, 1.6, h, "kelp", lambda f, a, b, z: (np.floor(z) % 3 == 0) * 1, 1)
s.box(31, 16, 2.4, 9, 22, 9, "deco", lit=0).box(30.4, 15.4, 11.4, 10.2, 23.2, 1.4, "brass", lit=-1)
lit_windows(lit_windows(s, 32, 39, 38, 4.6, 2.6, 1.6, 4), 17, 37, 40, 4.6, 3, 2.4, 4, RIGHT)
s.box(35, 5, 2.4, 1.2, 1.2, 16, "iron", lit=1).ball(35.6, 5.6, 19.6, 2.2, "lamp", lit=1)
keep(s)

s = low("atl-boiler").box(0, 0, 0, 40, 40, 4, "iron", rivets(5), 0).box(2, 2, 4, 36, 13, 13, "wine", lit=0).box(1.2, 1.2, 17, 37.6, 14.6, 1.4, "brass", lit=-1)  # boilers over a crack in the sea floor
lit_windows(lit_windows(s, 4, 36, 15, 7, 3, 2.4, 6, dark=(3,)), 3, 14, 38, 7, 3, 2.4, 6, RIGHT)
for x in (10, 28):
    s.ball(x, 27, 10, 7.4, "brass", lit=-1, ry=11.4, rz=7, tex=lambda f, a, b, z: -1 * (np.floor(b) % 6 == 0)).box(x - 3, 37.6, 6, 6, 1, 5, "iron", lit=0).box(x - 2, 38.6, 7, 4, .1, 3, "neon", lit=1, line=False)
for x in (8, 20, 32):
    s.tube(x, 7, 18.4, 2.6, 11, "iron", hoops(5), 1).tube(x, 7, 29.4, 2, .6, "neon", lit=0)
keep(s)

s = low("atl-shrine").box(0, 2, 0, 40, 36, 2, "marble", lit=-1).box(2, 4, 2, 36, 32, 2, "marble", lit=-1).box(8, 8, 4, 24, 22, 11, "deco", lit=-1)  # what's left of the old city, kept in repair
s.box(17, 30, 4, 6, .2, 9, "lamp", lit=1, line=False)
for q in (5, 12, 26, 33):
    s.tube(q + 1, 33.4, 4, 1.6, 11, "marble", lit=0)
for y in (8, 15, 22, 29):
    s.tube(35, y, 4, 1.6, 11, "marble", lit=0)
s.box(2.4, 5, 15, 35.4, 31, 2.4, "marble", lit=0)
for k in range(5):
    s.box(2.4 + 3.6 * k, 5.4, 17.4 + 1.8 * k, 35.4 - 7.2 * k, 30.6, 1.8, "marble", lit=-1, line=False)
s.ball(20, 35.4, 20.4, 2.2, "brass", lit=1, ry=.8).box(19.4, 20, 26.4, 1.4, 1.4, 5, "brass", lit=1)
keep(s)


# ---------- the power house ----------

# Four coils on its front show what the machine is doing: each is six rings high, and they light up from the bottom.
C = "atl-power"
COILS = (("cpu", "cyan"), ("gpu", "violet"), ("ram", "tide"), ("disk", "lamp"))
plates = lambda f, x, y, z: np.where(f == TOP, 0, np.where((np.floor(x if f == LEFT else y) % 6 == 0) | (np.floor(z) % 8 == 0), -1, np.where((np.floor(x if f == LEFT else y) % 6 == 2) & (np.floor(z) % 4 == 2), 1, 0)))
for hot in (False, True):
    glow = "neon" if hot else "lamp"
    s = Sprite(f"{C}{'-hot' if hot else ''}", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 4, "deco", lambda f, x, y, z: np.where((f != TOP) & (z < 1.5), 1, 0), -1)
    s.box(A, A, 4, B - A, B - A, 26, "iron", plates, 1, line=False)
    s.box(B, 7, 4, .5, 10, 14, "brass", lit=0, line=False).box(B + .5, 8, 4, .1, 8, 12, "tide", lambda f, x, y, z: np.where(np.hypot(y - 12, z - 10) < 3.6, 1, -2), 0, line=False)  # the way in
    s.box(A, B, 26, B - A, .4, 1.2, "brass", lit=0, line=False).box(B, A, 26, .4, B - A, 1.2, "brass", lit=0, line=False)
    keep(s.box(A, B, 27.6, B - A, .4, 1.4, glow, lit=1, line=False).box(B, A, 27.6, .4, B - A, 1.4, glow, lit=1, line=False))
for i, (kind, ramp) in enumerate(COILS):
    for hot in (False, True):
        for level in range(7):
            s = Sprite(f"{C}-{kind}-{'hot-' if hot else ''}{level}", (3, 3), outline=False)
            s.box(5.5 + i * 9.7, B, 6.5, 8, .3, 19, "iron", lit=-2, line=False).box(B, 38.6 - i * 6, 6.5, .3, 5, 19, "iron", lit=-1, line=False)
            for row in range(6):
                on = row < level
                r, k = ("neon" if hot else ramp) if on else "brass", 1 if on else -2
                core = lambda f, x, y, z, i=i, on=on: np.where((np.abs(x - 9.5 - i * 9.7) < 1.4) if f == LEFT else (np.abs(y - 41.1 + i * 6) < .8), 1, 0) if on else np.zeros(x.shape, int)
                s.box(6.3 + i * 9.7, B + .3, 7.5 + row * 3, 6.4, .2, 2, r, core, k, line=False).box(B + .3, 39.2 - i * 6, 7.5 + row * 3, .2, 3.8, 2, r, core, k, line=False)
            keep(s)
for lit in range(5):  # storeys added while chats are running things: a bright round window each, for up to four of them
    for failed in (0, 1):
        s = Sprite(f"{C}-up-{lit}-{failed}", (3, 3)).box(A, A, 0, B - A, B - A, 14, "iron", plates, 1, line=False)
        for i in range(4):
            on = i < lit
            eye = lambda f, x, y, z, i=i, on=on: np.where(np.hypot((x - 9.5 - i * 9.7) if f == LEFT else (y - 41.1 + i * 6) * 1.5, z - 6.4) < 3.7, 1 if on else -2, -9)
            s.box(5.3 + i * 9.7, B, 2.4, 8.4, .3, 8.4, "brass", lambda f, x, y, z, i=i: np.where(np.hypot(x - 9.5 - i * 9.7, z - 6.6) < 4.3, 0, -3), 0, line=False)
            s.box(6 + i * 9.7, B + .3, 3.2, 7, .1, 6.8, "cyan" if on else "iron", lambda f, x, y, z, i=i, on=on: np.where(np.hypot(x - 9.5 - i * 9.7, z - 6.6) < 3.2, 1 if on else -2, 0 if on else -1), 0, line=False)
            s.box(B, 38.8 - i * 6, 3.2, .3, 4.6, 6.8, "cyan" if on else "iron", lit=1 if on else -2, line=False)
        edge = "neon" if failed else "lamp"
        keep(s.box(A, B, 12, B - A, .4, 1.4, edge, lit=1, line=False).box(B, A, 12, .4, B - A, 1.4, edge, lit=1, line=False))
for turn in (0, 1):  # turbines that turn in their rings, and stacks that glow
    s = Sprite(f"{C}-roof-{turn}", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 2, "brass", lit=-2)
    blades = lambda cx, cy: lambda f, x, y, z: np.where(f != TOP, 0, np.where(np.hypot(x - cx, y - cy) < 1.8, 3, np.where((np.arctan2(y - cy, x - cx) / np.pi * 3 + turn * .5) % 1 < .45, 1, -2)))
    for x, y in ((14, 14), (33, 14), (14, 33), (33, 33)):
        s.tube(x, y, 2, 8.6, 6, "deco", hoops(3, -1), 0).tube(x, y, 8, 7.2, .4, "brass", blades(x, y), 0)
    s.tube(23.6, 23.6, 2, 4.4, 16, "iron", hoops(4, -1), 1).tube(23.6, 23.6, 18, 5, 1.4, "brass", lit=0).tube(23.6, 23.6, 19.4, 3.4, 3, "cyan", lit=0).ball(23.6, 23.6, 23.6, 3.6, "cyan", lit=1)
    keep(s)


# ---------- what's left of the old city ----------

MOSSY = lambda f, x, y, z: -1 * (noise(np.floor(x), np.floor(y), np.floor(z), 7) > .78) - 1 * (noise(np.floor(x / 3), np.floor(y / 3), np.floor(z / 3), 2) > .7)
flutes = lambda f, x, y, z: np.where(f == TOP, 0, np.where(np.floor(x - y) % 3 == 0, -1, 0)) + MOSSY(f, x, y, z)


def column(s, x, y, high, whole=True):
    s.box(x - 3, y - 3, 0, 6, 6, 2, "marble", MOSSY, -1).tube(x, y, 2, 2.3, high, "marble", flutes, 0)
    if whole:
        s.box(x - 3, y - 3, high + 2, 6, 6, 1.8, "marble", MOSSY, 0)
    return s


keep(column(Sprite("atl-column-0"), 8, 8, 21))
keep(column(column(Sprite("atl-column-1"), 6, 6, 13, False), 13, 12, 6, False))
s = Sprite("atl-column-2")  # one that fell, in three drums
for x, y in ((3, 10), (8, 8.6), (13.6, 6.6)):
    s.ball(x, y, 2, 3, "marble", ry=2.2, rz=2.2, tex=MOSSY, lit=0)
keep(s)
s = Sprite("atl-temple", (3, 2)).box(0, 0, 0, 50, 34, 2.4, "marble", MOSSY, -1).box(3, 3, 2.4, 44, 28, 2, "marble", MOSSY, -1).box(12, 8, 4.4, 26, 14, 9, "marble", MOSSY, -2)
for x, high in ((6, 18), (13.6, 18), (21.2, 18), (28.8, 18), (36.4, 9), (44, 13)):
    s.tube(x, 28, 4.4, 1.9, high, "marble", flutes, 0)
for y, high in ((21, 6), (14, 16), (7, 16)):
    s.tube(44, y, 4.4, 1.9, high, "marble", flutes, 0)
s.box(3, 25, 22.4, 29, 6, 2.4, "marble", MOSSY, 0)  # the beam over those that still stand, and what's left of the gable
for k in range(4):
    s.box(3 + 2.6 * k, 26, 24.8 + 2 * k, 26 - 7.4 * k + 2.6 * k, 4.4, 2, "marble", MOSSY, -1, line=False)
keep(s)
s = Sprite("atl-colossus", (2, 2)).box(4, 4, 0, 24, 24, 5, "marble", MOSSY, -1).box(6, 6, 5, 20, 20, 2, "marble", MOSSY, 0)  # a sea king, without the arm he lost
s.tube(16, 16, 7, 7, 17, "marble", flutes, 0, top=5).tube(16, 16, 24, 5.4, 8, "marble", MOSSY, 0, top=6).ball(16, 16, 33, 6.4, "marble", rz=3, tex=MOSSY)
s.ball(16, 16, 39, 4, "marble", rz=4.6, tex=MOSSY).ball(17.4, 17.6, 36, 3, "marble", rz=3.4, lit=-1).tube(16, 16, 41, 4.2, 1.6, "brass", lit=0)
for x, y in ((13.4, 19), (16, 19.6), (18.6, 18.6), (19.6, 16)):
    s.box(x - .5, y - .5, 42.4, 1, 1, 2.4, "brass", lit=1)
s.tube(23.4, 14, 30, 2.2, 3, "marble", lit=0).box(25.4, 12.6, 5, 1.2, 1.2, 48, "brass", lit=0).box(25.4, 8.6, 50, 1.2, 9.2, 1.2, "brass", lit=0)
for y in (8.6, 12.6, 16.6):
    s.box(25.4, y, 51, 1.2, 1.2, 7, "brass", lit=1)
keep(s)


# ---------- wrecks ----------

rust = lambda f, x, y, z: -1 * (noise(np.floor(x / 2), np.floor(y / 2), np.floor(z / 2), 4) > .62) + 1 * (noise(np.floor(x), np.floor(y), np.floor(z), 9) > .9)
hull = [(66, 13), (54, 22), (6, 22), (0, 16), (0, 10), (6, 4), (54, 4)]
s = Sprite("atl-wreck", (4, 2)).prism(hull, 0, 9, "wine", 0, coat(lambda w, a, l, z: (noise(np.floor(a / 2), np.floor(z / 2), w) > .5, "wine", -1), lambda w, a, l, z: (noise(np.floor(a / 3), np.floor(z / 2), w, 5) > .78, "kelp", 1), band("iron", 7.4, 9, 1), lambda w, a, l, z: ((np.hypot((a % 9) - 4.5, z - 4.6) < 1.4), "iron", -1)))
s.prism([(24 + (x - 24) * .92 + 1, 13 + (y - 13) * .8) for x, y in hull], 9, .1, "silt", -1, line=False)
s.box(10, 8, 9, 16, 10, 8, "marble", rust, -2).box(12, 9.5, 17, 9, 7, 5, "marble", rust, -2).tube(32, 13, 9, 3, 11, "wine", rust, 1).tube(32, 13, 20, 3.2, 1.4, "iron", lit=1)
s.box(46, 12.4, 9, 1.2, 1.2, 21, "brass", lit=-1).box(38, 12.6, 22, 17, .9, .9, "brass", lit=-1)
keep(s)
s = Sprite("atl-ribs", (4, 2)).box(2, 14, 0, 58, 3, 2, "wood", rust, 1)  # what worms left of a galleon
for q in range(9):
    x, wide = 5 + q * 6.2, 11 * np.sin(np.pi * (q + 1.4) / 11.4)
    for t in np.radians(np.arange(0, 91, 9)):
        for side in (-1, 1):
            if side == 1 and q in (3, 6) and t > .8:
                continue  # broken off
            s.box(x, 15.4 + side * wide * np.sin(t) - .9, 2 + 13 * (1 - np.cos(t)), 1.7, 1.7, 2.2, "wood", rust, 1, line=False)
s.box(58, 14.4, 2, 1.8, 1.8, 17, "wood", rust, 1).box(20, 14, 2, 2, 2, 20, "wood", rust, 1)
keep(s)


# ---------- vents, rocks, and what grows ----------

lumps = lambda f, x, y, z: -1 * (noise(np.floor(x / 2), np.floor(y / 2), np.floor(z / 2), 8) > .6) + 1 * (noise(np.floor(x), np.floor(y), np.floor(z), 3) > .88)
for n, chimneys in enumerate((((6, 6, 15, 3), (12, 10, 9, 2.6), (6, 13, 6, 2.2)), ((8, 7, 20, 3.4), (13, 13, 7, 2.6)))):
    s = Sprite(f"atl-vent-{n}").ball(9, 9, 0, 9, "iron", rz=4, tex=lumps, lit=0)
    for x, y, h, r in chimneys:
        s.tube(x, y, 0, r, h, "iron", lumps, 1, top=r * .66).tube(x, y, h, r * .66, .8, "neon", lit=0).dot(x + .4, y + .4, h + 1.4, "lamp", 4).dot(x - .3, y + r, h - 2, "neon", 3).dot(x + .8, y + r, h - 4, "neon", 2)
    keep(s)
for n, balls in enumerate((((7, 7, 6, 6), (12, 11, 4, 3.4)), ((6, 9, 5, 4), (11, 6, 5, 8), (12, 12, 3, 2.6)), ((8, 8, 7.6, 4),))):
    s = Sprite(f"atl-rock-{n}")
    for x, y, r, h in balls:
        s.ball(x, y, 0, r, "iron", rz=h, tex=lumps, lit=1)
    keep(s)


class Drawn:
    """A picture drawn dot by dot, for what's too thin or too soft to be a solid. `draw(put, roll)` puts dots, counted from its foot in the middle, up being more."""
    foot = (1, 1)

    def __init__(self, name, fn, w=60, h=90, lined=True, low=8):
        self.name, self.fn, self.w, self.h, self.lined, self.low = name, fn, w, h, lined, low

    def draw(self):
        im, X, Y = Image.new("RGBA", (self.w, self.h)), self.w // 2, self.h - self.low
        rng = np.random.RandomState(sum(ord(c) * (k + 3) for k, c in enumerate(self.name)))

        def put(x, y, ramp, step):
            x, y = X + int(round(x)), Y - int(round(y))
            if 1 <= x < self.w - 1 and 1 <= y < self.h - 1:
                im.putpixel((x, y), (*PAL[ramp][max(0, min(5, int(step)))], 255))
        self.fn(put, rng.rand)
        if self.lined:
            d = np.array(im)
            full = d[..., 3] > 0
            near = np.zeros_like(full)
            near[1:] |= full[:-1]
            near[:-1] |= full[1:]
            near[:, 1:] |= full[:, :-1]
            near[:, :-1] |= full[:, 1:]
            d[near & ~full] = (*[int(INK[i:i + 2], 16) for i in (1, 3, 5)], 255)
            im = Image.fromarray(d)
        l, t, r, b = im.getbbox()
        return im.crop((l, t, r, b)), (X - l, Y - t - 8)  # like a sprite in the middle of its tile, which is 8 lower than its corner


def kelp(high, stems, ramp="kelp"):
    """Ribbons that wave up from the floor and taper to a point, lit along their left edge, the tips more than the feet."""
    def fn(put, roll):
        order = sorted(range(stems), key=lambda q: -abs(q - (stems - 1) / 2))
        for m, q in enumerate(order):
            x0, tall, p, way, bend = (q - (stems - 1) / 2) * 3.6 + roll() * 2, high * (.5 + roll() * .5), roll() * 6, 1.6 + roll() * 2.2, (roll() - .5) * high * .22
            foot = -m * .5
            for n in range(int(tall)):
                t = n / tall
                x, wide = x0 + np.sin(p + n * .13) * way * (t ** .6) + bend * t * t, 1 if t > .86 or t < .06 else 2 if t > .6 or stems > 5 else 3
                for w in range(wide):
                    put(x + w, foot + n, ramp, (1.1 + 2.6 * t if w == 0 else .7 + 1.7 * t) + (m % 3 == 2) * .5)
    return fn


for n, (high, stems) in enumerate(((18, 4), (32, 5), (48, 6), (66, 7))):
    keep(Drawn(f"atl-kelp-{n}", kelp(high, stems), lined=False))


def branches(ramp, size, many):
    def fn(put, roll):
        def grow(x, y, a, long, thick):
            for n in range(int(long)):
                for w in range(thick):
                    put(x + w, y, ramp, 2 + (y > size * .5) + (w == 0) + (long < 4))
                x, y = x + np.cos(a), y + np.sin(a)
            if long > 2.6:
                for da in (-.55, .5):
                    grow(x, y, a + da * (.7 + roll() * .6), long * .72, max(1, thick - 1))
            else:
                put(x, y, ramp, 5)
        for q in range(many):
            grow((q - (many - 1) / 2) * 5, 0, 1.57 + (q - (many - 1) / 2) * .3 + (roll() - .5) * .3, size * (.36 + roll() * .1), 2)
    return fn


def fan_coral(ramp, r):
    def fn(put, roll):
        for y in range(r + 1):
            for x in range(-r, r + 1):
                d, a = np.hypot(x, y), np.arctan2(y, x)
                if d < r * (.86 + .14 * np.sin(a * 9)) and (np.floor(a * 7) % 2 == 0 or np.floor(d) % 3 == 0):
                    put(x, y + 2, ramp, 1 + 3 * d / r)
        for y in range(4):
            put(0, y, ramp, 1), put(1, y, ramp, 1)
    return fn


def brain(ramp, r):
    def fn(put, roll):
        for y in range(r):
            for x in range(-r - 2, r + 3):
                if (x / (r + 2)) ** 2 + (y / r) ** 2 < 1:
                    put(x, y, ramp, 2 + (x < 0) + (y > r * .5) - (int(x + np.sin(y) * 1.6) % 3 == 0))
    return fn


keep(Drawn("atl-coral-0", branches("coral", 17, 2))), keep(Drawn("atl-coral-1", fan_coral("violet", 10))), keep(Drawn("atl-coral-2", brain("coral", 6)))
keep(Drawn("atl-coral-3", branches("tide", 14, 3))), keep(Drawn("atl-coral-4", fan_coral("coral", 8)))


def weeds(put, roll):  # an anemone, its arms in more light than its foot
    for q in range(11):
        a, long = .5 + q * .22, 5 + roll() * 3
        for n in range(int(long)):
            put(np.cos(a) * n * .9, np.sin(a) * n, "tide", 2 + n * .5)
        put(np.cos(a) * long * .9, np.sin(a) * long, "neon", 5)


keep(Drawn("atl-weed", weeds))
keep(Sprite("atl-lamp").box(6.6, 6.6, 0, 2.8, 2.8, 2, "iron", lit=0).box(7.4, 7.4, 2, 1.2, 1.2, 9, "iron", lit=1).ball(8, 8, 12.6, 2.3, "lamp", lit=1).box(7, 7, 14.6, 2, 2, 1, "brass", lit=1))
s = Sprite("atl-planter").tube(8, 8, 0, 5, 4, "marble", lit=-1).tube(8, 8, 4, 5.6, 1.2, "brass", lit=-1)  # a basin with something that grows in it
for x, y, z, r in ((6.4, 8, 8, 2.8), (9.6, 9, 7.6, 2.4), (8.4, 6.4, 9.4, 2.4)):
    s.ball(x, y, z, r, "kelp", lit=1)
keep(s.dot(7, 9, 11, "coral", 4).dot(9.6, 10, 10, "coral", 4).dot(8, 7, 12, "coral", 5))
s = Sprite("atl-statue").box(4.4, 4.4, 0, 7.2, 7.2, 4, "deco", lit=-1).box(5.2, 5.2, 4, 5.6, 5.6, 1.4, "brass", lit=-1)  # somebody of bronze who holds up a lamp
keep(s.tube(8, 8, 5.4, 2, 8, "brass", lit=-1, top=1.3).ball(8, 8, 15, 1.7, "brass", lit=0).box(9, 6.4, 11, 1, 1, 7, "brass", lit=0).ball(9.6, 7, 19.4, 1.8, "lamp", lit=1))


# ---------- what swims ----------

def shoal(way, beat):
    """Small fish close together, all facing one way, their tails by turns."""
    def fn(put, roll):
        for q in range(22):
            a, d = q * 2.4, np.sqrt(q + .5) * 4.4
            x, y, pale = np.cos(a) * d + roll() * 2, 14 + np.sin(a) * d * .52 + roll() * 2, 3 + (roll() > .5) + (roll() > .8)
            put(x, y, "silt", pale), put(x + way, y, "silt", pale), put(x - way, y, "silt", pale - 1), put(x - 2 * way, y + (1 if (q + beat) % 2 else -1), "silt", pale - 1)
    return fn


for way in (0, 1):
    for beat in (0, 1):
        keep(Drawn(f"atl-shoal-{way}-{beat}", shoal(1 if way else -1, beat), lined=False))


def jelly(ramp, r, beat):
    def fn(put, roll):
        wide = r - beat
        for y in range(r + beat):
            for x in range(-wide, wide + 1):
                if (x / (wide + .5)) ** 2 + (y / (r + beat)) ** 2 <= 1 and not (y < 2 and x % 3 == 0):
                    put(x, y + 20, ramp, 5 if y > r * .6 and x < 0 else 4 if x < 0 or y < 2 else 3)
        for x in range(-wide + 1, wide, 2):
            for n in range(6 + int(roll() * 11)):
                put(x + np.sin(n * .6 + x + beat * 1.5) * 1.1, 19 - n, ramp, 3 if n < 5 else 2 if n < 9 else 1)
    return fn


for n, (ramp, r) in enumerate((("cyan", 6), ("violet", 5), ("coral", 4))):
    for beat in (0, 1):
        keep(Drawn(f"atl-jelly-{n}-{beat}", jelly(ramp, r, beat), lined=False))


# ---------- what a city stands on, close by ----------

# Every building has a stage of its own, high over the sea floor. The middle of a plot is 24, 24, and its floor is at 0.
DEEP = 78


class Stage(Sprite):
    def slab(self, points, z, h, ramp, lit=0, skin=None, tex=engine.plain, smooth=False):
        """An upright solid whose top is painted as well."""
        self.prism(points, z, h, ramp, lit, skin, smooth)
        kind, g, name, _, *rest = self.parts[-1]
        self.parts[-1] = (kind, g, name, tex, *rest)
        return self


chess = lambda size, k=-1: lambda f, x, y, z: k * ((np.floor(x / size) + np.floor(y / size)) % 2) - 1 * ((np.floor(x) % size == 0) | (np.floor(y) % size == 0))
sunburst = lambda f, x, y, z: -1 * ((np.floor((np.arctan2(y - 24, x - 24) / np.pi + 1) * 16) + np.floor(np.hypot(x - 24, y - 24) / 11)) % 2) - 1 * (np.hypot(x - 24, y - 24) % 11 < 1)
arches = lambda every, wide, z0, z1, light="lamp", some=.25: lambda wall, a, length, z: ((np.abs((a - length / 2 + 40 * every) % every - every / 2) < wide / 2 - np.maximum(0, z - z1 + 2)) & (z > z0) & (z < z1), light, np.where(noise(np.floor((a - length / 2 + 40 * every) / every), wall, 5) > some, 1, -1))


def leg(s, x, y, r, z0, z1, ramp="iron", lit=0):
    s.tube(x, y, z0, r, z1 - z0, ramp, hoops(9, -1), lit)
    for z in (z0 + 7, (z0 + z1) / 2, z1 - 5):
        s.tube(x, y, z, r + 1, 2.4, "brass", lit=-1)
    return s


for n, (deck, smooth) in enumerate(((lambda r: square(r, r * .4), False), (lambda r: ring(64, r + 2), True))):
    s = Stage(f"atl-stage-{n}", (3, 3))
    s.prism(square(41, 12), -DEEP, 4, "marble", -3, coat(band("marble", 3, 4, 0))).prism(square(35, 10), 4 - DEEP, 4, "marble", -3, coat(wash("tide", 9, -1)))  # it's built on the old city's steps
    for x, y in ((24, -2), (-2, 24), (50, 24), (24, 50)):
        leg(s, x, y, 3.2, 8 - DEEP, -22)
    s.prism(ring(24, 11), 8 - DEEP, DEEP - 34, "iron", 0, coat(wash("tide", 26, 0), arches(6, 2, 10, 40, "lamp", .4), band("brass", 38, 41, 0), band("iron", 14, 15, 1), band("iron", 24, 25, 1), band("iron", 34, 35, 1)), smooth=True)  # the shaft of the lift
    s.prism(deck(24), -26, 6, "iron", -1, coat(band("brass", 4.6, 6, -1)), smooth).prism(deck(31), -20, 6, "iron", 0, coat(wash("tide", 4, -1), band("brass", 4.6, 6, 0)), smooth)
    s.slab(deck(39), -14, 14, "deco", -1, coat(wash("tide", 5, 0), arches(7, 3.6, 3, 9.6), band("brass", 11.2, 12.4, 1), band("deco", 12.4, 14, 1)), sunburst if smooth else chess(8), smooth)
    s.slab(deck(36.4), 0, .5, "brass", -1, None, engine.plain, smooth).slab(deck(35), .5, .1, "deco", -2, None, sunburst if smooth else chess(8), smooth)
    keep(s)
s = Stage("atl-stage-2", (3, 3))  # a small round one on a single stem, for the low buildings
s.prism(ring(32, 17, cx=21, cy=21), -DEEP, 5, "marble", -3, smooth=True).prism(ring(32, 9, cx=21, cy=21), 5 - DEEP, DEEP - 24, "iron", 0, coat(wash("tide", 24, 0), arches(5, 1.8, 12, 46, "tide", .3), band("brass", 45, 48, 0), band("iron", 20, 21, 1), band("iron", 32, 33, 1)), smooth=True)
for r, z in ((13, -24), (20, -19), (27, -14)):
    s.prism(ring(48, r, cx=21, cy=21), z, 5.4, "iron", 0 if r > 20 else -1, coat(band("brass", 4, 5.4, 0)), smooth=True)
s.slab(ring(64, 34, cx=21, cy=21), -9, 9, "deco", -1, coat(wash("tide", 4, 0), arches(6, 2.6, 2, 6.4), band("brass", 7.4, 9, 1)), sunburst, True).slab(ring(64, 31.6, cx=21, cy=21), 0, .3, "deco", -2, None, sunburst, True)
keep(s)
s = Stage("atl-pier").prism(square(8, 2, 0, 0), -DEEP, 4, "marble", -3)  # what holds a tunnel up
leg(s, 0, 0, 2.6, 4 - DEEP, -9)
keep(s.prism(square(4.4, 1, 0, 0), -10, 3, "iron", 0).prism(square(7.4, 2, 0, 0), -7, 3, "brass", -1))
disc = lambda c, r, k: lambda f, x, y, z: np.where(np.hypot((x if f == LEFT else y) - c, z - k) < r, np.where((np.abs((x if f == LEFT else y) - c) < .6) | (np.abs(z - k) < .6), 0, 2), -9)
s = Sprite("atl-lock").tube(0, 0, 0, 9.6, 2, "brass", lit=-1).prism(ring(8, 8.8, 22.5, 0, 0), 2, 11, "iron", 1, coat(wash("tide", 4, 0), lambda wall, a, length, z: (np.hypot(a - length / 2, z - 5.4) < 3, "brass", 0), lambda wall, a, length, z: (np.hypot(a - length / 2, z - 5.4) < 2.2, "lamp", 1), band("brass", 9.6, 11, 1)))  # the airlock at a tunnel's end
keep(s.ball(0, 0, 13, 8, "verdi", rz=6, lit=0, tex=lambda f, x, y, z: -1 * (np.floor(np.arctan2(y, x) * 3) % 3 == 0)).tube(0, 0, 18.4, 2, 1.6, "brass", lit=0).ball(0, 0, 21, 1.5, "neon", lit=1))
for n in (0, 1):  # someone in a diving suit, with a lamp on the helmet
    s = Sprite(f"atl-diver-{n}").box(-1.8, -1.4 + n * 1.2, 0, 1.7, 2.2, 1.4, "brass", lit=-1).box(.3, -.2 - n * 1.2, 0, 1.7, 2.2, 1.4, "brass", lit=-1)
    s.box(-1.6, -1, 1.4, 3.4, 2.2, 6.4, "silt", lit=1).box(-1.4, -3.4, 3, 3, 2.4, 5, "iron", lit=1)
    keep(s.ball(.1, .1, 10, 2.9, "brass", lit=0).dot(-.6, 2.6, 10.4, "tide", 4).dot(.6, 2.6, 10.4, "tide", 5).dot(.4, 2.4, 11.6, "lamp", 4).dot(1.6, 1.8, 12.4, "lamp", 5))

# The city's own railway: legs for its tube, and the station it calls at, whose platform is 29 high.
s = Stage("atl-metro-pier").prism(square(9, 2, 8, 8), -DEEP, 4, "marble", -3)
leg(s, 8, 8, 3, 4 - DEEP, 14)
keep(s.prism(square(5.4, 1, 8, 8), 13, 4, "iron", 0).prism(square(9.6, 2, 8, 8), 17, 4, "brass", -1).box(6.6, -2.4, 21, 2.8, 2.6, 7, "brass", lit=-1).box(6.6, 16, 21, 2.8, 2.6, 7, "brass", lit=-1))
s = Stage("atl-metro-station", (5, 2))
for x in (10, 52):
    s.prism(square(9, 2, x, 12), -DEEP, 4, "marble", -3)
    leg(s, x, 12, 3.4, 4 - DEEP, 18)
s.box(4, 6, 17, 56, 12, 4, "iron", hoops(2), 0).box(0, 1, 21, 66, 21, 7, "deco", lambda f, x, y, z: np.where((f != TOP) & (np.floor(x if f == LEFT else y) % 7 < 3) & (z > 22.4) & (z < 26), -3, 0), -1).box(0, 1, 28, 66, 21, 1, "deco", chess(6), -1).box(0, 21.6, 26.6, 66, .6, 1.6, "brass", lit=1, line=False)
s.prism(ring(24, 9.4, cx=76, cy=11), -DEEP, 100, "iron", 0, coat(wash("tide", 30, 0), arches(6, 2.4, 10, 94, "lamp", .35), *[band("brass", z, z + 1.4, 0) for z in (20, 40, 60, 80, 97)]), smooth=True)  # the lift, which people come up in
s.prism(ring(24, 11, cx=76, cy=11), 22, 3, "brass", -1, smooth=True).prism(ring(24, 9.4, cx=76, cy=11), 25, 20, "deco", 0, coat(wash("lamp", 6, 0), arches(5.6, 3.4, 3, 15), band("brass", 17, 20, 1)), smooth=True).ball(76, 11, 45, 9, "verdi", rz=8).tube(76, 11, 52.6, 2, 2, "brass", lit=0).ball(76, 11, 56, 2, "lamp", lit=1)
for x in (3, 32, 60):  # ribs that carry the sign
    s.box(x, 19.6, 29, 1.6, 1.6, 26, "iron", lit=1).box(x, 12, 55, 1.6, 9.2, 1.4, "brass", lit=0).box(x, 6, 53.4, 1.6, 6.4, 1.4, "brass", lit=0)
s.box(12, 20.2, 52, 42, .8, 13, "iron", lit=0, line=False)
big(s, "METRO", 14, 21.4, 53.4, "cyan")
keep(s)
