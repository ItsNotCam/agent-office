// What's carved for the Upwell, see voxel.js: the brass cable cars, the platforms where they stop, the gantries that hold the cable over the lake, and the mine carts in the streets.
import {CAR, carve, facing} from '../../voxel.js';
import {solid} from './coach.js';
import {CABLE} from './land.js';

const {abs, floor, max, round, sqrt} = Math;
export const GOLD = [236, 194, 90], BRASS = [203, 150, 55], BRONZE = [138, 96, 31], WOOD = [88, 58, 32], DARK = [40, 28, 20], COPPER = [169, 95, 58], GREEN = [71, 140, 125], SLATE = [61, 82, 90], STONE = [105, 115, 106], PALE = [139, 148, 135];
export const WARM = [255, 205, 98, 1], HEAD = [255, 240, 190, 1], TAIL = [255, 110, 70, 1], GLEAM = [99, 236, 208, 1];

// ---------- the cable cars ----------

// A saloon of boards and brass with arched windows, a copper roof with a row of lights along its top, and two arms with wheels up to the cable. In the ride coach.js builds it, in more detail.
export const COACH = [CAR, 12, CABLE + 5], coach = (end, [body, roof, trim]) => (u, v, z) => {
  const a = abs(v), b = abs(u), L = CAR / 2 - .8, post = (floor(u + 42) % 4) === 0;
  if (z >= 13) {  // what it hangs from
    const w = abs(b - 6);
    return z > CABLE ? z < CABLE + 4 && w < 3.2 && a < 1.2 ? (floor(w + z) % 3 ? BRASS : GOLD) : null : w < .6 + (CABLE - z) * .8 && w > (CABLE - z) * .8 - 1 && a < 1 ? BRONZE : null;
  }
  if (b > L) return b < L + 1 && a < 3 && u * end > 0 && z < 6 ? z > 2 && a < 1.2 ? end > 0 ? HEAD : TAIL : z === 2 || z === 5 ? GOLD : null : null;
  if (z >= 11) return a < 2.2 && b < 9 ? z === 11 ? (post ? BRONZE : WARM) : roof : null;
  if (z >= 9) return a < (z === 9 ? 5.6 : 4) ? z === 9 && a > 4.4 ? trim : post ? BRASS : roof : null;
  if (a > 4.6) return z === 4 && a < 5.2 ? trim : null;
  if (z < 1) return b < L - 2 ? DARK : null;
  if (z === 1) return BRONZE;
  if (b > L - 1) return z > 4 && z < 8 && a < 3.4 && a > .6 ? WARM : z === 4 ? trim : body;
  return post ? z < 4 ? BRONZE : BRASS : z < 4 ? body : z === 4 ? trim : z === 8 && floor(u + 42) % 4 !== 2 ? body : WARM;
};
// A coach is carved again for every way it goes and every slope, so what it's made of is worked out once, for every half a dot of it and next to it. Anywhere in between is asked anew.
export function known([long, wide, high], paint) {
  const A = round(long) + 4, B = round(wide) + 4, W = 2 * B + 1, H = high + 2, which = new Int16Array((2 * A + 1) * W * H).fill(-1), inks = [null];  // which of the inks it is at each spot
  return (u, v, z) => {
    const a = u * 2 + A, b = v * 2 + B, i = a | 0, j = b | 0, h = z | 0;
    if (i !== a || j !== b || h !== z || i < 0 || i > 2 * A || j < 0 || j >= W || h < 0 || h >= H) return paint(u, v, z);
    const k = (i * W + j) * H + h;
    let n = which[k];
    if (n < 0) { const ink = paint(u, v, z); n = inks.indexOf(ink); which[k] = n < 0 ? n = inks.push(ink) - 1 : n; }
    return inks[n];
  };
}
// The cable is hardly ever level, so a coach tilts three pixels at a time, or there would be a picture of it for nearly every spot along the line.
const TILT = 3 / COACH[0];
function carriage(end, inks) {
  const show = facing(COACH, known(COACH, coach(end || .001, inks)));
  return Object.assign((turn, from, to, climb = 0) => show(turn, from, to, round(climb / TILT) * TILT), {size: show.size, paint: show.paint, solid: solid(end, inks)});
}
const kind = inks => ({front: carriage(1, inks), middle: carriage(0, inks), back: carriage(-1, inks)});
export const TRAINS = {default: kind([[104, 48, 32], COPPER, GOLD]), futuristic: kind([[30, 78, 72], GREEN, GOLD])};

// ---------- where they stop ----------

// A stone quay beside the cable with a brass edge, a copper canopy with lamps under it, and a mast with an arm that holds the cable. `v` counts across, towards the cars, whose middle is at LINE.
const LINE = 15.7, LONG = 54;
export const STAND = [LONG, 38, CABLE + 10], stand = side => (u, v, z) => {
  const a = abs(u), b = v * side;
  if (z < 3) return b < -7 || b > 9 || a > LONG / 2 - 1 ? null : z === 2 ? b > 7 ? GOLD : floor((u + 60) / 5) % 2 === floor((b + 20) / 5) % 2 ? PALE : STONE : STONE;
  if (a < 2.2 && b < -3.4 && b > -7) return z < CABLE + 9 ? z % 8 < 1.5 ? GOLD : BRASS : null;
  if (z >= CABLE + 6 && z < CABLE + 9 && a < 1.6 && b > -7 && b < LINE + 1.4) return z === CABLE + 8 ? GOLD : BRASS;
  if (z >= CABLE + 2 && z < CABLE + 6 && a < 1.2 && abs(b - LINE) < 1.2) return DARK;
  if (a < 19 && z >= 15 && z < 19 && b < 5.5 && b > -7) return z === 15 ? b > 4 ? WARM : BRONZE : abs(b + .8) < 6.3 - (z - 16) * 2 ? COPPER : null;
  if (abs(a - 15) < 1 && b < -4 && b > -5.6 && z < 15) return BRASS;
  return null;
};
const made = new Map(), once = (key, make) => made.get(key) ?? made.set(key, make()).get(key);
export const platform = (turn, side) => once(`stop ${round(turn * 200)} ${side}`, () => carve(turn, STAND, stand(side)));

// ---------- what holds the cable up ----------

// Two legs with braces between them and a beam across, over the cable. It's in two halves, so that the cars go through it: `half` is -1 for the one behind them and 1 for the one in front.
export const LEGS = 10, gantry = (high, half) => (u, v, z) => {
  const s = v * half, top = high + CABLE;
  if (s < 0) return null;
  if (z >= top + 4 && z < top + 8) return abs(u) < 1.8 && s < LEGS + 1.6 ? z === top + 7 ? GOLD : BRASS : null;
  if (s < .8 && half < 0 && z >= top && z < top + 4) return abs(u) < 1 ? DARK : null;
  if (z >= top + 8) return z < top + 12 && abs(u) < 1.5 && abs(s - LEGS) < 1.5 ? z === top + 11 ? BRONZE : WARM : null;
  if (abs(s - LEGS) > 1.5) return z > 3 && z < high - 7 && abs(s - LEGS * (1 - z % 26 / 13)) < .9 && abs(u) < .8 ? BRONZE : null;
  return abs(u) < (z < 4 ? 2.8 : 1.5) ? z < 4 ? STONE : z % 13 < 2 ? GOLD : BRASS : null;
};
export const tower = (turn, high, half) => { const h = max(4, round(high)), way = round(turn * 20) / 20; return once(`tower ${way} ${h} ${half}`, () => carve(way, [7, 2 * LEGS + 8, h + CABLE + 13], gantry(h, half))); };

// ---------- on the lake ----------

// A barge that goes from quay to quay, the same at both ends, with a copper canopy and a lantern on each bow. And punts with one lantern, whose light is what you see of them from afar.
const barge = facing([30, 9, 15], (u, v, z) => {
  const a = abs(u), b = abs(v), half = 4.2 - max(0, a - 8) ** 1.6 * .16;
  if (a > 12.6) return b < .9 && z < 11 && a < 14.6 ? z > 7 ? WARM : z > 2 ? GOLD : null : null;
  if (z < 4) return b > half ? null : z === 3 ? GOLD : z === 2 ? BRASS : WOOD;
  if (z === 4) return b > half - .6 ? null : BRONZE;
  if (a > 8) return null;
  if (z < 10) return b > 2.8 ? null : floor(u + 40) % 4 === 0 ? BRASS : z < 6 ? WOOD : WARM;
  return b < 3.6 - (z - 10) * 1.1 ? z === 10 && b > 2.6 ? GOLD : COPPER : a < 1 && b < 1 ? GOLD : null;
});
const punt = cover => facing([17, 5, 12], (u, v, z) => {
  const a = abs(u), b = abs(v), half = 2.2 - max(0, a - 3) ** 1.5 * .14, rise = a > 6 ? 1 : 0;
  if (z < 3 + rise) return z < rise || b > max(.5, half) || a > 8 ? null : z === 2 + rise ? b > half - .9 ? GOLD : BRONZE : WOOD;
  if (abs(u - 6) < .8 && b < .7) return z < 7 ? BRASS : z < 10 ? WARM : z === 10 ? GOLD : null;
  if (u > -5 && u < 1.5 && z < 7 && b < 2.2 - (z - 3) * .35) return z > 4 || b > 1.2 ? cover : WARM;
  return null;
});
export const BOATS = [barge, punt(COPPER), punt(GREEN), punt(SLATE)];

// ---------- in the streets ----------

// A mine cart on its small wheels, heaped with what came out of the rock.
const cart = load => facing([9, 6, 7], (u, v, z) => {
  const a = abs(v), b = abs(u);
  if (z < 1) return abs(b - 2.6) < 1 && a > 1 ? DARK : null;
  if (z < 4) return b > 3.6 + z * .2 || a > 2.4 ? null : z === 3 ? BRASS : z === 2 && u > 3 ? HEAD : WOOD;
  return sqrt(u * u + v * v * 2) < 3.6 - (z - 4) * 1.3 ? load : null;
});
export const CARTS = [GOLD, GLEAM, COPPER, SLATE].map(cart);
