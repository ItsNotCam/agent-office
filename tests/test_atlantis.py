"""What's special about Atlantis: its cities in rings with tunnels between the buildings, the light on the sea floor, the glowing tide and the jellyfish."""
import unittest

from test_rooms import CHROME, result

START = """
import {biome} from '/biomes.js';
import {SIDE, jellies} from '/biomes/atlantis/jelly.js';
import {glowing, tide, turn} from '/biomes/atlantis/tide.js';
import {rippling, web} from '/biomes/atlantis/water.js';
const bad = new Set(), say = what => bad.add(what), of = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h}), dots = (c, x, y, w, h) => c.getImageData(x, y, w, h).data;
// A made-up scene of 1200 by 800, plain grey, with one red tower of 60 by 200 dots in the middle.
const tower = of(60, 200), k = tower.getContext('2d');
k.fillStyle = '#c03020', k.fillRect(0, 0, 60, 200);
const over = more => ({part: [0, 0, 1200, 800], bounds: [0, 0, 1200, 800], left: 600, top: 400, zoom: 1, times: 1, site: true, moving: [], things: [{img: tower, ax: 30, ay: 200, x: 0, y: 0, order: 0}], ...more});
const plain = () => { const c = of(1200, 800).getContext('2d', {willReadFrequently: true}); c.fillStyle = '#406060', c.fillRect(0, 0, 1200, 800); return c; };
// The most that a part of a picture differs from another, over red, green and blue.
const change = (a, b, ...part) => { const p = dots(a, ...part), q = dots(b, ...part); let most = 0; for (let n = 0; n < p.length; n++) most = Math.max(most, Math.abs(p[n] - q[n])); return most; };
try {
"""
END = "\n} catch (e) { say(e.stack); }\ndocument.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;\n"

TIDE = """
  turn(true, 1);
  if (tide.much !== 1) say(`the tide isn't there from the start: ${tide.much}`);
  const scene = over(), [low, high] = glowing(36, () => 0)(7), all = plain(), before = plain();
  const stand = c => c.drawImage(tower, 570, 200);
  low.draw(all, scene, null), stand(all), high.draw(all, scene), stand(before);
  // It goes round the tower: over its feet, and never over the rest of it.
  let washed = 0;
  for (let t = 7; t < 30; t += 2) {  // some of the time a wave is there
    const [a, b] = glowing(36, () => 0)(t), c = plain();
    a.draw(c, scene, null), stand(c), b.draw(c, scene);
    if (change(c, before, 574, 210, 52, 135) > 0) say('the tide covers more than the feet of a tower');
    washed = Math.max(washed, change(c, before, 574, 372, 52, 26));
    // It isn't there where the land ends, and it's in dots of 3, which all have one colour.
    if (change(c, before, 0, 0, 1200, 2) > 6 || change(c, before, 0, 0, 2, 800) > 6) say('the tide stops at a straight line where the land ends');
    const part = dots(c, 300, 300, 201, 90), at = (x, y) => part.slice((y * 201 + x) * 4, (y * 201 + x) * 4 + 3).join();
    let rough = 0, edges = 0;
    for (let y = 0; y < 90; y++) for (let x = 1; x < 201; x++) if (at(x, y) !== at(x - 1, y)) edges++, (300 + x) % 3 && rough++;
    if (edges && rough) say(`the tide isn't in large dots: ${rough} of ${edges} edges are inside one`);
    // Mixed in, not added: nothing gets much brighter than the light of the tide itself, nor darker than its deepest blue.
    if (part.some((v, n) => n % 4 === 0 && v > 240)) say('the tide is blinding');
  }
  if (washed < 25) say("the tide doesn't reach the tower");
  for (let t = 1; t < 9; t += .5) turn(false, t);
  if (tide.much !== 0) say(`the tide doesn't go: ${tide.much}`);
  const [a, b] = glowing(36, () => 20)(3), c = plain();
  a.draw(c, scene, null), b.draw(c, scene);
  if (change(c, plain(), 0, 0, 1200, 800)) say("the tide shows when it isn't there");
"""

LIGHT = """
  // The light on the floor fits against itself, moves, and fades towards where the land ends. In a city it's clearly fainter than on the map.
  const show = (scene, much) => { const c = plain(); rippling(2, much).draw(c, scene, null); return c; }, base = plain(), city = {site: undefined, fade: {x: 600, y: 400, r: 700, at: f => 1 - f}};
  if (web(3) !== web(27) || web(3) === web(4)) say("the light doesn't come round to where it began");
  const map = show(over(), .6);
  if (change(map, base, 400, 250, 400, 300) < 8) say("there's no light on the floor");
  if (change(map, base, 0, 0, 1200, 3) > 2 || change(map, base, 0, 797, 1200, 3) > 2) say('the light stops at a straight line where the land ends');
  if (change(show(over(city), .5), base, 0, 0, 12, 12) > 2) say('the light goes on beyond a city');
  // Every jellyfish fits in its picture and moves on without a jump, up and then up again.
  const was = new Map();
  let n = 0;
  for (let t = 0; t < 9; t += 1 / 30) jellies(t, ({img, W, H}, x, y) => {
    const id = n++ % 10, had = was.get(id);
    if (had && Math.hypot(x - had[0], y - had[1]) > 4) say('a jellyfish jumps');
    if (had && y > had[1] + .01) say('a jellyfish sinks');
    was.set(id, [x, y]);
    if (had?.[2] === img) return;
    was.get(id)[2] = img;
    const c = img.getContext('2d'), edge = [[0, 0, W, 1], [0, 0, 1, H], [W - 1, 0, 1, H]].some(p => dots(c, ...p).some((v, k) => k % 4 === 3 && v > 90)), much = dots(c, 0, 0, W, H).filter((v, k) => k % 4 === 3 && v > 120).length;
    if (edge) say('a jellyfish is cut off');
    if (much < W * H * .04) say(`a jellyfish can hardly be seen: ${much} of ${W * H}`);
  });
  // Down here there's no weather like outside.
  const {kinds} = biome('atlantis').air;
  if (kinds.real) say('Atlantis has the weather from outside');
"""

CITY = """
import {biome} from '/biomes.js';
import * as city from '/city.js';
import {families} from '/families.js';
import {spread} from '/plots.js';
import {change} from '/sheet.js';
const bad = new Set(), say = what => bad.add(what), FROM = {3: 0, 5: 0, 8: 6, 11: 6, 12: 11, 17: 13, 19: 3, 22: 21, 23: 21, 24: 21, 25: 21, 26: 21};
const chat = k => ({id: `c${k}`, title: `${k}`, state: 'working', from: k in FROM ? {id: `c${FROM[k]}`, title: ''} : null, agents: [{id: `c${k}`, state: 'working', steps: [], name: ''}]});
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// How near a way comes to the walls of a building, as the largest of both distances from its middle: 1.5 is a tower's wall.
const gap = ([p, q], {x, y}) => { let least = 99; for (let t = 0; t <= 1; t += .02) least = Math.min(least, Math.max(Math.abs(p[0] + (q[0] - p[0]) * t - x), Math.abs(p[1] + (q[1] - p[1]) * t - y))); return least; };
try {
  await change('atlantis');
  for (const [n, town] of [[1, '/a'], [2, '/a'], [4, null], [7, '/a'], [13, '/a'], [20, null], [28, '/a'], [40, null]]) {
    const chats = [...Array(n).keys()].map(chat), fams = families(chats), {n: size, dc, at, tie, look} = spread(fams, n % 2 === 0, town, 'atlantis');
    const blocks = fams.flatMap(f => f.map(([c]) => ({id: c.id, group: f[0][0].id, style: look[f[0][0].id], i: at[c.id][0], j: at[c.id][1], floors: city.floors(c.agents)}))), of = id => blocks.find(b => b.id === id);
    const spans = fams.flatMap(f => f.slice(1).map(([c]) => { const a = of(c.id), b = of(tie[c.id]); return {group: a.group, style: a.style, a: [a.i, a.j], b: [b.i, b.j], floors: a.floors}; }));
    const s = city.build(document.createElement('canvas'), size, dc, blocks, spans, town && {group: 'town', busy: 0, failed: 0}, 'atlantis'), {ways, nodes} = s.city, towers = nodes.filter(o => !o.low), middle = towers.find(o => o.kind === 'atl-power');
    if (towers.length !== n + 1) say(`${n} chats: there are ${towers.length} towers`);
    for (const o of nodes) {
      if (ways.some(w => gap(w, o) < 1.4)) say(`${n} chats: a tunnel runs through ${o.kind}`);
      if (!ways.some(w => gap(w, o) < 2.2)) say(`${n} chats: no tunnel goes to ${o.kind}`);
      if (nodes.some(b => b !== o && far([b.x, b.y], [o.x, o.y]) < 4.2)) say(`${n} chats: two buildings stand in each other`);
    }
    // Whatever way one goes, one gets everywhere: ways that touch, and those that end at one building, hang together.
    const left = new Set(ways), next = [middle], been = new Set(next);
    while (next.length) {
      const o = next.pop(), near = w => o.length ? Math.min(...w.flatMap(p => o.map(q => far(p, q)))) < 1.2 || w.some(p => gap(o, {x: p[0], y: p[1]}) < .8) || o.some(p => gap(w, {x: p[0], y: p[1]}) < .8) : gap(w, o) < 2.2;
      for (const w of left) if (near(w)) left.delete(w), next.push(w);
      if (o.length) for (const b of nodes) if (!been.has(b) && gap(o, b) < 2.2) been.add(b), next.push(b);
    }
    for (const o of towers) if (!been.has(o)) say(`${n} chats: nobody can walk from the middle to ${o.kind}`);
    // What stands on the terraces keeps clear of the towers and the tunnels, and everything's on the ground.
    for (const t of s.things) if (/^atl-(flat|garden|dock|pump|shrine|farm|boiler)/.test(t.name ?? '')) {
      const o = {x: t.x + 1.25, y: t.y + 1.25};
      if (ways.some(w => gap(w, o) < 1.4) || towers.some(b => far([b.x, b.y], [o.x, o.y]) < 3)) say(`${n} chats: ${t.name} stands in the way`);
      if ((t.z ?? 1) > 1) say(`${n} chats: ${t.name} isn't on the ground`);
    }
    for (const dt of [0, .1, 30]) s.step(dt);
    if (s.moving.some(t => ![t.x, t.y, t.order].every(Number.isFinite) && !t.draw)) say(`${n} chats: something moves out of the world`);
  }
  // A building on a spot that's no longer one, from when the city had another plan, moves to one that is.
  const ids = [0, 1, 2, 4, 6, 7, 9, 10], fams = families(ids.map(chat)), name = 'city atlantis:/old', {plots} = biome('atlantis').city;
  const plan = town => { const {at, dc} = spread(fams, false, town, 'atlantis'); return Object.fromEntries(ids.map(k => [k, at[`c${k}`].map((v, n) => v - dc[n])])); };
  const was = plan('/old'), rest = ids.slice(1).map(k => was[k]), reach = Math.max(...rest.map(plots.out)), stored = JSON.parse(localStorage.getItem(name));
  const old = [...Array(1089).keys()].map(k => [k % 33 - 16, Math.floor(k / 33) - 16].map(v => v / 4)).find(p => plots.out(p) < reach && plots.out(p) % 2 > .5 && plots.out(p) % 2 < 1.5 && ![[0, 0], ...rest].some(q => plots.near(q, p)));
  if (!old) say('no room for a building in an avenue');
  stored.wide.at.c0 = old, localStorage.setItem(name, JSON.stringify(stored)), plan('/other');  // so that it's read again
  const now = plan('/old');
  if (String(now[0]) === String(old)) say(`a building still stands in an avenue, at ${old}`);
  if (ids.slice(1).some(k => String(now[k]) !== String(was[k]))) say('others have moved too');
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class AtlantisTest(unittest.TestCase):
    def test_the_tide_goes_round_the_towers(self):
        result(self, START + TIDE + END)

    def test_a_city_of_every_size(self):
        result(self, CITY + END)

    def test_light_and_jellyfish(self):
        result(self, START + LIGHT + END)


if __name__ == "__main__":
    unittest.main()
