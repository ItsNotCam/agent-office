"""Characters of the wasteland that the user has seen and settled: the suit of plate, the hovering butler, the great horned lizard and the one who thanks the bomb.
Each returns lumps, like those in wastelife."""
import numpy as np
from waste import ball, bar, block, Lump, pole


def armour(step=0):
    """Someone in a heavy suit of plate that shakes the ground: a barrel of a chest under a high collar, and out of it a helmet with two round lenses that glow and a hose to the
    chest. Broad plates on the shoulders, thick legs, tanks on its back."""
    s, out = 2.6 * np.sin(np.pi / 2 * step), []
    for e, a in ((-1, s), (1, -s)):
        out += [bar((0, e * 4, 15), (a, e * 4.6, 5), 2.7, "wscog", r2=4.2, sides=8, lit=1.4), block(a - 3.6, e * 4.6 - 3.6, 0, 9.4, 7.2, 3.8, "wsteel"), ball(a * .5 + 2.4, e * 4.3, 10.4, 2.3, "wsteel", lit=.6),
                Lump([[0, e, .55], [0, -e, 0], [1, 0, .25], [-1, 0, .25], [0, 0, -1], [0, 0, 1]], [13.6 + 25 * .55, -5.4, 5 + 6, 5 + 6, -22, 29.6], "wsteel", lit=.5),
                bar((0, e * 10.6, 23), (2.4 - a, e * 11.4, 15), 2, "wscog", r2=3.1, sides=8, lit=1.4), bar((2.4 - a, e * 11.4, 13), (3.4 - a, e * 11.4, 10), 3.2, "wsteel", r2=2.4, sides=8)]
    out += [pole(0, 0, 13, 5.4, 4, "wscog", 8, lit=1), pole(0, 0, 16.6, 6.2, 10.4, "wsteel", 8, taper=-1.6), pole(0, 0, 27, 6, 3, "wscog", 10, taper=-.6, lit=1)]
    out += [pole(.6, 0, 28, 4.6, 6, "wsteel", 10, lit=1), ball(.6, 0, 34, 4.6, "wsteel", rz=2.6, lit=.8), block(3.4, -3.6, 29, 2, 7.2, 5, "wsblack", lit=.4)]
    out += [bar((5.2, e * 1.9, 32), (6.2, e * 1.9, 32), 1.35, "wsmust", 10, glow=True, lit=1, line=False) for e in (-1, 1)]
    out += [bar((5, 0, 29.4), (7.4, 0, 29), 1.7, "wsteel", 8, lit=.6), bar((7, .6, 28.6), (8.6, 2.6, 24), 1.1, "wsrust"), bar((8.6, 2.6, 24), (6.6, 4, 20), 1.1, "wsrust")]
    return out + [bar((-8, e * 3, 15), (-8, e * 3, 28), 2.3, "wsrust") for e in (-1, 1)]


def butler(bob=0., tool=True):
    """A round kettle of a robot that hovers on a flame, with one large eye and a bow tie. It waters a plant that is plastic."""
    z = 13 + bob
    out = [bar((0, 0, z - 13 + 4), (0, 0, z - 5), .6, "wsfire", r2=2.6, glow=True, lit=1, line=False), pole(0, 0, z - 6, 3, 3, "wsteel", 10), ball(0, 0, z + 3, 8, "wsteal", lit=.3), ball(0, 0, z + 3, 8.25, "wsteel", rz=1.3, lit=1),
           ball(5.4, .6, z + 7, 3.4, "wscream", lit=.4), ball(7.8, .8, z + 7.4, 1.6, "wsblack"), pole(0, 0, z + 10.4, 2.2, 1.6, "wsteel", 8, lit=1), bar((0, 0, z + 11), (-1, 0, z + 18), .5, "wsteel"), ball(-1, 0, z + 18.4, 1.3, "wsred", glow=True, lit=1)]
    for e in (-1, 1):
        out.append(Lump([[0, e, 0], [0, -e, .0], [0, -e * .55, 1], [0, -e * .55, -1], [1, 0, 0], [-1, 0, 0]], [4, 0, z - .2 + .4, -(z - .2) + .4, 8.6, -6.4], "wsred", lit=1))
        elbow, hand = (4, e * 9, z), (11, e * 7.6, z + (1 if e > 0 else -3))
        out += [bar((1, e * 7, z + 2), elbow, 1, "wsteel"), bar(elbow, hand, .9, "wsteel", lit=1), ball(*hand, 1.4, "wsteel", lit=1)]
    if tool:                                                                    # a watering can
        out += [pole(14, 7.6, z - 1, 2.8, 4.6, "wsmust", 8), bar((16, 7.6, z + 1), (21, 7.6, z + 3.4), .8, "wsmust"), *[ball(22 + i * .9, 7.6, z + 2.4 - i * 3.2, .7, "wspanel", glow=True, lit=1, line=False) for i in range(3)]]
    return out


def horned(step=0, jaw=.6):
    """The very large lizard that everyone keeps away from, twice as tall as a person: a hump of a back with spines, a broad short snout full of teeth under two great curved horns,
    arms to the knee with claws like sickles, a heavy tail."""
    s, c, out = 3 * np.sin(np.pi / 2 * step), "wsochre", []
    for e, a in ((-1, s), (1, -s)):
        out += [bar((-3, e * 6, 23), (4 + a, e * 8, 14), 5.4, c, 8, r2=3.6, lit=-.3), bar((4 + a, e * 8, 14), (-3 + a, e * 8, 5), 3, c, r2=2.2, lit=-.3), bar((-3 + a, e * 8, 4), (4 + a, e * 8, 1.6), 2.3, c),
                *[bar((4 + a, e * 8 + i * 1.8, 1.8), (8 + a, e * 8 + i * 2.6, .5), 1.1, "wscream", r2=.3) for i in (-1, 0, 1)]]
        out += [ball(5, e * 9.6, 39, 5, c, lit=.2), bar((5, e * 11, 39), (10, e * 15.4, 27), 3.3, c, 8, r2=2.5), bar((10, e * 15.4, 27), (17, e * 14, 19), 2.5, c, 8, r2=2.6)]
        for i in (-1, 0, 1):                                                   # its claws, bent like sickles
            p, q, r = (18, e * 14 + i * 2, 18.6), (23.4, e * 14 + i * 3, 15.6), (24, e * 14 + i * 3.2, 9)
            out += [bar(p, q, 1.25, "wscream", r2=1), bar(q, r, 1, "wscream", r2=.25)]
    out += [bar((-5, 0, 23), (4, 0, 38), 8.6, c, 8, r2=10), bar((-1, 0, 22), (8, 0, 36), 6.4, "wscloth", 8, r2=7, lit=-.8), ball(-2, 0, 41, 9, c, 9, 7, lit=.2)]
    out += [bar((-7, 0, 22), (-19, 0, 13), 6, c, 8, r2=4), bar((-19, 0, 13), (-31, 2, 7), 4, c, 8, r2=2.2), bar((-31, 2, 7), (-42, 6, 9), 2.2, c, 6, r2=.4)]
    out += [bar((4, 0, 42), (13, 0, 46), 5.6, c, 8, r2=5), ball(14.6, 0, 47.4, 5.8, c, 6, 4.8, lit=.3)]
    out += [block(16, -4.6, 44.4, 9.4, 9.2, 4.6, c, lit=.2), block(15, -4, 40.6 - jaw * 2.4, 8.6, 8, 2.4, c, lit=-.4), block(16, -3.6, 42.6 - jaw * 2, 8, 7.2, 3.6, "wsred", lit=-2)]                  # upper jaw, lower jaw, and the dark between
    out += [bar((24.8, w, 44.8), (24.8, w, 41.8), .9, "wscream", r2=.2, lit=1, line=False) for w in (-3.6, -1.2, 1.2, 3.6)] + [bar((u, 4.2, 44.8), (u, 4.2, 42), .9, "wscream", r2=.2, lit=1, line=False) for u in (18, 20.4, 22.8)]
    for e in (-1, 1):                                                          # horns: out, forward and up
        a, b, d = (12, e * 4.6, 50.6), (9.6, e * 11, 54.6), (14, e * 14.6, 60)
        out += [bar(a, b, 2.5, "wscream", 8, r2=2.1), bar(b, d, 2.1, "wscream", 8, r2=1.3), bar(d, (21, e * 13.4, 64), 1.3, "wscream", 8, r2=.3), ball(19.4, e * 4, 49.4, 1.2, "wsfire", glow=True, lit=1, line=False), bar((16, e * 4.4, 51.4), (21, e * 4, 50.4), 1.1, c, lit=-1)]
    return out + [bar((-9 + i * 4, 0, 45.4 + min(i, 2) * 1.6), (-14 + i * 4, 0, 51 + min(i, 2) * 2), 1.5, "wscream", r2=.2) for i in range(4)]


def believer(c="wscloth"):
    """One of those who thank the bomb every evening for not going off: on its knees, hood up, a candle before it."""
    return [bar((-3, 0, 2), (0, 0, 9), 3.6, c, 8, r2=3), bar((-4, 0, 1.6), (4, 0, 1.6), 2.4, c), ball(1, 0, 12, 3.1, c, lit=.4), ball(2.6, 0, 11.4, 2.2, "skin2", lit=.6), *[bar((1, e * 2.4, 8), (5.6, e * .7, 9), 1.1, c, r2=.9) for e in (-1, 1)], ball(6, 0, 9.2, 1.1, "skin2", lit=1)]
