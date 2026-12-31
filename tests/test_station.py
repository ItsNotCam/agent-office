"""The space station: every city is a wheel with its data center in the middle and all that stands there on its deck, and past that there's nothing but the nebula."""
import unittest

import test_map
from test_rooms import CHROME, result

# The wheels, and the cable between them.
WHEELS = """
import {lay} from '/chart.js';
import {biome} from '/biomes.js';
import {deck, radius} from '/biomes/station/wheel.js';
import {load} from '/fast.js';
await load();
const done = job => { let step; while (!(step = job.next()).done); return step.value; }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
try {
  let docks = 0;
  for (const n of [1, 2, 3, 5, 8, 12]) {
    localStorage.removeItem(KEPT);
    const name = `${n} cities`, list = repos(n, name), {all, dc, edges} = settled(list), [l, t, right, b] = edges;
    const plan = {biome: BIOME, all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]}, {land, rail} = done(lay(plan)), {wheels} = land;
    if (wheels.length !== n + 1) say(`${name}: ${wheels.length} wheels`);
    wheels.forEach((w, k) => {
      const reach = w.rings.at(-1)?.out ?? w.hub, at = deck(w), middle = [w.x, w.y];
      wheels.slice(0, k).forEach(q => { if (far([w.x, w.y], [q.x, q.y]) < reach + (q.rings.at(-1)?.out ?? q.hub) + 1) say(`${name}: the wheels of ${w.key} and ${q.key} touch`); });
      if (rail.line.some(p => far(p, middle) < reach + .6)) say(`${name}: the cable goes through the wheel of ${w.key}`);
      for (const [u, v, long] of w.docks) { docks++; for (let d = reach - .3; d < long - .1; d += .2) if (!at(u * d, v * d)) say(`${name}: there's a gap in the way to the dock of ${w.key}`); }
    });
    // Whatever stands in a city has deck under all of it.
    for (const c of all) {
      const w = wheels.find(w => w.key === c.key), at = deck(w);
      for (const q of c.plots) for (const a of [-1.4, 0, 1.4]) for (const b of [-1.4, 0, 1.4]) if (q.x || q.y) if (!at(q.x + a, q.y + b)) say(`${name}: a tower of ${c.key} hangs over the edge`);
      if (Math.abs(radius(c) - w.rings.at(-1).out) > .01) say(`${name}: ${c.key} is taken for another size`);
    }
    if (land.X.some((_, k) => k < land.cells && Math.abs(land.rise[k]) > .01)) say(`${name}: there's a hill in space`);
    // The same cities always get the same station, and passengers see as many things in every picture.
    if (n === 5) { const again = done(lay(plan)), told = ({land, rail}) => JSON.stringify([rail.line, land.wheels]); if (told({land, rail}) !== told(again)) say('the second time it comes out otherwise'); }
    const s = {clock: 0, trains: {many: 2, front: k => s.clock * 2.7 + k * 40}}, move = biome(BIOME).map.moving(s, land, () => true, all), many = new Set();
    for (; s.clock < 60; s.clock += .7) {
      const now = move();
      many.add(now.length);
      for (const q of now) if (![q.x, q.y, q.z].every(Number.isFinite)) say(`${name}: something is nowhere`); else if (wheels.some(w => far([w.x, w.y], [q.x, q.y]) < (w.rings.at(-1)?.out ?? w.hub))) say(`${name}: something flies through a wheel`);
    }
    if (many.size !== 1) say(`${name}: passengers see ${[...many]} things by turns`);
  }
  if (docks < 31) say(`only ${docks} docks on 6 maps`);
} catch (e) { say(e.stack); }
"""

# A city of its own, up to forty chats: as many rings as it takes, and all of it on them.
CITY = """
import {build} from '/city.js';
import {families} from '/families.js';
import {spread} from '/plots.js';
import {change} from '/sheet.js';
import {PITCH} from '/traffic.js';
await change('station');
const bad = new Set(), say = m => bad.add(m), chats = [...Array(40).keys()].map(k => ({id: `c${k}`, title: `${k}`, state: 'working', from: k % 7 === 3 ? {id: `c${k - 1}`, title: ''} : null, agents: []}));
try {
  for (const count of [0, 1, 2, 5, 12, 40]) for (const high of [1, 9]) {
    const fams = families(chats.slice(0, count)), of = Object.fromEntries(fams.flatMap(f => f.map(([c]) => [c.id, f[0][0].id]))), {n, dc, at, look} = spread(fams, false, null, 'station'), name = `${count} chats, ${high} high`;
    const blocks = fams.flat().map(([c]) => ({id: c.id, group: c.id, style: look[of[c.id]], i: at[c.id][0], j: at[c.id][1], floors: Array(high).fill('on')}));
    const s = build(document.createElement('canvas'), n, dc, blocks, [], null, 'station'), {x, y, r} = s.wheels[0], mid = dc.map(v => v * PITCH + 2.5);
    if (Math.hypot(x - mid[0], y - mid[1]) > .01) say(`${name}: the data center isn't in the hub`);
    for (const b of blocks) if (Math.hypot(b.i * PITCH + 2.5 - x, b.j * PITCH + 2.5 - y) > r + .1) say(`${name}: a tower stands off the wheel`);
    if (new Set(blocks.map(b => `${b.i} ${b.j}`)).size !== blocks.length) say(`${name}: two towers on one plot`);
    const names = new Set(s.things.map(t => t.name ?? ''));
    for (let k = 0; k < 400; k++) {
      s.step(.1);
      for (const f of s.moving) { names.add(f.name ?? ''); if (![f.x, f.y, f.fade ?? 1].every(Number.isFinite)) say(`${name}: ${f.name} is nowhere`); }
    }
    // Nobody and nothing that needs air.
    for (const f of names) if (/^(car|bus|moto|walker|cat|dog|bird|tree|bush|bench|pond|lamppost)/.test(f)) say(`${name}: a ${f} in space`);
  }
} catch (e) { say(e.stack); }
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

# Nothing rains or snows out there, and it has weather of its own.
WEATHER = """
import {biome, pick as land} from '/biomes.js';
import {Meteors} from '/cabmeteors.js';
const {kinds, sort, now, pick, drift} = await import('/weather.js'), bad = new Set(), say = m => bad.add(m);
try {
  land('station');
  const {falls, murk, tell} = biome('station').train;
  if (kinds().map(([k]) => k).join() !== 'random,clear,fog,storm,meteors,meteorstorm,solarwind') say(`the menu has ${kinds().map(([k]) => k)}`);
  for (const [k, own] of [['clear', ''], ['solarwind', 'solar'], ['storm', 'ions'], ['fog', 'gas'], ['rain', ''], ['snow', ''], ['cloudy', '']]) {
    pick(k); for (let n = 0; n < 200; n++) drift(.1, {bounds: [0, 0, 900, 600]});
    if (now.kind !== (own ? k : 'clear')) say(`${k} is ${now.kind}`);
    if (sort(k).rain || sort(k).snow || sort(k).fog || now.rain > .01 || now.snow > .01 || now.fog > .01) say(`with ${k} something falls`);
    for (const n of ['solar', 'ions', 'gas']) if ((now[n] ?? 0) > .99 !== (n === own)) say(`with ${k}, ${n} is ${now[n]}`);
    if (falls(now).long || falls(now).much > 0 !== (own === 'solar')) say(`with ${k} the train is told of ${falls(now).much}`);
    if (murk(now).thick > .1 !== (own === 'gas')) say(`with ${k} the gas is ${murk(now).thick} thick`);
    if (tell(now, false).length > 4 || !tell(now, true).every(Number.isFinite)) say('the shaders are told nonsense');
  }
  // There's nothing out there for a meteor to hit: they fly past.
  const storm = key => { const m = new Meteors({land: {biome: key, high: () => 0, field: () => 0, at: () => [0, 0]}, rail: {line: []}}); let many = 0; for (let n = 0; n < 400; n++) m.step(.1, 2, [0, 0, 1], 0), many += m.rocks.length + m.bits.length; return many; };
  if (storm('station')) say('meteors hit outer space');
  if (!storm('meadow')) say('meteors no longer hit the meadow');
} catch (e) { say(e.stack); }
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].join('|')}|END`;
"""

# Lightning is behind the wheels: not a dot of it lies on a deck, though it does strike close enough to be hidden in part. On the map and in a city.
LIGHTNING = """
import {biome, pick as land} from '/biomes.js';
import {build} from '/city.js';
import {change} from '/sheet.js';
import {over} from '/sky.js';
import {deck, outline} from '/biomes/station/wheel.js';
await change('station'), land('station');
const bad = new Set(), say = m => bad.add(m), {air} = biome('station');
try {
  const real = build(document.createElement('canvas'), 5, [2, 2], [], [], null, 'station'), {x, y} = real.wheels[0];
  if (!real.wheels[0].rings?.length || real.wheels[0].r !== real.wheels[0].rings.at(-1).out) say('a city no longer knows its wheel');
  if (outline(real.wheels[0])) say('a whole wheel is cut out in one frame');
  if (build(document.createElement('canvas'), 5, [2, 2], [], [], null, 'station').wheels[0] !== real.wheels[0]) say('the same wheel is cut out again whenever its city is drawn');
  const W = 1500, H = 900, canvas = Object.assign(document.createElement('canvas'), {width: W, height: H}), c = canvas.getContext('2d', {willReadFrequently: true});
  const at = deck(real.wheels[0]), left = W / 2 - (x - y) * 16, top = H / 2 - (x + y) * 8;
  const flat = [[0, {...real, left, top, wheels: real.wheels, site: null}], [1, {left, top, site: {land: {wheels: real.wheels, W: 100, H: 100, tile: (u, v) => [x - 25 + u / 2, y - 25 + v / 2], edge: () => 9}}}]];
  for (const [map, scene] of flat) {
    const name = map ? 'on the map' : 'in the city';
    let lit = 0, cut = 0;
    for (let t = .02; t < 40; t += .23) {
      c.setTransform(1, 0, 0, 1, 0, 0), c.globalAlpha = 1, c.clearRect(0, 0, W, H);
      air.behind(c, t, {ions: 1}, scene);
      const d = c.getImageData(0, 0, W, H).data;
      let on = 0, near = 0;
      for (let j = 0; j < H; j += 3) for (let i = 0; i < W; i += 3) {
        if (!d[(j * W + i) * 4 + 3]) continue;
        const a = (i - W / 2 + .5) / 16, b = (j - H / 2 + .5) / 8;
        on++;
        if (at((a + b) / 2, (b - a) / 2)) say(`${name}: lightning lies on a deck`);
        else if (Math.hypot((a + b) / 2, (b - a) / 2) < real.wheels[0].r + .6) near++;
      }
      lit += on > 0, cut += near > 0;
    }
    if (!lit) say(`${name}: there's no lightning`);
    if (!cut) say(`${name}: lightning still keeps away from the wheel`);
  }
  // None without a storm, and at a standstill or underground the drawing doesn't ask for it.
  const none = {...flat[0][1]}, pen = new Proxy({}, {get: () => () => say('it flashes when it should not'), set: () => true});
  air.behind(pen, 5, {ions: 0}, none), air.behind(pen, 0, {ions: 1}, none);
  const kept = air.behind; let asked = 0;
  air.behind = () => asked++;
  document.body.insertAdjacentHTML('beforeend', document.getElementById('sky') ? '' : '<canvas id="sky"></canvas>');
  over(real), real.draw();
  if (!asked) say("the drawing doesn't ask for what's behind it");
  asked = 0, real.buried = true, real.draw();
  if (asked) say('there is lightning underground');
  over(null), air.behind = kept;
} catch (e) { say(e.stack); }
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""


class StationMapTest(test_map.MapTest):
    biome = "station"

    def test_the_wheels(self):
        self.on(WHEELS)


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class StationCityTest(unittest.TestCase):
    def test_all_of_it_is_on_the_wheel(self):
        result(self, CITY)

    def test_its_weather(self):
        result(self, WEATHER)

    def test_lightning_is_behind_the_wheels(self):
        result(self, LIGHTNING)


if __name__ == "__main__":
    unittest.main()
