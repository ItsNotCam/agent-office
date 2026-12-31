"""The places of the wasteland that were settled with the user: the vault with its cog door, the crater town round the bomb, the stadium town and the red filling station.
Each returns lumps, lamps and how wide it is."""
import numpy as np
from waste import (WAYS, Lump, ball, bar, block, boiler, fence, floodlight, forecourt, greenwall, lamp_of, massif, noise, opening, pole, shack, shape, stall, stands, tiers, tower, vault, wheel)
from waste import crater_town as bomb_town
from wastelife import someone
from wasteplaces import crops, houses, ringed

PAINTS = ["wsred", "wsblue", "wsteal", "wscream", "wsmust"]
MUCH = {"open": .8, "ajar": .56, "shut": .2, "asleep": 0}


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
