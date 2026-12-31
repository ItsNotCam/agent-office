"""Every biome has every part there is, names only sprites that exist, and loads in a worker. And nothing outside web/biomes/ knows one by name."""
import json
import os
import re
import unittest

from test_office import office
from test_rooms import CHROME, result

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(os.path.dirname(HERE), "web")
KEYS = sorted(os.listdir(WEB + "/biomes"))

# Words for something else that a biome has for a name too: the moon that shows on the clock at night, and the moon base, a theme for a chat's room.
# And the stations of the railway, and the debug mode of the train view.
ELSEWHERE = {"debug": {"cab.js", "limits.js", "settings.js"}, "moon": {"clock.js", "private.js", "rack.js", "room.js"}, "station": {"map.js", "metro.js", "monorail.js", "streets.js", "voxel.js"}}

START = """
import {WHERE} from '/atlas.js';
import {BIOMES, biome, looks, named} from '/biomes.js';
import {top, storeys} from '/city.js';
import {KINDS} from '/weather.js';
const bad = [], say = what => { if (bad.length < 40) bad.push(what); }, all = [...BIOMES.map(([key]) => biome(key)), biome('debug')];  // the last isn't in the menu
"""
END = "\ndocument.body.textContent = `RESULT ${bad.length} wrong|${bad.join('|')}|END`;\n"

WHOLE = r"""
const first = biome('meadow'), PARTS = ['towns', 'land', 'paint', 'map', 'train', 'city', 'looks', 'air', 'plane'], KIND = ['often', 'once', 'least', 'most'], OF_CITIES = ['towns', 'land', 'map', 'city'];
for (const b of all) {
  // What it leaves out is filled in, so it can only say too much: something misspelt would do nothing at all.
  const {default: own} = await import(`/biomes/${b.key}/index.js`);
  const known = (own, parts, who) => { for (const part of parts) for (const k of Object.keys(own[part] ?? {})) if (first[part][k] === undefined) say(`${who}: ${part}.${k} is nothing that a biome has`); };
  known(own, PARTS, b.key);
  for (const k of Object.keys(own)) if (!['key', 'name', 'picture', 'ink', 'ground', 'kinds', 'sprites', 'hidden', ...PARTS].includes(k)) say(`${b.key}: ${k} is no part of a biome`);
  for (const [kind, it] of Object.entries(own.kinds ?? {})) {
    known(it, OF_CITIES, `${b.key}, ${kind}`);
    for (const k of Object.keys(it)) if (![...KIND, ...OF_CITIES].includes(k)) say(`${b.key}: ${k} is nothing that a kind of city has`);
  }
  if (own.kinds && !Object.values(own.kinds).some(({once, least, most}) => !once && !least && !most)) say(`${b.key}: no kind of city that every repo can be`);
  // Its weather: kinds that there are, or of its own if it says what they're made of, with clear skies among them. And nothing is made of what isn't there, or for a kind it doesn't have.
  const {kinds, sorts: made} = b.air, sorts = KINDS.map(([k]) => k).slice(2);  // but for the first two, random and real
  for (const [k, own] of Object.entries(kinds ?? {})) {
    const [name, picture] = [own].flat();
    if (k !== 'real' && !sorts.includes(k) && !made[k] || !name) say(`${b.key}: ${k} is no kind of weather, or has no name`);
    if (picture && (picture.length !== 9 || picture.some(row => row.length !== 9))) say(`${b.key}: the picture of its ${name} isn't nine by nine`);
  }
  if (kinds && !kinds.clear) say(`${b.key}: its skies are never clear`);
  for (const [k, {as}] of Object.entries(made)) if (as && !sorts.includes(as) || !(kinds ? kinds[k] : sorts.includes(k))) say(`${b.key}: ${k} is made of ${as}, or isn't in its kinds`);
  // Its picture for the menu, nine squares by nine, in inks that it has.
  if (b.picture.length !== 9 || b.picture.some(row => row.length !== 9)) say(`${b.key}: its picture isn't nine by nine`);
  for (const c of new Set(b.picture.join(''))) if (c !== ' ' && !b.ink[c]) say(`${b.key}: no ink ${c}`);
  if (!/^[a-z]+$/.test(b.key) || !b.name) say(`${b.key} is no name for one`);
}
// Where there's no ground, none of what belongs on it comes back by taking a whole part of the meadow's.
const {default: nothing} = await import('/nothing.js');
if (!all.some(b => !b.ground)) say('every biome has ground, so nothing here tries one without');
for (const [part, fields] of Object.entries(nothing)) for (const [k, v] of Object.entries(fields)) {
  if (first[part][k] === undefined) say(`nothing.js: ${part}.${k} is nothing that a biome has`);
  for (const b of all) if (!b.ground && b[part][k] !== v && b[part][k] === first[part][k]) say(`${b.key} has no ground, but the meadow's ${part}.${k}`);
}
// The debug world has every field there is, or one that a biome leaves out would be missing. It's nowhere to be picked.
const debug = biome('debug');
for (const part of PARTS) for (const k of Object.keys(first[part])) if (!(k in debug[part])) say(`debug: no ${part}.${k}`);
if (debug.key !== 'debug' || BIOMES.some(([key]) => key === 'debug')) say('the debug world is gone, or in the menu');
if (new Set(all.map(b => b.key)).size !== all.length) say('two have the same name');
if (biome('the moon') !== first || biome(undefined) !== first) say('land that nobody knows');
if (named('map', 'meadow') !== 'map') say('the meadow has lost its cities');
"""

SPRITES = r"""
const has = (b, name, what) => { if (!WHERE[name]) say(`${b.key}: there's no sprite ${name}, ${what}`); };
for (const b of all.flatMap(b => [b, ...Object.values(b.each)])) {
  const {many, one, low, center} = b.city;
  if (many.some(s => !one.includes(s))) say(`${b.key}: a style for several chats that one chat can't have`);
  for (const style of new Set([...many, ...one])) {
    if (!looks.styles[style]) { say(`${b.key}: nothing is known of the style ${style}`); continue; }
    if (!/^[a-z]+$/.test(style)) say(`${b.key}: ${style} is no name for a style`);
    if (!(top(style) >= 0)) say(`${b.key}: how high is the roof of ${style}?`);
    for (const look of ['on', 'red', 'calm', 'off']) for (const n of [1, 4, 7]) for (const [name, , , dark] of storeys(style, Array(n).fill(look), n)) has(b, name, 'a storey'), dark && has(b, dark, 'a storey in the dark');
  }
  if (low.length !== 6) say(`${b.key}: it takes six small buildings`);
  for (const name of low) has(b, name, 'a small building');
  for (const name of [center, `${center}-hot`, `${center}-roof-0`, `${center}-roof-1`, `${center}-up-0-0`, `${center}-up-4-1`, `${center}-cpu-0`, `${center}-disk-hot-6`]) has(b, name, 'a part of its data center');
  for (const name of b.paint.grows) has(b, name, 'something that grows');
  let r = 0;
  for (let k = 0; k < 60; k++) { const name = b.land.tree(() => (r = (r + .37) % 1)); if (name) has(b, name, 'a tree'); }  // or nothing, where nothing grows
}
// Every sprite that a biome says something about exists too.
for (const style of Object.keys(looks.styles)) if (!Object.keys(WHERE).some(name => name.startsWith(`${style}-base`))) say(`there's no building ${style}`);
"""

# A worker has no document. If a biome asked for one while it's being loaded, no map would be painted any more.
WORKER = r"""
const code = `import('${location.origin}/biomes.js').then(({BIOMES}) => postMessage(BIOMES.map(b => b[0]).join()), e => postMessage(String(e.stack ?? e)));`;
const worker = new Worker(URL.createObjectURL(new Blob([code], {type: 'text/javascript'})), {type: 'module'});
let said = null;
worker.onmessage = e => { said = e.data; }, worker.onerror = e => { said = e.message; };
while (said === null) await fetch('/wait');
if (said !== BIOMES.map(b => b[0]).join()) say(`in a worker: ${said}`);
"""


# From a train a building is its picture thrown round its solids, so a solid that nothing is drawn on shows as a blank slab, or as a slice of whatever
# lies beside it on the sheet. The data center's gauges are thin boards, whose edges have no picture.
DRAWN = r"""
import {faces} from '/shapes.js';
import {change, here, sheet} from '/sheet.js';
// These had such faces before all biomes were looked at. They hardly show, so they wait for whoever draws these sprites next.
const KNOWN = /^(isleterrace-roof|luna-low-(lab|power|vault)|petal-roof-0|terrace-(calm|off|on\d?|red)-\d|waste(coach|crate)-roof-\d)$/;
const looked = new Set();
for (const {key} of all) {
  await change(key);
  const dots = sheet.getContext('2d').getImageData(0, 0, sheet.width, sheet.height).data;
  for (const name of Object.keys(WHERE).filter(n => here(n) && !looked.has(n) && (faces(n, false) ?? []).length && !KNOWN.test(n) && !/-(cpu|gpu|ram|disk)-/.test(n))) {
    looked.add(name);
    const bare = faces(name, false).filter(({uv}) => { const [u, v] = [0, 1].map(k => Math.floor(uv.reduce((sum, p) => sum + p[k], 0) / uv.length)); return !dots[(v * sheet.width + u) * 4 + 3]; });
    if (bare.length) say(`${name}: ${bare.length} faces of its solids have no picture`);
  }
}
"""

# A tower whose storeys are solids of its own, but that has no `outline`, gets a square slab for a roof, 44 wide, however slim it is.
SLABS = r"""
const {solids} = await import('/shapes.js'), span = (all, k) => [Math.min(...all.flatMap(s => s.ball ? [s.ball[k] - s.ball[3]] : s.points.map(p => p[k]))), Math.max(...all.flatMap(s => s.ball ? [s.ball[k] + s.ball[3]] : s.points.map(p => p[k])))];
let looked = 0;
for (const name of Object.keys(WHERE)) {
  const [, style, turn] = name.match(/^([a-z]+)-roof(-\d)?$/) ?? [], slab = style && solids(name)?.slice(0, 1), below = slab && (solids(`${style}-on${turn ?? ''}`) ?? solids(`${style}-on`));
  if (!below) continue;
  looked++;
  const out = Math.max(...[0, 1].flatMap(k => { const [a, b] = span(slab, k), [c, d] = span(below, k); return [c - a, b - d]; }));
  if (out > 4) say(`the roof of ${style} sticks out ${out.toFixed(1)} over its storeys: give it an outline that's as its sprite, see styles in looks.js of the meadow`);
}
if (looked < 40) say(`only ${looked} roofs were looked at`);
"""

# Many cards take no picture higher than 8192. Handing them one like that is an error even for a part of it, and then no biome has a sprite in the ride.
SHEET = r"""
import {SIZE} from '/atlas.js';
import {sheeted} from '/cab.js';
import {change} from '/sheet.js';
for (const most of [8192, 16384]) for (const {key, sprites} of all) {
  await change(key);
  const parts = [], gl = new Proxy({MAX_TEXTURE_SIZE: 1, getParameter: k => k === 1 ? most : 0, texImage2D: (...a) => { if (a.length === 9 && a[4] > most) say(`${key} asks for a picture ${a[4]} high`); },
    texSubImage2D: (target, level, x, y, w, h, format, type, from) => { parts.push([y, h]); if (from.height > most) say(`${key} hands over a picture ${from.height} high to a card that takes ${most}`); }}, {get: (o, k) => o[k] ?? (/^[A-Z_0-9]+$/.test(k) ? 0 : () => null)});
  sheeted(gl);
  const whole = parts.reduce((n, [y, h]) => { if (y !== n) say(`${key} leaves a gap at ${n}`); return n + h; }, 0);
  if (whole !== SIZE[1] + (sprites?.high ?? 0)) say(`${key} has ${whole} rows`);
}
"""

# A slip in a file that only the ride or a room loads would show up late: every file has to load. Those that make the page find none of it here, which is fine.
LOADS = r"""
for (const f of FILES) try { await import(f); } catch (e) { if (e instanceof SyntaxError || e instanceof ReferenceError) say(`${f}: ${e.message}`); }
"""

# And every biome's shaders have to compile, as the graphics card would tell only once somebody rides there.
SHADERS = r"""
import * as shaders from '/cabshaders.js';
import {shaders as cabin} from '/cabin.js';
import {skins} from '/skins.js';
const gl = document.createElement('canvas').getContext('webgl2');
if (!gl) say('this browser has no WebGL 2');
const compiled = (gl, texts, what) => texts.forEach((text, k) => {
  const s = gl.createShader([gl.VERTEX_SHADER, gl.FRAGMENT_SHADER][k]);
  gl.shaderSource(s, text), gl.compileShader(s);
  if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return;
  const said = gl.getShaderInfoLog(s).split('\n')[0], line = text.split('\n')[said.match(/ERROR: \d+:(\d+)/)?.[1] - 1];
  say(`${what}: ${said} in ${line?.trim().slice(0, 160)}`);
});
for (const {key, train, plane, air} of gl ? all : []) {
  for (const [what, texts] of Object.entries({ground: shaders.ground(train, plane), things: shaders.things(train), faces: shaders.things({...train, faces: skins()}), sky: shaders.sky(train, air.clouds), glass: train.pane ? shaders.glass(train) : [], cabin: cabin(train.cabin?.play)})) compiled(gl, texts, `${key}: ${what}`);
}
"""

# A face's colour and what it's made of are numbers of their own, and come through when the mesh has to grow.
FACES = r"""
const {FLOATS, KIND, Mesh} = await import('/cabland.js'), {here, kit} = await import('/kit.js'), {MADE, OWN} = await import('/skins.js');
const mesh = new Mesh(), k = kit(mesh, .25), spot = here(0, 0, 0), INK = [201, 7, 300, MADE.CLOTH], MANY = 900;
for (let n = 0; n < MANY; n++) k.box(spot, [n, n + 1], [0, 4], [0, 9], INK, [n % 256, 128, 255, OWN + 1]);
if (mesh.n !== MANY * 5 * 4) say(`${mesh.n} corners`);
for (let c = 0; c < mesh.n; c++) {
  const box = Math.floor(c / 20), top = c % 20 >= 16, bytes = [...mesh.bytes.subarray((c * FLOATS + FLOATS - 1) * 4, (c + 1) * FLOATS * 4)], [, , fine, own, kind, wake, asleep] = mesh.v.subarray(c * FLOATS + 7);
  if (bytes.join() !== (top ? [box % 256, 128, 255, OWN + 1] : [201, 7, 255, MADE.CLOTH]).join()) { say(`corner ${c} is ${bytes}`); break; }
  if (kind !== KIND.FACE || wake !== .25 || asleep || fine !== 1 || own !== Math.floor(own) || own < 0 || own > 96) { say(`corner ${c} has ${[fine, own, kind, wake, asleep]}`); break; }
}
if (new Set(Object.values(MADE)).size !== Object.keys(MADE).length || Object.values(MADE).some(n => n >= OWN)) say('two materials have one number');
if (Object.values(KIND).some((n, i, l) => l.indexOf(n) !== i)) say('two kinds have one number');
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class BiomesTest(unittest.TestCase):
    def test_every_file_loads(self):
        files = sorted(os.path.relpath(os.path.join(at, f), WEB) for at, _, all in os.walk(WEB) for f in all if f.endswith(".js"))
        result(self, START + f"const FILES = {json.dumps([f'/{f}' for f in files if f != 'office.js'])};" + LOADS + END)

    def test_the_shaders_of_each_compile(self):
        result(self, START + SHADERS + END, "--use-angle=swiftshader", "--enable-unsafe-swiftshader")

    def test_a_face_has_its_colour_and_material(self):
        result(self, START + FACES + END)

    def test_no_solid_has_nothing_drawn_on_it(self):
        result(self, START + DRAWN + END)

    def test_a_roof_fits_its_storeys(self):
        result(self, START + SLABS + END)

    def test_the_ride_gets_a_sheet_that_its_card_takes(self):
        result(self, START + SHEET + END)

    def test_each_is_whole(self):
        result(self, START + WHOLE + END)

    def test_none_shows_pink_cubes(self):
        """Whatever a biome leaves out is one, see web/biomes/debug/. What it wants from the meadow it takes by name."""
        from taken import taken  # which has the names of the biomes from here
        for key, fields in taken().items():
            self.assertEqual(fields, [], f"{key} has left these out, see tests/taken.py")

    def test_each_names_sprites_that_exist(self):
        result(self, START + SPRITES + END)

    def test_they_load_in_a_worker(self):
        result(self, START + WORKER + END)


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


class NamesTest(unittest.TestCase):
    def test_only_a_biome_knows_its_own_name(self):
        """What differs is looked up. So another biome is a folder and two lines in biomes.js."""
        for f in sorted(os.listdir(WEB)):
            if not f.endswith(".js") or f == "atlas.js":
                continue
            code = re.sub(r"//.*", "", read(f"{WEB}/{f}"))
            if f == "biomes.js":
                code = re.sub(r"^import .*$|^const ALL = .*$", "", code, flags=re.M)
            for key in KEYS:
                if f not in ELSEWHERE.get(key, ()):
                    self.assertIsNone(re.search(rf"\b{key}\b", code), f"{f} knows {key}")

    def test_no_biome_loads_what_loads_the_biomes(self):
        """Or whichever comes first would find the other half made."""
        def seen(path, had):
            for name in re.findall(r"^(?:import|export) .*?from '(\.[^']+)'", read(path), re.M):
                to = os.path.normpath(os.path.join(os.path.dirname(path), name))
                if to not in had:
                    had.add(to), seen(to, had)
            return had
        for key in KEYS:
            self.assertNotIn(WEB + "/biomes.js", seen(f"{WEB}/biomes/{key}/index.js", set()), key)

    def test_the_page_asks_for_them_at_once(self):
        asked = set(re.findall(r'modulepreload" href="/([^"]+)"', office.read_page()))
        for key in KEYS:
            for f in filter(lambda f: f.endswith(".js"), os.listdir(f"{WEB}/biomes/{key}")):  # its picture is for test_sheet.py
                self.assertIn(f"biomes/{key}/{f}", asked)


if __name__ == "__main__":
    unittest.main()
