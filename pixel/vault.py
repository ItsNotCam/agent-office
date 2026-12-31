"""A vault close by, seen from above without its ceiling: steel walls a tile at a time, floors, doors, the great sliding door, signs, and who lives there. All of it is drawn here dot by dot on the 2:1
grid, so that it joins up without a seam, but for the furniture, which vaultcut.py has cut out of drawn sheets.

A room is lit in four ways, one for each state of its chat, and every piece is there in all four: `on` lit, `red` amber, `calm` soft and greenish, `off` dark.
"""
import os

import numpy as np
from PIL import Image

from tiles import keep
from vaultcut import RAMPS, lined

HERE = os.path.dirname(os.path.abspath(__file__))
LOOKS = ("on", "red", "calm", "off")
HIGH, LOW, DEEP, THICK = 28, 7, 9, 6  # how high a back wall is and a front one, how far that goes down, and how thick both are, in sixteenths of a tile
# What each light leaves of red, green and blue. What glows by itself isn't touched, as it's drawn in the colours of its state.
LIGHT = {"on": (1, 1, 1), "red": (1, .84, .55), "calm": (.62, .74, .68), "off": (.30, .35, .44), "hall": (.80, .84, .82)}
LAMP = {"on": ("cream", 2), "red": ("amber", 2), "calm": ("green", 1), "off": ("steel", 1), "hall": ("cream", 2)}
GLOWS = [RAMPS[k][n] for k, n in (("green", 2), ("green", 3), ("amber", 2), ("amber", 3), ("cream", 2), ("violet", 1), ("violet", 2))]


def lit(im, look, glows=True):
    """The picture in one of the four lights."""
    px = np.asarray(im.convert("RGBA")).copy()
    rgb = px[..., :3].astype(float)
    new = np.clip(rgb * LIGHT[look], 0, 255)
    if glows and look != "off":
        for g in GLOWS:
            new = np.where((px[..., :3] == g).all(-1)[..., None], rgb, new)
    px[..., :3] = np.round(new)
    return Image.fromarray(px)


class Flat:
    """A sprite that's a picture already. `at` is the dot in it that stands on its spot."""

    def __init__(self, name, im, at, foot=(1, 1)):
        self.name, self.im, self.at, self.foot = name, im, at, foot

    def draw(self):
        l, t, r, b = self.im.getbbox()
        return self.im.crop((l, t, r, b)), (self.at[0] - l, self.at[1] - t)


class Solid:
    """Boxes of steel on the grid, in sixteenths of a tile and dots up, with a skin of flat colours on each face. The farther box is hidden by the nearer one."""

    def __init__(self, wide=48, up=80, down=64):
        self.W, self.up = wide, up
        self.sx, self.sy = np.meshgrid(np.arange(-wide, wide) + .5, np.arange(-up, down) + .5)
        self.near, self.rgb, self.cut = np.full(self.sx.shape, -1e9), np.zeros((*self.sx.shape, 4), np.uint8), np.zeros(self.sx.shape, bool)

    def box(self, x0, y0, z0, x1, y1, z1, skin):
        sx, sy = self.sx, self.sy
        ends = np.stack([z1 + sy, y1 + sx / 2, x1 - sx / 2])
        h, f = ends.min(0), ends.argmin(0)  # 0 its top, 1 the side towards the lower left, 2 the side towards the lower right
        hit = (h > np.maximum(np.maximum(x0 - sx / 2, y0 + sx / 2), z0 + sy) + 1e-6) & (h > self.near)
        x, y, z = (np.floor(v).astype(int) for v in (h + sx / 2, h - sx / 2, h - sy))
        for k in range(3):
            m = hit & (f == k)
            if m.any():
                self.rgb[m] = [(*RAMPS[r][n], 255) for r, n in skin(k, x[m], y[m], z[m])]
        self.near[hit], self.cut[hit] = h[hit], f[hit] == 0
        return self

    def image(self, look="on"):
        """All of it in one of the lights. The pale edge on top is the same in all of them, or the plan of the vault would fall apart where a room is dark."""
        im = np.asarray(lit(Image.fromarray(self.rgb), look)).copy()
        im[self.cut] = np.asarray(lit(Image.fromarray(self.rgb), "hall", False))[self.cut]
        return Image.fromarray(im), (self.W, self.up)


def dice(*v):
    h = 2166136261
    for a in v:
        for c in str(a) + " ":
            h = ((h ^ ord(c)) * 16777619) & 0xffffffff
    h ^= h >> 13
    return (h * 0x5bd1e995 & 0xffffffff) / 2 ** 32


# ---------- walls ----------

PLAIN = ("plain", "plain2", "lamp", "vent", "pipes", "screen", "box", "torn", "rust")


def panel(kind, look, a, z, lean):
    """The colour of a wall `a` dots along its tile and `z` up. `lean` is one step darker for the wall that faces away from the light."""
    s = lambda n: ("steel", max(0, n - lean))
    lamp = LAMP[look]
    if z < 3:
        return s(0 if z < 1 else 1)  # what's scuffed by boots
    if z >= HIGH - 1:
        return s(5)
    base = s(3 if z > 11 else 2)
    if z in (10, 11):
        return s(4 if z == 11 else 1)  # the rail along the wall
    if a == 0:
        return s(1)  # where two plates meet
    if a == 1 and z > 11:
        base = s(4)
    if z == HIGH - 2 or (z == 3):
        base = s(2)
    if (a, z) in ((3, HIGH - 5), (13, HIGH - 5), (3, 14), (13, 14)) and kind in ("plain", "plain2", "rust"):
        return s(1)
    if kind == "plain2":
        if 4 <= a <= 11 and 13 <= z <= 21:
            return s(2 if a in (4, 11) or z in (13, 21) else 4)
    elif kind == "lamp":
        if 3 <= a <= 13 and 17 <= z <= 21:
            return ("steel", 0) if a in (3, 13) or z in (17, 21) else lamp if look == "off" or z != 18 else (lamp[0], max(0, lamp[1] - 1))
        if look != "off" and 4 <= a <= 12 and 13 <= z <= 16:
            return s(4 if z > 14 else 3)
    elif kind == "vent":
        if 3 <= a <= 13 and 13 <= z <= 23:
            return s(5) if z == 23 else s(1) if a in (3, 13) or z == 13 else ("steel", 0) if z % 2 else s(3)
    elif kind == "pipes":
        for c, ramp in ((4, "rust"), (9, "steel")):
            if c <= a <= c + 2 and z > 2:
                n = 3 if a == c else 2 if a == c + 1 else 0
                return ("steel", 5 if a == c else 3) if z in (8, 9, 20, 21) and a != c + 2 else (ramp, n) if ramp == "rust" else s(n + 2)
    elif kind == "screen":
        if 3 <= a <= 13 and 13 <= z <= 23:
            if a in (3, 13) or z in (13, 23):
                return ("steel", 0)
            if look == "off":
                return ("green", 0)
            line = z % 2 == 0 and a > 4 and a < 6 + (z * 7) % 7
            return ("green", 3 if line else 1)
        if z in (6, 7) and a in (5, 8, 11):
            return ("red", 2) if a == 5 else ("must", 2)
    elif kind == "box":
        if 4 <= a <= 11 and 12 <= z <= 21:
            return s(5) if z == 21 else s(1) if a in (4, 11) or z == 12 else ("must", 2) if z in (14, 15) and a < 9 else s(4)
        if a in (7, 8) and z in (23, 24, 25):
            return ("red", 3 if z == 24 and look != "off" else 1 if look == "off" else 2)
        if a == 7 and 3 < z < 10:
            return ("steel", 0)
    elif kind == "torn":
        if 3 <= a <= 12 and 13 <= z <= 23 - (a > 9) * 2:
            if a in (3, 12) or z == 13:
                return s(4)
            return ("rust", 3) if (a, z) in ((5, 22), (5, 21), (6, 20), (6, 19), (7, 18), (7, 17), (7, 16)) else ("must", 2) if (a, z) in ((9, 20), (9, 19), (8, 19), (8, 18), (9, 17)) else ("steel", 0)
    elif kind == "rust":
        long = {4: 9, 5: 14, 6: 11, 7: 5, 11: 6, 12: 8}.get(a, 0)
        if long and z > HIGH - 3 - long:
            return ("rust", 1 if z < HIGH - 3 - long * .6 else 2)
    return base


def door(look, a, z, lean):
    """A slab of heavy steel with worn stripes and a lamp over it, in the light of the room behind."""
    s = lambda n: ("steel", max(0, n - lean))
    if a in (0, 15):
        return s(5 if z > 1 and a == 0 else 1)
    if z >= HIGH - 3:
        return ("must", 1) if z == HIGH - 3 else ("must", 0 if dice("door", a, z) < .2 else 2)
    if z >= HIGH - 6:  # the lamp
        return ("steel", 0) if a < 5 or a > 10 or z == HIGH - 6 else {"on": ("cream", 2), "red": ("amber", 2), "calm": ("green", 2), "off": ("steel", 1)}[look]
    if a in (1, 14) or z < 1:
        return ("steel", 0)
    if 8 <= z <= 13:
        if z in (8, 13):
            return ("steel", 0)
        return ("wood", 0) if (a + z) % 7 < 3 else ("must", 1 if a > 10 and z < 11 else 2)  # stripes, worn at one corner
    if a in (7, 8):
        return ("steel", 0) if a == 7 else s(4)
    if z in (17, 18) and a in (4, 5, 10, 11):
        return ("steel", 0)
    return ("wood", 2 if a in (2, 9) else 1)  # rusty all over


def top(x, y, along, name=""):
    """The pale edge where a wall is cut."""
    v, c = (y, x) if along == "x" else (x, y)  # across it, and along it
    v = v % 16
    if v == 15:
        return ("steel", 6)
    if v == 16 - THICK:
        return ("steel", 3)
    return ("steel", 4 if dice("chip", name, c // 3, v // 2) < .13 else 5)


def wall(kind, look, along, light=None):
    """One tile of a back wall, in the light of its own room or of another. `along` is the way it runs: x down to the right, y down to the left. It stands behind the tile's edge."""
    t, s = THICK, Solid()
    face, lean = (1, 0) if along == "x" else (2, 1)

    def skin(f, x, y, z):
        for a, b, c in zip(x, y, z):
            if f == 0:
                if kind == "door":
                    yield ("must", 0 if dice("top", (a if along == "x" else b) // 2, (b if along == "x" else a) // 2) < .2 else 3 if (b if along == "x" else a) == -1 else 2)
                else:
                    yield top(a, b, along, kind)
            elif f == face:
                at = min(15, max(0, a if along == "x" else 15 - b))
                yield door(look, at, c, lean) if kind == "door" else panel(kind, look, at, c, lean)
            else:
                yield ("steel", 2 - lean if c < HIGH - 1 else 4)
    s.box(*((0, -t, 0, 16, 0, HIGH) if along == "x" else (-t, 0, 0, 0, 16, HIGH)), skin)
    return s.image(light or look)


def post(tall, low=0):
    """What fills the corner where walls meet."""
    t = THICK

    def skin(f, x, y, z):
        for a, b, c in zip(x, y, z):
            yield top(a, b, "x", "post") if f == 0 else ("steel", 5 if c == tall - 1 and f == 1 else (2 if f == 1 else 1) if c > low + 2 else 1)
    return Solid().box(-t, -t, low, 0, 0, tall, skin).image()


def kerb(kind, along, foot=False):
    """One tile of a front wall, low, so that you see in. It stands before the tile's edge. Its `foot` goes down into the rock, and is a picture of its own, as it lies under any floor nearby."""
    t = THICK
    outer = 1 if along == "x" else 2

    def skin(f, x, y, z):
        for a, b, c in zip(x, y, z):
            at = a if along == "x" else 15 - b
            if f == 0:
                yield top(a, b + 16 - t, along, kind) if along == "x" else top(a + 16 - t, b, along, kind)
            elif f == outer:
                lean = 0 if along == "x" else 1
                n = 4 if c == LOW - 1 else 1 if at == 0 else 0 if c <= -DEEP + 1 else 3 if c > -2 else 2
                if kind == "rust" and at in (5, 6, 7, 11) and c > LOW - 5 - at % 4 * 2 and c < LOW - 1:
                    yield ("rust", 1 + (at == 6))
                elif kind == "hatch" and 3 <= at <= 12 and -6 <= c <= 2:
                    yield ("steel", 0) if at in (3, 12) or c in (-6, 2) or c % 2 == 0 else ("steel", 2)
                else:
                    yield ("steel", max(0, n - lean))
            else:
                yield ("steel", 1)
    s = Solid()
    lo, hi = (-DEEP, 0) if foot else (0, LOW)
    return (s.box(0, 0, lo, 16, t, hi, skin) if along == "x" else s.box(0, 0, lo, t, 16, hi, skin)).image()


def kerbpost(foot=False):
    t = THICK

    def skin(f, x, y, z):
        for a, b, c in zip(x, y, z):
            yield ("steel", 5) if f == 0 else ("steel", (4 if c == LOW - 1 else 2 if c > -DEEP + 1 else 0) - (f == 2 and c < LOW - 1 and c > -DEEP + 1))
    return Solid().box(0, 0, -DEEP if foot else 0, t, t, 0 if foot else LOW, skin).image()


# ---------- floors ----------

def floor(ramp, kind, dim=1):
    """A tile of 32 by 16. `ramp` is its four colours, dark to light, and `dim` how much light falls here: less towards the walls in front."""
    ramp = [tuple(min(255, round(v * dim)) for v in c) for c in ramp]
    im = Image.new("RGBA", (32, 16))
    for j in range(16):
        for i in range(32):
            u, v = i - 16 + .5, j + .5
            x, y = v + u / 2, v - u / 2
            if not (0 < x < 16 and 0 < y < 16):
                continue
            a, b = int(x), int(y)
            c = ramp[2]
            if a == 0 or b == 0:
                c = ramp[1]  # the gap to the next one
            elif a == 1 or b == 1:
                c = ramp[3]
            if kind == "dark" and min(a, b) > 0:
                c = ramp[1] if min(a, b) > 1 else ramp[2]
            if kind == "crack" and ((a - b == 3 and 3 < a < 11) or (a in (7, 8, 9) and b == 13 - a) or (a + b == 19 and a > 9)):
                c = ramp[0]
            if kind == "gone" and 2 <= a <= 13 and 2 <= b <= 13:  # a plate is missing, and you see the pipe under it
                c = RAMPS["ink"][0] if min(a, b) < 5 else RAMPS["steel"][0]
                if b in (9, 10):
                    c = RAMPS["rust"][3 if b == 9 else 1]
                if a == 13 or b == 13:
                    c = ramp[3]
            if kind == "stain" and (a - 8) ** 2 + (b - 7) ** 2 * 1.3 < 26 + 14 * dice("stain", a // 3, b // 3):
                c = tuple(int(p * .62 + q * .38) for p, q in zip(ramp[1], RAMPS["rust"][0]))
            if kind == "chip" and a + b > 24:
                c = RAMPS["steel"][1] if a + b > 25 else ramp[0]
            im.putpixel((i, j), (*c, 255))
    return im


def grate(kind):
    """The floor of a corridor: plates at its sides, and grating down the middle."""
    g = RAMPS["steel"]
    im = Image.new("RGBA", (32, 16))
    for j in range(16):
        for i in range(32):
            u, v = i - 16 + .5, j + .5
            x, y = v + u / 2, v - u / 2
            if not (0 < x < 16 and 0 < y < 16):
                continue
            a, b = int(x), int(y)
            if kind.startswith("grate"):
                c = g[3] if min(a, b) == 0 else g[2] if max(a, b) == 15 else RAMPS["ink"][0] if a % 4 > 1 and b % 4 > 1 else g[2]
                if kind == "grate2" and 6 < a < 14 and b < 9:
                    c = RAMPS["rust"][1] if c == g[2] else c
            else:
                c = g[0] if a == 0 or b == 0 else g[3] if a == 1 or b == 1 else g[2]
                if kind == "plate2" and 4 < a < 12 and 5 < b < 11 and dice("oil", a // 2, b // 2) < .8:
                    c = g[1]
                if kind == "plate3" and (a - b == 2 and 4 < a < 13 or a == 9 and b > 9):
                    c = g[0]
                if kind.startswith("line") and (b if kind == "linex" else a) in (12, 13) and dice("paint", kind, a // 3, b // 3) > .3:
                    c = RAMPS["must"][1]
            im.putpixel((i, j), (*c, 255))
    return im


CARPET = {  # the colours of each kind of room's floor
    "bunk": [(27, 28, 38), (41, 43, 58), (56, 59, 78), (69, 73, 94)],
    "core": [(16, 26, 38), (26, 42, 58), (36, 58, 78), (50, 80, 104)],
    "hall": [(62, 41, 18), (98, 66, 28), (132, 92, 40), (152, 110, 52)],
    "clinic": [(84, 90, 86), (116, 124, 118), (146, 154, 146), (166, 174, 164)],
    "shop": [(24, 18, 15), (38, 29, 24), (53, 41, 34), (68, 54, 45)],
    "radio": [(16, 18, 40), (25, 29, 62), (35, 41, 86), (47, 55, 106)],
    "green": [(36, 21, 16), (58, 35, 26), (80, 49, 36), (98, 63, 46)],
    "water": [(14, 22, 28), (24, 35, 43), (35, 50, 60), (68, 90, 102)],
    "school": [(84, 64, 40), (120, 94, 60), (152, 122, 80), (172, 142, 98)],
}

# ---------- signs ----------

def sign(look):
    """What hangs over a room's back wall and says by its shape how its chat is: a long white bar is at work, an amber board with a mark on it waits for you, a green one with a tick is done, and a small dark one is asleep."""
    art = {
        "on": ["k" * 28, "k" + "w" * 26 + "k", "k" + "w" * 26 + "k", "k" + "w" * 26 + "k", "k" + "v" * 26 + "k", "k" * 28],
        "red": ["kkkkkkkkkkkk", "kaaaakkaaaak", "kaaaakkaaaak", "kaaaakkaaaak", "kaaaakkaaaak", "kaaaakkaaaak", "kaaaaaaaaaak", "kaaaakkaaaak", "kaaaakkaaaak", "kkkkkkkkkkkk"],
        "calm": ["kkkkkkkkkkkk", "kggggggggGgk", "kgggggggGGgk", "kggGgggGGggk", "kggGGgGGgggk", "kgggGGGggggk", "kggggGgggggk", "kkkkkkkkkkkk"],
        "off": ["kkkkkkkk", "kddddddk", "kddDDddk", "kddddddk", "kkkkkkkk"],
    }[look]
    ink = {"k": RAMPS["ink"][0], "w": RAMPS["cream"][2], "v": RAMPS["cream"][1], "a": RAMPS["amber"][2], "g": RAMPS["green"][1], "G": RAMPS["green"][3], "d": RAMPS["blue"][0], "D": RAMPS["blue"][2]}
    w, h = len(art[0]), len(art)
    im = Image.new("RGBA", (w, h + w // 2 + 4))
    for j, row in enumerate(art):
        for i, c in enumerate(row):
            im.putpixel((i, j + i // 2), (*ink[c], 255))
    for i in (2, w - 3):  # what it stands on
        for j in range(3):
            im.putpixel((i, h + i // 2 + j), (*RAMPS["ink"][0], 255))
    return im, (w // 2, h + w // 4 + 2)


# ---------- who lives there ----------

BODY = {
    "stand0": "..hhh.. .hhhhh. .hhhhh. .hssss. .hsesS. ..sssS. ...sS.. .yyyyy. bbbybbd bBbybbd bBbybbd bBbybbd bbyyydd s.bbbdS ..bbbd. ..bbdd. ..b.bd. ..b.bd. ..b.bd. ..k.kk. .kk.kk.",
    "stand1": "..hhh.. .hhhhh. .hhhhh. .hssss. .hsesS. ..sssS. ...sS.. .yyyyy. bbbybbs bBbybbd bBbybd. bBbybb. sbyyyd. ..bbbd. ..bbbd. ..bbdd. ..bbd.. ..bbd.. ..b.bd. ..k..k. .kk....",
    "sit0": "..hhh.. .hhhhh. .hhhhh. .hssss. .hsesS. ..sssS. ...sS.. .yyyyy. bbbybbd bBbybbd bBbybbd sbyyyds .bbbbd. .bbbbd. .bb.bd. .kk.kk.",
    "sit1": "..hhh.. .hhhhh. .hhhhh. .hssss. .hsesS. ..sssS. ...sS.s .yyyyyd bbbybbd bBbybd. bBbybb. sbyyyd. .bbbbd. .bbbbd. .bb.bd. .kk.kk.",
    "away0": "..hhh.. .hhhhh. .hhhhh. .hhhhh. .hhhhh. ..hhh.. ...S... .byybd. bbbbbdd bBybydd bBybydd bBbbbdd bbyyydd s.bbbdS ..bbbd. ..bbdd. ..b.bd. ..b.bd. ..b.bd. ..k.kk. ..k.kk.",
    "away1": "..hhh.. .hhhhh. .hhhhh. .hhhhh. .hhhhh. ..hhh.. ...S... .byybd. bbbbbdS bBybydd bBybyd. bBbbbd. sbyyyd. ..bbbd. ..bbbd. ..bbdd. ..bbd.. ..bbd.. ..b.bd. ..k..k. ..k....",
    "back0": "..hhh.. .hhhhh. .hhhhh. .hhhhh. .hhhhh. ..hhh.. ...S... .byybd. bbbbbdd bBybydd bBybydd sbyyyds .bbbdd. .bbbdd.",
    "back1": "..hhh.. .hhhhh. .hhhhh. .hhhhh. .hhhhh. ..hhh.. ...S..s .byybdd bbbbbdd bBybyd. bBybyd. sbyyyd. .bbbdd. .bbbdd.",
}
HAIR = (("wood", 1), ("must", 2), ("rust", 2))


# The suit that everyone in a vault wears: blue, with a yellow collar, a stripe down the front, a belt, and what was a number on the back. One is newer than another.
CLOTHES = (((24, 48, 92), (36, 72, 132), (58, 100, 164)), ((22, 42, 78), (32, 62, 112), (50, 86, 142)), ((30, 56, 98), (46, 84, 142), (72, 114, 172)))
STRAPS = ((222, 178, 54), (200, 156, 44), (232, 192, 78))


def someone(pose, who, flip=False):
    cloth, strap = CLOTHES[who], STRAPS[who]
    skin = [RAMPS["skin"][n] for n in ((1, 2), (0, 1), (1, 2))[who]]
    ink = {"h": RAMPS[HAIR[who][0]][HAIR[who][1]], "s": skin[1], "S": skin[0], "e": RAMPS["ink"][0], "b": cloth[1], "B": cloth[2], "d": cloth[0], "y": strap, "k": RAMPS["wood"][0]}
    rows = BODY[pose].split()
    px = np.zeros((len(rows), len(rows[0]), 4), np.uint8)
    for j, row in enumerate(rows):
        for i, c in enumerate(row):
            if c != ".":
                px[j, i] = (*ink[c], 255)
    im = lined(px[:, ::-1] if flip else px)
    return im, (im.width // 2, im.height - 2)


# ---------- furniture ----------

# Each piece with its base in sixteenths of a tile, across and down, and how many dots its lowest corner is above the foot of its picture.
FURNITURE = {"bunk": (27, 13), "locker": (13, 9), "desk": (22, 13), "trunk": (19, 10), "stool": (8, 8), "sprout": (6, 6), "jukebox": (14, 9), "table": (22, 22), "sofa": (28, 15), "chair": (9, 9), "chairback": (9, 9), "plant": (9, 9),
             "sickbed": (28, 14), "screen": (22, 5), "cabinet": (16, 9), "bench": (34, 13), "lathe": (28, 11), "hoist": (16, 26), "bank": (10, 39), "mic": (22, 12), "reels": (18, 10),
             "trough": (38, 11), "tube": (36, 4), "barrel": (11, 11), "tank": (27, 27), "valve": (14, 10), "pipe": (34, 6), "pupil": (14, 9), "board": (30, 5), "globe": (15, 10)}
ROUND = ("table", "stool", "sprout", "plant", "barrel", "tank")
TURNED = ("locker", "chair", "chairback", "sickbed", "lathe", "bank", "reels", "pipe", "globe")  # what stands along the other wall too


def furniture(name, look, flip=False):
    """One of the cut pieces, on a shadow with hard edges. Its spot is the middle of its base. Flipped, it stands along the other wall."""
    im = Image.open(f"{HERE}/vault/{name}.png").convert("RGBA")
    w, d = FURNITURE[name]
    if flip:
        im, w, d = im.transpose(Image.FLIP_LEFT_RIGHT), d, w
    left = (w + d) // 2 if not flip else (w + d) // 2
    room = 14
    out = Image.new("RGBA", (im.width + 2 * room, im.height + 2 * room))
    cx, cy = room + im.width / 2 + (w - d) / 2 * (0 if name in ROUND else 0), room + im.height - 1 - (w + d) / 4  # the middle of its base
    for v in range(out.height):
        for u in range(out.width):
            sx, sy = u + .5 - cx, v + .5 - cy
            x, y = sy + sx / 2 - 1.5, sy - sx / 2 + .5
            if name == "tube":  # it hangs over the troughs, so it has none
                continue
            if (x * x + y * y < (w / 2) ** 2 * 1.1) if name in ROUND else (abs(x) < w / 2 + 1 and abs(y) < d / 2 + 1):
                out.putpixel((u, v), (6, 7, 8, 120))
    out.alpha_composite(lit(im, look), (room, room))
    return out, (round(cx), round(cy))


# ---------- the great door ----------

def gate(paint, look):
    """Two slabs of steel as high as two men, half slid apart in a square frame in the left wall. Drawn a slice at a time from the back to the front, x being how far a slice is into the hall.
    `paint` is the colour of the worn band across them, and the lock behind shines through between them in the colour of the state."""
    S, W, H, GAP = 84, 29, 52, 6                                                 # the size of the picture, half as wide as the opening is, how high it is, and half the gap
    px = np.zeros((2 * S, 2 * S, 4), np.uint8)
    sx, sy = np.meshgrid(np.arange(-S, S) + .5, np.arange(-S, S) + .5)
    st, ink = lambda n: (*RAMPS["steel"][n], 255), (*RAMPS["ink"][0], 255)
    glow = {"on": ("cream", 2), "red": ("amber", 2), "calm": ("green", 2), "off": ("steel", 1)}[look]
    worn = lambda y, z, by, much: np.vectorize(lambda a, b: dice("worn", a, b) < much)(np.floor(y / by).astype(int), np.floor(z / by).astype(int))

    def slices(x0, x1):
        for t in range(x0, x1 + 1):
            y = t - sx
            yield t, y, (t + y) / 2 - sy, t == x1

    for t, y, z, last in slices(-THICK, 3):  # the frame, of two posts and a beam, with the lock behind it
        frame = (np.abs(y) < W + 7) & (z >= 0) & (z < H + 8)
        hole = (np.abs(y) < W) & (z < H)
        if t < -2:
            px[frame & hole] = ink if t < -3 or look == "off" else (*RAMPS[glow[0]][0 if look == "on" else 1], 255)
        m = frame & ~hole
        px[m] = st(3) if last else st(6 if t == 2 else 5)
        if last:
            px[m & (z > H + 6.6)] = st(6)
            px[m & ((np.abs(y) > W + 5.6) | (z < 3))] = st(1)
            px[m & (np.mod(z, 13) < 1.1) & (z < H)] = st(1)
            px[m & (np.mod(y, 11) < 1.1) & (z > H)] = st(1)
            px[m & worn(y, z, 3, .1)] = (*RAMPS["rust"][1], 255)
            px[(np.abs(np.abs(y) - W) < .9) & (z < H) & (z >= 0)] = ink
    for t, y, z, last in slices(-3, 1):  # the slabs
        m = (np.abs(y) > GAP) & (np.abs(y) < W - .5) & (z >= 0) & (z < H - .5)
        px[m] = st(5) if not last else st(3)
        if last:
            a = np.abs(y)
            px[m & (a < GAP + 2)] = st(6)                                        # the edges where they meet
            px[m & (np.mod(z + 4, 16) < 3)] = st(4)                              # ribs across them, each with its shadow
            px[m & (np.mod(z + 5, 16) < 1)] = st(1)
            px[m & (z > 25) & (z < 32)] = paint                                  # what's left of a painted band
            px[m & (z > 25) & (z < 32) & worn(y, z, 2, .3)] = st(3)
            px[m & (np.hypot(a - 21, np.mod(z + 4, 16) - 8) < 1.2)] = st(5)      # bolts
            px[m & worn(y, z, 4, .08)] = (*RAMPS["rust"][1], 255)
            px[m & (z < 4)] = st(1)
    for t, y, z, last in slices(1, 4):  # a bar on each slab, to pull it by
        m = (np.abs(np.abs(y) - 11) < 1.5) & (z > 13) & (z < 23)
        px[m] = st(6) if last else ink
    for a in (-W - 4, W + 3):  # a lamp on each side
        for t in (3, 4):
            y = t - sx
            z = (t + y) / 2 - sy
            m = (np.abs(y - a) < 2.5) & (np.abs(z - 34) < 4)
            px[m] = ink if t == 3 else (*RAMPS[glow[0]][glow[1]], 255)
    return lit(Image.fromarray(px), "hall"), (S, S)


# ---------- the reactor, for now a plain one ----------

def drum(r, z0, z1, side, cap, more=None):
    """A round thing standing upright: `side(a, z)` is the colour at a, from -1 at its left edge to 1 at its right, and `cap(far)` that of its top."""
    W, U = 48, 64
    im = Image.new("RGBA", (2 * W, 2 * U))
    for v in range(-U, U):
        for u in range(-W, W):
            sx, sy, c = u + .5, v + .5, None
            wide = r * 2 ** .5
            if abs(sx) < wide:
                bend = (wide * wide - sx * sx) ** .5 / 2
                z = bend - sy
                if z0 <= z < z1:
                    c = side(sx / wide, z)
            if c is None:
                x, y = sy + z1 + sx / 2, sy + z1 - sx / 2
                if x * x + y * y < r * r and (z1 > z0):
                    c = cap((x * x + y * y) ** .5 / r)
            if c is not None:
                im.putpixel((u + W, v + U), (*c, 255))
    return im, (W, U)


def shaded(ramp, lo=0):
    return lambda a, z: RAMPS[ramp][lo + (3 if -.75 < a < -.3 else 2 if a < .2 else 1 if a < .7 else 0)]


def core(part, busy=0, failed=False, hot=False):
    st = lambda n: RAMPS["steel"][n]
    light = [(24, 62, 112), (38, 104, 168), (72, 168, 226), (168, 232, 255)] if not failed else [RAMPS["red"][0], RAMPS["red"][1], RAMPS["red"][2], RAMPS["red"][3]]

    def glass(a, z):
        n = 2 if abs(a) < .8 else 1
        if -.62 < a < -.38:
            n = 3
        ring = int(z) // 3
        return light[min(3, n + (int(z) % 3 == 1 and ring < busy))] if abs(a) < .94 else light[0]
    if part == "base":
        im, at = drum(20, 0, 7, lambda a, z: RAMPS["red" if hot else "must"][2] if 3 <= z < 5 and int((a + 1) * 9) % 2 else shaded("steel", 1)(a, z), lambda f: st(1) if f > .93 else st(4) if f > .84 else st(2) if int(f * 9) % 2 else st(3))
        for r, z0, z1, side in ((13, 7, 13, shaded("steel", 1)), (9, 13, 30, glass)):
            up, _ = drum(r, z0, z1, side, lambda f: st(4) if f > .8 else light[1])
            im.alpha_composite(up)
        return im, (at[0], at[1])
    if part == "up":
        return drum(9, 0, 14, glass, lambda f: light[1])
    return drum(12, 0, 8, lambda a, z: RAMPS["must"][2] if 2 <= z < 4 and int((a + 1) * 6) % 2 else shaded("steel", 1)(a, z), lambda f: st(5) if f > .88 else st(2) if .4 < f < .5 or f < .16 + part * .12 else st(4))


def gauge(i, ramp, level, hot):
    """One of four columns of lights round the middle of the reactor's foot, for how busy a part of this computer is: up to six lights, red when it's too much."""
    im, u, v = Image.new("RGBA", (64, 64), (0, 0, 0, 0)), (12, 23, 35, 46)[i], (4, 7, 7, 4)[i]
    for y in range(20):
        for x in range(6):
            row = 5 - (y - 1) // 3
            on = 0 < y < 19 and 0 < x < 5 and (y - 1) % 3 < 2
            im.putpixel((u + x, 32 + v + y), (*(RAMPS["ink"][0] if not on else RAMPS["red" if hot else ramp][3] if row < level else RAMPS["steel"][0]), 255))
    return im, (32, 60)


# ---------- the rock ----------

def rock(n):
    """A patch of 96 by 96 of what's round the vault: dark, with specks and a little rubble, and the same light everywhere."""
    im = Image.new("RGBA", (96, 96), (19, 18, 16, 255))
    for k in range(620):
        x, y, c = int(dice("rx", n, k) * 96), int(dice("ry", n, k) * 96), dice("rc", n, k)
        ink = (28, 26, 22) if c < .4 else (12, 11, 10) if c < .86 else (46, 27, 20) if c < .91 else (30, 34, 28) if c < .95 else (40, 37, 31)
        for i in range(1 + (c < .12 or .4 < c < .55)):
            im.putpixel(((x + i) % 96, y), (*ink, 255))
    return im


# ---------- all of it ----------

def sleeper(look):
    """The bunk with somebody asleep in it: a head on the upper pillow, and the blanket over them."""
    im, at = furniture("bunk", "on")
    o = im.getbbox()
    x, y = o[0] + 12, o[1] + 7
    for j, row in enumerate(("..kkk..", ".khhhk.", "khhhssk", "khhsssk", ".kkkoook", "...kooook")):
        for i, c in enumerate(row):
            if c != ".":
                im.putpixel((x + i, y + j), (*{"k": RAMPS["ink"][0], "h": RAMPS["wood"][1], "s": RAMPS["skin"][1], "o": RAMPS["olive"][3]}[c], 255))
    return lit(im, look), at


def make():
    add = lambda name, made, foot=(1, 1): keep(Flat(f"wv-{name}", *made, foot))
    for look in LOOKS:
        for kind, ramp in CARPET.items():
            if kind == "core" and look != "on":
                continue
            for plate in ("plain", "dark", "stain", "crack", "chip", "gone"):
                for k, dim in enumerate((.72, .88, 1, 1.14)):
                    add(f"floor-{kind}-{plate}-{k}-{look}", (lit(floor(ramp, plate, dim), look), (16, 0)))
        for along in "xy":
            for kind in (*PLAIN, "door"):
                add(f"wall-{along}-{kind}-{look}", wall(kind, look, along))
            add(f"way-{along}-{look}", wall("door", look, along, "hall"))  # the same door from the corridor
        add(f"say-{look}", sign(look))
        for name in FURNITURE:
            for flip in ("", "-l") if name in TURNED else ("",):
                add(f"{name}{flip}-{look}", furniture(name, look, bool(flip)))
        for i, paint in enumerate(((70, 108, 104, 255), (138, 104, 52, 255), (122, 58, 44, 255))):
            add(f"gate{i}-{look}", gate(paint, look))
    for along in "xy":
        for kind in PLAIN:
            add(f"wall-{along}-{kind}-hall", wall(kind, "hall", along))
        for kind in ("plain", "rust", "hatch"):
            add(f"kerb-{along}-{kind}", kerb(kind, along)), add(f"foot-{along}-{kind}", kerb(kind, along, True))
    for look in ("red", "calm", "off"):
        add(f"bed-{look}", sleeper(look))
    add("post", post(HIGH)), add("kerbpost", kerbpost()), add("footpost", kerbpost(True))
    for kind in ("grate", "grate2", "plate", "plate2", "plate3", "linex", "liney"):
        add(f"path-{kind}", (lit(grate(kind), "hall"), (16, 0)))
    for look in ("on", "red", "calm"):
        for pose in BODY:
            for who in range(3):
                for flip in ("", "-l"):
                    im, at = someone(pose, who, bool(flip))
                    add(f"folk{who}-{pose}{flip}-{look}", (lit(im, look), at))
    mid = lambda made: (made[0], (made[1][0], made[1][1] - 24))  # its spot is the back corner of its three by three tiles
    for hot in ("", "-hot"):
        add(f"core{hot}", mid(core("base", hot=bool(hot))), (3, 3))
        for i, (part, ramp) in enumerate((("cpu", "green"), ("gpu", "amber"), ("ram", "blue"), ("disk", "must"))):
            for level in range(7):
                add(f"core-{part}{hot}-{level}", mid(gauge(i, ramp, level, bool(hot))), (3, 3))
    for n in range(5):
        for f in (0, 1):
            add(f"core-up-{n}-{f}", mid(core("up", n, bool(f))), (3, 3))
    for k in (0, 1):
        add(f"core-roof-{k}", mid(core(k)), (3, 3))
    for n in range(4):
        add(f"rock{n}", (rock(n), (0, 0)))


make()
