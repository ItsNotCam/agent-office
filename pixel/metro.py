"""The metro: a raised track, a station with stairs down to the street, and a train of two cars. It only ever runs along x."""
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
s.box(0, 0, 25, 72, 14, 4, "steel", edge, 0).box(0, 14, 26, 58, .3, 2, "plum", lit=1, line=False)
for k in range(9):  # the stairs come down towards us
    s.box(59, 14 + 3 * k, 0 if k > 6 else 26 - 3 * k - 5, 12, 3, 3 if k == 8 else 6 if k == 7 else 5, "steel", lit=0)
for x in (2, 55):  # lamps
    s.box(x, 11.5, 29, 1, 1, 12, "black", lit=1).box(x - 1, 10.5, 41, 3, 3, 2, "amber", lit=1)
s.box(16, 9, 29, 12, 3, 1, "wood", lit=1).box(17, 10, 28, 1, 1, 2, "black").box(26, 10, 28, 1, 1, 2, "black")  # a bench
s.box(66, 40, 0, 1.4, 1.4, 21, "steel", lit=1).box(60, 40, 21, 13, 1.6, 12, "plum", lit=1)  # the sign by the stairs, with an M on it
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
    s.box(0, 3, TOPS + 2, LONG, 10, 11, "paper", lit=-1).box(1, 4, TOPS + 13, LONG - 2, 8, 1.4, "steel", lit=0)
    s.box(0, 13, TOPS + 3, LONG, .1, 2, "plum", lit=1, line=False).box(1.5, 13, TOPS + 6.5, LONG - 3, .1, 4.5, "amber", glass, 1, line=False)
    for x in (7, 24):  # doors
        s.box(x, 13.1, TOPS + 2.4, 5, .1, 9, "steel", lambda f, a, y, z, x=x: np.where(np.floor(a - x) == 2, -3, np.where(z > TOPS + 6, 1, 0)), 0, line=False)
    if name != "car":
        s.box(LONG, 4, TOPS + 6.5, .1, 8, 5, "glass" if name == "front" else "navy", lit=0, line=False).box(LONG, 3, TOPS + 3, .1, 10, 2, "plum", lit=1, line=False)
        lamp = ("amber", 5) if name == "front" else ("red", 4)
        s.dot(LONG + .2, 11.4, TOPS + 3.5, *lamp).dot(LONG + .2, 4.6, TOPS + 3.5, *lamp)
    keep(s)
