"""Red pandas: who they are, and fixes for small faults in their sheets (coordinates are pixels in the sheet)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from masks import components, dilate, ellipse, erode, fill, paint_runs

MASCOTS = [
    dict(id="maple", name="Maple", species="red panda", item="leaf clip", key="blue", mirror=["running"]),
    dict(id="chai", name="Chai", species="red panda", item="cream earmuffs", key="green"),
    dict(id="ember", name="Ember", species="red panda", item="headset", key="green"),
    dict(id="sorrel", name="Sorrel", species="red panda", item="straw hat", key="green"),
    dict(id="rooibos", name="Rooibos", species="red panda", item="gold monocle", key="green"),
    dict(id="saffron", name="Saffron", species="red panda", item="purple turtleneck", key="green"),
    dict(id="paprika", name="Paprika", species="red panda", item="blue baseball cap", key="green"),
    dict(id="clove", name="Clove", species="red panda", item="bowler hat", key="green"),
]


# ---------- small tools ----------

def light(px):
    return px @ np.array([.299, .587, .114])


def tone(px, x0, y0, x1, y1):
    """The flat colour of a patch."""
    return np.median(px[y0:y1, x0:x1].reshape(-1, 3), axis=0)


def brush(px, points, colour, width=0):
    """Smooth-edged filled polygon, or a line if it has a width."""
    pts = np.array(points, float)
    x0, y0 = np.floor(pts.min(0)).astype(int) - width - 2
    x1, y1 = np.ceil(pts.max(0)).astype(int) + width + 2
    im = Image.new("L", ((x1 - x0) * 4, (y1 - y0) * 4))
    draw = ImageDraw.Draw(im)
    dots = [(float(x - x0) * 4, float(y - y0) * 4) for x, y in pts]
    if width:
        draw.line(dots, 255, width * 4, joint="curve")
        for x, y in dots:
            draw.ellipse([x - width * 2, y - width * 2, x + width * 2, y + width * 2], fill=255)
    else:
        draw.polygon(dots, fill=255)
    a = np.asarray(im.resize((x1 - x0, y1 - y0), Image.BOX), float)[..., None] / 255
    px[y0:y1, x0:x1] = px[y0:y1, x0:x1] * (1 - a) + np.array(colour, float) * a


def border(px, x0, y0, x1, y1, r=13):
    """Draw the white sticker border again wherever a figure was cut back or extended over the green."""
    view = px[y0:y1, x0:x1]
    spill = view[..., 1] - np.maximum(view[..., 0], view[..., 2])
    fill(view, (spill > 8) & dilate((spill < 8) & (view.min(-1) < 200), r), 255)


def mend_outline(px, line, width=4):
    """Close gaps in the outer outline: ink the edge of the white border, only where no dark line is near."""
    spill = px[..., 1] - np.maximum(px[..., 0], px[..., 2])
    outside = (spill > 8) | (px.min(-1) > 215)
    outside = dilate(paint_runs(outside.shape, components(erode(outside, 4))[0]), 4)
    edge = dilate(outside, width) & ~outside
    gap = edge & ~dilate(light(px) < 115, 2)
    gap = Image.fromarray((dilate(gap, 3) & edge).astype(np.uint8) * 255)
    a = np.asarray(gap.filter(ImageFilter.GaussianBlur(.7)), float)[..., None] / 255
    px[:] = np.minimum(px, px * (1 - a) + np.array(line, float) * a)


def pads(px, colour, *ovals):
    t = np.linspace(0, 2 * np.pi, 24)
    for x, y, rx, ry in ovals:
        brush(px, np.c_[x + rx * np.cos(t), y + ry * np.sin(t)], colour)


def dark_paw(px, points, brown):
    """Turn a pale paw as dark as its arm. The pink pads and the outline stay."""
    line = np.array([72, 38, 18.])
    x0, y0 = np.min(points, 0)
    x1, y1 = np.max(points, 0) + 1
    im = Image.new("L", (int(x1 - x0), int(y1 - y0)))
    ImageDraw.Draw(im).polygon([(x - x0, y - y0) for x, y in points], fill=255)
    view = px[y0:y1, x0:x1]
    r, g, b = view[..., 0], view[..., 1], view[..., 2]
    pink = np.clip((r - g - 30) / 45, 0, 1) * np.clip(1.5 - (g - b) / 30, 0, 1) * np.clip((r - 180) / 40, 0, 1)
    t = np.clip((light(view) - light(line)) / (light(brown) - light(line)), 0, 1)[..., None]
    new = view * pink[..., None] + (line * (1 - t) + brown * t) * (1 - pink[..., None])
    inside = np.asarray(im) > 0
    view[inside] = new[inside]


# ---------- one function per mascot ----------

def fix_chai(px):
    """hand up: the paw was paler than the arm. thinking: smudged fingers. Stray brown marks in the earmuffs."""
    dark_paw(px, [(1338, 82), (1341, 74), (1352, 71), (1357, 59), (1366, 53), (1381, 51), (1395, 55), (1402, 66),
                  (1411, 71), (1416, 84), (1414, 100), (1409, 118), (1350, 118), (1343, 107), (1338, 95)],
             tone(px, 1375, 150, 1400, 200))
    brown, pink = tone(px, 700, 420, 760, 460), tone(px, 1370, 95, 1390, 110)
    brush(px, [(1343, 90), (1346, 79), (1356, 76), (1361, 63), (1371, 59), (1390, 59), (1397, 71), (1408, 76),
               (1411, 88), (1405, 98), (1396, 92), (1380, 83), (1366, 86), (1356, 101), (1346, 101)], brown)
    pads(px, pink, (1365, 73, 5.5, 8.5), (1385, 71, 6, 9), (1350, 90, 5.5, 7), (1403, 86, 5, 6.5))
    brush(px, [(806, 436), (822, 431), (845, 430), (849, 440), (846, 455), (834, 469), (820, 477), (800, 477),
               (795, 470), (800, 455)], brown)
    brush(px, [(801, 432), (804, 438), (809, 443), (815, 446), (822, 447), (829, 446), (835, 443), (839, 438),
               (842, 432)], (72, 38, 18), 4)
    cream = tone(px, 85, 170, 115, 210)
    for x, y, r in ((120, 225, 6), (91, 237, 6), (644, 189, 7), (1140, 276, 8), (107, 738, 8), (90, 744, 9),
                    (618, 702, 6)):
        spot = ellipse(px.shape[:2], x, y, r, r) & (light(px) > 140)
        fill(px, spot, cream)


def fix_ember(px):
    """The turquoise was green enough to be cut like the background. White paws, and pink soles in only some poses."""
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    teal = dilate((b > 90) & (b - r > 30), 3)
    px[..., 1] = np.where(teal, np.minimum(g, np.maximum(r, b) + 6), g)
    brown = tone(px, 1080, 120, 1100, 180)
    dark_paw(px, [(1052, 75), (1056, 64), (1069, 60), (1070, 48), (1076, 37), (1085, 34), (1095, 41), (1101, 33),
                  (1112, 32), (1121, 39), (1124, 54), (1134, 54), (1141, 63), (1141, 74), (1134, 86), (1134, 108),
                  (1064, 108), (1064, 92), (1055, 86)], brown)
    dark_paw(px, [(529, 724), (530, 715), (538, 711), (533, 702), (535, 692), (547, 688), (551, 681), (561, 681),
                  (568, 687), (576, 683), (586, 688), (589, 700), (589, 740), (548, 742), (543, 735),
                  (534, 732)], brown)
    dark_paw(px, [(883, 706), (884, 697), (890, 689), (899, 687), (906, 690), (914, 685), (924, 688), (926, 696),
                  (936, 696), (940, 705), (936, 715), (943, 723), (942, 735), (935, 742), (926, 744), (920, 750),
                  (884, 745)], brown)
    cup = tone(px, 568, 672, 578, 680)
    brush(px, [(547, 669), (567, 669), (567, 681), (559, 679), (551, 681), (547, 687)], cup)
    brush(px, [(547, 668), (545, 677), (546, 686)], (72, 38, 18), 4)
    brush(px, [(923, 669), (927, 686), (918, 684), (909, 685), (902, 685), (902, 669)], cup)
    brush(px, [(923, 668), (927, 677), (928, 686)], (72, 38, 18), 4)
    red = (r - g > 58) & (light(px) > 60)
    for x, y in ((671, 459), (763, 459), (185, 934), (278, 933), (683, 933), (779, 932)):
        fill(px, red & ellipse(px.shape[:2], x, y, 16, 18), brown)
    fill(px, red & ellipse(px.shape[:2], 657, 441, 6, 7), brown)


def fix_sorrel(px):
    """worried: a second pair of ears stood beside the hat. hand up, cheering: pale paws, a missing pad.
    running: a torn inner ear. Gaps in the outline."""
    line, straw, band = (72, 38, 14), tone(px, 220, 575, 250, 600), tone(px, 200, 615, 280, 628)
    green = (0, 255, 0)
    brush(px, [(157, 600), (178, 596), (178, 614), (152, 620)], straw)
    brush(px, [(153, 618), (180, 612), (180, 635), (168, 638), (147, 642)], band)
    brush(px, [(179, 612), (153, 617)], line, 4)
    brush(px, [(157, 599), (164, 590), (152, 565), (60, 565), (60, 675), (80, 669), (92, 661), (108, 653), (131, 645),
               (147, 640), (152, 617)], green)
    brush(px, [(81, 669), (92, 661.5), (108, 653.5), (131, 645), (148, 640)], line, 4)
    brush(px, [(161, 596), (154, 614), (148, 640)], line, 4)
    brush(px, [(317, 600), (296, 596), (296, 614), (322, 620)], straw)
    brush(px, [(321, 618), (292, 612), (292, 633), (305, 636), (327, 641)], band)
    brush(px, [(293, 612), (321, 617)], line, 4)
    brush(px, [(318, 599), (310, 588), (322, 565), (416, 565), (416, 680), (404, 675), (386, 664), (364, 653),
               (339, 644), (326, 640), (322, 617)], green)
    brush(px, [(326, 640), (339, 644.3), (364, 653), (386, 664), (403, 675)], line, 4)
    brush(px, [(313, 596), (320, 614), (326, 639)], line, 4)
    border(px, 60, 560, 420, 690)

    brown, pink = tone(px, 1390, 150, 1410, 220), tone(px, 1405, 118, 1420, 128)
    dark_paw(px, [(1372, 100), (1375, 90), (1386, 86), (1388, 76), (1396, 68), (1402, 63), (1416, 63), (1423, 69),
                  (1431, 74), (1436, 86), (1441, 91), (1449, 100), (1452, 112), (1449, 126), (1441, 134), (1438, 140),
                  (1380, 140), (1380, 116), (1374, 109)], brown)
    brush(px, [(1431, 74), (1436, 86)], line, 4)
    brush(px, [(1446, 95), (1451, 106), (1452, 116)], line, 4)
    pads(px, pink, (1401, 81, 5.5, 8))
    brush(px, [(1224, 659), (1238, 652), (1248, 659), (1250, 663), (1240, 668), (1226, 676), (1222, 670)],
          tone(px, 1210, 650, 1222, 665))
    dark_paw(px, [(552, 750), (554, 742), (557, 737), (557, 729), (565, 716), (577, 711), (588, 709), (598, 717),
                  (607, 717), (615, 724), (617, 735), (617, 748), (604, 770), (572, 774), (566, 765),
                  (556, 760)], brown)
    dark_paw(px, [(861, 738), (860, 728), (866, 718), (876, 713), (884, 717), (890, 710), (901, 711), (910, 720),
                  (919, 730), (918, 737), (925, 744), (925, 754), (918, 762), (912, 768), (880, 772),
                  (861, 756)], brown)
    brush(px, [(922, 738), (925, 747), (923, 756), (917, 762), (911, 766)], line, 4)
    mend_outline(px, line)


def fix_rooibos(px):
    """cheering: a dark scrap of eye patch was left above the cheek. Gaps in the outline of the ears."""
    blush = ellipse(px.shape[:2], 667.7, 763, 22, 14.5)
    scrap = np.zeros(px.shape[:2], bool)
    scrap[744:769, 674:703] = True
    fill(px, scrap & ~blush, tone(px, 690, 780, 720, 800))
    fill(px, scrap & blush & (px[..., 0] < 235), tone(px, 650, 768, 680, 774))
    mend_outline(px, (62, 32, 20))


def fix_saffron(px):
    """worried, cheering: one tail ring was paler than in the other poses."""
    dark, pale = tone(px, 900, 830, 930, 870), np.array([206, 135, 48.])
    for box in (np.s_[790:940, 325:445], np.s_[815:945, 830:955]):
        ring = np.abs(px[box] - pale).max(-1) < 28
        fill(px[box], dilate(erode(ring, 2), 3) & (light(px[box]) > light(dark)), dark)


def fix_paprika(px):
    """hand up: a longer arm, so that the paw is above the head. worried: scribbled toes."""
    up, cut = 58, 205
    paw = Image.new("L", (px.shape[1], px.shape[0]))
    ImageDraw.Draw(paw).polygon([(1379, 150), (1379, 167), (1384, 176), (1386, 190), (1385, cut), (1450, cut),
                                 (1450, 184), (1454, 172), (1454, 152), (1448, 142), (1439, 142), (1435, 129),
                                 (1426, 123), (1413, 125), (1405, 126), (1397, 133), (1395, 144),
                                 (1386, 145)], fill=255)
    ys, xs = np.nonzero(np.asarray(paw) > 0)
    old, arm = px[ys, xs].copy(), px[cut, 1384:1452].copy()
    px[146:cut, 1376:1387] = px[146:cut, 1373:1374]
    px[146:cut, 1450:1456] = 255
    px[cut - up:cut, 1384:1452] = arm
    px[ys - up, xs] = old
    border(px, 1360, 20, 1500, 215)
    brush(px, [(192, 966), (300, 966), (300, 975), (192, 975)], (255, 255, 255))
    brush(px, [(189, 945), (303, 945), (303, 960), (290, 965), (202, 965), (189, 960)], tone(px, 200, 930, 290, 945))
    brush(px, [(188, 959), (195, 963), (206, 965), (245, 965), (284, 965), (296, 963), (305, 958)], (74, 24, 12), 4)


def fix_clove(px):
    """A darker fringe under the hat."""
    fur = tone(px, 190, 180, 230, 195)
    for x0, y0, x1, y1 in ((222, 150, 298, 186), (752, 146, 828, 194), (1203, 138, 1280, 174), (203, 634, 280, 670),
                           (716, 622, 788, 654), (1306, 640, 1380, 678)):
        view = px[y0:y1, x0:x1]
        fill(view, (view[..., 0] - view[..., 2] > 18) & (light(view) > 100) & (light(view) < light(fur)), fur)


RETOUCH = dict(chai=fix_chai, ember=fix_ember, sorrel=fix_sorrel, rooibos=fix_rooibos, saffron=fix_saffron,
               paprika=fix_paprika, clove=fix_clove)
