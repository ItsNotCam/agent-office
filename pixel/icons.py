"""The small icons beside the computer's readings, 16 by 16, one after another in web/img/stats.webp."""
from PIL import Image, ImageDraw

NAMES = ["cpu", "gpu", "ram", "disk", "net", "cooling", "battery"]  # in the order office.css counts them
INK, DARK, PALE = "#1c1b25", "#4a4958", "#efe7d9"


def cpu(d):  # a chip with pins on every side
    for k in (4, 7, 10):
        for box in ((k, 0, k + 1, 15), (0, k, 15, k + 1)):
            d.rectangle(box, "#8d8a99")
    d.rectangle((2, 2, 13, 13), "#3f8f80")
    d.rectangle((3, 3, 12, 12), "#6fc0ae")
    d.rectangle((5, 5, 10, 10), INK)
    d.rectangle((6, 6, 7, 7), "#a8e3d5")


def gpu(d):  # a card with two fans, its bracket on the left and its connector below
    d.rectangle((0, 1, 1, 14), "#8d8a99")
    d.rectangle((2, 2, 15, 11), "#a77fbd")
    d.rectangle((2, 11, 15, 11), "#7d5894")
    d.rectangle((3, 12, 13, 13), "#eba349")
    for x in (4, 7, 10):
        d.rectangle((x, 12, x, 13), "#a5651f")
    for x in (3, 9):
        d.rectangle((x + 1, 4, x + 4, 9), INK)
        d.rectangle((x, 5, x + 5, 8), INK)
        for a, b in ((1, 5), (2, 6), (3, 7), (4, 8), (4, 5), (3, 6), (2, 7), (1, 8)):
            d.point((x + a, b), "#d9c2e6")


def ram(d):  # a memory stick
    d.rectangle((0, 3, 15, 10), "#3d6c9c")
    d.rectangle((0, 3, 15, 3), "#7fb0dc")
    for x in (1, 5, 9, 13):
        d.rectangle((x, 5, x + 1 + (x < 13), 8), INK)
    for x in range(1, 15, 2):
        if x != 7:
            d.rectangle((x, 11, x, 12), "#eba349")


def disk(d):  # a stack of platters
    for y, top in ((10, "#c97f2c"), (6, "#c97f2c"), (2, "#ffcf70")):
        d.rectangle((2, y, 13, y + 3), "#eba349")
        d.rectangle((3, y - 1, 12, y - 1), top)
        d.rectangle((3, y + 4, 12, y + 4), INK if y < 10 else "#a5651f")
    d.rectangle((3, 1, 12, 2), "#ffcf70")
    for y in (4, 8, 12):
        d.point((11, y), PALE)


def net(d):  # one arrow down, one up
    for x, up, colour in ((1, False, "#6fc0ae"), (9, True, "#eba349")):
        d.rectangle((x + 2, 2, x + 3, 13), colour)
        for k in range(3):
            y = 2 + k if up else 13 - k
            d.rectangle((x + 2 - k, y, x + 3 + k, y), colour)


def cooling(d):  # a fan
    d.rectangle((1, 0, 14, 15), DARK)
    d.rectangle((0, 1, 15, 14), DARK)
    d.rectangle((3, 1, 12, 14), INK)
    d.rectangle((1, 3, 14, 12), INK)
    for box in ((3, 3, 5, 4), (4, 4, 6, 6), (11, 3, 12, 5), (9, 4, 11, 6), (10, 11, 12, 12), (9, 9, 11, 11), (3, 10, 4, 12), (4, 9, 6, 11)):  # four blades
        d.rectangle(box, "#8fc7e0")
    d.rectangle((6, 6, 9, 9), PALE)


def battery(d):
    d.rectangle((0, 4, 13, 12), "#8d8a99")
    d.rectangle((14, 6, 15, 10), "#8d8a99")
    d.rectangle((1, 5, 12, 11), INK)
    for x in (2, 6):
        d.rectangle((x, 6, x + 2, 10), "#74a850")
        d.rectangle((x, 6, x + 2, 6), "#a9d582")


def strip():
    out = Image.new("RGBA", (16 * len(NAMES), 16))
    for i, name in enumerate(NAMES):
        one = Image.new("RGBA", (16, 16))
        globals()[name](ImageDraw.Draw(one))
        out.paste(one, (16 * i, 0))
    return out
