"""What the archipelago's cities have along their streets and on the grass: traffic lights of bamboo, pools, hibiscus and a market. Its lanterns, shelters and
what drives are in islecars.py. All of it starts out bright, as what's round
the buildings is darkened. Every name begins with isle."""
import numpy as np

import islecars
from engine import LEFT, TOP, Sprite, noise
from islehouse import part, planks, straw
from tiles import both, keep


def box(s, x, y, z, w, d, h, ramp, lit=0, tex=None, line=False):
    return part(s, x, y, z, w, d, h, ramp, lit, tex, line)


def floor(name, tex, ramp, lit=0):
    keep(Sprite(name, outline=False).box(0, 0, -1, 16, 16, 1, ramp, tex, lit, line=False))


# ---------- what stands along the streets ----------

for state, z, ramp in (("red", 13, "red"), ("amber", 10.8, "amber"), ("green", 8.6, "leaf")):
    s = Sprite(f"islesignal-{state}")
    box(s, 7.5, 7.5, 0, 1, 1, 8, "oak", 1), box(s, 6.5, 6.5, 8, 3, 3, 7.4, "wood", -1, line=True)
    box(s, 6.8, 9.5, z, 2.4, .1, 2, ramp, 2), box(s, 9.5, 6.8, z, .1, 2.4, 2, ramp, 2)
    keep(s.tube(8, 8, 15.4, 2.8, 1.6, "sand", straw, 0))

lounger = Sprite("islelounger-r")
box(lounger, 3, 5, 1.6, 10, 4.4, 1.2, "paper", 1, line=True), box(lounger, 3, 5, 2.8, 2.6, 4.4, 2.6, "teal", 1)
box(lounger, 4, 5.6, 0, 1, 1, 1.6, "wood"), box(lounger, 11, 5.6, 0, 1, 1, 1.6, "wood")
both(lounger)

flower = lambda name, ramp: keep(Sprite(name).ball(8, 8, 3.4, 3.8, "tropic", lit=0, rz=3.4).ball(6.4, 9.6, 5.4, 1.5, ramp, lit=1, line=False).ball(9.8, 8.6, 6, 1.4, ramp, lit=0, line=False).ball(8, 6.4, 6.4, 1.3, ramp, lit=1, line=False))
flower("islehibiscus", "red"), flower("islebougain", "pink")


ripple = lambda f, x, y, z: (noise(np.floor(x / 5), np.floor(y), 4) > .88).astype(int)
floor("islewater", ripple, "sky", -2)


# ---------- pools, a court and the market ----------

s = Sprite("islepool", (2, 2))  # a round pool with a pale rim, and a parasol beside it
s.tube(16, 16, 0, 14, 1.4, "paper", lit=1).tube(16, 16, 1.4, 12, .2, "sky", lambda f, x, y, z: (np.floor(x + y * 2) % 9 == 0) * 1, -1)
box(s, 27, 3, 0, .8, .8, 9, "paper", 0)
keep(s.tube(27.4, 3.4, 8, 5, 1.4, "red", lit=1).tube(27.4, 3.4, 9.4, 2.8, 1.2, "paper", lit=1))

s = Sprite("islecourt", (3, 3), outline=False)  # a court of sand, with its net
box(s, 0, 0, 0, 60, 40, 1, "sand", 0, lambda f, x, y, z: np.where((np.abs(x - 30) > 27) | (np.abs(y - 20) > 17), 0, np.where((np.abs(x - 30) > 26) | (np.abs(y - 20) > 16) | (np.abs(x - 30) < .6), 2, 1)))
for y in (3, 36):
    box(s, 29.4, y, 1, 1.2, 1.2, 9, "oak", 0)
keep(box(s, 29.8, 4, 6, .4, 32, 3, "paper", 0, lambda f, x, y, z: -2 * ((np.floor(y) % 3 == 0) | (np.floor(z) % 2 == 0))))

# What lies where a car park would: a square of pale stone with stalls under striped canvas.
s = Sprite("islemarket", (3, 3), outline=True)
box(s, 0, 0, 0, 66, 66, 1, "slab", -1)
for k, (x, y, ramp) in enumerate(((8, 8, "red"), (36, 6, "teal"), (6, 38, "amber"), (38, 40, "pink"), (24, 24, "sky"))):
    for dx in (0, 16):
        for dy in (0, 11):
            box(s, x + dx, y + dy, 1, 1, 1, 9, "wood", 0)
    box(s, x + 1, y + 6, 1, 15, 5, 4, "oak", 0, planks, line=True)
    for q in range(4):
        box(s, x + 2.4 + q * 3.4, y + 7, 5, 2.4, 3, 1.4, ("red", "amber", "tropic", "pink")[(q + k) % 4], 1)
    for q in range(5):
        box(s, x - 1 + q * 3.8, y - 1, 10, 3.8, 14, 1.2, "paper" if q % 2 else ramp, 1 if q % 2 else 0)
        box(s, x + q * 3.8, y + 1, 11.2, 3.8 if q < 4 else 2.8, 10, 1.2, "paper" if q % 2 else ramp, 1 if q % 2 else 0)
keep(s)

islecars.street("isle")
