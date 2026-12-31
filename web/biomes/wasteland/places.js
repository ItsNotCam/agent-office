// The five kinds of place in the wasteland. Each has one entry in `kinds` below: how large it is for its chats, and what draws it on the map. A place is drawn round its middle in
// sixteenths of a tile, x down to the right and y down to the left, as its sprites are in pixel/wasteland.py.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {rng} from '../../ground.js';
import * as burrow from './burrow.js';
import {cog, red} from './dust.js';
import {ground} from './yard.js';

const {PI, abs, cos, floor, hypot, max, min, round, sin} = Math, TAU = 2 * PI;
export const GATE = PI / 3;  // where a round place has its way in, seen from its middle
const spin = a => ((a % TAU) + TAU) % TAU, step = (sizes, k) => max(0, sizes.filter(n => k >= n).length - 1);

// `n` spots on part of a ring `r` out, from one angle to another in degrees.
const ringed = (n, r, a, b, z = 0) => Array.from({length: n}, (_, i) => { const t = (a + (b - a) * (i + .5) / n) * PI / 180; return [cos(t) * r, sin(t) * r, z]; });
// Puts things down round the middle of a city. What's further down the page is in front, by `ahead` more if that's not enough.
const placer = ({stand, ground}, c) => (name, x, y, z = 0, ahead = 0, more) => stand(name, c.x + x / 16, c.y + y / 16, ground + z, {order: c.x + c.y + (x + y) / 16 + ahead, ...more});
const none = {streets: [[], [], []], lots: []}, at = (c, x, y, ground) => [c.x + x / 16, c.y + y / 16, ground];

// A ring of pieces that each look out from the middle, with a gap for the gate. `wide` is how long a piece is.
function ring(put, name, r, wide, gap) {
  const n = round(TAU * r / wide);
  for (let i = 0; i < n; i++) {
    const a = spin(GATE + i / n * TAU), off = min(i, n - i) / n * TAU * r;
    if (off < gap) continue;
    put(typeof name === 'function' ? name(a, floor(spin(a - PI / 4) / PI * 16 + .5) % 16) : `${name}-${floor(spin(a - PI / 4) / PI * 16 + .5) % 16}`, cos(a) * r, sin(a) * r);
  }
}
// A house of tin for every chat. Which colour it has and how high it is stay the same for the same chat.
const TALL = [0, 1, 2, 3, 4].map(p => [1, 2, 3].filter(t => t === 2 || (p + t) % 2));  // which heights each colour is drawn in, as in pixel/wasteland.py
function houses(put, c, spots, looks, tallest = 3) {
  spots.forEach(([x, y, z], i) => {
    const p = floor(dice(`${c.key} paint ${i}`) * 5), all = TALL[p].filter(t => t <= tallest), tall = all[floor(dice(`${c.key} tall ${i}`) * all.length)];
    put(`ws-house${p}${tall}-${looks[i]}`, x, y, z);
  });
}

// ---------- a vault: one mountain, one door ----------

const MOUNT = [1, 3, 5, 9, 14, 20], ACROSS = [4, 4, 5, 5, 6, 7].map(c => c * 44), HIGH = MOUNT.map((_, n) => WHERE[`ws-rock${n}`][5]);
const foot = size => { const w = ACROSS[size]; return {x: -w * .28, y: w * .2, door: -w * .28 - w / 2 + 81}; };  // the middle of its face, and where on it the door is
const shelter = {
  often: 5,
  towns: {hut: false, grown: k => step(MOUNT, k), plan: (key, r, most, size) => ({...none, ext: 5.2 + ACROSS[size] / 27, up: HIGH[size] - 30})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), {x, y, door} = foot(c.size);
    put(`ws-rock${c.size}`, x, y, 0, -1.2), put(cog(c.key, looks), door, y, 0, .4);
    return {top: HIGH[c.size] - (x + y) / 2, hut: at(c, door, y + 62, tools.ground)};
  }},
};

// ---------- the towns ----------

// Whoever has the most chats gets these two. Down in a crater, on steps round a bomb that never went off and the pool it lies in.
const CRATER = [1, 7, 15], BOWL = [106, 156, 206], STEPS = [[6], [5, 9], [5, 8, 12]];
const terraces = (n, size) => {
  const fits = STEPS[size], all = fits.reduce((a, b) => a + b), out = [];
  let left = n;
  fits.forEach((k, i) => {
    const back = size - i, have = back ? min(left, round(n * k / all)) : left;
    left -= have, out.push(...ringed(have, BOWL[size] - 50 * back - 27, ...i || !size ? [128, 348] : [150, 300], -16 - 18 * back));
  });
  return out;
};
const crater = {
  often: 900, once: true, least: 6,
  towns: {hut: false, grown: k => step(CRATER, k), plan: (key, r, most, size) => ({...none, ext: BOWL[size] / 16 + 1.4, up: BOWL[size] * .72 + 20})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), r = BOWL[c.size], deep = -34 - 18 * c.size;
    put(`ws-bowl${c.size + 1}`, 0, 0, 0, -r / 16 * 1.45), put('ws-pool', 0, 0, deep, -r / 16 * 1.4);
    ring(put, (a, k) => `ws-scrap${+(cos(a - PI / 4) > .1)}-${k}`, r + 8, 22.6, 30);
    put('ws-relic', 0, 0, deep), houses(put, c, terraces(looks.length, c.size), looks), put('ws-gate', cos(GATE) * (r + 8), sin(GATE) * (r + 8), 0, .2);
    return {top: r * .72 + 34, hut: at(c, cos(GATE) * (r + 40), sin(GATE) * (r + 40), tools.ground)};
  }},
};

// In an old ball field: seats on one side, a high green wall on the other, floodlights, and a boiler with stalls round it where the home plate was.
export const HALF = [92, 122, 156, 190];  // half a side of the ball field
const line = (a, b, n) => Array.from({length: n}, (_, i) => a + (b - a) * (n > 1 ? i / (n - 1) : 0)), every = (a, b, by) => { const out = []; for (let v = a; by > 0 ? v < b : v > b; v += by) out.push(v); return out; };
// Where the houses stand: along the green wall, then down the right side, then between those, but not round the boiler nor in the way in.
const seats = h => [
  ...line(-h + 32, h - 34, round(h / 30)).map(x => [x, -h + 40]), ...line(-h + 92, h - 34, round(h / 38)).map(y => [h - 34, y]),
  ...every(-h + 88, h - 20, 47).flatMap(y => every(h - 84, -h + 20, -49).map(x => [x, y])).filter(([x, y]) => hypot(x + h - 66, y - h + 66) > 70 && abs(x - h * .24 - 17) + max(h - 50 - y, 0) > 30),
];
const SEATS = HALF.map(seats), FIELD = [1, ...SEATS.slice(0, -1).map(s => s.length + 1)];
const fair = {
  often: 900, once: true, least: 6,
  towns: {hut: false, grown: k => step(FIELD, k), plan: (key, r, most, size) => ({...none, ext: (HALF[size] * 1.36 + 20) / 16, up: HALF[size] + 50})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), h = HALF[c.size], all = SEATS[c.size], [x, y] = [-h + 66, h - 66], gate = h * .24 + 17;
    // With more chats than the largest field has places, the rest stand a little beside the others.
    const spots = looks.map((_, i) => { const [a, b] = all[i % all.length], off = floor(i / all.length) * 17; return [a - off, b + off * .6, 1]; });
    put(`ws-ball${c.size}`, 0, 0, 0, -h / 8);
    for (let i = 0, n = c.size + 3; i < n; i++) { const v = -h + h * (2 * i + 1) / n; put(`ws-seats${c.size}-${i}`, -h, v), put(`ws-green${c.size}-${i}`, v, -h); }
    [[-h - 50, -h - 8, 'l'], [h + 8, -h - 8, 'l'], [-h - 50, h - 30, 'r'], [-h + 90, -h - 10, 'l']].forEach(([a, b, way]) => put(`ws-flood-${way}`, a, b));
    houses(put, c, spots, looks), put('ws-boiler', x, y, 1);
    [[34, -22], [-22, 36], [34, 30], [-28, -30], [66, 4]].forEach(([a, b], i) => put(`ws-stall${i % 3}`, x + a, y + b, 1));
    put(`ws-arches${c.size}`, 0, 0, 0, h / 8);
    return {top: h + 60, hut: at(c, gate, h + 40, tools.ground)};
  }},
};

// ---------- the small ones ----------

const YARD = [1, 4, 9, 16], ROOM = [78, 112, 150, 186];
// Tidy: a fence, vegetables, a tower to look out from, and in the middle a wind pump or the old red filling station with a rocket on its roof.
const RED = [112, 124, 150, 186], yard = (key, size) => (red(key) ? RED : ROOM)[size];
const settlement = {
  often: 4,
  towns: {hut: false, grown: k => step(YARD, k), plan: (key, r, most, size) => ({...none, ext: yard(key, size) / 16 + .9, up: yard(key, size) * .72 + 24})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), n = looks.length, r = yard(c.key, c.size), few = c.size > 1 ? floor(n / 3) : 0, hut = at(c, cos(GATE) * (r + 24), sin(GATE) * (r + 24), tools.ground);
    ring(put, 'ws-fence', r, 16, 20);
    if (red(c.key)) {
      houses(put, c, [...ringed(n - few, r - 26, 128, 300), ...ringed(few, r - 74, 150, 290)], looks, 2);
      put('ws-tower', cos(-.49) * (r - 4), sin(-.49) * (r - 4)), put('ws-crops', -r * .42, r * .42), put('ws-redstation', 14, 14);
      return {top: r * .72 + 60, hut};
    }
    houses(put, c, [...c.size ? ringed(n - few, r - 26, 130, 325) : ringed(n, r - 28, 160, 290), ...ringed(few, r - 78, 150, 300)], looks, 2);
    put('ws-tower', cos(-.31) * (r - 6), sin(-.31) * (r - 6)), put('ws-crops', -r * .16, r * .4), put('ws-pump0', r * .4, -r * .04);
    if (c.size > 1) put('ws-crops', r * .2, r * .52);
    if (c.size === 3) put('ws-tank', -r * .1, -r * .1);
    return {top: r * .72 + 46, hut};
  }},
};
// No plan at all: huts that lean on one another in two rows, planks, washing and fires in drums, under a broken motorway or by a plane that came down.
const long = n => 60 + n * 19;
const shanty = {
  often: 4, most: 12,
  towns: {hut: false, grown: k => step([1, 4, 7, 10, 13, 17, 21], k), plan: (key, r, most, size) => ({...none, ext: 8 + size * 1.5, up: 120})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), n = looks.length, wide = long(n), r = rng(`${c.key} huts`), over = dice(`${c.key} bridge`) < .55;
    if (over) put('ws-motorway', 0, -18, 0, -.3); else put('ws-airliner', 10, -66, 0, -1);
    looks.forEach((look, i) => put(`ws-hut${floor(r() * 5)}-${look}`, -wide / 2 + (i + .5) * wide / n + r() * 6 - 3, (i % 2 ? -14 : 20) + r() * 10 - 5));
    if (n > 2) put('ws-washing', wide * .1, 46);
    for (const x of [-.34, .3]) put('ws-drum0', wide * x, 58, 0, 0, {burns: true});
    put('ws-barrel0', wide * .42, 44);
    return {top: over ? 128 : 108, hut: at(c, 0, 80, tools.ground)};
  }},
};

// Close by, a shelter is its rooms and corridors seen from above, and the others are a yard each.
shelter.city = {center: 'wv-core', plots: burrow.plots, building: burrow.room, link: burrow.join, ground: burrow.ground};
for (const [name, kind] of Object.entries({crater, fair, settlement, shanty})) kind.city = {ground: ground(name)};
export const kinds = {shelter, crater, fair, settlement, shanty};
// Where the track from the road comes up to a place, as a tile from its middle.
export const way = ({kind, key, size = 0}) => {
  if (kind === 'shelter') { const {y, door} = foot(size); return [door / 16, (y + 66) / 16]; }
  if (kind === 'fair') return [(HALF[size] * .24 + 17) / 16, (HALF[size] + 26) / 16];
  if (kind === 'shanty' || !kind) return [0, 4.3];
  const r = (kind === 'crater' ? BOWL[size] : yard(key, size)) + 14;
  return [cos(GATE) * r / 16, sin(GATE) * r / 16];
};
