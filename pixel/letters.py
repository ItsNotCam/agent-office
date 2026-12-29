"""The page's own lettering, drawn here a pixel at a time and written as fonts: python3 pixel/letters.py

A letter is seven pixels tall and ten pixels of the drawing make one em, so a size of 20px shows each pixel as 2 by 2.
"Office Pixel" is the everyday one. "Office Small" is three wide and five tall, for a number inside a ring or a badge.
"""
import os
import struct

UP, DOWN, DOT = 8, 2, 100  # pixels above and below the line, and units of the font in one pixel

# Each letter's rows from the top, `#` for ink. A number in front says how many rows below the capitals' top it starts.
TALL = {
    "A": ".###. #...# #...# ##### #...# #...# #...#", "B": "####. #...# #...# ####. #...# #...# ####.", "C": ".###. #...# #.... #.... #.... #...# .###.",
    "D": "####. #...# #...# #...# #...# #...# ####.", "E": "##### #.... #.... ####. #.... #.... #####", "F": "##### #.... #.... ####. #.... #.... #....",
    "G": ".###. #...# #.... #.### #...# #...# .###.", "H": "#...# #...# #...# ##### #...# #...# #...#", "I": "### .#. .#. .#. .#. .#. ###",
    "J": "..### ...#. ...#. ...#. ...#. #..#. .##..", "K": "#...# #..#. #.#.. ##... #.#.. #..#. #...#", "L": "#.... #.... #.... #.... #.... #.... #####",
    "M": "#...# ##.## #.#.# #.#.# #...# #...# #...#", "N": "#...# ##..# ##..# #.#.# #..## #..## #...#", "O": ".###. #...# #...# #...# #...# #...# .###.",
    "P": "####. #...# #...# ####. #.... #.... #....", "Q": ".###. #...# #...# #...# #.#.# #..#. .##.#", "R": "####. #...# #...# ####. #.#.. #..#. #...#",
    "S": ".###. #...# #.... .###. ....# #...# .###.", "T": "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..", "U": "#...# #...# #...# #...# #...# #...# .###.",
    "V": "#...# #...# #...# #...# .#.#. .#.#. ..#..", "W": "#...# #...# #...# #.#.# #.#.# ##.## #...#", "X": "#...# #...# .#.#. ..#.. .#.#. #...# #...#",
    "Y": "#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..", "Z": "##### ....# ...#. ..#.. .#... #.... #####",
    "a": "2 .##. ...# .### #..# .###", "b": "#... #... ###. #..# #..# #..# ###.", "c": "2 .### #... #... #... .###", "d": "...# ...# .### #..# #..# #..# .###",
    "e": "2 .##. #..# #### #... .###", "f": ".## #.. ### #.. #.. #.. #..", "g": "2 .### #..# #..# #..# .### ...# .##.", "h": "#... #... ###. #..# #..# #..# #..#",
    "i": "# . # # # # #", "j": ".# .. .# .# .# .# .# .# #.", "k": "#... #... #..# #.#. ##.. #.#. #..#", "l": "#. #. #. #. #. #. .#",
    "m": "2 ##.#. #.#.# #.#.# #.#.# #.#.#", "n": "2 ###. #..# #..# #..# #..#", "o": "2 .##. #..# #..# #..# .##.", "p": "2 ###. #..# #..# #..# ###. #... #...",
    "q": "2 .### #..# #..# #..# .### ...# ...#", "r": "2 #.# ##. #.. #.. #..", "s": "2 .### #... .##. ...# ###.", "t": "1 .#. ### .#. .#. .#. ..#",
    "u": "2 #..# #..# #..# #..# .###", "v": "2 #...# #...# .#.#. .#.#. ..#..", "w": "2 #...# #.#.# #.#.# #.#.# .#.#.", "x": "2 #..# #..# .##. #..# #..#",
    "y": "2 #..# #..# #..# #..# .### ...# .##.", "z": "2 #### ...# .##. #... ####",
    "0": ".###. #...# #..## #.#.# ##..# #...# .###.", "1": "..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.", "2": ".###. #...# ....# ...#. ..#.. .#... #####",
    "3": ".###. #...# ....# ..##. ....# #...# .###.", "4": "...#. ..##. .#.#. #..#. ##### ...#. ...#.", "5": "##### #.... ####. ....# ....# #...# .###.",
    "6": ".###. #.... #.... ####. #...# #...# .###.", "7": "##### ....# ....# ...#. ..#.. ..#.. ..#..", "8": ".###. #...# #...# .###. #...# #...# .###.",
    "9": ".###. #...# #...# .#### ....# ....# .###.",
    " ": "...", "!": "# # # # # . #", '"': "#.# #.#", "#": ".#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.", "$": "..#.. .#### #.#.. .###. ..#.# ####. ..#..",
    "%": "##..# ##..# ...#. ..#.. .#... #..## #..##", "&": ".##.. #..#. #.#.. .#... #.#.# #..#. .##.#", "'": "# #", "(": ".# #. #. #. #. #. .#", ")": "#. .# .# .# .# .# #.",
    "*": "1 #.#.# .###. ##### .###. #.#.#", "+": "1 ..#.. ..#.. ##### ..#.. ..#..", ",": "5 .# .# #.", "-": "3 ###", ".": "6 #", "/": "...# ...# ..#. ..#. .#.. .#.. #...",
    ":": "2 # . . . #", ";": "2 .# .. .. .# .# #.", "<": "1 ..# .#. #.. .#. ..#", "=": "2 #### .... ####", ">": "1 #.. .#. ..# .#. #..", "?": ".###. #...# ....# ...#. ..#.. ..... ..#..",
    "@": ".###. #...# #.### #.#.# #.### #.... .###.", "[": "## #. #. #. #. #. ##", "\\": "#... #... .#.. .#.. ..#. ..#. ...#", "]": "## .# .# .# .# .# ##", "^": ".#. #.#",
    "_": "7 #####", "`": "#. .#", "{": "..# .#. .#. #.. .#. .#. ..#", "|": "# # # # # # # #", "}": "#.. .#. .#. ..# .#. .#. #..", "~": "3 .#..# #.##.",
    "\u2026": "6 #.#.#", "\u00b7": "3 #", "\u2013": "3 ####", "\u2014": "3 ######", "\u2212": "3 #####", "\u2018": ".# #.", "\u2019": ".# #.", "\u201c": ".#.# #.#.", "\u201d": ".#.# #.#.",
    "\u00d7": "1 #...# .#.#. ..#.. .#.#. #...#", "\u2713": "1 ....# ...#. #.#.. .#...", "\u203a": "2 #. .# #.", "\u21b3": "1 #.... #..#. ##### ...#.", "\u00b0": ".#. #.# .#.",
    "\u2192": "1 ..#.. ...#. ##### ...#. ..#..", "\u2190": "1 ..#.. .#... ##### .#... ..#..", "\u2022": "2 ## ##",
    "\u25b8": "1 #.. ##. ### ##. #..", "\u25be": "2 ##### .###. ..#.."}
TALL["\u00a0"] = TALL[" "]
SMALL = {k: "2 " + v for k, v in {
    "0": "### #.# #.# #.# ###", "1": ".#. ##. .#. .#. ###", "2": "### ..# ### #.. ###", "3": "### ..# .## ..# ###", "4": "#.# #.# ### ..# ..#",
    "5": "### #.. ### ..# ###", "6": "### #.. ### #.# ###", "7": "### ..# ..# .#. .#.", "8": "### #.# ### #.# ###", "9": "### #.# ### ..# ###",
    "%": "#.# ..# .#. #.. #.#", "A": "### #.# ### #.# #.#", "B": "##. #.# ##. #.# ##.", "C": "### #.. #.. #.. ###", "D": "##. #.# #.# #.# ##.", "E": "### #.. ##. #.. ###",
    "F": "### #.. ##. #.. #..", "G": "### #.. #.# #.# ###", "H": "#.# #.# ### #.# #.#", "I": "# # # # #", "J": "..# ..# ..# #.# ###", "K": "#.# #.# ##. #.# #.#", "L": "#.. #.. #.. #.. ###",
    "M": "#...# ##.## #.#.# #...# #...#", "N": "#..# ##.# #.## #..# #..#", "O": "### #.# #.# #.# ###", "P": "### #.# ### #.. #..", "Q": "### #.# #.# ### ..#", "R": "### #.# ##. #.# #.#",
    "S": "### #.. ### ..# ###", "T": "### .#. .#. .#. .#.", "U": "#.# #.# #.# #.# ###", "V": "#.# #.# #.# #.# .#.", "W": "#...# #...# #.#.# ##.## #...#", "X": "#.# #.# .#. #.# #.#",
    "Y": "#.# #.# .#. .#. .#.", "Z": "### ..# .#. #.. ###", "f": ".## #.. ##. #.. #.."}.items()}
SMALL |= {"!": "2 # # # . #", "\u2026": "6 #.#.#", "\u2013": "4 ###", " ": ".."}


def ink(drawn):
    """The filled pixels as (across, up from the line), and how wide the letter is."""
    rows, top = drawn.split(), 0
    if rows[0].isdigit():
        top = int(rows.pop(0))
    return {(x, 6 - top - y) for y, row in enumerate(rows) for x, on in enumerate(row) if on == "#"}, max(map(len, rows))


def outline(dots):
    """The edges around the filled pixels, joined up into closed loops with only their corners kept."""
    ways = {}
    for x, y in dots:  # clockwise, so the ink is on the right
        for beside, a, b in (((x - 1, y), (x, y), (x, y + 1)), ((x, y + 1), (x, y + 1), (x + 1, y + 1)),
                             ((x + 1, y), (x + 1, y + 1), (x + 1, y)), ((x, y - 1), (x + 1, y), (x, y))):
            if beside not in dots:
                ways.setdefault(a, []).append(b)
    loops = []
    while ways:
        at = start = min(ways)
        step, loop = None, []
        while True:
            nexts = ways[at]
            # Where two pixels touch by a corner, turn right: each stays a loop of its own.
            to = min(nexts, key=lambda b: 0 if step and (b[0] - at[0], b[1] - at[1]) == (step[1], -step[0]) else 1)
            nexts.remove(to)
            if not nexts:
                del ways[at]
            now = to[0] - at[0], to[1] - at[1]
            if now != step:
                loop.append(at)
            step, at = now, to
            if at == start:
                break
        loops.append(loop)
    return loops


def glyph(loops):
    if not loops:
        return b""
    points = [(x * DOT, y * DOT) for loop in loops for x, y in loop]
    xs, ys = zip(*points)
    ends, n = [], -1
    for loop in loops:
        n += len(loop)
        ends.append(n)
    out = struct.pack(">hhhhh", len(loops), min(xs), min(ys), max(xs), max(ys)) + struct.pack(f">{len(ends)}HH", *ends, 0) + b"\1" * len(points)
    for line in (xs, ys):
        out += struct.pack(f">{len(line)}h", *(b - a for a, b in zip((0, *line), line)))
    return out + b"\0" * (-len(out) % 4)


def font(family, letters):
    """A TrueType font of these letters, as bytes."""
    chars = sorted(letters)
    box = ink("##### #...# #...# #...# #...# #...# #####")
    drawn = [box] + [ink(letters[c]) for c in chars]
    loops = [outline(dots) for dots, _ in drawn]
    shapes, wide = [glyph(k) for k in loops], [(w + 1) * DOT for _, w in drawn]
    where = [0]
    for s in shapes:
        where.append(where[-1] + len(s))
    left = [min((x for x, _ in dots), default=0) * DOT for dots, _ in drawn]
    em, up, down, count = (UP + DOWN) * DOT, UP * DOT, DOWN * DOT, len(drawn)
    far = max(w for w in wide)

    spans = []  # neighbours in Unicode share an entry: [first, last, glyph of the first]
    for n, c in enumerate(chars, 1):
        if spans and ord(c) == spans[-1][1] + 1:
            spans[-1][1] += 1
        else:
            spans.append([ord(c), ord(c), n])
    spans.append([0xffff, 0xffff, 0])
    k = len(spans)
    near = 2 ** (k.bit_length() - 1)
    cmap = struct.pack(">HHHH", k * 2, near * 2, near.bit_length() - 1, (k - near) * 2) + struct.pack(f">{k}H", *(s[1] for s in spans)) + b"\0\0" \
        + struct.pack(f">{k}H", *(s[0] for s in spans)) + struct.pack(f">{k}H", *((s[2] - s[0]) % 65536 for s in spans)) + struct.pack(f">{k}H", *[0] * k)
    cmap = struct.pack(">HHHHI", 0, 1, 3, 1, 12) + struct.pack(">HHH", 4, len(cmap) + 6, 0) + cmap

    said = {1: family, 2: "Regular", 3: family + " 1", 4: family, 5: "Version 1.0", 6: family.replace(" ", "")}
    names, text = b"", b""
    for n, s in said.items():
        s = s.encode("utf-16-be")
        names += struct.pack(">HHHHHH", 3, 1, 0x409, n, len(s), len(text))
        text += s
    most = max(sum(map(len, k)) for k in loops), max(map(len, loops))
    tables = {
        b"OS/2": struct.pack(">HhHHH11h10s4I4sHHHhhhHHIIhhHHH", 4, sum(wide) // count, 400, 5, 0, *[650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0], b"\0" * 10, 1, 0, 0, 0, b"OWN ", 0x40,
                             ord(chars[0]), ord(chars[-1]), up, -down, 0, up, down, 1, 0, 5 * DOT, 7 * DOT, 0, 32, 1),
        b"cmap": cmap, b"glyf": b"".join(shapes),
        b"head": struct.pack(">IIIIHHqqhhhhHHhhh", 0x10000, 0x10000, 0, 0x5f0f3cf5, 3, em, 0, 0, 0, -down, far, up, 0, 8, 2, 1, 0),
        b"hhea": struct.pack(">IhhhHhhhhhh4hhH", 0x10000, up, -down, 0, far, 0, 0, far, 1, 0, 0, *[0] * 4, 0, count),
        b"hmtx": b"".join(struct.pack(">Hh", w, x) for w, x in zip(wide, left)), b"loca": struct.pack(f">{len(where)}I", *where),
        b"maxp": struct.pack(">IHHH11H", 0x10000, count, *most, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
        b"name": struct.pack(">HHH", 0, len(said), 6 + len(names)) + names + text, b"post": struct.pack(">IIhhIIIII", 0x30000, 0, -DOT, DOT, 0, 0, 0, 0, 0)}

    def total(b):
        b += b"\0" * (-len(b) % 4)
        return sum(struct.unpack(f">{len(b) // 4}I", b)) & 0xffffffff
    n = len(tables)
    near = 2 ** (n.bit_length() - 1)
    head, body = struct.pack(">IHHHH", 0x10000, n, near * 16, near.bit_length() - 1, (n - near) * 16), b""
    for tag, data in sorted(tables.items()):
        head += tag + struct.pack(">III", total(data), 12 + 16 * n + len(body), len(data))
        body += data + b"\0" * (-len(data) % 4)
    out = head + body
    at = out.index(struct.pack(">I", 0x5f0f3cf5)) - 4
    return out[:at] + struct.pack(">I", (0xb1b0afba - total(out)) & 0xffffffff) + out[at + 4:]


def write(folder):
    for file, family, letters in (("letters", "Office Pixel", TALL), ("letters-small", "Office Small", SMALL)):
        with open(f"{folder}/{file}.ttf", "wb") as f:
            f.write(font(family, letters))


if __name__ == "__main__":
    write(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web/img"))
