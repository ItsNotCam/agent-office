"""The overgrown city's sprites: what stands on its map, as overcut.py brought it down to our pixels, and close by the towers that its chats have patched up, their data center, and what falls and flies.
A building's 0, 0 is the back corner of its three by three tiles, as in every city."""
import glob
import os

import numpy as np
from PIL import Image

from overcut import ART
from tiles import keep
from wastecut import RAMPS
from wastedots import LIT, PANES, Dots, bare, dice, ink, rgb

LAMP = [np.array(c) for c in RAMPS["lamp"]]
# How a window looks in each state, the darker of its two colours first. The bright ones shine at night, see looks.js.
WINDOWS = {"on": ("#eba93b", "#ffd571"), "calm": ("#5f4a36", "#eba93b"), "red": ("#7c2724", "#ff5442"), "off": ("#15111d", "#241f22")}


# ---------- the map ----------

class Drawn:
    """A picture whose foot is the middle of what it stands on: half as high as it's wide, seen from here."""
    foot = (1, 1)

    def __init__(self, name, px):
        self.name, self.px = name, px

    def draw(self):
        h, w = self.px.shape[:2]
        return Image.fromarray(self.px), (round(w * .5), round(h * (1 - min(.45, w / h / 4))))


for path in sorted(glob.glob(ART + "/*.png")):
    name = os.path.basename(path)[:-4]
    px = np.asarray(Image.open(path).convert("RGBA")).copy()
    if name.startswith("wall"):
        continue
    if not name.startswith("home"):
        keep(Drawn(f"og-m-{name}", px))
        continue
    lit = [(px[..., :3] == c).all(-1) & (px[..., 3] > 0) for c in LAMP]
    if name in ("home9", "home21", "home33"):  # its awning is as yellow as a lamp, and isn't one
        for m, c in zip(lit, RAMPS["cloth"]):
            px[:24][m[:24], :3] = c
            m[:24] = False
    for look, inks in WINDOWS.items():
        new = px.copy()
        for m, to in zip(lit, inks):
            new[m, :3] = rgb(to)
        keep(Drawn(f"og-m-{name}-{look}", new))


# ---------- the towers of the chats: a ground floor of 14, floors of 11, and a roof ----------

CITY, A, WIDE, STOREYS = (3, 3), 3, 42, 7
LOOKS = ("on", "on2", "on3", "red", "calm", "off")
WALLS = [np.asarray(Image.open(f"{ART}/wall{k}.png").convert("RGB")) for k in range(6)]
HOLE = [np.array(c) for c in RAMPS["ink"]]
GLOWS = {rgb(c) for pair in PANES.values() for c in pair}
shade = lambda skin: lambda a, z: (lambda c: tuple(int(v * .74) for v in c) if c and c not in GLOWS else c)(skin(a, z))  # the right wall is out of the sun


class Town(Dots):
    def art(self, name, x, y, z, flip=False):
        """One of the map's own pieces, with its foot there."""
        def paint():
            im = Image.open(f"{ART}/{name}.png").convert("RGBA")
            px = np.asarray(im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im)
            hgt, wid = px.shape[:2]
            l, t = round(x - y - wid / 2), round((x + y) / 2 - z - hgt * (1 - min(.45, wid / hgt / 4)))
            for j, i in zip(*np.nonzero(px[..., 3])):
                self.plot(l + i, t + j, tuple(int(v) for v in px[j, i, :3]))
        self.todo.append(paint)
        return self

    def slant(self, wide, z, high, front, side, top, mirror=False):
        """A block in the middle of its plot that's turned, so that you see its front nearly straight on and little of its side, or the same in a mirror. What's drawn on them is as for a box."""
        c, n = np.cos(TURN), np.sin(TURN)
        # Along its front and along its side, as [to the right, down] on the page.
        (ax, ay), (bx, by) = ((c + n) * wide, (c - n) * wide / 2), ((n - c) * wide, (c + n) * wide / 2)
        def paint():
            put = lambda i, j, ink: self.plot(-1 - i if mirror else i, j, ink)
            lx, ly = -ax / 2 + bx / 2, 24 - ay / 2 + by / 2                      # the corner at the left of its front, on the ground
            if top:
                for j in range(int(24 - ay - by) - 2, int(24 + ay + by) + 2):
                    for i in range(int(lx) - 2, int(-lx) + 3):
                        u, v = i + .5 - lx, j + .5 - ly
                        d = ax * by - ay * bx
                        p, q = (u * by - v * bx) / d, (ax * v - ay * u) / d
                        if 0 <= p < 1 and -1 <= q < 0:
                            ink_ = top(p * 42, (q + 1) * 42)
                            if ink_:
                                put(i, round(j - z - high), ink_)
            f, w = round(ax), round(-bx)
            for i in range(f + w):
                on = i < f
                skin = front if on else side
                foot_ = ly + (i + .5) / f * ay if on else ly + ay - (i - f + .5) / w * by
                a = i * 42 // f if on else 14 + (i - f) * 14 // w                # of its side there's room for one window
                for k in range(high):
                    ink_ = skin(a, k)
                    if ink_:
                        put(round(lx) + i, round(foot_ - z - k) - 1, ink_)
        self.todo.append(paint)
        return self


def wall(style, storey, look, seed, flip=False):
    """A storey of a drawn wall. What's black in it is glass, or was, and there are three windows side by side: light goes into some of them."""
    part = WALLS[style][storey * 11:storey * 11 + 11]
    part = part[:, ::-1] if flip else part
    black = (part == HOLE[0]).all(-1) | (part == HOLE[1]).all(-1)
    many = black.sum(1)
    rows = [z for z in range(11) if many[z] >= 9]
    lit = [dice(seed, n, "lit") < LIT[look] for n in range(3)]
    if LIT[look] and not any(lit):
        lit[int(dice(seed, "one") * 3)] = True
    bright, dim = [rgb(c) for c in PANES[look if look in PANES else "on"]]
    def skin(a, z):
        a, y = min(41, max(0, int(a))), 10 - int(z)
        if black[y, a] and y in rows:
            n = a // 14
            here = np.nonzero(black[rows[0]:rows[-1] + 1, n * 14:n * 14 + 14].any(0))[0]
            if lit[n]:
                return ink("ink", 1) if a % 14 == here[len(here) // 2] else dim if y > rows[len(rows) // 2] else bright
        return tuple(int(v) for v in part[y, a])
    return skin


def ivy(seed, high, thick):
    """Creepers down a wall from its top: `thick` is [from, to, how long], and elsewhere there's a fringe."""
    def skin(a, z):
        a, down = int(a), high - 1 - z
        long = 1.5 + dice(seed, a // 3, "fringe") * 5
        for p, q, far in thick:
            if p <= a < q:
                long = max(long, far * (.55 + .45 * dice(seed, a // 3, "long")) - 3 * dice(seed, a) - (3 if a in (p, q - 1) else 0))
        if down > long or (dice(seed, a, int(z), "gap") < .1 and down > 3):
            return None
        return ink("leaf", 1 + (dice(seed, a // 2, int(z) // 2) > .45) + (dice(seed, a // 3, int(z) // 3, "sun") > .6) + (dice(seed, a, int(z), "dot") > .9) - (down > long - 1.6))
    return skin


def foot(style, seed, door=None):
    """The ground floor: worn stone, what was a shop behind boards, a way in with a lamp, and green that comes up from the ground."""
    ramp, tone = (("brick", 1), ("stone", 3), ("stone", 4), ("brick", 0), ("stone", 3), ("slate", 1))[style]
    def skin(a, z):
        a, z = int(a), int(z)
        if z < 1 + dice(seed, a // 2, "moss") * 4:
            return ink("leaf", 1 + (dice(seed, a, z) > .5) + (dice(seed, a // 2, z // 2) > .6))
        if door is not None and door - 1 <= a < door + 9:
            return ink("ink", 0) if a in (door - 1, door + 8) or z == 10 else rgb("#ffd571") if z == 11 and a in (door + 3, door + 4) else rgb("#eba93b") if z < 10 and 2 < a - door < 6 else ink("wood", 1 + (a % 2))if z < 10 else ink(ramp, tone)
        if z >= 12:
            return ink("stone", 4 + (z == 13))
        for n, (p, q) in enumerate(((3, 14), (16, 26), (29, 39))):
            if p <= a < q and 3 <= z < 10 and not (door is not None and p < door + 9 and q > door - 1):
                return ink("ink", 0) if a in (p, q - 1) or z in (3, 9) else ink("wood", 1 + (dice(seed, n, z // 2) > .5)) if dice(seed, n, z // 2, "board") < .62 else ink("ink", 1)
        return ink(ramp, tone - (dice(seed, a // 3, z // 2) < .2) + (dice(seed, a, z) < .06))
    return skin


def flat(seed, tone=2):
    """A roof of old felt that moss is taking."""
    def top(a, b):
        green = dice(seed, int(a) // 6, int(b) // 6) * .6 + dice(seed, int(a) // 3, int(b) // 3) * .3 + dice(seed, int(a), int(b)) * .2
        return ink("leaf", 2 + (dice(seed, int(a) // 2, int(b) // 2) > .6) + (green > .85)) if green > .62 else ink("stone", tone - (dice(seed, int(a) // 4, int(b) // 4, "s") < .2))
    return top


# What stands on each of the roofs, as [piece, x, y]: things at the back first.
TOPS = {
    "ogbrick": ([("tarp", 17, 20), ("solar", 34, 34)], [("beds", 20, 18), ("barrels", 36, 34)]),
    "ogpanel": ([("solar", 16, 16), ("barrels", 38, 16), ("solar", 32, 36)], [("tent", 22, 24), ("crates", 38, 38)]),
    "ogstone": ([("bush0", 14, 16), ("tarp", 30, 30)], [("line", 20, 16), ("beds", 30, 34)]),
    "ogladder": ([("beds", 18, 16), ("table", 34, 34)], [("solar", 16, 18), ("line", 32, 32)]),
    "ogplaster": ([("tree2", 16, 18), ("crates", 36, 34)], [("barrels", 14, 14), ("tarp", 30, 30)]),
    "ogpatch": ([("tent", 18, 18), ("motor", 36, 36)], [("solar", 18, 14), ("tent", 30, 32)]),
}
ORDER = (5, 4, 3, 2, 1, 0, 6)  # which storey of the drawn wall each floor is, from the ground up, so that ivy comes higher up
SIDE, TURN = 40, .55                                                            # those that are turned: how wide they are, and how far
for n, (style, tops) in enumerate(TOPS.items()):
    awning = ("sheet", "tent", "cloth", "rust", "tent", "sheet")[n]
    for lie in ("", "l", "r"):                                                  # each stands as the streets do, or is turned to either side
        def block(name, z, high, left, right, top, more=0, lie=lie):
            s = name if isinstance(name, Town) else Town(name, CITY)
            return s.slant(SIDE + more, z, high, left, right, top, lie == "r") if lie else s.box(A - more / 2, A - more / 2, z, WIDE + more, WIDE + more, high, left, right, top)
        s = block(f"{style}{lie}-base", 0, 14, foot(n, f"{style} l", 12 + n * 3), shade(foot(n, f"{style} r")), flat(style))
        if not lie:
            s.box(12 + n * 3 - 2 + A, 45, 10, 12, 4, 1, bare(awning, 1), bare("ink", 1), bare(awning, 1))
        for k in range(STOREYS):
            for look in LOOKS:
                block(f"{style}{lie}-{look}-{k}", 0, 11, wall(n, ORDER[k], look, f"{style} {k} l"), shade(wall(n, ORDER[(k + 2) % 5], look, f"{style} {k} r", True)), flat(style))
        for k in range(STOREYS):                                                # which one it gets goes by how many floors it has
            side = (n + k) % 2
            s = block(f"{style}{lie}-roof-{k}", -22, 22, ivy(f"{style}{k}l", 22, [(0, 19, 23)] if side else [(30, 42, 11)]), shade(ivy(f"{style}{k}r", 22, [(3, 12, 12)] if side else [(22, 42, 24)])), None)
            block(s, 0, 2, bare("stone", 5, style), shade(bare("stone", 5, style)), bare("stone", 5, k), 2)
            block(s, 0, 2, lambda a, z: None, lambda a, z: None, flat(f"{style}{k}"), -2)
            for name, x, y in tops[k % 2]:
                if lie:                                                         # they stay as far from its middle, on a roof that lies another way
                    t, u, v = TURN if lie == "r" else -TURN, (x - 24) * .8, (y - 24) * .8
                    x, y = 24 + u * np.cos(t) - v * np.sin(t), 24 + u * np.sin(t) + v * np.cos(t)
                s.art(name, x, y, 2, lie == "r")

for way in "xy":                                                                # what joins two towers of one chat: a hanging bridge of planks from wall to wall, with creepers on it
    s = Town(f"og-gang-{way}")
    put = (lambda u, v: (u, v)) if way == "x" else (lambda u, v: (v, u))
    sag = lambda i: .22 * 1.5 * abs(i - 6.5) ** 1.4
    for i in range(14):
        (x, y), (w, d) = put(-34 + i * 5, -4), put(4, 8)
        if i != 8:
            s.box(x, y, sag(i), w, d, 1, bare("wood", 1), bare("wood", 0), bare("wood", 1 + i % 2, i, .2))
    for e in (-4, 4):
        for i in range(0, 13):
            s.bar((*put(-34 + i * 5, e), sag(i) + 7), (*put(-29 + i * 5, e), sag(i + 1) + 7), ink("wood", 0))
        for i in range(0, 14):
            s.bar((*put(-32 + i * 5, e), sag(i) - (dice(i, e) * 6 if i % 3 else 0)), (*put(-32 + i * 5, e), sag(i) + (0 if i % 3 else 7)), ink("wood", 0) if i % 3 == 0 else ink("leaf", 2 + i % 2))

# ---------- the data center: a bunker that still has power ----------

GAUGES = (("cpu", ("#2f6d74", "#54a0a0")), ("gpu", ("#8c2c22", "#d2553a")), ("ram", ("#36598a", "#5c8cc0")), ("disk", ("#8f6a22", "#cda12e")))
HOT = ("#dc6a24", "#f8a63c")


def block(seed, high, light, at):
    """Poured concrete with joints, stains and a strip of light, some of it dead."""
    def skin(a, z):
        a, z = int(a), int(z)
        if z < 1 + dice(seed, a // 2, "moss") * 5:
            return ink("leaf", 1 + (dice(seed, a, z) > .5) + (dice(seed, a // 2, z // 2) > .6))
        if at <= z < at + 2 and a % 7 > 1:
            return rgb(light) if dice(seed, "tube", a // 7) > .2 else ink("ink", 1)
        run = dice(seed, a // 2, "run")
        return ink("stone", 2) if a % 14 == 0 or z % 13 == 0 else ink("rust", 2) if run < .1 and z > high * .4 else ink("stone", 4 - (run > .8) - (dice(seed, a // 4, z // 3) < .2))
    return skin


for hot in ("", "-hot"):
    edge = HOT[1] if hot else "#ffd571"
    s = Town(f"ogpower{hot}", CITY)
    s.box(2, 2, 0, 44, 44, 4, bare("stone", 3, "pf", .3), shade(bare("stone", 3, "pg", .3)), bare("stone", 3))
    s.box(3, 3, 4, 42, 42, 26, block("pl", 26, edge, 23), shade(block("pr", 26, edge, 23)), flat("pt"))
    for i, (kind, inks) in enumerate(GAUGES):
        for level in range(7):
            s = Town(f"ogpower-{kind}{hot}-{level}", CITY, edge=False)
            def lamp(a, z, wide, level=level, inks=inks, hot=hot):
                if a < 1 or a >= wide - 1 or z < 1 or z >= 18:
                    return ink("ink", 0) if (int(a) + int(z)) % 5 else ink("rust", 1)
                row, on = int((z - 1) // 3), (z - 1) % 3 < 2 and 1 < a < wide - 2
                return ink("ink", 1) if not on else rgb((HOT if hot else inks)[int((z - 1) % 3 == 1)]) if row < level else ink("stone", 1)
            s.box(5.5 + i * 9.7, 44.5, 6.5, 8, .5, 19, lambda a, z, f=lamp: f(a, z, 8), lambda a, z: None)
            s.box(44.5, 38.6 - i * 6, 6.5, .5, 5, 19, lambda a, z: None, lambda a, z, f=lamp: f(a, z, 5))
for failed in (0, 1):
    for many in range(5):
        s = Town(f"ogpower-up-{many}-{failed}", CITY)
        edge = HOT[1] if failed else "#ffd571"
        pane = lambda i, a, z, many=many: rgb("#ffd571" if z > 5 else "#eba93b") if i < many else ink("ink", 1)
        cut = lambda skin, at: (lambda a, z: next((pane(i, a, z) if p + 1 <= a < q - 1 and 4 <= z < 9 else ink("ink", 0) for i, (p, q) in enumerate(at) if p <= a < q and 3 <= z < 10), None) or skin(a, z))
        s.box(3, 3, 0, 42, 42, 14, cut(block("u", 14, edge, 11), [(3.5 + i * 8.7, 10.5 + i * 8.7) for i in range(4)]), shade(cut(block("v", 14, edge, 11), [(5 + i * 6, 10 + i * 6) for i in range(4)][::-1])), flat("pt"))
for turn in (0, 1):                                                             # a fan that turns, panels, and creepers over the edge
    s = Town(f"ogpower-roof-{turn}", CITY)
    s.box(3, 3, -14, 42, 42, 14, ivy("pl", 14, [(0, 12, 15)]), shade(ivy("pr", 14, [(28, 42, 15)])))
    s.box(2, 2, 0, 44, 44, 2, bare("stone", 5), shade(bare("stone", 5)), flat("pz"))
    def blades(a, b, turn=turn):
        d, w = np.hypot(a, b), np.arctan2(b, a) + turn * np.pi / 6
        return ink("rust", 2) if d < 3 else ink("stone", 4 if np.sin(w) < 0 else 3) if d < 14.5 and np.mod(w, np.pi / 3) < .5 else ink("ink", 1)
    s.art("solar", 14, 12, 2).tube(31, 31, 2, 11, 2, bare("stone", 2), blades).art("bush1", 12, 36, 2)

# ---------- what falls and flies ----------

for n, (ramp, tone) in enumerate((("stone", 4), ("brick", 3), ("stone", 3))):
    skin = lambda t, ramp=ramp, tone=tone: bare(ramp, tone - t, n, .3)
    Town(f"og-chunk{n}").box(4, 5, 0, 7 + n, 6, 5, skin(0), skin(1), skin(-1)).box(6, 6, 5, 5, 4, 3 + n, skin(0), skin(1), skin(-1)).bar((8, 8, 8 + n), (9, 8, 13), ink("rust", 2))
for n in range(5):                                                              # a cloud of dust that spreads and thins out
    s = Town(f"og-dust{n}", edge=False)
    def cloud(s=s, n=n):
        for k in range(8):
            a, r = k * .8 + n, (3 + n * 3.4) * (.3 + dice(n, k) * .7)
            cx, cy, big = np.cos(a) * r * 1.5, 8 + np.sin(a) * r * .7 - n * 1.6 - k % 3, max(1.6, 5.4 - n * .7 - k % 3 * .8)
            for y in range(int(-big), int(big) + 1):
                for x in range(int(-big), int(big) + 1):
                    if x * x + y * y <= big * big and dice(n, k, x, y) > n * .14:
                        s.plot(round(cx + x), round(cy + y), ink("stone", 5 - (y > big * .2) - (x > big * .5)))
    s.todo.append(cloud)
for n, tips in enumerate((-2, 1)):
    s = Town(f"og-bird{n}", edge=False)
    s.todo.append(lambda s=s, tips=tips: [s.plot(x, 8 + (tips if abs(x) > 1 else 0) * (1 if abs(x) < 4 else 1.5) // 1, ink("ink", 1)) for x in range(-4, 5)])
