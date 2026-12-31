"""Who lives in the wasteland, and the small scenes one comes across: each made of a few plain lumps, so that one sees at once what it is. Along u is the way it goes."""
import numpy as np

from waste import Lump, ball, bar, barrel, block, noise, pole, stripes, wheel, wreck


def someone(coat="wswood", trousers="wsblack", step=0, hat="wsrust", hair=None, arms=(-.2, -.2), pack=None, skin="skin1", belt=None, k=1.):
    """A person. `step` is 0 to 3 and `arms` says how far each is raised: -1 hangs down, 0 is straight ahead, 1 is straight up."""
    s, out = 2.6 * np.sin(np.pi / 2 * step), []
    for e, a in ((-1, s), (1, -s)):
        out += [bar((0, e * 1.7, 9), (a, e * 1.7, 1), 1.6, trousers, r2=1.3, lit=1), block(a - 1.4, e * 1.7 - 1.3, 0, 3.6, 2.6, 1.8, "wswood", lit=-1)]
        up = arms[(e + 1) // 2]
        far = np.array([np.cos(up * np.pi / 2) * 5.4 * (up > -.9) + a * -.5 * (up <= -.9), e * 4.4, 15.4 + np.sin(up * np.pi / 2) * 6.4])
        out += [bar((0, e * 3.4, 15.4), tuple(far), 1.4, coat, r2=1.2), ball(*far, 1.4, skin, lit=1)]
    out += [pole(0, 0, 7.5, 3.8, 9.5, coat, 8, taper=.7), ball(0, 0, 20, 3.1, skin, lit=1)]
    if belt:
        out.append(pole(0, 0, 9, 3.9, 1.4, belt, 8))
    if hat:
        out += [pole(0, 0, 21.4, 4.6, 1, hat, 10), pole(0, 0, 22, 2.8, 2.6, hat, 8)]
    elif hair:
        out.append(ball(-.5, 0, 21, 3.3, hair, rz=2.8))
    if pack:
        out += [block(-6.6, -3, 9, 3.6, 6, 8, pack), bar((-5, -3.4, 18.4), (-5, 3.4, 18.4), 1.5, "wscloth")]
    return out


def dog(step=0, coat="wsochre"):
    s, out = 1.6 * np.sin(np.pi / 2 * step), []
    for i, (a, b) in enumerate(((-4, -1.6), (-4, 1.6), (3.4, -1.6), (3.4, 1.6))):
        out.append(bar((a, b, 5.5), (a + s * (1 if i in (0, 3) else -1), b, .5), 1.1, coat, r2=.9))
    return out + [ball(0, 0, 6.8, 5.6, coat, 2.5, 2.7), ball(-1.4, 0, 8, 4, "wsblack", 2.3, 2.1, lit=1), ball(6, 0, 10, 2.5, coat, 2.2, 2.3), bar((6, 0, 9.6), (9.6, 0, 8.8), 1.3, coat, r2=.9), ball(9.8, 0, 9.1, .8, "wsblack"),
                  bar((5, -1.5, 11.4), (4.6, -1.8, 14), .9, "wsblack", r2=.3), bar((5, 1.5, 11.4), (4.6, 1.8, 14), .9, "wsblack", r2=.3), bar((-5, 0, 8), (-9, 0, 12), .9, coat, r2=.5)]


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


def plant():
    return [pole(0, 0, 0, 3.4, 5, "wsrust", 8, taper=-1), *[bar((0, 0, 5), (np.cos(a) * 3.4, np.sin(a) * 3.4, 12), .8, "wslawn", lit=1) for a in (0, 2.1, 4.2)], *[ball(np.cos(a) * 3.6, np.sin(a) * 3.6, 12.6, 1.9, r, lit=1) for a, r in ((0, "wspink"), (2.1, "wsmust"), (4.2, "wspink"))]]


def radio(bob=0.):
    """A ball that drifts past and plays its music to nobody: a grille, short fins and long whiskers of wire."""
    z = 22 + bob
    out = [ball(0, 0, z, 6, "wscream"), wheel(0, z, 0, 0, 1, "wsteel")]
    out[1] = bar((4.4, 0, z), (6.8, 0, z), 3.6, "wsteel", 12, skin=lambda u, w, zz, side: [(np.mod(np.floor(w) + np.floor(zz), 2) == 0, "wsblack", 0)])
    for a, b in ((-1, -1), (-1, 1), (1, 0)):
        out.append(bar((-3, b * 3, z + a * 3), (-15, b * 7, z + a * 6), .5, "wsteel", lit=1))
    return out + [ball(0, 0, z, 6.3, "wsred", rw=6.3, rz=1), pole(0, 0, z + 5.4, 1.5, 2, "wsteel", 8), *notes(9, z + 6)]


def notes(u, z, n=2):
    out = []
    for i in range(n):
        p = np.array([u + i * 6, 0, z + i * 5.])
        out += [ball(*p, 1.5, "wsmust", glow=True, lit=1, line=False), bar(tuple(p + [1, 0, 0]), tuple(p + [1, 0, 5]), .5, "wsmust", glow=True, line=False), bar(tuple(p + [1, 0, 5]), tuple(p + [3.4, 0, 4]), .5, "wsmust", glow=True, line=False)]
    return out


def marcher(step=0, lamp=2):
    """A robot that has directed the traffic at an empty crossing for two hundred years: a traffic light for a head, a peaked cap on it, a striped body, large white gloves.
    `lamp` is the one that's lit: 0 red, 1 amber, 2 green, and it holds up a hand at red."""
    s, out = 2 * np.sin(np.pi / 2 * step), []
    for e, a in ((-1, s), (1, -s)):
        out += [bar((0, e * 2.8, 11), (a, e * 2.8, 2), 1.3, "wsteel", lit=1), pole(a + .8, e * 2.8, 0, 3, 2, "wsred", 10, lit=.4), ball(0, e * 6.4, 20.6, 2, "wsteel", lit=.6)]
        hand = (0, e * 14, 31) if lamp == 0 and e > 0 else (9, e * 10, 20) if lamp == 2 and e < 0 else (2, e * 8.4, 12.6)
        out += [bar((0, e * 6.6, 20.6), hand, 1.1, "wsteel", lit=.6), ball(*hand, 2.5, "wscream", lit=1)]
    out += [pole(0, 0, 10, 4.6, 12.6, "wscream", 12, taper=-1, skin=lambda u, w, z, side: [((side > 1) & (np.mod(z, 6.4) < 3.2), "wsfire", 0)]), pole(0, 0, 22.6, 1.5, 3, "wsteel", 8), block(-4.4, -4.4, 25, 8.8, 8.8, 17, "wsmust")]
    for i, (c, z) in enumerate((("wsred", 38.8), ("wsfire", 33.4), ("wsglow", 28))):
        lit = i == lamp
        dark = {"glow": lit, "lit": 1 if lit else -1, "line": False}
        out += [bar((4.2, 0, z), (5, 0, z), 2.5, c, 12, **dark), wheel(0, z, 2.5, 4.2, .8, c, 12, **dark)]
    return out + [pole(0, 0, 42, 5, 2, "wsblue", 10), pole(0, 0, 44, 5.4, 2.4, "wsblue", 10, taper=-.8, lit=.4), block(2, -4, 42, 5.4, 8, 1, "wsblack", lit=1), ball(5.2, 0, 44.6, 1.1, "wsmust", glow=True, lit=1)]


def windup(step=0, key=0.):
    """A tin toy as tall as a person that somebody must still be winding up: a square body in red and yellow tin, a square head with two dials for eyes, and a large key that turns in its back."""
    s, out = 1.8 * np.sin(np.pi / 2 * step), []
    for e, a in ((-1, s), (1, -s)):
        out += [block(a - 2.4, e * 3.4 - 2, 2, 4.8, 4, 8, "wsteel", lit=.6), block(a - 3.4, e * 3.4 - 2.8, 0, 8, 5.6, 2.6, "wsblue"), block(-1.6 - a, e * 8.4 - 1.5, 11, 3.6, 3, 11, "wsmust"), ball(.2 - a, e * 8.4, 10, 2.2, "wsred", lit=.6)]
    face = lambda u, w, z, side: [((side == 0) & (z < 15) & (z > 12.4) & (np.abs(w) < 4.6) & (np.mod(w + 5, 2.4) < 1.2), "wsblack", 1), ((side < 4) & (z > 20.6), "wsmust", 0)]
    out += [block(-4.6, -6.4, 9.6, 9.2, 12.8, 13, "wsred", skin=face), block(-3.6, -4.8, 24, 7.6, 9.6, 8.6, "wsteal", lit=.3), pole(0, 0, 22.4, 2, 2, "wsteel", 8)]
    out += [bar((4, e * 2.3, 28.6), (5, e * 2.3, 28.6), 1.8, "wslight", 10, glow=True, lit=1, line=False) for e in (-1, 1)] + [bar((5, e * 2.3 + .5, 28.4), (5.6, e * 2.3 + .5, 28.4), .8, "wsblack", line=False) for e in (-1, 1)]
    c, d = np.cos(key), np.sin(key)
    return out + [bar((-4, 0, 16), (-10, 0, 16), 1.1, "wsteel", lit=1), *[ball(-11, e * 4.2 * c, 16 + e * 4.2 * d, 3.6, "wsmust", 3.6 * abs(c) + 1.2, 3.6 * abs(d) + 2, lit=.6) for e in (-1, 1)], block(-2.4, -3, 32.6, 4.8, 6, 1.6, "wsred", lit=.4)]


def mole(up=1.):
    """It pops out of its hole, looks about with its large teeth, and is gone."""
    z = -9 + 12 * up
    heap = [ball(np.cos(a) * 9, np.sin(a) * 9, 0, 3.6, "wsground", rz=2.8, lit=.4) for a in np.arange(0, 6.2, .7)]
    return [pole(0, 0, 0, 8, .5, "wsblack", 12), *heap, bar((0, 0, z - 8), (1, 0, z + 4), 5, "wspink", 8, r2=4.2, lit=-.4), ball(2, 0, z + 5, 4.8, "wspink", 4.4, 4.4, lit=-.3), bar((3, 0, z + 4.4), (8.4, 0, z + 2.6), 3, "wspink", 8, r2=1.8), ball(8.8, 0, z + 3, 1.2, "wsred"),
            block(6.8, -1.3, z - 2.4, 1, 1.2, 3.4, "wscream", lit=1), block(6.8, .2, z - 2.4, 1, 1.2, 3.4, "wscream", lit=1), *[ball(4.6, e * 2.8, z + 7, .8, "wsblack", line=False) for e in (-1, 1)], *[ball(.4, e * 3.6, z + 8.6, 1.5, "wspink", rw=.8, lit=-1) for e in (-1, 1)],
            *[bar((3, e * 4.4, z - 1), (6, e * 4.4, .8), 1.3, "wspink") for e in (-1, 1)]]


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


def crow(ramp="wsblack", wings=False):
    out = [ball(0, 0, 3, 2.8, ramp, 1.7, 1.8, lit=1), ball(2.2, 0, 5, 1.5, ramp, lit=1), bar((3.2, 0, 5), (5, 0, 4.6), .6, "wsmust", r2=.2), bar((-2, 0, 3), (-5, 0, 2), 1, ramp, r2=.6)]
    return out + ([bar((0, e, 4), (-1.5, e * 6, 8), 1.4, ramp, r2=.4) for e in (-1, 1)] if wings else [])


def bones(pose="sit", hold=0):
    """What's left of somebody. `hold` is the side on which it holds another's hand."""
    c, out = "wscream", []
    if pose == "sit":
        out += [bar((0, 0, 8), (-.6, 0, 16), 1.1, c), *[bar((.6, -2.6, z), (.6, 2.6, z), .7, c) for z in (11.4, 13.4, 15.4)], ball(-.2, 0, 20, 2.9, c, lit=.6), *[ball(2.3, e * 1.2, 20.2, .8, "wsblack", line=False) for e in (-1, 1)]]
        for e in (-1, 1):
            out += [bar((0, e * 1.6, 8.4), (7, e * 1.8, 8.2), .9, c), bar((7, e * 1.8, 8.2), (7.6, e * 1.8, .8), .8, c), bar((-.4, e * 2.8, 15.6), (1, e * (4.6 if e != hold else 5.6), 11), .7, c), bar((1, e * (4.6 if e != hold else 5.6), 11), (4, e * (2.4 if e != hold else 7.4), 9.4), .7, c)]
    else:                                                                       # leaning back in a deckchair
        out += [bar((0, 0, 7), (-7, 0, 13), 1.1, c), *[bar((-2 - i * 1.7, -2.6, 9.4 + i * 1.6), (-2 - i * 1.7, 2.6, 9.4 + i * 1.6), .7, c) for i in range(3)], ball(-9.6, 0, 16.4, 2.9, c, lit=.6), block(-8, -2.8, 16.4, 1.2, 5.6, 1.6, "wsblack")]
        for e in (-1, 1):
            out += [bar((0, e * 1.6, 7), (7, e * 1.8, 9), .9, c), bar((7, e * 1.8, 9), (13, e * 1.8, 3), .8, c)]
        out += [bar((-6, 2.8, 12.6), (-3, 5.4, 9), .7, c), bar((-3, 5.4, 9), (2, 5.6, 9.6), .7, c), bar((-6, -2.8, 12.6), (-8, -5.4, 17), .7, c), bar((-8, -5.4, 17), (-10.6, -3, 19), .7, c)]
    return out


def bench():
    return [block(-4, -13, 5.6, 7, 26, 1.6, "wswood", lit=1.4), block(-5, -13, 9, 1.4, 26, 3, "wswood", lit=1.4), block(-5, -13, 13.4, 1.4, 26, 2.4, "wswood", lit=1.4), *[block(a, b, 0, 1.6, 1.6, 6, "wsteel") for a in (-4, 1.4) for b in (-11, 9.4)]]


def lovers():
    """Two on a bench, hand in hand since that morning, with a flower between them."""
    out = bench() + [l.put((0, -5.6, 0)) for l in bones("sit", 1)] + [l.put((0, 5.6, 0)) for l in bones("sit", -1)]
    return out + [pole(0, 5.6, 22, 3.6, .9, "wsred", 10), pole(0, 5.6, 22.4, 2.4, 1.8, "wsred", 8)]


def gnome(coat="wsblue", hat="wsred"):
    return [pole(0, 0, 0, 3, 6, coat, 8, taper=.8), ball(0, 0, 7.4, 2.4, "skin1", lit=1), bar((1.6, 0, 7.4), (1.9, 0, 4), 2, "wscream", r2=.5), pole(0, 0, 8.6, 2.7, 6.4, hat, 8, taper=2.5), ball(2.6, 0, 7.6, .8, "wspink", lit=.6, line=False)]


def poker():
    """Garden gnomes round a crate, in the middle of a hand. One has an ace too many."""
    out = [block(-5.6, -5.6, 0, 11.2, 11.2, 6, "wswood", lit=1.4), *[block(a, b, 6, 2, 2.6, .5, "wscream", lit=1) for a, b in ((-4, -3), (-1.4, 2), (2.2, -3.4), (2.4, 2.4))], pole(-1, -1.6, 6, 1.4, 2, "wsmust", 8, lit=1), pole(1, -.4, 6, 1.2, 1.2, "wsred", 8)]
    for a, coat, hat in ((225, "wsteal", "wsred"), (315, "wsblue", "wsmust"), (45, "wsmust", "wsteal"), (135, "wsred", "wsblue")):
        t = np.radians(a)
        m = np.array([[-np.cos(t), -np.sin(t), 0], [np.sin(t), -np.cos(t), 0], [0, 0, 1.]])
        out += [l.put((np.cos(t) * 13.5, np.sin(t) * 13.5, 0), m) for l in gnome(coat, hat)]
    return out


def teddy(c="wsochre"):
    out = [ball(0, 0, 4.6, 3.4, c, 3.2, 3.8, lit=.8), ball(.4, 0, 10.4, 3.3, c, 3.4, 3, lit=.8), ball(3, 0, 9.8, 1.5, "wscloth", lit=1), ball(4.2, 0, 10.3, .8, "wsblack", line=False)]
    for e in (-1, 1):
        out += [ball(0, e * 2.8, 13, 1.4, c, lit=.8), bar((1, e * 3, 6.6), (5, e * 3.6, 7.6), 1.4, c, lit=.8), bar((1, e * 1.8, 1.6), (6, e * 2.6, 1.4), 1.6, c, lit=.8), ball(2.8, e * 1.4, 11.4, .7, "wsblack", line=False)]
    return out


def drive():
    """A teddy at the wheel of an open wreck, and a gnome beside it who doesn't trust its driving."""
    body = [l for i, l in enumerate(wreck("wsred")) if i != 1]
    out = body + [block(-9, -5, 6.4, 15, 10, .8, "wsblack", lit=1), block(-9, -5, 7, 2, 10, 5, "wscream"), Lump([[1, 0, .7], [-1, 0, -.7], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], [13.2, -12.2, 5.4, 5.4, 12.4, -6.6], "wspanel", lit=.6), bar((3.4, 2.6, 7), (2, 2.6, 10), .6, "wsteel"), bar((1.8, 2.6, 9.6), (1.3, 2.6, 10.8), 2.3, "wsblack", 10)]
    return out + [l.put((-5, 2.7, 6.6)) for l in teddy()] + [l.put((-4, -2.8, 6.8)) for l in gnome("wsteal", "wsmust")]


def believer(c="wscloth"):
    """One of those who thank the bomb every evening for not going off: on its knees, hood up, a candle before it."""
    return [bar((-3, 0, 2), (0, 0, 9), 3.6, c, 8, r2=3), bar((-4, 0, 1.6), (4, 0, 1.6), 2.4, c), ball(1, 0, 12, 3.1, c, lit=.4), ball(2.6, 0, 11.4, 2.2, "skin2", lit=.6), *[bar((1, e * 2.4, 8), (5.6, e * .7, 9), 1.1, c, r2=.9) for e in (-1, 1)], ball(6, 0, 9.2, 1.1, "skin2", lit=1)]


def candle(tall=4):
    return [pole(0, 0, 0, 1.2, tall, "wscream", 8, lit=1), ball(0, 0, tall + 1.6, 1, "wsfire", rz=1.7, glow=True, lit=1, line=False)]


def deckchair():
    """Somebody who came a little too early, or too late: bones in a deckchair by the door, under a parasol, with a drink."""
    cloth = lambda u, w, z, side: [(np.mod(w + 20, 4) < 2, "wscream", 0)]
    out = [Lump([[-.65, 0, 1], [.65, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]], [5.6, -4.6, 5, 5, 1, 11], "wsteal", skin=cloth), block(0, -5, 4.4, 9, 10, 1, "wsteal", skin=cloth)]
    out[0] = Lump([[.85, 0, 1], [-.85, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]], [5.6, -4.4, 5, 5, 1, 11.4], "wsteal", skin=cloth)
    for e in (-5.4, 5.4):
        out += [bar((-11.4, e, 15.4), (3, e, 0), .8, "wswood", lit=1), bar((9, e, 5), (-5, e, 0), .8, "wswood", lit=1)]
    out += bones("lie")
    out += [bar((-13, -9, 0), (-11, -8, 36), .9, "wscream"), pole(-11, -8, 32, 15, 7, "wsred", 8, taper=13, skin=lambda u, w, z, side: [((side > 1) & (np.mod(side, 2) == 0), "wscream", 0)])]
    return out + [block(4, 8.4, 0, 6, 6, 5, "wswood", lit=1), pole(7, 11.4, 5, 1.3, 4, "wspanel", 8, lit=.6), bar((7, 11.4, 8), (8.6, 11.4, 12), .4, "wsred")]


def noodles(puff=0):
    """The noodle stall: a counter, a pot that steams day and night, a paper lamp, and the machine that cooks."""
    roof = Lump([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, .35, 1], [0, -.35, -1]], [15, 15, 12, 9, 27.6, -25], "wsred", skin=lambda u, w, z, side: [(np.mod(u, 6) < 3, "wscream", 0)])
    out = [block(-13, -1, 0, 26, 7, 8, "wsteal", skin=lambda u, w, z, side: [((side == 2) & (z > 6.4), "wsteel", 1), ((side == 2) & (np.mod(u, 5) < .9), None, -1)]), block(-14, -2, 8, 28, 9, 1.4, "wscream", lit=.4), roof]
    out += [bar((a, b, 0), (a, b, 24 if b < 0 else 22), .8, "wsteel") for a in (-13, 13) for b in (-7, 9)]
    out += [pole(-5, 2, 9.4, 3.6, 4, "wsteel", 10, lit=.6), pole(-5, 2, 13, 2.9, .6, "wsfire", 10, glow=True, lit=1), pole(4, 3, 9.4, 2, 1.8, "wsred", 8, taper=-.8), pole(9, 2.4, 9.4, 2, 1.8, "wspanel", 8, taper=-.8), bar((4, 3, 11), (6, 2, 14), .4, "wswood", lit=1)]
    out += [ball(12, 11, 18, 2.6, "wsfire", rz=3.2, glow=True, lit=1), *[l.put((3, -4, 6)) for l in [pole(0, 0, 0, 4, 8, "wsteel", 10), ball(0, 0, 10, 3.6, "wsteel", lit=.6), block(-2.4, 2.4, 9.4, 4.8, 1.6, 1.5, "wslight", glow=True, lit=1)]]]
    return out + [pole(-9, -5, 26, 1.7, 9, "wsteel", 8), pole(-9, -5, 35, 2.6, 1.4, "wsteel", 8, lit=1)] + [ball(-9 + np.sin(i * 1.2 + puff) * 1.6 - i, -5, 39 + i * 4, 1.6 + i * .6, "wscream", lit=.4, line=False, glow=True) for i in range(3)]


def umbrella(c="wsmust"):
    return [bar((5.4, -4.4, 12), (3, -2, 34), .6, "wswood", lit=1), pole(2, -1, 30, 11, 5, c, 8, taper=9.4, skin=lambda u, w, z, side: [((side > 1) & (np.mod(side, 2) == 0), "wsteal", 0)])]


def station(turn=0.):
    """A filling station of the days when everything was to run on atoms: a teal roof that sweeps up like a wing over two pumps, and on a mast a red ball with three rings
    of lamps that still go round it."""
    glass = lambda u, w, z, side: [((side == 2) & (z > 3) & (z < 14) & (np.mod(u + 40, 10) > 1.6), "wspanel", -.4), ((side == 0) & (z > 3) & (z < 14) & (np.mod(w + 14, 9) > 1.6), "wspanel", -1), ((side < 4) & (z > 15.4), "wsred", 0)]
    out = [block(-40, -12, 0, 30, 24, 18, "wscream", skin=glass), block(-41, -13, 18, 32, 26, 2, "wsteal")]
    wing = lambda u, w, z, side: [((side == 2) | (side == 0), "wscream", 1), ((side == 4) & (np.mod(w + 20, 12) < 1.4), None, -1), ((side == 4) & (noise(np.floor(u / 7), np.floor(w / 7), 2) > .9), "wsrust", 0)]
    out += [Lump([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [-.24, 0, 1], [.24, 0, -1]], [34, 6, 20, 16, 25.4, -21.6], "wsteal", skin=wing)]
    out += [bar((22, w, 0), (28, w, 28), 1.5, "wscream", lit=.6) for w in (-12, 16)]
    for u in (6, 17):                                                          # the pumps, each with a round lit head
        out += [block(u - 3, 20, 0, 6, 5, 11, "wsred", skin=lambda a, w, z, side: [((side == 2) & (z > 5.6) & (z < 9), "wscream", 1)]), wheel(u, 14, 3, 21, 2.6, "wslight", 12, glow=True)]
    m, right, up = np.array([-26, -4, 0.]), np.array([.5, -.5, 0]), np.array([0, 0, 1.])
    mid = m + up * 56
    out += [bar(tuple(m + up * 18), tuple(m + up * 48), 1.8, "wscream", lit=.6), ball(*mid, 6, "wsred", lit=.6)]
    for i in range(3):                                                         # three rings round it, drawn flat to the eye
        t = i * np.pi / 3 + np.pi / 6
        spot = lambda q: mid + 8. + right * (19 * np.cos(q) * np.cos(t) - 6 * np.sin(q) * np.sin(t)) + up * (19 * np.cos(q) * np.sin(t) + 6 * np.sin(q) * np.cos(t))
        ring = [spot(q) for q in np.linspace(0, 2 * np.pi, 25)]
        out += [bar(tuple(p), tuple(q), .7, "wsmust", lit=.8, line=False, shadow=False) for p, q in zip(ring, ring[1:])] + [ball(*spot(turn * 2 * np.pi + i * 2.1), 2.2, "wslight", glow=True, lit=1)]
    return out


def saucer():
    """Something that came down at the edge of the map one night, and isn't there on most days."""
    tilt = np.array([.34, .1, 1.])
    tilt /= np.linalg.norm(tilt)
    p = lambda t: tuple(np.array([0, 0, 7.]) + tilt * t)
    lamps = []
    s = np.cross(tilt, [0, 1, 0.])
    s /= np.linalg.norm(s)
    q = np.cross(tilt, s)
    for i in range(12):
        a = i * np.pi / 6
        lamps.append(ball(*(np.array(p(.4)) + (s * np.cos(a) + q * np.sin(a)) * 21.4), 1.5, "wsglow", glow=True, lit=1 if i % 3 else -1, line=False))
    furrow = [ball(26 + i * 9, 2 + i, 0, 9 - i * 1.4, "wsground", 7 - i, 2.4, lit=-1) for i in range(4)]
    return furrow + [bar(p(-5), p(0), 10, "wsteel", 20, r2=21.5, lit=.4), bar(p(0), p(5), 21.5, "wsteel", 20, r2=10, lit=.6), bar(p(5), p(6), 9.6, "wsred", 20), ball(*p(6), 8.4, "wsglow", lit=.4)] + lamps
