// The places settled with the user, in place of those of the same kind in places.js: one cog door in every mountain, a town round a bomb that never went off, one in an old ball field,
// and settlements round a red filling station. And what pulls the wagons: a cow with two heads. Their sprites are in pixel/wastesettled.py.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {CAR, facing} from '../../voxel.js';
import {KITS as OWN} from './caravan.js';
import {GATE, houses, kinds as own, placer, ring, ringed, step, terraces, way as usual, whole} from './places.js';

const {abs, floor, hypot, max, PI, round, cos, sin} = Math;
const at = (c, x, y, ground) => [c.x + x / 16, c.y + y / 16, ground], none = {streets: [[], [], []], lots: []};

// ---------- a vault: one mountain, one door ----------

const MOUNT = [1, 3, 5, 9, 14, 20], WIDE = [4, 4, 5, 5, 6, 7].map(c => c * 44), HIGH = MOUNT.map((_, n) => WHERE[`ws-rock${n}`][5]);
const foot = size => { const w = WIDE[size]; return {x: -w * .28, y: w * .2, door: -w * .28 - w / 2 + 81}; };  // the middle of its face, and where on it the door is
const shelter = {
  ...own.shelter,
  towns: {hut: false, grown: k => step(MOUNT, k), plan: (key, r, most, size) => ({...none, ext: 5.2 + WIDE[size] / 27, up: HIGH[size] - 30})},
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), {x, y, door} = foot(c.size);
    put(`ws-rock${c.size}`, x, y, 0, -1.2), put(`ws-cog${floor(dice(`${c.key} number`) * 3)}-${whole(looks)}`, door, y, 0, .4);
    return {top: HIGH[c.size] - (x + y) / 2, hut: at(c, door, y + 62, tools.ground)};
  }},
};

// ---------- the two large towns: whoever has the most chats gets them ----------

const BOWL = [106, 156, 206];
const crater = {
  ...own.crater, often: 900,
  map: {town(tools, c, {looks}) {
    const put = placer(tools, c), r = BOWL[c.size], deep = -34 - 18 * c.size;
    put(`ws-bowl${c.size + 1}`, 0, 0, 0, -r / 16 * 1.45), put('ws-pool', 0, 0, deep, -r / 16 * 1.4);
    ring(put, (a, k) => `ws-scrap${+(cos(a - PI / 4) > .1)}-${k}`, r + 8, 22.6, 30);
    put('ws-bomb', 0, 0, deep), houses(put, c, terraces(looks.length, c.size), looks), put('ws-gate', cos(GATE) * (r + 8), sin(GATE) * (r + 8), 0, .2);
    return {top: r * .72 + 34, hut: at(c, cos(GATE) * (r + 40), sin(GATE) * (r + 40), tools.ground)};
  }},
};

const HALF = [92, 122, 156, 190];  // half a side of the ball field
const line = (a, b, n) => Array.from({length: n}, (_, i) => a + (b - a) * (n > 1 ? i / (n - 1) : 0)), every = (a, b, by) => { const out = []; for (let v = a; by > 0 ? v < b : v > b; v += by) out.push(v); return out; };
// Where the houses stand: along the green wall, then down the right side, then between those, but not round the boiler nor in the way in.
const seats = h => [
  ...line(-h + 32, h - 34, round(h / 30)).map(x => [x, -h + 40]), ...line(-h + 92, h - 34, round(h / 38)).map(y => [h - 34, y]),
  ...every(-h + 88, h - 20, 47).flatMap(y => every(h - 84, -h + 20, -49).map(x => [x, y])).filter(([x, y]) => hypot(x + h - 66, y - h + 66) > 70 && abs(x - h * .24 - 17) + max(h - 50 - y, 0) > 30),
];
const SEATS = HALF.map(seats), FIELD = [1, ...SEATS.slice(0, -1).map(s => s.length + 1)];
const fair = {
  ...own.fair, often: 900,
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

// ---------- a settlement round the red filling station ----------

const red = c => dice(`${c.key} pumps`) < .45, YARD = [112, 124, 150, 186];
const settlement = {
  ...own.settlement,
  towns: {...own.settlement.towns, plan: (key, r, most, size) => red({key}) ? {...none, ext: YARD[size] / 16 + .9, up: YARD[size] * .72 + 24} : own.settlement.towns.plan(key, r, most, size)},
  map: {town(tools, c, now) {
    if (!red(c)) return own.settlement.map.town(tools, c, now, false);
    const put = placer(tools, c), {looks} = now, n = looks.length, r = YARD[c.size], few = c.size > 1 ? floor(n / 3) : 0;
    ring(put, 'ws-fence', r, 16, 20), houses(put, c, [...ringed(n - few, r - 26, 128, 300), ...ringed(few, r - 74, 150, 290)], looks, 2);
    put('ws-tower', cos(-.49) * (r - 4), sin(-.49) * (r - 4)), put('ws-crops', -r * .42, r * .42), put('ws-redstation', 14, 14);
    return {top: r * .72 + 60, hut: at(c, cos(GATE) * (r + 24), sin(GATE) * (r + 24), tools.ground)};
  }},
};

export const kinds = {...own, shelter, crater, fair, settlement};
export const way = c => {
  if (c.kind === 'shelter') { const {y, door} = foot(c.size); return [door / 16, (y + 66) / 16]; }
  if (c.kind === 'fair') return [(HALF[c.size] * .24 + 17) / 16, (HALF[c.size] + 26) / 16];
  if (c.kind === 'settlement' && red(c)) return [cos(GATE), sin(GATE)].map(v => v * (YARD[c.size] + 14) / 16);
  return usual(c);
};

// ---------- the cow with two heads that pulls the wagons ----------

const DARK = [44, 32, 34], CREAM = [236, 222, 186], STRAP = [122, 92, 66], PINK = [226, 158, 146];
const cow = (hide, patch) => facing([CAR, 15, 17], (u, v, z) => {
  const a = abs(v), near = (p, b, h, r) => hypot(u - p, a - b, z - h) < r;
  if (z < 6 && a > 1.4 && a < 4 && [-8, 2.4].some((p, n) => abs(u - p - (n + (v > 0)) % 2 * 1.4) < 1.3)) return z < 1.5 ? DARK : hide;
  if (near(10.6, 3.6, 8.6, 1.9)) return u > 11.4 && z > 8 && z < 9.6 && a > 3 ? DARK : PINK;  // two long faces, side by side
  if (near(8.4, 3.4, 11, 2.3)) return u > 9 && z === 12 && a > 4 ? DARK : hide;
  if (abs(u - 7.4) < .8 && a > 5 && z > 11 && z < 13.6 - (6.6 - a) * .6 && a < 7) return CREAM;  // horns, out and up
  if (abs(u - 7.4) < .8 && a > 6 && a < 7.2 && z >= 13 && z < 15) return CREAM;
  if (hypot((u - 5.6) / 3.4, (a - 2.2) / 2, (z - 9.6) / 2.6) < 1) return hide;                 // two necks
  if (hypot((u + 3) / 8.4, v / 4.4, (z - 8.4) / 4.4) < 1) {
    if (abs(u + 1) < 1 && z > 5) return STRAP;
    return hypot((u + 41) % 8 - 4, (z + v * .7 + 40) % 7 - 3.4) < 2.1 ? patch : hide;
  }
  if (hypot(u + 7, v, z - 4.6) < 1.9) return PINK;                                             // the udder
  if (u < -3 && a > 3.6 && a < 4.7 && z === 6) return STRAP;                                   // shafts back to the wagon
  return null;
});
const pulled = (kit, front) => ({...kit, train: {...kit.train, front}});
const KITS = {default: pulled(OWN.default, cow([168, 88, 78], [206, 152, 130])), futuristic: pulled(OWN.futuristic, cow([128, 100, 92], [196, 176, 150]))};
export const trains = type => KITS[type] ?? KITS.default;
