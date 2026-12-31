"""A tiny renderer for isometric pixel art.

A sprite is a list of simple solids. Each pixel asks which solid it hits first, so edges land on the same 2:1 steps
everywhere, light always comes from the same side, and every colour is from one palette. No smoothing at any point.

Units: one floor tile is 16 by 16 and draws 32 by 16 pixels. One unit up is one pixel. x runs down to the right on
screen, y down to the left, z up. So the faces we see are the top, the left one (towards y) and the right one (towards x).
"""
import sys

import numpy as np
from PIL import Image

TILE = 16
INK = "#15111d"
RAMPS = {  # dark to light. Shadows lean blue and lights lean yellow, so nothing looks grey or flat.
    "wood": "#2b1a20 #4a2a27 #6d3d2d #905236 #b27046 #d49a68",
    "oak": "#3d2622 #644029 #8d5f38 #b3824d #d2a56b #ecca94",
    "wall": "#1b2636 #28394c #354f64 #44677c #598398 #7ba9b8",
    "floor": "#15141c #1c1b25 #252430 #302f3c #3f3e4d #545363",
    "steel": "#22232f #383a49 #545767 #75798a #9ca1b0 #c9ced8",
    "navy": "#0f131f #192134 #26344e #385070 #53769b #8bb0cf",
    "moss": "#18231f #24352c #334a3a #456049 #5d7b5b #7f9b75",
    "leaf": "#13251f #1d3f2c #2c5e38 #478244 #74a850 #b0d06c",
    "amber": "#54291d #8b4722 #c5742e #eba349 #fbd07d #fff1c4",
    "paper": "#5d5868 #888190 #b5adb0 #d9d0c6 #efe7d9 #fffbf0",
    "red": "#3a1420 #641f29 #953030 #c24a3b #e0735a #f3a88a",
    "teal": "#10292f #194449 #256666 #3b8d86 #64b5a4 #a3dcc4",
    "plum": "#231832 #392650 #553a70 #775592 #9f7db4 #cbb0d6",
    "pink": "#4a2338 #7a3b55 #b25f7d #e08fa5 #f7b9c4 #ffe0e4",
    "sky": "#1c3354 #2b5a86 #3f8cba #68bde0 #9fe0f3 #d8f6fb",
    "glass": "#5f86a0 #83aabf #a9cbd8 #cbe4e9 #e6f4f3 #ffffff",
    "skin1": "#6b3a34 #96573f #c07d57 #dfa679 #f3c79c #fde3c2",
    "skin2": "#3a2023 #59322b #7c4a36 #9d6645 #bd865d #d9a97f",
    "black": "#0f0d16 #1a1722 #282430 #393442 #4f4957 #6d6673",
    "sand": "#6b5a3c #8f7a50 #b59a66 #d8bd84 #e9d6a2 #f6ebc8",
    "palm": "#1b3a28 #1f4a31 #2a5e35 #3a743a #538a40 #74a14b",
    "slab": "#4d463f #6a6157 #857a6c #a09382 #b9ac98 #d4c9b4",
    "tropic": "#3c6145 #517e54 #689861 #84b16f #a4c981 #cae19f",
    # The desert's own, chosen by what a thing is: the ground is pale and quiet, lanes and bridges are one warm earth family, small buildings and walls
    # are dull mud, and only the offices are bright: gold, turquoise, white, rose and cobalt.
    "dzground": "#a68b6c #b99e7c #ccb18d #ddc29c #e5cfac #edddbd",
    "dzway": "#4a3226 #654536 #825b46 #9e7258 #ba8c6c #d0a987",
    "dzmud": "#33241f #49352c #604739 #775a47 #8d6f59 #a5866d",
    "dzsage": "#5d5c3e #77764f #918f60 #aaa672 #bcb783 #cfca97",   # a garden
    "dzgold": "#4d220c #7e3b0c #b4610f #e28f17 #ffbd2e #ffe37c",
    "dzsand": "#76544c #a27a65 #c8a07c #dfc092 #edd4a6 #f9e8c0",
    "dzclay": "#280d1c #461624 #681f29 #8c2d2a #ae4430 #d0663e",   # mud brick
    "dzrose": "#3a1036 #611c48 #8d2c58 #b84468 #dd687c #f49894",   # rose plaster
    "dzlime": "#585670 #8a8698 #bcb6ba #e4ded6 #f8f4ea #ffffff",   # lime plaster
    "dztile": "#0c2c40 #0f4b5b #14706f #1f9688 #43bea3 #8fe3c4",   # glazed turquoise
    "dzblue": "#121338 #1b2156 #253479 #324d9e #4a72bf #73a0da",   # cobalt
    "dzwood": "#1d0f12 #33191a #4e2a1f #6d4026 #8e5a31 #ad7a45",
    "dzbrass": "#3c2110 #654013 #8f641a #bb8f26 #e3bb44 #fbe58a",
    "dzleaf": "#0e2624 #153a32 #20563a #317a3c #529a40 #92bf4e",
    "dzred": "#3b0f20 #651a2b #8f2633 #bb3b3b #da5c48 #f08b66",
    "dzsoil": "#2c2c1e #444028 #5e5532 #766b3e #8d824c #a5995e",    # watered ground
    "dzsun": "#5a2414 #8c3d13 #c06216 #e68a22 #f8b23c #ffd873",    # saffron
    "dzink": "#141232 #221e4e #332e70 #474295 #625fb8 #8a8bd6",    # indigo
    "shell": "#363a4e #5f657c #9197a9 #c3c6cf #e8e7e4 #ffffff",
    "flame": "#401a1c #76301f #ab4a21 #d96f2c #f29a4d #fccb8c",
    "foil": "#37210f #684315 #9c6a1d #cc9833 #eec45d #fff0ae",
    "solar": "#0b1030 #141d52 #1f2f7d #2f4aa8 #5577cf #9cb9f0",
    "dust": "#1a1826 #383548 #57546a #7a788b #a5a3b2 #d6d4dc",
    "frost": "#17324a #265676 #3f8bad #76c2d8 #b4e6ef #f2ffff",
    # under the sea: the towers' stone, iron, brass, old marble and copper gone green, what grows there, and the lights
    "deco": "#0e1d24 #18313a #274b54 #3b6a71 #5a8f91 #94c4ba",
    "iron": "#081318 #0f2027 #183038 #24454d #376169 #5b8c8e",
    "brass": "#2a1a14 #503219 #7f5421 #b57f2f #e2b04e #ffe295",
    "marble": "#22383d #3a5759 #5b7f7a #88a99d #b9cfbe #e7f1dc",
    "verdi": "#0c2a2b #154543 #22685f #37907e #67b99d #aee3c4",
    "wine": "#1d1118 #371b25 #592c35 #7f4346 #a5645c #cb9585",
    "silt": "#0c2427 #143639 #1f4e4d #326b66 #56908a #8dbfae",
    "kelp": "#06201c #0b322a #14503a #24704a #4a9a56 #8cc86a",
    "coral": "#2a1220 #5a1f38 #963650 #d25a5e #f29068 #ffc890",
    "tide": "#0c2c31 #174f53 #27817d #4dbdae #97ead2 #e2fff2",
    "lamp": "#231d1c #4a3420 #a06a28 #f0b04a #ffd884 #fff2c4",
    "neon": "#3a0f1a #7c1c28 #c92f34 #ff5442 #ff8d68 #ffd0b0",
    "cyan": "#0b3340 #14677a #22a9b4 #5fe9e0 #a9fbf0 #f0fffb",
    # and what tells its parts apart: towers of light, warm stone, small buildings of dull slate, plain dark stages, tunnels of pale glass, and ruins no lighter than the mud
    "lime": "#4a3d33 #6f5c49 #9a8262 #c4aa80 #e2cd9f #f8ebcb",
    "bronze": "#2c1912 #522f1c #7f4e2a #ab7039 #d09a55 #f0c888",
    "jade": "#2a4a42 #48746a #6d9e8c #98c5ab #c2e2c6 #e6f7e2",
    "claret": "#34141b #5e222c #8f353c #b9504e #d97f6e #f3b89f",
    "rose": "#45292d #6e464a #9b6c6a #c69890 #e4c2b2 #f8e6d8",
    "chalk": "#3d474a #667374 #929d98 #bcc5ba #dce2d3 #f6f7ea",
    "gun": "#17161c #2a282f #433f47 #625c63 #857e82 #b0a9a8",
    "slate": "#111c24 #1b2a34 #2a3c47 #3c515b #546b74 #7a9198",
    "deck": "#0e171e #162129 #202e37 #2c3c46 #3d505a #8fb4b8",
    "ruin": "#0b2029 #102c36 #193b44 #254c54 #356066 #4b7779",
    "moor": "#0d1f1f #142f2c #1f443c #2f5c4c #48785e #6b9a76",
    "violet": "#261a48 #4a2f8c #7f55dc #b085ff #d6bfff #f6efff",
    "marble": "#70748a #a6aabb #d2d5dd #ecedf0 #faf9f7 #ffffff",
    "gold": "#6b4512 #a06f1c #cf9a2e #ecc04f #ffe08a #fff4c9",
    "pane": "#1b3549 #2b5a77 #4a8dab #7fbdd2 #b7e2ec #f0fbfb",
    "aqua": "#0e4650 #137078 #1f9c98 #4cc6b6 #90e4d1 #d9faf0",
    "verd": "#12332a #1a5037 #2a7440 #4a9a48 #7fc04e #bfe06c",
    "bloom": "#5c1d4a #932a69 #ca3f8b #ea6cab #f8a4ca #ffdbe9",
    "flag": "#87775f #a8977b #c5b494 #dacbad #ebdec4 #f8f0dd",
    "ash": "#2c282a #433d3c #5b534f #756b63 #918577 #ada08d",
    "rust": "#331a1b #58291f #83412a #ad6139 #cc8853 #e5b382",
    "solar": "#10223d #193860 #25558c #3c7db8 #74b0d9 #bde0f1",
    "cast": "#3a393f #535258 #706e73 #8e8c8f #adaaaa #cdc9c4",
}
PAL = {k: [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in v.split()] for k, v in RAMPS.items()}
TOP, LEFT, RIGHT = 0, 1, 2
LIT = {TOP: 4, LEFT: 3, RIGHT: 2}  # which step of a ramp each face starts from
NAMES = list(RAMPS)


def noise(*v):
    """0 to 1, the same every time for the same numbers."""
    h = np.full(np.broadcast(*v).shape, 2166136261, dtype=np.uint64)
    for a in v:
        h = ((h ^ (np.asarray(a).astype(np.int64) & 0xffff).astype(np.uint64)) * np.uint64(16777619)) & np.uint64(0xffffffff)
        h ^= h >> np.uint64(13)
    return (h & np.uint64(1023)).astype(float) / 1023


# ---------- surfaces: how many steps lighter or darker a point is ----------

def plain(f, x, y, z):
    return np.zeros(x.shape, int)


def grain(f, x, y, z):
    """Wood: a few darker streaks along the longer way."""
    along, across = (x, y) if f == TOP else ((x if f == LEFT else y), z)
    return -(noise(np.floor(along / 7 + noise(np.floor(across)) * 5), np.floor(across)) > .8).astype(int)


def screen(kind):
    """What's on a monitor: lines of code, a chart, or nothing."""
    def f_(f, x, y, z):
        a = np.floor(x if f == LEFT else y)
        b = np.floor(z)
        if kind == "code":
            return np.where((b % 2 == 0) & (noise(np.floor(a / 2), b) > .35), 3, 0)
        return np.where(b % 7 < 1 + noise(np.floor(a / 2), 3) * 6, 2, 0) * (np.floor(a) % 2 == 0)
    return f_


def next_to(a, dy, dx, fill):
    """The same picture moved by a pixel, so each one can look at its neighbour."""
    b = np.full(a.shape, fill)
    H, V = a.shape
    b[max(0, -dy):H - max(0, dy), max(0, -dx):V - max(0, dx)] = a[max(0, dy):H - max(0, -dy), max(0, dx):V - max(0, -dx)]
    return b


# ---------- solids ----------

class Sprite:
    def __init__(self, name, foot=(1, 1), outline=True):
        self.name, self.foot, self.outline, self.parts, self.dots = name, foot, outline, [], []

    def box(self, x, y, z, w, d, h, ramp, tex=plain, lit=0, faces=None, line=True):
        """`faces` gives a face its own (ramp, surface, steps), such as a monitor's screen."""
        self.parts.append(("box", (x, y, z, x + w, y + d, z + h), ramp, tex, lit, faces or {}, line))
        return self

    def tube(self, x, y, z, r, h, ramp, tex=plain, lit=0, top=None, taper=0):
        self.parts.append(("tube", (x, y, z, r, h, top or r), ramp, tex, lit, {}, True))
        return self

    def ball(self, x, y, z, r, ramp, lit=0, ry=None, rz=None, tex=plain, line=True, half=False, skin=None):
        """`half` leaves only what's above its middle, a dome. `skin(x, y, z)` gives (where, which ramp, steps) for what's on it, such as glass between its ribs."""
        self.parts.append(("dome" if half else "ball", (x, y, z, r, ry or r, rz or r), ramp, tex, lit, {"skin": skin} if skin else {}, line))
        return self

    def prism(self, points, z, h, ramp, lit=0, skin=None, smooth=False, line=True):
        """Any convex outline standing upright, for round and faceted buildings. `skin(wall, along, length, z)` says where a wall
        has windows, and their colour and steps. `smooth` is one long curved wall, otherwise every side is its own."""
        xs, ys = zip(*points)
        self.parts.append(("prism", (min(xs), min(ys), z, max(xs), max(ys), z + h), ramp, plain, lit, {"points": points, "skin": skin, "smooth": smooth}, line))
        return self

    def dot(self, x, y, z, ramp, step):
        """One pixel, painted last: an eye, a light, a handle."""
        self.dots.append((x, y, z, ramp, step))
        return self

    def add(self, other, x=0, y=0, z=0):
        for kind, g, *rest in other.parts:
            g = (g[0] + x, g[1] + y, g[2] + z, *((g[3] + x, g[4] + y, g[5] + z) if kind == "box" else g[3:]))
            self.parts.append((kind, g, *rest))
        self.dots += [(a + x, b + y, c + z, *r) for a, b, c, *r in other.dots]
        return self

    def turned(self, name=None):
        """The same thing against the other wall: x and y change places."""
        s = Sprite(name or self.name, self.foot[::-1], self.outline)
        swap = {LEFT: RIGHT, RIGHT: LEFT, TOP: TOP}
        for kind, g, ramp, tex, lit, faces, line in self.parts:
            t = lambda f, x, y, z, tex=tex: tex(swap[f], y, x, z)
            if kind == "box":
                g = (g[1], g[0], g[2], g[4], g[3], g[5])
            elif kind == "tube":
                g = (g[1], g[0], *g[2:])
            else:
                g = (g[1], g[0], g[2], g[4], g[3], g[5])
            fs = {swap[f]: (r, (lambda f2, x, y, z, t2=t2: t2(swap[f2], y, x, z)), n) for f, (r, t2, n) in faces.items()}
            s.parts.append((kind, g, ramp, t, lit, fs, line))
        s.dots = [(b, a, *r) for a, b, *r in self.dots]
        return s

    def draw(self):
        """(image, x and y of the floor point 0, 0, 0 in it)"""
        size = []
        for kind, g, *_ in self.parts:  # just enough room for every solid, plus the outline
            x0, y0, z0, x1, y1, z1 = g if kind in ("box", "prism") else (g[0] - g[3], g[1] - g[3], g[2], g[0] + g[3], g[1] + g[3], g[2] + g[4]) if kind == "tube" else (
                g[0] - g[3], g[1] - g[4], g[2] - g[5], g[0] + g[3], g[1] + g[4], g[2] + g[5])
            size.append((max(x1 - y0, y1 - x0), z1 - (x0 + y0) / 2, (x1 + y1) / 2 - z0))
        W, up, down = (int(max(v)) + 4 for v in zip(*size))
        sx, sy = np.meshgrid(np.arange(-W, W) + .5, np.arange(-up, max(down, 4)) + .5)
        near = np.full(sx.shape, -1e9)
        ramp, step, part, face = (np.full(sx.shape, -1) for _ in range(4))
        lines = np.zeros(sx.shape, bool)
        for i, (kind, g, name, tex, lit, faces, line) in enumerate(self.parts):
            with np.errstate(all="ignore"):
                if kind == "box":
                    x0, y0, z0, x1, y1, z1 = g
                    ends = np.stack([z1 + sy, y1 + sx / 2, x1 - sx / 2])  # where the line of sight leaves by each face
                    h, f = ends.min(0), ends.argmin(0)
                    hit = h > np.maximum(np.maximum(x0 - sx / 2, y0 + sx / 2), z0 + sy) + 1e-6
                    shade = np.choose(f, [LIT[TOP], LIT[LEFT], LIT[RIGHT]])
                elif kind == "prism":
                    a, b, pts = sx / 2, -sx / 2, faces["points"]
                    side, low, wall, turn = np.full(sx.shape, 1e9), np.full(sx.shape, -1e9), np.zeros(sx.shape, int), np.zeros(sx.shape)
                    for e, ((px, py), (qx, qy)) in enumerate(zip(pts, pts[1:] + pts[:1])):
                        far = np.hypot(qx - px, qy - py)
                        nx, ny = (qy - py) / far, (px - qx) / far  # straight out from this side. Points go round from +x to +y
                        lean, off = nx + ny, nx * px + ny * py - nx * a - ny * b
                        if abs(lean) < 1e-9:
                            low = np.where(off < 0, 1e9, low)
                        elif lean > 0:
                            m = off / lean < side
                            side, wall, turn = np.where(m, off / lean, side), np.where(m, e, wall), np.where(m, (ny - nx) / 2 ** .5, turn)
                        else:
                            low = np.maximum(low, off / lean)
                    h = np.minimum(side, g[5] + sy)
                    hit = h > np.maximum(low, g[2] + sy) + 1e-6
                    f = np.where(h < side, TOP, LEFT)
                    shade = np.where(h < side, 4, np.select([turn > .55, turn > .2, turn > -.35], [3, 4, 3], 2) if faces["smooth"] else np.select([turn > .6, turn > -.2, turn > -.5], [3, 4, 3], 2))
                elif kind == "tube":
                    cx, cy, z0, r, tall, r2 = g
                    a, b = sx / 2 - cx, -sx / 2 - cy
                    side = (-(a + b) + np.sqrt((a + b) ** 2 - 2 * (a * a + b * b - r * r))) / 2
                    h = np.minimum(side, z0 + tall + sy)
                    lo = np.maximum((-(a + b) - np.sqrt((a + b) ** 2 - 2 * (a * a + b * b - r * r))) / 2, z0 + sy)
                    hit = np.isfinite(side) & (h > lo)
                    top = h < side
                    turn = (h + b - (h + a)) / (2 * r)  # -1 at the right edge, 1 at the left
                    f = np.where(top, TOP, LEFT)
                    shade = np.where(top, 4, np.select([turn > .45, turn > -.25], [3, 3], 2) + (np.abs(turn - .3) < .12))
                else:
                    cx, cy, cz, rx, ry, rz = g
                    a, b, c = sx / 2 - cx, -sx / 2 - cy, -sy - cz
                    A, B = 1 / rx ** 2 + 1 / ry ** 2 + 1 / rz ** 2, 2 * (a / rx ** 2 + b / ry ** 2 + c / rz ** 2)
                    C = a * a / rx ** 2 + b * b / ry ** 2 + c * c / rz ** 2 - 1
                    h = (-B + np.sqrt(B * B - 4 * A * C)) / (2 * A)
                    hit = np.isfinite(h) & ((h - sy >= cz) | (kind == "ball"))
                    nx, ny, nz = (h + a) / rx, (h + b) / ry, (h + c) / rz
                    glow = nz * .75 + ny * .5 - nx * .15
                    f = np.where(nz > .5, TOP, LEFT)
                    shade = np.select([glow > .85, glow > .3, glow > -.15], [4, 3, 2], 1)
                hit &= h > near + (1e-6 if kind == "box" else 0)
            x, y, z = h + sx / 2, h - sx / 2, h - sy
            for k in (TOP, LEFT, RIGHT):
                m = hit & (f == k)
                if m.any():
                    r, t, n = faces.get(k, (name, tex, lit))
                    ramp[m] = NAMES.index(r)
                    step[m] = shade[m] + n + t(k, x[m], y[m], z[m])
            if kind == "prism" and faces["skin"]:
                pts, so_far = faces["points"], 0
                sides = [np.hypot(q[0] - p[0], q[1] - p[1]) for p, q in zip(pts, pts[1:] + pts[:1])]
                for e, (p, far) in enumerate(zip(pts, sides)):
                    m = hit & (f == LEFT) & (wall == e)
                    if m.any():
                        along = np.hypot(x[m] - p[0], y[m] - p[1])
                        on, name2, more = faces["skin"](0 if faces["smooth"] else e, along + (so_far if faces["smooth"] else 0), sum(sides) if faces["smooth"] else far, z[m])
                        ramp[m], step[m] = np.where(on, name2, ramp[m]), np.where(on, shade[m] + more, step[m])
                    so_far += far
            if kind in ("ball", "dome") and faces:
                on, name2, more = faces["skin"](x[hit], y[hit], z[hit])
                ramp[hit], step[hit] = np.where(on, name2, ramp[hit]), np.where(on, shade[hit] + more, step[hit])
            near[hit], part[hit], face[hit], lines[hit] = h[hit], i, f[hit], line
        full = part >= 0
        # A light edge where a top meets a side, and a dark line where one thing stands in front of another.
        edge = (face == TOP) & lines & (next_to(part, 1, 0, -1) == part) & (next_to(face, 1, 0, -1) != TOP)
        shadow = np.zeros(full.shape, bool)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            shadow |= full & (next_to(near, dy, dx, -1e9) > near + 2.2) & (next_to(part, dy, dx, -1) != part) & next_to(lines, dy, dx, False)
        step = np.clip(step + edge, 0, 5)
        step = np.where(shadow, np.maximum(step - 2, 0), step)
        rgb = np.zeros((*full.shape, 4), np.uint8)
        table = np.array([PAL[k] for k in NAMES], np.uint8)
        rgb[full, :3], rgb[full, 3] = table[ramp[full], step[full]], 255
        if self.outline:
            around = np.zeros(full.shape, bool)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                around |= next_to(full, dy, dx, False)
            rgb[around & ~full] = (*[int(INK[i:i + 2], 16) for i in (1, 3, 5)], 255)
        for x, y, z, name, n in self.dots:
            rgb[int(np.floor((x + y) / 2 - z)) + up, int(np.floor(x - y)) + W] = (*PAL[name][n], 255)
        ys, xs = np.nonzero(rgb[..., 3])
        t, l = ys.min(), xs.min()
        return Image.fromarray(rgb[t:ys.max() + 1, l:xs.max() + 1]), (int(W - l), int(up - t))


def pack(groups, width=512):
    """One picture with every sprite in it, one group below the other, and where each one is: {name: [x, y, w, h, foot x, foot y, tiles x, tiles y]}"""
    seen = set()
    twice = sorted({s.name for sprites in groups for s in sprites if s.name in seen or seen.add(s.name)})
    if twice:
        sys.exit(f"Two sprites each are called {', '.join(twice)}")  # such as those of two biomes: one would take the other's place
    drawn, where, y = [], {}, 1
    for sprites in groups:
        x, row = 1, 0
        for s, im, foot in sorted(((s, *s.draw()) for s in sprites), key=lambda d: -d[1].height):
            if x + im.width + 1 > width:
                x, y, row = 1, y + row + 1, 0
            where[s.name] = [x, y]
            drawn.append((s, im, foot))
            x, row = x + im.width + 1, max(row, im.height)
        y += row + 1
    sheet = Image.new("RGBA", (width, y))
    for s, im, (ax, ay) in drawn:
        sheet.paste(im, tuple(where[s.name]))
        where[s.name] += [im.width, im.height, ax, ay, *s.foot]
    return sheet, dict(sorted(where.items()))
