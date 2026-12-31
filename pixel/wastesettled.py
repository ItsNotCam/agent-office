"""The great places of the wasteland: the mountains with a cog door, the bomb and its pool, the ball field and the red filling station. What they're drawn with is in wastetowns.py, and
web/biomes/wasteland/places.js puts them on the map."""
import numpy as np

from PIL import Image

from tiles import keep
from waste import Rock, ball, block, facing, massif, outlined, pole, shoot, tiers
from wastefolk import believer
from wasteland import GATE, LOOKS, thing
from wastetowns import boiler, bomb, field, floodlight, forecourt, greenwall, lamp_of, opening, red_station, shape, stands, vault

R, NUMBERS = 22, ("12", "27", "64")                                             # how large a cog door is, and what may stand on it
END = shape(R)[2]

SIZES = (1, 3, 5, 9, 14, 20)                                                    # from how many chats on a mountain is this large


class Door(Rock):
    """A door with the hall behind it, of which only what can be seen through the opening is kept: it's drawn behind rock of one colour and of another, and what differs is rock."""

    def draw(self):
        up, wide, down = int(END * 1.5), int(END * 1.5) + 40, int(END) + 40
        views = []
        for ramp in ("wsred", "wsteal"):
            rock = block(-200, -160, -20, 400, 160, 400, ramp, line=False, shadow=False).cut(*opening(R))
            views.append(shoot([*self.lumps, rock], wide, up, down, lamps=self.lamps))
        (rgb, full, _), (other, _, _) = views
        seen = full & (rgb[..., :3] == other[..., :3]).all(-1)
        rgb[..., 3] = np.where(seen, rgb[..., 3], 0)
        rgb = outlined(rgb, seen)
        ys, xs = np.nonzero(rgb[..., 3])
        t, l = ys.min(), xs.min()
        return Image.fromarray(rgb[t:ys.max() + 1, l:xs.max() + 1]), (int(wide - l), int(up - t))


for n, k in enumerate(SIZES):                                                   # one mountain for each size, its door near the left end: places.js has the same widths
    c, rows = tiers(k)
    across, tall = 44 * c, 84 + 30 * (len(rows) - 1)
    rock, on = massif(-across / 2, across / 2, max(tall * .86, R * 3.3), 3 + n, c - 4 + len(rows) // 2)
    holes = [h.put((END + 10 - across / 2, 0, 0)) for h in opening(R)]
    thing(f"ws-rock{n}", [l.cut(*holes) for l in rock] + on, outline=False)
for look, state in LOOKS.items():
    for i, number in enumerate(NUMBERS):
        lamp = lamp_of(state, R)
        door = Door(f"ws-cog{i}-{look}", (1, 1), True, [lamp] if lamp else [])
        door.lumps = vault(state, number, R) + forecourt(R, seed=i, on=state != "asleep")
        keep(door)

under = block(-90, -90, -60, 180, 180, 60, "wsearth")                           # what's below the ground isn't seen
thing("ws-relic", [l.cut(under) for l in bomb()])
thing("ws-pool", [pole(0, 0, 0, r, .3 + i * .3, "wsglow", 11, lit=lit, glow=True, line=False, turn=i) for i, (r, lit) in enumerate(((40, -1.4), (28, -.4), (15, .6)))], outline=False)


def piece(lumps, axis, a, b):
    """What's between `a` and `b` along an axis of the ground, moved to where its middle is 0: so what goes past behind a long wall is behind every part of it."""
    out = []
    for l in lumps:
        lo, hi = l.bounds()[:, axis]
        if hi <= a or lo >= b:
            continue
        l = l.put((0, 0, 0))
        if l.ball is None:
            way = np.eye(3)[axis]
            l.n, l.d = np.vstack([l.n, way, -way]), np.append(l.d, [b, -a])
        out.append(l.put(-np.eye(3)[axis] * (a + b) / 2))
    return out


def ballpark(h):
    """The ball field without its houses, half a side `h` long: its lawn, the seats on the left, the green wall on the right, and the low walls in front."""
    long, gate = 2 * h, h * .24 + 17

    def grass(u, w, z, side):
        a, b, top = u + h, h - w, side == 4                                    # from the home plate, in the left corner
        square = top & (a > 18) & (b > 18) & (a < 112) & (b < 112) & (np.hypot(a - 18, b - 18) > 20) & (np.hypot(a - 112, b - 18) > 14) & (np.hypot(a - 18, b - 112) > 14) & (np.hypot(a - 112, b - 112) > 14)
        return [(top & (np.mod(np.floor((a - b) / 22), 2) > 0), None, -1), (top & ((np.hypot(a - 60, b - 60) < 106) | (a < 12) | (b < 12)), "wsdust", -1), (square, "wslawn", 0), (top & ((np.abs(a - 12) < 1) | (np.abs(b - 12) < 1)), "wscream", 0)]
    lawn = [block(-h, -h, -3, long, long, 4, "wslawn", skin=grass)]
    seats, wall = [l.put((-h, h, 0), "R") for l in stands(long, 6, 1, .25)], [l.put((-h, -h, 0), "L") for l in greenwall(long)]
    arch = lambda u, w, z, side: [((side == 2) & (np.mod(u, 16) > 4) & (z > 4) & (z < 15 + 1.6 * np.sqrt(np.clip(36 - (np.mod(u, 16) - 10) ** 2, 0, 99))), "wsblack", 1), ((side == 2) & (z > 25), "wsteal", 0)]
    front = [block(-h - 48, h, 0, long * .62 + 48, 9, 28, "wsbrick", skin=arch), block(gate + 17, h, 0, h - gate - 17, 9, 28, "wsbrick", skin=arch), block(h, -h - 5, 0, 6, long + 14, 13, "wsgreen", skin=lambda u, w, z, s: [(z > 10, "wsmust", 0)])]
    front += [l.put((gate, h + 5, 0)) for l in [block(-19, -5, 0, 6, 11, 44, "wscon"), block(13, -5, 0, 6, 11, 44, "wscon"),
              block(-22, -4, 38, 44, 10, 9, "wsteal", skin=lambda u, w, z, s: [((s == 2) & (np.mod(u, 5) < 2.4) & (z > 40) & (z < 45), "wslight", 1)]), ball(-16, 2, 50, 3, "wslight", glow=True), ball(16, 2, 50, 3, "wslight", glow=True)]]
    return lawn, seats, wall, front


for n, h in enumerate((92, 122, 156, 190)):                                     # as in places.js, and in how many pieces the seats and the green wall come
    lawn, seats, wall, front = ballpark(h)
    thing(f"ws-ball{n}", lawn, outline=False), thing(f"ws-arches{n}", front, outline=False)
    for i in range(n + 3):
        a, b = -h + 2 * h * i / (n + 3), -h + 2 * h * (i + 1) / (n + 3)
        thing(f"ws-seats{n}-{i}", [l.put((h, 0, 0)) for l in piece(seats, 1, a, b)], outline=False), thing(f"ws-green{n}-{i}", [l.put((0, h, 0)) for l in piece(wall, 0, a, b)], outline=False)
for way in "LR":
    thing(f"ws-flood-{way.lower()}", [l.put((0, 0, 0), way) for l in floodlight(118)])
thing("ws-boiler", boiler())
thing("ws-redstation", red_station())

# ---------- close by ----------

# The ball field's wall, in pieces that go round a place of any size as in wasteland.py: high and green at the back, and low arches of brick in front.
for k in range(16):
    way = facing(k * np.pi / 16 + np.pi / 4)
    green = lambda u, w, z, side, k=k: [((side < 4) & (np.mod(u + 40, 7.5) < 1), None, -1), ((side < 4) & (np.mod(z, 13) < 1), None, -1), ((side < 4) & (z > 41), "wsmust", 0)]
    brick = lambda u, w, z, side: [((side < 4) & (np.abs(u) < 6) & (z > 3) & (z < 11 + np.sqrt(np.clip(36 - u ** 2, 0, 99))), "wsblack", 1), ((side < 4) & (z > 22), "wsteal", 0)]
    thing(f"ws-park0-{k}", [block(-11.4, -2, 0, 22.8, 4, 44, "wsgreen", skin=green).put((0, 0, 0), way), *[l.put((0, 0, 0), way) for l in (pole(-8, 0, 44, .9, 10, "wsteel", 6), block(-11.4, -.5, 53, 22.8, 1, 1, "wsteel"))]])
    thing(f"ws-park1-{k}", [block(-11.4, -3, 0, 22.8, 6, 25, "wsbrick", skin=brick).put((0, 0, 0), way)])
sign = [block(e * 24 - 4, -5, 0, 8, 10, 44, "wscon") for e in (-1, 1)] + [block(-31, -4, 36, 62, 9, 11, "wsteal", skin=lambda u, w, z, side: [((side == 2) & (np.mod(u, 6) < 3) & (z > 39) & (z < 44), "wslight", 1)])]
thing("ws-parkgate", [l.put((0, 0, 0), facing(GATE)) for l in sign + [ball(e * 24, 1, 51, 3.2, "wslight", glow=True, lit=1) for e in (-1, 1)]])
thing("ws-believer", [l.put((0, 0, 0), facing(-np.pi * .75)) for l in believer()])                                  # looks at the bomb, behind it on the page
