"""The stepped ring that the header's CPU, GPU and RAM rings show through: 21 by 21, white where they are seen."""
from PIL import Image


def mask():
    im = Image.new("RGBA", (21, 21))
    for y in range(21):
        for x in range(21):
            far = ((x - 10) ** 2 + (y - 10) ** 2) ** .5
            if far < 6.6 or 7.4 < far < 10.5:  # the middle, and the ring around it
                im.putpixel((x, y), (255, 255, 255, 255))
    return im
