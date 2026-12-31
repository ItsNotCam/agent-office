// What travels the road, carved out of small cubes: a cow with two heads in front, and behind it covered wagons, or round old holiday trailers. And the halts where they stop.
import {CAR, carve, facing} from '../../voxel.js';

const {abs, floor, hypot, max} = Math;
const BLACK = [40, 36, 46], WOOD = [122, 92, 66], PLANK = [150, 116, 82], IRON = [88, 101, 113], CLOTH = [230, 216, 181], HOOP = [196, 176, 142], RED = [202, 70, 50], CREAM = [245, 233, 198], TIN = [168, 180, 182], AMBER = [228, 162, 38];
const LAMP = [255, 214, 130, 1], TAIL = [255, 84, 66, 1], PANE = [62, 84, 104];

// It goes along u, on four short legs: two necks and two heads, horns out and up, a patched hide, and a strap and shafts for the wagon.
const DARK = [44, 32, 34], HORN = [236, 222, 186], STRAP = [122, 92, 66], PINK = [226, 158, 146];
const cow = (hide, patch) => facing([CAR, 15, 17], (u, v, z) => {
  const a = abs(v), near = (p, b, h, r) => hypot(u - p, a - b, z - h) < r;
  if (z < 6 && a > 1.4 && a < 4 && [-8, 2.4].some((p, n) => abs(u - p - (n + (v > 0)) % 2 * 1.4) < 1.3)) return z < 1.5 ? DARK : hide;
  if (near(10.6, 3.6, 8.6, 1.9)) return u > 11.4 && z > 8 && z < 9.6 && a > 3 ? DARK : PINK;  // two long faces, side by side
  if (near(8.4, 3.4, 11, 2.3)) return u > 9 && z === 12 && a > 4 ? DARK : hide;
  if (abs(u - 7.4) < .8 && a > 5 && z > 11 && z < 13.6 - (6.6 - a) * .6 && a < 7) return HORN;  // horns, out and up
  if (abs(u - 7.4) < .8 && a > 6 && a < 7.2 && z >= 13 && z < 15) return HORN;
  if (hypot((u - 5.6) / 3.4, (a - 2.2) / 2, (z - 9.6) / 2.6) < 1) return hide;                 // two necks
  if (hypot((u + 3) / 8.4, v / 4.4, (z - 8.4) / 4.4) < 1) {
    if (abs(u + 1) < 1 && z > 5) return STRAP;
    return hypot((u + 41) % 8 - 4, (z + v * .7 + 40) % 7 - 3.4) < 2.1 ? patch : hide;
  }
  if (hypot(u + 7, v, z - 4.6) < 1.9) return PINK;                                             // the udder
  if (u < -3 && a > 3.6 && a < 4.7 && z === 6) return STRAP;                                   // shafts back to the wagon
  return null;
});
const wheel = (u, z, at, r) => at.some(p => { const d = hypot(u - p, z - r + .5); return d < r + .2 && (d > r - 1.2 || d < 1 || abs(u - p) < .6 || abs(z - r + .5) < .6); });
// `end` is 1 for the first, 0 for one in the middle and -1 for the last, which carries the lantern.
const wagon = end => facing([CAR, 11, 17], (u, v, z) => {
  const a = abs(v), long = CAR / 2 - 2.2;
  if (a > 3.8 && z < 7) return wheel(u, z, [-6.5, 6.5], 3.3) ? RED : null;
  if (z < 3) return null;
  if (z === 3 && u > long && u < CAR / 2 && a < 1) return WOOD;  // the shaft
  if (abs(u) > long || a > 4.6) return null;
  if (z < 7) return z === 3 ? WOOD : a > 3.4 || abs(u) > long - 1 ? (u + 40) % 4 < 1 ? WOOD : PLANK : null;
  if (end < 0 && u < -long + 1 && z > 7 && z < 10 && a < 1) return TAIL;
  const over = hypot(v / 4.8, (z - 7) / 8.6);
  if (over < 1) return abs(u) > long - 1 && over < .7 ? BLACK : (u + 40) % 5 < 1 ? HOOP : CLOTH;
  return null;
});
// A round holiday trailer of tin with a band of colour and curtains in its windows.
const trailer = (band, end) => facing([CAR, 11, 14], (u, v, z) => {
  const a = abs(v), long = CAR / 2 - 2, t = max(0, abs(u) - long + 5) / 5, top = 12.6 - t * t * 5, half = 4.6 - t * t * 1.4;
  if (z < 4 && a > 3.4 && wheel(u, z, [-2, 3], 2)) return BLACK;
  if (z === 3 && u > long && a < 1) return IRON;
  if (z < 2 || abs(u) > long || z > top || a > half || a > half - .8 && z > top - 1) return null;
  if (end < 0 && u < -long + 1.5 && z < 5 && a > 2) return TAIL;
  if (z > 6 && z < 10 && a > half - 1 && t < .6) return (u + 40) % 7 < 4 ? LAMP : TIN;
  if (z > 6 && z < 10 && t > .4) return PANE;
  return z > 3 && z < 6 ? band : TIN;
});
const covered = {front: cow([168, 88, 78], [206, 152, 130]), middle: wagon(0), back: wagon(-1)};
const modern = {front: cow([128, 100, 92], [196, 176, 150]), middle: trailer(RED, 0), back: trailer([51, 163, 154], -1)};

// A halt: a deck of planks by the road, a bench under a roof of tin on crooked posts, and a lamp. `v` counts across, towards the road.
const HALT = [46, 13, 20], halt = side => (u, v, z) => {
  const a = abs(u), b = v * side;
  if (z < 2) return a > 21 ? null : z === 1 && b > 5 ? AMBER : (floor(u + 60) % 5) ? PLANK : WOOD;
  if (z >= 14 && z < 16 && a < 15 && b < 4) return z === 14 && b > 3 ? RED : z === 15 ? (floor(u + 60) % 4 ? TIN : IRON) : null;
  if (z < 14 && a > 12 && a < 13.6 && b < -3.4 && b > -5) return WOOD;
  if (z < 14 && a > 12 && a < 13.6 && b > 2 && b < 3.4) return WOOD;
  if (z === 5 && a < 9 && b < -2.4 && b > -5.4) return RED;
  if (z < 5 && abs(a - 7) < .8 && b < -2.4 && b > -5.4) return IRON;
  if (u > 18 && u < 19.4 && b > -4 && b < -2.6) return z < 17 ? IRON : LAMP;
  if (z > 7 && z < 12 && a < 8 && b < -5 && b > -6) return (floor(u + 60) % 6) < 4 ? CREAM : RED;
  return null;
};
const kept = new Map(), once = (turn, side) => { const k = `${Math.round(turn * 100)} ${side}`; return kept.get(k) ?? kept.set(k, carve(turn, HALT, halt(side))).get(k); };
const kit = train => ({train, station: once, mouth: () => null, up: 0, hung: false, called: 'caravan'});
export const KITS = {default: kit(covered), futuristic: kit(modern), halt: side => ({size: HALT, paint: halt(side)})};
