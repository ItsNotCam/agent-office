"""The round door of a vault, as it is on the map and from the inside: a cog of blue steel with a yellow middle, in a collar with a yellow edge that its teeth fit into. A design of our own, with no number on it."""
import numpy as np

from wastedots import dice

STEEL = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in ("#1b222b", "#2c3947", "#435566", "#5f7588", "#8a9eac")]
MUST = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in ("#5f4720", "#98722a", "#cfa236")]
RUST = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in ("#5a2f1f", "#8f4a2e")]
COLLAR = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in ("#4c4741", "#7d766a", "#a39c8b", "#c4bca6")]
TEETH = 10
spots = np.vectorize(lambda a, b, by: dice("cog", int(a // by), int(b // by)))


def cog(a, b, r, turn=0.):
    """Where in a wall the cog is, and its colours there. `a` goes to the right and `b` up from its middle, both as arrays of dots, and `r` is how far its teeth reach."""
    d, way = np.hypot(a, b) / r, np.mod((np.arctan2(b, a) + turn) / 2 / np.pi * TEETH, 1)
    is_ = (d < .8) | (d < 1) & (np.abs(way - .5) < .27)
    out = np.zeros((*a.shape, 3), np.uint8)
    out[:] = STEEL[2]
    lit = (b - a * .6) / r                                                       # from the upper left
    out[d > .74] = STEEL[3]
    out[(d > .74) & (lit < -.3)] = STEEL[1]
    out[(d < .74) & (d > .66)] = STEEL[0]
    out[(d < .66) & (np.abs(way) * d * 6.28 / TEETH < .05)] = STEEL[1]           # spokes, by the gaps between them
    out[(d < .66) & (np.abs(way - .5) < .16)] = STEEL[3]
    out[(d < .66) & (np.abs(way - .5) < .16) & (lit < -.1)] = STEEL[1]
    out[d < .4] = STEEL[0]
    out[d < .34] = MUST[2]
    out[(d < .34) & (lit < -.1)] = MUST[1]
    out[(d < .12)] = STEEL[1]
    worn = spots(a, b, max(1, r / 9)) < .1
    out[worn & (d > .34)] = RUST[1]
    out[worn & (d < .34)] = MUST[0]
    return is_, out


def collar(a, b, r, thick):
    """The ring round it: its yellow edge, that's seen between the teeth, and the rest of it."""
    d, way = np.hypot(a, b), np.mod(np.arctan2(b, a) / 2 / np.pi * 16, 1)
    edge, ring = (d < r + 1) & (d >= r * .8), (d >= r + 1) & (d < r + thick)
    out = np.zeros((*a.shape, 3), np.uint8)
    out[:] = COLLAR[2]
    out[(b - a * .6 > r * .4)] = COLLAR[3]
    out[(b - a * .6 < -r * .5)] = COLLAR[1]
    out[ring & (way * d * 6.28 / 16 < 1.1)] = COLLAR[0]
    out[ring & (d > r + thick - 1.2)] = COLLAR[0]
    out[ring & (spots(a + 300, b, 2) < .08)] = RUST[1]
    out[edge] = MUST[1]
    out[edge & (b < 0)] = MUST[2]                                                # light from above falls on its lower half
    out[edge & (np.mod(way * 2, 1) < .5)] = MUST[0]
    return edge, ring, out
