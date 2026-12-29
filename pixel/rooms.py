"""What makes one chat's office differ from another's: floors, walls, rugs, desks turned the other way, and a few big pieces."""
import numpy as np

import tiles
from engine import LEFT, TOP, Sprite, grain, noise
from tiles import ALL, WALL, both, frame, keep


# ---------- floors ----------

def carpet(v):
    """Carpet tiles, two shades in a check."""
    return lambda f, x, y, z: (noise(np.floor(x), np.floor(y), v) > .9) * 1 - (noise(np.floor(x), np.floor(y), v + 7) > .9)


def concrete(v):
    return lambda f, x, y, z: (noise(np.floor(x / 4), np.floor(y / 4), v) > .9) * 1 - 1 * (noise(np.floor(x), np.floor(y), v + 3) > .97)


def parquet(v):
    """Short boards laid one way and then the other."""
    def f(face, x, y, z):
        turn = (np.floor(x / 8) + np.floor(y / 8)) % 2
        a, b = np.where(turn, x, y), np.where(turn, y, x)
        return np.where(np.floor(a) % 4 == 3, -2, 0) - 1 * (noise(np.floor(a / 4), np.floor(b / 8), v) > .6)
    return f


def terrazzo(v):
    return lambda f, x, y, z: np.where(noise(np.floor(x), np.floor(y), v) > .9, 2, np.where(noise(np.floor(x), np.floor(y), v + 5) > .92, -1, 0))


for kind, ramp, tex, lit in (("carpet", "steel", carpet, -2), ("concrete", "steel", concrete, -2), ("parquet", "wood", parquet, -1), ("terrazzo", "floor", terrazzo, 0), ("ash", "oak", tiles.planks, -2)):
    for v in range(4):
        keep(Sprite(f"floor-{kind}-{v}", outline=False).box(0, 0, -1, 16, 16, 1, ramp, tex(v), lit, line=False))


# ---------- rugs in other colours ----------

def rugs(name, ramp, lit):
    for k in range(16):
        e = f"{k:04b}"
        keep(Sprite(f"rug-{name}-{e}", outline=False).box(0, 0, 0, 16, 16, .5, ramp, tiles.rug(e), lit, line=False))


for name, ramp, lit in (("teal", "teal", -2), ("navy", "navy", -2), ("plum", "plum", -2), ("red", "red", -2), ("steel", "steel", -2), ("sand", "oak", -2)):
    rugs(name, ramp, lit)


# ---------- walls ----------

def brick(f, x, y, z):
    along = x if f == LEFT else y
    row = np.floor(z / 4)
    a = np.floor(along + (row % 2) * 4)
    return np.where((np.floor(z) % 4 == 0) | (a % 8 == 0), 1, -1 * (noise(np.floor(a / 8), row, 4) > .6))


def slats(f, x, y, z):
    along = np.floor(x if f == LEFT else y)
    return np.where(along % 4 == 0, -2, np.where(along % 4 == 1, 1, 0))


def smooth(f, x, y, z):
    return (noise(np.floor((x if f == LEFT else y) / 2), np.floor(z / 2), 11) > .985) * -1


def dressed(s, ramp, tex, lit):
    """A wall piece from tiles.py in another material."""
    s.parts = [(kind, g, ramp if r == "wall" else r, tex if t is tiles.panel else t, n + lit if r == "wall" else n, faces, line) for kind, g, r, t, n, faces, line in s.parts]
    return s


WALLS = (("brick", "red", brick, -1), ("slat", "wood", slats, 0), ("white", "paper", smooth, -1), ("sage", "moss", tiles.panel, 1), ("plum", "plum", tiles.panel, 0))
for name, ramp, tex, lit in WALLS:
    for piece in (tiles.wall("wall"), tiles.window(), tiles.door()):
        piece.name += "-" + name
        both(dressed(piece, ramp, tex, lit))
    keep(Sprite(f"corner-{name}", (0, 0), outline=False).box(-4, -4, -1, 4, 4, WALL + 1, ramp, lit=lit, line=False).box(-4, -4, WALL, 4.6, 4.6, 2, ramp, lit=lit + 1, line=False))


# ---------- desks turned to face down to the right, with what's on them ----------

for s in [s for s in ALL if s.name in ("desk-white", "desk-oak", "desk-black", "pc", "pc-off", "laptop", "tablet", "tumbler", "succulent", "headphones", "cup")]:
    keep(s.turned(s.name + "-t"))


# ---------- big pieces ----------

screen = Sprite("lowscreen", (3, 0)).box(0, -1, 0, 48, 2, 13, "teal", lambda f, x, y, z: np.where(f == TOP, 1, (noise(np.floor(x), np.floor(z)) > .9) * -1), -1)
keep(screen.box(0, -1.2, 12, 48, 2.4, 1.6, "oak", lit=1))

table = Sprite("roundtable", (3, 3))
table.tube(24, 24, 0, 9, 1.5, "black", lit=1).tube(24, 24, 1.5, 3, 11.5, "black", lit=1).tube(24, 24, 13, 22, 2, "oak", grain, 0)
table.tube(24, 24, 15, 3.6, 4, "paper", lit=0).ball(24, 24, 23, 6, "leaf", rz=5).box(31, 29, 15, 7, 6, .6, "black", lit=1).box(10, 21, 15, 6, 8, .5, "paper", lit=1).tube(30, 14, 15, 1.6, 3.6, "teal", lit=1)
keep(table)

chair = Sprite("armchair").box(1, 1, 0, 14, 14, 7, "teal", lit=0).box(1, 1, 7, 14, 4, 11, "teal", lit=0).box(1, 1, 7, 3, 14, 6, "teal", lit=1).box(12, 1, 7, 3, 14, 6, "teal", lit=1)
keep(chair.box(4, 5, 7, 8, 10, 2.4, "teal", lit=1).box(5, 5, 9.4, 6, 3, 6, "amber", lit=0))

keep(Sprite("floorlamp").tube(8, 8, 0, 4, 1.2, "black", lit=1).tube(8, 8, 1, .8, 32, "steel").tube(8, 8, 30, 5.5, 8, "amber", lit=1, top=3.5))

planter = Sprite("planter", (2, 1)).box(1, 3, 0, 30, 10, 11, "black", lit=1).box(2, 4, 11, 28, 8, .5, "black", lit=-2)
for x, z, r in ((6, 17, 5.5), (12, 21, 6), (18, 16, 5), (24, 20, 6), (27, 15, 4)):
    planter.ball(x, 8, z, r, "leaf", rz=r * .9)
keep(planter)

ping = Sprite("pingpong", (3, 2))
for x in (5, 40):
    ping.box(x, 5, 0, 2, 2, 12, "black", lit=1).box(x, 25, 0, 2, 2, 12, "black", lit=1)
ping.box(0, 2, 12, 48, 28, 1.5, "teal", lit=0).box(23.5, 2, 13.6, 1, 28, .2, "paper", lit=1, line=False).box(0, 15.6, 13.6, 48, .8, .2, "paper", lit=1, line=False)
keep(ping.box(23.5, 1, 13.5, 1, 30, 5, "steel", lit=1).ball(35, 10, 15.5, 1.4, "amber", lit=2).tube(10, 22, 13.5, 3.2, 1, "red", lit=1))


# ---------- space ----------

def deck(v):
    """Metal plates with a seam round each, and now and then a grating."""
    def f(face, x, y, z):
        seam = (np.floor(x) == 0) | (np.floor(y) == 0)
        if v == 3:
            return np.where(seam, -2, np.where(np.floor(x + y) % 4 == 0, -1, 0))
        return np.where(seam, -2, 1 * ((np.floor(x) == 2) & (np.floor(y) == 2)))
    return f


def lab(v):
    return lambda f, x, y, z: np.where((np.floor(x) == 0) | (np.floor(y) == 0), -2, -1 * (noise(np.floor(x), np.floor(y), v) > .97))


for kind, ramp, tex, lit in (("deck", "steel", deck, -2), ("lab", "steel", lab, 0)):
    for v in range(4):
        keep(Sprite(f"floor-{kind}-{v}", outline=False).box(0, 0, -1, 16, 16, 1, ramp, tex(v), lit, line=False))

rugs("glow", "navy", -1)


def hull(f, x, y, z):
    along = np.floor(x if f == LEFT else y)
    return np.where(along % 16 == 0, -2, np.where((z > 8) & (z < 11), 2, np.where(along % 16 == 1, 1, 0)))


def ribs(f, x, y, z):
    along = np.floor(x if f == LEFT else y)
    return np.where(along % 8 == 0, -2, np.where(np.floor(z) % 20 == 0, -1, 0))


def stars(f, x, y, z):
    """Black sky, stars, and the edge of a planet."""
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    sky = np.where(noise(a, b, 21) > .95, 5, -3)
    return np.where((a - 9) ** 2 + (b - 14) ** 2 < 17 ** 2, np.where((b + a // 3) % 6 < 2, 0, -1), sky)


def moon(f, x, y, z):
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    ground = b < 27 + 3 * np.sin(a / 4)
    earth = (a - 19) ** 2 + (b - 41) ** 2 < 40
    return np.where(ground, np.where(noise(a // 3, b // 2, 4) > .7, 0, 1), np.where(earth, np.where(noise(a // 2, b // 2) > .6, 2, -1), np.where(noise(a, b, 33) > .96, 3, -4)))


for name, ramp, tex, lit, sky, glass in (("hull", "navy", hull, 0, stars, "navy"), ("pod", "steel", ribs, 1, moon, "steel")):
    window = tiles.wall("window", 2)  # one wide pane, to see out of properly
    window.box(1, 0, 14, 30, .5, 39, "steel", lit=1).box(3, 0, 16, 26, .8, 35, glass, sky, 1, line=False)
    door = tiles.door()
    door.parts = [(k, g, "steel" if r == "wood" else "teal" if r == "glass" else r, tiles.plain if r == "wood" else t, n, faces, line) for k, g, r, t, n, faces, line in door.parts]
    for piece in (tiles.wall("wall"), window, door):
        piece.name += "-" + name
        both(dressed(piece, ramp, tex, lit))
    keep(Sprite(f"corner-{name}", (0, 0), outline=False).box(-4, -4, -1, 4, 4, WALL + 1, ramp, lit=lit, line=False).box(-4, -4, WALL, 4.6, 4.6, 2, ramp, lit=lit + 1, line=False))


def console(name, body, trim):
    """A desk as one solid console, with a lit strip along its front."""
    s = Sprite(name, (2, 1)).box(3, 3, 0, 26, 9, 14, body, lit=-1)
    s.box(0, 0, 14, 32, 15, 1.5, body, lit=1).box(1, 14.6, 13.2, 30, .6, 1, trim, lit=2, line=False).box(5, 12, 6, 22, .5, 1.5, trim, lit=1, line=False)
    keep(s)
    keep(s.turned(name + "-t"))


console("desk-console", "steel", "teal")
console("desk-pod", "paper", "amber")

holo = Sprite("pc-holo", (2, 1)).box(4, 6, 15.5, 9, 4, .8, "black", lit=1)
holo.box(0, 8, 19, 17, .4, 10, "teal", lambda f, x, y, z: np.where(np.floor(z) % 3 == 0, 2, np.where(noise(np.floor(x), np.floor(z), 2) > .8, 1, 0)), 0)
keep(holo)
keep(holo.turned("pc-holo-t"))

table = Sprite("holotable", (3, 3))
table.tube(24, 24, 0, 14, 4, "black", lit=1).tube(24, 24, 4, 8, 9, "steel", lit=-1).tube(24, 24, 13, 21, 3, "steel", lit=0).tube(24, 24, 16, 17, .6, "teal", lit=1)
keep(table.tube(24, 24, 16.5, 3, 7, "teal", lit=2, top=9).ball(24, 24, 33, 9, "sky", lit=0).ball(34, 17, 36, 2.5, "paper"))

keep(Sprite("core").tube(8, 8, 0, 6, 5, "black", lit=1).tube(8, 8, 5, 4, 34, "teal", lambda f, x, y, z: np.where(np.floor(z) % 6 == 0, 2, 0), 1).tube(8, 8, 39, 6, 4, "black", lit=1))

bed = Sprite("hydro", (1, 2)).box(2, 1, 0, 12, 30, 9, "paper", lit=-1).box(3, 2, 9, 10, 28, .5, "black", lit=-2)
for x, y, r in ((7, 5, 4), (9, 11, 4.6), (6, 17, 3.8), (9, 22, 4.4), (7, 27, 3.6)):
    bed.ball(x, y, 12, r, "leaf", rz=r)
bed.box(7.5, 1.5, 9, 1, 1, 18, "steel").box(7.5, 29.5, 9, 1, 1, 18, "steel").box(5, 1, 27, 6, 30, 2, "plum", lit=2)
keep(bed)


# ---------- under the sea, a wizard's study, a neon den ----------

def themed(name, ramp, tex, lit, sky, frame="steel", rim="teal", arch=False, strips=(), land=None):
    """A wall, a window and a door in one material, and the corner between them."""
    window = tiles.wall("window", 2)
    if arch:  # a tall window that comes to a point
        for x, w, h in ((5, 22, 28), (8, 16, 33), (12, 8, 37)):
            window.box(x - 1.5, 0, 14, w + 3, .5, h + 2, frame, lit=1)
        for x, w, h in ((5, 22, 28), (8, 16, 33), (12, 8, 37)):
            window.box(x, 0, 16, w, 1, h - 1, "navy", sky, 1, line=False)
        window.box(15.4, 0, 16, 1.2, 1.4, 35, frame, lit=0, line=False).box(4, 0, 13, 24, 3, 2, frame, lit=2)
    else:
        window.box(1, 0, 14, 30, .5, 39, frame, lit=1).box(3, 0, 16, 26, .8, 35, "sky" if land else "navy", sky, 1, line=False)
        for x, w, h in ((3, 26, 9), (7, 12, 14), (10, 6, 17)) if land else ():  # hills in front of the sky
            window.box(x, 0, 16, w, 1, h, "leaf", land, 0, line=False)
    door = tiles.door()
    door.parts = [(k, g, frame if r == "wood" else rim if r == "glass" else r, tiles.plain if r == "wood" else t, n, faces, line) for k, g, r, t, n, faces, line in door.parts]
    for piece in (tiles.wall("wall"), window, door):
        piece.name += "-" + name
        dressed(piece, ramp, tex, lit)
        for z, colour in strips:  # tubes of light along the wall
            piece.box(0, 0, z, 16 * piece.foot[0], 2, 1.6, colour, lit=2, line=False)
        both(piece)
    keep(Sprite(f"corner-{name}", (0, 0), outline=False).box(-4, -4, -1, 4, 4, WALL + 1, ramp, lit=lit, line=False).box(-4, -4, WALL, 4.6, 4.6, 2, ramp, lit=lit + 1, line=False))


def riveted(f, x, y, z):
    along = np.floor(x if f == LEFT else y)
    z = np.floor(z)
    return np.where((along % 16 == 0) | (z % 24 == 0), -2, np.where((along % 4 == 2) & ((z % 24 == 2) | (z % 24 == 22)), 2, 0))


def sea(f, x, y, z):
    """Seen through a round porthole: water, weed, bubbles and two fish."""
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    far = np.hypot(a - 15.5, (b - 33.5) * .8)
    water = np.where(b > 40, 3, 2) - (b < 24)
    water = np.where((b < 24 + (a % 5 == 0) * 9 + (a % 7 == 3) * 6), 0, water)
    water = np.where(noise(a, b, 41) > .95, 4, water)
    for fx, fy in ((10, 37), (20, 29)):
        water = np.where((np.abs(a - fx) / 3.2 + np.abs(b - fy) / 2 < 1.2) | ((a == fx - 4) & (np.abs(b - fy) < 2.5)), 5, water)
    return np.where(far < 12, water, np.where(far < 14.5, -2, -1))


def blocks(f, x, y, z):
    along = np.floor(x if f == LEFT else y)
    row = np.floor(z / 8)
    a = along + (row % 2) * 7
    return np.where((np.floor(z) % 8 == 0) | (a % 14 == 0), -2, np.where(noise(np.floor(a / 14), row, 8) > .55, -1, 0) - (noise(along, np.floor(z), 9) > .96))


def night(f, x, y, z):
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    moon = ((a - 12) ** 2 + (b - 38) ** 2 < 17) & ((a - 14) ** 2 + (b - 40) ** 2 > 12)
    return np.where(moon, 4, np.where(noise(a, b, 51) > .94, 3, np.where(b < 23 + 3 * np.sin(a / 3), -1, 0)))


def neon(f, x, y, z):
    along = np.floor(x if f == LEFT else y)
    return np.where((np.floor(z) == 6) | (np.floor(z) == 50), 3, np.where(along % 12 == 0, 2, np.where(along % 12 == 6, -1, 0)))


def city_lights(f, x, y, z):
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    top = 26 + np.floor(noise(np.floor(a / 5), 61) * 22)
    lit = (b % 3 == 0) & (a % 5 < 3) & (noise(a, b, 62) > .5)
    return np.where(b < top, np.where(lit, 4, -2), np.where(noise(a, b, 63) > .97, 2, -3))


themed("reef", "teal", riveted, 0, sea, "steel", "sky")
themed("stone", "steel", blocks, -1, night, "steel", "amber", arch=True)
themed("neon", "black", neon, 0, city_lights, "black", "pink", strips=((54, "pink"), (6, "sky")))


def tiled(v):
    return lambda f, x, y, z: np.where((np.floor(x) % 8 == 0) | (np.floor(y) % 8 == 0), -2, (noise(np.floor(x / 8), np.floor(y / 8), v) > .6) * 1)


def flags(v):
    """Big uneven stones."""
    def f(face, x, y, z):
        split = 6 + 2 * v
        seam = (np.floor(x) == 0) | (np.floor(y) == 0) | ((np.floor(y) == split) & (v % 2 == 0)) | ((np.floor(x) == split) & (v % 2 == 1))
        return np.where(seam, -2, -1 * (noise(np.floor(x), np.floor(y), v) > .92) + ((x > split) & (v > 1)))
    return f


def gridded(v):
    return lambda f, x, y, z: np.where((np.floor(x) == 0) | (np.floor(y) == 0), 2, (noise(np.floor(x), np.floor(y), v) > .985) * 3)


for kind, ramp, tex, lit in (("reef", "teal", tiled, -3), ("flag", "steel", flags, -2), ("grid", "black", gridded, -1)):
    for v in range(4):
        keep(Sprite(f"floor-{kind}-{v}", outline=False).box(0, 0, -1, 16, 16, 1, ramp, tex(v), lit, line=False))

rugs("pink", "pink", -3)

console("desk-reef", "paper", "teal")
console("desk-neon", "black", "pink")

table = Sprite("desk-wiz", (2, 1))
for x in (2, 27):
    table.box(x, 2, 0, 3, 3, 14, "wood", lit=1).box(x, 11, 0, 3, 3, 14, "wood", lit=1)
keep(table.box(3, 12.5, 4, 26, 1.5, 2, "wood", lit=0).box(0, 0, 14, 32, 15, 1.8, "wood", grain, 1))
keep(table.turned("desk-wiz-t"))


def on_desk(s):
    keep(s)
    keep(s.turned(s.name + "-t"))


on_desk(Sprite("book", (2, 1)).box(4, 5, 15.5, 16, 8, 1, "red", lit=1).box(5, 5.6, 16.5, 6.8, 6.8, 1.2, "paper", lit=1).box(12.2, 5.6, 16.5, 6.8, 6.8, 1.2, "paper", lit=1).ball(12, 9, 24, 2, "sky", lit=1).dot(9, 8, 22, "sky", 4).dot(16, 9, 27, "plum", 4))
on_desk(Sprite("book-shut", (2, 1)).box(6, 6, 15.5, 10, 7, 3, "plum", lit=1).box(6.5, 12.6, 16, 9, .8, 2, "paper", lit=1))
screens = Sprite("pc-neon", (2, 1)).box(5, 6, 15.5, 8, 4, .8, "black", lit=1).box(8, 7.6, 16, 2, 1, 5, "black", lit=1)
for x, ramp in ((0, "pink"), (10, "sky")):
    screens.box(x, 8, 19, 9.4, .9, 11, "black", lit=1).box(x + .8, 8.9, 20, 7.8, .2, 9, ramp, lambda f, x, y, z: np.where(np.floor(z) % 2 == 0, 1, -1), 0)
on_desk(screens)


tank = Sprite("tank", (2, 1)).box(1, 2, 0, 30, 12, 12, "black", lit=1).box(1, 2, 12, 30, 12, 24, "sky", lambda f, x, y, z: np.where(z > 33, 2, np.where(noise(np.floor(x), np.floor(z), 71) > .95, 2, 0)), 0).box(1, 2, 36, 30, 12, 3, "black", lit=1)
for x, z, r in ((8, 27, "amber"), (20, 19, "pink"), (24, 30, "amber")):
    tank.box(x, 14, z, 5, .3, 3, r, lit=1, line=False).box(x - 2, 14, z + .5, 2, .3, 2, r, lit=0, line=False)
for x in (5, 12, 27):
    tank.box(x, 14, 12, 1.4, .3, 6 + x % 7, "leaf", lit=1, line=False)
on_desk(tank)

coral = Sprite("coral").tube(8, 8, 0, 5, 4, "steel", lit=-1)
for x, y, h, r in ((5, 7, 14, "pink"), (9, 6, 20, "red"), (10, 10, 11, "pink"), (7, 10, 8, "plum")):
    coral.tube(x, y, 4, 1.4, h, r, lit=1).ball(x, y, 4 + h, 2.2, r, lit=1)
keep(coral)

keep(Sprite("cauldron").box(4, 4, 0, 2, 2, 3, "black").box(10, 10, 0, 2, 2, 3, "black").ball(8, 8, 9, 7, "black", lit=1, rz=7).tube(8, 8, 13, 6, 2, "black", lit=2).tube(8, 8, 15, 5, .5, "leaf", lit=2).ball(6, 7, 19, 1.8, "leaf", lit=1).ball(10, 9, 23, 1.2, "leaf", lit=2))
stand = Sprite("candles").tube(8, 8, 0, 5, 1.5, "black", lit=1).tube(8, 8, 1, 1, 22, "black", lit=2).box(3, 7.5, 22, 10, 1, 1, "black", lit=2)
for x, z in ((3.5, 23), (8, 27), (12.5, 23)):
    stand.tube(x, 8, z, 1.2, 6, "paper", lit=1).ball(x, 8, z + 8, 1.1, "amber", lit=2, rz=2)
keep(stand)

orb = Sprite("orb", (2, 2)).tube(16, 16, 0, 5, 11, "wood", lit=0).tube(16, 16, 11, 12, 2, "wood", grain, 0).tube(16, 16, 13, 5, 3, "black", lit=1)
keep(orb.ball(16, 16, 23, 8, "plum", lit=1).dot(14, 20, 27, "paper", 5).dot(15, 20, 28, "paper", 5))

arcade = Sprite("arcade").box(2, 2, 0, 12, 10, 34, "plum", lit=0).box(2, 2, 34, 12, 12, 7, "plum", lit=1).box(2, 12, 16, 12, 4, 3, "black", lit=1)
arcade.box(3.5, 12, 22, 9, .5, 10, "sky", lambda f, x, y, z: np.where(noise(np.floor(x / 2), np.floor(z / 2), 81) > .6, 1, -2), 0).box(3.5, 14, 35.5, 9, .4, 4, "pink", lit=2).dot(6, 14, 20.5, "red", 4).dot(10, 14, 20.5, "sky", 4)
keep(arcade)
vend = Sprite("vend").box(1, 2, 0, 14, 11, 40, "teal", lit=0).box(2.5, 13, 14, 8, .4, 23, "black", lit=1)
for i in range(4):
    for j in range(3):
        vend.box(3 + j * 2.5, 13.4, 16 + i * 5.5, 1.8, .2, 3.4, ("pink", "sky", "leaf", "red")[(i + j) % 4], lit=1, line=False)
keep(vend.box(3, 13, 4, 10, .5, 4, "black").dot(12.5, 14, 24, "amber", 5))


def glow_sign(f, x, y, z):
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    return np.where(np.abs(b - 32 - np.abs((a % 8) - 4)) < 1.4, 3, -4)


both(frame("neonsign", 26, 16, 25, "black", glow_sign, "pink"))


# ---------- a clinic for small creatures ----------

def plaster(f, x, y, z):
    return np.where(z < 16, -1, 0)


def meadow(f, x, y, z):
    return -1 * (noise(np.floor(x + y), np.floor(z), 92) > .75)


def furrows(f, x, y, z):
    return -1 * (np.floor((x if f == LEFT else y) + z * 2) % 6 < 2)


def daytime(f, x, y, z):
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    cloud = ((a - 11) ** 2 / 3 + (b - 40) ** 2 < 9) | ((a - 18) ** 2 / 3 + (b - 42) ** 2 < 7)
    return np.where(cloud, 5, 3)


themed("clinic", "paper", plaster, 0, daytime, "red", "glass", strips=((17, "red"), (55, "red")), land=meadow)

for v in range(4):
    keep(Sprite(f"floor-clinic-{v}", outline=False).box(0, 0, -1, 16, 16, 1, "paper", lambda f, x, y, z: np.where((np.floor(x / 8) + np.floor(y / 8)) % 2 == 0, 0, -1), -1, line=False))

console("desk-clinic", "paper", "red")


def critter(s, x, y, z, fur):
    """A small round sleeper with long ears."""
    s.ball(x, y, z + 3, 4.6, fur, lit=1, rz=3.4).ball(x + 3, y + 1, z + 5, 3.4, fur, lit=1)
    s.ball(x + 1.5, y - .5, z + 9, 1.1, fur, lit=1, rz=3).ball(x + 5, y - .5, z + 9, 1.1, fur, lit=1, rz=3)
    return s.dot(x + 3, y + 4.4, z + 5, "black", 0).dot(x + 6, y + 2.4, z + 5, "black", 0)


nest = Sprite("critterbed", (2, 1)).box(2, 2, 0, 28, 12, 7, "steel", lit=1).box(3, 3, 7, 26, 10, 2, "paper", lit=1).box(16, 3, 9, 13, 10, 1.2, "red", lit=1)
on_desk(critter(nest, 9, 7, 8, "sky"))

pod = Sprite("eggpod").tube(8, 8, 0, 6, 9, "paper", lit=0).tube(8, 8, 9, 6.4, 1.5, "red", lit=1)
keep(pod.ball(8, 8, 15, 4, "paper", lit=1, rz=5.4).dot(7, 11.6, 17, "pink", 3).dot(9, 11.6, 14, "sky", 3).dot(6, 11.4, 13, "leaf", 4))

counter = Sprite("healer", (4, 2)).box(1, 14, 0, 62, 14, 16, "red", lit=0).box(0, 13, 16, 64, 16, 2.5, "paper", lit=1)
counter.box(8, 29, 4, 48, .4, 3, "paper", lit=1, line=False).box(22, 4, 0, 30, 8, 24, "paper", lit=0).box(24, 5, 24, 26, 6, 10, "steel", lit=0).box(27, 11, 26, 20, .5, 6, "teal", lit=2)
for i, fur in enumerate(("sky", "pink", "leaf", "plum")):
    counter.ball(27 + i * 6.5, 8, 37, 2.8, fur, lit=1)
keep(critter(counter, 8, 21, 18, "pink").box(46, 17, 18.5, 9, 7, 1, "black", lit=1).box(46, 17, 19.5, 9, 1, 7, "steel", lit=1))

sofa = [s for s in ALL if s.name == "sofa-r"][0]
bench = Sprite("sofa-red", (3, 1))
bench.parts = [(k, g, "red" if r == "navy" else "paper" if r == "amber" else r, t, n, faces, line) for k, g, r, t, n, faces, line in sofa.parts]
keep(bench)


def paws(f, x, y, z):
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    pad = (a - 16) ** 2 / 2 + (b - 30) ** 2 < 10
    toes = np.any([(a - i) ** 2 + (b - j) ** 2 < 3 for i, j in ((10, 34), (13, 37), (19, 37), (22, 34))], axis=0)
    return np.where(pad | toes, 1, 4)


both(frame("pawsign", 24, 18, 24, "red", paws, "red"))


# ---------- a farm ----------

def boards(f, x, y, z):
    along = np.floor(x if f == LEFT else y)
    return np.where(along % 6 == 0, -2, -1 * (noise(np.floor(along / 6), np.floor(z / 14), 13) > .7))


def fields(f, x, y, z):
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    cloud = (a - 20) ** 2 / 3 + (b - 44) ** 2 < 8
    return np.where(cloud, 5, 3)


themed("barn", "red", boards, 0, fields, "paper", "paper", strips=((16, "paper"), (54, "paper")), land=furrows)


def strewn(v):
    """Old boards with bits of straw lying about."""
    plank = tiles.planks(v)
    return lambda f, x, y, z: plank(f, x, y, z) + 3 * (noise(np.floor(x), np.floor(y), v + 17) > .965)


for v in range(4):
    keep(Sprite(f"floor-barn-{v}", outline=False).box(0, 0, -1, 16, 16, 1, "wood", strewn(v), 0, line=False))

console("desk-farm", "oak", "wood")

fence = Sprite("fence")
for x in (1, 13):
    fence.box(x, 13, 0, 2, 2, 13, "oak", lit=0)
keep(fence.box(0, 13.5, 4, 16, 1, 2, "oak", lit=1).box(0, 13.5, 9, 16, 1, 2, "oak", lit=1))
keep(fence.turned("fence-t"))

cow = Sprite("cow", (2, 1))
for x in (6, 10, 21, 25):
    cow.box(x, 5 + (x % 4), 0, 3, 3, 8, "paper", lit=-1)
patch = lambda f, x, y, z: -4 * (noise(np.floor(x / 5), np.floor((y + z) / 5), 19) > .6)
cow.box(5, 4, 7, 22, 9, 11, "paper", patch, 0).box(25, 4.5, 13, 8, 8, 9, "paper", lit=0).box(31, 5.5, 13, 4, 6, 4, "pink", lit=1)
for y in (4.5, 11):
    cow.box(27, y, 22, 2, 1.5, 3, "oak", lit=1)
keep(cow.dot(33, 12.6, 19, "black", 0).dot(29, 12.6, 19, "black", 0))

sheep = Sprite("sheep")
for x, y in ((5, 6), (10, 6), (5, 10), (10, 10)):
    sheep.box(x, y, 0, 1.6, 1.6, 6, "black", lit=1)
for x, y, z, r in ((6, 7, 9, 4.4), (10, 8, 10, 4.6), (7, 10, 9, 4.2), (8, 8, 12, 4)):
    sheep.ball(x, y, z, r, "paper", lit=0)
keep(sheep.ball(13, 10, 13, 3.2, "black", lit=1).dot(14, 13.2, 14, "paper", 4))

hen = Sprite("hens")
for x, y, body in ((4, 5, "paper"), (11, 11, "oak")):
    hen.box(x, y, 0, .8, .8, 3, "amber").ball(x + .5, y, 5, 3, body, lit=1, rz=2.6).ball(x + 2.6, y + .5, 8, 1.8, body, lit=1).box(x + 2.3, y + .3, 9.6, 1, 1, 1.4, "red", lit=1).dot(x + 3.4, y + 2.3, 7.5, "amber", 3).dot(x + 2.6, y + 2.3, 8.6, "black", 0)
keep(hen)


def straw(f, x, y, z):
    twine = (np.floor(x) == 4) | (np.floor(x) == 11)
    return np.where(twine, -3, (noise(np.floor(x + y), np.floor(z), 23) > .5) * -1 - (np.floor(z) % 3 == 0))


bale = Sprite("haybale").box(1, 3, 0, 14, 10, 10, "oak", straw, 1)
keep(bale)
keep(Sprite("haystack").add(bale).add(bale, 0, -1, 10))

crops = Sprite("cropbed", (2, 1)).box(1, 2, 0, 30, 12, 5, "wood", grain, 0).box(2, 3, 5, 28, 10, .5, "black", lit=1)
for i, x in enumerate((6, 13, 20, 27)):
    crops.ball(x, 6, 8, 3, "leaf", lit=1).ball(x - 2, 11, 7, 2.6, "leaf").ball(x, 10, 9, 1.8, ("red", "amber", "red", "plum")[i], lit=1)
on_desk(crops)

barrel = Sprite("barrel").tube(8, 8, 0, 5.6, 17, "wood", grain, 1)
for z in (3, 13):
    barrel.tube(8, 8, z, 5.8, 1.4, "steel", lit=0)
keep(barrel.tube(8, 8, 17, 4.6, .4, "sky", lit=0))

pumpkins = Sprite("squash")
for x, y, r in ((6, 6, 5), (12, 9, 3.6), (6, 12, 3)):
    pumpkins.ball(x, y, r * .8, r, "amber", lit=-1, rz=r * .8).box(x - .5, y - .5, r * 1.5, 1.2, 1.2, 2, "leaf")
keep(pumpkins)


def tools(f, x, y, z):
    a, b = np.floor(x if f == LEFT else y), np.floor(z)
    handle = ((a == 10) | (a == 16) | (a == 22)) & (b < 39)
    head = ((b >= 36) & (b < 39) & (np.abs(a - 10) < 3)) | ((b < 30) & (np.abs(a - 16) < 3) & (b > 24)) | ((b >= 38) & (np.abs(a - 22) < 3) & (a % 2 == 0))
    return np.where(head, -2, np.where(handle, -1, 1))


both(frame("toolrack", 24, 18, 24, "wood", tools, "oak"))
