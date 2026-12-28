"""Otters: who they are, and fixes for small faults in their sheets (coordinates are pixels in the sheet)."""
import numpy as np
from PIL import Image, ImageDraw

from masks import dilate, ellipse

MASCOTS = [
    dict(id="brook", name="Brook", species="otter", item="red bucket hat", key="green"),
    dict(id="pebble", name="Pebble", species="otter", item="blue scarf", key="green"),
    dict(id="kelp", name="Kelp", species="otter", item="green beanie", key="blue"),
    dict(id="skipper", name="Skipper", species="otter", item="white sailor cap", key="green"),
    dict(id="marina", name="Marina", species="otter", item="pink sunglasses", key="green"),
    dict(id="ripple", name="Ripple", species="otter", item="yellow rain hat", key="green"),
    dict(id="cove", name="Cove", species="otter", item="striped neckerchief", key="green"),
    dict(id="drift", name="Drift", species="otter", item="aviator goggles", key="green"),
]

SMOOTH = 4            # shapes are drawn this many times larger, then shrunk, so their edges are soft


# ---------- drawing ----------

def soft(px, draw):
    """Coverage from 0 to 1 of whatever draw(pen, scale) paints."""
    h, w = px.shape[:2]
    im = Image.new("L", (w * SMOOTH, h * SMOOTH))
    draw(ImageDraw.Draw(im))
    return np.asarray(im.resize((w, h), Image.BOX), float)[..., None] / 255


def area(px, points):
    return soft(px, lambda pen: pen.polygon([(x * SMOOTH, y * SMOOTH) for x, y in points], fill=255))


def line(px, points, width):
    r = width * SMOOTH / 2

    def draw(pen):
        big = [(x * SMOOTH, y * SMOOTH) for x, y in points]
        pen.line(big, fill=255, width=round(2 * r))
        for x, y in big:
            pen.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return soft(px, draw)


def paint(px, cover, colour):
    px[:] = px * (1 - cover) + np.asarray(colour, float) * cover


def curve(*points):
    """A smooth line through the points (Catmull-Rom)."""
    p = np.array([points[0], *points, points[-1]], float)
    t = np.linspace(0, 1, 9)[:-1, None]
    out = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
           for a, b, c, d in zip(p, p[1:], p[2:], p[3:])]
    return [tuple(q) for q in np.vstack([*out, p[-1:]])]


def darken_only(px, points, fur):
    """Paint fur over anything paler than fur inside the shape; the brown lines stay."""
    pale = px.sum(axis=2, keepdims=True) > sum(fur)
    paint(px, area(px, points) * pale, fur)


def lift(px, arm, low, high, up, lean, key, behind):
    """Raise a paw: move the arm above `high` up, and stretch the straight piece between `high` and `low`.

    `arm` is the outer edge of its outline, ending just below `low`. behind(px) draws what the old paw covered.
    """
    art = px.copy()
    cover = area(px, arm)
    old = np.maximum(cover, np.roll(cover, 2, axis=1))        # and the soft rim on its outer side
    paint(px[:low], np.minimum(1, 2 * old[:low]), (255, 255, 255))
    behind(px)
    h, w = px.shape[:2]
    y = np.arange(h, dtype=float)
    stretch = np.interp(y, [high - up, low], [high, low])
    src = np.where(y < high - up, y + up, stretch)
    shift = np.where(y < high - up, lean, np.interp(y, [high - up, low], [lean, 0]))
    layers = np.dstack([art, cover])

    yy, xx = np.meshgrid(np.clip(src, 0, h - 1.001), np.arange(w), indexing="ij")
    xx = np.clip(xx - shift[:, None], 0, w - 1.001)
    y0, x0 = yy.astype(int), xx.astype(int)
    fy, fx = (yy - y0)[..., None], (xx - x0)[..., None]
    moved = ((layers[y0, x0] * (1 - fx) + layers[y0, x0 + 1] * fx) * (1 - fy)
             + (layers[y0 + 1, x0] * (1 - fx) + layers[y0 + 1, x0 + 1] * fx) * fy)
    moved[low:] = 0
    cover = moved[..., 3:]
    others = [c for c in range(3) if c != key]
    near = dilate(cover[..., 0] > .5, 13) & (px[..., key] - px[..., others].max(axis=2) > 8)
    px[near] = 255
    px[:] = px * (1 - cover) + moved[..., :3] * cover


# ---------- fixes ----------

def fix_pebble(px):
    """typing: the front paws had toes on top like feet, so join them to the arms and put the toes below.
    thinking: a white chip in the ear."""
    fur, ink = (195, 193, 193), (99, 62, 38)
    paint(px, area(px, [(184, 422), (187, 415), (193, 408), (199, 403), (205, 403), (213, 408), (219, 413), (219, 428),
                        (190, 430)]), fur)
    paint(px, area(px, [(259, 415), (263, 408), (271, 404), (279, 403), (287, 408), (294, 414), (299, 424), (297, 430),
                        (259, 428)]), fur)
    for wrist in (curve((206, 404), (212, 407), (221, 411), (229, 419), (234, 430)),
                  curve((276, 404), (270, 406), (261, 411), (253, 419), (248, 430))):
        paint(px, line(px, wrist, 3.6), ink)
    for x, lean in ((197, -1), (211, 0), (269, 0), (283, 1)):
        paint(px, line(px, [(x + lean, 471), (x, 482)], 3.4), ink)
    darken_only(px, [(878, 239), (884, 228), (890, 231), (892, 242), (889, 249), (879, 250)], fur)


def fix_kelp(px):
    """typing: a pale smear on one arm. running: a pale tail tip. hand up: the paw only reached the hat brim."""
    fur, ink = (110, 65, 35), (71, 31, 7)
    paint(px, area(px, [(160, 372), (176, 363), (190, 365), (203, 372), (212, 382), (216, 392), (200, 392), (172, 385)]), fur)
    paint(px, line(px, curve((176, 363), (190, 365), (203, 372), (212, 382), (217, 392)), 4), ink)
    paint(px, area(px, [(1020, 756), (1021, 749), (1026, 747), (1033, 749), (1050, 759), (1070, 771), (1070, 784),
                        (1030, 784), (1024, 770)]), fur)
    paint(px, line(px, curve((1028.5, 781), (1024, 770), (1020, 756), (1021, 749.5), (1026, 747), (1033, 749),
                              (1041, 753), (1050, 759), (1060, 765), (1070, 771), (1080, 776.5)), 4), ink)

    arm = [(1385, 236), (1392, 205), (1394.5, 190), (1396, 172), (1398, 150), (1401, 139), (1405, 130), (1411, 123),
           (1418, 121), (1423, 119), (1428, 118), (1434, 119), (1437, 122), (1443, 121), (1450, 126), (1455, 135),
           (1456, 141), (1459, 148), (1460, 157), (1458, 167), (1456, 175), (1455, 190), (1453, 205), (1446, 236)]

    def ear(px):
        paint(px, area(px, [(1396, 139), (1410, 146), (1410, 200), (1390, 206), (1395, 180), (1398, 160)]), fur)
        paint(px, line(px, [(1391, 135), (1396, 137.5), (1400, 141), (1408, 148)], 4), ink)
    lift(px, arm, low=230, high=185, up=50, lean=8, key=2, behind=ear)


def fix_skipper(px):
    """Cap outline and some eyes were black, so make them brown like the rest.
    hand up: a stray mark under the paw pad, and the paw was lower than the cap."""
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    black = (np.clip((250 - r) / 222, 0, 1) * (1 - np.clip((b - r) / 87, 0, 1)) * (1 - np.clip((r - b - 5) / 30, 0, 1))
             * (g - np.maximum(r, b) < 25))
    px[:] = np.clip(px + black[..., None] * np.array([57, 7, -30]), 0, 255)

    fur, ink = (232, 181, 116), (85, 45, 8)
    paint(px, area(px, [(1400, 145.5), (1412, 145.5), (1409, 156), (1402, 156)]), fur)
    arm = [(1363, 231), (1367.5, 200), (1371, 180), (1375.5, 160), (1377, 150), (1374.5, 140), (1371.5, 130), (1369.5, 125),
           (1369, 110), (1373, 103), (1380, 99), (1384, 99), (1385, 92), (1390, 85), (1397, 82), (1403, 82), (1411, 87),
           (1418, 83), (1424, 83), (1431, 88), (1436, 96), (1437, 105), (1443, 106), (1448, 113), (1449, 121),
           (1446, 129), (1440, 136), (1437, 147), (1436, 160), (1434, 180), (1432, 200), (1426.5, 231)]

    def head(px):
        paint(px, area(px, [(1366, 116), (1390, 134), (1390, 200), (1366, 222), (1366, 150)]), fur)
        paint(px, line(px, [(1360, 112.7), (1365, 115.7), (1370, 119), (1379, 125), (1388, 132)], 4), ink)
    lift(px, arm, low=225, high=160, up=40, lean=7, key=1, behind=head)


def fix_marina(px):
    """cheering: white smears on both feet.
    hand up: whisker stubs behind the raised arm, and the paw was lower than the sunglasses."""
    fur, ink = (174, 111, 74), (98, 47, 12)
    darken_only(px, [(643, 891), (652, 888), (664, 896), (676, 910), (686, 926), (684, 938), (672, 936), (652, 918), (644, 906)], fur)
    darken_only(px, [(836, 889), (826, 889), (812, 900), (800, 914), (794, 930), (798, 938), (810, 937), (828, 914), (836, 900)], fur)

    paint(px, area(px, [(1443, 222), (1457, 222), (1457, 282), (1432.5, 282), (1435.5, 269), (1438, 257), (1440, 246),
                        (1441.5, 234)]), (255, 255, 255))
    paint(px, line(px, curve((1441, 220), (1439.4, 234), (1437.7, 246), (1435.6, 257), (1433, 269), (1429.8, 281)), 4.4), ink)
    arm = [(1388.3, 226), (1389, 200), (1388.5, 170), (1388, 160), (1383, 150), (1380, 140), (1377.2, 120), (1378.5, 115),
           (1383, 110), (1390, 106), (1393, 106), (1395, 100), (1399, 94), (1407, 89), (1411, 88), (1418, 91), (1420, 92),
           (1424, 90), (1430, 88), (1437, 90), (1443, 95), (1447, 100), (1449, 107), (1454, 110), (1460, 117), (1462, 123),
           (1461.5, 130), (1458, 140), (1454, 150), (1449, 160), (1448, 162), (1446.5, 180), (1444.5, 200), (1442, 226)]

    def head(px):
        paint(px, area(px, [(1376, 119), (1398, 143), (1398, 204), (1386, 204), (1380, 150)]), fur)
        paint(px, line(px, curve((1365, 107.5), (1371, 112.5), (1378, 119.5), (1386, 129), (1396, 143)), 4.4), ink)
    lift(px, arm, low=220, high=168, up=35, lean=0, key=1, behind=head)


def fix_ripple(px):
    """A stray spike on most ears. cheering: the nose was missing, so copy the one from typing.
    hand up: the nose was too pale. worried: one ear drooped like a dog's, so mirror the other one."""
    hat, ink = (255, 250, 48), (103, 58, 8)
    for spike, ear in (
        ([(127, 171), (135, 162), (147, 163), (144, 173), (139, 177), (133, 173)], [(121, 172.5), (129, 173.5), (135, 177), (139, 183)]),
        ([(380, 178), (379, 167), (390, 167), (391, 172), (385, 176)], [(377, 184), (380, 180), (386, 177), (395, 174.5)]),
        ([(646, 133), (655, 127), (665, 130), (663, 138), (653, 139)], [(640, 133), (647, 137), (652, 143)]),
        ([(1114, 188), (1121, 177), (1133, 177), (1131, 187), (1125, 191), (1120, 189)], [(1108, 189.5), (1116, 190), (1123, 193), (1128, 198)]),
        ([(352, 658), (353, 649), (364, 649), (367, 653), (360, 659)], [(354, 666), (357, 660), (364, 655), (373, 652.5)]),
        ([(601, 649), (607, 640), (618, 640), (617, 649), (612, 652)], [(594, 650), (603, 650.5), (612, 653), (618, 659)]),
        ([(838, 634), (837, 625), (848, 625), (854, 633), (845, 636)], [(840, 642), (844, 638), (850, 635.5), (859, 633.5)]),
        ([(1425, 637), (1426, 627), (1437, 628), (1446, 638), (1440, 640)], [(1436, 642), (1443, 639.5), (1450, 635.5)]),
    ):
        paint(px, area(px, spike), hat)
        paint(px, line(px, curve(*ear), 4), ink)
    px[630:740, 48:143] = px[630:740, 345:440][:, ::-1]
    dx, dy = 481, 438
    ys, xs = np.nonzero(ellipse(px.shape[:2], 254, 266, 17, 11.5))
    px[ys + dy, xs + dx] = px[ys, xs]
    nose = ellipse(px.shape[:2], 1249, 251, 16, 10)
    dark = np.clip((253 - px[nose][:, :1]) / 85, 0, 1)
    px[nose] = px[nose] * (1 - dark) + np.array(ink) * dark


def fix_cove(px):
    """hand up: blush on top of the raised arm. worried: ragged pink inside the ears.
    typing and hand up: a piece of the white border was missing."""
    fur, tan = (68, 63, 60), (178, 124, 76)
    paint(px, area(px, [(1394, 222), (1408, 222), (1408, 266), (1386, 266), (1391, 248), (1393, 236)]), fur)
    paint(px, line(px, curve((1395, 214), (1394, 230), (1391, 248), (1386, 264)), 2.6), tan)
    for flip in (lambda x: x, lambda x: 479 - x):
        paint(px, area(px, [(flip(x), y) for x, y in ((66, 663), (114, 637), (108, 660), (99, 672), (84, 677), (74, 672))]), fur)
        paint(px, line(px, curve(*[(flip(x), y) for x, y in ((112, 641), (107, 656), (97, 669), (80, 677))]), 2.2), (140, 88, 52))
    green = px[..., 1:2] - np.maximum(px[..., :1], px[..., 2:]) > 8
    paint(px, area(px, [(1318, 69), (1334, 71), (1355, 79), (1375, 92), (1392, 106), (1400, 130), (1370, 109), (1318, 86)]) * green,
          (255, 255, 255))
    paint(px, area(px, [(376, 374), (394, 361), (418, 345), (424, 360), (376, 392)]) * green, (255, 255, 255))


def fix_drift(px):
    """hand up: whisker stubs poking out behind the raised arm."""
    paint(px, area(px, [(1428.5, 222), (1438, 222), (1433, 278), (1416.5, 278), (1420, 268), (1422.5, 256), (1425, 244),
                        (1427, 232)]), (255, 255, 255))
    paint(px, line(px, curve((1427, 217), (1424.6, 231), (1422, 246), (1419.4, 259), (1416.8, 270), (1414.2, 279)), 4), (110, 62, 16))


RETOUCH = dict(pebble=fix_pebble, kelp=fix_kelp, skipper=fix_skipper, marina=fix_marina, ripple=fix_ripple,
               cove=fix_cove, drift=fix_drift)
