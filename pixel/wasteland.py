"""The wasteland's sprites for the map: mountains with a shelter in them, the towns, settlements and shanty towns in pieces, and what stands about between them. What it's all drawn with
is in waste.py, what the places are made of in wasteplaces.py. A sprite's 0, 0 is the middle of what it shows, and a tile is 16 long."""
import numpy as np
from PIL import Image

from tiles import keep
from waste import WAYS, Rock, autumn, ball, bar, barrel, block, crater, dead, facing, massif, noise, outlined, peak, pole, pylon, shack, shoot, stall, tiers, tower, watertower, wheel, wreck
from wastelife import bench, deckchair, drive, lovers, mossback, poker, saucepan, saucer, someone, dog, marcher, stargazer, station, umbrella, urn, windup, plant
from wasteplaces import PAINTS, airliner, bigwheel, crops, haul, motorway, satellite, shutter, tent, tilted, washing, windpump

LOOKS = {"on": "open", "red": "ajar", "calm": "shut", "off": "asleep"}  # what the page calls how a chat is, and what the drawings do


class Pit(Rock):
    """A sprite that goes down into the ground: only what differs from bare ground with a hole of this size in it is kept."""

    def __init__(self, name, hole, wide, up, down, **k):
        super().__init__(name, **k)
        self.hole, self.room = hole, (wide, up, down)

    def draw(self):
        land = lambda x, y: (np.where(np.hypot(x, y) < self.hole, -1, 3), np.full(x.shape, 3.))
        rgb, _, p = shoot(self.lumps, *self.room, ground=land, lamps=self.lamps)
        rgb[..., 3] = np.where((np.abs(p[..., 2]) < .02) & (np.hypot(p[..., 0], p[..., 1]) > self.hole), 0, rgb[..., 3])
        ys, xs = np.nonzero(rgb[..., 3])
        t, l = ys.min(), xs.min()
        return Image.fromarray(rgb[t:ys.max() + 1, l:xs.max() + 1]), (int(self.room[0] - l), int(self.room[1] - t))


def thing(name, lumps, lamps=(), outline=True, foot=(1, 1)):
    s = Rock(name, foot, outline, lamps)
    s.lumps = list(lumps)
    return keep(s)


# ---------- shelters ----------

DOOR, R = -16, 34                                                               # where the door stands from the middle of the mountain's foot, and how large it is
SIZES = (1, 3, 5, 9, 14, 20)                                                    # from how many chats on a mountain is this large
for n, k in enumerate(SIZES):
    c, rows = tiers(k)
    across, tall = 38 * c, 74 + 27 * (len(rows) - 1)
    rock, on = massif(-across / 2, across / 2, max(tall * .86, R * 2.3), 3 + n, c - 4 + len(rows) // 2)
    hole = wheel(0, R * .87 + 4, R + 6.4, -9, 200, "wsrock", 6).put((DOOR, 0, 0))
    thing(f"ws-mount{n}", [l.cut(hole) for l in rock] + on, outline=False)
for look, state in LOOKS.items():
    door, lamps = shutter(state, R)
    thing(f"ws-shutter-{look}", door, lamps)

# ---------- houses ----------

# A house for each chat: three colours of tin, up to three rooms high, facing left or right. And those of a shanty town, which lean.
for look, state in LOOKS.items():
    for way in WAYS:
        for p, paint in enumerate(PAINTS):
            for tall in (1, 2, 3):
                if (p + tall) % 2 or tall == 2:
                    thing(f"ws-house{p}{tall}{way.lower()}-{look}", [l.put((0, 0, 0), way) for l in shack(p * 7 + tall, tall, paint, state)])
    for k, (a, b, tall, paint) in enumerate(((.12, .05, 2, "wsrust"), (-.13, .03, 3, "wsteal"), (.07, -.04, 1, "wsred"), (-.08, .07, 2, "wswood"), (.13, 0, 3, "wsmust"))):
        thing(f"ws-hut{k}-{look}", [tilted(l, (0, 0, 0), a, b) for l in shack(k * 3 + 1, tall, paint, state, 24, 21)])

# ---------- the towns ----------

GATE = np.radians(60)
for n in (1, 2, 3):
    r = 56 + 50 * n
    s = Pit(f"ws-bowl{n}", r + 1, int((r + 30) * 1.42), int((r + 30) * .72), int((r + 30) * .72) + 4)
    s.lumps = [crater(r, 5, GATE, n)[0]]
    keep(s)
thing("ws-satellite", satellite())
# Walls and fences come a piece at a time, in 16 directions, so that they go round a place of any size.
g = np.random.default_rng(4)
for k in range(16):
    way = facing(k * np.pi / 16 + np.pi / 4)
    for tall in range(2):
        high, paint = (36, 21)[tall], ("wsrust", "wsteel", "wsrust", "wscon", "wscream")[(k * 3 + tall) % 5]
        skin = lambda u, w, z, side, k=k: [(np.mod(u, 4) < 1.2, None, -1), (noise(np.floor(u / 6), np.floor(z / 9), k) > .8, "wsrust", -1), (side == 4, None, 0)]
        thing(f"ws-scrap{tall}-{k}", [l.put((0, 0, 0), way) for l in (block(-11, -1.5, 0, 11.6, 3, high + (k * 5 % 7), paint, skin=skin), block(0, -.6, 0, 11.6, 3, high - 4 + (k * 3 % 8), ("wsrust", "wsteel", "wscon")[k % 3], skin=skin))])
    thing(f"ws-fence-{k}", [l.put((0, 0, 0), way) for l in (bar((-8, 0, 0), (-8, 0, 11), 1.2, "wswood"), *[bar((-8, 0, z), (8, 0, z), .9, "wsrust", lit=.4) for z in (5, 9)])])
thing("ws-gate", [l.put((0, 0, 0), facing(GATE)) for l in (block(-27, -4, 0, 8, 8, 42, "wscon"), block(19, -4, 0, 8, 8, 42, "wscon"), block(-30, -3, 40, 60, 6, 6, "wsmust", skin=lambda u, w, z, side: [(np.mod(np.floor((u + z + w) / 5), 2) == 0, "wsblack", 1)]),
                                                           *[ball(s * 23, 2, 49, 3, "wslight", glow=True) for s in (-1, 1)])])
turned = np.array([[.94, -.34, 0], [.34, .94, 0], [0, 0, 1.]])
for k in range(4):                                                              # ten cabins, so a tenth of a turn is as good as a whole one
    thing(f"ws-wheel{k}", [l.put((0, 0, 0), turned) for l in bigwheel(62, k * np.pi / 20)])
thing("ws-tent", tent())
arch = [block(s * 24 - 3, -3, 0, 6, 6, 34, "wsteal") for s in (-1, 1)] + [block(-30, -2, 34, 60, 5, 10, "wsred", skin=lambda u, w, z, side: [((side == 2) & (np.mod(u, 6) < 3) & (z > 37) & (z < 41), "wslight", 1)])]
thing("ws-arch", [l.put((0, 0, 0), facing(GATE)) for l in arch + [ball(s * 27, 1, 48, 3.2, "wslight", glow=True, lit=1) for s in (-1, 1)]])
for k, cloth in enumerate(("wsteal", "wsmust", "wsred")):
    thing(f"ws-stall{k}", [l.put((0, 0, 0), "L" if k % 2 else "R") for l in stall(0, cloth)])
thing("ws-tower", tower(40)), thing("ws-tank", watertower(46)), thing("ws-crops", crops(44, 4))
for k in range(4):
    thing(f"ws-pump{k}", windpump(k * np.pi / 16)), thing(f"ws-station{k}", station(k / 12))
thing("ws-motorway", [l.put((0, 0, 0)) for l in motorway(260, 70)])
thing("ws-airliner", airliner())
thing("ws-washing", [bar((a, -a, 0), (a, -a, 20), .9, "wswood") for a in (-15, 15)] + washing((-15, 15, 20), (15, -15, 20), 2))
for k in range(3):                                                              # a fire in an oil drum
    a, b = ((0, 0), (1, -.6), (-.8, .8))[k]
    thing(f"ws-drum{k}", [pole(0, 0, 0, 4, 9, "wsrust", 10), pole(0, 0, 9, 3.5, .6, "wsfire", 10, glow=True, lit=1), bar((0, 0, 9), (a, b, 17 + k), 3, "wsfire", 6, r2=.4, glow=True, line=False), bar((.6, .6, 9), (.6 - a, .6 - b, 14), 1.8, "wsfire", 6, r2=.3, glow=True, lit=2, line=False)])

# ---------- the land ----------

for i in range(4):
    thing(f"ws-dead{i}", dead(i, 28 + i * 5))
for i in range(2):
    thing(f"ws-autumn{i}", autumn(i + 1, 34 + i * 6))
thing("ws-pylon", pylon(96, .06))
for k, paint in (("0", "wsteal"), ("1", "wsred"), ("2", "wscream")):
    thing(f"ws-wreck{k}", wreck(paint))
thing("ws-barrel0", barrel()), thing("ws-barrel1", barrel(glow=True))
for i in range(5):                                                              # mountains without a door, a shade darker than those with one
    a, b, h = (150, 130, 190, 110, 170)[i], (120, 110, 140, 90, 120)[i], (150, 112, 196, 80, 170)[i]
    thing(f"ws-peak{i}", [peak(0, 0, a, b, h, 31 + i * 5, line=True, lit=-.6), peak(a * .4, 20, a * .6, b * .7, h * .55, 52 + i, line=True, lit=-.6), peak(-a * .42, -10, a * .6, b * .6, h * (.4 + i % 2 * .22), 72 + i, line=True, lit=-.6)][:2 + i % 2], outline=False)
for i, r in enumerate((16, 26, 40)):                                            # craters in which something still glows
    dirt = lambda p: [(p[:, 2] < -2, "wsearth", 0)]
    dirt.world = True
    s = Pit(f"ws-pit{i}", r + 1, int(r * 1.42) + 14, int(r * .8) + 12, int(r * .8) + 12)
    bowl = pole(0, 0, -20, r + 8, 20, "wsground", 18, skin=dirt)
    bowl.cut(pole(0, 0, -r * .3, r * .55, r * .3 + 2, "wsground", 18, taper=-r * .45))
    rim = [ball(np.cos(a) * r * 1.06, np.sin(a) * r * 1.06, 0, r * g.uniform(.16, .24), "wsground", rz=r * g.uniform(.08, .13), lit=.6, line=False) for a in np.linspace(0, 2 * np.pi, 17)[:-1]]
    s.lumps = [bowl, *rim, *[pole(0, 0, -r * .3, r * k, .2 + j * .2, "wsglow", 14, lit=l, glow=True, line=False, turn=j) for j, (k, l) in enumerate(((.62, -1), (.42, 0), (.22, 1)))]]
    keep(s)

# ---------- who lives here ----------

for i in range(4):
    thing(f"ws-knight-{i}", saucepan(i)), thing(f"ws-moss-{i}", mossback(i)), thing(f"ws-windup-{i}", windup(i, i * np.pi / 4)), thing(f"ws-urn-{i}", urn(i))
    thing(f"ws-wanderer-{i}", someone("wsochre", hat="wsrust", pack="wsteal", step=i)), thing(f"ws-dog-{i}", dog(i))
for i in range(3):
    thing(f"ws-signal-{i}", marcher(0, i))
thing("ws-moss-asleep", mossback(0, True)), thing("ws-stargazer", stargazer()), thing("ws-lovers", lovers()), thing("ws-gnomes", poker()), thing("ws-saucer", saucer())
thing("ws-drive", drive()), thing("ws-deckchair", deckchair()), thing("ws-plant", plant())
for i, coat in enumerate(("wsteal", "wsred", "wsochre", "wsblue")):             # those who wait at a halt, and walk about in a town
    for step in range(2):
        thing(f"ws-folk-{i}-{step}", someone(coat, hat=("wsrust", None, "wscream", None)[i], hair=(None, "wsmust", None, "wswood")[i], step=step * 1))
