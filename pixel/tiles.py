"""Everything in the office, as simple solids. See engine.py for the units."""
import numpy as np
from PIL import Image

from engine import LEFT, PAL, TOP, Sprite, grain, noise, plain, screen

ALL = []
WALL = 58  # how high the walls are


def keep(s):
    ALL.append(s)
    return s


def both(s):
    """For either back wall: -r is against the right one, -l the left."""
    base = s.name
    t = s.turned(base + "-l")
    s.name = base + "-r"
    keep(s), keep(t)


# ---------- floor ----------

def planks(v):
    def f(face, x, y, z):
        row, a = np.floor(y / 4), np.floor(x)
        seam = np.floor(y) % 4 == 3
        end = (a + row * 7 + v * 5) % 23 == 0
        return np.where(seam | end, -2, -1 + (noise(row + v * 4, np.floor((a + row * 7 + v * 5) / 23)) > .6) * 1 - 1 * (noise(np.floor(a / 5), row, v) > .9))
    return f


for v in range(4):
    keep(Sprite(f"floor-{v}", outline=False).box(0, 0, -1, 16, 16, 1, "floor", planks(v), -1, line=False))


both(Sprite("lip", (1, 0), outline=False).box(0, -1, -7, 16, 1, 7, "floor", lambda f, x, y, z: np.where(z > -2, 1, -1), -1, line=False))


def rug(edges):
    """Edges is 4 letters: which sides end here (x0, y0, x1, y1)."""
    def f(face, x, y, z):
        d = np.full(x.shape, 99.)
        for on, v in zip(edges, (x, y, 16 - x, 16 - y)):
            if on == "1":
                d = np.minimum(d, v)
        return np.select([d < 1, (d >= 3) & (d < 4)], [-2, 1], 0) - (noise(np.floor(x), np.floor(y / 2)) > .88)
    return f


for k in range(16):
    e = f"{k:04b}"
    keep(Sprite(f"rug-{e}", outline=False).box(0, 0, 0, 16, 16, .5, "moss", rug(e), -1, line=False))


# ---------- walls: a piece one tile long, standing just behind the floor ----------

def panel(f, x, y, z):
    along = x if f == LEFT else y
    low = z < 17
    return np.where(low, np.where(np.floor(along) % 8 == 0, -1, 0) - (z < 3), (noise(np.floor(along / 2), np.floor(z / 2), 9) > .985) * -1)


def wall(name, w=1):
    s = Sprite(name, (w, 0), outline=False).box(0, -4, -1, 16 * w, 4, WALL + 1, "wall", panel, 0, line=False)
    s.box(0, 0, 0, 16 * w, 1, 3, "wall", lit=-2, line=False)          # skirting
    s.box(0, 0, 16, 16 * w, 1, 1.5, "wall", lit=1, line=False)        # rail
    s.box(0, -4, WALL, 16 * w, 4.6, 2, "wall", lit=1, line=False)     # coping
    return s


def view(f, x, y, z):
    """A pale sky with the city in front."""
    a = np.floor((x if f == LEFT else y) / 3)
    return np.where(z < 25 + np.floor(noise(a, 5) * 13), -2, np.where(z < 28 + np.floor(noise(a, 8) * 18), -1, 1))


def window(w=2):
    s = wall("window", w)
    s.box(3, 0, 20, 16 * w - 6, .6, 32, "glass", view, 0, line=False)
    for i in range(3):
        s.box(3 + i * (16 * w - 8) / 2, 0, 20, 2, 1.6, 32, "wood", lit=1)
    for z in (35, 51):
        s.box(3, 0, z, 16 * w - 6, 1.6, 2, "wood", lit=1)
    return s.box(1, 0, 18, 16 * w - 2, 4, 2, "wood", grain, 1)


def door():
    s = wall("door", 2)
    s.box(5, 0, 0, 22, 1.4, 44, "wood", lit=-1).box(7, 0, 0, 18, 2, 42, "wood", grain, 0)
    for x in (9, 17):
        s.box(x, 2, 24, 6, .4, 14, "glass", lit=-1).box(x, 2, 5, 6, .4, 14, "wood", grain, 1)
    return s.box(22, 2, 20, 1.5, 1.4, 2, "amber", lit=1)


both(wall("wall"))
both(window())
both(door())
corner = Sprite("corner", (0, 0), outline=False).box(-4, -4, -1, 4, 4, WALL + 1, "wall", line=False).box(-4, -4, WALL, 4.6, 4.6, 2, "wall", lit=1, line=False)
keep(corner)


# ---------- on the walls ----------

def frame(name, w, h, z, ramp, art, back="paper", lit=0):
    return Sprite(name, (1, 0)).box(8 - w / 2, 0, z, w, 1, h, ramp, lit=1).box(8 - w / 2 + 1.5, 1, z + 1.5, w - 3, .4, h - 3, back, art, lit, line=False)


def bars(f, x, y, z):
    a, b = np.floor((x if f == LEFT else y)), np.floor(z)
    return np.where((a % 3 != 0) & (b < 28 + np.floor(a / 3) * 2.6), -2, 0)


def notes(f, x, y, z):
    a, b = np.floor((x if f == LEFT else y)), np.floor(z)
    return np.where((b % 4 == 1) & (noise(np.floor(a / 3), b) > .3), -3, 0)


def hills(f, x, y, z):
    a, b = (x if f == LEFT else y), z
    return np.select([b < 27 + 3 * np.sin(a / 2.4), b < 32 + 3 * np.sin(a / 3 + 2)], [-2, -1], 1)


both(frame("chart", 18, 16, 24, "steel", bars))
both(frame("board", 26, 18, 23, "steel", notes, lit=1))
both(frame("picture", 14, 17, 24, "wood", hills, "teal"))
both(frame("print", 12, 16, 25, "black", hills, "amber"))
clock = Sprite("clock", (1, 0))
clock.box(4, 0, 34, 8, 1, 9, "steel", lit=0).box(5, 1, 35, 6, .4, 7, "paper", lit=1, line=False)
for p in ((8, 38), (8, 39), (8, 40), (9, 38)):
    clock.dot(p[0], 1.5, p[1] + .6, "black", 0)
both(clock)
sconce = Sprite("sconce", (1, 0)).box(7, 0, 30, 2, 2, 5, "wood", lit=0).tube(8, 3.4, 35, 3, 5, "amber", lit=1)
both(sconce)
shelf = Sprite("shelf", (2, 1)).box(4, 0, 32, 24, 7, 2, "wood", grain, 0)
x = 6
for w, h, r in ((2, 9, "red"), (2, 8, "navy"), (3, 10, "teal"), (2, 9, "amber"), (2, 7, "plum"), (2, 9, "navy")):
    shelf.box(x, 1, 34, w, 5, h, r)
    x += w
both(shelf.tube(24, 3, 34, 2.5, 4, "paper").ball(24, 3, 41, 3.6, "leaf"))


# ---------- furniture ----------

def desk(name, top, legs, lit=0, tex=plain):
    """A sit-stand desk, two tiles wide: a thin top on two lifting legs. Whoever works here sits behind it, so we see its front."""
    s = Sprite(name, (2, 1))
    s.box(5, 3, 5.5, 22, 1, 8.5, "steel", lambda f, x, y, z: -1 * ((np.floor(x) + np.floor(z)) % 2 == 0), -1)  # a felt panel at the back
    for x in (3, 26.5):
        s.box(x, 1.5, 0, 2.5, 12.5, 1.5, legs, lit=1).box(x, 6, 1.5, 2.5, 2.5, 7, legs, lit=1).box(x + .5, 6.5, 8.5, 1.5, 1.5, 5.5, legs, lit=2)
    s.box(0, 0, 14, 32, 15, 1.5, top, tex, lit)
    return s.box(21, 14.6, 13, 4, .5, 1, "black", lit=1, line=False)  # the up and down buttons


keep(desk("desk-white", "paper", "steel"))
keep(desk("desk-oak", "oak", "black", 1, grain))
keep(desk("desk-black", "black", "steel", 0))

# On a desk, seen from the front, so these show their backs. They stand on the floor point of the desk, 15.5 up.
for name, dark in (("pc", False), ("pc-off", True)):
    s = Sprite(name, (2, 1))
    s.box(5, 5, 15.5, 7, 4, .6, "steel", lit=0).box(7.7, 6.4, 16, 1.6, 1.2, 6, "steel", lit=0)  # a slim stand
    s.box(0, 7.6, 18.5, 17, .9, 10.5, "steel", lit=-1 if dark else 0).box(7, 8.5, 22, 3, .3, 3, "steel", lit=-2, line=False)
    if not dark:  # light from the screen, spilling onto the desk behind it
        s.box(2, 1.5, 15.5, 13, 3, .1, "glass", lit=-1, line=False)
    keep(s)
keep(Sprite("laptop", (2, 1)).box(4, 4, 15.5, 12, 8, .7, "steel", lit=1).box(4, 11.4, 16, 12, .7, 8, "steel", lit=1).dot(10, 12.1, 20.5, "paper", 5).dot(11, 12.1, 20.5, "paper", 5))
keep(Sprite("tablet", (2, 1)).box(22, 5, 15.5, 7, 6, .6, "black", lit=1).box(22.7, 5.7, 16.1, 5.6, 4.6, .1, "teal", lit=0, line=False))
keep(Sprite("tumbler", (2, 1)).tube(27, 9, 15.5, 1.7, 5.5, "teal", lit=1).tube(27, 9, 21, 1.8, .8, "black", lit=1))
keep(Sprite("succulent", (2, 1)).tube(27.5, 8, 15.5, 2.4, 3, "paper", lit=1).ball(27.5, 8, 20, 2.8, "leaf", lit=1, rz=2.2))
keep(Sprite("headphones", (2, 1)).box(26, 6, 15.5, 4, 4, .7, "black", lit=1).box(27.6, 7.6, 16, .9, .9, 8, "steel").box(24.5, 7.4, 23, 7, 1.2, 1.4, "black", lit=1).ball(25, 8, 21, 1.6, "black", lit=1, rz=2.2).ball(31, 8, 21, 1.6, "black", lit=1, rz=2.2))
keep(Sprite("cup", (2, 1)).tube(27, 10, 15.5, 1.5, 4, "paper", lit=1, top=1.8).tube(27, 10, 19.5, 1.7, .7, "steel", lit=-1))


def partition(name, w=3):
    s = Sprite(name, (w, 0)).box(0, -1, 0, 16 * w, 2, 26, "steel", lambda f, x, y, z: np.where(f == TOP, 1, (noise(np.floor(x), np.floor(z)) > .9) * -1), -1)
    return s.box(0, -1.2, 25, 16 * w, 2.4, 1.6, "wood", lit=1)


both(partition("partition"))

both(Sprite("cabinet").box(1, 0, 0, 14, 11, 30, "steel", lit=-1).box(2.5, 11, 21, 11, .6, 7.5, "steel", lit=0).box(2.5, 11, 11.5, 11, .6, 7.5, "steel", lit=0).box(2.5, 11, 2, 11, .6, 7.5, "steel", lit=0)
     .box(6, 11.6, 26, 4, 1, 1, "steel", lit=2).box(6, 11.6, 16.5, 4, 1, 1, "steel", lit=2).box(6, 11.6, 7, 4, 1, 1, "steel", lit=2))

case = Sprite("bookcase", (2, 1)).box(1, 0, 0, 30, 9, 46, "wood", grain, -1)
for row, z in enumerate((4, 18, 32)):
    case.box(3, 9, z, 26, .1, 11, "black", lit=-1, line=False)
    x = 4
    for i in range(9):
        r = ("red", "navy", "teal", "amber", "plum", "paper", "moss")[(i * 5 + row * 3) % 7]
        if (i * 3 + row) % 8:
            case.box(x, 7, z, 2.2, 2.6, 6 + (i * 7 + row * 5) % 5, r, lit=0)
        x += 2.7
    case.box(2, 7, z - 2, 28, 3, 1.6, "wood", grain, 1)
both(case)

both(Sprite("cooler").box(3, 1, 0, 10, 10, 20, "steel", lit=1).box(5, 11, 11, 6, .5, 5, "black").dot(6.5, 11.6, 13.5, "navy", 5).dot(9.5, 11.6, 13.5, "red", 4).tube(8, 6, 20, 4.4, 11, "glass", lit=-1).tube(8, 6, 31, 2, 1.6, "navy", lit=1))

counter = Sprite("coffee", (3, 1)).box(0, 0, 0, 48, 13, 17, "steel", lit=-1)
for i in range(3):
    counter.box(1.5 + i * 16, 13, 1.5, 13, .6, 13, "steel", lit=0).box(5 + i * 16, 13.6, 11.5, 6, .8, 1, "steel", lit=2)
counter.box(0, 0, 17, 48, 14, 2, "wood", grain, 1)
counter.box(4, 2, 19, 11, 9, 14, "black", lit=1).box(6, 11, 22, 7, .3, 6, "black", lit=-1).tube(9.5, 9.5, 20, 2.2, 3.6, "paper", lit=1).dot(6, 11.4, 31, "red", 4).dot(8, 11.4, 31, "teal", 5)
for i in range(3):
    counter.tube(21 + i * 5, 6, 19, 1.9, 3.4, ("paper", "red", "teal")[i], lit=1)
both(counter.tube(41, 6, 19, 3, 4, "wood", lit=1).ball(41, 6, 26, 4, "leaf", rz=5))

both(Sprite("printer", (2, 1)).box(3, 1, 0, 24, 12, 17, "steel", lit=-1).box(5, 13, 3, 20, .6, 5, "steel", lit=0).box(5, 13, 10, 20, .6, 5, "steel", lit=0)
     .box(3, 1, 17, 24, 12, 9, "paper", lit=-1).box(6, 13, 20, 13, .5, 2, "black").box(6, 12, 19.5, 12, 5, .8, "paper", lit=1).box(20, 13, 21, 5, .5, 3, "navy", lit=2))

both(Sprite("rack").box(1, 1, 0, 14, 13, 44, "black", lit=0).box(2.5, 14, 2, 11, .5, 40, "black", lambda f, x, y, z: np.where(np.floor(z) % 5 == 0, 1, -1), 0)
     .dot(4, 14.6, 38, "teal", 5).dot(4, 14.6, 33, "teal", 5).dot(4, 14.6, 28, "amber", 4).dot(4, 14.6, 23, "teal", 5).dot(4, 14.6, 13, "teal", 5).dot(6, 14.6, 38, "teal", 4).dot(6, 14.6, 18, "teal", 5))

keep(Sprite("boxes").box(1, 1, 0, 13, 11, 9, "oak", lit=0).box(6.6, 1, 9, 2, 11, .2, "paper", line=False).box(3, 2, 9, 10, 9, 8, "oak", lit=1).box(7, 2, 17, 2, 9, .2, "paper", line=False).dot(5, 12.5, 6, "red", 3))
keep(Sprite("bin").tube(8, 8, 0, 4, 9, "steel", lit=-1).tube(8, 8, 9, 3.4, .5, "black", lit=-3).ball(8, 8, 9.5, 2.5, "paper", rz=1.4))

table = Sprite("meeting", (3, 2))
for x in (6, 39):
    table.box(x, 5, 0, 2.5, 22, 1.5, "black", lit=1).box(x, 14.5, 1.5, 2.5, 3, 11.5, "black", lit=1)
table.box(0, 1, 13, 48, 30, 1.5, "paper", lit=0).box(21, 15, 14.5, 6, 3, .3, "black", lit=1, line=False)
table.box(8, 19, 14.5, 10, 7, .7, "steel", lit=1).box(8, 25.4, 15, 10, .7, 7, "steel", lit=1).box(31, 6, 14.5, 7, 6, .6, "black", lit=1).tube(38, 22, 14.5, 1.6, 4, "teal", lit=1)
keep(table)

sofa = Sprite("sofa", (3, 1)).box(1, 1, 0, 46, 14, 8, "navy", lit=0).box(1, 1, 8, 46, 4, 11, "navy", lit=0).box(1, 1, 8, 4, 14, 6, "navy", lit=1).box(43, 1, 8, 4, 14, 6, "navy", lit=1)
both(sofa.box(5, 5, 8, 19, 10, 2.4, "navy", lit=1).box(24, 5, 8, 19, 10, 2.4, "navy", lit=1).box(7, 5, 10.4, 7, 3, 7, "amber", lit=0))
both(Sprite("lowtable", (2, 1)).box(4, 2, 0, 2, 2, 7, "black").box(26, 2, 0, 2, 2, 7, "black").box(4, 12, 0, 2, 2, 7, "black").box(26, 12, 0, 2, 2, 7, "black").box(2, 1, 7, 28, 14, 2, "oak", grain, 0).box(8, 5, 9, 7, 5, 1, "red", lit=1).tube(22, 8, 9, 1.8, 3, "paper", lit=1))


def leafy(name, pot, spots, r=3, h=8):
    s = Sprite(name).tube(8, 8, 0, 4.4, h, pot, lit=0).tube(8, 8, h, 3.6, .4, "black", lit=-2)
    for x, y, z, k in spots:
        s.ball(8 + x, 8 + y, h + z, r * k, "leaf", rz=r * k * .8)
    return s


keep(leafy("plant", "paper", [(0, 0, 6, 1.4), (-4, 1, 10, 1.1), (4, -1, 11, 1.1), (1, 4, 11, 1), (-1, -4, 14, 1.1), (3, 3, 16, 1), (-3, 2, 17, 1), (0, 0, 20, 1.2)]))
snake = Sprite("snakeplant").tube(8, 8, 0, 4, 7, "amber", lit=-1).tube(8, 8, 7, 3.3, .4, "black", lit=-2)
for i, (x, y, h) in enumerate(((5.5, 7, 15), (8, 5.5, 20), (10, 8, 17), (7, 10, 13), (9, 10.5, 10))):
    snake.box(x, y, 7, 1.8, 1.8, h, "leaf", lambda f, x, y, z: (np.floor(z) % 4 == 0) * -1, i % 2)
keep(snake)


# ---------- drawn by hand ----------

class Bitmap:
    """Rows of letters, one a pixel. The anchor is the middle of the bottom row."""
    foot = (0, 0)

    def __init__(self, name, rows, key):
        self.name, self.rows, self.key = name, rows.split(), key

    def draw(self):
        im = Image.new("RGBA", (len(self.rows[0]), len(self.rows)))
        for y, row in enumerate(self.rows):
            for x, c in enumerate(row):
                if c != ".":
                    ramp, n = self.key[c]
                    im.putpixel((x, y), (*PAL[ramp][n], 255))
        return im, (len(self.rows[0]) // 2, len(self.rows))


MARKS = {
    "needs": ("red", 3, "paper", "...ww... ...ww... ...ww... ...ww... ........ ...ww..."),
    "failed": ("black", 2, "red", ".w....w. ..w..w.. ...ww... ...ww... ..w..w.. .w....w."),
    "done": ("moss", 3, "paper", "........ ......w. .....w.. .w..w... ..ww.... ........"),
    "idle": ("moss", 3, "paper", "........ ......w. .....w.. .w..w... ..ww.... ........"),
    "thinking": ("paper", 4, "navy", "........ ........ .w.w.w.. ........ ........ ........"),
    "waiting": ("paper", 4, "amber", ".wwwww.. ..www... ...w.... ..www... .wwwww.. ........"),
    "quiet": ("navy", 2, "glass", ".wwww... ...w.... ..w..... .wwww... ........ ........")}
for name, (back, n, front, art) in MARKS.items():
    rows = [".kkkkkkkkkk.", "khhhhhhhhhhk"] + [f"kb{r.replace('.', 'b')}bk" for r in art.split()] + ["kbbbbbbbbbbk", ".kkkkbbkkkk.", ".....kbk....", "......k....."]
    keep(Bitmap(f"mark-{name}", " ".join(rows), {"k": ("black", 0), "b": (back, n), "h": (back, min(5, n + 1)), "w": (front, 5 if front != "amber" and front != "navy" else 2)}))
keep(Bitmap("crown", "k....k....k kak..kak..kak kaakkaaakkaak kaaaaaaaaaaak kalaaralaaaok kaaaaaaaaaook .kkkkkkkkkkk.".replace("k....k....k ", ".k....k....k. ").replace("kak..kak..kak", "kak..kak..kak"),
            {"k": ("wood", 0), "a": ("amber", 3), "l": ("amber", 5), "r": ("red", 3), "o": ("amber", 2)}))

icon = """................................ ................................ ........kkkkkkkkkkkkkk.......... ........kTttttttttttSk.......... ........kkkkkkkkkkkkkk..........
......kkkkkkkkkkkkkkkkkk........ ......kLttttttttttttttSk........ ......kLttttttttttttttSk........""".split()
floor = ["......kLyyytyyytyyytggSk........", "......kLyyytyyytyyytggSk........", "......kLyyytyyytyyytggSk........", "......kLttttttttttttttSk........"]
door_ = ["......kLttttkkkkkkttttSk........", "......kLyyytkaakaaktyySk........", "......kLyyytkaakaaktyySk........", "......kLyyytkaakaaktyySk........", "......kLttttkaakaakttttk........", "..kkkkkkkkkkkkkkkkkkkkkkkkkk....", "..kppppppppppppppppppppppppk....", "..kkkkkkkkkkkkkkkkkkkkkkkkkk...."]
icon = [r[-2:] + r[:-2] for r in icon + floor * 4 + door_]
keep(Bitmap("icon", " ".join(icon), {"k": ("black", 0), "t": ("teal", 2), "T": ("teal", 3), "L": ("teal", 3), "S": ("teal", 1), "y": ("amber", 3), "g": ("navy", 2), "a": ("glass", 1), "p": ("steel", 3)}))
