// Where the islands are, how the sea is painted and what stands on them and in it. What it takes to work out the islands is in isles.js and spots.js.
import {WHERE} from '../../atlas.js';
import {hills, rgb, rng} from '../../ground.js';
import * as isles from '../../isles.js';
import {some} from '../../some.js';
import * as meadow from '../meadow/land.js';
import {layout, within} from './kinds.js';
import {PAVING, hash, slab} from './soil.js';
import {spots} from './spots.js';

const {abs, floor, hypot, max, min, round} = Math;

// ---------- its streets ----------

// The usual ones, in sand, and round each town's houses slabs of stone that grass has come through.
function* paved(land, take, {usual}) {
  const flat = yield* usual(land, take), {W, H, tile, at, towns, pond, field, awake} = land, [x0, y0] = tile(0, 0), worn = hills('isle paving', 1.6);
  for (const c of towns) {
    const {half, long} = layout(c.kind, c.size), [u0, v0] = at(c.x, c.y), far = (half + 1) * 32, shift = awake?.has(c.key) ? PAVING[0].length : 0;
    for (let v = max(0, round(v0 - far / 2) & ~1); v < min(H - 1, v0 + far / 2); v += 2) for (let u = max(0, round(u0 - far) & ~1); u < min(W - 1, u0 + far); u += 2) {
      const q = v * W + u, x = x0 + (u + 1) / 32 + (v + 1) / 16 - c.x, y = y0 - (u + 1) / 32 + (v + 1) / 16 - c.y, rim = half + .35 - max(abs(x), abs(y));
      if (flat[q] || rim < 0 || field(pond, u, v) > -.5) continue;
      const grown = worn(x + c.x, y + c.y) * .8 + hash(u >> 2, v >> 1) * .2;
      if (max(x, y) < long - half + .5 ? grown > .74 : grown > .46 + min(.14, rim * .1)) continue;
      flat[q] = flat[q + 1] = flat[q + W] = flat[q + W + 1] = shift + slab(x + c.x, y + c.y);
    }
    yield;
  }
  return flat;
}

// ---------- the railway ----------

// A line on trestles of teak: posts in pairs with a cross between them, a beam along either side, sleepers and bright rails. On land it lies on a low bank of coral.
function* railway(land, {spot, glow, pack}) {
  const {field, over, run, natural, pond, line} = land, N = line.length, inks = list => list.map(h => pack(rgb(h)));
  const TEAK = inks([0x3d2622, 0x6b4329, 0x8d5f38, 0xb3824d]), BED = inks([0xb59a66, 0xcbb07a, 0xdcc793]), RAIL = pack(rgb(0xc9c3bb)), DARK = pack(rgb(0x16405c)), FOAM = pack(rgb(0xa3dcc4)), LEAF = inks([0x2a5e35, 0x538a40]), BLOOM = pack(rgb(0xd24a4a));
  const place = (n, side) => { const m = floor(n), f = n - m, [a, b] = over(m, side), [c, d] = over((m + 1) % N, side), z = run[m] + (run[(m + 1) % N] - run[m]) * f, u = a + (c - a) * f, v = b + (d - b) * f; return [round(u) & ~1, round(v - z) & ~1, round(z - natural[m]), field(glow, u, v), u, v]; };
  const dab = (u, v, ink, f) => { spot(u, v, ink, f), spot(u + 1, v, ink, f), spot(u, v + 1, ink, f), spot(u + 1, v + 1, ink, f); };
  for (const far of [true, false]) {
    for (let n = 0; n < N; n += .25) {
      const m = floor(n), front = over(m, .5)[1] >= over(m, -.5)[1] ? 1 : -1, side = far ? -front : front, [u, v, high, f, gu, gv] = place(n, side * .42), sea = field(pond, gu, gv) > 0, bent = m % 10, k = round(n * 4);
      if (high > 4) {
        if (bent < 1) { for (let y = 4; y < high + 2; y += 2) dab(u, v + y, TEAK[far ? 0 : n % 1 < .5 ? 2 : 1], f); if (sea) dab(u, v + high + 2, FOAM, f); }
        else if (!far && high > 9 && bent < 5) dab(u, v + 6 + 2 * floor((bent + n % 1 - 1) / 4 * (high - 8) / 2), TEAK[1], f), dab(u, v + 4 + 2 * floor((1 - (bent + n % 1 - 1) / 4) * (high - 8) / 2), TEAK[1], f);
        if (far && sea) for (let w = -2; w <= 2; w += 2) dab(u, v + high + 6 + w, DARK, f * (hash(k, w) < .6 ? 1 : .7));  // its shadow on the water
      }
      if (far) continue;
      if (high > 2) { dab(u, v, TEAK[3], f), dab(u, v + 2, TEAK[1], f); if (!sea && hash(m >> 2, 3) < .35) for (let y = 2; y < min(high, 4 + hash(m, 6) * 8); y += 2) dab(u, v + y, hash(k, y) < .16 ? BLOOM : LEAF[+(hash(k, y + 3) > .5)], f); }
      else dab(u, v, BED[0], f);
    }
    if (!far) continue;
    yield;
    for (let n = 0; n < N; n += .25) {
      const m = floor(n), [, , high] = place(n, 0), wood = high > 2;
      for (let w = -.42; w <= .42; w += .06) { const [u, v, , f] = place(n, w); dab(u, v, m % 3 === 0 && abs(w) < .36 ? TEAK[1] : wood ? TEAK[(m + floor(n % 1 * 2)) % 2 ? 2 : 3] : BED[1 + (hash(u >> 1, v) > .6)], f); }
      if (n % 256 === 0) yield;
    }
    for (let n = 0; n < N; n += .25) for (const w of [-.2, .2]) { const [u, v, , f] = place(n, w); spot(u, v, RAIL, f), spot(u + 1, v, RAIL, f); }
  }
}

// ---------- what stands there ----------

const row = (name, n) => Array.from({length: n}, (_, k) => `${name}${k}`);
const WOODS = ['jungle0', 'jungle1', 'jungle0', 'jungle1', 'banyan', 'mango', 'flame', 'bamboo', 'banana', 'palm4', 'palm0', 'screw', 'jungle1'], UNDER = ['fern', 'hibiscus', 'marigold', 'grass', 'fan', 'palm3', 'fern'], SHORE = ['palm0', 'palm1', 'palm2', 'palm4', 'palm1', 'palm2', 'palm0', 'screw', 'palm3', 'fan'];
const LOW = ['flowers', 'marigold', 'grass', 'hibiscus', 'fern'];  // right by the railway
const PLACES = ['rice', 'garden', 'chapel', 'theatre', 'pavilion', 'shrine', 'pottery', 'bungalows', 'rice', 'market', 'boathouse', 'pool'], HUTS = ['bar', 'fruit', 'fish', 'well', 'patch', 'guard'];
const BEACH = ['shade0', 'shade1', 'lounge', 'shade0', 'canoe', 'boards', 'hammock', 'fire', 'rack', 'crates', 'guard', 'lounge', 'canoe'], WILD = ['tiki', 'canoe', 'fire', 'crates', 'raft', 'grass'];
const BAY = ['yacht', 'catamaran', 'trawler', 'outrigger', 'rowboat', 'floating', 'outrigger', 'rowboat', 'yacht'], WORK = ['stilts', 'fishfarm', 'liftnet', 'stilts'], GREAT = ['ship', 'wreck', 'freighter'];
const SIGHTS = [...row('volcano', 3), ...row('karst', 8), 'heads', 'light', 'sunken', 'serpent'];
export const GROWS = [...new Set([...SIGHTS, ...WOODS, ...UNDER, ...LOW, ...SHORE, ...PLACES, ...HUTS, ...BEACH, ...WILD, ...BAY, ...WORK, ...GREAT, 'mangrove', 'buoy'])].map(n => `neo-m-${n}`);

const kept = new WeakMap();  // those on the train see the same, which shapes.js builds
export function* scatter(land) {
  if (!kept.has(land)) kept.set(land, yield* scattered(land));
  return [...kept.get(land)];
}
function* scattered(land) {
  const {W, H, tile, at, field, rise, pond, run, line, over, edge, towns, peaks, piers, ferries, sails} = land, r = rng('isles grown'), woods = hills('woods', 5), all = [], one = list => list[floor(r() * list.length)], size = name => WHERE[`neo-m-${name}`];
  // What has to be seen, by strips 32 wide, as [u, how far down it is on the page, and on the ground]: the railway, and all of each town.
  const seen = new Map(), show = (u, v, foot) => { const k = u >> 5; (seen.get(k) ?? seen.set(k, []).get(k)).push([u, v, foot]); }, rail = [];
  for (let n = 0; n < line.length; n += 4) { const [u, v] = over(n, 0); show(u, v - run[n] - 6, -1), show(u, v - run[n] + 8, -1), rail.push(line[n]); }
  for (const c of towns) {
    const {half, big, long} = layout(c.kind, c.size);
    for (let a = -half; a <= half; a += 1) for (let b = -half; b <= half; b += 1) { const [u, v] = at(c.x + a, c.y + b), z = field(rise, u, v); show(u, v - z, v), show(u, v - z - (max(a, b) < big + long / 2 ? 24 : 52), v); }
  }
  const hides = (u, v, name) => {
    const [, , w, h, ax, ay] = size(name), l = u - ax + 5, R = u - ax + w - 5, t = v - field(rise, u, v) - ay + 6;
    for (let k = l >> 5; k <= R >> 5; k++) if (seen.get(k)?.some(([a, b, foot]) => a > l && a < R && b > t && b < t + h && foot < v)) return true;
    return false;
  };
  const stands = peaks.map(p => ({x: p.x, y: p.y, r: p.wide / 22.7 * .84})), routes = [...ferries, ...sails].flatMap(way => way.filter((_, n) => n % 8 === 0));
  const put = (x, y, name, r = 0) => {
    const [u, v] = at(x, y);
    if (u < 0 || v < 0 || u >= W || v >= H || edge(u, v) < .08 || hides(u, v, name)) return false;
    if (r) stands.push({x, y, r});
    return all.push([u, v, `neo-m-${name}`, max(0, field(rise, u, v))]), true;
  };
  const deep = (x, y) => { const [u, v] = at(x, y); return u < 0 || v < 0 || u >= W || v >= H ? 9 : field(pond, u, v); };
  const open = (x, y, room) => !towns.some(c => within(c, x, y, room)) && !stands.some(s => hypot(s.x - x, s.y - y) < s.r + room) && !rail.some(([a, b]) => abs(a - x) < room + 1.5 && abs(b - y) < room + 1.5 && hypot(a - x, b - y) < room + 1.5) && field(land.clear, ...at(x, y)) > room * .7;
  const near = (x, y) => min(99, ...towns.map(c => hypot(c.x - x, c.y - y) - layout(c.kind, c.size).half * 1.2));
  for (const {name, u, v, x, y, wide} of peaks) { all.push([u, v, `neo-m-${name}`, max(0, name.startsWith('volcano') ? 0 : min(4, field(rise, u, v)))]); if (name.startsWith('volcano')) for (let k = 0; k < 46; k++) { const a = r() * 6.28, d = wide / 22.7 * (.86 + r() * .3); if (deep(x + Math.cos(a) * d, y + Math.sin(a) * d) < -.4) put(x + Math.cos(a) * d, y + Math.sin(a) * d, one([...SHORE, ...WOODS])); } }
  yield;
  const spots = Array.from({length: 2400}, () => { const u = r() * W, v = r() * H, [x, y] = tile(u, v); return {u, v, x, y, d: field(pond, u, v), by: near(x, y)}; }).filter(p => edge(p.u, p.v) > .35);
  const ring = (x, y, far, ok) => [0, 1, 2, 3, 4, 5].every(k => ok(deep(x + Math.cos(k * 1.05) * far, y + Math.sin(k * 1.05) * far)));
  // Places that people go to, where an island has room for one: farms, a chapel, a theatre.
  let many = Math.round(towns.length * 1.7), n = floor(r() * PLACES.length);
  for (const {x, y, d} of spots) { if (!many) break; if (d < -1.5 && ring(x, y, 2, q => q < -.8) && open(x, y, 1.9) && put(x, y, PLACES[n % PLACES.length], 2.1)) many--, n++; }
  // Work and ships out on the water, off the ways of the boats.
  const free = (x, y, room) => open(x, y, room) && !routes.some(([a, b]) => abs(a - x) < room + .5 && abs(b - y) < room + .5) && !piers.some(({from, to}) => [0, .5, 1].some(f => hypot(from[0] + (to[0] - from[0]) * f - x, from[1] + (to[1] - from[1]) * f - y) < room + 1.2));
  const sea = (list, most, lo, hi, room, more = () => true) => { let k = 0; for (const p of spots) { if (k >= most) break; if (p.d > lo && p.d < hi && more(p) && ring(p.x, p.y, room, q => q > .25) && free(p.x, p.y, room) && put(p.x, p.y, list[k % list.length], room)) k++; } };
  sea(WORK, 2 + towns.length * .9, .5, 2.6, 1.7, p => p.by < 9), yield;
  sea(GREAT, 3, 1.6, 9, 2.4), sea(BAY, 4 + towns.length * 2.2, .5, 3.2, 1.1, p => p.by < 7), sea(['buoy'], 8, 1.5, 9, .4), yield;
  // The beaches, the woods behind them, and mangroves where the water is shallow.
  for (let py = 0; py < H; py += 9) {
    for (let px = 0; px < W; px += 18) {
      const u = px + r() * 18, v = py + r() * 9, luck = r(), d = field(pond, u, v), [x, y] = tile(u, v);
      if (edge(u, v) < .1) continue;
      if (d > .1) { if (d < .8 && luck < .05 && open(x, y, .8) && ring(x, y, .7, q => q > 0)) put(x, y, luck < .04 ? 'mangrove' : 'rowboat', .9); continue; }
      if (d > -.45) continue;
      const by = near(x, y), grown = woods(x, y);
      if (d > -1.5) {  // the strand
        if (!open(x, y, .55)) continue;
        if (luck < .3) put(x, y, one(SHORE));
        else if (luck < (by < 6 ? .47 : .32)) put(x, y, one(by < 6 ? BEACH : WILD), .8);
        else if (luck > .95) put(x, y, one(UNDER));
        continue;
      }
      if (!open(x, y, .45)) { if (luck < .5 && open(x, y, .12)) put(x, y, one(LOW)); continue; }
      if (luck < (grown > .42 ? .72 : .3)) put(x, y, one(WOODS));
      else if (luck < .84) put(x, y, one(UNDER));
      else if (by < 3 && luck < .88) put(x, y, one(HUTS), .9);
    }
    if (py % 90 === 0) yield;
  }
  return all;
}

// The sea of isles.js, and what the towns are, for the rest of this file.
function lie(g, fields, all, quick) {
  const rest = isles.sea(g, fields, all, quick, spots), towns = all.cities.filter(c => c.kind).map(({x, y, kind, size, key}) => ({x, y, kind, size, key}));
  return () => ({...rest(), towns});
}
export const towns = {across: 26, down: 26, gap: 9, level: [9, 4], plan: null, hut: false};  // an island is low
export const land = {shape: lie, shore: true, lift: isles.HEAD, sunk: 0, cut: false, river: false, fields: false, bores: () => [], bare: isles.open, tree: () => null};
export const paint = {
  ...some(meadow.paint, 'bridge crops dirt grass rails water'), inks: isles.INKS, pick: isles.pick, coarse: isles.pick, quick: 1,
  paving: PAVING, dirt: 0xb59a66, streets: paved, lamps: false, railway, scatter, grows: GROWS, over: isles.decks,
};
