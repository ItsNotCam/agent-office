"""The garden cities under their domes, by the page's own code in a headless browser: the glass, the gates, dust that stays out, and the seed storm. Skipped where there's none."""
import unittest

from test_map import END, START
from test_rooms import CHROME, result

HERE = START.replace("const BIOME = 'meadow'", "const BIOME = 'solarpunk'") + """
import {biome} from '/biomes.js';
import {domes, glass} from '/biomes/solarpunk/domes.js';
import {BLOOM, best, bloom, growing, seeds, spots, told} from '/biomes/solarpunk/bloom.js';
import * as weather from '/weather.js';
import * as snow from '/snow.js';
localStorage.setItem('by-repo', 'true');
const {map: own, air} = biome(BIOME), shown = canvas => (list => build(canvas, list, () => {}))(LIST), LIST = repos(5, 'domes'), figures = s => [...s.things, ...s.moving];
"""

# Whatever the weather was when the page was opened, the map gets done, with a dome over every city. Snow that lies elsewhere has once stopped it.
OPENED = HERE + """
const canvas = document.createElement('canvas'), first = LIST;
if (weather.kinds().some(([k]) => ['rain', 'snow', 'cloudy', 'real'].includes(k))) say(`dead land has ${weather.kinds()}`);
snow.fall(40);
for (const [n, [kind]] of weather.kinds().entries()) {
  weather.pick(kind);
  const list = first.slice(0, 1 + n % 5);
  localStorage.removeItem(KEPT);
  await painted(canvas, list, `the map with ${kind}`);
  const s = build(canvas, list, () => {}), all = domes(s.site.land), over = figures(s).filter(t => t.draw && t.order > t.x + t.y + 1 && t.order < 9e4 && all.some(d => d.x === t.x && d.y === t.y));
  if (all.length !== list.length + 1) say(`with ${kind} there are ${all.length} domes for ${list.length} cities and the data center`);
  if (over.length !== all.length) say(`with ${kind} ${over.length} of ${all.length} domes have their glass`);
}
if (snow.depth()) say('snow lies where none falls');
"""

DOMES = HERE + """
const canvas = document.createElement('canvas');
localStorage.removeItem(KEPT);
await painted(canvas, LIST, 'the map');
const s = build(canvas, LIST, () => {}), land = s.site.land, all = domes(land), apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
all.forEach((d, k) => all.slice(0, k).forEach(q => { if (apart(d, q) < d.R + q.R) say('two domes run into each other'); }));
for (const c of s.site.all) {
  const d = all.find(d => Math.hypot(d.x - c.x, d.y - c.y) < .5);
  if (!d) { say(`${c.key} has no dome`); continue; }
  for (const q of c.used) if (Math.hypot(q.x, q.y) + 1.4 > d.R) say(`a house of ${c.key} stands in the wall`);
  if (d.gates.length < 2) say(`the train gets into ${c.key} by ${d.gates.length} gates`);
}
// What's inside has to stay in sight: in the middle the glass is hardly there.
const pane = glass(all[0]), at = pane.img.getContext('2d').getImageData(pane.ax - 30, pane.ay - Math.round(all[0].high * .45), 60, 20).data;
let sum = 0;
for (let k = 3; k < at.length; k += 4) sum += at[k] / 255;
if (sum / (at.length / 4) > .3) say(`the glass hides ${(sum / (at.length / 4)).toFixed(2)} of what's behind it`);
// The pieces are kept when the map starts over, and handed over bit by bit.
const run = () => { const job = own.still(land, (what, x, y, z, order) => ({...what, x, y, z, order}), s.site.all); let step, n = 0; while (!(step = job.next()).done) n++; return [step.value, n]; }, [[a, slices], [b]] = [run(), run()];
if (slices < all.length * 5 || a.length !== b.length || a.some((t, k) => t.draw !== b[k].draw)) say(`all of it was drawn anew, or in ${slices} slices`);

// Dust blows over the land and stays out of the domes.
const inside = (line, x, y) => { let odd = false; line.forEach(([a, b], k) => { const [c, d] = line[(k + 1) % line.length]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) odd = !odd; }); return odd; };
const roofs = air.shelter(s), blown = [], fake = {save() {}, restore() {}, set fillStyle(v) {}, set globalCompositeOperation(v) {}, createLinearGradient: () => ({addColorStop() {}}), fillRect: (x, y, w, h) => blown.push([x, y, w])};
s.part = [...s.bounds];
if (roofs.length !== all.length || roofs.some(line => line.length < 20 || !line.flat().every(Number.isFinite))) say('a dome has no outline');
for (const clock of [0, 1.3, 7, 60]) air.draw(fake, s.part, 1, clock, {fog: 1, kind: 'storm'}, s);
const dust = blown.filter(([, , w]) => w < 90);
if (dust.length < 300) say(`only ${dust.length} streaks of dust`);
const within = dust.filter(([x, y]) => roofs.some(line => [[-14, 0], [14, 0], [0, -14], [0, 14]].every(([i, j]) => inside(line, x + i, y + j))));
if (within.length) say(`${within.length} streaks of dust in the domes`);
blown.length = 0, air.draw(fake, s.part, 1, 3, {fog: 0, kind: 'clear'}, s);
if (blown.length) say('there is dust under clear skies');
"""

BLOOMS = HERE + """
const canvas = document.createElement('canvas');
let time = performance.now();
localStorage.removeItem(KEPT);
await painted(canvas, LIST, 'the map');
const s = build(canvas, LIST, () => {}), land = s.site.land, all = domes(land), wet = (x, y) => land.field(land.pond, ...land.at(x, y)) > 0;
performance.now = () => time;
const go = (asked, seconds) => { told({kind: asked}), bloom(); for (let k = 0; k < seconds; k++) time += 1000, bloom(); return bloom(); };
weather.pick('storm');
if (weather.now.kind !== 'storm' || weather.sort('storm').rain || !weather.sort('storm').fog) say(`a dust storm is ${JSON.stringify(weather.sort('storm'))}`);
weather.pick(BLOOM);
if (weather.now.kind !== BLOOM || weather.now.meteors || weather.sort(BLOOM).rain || weather.sort(BLOOM).fog) say(`a seed storm is ${JSON.stringify(weather.now)}`);
if (go('clear', 90).grown || go('clear', 1).flying) say('it blooms under clear skies');
// How much of it is drawn: what lies on the ground, the tall flowers, and what's in the air.
const count = which => { let n = 0; for (const t of figures(s)) if (t.draw && which(t)) t.draw({drawImage: () => n++, fillRect: () => n++, globalAlpha: 1}, Object.assign(s, {part: [...s.bounds]}), null); return n; };
const list = all.flatMap(d => best(spots(d, growing(land)))), lying = t => t.order === -1e5 + 1, standing = t => list.some(p => p.x === t.x && p.y === t.y), flown = t => t.order >= 1e5, any = t => lying(t) || standing(t) || flown(t);
if (count(any)) say('something of the bloom is drawn when there is none');
const early = {...go(BLOOM, 5)}, few = count(lying), late = {...go(BLOOM, 60)}, many = count(lying);
if (!(early.flying === 1 && early.grown > 0 && early.grown < .5 && late.grown === 1)) say(`it goes from ${JSON.stringify(early)} to ${JSON.stringify(late)}`);
if (!(few > 5 && many > few * 1.3)) say(`the green doesn't spread: ${few}, then ${many}`);
if (list.length < all.length || count(standing) !== list.length) say(`${count(standing)} of ${list.length} tall flowers are up`);
// Somewhere there's always a burst, and over time every dome shoots.
let least = 1e9, most = 0;
for (let k = 0; k < 40; k++) { s.clock = k * .7; const n = count(flown); least = Math.min(least, n), most = Math.max(most, n); }
if (least < 300 || most > 12000) say(`from ${least} to ${most} dots are in the air`);
if (go('clear', 90).grown || count(any)) say('the green never withers');
// Seeds only come down on dry land, out of the domes and off the line, and always on the same spots.
const free = growing(land);
for (const d of all) {
  const list = spots(d, free);
  if (JSON.stringify(list) !== JSON.stringify(spots(d, free))) say('seeds fall elsewhere each time');
  if (list.some(p => wet(p.x, p.y) || Math.hypot(p.x - d.x, p.y - d.y) < d.R + 1.5)) say('seeds grow in the water or in the wall');
}
seeds(all[0], []).draw({}, s, null);  // nowhere to come down is no error
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class SolarpunkTest(unittest.TestCase):
    def test_the_map_gets_done_in_every_weather(self):
        result(self, OPENED + END)

    def test_domes_cover_the_cities_and_keep_the_dust_out(self):
        result(self, DOMES + END)

    def test_seeds_turn_the_waste_green_for_a_while(self):
        result(self, BLOOMS + END)


if __name__ == "__main__":
    unittest.main()
