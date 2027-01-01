// How far what stands on the islands and in the sea reaches, for whoever flies over it, and the sizes that the shapes of shapes.js go by: those are higher than the pictures on the map.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {layout} from './kinds.js';

const {ceil, floor} = Math;
// Its own name for each thing on the map, which its dice are rolled with.
export const seeded = (name, x, y) => `${name} ${x.toFixed(2)} ${y.toFixed(2)}`;
export const turnOf = (what, seed) => /karst|palm|jungle|wreck|ship|freighter|yacht|boat|canoe|catamaran|outrigger|trawler|raft|floating|fire|crates|pots|scooter/.test(what) ? dice(`${seed} lies`) * 6.28 : 0;
// Half as wide as the plot of something is, and how wide and high the great ones of the sea are, in sixteenths of a tile.
export const half = name => WHERE[`isle-m-${name}`][2] / 4;
export const VOLCANO = n => { const r = WHERE[`isle-m-volcano${n}`][2] * .354; return {r, high: r * 1.32}; };
export const KARST = [{r: 13, high: 150}, {r: 32, high: 138}, {r: 30, high: 142}, {r: 34, high: 116}, {r: 24, high: 158}, {r: 34, high: 46}, {r: 27, high: 128}, {r: 30, high: 50}];
const GREAT = {harbour: [.3, 1.3], lagoon: [.3, .9], temple: [.5, 1.7], fort: [.4, 1.3], hilltown: [.5, 1.7]};

// What's too wide to go round is told as many small squares, so that the plane flies over it.
const floorplan = (r, tall) => { const n = ceil((r - .95) / .95), step = n ? (r - .95) / n : 0; return Array.from({length: (2 * n + 1) ** 2}, (_, k) => [(k % (2 * n + 1) - n) * step, (floor(k / (2 * n + 1)) - n) * step, .95, tall]); };
const over = c => {
  if (!GREAT[c.kind]) return [];
  const {half: h, big, long} = layout(c.kind, c.size), high = GREAT[c.kind][1] * long / 2 + 1;
  return [...floorplan(h, 4.6).map(([u, v, r, tall]) => ({x: c.x + u, y: c.y + v, r, tall})), ...floorplan(long / 2, high).map(([u, v, r, tall]) => ({x: c.x + big + u, y: c.y + big + v, r, tall}))];
};
function rock({name, x, y}) {
  if (name.startsWith('volcano')) { const {r, high} = VOLCANO(+name.at(-1)); return [1, .72, .44].map((f, k) => ({x, y, r: r / 16 * f, tall: high / 16 * [.42, .75, 1.12][k]})); }
  if (name.startsWith('karst')) { const {r, high} = KARST[+name.at(-1)]; return [{x, y, r: r / 16 + .3, tall: high / 16 + 1.4}]; }
  return name === 'light' ? [{x, y, r: 2.6, tall: 4.4}, {x: x - .6, y: y - .6, r: .9, tall: 9.6}] : name === 'heads' ? floorplan(2.8, 4.6).map(([u, v, r, tall]) => ({x: x + u, y: y + v, r, tall})) : [{x, y, r: 2.4, tall: 3.6}];
}
export const tall = (land, all) => [...all.flatMap(over), ...land.peaks.flatMap(rock)];
