"""The server rack in a chat's room: six slots, one lit for each thing running, one red after a failure.

`rack-<lit>-<failed>-<blink>-r` stands against the right wall and -l against the left one.
"""
from tiles import Sprite, both

SLOTS = 6

for lit in range(SLOTS + 1):
    for failed in (0, 1):
        for blink in (0, 1):
            s = Sprite(f"rack-{lit}-{failed}-{blink}")
            for x in (2, 12):  # feet
                s.box(x, 2, 0, 2, 11, 2, "black", lit=-2)
            s.box(1, 1, 2, 14, 13, 40, "black", lit=1).box(1, 1, 42, 14, 13, 2, "steel", lit=0)
            s.box(2.5, 14, 4, 11, .3, 36, "floor", lit=-2, line=False)  # the dark behind the glass door
            for n in range(SLOTS):
                z = 34 - n * 5.6
                red = failed and n == min(lit, SLOTS - 1)
                on = n < lit and not red
                s.box(3, 14.3, z, 10, .3, 4, "steel", lit=0 if on or red else -2, line=False)
                if red:
                    s.box(4, 14.6, z + 1, 5, .2, 2, "red", lit=1 if blink else 0, line=False).dot(11.5, 15, z + 2, "red", 5)
                elif on:
                    bright = 5 if (n + blink) % 3 else 4
                    s.box(4, 14.6, z + 1, 4, .2, 2, "teal", lit=1, line=False).dot(11.5, 15, z + 2, "leaf", bright)
                else:
                    s.dot(11.5, 15, z + 2, "black", 4)
            if failed:  # a lamp on top, to be seen from across the room
                s.box(6, 6, 44, 4, 4, 3, "red", lit=2 if blink else 0)
            elif lit:
                s.box(6.5, 6.5, 44, 3, 3, 1.5, "leaf", lit=1)
            both(s)
