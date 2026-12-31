"""The city: streets, and office buildings put together from a ground floor, one floor for the main agent and each subagent, and a roof."""
import numpy as np
from PIL import Image

from engine import LEFT, NAMES, PAL, RIGHT, TOP, Sprite, noise
from tiles import both, keep

A, B = 3, 45   # a building fills this much of its 3 by 3 tiles
FLOOR = 11     # how high one floor is


# ---------- the ground ----------

def tile(name, ramp, tex, lit=-1):
    keep(Sprite(name, outline=False).box(0, 0, -1, 16, 16, 1, ramp, tex, lit, line=False))


rough = lambda x, y: -(noise(np.floor(x), np.floor(y), 3) > .93).astype(int)
tile("road", "floor", lambda f, x, y, z: rough(x, y), -1)
tile("road-x", "floor", lambda f, x, y, z: np.where((y > 15) & (np.floor(x) % 8 < 4), 3, rough(x, y)), -1)  # the middle line, along x
tile("road-y", "floor", lambda f, x, y, z: np.where((x > 15) & (np.floor(y) % 8 < 4), 3, rough(x, y)), -1)
tile("zebra-x", "floor", lambda f, x, y, z: np.where((np.floor(y) % 4 < 2) & (x > 4) & (x < 12), 3, rough(x, y)), -1)
tile("zebra-y", "floor", lambda f, x, y, z: np.where((np.floor(x) % 4 < 2) & (y > 4) & (y < 12), 3, rough(x, y)), -1)
keep(Sprite("pave", outline=False).box(0, 0, -1, 16, 16, 2, "steel", lambda f, x, y, z: np.where(f == TOP, -1 * ((np.floor(x) % 8 == 0) | (np.floor(y) % 8 == 0)), 0), -2, line=False))
keep(Sprite("grass", outline=False).box(0, 0, -1, 16, 16, 2, "moss", lambda f, x, y, z: (noise(np.floor(x), np.floor(y)) > .9) * 1, -1, line=False))
keep(Sprite("dirt", outline=False).box(0, 0, -1, 16, 16, 2, "wood", lambda f, x, y, z: (noise(np.floor(x / 2), np.floor(y)) > .8) * -1, -2, line=False))


SUNK = 5  # how many pixels water in a city lies below the ground round it


class Pond(Sprite):
    """The water, seen lower down: what's left above it at the back is the side of the hole."""

    def draw(self):
        im, at = super().draw()
        a = np.array(im)
        full = a[..., 3] > 0
        low = np.zeros_like(full)
        low[SUNK:] = full[:-SUNK]
        lip = full & ~np.vstack([np.zeros_like(full[:1]), full[:-1]])
        a[full & ~low, :3] = PAL["wood"][1]
        a[lip, :3] = PAL["wood"][3]
        return Image.fromarray(a), at


class Bank:
    """The sides of a lake along one tile of its water, to lay over that tile. `dry` says which of the tiles behind it, towards -x (1), -y (2)
    and both (4), aren't water."""

    def __init__(self, dry):
        self.name, self.foot, self.dry = f"bank-{dry}", (1, 1), dry

    def draw(self):
        a = np.zeros((16, 32, 4), np.uint8)
        for row in range(16):
            for col in range(32):
                x, y = row + .5 + (col - 15.5) / 2, row + .5 - (col - 15.5) / 2
                if not (0 < x < 16 and 0 < y < 16):
                    continue
                for down in range(1, SUNK + 1):  # along the line of sight, to the water
                    u, v = x - down, y - down
                    if self.dry & {(False, False): 0, (True, False): 1, (False, True): 2, (True, True): 4}[u < 0, v < 0]:
                        side = RIGHT if u < v else LEFT
                        a[row, col] = (*PAL["wood"][3 if down == 1 else 1 if side == RIGHT else 2], 255)
                        break
        ys, xs = np.nonzero(a[..., 3])
        return Image.fromarray(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]), (int(16 - xs.min()), int(-ys.min()))


keep(Pond("pond", (2, 2), outline=False).ball(16, 16, 1, 14, "navy", ry=11, rz=.6, lit=0, line=False).ball(18, 14, 1.3, 8, "navy", ry=5, rz=.5, lit=1, line=False))


# ---------- buildings ----------

# Ten looks, told apart by colour, by how the windows are cut and by what's on the roof. Five are square, so that sections over the
# street can join them into one bigger building. The others are round or faceted. No wall is plain red or green: windows use those to say something.
STYLES = {  # wall and its steps, trim, windows (width, gap, height), the light at work, how far it's set in, what's on the roof
    "glass": ("navy", 0, "steel", (6, 1, 8), "sky", 0, "mast"),
    "brick": ("wood", 0, "paper", (4, 4, 6), "paper", 0, "tank"),
    "white": ("paper", 0, "steel", (7, 0, 5), "sky", 0, "helipad"),
    "sand": ("paper", -1, "teal", (3, 3, 11), "glass", 2, "crown"),
    "stone": ("steel", 0, "black", (2, 4, 11), "paper", 0, "dish"),
}


def looks(light):
    """How a floor's windows are lit, as (colour, steps) for a number from 0 to 1."""
    lit = {"amber": 0, "sky": -1, "glass": -2, "paper": -1}[light]
    on = lambda v: ("amber", 0) if v > .93 else (light, lit + (v > .62)) if v > .3 else ("navy", -1)
    return {"on": on, "on2": on, "on3": on,                                    # somebody is at work. Three, so floors above each other differ
            "off": lambda v: (light, lit - 1) if v > .93 else ("navy", -1),    # quiet, or finished
            "red": lambda v: ("red", 1 if v > .4 else 0),                      # this one needs you, or stopped
            "calm": lambda v: ("leaf", 1 if v > .4 else 0)}                    # done, your turn


def windows(s, z, cut, lo, hi, at, look, seed, sides=(LEFT, RIGHT)):
    """A row from `lo` to `hi` on the walls at `at`, on each of the two sides we see."""
    w, gap, h = cut
    n = int((hi - lo - 1 + gap) // (w + gap))
    start = lo + (hi - lo - n * (w + gap) + gap) / 2
    for i in range(n):
        a = start + i * (w + gap)
        for side in sides:
            r, k = look(float(noise(i + int(lo), seed + 7 * (side == RIGHT))))
            s.box(*((a, at, z, w, .1, h) if side == LEFT else (at, a, z, .1, w, h)), r, lit=k + (side == RIGHT), line=False)


def on_roof(s, kind):
    if kind == "mast":
        s.box(12, 12, 2, 22, 22, 6, "navy", lit=0).box(22, 22, 8, 2, 2, 18, "steel", lit=0).dot(23, 23, 27, "red", 4).dot(23.5, 22.5, 27, "red", 4)
    elif kind == "tank":
        for x, y in ((11, 11), (21, 11), (11, 21), (21, 21)):
            s.box(x, y, 2, 1.4, 1.4, 5, "black", lit=1)
        s.tube(16.7, 16.7, 7, 8, 10, "wood", lambda f, x, y, z: -1 * (np.floor(z) % 4 == 0), 0).tube(16.7, 16.7, 17, 8.4, 1.5, "oak", lit=1).tube(16.7, 16.7, 18.5, 5, 1.5, "oak", lit=1)
        s.box(31, 12, 2, 9, 9, 6, "steel", lit=0)
    elif kind == "helipad":
        ring = lambda x, y: np.abs(np.hypot(x - 24, y - 24) - 13) < 1
        letter = lambda x, y: ((np.abs(x - 24) < 6) & (np.abs(np.abs(y - 24) - 4) < 1.2)) | ((np.abs(x - 24) < 1.2) & (np.abs(y - 24) < 4))
        s.tube(24, 24, 2, 17, 3, "floor", lambda f, x, y, z: np.where((f == TOP) & (ring(x, y) | letter(x, y)), 4, 0), 0)
    elif kind == "crown":
        for k, r in enumerate((17, 13, 9, 5)):
            s.box(24 - r, 24 - r, 2 + 5 * k, 2 * r, 2 * r, 5, "teal", lit=-(k % 2))
        s.box(23.3, 23.3, 22, 1.4, 1.4, 6, "paper", lit=0)
    elif kind == "dish":
        s.box(7, 27, 2, 15, 13, 7, "steel", lit=0).box(27, 27, 2, 13, 13, 7, "steel", lit=0).tube(14.5, 33.5, 9, 4, .6, "black", lit=1).tube(33.5, 33.5, 9, 4, .6, "black", lit=1)
        s.box(21, 13, 2, 3, 3, 8, "black", lit=1).ball(22.5, 14.5, 15, 8, "paper", rz=7, lit=0).ball(24, 16, 16, 6, "steel", rz=5, lit=-1)


door = lambda s, y: s.box(20, y, 0, 3.6, .1, 10, "glass", lit=0, line=False).box(24.4, y, 0, 3.6, .1, 10, "glass", lit=0, line=False)
STREET = 7 * 16 - (B - A)  # from one block's wall to the next one's
for i, (style, (wall, lit, trim, cut, light, inset, top)) in enumerate(STYLES.items()):
    lo, hi, shade, glow = A + inset, B - inset, -2 if trim in ("steel", "paper") else -1, -1 if light == "sky" else -2
    far, wide = hi + STREET + 2 * inset, hi - lo
    for k, (state, look) in enumerate(looks(light).items()):
        z, seed = (FLOOR - cut[2]) / 2 + (cut[2] < FLOOR) * .5, i * 50 + k * 17
        s = Sprite(f"{style}-{state}", (3, 3)).box(lo, lo, 0, wide, wide, FLOOR, wall, lit=lit, line=False)
        windows(s, z, cut, lo, hi, hi, look, seed)
        keep(s)
        s = Sprite(f"{style}-over-x-{state}", (4, 3)).box(hi, lo, 0, far - hi, wide, FLOOR, wall, lit=lit, line=False)  # the same floor, over the street
        windows(s, z, cut, hi, far, hi, look, seed + 50, (LEFT,))
        keep(s), keep(s.turned(f"{style}-over-y-{state}"))
    s = Sprite(f"{style}-base", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 14, "black" if trim == "teal" else trim, lit=shade)
    s.box(6, B + 1, 2, 11, .2, 9, light, lit=glow, line=False).box(31, B + 1, 2, 11, .2, 9, light, lit=glow, line=False)
    s.box(B + 1, 6, 2, .2, 36, 9, light, lambda f, x, y, z: -2 * (np.floor(y) % 9 == 0), glow, line=False)
    s.box(19, B + 1, 0, 10, .4, 11, "black", lit=1, line=False)
    keep(door(s, B + 1.4).box(17, B + 1, 11.5, 14, 4, 1.5, wall, lit=lit + 1))
    s = Sprite(f"{style}-roof", (3, 3)).box(lo - 1, lo - 1, 0, wide + 2, wide + 2, 2, trim, lit=shade + 1).box(lo + 1, lo + 1, 2, wide - 2, wide - 2, .1, "floor", lit=0, line=False)
    on_roof(s, top)
    keep(s)
    s = Sprite(f"{style}-over-x-under", (4, 3)).box(hi, lo - 1, 0, far - hi, wide + 2, 2, trim, lit=-2, line=False)
    keep(s), keep(s.turned(f"{style}-over-y-under"))
    s = Sprite(f"{style}-over-x-roof", (4, 3)).box(hi - 1, lo - 1, 0, far - hi + 2, wide + 2, 2, trim, lit=shade + 1).box(hi, lo + 1, 2, far - hi, wide - 2, .1, "floor", lit=0, line=False)
    for x in (60, 78, 96):  # skylights
        s.box(x, 14, 2, 9, 20, 3, "navy", lambda f, x, y, z: 2 * (np.floor(y) % 6 == 0), 1)
    keep(s), keep(s.turned(f"{style}-over-y-roof"))


# ---------- round and faceted towers ----------

def ring(n, r, turn=0, cx=24, cy=24):
    return [(cx + r * np.cos(t), cy + r * np.sin(t)) for t in (np.arange(n) / n * 2 * np.pi + np.radians(turn))]


def rounded(lo, hi, r):
    """A square with round corners."""
    return [(cx + r * np.cos(t), cy + r * np.sin(t)) for k, (cx, cy) in enumerate(((hi - r, hi - r), (lo + r, hi - r), (lo + r, lo + r), (hi - r, lo + r)))
            for t in np.radians(np.linspace(k * 90, k * 90 + 90, 9))]


fan = lambda r: [(4, 4)] + [(4 + r * np.cos(t), 4 + r * np.sin(t)) for t in np.radians(np.linspace(0, 90, 33))]  # a quarter of a circle, its curve towards us
SHAPES = {  # the outline on floor k, `o` outside the wall. Then: curved or not, wall and its steps, trim, windows, the light at work, how far a ledge round each floor sticks out, roof
    "round": (lambda k, o: ring(64, 20.5 + o), True, "sky", 0, "paper", (4.4, 1.2, 9), "glass", 0, "drum"),
    "facet": (lambda k, o: ring(8, 21.5 + o, 22.5), False, "plum", 0, "paper", (3, 2, 7), "paper", 0, "dome"),
    "twist": (lambda k, o: ring(4, 21.5 + o, 45 + 13 * k), False, "black", 1, "teal", (4, 2, 7), "glass", 0, "spire"),
    "curve": (lambda k, o: rounded(5 - o, 43 + o, 15), True, "teal", 0, "paper", (7, 2, 6), "glass", 2.6, "garden"),
    "fan": (lambda k, o: fan(40 + o), True, "pink", -1, "paper", (4, 3, 7), "paper", .8, "pool"),
}


def panes(cut, look, seed, up):
    w, gap, h = cut
    def skin(wall, along, length, z):
        n = max(1, int((length - 1 + gap) // (w + gap)))
        a = along - (length - n * (w + gap) + gap) / 2
        cell = np.floor(a / (w + gap))
        picks = [look(float(noise(int(c), wall, seed))) for c in cell]
        return (a >= 0) & (cell < n) & (a % (w + gap) < w) & (z > up) & (z < up + h), np.array([NAMES.index(p[0]) for p in picks]), np.array([p[1] for p in picks])
    return skin


for i, (style, (shape, smooth, wall, lit, trim, cut, light, ledge, top)) in enumerate(SHAPES.items()):
    tl = -2 if trim == "paper" else -1
    for k in range(8 if style == "twist" else 1):
        for j, (state, look) in enumerate(looks(light).items()):
            s = Sprite(f"{style}-{state}-{k}", (3, 3)).prism(shape(k, 0), 0, FLOOR, wall, lit, panes(cut, look, i * 90 + k * 40 + j * 17, (FLOOR - cut[2]) / 2 + .5), smooth, line=False)
            if ledge:
                s.prism(shape(k, ledge), 0, 2, trim, tl, smooth=smooth, line=False)
            keep(s)
        s = Sprite(f"{style}-roof-{k}", (3, 3)).prism(shape(k, 1), 0, 2, trim, tl + 1, smooth=smooth).prism(shape(k, -1.5), 2, .1, "floor", line=False)
        if top == "drum":
            s.tube(24, 24, 2, 14, 6, "sky", lit=0).tube(24, 24, 8, 9.5, 5, "glass", lit=-1).tube(24, 24, 13, 5, 4, "sky", lit=1)
        elif top == "spire":
            for q in range(4):
                s.prism(ring(4, 14 - 3.4 * q, 45 + 13 * (k + q + 1)), 2 + 4 * q, 4, "black" if q % 2 == 0 else "teal", 1 if q % 2 == 0 else 0)
            s.box(23.5, 23.5, 18, 1, 1, 7, "steel", lit=1)
        elif top == "garden":
            s.prism(shape(k, -4), 2, 2, "moss", 1)
            for x, y, q in ((14, 14, 5), (25, 12, 4), (35, 15, 4), (13, 25, 4), (15, 35, 4), (26, 36, 4), (35, 34, 5), (24, 24, 3)):
                s.ball(x, y, 7, q, "leaf", rz=q)
        elif top == "pool":
            s.tube(19, 19, 2, 11, 2, "paper", lit=0).tube(19, 19, 4, 9, .2, "sky", lambda f, x, y, z: (np.floor(x + y) % 7 == 0) * 1, 0)
            for x, y in ((34, 9), (9, 34), (30, 27)):
                s.tube(x, y, 2, .7, 6, "steel").tube(x, y, 8, 4, 1, "amber" if x != 9 else "paper", lit=0)
        else:
            s.tube(24, 24, 2, 15, 4, "paper", lit=-1).ball(24, 24, 6, 14, "teal", lit=1, rz=13).box(23.5, 23.5, 19, 1, 1, 5, "steel", lit=1)
        keep(s)
    out = shape(0, 1.5)
    inside = lambda y: all((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (24 - p[0]) >= 0 for p, q in zip(out, out[1:] + out[:1]))
    wall_at = next(y for y in np.arange(48, 0, -.25) if inside(y))  # where the front door goes
    s = Sprite(f"{style}-base", (3, 3)).prism(out, 0, 14, trim if trim != "teal" else "black", tl, panes((9, 2, 9), looks(light)["on"], 60 + i, 2), smooth)
    s.box(18, wall_at - 5, 0, 12, 6, 11, "black", lit=1, line=False)
    keep(door(s, wall_at + 1).box(17, wall_at - 5, 11.5, 14, 9.5, 1.5, wall, lit=lit + 1))


# ---------- on the street ----------

# Everything that drives is drawn twice, coming towards us and going away, and turned for the other street.
# Named for where it's heading on screen: dr and dl come closer, ul and ur go away.
def heading(name, draw):
    for away, (along, across) in ((False, ("dr", "dl")), (True, ("ul", "ur"))):
        s = draw(Sprite(f"{name}-{along}"), away)
        keep(s), keep(s.turned(f"{name}-{across}"))


def car(ramp, taxi=False):
    def draw(s, away):
        cab = 5 if away else 4  # the bonnet is longer than the boot
        s.box(1, 4.5, 1.5, 14, 7, 3.4, ramp, lit=0).box(cab, 5, 4.9, 7, 6, 2.8, "black", lit=1).box(cab + .4, 5.4, 7.7, 6.2, 5.2, .5, ramp, lit=0)
        for x in (4, 12):
            s.ball(x, 11.4, 1.8, 1.7, "black", ry=.7)
        lamp = ("red", 3) if away else ("amber", 5)
        s.dot(15.2, 10, 3.6, *lamp).dot(15.2, 6, 3.6, *lamp)
        if taxi:
            s.box(cab + 2.5, 7, 8.2, 2, 2, 1.2, "paper", lit=1)
        return s
    return draw


def bus(s, away):
    s.foot = (2, 1)
    s.box(0, 4, 1.5, 28, 8, 11, "teal", lit=1).box(1.5, 12, 6.5, 25, .1, 4, "amber", lambda f, x, y, z: -3 * (np.floor(x) % 5 == 0), 1, line=False)
    for x in (5, 22):
        s.ball(x, 11.8, 1.9, 1.9, "black", ry=.7)
    if away:
        return s.box(28, 5.5, 7.5, .1, 5, 3, "navy", lit=1, line=False).dot(28.2, 10.6, 3.6, "red", 3).dot(28.2, 5, 3.6, "red", 3)
    return s.box(28, 5, 5, .1, 6, 5, "glass", lit=0, line=False).box(28, 5.5, 10.6, .1, 5, 1.4, "amber", lit=2, line=False).dot(28.2, 10.6, 3.2, "amber", 5).dot(28.2, 5, 3.2, "amber", 5)


def motorcycle(ramp, helmet):
    def draw(s, away):
        def part(x, y, z, w, d, h, colour, lit):  # drawn heading for larger x
            s.box(15 - x - w if away else x, y, z, w, d, h, colour, lit=lit, line=False)
        for x in (2.8, 12.2):
            s.ball(15 - x if away else x, 8, 2.1, 2.2, "black", ry=.8, lit=1, line=False)
        part(3, 7.3, 3.4, 9, 1.4, 1.2, "steel", 0)
        part(7.6, 6.9, 4.4, 4, 2.2, 2, ramp, 1)        # the tank and the front
        part(1.6, 7.1, 4.6, 3.4, 1.8, 1.2, ramp, 0)     # the tail
        part(6, 6.2, 2.6, 2, 3.6, 2.6, "navy", 1)      # the rider's legs, back and arms
        part(4, 6.6, 5.6, 2.6, 2.8, 4, "black", 2)
        part(6.6, 6.2, 7.8, 3.6, 3.6, 1, "black", 2)
        part(9.6, 6, 7, .8, 4, .8, "steel", 1)          # the handlebar
        s.ball(9.4 if away else 5.6, 8, 11.2, 1.9, helmet, line=False)
        for y in (7.4, 8.4):
            s.dot(13.4 if away else 11.8, y, 5.4, *(("red", 4) if away else ("amber", 5)))
        return s
    return draw


for n, r in (("car-red", "red"), ("car-white", "paper"), ("car-blue", "navy"), ("car-taxi", "amber")):
    heading(n, car(r, n == "car-taxi"))
heading("bus", bus)
heading("moto-red", motorcycle("red", "paper"))
heading("moto-teal", motorcycle("teal", "amber"))

for state, z, ramp in (("red", 13, "red"), ("amber", 10.8, "amber"), ("green", 8.6, "leaf")):  # traffic lights
    s = Sprite(f"signal-{state}").box(7.5, 7.5, 0, 1, 1, 8, "black", lit=1).box(6.5, 6.5, 8, 3, 3, 7.4, "black", lit=-1)
    keep(s.box(6.8, 9.5, z, 2.4, .1, 2, ramp, lit=2, line=False).box(9.5, 6.8, z, .1, 2.4, 2, ramp, lit=2, line=False))
shelter = Sprite("shelter-x", (2, 1))
for x in (1, 24):
    shelter.box(x, .6, 0, 1, 1, 13, "steel", lit=1)
shelter.box(2, .6, 3, 22, .4, 8, "glass", lit=-2, line=False).box(4, 1.4, 3, 14, 2.4, 1, "wood", lit=1).box(0, 0, 13, 26, 5.4, 1.2, "teal", lit=1)
shelter.box(28, 2, 0, 1, 1, 17, "steel", lit=1).box(26.8, 2, 15, 3.6, 1, 4.4, "amber", lit=1)
keep(shelter), keep(shelter.turned("shelter-y"))
bay = lambda f, x, y, z: np.where((x < 1) | (x > 31) | (y < 1) | (y > 13), 3, -1)  # where a bus stops
keep(Sprite("bay-x", (2, 1), outline=False).box(0, 1, -1, 32, 14, 1, "floor", bay, 0, line=False))
keep(Sprite("bay-y", (1, 2), outline=False).box(1, 0, -1, 14, 32, 1, "floor", lambda f, x, y, z: bay(f, y, x, z), 0, line=False))

keep(Sprite("tree").tube(8, 8, 1, 1.2, 6, "wood").ball(8, 8, 12, 5.4, "leaf", lit=-1, rz=6).ball(6.5, 9, 15, 3.6, "leaf", lit=0))
keep(Sprite("tree-small").tube(8, 8, 1, 1, 4, "wood").ball(8, 8, 8, 3.8, "leaf", lit=-1, rz=4.4))
keep(Sprite("lamppost").box(7.5, 7.5, 1, 1, 1, 14, "black", lit=1).box(6.5, 6.5, 15, 3, 3, 2, "amber", lit=1))
both(Sprite("bench").box(3, 6, 3, 10, 3, 1, "wood", lit=1).box(3, 6, 4, 10, .8, 3, "wood", lit=0).box(4, 6.5, 1, 1, 2, 2, "black").box(11, 6.5, 1, 1, 2, 2, "black"))
for i, (top, hair) in enumerate((("red", "black"), ("teal", "wood"), ("paper", "amber"), ("plum", "black"))):
    for k in (0, 1):
        keep(Sprite(f"walker-{i}-{k}").box(7.2, 7.2, 1 + k * .6, 1.6, 1.6, 3, "navy", lit=0).box(6.8, 6.8, 4 + k * .6, 2.4, 2.4, 3.2, top, lit=1).ball(8, 8, 8.6 + k * .6, 1.5, "skin1").ball(7.7, 7.7, 9.2 + k * .6, 1.5, hair))

# A plot where the next chat's building goes: a steel frame and a crane.
site = Sprite("site", (3, 3))
for z in (0, 12):
    for x in (6, 23, 40):
        for y in (6, 23, 40):
            site.box(x, y, z + 1, 2, 2, 11, "steel", lit=0)
    for k in (6, 23, 40):
        site.box(6, k, z + 12, 36, 2, 1.4, "steel", lit=0).box(k, 6, z + 12, 2, 36, 1.4, "steel", lit=0)
keep(site.box(6, 6, 13.4, 19, 36, .8, "steel", lit=-1))
hatch = lambda f, x, y, z: -2 * ((np.floor(x + y) + np.floor(z)) % 4 == 0)
keep(Sprite("crane").box(6.5, 6.5, 1, 3, 3, 62, "amber", hatch, 0).box(5.5, 5.5, 63, 5, 5, 5, "amber", lit=0).box(-14, 7, 68, 58, 2, 2, "amber", hatch, 0).box(-14, 6, 63, 6, 4, 5, "steel").box(36, 7.6, 46, .7, .7, 22, "black", lit=1).box(33.5, 6, 42, 6, 4, 4, "wood", lit=1))


# ---------- around the city ----------

# What lies past the last chat. All of it is low, so it never hides a street behind it, and darker than the chats' own buildings.
DIM = {"moss": -2, "wood": -1, "steel": -3, "navy": 0, "oak": -2, "teal": -1}


def low(name, wall, roof, parts, lights):
    """`parts` is [(x, y, wide, deep, tall)], `lights` how many of 1000 windows are lit."""
    s = Sprite(name, (3, 3))
    for i, (x, y, w, d, h) in enumerate(parts):
        def panes(f, a, b, z, h=h, i=i):
            along = a if f == LEFT else b
            lit = noise(np.floor(along / 5), np.floor(z / 7), i, f) * 1000 < lights
            return np.where((f != TOP) & (np.floor(along) % 5 < 3) & (np.floor(z) % 7 > 1) & (np.floor(z) % 7 < 6) & (z < h - 1), np.where(lit, 2, -1), 0)
        s.box(x, y, 0, w, d, h, wall, panes, DIM[wall], line=False).box(x - .8, y - .8, h, w + 1.6, d + 1.6, 1.4, roof, lit=DIM[roof])
    return keep(s)


low("low-shops", "wood", "steel", [(0, 0, 40, 16, 15), (0, 24, 40, 15, 9)], 120).box(6, 4, 16.4, 8, 6, 3, "steel", lit=-2)
depot = low("low-depot", "steel", "navy", [(0, 0, 40, 40, 14)], 60)
for y in (3, 15, 27):  # skylights
    depot.box(4, y, 15.4, 32, 7, 2.4, "navy", lit=0)
low("low-school", "oak", "moss", [(0, 0, 40, 15, 19), (0, 15, 15, 25, 12)], 90)
low("low-flats", "teal", "steel", [(0, 0, 17, 17, 22), (22, 20, 17, 18, 15)], 110).box(4, 4, 23.4, 6, 6, 3, "steel", lit=-2)
s = Sprite("low-houses", (3, 3))  # four small houses
for i, (x, y) in enumerate(((0, 0), (23, 0), (0, 22), (23, 22))):
    s.box(x + 1, y + 1, 0, 14, 14, 8, ("oak", "steel", "steel", "oak")[i], lit=-2, line=False).box(x + 9, y + 15, 0, 3, .3, 5, "black", lit=0, line=False)
    s.box(x + 3, y + 15, 3, 4, .3, 3, "amber" if i in (1, 2) else "navy", lit=-1, line=False).box(x + 15, y + 4, 3, .3, 4, 3, "navy", lit=0, line=False)
    for k in range(5):
        s.box(x, y + 1.6 * k, 8 + 1.4 * k, 16, 16 - 3.2 * k, 1.4, ("wood", "navy", "wood", "plum")[i], lit=-1, line=False)
keep(s)
flat = lambda name, w, d, ramp, tex, lit: keep(Sprite(name, (3, 3), outline=False).box(0, 0, 0, w, d, 1, ramp, tex, lit, line=False))
flat("court", 60, 40, "teal", lambda f, x, y, z: np.where((np.abs(x - 30) > 27) | (np.abs(y - 20) > 17), -1, np.where((np.abs(x - 30) > 26) | (np.abs(y - 20) > 16) | (np.abs(x - 30) < .6) | (np.abs(np.hypot(x - 30, y - 20) - 6) < .7), 2, 0)), -2)
flat("bays", 72, 72, "floor", lambda f, x, y, z: np.where((np.floor(x) % 12 == 0) & (np.abs(y - 36) > 12) & (x > 5), 2, 0), -1)
ripple = lambda f, x, y, z: (noise(np.floor(x / 5), np.floor(y), 4) > .9).astype(int)
keep(Sprite("water", outline=False).box(0, 0, -1, 16, 16, 1, "navy", ripple, -2, line=False))
for dry in range(1, 8):
    keep(Bank(dry))
keep(Sprite("bush").ball(8, 8, 3, 3.4, "leaf", lit=-1, rz=3))


# ---------- the data center ----------

# In the city: a low hall whose glass front has a column of lights each for the CPU, GPU, RAM and disk.
# The columns are separate pictures, six rows of lights that fill up from the bottom. `hot` is when something needs a look.
for hot in (False, True):
    edge = "red" if hot else "teal"
    s = Sprite(f"dc{'-hot' if hot else ''}", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 4, "steel", lit=-2)
    s.box(A, A, 4, B - A, B - A, 26, "steel", lambda f, x, y, z: -1 * (np.floor(x if f == LEFT else y) % 4 == 0), 0, line=False)
    s.box(B, 7, 4, .5, 10, 14, "black", lit=1, line=False).box(B + .5, 8, 4, .1, 8, 12, "glass", lit=0, line=False)  # the door
    keep(s.box(A, B, 26.5, B - A, .4, 1.5, edge, lit=1, line=False).box(B, A, 26.5, .4, B - A, 1.5, edge, lit=2, line=False))
for i, (kind, ramp) in enumerate((("cpu", "teal"), ("gpu", "plum"), ("ram", "navy"), ("disk", "amber"))):
    for hot in (False, True):
        for level in range(7):
            s = Sprite(f"dc-{kind}-{'hot-' if hot else ''}{level}", (3, 3), outline=False)
            s.box(5.5 + i * 9.7, B, 6.5, 8, .3, 19, "black", lit=-1, line=False).box(B, 38.6 - i * 6, 6.5, .3, 5, 19, "black", lit=0, line=False)
            for row in range(6):
                on = row < level
                r, k = ("red" if hot else ramp) if on else "black", 1 if on else 0
                s.box(6.3 + i * 9.7, B + .3, 7.5 + row * 3, 6.4, .2, 2, r, lit=k, line=False).box(B + .3, 39.2 - i * 6, 7.5 + row * 3, .2, 3.8, 2, r, lit=k + 1, line=False)
            keep(s)
# Storeys added while chats are running things: one light each for up to four of them. `failed` turns the trim red.
for lit in range(5):
    for failed in (0, 1):
        s = Sprite(f"dc-up-{lit}-{failed}", (3, 3)).box(A, A, 0, B - A, B - A, 14, "steel", lambda f, x, y, z: -1 * (np.floor(x if f == LEFT else y) % 4 == 0), 0, line=False)
        for i in range(4):
            r, k = ("teal", 1) if i < lit else ("black", 0)
            s.box(5.5 + i * 9.7, B, 3.5, 8, .3, 6, r, lit=k, line=False).box(B, 38.6 - i * 6, 3.5, .3, 5, 6, r, lit=k + 1 if i < lit else 0, line=False)
        edge = "red" if failed else "teal"
        keep(s.box(A, B, 12, B - A, .4, 1.5, edge, lit=1, line=False).box(B, A, 12, .4, B - A, 1.5, edge, lit=2, line=False))
for turn in (0, 1):  # four big fans
    s = Sprite(f"dc-roof-{turn}", (3, 3)).box(A - 1, A - 1, 0, B - A + 2, B - A + 2, 2, "steel", lit=-1).box(A + 1, A + 1, 2, B - A - 2, B - A - 2, .1, "floor", lit=0, line=False)
    blades = lambda cx, cy: lambda f, x, y, z: np.where((f == TOP) & (np.floor(np.arctan2(y - cy, x - cx) / (np.pi / 4) + turn) % 2 == 0), 2, 0)
    for x in (6, 25):
        for y in (6, 25):
            s.box(x, y, 2, 16, 16, 7, "steel", lambda f, x, y, z: -1 * ((f != TOP) & (np.floor(z) % 2 == 0)), 0).tube(x + 8, y + 8, 9, 6.6, .6, "black", blades(x + 8, y + 8), 0)
    keep(s)

# Inside: racks whose front is a gauge, ten rows of lights that fill up from the bottom.
KINDS = {"cpu": "teal", "gpu": "plum", "ram": "navy", "disk": "amber"}
for kind, ramp in KINDS.items():
    for hot in (False, True):
        for level in range(11):
            s = Sprite(f"gauge-{kind}-{'hot-' if hot else ''}{level}", (2, 1)).box(1, 1, 0, 30, 14, 45, "black", lit=1)
            s.box(2.5, 15, 2, 27, .4, 41, "black", lit=-1, line=False)
            for row in range(10):
                on = row < level
                if kind == "cpu":
                    cells = [(4 + i * 4.2, 3) for i in range(6)]
                elif kind == "gpu":
                    cells = [(4, 11.2), (16.8, 11.2)]
                elif kind == "ram":
                    cells = [(4 + i * 3.1, 1.6) for i in range(8)]
                else:
                    cells = [(4, 18), (24, 4)]
                for x, w in cells:
                    s.box(x, 15.4, 4 + row * 3.8, w, .2, 2.6, ("red" if hot else ramp) if on else "black", lit=1 if on else 0, line=False)
            keep(s)
keep(Sprite("gauge-net", (2, 1)).box(1, 1, 0, 30, 14, 45, "black", lit=1).box(2.5, 15, 2, 27, .4, 41, "black", lit=-1, line=False)
     .box(4, 15.4, 34, 24, .3, 6, "steel", lambda f, x, y, z: np.where((np.floor(x) % 3 != 0) & (np.floor(z) % 3 != 0), -3, 0), 0, line=False)
     .box(4, 15.4, 24, 24, .3, 6, "steel", lambda f, x, y, z: np.where((np.floor(x) % 3 != 0) & (np.floor(z) % 3 != 0), -3, 0), 0, line=False)
     .box(7, 15.6, 6, 1, .4, 19, "teal", lit=1, line=False).box(11, 15.6, 10, 1, .4, 15, "amber", lit=1, line=False).box(15, 15.6, 4, 1, .4, 21, "red", lit=0, line=False).box(21, 15.6, 8, 1, .4, 17, "teal", lit=1, line=False).box(25, 15.6, 5, 1, .4, 20, "plum", lit=1, line=False))
for k in (0, 1):  # small lights that flicker on the network rack
    s = Sprite(f"blink-{k}", (2, 1), outline=False)
    for i in range(8):
        for z in (32, 42):
            if noise(i * 3 + z, k) > .4:
                s.box(5 + i * 3, 15.8, z, 1, .1, 1, "leaf", lit=2, line=False)
    keep(s)
for hot in (False, True):
    for turn in (0, 1):  # a cooler with two fans
        s = Sprite(f"cooling-{'hot-' if hot else ''}{turn}", (2, 1)).box(1, 1, 0, 30, 14, 45, "steel", lit=0)
        for z in (12, 32):
            fan = lambda f, x, y, z2, z=z: np.where(np.hypot(x - 16, z2 - z) > 8.4, -1, np.where(np.hypot(x - 16, z2 - z) < 1.8, 3, np.where(np.floor(np.arctan2(z2 - z, x - 16) / (np.pi / 4) + turn) % 2 == 0, 2, 0)))
            s.box(7, 15, z - 9, 18, .4, 18, "black", fan, 0, line=False)
        s.box(26.5, 15, 38, 3, .4, 3, "red" if hot else "leaf", lit=1, line=False)
        keep(s)
for hot in (False, True):
    for level in range(6):
        s = Sprite(f"battery-{'hot-' if hot else ''}{level}", (2, 1)).box(1, 1, 0, 30, 14, 20, "steel", lit=-1).box(3, 15, 4, 26, .4, 11, "black", lit=-1, line=False)
        for i in range(5):
            s.box(4.4 + i * 4.8, 15.4, 5.5, 3.8, .2, 8, ("red" if hot else "leaf") if i < level else "black", lit=1 if i < level else 0, line=False)
        keep(s)
grid = lambda f, x, y, z: np.where(f == TOP, -1 * ((np.floor(x) == 0) | (np.floor(y) == 0)), 0)
keep(Sprite("raised", outline=False).box(0, 0, -1, 16, 16, 1, "steel", grid, -1, line=False))
keep(Sprite("raised-vent", outline=False).box(0, 0, -1, 16, 16, 1, "steel", lambda f, x, y, z: grid(f, x, y, z) - 2 * ((np.floor(x) % 3 == 1) & (np.floor(y) % 3 != 0)), -1, line=False))

