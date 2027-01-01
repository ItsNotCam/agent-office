"""Neo Archipelago's sprites: what stands on its islands and in its sea, as neocut.py brought it down to our pixels, and close by the towers of its chats, their power house, and what swims and flies.
A building's 0, 0 is the back corner of its three by three tiles, as in every city. What moves in its streets is in islecars.py. Every name begins with neo."""
import glob
import os

import numpy as np
from PIL import Image

import islecars
import town
from neocut import ART
from tiles import keep
from town import shade, wall
from wastecut import RAMPS
from wastedots import bare, dice, ink, rgb

LAMP = [np.array(c) for c in RAMPS["lamp"]]
# How a window looks in each state, the darker of its two colours first. The bright ones shine at night, see looks.js.
WINDOWS = {"on": ("#eba93b", "#ffd571"), "calm": ("#4d4a5c", "#eba93b"), "red": ("#9c2420", "#ff5442"), "off": ("#1d2030", "#2b3044")}


# ---------- the map ----------

class Drawn:
    """A picture whose foot is the middle of what it stands on: half as high as it's wide, seen from here."""
    foot = (1, 1)

    def __init__(self, name, px, thin=False):
        self.name, self.px, self.thin = name, px, thin

    def draw(self):
        h, w = self.px.shape[:2]
        x, wide = w / 2, w
        if self.thin:  # it stands on its trunk or its legs, which needn't be in the middle
            on = np.nonzero(self.px[-max(4, h // 9):, :, 3].any(0))[0]
            x, wide = (on[0] + on[-1] + 1) / 2, on[-1] - on[0] + 1
        return Image.fromarray(self.px), (round(x), round(h - min(.45 * h, wide / 4)))


THIN = ("palm", "banyan", "mango", "flame", "banana", "bamboo", "fan", "screw", "torch", "tiki", "buoy", "shade", "lounge", "bench")
for path in sorted(glob.glob(ART + "/*.png")):
    name = os.path.basename(path)[:-4]
    px = np.asarray(Image.open(path).convert("RGBA")).copy()
    if name.startswith("wall"):
        continue
    if not name.startswith("home"):
        keep(Drawn(f"neo-m-{name}", px, name.startswith(THIN)))
        continue
    lit = [(px[..., :3] == c).all(-1) & (px[..., 3] > 0) for c in LAMP]
    for look, inks in WINDOWS.items():
        new = px.copy()
        for m, to in zip(lit, inks):
            new[m, :3] = rgb(to)
        keep(Drawn(f"neo-m-{name}-{look}", new))


# ---------- the towers of the chats: a ground floor of 14, floors of 11, and a roof ----------

CITY, A, WIDE, STOREYS, ROOFS = (3, 3), 3, 42, 7, 4
LOOKS = ("on", "on2", "on3", "red", "calm", "off")
WALLS = [np.asarray(Image.open(f"{ART}/wall{k}.png").convert("RGB")) for k in range(6)]
ORDER = (6, 5, 4, 3, 2, 1, 0)  # which storey of the drawn wall each floor is, from the ground up
i = lambda ramp, tone: ink(f"i{ramp}", tone)


class Town(town.Town):
    where = ART

    def block(self, out, z, high, left, right=None, top=None):
        """Right round its middle, `out` further than its walls."""
        return self.box(A - out, A - out, z, WIDE + 2 * out, WIDE + 2 * out, high, left, right or shade(left), top)

    def hip(self, x, y, z, w, d, high, skin, steep=1.0, top=None):
        """A roof that comes in by one for every `steep` that it goes up, and is flat on top if it ends before that. `skin` is its left side as (along, up)."""
        dark = shade(skin)
        for k in range(high):
            n = k / steep
            if w - 2 * n < 1 or d - 2 * n < 1:
                break
            self.box(x + n, y + n, z + k, w - 2 * n, d - 2 * n, 1, lambda a, _, k=k, n=n: skin(a + n, k), lambda a, _, k=k, n=n: dark(a + n, k), lambda a, b, k=k, n=n: top(a, b) if top and k == high - 1 else skin(a + n, k) if a < b else dark(b + n, k))
        return self

    def dome(self, x, y, z, r, skin):
        for k in range(int(r * 1.15)):
            wide = r * np.sqrt(max(0, 1 - (k / r / 1.15) ** 2))
            self.tube(x, y, z + k, max(.8, wide), 1, lambda a, _, k=k, wide=wide: skin(a / max(1, wide), k / r), lambda u, v, k=k: skin(-.3, k / r + .1))
        return self


# Skins, each (along, up) => colour.
def courses(ramp, tone, seed, wide=4, by=3):
    """A roof of tiles or of straw in rows, lighter where a row ends."""
    return lambda a, z: i(ramp, tone + (int(z) % by == 0) - (dice(seed, int(a + z // by * 2) // wide, int(z) // by) < .25) + (dice(seed, int(a), int(z)) < .06))


def plain(ramp, tone, seed=0, stains=.08):
    return lambda a, z: i(ramp, tone - (dice(seed, int(a) // 3, int(z) // 2) < stains))


def boards(seed, tone=2):
    return lambda a, b: i("teak", tone - (int(a) % 4 == 0) - (dice(seed, int(a) // 4, int(b) // 9) < .2))


def rail(ramp, tone, by=3):
    """A railing: a bar, and a post for every so many dots, with nothing in between."""
    return lambda a, z: i(ramp, tone) if int(z) == 2 or int(a) % by == 0 else None


def paved(ramp, tone, seed):
    return lambda a, b: i(ramp, tone - ((int(a) // 5 + int(b) // 5) % 2) * (dice(seed, int(a) // 5, int(b) // 5) < .7))


def water(seed):
    return lambda a, b: i("lagoon", 3 + (dice(seed, int(a + b) // 3, int(b)) < .16) - (min(a, b) < 2))


def hanging(seed, high, thick):
    """Creepers in bloom that hang down a wall from its top: `thick` is [from, to, how long]."""
    def skin(a, z):
        a, down = int(a), high - 1 - z
        long = max([far * (.5 + .5 * dice(seed, a // 2)) - (3 if a in (p, q - 1) else 0) for p, q, far in thick if p <= a < q], default=-1)
        if down > long or dice(seed, a, int(z), "gap") < .08:
            return None
        return i("bloom", 1 + (dice(seed, a, z, "b") > .5)) if dice(seed, a // 2, int(z) // 2, "bloom") < .34 else i("jungle", 2 + (dice(seed, a // 2, int(z) // 2, "leaf") > .5) + (dice(seed, a, z) > .85))
    return skin


# What the ground floor of each is made of, its awnings, and whether its shops have a round head.
FRONTS = ((("white", 4), ("blue", 2, 3), False), (("butter", 2), ("tile", 2, 3), True), (("thatch", 2), ("teak", 3, 4), False), (("teak", 2), ("bloom", 1, 2), False), (("sand", 3), ("mint", 1, 3), True), (("lagoon", 3), ("coral", 1, 3), False))


def front(n, seed, door):
    """The ground floor: shops with a lit window, a door with a lamp, and flowers along its foot."""
    (ramp, tone), _, arched = FRONTS[n]
    def skin(a, z):
        a, z = int(a), int(z)
        if z >= 12:
            return i(ramp, tone + 1 if z == 13 else tone - 1)
        if z < 1 + dice(seed, a // 2, "bed") * 2.4 and not door - 1 <= a < door + 9:
            return i("bloom", 1 + (a % 2)) if dice(seed, a, z) < .25 else i("jungle", 2 + (dice(seed, a, z, "g") > .5))
        for m, (p, q) in enumerate(((2, 13), (15, 27), (29, 40))):
            if p <= door < q:
                p, q = door, door + 8
            if p <= a < q and z < 10 - (arched and a in (p, q - 1)) and (z > 1 or p == door):
                if a in (p, q - 1) or z == 9:
                    return i("teak", 1)
                if p == door:
                    return rgb("#ffd571") if z == 8 else i("teak", 2 + (a - p > 3)) if a != p + 4 else i("teak", 0)
                if z < 4:
                    return i("teak", 2 + (a % 2))
                return rgb("#ffd571" if z > 6 else "#eba93b") if dice(seed, m, "shop") < .8 and (a + z) % 7 else ink("ink", 1)
        return i(ramp, tone - (dice(seed, a // 3, z // 2) < .12))
    return skin


def awning(s, n, x, y, z, w, d, way):
    """A striped canvas over a shop, on the left wall or on the right one."""
    _, (ramp, dark, light), _ = FRONTS[n]
    stripe = lambda a, b: i(ramp, dark) if int(a if way == "x" else b) // 2 % 2 else i("white", 4) if light == 3 else i("sand", 4)
    for k in range(3):
        X, Y = (x, y + k * d / 3) if way == "x" else (x + k * d / 3, y)
        s.box(X, Y, z + 2 - k, *((w, d / 3) if way == "x" else (d / 3, w)), 1, lambda a, _: stripe(a, a), lambda a, _: stripe(a, a), stripe)


NAMES = ("neoblanca", "neocolony", "neobamboo", "neopagoda", "neocoral", "neopier")
straw, tile, green, slate = courses("thatch", 3, "straw", 3, 3), courses("tile", 2, "tile", 3, 2), courses("mint", 0, "green", 3, 2), courses("blue", 1, "slate", 4, 3)
blue = lambda u, t: i("blue", int(np.clip(2.6 - u * 1.4 - t * .2, 0, 3)))
gold = lambda u, t: i("gold", int(np.clip(2.4 - u * 1.3, 0, 3)))


def ledge(s, n):
    """What goes round a tower at the foot of each of its floors, under the walls."""
    if n == 1:  # a gallery of wood
        s.block(2, 0, 1, bare("iteak", 2), None, boards("gallery", 3))
    elif n == 2:
        s.block(1, 0, 1, bare("iteak", 3), None, bare("iteak", 3))
    elif n == 3:  # eaves, as on a pagoda
        for m in range(3):
            s.block(3 - m, m - 1, 1, lambda a, z, m=m: i("mint", 0 + (m == 0) + (int(a) % 4 == 0)), lambda a, z, m=m: i("mint", 0 + (int(a) % 4 == 0)), lambda a, b: i("mint", 1 + (int(a + b) % 4 == 0)))
        for x, y in ((A - 3, A + WIDE + 3), (A + WIDE + 3, A - 3), (A + WIDE + 3, A + WIDE + 3)):
            s.bar((x, y, 0), (x, y, 2), i("gold", 2))
    else:
        ramp, tone = {0: ("blue", 3), 4: ("sand", 4), 5: ("white", 4)}[n]
        s.block(1, 0, 1, plain(ramp, tone), None, plain(ramp, tone))


def trim(s, n, k):
    """What's in front of a floor's walls: the railing of the gallery, and here and there a roof of straw over the windows."""
    if n == 1:
        s.box(A - 2, A + WIDE + 2, 1, WIDE + 4, 0, 3, rail("teak", 4, 4)).box(A + WIDE + 2, A - 2, 1, 0, WIDE + 4, 3, lambda a, z: None, rail("teak", 3, 4))
    elif n == 2 and k % 2:
        for m in range(3):
            s.box(A + 12, A + WIDE, 8 + m, 20, 3 - m, 1, straw, shade(straw), straw)


def pot(s, x, y, z, ramp, r=3.4):
    """A pot with a bush in bloom."""
    s.tube(x, y, z, 2, 3, plain("tile", 2), lambda u, v: i("teak", 1))
    for m in range(6):
        wide = r * np.sqrt(max(0, 1 - ((m - 2) / 4) ** 2))
        bush = lambda a, b, m=m: i(ramp, 1 + (dice("pot", x, int(a), m, "t") > .5)) if dice("pot", x, y, int(a * 1.3), int(b), m) < .3 else i("jungle", 2 + (m > 2) + (dice("pot", int(a), int(b), m) > .7))
        s.tube(x, y, z + 3 + m, max(.8, wide), 1, bush, bush)
    return s


def parapet(s, ramp, tone, floor, high=3):
    s.block(1, 0, high, plain(ramp, tone), None, plain(ramp, tone)).box(A + 1, A + 1, high, WIDE - 2, WIDE - 2, 0, lambda a, z: None, None, floor)
    # It's deeper inside than its rim, so the two walls at the back show.
    s.box(A + 1, A + 1, high - 2, WIDE - 2, 1, 2, lambda a, z: i(ramp, tone - 2), lambda a, z: None).box(A + 1, A + 1, high - 2, 1, WIDE - 2, 2, lambda a, z: None, lambda a, z: i(ramp, tone - 1))


def roof(s, n, k):
    """The roof of style `n`, which comes in four sorts."""
    if n == 0:
        parapet(s, "white", 4, paved("white", 3, "terrace"))
        if k % 2 == 0:
            s.tube(16, 16, 2, 12, 6, lambda a, z: i("blue", 1) if 1 < z < 5 and int(a) % 6 in (2, 3) else i("white", int(np.clip(3.9 - a * .12, 1, 4))), lambda u, v: i("white", 3)).dome(16, 16, 8, 11.5, blue).bar((16, 16, 20), (16, 16, 26), i("gold", 2)).bar((14, 16, 24), (18, 16, 24), i("gold", 2))
            s.art("shade1" if k else "lounge", 35, 35, 3)
            pot(pot(s, 8, 39, 3, "bloom"), 39, 8, 3, "coral")
        else:
            s.box(22, 9, 3, 19, 27, 1, plain("sand", 3), None, lambda a, b: water("pool")(a, b) if 1.5 < a < 17.5 and 1.5 < b < 25.5 else i("white", 4)).art("palm3", 11, 13, 3).art("lounge", 13, 32, 3)
            pot(pot(s, 27, 41, 3, "bloom" if k == 1 else "butter"), 41, 41, 3, "coral")
    elif n == 1:
        s.block(2, 0, 2, plain("butter", 3), None, plain("tile", 1)).hip(A - 2, A - 2, 2, WIDE + 4, WIDE + 4, 15, tile, .9, tile)
        s.box(18, 18, 15, 12, 12, 9, lambda a, z: rgb("#ffd571") if 2 < z < 7 and int(a) % 6 in (2, 3, 4) else i("butter", 3), None, None).hip(16, 16, 24, 16, 16, 8, slate if k % 2 else tile, 1).bar((24, 24, 31), (24, 24, 38), i("teak", 1)).bar((24, 24, 37), (29, 24, 37), i("bloom", 2)).bar((24, 24, 36), (29, 24, 36), i("bloom", 1))
        for x, y in (((36, 20), (12, 38)), ((38, 10),), ((9, 30), (34, 30)), ((40, 24),))[k]:
            s.box(x, y, 4, 4, 4, 12, plain("coral", 1), None, plain("teak", 0))
    elif n == 2:
        if k % 2 == 0:
            s.hip(A - 4, A - 4, 0, WIDE + 8, WIDE + 8, 36, straw, 1.45)
            s.bar((20, 24, 33), (14, 24, 41), i("teak", 3)).bar((28, 24, 33), (34, 24, 41), i("teak", 3))
        else:
            s.hip(A - 4, A - 4, 0, WIDE + 8, WIDE + 8, 13, straw, 1.1, straw).box(15, 15, 12, 18, 18, 7, lambda a, z: rgb("#eba93b") if 1 < z < 5 and int(a) % 6 in (2, 3) else i("teak", 2 + (int(a) % 3 == 0)), None, None).hip(11, 11, 18, 26, 26, 20, straw, 1.5)
        
    elif n == 3:
        s.hip(A - 4, A - 4, 0, WIDE + 8, WIDE + 8, 9, green, .7, green)
        s.box(13, 13, 7, 22, 22, 9, lambda a, z: rgb("#ffd571") if 2 < z < 7 and int(a) % 7 in (2, 3, 4) else i("gold", 1) if z == 8 else i("teak", 2), None, None)
        roofs = gold_tiles if k % 2 else green
        s.hip(9, 9, 16, 30, 30, 8, roofs, .75, roofs).box(18, 18, 23, 12, 12, 6, lambda a, z: i("gold", 1 + (int(a) % 3 == 0)), None, None).hip(14, 14, 29, 20, 20, 11, roofs, 1.1)
        s.bar((24, 24, 38), (24, 24, 50), i("gold", 2)).bar((23, 24, 42), (25, 24, 42), i("gold", 3))
        for x, y in ((A - 4, A + WIDE + 4), (A + WIDE + 4, A - 4), (A + WIDE + 4, A + WIDE + 4)):
            s.bar((x, y, 0), (x, y, 5), i("gold", 2)).bar((x, y, 4), (x + .5, y + .5, 6), i("gold", 3))
    elif n == 4:
        parapet(s, "sand", 4, lambda a, b: i("jungle", 3 + (dice("lawn", int(a) // 2, int(b) // 2) > .6)))
        s.box(A - 1, A + WIDE + 1, 3, WIDE + 2, 0, 3, lambda a, z: i("sand", 4) if int(a) % 7 < 4 else None).box(A + WIDE + 1, A - 1, 3, 0, WIDE + 2, 3, lambda a, z: None, lambda a, z: i("sand", 2) if int(a) % 7 < 4 else None)
        for what in ((("palm0", 15, 17), ("patch", 31, 31)), (("shrine", 23, 23),), (("palm4", 20, 20), ("fern", 32, 32)), (("mango", 17, 17), ("bar", 32, 31)))[k]:
            s.art(*what, 3)
        for x, y, ramp in ((7, 40, "bloom"), (40, 7, "butter"), (41, 41, "coral")):
            pot(s, x, y, 3, ramp, 2.8)
    else:
        s.block(1, 0, 2, plain("white", 4), None, boards("deck", 3))
        if k % 2 == 0:  # the light of a lighthouse
            s.tube(22, 22, 2, 10, 16, lambda a, z: i("white", 4 - int(np.clip(a * .14 + .7, 0, 3))) if int(z) // 5 % 2 else i("bloom", int(np.clip(1.6 - a * .12, 0, 2))), lambda u, v: i("white", 3)).tube(22, 22, 18, 11.5, 1, plain("lime", 1), lambda u, v: i("lime", 2))
            s.tube(22, 22, 19, 7, 7, lambda a, z: i("lime", 0) if int(a + 20) % 5 == 0 else rgb("#ffd571" if z > 2 else "#eba93b"), None)
            for m in range(6):
                s.tube(22, 22, 26 + m, 8.5 - m * 1.5, 1, lambda a, z: i("bloom", int(np.clip(1.7 - a * .2, 0, 2))), lambda u, v: i("bloom", 1))
            s.bar((22, 22, 31), (22, 22, 36), i("lime", 1))
            pot(pot(s, 8, 40, 2, "bloom"), 40, 8, 2, "bloom" if k else "butter").art("boards", 42, 24, 2) if k else pot(pot(s, 8, 40, 2, "butter"), 40, 10, 2, "coral")
        else:
            s.hip(A + 2, A + 2, 2, 24, WIDE - 4, 16, slate, 1.3).art("boards", 38, 14, 2).art("shade0" if k == 1 else "hammock", 37, 36, 2)
        s.box(A - 1, A + WIDE + 1, 2, WIDE + 2, 0, 3, rail("white", 4)).box(A + WIDE + 1, A - 1, 2, 0, WIDE + 2, 3, lambda a, z: None, rail("white", 2))


gold_tiles = courses("gold", 2, "gold", 3, 2)
for n, style in enumerate(NAMES):
    door = 16 if n % 2 else 17
    s = Town(f"{style}-base", CITY)
    if n == 2:  # on stilts, with the sea breeze below
        s.block(-3, 0, 5, lambda a, z: i("teak", 2) if int(a) % 7 < 2 else i("jungle", 0)).block(0, 5, 9, lambda a, z, f=front(n, "bl", 99): f(a, z + 5), None, straw).box(20, 45, 0, 9, 6, 5, bare("iteak", 2), None, boards("step", 3)).box(21, 45, 5, 7, .5, 8, lambda a, z: rgb("#ffd571") if 1 < a < 6 and z > 4 else i("teak", 1))
    else:
        s.block(0, 0, 14, front(n, f"{style} l", door), shade(front(n, f"{style} r", 99)), plain("white", 3))
        for x in (2, 29):
            awning(s, n, A + x, A + WIDE, 9, 11, 5, "x"), awning(s, n, A + WIDE, A + x, 9, 11, 5, "y")
        awning(s, n, A + WIDE, A + 15, 9, 12, 5, "y")
    if n == 3:
        s.art("tiki", 50, 30, 0)
    for k in range(STOREYS):
        for look in LOOKS:
            s = Town(f"{style}-{look}-{k}", CITY)
            ledge(s, n)
            s.block(0, 0, 11, wall(WALLS[n], ORDER[k], look, f"{style} {k} l"), shade(wall(WALLS[n], ORDER[(k + 3) % 7], look, f"{style} {k} r", True)), plain("white", 2))
            trim(s, n, k)
    for k in range(ROOFS):
        s = Town(f"{style}-roof-{k}", CITY)
        if n in (0, 1, 4, 5):  # creepers over the edge
            side = (n + k) % 2
            s.block(0, -20, 20, hanging(f"{style}{k}l", 20, [(1, 13, 21)] if side else [(30, 41, 12)]), shade(hanging(f"{style}{k}r", 20, [(3, 11, 11)] if side else [(26, 41, 22)])))
        roof(s, n, k)

for way in "xy":  # what joins two towers of one chat: a hanging bridge with flags on its ropes
    s = Town(f"neo-gang-{way}")
    put = (lambda u, v: (u, v)) if way == "x" else (lambda u, v: (v, u))
    sag = lambda n: .22 * 1.5 * abs(n - 6.5) ** 1.4
    for n in range(14):
        (x, y), (w, d) = put(-34 + n * 5, -4), put(4, 8)
        s.box(x, y, sag(n), w, d, 1, bare("iteak", 2), bare("iteak", 1), bare("iteak", 3 + n % 2, n, .2))
    for e in (-4, 4):
        for n in range(13):
            s.bar((*put(-34 + n * 5, e), sag(n) + 7), (*put(-29 + n * 5, e), sag(n + 1) + 7), i("thatch", 2))
        for n in range(14):
            s.bar((*put(-32 + n * 5, e), sag(n)), (*put(-32 + n * 5, e), sag(n) + 7), i("teak", 1))
            if e > 0 and n < 13:
                for m in range(3):
                    s.bar((*put(-31 + n * 5, e), sag(n) + 6 - m), (*put(-31 + n * 5 + 2 - m, e), sag(n) + 6 - m), (i("bloom", 2), i("white", 4), i("lagoon", 2), i("butter", 2))[n % 4])

# ---------- the data center: a white hall on a reef that the sea cools ----------

GAUGES = (("cpu", ("#1b959c", "#3fc0b8")), ("gpu", ("#b9534a", "#ec6a52")), ("ram", ("#2f5a9c", "#4a86c8")), ("disk", ("#a8701c", "#d19a2c")))
HOT = ("#dc6a24", "#f8a63c")


def hall(seed, high, light, at):
    """Louvred planks in white, a strip of light, and weed where the tide gets to."""
    def skin(a, z):
        a, z = int(a), int(z)
        if z < 1 + dice(seed, a // 2, "weed") * 3:
            return i("jungle", 1 + (dice(seed, a, z) > .5))
        if at <= z < at + 2 and a % 7 > 1:
            return rgb(light)
        return i("teak", 2) if a % 14 == 0 else i("white", 4 - (z % 3 == 0) - (dice(seed, a // 2, "run") < .1))
    return skin


for hot in ("", "-hot"):
    edge = HOT[1] if hot else "#ffd571"
    s = Town(f"neodc{hot}", CITY)
    s.box(1, 1, 0, 46, 46, 4, lambda a, z: i("lime", 2 + (dice("reef", int(a) // 3, int(z) // 2) > .5)), None, paved("sand", 3, "quay")).block(0, 4, 26, hall("pl", 26, edge, 23), shade(hall("pr", 26, edge, 23)), plain("white", 3))
    for n, (kind, inks) in enumerate(GAUGES):
        for level in range(7):
            s = Town(f"neodc-{kind}{hot}-{level}", CITY, edge=False)
            def lamp(a, z, wide, level=level, inks=inks, hot=hot):
                if a < 1 or a >= wide - 1 or z < 1 or z >= 18:
                    return i("teak", 2 if (int(a) + int(z)) % 5 else 3)
                row, on = int((z - 1) // 3), (z - 1) % 3 < 2 and 1 < a < wide - 2
                return ink("ink", 1) if not on else rgb((HOT if hot else inks)[int((z - 1) % 3 == 1)]) if row < level else i("white", 0)
            s.box(5.5 + n * 9.7, 44.5, 6.5, 8, .5, 19, lambda a, z, f=lamp: f(a, z, 8), lambda a, z: None)
            s.box(44.5, 38.6 - n * 6, 6.5, .5, 5, 19, lambda a, z: None, lambda a, z, f=lamp: f(a, z, 5))
for failed in (0, 1):
    for many in range(5):
        s = Town(f"neodc-up-{many}-{failed}", CITY)
        edge = HOT[1] if failed else "#ffd571"
        pane = lambda n, a, z, many=many: rgb("#ffd571" if z > 5 else "#eba93b") if n < many else rgb("#2b3044")
        cut = lambda skin, at: (lambda a, z: next((pane(n, a, z) if p + 1 <= a < q - 1 and 4 <= z < 9 else i("teak", 2) for n, (p, q) in enumerate(at) if p <= a < q and 3 <= z < 10), None) or skin(a, z))
        s.block(0, 0, 14, cut(hall("u", 14, edge, 11), [(3.5 + n * 8.7, 10.5 + n * 8.7) for n in range(4)]), shade(cut(hall("v", 14, edge, 11), [(5 + n * 6, 10 + n * 6) for n in range(4)][::-1])), plain("white", 3))
for turn in (0, 1):  # a fan that turns in the sea wind, a pool, and sun panels
    s = Town(f"neodc-roof-{turn}", CITY)
    parapet(s, "white", 4, boards("dc", 3))
    def blades(a, b, turn=turn):
        d, w = np.hypot(a, b), np.arctan2(b, a) + turn * np.pi / 6
        return i("gold", 2) if d < 3 else i("white", 4 if np.sin(w) < 0 else 3) if d < 14.5 and np.mod(w, np.pi / 3) < .5 else i("lagoon", 0)
    panel = lambda a, b: i("white", 3) if int(a) % 6 == 0 or int(b) % 9 == 0 else i("blue", 1 - (int(a + b) % 5 == 0))
    s.box(7, 7, 3, 13, 28, 3, plain("blue", 1), None, panel).art("palm3", 36, 11, 3).tube(31, 31, 3, 11, 3, plain("white", 3), blades)
    pot(pot(s, 8, 41, 3, "bloom"), 20, 41, 3, "butter")

# ---------- what swims and flies ----------


def sea(name, paint):
    s = Town(name, edge=False)
    s.todo.append(lambda: paint(s.plot))


def spout(put, high):
    for z in range(high):
        for x in range(-(z // 3), z // 3 + 1):
            if (x + z) % 2 == 0 or z < 4:
                put(-3 + x, 2 - z, i("foam", 1))


def whale(back, water_, tail=0):
    """Its back as far as it's out of the water, and how high it blows. Or its tail, as it goes down."""
    def paint(put):
        for x in range(-15, 16):
            top = back * np.sqrt(max(0, 1 - (x / 13) ** 2)) * (1 - .25 * (x > 4)) if not tail else 0
            for z in range(int(round(top))):
                put(x, 7 - z + x // 4, i("ash", 3) if z > top - 2 else i("ash", 2))
            if abs(x) < 15 and (back or tail) and (x * 7 % 5 < 3):
                put(x, 8 + x // 4, i("foam", 0))
        if tail:
            for z in range(tail):
                wide = 1 if z < tail * .55 else int((z - tail * .5) * 1.7)
                for x in range(-wide, wide + 1):
                    if z < tail * .7 or abs(x) > (z - tail * .7) * .9:
                        put(x, 7 - z, i("ash", 2 + (x < 0)))
        if water_:
            spout(put, water_)
    return paint


for n, (back, blow, tail) in enumerate(((2, 0, 0), (5, 0, 0), (7, 7, 0), (7, 13, 0), (5, 9, 0), (2, 0, 5), (0, 0, 12), (0, 0, 7))):
    sea(f"neo-whale{n}", whale(back, blow, tail))
for n in range(5):  # a dolphin on its way over the water, and the same the other way
    for way in (1, -1):
        def dolphin(put, n=n, way=way):
            lean = (n - 2) * .42
            for a in range(-7, 8):
                thick = max(1, 2.6 * (1 - (a / 7.5) ** 2)) if a > -6 else 1
                x, y = a * np.cos(lean), a * np.sin(lean) + .06 * a * a - 6 + (n - 2) ** 2
                for t in range(int(np.ceil(thick))):
                    put(round(x * way), round(y + t), i("blue", 1) if t < thick - 1 else i("white", 2))
                if a in (-1, 0):
                    put(round((x - .6) * way), round(y - 1), i("blue", 0))
                if a < -5:
                    put(round(x * way), round(y - 1), i("blue", 0)), put(round(x * way), round(y + 1), i("blue", 0))
            if n in (0, 4):
                for x in (-3, 0, 3, 5):
                    put((x + 4 * (1 if n else -1)) * way, 3 - x % 2, i("foam", 1))
        sea(f"neo-dolphin{n}{'l' if way < 0 else 'r'}", dolphin)
for n, tips in enumerate((-2, 1)):
    sea(f"neo-gull{n}", lambda put, tips=tips: [put(x, 8 + int((tips if abs(x) > 1 else 0) * (1 if abs(x) < 4 else 1.5)), i("white", 4 if abs(x) < 4 else 1)) for x in range(-5, 6)])

islecars.street("neo")
