"""The way back to the city, as a button in the game's own style: at rest, pointed at and pressed, one below the other."""
from PIL import Image, ImageDraw

from engine import INK, PAL

W, H = 107, 22
FONT = {  # 5 by 7
    "B": "####. #...# #...# ####. #...# #...# ####.", "A": ".###. #...# #...# ##### #...# #...# #...#", "C": ".###. #...# #.... #.... #.... #...# .###.",
    "K": "#...# #..#. #.#.. ##... #.#.. #..#. #...#", "T": "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..", "O": ".###. #...# #...# #...# #...# #...# .###.",
    "I": "### .#. .#. .#. .#. .#. ###", "Y": "#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..", " ": "... ... ... ... ... ... ..."}
ARROW = "...#.... ..##.... .####### ######## .####### ..##.... ...#....".split()


def sheet():
    im = Image.new("RGBA", (W, H * 3))
    d = ImageDraw.Draw(im)
    for k, (face, down) in enumerate(((2, 0), (3, 0), (1, 2))):
        steel, y, tall = PAL["steel"], k * H + down, 19  # the front below it is 3 high, and gone when it's pressed

        def slab(top, bottom, colour, inset=0):
            """A box with its corner pixels missing."""
            d.rectangle((inset + 1, top, W - 2 - inset, bottom), fill=colour)
            d.rectangle((inset, top + 1, W - 1 - inset, bottom - 1), fill=colour)
        slab(y, k * H + H - 1, INK)
        slab(y + 1, k * H + H - 2, steel[0], 1)
        slab(y + 1, y + tall - 2, steel[face], 1)
        d.line((2, y + 1, W - 3, y + 1), fill=steel[face + 1])
        d.line((1, y + 2, 1, y + tall - 3), fill=steel[face + 1])
        # The well on the left, with the city at night in it
        d.rectangle((4, y + 3, 19, y + 15), fill=INK)
        d.rectangle((5, y + 4, 18, y + 14), fill=PAL["navy"][2 if face < 3 else 3])
        for x, w, h, ramp in ((5, 3, 5, "black"), (8, 3, 8, "plum"), (11, 4, 4, "black"), (15, 4, 7, "plum")):
            d.rectangle((x, y + 15 - h, x + w - 1, y + 14), fill=PAL[ramp][1])
        for x, v in ((6, 11), (9, 8), (9, 12), (12, 12), (16, 9), (17, 12)):
            d.point((x, y + v), fill=PAL["amber"][4])
        x = 23

        def draw(rows, ramp, step):
            for v, row in enumerate(rows):
                for u, on in enumerate(row):
                    if on == "#":
                        d.point((x + u, y + 7 + v), fill=INK)
            for v, row in enumerate(rows):
                for u, on in enumerate(row):
                    if on == "#":
                        d.point((x + u, y + 6 + v), fill=PAL[ramp][step])
        draw(ARROW, "amber", 3 + (face == 3))
        x += 11
        for c in "BACK TO CITY":
            rows = FONT[c].split()
            draw(rows, "paper", 5)
            x += len(rows[0]) + 1
    return im
