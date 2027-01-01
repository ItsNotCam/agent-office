"""The small houses of the islands. Instead of the meadow's, from the middle of a city out: whitewash and pastels, coral, turquoise, thatch and warm wood, as large on the ground as those.
What each is made of is said once more in web/biomes/archipelago/looks.js, for the view from a train. Windows that are lit at night are navy, and the
dark ones beside them nearly so: nothing else of a house may be navy."""
import numpy as np

from engine import LEFT, TOP, Sprite, noise
from tiles import ALL, keep


def part(s, x, y, z, w, d, h, ramp, lit=0, tex=None, line=False):
    return s.box(x, y, z, w, d, h, ramp, *([tex] if tex else []), lit=lit, line=line)


def left(s, x, y, z, w=3, h=4, on=True):
    """A window in a wall that faces down and left, at y."""
    part(s, x, y, z, w, .3, h, "navy" if on else "wall", -1)


def right(s, x, y, z, w=3, h=4, on=True):
    """The same in a wall that faces down and right, at x."""
    part(s, x, y, z, .3, w, h, "navy" if on else "wall", -1)


def hip(s, x, y, z, w, d, levels, ramp, h=1.6, inx=2, iny=2, lit=0, tex=None):
    """A roof in steps, each a little smaller. With `inx` or `iny` 0 it has gables there."""
    for k in range(levels):
        part(s, x + k * inx, y + k * iny, z + k * h, w - 2 * k * inx, d - 2 * k * iny, h, ramp, lit - (k % 2), tex)


straw = lambda f, x, y, z: -((noise(np.floor(x + y), np.floor(z / 2), 12) > .72).astype(int))
planks = lambda f, x, y, z: -1 * (np.floor(x if f == LEFT else y) % 3 == 0)


def house(name):
    return keep(Sprite(f"low-isle-{name}", (3, 3)))


# A row of three shops, with shutters upstairs and striped awnings over their windows.
s = house("shops")
for k, (x, tall, wall, trim, roof) in enumerate(((0, 16, "pink", "teal", "red"), (13.5, 20, "amber", "red", "teal"), (27, 14, "sky", "amber", "red"))):
    part(s, x, 8, 0, 13, 18, tall, wall, 0)
    hip(s, x - .5, 7.5, tall, 14, 19, 3, roof, 1.6, 1.8, 2.6)
    for z in ((11,) if tall < 19 else (11, 16)):
        left(s, x + 5, 26, z, on=(k + z) % 3 != 1)
        for u in (3.4, 8.2):
            part(s, x + u, 26, z, 1.4, .4, 4, trim, 0)
    left(s, x + 1.5, 26, 2, 6, 4, k != 2)
    part(s, x + 8.5, 26, 0, 3.5, .4, 6.5, "wood", -1)
    for i in range(5):  # the awning
        part(s, x + .5 + i * 2.4, 26, 8.4, 2.4, 4, 1, "paper" if i % 2 else trim, 0)
        part(s, x + .5 + i * 2.4, 29.4, 7.4, 2.4, .6, 1, "paper" if i % 2 else trim, -1)
for y, z, on in ((11, 4, True), (19, 4, False), (11, 10, False), (19, 10, True)):
    right(s, 40, y, z, on=on)
for x, ramp in ((3, "red"), (30, "leaf")):  # pots by the doors
    part(s, x, 33, 0, 3, 3, 3, "wood", 0).ball(x + 1.5, 34.5, 4.5, 2.2, ramp, lit=-1, line=False)

# Two houses with a veranda in front and a hipped roof of coral tiles.
s = house("veranda")
for x, y, wall, door in ((0, 0, "paper", "teal"), (21, 20, "sky", "red")):
    part(s, x, y, 0, 18, 15, 13, wall, 0)
    hip(s, x - 1.5, y - 1.5, 13, 21, 18, 5, "red", 1.6, 2, 1.8)
    for k, u in enumerate((2, 13)):
        left(s, x + u, y + 15, 5, on=k == 0)
    part(s, x + 7.5, y + 15, 2, 3.5, .4, 7, door, 0)
    for v, on in ((2, True), (9, False)):
        right(s, x + 18, y + v, 5, on=on)
    part(s, x, y + 15, 0, 18, 4.5, 2, "oak", -1)  # the deck
    for u in (.2, 5.3, 11.7, 16.8):
        part(s, x + u, y + 18, 2, 1, 1, 8.4, "paper", 1)
    for u in (.4, 12.4):
        part(s, x + u, y + 18.3, 4.6, 5.2, .4, .8, "paper", 0)
    part(s, x - .5, y + 15, 10.4, 19, 4.5, 1, "oak", 0)
part(s, 4, 30, 0, 4, 4, 3, "wood", 0).ball(6, 32, 5, 3, "leaf", lit=-1, line=False)

# Three bungalows of thatch on short stilts, and a canoe drawn up beside them.
s = house("bungalows")
for i, (x, y, wall) in enumerate(((1, 1, "oak"), (25, 2, "paper"), (2, 25, "oak"))):
    for u in (.3, 10.3):
        for v in (.3, 10.3):
            part(s, x + u, y + v, 0, 1.4, 1.4, 4, "wood", 0)
    part(s, x - .5, y - .5, 4, 13, 13, 1.4, "wood", 1)
    part(s, x + .8, y + .8, 5.4, 10.4, 10.4, 7, wall, -1 if wall == "oak" else 0, planks if wall == "oak" else None)
    left(s, x + 2, y + 11.2, 7, on=i != 1)
    part(s, x + 6.8, y + 11.2, 5.4, 3, .4, 5.6, "wood", -1)
    right(s, x + 11.2, y + 4, 7, on=i != 2)
    part(s, x + 7, y + 12.5, 1, 2.6, 1.8, 1, "wood", 1)  # steps
    part(s, x + 7, y + 14, 0, 2.6, 1.8, .8, "wood", 1)
    hip(s, x - 1.2, y - 1.2, 12.4, 14.4, 14.4, 5, "sand", 1.8, 1.5, 1.5, -1, straw)
for k, (y, d, ramp) in enumerate(((22, 3, "teal"), (25, 10, "teal"), (35, 3, "teal"))):
    part(s, 27 + (k != 1) * .8, y, 0, 4 - (k != 1) * 1.6, d, 2.6, ramp, 0)
part(s, 27.8, 27, 2.6, 2.4, 1, .6, "oak", 1), part(s, 27.8, 32, 2.6, 2.4, 1, .6, "oak", 1)

# A bar under a round roof of thatch, and a surf shack with boards leaning on it.
s = house("bar")
s.tube(14, 26, 0, 7.5, 7, "oak", planks, -1).tube(14, 26, 7, 8.6, 1.2, "wood", lit=1)
for dx, dy in ((-9, 0), (9, 0), (0, -9), (0, 9)):
    part(s, 14 + dx - .6, 26 + dy - .6, 0, 1.2, 1.2, 14, "wood", 0)
s.box(13, 25, 8, 2, 2, 6, "wood", line=False)
for k, r in enumerate((13, 10, 7, 4)):
    s.tube(14, 26, 14 + k * 2.2, r, 2.2, "sand", straw, -1 - (k % 2))
for x, y in ((26, 33), (22, 37)):
    part(s, x, y, 0, .8, .8, 3, "wood", 0).tube(x + .4, y + .4, 3, 1.8, 1, "red", lit=0)
part(s, 22, 2, 0, 17, 14, 12, "sky", 0)
hip(s, 20.5, .5, 12, 20, 17, 4, "teal", 1.6, 2.4, 2)
left(s, 25, 16, 5, on=True), part(s, 33, 16, 0, 4, .4, 8, "wood", -1)
right(s, 39, 4, 5, on=False), right(s, 39, 10, 5, on=True)
for x, ramp, stripe in ((23.5, "red", "paper"), (28, "amber", "teal")):
    part(s, x, 17, 0, 3, 1.2, 10, ramp, 1), part(s, x + .6, 17, 10, 1.8, 1.2, 1.6, ramp, 1), part(s, x + 1.2, 18.2, 1, .6, .2, 9.6, stripe, 0)

# A small white chapel with a blue roof, and its tower by the door.
s = house("chapel")
part(s, 8, 2, 0, 22, 30, 13, "paper", 0)
hip(s, 6.5, 1, 13, 25, 32, 6, "sky", 1.7, 2.1, 0, -1)
for y, on in ((6, True), (15, False), (24, True)):
    right(s, 30, y, 4, 3, 5, on)
left(s, 24, 32, 4, 3, 5, True)
part(s, 9, 29, 0, 11, 9, 21, "paper", 0)
left(s, 13, 38, 13, 3, 4, True), right(s, 20, 32, 13, 3, 4, False)
part(s, 12, 38, 0, 5, .4, 8, "wood", -1), part(s, 13, 38, 8, 3, .4, 1.4, "wood", -1)
hip(s, 8, 28, 21, 13, 11, 4, "sky", 1.6, 1.6, 1.35, -1)
part(s, 14, 33, 27.4, 1, 1, 5, "oak", 1), part(s, 12.6, 33, 30, 3.8, 1, 1, "oak", 1)
for x, y in ((33, 33), (3, 36)):
    part(s, x, y, 0, 3, 3, 2, "slab", 0).ball(x + 1.5, y + 1.5, 4, 2.6, "leaf", lit=-1, line=False)

# A boat shed, with a boat on its slipway.
s = house("boats")
part(s, 2, 1, 0, 22, 19, 12, "oak", -1, planks)
hip(s, .5, 0, 12, 25, 21, 6, "teal", 1.6, 2.1, 0)
part(s, 6, 20, 0, 14, .4, 9.5, "black", 0), part(s, 5, 20, 9.5, 16, .6, 1, "paper", 0)
for y, on in ((4, True), (13, False)):
    right(s, 24, y, 4, on=on)
for k in range(5):
    part(s, 6, 20 + k * 4, 0, 14, 4, 2.6 - k * .5, "slab", -1)
for x in (8, 17):
    part(s, x, 20.4, 2.6, .8, 14, .4, "wood", 1)
part(s, 10, 23, 2.6, 6, 14, 3, "paper", 1), part(s, 9.6, 23, 5.6, 6.8, 14, 1, "red", 0), part(s, 11, 37, 3, 4, 2.6, 3.6, "paper", 0)
part(s, 11.4, 25, 6.6, 3.2, 5, 3, "sky", 0), part(s, 11, 24.6, 9.6, 4, 5.8, .8, "red", 0)
for x, y, ramp in ((29, 6, "wood"), (34, 7, "wood"), (31, 11, "wood")):
    s.tube(x, y, 0, 2.6, 5, ramp, lit=1).tube(x, y, 5, 2.2, .6, "oak", lit=0)
part(s, 29, 22, 0, 8, 3.6, 1, "oak", 0), part(s, 28, 26, 0, 10, 5, 2.4, "amber", 0), part(s, 29, 27, 2.4, 8, 3, .6, "wood", -1)

# The fish market: a long roof of turquoise on posts, the stalls under it and the day's catch out in front.
s = house("market")
part(s, 1, 4, 0, 38, 24, 1, "slab", -1)
part(s, 2, 5, 1, 36, 8, 10, "paper", 0)
for y, on in ((6.5, True),):
    right(s, 38, y, 4, on=on)
for x in (2, 13.6, 25.2, 36.8):
    part(s, x, 26, 1, 1.4, 1.4, 11, "wood", 1)
for i, x in enumerate((4, 15.5, 27)):
    part(s, x, 19, 1, 9, 5, 4, "oak", 0, planks), part(s, x + .5, 19.5, 5, 8, 4, .6, "sky", 1)
    for k in range(3):
        part(s, x + 1.2 + k * 2.4, 20.4 + (k % 2), 5.6, 1.6, 2.4, .5, ("steel", "red", "steel")[(k + i) % 3], 1)
for k in range(5):  # the roof, striped along its length
    for i in range(8):
        part(s, i * 5, 3 + k * 2.6, 12 + k * 1.6, 5, 26 - k * 5.2, 1.6, "paper" if i % 2 else "teal", -(k % 2) - (i % 2))
for x, y, ramp in ((5, 32, "wood"), (12, 33, "oak"), (30, 32, "wood")):
    part(s, x, y, 0, 5, 4, 3, ramp, 0), part(s, x + .6, y + .6, 3, 3.8, 2.8, .6, "steel", 1)

# Four little cottages, each under a roof of its own.
s = house("cottages")
for i, (x, y, wall, roof) in enumerate(((0, 0, "amber", "red"), (23, 0, "pink", "teal"), (0, 22, "sky", "red"), (23, 22, "paper", "teal"))):
    part(s, x + 1, y + 1, 0, 14, 14, 9, wall, 0)
    hip(s, x, y, 9, 16, 16, 5, roof, 1.6, 1.6, 1.6)
    part(s, x + 9, y + 15, 0, 3, .4, 6, "wood", -1)
    left(s, x + 3, y + 15, 3, on=i != 1)
    right(s, x + 15, y + 6, 3, on=i != 2)


# The houses are a step duller than the offices. Their panes keep their ink, by which they light up at night.
for s in ALL:
    if s.name.startswith("low-isle-"):
        s.parts = [(k, g, ramp, tex, lit - (ramp != "navy"), faces, line) for k, g, ramp, tex, lit, faces, line in s.parts]
