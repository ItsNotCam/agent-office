// A dwarven town from close by, laid out like on the map: the data center on the round square in the middle, straight streets out from there, round ones about it, and the houses in rings.
// The cable cars pass in front of it, and stop where a street comes down to them. It's on an island of rock, and the dark lake all round mirrors the houses along its shore and lets go of drops that rise.
import {hills, pen, rng, sheetOf} from '../../ground.js';
import {PITCH, clear, dice, reach as reachOf} from '../../traffic.js';
import {carve, facing} from '../../voxel.js';
import meadow from '../meadow/city.js';
import {some} from '../../some.js';
import {CARTS, LEGS, STAND, TRAINS, gantry, stand as quay} from './cars.js';
import {drops, embers, mirrors, mist, surge, standing} from './lake.js';
import {CABLE, INKS, PAVING, pick} from './land.js';

const {PI, abs, atan2, ceil, cos, exp, floor, hypot, log, max, min, round, sin, sqrt, SQRT2} = Math, TAU = 2 * PI;
const SQUARE = ['upwguild', 'upwforge', 'upwelder', 'upwworks'], LOW = ['forge', 'huts', 'mill', 'store', 'caps', 'pump'].map(k => `upw-low-${k}`);

// ---------- where the buildings stand ----------

// Ring k is this far from the data center, in tiles, and a building keeps CLEAR of the middle of the straight streets, which go out along the tiles.
const far = k => k * 13, CLEAR = 3.7, across = ([a, b]) => a - b, down = ([a, b]) => a + b, out = ([a, b]) => hypot(a, b) * PITCH;
const near = (p, q) => abs(across(p) - across(q)) < 2 && abs(down(p) - down(q)) < 3, ringOf = p => max(1, ceil((out(p) - 9) / 13));
const rings = [[[0, 0]]];  // the places on each ring, as far out as was asked for until now
function places(many) {
  for (let k = rings.length; k <= many; k++) {
    rings.push([]);
    for (const turn of [45, ...Array.from({length: 20}, (_, n) => 45 - 2 * (n + 1))]) for (let r = far(k) / PITCH; r < far(k) / PITCH + .6; r += 1 / 32) {
      const [a, b] = [cos, sin].map(f => round(f(turn / 180 * PI) * r * 16) / 16), eight = [...new Map([[-b, -a], [-a, -b], [a, -b], [-b, a], [b, -a], [-a, b], [a, b], [b, a]].map(p => p.map(v => v + 0)).map(p => [String(p), p])).values()];
      if (abs(b) * PITCH < CLEAR || eight.some((p, n) => [...rings.flat(), ...eight.slice(0, n)].some(q => near(p, q)))) continue;
      rings[k].push(...eight);
      break;
    }
  }
  return rings.slice(1, many + 1).flat();
}
const plots = {
  near, out,
  slots: rows => places(ceil(rows / 3)),
  size: cells => max(...cells.map(ringOf)) * 1000,
  // One that's joined on goes outwards, and as far from the straight streets as it can.
  beside: ([a, b]) => { const cost = ([x, y]) => max(0, CLEAR - min(abs(x), abs(y)) * PITCH) * 9 + max(0, out([a, b]) - out([x, y])) * 9 + abs(out([x, y]) - out([a, b])) * .1; return [[a + 1, b], [a, b + 1], [a, b - 1], [a - 1, b]].sort((p, q) => cost(p) - cost(q)); },
  keeps: p => places(ringOf(p)).some(q => String(q) === String(p)),
  frame: cells => { const all = max(2, ceil(max(...cells.flat().map(abs)) + .4)); return [-all, all]; },  // the data center is always in the middle
};

// ---------- the streets ----------

const HUB = 4.1, WIDE = 1.45, TRACK = .62, GAUGE = .24, KERB = .2;  // how far the square reaches, half of how wide a street is, how far from its middle each track is, and half of how far apart its rails are
const ROUND = 7.9;  // the innermost round street
// The streets of a town whose buildings stand on `spots`, as [x, y] from its middle: round ones wherever there's room between two rings of houses, and how far each of the four straight ones goes.
function streetsOf(spots) {
  const corners = spots.flatMap(([x, y]) => { const a = max(0, abs(x) - 2.3), b = max(0, abs(y) - 2.3); return [[hypot(a, b), hypot(abs(x) + 2.3, abs(y) + 2.3)]]; }).sort((p, q) => p[0] - q[0]), circles = [ROUND];
  let to = ROUND + 2;
  for (const [from, end] of corners) { if (from - to > 2 * WIDE + .5 && to > ROUND + 3) circles.push((from + to) / 2); to = max(to, end); }
  const last = circles.at(-1), arms = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([u, v]) => {
    const stop = min(99, ...spots.map(([x, y]) => abs(x * v - y * u) < CLEAR - .3 && x * u + y * v > 0 ? x * u + y * v - 2.8 : 99)), most = max(last + 3.2, ...spots.map(([x, y]) => { const along = x * u + y * v; return along > 0 && abs(x * v - y * u) < 13 ? along + 2.6 : 0; }));
    return {u, v, long: max(HUB, min(stop, most))};
  });
  const line = max(last + 3.2, HUB + 6, ...spots.map(([, y]) => y + 2.6)) + 4.4, quays = arms[1];  // how far out the cable passes, and the street that goes to it
  if (!spots.some(([x, y]) => abs(x) < CLEAR - .3 && y > 0)) quays.long = line - 2.1;
  const kept = circles.filter((r, n) => !n || arms.some(a => a.long >= r));
  // A house that no street passes has a lane to the nearest one.
  const lanes = spots.flatMap(([x, y]) => {
    const d = hypot(x, y), ends = [...kept.map(r => [x / d * r, y / d * r]), ...arms.flatMap(({u, v, long}) => { const a = x * u + y * v; return a > HUB && a < long + 6 ? [[u * min(a, long - 1), v * min(a, long - 1)]] : []; })], end = ends.reduce((p, q) => hypot(q[0] - x, q[1] - y) < hypot(p[0] - x, p[1] - y) ? q : p);
    return hypot(end[0] - x, end[1] - y) > 4.4 ? [[x, y, ...end]] : [];
  });
  return {circles: kept, arms, spots, lanes, line};
}
const along = ([x, y, u, v], a, b) => { const [p, q] = [u - x, v - y], t = max(0, min(1, ((a - x) * p + (b - y) * q) / (p * p + q * q))); return hypot(a - x - p * t, b - y - q * t); };  // how far a spot is from a lane
// What's on a spot: 1 and 2 flagstones, 3 kerb, 4 the bed of the rails, 5 a rail or other brass, and 0 bare rock.
function street({circles, arms, spots, lanes}, x, y) {
  const d = hypot(x, y), stone = 1 + +((floor(x * 1.25) * 7 + floor(y * 1.25) * 13 + 991) % 5 < 2);
  if (d < HUB + KERB) {  // the square, with the gear in it that's on the map too
    if (d > HUB) return 3;
    const tooth = ((atan2(y, x) / PI * 8) % 1 + 1) % 1 < .5;
    return d > HUB - .3 ? 5 : d > HUB - .95 ? stone : d > (tooth ? 3.05 : 2.6) ? 4 : d > 2.3 ? 5 : stone;
  }
  let off = 99, side = 0;  // how far from the middle of the nearest street
  for (const r of circles) if (abs(d - r) < abs(off)) off = d - r;
  for (const {u, v, long} of arms) { const along = x * u + y * v, q = x * v - y * u; if (along > 0 && along < long + KERB && abs(q) < abs(off)) { if (along > long) side = 1; off = q; } }
  const a = abs(off);
  if (a < WIDE) return side ? 3 : abs(a - TRACK) < GAUGE + .1 ? abs(abs(a - TRACK) - GAUGE) < .055 ? 5 : 4 : stone;
  for (const [p, q] of spots) { const e = max(abs(x - p), abs(y - q)); if (e < 2.5 + KERB) return e > 2.5 && !lanes.some(l => along(l, x, y) < .75) ? 3 : stone; }
  if (a < WIDE + KERB) return 3;
  const lane = min(99, ...lanes.map(l => along(l, x, y)));
  return lane < .75 ? stone : lane < .75 + KERB ? 3 : 0;
}

// ---------- the island ----------

const WET = 11;  // how many of the lake's inks are water
const bay = hills('upwell bay', 7), cape = hills('upwell cape', 3), flat = ([r, g, b], k = 1) => (0xff000000 | min(255, round(b * k)) << 16 | min(255, round(g * k)) << 8 | min(255, round(r * k))) >>> 0, rgb = h => [h >> 16, h >> 8 & 255, h & 255];
// The picture of it all, and how far out on the lake a spot is, in tiles, below 0 on the rock.
let last = null;  // it's kept for the next drawing of the same town
function island(plan) {
  const {n, dc, used, from, mid, to, plot} = plan, key = `${n} ${dc} ${[...used].join(' ')}`;
  if (last?.key === key) return last;
  const [cx, cy] = plot(...dc).map(v => v + 1.5), spots = [...used].map(p => plot(...p.split(',').map(Number))).map(([x, y]) => [x + 1.5 - cx, y + 1.5 - cy]).filter(([x, y]) => hypot(x, y) > 1), way = streetsOf(spots);
  const ground = [[0, 0, 8.2], [0, way.line - 2.6, 4.4], ...spots.map(([x, y]) => [x, y, 5.6]), ...way.arms.flatMap(({u, v, long}) => Array.from({length: floor(long / 3)}, (_, k) => [u * (k + 1) * 3, v * (k + 1) * 3, 3.2])), ...way.lanes.flatMap(([x, y, u, v]) => [.25, .5, .75].map(f => [x + (u - x) * f, y + (v - y) * f, 3])), ...way.circles.flatMap(r => Array.from({length: ceil(r * 2)}, (_, k) => [cos(k / ceil(r * 2) * TAU) * r, sin(k / ceil(r * 2) * TAU) * r, 3.2]))];
  const low = floor(-to) - 6, many = ceil(2 * to) + 13, kept = new Float32Array(many * many);
  for (let j = 0, k = 0; j < many; j++) for (let i = 0; i < many; i++, k++) {
    const x = low + i, y = low + j;
    let sum = 0;
    for (const [u, v, r] of ground) sum += exp(-(hypot(x - u, y - v) - r) / 1.5);
    kept[k] = -1.5 * log(sum + 1e-30) - .6 + (bay(x + 60, y + 60) - .5) * 3.4 + (cape(x + 60, y + 60) - .5) * 1.6;
  }
  const deep = (x, y) => {
    const u = max(0, min(many - 1.01, x - low)), v = max(0, min(many - 1.01, y - low)), i = floor(u), j = floor(v), a = u - i, b = v - j, k = j * many + i;
    return (kept[k] * (1 - a) + kept[k + 1] * a) * (1 - b) + (kept[k + many] * (1 - a) + kept[k + many + 1] * a) * b;
  };
  const wide = to * SQRT2, W = round(wide * 16), H = W >> 1, img = sheetOf(W, H), c = img.getContext('2d'), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer);
  const inks = INKS.map((ink, n) => flat(ink, 1)), paving = [0, ...PAVING[1].map(rgb)], stones = [1, .8, .62].map(k => paving.map(p => p && flat(p, k))), shaded = INKS.map(ink => flat(ink, .62)), moss = [.84, .66].map(k => INKS.map(ink => flat(ink, k)));
  const tall = new Map(plan.blocks.map(b => { const [x, y] = plot(b.i, b.j); return [`${x + 1.5 - cx} ${y + 1.5 - cy}`, .8 + b.floors.length * .36]; })), all = [[0, 0, 1.4], ...spots.map(([x, y]) => [x, y, tall.get(`${x} ${y}`) ?? 1.4])];
  // The houses throw their shadows to the right, away from the light.
  const shade = (x, y) => all.some(([a, b, t]) => { const u = x - a, v = y - b, s = max(0, min(t, (u - v) / 2)); return abs(u - s) < 1.55 && abs(v + s) < 1.55; });
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) {
    const p = (i + .5) / W * 2 - 1, q = (j + .5) / H * 2 - 1;
    if (p * p + q * q > 1) continue;
    const a = p * wide, e = 2 * mid + q * wide, x = (a + e) / 2 - cx, y = (e - a) / 2 - cy, off = deep(x, y), on = off < -.7 ? street(way, x, y) : 0, dark = off < 0 && shade(x, y);
    const under = abs(y - way.line) < .16;  // the cable's shadow
    d[k] = on ? stones[dark ? 1 : 0][on] : dark ? moss[0][pick(off, 1.7, i, j)] : (under ? shaded : inks)[pick(off > 0 ? off * .8 : off, 1.7, i, j)];
  }
  c.putImageData(image, 0, 0);
  return last = {key, img, cx, cy, way, spots, deep};
}

// ---------- what stands about ----------

const grown = luck => luck < .62 ? `upw-cap-${floor(luck / .62 * 3)}` : luck < .86 ? `upw-gem-${+(luck < .74)}` : `upw-rock-${luck < .93 ? 0 : 2}`;
const TALL = {upwpool: 14, upwforum: 2, 'upw-rock-0': 14, 'upw-rock-2': 12};  // how high those are that are lower than most
const LARGE = 1.75, CART = CARTS.map(({size, paint}) => facing(size.map(v => ceil(v * LARGE)), (u, v, z) => paint(u / LARGE, v / LARGE, z / LARGE)));  // the map's mine carts, as large as they are here

// ---------- the cable cars ----------

// As on the map, but as large as what's here. The floor of a car is this high, and the cars of a train are this far apart, in tiles.
const BIG = 1.6, FLOOR = 7, ROPE = FLOOR + CABLE * BIG, CAR = 26.6 * BIG / 16, PIECE = 2, POSTS = 11, had = new Map(), once = (key, make) => had.get(key) ?? had.set(key, make()).get(key);
const larger = (size, paint) => [size.map(v => ceil(v * BIG)), (u, v, z) => paint(u / BIG, v / BIG, floor(z / BIG))];
const coaches = type => once(type, () => Object.fromEntries(Object.entries(TRAINS[type]).map(([k, {size, paint}]) => [k, facing(...larger(size, paint))])));
const post = half => once(`post ${half}`, () => carve(0, ...larger([7, 2 * LEGS + 8, CABLE + 20], gantry(7, half)))), stop = () => once('stop', () => carve(0, ...larger(STAND, quay(1))));
const rope = lamp => once(`rope ${lamp}`, () => {
  const W = PIECE * 16 + 1, img = sheetOf(W + 6, PIECE * 8 + 16), c = pen(img);
  for (const [ink, y, h] of [['#1d120a', -1, 7], ['#a8742a', 0, 5], ['#f2c65c', 0, 2]]) { c.fillStyle = ink; for (let u = 0; u < W; u++) c.fillRect(u + 3, 4 + (u >> 1) + y, 1, h); }
  if (lamp) for (const [ink, x, y, w, h] of [['#1d120a', 0, 1, 7, 11], ['#cb9637', 1, 2, 5, 2], ['#ffe9a4', 1, 4, 5, 7]]) c.fillStyle = ink, c.fillRect(x, y, w, h);
  return {img, ax: 3, ay: 6};
});
// It comes in from one side, stops, goes on, and after a while it's back from the other. Gives how far along it is from the stop and which way it goes, or null.
const COMES = 15, STAYS = 8, AWAY = 10, ROUND_TRIP = 2 * COMES + STAYS + AWAY;
function trainAt(t, long) {
  const w = t % ROUND_TRIP, dir = floor(t / ROUND_TRIP) % 2 ? -1 : 1;  // it stands there to begin with
  const d = w < STAYS ? 0 : w < STAYS + COMES ? ((w - STAYS) / COMES) ** 2 * long : w < STAYS + COMES + AWAY ? null : -(((ROUND_TRIP - w) / COMES) ** 2) * long;
  const way = d !== null && d < 0 ? -dir : dir;  // what comes in is already the next one, the other way
  return d === null ? null : [d * way, way];
}
// In front of all that stands in the town, so it's drawn after that, in this order.
const ORDER = {back: 9000, rope: 9100, train: 9200, front: 9300};
function line(s, n, cx, y, half) {
  const thing = (art, x, v, z, order) => { const fade = clear(n, x, v); if (fade > .03) s.things.push({...art, x, y: v, z, order: order + (x - cx) * .01, moves: true, fade}); };
  for (let u = -half; u < half; u += PIECE) thing(rope(u / PIECE % 3 === 0), cx + u, y, ROPE, ORDER.rope);
  for (let u = POSTS / 2; u < half; u += POSTS) for (const x of [u, -u]) {
    thing(post(-1), cx + x, y, FLOOR - 7 * BIG, ORDER.back), thing(post(1), cx + x, y, FLOOR - 7 * BIG, ORDER.front);
    if (clear(n, cx + x, y) > .5) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: cx + x, y, r: 34});
  }
  thing(stop(), cx, y - 1.57, 1, ORDER.back + 1);
}

let life = null;  // what moves goes on from where it was when the town is drawn again
function ground(s, plan) {
  const {n, stand} = plan, {img, cx, cy, way, spots, deep, key} = island(plan), {circles, arms, lanes} = way, r = rng(`town ${key}`);
  s.backdrop = img, s.land = () => [], s.outskirts = 'rgba(0,0,0,0)';
  plan.widen(80, 30, 80, 90);
  const pass = cy + way.line, half = ceil(reachOf(n).to / PIECE) * PIECE;
  line(s, n, cx, pass, half);
  // How far a spot is from any street and house.
  const room = (x, y) => min(way.line - 3.4 - y + max(0, abs(x) - 3) * .3, hypot(x, y) - HUB, ...circles.map(q => abs(hypot(x, y) - q) - WIDE), ...arms.map(({u, v, long}) => { const a = x * u + y * v; return a < 0 ? 99 : hypot(max(0, a - long), x * v - y * u) - WIDE; }), ...lanes.map(l => along(l, x, y) - .9), ...spots.map(([a, b]) => max(abs(x - a), abs(y - b)) - 2.6));
  // Small things that nobody can come behind and nothing is behind, as far as they're high, are part of the ground: there are hundreds of them, and the ground is only drawn once.
  const flat = (x, y, tall) => { for (let d = .2; d < tall / 16 + .4; d += .3) if (room(x - d, y - d) < .35 || taken.some(([a, b, h]) => h > 1 && max(abs(a - x + d), abs(b - y + d)) < h)) return false; return true; }, lows = [];
  const put = (name, x, y, half, z = 1) => half < 1.6 && !name.startsWith('upw-low') && flat(x, y, TALL[name] ?? 24) ? lows.push([name, x, y, half]) : Object.assign(stand(name, x + cx - half, y + cy - half, z), {order: x + y + cx + cy}), lamp = (x, y, rad, ink) => s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: x + cx, y: y + cy, r: rad, ...ink && {ink}});
  const taken = [];
  const free = (x, y, half) => room(x, y) > half && deep(x, y) < -half - .9 && !taken.some(([a, b, h]) => max(abs(a - x), abs(b - y)) < h + half + .25);
  // What's in front of a house would hide its door, and what's behind one isn't seen.
  const hides = (x, y) => [[0, 0], ...spots].some(([a, b]) => { const u = abs((x - y) - (a - b)), v = x + y - a - b; return u < 4.6 && v > 0 && v < 8.5 || u < 3 && v < 0 && v > -9; });
  const reach = max(...spots.map(([x, y]) => hypot(x, y)), ROUND) + 6, place = () => { const a = r() * TAU, d = sqrt(r()) * reach; return [cos(a) * d, sin(a) * d]; };
  let low = floor(r() * LOW.length);
  for (let k = 0, left = 3 + spots.length; k < 500 && left; k++) { const [x, y] = place(); if (free(x, y, 1.7) && !hides(x, y)) taken.push([x, y, 1.7]), put(LOW[low++ % LOW.length], x, y, 1.5), lamp(x + 1.4, y + 1.4, 22), left--; }
  for (const [name, half, many] of [['upwpool', 1, 2], ['upwforum', 1.5, 1]]) for (let k = 0, left = many; k < 200 && left; k++) { const [x, y] = place(); if (free(x, y, half + .2)) taken.push([x, y, half + .2]), put(name, x, y, half, 0), lamp(x, y, 20, '99,236,208'), left--; }
  for (let k = 0, left = 46 + spots.length * 16; k < 1600 && left; k++) {  // mushrooms and crystals, in clumps
    const [x, y] = place(), many = 1 + floor(r() * 4);
    for (let m = 0; m < many; m++) { const u = x + (m ? (r() - .5) * 2.6 : 0), v = y + (m ? (r() - .5) * 2.6 : 0), name = grown(r()); if (free(u, v, .42)) { taken.push([u, v, .3]), put(name, u, v, .5), left--; if (name !== 'upw-rock-0' && name !== 'upw-rock-2') lamp(u, v, name.startsWith('upw-gem') ? 24 : 13, '99,236,208'); } }
  }
  // Lanterns along the streets, a bench here and there, and where people stand about.
  const meet = [], post = (x, y) => { if (spots.every(([a, b]) => max(abs(a - x), abs(b - y)) > 2.1) && deep(x, y) < -.9) put('upwlantern', x, y, .5), lamp(x, y, 26); };
  for (const q of circles) for (let m = 0, many = round(q * .62) * 2; m < many; m++) { const a = (m + .5) / many * TAU, d = q + (m % 2 ? 1 : -1) * (WIDE + .32); if (min(abs(cos(a)), abs(sin(a))) * q > WIDE + .8) post(cos(a) * d, sin(a) * d), meet.push([cos(a + .12) * (q + WIDE - .1), sin(a + .12) * (q + WIDE - .1)]); }
  for (const {u, v, long} of arms) for (let d = HUB + 1.5, m = 0; d < long; d += 3.1, m++) { const e = (m % 2 ? 1 : -1) * (WIDE + .32), x = u * d - v * e, y = v * d + u * e; if (circles.every(q => abs(hypot(x, y) - q) > WIDE + .6)) post(x, y); }
  for (const [x, y] of spots) put('upwlantern', x + 2.3, y + 2.3, .5), lamp(x + 2.3, y + 2.3, 24), meet.push([x + 2.2, y + .3]), meet.push([x - .6, y + 2.25]);
  for (let m = 0; m < 8; m++) { const a = (m + .5) / 8 * TAU; if (m % 2) put('upwbench-r-r', cos(a) * 3.55, sin(a) * 3.55, .5); else post(cos(a) * 3.7, sin(a) * 3.7); }

  for (const [name, x, y, half] of lows.sort((p, q) => p[1] + p[2] - q[1] - q[2])) s.lay(name, x + cx - half, y + cy - half);
  if (life?.n !== n) life = {n, clock: 1};
  const mine = life, people = meet.filter((_, k) => dice(`meet ${key} ${k}`) < .5), routes = [...circles.map(q => ({q})), ...arms.filter(a => a.long > ROUND + 2)];
  const moving = () => {
    const t = mine.clock, all = [], cart = (k, turn, x, y, fade = 1) => { if (fade > .03) all.push({...CART[k % CART.length](turn), x: x + cx, y: y + cy, z: 1, order: x + y + cx + cy + .3, moves: true, fade}); };
    for (const [k, {q, u, v, long}] of routes.entries()) {
      if (q) for (let m = 0, many = 2 + round(q / 5); m < many; m++) { const back = m % 2 ? -1 : 1, d = q - back * TRACK, a = back * (t * (1.5 + k * .1) / d + floor(m / 2) * TAU / ceil(many / 2)) + k; cart(m + k, a + back * PI / 2, cos(a) * d, sin(a) * d); }
      else for (let m = 0; m < 2; m++) {  // out along one track and back along the other. Carts come out of the square and go back into it
        const way = long - HUB - 1.2, w = (t * 1.3 + k * 5 + m * way) % (2 * way), goes = w < way, d = HUB + .6 + (goes ? w : 2 * way - w), e = goes ? TRACK : -TRACK;
        cart(m + k + 2, atan2(goes ? v : -v, goes ? u : -u), u * d - v * e, v * d + u * e, min(1, (goes ? w : w - way) * 1.5, ((goes ? way : 2 * way) - w) * 1.5));
      }
    }
    const walk = (who, x, y, goes) => all.push({name: `upw-dwarf-${who % 4}-${goes ? floor(t * 5 + who) % 2 : 0}`, x: x + cx - .5, y: y + cy - .5, z: 1, order: x + y + cx + cy, moves: true, fade: 1});
    for (const [k, [x, y]] of people.entries()) { const goes = k % 3 === 0, w = t * .3 + k * 2; walk(k, x + (goes ? sin(w) * .7 : 0), y + (goes ? cos(w * .8) * .3 : 0), goes); if (k % 3 === 1) walk(k + 1, x + .55, y - .15, false); }
    for (let k = 0; k < 5; k++) { const d = 3.1 + k % 2 * .35, a = (k % 2 ? 1 : -1) * t * .13 + k * 1.3; walk(k, cos(a) * d, sin(a) * d, true); }  // round the square
    const train = trainAt(t, half + 4 * CAR), cars = coaches(plan.hung ? 'futuristic' : 'default');
    if (train) for (let k = 0; k < 4; k++) {
      const [d, way] = train, x = cx + d + way * (1.5 - k) * CAR, fade = clear(n, x, pass);
      if (fade > .03) all.push({...cars[k ? k < 3 ? 'middle' : 'back' : 'front'](way > 0 ? 0 : PI), x, y: pass, z: FLOOR, order: ORDER.train + (x - cx) * .01, moves: true, fade});
    }
    return all;
  };
  const tile = (u, v) => { const a = (u - s.left) / 16, b = (v - s.top) / 8; return [(a + b) / 2 - cx, (b - a) / 2 - cy]; }, wet = (u, v) => deep(...tile(u, v));
  let more = null;
  const make = () => {
    const [l, t, right, b] = s.bounds, start = ({u, v}) => { for (let y = v; y < v + 300; y += 4) if (wet(u, y) > .1) return round(y - 8 - min(34, (y - v) * .2)); return null; };
    const spot = () => { for (let k = 0; k < 20; k++) { const u = l + r() * (right - l), v = t + r() * (b - t), [x, y] = tile(u, v); if (wet(u, v) > .7 && wet(u, v - 60) > .4 && clear(n, x + cx, y + cy) > .6) return [u, v]; } return null; };
    return [mirrors(s, [standing(s)], start, (u, v) => wet(u, v) > .08), mist(s, wet), drops(54, 1700, spot), embers(s)];
  };
  return {step(dt) { mine.clock += dt; }, moving: now => { more ??= make(), more[2].much = surge(s.clock, now); return [...more, ...moving()]; }};
}
export default {...some(meadow, 'link building'), plots, many: SQUARE, one: ['upwrotunda', 'upwbeacon', 'upwcrystal', ...SQUARE], low: LOW, center: 'upwdc', ground};
