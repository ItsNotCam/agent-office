"""Draws the tileset into the page: python3 pixel/build.py [a bigger copy to look at.png]"""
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
import isles  # noqa: E402, F401, and the palms of the archipelago
from engine import pack  # noqa: E402
from tiles import ALL  # noqa: E402

# The files with what each biome has of its own, by its key, in the order they came. A new one goes last. Each gets a block of the sheet below those before
# it, so nothing that was there moves when a biome is added or changed, and the train view only takes its own biome's block to the graphics card.
BIOMES = {"archipelago": ("islehouse", "islecity", "islestreet"), "desert": ("desert", "medina"), "moon": ("luna",), "atlantis": ("atlantis",), "solarpunk": ("solar",), "wasteland": ("wasteland", "wastecity", "wastesettled", "wastemap", "vault")}
# The large pictures that the train view never shows, as it has shapes for them, and all that is only inside a vault, by how their names begin. They go below all blocks: a block and
# what's shared are one picture for the graphics card, and many take none higher than 8192.
SOLID = re.compile("ws-(rock|cog|ball|arches|seats|green|bowl|peak|motorway|airliner|boom|m-)|wv-")
# What wastemap.py has taken the place of. A sheet can't be higher than 16383, so these aren't in it any more.
GONE = re.compile("ws-(rock|ball|arches|seats|green|bowl|peak|pool)")
groups, solid = [list(ALL)], []
for names in BIOMES.values():
    had = len(ALL)
    for name in names:
        importlib.import_module(name)
    groups.append([s for s in ALL[had:] if not SOLID.match(s.name)])
    solid += [s for s in ALL[had:] if SOLID.match(s.name) and not GONE.match(s.name)]
groups.append(solid)

WEB = os.path.join(os.path.dirname(HERE), "web")
sheet, where, tops = pack(groups, 1024)
blocks = {key: [top, end - top] for key, top, end in zip(BIOMES, tops[1:], tops[2:])}
out = io.BytesIO()
sheet.save(out, "WEBP", lossless=True, exact=True, method=6)
with open(WEB + "/img/atlas.webp", "wb") as f:
    f.write(out.getvalue())
with open(os.path.join(os.path.dirname(HERE), "cast/cast.json"), encoding="utf-8") as f:
    cast = [m["art"] for m in json.load(f)]
version = hashlib.sha256(out.getvalue()).hexdigest()[:10]
with open(WEB + "/atlas.js", "w", encoding="utf-8") as f:
    f.write("// Made by pixel/build.py. Where each sprite is in img/atlas.webp: [x, y, wide, tall, foot x, foot y, tiles x, tiles y].\n"
            "// Every biome's own are in a block of the sheet, [top, how high], below what all of them share.\n")
    f.write(f"export const SHEET = '/img/atlas.webp?v={version}', SIZE = {json.dumps(sheet.size)};\n")
    f.write(f"export const BLOCKS = {json.dumps(blocks)};\n")
    f.write(f"export const CAST = {json.dumps(cast)};\nexport const WHERE = {json.dumps(where, separators=(',', ':'))};\n")
with open(WEB + "/index.html", encoding="utf-8") as f:
    page = f.read()  # which asks for the sheet early, by the same address
with open(WEB + "/index.html", "w", encoding="utf-8") as f:
    f.write(re.sub(r"/img/atlas\.webp\?v=\w+", f"/img/atlas.webp?v={version}", page))
x, y, w, h = where["icon"][:4]
sheet.crop((x, y, x + w, y + h)).save(WEB + "/img/icon.webp", "WEBP", lossless=True)
button.sheet().save(WEB + "/img/back.webp", "WEBP", lossless=True)
ring.mask().save(WEB + "/img/ring.webp", "WEBP", lossless=True)
letters.write(WEB + "/img")
icons.strip().save(WEB + "/img/stats.webp", "WEBP", lossless=True)
colours = len(sheet.getcolors(1 << 24))
print(f"{len(ALL)} sprites, {sheet.width}x{sheet.height}, {colours - 1} colours, {os.path.getsize(WEB + '/img/atlas.webp') // 1024} KB")
if len(sys.argv) > 1:  # a bigger copy to look at
    big = Image.new("RGBA", sheet.size, "#4a4658")
    big.alpha_composite(sheet)
    big.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])
