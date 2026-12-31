// Charts the land of a map, whose cities are already in their places: the railway through them, the streets, the trees and how the land lies. It needs
// nothing of the page, as a worker does this.
import {biome} from './biomes.js';
import {far, toTile} from './dice.js';
import {rng, survey} from './ground.js';
import {band, even, plan} from './railway.js';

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
export const levels = ({all, dc}) => [...all.map(c => [c.x, c.y, c.ext + 3, c.level]), [dc.x, dc.y, 6, dc.level]];
// Everything else about it: the railway, the streets, the land, and each city's trees and the ways its cars go. It pauses between its parts, so that a
// page without a worker can go on. `map` has where the cities are, their data center and the edges.
export function* lay(map) {
  const {all, dc, edges: [l, t, r, b], origin, area, biome: key} = map, {shape, lift, sunk, cut, river: flows, fields, bores: kept, tree} = biome(key).land, rail = yield* plan(all, dc);
  if (kept) rail.bores = kept(rail.bores, levels(map));
  const {line, stops, bores} = rail;
  yield;
  const course = [...Array(91)].map((_, k) => toTile(l - PAD[0] + (r - l + 2 * PAD[0]) * k / 90, t + (b - t) * (.86 - k / 90 * .62) + Math.sin(k / 90 * 11 + 1) * 60));
  const banks = [...all.map(c => [c.x, c.y, c.ext + 5.5]), [dc.x, dc.y, 8], ...stops.map(s => [s.x, s.y, 7]), ...bores.map(b => [b.x, b.y, b.r + 3])];
  const river = flows ? even(band(course, banks, 120), .3, false).map(([x, y], k) => [x, y, 1 + Math.sin(k * .07) * .3]) : [];
  const close = (p, x, y, r) => (p[0] - x) ** 2 + (p[1] - y) ** 2 < r * r, track = near(line.filter((_, n) => n % 6 === 0), 1.5);
  const free = p => !track(p[0], p[1]) && !bores.some(b => close(p, b.x, b.y, b.r + .6));
  const streets = all.flatMap(c => c.streets.slice(0, c.used.length < 12 ? 2 : 3).map((line, n) => {
    const ring = n === 2, near = line.filter(p => Math.hypot(...p) < c.ext + (ring ? 1.6 : 3.4)).map(([x, y]) => [c.x + x, c.y + y]);
    return {key: c.key, mid: [c.x, c.y], until: c.ext + 1.9, points: untilTrack(near, free, ring)};
  }));
  const yard = (key, x, y, r) => Object.assign([x, y, r], {key});
  const yards = [...all.flatMap(c => c.plots.map(q => yard(c.key, c.x + q.x, c.y + q.y, 2.75))), yard(null, dc.x, dc.y, 4.7), ...stops.map(s => yard(s.key, s.x - s.dir[0], s.y - s.dir[1], 1.7))];
  yield;
  const land = yield* survey(area, origin, {yards, streets, rail, river, levels: levels(map), biome: key, shape, lift, sunk, cut, fields});
  land.lots = lots(map);
  yield;
  const wild = [], tracks = near(line.filter((_, n) => n % 3 === 0), 1.9);
  for (const c of all) {
    yield;
    wild.push({trees: trees(c, rail, dc, tracks, tree), drives: c.streets.slice(0, c.used.length < 12 ? 2 : 3).map(line => even(line.filter(p => Math.hypot(...p) < c.ext + 1.4), .2, false).map(([x, y]) => [c.x + x, c.y + y])).filter(line => line.length > 30)});
  }
  for (const s of rail.stops) delete s.city;  // only the way was planned with it
  return {rail, land, wild};
}
// Where every building stands, to pave and shade the ground around it: {key, x, y, name, up}, with x, y the tile its sprite stands on.
function lots({all, dc, biome: kind}) {
  const {center} = biome(kind).city, hall = (key, x, y) => ({key, x: x - 1.5, y: y - 1.5, name: center, up: 42});
  return [...all.flatMap(c => [
    ...c.used.map(q => ({key: c.key, x: c.x + q.x - 1.5, y: c.y + q.y - 1.5, name: q.tall ? `${q.style}-base` : q.name, up: q.tall ? 14 + q.tall * 11 : 18})), hall(c.key, c.x + c.hut[0], c.y + c.hut[1]),
  ]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => hall(null, dc.x + a * HALL, dc.y + b * HALL))];
}
// The same land with the streets of the cities in `awake` brighter.
export const wake = (land, awake) => ({...land, awake, yards: land.yards.map(y => Object.assign([y[0], y[1], y[2], y.key === null || awake.has(y.key)], {key: y.key})), streets: land.streets.map(s => ({...s, awake: awake.has(s.key)}))});
