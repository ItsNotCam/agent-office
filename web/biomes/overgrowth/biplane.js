// The biplane as the ride shows it, close enough to see what it was put together from. Told in quarters of the units of plane.js, which has its parts for the map: u to the front, v to the right and h up.
import {dice as roll} from '../../dice.js';
import {by, kit, turned} from '../wasteland/kit.js';
import {MADE} from './skins.js';

const {PI, cos, floor, sin} = Math, {PLAIN, MOSS, RUST, PLANK, IVY, LAMP, PANES, LEAFY, CLOTH} = MADE, FINE = 4, dice = (...what) => roll(`plane ${what.join(' ')}`);
const at = ([u, v, h]) => [u / 16 / FINE, v / 16 / FINE, h / 16 / FINE], side = s => ([u, v, h]) => at([u, v * s, h]);
const RUSTS = [[132, 76, 46, RUST], [152, 92, 54, RUST], [108, 62, 42, RUST]], BARE = [142, 140, 128, PLAIN], DULL = [116, 116, 106, PLAIN], CREAM = [176, 166, 134, CLOTH], TEAL = [74, 112, 108, PLAIN], TARP = [62, 100, 146, CLOTH], OLIVE = [98, 104, 70, CLOTH], RED = [150, 62, 46, PLAIN], WORN = [116, 72, 54, CLOTH];
const DARK = [34, 32, 32, PLAIN], SOOT = [48, 44, 42, PLAIN], IRON = [88, 82, 74, PLAIN], WOOD = [128, 98, 66, PLANK], ROPE = [170, 150, 106, PLAIN], LEAVES = [74, 98, 44, LEAFY], VINE = [74, 98, 44, IVY], SIGN = [188, 150, 58, PLAIN], WARM = [255, 196, 104, LAMP], TAIL = [232, 82, 58, LAMP], GLASS = [70, 80, 78, PANES], SKIN = [190, 142, 108, PLAIN];
const LOW = -3, HIGH = 19.6, TIP = 29.6;  // how high its two wings are, and how far they reach

// The body from tail to nose: how wide and high it is to either side of its middle, and how high that is.
const BODY = [[-31, 1, 1.6, 3.4], [-24, 2.8, 3.4, 2.2], [-16, 4.6, 5, 1], [-10, 5.8, 6, .4], [3, 6.4, 6.6, 0], [10, 6.4, 6.4, 0], [17, 6, 6, 0]];
const ring = ([u, w, h, mid]) => [[.45, -1], [1, -.5], [1, .35], [.62, .9], [0, 1.06], [-.62, .9], [-1, .35], [-1, -.5], [-.45, -1], [.45, -1]].map(([a, b]) => [u, a * w, mid + b * h]);
function hull(k) {
  // Plates off whatever there was: bare metal, a door of the old train, rust, and moss along its back
  k.loft(at, BODY.map(ring), (n, m) => m === 3 || m === 4 ? n < 3 ? LEAVES : n === 3 ? null : BARE : m === 1 || m === 6 ? [RUSTS[0], BARE, TEAL, RUSTS[1], BARE, TEAL][(n + m) % 6] : n % 2 ? DULL : RUSTS[2], DARK);
  for (const [u, w, h, mid] of BODY.slice(1)) { const r = ring([u, w + .15, h + .15, mid]); for (let m = 0; m < 8; m++) if (u !== -10 && u !== 3 || m !== 3 && m !== 4) k.bar(at, r[m], r[m + 1], .5, IRON); }
  for (const s of [1, -1]) {
    const p = side(s);
    k.box(p, [-6, 0], [6.1, 6.9], [-2, 1.6], s > 0 ? SIGN : RUSTS[1], DULL, true), k.box(p, [11, 15], [6.1, 6.8], [-1.6, 1.8], s > 0 ? RUSTS[2] : TARP, DULL, true);
    // What's tied to its sides: a roll of canvas and a can
    if (s > 0) { k.lathe(turned(p, -20, 5.4, 3.4, .16, -PI / 2), [[.1, 0], [1.7, 0], [1.7, 7], [.1, 7]], 8, OLIVE); for (const u of [-18.4, -14.6]) k.bar(p, [u, 7.2, 2], [u, 3.4, 6], .4, ROPE); }
    else k.box(p, [-18, -14.6], [4.4, 7], [-1.6, 3], RED, RED, true), k.box(p, [-17.8, -14.8], [5, 6.4], [3, 3.6], SOOT);
  }
}
// An engine out of a truck with nothing round it: five pots with fins, their pipes, and a drum behind them.
function engine(k) {
  const t = turned(at, 17, 0, 0, 0, -PI / 2);
  k.lathe(t, [[5.4, 0], [5.4, 2.2], [3.4, 2.8], [3, 7.6], [2.2, 9.6], [2.2, 11.4], [.1, 11.4]], 10, n => n < 2 ? RUSTS[2] : n < 4 ? IRON : SOOT);
  for (let n = 0; n < 5; n++) {
    const a = n * 2 * PI / 5, c = cos(a), s = sin(a), p = ([x, y, h]) => at([21.6 + x, y * c + h * s, h * c - y * s]);
    k.lathe(p, [[1.5, 2.4], [1.5, 7.6], [1.1, 8.6], [.1, 8.6]], 8, m => m ? SOOT : n % 2 ? BARE : RUSTS[1]);
    for (const h of [3.8, 5.2, 6.6]) k.lathe(p, [[1.6, h], [2.2, h], [2.2, h + .5], [1.6, h + .5]], 8, IRON);
    k.bar(p, [-1.6, 0, 7.6], [-4.4, 0, 5.4], .9, RUSTS[2]);
  }
  for (const s of [1, -1]) k.bar(side(s), [18, 5, -4.6], [6, 7.4, -5.6], 1.5, RUSTS[2]), k.bar(side(s), [6, 7.4, -5.6], [2, 8, -5.4], 1.8, SOOT);  // where its smoke goes
}
// One wing in strips from the middle out: ribs with cloth or plates over them. What `ink` leaves out has only its ribs left.
const slab = (k, p, h, rise, U, u, from, ink, moss) => {
  const STEPS = 5, V = n => from + (TIP - from) * n / STEPS, up = v => h + rise * v / TIP, trim = n => n === STEPS ? 1.6 : 0;
  for (let n = 0; n < STEPS; n++) {
    const [a, b] = [V(n), V(n + 1)], what = ink[n], [A, B] = [trim(n), trim(n + 1)];
    k.bar(p, [u + A, a, up(a) + .3], [U - A, a, up(a) + .3], .7, WOOD);
    k.bar(p, [U - 1.4 - A, a, up(a) + .4], [U - 1.4 - B, b, up(b) + .4], .8, WOOD), k.bar(p, [u + 2 + A, a, up(a) + .2], [u + 2 + B, b, up(b) + .2], .6, WOOD);
    if (!what) { k.sheet(p, [[u + 1, a, up(a) - .3], [u + 3.6, a, up(a) - .3], [u + 3, a + 3, up(a) - 1.4], [u + 1.4, a + 2.2, up(a) - 1.8]], .2, CREAM); continue; }
    const at4 = (H, d) => [[u + A + d, a, up(a) + H], [U - A - d, a, up(a) + H], [U - B - d, b, up(b) + H], [u + B + d, b, up(b) + H]].map(p);
    k.hexa(at4(-.5, .4), at4(.8, 0), what, what, true);
    k.hexa([[U - 5 - A, a, up(a) + .8], [U - .8 - A, a, up(a) + .8], [U - .8 - B, b, up(b) + .8], [U - 5 - B, b, up(b) + .8]].map(p), [[U - 4.4 - A, a, up(a) + 1.6], [U - 1.8 - A, a, up(a) + 1.6], [U - 1.8 - B, b, up(b) + 1.6], [U - 4.4 - B, b, up(b) + 1.6]].map(p), moss?.[n] ? LEAVES : what);
  }
};
function wings(k, within) {
  const own = {low: {1: [TEAL, TEAL, BARE, CREAM, CREAM], [-1]: [CREAM, OLIVE, CREAM, null, CREAM]}, high: {1: [CREAM, CREAM, TARP, CREAM, RUSTS[1]], [-1]: [CREAM, RUSTS[0], CREAM, CREAM, TEAL]}};
  for (const s of [1, -1]) {
    const p = side(s);
    slab(k, p, LOW, 1.6, 9.6, -3.4, 5.4, own.low[s], s > 0 ? [0, 0, 1, 0, 0] : [1, 0, 0, 0, 0]), slab(k, p, HIGH, .8, 12.4, 1.2, 0, own.high[s], s > 0 ? [1, 1, 0, 0, 0] : [1, 0, 1, 1, 0]);
    // Struts out of branches and pipe, and the wires between them, with ivy up one of them
    for (const [v, w] of [[12, WOOD], [24, s > 0 ? IRON : WOOD]]) {
      const lo = LOW + 1.6 * v / TIP + .8, hi = HIGH + .8 * v / TIP - .4;
      for (const [a, b] of [[7.4, 10], [-1, 3.4]]) k.bar(p, [a, v, lo], [b, v, hi], 1.1, w);
      k.bar(p, [7.4, v, lo + 1], [3.4, v, hi - 1], .3, IRON);
    }
    k.bar(p, [7.4, 12, LOW + 1.6], [10, 24, HIGH], .3, IRON), k.bar(p, [10, 12, HIGH], [7.4, 24, LOW + 2], .3, IRON), k.bar(p, [8, 5.8, 3], [10, 12, HIGH], .3, IRON);
    for (const [a, b, h] of [[9, 9.6, 5], [3.6, 3.4, 5.8]]) k.bar(p, [a, 4.6, h], [b, 4.2, HIGH], within ? .35 : 1, IRON);  // thinner for the pilot, who'd see little else
    k.face([[1.4, s > 0 ? 14 : 5, HIGH - 5 - s], [1.4, s > 0 ? 20 : 12, HIGH - 5 - s], [1.4, s > 0 ? 20 : 12, HIGH - .2], [1.4, s > 0 ? 14 : 5, HIGH - .2]].map(p), VINE), k.face([[-3.2, 25, LOW - 3], [-3.2, 29, LOW - 3], [-3.2, 29, LOW + 1.6], [-3.2, 25, LOW + 1.6]].map(p), VINE);
    // A lamp at each tip
    k.box(p, [4, 6.4], [TIP - .2, TIP + .9], [LOW + 1.4, LOW + 2.6], s > 0 ? [128, 196, 104, LAMP] : TAIL);
  }
  // A patch and its stitches, and a bush that rooted up there
  k.box(at, [3, 7], [-15, -10], [HIGH + 1.3, HIGH + 1.7], TARP), k.box(at, [2.4, 6.4], [21, 23.6], [HIGH + 1.5, HIGH + 1.9], WORN);
  k.lathe(by(at, 6, 4, HIGH + 1.4), [[1.6, 0], [2.6, .9], [2, 2.2], [.1, 3]], 7, LEAVES), k.lathe(by(at, 4.4, 6.6, HIGH + 1.2), [[1, 0], [1.6, .6], [.1, 1.8]], 6, LEAVES);
}
// Behind: planks for one half and a panel for the other, and a road sign that stands upright between them.
function tail(k) {
  for (const s of [1, -1]) {
    const p = side(s), ink = s > 0 ? WOOD : TEAL;
    k.hexa([[-32, .6], [-22.4, .6], [-26, 12], [-31.4, 12]].map(([u, v]) => p([u, v, 3.2])), [[-32, .6], [-22.4, .6], [-26, 12], [-31.4, 12]].map(([u, v]) => p([u, v, 4.2])), ink, ink, true);
    k.bar(p, [-28, 9, 3.4], [-26, 2, -.4], .5, IRON), k.bar(p, [-28, 9, 4.2], [-28, .4, 12], .3, IRON);
  }
  k.hexa([[-33, -.4], [-24, -.4], [-24, .4], [-33, .4]].map(([u, v]) => at([u, v, 4.4])), [[-33.6, -.4], [-29, -.4], [-29, .4], [-33.6, .4]].map(([u, v]) => at([u, v, 10])), RUSTS[1]);
  for (const s of [1, -1]) {  // a diamond, with a dark edge and an arrow on it
    const d = (r, off) => [[-31.4 - r, 13], [-31.4, 13 - r], [-31.4 + r, 13], [-31.4, 13 + r]].map(([u, h]) => at([u, off * s, h]));
    k.face(d(5.6, .5), DARK), k.face(d(4.9, .7), SIGN);
    k.face([[-31.9, 10.6], [-30.9, 10.6], [-30.9, 14], [-31.9, 14]].map(([u, h]) => at([u, .9 * s, h])), DARK), k.face([[-33.2, 13.4], [-29.6, 13.4], [-31.4, 15.8], [-31.4, 15.8]].map(([u, h]) => at([u, .9 * s, h])), DARK);
  }
  k.face([[-33, 0, -3], [-26, 0, -2], [-26, 0, 2.4], [-33, 0, 2.6]].map(at), VINE), k.box(at, [-33.6, -32.6], [-.6, .6], [4.6, 5.8], TAIL), k.lathe(by(at, -26, .6, 4), [[1.4, 0], [2.2, .8], [1.4, 2], [.1, 2.6]], 7, LEAVES);
}
// Wheels off a truck, on legs of pipe, with springs.
function legs(k) {
  for (const s of [1, -1]) {
    const p = side(s), w = ([x, y, z]) => p([6, 10.4 + z, -14 + y].map((v, n) => n ? v : v + x));
    for (const [u, v] of [[10, 5], [-.4, 5]]) k.bar(p, [u, v, -5], [6, 9, -14], 1.2, IRON);
    k.lathe(w, [[2, -1.6], [3.8, -1.6], [4.4, -.9], [4.4, .9], [3.8, 1.6], [2.4, 1.6], [2.2, 1], [.9, 1.2], [.1, 1.8]], 12, m => m < 5 ? SOOT : m < 7 ? s > 0 ? RED : BARE : IRON);
    k.bar(p, [6, 9, -14], [6, -9, -14], .9, IRON);
  }
  k.bar(at, [-27, 0, -.8], [-30, 0, -5], .9, IRON), k.lathe(([x, y, z]) => at([-30 + x, z, -5.4 + y]), [[.1, -.7], [1.4, -.7], [1.4, .7], [.1, .7]], 8, SOOT);
}
// The hole that the pilot sits in, with a padded edge, and from outside the pilot, under a pane that lost a corner.
function seat(k, within) {
  const round = (r, h, off = 0) => Array.from({length: 11}, (_, n) => { const a = n * PI / 5; return [-3.6 + cos(a) * (6.6 + r) + off, sin(a) * (4 + r), h + (cos(a) > .2 ? .5 : 0)]; });
  if (within) return;  // its front edge would be in the way of the wheel
  k.loft(at, [round(.4, 5.2), round(.5, 6.6), round(-.5, 6.9), round(-.8, 3.6)], () => WORN);
  const foot = [[4.4, -4.6, 5.4], [7, -2.2, 6.6], [7, 2.2, 6.6], [4.4, 4.6, 5.4]], head = [[2.8, -4, 11.4], [4.6, -2, 12.8], [4.6, 2, 12.8], [2.8, 4, 11.4]];
  for (let n = 0; n < 4; n++) { k.bar(at, foot[n], head[n], .5, IRON); if (n < 3) k.bar(at, head[n], head[n + 1], .5, IRON), n < 2 && k.face([foot[n], foot[n + 1], head[n + 1], head[n]].map(at), GLASS); }
  k.lathe(by(at, -3.8, 0), [[3, 4], [3.2, 7], [1.8, 8.4]], 8, OLIVE), k.box(at, [-5.4, -2.2], [-1.7, 1.7], [8.4, 12], SKIN, SKIN), k.box(at, [-5.8, -2.6], [-2, 2], [10.4, 12.9], WORN), k.box(at, [-2.8, -1.8], [-1.9, 1.9], [10, 11.2], SOOT);
  k.lathe(by(at, -3.8, 0), [[2.4, 7.8], [2.6, 8.6], [2, 9.2]], 8, RED);
  k.box(at, [-15.4, -11.4], [-2.6, 2.4], [5.6, 8.6], WOOD), k.box(at, [-14.8, -12.2], [-2, 1.6], [8.6, 10.4], OLIVE);  // what comes along behind
  for (const u of [-14.6, -12.4]) k.bar(at, [u, -4, 5.6], [u, -2.6, 10.4], .35, ROPE), k.bar(at, [u, 4, 5.6], [u, 2, 10.4], .35, ROPE), k.bar(at, [u, -2.6, 10.5], [u, 2, 10.5], .35, ROPE);
}
// What the pilot has before them, in sixteenths of the units of plane.js: the dashboard of a car, wheel and all. The eyes are at -17, 0, 47.
function dash(mesh) {
  const F = 16, k = kit(mesh, 0, F, 1.5), at = ([u, v, h]) => [u / 16 / F, v / 16 / F, h / 16 / F], PAD = [66, 60, 54, PLAIN], GOLD = [168, 132, 72, PLAIN], TICK = [255, 226, 150, LAMP];
  k.hexa([[17, -24], [30, -24], [30, 24], [17, 24]].map(([u, v]) => at([u, v, 14])), [[19, -24], [30, -24], [30, 24], [19, 24]].map(([u, v]) => at([u, v, 32])), TEAL, PAD);
  k.hexa([[16, -25], [31, -25], [31, 25], [16, 25]].map(([u, v]) => at([u, v, 32])), [[18, -24], [30, -24], [30, 24], [18, 24]].map(([u, v]) => at([u, v, 34.4])), PAD);
  k.box(at, [17, 18.4], [-24, -14.4], [16, 31], RUSTS[1]);
  const dial = (v, h, r, turn, ink = GOLD) => {
    const g = ([a, b, c]) => at([18.4 - c - (32 - h) * -.0, v + a, h + b]);
    k.hoop(g, r, r * 1.22, 0, 1.6, ink, 14), k.lathe(g, [[r, .6], [.05, .6]], 14, DARK);
    for (let n = 0; n < 9; n++) { const t = (n / 8 * 1.5 - .25) * PI, c = cos(t), s = sin(t); k.face([[.74, -.05], [.92, -.05], [.92, .05], [.74, .05]].map(([d, e]) => g([(c * d - s * e) * r, (s * d + c * e) * r, .8])), n > 6 ? TAIL : TICK); }
    const c = cos(turn), s = sin(turn); k.face([[-.15, -.06], [.8, -.02], [.8, .02], [-.15, .06]].map(([d, e]) => g([(c * d - s * e) * r, (s * d + c * e) * r, 1])), TAIL);
  };
  dial(-7.4, 25.4, 4.4, 2.2), dial(7.4, 25.4, 4.4, .8), dial(-19, 25, 3, 1.4, IRON), dial(17.4, 26.6, 2.4, 2.6, IRON), dial(17.4, 19.6, 2.4, .4, IRON);
  k.box(at, [16.8, 18.2], [-2, 2], [22, 29], [104, 84, 62, PLANK]), k.box(at, [16.4, 16.9], [-1.2, 1.2], [26, 28], WARM);
  for (const [v, ink] of [[-1.2, RED], [1.2, BARE]]) k.lathe(([a, b, c]) => at([16.8 - c, v + a, 23.6 + b]), [[.7, 0], [.7, 1], [.1, 1.2]], 7, ink);
  // Its wheel, taped where it broke
  const w = ([a, b, c]) => at([9.6 + b * .42 - c, a, 24 + b]);
  k.hoop(w, 9.2, 10.4, -.6, .6, n => n % 9 < 2 ? CREAM : DARK, 22), k.lathe(w, [[2.6, -.4], [2.4, 1], [.1, 1.4]], 10, DARK);
  for (const a of [.35, PI - .35, -PI / 2]) k.bar(w, [cos(a) * 2, sin(a) * 2, 0], [cos(a) * 9.4, sin(a) * 9.4, 0], 1.3, IRON);
  // A tin with a seedling, a photo, a compass, and a string of leaves
  const tin = by(at, 24.6, -13, 34.2); k.lathe(tin, [[1.9, 0], [1.9, 3.6], [1.6, 3.6], [1.5, 3], [.1, 3]], 10, m => m > 2 ? SOOT : m ? BARE : RED), k.bar(tin, [0, 0, 3], [.3, .4, 6.6], .35, [96, 128, 58, PLAIN]);
  for (const [a, l] of [[.3, 3.4], [2.5, 3], [4.4, 3.6]]) k.sheet(tin, [[0, 0, 5.6], [cos(a) * l * .6 - sin(a), sin(a) * l * .6 + cos(a), 7.4], [cos(a) * l, sin(a) * l, 7], [cos(a) * l * .6 + sin(a), sin(a) * l * .6 - cos(a), 7]], .15, [112, 146, 62, PLAIN]);
  k.lathe(by(at, 24, 0, 34.2), [[2.6, 0], [2.6, 1], [2, 2.4], [.1, 3]], 10, m => m < 2 ? GOLD : [150, 172, 164, PLAIN]);
  k.face([[21, 11, 34.7], [21, 17, 34.7], [27.4, 17.8, 34.7], [27.4, 11.8, 34.7]].map(at), [206, 190, 152, PLAIN]), k.face([[21.8, 11.8, 34.9], [21.8, 16.2, 34.9], [26.4, 16.8, 34.9], [26.4, 12.4, 34.9]].map(at), [96, 124, 122, PLAIN]);
  // The screen: a frame of pipe, a shard and a crack, and ivy that came in with it
  const foot = [[24, -27, 32], [31, -11, 34], [31, 11, 34], [24, 27, 32]], head = [[17, -26, 58], [24, -11, 62], [24, 11, 62], [17, 26, 58]];
  for (let n = 0; n < 4; n++) { k.bar(at, foot[n], head[n], 1.3, n % 2 ? IRON : RUSTS[2]); if (n < 3) k.bar(at, head[n], head[n + 1], 1.4, IRON), k.bar(at, foot[n], foot[n + 1], 1.1, IRON); }
  k.face([[30.6, 10.4, 34.6], [30.6, 2, 34.6], [28.4, 10.4, 45], [28.4, 10.4, 45]].map(at), [150, 172, 164, PLAIN]), k.face([[23.9, -10.4, 61.4], [23.9, -2, 61.4], [25.4, -10.4, 55], [25.4, -10.4, 55]].map(at), [150, 172, 164, PLAIN]);
  for (const [n, m, from, to, long] of [[0, 1, .1, .8, 8], [2, 3, .2, 1, 10]]) { const mix = t => head[n].map((v, i) => v + (head[m][i] - v) * t), a = mix(from), b = mix(to); k.face([[a[0] - 1, a[1], a[2] - long], [b[0] - 1, b[1], b[2] - long], [b[0] - 1, b[1], b[2] + 1], [a[0] - 1, a[1], a[2] + 1]].map(at), VINE); }
}
export function body(mesh, within) {
  const k = kit(mesh, 0, FINE, within ? 2 : 1);
  hull(k), engine(k), wings(k, within), tail(k), legs(k), seat(k, within);
  if (within) dash(mesh);
}
// What flutters: rags on a line behind it, and ropes of ivy.
export function frame(mesh, n) {
  const k = kit(mesh, 0, FINE), wave = (d, off) => sin(d * .42 - n * PI / 2 + off) * (.2 + d * .07);
  for (const [v, h, long, off, inks] of [[0, 4, 24, 0, [RED, CREAM, TARP, CREAM, SIGN]], [27.6, 21, 13, 1.4, [LEAVES]], [-27.6, 21, 9, 3, [WORN]]]) {
    const back = v ? 1.6 : -32.6, p = d => [back - d, v + wave(d, off), h + wave(d, off + 1.2) * .5 - d * .06], STEP = v ? 3 : 4;
    for (let d = 0, m = 0; d < long; d += STEP, m++) {
      const a = p(d), b = p(d + STEP), ink = inks[m % inks.length], wide = v ? 1.1 : 1.6 - d * .02;
      k.bar(at, a, b, .3, ROPE);
      v ? k.face([[a[0], a[1], a[2] - wide], [b[0], b[1], b[2] - wide], [b[0], b[1], b[2] + wide], [a[0], a[1], a[2] + wide]].map(at), ink) : k.face([a, b, [(a[0] + b[0]) / 2 - .4, (a[1] + b[1]) / 2 + .3, a[2] - wide * 2.4], a].map(at), ink);
    }
  }
}
