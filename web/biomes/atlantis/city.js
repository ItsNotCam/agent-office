// The city under the sea, close by. It's laid out as old Atlantis is told of: the power house in the middle, round terraces with the buildings about it, and
// round avenues between those, with four straight ones out from the middle. All of it stands on the sea floor, and tunnels of glass lie in the avenues.
import {dice} from '../../dice.js';
import {BAYER, hills, pen, rgb, sheetOf} from '../../ground.js';
import * as metro from '../../metro.js';
import {PITCH, clear} from '../../traffic.js';
import {facing} from '../../voxel.js';
import meadow from '../meadow/city.js';
import {dome, duct, over, pipe, vault, walkway} from './glass.js';
import {walks} from './walks.js';
import {beams, bell, boat, bubbles, manta, swims, whale} from './life.js';
import {glowing, tide} from './tide.js';
import {rippling} from './water.js';

const TOWERS = ['spire', 'pier', 'drum', 'marquee', 'lantern', 'temple'], LOW = ['atl-garden', 'atl-dock', 'atl-pump', 'atl-shrine', 'atl-farm', 'atl-boiler'], FLATS = [0, 1, 2, 3].map(k => `atl-flat-${k}`);
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), TAU = 2 * Math.PI;

// ---------- where the buildings stand ----------

// On terraces round the power house, RING tiles from one to the next, with the round avenues half way between them. A place is a block [a, b] from the power
// house's, and needn't be a whole number. On screen that's `a - b` half columns across and `a + b` half rows down.
const RING = 2 * PITCH;
const across = ([a, b]) => a - b, down = ([a, b]) => a + b, out = ([a, b]) => Math.hypot(a, b);
const near = (p, q) => Math.abs(across(p) - across(q)) < 2 && Math.abs(down(p) - down(q)) < 3;
const rings = [[[0, 0]]];  // the places on each terrace, as far out as was asked for until now
// First come the ends of the four straight avenues. Then, whichever way there's room for one, it's as near to the middle as it can be, and alike on all four sides.
function places(many) {
  for (let k = rings.length; k <= many; k++) {
    rings.push([]);
    for (const turn of [0, 45, -45, ...Array.from({length: 29}, (_, n) => 42 - 3 * n)]) for (let r = 2 * k; r < 2 * k + .3; r += 1 / 16) {
      const [a, b] = [Math.cos, Math.sin].map(f => Math.round(f(turn / 180 * Math.PI) * r * 16) / 16), four = [...new Map([[-b, -a], [-a, -b], [a, b], [b, a]].map(p => p.map(v => v + 0)).map(p => [String(p), p])).values()];
      if (four.some((p, n) => [...rings.flat(), ...four.slice(0, n)].some(q => near(p, q)))) continue;
      rings[k].push(...four);
      break;
    }
  }
  return rings.slice(1, many + 1).flat();
}
const plots = {
  near, out: p => out(p) * PITCH,
  slots: rows => places(Math.ceil(rows / 3)),
  size: cells => Math.max(...cells.map(out)) * PITCH * 16 * Math.SQRT2,
  beside: ([a, b]) => [[a + 1, b], [a, b + 1], [a, b - 1], [a - 1, b]].map(p => [p, Math.abs((out(p) + 1) % 2 - 1)]).sort((p, q) => p[1] - q[1]).map(([p]) => p),  // along the terrace, rather than in the avenue
  keeps: p => places(Math.ceil(out(p) / 2 + 1)).some(q => String(q) === String(p)),  // the places were others once
  frame: cells => { const far = 2 * Math.max(1, Math.ceil(Math.max(...cells.flat().map(Math.abs)) / 2 - .25)); return [-far, far]; },  // the whole ring, so the power house is always in the middle
};

// ---------- the tunnels ----------

const IRON = [0x0a1a20, 0x16313a, 0x2b5058].map(rgb), GOLD = [0x6b4a24, 0xb5792c, 0xf0b04a, 0xffd884].map(rgb), COLD = [0x172c38, 0x4e7f92, 0x638f9f, 0xa6ccd4].map(rgb), FRAME = [0x13242f, 0x2f5868, 0x4d7b8b].map(rgb), RED = [0x5a1f2a, 0xc92f34, 0xff5442].map(rgb);
const grain = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
// What's behind whoever walks in a tunnel: its lit floor, the ribs and panes at the back, and a line of lamps under the roof.
const hall = (every, rib, inks) => (s, t) => {
  const k = (t - Math.sqrt(1 - s * s) * .1 + 40 * every) % every;
  if (s < -.86) return inks[0];
  if (s < -.34) return s > -.42 ? inks[0] : inks[2];
  if (k < rib) return IRON[2];
  return s > .6 && s < .74 ? inks[3] : inks[1].map((v, n) => v * .5 + [18, 44, 58][n]);
};
const WIDE = .56, HIGH = 9, kept = new Map();  // how thick a tunnel is from its middle, in tiles, and how high that is over the floor
const once = (id, make) => kept.get(id) ?? kept.set(id, make()).get(id);
// Lays a straight tunnel from one spot to another at height `z`. It's in short pieces, as something may stand in front of one end and behind the other.
// `lift` moves it later in the order of drawing. Returns where it goes, for those who walk in it.
function lay(s, [x0, y0], [x1, y1], z, {warm = COLD, lift = .06, r = WIDE, piece = 1.1} = {}) {
  const long = Math.hypot(x1 - x0, y1 - y0);
  if (long < .3) return null;
  const many = Math.max(1, Math.round(long / piece)), e = [(x1 - x0) / many, (y1 - y0) / many], step = long / many, every = step / Math.max(1, Math.round(step / 1.1)), id = [...e.map(v => v.toFixed(3)), r, warm === RED].join();
  const [back, front] = once(id, () => [hall(every, .1, warm), over(every, .11, FRAME, .68)].map(paint => pipe([0, 0, 0], [...e, 0], r, paint)));
  for (let k = 0; k < many; k++) {
    const x = x0 + e[0] * k, y = y0 + e[1] * k, order = x + y + (e[0] + e[1]) / 2 + lift;
    s.things.push({...back, x, y, z, order: order - .03}, {...front, x, y, z, order: order + .03});
  }
  return {from: [x0, y0], to: [x1, y1], long, z, lift};
}
// How far the wall of a building is from its middle that way, in tiles.
const ROUND = {drum: 1.32, lantern: 1.36, marquee: 1.5, 'atl-garden': 1.2}, HALF = {'atl-power': 1.42};
const wall = (kind, [u, v]) => { const m = Math.max(Math.abs(u), Math.abs(v)), half = HALF[kind] ?? (kind.startsWith('atl-') ? 1.25 : 1.4); return ROUND[kind] ? Math.min(ROUND[kind], half / m + 9 * (kind === 'marquee')) : Math.min(half / m, half * (HALF[kind] ? 1.42 : 1.28)); };

// Two blocks of one building: a tunnel high up from one to the other, and another half way if there's room. The one on the ground is laid with all the others.
function link(s, {plot, base, floor}, {a, b, floors}) {
  const [p, q] = a[0] + a[1] < b[0] + b[1] ? [a, b] : [b, a], [from, to] = [p, q].map(c => plot(...c).map(v => v + 1.5)), way = [(to[0] - from[0]) / PITCH, (to[1] - from[1]) / PITCH];
  const all = floors.length;
  for (const k of all > 4 ? [all - 1, Math.floor(all / 2) - 1] : [all - 1]) if (k >= 0) {
    const [u, v] = [1.2, 5.8].map(d => [from[0] + way[0] * d, from[1] + way[1] * d]);
    s.things.push(...walkway(u, v, base + floor * k + 7));
  }
}

// ---------- the sea floor ----------

const inks = all => all.map(h => rgb(h).reduce((sum, v, k) => sum | Math.min(255, Math.round(v * 1.45)) << k * 8, 0xff000000) >>> 0);  // brighter, as the scene darkens what lies furthest down
const SILT = inks([0x0b2833, 0x0e2e3a, 0x133843, 0x18434d, 0x1f4f57, 0x275c62, 0x316a6c]), ROCK = inks([0x0b212b, 0x102a34, 0x17353f, 0x20424a, 0x2b5156]);  // close together and dark: it's what the eye rests on
const PAVED = inks([0x13242f, 0x182d39, 0x1e3744, 0x26434f, 0x31515c, 0x3f646d]), ROAD = inks([0x081821, 0x0a1d27, 0x0d2430, 0x122e3a, 0x193b46]), [KERB, DIM, SEAM] = inks([0x55858c, 0x2c505a, 0x101f29]);
const dune = hills('city dunes', 6), crest = hills('city crests', 8), where = hills('city rock', 13), gash = hills('city trench', 17), WAY = 1.3;  // how wide an avenue is from its middle, in tiles
const avenue = k => RING * k - PITCH;  // how far out the round one before terrace k is
const drift = (x, y, most) => dune(x + 31, y - 12) * .9 + (Math.hypot(x, y) - RING * most - 13) / 30;  // over .6 the sand has covered what was paved
let bed = null;  // it's kept for the next drawing of the same city
// The floor as a picture, dot for dot. `x` and `y` are counted from the middle of the power house, and it's lit where the buildings stand.
function floor(s, [cx, cy], nodes, beds, most, key) {
  if (bed?.key === key) return bed.img;
  const [left, top, right, bottom] = s.bounds, W = right - left, H = bottom - top, img = sheetOf(W, H), c = pen(img), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer);
  const CELL = 8, w = Math.ceil(W / CELL) + 2, h = Math.ceil(H / CELL) + 2, [light, high, stony, sand] = [0, 1, 2, 3].map(() => new Float32Array(w * h)), spot = (i, j) => { const a = (i + left - s.left) / 16 - cx + cy, e = (j + top - s.top) / 8 - cx - cy; return [(a + e) / 2, (e - a) / 2]; };
  const rise = (x, y) => (dune(x, y) - .5) * 5 + Math.sin((x * .9 + y * .35) * 2.1 + dune(x, y) * 9) * .45;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const [x, y] = spot(i * CELL, j * CELL), line = 1 - Math.abs(crest(x, y) - .5) * 2, wild = where(x, y);
    let sum = 0;
    for (const n of nodes) { const q = (n.x - cx - x) ** 2 + (n.y - cy - y) ** 2; if (q < 150) sum += (n.low ? .5 : 1) * (2.4 * Math.exp(-q / 9) + 1.7 * Math.exp(-q / 42)); }
    light[k] = Math.min(4.4, sum), sand[k] = drift(x, y, most), stony[k] = clamp((line - .78) * 5) * clamp((wild - .42) * 6);
    high[k] = (rise(x, y) - rise(x + .5, y - .15)) * 1.04 + (dune(x, y) - .4) * 1.4 - clamp((1 - Math.abs(gash(x, y) - .5) * 13) * 1.6) * clamp((.6 - wild) * 6) * 2.6;
  }
  const above = new Int32Array(W);  // which piece of the city the dots of the last row were on: 0 for sand, 1 for an avenue, and each slab of a terrace its own
  for (let j = 0, k = 0; j < H; j++) for (let i = 0, last = 0; i < W; i++, k++) {
    const p = i / W * 2 - 1, q = j / H * 2 - 1;
    if (p * p + q * q > 1.04) continue;
    const [x, y] = spot(i + .5, j + .5), u = i / CELL, v = j / CELL, m = Math.floor(v) * w + Math.floor(u), f = u % 1, e = v % 1, at = all => (all[m] * (1 - f) + all[m + 1] * f) * (1 - e) + (all[m + w] * (1 - f) + all[m + w + 1] * f) * e;
    const lit = at(light), g = BAYER[(j & 3) * 4 + (i & 3)], r = Math.hypot(x, y), k0 = Math.round(r / RING), hidden = at(sand) + g * .05 > .6;
    let on = 0;
    if (!hidden) on = Math.abs(r % RING - PITCH) < WAY || r > avenue(1) && Math.min(Math.abs(x), Math.abs(y)) < WAY ? 1 : k0 ? 2 + k0 * 1000 + (Math.round(Math.atan2(y, x) / TAU * 16 * k0 + 16 * k0) % (16 * k0)) * 2 + (r > RING * k0) : 2 + Math.floor(r / 1.9);
    if (!on) {
      const rock = at(stony), tint = .9 + lit * .62 + at(high);
      d[k] = rock > .3 + g * .15 ? ROCK[clamp(Math.floor(rock * 1.4 + tint * .5 - .7 + g * .4), 0, 4)] : SILT[clamp(Math.floor(tint + g * .5), 0, SILT.length - 1)];
    } else if (on === 1) d[k] = ROAD[clamp(Math.floor(.5 + lit * .7 + g * .6), 0, ROAD.length - 1)];
    else d[k] = PAVED[clamp(Math.floor(.9 + lit * .9 + g * .6), 0, PAVED.length - 1)];
    for (const to of [last, above[i]]) if (to !== on && on && to) d[k] = on === 1 || to === 1 ? lit + g * .4 > .5 ? KERB : DIM : SEAM;  // the kerbs, and the seams between slabs
    last = above[i] = on;
  }
  for (const [bx, by] of beds) {  // the kelp grows in round beds of sand
    const i0 = Math.round((bx - by) * 16 + s.left - left), j0 = Math.round((bx + by) * 8 + s.top - top);
    for (let j = -26; j <= 26; j++) for (let i = -52; i <= 52; i++) {
      const q = Math.hypot(i / 2, j), k = (j0 + j) * W + i0 + i;
      if (q > 25.5 || i0 + i < 0 || i0 + i >= W || j0 + j < 0 || j0 + j >= H) continue;
      d[k] = q > 24.4 ? DIM : SILT[clamp(Math.floor(1.6 + (dune(bx + i / 9, by + j / 5) - .5) * 4 + BAYER[(j & 3) * 4 + (i & 3)] * .7), 0, 4)];
    }
  }
  c.putImageData(image, 0, 0), bed = {key, img};
  return img;
}
// What stands and grows on the sand round the city.
function growth({mid, to}, [cx, cy], most, room) {
  const all = [], taken = [], hot = [], roll = (x, y, k) => dice(`deep ${x} ${y} ${k}`), free = (x, y, r) => drift(x, y, most) > .66 && room(x, y, r) && !taken.some(t => far(t, [x, y]) < t[2] + r * .4), add = (name, x, y, r = 0) => { if (r) taken.push([x, y, r]); all.push({name, x: x + cx - .5, y: y + cy - .5, z: 0}); };
  const big = ['atl-temple', 'atl-wreck', 'atl-colossus', 'atl-ribs', 'atl-temple'];
  for (let n = 0; n < 14; n++) {  // ruins and wrecks, each in a direction of its own
    const a = n * 2.4 + dice(`ruin ${n}`), d = RING * most + 10 + n * 3, x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (far([x + cx, y + cy], [mid, mid]) < to * .86 && free(x, y, 3.6) && !taken.some(t => far(t, [x, y]) < 9)) add(big[n % big.length], x, y, 3);
  }
  for (let x = Math.floor(mid - to - cx); x < mid + to - cx; x++) for (let y = Math.floor(mid - to - cy); y < mid + to - cy; y++) {
    if (Math.hypot(x + cx - mid, y + cy - mid) > to) continue;
    const luck = roll(x, y, 'what'), u = x + roll(x, y, 'x') * .8, v = y + roll(x, y, 'y') * .8, wood = dune(x + 40, y - 17);
    if (wood > .64 && luck < .5) { if (free(u, v, 2)) add(`atl-kelp-${clamp(Math.floor((wood - .62) * 19 + roll(x, y, 'k') * 2), 0, 3)}`, u, v); }
    else if (luck > .99) { if (free(u, v, 2)) add(`atl-rock-${Math.floor(roll(x, y, 'k') * 3)}`, u, v); }
    else if (luck > .986 && hot.length < 12) { if (free(u, v, 2.4)) hot.push([u + cx, v + cy]), add(`atl-vent-${hot.length % 2}`, u, v, 1); }
    else if (luck > .974) { if (free(u, v, 2)) add(luck > .98 ? 'atl-weed' : `atl-coral-${Math.floor(roll(x, y, 'k') * 5)}`, u, v); }
  }
  return {all, hot};
}

// ---------- the city's own railway ----------

// Its cars are brass, with a round nose at either end.
const car = nose => facing([36, 11, 14], (u, v, z) => {
  const t = Math.max(0, (u * nose - 8) / 10), r = 5.6 * Math.sqrt(Math.max(0, 1 - t * t * .8)), h = z - 6, q = v * v + h * h;
  if (q > r * r) return z === 0 && Math.abs(v) < 4 && Math.abs(Math.abs(u) - 11) < 3 ? IRON[0] : null;
  if (t > .82) return v * v + (z - 5) ** 2 < 6 ? [255, 240, 190, 1] : GOLD[1];
  if (t > .1 && t < .25 || Math.abs(u) > 17) return GOLD[2];
  if (z < 3) return IRON[1];
  if (z >= 5 && z <= 8 && Math.abs(v) > 2 && t < .5) { const w = (u + 60) % 6 - 3; return w * w + (z - 6.5) ** 2 < 4.4 ? [255, 206, 120, 1] : GOLD[0]; }
  if (z === 4 || z === 9) return GOLD[2];
  return z > 9 ? Math.abs(v) < 1.4 ? GOLD[2] : GOLD[1] : (u + 60) % 6 < 5 ? IRON[2] : IRON[1];
}, false);
const cars = [car(-1), car(1)], TRACK = 26, PIECE = 2, OFF = 2, SIDE = -2.5;  // how high the track is, how long a piece of its tube, and how far to the front and to the side of its usual place it is, in tiles: over the outermost avenue, with the lift at the end of a straight one
function rails(s, n) {
  const y = PITCH * n + OFF + .5, {W, to} = s.city, [bare, ringed] = once('metro', () => [false, true].map(ring => pipe([0, 0, 0], [PIECE, 0, 0], .62, duct(ring)))), [i] = metro.station(n);
  for (let x = Math.floor((W / 2 - to) / PIECE) * PIECE; x < W / 2 + to; x += PIECE) {
    const fade = clear(n, x + 1, y);
    if (fade < .03) continue;
    s.things.push({...x % 8 ? bare : ringed, x, y, z: TRACK + 8, order: 9250, moves: true, fade});
  }
  Object.assign(s.put('atl-metro-station', i * PITCH + .25 + SIDE, PITCH * n + OFF + 1, {solid: false}), {order: 9300});
  once('platform', () => vault(0, 4.1, .94)).forEach((side, k) => s.things.push({...side, x: i * PITCH + .25 + SIDE + 2.06, y: PITCH * n + OFF + 1.72, z: 30, order: k ? 9600 : 9301}));  // the platform is under glass too
}

// ---------- all of it ----------

let life = null;  // what moves goes on from where it was when the city is drawn again
const AXES = [[0, -1], [-1, 0], [1, 0], [0, 1]];
function ground(s, plan) {
  const {biome, n, dc, blocks, spans, used, mid, to, plot, stand, widen} = plan, busy = new Set(blocks.filter(b => b.floors.some(f => f !== 'off')).map(b => b.group)), C = plot(...dc).map(v => v + 1.5), [cx, cy] = C;
  widen(76, 34, 76, 96);
  s.city = {W: plan.W, to};
  const main = new Map(blocks.map(b => [`${b.i},${b.j}`, b])), rail = PITCH * n + OFF + .5, lift = {x: metro.station(n)[0] * PITCH + 5 + SIDE, y: rail + 1.2, r: .5};
  const nodes = [...used].map(p => { const c = p.split(',').map(Number), b = main.get(p), [x, y] = plot(...c).map(v => v + 1.5); return {x, y, cell: c, kind: b?.style ?? 'atl-power', warm: b?.floors.includes('red') ? RED : COLD, lively: !b || busy.has(b.group), out: Math.hypot(x - cx, y - cy)}; });
  const tied = new Set(spans.map(({a}) => String(a))), [power] = nodes.filter(o => o.kind === 'atl-power'), most = Math.max(1, ...nodes.filter(o => !tied.has(String(o.cell))).map(o => Math.round(o.out / RING))), spare = (x, y, r) => Math.abs(y - rail) > r && !nodes.some(o => far([o.x, o.y], [x, y]) < r + 1.4);
  // A straight avenue that no chat's building stands at the end of has a small one there, so that the tunnels always lead somewhere.
  for (let k = 1; k <= most; k++) for (const [m, [a, b]] of AXES.entries()) {
    const [x, y] = [cx + a * RING * k, cy + b * RING * k];
    if (spare(x, y, 3)) nodes.push({x, y, cell: [dc[0] + a * 2 * k, dc[1] + b * 2 * k], kind: LOW[Math.floor(dice(`end ${k} ${m}`) * LOW.length)], low: true, warm: COLD, lively: true, out: RING * k});
  }

  // ---------- the tunnels: rings, straight ones out from the middle, and one to each building
  const halls = [], ways = [], lock = (x, y, late) => Object.assign(stand('atl-lock', x, y), {order: x + y + (late ? .2 : 0)}), court = (x, y) => nodes.some(o => far([o.x, o.y], [x, y]) < 2.8) || s.things.push({...once('court', () => dome(.98, true, 3)), x, y, z: 0, order: x + y + 1.5});
  const walk = (all, lift = .06) => halls.push({all, lift, long: all.slice(1).reduce((sum, p, k) => sum + far(p, all[k]), 0)});
  // The parts of a way from p to q that no building stands on, as [from, to, whether it starts at a wall, whether it ends at one].
  const free = (p, q) => {
    let all = [[0, 1]];
    for (const o of nodes) {
      const half = wall(o.kind, [1, 0]) + .3, [lo, hi] = [0, 1].reduce(([lo, hi], v) => { const at = [o.x, o.y][v] - p[v], d = q[v] - p[v]; if (Math.abs(d) < 1e-6) return Math.abs(at) < half ? [lo, hi] : [1, 0]; const [a, b] = [(at - half) / d, (at + half) / d]; return [Math.max(lo, Math.min(a, b)), Math.min(hi, Math.max(a, b))]; }, [0, 1]);
      if (hi > lo) all = all.flatMap(([a, b]) => [[a, Math.min(b, lo)], [Math.max(a, hi), b]].filter(([a, b]) => b - a > 1e-3));
    }
    const at = t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    return all.map(([a, b]) => [at(a), at(b), a > 0, b < 1]);
  };
  const line = (p, q, warm = COLD) => { for (let [a, b, starts, ends] of free(p, q)) {
    if (far(a, b) < .3) continue;
    if (a[0] + a[1] > b[0] + b[1]) [a, b, starts, ends] = [b, a, ends, starts];
    lay(s, a, b, HIGH, {warm, piece: 2.4}), walk([a, b]), ways.push([a, b]), starts && lock(...a, true), ends && lock(...b);
  } };
  // From the wall of a building, `d` tiles that way.
  const from = (o, way, d, warm) => { const a = wall(o.kind, way) + .42, [p, q] = [a, d].map(v => [o.x + way[0] * v, o.y + way[1] * v]); lock(...p, way[0] + way[1] > 0), line(p, q, warm); return q; };
  for (let k = 1; k <= most; k++) {
    const r = avenue(k), sides = 16 * (2 * k - 1), at = m => [cx + Math.cos(m / sides * TAU) * r, cy + Math.sin(m / sides * TAU) * r];  // straight pieces, with a joint where two meet
    let run = [];
    for (let m = 0; m <= sides; m++) {
      if (run.length && m % (sides / 4) === 0) walk(run), run = [at(m)];
      if (m < sides) for (const [p, q, starts, ends] of free(at(m), at(m + 1))) {
        if (far(p, q) < .3) continue;
        const e = [q[0] - p[0], q[1] - p[1]].map(v => v * .045), all = [[p[0] - e[0], p[1] - e[1]], [q[0] + e[0], q[1] + e[1]]];  // a little longer, so that no gap is left at a joint
        lay(s, ...(e[0] + e[1] > 0 ? all : all.reverse()), HIGH, {piece: 3}), ways.push([p, q]);
        if (starts) run.length > 1 && walk(run), run = [], lock(...p, e[0] + e[1] > 0);
        run.length ? run.push(q) : run = [p, q];
        if (ends) walk(run), run = [], lock(...q, e[0] + e[1] < 0);
      }
    }
    for (const [a, b] of AXES) court(cx + a * r, cy + b * r);
  }
  for (const way of AXES) from(power, way, avenue(1));
  for (const o of nodes) if (o !== power && !tied.has(String(o.cell))) {
    const k = Math.round(o.out / RING), way = [(o.x - cx) / o.out, (o.y - cy) / o.out], straight = Math.min(...way.map(Math.abs)) < .01;
    const q = from(o, way.map(v => -v), o.out - avenue(k), o.warm);
    if (straight) { if (k < most) from(o, way, avenue(k + 1) - o.out); } else nodes.some(p => p !== o && far([p.x, p.y], q) < 2.4) || lock(...q, true);
  }
  for (const {a, b} of spans) {
    const [p, q] = [a, b].map(c => nodes.find(o => String(o.cell) === String(c))).sort((p, q) => p.x + p.y - q.x - q.y), d = far([p.x, p.y], [q.x, q.y]), way = [(q.x - p.x) / d, (q.y - p.y) / d];
    lock(...from(p, way, d - wall(q.kind, way) - .42, p.warm === RED && q.warm === RED ? RED : COLD), false);
  }
  const last = [power, ...nodes].filter(o => Math.abs(o.x - lift.x) < .1 && o.y < rail - 3).reduce((p, q) => q.y > p.y ? q : p);
  from(last, [0, 1], lift.y - lift.r - last.y);
  const towers = nodes.filter(o => !o.low && main.has(String(o.cell))).map(o => ({x: o.x, y: o.y, n: main.get(String(o.cell)).floors.length, style: o.kind, group: main.get(String(o.cell)).group}));
  for (const w of walks(towers, nodes.filter(o => o === power), (p, q) => p.group === q.group)) s.things.push(...walkway(w.from, w.to, plan.base + plan.floor * w.k + 7));

  Object.assign(s.city, {ways, nodes});

  // ---------- what stands on the terraces between the towers
  const beside = ([x, y], r) => ways.some(([p, q]) => { const d = far(p, q), t = clamp(((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / d / d); return far([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], [x, y]) < r; });
  const hides = (x, y, high) => nodes.some(o => !o.low && Math.abs((o.x - o.y) - (x - y)) * 16 < 86 && x + y > o.x + o.y && (x + y - o.x - o.y) * 8 < high + 16) || y > rail && y < rail + high / 8 + 2;
  const quiet = [], beds = [], put = (near, name, x, y, order = x + y) => near ? Object.assign(stand(name, x, y), {order}) : quiet.push({name, x, y, z: 0}), docks = [];
  for (const o of nodes) if (o.low) put(true, o.kind, o.x - 1.25, o.y - 1.25, o.x + o.y), o.kind === 'atl-dock' && docks.push(o);
  for (let k = 1; k <= most + 2; k++) for (let m = 0; m < 16 * k; m++) {
    const a = m / (16 * k) * TAU, r = RING * k, [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r], id = `lot ${k} ${m}`, luck = dice(id) + (k > most) * .12, pick = Math.floor(dice(`${id} pick`) * 1.7) + m, close = k <= most;
    if (drift(x - cx, y - cy, most) > .6 || !spare(x, y, 3.1) || beside([x, y], 2.7) || far([x, y], [mid, mid]) > to * .96) continue;
    if (luck < .5 && !hides(x, y, 56)) put(close, FLATS[pick % 4], x - 1.25, y - 1.25, x + y);
    else if (luck < .74 && !hides(x, y, 26)) { const kind = LOW[pick % 6]; put(close, kind, x - 1.25, y - 1.25, x + y), close && kind === 'atl-dock' && docks.push({x, y}); }
    else if (luck < .92) { beds.push([x, y]); for (let q = 0; q < 4; q++) { const [u, v] = [q % 2 - .5, Math.floor(q / 2) - .5].map((w, z) => w * 1.6 + (dice(`${id} ${q} ${z}`) - .5) * .5); if (!hides(x + u, y + v, 40)) put(close, `atl-kelp-${1 + Math.floor(dice(`${id} ${q}`) * 2)}`, x + u - .5, y + v - .5, x + u + y + v); } }
    else put(close, pick % 2 ? 'atl-statue' : 'atl-planter', x - .5, y - .5, x + y);
  }
  // Lamps along the avenues, and in front of the towers.
  const lamp = (x, y) => { if (beside([x, y], .9) || nodes.some(o => far([o.x, o.y], [x, y]) < 2.1)) return; stand('atl-lamp', x - .5, y - .5).order = x + y, s.lights.push({kind: 'lamp', where: 'floor', flat: true, x, y, r: 22}); };
  for (let k = 1; k <= most; k++) for (let m = 0, many = 8 + 8 * k; m < many; m++) { const a = (m + .5) / many * TAU, r = avenue(k) + (m % 2 ? 1 : -1) * (WAY + .45); lamp(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  for (const o of nodes) if (!o.low) for (const [u, v] of [[2.3, 2.3], [2.3, -2.3], [-2.3, 2.3]]) lamp(o.x + u, o.y + v);
  for (const o of nodes) { const id = o.cell.map((v, m) => v - dc[m]); if (o.lively && (o === power || !o.low && dice(`beam ${id}`) < .4)) s.things.push({...beams()[Math.floor(dice(`lean ${id}`) * 3)], x: o.x - 1.8, y: o.y - 1.6, z: 2, order: o.x + o.y - 2.6}); }

  s.backdrop = floor(s, C, nodes, beds, most, `${biome} ${n} ${dc} ${nodes.map(o => [o.cell, o.low])}`);
  const {all, hot} = growth(plan, C, most, (x, y, r) => spare(x + cx, y + cy, r) && !quiet.some(o => far([o.x + 1.25, o.y + 1.25], [x + cx, y + cy]) < r + 1));
  const rest = [...all, ...quiet].sort((p, q) => p.x + p.y - q.x - q.y);
  s.land = (l, t, r, b) => rest.filter(({x, y}) => { const u = s.left + (x - y) * 16, v = s.top + (x + y) * 8; return u > l - 70 && u < r + 70 && v > t - 70 && v < b + 90; });
  rails(s, n);

  if (life?.n !== n) life = {n, clock: 3, train: new metro.Metro(n)};
  const mine = life, shine = glowing(26, f => f.rim === 'train:plane' ? 26 : f.art === whale ? 30 : f.art === manta ? 18 : f.art === boat ? 13 : cars.some(one => one(0).img === f.img) ? 20 : 0), {train} = mine, bubble = bubbles(), big = nodes.filter(o => !o.low), reach = avenue(most + 1);
  // Where someone is who has gone `u` tiles through a tunnel.
  const along = ({all}, u) => { let k = 1; while (k < all.length - 1 && u > far(all[k - 1], all[k])) u -= far(all[k - 1], all[k++]); const [p, q] = [all[k - 1], all[k]], f = u / far(p, q); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
  const moving = () => {
    const t = mine.clock, out = [rippling(t, .5 * (1 - .8 * tide.much)), ...shine(t)], add = (name, x, y, z, order, fade = 1) => out.push({name, x: x - .5, y: y - .5, z, order, moves: true, fade});
    for (const [k, h] of halls.entries()) for (let m = 0; m < Math.min(3, Math.ceil(h.long / 4)); m++) {  // people in the tunnels, some each way
      const pace = .55 + dice(`pace ${k} ${m}`) * .3, d = (t * pace + dice(`start ${k} ${m}`) * 40) % (2 * h.long + 6), u = d < h.long ? d : d < h.long + 3 ? -1 : d < 2 * h.long + 3 ? 2 * h.long + 3 - d : -1;
      if (u < 0) continue;
      const [x, y] = along(h, u);
      add(`walker-${(k + m) % 4}-${Math.floor(t * 5 + m) % 2}`, x, y, 3, x + y + h.lift, clamp(Math.min(u, h.long - u) * 3));
    }
    for (const [k, o] of big.entries()) if (dice(`diver ${o.cell.map((v, m) => v - dc[m])}`) < .6) {  // divers go round the towers
      const a = t * .1 * (k % 2 ? 1 : -1) + k * 2, x = o.x + Math.cos(a) * 2.7, y = o.y + Math.sin(a) * 2.7;
      out.push({name: `atl-diver-${Math.floor(t * 2.4 + k) % 2}`, x, y, z: 1, order: x + y, moves: true, fade: 1});
    }
    for (let k = 0; k < big.length; k++) for (let m = 0; m < 2; m++) if ((k + m) % 3 !== 2) {  // fish round them
      const o = big[k], way = (k + m) % 2 ? 1 : -1, a = way * t * (.16 + m * .05) + k * 2.1 + m * 3, r = 3 + m * 1.7, x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r;
      add(`atl-shoal-${way * (-Math.sin(a) - Math.cos(a)) > 0 ? 1 : 0}-${Math.floor(t * 5 + k) % 2}`, x, y, 26 + m * 34 + Math.sin(t * .5 + k) * 7, x + y + .4);
    }
    for (const [k, o] of docks.entries()) {  // a bathysphere that comes down to its dock, waits, and goes up again
      const u = (t * .04 + k * .37) % 1, up = u < .4 ? 1 - u / .4 : u < .6 ? 0 : (u - .6) / .4;
      out.push(swims(bell, o.x + .55, o.y - .05, 6 + up * up * 190, k, {order: o.x + o.y + 1, fade: clamp((1 - up) * 4)}));
    }
    for (const [k, [x, y]] of hot.entries()) for (let m = 0; m < 4; m++) {
      const u = (t * .16 + m / 4 + k * .37) % 1;
      out.push({...bubble[m % 3], x: x + Math.sin(u * 11 + k) * .3 * u, y: y - Math.sin(u * 8 + k) * .3 * u, z: 18 + u * 110, order: x + y, moves: true, fade: (1 - u * u) * clear(n, x, y)});
    }
    for (let k = 0; k < 3; k++) {  // small submarines keep to the avenues: one follows the outer ring, and two the straight ones, there and back
      const a = t * 1.1 / reach, [x, y, way] = k === 0 ? [cx + Math.cos(a) * reach, cy + Math.sin(a) * reach, a + Math.PI / 2] : (() => { const w = (t * .02 + k * .43) % 1, d = (w * 2 - 1) * (reach + 12); return k === 1 ? [cx + WAY * 2.4, cy - d, -Math.PI / 2] : [cx - d, cy - WAY * 2.4, Math.PI]; })();
      const off = Math.hypot(x - cx, y - cy);
      out.push(swims(boat, x, y, (k ? 104 : 24) + Math.sin(t * .3 + k) * 5, way, {fade: clear(n, x, y) * (k ? clamp((reach + 12 - off) / 4) : 1), ...k && {order: 9e3}}));
    }
    const cruise = (art, long, off, z, way) => { const w = (t / long + off) % 1, d = (w * 2 - 1) * (to - 4), a = way + Math.floor(t / long + off) * 2.4, side = Math.sin(a * 5) * to * .3, x = mid + Math.cos(a) * d - Math.sin(a) * side, y = mid + Math.sin(a) * d + Math.cos(a) * side; out.push(swims(art, x, y, z, a, {fade: clear(n, x, y) * clamp(8 * Math.min(w, 1 - w))})); };
    cruise(manta, 46, .2, 96, 2.2), cruise(manta, 52, .7, 80, 4.6);
    const w = (t / 80 + .42) % 2, back = w > 1, d = ((back ? 2 - w : w) * 2 - 1) * to * .8, deep = (reach + 8) / Math.SQRT2;  // a whale passes behind the city, and comes back
    out.push(swims(whale, cx - deep + d * Math.SQRT1_2, cy - deep - d * Math.SQRT1_2, 44 + Math.sin(t * .2) * 6, (back ? 3 : -1) * Math.PI / 4, {fade: clear(n, cx - deep + d * Math.SQRT1_2, cy - deep - d * Math.SQRT1_2) * clamp(10 * Math.min(w % 1, 1 - w % 1))}));
    metro.show(train, t, (name, x, y, z, order, fade) => {
      if (name === '0' || name === '1') return void out.push({...cars[+name](0), x: x + 1.15 + SIDE, y: y + OFF + .5, z: TRACK + 1, order, moves: true, fade});
      if (z > 28) out.push({name, x: x + SIDE, y: y + OFF, z, order, moves: true, fade});
    }, part => ({car: '0', front: '1', back: '1'})[part] ?? null, 'walker', false);
    return out;
  };
  return {step(dt) { mine.clock += dt, train.step(dt); }, moving};
}

export default {...meadow, many: TOWERS, one: TOWERS, low: ['atl-pump', 'atl-dock', 'atl-garden', 'atl-farm', 'atl-boiler', 'atl-shrine'], center: 'atl-power', plots, ground, link};
