// What stands in the wasteland as those on a wagon see it: for every sprite of the map a shape of a few flat faces. A place is laid out by the very function that draws it on the map, in
// places.js, so it's the same from both. SHAPES has one entry for each sort of sprite, by what its name begins with, and whatever has none stays a flat picture, such as people and dead trees.
import {rng} from '../../ground.js';
import {dice} from '../../dice.js';
import {GATE, kinds} from './places.js';

const {PI, abs, atan2, cos, floor, hypot, max, min, sin} = Math;
const TEAL = [51, 163, 154], RED = [202, 70, 50], MUST = [228, 162, 38], CREAM = [245, 233, 198], BLUE = [66, 104, 168], RUST = [168, 92, 56], STEEL = [122, 136, 146], CON = [178, 172, 156], WOOD = [122, 92, 66], PLANK = [150, 116, 82], DARK = [44, 40, 50], ROCK = [150, 150, 142], GREY = [116, 118, 120], ROAD = [108, 113, 116], CROP = [84, 118, 58];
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
const PEAKS = [[150, 120, 150], [130, 110, 112], [190, 140, 196], [110, 90, 80], [170, 120, 170]], MOUNTS = [[152, 170], [190, 210], [190, 240], [228, 290], [266, 350]], DOOR = 34;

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
  mount(k, at, rest, seed) {
    const [wide, high] = MOUNTS[+rest], s = at();
    heap(k, ([u, v, h]) => s([u + 16, v, h]), wide / 2, wide * .3, high, `${seed} rock`, ROCK, -1), heap(k, ([u, v, h]) => s([u + wide * .42, v - wide * .3, h]), wide * .32, wide * .26, high * .6, `${seed} more`, GREY);
    // The cliff that the door is in, which leans back into the mountain.
    const top = DOOR * 2 + 16, low = [[-74, 0], [42, 0], [58, -62], [-60, -62]].map(([u, v]) => s([u, v, -4])), up = [[-52, -1, top], [30, -1, top], [36, -52, top * .5], [-34, -52, top * .5]].map(s), mid = s([-6, -30, 30]);
    for (let n = 0; n < 4; n++) k.face([low[n], low[(n + 1) % 4], up[(n + 1) % 4], up[n]], ROCK, mid);
    k.face(up, ROCK, mid);
  },
  // A six-bladed shutter in a hexagon of concrete, a lamp in its middle, and a floor before it.
  shutter(k, at, rest) {
    const s = at(), R = DOOR, spot = (a, r, v) => s([cos(a) * r, v, R * .87 + 4 + sin(a) * r]), heart = spot(0, 0, -6);
    for (let n = 0; n < 6; n++) {
      const [a, b] = [n, n + 1].map(e => e * PI / 3), out = (r, v, q = 0) => [spot(a, r, v), spot(b, r, v), spot(b, r + q, v), spot(a, r + q, v)];
      k.face(out(R, 9, 7), CON, heart), k.face([spot(a, R + 7, 9), spot(b, R + 7, 9), spot(b, R + 7, -2), spot(a, R + 7, -2)], CON, heart), k.face([spot(a, R, 9), spot(b, R, 9), spot(b, R, 2), spot(a, R, 2)], STEEL);
      k.face([spot(a + .5, 8, 4), spot(a, R, 2), spot(b, R, 2), spot(b + .5, 8, 4)], n % 2 ? CREAM : RED, heart);
      k.face([spot(a, 0, 5), spot(a, 9, 5), spot(b, 9, 5), spot(b, 0, 5)], rest === 'off' ? STEEL : rest === 'red' ? [255, 84, 66, 1] : FIRE, heart);
    }
    k.box(s, [-40, 40], [8, 62], [-6, 1.4], CON);
    for (const u of [-36, 36]) for (const v of [22, 40, 58]) k.box(s, [u - 2, u + 2], [v - 2, v + 2], [1, 7], RED), k.box(s, [u - 2, u + 2], [v - 2, v + 2], [7, 9], LIGHT);
  },
  house: (k, at, rest, seed) => house(k, at(), PAINTS[+rest[0]], +rest[1], rest.slice(3), seed),
  hut: (k, at, rest, seed) => house(k, at(), [RUST, TEAL, RED, WOOD, MUST][+rest[0]], [2, 3, 1, 2, 3][+rest[0]], rest.slice(2), seed, 24, 21, [.12, -.13, .07, -.08, .13][+rest[0]]),
  bowl() {},  // it's down in the ground, which from a wagon is behind the wall
  satellite(k, at) {
    const s = at(-PI / 4), tip = ([u, v, h]) => s([u * .88 + h * .47, v, h * .88 - u * .47 + 6]);
    k.box(tip, [-14, 14], [-13, 13], [0, 40], MUST), k.box(tip, [-15, 15], [-14, 14], [38, 42], STEEL), k.lathe(tip, [[4, 42], [4, 50], [16, 60], [3, 54]], 10, n => n ? CREAM : STEEL);
    for (const [u, U] of [[-34, -20], [22, 80]]) { k.box(tip, [u, U], [-1.6, 1.6], [6, 38], BLUE); for (let q = u; q <= U; q += 11) k.box(tip, [q, q + 1.2], [-1.9, 1.9], [6, 38], CREAM); }
    k.bar(tip, [-20, 0, 22], [22, 0, 22], 3, STEEL);
  },
  scrap(k, at, rest) {
    const [tall, n] = rest.split('-').map(Number), s = at(along(n)), high = [36, 21][tall], inks = [RUST, STEEL, RUST, CON, CREAM];
    k.box(s, [-11.6, 0], [-1.5, 1.5], [-4, high + n * 5 % 7], inks[(n * 3 + tall) % 5]), k.box(s, [0, 11.6], [-1, 2], [-4, high - 4 + n * 3 % 8], [RUST, STEEL, CON][n % 3]);
  },
  fence(k, at, rest) { const s = at(along(rest)); k.box(s, [-8.8, -7.2], [-.8, .8], [-3, 11], WOOD); for (const z of [5, 9]) k.box(s, [-8, 8], [-.5, .5], [z - .7, z + .7], RUST); },
  gate(k, at) { const s = at(GATE + PI / 2); for (const u of [-23, 23]) k.box(s, [u - 4, u + 4], [-4, 4], [-3, 42], CON), k.box(s, [u - 2, u + 2], [-2, 2], [46, 50], LIGHT); for (let n = 0; n < 6; n++) k.box(s, [-30 + n * 10, -20 + n * 10], [-3, 3], [40, 46], n % 2 ? DARK : MUST); },
  arch(k, at) { const s = at(GATE + PI / 2); for (const u of [-24, 24]) k.box(s, [u - 3, u + 3], [-3, 3], [-3, 34], TEAL), k.box(s, [u - 2.4, u + 2.4], [-2.4, 2.4], [44, 49], LIGHT); k.box(s, [-30, 30], [-3, 3], [34, 44], RED); for (let n = 0; n < 8; n++) for (const v of [-3.4, 3]) k.box(s, [-26 + n * 7, -23 + n * 7], [v, v + .4], [37.5, 40.5], LIGHT); },
  wheel(k, at) {
    const s = at(.35), r = 62, mid = r + 18, on = (a, far, v = 0) => [cos(a) * far, v, mid + sin(a) * far], inks = [MUST, TEAL, CREAM, BLUE, RED];
    for (const v of [-5, 5]) {
      for (let n = 0; n < 20; n++) k.bar(s, on(n * PI / 10, r, v), on((n + 1) * PI / 10, r, v), 3, RED);
      for (let n = 0; n < 10; n++) k.bar(s, on(n * PI / 5, 3, v), on(n * PI / 5, r, v), 1.5, CREAM);
      for (const u of [-30, 30]) k.bar(s, [u, v * 2.6, -2], [0, v * 1.5, mid], 4, TEAL);
    }
    k.bar(s, [0, -9, mid], [0, 9, mid], 8, MUST);
    for (let n = 0; n < 10; n++) { const [u, , h] = on(n * PI / 5, r); k.box(s, [u - 6, u + 6], [-5, 5], [h - 13, h - 7], inks[n % 5]), k.box(s, [u - 6.6, u + 6.6], [-5.6, 5.6], [h - 2, h + 1], inks[n % 5]), k.box(s, [u - 1, u + 1], [-1, 1], [h - 7, h - 2], CREAM), k.box(s, [u - 1.4, u + 1.4], [5, 7], [h, h + 3], LIGHT); }
  },
  tent(k, at) { const s = at(); k.lathe(s, [[24, -2], [24, 14]], 16, (n, m) => m % 2 ? CREAM : RED), k.lathe(s, [[28, 14], [1, 32]], 16, (n, m) => m % 2 ? RED : CREAM), k.bar(s, [0, 0, 30], [0, 0, 44], 1, WOOD), k.box(s, [0, 9], [-.3, .3], [38, 43], MUST); },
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
  station(k, at) {
    const s = at(); k.box(s, [-40, -10], [-12, 12], [-2, 18], CREAM), k.box(s, [-41, -9], [-13, 13], [18, 20], TEAL);
    for (const v of [-12.4, 12]) k.box(s, [-37, -13], [v, v + .4], [4, 14], LIGHT);
    const w = (u, v, h) => s([u, v, h + (u + 6) * .24]), from = s([14, 2, 20]);
    for (const h of [21.6, 25]) k.face([w(-6, -16, h), w(34, -16, h), w(34, 20, h), w(-6, 20, h)], TEAL, from);
    for (const [p, q] of [[[-6, -16], [34, -16]], [[34, -16], [34, 20]], [[34, 20], [-6, 20]]]) k.face([w(...p, 21.6), w(...q, 21.6), w(...q, 25), w(...p, 25)], CREAM, from);
    for (const v of [-12, 16]) k.bar(s, [22, v, -1], [28, v, 29], 3, CREAM);
    for (const u of [6, 17]) k.box(s, [u - 3, u + 3], [20, 25], [-1, 11], RED), k.box(s, [u - 2, u + 2], [21, 24], [11, 16], LIGHT);
    k.bar(s, [-26, -4, 18], [-26, -4, 50], 3.4, CREAM), k.lathe(([u, v, h]) => s([u - 26, v - 4, h]), [[1, 50], [6, 53], [6, 59], [1, 62]], 8, RED);
    for (let r = 0; r < 3; r++) for (let n = 0; n < 12; n++) { const on = m => { const a = m * PI / 6, [p, q] = [cos(a) * 17, sin(a) * 6], t = r * PI / 3 + PI / 6; return [-26 + (p * cos(t) - q * sin(t)) * .7, -4 - (p * cos(t) - q * sin(t)) * .7, 56 + p * sin(t) + q * cos(t)]; }; k.bar(s, on(n), on(n + 1), 1.4, FIRE); }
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
