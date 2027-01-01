// The railway from island to island, as those on the train see it: a trestle of teak over the water, with a walk of planks beside the rails, and a bed of coral on land. Its stations are decks of bamboo under thatch.
import {dice} from '../../dice.js';
import {by, here, kit} from '../../kit.js';
import {BLOSSOM, CREAM, DARK, DARKWOOD, IRON, LIGHT, PALEWOOD, REEDS, SANDY, STEEL, STRAW, VINE, WOOD, hang, lantern} from './shapes.js';
import {MADE} from './skins.js';

const {cos, floor, max, min, sin} = Math, BED = [222, 204, 168, MADE.SAND], RUSTY = [134, 92, 70, MADE.PLAIN], TOP = [206, 204, 200, MADE.PLAIN], STRIPE = [214, 84, 66, MADE.STRIPES], TEAL = [64, 158, 152, MADE.PLAIN];
export function railway({mesh, small, at, high}, {rail: {line, step}}) {
  const N = line.length, SKIP = 3, k = kit(mesh), fine = kit(small, 0, 1, 2), spot = (p, z = 0) => ([v, h]) => [p.x - sin(p.way) * v / 16, p.y + cos(p.way) * v / 16, p.z + (h + z) / 16];
  for (let n = 0; n < N; n += SKIP) {
    const m = min(n + SKIP, N), [p, q] = [at(n * step), at(m * step)], [a, b] = [spot(p), spot(q)], strip = (kit, e, f, ink, from) => kit.face([a(e), b(e), b(f), a(f)], ink, from && spot(p)(from)), tall = p.z * 16 - max(high(p.x, p.y), high(p.x - sin(p.way), p.y + cos(p.way))), wood = tall > 2.4;
    for (const e of [-1, 1]) {
      strip(k, [e * 3 - .35, .25], [e * 3 + .35, .25], TOP, [0, -5]); for (const w of [-.45, .45]) strip(k, [e * 3 + w, -1.2], [e * 3 + w, .25], RUSTY, [e * 3, -.4]);
      if (wood) { for (const v of [5.6, 7.6]) strip(k, [e * v, -5.4], [e * v, -1.9], WOOD, [e * 6.6, -4]); strip(k, [e * 5.6, -1.9], [e * 7.6, -1.9], PALEWOOD, [0, -9]), strip(k, [e * 5.6, -5.4], [e * 7.6, -5.4], DARKWOOD, [0, 9]); }
      else strip(k, [e * 7, -1.3], [e * 13, -5 - max(0, tall)], BED, [0, -12]);
    }
    if (wood) strip(k, [8, -1.5], [13, -1.5], PALEWOOD, [0, -9]), strip(k, [8, -2.6], [13, -2.6], DARKWOOD, [0, 9]), strip(k, [13, -2.6], [13, -1.5], WOOD, [0, -2]);  // the walk beside it
    else strip(k, [-7, -1.3], [7, -1.3], BED, [0, -9]);
    for (let i = 0; i < SKIP * step * 3.4; i++) { const s = at((n + i / (step * 3.4)) * step), w = dice(`sleeper ${n} ${i}`); fine.box(here(s.x, s.y, s.z, s.way + (w - .5) * .05), [-1.1, 1.1], [-7.4 - w, 7.4 + (1 - w)], [-1.8, -.75], w < .3 ? WOOD : PALEWOOD, undefined, true); }
    if (!wood) continue;
    if (n % 9 === 0) { const s = here(p.x, p.y, p.z, p.way); k.bar(s, [0, 12.6, -2], [0, 12.6, 5.4], .8, WOOD); }
    for (const z of [2.4, 5]) strip(k, [12.6, z], [12.6, z + .5], WOOD), strip(small === mesh ? k : kit(small), [12.5, z + .5], [13.1, z + .5], PALEWOOD);
    if (n % 15 === 0 && tall > 5) {
      const s = here(p.x, p.y, p.z, p.way), z = -tall - 7;
      k.box(s, [-1.6, 1.6], [-11, 13.4], [-8.6, -5.4], WOOD, PALEWOOD, true);
      for (const v of [-9, -3, 3, 9]) k.limb(s, [0, v * 1.3, z], [0, v, -8], 1.5, 1.3, v % 9 ? WOOD : DARKWOOD);
      if (tall > 14) { k.bar(s, [1.6, -11.6, z + 9], [1.6, 10, -10], 1.3, WOOD), k.bar(s, [-1.6, 11.6, z + 9], [-1.6, -10, -10], 1.3, WOOD); }
      if (n % 30 === 0) { const f = at(min((n + 15) * step, N * step)), g = here(f.x, f.y, f.z, f.way); for (const e of [-1, 1]) k.bar(([u, v, h]) => h > -9 ? g([0, v, h]) : s([0, v, h]), [0, e * 10.6, max(z + 8, -24)], [0, e * 9, -8], 1.1, WOOD); }
      if (n % 90 === 0) lantern(k, by(s, 0, 13, -2), 12);
    }
  }
}
// Its middle, `u` along the line and `v` towards it, in sixteenths.
export function platform({mesh, high, pools, pool}, {x, y, z, way, side}) {
  const k = kit(mesh), base = here(x, y, z, way), s = ([u, v, h]) => base([u, v * side, h]), tall = z * 16 - high(x, y), LONG = 30;
  for (let n = 0; n < 15; n++) { const u = -LONG + n * 4; k.box(s, [u, u + 3.8], [-9, 6.4], [.4, 1.7], n % 3 ? PALEWOOD : WOOD, undefined, true); }
  for (const v of [-7, 4.6]) k.box(s, [-LONG, LONG], [v - 1, v + 1], [-2.4, .4], WOOD, WOOD, true);
  for (const u of [-27, -9, 9, 27]) for (const v of [-7, 4.6]) k.limb(s, [u, v * 1.1, -tall - 5], [u, v, -2], 1.5, 1.2, DARKWOOD);
  k.box(s, [-LONG, LONG], [5.5, 6.2], [1.8, 2.1], [240, 228, 196, MADE.PLAIN]);
  // The back wall is of bamboo, with windows, and the roof of palm leaves with a garland along its edge.
  for (const u of [-22, -7.4, 7.4, 22]) k.bar(s, [u, -7.4, 1], [u, -7.4, 17], 1.3, WOOD), k.bar(s, [u, 3, 1], [u, 3, 16], 1.2, WOOD), k.bar(s, [u, 3, 12], [u + (u < 0 ? 3 : -3), 3, 16], .8, WOOD);
  k.box(s, [-22, 22], [-8, -7.3], [2, 7], REEDS); for (const [u, U] of [[-22, -17], [-6, 6], [17, 22]]) k.box(s, [u, U], [-8, -7.3], [7, 15], REEDS); k.box(s, [-22, 22], [-8, -7.3], [14, 16], WOOD), k.box(s, [-22, 22], [2.6, 3.4], [15.4, 16.6], WOOD);
  const eaves = (u, v) => [u, v, 15.4], ridge = [[-15, -2.4, 26], [15, -2.4, 26]], face = (four, ink) => k.face(four.map(s), ink, s([0, -2.4, 10]));
  face([eaves(-27, 6.6), eaves(27, 6.6), ridge[1], ridge[0]], STRAW), face([eaves(-27, -11.4), eaves(27, -11.4), ridge[1], ridge[0]], STRAW); for (const e of [0, 1]) face([eaves(e ? 27 : -27, -11.4), eaves(e ? 27 : -27, 6.6), ridge[e], ridge[e]], STRAW);
  k.face([[-27, 6.6, 15.3], [27, 6.6, 15.3], [27, -11.4, 15.3], [-27, -11.4, 15.3]].map(s), DARKWOOD, s([0, 0, 30])), k.bar(s, [-16, -2.4, 26.2], [16, -2.4, 26.2], 1.4, WOOD);
  for (let u = -26; u < 25; u += 6.5) hang(k, s, [u, 6.9], [u + 6, 6.9], 15.6, 2.4 + dice(`garland ${x} ${u}`) * 1.6, floor(u) % 2 ? VINE : BLOSSOM);
  for (const u of [-14.5, 14.5]) { k.box(s, [u - 5, u + 5], [-6.6, -4], [4.6, 5.5], PALEWOOD, PALEWOOD, true), k.box(s, [u - 5, u + 5], [-7, -6.4], [6, 9.4], TEAL); for (const e of [-4, 4]) k.box(s, [u + e - .5, u + e + .5], [-6, -4.4], [1.6, 4.6], WOOD); }
  // Luggage, a pot with flowers, a surfboard, and lanterns under the roof
  for (const [u, v, h, w, ink] of [[-2, -5, 0, 2.2, [150, 88, 52, MADE.TEAK]], [-1.6, -5, 3, 1.7, TEAL], [2.6, -5.4, 0, 1.6, [214, 160, 78, MADE.PLAIN]]]) k.box(by(s, u, v, 1.7 + h), [-w, w], [-1.3, 1.3], [0, 2.8], ink);
  for (const u of [-25.6, 25.6]) k.lathe(by(s, u, -5.4, 1.7), [[1.4, 0], [2.3, 2.6], [1.9, 3.6], [.1, 3.3]], 8, [204, 104, 66, MADE.PLAIN]), k.lathe(by(s, u, -5.4, 4.6), [[1.6, 0], [3, 2], [2.2, 4.6], [.2, 5.8]], 8, [210, 50, 70, MADE.LEAFY]);
  k.hexa([[9, -6.6, 1.7], [10, -6.6, 1.7], [10, -6, 1.7], [9, -6, 1.7]].map(s), [[8.4, -7.2, 9], [10.6, -7.2, 9], [10.6, -6.6, 9], [8.4, -6.6, 9]].map(s), [236, 150, 66, MADE.PLAIN]), k.hexa([[8.4, -7.2, 9], [10.6, -7.2, 9], [10.6, -6.6, 9], [8.4, -6.6, 9]].map(s), [[9.3, -7.3, 14], [9.7, -7.3, 14], [9.7, -6.9, 14], [9.3, -6.9, 14]].map(s), [236, 150, 66, MADE.PLAIN]);
  for (const u of [-14.5, 0, 14.5]) k.bar(s, [u, 1, 15.4], [u, 1, 13.6], .3, DARK), k.lathe(by(s, u, 1, 11), [[.8, 0], [1.4, .8], [1.4, 2], [.7, 2.8]], 7, LIGHT);
}
