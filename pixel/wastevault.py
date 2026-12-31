"""A vault cut open: the rooms behind the one great door, a room for each chat, in rows that step back up the mountain with a walkway before each."""
import numpy as np

from waste import Lump, ball, bar, block, noise, pole, wheel
from wastelife import someone

WIDE, DEEP, TALL, WALK = 62, 34, 38, 16  # a room, and the walkway before it
LIGHT = {"open": .7, "ajar": -.2, "shut": -.9, "asleep": -2.1}


def room(state="open", wide=WIDE, paint="wsteal"):
    """The walls of a room as a hole in the rock: ribs of steel, a band of enamel, a grating for a floor and a strip of light under its ceiling. Its left front corner is at 0, 0, 0."""
    more = LIGHT[state]

    def skin(u, w, z, side):
        back, left, floor = side == 103, side == 101, side == 105
        a = np.where(back, u, w)
        wall = back | left
        rib = wall & (np.mod(a + 1, 15.2) < 2.4)
        strip = wall & (z > TALL - 6.4) & (z < TALL - 3.6)
        glow = {"open": "wslight", "ajar": "wsmust", "shut": "wsglow", "asleep": "wsblack"}[state]
        return [(wall, "wspanel", more - .3), (wall & (z < 13), paint, more), (wall & (np.abs(z - 13.4) < .8), "wsmust", more), (rib, "wsteel", more + .4), (strip, glow, .8 if state == "open" else 0 if state != "shut" else -1.4),
                (floor, "wscog", more + .8), (floor & ((np.mod(u, 6) < 1) | (np.mod(w, 6) < 1)), None, -1), (side == 2, None, 0)]
    out = block(-3, -DEEP - 2, -3, wide + 6, DEEP + 2, TALL + 3, "wscon", skin=skin, indoors=True, shadow=False)
    return [out.cut(block(0, -DEEP, 0, wide, DEEP + 60, TALL - 1, "wspanel"))]


def dark(lumps, more):
    """What stands in a room, as light or dark as the room is."""
    out = []
    for l in lumps:
        q = l.put((0, 0, 0))
        q.lit, q.indoors, q.shadow = q.lit + (0 if q.glow else more), True, False
        out.append(q)
    return out


def terminal(u, w, on=True, way="L"):
    """A desk with a screen of green letters."""
    screen = lambda a, b, z, side: [((side == 0) & (z > 11) & (z < 17), "wsglow" if on else "wsblack", 0), ((side == 0) & (z > 11.6) & (z < 16.4) & (np.mod(z, 2) < 1) & (noise(np.floor(z), np.floor(b)) > .4), "wsblack", 0)]
    return [block(u - 4, w - 8, 7.4, 9, 16, 1.6, "wsrust", lit=1), *[block(a, b, 0, 1.4, 1.4, 7.4, "wsteel") for a in (u - 3.6, u + 3) for b in (w - 7.4, w + 6)], block(u - 3.4, w - 4, 9, 5, 8, 9, "wscream", skin=screen), block(u + 2.4, w - 3, 9, 2, 6, .8, "wscloth", lit=1)]


def bunk(u, w, sleeper=None):
    out = [bar((u + a, w + b, 0), (u + a, w + b, 25), .8, "wsteel") for a in (0, 24) for b in (0, 10)]
    for z, c in ((6, "wsblue"), (18, "wsmust")):
        out += [block(u, w, z, 24, 10, 1.4, "wsteel"), block(u + .6, w + .6, z + 1.4, 22.8, 8.8, 2, c), block(u + .8, w + 1.6, z + 3.4, 5, 7, 1.4, "wscream", lit=1)]
    if sleeper:
        out += [ball(u + 5, w + 5, 11.4, 2.6, "skin1", lit=1), ball(u + 14, w + 5, 9.8, 8, "wsblue", 4, 2.6, lit=.6)]
    return out


def garden(u, w):
    out = []
    for i in range(3):
        out += [block(u + i * 13, w, 0, 10, 9, 5, "wscon"), block(u + i * 13 + 1, w + 1, 5, 8, 7, .8, "wswood"), *[ball(u + i * 13 + 2.6 + j * 4.6, w + 4.6, 8, 2.5, "wslawn", lit=1.2) for j in range(2)], *[ball(u + i * 13 + 3 + j * 4.4, w + 6.4, 9.4, 1.1, "wsred", lit=1) for j in range(2)]]
    return out + [block(u - 1, w + 2, 24, 38, 4, 1.6, "wslight", glow=True, lit=1)]


def reactor(u, w):
    rings = lambda a, b, z, side: [((np.mod(z, 7) < 2) & (side > 0), "wsteel", 1)]
    return [pole(u, w, 0, 10, 4, "wscon", 12), pole(u, w, 4, 7.4, 22, "wsglow", 12, skin=rings, glow=True), pole(u, w, 26, 8.6, 4, "wsteel", 12, lit=1), bar((u + 8, w, 12), (u + 22, w, 12), 2, "wsrust"), bar((u + 22, w, 12), (u + 22, w, 0), 2, "wsrust")]


def diner(u, w):
    out = [block(u, w, 0, 30, 6, 9, "wsred", skin=lambda a, b, z, side: [((side == 2) & (z > 7), "wsteel", 1)]), block(u - 1, w - 1, 9, 32, 8, 1.4, "wscream", lit=.6)]
    for i in range(3):
        out += [pole(u + 5 + i * 10, w + 11, 0, .9, 5.6, "wsteel"), pole(u + 5 + i * 10, w + 11, 5.6, 3, 1.6, "wsmust", 10, lit=.6)]
    return out + [pole(u + 24, w + 2, 10.4, 2.4, 5, "wsteel", 8, lit=1)]


def jukebox(u, w):
    arch = lambda a, b, z, side: [((side == 0) & (z > 6) & (z < 18), "wsfire", 1), ((side == 0) & (z > 8) & (z < 12), "wspanel", 1)]
    return [wheel(u, 13, 7, w, 6, "wsmust", 14), block(u - 7, w, 0, 14, 6, 13, "wsred", skin=lambda a, b, z, side: [((side == 2) & (np.abs(a - u) < 4.6) & (z > 3), "wsfire", 1), ((side == 2) & (np.abs(a - u) < 3) & (z > 6), "wspanel", 1)]), wheel(u, 13, 4.4, w + 5, 1.4, "wslight", 12, glow=True)]


def bench(u, w):
    return [block(u, w, 7, 26, 9, 2, "wswood", lit=1.4), *[block(u + a, w + 1, 0, 2, 7, 7, "wsteel") for a in (1, 23)], block(u + 4, w + 2, 9, 7, 5, 4, "wsmust"), wheel(u + 18, 12, 3, w + 3, 2, "wsteel", 10), block(u + 1, w - 4, 16, 24, 1.4, 9, "wsrust", lit=.6, skin=lambda a, b, z, side: [((side == 2) & (np.mod(a, 6) < 1.6) & (np.mod(z, 9) > 2), "wsteel", 1)])]


def stair(u, w, z0, z1, wide=9, up=1):
    """Yellow steps between two walkways."""
    n, out = int((z1 - z0) // 4), []
    for i in range(n):
        out.append(block(u + up * i * 4 - (0 if up > 0 else 4), w, z0 + i * 4, 4, wide, 3.4, "wsmust", indoors=True, shadow=False))
    far = up * n * 4
    return out + [bar((u, w + wide, z0 + 9), (u + far, w + wide, z1 + 9), .7, "wsmust", indoors=True, shadow=False, lit=1)]
