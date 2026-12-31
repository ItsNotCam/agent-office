"""The wasteland's sprites for the city view: rooms of a shelter, towers of old tin, the power house, and everyone who walks about. A building's 0, 0 is the back corner of its three by
three tiles, as in every city, so all of it is moved by half of that."""
import numpy as np

from tiles import keep
from waste import ball, bar, block, cloud, facing, noise, pole, wheel
from wastefolk import armour, butler, horned
from wasteinside import TALL, furniture, lift, nightlight, open_room, sign
from wasteland import LOOKS, thing
from wastelife import dog, mossback, saucepan, someone, urn, windup
from wastetowns import dweller

MID = (24, 24, 0)
city = lambda name, lumps, lamps=(), outline=True: thing(name, [l.put(MID) for l in lumps], [((a[0] + 24, a[1] + 24, a[2]), *more) for a, *more in lamps], outline, (3, 3))

# ---------- the rooms of a shelter ----------

ROOM, FRONT = 100, 40                                                           # how wide a room is, and how far its open side is from the block's back corner
KINDS = ("desks", "diner", "garden", "workshop", "music", "school")
for look, state in LOOKS.items():
    for kind in KINDS if look != "off" else ("bunks",):                         # whoever's asleep has a bed, whatever they do by day
        lamps = [((ROOM / 2, FRONT - 10, 32), 70, .5, (255, 226, 160))] if look == "on" else []
        more = [l.put((14, 0, 0)) for l in furniture(kind)]
        if look == "off":
            night, lamps = nightlight(86)
            more, lamps = more + night, [((a[0], a[1] + FRONT, a[2]), *rest) for a, *rest in lamps]
        for l in more:
            l.indoors, l.shadow = True, False
        thing(f"ws-room-{kind}-{look}", [l.put((0, FRONT, 0)) for l in open_room(kind, state, ROOM) + more], lamps, foot=(6, 3))
    thing(f"ws-say-{look}", [l.put((0, 0, -TALL - 3)) for l in sign(state, ROOM)], outline=False)                         # along the top of its back wall
thing("ws-shaft", lift(64 - 8, 500, 22)[:1])
thing("ws-cage", [l.put((0, 0, 0)) for l in lift(64, 0, 22)[1:-2]])
# What joins two rooms of one chat: a passage with a yellow frame from one to the next, and a ladder up to the one above.
thing("ws-join-x", [block(0, -8, 0, 14, 12, 2, "wsmust"), *[block(a, -8, 2, 2.4, 12, 24, "wsmust") for a in (0, 11.6)], block(0, -8, 26, 14, 12, 2.4, "wsmust", lit=.6), block(2.4, -7, 2, 9.2, 1, 24, "wslight")])
thing("ws-join-z", [*[bar((a, 0, -4), (a, 0, 90), 1.1, "wsmust") for a in (-5, 5)], *[bar((-5, 0, z), (5, 0, z), .9, "wscream") for z in range(2, 88, 7)]])
for step in range(2):
    for k, hair in enumerate(("wswood", "wsmust", "wsblack")):
        thing(f"ws-dweller-{k}-{step}", [l.put((0, 0, 0), facing(np.pi / 2 + k * .5)) for l in dweller(hair, step * 1, ((-.8, -.8), (.1, -.8), (-.2, .1))[k])])

# ---------- towers of old tin: a ground floor of 14, floors of 11, and a roof ----------

LIT = {"on": ("wslight", 1, .74), "on2": ("wslight", 1, .5), "on3": ("wslight", 1, .6), "red": ("wsamber", 1, .9), "calm": ("wsglow", -1, .34), "off": ("wsblack", 0, 0)}


def walls(paint, look, seed, gap=8, seam=4, low=3, high=9, rust=.86):
    """What's on a wall of sheet metal: seams, spots of rust, and windows, lit as the chat is."""
    ink, bright, many = LIT[look]
    dim = -.7 if look == "off" else 0

    def skin(u, w, z, side):
        front, right = side == 2, side == 0
        a, wall = np.where(front, u, w + 60), front | right
        n, m = np.floor((a + 64) / gap), np.mod(a + 64, gap)
        pane = wall & (m > 1.6) & (m < gap - 1.4) & (z > low) & (z < high)
        on = noise(n, side * 3. + seed, {"on2": 5, "on3": 9}.get(look, 1)) < many
        return [(wall, None, dim), (wall & (np.mod(a, seam) < 1), None, dim - 1), (wall & (noise(np.floor(a / 6), np.floor(z / 6), seed) > rust), "wsrust", dim), (pane, "wsblack", 0), (pane & on, ink, bright)]
    return skin


def porch(z, a=22, b=22, ramp="wsrust"):
    return block(-a - 2, -b - 2, z, 2 * a + 4, 2 * b + 4, 1.6, ramp, skin=lambda u, w, q, side: [((side == 4) & (np.mod(u, 4) < 1.2), None, -1)])


def tin(part, k, look):  # sheet metal, each floor a little to one side
    d = (1.6, -1.6)[k % 2]
    if part == "base":
        return [block(-20, -20, 0, 40, 40, 12.6, "wscon", skin=lambda u, w, z, side: [((side == 2) & (np.abs(u) < 5) & (z < 10.6), "wslight", 0), ((side == 0) & (np.abs(w) < 13) & (z > 3) & (z < 10), "wsblack", 0), ((side == 0) & (np.abs(w) < 13) & (z > 3) & (z < 10) & (np.mod(w, 9) > 2), "wslight", 0)]), porch(12.4)]
    if part == "floor":
        return [block(-19 + d, -19 - d, 0, 38, 38, 9.6, "wsteal", skin=walls("wsteal", look, k)), porch(9.5, 19.6, 19.6)]
    return [block(-21, -21, 0, 42, 42, 2, "wsteel", skin=lambda u, w, z, side: [((side == 4) & (np.mod(w, 4) < 1.3), None, -1), ((side == 4) & (noise(np.floor(u / 8), np.floor(w / 9), 3) > .7), "wsrust", 0)]),
            *[bar((a, b, 2), (a * .8 - 2, b * .8 - 2, 10), .9, "wswood") for a in (-13, 3) for b in (-13, 3)], pole(-6, -6, 10, 9, 11, "wswood", 12, skin=lambda u, w, z, side: [((np.abs(z - 13) < .7) | (np.abs(z - 18.4) < .7), "wsteel", 0)]), pole(-6, -6, 21, 10, 5, "wsteel", 12, taper=8)]


def crate(part, k, look):  # old freight containers, crosswise on one another
    if part == "base":
        return [block(-20, -20, 0, 40, 40, 12, "wsteel", skin=lambda u, w, z, side: [((side < 3) & (np.mod(u + w, 8) < 1.2), None, -1), ((side == 2) & (np.abs(u) < 7) & (z < 10), "wslight", 0), ((side == 2) & (np.abs(u) < .6), "wsteel", 0)]), block(-22, -22, 12, 44, 44, 2, "wscon")]
    if part == "floor":
        a, b = ("wsred", "wscream") if k % 4 < 2 else ("wsmust", "wsred")
        out = [block(-22, s * 10.4 - 9.6, 0, 44, 19.2, 10.8, c, skin=walls(c, look, k + s, 11, 3, 3, 8.6, .93)) for s, c in ((-1, a), (1, b))]
        return [l.put((0, 0, 0), "L" if k % 2 == 0 else "R") for l in out]
    return [block(-20, -20, 0, 40, 40, 2, "wscon"), bar((-4, -4, 2), (-4, -4, 11), 1.8, "wsteel"), ball(-3, -3, 16, 9, "wscream", 9, 7), bar((2, 2, 18), (8, 8, 22), .8, "wsteel"), ball(8, 8, 22, 1.8, "wsred"), block(6, -16, 2, 9, 8, 6, "wsteal", lit=.5)]


def coach(part, k, look):  # the bodies of old buses, one on the other
    if part == "base":
        return [block(-19, -19, 0, 38, 38, 12.4, "wsrust", skin=lambda u, w, z, side: [((side < 3) & (np.mod(z, 4) < .9), None, -1), ((side == 2) & (np.abs(u + 6) < 5) & (z < 10), "wslight", 0), ((side == 0) & (np.abs(w) < 9) & (z > 4) & (z < 10), "wslight", 0)]), block(-22, -22, 12, 44, 44, 2, "wswood")]
    if part == "floor":
        c = ("wsmust", "wsblue")[k % 2]
        skin = walls(c, look, k, 7, 50, 4, 8.8, 1.1)
        both = lambda u, w, z, side: [*skin(u, w, z, side), ((side < 3) & (z < 2.6), "wscream", 0)]
        return [block(-21, -16, 0, 42, 32, 9.8, c, skin=both), block(-19.5, -14.5, 9.8, 39, 29, 1.2, "wscream")]
    return [block(-20, -16, 0, 40, 32, 2, "wswood", skin=lambda u, w, z, side: [((side == 4) & (np.mod(u, 5) < 1), None, -1)]), bar((-3, -3, 2), (-3, -3, 19), .9, "wsteel"), pole(-3, -3, 15, 13, 7, "wsred", 12, taper=12, skin=lambda u, w, z, side: [(np.mod(np.floor(np.arctan2(w + 3, u + 3) / np.pi * 6 + 12), 2) == 0, "wscream", 0)]),
            block(8, 4, 2, 9, 5, 3, "wsteal"), block(8, 2, 2, 9, 2, 7, "wsteal")]


def ruin(part, k, look):  # what's left of an older house, green on top
    if part == "base":
        return [block(-21, -21, 0, 42, 42, 13, "wscon", skin=lambda u, w, z, side: [((side < 3) & (z < 9.6) & (np.mod(np.where(side == 2, u, w) + 63, 14) > 3), "wsblack", 0), ((side < 3) & (z < 9) & (np.mod(np.where(side == 2, u, w) + 63, 14) > 4), "wslight", 0)]), block(-22, -22, 13, 44, 44, 1, "wscream")]
    if part == "floor":
        return [block(-20, -20, 0, 40, 40, 10, "wscream", skin=walls("wscream", look, k, 8, 99, 2.4, 8.4, .9)), block(-21, -21, 10, 42, 42, 1, "wscon", lit=.6)] + ([bar((21, -8 + k % 2 * 14, 9), (21.4, -8 + k % 2 * 14, 3), 1.6, "wslawn", r2=.8)])
    return [block(-21, -21, 0, 42, 42, 2, "wscon"), block(-18, -18, 2, 36, 36, 1, "wslawn"), *[ball(a, b, 5, r, "wslawn", r, r * .8, lit=.5) for a, b, r in ((-10, -10, 6.4), (6, -12, 5), (-12, 7, 5), (9, 8, 4))], bar((0, 0, 3), (0, 0, 13), 1.8, "wswood"), ball(0, 0, 17, 8, "wslawn", 8, 6, lit=.8)]


def drum(part, k, look):  # an old storage tank
    ring = lambda u, w: np.arctan2(w, u) * 21
    if part == "base":
        return [pole(0, 0, 0, 21, 13, "wsrust", 14, skin=lambda u, w, z, side: [((np.mod(z, 5) < .9), None, -1), ((np.abs(ring(u, w) - 33) < 5) & (z < 10.4), "wslight", 0)]), pole(0, 0, 13, 22.4, 1, "wsteel", 14)]
    if part == "floor":
        ink, bright, many = LIT[look]
        dim = -.7 if look == "off" else 0
        def skin(u, w, z, side):
            a = ring(u, w) + 200
            n, m = np.floor(a / 8.4), np.mod(a, 8.4)
            pane = (np.hypot(m - 4.2, z - 5.6) < 2.9) & (side > 1)
            return [(side > 1, None, dim), (z < 1.6, "wsred", dim), (pane, "wsblack", 0), (pane & (noise(n, k + 2., {"on2": 5, "on3": 9}.get(look, 1)) < many), ink, bright)]
        return [pole(0, 0, 0, 20, 10, "wsteel", 14, skin=skin), pole(0, 0, 10, 21, 1, "wsrust", 14)]
    return [pole(0, 0, 0, 21, 2, "wsteel", 14), pole(0, 0, 2, 19, 7, "wsred", 14, taper=14, skin=lambda u, w, z, side: [(np.mod(np.floor(np.arctan2(w, u) / np.pi * 6 + 12), 2) == 0, "wscream", 0)]), pole(0, 0, 9, 3, 6, "wsteel", 8), pole(0, 0, 15, 4.4, 2, "wsteel", 8, taper=3)]


STYLES = {"wastetin": (tin, 2), "wastecrate": (crate, 4), "wastecoach": (coach, 2), "wasteruin": (ruin, 2), "wastedrum": (drum, 1)}
for name, (make, turns) in STYLES.items():
    city(f"{name}-base", make("base", 0, "on"))
    for k in range(turns):                                                      # the same on any floor, but asked for by its number
        city(f"{name}-roof-{k}", make("roof", 0, "on"))
    for look in LIT:
        for k in range(turns):
            city(f"{name}-{look}-{k}", make("floor", k, look))
for way in "xy":                                                                # what joins two towers of one chat: a hanging bridge of planks from wall to wall
    planks = [block(-34 + i * 5, -4, 1.5 * abs(i - 6.5) ** 1.4 * .22, 4, 8, 1.4, "wswood", lit=i % 2 * .4) for i in range(14)] + [bar((-34 + i * 17, e, 1.5 * abs(i * 3.4 - 6.5) ** 1.4 * .22 + 7), (-17 + i * 17, e, 1.5 * abs(i * 3.4 - 3.1) ** 1.4 * .22 + 7), .6, "wsrust") for i in range(4) for e in (-4, 4)]
    thing(f"ws-gang-{way}", [l.put((0, 0, 0), "L" if way == "x" else facing(0)) for l in planks])

# ---------- the power house ----------

# An old engine shed of red tin with a coal bunker's chimneys. Its gauges are where those of every data center are, see city.py.
GAUGES = (("cpu", "wsteal"), ("gpu", "wsred"), ("ram", "wsblue"), ("disk", "wsmust"))
shed = lambda u, w, z, side: [((side == 0) | (side == 2), None, -.4), (((side == 0) | (side == 2)) & (np.mod(u + w, 5) < 1), None, -1.4), (((side == 0) | (side == 2)) & (noise(np.floor((u + w) / 7), np.floor(z / 7), 4) > .8), "wsrust", -1)]
flat = lambda name, lumps: thing(name, lumps, outline=False, foot=(3, 3))
for hot in ("", "-hot"):
    edge = "wsfire" if hot else "wslight"
    thing(f"wastepower{hot}", [block(2, 2, 0, 44, 44, 4, "wscon"), block(3, 3, 4, 42, 42, 26, "wscog", skin=shed), *[block(a, b, 4, 3.4, 3.4, 26, "wsteel") for a, b in ((3, 42), (42, 42), (42, 3))], block(45, 7, 4, .6, 10, 15, "wsteel"), block(45.6, 8, 4, .2, 8, 13, "wsmust", skin=lambda u, w, z, side: [(np.mod(np.floor((w + z) / 3), 2) == 0, "wsblack", 1)]),
                                block(4, 45, 26.5, 38, .5, 2, edge, glow=True), block(45, 4, 26.5, .5, 38, 2, edge, glow=True)], foot=(3, 3))
    for i, (kind, ramp) in enumerate(GAUGES):
        for level in range(7):
            r = [block(5.5 + i * 9.7, 45, 6.5, 8, .3, 19, "wsblack"), block(45, 38.6 - i * 6, 6.5, .3, 5, 19, "wsblack")]
            for row in range(6):
                on = row < level
                ink = ("wsfire" if hot else ramp) if on else "wsblack"
                r += [block(6.3 + i * 9.7, 45.3, 7.5 + row * 3, 6.4, .2, 2, ink, lit=1, glow=on, line=False), block(45.3, 39.2 - i * 6, 7.5 + row * 3, .2, 3.8, 2, ink, lit=1, glow=on, line=False)]
            flat(f"wastepower-{kind}{hot}-{level}", r)
for failed in (0, 1):
    for many in range(5):
        r = [block(3, 3, 0, 42, 42, 14, "wscog", skin=shed), *[block(a, b, 0, 3.4, 3.4, 14, "wsteel") for a, b in ((3, 42), (42, 42), (42, 3))]]
        for i in range(4):
            ink = "wslight" if i < many else "wsblack"
            r += [block(7.5 + i * 8.7, 45, 3.5, 6, .3, 6, ink, lit=.6, glow=i < many), block(45, 37.6 - i * 6, 3.5, .3, 4.4, 6, ink, lit=.6, glow=i < many)]
        edge = "wsfire" if failed else "wslight"
        thing(f"wastepower-up-{many}-{failed}", r + [block(4, 45, 11.5, 38, .5, 2, edge, glow=True), block(45, 4, 11.5, .5, 38, 2, edge, glow=True)], foot=(3, 3))
for turn in (0, 1):                                                             # a fan that turns, and two chimneys
    blades = [block(-1.6, 1, 4.6, 3.2, 9, .8, "wscream").put((30, 30, 0), facing(turn * np.pi / 6 + i * np.pi / 3)) for i in range(6)]
    thing(f"wastepower-roof-{turn}", [block(2, 2, 0, 44, 44, 2, "wsteel"), pole(30, 30, 2, 12, 2, "wsblack", 14), *blades, pole(30, 30, 4, 2, 3, "wsred", 8), *[pole(a, b, 2, 4, 20, "wsrust", 10, skin=lambda u, w, z, side: [((z > 15) & (z < 19), "wscream", 0)]) for a, b in ((10, 10), (23, 10))]], foot=(3, 3))

# ---------- a bomb, and its cloud as it rises ----------

thing("ws-bomb", [pole(0, 0, 4, 1.6, 4, "wsteal", 10, taper=-3.4), pole(0, 0, 8, 5, 9, "wsteal", 10), pole(0, 0, 11, 5.2, 2, "wscream", 10), pole(0, 0, 17, 5, 6, "wsteal", 10, taper=3), *[block(-5, -.6, 22, 10, 1.2, 8, "wsred").put((0, 0, 0), way) for way in "LR"]])
for n in range(8):
    thing(f"ws-boom{n}", cloud((n + 1) / 8), outline=False)

# ---------- who walks about ----------

# From four sides, as they may be going any way: 0 is down to the right, and on from there clockwise on the page.
WALKERS = {"wanderer": lambda i: someone("wsochre", hat="wsrust", pack="wsteal", step=i), "dog": dog, "knight": saucepan, "urn": urn, "windup": lambda i: windup(i, i * np.pi / 4), "moss": mossback,
           "armour": armour, "horned": lambda i: horned(i), "butler": lambda i: butler(i - 2, True),
           "folk0": lambda i: someone("wsteal", hat="wsrust", step=i), "folk1": lambda i: someone("wsred", hat=None, hair="wsmust", step=i), "folk2": lambda i: someone("wsblue", hat="wscream", step=i)}
for name, make in WALKERS.items():
    for way in range(4):
        few = name.startswith("folk") or name in ("moss", "horned", "butler")
        for step in (1, 3) if few else range(4):
            thing(f"ws-go-{name}-{way}-{step // 2 if few else step}", [l.put((0, 0, 0), facing((way + 1) * np.pi / 2)) for l in make(step)])
