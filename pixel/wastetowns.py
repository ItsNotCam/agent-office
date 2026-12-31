"""The places of the wasteland that were settled with the user: the vault with its cog door, the crater town round the bomb, the stadium town and the red filling station.
Each returns lumps, lamps and how wide it is."""
import numpy as np
from waste import (ball, bar, block, boiler, crater, fence, long_round, Lump, massif, noise, pole, shack, stall, tiers, tower, wagon, WAYS, wheel)
from wastelife import someone
from wasteplaces import crops, houses, ringed

PAINTS = ["wsred", "wsblue", "wsteal", "wscream", "wsmust"]
MUCH = {"open": .8, "ajar": .56, "shut": .2, "asleep": 0}

# ---------- the cog door, the bomb, the ball field and the wagon's cow ----------

TEETH = 10


FIGURES = "111101101101111 010110010010111 111001111100111 111001111001111 101101111001001 111100111001111 111100111101111 111001001010010 111101111101111 111101111001111".split()  # 3 by 5 dots each


def shape(r):
    """Its measures: how high the middle of the door is, and how far out the collar, the wings' ends and the wings' tops are."""
    R = r * 1.5
    return R * .93, R, R * 2.15, R * 1.36


def written(text, size=1.):
    """Where a number stands on a wall, round 0, 0. `size` is how large a dot of it is."""
    def f(u, z):
        a, b = np.floor(u / size + len(text) * 2 - .5).astype(int), np.floor(2.5 - z / size).astype(int)
        on = np.zeros(np.shape(u), bool)
        for i, c in enumerate(text):
            k = FIGURES[int(c)]
            for y in range(5):
                for x in range(3):
                    if k[y * 3 + x] == "1":
                        on |= (a == i * 4 + x) & (b == y)
        return on
    return f


def teeth(u, z, r, w, deep, turn, ramp, tip=1.17, half=.155, **k):
    """The short square teeth round a cog, or the notches for them."""
    out = []
    for i in range(TEETH):
        a = turn + i * 2 * np.pi / TEETH
        c, s, h = np.cos(a), np.sin(a), r * half
        mid, off = u * c + z * s, -u * s + z * c
        out.append(Lump([[0, 1, 0], [0, -1, 0], [c, 0, s], [-c, 0, -s], [-s + c * .1, 0, c + s * .1], [s + c * .1, 0, -c + s * .1]],
                        [w + deep, -w, mid + r * tip, -mid - r * .8, off + h + (mid + r) * .1, -off + h + (mid + r) * .1], ramp, **k))
    return out


def cog(u, z, r, w, turn, number="", say="wsdisc", on=True):
    """The door: one thick, flat plate of worn steel. A raised disc with a number, a groove, broad ribs, bolts, and a rim. No gaps in it anywhere."""
    digits = written(number, max(1, round(r / 24)))
    worn = lambda U, W, Z: noise(np.floor(U * 20 / r / 2), np.floor(Z * 20 / r / 2), 5)

    def face(U, W, Z, side):
        a, b, front = U - u, Z - z, side == 0
        far, way = np.hypot(a, b) / r, np.arctan2(b, a) - turn - np.pi / TEETH
        q = np.mod(way * 8 / 2 / np.pi + .5, 1) - .5                       # which rib is near, and how far off it is
        off = np.abs(q) * 2 * np.pi / 8 * far
        rib, plate = front & (off < .105) & (far > .42) & (far < .9), front & (far > .47) & (far < .87)
        bolt = front & (np.abs(far - .68) < 1.3 / r) & (np.abs(off - .2) < 1.2 / r)
        return [(front, None, -.6), (plate, None, -1), (rib, None, 1.6), (rib & (q < 0) & (off > .105 - 1.1 / r), None, -1), (bolt, None, 1), (front & (far > .9) & (worn(U, W, Z) > .8), "wsrust", 0), (front & (np.abs(far - .885) < .6 / r), None, -1),
                (~front & (worn(U, W, Z) > .86), "wsrust", 0)]
    bits = lambda U, W, Z, side: [((side == 0) & (worn(U, W, Z) > .84), "wsrust", 0)]
    out = [wheel(u, z, r, w, 5 * r / 20, "wscog", 30, turn, skin=face), *teeth(u, z, r, w, 5 * r / 20, turn, "wscog", skin=bits)]
    top = w + 5 * r / 20
    out.append(wheel(u, z, r * .43, top - 1, 2.2 * r / 20 + 1, "wscog", 20, lit=1, slim=.2))
    out.append(wheel(u, z, r * .34, top, 3 * r / 20, say, 20, lit=0 if on else -1.4, skin=lambda U, W, Z, side: [((side == 0) & digits(U - u, Z - z), "wsblack", 0), ((side == 0) & (worn(U, W, Z) > .93), "wsrust", 0)]))
    return out


def vault(state="open", number="12", r=20, roll=-1):
    """An entrance, its sill at 0, 0, 0 and the face of the cliff at w = 0. `state` is open (at work), ajar (waiting), shut (done) or asleep. The cog draws back
    into the rock and rolls aside in there, to the side one can look in at: `roll` is -1 in a left wall and 1 in a right one."""
    zc, R, end, top = shape(r)
    k, on = r / 20, state != "asleep"
    lit = state in ("open", "ajar")
    turn = np.pi / 2 + np.pi / TEETH                                           # a notch on both sides of the very bottom, so that it stands
    # the collar: pale concrete in blocks, a raised rim, and a notch for every tooth, edged in brass
    def blocks(u, w, z, side):
        far, way = np.hypot(u, z - zc), np.arctan2(z - zc, u)
        seam = (np.abs(np.mod((way - turn) * TEETH / 2 / np.pi, 1) - .5) * 2 * np.pi / TEETH * far < .6 * k) & (far > r * 1.2)
        front, hole = side == 0, side // 100
        notch, step = (hole >= 2) & (hole < 2 + TEETH), (hole == 1)
        a = np.abs(np.mod((way - turn) * TEETH / 2 / np.pi + .5, 1) - .5) * 2 * np.pi / TEETH * far
        brass = front & (far < r * 1.17 + 2.2 * k) & (a < r * .155 + 2.6 * k)
        return [(front, None, .3), (front & seam, None, -1), (front & (far > R - 4 * k), None, .7), (front & (np.abs(far - R + 4.4 * k) < .7 * k), None, -1.3), (brass & (noise(np.floor(u / 2 / k), np.floor(z / 2 / k), 4) > .5), "wsbrass", -.4), (notch, "wsbrass", 0), (step, None, -1),
                (front & (noise(np.floor(u / 3 / k), np.floor(z / 5 / k), 2) > .93), None, -.8)]
    collar = wheel(0, zc, R, -8 * k, 12 * k, "wscon", 28, skin=blocks)
    out = [collar.cut(wheel(0, zc, r * 1.04, -60 * k, 99 * k, "wscon", 30), *teeth(0, zc, r * 1.03, -60 * k, 99 * k, turn, "wsbrass", half=.17))]
    # the wings: low, round at their ends, a sunk field in each and three long slots, which are lit while someone's at home
    glow = {"open": "wslight", "ajar": "wsamber"}.get(state, "wsblack")
    for s in (-1, 1):
        u0, u1 = sorted((s * R * .7, s * end))
        f = 4 * k
        into = lambda u, w, z, side: [(side // 100 >= 2, glow, 1 if state == "open" else 0), (side // 100 == 1, None, -.8 if False else 0), (side == 101, None, -.9), (side == 0, None, .3),
                                      ((side == 0) & (noise(np.floor(u / 4 / k), np.floor(z / 6 / k), 8) > .94), None, -.8)]
        wing = long_round(u0, -2, u1, top, -6 * k, 8.5 * k, "wscon", left=s < 0, right=s > 0, skin=into)
        wing.cut(long_round(u0 + (f if s < 0 else -9), f * 1.1, u1 - (f if s > 0 else -9), top - f, -.6 * k, 40, "wscon", left=s < 0, right=s > 0))
        for i in range(3):
            z0 = top * (.17 + i * .245)
            short = (3 if i != 1 else 0) * 2.4 * k + 9 * k
            a, b = sorted((s * (R + 3 * k), s * (end - short)))
            wing.cut(long_round(a, z0, b, z0 + top * .165, -5 * k, 60, "wscon", n=3))
        out.append(wing)
    # the lamps on the collar that say how it is, and the one behind the slots
    say = {"open": "wslight", "ajar": "wsamber", "shut": "wsglow", "asleep": "wsblack"}[state]
    for a in (.3, .7):
        c, s = np.cos(a * np.pi) * (R + 1.5 * k), np.sin(a * np.pi) * (R + 1.5 * k)
        out += [block(c - 2.6 * k, -4 * k, zc + s - 2 * k, 5.2 * k, 9 * k, 3 * k, "wscog", lit=1), ball(c, 2.4 * k, zc + s + 3.4 * k, 3.1 * k, say, glow=on, lit=.6 if on else 0)]
    disc = {"open": "wsdisc", "ajar": "wsdisc", "shut": "wsdisc", "asleep": "wsdisc"}[state]
    if state in ("shut", "asleep"):
        return out + cog(0, zc, r, -4.5 * k, turn, number, disc, on)
    # behind it: the hall, in blue panels under white light, a yellow walk with rails, and the door on its rack at the side
    far = 46 * k
    hall = lambda u, w, z, side: [(side >= 100, "wsmust", -1 + 1.2 * (side == 101))] if state == "ajar" else [(side >= 100, "wspanel", .3), ((side == 101) & (np.mod(u + 2, 13 * k) < 1.6 * k), "wspanel", -1.4), ((side == 101) & (z > zc + r * .3) & (z < zc + r * .6), "wslight", 1.5),
                                  ((side >= 102) & (side != 105) & (np.mod(w, 10 * k) < 1.6 * k), "wslight", 1), (side == 105, "wscog", .8), ((side == 105) & (np.mod(w, 5 * k) < k), None, -1)]
    a, b = sorted((-roll * r * 1.4, roll * r * 2.9))
    room = block(a - 2, -far, -9, b - a + 4, far - 7.8 * k, zc + r * 1.3 + 9, "wspanel", skin=hall, glow=True)
    # the room's own walls are its hole's sides, numbered 100 and up: 101 is the far wall, 105 the floor
    f = max(2, zc - r * .98)
    out.append(room.cut(Lump([[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], [9, far - 3, b, -a, zc + r * 1.22, -f], "wspanel")))
    out += [] if state == "ajar" else [block(-r * .5, -far + 4, f, r, far + 2 * k, 1.8 * k, "wscog", lit=1, glow=True, skin=lambda u, w, z, side: [((side == 4) & (np.mod(w, 3 * k) < k), None, -1), (side < 4, "wsmust", 0), ((side == 4) & (np.abs(u) > r * .5 - 2 * k), "wsmust", 0)])]
    for e in () if state == "ajar" else (-1, 1):
        out += [bar((e * r * .5, -far + 5, f + 9 * k), (e * r * .5, -3 * k, f + 9 * k), .8 * k, "wsamber", glow=True)] + [bar((e * r * .5, w, f), (e * r * .5, w, f + 9 * k), .7 * k, "wsamber", glow=True, lit=-.5) for w in np.arange(-far + 8, 0, 9 * k)]
    way = {"ajar": .1, "open": 1.62}[state] * roll * r                       # first it only draws back, which leaves a slit all round it, then it rolls aside
    out += cog(way, zc, r, {"ajar": -15, "open": -19}[state] * k, turn - way / r, number, disc)
    out.append(block(-r * 2.4, -20 * k, f, r * 4.8, 7 * k, 1.6 * k, "wsmust", skin=lambda u, w, z, side: [((side == 4) & (np.mod(u, 4 * k) < 1.6 * k), "wsblack", 1)]))
    return out


def lamp_of(state, r=20):
    zc = shape(r)[0]
    return {"open": ((0, r * 1.1, zc * .8), r * 5.2, .95, (255, 244, 214)), "ajar": ((r * .3, r * .7, zc * .7), r * 1.9, .55, (255, 176, 60))}.get(state)


def forecourt(r=20, deep=2.3, seed=0, on=True, gap=.34, roll=-1):
    """The paved ground before it, a rusty railing with a way through, and two lamps with flat round shades."""
    zc, R, end, top = shape(r)
    k, d = r / 20, r * deep
    pave = lambda u, w, z, side: [((side == 4) & (np.mod(u, 24 * k) < 1.3 * k), None, 1), ((side == 4) & (np.mod(w, 6 * k) < k) & (np.mod(u, 24 * k) > 1.3 * k), None, -.7), ((side == 4) & (np.mod(u + 3 * k * np.floor(w / 6 / k), 8 * k) < k), None, -.6), ((side == 4) & (noise(np.floor(u / 5 / k), np.floor(w / 4 / k), seed) > .95), "wsleaf", 0)]
    out = [block(-end, -2, -4, end * 2, d + 2, 5, "wsroad", lit=.4, skin=pave)]
    for s in (-1, 1):
        a, b = s * end, s * end * gap
        rail = [(a, 0), (a, d), (b, d)]
        for (u0, w0), (u1, w1) in zip(rail, rail[1:]):
            for h in (5, 9.4):
                out.append(bar((u0, w0, h * k), (u1, w1, h * k), .9 * k, "wsrust", lit=1))
            n = max(1, round(np.hypot(u1 - u0, w1 - w0) / (19 * k)))
            out += [block(u0 + (u1 - u0) * i / n - 1.2 * k, w0 + (w1 - w0) * i / n - 1.2 * k, 0, 2.4 * k, 2.4 * k, 11 * k, "wsrust") for i in range(n + 1)]
        near = s == -roll                                             # the one nearer to us stands back, or it would be in front of the door
        u, w = s * end * (.97 if near else .8), d * (.3 if near else .86)
        out += [pole(u, w, 0, 2.4 * k, 3 * k, "wsrust", 8), bar((u, w, 0), (u, w, 42 * k), 1.1 * k, "wsrust"), pole(u, w, 41 * k, 7.4 * k, 2.6 * k, "wsrust", 12, taper=2.4 * k, lit=.6), pole(u, w, 39.7 * k, 4 * k, 1.3 * k, "wslight", 10, glow=on, lit=1 if on else -3)]
    return out


def opening(r=20, roll=-1):
    """What's cut out of the rock for an entrance: its outline, from the face outwards, and the hall behind."""
    zc, R, end, top = shape(r)
    k = r / 20
    return [wheel(0, zc, R - .5, -9 * k, 120, "wsrock", 28), long_round(-end + .5, -3, end - .5, top - .5, -7 * k, 120, "wsrock"), block(min(-roll * r * 1.4, roll * r * 2.9) - 2, -47 * k, -10, r * 4.3 + 4, 40 * k, zc + r * 1.3 + 10, "wsrock")]


def cow(step=0, hide="wshide", pack=False, look=(0, 0), nod=(0, 0)):
    """The two-headed pack cow. It walks along u. `step` is 0 to 3, and `look` and `nod` say how far each head turns aside and down, as the two don't always agree."""
    k, s, out = np.pi / 2 * step, np.sin, []
    pale = lambda u, w, z, side: [(noise(np.floor((u + z * .5) / 6 + 9), np.floor((z + w * .4) / 5)) > .74, "wscloth", -1)]
    for i, (a, b) in enumerate(((-8, -3.4), (-8, 3.4), (6, -3.6), (6, 3.6))):
        swing = 2.8 * s(k + (0, np.pi, np.pi, 0)[i])
        out += [bar((a, b, 11), (a + swing * .4, b, 5.5), 2.3, hide, r2=1.5, lit=-.5), bar((a + swing * .4, b, 5.5), (a + swing, b, .6), 1.4, hide, lit=-1), block(a + swing - 1.4, b - 1.3, 0, 3.2, 2.6, 1.7, "wsblack")]
    out += [ball(-3, 0, 14, 10.5, hide, 6, 6.2, skin=pale), ball(5.5, 0, 16.4, 6.4, hide, 6, 6.6, skin=pale), ball(-6, 0, 7.6, 3.4, "wspink", 3, 2.6)]
    for b, turn, down in ((-1, look[0], nod[0]), (1, look[1], nod[1])):     # two necks and two long faces, side by side
        w0, z0 = b * 6 + turn * .5, 19.5 - down
        h, m = np.array([16.5, w0, z0]), np.array([21.5, w0 + turn + b * .6, z0 - 4.2])
        out += [bar((8, b * 2.6, 17), tuple(h - [1, 0, .6]), 3.4, hide, r2=2.7), ball(*h, 3.5, hide, 3, 3.1), bar(tuple(h), tuple(m), 2.7, hide, r2=1.9, sides=8), ball(*(m + [.4, 0, 0]), 2, "wspink", 1.8, 1.7, lit=-.6)]
        for e in (-1, 1):
            p = h + [-1, e * 2, 2.2]
            q = p + [0, e * 4, 1.2]
            out += [bar(tuple(p), tuple(q), 1.1, "wscream", r2=.9), bar(tuple(q), tuple(q + [1.8, e * .6, 3.4]), .9, "wscream", r2=.3), ball(*(h + [2.2, e * 2.5, .9]), .8, "wsblack", lit=-1, line=False)]
    out += [bar((-13, 0, 16), (-15, .4, 8), .8, hide, r2=.5), ball(-15, .4, 7, 1.4, "wsblack")]
    if pack:                                                                # when it carries its load itself: crates, a barrel, a rolled blanket and a pan
        out += [block(-10, -7.4, 16, 14, 14.8, 2.4, "wsrust"), block(-9, -6.5, 18.4, 7, 8, 7, "wsmust", lit=-.6), block(-1.5, -3, 18.4, 6, 8, 5, "wsteal", lit=-.6), bar((-8, 4.6, 21), (3, 4.6, 21), 2.6, "wscloth"),
                bar((-7, -1, 28), (2, -1, 28), 3.4, "wsrust", 10), wheel(-3, 12, 2.6, 7.6, 1, "wsteel", 10)]
    return out


def team(step=0, turn=0., **k):
    """Cow, shaft and wagon, the middle of it all at 0."""
    out = [l.put((23, 0, 0)) for l in cow(step, **k)] + [l.put((-19, 0, 0)) for l in wagon(turn)]
    return out + [bar((-3, w, 8), (28, w * 1.5, 12.5), .8, "wswood", lit=1) for w in (-4.6, 4.6)]


def bomb():
    """The one that never went off, nose down in the mud: a fat body with a band and a boxed tail."""
    ax = np.array([.42, -.42, .80])
    ax /= np.linalg.norm(ax)
    p = lambda t: tuple(ax * t)
    out = [bar(p(-8), p(14), 9, "wsbomb", 14, r2=17), bar(p(14), p(44), 17, "wsbomb", 14), bar(p(19), p(24), 17.4, "wsmust", 14), bar(p(39), p(41), 17.3, "wsteel", 14, lit=1), bar(p(44), p(66), 17, "wsbomb", 14, r2=8), bar(p(66), p(80), 8, "wsbomb", 14, r2=7)]
    s = np.cross(ax, [0, 0, 1.])
    s /= np.linalg.norm(s)
    t = np.cross(ax, s)
    s, t = (s + t) / 2 ** .5, (s - t) / 2 ** .5
    for v, o in ((s, t), (t, s)):
        out.append(Lump([v, -v, o, -o, ax, -ax], [15, 15, 1, 1, 82, -56], "wsbomb", lit=1))
        for c in (v, -v):
            out.append(Lump([c, -c, o, -o, ax, -ax], [16.5, -14.5, 16.5, 16.5, 86, -70], "wsred", lit=0))
    return out


def stands(long, rows=6, seed=0, broken=0.):
    """A stretch of seats, stepping up backwards from the wall's foot at w = 0, with a roof on posts over the last rows."""
    out = []
    seat = lambda u, w, z, side: [((side == 4) & (noise(np.floor(u / 3), np.floor(w / 6), 4) > .86), "wsblack", 1), ((side == 4) & (np.mod(u, 34) < 4), "wscon", 0), ((side == 2) & (np.mod(u, 3) < 1), None, -1)]
    for i in range(rows):
        out.append(block(0, -7 * (i + 1), 0, long, 7, 8 + i * 6, "wsred" if i % 2 else "wscream", lit=-1, skin=seat))
    top = 8 + rows * 6
    back = -7 * rows
    out.append(block(0, back - 6, 0, long, 6, top + 18, "wscon", skin=lambda u, w, z, side: [((side == 2) & (z > top + 2) & (z < top + 13) & (np.mod(u, 14) > 3), "wsblack", 1)]))
    roof = lambda u, w, z, side: [((side == 4) & (np.mod(u, 6) < 1.5), None, -1), ((side == 4) & (noise(np.floor(u / 12), np.floor(w / 9), seed) > .72), "wsrust", 0), ((side == 2), "wsteal", 0)]
    u = 0
    g = np.random.default_rng(seed)
    while u < long - 4:                                    # with pieces missing
        w = min(g.uniform(34, 60), long - u)
        if g.random() > broken:
            out.append(block(u, back - 6, top + 18, w, 24, 3, "wsteel", lit=1, skin=roof))
            out += [bar((u + 5, back + 15, top - 14), (u + 5, back + 15, top + 18), 1, "wsteel")]
        u += w + 1
    return out


def floodlight(tall=112):
    """A mast with a frame of lamps that looks at the field."""
    out = [bar((-5, 0, 0), (-2, 0, tall), 1.4, "wsteel"), bar((5, 0, 0), (2, 0, tall), 1.4, "wsteel")]
    out += [bar((-5 + 3 * t, 0, tall * t), (5 - 3 * (t + .14), 0, tall * (t + .14)), .7, "wsteel") for t in np.arange(0, .85, .14)]
    lamps = lambda u, w, z, side: [((side == 2) & (np.hypot(np.mod(u, 6) - 3, np.mod(z - tall, 6) - 3) < 2.4), "wslight", 2)]
    return out + [block(-15, 1, tall, 30, 3, 18, "wsteel", skin=lamps, lit=0)]


def greenwall(long, tall=52):
    """The high green wall at the end of the field, with its board for the score. No writing, only the lamps."""
    green = lambda u, w, z, side: [((side == 2) & (np.mod(u, 17) < 1), None, -1), ((side == 2) & (np.mod(z, 13) < 1), None, -1), ((side == 2) & (noise(np.floor(u / 8.5), np.floor(z / 6.5)) > .93), "wsrust", 0),
                                 ((side == 2) & (np.abs(u - long * .5) < 40) & (z > 14) & (z < 36), "wsblack", 1), ((side == 2) & (np.abs(u - long * .5) < 37) & (z > 17) & (z < 33) & (np.mod(u, 9) < 6) & (np.mod(z - 17, 8) < 5) & (noise(np.floor(u / 9), np.floor((z - 17) / 8), 3) > .35), "wscream", 0),
                                 ((side == 2) & (z > tall - 3), "wsmust", 0)]
    return [block(0, -5, 0, long, 5, tall, "wsgreen", skin=green)] + [bar((u, -2, tall), (u, -2, tall + 13), .8, "wsteel") for u in np.arange(4, long, 26)] + [bar((4, -2, tall + 12), (long - 4, -2, tall + 12), .5, "wsteel")]


def bomb_town(states, seed=0):
    """The crater town: a ring round the bomb for up to six chats, two for up to fourteen, three for more. The bomb, its pool and the houses keep their size. Returns lumps, lamps and houses."""
    rings = 1 if len(states) <= 6 else 2 if len(states) <= 14 else 3
    r, gate_at = 56 + 50 * rings, np.radians(82)
    out, lamps = crater(r, seed + 5, gate_at, rings) + [l.put((0, 0, -16 - 18 * rings)) for l in bomb()], []
    fits = {1: [6], 2: [5, 9], 3: [5, 8, 12]}[rings]                               # from the pool outwards
    spots, more = [], len(states)
    for i, k in enumerate(fits):
        have = min(k, more if i == rings - 1 else round(len(states) * k / sum(fits)))
        more -= have
        a, b = (150, 300) if rings > 1 and i == 0 else (128, 348)
        spots += [(np.radians(a + (b - a) * (j + .5) / have), r - 50 * (rings - 1 - i) - 27, -16 - 18 * (rings - 1 - i)) for j in range(have)]
    paints = ["wsteal", "wscream", "wsred", "wsmust", "wsblue"]
    for i, ((a, far, z), state) in enumerate(zip(spots, states)):
        p, way = np.array((np.cos(a) * far, np.sin(a) * far, z)), "L" if np.cos(a) < .3 or i % 2 else "R"
        out += [l.put(p, way) for l in shack(i + seed, 2 + (i * 7 + seed) % 3 if np.sin(a) < .3 else 2, paints[(i * 3 + seed) % 5], state)]
        lamps += [(p + np.array((0, 20, 14.)) @ WAYS[way], 52, much)] if (much := {"open": .8, "ajar": .56, "shut": .2, "asleep": 0}[state]) else []
    return out, lamps + [(np.array((0, 0, -10. - 18 * rings)), 70, .35)], r


# ---------- the places ----------

def whole(states):
    """How a repo is as a whole: what waits for somebody comes first."""
    return next((s for s in ("ajar", "open", "shut") if s in states), "asleep")


def vault_city(states, number="12", seed=0, r=25, across=52, up=43):
    """One mountain with one cog door. Only the mountain's size says how many chats there are, and the door how the repo is."""
    c, rows = tiers(max(len(states), 1))
    way = whole(states)
    left, tall, end = -max(c * across / 2, shape(r)[2] * 1.5), 84 + up * max(len(rows) - 1, 0), shape(r)[2]
    at = np.array((left + end + 14, 0, 0.))
    rock, on = massif(left, -left, max(tall * .86, r * 3.3), seed, c - 4 + len(rows) // 2, -1 if way == "asleep" else 0)
    holes = [h.put(at) for h in opening(r)]
    out = [l.cut(*holes) for l in rock] + on + [l.put(at) for l in vault(way, number, r) + forecourt(r, seed=seed, on=way != "asleep")]
    lit = lamp_of(way, r)
    return out, [(at + lit[0], *lit[1:])] if lit else [], -left


def crater_town(states, seed=0):
    """The town on steps round the bomb, and the pool it stands in, which glows."""
    out, lamps, r = bomb_town(states, seed)
    rings = 1 if len(states) <= 6 else 2 if len(states) <= 14 else 3
    deep, bowl = -16 - 18 * rings, out[0]
    old = bowl.skin

    def pool(p):
        far, way = np.hypot(p[:, 0], p[:, 1]), np.arctan2(p[:, 1], p[:, 0])
        return old(p) + [((far < 38 + 4 * np.sin(way * 3)) & (p[:, 2] < deep + 1), "wsglow", -1.4 + (far < 27 + 3 * np.sin(way * 3)))]
    pool.world = True
    bowl.skin = pool
    return out, lamps, r


def field(n):
    """Half a side of the ball field for so many chats, and where their houses stand: along the green wall, then down the right side, then between them. There's a place for each."""
    for h in (92, 122, 156, 190, 224):
        mid = np.array((-h + 66, h - 66))
        row = [(x, -h + 40) for x in np.linspace(-h + 32, h - 34, round(h / 30))]
        side = [(h - 34, y) for y in np.linspace(-h + 92, h - 34, round(h / 38))]
        inner = [(x, y) for y in np.arange(-h + 88, h - 20, 47) for x in np.arange(h - 84, -h + 20, -49) if np.hypot(x - mid[0], y - mid[1]) > 70 and abs(x - (-h + 2 * h * .62 + 17)) + max(h - 50 - y, 0) > 30]
        if len(spots := row + side + inner) >= n:
            break
    return h, spots[:n]


def stadium_town(states, seed=0):
    """The town in the ball field: the stand, the high green wall, brick arches and the market round the boiler. The field grows in steps, and all in it keeps its size."""
    h, spots = field(len(states))
    long, out, lamps = 2 * h, [], []

    def grass(u, w, z, side):
        a, b, top = u + h, h - w, side == 4                                    # from the home plate, in the left corner
        dirt = top & ((np.hypot(a - 60, b - 60) < 106) | (a < 12) | (b < 12))
        square = top & (a > 18) & (b > 18) & (a < 112) & (b < 112) & (np.hypot(a - 18, b - 18) > 20) & (np.hypot(a - 112, b - 18) > 14) & (np.hypot(a - 18, b - 112) > 14) & (np.hypot(a - 112, b - 112) > 14)
        return [(top & (np.mod(np.floor((a - b) / 22), 2) > 0), None, -1), (dirt, "wsdust", -1), (square, "wslawn", 0), (top & ((np.abs(a - 12) < 1) | (np.abs(b - 12) < 1)), "wscream", 0)]
    out.append(block(-h, -h, -3, long, long, 4, "wslawn", skin=grass))
    out += [l.put((-h, h, 0), "R") for l in stands(long, 6, 1 + seed, .25)] + [l.put((-h, -h, 0), "L") for l in greenwall(long)]
    arch = lambda u, w, z, side: [((side == 2) & (np.mod(u, 16) > 4) & (z > 4) & (z < 15 + 1.6 * np.sqrt(np.clip(36 - (np.mod(u, 16) - 10) ** 2, 0, 99))), "wsblack", 1), ((side == 2) & (z > 25), "wsteal", 0)]
    gate = -h + long * .62 + 17
    out += [block(-h - 48, h, 0, long * .62 + 48, 9, 28, "wsbrick", skin=arch), block(gate + 17, h, 0, h - gate - 17, 9, 28, "wsbrick", skin=arch), block(h, -h - 5, 0, 6, long + 14, 13, "wsgreen", skin=lambda u, w, z, s: [(z > 10, "wsmust", 0)])]
    out += [l.put((gate, h + 5, 0)) for l in [block(-19, -5, 0, 6, 11, 44, "wscon"), block(13, -5, 0, 6, 11, 44, "wscon"),
            block(-22, -4, 38, 44, 10, 9, "wsteal", skin=lambda u, w, z, s: [((s == 2) & (np.mod(u, 5) < 2.4) & (z > 40) & (z < 45), "wslight", 1)]), ball(-16, 2, 50, 3, "wslight", glow=True), ball(16, 2, 50, 3, "wslight", glow=True)]]
    for x, y, way in ((-h - 50, -h - 8, "L"), (h + 8, -h - 8, "L"), (-h - 50, h - 30, "R"), (-h + 90, -h - 10, "L")):
        out += [l.put((x, y, 0), way) for l in floodlight(118)]
    mid = np.array((-h + 66, h - 66, 0.))
    out += [l.put(mid) for l in boiler()]
    for i, ((x, y), state) in enumerate(zip(spots, states)):
        way = "R" if i % 4 == 3 else "L"
        p = np.array((x, y, 1.))
        out += [l.put(p, way) for l in shack(20 + i + seed, (4, 3, 4, 3, 3, 2, 2)[i % 7], PAINTS[i % 5], state)]
        if MUCH[state]:
            lamps.append((p + np.array((0, 20, 14.)) @ WAYS[way], 52, MUCH[state]))
    for i, (x, y) in enumerate(((34, -22), (-22, 36), (34, 30), (-28, -30), (66, 4))):
        out += [l.put(mid + (x, y, 1), "LRLRR"[i]) for l in stall(0, ("wsred", "wsteal", "wsmust", "wsred", "wsteal")[i])]
        lamps.append((mid + (x, y + 8, 12.), 30, .5))
    return out, lamps, h + 40


def rocket(at, tall=70):
    """Slim, bright red, with long fins and a pale nose ring, straight up."""
    k = tall / 70
    out = [pole(0, 0, 10 * k, 5.4 * k, 20 * k, "wsred", 14, taper=-1.6 * k, lit=-.2), pole(0, 0, 30 * k, 7 * k, 14 * k, "wsred", 14, taper=1 * k, lit=-.2), pole(0, 0, 44 * k, 6 * k, 2 * k, "wscream", 14, lit=.6), pole(0, 0, 46 * k, 5.8 * k, 14 * k, "wsred", 14, taper=4 * k, lit=-.2),
           pole(0, 0, 60 * k, 1.8 * k, 9 * k, "wscream", 8, taper=1.4 * k), pole(0, 0, 5 * k, 3.6 * k, 5 * k, "wscog", 10, taper=-1.4 * k), ball(0, 6.4 * k, 37 * k, 2 * k, "wspanel", lit=1)]
    for a in np.arange(4) * np.pi / 2 + np.pi / 4:                              # the fins: long, swept down and outwards
        c, s = np.cos(a), np.sin(a)
        out.append(Lump([[-s, c, 0], [s, -c, 0], [c, s, .5], [-c, -s, 0], [c, s, -1.2], [0, 0, -1]], [k, k, 20 * k, -3 * k, 12.6 * k, 1 * k], "wsred", lit=-.3))
    return [l.put(at) for l in out]


def red_station(seed=0):
    """The filling station: a low building in cream with red bands, its long red roof sweeping up over the pumps on two splayed legs, and the rocket on top of its far end."""
    rust = lambda u, w, n: noise(np.floor(u / 5), np.floor(w / 5), n) > .9
    front = lambda u, w, z, side: [((side == 2) & (z > 3) & (z < 14) & (np.mod(u + 62, 13) > 2), "wsblack", 1), ((side == 0) & (z > 3) & (z < 14) & (np.mod(w + 18, 11) > 2), "wsblack", 1), ((side < 4) & (((z > 15) & (z < 17.4)) | (z < 2)), "wsred", 0)]
    out = [block(-62, -18, 0, 40, 34, 20, "wscream", skin=front), pole(-22, -1, 0, 17, 20, "wscream", 20, skin=lambda u, w, z, side: [((side > 1) & (z > 3) & (z < 14) & (np.mod(np.arctan2(w + 1, u + 22) * 6, 1.6) > .3), "wsblack", 1), ((side > 1) & (((z > 15) & (z < 17.4)) | (z < 2)), "wsred", 0)])]
    out += [block(-65, -21, 20, 46, 40, 4, "wsred", lit=-.7, skin=lambda u, w, z, side: [((side < 4) & (z < 21.4), "wscream", 1), ((side == 4) & rust(u, w, 3), "wsrust", 0)]), pole(-22, -1, 20, 20, 4, "wsred", 20, lit=-.7, skin=lambda u, w, z, side: [((side > 1) & (z < 21.4), "wscream", 1)])]
    # the roof's long wing, that rises to its end
    s = .2
    roof = lambda u, w, z, side: [((side < 4) & (z - s * u < 21.2), "wscream", 1), ((side == 4) & rust(u, w, 5), "wsrust", 0), ((side == 4) & (np.abs(w) < 1), None, -1)]
    out.append(Lump([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [-s, 0, 1], [s, 0, -1]], [66, 24, 15, 15, 24.4, -19.6], "wsred", lit=-.7, skin=roof))
    for w in (-13, 13):                                                        # its legs, dark steel, which carry the rocket too
        out += [bar((62, w * 1.5, 0), (46, w * .5, 31), 1.9, "wscog", lit=1), bar((34, w * 1.5, 0), (46, w * .5, 31), 1.9, "wscog", lit=1), bar((38, w * 1.36, 9), (58, w * 1.36, 9), 1, "wscog", lit=1)]
    out += rocket((46, 0, 31), 92)
    for u in (4, 16):                                                          # two pumps with round lit heads
        out += [block(u - 3, 20, 0, 6, 5, 12, "wsred", skin=lambda a, w, z, side: [((side == 2) & (z > 6) & (z < 10), "wscream", 1)]), wheel(u, 15, 3, 21, 2.6, "wslight", 12, glow=True)]
    m = lambda u: [bar((u, 15, 24), (u, 15, 27), .8, "wscog")]                 # lamps in a row along the front, where its name would be
    for u in np.arange(-60, -26, 6):
        out += m(u) + [ball(u, 15, 28.6, 2.1, "wslight", glow=True, lit=1)]
    return out


def station_town(states, seed=0):
    """A tidy settlement round the red station."""
    n = len(states)
    r = 112 if n < 9 else 150
    out, lamps = houses(ringed(n, r - 26, 128, 300), states, seed, (1, 2))
    out += fence(r, np.radians(64)) + [l.put((np.cos(np.radians(-28)) * (r - 4), np.sin(np.radians(-28)) * (r - 4), 0)) for l in tower(40)] + [l.put((-r * .42, r * .42, 0), "L") for l in crops(40, 4)]
    return out + [l.put((14, 4, 0)) for l in red_station(seed)], lamps + [(np.array((20, 30, 20.)), 70, .45)], r


def dweller(hair="wswood", step=0, arms=(-.8, -.8)):
    """Someone who lives in a vault: blue overalls with a yellow seam and belt."""
    return someone("wsblue", "wsblue", step, None, hair, arms, belt="wsmust") + [pole(0, 0, 15.6, 2.8, 1.4, "wsmust", 8, lit=.6)]
