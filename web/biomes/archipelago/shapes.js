// What stands on the islands and in the sea as those on the train see it: for the sprites of the map a shape of flat faces, each made of something that skins.js draws. SHAPES has one entry for each sort of sprite, by what
// its name says it is.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {rng} from '../../ground.js';
import {by, here, kit, turned} from '../../kit.js';
import {kinds} from './kinds.js';
import {scatter} from './land.js';
import {KARST, VOLCANO, half, seeded, turnOf} from './reach.js';
import {MADE} from './skins.js';

const {PI, abs, cos, floor, hypot, max, min, sin, sqrt} = Math, {PLAIN, PLASTER, HOUSE, TEAK, THATCH, TILE, STONE, CARVED, GOLD, IVY, ROCK, LAMP, PANES, LEAFY, POOL, CLOTH, STRIPES, LAVA, FALL, SAND, BAMBOO, ASH, LAWN} = MADE;
const as = (ink, made) => [ink[0], ink[1], ink[2], made], dim = (ink, by) => [ink[0] * by, ink[1] * by, ink[2] * by, ink[3]];
export const WHITE = [240, 236, 224, PLASTER], WOOD = [134, 88, 54, TEAK], DARKWOOD = [88, 56, 38, TEAK], PALEWOOD = [186, 140, 88, TEAK], STRAW = [212, 176, 108, THATCH], REEDS = [206, 172, 104, BAMBOO], CLAY = [206, 106, 62, TILE], RED = [206, 58, 48, TILE], BLUE = [52, 104, 184, TILE], GREEN = [58, 132, 96, TILE], SLATE = [104, 110, 124, TILE];
export const IRON = [70, 68, 76, PLAIN], STEEL = [176, 180, 186, PLAIN], DARK = [40, 36, 42, PLAIN], CREAM = [242, 232, 208, CLOTH], LEAVES = [90, 140, 60, LEAFY], VINE = [70, 120, 50, IVY], BLOSSOM = [206, 44, 66, IVY], TRUNK = [128, 92, 62, TEAK], LIGHT = [255, 208, 118, LAMP], SANDY = [230, 206, 156, SAND], GRASSY = [110, 150, 70, LAWN], PAVED = [214, 196, 158, STONE], GREY = [158, 156, 150, STONE];
const CALM = [224, 158, 84, LAMP], ALARM = [236, 88, 66, LAMP], WATER = [66, 198, 196, POOL], DEEP = [44, 152, 176, POOL], LIME = [199, 189, 163, ROCK], FALLS = [200, 236, 240, FALL], GILT = [232, 176, 66, GOLD], OLD = [188, 164, 118, CARVED], FORT = [226, 194, 124, STONE], BONE = [238, 230, 208, PLAIN], HOT = [255, 160, 60, LAVA], BLACK = [86, 78, 82, ASH], SAIL = [240, 228, 200, CLOTH];
const F = 13;  // how high a floor is

// ---------- what all of them are built of ----------

const face = (k, s, four, ink, from) => k.face(four.map(s), ink, from && s(from));
const flat = (k, s, [u, U], [v, V], z, ink) => face(k, s, [[u, v, z], [U, v, z], [U, V, z], [u, V, z]], ink, [(u + U) / 2, (v + V) / 2, z - 9]);
// Roofs on walls that go from -a to a and from -b to b: with a ridge, with a point, and one that turns up at its corners.
const gable = (k, s, [a, b], z, high, ink, wall) => { for (const e of [-1, 1]) face(k, s, [[-a, e * b, z], [a, e * b, z], [a, 0, z + high], [-a, 0, z + high]], ink, [0, 0, z - 9]), wall && face(k, s, [[e * (a - 1.6), -b + 2, z], [e * (a - 1.6), b - 2, z], [e * (a - 1.6), 0, z + high - 2], [e * (a - 1.6), 0, z + high - 2]], wall, [0, 0, z]); };
const hip = (k, s, [a, b], z, high, ink, top = 0) => { const c = max(0, a - b), d = max(0, b - a); for (const e of [-1, 1]) face(k, s, [[-a, e * b, z], [a, e * b, z], [c + top, e * (d + top), z + high], [-c - top, e * (d + top), z + high]], ink, [0, 0, z - 9]), face(k, s, [[e * a, -b, z], [e * a, b, z], [e * (c + top), d + top, z + high], [e * (c + top), -d - top, z + high]], ink, [0, 0, z - 9]); };
const swept = (k, s, a, z, high, ink) => { hip(k, s, [a, a], z, high * .3, ink, a * .55), hip(k, s, [a * .55, a * .55], z + high * .3, high * .7, ink, a * .22); for (const [p, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.limb(s, [p * a * .8, q * a * .8, z + high * .1], [p * a * 1.14, q * a * 1.14, z + high * .28], a * .05 + .3, .3, ink); };
const legs = (k, s, a, b, tall, ink = WOOD, w = 1.6, from = -3) => { for (const u of [-a, a]) for (const v of [-b, b]) k.bar(s, [u, v, from], [u, v, tall], w, ink); };
export const hang = (k, s, [u, v], [U, V], z, long, ink = VINE) => { const l = hypot(U - u, V - v) || 1, o = ((V - v) * (u + U) - (U - u) * (v + V) < 0 ? -1 : 1) * 1.15 / l, p = (V - v) * o, q = (u - U) * o; k.face([[u + p, v + q, z - long], [U + p, V + q, z - long], [U + p, V + q, z], [u + p, v + q, z]].map(s), ink); };
// Windows with someone behind them, on the four walls of a box.
function lit(k, s, [a, b], floors, look, seed, share = .6) {
  const ink = {on: LIGHT, calm: CALM, red: ALARM}[look];
  if (ink) for (let f = 0; f < floors; f++) for (let w = 0; w < 4; w++) for (const e of [-.5, .5]) if (dice(`${seed} ${f} ${w} ${e} lit`) < share) {
    const A = w % 2 ? b : a, o = (w % 2 ? a : b) + .7, z = f * F, at = (p, h) => { const q = e * A + p; return w === 0 ? [q, o, h] : w === 1 ? [o, q, h] : w === 2 ? [q, -o, h] : [-o, q, h]; };
    face(k, s, [at(-1.8, z + 3.8), at(1.8, z + 3.8), at(1.8, z + 10.4), at(-1.8, z + 10.4)], ink, [0, 0, z + 7]);
  }
}
const walls = (k, s, a, b, z, h, ink, top = SANDY) => k.box(s, [-a, a], [-b, b], [z, h], ink, top);
const door = (k, s, u, v, w, h, ink = DARKWOOD) => k.box(s, [u - w, u + w], [v, v + 1.6], [0, h], ink);
const window = (k, s, u, v, z, w = 2, h = 5, ink = LIGHT) => k.box(s, [u - w, u + w], [v, v + .6], [z, z + h], ink);
// A rock that's been carved by the rain: `rings` are [how far out, how high], and no two of its sides are alike. `ink(ring)` is what it's of.
function crag(k, s, rings, seed, ink, sides = 11, rough = .2, wide = 1) {
  const r = rng(`${seed} crag`), lean = Array.from({length: sides}, () => 1 - rough / 2 + r() * rough), mid = [0, 0, rings[0][1]];
  const all = rings.map(([o, h], n) => Array.from({length: sides}, (_, i) => { const a = i / sides * 2 * PI, l = o * lean[i] * (1 + (r() - .5) * rough * .5); return [cos(a) * l * wide, sin(a) * l, h + (n && n < rings.length - 1 ? (r() - .5) * 5 : 0)]; }));
  for (let n = 1; n < all.length; n++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; face(k, s, [all[n - 1][i], all[n - 1][j], all[n][j], all[n][i]], typeof ink === 'function' ? ink(n - 1, i) : ink, [0, 0, rings[n][1] === rings[n - 1][1] ? mid[2] - 20 : (rings[n][1] + rings[n - 1][1]) / 2 - (rings[n][0] < rings[n - 1][0] * .8 ? 9 : 0)]); }
  const top = all.at(-1), c = [0, 0, rings.at(-1)[1] + 2], of = typeof ink === 'function' ? ink(rings.length - 1, 0) : ink;
  for (let i = 0; i < sides; i++) face(k, s, [top[i], top[(i + 1) % sides], c, c], of, [0, 0, mid[2] - 20]);
}
// A needle of limestone with woods on its head, wider there than at the water, where the sea has eaten into it.
function needle(k, s, r, high, seed, tree, n = 4) {
  crag(k, s, [[r * .86, -6], [r * .74, 3], [r * .98, 14], [r * 1.02, high * .42], [r * .93, high * .7], [r * 1.05, high * .88], [r * 1.14, high * .92], [r * .84, high], [r * .4, high + r * .22]], seed, m => m > 4 ? LEAVES : LIME, 11, .3);
  const d = rng(`${seed} head`);
  for (let i = 0; i < 7; i++) { const a = d() * 6.3, o = r * 1.07, b = a + .55; hang(k, s, [cos(a) * o, sin(a) * o], [cos(b) * o, sin(b) * o], high * .92, high * (.12 + d() * .3)); }
  for (let i = 0; i < n; i++) { const a = i * 2.4 + d(), o = r * sqrt(i / n) * .8; tree(s([cos(a) * o, sin(a) * o, high + r * .1]), .9 + d() * .5, i % 2 ? 0 : 2); }
  for (let i = 0; i < n; i++) { const a = i * 2.1 + d(), o = r * .9; tree(s([cos(a) * o, sin(a) * o, high * .93]), 1.1 + d() * .6, 1); }
}
// A hull `L` long both ways from its middle and `W` wide, with its deck `H` up: round at the back and sharp in front.
function hull(k, s, L, W, H, low, strake = low, deck = PALEWOOD, {bow = 1.5, stern = 1.2, blunt = .75, keel = -3} = {}) {
  const N = 8, rib = i => { const f = i / N, u = -L + 2 * L * f, w = W * (f < .5 ? blunt + (1 - blunt) * sin(f * PI) : sqrt(max(0, 1 - ((f - .5) * 2) ** 2.4))), h = H * (1 + (bow - 1) * max(0, f * 2 - 1) ** 2 + (stern - 1) * max(0, 1 - f * 2.4)); return {u, w, h}; };
  for (let i = 0; i < N; i++) {
    const a = rib(i), b = rib(i + 1);
    for (const e of [-1, 1]) for (const [p, q, x, y, ink] of [[.5, .88, 0, .55, low], [.88, 1, .55, 1, strake]]) { const at = (r, w, z) => [r.u + (z > .5 && r.u > 0 ? r.u / L * H * .2 : 0), e * r.w * w, keel + (r.h - keel) * z]; face(k, s, [at(a, p, x), at(b, p, x), at(b, q, y), at(a, q, y)], ink, [(a.u + b.u) / 2, 0, a.h]); }
    face(k, s, [[a.u, -a.w, a.h - 1], [b.u, -b.w, b.h - 1], [b.u, b.w, b.h - 1], [a.u, a.w, a.h - 1]], deck, [a.u, 0, -9]);
  }
  const a = rib(0); face(k, s, [[a.u, -a.w * .7, keel], [a.u, a.w * .7, keel], [a.u, a.w, a.h], [a.u, -a.w, a.h]], strake, [0, 0, H / 2]);
}
// A square-rigged ship. With `torn` it has lost most of its sails.
function rigged(k, s, L, torn) {
  const W = L * .28, H = L * .3, r = rng(`rigged ${L}`);
  hull(k, s, L, W, H, DARKWOOD, WOOD, PALEWOOD, {bow: 1.35, stern: 1.7});
  k.box(s, [-L * .98, -L * .62], [-W * .74, W * .74], [H, H * 1.9], WOOD, PALEWOOD), window(k, turned(s, -L - .2, 0, 0, PI / 2), 0, 0, H * 1.1, W * .5, H * .45);
  k.bar(s, [L * .9, 0, H * 1.3], [L * 1.35, 0, H * 1.9], 1.8, DARKWOOD);
  for (const [u, t] of [[-L * .48, 1.5], [L * .04, 1.85], [L * .5, 1.5]]) {
    const top = L * t * .82 + H; k.lathe(by(s, u, 0), [[1.3, H], [.7, top]], 6, DARKWOOD), k.lathe(by(s, u, 0), [[1.2, top * .8], [2.6, top * .83], [2.6, top * .86]], 8, WOOD);
    for (const [f, w] of [[.42, 1], [.66, .78], [.86, .55]]) { const z = H + (top - H) * f, a = W * 1.5 * w; k.bar(s, [u, -a, z], [u, a, z], 1.1, DARKWOOD); if (torn ? r() < .4 : true) { const low = z - (top - H) * (torn ? .1 + r() * .1 : .2); for (const [p, q] of [[-1, 0], [0, 1]]) face(k, s, [[u + 1, p * a, low], [u + 1, q * a, low], [u + (q ? 3.4 : 3.4), q * a * .95, z], [u + 3.4, p * a * .95, z]], SAIL); } }
    for (const e of [-1, 1]) k.bar(s, [u - 3, e * W, H], [u, 0, top * .84], .35, DARK);
  }
  if (!torn) face(k, s, [[L * .56, 0, H * 1.6], [L * 1.28, 0, H * 1.9], [L * .52, 0, H + L * .9], [L * .52, 0, H + L * .9]], SAIL);
}
const PAINTS = [[86, 148, 200], [214, 92, 72], [236, 204, 120], [240, 236, 224], [84, 164, 132]];
const boat = (k, s, L, ink = WOOD) => { hull(k, s, L, L * .3, 3.6, ink, dim(ink, .8), PALEWOOD, {bow: 1.7, stern: 1.1, keel: -2}); for (const u of [-.4, .2]) k.box(s, [u * L - .8, u * L + .8], [-L * .26, L * .26], [3.4, 4.2], PALEWOOD); };
const shade = (k, s, r, h, ink = [210, 62, 52, STRIPES]) => { k.bar(s, [0, 0, -1], [0, 0, h], .9, WOOD), k.lathe(s, [[r, h - r * .36], [.2, h + 1]], 10, (_, n) => n % 2 ? CREAM : as(ink, CLOTH)); };
const parasol = (k, s, r, h) => { k.bar(s, [0, 0, -1], [0, 0, h], 1.1, WOOD), k.lathe(s, [[r, h - r * .46], [r * .5, h - r * .1], [.2, h + r * .2]], 10, STRAW); };
const lounger = (k, s, ink) => { k.sheet(s, [[-5, -1.8, 2], [3, -1.8, 2], [3, 1.8, 2], [-5, 1.8, 2]], .6, as(ink, STRIPES)), k.sheet(s, [[3, -1.8, 2], [6.4, -1.8, 5], [6.4, 1.8, 5], [3, 1.8, 2]], .6, as(ink, STRIPES)); };
// A hut with a roof of palm leaves, on legs as high as `up`.
function hut(k, s, a, up, h, look, seed, ink = PALEWOOD) {
  legs(k, s, a, a, up, WOOD, 2, -6), k.box(s, [-a - 2, a + 2], [-a - 2, a + 2], [up - 1, up + .6], WOOD, PALEWOOD, true), walls(k, by(s, 0, 0, up), a - 1, a - 1, 0, h, ink);
  for (let w = 0; w < 4; w++) { const t = turned(s, 0, 0, up, w * PI / 2); look ? window(k, t, a * .36, a - 1, h * .3, a * .22, h * .45, look) : 0, door(k, t, -a * .36, a - 1, a * .2, h * .74); }
  hip(k, s, [a + 3.6, a + 3.6], up + h - 2, a * 1.1, STRAW, .6);
}
// A flight of steps from r to R out along the way from corner to corner, and down from z to 0. None is as high as one of the `flats` it passes, or the two would flicker.
function steps(k, s, r, R, z, w, ink, n, flats = []) { const t = turned(s, 0, 0, 0, PI / 4); for (let i = 0; i < n; i++) { const u = r + (R - r) * i / n, near = h => flats.some(f => abs(h - f) < .35) ? near(h - .4) : h, top = near(z * (1 - i / n) - .4); k.box(t, [u - 1, u + (R - r) / n], [-w, w], [max(-2.3, near(z * (1 - (i + 1) / n) - 8.6)), top], ink); } for (const e of [-1, 1]) k.hexa([[r, e * (w + 1.5) - 1.5, z - 10], [R, e * (w + 1.5) - 1.5, -3], [R, e * (w + 1.5) + 1.5, -3], [r, e * (w + 1.5) + 1.5, z - 10]].map(t), [[r, e * (w + 1.5) - 1.5, z + 4], [R, e * (w + 1.5) - 1.5, 4], [R, e * (w + 1.5) + 1.5, 4], [r, e * (w + 1.5) + 1.5, z + 4]].map(t), ink); }
const merlons = (k, s, [u, U], v, z, ink, along) => { const l = U - u, n = max(2, floor(l / 9)); for (let i = 0; i < n; i++) { const p = u + (i + .5) * l / n; k.box(s, ...(along ? [[p - 2.4, p + 2.4], [v - 1.6, v + 1.6]] : [[v - 1.6, v + 1.6], [p - 2.4, p + 2.4]]), [z, z + 4], ink); } };

// ---------- houses ----------

const Y = [230, 190, 116, HOUSE], W = as(WHITE, HOUSE), R = [214, 104, 86, HOUSE], G = [132, 190, 128, HOUSE], B = [98, 148, 206, HOUSE], T = [88, 160, 134, HOUSE];
const PLASTERED = [[Y, 'hip', RED], [T, 'hip', [216, 164, 104, THATCH]], [W, 'umbrella'], [R, 'awning'], [G, 'gable', BLUE], [B, 'tank'], [W, 'cupola', RED], [Y, 'garden'], [W, 'solar', CLAY], [R, 'pergola'], [G, 'swept', GREEN], [B, 'lookout', RED]];
function villa(k, s, n, look, seed, tree) {
  const [ink, top, roof] = PLASTERED[n], a = 12.4, h = 3 * F + 1;
  flat(k, s, [-16, 16], [-16, 16], .6, GRASSY), walls(k, s, a, a, -4, h, ink), lit(k, s, [a, a], 3, look, seed), door(k, s, -4, a, 2.2, 9, [150, 62, 46, TEAK]), door(k, turned(s, 0, 0, 0, -PI / 2), 5, a, 2.2, 9, [60, 104, 152, TEAK]);
  k.box(s, [-1, 10], [a, a + 3.4], [F * 1.9, F * 1.9 + 1], WOOD, WOOD, true); for (const u of [-.6, 9.6]) k.bar(s, [u, a + 3, F * 1.9], [u, a + 3, F * 1.9 + 4.4], .7, DARKWOOD); k.bar(s, [-.6, a + 3, F * 1.9 + 4.4], [9.6, a + 3, F * 1.9 + 4.4], .8, DARKWOOD), hang(k, s, [0, a + 3], [9, a + 3], F * 1.9 + 2, 6, BLOSSOM);
  hang(k, s, [a, -a + 1], [a, -2], h - 1, 34, BLOSSOM), hang(k, s, [-a, a - 2], [-a, 1], h, 20), tree(s([-15, 8, 0]), .7, 4), tree(s([14, 13, 0]), .6, 1), tree(s([15, -9, 0]), .8, 4);
  const t = by(s, 0, 0, h);
  if (roof && top !== 'cupola' && top !== 'lookout' && top !== 'solar') return top === 'hip' ? hip(k, t, [a + 3, a + 3], 0, 15, roof) : top === 'swept' ? swept(k, t, a + 3, 0, 20, roof) : gable(k, t, [a + 3, a + 3], 0, 14, roof, ink);
  if (top === 'cupola') return hip(k, t, [a + 3, a + 3], 0, 8, roof, 4), walls(k, by(t, 0, 0, 7), 4, 4, 0, 8, WHITE), window(k, by(t, 0, 0, 7), 0, 4, 2), hip(k, by(t, 0, 0, 15), [5.6, 5.6], 0, 7, roof);
  if (top === 'solar') return gable(k, t, [a + 3, a + 3], 0, 12, roof, ink), face(k, t, [[-11, 14, 1.8], [11, 14, 1.8], [11, 3, 11], [-11, 3, 11]], [44, 78, 148, PANES], [0, 0, 0]);
  for (const e of [-1, 1]) k.box(t, [-a - .6, a + .6], [e * a - .8, e * a + .8], [-1, 3], ink), k.box(t, [e * a - .8, e * a + .8], [-a + .8, a - .8], [-1, 3], ink);
  if (top === 'umbrella') parasol(k, t, 8, 12), tree(t([8, 8, 0]), .5, 4);
  else if (top === 'awning') legs(k, t, 9, 8, 9, WOOD, 1.2, 0), k.sheet(t, [[-11, -10, 11], [11, -10, 11], [11, 10, 8], [-11, 10, 8]], .6, [92, 156, 214, STRIPES]);
  else if (top === 'tank') k.lathe(by(t, -5, -5), [[4.6, 2], [4.6, 13], [.2, 15]], 10, STEEL), k.bar(t, [0, 9, 10], [11, -6, 10], .4, DARK), [CREAM, [92, 156, 214, CLOTH], CREAM].forEach((c, i) => face(k, t, [[1 + i * 3.4, 7.6 - i * 4.6, 4], [3.4 + i * 3.4, 4.4 - i * 4.6, 4], [3.4 + i * 3.4, 4.4 - i * 4.6, 10], [1 + i * 3.4, 7.6 - i * 4.6, 10]], c));
  else if (top === 'garden') tree(t([4, 2, 0]), 1, 2), tree(t([-7, 6, 0]), .8, 1), tree(t([-4, -7, 0]), .7, 4), tree(t([8, 9, 0]), .5, 1);
  else if (top === 'pergola') { legs(k, t, 10, 10, 10, DARKWOOD, 1.5, 0); for (let i = 0; i < 6; i++) k.bar(t, [-12, -10 + i * 4, 10.6], [12, -10 + i * 4, 10.6], 1.1, DARKWOOD); tree(t([-3, 3, 7]), .7, 1); }
  else walls(k, t, 7.4, 7.4, 0, 10, [150, 112, 76, TEAK]), lit(k, t, [7.4, 7.4], 1, look, seed, 1), hip(k, by(t, 0, 0, 10), [10, 10], 0, 8, roof), k.bar(t, [0, 0, 17], [0, 0, 24], .6, IRON);
}
const LOOK = {on: LIGHT, calm: CALM, red: ALARM};
const WOODEN = {
  12(k, s, look) { hut(k, s, 11, 13, 13, look, 0, PALEWOOD), steps(k, turned(s, 0, 0, 0, PI / 4), 12, 21, 13, 3, WOOD, 5); },
  13(k, s, look) { walls(k, s, 13, 9, -3, 13, WOOD), gable(k, s, [17, 13], 12, 20, [186, 144, 88, THATCH], WOOD); for (const e of [-1, 1]) for (const f of [-1, 1]) k.bar(s, [e * 16, f * 3, 28], [e * 18, -f * 4, 37], 1.2, DARKWOOD); if (look) for (const u of [-8, 8]) window(k, s, u, 9, 4, 2.4, 5, look), window(k, s, u, -9.6, 4, 2.4, 5, look); door(k, s, 0, 9, 2.6, 10); },
  14(k, s, look) { k.lathe(s, [[11, -3], [10.4, 28]], 12, WHITE), k.lathe(s, [[14, 13], [14, 14.4], [10, 14.4]], 12, WOOD), k.lathe(s, [[16, 26], [8, 36], [.3, 45]], 12, STRAW); if (look) for (let i = 0; i < 6; i++) { const t = turned(s, 0, 0, 0, i * PI / 3 + .26); window(k, t, 0, 10.2, i % 2 ? 4 : 18, 1.8, 5, look); } },
  15(k, s, look) { k.hexa([[-12, -10, -3], [12, -10, -3], [12, 10, -3], [-12, 10, -3]].map(s), [[-14, -12, 32], [15, -12, 32], [15, 14, 32], [-14, 14, 32]].map(s), DARKWOOD, PALEWOOD); for (const z of [4, 17]) for (const u of [-7, 0, 7]) look && window(k, s, u, 10.6 + z * .11, z, 2.2, 6, look); for (const z of [14, 29]) k.box(s, [-15, 16], [13, 16], [z, z + 1.4], WOOD, PALEWOOD, true); k.bar(s, [-15, 15, 34], [16, 15, 34], 1, WOOD), k.lathe(by(s, 8, -6), [[1.6, 32], [1.6, 40]], 6, IRON), k.box(s, [-10, 2], [-9, -3], [32, 41], WOOD); },
  16(k, s, look, seed, tree) { walls(k, s, 12, 11, -3, 26, W), lit(k, s, [12, 11], 2, seed.look, seed.seed, .9), gable(k, s, [15, 14], 25, 13, CLAY, WHITE), k.box(s, [5, 8], [-6, -3], [30, 43], WHITE), hang(k, s, [-12, 11], [-7, 11], 24, 22, BLOSSOM), door(k, s, 0, 11, 2.2, 9); },
  17(k, s, look, seed, tree) { k.lathe(s, [[9, -3], [5.6, 4], [5, 22]], 9, TRUNK); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.limb(s, [0, 0, 16], [cos(a) * 13, sin(a) * 13, 24], 2, 1.2, TRUNK); } k.lathe(s, [[15, 23], [15, 25], [.2, 25]], 10, WOOD), walls(k, by(s, 0, 0, 25), 8.6, 8.6, 0, 12, WOOD); if (look) for (let w = 0; w < 4; w++) window(k, turned(s, 0, 0, 25, w * PI / 2), 0, 8.6, 3, 2.6, 5.4, look); for (const [u, v, z] of [[0, 0, 1.7], [-12, 5, 1.3], [10, -8, 1.3], [9, 9, 1.1]]) tree(s([u, v, 36 - abs(u) * .7]), z, 5); },
  18(k, s, look) { for (const [u, v, r, up, h] of [[-6, -5, 9, 16, 11], [6, 6, 8, 2, 11]]) { const t = by(s, u, v); legs(k, t, r * .6, r * .6, up, WOOD, 1.8), k.lathe(t, [[r + 2, up - 1], [r + 2, up + .5], [r, up + .5], [r, up + h]], 10, WOOD), k.lathe(t, [[r + 5, up + h - 2], [r * .5, up + h + 6], [.3, up + h + 11]], 10, STRAW); if (look) for (let i = 0; i < 4; i++) window(k, turned(t, 0, 0, up, i * PI / 2 + .3), 0, r * .94, 3.4, 1.8, 4.6, look); } },
  19(k, s, look) { k.box(s, [-16, 17], [-12, 16], [0, 3], WOOD, PALEWOOD), walls(k, by(s, 0, -1, 3), 12, 9, 0, 14, [150, 148, 150, STONE]), gable(k, by(s, 0, -1, 3), [15, 13], 13, 14, STRAW, GREY), k.box(s, [6, 9], [-7, -4], [18, 36], GREY); for (const u of [-7, 7]) look && window(k, by(s, 0, -1, 3), u, 9, 4, 2.2, 5, look); door(k, by(s, 0, -1, 3), 0, 9, 2.2, 9); for (let i = 0; i < 6; i++) k.bar(s, [-15 + i * 6.2, 15, 3], [-15 + i * 6.2, 15, 7.4], .9, WOOD); k.bar(s, [-15, 15, 7.4], [16, 15, 7.4], .9, WOOD); },
  20(k, s, look) { walls(k, s, 11, 9, -3, 15, PALEWOOD), gable(k, s, [15, 13], 14, 13, STRAW, PALEWOOD); [[92, 156, 214], [240, 236, 224], [226, 150, 70]].forEach((c, i) => k.hexa([[-9.4 + i * 3.6, 10.6, 0], [-7 + i * 3.6, 10.6, 0], [-7 + i * 3.6, 11.3, 0], [-9.4 + i * 3.6, 11.3, 0]].map(s), [[-8.6 + i * 3.6, 9.3, 15], [-7.8 + i * 3.6, 9.3, 15], [-7.8 + i * 3.6, 9.9, 15], [-8.6 + i * 3.6, 9.9, 15]].map(s), [...c, PLAIN])); if (look) window(k, s, 6, 9, 4, 3, 6, look), window(k, turned(s, 0, 0, 0, -PI / 2), 0, 11, 4, 3, 5, look); k.sheet(s, [[11, -7, 13], [18, -7, 10], [18, 5, 10], [11, 5, 13]], .5, [92, 156, 214, STRIPES]); },
  21(k, s, look) { walls(k, s, 11, 11, -3, 25, W), k.box(s, [-11.6, 11.6], [-11.6, 11.6], [12, 14], DARKWOOD), gable(k, s, [14, 14], 24, 13, SLATE, WHITE), k.box(s, [-7, -4], [-5, -2], [30, 43], GREY); lit(k, s, [11, 11], 2, look === CALM ? 'calm' : look === ALARM ? 'red' : look ? 'on' : 'off', 'mill', .9); const t = turned(s, 14, 0, 10, 0, PI / 2); k.hoop(t, 9, 11.4, -2.4, 2.4, DARKWOOD, 14); for (let i = 0; i < 4; i++) { const a = i * PI / 4; k.bar(t, [cos(a) * 10, sin(a) * 10, 0], [-cos(a) * 10, -sin(a) * 10, 0], 1.3, WOOD); } flat(k, s, [12, 18], [-16, 16], .9, WATER); },
  22(k, s, look) { legs(k, s, 15, 8, 5), walls(k, by(s, 0, 0, 4), 17, 8.6, 0, 11, WOOD); for (const e of [-1, 1]) for (const [u, U, z, Z] of [[-22, 0, 27, 20], [0, 22, 20, 27]]) face(k, s, [[u * .95, e * 12, 12], [U * .95, e * 12, 12], [U, 0, Z + 4], [u, 0, z + 4]], [188, 144, 86, THATCH], [0, 0, 0]); for (const e of [-1, 1]) k.bar(s, [e * 21, 0, 29], [e * 24, 0, 38], 1.4, DARKWOOD); if (look) for (const u of [-12, -4, 4, 12]) window(k, by(s, 0, 0, 4), u, 8.6, 3, 1.9, 5, look), window(k, by(s, 0, 0, 4), u, -9.2, 3, 1.9, 5, look); },
  23(k, s, look) { crag(k, s, [[18, -4], [17, 3], [15, 4]], 'cottage', m => m ? GRASSY : LIME, 10), walls(k, by(s, -3, 2, 4), 9, 8, 0, 11, W), gable(k, by(s, -3, 2, 4), [11.4, 10.6], 10, 9, CLAY, WHITE), k.lathe(by(s, 9, -7, 4), [[4.6, 0], [3.6, 28], [5, 28], [5, 29.4]], 10, WHITE), k.lathe(by(s, 9, -7, 4), [[2.8, 29], [2.8, 34]], 8, LIGHT), k.lathe(by(s, 9, -7, 4), [[4, 34], [.2, 39]], 8, RED); if (look) window(k, by(s, -3, 2, 4), -4, 8, 3, 1.9, 5, look), window(k, by(s, -3, 2, 4), 4, 8, 3, 1.9, 5, look); },
};

// ---------- each of them ----------

// `k` is a kit, `s` its spot, `n` the number in its name, `look` how a chat is, `seed` its own, and `tree(place, size, what)` puts up something round: 0 a tree, 1 a bush, 2 a palm, 3 a flame tree, 4 a bush in flower, 5 a tree
// with no trunk to speak of.
export const SHAPES = {
  home(k, s, n, look, seed, tree) { n < 12 ? villa(k, s, n, look, seed, tree) : (flat(k, s, [-16, 16], [-16, 16], .6, GRASSY), WOODEN[n](k, s, LOOK[look], {look, seed}, tree), tree(s([-15, 14, 0]), .6, 4), tree(s([14, -14, 0]), .8, 1)); },
  temple(k, s, n, look, seed, tree) {
    const A = half(`temple${n}`), at = i => A * (.86 - i * .135), up = i => 3 + i * A * .165, t = 5;
    k.box(s, [-A, A], [-A, A], [-4, 3], PAVED, PAVED);
    for (let i = 0; i < t; i++) {
      const a = at(i), z = up(i), Z = up(i + 1); k.box(s, [-a, a], [-a, a], [z - 1, Z], OLD, i < t - 1 ? GRASSY : PAVED);
      for (const e of [-1, 1]) for (const f of [-1, 1]) hang(k, s, [e * a, f * a * .5], [e * a, f * a * .8], Z + .6, A * .08), hang(k, s, [f * a * .5, e * a], [f * a * .8, e * a], Z + .6, A * .08);
      if (i < t - 1) for (const [p, q] of [[.62, .93], [-.2, .93], [.93, .5], [.93, -.4], [-.93, .6], [-.5, -.93]]) { const w = dice(`${seed} ${i} ${p} ${q}`); tree(s([p * a, q * a, Z]), (.55 + w * .5) * A / 80, w < .5 ? 2 : w < .58 ? 3 : w < .8 ? 4 : 1); }
      for (const [u, v] of [[.38, 1], [1, .38]]) { const b = a + .8, w = A * .045; face(k, s, u === 1 ? [[b, a * .38 - w, z], [b, a * .38 + w, z], [b, a * .38 + w, Z], [b, a * .38 - w, Z]] : [[a * .38 - w, b, z], [a * .38 + w, b, z], [a * .38 + w, b, Z], [a * .38 - w, b, Z]], FALLS); }
    }
    for (const [u, U, v, V] of [[A * .1, A * .56, A * .87, A * .97], [A * .87, A * .97, A * .1, A * .56]]) flat(k, s, [u, U], [v, V], 3.6, WATER);
    steps(k, s, at(t - 1) * 1.3, A * 1.2, up(t), A * .13, PAVED, 22, Array.from({length: t + 1}, (_, i) => [up(i), up(i) - 1]).flat());
    const g = by(s, 0, 0, up(t)), a = A * .2; walls(k, g, a, a, 0, A * .2, OLD); for (let w = 0; w < 4; w++) k.box(turned(g, 0, 0, 0, w * PI / 2), [-a * .36, a * .36], [a, a + .8], [0, A * .15], LIGHT);
    [[1.7, .18, .17], [1.25, .31, .15], [.85, .43, .13]].forEach(([w, z, h]) => { swept(k, g, a * w, A * z, A * h, GILT), walls(k, g, a * w * .5, a * w * .5, A * (z + h * .6), A * (z + h + .03), OLD); }), k.lathe(g, [[a * .34, A * .55], [a * .1, A * .68], [.2, A * .86]], 8, GILT);
    for (const [u, v] of [[.84, -.72], [-.72, .84], [-.8, -.8]]) { const p = by(s, u * A, v * A, 3), b = A * .09; walls(k, p, b, b, 0, A * .17, OLD), window(k, p, 0, b, A * .03, b * .5, A * .1), window(k, turned(p, 0, 0, 0, -PI / 2), 0, b, A * .03, b * .5, A * .1), swept(k, p, b * 1.6, A * .17, A * .1, GILT), k.lathe(p, [[b * .4, A * .24], [.2, A * .36]], 6, GILT); }
    for (const e of [-1, 1]) { const p = turned(s, 0, 0, 3, PI / 4), q = by(p, A * 1.14, e * A * .24); k.box(q, [-4, 4], [-3, 3], [0, 6], OLD), k.lathe(q, [[3.4, 6], [3.8, 12], [2, 15]], 7, OLD), k.lathe(by(q, 2, 0), [[2, 13], [3, 17], [.4, 20]], 7, OLD); }
    for (const [u, v] of [[-.93, .2], [.2, -.93], [-.93, -.4], [-.4, -.93], [.95, -.95], [-.95, .95]]) tree(s([u * A, v * A, 3]), 1.4, 2);
  },
  fort(k, s, n, look, seed, tree) {
    const A = half(`fort${n}`), a = A * .82, h = A * .36, c = A * .3, w = 4;
    k.box(s, [-A, A], [-A, A], [-4, 2], FORT, SANDY), flat(k, s, [-a, a], [-a, a], 2.6, SANDY);
    for (const [u, U, v, V, along] of [[-a, a, -a - w, -a + w, 1], [-a - w, -a + w, -a, a, 0], [a - w, a + w, -a, a - c, 0], [-a, a - c, a - w, a + w, 1]]) k.hexa([[u - 2, v - 2, 1], [U + 2, v - 2, 1], [U + 2, V + 2, 1], [u - 2, V + 2, 1]].map(s), [[u, v, h], [U, v, h], [U, V, h], [u, V, h]].map(s), FORT), merlons(k, s, along ? [u, U] : [v, V], along ? (v + V) / 2 + (v < 0 ? -2.6 : 2.6) : (u + U) / 2 + (u < 0 ? -2.6 : 2.6), h, FORT, along);
    for (const [u, v, r] of [[-a, -a, 11], [a, -a, 11], [-a, a, 11], [a, a - c, 9], [a - c, a, 9]]) { const t = by(s, u, v), q = A / 75 * r; k.lathe(t, [[q * 1.3, 0], [q, h * .7], [q, h * 1.15], [q * 1.2, h * 1.2], [q * 1.2, h * 1.5]], 12, FORT), k.lathe(t, [[q * 1.5, h * 1.46], [.3, h * 2.05]], 12, RED), k.bar(t, [0, 0, h * 2], [0, 0, h * 2.25], .7, IRON); for (let i = 0; i < 4; i++) window(k, turned(t, 0, 0, 0, i * PI / 2 + PI / 4), 0, q * 1.17, h * 1.28, 1.2, 4); }
    const g = turned(s, a - c / 2, a - c / 2, 0, -PI / 4), l = c * .5; k.box(g, [-l, l], [-3, 3], [h * .62, h], FORT), merlons(k, g, [-l, l], 2, h, FORT, 1), k.box(g, [-l * .5, l * .5], [-1, 1], [1, h * .62], DARK), k.sheet(g, [[-l * .5, 3, 1.4], [l * .5, 3, 1.4], [l * .5, A * .28, 1], [-l * .5, A * .28, 1]], 1, WOOD); for (const e of [-1, 1]) k.box(g, [e * l * .62 - 1, e * l * .62 + 1], [3, 4.4], [h * .4, h * .55], LIGHT);
    const t = by(s, -A * .1, -A * .5), b = A * .17, H = A * .95; walls(k, t, b, b, 0, H, FORT), k.box(t, [-b - 2, b + 2], [-b - 2, b + 2], [H, H + 3], FORT, FORT, true); for (const e of [-1, 1]) merlons(k, t, [-b - 2, b + 2], e * b, H + 3, FORT, 1), merlons(k, t, [-b, b], e * b, H + 3, FORT, 0); for (let i = 0; i < 4; i++) { const q = turned(t, 0, 0, 0, i * PI / 2); window(k, q, 0, b, H * .6, 1.6, 6), window(k, q, 0, b, H * .28, 1.6, 6); }
    k.bar(t, [0, 0, H], [0, 0, H + A * .3], 1, WOOD), face(k, t, [[0, 0, H + A * .17], [A * .17, 2, H + A * .15], [A * .17, 2, H + A * .27], [0, 0, H + A * .29]], [206, 44, 52, CLOTH]);
    // The ship they hauled in, which is a tavern now.
    const p = turned(s, -A * .3, A * .1, 3, -.5); hull(k, p, A * .42, A * .17, A * .2, DARKWOOD, WOOD, PALEWOOD, {bow: 1.9, stern: 1.8}); for (const u of [-.24, -.08, .08, .22]) for (const e of [-1, 1]) window(k, turned(p, 0, 0, 0, e > 0 ? 0 : PI), u * A * e, A * .155, A * .09, 2.4, 5); k.lathe(by(p, 2, 0), [[1.8, A * .2], [1, A * 1.05]], 7, DARKWOOD), k.lathe(by(p, 2, 0), [[1.4, A * .74], [4.6, A * .8], [4.6, A * .87]], 9, WOOD), k.bar(p, [-A * .04, -A * .22, A * .64], [A * .1, A * .22, A * .7], 1.4, WOOD), k.sheet(p, [[-A * .4, -A * .2, A * .46], [-A * .05, -A * .2, A * .46], [-A * .05, A * .2, A * .4], [-A * .4, A * .2, A * .4]], .8, [176, 46, 44, CLOTH]);
    for (const [u, v] of [[.4, -.3], [.3, .3], [.55, .1]]) SHAPES.crates(k, by(s, u * A, v * A, 3)); for (const [u, v, z] of [[.5, -.55, 1.5], [-.6, .55, 1.4], [-.55, -.5, 1.6], [.1, .55, 1.2], [.94, .3, .8], [.3, .95, .8]]) tree(s([u * A, v * A, 2]), z, z > 1 ? 2 : 4);
  },
  harbour(k, s, n, look, seed, tree) {
    const A = half(`harbour${n}`), D = A * .21, h = 24, q = -A * .34;
    k.box(s, [-A, A], [-A, A], [-4, 2], PAVED, SANDY), flat(k, s, [q, A * .84], [q, A * .84], 2.5, DEEP);
    for (const [u, U, v, V] of [[q - 3, q, q, A * .86], [q - 3, A * .86, q - 3, q], [A * .84, A * .84 + 3, q, A * .88], [q, A * .84, A * .84, A * .84 + 3]]) k.box(s, [u, U], [v, V], [1, 5], GREY, PAVED);
    for (const [t, long] of [[by(s, A * .16, -A + D + 4, 2), A * .74], [turned(s, -A + D + 4, A * .16, 2, -PI / 2), A * .74]]) {
      const Z = [244, 222, 182, HOUSE]; walls(k, t, long, D, 0, h, Z), gable(k, t, [long + 3, D + 4], h - 1, D * .95, CLAY, as(Z, PLASTER));
      for (let i = 0; i < 5; i++) { const u = (-.8 + i * .4) * long; k.box(t, [u - 4, u + 4], [D, D + .8], [0, 13], i % 2 ? [44, 104, 84, TEAK] : DARKWOOD); window(k, t, u + 8, D, 15, 1.8, 5); } for (const u of [-.5, .5]) k.box(t, [u * long - 2, u * long + 2], [-3, 1], [h + D * .6, h + D * 1.15], WHITE);
    }
    const c = by(s, -A * .74, -A * .74, 2), b = A * .13; walls(k, c, b, b, 0, A * .95, as(WHITE, PLASTER)), k.box(c, [-b - 2, b + 2], [-b - 2, b + 2], [A * .95, A * .98], PAVED, PAVED, true), hip(k, c, [b + 2, b + 2], A * .98, A * .24, [84, 168, 132, TILE]), k.bar(c, [0, 0, A * 1.2], [0, 0, A * 1.36], .7, IRON);
    for (const w of [0, -PI / 2]) { const t = turned(c, 0, 0, 0, w), d = turned(t, 0, b, A * .8, 0); k.lathe(([x, y, z]) => d([x, z, y]), [[b * .66, 0], [b * .66, .8], [.1, .8]], 12, [250, 244, 224, PLAIN]), k.bar(d, [0, 1.2, 0], [0, 1.2, b * .5], .7, DARK), k.bar(d, [0, 1.2, 0], [b * .34, 1.2, 2], .7, DARK); window(k, t, 0, b, A * .4, 2, 7), door(k, t, 0, b, 3, 11); }
    rigged(k, turned(s, A * .24, A * .2, 3, .2), A * .36), boat(k, turned(s, -A * .16, A * .66, 3, .7), 9), boat(k, turned(s, A * .68, -A * .14, 3, 2), 9), boat(k, turned(s, A * .5, A * .7, 3, -.3), 8, [86, 148, 200, PLAIN]);
    for (const [u, v, w] of [[-.5, .5, 0], [.5, -.46, -PI / 2]]) { const t = turned(s, u * A, v * A, 2, w); k.box(t, [-4, 4], [-4, 4], [0, 4], GREY), k.limb(t, [0, 0, 4], [0, 0, 24], 1.8, 1.4, DARKWOOD), k.bar(t, [-7, 0, 20], [17, 0, 28], 1.8, WOOD), k.bar(t, [16, 0, 28], [16, 0, 12], .4, DARK), k.box(t, [13, 19], [-3, 3], [7, 12], PALEWOOD, PALEWOOD, true); }
    for (const [u, v, z] of [[-.95, .9, 1.6], [.9, -.95, 1.6], [-.95, -.55, 1.5], [-.55, -.95, 1.5], [.94, .3, 1.1], [.3, .94, 1.1], [.94, .94, .8]]) tree(s([u * A, v * A, 2]), z, 2); for (const [u, v] of [[-.5, .86], [-.45, .24], [.84, -.52]]) SHAPES.crates(k, by(s, u * A, v * A, 2));
  },
  lagoon(k, s, n, look, seed, tree) {
    const A = half(`lagoon${n}`), D = A * .19, h = 3 * F;
    k.box(s, [-A, A], [-A, A], [-4, 2], PAVED, SANDY), flat(k, s, [-A * .36, A * .97], [-A * .36, A * .97], 2.6, WATER);
    for (const [u, v] of [[-.36, .6], [-.36, .1], [.1, -.36], [.6, -.36]]) { const t = by(s, u * A, v * A, 0), q = A * .17; for (let i = 0; i < 8; i++) face(k, t, [[0, 0, 2.9], [cos(i * PI / 4) * q, sin(i * PI / 4) * q, 2.9], [cos((i + 1) * PI / 4) * q, sin((i + 1) * PI / 4) * q, 2.9], [0, 0, 2.9]], SANDY); }
    for (const [t, long] of [[by(s, A * .02, -A + D + 3, 2), A * .9], [turned(s, -A + D + 3, A * .02, 2, -PI / 2), A * .9]]) {
      walls(k, t, long, D, 0, h, as(PALEWOOD, TEAK)), hip(k, t, [long + 4, D + 5], h - 2, D * 1.05, STRAW, 1);
      for (let f = 0; f < 3; f++) { k.box(t, [-long, long], [D, D + 4], [f * F - .8, f * F + .4], WOOD, PALEWOOD, true), k.bar(t, [-long, D + 3.6, f * F + 4.2], [long, D + 3.6, f * F + 4.2], .8, DARKWOOD); for (let i = 0; i < 9; i++) { const u = (-.91 + i * .2275) * long; k.bar(t, [u, D + 3.6, f * F], [u, D + 3.6, f * F + F], 1, WOOD); if (dice(`${seed} ${long} ${f} ${i}`) < .7) window(k, t, u + long * .11, D, f * F + 2.4, 2.6, 7.4); } }
    }
    const c = by(s, A * .78, -A * .74, 2), r = A * .13; k.lathe(c, [[r, 0], [r, h + 6]], 12, as(WHITE, PLASTER)), k.lathe(c, [[r + 4, h + 4], [r * .6, h + 13], [.3, h + 21]], 12, STRAW); for (let i = 0; i < 6; i++) for (const z of [5, 18, 31]) window(k, turned(c, 0, 0, 0, i * PI / 3), 0, r * .95, z, 1.8, 6);
    // Huts over the water, with a walk of planks from one to the next
    const huts = [[-.1, .78], [.24, .8], [.56, .62], [.8, .3], [.8, -.06], [.2, .2]], deck = ([a, b], [c, d]) => { const l = hypot(c - a, d - b) || 1, p = (d - b) / l * 2.6, q = (a - c) / l * 2.6, four = [[a + p, b + q], [c + p, d + q], [c - p, d - q], [a - p, b - q]]; k.hexa(four.map(([u, v]) => s([u, v, 6])), four.map(([u, v]) => s([u, v, 7.4])), WOOD, PALEWOOD, true); };
    huts.forEach(([u, v], i) => hut(k, by(s, u * A, v * A, 2), i === 5 ? A * .11 : A * .085, 6, 10, LIGHT)); for (let i = 1; i < 5; i++) deck(huts[i - 1].map(p => p * A), huts[i].map(p => p * A)); deck(huts[5].map(p => p * A), huts[2].map(p => p * A)), deck([-.36 * A, .5 * A], huts[0].map(p => p * A));
    for (const [u, v, i] of [[-.48, .4, 0], [-.48, .1, 1], [.1, -.48, 2], [.42, -.48, 0]]) lounger(k, turned(s, u * A, v * A, 2, i), PAINTS[i]), shade(k, by(s, u * A + 6, v * A + 4, 2), 5, 12); boat(k, turned(s, .55 * A, .02 * A, 3, .6), 7), boat(k, turned(s, -.15 * A, .4 * A, 3, 2.2), 7);
    for (const [u, v, z] of [[-.96, .95, 1.6], [.95, -.96, 1.6], [-.52, .8, 1.5], [.78, -.5, 1.3], [-.5, -.5, 1.5], [-.5, -.1, 1.2], [-.1, -.52, 1.3], [-.94, .7, 1.4], [.97, .97, .8], [-.3, .96, .9]]) tree(s([u * A, v * A, 2]), z, 2);
  },
  hilltown(k, s, n, look, seed, tree) {
    const A = half(`hilltown${n}`), t = 6, at = i => A * (.94 - i * .138), up = i => i * A * .13, r = rng(`${seed} houses`), INKS_ = [WHITE, WHITE, WHITE, WHITE, WHITE, [226, 184, 104, PLASTER], [214, 104, 70, PLASTER]];
    k.box(s, [-A, A], [-A, A], [-4, 2], WHITE, PAVED);
    for (let i = 0; i < t; i++) { const a = at(i), z = up(i), Z = up(i + 1); for (const [u, U, ink] of [[-a, a * .3, i % 2 ? WHITE : [232, 224, 204, PLASTER]], [a * .3, a, LIME]]) k.box(s, [u, U], [-a, a], [z, Z], ink, i % 2 ? GRASSY : PAVED); }
    for (let i = 0; i < t - 1; i++) for (let w = 0; w < 4; w++) { const a = at(i), many = max(2, floor(a / 13)); for (let m = 0; m < many; m++) { const p = (-1 + (m + .5) * 2 / many) * a, l = r(), deep = 6.4 + l * 2.6, b = abs(a - .5 - m % 2 * 1.1 - deep * 1.6 - at(i + 1)) < .4 ? deep - .6 : deep, H = 11 + floor(r() * 4) * 2.4 + .3 * (w + 4 * (m % 2)), h = [0, 1.2].some(q => abs(H + q - A * .13 - 1) < .4) ? H + .9 : H, d = a - b * .8 - .5 - m % 2 * 1.1, q = [-1, 1].some(e => abs(abs(p + e * b) - at(i + 1)) < .4) ? p + .8 : p, [u, v] = [[q, d], [d, q], [q, -d], [-d, q]][w], ink = INKS_[floor(r() * 7)], g = by(s, u, v, up(i + 1) - 1); if (w % 2 && abs(p) > a - 21 && a > 30) continue; if (w === 1 && p < a * .36 || w < 2 && p > a * .74) { r() < .6 && tree(g([0, 0, 0]), .9, l < .5 ? 3 : 1); continue; }
      const o = b * .8, [B, D] = w % 2 ? [o, b] : [b, o]; k.box(g, [-B, B], [-D, D], [-2, h], ink), k.box(g, [-B - .5, B + .5], [-D - .5, D + .5], [h, h + 1.2], WHITE, PAVED); const e = turned(g, 0, 0, 0, [0, -PI / 2, PI, PI / 2][w]); door(k, by(e, 0, 0, 1.6), -b * .3, o, 1.4, 6, [44, 98, 170, TEAK]), window(k, e, b * .34, o, 4, 1.3, 3.6); if (r() < .4) hang(k, g, w % 2 ? [(w === 1 ? 1 : -1) * o, -b * .5] : [-b * .5, (w ? -1 : 1) * o], w % 2 ? [(w === 1 ? 1 : -1) * o, b * .4] : [b * .5, (w ? -1 : 1) * o], h + 1, 9, BLOSSOM); if (r() < .34) tree(by(g, b + 3, b * .6)([0, 0, 0]), .8 + r() * .4, r() < .5 ? 4 : 0); } }
    for (let i = 0; i < t - 2; i++) face(k, s, [[at(i) + .8, -at(i) * .1 - 6, up(i)], [at(i) + .8, -at(i) * .1 + 6, up(i)], [at(i) + .8, -at(i) * .1 + 6, up(i + 1)], [at(i) + .8, -at(i) * .1 - 6, up(i + 1)]], FALLS), i && flat(k, s, [at(i), at(i - 1)], [-at(i) * .1 - 6, -at(i) * .1 + 6], up(i) + .7, WATER);
    flat(k, s, [A * .94, A * .995], [-A * .3, A * .16], 2.7, WATER), steps(k, s, at(t - 1) * 1.36, A * 1.28, up(t), 5, WHITE, 20, [2, ...Array.from({length: t + 1}, (_, i) => up(i))]);
    const c = by(s, -2, -2, up(t)), b = A * .15; k.box(c, [-b, b], [-b, b], [-2, A * .17], WHITE), k.lathe(c, [[b * .84, A * .17], [b * .84, A * .24]], 12, WHITE), k.lathe(c, [[b * .9, A * .24], [b * .8, A * .32], [b * .48, A * .39], [.2, A * .42]], 12, [40, 104, 188, TILE]), k.bar(c, [0, 0, A * .41], [0, 0, A * .52], .9, WHITE), k.bar(c, [-2, 0, A * .485], [2, 0, A * .485], .9, WHITE); door(k, c, 0, b, 2.4, 10, [44, 98, 170, TEAK]), window(k, c, -b * .6, b, 7, 1.4, 5), window(k, c, b * .6, b, 7, 1.4, 5);
    const g = by(s, A * .18, -A * .12, up(t) - 2); k.box(g, [-4, 4], [-3, 3], [0, A * .3], WHITE), k.box(g, [-2, 2], [-3.4, 3.4], [A * .2, A * .27], DARK), hip(k, g, [4.6, 3.8], A * .3, 5, WHITE);
    const m = by(s, -A * .36, A * .2, up(4)); k.lathe(m, [[8, 0], [6.6, 22]], 10, WHITE), k.lathe(m, [[8.4, 21], [.3, 32]], 10, STRAW); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + .3, p = ([x, y]) => m([x, 9.4, 21 + y]); k.bar(m, [0, 9, 21], [cos(a) * 15, 9, 21 + sin(a) * 15], .7, WOOD), k.face([p([cos(a) * 5, sin(a) * 5]), p([cos(a) * 15, sin(a) * 15]), p([cos(a + .3) * 14, sin(a + .3) * 14]), p([cos(a + .5) * 6, sin(a + .5) * 6])], SAIL); } k.bar(m, [0, 5, 21], [0, 10, 21], 1.6, WOOD);
    for (const [u, v, z] of [[-.1, -.24, 1.5], [-.26, -.1, 1.4], [.1, .2, 1], [-.9, .9, 1], [.9, -.9, 1.1], [.96, .5, .9], [.4, .97, .9], [-.3, .97, .8]]) tree(s([u * A, v * A, abs(u) < .4 && abs(v) < .4 ? up(t - 1) : 2]), z, z > 1.3 ? 0 : 4);
  },
  volcano(k, s, n, look, seed, tree) {
    const {r, high} = VOLCANO(n), N = 20, d = rng(`${seed} volcano`), bump = Array.from({length: N}, () => .9 + d() * .2), prof = [[1.04, -.06], [.98, .05], [.86, .14], [.7, .28], [.52, .5], [.38, .74], [.29, .94], [.25, 1], [.2, .96], [.17, .86]], at = (m, i) => { const [o, z] = prof[m], a = i / N * 2 * PI, l = r * o * (m > 6 ? 1 : bump[(i + N) % N]); return [cos(a) * l, sin(a) * l, z * high + (m > 1 && m < 6 ? (bump[(i * 3 + m) % N] - 1) * 30 : 0)]; };
    const hot = {1: 2, 4: 3, 7: 4, 11: 2, 14: 3, 17: 4};  // down which sides the lava runs, and how far
    for (let m = 1; m < prof.length; m++) for (let i = 0; i < N; i++) face(k, s, [at(m - 1, i), at(m - 1, i + 1), at(m, i + 1), at(m, i)], m < 3 ? m === 1 ? BLACK : LEAVES : m === 3 && i % 3 ? LEAVES : BLACK, m > 7 ? [0, 0, high * 3] : [0, 0, (prof[m][1] - .3) * high]);
    for (let i = 0; i < N; i++) face(k, s, [[0, 0, high * .88], [0, 0, high * .88], at(9, i + 1), at(9, i)], HOT, [0, 0, 0]);
    for (const [i, far] of Object.entries(hot)) for (let m = 8; m > far; m--) { const mix = (p, q, f) => p.map((v, c) => v + (q[c] - v) * f), w = .42 + .16 * sin(m * 2.1 + +i), c = .5 + .16 * sin(m * 1.7 + +i * 2), lift = ([x, y, z]) => { const l = hypot(x, y) || 1; return [x + x / l * 1.1, y + y / l * 1.1, z + .7]; }, q = [[m - 1, c - w / 2], [m - 1, c + w / 2], [m, c + w / 2 - .02], [m, c - w / 2]].map(([e, f]) => lift(mix(at(e, +i), at(e, +i + 1), min(1, max(0, f))))); face(k, s, q, HOT, [0, 0, 0]); }
    { const o = lift => [5, 4, 3].map(m => at(m, 6).map((v, c) => c < 2 ? v * (1 + lift) : v + 1)), [p, q, e] = o(.02), f = at(2, 6).map((v, c) => c < 2 ? v * 1.03 : v + 1); for (const [a, b] of [[e, f], [q, e]]) face(k, s, [[b[0] - 5, b[1], b[2]], [b[0] + 5, b[1], b[2]], [a[0] + 4, a[1], a[2]], [a[0] - 4, a[1], a[2]]], FALLS); }
    const many = floor(r * .95); for (let i = 0; i < many; i++) { const a = i * 2.39996, f = .56 + .44 * sqrt((i + .5) / many), o = r * f, z = f > .86 ? .14 - (f - .86) * .9 : f > .7 ? .28 - (f - .7) * .875 : .5 - (f - .52) * 1.2; tree(s([cos(a) * o, sin(a) * o, z * high - 2]), 1.1 + d() * .9 * f, d() < .4 ? 2 : d() < .2 ? 3 : 0); }
    for (let i = 0; i < 16; i++) { const a = i * .393 + d() * .2, o = r * 1.06; crag(k, by(s, cos(a) * o, sin(a) * o), [[5 + d() * 4, -6], [4, 3 + d() * 3], [1.5, 7 + d() * 4]], `${seed} ${i}`, BLACK, 6, .5); }
  },
  karst(k, s, n, look, seed, tree) {
    const {r, high: h} = KARST[n];
    if (n === 0) needle(k, s, r, h, seed, tree, 3);
    if (n === 1) needle(k, s, r, h, seed, tree, 9);
    if (n === 2) for (const [u, v, q, f] of [[-14, -12, 15, 1], [16, -4, 13, .76], [0, 17, 11, .5]]) needle(k, by(s, u, v), q, h * f, `${seed} ${f}`, tree, 3);
    if (n === 3) {  // an arch
      const at = (a, o, w) => [cos(a) * o, w, sin(a) * o * 1.5 + 4], N = 9, d = rng(`${seed} arch`), rough = Array.from({length: N + 1}, () => .9 + d() * .24);
      for (let i = 0; i < N; i++) { const [a, b] = [i / N * PI, (i + 1) / N * PI], top = i > 1 && i < 7; for (const [o, O, e] of [[24, 48, -14], [24, 48, 14]]) face(k, s, [at(a, o, e), at(b, o, e), at(b, O * rough[i + 1], e), at(a, O * rough[i], e)], LIME, [0, 0, 30]); face(k, s, [at(a, 48 * rough[i], -14), at(b, 48 * rough[i + 1], -14), at(b, 48 * rough[i + 1], 14), at(a, 48 * rough[i], 14)], top ? LEAVES : LIME, [0, 0, 0]), face(k, s, [at(a, 24, -14), at(b, 24, -14), at(b, 24, 14), at(a, 24, 14)], dim(LIME, .8), [0, 0, 90]); if (top) { const p = at((a + b) / 2, 48, d() * 16 - 8); tree(s(p), 1.1 + d() * .5, i % 2 ? 2 : 1), hang(k, s, at(a, 47, 14), at(b, 47, 14), at((a + b) / 2, 48, 0)[2] - 4, 20 + d() * 22), hang(k, s, at(a, 47, -14), at(b, 47, -14), at((a + b) / 2, 48, 0)[2] - 4, 16 + d() * 20); } }
      for (const e of [-1, 1]) crag(k, by(s, e * 36, 0), [[17, -6], [14, 4], [18, 20], [13, 34]], `${seed} ${e}`, LIME, 9, .3);
    }
    if (n === 4) { needle(k, s, r, h, seed, tree, 6); for (const [z, Z] of [[h * .46, h * .93], [0, h * .46]]) { const o = r * 1.2; face(k, s, [[o + .5, -7, z], [o + .5, 7, z], [o, 6, Z], [o, -6, Z]], FALLS, [0, 0, z]), face(k, s, [[o - 4, -7, z], [o + .5, -7, z], [o, -6, Z], [o - 4, -6, Z]], FALLS), face(k, s, [[o - 4, 7, z], [o + .5, 7, z], [o, 6, Z], [o - 4, 6, Z]], FALLS); } flat(k, s, [r * .8, r * 1.2], [-6, 6], h * .935, WATER); }
    if (n === 5) { crag(k, s, [[r * .8, -6], [r * .72, 4], [r * .96, 15], [r * 1.05, 22], [r * .9, 28], [r * .4, 34]], seed, m => m > 2 ? LEAVES : LIME, 13, .2); for (let i = 0; i < 9; i++) { const a = i * 2.4, o = r * sqrt((i + .5) / 9) * .8; tree(s([cos(a) * o, sin(a) * o, 28]), 1.1 + (i % 3) * .3, i % 3 ? 0 : 2); } }
    if (n === 6) { needle(k, s, r, h * .82, seed, () => {}, 0); const t = by(s, 0, 0, h * .84); walls(k, t, 9, 9, 0, 9, OLD), walls(k, t, 6, 6, 9, 17, OLD), window(k, t, 0, 9, 1, 2, 6), swept(k, t, 9, 17, 9, GILT), k.lathe(t, [[2.6, 24], [.2, 37]], 7, GILT); for (let i = 0; i < 7; i++) { const a = i * .9; tree(s([cos(a) * r * .8, sin(a) * r * .8, h * .8]), 1.2, i % 3 ? 1 : 2); } }
    if (n === 7) for (const [u, v, q, H] of [[-10, -12, 15, 48], [15, 4, 11, 30], [-16, 14, 8, 18], [22, -18, 7, 15], [4, 24, 7, 14], [-30, -4, 6, 10]]) crag(k, by(s, u, v), [[q * 1.1, -5], [q * .95, H * .3], [q * .62, H * .7], [q * .24, H]], `${seed} ${u}`, m => m > 2 || m === 2 && q > 9 ? LEAVES : LIME, 8, .45);
  },
  light(k, s, n, look, seed, tree) {
    crag(k, s, [[44, -6], [41, 5], [36, 18], [31, 27], [27, 30]], seed, m => m > 2 ? LEAVES : LIME, 13, .3); for (const [u, v, q] of [[34, 30, 11], [-36, 24, 9], [40, -20, 8]]) crag(k, by(s, u, v), [[q * 1.2, -5], [q, 6], [q * .4, 15]], `${seed} ${u}`, LIME, 8, .5);
    const t = by(s, -11, -9, 28), C = [212, 62, 50, PLASTER]; k.lathe(t, [[10, 0], [9.4, 14], [8.9, 28], [8.3, 42], [7.8, 56], [7.2, 70]], 14, m => m % 2 ? WHITE : C), k.lathe(t, [[7, 69], [11, 72], [11, 74], [6, 74]], 14, IRON); for (let i = 0; i < 10; i++) { const a = i * .628; k.bar(t, [cos(a) * 10.6, sin(a) * 10.6, 74], [cos(a) * 10.6, sin(a) * 10.6, 79], .5, IRON); } k.lathe(t, [[5.4, 74], [5.4, 86]], 10, LIGHT), k.lathe(t, [[7.4, 85], [5, 90], [.5, 94], [.4, 99]], 12, RED), door(k, t, 0, 9.6, 2.4, 10, [60, 40, 34, TEAK]); for (const z of [22, 50]) window(k, t, 0, 8.6, z, 1.5, 5);
    const c = by(s, 14, 8, 28); walls(k, c, 11, 9, 0, 15, W), gable(k, c, [13.6, 11.6], 14, 13, RED, WHITE), door(k, c, 0, 9, 2.2, 9, [36, 96, 74, TEAK]), window(k, c, 6, 9, 4), window(k, c, -6, 9, 4), window(k, turned(c, 0, 0, 0, -PI / 2), 0, 11, 5); for (const u of [-7, 7]) k.box(c, [u - 1.6, u + 1.6], [-4, -1], [20, 32], GREY);
    steps(k, s, 29, 62, 31, 4, PAVED, 11); for (const [u, v, z, w] of [[-26, 6, 1.2, 0], [24, -14, 1.4, 2], [28, -4, 1.1, 2], [-6, 24, .9, 1], [22, 22, .8, 4]]) tree(s([u, v, 26]), z, w);
  },
  sunken(k, s, n, look, seed, tree) {
    const M = [150, 154, 134, CARVED], column = (u, v, h, tip = 0) => { const t = turned(s, u, v, -5, u, tip); k.lathe(t, [[6, 0], [6, 4], [4.2, 5], [3.8, h], [6, h + 2.4], [6, h + 5]], 9, M); };
    k.box(s, [-32, 22], [-28, 22], [-6, 5], M), k.box(s, [-26, 16], [-22, 16], [5, 10], M, GREY), steps(k, s, 18, 42, 9, 9, GREY, 5, [5]); for (const [u, v, h] of [[-22, -18, 46], [10, -18, 46], [-22, 12, 40], [-6, -18, 46]]) column(u, v, h); k.box(s, [-28, 16], [-24, -12], [45, 52], M, LEAVES, true); for (const [u, v, h, t] of [[40, -30, 20, 0], [48, 6, 26, .1], [-44, 30, 22, 0], [30, 44, 36, .06], [-10, 48, 16, .2], [-50, -10, 18, 0]]) column(u, v, h, t);
    k.box(turned(s, 44, 26, -2, .6, .1), [-12, 12], [-4, 4], [0, 7], M), k.box(turned(s, -34, 46, -2, 2, -.1), [-9, 9], [-4, 4], [0, 6], M); for (const [u, v] of [[-30, 0], [18, -24], [-14, 20]]) tree(s([u, v, 6]), .9, 1); hang(k, s, [-20, -12], [10, -12], 52, 18);
  },
  serpent(k, s, n, look, seed, tree) {  // what's left of something very large
    const at = f => [-44 + f * 92, sin(f * 5) * 11 + 10 - f * 22, 20 + 13 * sin(f * 3) - f * 18], N = 22; for (let i = 0; i < N; i++) k.bar(s, at(i / N), at((i + 1) / N), 4.4 - i * .14, BONE);
    for (let i = 1; i < 18; i++) { const [u, v, z] = at(i / N), w = 17 * sin(min(1, i / 9) * 1.57) * (1 - max(0, i - 9) / 13); k.bar(s, [u, v, z], [u + 2, v, z + 6 + w * .3], 1.4, BONE); for (const e of [-1, 1]) k.bar(s, [u, v, z], [u - 1, v + e * w, z * .8], 1.9, BONE), k.bar(s, [u - 1, v + e * w, z * .8], [u - 2, v + e * w * .8, -2], 1.5, BONE); }
    const t = turned(s, -48, 13, 8, PI + .1, -.05); k.hexa([[0, -11, 2], [34, -6, -4], [34, 6, -4], [0, 11, 2]].map(t), [[0, -9, 17], [32, -4, 5], [32, 4, 5], [0, 9, 17]].map(t), BONE), k.hexa([[2, -10, -8], [30, -5, -9], [30, 5, -9], [2, 10, -8]].map(t), [[2, -10, -5], [30, -5, -6], [30, 5, -6], [2, 10, -5]].map(t), BONE); for (const e of [-1, 1]) { k.lathe(turned(t, 9, e * 9.6, 9, 0), [[3.6, -3], [3, 3]], 8, DARK), k.box(t, [25, 28], [e * 4.6 - .6, e * 4.6 + .6], [2, 4], DARK); for (let i = 0; i < 7; i++) k.lathe(by(t, 8 + i * 3.6, e * (8.6 - i * .6)), [[.2, -5], [1, 0]], 4, BONE); } for (const [u, v] of [[10, 26], [40, 8], [-20, -20], [30, -26]]) tree(s([u, v, 0]), .9, 1);
  },
  heads(k, s, n, look, seed, tree) {
    crag(k, s, [[46, -5], [43, 4], [36, 9]], seed, m => m ? LEAVES : LIME, 14, .18); const M = [164, 156, 136, PLASTER], SHUT = [74, 68, 62, PLAIN];
    [[-34, 14], [-17, -2], [1, -14], [20, -24], [40, -32]].forEach(([u, v], i) => { const t = turned(s, u, v + 6, 6, -.62 + i * .05), h = 52 + (i * 7) % 12, q = ([a, b, c]) => t([a * .86, b, c]); k.hexa([[-8, -7, 0], [8, -7, 0], [8, 6, 0], [-8, 6, 0]].map(q), [[-7, -6, 16], [7, -6, 16], [7, 6, 16], [-7, 6, 16]].map(q), M), k.hexa([[-7.4, -8, 14], [7.4, -8, 14], [6, 11, 14], [-6, 11, 14]].map(q), [[-9, -9, h * .66], [9, -9, h * .66], [8, 8, h * .66], [-8, 8, h * .66]].map(q), M), k.hexa([[-9, -9, h * .66], [9, -9, h * .66], [9, 11, h * .68], [-9, 11, h * .68]].map(q), [[-8, -8, h], [8, -8, h], [7.4, 7, h], [-7.4, 7, h]].map(q), M, LEAVES, true), k.hexa([[-2.6, 8, h * .4], [2.6, 8, h * .4], [2.2, 14.6, h * .42], [-2.2, 14.6, h * .42]].map(q), [[-1.6, 8, h * .68], [1.6, 8, h * .68], [1.4, 11, h * .68], [-1.4, 11, h * .68]].map(q), M, M, true); for (const e of [-1, 1]) k.box(t, [e * 5 - 2, e * 5 + 2], [7.4, 8.3], [h * .56, h * .62], SHUT), k.box(t, [e * 9 - 1, e * 9 + 1], [-3, 2], [h * .4, h * .68], M, M, true); k.box(t, [-4, 4], [9, 11.6], [h * .3, h * .335], M, M, true); });
    for (const [u, v, z, w] of [[-38, -14, 1.5, 2], [40, -12, 1.4, 2], [6, 20, 1.1, 1], [-16, 24, 1, 4], [26, 12, 1.2, 1], [-30, 20, 1, 1]]) tree(s([u, v, 6]), z, w);
  },
  ship(k, s) { rigged(k, s, 38); }, wreck(k, s, n, look, seed) { crag(k, s, [[36, -5], [26, 2], [10, 3]], seed, SANDY, 11, .3), rigged(k, turned(by(s, 0, 0, -1), 0, 0, 0, .4, .09), 34, true), SHAPES.crates(k, by(s, -12, 20, 1)); },
  freighter(k, s, n, look, seed) { crag(k, s, [[40, -5], [28, 1.6], [10, 2]], seed, SANDY, 11, .3); const t = turned(s, 0, 0, 0, 0, .03); hull(k, t, 42, 11, 15, [156, 66, 48, PLAIN], [92, 100, 116, PLAIN], [168, 84, 62, PLAIN], {bow: 1.3, blunt: .9}); k.box(t, [-38, -24], [-9, 9], [14, 24], WHITE), k.box(t, [-37, -25], [-8, 8], [24, 31], [240, 236, 224, PANES], WHITE), k.lathe(by(t, -35, 0), [[3.2, 30], [3, 40]], 9, [196, 74, 56, PLAIN]), k.bar(t, [-27, 0, 31], [-27, 0, 43], .8, IRON), k.bar(t, [33, 0, 17], [33, 0, 36], 1, IRON); for (let i = 0; i < 4; i++) k.box(t, [-18 + i * 12, -8.4 + i * 12], [-6.6, 6.6], [13, 17], [196, 90, 60, PLAIN]); },
  yacht(k, s) { hull(k, s, 21, 5.6, 6, [248, 246, 240, PLAIN], [248, 246, 240, PLAIN], PALEWOOD, {bow: 1.5}), k.hexa([[-15, -4, 6], [8, -4, 6], [8, 4, 6], [-15, 4, 6]].map(s), [[-14, -3.6, 10], [3, -3.6, 10], [3, 3.6, 10], [-14, 3.6, 10]].map(s), [40, 60, 80, PANES], [248, 246, 240, PLAIN]), k.hexa([[-12, -3.4, 10], [1, -3.4, 10], [1, 3.4, 10], [-12, 3.4, 10]].map(s), [[-11, -3, 13.4], [-3, -3, 13.4], [-3, 3, 13.4], [-11, 3, 13.4]].map(s), [248, 246, 240, PLAIN]), k.bar(s, [-7, 0, 13], [-8, 0, 20], .8, STEEL); },
  catamaran(k, s) { for (const v of [-5, 5]) hull(k, by(s, 0, v), 15, 2, 4, [248, 246, 240, PLAIN], [60, 140, 176, PLAIN], [248, 246, 240, PLAIN], {bow: 1.3}); k.box(s, [-9, 5], [-5, 5], [4, 5.4], [248, 246, 240, PLAIN], PALEWOOD, true), k.box(s, [-6, 1], [-3.6, 3.6], [5, 8.4], [40, 60, 80, PANES], [248, 246, 240, PLAIN]), k.bar(s, [2, 0, 5], [2, 0, 44], .9, STEEL), face(k, s, [[1, 0, 9], [-12, 1, 9], [1, 0, 42], [1, 0, 42]], SAIL), face(k, s, [[3, 0, 7], [14, 0, 6], [3, 0, 38], [3, 0, 38]], [236, 140, 70, CLOTH]); },
  outrigger(k, s) { boat(k, s, 11); k.box(s, [-8, 8], [7, 8.4], [0, 1.6], WOOD); for (const u of [-5, 4]) k.bar(s, [u, 0, 4], [u, 8, 2], .8, WOOD); k.bar(s, [1, 0, 3], [0, 0, 27], 1, WOOD), face(k, s, [[1, 0, 6], [-11, 3, 8], [0, 0, 26], [0, 0, 26]], [210, 52, 46, CLOTH]); },
  trawler(k, s) { hull(k, s, 14, 4.6, 6, [70, 128, 168, PLAIN], [240, 236, 224, PLAIN], PALEWOOD, {bow: 1.6}), k.box(s, [0, 6], [-3, 3], [5, 14], WHITE, [70, 128, 168, PLAIN]), k.box(s, [6, 6.5], [-2.6, 2.6], [9, 12.6], [40, 60, 80, PANES]), k.bar(s, [-3, 0, 5], [-3, 0, 24], .9, WOOD), k.bar(s, [-3, 0, 12], [-12, 0, 20], .8, WOOD), SHAPES.crates(k, by(s, -8, 0, 5)); },
  rowboat(k, s) { boat(k, s, 8); }, canoe(k, s) { boat(k, by(s, 0, 0, 1), 11); }, raft(k, s) { k.box(s, [-9, 9], [-7, 7], [-1, 2], [176, 130, 84, TEAK]), SHAPES.crates(k, by(s, 0, 0, 2)); },
  floating(k, s) { [[-7, -7, PAINTS[1]], [6, -2, PAINTS[2]], [-3, 9, PAINTS[4]]].forEach(([u, v, c], i) => { const t = turned(s, u, v, 0, i * .5); boat(k, t, 9); for (let j = 0; j < 4; j++) k.lathe(by(t, -5 + j * 2.8, 0, 3), [[1.4, 0], [1.2, 1.8], [.2, 2.4]], 6, [...(j % 2 ? [226, 120, 50] : [120, 168, 70]), PLAIN]); i || shade(k, by(t, 5, 0, 3), 5, 11, c); }); },
  stilts(k, s, n, look, seed) { [[-14, -14], [14, -8], [-12, 15]].forEach(([u, v]) => hut(k, by(s, u, v), 8.4, 12, 10, LIGHT)); k.box(s, [-3, 3], [-14, 32], [10, 11.4], WOOD, PALEWOOD, true), k.box(s, [-14, 14], [-4, 1], [10, 11.4], WOOD, PALEWOOD, true); for (const v of [14, 30]) legs(k, by(s, 0, v), 3, 1, 11, WOOD, 1.4, -6); },
  fishfarm(k, s) { for (const u of [-18, 0, 18]) k.box(s, [u - 1.4, u + 1.4], [-18, 18], [0, 2.4], PALEWOOD), k.box(s, [-18, 18], [u - 1.4, u + 1.4], [0, 2.4], PALEWOOD); for (const u of [-9, 9]) for (const v of [-9, 9]) flat(k, s, [u - 7.6, u + 7.6], [v - 7.6, v + 7.6], .9, [34, 110, 150, POOL]); hut(k, by(s, -14, -14), 6, 4, 9, LIGHT); },
  liftnet(k, s) { hut(k, by(s, -5, -5), 7, 24, 10, LIGHT); for (const e of [-1, 1]) k.bar(s, [-12, e * 7 - 5, 2], [2, -e * 7 - 5, 20], 1, WOOD); k.bar(s, [-4, -2, 40], [16, 14, 32], 1.2, WOOD), k.bar(s, [16, 14, 32], [16, 14, 18], .4, DARK); for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { const c = [[8, 6], [24, 6], [24, 22], [8, 22]]; face(k, s, [[...c[a], 8], [...c[b], 8], [16, 14, 18], [16, 14, 18]], [150, 162, 184, CLOTH]); } },
  buoy(k, s) { k.lathe(s, [[4.6, -2], [4.6, 3], [2.6, 5], [1.6, 16], [2.2, 17]], 9, m => m % 2 ? [240, 236, 224, PLAIN] : [212, 52, 46, PLAIN]), k.lathe(s, [[1.3, 17], [1.3, 20], [.1, 21]], 7, ALARM); },
  jetty(k, s) { legs(k, s, 6, 6, 9, WOOD, 1.6, -5), k.box(s, [-8, 8], [-8, 8], [8, 9.4], WOOD, PALEWOOD, true), k.bar(s, [-6, -6, 9], [-6, -6, 26], 1.2, WOOD), k.box(s, [-7, -4], [-7, -4], [21, 25], LIGHT); },

  // ---------- places to go to ----------
  market(k, s, n, look, seed) { plot(k, s), legs(k, s, 17, 17, 18, WHITE, 2.4, 0), hip(k, s, [22, 22], 17, 17, CLAY, 1); [[-9, 9, PAINTS[1]], [9, 9, PAINTS[4]], [9, -9, PAINTS[0]], [-9, -9, PAINTS[2]]].forEach(([u, v, c]) => stall(k, by(s, u, v, 1), c, 6)); },
  pavilion(k, s, n, look, seed, tree) { plot(k, s), k.box(s, [-17, 17], [-17, 17], [0, 4], WOOD, PALEWOOD), legs(k, by(s, 0, 0, 4), 15, 15, 15, WOOD, 2.2, 0), legs(k, by(s, 0, 0, 4), 5, 15, 15, WOOD, 1.8, 0), legs(k, by(s, 0, 0, 4), 15, 5, 15, WOOD, 1.8, 0), hip(k, s, [22, 22], 17, 12, STRAW, 6), hip(k, s, [9, 9], 28, 9, STRAW), k.box(s, [-3, 3], [-3, 3], [4, 9], LIGHT), tree(s([-20, 20, 1]), 1, 2), tree(s([20, -20, 1]), 1.1, 2); },
  chapel(k, s, n, look, seed, tree) { plot(k, s); const t = by(s, 2, -2, 1); walls(k, t, 9, 14, 0, 18, as(WHITE, PLASTER)), gable(k, turned(t, 0, 0, 0, PI / 2), [16, 11.6], 17, 13, BLUE, WHITE); for (const v of [-8, 0, 8]) window(k, turned(t, 0, 0, 0, -PI / 2), v, 9, 6, 1.6, 7), window(k, turned(t, 0, 0, 0, PI / 2), v, 9, 6, 1.6, 7); k.box(t, [-5, 5], [13, 22], [0, 30], WHITE), k.box(t, [-2.4, 2.4], [12.6, 22.4], [20, 27], DARK), hip(k, by(t, 0, 17.5), [6, 6], 30, 10, BLUE), k.bar(t, [0, 17.5, 39], [0, 17.5, 46], .8, IRON), k.bar(t, [-2, 17.5, 43.4], [2, 17.5, 43.4], .8, IRON), door(k, t, 0, 22, 2.6, 11), greens(tree, s, seed); },
  shops(k, s, n, look, seed, tree) { plot(k, s); [[-14, [236, 194, 104, HOUSE], [156, 104, 62, TILE]], [0, [104, 192, 180, HOUSE], [156, 104, 62, TILE]], [14, [226, 108, 92, HOUSE], CLAY]].forEach(([u, ink, roof], i) => { const t = by(s, u, -5, 1); walls(k, t, 7, 11, 0, 27, ink), gable(k, turned(t, 0, 0, 0, PI / 2), [13, 8], 26, 9, i === 1 ? roof : CLAY, as(ink, PLASTER)), k.box(t, [-5, 5], [11, 11.6], [1, 9], LIGHT), k.sheet(t, [[-6.6, 11, 13], [6.6, 11, 13], [6.6, 18, 9.6], [-6.6, 18, 9.6]], .5, [...PAINTS[[0, 4, 1][i]], STRIPES]); }), greens(tree, s, seed); },
  theatre(k, s, n, look, seed, tree) { plot(k, s); for (let i = 0; i < 5; i++) { const N = 9, R = 9 + i * 3, at = (r, j) => { const a = PI * .9 + j / N * PI * 1.2; return [cos(a) * r, sin(a) * r]; }; for (let j = 0; j < N; j++) { const q = [at(R, j), at(R, j + 1), at(R + 3, j + 1), at(R + 3, j)]; k.hexa(q.map(([u, v]) => s([u, v, 0])), q.map(([u, v]) => s([u, v, 2 + i * 2.6])), GREY, PAVED); } } for (const [u, v] of [[-19, 8], [8, -19], [19, 2], [2, 19]]) k.bar(s, [u, v, 0], [u, v, 28], 1.6, WOOD); k.sheet(s, [[-18, 8, 27], [8, -18, 27], [2, -2, 33], [-2, 2, 33]], .5, CREAM), k.sheet(s, [[18, 2, 27], [2, 18, 27], [-2, 2, 33], [2, -2, 33]], .5, CREAM), greens(tree, s, seed); },
  pool(k, s, n, look, seed, tree) { k.box(s, [-23, 23], [-23, 23], [-3, 4], WHITE, [214, 148, 98, TEAK]), flat(k, s, [-10, 13], [-8, 15], 4.7, WATER); for (const [u, v, U, V] of [[-11, -9, 14, -8], [-11, 15, 14, 16], [-11, -9, -10, 16], [13, -9, 14, 16]]) k.box(s, [u, U], [v, V], [3, 5.4], PAVED); for (const [u, v, w] of [[-16, 0, 0], [-16, 10, 0], [0, -16, 1.57]]) lounger(k, turned(s, u, v, 4, w), PAINTS[0]), shade(k, by(s, u - 3, v - 5, 4), 5.4, 13, PAINTS[3]); tree(s([-20, -20, 4]), 1.3, 2), tree(s([20, -19, 4]), 1, 2), tree(s([19, 19, 4]), .7, 4); },
  rice(k, s, n, look, seed, tree) { plot(k, s, GRASSY); for (let i = 0; i < 5; i++) { const a = 21 - i * 8.4; k.box(s, [-22, a], [-22, a], [i * 4, i * 4 + 4], [150, 112, 72, SAND], GRASSY), flat(k, s, [-20, a - 1.8], [-20, a - 1.8], i * 4 + 4.6, [126, 190, 130, POOL]); } tree(s([-19, -19, 21]), 1.4, 2), tree(s([-20, 20, 0]), 1.2, 2), tree(s([20, -20, 0]), 1, 1); },
  garden(k, s, n, look, seed, tree) { plot(k, s, GRASSY); for (const e of [-1, 1]) k.box(s, [-22, 22], [e * 21 - 1.4, e * 21 + 1.4], [0, 11], WHITE, PAVED), k.box(s, [e * 21 - 1.4, e * 21 + 1.4], [-20, 20], [0, 11], WHITE, PAVED); door(k, s, 0, 21.8, 3, 10), k.lathe(s, [[7, 0], [7, 3.4], [6, 3.4], [6, 2.6], [.2, 2.6]], 10, m => m > 2 ? WATER : GREY), k.lathe(s, [[1.2, 2], [1, 9], [3, 10], [.2, 11]], 8, GREY); for (const [u, v, z, w] of [[-13, -13, 1.2, 0], [13, -13, 1, 4], [-13, 13, 1, 4], [13, 13, .9, 1], [-13, 0, .8, 1], [0, -13, .8, 4]]) tree(s([u, v, 1]), z, w); },
  shrine(k, s, n, look, seed, tree) { plot(k, s); const g = [156, 156, 158, CARVED]; [[15, 0, 7], [12, 7, 14], [9, 14, 24], [6.6, 24, 30]].forEach(([a, z, Z]) => walls(k, s, a, a, z, Z, g, GREY)); for (let w = 0; w < 4; w++) { const t = turned(s, 0, 0, 0, w * PI / 2); k.box(t, [-3, 3], [9, 12.6], [14, 24], g), k.box(t, [-1.6, 1.6], [12.6, 13], [14, 21], LIGHT); } k.lathe(s, [[6, 30], [5, 35], [2, 44], [.3, 58]], 10, GILT), steps(k, s, 13, 29, 14, 4, GREY, 7), greens(tree, s, seed); },
  pottery(k, s, n, look, seed, tree) { plot(k, s, SANDY); const t = by(s, -7, -9); walls(k, t, 12, 8, 0, 13, WOOD), gable(k, t, [15, 11], 13, 10, CLAY, WOOD), window(k, t, 4, 8, 4, 2, 5), door(k, t, -5, 8, 2.4, 9); const o = by(s, 12, 4); k.lathe(o, [[8, 0], [8.4, 6], [6, 13], [2.4, 18], [2.2, 26]], 11, [206, 104, 66, PLASTER]), k.box(turned(o, 0, 0, 0, 0), [-2, 2], [7.4, 8.8], [1, 6], [255, 150, 60, LAMP]); for (let i = 0; i < 7; i++) k.lathe(by(s, -16 + i * 4, 12 + i % 2 * 4, 1), [[1.3, 0], [2, 2.4], [1, 4], [1.4, 5]], 7, [i % 2 ? 196 : 164, i % 2 ? 108 : 78, 62, PLAIN]); greens(tree, s, seed); },
  bungalows(k, s, n, look, seed, tree) { plot(k, s, GRASSY), hut(k, by(s, -9, 8), 8, 3, 10, LIGHT), hut(k, by(s, 9, -8), 8, 3, 10, LIGHT), greens(tree, s, seed), tree(s([12, 12, 1]), .8, 4); },
  boathouse(k, s, n, look, seed, tree) { plot(k, s), flat(k, s, [4, 23], [-4, 23], 1.8, DEEP); const t = by(s, -7, -6, 1); walls(k, t, 14, 11, 0, 17, [226, 180, 112, PLASTER]), gable(k, t, [17, 14], 16, 13, CLAY, WHITE), k.box(t, [13.6, 14.4], [-7, 7], [0, 13], DARK), window(k, t, -5, 11, 5), window(k, t, 4, 11, 5); for (const v of [-4, 4]) k.box(s, [7, 22], [v - 7, v - 6], [1, 2.6], WOOD); boat(k, by(s, 13, -6, 2), 8, [240, 236, 224, PLAIN]), greens(tree, s, seed); },

  // ---------- what stands about ----------
  bar(k, s) { k.lathe(s, [[7, 0], [7, 6], [8, 6.6], [8, 7.4], [.2, 7.4]], 10, m => m > 1 ? PALEWOOD : REEDS), legs(k, s, 5, 5, 17, WOOD, 1.4), k.lathe(s, [[13, 15], [7, 21], [.3, 27]], 11, STRAW); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.lathe(by(s, cos(a) * 11, sin(a) * 11), [[.7, 0], [.7, 4], [1.8, 4.4], [.1, 4.8]], 6, WOOD); } },
  fruit(k, s) { stall(k, s, PAINTS[4], 8); }, fish(k, s) { stall(k, s, PAINTS[0], 8, [170, 200, 214, PLAIN]); },
  well(k, s) { k.lathe(s, [[8, -1], [8, 7], [6, 7], [6, 3], [.1, 3]], 11, m => m > 2 ? DEEP : GREY); for (const e of [-1, 1]) k.bar(s, [e * 7, 0, 6], [e * 7, 0, 19], 1.4, WOOD); gable(k, s, [10, 7], 18, 6, [160, 112, 66, THATCH]), k.bar(s, [0, 0, 20], [0, 0, 11], .5, DARK), k.lathe(by(s, 0, 0, 8), [[1.3, 0], [1.7, 3]], 7, WOOD); },
  guard(k, s) { for (const u of [-1, 1]) for (const v of [-1, 1]) k.bar(s, [u * 8, v * 8, -2], [u * 6, v * 6, 36], 1.5, WOOD); k.box(s, [-8, 8], [-8, 8], [20, 21.4], WOOD, PALEWOOD, true), k.box(s, [-6, 6], [-6, 2], [21, 27], WHITE), hip(k, s, [9, 9], 35, 6, WHITE), k.lathe(by(s, 6.8, 5, 26), [[2.4, 0], [2.4, 1.2]], 9, [214, 56, 48, PLAIN]); for (let i = 0; i < 5; i++) k.bar(s, [-3, 9 + i * 2, 18 - i * 4], [3, 9 + i * 2, 18 - i * 4], 1, PALEWOOD); for (const u of [-3, 3]) k.bar(s, [u, 7, 21], [u, 18, -1], 1, WOOD); },
  shade(k, s, n) { shade(k, s, 9, 21, n ? PAINTS[0] : PAINTS[1]); n ? k.box(s, [6, 11], [2, 6], [0, 5], [92, 156, 214, PLAIN], CREAM) : k.box(s, [3, 13], [4, 9], [0, .5], [92, 156, 214, STRIPES]); },
  lounge(k, s) { parasol(k, s, 11, 21), lounger(k, turned(s, -2, 8, 0, .2), PAINTS[0]), lounger(k, turned(s, 9, -2, 0, .2), PAINTS[0]); },
  boards(k, s) { for (const u of [-9, 9]) k.bar(s, [u, 0, -2], [u, 0, 9], 1.2, WOOD); for (const z of [4, 8]) k.bar(s, [-9, 1, z], [9, 1, z], 1, WOOD); [[92, 156, 214], [240, 232, 210], [232, 160, 66], [84, 168, 140], [214, 78, 62]].forEach((c, i) => { const u = -7 + i * 3.5; k.hexa([[u - .6, 2, 0], [u + .6, 2, 0], [u + .6, 2.7, 0], [u - .6, 2.7, 0]].map(s), [[u - 1.5, .6, 12], [u + 1.5, .6, 12], [u + 1.5, 1.3, 12], [u - 1.5, 1.3, 12]].map(s), [...c, PLAIN]), k.hexa([[u - 1.5, .6, 12], [u + 1.5, .6, 12], [u + 1.5, 1.3, 12], [u - 1.5, 1.3, 12]].map(s), [[u - .3, -.3, 20], [u + .3, -.3, 20], [u + .3, .4, 20], [u - .3, .4, 20]].map(s), [...c, PLAIN]); }); },
  hammock(k, s, n, look, seed, tree) { tree(s([-13, 0, 0]), 1.2, 2), tree(s([13, 0, 0]), 1.2, 2); const z = f => 12 - sin(f * PI) * 6; for (let i = 0; i < 6; i++) { const [a, b] = [i / 6, (i + 1) / 6], u = f => -11 + f * 22, w = f => sin(f * PI) * 3.6 + .3; face(k, s, [[u(a), -w(a), z(a)], [u(b), -w(b), z(b)], [u(b), w(b), z(b)], [u(a), w(a), z(a)]], [92, 156, 214, STRIPES]); } },
  tiki(k, s) { const t = turned(s, 0, 0, 0, .78); k.lathe(t, [[4.4, -2], [4.8, 9], [3.9, 10], [4.8, 11], [4.8, 20], [3.9, 21], [4.8, 22], [5, 31], [3.6, 34]], 8, [156, 108, 66, TEAK]); for (const z of [3, 14, 25]) { for (const e of [-1, 1]) k.box(t, [4, 5.1], [e * 2 - .9, e * 2 + .9], [z + 3, z + 5.4], LIGHT); k.box(t, [4, 5.2], [-2.2, 2.2], [z - .6, z + 1], DARK); } },
  fire(k, s) { for (let i = 0; i < 7; i++) { const a = i * .9; k.box(turned(s, cos(a) * 5, sin(a) * 5, 0, a), [-1.4, 1.4], [-1.6, 1.6], [-1, 2], GREY); } k.lathe(s, [[2.8, 1], [2, 5], [.2, 10]], 6, [255, 150, 60, LAMP]); for (const a of [.5, 2.1, 3.7, 5.2]) k.lathe(([x, y, z]) => turned(s, cos(a) * 13, sin(a) * 13, 2, a + PI / 2)([z, x, y]), [[2, -6], [2, 6], [.1, 6]], 7, TRUNK); },
  rack(k, s) { for (const e of [-1, 1]) for (const v of [-4, 4]) k.bar(s, [e * 11, v, -2], [e * 10, 0, 16], 1.2, WOOD); k.bar(s, [-11, 0, 15.6], [11, 0, 15.6], 1, WOOD); for (let i = 0; i < 6; i++) k.box(s, [-9 + i * 3.1, -6.8 + i * 3.1], [-.3, .3], [6, 15], [i % 2 ? 62 : 130, i % 2 ? 112 : 176, 200, PLAIN]); },
  crates(k, s) { for (const [u, v, z, w] of [[-4, -2, 0, 3.4], [4, -1, 0, 3.2], [0, 6, 0, 2.8], [-3.4, -2, 6.8, 2.8]]) k.box(by(s, u, v, z), [-w, w], [-w, w], [0, w * 2], PALEWOOD); },
  pots(k, s) { for (const [u, v, r] of [[-5, 0, 3], [3, -4, 3.4], [3, 5, 2.6], [-2, 7, 2]]) k.lathe(by(s, u, v), [[r * .6, 0], [r, r], [r * .6, r * 1.9], [r * .8, r * 2.2], [.1, r * 1.8]], 8, [u > 0 ? 190 : 150, u > 0 ? 102 : 74, 60, PLAIN]); },
  bench(k, s) { k.box(s, [-8, 8], [-2, 2], [5, 6.4], PALEWOOD, PALEWOOD, true); for (const u of [-6, 6]) k.box(s, [u - .8, u + .8], [-1.6, 1.6], [0, 5], WOOD); k.box(s, [-8, 8], [-3, -2], [7, 11], PALEWOOD), lantern(k, by(s, 11, -2)); },
  torch(k, s) { k.bar(s, [0, 0, -2], [0, 0, 22], 1.2, REEDS), k.lathe(by(s, 0, 0, 21), [[.8, 0], [1.7, 3]], 7, DARKWOOD), k.lathe(by(s, 0, 0, 24), [[1.3, 0], [1.1, 2.4], [.1, 6]], 6, [255, 176, 76, LAMP]); },
  scooter(k, s) { const C = [206, 56, 50, PLAIN]; for (const u of [-5, 5]) k.lathe(([x, y, z]) => s([u + x, z, 2.4 + y]), [[2.4, -.7], [2.4, .7], [.1, .7]], 9, DARK); k.box(s, [-7, 0], [-1.6, 1.6], [3, 7], C), k.box(s, [-6.6, 0], [-1.3, 1.3], [7, 8.2], DARK), k.box(s, [0, 4], [-1.4, 1.4], [2.6, 3.6], C), k.hexa([[3.4, -1.6, 2.6], [4.4, -1.6, 2.6], [4.4, 1.6, 2.6], [3.4, 1.6, 2.6]].map(s), [[2, -1.6, 10], [3, -1.6, 10], [3, 1.6, 10], [2, 1.6, 10]].map(s), C), k.bar(s, [2.4, -2.8, 11], [2.4, 2.8, 11], .7, DARK); },
  buggy(k, s) { const C = [92, 156, 214, PLAIN]; for (const u of [-6, 6]) for (const e of [-1, 1]) k.lathe(([x, y, z]) => s([u + x, e * (4.4 + z), 2.8 + y]), [[2.8, 0], [2.8, 1.6], [.1, 1.6]], 9, DARK); k.box(s, [-9, 9], [-4, 4], [3, 7], C), legs(k, by(s, 0, 0, 7), 5, 3.6, 7, STEEL, .8, 0), k.box(s, [-7, 6], [-4.4, 4.4], [14, 15], CREAM, CREAM, true); },
  patch(k, s, n, look, seed, tree) { for (const v of [-7, 0, 7]) k.box(s, [-9, 9], [v - 2.4, v + 2.4], [-1, 2], WOOD, GRASSY); tree(s([-5, -7, 1]), .5, 4), tree(s([4, 0, 1]), .5, 1), tree(s([-3, 7, 1]), .45, 4); },
  flowers(k, s, n, look, seed, tree) { k.lathe(s, [[7, -1], [7.4, 5], [6, 5], [.1, 4.4]], 10, m => m > 1 ? GRASSY : GREY), tree(s([0, 0, 3]), .75, 4); },
  // What grows
  banyan(k, s, n, look, seed, tree) { k.lathe(s, [[8, -2], [5, 5], [4.6, 17]], 9, TRUNK); for (let i = 0; i < 7; i++) { const a = i * .9, d = 15 + i % 3 * 3; k.bar(s, [cos(a) * d, sin(a) * d, 20], [cos(a) * d * .94, sin(a) * d * .94, -1], .9, TRUNK), k.limb(s, [0, 0, 13], [cos(a) * d, sin(a) * d, 23], 1.6, .9, TRUNK), tree(s([cos(a) * 15, sin(a) * 15, 12]), 1.3, 5); } tree(s([0, 0, 15]), 1.9, 5); },
  mangrove(k, s, n, look, seed, tree) { for (let i = 0; i < 8; i++) { const a = i * .785; k.bar(s, [cos(a) * 10, sin(a) * 10, -5], [cos(a) * 3, sin(a) * 3, 13], 1.1, TRUNK); } tree(s([0, 0, 6]), 1.5, 5), tree(s([7, 5, 5]), 1, 5), tree(s([-7, 2, 5]), 1.1, 5); },
  screw(k, s, n, look, seed, tree) { for (let i = 0; i < 6; i++) { const a = i * 1.047; k.bar(s, [cos(a) * 7, sin(a) * 7, -1], [0, 0, 12], 1, TRUNK); } tree(s([0, 0, 2]), 1.1, 2); },
  jungle(k, s, n, look, seed, tree) { const r = rng(seed); for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(), d = 9 + r() * 6; tree(s([cos(a) * d, sin(a) * d, 0]), 1.3 + r() * .6, i % 2 ? 2 : 0); } tree(s([0, 0, 0]), 1.5, 1), tree(s([13, 4, 0]), 1, 1), tree(s([-10, 11, 0]), .9, r() < .4 ? 4 : 1); },
  bamboo(k, s, n, look, seed, tree) { const r = rng(seed); for (let i = 0; i < 11; i++) { const a = i * 2.4, d = sqrt(i) * 2.5, h = 30 + r() * 12; k.bar(s, [cos(a) * d, sin(a) * d, -1], [cos(a) * d * 1.8, sin(a) * d * 1.8, h], 1.3, [150, 172, 80, PLAIN]); } for (const [u, v, z] of [[0, 0, 22], [8, 4, 17], [-7, 6, 19], [1, -9, 18]]) tree(s([u, v, z]), 1, 1); },
  grass(k, s, n, look, seed, tree) { tree(s([0, 0, 0]), .9, 1), tree(s([8, 3, 0]), .6, 1); },
};
function plot(k, s, ink = PAVED) { k.box(s, [-24, 24], [-24, 24], [-4, 1], PAVED, ink); }
function greens(tree, s, seed) { for (const [u, v] of [[-20, 20], [20, -20], [-20, -20], [20, 20]]) { const w = dice(`${seed} ${u} ${v}`); tree(s([u, v, 1]), .7 + w * .5, w < .45 ? 2 : w < .7 ? 4 : 1); } }
function stall(k, s, ink, a, goods) { legs(k, s, a, a * .8, 15, WOOD, 1.3, 0), k.box(s, [-a, a], [0, a * .8], [0, 6], WOOD, PALEWOOD); for (let i = 0; i < 4; i++) k.box(s, [-a + .6 + i * a * .5, -a + a * .5 + i * a * .5 - .4], [.6, a * .7], [6, 7.6], goods ?? [[226, 120, 50, PLAIN], [120, 168, 70, PLAIN], [214, 70, 60, PLAIN], [236, 200, 90, PLAIN]][i]); k.sheet(s, [[-a - 2, -a, 18], [a + 2, -a, 18], [a + 2, a + 2, 13.6], [-a - 2, a + 2, 13.6]], .6, [...ink.slice(0, 3), STRIPES]); }
export function lantern(k, s, h = 17) { k.bar(s, [0, 0, -2], [0, 0, h + 3.4], 1, WOOD), k.bar(s, [0, 0, h + 3], [0, 3.6, h + 3], .8, WOOD), k.bar(s, [0, 3, h + 3], [0, 3, h + 1], .3, DARK), k.lathe(by(s, 0, 3, h - 1.4), [[.5, 0], [1, .7], [1, 1.9], [.5, 2.6]], 8, LIGHT), k.lathe(by(s, 0, 3, h - 1.4), [[.5, 2.5], [1.3, 2.4], [.2, 3.2]], 6, DARKWOOD); }

// What's only something round: [which, how large].
const ROUND = {palm0: [2, 1.45], palm1: [2, 1.3], palm2: [2, 1.35], palm3: [2, .9], palm4: [2, 1.4], mango: [0, 1.25], flame: [3, 1.35], banana: [2, 1.05], fan: [2, 1], fern: [1, 1.5], hibiscus: [4, 1.3], marigold: [4, 1.25]};
const NAME = /^isle-m-([a-z]+)(\d*)(?:-([a-z]+))?$/;
export const sort = name => { const [, what, n, look] = NAME.exec(name) ?? []; return ROUND[what + n] ? [what + n, 0, look] : SHAPES[what] ? [what, +n, look] : null; };
export const shaped = name => !!sort(name);

// ---------- all of it ----------

// What something round is drawn as: see `plant` in train.js.
const PLANTS = [{what: 0, reach: [.8, 1.5]}, {what: 1, reach: [.56, .56]}, {what: 3, reach: [1.8, 1.5]}, {what: .4, reach: [.8, 1.5]}, {what: 1.3, reach: [.56, .56]}];
// One of those with no trunk to speak of stands that much lower, so that only its leaves show.
const planted = (tools, mesh) => ([a, b, c], size, sort = 0) => sort === 5 ? tools.plant(mesh, size, PLANTS[0], a, b, c - size * .42) : tools.plant(mesh, size, PLANTS[sort], a, b, c);
const SINKS = /karst|volcano|light|sunken|ship|freighter|wreck|yacht|catamaran|outrigger|trawler|rowboat|raft|floating|stilts|fishfarm|liftnet|buoy|mangrove/;  // what stands in the sea or swims on it
export function stand(tools, {land, all, rail}) {
  const {detailed: {mesh, parts}, mesh: whole, high, pool, pools, shady, jetty} = tools, tree = planted(tools, mesh);
  const part = (x, y, r, make) => { const from = mesh.i.length; make(), mesh.i.length > from && parts.push({x, y, r, levels: [{off: 0, from, many: mesh.i.length - from}]}); };
  const put = (name, x, y, z) => {
    const [what, n, look] = sort(name) ?? [], seed = seeded(name, x, y);
    if (!what) return;
    if (ROUND[what]) { const [kind, size] = ROUND[what]; return tree([x, y, z / 16], size * (.85 + dice(seed) * .4), kind); }
    SHAPES[what](kit(mesh, dice(`${x} ${y} wakes`) * .6), here(x, y, z / 16, turnOf(what, seed)), n, look, seed, tree);
  };
  for (const c of all) {
    const draw = kinds[c.kind]?.map.town;
    if (!draw) continue;
    const ground = high(c.x, c.y), up = !land.awake || land.awake.has(c.key), looks = Array(c.k ?? 3).fill(up ? 'on' : 'off');
    part(c.x, c.y, c.ext + 5, () => draw({stand: (name, x, y, z) => { put(name, x, y, max(ground, z)); const home = /home/.test(name); shady.push([x, y, home ? 1 : .4, home ? 2.4 : .6]); }, ground}, c, {looks, awake: up ? looks.length : 0}));
    if (up) for (let n = 0; n < 5; n++) pool(pools, c.x + cos(n * .6) * c.ext * .44, c.y + sin(n * .6) * c.ext * .44, ground / 16 + .06, 2.2, .1 + n * .06);
  }
  for (const p of land.piers ?? []) jetty(whole, p, high(...p.from) / 16);
  const wild = scatter(land);
  let next = wild.next();
  while (!next.done) next = wild.next();
  for (const [u, v, name, z] of next.value) {
    const [x, y] = land.tile(u, v), sea = SINKS.test(name) && !name.includes('volcano') && land.field(land.pond, u, v) > -.3;
    part(x, y, /volcano/.test(name) ? 12 : /karst|light|ship|heads|serpent/.test(name) ? 6 : 3, () => put(name, x, y, sea ? 0 : z));
    if (/fire|torch/.test(name)) pool(pools, x, y, z / 16 + .08, 1.6, .2);
  }
}
