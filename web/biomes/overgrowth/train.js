// The old train, as run down as a thing can be and still go: rust all over, its paint down to a few scraps, windows smashed or boarded up, holes clean through it, and growth on the roof
// that trails down its sides. It's carved with voxel.js, for the map, and coach.js has it for the ride, close enough to look inside.
import {dice} from '../../dice.js';
import {BACK, FRONT, MIDDLE} from './coach.js';
import {CAR, LONG, WARM, carve, facing, mouth} from '../../voxel.js';

const RUST = [[122, 66, 40], [150, 86, 46], [92, 52, 38]], PAINT = [160, 156, 136], FADED = [72, 106, 102], METAL = [86, 84, 80], DARK = [30, 28, 32], BOARD = [112, 86, 58], LEAF = [[65, 106, 49], [91, 138, 60], [45, 79, 40]];
const {abs, floor} = Math;
const coach = (end, n, solid) => Object.assign(facing([CAR, 8.5, 11], (u, v, z) => {
  const t = end ? Math.max(0, (u * end - CAR / 2 + 9) / 9) : 0, tall = 9.5 - 4.5 * t * t, half = 4.2 - 1.6 * t * t;
  // Its lumps of luck: `big` for patches, `small` for single dots.
  const big = dice(`${n} ${floor(u / 3)} ${floor(z / 2)} ${v > 0}`), small = dice(`${n} ${floor(u)} ${floor(v)} ${floor(z)}`), side = abs(v) > half - 1.3;
  if (abs(u) > CAR / 2 - (end ? 0 : .3) || abs(v) > half) return null;
  if (z > tall) {  // what grows on the roof
    return z <= tall + 1.6 && abs(v) < half - .6 && dice(`${n} roof ${floor(u / 2)} ${floor(v / 2)}`) > .58 ? LEAF[floor(small * 3)] : null;
  }
  if (side && z > 1 && dice(`${n} trail ${floor(u / 1.5)} ${v > 0}`) > .8 && z > tall - 2 - dice(`${n} long ${floor(u / 1.5)}`) * 7) return LEAF[floor(small * 3)];
  if (z < 1) return small > .7 ? RUST[2] : DARK;
  if (side && z > 1.5 && big > .93) return small > .5 ? DARK : null;  // holes
  if (z > tall - 1.2 && abs(v) < half - 1.2 && t < .3) return big > .5 ? RUST[floor(small * 3)] : METAL;
  if (t > .82 && z < 3) return end > 0 && v > 1 ? WARM : DARK;  // one lamp still burns
  if (t > .3 && z > 3) return small > .6 ? METAL : DARK;
  if (z >= 5 && z <= 7) {
    if (((u + 40) % 4) >= 2.6) return big > .45 ? RUST[0] : METAL;
    const pane = dice(`${n} pane ${floor((u + 40) / 4)} ${v > 0}`);
    return pane > .78 ? WARM : pane > .5 ? (floor(z) === 6 ? DARK : BOARD) : small > .85 ? METAL : DARK;
  }
  if (big > .42) return RUST[floor(dice(`${n} ${floor(u / 2)} ${floor(z / 2)}`) * 3)];
  if (z === 2 || z === 3) return small > .3 ? FADED : RUST[1];
  return small > .25 ? PAINT : METAL;
}), {solid});
// A station up on the line's legs: planks and rust, a roof of dented sheet with holes and moss, sandbags, and one lamp that still burns. `v * side` is towards the track.
export const HIGH = 30, SHEET = [[104, 116, 112], [122, 82, 58], [86, 98, 96]];
const halt = side => (u, v, z) => {
  const a = abs(u), b = v * side, h = z - HIGH, luck = dice(`halt ${floor(u / 2)} ${floor(v / 2)} ${h}`), big = dice(`halt ${floor(u / 5)} ${floor(b / 3)} ${floor(h / 3)}`), leaf = LEAF[floor(luck * 3)];
  if (h < -2) return [4, 25].some(p => abs(a - p) < 1.1) && abs(b) > 3.4 && abs(b) < 5 ? luck > .72 ? leaf : METAL : h > -6 && abs(b) > 5.2 && big > .72 ? leaf : abs(b) < .8 && abs((a - 4) / 21 - (h + HIGH) / 30) < .04 ? RUST[2] : null;
  if (h < 3) return h > 1 && b > 5 ? luck > .3 ? [150, 122, 66] : RUST[0] : big > .8 ? leaf : floor(u / 3) % 2 ? BOARD : [92, 74, 54];
  if (a < 22 && h >= 14 - (u > 8 ? (u - 8) * .16 : 0) && h < 16 - (u > 8 ? (u - 8) * .16 : 0) && b < 5) return big > .9 ? null : big > .6 ? leaf : SHEET[floor(u / 4 + 40) % 3];
  if (h < 15 && b < -3 && b > -4.4 && [19, 6].some(p => abs(a - p) < .9)) return RUST[2];
  if (a < 14 && b < -4.6 && b > -6 && h < 12) return h > 5 && h < 10 && floor((u + 40) / 5) % 3 === 0 ? WARM : big > .62 ? leaf : big > .3 ? RUST[1] : SHEET[0];
  if (u < -15 && u > -24 && b < 2 && b > -3 && h < 5) return [128, 114, 84];
  return null;
};
const station = (turn, side) => { const art = carve(turn, [LONG, 13, 19 + HIGH], halt(side)); return {...art, ay: art.ay - HIGH}; };
export const KIT = {train: {front: coach(1, 1, FRONT), middle: coach(0, 2, MIDDLE), back: coach(-1, 3, BACK)}, station, mouth, up: 0, hung: false, called: 'old train'};
