"""Draws straight things face by face in the inks of the wasteland's map, dot by dot, so that they look like what stands there: sheets of tin, planks, windows and rust with hard edges.
A tile is 16 long, x goes down to the right, y down to the left and z up."""
import numpy as np
from PIL import Image

from tiles import keep
from wastecut import RAMPS

INK = (*RAMPS["ink"][0], 255)


def dice(*seed):
    """Always the same number from 0 to 1 for the same words and numbers."""
    h = 2166136261
    for c in " ".join(map(str, seed)):
        h = (h ^ ord(c)) * 16777619 & 0xffffffff
    h = (h ^ h >> 15) * 2246822519 & 0xffffffff
    return (h ^ h >> 13) / 2 ** 32


def ink(ramp, tone):
    all_ = RAMPS[ramp]
    return all_[max(0, min(len(all_) - 1, int(tone)))]


class Dots:
    """One picture. Faces are painted in the order they come, so what's nearest comes last. A skin is `(a, z) => colour`, with `a` along the wall from its left end on the page and `z` up."""

    def __init__(self, name, foot=(1, 1), size=130, edge=True):
        self.name, self.foot, self.size, self.edge, self.todo = name, foot, size, edge, []
        keep(self)

    def plot(self, sx, sy, c):
        if c is not None and 0 <= sx + self.size < 2 * self.size and 0 <= sy + self.size * 1.5 < 2 * self.size:
            self.px[int(sy + self.size * 1.5), int(sx + self.size)] = (*c, 255)

    def box(self, x, y, z, w, d, h, left, right=None, top=None):
        """A block with its back corner there. `left` is its wall towards y, `right` that towards x, and `top` is `(a, b) => colour`."""
        def paint():
            X, Y = x + w, y + d
            if top:
                for sy in range(int((x + y) / 2 - z - h), int((X + Y) / 2 - z - h) + 1):
                    for sx in range(int(x - Y), int(X - y) + 1):
                        a, b = (sy + .5 + z + h) + (sx + .5) / 2 - x, (sy + .5 + z + h) - (sx + .5) / 2 - y
                        if 0 <= a < w and 0 <= b < d:
                            self.plot(sx, sy, top(a, b))
            for sx in range(int(x - Y), int(X - Y)):
                foot = (sx + .5 + 2 * Y) / 2
                for up in range(int(h)):
                    self.plot(sx, int(np.floor(foot - z)) - 1 - up, left(sx + .5 + Y - x, up))
            for sx in range(int(X - Y), int(X - y)):
                foot = (2 * X - sx - .5) / 2
                for up in range(int(h)):
                    self.plot(sx, int(np.floor(foot - z)) - 1 - up, (right or left)(sx + .5 - (X - Y), up))
        self.todo.append(paint)
        return self

    def tube(self, x, y, z, r, h, skin, top=None):
        """Something round, whose skin has `a` round it from the left to the right."""
        def paint():
            R = r * 1.414
            for sx in range(int(-R), int(R) + 1):
                u = np.clip(sx / R, -1, 1)
                deep = R / 2 * np.sqrt(1 - u * u)
                if top:
                    for sy in range(int(round(-deep)), int(round(deep)) + 1):
                        self.plot(x - y + sx, (x + y) / 2 - z - h + sy, top(sx, sy * 2))
                for up in range(int(h)):
                    self.plot(x - y + sx, int(round((x + y) / 2 - z + deep)) - up, skin(np.arcsin(u) * r, up))
        self.todo.append(paint)
        return self

    def bar(self, a, b, c, wide=1):
        """A straight bar from one place to another."""
        def paint():
            (p, q), (s, t) = [(x - y, (x + y) / 2 - z) for x, y, z in (a, b)]
            n = int(max(abs(s - p), abs(t - q))) + 1
            for k in range(n + 1):
                for i in range(wide):
                    self.plot(round(p + (s - p) * k / n) + i, round(q + (t - q) * k / n), c)
        self.todo.append(paint)
        return self

    def art(self, name, x, y, z, change=None, flip=False):
        """One of the map's own pieces, with its foot there."""
        def paint():
            from wastecut import HERE
            im = Image.open(f"{HERE}/wasteart/{name}.png").convert("RGBA")
            px = np.asarray(im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im)
            hgt, wid = px.shape[:2]
            l, t = round(x - y - wid / 2), round((x + y) / 2 - z - hgt * (1 - min(.45, wid / hgt / 4)))
            for j, i in zip(*np.nonzero(px[..., 3])):
                self.plot(l + i, t + j, tuple(int(v) for v in px[j, i, :3]))
        self.todo.append(paint)
        return self

    def draw(self):
        s = self.size
        self.px = np.zeros((2 * s, 2 * s, 4), np.uint8)
        for paint in self.todo:
            paint()
        full = self.px[..., 3] > 0
        if self.edge:
            near = np.zeros_like(full)
            for n, axis in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
                near |= np.roll(full, n, axis)
            self.px[near & ~full] = INK
        ys, xs = np.nonzero(self.px[..., 3])
        t, l = ys.min(), xs.min()
        return Image.fromarray(self.px[t:ys.max() + 1, l:xs.max() + 1]), (int(s - l), int(s * 1.5 - t))


# ---------- skins ----------

SHEETS = (("rust", 2), ("earth", 2), ("rock", 2), ("rust", 1), ("green", 1), ("rock", 3), ("earth", 1), ("blue", 0), ("rust", 2))


def tin(seed, dim=0, high=11, sheets=SHEETS, wide=9):
    """Sheets of corrugated tin side by side, each another colour and not as high as the next, with rust that runs down from its nails."""
    def skin(a, z):
        n, m = int(a // wide), a % wide
        ramp, tone = sheets[int(dice(seed, n, "sheet") * len(sheets))]
        if m < 1:
            return ink("ink", 1)
        t = tone + dim - (int(a) % 3 == 0)
        if z >= high - 1:
            t += 1
        run = dice(seed, n, int(m) // 2, "run")
        if run < .3 and z < high * run * 3.2:
            ramp, t = "rust", 1 + dim + (int(a) % 3 != 0)
        if dice(seed, int(a) // 2, int(z) // 2, "spot") < .05:
            t -= 1
        return ink(ramp, t)
    return skin


def planks(seed, dim=0, by=3, ramp="wood"):
    """Boards on top of one another, with gaps and joints."""
    def skin(a, z):
        n, m = int(z // by), z % by
        joint = int(dice(seed, n, "joint") * 14)
        if m < 1 or int(a) % 17 == joint:
            return ink("ink", 1) if m < 1 else ink(ramp, 0)
        return ink(ramp, 1 + dim + (dice(seed, n, int(a + 17 - joint) // 17) > .5) - (dice(seed, int(a) // 3, n, "grain") < .15))
    return skin


def bare(ramp, tone, seed=0, stains=.1, by=3):
    """One colour with stains, which are darker, and a few lighter spots."""
    return lambda a, z: ink(ramp, tone - (dice(seed, int(a) // by, int(z) // 2, "stain") < stains) + (dice(seed, int(a) // 2, int(z), "light") < stains / 4))


def boards(seed, tone=1, ramp="wood"):
    """A floor of boards, for the top of something."""
    return lambda a, b: ink("ink", 1) if int(a) % 5 == 0 else ink(ramp, tone + (dice(seed, int(a) // 5, int(b) // 11) > .6) - (dice(seed, int(a), int(b) // 2) < .06))


def lids(seed, sheets=SHEETS, tone=1):
    """A roof of tin sheets that lie over one another."""
    def top(a, b):
        ramp, t = sheets[int(dice(seed, int(a) // 11, int(b) // 14) * len(sheets))]
        return ink("ink", 1) if int(b) % 14 == 0 or int(a) % 11 == 0 else ink(ramp, t + tone - (int(a) % 3 == 0) - (dice(seed, int(a) // 3, int(b) // 3, "r") < .12))
    return top


# What shines from a window, and whether anything does, for each look. `on2` and `on3` have fewer lit.
LIT = {"on": 1, "on2": .55, "on3": .65, "red": 1, "calm": .4, "off": 0}
PANES = {"on": ("#ffd571", "#eba93b"), "red": ("#ff5442", "#c23a30"), "calm": ("#eba93b", "#8f6e42"), "off": ("#241f22", "#15111d")}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def windows(skin, look, seed, spots, z0=3, z1=8, frame=("ink", 0)):
    """That wall with windows in it, at `spots`, each [from, to]. Some have a board nailed over them."""
    bright, dark = [rgb(c) for c in PANES[look if look in PANES else "on"]]
    def out(a, z):
        for n, (p, q) in enumerate(spots):
            if p - 1 <= a < q + 1 and z0 - 1 <= z <= z1:
                if a < p or a >= q or z < z0 or z >= z1:
                    return ink(*frame)
                on = dice(seed, n, look, "lit") < LIT[look]
                if dice(seed, n, "board") < .3 and abs((z - z0) - (a - p) * (z1 - z0) / (q - p)) < 1:
                    return ink("wood", 2)
                if not on:
                    return ink("ink", int(z - z0 > 2))
                return bright if z - z0 >= (z1 - z0) / 2 or (int(a) + int(z)) % 2 else dark
        return skin(a, z)
    return out
