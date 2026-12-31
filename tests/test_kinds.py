"""Several kinds of city in one land: which repo gets which, and that the map, the railway and the city view go by it. The biomes there are so far have one kind each, so the meadow gets some here."""
import unittest

from test_rooms import CHROME, result

START = """
import {biome, named} from '/biomes.js';
import {lay} from '/chart.js';
import {build} from '/city.js';
import {kindsOf} from '/kinds.js';
import {spread} from '/plots.js';
import {settle} from '/towns.js';
import {build as map} from '/map.js';
import {sheet} from '/scene.js';
import {sorted} from '/cabland.js';
const bad = [], say = what => { if (bad.length < 20) bad.push(what); }, meadow = biome('meadow');
// A pit has its houses on two rings, the inner one far down, and its streets there too. Posts are small and have only one style.
const RING = (n, d, rise) => Array.from({length: n}, (_, k) => [Math.cos(k / n * 6.283) * d, Math.sin(k / n * 6.283) * d, rise]);
const pit = {often: 1, once: true, least: 6, towns: {plan: () => ({streets: [[], [], []].map((_, n) => Array.from({length: 120}, (_, k) => n ? [0, (k - 60) * .16, -30] : [(k - 60) * .16, 0, -30])), lots: [...RING(6, 6.4, -30), ...RING(40, 22, 0)]}), keep: c => c.key === null ? 0 : 14}};
const post = {often: 3, most: 9, city: {one: ['sand'], many: ['sand'], plots: {...meadow.city.plots, near: (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 4}}}, town = {often: 2};
const given = kinds => Object.assign(meadow, {kinds, each: Object.fromEntries(Object.entries(kinds ?? {}).map(([k, it]) => [k, {...meadow, ...it, each: {}, ...Object.fromEntries(['towns', 'land', 'map', 'city'].map(p => [p, {...meadow[p], ...it[p]}]))}]))});
const repos = (n, name = 'repo') => Array.from({length: n}, (_, i) => ({key: `/src/${name}-${i}`, k: 1 + i * 5 % 14})), same = (a, b) => [...a].every(([k, v]) => b.get(k) === v), done = job => { let r; while (!(r = job.next()).done); return r.value; };
const charted = ({all, dc, edges: [l, t, r, b]}) => done(lay({all, dc, edges: [l, t, r, b], origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(r - l) + 420, Math.ceil(b - t) + 300], biome: 'meadow'})).rail;
"""
END = "\ndocument.body.textContent = `RESULT ${bad.length} wrong|${bad.join('|')}|END`;\n"

CHOSEN = """
if (kindsOf(repos(9), 'meadow').size || localStorage.length) say('a biome with one kind of city says something of kinds');
given({pit, post, town});
const seen = new Set();
for (let n = 0; n < 40; n++) {
  localStorage.clear();
  const all = repos(10, `try ${n}`), first = kindsOf(all, 'meadow');
  if (first.size !== 10) say(`${n}: ${first.size} of 10 have a kind`);
  for (const c of all) { const kind = first.get(c.key); seen.add(kind); if (kind === 'pit' && c.k < 6 || kind === 'post' && c.k > 9) say(`${n}: a ${kind} with ${c.k} chats`); }
  if ([...first.values()].filter(k => k === 'pit').length > 1) say(`${n}: more than one pit`);
  if (!same(first, kindsOf([...all].reverse(), 'meadow'))) say(`${n}: another order, and they change`);
  if (!same(first, kindsOf(all.map(c => ({...c, k: 15 - c.k})), 'meadow'))) say(`${n}: one that grows turns into something else`);
  if (!same(first, kindsOf([...all, ...repos(5, `more ${n}`)], 'meadow'))) say(`${n}: others change when new ones come`);
  // One that has gone gets its own back, but for a pit that another repo has by then.
  const [gone] = all;
  kindsOf(all.slice(1), 'meadow');
  if (first.get(gone.key) !== 'pit' && !same(first, kindsOf(all, 'meadow'))) say(`${n}: one that was away comes back as something else`);
  localStorage.clear();
  if (!same(first, kindsOf(all, 'meadow'))) say(`${n}: it isn't the same in another browser`);
}
if (seen.size !== 3) say(`only ${[...seen]} ever come up`);
"""

MAP = """
given({pit, post, town});
let pits = 0;
for (let n = 0; n < 6; n++) {
  localStorage.clear();
  const list = repos(6, `map ${n}`), {all, dc, edges} = settle(list, 'meadow'), kinds = kindsOf(list, 'meadow'), [l, t, r, b] = edges;
  for (const c of all) if (c.kind !== kinds.get(c.key)) say(`${n}: ${c.key} is a ${c.kind}`);
  for (const c of all.filter(c => c.kind === 'post')) if (c.used.some(q => q.tall && q.style !== 'sand')) say(`${n}: a post with another style`);
  const hole = all.find(c => c.kind === 'pit');
  if (!hole || pits++ > 1) continue;
  const {rail, land} = done(lay({all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(r - l) + 420, Math.ceil(b - t) + 300], biome: 'meadow'}));
  for (const q of hole.plots) { const off = land.high(hole.x + q.x, hole.y + q.y) - hole.level - q.rise; if (Math.abs(off) > 3) say(`${n}: a house of the pit at ${q.rise} is ${off.toFixed(1)} above the ground`); }
  const nearest = Math.min(...rail.line.map(p => Math.hypot(p[0] - hole.x, p[1] - hole.y)));
  if (nearest < 14) say(`${n}: the line comes within ${nearest.toFixed(1)} tiles of the pit`);
  if (!land.lots.length) say('the land knows of no houses');
}
if (!pits) say('there was no pit to try');
"""

CITY = """
given({pit, post, town});
const chats = Array.from({length: 7}, (_, k) => [[{id: `chat ${k}`, from: null}]]);
const apart = kind => { localStorage.clear(); const {at} = spread(chats, false, '/src/a', 'meadow', kind), all = Object.values(at); return Math.min(...all.flatMap((p, i) => all.slice(0, i).map(q => Math.hypot(p[0] - q[0], p[1] - q[1])))); };
if (!(apart('post') >= 4)) say(`the buildings of a post are ${apart('post')} apart`);
if (!(apart(undefined) < 4)) say('without a kind they are as in a post');
localStorage.clear();
const {n, dc, at, look} = spread(chats, false, '/src/a', 'meadow', 'post');
if (Object.values(look).some(s => s !== 'sand')) say(`a post with ${Object.values(look)}`);
let told = null;
meadow.each.post.city = {...meadow.each.post.city, ground: (s, plan) => { told = plan.kind; return {step() {}, moving: now => { if (!('rain' in now)) say('what moves is not told the weather'); return []; }}; }};
build(document.createElement('canvas'), n, dc, Object.entries(at).map(([id, [i, j]]) => ({id, group: id, style: 'sand', i, j, floors: ['on']})), [], {group: 'town:a', busy: 0, failed: 0}, 'meadow', 'post').tick(0);
if (told !== 'post') say(`the ground is laid for ${told}`);
"""
SIZES = """
// A stadium grows at 6, 14 and 24 chats, and a mountain with every one. The line and the neighbours keep off either.
const steps = k => [6, 14, 24].filter(n => k >= n).length, seats = {towns: {grown: steps, plan: (key, r, most, size) => ({streets: [[], [], []], lots: [[0, 0], ...RING(45, 5 + size * 2, -12)], ext: 9 + size * 3, up: 90})}}, rocks = {towns: {grown: k => k, plan: (key, r, most, k) => ({streets: [[], [], []], lots: [[0, 0]], ext: 5 + Math.sqrt(k), up: 90 + k * 4})}};
const places = map => JSON.stringify([...map.all, map.dc].map(c => [c.key, c.x, c.y, c.level]));
for (const [name, kind, keeps, grows] of [['stadium', seats, [[6, 7], [7, 13], [14, 23], [24, 60]], [[5, 6], [13, 14], [23, 24]]], ['mountain', rocks, [], [[3, 4], [20, 21]]]]) {
  given({[name]: kind});
  const others = repos(4, name), of = k => [{key: '/src/big', k}, ...others];
  for (const [a, b] of keeps) {
    localStorage.clear();
    const was = settle(of(a), 'meadow'), line = JSON.stringify(charted(was).line), now = settle(of(b), 'meadow');
    if (places(was) !== places(now)) say(`${name}: a city moves from ${a} to ${b} chats`);
    else if (JSON.stringify(charted(now).line) !== line) say(`${name}: the line moves from ${a} to ${b} chats`);
  }
  for (const [a, b] of grows) { localStorage.clear(); const [p, q] = [a, b].map(k => settle(of(k), 'meadow').all[0].ext); if (!(q > p)) say(`${name}: no larger with ${b} chats than with ${a}`); }
  const all = settle(of(20), 'meadow'), {line} = charted(all);
  for (const c of all.all) { const near = Math.min(...line.map(p => Math.hypot(p[0] - c.x, p[1] - c.y))); if (near < c.ext) say(`${name}: the line comes within ${near.toFixed(1)} of ${c.key}, which reaches ${c.ext.toFixed(1)}`); }
}
"""

# A vault: one mountain, whose chats are windows in the rock, on the map and in the city.
VAULT = """
const canvas = (w, h, ink) => { const c = Object.assign(document.createElement('canvas'), {width: w, height: h}), k = c.getContext('2d'); k.fillStyle = ink, k.fillRect(0, 0, w, h); return c; };
const rock = {img: canvas(60, 50, '#765'), ax: 30, ay: 50, dark: canvas(60, 50, '#222')}, pane = {img: canvas(4, 4, '#fd8'), ax: 2, ay: 4};
let asked = null;
const vault = {towns: {hut: false, plan: () => ({streets: [[], [], []], lots: [], ext: 7, up: 180})},
  map: {town: ({show}, c, {looks}) => { asked = looks; show(rock, c.x, c.y, 90, c.x + c.y); looks.forEach((_, n) => show(pane, c.x + n, c.y - n, 60, c.x + c.y + 1)); return {top: 150}; }},
  city: {building: (s, plan, b) => { const [x, y] = plan.plot(b.i, b.j); s.things.push({...pane, x, y, z: 0, order: x + y, group: b.group}); return {roof: 20, sign: [x, y, 33]}; }}};
given({vault});
localStorage.clear(), localStorage.setItem('biome', 'meadow');
const one = {key: '/src/hole', k: 3, states: ['working', 'needs', 'dormant'], run: {busy: 0, failed: 0}}, {all: [c]} = settle([one], 'meadow');
if (c.kind !== 'vault' || c.used.length || c.ext < 7 || -c.box[1] < 180) say(`the vault has ${c.used.length} houses, reaches ${c.ext} tiles and ${-c.box[1]} pixels`);
if (!sheet.complete) await new Promise(done => sheet.onload = done);
const s = map(document.createElement('canvas'), [one], () => {}), own = s.things.filter(t => t.group === 'town:/src/hole');
if (String(asked) !== 'on,red,off') say(`its chats look ${asked}`);
if (own.length !== 4) say(`${own.length} things of the vault instead of a mountain and three windows`);
const [x, y] = s.spot(c.x, c.y, s.things[0].z ?? 0), at = (what, dx, dy) => { const [u, v] = s.spot(what.x, what.y, what.z); return s.what(u + dx * s.zoom, v + dy * s.zoom); };
if (at(own[0], 20, -20) !== 'town:/src/hole') say('the mountain cannot be clicked');
if (at(own[0], 40, -20) === 'town:/src/hole') say('it can be clicked beside the mountain');
const [l, t, r, b] = s.box('town:/src/hole');
if (r - l < 59 * s.zoom || b - t < 49 * s.zoom) say(`its box is ${[l, t, r, b]}`);
s.lit = 'town:/src/hole', s.dim = new Set(['town:/src/hole']), s.ease(.1), s.size(1, [0, 0, 300, 300], [0, 0, 300, 300]), s.draw();
if (sorted(s).has('town:/src/hole ')) say('the ride was given pictures to build');
const inside = build(document.createElement('canvas'), 2, [0, 0], [{id: 'a', group: 'a', style: 'sand', i: 1, j: 1, floors: ['on']}], [], {group: 'town:a', busy: 0, failed: 0}, 'meadow', 'vault');
const rail = charted(settle([one, ...repos(3)], 'meadow'));
if (!rail.line.flat().every(Number.isFinite)) say('no railway goes by a vault');
if (inside.tops.a?.at[2] !== 33 || inside.things.filter(t => t.group === 'a').length !== 1) say('the chat in the city is not as the vault draws it');
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class KindsTest(unittest.TestCase):
    def test_which_repo_gets_which(self):
        result(self, START + CHOSEN + END)

    def test_the_map_and_its_railway(self):
        result(self, START + MAP + END)

    def test_a_place_as_large_as_its_chats_make_it(self):
        result(self, START + SIZES + END)

    def test_a_kind_that_draws_its_own_chats(self):
        result(self, START + VAULT + END)

    def test_the_city(self):
        result(self, START + CITY + END)


if __name__ == "__main__":
    unittest.main()
