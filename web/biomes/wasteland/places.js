// The five kinds of place in the wasteland. Each has one entry in `kinds` below: how large it is for its chats, and what draws it on the map.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {rng} from '../../ground.js';
import * as burrow from './burrow.js';
import {red} from './dust.js';
import {ground} from './yard.js';

const {PI, abs, cos, floor, hypot, max, min, round, sin} = Math;
export const GATE = PI / 3;  // where a round place has its way in, seen from its middle
export const HALF = [92, 122, 156, 190];  // half a side of the ball field, as the ride has it
const step = (sizes, k) => max(0, sizes.filter(n => k >= n).length - 1);

// The map's places are drawn pictures, from pixel/wastemap.py: hills with a vault, walled yards, the crater and the ball park, all without houses. What's put into one goes by dots on the
// page from its middle, `u` to the right and `v` down. What's further down is in front, by `ahead` more if that's not enough.
const placer = ({stand, ground}, c) => (name, u, v, ahead = 0, more) => { const x = c.x + (u / 16 + v / 8) / 2, y = c.y + (v / 8 - u / 16) / 2; stand(`ws-m-${name}`, x, y, ground, {order: x + y + ahead, ...more}); };
const none = {streets: [[], [], []], lots: []}, spot = (c, u, v, ground) => [c.x + (u / 16 + v / 8) / 2, c.y + (v / 8 - u / 16) / 2, ground];
const wide = name => WHERE[`ws-m-${name}`][2], high = name => WHERE[`ws-m-${name}`][5], reach = w => w / 2 / 22.6;
// A shack for every chat, the same one for the same chat, never two alike side by side. What there are more of than spots stands a little beside the others.
const SHACKS = 12;
function shacks(put, c, spots, looks) {
  const from = floor(dice(`${c.key} shacks`) * SHACKS);
  looks.forEach((look, i) => { const [u, v] = spots[i % spots.length], off = floor(i / spots.length); put(`shack${(from + i * 5) % SHACKS}-${look}`, u + off * 13, v + off * 9, off * .01); });
}
// `n` of these spots, spread evenly over them.
const some = (all, n) => n >= all.length ? all : Array.from({length: n}, (_, i) => all[floor((i + .5) * all.length / n)]);
// Spots on part of an ellipse twice as wide as high, `by` dots apart, from one angle to another in degrees: 270 is at the back.
const arc = (r, a, b, by, v = 0) => { const n = max(1, round(r * (b - a) * PI / 180 * .8 / by)); return Array.from({length: n}, (_, i) => { const t = (a + (b - a) * (i + .5) / n) * PI / 180; return [cos(t) * r, sin(t) * r / 2 + v]; }); };

// ---------- a vault: a hill of boulders, and one door ----------

const MOUNT = [1, 3, 6, 10, 16];
const best = looks => ['red', 'on', 'calm'].find(l => looks.includes(l)) ?? 'off', hill = size => `hill${size}-off`;
const ramp = size => size ? [-wide(hill(size)) * .33, high(hill(size)) * .4] : [-wide(hill(0)) * .2, high(hill(0)) * .5];  // where one comes out of it
const shelter = {
  often: 5,
  towns: {hut: false, grown: k => step(MOUNT, k), plan: (key, r, most, size) => ({...none, ext: reach(wide(hill(size))) + .4, up: high(hill(size)) + 10})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), [u, v] = ramp(c.size);
    put(`hill${c.size}-${best(looks)}`, 0, 0);
    return {top: high(hill(c.size)) + 6, hut: spot(c, u, v + 20, tools.ground)};
  }},
};

// ---------- the towns ----------

// Whoever has the most chats gets these two. Down in a crater, on steps round a bomb that never went off and the pool it lies in.
const CRATER = [1, 7, 15], crater = {
  often: 900, once: true, least: 6,
  towns: {hut: false, grown: k => step(CRATER, k), plan: (key, r, most, size) => ({...none, ext: reach(wide(`bowl${size}`)) + .3, up: high(`bowl${size}`) + 14})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), w = wide(`bowl${c.size}`), by = 50, upper = arc(w * .4, 172, 368, by, 6), lower = arc(w * .275, 180, 360, by, w * .05), n = looks.length, up = min(upper.length, round(n * .66) || 1);
    put(`bowl${c.size}`, 0, 0, -w / 32), shacks(put, c, [...some(upper, up), ...some(lower, max(1, n - up))], looks);
    return {top: high(`bowl${c.size}`) + 10, hut: spot(c, -w * .3, w * .3, tools.ground)};
  }},
};
// In an old ball park, in rows on the field with a fire in the middle.
const FIELD = [1, 9, 16, 25], fair = {
  often: 900, once: true, least: 6,
  towns: {hut: false, grown: k => step(FIELD, k), plan: (key, r, most, size) => ({...none, ext: reach(wide(`park${size}`)) + .3, up: high(`park${size}`)})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), w = wide(`park${c.size}`), side = c.size + 3, half = w * .118, r = rng(`${c.key} rows`), all = [];
    for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) {
      const p = (i + .5) / side * 2 - 1, q = (j + .5) / side * 2 - 1;
      if (hypot(p, q) > .3) all.push([(p - q) * half * 1.12 + r() * 8 - 4, (p + q) * half * .56 + r() * 6 - 1]);
    }
    all.sort((a, b) => a[1] - b[1]);  // along the seats at the back first
    put(`park${c.size}`, 0, 0, -w / 32), put('camp', 0, 4), shacks(put, c, all, looks);
    return {top: high(`park${c.size}`) - 16, hut: spot(c, -w * .24, w * .2, tools.ground)};
  }},
};

// ---------- the small ones ----------

const YARD = [1, 4, 9, 16];
// Within a wall of scrap, round the old red filling station, a tower of junk or a water tank.
const heart = c => red(c.key) ? 'station' : dice(`${c.key} heart`) < .5 ? 'mast' : 'tank', yard = (key, size) => min(3, red(key) ? size + 1 : size);
const settlement = {
  often: 4,
  towns: {hut: false, grown: k => step(YARD, k), plan: (key, r, most, size) => ({...none, ext: reach(wide(`yard${yard(key, size)}`)) + .3, up: high(`yard${yard(key, size)}`) + 60})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), n = yard(c.key, c.size), w = wide(`yard${n}`), what = heart(c), tall = high(what), broad = wide(what) / 2 + 20, u0 = what === 'station' ? w * .06 : 0, v0 = what === 'station' ? -w * .03 : w * .01;
    const clear = ([u, v]) => abs(u - u0) > broad || v < v0 - tall - 6 || v > v0 + 26;  // neither behind it nor in it
    const all = [...arc(w * .35, 185, 355, 52), ...arc(w * .35, 20, 60, 52), ...arc(w * .2, 0, 360, 52)].filter(clear);
    put(`yard${n}`, 0, 0, -w / 32), put(what, u0, v0), shacks(put, c, some(all, looks.length), looks);
    return {top: max(high(`yard${n}`), tall - v0) + 8, hut: spot(c, -w * .3, w * .3, tools.ground)};
  }},
};
// No plan at all: shacks in two rows and a fire, under a broken motorway or by a plane that came down.
const long = n => 60 + n * 30, shanty = {
  often: 4, most: 12,
  towns: {hut: false, grown: k => step([1, 4, 7, 10, 13, 17, 21], k), plan: (key, r, most, size) => ({...none, ext: 7.4 + size * 1.5, up: 130})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), n = looks.length, w = long(n), r = rng(`${c.key} huts`), over = dice(`${c.key} bridge`) < .55;
    put(over ? 'deck0' : 'plane', over ? 10 : 20, over ? -26 : -38, -.6);
    shacks(put, c, looks.map((_, i) => [-w / 2 + (i + .5) * w / n + r() * 8 - 4, (i % 2 ? 4 : 34) + r() * 8]), looks);
    put('camp', w * .1 + 18, 58), put('tyres', -w / 2 - 26, 42), put('car0', w / 2 + 30, 30);
    return {top: over ? 150 : 128, hut: spot(c, -20, 74, tools.ground)};
  }},
};

// Close by, a shelter is its mountain cut open, and the others are a yard each.
shelter.city = {plots: burrow.plots, building: burrow.room, link: burrow.join, ground: burrow.ground};
for (const [name, kind] of Object.entries({crater, fair, settlement, shanty})) kind.city = {ground: ground(name)};
export const kinds = {shelter, crater, fair, settlement, shanty};
// Where the track from the road comes up to a place, as a tile from its middle.
export const way = ({kind, key, size = 0}) => {
  const from = (u, v) => [(u / 16 + v / 8) / 2, (v / 8 - u / 16) / 2];
  if (kind === 'shelter') { const [u, v] = ramp(size); return from(u - 6, v + 8); }
  if (kind === 'shanty' || !kind) return from(0, 78);
  const w = wide(kind === 'crater' ? `bowl${size}` : kind === 'fair' ? `park${size}` : `yard${yard(key, size)}`);
  return kind === 'fair' ? from(-w * .235, w * .19) : from(-w * .27, w * .24);
};
