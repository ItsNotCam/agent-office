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


def saucepan(step=0):
    """The Saucepan Knight, who guards a town in what the kitchens left: an oven door for a breastplate with its window and knobs, pan lids on the shoulders, a colander on the head
    with a red feather duster for a plume, a big lid on the back for a shield and a broom for a lance."""
    s, out = 2.4 * np.sin(np.pi / 2 * step), someone("wsred", "wsblue", step, None, None, (-.95, .1), belt="wswood")
    oven = lambda u, w, z, side: [((side == 0) & (np.abs(w) < 3) & (z > 9.6) & (z < 13.4), "wsblack", .6), ((side == 0) & (z > 15) & (np.mod(w + 4, 2.6) < 1.3), "wsred", .4)]
    out += [block(2.8, -4.4, 8.4, 2.4, 8.8, 8.8, "wscream", lit=.4, skin=oven), bar((5.6, -3, 14.4), (5.6, 3, 14.4), .6, "wsteel", lit=1, line=False)]
    out += [ball(0, e * 5, 17, 3, "wsteel", rz=1.4, lit=.8) for e in (-1, 1)] + [ball(0, e * 5, 18.6, .8, "wsblack") for e in (-1, 1)]
    holes = lambda u, w, z, side: [((np.mod(u + z, 2.2) < .9) & (np.mod(w + z, 2.2) < .9) & (z > 22), "wsblack", .6)]
    out += [ball(0, 0, 22.6, 4.6, "wsteel", rz=3.6, lit=.8, skin=holes), pole(0, 0, 21.6, 5.4, 1, "wsteel", 12, lit=1), bar((0, 0, 25), (-3, 0, 30), 1.1, "wsred", 8, r2=2.6)]
    out += [bar((-5.4, 0, 13), (-4, 0, 13), 6.6, "wsteel", 14, lit=.6)]
    return out + [bar((5, -5, 2), (5, -5, 33), .8, "wswood", lit=1), bar((5, -5, 32), (5, -5, 38), 1.6, "wsmust", 8, r2=3, lit=.4)]


def urn(step=0, tool=True):
    """The tea urn that never stopped serving: a tall brass samovar on one wheel, with a tap for a nose, two gauges for eyes, a cup for a hat and a tea towel over its arm.
    It also waters a plant, which is plastic. `step` turns the wheel and rocks it."""
    lean, a0 = .9 * np.sin(np.pi / 2 * step), step * np.pi / 8
    out = [wheel_at(0, 0, 6, 6, 2.6, a0), *[bar((0, e * 2.4, 6), (lean * .4, e * 3, 12), .8, "wsteel", lit=1) for e in (-1, 1)]]
    out += [pole(lean * .5, 0, 12, 5, 3, "wsrust", 12, taper=-2, lit=.6), pole(lean * .6, 0, 15, 7, 11, "wsmust", 14, taper=.6, lit=.3), pole(lean * .6, 0, 18.4, 7.2, 1.2, "wsrust", 14, lit=1), pole(lean * .8, 0, 26, 6.8, 3, "wsmust", 14, taper=3.4, lit=.8)]
    out += [pole(lean, 0, 29, 1.8, 1, "wscream", 10), pole(lean, 0, 30, 2.2, 3.4, "wscream", 10, taper=-1.2, lit=.6), bar((lean, 3, 31), (lean, 4.8, 32.4), .6, "wscream")]
    for e in (-1, 1):                                                          # gauges, each with its needle
        out += [bar((6, e * 2.9, 23.4), (7.6, e * 2.9, 23.4), 2.2, "wscream", 12, lit=.6), bar((7.8, e * 2.9, 22.8), (7.8, e * 2.9 + 1, 24.4), .4, "wsblack", line=False)]
    out += [bar((6.6, 0, 19.6), (10.6, 0, 19.4), 1, "wsteel", 8, lit=1), bar((10.4, 0, 19.6), (10.4, 0, 16.8), .9, "wsteel", 8, lit=1), bar((9, -1.6, 21.4), (9, 1.6, 21.4), .6, "wsred", lit=.6)]
    out += [bar((0, -6.6, 21), (6, -10, 18), 1, "wsteel", lit=1), block(3, -11.4, 12, 3.4, 2.4, 7, "wscream", lit=.4, skin=lambda u, w, z, side: [(np.mod(z, 2.6) < .9, "wsred", 0)])]
    out += [bar((0, 6.6, 21), (6, 9.6, 19), 1, "wsteel", lit=1), bar((6, 9.6, 19), (12, 8, 20), .9, "wsteel", lit=1)]
    if tool:                                                                    # a watering can
        out += [pole(14, 7.6, 17, 2.8, 4.6, "wsteal", 8), bar((16, 7.6, 19), (21, 7.6, 21.4), .8, "wsteal"), *[ball(22 + i * .9, 7.6, 20.4 - i * 3.6, .7, "wspanel", glow=True, lit=1, line=False) for i in range(4)]]
    return out


def wheel_at(u, w, z, r, wide, turn=0.):
    """A spoked wheel that stands along u and rolls that way."""
    spokes = lambda a, b, c, side: [((np.hypot(a - u, c - z) < r * .74) & (np.mod(np.arctan2(c - z, a - u) - turn, np.pi / 4) > .3) & (np.hypot(a - u, c - z) > r * .28), "wsblack", 1)]
    return bar((u, w - wide / 2, z), (u, w + wide / 2, z), r, "wsred", 16, lit=.4, skin=spokes)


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


def mossback(step=0, blink=False):
    """The oldest thing in the wasteland: a lizard as long as a bus, on four bowed legs, so slow that a garden has grown on its back, with a crooked tree in it and a crow's bench.
    It has a wide coral frill, a round snout and sleepy eyes, and harms nobody."""
    out, c = [], "wsteal"
    for i, (u, e) in enumerate(((-15, -1), (-15, 1), (14, -1), (14, 1))):       # opposite legs go together
        s = 3 * np.sin(np.pi / 2 * step) * (1 if i in (0, 3) else -1)
        out += [bar((u, e * 9, 13), (u + s * .5, e * 17, 11), 4, c, 8, r2=3.4, lit=-.4), bar((u + s * .5, e * 17, 11), (u + s, e * 17, 2), 3.4, c, 8, r2=3, lit=-.4), ball(u + s + 1.6, e * 17, 1.6, 4, c, rz=1.8, lit=.4)]
    sway = 2 * np.sin(np.pi / 2 * step)
    out += [ball(0, 0, 14, 25, c, 12.6, 9.4, lit=.1), ball(3, 0, 11, 21, "wscream", 11.4, 7.6, lit=-.6)]
    out += [bar((-20, 0, 13), (-36, sway, 8), 7, c, 8, r2=4.4), bar((-36, sway, 8), (-50, 4 + sway * 2, 5), 4.4, c, 8, r2=2.2), bar((-50, 4 + sway * 2, 5), (-57, -2 + sway * 2, 5), 2.2, c, 8, r2=1), ball(-57, -2 + sway * 2, 5, 1.8, "wsred")]
    # its garden: a hump of earth and grass, bushes, flowers, the tree
    out += [ball(-3, 0, 20, 18, "wsearth", 9.4, 5, lit=.6), ball(-3, 0, 22, 16, "wslawn", 8, 4.4, lit=.4), ball(-13, 3, 25, 4.4, "wsgreen", rz=3.4, lit=.6), ball(6, -3, 25.4, 4, "wslawn", rz=3.2, lit=1.4)]
    out += [ball(u, w, z, 1.2, r, lit=1, line=False) for u, w, z, r in ((3, 5, 26, "wsred"), (8, 3, 25, "wsmust"), (-6, 6.6, 25, "wscream"), (-10, 7, 24, "wsred"), (0, 7, 25.4, "wsmust"))]
    out += [bar((-4, -2, 24), (-7, -2, 33), 1.7, "wswood", r2=1.3, lit=1), bar((-7, -2, 33), (-2, -2, 40), 1.3, "wswood", r2=.7, lit=1), bar((-7, -2, 33), (-13, -2, 38), 1.1, "wswood", r2=.5, lit=1), ball(-1, -2, 41, 5, "wsrust", rz=3.6, lit=1.2), ball(-13, -2, 39, 3.6, "wsrust", rz=2.8, lit=.8)]
    # the frill stands behind its head like a fan
    fan = lambda u, w, z, side: [((np.mod(np.arctan2(z - 16, w) * 10 / np.pi, 1) < .16), "wsred", -1.2), (np.hypot(w, z - 16) > 11.6, "wsmust", .2)]
    out += [bar((20, 0, 15), (27, 0, 16), 7, c, 8, r2=6), bar((25, 0, 16), (26.4, 0, 16), 13.6, "wsred", 16, lit=.4, skin=fan)]
    out += [ball(32, 0, 15, 8.4, c, 7, 6, lit=.5), ball(38, 0, 13.4, 5.6, c, 5.8, 4.2, lit=.7), *[ball(43, e * 1.8, 14.6, .7, "wsblack", line=False) for e in (-1, 1)], bar((40.4, 5, 11.6), (43.6, 0, 11.2), .5, "wsblack", line=False)]
    for e in (-1, 1):
        out.append(ball(34, e * 5, 20, 2.7, "wscream" if not blink else c, lit=.6))
        if not blink:
            out += [ball(35.8, e * 5.8, 20, 1.3, "wsblack", line=False), ball(34, e * 5, 21.2, 2.9, c, rz=1.7, lit=.2)]
    return out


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


def stargazer(c="wsblue"):
    """Someone who comes out every evening to look for the lights that still go round up there, through a telescope made of tins on three broomsticks."""
    out = someone(c, "wsblack", 0, None, "wswood", (.25, .25)) + [pole(0, 0, 14.6, 3.6, 2.4, "wsred", 8, lit=.4)]
    out += [bar((13 + a * 6, b * 6, 0), (13, 0, 15), .8, "wswood", lit=1) for a, b in ((1, 0), (-.5, .9), (-.5, -.9))]
    return out + [bar((4.4, 0, 18.4), (11, 0, 21), 1.6, "wsteel", 10, lit=.6), bar((11, 0, 21), (18, 0, 24), 2.4, "wsrust", 10, lit=.6), bar((18, 0, 24), (26, 0, 27.4), 3.2, "wscream", 12, lit=.4), bar((25.4, 0, 27.2), (27, 0, 27.8), 3.6, "wsmust", 12, lit=.8)]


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
