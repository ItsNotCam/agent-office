"""The city as chats open and close: its plan, parks, traffic and metro, and what a biome can make of it, worked out by the page's own
code. Skipped where there's no browser."""
import unittest

from test_rooms import CHROME, result

PLAN = """
import {BIOMES, biome, named} from '/biomes.js';
import {families} from '/families.js';
import {forget, spread} from '/plots.js';
const bad = new Set(), say = m => bad.add(m);
let key = 'meadow';  // whose plan is being tried
const chat = (id, from) => ({id, title: id, state: 'working', from: from ? {id: from, title: from} : null, agents: [{id, state: 'working', steps: [], name: id}]});
const far = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
const hides = (p, q) => Math.abs((p[0] - p[1]) - (q[0] - q[1])) < 2 && Math.abs((p[0] + p[1]) - (q[0] + q[1])) < 3;
function run(chats, label, tall = false) {
  const fams = families(chats), p = structuredClone(spread(fams, tall, null, key)), used = new Set(chats.map(c => `${p.at[c.id]}`));
  label = `${key}: ${label}`;
  if (used.size !== chats.length) say(`${label}: two chats share a block`);
  if (chats.some(c => Math.min(...p.at[c.id]) < 0 || Math.max(...p.at[c.id]) >= p.n)) say(`${label}: someone is outside the city`);
  for (const f of fams) for (const [c] of f.slice(1)) if (!p.at[p.tie[c.id]] || far(p.at[c.id], p.at[p.tie[c.id]]) !== 1) say(`${label}: ${c.id} is not joined to its building`);
  const buildings = [[p.dc], ...fams.map(f => f.map(([c]) => p.at[c.id]))];
  buildings.forEach((a, k) => { if (buildings.slice(0, k).some(b => a.some(x => b.some(y => hides(x, y))))) say(`${label}: a building hides another one or its sign`); });
  return p;
}
const home = (p, id) => `${p.at[id].map((v, k) => v - p.dc[k])}`, singles = [...Array(120).keys()].map(i => chat(`s${i}`));
// What a building looks like and where it stands is the biome's, but in every biome each one stands clear and keeps its place.
for ([key] of BIOMES) for (const tall of [false, true]) {
  let was = run(singles.slice(0, 1), 'one', tall);
  for (let k = 2; k <= 24; k++) {
    const now = run(singles.slice(0, k), `${k} chats`, tall);
    if (singles.slice(0, k - 1).filter(c => home(was, c.id) !== home(now, c.id)).length > 1) say(`${k} chats: more than one building moved to make room`);
    was = now;
  }
  const left = run(singles.slice(22, 24), 'two left', tall);
  const [lo, hi] = biome(key).city.plots.frame?.([[0, 0]]) ?? [0, 3];  // some have a middle that's always there
  if (left.n > hi - lo + 1) say(`two chats take a city of ${left.n} by ${left.n}`);
  run([], 'nobody', tall);
  run(singles, 'a hundred and twenty chats', tall);
}
let s = 1, pool = [];
const dice = () => (s = s * 16807 % 2147483647) / 2147483647, pick = () => pool[Math.floor(dice() * pool.length)];
for ([key] of BIOMES) for (let k = (pool = [], s = 1, 0); k < 120; k++) {
  if (pool.length < 2 || dice() < .55) pool.push(chat(`z${k}`, pool.length && dice() < .5 ? pick().id : null));
  else pool.splice(pool.indexOf(pick()), 1);
  if (pool.length > 30) pool.splice(0, 20);
  run(pool, `random ${k}`, k % 2 === 1);
}
// Every repo's city keeps its own plan and looks while another one is on show.
const fams = from => families(singles.slice(from, from + 6)), seen = (from, town) => { const {n, dc, at, look} = spread(fams(from), false, town); return JSON.stringify([n, dc, at, Object.entries(look).sort()]); };
const first = seen(0, '/a'), second = seen(3, '/b'), whole = seen(0, null);
if (seen(0, '/a') !== first || seen(3, '/b') !== second || seen(0, null) !== whole) say('a city has changed while another one was on show');
forget(['/b']);
if (localStorage.getItem('city:/a') || !localStorage.getItem('city:/b') || !localStorage.getItem('city')) say('the plans of the wrong cities are gone');
// Every biome keeps plans of its own, and the meadow's are under the names there always were, so nobody's city moves.
localStorage.clear();
for (const [k] of BIOMES) spread(fams(3), false, '/b', k), spread(fams(0), false, '/a', k), spread(fams(0), false, null, k);
const kept = BIOMES.flatMap(([k]) => [named('city', k), `${named('city', k)}:/a`, `${named('city', k)}:/b`]);
if (!['city', 'city:/a'].every(name => localStorage.getItem(name))) say('the meadow has lost its cities');
if (new Set(kept).size !== kept.length || Object.keys(localStorage).sort().join() !== kept.sort().join()) say(`the plans are under ${Object.keys(localStorage)}`);
forget(['/b']);
const left = BIOMES.flatMap(([k]) => [named('city', k), `${named('city', k)}:/b`]);
if (Object.keys(localStorage).sort().join() !== left.sort().join()) say(`after a city has gone: ${Object.keys(localStorage)}`);
// A style that a biome hasn't got, such as one left over from another, is replaced, and the building stays where it is.
for (const [k] of BIOMES) {
  const name = `${named('city', k)}:/c`, was = spread(fams(0), false, '/c', k).at, stored = JSON.parse(localStorage.getItem(name));
  for (const id in stored.look) stored.look[id] = 'no-such-style';
  localStorage.setItem(name, JSON.stringify(stored));
  spread(fams(3), false, '/b', k);  // so that it's read again
  const again = spread(fams(0), false, '/c', k);
  if (Object.values(again.look).some(style => !biome(k).city.one.includes(style))) say(`${k}: a style it hasn't got stays`);
  if (JSON.stringify(again.at) !== JSON.stringify(was)) say(`${k}: a building moves when its style is replaced`);
}
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

# The city on an island, of every size there may be: the buildings and what drives are on land or on the bridge, and the boats at sea.
ISLAND = """
import {biome} from '/biomes.js';
import {build} from '/city.js';
import {families} from '/families.js';
import {spread} from '/plots.js';
import {change} from '/sheet.js';
let read = false;
for (change('KEY').then(() => read = true); !read;) await fetch('/wait');  // reading the sheet of pictures takes longer than the browser's clock would run
const bad = new Set(), say = m => bad.add(m), kit = biome('KEY').city, usual = kit.ground;
const chats = [...Array(40).keys()].map(k => ({id: `c${k}`, title: `${k}`, state: 'working', from: null, agents: []}));
for (const count of [0, 1, 2, 5, 12, 40]) {
  const fams = families(chats.slice(0, count)), {n, dc, at, look} = spread(fams, false, null, 'KEY');
  const blocks = fams.map(([[c]]) => ({id: c.id, group: c.id, style: look[c.id], i: at[c.id][0], j: at[c.id][1], floors: ['on']}));
  const s = build(document.createElement('canvas'), n, dc, blocks, [], null, 'KEY'), c = s.backdrop.getContext('2d'), [l, t, r, b] = s.bounds;
  const pixels = c.getImageData(0, 0, s.backdrop.width, s.backdrop.height).data, tiled = new Set([...s.floor, ...s.land(l, t, r, b)].filter(f => !f.z).map(f => `${Math.floor(f.x)} ${Math.floor(f.y)}`));
  const wet = (x, y) => {  // how the picture of the sea is there: blue or turquoise, or sand and grass
    const u = Math.floor((s.left + (x - y) * 16 - l) / (r - l) * s.backdrop.width), v = Math.floor((s.top + (x + y) * 8 - t) / (b - t) * s.backdrop.height), at = (v * s.backdrop.width + u) * 4;
    return !tiled.has(`${Math.floor(x)} ${Math.floor(y)}`) && pixels[at + 2] > pixels[at] && pixels[at + 2] > pixels[at + 1] * .85;
  };
  for (const [i, j] of [dc, ...blocks.map(b => [b.i, b.j])]) for (const u of [-1, 6]) for (const v of [-1, 6]) if (wet(i * 7 + u, j * 7 + v)) say(`${count} chats: a building stands in the sea`);
  const boats = new Set();
  for (let k = 0; k < 1500; k++) {
    s.step(.1);
    for (const f of s.moving) {
      const name = f.name ?? 'boat', x = f.x + (f.name ? .5 : 0), y = f.y + (f.name ? .5 : 0);
      if (![x, y, f.fade ?? 1].every(Number.isFinite)) say(`${count} chats: ${name} is nowhere`);
      else if (/^(car|bus|moto|walker)/.test(name) && wet(x, y)) say(`${count} chats: ${name} is in the sea`);
      else if (!f.name && tiled.has(`${Math.floor(x)} ${Math.floor(y)}`)) say(`${count} chats: a boat is on land`);
      if (!f.name) boats.add(f.img ?? f.key);
    }
  }
  if (!boats.size) say(`${count} chats: there are no boats`);
}
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

# Made-up cities, with buildings on random blocks: [how wide, its parks, what to call it, the blocks with buildings].
CITIES = """
import {join, furnish} from '/parks.js';
import {PITCH, Traffic} from '/traffic.js';
const bad = new Set(), say = m => bad.add(m);
function* cities(count) {
  let s = 7;
  const dice = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < count; k++) {
    const n = 2 + k % 8, used = new Set();
    for (let b = 0; b < n * n / 3; b++) used.add(`${Math.floor(dice() * n)},${Math.floor(dice() * n)}`);
    yield [n, join(n, -Math.floor(dice() * 5), (i, j) => used.has(`${i},${j}`)), `city ${k}`, used];
  }
}
"""

PARKS = CITIES + """
for (const [, parks, label, used] of cities(150)) {
  const seen = new Set(), apart = (a, b) => Math.min(...a.cells.flatMap(p => b.cells.map(q => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]))));
  for (const park of parks.all) {
    const {put, ground} = furnish(park, parks.on), under = (x, y) => parks.on(x, y) === park ? ground(Math.floor(x), Math.floor(y)) : 'street';
    for (const c of park.cells) {
      if (used.has(`${c}`) || seen.has(`${c}`)) say(`${label}: a park covers a building or another park`);
      seen.add(`${c}`);
    }
    if (parks.all.some(o => o !== park && o.kind === park.kind && ['pitch', 'cars'].includes(o.kind) && apart(o, park) < 4)) say(`${label}: two of ${park.kind} are close together`);
    for (const {name, x, y} of put) {
      const below = [[.1, .1], [.9, .1], [.1, .9], [.9, .9]].map(([u, v]) => under(x + u, y + v));
      if (name.startsWith('bench') && below.some(g => g !== 'grass')) say(`${label}: a bench stands on ${below}`);
      if (/^(tree|bush)$/.test(name) && ['water', 'street'].includes(under(x + .5, y + .5))) say(`${label}: a ${name} stands on ${under(x + .5, y + .5)}`);
      if (name.startsWith('car') && ['street', 'grass'].includes(under(x + .5, y + .5))) say(`${label}: a car is parked on ${under(x + .5, y + .5)}`);
    }
  }
}
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

TRAFFIC = CITIES + """
let turns = 0;
for (const [n, parks, label] of cities(16)) {
  const t = new Traffic(n, parks.shut);
  for (let k = 0; k < 6000; k++) {
    t.tick(.05);
    if (k % 20) continue;
    const boxes = [];
    for (const l of t.lanes) for (const v of l.all) {
      const {x, y} = t.spot(l, v), [r, b] = l.way === 'x' ? [x + v.long, y + 1] : [x + 1, y + v.long];
      if (parks.on((x + r) / 2, (y + b) / 2)) say(`${label}: a ${v.kind} drives through a park`);
      if (v.still > 90) say(`${label}: a ${v.kind} is stuck`);
      if (boxes.some(o => Math.min(r, o[2]) - Math.max(x, o[0]) > .15 && Math.min(b, o[3]) - Math.max(y, o[1]) > .15)) say(`${label}: a ${v.kind} runs into another`);
      boxes.push([x, y, r, b]);
    }
  }
  if (t.stops.some(s => !s.made)) say(`${label}: nobody ever waits at a bus stop`);
  for (const j of t.junctions.values()) turns += j.turns;
}
if (!turns) say('nobody ever turns off where a street is gone');
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

METRO = """
import {Metro} from '/metro.js';
const bad = new Set(), say = m => bad.add(m);
for (const n of [2, 3, 7]) {
  const m = new Metro(n), calls = {1: 0, '-1': 0}, aboard = new Set();
  let was = m.called, x = m.x, crowd = 0;
  for (let t = 0; t < 900; t += .05) {
    m.step(.05);
    if (m.called && !was) calls[m.dir]++, m.x === m.stop || say(`${n}: it stops at ${m.x}, not at the platform`);
    if (m.rest <= 0 && Math.abs(m.x - x) > .1 && m.x !== m.from && m.x !== m.to) say(`${n}: the train jumps`);
    if (m.dwell <= 0 && m.people.some(p => p.boards)) say(`${n}: it leaves while someone is getting on`);
    for (const p of m.people) if (p.boards) aboard.add(p);
    crowd = Math.max(crowd, m.people.length);
    if (m.people.some(p => !Object.values(m.where(p)).every(Number.isFinite))) say(`${n}: someone is nowhere`);
    was = m.called, x = m.x;
  }
  if (calls[1] < 3 || calls['-1'] < 3) say(`${n}: too few trains, ${JSON.stringify(calls)}`);
  if (aboard.size < 8) say(`${n}: only ${aboard.size} people ever get on`);
  if (crowd > 6) say(`${n}: ${crowd} people at the station`);
}
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

# The city drawn with a ground that leaves everything out, with another that has a sea past its edge, and with the one there is, after
# and before another biome. What a biome can leave out or replace is every sprite with a name, but the buildings' and the data center's.
HOOKS = """
import {biome, looks, BIOMES} from '/biomes.js';
import {build} from '/city.js';
import {lamplit} from '/daylight.js';
import {families} from '/families.js';
import {spread} from '/plots.js';
import {floorsOver, streets} from '/streets.js';
import {Scene} from '/scene.js';
import {ready} from '/sheet.js';
await ready;
const bad = new Set(), say = m => bad.add(m);
const chat = (k, from) => ({id: `c${k}`, title: `${k}`, state: 'working', from: from === undefined ? null : {id: `c${from}`}, agents: []});
const chats = [...Array(12).keys()].map(k => chat(k, {3: 0, 5: 0}[k])), fams = families(chats), {n, dc, at, tie, look} = spread(fams, false);
const blocks = fams.flatMap(f => f.map(([c]) => ({id: c.id, group: f[0][0].id, style: look[f[0][0].id], i: at[c.id][0], j: at[c.id][1], floors: ['on', 'off']})));
const block = new Map(blocks.map(b => [b.id, b])), spans = fams.flatMap(f => f.slice(1).map(([c]) => { const a = block.get(c.id), b = block.get(tie[c.id]); return {group: a.group, style: a.style, a: [a.i, a.j], b: [b.i, b.j], floors: a.floors}; }));
const city = (key = 'meadow', seconds = 20) => { const s = build(document.createElement('canvas'), n, dc, blocks, spans, null, key); for (let k = 0; k < seconds * 10; k++) s.step(.1); return s; };
const shown = s => [...s.floor, ...s.land(...s.bounds), ...s.things, ...s.moving];
const own = name => name.startsWith(`${biome('meadow').city.center}`) || Object.keys(looks.styles).some(style => name.startsWith(`${style}-`));
const rest = s => new Set(shown(s).map(f => f.name).filter(name => !own(name)));
const kinds = names => new Set([...names].map(name => name.split('-')[0]));

const all = kinds(rest(city()));
for (const want of ['road', 'zebra', 'pave', 'grass', 'dirt', 'water', 'bank', 'tree', 'bush', 'bench', 'pond', 'bays', 'lamppost', 'shelter', 'signal', 'car', 'walker', 'metro', 'low', 'bay'])
  if (!all.has(want)) say(`the city of the meadow has no ${want}`);

const kit = biome('meadow').city, usual = kit.ground;
const gone = Object.fromEntries(['tree', 'bush', 'bench-r', 'pond', 'court', 'bays'].map(name => [name, null]));
kit.ground = streets({tiles: {road: null, zebra: null, pave: null, grass: null, dirt: null, water: null, bank: null}, props: gone, low: [],
  trees: null, lamps: null, stops: null, signals: null, metro: null, vehicles: null, walkers: null});
const bare = city(), left = rest(bare);
if (left.size) say(`left out, but there: ${[...left]}`);
if (bare.lights.some(l => l.kind === 'lamp')) say('a lamp that was left out still shines');
if (bare.things.length < blocks.length) say('the buildings have gone too');

// Past its edge, anything else, or nothing at all.
for (const there of ['dirt', '']) {
  kit.ground = streets({beyond: () => there, metro: null});
  const s = city(), W = 7 * n - 2, past = f => Math.max(-f.x, -f.y, f.x - W + 1, f.y - W + 1) > 2;
  const out = s.land(...s.bounds).filter(past), names = new Set(out.map(f => f.name));
  if (there ? [...names].some(name => !['dirt', 'bank-1', 'bank-2', 'bank-3', 'bank-4', 'bank-5', 'bank-6', 'bank-7'].includes(name)) || !names.has('dirt') : out.length) say(`past the edge, with '${there}': ${[...names]}`);
  const driving = s.moving.filter(past);
  if (driving.length) say(`past the edge, with '${there}', there are still ${driving.map(f => f.name)}`);
}

// Or in the midst of the city, which can so have any shape: nothing stands or drives there, nor do streets lead there.
for (const from of [0, 6, 13]) {
  const blank = (x, y) => x - y > from || y - x > from + 4, grove = new Set();
  kit.ground = streets({beyond: (x, y) => blank(x, y) ? '' : null, metro: null, props: {tree: (x, y) => { const name = (x + y) % 2 < 1 ? 'bush' : 'core'; grove.add(name); return name; }}});
  const s = city('meadow', 0), near = (x, y) => blocks.some(b => x >= b.i * 7 - 2 && x < b.i * 7 + 7 && y >= b.j * 7 - 2 && y < b.j * 7 + 7) || x >= dc[0] * 7 - 2 && x < dc[0] * 7 + 7 && y >= dc[1] * 7 - 2 && y < dc[1] * 7 + 7;
  const bad = f => blank(Math.floor(f.x + .5), Math.floor(f.y + .5)) && !near(Math.floor(f.x + .5), Math.floor(f.y + .5)), out = s.land(...s.bounds).filter(bad);
  if (out.length) say(`ending at ${from}, there's still ${[...new Set(out.map(f => f.name))]}`);
  if (grove.size !== 2 || out.some(f => f.name.startsWith('tree'))) say(`ending at ${from}, the trees are ${[...grove]}`);
  let drives = 0;
  for (let k = 0; k < 1200; k++) {
    s.step(.1);
    const now = s.moving.filter(f => /^(car|bus|moto|walker)/.test(f.name));
    drives += now.length;
    const lost = now.find(f => bad(f) && bad({x: f.x + .06, y: f.y + .06}));  // cars are drawn that much to the side
    if (lost) say(`ending at ${from}, there's still ${lost.name} on the way`);
  }
  if (!drives) say(`ending at ${from}, nothing drives at all`);
}

// A biome's own small houses stand on the empty blocks and in the parks of homes, instead of the meadow's.
kit.ground = streets({low: ['core'], metro: null});
const houses = rest(city());
if (!houses.has('core') || [...houses].some(name => name.startsWith('low-'))) say(`its own small houses: ${[...houses].filter(name => name.startsWith('low-') || name === 'core')}`);

// And what's on a block that's neither a building's nor in a park is the biome's to say, in the city and past its edge.
const asked = new Set();
kit.ground = streets({metro: null, low: ['core'], parks: {kinds: [], edge: []}, outside: (i, j, from, inTown, {low}) => { asked.add(inTown); return {ground: 'dirt', put: [{name: low[0], x: i * 7 + 1.5, y: j * 7 + 1.5, z: 1}]}; }});
const plain = city(), lies = kinds(new Set(plain.land(...plain.bounds).map(f => f.name)));
if (asked.size !== 2 || !lies.has('dirt') || !lies.has('core') || ['pave', 'grass', 'water', 'low', 'bays', 'pond'].some(k => lies.has(k))) say(`its own empty blocks: ${[...lies]}, asked of ${[...asked]}`);

// A ground can ask for more room round the buildings, for a dome. Everything keeps its place in it.
kit.ground = streets({metro: null});
const narrow = city('meadow', 0);
kit.ground = (s, plan) => { plan.widen(300, 200, 100, 50); return streets({metro: null})(s, plan); };
const wide = city('meadow', 0), moved = (a, b) => JSON.stringify(a.map((v, k) => v + (k % 2 ? 200 : 300))) === JSON.stringify(b);
if (wide.w !== narrow.w + 400 || wide.h !== narrow.h + 250) say(`widened to ${[wide.w, wide.h]} from ${[narrow.w, narrow.h]}`);
if (!moved(narrow.bounds, wide.bounds)) say('the edge of the drawing stays behind');
if (!moved([narrow.fade.x, narrow.fade.y], [wide.fade.x, wide.fade.y])) say('the dark stays behind');
for (const id in narrow.tops) if (!moved(narrow.box(id), wide.box(id)) || !moved(narrow.spot(...narrow.tops[id].at), wide.spot(...wide.tops[id].at))) say(`the building of ${id}, or its sign, is left behind`);

// Without streets there are no lamps along them either, on the map or from a train.
const {paint} = biome('meadow'), street = [{x: 0, y: 0}], lit = () => lamplit({biome: 'meadow', streets: street}).length;
if (!lit()) say('the meadow has no lamps along its streets');
paint.streets = false;
if (lit()) say('lamps without streets');
paint.streets = null, paint.lamps = false;
if (lit()) say('lamps that were left out');
paint.lamps = true;

// What moves carries on when a city is drawn again, but not into another biome, which has the same ground hook or one of its own.
kit.ground = usual;
for (const [key] of BIOMES.slice(1)) {
  const ground = biome(key).city.ground;
  biome(key).city.ground = usual;
  const fresh = k => { city(k === 'meadow' ? key : 'meadow', 0); return JSON.stringify(city(k, 0).moving); };
  const first = fresh(key);
  city('meadow', 60);
  if (JSON.stringify(city(key, 0).moving) !== first) say(`${key}: traffic comes over from the meadow`);
  city(key, 60);
  if (JSON.stringify(city(key, 0).moving) === first) say(`${key}: the traffic starts over when the city is drawn again`);
  biome(key).city.ground = ground;
}

// No ground takes over a name that the scene has for something of its own: the page would find a colour where it looks for a set of buildings.
for (const [key] of BIOMES) {
  const s = city(key, 0);
  for (const [name, own] of Object.entries(new Scene(document.createElement('canvas'), 1, 1, 1))) if (typeof own === 'object' && s[name]?.constructor !== own.constructor) say(`${key}: its ground takes over the scene's ${name}`);
}
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class CityTest(unittest.TestCase):
    def test_every_building_stands_clear_as_chats_come_and_go(self):
        result(self, PLAN)

    def test_parks_keep_off_the_buildings_and_the_streets(self):
        result(self, PARKS)

    def test_traffic_goes_round_the_parks_and_never_jams(self):
        result(self, TRAFFIC)

    def test_the_metro_calls_both_ways(self):
        result(self, METRO)

    def test_a_biome_can_change_all_of_it(self):
        result(self, HOOKS)

    def test_a_city_on_an_island_keeps_to_the_land(self):
        result(self, ISLAND.replace("KEY", "archipelago"))

    def test_a_city_on_an_island_of_neo_does_too(self):
        result(self, ISLAND.replace("KEY", "neo"))


if __name__ == "__main__":
    unittest.main()
