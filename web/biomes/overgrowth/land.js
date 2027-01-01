// How the overgrown city lies and how its map is painted. It's one city from edge to edge: a grid of streets, a ruin on nearly every block, towers further back, and the settlements in the midst of
// it, each on a plot of its own. A street or two has flooded, a motorway stands broken over the roofs, and the railway goes over all of it on rusty legs.
import {WHERE} from '../../atlas.js';
import {hills, rgb, rng} from '../../ground.js';
import {some} from '../../some.js';
import * as meadow from '../meadow/land.js';
import {layout, within} from './kinds.js';
import {FLOOD, INKS, PAVING, STREET, coarse, hash, pick} from './soil.js';

const {abs, floor, hypot, max, min, round, sin} = Math;
const BLOCK = 5.3, ROAD = 1.45, KERB = .3;  // tiles from one street to the next, how wide a street is, and the pavement along it
const inside = v => (v % BLOCK + BLOCK) % BLOCK;
const spread = all => [min(...all), max(...all)];

// ---------- the lie of it ----------

export function lie(g, {clear, rise, pond, green, mean}, {cities}) {
  const {cells, X, Y} = g, dull = hills('overgrown ground', 8), dry = hills('overgrown grass', 4), rag = hills('overgrown rags', 1.4), canals = floods(X, Y, cities), wet = new Float32Array(cells);
  for (let k = 0; k < cells; k++) {
    const x = X[k], y = Y[k];
    rise[k] = mean(x, y), pond[k] = -9;
    let off = 9;
    for (const [way, at, bend] of canals) off = min(off, abs((way ? x : y) - at - .5 * sin((way ? y : x) / 5 + bend)) - 1.5 + (rag(x, y) - .5) * 1.1);
    off = max(off, 2.2 - clear[k]);  // it dries up before a settlement
    wet[k] = off;
    green[k] = off < 0 ? FLOOD + .1 + min(2, -off * 2) : (dull(x, y) - .5) * 5 + (dry(x, y) - .5) * 4 + (rag(x, y) - .5) * 1.4 - .1;
  }
  return {flood: wet, towns: cities.map(({x, y, kind, size, key}) => ({x, y, kind, size, key}))};
}
// The streets that have flooded, as [whether it runs along y, where, how it bends]: those that keep off the settlements the most.
function floods(X, Y, cities) {
  let [l, r, t, b] = [1e9, -1e9, 1e9, -1e9];
  for (let k = 0; k < X.length; k += 7) l = min(l, X[k]), r = max(r, X[k]), t = min(t, Y[k]), b = max(b, Y[k]);
  return [0, 1].map(way => {
    const [from, to] = way ? [l, r] : [t, b], mid = (from + to) / 2, wide = to - from;
    let best = null;
    for (let n = floor(from / BLOCK); n * BLOCK < to; n++) {
      const at = n * BLOCK + ROAD / 2, cut = cities.filter(c => abs((way ? c.x : c.y) - at) < layout(c.kind, c.size).half + 2.5).length, cost = cut * 3 + abs(at - mid) / wide * 9;
      if (!best || cost < best[3]) best = [way, at, n, cost];
    }
    return best;
  });
}

// ---------- its streets ----------

// One grid from edge to edge, cracked, with grass coming through. Round each settlement goes a street of its own, and one lies between its houses and its great building.
function* paved(land, take) {
  const {W, H, tile, field, flood, towns} = land, flat = take(Uint8Array, W * H), [x0, y0] = tile(0, 0), crack = hills('overgrown cracks', 1.5), grown = hills('overgrown streets', 2.6), {slab, pale, kerb, tar, line, crack: gap, worn} = STREET;
  const near = towns.map(c => ({c, ...layout(c.kind, c.size), at: land.at(c.x, c.y)}));
  for (let v = 0; v < H; v += 2) {
    const by = near.filter(t => abs(t.at[1] - v) < (t.half + 2) * 16);
    for (let u = 0; u < W; u += 2) {
      const x = x0 + (u + 1) / 32 + (v + 1) / 16, y = y0 - (u + 1) / 32 + (v + 1) / 16, q = v * W + u, i = u >> 1, j = v >> 1;
      if (field(flood, u, v) < .1) continue;
      // `road` is how far a spot is into a street from its nearer side, and below 0 how far off it.
      let road, mid = 9, along = 0, plot = false;
      const t = by.find(t => within(t.c, x, y, ROAD));
      if (t) {
        const a = x - t.c.x, b = y - t.c.y, m = max(abs(a), abs(b)), d = max(a, b) - t.street, wide = 1;
        plot = true, road = m > t.half ? min(m - t.half, t.half + ROAD - m) : wide - abs(d), along = abs(a) > abs(b) ? b : a;
        if (m <= t.half && max(a, b) < t.street - wide) road = -9;
        mid = m > t.half ? 9 : d;
      }
      else {
        const a = inside(x), b = inside(y), p = min(a, ROAD - a), o = min(b, ROAD - b);
        road = max(p, o), mid = p > o ? a - ROAD / 2 : b - ROAD / 2, along = p > o ? y : x;
        if (p > -.2 && o > -.2) mid = 9;
      }
      const wild = grown(x, y) * .75 + hash(i >> 1, j) * .25, split = abs(crack(x, y) - .5);
      let ink = 0;
      if (road > 0) ink = wild > .69 ? 0 : split < .013 ? gap : abs(mid) < .05 && inside(along * 3) > 2 && wild < .55 ? line : wild > .5 || hash(i, j) < .04 ? worn : tar;
      else if (road > -KERB) ink = wild > .6 ? 0 : road > -.08 ? kerb : hash(i >> 1, j >> 1) < .3 ? pale : slab;
      else if (plot && road > -9) ink = wild > .47 ? 0 : hash(i >> 2, j >> 1) < .3 ? pale : slab;
      if (ink) flat[q] = flat[q + 1] = flat[q + W] = flat[q + W + 1] = ink;
    }
    if (v % 100 === 98) yield;
  }
  return flat;
}

// The same from right above, for those on the train: `c` has a tile for its unit.
export function streets(c, {X, Y, flood, towns}) {
  let [l, r, t, b] = [1e9, -1e9, 1e9, -1e9];
  for (let k = 0; k < X.length; k += 7) l = min(l, X[k]), r = max(r, X[k]), t = min(t, Y[k]), b = max(b, Y[k]);
  const dice = rng('streets from above'), box = (ink, x, y, X, Y) => { c.fillStyle = ink, c.fillRect(x, y, X - x, Y - y); }, css = ([p, q, r]) => `rgb(${p},${q},${r})`, [tar, , kerb, road, line] = [...PAVING[0], ...PAVING[1]].map(h => css(rgb(h)));
  const lanes = (from, to, one) => { for (let n = floor(from / BLOCK); n * BLOCK < to; n++) one(n * BLOCK); };
  const strips = (e, ink) => { lanes(l, r, x => box(ink, x - e, t, x + ROAD + e, b)), lanes(t, b, y => box(ink, l, y - e, r, y + ROAD + e)); };
  strips(KERB, tar), strips(.08, kerb), strips(0, road);
  c.lineWidth = .07, c.strokeStyle = line, c.setLineDash([.6, .5]), c.beginPath();
  lanes(l, r, x => { c.moveTo(x + ROAD / 2, t), c.lineTo(x + ROAD / 2, b); }), lanes(t, b, y => { c.moveTo(l, y + ROAD / 2), c.lineTo(r, y + ROAD / 2); }), c.stroke(), c.setLineDash([]);
  for (const n of towns) { const {half, street} = layout(n.kind, n.size), e = half + ROAD; box(road, n.x - e, n.y - e, n.x + e, n.y + e), box(tar, n.x - half, n.y - half, n.x + half, n.y + half), box(road, n.x - half, n.y + street - 1, n.x + street + 1, n.y + street + 1), box(road, n.x + street - 1, n.y - half, n.x + street + 1, n.y + street + 1); }
  // Cracks, and then holes that the grass has made: whatever is wiped out here shows the ground.
  c.strokeStyle = '#2f312b', c.lineWidth = .05, c.beginPath();
  const area = (r - l) * (b - t);
  for (let n = 0; n < area * .5; n++) { let [x, y] = [l + dice() * (r - l), t + dice() * (b - t)]; c.moveTo(x, y); for (let k = 0; k < 4; k++) c.lineTo(x += (dice() - .5) * 1.1, y += (dice() - .5) * 1.1); }
  c.stroke(), c.globalCompositeOperation = 'destination-out', c.fillStyle = '#000';
  for (let n = 0; n < area * 2.2; n++) { const s = .06 + dice() ** 3 * .75; c.beginPath(), c.ellipse(l + dice() * (r - l), t + dice() * (b - t), s, s * (.4 + dice() * .6), dice() * 3, 0, 7), c.fill(); }
  for (let k = 0; k < X.length; k++) if (flood[k] < .2) c.beginPath(), c.arc(X[k], Y[k], .45, 0, 7), c.fill();
  c.globalCompositeOperation = 'source-over';
}

// ---------- the railway ----------

// A line on legs, put up when the streets had already gone: girders red with rust, moss on the sleepers, and creepers down its sides.
function* railway(land, {spot, glow, pack}) {
  const {field, over, run, natural, line} = land, N = line.length, inks = list => list.map(h => pack(rgb(h)));
  const RUST = inks([0x3a2019, 0x5a3122, 0x7a452e, 0x97603f]), LEG = inks([0x3a3d3d, 0x515450, 0x6b6d63, 0x878678]), LEAF = inks([0x243a22, 0x365127, 0x4d6b2e, 0x6c8738]), BED = inks([0x33302a, 0x443f33, 0x3f4a2a]);
  const place = (n, side) => { const m = floor(n), f = n - m, [a, b] = over(m, side), [c, d] = over((m + 1) % N, side), z = run[m] + (run[(m + 1) % N] - run[m]) * f, u = a + (c - a) * f, v = b + (d - b) * f; return [round(u) & ~1, round(v - z) & ~1, round(z - natural[m]), field(glow, u, v)]; };
  const dab = (u, v, ink, f) => { spot(u, v, ink, f), spot(u + 1, v, ink, f), spot(u, v + 1, ink, f), spot(u + 1, v + 1, ink, f); };
  for (const far of [true, false]) {
    for (let n = 0; n < N; n += .25) {
      const m = floor(n), front = over(m, .5)[1] >= over(m, -.5)[1] ? 1 : -1, side = far ? -front : front, [u, v, high, f] = place(n, side * .42), k = round(n * 4);
      if (high > 5 && m % 14 < 2) for (let y = 4; y < high + 2; y += 2) dab(u, v + y, hash(k >> 1, y >> 2) < (y > high - 8 ? .7 : .22) ? LEAF[1 + (hash(k, y) > .5)] : LEG[far ? 0 : m % 14 ? 1 : 3], f);
      if (far) continue;
      const deep = min(8, high), hang = hash(m >> 2, 5) < .4 ? 4 + hash(m, 6) * 14 : hash(m, 7) * 5;
      for (let y = 0; y < max(deep, min(high, hang)); y += 2) {
        const leaf = y < hang && hash(k, y + 9) < .8 && (y > 1 || hash(m, 8) < .5);
        if (leaf) dab(u, v + y, LEAF[1 + floor(hash(k >> 1, y) * 3)], f);
        else if (y < deep && (y < 2 || y >= 6 || (m + (y >> 1)) % 4 === 0)) dab(u, v + y, RUST[y < 2 ? 3 : y >= 6 ? 1 : 2], f);
      }
    }
    if (!far) continue;
    yield;
    for (let n = 0; n < N; n += .25) {
      const m = floor(n);
      for (let w = -.42; w <= .42; w += .06) { const [u, v, , f] = place(n, w), moss = hash(m >> 1, round(w * 8)); dab(u, v, moss < .3 ? LEAF[1 + (hash(m, round(w * 16)) > .6)] : m % 3 ? BED[moss > .8 ? 2 : 1] : BED[0], f); }
      if (n % 256 === 0) yield;
    }
    for (let n = 0; n < N; n += .25) for (const w of [-.2, .2]) { const [u, v, , f] = place(n, w); if (hash(floor(n / 3), 11) > .12) spot(u, v, RUST[3], f), spot(u + 1, v, RUST[3], f); }
  }
}

// ---------- what stands on it ----------

const row = (name, n) => Array.from({length: n}, (_, k) => `${name}${k}`);
const RUINS = row('ruin', 9), TOWERS = row('tower', 6), TREES = [...row('tree', 5), 'pine0', 'tree1', 'pine1', 'bloom0', 'tree4', 'bloom1'], COPSE = row('copse', 3), CARS = row('car', 4), MARKS = ['lean', 'church', 'wheel', 'toppled'], DECKS = ['deck1', 'deck0', 'deck2'];
const SMALL = [...TREES, ...COPSE, ...CARS, 'dead', 'bush0', 'bush1', 'straw0', 'straw1', 'fern', 'reeds', 'boat', 'heap0', 'heap1', 'heap2', 'bus', 'truck', 'lamp', 'signal', 'board', 'shelter', 'crane', 'box0', 'mesh', 'hole'];
export const GROWS = [...new Set([...row('ruin', 27), ...row('tower', 18), ...MARKS, ...DECKS, ...SMALL])].map(n => `og-m-${n}`);

const kept = new WeakMap();  // those on the train see the same, which shapes.js builds
export function* scatter(land) {
  if (!kept.has(land)) kept.set(land, yield* scattered(land));
  return [...kept.get(land)];
}
function* scattered(land) {
  const {W, H, tile, at, field, rise, flood, run, line, over, towns} = land, r = rng('overgrown city'), tall = hills('how tall', 10), bare = hills('open ground', 7), all = [], one = list => list[floor(r() * list.length)];
  const corners = [tile(0, 0), tile(W, 0), tile(0, H), tile(W, H)], [left, right] = spread(corners.map(c => c[0])), [top, bottom] = spread(corners.map(c => c[1]));
  // What has to be seen, by strips 32 wide, as [u, how far down it is on the page, and on the ground]: the railway, and all of each settlement.
  const seen = new Map(), show = (u, v, foot) => { const k = u >> 5; (seen.get(k) ?? seen.set(k, []).get(k)).push([u, v, foot]); }, rail = [];
  for (let n = 0; n < line.length; n += 4) { const [u, v] = over(n, 0); show(u, v - run[n] - 6, -1), show(u, v - run[n] + 8, -1), n % 8 || rail.push(line[n]); }
  for (const c of towns) {
    const {half, big, long} = layout(c.kind, c.size);
    for (let a = -half; a <= half; a += 1) for (let b = -half; b <= half; b += 1) { const [u, v] = at(c.x + a, c.y + b), z = field(rise, u, v); show(u, v - z, v), show(u, v - z - (max(a, b) < big + long / 2 ? 24 : 56), v); }
  }
  const hides = (u, v, name) => {
    const [, , w, h, ax, ay] = WHERE[`og-m-${name}`], l = u - ax + 5, R = u - ax + w - 5, t = v - field(rise, u, v) - ay + 6;
    for (let k = l >> 5; k <= R >> 5; k++) if (seen.get(k)?.some(([a, b, foot]) => a > l && a < R && b > t && b < t + h && foot < v)) return true;
    return false;
  };
  const put = (x, y, name, sure = false) => {
    const [u, v] = at(x, y);
    if (u < -60 || u > W + 60 || v < 0 || v > H + 150 || (!sure && hides(u, v, name))) return false;
    return all.push([u, v, `og-m-${name}`, u >= 0 && u < W && v >= 0 && v < H ? field(rise, u, v) : 0]), true;
  };
  const free = (x, y, room) => {
    const [u, v] = at(x, y);
    return !towns.some(c => within(c, x, y, ROAD + room)) && !(u >= 0 && v >= 0 && u < W && v < H && field(flood, u, v) < room * .7) && !rail.some(([a, b]) => abs(a - x) < room + .7 && abs(b - y) < room + .7);
  };
  const taken = new Set(), half = (BLOCK - ROAD) / 2, spot = i => i * BLOCK + ROAD + half, [i0, i1] = [floor(left / BLOCK), right / BLOCK], [j0, j1] = [floor(top / BLOCK), bottom / BLOCK];
  const page = (x, y) => { const [u, v] = at(x, y); return [u / W, v / H]; }, shown = (x, y, rim) => { const [u, v] = page(x, y); return u > rim && u < 1 - rim && v > rim + .06 && v < 1 - rim; };
  // The motorway first, in one line of blocks: piece after piece, and a gap where one has come down.
  for (let n = 0, best = null; n < 60; n++) {
    const i = i0 + floor(r() * (i1 - i0)), j = j0 + floor(r() * (j1 - j0)), had = [];
    let x = i * BLOCK;
    for (let k = 0; k < 5; k++) {
      const name = DECKS[k % 3], long = WHERE[`og-m-${name}`][2] / 18.5, a = x + long / 2, b = spot(j), [u, v] = at(a, b);
      if (shown(a, b, .06) && [0, .25, .5, .75, 1].every(f => free(x + long * f, b, 2)) && !hides(u, v, name)) had.push([a, b, name, x, long]);
      x += long + .5;
    }
    if (had.length > (best?.length ?? 0)) best = had;
    if (n === 59) for (const [a, b, name, from, long] of best ?? []) { put(a, b, name, true); for (let q = floor(from / BLOCK); q <= (from + long) / BLOCK; q++) taken.add(`${q},${j0 + round((b - spot(j0)) / BLOCK)}`); }
  }
  // Then what the city was known for, each on two by two blocks.
  for (const name of MARKS) for (let n = 0; n < 260; n++) {
    const i = i0 + floor(r() * (i1 - i0)), j = j0 + floor(r() * (j1 - j0)), x = spot(i) + BLOCK / 2, y = spot(j) + BLOCK / 2, four = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(String);
    if (!shown(x, y, .1) || four.some(k => taken.has(k)) || !free(x, y, 3.4) || !put(x, y, name)) continue;
    four.forEach(k => taken.add(k));
    for (const [a, b] of [[-4, -4], [4, -3.6], [-3.8, 4], [3.9, 3.9], [0, 4.4], [4.4, .4]]) if (free(x + a, y + b, .4)) put(x + a, y + b, one([...TREES, 'copse0', 'bush0', 'straw1']));
    break;
  }
  yield;
  // Every other block: a ruin, a tower where they stood close together, or a lot that grass and trees have taken.
  // Nothing says that they all face the same way: some stretches of the city are turned to one side, some to the other, and here and there one is as it likes.
  const ways = hills('which way', 9), turned = (name, x, y) => { const h = ways(x, y) + (r() - .5) * .5, way = h < .43 ? 1 : h > .57 ? 2 : 0; return name[0] === 't' ? `tower${+name.slice(5) + way * 6}` : `ruin${+name.slice(4) + way * 9}`; };
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      if (taken.has(`${i},${j}`)) continue;
      const x = spot(i), y = spot(j), [, v] = page(x, y), high = tall(x, y) + (v < .3 ? .16 : 0), luck = r(), open = bare(x, y);
      const list = high > .58 && luck < .62 ? [one(TOWERS), one(RUINS), one(RUINS)] : open < .43 && luck < .75 ? [] : [one(RUINS), one(RUINS), one(RUINS)];
      if (free(x, y, 1.9) && list.some(name => put(x, y, turned(name, x, y)))) { if (r() < .5 && free(x - 1.7, y + 2, .3)) put(x - 1.7, y + 2, one(['bush0', 'heap1', 'fern', 'bush1'])); continue; }
      lot(x, y, luck);
    }
    yield;
  }
  function lot(x, y, luck) {
    const kind = floor(luck * 97) % 5, rare = r() < .22, few = (list, n) => { for (let k = 0; k < n; k++) { const a = x + (r() - .5) * half * 1.8, b = y + (r() - .5) * half * 1.8; if (free(a, b, .5)) put(a, b, one(list)); } };
    if (kind === 0 && rare && free(x, y, 1.5) && put(x, y, 'crane')) return few(['heap0', 'bush0', 'heap1'], 2);
    if (kind === 1 && free(x, y, 1.3)) { put(x - .5, y - .6, 'straw0'), put(x + .7, y + .9, 'straw0'), free(x, y, 1.6) && put(x + .2, y + .2, one(['bus', 'truck', 'tree1'])); return few(['bush1', 'tree2', 'straw1'], 2); }
    if (kind === 2 && free(x, y, 1.4)) { put(x, y, one(['heap0', 'heap2'])); return few(['heap0', 'heap1', 'bush0', 'tree3', 'dead'], 3); }
    few([...COPSE, ...TREES, 'straw1', 'fern', 'bush0'], 5);
  }
  // And what's in the streets, along them and in the water.
  for (let x = left; x < right; x += 1.3) {
    for (let y = top; y < bottom; y += 1.3) {
      const a = x + r() * 1.1, b = y + r() * 1.1, luck = r(), [u, v] = at(a, b);
      if (u < 0 || v < 0 || u >= W || v >= H) continue;
      const wet = field(flood, u, v);
      if (wet < -.5) { if (luck < .1) put(a, b, luck < .07 ? 'reeds' : luck < .08 ? 'boat' : one(CARS)); continue; }
      if (wet < .6) { if (luck < .4) put(a, b, one(['reeds', 'fern', 'bush0', 'tree0', 'bush1'])); continue; }
      const p = inside(a), q = inside(b), road = p < ROAD || q < ROAD;
      if (!free(a, b, .5)) continue;
      if (!road) { if (luck < .3 && rail.some(([p, q]) => abs(p - a) + abs(q - b) < 6)) put(a, b, one(['bush1', 'fern', 'straw1', 'bush0', 'tree1', 'straw1', 'tree4', 'heap1'])); continue; }
      if (luck > .2) continue;
      put(a, b, luck < .06 ? one(CARS) : luck < .07 ? 'bus' : luck < .08 ? 'heap1' : luck < .092 ? 'lamp' : luck < .1 ? one(['signal', 'shelter', 'board']) : luck < .15 ? 'bush1' : one([...TREES, 'fern']));
    }
    yield;
  }
  return all;
}

export const towns = {across: 26, down: 26, gap: 1, level: [12, 3], plan: null, hut: false};
export const land = {shape: lie, shore: false, lift: 8, float: 30, bores: () => [], sunk: 0, cut: false, river: false, fields: false, tree: () => null};
export const paint = {
  ...some(meadow.paint, 'crops rails bridge'), inks: INKS, pick, coarse, quick: null, lights: [.9, .93, .97, 1, 1.02, 1.04, 1.06],
  paving: PAVING, dirt: 0x4a4735, grass: hex([0x3b4a2a, 0x4a5a31, 0x5f6638, 0x4a4735]), water: hex([0x24403f, 0x2c5250, 0x4f7a72]),
  scatter, grows: GROWS, streets: paved, lamps: false, railway, over: null,
};
function hex(list) { return list.map(rgb); }
