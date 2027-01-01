// Where the warship is steered from, as whoever does it sees it: an open stand before the bridge, with a wheel, a desk of gauges out of three other ships, and a frame that has lost most of its glass.
import {by, kit} from '../../kit.js';
import {MADE} from './skins.js';

const {PI, cos, sin} = Math, {PLAIN, TIN, PLANK, PAINT, LAMP, IRON, FLAT, CLOTH} = MADE;
const GREEN = [92, 104, 92, PAINT], STEEL = [108, 106, 102, IRON], RUST = [116, 68, 48, IRON], TINNY = [112, 68, 48, TIN], BRASS = [156, 116, 58, IRON], DARK = [30, 27, 30, PLAIN], WIRE = [52, 46, 46, PLAIN], WOOD = [120, 82, 52, PLANK], WORN = [150, 108, 70, PLAIN], CREAM = [214, 198, 156, PLAIN];
const TICK = [255, 222, 150, FLAT], NEEDLE = [255, 112, 72, FLAT], LIT = [255, 205, 112, LAMP], AMBER = [255, 176, 66, FLAT], LEAF = [132, 200, 92, FLAT], RED = [232, 74, 54, FLAT], GLASS = [150, 172, 170, PLAIN], RAG = [134, 58, 42, CLOTH], CANVAS = [150, 134, 100, CLOTH];

// In 48ths of the units of plane.js. The eyes are at -50, 0, 131, and see about as far down as 63 and out to 110 where the desk is.
export function helm(mesh) {
  const FINE = 48, k = kit(mesh, 0, FINE), at = ([u, v, h]) => [u / 16 / FINE, v / 16 / FINE, h / 16 / FINE];
  // The desk, which slopes towards you: `on` is across it, up its slope and out from it
  const on = ([a, b, c]) => at([54 + .675 * b - .737 * c, a, 80 + .737 * b + .675 * c]), W = 112;
  k.hexa([[54, -W], [92, -W], [92, W], [54, W]].map(([u, v]) => at([u, v, 30])), [[54, -W, 80], [92, -W, 105], [92, W, 105], [54, W, 80]].map(at), GREEN);
  for (const [a, b, ink] of [[-W, -70, RUST], [-69, -36, GREEN], [-35, 35, STEEL], [36, 72, GREEN], [73, W, [104, 96, 78, PAINT]]]) k.box(on, [a, b], [1, 33], [0, 1.6], ink, ink, true);
  k.box(at, [75, 96], [-W - 3, W + 3], [104, 108], TINNY), k.bar(at, [53, -W, 79.6], [53, W, 79.6], 5, WOOD);
  const gauge = (a, b, r, turn, ink = BRASS) => {
    const g = by(on, a, b, 1.6);
    k.hoop(g, r, r * 1.24, 0, 3.4, ink, 16), k.lathe(g, [[r, .8], [.1, .8]], 16, DARK);
    for (let n = 0; n < 9; n++) { const t = (n / 8 * 1.5 - .25) * PI, [c, s] = [cos(t), sin(t)]; k.face([[c * r * .72 - s * .6, s * r * .72 + c * .6, 1.2], [c * r * .72 + s * .6, s * r * .72 - c * .6, 1.2], [c * r * .9 + s * .6, s * r * .9 - c * .6, 1.2], [c * r * .9 - s * .6, s * r * .9 + c * .6, 1.2]].map(g), n > 6 ? NEEDLE : TICK); }
    const [c, s] = [cos(turn), sin(turn)]; k.face([[-s * .9 - c * 2, c * .9 - s * 2, 1.7], [s * .9 - c * 2, -c * .9 - s * 2, 1.7], [c * r * .78 + s * .3, s * r * .78 - c * .3, 1.7], [c * r * .78 - s * .3, s * r * .78 + c * .3, 1.7]].map(g), NEEDLE), k.lathe(g, [[1.6, 1.6], [1.4, 2.6], [.1, 2.6]], 7, ink);
  };
  gauge(-94, 18, 10, 2.2), gauge(-54, 19, 11.4, .7, STEEL), gauge(-22, 21, 8, 1.9), gauge(22, 21, 8, -.3), gauge(54, 19, 11.4, 2.6), gauge(0, 22, 9, 1.2, STEEL);
  // Lamps, switches and knobs, and a strip with something scratched on it
  for (const [a, b, ink] of [[-76, 27, AMBER], [-76, 19, LEAF], [-76, 11, DARK], [38, 29, RED], [38, 22, DARK], [70, 29, LEAF], [70, 22, LEAF]]) k.lathe(by(on, a, b, 1.6), [[2.4, 0], [2.4, 1.2], [1.7, 1.4]], 8, BRASS), k.lathe(by(on, a, b, 1.6), [[1.7, 1.2], [1.2, 2.8], [.1, 3]], 8, ink);
  for (let n = 0; n < 6; n++) { const a = -30 + n * 12; k.box(on, [a - 2, a + 2], [5, 9], [1.6, 2.4], DARK), k.bar(on, [a, 7, 2], [a, 7 + (n % 3 ? 2.4 : -2.4), 6.4], 1.4, CREAM); }
  k.box(on, [-66, -42], [2.6, 5.6], [1.6, 2.1], CREAM), k.box(on, [44, 64], [2.6, 5.6], [1.6, 2.1], CREAM);
  // A radio, tied on with wire, its cables, and a sheet with a route drawn on it
  const set = by(at, 60, 91, 90); k.box(set, [0, 30], [-17, 17], [0, 24], [96, 74, 54, PAINT]), k.box(set, [-1, 0], [-15, 3], [4, 20], DARK), k.box(set, [-1.4, 0], [5.6, 14.6], [13, 19], LIT);
  for (let n = 0; n < 5; n++) k.box(set, [-1.6, -.8], [-14, 2], [5.4 + n * 3, 6.4 + n * 3], STEEL);
  for (const v of [7.4, 12.6]) k.lathe(([a, b, c]) => set([-c, v + a, 7 + b]), [[2.2, 0], [2, 3], [.1, 3]], 8, CREAM);
  for (const [v, w] of [[-13, 3], [-8, -4], [10, 2]]) k.bar(set, [30, v, 2], [36, v + w, 40], 1.2, WIRE);
  k.bar(set, [12, -15, 24], [18, -21, 104], 1, STEEL);
  k.face([[78, -58, 108.4], [93, -62, 108.4], [94, -100, 108.4], [77, -96, 108.4]].map(at), [186, 168, 126, CLOTH]);
  // A mug, and a cog on a spring that somebody glued on
  k.lathe(by(at, 86, -46, 108), [[3.6, 0], [3.8, 8], [3.2, 8], [3, 6.4], [.1, 6.4]], 9, n => n > 2 ? DARK : [150, 60, 46, PAINT]), k.bar(at, [86, -42.4, 110], [86, -39.6, 113.6], 1.2, [150, 60, 46, PLAIN]);
  for (let n = 0; n < 6; n++) k.bar(at, [84, 34 + (n % 2) * 2.4 - 1.2, 108 + n * 1.5], [84, 34 - (n % 2) * 2.4 + 1.2, 109.5 + n * 1.5], .8, STEEL);
  k.hoop(([a, b, c]) => at([84 - c, 34 + a, 121.6 + b]), 1.8, 4, -.8, .8, BRASS, 8);
  // The wheel, of which only the upper half shows, with a rag round one of its handles
  const wheel = ([a, b, c]) => at([33 + b * .22 - c, a, 58 + b]), R = 27;
  k.hoop(wheel, R - 3.4, R, -1.8, 1.8, n => n % 5 ? WOOD : BRASS, 20), k.hoop(wheel, R - 2.4, R - 1, 1.8, 2.3, BRASS, 20), k.lathe(wheel, [[7, -2], [7, 2], [4, 4], [.1, 4.4]], 10, BRASS);
  for (let n = 0; n < 8; n++) { const t = n * PI / 4 + .2, [c, s] = [cos(t), sin(t)]; k.bar(wheel, [c * 5, s * 5, 0], [c * R, s * R, 0], 2.6, WOOD), k.bar(wheel, [c * R, s * R, 0], [c * (R + 8.4), s * (R + 8.4), 0], 3, n === 2 ? RAG : WORN), k.bar(wheel, [c * (R + 8), s * (R + 8), 0], [c * (R + 9.6), s * (R + 9.6), 0], 3.8, WOOD); }
  // To the left what tells the engines how fast: a drum on a post, with a handle at either side
  const drum = ([a, b, c]) => at([44 + a, -84 + c, 86 + b]);
  k.bar(at, [44, -84, 30], [44, -84, 78], 7, BRASS), k.lathe(drum, [[.1, -6], [11, -6], [12, -4], [12, 4], [11, 6], [.1, 6]], 14, n => n === 0 || n === 4 ? CREAM : BRASS);
  for (const [c, t] of [[-8, 1.9], [8, 1.2]]) k.bar(drum, [0, 0, c], [cos(t) * 19, sin(t) * 19, c], 2.4, STEEL), k.bar(drum, [cos(t) * 17, sin(t) * 17, c], [cos(t) * 23, sin(t) * 23, c], 4.4, c < 0 ? DARK : [150, 52, 40, PAINT]);
  // The frame of the screen: girders with bolts, one of them bent, and shards in its corners
  const S = 88, foot = [[S, -106], [S + 6, -38], [S + 6, 38], [S, 106]], head = [[S - 12, -98, 186], [S - 4, -36, 193], [S - 3, 39, 192], [S - 12, 98, 185]];
  foot.forEach(([u, v], n) => { k.bar(at, [u, v, 104], head[n], n % 3 ? 5.4 : 8.4, n % 2 ? RUST : STEEL); if (n < 3) k.bar(at, head[n], head[n + 1], 7.4, n === 1 ? STEEL : RUST), k.bar(at, [u, v, 109], [...foot[n + 1], 109], 5, STEEL); });
  for (const [u, v, h] of [...head, ...foot.map(p => [...p, 109])]) k.box(at, [u - 6, u - 3], [v - 6.4, v + 6.4], [h - 6, h + 6], RUST), [[-4, -4], [4, -4], [4, 4], [-4, 4]].forEach(([a, b]) => k.lathe(([x, y, z]) => at([u - 6 - z, v + a + x, h + b + y]), [[1.2, 0], [.9, 1], [.1, 1.2]], 6, CREAM));
  for (const tri of [[[S + 4, -36, 111], [S + 4, -8, 111], [S + 3, -35, 133]], [[S - 4, 37, 190], [S - 4, 12, 190], [S - 2, 37, 171]], [[S + 4, 40, 111], [S + 2, 62, 111], [S + 3, 40, 122]], [[S - 11, -95, 184], [S - 8, -72, 187], [S - 7, -97, 160]]]) k.face([...tri, tri[2]].map(at), GLASS);
  // What hangs from it: a lantern, a bell, wires, and a strip of an awning
  k.bar(at, [S - 8, -68, 189], [S - 8, -68, 180], .8, WIRE);
  const lamp = by(at, S - 8, -68, 164); k.lathe(lamp, [[5.4, 11], [2, 15], [.6, 16.4]], 8, RUST), k.lathe(lamp, [[3.8, 1.6], [4.2, 6], [3.8, 11]], 8, LIT), k.lathe(lamp, [[.1, 0], [5, 0], [5, 1.8], [3.8, 2]], 8, RUST); for (let n = 0; n < 4; n++) { const t = n * PI / 2 + .6; k.bar(lamp, [cos(t) * 4.8, sin(t) * 4.8, 1], [cos(t) * 4.8, sin(t) * 4.8, 11.6], .8, WIRE); }
  k.bar(at, [S - 8, 68, 189], [S - 8, 68, 179], 1, WIRE), k.lathe(by(at, S - 8, 68, 168), [[6, 0], [5.2, 1.4], [3.6, 5], [3, 9], [1.4, 11], [.1, 11.4]], 10, BRASS), k.bar(at, [S - 8, 68, 170], [S - 8, 68.6, 164.6], 1.4, DARK), k.box(at, [S - 9, S - 7], [67.4, 69.4], [154, 165], RAG);
  for (const [a, b, dip] of [[0, 1, 9], [1, 2, 6], [2, 3, 11]]) { const p = head[a], q = head[b], mid = [(p[0] + q[0]) / 2 - 3, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 - dip]; k.bar(at, p, mid, 1.2, WIRE), k.bar(at, mid, q, 1.2, WIRE); }
  for (let n = 0; n < 9; n++) { const v = -100 + n * 22.2, low = [9, 4, 12, 3, 7, 14, 5, 10, 6][n]; k.sheet(at, [[S - 14, v, 196 - low], [S - 14, v + 22, 196 - low * .7], [S - 12, v + 22, 212], [S - 12, v, 212]], .6, n % 4 === 1 ? RAG : CANVAS); }
  // Sides of plate with a rail on top
  for (const s of [-1, 1]) k.hexa([[86, 106], [-120, 118], [-120, 121], [86, 109]].map(([u, v]) => at([u, v * s, 40])), [[86, 106], [-120, 118], [-120, 121], [86, 109]].map(([u, v]) => at([u, v * s, 98])), s > 0 ? GREEN : TINNY), k.bar(at, [86, 108 * s, 100], [-120, 120 * s, 100], 5, WOOD);
}
