"""The towns of the wasteland close by: towers of whatever was left, the bridges between them, the walls round them, the power house, and a bomb that falls. A building's 0, 0 is the back corner of its
three by three tiles, as in every city."""
import numpy as np

from wastedots import SHEETS, Dots, bare, boards, dice, ink, lids, planks, rgb, tin, windows

CITY = (3, 3)
LOOKS = ("on", "on2", "on3", "red", "calm", "off")
dark = lambda skin, by=1: lambda a, z: (lambda c: tuple(int(v * (1 - .17 * by)) for v in c) if c and c not in GLOWS else c)(skin(a, z))
GLOWS = {rgb(c) for c in ("#ffd571", "#eba93b", "#ff5442", "#c23a30")}


def holes(n, seed, wide, least=3, room=5):
    """Where `n` windows go on a wall so wide, none like the next."""
    step = wide / n
    return [(round(i * step + 2 + dice(seed, i, "at") * (step - room - 4)), round(i * step + 2 + dice(seed, i, "at") * (step - room - 4)) + least + int(dice(seed, i, "w") * 3)) for i in range(n)]


def walls(s, box, look, seed, left, right, n=3, m=3, top=None, z0=3, z1=8):
    """A storey with windows in both walls, the right one in the shade."""
    x, y, z, w, d, h = box
    s.box(x, y, z, w, d, h, windows(left, look, f"{seed} l", holes(n, f"{seed} l", w), z0, z1), dark(windows(right, look, f"{seed} r", holes(m, f"{seed} r", d), z0, z1)), top or lids(seed))


# ---------- towers: a ground floor of 14, floors of 11, and a roof ----------

def door(skin, at, wide=7, high=10, look=("#eba93b", "#8f6e42")):
    """That wall with a way in, and light in it."""
    def out(a, z):
        if at - 1 <= a < at + wide + 1 and z <= high:
            return ink("ink", 0) if a < at or a >= at + wide or z == high else rgb(look[0]) if z < high * .45 and abs(a - at - wide / 2) < wide * .34 else ink("ink", 1) if z > high * .7 else rgb(look[1])
        return skin(a, z)
    return out


def shanty(s, part, k, look):  # of sheets of tin, each storey a little beside the one below
    if part == "base":
        s.box(3, 3, 0, 42, 42, 14, door(tin("sb", high=14), 24), dark(planks("sb")), lids("sb"))
        s.box(28, 45, 11, 13, 5, 1, bare("rust", 1), bare("rust", 1), lids("aw"))
        s.box(5, 45, 0, 7, 4, 6, bare("wood", 1), bare("wood", 0), boards("cr"))
    elif part == "floor":
        x, y, w, d = ((4, 5, 39, 38), (6, 3, 38, 41))[k]
        walls(s, (x, y, 0, w, d, 11), look, f"shanty{k}", tin(f"s{k}"), planks(f"s{k}") if k else tin(f"t{k}"), 3 + k, 3)
        if k:
            s.box(8, 44, 1, 18, 5, 1, bare("wood", 1), bare("wood", 0), boards("bal")), s.bar((8, 49, 2), (8, 49, 6), ink("wood", 0)), s.bar((17, 49, 2), (17, 49, 6), ink("wood", 0)), s.bar((26, 49, 2), (26, 49, 6), ink("wood", 0)), s.bar((8, 49, 6), (26, 49, 6), ink("wood", 2))
        else:
            s.box(43, 10, 7, 6, 14, 1, bare("rust", 2), bare("rust", 1), lids("aw2")), s.box(38, 43, 0, 3, 3, 11, bare("rock", 2), bare("rock", 1))
    else:
        s.box(3, 3, 0, 42, 42, 2, bare("rust", 1), bare("rust", 0), lids(f"roof{k}"))
        s.art("junk3", 14, 14, 2), s.art("tyres", 34, 30, 2) if k else s.art("junk11", 30, 28, 2)
        s.bar((38, 12, 2), (38, 12, 34), ink("rock", 1)), s.bar((38, 7, 30), (38, 17, 30), ink("rock", 2)), s.bar((38, 9, 25), (38, 15, 25), ink("rock", 1))


CANS = (("rust", 2), ("blue", 0), ("green", 1), ("ochre", 0))


def crate(s, part, k, look):  # freight containers, one on another
    def can(seed, ramp, tone, ends=False):
        def skin(a, z):
            if z in (0, 10):
                return ink(ramp, tone + (z > 5))
            if ends and (int(a) % 9 == 4):
                return ink("rock", 1 + (z % 4 == 1))
            rust = dice(seed, int(a) // 4, int(z) // 3, "r") < .16 or z < dice(seed, int(a) // 2, "f") * 5 - 1
            return ink("rust", 1 + (int(a) % 4 > 1)) if rust and ramp != "rust" else ink(ramp if not (rust and ramp == "rust") else "earth", tone - (int(a) % 4 < 2))
        return skin
    if part == "base":
        s.box(3, 3, 0, 42, 42, 14, door(bare("rock", 1, "cb", .2), 8, 10, 11), dark(windows(bare("rock", 1, "cc", .2), "calm", "cr", holes(2, "cr", 42), 4, 10)), boards("cb"))
        s.art("junk6", 40, 46, 0)
    elif part == "floor":
        ramp, tone = CANS[k]
        a, b = ((5, 5, 40, 34), (3, 7, 41, 36), (6, 3, 36, 41), (4, 6, 42, 37))[k][:2], ((5, 5, 40, 34), (3, 7, 41, 36), (6, 3, 36, 41), (4, 6, 42, 37))[k][2:]
        walls(s, (*a, 0, *b, 11), look, f"can{k}", can(f"c{k}", ramp, tone), can(f"d{k}", ramp, tone, True), 3 if k % 2 else 2, 2, bare(ramp, tone + 1, f"ct{k}", .3, 4))
        if k == 1:
            s.box(44, 12, 0, 4, 16, 1, bare("wood", 1), bare("wood", 0), boards("cw")), s.bar((48, 12, 6), (48, 28, 6), ink("rock", 2)), s.bar((48, 12, 1), (48, 12, 6), ink("rock", 1)), s.bar((48, 28, 1), (48, 28, 6), ink("rock", 1))
        if k == 3:
            for i in range(5):
                s.box(10 + i * 2, 43, 0, 1, 2, 11, bare("rock", 1), bare("rock", 0))
    else:
        s.box(5, 5, 0, 38, 38, 2, bare("rock", 1), bare("rock", 0), bare("rock", 2, f"cr{k}", .3, 5))
        s.art(("junk5", "junk0", "junk7", "junk9")[k], 27, 27, 2)
        s.bar((9, 38, 2), (9, 38, 22), ink("wood", 1)), s.box(9, 38, 15, 1, 9, 6, bare("red", 1), lambda a, z: ink("red", 1 + (int(a + z) % 5 > 2)) if z > a / 3 else None)


def coach(s, part, k, look):  # old buses, one across the next
    if part == "base":
        s.box(3, 3, 0, 42, 42, 14, door(planks("bb"), 26), dark(tin("bb", high=14)), boards("bb"))
        s.art("tyres", 14, 47, 0)
    elif part == "floor":
        ramp, tone = (("must", 0), ("blue", 0))[k]
        def body(seed, front=False):
            def skin(a, z):
                if z < 2:
                    return ink("ink", 1) if z < 1 else ink("rust", 1)
                rust = dice(seed, int(a) // 3, int(z) // 2, "r") < .3 or z < 3 + dice(seed, int(a) // 2, "f") * 2
                return ink("rust", 1 + (dice(seed, int(a), int(z)) > .4)) if rust else ink("pale", 0) if z == 9 else ink(ramp, tone + (z > 9))
            return skin
        x, y, w, d = ((3, 9, 44, 29), (9, 3, 29, 44))[k]
        s.box(6, 6, 0, 36, 36, 1, bare("ink", 1), bare("ink", 1), boards("bd"))
        long = [(3 + i * 7, 8 + i * 7) for i in range(5 if k else 5)]
        short = [(3, 12), (15, 25)]
        s.box(x, y, 0, w, d, 11, windows(body(f"b{k}"), look, f"bus{k}", long if k == 0 else short, 4, 8), dark(windows(body(f"e{k}"), look, f"bux{k}", short if k == 0 else long, 4, 8)), bare("pale", 0, f"bt{k}", .45, 4))
        s.box(x + w * .3, y + d * .3, 11, 6, 6, 2, bare("rock", 2), bare("rock", 1), bare("rock", 3))
        for i in (8, 32):
            s.tube(x + i if k == 0 else x + w + .5, y + d + .5 if k == 0 else y + i, 0, 2, 3, bare("ink", 1), bare("ink", 1))
    else:
        s.box(6, 6, 0, 36, 36, 2, bare("wood", 1), bare("wood", 0), boards(f"br{k}"))
        s.art("junk0" if k else "junk7", 26, 26, 2)
        for i in range(6):
            s.box(8 + i * 6, 39, 2, 6, 3, 3 + i % 2, bare("ochre", 0, i, .2), bare("wood", 1), bare("ochre", 1))


def ruin(s, part, k, look):  # what's left of a house of concrete, with its floors showing
    stone = lambda seed, tone=2: (lambda a, z: ink("rock", 0) if z in (0,) else ink("rock", 4) if z >= 10 else ink("earth", 2) if dice(seed, int(a) // 5, int(z) // 3, "b") < .12 else ink("rock", tone - (dice(seed, int(a) // 3, int(z) // 2) < .2) + (dice(seed, int(a), int(z) // 3) < .05)))
    if part == "base":
        s.box(3, 3, 0, 42, 42, 14, door(windows(stone("rb"), "off", "rb", [(4, 14)], 3, 10), 24, 9, 11), dark(windows(stone("rc"), "off", "rc", [(5, 15), (22, 33)], 3, 10)), bare("rock", 3, "rt", .3, 4))
        s.art("rubble", 40, 47, 0)
    elif part == "floor":
        s.box(3, 3, 0, 42, 42, 1, bare("rock", 3), bare("rock", 2), bare("rock", 2))
        walls(s, (5, 5, 1, 38, 38, 10), look, f"ruin{k}", stone(f"r{k}") if k else planks(f"r{k}"), stone(f"q{k}") if not k else tin(f"q{k}"), 3, 3, bare("rock", 3, f"rt{k}", .3, 4), 2, 8)
        for i in range(5):
            if dice("bar", k, i) < .7:
                s.bar((45, 8 + i * 8, 1), (48, 8 + i * 8, -1 - i % 3), ink("rust", 2))
    else:
        s.box(3, 3, 0, 42, 42, 2, bare("rock", 2), bare("rock", 1), bare("rock", 3, f"rr{k}", .35, 4))
        broken = lambda seed: lambda a, z: None if z > 5 + 9 * dice(seed, int(a) // 5) else ink("rock", 3 - (dice(seed, int(a) // 3, int(z) // 2, "x") < .3))
        s.box(3, 3, 2, 42, 3, 15, broken(f"w{k}"), dark(broken("e"))), s.box(3, 3, 2, 3, 30, 15, broken("d"), dark(broken(f"v{k}")))
        s.art("rubble" if k else "junk8", 28, 28, 2)
        for i in range(4):
            s.bar((41, 12 + i * 8, 2), (41 + i % 2, 12 + i * 8, 7 + i % 3 * 2), ink("rust", 2))


def drum(s, part, k, look):  # an old storage tank with people in it
    def plate(seed, high=11):
        def skin(a, z):
            n = int((a + 60) // 11)
            if z == 0 or int(a + 60) % 11 == 0:
                return ink("rust", 0)
            run = dice(seed, int(a + 60) // 2, "run")
            shade = -1 if a > 14 else 1 if a < -4 and int(a) % 2 else 0
            return ink("rust", 2 + shade + (z == high - 1)) if run < .34 and z < high * run * 3 or dice(seed, n, "p") < .3 else ink("rock", 3 + shade - (dice(seed, int(a + 60) // 3, int(z) // 2) < .2))
        return skin
    if part == "base":
        s.tube(24, 24, 0, 21, 14, door(plate("db", 14), 5, 8, 11), bare("rock", 2, "dt", .2)), s.art("junk4", 44, 44, 0)
    elif part == "floor":
        s.tube(24, 24, 0, 20, 11, windows(plate("df"), look, "drum", [(-25, -19), (-14, -8), (-2, 4), (10, 16), (21, 26)], 3, 8), bare("rock", 2, "du", .2))
        for i in range(6):
            s.bar((38.3, 38.3, i * 2), (40.3, 36.3, i * 2), ink("rock", 0))
        s.bar((38.3, 38.3, 0), (38.3, 38.3, 11), ink("rock", 1)), s.bar((40.3, 36.3, 0), (40.3, 36.3, 11), ink("rock", 1))
    else:
        s.tube(24, 24, 0, 21, 2, bare("rust", 1), lids("dl"))
        s.art("junk1", 24, 24, 2)
        for i in range(9):
            a = -.6 + i * .45
            s.bar((24 + 20 * np.cos(a), 24 + 20 * np.sin(a), 2), (24 + 20 * np.cos(a), 24 + 20 * np.sin(a), 7), ink("rock", 1))


STYLES = {"wastetin": (shanty, 2), "wastecrate": (crate, 4), "wastecoach": (coach, 2), "wasteruin": (ruin, 2), "wastedrum": (drum, 1)}
for name, (make, turns) in STYLES.items():
    make(Dots(f"{name}-base", CITY), "base", 0, "on")
    for k in range(turns):                                                      # the same on any floor, but asked for by its number
        make(Dots(f"{name}-roof-{k}", CITY), "roof", k, "on")
        for look in LOOKS:
            make(Dots(f"{name}-{look}-{k}", CITY), "floor", k, look)
for way in "xy":                                                                # what joins two towers of one chat: a hanging bridge of planks from wall to wall
    s = Dots(f"ws-gang-{way}")
    put = (lambda u, v: (u, v)) if way == "x" else (lambda u, v: (v, u))
    sag = lambda i: .22 * 1.5 * abs(i - 6.5) ** 1.4
    for i in range(14):
        (x, y), (w, d) = put(-34 + i * 5, -4), put(4, 8)
        if i != 8:
            s.box(x, y, sag(i), w, d, 1, bare("wood", 1), bare("wood", 0), bare("wood", 1 + i % 2, i, .2))
    for e in (-4, 4):
        for i in range(0, 13):
            s.bar((*put(-34 + i * 5, e), sag(i) + 7), (*put(-29 + i * 5, e), sag(i + 1) + 7), ink("wood", 0))
        for i in range(0, 14, 3):
            s.bar((*put(-32 + i * 5, e), sag(i)), (*put(-32 + i * 5, e), sag(i) + 7), ink("wood", 0))

# ---------- a wall round a town, a piece at a time in 16 directions, so that it goes round one of any size ----------

for k in range(16):
    way = k * np.pi / 16 + np.pi / 4
    c, d = -np.sin(way) * 11.6, np.cos(way) * 11.6                              # from the middle of a piece to its end
    for low in (0, 1):                                                          # high at the back, and low in front
        s = Dots(f"ws-wall{low}-{k}")
        def paint(s=s, k=k, low=low, c=c, d=d):
            (p, q), (u, v) = sorted(((-c + d, (-c - d) / 2), (c - d, (c + d) / 2)))
            wide = max(2, round(u - p))
            shade = -1 if v < q else 0
            for i in range(wide + 1):
                n = int(i / wide * 2.99) if wide > 9 else k % 3
                ramp, tone = SHEETS[int(dice("wall", k, n, low) * len(SHEETS))]
                high = (13 if low else 31) + int(dice("tall", k, n, low) * 9)
                y = q + (v - q) * i / wide
                m = i % max(3, wide // 3)
                run = dice("rust", k, i // 2, low)
                for z in range(-3, high):
                    t = tone + shade - (i % 3 == 0) + (z == high - 1)
                    r = ramp
                    if run < .3 and z < high * run * 3 or dice(k, i // 2, z // 2) < .06:
                        r, t = "rust", 1 + shade + (i % 3 > 0)
                    if n == 1 and ramp == "earth" and z % 4 == 0:
                        r, t = "ink", 1
                    s.plot(round(p + i), round(y - z), ink("ink", 1) if m == 0 and wide > 9 else ink(r, t))
        s.todo.append(paint)
GATE = np.pi / 3                                                                # as in places.js: a beam of scrap over two posts, with a lamp on each
s = Dots("ws-way")
ends = [(e * 25 * -np.sin(GATE), e * 25 * np.cos(GATE)) for e in (-1, 1)]
for x, y in sorted(ends, key=sum):
    s.box(x - 4, y - 4, 0, 8, 8, 40, tin(f"gp{x}", 0, 40, wide=4), dark(planks("gp")), lids("gp")), s.box(x - 2, y - 2, 40, 4, 4, 4, lambda a, z: rgb("#ffd571"), lambda a, z: rgb("#eba93b"), bare("rust", 2))
s.todo.append(lambda s=s, ends=ends: [s.plot(round((x - y)), round((x + y) / 2 - z), ink("ink", 1) if z in (30, 38) else ink(*SHEETS[int(dice("sign", int(t * 6)) * len(SHEETS))]))
                                      for t in np.linspace(0, 1, 140) for x, y in [(ends[0][0] + (ends[1][0] - ends[0][0]) * t + 4, ends[0][1] + (ends[1][1] - ends[0][1]) * t + 4)] for z in range(30, 39)])

# ---------- the power house ----------

# A shed of patched tin round what still runs. Its gauges are where those of every data center are, see city.py.
GAUGES = (("cpu", ("#2f6d74", "#54a0a0")), ("gpu", ("#8c2c22", "#d2553a")), ("ram", ("#36598a", "#5c8cc0")), ("disk", ("#8f6a22", "#cda12e")))
HOT = ("#dc6a24", "#f8a63c")
MIXED = (("rust", 1), ("rust", 2), ("earth", 1), ("rock", 1), ("rust", 1), ("rock", 2))


def band(skin, at, c):
    """That wall with a strip of light along it, some of its tubes dead."""
    return lambda a, z: (rgb(c) if dice("tube", int(a) // 7) > .22 else ink("ink", 1)) if at <= z < at + 2 and a % 7 > 1 else skin(a, z)


for hot in ("", "-hot"):
    edge = HOT[1] if hot else "#ffd571"
    s = Dots(f"wastepower{hot}", CITY)
    s.box(2, 2, 0, 44, 44, 4, bare("rock", 2, "pf", .3), bare("rock", 1, "pg", .3), bare("rock", 2))
    s.box(3, 3, 4, 42, 42, 26, band(tin("pl", 0, 26, MIXED, 10), 23, edge), dark(band(tin("pr", 0, 26, MIXED, 10), 23, edge)), lids("pt", MIXED))
    for i, (kind, inks) in enumerate(GAUGES):
        for level in range(7):
            s = Dots(f"wastepower-{kind}{hot}-{level}", CITY, edge=False)
            def lamp(a, z, wide, level=level, inks=inks, hot=hot):
                if a < 1 or a >= wide - 1 or z < 1 or z >= 18:
                    return ink("ink", 0) if (int(a) + int(z)) % 5 else ink("rust", 1)
                row, on = int((z - 1) // 3), (z - 1) % 3 < 2 and 1 < a < wide - 2
                return ink("ink", 1) if not on else rgb((HOT if hot else inks)[int((z - 1) % 3 == 1)]) if row < level else ink("rock", 0)
            s.box(5.5 + i * 9.7, 44.5, 6.5, 8, .5, 19, lambda a, z, f=lamp: f(a, z, 8), lambda a, z: None)
            s.box(44.5, 38.6 - i * 6, 6.5, .5, 5, 19, lambda a, z: None, lambda a, z, f=lamp: f(a, z, 5))
for failed in (0, 1):
    for many in range(5):
        s = Dots(f"wastepower-up-{many}-{failed}", CITY)
        edge = HOT[1] if failed else "#ffd571"
        pane = lambda i, a, z: rgb("#ffd571" if z > 5 else "#eba93b") if i < many else ink("ink", 1)
        cut = lambda skin, at: (lambda a, z: next((pane(i, a, z) if p + 1 <= a < q - 1 and 4 <= z < 9 else ink("ink", 0) for i, (p, q) in enumerate(at) if p <= a < q and 3 <= z < 10), None) or skin(a, z))
        s.box(3, 3, 0, 42, 42, 14, band(cut(tin(f"u{0}", 0, 14, MIXED, 10), [(3.5 + i * 8.7, 10.5 + i * 8.7) for i in range(4)]), 11, edge), dark(band(cut(tin("v", 0, 14, MIXED, 10), [(5 + i * 6, 10 + i * 6) for i in range(4)][::-1]), 11, edge)), lids("pt", MIXED))
for turn in (0, 1):                                                             # a fan that turns, and two chimneys
    s = Dots(f"wastepower-roof-{turn}", CITY)
    s.box(2, 2, 0, 44, 44, 2, bare("rust", 1), bare("rust", 0), lids("pz", MIXED))
    def blades(a, b, turn=turn):
        d, w = np.hypot(a, b), np.arctan2(b, a) + turn * np.pi / 6
        return ink("rust", 2) if d < 3 else ink("rock", 3 if np.sin(w) < 0 else 2) if d < 14.5 and np.mod(w, np.pi / 3) < .5 else ink("ink", 1)
    s.tube(30, 30, 2, 12, 2, bare("rock", 1), blades)
    for x in (10, 23):
        s.tube(x, 10, 2, 4, 20, lambda a, z, x=x: ink("ink", 1) if z in (6, 13) else ink("rust", (1 if a > 1 else 2) + (dice(x, int(a), int(z) // 4) < .2)), lambda a, b: ink("ink", 0))

# ---------- a bomb, and its cloud as it rises ----------

s = Dots("ws-bomb")
for z in range(4, 24):                                                          # on its nose, with a band of rust and four fins
    s.tube(0, 0, z, min(5, 1.4 + (z - 4) * .9) if z < 18 else 5 - (z - 18) * .6, 1, (lambda a, up, z=z: ink("must", 1) if z in (11, 12) else ink("rust", 2) if dice("bomb", int(a), z // 3) < .2 else ink("green", 2 - (a > 1) + (a < -2))), bare("green", 2))
for x, y, w, d in ((-6, -.5, 12, 1), (-.5, -6, 1, 12)):
    s.box(x, y, 21, w, d, 9, bare("rust", 2, "fin"), bare("rust", 1, "fin"), bare("rust", 3))


def lumps(s, n):
    """A cloud like a mushroom, in hard flat tones: lit from the upper left, fire in its folds while it's young, and with holes once it's old."""
    t = (n + 1) / 8
    r, up, stem, old = 16 + 50 * t, 26 + 78 * t, 5 + 11 * t, max(0, t - .6) / .4
    balls = [(np.cos(a) * r * .72, -up + np.sin(a) * r * .3, r * (.36 + .16 * dice("puff", k))) for k, a in enumerate(np.linspace(0, 2 * np.pi, 11)[:-1])] + [(0, -up - r * .12, r * .62), (-r * .3, -up - r * .3, r * .4), (r * .3, -up - r * .26, r * .4)]
    balls = [(np.sin(k * 2.1) * stem * .3, -k * up / 9, stem * (1.5 - .8 * np.sin(k / 9 * np.pi))) for k in range(9)] + [(e * (stem + 12 + 26 * t) * f, -3, 5 + 6 * t) for e in (-1, 1) for f in (.35, .8)] + balls
    for sy in range(int(-up - r * 1.3), 10):
        for sx in range(int(-r * 1.5), int(r * 1.5) + 1):
            best = None
            for x, y, size in balls:
                a, b = (sx - x) / size, (sy - y) / size
                d = a * a + b * b
                if d < 1 + (dice("rag", sx // 3, sy // 3) - .5) * .3:
                    best = (a, b, max(0, 1 - d))
            if best is None or old and np.sin(sx * .13 + sy * .05) + np.sin(sy * .19 - sx * .06 + 2) + dice("hole", sx // 2, sy // 2) * .5 > 1.9 - old * 1.1:
                continue
            a, b, c = best
            light = -.55 * a - .65 * b + .4 * c ** .5 + (dice("grain", sx // 2, sy // 2) - .5) * .22
            tone = 0 if light < -.35 else 1 if light < .05 else 2 if light < .5 else 3
            if light < .1 - t * .55:
                c = ("rust", 3) if t > .5 or light < -.5 else ("fire", int(light > -.4))
            else:
                c = ("rock", tone + (t < .4)) if tone else ("earth", 1)
            s.plot(sx, sy, ink(*c))


for n in range(8):
    s = Dots(f"ws-boom{n}", edge=False)
    s.todo.append(lambda s=s, n=n: lumps(s, n))
s = Dots("ws-pit0", edge=False)                                                 # what it leaves: a shallow hole with burnt earth round it


def hole(s=s):
    for sy in range(-15, 16):
        for sx in range(-30, 31):
            d = np.hypot(sx, sy * 2) / 28 + (dice("pit", sx // 3, sy // 2) - .5) * .3
            if d < 1:
                s.plot(sx, sy, ink("ink", 1) if d < .4 else ink("earth", 0) if d < .62 + .1 * (sy < 0) else ink("rock", 2) if d < .8 and sy > 0 else ink("earth", 1) if dice("rim", sx // 2, sy) < .8 else None)


s.todo.append(hole)
