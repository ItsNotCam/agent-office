"""The map of cities, laid out and drawn by the page's own code in a headless browser. Skipped where there's none."""
import unittest

from test_rooms import CHROME, result

START = """
import {settle} from '/towns.js';
import {railway, timetable} from '/railway.js';
import {rng} from '/ground.js';
import {build} from '/map.js';
import {sheet} from '/scene.js';
const bad = new Set(), say = m => bad.add(m), r = rng('test'), STATES = ['working', 'idle', 'needs', 'dormant', 'failed', 'thinking'];
if (!sheet.complete) await new Promise(done => sheet.onload = done);
const repos = (n, name) => Array.from({length: n}, (_, i) => { const k = 1 + Math.floor(r() ** 3 * 12); return {key: `/src/${name}-${i}`, k, states: Array.from({length: k}, () => STATES[Math.floor(r() * 6)]), run: {busy: Math.floor(r() * 9), failed: +(r() < .2)}}; });
// Has a map shown until it's painted, which a worker does while the page's clock runs on much too fast.
const painted = async (canvas, list, name) => {
  let done = false;
  const again = () => { const {backdrop, site} = build(canvas, list, again); done ||= !!backdrop.reach && site.id === JSON.stringify(list.map(c => [c.key, c.k])); };
  again();
  for (let n = 0; !done; n++) { if (n > 1000) throw new Error(`${name} was never painted`); await fetch('/wait'), await new Promise(go => setTimeout(go, 60)); }
};
const mids = ({all, dc}) => Object.fromEntries([...all, {...dc, key: 'center'}].map(c => [c.key, [c.sx - c.off[0], c.sy - c.off[1]]]));
const moved = (a, b) => Object.keys(b).filter(k => a[k] && Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1]) > .01);
const ground = c => { const x = (c.sx - c.off[0]) / 16, y = (c.sy - c.off[1]) / 8; return [(y + x) / 2, (y - x) / 2]; };
const near = (p, q) => Math.min((Math.abs((p.sx - q.sx) / (p.wide + q.wide)) ** 2.6 + Math.abs((p.sy - q.sy) / (p.high + q.high)) ** 2.6) ** (1 / 2.6), Math.hypot(...ground(p).map((v, i) => v - ground(q)[i])) / (p.ext + q.ext + 5));
const clash = ({all, dc}, name) => [...all, dc].forEach((p, i, list) => list.slice(0, i).forEach(q => { if (!(near(p, q) > .89)) say(`${name}: ${p.key ?? 'the data center'} and ${q.key ?? 'the data center'} are in each other's way`); }));
"""
END = """
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

PLACES = """
for (let seed = 0; seed < 6; seed++) for (let n = 1; n <= 12; n++) {
  const name = `${n} repos, ${seed}`, list = repos(n, name);
  localStorage.removeItem('map');
  const start = settle(list), was = mids(start);
  clash(start, name);
  if (!Object.values(was).flat().every(Number.isFinite)) say(`${name}: a city is nowhere`);
  if (moved(was, mids(settle(list))).length) say(`${name}: cities move when nothing has changed`);
  if (seed < 2 && n % 3 !== 2) {
    const rail = railway(start.all, start.dc), {total, where} = timetable(rail);
    if (!rail.line.flat().every(Number.isFinite) || rail.stops.length !== n) say(`${name}: the railway is broken`);
    rail.line.forEach((p, k) => { const q = rail.line[(k + 1) % rail.line.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > .2) say(`${name}: the railway has a gap`); });
    for (const c of start.all) for (const q of c.plots) if (rail.line.some(p => Math.hypot(p[0] - c.x - q.x, p[1] - c.y - q.y) < 1.6)) say(`${name}: the railway runs through a house of ${c.key}`);
    for (let t = 0; t < total; t += total / 50) if (!Number.isFinite(where(t)) || where(t) < rail.stops[0].at - .01) say(`${name}: a train is nowhere`);
  }
  if (n < 3) continue;
  // One closes. The others stay, unless that leaves far too much room.
  const gone = Math.floor(r() * n), fewer = settle(list.filter((_, i) => i !== gone)), after = mids(fewer);
  if (n > 5 && moved(was, after).length) say(`${name}: closing one moves ${moved(was, after)}`);
  // A new one comes, and takes a free spot.
  localStorage.setItem('map', JSON.stringify({at: was, center: was.center}));
  const more = settle([...list, ...repos(1, `${name} new`)]);
  if (moved(was, mids(more)).length) say(`${name}: a new one moves ${moved(was, mids(more))}`);
  clash(more, `${name} and a new one`);
  // One grows. Whoever isn't near it stays.
  localStorage.setItem('map', JSON.stringify({at: was, center: was.center}));
  const grown = settle(list.map((c, i) => i ? c : {...c, k: c.k + 1}));
  clash(grown, `${name}, and one has grown`);
  if (n > 7 && moved(was, mids(grown)).length > n - 2) say(`${name}: one that grows moves them all`);
}
// After most have closed the map is laid out again, as small as a new one.
const list = repos(12, 'many');
localStorage.removeItem('map');
settle(list);
const left = [list[0], list[11]], size = ({edges: [l, t, r, b]}) => (r - l) * (b - t), loose = size(settle(left));
localStorage.removeItem('map');
if (loose > 2.01 * size(settle(left))) say('the map stays far too roomy');
"""

# Every city is level, with room round it, and the river finds its way between them.
LEVEL = """
import {lay} from '/chart.js';
const done = job => { let step; while (!(step = job.next()).done); return step.value; };
for (let seed = 0; seed < 3; seed++) for (const n of [1, 3, 5, 9, 16]) {
  localStorage.removeItem('map');
  const name = `${n} repos, ${seed}`, {all, dc, edges} = settle(repos(n, `${name} level`)), [l, t, right, b] = edges;
  const {rail, land} = done(lay({all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]}));
  const off = (x, y, level) => Math.abs(land.high(x, y) - level), wet = (x, y) => land.field(land.pond, ...land.at(x, y)) > 0;
  for (const c of [...all, dc]) for (const q of c.plots ?? [{x: 0, y: 0}]) for (const a of [-1.7, 0, 1.7]) for (const e of [-1.7, 0, 1.7]) {
    const [x, y] = [c.x + q.x + a, c.y + q.y + e];
    if (off(x, y, c.level) > .1) say(`${name}: a house of ${c.key} is ${off(x, y, c.level).toFixed(1)} off the ground`);
    if (wet(x, y)) say(`${name}: a house of ${c.key} stands in the water`);
  }
  for (const s of land.streets) for (const [x, y] of s.points) if (Math.hypot(x - s.mid[0], y - s.mid[1]) < s.until) {
    const {level} = all.find(c => c.key === s.key);
    if (off(x, y, level) > .1 || wet(x, y)) say(`${name}: a street of ${s.key} is ${off(x, y, level).toFixed(1)} off its level`);
  }
  for (const t of rail.stops) { const {level} = all.find(c => c.key === t.key); if (Math.abs(land.track(t.at) - level) > 1.5) say(`${name}: the station of ${t.key} isn't level with it`); }
  land.wet.forEach((d, k) => { if (d < -.5 && land.pond[k] <= 0) say(`${name}: the river runs dry`); });
}
"""

SHOWN = """
const canvas = document.createElement('canvas'), isTrain = t => t.img && t.moves === undefined;
// The cities come first, then the land, and the painted map last.
const until = (list, name) => painted(canvas, list, name);
const finite = (s, name) => { for (const t of [...s.things, ...s.moving]) if (![t.x, t.y, t.z ?? 0, t.order].every(Number.isFinite)) say(`${name}: ${t.name ?? 'something carved'} is nowhere`); };
try {
  for (const n of [1, 2, 3, 5, 8, 12]) {
    localStorage.removeItem('map');
    const name = `${n} repos`, list = repos(n, name), first = build(canvas, list, () => {});
    if (n === 1 && (first.moving.length || first.backdrop.reach)) say(`${name}: something runs before there are tracks`);
    if (n === 1 && (first.site.land.spans.length || !first.things.length)) say(`${name}: the city isn't there from the start`);
    await until(list, name);
    const s = build(canvas, list, () => say(`${name}: painted again for nothing`)), {moving, backdrop} = s;
    if (!backdrop.reach || !moving.some(isTrain)) say(`${name}: no train once the tracks are there`);
    finite(s, name);
    for (let k = 0; k < 40; k++) s.clock += 3.7, s.tick(.05), finite(s, name);
    if (Object.keys(s.towns).length !== n || !Object.values(s.towns).flatMap(t => [...t.sign, ...t.hut]).every(Number.isFinite)) say(`${name}: a sign is nowhere`);
    if (n !== 5) continue;
    // A finished map stays as it is, trains and all, until the next one is ready.
    const more = [...list, ...repos(1, 'late')], fewer = list.slice(1);
    for (const [what, next] of [['a new repo', more], ['one less', fewer]]) {
      const old = build(canvas, next, () => {});
      if (old.backdrop !== backdrop || !old.moving.some(isTrain) || Object.keys(old.towns).length !== n) say(`${what}: the old map goes before the new one is there`);
    }
    if (build(canvas, list, () => say('going back to what was there paints it again')).backdrop !== backdrop) say('going back to what was there shows another map');
    await new Promise(done => setTimeout(done, 3000));
    await until(more, 'a new repo');
    const now = build(canvas, more, () => {});
    if (now.backdrop === backdrop || Object.keys(now.towns).length !== n + 1) say('the new map never comes');
    // Only the streets change when a whole city falls asleep.
    const rest = more.map((c, i) => i ? c : {...c, states: c.states.map(() => 'dormant')});
    if (build(canvas, rest, () => {}).backdrop !== now.backdrop) say('the map goes when a city falls asleep');
  }
} catch (e) { say(e.stack); }
"""

CAB = """
import * as land from '/cabland.js';
import {hide} from '/map.js';
import {faces} from '/shapes.js';
import {scatter} from '/paint.js';
const canvas = document.createElement('canvas'), until = list => painted(canvas, list, 'the map');
const whole = (mesh, name) => {
  const v = mesh.v.subarray(0, mesh.n * land.FLOATS);
  if (!mesh.n || !v.every(Number.isFinite)) say(`${name} is empty or has a corner nowhere`);
  if (mesh.i.some(k => !(k < mesh.n))) say(`${name} has a side without a corner`);
};
try {
  for (const n of [1, 4, 9]) {
    localStorage.removeItem('map');
    const name = `${n} repos`, list = repos(n, name);
    await until(list);
    const s = build(canvas, list, () => {}), {rail} = s.site, made = land.build(s.site, new Map(list.map(t => [t.key, t.key]))), {v, i} = made.ground;
    whole(made.mesh, `${name}: what stands there`), whole(made.small, `${name}: the grass`), whole(made.detailed.mesh, `${name}: the mountains and lamps`), whole(made.pools, `${name}: the light`);
    for (const all of land.sorted(s).values()) if (all.some(t => faces(t.name))) {
      const near = land.houses(s, all), far = land.houses(s, all, true);
      whole(near, `${name}: the houses`), whole(far, `${name}: the houses from afar`);
      if (!all[0].name.startsWith('dc') && far.n > near.n * .7) say(`${name}: the houses from afar have ${far.n} corners, and the others ${near.n}`);
    }
    // Each part holds the same faces for every way to look, and the nearest come first.
    const {mesh: rock, parts: rocks} = made.detailed, spans = rocks.flatMap(p => p.levels.map(l => [l.from, l.many])), sides = land.ordered(rock.v, rock.i, spans), every = rock.i.length;
    if (sides.length !== every * land.WAYS) say(`${name}: ${sides.length} corners for every side of ${every}`);
    for (const [from, many] of spans) for (let way = 0; way < land.WAYS; way++) {
      const mine = sides.subarray(way * every + from, way * every + from + many), a = way / land.WAYS * 2 * Math.PI, far = [];
      if ([...mine].sort((p, q) => p - q).join() !== rock.i.slice(from, from + many).sort((p, q) => p - q).join()) { say(`${name}: a side has other faces`); break; }
      for (let q = 0; q < many; q += 6) far.push([0, 1, 2, 5].reduce((sum, c) => sum + rock.v[mine[q + c] * land.FLOATS] * Math.cos(a) + rock.v[mine[q + c] * land.FLOATS + 1] * Math.sin(a), 0) / 4);
      const slack = (Math.max(...far) - Math.min(...far)) / 400 + 1e-4;
      if (far.some((d, k) => k && d < far[k - 1] - slack)) { say(`${name}: the nearest faces don't come first`); break; }
    }
    for (const {levels: [near, far]} of made.detailed.parts) if (!(far.many > 0 && far.many < near.many / 3) || far.from !== near.from + near.many) say(`${name}: a mountain or a street's lamps aren't simpler from afar`);
    if (!v.every(Number.isFinite) || i.some(k => !(k * 6 < v.length))) say(`${name}: the ground has a hole`);
    // Every block of the ground covers the same land from afar, with fewer corners. Its sides stand upright, so they cover none.
    const flat = ({from, many}) => { let sum = 0; for (let k = from; k < from + many; k += 3) { const [a, b, c] = [0, 1, 2].map(n => i[k + n] * 6); sum += Math.abs((v[b] - v[a]) * (v[c + 1] - v[a + 1]) - (v[b + 1] - v[a + 1]) * (v[c] - v[a])) / 2; } return sum; };
    for (const {levels} of made.ground.parts) levels.forEach((l, k) => {
      if (Math.abs(flat(l) - flat(levels[0])) > .01 * flat(levels[0])) say(`${name}: the ground has a hole from ${l.off} tiles away`);
      if (k && !(l.many < levels[k - 1].many)) say(`${name}: the ground isn't simpler from ${l.off} tiles away`);
    });
    if (made.mouths.length !== 2 * rail.bores.length) say(`${name}: a tunnel without two mouths`);
    for (const b of rail.bores) {
      const from = b.from * rail.step, to = b.to * rail.step;
      if (!(made.inside((from + to) / 2) > 0) || made.inside(from - 1) >= 0 || made.inside(to + 1) >= 0) say(`${name}: a tunnel is somewhere else`);
    }
    const off = (x, y) => Math.min(...rail.line.map(([p, q]) => Math.hypot(p - x, q - y)));
    let wild = scatter(s.site.land, undefined, true), step = wild.next();
    while (!step.done) step = wild.next();
    for (const t of s.things) if (/^(tree|bush)$/.test(t.name) && off(t.x + .5, t.y + .5) < 1.8) say(`${name}: a tree of a city is on the tracks`);
    // Nothing may reach over the track, but for the mountain with a tunnel through it. A plant has one corner, in its middle.
    const spots = [];
    for (let d = 0; d < rail.long; d += .4) if (made.inside(d) < 0 && made.inside(d + 1.5) < 0 && made.inside(d - 1.5) < 0) spots.push(made.at(d));
    const {v: all, n: many} = made.mesh, size = land.FLOATS;
    for (const {v: all, n: many} of [made.mesh, made.detailed.mesh]) for (let k = 0; k < many; k++) {
      const [x, y, z, kind] = [all[k * size], all[k * size + 1], all[k * size + 2], all[k * size + 11]], room = kind === land.KIND.PLANT ? .75 : kind === land.KIND.ROCK ? .5 : 0;
      if (room && spots.some(p => Math.abs(p.x - x) < room && Math.abs(p.y - y) < room && z > p.z + .05 && z < p.z + 1.2)) { say(`${name}: ${kind === land.KIND.ROCK ? 'a mountain' : 'a plant or a stone'} is on the tracks`); break; }
    }
    const parts = land.parted(all.subarray(0, many * size), size, made.mesh.i);
    if (parts.i.length !== made.mesh.i.length || parts.parts.reduce((sum, p) => sum + p.levels[0].many, 0) !== parts.i.length) say(`${name}: some of the land is in no part of it`);
    for (const [u, w, what] of step.value) if (typeof what === 'string' && off(...s.site.land.tile(u, w)) < 1.5) say(`${name}: a ${what} out there is on the tracks`);
    for (let d = 0, was = made.at(-.25); d < rail.long; d += .25) {
      const p = made.at(d);
      if (![p.x, p.y, p.z, p.way].every(Number.isFinite) || Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z) > .6) { say(`${name}: the ride jumps`); break; }
      was = p;
    }
    for (let k = 0; k < 60; k++) {
      s.clock += 2.3, s.tick(.05);
      for (let t = 0; t < s.trains.many; t++) {
        const {from, to, left} = s.trains.leg(t);
        if (!rail.stops.includes(from) || !rail.stops.includes(to) || !(left >= 0 && left < 999)) say(`${name}: a train doesn't know where it's going`);
      }
      const one = s.moving.find(t => t.train !== undefined);  // pointing right at a coach finds its train
      if (one && s.train((s.left + (one.x - one.y) * 16) * s.zoom, (s.top + (one.x + one.y) * 8 - one.z - 5) * s.zoom) !== one.train) say(`${name}: a train can't be pointed at`);
    }
    // From a train the cars are only worked out now and then, and go straight on in between. They're never far from where the map has them,
    // but while one turns back at the end of a street, as it's on the other side of it at once.
    const cars = new land.Traffic(), truth = new land.Traffic();
    let astray = 0, driven = 0;
    for (let k = 0; k < 90; k++) {
      s.clock += k % 30 ? .07 : 41.3;  // a while on it all begins anew
      const now = truth.at(s, s.clock), got = [];
      cars.each(s, () => true, (art, x, y, z, way) => got.push({art, x, y, z, way}));
      if (got.length !== now.length || got.some((c, n) => c.art !== now[n].art || ![c.x, c.y, c.z, c.way].every(Number.isFinite))) { say(`${name}: a car is lost from the train`); break; }
      got.forEach((c, n) => { if (driven++, Math.cos(c.way - now[n].way) > 0) astray = Math.max(astray, Math.hypot(c.x - now[n].x, c.y - now[n].y)); });
    }
    if (n > 1 && !driven) say(`${name}: no cars from the train`);
    if (astray > .3) say(`${name}: a car is ${astray.toFixed(2)} tiles from where the map has it`);
    if (s.train(-9999, -9999) !== undefined) say(`${name}: a train where there's none`);
    // From a train the land stays as it is, however the chats change, and it catches up once the map is back.
    const more = list.map((t, i) => i ? t : {...t, k: t.k + 1, states: [...t.states, 'working']});
    hide(true);
    if (build(canvas, more, () => say(`${name}: other land is made during a ride`)).site !== s.site) say(`${name}: the land changes during a ride`);
    await new Promise(done => setTimeout(done, 1500));
    hide(false);
    await until(more);
    if (build(canvas, more, () => {}).site.all[0].used.length === s.site.all[0].used.length) say(`${name}: a new chat has no house after a ride`);
  }
} catch (e) { say(e.stack); }
"""

# What the worker does with WebAssembly, and what the page does without either.
SAME = """
import {lay, wake} from '/chart.js';
import {fast, load} from '/fast.js';
import {paint} from '/paint.js';
const done = job => { let step; while (!(step = job.next()).done); return step.value; }, pixels = c => new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer);
const make = list => {
  localStorage.removeItem('map');
  const {all, dc, edges} = settle(list), [l, t, right, b] = edges, {rail, land, wild} = done(lay({all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]}));
  const picture = done(paint(sheet, wake(land, new Set(list.slice(1).map(c => c.key)))));
  return {...land, line: rail.line.flat(), wild: JSON.stringify(wild), pixels: pixels(picture), kind: picture.spots.kind};
};
const lists = [1, 4, 14].map(n => repos(n, `${n} alike`)), slow = lists.map(make);
await load();
if (!fast(0)) say('the loops in WebAssembly never loaded');
lists.map(make).forEach((quick, n) => { for (const [k, v] of Object.entries(slow[n])) if (ArrayBuffer.isView(v) || Array.isArray(v) && typeof v[0] === 'number') { const off = v.reduce((sum, q, i) => sum + (q !== quick[k][i]), 0); if (off || v.length !== quick[k].length) say(`${lists[n].length} repos: ${k} differs in ${off} places`); } else if (k === 'wild' && v !== quick[k]) say(`${lists[n].length} repos: the trees differ`); });
"""
ALONE = """
import {sheet} from '/scene.js';
delete globalThis.Worker;
const {build} = await import('/map.js'), canvas = document.createElement('canvas'), list = [{key: '/src/alone', k: 3, states: ['idle', 'working', 'needs'], run: {busy: 0, failed: 0}}];
await sheet.decode();
const good = await new Promise(done => { const again = () => { if (build(canvas, list, again).backdrop.reach) done(true); }; setTimeout(() => done(false), 20000), again(); });
document.body.textContent = `RESULT ${+!good} wrong|${good ? '' : 'without a worker the map never comes'}|END`;
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class MapTest(unittest.TestCase):
    def test_cities_stay_where_they_are(self):
        result(self, START + PLACES + END)

    def test_cities_are_level(self):
        result(self, START + LEVEL + END)

    def test_trains_wait_for_their_tracks(self):
        result(self, START + SHOWN + END)

    def test_webassembly_changes_nothing(self):
        result(self, START + SAME + END)

    def test_a_page_without_workers(self):
        result(self, ALONE)

    def test_the_view_from_a_train(self):
        result(self, START + CAB + END)


if __name__ == "__main__":
    unittest.main()
