"""What makes a room somebody's own office: a name on the desk, a chair for a visitor, a round rug and personal things."""
import numpy as np

from engine import Sprite, grain, noise
from rooms import on_desk
from tiles import both, frame, keep


# ---------- rugs in one round piece, 4.5 tiles across ----------

def rings(f, x, y, z):
    far = np.hypot(x - 40, y - 40)
    return np.where(far > 34.5, -2, np.where((far > 29) & (far < 31), 1, 0)) - (noise(np.floor(x), np.floor(y / 2)) > .88)


def lit_ring(f, x, y, z):
    """A dark deck plate with a line of light round it."""
    far, turn = np.hypot(x - 40, y - 40), np.floor(np.arctan2(y - 40, x - 40) * 12 / np.pi)
    return np.where((far > 31) & (far < 33), 3, np.where((far > 24) & (far < 28) & (turn % 2 == 0), 1, 0))


def star(f, x, y, z):
    """An eight-pointed star in a circle, from two squares, with a small one in the middle."""
    a, b = np.abs(x - 40), np.abs(y - 40)
    far, square, turned = np.hypot(a, b), np.maximum(a, b), (a + b) / 2 ** .5
    on = ((np.abs(square - 19.5) < .8) | (np.abs(turned - 19.5) < .8)) | (np.minimum(square, turned) < 5) & (np.maximum(square, turned) < 7)
    return np.where(on | ((far > 28) & (far < 30)) | ((far > 32.5) & (far < 34)), 2, 0)


for name, ramp, tex, lit in (("sand", "oak", rings, -2), ("navy", "navy", rings, -2), ("plum", "plum", rings, -2), ("glow", "navy", lit_ring, -2), ("star", "plum", star, -3)):
    keep(Sprite(f"roundrug-{name}", (5, 5), outline=False).tube(40, 40, 0, 36, .5, ramp, tex, lit))


# ---------- a chair for whoever drops by. It faces the desk, so we see its back ----------

for ramp in ("teal", "red", "plum", "navy", "paper", "pink", "oak"):
    s = Sprite(f"visitor-{ramp}")
    for x in (2.5, 12):
        s.box(x, 2, 0, 1.5, 1.5, 7, "black", lit=1).box(x, 12, 0, 1.5, 1.5, 9, "black", lit=1)
    on_desk(s.box(2, 1.5, 7, 12, 11.5, 2.4, ramp, lit=0).box(2, 12, 10, 12, 2, 9, ramp, grain if ramp == "oak" else (lambda f, x, y, z: np.zeros(x.shape, int)), 0))


# ---------- on the desk ----------

on_desk(Sprite("nameplate", (2, 1)).box(8, 12, 15.5, 10, 2, 3, "wood", lit=1).box(9, 14, 16.2, 8, .2, 1.6, "amber", lit=0, line=False))
on_desk(Sprite("desklamp", (2, 1)).tube(27, 6, 15.5, 2.4, 1, "black", lit=1).tube(27, 6, 16.5, .7, 9, "steel", lit=1).box(21.5, 5.5, 25, 6, 1, 1, "steel", lit=1).tube(21, 6, 22.5, 2.6, 3, "amber", lit=1, top=1.5))


# ---------- along the walls ----------

for ramp in ("oak", "black", "paper"):
    s = Sprite(f"credenza-{ramp}", (2, 1)).box(1, 1, 2, 30, 11, 13, ramp, grain if ramp == "oak" else (lambda f, x, y, z: np.zeros(x.shape, int)), 0)
    for x in (2, 28):
        s.box(x, 2, 0, 1.5, 1.5, 2, "black").box(x, 10, 0, 1.5, 1.5, 2, "black")
    for x in (2, 11.5, 21):
        s.box(x, 12, 3.5, 9, .5, 10, ramp, lit=1).dot(x + 4.5, 13, 11, "black", 2)
    s.box(4, 5, 15, 7, 1.2, 8, "wood", lit=1).box(5, 6.2, 16, 5, .2, 6, "sky", lit=0, line=False)                     # a photo
    s.tube(16, 6, 15, 2, 2, "wood", lit=0).tube(16, 6, 17, .7, 2, "amber", lit=0).tube(16, 6, 19, 2.4, 4, "amber", lit=0)  # a cup they won
    both(s.tube(25, 6, 15, 2.4, 3, "teal", lit=1).ball(25, 6, 21, 3.6, "leaf", rz=3.6))

s = Sprite("records", (2, 1)).box(1, 1, 1, 30, 12, 15, "oak", grain, 0).box(3, 13, 3, 12, .3, 11, "black", lit=0, line=False).box(17, 13, 3, 12, .3, 11, "black", lit=0, line=False)
for i in range(10):
    s.box((3.5 if i < 5 else 17.5) + i % 5 * 2.3, 13.2, 3, 1.7, .3, 9 + i * 3 % 2, ("red", "teal", "paper", "navy", "amber", "plum")[i * 5 % 6], lit=0, line=False)
s.box(4, 2, 16, 14, 10, 2.4, "black", lit=1).tube(10, 7, 18.4, 4.4, .6, "black", lit=-1).tube(10, 7, 19, 1.4, .2, "red", lit=1).box(15.5, 3, 18.4, 1, 6, 1.4, "steel", lit=2)
both(s.box(22, 3, 16, 7, 8, 13, "wood", lit=1).box(23, 11, 17, 5, .3, 11, "black", lambda f, x, y, z: (np.floor(x) + np.floor(z)) % 2, 0))

both(frame("diploma", 13, 11, 28, "wood", lambda f, x, y, z: np.where((np.floor(z) % 3 == 0) & (z > 31), -2, 0), "paper", 1).box(9.5, 1.4, 30, 2.4, .2, 2.4, "red", lit=0, line=False))


# ---------- things of their own ----------

s = Sprite("guitar").box(4, 5, 0, 8, 1.2, 1.4, "black", lit=1).box(7.2, 3, 0, 1.4, 5, 1.4, "black", lit=1)
s.ball(8, 7, 8, 5.4, "amber", lit=-1, ry=2, rz=6, line=False).ball(8, 7, 15.5, 4.2, "amber", lit=-1, ry=2, rz=4.4, line=False)
keep(s.box(7.1, 8, 17, 1.8, 1, 17, "wood", lit=1).box(6.6, 8, 34, 2.8, 1, 4, "black", lit=1).box(6.4, 9, 7, 3.2, .3, 1, "black", lit=1).tube(8, 8.6, 11.5, 1.4, 2.4, "black", lit=-1))

s = Sprite("telescope")
for x, y in ((3, 8), (12, 4), (11, 12)):
    for k in range(9):
        s.box(8 + (x - 8) * (1 - k / 8) - .5, 8 + (y - 8) * (1 - k / 8) - .5, k * 2, 1.2, 1.2, 2.2, "wood", lit=1, line=False)
for k in range(15):  # it looks up and out of the window
    s.ball(6 + k * .3, 12.5 - k * .7, 14 + k * 1.1, 1.7 if k < 5 else 2.5, "amber" if k in (4, 5, 14) else "navy", lit=0, line=False)
keep(s)

s = Sprite("globe").tube(8, 8, 0, 5, 1.5, "wood", lit=1).tube(8, 8, 1.5, 1.2, 8, "wood", lit=1).tube(8, 8, 9, 3, 1.2, "amber", lit=0)
s.ball(8, 8, 17, 6.6, "sky", lit=-1)
for x, y, z, r in ((6, 11.6, 19, 2.8), (11.4, 10, 15, 2.6), (8, 9, 22, 2.4)):
    s.ball(x, y, z, r, "leaf", lit=0, line=False)
keep(s)

s = Sprite("dogbed", (2, 1)).box(2, 1, 0, 28, 14, 4, "navy", lit=0).box(4, 3, 4, 24, 10, .6, "paper", lit=0, line=False)
s.ball(12, 8, 8, 7, "oak", ry=5, rz=5).ball(5.5, 11, 7, 2, "oak", lit=1, line=False).ball(20, 9, 8, 3.8, "oak", lit=1).ball(23.4, 10, 7, 2, "paper", lit=0, line=False)
on_desk(s.ball(19, 12, 9, 1.4, "wood", lit=1, rz=2.8).dot(24.6, 11, 7.6, "black", 0).dot(22, 12, 9, "black", 0))

s = Sprite("coatstand").tube(8, 8, 0, 4.5, 1.2, "wood", lit=0).tube(8, 8, 1, .9, 39, "wood", lit=1).box(4, 7.5, 36, 8, 1, 1, "wood", lit=1)
keep(s.box(8.5, 5.5, 14, 5, 5.5, 21, "navy", lit=0).box(8.8, 11, 15, 1, .3, 19, "navy", lit=-2, line=False).tube(6, 8.5, 38, 4, 1, "oak", lit=0).tube(6, 8.5, 39, 2.4, 3, "oak", lit=0))

keep(Sprite("cafetable").tube(8, 8, 0, 4, 1.2, "black", lit=1).tube(8, 8, 1, 1, 11, "black", lit=2).tube(8, 8, 12, 7.4, 1.6, "oak", grain, 0).tube(10.5, 7, 13.6, 1.6, 3, "paper", lit=1).tube(5, 9, 13.6, 1.6, 3, "teal", lit=1))

s = Sprite("suit").tube(8, 8, 0, 6, 1.5, "black", lit=1).box(4, 6, 1.5, 3.4, 5, 11, "paper", lit=0).box(8.6, 6, 1.5, 3.4, 5, 11, "paper", lit=0)
s.box(4, 2, 14, 8, 4, 13, "steel", lit=0).box(3.6, 5.5, 12, 8.8, 6, 13, "paper", lit=0).box(1.2, 6, 13, 2.4, 4.4, 11, "paper", lit=0).box(12.4, 6, 13, 2.4, 4.4, 11, "paper", lit=0)
s.box(5.6, 11.5, 17, 4.8, .8, 4, "steel", lit=1).dot(7, 12.6, 19, "red", 3).dot(9, 12.6, 19, "teal", 4).box(3.6, 11.5, 13, 8.8, .3, 1, "red", lit=1, line=False)
keep(s.ball(8, 8.5, 30, 5.6, "paper", lit=0).ball(8.4, 11.6, 30, 3.8, "navy", lit=1, ry=3, rz=3.4).dot(7, 14, 32, "sky", 5))

s = Sprite("chest").box(1, 3, 0, 14, 10, 8, "wood", grain, 1).box(2, 4, 8, 12, 8, .6, "amber", lambda f, x, y, z: (noise(np.floor(x), np.floor(y), 3) > .5) * 1, 0, line=False)
s.box(1, 1, 8, 14, 2.5, 8, "wood", grain, 1)
for x in (3, 11.4):
    s.box(x, 13, 0, 1.6, .3, 8, "steel", lit=1, line=False)
keep(s.ball(6, 8, 9, 1.8, "sky", lit=1).ball(10.5, 9, 9, 1.4, "pink", lit=1).box(7, 13, 4.6, 2.2, .5, 3, "amber", lit=1))
