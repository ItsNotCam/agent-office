// What's carved for the moon, see voxel.js: its trains, the stations with their airlocks, and what drives about on the dust.
import {CAR, carve, facing} from '../../voxel.js';

const WHITE = [232, 233, 238], PALE = [198, 201, 212], STEEL = [150, 154, 172], KEEL = [92, 95, 112], DARK = [40, 41, 58], FLAME = [224, 116, 46], EMBER = [170, 80, 32], GOLD = [214, 166, 64], SOLAR = [38, 60, 140], PANE = [52, 66, 100], FRAME = [100, 103, 124];
export const WARM = [255, 206, 120, 1], HEAD = [255, 240, 190, 1], TAIL = [255, 84, 66, 1], STRIP = [127, 227, 234, 1];

// ---------- trains ----------

// The lunar express: a round-shouldered tube of white and orange with small round windows, shut tight at both ends.
export const EXPRESS = [CAR, 9, 10], express = end => (u, v, z) => {
  const a = Math.abs(v), t = end ? Math.max(0, (u * end - CAR / 2 + 7) / 7) : 0, round = t * t, top = 9.4 - 2.6 * round, half = (z < 1.5 ? 3.2 : z > 7.6 ? 2.7 : z > 6.6 ? 3.7 : 4.3) - 2.2 * round;
  if (a > half || z > top || Math.abs(u) > CAR / 2 - (end && u * end > 0 ? 0 : .6)) return null;
  if (z < 1) return DARK;
  if (!end || u * end < 0) { if (Math.abs(u) > CAR / 2 - 1.8) return z > 1 && a < 3.6 ? KEEL : null; }  // the bellows between two coaches
  if (t > .72 && z < 3.5) return a > .9 ? end > 0 ? HEAD : TAIL : KEEL;
  if (t > .3 && z > 3.6 && z < 7.6) return PANE;
  if (z > 8) return Math.abs((u + 40) % 8 - 4) < 1.4 ? STEEL : WHITE;
  if (z > 1.5 && z < 3.4) return FLAME;
  const w = (u + 42) % 4;  // the windows: two dots high and wide, with corners off
  if (t < .2 && z > 4 && z < 7 && a > half - .8) return w < 2 ? WARM : PALE;
  return WHITE;
};
// The maglev: long and low, with a nose like a needle, a stripe of dark glass and light under its keel, as it floats.
export const MAGLEV = [CAR, 9, 9], maglev = end => (u, v, z) => {
  const a = Math.abs(v), t = end ? Math.max(0, (u * end - CAR / 2 + 14) / 14) : 0, top = 8 - 5.4 * t ** 1.7, half = (z > 6 ? 2.6 : z > 5 ? 3.5 : z < 2 ? 3.4 : 4.3) * (1 - .62 * t ** 1.8);
  if (z < 1) return a < 2.4 * (1 - .5 * t) && a > 1.2 && Math.abs(u) < CAR / 2 - 1.5 ? STRIP : null;
  if (a > half || z > top || Math.abs(u) > CAR / 2 - .2) return null;
  if (t > .86) return end > 0 ? HEAD : TAIL;
  if (z < 2) return KEEL;
  if (t > .22 && z > top - 2.4 && z > 3) return DARK;
  if (z > 3.6 && z < 5.6 && a > half - 1.2) return t < .3 && (u + 41) % 6 < 4.4 ? WARM : DARK;
  if (z > 2 && z < 3.2) return end && t > .1 ? FLAME : PALE;
  return z > top - 1 && a < 1 ? DARK : WHITE;
};
const make = (size, coach) => ({front: facing(size, coach(1)), middle: facing(size, coach(0)), back: facing(size, coach(-1))});
export const TRAINS = {default: make(EXPRESS, express), futuristic: make(MAGLEV, maglev)};

// ---------- stations ----------

// A station is a vault of glass over the platform and the track, shut off at both ends by a white wall with an airlock in it, which the line goes through.
// `v` counts across, towards the track, whose middle is at LINE. It comes in parts, so that a train in it is drawn between them.
export const LINE = 15.7, LONG = 66, GLASS = [150, 205, 231, 1], SIDE = 7, HALF = 15, EAVES = 7, CROWN = 10;  // the vault: its middle and half its width, and how high its walls and the arch on them are
export const crown = a => [SIDE + Math.cos(a) * HALF, EAVES + Math.sin(a) * CROWN];  // a spot on the arch, `a` round it
const vault = (v, z) => Math.max(z < EAVES ? 0 : ((z - EAVES) / CROWN) ** 2, 0) + ((v - SIDE) / HALF) ** 2;  // 1 on its skin
const skin = (v, z) => vault(v, z) <= 1 && (vault(v + 1, z) > 1 || vault(v - 1, z) > 1 || vault(v, z + 1) > 1);
export const DOOR = [10.4, 21, 13], door = (v, z) => v > DOOR[0] && v < DOOR[1] && z < DOOR[2] - Math.max(0, Math.abs(v - LINE) - 3.6) * .9;
export const HULL = [LONG, 46, 19];
export const ends = (u, v, z) => {  // the wall at each end: white, with a frame of orange and black round the door and lamps over it
  if (vault(v, z) > 1.12 || door(v, z)) return null;
  const frame = v > DOOR[0] - 2 && v < DOOR[1] + 2 && z < DOOR[2] + 2;
  if (frame) return z > DOOR[2] && Math.abs(Math.abs(v - LINE) - 2.4) < .8 ? TAIL : Math.floor((v + z + 40) / 2) % 2 ? FLAME : DARK;
  return vault(v, z) > .84 ? STEEL : WHITE;
};
const hull = near => (u, v, z) => {
  const a = Math.abs(u);
  if (v > 10 !== near) return null;
  if (a > LONG / 2 - 4) return ends(u, v, z);
  if (!skin(v, z)) return null;
  return z < 2 ? WHITE : Math.abs((u + 66) % 12 - 6) < .8 || z === EAVES ? FRAME : GLASS;
};
const floor = (u, v, z) => {
  if (Math.abs(u) > LONG / 2 - 4 || z > 2) return null;
  if (v > 7) return z < 1 && v < 21 ? KEEL : null;
  return v < -6.4 ? null : z < 2 ? STEEL : v > 5.4 ? Math.floor((u + 66) / 2) % 2 ? FLAME : DARK : v > 4.2 ? STRIP : WHITE;
};
const across = side => paint => (u, v, z) => paint(u, v * side, z);
// Glass is what's left see-through of what was carved: a dot in three or so stays, and the rest is hardly there.
function clear(made) {
  const c = made.img.getContext('2d', {willReadFrequently: true}), image = c.getImageData(0, 0, made.img.width, made.img.height), d = image.data;
  for (let k = 0; k < d.length; k += 4) if (d[k] === GLASS[0] && d[k + 1] === GLASS[1] && d[k + 2] === GLASS[2]) d[k + 3] = 62;
  c.putImageData(image, 0, 0);
  return made;
}
const kept = new Map(), once = (name, turn, side, make) => { const k = `${name} ${Math.round(turn * 200)} ${side}`; return kept.get(k) ?? kept.set(k, make()).get(k); };
export const station = {
  floor: (turn, side) => once('floor', turn, side, () => carve(turn, [HULL[0], HULL[1], 3], across(side)(floor), false)),
  back: (turn, side) => once('back', turn, side, () => clear(carve(turn, HULL, across(side)(hull(false)), false))),  // the side of the platform
  front: (turn, side) => once('front', turn, side, () => clear(carve(turn, HULL, across(side)(hull(true)), false))),  // the side of the track
  // The doors of one airlock, shut. They slide aside for a train.
  door: (turn, side) => once('door', turn, side, () => carve(turn, [3, 46, 14], (u, v, z) => door(v * side, z) && Math.abs(u) < 1 ? Math.abs(v * side - LINE) < .7 ? DARK : z === 6 || z === 7 ? FLAME : PALE : null, false)),
  // The tube from the platform to the bubble: glass over a white floor, `long` pixels of it, with a collar at both ends.
  tube: (turn, long) => once(`tube ${long}`, turn, 0, () => clear(carve(turn, [long, 15, 12], (u, v, z) => {
    const r = Math.hypot(v, z * .72), end = Math.abs(u) > long / 2 - 2.4;
    if (r > 6.6) return null;
    if (end) return r > 4.4 ? Math.floor(Math.atan2(z, v) * 3 + 40) % 2 ? FLAME : WHITE : null;
    if (z < 1) return Math.abs(v) < 4 ? Math.abs(v) > 3 ? STRIP : WHITE : null;
    return r > 5.6 ? Math.abs((u + 80) % 8 - 4) < .8 ? FRAME : GLASS : null;
  }, false))),
};

// The door of an airlock as it's seen from a train, for each side that the platform can be on, and the lamp that turns over it while it moves.
const leaf = side => facing([3, 46, 14], (u, v, z) => door(v * side, z) && Math.abs(u) < 1 ? Math.abs(v * side - LINE) < .7 ? DARK : z === 6 || z === 7 ? Math.floor((v + 60) / 2) % 2 ? FLAME : DARK : z === 10 && Math.abs(Math.abs(v * side - LINE) - 2.6) < 1.2 ? PANE : PALE : null);
export const LEAVES = {'1': leaf(1), '-1': leaf(-1)}, BEACON = facing([4, 4, 4], (u, v, z) => z === 0 ? DARK : z === 3 ? KEEL : u > 0 ? [255, 150, 60, 1] : EMBER);

// ---------- on the dust ----------

const wheel = (u, v, z, at, r) => at.some(x => Math.hypot(u - x, z - r + .5) < r + .1);
export const rover = facing([15, 9, 11], (u, v, z) => {  // six wheels, a bubble in front, and a load of gold behind it
  const a = Math.abs(v);
  if (a > 3 && z < 4) return wheel(u, v, z, [-5, 0, 5], 2) ? DARK : null;
  if (a > 3.4) return null;
  if (z === 3) return Math.abs(u) < 7 ? WHITE : null;
  if (z > 3 && z < 5 && u > 6) return a > 1.4 ? HEAD : null;
  if (z > 3 && Math.hypot(u - 3, v, (z - 4) * 1.05) < 3.7) return z < 5 ? FLAME : u > 2 ? [116, 178, 214] : [86, 146, 190];
  if (u < -1 && u > -6.6 && z > 3 && z < 7) return z === 6 ? GOLD : [170, 126, 44];
  if (Math.abs(u + 5) < .6 && a < .6 && z < 11) return z > 9 ? TAIL : PALE;
  return null;
});
export const truck = facing([25, 10, 11], (u, v, z) => {  // it hauls dust
  const a = Math.abs(v);
  if (a > 3 && z < 5) return wheel(u, v, z, [-8.5, -2.5, 3.5, 9], 2.5) ? DARK : null;
  if (z === 4) return a < 3.6 ? STEEL : null;
  if (u > 5.4) return u < 11.5 && a < 4.1 && z > 4 && z < 10.5 ? u > 10.6 && z > 6 && z < 9 ? PANE : u > 10.6 && z === 5 && a > 2 ? HEAD : z > 5.5 && z < 7 ? FLAME : WHITE : null;
  if (u < 4.4 && u > -11.6 && z > 4) return z < 8 ? a > 3.4 && a < 4.6 || u > 3.4 && a < 4.6 || u < -10.6 && a < 4.6 ? FLAME : a <= 3.4 ? [104, 101, 122] : null : z < 9.6 - a * .3 ? [128, 125, 146] : null;
  return null;
});
// Small electric carts, open at the sides, for inside a bubble.
const cart = body => facing([9, 5, 6], (u, v, z) => {
  const a = Math.abs(v);
  if (z < 1) return Math.abs(Math.abs(u) - 3) < 1 ? DARK : null;
  if (z < 3) return z === 1 && u > 3.8 && a > 1 ? HEAD : z === 1 && u < -3.8 && a > 1 ? TAIL : body;
  if (z === 5) return Math.abs(u) < 3.6 ? WHITE : null;
  return Math.abs(Math.abs(u) - 3) < .6 && a > 1.6 ? PALE : Math.abs(u) < 1.2 && a < 1.4 && z === 3 ? DARK : null;
});
export const CARTS = [FLAME, [84, 160, 150], [226, 226, 232], [92, 110, 190]].map(cart);
export const TRUCKS = [rover, truck];
// An astronaut, and the rocket with its fire, as they're seen from a train.
export const SUIT = facing([5, 6, 11], (u, v, z) => {
  const a = Math.abs(v);
  if (z < 4) return a > .4 && a < 2 && Math.abs(u) < 1.2 ? z < 1 ? STEEL : WHITE : null;
  if (z < 8) return a < 2.6 && u > -2.2 && u < 1.2 ? u < -1 ? a < 2 ? STEEL : null : a > 1.8 && z > 6 ? FLAME : WHITE : null;
  return Math.hypot(u, v) < 2.1 ? u > .4 && z < 10 ? GOLD : WHITE : null;
});
export const ROCKET = facing([26, 26, 62], (u, v, z) => {
  const d = Math.hypot(u, v), r = z < 6 ? 5 + z * .5 : z < 44 ? 9 : 9 * Math.sqrt(Math.max(0, 1 - ((z - 44) / 17) ** 2));
  if (z < 20 && (Math.abs(u) < 1 || Math.abs(v) < 1) && d > r && d < 13 - Math.max(0, z - 8) * .4) return z % 7 < 1 ? EMBER : FLAME;
  if (d > r) return null;
  return z < 6 ? KEEL : z < 9 || z > 45 && z < 48 || z > 52 ? FLAME : d > 7.4 && z > 27 && z < 32 && Math.abs(v) < 2.6 ? PANE : z % 12 < 1 ? STEEL : WHITE;
});
export const FIRE = facing([12, 12, 30], (u, v, z) => { const d = Math.hypot(u, v), r = 5.4 * Math.sqrt(z / 30); return d > r ? null : d < r * .5 ? [255, 250, 225, 1] : z > 14 ? [255, 213, 138, 1] : [...FLAME, 1]; });
export const INKS = {WHITE, PALE, STEEL, KEEL, DARK, FLAME, EMBER, GOLD, SOLAR, PANE};
