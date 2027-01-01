// How far what stands in the overgrown city reaches, for whoever flies over it: whatever is higher than a wreck, as the shapes of shapes.js are, which are higher than the pictures on the map.
import {dice} from '../../dice.js';
import {layout} from './kinds.js';
import {scatter} from './land.js';

const {ceil, cos, floor, sin} = Math, F = 13;  // sixteenths of a tile from one floor to the next
// How a tower stands: how many floors it has, and how far and which way it leans.
export function tower(seed, n) { const floors = 15 + floor(dice(seed) * 4), leans = n !== 1 && n !== 5 && dice(`${seed} leans`) < .4; return {floors, yaw: dice(seed) * 6.3, tip: leans ? .06 + dice(`${seed} far`) * .08 : 0}; }
// Its own name for each thing on the map, which its dice are rolled with.
export const seeded = (name, x, y) => `${name} ${x.toFixed(2)} ${y.toFixed(2)}`;
// Which way a picture is turned: of each building there are three, as it is and turned to either side.
const MANY = {ruin: 9, tower: 6, home: 12, zone: 3, mall: 3, campus: 3, hospital: 3, hotel: 3};
export const lying = (what, n) => [0, -.55, .55][floor(n / (MANY[what] ?? 99))] ?? 0;

// What's too wide or stands too close to go round it is told as many small squares: the plane only bends round what reaches a tile or more, and flies over the rest. Pushed about by all of these it would turn on the spot.
const floorplan = (r, tall) => { const n = ceil((r - .95) / .95), step = n ? (r - .95) / n : 0; return Array.from({length: (2 * n + 1) ** 2}, (_, k) => [(k % (2 * n + 1) - n) * step, (floor(k / (2 * n + 1)) - n) * step, .95, tall]); };
const one = (r, tall, x = 0, y = 0) => [[x, y, r, tall]], row = (from, to, r, tall) => { const n = ceil((to - from) / r / 1.6); return Array.from({length: n + 1}, (_, k) => [from + (to - from) * k / n, 0, r, tall]); };
const REACH = {ruin: floorplan(2.2, 5.6), lean: row(-4.6, 4.6, 2.6, 11.2), church: [...one(3.4, 7.4), ...one(1.3, 10.4, 2.75, -.9)], toppled: row(-7.6, 6, 1.9, 5.4), wheel: row(-3.8, 3.8, 1.9, 8.7), crane: row(-1.2, 4.2, 1, 3.2)};
const DECK = [106, 72, 56].map(a => row(-a / 16, a / 16, 1.5, 6.4));
function reach(name, x, y) {
  const [, what, n] = /^og-m-([a-z]+)(\d*)/.exec(name);
  if (what === 'tower') { const {floors, yaw, tip} = tower(seeded(name, x, y), n % 6), high = (floors + 2) * F / 16 + 1.6, off = -sin(tip) * high, way = yaw + lying(what, n); return (tip ? [.34, .67, 1] : [1]).map(f => ({x: x + cos(way) * off * f, y: y + sin(way) * off * f, r: 2, tall: high * f, name})); }
  return (what === 'deck' ? DECK[n] : REACH[what] ?? []).map(([u, v, r, tall]) => ({x: x + u, y: y + v, r, tall, name}));
}
const GREAT = {zone: 4, mall: 5.6, campus: 7.6, hospital: 5.2, hotel: 7.8};
// The houses of a settlement, and its great building.
const over = c => { if (!GREAT[c.kind]) return []; const {half, big, long} = layout(c.kind, c.size); return [...floorplan(half, 4.9).map(([u, v, r, tall]) => ({x: c.x + u, y: c.y + v, r, tall})), ...floorplan(long * .66, GREAT[c.kind]).map(([u, v, r, tall]) => ({x: c.x + big + u, y: c.y + big + v, r, tall}))]; };
const kept = new WeakMap();
function grown(land) {  // all that stands in the city, as [name, x, y]
  if (kept.has(land)) return kept.get(land);
  const wild = scatter(land);
  let next = wild.next();
  while (!next.done) next = wild.next();
  const all = next.value.map(([u, v, name]) => [name, ...land.tile(u, v)]);
  kept.set(land, all);
  return all;
}
export const tall = (land, all) => [...all.flatMap(over), ...grown(land).flatMap(one => reach(...one))];
// How far a building stands turned in the ride: the way its picture is, and a bit of its own.
export const lies = (what, n, seed) => lying(what, n) + (/ruin|tower|home/.test(what) ? (dice(`${seed} lies`) - .5) * .16 : 0);
// What something can come off: the ruins and towers of the city in no order, as [name, x, y], and for the ride those of their walls that are whole, as [name, x, y of a spot before the wall, how far up it]. How wide and high those are is in shapes.js.
export function standing(land) {
  const ruins = grown(land).filter(([name]) => /ruin|tower/.test(name)).map(one => [dice(`${seeded(...one)} falls`), one]).sort(([a], [b]) => a - b).map(([, one]) => one);
  const walls = ruins.flatMap(([name, x, y]) => {
    const [, what, m] = /^og-m-([a-z]+)(\d*)/.exec(name), seed = seeded(name, x, y), n = m % (what === 'ruin' ? 9 : 6), high = what === 'ruin' ? {1: 5 * F, 4: 4 * F}[n] : tower(seed, n).tip || n !== 1 && n !== 5 ? 0 : 15 * F;
    if (!high) return [];
    const way = lies(what, +m, seed) + floor(dice(`${seed} wall`) * 4) * Math.PI / 2, out = what === 'ruin' ? 30 : 24, along = (dice(`${seed} along`) - .5) * 24;
    return [[name, x + (cos(way) * out - sin(way) * along) / 16, y + (sin(way) * out + cos(way) * along) / 16, high * .82]];
  });
  return {ruins, walls};
}
