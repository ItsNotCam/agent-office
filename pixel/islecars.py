"""What drives in the streets of an archipelago's towns and stands along them: beach buggies, scooters and an open bus, lanterns of paper on bamboo, and shelters under thatch. Both archipelagos have them, each under its own names."""
import numpy as np

from city import heading
from engine import Sprite, noise
from tiles import keep


def box(s, x, y, z, w, d, h, ramp, lit=0, tex=None, line=False):
    return s.box(x, y, z, w, d, h, ramp, *([tex] if tex else []), lit=lit, line=line)


straw = lambda f, x, y, z: -((noise(np.floor(x + y), np.floor(z / 2), 12) > .72).astype(int))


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


def street(first):
    """All of it, with names that begin with `first`."""
    s = Sprite(f"{first}lantern")  # a paper lantern on a bamboo post
    box(s, 7.5, 7.5, 1, 1.2, 1.2, 16, "oak", 1), box(s, 7.5, 8, 16, 4, .8, .8, "oak", 0)
    keep(s.tube(11, 8.4, 11.6, 1.8, 3.8, "amber", lit=2))

    s = Sprite(f"{first}shelter-x", (2, 1))  # a bench under thatch
    for x in (1, 24):
        for y in (.6, 4.4):
            box(s, x, y, 0, 1, 1, 12, "oak", 0)
    box(s, 4, 1.4, 3, 16, 2.4, 1, "wood", 1)
    for k in range(4):
        box(s, -1 + k, -.6 + k * .9, 12 + k * 1.2, 28 - 2 * k, 7.2 - k * 1.8, 1.2, "sand", -(k % 2), straw)
    box(s, 29, 2, 0, 1, 1, 15, "oak", 1), box(s, 27.6, 2, 13, 3.8, 1, 4, "teal", 2)
    keep(s), keep(s.turned(f"{first}shelter-y"))

    for n, ramp, stripe in (("red", "red", "red"), ("white", "paper", "teal"), ("blue", "sky", "sky"), ("taxi", "amber", "amber")):
        heading(f"{first}buggy-{n}", buggy(ramp, stripe))
    heading(f"{first}scoot-red", scooter("red", "paper"))
    heading(f"{first}scoot-teal", scooter("teal", "pink"))
    heading(f"{first}bus", openbus)
