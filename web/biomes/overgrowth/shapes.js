// What stands in the overgrown city as those on the train see it: for the sprites of the map a shape of flat faces, each made of something that skins.js draws. The line runs high up, so the ruins have a few more floors here
// than the map shows. SHAPES has one entry for each sort of sprite, by what its name says it is. Those of ruins and towers that the map has turned are the same shapes: `lying` says how far.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {rng} from '../../ground.js';
import {by, here, kit, turned} from '../wasteland/kit.js';
import {kinds} from './kinds.js';
import {scatter} from './land.js';
import {lies as turnedBy, seeded, tower} from './reach.js';
import {MADE} from './skins.js';

const {PI, abs, cos, floor, hypot, max, min, sin} = Math, {PLAIN, GRID, BRICK, GLASS, SLAB, MOSS, RUST, PLANK, GRASS, IVY, ROCK, LAMP, PANES, LEAFY, POOL, CLOTH, OPEN, ROAD, SLATE, ARCH, YARD} = MADE;
const as = (ink, made) => [ink[0], ink[1], ink[2], made], dim = (ink, by) => [ink[0] * by, ink[1] * by, ink[2] * by, ink[3]];
export const CON = [146, 144, 130, GRID], PALE = [172, 168, 148, GRID], GREY = [112, 116, 110, GRID], RED = [138, 78, 56, BRICK], DEEP = [112, 62, 46, BRICK], BARE = [128, 126, 112, SLAB], ROOF = [104, 104, 92, MOSS], RUBBLE = [132, 128, 114, ROCK], CRUMBS = [126, 78, 58, ROCK];
export const IRON = [122, 68, 44, RUST], OLD = [88, 50, 36, RUST], STEEL = [104, 106, 102, RUST], WOOD = [98, 78, 56, PLANK], BOARDS = [128, 104, 74, PLANK], DARK = [34, 34, 32, PLAIN], STRAW = [152, 128, 78, GRASS], GREEN = [70, 92, 42, LEAFY], VINE = [70, 92, 42, IVY], TRUNK = [92, 66, 46, PLANK];
const LIGHT = [255, 196, 104, LAMP], CALM = [214, 140, 66, LAMP], ALARM = [232, 82, 58, LAMP], WATER = [40, 70, 66, POOL], EARTH = [122, 106, 72, YARD], GRAVEL = [118, 114, 98, YARD], BLUE = [62, 104, 156, CLOTH], TENT = [92, 104, 62, CLOTH], CREAM = [176, 166, 138, CLOTH], ORANGE = [190, 116, 54, CLOTH], TEAL = [72, 112, 108, CLOTH];
const F = 13;  // how high a floor is
const half = name => WHERE[`og-m-${name}`][2] / 4;  // how far the plot of a great one goes from its middle

// ---------- what all of them are built of ----------

// A building in cells, n by m of them, each as high as `high(i, j)` says: walls round the outside, `cut` where the inside shows, and a roof on those that are still whole.
function cells(k, s, a, b, n, m, high, {skin, cut = as(BARE, OPEN), roof = ROOF, whole = 0, foot = -3}) {
  const H = (i, j) => i < 0 || j < 0 || i >= n || j >= m ? -9 : high(i, j), U = i => -a + 2 * a * i / n, V = j => -b + 2 * b * j / m, all = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) all.push(H(i, j));
  const full = whole || max(...all), mid = s([0, 0, 0]);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const h = H(i, j), [u, U_, v, V_] = [U(i), U(i + 1), V(j), V(j + 1)];
    if (h <= 0) continue;
    k.face([[u, v, h], [U_, v, h], [U_, V_, h], [u, V_, h]].map(s), h >= full ? roof : as(RUBBLE, ROCK), s([(u + U_) / 2, (v + V_) / 2, h - 5]));
    for (const [p, q, x, y] of [[-1, 0, [u, V_], [u, v]], [1, 0, [U_, v], [U_, V_]], [0, -1, [u, v], [U_, v]], [0, 1, [U_, V_], [u, V_]]]) {
      const g = H(i + p, j + q);
      if (g >= h) continue;
      const out = g < -5;
      k.face([[...x, out ? foot : g], [...y, out ? foot : g], [...y, h], [...x, h]].map(s), out ? skin : cut, s([(u + U_) / 2, (v + V_) / 2, (h + max(0, g)) / 2]));
    }
  }
  return mid;
}
// What came down: a low heap with slabs, blocks and bent iron sticking out of it.
function rubble(k, s, wide, deep, seed, n = 10, ink = RUBBLE) {
  const r = rng(`${seed} rubble`), N = 9, ring = (o, h) => Array.from({length: N}, (_, i) => { const a = i / N * 2 * PI, l = .8 + r() * .35; return s([cos(a) * wide * l * o, sin(a) * deep * l * o, h * (.7 + r() * .6)]); }), rings = [ring(1, -2), ring(.62, 4), ring(.2, 7)], mid = s([0, 0, -20]);
  for (let m = 1; m < 3; m++) for (let i = 0; i < N; i++) k.face([rings[m - 1][i], rings[m - 1][(i + 1) % N], rings[m][(i + 1) % N], rings[m][i]], ink, mid);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.3, d = .3 + r() * .7, t = turned(s, cos(a) * wide * d, sin(a) * deep * d, 1 + (1 - d) * 6, r() * 6.3, (r() - .4) * 1.2), [u, v, h] = [2 + r() * 5, 2 + r() * 3.4, .8 + r() * 1.4];
    k.box(t, [-u, u], [-v, v], [-h, h], dim(i % 3 ? BARE : as(ink, PLAIN), .85 + r() * .3));
    if (i % 4 === 1) k.bar(t, [u - 1, 0, 0], [u + 4 + r() * 5, 2 - r() * 4, 4], .7, IRON);
  }
}
// Blades of tall grass from p to q, and creepers that hang down there, well off the wall: from the plane, what's closer to another face than one of these sixteenths flickers with it.
export const grass = (k, s, [u, v], [U, V], z, high, ink = STRAW) => k.face([[u, v, z], [U, V, z], [U, V, z + high], [u, v, z + high]].map(s), ink);
export const hang = (k, s, [u, v], [U, V], z, long) => {
  const l = hypot(U - u, V - v) || 1, o = ((V - v) * (u + U) - (U - u) * (v + V) < 0 ? -1 : 1) * .9 / l, [p, q] = [(V - v) * o, (u - U) * o];
  u += p, U += p, v += q, V += q;
  k.face([[u, v, z - long], [U, V, z - long], [U, V, z], [u, v, z]].map(s), VINE);
};
function meadow(k, s, wide, deep, n, high, seed) { const r = rng(`${seed} grass`); for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt((i + .5) / n), u = cos(a) * d * wide, v = sin(a) * d * deep, w = 5 + r() * 5, t = r() * PI; grass(k, s, [u - cos(t) * w, v - sin(t) * w], [u + cos(t) * w, v + sin(t) * w], -1, high * (.7 + r() * .5)); } }
// Windows with someone behind them, on the four walls of a box from -a to a.
function lit(k, s, a, floors, look, seed, share = .5) {
  const ink = {on: LIGHT, calm: CALM, red: ALARM}[look];
  if (ink) for (let f = 0; f < floors; f++) for (let w = 0; w < 4; w++) for (const e of [-.5, .5]) if (dice(`${seed} ${f} ${w} ${e} lit`) < share) {
    const at = (p, z) => { const o = a + .8, q = e * a + p; return s(w === 0 ? [q, o, z] : w === 1 ? [o, q, z] : w === 2 ? [q, -o, z] : [-o, q, z]); }, z = f * F;
    k.face([at(-2.3, z + 3.7), at(2.3, z + 3.7), at(2.3, z + 10.8), at(-2.3, z + 10.8)], ink, s([0, 0, z + 7]));
  }
}
function pine(k, s, tall) { k.lathe(s, [[1.3, -1], [1, tall * .3]], 5, TRUNK); for (const [r, a, b] of [[.3, .18, .55], [.23, .42, .78], [.15, .66, 1]]) k.lathe(s, [[tall * r, tall * a], [.2, tall * b]], 7, dim(GREEN, .7), a); }
// A great old tree: a trunk with roots and limbs, and clouds of leaves.
function oak(k, s, tall, tree) { k.lathe(s, [[tall * .16, -2], [tall * .08, tall * .12], [tall * .065, tall * .5]], 8, TRUNK); for (let n = 0; n < 5; n++) { const a = n * 1.257, d = tall * .3; k.limb(s, [0, 0, tall * .4], [cos(a) * d, sin(a) * d, tall * .66], tall * .035, tall * .02, TRUNK), tree(s([cos(a) * d, sin(a) * d, tall * .44]), tall / 34); } tree(s([0, 0, tall * .6]), tall / 28); }
function wheels(k, s, us, v) { for (const u of us) for (const e of [-1, 1]) k.lathe(([a, b, h]) => s([u + a, e * (v + h), 2.6 + b]), [[2.6, 0], [2.6, 1.4], [.1, 1.4]], 8, DARK); }
const PAINTS = [[128, 72, 46, RUST], [96, 116, 128, RUST], [160, 156, 140, RUST], [120, 78, 52, RUST]];
function car(k, s, n) {
  const ink = PAINTS[n % 4], top = [[-6, -4.6, 8], [3.4, -4.6, 8], [3.4, 4.6, 8], [-6, 4.6, 8]], roof = [[-4.4, -3.8, 12], [1.2, -3.8, 12], [1.2, 3.8, 12], [-4.4, 3.8, 12]];
  k.box(s, [-10.6, 10.4], [-5, 5], [2, 7], ink), k.box(s, [-10, 3.6], [-4.7, 4.7], [7, 8], ink), k.hexa(top.map(s), roof.map(s), as(DARK, PANES), dim(ink, .9)), wheels(k, s, [-6.5, 6.5], 4), k.face([[-9, -4, 8.1], [0, -4, 12.1], [0, 1, 12.1], [-9, 1, 8.1]].map(s), GREEN);
}
const legs = (k, s, a, b, tall, ink, w = 1.4) => { for (const u of [-a, a]) for (const v of [-b, b]) k.bar(s, [u, v, -2], [u, v, tall], w, ink); };
const ridge = (k, s, [a, b], z, high, ink) => { for (const e of [-1, 1]) k.face([[-a, e * b, z], [a, e * b, z], [a, 0, z + high], [-a, 0, z + high]].map(s), ink, s([0, 0, z - 9])); for (const e of [-1, 1]) k.face([[e * a, -b, z], [e * a, b, z], [e * a, 0, z + high], [e * a, 0, z + high]].map(s), dim(ink, .8), s([0, 0, z])); };
// One end of a high-rise that leans over, on what came off it.
function leaning(k, s, tip, yaw, floors, skin, a = 17) { const t = turned(s, 0, 0, -8, yaw, tip); cells(k, t, a, a, 3, 3, (i, j) => floors * F - (i === 2 ? (j + 1) * F : 0), {skin, foot: -6}); for (let n = 0; n < 6; n++) hang(k, t, [-a - n * .6, -a + n * 6], [-a - n * .6, -a + 7 + n * 6], floors * F - n * 9, 34 + n * 5); }
const HOMES = [[RED, 0], [RED, 1], [CON, 2], [PALE, 3], [[164, 134, 96, BRICK], 4], [RED, 5], [[160, 104, 80, BRICK], 6], [CON, 7], [PALE, 8], [CON, 9], [RED, 10], [[164, 134, 84, BRICK], 11]];

// ---------- each of them ----------

// `k` is a kit, `at(way)` its spot, turned so, `n` the number in its name, `look` how a chat is, `seed` its own, and `tree(place, size, what)` puts up something round.
export const SHAPES = {
  ruin(k, at, m, look, seed, tree) {
    const n = m % 9, s = at(), a = 25, full = 5 * F, r = rng(seed);
    k.box(s, [-29, 29], [-29, 29], [-3, .5], BARE, ROOF);
    if (n === 0) cells(k, s, a, a, 3, 3, (i, j) => i < 2 ? full : [full, 3, 1][j] === full ? full : j === 1 ? 2 * F : F, {skin: RED}), rubble(k, by(s, 20, 14), 17, 20, seed, 9, CRUMBS);
    if (n === 1) cells(k, s, a, a, 3, 3, (i, j) => i === 1 && j === 1 ? full - F : full, {skin: CON}), k.box(s, [-19, -11], [-17, -9], [full, full + 6], BARE);
    if (n === 2) cells(k, s, a, a, 4, 3, (i, j) => max(F, full + F - i * F * 1.5 - (i ? j * F * .5 : 0)), {skin: RED}), rubble(k, by(s, 18, 10), 20, 22, seed, 11, CRUMBS);
    if (n === 3) {
      cells(k, s, a, 21, 1, 1, () => 46, {skin: PALE});
      for (let c = 0; c < 6; c++) k.lathe(by(s, -21 + c * 8.4, 26), [[2.8, 0], [2.2, 2], [2, 36], [2.8, 38]], 8, BARE);
      k.box(s, [-26, 26], [20, 30.8], [38, 43.6], BARE), k.face([[-25, 30, 43], [25, 30, 43], [0, 30, 54], [0, 30, 54]].map(s), BARE), k.face([[-25, 30, 43], [0, 30, 54], [0, 20, 54], [-25, 20, 43]].map(s), ROOF), k.face([[25, 30, 43], [0, 30, 54], [0, 20, 54], [25, 20, 43]].map(s), ROOF);
      k.box(s, [-24, 24], [28, 34], [-2, 2], BARE), hang(k, s, [-25, 30.4], [2, 30.4], 43, 26), tree(s([0, -4, 45]), 2.2);
    }
    if (n === 4) { cells(k, s, a, a, 1, 1, () => full - F, {skin: as(PALE, OPEN)}); for (const [u, v] of [[-a, -a], [a, -a], [a, a], [-a, a], [0, a], [a, 0], [0, -a], [-a, 0]]) k.box(s, [u - 1.8, u + 1.8], [v - 1.8, v + 1.8], [-2, full - F + 1], BARE); for (const [u, v, w] of [[-10, -8, 0], [8, -12, 1], [4, 12, 3]]) car(k, turned(s, u, v, full - F, r() * 6), w); }
    if (n === 5) { cells(k, s, 27, 23, 4, 3, (i, j) => j === 1 && i % 3 ? 4 : i === 2 && j === 0 ? 26 : 39, {skin: RED, cut: DEEP}); for (let c = 0; c < 5; c++) k.bar(s, [-12 + c * 6, -9, 38], [-10 + c * 6, 9, 35 - c % 2 * 9], 1.6, IRON); }
    if (n === 6) for (const e of [-1, 1]) { const t = turned(s, e * 14, -e, -2, 0, e * .045); cells(k, t, 11, 24, 1, 3, () => full, {skin: CON}), rubble(k, by(s, e * 3, 22), 7, 8, `${seed} ${e}`, 4); }
    if (n === 7) [RED, CON, DEEP].forEach((ink, c) => { const t = by(s, -18 + c * 18, 0), h = 52 - c % 2 * 5; cells(k, t, 8.9, 19, 1, 1, () => h, {skin: ink}), k.sheet(t, [[-8, 19, 15], [8, 19, 15], [8, 27, 10], [-8, 27, 10]], .5, [TENT, CREAM, TEAL][c]), k.box(t, [-7, 7], [19, 19.6], [0, 11], as(DARK, PANES)), k.box(t, [3, 7], [-8, -3], [h, h + 7], DEEP); });
    if (n === 8) { cells(k, s, a, a, 5, 5, (i, j) => i % 4 && j % 4 ? 1 : F * (2 + floor(dice(`${seed} ${i} ${j}`) * 2.4)), {skin: PALE, cut: CON, roof: RUBBLE, whole: 99}); for (const [u, v, z] of [[-6, -5, 2], [7, 4, 1.8], [-2, 10, 1.6]]) tree(s([u, v, 0]), z); }
    for (const [u, v] of [[-27, 20], [27, -22]]) tree(s([u, v, 0]), .9 + r() * .5, 1);
  },
  tower(k, at, m, look, seed, tree) {
    const n = m % 6, {floors, yaw, tip} = tower(seed, n), s = tip ? turned(at(), 0, 0, -6, yaw, tip) : at(), a = 19, full = floors * F, r = rng(seed);
    rubble(k, s, 32, 32, seed, 10, n === 1 ? CRUMBS : RUBBLE);
    if (n === 0) cells(k, s, a, a, 3, 3, (i, j) => i + 2 - j > 2 ? full - F * (2 + (i + 2 - j) * 1) : full, {skin: CON});
    if (n === 1) cells(k, s, a, a, 5, 5, (i, j) => { const e = min(i, j, 4 - i, 4 - j); return full - F * [6, 2, 0][e]; }, {skin: RED, cut: RED});
    if (n === 2) { cells(k, s, a, a, 3, 3, (i, j) => i === 1 && j === 1 ? full - F * 2 : full, {skin: [88, 98, 98, GLASS]}); for (const [u, v] of [[-a, -a], [a, -a], [a, a], [-a, a]]) k.box(s, [u - 1.6, u + 1.6], [v - 1.6, v + 1.6], [0, full + 2], BARE); }
    if (n === 3) cells(k, s, 11, a, 2, 4, (i, j) => full + F * 2 - j * F * 2, {skin: CON});
    if (n === 4) cells(k, s, a, a, 3, 3, (i, j) => full, {skin: PALE}), k.box(s, [-5, 6], [a - 1, a + .4], [F * 3, full - F * 3], as(BARE, OPEN)), hang(k, s, [-9, a + 1], [10, a + 1], full - F * 3, 60), hang(k, s, [-7, a + 1.2], [8, a + 1.2], F * 7, 40), tree(s([0, a + 1, F * 6]), .8, 1);
    if (n === 5) { cells(k, s, a - 1, a - 1, 3, 3, (i, j) => full - F * ((i * 2 + j) % 3), {skin: as(GREY, OPEN)}); for (let c = 0; c < 4; c++) for (let e = 0; e < 3; e++) { const p = -a + e * a * 2 / 3, [u, v] = [[p, -a], [a, p], [-p, a], [-a, -p]][c]; k.bar(s, [u, v, 0], [u, v, full + (e * 7 + c * 5) % 17], 1.7, IRON); } for (let z = F * 2; z < full; z += F * 2) for (const e of [-1, 1]) k.bar(s, [-a, e * a, z], [a, e * a, z], 1.2, IRON), k.bar(s, [e * a, -a, z], [e * a, a, z], 1.2, IRON); }
    for (let c = 0; c < 4; c++) { const p = -a + r() * a, o = a + .6, h = full - F * (2 + floor(r() * 8)), w = 8 + r() * 12; hang(k, s, ...[[[p, o], [p + w, o]], [[o, p], [o, p + w]], [[p, -o], [p + w, -o]], [[-o, p], [-o, p + w]]][c], h, 40 + r() * 60); }
    if (n !== 3) for (const [u, v, z] of [[-12, -10, 1], [2, -13, .7], [-13, 6, .8]]) tree(s([u, v, full - 3]), z, 1);
    for (const [u, v] of [[-24, 20], [24, -14]]) tree(at()([u, v, 0]), 1);
  },
  // Two high-rises that fell against each other.
  lean(k, at, n, look, seed, tree) { const s = at(); leaning(k, by(s, -58, 0), -.36, 0, 13, CON), leaning(k, by(s, 58, 1.6), -.33, PI, 13, GREY); for (const e of [-1, 1]) rubble(k, by(s, e * 52, 4), 40, 34, `${seed} ${e}`, 12), tree(s([e * 30, 26, 0]), 1.7); hang(k, s, [-14, 4], [14, 4], 148, 60); },
  church(k, at, n, look, seed, tree) {
    const s = at(), a = 42, b = 26, wall = [138, 136, 122, ARCH];
    cells(k, by(s, -8, 0), a, b, 7, 5, (i, j) => i % 6 && j % 4 ? 1 : 26 + floor(dice(`${seed} ${i} ${j}`) * 3) * 8, {skin: wall, cut: wall, roof: RUBBLE, whole: 99});
    const t = by(s, 44, -14); cells(k, t, 11, 11, 1, 1, () => 104, {skin: wall}), k.lathe(t, [[16, 104], [8, 124], [.2, 156]], 4, [92, 88, 78, SLATE], .5), k.box(t, [11, 11.6], [-4, 4], [0, 16], [110, 48, 38, PLANK]);
    oak(k, by(s, -10, 0), 78, tree), rubble(k, by(s, 26, 22), 16, 12, seed, 6);
  },
  // A block of flats on its side, broken in three.
  toppled(k, at, n, look, seed, tree) { const s = at(); [[-74, 0, 46, 24, 52], [6, 5, 26, 21, 44], [70, 2, 22, 20, 40]].forEach(([u, v, a, b, h], i) => { cells(k, turned(s, u, v, 0, (i - 1) * .1, (i - 1) * .04), a, b, 1, 1, () => h, {skin: PALE, roof: as(PALE, GRID)}), hang(k, by(s, u, v), [-a * .7, b + 1], [a * .3, b + 1], h, 34); }); for (const u of [-24, 38]) rubble(k, by(s, u, 6), 22, 26, `${seed} ${u}`, 9); tree(s([-44, 0, 50]), 1.6), tree(s([100, 14, 0]), 1.7); },
  wheel(k, at, n, look, seed, tree) {
    const s = at(), R = 58, up = 74, rim = (r, a, v) => [cos(a) * r, v, up + sin(a) * r], N = 16;
    k.box(s, [-40, 40], [-34, 34], [-3, 5], BARE, ROOF);
    for (const v of [-5, 5]) for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, b = (i + 1) / N * 2 * PI; k.bar(s, rim(R, a, v), rim(R, b, v), 2, IRON), k.bar(s, rim(3, a, v * .6), rim(R, a, v), .9, OLD); if (i % 5) k.bar(s, rim(R * .82, a, v), rim(R * .82, b, v), 1, OLD); }
    for (let i = 0; i < N; i++) { const [u, , h] = rim(R, i / N * 2 * PI, 0); k.bar(s, [u, -5, h], [u, 5, h], 1, IRON); if (i % 4 === 3) continue; k.box(s, [u - 5, u + 5], [-4, 4], [h - 13, h - 8], i % 3 ? IRON : TEAL), k.box(s, [u - 5, u + 5], [-4, 4], [h - 3.4, h - 2], i % 3 ? OLD : CREAM); for (const e of [-4, 4]) k.bar(s, [u + e, 0, h - 9], [u + e, 0, h - 2], .7, OLD); }
    for (const e of [-1, 1]) for (const v of [-1, 1]) k.bar(s, [e * 32, v * 22, 4], [0, v * 7, up], 3.4, IRON), hang(k, s, [e * 26, v * 20], [e * 8, v * 10], 40, 30);
    k.bar(s, [0, -9, up], [0, 9, up], 6, OLD), tree(s([-30, 20, 5]), 1.4), rubble(k, by(s, 24, 14), 13, 12, seed, 5);
  },
  // A piece of the motorway on its piers, with its iron hanging out of the end.
  deck(k, at, n, look, seed, tree) {
    const s = at(), a = [106, 72, 56][n], z = 62, r = rng(seed);
    k.box(s, [-a, a], [-20, 20], [z - 7, z], BARE, [96, 96, 88, ROAD], true);
    for (const v of [-20, 20]) k.box(s, [-a, v > 0 ? a * .4 : a], [v - 1, v + 1], [z, z + 4], BARE), k.bar(s, [-a, v, z + 8], [v > 0 ? a * .2 : a, v, z + 8 - (v > 0 ? 5 : 0)], 1.2, IRON);
    for (let u = -a + 18; u < a; u += 62) k.lathe(by(s, u, 0), [[12, -3], [9, 4], [8.4, z - 12], [15, z - 7]], 9, BARE);
    for (let u = -a; u < a - 8; u += 22) for (const v of [-20.6, 20.6]) if (r() < .8) hang(k, s, [u, v], [u + 14 + r() * 8, v], z - 1, 12 + r() * 32);
    for (let i = 0; i < 7; i++) k.bar(s, [a - 1, -15 + i * 5, z - 3], [a + 7 + r() * 9, -16 + i * 5 + r() * 4, z - 12 - r() * 12], .9, IRON);
    for (const e of [-1, 1]) grass(k, s, [-a, e * 17], [a, e * 17], z, 5);
    car(k, turned(s, -a * .3, 6, z, .2 + r() * .4), n), tree(s([a * .35, -12, z]), .9, 1);
  },
  crane(k, at, n, look, seed) { const s = at(), P = [168, 88, 44, RUST]; k.box(s, [-22, -2], [-8, 8], [3, 14], P), k.box(s, [-18, -8], [-6, 5], [14, 22], P, OLD), k.box(s, [-7, -1], [-6, 6], [14, 21], as(DARK, PANES)); for (const v of [-9, 9]) k.box(s, [-24, 2], [v - 2.6, v + 2.6], [-1, 5], OLD); const p = (t, e, h) => [-4 + t * 74, e * (4 - t * 2), 12 + t * 26 + h * (6 - t * 2)]; for (const e of [-1, 1]) for (const h of [0, 1]) k.bar(s, p(0, e, h), p(1, e, h), 1.4, P); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) k.bar(s, p(i / 9, e, i % 2), p((i + 1) / 9, e, (i + 1) % 2), .8, P); k.bar(s, p(1, 0, 0), [70, 0, 4], .4, DARK); hang(k, s, [10, 4], [44, 3], 26, 16); },
  car(k, at, n, look, seed) { const s = at(dice(seed) * 6.3); car(k, s, n), grass(k, s, [-11, 6], [9, 6], -1, 6), grass(k, s, [8, -7], [-6, -7], -1, 7); },
  bus(k, at, n, look, seed) { const s = at(floor(dice(seed) * 4) * PI / 2 + .2), P = [168, 128, 48, RUST]; k.box(s, [-22, 22], [-7, 7], [3, 11], P), k.box(s, [-22, 22], [-6.8, 6.8], [11, 17], as(DARK, PANES)), k.box(s, [-22, 22], [-7, 7], [17, 20], P, as(P, MOSS)), wheels(k, s, [-14, 14], 6), hang(k, s, [-12, 7.3], [8, 7.3], 20, 13), meadow(k, s, 28, 14, 7, 9, seed); },
  truck(k, at, n, look, seed) { const s = at(floor(dice(seed) * 4) * PI / 2), P = [84, 94, 60, RUST]; k.box(s, [-19, 7], [-7, 7], [4, 8], dim(P, .7)), k.box(s, [-18, 6], [-6.8, 6.8], [8, 19], TENT), k.box(s, [8, 18], [-6.4, 6.4], [4, 11], P), k.box(s, [8, 14], [-6, 6], [11, 17], as(DARK, PANES), P), wheels(k, s, [-13, -5, 13], 6); },
  heap(k, at, n, look, seed) { const s = at(dice(seed) * 6); rubble(k, s, n === 1 ? 14 : 24, n === 1 ? 12 : 19, seed, n === 1 ? 5 : 12, n === 1 ? CRUMBS : RUBBLE); if (n !== 1) cells(k, turned(s, -4, -3, 2, .3, .16), 13, 2, 4, 1, i => F * (3 - i) + 6, {skin: CON, whole: 99}); },
  lamp(k, at, n, look, seed) { const s = at(dice(seed) * 6.3); k.bar(s, [0, 0, -2], [3, 0, 42], 1.5, STEEL), k.bar(s, [3, 0, 42], [13, 0, 39], 1.1, STEEL), k.box(s, [11, 16], [-1.4, 1.4], [37, 39.4], DARK), hang(k, s, [-2, 0], [5, .6], 38, 24); },
  signal(k, at, n, look, seed) { const s = at(dice(seed) * 6.3); k.bar(s, [0, 0, -2], [5, 0, 36], 1.6, OLD), k.box(by(s, 5, 0, 24), [-2, 2], [.4, 3.4], [0, 13], [118, 92, 40, RUST]); for (let c = 0; c < 3; c++) k.box(by(s, 5, 3.4, 25 + c * 4), [-1.1, 1.1], [-.4, .9], [0, 2.4], DARK); },
  board(k, at, n, look, seed) { const s = at(dice(seed) * 1.2 - .6); for (const u of [-12, 11]) k.bar(s, [u, 0, -3], [u + 1, 0, 46], 2, IRON); k.box(s, [-17, 17], [-1.6, 1.6], [26, 45], STEEL), k.box(s, [-15, 4], [1.6, 2.6], [28, 43], CREAM), hang(k, s, [2, 2.6], [16, 2.6], 45, 24); },
  shelter(k, at, n, look, seed) { const s = at(floor(dice(seed) * 2) * PI / 2); legs(k, s, 13, 5, 17, STEEL), k.sheet(s, [[-15, -7, 18], [15, -7, 18], [15, 7, 16], [-15, 7, 16]], 1, ROOF), k.box(s, [-13, 13], [-5.4, -5], [2, 15], as(DARK, PANES)), k.box(s, [-9, 9], [-3, 1], [4, 5.4], WOOD); },
  hole(k, at) { const s = at(); k.hoop(s, 17, 23, -2, 4, BARE, 14), k.face([[-16, -16, 1], [16, -16, 1], [16, 16, 1], [-16, 16, 1]].map(s), WATER); },
  // Straw stands in tufts, reeds with their feet in water.
  straw(k, at, n, look, seed) { meadow(k, at(), n ? 12 : 21, n ? 11 : 19, n ? 8 : 18, 15, seed); }, reeds(k, at, n, look, seed) { const s = at(); meadow(k, s, 11, 9, 7, 18, seed); },
  dead(k, at, n, look, seed) { const s = at(dice(seed) * 6), T = [104, 94, 78, PLANK]; k.limb(s, [0, 0, -2], [2, 0, 24], 1.8, 1, T); for (let i = 0; i < 6; i++) { const a = i * 2.4, z = 12 + i * 2.6; k.limb(s, [z / 12, 0, z], [cos(a) * 11, sin(a) * 11, z + 11], .8, .3, T); } },
  pine(k, at, n, look, seed) { pine(k, at(), 27 + dice(seed) * 15); },
  copse(k, at, n, look, seed, tree) { const s = at(), r = rng(seed); for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), d = 10 + r() * 5, p = [cos(a) * d, sin(a) * d]; i === n ? pine(k, by(s, ...p), 30 + r() * 10) : tree(s([...p, 0]), 1.1 + r() * .5); } tree(s([0, 13, 0]), 1, 1); },
  boat(k, at, n, look, seed) { const s = at(dice(seed) * 6), low = [[-9, -2.4, 0], [8, -1.6, 0], [8, 1.6, 0], [-9, 2.4, 0]], high = [[-11, -4.4, 5], [12, -1, 6], [12, 1, 6], [-11, 4.4, 5]]; k.hexa(low.map(s), high.map(s), WOOD, dim(WOOD, .5)); },

  // ---------- what those who live here put up ----------
  home(k, at, n, look, seed, tree) {
    const s = at(), [ink, r] = HOMES[n % 12], a = 14.6, h = 4 * F;
    cells(k, s, a, a, 1, 1, () => h, {skin: ink}), lit(k, s, a, 4, look, seed, .55);
    for (const [u, U, v, V] of [[-a - 1, a + 1, a - .8, a + 1], [-a - 1, a + 1, -a - 1, -a + .8], [a - .8, a + 1, -a + .8, a - .8], [-a - 1, -a + .8, -a + .8, a - .8]]) k.box(s, [u, U], [v, V], [h - 1, h + 3], BARE);
    k.box(s, [2, 7], [a, a + 1.6], [0, 9.6], WOOD), hang(k, s, [-a, a + 1], [-3, a + 1], h + 3.6, 44), hang(k, s, [-a - 1, -a], [-a - 1, 6], h + 3.6, 38);
    const t = by(s, 0, 0, h);
    if (r === 0 || r === 9 || r === 8) legs(k, t, 9, 8, 10, WOOD), k.sheet(t, [[-11, -10, 12], [11, -10, 11], [11, 10, 9], [-11, 10, 10]], .6, r === 0 ? BLUE : r === 9 ? ORANGE : [142, 66, 48, CLOTH]);
    else if (r === 1 || r === 10) k.box(t, [-9, 7], [-9, 5], [0, 9], WOOD, STEEL), k.lathe(by(t, 4, 7), [[3.6, 0], [3.6, 9], [.2, 11]], 8, IRON);
    else if (r === 2 || r === 7) k.face([[-11, 8, 3], [9, 8, 3], [9, -7, 12], [-11, -7, 12]].map(t), [52, 88, 136, SLATE]), legs(k, t, 9, 6, 4, STEEL), k.lathe(by(t, 9, 9), [[2, 0], [2, 5], [.1, 5]], 7, BLUE);
    else if (r === 6 || r === 11) k.lathe(by(t, -4, -4), [[6, 5], [6.4, 15], [.3, 19]], 9, IRON), legs(k, by(t, -4, -4), 4, 4, 6, WOOD), tree(t([8, 7, 0]), .6, 1);
    else { for (const v of [-7, 1, 9]) k.box(t, [-10, 8], [v - 2.6, v + 2.6], [0, 3.4], WOOD, GREEN); tree(t([9, -6, 0]), 1.1); }
  },
  zone(k, at, n, look, seed, tree) {
    const s = at(), a = half(`zone${n % 3}`) - 4, h = 36, W = [142, 134, 112, SLAB];
    k.face([[-a, -a, .6], [a, -a, .6], [a, a, .6], [-a, a, .6]].map(s), EARTH);
    for (const [u, U, v, V] of [[-a, a, -a, -a + 4], [-a, -a + 4, -a + 4, a - 4], [a - 4, a, -a + 4, a - 4], [-a, -12, a - 4, a], [12, a, a - 4, a]]) k.box(s, [u, U], [v, V], [-3, h], W, as(BARE, MOSS));
    for (const u of [-13, 13]) k.box(s, [u - 3, u + 3], [a - 6, a + 2], [-3, h + 5], W), k.box(s, [u - 1.4, u + 1.4], [a + 2, a + 3], [18, 23], LIGHT);
    k.box(s, [-11, -.4], [a - 3, a - 1], [0, h - 6], STEEL), k.box(s, [.4, 11], [a - 3, a - 1], [0, h - 6], STEEL);
    for (const u of [-1, 1]) for (const v of [-1, 1]) { const t = by(s, u * (a - 5), v * (a - 5)); k.box(t, [-9, 9], [-9, 9], [-3, h + 8], W), k.box(t, [-8, 8], [-8, 8], [h + 8, h + 16], as(DARK, PANES)), k.box(t, [-10, 10], [-10, 10], [h + 16, h + 18], BARE, ROOF, true), k.box(t, [4, 7], [4, 7], [h + 18, h + 22], LIGHT); }
    k.box(s, [-a * .1, a * .75], [-a + 8, -a + 32], [0, 20], PALE, ROOF), k.box(s, [a * .2, a * .2 + 5], [-a + 32, -a + 32.4], [0, 12], LIGHT);
    for (const [u, v] of [[-.6, -.4], [-.55, .1], [.6, .3], [-.2, .5]]) ridge(k, by(s, u * a, v * a), [13, 8], 0, 12, TENT); SHAPES.truck(k, w => by(s, a * .3, a * .25), 0, 0, `${seed} t`), k.lathe(by(s, -a * .3, 4), [[3, 0], [2.4, 5]], 7, IRON), k.lathe(by(s, -a * .3, 4), [[2, 5], [.2, 11]], 6, LIGHT);
    for (let c = 0; c < 6; c++) hang(k, s, [-a + 10 + c * a * .32, a + .6], [-a + 20 + c * a * .32, a + .6], h, 22 + c % 3 * 6), hang(k, s, [a + .6, -a + 10 + c * a * .32], [a + .6, -a + 22 + c * a * .32], h, 18 + c % 2 * 12);
    tree(s([-a - 5, 0, 0]), 1.3, 1), tree(s([a + 4, -a * .3, 0]), 1.2, 1);
  },
  mall(k, at, n, look, seed, tree) {
    const s = at(), a = half(`mall${n % 3}`) - 7, h = 42;
    k.box(s, [-a - 5, a + 5], [-a - 5, a + 5], [-3, .6], BARE, GRAVEL), cells(k, s, a, a, 3, 3, (i, j) => i === 1 && j === 1 ? 16 : h, {skin: [178, 172, 150, OPEN]});
    for (let c = 0; c < 4; c++) for (const e of c % 2 ? [-.34, .34] : [-.98, -.34, .34, .98]) { const [u, v] = [[e * a, a], [a, e * a], [e * a, -a], [-a, e * a]][c]; k.box(s, [u - 3, u + 3], [v - 3, v + 3], [0, h + 3], [178, 172, 150, SLAB]); }
    for (let c = 0; c < 4; c++) for (const [e, z] of [[-.66, 16], [.12, 4], [.66, 17], [.62, 4]]) if (dice(`${seed} ${c} ${e} ${z}`) < .7) { const o = a + .9, p = e * a, q = p + 13, f = (w, z) => [[w, o, z], [o, w, z], [w, -o, z], [-o, w, z]][c]; k.face([f(p, z), f(q, z), f(q, z + 9), f(p, z + 9)].map(s), LIGHT, s([0, 0, 9])); }
    k.sheet(s, [[-a * .5, a, 19], [a * .2, a, 19], [a * .2, a + 14, 16], [-a * .5, a + 14, 16]], 1.6, TEAL); for (const u of [-a * .48, a * .18]) k.bar(s, [u, a + 12, 0], [u, a + 12, 16], 2, STEEL);
    k.lathe(by(s, 0, 0, h), [[a * .46, 0], [a * .22, 13], [2, 24]], 4, (r, c) => (r + c) % 3 ? [96, 118, 120, GLASS] : null, .5), pine(k, by(s, 0, 0, 16), 62), pine(k, by(s, 9, 7, 16), 40), tree(s([-9, 8, 18]), 1.8);
    for (const [u, v] of [[-.7, -.5], [-.7, .3], [.2, .74], [.72, -.7], [-.3, -.76]]) k.box(by(s, u * a, v * a, h), [-8, 8], [-5, 5], [0, 3], WOOD, GREEN), tree(s([u * a + 11, v * a, h]), .6, 1);
    ridge(k, by(s, a * .7, a * .1, h), [8, 6], 0, 9, BLUE), ridge(k, by(s, a * .68, a * .5, h), [8, 6], 0, 9, ORANGE), hang(k, s, [a * .45, a + 3.4], [a, a + 3.4], h + 2, 40), hang(k, s, [a + 3.4, a * .5], [a + 3.4, a], h + 2, 42), hang(k, s, [-a - 3.4, -a * .5], [-a - 3.4, a * .4], h + 2, 30);
  },
  campus(k, at, n, look, seed, tree) {
    const s = at(), A = half(`campus${n % 3}`) - 3, D = 13, h = 40, wing = (t, long) => { cells(k, t, long, D, 1, 1, () => h, {skin: RED}), ridge(k, t, [long + 1, D + 2], h, 17, [92, 100, 108, SLATE]); for (const u of [-.6, .5]) k.box(t, [u * long - 2, u * long + 2], [2, 6], [h + 6, h + 22], DEEP); for (let c = 0; c < 6; c++) if (dice(`${seed} ${long} ${c}`) < .6) k.box(t, [-long * .85 + c * long * .3, -long * .85 + c * long * .3 + 4.6], [D, D + .9], [c % 2 ? 4 : 17, c % 2 ? 11 : 24], LIGHT); hang(k, t, [-long, D + .6], [-long * .5, D + .6], h, 34); };
    k.box(s, [-A, A], [-A, A], [-3, .6], DEEP, EARTH), wing(by(s, 0, -A + D + 2), A - 4), wing(turned(s, -A + D + 2, 14, 0, -PI / 2), A - 18);
    const t = by(s, A * .36, -A + D + 4); cells(k, t, 11, 14, 1, 1, () => 92, {skin: [158, 144, 112, BRICK]}), k.lathe(by(t, 0, 14, 74), [[.1, 0]], 3, DARK), k.box(t, [-6, 6], [14, 15], [70, 82], LIGHT), k.lathe(t, [[15, 92], [.3, 112]], 4, [92, 100, 108, SLATE], .5); for (const u of [-10, 10]) for (const v of [-13, 13]) k.box(t, [u - 2, u + 2], [v - 2, v + 2], [90, 104], DEEP);
    oak(k, by(s, -A * .02, A * .2), 62, tree); for (const [u, v] of [[.4, .1], [-.4, .62]]) ridge(k, by(s, u * A, v * A), [9, 7], 0, 10, CREAM); for (const v of [.45, .62]) k.box(by(s, A * .5, v * A), [-13, 13], [-5, 5], [0, 3], WOOD, GREEN);
    for (const [u, U, v, V] of [[-A + 1, A * .3, A - 4, A - 1], [A * .55, A - 1, A - 4, A - 1], [A - 4, A - 1, -A * .3, A - 4]]) k.box(s, [u, U], [v, V], [0, 9], DEEP, ROOF); for (const u of [A * .3, A * .55]) k.box(s, [u - 3, u + 3], [A - 5, A + 1], [0, 17], BARE);
  },
  hospital(k, at, n, look, seed, tree) {
    const s = at(), A = half(`hospital${n % 3}`) - 2, a = A * .62, h = 5 * F, t = by(s, -A * .28, -A * .28);
    k.box(s, [-A, A], [-A, A], [-3, .6], BARE, GRAVEL), cells(k, t, a, a, 4, 4, (i, j) => i === 3 ? j < 2 ? h - F * (1 + j) : F * (3 - j) + F : h, {skin: PALE});
    rubble(k, by(s, A * .55, -A * .1), A * .28, A * .4, seed, 12), lit(k, t, a, 5, 'on', seed, .5);
    k.box(s, [-A * .5, A * .62], [A * .34, A * .72], [0, 18], PALE, ROOF), k.box(s, [-6, 8], [A * .72, A * .72 + .5], [0, 11], LIGHT), k.box(s, [-10, 12], [A * .72, A * .9], [13, 15], BARE, BARE, true); for (const [u, v, w] of [[6, 2, 1], [2, 6, 2]]) k.box(by(s, 1, A * .9 + .2, 21), [-u, u], [w - 2, w], [-v, v], [74, 128, 78, PLAIN]);
    k.lathe(by(t, -a * .2, 0, h), [[17, 0], [17, 1.4], [.1, 1.4]], 16, BARE); for (const [u, U, w] of [[-6, -4, 7], [4, 6, 7], [-4, 4, 1]]) k.box(by(t, -a * .2, 0, h + 1), [u, U], [-w, w], [0, 1.4], CREAM);
    for (const [u, w] of [[-a + 1, a * .9], [-a * .1 + 1, a * .4]]) for (const [z, o] of [[h + 1, .3], [h - 22, 1]]) hang(k, t, [u, a + o], [u + w, a + o], z, 44); hang(k, t, [-a - .7, -a], [-a - .7, a], h + 1, 62);
    for (const [u, v] of [[-.86, .1], [-.84, .5], [-.7, .82], [.86, -.7]]) tree(s([u * A, v * A, 0]), 1.6);
    SHAPES.car(k, () => by(s, A * .5, A * .86), 2, 0, seed);
  },
  hotel(k, at, n, look, seed, tree) {
    const s = at(), A = half(`hotel${n % 3}`) - 2, D = 17, h = 5 * F, W = [170, 146, 104, BRICK];
    k.face([[-A, -A, 1.4], [A, -A, 1.4], [A, A, 1.4], [-A, A, 1.4]].map(s), WATER); for (const [u, U, v, V] of [[-A, A, A - 5, A], [A - 5, A, -A + 5, A - 5], [-A, A, -A, -A + 5], [-A, -A + 5, -A + 5, A - 5]]) k.box(s, [u, U], [v, V], [-3, 4], BARE, ROOF);
    const back = by(s, 4, -A + D + 8), side = by(s, -A + D + 8, 13); cells(k, back, A - 14, D, 6, 1, i => i > 3 ? h - F * (i - 3) : h, {skin: W}), cells(k, side, D, A - 29, 1, 4, () => h, {skin: W});
    lit(k, back, D, 5, 'on', seed, .4), lit(k, by(side, 0, A - 29 - D), D, 5, 'on', `${seed} s`, .5);
    const t = by(s, -A + D + 6, A - 20); k.lathe(t, [[15, 0], [15, h + 10], [17, h + 11], [17, h + 14]], 10, W), k.lathe(t, [[16, h + 14], [14, h + 23], [8, h + 31], [2.4, h + 35], [2, h + 42], [.2, h + 52]], 10, [84, 130, 118, RUST]);
    k.box(by(back, 0, 0, h), [-A * .4, -A * .1], [-7, 7], [8, 9], CREAM, CREAM, true), k.box(by(back, 0, 0, h), [0, A * .25], [-8, 8], [9, 10], BLUE, BLUE, true); for (const u of [-A * .38, -A * .12, A * .02, A * .23]) k.bar(back, [u, 6, h], [u, 6, h + 9], 1, WOOD);
    k.box(s, [-A * .2, -A * .2 + 8], [-A * .3, A - 4], [4, 5.4], BOARDS, WOOD, true); for (const [u, v] of [[.35, .3], [.1, .6], [.7, -.1]]) SHAPES.boat(k, () => by(s, u * A, v * A, 2), 0, 0, seed);
    hang(k, back, [A * .3, D + .7], [A - 16, D + .7], h - F, 52), hang(k, back, [-A * .3, D + .7], [A * .1, D + .7], h, 30), hang(k, side, [D + .7, -A * .3], [D + .7, A * .3], h, 38), tree(s([-A * .4, -A + 24, h]), .9, 1);
  },
  tent(k, at) { ridge(k, at(), [13, 9], -1, 14, TENT); },
  tarp(k, at) { const s = at(); legs(k, s, 11, 9, 15, WOOD), k.sheet(s, [[-14, -12, 17], [14, -12, 16], [14, 12, 13], [-14, 12, 14]], .6, BLUE), k.box(s, [-6, 6], [-4, 4], [0, 6], BOARDS); },
  barrels(k, at) { const s = at(); for (const [u, v, z, ink] of [[-4, 0, 0, BLUE], [4, 1, 0, BLUE], [0, -6, 0, IRON], [0, -1, 11, BLUE]]) k.lathe(by(s, u, v, z), [[3.6, 0], [3.9, 5], [3.6, 11], [.1, 11]], 8, ink); },
  beds(k, at, n, look, seed, tree) { const s = at(); for (const v of [-9, 0, 9]) k.box(s, [-13, 13], [v - 3.4, v + 3.4], [-2, 4], WOOD, [84, 66, 46, YARD]), k.box(s, [-12, 12], [v - 2, v + 2], [4, 7], GREEN); },
  fire(k, at) { const s = at(); for (let i = 0; i < 7; i++) { const a = i * .9; k.box(turned(s, cos(a) * 6, sin(a) * 6, 0, a), [-1.6, 1.6], [-1.8, 1.8], [-1, 2.4], BARE); } k.lathe(s, [[3.4, 1], [2.6, 6], [.2, 12]], 6, CALM), k.lathe(s, [[2, 1], [.2, 9]], 5, LIGHT); for (const a of [.5, 2.6]) k.box(turned(s, cos(a) * 13, sin(a) * 13, 0, a + PI / 2), [-7, 7], [-1.8, 1.8], [0, 4], TRUNK); },
  watch(k, at) { const s = at(); for (const u of [-1, 1]) for (const v of [-1, 1]) k.bar(s, [u * 8, v * 8, -2], [u * 6, v * 6, 38], 1.8, WOOD); for (const e of [-1, 1]) k.bar(s, [-7.6, e * 7.6, 4], [6.4, e * 6.4, 30], 1.1, WOOD), k.bar(s, [e * 7.6, -7.6, 4], [e * 6.4, 6.4, 30], 1.1, WOOD); k.box(s, [-9, 9], [-9, 9], [36, 45], BOARDS, WOOD, true), legs(k, by(s, 0, 0, 44), 8, 8, 10, WOOD), k.lathe(s, [[14, 54], [.2, 63]], 4, STEEL, .5); },
  bags(k, at) { const s = at(); for (let i = 0; i < 9; i++) { const a = -.4 + i * .42; for (const z of [0, 3.6]) k.box(turned(s, cos(a) * 11, sin(a) * 9, z + i % 2 * .7, a + PI / 2), [-3.4, 3.4], [-2, 2], [0, 3.4], [146, 126, 88, CLOTH]); } },
  block(k, at) { const s = at(); for (const u of [-13, 0, 13]) k.hexa([[u - 6, -4, -1], [u + 6, -4, -1], [u + 6, 4, -1], [u - 6, 4, -1]].map(s), [[u - 6, -1.4, 12], [u + 6, -1.4, 12], [u + 6, 1.4, 12], [u - 6, 1.4, 12]].map(s), BARE); },
  box(k, at, n) { const s = at(), ink = n ? [150, 58, 46, RUST] : [58, 96, 148, RUST]; k.box(s, [-20, 20], [-8, 8], [0, 17], ink, ROOF), k.box(s, [2, 11], [8, 8.9], [1, 14], DARK), hang(k, s, [-18, 8.6], [-4, 8.6], 17, 13); },
  crates(k, at) { const s = at(); for (const [u, v, z, w] of [[-6, -3, 0, 5], [5, -2, 0, 4.4], [0, 7, 0, 3.6], [-5, -3, 10, 4]]) k.box(by(s, u, v, z), [-w, w], [-w, w], [0, w * 2], BOARDS); },
  line(k, at) { const s = at(); for (const u of [-14, 14]) k.bar(s, [u, 0, -2], [u, 0, 20], 1.4, WOOD); k.bar(s, [-14, 0, 19], [14, 0, 19], .4, DARK), [CREAM, BLUE, ORANGE, CREAM].forEach((ink, q) => k.box(s, [-12 + q * 6.4, -7.4 + q * 6.4], [-.2, .2], [8 + q % 2 * 3, 18.4], ink)); },
  solar(k, at) { const s = at(); legs(k, s, 11, 5, 8, STEEL), k.sheet(s, [[-14, 9, 5], [14, 9, 5], [14, -7, 17], [-14, -7, 17]], .8, [46, 82, 134, SLATE]); },
  motor(k, at) { const s = at(); k.box(s, [-10, 10], [-5, 5], [3, 13], [150, 116, 48, RUST]), wheels(k, s, [-5, 5], 4), k.bar(s, [6, 2, 13], [6, 2, 18], 1.4, DARK); },
  flood(k, at) { const s = at(); k.bar(s, [0, 0, -2], [0, 0, 34], 1.4, STEEL); for (const e of [-1, 1]) k.bar(s, [e * 7, 0, -1], [0, 0, 12], 1, STEEL), k.box(s, [e * 4 - 3, e * 4 + 3], [0, 2.4], [33, 38], LIGHT); },
  table(k, at) { const s = at(); k.box(s, [-9, 9], [-4, 4], [7, 8.4], BOARDS, BOARDS, true), legs(k, s, 7, 3, 7, WOOD); for (const v of [-8, 8]) k.box(s, [-9, 9], [v - 1.6, v + 1.6], [3.6, 4.8], WOOD, WOOD, true); },
  mesh(k, at) { const s = at(); for (const u of [-16, 0, 16]) k.bar(s, [u, 0, -2], [u, 0, 18], 1.3, STEEL); for (const z of [2, 6, 10, 14, 17.6]) k.bar(s, [-16, 0, z], [16, 0, z], .5, STEEL); for (let u = -13; u < 16; u += 4) k.bar(s, [u, 0, 1], [u, 0, 17], .4, STEEL); hang(k, s, [-10, .6], [4, .6], 18, 14); },
  stall(k, at) { const s = at(); legs(k, s, 9, 7, 16, WOOD), k.box(s, [-9, 9], [1, 7], [0, 7], BOARDS); for (let q = 0; q < 5; q++) k.sheet(s, [[-12 + q * 4.8, -9, 20], [-7.2 + q * 4.8, -9, 20], [-7.2 + q * 4.8, 11, 14], [-12 + q * 4.8, 11, 14]], .5, q % 2 ? CREAM : [150, 62, 48, CLOTH]); },
};
const ROUND = {tree: [0, 1.15], bloom: [0, 1.1], bush: [1, 1.5], fern: [1, 1.2]};
const NAME = /^og-m-([a-z]+)(\d*)(?:-([a-z]+))?$/;
export const sort = name => { const [, what, n, look] = NAME.exec(name) ?? []; return SHAPES[what] || ROUND[what] ? [what, +n, look] : null; };
export const shaped = name => !!sort(name);

// ---------- all of it ----------

// What a tree is drawn as: see `plant` in ride.js. Some have blossom, and some have dried up.
const TREE = {what: 0, reach: [.8, 1.5]}, BUSH = {what: 1, reach: [.56, .56]}, BLOOM = {what: .4, reach: [.8, 1.5]}, DRY = {what: .2, reach: [.8, 1.5]};
export function stand(tools, {land, all, rail}) {
  const {detailed: {mesh, parts}, high, plant, pool, pools, shady} = tools;
  const part = (x, y, r, make) => { const from = mesh.i.length; make(), mesh.i.length > from && parts.push({x, y, r, levels: [{off: 0, from, many: mesh.i.length - from}]}); };
  const put = (name, x, y, z) => {
    const [what, n, look] = sort(name) ?? [], seed = seeded(name, x, y), lies = turnedBy(what, n, seed);
    if (ROUND[what]) return plant(mesh, ROUND[what][1] * (.8 + dice(seed) * .6), what === 'bloom' ? BLOOM : what === 'tree' ? dice(`${seed} dry`) < .16 ? DRY : TREE : BUSH, x, y, z / 16);
    if (what) SHAPES[what](kit(mesh, dice(`${x} ${y} wakes`) * .6), (way = 0) => here(x, y, z / 16, way + lies), n, look, seed, ([a, b, c], size, sort = 0) => plant(mesh, size, sort ? BUSH : TREE, a, b, c));
  };
  for (const c of all) {
    const draw = kinds[c.kind]?.map.town;
    if (!draw) continue;
    const ground = high(c.x, c.y), up = !land.awake || land.awake.has(c.key), looks = Array(c.k ?? 3).fill(up ? 'on' : 'off');
    part(c.x, c.y, c.ext + 5, () => draw({stand: (name, x, y, z) => { put(name, x, y, max(ground, z)), shady.push([x, y, /home/.test(name) ? 1 : .5, /home/.test(name) ? 2.4 : .4]); }, ground}, c, {looks, awake: up ? looks.length : 0}));
    if (up) for (let n = 0; n < 5; n++) pool(pools, c.x + cos(n * .5) * c.ext * .5, c.y + sin(n * .5) * c.ext * .5, ground / 16 + .06, 2.4, .1 + n * .06);
  }
  // What grows and lies along the line, where the map has nothing in the way of it.
  const r = rng('along the line'), few = ['og-m-straw0', 'og-m-tree0', 'og-m-heap1', 'og-m-bush0', 'og-m-straw0', 'og-m-pine0', 'og-m-fern', 'og-m-straw1', 'og-m-tree1', 'og-m-car1', 'og-m-heap0', 'og-m-straw0'];
  rail.line.forEach(([x, y], n) => {
    if (n % 9) return;
    for (const e of [-1, 1]) {
      const p = rail.line[(n + 1) % rail.line.length], way = Math.atan2(p[1] - y, p[0] - x), d = e * (2 + r() * 3.2), u = x - sin(way) * d, v = y + cos(way) * d, name = few[floor(r() * few.length)];
      if (land.field(land.clear, ...land.at(u, v)) < .5 || land.field(land.flood, ...land.at(u, v)) < .6 || rail.line.some(([a, b]) => hypot(a - u, b - v) < 1.7)) continue;
      part(u, v, 3, () => put(name, u, v, high(u, v)));
    }
  });
  const wild = scatter(land);
  let next = wild.next();
  while (!next.done) next = wild.next();
  for (const [u, v, name, z] of next.value) { const [x, y] = land.tile(u, v); part(x, y, /tower|ruin|lean|church|toppled|wheel|deck/.test(name) ? 8 : 3, () => put(name, x, y, z)); }
}
