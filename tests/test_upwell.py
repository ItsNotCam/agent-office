"""The Upwell: cities on a lake and some that hang over it, a cable that goes past all of them, round towns, and rain that rises."""
import unittest

import test_map
from test_rooms import CHROME, result

# What hangs is a rock with a city on it and air below it, the cable is held up all along, and it's the same each time.
CAVERN = """
import {lay} from '/chart.js';
import {load} from '/fast.js';
import {brink} from '/biomes/upwell/land.js';
await load();
const done = job => { let step; while (!(step = job.next()).done); return step.value; }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
try {
  let hang = 0, float = 0;
  for (const n of [1, 2, 4, 7, 12, 20]) {
    localStorage.removeItem(KEPT);
    const name = `${n} cities`, list = repos(n, name), {all, dc, edges} = settled(list), [l, t, right, b] = edges;
    const plan = {biome: BIOME, all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]}, {land, rail} = done(lay(plan)), {hangs, gantries} = land;
    hang += hangs.length, float += n - hangs.length;
    for (const h of hangs) {
      const c = all.find(c => c.key === h.key);
      if (!c) { if (Math.hypot(h.x - dc.x, h.y - dc.y) > 1) say(`${name}: a rock hangs at ${[h.key, h.x, h.y]} with no city, and the data center is at ${[dc.x, dc.y]}`); hang--, float++; continue; }
      for (const q of c.plots) for (const a of [-1.5, 1.5]) for (const b of [-1.5, 1.5]) if (brink(h, c.x + q.x + a, c.y + q.y + b) > 0) say(`${name}: a house of ${c.key} sticks out over the edge`);
      if (land.high(c.x, c.y) < 60) say(`${name}: ${c.key} hangs only ${land.high(c.x, c.y)} above the lake`);
    }
    for (const c of all) if (!hangs.some(h => h.key === c.key) && land.high(c.x, c.y) > 20) say(`${name}: ${c.key} is up in the air on nothing`);
    for (let d = 0; d < rail.long; d++) { const u = rail.line[Math.floor(d / rail.long * rail.line.length)]; if (![...gantries.map(g => [g.x, g.y]), ...rail.stops.map(s => [s.x, s.y])].some(g => far(g, u) < 16)) say(`${name}: nothing holds the cable up at ${u.map(Math.round)}`); }
    if (n === 7) { const again = done(lay(plan)), told = ({land, rail}) => JSON.stringify([rail.line, land.hangs, land.gantries]); if (told({land, rail}) !== told(again)) say('the second time it comes out otherwise'); }
  }
  if (!hang || hang * 2 > float) say(`${hang} cities hang, and ${float} are on the lake`);
} catch (e) { say(e.stack); }
"""

# A town from close by, up to forty chats: the data center is in the middle, nothing stands on the straight streets that it's laid out along, and the cable cars come, stop and go.
TOWN = """
import {build} from '/city.js';
import {families} from '/families.js';
import {spread} from '/plots.js';
import {change} from '/sheet.js';
import {PITCH} from '/traffic.js';
await change('upwell');
const bad = new Set(), say = m => bad.add(m), chats = [...Array(40).keys()].map(k => ({id: `c${k}`, title: `${k}`, state: 'working', from: k % 7 === 3 ? {id: `c${k - 1}`, title: ''} : null, agents: []}));
try {
  for (const count of [0, 1, 2, 5, 12, 40]) {
    const fams = families(chats.slice(0, count)), of = Object.fromEntries(fams.flatMap(f => f.map(([c]) => [c.id, f[0][0].id]))), {n, dc, at, look} = spread(fams, false, null, 'upwell'), name = `${count} chats`;
    const blocks = fams.flat().map(([c]) => ({id: c.id, group: c.id, style: look[of[c.id]], i: at[c.id][0], j: at[c.id][1], floors: Array(3).fill('on')}));
    const s = build(document.createElement('canvas'), n, dc, blocks, [], null, 'upwell'), from = blocks.map(b => [(b.i - dc[0]) * PITCH, (b.j - dc[1]) * PITCH]);
    for (const c of fams.map(f => f[0][0].id)) { const [i, j] = at[c], a = Math.abs(i - dc[0]) * PITCH, b = Math.abs(j - dc[1]) * PITCH; if (Math.min(a, b) < 3) say(`${name}: a house stands on a street, ${a} ${b} from the middle`); }
    if (count === 12 && new Set(from.map(([a, b]) => `${a % PITCH} ${b % PITCH}`)).size < 3) say('the houses are on a grid');
    const line = Math.max(...s.things.filter(t => t.order >= 9100 && t.order < 9200).map(t => t.y));
    if (!(line > Math.max(0, ...from.map(([, b]) => b)) + dc[1] * PITCH + 4)) say(`${name}: the cable runs through the houses`);
    const seen = new Set();
    let stood = 0, was = null;
    for (let k = 0; k < 600; k++) {
      s.step(.15);
      const train = [];
      for (const f of s.moving) {
        seen.add(f.name ?? '');
        if (![f.x, f.y, f.fade ?? 1].every(Number.isFinite)) say(`${name}: ${f.name} is nowhere`);
        if (f.order >= 9190 && f.order < 9290) train.push(f.x);
      }
      if (train.length > 4) say(`${name}: a train has ${train.length} cars`);
      const now = `${train}`;
      if (train.length === 4 && now === was) stood++;
      was = now, seen.add(train.length ? 'train' : 'none');
    }
    if (!stood) say(`${name}: no train stops there`);
    if (!seen.has('train') || !seen.has('none')) say(`${name}: the trains don't come and go`);
    for (const f of seen) if (/^(car|bus|moto|walker|cat|dog|bird|tree|bush|pond|lamppost)/.test(f)) say(`${name}: a ${f} in the cavern`);
  }
} catch (e) { say(e.stack); }
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

# Its weather is its own. Nothing falls: what there is of rain goes up.
WEATHER = """
import {BIOMES, biome, pick as land} from '/biomes.js';
const {KINDS, kinds, sort, now, pick, drift} = await import('/weather.js'), {surge} = await import('/biomes/upwell/lake.js'), bad = new Set(), say = m => bad.add(m);
try {
  land('upwell');
  const {falls, tell} = biome('upwell').train;
  if (kinds().map(([k]) => k).join() !== 'random,clear,fog,rain,upwell') say(`the menu has ${kinds().map(([k]) => k)}`);
  for (const [k, own] of [['clear', ''], ['rain', 'lift'], ['fog', 'mist'], ['upwell', 'upwell'], ['storm', ''], ['snow', '']]) {
    pick(k); for (let n = 0; n < 200; n++) drift(.1, {bounds: [0, 0, 900, 600]});
    if (now.kind !== (own ? k : 'clear')) say(`${k} is ${now.kind}`);
    if (sort(k).rain || sort(k).snow || now.rain > .01 || now.snow > .01) say(`with ${k} something falls`);
    for (const n of ['lift', 'mist', 'upwell']) if ((now[n] ?? 0) > .99 !== (n === own)) say(`with ${k}, ${n} is ${now[n]}`);
    if (falls(now).speed > 0) say(`with ${k} it falls in the ride`);
    if (tell(now, false).length > 4 || !tell(now, true).every(Number.isFinite)) say('the shaders are told nonsense');
  }
  // Random weather puts as many of each in the hat, so that has to be a whole number.
  for (const [key] of BIOMES) { land(key); for (const [k, {often}] of Object.entries({...KINDS, ...biome(key).air.sorts})) if (often !== undefined && !(Number.isInteger(often) && often >= 0)) say(`${key}: ${k} comes ${often} times`); }
  // The lake rises by itself now and then, and settles again.
  let up = 0, still = 0;
  for (let t = 0; t < 1000; t++) { const much = surge(t, {upwell: 0}); if (!(much >= 0 && much <= 1)) say(`the lake rises by ${much}`); up += much > .5, still += much === 0; }
  if (up < 10 || up > 120 || still < 800) say(`the lake is up for ${up} s of 1000, and lies still for ${still}`);
} catch (e) { say(e.stack); }
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].join('|')}|END`;
"""


class UpwellMapTest(test_map.MapTest):
    biome = "upwell"

    def test_the_cavern(self):
        self.on(CAVERN)


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class UpwellTownTest(unittest.TestCase):
    def test_a_town(self):
        result(self, TOWN)

    def test_its_weather(self):
        result(self, WEATHER)


if __name__ == "__main__":
    unittest.main()
