// What's carved for the station, see voxel.js: the capsules on the cable, the docks where they stop, the carts on the decks, and what drifts about between the wheels.
import {CAR, carve, facing} from '../../voxel.js';

const {abs, floor, hypot, max, sqrt} = Math;
export const CREAM = [240, 228, 206], PALE = [205, 192, 182], ORANGE = [236, 112, 52], EMBER = [176, 72, 44], STEEL = [150, 154, 174], GREY = [98, 100, 122], DARK = [38, 38, 58], TEAL = [79, 166, 162], BLUE = [47, 88, 176], SKY = [98, 150, 222], WHITE = [246, 243, 236];
export const WARM = [255, 206, 120, 1], HEAD = [255, 240, 190, 1], TAIL = [255, 84, 66, 1], CYAN = [98, 226, 236, 1];
export const HANGS = 15;  // pixels from a capsule's floor up to the cable, as in land.js

// ---------- the capsules ----------

// Round at both ends, with a row of lit windows, and held up by two arms that roll along the cable.
export const COACH = [CAR, 10, HANGS + 4], coach = (end, [body, belt, trim]) => (u, v, z) => {
  const a = abs(v), t = max(0, (abs(u) - CAR / 2 + 6) / 6), out = u * end > 0;
  if (z >= 10.5) return abs(abs(u) - 6) < (z > HANGS - 1 ? 2.6 : 1.1) && a < (z > HANGS - 1 ? 1.7 : 1) && z < HANGS + 3 ? z > HANGS - 1 ? DARK : STEEL : null;
  const half = 4.7 * sqrt(max(0, 1 - t * t * .8)) - (z < 1 || z > 9 ? 1.5 : z < 2 || z > 8 ? .6 : 0);
  if (a > half || abs(u) > CAR / 2 - .4) return null;
  if (z < 1) return DARK;
  if (out && t > .62) return z > 4 && z < 8 ? DARK : z > 1 && z < 4 && a > 1 ? end > 0 ? HEAD : TAIL : body;
  if (z >= 4 && z < 8 && t < .55) return (u + 40) % 5 < 3.4 ? WARM : belt;
  return z === 2 || z === 3 ? trim : z > 8 ? belt : body;
};
const kind = inks => [facing(COACH, coach(1, inks)), facing(COACH, coach(-1, inks))];
export const TRAINS = {default: kind([ORANGE, EMBER, CREAM]), futuristic: kind([WHITE, TEAL, TEAL])};

// ---------- a dock ----------

// A stand of pale plates beside the cable with a roof of orange, and an arm that holds the cable. `v` counts across, towards the capsules, whose middle is at LINE.
export const LINE = 15.7, LONG = 54, STAND = [LONG, 38, HANGS + 10], stand = side => (u, v, z) => {
  const a = abs(u), b = v * side;
  if (z < 3) return b < -7 || b > 9 || a > LONG / 2 - 1 ? null : z === 2 ? b > 7 ? floor((u + 60) / 3) % 2 ? ORANGE : DARK : CREAM : z ? PALE : GREY;
  if (a < 2.2 && b < -3.4 && b > -7) return z < HANGS + 9 ? a < 1.4 ? STEEL : GREY : null;   // the mast
  if (z >= HANGS + 6 && z < HANGS + 9 && a < 1.6 && b > -7 && b < LINE + 1.4) return STEEL;    // its arm, out over the line
  if (z >= HANGS + 2 && z < HANGS + 6 && a < 1.2 && abs(b - LINE) < 1.2) return GREY;
  if (a < 19 && z >= 15 && z < 18 && b < 5.5 && b > -7) return z === 15 ? b > 4 ? WARM : PALE : z === 17 && (abs(b + .8) > 3.4 || a > 16) ? null : ORANGE;
  if (abs(a - 15) < 1 && b < -4 && b > -5.6 && z < 15) return GREY;
  return null;
};
const docks = new Map();
export const dock = (turn, side) => { const k = `${Math.round(turn * 200)} ${side}`; return docks.get(k) ?? docks.set(k, carve(turn, STAND, stand(side))).get(k); };

// ---------- on the decks ----------

const cart = body => facing([10, 6, 7], (u, v, z) => {
  const a = abs(v);
  if (z < 1) return abs(abs(u) - 3) < 1.1 && a > 1 ? DARK : null;
  if (z < 4) return z === 2 && u > 4 && a > 1 ? HEAD : z === 2 && u < -4 && a > 1 ? TAIL : z === 3 && u > 1 && a < 2 ? DARK : body;
  return u < 1 && u > -4.4 && a < 2.4 && z < 6 ? CREAM : null;
});
export const CARTS = [ORANGE, [240, 176, 70], TEAL].map(cart);

// ---------- between the wheels ----------

// A satellite: a pale box in gold foil with a dish, and two long blue wings.
export const SATELLITE = facing([13, 58, 16], (u, v, z) => {
  const a = abs(v);
  if (a > 8) return abs(z - 7) < 1 && abs(u) < 5.4 && a < 28 ? a % 5 < .9 || abs(u) < .6 ? SKY : BLUE : null;
  if (a > 4.6) return abs(z - 7) < 1 && abs(u) < 1 ? STEEL : null;
  if (z > 11) return z < 15 && hypot(u, v) < 1.4 + (z - 11) * .9 && hypot(u, v) > (z - 12) * .9 ? WHITE : null;
  return abs(u) < 4.6 && z > 2 ? z > 9 ? CREAM : abs(z - 6) < 1.5 && a < 2 ? DARK : [232, 178, 84] : null;
});
// A small shuttle of the station: white with orange, stubby wings, a dark window, and its fire behind it.
export const SHUTTLE = facing([30, 24, 11], (u, v, z) => {
  const a = abs(v), t = max(0, (u - 3) / 10);
  if (u < -9.5) { const q = hypot(a - 3, z - 4); return q < 1.7 * (1 + (u + 9.5) / 6) ? q < .8 ? [255, 246, 214, 1] : [255, 166, 72, 1] : null; }
  if (z > 7 && u < -4 && a > 3 && a < 4.6) return z < 11 + (u + 4) * .1 && u > -9 + (z - 7) * .5 ? ORANGE : null;
  if (abs(z - 3.5) < 1 && u < 2 && u > -8.6 && a < 11 - max(0, u + 5) * .9) return a > 8.6 ? ORANGE : WHITE;
  const half = 4.2 * sqrt(max(0, 1 - t * t)), top = 7.6 - 3.4 * t * t;
  if (a > half || z < 1 || z > top || u > 13) return null;
  if (z > 4.6 && u > 3 && u < 8.6) return [54, 72, 116];
  return z < 2.4 || u < -7.6 ? GREY : z > 6 && a < 1.2 || u > 10.4 ? ORANGE : WHITE;
});
