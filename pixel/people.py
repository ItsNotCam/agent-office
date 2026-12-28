"""The people, drawn pixel by pixel. Letters are parts, not colours, so one drawing makes everyone.

h H j: hair, its light and its shade.  s l d: skin.  t L T q: top, light, shade, darkest.  w: collar.  P p: trousers.  k: shoes.
e: eye.  m: mouth.  c: cheek.  g: glasses.  A dot is empty, and the dark edge around everything is added at the end.
"""
import numpy as np
from PIL import Image

from engine import INK, PAL, Sprite, next_to
from tiles import keep

FACE = """
...............
...............
...............
...............
...............
....ssssss.....
..ssssssssss...
..slsssssssd...
..sesssessssd..
..sesssesssdd..
..ssssssssssd..
...csmmscssd...
.....sssddd....
"""
HAIR = {  # laid over the face
    "short": """
.....hhhhhh....
...hhHHHHhhhj..
..hhHHhhhhhhhj.
.hhHhhhhhhhhhj.
.hhhhhhhhhhhhj.
.hhh..hhhhhhhj.
.h......hhhhjj.
.........hhhj..
..........hhj..
............j..
""", "curly": """
...hhh.hhh.hh..
..hHHhhHHhhhhj.
.hHhhhHhhhjhhhj
hhhhjhhhhhhhhhj
hhHhhhhjhhhhjhj
.hhhhhhhhhhhhhj
.hh.hh.hhhhjhj.
.........hhhhj.
..........hhj..
...........jj..
""", "long": """
.....hhhhhh....
...hhHHHHhhhj..
..hhHHhhhhhhhj.
.hhHhhhhhhhhhj.
.hhhhhhhhhhhhj.
.hhhh..hhhhhhj.
.hh......hhhhj.
.h........hhhj.
.h........hhhj.
.h........hhhj.
..........hhhj.
..........hhhj.
..........hhhjj
.........hhhhjj
.........hhhhj.
..........hhj..
""", "bob": """
....hhhhhhh....
..hhHHHHhhhhj..
.hhHHhhhhhhhhj.
.hHhhhhhhhhhhj.
.hhhhhhhhhhhhj.
.hhhhhhhhhhhhj.
.hhhhh...hhhhj.
.hh......hhhhj.
.h........hhhj.
.h........hhhj.
.h........hhhj.
.........hhhj..
.........jjj...
""", "bun": """
.....hhhhhh....
...hhHHHHhhhj..
..hhHHhhhhhhhj.
.hhHhhhhhhhhhj.
.hhhh..hhhhhhj.
.hh......hhhjj.
.h........hhj..
...........hj..
...........j...
""", "beard": """
.....hhhhhh....
...hhHHHHhhhj..
..hhHHhhhhhhhj.
.hhHhhhhhhhhhj.
.hhhhhhhhhhhhj.
.hh....hhhhhhj.
.........hhhjj.
.........hhhj..
...........hj..
...........hj..
..hh.....hhhj..
...hhmmhhhhj...
....hhhhhjj....
"""}
KNOT = """
..hhh.
.hHHhj
.hhhhj
..hjj.
"""
BACK = """
.....hhhhhh....
...hhhHHHHhhj..
..hhhHHhhhhhhj.
.hhhhhhhhhhhhj.
.hhhhhhhhhhhhj.
.hhhhhhhhhhhhj.
.hhhhhhhhhhhjs.
.jhhhhhhhhhhjs.
..hhhhhhhhhjss.
..jhhhhhhhjdss.
...jhhhhhjjds..
....jjjjjjdd...
......dddd.....
"""
LONG_BACK = """
..hhhhhhhhhhj..
..hhhhhhhhhhj..
...hhhhhhhhj...
...jhhhhhhjj...
....jjjjjjj....
"""
TORSO = """
....tLwwttT....
...tLtwtttTT...
..tLttttttTTT..
..tLtttttqtTT..
..tLtttttqtTT..
..ttttttttqTT..
..ssttttttqsd..
...sttttttTd...
"""
TORSO_BACK = """
....tLLtttT....
...tLLttttTT...
..tLtttttttTT..
..tLqttttqtTT..
..tLqttttqtTT..
..ttqttttqtTT..
..ssqttttqTsd..
...sttttttTd...
"""
LEGS = ["""
...PPPPPPPp....
...PPPPPPpp....
...PPPqPPpp....
...PPP.PPpp....
...PPP.PPpp....
...PPP.PPpp....
..kkkk.kkkk....
""", """
...PPPPPPPp....
...PPPPPPPp....
..PPPPqPPPpp...
..PPPp..PPpp...
.PPPp....Ppp...
.kkkp....kkk...
.kkk......kk...
""", """
...PPPPPPPp....
...PPPPPPPp....
...PPPPqPPp....
....PPPPPpp....
....PPPPPpp....
....PPPkkkp....
...kkkkkk......
"""]
SEATED = """
....tLwwttT....
...tLtwtttTT...
..tLttttttTTT..
..tLtttttqtTT..
..tttttttqttT..
..tttttttqttT..
...ttttttqtT...
..PPPPPPPPPp...
.PPPPPPPPPpp...
.PPPPqPPPPp....
.PPPp.PPPp.....
.PPPp.PPPp.....
.PPPp.PPPp.....
.PPPp.PPPp.....
.PPPp.PPPp.....
kkkk.kkkk......
"""


def grid(text):
    return text.split()


class Person:
    foot = (1, 1)
    chair = True

    def __init__(self, name, look, pose="type", frame=0, back=False, flip=False):
        self.name, self.look, self.pose, self.frame, self.back, self.flip = name, look, pose, frame, back, flip

    def extra(self):
        return {}

    def custom(self, put, x, head):
        """Another kind of head. True when it has drawn one."""

    def draw(self):
        skin, hair, top, style, glasses, open_collar = self.look[:6]
        W, H, mid, floor = 40, 56, 20, 46   # the floor point under their feet is mid, floor
        a = np.zeros((H, W, 4), np.uint8)
        dark = "navy" if top != "navy" else "black"
        ink = {"h": (hair, 3), "H": (hair, 4), "j": (hair, 2), "s": (skin, 4), "l": (skin, 5), "d": (skin, 3), "c": (skin, 3), "m": (skin, 2), "e": ("black", 0),
               "t": (top, 3), "L": (top, 4), "T": (top, 2), "q": (top, 1), "w": ("paper", 4) if open_collar else (skin, 3), "P": (dark, 2 if dark == "navy" else 3), "p": (dark, 1 if dark == "navy" else 2),
               "k": ("steel", 1), "g": ("black", 3), "x": ("glass", 2)}
        ink |= self.extra()

        def put(rows, x, y, own={}):
            for j, row in enumerate(rows):
                for i, ch in enumerate(row):
                    if ch != ".":
                        r, n = own.get(ch) or ink[ch]
                        a[y + j, x + i] = (*PAL[r][n], 255)

        sat = self.pose in ("type", "up", "rest")
        x = mid - 7
        if sat:
            y = floor - 16 - 1                       # where the shoulders start
            put(grid(SEATED), x, y)
        else:
            step = self.frame % 4
            y = floor - 15 - (step % 2 == 0)
            put(grid(LEGS[(0, 1, 0, 2)[step]]), x, y + 8)
            put(grid(TORSO_BACK if self.back else TORSO), x, y)
        head = y - 12 + (self.pose == "rest" and self.frame)
        if self.custom(put, x, head):
            pass
        elif self.back:
            put(grid(BACK), x, head)
            if style in ("long", "bob"):
                put(grid(LONG_BACK)[:5 if style == "long" else 2], x, head + 10)
            if style == "bun":
                put(grid(KNOT), x + 3, head - 3)
        else:
            face = grid(FACE)
            if self.pose == "rest":                  # eyes shut
                face[8] = face[8].replace("e", "s")
                face[9] = face[9].replace("e", "m")
            put(face, x, head)
            if glasses:
                put(["xexgxex", "xex.xex"] if self.pose != "rest" else ["xxxgxxx", "xmx.xmx"], x + 1, head + 8)
            put(grid(HAIR[style]), x, head)
            if style == "bun":
                put(grid(KNOT), x + 7, head - 3)
        if self.pose == "type":
            k = self.frame
            put(["LtT", "ttT", ".ss", ".ss"][: 4], x - 1, y + 3 + k)
            put([".ttT", "tttT", "ssT.", "ss.."], x + 5, y + 4 - k)
        elif self.pose == "rest":
            put(["ttss", ".tss"], x + 4, y + 5)
        elif self.pose == "up":
            put(["LtT", "ttT", ".ss", ".ss"], x - 1, y + 3)
            put([".ss.", "sssd", ".ssd", ".LtT", ".LtT", ".LtT", ".LtT", ".ttT", ".ttT", "tttT", "ttT.", "tT.."], x + 12, y - 9 - self.frame)
        full = a[..., 3] > 0
        around = np.zeros(full.shape, bool)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            around |= next_to(full, dy, dx, False)
        a[around & ~full] = (*[int(INK[i:i + 2], 16) for i in (1, 3, 5)], 255)
        im = Image.fromarray(a)
        if self.flip:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
            mid = W - 1 - mid
        ax, ay = mid, floor - 10
        if sat and self.chair:                       # the chair goes behind them
            s = Sprite("").box(4, 1.5, 12, 8, 1, 10, "steel", lambda f, x, y, z: -1 * ((np.floor(x) + np.floor(z)) % 2 == 0), -1)
            s.box(7, 1.6, 2, 2, 2, 9, "black", lit=1).box(3.5, 2, 9, 9, 9, 1.6, "black", lit=1).tube(8, 6.5, 2, 1, 7, "steel", lit=-1)
            s.box(3.5, 6, 0, 9, 1.2, 1.4, "black", lit=1).box(7.4, 2, 0, 1.2, 9, 1.4, "black", lit=1)
            chair, (cx, cy) = s.draw()
            both = Image.new("RGBA", im.size)
            both.paste(chair, (ax - cx, ay - cy))
            both.alpha_composite(im)
            im = both
        l, t, r, b = im.getbbox()
        return im.crop((l, t, r, b)), (ax - l, ay - t)


PEOPLE = [  # skin, hair, top, style, glasses, white collar
    ("skin1", "wood", "navy", "short", False, True), ("skin2", "black", "teal", "curly", False, False), ("skin1", "black", "plum", "long", True, False), ("skin2", "black", "steel", "beard", False, True),
    ("skin1", "amber", "moss", "bun", False, False), ("skin1", "steel", "red", "short", True, True), ("skin2", "wood", "amber", "bob", False, False), ("skin1", "red", "navy", "beard", False, False),
    ("skin1", "black", "teal", "bob", False, True), ("skin2", "black", "red", "bun", True, False), ("skin1", "oak", "steel", "curly", True, False), ("skin2", "black", "moss", "long", False, True),
    ("skin1", "wood", "navy", "long", False, True), ("skin2", "steel", "moss", "curly", True, False), ("skin1", "black", "amber", "short", False, False), ("skin2", "wood", "teal", "beard", False, True),
    ("skin1", "steel", "steel", "bun", False, False), ("skin1", "red", "black", "bob", True, False), ("skin2", "black", "plum", "long", False, True), ("skin1", "black", "red", "curly", False, False),
    ("skin2", "steel", "teal", "short", False, False), ("skin1", "steel", "steel", "beard", True, True), ("skin1", "red", "black", "bun", False, False), ("skin2", "black", "plum", "bob", False, False),
    ("skin1", "black", "red", "long", False, True), ("skin2", "black", "navy", "curly", True, False), ("skin1", "steel", "moss", "short", False, False), ("skin1", "red", "amber", "beard", False, True),
    ("skin2", "wood", "plum", "bun", False, False), ("skin1", "oak", "red", "bob", True, False), ("skin1", "red", "amber", "short", False, False), ("skin2", "black", "teal", "beard", True, True),
    ("skin1", "oak", "steel", "bun", False, False), ("skin2", "wood", "black", "bob", False, False), ("skin1", "steel", "moss", "long", False, True), ("skin1", "red", "amber", "curly", True, False),
    ("skin2", "wood", "teal", "short", False, False), ("skin1", "oak", "steel", "beard", False, True), ("skin2", "black", "black", "bun", False, False), ("skin1", "amber", "plum", "bob", True, False)]


class Face:
    """The head and shoulders of someone at a desk, for lists."""
    foot = (1, 1)

    def __init__(self, name, person):
        self.name, self.person = name, person
        person.chair = False

    def draw(self):
        im, (ax, ay) = self.person.draw()
        return im.crop((ax - 8, ay - 22, ax + 10, ay - 4)), (0, 0)


def everyone(kind, name, look):
    keep(Face(f"{name}-face", kind("", look)))
    for k in (0, 1):
        for pose in ("type", "up", "rest"):
            keep(kind(f"{name}-{pose}-{k}", look, pose, k))
    for k in range(4):
        for way, back, flip in (("dl", False, False), ("dr", False, True), ("ur", True, False), ("ul", True, True)):
            keep(kind(f"{name}-walk-{way}-{k}", look, "walk", k, back, flip))


for i, look in enumerate(PEOPLE):
    everyone(Person, f"p{i}", look)


# ---------- the cast as coworkers: an animal's head, a person's clothes ----------
# f F r: fur, its light and its shade.  b: muzzle.  i: inside the ear.  n: nose.  y: markings.

HEADS = {
    "cat": """
.f.........f...
.ff.......ff...
.fif.....fif...
.fffffffffffr..
fFFffffffffffr.
fFfffffffffffr.
ffffffffffffrr.
ffeffffefffffr.
ffeffffefffrrr.
fcbbnnbbcffrr..
.fbbmmbbffrrr..
..fffffffrrr...
""", "fox": """
.y.........y...
.yf.......fy...
.fif.....fiff..
.ffffffffffffr.
fFFffffffffffr.
fFfffffffffffr.
ffffffffffffrr.
bfeffffefffbrr.
bbebbbbebbbbr..
bbbbnnbbbbbr...
.bbbbbbbbbr....
...bbbbbb......
""", "panda": """
.bb.......bb...
bbib.....bibb..
bbfffffffffbb..
.fFFfffffffffr.
fFbbfffbbfffffr
ffffffffffffffr
ffeffffeffffrr.
bbebbbbebbffrr.
bbbbnnbbyffrr..
.bbbbbbyfrrr...
..yybbyyrr.....
...............
""", "otter": """
...............
....ffffff.....
.ffffFFfffffff.
.fiFFffffffifr.
.fFfffffffffrr.
.ffffffffffffr.
.feffffefffffr.
.feffffeffffrr.
bbbnnnbbbfffrr.
bbbbnbbbbffrr..
.bbbbbbbbrrr...
..bbbbbbrr.....
""", "axolotl": """
...............
y...ffffff...y.
.yyfFFfffffyy..
..fFFfffffffy.y
yyfFfffffffryy.
..fffffffffry..
yyeffffefffryyy
..effffefffry..
.ycfmmfcffrryy.
..ffffffffrr..y
...ffffffrr....
...............
"""}
WORN = {  # (rows, across, down) from the head's corner
    "chef": (["..xxxx..", ".xxxxxx.", "xxxxxxo.", "xxxxxoo.", ".ooooo.."], 3, -2, {"x": ("paper", 5), "o": ("steel", 5)}),
    "hardhat": (["...yyyy...", "..yYYyyyo.", ".yYyyyyyoo", "yyyyyyyyyooo"], 1, 0, {"y": ("amber", 3), "Y": ("amber", 4), "o": ("amber", 2)}),
    "leaf": ([".y.", "yYy", ".y."], 9, 1, {"y": ("leaf", 3), "Y": ("leaf", 5)}),
    "bucket": (["...yyyyy...", "..yYYyyyo..", "..yYyyyyo..", ".ooooooooo.", "yyyyyyyyyyoo"], 1, 0, {"y": ("red", 3), "Y": ("red", 4), "o": ("red", 2)}),
    "flowers": (["y.Y.o.y.Y", "YyoYyoYyo"], 2, 2, {"y": ("pink", 4), "Y": ("amber", 4), "o": ("plum", 4)}),
    "gradcap": (["....yyyy....", "..yyyyyyyy..", "yyyyyyyyyyyy", "...yyyyyy.o.", "..........o."], 1, -1, {"y": ("navy", 2), "o": ("amber", 3)}),
    "bowtie": (["y.y", "yoy", "y.y"], 4, 12, {"y": ("red", 3), "o": ("red", 1)}),
    "pearls": (["x.x.x"], 3, 12, {"x": ("paper", 5)}),
    "scarf": (["yyyyyyyyo", ".yYyyyoo.", "..yo....."], 2, 11, {"y": ("amber", 3), "Y": ("amber", 4), "o": ("amber", 2)}),
    "headphones": (["..yyyyyyyyy..", ".y.........y.", "...........oo", "...........oo", "...........oo"], 1, 2, {"y": ("teal", 3), "o": ("teal", 4)}),
    "sweatband": (["yyyyyyyyyyyy", "oooooooooooo"], 1, 4, {"y": ("red", 3), "o": ("red", 2)}),
    "round": (["yyyyyyyy.", "y..yy..yy", "yyyyyyyy."], 1, 5, {"y": ("black", 0)}),
    "beret": (["...yyyyy...", ".yyYYyyyyy.", "yyYyyyyyyoo", ".ooooooooo."], 2, 0, {"y": ("plum", 4), "Y": ("plum", 5), "o": ("plum", 3)}),
    "bandana": (["...yyyyy...", ".yyyyxyyyo.", "yyxyyyyyyoo", ".........oy"], 2, 0, {"y": ("sky", 3), "x": ("amber", 4), "o": ("sky", 1)}),
    "visor": (["yyyyyyyyyyyo", "oooooooo...."], 0, 4, {"y": ("leaf", 4), "o": ("leaf", 2)}),
    "cateye": (["y......y.", "yyyyyyyyy", "y..yy..y.", ".yy..yy.."], 1, 5, {"y": ("red", 2)}),
    "flatcap": (["...yyyyyy..", ".yyYYyyyyo.", "yyYyyyyyyoo", "ooooooo...."], 1, 0, {"y": ("steel", 3), "Y": ("steel", 4), "o": ("steel", 2)}),
    "dots": (["yxyyyxyyyxyo", "yyyxyyyxyyoo"], 1, 2, {"y": ("red", 3), "x": ("paper", 5), "o": ("red", 2)}),
    "snorkel": (["..........oo", "..........oo", "yyyyyyyyyyoo", "y..yyy..y.oo", "yyyyyyyyy.oo"], 1, 3, {"y": ("navy", 3), "o": ("amber", 3)}),
    "beanie": (["....oo.....", "..yyyyyyy..", ".yYYyyyyyy.", "yyYyyyyyyyo", "ooooooooooo"], 2, -2, {"y": ("amber", 2), "Y": ("amber", 3), "o": ("amber", 1)}),
    "greenbeanie": (["....oo.....", "..yyyyyyy..", ".yYYyyyyyy.", "yyYyyyyyyyo", "ooooooooooo"], 2, -2, {"y": ("leaf", 3), "Y": ("leaf", 4), "o": ("leaf", 2)}),
    "sailor": (["..xxxxxx..", ".xxxxxxxxo", "xyyyyyyyyo", ".xxxxxxoo."], 2, 0, {"x": ("paper", 5), "o": ("steel", 5), "y": ("navy", 3)}),
    "shades": (["yyyyyyyyy", "yYyyyYyy.", ".yy..yy.."], 1, 6, {"y": ("black", 0), "Y": ("black", 5)}),
    "rainhat": (["...yyyyy....", "..yYYyyyo...", ".yYyyyyyyo..", "yyyyyyyyyyoo", "oooooooooooo"], 1, -1, {"y": ("amber", 4), "Y": ("amber", 5), "o": ("amber", 3)}),
    "neck": (["yxyxyxyxo", ".xyxyxoo.", "...yo...."], 2, 11, {"y": ("red", 3), "x": ("paper", 5), "o": ("red", 2)}),
    "goggles": (["oyyyoyyyoooo", "oxxxoxxxo...", ".ooo.ooo...."], 1, 2, {"y": ("glass", 3), "x": ("glass", 2), "o": ("wood", 2)}),
    "earmuffs": (["..oooooooo..", ".o........o.", "..........yy", "..........yY", "..........yy"], 1, 2, {"y": ("pink", 3), "Y": ("pink", 5), "o": ("steel", 3)}),
    "headset": (["..oooooooo..", ".o........o.", "..........yy", "..........yy", ".........o..", "......ooo..."], 1, 2, {"y": ("black", 2), "o": ("black", 1)}),
    "straw": (["....yyyyy...", "...yYYyyyo..", "...ooooooo..", ".yYYyyyyyyyo", "..oooooooo.."], 1, -1, {"y": ("oak", 5), "Y": ("amber", 5), "o": ("red", 2)}),
    "monocle": (["yyyy", "y..y", "yyyy", "...y", "...y"], 4, 5, {"y": ("amber", 4)}),
    "cap": (["....yyyyy..", "..yyYYyyyo.", ".yyYyyyyyoo", "yyyyyyyyyoo", "ooooo......"], 1, 0, {"y": ("sky", 2), "Y": ("sky", 3), "o": ("sky", 1)}),
    "bowler": (["...yyyyyy...", "..yYYyyyyo..", "..yYyyyyyo..", "..oooooooo..", "yyyyyyyyyyyo"], 1, -1, {"y": ("black", 2), "Y": ("black", 4), "o": ("red", 2)}),
    "mushroom": (["...yyyyyy...", ".yyyxxyyyyo.", "yxyyxxyyxyyo", "yyyyyyyyyyoo", "..xxxxxxx..."], 1, -1, {"y": ("red", 3), "x": ("paper", 5), "o": ("red", 2)}),
    "fishing": (["...yyyyy...", "..yYYyyyo..", "..yyxyyxo..", ".ooooooooo.", "yyyyyyyyyyoo"], 1, 0, {"y": ("moss", 4), "Y": ("moss", 5), "o": ("moss", 2), "x": ("amber", 4)}),
    "party": ([".....x.....", "....yo.....", "...yyyo....", "...xxxx....", "..yyyyyo...", "..yxxxxo..."], 2, -3, {"y": ("teal", 4), "x": ("amber", 4), "o": ("teal", 2)}),
    "crown": (["y..y..y..y", "yy.yy.yy.y", "yYyyxyyYyo", "oooooooooo"], 2, -1, {"y": ("steel", 5), "Y": ("paper", 5), "x": ("red", 3), "o": ("steel", 3)}),
    "tophat": (["..yyyyyyyy..", "..yYYyyyyo..", "..yYyyyyyo..", "..yYyyyyyo..", "..xxxxxxxx..", "yyyyyyyyyyyo"], 1, -3, {"y": ("navy", 1), "Y": ("navy", 3), "x": ("plum", 4), "o": ("navy", 0)}),
    "wizard": ([".......yy...", ".....yyyo...", "....yYyyo...", "...yYxyyyo..", "..yyyyyxyo..", "oyyyyyyyyyoo"], 1, -4, {"y": ("navy", 3), "Y": ("navy", 4), "x": ("amber", 4), "o": ("navy", 2)})}


class Coworker(Person):
    """look: fur, muzzle, clothes, kind, markings, collar, worn, and how much darker or lighter the fur is"""
    def extra(self):
        fur, muzzle, _, _, mark, _, worn, lit = self.look
        a = {"f": (fur, 3 + lit), "F": (fur, min(5, 4 + lit)), "r": (fur, 2 + lit), "b": muzzle, "y": mark, "i": ("pink", 3), "n": ("black", 1), "m": ("black", 3), "c": ("pink", 3),
             "s": (fur, 3 + lit), "d": (fur, 2 + lit), "l": (fur, min(5, 4 + lit))}
        if self.look[5] is False:
            a["w"] = a["f"]
        return a

    def custom(self, put, x, head):
        rows = grid(HEADS[self.look[3]])
        if self.back:
            rows = [r.translate(str.maketrans("ebnmci", "ffffff")) for r in rows]
        elif self.pose == "rest":
            rows = [r.replace("e", "f") if k in (6, 8) or (k == 7 and "e" in rows[8]) else r.replace("e", "m") for k, r in enumerate(rows)]
        put(rows, x, head)
        if self.look[6]:
            art, dx, dy, own = WORN[self.look[6]]
            if not (self.back and self.look[6] in ("bowtie", "pearls")):
                put(art, x + dx, head + dy, own)
        return True


CREW = {
    "tonkachi": ("paper", ("paper", 5), "navy", "cat", ("oak", 4), True, "chef", 1), "kugi": ("black", ("paper", 5), "steel", "cat", ("black", 2), True, "bowtie", 0),
    "nomi": ("black", ("black", 4), "teal", "cat", ("black", 2), False, "scarf", 0), "penchi": ("paper", ("paper", 5), "moss", "cat", ("amber", 3), False, "headphones", 1),
    "pearl": ("pink", ("pink", 5), "plum", "axolotl", ("pink", 2), False, "pearls", 1), "charlie": ("sky", ("sky", 5), "amber", "axolotl", ("sky", 2), False, "hardhat", 0),
    "brook": ("wood", ("oak", 5), "teal", "otter", ("wood", 2), True, "bucket", 0), "maple": ("red", ("paper", 5), "moss", "panda", ("wood", 1), True, "leaf", 0),
    "juniper": ("amber", ("paper", 5), "plum", "fox", ("wood", 1), True, "flowers", -1), "fennel": ("oak", ("paper", 5), "red", "fox", ("oak", 2), False, "gradcap", 1),
    "bane": ("amber", ("amber", 5), "steel", "cat", ("amber", 1), True, "sweatband", 0), "yasuri": ("steel", ("steel", 5), "navy", "cat", ("steel", 2), True, "round", 0),
    "kanna": ("oak", ("wood", 2), "plum", "cat", ("wood", 1), False, "beret", 2), "otis": ("amber", ("amber", 5), "moss", "axolotl", ("amber", 2), True, "visor", 1),
    "maude": ("plum", ("plum", 5), "teal", "axolotl", ("plum", 2), True, "cateye", 1), "walter": ("moss", ("moss", 5), "wood", "axolotl", ("moss", 2), True, "flatcap", 1),
    "dot": ("paper", ("paper", 5), "red", "axolotl", ("pink", 3), False, "dots", 1), "gus": ("teal", ("teal", 5), "navy", "axolotl", ("teal", 2), False, "snorkel", 1),
    "inky": ("black", ("black", 5), "teal", "axolotl", ("red", 2), False, "beanie", 1), "pebble": ("steel", ("paper", 5), "sky", "otter", ("steel", 2), False, "scarf", 1),
    "kelp": ("wood", ("oak", 4), "steel", "otter", ("wood", 1), False, "greenbeanie", -1), "skipper": ("oak", ("paper", 5), "navy", "otter", ("oak", 2), True, "sailor", 0),
    "marina": ("wood", ("oak", 5), "red", "otter", ("wood", 2), True, "shades", 1), "ripple": ("amber", ("paper", 5), "sky", "otter", ("oak", 2), False, "rainhat", -1),
    "cove": ("black", ("oak", 5), "steel", "otter", ("black", 1), False, "neck", 0), "drift": ("oak", ("paper", 5), "wood", "otter", ("oak", 3), True, "goggles", 1),
    "chai": ("wood", ("paper", 5), "sky", "panda", ("wood", 1), False, "earmuffs", 1), "ember": ("red", ("paper", 5), "steel", "panda", ("wood", 0), True, "headset", -1),
    "sorrel": ("amber", ("paper", 5), "moss", "panda", ("wood", 2), True, "straw", -1), "rooibos": ("red", ("oak", 5), "navy", "panda", ("wood", 0), True, "monocle", 0),
    "saffron": ("amber", ("paper", 5), "plum", "panda", ("wood", 2), False, "", 0), "paprika": ("red", ("paper", 5), "teal", "panda", ("wood", 1), False, "cap", 1),
    "clove": ("wood", ("oak", 5), "steel", "panda", ("black", 1), True, "bowler", 0), "truffle": ("wood", ("oak", 5), "moss", "fox", ("wood", 1), False, "mushroom", 0),
    "birch": ("steel", ("paper", 5), "moss", "fox", ("steel", 1), True, "fishing", 0), "tango": ("amber", ("paper", 5), "pink", "fox", ("amber", 1), False, "party", 1),
    "frost": ("paper", ("paper", 5), "sky", "fox", ("steel", 3), True, "crown", 1), "onyx": ("black", ("steel", 4), "red", "fox", ("steel", 4), True, "tophat", 0),
    "hex": ("plum", ("plum", 5), "navy", "fox", ("plum", 1), False, "wizard", 0),
    "hake": ("paper", ("paper", 5), "steel", "cat", ("sky", 3), True, "bandana", 1)}
for name, look in CREW.items():
    everyone(Coworker, f"a-{name}", look)


# ---------- robots ----------

BOT = """
.......a.......
.......r.......
..bbbbbbbbbb...
.bBBbbbbbbbbr..
bBvvvvvvvvbbrr.
bbvvvvvvvvvbrr.
abvavvvavvvbraa
abvavvvavvvbraa
bbvvvvvvvvvbrr.
bbvvaaavvvbrrr.
.bbbbbbbbbrrr..
..rrrrrrrrrr...
"""


class Robot(Person):
    """look: ..., accent colour last"""
    def extra(self):
        a = self.look[6]
        return {"a": (a, 4), "b": ("paper", 4), "B": ("paper", 5), "r": ("steel", 4), "v": ("navy", 1), "s": ("steel", 4), "d": ("steel", 3), "l": ("paper", 5), "w": (a, 4),
                "t": ("paper", 4), "L": ("paper", 5), "T": ("steel", 4), "q": ("steel", 3), "P": ("steel", 3), "p": ("steel", 2), "k": (a, 2)}

    def custom(self, put, x, head):
        rows = grid(BOT)
        if self.back:
            rows = [r if k < 2 else r.replace("v", "b").replace("a", "b") for k, r in enumerate(rows)]
        elif self.pose == "rest":
            rows[6] = rows[6].replace("vavvvav", "vvvvvvv")
            rows[7] = rows[7].replace("vavvvav", "aaavaaa")
        put(rows, x, head)
        return True


for i, a in enumerate(("amber", "red", "teal", "pink", "plum", "sky", "leaf", "amber", "red", "teal", "plum")):
    everyone(Robot, f"r{i}", ("steel", "steel", "steel", "", False, False, a))
