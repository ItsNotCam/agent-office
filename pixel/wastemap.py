"""What stands on the wasteland's map, as wastecut.py brought it down to our pixels. What a chat does shows in the windows of its shack, and in the mouth of a vault."""
import glob
import os

import numpy as np
from PIL import Image

from tiles import ALL, keep
from wastecut import HERE, RAMPS

LAMP, INK = [np.array(c) for c in RAMPS["lamp"]], [np.array(c) for c in RAMPS["ink"]]
# How a window looks in each state, the darker of its two colours first. The bright ones shine at night, see looks.js.
WINDOWS = {"on": ("#eba93b", "#ffd571"), "calm": ("#5f4a36", "#eba93b"), "red": ("#7c2724", "#ff5442"), "off": ("#15111d", "#241f22")}
# In a vault's mouth it's dark at the top, and lighter towards the light on the floor.
MOUTHS = {"on": ("#5f4a36", "#b87a2c", "#eba93b", "#ffd571"), "calm": ("#241f22", "#38241c", "#5a2a1a", "#81402a"), "red": ("#381c14", "#7c2724", "#c23a30", "#ff5442"), "off": ("#15111d",) * 4}
# Where the mouth of a vault is, in parts of its picture: left, top, right, bottom.
MOUTH = {"hill0": (.24, .34, .56, .82)}
DOOR = (.19, .2, .4, .7)
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]


class Drawn:
    """A picture whose foot is the middle of what it stands on: half as high as it's wide, seen from here."""
    foot = (1, 1)

    def __init__(self, name, px, at=None):
        self.name, self.px, self.at = name, px, at

    def draw(self):
        h, w = self.px.shape[:2]
        x, y = self.at or (.5, 1 - min(.45, w / h / 4))
        return Image.fromarray(self.px), (round(w * x), round(h * y))


def mouth(px, box):
    """The largest dark spot in that part of the picture, which is what one sees past the door."""
    h, w = px.shape[:2]
    l, t, r, b = (round(v * (w, h)[n % 2]) for n, v in enumerate(box))
    dark = np.zeros((h, w), bool)
    dark[t:b, l:r] = np.any([(px[t:b, l:r, :3] == c).all(-1) for c in INK], 0) & (px[t:b, l:r, 3] > 0)
    left, best = dark.copy(), []
    for y, x in zip(*np.nonzero(dark)):
        if not left[y, x]:
            continue
        left[y, x], todo, had = False, [(y, x)], []
        while todo:
            v, u = todo.pop()
            had.append((v, u))
            for a, c in ((v, u + 1), (v, u - 1), (v + 1, u), (v - 1, u)):
                if left[a, c]:
                    left[a, c] = False
                    todo.append((a, c))
        best = max(best, had, key=len)
    out = np.zeros((h, w), bool)
    out[tuple(np.array(best).T)] = True
    return out


# Where the middle of a place is in its picture, in parts of it: the ground within its walls, not the picture.
MIDDLE = {"bowl": (.504, .529), "park": (.4926, .623), "yard": (.497, .55), "town": (.488, .56), "hill": (.5, .62), "deck": (.5, .8), "plane": (.45, .66), "station": (.5, .68)}
for path in sorted(glob.glob(HERE + "/wasteart/*.png")):
    name = os.path.basename(path)[:-4]
    kind, px = name.rstrip("0123456789"), np.asarray(Image.open(path).convert("RGBA")).copy()
    if kind == "hill":
        spot = mouth(px, MOUTH.get(name, DOOR))
        ys, xs = np.nonzero(spot)
        far = (ys - ys.min()) / (ys.max() - ys.min()) * 4.1 + np.where((ys // 2 + xs // 2) % 2, .22, -.22) - .35
        for look, inks in MOUTHS.items():
            new = px.copy()
            new[ys, xs, :3] = np.array([rgb(c) for c in inks])[np.clip(far.astype(int), 0, 3)]
            keep(Drawn(f"ws-m-{name}-{look}", new, MIDDLE[kind]))
    elif kind == "shack":
        for look, inks in WINDOWS.items():
            new = px.copy()
            for was, to in zip(LAMP, inks):
                new[(px[..., :3] == was).all(-1) & (px[..., 3] > 0), :3] = rgb(to)
            keep(Drawn(f"ws-m-{name}-{look}", new))
    else:
        keep(Drawn(f"ws-m-{name}", px, MIDDLE.get(kind)))

# ---------- those who walk there, and the data center ----------

ALL_INKS = np.array([c for k, r in RAMPS.items() if k not in ("glow", "lamp", "fire") for c in r], float)
SHINES = [rgb("#" + c) for c in "ffd571 fff0b2 fffdec eba93b ffb52e ffd05c ffe9a6 d98a12 84cd33 c1f360 f0ffb8 4b9124 f8a63c ffd977 fff8d8 dc6a24".split()]


class Dirty:
    """A sprite of before in the map's own colours, without what shines."""

    def __init__(self, sprite):
        self.sprite, self.name, self.foot = sprite, sprite.name, sprite.foot

    def draw(self):
        im, at = self.sprite.draw()
        px = np.asarray(im.convert("RGBA")).copy()
        full, lit = px[..., 3] > 0, np.any([(px[..., :3] == c).all(-1) for c in SHINES], 0)
        c = px[..., :3].astype(float)
        grey = c.mean(-1, keepdims=True)
        dull = (grey + (c - grey) * .55) * .8
        near = np.stack([(((dull - i) * (.9, 1.2, .8)) ** 2).sum(-1) for i in ALL_INKS]).argmin(0)
        px[full & ~lit, :3] = ALL_INKS[near][full & ~lit]
        return Image.fromarray(px), at


for n, s in enumerate(ALL):
    if s.name.startswith(("ws-folk", "ws-go-folk", "ws-go-wanderer", "ws-go-dog", "wastepower")):
        ALL[n] = Dirty(s)
