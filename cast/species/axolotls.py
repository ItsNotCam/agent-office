"""Axolotls: who they are, and fixes for small faults in their sheets (coordinates are pixels in the sheet)."""
import numpy as np
from PIL import Image, ImageDraw

from masks import components, dilate, ellipse, erode, paint_runs, polygon

MASCOTS = [
    dict(id="charlie", name="Charlie", species="axolotl", item="yellow hard hat", key="green"),
    dict(id="pearl", name="Pearl", species="axolotl", item="pearl necklace", key="green"),
    dict(id="otis", name="Otis", species="axolotl", item="green visor", key="blue"),
    dict(id="maude", name="Maude", species="axolotl", item="cat-eye glasses", key="green"),
    dict(id="walter", name="Walter", species="axolotl", item="brown flat cap", key="blue"),
    dict(id="dot", name="Dot", species="axolotl", item="red polka-dot headband", key="green"),
    dict(id="gus", name="Gus", species="axolotl", item="orange snorkel mask", key="blue"),
    dict(id="inky", name="Inky", species="axolotl", item="orange beanie", key="green"),
]
GREEN, BLUE, WHITE = (0, 255, 0), (0, 0, 255), (255, 255, 255)
BORDER = 13           # width of the white sticker border in the sheets


# ---------- brushes ----------

def stroke(px, points, colour, width=5):
    """Draw a smooth line through the points."""
    p = np.array([points[0], *points, points[-1]], float)
    curve = [((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3) / 2
             for a, b, c, d in zip(p, p[1:], p[2:], p[3:]) for t in np.linspace(0, 1, 40)]
    x0, y0 = np.floor(np.min(curve, axis=0)).astype(int) - 8
    x1, y1 = np.ceil(np.max(curve, axis=0)).astype(int) + 8
    ink = Image.new("L", ((x1 - x0) * 4, (y1 - y0) * 4))
    draw, r = ImageDraw.Draw(ink), width * 2
    for x, y in curve:
        cx, cy = (x - x0 + .5) * 4, (y - y0 + .5) * 4
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    ink = np.asarray(ink.resize((x1 - x0, y1 - y0), Image.BOX), float)[..., None] / 255
    px[y0:y1, x0:x1] = px[y0:y1, x0:x1] * (1 - ink) + np.array(colour, float) * ink


def dot(px, x, y, r, colour):
    stroke(px, [(x, y), (x, y)], colour, 2 * r)


def trace(px, points, colour, width=5):
    """Go over a faded line: like stroke, but each point first moves to the darkest spot within 4 pixels across it."""
    p = np.array(points, float)
    steps = np.concatenate([np.linspace(a, b, max(2, int(np.hypot(*(b - a)) / 6)), endpoint=False)
                            for a, b in zip(p, p[1:])] + [p[-1:]])
    along = np.gradient(steps, axis=0)
    across = np.stack([-along[:, 1], along[:, 0]], axis=1) / np.hypot(*along.T)[:, None]
    reach = np.arange(-4, 5)
    at = np.rint(steps[:, None] + reach[None, :, None] * across[:, None]).astype(int)
    dark = 255 - px.min(axis=2)[at[..., 1], at[..., 0]]
    dark = np.maximum(dark - np.median(dark, axis=1, keepdims=True), 0) ** 2 + 1
    shift = (dark * reach).sum(axis=1) / dark.sum(axis=1)
    shift = np.convolve(np.pad(shift, 2, mode="edge"), np.ones(5) / 5, "valid")
    stroke(px, steps + shift[:, None] * across, colour, width)


def surroundings(px, key, white=238):
    """Everything outside the figure: the background, the white sticker border and the blend between them."""
    strong = key.index(255)
    a, b = [px[..., c] for c in range(3) if c != strong]
    plain = (px[..., strong] > white) & (np.abs(a - b) < 25)
    outside = np.zeros_like(plain)
    for runs in components(plain):
        part = paint_runs(plain.shape, runs)
        if (part & (a < 90)).sum() > 100:
            outside |= part
    for runs in components(~outside):                                 # specks of dirt in it
        part = paint_runs(plain.shape, runs)
        if part.sum() < 60:
            outside |= part
    return outside


def outline(px, key, colour, white=238, width=4):
    """Make the line along the sticker border solid all the way round, where it had faded or was missing."""
    strong = key.index(255)
    others = [c for c in range(3) if c != strong]
    smear = px[..., strong] - px[..., others].max(axis=2) > 15        # background colour smudged into the border
    px[smear & dilate(surroundings(px, key, white), 6), strong] = 255
    outside = surroundings(px, key, white)
    soft = dilate(outside, 1) & ~outside
    solid = dilate(outside, width) & ~outside & ~soft
    px[solid] = np.minimum(px[solid], colour)
    px[soft] = np.minimum(px[soft], np.add(colour, 255) / 2)


def erase(px, points, key):
    """Rub out a shape, then lay the sticker border again around what is left."""
    where = polygon(px.shape[:2], points)
    px[where] = 255
    near = dilate(where, BORDER + 3)
    outside = surroundings(px, key)
    px[near & outside] = 255
    px[near & outside & ~dilate(~outside, BORDER)] = key


def recolour(px, where, colour):
    """Paint an area flat, with a soft edge towards the light colours beside it."""
    pad = np.pad(where.astype(float), 1, mode="edge")
    soft = sum(pad[1 + y:pad.shape[0] - 1 + y, 1 + x:pad.shape[1] - 1 + x] for y in (-1, 0, 1) for x in (-1, 0, 1)) / 9
    soft[~where & (px[..., 0] < 225)] = 0
    px += (np.array(colour, float) - px) * soft[..., None]


def tint(px, where, colour, line, full=235):
    """Recolour an area but keep its line work: `full` is how much red the flat part of the old colour has."""
    line = np.array(line, float)
    t = np.clip((px[where][:, :1] - line[0]) / (full - line[0]), 0, 1)
    px[where] = line + (np.array(colour, float) - line) * t


# ---------- fixes ----------


def fix_charlie(px):
    """thinking: each cheek had two overlapping blush spots. Clear all, put back one each."""
    skin, brown = np.median(px[285:300, 725:745].reshape(-1, 3), axis=0), px[285, 815].copy()
    yy, xx = np.mgrid[:px.shape[0], :px.shape[1]]
    # (eye centre and radii), (cheek area to clear), (blush to copy from typing), (where it goes)
    for (ex, ey, rx, ry), cheek, (sx, sy), (tx, ty) in (
            ((674.5, 237, 28, 29.5), (664, 270, 41, 25), (150, 309), (643, 272)),
            ((815.5, 273.5, 30, 32), (820, 310, 47, 27), (350, 310), (843, 320))):
        away = (np.hypot((xx - ex) / rx, (yy - ey) / ry) - 1) * rx      # pixels outside the eye edge
        cheek = ellipse(away.shape, *cheek) & (away > -5) & ((px.min(axis=2) > 110) | (away < 4))
        cover = np.clip(0.5 - away, 0, 1)[..., None]
        px[cheek] = (brown * cover + skin * (1 - cover))[cheek]
        patch = Image.fromarray(px[sy - 26:sy + 26, sx - 30:sx + 30].round().astype(np.uint8))
        patch = np.asarray(patch.rotate(-14, Image.BICUBIC, fillcolor=tuple(int(v) for v in skin)), float)
        spot = (patch[..., 0] - patch[..., 2] > (skin[0] - skin[2]) + 12) & (patch.min(axis=2) > 110)
        spot &= ~dilate(patch.min(axis=2) < 125, 2)               # not the edge of the eye beside it
        spot = paint_runs(spot.shape, components(spot)[0])
        area = np.s_[ty - 26:ty + 26, tx - 30:tx + 30]
        spot &= away[area] > 1.5
        px[area][spot] = patch[spot]


def fix_pearl(px):
    """typing: a seam line ran across both feet and the tummy. Blend across it, column by column."""
    for x0, x1, y0, y1 in ((150, 193, 429, 441), (321, 348, 429, 441), (247, 263, 418, 435)):
        t = np.linspace(0, 1, y1 - y0)[:, None, None]
        px[y0:y1, x0:x1] = px[y0 - 1, x0:x1] * (1 - t) + px[y1, x0:x1] * t


def fix_otis(px):
    """Gills were blotchy, and on the raised-hand pose washed out beside the arm. Green smears, blue tears."""
    line, amber, yellow, gold = (71, 37, 9), (240, 156, 58), (252, 220, 90), (253, 211, 91)
    r, g, b = np.moveaxis(px.copy(), 2, 0)
    y, x = np.indices(r.shape)
    gills = (y % 512 < 350 - 40 * (y > 512)) & ~((x > 1000) & (x < 1125) & (y > 770))
    blotch = gills & (r > 212) & (g > 125) & (g < 202) & (r - b > 120)
    recolour(px, dilate(erode(blotch, 2), 2) & blotch, amber)
    streak = gills & (r > 225) & (g > 190) & (b < 72)
    recolour(px, dilate(erode(streak, 2), 2) & streak, yellow)

    # hand up: the gills had washed out beside the arm
    light = (px.min(axis=2) > 20) & (px[..., 0] > 150)
    size = light.shape
    for shape, colour in (
            ([(1423, 121), (1431, 112), (1434, 106), (1448, 107), (1456, 128), (1449, 145), (1442, 161), (1423, 167)], amber),
            ([(1423, 168), (1445, 163), (1462, 160), (1462, 200), (1455, 213), (1448, 221), (1421, 221)], amber),
            ([(1421, 223), (1445, 223), (1452, 240), (1440, 272), (1414, 272), (1419, 245)], amber),
            ([(1423, 191), (1432, 187), (1450, 180), (1462, 179), (1465, 183), (1458, 194), (1446, 201), (1432, 206), (1423, 208)], yellow),
            ([(1419, 240), (1432, 239), (1450, 241), (1456, 247), (1448, 253), (1432, 254), (1417, 253)], yellow)):
        recolour(px, polygon(size, shape) & light, colour)

    # green smeared under the visor; running: the top gill lay over the visor
    for shape in ([(1158, 240), (1160, 231), (1167, 224), (1177, 219), (1190, 218), (1206, 218), (1206, 221), (1192, 232), (1175, 237)],
                  [(176, 226), (178, 216), (190, 217), (200, 219), (200, 228)]):
        smear = polygon(size, shape) & (px[..., 1] > px[..., 0] - 25) & (px[..., 2] < 150)
        px[dilate(smear, 2) & polygon(size, shape)] = gold
    recolour(px, polygon(size, [(1202, 674), (1194, 704), (1205, 712), (1213, 700), (1213, 676)]), (30, 133, 62))

    for points in ([(1424, 171), (1433, 167), (1441, 163), (1452, 158), (1462, 157)], [(1422, 222), (1432, 220), (1443, 221)],
                   [(1414, 273), (1424, 275), (1434, 272)], [(1456, 215), (1450, 220), (1443, 221)],
                   [(1439, 69), (1444, 76), (1442, 84), (1434, 94), (1432, 104)],
                   [(1421, 121), (1422, 145), (1422.5, 170), (1421.5, 200), (1419, 228), (1415, 255), (1409, 280)],
                   [(1160, 223), (1170, 217), (1181, 214.5), (1193, 214.5), (1208, 215), (1222, 213)],
                   [(178, 210), (189, 213), (200, 216), (212, 217)],
                   [(118, 702), (117, 720), (115, 742), (111, 758)], [(376, 655), (384, 668), (392, 682), (397, 695)],
                   [(388, 702), (389, 720), (390, 740), (394, 755)], [(886, 182), (892, 194), (898, 207)],
                   [(1202, 672), (1197, 688), (1194, 702), (1198, 711), (1207, 715)],
                   [(1207, 715), (1210, 735), (1212, 755), (1216, 772), (1219, 782)]):
        stroke(px, points, line, 4.6)

    for x, y in ((168, 772), (334, 772)):                             # blue tears
        tear = ellipse(size, x, y, 11, 8) & (px[..., 2] > px[..., 0] + 6)
        px[dilate(tear, 1) & ellipse(size, x, y, 11, 8)] = (62, 30, 8)
    for x, y in ((845.5, 242), (1453, 751), (169, 765), (333.5, 765)):          # highlights
        dot(px, x, y, 5.3, WHITE)
    dot(px, 1305.5, 715.5, 6, gold)                                   # spot on the forehead
    outline(px, BLUE, line)


def fix_maude(px):
    """The outline had faded round the head, and some highlights in the eyes were smudged."""
    line, eye, size = (89, 27, 6), (72, 28, 2), px.shape[:2]
    outline(px, GREEN, line)
    for points in ([(147, 173), (135, 192), (128, 205), (123, 219)], [(119, 240), (118, 262), (121, 280), (128, 300), (140, 320), (160, 335), (182, 345)],
                   [(372, 176), (382, 190), (390, 207), (394, 221)], [(881, 222), (887, 240)],
                   [(143, 652), (132, 672), (124, 692)], [(120, 710), (119, 730), (122, 750)],
                   [(377, 652), (387, 672), (394, 692)], [(399, 708), (398, 730)],
                   [(642, 640), (633, 655), (626, 675)], [(621, 692), (620, 704)], [(874, 645), (882, 660), (886, 675)]):
        trace(px, points, line)
    for x, y, r in ((178, 748, 5.5), (192, 746, 7), (201, 747, 5), (324, 746, 6.5), (338, 748, 5.5), (1312, 746, 6), (1404, 732, 7),
                    (1425, 721, 4), (1430.5, 723, 4)):
        dot(px, x, y, r, eye)
    for x, y, r in ((201, 738, 5), (315.5, 742, 5.5), (1310, 754.5, 6.5), (1403.5, 732, 4.8), (1426.5, 729, 5.2)):
        dot(px, x, y, r, WHITE)


def fix_walter(px):
    """Yellow patches in some gills, a frayed shoulder on the raised-hand pose, a loop under two hands."""
    line, size = (75, 48, 8), px.shape[:2]
    dark, stripe, skin, belly = (113, 108, 30), (187, 183, 86), (201, 197, 105), (243, 238, 190)
    for gill in ([(357, 185), (385, 143), (412, 142), (436, 165), (425, 205), (400, 222), (374, 224)],
                 [(850, 668), (880, 620), (915, 617), (935, 645), (915, 688), (872, 696)],
                 [(873, 696), (917, 685), (950, 672), (950, 700), (920, 712), (905, 718), (890, 727), (875, 727)],
                 [(1432, 660), (1445, 625), (1470, 625), (1478, 650), (1465, 680), (1448, 690)],
                 [(1452, 688), (1470, 672), (1494, 680), (1488, 712), (1462, 724)],
                 [(1464, 726), (1480, 722), (1492, 735), (1482, 752), (1470, 748)]):
        r, g, b = np.moveaxis(px.copy(), 2, 0)
        area = polygon(size, gill) & (px.min(axis=2) < 110) & (r > 95) & (r - b > 76)
        recolour(px, area & (g <= 168), dark)
        recolour(px, area & (g > 168), stripe)
    erase(px, [(1383, 340), (1378, 347), (1371, 364), (1376, 364), (1384, 352)], BLUE)
    px[polygon(size, [(1372, 334), (1384, 328), (1376, 354), (1370, 362), (1358, 378), (1355, 372)])] = skin
    stroke(px, [(1387, 322), (1383, 336), (1378, 350), (1371, 362), (1362, 379)], line)
    for x, y in ((211, 419), (1226, 421)):
        px[ellipse(size, x, y + 3, 10, 7)] = belly
        stroke(px, [(x - 16, y - 1), (x - 6, y - 2), (x + 5, y - 2), (x + 13, y - 1)], line)
    for points in ([(125, 240), (120, 260), (116, 285), (115, 302)],
                   [(364, 205), (373, 222), (380, 247), (384, 265), (388, 280), (389, 295), (388, 310)],
                   [(642, 206), (634, 219), (630, 227)], [(875, 282), (873, 295), (871, 302)], [(1134, 252), (1132, 267), (1132, 280)],
                   [(141, 682), (132, 700), (126, 717), (123, 732)], [(369, 697), (375, 714), (379, 730), (382, 747), (385, 760)],
                   [(635, 704), (631, 715), (630, 725)], [(860, 675), (869, 692), (874, 712), (878, 730)],
                   [(1436, 667), (1447, 684), (1455, 699), (1460, 712), (1466, 737)]):
        trace(px, points, line)
    outline(px, BLUE, line)


def fix_dot(px):
    """Skin was cream, not white. The raised-hand pose had three feet, the running one a ghost of a fourth gill."""
    line, eye, size = (92, 46, 12), (86, 40, 4), px.shape[:2]
    pale = np.clip((px[..., 1:2] - 226) / 14, 0, 1) * (px[..., :1] > 235)
    px += (WHITE - px) * pale * (0.35, 0.5, 0.65)
    skin = px[440, 1300].copy()

    px[polygon(size, [(1318, 405), (1366, 405), (1367, 416), (1370, 421), (1365, 430), (1361, 440), (1359, 450), (1360, 460),
                      (1363, 469), (1322, 471)])] = skin
    stroke(px, [(1308, 474), (1328, 470), (1347, 468), (1366, 466)], line, 6)
    stroke(px, [(1369, 404), (1370, 412), (1373, 420)], line, 6)
    erase(px, [(1310, 478), (1328, 474), (1347, 472), (1365, 470), (1370, 478), (1364, 512), (1310, 512)], GREEN)

    erase(px, [(1100, 655), (1149, 664), (1154, 676), (1158, 684), (1163, 690), (1150, 692), (1143, 697), (1138, 706), (1137, 714),
               (1140, 722), (1141, 729), (1146, 736), (1145, 744), (1151, 750), (1158, 755), (1168, 760), (1163, 764), (1157, 770),
               (1153, 776), (1148, 782), (1100, 782)], GREEN)
    outline(px, GREEN, line)
    px[polygon(size, [(419, 163), (431, 163), (431, 182), (426, 190), (416, 196), (412, 190)])] = px[165, 412].copy()
    for points in ([(431, 156), (432.5, 166), (431, 176), (427, 187), (420, 197)],
                   [(80, 196), (88, 204), (97, 209), (108, 213)], [(68, 258), (80, 261), (92, 262), (108, 259)],
                   [(419, 198), (410, 208), (400, 212), (388, 217)], [(432, 262), (418, 263), (404, 264), (391, 260)],
                   [(622, 153), (630, 164), (641, 174)], [(590, 204), (599, 211), (611, 216)],
                   [(931, 265), (920, 268), (908, 270), (901, 270)], [(920, 327), (909, 322), (898, 319), (888, 319)],
                   [(1085, 221), (1093, 229), (1102, 235), (1110, 237)], [(1092, 293), (1102, 291), (1110, 291), (1120, 285)],
                   [(1446, 237), (1435, 235), (1423, 237)], [(74, 776), (78, 766), (85, 757)], [(413, 775), (409, 764), (402, 755)],
                   [(591, 656), (600, 662), (610, 669), (618, 673)], [(914, 661), (905, 669), (896, 676), (888, 680)],
                   [(1175, 697), (1186, 702), (1198, 705), (1213, 707)], [(1180, 760), (1195, 760), (1208, 758), (1218, 754)],
                   [(1459, 649), (1454, 655), (1450, 661)], [(1480, 697), (1474, 700), (1468, 703)]):
        stroke(px, points, line)
    for points in ([(110, 220), (107, 240), (105, 255)], [(1124, 240), (1124, 262), (1126, 278)], [(105, 700), (103, 722), (102, 740)],
                   [(620, 672), (617, 685), (615, 702)], [(642, 186), (636, 197), (629, 210)], [(672, 153), (681, 144), (690, 139)],
                   [(1452, 656), (1460, 675), (1466, 695), (1472, 720), (1476, 748)], [(1421, 240), (1417, 255), (1413, 275), (1410, 285)]):
        trace(px, points, line)
    for x, y, r, colour in ((160, 757, 7, eye), (167, 758, 7, eye), (155, 755, 5.3, WHITE),
                            (310, 757, 7, eye), (318, 758, 7, eye), (306, 755, 5.3, WHITE)):  # smudged highlights
        dot(px, x, y, r, colour)
    for x, y, r in ((247, 139, 8), (797, 155.5, 7.5), (1237, 135, 7.5), (213.5, 635, 9), (244, 610, 8), (749.5, 608.5, 8), (779, 631, 8.5),
                    (1312, 657.5, 8)):                                # faded dots on the headband
        recolour(px, ellipse(size, x, y, r, r) & (px[..., 0] > 225), WHITE)


def fix_gus(px):
    """Brown smudges above the tail, and glare that looked like holes in the mask's rim and the snorkel."""
    line, eye, orange, size = (92, 38, 4), (74, 32, 4), (254, 146, 2), px.shape[:2]
    for x, y, r, colour in ((200.5, 752.5, 4, eye), (322, 786, 6.5, eye), (322, 786, 4.6, WHITE)):    # smudged highlights
        dot(px, x, y, r, colour)
    erase(px, [(1366, 386), (1405, 380), (1398, 390), (1386, 396), (1369, 400)], BLUE)
    erase(px, [(333, 856), (337, 851), (372, 848), (358, 863), (346, 868), (337, 870)], BLUE)
    px[polygon(size, [(1163, 832), (1180, 826), (1194, 823), (1207, 816), (1213, 828), (1200, 832), (1185, 838), (1178, 838)])] = WHITE
    stroke(px, [(1158, 832), (1170, 837), (1183, 842), (1196, 835), (1216, 831)], line)
    glare = (px[..., 0] > 200) & (px[..., 2] > 45)
    for runs in components(glare):
        part = paint_runs(size, runs)
        if any(part[y, x] for x, y in ((1260, 121), (320, 612), (750, 601), (1310, 621), (1365, 620), (147, 592), (640, 592))):
            tint(px, dilate(part, 2), orange, line, 250)
    outline(px, BLUE, line)


def fix_inky(px):
    """White specks and broken lines between the gills, and no line between gills and head on two poses."""
    line, gill, skin, size = (83, 36, 4), (121, 120, 120), (83, 82, 81), px.shape[:2]
    outline(px, GREEN, line, white=205)
    outside = surroundings(px, GREEN, 205)
    for runs in components((px.min(axis=2) > 192) & ~outside):
        speck = paint_runs(size, runs)
        around = px[dilate(speck, 5) & ~dilate(speck, 3)]
        if 12 < speck.sum() < 400 and np.median(around[:, 0] - around[:, 2]) < 30:
            px[dilate(speck, 2) & ~outside] = gill
    head = [(1262, 672), (1247, 690), (1236, 712), (1227, 738), (1221, 765)]
    px[polygon(size, head + [(1262, 765)])] = skin
    for points in (head, [(866, 216), (872, 240), (875, 270), (874, 300), (867, 325)],
                   [(628, 145), (632, 153), (638, 163), (647, 173), (654, 178)],
                   [(880, 252), (897, 250), (910, 245), (922, 240), (935, 236)], [(882, 288), (895, 296), (912, 298), (930, 292)],
                   [(1080, 238), (1090, 246), (1103, 252), (1118, 256), (1135, 257)], [(1094, 304), (1108, 305), (1122, 304), (1135, 298)],
                   [(104, 700), (114, 700), (122, 704)], [(76, 773), (86, 768), (97, 760), (108, 753), (117, 749)],
                   [(98, 820), (108, 812), (118, 803)], [(400, 700), (391, 700), (383, 704)],
                   [(390, 751), (400, 756), (410, 762), (420, 770), (430, 775)], [(384, 804), (392, 810), (400, 816)],
                   [(597, 650), (606, 661), (617, 671), (628, 679), (636, 684)],
                   [(921, 647), (914, 656), (905, 665), (893, 673), (880, 680)],
                   [(1180, 667), (1188, 677), (1198, 684), (1210, 690), (1224, 697), (1240, 701)],
                   [(1186, 727), (1200, 731), (1230, 732)], [(1462, 698), (1472, 692), (1482, 685), (1488, 680)]):
        stroke(px, points, line)
    for points in ([(113, 262), (108, 285), (105, 310)], [(392, 255), (397, 280), (397, 305)],
                   [(125, 700), (119, 725), (117, 750)], [(385, 705), (390, 730), (390, 752)],
                   [(1462, 700), (1470, 720), (1473, 740)]):
        trace(px, points, line)


RETOUCH = dict(charlie=fix_charlie, pearl=fix_pearl, otis=fix_otis, maude=fix_maude, walter=fix_walter, dot=fix_dot,
               gus=fix_gus, inky=fix_inky)
