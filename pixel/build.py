"""Draws the tileset into the page: python3 pixel/build.py [a bigger copy of what all share, to look at.png] [--only BIOME …]

With --only it draws the sprites of those biomes and leaves the rest as it is, which is much quicker while you work on one. Build once without it before you commit: only that finds a name that two have.
"""
import argparse
import glob
import hashlib
import importlib
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
from PIL import Image  # noqa: E402

import button  # noqa: E402
import city  # noqa: E402, F401, adds the city to the tiles
import people  # noqa: E402, F401, and the people
import rack  # noqa: E402, F401, and the server rack
import metro  # noqa: E402, F401, and the metro
import icons  # noqa: E402
import letters  # noqa: E402
import ring  # noqa: E402
import rooms  # noqa: E402, F401, and what tells one office from another
import private  # noqa: E402, F401, and what makes one somebody's own
import glass  # noqa: E402, F401, and the walls of a corner office
import exit  # noqa: E402, F401, and the way out of each
import isles  # noqa: E402, F401, and the palms of the islands
import debug  # noqa: E402, F401, and what shows where a biome has left something out
from engine import pack  # noqa: E402
from tiles import ALL  # noqa: E402

# The files with what each biome has of its own, by its key. They become a picture and a list of places in the biome's own folder, web/biomes/<key>/, so what one biome changes
# touches no other's files, and the page only loads those of the biome on show.
BIOMES = {"archipelago": ("islehouse", "islecity", "islestreet"), "neo": ("neomap",), "desert": ("desert", "medina"), "moon": ("luna",), "atlantis": ("atlantis",), "solarpunk": ("solar",), "wasteland": ("wastefolk", "wastecity", "wastemap", "vault"), "station": ("station",), "overgrowth": ("overgrowth",), "upwell": ("upwell",)}
# The large pictures that the train view never shows, as it has shapes for them, and all that is only inside a vault, by how their names begin. They go below all else in their biome's picture: what all share and what the
# train view shows of a biome are one picture for the graphics card, and many take none higher than MOST.
SOLID = re.compile("ws-(boom|wall|way|gang|m-(?!dead|stump|bones|fence))|wv-|og-(gang|m-(ruin|tower|home|lean|church|toppled|wheel|deck|crane|zone|mall|campus|hospital|hotel|slabs|hole))|neo-(gang|m-(home|harbour|lagoon|temple|fort|hilltown|volcano|karst|wreck|ship|freighter|stilts|fishfarm|liftnet|yacht|heads|light|sunken|serpent|market|chapel|boathouse|theatre|pool|rice|garden|shops|pavilion|bungalows|shrine|pottery))")
# Sprites that wait in files of their own until something draws one of them: pictures so large that a map only needs some of them, and what's only seen inside a place. The group that matches is the name of
# the file. The train view has none of them, so they have to be SOLID too.
APART = {"wasteland": re.compile("(wv)-|ws-m-((?:bowl|park|town|yard)[0-9])$")}
MOST, WIDE = 8192, 1024
asked = argparse.ArgumentParser(description="Draw the tileset into the page.")
asked.add_argument("copy", nargs="?", help="where to put a bigger copy of what all share, to look at")
asked.add_argument("--only", nargs="+", choices=BIOMES, metavar="BIOME", help="only what these have of their own")
asked = asked.parse_args()
WEB = os.path.join(os.path.dirname(HERE), "web")
names = {s.name for s in ALL}


def write(path, text):
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def picture(im, path):
    """Saves it, unless the file already shows the same, and says which version it is. Another version of Pillow would else make another file of the same picture."""
    if not (os.path.exists(path) and (had := Image.open(path).convert("RGBA")).size == im.size and had.tobytes() == im.tobytes()):
        im.save(path, "WEBP", lossless=True, exact=True, method=6)
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:10]


def lines(where):
    return json.dumps(where, separators=(",", ":"))


pink = lambda s: s.name.startswith("debug")
sheet, where, (*_, high) = pack([[s for s in ALL if not pink(s)], [s for s in ALL if pink(s)]], WIDE, 1, once=pink)  # the pink cubes come last, so that they move no others
version = picture(sheet, WEB + "/img/atlas.webp")
with open(os.path.join(os.path.dirname(HERE), "cast/cast.json"), encoding="utf-8") as f:
    cast = [m["art"] for m in json.load(f)]
write(WEB + "/atlas.js", f"""// Made by pixel/build.py. Where each sprite that all biomes share is in img/atlas.webp: [x, y, wide, tall, foot x, foot y, tiles x, tiles y].
// Every biome adds its own to WHERE, as they lie right below these on the sheet while it's on show, see sheet.js.
export const SHEET = '/img/atlas.webp?v={version}', SIZE = {json.dumps(sheet.size)};
export const CAST = {json.dumps(cast)};
export const WHERE = {lines(where)};
""")
with open(WEB + "/index.html", encoding="utf-8") as f:
    page = f.read()  # which asks for the sheet early, by the same address
write(WEB + "/index.html", re.sub(r"/img/atlas\.webp\?v=\w+", f"/img/atlas.webp?v={version}", page))
print(f"what all share: {len(ALL)} sprites, {high} rows, {os.path.getsize(WEB + '/img/atlas.webp') // 1024} KB")

def parted(key, mine):
    """The sprites of a biome that are always there, and those of each part."""
    here, parts = [], {}
    for s in mine:
        if found := key in APART and APART[key].match(s.name):
            if not SOLID.match(s.name):
                sys.exit(f"{s.name} is in a file of its own, where the train view never finds it. Name it in SOLID too.")
            parts.setdefault(next(filter(None, found.groups())), []).append(s)
        else:
            here.append(s)
    return here, parts


for key, files in BIOMES.items():
    if asked.only and key not in asked.only:
        continue
    had = len(ALL)
    for name in files:
        importlib.import_module(name)
    mine = ALL[had:]
    if twice := sorted(names & {s.name for s in mine}):
        sys.exit(f"{key} has sprites that are called like others: {', '.join(twice)}")  # one would take the other's place
    names |= {s.name for s in mine}
    all_, (mine, parts) = mine, parted(key, mine)
    own, where_own, (_, low, _) = pack([[s for s in mine if not SOLID.match(s.name)], [s for s in mine if SOLID.match(s.name)]], WIDE)
    if high + low > MOST:
        sys.exit(f"{key} has {low} rows of sprites for the train view, and with the {high} that all share that's more than the {MOST} many graphics cards take. "
                 "Draw fewer or smaller ones, or have the train view build the large ones as shapes and name those in SOLID.")
    home, waiting = f"/biomes/{key}/sprites", []
    for part, some in sorted(parts.items()):
        im, places, _ = pack([some], WIDE, once=lambda s: True)
        im = im.crop((0, 0, max(x + w for x, _, w, *_ in places.values()) + 1, im.height))
        waiting.append(f'"{part}": ["{home}-{part}.webp?v={picture(im, f"{WEB}{home}-{part}.webp")}", {lines(places)}]')
    for old in glob.glob(f"{WEB}{home}-*.webp"):  # of parts that are no more
        if old[len(f"{WEB}{home}-"):-5] not in parts:
            os.remove(old)
    version = picture(own, f"{WEB}{home}.webp")
    write(f"{WEB}{home}.js", f"""// Made by pixel/build.py. Where each of this biome's own sprites is in sprites.webp, as in atlas.js. The train view needs only the upper `high` rows.{" Below them are the parts that wait in files of their own, each with where its sprites are in that." if parts else ""}
import {{own}} from '../../own.js';

export default own('{home}.webp?v={version}', {low}, {lines(where_own)}{", {" + chr(10) + ("," + chr(10)).join(waiting) + chr(10) + "}" if parts else ""});
""")
    apart = sum(os.path.getsize(f"{WEB}{home}-{part}.webp") for part in parts) // 1024
    print(f"{key}: {len(all_)} sprites, {low} rows and {own.height - low} more that the train view needs none of, {os.path.getsize(f'{WEB}{home}.webp') // 1024} KB{f", and {len(parts)} parts of {apart} KB that wait" if parts else ""}")
if asked.only:
    sys.exit()
x, y, w, h = where["icon"][:4]
sheet.crop((x, y, x + w, y + h)).save(WEB + "/img/icon.webp", "WEBP", lossless=True)
button.sheet().save(WEB + "/img/back.webp", "WEBP", lossless=True)
ring.mask().save(WEB + "/img/ring.webp", "WEBP", lossless=True)
letters.write(WEB + "/img")
icons.strip().save(WEB + "/img/stats.webp", "WEBP", lossless=True)
if asked.copy:  # a bigger copy to look at
    big = Image.new("RGBA", sheet.size, "#4a4658")
    big.alpha_composite(sheet)
    big.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(asked.copy)
