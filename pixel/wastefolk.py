"""Everyone who walks about in the wasteland, dot by dot like the people of a vault: a drifter, one in a hood, a raider, a scavenger, a trader with a pack, and what crawls and rolls out there."""
import numpy as np
from PIL import Image

from tiles import keep
from vaultcut import RAMPS as INDOORS
from wastecut import RAMPS

R = {**RAMPS, "skin": INDOORS["skin"], "steel": INDOORS["steel"]}
# What each letter is: hair or a hat, skin, cloth, a second cloth, a pack, trousers, boots, metal, wood, and what glows. A capital is lighter, but for skin and trousers, where it's darker.
INK = {"s": ("skin", 1), "S": ("skin", 0), "e": ("ink", 0), "k": ("ink", 1), "m": ("steel", 3), "M": ("steel", 5), "w": ("wood", 2), "g": ("lamp", 1)}

# From the head to the hips, as seen from the front and from behind, both on the way to the right.
FOLK = {
    "folk0": (dict(h=("earth", 0), H=("earth", 2), b=("wood", 1), B=("wood", 3), d=("wood", 0), c=("rust", 2), C=("rust", 3), p=("ink", 1), t=("earth", 2), T=("earth", 1)),
              "....hhhh... ....hHHh... ..hhhhhhhh. ....Sses... ....Ssss... ...ccccc... ...cccCc... ..bbbbcbbd. ..bBbbbbdd. ..bBbbbbdd. ..bBbdbbdd. ..bbppppdd. ..sbbdbbds. ...bbdbbd.. ...bbdbbd.. ...bb.dbd..",
              "....hhhh... ....hHHh... ..hhhhhhhh. ....eeeS... ....eeSS... ...ccccc... ...cCccc... ..bbbbbbbd. ..bBbbbbdd. ..bBbbbbdd. ..bBbbbbdd. ..bbppppdd. ..sbbdbbds. ...bbdbbd.. ...bbdbbd.. ...bb.dbd.."),
    "folk1": (dict(b=("ochre", 0), B=("ochre", 1), d=("wood", 1), c=("rust", 1), t=("rock", 2), T=("rock", 1)),
              "........... ....bbb.... ...bBBbb... ...bBdddb.. ...bdSsed.. ...bdSssd.. ...bbddbb.. ..bBbbbbbd. ..bBBbbbbd. .bBBbbcbbdd .bBbbbbbbdd .bBbbcbbbdd .bbbbbbbdd. ..bbdbbdbd. ..b.dsb.d.. ....tt.T...",
              "........... ....bbb.... ...bBBbb... ...bBbbbb.. ...bBbbbb.. ...bbbbbd.. ...bbbbdd.. ..bBbbbbbd. ..bBBbbbbd. .bBBbcbbbdd .bBbbbbbbdd .bBbbbbcbdd .bbbbbbbdd. ..bbdbbdbd. ..b.dbb.d.. ....tt.T..."),
    "folk2": (dict(h=("skin", 0), H=("skin", 0), b=("ink", 1), B=("rock", 1), d=("ink", 0), c=("red", 2), p=("rust", 2), t=("rock", 2), T=("rock", 1)),
              ".....cc.... ....ccc.... ...cSSS.... ....Ssss... ....Sses... ....Ssss... .....SS.... ..mmbbbbs.. .mMMbBbbss. .mmmbBbbSs. ..sSbbbb.s. ..sSbbbb.s. ..sSpppp.s. ....tttT... ....tttT... ....tttT...",
              ".....cc.... ....ccc.... ....cSS.... ....cSSS... ....cSSS... ....SSSS... .....SS.... ..mmbbbbs.. .mMMbbbbss. .mmmbBbbSs. ..sSbbbb.s. ..sSbBbb.s. ..sSpppp.s. ....tttT... ....tttT... ....tttT..."),
    "folk3": (dict(h=("green", 1), H=("green", 2), b=("rust", 1), B=("rust", 2), d=("rust", 0), c=("earth", 3), p=("green", 0), P=("green", 1), t=("wood", 2), T=("wood", 1)),
              "....hhhh... ...hHhhhh.. ...hhhhhhh. ....SMeM... ....Smmm... ....mmMm... ..pp.cc.... .pppbbbbb.. .pPpbBbbbd. .pPpbBbbbd. .pPpbbbbbd. .pppbbbbsd. .ppppppp... ....tttT... ....tttT... ....tttT...",
              "....hhhh... ...hHhhhh.. ...hhhhhh.. ....eeeS... ....SSSS... ....cccc... ...pppppp.. ..bpPPPpbd. ..bpPPPpbd. ..bpPPPpbd. ..bpppppbd. ..bcccccbd. ..sbbbbds.. ....tttT... ....tttT... ....tttT..."),
    "wanderer": (dict(h=("earth", 1), H=("earth", 3), b=("earth", 2), B=("earth", 3), d=("earth", 1), c=("red", 1), C=("red", 2), p=("wood", 1), P=("wood", 2), t=("rock", 2), T=("rock", 1)),
                 "......hhhh... .cccc.hHHh... cCCCchhhhhhh. .cccc.Sses..w .pPp..Ssss..w .pPp.ccccc..w .pPPpccCcc..w .pPPpbbbbbd.w .pPPpbBbbdssw .pPPpbBbbdssw .pmPpbBbbd..w .pppppppppd.w ..m.bbdbbd..w ....bbdbbd..w ....bb.dbd..w .....t.TT...w",
                 ".....hhhh.... .....hHHh.... ...hhhhhhhh.w ....cccccc..w ...cCCCCCCc.w ....cccccc..w ...pppppppp.w ...pPPPPPPp.w ...pPPmmPPp.w ...pPPPPPPpsw ...pPPPPPPpsw ...pppppppp.w ....bbdbbd..w ....bbdbbd..w ....bb.dbd..w .....t.TT...w"),
}
# Legs: standing, and a step with either foot ahead.
LEGS = ("....t.TT... ....t.TT... ....t.TT... ....k.kk... ....kkkkk..", "...TT.tt... ..TT...tt.. ..TT...tt.. ..kk...kk.. ...k...kkk.", "...tt.TT... ..tt...TT.. ..tt...TT.. ..kk...kk.. ...k...kkk.")

# What goes on four legs or more, or on none: a row of pictures for its steps, from the front and from behind.
BEASTS = {
    "dog": (dict(b=("wood", 2), B=("wood", 3), d=("wood", 1)),
            (".............b.. ............bbb. b..........bbebb .b.........bbbbk .bbBBBBBBBbbbb.. ..bbBbbbbbbbb... ..bbbddbdbbbb... ..bddd...dbbb...", ".............b.b ............bbbb b...........bbbb .b.........bbbbb .bbBBBBBBBbbbb.. ..bbBbbbbbbbb... ..bbbddbdbbbb... ..bddd...dbbb..."),
            ("...bd......bd... ...bd......bd... ...bbdd....bbdd.", "..b..d....b..d.. .b...d...b...d.. .bb..dd..bb..dd.", "...bd......bd... ...bd......bd... ...bbdd....bbdd.", "..d..b....d..b.. .d...b...d...b.. .dd..bb..dd..bb.")),
    "rat": (dict(b=("rock", 2), B=("rock", 3), d=("rock", 1)),
            ("....bbbbbb..... ..bbBBBBbbb.S.. ..bBBBbbbbbbSb. .bBbbbbbbbbbebb .bbbdbbbbdbbbbS S.bbddbbbddbbb.", "....bbbbbb..... ..bbBBBBbbb.S.. ..bBBBbbbbbSbb. .bBbbbbbbbbbbbb .bbbdbbbbdbbbb. S.bbddbbbddbb.."),
            ("S.b.d...b.d.... .SS.dd..bb.dd..", "S..bd....bd.... .SSbb.d..bb.d..", "S.b.d...b.d.... .SS.dd..bb.dd..", "S..db....db.... .SSdd.b..dd.b..")),
    "scorpion": (dict(b=("ink", 1), B=("rust", 1), d=("ink", 0), c=("rust", 3), g=("must", 2)),
                 ("......BBBB............ .....BBbbBB........... ....BBb...bBg......... ...BBb.....gg......... ...BBb......g......... ...bBBb..........BB... ....bBBb........BBBB.. .....BBBBBBb....BB.BB. ....BBcBBcBBBb..bB..B. ....bBBcBBcBBBBbbb..B. ....dbBBBBBBBBeBBbB...",
                  "......BBBB............ .....BBbbBB......BB... ....BBb...bBg...BBBB.. ...BBb.....gg...BB.BB. ...BBb......g...bB..B. ...bBBb.........bb..B. ....bBBb.......bbB.... .....BBBBBBb..bBb..... ....BBcBBcBBBbBB...... ....bBBcBBcBBBBB...... ....dbBBBBBBBBBb......"),
                 ("...d.dbd.dbd.dbBBbBB.. ..d.d..d.d..d.d.bBB.B. ..d.d..d.d..d.d..bB.B.", "...dd.bdd.bdd.bBBbBB.. ..d..d.d..d.d..dbBB.B. .d...d.d..d..d.d.bB.B.", "...d.dbd.dbd.dbBBbBB.. ..d.d..d.d..d.d.bBB.B. ..d.d..d.d..d.d..bB.B.", "..d.d.db.ddb.dbBBbBB.. ..d..d.d.d..d..dbBB.B. ...d.d..d.d..d.d.bB.B.")),
    "robot": (dict(b=("rust", 2), B=("rust", 3), d=("rust", 1), g=("lamp", 1)),
              ("......m...... ......m...... ....mmmmm.... ...mMMMMmk... ...mMkkkkk... ...mMkggek... ...mMkkkkk... ...mmmmmkk... .....kk...... ..bbbbbbbbd.. .kbBBbbbbbdk. .m.BBbkkbbdm. .m.Bbbkkbbdm. .m.bbbbbbbdm. .mmbBBbbbbdmm m.mbbbbbbbd.m ....kkkkk....",
               "......m...... ......m...... ....mmmmm.... ...mMMMMmk... ...mMMMmmk... ...mMMMmmk... ...mMMmmmk... ...mmmmmkk... .....kk...... ..bbbbbbbbd.. .kbBmmmmmbdk. .m.BmkmkmbdM. .m.BmkmkmbdM. .m.bmmmmmbdm. .mmbBBbbbbdmm m.mbbbbbbbd.m ....kkkkk...."),
              ("..kkkkkkkkk.. .kmkkmkkmkkk. .kkkkkkkkkkk. ..kkkkkkkkk..", "..kkkkkkkkk.. .kkmkkmkkmkk. .kkkkkkkkkkk. ..kkkkkkkkk..", "..kkkkkkkkk.. .kkkmkkmkkmk. .kkkkkkkkkkk. ..kkkkkkkkk..", "..kkkkkkkkk.. .kmkkmkkmkkk. .kkkkkkkkkkk. ..kkkkkkkkk..")),
}


def edged(px):
    """The picture with a dark line round it, a dot wide. It isn't cut down to what's there, so that no step is off by a dot."""
    out = np.zeros((px.shape[0] + 2, px.shape[1] + 2, 4), np.uint8)
    full = np.pad(px[..., 3] > 0, 1)
    near = np.zeros_like(full)
    for d, axis in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
        near |= np.roll(full, d, axis)
    out[near] = (*R["ink"][0], 255)
    out[full] = px[px[..., 3] > 0]
    return Image.fromarray(out)


class Someone:
    """One picture of somebody, whose spot is between their feet. Flipped, they go to the left."""
    foot = (1, 1)

    def __init__(self, name, inks, rows, flip):
        self.name, self.rows, self.flip = name, rows, flip
        self.inks = {**INK, **inks}

    def draw(self):
        wide = len(self.rows[0])
        assert all(len(r) == wide for r in self.rows), (self.name, [r for r in self.rows if len(r) != wide])
        px = np.zeros((len(self.rows), wide, 4), np.uint8)
        for j, row in enumerate(self.rows):
            for i, c in enumerate(row):
                if c != ".":
                    ramp, n = self.inks[c]
                    px[j, i] = (*R[ramp][min(n, len(R[ramp]) - 1)], 255)
        im = edged(px[:, ::-1] if self.flip else px)
        return im, (im.width // 2, im.height - 3)


# Down to the right, down to the left, up to the left and up to the right: from the front or from behind, and flipped or not.
WAYS = ((0, False), (0, True), (1, True), (1, False))
for who, (inks, *sides) in FOLK.items():
    for way, (side, flip) in enumerate(WAYS):
        top = sides[side].split()
        for frame, legs in enumerate((0, 1, 0, 2)):
            rows = [r if len(top[0]) == 11 else f".{r}w" for r in LEGS[legs].split()]
            keep(Someone(f"ws-go-{who}-{way}-{frame}", inks, top + rows, flip))
            if way == 0 and frame < 2 and who != "wanderer":  # who stands about, on the map and in the ride
                keep(Someone(f"ws-folk-{who[-1]}-{frame}", inks, top + rows, flip))
for who, (inks, tops, legs) in BEASTS.items():
    for way, (side, flip) in enumerate(WAYS):
        for frame, low in enumerate(legs):
            keep(Someone(f"ws-go-{who}-{way}-{frame}", inks, tops[side].split() + low.split(), flip))
