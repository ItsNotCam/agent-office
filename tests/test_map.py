"""The map of cities, laid out and drawn by the page's own code in a headless browser. Skipped where there's none."""
import unittest

from test_rooms import CHROME, result

START = """
import {settle} from '/towns.js';
import {kindsOf} from '/kinds.js';
import {keeper} from '/chart.js';
import {railway, timetable} from '/railway.js';
import {rng} from '/ground.js';
import {build} from '/map.js';
import {change, sheet} from '/sheet.js';
const BIOME = 'meadow', KEPT = BIOME === 'meadow' ? 'map' : `map ${BIOME}`, settled = list => settle(list, BIOME), named = list => JSON.stringify([...BIOME === 'meadow' ? [] : [BIOME], ...list.map(c => [c.key, c.k, ...kindsOf(list, BIOME).has(c.key) ? [kindsOf(list, BIOME).get(c.key)] : []])]);
await change(BIOME);
const bad = new Set(), say = m => bad.add(m), r = rng('test'), STATES = ['working', 'idle', 'needs', 'dormant', 'failed', 'thinking'];
const repos = (n, name) => Array.from({length: n}, (_, i) => { const k = 1 + Math.floor(r() ** 3 * 12); return {key: `/src/${name}-${i}`, k, states: Array.from({length: k}, () => STATES[Math.floor(r() * 6)]), run: {busy: Math.floor(r() * 9), failed: +(r() < .2)}}; });
// Has a map shown until it's painted, which a worker does while the page's clock runs on much too fast.
const painted = async (canvas, list, name) => {
  let done = false;
  const again = () => { const {backdrop, site} = build(canvas, list, again); done ||= !!backdrop.reach && site.id === named(list); };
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
  localStorage.removeItem(KEPT);
  const start = settled(list), was = mids(start);
  clash(start, name);
  if (!Object.values(was).flat().every(Number.isFinite)) say(`${name}: a city is nowhere`);
  if (moved(was, mids(settled(list))).length) say(`${name}: cities move when nothing has changed`);
  if (seed < 2 && n % 3 !== 2) {
    const rail = railway(start.all, start.dc, keeper(start.all, BIOME)), {total, where} = timetable(rail);
    if (!rail.line.flat().every(Number.isFinite) || rail.stops.length !== n) say(`${name}: the railway is broken`);
    rail.line.forEach((p, k) => { const q = rail.line[(k + 1) % rail.line.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > .2) say(`${name}: the railway has a gap`); });
    for (const c of start.all) for (const q of c.plots) if (rail.line.some(p => Math.hypot(p[0] - c.x - q.x, p[1] - c.y - q.y) < 1.6)) say(`${name}: the railway runs through a house of ${c.key}`);
    for (let t = 0; t < total; t += total / 50) if (!Number.isFinite(where(t)) || where(t) < rail.stops[0].at - .01) say(`${name}: a train is nowhere`);
  }
  if (n < 3) continue;
  // One closes. The others stay, unless that leaves far too much room.
  const gone = Math.floor(r() * n), fewer = settled(list.filter((_, i) => i !== gone)), after = mids(fewer);
  if (n > 5 && moved(was, after).length) say(`${name}: closing one moves ${moved(was, after)}`);
  // A new one comes, and takes a free spot.
  localStorage.setItem(KEPT, JSON.stringify({at: was, center: was.center}));
  const more = settled([...list, ...repos(1, `${name} new`)]);
  if (moved(was, mids(more)).length) say(`${name}: a new one moves ${moved(was, mids(more))}`);
  clash(more, `${name} and a new one`);
  // One grows. Whoever isn't near it stays.
  localStorage.setItem(KEPT, JSON.stringify({at: was, center: was.center}));
  const grown = settled(list.map((c, i) => i ? c : {...c, k: c.k + 1}));
  clash(grown, `${name}, and one has grown`);
  if (n > 7 && moved(was, mids(grown)).length > n - 2) say(`${name}: one that grows moves them all`);
}
// After most have closed the map is laid out again, as small as a new one.
const list = repos(12, 'many');
localStorage.removeItem(KEPT);
settled(list);
const left = [list[0], list[11]], size = ({edges: [l, t, r, b]}) => (r - l) * (b - t), loose = size(settled(left));
localStorage.removeItem(KEPT);
if (loose > 2.01 * size(settled(left))) say('the map stays far too roomy');
"""

# Every city is level, with room round it, and the river finds its way between them.
LEVEL = """
import {lay} from '/chart.js';
import {biome} from '/biomes.js';
const floats = biome(BIOME).land.float;  // how far over its cities a line that floats is
const done = job => { let step; while (!(step = job.next()).done); return step.value; };
for (let seed = 0; seed < 3; seed++) for (const n of [1, 3, 5, 9, 16]) {
  localStorage.removeItem(KEPT);
  const name = `${n} repos, ${seed}`, {all, dc, edges} = settled(repos(n, `${name} level`)), [l, t, right, b] = edges;
  const {rail, land} = done(lay({biome: BIOME, all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]}));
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
  for (const t of rail.stops) { const {level} = all.find(c => c.key === t.key); if (Math.abs(land.track(t.at) - floats - level) > 1.5) say(`${name}: the station of ${t.key} isn't level with it`); }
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
    localStorage.removeItem(KEPT);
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
import {biome, central} from '/biomes.js';
import {hide} from '/map.js';
import {faces} from '/shapes.js';
import {scatter} from '/paint.js';
const canvas = document.createElement('canvas'), until = list => painted(canvas, list, 'the map');
const floats = !!biome(BIOME).train.holes;  // where there's no ground there's no grass on it, and nothing for light to fall on
const whole = (mesh, name) => {
  const v = mesh.v.subarray(0, mesh.n * land.FLOATS);
  if (!mesh.n || !v.every(Number.isFinite)) say(`${name} is empty or has a corner nowhere`);
  if (mesh.i.some(k => !(k < mesh.n))) say(`${name} has a side without a corner`);
};
try {
  for (const n of [1, 4, 9]) {
    localStorage.removeItem(KEPT);
    const name = `${n} repos`, list = repos(n, name);
    await until(list);
    const s = build(canvas, list, () => {}), {rail} = s.site, made = land.build(s.site, new Map(list.map(t => [t.key, t.key]))), {v, i} = made.ground;
    whole(made.mesh, `${name}: what stands there`), floats || whole(made.small, `${name}: the grass`), whole(made.detailed.mesh, `${name}: the mountains and lamps`), floats || whole(made.pools, `${name}: the light`);
    for (const all of land.sorted(s).values()) if (all.some(t => faces(t.name))) {
      const near = land.houses(s, all), far = land.houses(s, all, true);
      whole(near, `${name}: the houses`), whole(far, `${name}: the houses from afar`);
      if (!central(all[0].name) && far.n > near.n * .7) say(`${name}: the houses from afar have ${far.n} corners, and the others ${near.n}`);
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
    for (const {levels: [near, far]} of made.detailed.parts) if (far || !biome(BIOME).train.stand) if (!(far?.many > 0 && far.many < near.many / 3) || far.from !== near.from + near.many) say(`${name}: a mountain or a street's lamps aren't simpler from afar`);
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
      const one = s.moving.find(t => t.train !== undefined);  // pointing right at a coach finds its train, or the plane if that's above it
      if (one && ![one.train, 'plane'].includes(s.train((s.left + (one.x - one.y) * 16) * s.zoom, (s.top + (one.x + one.y) * 8 - one.z - 5) * s.zoom))) say(`${name}: a train can't be pointed at`);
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
    const afloat = truth.at(s, s.clock).filter(t => t.ahead !== undefined), {ferries = [], sails = []} = s.site.land;
    if (afloat.length !== ferries.length + sails.length) say(`${name}: ${afloat.length} boats from the train instead of ${ferries.length + sails.length}`);
    if (astray > .3) say(`${name}: a car is ${astray.toFixed(2)} tiles from where the map has it`);
    if (s.train(-9999, -9999) !== undefined) say(`${name}: a train where there's none`);
    // From a train the land stays as it is, however the chats change, and it catches up once the map is back.
    const more = list.map((t, i) => i ? t : {...t, k: t.k + 1, states: [...t.states, 'working']});
    hide(true);
    if (build(canvas, more, () => say(`${name}: other land is made during a ride`)).site !== s.site) say(`${name}: the land changes during a ride`);
    await new Promise(done => setTimeout(done, 1500));
    hide(false);
    await until(more);
    const towers = ({site: {all: [c]}}) => c.kind ? c.k : c.used.filter(q => q.tall).length;  // a plan may have but so many plots, and then a tower takes the place of something low
    if (towers(build(canvas, more, () => {})) <= towers(s)) say(`${name}: a new chat has no house after a ride`);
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
  localStorage.removeItem(KEPT);
  const {all, dc, edges} = settled(list), [l, t, right, b] = edges, {rail, land, wild} = done(lay({biome: BIOME, all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]}));
  const picture = done(paint(sheet, wake(land, new Set(list.slice(1).map(c => c.key)))));
  return {...land, line: rail.line.flat(), wild: JSON.stringify(wild), pixels: pixels(picture), kind: picture.spots.kind};
};
const lists = [1, 4, 14].map(n => repos(n, `${n} alike`)), slow = lists.map(make);
await load();
if (!fast(0)) say('the loops in WebAssembly never loaded');
lists.map(make).forEach((quick, n) => { for (const [k, v] of Object.entries(slow[n])) if (ArrayBuffer.isView(v) || Array.isArray(v) && typeof v[0] === 'number') { const off = v.reduce((sum, q, i) => sum + (q !== quick[k][i]), 0); if (off || v.length !== quick[k].length) say(`${lists[n].length} repos: ${k} differs in ${off} places`); } else if (k === 'wild' && v !== quick[k]) say(`${lists[n].length} repos: the trees differ`); });
"""
# Land and water of the archipelagos, and what stands and sails there.
ISLES = """
import {BEACON} from '/boats.js';
import * as cab from '/cabland.js';
import {lay, wake} from '/chart.js';
import {load} from '/fast.js';
await load();
const done = job => { let step; while (!(step = job.next()).done); return step.value; }, rocks = BIOME === 'archipelago';  // the archipelago's lighthouse stands on a small island and its peaks are heaps of stone, and Neo's are all shapes
try {
  let docks = 0, lights = 0, fires = 0;
  for (const n of [1, 2, 4, 7, 10, 14]) {
    localStorage.removeItem(KEPT);
    const name = `${n} islands`, list = repos(n, name), {all, dc, edges} = settled(list), [l, t, right, b] = edges;
    const {land, rail} = done(lay({biome: BIOME, all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]}));
    const deep = (x, y) => land.field(land.pond, ...land.at(x, y)), {piers, ferries, sails, light, smoke, peaks} = land;
    for (const c of [...all, {...dc, plots: [], key: 'the data center'}]) if (deep(c.x, c.y) > -1 || c.plots.some(q => deep(c.x + q.x, c.y + q.y) > -.2)) say(`${name}: ${c.key} stands in the water`);
    if (!(land.pond.reduce((sum, d) => sum + (d > 0), 0) > land.pond.length * .4)) say(`${name}: there's hardly any sea`);
    rail.line.forEach(([x, y], k) => { if (deep(x, y) > .1 && land.run[k] < 4) say(`${name}: the railway runs through the sea`); });
    for (const p of piers) if (deep(...p.from) > .1 || deep(...p.to) < .3) say(`${name}: the pier of ${p.key} doesn't go from land to water`);
    if (new Set(piers.map(p => p.key)).size !== piers.length) say(`${name}: a city with two piers`);
    for (const line of [...ferries, ...sails]) if (line.some(([x, y]) => !(deep(x, y) > .15))) say(`${name}: a boat runs ashore`);
    if (light && rocks && deep(light.x, light.y) > -.3) say(`${name}: the lighthouse stands in the water`);
    if (light && !rocks && !peaks.some(p => p.name === 'light' && p.x === light.x && p.y === light.y)) say(`${name}: the lighthouse has no rock to stand on`);
    docks += piers.length, lights += !!light, fires += !!smoke;

    // All of it is there from a train too.
    const map = {biome: BIOME, all, rail, land: wake(land, new Set(list.map(c => c.key))), works: {still: []}}, {mesh, detailed} = cab.build(map, new Map(list.map(c => [c.key, c.key])));
    const S = cab.FLOATS, at = ({v, n}, kind, ok) => { let sum = 0; for (let k = 0; k < n; k++) if (v[k * S + 11] === kind && ok(v.subarray(k * S, k * S + S))) sum++; return sum; }, near = (v, x, y, r) => Math.hypot(v[0] - x, v[1] - y) < r;
    for (const p of piers) if (!at(mesh, cab.KIND.BUILT, v => near(v, ...p.to, 1.3))) say(`${name}: the pier of ${p.key} is missing from the train`);
    if (light && rocks && !at(mesh, cab.KIND.PLAIN, v => near(v, light.x, light.y, .5) && v[2] > BEACON[0][2] / 16 - .5)) say(`${name}: the lighthouse is missing from the train`);
    if (light && !rocks && !at(detailed.mesh, cab.KIND.FACE, v => near(v, light.x - .7, light.y - .6, .6) && v[2] > 7)) say(`${name}: the lighthouse is missing from the train`);
    for (const p of peaks) if (!(rocks ? at(detailed.mesh, cab.KIND.ROCK, v => near(v, p.x, p.y, p.wide / 22) && v[12] === (p.kind === 'volcano' ? 1 : 2)) : at(detailed.mesh, cab.KIND.FACE, v => near(v, p.x, p.y, 3) && v[2] > .5))) say(`${name}: ${p.name ?? p.kind} is missing from the train`);
  }
  if (docks < 12 || lights < 4 || fires < 4) say(`only ${docks} piers, ${lights} lighthouses and ${fires} volcanoes on 6 maps`);
} catch (e) { say(e.stack); }
"""

# The tunnels, the railway's tube and the sea floor of Atlantis, on the map and from a train.
DEEP = """
import * as cab from '/cabland.js';
import {biome} from '/biomes.js';
import {network} from '/biomes/atlantis/land.js';
import {lay, wake} from '/chart.js';
import {load} from '/fast.js';
import {scatter} from '/paint.js';
await load();
const done = job => { let step; while (!(step = job.next()).done); return step.value; }, far = (x, y, [[a, b], [c, d]]) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return Math.hypot(a + u * t - x, b + v * t - y); };
try {
  let towers = 0, alone = 0;
  for (const n of [1, 2, 5, 9, 14]) {
    localStorage.removeItem(KEPT);
    const name = `${n} cities below`, list = repos(n, name), {all, dc, edges} = settled(list), [l, t, right, b] = edges;
    const {land: ground, rail, wild} = done(lay({biome: BIOME, all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]})), land = wake(ground, new Set(list.map(c => c.key)));
    all.forEach((c, k) => Object.assign(c, wild[k]));
    // Tunnels are straight and level, lead from every tower to a street, and never through another one.
    const cities = network(land);
    for (const c of all) {
      const its = cities.find(k => Math.hypot(k.x - c.x, k.y - c.y) < .5), spots = c.used.map(q => [c.x + q.x, c.y + q.y]);
      if (!its?.lines.length) { say(`${name}: ${c.key} has no tunnels`); continue; }
      for (const [from, to] of its.lines) for (let k = 0; k <= 20; k++) {
        const x = from[0] + (to[0] - from[0]) * k / 20, y = from[1] + (to[1] - from[1]) * k / 20;
        if (Math.hypot(x - c.x, y - c.y) < c.ext && Math.abs(land.high(x, y) - c.level) > .6) say(`${name}: a tunnel of ${c.key} isn't level`);
        if (spots.some(([u, v]) => Math.hypot(u - from[0], v - from[1]) > .1 && Math.abs(u - x) < 1.1 && Math.abs(v - y) < 1.1)) say(`${name}: a tunnel of ${c.key} goes through a tower`);
      }
      for (const [x, y] of spots) if (towers++, !its.lines.some(one => far(x, y, one) < .1)) alone++;
    }
    // Nothing grows or has sunk where the tube runs, and that's clear of the ground.
    const line = rail.line, clear = (x, y) => Math.min(...line.filter((_, k) => k % 3 === 0).map(([u, v]) => Math.hypot(u - x, v - y)));
    for (const [u, v, what] of done(scatter(land, undefined, true))) if (!what.kind && clear(...land.tile(u, v)) < .9) say(`${name}: ${what.width ? 'a rock' : what} is in the way of the tube`);
    // From a train the tube has ribs all along but in the rock, and glass, and none of the meadow's rails, banks and bridges.
    const map = {biome: BIOME, all, dc, rail, land, works: {still: []}}, {mesh, glass} = cab.build(map, new Map(list.map(c => [c.key, c.key]))), S = cab.FLOATS, ribs = [], kinds = new Set();
    for (let k = 0; k < mesh.n; k++) kinds.add(mesh.v[k * S + 11]), mesh.v[k * S + 11] === cab.KIND.BANK && k % 4 === 0 && ribs.push(mesh.v.subarray(k * S, k * S + 3));
    for (const kind of ['BRIDGE', 'RAIL']) if (kinds.has(cab.KIND[kind])) say(`${name}: the tube still has the meadow's ${kind.toLowerCase()}`);
    if (!glass?.many && !glass?.length && !glass?.n) say(`${name}: there's no glass`);
    const bored = d => rail.bores.some(b => d > b.from * rail.step - 3 && d < b.to * rail.step + 3);
    for (let k = 0; k < line.length; k += Math.round(12 / rail.step)) if (!bored(k * rail.step)) { const [x, y] = line[k], z = land.track(k * rail.step) / 16; if (!ribs.some(p => Math.hypot(p[0] - x, p[1] - y) < 6 && p[2] > z + 1)) say(`${name}: the tube has no roof at ${Math.round(k * rail.step)}`); }
  }
  if (alone > towers * .04) say(`no tunnel leads to ${alone} of ${towers} towers`);
  // Its weather: nothing falls from the sky or lies on the ground, and it's all something else.
  const {air, train} = biome(BIOME), seen = Object.keys(air.kinds).map(kind => JSON.stringify([train.falls({kind}), train.murk({kind}), air.sorts[kind]?.gloomy, air.sorts[kind]?.glow]));
  if (['fog', 'rain', 'storm', 'snow', 'meteors', 'meteorstorm'].some(k => air.sorts[k]?.as !== 'clear') || air.clouds) say('it rains or snows on the sea floor');
  if (new Set(seen).size !== seen.length) say('two kinds of weather look the same from a train');
} catch (e) { say(e.stack); }
"""

# The settings, where the land is picked.
PICKED = """
document.body.insertAdjacentHTML('beforeend', '<button id="gear"></button><div id="settings" popover></div><ol id="overdraw"></ol><dl id="timing"></dl>');
await import('/settings.js');
const canvas = document.createElement('canvas'), list = repos(4, 'picked'), menu = document.querySelector('#biome'), trains = document.querySelector('#train-type'), folds = [...document.querySelectorAll('#settings details')], heard = [];
document.addEventListener('biome', () => heard.push(localStorage.getItem('biome')));
if (folds.length !== 2 || folds.some(d => d.open)) say('the settings are open from the start');
if (!folds[0].contains(menu) || !folds[0].contains(trains) || document.querySelectorAll('#settings .set').length !== folds[1].querySelectorAll('.set').length + 2) say('a setting is in the wrong part');
if (document.querySelectorAll('#settings summary svg').length !== 2 || menu.querySelectorAll('option svg').length !== menu.options.length) say('a picture is missing');
if (menu.value !== 'meadow') say(`it starts with the ${menu.value}`);
const pick = to => { menu.value = to, menu.dispatchEvent(new Event('change')); };
try {
  await painted(canvas, list, 'the meadow');
  const was = localStorage.getItem('map');
  pick('archipelago');
  for (let n = 0; n < 200 && !heard.length; n++) await fetch('/wait'), await new Promise(go => setTimeout(go, 20));
  if (heard.join() !== 'archipelago') say('nobody hears of it');
  if (build(canvas, list, () => {}).site.biome !== 'archipelago') say('the old land stays');
  for (let n = 0; !build(canvas, list, () => {}).backdrop.reach; n++) { if (n > 1000) throw new Error('the islands never come'); await fetch('/wait'), await new Promise(go => setTimeout(go, 60)); }
  if (localStorage.getItem('map') !== was || !localStorage.getItem('map archipelago')) say('the places of the cities are mixed up');
  pick('meadow');
  for (let n = 0; n < 200 && heard.length < 2; n++) await fetch('/wait'), await new Promise(go => setTimeout(go, 20));
  if (build(canvas, list, () => {}).site.biome !== 'meadow') say('there is no way back');
  await change('the moon');
  if (build(canvas, list, () => {}).site.biome !== 'meadow') say('land that nobody knows');
} catch (e) { say(e.stack); }
"""

# A made-up land through the hooks of the map's parts, painted by the page itself, as a worker has its own copy of the biomes.
HOOKS = r"""
delete globalThis.Worker;
const {BIOMES, biome} = await import('/biomes.js'), {build} = await import('/map.js'), {ready} = await import('/sheet.js'), {TYPES, run} = await import('/trains.js'), {CAR, facing} = await import('/voxel.js');
await ready;
const bad = new Set(), say = m => bad.add(m), {towns, land, paint, map} = biome('meadow'), called = new Set();
// Whether this hook is asked, and what it then does.
const seen = (name, does) => (...all) => (called.add(name), does(...all));
const block = ink => { const img = Object.assign(document.createElement('canvas'), {width: 8, height: 8}), c = img.getContext('2d'); c.fillStyle = ink, c.fillRect(0, 0, 8, 8); return {img, ax: 4, ay: 7}; };
try {
  // Two types of trains of its own, with their stations and tunnels. One of them hangs, has only two coaches, and isn't called a train.
  const KITS = Object.fromEntries(TYPES.map(([type], n) => {
    const [platform, hole] = [block('#c0f'), block('#0cf')], coach = ink => facing([CAR, 7, 9], () => ink);
    return [type, {train: n ? [coach([220, 0, 0]), coach([0, 0, 220])] : {front: coach([220, 0, 0]), middle: coach([0, 220, 0]), back: coach([0, 0, 220])}, called: n ? 'sled' : undefined, station: seen(`station ${type}`, () => platform), mouth: seen(`mouth ${type}`, () => hole), up: 5 + n * 4, hung: n > 0, platform, hole}];
  }));
  const dome = block('#8cf'), fish = block('#fc0'), LOTS = [[3, 3], [-3, 3], [3, -3], [-3, -3], [6, 6]];
  towns.plan = seen('plan', () => {
    const line = turn => Array.from({length: 200}, (_, k) => [Math.cos(turn) * (k * .16 - 16), Math.sin(turn) * (k * .16 - 16)]);
    return {streets: [line(0), line(1.6), Array.from({length: 300}, (_, k) => [Math.cos(k / 47.7) * 8, Math.sin(k / 47.7) * 8])], lots: LOTS};
  });
  Object.assign(land, {
    river: false, cut: false, fields: false, sunk: 0, lift: 3, tree: seen('tree', () => null), bores: seen('bores', bores => bores), bare: seen('bare', () => () => -9),
    shape: seen('shape', ({cells, X, Y}, made) => {
      for (let k = 0; k < cells; k++) made.rise[k] = made.mean(X[k], Y[k]) + Math.sin(X[k] / 3) * 6 - 4, made.pond[k] = -9, made.green[k] = 1;
      if (made.wet.some(d => d < 9)) say('there is a river after all');
      return seen('shaped', () => ({mark: 'shaped'}));
    }),
  });
  Object.assign(paint, {
    inks: [[200, 20, 200]], pick: seen('pick', () => 0), coarse: seen('coarse', () => 0), quick: null, grows: [], over: seen('over', () => {}),
    scatter: seen('scatter', function* () { return []; }),
    streets: seen('streets', function* (ground, take, tools) { const flat = yield* tools.usual({...ground, lots: []}, take); if (!flat.includes(tools.awake.road)) say('the usual streets are no help'); return flat; }),
    railway: seen('railway', function* (ground, {spot, glow, pack, grain}) { for (let n = 0; n < ground.line.length; n++) spot(...ground.over(n, 0).map(Math.round), pack([255, 255, 0]), ground.field(glow, ...ground.over(n, 0))); }),
  });
  Object.assign(map, {
    autos: [], trains: type => KITS[type],
    still: seen('still', (ground, figure, cities, spot, dc) => {
      if (cities.some(c => ![c.x, c.y, c.ext, c.level, ...c.box].every(Number.isFinite) || !c.key)) say('a city is not told of');
      if ([...cities, dc].some(c => !c.plots?.length || c.plots.some(q => ![q.x, q.y, q.up].every(Number.isFinite)))) say('it is not told where the buildings are, and how high');
      if (dc.key !== null || ![dc.x, dc.y, dc.ext, dc.level, ...dc.box].every(Number.isFinite) || Math.abs(ground.high(dc.x, dc.y) - dc.level) > .1) say('the data center is not told of');
      if (!Array.from({length: 40}, (_, k) => spot(k * 3, .5)).some(q => q && Number.isFinite(q.order + q.over + q.z))) say('nothing can go along the railway');
      return cities.map(c => figure(dome, c.x, c.y, c.level, c.x + c.y + c.ext * 1.5 + 3));
    }),
    lights: seen('lights', () => [{x: 1, y: 1, z: 2, r: 33}]),
    moving: seen('moving', (scene, ground, unseen, cities) => () => [{...fish, x: cities[0].x, y: cities[0].y, z: 9, order: 99}]),
  });

  const canvas = document.createElement('canvas'), list = [1, 4, 9].map((k, n) => ({key: `/src/own-${n}`, k, states: Array(k).fill('working'), run: {busy: 1, failed: 0}}));
  const shown = async hung => {
    for (let n = 0; n < 1500; n++) {
      const s = build(canvas, list, () => {});
      if (s.backdrop.reach && !!s.site.hung === hung) return s;
      await fetch('/wait'), await new Promise(go => setTimeout(go, 40));
    }
    throw new Error('the map was never painted');
  };
  for (const [type] of TYPES) {
    run(type);
    const kit = KITS[type], s = await shown(kit.hung), coaches = s.moving.filter(t => t.train !== undefined), shows = img => s.moving.filter(t => t.img === img).length;
    if (!coaches.length || coaches.some(t => !Object.values(kit.train).includes(t.art)) || s.trains.coaches.some(art => !Object.values(kit.train).includes(art))) say(`${type}: not its own coaches`);
    if (s.trains.coaches.length !== (kit.hung ? 2 : 4) || s.trains.called !== (kit.hung ? 'sled' : 'train')) say(`${type}: a ${s.trains.called} of ${s.trains.coaches.length}`);
    if (s.trains.up !== kit.up / 16) say(`${type}: they run ${s.trains.up * 16} up`);
    if (shows(kit.platform.img) !== list.length) say(`${type}: ${shows(kit.platform.img)} platforms of its own`);
    if (s.site.rail.bores.length && shows(kit.hole.img) !== s.site.rail.bores.length * 2) say(`${type}: not its own tunnels`);
    if (shows(dome.img) !== list.length || !shows(fish.img)) say(`${type}: what stands or moves there is missing`);
    if (s.moving.some(t => t.beam === .75)) say(`${type}: cars drive where there are none`);
    if (!s.lights.some(l => l.r === 33)) say(`${type}: its lamp is out`);
    if (s.site.land.mark !== 'shaped' || s.site.land.biome !== 'meadow') say(`${type}: the land is not as shaped`);
    for (const c of s.site.all) if (c.used.some(q => !LOTS.some(([x, y]) => q.x === x && q.y === y))) say(`${type}: a house is off the plan`);
    for (const c of s.site.all) if (Math.abs(s.site.land.high(c.x, c.y) - c.level) > .1) say(`${type}: a city is not level on land of its own`);
  }
  for (const name of ['plan', 'shape', 'shaped', 'tree', 'bores', 'bare', 'pick', 'coarse', 'over', 'scatter', 'streets', 'railway', 'still', 'lights', 'moving', ...TYPES.flatMap(([t]) => [`station ${t}`])]) if (!called.has(name)) say(`${name} is never asked`);
  // Mountains in its own colours, up to the green at their foot.
  const {mountain} = await import('/mountain.js'), {rng} = await import('/ground.js'), one = ink => [ink, ink, ink];
  const hill = mountain(rng('own'), 80, 50, 1, {lit: one([9, 9, 9]), shaded: one([9, 9, 9]), white: one([9, 9, 9]), blue: one([9, 9, 9]), foot: one([255, 0, 255])});
  if (!new Uint32Array(hill.getContext('2d').getImageData(0, 0, hill.width, hill.height).data.buffer).includes(0xffff00ff)) say('a mountain has no foot of its own');
  // What trains are made of is the same every time it's asked for, as it's kept by it.
  for (const [key] of BIOMES) { const {trains} = biome(key).map; if (trains) for (const [type] of TYPES) { const a = trains(type), b = trains(type); if (Object.keys(a.train).some(k => a.train[k] !== b.train[k])) say(`${key}: new coaches every time`); } }
} catch (e) { say(e.stack); }
document.body.textContent = `RESULT ${bad.size} wrong|${[...bad].slice(0, 20).join('|')}|END`;
"""

ALONE = """
import {ready} from '/sheet.js';
delete globalThis.Worker;
const {build} = await import('/map.js'), canvas = document.createElement('canvas'), list = [{key: '/src/alone', k: 3, states: ['idle', 'working', 'needs'], run: {busy: 0, failed: 0}}];
await ready;
const good = await new Promise(done => { const again = () => { if (build(canvas, list, again).backdrop.reach) done(true); }; setTimeout(() => done(false), 20000), again(); });
document.body.textContent = `RESULT ${+!good} wrong|${good ? '' : 'without a worker the map never comes'}|END`;
"""


# When it gets dark the pictures are made a few at a time, so that the page goes on. In the end all have to look as they do when they're made at once.
DARK = """
const daylight = await import('/daylight.js'), {WHERE} = await import('/atlas.js'), {here} = await import('/sheet.js');
const all = Object.keys(WHERE).filter(here).filter(n => WHERE[n][2] < 80 && WHERE[n][3] < 90).slice(0, 120), own = Object.assign(document.createElement('canvas'), {width: 20, height: 20});
own.getContext('2d').fillRect(3, 3, 9, 9);
const things = [...all.map((name, n) => ({name, x: n, y: 0, group: n % 3 ? 'awake' : 'asleep'})), {img: own, x: 0, y: 0}], scene = {dusk: new Map([['asleep', 1]])};
const canvas = Object.assign(document.createElement('canvas'), {width: 20 * 80, height: 7 * 90}), c = canvas.getContext('2d', {willReadFrequently: true});
const draw = () => { c.clearRect(0, 0, canvas.width, canvas.height), daylight.hour.turn(), things.forEach((t, n) => daylight.hour.paint(c, scene, t, n % 20 * 80, Math.floor(n / 20) * 90)); return new Uint32Array(c.getImageData(0, 0, canvas.width, canvas.height).data.buffer); };
const off = (a, b) => a.reduce((n, v, k) => n + (v !== b[k]), 0), clock = performance.now.bind(performance);
let ms = 0;
performance.now = () => ms += .5;  // so each picture takes a while, however quick the computer is
daylight.step(9), daylight.pick('day'), daylight.step(9), daylight.step(9);
daylight.pick('night'), daylight.step(9), daylight.step(9);
const once = draw();
if (off(once, draw())) say('a night drawn at once changes when drawn again');
daylight.pick('day'), daylight.step(9), daylight.step(9);
if (daylight.hour.stamp) say('it stays dark by day');
daylight.pick('night');
for (let n = 0; n < 40 && !daylight.hour.stamp; n++) ms += 100, daylight.step(.05);
const first = draw(), second = draw();
if (!off(first, second)) say('all pictures are made as soon as it gets dark, which holds up the page');
if (first.some((v, k) => v >>> 24 !== once[k] >>> 24)) say('something is missing while the pictures are made');
for (let n = 0; n < 60; n++) ms += 100, daylight.step(.05), draw();
for (let n = 0; n < 80; n++) draw();
if (off(once, draw())) say(`${off(once, draw())} dots of the night are others when it comes slowly`);
performance.now = clock;
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class MapTest(unittest.TestCase):
    def on(self, script):
        """Runs it on this land. The tests below are for both."""
        result(self, (START + script + END).replace("BIOME = 'meadow'", f"BIOME = '{self.biome}'", 1))

    biome = "meadow"

    def test_cities_stay_where_they_are(self):
        self.on(PLACES)

    def test_cities_are_level(self):
        self.on(LEVEL)

    def test_trains_wait_for_their_tracks(self):
        self.on(SHOWN)

    def test_webassembly_changes_nothing(self):
        self.on(SAME)

    def test_the_view_from_a_train(self):
        self.on(CAB)


class ArchipelagoTest(MapTest):
    biome = "archipelago"

    def test_what_is_on_land_and_what_is_at_sea(self):
        self.on(ISLES)


class NeoTest(ArchipelagoTest):
    biome = "neo"


class AtlantisTest(MapTest):
    biome = "atlantis"

    def test_tunnels_and_the_tube(self):
        self.on(DEEP)


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class PageTest(unittest.TestCase):
    def test_a_page_without_workers(self):
        result(self, ALONE)

    def test_it_gets_dark_without_a_halt(self):
        result(self, START + DARK + END)

    def test_a_land_of_its_own_gets_what_it_asks_for(self):
        result(self, HOOKS)

    def test_the_land_is_picked_in_the_settings(self):
        result(self, START + PICKED + END)


if __name__ == "__main__":
    unittest.main()
