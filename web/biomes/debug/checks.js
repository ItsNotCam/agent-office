// The pink checks, for everything that stands in for something else.
import {facing} from '../../voxel.js';
import {kit} from '../../kit.js';

export const PINK = [255, 94, 200], DARK = [84, 20, 64];
const {floor, max, round} = Math, CELL = 4;
export const checked = (...at) => at.reduce((sum, v) => sum + floor((v + 400.01) / CELL), 0) % 2 ? DARK : PINK;
// Carved for the map, `size` as in voxel.js.
export const carving = (size, solid = () => true) => facing(size, (u, v, z) => solid(u, v, z) ? checked(u, v, z) : null);
// The same for the ride, as flat faces: from u to U along, v to V across and h to H up, in sixteenths of a tile. It has no material, so it looks the same whatever `faces` a biome has.
export function cube(mesh, spot, [u, U], [v, V], [h, H], cell = 6) {
  const {face} = kit(mesh), from = spot([(u + U) / 2, (v + V) / 2, (h + H) / 2]), cuts = (a, b) => { const n = max(1, round((b - a) / cell)); return Array.from({length: n + 1}, (_, k) => a + (b - a) * k / n); };
  const wall = (across, up, at) => { for (let i = 1; i < across.length; i++) for (let j = 1; j < up.length; j++) face([[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]].map(([a, b]) => spot(at(across[a], up[b]))), (i + j) % 2 ? DARK : PINK, from); };
  const [us, vs, hs] = [cuts(u, U), cuts(v, V), cuts(h, H)];
  for (const b of [v, V]) wall(us, hs, (a, z) => [a, b, z]);
  for (const a of [u, U]) wall(vs, hs, (b, z) => [a, b, z]);
  wall(us, vs, (a, b) => [a, b, H]);
}
// In a shader: whether the spot `p`, in tiles, is a pink one, and the colour of it. Whole on its own, as a biome may have other `consts`.
export const glsl = (p, many = '4.') => `(mod(dot(floor(${p} * ${many} + .013), vec3(1)), 2.) < 1. ? vec3(1., .37, .78) : vec3(.33, .08, .25))`;
