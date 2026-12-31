// The ground of the wasteland, the same on the map as close by: from soot over dark earth to dust and dead straw, by how much `tint` a spot has, and below BED the mud and sludge of a river.
import {rgb} from '../../ground.js';

const {max, min} = Math, hex = list => list.map(rgb);
export const BED = -3.4;
export const SOIL = hex([0x3f362c, 0x51463a, 0x64573f, 0x766649, 0x867654, 0x958560]), RIVER = hex([0x4e4431, 0x4a4f33, 0x5d6440]);
export const INKS = [...SOIL, ...RIVER], LEVELS = [-2, -1.1, -.2, 1, 2];
const least = (tint, soft) => { let n = 0; while (n < 5 && tint > LEVELS[n] + soft) n++; return n; };
// Grit: a dot here and there that's a step darker or lighter, some of them two or three side by side.
export const hash = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function pick(deep, tint, i, v, b, crop, face, j) {
  if (tint < BED) return tint < BED - 1.5 - (b - .5) * .3 ? tint < BED - 2.4 - (b - .5) * .8 && hash(i >> 4, v) < .35 ? 8 : 7 : 6;
  const n = least(tint, (b - .5) * .34), grit = hash(i >> 1, v), much = hash(i >> 4, v >> 3);
  if (grit < .012 + much * .05) return max(0, n - 1);
  if (grit > .985) return min(5, n + 1);
  return n;
}
export const coarse = (deep, tint) => tint < BED ? tint < BED - 1.5 ? 7 : 6 : least(tint, 0);
