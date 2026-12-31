// The warship as the ride shows it, close enough to count its rivets: the ship that plane.js has the parts of, plate by plate. All of it is told in quarters of those parts' units, u to the front, v to the right and h up.
import {dice} from '../../dice.js';
import {helm} from './helm.js';
import {by, kit, turned} from '../../kit.js';
import {MADE} from './skins.js';

const {PI, abs, max, min} = Math, {PLAIN, TIN, PLANK, PAINT, PANES, LAMP, IRON, FLAT, CLOTH} = MADE, FINE = 4;
const GREY = [104, 108, 106, IRON], GREYS = [GREY, [94, 98, 97, IRON], [116, 118, 112, IRON], [104, 108, 106, IRON], [98, 92, 84, TIN]], KEEL = [112, 50, 38, PAINT], KEELS = [KEEL, [100, 46, 36, PAINT], [122, 58, 42, PAINT]], UPPER = [130, 130, 120, IRON];
const DECK = [116, 94, 68, PLANK], RUST = [108, 66, 48, TIN], EDGE = [92, 56, 42, PLAIN], STEEL = [110, 107, 102, IRON], DARK = [40, 36, 38, PLAIN], BLADE = [74, 70, 68, PLAIN], MUST = [176, 136, 58, PAINT], SOOT = [40, 35, 36, PLAIN], WIRE = [58, 52, 50, PLAIN], BRONZE = [136, 102, 50, IRON];
const LIT = [255, 205, 112, LAMP], HOT = [255, 232, 160, FLAT], FIRE = [255, 158, 62, FLAT], EMBER = [206, 84, 38, FLAT], SAND = [146, 128, 92, CLOTH], TARP = [92, 100, 80, CLOTH], RAG = [140, 58, 42, CLOTH];
const CAGE = [STEEL, GREY, [92, 92, 90, IRON], [104, 74, 58, IRON]];
const at = ([u, v, h]) => [u / 16 / FINE, v / 16 / FINE, h / 16 / FINE], side = s => ([u, v, h]) => at([u, v * s, h]);
const ROTORS = [[-21.6, 1], [12.8, -1]], OUT = 21.6, HIGH = -1.4;  // where they are along it and which way they turn, how far out, and how high

// The hull, from stern to bow: how wide it is, and how high its deck and its keel are.
const HULL = [[-38, 7.4, 5.8, -5], [-34, 8.6, 5.6, -8], [-29, 9.6, 5.4, -10], [-23, 10.3, 5.2, -11], [-16, 10.5, 5.2, -11.4], [-9, 10.5, 5.2, -11.4], [-2, 10.5, 5.2, -11.4], [5, 10.4, 5.2, -11.2], [11, 9.9, 5.4, -10.8], [17, 8.8, 5.8, -10], [23, 7.1, 6.3, -8.8], [29, 4.8, 7, -6.8], [34, 2.6, 7.8, -4], [39, .3, 8.8, 1]];
const between = (u, n) => { const k = max(1, HULL.findIndex(r => r[0] >= u)), [a, b] = [HULL[k - 1], HULL[k]]; return a[n] + (b[n] - a[n]) * (u - a[0]) / (b[0] - a[0]); }, wide = u => between(u, 1), deck = u => between(u, 2);

function hull(k) {
  const half = ([u, w, d, low]) => [[0, 0], [.52, .1], [.88, .4], [1, .68], [1, 1]].map(([m, t]) => [u, m * w, low + (d - low) * t]), ribs = HULL.map(r => { const right = half(r); return [...right, ...right.map(([u, v, h]) => [u, -v, h]).reverse()]; });
  k.loft(at, ribs, (n, m) => { const s = m > 4 ? 8 - m : m; return m === 4 ? DECK : s < 2 ? KEELS[Math.floor(dice(n, m, 3) * 3)] : dice('patch', n, m) < .13 ? RUST : GREYS[Math.floor(dice('plate', n, m) * 5)]; }, GREY);
  for (const s of [1, -1]) {
    const p = side(s);
    // A rusty lip along the deck, a black line above the red, and rails with gaps in them
    for (let n = 1; n < HULL.length; n++) {
      const [[a, w, d, l], [b, W, D, L]] = [HULL[n - 1], HULL[n]];
      k.bar(p, [a, w, d], [b, W, D], .9, EDGE), k.bar(p, [a, w * .885, l + (d - l) * .405], [b, W * .885, L + (D - L) * .405], .7, DARK);
      if ((a < -26 || a > 8) && b < 38) { const [x, y] = [max(0, w - .7), max(0, W - .7)]; k.bar(p, [a, x, d], [a, x, d + 3], .5, WIRE); if (dice('rail', n, s) > .16) k.bar(p, [a, x, d + 3], [b, y, D + 3], .4, STEEL), k.bar(p, [a, x, d + 1.6], [b, y, D + 1.6], .3, WIRE); }
    }
    // Portholes, plates that were welded on, and what ran out of the scuppers
    for (let u = -33; u < 24; u += 4.4) { const w = wide(u), lit = dice('port', u, s) < .42; k.box(p, [u - 1.1, u + 1.1], [w - .5, w + .25], [.5, 2.7], STEEL, STEEL, true), k.box(p, [u - .7, u + .7], [w, w + .4], [.9, 2.3], lit ? LIT : DARK); }
    for (const [u, l, h, H, ink] of [[-15, 6, -2.4, 3.6, RUST], [-3, 4.4, -3, .2, UPPER], [3, 5, -2, 4.4, [96, 78, 62, TIN]], [-27, 4, -1.6, 3.8, MUST]]) if (dice('weld', u, s) < .75) k.box(p, [u, u + l], [wide(u + l / 2) - .4, wide(u + l / 2) + .55], [h, H], ink, ink, true);
    for (const u of [-19, -7, 9, 19]) k.box(p, [u, u + .8], [wide(u) - .3, wide(u) + .2], [1, 5], [104, 58, 40, PLAIN]);
    // Its old screws and rudders, of no use up here
    k.bar(p, [-30, 4, -9], [-37, 4, -8.4], 1.2, STEEL);
    for (let n = 0; n < 4; n++) { const t = turned(p, -37, 4, -8.4, 0, PI / 2), a = n * PI / 2 + .4, [c, d] = [Math.cos(a), Math.sin(a)]; k.sheet(t, [[c * .5 - d * .8, d * .5 + c * .8, 0], [c * 3 - d, d * 3 + c, .5], [c * 3 + d, d * 3 - c, -.3], [c * .5 + d * .8, d * .5 - c * .8, 0]], .3, BRONZE); }
    // An anchor on its chain
    for (let n = 0; n < 5; n++) k.bar(p, [28.6, 5.6, 2 - n * 1.7], [28.6 + (n % 2) * .5, 5.6, .5 - n * 1.7], .7, DARK);
    k.bar(p, [28.6, 5.6, -6.4], [28.6, 5.6, -11], 1, STEEL), k.bar(p, [26.4, 5.6, -9], [28.6, 5.6, -11.2], 1, STEEL), k.bar(p, [30.8, 5.6, -9], [28.6, 5.6, -11.2], 1, STEEL);
  }
}
// What pushes it: two burners at the stern, glowing inside.
function burners(k) {
  k.box(at, [-39.4, -37.6], [-7, 7], [-4, 4.8], RUST, RUST, true);
  for (const v of [-3.5, 3.5]) {
    const t = turned(at, -39, v, .3, 0, PI / 2);
    k.lathe(t, [[2.4, 0], [3, 1.4], [2.7, 3], [3.3, 5.4]], 10, n => n === 1 ? MUST : STEEL), k.hoop(t, 2.7, 3.35, 5, 5.7, SOOT, 10);
    k.lathe(t, [[2.7, 5.2], [2, 2.4]], 10, EMBER), k.lathe(t, [[2, 2.4], [1.1, 2]], 10, FIRE), k.lathe(t, [[1.1, 2], [.05, 2]], 10, HOT);
  }
  k.box(at, [-39.6, -39.2], [-.7, .7], [2.6, 4], LIT);
}
// A turret: a ring, a house of sloping plates and two long guns.
function turret(k, u, way) {
  const d = deck(u), t = turned(at, u, 0, d, way > 0 ? 0 : PI);
  k.lathe(t, [[4.6, -.4], [4.6, 1], [4, 1.2]], 10, STEEL);
  k.hexa([[-4.2, -4], [3.6, -3.2], [3.6, 3.2], [-4.2, 4]].map(([a, b]) => t([a, b, 1.2])), [[-3.6, -3.4], [1.8, -2.5], [1.8, 2.5], [-3.6, 3.4]].map(([a, b]) => t([a, b, 4.4])), UPPER, GREY);
  k.box(t, [-2.8, -.8], [-1, 1], [4.4, 5], RUST), k.box(t, [-3.4, -2.2], [1.6, 2.6], [4.4, 5.4], STEEL), k.box(t, [-1.4, 1.2], [-3.6, -3.1], [1.8, 3.6], MUST);
  for (const v of [-1.3, 1.3]) k.bar(t, [2.4, v, 2.9], [5.4, v, 3.05], 1.5, STEEL), k.bar(t, [5.4, v, 3.05], [11, v, 3.4], .9, DARK), k.bar(t, [10.2, v, 3.35], [11.4, v, 3.42], 1.3, STEEL);
}
// The bridge in steps, with the wheelhouse on top, the funnel behind it, and a mast of girders between them.
function bridge(k) {
  const pane = [120, 122, 114, PANES];
  k.box(at, [-27, -9], [-7.6, 7.6], [5, 11.4], GREY, DECK), k.box(at, [-20, -9.2], [-6, 6], [11.4, 16], UPPER, STEEL);
  for (const s of [1, -1]) {
    const p = side(s);
    k.box(p, [-25.6, -17], [7.4, 7.9], [7.6, 10], pane), k.box(p, [-12.6, -10.2], [7.4, 7.9], [5.4, 10], DARK), k.box(p, [-10.1, -9.7], [7.6, 9.8], [5.4, 10], RUST);  // a row of windows, and a door that stands open
    k.box(p, [-18.6, -11], [5.8, 6.3], [12.8, 15], pane), k.box(p, [-16, -13], [7.5, 8], [5.6, 8.8], MUST);
    // The wings of the bridge, on props, with a lamp on each
    k.box(p, [-16, -10], [4.6, 10.4], [15.6, 16.2], STEEL, DECK, true), k.bar(p, [-15, 6, 12], [-15, 10, 15.6], .6, WIRE), k.bar(p, [-11, 6, 12], [-11, 10, 15.6], .6, WIRE);
    for (const u of [-16, -10]) k.bar(p, [u, 10.2, 16], [u, 10.2, 18.6], .5, WIRE);
    k.bar(p, [-16, 10.2, 18.6], [-10, 10.2, 18.6], .5, STEEL), k.bar(p, [-16, 10.2, 17.3], [-10, 10.2, 17.3], .3, WIRE);
    k.bar(p, [-11, 9, 16], [-11, 9, 18], .6, WIRE), k.box(p, [-12, -10], [8, 10], [18, 19.8], DARK), k.box(p, [-10.1, -9.8], [8.3, 9.7], [18.3, 19.5], LIT);
    // A boat that hangs from two arms, under a cover
    const boat = by(p, -21.8, 9.6, 8.6);
    k.loft(boat, [[-4.6, .3], [-3, 1.5], [0, 1.9], [3, 1.5], [4.8, .2]].map(([u, w]) => [[u, 0, -.3 + abs(u) * .2], [u, w, 1], [u, w, 2.4], [u, -w, 2.4], [u, -w, 1], [u, 0, -.3 + abs(u) * .2]]), (n, m) => m === 2 ? TARP : [150, 140, 116, PAINT]);
    for (const u of [-3.4, 3.4]) k.bar(boat, [u, -2.4, -3.2], [u, -1.6, 5], .6, STEEL), k.bar(boat, [u, -1.6, 5], [u, .6, 5.4], .6, STEEL), k.bar(boat, [u, .4, 5.3], [u, .4, 2.4], .25, WIRE);
  }
  k.box(at, [-9.2, -8.7], [-4.6, 4.6], [12.6, 15], pane), k.box(at, [-9.2, -8.8], [-3, 3], [6, 10.6], RUST), k.box(at, [-27.4, -26.9], [-5.4, -.6], [7, 10.2], pane), k.box(at, [-27.4, -26.9], [1.4, 4.4], [5.2, 10], DARK), k.box(at, [-20.4, -19.9], [-4.6, 4.6], [12.6, 14.8], pane);
  // The wheelhouse: lit all round, with a frame between its windows and a roof of tin
  k.box(at, [-18.4, -9.8], [-4.9, 4.9], [16, 17], GREY), k.box(at, [-18.1, -10.1], [-4.6, 4.6], [17, 19.6], LIT);
  for (const u of [-18.2, -15.4, -12.8, -10]) for (const v of [-4.7, 4.7]) k.bar(at, [u, v, 16.6], [u, v, 19.8], .7, DARK);
  for (const v of [-2.4, 0, 2.4]) for (const u of [-18.2, -10]) k.bar(at, [u, v, 16.6], [u, v, 19.8], .6, DARK);
  k.hexa([[-19.4, -5.8], [-8.6, -5.8], [-8.6, 5.8], [-19.4, 5.8]].map(([u, v]) => at([u, v, 19.6])), [[-19, -5.4], [-9.4, -5.4], [-9.4, 5.4], [-19, 5.4]].map(([u, v]) => at([u, v, 20.8])), RUST, [116, 88, 66, TIN], true);
  k.box(at, [-18, -15.4], [1.6, 4], [20.8, 22], STEEL), k.lathe(by(at, -11.6, -3), [[.8, 20.8], [.8, 22.2], [1.3, 22.4], [.1, 23]], 6, STEEL);
  // The mast, a dish that lost a piece, and wires to the stern
  const top = 31, girder = (h, w) => [[-15 - w, -w], [-15 + w, -w], [-15 + w, w], [-15 - w, w]].map(([u, v]) => [u, v, h]), steps = [[20.8, 1.9], [24, 1.4], [27, 1], [top, .5]];
  for (let n = 1; n < 4; n++) { const [a, b] = [girder(...steps[n - 1]), girder(...steps[n])]; for (let m = 0; m < 4; m++) k.bar(at, a[m], b[m], .45, STEEL), k.bar(at, a[m], b[(m + 1) % 4], .3, WIRE), k.bar(at, b[m], b[(m + 1) % 4], .35, WIRE); }
  k.bar(at, [-15, -6, 27.4], [-15, 6, 27.4], .5, STEEL), k.bar(at, [-15, -3.6, 29.6], [-15, 3.6, 29.6], .4, STEEL), k.bar(at, [-15, 0, top], [-15, 0, top + 4], .35, WIRE), k.box(at, [-15.5, -14.5], [-.5, .5], [top + 3.4, top + 4.2], [255, 84, 66, LAMP]);
  const dish = turned(at, -13.6, 0, 25.4, .5, -1);
  for (let n = 0; n < 9; n++) if (n !== 6) { const p = (r, h, m) => { const a = m / 9 * 2 * PI; return dish([Math.cos(a) * r, Math.sin(a) * r, h]); }; k.hexa([p(.3, 0, n), p(3.6, 1.4, n), p(3.6, 1.4, n + 1), p(.3, 0, n + 1)], [p(.3, .3, n), p(3.6, 1.7, n), p(3.6, 1.7, n + 1), p(.3, .3, n + 1)], n % 3 ? [146, 138, 118, TIN] : RUST, n % 3 ? [146, 138, 118, TIN] : RUST, true); }
  for (const s of [1, -1]) k.bar(at, [-15, s * 5.8, 27.4], [-37, s * 5, 9], .22, WIRE), k.bar(at, [-15, s * 5.8, 27.4], [-10, s * 10.2, 18.6], .22, WIRE);
  // Rags of a flag, without anything on it
  const pole = by(at, -36.6, 0, 5.8); k.bar(pole, [0, 0, 0], [-1.6, 0, 9], .5, WIRE);
  for (const [a, b, w] of [[0, 2, 0], [2, 4.4, .7], [4.4, 6.2, -.3]]) k.sheet(pole, [[-1.4 - a, w * .4, 5.2 - a * .1], [-1.4 - b, -w, 5.4 - b * .22], [-1.4 - b, -w + .2, 5.6 - b * .22], [-1.4 - a, w * .4 + .2, 5.4 - a * .1]], b > 5 ? 2 : 3.2, RAG);
  // The funnel, raked, with a band round it and soot on top
  const funnel = ([u, v, h]) => at([-23.4 + u * 1.25 - (h - 11) * .12, v * .95, h]);
  k.lathe(funnel, [[3.3, 11], [3.1, 14.4], [3.1, 16.6], [3, 19], [3.3, 19.4], [3.2, 21.6]], 10, n => n === 1 ? MUST : n > 2 ? SOOT : RUST), k.lathe(funnel, [[3.2, 21.6], [2.6, 21.6], [2.4, 18.6], [.1, 18.6]], 10, SOOT);
  for (const s of [1, -1]) k.bar(at, [-26.6, s * 1.6, 11], [-27.4, s * 1.6, 20.6], .7, STEEL), k.bar(at, [-23.5, s * 3, 19], [-23.5, s * 7.2, 11.4], .22, WIRE);
}
// A rotor in its cage of steel, on an arm of girders, hung from the ship by cables.
const rotors = k => { for (const s of [1, -1]) for (const [u] of ROTORS) {
  const p = side(s), t = by(p, u, OUT, HIGH), w = wide(u) - .6;
  k.hoop(t, 6.7, 8, -1.7, 2.3, n => n % 8 === 3 ? MUST : CAGE[Math.floor(dice('cage', u, s, n) * 4)], 16), k.hoop(t, 7.9, 8.4, .1, .8, DARK, 16);
  k.lathe(t, [[.3, -5.2], [1.4, -4.6], [2, -3], [1.7, -.6], [.9, 0], [.8, 1.2], [.1, 1.8]], 8, n => n < 2 ? RUST : n < 4 ? STEEL : DARK);
  for (let n = 0; n < 6; n++) { const a = n * PI / 3 + .3; k.bar(t, [Math.cos(a) * 1.4, Math.sin(a) * 1.4, -1.5], [Math.cos(a) * 7, Math.sin(a) * 7, -1.3], .6, n % 2 ? STEEL : RUST); }
  for (const a of [.8, .8 + PI / 2]) k.bar(t, [Math.cos(a) * 7.4, Math.sin(a) * 7.4, 2.4], [-Math.cos(a) * 7.4, -Math.sin(a) * 7.4, 2.4], .4, WIRE);
  for (const x of [-2.4, 2.4]) {
    k.bar(p, [u + x, w, HIGH - 2.2], [u + x * .6, OUT, HIGH - 2.6], 1.3, RUST), k.bar(p, [u + x, w - 1, -7], [u + x * .8, OUT - 7, HIGH - 2.6], 1, STEEL);
    for (let n = 0; n < 2; n++) k.bar(p, [u + x * (n % 2 ? -1 : 1), w + n * 2.4, HIGH - 2.3], [u + x * (n % 2 ? 1 : -1), w + 2.4 + n * 2.4, HIGH - 2.4], .5, WIRE);
    k.bar(p, [u + x, OUT - 7.2, HIGH + 2.2], [u + x * .5, wide(u) - 1, deck(u) + 4.6], .3, WIRE);
  }
  k.box(p, [u - 3.2, u + 3.2], [w - .4, w + 1.4], [HIGH - 4.6, HIGH - .4], STEEL, STEEL, true), k.bar(p, [u, wide(u) - 1, deck(u) - .4], [u, wide(u) - 1, deck(u) + 4.8], 1, STEEL);
} };
// What lies about on deck, and who's on watch.
function cargo(k) {
  const d = 5.2, crate = (u, v, w, l, h, ink, z = d) => { k.box(at, [u, u + l], [v, v + w], [z, z + h], ink), k.box(at, [u - .1, u + l + .1], [v - .1, v + w + .1], [z + h * .42, z + h * .58], WIRE); };
  crate(8.4, -7.6, 3.6, 4, 3, [128, 98, 62, PLANK]), crate(9.2, -7, 2.4, 2.6, 2, RUST, d + 3), crate(12.8, -6.2, 2.4, 1.6, 2.2, [94, 104, 88, TIN]), crate(8.4, 4.4, 2.6, 2.6, 2.4, [94, 104, 88, TIN]);
  k.hexa([[11.4, 3.2], [15, 3], [15.2, 6.2], [11.6, 6.8]].map(([u, v]) => at([u, v, d])), [[12.1, 3.8], [14.3, 3.7], [14.4, 5.6], [12.3, 6]].map(([u, v]) => at([u, v, d + 2.6])), TARP);
  for (const [u, v] of [[14.8, -5.4], [-33, 5.4], [-33.4, -5], [-31.4, 6.2]]) k.lathe(by(at, u, v, deck(u)), [[.9, 0], [1, .8], [.9, 1.3], [1, 2], [.9, 2.6], [.05, 2.6]], 7, n => n === 2 ? MUST : RUST);
  for (const s of [1, -1]) for (let n = 0; n < 4; n++) for (let m = 0; m < 2 - (n === 3); m++) k.limb(turned(side(s), -7.4 + n * 2.5 + m * 1.2, 7.4, d + m, 0, 0), [0, 0, 1.1], [0, 0, 0], .7, 1.15, SAND);
  k.lathe(by(at, 32.4, 0, deck(32.4)), [[1.1, 0], [.7, .4], [.7, 1.4], [1.2, 1.7], [.1, 1.8]], 7, STEEL), k.box(at, [24.8, 28], [-1, 1], [deck(26), deck(26) + 1.6], STEEL);
  for (const [u, v, h, ink] of [[14.6, 5.6, deck(14.6), [104, 80, 56, CLOTH]], [-30, -6.4, deck(-30), [84, 90, 78, CLOTH]], [-13, 8.6, 16.2, [120, 62, 44, CLOTH]]]) {
    const p = by(at, u, v, h);
    k.box(p, [-.3, .3], [-.65, .65], [0, 1.7], [58, 52, 48, PLAIN]), k.limb(p, [0, 0, 3.6], [0, 0, 1.6], .62, .8, ink), k.box(p, [-.5, .5], [-.5, .5], [3.6, 4.6], [186, 144, 112, PLAIN], [70, 54, 44, PLAIN]);
  }
}
// From on board it's so close that its dots are smaller.
export function body(mesh, within) {
  const k = kit(mesh, 0, FINE, within ? 3 : 1);
  hull(k), burners(k), turret(k, 20.4, 1), turret(k, -31.4, -1), bridge(k), rotors(k), cargo(k);
  if (within) helm(mesh);
}
// What changes twelve times a second: the blades, each pair of rotors the other way round, and the flames.
export function frame(mesh, n) {
  const k = kit(mesh, 0, FINE);
  for (const s of [1, -1]) for (const [u, way] of ROTORS) for (let b = 0; b < 4; b++) {
    const t = turned(side(s), u, OUT, HIGH + .7, way * (n * PI / 8 + b * PI / 2));
    k.sheet(t, [[.7, -.8, -.5], [5.4, -1.1, -.4], [5.4, 1.1, .4], [.7, .8, .4]], .3, BLADE), k.sheet(t, [[5.4, -1.1, -.4], [6.5, -1, -.35], [6.5, 1, .35], [5.4, 1.1, .4]], .3, MUST);
  }
  for (const v of [-3.5, 3.5]) { const long = [5, 7.4, 4, 6.4][(n + (v > 0)) % 4], t = turned(at, -39, v, .3, 0, PI / 2); k.lathe(t, [[1.9, 3], [2.2, 5.4], [1.3, 5.4 + long * .5], [.05, 5.4 + long]], 7, m => m < 1 ? HOT : m < 2 ? FIRE : EMBER); }
}
