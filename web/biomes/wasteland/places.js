// The five kinds of place in the wasteland. Each has one entry in `kinds` below: how large it is for its chats, and what draws it on the map. A place is drawn round its middle in
// sixteenths of a tile, x down to the right and y down to the left, as its sprites are in pixel/wasteland.py.
import {dice} from '../../dice.js';
import {rng} from '../../ground.js';
import * as burrow from './burrow.js';
import {ground} from './yard.js';

const {PI, cos, floor, max, min, round, sin} = Math, TAU = 2 * PI;
export const GATE = PI / 3;  // where a round place has its way in, seen from its middle
const spin = a => ((a % TAU) + TAU) % TAU, step = (sizes, k) => max(0, sizes.filter(n => k >= n).length - 1);

// `n` spots on part of a ring `r` out, from one angle to another in degrees.
const ringed = (n, r, a, b, z = 0) => Array.from({length: n}, (_, i) => { const t = (a + (b - a) * (i + .5) / n) * PI / 180; return [cos(t) * r, sin(t) * r, z]; });
// Puts things down round the middle of a city. What's further down the page is in front, by `ahead` more if that's not enough.
const placer = ({stand, ground}, c) => (name, x, y, z = 0, ahead = 0, more) => stand(name, c.x + x / 16, c.y + y / 16, ground + z, {order: c.x + c.y + (x + y) / 16 + ahead, ...more});
const at = (c, x, y, ground) => [c.x + x / 16, c.y + y / 16, ground];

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

// ---------- a shelter in its mountain ----------

const MOUNT = [1, 5, 9, 14, 20], WIDE = [4, 5, 5, 6, 7].map(c => c * 38), HIGH = [186, 232, 262, 316, 384];
// Whatever needs somebody comes first, then whoever is at work.
const whole = looks => ['red', 'on', 'calm'].find(l => looks.includes(l)) ?? 'off';
const shelter = {
  often: 5,
  towns: {hut: false, grown: k => step(MOUNT, k), plan: (key, r, most, size) => ({streets: [[], [], []], lots: [], ext: 5.6 + WIDE[size] / 26, up: HIGH[size] - 30})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), w = WIDE[c.size], x = -w * .3, y = w * .24;
    put(`ws-mount${c.size}`, x, y, 0, -1.2), put(`ws-shutter-${whole(looks)}`, x - 16, y, 0, .4);
    return {top: HIGH[c.size] - (x + y) / 2, hut: at(c, x - 16, y + 58, tools.ground)};
  }},
};

// ---------- the towns ----------

// Down in a crater, on steps round what fell from the sky and the pool under it.
const CRATER = [1, 7, 15], BOWL = [106, 156, 206], STEPS = [[6], [5, 9], [5, 8, 12]];
export const terraces = (n, size) => {
  const fits = STEPS[size], all = fits.reduce((a, b) => a + b), out = [];
  let left = n;
  fits.forEach((k, i) => {
    const back = size - i, have = back ? min(left, round(n * k / all)) : left;
    left -= have, out.push(...ringed(have, BOWL[size] - 50 * back - 27, ...i || !size ? [128, 348] : [150, 300], -16 - 18 * back));
  });
  return out;
};
const crater = {
  often: 3, once: true, least: 6,
  towns: {hut: false, grown: k => step(CRATER, k), plan: (key, r, most, size) => ({streets: [[], [], []], lots: [], ext: BOWL[size] / 16 + 1.4, up: BOWL[size] * .72 + 20})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), r = BOWL[c.size], deep = -34 - 18 * c.size;
    put(`ws-bowl${c.size + 1}`, 0, 0, 0, -r / 16 * 1.45);
    ring(put, (a, k) => `ws-scrap${+(cos(a - PI / 4) > .1)}-${k}`, r + 8, 22.6, 30);
    put('ws-satellite', 0, -6, deep), houses(put, c, terraces(looks.length, c.size), looks), put('ws-gate', cos(GATE) * (r + 8), sin(GATE) * (r + 8), 0, .2);
    return {top: r * .72 + 34, hut: at(c, cos(GATE) * (r + 40), sin(GATE) * (r + 40), tools.ground)};
  }},
};

// In what's left of a fairground, round its big wheel.
const FAIR = [1, 8, 16], LAWN = [118, 156, 196];
const fair = {
  often: 3, once: true, least: 6,
  towns: {hut: false, grown: k => step(FAIR, k), plan: (key, r, most, size) => ({streets: [[], [], []], lots: [], ext: LAWN[size] / 16 + 1, up: LAWN[size] * .72 + 60})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), n = looks.length, r = LAWN[c.size], few = c.size ? floor(n / 3) : 0;
    ring(put, 'ws-fence', r, 16, 27);
    houses(put, c, [...c.size ? ringed(n - few, r - 26, 108, 344) : ringed(n, r - 26, 116, 340), ...ringed(few, r - 78, 135, 318)], looks);
    put('ws-wheel0', 10, 6, 0, 0, {turns: true}), put('ws-tent', r * .52, r * .1);
    [[-.12, .56], [.2, .6], [.62, -.32]].forEach(([x, y], i) => put(`ws-stall${i}`, x * r, y * r));
    put('ws-arch', cos(GATE) * r, sin(GATE) * r, 0, .2);
    return {top: max(r * .72 + 40, 150), hut: at(c, cos(GATE) * (r + 30), sin(GATE) * (r + 30), tools.ground)};
  }},
};

// ---------- the small ones ----------

const YARD = [1, 4, 9, 16], ROOM = [78, 112, 150, 186];
// Tidy: a fence, vegetables, a tower to look out from, and in the middle a wind pump or an old filling station.
const settlement = {
  often: 4,
  towns: {hut: false, grown: k => step(YARD, k), plan: (key, r, most, size) => ({streets: [[], [], []], lots: [], ext: ROOM[size] / 16 + .9, up: ROOM[size] * .72 + 24})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), n = looks.length, r = ROOM[c.size], few = c.size > 1 ? floor(n / 3) : 0, pumps = dice(`${c.key} pumps`) < .4 && c.size < 3;
    ring(put, 'ws-fence', r, 16, 20);
    houses(put, c, [...c.size ? ringed(n - few, r - 26, 130, 325) : ringed(n, r - 28, 160, 290), ...ringed(few, r - 78, 150, 300)], looks, 2);
    put('ws-tower', cos(-.31) * (r - 6), sin(-.31) * (r - 6)), put('ws-crops', -r * .16, r * .4);
    if (c.size > 1) put('ws-crops', r * .2, r * .52);
    put(...pumps ? ['ws-station0', r * .22, -r * .1] : ['ws-pump0', r * .4, -r * .04]);
    if (c.size === 3) put('ws-tank', -r * .1, -r * .1);
    return {top: r * .72 + 46, hut: at(c, cos(GATE) * (r + 24), sin(GATE) * (r + 24), tools.ground)};
  }},
};
// No plan at all: huts that lean on one another in two rows, planks, washing and fires in drums, under a broken motorway or by a plane that came down.
const long = n => 60 + n * 19;
const shanty = {
  often: 4, most: 12,
  towns: {hut: false, grown: k => step([1, 4, 7, 10, 13, 17, 21], k), plan: (key, r, most, size) => ({streets: [[], [], []], lots: [], ext: 8 + size * 1.5, up: 120})},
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

// Close by, a shelter is its mountain cut open, and the others are a yard each.
shelter.city = {plots: burrow.plots, building: burrow.room, link: burrow.join, ground: burrow.ground};
for (const [name, kind] of Object.entries({crater, fair, settlement, shanty})) kind.city = {ground: ground(name)};
export const kinds = {shelter, crater, fair, settlement, shanty};
// Where the track from the road comes up to a place, as a tile from its middle.
export const way = ({kind, size = 0}) => {
  if (kind === 'shelter') { const w = WIDE[size]; return [(-w * .3 - 16) / 16, (w * .24 + 66) / 16]; }
  if (kind === 'shanty' || !kind) return [0, 4.3];
  const r = {crater: BOWL, fair: LAWN, settlement: ROOM}[kind][size] + 14;
  return [cos(GATE) * r / 16, sin(GATE) * r / 16];
};
