"""What grows on the islands of an archipelago: palms, drawn line by line, as a frond is too thin to be a solid. And the ground of a city on one, its beach
and the bridge that leads there."""
import numpy as np
from PIL import Image

from engine import INK, LEFT, PAL, TOP, Sprite, colours, noise
from tiles import keep

# The colours of its own that the archipelago has, see colours() in engine.py: palms, the pale stone of the quays, and the green of an island.
colours(
    palm="#1b3a28 #1f4a31 #2a5e35 #3a743a #538a40 #74a14b",
    slab="#4d463f #6a6157 #857a6c #a09382 #b9ac98 #d4c9b4",
    tropic="#3c6145 #517e54 #689861 #84b16f #a4c981 #cae19f",
)

W, H, X, Y = 30, 34, 15, 30  # room to draw in, and where the foot of the trunk is


class Palm:
    """`lean` is how far its crown is to the side of its foot, `tall` how high that is, and `fronds` are (how far out, how far up it bends, how far down it ends)."""
    foot = (1, 1)

    def __init__(self, name, lean, tall, fronds, nuts=True):
        self.name, self.lean, self.tall, self.fronds, self.nuts = name, lean, tall, fronds, nuts

    def draw(self):
        im, wood, leaf = Image.new("RGBA", (W, H)), PAL["oak"], PAL["leaf"]

        def put(x, y, ink):
            if 0 <= x < W and 0 <= y < H:
                im.putpixel((x, y), (*ink, 255))
        for n in range(self.tall + 1):  # the trunk bends most near its foot
            x = X + round(self.lean * (1 - (1 - n / self.tall) ** 1.8))
            put(x, Y - n, wood[4 if n % 3 else 2]), put(x + 1, Y - n, wood[2 if n % 3 else 1])
            if n < 2:
                put(x - 1, Y - n, wood[3])
        cx, cy = X + self.lean, Y - self.tall
        for k, (out, up, down) in enumerate(self.fronds):  # those at the back come first, and are darker
            back, steps = k < 2, abs(out) * 3
            for s in range(steps + 1):
                t = s / steps
                x, y = cx + round(out * t), cy - round(4 * up * t * (1 - t) - down * t * t)
                put(x, y + 1, leaf[1 if back or t > .8 else 2])
                if .25 < t < .9 and s % 3 == 0:
                    put(x, y + 2, leaf[1])
                put(x, y, leaf[2 if back else 4 if out < 0 and t < .75 else 3])
        put(cx, cy, leaf[4]), put(cx, cy + 1, leaf[1])
        if self.nuts:
            put(cx - 1, cy + 2, PAL["wood"][3]), put(cx + 1, cy + 2, PAL["wood"][2])
        full = {(x, y) for x in range(W) for y in range(H) if im.getpixel((x, y))[3]}
        ink = tuple(int(INK[i:i + 2], 16) for i in (1, 3, 5))
        for x, y in {(x + a, y + b) for x, y in full for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0))} - full:
            put(x, y, ink)
        l, t, r, b = im.getbbox()
        return im.crop((l, t, r, b)), (X - l, Y - t - 8)  # like a sprite in the middle of its tile, which is 8 lower than its corner


keep(Palm("palm-0", 3, 14, [(5, 3, 1), (-5, 3, 1), (9, 2, 5), (-8, 3, 4), (6, 1, 7), (-5, 1, 7), (1, 3, 5)]))
keep(Palm("palm-1", -4, 12, [(-5, 3, 0), (5, 3, 2), (-9, 2, 5), (8, 2, 4), (-6, 1, 7), (5, 1, 6), (-1, 2, 5)]))
keep(Palm("palm-2", 1, 9, [(4, 3, 1), (-4, 3, 0), (7, 2, 4), (-7, 2, 4), (4, 1, 5), (-4, 1, 5)], nuts=False))


# ---------- a city on an island ----------

# All that's round the buildings is darkened in a city, so these start out bright.
speck = lambda f, x, y, z: (noise(np.floor(x), np.floor(y), 6) > .64).astype(int)
keep(Sprite("sand", outline=False).box(0, 0, -1, 16, 16, 1, "sand", speck, 0, line=False))
keep(Sprite("lawn", outline=False).box(0, 0, -1, 16, 16, 2, "tropic", lambda f, x, y, z: -((noise(np.floor(x / 3), np.floor(y / 3), 5) > .86).astype(int)), -1, line=False))
# Under the offices: one pale tone, so that they're what one sees.
keep(Sprite("cobble", outline=False).box(0, 0, -1, 16, 16, 2, "slab", lambda f, x, y, z: -((noise(np.floor(x), np.floor(y), 2) > .93).astype(int)), 0, line=False))

# A bridge for the two lanes of a street along x, a tile at a time: its wall in front with an arch in it, and the wall at the back.
arch = lambda f, x, y, z: np.where((f == LEFT) & (np.hypot(x - 8, (z + 11) * .8) < 6.4), -9, np.where((f == LEFT) & (np.abs(np.hypot(x - 8, (z + 11) * .8) - 7) < .6), 1, -(noise(np.floor(x / 4), np.floor(z / 3), 8) > .8).astype(int)))
keep(Sprite("span-front", outline=False).box(0, 14.4, -11, 16, 2, 13.4, "slab", arch, 0, line=False).box(0, 14, 2.4, 16, 2.8, 1, "slab", lit=1, line=False))
keep(Sprite("span-back", outline=False).box(0, -1.4, -1, 16, 1.6, 3.4, "slab", lit=-1, line=False).box(0, -1.8, 2.4, 16, 2.4, 1, "slab", lit=1, line=False))

for name, ramp in (("red", "red"), ("sea", "teal")):
    stripes = lambda f, x, y, z: np.where(np.floor((x if f == LEFT else y) / 2) % 2 == 0, 0, -9)
    # A parasol with a towel under it, and a hut to change in.
    top = lambda f, x, y, z: np.where(np.floor((np.arctan2(y - 8, x - 7) + np.pi) / np.pi * 4) % 2 == 0, 0, 1)
    keep(Sprite(f"parasol-{name}").box(8, 9, 0, 4, 8, .4, "teal" if name == "red" else "amber", lit=1, line=False).box(6.6, 7.6, 0, .9, .9, 10, "paper", lit=0)
         .tube(7, 8, 9, 6, 1.2, ramp, top, lit=0).tube(7, 8, 10.2, 4.4, 1.2, ramp, top, lit=1).tube(7, 8, 11.4, 2.2, 1.2, ramp, top, lit=1).box(6.6, 7.6, 12.6, .9, .9, 1.4, "paper", lit=1))
    hut = Sprite(f"hut-{name}").box(3, 3, 0, 10, 10, 9, "paper", lit=0, faces={LEFT: ("paper", lambda f, x, y, z: np.where(np.floor(x) % 4 < 2, 0, -1), 0)})
    for k in range(5):
        hut.box(2.4 + k * 1.1, 2.2, 9 + k * 1.3, 11.2 - 2.2 * k, 11.4, 1.3, ramp, lit=0 if k % 2 else -1, line=False)
    keep(hut.box(6, 13, 0, 4, .4, 7, ramp, lit=0, line=False).box(3, 13, 7.6, 10, .3, 1.2, ramp, lit=1, line=False))
