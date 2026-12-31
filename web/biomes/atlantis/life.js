// What lives and floats in the water over the sea floor, on the map and in a city: searchlights, bubbles, a whale, rays, small submarines and bathyspheres.
import {BAYER, pen, sheetOf} from '../../ground.js';
import {WARM, facing} from '../../voxel.js';

const rgb = h => [h >> 16, h >> 8 & 255, h & 255], IRON = [0x0f2027, 0x1d3a42, 0x2f5a62].map(rgb), BRASS = [0x7f5421, 0xb57f2f, 0xe2b04e].map(rgb), HEAD = [...rgb(0xfff0be), 1];
// One of these as a figure for a scene's `moving`, facing `way`.
export const swims = (art, x, y, z, way, more) => ({...art(way), art, way, x, y, z, order: x + y + 6 + z / 40, moves: true, fade: 1, ...more});

const picture = (w, h, ax, ay, fn) => { const img = sheetOf(w, h), c = pen(img); fn(c, (x, y, ink, wide = 1, tall = 1) => { c.fillStyle = ink, c.fillRect(x, y, wide, tall); }); return {img, ax, ay}; };
// A searchlight that stands in the water, fainter with height. Its ink is one that stays what it is however see-through, so it's still known to give light at night. `lean` is how far it goes to the side.
const beam = lean => picture(Math.abs(lean) + 44, 190, lean < 0 ? Math.abs(lean) + 20 : 20, 186, (c, put) => {
  for (let j = 0; j < 180; j++) {
    const t = j / 180, x = (lean < 0 ? -lean + 20 : 20) + lean * t, half = 1.5 + t * 15, much = .5 * (1 - t) ** 1.1;
    for (let i = Math.ceil(x - half); i <= x + half; i++) { const a = Math.floor(much * (1 - .7 * Math.abs(i - x) / half) * 9 + BAYER[(j >> 1 & 3) * 4 + (i >> 1 & 3)]) / 9; if (a > 0) put(i, 186 - j, `rgba(0,255,255,${a})`); }
  }
});
let lights = null, air = null;
export const beams = () => lights ??= [beam(58), beam(-46), beam(26)];
// Three sizes of bubble.
export const bubbles = () => air ??= [1, 2, 3].map(r => picture(r + 1, r + 1, r >> 1, r, (c, put) => { put(0, 0, '#a9fbf0', r, r), put(0, 0, '#f0fffb'); }));
const swim = (long, wide, high, paint) => facing([long, wide, high], paint, false);
// A whale, dark above and pale below, its tail lying flat behind it.
export const whale = swim(66, 26, 15, (u, v, z) => {
  const t = (u + 33) / 66, w = t < .18 ? 1.4 : 8.6 * Math.sin(Math.PI * Math.min(1, (t - .12) / .98)) ** .62, h = w * .74, a = Math.abs(v);
  if (t < .15) return z > 5 && z < 8 && a < 11 * (1 - Math.abs(t - .06) / .1) ? [22, 48, 58] : null;  // the tail
  if (t > .55 && t < .7 && z > 3 && z < 6 && a < w + 9 * (1 - (t - .55) / .15) && a > w - 2) return [28, 58, 68];  // its fins
  if ((v / w) ** 2 + ((z - 7) / h) ** 2 > 1) return null;
  return z < 4 ? [120, 160, 156] : z > 10 ? [30, 62, 72] : [24, 52, 62];
});
export const manta = swim(20, 34, 5, (u, v, z) => { const a = Math.abs(v), nose = 8 - a * .52, back = -5 + a * .16 + (a < 3 ? -2 : 0); return a < 1 && u < -4 && z === 2 ? [40, 84, 88] : u > nose || u < back || Math.abs(z - 2 - a * .08) > 1.1 - a * .02 ? null : [36 + z * 6, 78 + z * 8, 84 + z * 8]; });
export const boat = swim(24, 9, 13, (u, v, z) => {  // a small brass submarine with a tower and a lamp
  if (z > 7) return Math.abs(v) < 1.6 && Math.abs(u - 1) < 3.4 && z < 11 ? BRASS[1] : z >= 11 && Math.abs(v) < .6 && Math.abs(u - 1) < .6 ? IRON[2] : null;
  const t = Math.abs(u) / 12, r = 4 * Math.sqrt(Math.max(0, 1 - t ** 3)), d = v * v + (z - 4) ** 2;
  if (u < -10 && (Math.abs(v) < .7 && z < 8 || Math.abs(z - 4) < .7 && Math.abs(v) < 4)) return BRASS[0];
  if (d > r * r) return null;
  if (u > 10) return HEAD;
  return z >= 4 && z <= 5 && Math.abs(v) > 2 && (u + 40) % 5 < 2.4 && Math.abs(u) < 8 ? WARM : z > 5 ? BRASS[2] : z > 2 ? BRASS[1] : BRASS[0];
});
export const bell = facing([11, 11, 16], (u, v, z) => {  // a bathysphere on its chain
  if (z > 11) return Math.abs(u) < .8 && Math.abs(v) < .8 ? IRON[2] : z < 13 && Math.hypot(u, v) < 2.4 ? BRASS[2] : null;
  const d = u * u + v * v + (z - 6) ** 2;
  if (d > 27) return null;
  const w = Math.atan2(v, u) / Math.PI * 3 + 12;
  return z > 3 && z < 8 && Math.abs(w % 1 - .5) < .26 ? WARM : z === 8 || z === 3 ? BRASS[2] : BRASS[1];
});
