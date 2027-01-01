// The island tram: turquoise below and cream above, teak round its windows, a canvas roof with a raised middle, and flowers along its eaves. It's carved with voxel.js, for the map, and coach.js has it for the ride. Its stations
// are decks on legs with a roof of palm leaves.
import {dice} from '../../dice.js';
import {CAR, LONG, WARM, carve, facing, mouth} from '../../voxel.js';
import {BACK, FRONT, MIDDLE} from './coach.js';

const {abs, floor} = Math;
const TEAL = [44, 148, 146], CREAM = [246, 234, 204], WOOD = [134, 80, 50], ROOF = [240, 228, 200], CORAL = [226, 92, 74], DARK = [42, 36, 42], GOLD = [232, 180, 80], LEAF = [74, 132, 60], BLOOM = [[224, 52, 60], [248, 196, 70]];
const coach = (end, solid) => Object.assign(facing([CAR, 8.5, 12], (u, v, z) => {
  const t = end ? Math.max(0, (u * end - CAR / 2 + 3) / 3) : 0, half = 4.2 - 1.5 * t * t, side = abs(v) > half - 1.1, b = abs(v);
  if (abs(u) > CAR / 2 - (end ? 0 : .3) || b > half) return null;
  if (z > 9) return b < 1.9 && abs(u) < CAR / 2 - 2 ? z < 11 ? WARM : TEAL : null;  // the raised middle of its roof, with windows along it
  if (z === 9) return b < half - .9 ? ROOF : null;
  if (z === 8) return side ? CORAL : ROOF;
  if (z < 1) return DARK;
  if (z === 7 && side) return floor(u + 40) % 3 ? LEAF : BLOOM[floor((u + 40) / 3) % 2];
  if (t > .7 && z < 4) return b < 1 && z > 1 ? end > 0 ? [255, 240, 190, 1] : [255, 84, 66, 1] : TEAL;
  if (z > 4) return (u + 40) % 4 < 2.8 ? WARM : WOOD;
  return z === 4 ? GOLD : TEAL;
}), {solid});
// A station by the line: a deck on posts, a wall of bamboo, a roof of palm leaves, and lanterns. `v * side` is towards the track.
const STRAW = [[212, 176, 108], [190, 150, 88], [228, 196, 130]], PLANK = [[176, 130, 84], [150, 106, 68]];
const halt = side => (u, v, z) => {
  const a = abs(u), b = v * side, luck = dice(`halt ${floor(u)} ${floor(b)} ${z}`);
  if (z < 3) return z > 0 ? b > 5.4 && z === 2 ? CREAM : PLANK[floor(u / 2 + 40) % 2] : a % 8 < 2 ? WOOD : null;
  const roof = 12 + (6.4 - abs(b + .6)) * .62 - Math.max(0, a - 15) * .6;
  if (a < 24 && abs(b + .6) < 6.2 && z >= 12 && z < roof) return STRAW[floor(luck * 3)];
  if (z === 11 && b > 4 && b < 5.6 && a < 23) return floor(u + 40) % 3 ? LEAF : BLOOM[floor((u + 40) / 3) % 2];
  if (z < 12 && a < 20 && b < -4 && b > -5.4) return z > 6 && z < 10 && floor((u + 40) / 6) % 2 ? WARM : floor(u + 40) % 2 ? [206, 172, 104] : [176, 142, 84];
  if (z < 12 && b > 2 && b < 3.4 && [20, 7].some(p => abs(a - p) < .8)) return WOOD;
  return a > 8 && a < 14 && b < -1 && b > -3 && z < 5 ? CORAL : null;
};
export const KIT = {train: {front: coach(1, FRONT), middle: coach(0, MIDDLE), back: coach(-1, BACK)}, station: (turn, side) => carve(turn, [LONG, 13, 18], halt(side)), mouth, up: 0, hung: false, called: 'island tram'};
