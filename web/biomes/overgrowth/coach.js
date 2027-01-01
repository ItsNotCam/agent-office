// The old train as the ride shows it, close enough to look in through its smashed windows: a commuter train that was left out for twenty-five years and then made to go again. It's as large as what train.js carves for the
// map, told in thirds of those units: u to the front, v to the side and h up from the rail.
import {dice as roll} from '../../dice.js';
import {by, kit, turned} from '../wasteland/kit.js';
import {MADE} from './skins.js';

const {PI, abs, cos, floor, max, min, sin} = Math, {PLAIN, SLAB, MOSS, RUST, PLANK, GRASS, IVY, LAMP, PANES, LEAFY, CLOTH, SLATE} = MADE, FINE = 3, dice = (...what) => roll(what.join(' '));
const at = ([u, v, h]) => [u / 16 / FINE, v / 16 / FINE, h / 16 / FINE], side = s => ([u, v, h]) => at([u, v * s, h]);
const RUSTS = [[128, 72, 44, RUST], [150, 88, 50, RUST], [104, 58, 38, RUST]], BARE = [124, 122, 112, PLAIN], PAINT = [168, 164, 142, PLAIN], WORN_OFF = [146, 140, 120, PLAIN], BAND = [62, 100, 98, PLAIN], TEAL = [74, 112, 108, PLAIN], IRON = [84, 78, 70, RUST], DARK = [34, 32, 32, PLAIN], SOOT = [48, 44, 42, PLAIN];
const BOARD = [128, 102, 70, PLANK], PLY = [104, 84, 60, PLANK], GLASS = [70, 80, 78, PANES], LEAVES = [74, 98, 44, LEAFY], VINE = [74, 98, 44, IVY], STRAW = [152, 130, 78, GRASS], ROOF = [106, 102, 90, MOSS], SEAT = [70, 92, 104, CLOTH], WORN = [116, 72, 54, CLOTH], TARP = [62, 100, 146, CLOTH], WARM = [255, 196, 104, LAMP], TAIL = [232, 82, 58, LAMP], STEEL = [138, 136, 126, SLAB];
const L = 36.4, W = 12, SILL = 8.4, LOW = 14.4, HIGH = 21.4, EAVES = 24, TOP = 28.6, R = 4.4, HOLES = 5;  // half as long and as wide as it is, how high its floor, windows and roof are, and its wheels

// Two axles in a frame with springs, on wheels with holes in them that turn by a part of the way from one hole to the next.
function bogie(k, u0, n) {
  const turn = -n / 4 * 2 * PI / HOLES;
  for (const s of [1, -1]) {
    const p = side(s);
    for (const e of [-6.6, 6.6]) {
      const w = ([a, b, h]) => p([u0 + e + a, 9 + h, R + b]);
      k.lathe(w, [[R + .5, -.8], [R + .5, 0], [R, .1], [R, 1.2], [R - .8, 1.3], [R - .9, .7], [1.6, .7], [1.4, 1.8], [.1, 1.8]], 12, m => m === 3 ? STEEL : m < 5 ? IRON : m < 6 ? RUSTS[2] : SOOT);
      for (let i = 0; i < HOLES; i++) { const a = turn + i * 2 * PI / HOLES, [c, d] = [cos(a) * 2.5, sin(a) * 2.5]; k.lathe(([x, y, h]) => w([c + x, d + y, h]), [[.75, .95], [.05, .95]], 6, DARK); }
      k.box(p, [u0 + e - 1.7, u0 + e + 1.7], [10.7, 12], [R - 1.4, R + 1.8], RUSTS[floor(dice('axle', u0, e, s) * 3)], IRON, true);
      for (const o of [-1.9, 1.9]) k.bar(p, [u0 + e + o, 11.2, R + 1], [u0 + e + o, 11.2, 7.6], 1, SOOT);
    }
    k.hexa([[-11, 10.6], [11, 10.6], [11, 11.8], [-11, 11.8]].map(([a, v]) => p([u0 + a, v, 4.9])), [[-8, 10.6], [8, 10.6], [8, 11.8], [-8, 11.8]].map(([a, v]) => p([u0 + a, v, 6.6])), IRON, RUSTS[0], true);
    for (const o of [-1.3, 0, 1.3]) k.lathe(by(p, u0 + o * 1.5, 11.2, 0), [[.9, 6.2], [.6, 6.9], [.9, 7.6]], 6, SOOT);
  }
  for (const e of [-6.6, 6.6]) k.bar(at, [u0 + e, -9, R], [u0 + e, 9, R], 1.7, SOOT);
}
// Leaves in a heap, such as a bush that has rooted somewhere.
const bush = (k, p, r, high) => { k.lathe(p, [[r * .6, 0], [r, high * .35], [r * .8, high * .75], [.2, high]], 7, LEAVES, dice(r, high)), k.lathe(by(p, r * .7, r * .4, 0), [[r * .4, 0], [r * .6, high * .3], [.1, high * .6]], 6, LEAVES); };
const curtain = (k, p, u, U, v, z, long) => k.face([[u, v, z - long], [U, v, z - long], [U, v, z], [u, v, z]].map(p), VINE);

// One side from the floor to the roof, a bay at a time: panels that rust has taken, windows that are smashed, boarded up or gone, and doors that no longer shut. From `from` to `to`.
function wall(k, s, seed, from, to, gone) {
  const p = side(s), luck = (...what) => dice(seed, s, ...what), STEP = 7.2, many = Math.round((to - from) / STEP), wide = (to - from) / many;
  for (let i = 0; i < many; i++) {
    const u = from + i * wide, U = u + wide, door = i === 2 || i === many - 3, roll = luck('bay', i), hole = gone?.(u + wide / 2, s);
    if (hole) {  // torn open: only its ribs are left, with their ends bent
      k.bar(p, [u, W - .5, SILL], [u, W - .3, EAVES], .9, RUSTS[2]);
      if (i % 2) k.bar(p, [u, W - .4, LOW], [u + 3, W + 1.6, LOW + 1.6], .7, RUSTS[1]);
      k.hexa([[u, W - .7, SILL - .6], [U, W - .7, SILL - .6], [U, W, SILL - .6], [u, W, SILL - .6]].map(p), [[u, W - .7, SILL + 1 + luck('a', i) * 4], [U, W - .7, SILL + 1 + luck('a', i + 1) * 4], [U, W, SILL + 1 + luck('a', i + 1) * 4], [u, W, SILL + 1 + luck('a', i) * 4]].map(p), RUSTS[i % 3]);
      continue;
    }
    if (door) {
      const open = roll < .55 ? 2.6 : .5;  // two leaves, and how far apart they stand
      k.box(p, [u + .1, U - .1], [W - 2.6, W - 2], [SILL, EAVES - 1], DARK);
      for (const e of [0, 1]) {
        const a = e ? u + wide / 2 + open / 2 : u + .3, b = e ? U - .3 : u + wide / 2 - open / 2;
        k.box(p, [a, b], [W - 1.2, W - .5], [SILL, LOW + 1], TEAL), k.box(p, [a, b], [W - 1.2, W - .5], [HIGH + .4, EAVES - 1], TEAL);
        for (const q of [a, b - .5]) k.box(p, [q, q + .5], [W - 1.2, W - .5], [LOW + 1, HIGH + .4], TEAL);
        if (luck('leaf', i, e) < .5) k.box(p, [a + .4, b - .4], [W - 1, W - .8], [LOW + 1, HIGH + .4], GLASS);
      }
      k.box(p, [u, U], [W - .6, W + 1.4], [SILL - 1.4, SILL - .5], IRON, STEEL, true), k.box(p, [u, U], [W - .8, W + .2], [EAVES - 1, EAVES], BARE);
      continue;
    }
    const ink = roll < .5 ? PAINT : roll < .76 ? WORN_OFF : RUSTS[floor(luck('ink', i) * 3)], rusty = roll >= .76;
    k.box(p, [u, U], [W - .8, W], [SILL + .8, LOW - 1.8], ink), k.box(p, [u, U], [W - .8, W + .1], [SILL - 1, SILL + .8], RUSTS[i % 3], IRON, true), k.box(p, [u, U], [W - .8, W + .2], [LOW - 1.8, LOW], rusty ? RUSTS[1] : BAND), k.box(p, [u, U], [W - .8, W], [HIGH, EAVES], ink);
    for (const q of [u, U - .9]) k.box(p, [q, q + .9], [W - .8, W], [LOW, HIGH], ink);  // posts beside the window
    const pane = luck('pane', i), a = u + .9, b = U - .9;
    if (pane < .2) for (let m = 0; m < 3; m++) k.hexa(...[LOW + .3 + m * 2.3, LOW + 2.1 + m * 2.3].map((h, up) => [[u + .3, W], [U - .3, W], [U - .3, W + .5 + m * .1], [u + .3, W + .5 + m * .1]].map(([q, v], c) => p([q, v, h + (c === 0 || c === 3 ? 1 : -1) * (luck('slant', i, m) - .5) * .9]))), m % 2 ? PLY : BOARD, BOARD, true);
    else if (pane < .34) k.box(p, [a, b], [W - .5, W - .3], [LOW, HIGH], WARM);
    else if (pane < .74) k.box(p, [a, b], [W - .5, W - .3], [LOW, HIGH], GLASS);
    else {  // shards in the frame
      k.face([[a, W - .4, LOW], [b, W - .4, LOW], [b, W - .4, LOW + 2.6], [a, W - .4, LOW + .6]].map(p), GLASS), k.face([[a, W - .4, HIGH - 2.8], [a + 1.2, W - .4, HIGH], [a, W - .4, HIGH], [a, W - .4, HIGH]].map(p), GLASS);
      if (luck('out', i) < .35) curtain(k, p, a, b, W + .8, LOW + .8, 5 + luck('far', i) * 5);
    }
    if (luck('patch', i) < .16) { k.box(p, [u + 1, U - .6], [W, W + .9], [9.6, 13], [TEAL, STEEL, [142, 116, 54, RUST]][i % 3]); }
  }
  k.box(p, [from, to], [W - .4, W + .8], [EAVES, EAVES + .7], RUSTS[2], ROOF, true);  // the gutter, and what hangs over it
  for (let u = from + 1 + luck('first') * 8; u < to - 4; u += 11 + luck('gap', floor(u)) * 12) { const w = 5 + luck('w', floor(u)) * 6; curtain(k, p, u, min(to, u + w), W + 1.5, EAVES + .9, 5 + luck('l', floor(u)) * 13); }
}
// What's inside: a floor with moss on it, benches with the stuffing out, poles, and something that has rooted there.
function inside(k, seed, from, to) {
  k.box(at, [from, to], [-W + .8, W - .8], [SILL - 1, SILL], IRON, [84, 86, 62, MOSS], true);
  for (let u = from + 3; u < to - 4; u += 7.2) for (const s of [1, -1]) {
    const luck = dice(seed, 'seat', floor(u), s), p = side(s);
    if (luck < .2) { bush(k, by(p, u + 1.6, 7, SILL), 2, 5 + luck * 12); continue; }
    if (luck > .9) continue;
    k.box(p, [u, u + 3], [4.4, 10.6], [SILL + 2, SILL + 3], luck < .6 ? SEAT : WORN, luck < .6 ? SEAT : WORN, true), k.box(p, [u, u + .7], [4.4, 10.6], [SILL + 3, SILL + 8], luck < .6 ? SEAT : WORN);
  }
}
// The roof: sheets on ribs, moss over most of it, a few sheets gone, and all that has settled up there.
const arch = u => [[W + .2, EAVES + .7], [W - 1.4, EAVES + 2.6], [W - 5, TOP - .7], [0, TOP], [-W + 5, TOP - .7], [-W + 1.4, EAVES + 2.6], [-W - .2, EAVES + .7]].map(([v, h]) => [u, v, h]);
function roof(k, seed, from, to, gone) {
  const many = Math.round((to - from) / 4.6), step = (to - from) / many, U = i => from + i * step;
  for (let i = 0; i < many; i++) k.loft(at, [arch(U(i)), arch(U(i + 1))], (_, m) => gone?.(U(i) + step / 2, m) ? null : dice(seed, 'sheet', floor(i / 3), floor(m / 2)) < .6 ? LEAVES : dice(seed, 'bare', floor(i / 2)) < .6 ? ROOF : RUSTS[floor(dice(seed, floor(i / 2)) * 3)]);
  for (let i = 0; i <= many; i += 4) { const a = arch(U(i)); for (let m = 1; m < a.length; m++) k.bar(at, a[m - 1].map((v, c) => v + (c === 2 ? .15 : 0)), a[m].map((v, c) => v + (c === 2 ? .15 : 0)), .7, RUSTS[2]); }
  for (let i = 0; i < many; i++) {
    const u = U(i) + step / 2, luck = dice(seed, 'up', i), v = (dice(seed, 'v', i) - .5) * 12;
    if (gone?.(u, 2) || gone?.(u, 3)) continue;
    if (luck < .34) bush(k, by(at, u, v, TOP - .9), 1.8 + luck * 3, 2.6 + luck * 6);
    else if (luck < .6) for (const o of [-1.2, .4, 1.6]) k.face([[u + o - 2, v - o, TOP - .8], [u + o + 2, v + o + 1, TOP - .8], [u + o + 2, v + o + 1, TOP + 3], [u + o - 2, v - o, TOP + 3]].map(at), STRAW);
  }
}
// One end of a coach that another hangs on: a wall with a doorway, the rags of the bellows, a ladder, and a coupling with a chain.
function closed(k, e, seed) {
  const q = ([u, v, h]) => at([u * e, v, h]);
  for (const s of [1, -1]) k.box(q, [L - 1, L], [s > 0 ? 3.4 : -W + .8, s > 0 ? W - .8 : -3.4], [SILL - 1, EAVES + 1], s > 0 ? WORN_OFF : RUSTS[2]);
  k.box(q, [L - 1, L], [-3.4, 3.4], [HIGH, EAVES + 1], BARE), k.box(q, [L - 2.4, L - 1.6], [-3.4, 3.4], [SILL, HIGH], DARK);
  k.face([[W - 1, EAVES + 1], [-W + 1, EAVES + 1], [-W + 5, TOP - .8], [W - 5, TOP - .8]].map(([v, h]) => q([L - .6, v, h])), RUSTS[1]);
  for (const s of [1, -1]) k.box(q, [L, L + 1.1], [s * 4 - .7, s * 4 + .7], [SILL - .6, HIGH + 1], SOOT), dice(seed, e, s) < .7 && curtain(k, ([a, b, h]) => q([L + 1.5, a, h]), s * 6 - 2, s * 6 + 2, 0, EAVES + 1, 9);
  k.box(q, [L, L + 1.1], [-4.7, 4.7], [HIGH + 1, HIGH + 2.4], SOOT);
  for (let h = 9; h < 24; h += 2.4) k.bar(q, [L + .6, 8, h], [L + .6, 10.6, h], .4, IRON);
  for (const v of [8, 10.6]) k.bar(q, [L + .6, v, 8], [L + .6, v, 24], .45, IRON);
  k.bar(q, [L - 3, 0, 6.4], [L + 1.8, 0, 6.4], 1.8, SOOT), k.box(q, [L + .6, L + 1.8], [-1.4, 1.4], [5.4, 7.4], IRON, IRON, true);
  k.bar(q, [L, 3.4, 7], [L + 1.2, 3.8, 4.4], .5, SOOT), k.bar(q, [L, -3.4, 7], [L + 1.2, -3, 4.8], .5, SOOT);
}
// The end with a cab, and its nose: one pane boarded up, a lamp that burns next to one that's out, and a plough welded together from what lay about.
function nose(k, e, seed) {
  const q = ([u, v, h]) => at([u * e, v, h]), A = 27, B = 35.6, C = 31.4, slope = (v, t, off = 0) => q([B - (B - C) * t + off, v, 16 + 10.6 * t + off * .4]), quad = (l, r, lo, hi, off, ink) => k.face([slope(l, lo, off), slope(r, lo, off), slope(r, hi, off), slope(l, hi, off)], ink, q([A, 0, 18]));
  const four = (u, U, w, h) => [[u, -w, h], [U, -w, h], [U, w, h], [u, w, h]].map(q);
  k.hexa(four(A, B - 1.4, W - .6, SILL - 2), four(A, B, W, 11), PAINT, RUSTS[0], true), k.hexa(four(A, B, W, 11), four(A, B, W, 13), BAND), k.hexa(four(A, B, W, 13), four(A, B, W, 16), RUSTS[1]), k.hexa(four(A, B, W, 16), four(A, C, W - 1.2, 26.6), PAINT, ROOF), k.hexa(four(A, C + .4, W - .8, 26.6), four(A, C - 1.6, W - 5, TOP - .1), LEAVES, LEAVES);
  quad(-9.6, -.7, .1, .86, .35, DARK), quad(-9.2, -1.1, .16, .8, .75, GLASS), quad(.7, 9.6, .1, .86, .35, DARK);
  for (const [t, a] of [[.2, .05], [.42, -.03], [.64, .04]]) k.face([slope(.4, t - a, .9), slope(9.9, t + a, .9), slope(9.9, t + a + .17, .9), slope(.4, t - a + .17, .9)], t > .5 ? PLY : BOARD, q([A, 0, 18]));
  for (const [v, w] of [[-10, 1], [0, 1.1], [10, 1]]) k.bar(q, [B + .4, v, 16.6], [C + .5, v, 26], w, RUSTS[2]);
  k.bar(q, [B + 1, -8, 17], [C + 2.7, -4, 23], .4, DARK), k.bar(q, [B + .5, -10, 16.7], [B + .5, 10, 16.7], 1, RUSTS[2]);
  for (const s of [1, -1]) {
    // Lamps, in rings: one burns
    const t = turned(q, B - .2, s * 8, 12.2, 0, -PI / 2);
    k.lathe(t, [[2.3, 0], [2.3, 1.1], [1.7, 1.3]], 10, IRON), k.lathe(t, [[1.7, 1.2], [.05, 1.2]], 10, s > 0 ? e > 0 ? WARM : TAIL : DARK);
    k.box(by(q, B, s * 4.2, 0), [0, .5], [-1.2, 1.2], [11.2, 12.8], s > 0 ? STEEL : RUSTS[2]);
    const p = ([u, v, h]) => q([u, v * s, h]);
    k.box(p, [28.4, 31.6], [W - .1, W + .4], [9, 23], TEAL), k.box(p, [28.9, 31.1], [W + .4, W + .9], [17, 21.6], s > 0 ? GLASS : BOARD), k.bar(p, [27.9, W + .8, 10], [27.9, W + .8, 19], .45, BARE), k.bar(p, [32.2, W + .8, 10], [32.2, W + .8, 19], .45, BARE);
    for (const h of [3, 6]) k.box(p, [28.4, 31.6], [W - 1, W + 1], [h, h + .6], IRON, STEEL, true);
    // The plough
    k.hexa([[B - 1, 0, 1], [B + 1.6, 0, 1], [B - .6, W - 1, 1], [B - 2.8, W - 1, 1]].map(p), [[B - 1, 0, 7.6], [B - .2, 0, 7.6], [B - 1.4, W - 1, 6.4], [B - 2.8, W - 1, 6.4]].map(p), s > 0 ? [142, 112, 48, RUST] : RUSTS[2], IRON, true);
    for (const v of [2.6, 5.6, 8.4]) k.bar(p, [B + 1.5 - v * .19, v, 1.2], [B + .3 - v * .1, v, 7.6], .8, IRON);
    curtain(k, p, 27.4, 34, W + 1.6, 24.4, 6 + dice(seed, s) * 7);
  }
  k.box(by(q, B, 0, 0), [0, .7], [-2.6, 2.6], [13.6, 15.4], DARK), k.box(by(q, B, 0, 0), [.7, 1], [-2, 1.2], [14, 15], WARM);
  // A road sign that keeps a hole shut, rags on a line, and a horn
  k.lathe(turned(q, B + .1, -1.6, 10, 0, -PI / 2), [[2.4, 0], [2.4, .6], [.05, .6]], 8, [160, 60, 48, RUST]);
  [[-9, TARP], [-5, WORN], [-1, [176, 164, 134, CLOTH]], [3, [92, 106, 66, CLOTH]], [7, WORN]].forEach(([v, ink], i) => k.face([slope(v, 1.02, 1.4), slope(v + 2.6, 1.02, 1.4), slope(v + 2.4, .86 - i % 2 * .05, 1.7), slope(v + .2, .86, 1.7)], ink));
  k.lathe(turned(q, C - 2, 5, TOP - .2, 0, -PI / 2), [[.5, 0], [.6, 2.4], [1.4, 4]], 8, IRON), k.lathe(turned(q, C - 2, 6.8, TOP - .2, 0, -PI / 2), [[.4, 0], [.5, 1.6], [1.1, 3]], 8, IRON);
}
// What hangs under the floor.
function below(k, seed) {
  for (const s of [1, -1]) {
    const p = side(s);
    k.box(p, [-L + 1, L - 1], [W - 2.2, W - 1], [SILL - 2.4, SILL - 1], RUSTS[2], IRON, true);
    k.box(p, [-10, -3], [5, 10.6], [2.6, 6.4], RUSTS[0], IRON, true), k.box(p, [4, 7.4], [6, 10.4], [3.2, 6.2], RUSTS[1], IRON, true);
    for (let u = -9; u < 10; u += 4.6) if (dice(seed, 'cable', s, floor(u)) < .75) k.bar(p, [u, 10.8, 6.2], [u + 1.8, 10.9, 3.8], .35, DARK), k.bar(p, [u + 1.8, 10.9, 3.8], [u + 4, 10.8, 6.2], .35, DARK);
    for (const u of [-13, 8.4]) curtain(k, p, u, u + 5, 11.6, SILL - 1, 3 + dice(seed, s, u) * 3);
  }
  k.lathe(turned(at, 6, -3, 4.2, 0, PI / 2), [[.1, -5], [2, -4.6], [2.2, 0], [2, 4.6], [.1, 5]], 9, RUSTS[0]);
}
function coach(kind) {
  const seed = `coach ${kind}`, from = kind < 0 ? -27 : -L, to = kind > 0 ? 27 : L;
  // The middle ones lost a part of their roof and one side of it, and a tree has made use of that.
  const gone = kind ? (u, m) => m === 1 && u * kind > -24 && u * kind < -15 : (u, m) => m > 1 && m < 5 && u > -15 && u < 3, torn = kind ? null : (u, s) => s > 0 && u > -15 && u < 2;
  return (mesh, n) => {
    const k = kit(mesh, 0, FINE);
    for (const u of [-23, 23]) bogie(k, u, n);
    below(k, seed), inside(k, seed, from, to);
    for (const s of [1, -1]) wall(k, s, seed, from, to, torn);
    roof(k, seed, from, to, gone);
    for (const e of [1, -1]) e === kind ? nose(k, e, seed) : closed(k, e, seed);
    if (!kind) {
      const p = by(at, -6, 2, SILL);
      k.limb(p, [0, 0, 24], [1, 1, 0], .7, 1.5, [92, 72, 52, PLANK]), k.limb(p, [4, 3, 28], [0, 0, 16], .3, .8, [92, 72, 52, PLANK]), k.limb(p, [-5, -2, 27], [0, 0, 18], .3, .8, [92, 72, 52, PLANK]);
      for (const [a, b, h, r] of [[0, 0, 21, 5.4], [4.6, 3, 24, 4], [-5.4, -2, 23.4, 4.2], [0, 1, 26, 3.6]]) k.lathe(by(p, a, b, h), [[r * .5, 0], [r, r * .5], [r * .8, r * 1.1], [.2, r * 1.5]], 8, LEAVES, a);
      // A tarpaulin over what else is open, tied down
      k.sheet(at, [[4, -W - .4, 24.4], [17, -W - .4, 24.4], [17, 0, TOP + .9], [4, 0, TOP + .9]], .3, TARP), k.sheet(at, [[4, 0, TOP + .9], [17, 0, TOP + .9], [17, 10, 27], [4, 10, 27]], .3, TARP);
      for (const u of [4.6, 10, 16.4]) k.bar(at, [u, -W - .5, 24.4], [u + .5, -W - .7, 19], .3, [170, 156, 120, PLAIN]);
    } else {
      // Boxes that held machines, a bent arm for the wire, and what somebody carries along up there
      k.box(at, [-kind * 4 - 5, -kind * 4 + 5], [-5, 5], [TOP - .8, TOP + 2], RUSTS[0], ROOF), k.lathe(by(at, -kind * 4, 0), [[3, TOP + 2], [3, TOP + 2.7], [.1, TOP + 2.7]], 9, SOOT);
      for (const v of [-4, 4]) k.bar(at, [kind * 10, v, TOP - .6], [kind * 15, v * .7, TOP + 4.4], .7, IRON), k.bar(at, [kind * 15, v * .7, TOP + 4.4], [kind * 8, v * .8, TOP + 6], .6, IRON);
      k.bar(at, [kind * 8, -7, TOP + 6.2], [kind * 8.6, 7, TOP + 5.2], .8, SOOT);
      k.box(at, [-kind * 16 - 3, -kind * 16 + 3], [-3, 2.4], [TOP - 1, TOP + 2.4], BOARD), k.box(at, [-kind * 16 - 2, -kind * 16 + 1], [-2, 2], [TOP + 2.4, TOP + 4], WORN);
    }
  };
}
const solid = kind => ({many: 4, long: 2 * PI / HOLES * R / FINE / 16 / 4, build: coach(kind)});
export const FRONT = solid(1), MIDDLE = solid(0), BACK = solid(-1);
