"""Foxes: who they are, and fixes for small faults in their sheets (coordinates are pixels in the sheet)."""
import numpy as np

from masks import components, dilate, ellipse, fill, paint_runs, polygon

MASCOTS = [
    dict(id="juniper", name="Juniper", species="fox", item="flower crown", key="green"),
    dict(id="fennel", name="Fennel", species="fennec fox", item="graduation cap", key="green"),
    dict(id="truffle", name="Truffle", species="fox", item="mushroom cap", key="green"),
    dict(id="birch", name="Birch", species="grey fox", item="fishing hat", key="green"),
    dict(id="tango", name="Tango", species="fox", item="party hat", key="green"),
    dict(id="frost", name="Frost", species="arctic fox", item="silver crown", key="green"),
    dict(id="onyx", name="Onyx", species="black fox", item="top hat", key="green"),
    dict(id="hex", name="Hex", species="fox", item="wizard hat", key="green"),
]


def fix_juniper(px):
    """all poses: beige smudges in the white border.
    hand up and cheering: raised paws had lost the dark socks every other paw has."""
    key = px[..., 1] - np.maximum(px[..., 0], px[..., 2]) > 40
    outside = paint_runs(key.shape, components(key | (px.min(axis=2) > 130))[0])
    fill(px, outside & ~key & ~dilate(px.min(axis=2) < 130, 1), 255)
    sock = np.median(px[335:360, 645:668].reshape(-1, 3), axis=0)
    light = px.min(axis=2) > 175
    for cx, cy in ((1420, 268), (578, 762), (890, 762)):
        near = light & ellipse(light.shape, cx, cy, 34, 38)
        for runs in components(near):
            paw = paint_runs(light.shape, runs)
            if paw.sum() < 250 or not (paw & ellipse(light.shape, cx, cy, 22, 28)).any():
                continue
            edge = dilate(paw, 2)
            a = np.clip((px[..., 2] - 60) / 150, 0, 1)[..., None]
            px[edge] = (px * (1 - a) + sock * a)[edge]


def fix_fennel(px):
    """hand up: remove a third foot at the lower left, then redraw the white border there."""
    shape = px.shape[:2]
    stub = polygon(shape, [(1150, 446), (1188, 446), (1190, 455), (1192, 463), (1196, 471), (1201, 478),
                           (1207, 484), (1214, 489), (1214, 512), (1150, 512)])
    fill(px, stub, (0, 255, 0))
    line = (px.max(axis=2) < 150) & ellipse(shape, 1205, 465, 45, 50)
    fill(px, dilate(line, 13) & (px[..., 1] - np.maximum(px[..., 0], px[..., 2]) > 40), (255, 255, 255))


# ---------- tools for the fixes below ----------

BROWN = (92, 50, 18)


def patch(px, points, colour, only=None):
    """Fill a polygon with one flat colour, edges smoothed, or just the pixels of it that `only` picks."""
    p = np.array(points, float)
    (x0, y0), (x1, y1) = p.min(axis=0).astype(int) - 1, p.max(axis=0).astype(int) + 2
    big = polygon(((y1 - y0) * 4, (x1 - x0) * 4), [tuple(q) for q in (p - (x0, y0) + .5) * 4])
    cover = big.reshape(y1 - y0, 4, x1 - x0, 4).mean(axis=(1, 3))[..., None]
    if only is not None:
        cover = cover * only[y0:y1, x0:x1, None]
    px[y0:y1, x0:x1] = px[y0:y1, x0:x1] * (1 - cover) + np.array(colour) * cover


def stroke(px, *points, colour=BROWN, width=4.5):
    """Draw a smooth line with round ends through the points."""
    p = np.array(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, 16)[:, None]
    curve = np.vstack([.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
                       for a, b, c, d in zip(p, p[1:], p[2:], p[3:])])
    x0, y0 = (curve.min(axis=0) - width - 2).astype(int)
    x1, y1 = (curve.max(axis=0) + width + 2).astype(int)
    yy, xx = np.mgrid[y0:y1, x0:x1]
    gap = np.min([np.hypot(xx - x, yy - y) for x, y in curve], axis=0)
    ink = np.clip(width / 2 + .5 - gap, 0, 1)[..., None]
    px[y0:y1, x0:x1] = px[y0:y1, x0:x1] * (1 - ink) + np.array(colour) * ink


def dot(px, x, y, r, colour=(255, 255, 255)):
    stroke(px, (x, y), (x + .1, y), colour=colour, width=2 * r)


def fix_truffle(px):
    """all poses: the rim of the cap was cut into three pieces, red had run into the ears, stray lines on the chest.
    hand up: cheek fur stuck out on the far side of the raised arm."""
    cream, pink, fur = (254, 242, 219), (253, 196, 186), (178, 123, 71)
    for rim in ([(181, 174), (200, 173.5), (230, 173), (260, 172.5), (290, 174), (315, 176), (331, 176.5), (334.5, 184),
                 (331, 193), (318, 197), (300, 195.5), (270, 193.5), (240, 194), (205, 196), (187, 195), (178, 188),
                 (177.5, 180), (181, 174)],
                [(711, 153), (725, 157), (745, 165), (765, 172.5), (785, 180), (805, 188.5), (825, 198.5), (845, 209),
                 (851, 217), (848, 225.5), (839, 228), (828, 224), (810, 214.5), (790, 205), (770, 197), (750, 189.5),
                 (730, 182.5), (717, 177.5), (708, 171), (705, 163), (711, 153)],
                [(1138, 219), (1160, 206.5), (1180, 195.5), (1200, 184.5), (1220, 174), (1240, 163.5), (1258, 153),
                 (1265, 154), (1268, 162), (1263, 172), (1250, 180.5), (1235, 188), (1220, 196.5), (1200, 209), (1180, 221),
                 (1168, 229), (1155, 236), (1145, 239), (1137, 235.5), (1133.5, 228), (1138, 219)],
                [(181, 642), (200, 643), (230, 644.5), (260, 646), (290, 647.5), (322, 648), (327.5, 655), (324, 664),
                 (312, 667), (300, 666.5), (270, 664.5), (240, 664), (215, 663.5), (195, 664), (183, 661), (177.5, 653),
                 (178, 646), (181, 642)],
                [(671, 638.5), (690, 637.5), (720, 638), (750, 640), (780, 643.5), (812, 645.5), (816.5, 652), (812, 660),
                 (800, 662.5), (780, 660.5), (750, 659), (720, 658), (695, 658.5), (680, 658), (670, 652), (668, 645),
                 (671, 638.5)],
                [(1291, 687), (1305, 683.5), (1320, 679), (1340, 673), (1360, 668.5), (1380, 665), (1400, 663), (1411, 662),
                 (1414.5, 667), (1411, 674.5), (1400, 679), (1380, 682.5), (1360, 686), (1340, 690.5), (1325, 695.5),
                 (1311, 701), (1300, 701.5), (1291, 695.5), (1289, 690), (1291, 687)]):
        patch(px, rim, cream)
        stroke(px, *rim, colour=(76, 38, 14))
    for ear in ([(129, 127), (144, 148), (140, 158), (116, 163), (119, 150)],
                [(388, 126), (370, 148), (375, 158), (399, 161), (397, 145)],
                [(693, 92), (698, 103), (699, 112), (676, 113), (680, 107)],
                [(923, 190), (922, 205), (920, 218), (905, 212), (890, 209), (905, 199)],
                [(877, 596), (880, 606), (884, 620), (876, 618), (866, 607)],
                [(1107, 243), (1124, 238), (1127, 241), (1118, 255), (1110, 250)],
                [(1258, 695), (1279, 699), (1283, 702), (1272, 712), (1262, 706)]):
        patch(px, ear, pink)
    tan = (px[..., 0] > 140) & (px[..., 2] < 205)
    for x0, y0, x1, y1 in ((226, 398, 276, 420), (1278, 376, 1320, 400), (706, 840, 754, 858), (1372, 852, 1398, 864), (238, 881, 254, 892)):
        patch(px, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], cream, tan)
    patch(px, [(1408, 260), (1415, 260), (1413, 292), (1407, 292)], fur)
    patch(px, [(1421, 232), (1430, 232), (1430, 285), (1417, 298), (1411, 293), (1413, 270), (1417, 250)], (255, 255, 255))
    stroke(px, (1420, 218), (1417, 245), (1414, 265), (1411, 285), (1408, 302), (1405, 318), colour=(76, 38, 14))


def fix_birch(px):
    """thinking: one hip was cream instead of grey. typing, worried and running: stray or grey highlights in the eyes."""
    eye = (92, 55, 17)
    patch(px, [(655, 411), (656, 425), (660, 440), (667, 457), (650, 470), (645, 476), (630, 462), (626, 446), (630, 432),
               (640, 419)], (170, 169, 168), px.min(axis=2) > 200)
    for x, y, r in ((312, 261, 11), (168, 760, 8.5), (184, 760, 8), (299, 760, 8.5), (315, 760, 8.5), (1329, 791, 7),
                    (1455.5, 749, 4.5)):
        dot(px, x, y, r, eye)
    for x, y, r in ((327.5, 261, 8.5), (184, 760, 5), (315, 760, 5)):
        dot(px, x, y, r)


def fix_tango(px):
    """hand up: the second foot was missing, so it is copied from cheering.
    thinking, cheering and running: orange shading back to flat apricot. running: gap in the tail outline.
    typing and thinking: tail tip white instead of cream."""
    apricot = (253, 187, 143)
    orange = (px[..., 0] > 236) & (px[..., 1] > 140) & (px[..., 1] < 200) & (px[..., 2] < 160)
    for area in ([(690, 375), (788, 384), (800, 402), (807, 420), (816, 440), (815, 460), (802, 480), (690, 484)], [(758, 850), (824, 850), (824, 962), (758, 962)],
                 [(1060, 690), (1196, 690), (1196, 860), (1040, 860)]):
        patch(px, area, apricot, orange)
    chalk = px.min(axis=2) > 236
    for tip in ([(372, 366), (392, 350), (396, 358), (412, 347), (438, 344), (439, 360), (434, 380), (447, 376), (446, 390),
                 (438, 411), (446, 411), (437, 434), (400, 428), (384, 400), (362, 380)],
                [(838, 366), (850, 370), (862, 358), (880, 347), (902, 344), (903, 360), (896, 382), (909, 378), (909, 392),
                 (900, 414), (909, 414), (899, 436), (880, 440), (862, 430), (846, 404), (830, 384)]):
        patch(px, tip, (254, 246, 234), chalk)
    foot = polygon(px.shape[:2], [(726, 966), (725, 938), (734, 922), (752, 912), (766, 898), (780, 905), (792, 930),
                                  (792, 957), (775, 966)])
    ys, xs = np.nonzero(foot)
    px[ys - 478, xs + 559] = px[ys, xs]
    stroke(px, (1284, 482), (1305, 486), (1330, 486), (1350, 484), (1364, 477), colour=(110, 48, 10))
    stroke(px, (1072, 686), (1086, 688), (1102, 692), (1116, 699), colour=(110, 48, 10))


def fix_frost(px):
    """all poses: fur lighter and a little bluer, crown silver instead of steel, gaps in the outline closed.
    typing, thinking and hand up: second sparkle in the eyes, like everyone else. running: smudge in the ear."""
    r, b = px[..., 0], px[..., 2]
    cool = np.clip((b - r + 1) / 6, 0, 1) * (r > 200)
    tint = 255 - np.clip((255 - r) / 29, 0, 1.2)[..., None] * np.array([21, 14, 7])
    px[:] = px * (1 - cool[..., None]) + tint * cool[..., None]
    grey = (np.ptp(px, axis=2) < 16) & (px.mean(axis=2) > 95) & (px.mean(axis=2) < 200)
    for x, y in ((239, 100), (792, 117), (1163, 138), (246, 588), (741, 580), (1343, 617)):
        near = grey & ellipse(grey.shape, x, y, 66, 52)
        px[near] = np.clip(px[near] + (18, 26, 37), 0, 255)
    for gap in ([(449, 369), (454, 373), (460, 380)], [(460, 382), (458, 395), (453, 410), (455, 418)],
                [(945, 387), (951, 388), (957, 393)], [(938, 323), (946, 331), (952, 344)],
                [(1467, 377), (1473, 378), (1480, 382)], [(1449, 313), (1459, 321), (1467, 336)],
                [(443, 851), (449, 851), (454, 857)], [(939, 853), (944, 857), (949, 863)],
                [(1022, 770), (1026, 785), (1034, 799), (1039, 807)], [(1050, 832), (1062, 842), (1080, 851), (1096, 856)],
                [(1130, 697), (1142, 708), (1154, 720)], [(1074, 663), (1081, 673), (1093, 685)],
                [(90, 207), (84, 218), (81, 231)], [(391, 210), (395, 220), (398, 230)], [(882, 264), (882, 275), (879, 287)],
                [(1366, 186), (1365, 197), (1364, 208)], [(150, 642), (138, 662), (128, 683), (123, 702)],
                [(340, 638), (354, 660), (366, 682), (371, 700)]):
        stroke(px, *gap)
    patch(px, [(1240, 660), (1262, 660), (1275, 670), (1264, 684), (1250, 698), (1243, 705), (1236, 690), (1234, 670)],
          (255, 211, 211))
    patch(px, [(1390, 630), (1399, 631), (1399, 639), (1388, 636)], (234, 241, 248))
    for x, y in ((179, 272), (315, 272), (668, 248), (788, 292), (1310, 245)):
        dot(px, x, y, 3.2)


def fix_onyx(px):
    """worried: remove the second pair of ears, and scratches in one eye.
    hand up: white smears on the head, cheek fur on the far side of the raised arm.
    thinking: smear on the tail. running: smudged front paws. typing and running: one iris half pale.
    all open eyes but worried: second sparkle, like everyone else."""
    fur, white = (74, 73, 73), (255, 255, 255)
    shape = px.shape[:2]

    # worried
    brow = [(98, 651), (108, 646.5), (122, 642), (140, 639), (163, 634), (185, 629)]
    brow2 = [(371, 652), (360, 647), (348, 642.5), (333, 639.5), (311, 634), (291, 629)]
    patch(px, brow + [(185, 650), (98, 654)], fur)
    patch(px, brow2 + [(291, 650), (371, 655)], fur)
    ears = polygon(shape, brow + [(183, 620), (188, 614), (199, 614), (196, 585), (194, 548), (140, 548), (96, 600), (84, 645)])
    ears |= polygon(shape, brow2 + [(294, 620), (289, 614), (277, 614), (280, 585), (283, 548), (335, 548), (378, 600),
                                    (388, 645)])
    fill(px, ears, white)
    for line in (brow, brow2, [(203, 616), (190, 616), (184.5, 621), (187, 627), (197, 632)],
                 [(274, 616), (286, 616), (292, 621), (289.5, 627), (280, 632)]):
        stroke(px, *line, width=3.5)
    figure = (px.max(axis=2) < 150) & polygon(shape, [(60, 540), (420, 540), (420, 690), (60, 690)])
    fill(px, ears & ~dilate(figure, 13), (0, 255, 0))
    patch(px, [(304, 757), (311, 757), (322, 772), (320, 778), (313, 777), (304, 765)], (74, 44, 8))
    dot(px, 312, 767, 3.5)

    # hand up
    ear = [(1308, 97), (1318, 111), (1328, 125), (1337, 141), (1343, 154), (1347, 164)]
    base = [(1280, 143), (1300, 146), (1318, 151), (1331, 158), (1347, 166)]
    tuft = [(1347, 164), (1352, 161), (1357.5, 157.5), (1360, 166), (1361, 185)]
    cheek = [(1361, 185), (1368, 203), (1375, 222), (1380, 240), (1383, 262)]
    patch(px, base + [(1340, 182), (1300, 178), (1284, 174), (1274, 160)], fur)
    patch(px, ear + [(1338, 161), (1329, 155), (1325, 141), (1319, 127), (1312, 118), (1303, 104)], fur)
    patch(px, tuft + [(1340, 200), (1328, 196), (1328, 172)], fur)
    patch(px, [(1333, 207), (1337, 197), (1343, 189), (1351, 184), (1361, 183), (1366, 196), (1371, 209)], (180, 179, 179))
    dot(px, 1377.5, 221, 3.5, fur)
    stroke(px, *base, colour=(130, 78, 36), width=2.5)
    for line in (ear, tuft, cheek):
        stroke(px, *line, width=3)
    arm = [(1419, 192), (1415, 218), (1410, 245), (1406, 268), (1403, 290), (1401, 308)]
    patch(px, arm[1:5] + [(1398, 290), (1404, 218)], fur)
    patch(px, arm[1:5] + [(1418, 283), (1428, 262), (1428, 214)], white)
    stroke(px, *arm, width=3.5)

    # thinking
    patch(px, [(826, 408), (845, 397), (857, 391), (868, 392), (876, 390), (880, 396), (870, 408), (850, 414), (830, 414)], fur)
    patch(px, [(859, 377), (871, 377), (871, 389), (862, 389), (858, 386)], (205, 204, 205))
    stroke(px, (825, 408), (836, 402), (846, 395), (854, 390), width=3)

    # running
    for paw in ([(1427, 903), (1438, 904), (1446, 908), (1451, 916), (1453, 926), (1450, 935), (1443, 943), (1434, 949),
                 (1424, 948), (1416, 930), (1418, 908)],
                [(1470, 870.5), (1478, 871), (1485, 876), (1489.5, 886), (1490, 895), (1486, 905), (1480, 912), (1473, 917),
                 (1464, 912), (1458, 895), (1462, 876)]):
        patch(px, paw, fur)
        stroke(px, *paw[:8], width=3.5)
    for line in ([(1427, 914), (1433, 914), (1439, 917)], [(1420, 927), (1426, 928), (1432, 932)],
                 [(1467, 882), (1473, 882), (1479, 886)], [(1462, 894), (1467, 894), (1473, 897)]):
        stroke(px, *line, colour=(193, 142, 92), width=3)

    # eyes
    pale = (px[..., 0] > 225) & (px[..., 2] > 70) & (px[..., 0] - px[..., 2] > 45)
    for x, y in ((311, 285), (1347, 775)):
        fill(px, pale & ellipse(shape, x, y, 32, 32), (247, 190, 50))
    for x, y in ((172, 299), (320, 299), (681, 282), (817, 318), (1202, 318), (1322, 257), (1357, 789), (1469, 770)):
        dot(px, x, y, 3.2)


def fix_hex(px):
    """worried: grey marks in the eyes."""
    for x, y in ((168, 777), (299, 778)):
        near = ellipse(px.shape[:2], x, y, 9, 7)
        fill(px, near, (74, 38, 20))


RETOUCH = dict(juniper=fix_juniper, fennel=fix_fennel, truffle=fix_truffle, birch=fix_birch, tango=fix_tango,
               frost=fix_frost, onyx=fix_onyx, hex=fix_hex)
