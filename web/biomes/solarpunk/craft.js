// What's carved from tiny cubes: the two trains, the stations, and what flies, drives and sails. Voxel.js draws them, and a train's passengers see them in 3D.
import {pen, sheetOf} from '../../ground.js';
import {CAR, carve, facing, mouth} from '../../voxel.js';

const MARBLE = [220, 216, 206], SHADE = [178, 176, 172], GOLD = [206, 160, 62], TIMBER = [172, 116, 68], DARK = [44, 50, 64], GLASS = [66, 128, 156], PALE = [168, 216, 228], LEAF = [74, 154, 72], FERN = [46, 122, 66], PINK = [236, 124, 178];
const PANEL = [38, 72, 128], CELL = [84, 132, 190], WARM = [255, 214, 138, 1], HEAD = [255, 240, 190, 1], TAIL = [255, 96, 76, 1], AQUA = [128, 236, 222, 1];
const bump = (u, v) => Math.sin(u * 1.7 + v * 2.3) + Math.sin(u * .9 - v * 1.9 + 2);

// ---------- the usual train: white and brass, with round windows and a garden on its roof ----------

const coach = end => facing([CAR, 8.5, 13], (u, v, z) => {
  const a = Math.abs(v), t = end ? Math.max(0, (u * end - CAR / 2 + 8) / 8) : 0, tall = 9.4 - 4.6 * t * t, half = 4.2 - 1.5 * t * t - Math.max(0, z - 7) * .5;
  if (Math.abs(u) > CAR / 2 - (end ? 0 : .3)) return null;
  if (z >= 9) {  // the planter, with something in bloom here and there
    if (t > .1 || a > 2.4 || Math.abs(u) > CAR / 2 - 2) return null;
    const b = bump(u, v);
    return z === 9 ? a > 1.7 ? GOLD : FERN : z < 10.4 + b * .8 ? b > 1.15 ? PINK : b > .1 ? LEAF : FERN : null;
  }
  if (z > tall || a > half) return null;
  if (z < 1) return DARK;
  if (t > .82 && z < 3) return a > .8 ? end > 0 ? HEAD : TAIL : GOLD;
  if (t > .3 && z > 2) return z > tall - 1 && a < 1 ? GOLD : GLASS;
  if (z === 1) return GOLD;
  if (z > 2 && z < 7) { const w = ((u + 40) % 5) - 2.5, h = z - 4.5; if (w * w + h * h < 4.3) return w * w + h * h > 2.6 ? GLASS : WARM; }
  return z === 2 ? SHADE : MARBLE;
});

// ---------- the futuristic one: a slim shell that floats over the rails, with the sun on its back ----------

const slim = end => facing([CAR, 7.4, 9], (u, v, z) => {
  const a = Math.abs(v), t = end ? Math.max(0, (u * end - CAR / 2 + 14) / 14) : 0, tall = 8.2 - 5.6 * t ** 2.2, half = (3.7 - 1.9 * t ** 2) * (z < 5 ? 1 : Math.sqrt(Math.max(0, 1 - ((z - 5) / 4.6) ** 2)));
  if (z > tall || a > half || Math.abs(u) > CAR / 2 - (end ? 0 : .3)) return null;
  if (z === 0) return a > half - 1 ? AQUA : DARK;  // it glows underneath
  if (t > .86) return z < 3 ? end > 0 ? HEAD : TAIL : MARBLE;
  if (t > .34 && t < .8 && z > tall - 3) return GLASS;
  if (z > tall - 1.4 && t < .3) return a < 2.2 ? Math.floor(u + 40) % 4 === 0 || Math.abs(v) < .3 ? CELL : PANEL : MARBLE;
  if (z === 4 || z === 5) return (u + 40) % 9 < 7.6 ? WARM : GLASS;
  return z === 2 ? GOLD : MARBLE;
});

// ---------- a station: a hall of timber and glass, full of plants ----------

// `side` is where the track is: 1 or -1 across.
const LONG = 58, HALL = [LONG, 15, 26];
const hall = side => (u, v, z) => {
  const a = Math.abs(u), b = v * side, rib = Math.abs((u + 58) % 8 - 4) > 3.4;
  if (a > LONG / 2 - .4) return null;
  if (z < 3) return z === 2 ? b > 5.6 ? GOLD : (Math.floor((u + 40) / 3) + Math.floor((b + 20) / 3)) % 2 ? [232, 222, 200] : [218, 206, 182] : SHADE;
  const reach = 6.6, across = (b + .6) / reach, top = Math.abs(across) < 1 ? 13 + 9 * Math.sqrt(1 - across * across) : 0;
  if (a < 25) {
    if (top && z <= top && z > top - 1.5 - (Math.abs(across) > .8 ? 3 : 0) && z > 11) return rib || Math.abs(across) > .93 ? TIMBER : Math.abs(b + .6) < .6 ? GOLD : bump(u * .6, b) > 1.2 ? MARBLE : PALE;
    if (z < 14 && rib && (Math.abs(b + 6.4) < .9 || Math.abs(b - 5) < .8 && z > 3)) return MARBLE;
    if (b < -6 && b > -7.2 && z < 13) return z === 7 ? TIMBER : z > 9 ? PALE : z > 4 && (u + 40) % 5 < 3.4 ? WARM : PALE;
    if (z === 12 && Math.abs(b) < .6 && (u + 40) % 8 < 2) return WARM;
  }
  // Ferns along the back, and trees at both ends.
  if (b < -3.4 && b > -5.8 && z < 6.4 + bump(u, b) * 1.4) return z === 3 && b > -4 ? TIMBER : bump(u * 1.3, b) > 1.1 ? PINK : z > 5 ? LEAF : FERN;
  const d = Math.hypot(a - 27, b + 1);
  return z < 8 && d < .8 ? TIMBER : z >= 7 && Math.hypot(a - 26.6, b + 1, (z - 10) * .9) < 3.4 + bump(u, z) * .3 ? z > 10 ? LEAF : FERN : null;
};
const station = (turn, side) => carve(turn, HALL, hall(side));

const TRAINS = {
  default: {train: {front: coach(1), middle: coach(0), back: coach(-1)}, station, mouth, up: 0, hung: false},
  futuristic: {train: {front: slim(1), middle: slim(0), back: slim(-1)}, station, mouth, up: 1, hung: false},
};
export const trains = type => TRAINS[type] ?? TRAINS.default;

// ---------- what flies and sails ----------

// An airship: a white hull with gold hoops, cells for the sun along its back, a cabin below, and two sails held out to the light.
export const airship = facing([52, 30, 26], (u, v, z) => {
  const a = Math.abs(v), t = u / 25, r = 7.4 * Math.sqrt(Math.max(0, 1 - t * t)) * (u < 0 ? 1 - .12 * -t : 1), h = z - 15;
  if (Math.hypot(v, h * 1.06) < r) return h > r * .55 && a < r * .72 ? Math.floor(u + 40) % 4 === 0 ? CELL : PANEL : Math.abs((u + 45) % 10 - 5) < .5 ? GOLD : h < -r * .5 ? SHADE : MARBLE;
  if (u < -15 && u > -25 && a < .8 && Math.abs(h) < (-u - 14) * .85) return h > 5 ? GOLD : [92, 190, 182];
  if (u < -15 && u > -25 && Math.abs(h) < .8 && a < (-u - 14) * .85) return [92, 190, 182];
  if (Math.abs(u - 2) < 7 && a < 2.4 && z > 2 && z < 7.4) return z === 5 || z === 4 ? WARM : z === 3 ? TIMBER : GOLD;
  if (z === 12 && a > 6 && a < 14.6 && u > -7 && u < 9 - (a - 6) * .5) return Math.floor(u + 40) % 4 === 0 || Math.floor(a) % 4 === 0 ? GOLD : PANEL;
  return null;
});
// A glider: one long thin wing, and hardly anything else.
export const glider = facing([11, 23, 5], (u, v, z) => {
  const a = Math.abs(v);
  if (a < .9 && z < 3 && u > -5 && u < 4.6) return u > 1.5 && z === 2 ? GLASS : MARBLE;
  if (z === 2 && a < 11 && u > -.6 - a * .12 && u < 2 - a * .16) return a > 9 ? GOLD : a > 2 && a < 7 ? CELL : MARBLE;
  if (u < -3.6 && z < 5 && a < .6) return GOLD;
  return z === 3 && u < -3.8 && a < 2.6 ? MARBLE : null;
});
// A drone that plants trees, with a young one in its arms, or without.
const drone = full => facing([9, 9, 9], (u, v, z) => {
  const a = Math.abs(u), b = Math.abs(v);
  if (z === 7 && Math.hypot(a - 3.2, b - 3.2) < 1.7) return PALE;
  if (z === 6 && Math.abs(a - b) < .7 && a < 3.8) return GOLD;
  if (z > 4 && z < 8 && Math.hypot(u, v) < 1.8) return z === 5 && u > 1 ? AQUA : MARBLE;
  if (!full) return null;
  return z < 2 && Math.hypot(u, v) < 1.2 ? TIMBER : z >= 2 && z < 5 && Math.hypot(u, v) < 1.7 ? LEAF : null;
});
export const DRONES = [drone(false), drone(true)];
const boat = (sail, hull) => facing([11, 5, 15], (u, v, z) => {
  const b = Math.abs(v), half = 1.9 - Math.max(0, u - 1) ** 1.6 * .1;
  if (z < 2) return b > half || Math.abs(u) > 5.2 ? null : z && b < half - .8 ? TIMBER : hull;
  if (b > .6) return null;
  if (Math.abs(u - .5) < .6 && z < 15) return TIMBER;
  const t = (z - 3) / 11;
  return z > 3 && (u < 0 && u > -5 * (1 - t) ** .7 || u > 1 && u < 4.8 * (1 - t * 1.1)) ? sail : null;
});
export const BOATS = [boat([250, 249, 247], MARBLE), boat([255, 224, 138], TIMBER), boat([244, 150, 196], MARBLE), boat([128, 216, 206], TIMBER)];

// A bird from far off: four dots, with its wings up or down.
const birds = [[[0, 1], [1, 0], [3, 0], [4, 1], [2, 1]], [[0, 0], [1, 1], [3, 1], [4, 0], [2, 1]], [[1, 1], [0, 2], [3, 1], [4, 2], [2, 0]]];
let flock = null;
export const bird = k => (flock ??= birds.map(dots => { const img = sheetOf(5, 3), c = pen(img); c.fillStyle = '#f4f6f8'; for (const [x, y] of dots) c.fillRect(x, y, 1, 1); return {img, ax: 2, ay: 1}; }))[k];

// A cargo bike: whoever rides it, and a wooden box in front with what grew in the garden.
export const bikes = [[250, 249, 247], [236, 124, 178], [92, 190, 182]].map(top => facing([15, 5, 13], (u, v, z) => {
  const a = Math.abs(v);
  for (const w of [-5, 5]) { const d = Math.hypot(u - w, z - 2); if (d < 2.5 && a < .6) return d > 1.4 ? DARK : d < .8 ? GOLD : null; }
  if (u > -.6 && u < 6 && z > 2 && z < 6 && a < 2) return z === 5 ? bump(u * 2, v * 2) > .8 ? PINK : LEAF : TIMBER;
  if (z === 3 && a < .6 && u > -5 && u < 0) return GOLD;
  if (Math.abs(u + 3) < 1.3 && a < 1.2 && z > 4) return z < 6 ? DARK : z < 9 ? top : z < 11 ? [226, 178, 140] : null;
  return z === 11 && Math.hypot(u + 3, v) < 2.2 ? GOLD : z === 12 && Math.hypot(u + 3, v) < 1.2 ? GOLD : null;
}));
