"""What stands on the wasteland's map, as wastecut.py brought it down to our pixels. What a chat does shows in the windows of its shack, and in the mouth of a vault."""
import glob
import os

import numpy as np
from PIL import Image, ImageDraw

from tiles import keep
from wastecog import cog, collar
from wastecut import HERE, RAMPS

LAMP = [np.array(c) for c in RAMPS["lamp"]]
# How a window looks in each state, the darker of its two colours first. The bright ones shine at night, see looks.js.
WINDOWS = {"on": ("#eba93b", "#ffd571"), "calm": ("#5f4a36", "#eba93b"), "red": ("#7c2724", "#ff5442"), "off": ("#15111d", "#241f22")}
# In a vault's mouth it's dark at the top, and lighter towards the light on the floor.
MOUTHS = {"on": ("#5f4a36", "#b87a2c", "#eba93b", "#ffd571"), "calm": ("#241f22", "#38241c", "#5a2a1a", "#81402a"), "red": ("#381c14", "#7c2724", "#c23a30", "#ff5442"), "off": ("#15111d",) * 4}
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]


class Drawn:
    """A picture whose foot is the middle of what it stands on: half as high as it's wide, seen from here."""
    foot = (1, 1)

    def __init__(self, name, px, at=None, spot=None):
        self.name, self.px, self.at, self.spot = name, px, at, spot  # `at` in parts of the picture, or `spot` in dots

    def draw(self):
        h, w = self.px.shape[:2]
        if self.spot:
            return Image.fromarray(self.px), self.spot
        x, y = self.at or (.5, 1 - min(.45, w / h / 4))
        return Image.fromarray(self.px), (round(w * x), round(h * y))


# The lamps over a door, by what they say.
SAY = {"on": "#ffd571", "calm": "#84cd33", "red": "#ff5442", "off": "#241f22"}


def door(px, name, look):
    """The door of a hill, over what was in its mouth: a cog in a collar, rolled half aside when somebody's at work or waits, with the light of the vault behind it. The wall goes down to the right by half."""
    h, w = px.shape[:2]
    cx, cy, r = (78, 75, 24) if name == "hill0" else (.293 * w, .236 * w, .078 * w)
    y, x = np.mgrid[:h, :w] + .5
    a, b = (x - cx) * 1.08, -(y - cy - (x - cx) / 2)
    thick, aside = max(3, r * .22), r * .95 if look in ("on", "red") else 0
    edge, ring, paint = collar(a, b, r, thick)
    d = np.hypot(a, b)
    in_ = d < r + 1
    new = px.copy()
    new[(d < r + thick + 1.2) | (np.abs(a) < r + 1.2) & (b < 0) & (b > -r - thick), 3] = 255
    new[(d >= r + thick) & (d < r + thick + 1.2), :3] = rgb("#231f25")
    far = (r - b) / (2 * r) * 4.1 + np.where((np.floor(y / 2) + np.floor(x / 2)) % 2, .22, -.22) - .35
    new[in_, :3] = np.array([rgb(c) for c in MOUTHS[look]])[np.clip(far.astype(int), 0, 3)][in_]
    new[ring | edge, :3] = paint[ring | edge]
    is_, inks = cog(a + aside, b, r, aside / r)
    new[is_ & in_, :3] = inks[is_ & in_]
    if aside:                                                                   # the shadow of its edge in the light
        rim = in_ & ~is_ & cog(a + aside - 1.6, b, r, aside / r)[0]
        new[rim, :3] = rgb("#231f25")
    for side in (-1, 1):
        lamp = np.hypot(a - side * r * .62, b - (r + thick) * .92) < max(1.8, r * .1)
        rim = np.hypot(a - side * r * .62, b - (r + thick) * .92) < max(1.8, r * .1) + 1.1
        new[rim, :3], new[rim, 3], new[lamp, :3] = rgb("#231f25"), 255, rgb(SAY[look])
    return new


def drained(px, dish):
    """The crater with nothing but its pool, an old radio dish that sank into that, and a plain wing in its wall. The spots are for the largest picture, which the others are smaller ones of."""
    h, w = px.shape[:2]
    k, was, new = w / 589, px.copy(), px.copy()
    hole = Image.new("L", (w, h))
    ImageDraw.Draw(hole).polygon([(x * k, y * k) for x, y in ((208, 254), (228, 224), (298, 192), (299, 168), (326, 164), (352, 170), (356, 204), (366, 217), (346, 230), (320, 234), (264, 260), (218, 262))], fill=255)
    for y, x in zip(*np.nonzero(np.asarray(hole))):
        # Beyond the pool there's earth, as on the other side of the middle. In it, more of the pool.
        new[y, x] = was[y, round(2 * 290 * k) - x] if y < 200 * k and x > 290 * k else was[int((256 + (y * 5 + x // 9) % 14) * k), int((246 + (x / k + y // 3 * 11) % 100) * k)]
    y, x = np.mgrid[:h, :w]
    mark = np.hypot((x / k - 517) / 14, (y / k - 239) / 16) < 1
    spots = np.sin(np.floor(x / 3) * 127.1 + np.floor(y / 2) * 311.7) * 43758.5 % 1
    for c, least in (("#b3a990", 0), ("#d8d2bf", .45), ("#7c4a2e", .9)):  # white paint, dirt and rust
        new[mark & (spots >= least), :3] = rgb(c)
    im, d = Image.fromarray(new), Image.open(f"{HERE}/wasteart/{dish}.png").convert("RGBA")
    left, foot = round(292 * k - d.width * .62), round(246 * k)
    im.alpha_composite(d, (left, foot - d.height))
    out = np.asarray(im).copy()
    ring = np.hypot((x - (left + d.width * .62)) / (24 * k), (y - foot) / (8 * k))  # where it stands in it
    out[(ring < 1) & (y > foot - 2 * k), :3] = rgb("#3f6a24")  # dull, or it would glow as a ring at night
    return out


# Where the middle of a place is in its picture, in parts of it: the ground within its walls, not the picture.
MIDDLE = {"bowl": (.504, .529), "park": (.4926, .623), "yard": (.497, .55), "town": (.488, .56), "hill": (.5, .62), "deck": (.5, .8), "plane": (.45, .66)}
for path in sorted(glob.glob(HERE + "/wasteart/*.png")):
    name = os.path.basename(path)[:-4]
    kind, px = name.rstrip("0123456789"), np.asarray(Image.open(path).convert("RGBA")).copy()
    if kind == "sunk":
        continue
    if kind == "bowl":
        px = drained(px, "sunk" + name[-1])
    if kind == "hill":
        # The boulders once, with the door shut, and over that what differs from state to state: its door.
        looks = {look: door(px, name, look) for look in MOUTHS}
        shut, (x, y) = looks["off"], MIDDLE[kind]
        on = np.any([(new != shut).any(-1) for new in looks.values()], 0)
        ys, xs = np.nonzero(on)
        part, foot = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1], (round(shut.shape[1] * x) - int(xs.min()), round(shut.shape[0] * y) - int(ys.min()))
        keep(Drawn(f"ws-m-mound{name[4:]}", shut, MIDDLE[kind]))
        for look, new in looks.items():
            keep(Drawn(f"ws-m-{name}-{look}", np.where(on[..., None], new, 0)[part].astype(np.uint8), spot=foot))
    elif kind == "shack":
        for look, inks in WINDOWS.items():
            new = px.copy()
            for was, to in zip(LAMP, inks):
                new[(px[..., :3] == was).all(-1) & (px[..., 3] > 0), :3] = rgb(to)
            keep(Drawn(f"ws-m-{name}-{look}", new))
    else:
        keep(Drawn(f"ws-m-{name}", px, MIDDLE.get(kind)))
