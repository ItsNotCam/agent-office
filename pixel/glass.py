"""The glass walls round the corner office of whoever leads a chat."""
import numpy as np
from PIL import Image

from engine import PAL, Sprite
from tiles import keep


class Glass(Sprite):
    """What's in the glass colours lets the room behind it through, and its glints a bit less."""

    def turned(self, name=None):
        s = super().turned(name)
        s.__class__ = Glass
        return s

    def draw(self):
        im, foot = super().draw()
        a = np.array(im)
        for step, colour in enumerate(PAL["glass"]):
            a[(a[..., :3] == colour).all(-1) & (a[..., 3] > 0), 3] = 150 if step > 3 else 62
        return Image.fromarray(a), foot


def glints(f, x, y, z):
    slant = (np.floor(x) + np.floor(z)) % 26
    return np.where((slant < 2) | (slant == 4), 2, 0)


# A pane stands on the line between two rows of tiles, so it takes no floor. A post goes beside the way in and on the corner.
for name, ramp, lit in (("steel", "steel", 0), ("oak", "oak", 0), ("black", "black", 1), ("neon", "pink", 0)):
    pane = Glass(f"glass-{name}", (1, 0), outline=False).box(0, -.5, 3, 16, 1, 27, "glass", glints, -1, line=False)
    pane.box(0, -1, 0, 16, 2, 3, ramp, lit=lit).box(0, -1, 30, 16, 2, 2, ramp, lit=lit + 1).box(0, -1, 3, 1.5, 2, 27, ramp, lit=lit, line=False)
    keep(pane)
    keep(pane.turned(f"glass-{name}-t"))
    keep(Sprite(f"glasspost-{name}", (0, 0), outline=False).box(-1, -1, 0, 2, 2, 32, ramp, lit=lit))
