"""A shelter cut open: the rooms behind the one great door, a room for each chat, in rows that step back up the mountain with a walkway before each."""
import numpy as np

from waste import Lump, ball, bar, block, noise, pole, wheel
from wastelife import someone

WIDE, DEEP, TALL, WALK = 74, 36, 40, 16  # a room, and the walkway before it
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
        out += [ball(u + 5, w + 5, 11.4, 2.9, "skin1", lit=2.4), ball(u + 14, w + 5, 9.8, 8, "wscream", 4, 2.8, lit=.8)]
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


# ---------- the mountain cut open: closed rooms like barrels in the earth, and a lift between them ----------

PAINT = {"desks": "wsteal", "diner": "wsred", "engine": "wsglow", "bunks": "wsblue", "garden": "wslawn", "workshop": "wsfire", "music": "wsmust", "school": "wsteal"}


def barrel_of(u, z, wide, tall, w0, w1, ramp, bend=11, **k):
    """A room's outline, a floor and two walls under a round ceiling, from w0 to w1. Its sides: 0 front, 1 back, 2 floor, 3 right, 4 left, the rest is ceiling."""
    n, p = [[0, 1, 0], [0, -1, 0], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 0, 1]], [(0, w1, 0), (0, w0, 0), (0, 0, z), (u + wide, 0, 0), (u, 0, 0), (0, 0, z + tall)]
    for a in (.35, .8, 1.22):
        for s in (1, -1):
            m = (u + wide - bend if s > 0 else u + bend, 0, z + tall - bend)
            n.append([s * np.cos(a), 0, np.sin(a)])
            p.append((m[0] + s * np.cos(a) * bend, 0, m[2] + np.sin(a) * bend))
    return Lump(n, [np.dot(a, b) for a, b in zip(n, p)], ramp, **k)


def chamber(kind="desks", state="open", wide=WIDE, tall=TALL, deep=DEEP):
    """A room cut open: a thick rim of steel, padded walls in cream over a band of the room's own colour, a long lamp under the ceiling. How light it is says how its chat is."""
    more, own = LIGHT[state], PAINT[kind]
    lamp = {"open": "wslight", "ajar": "wsmust", "shut": "wsglow", "asleep": "wsblack"}[state]

    def skin(u, w, z, side):
        back, left, floor = side == 101, side == 104, side == 102
        a, wall = np.where(back, u, w + 40), back | left
        seam = wall & (z > 15) & ((np.mod(a, 13) < 1) | (np.abs(z - 25) < .5))
        return [(side >= 100, "wscream", more - .8 + .3 * back), (wall & (z < 14), own, more - .2), (wall & (np.abs(z - 14.4) < .9), "wsteel", more + .4), (seam, None, -.6),
                (back & (np.abs(z - tall + 7) < 1.4) & (np.abs(u - wide / 2) < wide * .34), lamp, 1.4 if state == "open" else .4 if state == "ajar" else -1),
                (left & (z < 23) & (np.abs(w + deep * .45) < 6.4), "wsteel", more), (left & (z < 21.6) & (np.abs(w + deep * .45) < 5), "wsblack", 0),
                (floor, "wscog", more + 1), (floor & ((np.mod(u, 8) < 1) | (np.mod(w, 8) < 1)), None, -.8), (side == 0, None, .2), ((side == 0) & (np.mod(u + z, 14) < 1.6), "wsrust", 0)]
    hole = barrel_of(0, 0, wide, tall, -deep, 60, "wscream")
    return [barrel_of(-4, -4, wide + 8, tall + 8, -deep - 3, 2.4, "wsteel", bend=15, skin=skin, indoors=True, shadow=False).cut(hole)]


def sign(state, wide=WIDE, tall=TALL):
    """How a room's chat is, on the rim over it, told by its shape as well as its colour, so that it's read from far off: a long white bar = at work, two amber blocks = waiting,
    one short green bar = done, a small dark one = asleep."""
    c, bars = {"open": ("wslight", ((-.34, .68),)), "ajar": ("wsamber", ((-.3, .22), (.08, .22))), "shut": ("wsglow", ((-.13, .26),)), "asleep": ("wsblack", ((-.07, .14),))}[state]
    out = []
    for a, b in bars:
        u, w = wide * (.5 + a), wide * b
        out += [block(u - 1.4, -1, tall + 3, w + 2.8, 5, 7, "wscog", indoors=True), block(u, 0, tall + 4.4, w, 5, 4.4, c, glow=state != "asleep", lit=.8 if state != "asleep" else .6, line=False)]
    return out


def open_room(kind="desks", state="open", wide=WIDE, tall=TALL, deep=DEEP):
    """A room as a doll's house shows it, without a lid or a front: a floor of grating, a back wall with a round top, padded in cream over a band of the room's own colour, a side wall with
    a door in it, and a long lamp. How light it all is says how its chat is."""
    more, own = LIGHT[state] * .75, PAINT[kind]
    lamp = {"open": "wslight", "ajar": "wsamber", "shut": "wsglow", "asleep": "wsblack"}[state]

    def skin(u, w, z, side):
        back, left = side == 0, side == 3
        a = np.where(back, u, w + 40)
        seam = (z > 15) & ((np.mod(a, 13) < 1) | (np.abs(z - 26) < .5))
        return [(back | left, "wscream", more - .5 - .5 * left), ((back | left) & seam, None, more - 1.1), ((back | left) & (z < 14), own, more - .3), ((back | left) & (np.abs(z - 14.4) < .9), "wsteel", more + .4),
                (back & (np.abs(z - tall + 6) < 1.5) & (np.abs(u - wide / 2) < wide * .3), lamp, 1.2 if state == "open" else .4 if state == "ajar" else -1),
                (left & (z < 25) & (np.abs(w + deep * .5) < 7.4), "wsteel", more + .3), (left & (z < 23) & (np.abs(w + deep * .5) < 5.6), "wsblack", 0)]
    grate = lambda u, w, z, side: [(side == 4, "wscog", more + 1.1), ((side == 4) & ((np.mod(u, 10) < 1) | (np.mod(w, 10) < 1)), None, -.6), ((side != 4) & (np.mod(u + w, 14) < 1.6), "wsrust", 0)]
    out = [block(-4, -deep - 3, -5, wide + 8, deep + 6, 5, "wsteel", skin=grate), barrel_of(-4, 0, wide + 8, tall, -deep - 3, -deep, "wsteel", bend=12, skin=skin),
           Lump([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, .5, 1], [0, 0, -1]], [0, 4, 2, deep, tall - 2 - deep * .5, 0], "wsteel", skin=lambda u, w, z, side: skin(u, w, z, np.where(side == 0, 3, 9)))]
    for l in out:
        l.indoors, l.shadow = True, False
    return out


def nightlight(u=68, w=-30):
    """A small blue lamp for those asleep, and how it lies on them: (lumps, lamps)."""
    return [pole(u, w, 0, 1.6, 9, "wsteel", 8, indoors=True, shadow=False), ball(u, w, 11, 2.6, "wspanel", glow=True, lit=1)], [((u - 34, w + 20, 30), 62, .62, (120, 160, 235))]


def furniture(kind):
    """A few large pieces to a room, so that one knows it at a glance."""
    if kind == "desks":
        return terminal(18, -20) + terminal(42, -20)
    if kind == "diner":
        return diner(18, -27)
    if kind == "engine":
        return reactor(20, -19) + [pole(50, -26, 0, 4, 20, "wsrust", 10), ball(50, -26, 21, 4, "wsrust")]
    if kind == "bunks":
        return bunk(6, -31, True) + bunk(36, -31, True)
    if kind == "garden":
        return garden(11, -27)
    if kind == "workshop":
        return bench(20, -29) + [pole(12, -14, 0, 4, 9, "wsrust", 10), pole(12, -14, 9, 4.2, 1, "wsglow", 10, glow=True)]
    if kind == "music":
        return jukebox(16, -31) + [block(34, -31, 0, 22, 8, 5, "wsred"), block(34, -32, 5, 22, 3, 7, "wsred", lit=.4)]
    board = lambda u, w, z, side: [((side == 2) & (z > 14) & (z < 28), "wsgreen", 1), ((side == 2) & (z > 18) & (z < 24) & (noise(np.floor(u / 2), np.floor(z / 3), 5) > .66), "wscream", 1)]
    return [block(18, -32, 12, 34, 2, 18, "wswood", lit=1, skin=board)] + [l for u in (20, 34, 48) for l in (block(u - 4, -15, 6, 8, 6, 1.2, "wswood", lit=1.4), pole(u, -12, 0, 1, 6, "wsteel"))]


def dweller(hair="wswood", step=0, arms=(-.8, -.8)):
    """Someone who lives in there: teal overalls, a red scarf."""
    return someone("wsteal", "wsteal", step, None, hair, arms, belt="wscream") + [pole(0, 0, 15.6, 3.2, 1.8, "wsred", 8, lit=.6)]


def lift(tall, at, wide=20, deep=20):
    """The shaft that joins the floors: a cage on a rope with its counterweight, and the wheel at the top."""
    rails = lambda u, w, z, side: [(side >= 100, "wscream", -1.2), ((side >= 100) & (np.mod(z, 24) < 12), "wsmust", 0), ((side == 101) & (np.abs(np.abs(u - wide / 2) - 6) < .8), "wsteel", 1), ((side >= 100) & (np.mod(z, 12) < 1.2), "wsteel", 0)]
    out = [barrel_of(-3, -4, wide + 6, tall + 8, -deep - 3, 2.4, "wsteel", bend=9, skin=rails, indoors=True, shadow=False).cut(barrel_of(0, 0, wide, tall, -deep, 60, "wscog", bend=8))]
    mid = wide / 2
    cage = [block(3, -15, at, wide - 6, 13, 1.6, "wsmust", lit=.6), block(3, -15, at + 24, wide - 6, 13, 2, "wsmust", lit=.6), *[bar((a, b, at), (a, b, at + 25), .8, "wsmust") for a in (3.6, wide - 3.6) for b in (-14, -3)], ball(mid, -8, at + 21.6, 1.8, "wslight", glow=True, lit=1)]
    rope = [bar((mid, -8, at + 26), (mid, -8, tall - 7), .5, "wsblack", lit=1), wheel(mid, tall - 7, 5, -10, 2, "wsteel", 12, lit=.6)]
    return out + [_in(l) for l in cage + rope]


def _in(l):
    q = l.put((0, 0, 0))
    q.indoors, q.shadow = True, False
    return q
