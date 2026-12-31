// What stands in the wasteland as those on a wagon see it: for every sprite of the map a shape of a few flat faces. A place is laid out by the very function that draws it on the map, in
// places.js, so it's the same from both. SHAPES has one entry for each sort of sprite, by what its name says it is, and whatever has none stays a flat picture, such as people and dead trees.
import {rng} from '../../ground.js';
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {GATE, kinds} from './places.js';

const {PI, abs, cos, floor, hypot, max, min, sin} = Math;
const ROCK = [150, 141, 122], PALE = [170, 161, 141], CON = [138, 131, 118], DIM = [104, 99, 91], EARTH = [100, 87, 63], DUST = [133, 117, 82], RUST = [134, 68, 42], OLD = [98, 50, 34], SCRAP = [112, 82, 58], WOOD = [88, 68, 48], PLANK = [116, 92, 66];
const CREAM = [178, 170, 150], TEAL = [72, 112, 108], BLUE = [66, 84, 108], RED = [142, 58, 44], MUST = [168, 130, 58], GREEN = [86, 96, 66], STEEL = [112, 110, 106], DARK = [34, 29, 30], COG = [67, 85, 102], SHEEN = [95, 117, 136], SLUDGE = [96, 140, 40];
const LIGHT = [255, 213, 113, 1], GLOW = [139, 187, 47, 1], FIRE = [255, 168, 72, 1], ALARM = [255, 84, 66, 1], SHEETS = [RUST, SCRAP, STEEL, OLD, RUST, CREAM, TEAL, WOOD, RED, BLUE];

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

// ---------- what much of it is made of ----------

const wide = name => WHERE[`ws-m-${name}`][2];
// `s`, moved by u, v and h.
const by = (s, a, b, c = 0) => ([u, v, h]) => s([u + a, v + b, h + c]);
// A boulder, or a heap: a few large faces, steep below and broken off flat on top.
function heap({face}, spot, wide, deep, high, seed, ink, sides = 6, steep = true) {
  const r = rng(seed), rings = steep ? [[1.02, -.08], [.96, .4], [.66, .82], [.3, 1], [0, 1.02]] : [[1.04, -.05], [.7, .36], [.34, .78], [0, 1]], turn = r();
  const all = rings.map(([out, up], n) => Array.from({length: sides}, (_, k) => { const a = (k + turn + (n % 2) * .3) / sides * 2 * PI, l = out * (.8 + r() * .4); return [cos(a) * wide * l, sin(a) * deep * l, high * (up + (n && n < rings.length - 1 ? (r() - .5) * .14 : 0))]; })), mid = spot([0, 0, high * .2]);
  for (let n = 1; n < rings.length; n++) for (let k = 0; k < sides; k++) { const m = (k + 1) % sides; face([all[n - 1][k], all[n - 1][m], all[n][m], all[n][k]].map(spot), typeof ink === 'function' ? ink(k, n) : ink, mid); }
}
// Many of them on an ellipse, the tallest in the middle. `room(u, v)` says where one may lie.
function boulders(k, s, n, wide, deep, high, seed, room = () => true) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(), d = Math.sqrt((i + .4) / n), u = cos(a) * d * wide, v = sin(a) * d * deep, tall = high * (1.08 - d * .85) * (.75 + r() * .4), across = high * (.26 + r() * .16) * (1.25 - d * .45);
    if (room(u, v, across)) heap(k, by(s, u, v), across, across * (.8 + r() * .3), tall, `${seed} ${i}`, i % 3 ? ROCK : PALE);
  }
}
const rubble = (k, s, wide, deep, seed, n = 9) => { const r = rng(`${seed} rubble`); heap(k, s, wide * 1.02, deep * 1.02, 6, `${seed} under`, DIM, 9, false); for (let i = 0; i < n; i++) { const a = r() * 6.3, d = .5 + r() * .5, t = 3 + r() * 6; heap(k, by(s, cos(a) * wide * d, sin(a) * deep * d), t, t * .8, t * 1.1, `${seed} ${i}`, i % 2 ? CON : DIM, 5); } };
const window_ = look => ({on: LIGHT, calm: [214, 164, 84, 1], red: ALARM})[look] ?? DARK;
const legs = (k, spot, low, high, tall, ink, w = 1.6) => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar(spot, [a * low, b * low, -2], [a * high, b * high, tall], w, ink); };
// What's left of a block of flats: its floors, with dark holes for windows, and torn off at the top. `gone` leaves its front open, so that the floors show.
function block(k, s, a, b, floors, seed, ink = CON, gone = false) {
  const r = rng(seed), F = 14;
  for (let n = 0; n < floors; n++) {
    const z = n * F, last = n === floors - 1, cut = last ? .3 + r() * .5 : 1;
    if (gone) { k.box(s, [-a, a], [-b, b], [z, z + 2], ink, DIM), k.box(s, [-a, a], [-b, -b + 3], [z + 2, z + F], ink), k.box(s, [-a, -a + 3], [-b, b], [z + 2, z + F * cut], ink), k.box(s, [a - 3, a], [-b, last ? 0 : b], [z + 2, z + F], ink); continue; }
    k.box(s, [-a, a * (last ? r() : 1)], [-b, b], [z, z + F * (last ? .7 : 1)], n % 2 ? ink : ink.map(v => v * .93), DIM);
    if (last) { k.box(s, [-a, -a + 4], [-b, -b + 7], [z, z + F + r() * 9], ink), k.box(s, [a - 5, a], [-b, -b + 3], [z, z + F * r()], ink); break; }
    for (const e of [-1, 1]) {
      for (let u = -a + 4; u < a - 5; u += 9) if (r() < .86) k.box(s, [u, u + 5], e > 0 ? [b, b + .4] : [-b - .4, -b], [z + 4, z + 11], DARK);
      for (let v = -b + 4; v < b - 5; v += 9) if (r() < .86) k.box(s, e > 0 ? [a, a + .4] : [-a - .4, -a], [v, v + 5], [z + 4, z + 11], DARK);
    }
  }
}
// A frame of beams.
function frame(k, s, a, floors, ink) {
  for (let n = 0; n < floors; n++) { const z = n * 16, q = [[-a, -a], [a, -a], [a, a], [-a, a]]; q.forEach(([u, v], i) => { const [x, y] = q[(i + 1) % 4]; if (n < floors - 1 || i < 2) k.bar(s, [u, v, z], [u, v, z + 16], 2.4, ink); if (n < floors - 1 || !i) k.bar(s, [u, v, z + 16], [x, y, z + 16], 2, ink); if ((n + i) % 3 === 0) k.bar(s, [u, v, z], [x, y, z + 16], 1.2, ink); }); }
}
// A ring of whatever sheets there were, with a gap for the way in and a beam over it, and `towers` to look out from.
const WAY = 1.29;
function ring(k, s, R, high, seed, towers = 0) {
  const r = rng(seed), n = Math.ceil(2 * PI * R / 13), gap = max(9, R * .13);
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1.06].map(q => WAY + q / n * 2 * PI), [p, q] = [a, b].map(t => [cos(t) * R, sin(t) * R]), tall = high * (.78 + r() * .5), ink = SHEETS[floor(r() * SHEETS.length)], m = (a + b) / 2 - WAY;
    if (min(m, 2 * PI - m) * R < gap) continue;
    const o = r() * 1.6 - .8, four = [[p[0], p[1], -5], [q[0], q[1], -5], [q[0] + o, q[1], tall], [p[0] + o, p[1], tall * (.94 + r() * .1)]];
    k.face(four.map(s), ink, s([0, 0, 0])), k.face(four.map(([u, v, h]) => s([u * .985, v * .985, h])), ink.map(v => v * .8), s([cos(a) * R * 2, sin(a) * R * 2, 0]));
    if (i % 2) k.bar(s, [p[0], p[1], -4], [p[0], p[1], tall + 4], 1.5, WOOD);
  }
  const post = e => { const a = WAY + e * gap / R; return [cos(a) * R, sin(a) * R]; };
  for (const e of [-1, 1]) { const [u, v] = post(e); k.box(s, [u - 3, u + 3], [v - 3, v + 3], [-4, high + 14], OLD), k.box(s, [u - 1.6, u + 1.6], [v - 1.6, v + 1.6], [high + 14, high + 18], LIGHT); }
  k.bar(s, [...post(-1), high + 9], [...post(1), high + 9], 5, SCRAP);
  for (let i = 0; i < towers; i++) {
    const a = WAY + PI * (.62 + i / max(1, towers - 1) * .76), at = by(s, cos(a) * (R - 5), sin(a) * (R - 5));
    legs(k, at, 7, 6, high + 12, WOOD), k.box(at, [-8, 8], [-8, 8], [high + 12, high + 14], PLANK), k.box(at, [-7, 7], [-7, 7], [high + 14, high + 19], RUST), legs(k, by(at, 0, 0, high + 16), 6, 6, 9, WOOD, 1), k.box(at, [-9, 9], [-9, 9], [high + 25, high + 27], OLD), k.box(at, [-1.6, 1.6], [-1.6, 1.6], [high + 20, high + 23], LIGHT);
  }
}
// A shed of one or two storeys, no two storeys quite above each other, with a lean-to, a pipe, and light in it when somebody's at work.
function shed(k, spot, look, seed, storeys, stilts, tank) {
  const r = rng(seed), paint = () => SHEETS[floor(r() * 8)];
  let z = 0, a = 12 + r() * 3, b = 10 + r() * 2;
  if (stilts) legs(k, spot, 9, 8, 16, WOOD), z = 16, a = 10, b = 9;
  for (let n = 0; n < storeys; n++) {
    const s = by(spot, (r() - .5) * 4 * n, (r() - .5) * 4 * n), w = window_(look);
    k.box(s, [-a, a], [-b, b], [z - (n || stilts ? 0 : 4), z + 13], paint());
    for (const e of [-1, 1]) {
      k.box(s, [-a * .6, -a * .1], e > 0 ? [b, b + .4] : [-b - .4, -b], [z + 5, z + 10], w), k.box(s, e > 0 ? [a, a + .4] : [-a - .4, -a], [-b * .4, b * .3], [z + 5, z + 10], w);
      if (!n) k.box(s, [a * .3, a * .75], e > 0 ? [b, b + .5] : [-b - .5, -b], [z, z + 10], e > 0 && look !== 'off' ? w : WOOD);
      k.box(s, [a * -.95, a * -.7], e > 0 ? [b, b + .3] : [-b - .3, -b], [z, z + 12], paint());
    }
    // A roof of two sheets, that hangs over.
    const m = (r() - .5) * a, over = [z + 13, z + 15];
    k.box(s, [-a - 2, m], [-b - 2, b + 2], over, OLD, paint()), k.box(s, [m, a + 2], [-b - 1, b + 3], [over[0] + .5, over[1] + .5], OLD, paint()), z += 15, a -= 2, b -= 1.4;
  }
  if (!stilts && r() < .6) k.box(spot, [12, 21], [-8, 6], [-3, 9], paint(), paint());
  if (tank) k.lathe(by(spot, 2, -2), [[5, z], [5, z + 9], [.2, z + 11]], 8, TEAL); else k.bar(spot, [-5, -4, z - 2], [-5, -4, z + 10], 2, STEEL);
}

// ---------- one entry for each sort of piece on the map ----------

// Each gets the kit, the place, its number, its look, and a seed: `at(way)` gives a place turned by `way`. They're as large as the pieces are drawn, in dots.
export const SHAPES = {
  // A hill of boulders, and one door: a cog of blue steel in a round collar with a yellow edge, as on the map. Whoever's at work has it rolled aside, and light falls out.
  hill(k, at, n, look, seed) {
    const W = wide(`hill${n}-off`), s = at(-PI / 4), d = at(), R = W * (n ? .085 : .1), [x, y] = [-W * .055, W * (n ? .14 : .17)], M = R + 1, N = 10, open = look === 'on' || look === 'red', spot = (a, r, v, u = 0) => d([x + u + cos(a) * r, y + v, M + sin(a) * r]), heart = spot(0, 0, -6);
    // None of them before the door, whichever way it's looked at. In `s` a place lies turned by an eighth.
    const clear = (u, v, r) => { const p = (u + v) * Math.SQRT1_2, q = (v - u) * Math.SQRT1_2; return abs(p - x) > R * 1.7 + r || q + r < y - R * .4; };
    boulders(k, s, 15 + n * 5, W * .34, W * .2, W * .27, `${seed} hill`, clear);
    for (const e of [-1, 1]) heap(k, by(d, x + e * R * 2.3, y - R * .5), R * .95, R * 1.2, R * 2.2, `${seed} by ${e}`, PALE), heap(k, by(d, x + e * R * 2.1, y + R * 1.1), R * .5, R * .6, R * .7, `${seed} low ${e}`, ROCK);
    heap(k, by(d, x, y - R * 1.7), R * 2.2, R * 1.3, R * 3, `${seed} over`, ROCK, 8);
    k.box(d, [x - R * 1.5, x + R * 1.5], [y - R * 2, y - 2], [-4, M + R * 1.35], CON), k.box(d, [x - R * 1.75, x + R * 1.75], [y - R, y + 1.5], [M + R * 1.2, M + R * 1.55], PALE);
    for (const e of [-1, 1]) k.box(d, e > 0 ? [x + R * 1.35, x + R * 1.7] : [x - R * 1.7, x - R * 1.35], [y - R, y + 2], [-4, M + R * 1.2], PALE);
    const disc = (u, r, v, ink) => { for (let q = 0; q < N; q++) { const [a, b] = [q, q + 1].map(e => e * PI / N * 2); k.face([spot(a, 0, v, u), spot(a, r, v, u), spot(b, r, v, u), spot(b, 0, v, u)], ink, heart); } };
    const cog = (u, v) => {
      for (let q = 0; q < N; q++) { const a = q * PI / N * 2, [e, f] = [a - .17, a + .17]; k.face([spot(e, R * .7, v, u), spot(e + .04, R * .98, v, u), spot(f - .04, R * .98, v, u), spot(f, R * .7, v, u)], SHEEN, heart), k.face([spot(e, R * .98, v, u), spot(f, R * .98, v, u), spot(f, R * .98, v - 3, u), spot(e, R * .98, v - 3, u)], COG, spot(0, 0, v, u)); }
      disc(u, R * .78, v + .1, SHEEN), disc(u, R * .66, v + .4, COG), disc(u, R * .34, v + .7, MUST), disc(u, R * .12, v + 1, DARK);
    };
    disc(0, R * 1.02, -1.4, open ? look === 'red' ? ALARM : LIGHT : DARK);
    for (let q = 0; q < 2 * N; q++) {  // the collar, with the yellow edge that the teeth fit into
      const [a, b] = [q, q + 1].map(e => e * PI / N);
      k.face([spot(a, R * .84, .2), spot(a, R * 1.02, .8), spot(b, R * 1.02, .8), spot(b, R * .84, .2)], q % 2 ? MUST : [128, 96, 44], heart);
      k.face([spot(a, R, 3), spot(a, R * 1.26, 3), spot(b, R * 1.26, 3), spot(b, R, 3)], q % 5 ? CREAM : PALE, heart), k.face([spot(a, R * 1.26, 3), spot(b, R * 1.26, 3), spot(b, R * 1.26, -2), spot(a, R * 1.26, -2)], CON, spot(0, 0, 0));
    }
    cog(open ? -R * .95 : 0, open ? 3.4 : 1);
    for (const e of [-1, 1]) k.box(d, [x + e * R * .8 - 2, x + e * R * .8 + 2], [y, y + 4], [M + R * 1.12, M + R * 1.12 + 4], {on: LIGHT, red: ALARM, calm: GLOW}[look] ?? DARK);
    k.box(d, [x - R * 1.3, x + R * 1.3], [y, y + R * 2.6], [-5, 1], EARTH, DUST);
  },
  crag(k, at, n, look, seed) { boulders(k, at(-PI / 4), 13, 48, 30, 100, `${seed} crag`); },
  ridge(k, at, n, look, seed) { boulders(k, at(-PI / 12), 13, 74, 16, 40, `${seed} ridge`); },
  heap(k, at, n, look, seed) { boulders(k, at(-PI / 4), 10, 42, 22, 38, `${seed} heap`); },
  rubble(k, at, n, look, seed) { rubble(k, at(), 13, 12, seed, 7); },
  yard: (k, at, n, look, seed) => ring(k, at(), wide(`yard${n}`) * .345, 21, seed, 2),
  town: (k, at, n, look, seed) => ring(k, at(), wide(`town${n}`) * .345, 32, seed, 3 + n),
  // It's down in the ground, of which only the wall round it can be seen from a wagon.
  bowl: (k, at, n, look, seed) => ring(k, at(), wide(`bowl${n}`) * .345, 23, seed),
  // The old ball park: seats in steps along two sides, a low wall along the others, and floodlights, some of them out.
  park(k, at, n, look, seed) {
    const s = at(), h = wide(`park${n}`) * .245, r = rng(seed), gate = -h * .3;
    for (const side of [s, at(-PI / 2)]) {
      const turned = side === s ? ([u, v, z]) => s([u, v, z]) : ([u, v, z]) => s([v, u, z]);
      for (let i = 0; i < 5; i++) for (let p = -h; p < h - 2; p += h / 4) if (r() < .9) k.box(turned, [p, p + h / 4], [-h - i * 6, -h - i * 6 + 6], [-3, 8 + i * 6 - (r() < .2 ? 5 : 0)], i % 2 ? RUST : SCRAP, i % 2 ? OLD : DIM);
      k.box(turned, [-h - 30, h], [-h - 33, -h - 30], [-3, 37], TEAL);
      for (let p = -h; p < h - 8; p += 18) k.box(turned, [p, p + 9], [-h - 33.5, -h - 33], [6, 19], DARK);
    }
    for (const [p, q] of [[-h, gate - 9], [gate + 9, h]]) k.box(s, [p, q], [h, h + 4], [-3, 15], CON), k.box(s, [p, q], [h - .3, h + 4.3], [9, 14], TEAL);
    for (let p = -h; p < h; p += h / 5) k.box(s, [h, h + 4], [p, p + h / 5], [-3, 13 + r() * 4], r() < .6 ? TEAL : RUST);
    for (const e of [-9, 9]) k.box(s, [gate + e - 2, gate + e + 2], [h - 1, h + 5], [-3, 24], OLD);
    for (const [u, v, turn] of [[-h - 20, h - 8, .8], [-h - 20, -h - 20, 0], [h - 8, -h - 20, -.8]]) { const p = by(s, u, v); k.bar(p, [0, 0, 0], [turn * 2, 0, 84], 2.6, OLD), k.box(p, [-9, 9], [-1, 2], [84, 98], DIM); for (const a of [-6, 0, 6]) for (const z of [86, 92]) k.box(p, [a - 2, a + 2], [2, 2.5], [z, z + 4], r() < .4 ? LIGHT : DARK); }
  },
  // A motorway that leads nowhere any more, on its last pillars.
  deck(k, at, n) {
    const s = at(), T = 54, half = [142, 134, 52][n], gap = n === 1 ? [-6, 12] : null;
    for (const [p, q] of gap ? [[-half, gap[0]], [gap[1], half]] : [[-half, half]]) {
      k.box(s, [p, q], [-17, 17], [T, T + 8], CON, DIM);
      for (const v of [-16, 16]) for (let u = p + 3; u < q - 12; u += 13) k.box(s, [u, u + 11], [v - 1, v + 1], [T + 8, T + 12], floor(u / 13) % 3 ? PALE : RUST);
      for (let u = p + 8; u < q - 8; u += 16) k.box(s, [u, u + 8], [-.6, .6], [T + 8, T + 8.3], CREAM);
    }
    for (const u of [[-104, 0, 104], [-100, 76], [-28, 30]][n]) k.box(s, [u - 7, u + 7], [-8, 8], [-5, T], CON), k.box(s, [u - 9, u + 9], [-14, 14], [T - 7, T], PALE);
    for (const e of [-1, 1]) for (const v of [-10, 0, 9]) k.bar(s, [e * half, v, T + 4], [e * (half + 6), v + 1, T - 3], 1, OLD);
    if (n < 2) SHAPES.car(k, () => by(s, half * .4, 6, T + 8), 0, '', 'on the deck'), SHAPES.car(k, () => by(s, half * .62, -6, T + 8), 0, '', 'behind it');
  },
  // A plane with propellers that came down and broke in two, with one wing beside it.
  plane(k, at) {
    const s = at(PI - 1.33), ring = (u, r, h) => Array.from({length: 9}, (_, n) => { const a = (n + .5) * PI / 4.5; return [u, cos(a) * r, h + sin(a) * r]; });
    const tube = (list, turn) => { const all = list.map(q => ring(...q).map(turn)); for (let n = 1; n < all.length; n++) for (let m = 0; m < 9; m++) k.face([all[n - 1][m], all[n - 1][(m + 1) % 9], all[n][(m + 1) % 9], all[n][m]], m === 0 || m === 8 ? STEEL : (n * 5 + m) % 7 ? CREAM : SCRAP, turn([(list[n - 1][0] + list[n][0]) / 2, 0, list[n][2]])); };
    const back = ([u, v, h]) => s([u - 6, v - 9 - u * .08, h]);
    tube([[14, 15, 14], [40, 15, 14], [74, 14, 13], [92, 9, 11], [99, 2, 9]], s), tube([[-14, 15, 14], [-50, 12, 17], [-96, 4, 23]], back);
    for (const [u, t] of [[14.4, s], [-14.4, back]]) { const o = ring(u, 13.5, 14).map(t); for (let m = 0; m < 9; m++) k.face([o[m], o[(m + 1) % 9], t([u, 0, 14]), t([u, 0, 14])], DARK, t([0, 0, 14])); }
    for (const v of [-1, 1]) { for (let u = 22; u < 70; u += 9) k.box(s, [u, u + 4], v > 0 ? [14.6, 15.2] : [-15.2, -14.6], [15, 19], DARK); for (let u = -50; u < -18; u += 9) k.box(back, [u, u + 4], v > 0 ? [12.6, 14.6] : [-14.6, -12.6], [16, 20], DARK); }
    k.box(s, [76, 86], [-9, 9], [19, 24], DARK);
    for (const v of [-1.4, 1.4]) k.face([[-94, v, 25], [-66, v, 28], [-90, v, 64], [-104, v, 64]].map(back), TEAL, back([-85, 0, 40]));
    for (const e of [-1, 1]) k.face([[-92, e * 3, 25], [-76, e * 3, 24], [-90, e * 34, 27], [-100, e * 34, 27]].map(back), CREAM, back([-88, 0, 0]));
    // One wing still on, low, with its engine, and the other thrown aside.
    for (const h of [7, 10]) k.face([[58, -13, h], [28, -13, h], [22, -62, h - 6], [40, -62, h - 6]].map(s), CREAM, s([40, -40, 6])), k.face([[24, 26, h - 6], [-4, 30, h - 6], [-46, 104, h - 7], [-32, 108, h - 6]].map(s), h > 8 ? CREAM : STEEL, s([-10, 66, 1]));
    k.box(s, [38, 68], [-36, -25], [2, 13], STEEL);
    for (const [a, b] of [[9, 9], [-9, 9]]) k.bar(s, [69, -30 - a, 7 - b], [69, -30 + a, 7 + b], 2, OLD);
  },
  // The radio dish, tilted at a sky that says nothing any more.
  dish(k, at) {
    const s = at(PI / 4 + .5), t = .75, tip = ([u, v, h]) => s([u * cos(t) + h * sin(t), v, 74 + h * cos(t) - u * sin(t)]), rings = [[5, 0], [24, 5], [40, 15], [51, 29]];
    legs(k, s, 20, 8, 62, OLD, 3), legs(k, s, 14, 14, 26, RUST, 2), k.box(s, [-15, 15], [-15, 15], [24, 28], SCRAP), k.box(s, [-9, 9], [-9, 9], [58, 70], OLD), k.box(s, [-12, 4], [-12, 6], [-3, 14], RUST);
    for (let n = 1; n < rings.length; n++) for (let m = 0; m < 14; m++) {
      if (n === 3 && m === 4) continue;
      const on = ([r, h], q, o = 0) => { const a = q / 14 * 2 * PI; return tip([cos(a) * r, sin(a) * r, h + o]); }, four = o => [on(rings[n - 1], m, o), on(rings[n - 1], m + 1, o), on(rings[n], m + 1, o), on(rings[n], m, o)], ink = (m * 3 + n) % 5 ? CON : RUST;
      k.face(four(.6), ink, tip([0, 0, -40])), k.face(four(-.6), OLD, tip([0, 0, 90]));
    }
    for (const a of [0, 2.1, 4.2]) k.bar(tip, [cos(a) * 42, sin(a) * 42, 18], [0, 0, 44], 1.6, OLD);
    k.box(tip, [-3, 3], [-3, 3], [40, 48], RUST);
  },
  tank(k, at) { const s = at(); legs(k, s, 17, 12, 62, OLD, 2.6); for (const h of [18, 40]) for (const e of [-1, 1]) k.bar(s, [-15, e * 15, h], [15, e * 14, h + 16], 1, RUST), k.bar(s, [e * 15, -15, h], [e * 14, 15, h + 16], 1, RUST); k.lathe(s, [[2, -2], [2, 62]], 6, RUST), k.lathe(s, [[1, 60], [17, 62], [17, 74], [17, 88], [19, 88], [1, 100]], 11, (n, m) => n > 2 ? RUST : (n + m * 2) % 5 ? CREAM : SCRAP); },
  // A tower of junk, one hut on another, with a fire on top.
  mast(k, at, n, look, seed) {
    const s = at(), r = rng('mast');
    let z = 0;
    for (const [w, h] of [[22, 16], [17, 15], [20, 13], [13, 15], [9, 16], [6, 22]]) { const u = (r() - .5) * 5, v = (r() - .5) * 5, ink = SHEETS[floor(r() * 5)]; k.box(by(s, u, v), [-w, w], [-w, w], [z - (z ? 0 : 4), z + h], ink), k.box(by(s, u, v), [-w - 3, w + 3], [-w - 3, w + 3], [z + h, z + h + 2], OLD, SCRAP); for (const e of [-1, 1]) if (w > 8) k.box(by(s, u, v), [-w * .5, -w * .1], e > 0 ? [w, w + .4] : [-w - .4, -w], [z + 5, z + 10], LIGHT), k.box(by(s, u, v), e > 0 ? [w, w + .4] : [-w - .4, -w], [w * .1, w * .5], [z + 5, z + 10], DARK); z += h + 2; }
    k.lathe(s, [[7, z], [9, z + 6]], 7, OLD), k.lathe(s, [[7, z + 5], [4, z + 11], [.2, z + 19]], 5, FIRE), k.bar(s, [8, 0, 60], [26, 0, 66], 1.6, WOOD);
  },
  // Blocks of the old city. One leans on the next, one has lost its front, and of some there's only the frame, or the ground floor.
  tower(k, at, n, look, seed) {
    const s = at(), lean = t => ([u, v, h]) => s([u + 20 - h * t, v + 6, h]);
    rubble(k, s, [26, 38, 44, 40, 38, 34, 50, 50][n], [26, 36, 36, 36, 36, 32, 42, 42][n], `${seed} foot`, 10);
    if (n === 0) block(k, s, 13, 13, 10, 'tower 0');
    if (n === 1) block(k, by(s, -8, -8), 24, 19, 9, 'tower 1'), block(k, by(s, 20, 6), 9, 15, 4, 'tower 1 low');
    if (n === 2) block(k, by(s, 8, -16), 13, 13, 9, 'tower 2'), block(k, by(lean(-.2), -34, 22), 12, 11, 7, 'tower 2 leans');
    if (n === 3) block(k, by(s, -4, -6), 31, 17, 7, 'tower 3', CON, true);
    if (n === 4) heap(k, s, 32, 32, 34, 'tower 4', DIM, 9, false), block(k, by(s, 0, 0, 16), 9, 9, 5, 'tower 4');
    if (n === 5) frame(k, s, 16, 7, OLD);
    if (n > 5) for (const [u, v, a, b, f] of n === 6 ? [[0, -26, 42, 9, 2], [-34, 6, 9, 22, 2], [32, 4, 9, 20, 2]] : [[-8, -28, 32, 4, 3], [-40, 0, 4, 24, 2], [36, -14, 4, 12, 3], [4, 30, 18, 4, 1]]) block(k, by(s, u, v), a, b, f, `${seed} ${u}`);
  },
  // Houses that burnt down, a chimney that's all there is of one, a row of bricks, a diner, a factory, and a church.
  ruin(k, at, n, look, seed) {
    const s = at(), brick = [104, 66, 50], soot = [84, 77, 70], pipe = (u, v, h, w = 4) => { k.lathe(by(s, u, v), [[w * 1.2, -2], [w, h], [w * 1.2, h], [w * 1.1, h + 4]], 7, brick); };
    rubble(k, s, 38, 32, `${seed} foot`, 8);
    if (n === 0) block(k, by(s, -6, -4), 18, 15, 3, 'ruin 0', soot), pipe(-14, -12, 50);
    if (n === 1) block(k, by(s, -8, 0), 17, 15, 2, 'ruin 1', soot), k.face([[-27, -16, 24], [-27, 16, 24], [18, 16, 4], [18, -16, 4]].map(s), DIM, s([0, 0, 0])), k.bar(s, [-26, 0, 34], [16, 0, 8], 2, WOOD);
    if (n === 2) pipe(-4, -4, 56, 5), k.bar(s, [14, -4, 0], [14, -4, 22], 2, WOOD), k.bar(s, [26, -4, 0], [26, -4, 24], 2, WOOD), k.bar(s, [12, -4, 22], [28, -4, 24], 2, WOOD);
    if (n === 3) block(k, s, 22, 16, 2, 'ruin 3', soot), pipe(-8, -6, 30, 3);
    if (n === 4) block(k, by(s, -6, -4), 38, 10, 3, 'ruin 4', brick);
    if (n === 5) k.box(s, [-20, 18], [-15, 13], [-3, 15], CREAM), k.box(s, [-21, 19], [-16, 14], [14, 18], TEAL, DIM), k.box(s, [-16, 2], [13, 13.5], [4, 12], DARK), k.box(s, [18, 18.5], [-9, 6], [4, 12], DARK), pipe(-8, -8, 26, 3);
    if (n === 6) block(k, by(s, 2, 2), 27, 17, 2, 'ruin 6', soot), pipe(-20, -14, 62), pipe(8, -16, 48), k.lathe(by(s, -34, 12), [[8, -2], [8, 14], [1, 18]], 8, RUST);
    if (n === 7) block(k, by(s, 4, 6), 25, 13, 2, 'ruin 7', soot), block(k, by(s, 26, -14), 8, 8, 3, 'ruin 7 tower', soot), k.lathe(by(s, 26, -14), [[8, 34], [.2, 72]], 4, DIM);
    if (n === 8) for (const [u, U, v, V, h] of [[-30, 28, -24, -21, 9], [-30, -27, -24, 22, 7], [-30, 10, 20, 23, 5], [25, 28, -24, 6, 6], [-4, -1, -22, 12, 7], [6, 14, -20, -12, 13]]) k.box(s, [u, U], [v, V], [-3, h], CREAM);
  },
  shack: (k, at, n, look, seed) => shed(k, at(), look, `shack ${n}`, [2, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1, 1][n], n === 4, n === 1 || n === 10),
  bus(k, at) { const s = at(); k.box(s, [-25, 25], [-8, 8], [3, 19], OLD, SCRAP); for (const v of [-8.5, 8]) for (let u = -21; u < 16; u += 8) k.box(s, [u, u + 6], [v, v + .5], [10, 16], DARK); for (const u of [-25.5, 25]) k.box(s, [u, u + .5], [-6, 6], [10, 16], DARK); for (const u of [-17, 15]) k.box(s, [u - 3, u + 3], [-8.6, 8.6], [-1, 5], DARK); },
  // A car on its wheels, or one on its side.
  car(k, at, n, look, seed) {
    const on = at(dice(seed) * 6.3), s = n ? ([u, v, h]) => on([u, 6 - h, v + 7]) : on, ink = [CREAM, RUST, TEAL, OLD][floor(dice(`${seed} paint`) * 4)];
    k.box(s, [-13, 13], [-6, 6], [2, 7], ink, ink), k.box(s, [-8, 6], [-5.4, 5.4], [7, 11.5], DARK, ink);
    for (const u of [-8, 8]) for (const e of [-1, 1]) k.box(s, [u - 2.7, u + 2.7], e > 0 ? [5, 6.5] : [-6.5, -5], [-1, 4.4], DARK);
  },
  tyres(k, at) { const s = at(); for (const [u, v, n] of [[0, 0, 5], [-10, 3, 3], [9, 5, 3], [3, -10, 4], [-5, 12, 2], [13, -6, 1]]) k.lathe(by(s, u, v), [[5.4, -1], [5.8, n * 1.4], [5, n * 2.8], [2.4, n * 2.8], [.1, n * 2.8 - 1]], 8, (r, m) => r > 2 ? DARK : (m + n) % 3 ? [60, 52, 50] : OLD); },
  board(k, at, n, look, seed) { const s = at(dice(seed) * 1.2 - .6); for (const u of [-12, 11]) k.bar(s, [u, 0, -3], [u + 1, 0, 40], 2.2, WOOD); k.box(s, [-14, 14], [-1, 1], [21, 37], PLANK), k.box(s, [-12, 3], [1, 1.4], [24, 34], CREAM), k.box(s, [5, 12], [1, 1.4], [23, 31], RUST); },
  camp(k, at) { const s = at(); for (let n = 0; n < 7; n++) { const a = n * .9; heap(k, by(s, cos(a) * 11, sin(a) * 11), 3.4, 3, 4, `camp ${n}`, DIM, 5); } k.lathe(s, [[5, -1], [5.4, 8], [4.4, 8]], 7, OLD), k.lathe(s, [[4.4, 7], [3, 11], [.2, 17]], 5, FIRE); },
  pylon(k, at, n, look, seed) {
    const s = at(floor(dice(seed) * 4) * PI / 2), up = (a, b, t) => [a * 9 * (1 - t * .88) + 5.8 * t, b * 9 * (1 - t * .88), 90 * t], feet = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    feet.forEach(([a, b], n) => { const [c, d] = feet[(n + 1) % 4]; k.bar(s, up(a, b, -.03), up(a, b, 1), 1.8, DIM); for (const t of [0, .25, .5]) k.bar(s, up(a, b, t), up(c, d, t + .25), 1, OLD); });
    for (const [t, half] of [[.78, 20], [.94, 14]]) { k.bar(s, [5.8 * t, -half, 90 * t], [5.8 * t, half, 90 * t - (t < .8 ? 5 : 0)], 1.8, DIM); for (const v of [-half, half]) k.bar(s, [5.8 * t, v, 90 * t], [5.8 * t, v, 90 * t - 14], .6, DARK); }
  },
  fallen(k, at) { const s = at(-.35), feet = [[-7, 1], [7, 1], [6, 13], [-6, 13]], tip = [58, 0, 5]; feet.forEach(([v, h], n) => { const [w, i] = feet[(n + 1) % 4]; k.bar(s, [-34, v, h], tip, 1.8, DIM), k.bar(s, [-34, v, h], [-34, w, i], 1.4, OLD), k.bar(s, [-34, v, h], [4, w * .6, i * .7 + 2], 1, OLD); }); k.bar(s, [30, -20, 1], [32, 18, 12], 1.8, DIM), k.bar(s, [44, -12, 1], [45, 12, 9], 1.6, DIM); },
  // Stalls, washing, water, a tank on wheels, beds of something green, a tent, a table, crates, an old lamp, and scrap.
  junk(k, at, n, look, seed) {
    const s = at(), posts = (a, b, h) => { for (const u of [-a, a]) for (const v of [-b, b]) k.bar(s, [u, v, -2], [u, v, h], 1.4, WOOD); }, crate = (u, v, z, w, ink = PLANK) => k.box(by(s, u, v), [-w, w], [-w, w], [z, z + w * 1.8], ink);
    if (n < 2) { posts(12, 9, 19), k.box(s, [-11, 11], [2, 8], [-2, 8], PLANK); for (let q = 0; q < 6; q++) k.face([[-15 + q * 5, -11, 24], [-10 + q * 5, -11, 24], [-10 + q * 5, 12, 17], [-15 + q * 5, 12, 17]].map(s), n && q % 2 ? RED : CREAM, s([0, 0, 0])); crate(-5, 4, 8, 2, GREEN), crate(4, 5, 8, 2.4, MUST), k.box(s, [-1, 1], [-1, 1], [13, 16], LIGHT); }
    if (n === 2) { const t = at(-PI / 4); for (const u of [-20, 20]) k.bar(t, [u, 0, -2], [u, 0, 24], 1.8, WOOD); k.bar(t, [-20, 0, 22], [20, 0, 22], .5, DIM), [CREAM, BLUE, CREAM, RED, TEAL].forEach((ink, q) => k.box(t, [-17 + q * 7, -12 + q * 7], [-.3, .3], [12 - q % 2 * 3, 22], ink)); }
    if (n === 3) k.lathe(s, [[2.4, -1], [2, 26], [3.4, 27], [.2, 31]], 7, TEAL), k.bar(s, [0, 0, 24], [11, 0, 18], 2, TEAL), k.lathe(by(s, -10, 4), [[5, -1], [5, 13], [.2, 13.2]], 8, TEAL), k.lathe(by(s, 9, 8), [[4.4, -1], [4.4, 11], [.2, 11.2]], 8, RUST);
    if (n === 4) { const lie = ([u, v, h]) => s([h - 14, v, u + 11]); k.lathe(lie, [[.2, -1], [8, 0], [8, 12], [8, 26], [.2, 27]], 9, (r, m) => r === 2 && m % 4 === 0 ? RUST : CREAM); for (const u of [-9, 8]) k.box(s, [u - 3, u + 3], [-8, 8], [-1, 5], DARK); }
    if (n === 5 || n === 6) { k.box(s, [-17, 17], [-11, 11], [-2, 5], RUST, [70, 56, 42]); for (let u = -12; u <= 12; u += 8) for (const v of [-6, 0, 6]) k.lathe(by(s, u, v), [[2.4, 4], [2.6, 7], [.3, 10]], 5, (u + v) % 3 ? GREEN : [116, 108, 62]); }
    if (n === 7) for (const e of [-1, 1]) k.face([[-16, 0, 23], [16, 0, 22], [18, e * 14, -1], [-17, e * 13, -1]].map(s), e > 0 ? CREAM : SCRAP, s([0, 0, 0])), k.bar(s, [e * 16, 0, -1], [e * 16, 0, 25], 1.4, WOOD);
    if (n === 8) k.box(s, [-15, 15], [-6, 6], [8, 10], PLANK), posts(12, 4, 8), k.box(s, [-14, 14], [9, 13], [4, 6], PLANK), k.box(s, [-14, 14], [-13, -9], [4, 6], PLANK);
    if (n === 9) crate(-9, -5, -1, 7), crate(7, -6, -1, 6, SCRAP), crate(-1, 8, -1, 5, RUST), crate(-4, -5, 11.6, 5, WOOD);
    if (n === 10) k.bar(s, [0, 0, -2], [1, 0, 42], 2, OLD), k.bar(s, [1, 0, 41], [9, 0, 43], 1.6, OLD), k.box(s, [7, 11], [-2, 2], [39, 42], LIGHT);
    if (n === 11) for (let q = 0; q < 9; q++) { const a = q * 2.4, d = q * 1.6; k.box(by(at(q), 0, d), [-5, 5], [-2, 2], [-2, 13 - q], SHEETS[q % 9]); }
  },
  // A crater: a rim of earth with a pool in it that glows.
  pit(k, at, n) { const r = [16, 26, 40][n], s = at(); k.lathe(s, [[r * 1.4, -1], [r * 1.05, r * .16], [r * .74, 1.2]], 14, n => n ? [70, 58, 44] : EARTH), k.lathe(s, [[r * .75, 1.3], [r * .4, 1.4], [.1, 1.5]], 14, n => n ? GLOW : SLUDGE); },
};
const NAME = /^ws-(?:m-)?([a-z]+)(\d*)(?:-([a-z]+))?$/;
export const sort = name => { const [, what, n, look] = NAME.exec(name) ?? []; return SHAPES[what] ? [what, +n, look] : null; };
export const shaped = name => !!sort(name);

// ---------- all of it ----------

// Puts everything up, each thing or place with how far off it still has to be drawn.
export function stand(tools, {land, all}) {
  const {detailed: {mesh, parts}, high, pool, pools, shady, sprite} = tools;
  const part = (x, y, r, make) => { const from = mesh.i.length; make(), parts.push({x, y, r, levels: [{off: 0, from, many: mesh.i.length - from}]}); };
  const put = (name, x, y, z) => {
    const [what, n, look] = sort(name) ?? [];
    if (!what) return sprite(mesh, name, x, y, z);
    SHAPES[what](kit(mesh, dice(`${x} ${y} wakes`) * .6), way => here(x, y, z / 16, way), n, look, `${name} ${x} ${y}`);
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
  // Boulders along the track.
  const r = rng('waste boulders');
  land.line.forEach(([x, y], n) => {
    if (n % 5 || r() > .2) return;
    const a = r() * 2 * PI, d = 1.3 + r() * 4, u = x + cos(a) * d, v = y + sin(a) * d, [i, j] = land.at(u, v), size = 2.5 + r() * r() * 9;
    if (land.field(land.clear, i, j) < .35 || land.line.some(([p, q]) => hypot(p - u, q - v) < 1.2)) return;
    part(u, v, 1, () => heap(kit(mesh), here(u, v, high(u, v) / 16), size, size * (.7 + r() * .4), size * (.7 + r() * .7), `boulder ${n}`, r() < .6 ? ROCK : PALE, 5)), shady.push([u, v, size / 18, size / 24]);
  });
  for (const p of [...land.wild ?? [], ...land.pits ?? []]) if (shaped(p.name)) part(p.x, p.y, /tower|ruin|crag|ridge|deck|dish/.test(p.name) ? 9 : 5, () => put(p.name, p.x, p.y, high(p.x, p.y)));
}
