// The five kinds of place in the wasteland. Each has one entry in `kinds` below: how large it is for its chats, and what draws it on the map.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {rng} from '../../ground.js';
import * as burrow from './burrow.js';
import {bridge, heart, red} from './dust.js';
import {reach as takes} from './reach.js';
import {ground} from './yard.js';

const {PI, abs, ceil, cos, floor, hypot, max, min, round, sin} = Math;
export const GATE = PI / 3;  // where a round place has its way in, seen from its middle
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
const best = looks => ['red', 'on', 'calm'].find(l => looks.includes(l)) ?? 'off', hill = size => `mound${size}`;
const ramp = size => size ? [-wide(hill(size)) * .33, high(hill(size)) * .4] : [-wide(hill(0)) * .2, high(hill(0)) * .5];  // where one comes out of it
const shelter = {
  often: 5,
  towns: {hut: false, grown: k => step(MOUNT, k), plan: (key, r, most, size) => ({...none, ext: reach(wide(hill(size))) + .4, up: high(hill(size)) + 10})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), [u, v] = ramp(c.size);
    put(hill(c.size), 0, 0), put(`hill${c.size}-${best(looks)}`, 0, 0, .001);  // the boulders, and over them the door
    return {top: high(hill(c.size)) + 6, hut: spot(c, u, v + 20, tools.ground)};
  }},
};

// ---------- the towns ----------

// Whoever has the most chats gets these two. Down in a crater, on steps round a pool of sludge and the old radio dish that sank into it.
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
    const put = placer(tools, c), w = wide(`park${c.size}`), side = c.size + 3, half = w * .142, r = rng(`${c.key} rows`), all = [];
    for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) {
      const p = (i + .5) / side * 2 - 1, q = (j + .5) / side * 2 - 1;
      if (hypot(p, q) > .3) all.push([(p - q) * half * 1.12 + r() * 12 - 6, (p + q) * half * .56 + r() * 8 - 2]);
    }
    all.sort((a, b) => a[1] - b[1]);  // along the seats at the back first
    put(`park${c.size}`, 0, 0, -w / 32), put('camp', 0, 4), shacks(put, c, all, looks);
    all.slice(looks.length).forEach(([u, v], i) => { if (i % 2 === 0) put(`junk${(i / 2 * 5 + 1) % JUNK}`, u, v); });
    return {top: high(`park${c.size}`) - 16, hut: spot(c, -w * .24, w * .2, tools.ground)};
  }},
};

// ---------- the small ones ----------

const YARD = [1, 4, 9, 16, 26];
// Within a wall of scrap, round a tower of junk or a water tank. From nine chats on it's a town: crooked, and so full that its lanes are what's left over.
const walls = (key, size) => size > 1 ? `town${size - 2}` : `yard${size + red(key)}`;
// What stands so high in one that whoever flies has to stay clear of it, with its place on the page from the middle.
const peaks = c => { const w = wide(walls(c.key, c.size)); return [[heart(c.key, c.size > 1), 0, -w * .02], ...c.size > 2 ? [['tank', -w * .23, -w * .05]] : []]; };
const settlement = {
  often: 4,
  towns: {hut: false, grown: k => step(YARD, k), plan: (key, r, most, size) => ({...none, ext: reach(wide(walls(key, size))) + .3, up: high(walls(key, size)) + (size > 2 ? 20 : 60)})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), name = walls(c.key, c.size), w = wide(name), what = heart(c.key, c.size > 1), tall = high(what), [broad, hides] = {mast: [58, 104], tank: [50, 70]}[what], u0 = 0, v0 = -w * .02;
    const clear = ([u, v]) => abs(u - u0) > broad || v < v0 - hides || v > v0 + 26;  // neither behind it nor in it
    put(name, 0, 0, -w / 32), put(what, u0, v0);
    if (c.size < 2) shacks(put, c, some([...arc(w * .35, 185, 355, 52), ...arc(w * .35, 20, 60, 52), ...arc(w * .2, 0, 360, 52)].filter(clear), looks.length), looks);
    else crowd(put, c, w * .345, clear, [u0, v0], looks, c.size > 2 ? [['tank', -w * .23, -w * .05]] : []);
    return {top: max(high(name), tall - v0) + 8, hut: spot(c, -w * .3, w * .3, tools.ground)};
  }},
};
// Shacks close together round something, most of them near it, and stalls, washing and scrap wherever there's room between and round them. `reach` is how far to either side there's ground,
// and `also` what else stands there, as [name, u, v].
const JUNK = 12;
function crowd(put, c, reach, clear, [u0, v0], looks, also = []) {
  const r = rng(`${c.key} crowd`), all = [], [A, B] = [51, 27], near = ([u, v]) => hypot(u - u0, (v - v0) * 2);
  for (let j = -ceil(reach / 2 / B); j <= reach / 2 / B; j++) for (let i = -ceil(reach / A); i <= reach / A; i++) {
    const u = (i + (j % 2 ? .5 : 0)) * A + r() * 13 - 6.5, v = j * B + r() * 9 - 4.5;
    if (hypot(u, v * 2) < reach && clear([u, v]) && also.every(([, a, b]) => abs(u - a) > 50 || v < b - 90 || v > b + 22)) all.push([u, v]);
  }
  const by = new Map(all.map(p => [p, near(p) + r() * 150]));
  all.sort((a, b) => by.get(a) - by.get(b));
  for (const [name, u, v] of also) put(name, u, v);
  // Every fifth spot is kept for what isn't a shack, so that there's life between them too.
  const homes = [], rest = [];
  all.forEach((p, i) => (i % 5 === 3 || homes.length >= looks.length ? rest : homes).push(p));
  while (homes.length < looks.length && rest.length) homes.push(rest.shift());
  shacks(put, c, homes, looks);
  const from = floor(r() * JUNK);
  rest.forEach(([u, v], i) => { if (i < 5 || r() < .6) put(`junk${(from + i * 5) % JUNK}`, u, v); });
}
// No plan at all: shacks in two rows and a fire, under a broken motorway or by a plane that came down.
const ruin = c => bridge(c.key) ? ['deck0', 10, -26] : ['plane', 20, -38], long = n => 60 + n * 30, shanty = {
  often: 4, most: 12,
  towns: {hut: false, grown: k => step([1, 4, 7, 10, 13, 17, 21], k), plan: (key, r, most, size) => ({...none, ext: 7.4 + size * 1.5, up: 130})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), n = looks.length, w = long(n), r = rng(`${c.key} huts`), over = bridge(c.key);
    put(...ruin(c), -.6);
    shacks(put, c, looks.map((_, i) => [-w / 2 + (i + .5) * w / n + r() * 8 - 4, (i % 2 ? 4 : 34) + r() * 8]), looks);
    put('camp', w * .1 + 18, 58), put('tyres', -w / 2 - 26, 42), put('car0', w / 2 + 30, 30);
    return {top: over ? 150 : 128, hut: spot(c, -20, 74, tools.ground)};
  }},
};

// Close by, a shelter is its rooms and corridors seen from above, and the others are a yard each.
shelter.city = {center: 'wv-core', plots: burrow.plots, building: burrow.room, link: burrow.join, ground: burrow.ground};
for (const [name, kind] of Object.entries({crater, fair, settlement, shanty})) kind.city = {ground: ground(name)};
export const kinds = {shelter, crater, fair, settlement, shanty};
// How far a place reaches, for whoever flies over it, as shapes.js builds it. All of it is told in small squares, each as high as what's there, as the ship goes round large ones and would leave the place out.
export const over = c => {
  const name = {shelter: `mound${c.size}`, crater: `bowl${c.size}`, fair: `park${c.size}`, settlement: walls(c.key, c.size)}[c.kind], W = name ? wide(name) / 16 : 0, R = W * .345, out = [];
  // How high it is at x, y from its middle.
  const hill = (x, y) => {
    const e = hypot((x - y) * Math.SQRT1_2 / .34, (x + y) * Math.SQRT1_2 / .2) / W - .5, door = W * (c.size ? .085 : .1), [u, v] = [x + W * .055, y - W * (c.size ? .14 : .17)];
    return max(e < 1 ? W * .31 * (1.08 - .85 * max(0, e)) : 0, abs(u) < door * 3.9 && v > -door * 3.6 && v < door * 2.2 ? door * 3.4 + .5 : 0);
  };
  const tall = {shelter: hill, fair: () => 2.8, crater: () => 3.1, settlement: (x, y) => hypot(x, y) > R - 1.8 ? 4.3 : 3.1, shanty: () => 3.1}[c.kind], half = c.kind === 'shelter' ? W * .46 : max(c.ext * .8, R + .6), n = ceil(half / .6);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const [x, y] = [i, j].map(k => ((k + .5) / n * 2 - 1) * half), h = tall(x, y); if (h > 1.5) out.push({x: c.x + x, y: c.y + y, r: .65, tall: h}); }
  if (c.kind === 'fair') { const h = W * .245; for (const [u, v] of [[-h - 1.25, h - .5], [-h - 1.25, -h - 1.25], [h - .5, -h - 1.25]]) out.push({x: c.x + u, y: c.y + v, r: .9, tall: 6.4}); }
  return [...out, ...(c.kind === 'settlement' ? peaks(c) : c.kind === 'shanty' ? [ruin(c)] : []).flatMap(([name, u, v]) => takes(name, c.x + u / 32 + v / 16, c.y + v / 16 - u / 32))];
};
// Where the track from the road comes up to a place, as a tile from its middle.
export const way = ({kind, key, size = 0}) => {
  const from = (u, v) => [(u / 16 + v / 8) / 2, (v / 8 - u / 16) / 2];
  if (kind === 'shelter') { const [u, v] = ramp(size); return from(u - 6, v + 8); }
  if (kind === 'shanty' || !kind) return from(0, 78);
  const w = wide(kind === 'crater' ? `bowl${size}` : kind === 'fair' ? `park${size}` : walls(key, size));
  return kind === 'fair' ? from(-w * .235, w * .19) : from(-w * .27, w * .24);
};
