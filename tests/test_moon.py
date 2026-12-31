"""The moon: every building stands under the glass of its city, nothing but an airlock goes through it, and its map passes all that the meadow's does."""
import unittest

import test_map
from test_rooms import CHROME, result

# Domes, the railway and its locks, and what drives on the dust.
DOMES = """
import {lay, wake} from '/chart.js';
import {biome} from '/biomes.js';
import {round} from '/biomes/moon/dome.js';
import {load} from '/fast.js';
await load();
const done = job => { let step; while (!(step = job.next()).done); return step.value; }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
try {
  let ways = 0, camps = 0;
  for (const n of [1, 2, 3, 5, 8, 12]) {
    localStorage.removeItem(KEPT);
    const name = `${n} cities`, list = repos(n, name), {all, dc, edges} = settled(list), [l, t, right, b] = edges, homes = [...all, dc].map(c => [c.x, c.y, round(c), c.key]);
    const plan = {biome: BIOME, all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]}, {land, rail} = done(lay(plan));
    homes.forEach((p, k) => homes.slice(0, k).forEach(q => { if (far(p, q) < p[2] + q[2]) say(`${name}: the domes of ${p[3]} and ${q[3]} are in each other`); }));
    for (const c of all) for (const q of c.plots) if (Math.hypot(q.x, q.y) + 1.5 > round(c)) say(`${name}: a house of ${c.key} is cut by the glass`);
    for (const h of homes) if (rail.line.some(p => far(p, h) < h[2] + .5)) say(`${name}: the railway cuts the dome of ${h[3]}`);
    // The plain past the edge of the map is flat, so any height left there would run on as a ridge to the hills.
    if (land.X.some((_, k) => { const c = k % land.cols, r = Math.floor(k / land.cols); return (!c || !r || c === land.cols - 1 || r === land.rows - 1) && k < land.cells && Math.abs(land.rise[k]) > .01; })) say(`${name}: the edge of the map isn't level`);
    if (land.gates.length !== n) say(`${name}: ${land.gates.length} stations with a lock`);
    for (const {line} of land.trails) {
      if (homes.some(h => line.some(p => far(p, h) < h[2] - .1))) say(`${name}: a rover drives through the glass`);
      if (line.some(p => rail.line.some(q => far(p, q) < .5))) say(`${name}: a rover drives over the track`);
    }
    for (const p of land.places) if (homes.some(h => far([p.x, p.y], h) < h[2] + p.wide - .5)) say(`${name}: a ${p.kind} stands in a dome`);
    ways += land.trails.length, camps += land.places.length;
    // The same cities always get the same moon.
    if (n === 5) {
      const again = done(lay(plan)), told = ({land, rail}) => JSON.stringify([rail.line, land.places, land.gates, land.trails]);
      if (told({land, rail}) !== told(again) || land.rise.some((z, k) => z !== again.land.rise[k])) say('the second time it comes out otherwise');
    }
    // Passengers see things between two pictures, so there have to be as many of them in each.
    const awake = wake(land, new Set(list.map(c => c.key))), s = {clock: 0, trains: {many: 2, front: k => s.clock * 2.7 + k * 40}}, move = biome(BIOME).map.moving(s, awake, () => true, all), many = new Set();
    for (; s.clock < 90; s.clock += .7) { const now = move(); many.add(now.length); if (now.some(q => ![q.x, q.y, q.z].every(Number.isFinite))) say(`${name}: something is nowhere`); }
    if (many.size !== 1) say(`${name}: passengers see ${[...many]} things by turns`);
  }
  if (ways < 6 || camps < 12) say(`only ${ways} tracks and ${camps} places on 6 maps`);
} catch (e) { say(e.stack); }
"""

# A city of its own, up to forty chats: all of it under one dome.
CITY = """
import {build} from '/city.js';
import {families} from '/families.js';
import {spread} from '/plots.js';
import {change} from '/sheet.js';
import {PITCH} from '/traffic.js';
import {HIGH, WIDE} from '/biomes/moon/dome.js';
await change('moon');
const bad = new Set(), say = m => bad.add(m), chats = [...Array(40).keys()].map(k => ({id: `c${k}`, title: `${k}`, state: 'working', from: null, agents: []}));
try {
  for (const count of [0, 1, 2, 5, 12, 40]) for (const high of [1, 7]) {
    const fams = families(chats.slice(0, count)), {n, dc, at, look} = spread(fams, false, null, 'moon'), name = `${count} chats, ${high} high`;
    const blocks = fams.map(([[c]]) => ({id: c.id, group: c.id, style: look[c.id], i: at[c.id][0], j: at[c.id][1], floors: Array(high).fill('on')}));
    const s = build(document.createElement('canvas'), n, dc, blocks, [], null, 'moon');
    // The dome, from how far the ground reaches: it goes 27 tiles past the glass.
    const R = s.fade.r / WIDE - 27, u = (s.fade.x - s.left) / 16, v = (s.fade.y - s.top) / 8, X = (u + v) / 2, Y = (v - u) / 2;
    for (const [i, j] of [dc, ...blocks.map(b => [b.i, b.j])]) for (const a of [1, 4]) for (const b of [1, 4]) {
      const d = Math.hypot(i * PITCH + a - X, j * PITCH + b - Y);
      if (!(d < R - .5)) say(`${name}: a building stands in the glass`);
      else if (Math.sqrt(R * R - d * d) * HIGH * 16 < high * 11 + 14) say(`${name}: a roof goes through the glass`);
    }
    const names = new Set();
    for (let k = 0; k < 400; k++) {
      s.step(.1);
      for (const f of s.moving) { names.add(f.name ?? ''); if (![f.x, f.y, f.fade ?? 1].every(Number.isFinite)) say(`${name}: ${f.name} is nowhere`); }
    }
    for (const f of names) if (/^(car|bus|moto|walker|cat|dog|bird)/.test(f)) say(`${name}: a ${f} on the moon`);
  }
} catch (e) { say(e.stack); }
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""


# There's no air, so nothing blows, rains or snows: not in the menu, not by chance, and not from a train.
WEATHER = """
import {pick as land} from '/biomes.js';
import {falls} from '/biomes/moon/air.js';
const {kinds, sort, now, pick, drift} = await import('/weather.js'), bad = new Set(), say = m => bad.add(m);
try {
  land('moon');
  if (kinds().map(([k]) => k).join() !== 'random,clear,storm,meteors,meteorstorm') say(`the menu has ${kinds().map(([k]) => k)}`);
  if (kinds().find(([k]) => k === 'storm')[1] !== 'Solar storm') say('its storm is not from the sun');
  for (const k of ['cloudy', 'fog', 'rain', 'storm', 'snow']) {
    pick(k); for (let n = 0; n < 200; n++) drift(.1, {bounds: [0, 0, 900, 600]});
    if (now.kind !== (k === 'storm' ? k : 'clear') || sort(k).rain || sort(k).snow || sort(k).fog) say(`${k} is ${now.kind} on the moon, made of ${JSON.stringify(sort(k))}`);
    if (now.rain > .01 || now.snow > .01 || now.fog > .01) say(`with ${k} something falls`);
    if (falls(now).long) say(`with ${k} it rains on the train`);
  }
} catch (e) { say(e.stack); }
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].join('|')}|END`;
"""


class MoonMapTest(test_map.MapTest):
    biome = "moon"

    def test_the_domes(self):
        self.on(DOMES)


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class MoonCityTest(unittest.TestCase):
    def test_all_of_it_is_under_glass(self):
        result(self, CITY)

    def test_its_weather(self):
        result(self, WEATHER)


if __name__ == "__main__":
    unittest.main()
