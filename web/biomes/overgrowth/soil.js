// The ground of the overgrown city, the same on the map as close by: dark earth and moss with dry grass over them, water where a street has flooded, and what's left of the streets.
import {rgb} from '../../ground.js';

const hex = list => list.map(rgb), {floor, imul, max, min} = Math;
export const FLOOD = 3;  // from how much `tint` on a spot is under water
export const INKS = hex([0x3b3a2c, 0x4a4735, 0x3b4a2a, 0x4a5a31, 0x5f6638, 0x7d7142, 0x24403f, 0x2c5250, 0x4f7a72, 0x4b6a3a]);
export const hash = (a, b) => { let h = imul(a, 374761393) + imul(b, 668265263) | 0; h = imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Which ink a dot has. `i`, `v` is where it is on the page and `b` from 0 to 1 mixes two inks.
export function pick(deep, tint, i, v, b) {
  if (tint > FLOOD) {
    const lily = hash(i >> 1, v) < .05 && hash(i >> 4, v >> 3) < .4;
    return tint < FLOOD + .35 + b * .2 ? 0 : lily ? 9 : hash(i >> 3, v) < .07 ? 8 : tint > FLOOD + 1 - b * .3 ? 6 : 7;
  }
  const n = max(0, min(5, floor(tint + 2.6 + (b - .5) * .5))), grit = hash(i >> 1, v);
  return grit < .05 ? max(0, n - 1) : grit > .96 ? min(5, n + 1) : n;
}
export const coarse = (deep, tint) => tint > FLOOD ? 7 : max(0, min(5, floor(tint + 2.6)));
// What's left of a street: slabs, pale slabs, kerb, asphalt, its line, a crack, paler asphalt. The numbers are those of the flat map, see paint.js.
export const STREET = {slab: 1, pale: 2, kerb: 3, tar: 4, line: 5, crack: 6, worn: 7};
export const PAVING = [[0x66665a, 0x727164, 0x84816f, 0x4b4d48, 0x8c7c4a], [0x34362f, 0x565852, 0x4b4d48, 0x4b4d48, 0x8c7c4a]];
