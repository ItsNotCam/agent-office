// The seaplane as the ride shows it, close enough to see its rivets: an old flying post van, cream with coral stripes and turquoise ends, on two floats. Told in quarters of the units of plane.js, which has its parts for the
// map: u to the front, v to the right and h up.
import {by, kit, turned} from '../../kit.js';
import {MADE} from './skins.js';

const {PI, cos, sin} = Math, {PLAIN, TEAK, LAMP, PANES, CLOTH, LEAFY, PAINT, STRIPES} = MADE, FINE = 4;
const at = ([u, v, h]) => [u / 16 / FINE, v / 16 / FINE, h / 16 / FINE], side = s => ([u, v, h]) => at([u, v * s, h]);
const CREAM = [246, 240, 224, PAINT], PALE = [226, 216, 196, PAINT], CORAL = [232, 108, 86, PAINT], TEAL = [48, 156, 152, PAINT], DEEP = [30, 110, 116, PAINT], WOOD = [150, 92, 54, TEAK], STEEL = [178, 182, 186, PLAIN], IRON = [92, 92, 98, PLAIN], DARK = [38, 36, 42, PLAIN], BRASS = [222, 172, 78, PLAIN], HIDE = [132, 74, 46, CLOTH], GLASS = [110, 160, 170, PANES], ROPE = [214, 190, 140, PLAIN], SKIN = [196, 140, 100, PLAIN], RED = [222, 52, 60, PLAIN], GOLD = [250, 200, 74, PLAIN], LEAF = [66, 130, 62, PLAIN], TAIL = [255, 84, 66, LAMP], WARM = [255, 214, 130, LAMP];
const TIP = 30;

// The body from tail to nose: how wide and high it is to either side of its middle, and how high that is.
const BODY = [[-31, 1.2, 1.6, 3.6], [-24, 2.8, 3.2, 2.5], [-16, 4.6, 5, 1.2], [-9, 6, 6.4, .4], [4, 6.8, 7.2, 0], [12, 6.7, 7, 0], [18, 6.4, 6.6, 0]];
const ring = ([u, w, h, mid]) => Array.from({length: 13}, (_, n) => { const a = n / 12 * 2 * PI - PI / 2; return [u, cos(a) * w, mid + sin(a) * h]; });
function hull(k) {
  k.loft(at, BODY.map(ring), (n, m) => n === 3 && m > 3 && m < 8 ? null : m === 2 || m === 9 ? CORAL : m < 2 || m > 9 ? TEAL : n % 2 ? CREAM : PALE, CREAM);
  for (const [u, w, h, mid] of BODY.slice(1)) { const r = ring([u, w + .06, h + .06, mid]); for (let m = 0; m < 12; m++) if (u !== -9 && u !== 4 || m < 4 || m > 7) k.bar(at, r[m], r[m + 1], .25, PALE); }
  for (const s of [1, -1]) {
    const p = side(s);
    for (const u of [-13.4, 7, 11.4]) k.lathe(([x, y, h]) => p([u + x, (u < 0 ? 5.1 : 6.5) + h, 2 + y]), [[1.5, 0], [1.5, .6], [1.1, .7], [1.1, .4], [.05, .4]], 11, m => m > 2 ? GLASS : BRASS);  // portholes
    k.box(p, [-6.6, -.4], [6.3, 6.9], [-4, 1], PALE, BRASS, true), k.box(p, [-1.8, -1], [6.9, 7.3], [-1.6, -1], BRASS);  // the door for the post
  }
}
// A round engine with its nine pots, in a ring of turquoise.
function engine(k) {
  const t = turned(at, 18, 0, 0, 0, -PI / 2);
  k.lathe(t, [[6.6, 0], [7.2, 1.2], [7.3, 6], [6.5, 8.2], [5.4, 8.2], [5.6, 2.4], [.1, 2.4]], 16, m => m < 1 ? CORAL : m < 3 ? TEAL : m < 4 ? BRASS : DARK);
  for (let n = 0; n < 9; n++) { const a = n * 2 * PI / 9, c = cos(a), s = sin(a), p = ([x, y, h]) => at([24 + x, y * c + h * s, h * c - y * s]); k.lathe(p, [[.9, 1.8], [.9, 5]], 6, IRON); for (const h of [2.6, 3.6, 4.6]) k.lathe(p, [[.9, h], [1.3, h], [1.3, h + .35]], 6, STEEL); }
  k.lathe(t, [[2.2, 2.4], [2, 8], [1.2, 11.4]], 10, STEEL);
  for (const s of [1, -1]) k.bar(side(s), [20, 6.6, -4.2], [12, 7.6, -5], 1.4, BRASS), k.bar(side(s), [12, 7.6, -5], [8, 8, -5], 1.6, DARK);
}
function wings(k) {
  const V = [5.6, 12, 18, 24, 28, TIP], lead = [11.2, 11, 10.2, 9, 7.6, 5], rear = [-7.6, -7.4, -6.6, -5.4, -4, -1.4], h = v => -3.9 + (v - 4) / 26 * 2.2;
  for (const s of [1, -1]) {
    const p = side(s);
    for (let n = 0; n < 5; n++) {
      const [a, b] = [V[n], V[n + 1]], ink = n === 2 ? CREAM : n === 3 ? CORAL : n === 4 ? TEAL : CREAM, four = (H, d) => [[rear[n] + d, a, h(a) + H], [lead[n] - d, a, h(a) + H], [lead[n + 1] - d, b, h(b) + H], [rear[n + 1] + d, b, h(b) + H]].map(p);
      k.hexa(four(-.8, .6), four(.5, 0), ink, ink, true), k.hexa([[lead[n] - 7, a, .5], [lead[n] - 1, a, .5], [lead[n + 1] - 1, b, .5], [lead[n + 1] - 7, b, .5]].map(([u, v, H]) => p([u, v, h(v) + H])), [[lead[n] - 5.6, a, 1.3], [lead[n] - 2.4, a, 1.3], [lead[n + 1] - 2.4, b, 1.3], [lead[n + 1] - 5.6, b, 1.3]].map(([u, v, H]) => p([u, v, h(v) + H])), ink);
      k.bar(p, [rear[n] + .2, a, h(a) + .7], [lead[n] - 6, a, h(a) + .8], .28, PALE), k.bar(p, [lead[n], a, h(a) - .1], [lead[n + 1], b, h(b) - .1], .7, BRASS);
    }
    k.bar(p, [-4.6, 8, h(8) + .7], [-3.8, 22, h(22) + .7], .25, DARK);  // where the flap begins
    k.box(p, [3.4, 5], [TIP - .2, TIP + .8], [h(TIP) - .7, h(TIP) + .5], s > 0 ? [110, 232, 140, LAMP] : TAIL);
    // A flower on each wing, as its mark
    const c = ([x, y]) => p([1.4 + x, 15, h(15) + .9].map((v, n) => n === 1 ? v + y : v)); for (let i = 0; i < 5; i++) { const a = i * 2 * PI / 5; k.face([[cos(a) * .5, sin(a) * .5], [cos(a - .5) * 3, sin(a - .5) * 3], [cos(a) * 3.8, sin(a) * 3.8], [cos(a + .5) * 3, sin(a + .5) * 3]].map(c), RED, p([1.4, 15, -9])); } k.lathe(([x, y, z]) => p([1.4 + x, 15 + y, h(15) + .9 + z]), [[.9, 0], [.1, .4]], 7, GOLD);
  }
}
function tail(k) {
  for (const s of [1, -1]) {
    const p = side(s), flat = h => [[-32, .6], [-23, .6], [-26.4, 10], [-28, 12], [-31, 12]].map(([u, v]) => p([u, v, h])), [a, b] = [flat(3.6), flat(4.6)];
    k.hexa(a.slice(0, 4).map((q, n) => n === 3 ? a[4] : n === 2 ? a[2] : q), b.slice(0, 4).map((q, n) => n === 3 ? b[4] : n === 2 ? b[2] : q), CREAM, CREAM, true);
    k.box(p, [-31.6, -27.4], [9.6, 11.8], [3.5, 4.75], TEAL, TEAL, true), k.bar(p, [-28, 8, 4.6], [-29, .3, 12], .25, STEEL);
  }
  for (const [u, U, w, W, h, H, ink] of [[-33, -21, -33.4, -25.4, 4, 9.6, CREAM], [-33.4, -25.4, -33.7, -27.8, 9.6, 13.4, CORAL], [-33.7, -27.8, -33.2, -29.8, 13.4, 16.8, TEAL]]) k.hexa([[u, -.5, h], [U, -.5, h], [U, .5, h], [u, .5, h]].map(at), [[w, -.4, H], [W, -.4, H], [W, .4, H], [w, .4, H]].map(at), ink);
  k.box(at, [-34.2, -33.2], [-.5, .5], [5, 6.4], TAIL);
}
// Two floats like narrow boats, each with a step below, on struts with wires between them.
function floats(k) {
  for (const s of [1, -1]) {
    const q = side(s), p = ([u, v, h]) => q([u, v + 10.8, h]), ribs = [[-24, .5, -14.6, -15.6], [-15, 2, -14, -17.6], [-3, 2.9, -13.8, -19.4], [-2.6, 2.9, -13.8, -20.4], [12, 2.9, -13.8, -20.4], [20, 2.2, -13.6, -18.8], [26, .5, -13, -15]].map(([u, w, top, low]) => [[u, 0, low], [u, w, (top + low) / 2 - .6], [u, w * .9, top], [u, -w * .9, top], [u, -w, (top + low) / 2 - .6], [u, 0, low]]);
    k.loft(p, ribs, (n, m) => m === 2 ? n === 5 ? CORAL : PALE : m === 1 || m === 3 ? n > 3 ? CORAL : CREAM : TEAL, TEAL);
    k.bar(p, [-20, 0, -13.9], [18, 0, -13.5], .5, WOOD), k.lathe(by(p, 21, 0, -13.5), [[.5, 0], [.5, 1], [.9, 1.2], [.1, 1.5]], 7, BRASS), k.box(p, [-26.4, -23.6], [-.2, .2], [-18, -14.4], STEEL);
    for (const [u, U] of [[-5.4, -4], [9.4, 7.6]]) k.bar(p, [u, 0, -13.8], [U, -1.6, -3.4], 1.1, STEEL), k.bar(q, [u, 10.8, -13.8], [U, 4, -6], .9, STEEL);
    k.bar(p, [-5.4, 0, -13.6], [7.6, -1.6, -3.6], .3, IRON), k.bar(p, [9.4, 0, -13.6], [-4, -1.6, -3.6], .3, IRON);
    // What's tied onto it: a canoe paddle on one, and a case on the other
    if (s > 0) k.bar(p, [-16, -1, -13], [0, -1, -13], .5, WOOD), k.box(p, [0, 4], [-1.7, -.3], [-13.3, -12.8], WOOD); else k.box(p, [-14, -9], [-1.6, 1.6], [-13.8, -11], HIDE, HIDE), k.box(p, [-12, -11.4], [-1.7, 1.7], [-13.8, -10.9], ROPE);
  }
  for (const u of [-5, 9]) k.bar(at, [u, -10.8, -14], [u, 10.8, -14], .8, STEEL);
}
// The hole that the pilot sits in, with a padded edge, and from outside the pilot, in a straw hat, behind a pane.
function seat(k, within) {
  if (within) return;
  const round = (r, h) => Array.from({length: 11}, (_, n) => { const a = n * PI / 5; return [-2.6 + cos(a) * (6.2 + r), sin(a) * (4.4 + r), h + (cos(a) > .2 ? .4 : 0)]; });
  k.loft(at, [round(.5, 5.6), round(.6, 7), round(-.5, 7.3), round(-.8, 4)], () => HIDE);
  const foot = [[4.8, -4.8, 5.8], [7.4, -2.2, 7], [7.4, 2.2, 7], [4.8, 4.8, 5.8]], head = [[3, -4.2, 11.4], [4.8, -2, 12.8], [4.8, 2, 12.8], [3, 4.2, 11.4]];
  for (let n = 0; n < 4; n++) { k.bar(at, foot[n], head[n], .45, BRASS); if (n < 3) k.bar(at, head[n], head[n + 1], .45, BRASS), n < 2 && k.face([foot[n], foot[n + 1], head[n + 1], head[n]].map(at), GLASS); }
  const p = by(at, -3, 0); k.lathe(p, [[3, 4], [3.2, 7], [1.8, 8.6]], 8, [236, 120, 84, STRIPES]), k.box(p, [-1.6, 1.6], [-1.7, 1.7], [8.4, 11.6], SKIN, SKIN), k.box(p, [1.2, 1.9], [-1.9, 1.9], [9.8, 11], DARK), k.lathe(p, [[4, 11.4], [4, 11.8], [2, 12], [1.9, 13.8], [.1, 14.2]], 12, m => m === 2 ? CORAL : [232, 200, 132, CLOTH]);
  for (let n = 0; n < 9; n++) { const a = n * 2 * PI / 9; k.lathe(by(p, cos(a) * 2.5, sin(a) * 2.5, 8.1), [[.8, 0], [.8, .6], [.1, .9]], 5, n % 3 ? n % 2 ? RED : LEAF : GOLD); }
  // Behind the seat: a sack of post and a pineapple
  k.lathe(by(at, -13, -1.4, 5.4), [[2, 0], [2.3, 1.6], [1, 3.4], [1.3, 4]], 8, [214, 190, 142, CLOTH]), k.lathe(by(at, -13, 2, 5.4), [[1, 0], [1.3, 1.2], [.9, 2.6]], 7, [224, 158, 58, PLAIN]), k.lathe(by(at, -13, 2, 7.8), [[.5, 0], [1.2, 1.8], [.1, 1]], 6, LEAF);
}
// What the pilot has before them, in sixteenths of the units of plane.js: a board of teak with brass dials. The eyes are at -17, 0, 47.
function dash(mesh) {
  const F = 16, k = kit(mesh, 0, F, 1.5), at = ([u, v, h]) => [u / 16 / F, v / 16 / F, h / 16 / F], TICK = [255, 236, 190, LAMP], four = (u, U, w, h) => [[u, -w], [U, -w], [U, w], [u, w]].map(([a, v]) => at([a, v, h]));
  k.hexa(four(17, 30, 25, 13), four(19, 30, 25, 32), WOOD, HIDE), k.hexa(four(15.6, 31, 26, 31.6), four(18, 30, 25, 34.4), HIDE);
  for (const h of [14.4, 30.6]) k.bar(at, [18.4 - (30.6 - h) * .08, -24, h], [18.4 - (30.6 - h) * .08, 24, h], .7, BRASS);
  const dial = (v, h, r, turn, face = DARK) => {
    const g = ([a, b, c]) => at([18.2 - c, v + a, h + b]), hand = (t, from, to, w, ink, up) => { const c = cos(t), s = sin(t); k.face([[from, -w], [to, -w * .4], [to, w * .4], [from, w]].map(([d, e]) => g([(c * d - s * e) * r, (s * d + c * e) * r, up])), ink); };
    k.hoop(g, r, r * 1.2, 0, 1.6, BRASS, 16), k.lathe(g, [[r, .6], [.05, .6]], 16, face);
    for (let n = 0; n < 9; n++) hand((n / 8 * 1.5 - .25) * PI, .74, .92, .05, n > 6 ? TAIL : face === DARK ? TICK : DARK, .8); hand(turn, -.15, .8, .07, TAIL, 1);
  };
  dial(-8, 25, 4.3, 2.2), dial(8, 25, 4.3, .8), dial(-18.6, 25.4, 3.2, 1.3, [240, 232, 208, PLAIN]), dial(18.6, 26.4, 2.6, 2.6, [240, 232, 208, PLAIN]), dial(18.6, 19.4, 2.6, .4);
  k.box(at, [17.2, 18.4], [-2, 2], [21, 29.4], DEEP), k.box(at, [16.8, 17.3], [-1.3, 1.3], [26.4, 28.4], WARM); for (const [v, ink] of [[-1.2, RED], [1.2, GOLD]]) k.lathe(([a, b, c]) => at([17.2 - c, v + a, 23.6 + b]), [[.7, 0], [.7, 1], [.1, 1.2]], 8, ink);
  const w = ([a, b, c]) => at([9.6 + b * .42 - c, a, 24 + b]);  // its wheel is of teak as well
  k.hoop(w, 9.1, 10.5, -.7, .7, WOOD, 24), k.lathe(w, [[2.6, -.4], [2.4, 1], [.1, 1.4]], 12, BRASS); for (const a of [.35, PI - .35, -PI / 2]) k.bar(w, [cos(a) * 2, sin(a) * 2, 0], [cos(a) * 9.4, sin(a) * 9.4, 0], 1.3, BRASS);
  // On the board: a tiki, a compass, a photo and a vase of flowers
  const tiki = by(at, 24, -14, 34.2); k.lathe(tiki, [[1.7, 0], [1.9, 2.6], [1.5, 3], [1.9, 3.4], [1.9, 7], [1.3, 7.8]], 8, WOOD); for (const e of [-1, 1]) k.box(tiki, [-2.1, -1.6], [e * .8 - .35, e * .8 + .35], [5, 5.8], TICK); k.box(tiki, [-2.1, -1.6], [-1, 1], [3.8, 4.4], DARK); for (let i = 0; i < 5; i++) k.sheet(tiki, [[0, (i - 2) * .6 - .2, 7.4], [0, (i - 2) * .6 + .2, 7.4], [0, (i - 2) * 1.1 + .2, 10], [0, (i - 2) * 1.1 - .2, 10]], .2, LEAF);
  k.lathe(by(at, 24, 0, 34.2), [[2.6, 0], [2.6, 1], [2, 2.4], [.1, 3]], 12, m => m < 2 ? BRASS : [150, 206, 210, PLAIN]), k.face([[21, 7, 34.7], [21, 12.6, 34.7], [26, 13.2, 34.7], [26, 7.6, 34.7]].map(at), [244, 236, 214, PLAIN]), k.face([[21.7, 7.8, 34.9], [21.7, 11.8, 34.9], [25.2, 12.3, 34.9], [25.2, 8.3, 34.9]].map(at), [70, 180, 188, PLAIN]);
  const vase = by(at, 24, 18, 34.2); k.lathe(vase, [[1.2, 0], [1.6, 1.6], [.9, 3.4], [1.1, 3.9]], 9, TEAL); for (const [a, l, h, ink] of [[.4, 1.6, 7.4, RED], [2.4, 1.8, 6.6, GOLD], [4.4, 1.4, 8, RED]]) { const c = [cos(a) * l, sin(a) * l, h]; k.bar(vase, [0, 0, 3], c, .3, LEAF), k.lathe(([x, y, z]) => vase([c[0] - z, c[1] + x, c[2] + y]), [[1.5, 0], [.7, .4], [.1, .3]], 5, m => m ? GOLD : ink); }
  const foot = [[24, -28, 32], [31, -11, 34], [31, 11, 34], [24, 28, 32]], head = [[17, -27, 59], [24, -11, 63], [24, 11, 63], [17, 27, 59]];
  for (let n = 0; n < 4; n++) { k.bar(at, foot[n], head[n], 1.3, BRASS); if (n < 3) k.bar(at, head[n], head[n + 1], 1.4, WOOD), k.bar(at, foot[n], foot[n + 1], 1.1, BRASS); }
}
export function body(mesh, within) {
  const k = kit(mesh, 0, FINE, within ? 2 : 1);
  hull(k), engine(k), wings(k), tail(k), floats(k), seat(k, within);
  if (within) dash(mesh);
}
// A garland flutters behind it, flower after flower.
export function frame(mesh, n) {
  const k = kit(mesh, 0, FINE), p = d => [-32.6 - d, sin(d * .42 - n * PI / 2) * (.2 + d * .07), 4.4 + sin(d * .42 - n * PI / 2 + 1.2) * (.1 + d * .035) - d * .06];
  for (let d = 0, m = 0; d < 21; d += 3, m++) { const a = p(d), b = p(d + 3); k.bar(at, a, b, .4, LEAF), k.lathe(([x, y, z]) => at([b[0] + x, b[1] + z, b[2] + y]), [[.1, -.4], [1.3, 0], [.1, .4]], 5, m % 2 ? GOLD : RED, m); }
}
