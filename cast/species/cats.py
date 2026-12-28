"""Cats: who they are, and fixes for small faults in their sheets (coordinates are pixels in the sheet)."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from masks import components, dilate, ellipse, fill, paint_runs

SHEETS = Path(__file__).resolve().parents[1] / "sheets"
GREEN, WHITE = np.array([0, 255, 0.]), np.array([255, 255, 255.])

MASCOTS = [
    dict(id="tonkachi", name="Tonkachi", species="cat", item="chef hat", key="green"),
    dict(id="nomi", name="Nomi", species="cat", item="yellow scarf", key="green"),
    dict(id="kugi", name="Kugi", species="cat", item="red bow tie", key="green"),
    dict(id="penchi", name="Penchi", species="cat", item="teal headphones", key="green"),
    dict(id="bane", name="Bane", species="cat", item="sweatband", key="green"),
    dict(id="yasuri", name="Yasuri", species="cat", item="round glasses", key="green"),
    dict(id="kanna", name="Kanna", species="cat", item="lilac beret", key="green"),
    dict(id="hake", name="Hake", species="cat", item="paint-splashed bandana", key="green"),
]


# ---------- brushes ----------

def blend(px, cover, colour):
    px[:] = px * (1 - cover[..., None]) + np.asarray(colour, float) * cover[..., None]


def draw(px, points, colour, width=None):
    """A filled shape with smooth edges, or a line if it has a width."""
    pts = np.array(points, float)
    pad = (width or 0) + 2
    x0, y0 = np.floor(pts.min(axis=0) - pad).astype(int)
    x1, y1 = np.ceil(pts.max(axis=0) + pad).astype(int)
    im = Image.new("L", ((x1 - x0) * 4, (y1 - y0) * 4))
    path = [tuple(p) for p in (pts - (x0, y0)) * 4 + 2]
    if width:
        ImageDraw.Draw(im).line(path, fill=255, width=round(width * 4), joint="curve")
    else:
        ImageDraw.Draw(im).polygon(path, fill=255)
    cover = np.asarray(im.resize((x1 - x0, y1 - y0), Image.BOX), float) / 255
    blend(px[y0:y1, x0:x1], cover, colour)


def disc(shape, cx, cy, rx, ry):
    """An ellipse as smooth coverage, 0 to 1."""
    yy, xx = np.mgrid[:shape[0], :shape[1]]
    return np.clip((1 - np.hypot((xx - cx) / rx, (yy - cy) / ry)) * min(rx, ry) + .5, 0, 1)


def spill(px):
    return px[..., 1] - np.maximum(px[..., 0], px[..., 2])


def even_border(px, box, reach=14):
    """Make the white sticker border as wide as everywhere else. The box must hold no fur further than reach from a line."""
    cell = px[box]
    art = (cell.min(axis=2) < 215) & (spill(cell) < 15)
    near = dilate(art, reach)
    fill(cell, near & ~dilate(art, 2) & (spill(cell) > 8), WHITE)
    fill(cell, ~near, GREEN)


def lighten_strokes(px, box):
    """Recolour dark-brown strokes on black fur in the light tan of Nomi's mouth."""
    eye = px[box]
    fur = np.median(eye.reshape(-1, 3), axis=0)
    w = np.clip((eye[..., 0] - eye[..., 2] - 8) / 55, 0, 1)[..., None]
    px[box] = np.where(w > 0, fur * (1 - w) + np.array([222, 158, 92.]) * w, eye)


# ---------- fixes ----------

def fix_tonkachi(px):
    """typing: a stray dash and a faint broken stroke under the chin."""
    box = np.zeros(px.shape[:2], bool)
    box[380:393, 232:260] = True
    box[379:390, 172:206] = True
    fill(px, box, np.median(px[395:400, 235:255].reshape(-1, 3), axis=0))


def fix_nomi(px):
    """thinking: the right pupil was smudged, so copy the clean left eye over it.
    cheering: closed eyes were dark brown on black fur, so use the lighter mouth colour."""
    dx, dy = 134, -58
    shape = px.shape[:2]
    ys, xs = np.nonzero(ellipse(shape, 678, 273.5, 38, 37))
    pink = (px[..., 0] > 225) & (px[..., 2] > 115) & (px[..., 0] - px[..., 1] > 55)
    blush = np.zeros(shape, bool)
    for cx, cy in ((666, 319), (850, 239)):
        spots = components(pink & ellipse(shape, cx, cy, 30, 28))
        blush |= dilate(paint_runs(shape, spots[0]), 1)
    ok = ~blush[ys + dy, xs + dx] & ~blush[ys, xs]
    px[ys[ok] + dy, xs[ok] + dx] = px[ys, xs][ok]

    for box in (np.s_[692:733, 645:722], np.s_[692:736, 788:866]):
        lighten_strokes(px, box)


def fix_kugi(px):
    """The sheet came back transparent instead of green, so put the green in.
    worried, cheering: brows and closed eyes were dark brown on black fur, as on Nomi.
    hand up, worried, cheering: a nose that the other poses don't have."""
    alpha = np.asarray(Image.open(SHEETS / "kugi.png").getchannel("A"), float)
    blend(px, 1 - np.clip(alpha / 250, 0, 1), GREEN)
    for box in (np.s_[643:671, 176:216], np.s_[643:671, 288:326], np.s_[692:734, 646:722], np.s_[692:734, 787:864]):
        lighten_strokes(px, box)
    for cx, cy in ((1257.5, 251), (250, 741), (755, 731)):
        nose = ellipse(px.shape[:2], cx, cy, 10, 7)
        fill(px, nose, np.median(px[dilate(nose, 2) & ~nose], axis=0))


def fix_penchi(px):
    """hand up: a scribble in the border above the paw; the black ear was half pink.
    running: the orange ear had scratches and no pink inside.
    Grey shine on the black ears, gaps in the outline of the tail, and blush that was paler in three poses."""
    line, orange, pink = (66, 34, 12), (246, 164, 61), (253, 168, 161)
    draw(px, [(1403, 91), (1433, 91), (1433, 143.5), (1415, 143.5), (1403, 114)], WHITE)
    even_border(px, np.s_[52:185, 1345:1475])

    for shape, black in (
            ([(1317, 92), (1343, 68), (1353, 60.5), (1360, 60.5), (1368, 69), (1382, 86), (1391, 102), (1395, 112), (1382, 112),
              (1376, 100), (1369, 89), (1364, 83), (1359, 81), (1352, 84), (1345, 93), (1340, 102), (1334, 104), (1318, 95)], (84, 83, 81)),
            ([(325, 124), (337, 116), (361, 108), (367, 107), (367, 120), (359, 127), (347, 133.5), (337, 139), (325, 134)], (97, 94, 92)),
            ([(913, 209), (920, 221), (918, 225), (907, 224), (906, 220), (910, 214)], (92, 91, 89)),
            ([(825, 611), (837, 604.5), (851, 599), (877, 594), (877, 606), (862, 613), (850, 618), (837, 622), (825, 616)], (97, 94, 92)),
            ([(1406, 613), (1414, 606.5), (1421, 603.5), (1427, 601), (1427, 619.5), (1407, 614.5)], (106, 102, 100))):
        draw(px, shape, black)
    for edge in ([(1318.5, 89.5), (1331, 77.5), (1343, 66.5), (1351, 60.5), (1356, 59)],
                 [(325, 122.5), (337, 115), (349, 110.3), (361, 106.9), (367, 105.5)],
                 [(825, 608.8), (837, 602.8), (851, 597.8), (875, 593.4)]):
        draw(px, edge, line, 5.5)
    draw(px, [(1388.5, 95.5), (1392.5, 102.5), (1395.5, 109)], line, 4)

    draw(px, [(1243, 640), (1286, 640), (1290, 646), (1277, 653.5), (1269, 659.5), (1257, 673.5), (1246, 691.5), (1239, 704),
              (1231, 704), (1210, 702), (1209, 660), (1214, 632), (1220, 627)], orange)
    draw(px, [(1222, 640), (1269, 658.5), (1257, 673), (1246, 691), (1239.5, 703.5), (1229, 703), (1223, 688), (1220.5, 670), (1220.5, 652)], pink)

    draw(px, [(356, 378), (362, 371.5), (370, 369), (379, 365), (389, 363), (400, 359), (410, 353), (418, 345)], line, 4.5)
    draw(px, [(855, 383.5), (862, 380.5), (868, 375.5), (874, 371.5), (878, 370)], line, 4.5)

    fur, strong, hatch = np.array([255, 251, 242.]), np.array([253, 179, 172.]), np.array([240, 122, 118.])
    for spot in ((1180, 311, 29, 21), (1360, 280, 22, 22), (657, 769, 28, 20), (841, 769, 28, 20), (1291, 812, 28, 21), (1457, 792, 25, 21)):
        where = ellipse(px.shape[:2], *spot) & (px[..., 0] > 236)
        red = (px[..., 0] - px[..., 1])[where][:, None]
        tint = fur + (strong - fur) * np.clip((red - 5) / 27, 0, 1)
        px[where] = tint + (hatch - tint) * np.clip((red - 48) / 50, 0, 1)


def fix_bane(px):
    """typing: a faded edge on the sweatband. thinking, hand up: faded ear outlines and a ragged border.
    thinking: a doubled line on the resting paw. worried, cheering: specks next to the border."""
    line = (117, 66, 14)
    draw(px, [(205, 231.8), (253, 230.8), (291, 232), (319, 233.2)], line, 4.5)
    draw(px, [(567.5, 166), (568, 178), (570, 189), (573, 200), (577, 214), (579.5, 221)], line, 5)
    draw(px, [(601, 150), (618, 148.6), (635, 149.4)], line, 4.5)
    draw(px, [(1148, 99), (1168, 105), (1187, 111.6)], line, 4.5)
    draw(px, [(792, 417), (792, 408), (799, 403.5), (809, 402.5), (805, 408.5), (797.5, 415.5)], np.median(px[418:424, 780:790].reshape(-1, 3), axis=0))
    for box in (np.s_[100:225, 545:760], np.s_[70:185, 1085:1300], np.s_[690:760, 425:470], np.s_[950:990, 790:875], np.s_[530:625, 590:720]):
        even_border(px, box)


def fix_yasuri(px):
    """worried, running: stray lashes. Sitting: the tail had no rings, but running it does."""
    for box, eye in ((np.s_[718:736, 152:169], (186.3, 743.2, 28.3, 29.2)), (np.s_[718:739, 328:354], (317.5, 745.4, 28.1, 29.2)),
                     (np.s_[705:722, 1450:1465], (1439.7, 741.5, 22.7, 31.5))):
        cell = px[box]
        cover = disc(px.shape, *eye)[box]
        cell[cover < 1] = np.median(cell[(cover == 0) & (cell.min(axis=2) > 170)], axis=0)
        blend(cell, cover, (87, 46, 5))

    for ax, ay, bx, by in ((369.4, 396.4, 409.4, 414.4), (834.4, 404, 870.4, 424), (1386.2, 406.4, 1423.4, 423.2),
                           (366.2, 891, 403.2, 908.6), (866, 892.4, 903, 909.8)):
        a, b = np.array([ax, ay]), np.array([bx, by])
        along = (b - a) / np.hypot(*(b - a))
        down = np.array([-along[1], along[0]])
        window = np.s_[int(ay) - 25:int(ay) + 65, int(ax) - 12:int(bx) + 12]
        cell = px[window]
        grey = (cell.max(axis=2) - cell.min(axis=2) < 14) & (abs(cell.mean(axis=2) - 197) < 14)
        sx, sy = (a + b) / 2 + 9 * down - (window[1].start, window[0].start)
        tail = next(c for c in components(grey) if any(y == int(sy) and x0 <= sx < x1 for y, x0, x1 in c))
        ring = np.zeros((*px.shape[:2], 1))
        draw(ring, [a + 14 * down - 25 * along, b + 14 * down + 25 * along, b + 28 * down + 25 * along, a + 28 * down - 25 * along], (1,))
        cover = ring[window][..., 0] * dilate(paint_runs(grey.shape, tail), 2)
        blend(cell, cover, cell * np.array([.707, .742, .78]))


def fix_kanna(px):
    """a second bump in the sticker border next to the stub of the beret."""
    for box in (np.s_[20:75, 230:312], np.s_[70:110, 800:846], np.s_[530:580, 215:262], np.s_[525:575, 735:780], np.s_[545:590, 1285:1322]):
        even_border(px, box)


def fix_hake(px):
    """Green paint dots would be keyed out, so make them coral. worried: turn the smile into a frown.
    running: a stray curl behind the hind paw. Second highlights that had melted into the edge of the eye."""
    brown, coral = np.array([87, 48, 14.]), np.array([246, 96, 88.])
    shape = px.shape[:2]
    inside = ~dilate(spill(px) > 150, 4)
    for cx, cy in ((300.7, 155.3), (758.7, 146), (1292, 145.3), (286.7, 644), (801.3, 636.7), (1388, 653.3)):
        dot = ellipse(shape, cx, cy, 11, 11)
        w = np.where(dot, np.clip(spill(px) / 80, 0, 1), 0)
        fill(px, dot & (w > .02), WHITE)
        blend(px, w, coral)
    tint = inside & (spill(px) > 6)
    fill(px, tint & (px[..., 1] < 150), brown)
    fill(px, dilate(tint & (px[..., 1] >= 150), 2) & (px.min(axis=2) > 150), WHITE)

    px[770:791, 226:284] = px[770:791, 226:284][::-1].copy()
    draw(px, [(1112, 916), (1133, 916), (1133, 944), (1112, 944)], WHITE)
    even_border(px, np.s_[890:960, 1090:1134])

    for box, eye in ((np.s_[263:286, 334:356], (334.3, 258.7, 24.4, 25.9)), (np.s_[293:308, 680:698], (698.4, 282.7, 24.1, 25.6)),
                     (np.s_[273:290, 1186:1203], (1205, 263.4, 24, 25.4)), (np.s_[241:257, 1344:1362], (1337.7, 238.4, 24.2, 25.6)),
                     (np.s_[753:773, 324:348], (323.5, 753.2, 24.4, 25.4)), (np.s_[773:792, 1298:1313], (1316.5, 766.8, 23.3, 24.8))):
        cell = px[box]
        blend(cell, disc(px.shape, *eye)[box], np.median(cell[cell.max(axis=2) < 115], axis=0))
    for cx, cy, r in ((207, 269, 4), (346, 268, 4), (711.4, 286, 4), (839.5, 244, 4.5), (1196, 276, 4), (1350, 248, 4), (194.8, 766.4, 5.5),
                      (186, 773, 2.8), (334.5, 763, 5.5), (316, 764, 2.8), (1307, 780, 4), (1444, 756.5, 3.5)):
        blend(px, disc(px.shape, cx, cy, r, r), WHITE)


RETOUCH = dict(tonkachi=fix_tonkachi, nomi=fix_nomi, kugi=fix_kugi, penchi=fix_penchi, bane=fix_bane,
               yasuri=fix_yasuri, kanna=fix_kanna, hake=fix_hake)
