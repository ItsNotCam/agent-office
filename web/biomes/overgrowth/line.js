// The railway over the roofs, as those on the train see it: a deck on legs, red with rust, with dry grass between the rails and creepers down its sides. Its stations are planks and dented sheet on the same legs.
import {dice} from '../../dice.js';
import {by, here, kit} from '../wasteland/kit.js';
import {MADE} from './skins.js';
import {CON, IRON, OLD, STEEL, STRAW, VINE, WOOD, grass, hang} from './shapes.js';

const {cos, sin, min, floor, max} = Math, {SLAB, MOSS, YARD, LAMP, PLAIN, RUST, PANES} = MADE;
const LEG = [122, 120, 108, SLAB], BED = [92, 86, 62, YARD], RAIL = [146, 98, 66, PLAIN], TOP = [178, 140, 104, PLAIN];
export function railway({mesh, small, at, high}, {rail: {line, step}, land}) {
  const N = line.length, SKIP = 3, k = kit(mesh), fine = kit(small, 0, 1, 2), spot = (p, z = 0) => ([v, h]) => [p.x - sin(p.way) * v / 16, p.y + cos(p.way) * v / 16, p.z + (h + z) / 16];
  for (let n = 0; n < N; n += SKIP) {
    const m = min(n + SKIP, N), [p, q] = [at(n * step), at(m * step)], [a, b] = [spot(p), spot(q)], strip = (kit, e, f, ink, from) => kit.face([a(e), b(e), b(f), a(f)], ink, from && spot(p)(from)), roll = i => dice(`line ${n} ${i}`), tall = p.z * 16 - max(high(p.x, p.y), high(p.x - sin(p.way), p.y + cos(p.way)));
    strip(k, [-11, -1.2], [11, -1.2], BED, [0, -9]), strip(k, [-10, -8], [10, -8], OLD, [0, 0]);
    for (const e of [-1, 1]) {
      strip(k, [e * 11, -9], [e * 11, 1.4], roll(e) < .84 ? IRON : STEEL, [0, -4]), strip(k, [e * 9.8, 1.4], [e * 11, 1.4], OLD, [0, -4]);
      strip(k, [e * 3 - .35, .25], [e * 3 + .35, .25], TOP, [0, -5]); for (const w of [-.45, .45]) strip(k, [e * 3 + w, -1.2], [e * 3 + w, .25], RAIL, [e * 3, -.4]);
      if (roll(e + 5) < .62) strip(k, [e * 11.4, -9 - roll(e + 8) * 24], [e * 11.4, 1.6], VINE);
      strip(small === mesh ? k : kit(small), [e * (6.6 + roll(e + 11) * 2.6), -1.3], [e * (6.6 + roll(e + 12) * 2.6), 1 + roll(e + 13) * 2.6], STRAW);
      if (roll(e + 20) < .7) strip(kit(small), [e * 9.4, -1.3], [e * 9.4, 1.4 + roll(e + 21) * 3.2], STRAW);
    }
    if (roll(30) < .8) strip(kit(small), [-1 + roll(31) * 2, -1.3], [-1 + roll(32) * 2, 1 + roll(33) * 1.8], STRAW);
    for (let i = 0; i < SKIP * step * 3.2; i++) { const s = at((n + i / (step * 3.2)) * step), t = here(s.x, s.y, s.z, s.way + (dice(`sleeper ${n} ${i}`) - .5) * .08); if (dice(`gone ${n} ${i}`) > .07) fine.box(t, [-1, 1], [-5.4, 5.4], [-1.6, -.75], WOOD); }
    if (n % 27 === 0 && tall > 12) {
      const s = here(p.x, p.y, p.z, p.way), z = -tall - 4;
      k.box(s, [-3, 3], [-13, 13], [-13, -8.6], LEG, LEG, true);
      for (const e of [-1, 1]) k.limb(s, [0, e * 12, z], [0, e * 9, -12], 2.8, 2.2, LEG), hang(k, s, [2.9, e * 13], [2.9, e * 5], -10, min(22, tall * .7));
      if (n % 54) k.bar(s, [0, -11, z + 6], [0, 9, -14], 1.2, IRON), k.bar(s, [0, 11, z + 6], [0, -9, -14], 1.2, IRON);
    }
  }
}
// Its middle, `u` along the line and `v` towards it, in sixteenths.
export function platform({mesh, high, pools, pool}, {x, y, z, way, side}) {
  const k = kit(mesh), base = here(x, y, z, way), s = ([u, v, h]) => base([u, v * side, h]), tall = z * 16 - high(x, y), LONG = 29, SHEETS = [STEEL, IRON, [96, 112, 106, RUST], OLD];
  for (let n = 0; n < 15; n++) { const u = -LONG + n * 3.9, d = dice(`plank ${x} ${n}`); if (d > .06) k.box(s, [u, u + 3.6], [-6.8 - d, 6.4], [.2 + d * .3, 1.6 + d * .3], d > .5 ? WOOD : [116, 96, 70, WOOD[3]], undefined, true); }
  for (const v of [-5, 5]) k.box(s, [-LONG, LONG], [v - .8, v + .8], [-2, .2], OLD, OLD, true);
  for (const u of [-24, 0, 24]) for (const v of [-5, 5]) k.limb(s, [u, v * 1.2, -tall - 4], [u, v, -1.6], 1.6, 1.2, LEG), k.bar(s, [u, -5, -tall * .8], [u, 5, -3], .8, IRON);
  k.box(s, [-LONG, LONG * .8], [5.4, 6.2], [1.8, 2.2], [156, 124, 58, PLAIN]);
  for (const u of [-19, 0, 19]) k.bar(s, [u, -5, 1], [u, -5, 15], .9, IRON), k.bar(s, [u, 3, 1], [u, 3, 13.6], .8, IRON);
  for (let n = 0; n < 9; n++) if (n !== 6) { const u = -22 + n * 5, l = dice(`sheet ${x} ${n}`); k.sheet(s, [[u, -7.4 - l, 15.8 + l * .6], [u + 5.2, -7.4 - l, 15.8 + l * .4], [u + 5.2, 5 + l, 13.6 + l * .4], [u, 5 + l, 13.6 + l * .6]], .4, l > .7 ? [96, 100, 78, MOSS] : SHEETS[n % 4]); }
  hang(k, s, [-22, 5.6], [-8, 5.6], 14, 6), hang(k, s, [6, 5.6], [22, 5.6], 14, 5), hang(k, s, [-LONG, 6.7], [LONG, 6.7], 1.6, 14), hang(k, s, [-LONG, -7], [LONG, -7], 1.6, 20);
  k.box(s, [-19, 8], [-6.4, -5.8], [2, 12], [128, 118, 96, RUST]), k.box(s, [-15, -7], [-5.8, -5.5], [6, 10.6], [150, 176, 168, PANES]), k.box(s, [9, 18], [-6.2, -5.8], [2, 7], WOOD);
  k.box(s, [-6, 6], [-5, -2.6], [4, 4.9], WOOD, WOOD, true); for (const u of [-5, 5]) k.box(s, [u - .5, u + .5], [-4.6, -3], [1.6, 4], IRON);
  for (const [u, h] of [[20, 0], [23, 0], [21.5, 2]]) k.box(by(s, u, -2, 1.8 + h), [-1.4, 1.4], [-2, 2], [0, 1.9], [142, 124, 90, MADE.CLOTH]);
  k.lathe(by(s, 15, -3.6, 1.8), [[1.5, 0], [1.6, 2], [1.5, 4.4], [.1, 4.4]], 8, [66, 98, 140, RUST]);
  k.box(by(s, -2, 2.6, 11), [-.8, .8], [-.8, .8], [0, 1.9], [255, 196, 104, LAMP]), k.box(by(s, -2, 2.6, 12.9), [-1.1, 1.1], [-1.1, 1.1], [0, .5], OLD);
  for (let u = -LONG; u < LONG - 6; u += 8) if (dice(`edge ${x} ${u}`) < .6) grass(k, s, [u, -7.4], [u + 8, -7.4], 1, 3.4);
}
