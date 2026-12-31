"""What a biome takes over from the meadow without saying so. Go through it before a biome is finished: that's how lamp posts came to the seabed and meteors to a place without ground.

  python3 -B tests/taken.py station            what this one has from the meadow
  python3 -B tests/taken.py                    the same for all of them
"""
import functools
import http.server
import json
import re
import subprocess
import sys
import tempfile
import threading

from test_biomes import KEYS, WEB
from test_rooms import CHROME, Pages

# What there is to see, hear or meet because of a field. Whatever has no line here is named as it is. Numbers and what only says how something is counted are left out below.
SEEN = {
    "towns.hut": "where a city's own data center stands", "paint.grass": "the colours of parks", "paint.water": "the colours of ponds", "paint.rails": "the colours of rails", "paint.bridge": "bridges of stone", "train.plant": "how trees and bushes are drawn",
    "land.shape": "hills and lakes", "land.shore": None, "land.river": "a river", "land.fields": "fields", "land.bores": "tunnels through mountains", "land.tree": "trees between a city's houses",
    "land.cut": "water that's cut into the land", "paint.scatter": "trees, bushes and mountains on the land", "paint.grows": None, "paint.lamps": "lamp posts", "paint.streets": "streets", "paint.railway": "a track with sleepers",
    "paint.paving": "the colours of streets", "paint.crops": "the colours of fields", "map.peak": "the colours of mountains", "map.autos": "cars", "map.walkers": "people in plain clothes", "map.trains": "both trains, with their stations and tunnels",
    "map.glow": "the light of street lamps round a city", "train.sky": "the sky, with clouds, stars, a sun and a moon", "train.horizon": "mountains far off", "train.rock": "mountains of grey rock", "train.water": "how water looks",
    "train.land": "grass", "train.bank": "the sides of cuttings", "train.tufts": "grass and flowers along the line", "train.stone": "stones along the line", "train.poles": "poles with wires along the line", "train.plants": "round trees and bushes",
    "train.railway": "rails, banks and bridges of stone", "train.platform": "platforms with a waiting room of brick", "train.people": "people in plain clothes at the stops", "train.mouth": "the ends of tunnels", "train.lamps": "iron lamp posts",
    "train.falls": "rain and snow in the ride", "train.cabin": "the cab of a train", "train.board": "the colours of station signs", "train.streets": "streets in the ride", "train.colours": "the colours of the sky", "train.haze": "how hazy it is",
    "train.murk": "how fog and grey skies look in the ride", "train.shadow": "how dark shadows are", "train.bore": "brick inside tunnels", "city.ground": "the streets round a city's blocks", "city.many": "the office buildings", "city.one": "the office buildings of a single chat",
    "city.low": "small houses", "city.center": "the data center", "city.link": "bridges between the towers of a chat", "city.building": None, "air.kinds": "every kind of weather, by its name", "air.sorts": "rain, snow, storms and fog as they are",
    "air.hits": "meteors that hit the ground", "air.clouds": "clouds and their shadows", "air.hues": "the colours of dusk and dawn", "plane": "the plane", "plane.parts": "the shape of the plane", "plane.ink": "the colours of the plane",
}
# What only shows where there's land, so a biome without has nothing of it.
LAND = ["paint.grass", "paint.water", "paint.crops", "paint.bridge", "map.peak", "train.bank", "train.rock", "train.plant", "train.bore", "train.mouth", "train.lamps"]
LIST = r"""
const {BIOMES, biome} = await import('/biomes.js'), {default: nothing} = await import('/nothing.js'), PARTS = ['towns', 'land', 'paint', 'map', 'train', 'city', 'air', 'plane'], first = biome(BIOMES[0][0]), out = {};
for (const [key] of BIOMES) {
  const b = biome(key);
  // A null of the meadow's does what the meadow does. What's false, 0 or empty there isn't anything that could be taken over.
  out[key] = b === first ? [] : PARTS.flatMap(p => Object.keys(first[p]).filter(k => b[p][k] === first[p][k] && !(p in nothing && k in nothing[p] && !b.ground) && (b.ground || !LAND.includes(`${p}.${k}`)) && (SEEN[`${p}.${k}`] || ![false, 0, ''].includes(first[p][k]) && first[p][k] !== null && typeof first[p][k] !== 'number' && !(first[p][k].length === 0))).map(k => `${p}.${k}`));
}
document.body.textContent = `TAKEN ${JSON.stringify(out)} END`;
"""


def taken():
    pages = type("Asked", (Pages,), {"check": f"const SEEN = {json.dumps(SEEN)}, LAND = {json.dumps(LAND)};" + LIST})
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(pages, directory=WEB))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        page = subprocess.run([CHROME, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", "--virtual-time-budget=20000", "--dump-dom", f"http://127.0.0.1:{server.server_port}/check.html"],
                              capture_output=True, text=True, timeout=60).stdout
    server.shutdown()
    found = re.search(r"TAKEN (\{.*\}) END", page, re.S)
    if not found:
        sys.exit("The page never answered.")
    return json.loads(found[1])


if __name__ == "__main__":
    asked = sys.argv[1:]
    if wrong := set(asked) - set(KEYS):
        sys.exit(f"There's no biome called {', '.join(sorted(wrong))}, only {', '.join(KEYS)}.")
    for key, fields in taken().items():
        if asked and key not in asked or not fields:
            continue
        print(f"{key} has from the meadow:")
        for field in fields:
            if (seen := SEEN.get(field, "")) is not None:
                print(f"  {field:<16} {seen}".rstrip())
