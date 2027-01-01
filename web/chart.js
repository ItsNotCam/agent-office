// Charts the land of a map, whose cities are already in their places: the railway through them, the streets, the trees and how the land lies. It needs
// nothing of the page, as a worker does this.
import {biome} from './biomes.js';
import {far, toPx, toTile} from './dice.js';
import {hills, rng, survey} from './ground.js';
import {even, plan} from './railway.js';

export const PAD = [420, 300];  // pixels of land around it all
export const HALL = 1.38;  // how far each of the data center's halls is from its middle

// How far a street gets from its middle before it meets the railway. A ring road only has a gap there.
function untilTrack(line, free, ring) {
  if (ring) return line.filter(free);
  let a = line.length >> 1, b = a;
  while (a > 0 && free(line[a - 1])) a--;
  while (b < line.length - 1 && free(line[b + 1])) b++;
  return line.slice(a, b + 1);
}
// Whether any of these points is less than `r` tiles from a spot, asking only those in the squares around it.
function near(points, r) {
  const squares = new Map(), key = (x, y) => Math.floor(x / r) * 1e5 + Math.floor(y / r);
  for (const p of points) { const k = key(p[0], p[1]), had = squares.get(k); had ? had.push(p) : squares.set(k, [p]); }
  return (x, y) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of squares.get(key(x, y) + i * 1e5 + j) ?? []) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < r * r) return true;
    return false;
  };
}
// Trees wherever there's a gap between a city's houses, as [name, x, y].
function trees(c, rail, dc, tracks, tree) {
  const r = rng(`${c.key} trees`), out = [], paved = near(c.streets.flat().filter((_, n) => n % 3 === 0), 1);
  const taken = (x, y) => c.plots.some(q => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < 1.95) || paved(x, y);
  const railed = p => tracks(...p) || rail.stops.some(t => far([t.x, t.y], p) < 3.2) || rail.bores.some(b => far([b.x, b.y], p) < b.r) || far([dc.x, dc.y], p) < 6;
  for (let n = 0; n < 160 && out.length < 4 + c.used.length; n++) {
    const a = r() * 6.29, d = Math.sqrt(r()) * (c.ext + 2.2), x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (taken(x, y) || railed([c.x + x, c.y + y])) continue;
    const name = tree(r);  // or nothing, where nothing grows
    if (name) out.push([name, c.x + x, c.y + y]);
  }
  return out;
}
// A city's streets, before the railway cuts any off, from its own middle. The third is a ring road, which only a larger city has.
export const roads = ({streets, used, ext}) => streets.slice(0, used.length < 12 ? 2 : 3).map((line, n) => line.filter(p => Math.hypot(...p) < ext + (n === 2 ? 1.6 : 3.4)));
export const YARD = 2.75, SQUARE = 4.7;  // how far the paving reaches round a building, and round the data center
export const paving = (x, y, mid, until) => [x, y, Math.hypot(x - mid[0], y - mid[1]) < until ? 1.5 : .3];  // and round a spot on a street, which is only a track further out
export const until = c => c.ext + 1.9;
export const levels = ({all, dc}) => [...all.map(c => [c.x, c.y, c.ext + 3, c.level]), [dc.x, dc.y, 6, dc.level]];
// The river, from the left edge of the map to the right, as [x, y, how wide to either side]. It takes the easiest way: across the middle, through the gaps
// between the cities that are wide enough, round the mountains, and with little of it along the railway. `from` and `to` are how far down it comes in and goes out, and `spots` what's paved.
const ROOM = 5.5, STRAY = 130;  // tiles from the middle of the river to the nearest paving, where there's that much, and pixels up or down that it would rather not go to get by
function flow([left, top, right, bottom], [from, to], spots, {line, stops, bores}) {
  const U = 24, V = 12, cols = Math.ceil((right - left) / U) + 1, rows = Math.ceil((bottom - top) / V) + 1, cells = cols * rows, rough = hills('river', 5), tiles = Array.from({length: cells}, (_, k) => toTile(left + k % cols * U, top + Math.floor(k / cols) * V));
  const away = (x, y, u, v) => Math.sqrt((x - u) * (x - u) + (y - v) * (y - v)), free = new Float32Array(cells).fill(ROOM), cost = new Float32Array(cells);
  const round = (x, y, r, tell) => {  // every spot less than `r` tiles away
    const [u, v] = toPx(x, y), i0 = Math.max(0, Math.ceil((u - r * 22.7 - left) / U)), i1 = Math.min(cols - 1, Math.floor((u + r * 22.7 - left) / U)), j0 = Math.max(0, Math.ceil((v - r * 11.4 - top) / V)), j1 = Math.min(rows - 1, Math.floor((v + r * 11.4 - top) / V));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * cols + i, d = away(x, y, tiles[k][0], tiles[k][1]); if (d < r) tell(k, d); }
  };
  for (const [x, y, r] of spots) round(x, y, r + ROOM, (k, d) => { free[k] = Math.min(free[k], d - r); });
  for (let k = 0; k < cells; k++) {
    const aside = (Math.floor(k / cols) * V + top - from - (to - from) * (k % cols) / cols) / STRAY;
    cost[k] = 1 + rough(...tiles[k]) * 1.5 + aside * aside + (ROOM - free[k]) * .3 + Math.max(0, 3.2 - free[k]) * 40;
  }
  for (const [n, [x, y]] of line.entries()) if (n % 6 === 0) round(x, y, 2, k => { cost[k] = Math.max(cost[k], 6); });
  const shut = [...bores.map(b => [b.x, b.y, b.r + 3]), ...stops.map(s => [s.x, s.y, 5])];  // by a platform there can't be a bridge
  for (const [x, y, r] of shut) round(x, y, r, k => { cost[k] += 200; });
  for (const s of stops) round(s.x, s.y, 7, k => { cost[k] += 4; });

  // Dijkstra's shortest way, with those still to go through in buckets of about the same length.
  const row = v => Math.max(0, Math.min(rows - 1, Math.round((v - top) / V))), start = row(from) * cols, end = row(to) * cols + cols - 1;
  const long = new Float32Array(cells).fill(Infinity), back = new Int32Array(cells).fill(-1), todo = [[start]];
  long[start] = 0;
  for (let n = 0; n < todo.length && back[end] < 0; n++) for (const k of todo[n] ?? []) {
    if (Math.floor(long[k]) < n) continue;  // there was a shorter way to it
    const i = k % cols, j = Math.floor(k / cols);
    for (const [a, b, d] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) {
      const u = i + a, v = j + b, q = v * cols + u, now = long[k] + d * (cost[k] + cost[q]) / 2;
      if (u >= 0 && v >= 0 && u < cols && v < rows && now < long[q]) long[q] = now, back[q] = k, (todo[Math.floor(now)] ??= []).push(q);
    }
  }
  const way = [];
  for (let k = end; k >= 0; k = back[k]) way.push([...tiles[k]]);
  // Its corners are rounded off, but never into where it can't be.
  const close = near(way, 9), by = spots.filter(([x, y]) => close(x, y)), room = (x, y) => { let d = ROOM; for (const [u, v, r] of by) if (Math.abs(x - u) < d + r) d = Math.min(d, away(x, y, u, v) - r); return d; };
  const fits = ([x, y]) => room(x, y) > 3 && !shut.some(([u, v, r]) => away(u, v, x, y) < r);
  for (let n = 0; n < 16; n++) for (let k = 1; k < way.length - 1; k++) {
    const to = [0, 1].map(i => way[k][i] * .4 + (way[k - 1][i] + way[k + 1][i]) * .3);
    if (fits(to) || !fits(way[k])) way[k] = to;
  }
  return even(way.reverse(), .3, false).map(([x, y], k) => [x, y, Math.max(.5, Math.min(1 + Math.sin(k * .07) * .3, room(x, y) - 2.3))]);
}
// How far from its middle the line keeps away from a city of its kind, or null where the buildings alone say so: see `keep` of `towns` in docs/BIOMES.md.
export const keeper = (all, key) => all.some(c => c.set) || [undefined, ...all.map(c => c.kind)].some(kind => biome(key, kind).towns.keep) ? c => biome(key, c.kind).towns.keep?.(c) ?? (c.set ? c.ext : null) : null;
// Everything else about it: the railway, the streets, the land, and each city's trees and the ways its cars go. It pauses between its parts, so that a
// page without a worker can go on. `map` has where the cities are, their data center and the edges.
export function* lay(map) {
  const {all, dc, edges: [l, t, r, b], origin, area, biome: key} = map, {shape, shore, lift, aloft, float, sunk, cut, river: flows, fields, bores: kept} = biome(key).land, {ground} = biome(key), rail = yield* plan(all, dc, keeper(all, key));
  if (kept) rail.bores = kept(rail.bores, levels(map));
  const {line, stops, bores} = rail;
  yield;
  const close = (p, x, y, r) => (p[0] - x) ** 2 + (p[1] - y) ** 2 < r * r, track = near(line.filter((_, n) => n % 6 === 0), 1.5);
  const free = p => !track(p[0], p[1]) && !bores.some(b => close(p, b.x, b.y, b.r + .6));
  const streets = all.flatMap(c => roads(c).map((line, n) => ({key: c.key, mid: [c.x, c.y], until: until(c), points: untilTrack(line.map(([x, y, rise]) => [c.x + x, c.y + y, ...rise ? [rise] : []]), free, n === 2)})));
  const yard = (key, x, y, r, rise = 0) => Object.assign([x, y, r], {key, rise});
  const yards = [...all.flatMap(c => c.plots.map(q => yard(c.key, c.x + q.x, c.y + q.y, YARD, q.rise))), yard(null, dc.x, dc.y, SQUARE), ...stops.map(s => yard(s.key, s.x - s.dir[0], s.y - s.dir[1], 1.7))];
  // What has to be level for each city: its yards, the track along its platforms, and its streets with the paving along them.
  const along = s => [-24, -18, -12, -6, 0, 6, 12, 18, 24].map(k => [...line[(Math.round(s.at / rail.step) + k + line.length) % line.length], .6]);
  // What lies higher or lower than its city, as in a crater, is level by itself.
  const pads = [...all, {...dc, key: null}].flatMap(({key, x, y, level, plots}) => {
    const levels = new Map([[0, []]]), lay = (spot, rise = 0) => { levels.has(rise) ? levels.get(rise).push(spot) : levels.set(rise, [spot]); };
    for (const y of yards) if (y.key === key) lay(y, y.rise);
    if (plots && !plots.length) lay([x, y, YARD]);  // it's level in the middle, whatever a biome has there
    for (const s of stops) if (s.key === key) for (const spot of along(s)) lay(spot);
    for (const s of streets) if (s.key === key) s.points.forEach(([x, y, rise], n) => { if (n % 6 === 0 || n === s.points.length - 1) lay(paving(x, y, s.mid, s.until), rise); });
    return [...levels].map(([rise, spots]) => ({level: level + rise, spots}));
  });
  yield;
  const river = flows ? flow([l - PAD[0], t - PAD[1], r + PAD[0], b + PAD[1]], [t + (b - t) * .86, t + (b - t) * .24], pads.flatMap(p => p.spots), rail) : [];
  yield;
  const land = yield* survey(area, origin, {yards, streets, rail, river, levels: levels(map), pads, biome: key, ground, shape, shore, lift, aloft, float, sunk, cut, fields, cities: all, lots: lots(map)});
  yield;
  const wild = [], tracks = near(line.filter((_, n) => n % 3 === 0), 1.9);
  for (const c of all) {
    yield;
    wild.push({trees: trees(c, rail, dc, tracks, biome(key, c.kind).land.tree), drives: c.streets.slice(0, c.used.length < 12 ? 2 : 3).map(line => even(line.filter(p => Math.hypot(...p) < c.ext + 1.4), .2, false).map(([x, y]) => [c.x + x, c.y + y])).filter(line => line.length > 30)});
  }
  for (const s of rail.stops) delete s.city;  // only the way was planned with it
  return {rail, land, wild};
}
// Where every building stands, to pave and shade the ground around it: {key, x, y, name, up}, with x, y the tile its sprite stands on.
function lots({all, dc, biome: land}) {
  const hall = (key, x, y, kind) => ({key, x: x - 1.5, y: y - 1.5, name: biome(land, kind).city.center, up: 42});
  return [...all.flatMap(c => [
    ...c.used.map(q => ({key: c.key, x: c.x + q.x - 1.5, y: c.y + q.y - 1.5, name: q.tall ? `${q.style}-base` : q.name, up: q.tall ? 14 + q.tall * 11 : 18})), ...c.hut ? [hall(c.key, c.x + c.hut[0], c.y + c.hut[1], c.kind)] : [],
  ]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => hall(null, dc.x + a * HALL, dc.y + b * HALL))];
}
// The same land with the streets of the cities in `awake` brighter, and with a beam for trains that are `hung` from one in place of the track.
export const wake = (land, awake, hung = false) => ({...land, awake, hung, yards: land.yards.map(y => Object.assign([y[0], y[1], y[2], y.key === null || awake.has(y.key)], {key: y.key})), streets: land.streets.map(s => ({...s, awake: awake.has(s.key)}))});
