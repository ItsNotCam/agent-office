"""The wasteland's land as sprites: what stands about between the places. Each comes by day; what gives light has a second picture of the same size, called `...-lit`, with only
what shines and what lies in its light, which is laid over it at night; and what the wind moves has two more, `...-blown0` and `...-blown1`, for a storm."""
import numpy as np
from PIL import Image

from waste import Lump, Rock, autumn, ball, bar, barrel, block, dead, noise, outlined, peak, pole, pylon, shoot, wreck
from wasteplaces import airliner, crops, motorway, station, washing, windpump


class Thing(Rock):
    """A sprite of lumps that may be drawn as what shines of it alone, in the same frame as by day."""
    lit = False

    def draw(self):
        ends = np.array([l.bounds() for l in self.lumps])
        a, b = ends[:, 0], ends[:, 1]
        wide = int(max((b[:, 0] - a[:, 1]).max(), (b[:, 1] - a[:, 0]).max())) + 4
        up, down = int((b[:, 2] - (a[:, 0] + a[:, 1]) / 2).max()) + 4, max(int(((b[:, 0] + b[:, 1]) / 2 - a[:, 2]).max()) + 4, 4)
        day, full, _ = shoot(self.lumps, wide, up, down)
        day = outlined(day, full) if self.outline else day
        ys, xs = np.nonzero(day[..., 3])
        t, l, box = ys.min(), xs.min(), (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        rgb = shoot(self.lumps, wide, up, down, lamps=self.lamps, shining=True)[0] if self.lit else day
        return Image.fromarray(rgb[box]), (int(wide - l), int(up - t))


def bent(lumps, much):
    """Leaning with the wind, the more the higher up."""
    out = []
    for l in lumps:
        q = l.put((0, 0, 0))
        if q.ball is not None:
            c, r = q.ball
            q.ball = (c + np.array([much * c[2], -much * c[2], 0]), r)
        else:
            n = q.n.copy()
            n[:, 2] -= much * (n[:, 0] - n[:, 1])
            far = np.linalg.norm(n, axis=1)
            q.n, q.d = n / far[:, None], q.d / far
        q.box = None
        out.append(q)
    return out


LAND = []


def thing(name, lumps, lamps=(), foot=(1, 1), blown=False, outline=True):
    kinds = [(name, lumps, False)] + ([(name + "-lit", lumps, True)] if lamps or any(l.glow for l in lumps) else [])
    if blown:
        kinds += [(f"{name}-blown{i}", bent(lumps, much), False) for i, much in enumerate((.13, .22))]
    for title, ls, lit in kinds:
        s = Thing(title, foot, outline, lamps)
        s.lumps, s.lit = list(ls), lit
        LAND.append(s)


def pit(r=30, seed=0):
    """A crater with something in it that glows: a low rim of earth, and rings that are brighter toward the middle."""
    g = np.random.default_rng(seed)
    rim = [ball(np.cos(a) * r, np.sin(a) * r, 0, r * g.uniform(.2, .3), "wsground", rz=r * g.uniform(.1, .17), lit=.2, line=False) for a in np.linspace(0, 2 * np.pi, 17)[:-1]]
    return rim + [pole(0, 0, 0, r * k, .3 + i * .3, c, 14, lit=l, glow=i > 0, line=False, turn=i) for i, (k, c, l) in enumerate(((.92, "wsearth", -.6), (.7, "wsglow", -2), (.5, "wsglow", -1), (.28, "wsglow", 0)))]


def drum(k=0):
    """A fire in an oil drum, in three shapes."""
    a, b = ((0, 0), (1, -.6), (-.8, .8))[k]
    return [pole(0, 0, 0, 4, 9, "wsrust", 10), pole(0, 0, 9, 3.5, .6, "wsfire", 10, glow=True, lit=1), bar((0, 0, 9), (a, b, 17 + k), 3, "wsfire", 6, r2=.4, glow=True, line=False), bar((.6, .6, 9), (.6 - a, .6 - b, 14), 1.8, "wsmust", 6, r2=.3, glow=True, lit=1, line=False)]


for i in range(4):
    thing(f"ws-dead{i}", dead(i, 28 + i * 5), blown=True)
for i in range(2):
    thing(f"ws-autumn{i}", autumn(i + 1, 34 + i * 6), blown=True)
thing("ws-pylon", pylon(96, .06) + [ball(5.8, 0, 98, 1.8, "wsred", glow=True, lit=1)], [((8, 6, 98), 16, .5, (255, 90, 60))])
for k, paint in (("teal", "wsteal"), ("red", "wsred"), ("cream", "wscream")):
    eye = [ball(14.6, 3.6, 5, 1.5, "wslight", glow=True, lit=1)] if k == "red" else []           # one of them still has a lamp that burns
    thing(f"ws-wreck-{k}", wreck(paint) + eye, [((22, 6, 5), 18, .6)] if eye else ())
thing("ws-barrel", barrel()), thing("ws-barrel-glow", barrel(glow=True), [((0, 0, 20), 26, .5, (150, 255, 90))])
for i, r in enumerate((18, 28, 42)):
    thing(f"ws-pit{i}", pit(r, i), [((0, 0, 14), r * 1.5, .6, (150, 255, 90))], outline=False)
for i in range(3):
    thing(f"ws-drum{i}", drum(i), [((4, 4, 16), 20, .8, (255, 150, 60))])
for i in range(4):
    thing(f"ws-pump{i}", windpump(i * np.pi / 16))
thing("ws-crops", crops(44, 4))
line = [bar((a, -a, 0), (a, -a, 20), .9, "wswood") for a in (-15, 15)]
thing("ws-washing", line + washing((-15, 15, 20), (15, -15, 20), 2))
for i in range(2):                                                             # in a storm the washing stands straight out
    flat = [l if l.ramp in ("wswood",) or l.d.size > 6 else l for l in washing((-15, 15, 20), (15, -15, 20), 2)]
    thing(f"ws-washing-blown{i}", line + [flat[0]] + [block(c[0] - 1, c[1] - 1, 17.4 - (j + i) % 2, 8, 8, 2, l.ramp, lit=.4) for j, l in enumerate(flat[1:]) for c in [l.bounds().mean(0)]])
thing("ws-motorway", motorway(300, 66), foot=(4, 2))
thing("ws-airliner", airliner(), foot=(4, 3))
for i in range(4):
    thing(f"ws-station{i}", station(i / 12), [((10, 34, 16), 34, .7), ((-18, 4, 60), 34, .5)], foot=(3, 2))
for i in range(4):                                                             # mountains without a door, a shade darker than those with one
    thing(f"ws-peak{i}", [peak(0, 0, 150 + i * 14, 120 + i * 10, 130 + i * 26, 31 + i * 5, line=True, lit=-.6), peak(58, 20, 90, 80, 70 + i * 14, 52 + i, line=True, lit=-.6)][:1 + i % 2 + i // 3], foot=(5, 5))
