"""The metro: a raised track, a station with stairs down to the street, and a train of two cars. It only ever runs along x.
The futuristic one hangs from a beam instead, at the same height."""
import numpy as np

from engine import LEFT, TOP, Sprite
from tiles import keep

DECK, TOPS = 24, 27  # how high the track's underside and top are. The platform is level with the train's floor.

sleepers = lambda f, x, y, z: np.where(f == TOP, np.where((np.floor(x) % 4 < 2) & (y > 3) & (y < 13), -2, 0), np.where(z < DECK + 1, -2, 0))
keep(Sprite("metro-track", outline=False).box(0, 1, DECK, 16, 14, TOPS - DECK, "steel", sleepers, -2, line=False)
     .box(0, 4.5, TOPS, 16, .8, .8, "steel", lit=0, line=False).box(0, 10.5, TOPS, 16, .8, .8, "steel", lit=0, line=False))
keep(Sprite("metro-pier").box(4, 4, 0, 8, 8, 2, "steel", lit=-2).tube(8, 8, 2, 2.6, 19, "steel", lit=-1).box(5, 2, 21, 6, 12, 3, "steel", lit=-2))

s = Sprite("metro-station", (5, 1))
for x in (6, 34, 50):
    s.box(x, 5, 0, 3, 4, 25, "steel", lit=-2)
edge = lambda f, x, y, z: np.where((f == TOP) & (y < 2), 2, -1 * ((f == TOP) & (np.floor(x) % 8 == 0)))
s.box(0, 0, 25, 72, 14, 4, "steel", edge, 0).box(0, 14, 26, 58, .3, 2, "red", lit=0, line=False)
for k in range(9):  # the stairs come down towards us
    s.box(59, 14 + 3 * k, 0 if k > 6 else 26 - 3 * k - 5, 12, 3, 3 if k == 8 else 6 if k == 7 else 5, "steel", lit=0)
for x in (2, 55):  # lamps
    s.box(x, 11.5, 29, 1, 1, 12, "black", lit=1).box(x - 1, 10.5, 41, 3, 3, 2, "amber", lit=1)
s.box(16, 9, 29, 12, 3, 1, "wood", lit=1).box(17, 10, 28, 1, 1, 2, "black").box(26, 10, 28, 1, 1, 2, "black")  # a bench
s.box(66, 40, 0, 1.4, 1.4, 21, "steel", lit=1).box(60, 40, 21, 13, 1.6, 12, "red", lit=0)  # the sign by the stairs, with an M on it
M = ("#.....#", "##...##", "###.###", "#.###.#", "#..#..#", "#.....#", "#.....#", "#.....#")
for z, row in enumerate(reversed(M)):
    for k, on in enumerate(row):
        if on == "#":
            s.dot(63 + k, 41.7, 23.2 + z, "paper", 5)
keep(s)

LONG = 36  # one car
for name in ("car", "front", "back"):  # what its near end shows: nothing, headlights or tail lights
    s = Sprite(f"metro-{name}", (2, 1)).box(2, 4, TOPS, LONG - 4, 8, 2, "black", lit=0)
    glass = lambda f, x, y, z: -3 * (np.floor(x) % 6 == 0)
    s.box(0, 3, TOPS + 2, LONG, 10, 11, "red", lit=0).box(1, 4, TOPS + 13, LONG - 2, 8, 1.4, "steel", lit=0)
    s.box(0, 13, TOPS + 3, LONG, .1, 2, "paper", lit=1, line=False).box(1.5, 13, TOPS + 6.5, LONG - 3, .1, 4.5, "amber", glass, 1, line=False)
    for x in (7, 24):  # doors
        s.box(x, 13.1, TOPS + 2.4, 5, .1, 9, "steel", lambda f, a, y, z, x=x: np.where(np.floor(a - x) == 2, -3, np.where(z > TOPS + 6, 1, 0)), 0, line=False)
    if name != "car":
        s.box(LONG, 4, TOPS + 6.5, .1, 8, 5, "glass" if name == "front" else "navy", lit=0, line=False).box(LONG, 3, TOPS + 3, .1, 10, 2, "paper", lit=1, line=False)
        lamp = ("amber", 5) if name == "front" else ("red", 4)
        s.dot(LONG + .2, 11.4, TOPS + 3.5, *lamp).dot(LONG + .2, 4.6, TOPS + 3.5, *lamp)
    keep(s)

# ---------- the futuristic one ----------

FLOOR, BEAM = TOPS + 2, 43  # how high the train's floor and the beam over it are
keep(Sprite("metro-beam", outline=False).box(0, 6.6, BEAM, 16, 2.8, 2.6, "steel", lambda f, x, y, z: -1 * (np.floor(x) == 0), -1, line=False))
# A pylon like a Y, behind the train.
FORK = 35
s = Sprite("metro-pylon").box(5, -.5, 0, 6, 4, 2, "paper", lit=-2).box(6.7, 0, 2, 2.6, 2.4, FORK, "paper", lit=-1)
for k in range(8):
    for side in (-1, 1):
        s.box(7 + side * k * .9, .3 + k * .85, FORK + 1 + k * 1.05, 2, 2, 1.6, "paper", lit=-1, line=False)
keep(s)


def panes(f, x, y, z):
    """The nose is all glass, in a frame."""
    return np.where((x > LONG - 6.5) & (z > FLOOR + 2.5) & (z < FLOOR + 9), -4, 0)


for name in ("rear", "front", "back"):  # which car it is, and what its near end shows. The rear one is round at its far end
    s, near = Sprite(f"metro-tube-{name}", (2, 1)), name != "rear"
    a, b = (0, LONG - 7) if near else (7, LONG)
    s.ball(b if near else a, 8, FLOOR + 5.8, 7.5, "steel", 1, ry=5, rz=5.8, tex=panes if near else lambda f, x, y, z: np.zeros(x.shape, int))
    rib = lambda f, x, y, z: -1 * (np.floor(x) % 6 == 0)
    for y, z, h, lit in ((5, 0, 1.2, -2), (4, 1.2, 1.4, 0), (3, 2.6, 6.4, 1), (4, 9, 1.4, 1), (5, 10.4, 1.2, 1)):
        s.box(a, y, FLOOR + z, b - a, 16 - 2 * y, h, "steel", rib, lit, line=False)
    s.box(a, 13, FLOOR + 3, b - a, .1, 1.2, "teal", lit=1, line=False)
    s.box(a + 1, 13, FLOOR + 5.2, b - a - 2, .1, 3, "amber", lambda f, x, y, z: -3 * (np.floor(x) % 6 == 0), 1, line=False)
    for x in (7, 24):  # doors, where those of the other train are
        s.box(x, 13.1, FLOOR + 1.2, 5, .1, 7.6, "steel", lambda f, a, y, z, x=x: np.where(np.floor(a - x) == 2, -3, np.where(z > FLOOR + 5, 1, -1)), 0, line=False)
    for x in (9, 23):  # what holds on to the beam
        s.box(x, 7, FLOOR + 11.6, 3, 2, 1.4, "black", lit=1, line=False).box(x - 2, 6.8, FLOOR + 13, 7, 2.4, 1.2, "black", lit=1, line=False)
    if near:
        lamp = ("amber", 5) if name == "front" else ("red", 4)
        s.dot(LONG - 1.4, 10.6, FLOOR + 2, *lamp).dot(LONG - 1.4, 5.4, FLOOR + 2, *lamp)
    keep(s)
