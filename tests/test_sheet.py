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

# What waits in files of its own comes once something draws it, stays right below the rest and leaves that where it was. It looks the same whatever came before it, the floor of a scene is painted again with
# it, and it's gone with its biome. Nothing of a scene is drawn before all of it is there, so nobody sees a gap. A part that doesn't load is asked for again, and only then all else is drawn without it.
PARTS = r"""
localStorage.clear();
const {change, grown, here, lacks, need, ready, rowOf, sheet} = await import('/sheet.js'), now = await import('/sheet.js'), {Scene} = await import('/scene.js');
await ready;
const canvas = document.createElement('canvas'), dots = (from, x, y, w, h) => { const c = Object.assign(document.createElement('canvas'), {width: w, height: h}).getContext('2d'); return c.drawImage(from, -x, -y), new Uint32Array(c.getImageData(0, 0, w, h).data.buffer); };
const same = (a, b) => a.length === b.length && a.every((v, k) => v === b[k]), drawn = () => { const c = canvas.getContext('2d'); return new Uint32Array(c.getImageData(0, 0, canvas.width, canvas.height).data.buffer); };
let heard = 0;
grown(() => heard++);
for (const key of keys.filter(key => biome(key).sprites?.partOf.size)) {
  const {sprites} = biome(key), parts = [...new Set(sprites.partOf.values())], of = part => part.rows.map(([name]) => name), first = {}, asleep = biome(key).paint.grows.filter(name => sprites.partOf.has(name));
  if (asleep.length) say(`${key}: the map's picture has ${asleep} in it, which its worker never loads`);
  for (const order of [parts, [...parts].reverse()]) {
    await change(key);
    const rows = sheet.height, main = dots(sheet, 0, 0, SIZE[0], rows);
    for (const name of sprites.partOf.keys()) if (here(name)) say(`${key}: ${name} is there before anything drew it`);
    for (const part of order) {
      const [name] = of(part), [, , w, h] = WHERE[name], s = new Scene(canvas, 1, 1), had = now.grew, high = sheet.height;
      s.things = [{name, x: 0, y: 0, z: 0, order: 0, group: 'a'}], s.floor = [{name, x: 0, y: 0}];
      Object.assign(s, {left: WHERE[name][4], top: WHERE[name][5], w, h, part: [0, 0, w, h], reach: [0, 0, w, h]}), Object.assign(canvas, {width: w, height: h});
      s.draw();
      if (drawn().some(Boolean)) say(`${key}: something is drawn of ${name}, which isn't there`);
      for (let n = 0; n < 200 && !here(name); n++) await wait();
      if (now.grew !== had + 1 || heard !== now.grew) say(`${key}: ${name} came ${now.grew - had} times`);
      s.draw();
      const img = Object.assign(new Image(), {src: part.src});
      await img.decode();
      if (sheet.height !== high + img.height) say(`${key}: the sheet is ${sheet.height} high with ${name}`);
      for (const [name, y] of part.rows) if (!here(name) || lacks(name) || WHERE[name][1] !== high + y) say(`${key}: ${name} isn't where it should be`);
      if (!same(dots(sheet, 0, high, img.width, img.height), dots(img, 0, 0, img.width, img.height))) say(`${key}: the part with ${name} is wrong on the sheet`);
      s.things = [];
      const all = drawn();
      s.draw();
      if (!drawn().some(Boolean)) say(`${key}: ${name} never came onto the floor`);
      if (!same(first[name] ??= all, all)) say(`${key}: ${name} looks different when it comes later`);
    }
    if (!same(main, dots(sheet, 0, 0, SIZE[0], rows))) say(`${key}: what was there has changed`);
    await change(keys[0]);
    if (sheet.height !== SIZE[1]) say(`${key}: its parts are still there after it`);
    for (const name of sprites.partOf.keys()) if (here(name) || !lacks(name)) say(`${key}: ${name} is still there after it`);
  }
  // A scene is held back as a whole until all of it is there, and what's on the canvas from another one doesn't stay meanwhile.
  const plain = Object.keys(WHERE).find(n => WHERE[n][1] < SIZE[1] && WHERE[n][3] > 20), stage = (...names) => {
    const s = new Scene(canvas, 1, 1);
    s.things = names.map((name, n) => ({name, x: 0, y: 0, z: 0, order: n})), s.floor = names.map(name => ({name, x: 0, y: 0})), s.under = names.join();
    return Object.assign(canvas, {width: 1400, height: 1000}), Object.assign(s, {left: 700, top: 700, w: 1400, h: 1000, part: [0, 0, 1400, 1000], reach: [0, 0, 1400, 1000]});
  };
  {
    await change(key);
    const [name] = of(parts[0]), before = stage(plain), s = stage(plain, name);
    before.draw();
    if (!drawn().some(Boolean)) say(`${key}: what's there isn't drawn`);
    s.draw();
    if (drawn().some(Boolean)) say(`${key}: a scene shows before all of it is there`);
    const all = need([plain, name, of(parts[1])[0]]);
    if (!all) say(`${key}: nobody waits for ${name}`);
    await all;
    if (!here(name) || !here(of(parts[1])[0]) || need([plain, name])) say(`${key}: it isn't there after waiting for it`);
    s.draw();
    if (!drawn().some(Boolean)) say(`${key}: a scene that waited is never drawn`);
    await change(key);
    if (!here(name)) say(`${key}: its parts are gone when it's picked once more`);
    await change(keys[0]);
  }
  // One that doesn't load at first.
  const [part] = parts, [name] = of(part), {src} = part, other = of(parts[1])[0];
  await change(key), part.src = '/img/none.webp';
  const s = stage(name, other);
  s.draw(), await need([name, other]), s.draw();
  const without = drawn();
  if (!without.some(Boolean)) say(`${key}: nothing is drawn as one part is missing`);
  if (here(name) || !here(other)) say(`${key}: one that's missing keeps another away`);
  part.src = src, await new Promise(go => setTimeout(go, 5200)), lacks(name);
  for (let n = 0; n < 200 && !here(name); n++) await wait();
  if (!here(name)) say(`${key}: ${name} is never asked for again`);
  s.things = [], s.draw();
  const late = drawn(), fresh = stage(name, other);
  fresh.things = [], fresh.draw();
  if (!same(late, drawn())) say(`${key}: the floor stays without ${name}`);
  // Asked for just before another biome comes, it stays away.
  await change(keys[0]), await change(key), lacks(name), await change(keys[0]);
  for (let n = 0; n < 5; n++) await wait();
  if (sheet.height !== SIZE[1]) say(`${key}: a part of it comes to another biome`);
}
"""

# Snow on a sprite of a part lies the same whenever that part came, though it's elsewhere on the sheet, and it comes to those that arrive while it lies. No biome has such a sprite yet, so this makes one.
SNOWED = r"""
localStorage.clear();
const {looks} = biomes, {change, need, ready, sheet} = await import('/sheet.js'), {Scene} = await import('/scene.js');
await ready;
const canvas = document.createElement('canvas'), key = keys.find(key => biome(key).sprites?.partOf.size), {sprites, air} = biome(key), parts = [...new Set(sprites.partOf.values())], [name, other] = parts.map(p => p.rows[0][0]);
// It lies on the most common colour of it.
await change(key), await need([name]);
const [x, y, w, h] = WHERE[name], bytes = sheet.getContext('2d').getImageData(x, y, w, h).data, many = {};
for (let k = 0; k < bytes.length; k += 4) if (bytes[k + 3]) { const ink = [0, 1, 2].map(n => bytes[k + n].toString(16).padStart(2, '0')).join(''); many[ink] = (many[ink] ?? 0) + 1; }
looks.others[name] = {snow: Object.entries(many).sort((a, b) => b[1] - a[1])[0][0]}, air.sorts = {...air.sorts, snow: {}}, air.kinds = {...air.kinds, snow: 'Snow'};
const snow = await import('/snow.js'), weather = await import('/weather.js'), flakes = {moving: []}, seen = [];
for (const first of [[name], [other, name]]) {
  await change(keys[0]), await change(key), weather.pick('snow');
  snow.step(flakes, 100);
  for (let n = 0; n < 60; n++) snow.step(flakes, .2);  // it lies before the part is there
  for (const one of first) await need([one]);
  const s = Object.assign(new Scene(canvas, 1, 1), {things: [{name, x: 0, y: 0, z: 0, order: 0}], left: WHERE[name][4], top: WHERE[name][5], w, h, part: [0, 0, w, h]});
  Object.assign(canvas, {width: w, height: h}), s.draw();
  const bare = canvas.toDataURL();
  snow.step(flakes, .01), s.caps = flakes.caps, s.draw();
  if (canvas.toDataURL() === bare) say(`no snow on ${name} after ${first}`);
  seen.push(canvas.toDataURL());
}
if (seen[0] !== seen[1]) say(`the snow on ${name} depends on what came before it`);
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
const roomy = setInterval(() => f.contentWindow?.performance.setResourceTimingBufferSize(2000), 1);  // it keeps 250 otherwise, and the page has more files than that
await new Promise(r => f.addEventListener('load', r));
clearInterval(roomy);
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

    def test_parts_that_come_when_something_draws_them(self):
        result(self, START + PARTS + END)

    def test_snow_on_parts_that_come(self):
        result(self, START + SNOWED + END)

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
        return text, json.loads(re.search(r"^(?:export const WHERE = |export default own\('[^']+', \d+, )(\{\".*?\})(?:\);|;|, \{)$", text, re.M)[1])

    def parts(self, key):
        """The parts of a biome that wait in files of their own, as [name, address, places]."""
        return [(name, src, json.loads(where)) for name, src, where in re.findall(r'^"([a-z0-9]+)": \["([^"]+)", (\{.*\})\],?$', read(f"{WEB}/biomes/{key}/sprites.js"), re.M)]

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
            files = {"sprites.webp"}
            for part, src, some in self.parts(key):
                file = f"sprites-{part}.webp"
                files.add(file)
                self.assertRegex(src, rf"^/biomes/{key}/{file}\?v=\w+$")
                self.assertTrue(office.FILES.fullmatch(src.split("?")[0]))
                across, down = size(f"{WEB}/biomes/{key}/{file}")
                self.assertLessEqual(across, wide)
                for name, (x, y, w, h, *_) in some.items():
                    self.assertNotIn(name, names, f"{key} and {names.get(name)}")
                    names[name] = key
                    self.assertTrue(x + w <= across and y + h <= down, name)
            self.assertEqual({f for f in os.listdir(f"{WEB}/biomes/{key}") if f.endswith(".webp")}, files)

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
