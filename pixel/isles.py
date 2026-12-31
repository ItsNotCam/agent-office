"""What grows on the islands of an archipelago: palms, drawn line by line, as a frond is too thin to be a solid."""
import math

from PIL import Image

from engine import INK, PAL
from tiles import keep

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
