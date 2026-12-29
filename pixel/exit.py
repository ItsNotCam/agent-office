"""The way out of a room: each wall's own door again, without the wall, shut and open. Import this after everything with a door."""
from tiles import ALL, Sprite, keep

LEAF = (7, 25, 42)  # where the door itself starts and ends along the wall, and how high it is

for s in [s for s in ALL if s.name.startswith("door") and s.name.endswith("-r") and s.foot == (2, 0)]:
    # The wall and the lights along it run the full two tiles. What's left is the frame, the door, its glass and its handle.
    parts = [p for p in s.parts if p[0] == "box" and p[1][0] >= 5]
    shut = Sprite(s.name.replace("door", "doorway"), (2, 0), outline=False)
    shut.parts = parts
    keep(shut)
    x0, x1, high = LEAF
    out = Sprite(s.name.replace("door", "doorway-open"), (2, 0), outline=False)
    out.parts = [parts[0]]
    out.box(x0, 0, 0, x1 - x0, 1.6, high, "navy", lit=-1, line=False)  # the city at night
    for x, w, h, ramp in ((x0, 5, 25, "black"), (x0 + 5, 4, 17, "plum"), (x0 + 9, 5, 31, "black"), (x0 + 14, 4, 21, "plum")):
        out.box(x, 0, 0, w, 1.8, h, ramp, lit=-1, line=False)
    for x, z in ((8, 20), (10, 16), (8, 12), (13, 13), (14, 9), (17, 27), (19, 23), (17, 18), (19, 13), (22, 17), (23, 11)):
        out.box(x, 1.8, z, 1.2, .1, 2, "amber", lit=0, line=False)
    out.box(x0, 0, 0, x1 - x0, 2, 5, "steel", lit=-1, line=False)  # the pavement outside
    ramp = parts[1][2]
    keep(out.box(x0 - .5, 1.4, 0, 1.6, 13, high, ramp, lit=0))     # the door, swung into the room
