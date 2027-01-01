// What travels the road as the ride shows it, close enough to see the stitches: the same that caravan.js carves for the map, in thirds of its units, u to the front, v to the side and h up from the road.
import {dice} from '../../dice.js';
import {by, kit, turned} from '../../kit.js';
import {MADE} from './skins.js';

const {PI, abs, cos, sin} = Math, {PLAIN, TIN, PLANK, PAINT, PANES, LAMP, IRON, HIDE, CLOTH} = MADE, FINE = 3;
const at = ([u, v, h]) => [u / 16 / FINE, v / 16 / FINE, h / 16 / FINE], side = s => ([u, v, h]) => at([u, v * s, h]);
const WOOD = [104, 80, 56, PLANK], BOARD = [128, 102, 72, PLANK], BEAM = [82, 62, 46, PLANK], RUST = [138, 72, 45, TIN], STEEL = [112, 110, 104, IRON], TINS = [[150, 142, 124, IRON], [138, 130, 112, IRON], [146, 136, 114, IRON]], DARK = [38, 33, 34, PLAIN], TYRE = [48, 43, 42, PLAIN];
const CANVAS = [186, 170, 136, CLOTH], SAG = [172, 156, 124, CLOTH], SHADE = [66, 55, 46, PLAIN], HOOP = [96, 78, 58, PLAIN], RED = [126, 50, 38, CLOTH], GREEN = [92, 100, 76, CLOTH], SACK = [150, 126, 88, CLOTH], STRAP = [70, 50, 38, PLAIN], ROPE = [142, 118, 82, PLAIN];
const HORN = [196, 184, 156, PLAIN], TIP = [92, 80, 68, PLAIN], HOOF = [48, 38, 38, PLAIN], SKIN = [158, 104, 88, PLAIN], LIT = [255, 205, 112, LAMP], TAIL = [255, 84, 66, LAMP];
// An oval across the way, from its bottom once round.
const oval = (u, wide, high, mid, v = 0, many = 10) => Array.from({length: many + 1}, (_, k) => { const a = k / many * 2 * PI - PI / 2; return [u, v + cos(a) * wide, mid + sin(a) * high]; });

// ---------- the ox ----------

// Its gait: how far from the middle of a step a foot is, and how high up, `t` from 0 to 1. It's on the ground most of the time, and goes back as fast as the ox goes on.
const STRIDE = 21, REACH = 6.3, foot = t => { t = (t % 1 + 1) % 1; return t < .6 ? [REACH - t / .6 * REACH * 2, 0] : [-REACH + (t - .6) / .4 * REACH * 2, sin((t - .6) / .4 * PI) * 3.6]; };
function ox(mesh, n, [r, g, b]) {
  const k = kit(mesh, 0, FINE), hide = [r, g, b, HIDE], t = n / 8, bob = sin(t * 4 * PI) * .5, up = ([u, v, h]) => at([u, v, h + bob]);
  // A bony back, high over the shoulders and the hips, and a belly that hangs
  k.loft(up, [[-35.4, 2, 3, 28], [-34, 6.4, 7, 27.6], [-30, 9.6, 10, 26.6], [-25, 11, 11.8, 26], [-17, 11.8, 12, 24.6], [-8, 12.6, 12.8, 24], [0, 12, 13, 25], [6, 10.8, 13, 26.6], [11, 9, 10.6, 28.4], [14.4, 6, 7, 30]].map(([u, w, h, m]) => oval(u, w, h, m)), () => hide, hide);
  for (const [u, h] of [[-29, 36.6], [-24, 37.6], [2, 38], [6, 39.4]]) k.hexa([[u - 2.4, -2.6], [u + 2.4, -2.6], [u + 2.4, 2.6], [u - 2.4, 2.6]].map(([a, b]) => up([a, b, h - 3])), [[u - 1, -.9], [u + 1, -.9], [u + 1, .9], [u - 1, .9]].map(([a, b]) => up([a, b, h + .6])), hide);
  for (const s of [1, -1]) {
    const p = ([u, v, h]) => up([u, v * s, h]), nod = by(p, 0, 0, sin(t * 2 * PI + s * .7) * .8);
    // Two necks, each with a head of its own that nods by itself
    k.loft(nod, [[8, 7, 8.4, 30, 3.6], [13, 6, 7.4, 32, 6], [18, 5, 6.4, 34.6, 8], [22.4, 4.6, 5.4, 37, 9.2]].map(([u, w, h, m, v]) => oval(u, w, h, m, v, 8)), () => hide);
    k.loft(nod, [[20, 3.2, 4, 38.4, 9], [22, 4.8, 5.4, 38, 9.4], [26, 4.6, 5.2, 36.6, 9.8], [30, 3.5, 4.2, 33.8, 10.2], [33.6, 3.3, 3.6, 31.4, 10.5], [35.6, 2.6, 2.8, 30.4, 10.6]].map(([u, w, h, m, v]) => oval(u, w, h, m, v, 8)), m => m > 2 ? SKIN : hide, SKIN);
    for (const o of [-1, 1]) {
      const v = 9.8 + o * 4.2;
      k.box(nod, [26, 27.8], [v - .5, v + .5], [37.4, 39], DARK), k.box(nod, [35, 36.1], [10.6 + o * 1.3 - .5, 10.6 + o * 1.3 + .5], [30.8, 31.8], DARK);  // eyes and nostrils
      const out = o > 0 ? 1 : .42, a = [22.6, 9.5 + o * 3.6, 42], b = [23, 9.5 + o * (3.6 + 6 * out), 43.6], c = [24, 9.5 + o * (3.6 + 8.2 * out), 46.8], d = [25.6, 9.5 + o * (3.6 + 8 * out), 50];  // horns; the inner ones are short, so that they don't meet
      for (const [p, q, w, ink] of [[a, b, 2.4, HORN], [b, c, 2, HORN]]) k.bar(nod, p, q.map((x, i) => x + (x - p[i]) * .14), w, ink);
      k.limb(nod, d, c, .2, 1.05, TIP);
      k.sheet(nod, [[21.4, 9.5 + o * 4, 39.6], [23.4, 9.5 + o * 4, 39.2], [22.6, 9.5 + o * (4 + 4.6 * out), 37.4], [20.6, 9.5 + o * (4 + 4.4 * out), 38]], .7, hide);
    }
    k.bar(nod, [31, 10.3 - 3.6, 35.4], [31, 10.3 + 3.6, 35.4], .8, STRAP), k.bar(nod, [31, 10.3 + 3.8, 35], [22, 14.4, 37], .5, STRAP), k.bar(nod, [31, 10.3 + 3.8, 34], [2, 13, 31], .45, STRAP);  // a halter and reins
    // Legs, by turns
    for (const [u, off] of [[-25, s > 0 ? 0 : .5], [7, s > 0 ? .25 : .75]]) {
      const [x, z] = foot(t + off), back = u < 0, hip = [u, 7.6, 22 + bob], knee = [u + x * .45 + (back ? -1.6 : 1.8) + z * (back ? .5 : .9), 8, 11.4 + z * .6], ankle = [u + x - z * .5, 8, 2.8 + z], q = side(s);
      k.limb(q, hip, knee, back ? 4.8 : 3.8, 2.4, hide), k.limb(q, [knee[0], knee[1], knee[2] + 1], ankle, 2.5, 1.7, hide), k.limb(q, [ankle[0], 8, ankle[2] + .4], [ankle[0] + .5, 8, z], 1.9, 2.5, HOOF);
    }
    // Shafts back to the wagon, and what's strapped to its flanks
    k.bar(p, [9, 12, 24], [-37.6, 11, 17], 1.7, WOOD), k.bar(p, [6, 11, 33], [-36, 11.4, 18.6], .5, ROPE);
    k.loft(p, [-19, -17.6, -9.4, -8].map((u, m) => { const w = m % 3 ? 1 : .6; return [[u, 12.2, 17 + (1 - w) * 4], [u, 12.2 + 4.6 * w, 18], [u, 12.2 + 5 * w, 23], [u, 12.2 + 2.6 * w, 28.6 - (1 - w) * 4], [u, 11, 28]]; }), () => s > 0 ? SACK : GREEN), k.bar(p, [-13.6, 17.3, 17.6], [-13.6, 12, 33], .8, STRAP);
  }
  // Collar, girths, a blanket, and on top of it a bedroll with pots tied to it
  k.loft(up, [[8.4, 11.4, 13.4, 27.4], [11.4, 10.4, 12, 28.6]].map(([u, w, h, m]) => oval(u, w, h, m)), () => BEAM), k.loft(up, [[-1.2, 12.7, 13.6, 25], [.8, 12.7, 13.6, 25.2]].map(([u, w, h, m]) => oval(u, w, h, m)), () => STRAP);
  const rib = u => [[-13.4, 21], [-12.6, 30], [-7, 36.6], [0, 38.6], [7, 36.6], [12.6, 30], [13.4, 21]].map(([v, h]) => [u, v, h - abs(u + 12) * .03]);
  k.loft(up, [-21, -12, -4].map(rib), (_, m) => m === 0 || m === 5 ? [150, 110, 60, CLOTH] : RED);
  k.lathe(([u, v, h]) => up([-12.4 + u, h - 10, 41.6 + v]), [[.1, 0], [3.4, 0], [3.7, 5], [3.3, 7], [3.7, 13], [3.4, 20], [.1, 20]], 8, m => m % 5 ? SACK : [118, 96, 66, CLOTH]);
  for (const v of [-4, 4]) k.lathe(([u, w, h]) => up([-12.4 + u, v + h, 41.6 + w]), [[3.95, -.6], [3.95, .6]], 8, STRAP);
  k.lathe(turned(up, -16.4, 11.6, 34, 0, 1.2), [[2.6, 0], [2.8, 1.8], [2.4, 1.8], [2.2, .4], [.1, .4]], 8, STEEL), k.lathe(by(up, -7.4, 13.8, 28.6), [[1.2, 0], [1.7, .6], [1.7, 3], [1.2, 3.6], [.1, 3.6]], 7, RUST);
  // The udder and the tail
  k.lathe(by(up, -17, 0, 9.6), [[.1, 0], [3, .8], [4.6, 3.4], [4.4, 6]], 8, SKIN);
  const w = sin(t * 2 * PI) * 2.4; k.bar(up, [-35, 0, 31], [-37.6, w * .4, 23], 1.3, hide), k.bar(up, [-37.6, w * .4, 23], [-37.8, w, 15.6], .9, hide), k.limb(up, [-37.8, w, 15.8], [-38, w * 1.2, 11.4], .8, 1.4, DARK);
}

// ---------- the wagon ----------

// A wheel of wood with iron round it, turned by a part of the way from one spoke to the next.
function wheel(k, p, u, v, r, n) {
  const w = ([a, b, h]) => p([u + a, v + h, r + b]), turn = -n / 4 * PI / 5;
  k.hoop(w, r - 1.5, r - .3, -.9, .9, i => i % 3 ? BEAM : WOOD, 15), k.hoop(w, r - .4, r, -1.1, 1.1, RUST, 15), k.lathe(w, [[.1, -1.6], [1.9, -1.6], [2.1, 1], [1.2, 2.2], [.1, 2.2]], 8, m => m > 1 ? STEEL : BEAM);
  for (let i = 0; i < 10; i++) { const a = turn + i * PI / 5; k.bar(w, [cos(a) * 1.6, sin(a) * 1.6, 0], [cos(a) * (r - 1.2), sin(a) * (r - 1.2), 0], 1.1, WOOD); }
}
const lantern = (k, p, glass = LIT) => { k.box(p, [-1.3, 1.3], [-1.3, 1.3], [0, .7], RUST, RUST, true), k.box(p, [-1, 1], [-1, 1], [.7, 3.2], glass), k.lathe(by(p, 0, 0), [[1.7, 3.2], [.7, 4.4], [.1, 4.6]], 6, RUST); for (const a of [-1, 1]) for (const b of [-1, 1]) k.bar(p, [a * 1.1, b * 1.1, .6], [a * 1.1, b * 1.1, 3.3], .4, DARK); };
const barrel = (k, p, ink) => k.lathe(p, [[2.8, 0], [3.4, 2.6], [3.5, 3], [3.5, 5], [3.4, 5.4], [2.8, 8], [.1, 8]], 9, m => m === 1 || m === 3 ? STEEL : ink);
function wagon(mesh, n) {
  const k = kit(mesh, 0, FINE);
  // Its frame, a bed of planks, and the shaft in front
  for (const u of [-20, 20]) k.bar(at, [u, -16, 10], [u, 16, 10], 2, BEAM), k.box(at, [u - 3, u + 3], [-9, 9], [10, 13], BEAM);
  k.box(at, [-32, 32], [-12.6, 12.6], [13, 14.6], WOOD, BOARD, true), k.bar(at, [20, 0, 11], [38, 0, 14], 1.8, BEAM), k.bar(at, [22, -9, 11.4], [34, -.6, 13], 1.2, BEAM), k.bar(at, [22, 9, 11.4], [34, .6, 13], 1.2, BEAM);
  for (const s of [1, -1]) {
    const p = side(s);
    for (const u of [-20, 20]) wheel(k, p, u, 15.6, 10, n);
    // Sides of boards that lean out, no two quite alike, with sheets of tin nailed on where they broke
    for (let i = 0; i < 3; i++) { const [a, b] = [dice('end', i, s) * 1.6, dice('fore', i, s) * 1.6], h = 14.2 + i * 2.6; k.hexa([[-32 - a, 12.2 + i * .5], [32 + b, 12.2 + i * .5], [32 + b, 13.2 + i * .5], [-32 - a, 13.2 + i * .5]].map(([u, v]) => p([u, v, h])), [[-32 - a, 12.7 + i * .5], [32 + b, 12.7 + i * .5], [32 + b, 13.7 + i * .5], [-32 - a, 13.7 + i * .5]].map(([u, v]) => p([u, v, h + 2.4])), i === 1 ? BOARD : WOOD, BOARD, true); }
    for (const u of [-28, -10, 9, 28]) k.bar(p, [u, 13.4, 12.6], [u, 15, 22.4], 1.3, BEAM);
    k.sheet(p, s > 0 ? [[-24, 14, 14.6], [-13, 14, 14.2], [-13.4, 15.2, 21], [-23.4, 15.2, 21.6]] : [[12, 14, 14.4], [22, 14, 15], [21.4, 15.2, 21.4], [12.6, 15.2, 21]], .3, RUST);
    // What hangs there: a barrel of water on a ledge, a spade, pans and a jerrycan
    if (s > 0) { k.box(p, [-5, 5], [13.4, 20], [12.8, 13.8], BOARD, BOARD, true), barrel(k, by(p, 0, 17, 13.8), [112, 84, 56, PLANK]), k.bar(p, [-27, 15.6, 24.4], [-11, 16.4, 23.4], .7, WOOD), k.box(p, [-11.4, -7.4], [15.8, 16.4], [21.8, 25], STEEL); }
    else { k.box(p, [-6, -1], [14.4, 17], [14.4, 21.6], [150, 56, 42, PAINT]), k.box(p, [-4.4, -2.6], [15, 16.2], [21.6, 22.8], DARK), k.box(p, [0, 5], [14.4, 17], [14.4, 21], [92, 104, 78, PAINT]); for (const [u, r] of [[25, 2.4], [29.4, 1.8]]) k.lathe(turned(p, u, 16.2, 18, PI / 2, PI / 2), [[r, 0], [r * 1.1, 1.4], [r * .9, 1.4], [r * .8, .4], [.1, .4]], 8, STEEL), k.bar(p, [u, 15.6, 18 + r], [u, 15.6, 23], .5, DARK); }
    k.bar(p, [-31.4, 13.6, 20.4], [31.4, 13.6, 20.8], .5, ROPE);
  }
  // Canvas over hoops, slack between them, wider at both ends, with a dark side to it and a length that has torn off
  const arch = (u, w, h, lean = 0) => [[-14.6, 21], [-15, 29], [-13, 37], [-7.6, 43.4], [0, 45.8], [7.6, 43.4], [13, 37], [15, 29], [14.6, 21]].map(([v, z]) => [u + lean * (z - 21) / 25, v * w, 21 + (z - 21) * h]), ribs = [];
  for (let i = 0; i < 6; i++) { const u = -29 + i * 11.6; ribs.push(arch(u, i % 5 ? 1 : 1.05, i % 5 ? 1 : 1.05, i ? i === 5 ? 6 : 0 : -5)); if (i < 5) ribs.push(arch(u + 5.8, .955, .95, i ? i === 4 ? 2.4 : 0 : -2)); }
  const torn = (i, m) => i === 6 && (m === 5 || m === 6);
  k.loft(at, ribs, (i, m) => torn(i, m) ? null : dice('cloth', i >> 1, m) < .1 ? GREEN : i % 2 ? SAG : CANVAS), k.loft(at, ribs.map(r => r.map(([u, v, h]) => [u * .985, v * .96, h - .9])), (i, m) => torn(i, m) ? null : SHADE);
  for (const i of [0, 2, 4, 6, 8, 10]) for (let m = 1; m < 9; m++) k.bar(at, ribs[i][m - 1], ribs[i][m], i % 10 ? .8 : 1.5, i % 10 ? HOOP : [112, 92, 66, CLOTH]);
  for (const s of [1, -1]) for (let i = 0; i < 10; i += 2) k.bar(at, [ribs[i][4 + 4 * s][0], 14.6 * s, 22.4], [ribs[i][4 + 4 * s][0] + 3, 14.9 * s, 18], .35, ROPE);
  // From behind: a tailgate on chains with a spare wheel, goods inside, a curtain drawn to one side, and two lamps
  k.hexa([[-33.4, -12.6], [-32, -12.6], [-32, 12.6], [-33.4, 12.6]].map(([u, v]) => at([u, v, 13.6])), [[-34.6, -13], [-33.4, -13], [-33.4, 13], [-34.6, 13]].map(([u, v]) => at([u, v, 21.4])), WOOD, BOARD, true);
  for (const v of [-9, 9]) k.bar(at, [-34.4, v, 13], [-35.4, v, 21.8], 1.2, STEEL);
  const spare = ([u, v, h]) => at([-35 - h, u, 17.6 + v]); k.hoop(spare, 3, 5.6, 0, 2.4, TYRE, 12), k.lathe(spare, [[3, .6], [2.6, 1.4], [.1, 1.4]], 8, m => m ? RUST : STEEL);
  k.box(at, [-28, -14], [-11.6, -2], [14.6, 24], BOARD), k.box(at, [-27, -18], [-10.6, -4], [24, 29], [94, 104, 88, TIN]), k.loft(at, [-30, -28.6, -22, -20].map((u, i) => oval(u, i % 3 ? 4.6 : 2, i % 3 ? 4.2 : 2.4, 18.6, 5.4, 8)), () => SACK, SACK), k.loft(at, [-26, -24.6, -18, -16].map((u, i) => oval(u, i % 3 ? 4.2 : 2, i % 3 ? 3.8 : 2, 25.6, 6, 8)), () => GREEN, GREEN);
  k.face([[24, -14, 15], [24, 14, 15], [24, 11, 40], [24, -11, 40]].map(at), [30, 26, 28, PLAIN]);
  k.sheet(at, [[-32.6, 14.6, 21.6], [-32.2, 9.6, 21.6], [-34.6, 7, 41], [-34.8, 13, 38]], .4, SAG);
  k.bar(at, [-33.4, 0, 46.8], [-33.4, 0, 41.6], .4, DARK), lantern(k, by(at, -33.4, 0, 37));
  for (const v of [-11.4, 11.4]) k.box(at, [-36, -34.6], [v - 1.1, v + 1.1], [15, 17.4], RUST), k.box(at, [-36.4, -35.9], [v - .8, v + .8], [15.4, 17], TAIL);
  // A seat for whoever drives, a roll on the roof, and a lamp in front
  k.box(at, [30, 35], [-11, 11], [20, 21.4], BOARD, BOARD, true), k.bar(at, [31, -10, 14], [31, -10, 20], 1.2, BEAM), k.bar(at, [31, 10, 14], [31, 10, 20], 1.2, BEAM);
  k.bar(at, [32, 14.6, 20], [33.6, 15.4, 30], .8, BEAM), lantern(k, by(at, 33.8, 15.4, 25));
  k.lathe(([u, v, h]) => at([-6 + h, u, 48.6 + v]), [[.1, 0], [2.8, 0], [3, 6], [2.8, 15], [.1, 15]], 8, [130, 60, 44, CLOTH]), k.bar(at, [-3, 0, 51.6], [-3, 0, 45], .5, ROPE);
}

// ---------- the trailer ----------

// An old holiday home of riveted tin, as round as a loaf, that somebody has lived in ever since.
function trailer(mesh, n, [r, g, b]) {
  const k = kit(mesh, 0, FINE), BAND = [r, g, b, PAINT], pane = [128, 122, 104, PANES], skin = (i, m) => dice('sheet', i, m) < .1 ? RUST : TINS[Math.floor(dice('tin', i, m) * 3)];
  const rib = (u, w, top, low) => [[-.86, 0], [-1, .16], [-1, .3], [-1, .46], [-1, .66], [-.86, .86], [-.5, .98], [0, 1], [.5, .98], [.86, .86], [1, .66], [1, .46], [1, .3], [1, .16], [.86, 0]].map(([v, h]) => [u, v * w, low + (top - low) * h]);
  k.loft(at, [[-32, 8.6, 27, 12], [-30.6, 11, 32, 9], [-27, 13, 36.4, 7.4], [-20, 14, 38.8, 7], [-10, 14.2, 39.6, 7], [0, 14.2, 39.8, 7], [10, 14.2, 39.6, 7], [20, 14, 38.8, 7], [27, 13, 36, 7.6], [30.6, 11, 31, 9.4], [32, 8.6, 26, 12.4]].map(a => rib(...a)), (i, m) => m === 2 || m === 11 ? BAND : skin(i, m), TINS[1]);
  k.box(at, [-24, 24], [-11, 11], [4.6, 7.2], DARK, DARK, true), k.bar(at, [26, -7, 7], [38, 0, 10], 1.8, STEEL), k.bar(at, [26, 7, 7], [38, 0, 10], 1.8, STEEL);
  for (const s of [1, -1]) {
    const p = side(s);
    for (const u of [-9.6, 1.8]) { const w = ([a, b, h]) => p([u + a, 12.4 + h, 5.6 + b]); k.hoop(w, 2.8, 5.6, -1.4, 1.4, TYRE, 12), k.lathe(w, [[2.8, .5], [2.4, 1], [.1, 1.2]], 7, m => m ? RUST : STEEL), k.bar(w, [cos(n / 4 * PI / 2.5) * 2.2, sin(n / 4 * PI / 2.5) * 2.2, 1.2], [-cos(n / 4 * PI / 2.5) * 2.2, -sin(n / 4 * PI / 2.5) * 2.2, 1.2], .7, DARK); }
    k.sheet(p, [[-17, 13.8, 10.6], [9.4, 13.8, 10.6], [6.8, 14, 13.2], [-14.6, 14, 13.2]], .5, RUST);
    // Windows with something in them, a door on one side, and an awning on the other
    k.box(p, [-24, -15], [13.8, 14.5], [20.6, 28], pane), k.box(p, [-12, -3], [14, 14.7], [20.4, 28.4], STEEL), k.box(p, [-11, -4], [14.4, 14.9], [21.4, 27.4], LIT);
    if (s > 0) k.box(p, [5, 14], [14, 14.7], [8.6, 32], RUST), k.box(p, [6.6, 12.4], [14.5, 15], [22.6, 28.6], LIT), k.box(p, [4.4, 14.6], [14, 18], [6, 7.2], BOARD, BOARD, true), k.box(p, [12.4, 13.2], [14.7, 15.6], [18.6, 19.8], DARK);
    else { k.box(p, [4, 20], [13.8, 14.5], [20.6, 28], pane), k.lathe(([u, v, h]) => p([-14 + h, 15.2 + u, 31.4 + v]), [[.1, 0], [1.6, 0], [1.6, 28], [.1, 28]], 7, RED); }
    k.box(p, [17, 24], [13.6, 14.6], [14, 19], [94, 104, 88, TIN]);
    k.box(p, [-32.4, -31], [6.2, 8.4], [13, 15.4], RUST), k.box(p, [-32.8, -32.2], [6.6, 8], [13.4, 15], TAIL);
  }
  // From behind: a window with a light in it, boards over half of another, a spare wheel, a bumper and a ladder
  k.box(at, [-33, -31.4], [-6.6, 6.6], [21, 27.6], STEEL), k.box(at, [-33.4, -32.8], [-5.6, 5.6], [21.8, 26.8], LIT), k.box(at, [-33.7, -33.2], [-.4, .4], [21.4, 27.2], DARK), k.sheet(at, [[-34.2, -6.8, 22.4], [-33.6, -6.8, 22.4], [-33.6, 1.8, 25], [-34.2, 1.8, 25]], 2, WOOD);
  const spare = ([u, v, h]) => at([-32.4 - h, u, 14.6 + v]); k.hoop(spare, 2.6, 5, 0, 2.4, TYRE, 12), k.lathe(spare, [[2.6, .6], [2.2, 1.4], [.1, 1.4]], 8, m => m ? RUST : STEEL);
  k.box(at, [-35.6, -33.6], [-11, 11], [6.6, 8.6], STEEL, STEEL, true), k.bar(at, [-34, -8, 7], [-26, -8, 7], 1.4, STEEL), k.bar(at, [-34, 8, 7], [-26, 8, 7], 1.4, STEEL);
  for (const v of [8.4, 11]) k.bar(at, [-33.4, v, 9], [-30.4, v, 35], .7, DARK); for (let i = 0; i < 6; i++) k.bar(at, [-33 + i * .45, 8.4, 12 + i * 4], [-33 + i * .45, 11, 12 + i * 4], .6, STEEL);
  // On its roof: a rack with bags, a stovepipe and what's left of an aerial
  for (const v of [-8, 8]) k.bar(at, [-19, v, 41.6], [9, v, 41.8], .7, DARK); for (const u of [-18, -9, 0, 8]) k.bar(at, [u, -8, 38.4], [u, -8, 41.8], .7, DARK), k.bar(at, [u, 8, 38.4], [u, 8, 41.8], .7, DARK), k.bar(at, [u, -8, 41.6], [u, 8, 41.6], .6, DARK);
  k.box(at, [-17, -8], [-6, 1], [41.8, 46.4], BOARD), k.loft(at, [-16, -14.6, -4, -2.6].map((u, i) => oval(u, i % 3 ? 3.2 : 1.6, i % 3 ? 3 : 1.6, 45, 4.6, 8)), () => GREEN, GREEN), k.box(at, [-6, 2], [-6.4, .6], [41.8, 45], [120, 60, 44, PAINT]), k.bar(at, [-13, -7, 46.6], [-13, 8, 46.6], .5, ROPE);
  k.lathe(by(at, 16, -5, 38), [[1.3, 0], [1.3, 6], [2, 6.2], [.1, 8]], 7, RUST), k.bar(at, [21, 5, 37], [22, 6, 50], .5, STEEL), k.bar(at, [21.6, 1, 46], [21.8, 10, 47], .4, STEEL), k.bar(at, [21.8, 3, 49], [22, 9, 49.6], .4, STEEL);
  k.box(at, [31.4, 32.6], [-6, 6], [20, 26.4], pane);
}

// How each is built for the ride: in `many` steps of what it does, one every so many tiles of its way, see `solid` in docs/BIOMES.md.
export const OX = (...ink) => ({many: 8, long: STRIDE / FINE / 16 / 8, build: (mesh, n) => ox(mesh, n, ink)});
export const WAGON = {many: 4, long: 10 * PI / 5 / FINE / 16 / 4, build: wagon};
export const TRAILER = (...ink) => ({many: 4, long: 5.6 * PI / 2.5 / FINE / 16 / 4, build: (mesh, n) => trailer(mesh, n, ink)});
