// The island tram as the ride shows it, close enough to look in through its windows: teak and turquoise paint with gold lines, open at the sides, brass lamps, benches of slats, flowers along its eaves. It's as large as what
// train.js carves for the map, told in thirds of those units: u to the front, v to the side and h up from the rail.
import {dice as roll} from '../../dice.js';
import {by, kit, turned} from '../../kit.js';
import {MADE} from './skins.js';

const {PI, abs, cos, floor, max, min, sin} = Math, {PLAIN, TEAK, THATCH, GOLD, IVY, LAMP, PANES, CLOTH, STRIPES, LEAFY, PAINT} = MADE, FINE = 3, dice = (...what) => roll(what.join(' '));
const at = ([u, v, h]) => [u / 16 / FINE, v / 16 / FINE, h / 16 / FINE], side = s => ([u, v, h]) => at([u, v * s, h]);
const TEAL = [44, 148, 146, PAINT], DEEP = [26, 104, 112, PAINT], CREAM = [246, 234, 204, PAINT], WOOD = [158, 96, 56, TEAK], DARKWOOD = [104, 62, 40, TEAK], PALE = [206, 158, 102, TEAK], BRASS = [224, 174, 78, PLAIN], IRON = [66, 62, 70, PLAIN], DARK = [36, 32, 38, PLAIN], STEEL = [186, 188, 190, PLAIN];
const ROOF = [240, 228, 200, CLOTH], GLASS = [80, 120, 130, PANES], LIGHT = [255, 210, 124, LAMP], TAIL = [236, 84, 62, LAMP], RED = [214, 54, 58, IVY], GREEN = [74, 132, 60, IVY], CORAL = [226, 108, 84, PAINT], SEAT = [214, 96, 74, STRIPES];
const L = 36.4, W = 12, SILL = 8.4, LOW = 14, HIGH = 21.8, EAVES = 24, TOP = 27.6, R = 4.4, HOLES = 5;  // half as long and as wide as it is, how high its floor, windows and roof are, and its wheels

// Two axles in a frame with springs, on wheels with spokes that turn by a part of the way from one to the next.
function bogie(k, u0, n) {
  const turn = -n / 4 * 2 * PI / HOLES;
  for (const s of [1, -1]) {
    const p = side(s);
    for (const e of [-6.6, 6.6]) {
      const w = ([a, b, h]) => p([u0 + e + a, 9 + h, R + b]);
      k.lathe(w, [[R + .5, -.8], [R + .5, 0], [R, .1], [R, 1.2], [R - .8, 1.3], [R - .9, .7], [1.5, .7], [1.3, 1.9], [.1, 1.9]], 12, m => m === 3 ? STEEL : m < 5 ? IRON : m < 6 ? DEEP : BRASS);
      for (let i = 0; i < HOLES; i++) { const a = turn + i * 2 * PI / HOLES, [c, d] = [cos(a) * 2.5, sin(a) * 2.5]; k.lathe(([x, y, h]) => w([c + x, d + y, h]), [[.75, .95], [.05, .95]], 6, DARK); }
      k.box(p, [u0 + e - 1.6, u0 + e + 1.6], [10.7, 12], [R - 1.3, R + 1.7], IRON, BRASS, true);
      for (const o of [-1.9, 1.9]) k.bar(p, [u0 + e + o, 11.2, R + 1], [u0 + e + o, 11.2, 7.6], 1, DARK);
    }
    k.hexa([[-11, 10.6], [11, 10.6], [11, 11.8], [-11, 11.8]].map(([a, v]) => p([u0 + a, v, 4.9])), [[-8, 10.6], [8, 10.6], [8, 11.8], [-8, 11.8]].map(([a, v]) => p([u0 + a, v, 6.6])), DEEP, IRON, true);
    for (const o of [-1.3, 0, 1.3]) k.lathe(by(p, u0 + o * 1.5, 11.2, 0), [[.9, 6.2], [.6, 6.9], [.9, 7.6]], 6, DARK);
  }
  for (const e of [-6.6, 6.6]) k.bar(at, [u0 + e, -9, R], [u0 + e, 9, R], 1.7, IRON);
}
// A garland along the eaves: leaves with flowers among them, each of five petals.
function garland(k, p, u, U, v, z, seed) {
  for (let a = u, n = 0; a < U - 1; a += 6, n++) {
    const b = min(U, a + 6), sag = f => z - 1.7 * sin(f * PI), N = 4;
    for (let i = 0; i < N; i++) { const [e, f] = [i / N, (i + 1) / N], x = a + (b - a) * e, X = a + (b - a) * f; k.face([[x, v, sag(e) - 1.5], [X, v, sag(f) - 1.5], [X, v, sag(f) + .5], [x, v, sag(e) + .5]].map(p), GREEN); }
    for (const [f, o] of [[0, 1.15], [.5, .95]]) { const ink = dice(seed, n, f) < .6 ? [224, 52, 60, PLAIN] : [248, 196, 70, PLAIN], c = by(p, a + (b - a) * f, v + .3, sag(f) - .4); k.lathe(([x, y, h]) => c([x, h, y]), [[o, 0], [o * .5, .25], [.05, .1]], 5, m => m ? [250, 226, 120, PLAIN] : ink, n); }
  }
}
// One side from the floor to the roof, a bay at a time: a panel with a gold line, a window between posts of teak with a blind halfway down some of them, and doorways with brass rails.
function wall(k, s, seed, from, to) {
  const p = side(s), luck = (...what) => dice(seed, s, ...what), STEP = 7.2, many = Math.round((to - from) / STEP), wide = (to - from) / many;
  for (let i = 0; i < many; i++) {
    const u = from + i * wide, U = u + wide, door = i === 2 || i === many - 3;
    if (door) {
      k.box(p, [u, U], [W - .6, W + 1.6], [SILL - 1.6, SILL - .7], WOOD, PALE, true), k.box(p, [u + 1, U - 1], [W + .2, W + 2.4], [SILL - 4, SILL - 3.2], WOOD, PALE, true);
      for (const q of [u + .5, U - .5]) k.bar(p, [q, W + .3, SILL - .6], [q, W + .3, HIGH + 1], .55, BRASS), k.box(p, [q - .5, q + .5], [W - .9, W - .1], [SILL - 1, EAVES], WOOD);
      k.box(p, [u, U], [W - .8, W], [HIGH + .4, EAVES], CREAM);
      continue;
    }
    k.box(p, [u, U], [W - .8, W], [SILL + .6, LOW - .7], TEAL), k.box(p, [u, U], [W - .8, W + .1], [SILL - 1, SILL + .6], DEEP, IRON, true), k.box(p, [u, U], [W - .9, W + .35], [LOW - .7, LOW], WOOD, PALE, true);
    for (const [a, A, h, H] of [[u + .7, U - .7, SILL + 1.2, SILL + 1.5], [u + .7, U - .7, LOW - 1.6, LOW - 1.3], [u + .7, u + 1, SILL + 1.5, LOW - 1.6], [U - 1, U - .7, SILL + 1.5, LOW - 1.6]]) k.box(p, [a, A], [W, W + .12], [h, H], BRASS);
    k.box(p, [u, U], [W - .8, W], [HIGH, EAVES], CREAM), k.box(p, [u, U], [W, W + .14], [HIGH + .2, HIGH + .6], BRASS);
    for (const q of [u, U - .7]) k.box(p, [q, q + .7], [W - .8, W + .1], [LOW, HIGH], WOOD);
    for (const [q, e] of [[u + .7, 1], [U - .7, -1]]) k.face([[q, W - .2, HIGH], [q + e * 1.6, W - .2, HIGH], [q, W - .2, HIGH - 1.6], [q, W - .2, HIGH - 1.6]].map(p), WOOD);  // its upper corners are round
    const pane = luck('pane', i);
    if (pane < .3) k.box(p, [u + .7, U - .7], [W - .5, W - .35], [HIGH - 3 - pane * 8, HIGH], SEAT);
    else if (pane < .5) k.box(p, [u + .7, U - .7], [W - .5, W - .35], [LOW, LOW + 3.8], GLASS);
    if (i % 2) k.lathe(by(p, u + wide / 2, W - 2.4, HIGH - 2.6), [[.5, 0], [1, .5], [1, 1.5], [.4, 2.1]], 7, LIGHT);
  }
  garland(k, p, from + .5, to - .5, W + 1, EAVES - .2, `${seed} ${s}`);
}
function inside(k, seed, from, to) {
  k.box(at, [from, to], [-W + .8, W - .8], [SILL - 1, SILL], IRON, PALE, true);
  for (let u = from + 3.4; u < to - 4; u += 7.2) for (const s of [1, -1]) {
    const p = side(s);
    k.box(p, [u, u + 3.2], [4, 10.8], [SILL + 2.2, SILL + 2.9], PALE, PALE, true), k.box(p, [u, u + .6], [4, 10.8], [SILL + 2.9, SILL + 8], WOOD); for (const v of [4.4, 10.2]) k.box(p, [u + .4, u + 2.8], [v, v + .5], [SILL, SILL + 2.2], BRASS);
    if (dice(seed, 'on', floor(u), s) < .4) {  // somebody sits there
      const c = [[236, 120, 84], [88, 150, 200], [244, 196, 90], [120, 176, 120]][floor(dice(seed, 'shirt', floor(u), s) * 4)], f = [[224, 172, 132], [150, 98, 70], [196, 140, 100]][floor(dice(seed, 'skin', floor(u), s) * 3)], t = by(p, u + 1.8, 7.4, SILL + 2.9);
      k.hexa([[-.9, -1.6, 0], [.9, -1.6, 0], [.9, 1.6, 0], [-.9, 1.6, 0]].map(t), [[-.8, -1.9, 4], [.7, -1.9, 4], [.7, 1.9, 4], [-.8, 1.9, 4]].map(t), [...c, STRIPES]), k.box(t, [-.9, .9], [-.9, .9], [4.2, 6.2], [...f, PLAIN]), k.lathe(t, [[2.1, 6], [2.1, 6.3], [1, 6.4], [.9, 7.3], [.1, 7.4]], 9, [226, 192, 124, PLAIN]);
    }
  }
}
// The roof: canvas over an arch, and along its middle a raised part with small windows that light comes in by.
const arch = u => [[W + 1.2, EAVES - .2], [W - .8, EAVES + 1.3], [W - 5, TOP - .9], [0, TOP], [-W + 5, TOP - .9], [-W + .8, EAVES + 1.3], [-W - 1.2, EAVES - .2]].map(([v, h]) => [u, v, h]);
function roof(k, from, to) {
  const many = Math.round((to - from) / 9), step = (to - from) / many, a = max(from + 5, -L + 5), b = min(to - 5, L - 5);
  for (let i = 0; i < many; i++) k.loft(at, [arch(from + i * step), arch(from + (i + 1) * step)], () => ROOF);
  for (const s of [1, -1]) k.box(side(s), [from, to], [W - .6, W + 1.3], [EAVES - .7, EAVES], CORAL, CORAL, true);
  k.box(at, [a, b], [-5, 5], [TOP - 1.2, TOP + 2.4], WOOD); for (const s of [1, -1]) k.box(side(s), [a + .6, b - .6], [5, 5.2], [TOP - .2, TOP + 1.9], LIGHT);
  k.loft(at, [a - .8, b + .8].map(u => [[6, TOP + 2.3], [3.6, TOP + 3.6], [0, TOP + 4.1], [-3.6, TOP + 3.6], [-6, TOP + 2.3]].map(([v, h]) => [u, v, h])), () => TEAL, CORAL);
  k.box(at, [a - .8, b + .8], [-6, 6], [TOP + 2, TOP + 2.4], CORAL, CORAL, true);
}
// One end of a coach that another hangs on: a wall with a doorway, bellows, and a coupling.
function closed(k, e) {
  const q = ([u, v, h]) => at([u * e, v, h]);
  for (const s of [1, -1]) k.box(q, [L - 1, L], [s > 0 ? 3.4 : -W + .8, s > 0 ? W - .8 : -3.4], [SILL - 1, LOW], TEAL), k.box(q, [L - 1, L], [s > 0 ? 3.4 : -W + .8, s > 0 ? W - .8 : -3.4], [LOW, EAVES + 1], CREAM), k.box(q, [L, L + .2], [s * 7.6 - 2.4, s * 7.6 + 2.4], [LOW + 1, HIGH - .6], GLASS);
  k.box(q, [L - 1, L], [-3.4, 3.4], [HIGH, EAVES + 1], CREAM), k.face([[W - 1, EAVES + 1], [-W + 1, EAVES + 1], [-W + 5, TOP - .8], [W - 5, TOP - .8]].map(([v, h]) => q([L - .4, v, h])), CREAM);
  for (const s of [1, -1]) k.box(q, [L, L + 1.1], [s * 4 - .7, s * 4 + .7], [SILL - .6, HIGH + 1], DARKWOOD); k.box(q, [L, L + 1.1], [-4.7, 4.7], [HIGH + 1, HIGH + 2.4], DARKWOOD);
  k.bar(q, [L - 3, 0, 6.4], [L + 1.8, 0, 6.4], 1.8, IRON), k.box(q, [L + .6, L + 1.8], [-1.4, 1.4], [5.4, 7.4], IRON, IRON, true);
}
// The end with the cab: a round front of teak with three windows under a striped awning, a great brass lamp with a wreath round it, and a fender of slats.
function nose(k, e, seed) {
  const q = ([u, v, h]) => at([u * e, v, h]), rib = (h, o = 0) => [[27, W], [31.4, W - .6], [34.6, 8], [36, 3.4], [36, -3.4], [34.6, -8], [31.4, -W + .6], [27, -W]].map(([u, v]) => [u + o, v * (1 + o * .02), h]), band = (h, H, ink, o = 0, skip = () => false) => { const [a, b] = [rib(h, o), rib(H, o)]; for (let i = 1; i < a.length; i++) if (!skip(i)) k.face([a[i - 1], a[i], b[i], b[i - 1]].map(q), ink, q([27, 0, (h + H) / 2])); };
  band(SILL - 2, SILL + .6, DEEP), band(SILL + .6, LOW - .7, TEAL), band(LOW - .7, LOW, WOOD, .3), band(LOW, LOW + .7, WOOD), band(HIGH, EAVES, CREAM), band(EAVES, EAVES + 1, CORAL, .6), band(SILL + 1.3, SILL + 1.6, BRASS, .15), band(LOW - 1.6, LOW - 1.3, BRASS, .15), band(LOW + .7, HIGH, GLASS, -.2, i => i === 1 || i === 7), band(LOW, HIGH, WOOD, 0, i => i > 1 && i < 7);
  for (const i of [1, 2, 3, 4, 5, 6]) { const [u, v] = rib(0)[i]; k.bar(q, [u, v, LOW], [u, v, HIGH], .9, WOOD); }
  const top = rib(EAVES + 1, .6), high = [[27, W - 1, EAVES + 2], [30, 9, TOP - 1.4], [32, 6, TOP - .7], [33, 2.6, TOP - .2], [33, -2.6, TOP - .2], [32, -6, TOP - .7], [30, -9, TOP - 1.4], [27, -W + 1, EAVES + 2]];
  for (let i = 1; i < 8; i++) k.face([top[i - 1], top[i], high[i], high[i - 1]].map(q), ROOF, q([27, 0, 20])); for (let i = 1; i < 4; i++) k.face([high[i - 1], high[i], high[7 - i], high[8 - i]].map(q), ROOF, q([27, 0, 20])); k.face([[24, W - 1, EAVES + 1.4], [27, W - 1, EAVES + 2], [27, -W + 1, EAVES + 2], [24, -W + 1, EAVES + 1.4]].map(q), ROOF, q([26, 0, 10]));
  // The awning over the windows, lamps, and the name board
  for (let i = 0; i < 9; i++) { const v = -8.1 + i * 1.8, f = x => 36.2 - max(0, abs(x) - 3.4) * .3; k.face([[f(v) + .2, v, HIGH + .9], [f(v + 1.8) + .2, v + 1.8, HIGH + .9], [f(v + 1.8) + 2.8, v + 1.8, HIGH - .9], [f(v) + 2.8, v, HIGH - .9]].map(q), i % 2 ? [248, 240, 218, CLOTH] : [218, 76, 66, CLOTH]); }
  const lamp = turned(q, 36, 0, 11, 0, -PI / 2); k.lathe(lamp, [[2.1, 0], [2.4, 1.6], [2.4, 2.2], [1.9, 2.3]], 12, BRASS), k.lathe(lamp, [[1.9, 2.2], [.05, 2.4]], 12, e > 0 ? LIGHT : TAIL);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, c = by(q, 36.4, cos(a) * 3.3, 11 + sin(a) * 3.3); k.lathe(([x, y, h]) => c([h, x, y]), [[1, 0], [.5, .4], [.05, .3]], 5, i % 3 ? [72, 130, 60, LEAFY] : i % 2 ? [224, 52, 60, PLAIN] : [248, 196, 70, PLAIN], i); }
  for (const s of [1, -1]) k.lathe(turned(q, 34.6, s * 8.6, SILL - .2, s * .5, -PI / 2), [[1.1, 0], [1.2, .8], [.9, 1]], 9, BRASS), k.lathe(turned(q, 35.4, s * 9, SILL - .2, s * .5, -PI / 2), [[.9, .2], [.05, .3]], 9, e > 0 ? LIGHT : TAIL);
  k.box(q, [35.4, 36.9], [-5, 5], [EAVES + .6, EAVES + 2.8], DARKWOOD, WOOD), k.box(q, [36.9, 37.05], [-4.5, 4.5], [EAVES + 1, EAVES + 2.4], LIGHT);
  for (let i = -5; i <= 5; i++) { const v = i * 1.9, u = 37 - abs(v) * .3; k.bar(q, [u + 2, v, 1.3], [u - 1.6, v * .94, 7], .9, PALE); } for (const [h, o] of [[1.4, 2], [6.6, -1.4]]) k.bar(q, [37 + o, 0, h], [37 + o - 2.9, 9.8, h], 1, WOOD), k.bar(q, [37 + o, 0, h], [37 + o - 2.9, -9.8, h], 1, WOOD);
  k.lathe(by(q, 30, 0), [[.9, TOP - .6], [1.3, TOP + .6], [1.5, TOP + 2], [.1, TOP + 2.6]], 9, BRASS);  // its bell
  for (const s of [1, -1]) { const p = ([u, v, h]) => q([u, v * s, h]); k.bar(p, [27.6, W + .5, SILL], [27.6, W + .5, HIGH], .5, BRASS); garland(k, p, 27.4, 31.4, W + .8, EAVES - .2, `${seed} nose ${s}`); }
}
function coach(kind) {
  const seed = `tram ${kind}`, from = kind < 0 ? -27 : -L, to = kind > 0 ? 27 : L;
  return (mesh, n) => {
    const k = kit(mesh, 0, FINE);
    for (const u of [-23, 23]) bogie(k, u, n);
    for (const s of [1, -1]) k.box(side(s), [-L + 1, L - 1], [W - 2.2, W - 1], [SILL - 2.4, SILL - 1], DARKWOOD, IRON, true), k.box(side(s), [-8, 6], [5, 10.4], [3, 6.4], DEEP, IRON, true), wall(k, s, seed, from, to);
    inside(k, seed, from, to), roof(k, from, to);
    for (const e of [1, -1]) e === kind ? nose(k, e, seed) : closed(k, e);
    // What goes along on the roof: surfboards and cases, tied down
    if (!kind) { for (const [v, c] of [[-2.6, [236, 150, 66]], [0, [248, 240, 218]], [2.6, [92, 156, 214]]]) for (const [a, b, A, B, x, X] of [[-15, -9, .2, 1.2, 0, 0], [-9, 3, 1.2, 1.2, 0, 0], [3, 9, 1.2, .2, 0, 0]]) k.hexa([[a, v - A, TOP + 4.5], [b, v - B, TOP + 4.5], [b, v + B, TOP + 4.5], [a, v + A, TOP + 4.5]].map(at), [[a, v - A, TOP + 5.1], [b, v - B, TOP + 5.1], [b, v + B, TOP + 5.1], [a, v + A, TOP + 5.1]].map(at), [...c, PLAIN]); for (const u of [-8, 2]) k.box(at, [u, u + .5], [-4.4, 4.4], [TOP + 5.1, TOP + 5.3], DARK); k.box(at, [14, 18], [-2.6, 2], [TOP + 4, TOP + 7], [150, 88, 52, TEAK]), k.box(at, [19, 22], [-1.6, 2.4], [TOP + 4, TOP + 6.2], TEAL); }
  };
}
const solid = kind => ({many: 4, long: 2 * PI / HOLES * R / FINE / 16 / 4, build: coach(kind)});
export const FRONT = solid(1), MIDDLE = solid(0), BACK = solid(-1);
