"""What the towers of a biome with cut art are drawn with, storey by storey: the biome's own pieces on their roofs, blocks that are turned, and walls out of a drawn sheet with light in some of their windows."""
import numpy as np
from PIL import Image

from wastecut import RAMPS
from wastedots import LIT, PANES, Dots, dice, ink, rgb

TURN = .55                                                                      # how far those are turned that don't stand as the streets do
HOLE = [np.array(c) for c in RAMPS["ink"]]
GLOWS = {rgb(c) for pair in PANES.values() for c in pair}
shade = lambda skin: lambda a, z: (lambda c: tuple(int(v * .74) for v in c) if c and c not in GLOWS else c)(skin(a, z))  # the right wall is out of the sun


class Town(Dots):
    where = None  # the folder with the biome's pieces

    def art(self, name, x, y, z, flip=False):
        """One of the map's own pieces, with its foot there."""
        def paint():
            im = Image.open(f"{self.where}/{name}.png").convert("RGBA")
            px = np.asarray(im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im)
            hgt, wid = px.shape[:2]
            l, t = round(x - y - wid / 2), round((x + y) / 2 - z - hgt * (1 - min(.45, wid / hgt / 4)))
            for j, i in zip(*np.nonzero(px[..., 3])):
                self.plot(l + i, t + j, tuple(int(v) for v in px[j, i, :3]))
        self.todo.append(paint)
        return self

    def slant(self, wide, z, high, front, side, top, mirror=False):
        """A block in the middle of its plot that's turned, so that you see its front nearly straight on and little of its side, or the same in a mirror. What's drawn on them is as for a box."""
        c, n = np.cos(TURN), np.sin(TURN)
        # Along its front and along its side, as [to the right, down] on the page.
        (ax, ay), (bx, by) = ((c + n) * wide, (c - n) * wide / 2), ((n - c) * wide, (c + n) * wide / 2)
        def paint():
            put = lambda i, j, ink: self.plot(-1 - i if mirror else i, j, ink)
            lx, ly = -ax / 2 + bx / 2, 24 - ay / 2 + by / 2                      # the corner at the left of its front, on the ground
            if top:
                for j in range(int(24 - ay - by) - 2, int(24 + ay + by) + 2):
                    for i in range(int(lx) - 2, int(-lx) + 3):
                        u, v = i + .5 - lx, j + .5 - ly
                        d = ax * by - ay * bx
                        p, q = (u * by - v * bx) / d, (ax * v - ay * u) / d
                        if 0 <= p < 1 and -1 <= q < 0:
                            ink_ = top(p * 42, (q + 1) * 42)
                            if ink_:
                                put(i, round(j - z - high), ink_)
            f, w = round(ax), round(-bx)
            for i in range(f + w):
                on = i < f
                skin = front if on else side
                foot_ = ly + (i + .5) / f * ay if on else ly + ay - (i - f + .5) / w * by
                a = i * 42 // f if on else 14 + (i - f) * 14 // w                # of its side there's room for one window
                for k in range(high):
                    ink_ = skin(a, k)
                    if ink_:
                        put(round(lx) + i, round(foot_ - z - k) - 1, ink_)
        self.todo.append(paint)
        return self


def wall(walls, storey, look, seed, flip=False):
    """A storey of a drawn wall, of 42 by 77 dots. What's black in it is glass, or was, and there are three windows side by side: light goes into some of them."""
    part = walls[storey * 11:storey * 11 + 11]
    part = part[:, ::-1] if flip else part
    black = (part == HOLE[0]).all(-1) | (part == HOLE[1]).all(-1)
    many = black.sum(1)
    rows = [z for z in range(11) if many[z] >= 9]
    lit = [dice(seed, n, "lit") < LIT[look] for n in range(3)]
    if LIT[look] and not any(lit):
        lit[int(dice(seed, "one") * 3)] = True
    bright, dim = [rgb(c) for c in PANES[look if look in PANES else "on"]]
    def skin(a, z):
        a, y = min(41, max(0, int(a))), 10 - int(z)
        if black[y, a] and y in rows:
            n = a // 14
            here = np.nonzero(black[rows[0]:rows[-1] + 1, n * 14:n * 14 + 14].any(0))[0]
            if lit[n]:
                return ink("ink", 1) if a % 14 == here[len(here) // 2] else dim if y > rows[len(rows) // 2] else bright
        return tuple(int(v) for v in part[y, a])
    return skin
