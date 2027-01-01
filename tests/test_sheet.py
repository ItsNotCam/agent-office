"""The sprites: what all biomes share is one picture, and each biome's own are another, which is only loaded when that biome is on show."""
import json
import os
import re
import struct
import unittest

import test_labels
from test_biomes import KEYS, WEB, read
from test_office import office
from test_rooms import CHROME, result

START = """
const biomes = await import('/biomes.js'), {SHEET, SIZE, WHERE} = await import('/atlas.js'), {BIOMES, biome, picked} = biomes, keys = BIOMES.map(([key]) => key);
const bad = [], say = what => { if (bad.length < 40) bad.push(what); };
const wait = async () => { await fetch('/wait'), await new Promise(go => setTimeout(go, 20)); };
try {
"""
END = "\n} catch (e) { say(e.stack); }\ndocument.body.textContent = `RESULT ${bad.length} wrong|${bad.join('|')}|END`;\n"

# From each biome to every other. On the sheet are its own sprites then, and what's drawn with them is the same whichever biome was there before: by day with some of it in the dusk or
# asleep, by night, and in snow. So no copy of the sheet stays behind, whose sprites would be somewhere else.
CHANGES = r"""
const rows = key => Math.max(0, ...[...biome(key).sprites?.names ?? []].map(n => WHERE[n][1] + WHERE[n][3]));
keys.sort((a, b) => rows(b) - rows(a));  // the highest first, so that a copy which stays behind has room for all others
localStorage.clear(), localStorage.setItem('biome', keys[0]);
const {change, here, ready, sheet} = await import('/sheet.js'), {Scene} = await import('/scene.js'), daylight = await import('/daylight.js'), snow = await import('/snow.js'), weather = await import('/weather.js');
await ready;
const dots = (from, y, h) => { const c = Object.assign(document.createElement('canvas'), {width: SIZE[0], height: h}).getContext('2d', {willReadFrequently: true}); return c.drawImage(from, 0, -y), new Uint32Array(c.getImageData(0, 0, SIZE[0], h).data.buffer); };
const same = (a, b) => a.length === b.length && a.every((v, k) => v === b[k]), pictures = {};
for (const src of [SHEET, ...keys.map(key => biome(key).sprites?.src)].filter(Boolean)) { const img = pictures[src] = Object.assign(new Image(), {src}); await img.decode(); }
const shared = dots(pictures[SHEET], 0, SIZE[1]), common = Object.keys(WHERE).filter(n => WHERE[n][1] < SIZE[1] && !/^a-/.test(n)).filter((_, n) => n % 9 === 0);
// What a drawing looks like, as one number.
const sum = canvas => new Uint32Array(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.buffer).reduce((h, v) => Math.imul(h ^ v, 16777619) >>> 0, 2166136261);
const canvas = document.createElement('canvas'), WIDE = 26;
function drawings(key) {
  const own = [...biome(key).sprites?.names ?? []].filter((_, n) => n % 3 === 0), all = [...own, ...common], s = new Scene(canvas, 1, 1), W = 1300, H = Math.ceil(all.length / WIDE) * 60 + 200;
  // They stand in rows across the page. A third of them is asleep, and a third is in the dusk round a city.
  s.things = all.map((name, n) => { const u = (n % WIDE) * 3, v = Math.floor(n / WIDE) * 7.5 + 12; return {name, x: (v + u) / 2, y: (v - u) / 2, z: 0, order: n, stays: true, group: n % 3 ? 'awake' : 'asleep', dim: n % 3 === 1 ? .42 : 0}; });
  Object.assign(s, {left: 40, top: 20, w: W, h: H, part: [0, 0, W, H], times: 1, zoom: 1, dusk: new Map([['asleep', 1]]), clock: 0}), Object.assign(canvas, {width: W, height: H});
  const out = {}, draw = what => { canvas.getContext('2d').clearRect(0, 0, W, H), s.draw(), out[what] = sum(canvas); };
  draw('by day');
  weather.pick('snow');
  const flakes = {moving: []};  // only the snow on what stands, as there's no ground here
  if (weather.snows()) { snow.step(flakes, 100); for (let n = 0; n < 60; n++) snow.step(flakes, .2); s.caps = flakes.caps, draw('in snow'); }
  weather.pick('clear'), s.caps = null;
  for (let n = 0; n < 60; n++) snow.step(flakes, 10);  // it melts again
  daylight.pick('night'), daylight.step(9), daylight.step(9);
  s.hour = Object.create(daylight.hour, {beams: {value() {}}, ground: {value() {}}}), draw('at night');
  daylight.pick('day'), daylight.step(9), daylight.step(9);
  s.hour = daylight.inCity();
  if (s.hour) draw('in the light of its cities');
  return out;
}
const first = {}, heard = [];
document.addEventListener('biome', () => heard.push(picked()));
let last = keys[0], many = 0;
async function to(key) {
  await change(key), many++;
  if (picked() !== key || localStorage.getItem('biome') !== key || heard.at(-1) !== key) say(`${last} to ${key}: it's ${picked()}`);
  const {sprites} = biome(key), looks = drawings(key);
  if (!first[key]) {
    first[key] = looks;
    if (sheet.height !== SIZE[1] + (sprites ? pictures[sprites.src].height : 0)) say(`${key}: the sheet is ${sheet.height} high`);
    if (!same(dots(sheet, 0, SIZE[1]), shared)) say(`${key}: what all share is wrong on the sheet`);
    if (sprites && !same(dots(sheet, SIZE[1], pictures[sprites.src].height), dots(pictures[sprites.src], 0, pictures[sprites.src].height))) say(`${key}: its own are wrong on the sheet`);
    for (const [name, [, y, , h]] of Object.entries(WHERE)) if (here(name) !== (y < SIZE[1] || !!sprites?.names.has(name)) || here(name) && y + h > sheet.height) say(`${key}: ${name} is ${here(name) ? '' : 'not '}on the sheet`);
    if (new Set(Object.values(looks)).size !== Object.keys(looks).length) say(`${key}: two of its drawings look the same`);
  }
  for (const what in looks) if (looks[what] !== first[key][what]) say(`${last} to ${key}: it's drawn differently ${what}`);
  last = key;
}
for (const key of keys) await to(key);
for (const a of keys) for (const b of keys) if (a !== b) { if (last !== a) await to(a); await to(b); }
if (heard.length !== many) say(`${heard.length} are heard of ${many} changes`);
if (!keys.some(key => first[key]['in snow'])) say('it never snows');
// Of two that are asked for at once, the last one counts.
heard.length = 0, await Promise.all([change(keys[1]), change(keys[2])]);
if (heard.join() !== keys[2]) say(`two at once: ${heard}`);
"""

# When a biome's picture doesn't load, the page says so, and all stays as it was. Then it can be picked again.
LOST = r"""
localStorage.clear(), localStorage.setItem('biome', keys[1]);
document.body.insertAdjacentHTML('beforeend', '<button id="gear"></button><div id="settings" popover></div><ol id="overdraw"></ol><dl id="timing"></dl>');
await import('/settings.js');
const {loaded, ready, sheet} = await import('/sheet.js'), now = async () => (await import('/sheet.js')).loaded.key, menu = document.querySelector('#biome'), said = () => { const t = document.querySelector('.toast'); return t && !t.hidden ? t.textContent : ''; };
const missing = await ready, heard = [], {sprites} = biome(keys[2]), sum = () => new Uint32Array(sheet.getContext('2d').getImageData(0, 0, sheet.width, sheet.height).data.buffer).reduce((h, v) => Math.imul(h ^ v, 16777619) >>> 0, 1), was = sum();
if (missing || said()) say(`something was missing from the start: ${missing}, ${said()}`);
document.addEventListener('biome', () => heard.push(picked()));
const pick = to => { menu.value = to, menu.dispatchEvent(new Event('change')); }, src = sprites.src;
sprites.src = '/img/none.webp', pick(keys[2]);
if (picked() !== keys[1] || sum() !== was) say('it goes over before the picture is there');
for (let n = 0; n < 200 && !said(); n++) await wait();
if (!said().includes(biome(keys[2]).name) || !said().includes(biome(keys[1]).name)) say(`it says "${said()}"`);
if (menu.value !== keys[1] || picked() !== keys[1] || localStorage.getItem('biome') !== keys[1] || await now() !== keys[1] || sum() !== was || heard.length) say(`without its picture it's ${picked()} with ${await now()} on the sheet, and the menu says ${menu.value}`);
sprites.src = src, pick(keys[2]);
for (let n = 0; n < 200 && !heard.length; n++) await wait();
if (menu.value !== keys[2] || picked() !== keys[2] || localStorage.getItem('biome') !== keys[2] || await now() !== keys[2] || sum() === was) say('it cannot be picked again');
// Another tab of the browser picks one: this one goes over too, once its picture is there.
heard.length = 0, localStorage.setItem('biome', keys[3]);
if (picked() !== keys[2]) say('another tab changes it before the picture is there');
dispatchEvent(new StorageEvent('storage', {key: 'biome', newValue: keys[3]}));
for (let n = 0; n < 200 && !heard.length; n++) await wait();
if (picked() !== keys[3] || await now() !== keys[3] || menu.value !== keys[3]) say(`another tab picks ${keys[3]}, and here it's ${picked()}`);
"""

# And when that happens as the page loads, there's nothing to stay with. It's the first biome then, which has none of its own, and what was picked is kept for the next time.
LOST_AT_FIRST = r"""
localStorage.clear(), localStorage.setItem('biome', keys[1]);
biome(keys[1]).sprites.src = '/img/none.webp';
document.body.insertAdjacentHTML('beforeend', '<button id="gear"></button><div id="settings" popover></div><ol id="overdraw"></ol><dl id="timing"></dl>');
await import('/settings.js');
const {ready} = await import('/sheet.js'), missing = await ready;
await wait();
const {loaded} = await import('/sheet.js'), menu = document.querySelector('#biome'), said = document.querySelector('.toast')?.textContent ?? '';
if (missing !== biome(keys[1]).name || !said.includes(missing)) say(`it misses ${missing} and says "${said}"`);
if (picked() !== keys[0] || loaded?.key !== keys[0] || menu.value !== keys[0]) say(`it's ${picked()} with ${loaded?.key} on the sheet, and the menu says ${menu.value}`);
if (localStorage.getItem('biome') !== keys[1]) say('what was picked is forgotten');
"""

# The whole page asks for the picture of the biome that was picked, early, and for no other's until that is picked.
PAGE = """
const say = m => bad.add(m);
localStorage.clear(), sessionStorage.clear();
localStorage.setItem('view', 'office'), localStorage.setItem('by-repo', 'true'), localStorage.setItem('biome', FIRST);
const f = Object.assign(document.createElement('iframe'), {width: 1300, height: 820, src: '/'});
document.body.append(f);
await new Promise(r => f.addEventListener('load', r));
f.contentWindow.performance.setResourceTimingBufferSize(2000);  // it keeps 250 otherwise, about as many as the page has files
f.contentDocument.addEventListener('securitypolicyviolation', e => say(`it wanted ${e.blockedURI}`));
const $ = id => f.contentDocument.getElementById(id), until = async (what, test) => { for (let n = 0; n < 400; n++) { if (test()) return; await wait(25); } say(`it never got to ${what}`); };
await until('the map', () => $('tags').querySelector('.plate') && !$('sky').hidden);
const asked = () => [...new Set(f.contentWindow.performance.getEntriesByType('resource').map(r => r.name.match(/biomes.([a-z]+).sprites.webp/)?.[1]).filter(Boolean))].join();
if (asked() !== FIRST) say(`with ${FIRST} it asks for the sprites of ${asked()}`);
if (f.contentWindow.performance.getEntriesByType('resource').find(r => r.name.includes(`${FIRST}/sprites.webp`))?.initiatorType !== 'link') say('it only asks for them once its code is there');  // and not early.js before that
$('biome').value = SECOND, $('biome').dispatchEvent(new f.contentWindow.Event('change'));
await until('the other biome', () => localStorage.getItem('biome') === SECOND);
await until('the sprites of the other', () => asked() === `${FIRST},${SECOND}`);
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class SheetTest(unittest.TestCase):
    check = test_labels.LabelsTest.check

    def test_from_each_biome_to_every_other(self):
        result(self, START + CHANGES + END)

    def test_a_picture_that_does_not_load(self):
        result(self, START + LOST + END)

    def test_a_picture_that_does_not_load_at_first(self):
        result(self, START + LOST_AT_FIRST + END)

    def test_the_page_only_asks_for_the_biome_on_show(self):
        first, second = own_sprites()[:2]
        self.check(f"const FIRST = '{first}', SECOND = '{second}';" + PAGE, 6)


def own_sprites():
    return [key for key in KEYS if os.path.exists(f"{WEB}/biomes/{key}/sprites.js")]


def size(path):
    """How wide and high a WebP without losses is."""
    with open(path, "rb") as f:
        head = f.read(25)
    assert head[12:16] == b"VP8L", path
    bits = struct.unpack("<I", head[21:25])[0]
    return (bits & 0x3fff) + 1, (bits >> 14 & 0x3fff) + 1


class ShaderTest(unittest.TestCase):
    def test_whole_numbers_are_large_everywhere(self):
        """Without this some graphics cards count in 16 bits, though not the one here, and the wasteland's colours, which are numbers of 24, came out red."""
        for name in ("cabshaders.js", "cabin.js"):
            text = read(f"{WEB}/{name}")
            self.assertGreater(text.count("precision highp float;"), 0)
            self.assertEqual(len(re.findall(r"precision highp float;\nprecision highp int;", text)), text.count("precision highp float;"), name)


class FilesTest(unittest.TestCase):
    """What pixel/build.py writes. Nothing in the files of one biome, or in those that all share, depends on what another one has, so two can be drawn at the same time, and a new one changes none of them."""

    def places(self, path):
        text = read(path)
        return text, json.loads(re.search(r"(\{\".*\})\)?;", text)[1])

    def test_the_files_of_a_biome_know_no_other(self):
        text, shared = self.places(WEB + "/atlas.js")
        for key in own_sprites():
            self.assertNotRegex(text, rf"biomes/|(?<![\w-]){key}\b")  # metro-station is no part of the space station
        self.assertNotIn("biomes/", re.sub(r"<!--.*?-->", "", read(WEB + "/index.html")))
        wide, high = size(WEB + "/img/atlas.webp")
        self.assertIn(f"SIZE = [{wide}, {high}]", text)
        names = {name: "all" for name in shared}
        for key in own_sprites():
            text, own = self.places(f"{WEB}/biomes/{key}/sprites.js")
            self.assertEqual([k for k in KEYS if re.search(rf"\b{k}\b", text.split("{\"")[0])], [key])
            for name in own:
                self.assertNotIn(name, names, f"{key} and {names.get(name)}")
                names[name] = key
            across, down = size(f"{WEB}/biomes/{key}/sprites.webp")
            shown = int(re.search(r"', (\d+), \{", text)[1])
            self.assertEqual(across, wide)
            self.assertEqual(min(y for _, y, *_ in own.values()), 0, f"{key} begins at the top of its own picture, however much all share")
            self.assertLessEqual(max(y + h for _, y, _, h, *_ in own.values()), down)
            self.assertLessEqual(high + shown, 8192, f"{key} is too high for many graphics cards")

    def test_the_page_says_where_the_pictures_are(self):
        asked = json.loads(re.search(r"data-sprites='([^']+)'", office.read_page())[1])
        self.assertEqual(sorted(asked), own_sprites())
        for key, src in asked.items():
            self.assertIn(f"own('{src}'", read(f"{WEB}/biomes/{key}/sprites.js"))
            self.assertTrue(office.FILES.fullmatch(src.split("?")[0]))
        shared = re.search(r"SHEET = '([^']+)'", read(WEB + "/atlas.js"))[1]
        self.assertIn(f'<link rel="preload" as="image" href="{shared}">', office.read_page())


if __name__ == "__main__":
    unittest.main()
