"""What an archipelago's cities have instead of asphalt, lamp posts and cars: streets of coral stone and boardwalk, bamboo and paper lanterns,
thatched shelters, beach buggies, scooters and an open bus, and on the grass pools, hibiscus and a market. All of it starts out bright, as what's round
the buildings is darkened. Every name begins with isle."""
import numpy as np

from city import heading
from engine import LEFT, TOP, Sprite, noise
from isles import part, planks, straw
from tiles import both, keep


def box(s, x, y, z, w, d, h, ramp, lit=0, tex=None, line=False):
    return part(s, x, y, z, w, d, h, ramp, lit, tex, line)


# ---------- the streets ----------

def flags(x, y):
    """Flagstones of coral, laid in courses."""
    course = np.floor(x / 5)
    along = np.floor(y + course * 3)
    return -((np.floor(x) % 5 == 0) | (along % 7 == 0)).astype(int) + (noise(course, np.floor(along / 7), 31) > .7)


def floor(name, tex, ramp="coral", lit=0):
    keep(Sprite(name, outline=False).box(0, 0, -1, 16, 16, 1, ramp, tex, lit - 0, line=False))


floor("isleroad", lambda f, x, y, z: flags(x, y), lit=-1)
floor("isleroad-x", lambda f, x, y, z: np.where((y > 15) & (np.floor(x) % 8 < 4), 2, flags(x, y)), lit=-1)
floor("isleroad-y", lambda f, x, y, z: np.where((x > 15) & (np.floor(y) % 8 < 4), 2, flags(x, y)), lit=-1)
floor("islezebra-x", lambda f, x, y, z: np.where((np.floor(y) % 4 < 2) & (x > 4) & (x < 12), 2, flags(x, y)), lit=-1)
floor("islezebra-y", lambda f, x, y, z: np.where((np.floor(x) % 4 < 2) & (y > 4) & (y < 12), 2, flags(x, y)), lit=-1)
deck = lambda f, x, y, z: -1 * (np.floor(x) % 4 == 0) - (noise(np.floor(x / 4), np.floor(y / 7), 32) > .7)
floor("isleboards", lambda f, x, y, z: deck(f, x, y, z), "oak", 0)

bay = lambda f, x, y, z: np.where((x < 1) | (x > 31) | (y < 1) | (y > 13), 2, 0)
keep(Sprite("islebay-x", (2, 1), outline=False).box(0, 1, -1, 32, 14, 1, "sand", bay, 0, line=False))
keep(Sprite("islebay-y", (1, 2), outline=False).box(1, 0, -1, 14, 32, 1, "sand", lambda f, x, y, z: bay(f, y, x, z), 0, line=False))


# ---------- what stands along them ----------

s = Sprite("islelantern")  # a paper lantern on a bamboo post
box(s, 7.5, 7.5, 1, 1.2, 1.2, 16, "oak", 1), box(s, 7.5, 8, 16, 4, .8, .8, "oak", 0)
keep(s.tube(11, 8.4, 11.6, 1.8, 3.8, "amber", lit=2))

for state, z, ramp in (("red", 13, "red"), ("amber", 10.8, "amber"), ("green", 8.6, "leaf")):
    s = Sprite(f"islesignal-{state}")
    box(s, 7.5, 7.5, 0, 1, 1, 8, "oak", 1), box(s, 6.5, 6.5, 8, 3, 3, 7.4, "wood", -1, line=True)
    box(s, 6.8, 9.5, z, 2.4, .1, 2, ramp, 2), box(s, 9.5, 6.8, z, .1, 2.4, 2, ramp, 2)
    keep(s.tube(8, 8, 15.4, 2.8, 1.6, "sand", straw, 0))

s = Sprite("isleshelter-x", (2, 1))  # a bench under thatch
for x in (1, 24):
    for y in (.6, 4.4):
        box(s, x, y, 0, 1, 1, 12, "oak", 0)
box(s, 4, 1.4, 3, 16, 2.4, 1, "wood", 1)
for k in range(4):
    box(s, -1 + k, -.6 + k * .9, 12 + k * 1.2, 28 - 2 * k, 7.2 - k * 1.8, 1.2, "sand", -(k % 2), straw)
box(s, 29, 2, 0, 1, 1, 15, "oak", 1), box(s, 27.6, 2, 13, 3.8, 1, 4, "teal", 2)
keep(s), keep(s.turned("isleshelter-y"))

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

# What lies where a car park would: a square of coral stone with stalls under striped canvas.
s = Sprite("islemarket", (3, 3), outline=True)
box(s, 0, 0, 0, 66, 66, 1, "coral", -1, lambda f, x, y, z: flags(x, y))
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


# ---------- what drives ----------

def buggy(ramp, stripe):
    """Open all round, under a striped canvas."""
    def draw(s, away):
        box(s, 2, 4.8, 1.6, 12.5, 6.4, 2.2, ramp, 1, line=True)
        box(s, 4 if not away else 5, 5.4, 3.8, 2, 5.2, 2.2, "wood", 1)
        for x in (4, 12):
            s.ball(x, 11.2, 1.8, 1.8, "black", ry=.7)
        for x in (3, 11.6):
            for y in (5, 10.4):
                box(s, x, y, 3.8, .7, .7, 6, "paper", 0)
        for k in range(5):
            box(s, 2.4 + k * 2.1, 4.4, 9.8, 2.1, 7.2, 1, "paper" if k % 2 else stripe, 1)
        lamp = ("red", 3) if away else ("amber", 5)
        s.dot(14.7, 10, 3, *lamp).dot(14.7, 6, 3, *lamp)
        return s
    return draw


def scooter(ramp, shirt):
    def draw(s, away):
        flip = lambda x, w: 15 - x - w if away else x
        for x in (3.4, 12):
            s.ball(15 - x if away else x, 8, 1.6, 1.7, "black", ry=.8, lit=1, line=False)
        box(s, flip(2.6, 8), 7, 2.6, 8, 2, 2, ramp, 1), box(s, flip(10.6, 2), 6.8, 2.6, 2, 2.4, 6, ramp, 0)
        box(s, flip(5, 3), 6.8, 4.6, 3, 2.4, 4.4, shirt, 1), box(s, flip(10, .8), 5.8, 8.4, .8, 4.4, .8, "steel", 1)
        s.ball(15 - 6.5 if away else 6.5, 8, 10.6, 1.8, "skin1", line=False).ball(15 - 6.3 if away else 6.3, 8, 11.4, 1.8, "sand", lit=1, line=False)
        return s
    return draw


def openbus(s, away):
    s.foot = (2, 1)
    box(s, 0, 4, 1.6, 28, 8, 4.4, "teal", 1, line=True), box(s, .5, 11.9, 3, 27, .2, 1, "paper", 1)
    for x in (5, 22):
        s.ball(x, 11.8, 1.9, 1.9, "black", ry=.7)
    for x in np.arange(1, 28, 5):  # seats, and who's on them
        box(s, x, 5.4, 6, 3, 5.2, 1.4, "wood", 1)
        s.ball(x + 1.5, 9, 9.4, 1.4, "skin1" if x % 2 else "skin2", line=False)
        box(s, x + .6, 8.2, 7.4, 2, 2, 1.4, ("red", "paper", "amber", "pink", "sky", "tropic")[int(x) // 5 % 6], 1)
        box(s, x - .4, 11.2, 6, .8, .8, 7, "paper", 0), box(s, x - .4, 4, 6, .8, .8, 7, "paper", 0)
    box(s, -1, 3.4, 13, 30, 9.2, 1.4, "sand", 1, straw, line=True)
    lamp = ("red", 3) if away else ("amber", 5)
    return s.dot(28.2, 10.6, 3.2, *lamp).dot(28.2, 5, 3.2, *lamp)


for n, ramp, stripe in (("red", "red", "red"), ("white", "paper", "teal"), ("blue", "sky", "sky"), ("taxi", "amber", "amber")):
    heading(f"islebuggy-{n}", buggy(ramp, stripe))
heading("islescoot-red", scooter("red", "paper"))
heading("islescoot-teal", scooter("teal", "pink"))
heading("islebus", openbus)
