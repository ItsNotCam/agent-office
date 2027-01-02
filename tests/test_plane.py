"""The plane that flies through the cities, by the page's own code in a headless browser. Skipped where there's none."""
import os
import unittest

from test_map import END, START
from test_rooms import CHROME, result

# What each check begins with: a map with so many cities, and the plane's way over it.
FLOWN = """
import {lay, wake} from '/chart.js';
import {top} from '/city.js';
import {load} from '/fast.js';
import {STEP, WING, plan} from '/flight.js';
import {scatter} from '/paint.js';
await load();
const done = job => { let step; while (!(step = job.next()).done); return step.value; };
const flown = n => {
  localStorage.removeItem(KEPT);
  const list = repos(n, `${n} flown`), {all, dc, edges} = settled(list), [l, t, right, b] = edges;
  const {land, rail, wild} = done(lay({biome: BIOME, all, dc, edges, origin: [Math.round(-l), Math.round(-t)], area: [-420, -300, Math.ceil(right - l) + 420, Math.ceil(b - t) + 300]}));
  all.forEach((c, k) => Object.assign(c, wild[k]));
  const map = {biome: BIOME, all, dc, rail, land: wake(land, new Set(list.map(c => c.key)))};
  const houses = all.flatMap(c => c.used.map(q => ({x: c.x + q.x, y: c.y + q.y, top: land.high(c.x, c.y) / 16 + (q.tall ? (16 + q.tall * 11 + top(q.style)) / 16 : 1.6)})));
  // Whether something at this spot, as wide as that, is in a house.
  const within = (x, y, z, wide) => houses.some(h => Math.abs(x - h.x) < 1.375 + wide && Math.abs(y - h.y) < 1.375 + wide && z < h.top);
  return {map, flight: done(plan(map, done(scatter(map.land, undefined, true)))), within};
};
"""

WAY = """
try {
  for (const n of [1, 2, 3, 6, 11]) {
    const name = `${n} cities`, {map: {all, land}, flight, within} = flown(n), {line, z, long, total, where, at, over} = flight, low = new Map(all.map(c => [c.key, Infinity]));
    if (![...line.flat(), ...z, long, total].every(Number.isFinite)) { say(`${name}: the plane is nowhere`); continue; }
    let was = at(-STEP);
    for (let d = 0; d < long; d += STEP) {
      const p = at(d), {key, there} = over(d), up = p.z - land.high(p.x, p.y) / 16;
      if (Math.hypot(p.x - was.x, p.y - was.y) > STEP * 1.3) say(`${name}: its way has a gap`);
      if (Math.cos(p.way - was.way) < .998) say(`${name}: it turns on the spot`);
      if (Math.abs(p.climb) > .17 || Math.abs(p.lean) > .3) say(`${name}: it climbs by ${p.climb} and leans by ${p.lean}`);
      if (up < 1.5) say(`${name}: it flies ${up.toFixed(1)} tiles above the ground`);
      if (within(p.x, p.y, p.z - .2, WING * .7)) say(`${name}: it flies through a house of ${key}`);
      if (!low.has(key)) say(`${name}: it's on its way to ${key}`);
      if (there) low.set(key, Math.min(low.get(key), up));
      was = p;
    }
    if ([...low.values()].includes(Infinity)) say(`${name}: it leaves out a city`);
    // It has to be a calm ride, as you get sick from anything else: slow turns, and seldom one to the other side.
    const swings = [];
    for (let t = 0; t < total; t += .25) {
      const [a, b] = [at(where(t)), at(where(t + .25))], turn = Math.asin(Math.sin(b.way - a.way)) / .25, rise = Math.abs(b.z - a.z) / .25;
      if (Math.abs(turn) > .4 || rise > .75) say(`${name}: it turns by ${turn.toFixed(2)} and climbs by ${rise.toFixed(2)} in a second`);
      if (Math.abs(turn) > .1 && Math.sign(turn) !== swings.at(-1)) swings.push(Math.sign(turn));
    }
    if (swings.length > 4 + total / 6) say(`${name}: it swings to the other side ${swings.length} times in ${total.toFixed()} s`);
    // It goes on and on, never back, and round again.
    let before = 0;
    for (let t = 0; t < total; t += total / 400) { const d = where(t); if (!(d >= before && d <= long)) say(`${name}: it flies backwards`); if (Math.abs(where(t + total) - d) > 1e-3) say(`${name}: the next round is another one`); before = d; }
  }
} catch (e) { say(e.stack); }
"""

EYES = """
import {dragged, outside, step} from '/cab.js';
import {chase, seat, turn} from '/cockpit.js';
const dot = (a, b) => a.reduce((sum, v, k) => sum + v * b[k], 0), square = (...all) => all.every((a, i) => all.every((b, j) => Math.abs(dot(a, b) - (i === j)) < 1e-6));
try {
  const {flight, within, map: {land}} = flown(5), ahead = {yaw: 0, nod: 0}, free = (to, way, far) => far, ground = (x, y) => land.high(x, y) / 16 + .35;
  for (let d = 0; d < flight.long; d += .7) {
    const p = flight.at(d), from = chase(flight, d, ahead, false, free, ground), inside = seat(flight, d, ahead, false);
    for (const [e, name] of [[from, 'outside'], [inside, 'the cockpit']]) if (!e.eye.every(Number.isFinite) || !square(e.go, e.side, e.up) || !(e.up[2] > 0)) say(`from ${name} the view is askew`);
    if (within(...from.eye, 0)) say('from outside the eyes are in a house');
    if (dot(from.go, [p.x, p.y, p.z].map((v, k) => v - from.eye[k])) < 1) say("from outside the plane isn't in view");
    if (Math.hypot(...inside.eye.map((v, k) => v - [p.x, p.y, p.z][k])) > .3) say("the pilot isn't in the plane");
    if (Math.abs(seat(flight, d, ahead, true).side[2]) > 1e-9 || Math.abs(chase(flight, d, ahead, true, free, ground).side[2]) > 1e-9) say('the view leans, though nothing should move that much');
    const [right, up] = [turn(p, p.lean).slice(3, 6), turn(p, p.lean).slice(6)];
    if (Math.abs(p.lean) > .1 && Math.sign(right[2]) === Math.sign(p.lean) || !(up[2] > 0)) say('it leans the wrong way');
  }
  // What you take hold of comes along: from outside the side of the plane that's near you, and from the cab all that's in front of you.
  const d = 12, p = flight.at(d), seen = ({eye, side, up}, at) => [side, up].map(v => dot(v, at.map((w, k) => w - eye[k]))), look = to => chase(flight, d, to, true, free, () => -99);
  step(true);
  const {eye} = look(ahead), near = eye.map((v, k) => [p.x, p.y, p.z][k] + (v - [p.x, p.y, p.z][k]) * .2), [x, y] = seen(look(ahead), near);
  if (!(seen(look(dragged(ahead, .1, 0)), near)[0] > x) || !(seen(look(dragged(ahead, -.1, 0)), near)[0] < x)) say('from outside it turns against the drag');
  if (!(seen(look(dragged(ahead, 0, .1)), near)[1] < y) || !(seen(look(dragged(ahead, 0, -.1)), near)[1] > y)) say('from outside it tips against the drag');
  step(false);
  if (outside() || !(dragged(ahead, .1, 0).yaw < 0) || !(dragged(ahead, 0, .1).nod > 0)) say('from the cab the view turns against the drag');
} catch (e) { say(e.stack); }
"""

# Something as big as a dome over every city, which the page is only given here.
DOMES = """
import {biome} from '/biomes.js';
const own = biome(BIOME).map, was = own.tall;
own.tall = (land, cities, dc) => [...was?.(land, cities, dc) ?? [], ...cities.map(c => ({x: c.x, y: c.y, r: c.ext + 3, tall: 9, dome: true, order: c.x + c.y + 99}))];
try {
  for (const n of [2, 7]) {
    const {map: {all, land}, flight} = flown(n), over = new Set();
    for (let d = 0; d < flight.long; d += .4) {
      const p = flight.at(d);
      for (const c of all) {
        const far = Math.hypot(p.x - c.x, p.y - c.y) / (c.ext + 3), glass = land.high(c.x, c.y) / 16 + 9 * Math.sqrt(Math.max(0, 1 - far * far));
        if (far >= 1) continue;
        over.add(c.key);
        if (p.z < glass + .2) { say(`${n} cities: it flies through a dome, ${(glass - p.z).toFixed(1)} tiles deep`); break; }
      }
      if (Math.abs(p.climb) > .17) say(`${n} cities: it climbs by ${p.climb} over a dome`);
    }
    if (over.size !== all.length) say(`${n} cities: it only flies over ${over.size} of the domes`);
  }
} catch (e) { say(e.stack); }
"""

LOOKS = """
import {FLOATS} from '/cabland.js';
import {frames, model, propellers} from '/cockpit.js';
import {WING} from '/flight.js';
import {plane} from '/plane.js';
import {BIOMES} from '/biomes.js';
import {beat, colours, flat, planeOf, span} from '/planes.js';
const dots = ({img}) => img.getContext('2d').getImageData(0, 0, img.width, img.height).data, many = (img, [r, g, b]) => { const d = dots(img); let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] && Math.abs(d[k] / (d[k + 2] + 1) - r / (b + 1)) < .25 * r / (b + 1) && Math.abs(d[k + 1] / (d[k + 2] + 1) - g / (b + 1)) < .25 * g / (b + 1)) n++; return n; };
try {
  // One that somebody might add: in another colour, with floats, two propellers and a higher body.
  const first = planeOf('meadow'), PLANES = Object.fromEntries(BIOMES.map(([key]) => [key, planeOf(key)])), blue = [60, 120, 200], [body, ...rest] = first.parts, [turns] = first.propellers;
  PLANES.floats = {...first, ink: {red: blue}, parts: [{...body, tube: body.tube.map(([u, h, t, m]) => [u, h, t, m + 1])}, ...rest, {tube: [[-5, .3, .3, -4], [0, .9, .7, -4], [6, .2, .2, -3.6]], v: 2.7, both: true, ink: 'cream'}], propellers: [-4, 4].map(v => ({...turns, at: [3, v, 0], blades: 3}))};
  for (const [name, one] of Object.entries(PLANES)) {
    if (!/^[a-z -]+$/.test(one.called)) say(`${name}: ${one.called} is no name for a plane`);
    const spots = one.parts.flatMap(({tube, wing, fin, box, v = 0}) => tube ? tube.flatMap(([u, half, tall, w]) => [[u, Math.abs(v) + half, w + tall], [u, 0, w - tall]]) : wing ? wing.flatMap(([v, back, front, w]) => [[back, v, w], [front, v, w]]) : fin ? fin.flatMap(([w, back, front]) => [[back, v, w], [front, v, w]]) : box[0].flatMap(u => box[1].flatMap(v => box[2].map(w => [u, v, w]))));
    if (spots.some(([u, v, w]) => Math.abs(u) > 10 || Math.abs(v) > 9 || Math.abs(w) > 7)) say(`${name}: part of its plane is too far out to be drawn`);
    if (!flat(one).length || flat(one).some(r => !r.every(Number.isFinite))) say(`${name}: its plane throws no shadow`);
    const known = colours(one), inks = [...one.parts, ...(one.frames ?? []).flat(), ...one.propellers ?? []].flatMap(p => [p.ink, p.stripe ?? []].flat());
    for (const ink of inks) if (!known[ink]) say(`${name}: there's no colour ${ink}`);
    if (!one.parts[0].tube) say(`${name}: it doesn't begin with its body`);
    if (span(one) > WING * 16) say(`${name}: its wings are wider than what's kept clear for it`);
    for (const [mesh, what] of [[model(one, false), 'the plane'], [model(one, true), 'the cockpit'], ...propellers(one).map(p => [p, 'a propeller']), ...frames(one).map(p => [p, 'a flame'])]) if (!mesh.n || !mesh.v.subarray(0, mesh.n * FLOATS).every(Number.isFinite)) say(`${name}: ${what} has a corner nowhere`);
  }
  // One with a flame behind it: it's never the same twice in a row, and isn't in its shadow.
  PLANES.flame = {...first, frames: [2, 5, 3].map(far => [{tube: [[-9 - far, .1, .1, 0], [-9, 1, 1, 0]], ink: 'tail'}])};
  for (const [name, one] of Object.entries(PLANES)) {
    const {art, passing, shadow} = plane(one), shown = (one.frames ?? []).map((_, n) => [art(1, 0, 0, 1, n), passing(1, n)].map(p => dots(p).join()));
    for (const part of (one.frames ?? []).flat()) if ([part.tube, part.wing, part.fin].some(p => p?.some(r => r.some(v => Math.abs(v) > 16))) || part.box?.[0].some(u => Math.abs(u) > 16)) say(`${name}: what changes on its plane is too far out to be drawn`);
    if (shown.some((p, n) => p.some((v, k) => v === shown[(n + 1) % shown.length][k]))) say(`${name}: a flame looks the same twice in a row`);
    if (name === 'flame' && dots(shadow(1)).join() !== dots(plane(first).shadow(1)).join()) say('a flame throws a shadow');
    if (beat(one, 0) || (one.frames?.length ? beat(one, .1) !== 1 : beat(one, .1))) say(`${name}: the wrong frame is shown`);
  }
  if (planeOf('nowhere') !== first) say('land that nobody knows has the wrong plane');
  const [red, own] = [first, PLANES.floats].map(plane);
  for (const [name, show] of [['the map', p => p.art(1, 0, 0)], ['a city', p => p.passing(1)]]) {
    if (!(many(show(red), [200, 66, 54]) > 60) || many(show(red), blue) > 9) say(`on ${name} the first plane isn't red`);
    if (!(many(show(own), blue) > 60) || many(show(own), [200, 66, 54]) > many(show(red), [200, 66, 54]) / 2) say(`on ${name} a biome's own plane doesn't have its own colour`);  // the light on its left is red too
  }
} catch (e) { say(e.stack); }
"""

INSIDE = """
import {biome} from '/biomes.js';
import {build as inside} from '/city.js';
const canvas = document.createElement('canvas'), blocks = [0, 1, 2].map(k => ({group: `chat${k}`, style: 'brick', i: k % 2, j: k >> 1, floors: ['on', 'calm']}));
try {
  const s = inside(canvas, 2, [1, 1], blocks, [], {group: 'dc', busy: 0, failed: 0});
  let seen = 0, middle = 0, away = 0;
  for (let t = 0; t < 120; t += .5) {
    s.clock = t, s.tick(0);
    const one = s.moving.find(t => t.rim === 'train:plane');
    if (!one) { away++; continue; }
    const [left, top] = [(s.left + (one.x - one.y) * 16) * s.zoom, (s.top + (one.x + one.y) * 8 - one.z) * s.zoom];
    seen++, middle += Math.abs(left / s.zoom - s.w / 2) < s.w / 4 && Math.abs(top / s.zoom - s.h / 2) < s.h / 4;
    if (one.fade > .5 && s.train(left, top) !== 'plane') say("the plane over a city can't be pointed at");
    if (s.train(left + 300 * s.zoom, top) !== undefined) say('it can be pointed at from far off');
  }
  if (!(seen > 60 && middle > 20 && away > 5)) say(`in two minutes the plane shows ${seen} times, ${middle} of those in the middle, and is away ${away} times`);
  // Where the ground builds a dome over it all, it passes above that, and the city is drawn as ever.
  const own = biome(BIOME), was = own.city;
  own.city = {...was, ground: (s, plan) => { const under = was.ground(s, plan); s.lid = 900; return under; }};
  const under = inside(canvas, 2, [1, 1], blocks, [], {group: 'dc', busy: 0, failed: 0});
  own.city = was;
  let one;
  for (let t = 0; t < 60 && !one; t += .5) under.clock = t, under.tick(0), one = under.moving.find(t => t.rim === 'train:plane');
  if (!(one?.z > 900)) say(`the plane passes ${one?.z} high over a dome of 900`);
  under.draw();
} catch (e) { say(e.stack); }
"""

SHOWN = """
import {hide} from '/map.js';
const canvas = document.createElement('canvas'), list = repos(4, 'planes');
try {
  await painted(canvas, list, 'the map');
  const s = build(canvas, list, () => {}), looks = new Set();
  for (let k = 0; k < 80; k++) {
    s.clock = k * 3.1, s.tick(0);
    const all = s.moving.filter(t => t.plane), p = s.plane.at(s.plane.now()), [one] = all;
    if (all.length !== 1 || Math.hypot(one.x - p.x, one.y - p.y) > .001) { say("the plane isn't where it should be"); break; }
    looks.add(one.img);
    if (s.train((s.left + (one.x - one.y) * 16) * s.zoom, (s.top + (one.x + one.y) * 8 - one.z) * s.zoom) !== 'plane') say("the plane can't be pointed at");
  }
  if (looks.size < 12) say(`it only has ${looks.size} pictures`);
  // It turns smoothly: as it does, nearly every picture is another one.
  let turning = 0, fresh = 0, was = null;
  for (let k = 0; k < 900; k++) {
    s.clock += 1 / 15, s.tick(0);
    const {img, way} = s.moving.find(t => t.plane);
    if (was && Math.abs(Math.sin(way - was.way)) * 15 > .2) turning++, fresh += img !== was.img;
    was = {img, way};
  }
  if (!(turning > 30 && fresh > turning * .8)) say(`in ${turning} moments that it turns, it only looks different in ${fresh}`);
  hide(true), s.tick(0);
  if (s.moving.some(t => t.plane)) say('the plane is carved while nobody sees the map');
  hide(false);
} catch (e) { say(e.stack); }
"""


DRIFTS = {"atlantis": [3, 5]}  # the `what` of plants that swim by, fish and jellyfish: it's no fault to touch those

BEAMS = {"upwell"}  # whose `glass` is only shafts of light

# What flies goes through nothing that the ride shows, in any biome: every face of it is laid out in small squares by how high it reaches, and the whole way round is held against those.
NOTHING = """
import {biome} from '/biomes.js';
import {FLOATS, KIND, build as ride, houses} from '/cabland.js';
import {WING} from '/flight.js';
const C = .2, DEEP = .19, DRIFTS = [], BEAMS = false, canvas = document.createElement('canvas'), key = (i, j) => i * 1e4 + j;  // DEEP is how far it reaches under its middle
for (const n of [2, 6, 11]) try {
  const list = repos(n, 'fly');
  localStorage.removeItem(KEPT);
  await painted(canvas, list, `the map of ${n}`);
  const s = build(canvas, list, () => {}), {land, all} = s.site, made = ride(s.site, new Map(all.map(c => [c.key, c.key])), s.things, s.trains.up), tops = new Map();
  const lay = (x, y, z, what) => { const q = key(Math.floor(x / C), Math.floor(y / C)); if (!(tops.get(q)?.[0] >= z)) tops.set(q, [z, what]); };
  for (const [what, mesh] of Object.entries({land: made.mesh, small: made.small, detailed: made.detailed.mesh, glass: BEAMS ? null : made.glass, ...Object.fromEntries(s.things.filter(t => t.name).map((t, k) => [`${t.name} ${k}`, houses(s, [t])]))})) for (let f = 0; f < (mesh?.n ?? 0); f += 4) {
    const v = [0, 1, 2, 3].map(k => mesh.v.subarray((f + k) * FLOATS, (f + k + 1) * FLOATS)), kind = v[0][11], is = `${what} of kind ${kind}`;
    if (kind === KIND.POOL || kind === KIND.PLANT && DRIFTS.includes(v[0][9])) continue;
    if (v.some(c => c[3])) {  // a picture that faces you: there's something in the middle of it, but not in its corners
      const wide = Math.max(...v.map(c => c[3])) * .5, high = Math.max(...v.map(c => c[4])) * .85;
      for (let a = -wide; a <= wide; a += C) for (let b = -wide; b <= wide; b += C) if (Math.hypot(a, b) <= wide) lay(v[0][0] + a, v[0][1] + b, v[0][2] + high, is);
      continue;
    }
    const [a, b, c, d] = v, far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), N = Math.ceil(Math.max(far(a, b), far(d, c)) / C) + 1, M = Math.ceil(Math.max(far(a, d), far(b, c)) / C) + 1;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const u = i / N, w = j / M, [x, y, z] = [0, 1, 2].map(k => (a[k] * (1 - u) + b[k] * u) * (1 - w) + (d[k] * (1 - u) + c[k] * u) * w); lay(x, y, z, is); }
  }
  const from = s.plane.at(0), out = Math.ceil(WING / C), hit = new Map();
  let d = 0;
  for (; d < 3000; d += .2) {
    const p = s.plane.at(d);
    if (d > 5 && Math.hypot(p.x - from.x, p.y - from.y) < .15) break;
    for (let i = -out; i <= out; i++) for (let j = -out; j <= out; j++) {
      const had = Math.hypot(i, j) * C <= WING && tops.get(key(Math.floor(p.x / C) + i, Math.floor(p.y / C) + j));
      if (had && had[0] > p.z - DEEP + .03) {
        const what = [...s.things.filter(t => t.name).map(t => ({x: t.x + 1.5, y: t.y + 1.5, name: t.name})), ...land.wild ?? [], ...all].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0], deep = had[0] - p.z + DEEP, is = `${had[1]} near ${what?.name ?? what?.kind ?? what?.key}`;
        if (!(hit.get(is)?.[0] >= deep)) hit.set(is, [deep, `${p.x.toFixed(1)}, ${p.y.toFixed(1)}`]);
      }
    }
  }
  if (d < 20 || d >= 3000) say(`with ${n} cities its way is ${d} long`);
  if (tops.size < 1000) say(`with ${n} cities there's hardly anything to fly through`);
  for (const [is, [deep, at]] of hit) say(`with ${n} cities it flies ${deep.toFixed(2)} tiles deep through ${is} at ${at}`);
} catch (e) { say(`with ${n} cities: ${e.stack ?? e}`); }
"""


# The ride itself opens, from the plane and from a train, and shows more than one colour: whatever breaks as it's set up is only logged by the page, which then says that there's no WebGL.
RIDDEN = """
import * as cab from '/cab.js';
const words = [];
console.error = (...all) => words.push(all.map(e => e?.stack ?? e).join(' '));
document.body.innerHTML = new DOMParser().parseFromString(await (await fetch('/index.html')).text(), 'text/html').body.innerHTML;
const box = document.getElementById('cab'), canvas = document.createElement('canvas'), list = repos(5, 'ride');
document.body.append(box), box.style.cssText = 'position:absolute;left:0;top:0;width:480px;height:300px';
try {
  localStorage.removeItem(KEPT);
  await painted(canvas, list, 'the map');
  const s = build(canvas, list, () => {}), small = Object.assign(document.createElement('canvas'), {width: 96, height: 60}), c = small.getContext('2d', {willReadFrequently: true});
  let queue = [], now = performance.now();
  performance.now = () => now, window.requestAnimationFrame = f => queue.push(f), window.cancelAnimationFrame = () => { queue = []; };
  const pass = () => { now += 100; const all = queue; queue = []; for (const f of all) f(now); };
  for (const which of ['plane', 0]) {
    if (!cab.board(which, () => s, new Map(list.map(c => [c.key, c.key.slice(5)])))) { say(`the ride from ${which || 'a train'} doesn't open`); continue; }
    for (let k = 0; k < 4; k++) pass();
    c.drawImage(box.querySelector('canvas'), 0, 0, 96, 60);
    const seen = new Set(new Uint32Array(c.getImageData(0, 0, 96, 60).data.buffer)).size;
    if (seen < 40) say(`the ride from ${which || 'a train'} shows ${seen} colours`);
    cab.leave();
  }
} catch (e) { say(`${e.stack ?? e}`); }
for (const w of words) say(w);
"""


@unittest.skipUnless(CHROME, "needs Chrome or Chromium")
class PlaneTest(unittest.TestCase):
    biome = "meadow"

    def on(self, script, *more):
        """Runs it on this land. The tests below are for all of them."""
        result(self, (START + script + END).replace("BIOME = 'meadow'", f"BIOME = '{self.biome}'", 1), *more)

    def test_its_way_through_the_cities(self):
        self.on(FLOWN + WAY)

    def test_the_views_from_it(self):
        self.on(FLOWN + EYES)

    def test_what_it_looks_like(self):
        self.on(LOOKS)

    def test_it_passes_over_the_inside_of_a_city(self):
        self.on(INSIDE)

    def test_it_flies_over_domes(self):
        self.on(FLOWN + DOMES)

    def test_it_flies_through_nothing(self):
        self.on(NOTHING.replace("DRIFTS = []", f"DRIFTS = {DRIFTS.get(self.biome, [])}").replace("BEAMS = false", f"BEAMS = {str(self.biome in BEAMS).lower()}"))

    def test_the_ride_opens(self):
        self.on(RIDDEN, "--use-angle=swiftshader", "--enable-unsafe-swiftshader")

    def test_it_is_on_the_map(self):
        self.on(SHOWN)


# The same over every other biome, each with a class of its own, so that they can be run by name.
for key in sorted(os.listdir(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web/biomes"))):
    if key != "meadow":
        globals()[f"{key.capitalize()}Test"] = type(f"{key.capitalize()}Test", (PlaneTest,), {"biome": key, "__module__": __name__})


if __name__ == "__main__":
    unittest.main()
