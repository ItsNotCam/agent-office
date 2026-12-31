// What stands in the wasteland as those on a wagon see it: for every sprite of the map a shape of a few flat faces. A place is laid out by the very function that draws it on the map, in
// places.js, so it's the same from both. SHAPES has one entry for each sort of sprite, by what its name begins with, and whatever has none stays a flat picture, such as people and dead trees.
import {rng} from '../../ground.js';
import {dice} from '../../dice.js';
import {GATE, HALF, kinds} from './places.js';

const {PI, abs, atan2, cos, floor, hypot, max, min, sin} = Math;
const TEAL = [51, 163, 154], RED = [202, 70, 50], MUST = [228, 162, 38], CREAM = [245, 233, 198], BLUE = [66, 104, 168], BRASS = [195, 160, 44], BOMB = [109, 130, 114], BRICK = [138, 83, 68], PARK = [67, 128, 85], LAWN = [84, 102, 56], MOWN = [100, 120, 66], SAND = [163, 147, 108], RUST = [168, 92, 56], STEEL = [122, 136, 146], CON = [178, 172, 156], WOOD = [122, 92, 66], PLANK = [150, 116, 82], DARK = [44, 40, 50], ROCK = [150, 150, 142], GREY = [116, 118, 120], ROAD = [108, 113, 116], CROP = [84, 118, 58];
const LIGHT = [255, 226, 150, 1], GLOW = [193, 243, 96, 1], FIRE = [255, 178, 72, 1], PAINTS = [TEAL, MUST, STEEL, RED, BLUE];

// ---------- faces ----------

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); }, middle = all => [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length), SUN = unit([-.55, .62, .5]);
// Turns places given in sixteenths of a tile from x, y, z, and turned `way`, into tiles.
export const here = (x, y, z, way = 0) => { const c = cos(way) / 16, s = sin(way) / 16; return ([u, v, h]) => [x + u * c - v * s, y + u * s + v * c, z + h / 16]; };
// Builds into `mesh`. A face is four corners in one colour, lit by which way it's turned, away from `from`. A colour with a 1 behind it gives light, from when `wake` says.
export function kit(mesh, wake = 0) {
  const face = (four, ink, from) => {
    let n = cross(sub(four[1], four[0]), sub(four[3], four[0]));
    if (dot(n, n) < 1e-12) n = cross(sub(four[2], four[1]), sub(four[3], four[1]));
    const l = dot(n, SUN) / (hypot(...n) || 1) * (from && dot(n, sub(middle(four), from)) < 0 ? -1 : 1), light = ink[3] ? 1 : l > .62 ? 1.08 : l > .25 ? .94 : l > -.1 ? .74 : .52;
    mesh.quad(0, four, {data: [min(1, ink[0] / 255 * light), min(1, ink[1] / 255 * light), min(1, ink[2] / 255 * light), ink[3] ?? 0], wake});
  };
  const box = (spot, [u, U], [v, V], [h, H], ink, top = ink) => {
    const at = (a, b, c) => spot([a, b, c]), from = at((u + U) / 2, (v + V) / 2, (h + H) / 2);
    for (const [p, q] of [[[u, v], [U, v]], [[U, v], [U, V]], [[U, V], [u, V]], [[u, V], [u, v]]]) face([at(...p, h), at(...q, h), at(...q, H), at(...p, H)], ink, from);
    face([at(u, v, H), at(U, v, H), at(U, V, H), at(u, V, H)], top, from);
    if (h > 3) face([at(u, v, h), at(U, v, h), at(U, V, h), at(u, V, h)], ink, from);
  };
  // As if from a lathe: `rings` are [how far out, how high] from the bottom up, and `ink` a colour or (ring, side) => one.
  const lathe = (spot, rings, sides, ink, turn = .5) => {
    const at = ([r, h], k) => { const a = (k + turn) / sides * 2 * PI; return spot([cos(a) * r, sin(a) * r, h]); };
    for (let n = 1; n < rings.length; n++) for (let k = 0; k < sides; k++) {
      const [p, q] = [rings[n - 1], rings[n]];
      face([at(p, k), at(p, k + 1), at(q, k + 1), at(q, k)], typeof ink === 'function' ? ink(n - 1, k) : ink, spot([0, 0, p[1] === q[1] ? p[1] - 1 : (p[1] + q[1]) / 2]));
    }
  };
  // A bar from p to q, `w` thick.
  const bar = (spot, a, b, w, ink) => {
    const [p, q] = [spot(a), spot(b)], d = sub(q, p), s = unit(abs(d[0]) + abs(d[1]) < 1e-4 ? [1, 0, 0] : cross(d, [0, 0, 1])), t = unit(cross(s, d)), four = o => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => o.map((v, k) => v + (s[k] * m + t[k] * n) * w / 32)), [e, f] = [four(p), four(q)], from = middle([p, q]);
    for (let k = 0; k < 4; k++) face([e[k], f[k], f[(k + 1) % 4], e[(k + 1) % 4]], ink, from);
  };
  return {face, box, lathe, bar};
}

// ---------- mountains ----------

// A heap of rock in a few large faces. `flat` is a cliff cut straight down on the side towards +v, for a door.
function heap({face}, spot, wide, deep, high, seed, ink, flat = null) {
  const r = rng(seed), sides = 9, rings = [[1.04, -.03], [.9, .2], [.62, .52], [.3, .84], [0, 1]], back = flat === null ? 0 : -deep * .7;
  const all = rings.map(([out, up], n) => Array.from({length: sides}, (_, k) => {
    const a = (k + (n % 2) * .5) / sides * 2 * PI, l = out * (.84 + r() * .3), h = high * (up + (n && n < 4 ? (r() - .5) * .12 : 0));
    return [cos(a) * wide * l, flat === null ? sin(a) * deep * l : min(flat, back + sin(a) * deep * l * 1.2), h];
  }));
  for (let n = 1; n < rings.length; n++) for (let k = 0; k < sides; k++) {
    const p = all[n - 1][k], q = all[n - 1][(k + 1) % sides], [s, t] = n % 2 ? [all[n][k], all[n][(k + sides - 1) % sides]] : [all[n][(k + 1) % sides], all[n][k]], mid = spot([0, back, high * .2]);
    face([p, q, s, s].map(spot), ink, mid), face([p, s, t, t].map(spot), ink, mid);
  }
}
const PEAKS = [[150, 120, 150], [130, 110, 112], [190, 140, 196], [110, 90, 80], [170, 120, 170]], ROCKS = [[176, 150], [176, 170], [220, 200], [220, 230], [264, 280], [308, 340]];  // and those with a vault, as wide as in places.js

// ---------- one entry for each sort of sprite ----------

// Each gets the kit, the place, what's behind its name, its look, and how it's drawn: `at(way)` gives a place turned by `way`.
const window_ = look => look === 'off' ? DARK : LIGHT;
function house(k, spot, paint, tall, look, seed, wide = 26, deep = 24, lean = 0) {
  const r = rng(seed), on = ([u, v, h]) => spot([u + h * lean, v, h]);
  let z = 0, u = 0, v = 0;
  for (let n = 0; n < tall; n++) {
    const a = (wide - n * 2) / 2, b = (deep - n * 2) / 2;
    k.box(on, [u - a, u + a], [v - b, v + b], [z, z + 17], paint);
    for (const e of [-1, 1]) {
      k.box(on, [u - a * .62, u + a * .1], e > 0 ? [v + b, v + b + .4] : [v - b - .4, v - b], [z + 6, z + 12], window_(look)), k.box(on, e > 0 ? [u + a, u + a + .4] : [u - a - .4, u - a], [v - b * .5, v + b * .5], [z + 6, z + 12], window_(look));
      if (!n) k.box(on, [u + a * .32, u + a * .82], e > 0 ? [v + b, v + b + .5] : [v - b - .5, v - b], [0, 12], WOOD);
    }
    k.box(on, [u - a - 2, u + a + 2], [v - b - 2, v + b + 2], [z + 17, z + 19], n === tall - 1 ? STEEL : RUST), z += 19, u += (r() - .5) * 5, v += (r() - .5) * 5;
  }
  k.bar(on, [u - 6, v - 5, z], [u - 6, v - 5, z + 12], .8, DARK), k.box(on, [u - 7.4, u - 4.6], [v - 6.4, v - 3.6], [z + 12, z + 15], look === 'red' ? [255, 84, 66, 1] : look === 'off' ? DARK : GLOW);
}
const legs = (k, spot, low, high, tall, ink, w = 1.6) => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar(spot, [a * low, b * low, -2], [a * high, b * high, tall], w, ink); };
const along = n => +n * PI / 16 + PI / 4 + PI / 2;  // which way a piece of a wall lies, by its number
export const SHAPES = {
  rock(k, at, rest, seed) {
    const [wide, high] = ROCKS[+rest], s = at(), door = -wide / 2 + 81;
    heap(k, ([u, v, h]) => s([u + wide * .12, v, h]), wide * .46, wide * .3, high, `${seed} rock`, ROCK, -1), heap(k, ([u, v, h]) => s([u + wide * .4, v - wide * .3, h]), wide * .34, wide * .28, high * .6, `${seed} more`, GREY);
    // The cliff that the door is in, which leans back into the mountain.
    const top = 86, low = [[-92, 0], [90, 0], [104, -70], [-76, -70]].map(([u, v]) => s([u + door, v, -4])), up = [[-66, -1, top], [70, -1, top + 8], [76, -58, top * .5], [-50, -58, top * .5]].map(([u, v, h]) => s([u + door, v, h])), mid = s([door, -30, 30]);
    for (let n = 0; n < 4; n++) k.face([low[n], low[(n + 1) % 4], up[(n + 1) % 4], up[n]], ROCK, mid);
    k.face(up, ROCK, mid);
  },
  // A great cog in a round collar of concrete, with a low wing on either side and a paved yard before it. Whoever's at work has it rolled aside, and light falls out.
  cog(k, at, rest) {
    const s = at(), look = rest.split('-')[1], R = 33, M = 31, N = 12, open = look === 'on' || look === 'red', spot = (a, r, v, u = 0) => s([u + cos(a) * r, v, M + sin(a) * r]), heart = spot(0, 0, -6);
    const lamp = {on: LIGHT, red: FIRE, calm: GLOW, off: DARK}[look];
    for (const e of [-1, 1]) {
      k.box(s, e > 0 ? [24, 71] : [-71, -24], [0, 6], [-3, 45], CON);
      for (const h of [12, 22, 32]) k.box(s, e > 0 ? [38, 64] : [-64, -38], [6, 6.6], [h, h + 5], lamp);
      k.bar(s, [e * 60, 44, -1], [e * 60, 44, 44], 2, RUST), k.lathe(([u, v, h]) => s([u + e * 60, v + 44, h]), [[2, 41], [8, 43], [2, 47]], 8, n => n || !open ? RUST : LIGHT);
    }
    const disc = (u, r, v, ink) => { for (let n = 0; n < N; n++) { const [a, b] = [n, n + 1].map(e => e * PI / N * 2); k.face([spot(a, 0, v, u), spot(a, r, v, u), spot(b, r, v, u), spot(b, 0, v, u)], ink, heart); } };
    const wheel = (u, v) => {  // the cog itself: teeth all round, a rim, and a pale middle
      for (let n = 0; n < N; n++) { const a = n * PI / N * 2, [p, q] = [a - .15, a + .15]; k.face([spot(p, 20, v, u), spot(p + .04, 25.5, v, u), spot(q - .04, 25.5, v, u), spot(q, 20, v, u)], BRASS, heart), k.face([spot(p, 25.5, v, u), spot(q, 25.5, v, u), spot(q, 25.5, v - 5, u), spot(p, 25.5, v - 5, u)], BRASS, spot(0, 0, v, u)); }
      disc(u, 21.5, v + .1, BRASS), disc(u, 15, v + .5, [80, 94, 108]), disc(u, 8, v + .9, look === 'off' ? CON : MUST);
    };
    for (let n = 0; n < 2 * N; n++) {
      const [a, b] = [n, n + 1].map(e => e * PI / N);
      k.face([spot(a, 23, 10), spot(a, R, 10), spot(b, R, 10), spot(b, 23, 10)], CON, heart), k.face([spot(a, R, 10), spot(b, R, 10), spot(b, R, -2), spot(a, R, -2)], CON, heart);
    }
    if (open) disc(0, 23, .5, look === 'on' ? [255, 238, 190, 1] : [248, 176, 72, 1]), wheel(-15, 3); else disc(0, 23, .5, DARK), wheel(0, 6);
    k.box(s, [-71, 71], [6, 56], [-6, 1.4], ROAD);
    for (const e of [-1, 1]) for (const h of [5, 10]) k.box(s, e > 0 ? [26, 71] : [-71, -26], [54, 55.4], [h, h + 1.4], RUST), k.box(s, e > 0 ? [70, 71.4] : [-71.4, -70], [6, 55], [h, h + 1.4], RUST);
  },
  house: (k, at, rest, seed) => house(k, at(), PAINTS[+rest[0]], +rest[1], rest.slice(3), seed),
  hut: (k, at, rest, seed) => house(k, at(), [RUST, TEAL, RED, WOOD, MUST][+rest[0]], [2, 3, 1, 2, 3][+rest[0]], rest.slice(2), seed, 24, 21, [.12, -.13, .07, -.08, .13][+rest[0]]),
  bowl() {},  // it's down in the ground, which from a wagon is behind the wall
  pool() {},  // and so is this
  // The bomb that never went off, on its nose: a fat body with a band, and a boxed tail.
  relic(k, at) {
    const s = at(-PI / 4), t = .63, tip = ([u, v, h]) => s([u * cos(t) + h * sin(t), v, h * cos(t) - u * sin(t)]);
    k.lathe(tip, [[9, -8], [17, 14], [17, 19], [17.3, 24], [17, 44], [8, 66], [7, 80]], 12, n => n === 2 ? MUST : BOMB);
    for (const [u, U, v, V] of [[-16, 16, -.8, .8], [-.8, .8, -16, 16]]) k.box(tip, [u, U], [v, V], [56, 82], BOMB);
    for (const e of [-1, 1]) k.box(tip, e > 0 ? [15, 17] : [-17, -15], [-17, 17], [70, 86], RED), k.box(tip, [-17, 17], e > 0 ? [15, 17] : [-17, -15], [70, 86], RED);
  },
  scrap(k, at, rest) {
    const [tall, n] = rest.split('-').map(Number), s = at(along(n)), high = [36, 21][tall], inks = [RUST, STEEL, RUST, CON, CREAM];
    k.box(s, [-11.6, 0], [-1.5, 1.5], [-4, high + n * 5 % 7], inks[(n * 3 + tall) % 5]), k.box(s, [0, 11.6], [-1, 2], [-4, high - 4 + n * 3 % 8], [RUST, STEEL, CON][n % 3]);
  },
  fence(k, at, rest) { const s = at(along(rest)); k.box(s, [-8.8, -7.2], [-.8, .8], [-3, 11], WOOD); for (const z of [5, 9]) k.box(s, [-8, 8], [-.5, .5], [z - .7, z + .7], RUST); },
  gate(k, at) { const s = at(GATE + PI / 2); for (const u of [-23, 23]) k.box(s, [u - 4, u + 4], [-4, 4], [-3, 42], CON), k.box(s, [u - 2, u + 2], [-2, 2], [46, 50], LIGHT); for (let n = 0; n < 6; n++) k.box(s, [-30 + n * 10, -20 + n * 10], [-3, 3], [40, 46], n % 2 ? DARK : MUST); },
  // The ball field: its lawn in stripes with a square of sand, seats in steps, the green wall, floodlights, and low arches in front.
  ball(k, at, rest) {
    const s = at(), h = HALF[+rest];
    for (let n = 0, all = 8; n < all; n++) k.box(s, [-h + 2 * h * n / all, -h + 2 * h * (n + 1) / all], [-h, h], [-3, 1], n % 2 ? LAWN : MOWN);
    for (const [u, U, v, V] of [[18, 112, 18, 30], [18, 112, 100, 112], [18, 30, 30, 100], [100, 112, 30, 100]]) k.box(s, [u - h, U - h], [h - V, h - v], [1, 1.5], SAND);
  },
  seats(k, at, rest) {
    const [n] = rest.split('-').map(Number), s = at(), half = HALF[n] / (n + 3);
    for (let i = 0; i < 6; i++) k.box(s, [-7 * i - 7, -7 * i], [-half, half], [-3, 8 + i * 6], i % 2 ? RED : CREAM);
    for (let v = -half + 4; v < half - 12; v += 18) k.box(s, [-48.6, -48], [v, v + 11], [4, 19], DARK), k.box(s, [-48.6, -48], [v, v + 11], [44, 55], DARK);
    k.box(s, [-48.4, -42], [-half, half], [-3, 25], BRICK), k.box(s, [-48, -42], [-half, half], [25, 62], CON), k.box(s, [-48, -24], [-half + 1, half - 1], [62, 65], TEAL, STEEL), k.bar(s, [-27, 0, 30], [-27, 0, 62], 2, STEEL);
  },
  green(k, at, rest) { const [n] = rest.split('-').map(Number), s = at(), half = HALF[n] / (n + 3); k.box(s, [-half, half], [-5, 0], [-3, 49], PARK), k.box(s, [-half, half], [-5.4, .4], [49, 52], MUST), k.bar(s, [0, -2, 52], [0, -2, 65], 1.6, STEEL), k.box(s, [-half, half], [-2.4, -1.6], [64, 65], STEEL); },
  flood(k, at, rest) { const s = at(rest === 'l' ? 0 : -PI / 2); for (const e of [-1, 1]) k.bar(s, [e * 5, 0, -2], [e * 2, 0, 118], 2.4, STEEL); k.box(s, [-15, 15], [1, 4], [118, 136], STEEL); for (const u of [-10, 0, 10]) for (const z of [121, 129]) k.box(s, [u - 3, u + 3], [4, 4.6], [z, z + 5], LIGHT); },
  arches(k, at, rest) {
    const s = at(), h = HALF[+rest], gate = h * .24 + 17;
    for (const [u, U] of [[-h - 48, gate - 17], [gate + 17, h]]) {
      k.box(s, [u, U], [h, h + 9], [-3, 25], BRICK), k.box(s, [u, U], [h - .4, h + 9.4], [25, 28], TEAL);
      for (let q = u + 5; q < U - 12; q += 18) k.box(s, [q, q + 11], [h + 9, h + 9.5], [4, 19], DARK);
    }
    k.box(s, [h, h + 6], [-h - 5, h + 9], [-3, 10], PARK), k.box(s, [h - .4, h + 6.4], [-h - 5, h + 9], [10, 13], MUST);
    for (const e of [-16, 16]) k.box(s, [gate + e - 3, gate + e + 3], [h, h + 11], [-3, 44], CON), k.box(s, [gate + e - 2.4, gate + e + 2.4], [h + 4, h + 9], [47, 52], LIGHT);
    k.box(s, [gate - 22, gate + 22], [h + 1, h + 11], [38, 47], TEAL);
    for (let n = 0; n < 7; n++) k.box(s, [gate - 19 + n * 6, gate - 16 + n * 6], [h + 11, h + 11.4], [40.5, 44.5], LIGHT);
  },
  boiler(k, at) { const s = at(); k.lathe(s, [[17, -2], [17, 7], [13, 7], [13, 16], [13, 22], [13, 34], [2, 41]], 12, (n, m) => n < 2 ? CON : n === 3 && m % 3 === 0 ? LIGHT : n === 5 ? STEEL : n === 3 ? MUST : STEEL), k.lathe(([u, v, h]) => s([u - 4, v - 4, h]), [[4.5, 34], [4, 70], [4, 76], [.2, 76.2]], 8, n => n ? CREAM : RUST); },
  stall(k, at, rest) {
    const s = at(rest % 2 ? PI / 2 : 0), ink = [TEAL, MUST, RED][+rest];
    k.box(s, [-9, 9], [-4, 4], [-1, 6], WOOD);
    for (const u of [-9, 9]) for (const v of [-5, 6]) k.bar(s, [u, v, 0], [u, v, 15], 1, WOOD);
    for (let n = 0; n < 6; n++) { const u = -11 + n * 3.7; k.face([s([u, -7, 19]), s([u + 3.7, -7, 19]), s([u + 3.7, 9, 14]), s([u, 9, 14])], n % 2 ? CREAM : ink, s([u, 0, 0])); }
  },
  tower(k, at) { const s = at(); legs(k, s, 9, 6, 40, WOOD), k.box(s, [-10, 10], [-10, 10], [40, 42], WOOD), k.box(s, [-8, 8], [-8, 8], [42, 48], RUST), legs(k, ([u, v, h]) => s([u, v, h]), 7, 7, 58, WOOD, .8), k.lathe(s, [[14, 57], [.5, 68]], 4, STEEL, .5), k.box(s, [-2, 2], [-2, 2], [51, 55], LIGHT); },
  tank(k, at) { const s = at(); legs(k, s, 13, 9, 46, STEEL, 2), k.lathe(s, [[2, -2], [2, 46]], 6, RUST), k.lathe(s, [[1, 46], [15, 46], [15, 55], [15, 62], [15, 68], [16, 68], [2, 78]], 12, n => n === 2 ? CREAM : n > 3 || !n ? STEEL : RED); },
  crops(k, at) { const s = at(); k.box(s, [-22, 22], [-15, 15], [-2, 1.4], WOOD, [96, 72, 54]); for (let u = -18; u <= 18; u += 7.2) for (let v = -11; v <= 11; v += 7.4) k.lathe(([a, b, h]) => s([a + u, b + v, h]), [[2.8, 1], [3, 3], [.4, 6]], 5, (u + v) % 3 > 1 ? [146, 152, 70] : CROP); },
  pump(k, at) { const s = at(); legs(k, s, 7, 2, 50, WOOD, 1.8), k.box(s, [8, 24], [2, 10], [-1, 4], STEEL), k.box(s, [-.6, .6], [-14, 0], [50, 54], RED); for (let n = 0; n < 8; n++) { const a = n * PI / 4, on = (b, r) => s([cos(b) * r, 4, 52 + sin(b) * r]); k.face([on(a, 2), on(a - .22, 14), on(a + .22, 14), on(a, 2)], n % 2 ? CREAM : STEEL, s([0, 0, 52])); } },
  // The red filling station: a low building, a roof that sweeps up over the pumps, and the rocket on its far end.
  redstation(k, at) {
    const s = at(), w = (u, v, h) => s([u, v, h + u * .2]), from = s([20, 0, 24]);
    k.box(s, [-62, -8], [-18, 16], [-3, 20], CREAM), k.box(s, [-62.4, -7.6], [-18.4, 16.4], [15, 17.4], RED), k.box(s, [-65, -5], [-21, 19], [20, 24], RED);
    for (let u = -58; u < -12; u += 12) for (const v of [-18.6, 16]) k.box(s, [u, u + 9], [v, v + .6], [4, 13], LIGHT);
    for (const h of [19.8, 24.4]) k.face([w(-22, -15, h), w(66, -15, h), w(66, 15, h), w(-22, 15, h)], RED, from);
    for (const [p, q] of [[[-22, -15], [66, -15]], [[66, -15], [66, 15]], [[66, 15], [-22, 15]]]) k.face([w(...p, 19.8), w(...q, 19.8), w(...q, 24.4), w(...p, 24.4)], CREAM, from);
    for (const v of [-13, 13]) k.bar(s, [62, v * 1.5, -2], [46, v * .5, 31], 3.4, STEEL), k.bar(s, [34, v * 1.5, -2], [46, v * .5, 31], 3.4, STEEL);
    for (const u of [4, 16]) k.box(s, [u - 3, u + 3], [20, 25], [-1, 12], RED), k.box(s, [u - 4, u + 4], [21, 24], [12, 19], LIGHT);
    for (let u = -60; u < -26; u += 8) k.box(s, [u - 1.6, u + 1.6], [14, 17], [25, 29], LIGHT);
    const up = ([u, v, h]) => s([u + 46, v, h + 31]);
    k.lathe(up, [[4, 6], [5, 13], [7, 26], [9, 39], [8.6, 57], [7.8, 60], [7, 68], [2, 79], [.2, 91]], 10, n => n === 4 || n > 6 ? CREAM : RED);
    for (let n = 0; n < 4; n++) { const a = n * PI / 2 + PI / 4, on = (r, h) => up([cos(a) * r, sin(a) * r, h]); k.face([on(4, 36), on(17, 2), on(20, 2), on(5, 14)], RED); }
  },
  motorway(k, at) {
    const s = at(), T = 70;
    for (const [p, q] of [[-130, -16], [26, 130]]) {
      k.box(s, [p, q], [-20, 20], [T, T + 9], CON, ROAD);
      for (const v of [-19, 19]) k.box(s, [p + 6, q - 8], [v - 1, v + 1], [T + 9, T + 14], CON);
      for (const u of [p + 22, q - 22]) k.lathe(([a, b, h]) => s([a + u, b, h]), [[6.4, -3], [6.4, T - 10], [14, T]], 8, CON);
    }
    k.box(([u, v, h]) => s([u, v, h + u * .3 + 5]), [-18, 16], [-18, 16], [0, 8], CON, ROAD);
  },
  airliner(k, at) {
    const s = at(), ring = (u, r, h) => Array.from({length: 10}, (_, n) => { const a = (n + .5) * PI / 5; return [u, cos(a) * r, h + sin(a) * r]; }), body = [[-96, 8, 24], [-40, 17, 19], [70, 17, 19], [92, 12, 17.5], [104, 4, 15]].map(q => ring(...q));
    for (let n = 1; n < body.length; n++) for (let m = 0; m < 10; m++) k.face([body[n - 1][m], body[n - 1][(m + 1) % 10], body[n][(m + 1) % 10], body[n][m]].map(s), n === 3 && (m === 1 || m === 2) ? DARK : m === 4 || m === 9 ? TEAL : CREAM, s([0, 0, 19]));
    for (const v of [-16.6, 16]) for (let u = -38; u < 68; u += 9) k.box(s, [u, u + 4], [v, v + .6], [22, 26], DARK);
    for (const v of [-1.6, 1.6]) k.face([s([-94, v, 26]), s([-60, v, 34]), s([-88, v, 74]), s([-104, v, 74])], TEAL, s([-85, 0, 40]));
    for (const h of [11, 14]) k.face([s([26, 12, h]), s([-22, 12, h]), s([-46, 84, h - 3]), s([-22, 84, h - 3])], CREAM, s([0, 40, 12.5]));
    k.box(s, [-6, 22], [46, 58], [2, 13], STEEL);
  },
  washing(k, at) { const s = at(-PI / 4); for (const u of [-21, 21]) k.bar(s, [u, 0, -2], [u, 0, 20], 1.4, WOOD); k.bar(s, [-21, 0, 20], [21, 0, 20], .5, CREAM), [BLUE, RED, CREAM, RED, TEAL].forEach((ink, n) => k.box(s, [-17 + n * 7, -12 + n * 7], [-.3, .3], [12 - n % 2 * 2, 20], ink)); },
  drum(k, at) { const s = at(); k.lathe(s, [[4, -1], [4, 9]], 8, RUST), k.lathe(s, [[3.4, 9], [2.6, 13], [.2, 19]], 5, FIRE); },
  barrel(k, at, rest) { const s = at(); k.lathe(s, [[3.4, -1], [3.4, 8.5], [.2, 8.6]], 8, n => n && rest === '1' ? GLOW : RUST); },
  pylon(k, at, rest, seed) {
    const s = at(floor(dice(seed) * 4) * PI / 2), up = (a, b, t) => [a * 9 * (1 - t * .88) + 5.8 * t, b * 9 * (1 - t * .88), 96 * t], feet = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    feet.forEach(([a, b], n) => { const [c, d] = feet[(n + 1) % 4]; k.bar(s, up(a, b, -.03), up(a, b, 1), 1.8, STEEL); for (const t of [0, .25, .5]) k.bar(s, up(a, b, t), up(c, d, t + .25), 1, STEEL); });
    for (const [t, half] of [[.78, 20], [.94, 14]]) { k.bar(s, [5.8 * t, -half, 96 * t], [5.8 * t, half, 96 * t], 1.8, STEEL); for (const v of [-half, half]) k.bar(s, [5.8 * t, v, 96 * t], [5.8 * t, v, 96 * t - 6], 1.6, CREAM); }
  },
  wreck(k, at, rest, seed) {
    const s = at(dice(seed) * 6.3), ink = [TEAL, RED, CREAM][+rest], over = ([u, v, h]) => s([u * (1 - (h - 6) * .05), v * (1 - (h - 6) * .04), h]);
    k.box(s, [-13, 13], [-6, 6], [1, 7], ink, ink), k.box(over, [-8, 7], [-5.6, 5.6], [7, 11.4], DARK, ink), k.box(s, [13, 14], [-5.5, 5.5], [2, 4.4], STEEL);
    for (const v of [-5.6, 4.6]) k.face([s([-14, v, 7]), s([-6, v, 7]), s([-13, v, 11]), s([-15, v, 11])], ink), k.box(s, [-10.8, -5.2], [v > 0 ? 5 : -6.6, v > 0 ? 6.6 : -5], [-1, 4], DARK), k.box(s, [5.2, 10.8], [v > 0 ? 5 : -6.6, v > 0 ? 6.6 : -5], [-1, 4], DARK);
  },
  peak(k, at, rest, seed) { const [a, b, h] = PEAKS[+rest], s = at(); heap(k, s, a / 2, b / 2, h, `${seed} a`, GREY), heap(k, ([u, v, z]) => s([u + a * .4, v + 20, z]), a * .3, b * .34, h * .55, `${seed} b`, GREY); if (rest % 2) heap(k, ([u, v, z]) => s([u - a * .42, v - 10, z]), a * .3, b * .3, h * .5, `${seed} c`, GREY); },
  // A crater: a rim of earth with a pool in it that glows.
  pit(k, at, rest) { const r = [16, 26, 40][+rest], s = at(), EARTH = [128, 112, 84]; k.lathe(s, [[r * 1.4, -1], [r * 1.05, r * .16], [r * .74, 1.2]], 14, n => n ? [104, 90, 68] : EARTH), k.lathe(s, [[r * .75, 1.3], [r * .4, 1.4], [.1, 1.5]], 14, n => n ? [226, 255, 150, 1] : GLOW); },
};
const NAME = /^ws-([a-z]+)-?(.*)$/, sort = name => { const [, what, rest] = NAME.exec(name.replace(/^ws-([a-z]+)(\d)/, 'ws-$1-$2')) ?? []; return SHAPES[what] ? [what, rest] : null; };
export const shaped = name => !!sort(name);

// ---------- all of it ----------

// Puts everything up, each thing or place with how far off it still has to be drawn.
export function stand(tools, {land, all}) {
  const {detailed: {mesh, parts}, high, pool, pools, shady, sprite} = tools;
  const part = (x, y, r, make) => { const from = mesh.i.length; make(), parts.push({x, y, r, levels: [{off: 0, from, many: mesh.i.length - from}]}); };
  const put = (name, x, y, z) => {
    const [what, rest] = sort(name) ?? [];
    if (!what) return sprite(mesh, name, x, y, z);
    SHAPES[what](kit(mesh, dice(`${x} ${y} wakes`) * .6), way => here(x, y, z / 16, way), rest, `${name} ${x} ${y}`);
  };
  for (const c of all) {
    const draw = kinds[c.kind]?.map.town;
    if (!draw) continue;
    const ground = high(c.x, c.y), up = !land.awake || land.awake.has(c.key), looks = Array(c.k ?? 3).fill(up ? 'on' : 'off');
    part(c.x, c.y, c.ext + 6, () => draw({stand: (name, x, y, z) => put(name, x, y, max(ground, z)), ground}, c, {looks, awake: up ? looks.length : 0}));
    shady.push([c.x, c.y, .1, 0]);
    if (up) for (let n = 0; n < 5; n++) pool(pools, c.x + cos(n * 1.257 + GATE) * c.ext * .6, c.y + sin(n * 1.257 + GATE) * c.ext * .6, ground / 16 + .06, 2.6, .1 + n * .06);
    // A few who live there, by the way in.
    const r = rng(`${c.key} at the gate`);
    for (let n = 0; n < 4; n++) { const a = GATE + (r() - .5) * .9, d = c.ext + .6 + r() * 1.4, [x, y] = [c.x + cos(a) * d, c.y + sin(a) * d]; sprite(mesh, `ws-folk-${floor(r() * 4)}-${n % 2}`, x, y, high(x, y)); }
  }
  for (const p of [...land.wild ?? [], ...land.pits ?? []]) if (shaped(p.name)) part(p.x, p.y, p.name.startsWith('ws-peak') ? 9 : 5, () => put(p.name, p.x, p.y, high(p.x, p.y)));
}
