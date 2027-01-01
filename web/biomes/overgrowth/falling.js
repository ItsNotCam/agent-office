// What still comes down, on the map and in a district: a chunk drops off a ruin and breaks into a cloud of dust, and now and then birds go over. All of it is told by the clock alone.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {facing} from '../../voxel.js';

const {floor, max, min, sin, sqrt} = Math;
const LOOSE = .5, DUST = 1.4;  // seconds that dust runs from where it breaks off before it drops, and for the dust to clear where it lands

// Where something can come off a building, as its own picture shows it: down a column of it, from its broken top to its foot. In pixels from where it stands, [to the right, down to the foot, how far up the wall it breaks off].
const known = new Map();
let sheets = null, of = null;  // sheet.js, which asks for the biomes itself and so can only be had once they're all there, and the sheet that these were read from
function edge(name, luck) {
  if (!sheets?.loaded || !WHERE[name]) return null;
  if (of !== sheets.loaded) known.clear(), of = sheets.loaded;
  const key = `${name} ${floor(luck * 8)}`;
  if (known.has(key)) return known.get(key);
  const [sx, sy, w, h, ax, ay] = WHERE[name], c = document.createElement('canvas');
  Object.assign(c, {width: w, height: h});
  const k = c.getContext('2d');
  k.drawImage(sheets.sheet, sx, sy, w, h, 0, 0, w, h);
  const {data} = k.getImageData(0, 0, w, h), full = (u, v) => data[(v * w + u) * 4 + 3] > 99, u = floor(w * (.3 + floor(luck * 8) / 7 * .4)), all = Array.from({length: h}, (_, v) => v).filter(v => full(u, v));
  const spot = all.length ? [u - ax, all.at(-1) - 2 - ay, (all.at(-1) - all[0]) * .8] : null;
  known.set(key, spot);
  return spot;
}
// `spots` are [what stands there, x, y, ground] where it happens, each in its own time.
export function falling(spots) {
  if (!sheets) import('../../sheet.js').then(found => { sheets = found; });
  const all = spots.map(([name, x, y, z = 0], n) => ({name, x, y, z, from: dice(`fall ${n}`) * 40, every: 7 + dice(`every ${n}`) * 16, side: dice(`side ${n}`), kind: n % 3}));
  return clock => all.flatMap(f => {
    const t = (clock + f.from) % f.every;
    if (t > LOOSE + 1.8 + DUST) return [];
    const at = edge(f.name, f.side);
    if (!at) return [];
    const [u, v, high] = at, x = f.x + (v / 8 + u / 16) / 2, y = f.y + (v / 8 - u / 16) / 2, order = max(x + y, f.x + f.y) + 2.2, FALL = .9 * sqrt(high / 45), {z} = f, out = [], d = t - LOOSE;
    if (t < LOOSE + .5) out.push({name: `og-dust${min(4, floor(t / (LOOSE + .5) * 5))}`, x, y, z: z + high - t * 6, order: order + .1, moves: true, fade: .75 * (1 - t / (LOOSE + .5))});
    if (d < FALL) for (let k = 0; k < 3; k++) {  // the big one, and two that follow it down
      const s = max(0, d - k * .14);
      if (d > 0) out.push({name: `og-chunk${(f.kind + k) % 3}`, x: x + k * .22, y: y - k * .16, z: z + high * (1 - (s / FALL) ** 2), order, moves: true, fade: 1});
    }
    else if (d < FALL + DUST) {
      const s = (d - FALL) / DUST;
      for (let k = 0; k < 3; k++) out.push({name: `og-dust${floor(s * 5)}`, x: x + (k - 1) * (.3 + s), y: y - (k - 1) * s * .5, z, order: order + .5, moves: true, fade: 1 - s * s});
    }
    return out;
  });
}
// The same for those on the train, who see them carved: slabs that hang loose from a wall for a while, and then come down along it. `spots` are [x, y, ground, how far up]. There are always as many, as the ride goes from
// where each was to where it is, unless it has turned round meanwhile.
const slab = (size, ink, n) => facing(size, (u, v, z) => dice(`slab ${n} ${floor(u / 2)} ${floor(v / 2)} ${floor(z / 2)}`) < .16 ? null : dice(`slab ${n} ${floor(u)} ${floor(z)}`) < .2 ? [92, 60, 44] : ink);
export const SLABS = [slab([15, 10, 5], [140, 138, 124], 0), slab([8, 8, 7], [118, 116, 104], 1), slab([7, 5, 4], [132, 82, 60], 2)];
export function slabs(spots) {
  const all = spots.map(([x, y, z, high], n) => ({x, y, z, high, from: dice(`slab ${n}`) * 40, every: 6 + dice(`each ${n}`) * 9, long: 1.5 * sqrt(high / 95)}));
  return clock => all.flatMap(f => { const at = (clock + f.from) / f.every, t = at % 1 * f.every - 2; return SLABS.map((art, k) => { const d = max(0, t - k * .22) / f.long; return {art, way: floor(at) % 2 * Math.PI + k, x: f.x + k * .2, y: f.y - k * .15, z: d > 1 ? f.z - 60 : f.z + f.high * (1 - d * d) - k * 5}; }); });
}
// Three flocks that cross from x, y, `long` tiles along and `down` tiles across, `up` pixels over the ground.
export function flocks(x, y, long, up, down = 0) {
  return clock => [0, 1, 2].flatMap(n => {
    const t = ((clock * (1.6 + n * .3)) / (long + 20) + n * .37) % 1;
    return Array.from({length: 5 + n}, (_, k) => {
      const a = x + long * t - (k % 2 ? 1 : .2) * k * .5, b = y + down * t + long * (.2 + n * .25) - long * t * .5 + (k % 2 ? 1 : -1) * k * .35;
      return {name: `og-bird${floor(clock * 5 + k) % 2}`, x: a, y: b, z: up + sin(clock * 2 + k) * 3, order: 1e5, moves: true};
    });
  });
}
