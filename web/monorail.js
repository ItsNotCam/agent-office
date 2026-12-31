// What a line of futuristic trains is made of: trains that hang from a beam, the beam and its pylons, and the stations and tunnels for them.
// Heights are in pixels of the map, sixteenths of a tile, above where an ordinary train has its track.
import {CAR, MOUTH, PLATFORM, WARM, carve, facing, gate, platform} from './voxel.js';

export const AIR = 8;    // under a train, so also how much higher its platforms and tunnels are
export const BEAM = 21;  // where the beam begins
export const STEEL = [208, 211, 214], KEEL = [120, 126, 142], TEAL = [58, 150, 146], FRAME = [150, 156, 168];
const RIB = [180, 185, 194], ROOF = [168, 173, 186], GLASS = [34, 44, 68], DARK = [38, 38, 50];
export const CONCRETE = [186, 181, 170];
const dim = (ink, k) => ink.map(v => v * k);

// ---------- the train ----------

// A steel tube with eight sides. The ends of the train are round, with glass in a frame, and two arms hold on to the beam.
const coach = end => Object.assign(facing([CAR, 9, BEAM - AIR], (u, v, z) => {
  const a = Math.abs(v), t = end ? Math.max(0, (u * end - CAR / 2 + 9) / 9) : 0, bend = t * t;
  if (z > 9) return a < 1 && Math.abs(Math.abs(u) - 6) < 1.2 ? FRAME : null;
  const half = (z < 1 ? 2.6 : z > 8 ? 3 : z < 2 || z > 7 ? 3.8 : 4.3) - 2 * bend;
  if (a > half || z > 9.5 - 2.4 * bend || z < 2 * bend - .5 || Math.abs(u) > CAR / 2 - (t ? 0 : .3)) return null;
  if (z > 8) return ROOF;
  if (t > .84 && z < 4) return a > .8 ? end > 0 ? [255, 240, 190, 1] : [255, 84, 66, 1] : FRAME;
  if (t > .42 && z > 2 && z < 8) return t < .52 ? FRAME : GLASS;
  if (z < 1) return KEEL;
  if (z === 3) return TEAL;
  if (t < .4 && z > 4 && z < 7) return (u + 40) % 5 < 3.4 ? WARM : KEEL;
  return z < 7 && Math.floor(u + 40) % 5 === 4 ? RIB : STEEL;
}), {end});  // the view from a train has a finer one, see `tube` in cabland.js
export const train = {front: coach(1), middle: coach(0), back: coach(-1)};
// What it throws on the ground.
export const shadow = facing([CAR - 2, 7, 1], () => DARK, false);

// ---------- what it hangs from ----------

// The part of the beam from `a` to `b` along the line. `at` says where a spot of it is, x, y and z, and the way it goes there. It's drawn along the line itself
// and to the pixels of the map, so that one part goes on right where the last one ends. It's slim, so that the train shows under it.
const IRON = [122, 128, 144], THICK = 1.4;
export function beam(at, a, b, iron = IRON) {
  const steps = Math.ceil((b - a) * 40), dots = [];
  for (const h of [0, 1]) for (let k = 0; k <= steps; k++) {
    const {x, y, z, way} = at(a + (b - a) * k / steps), [c, s] = [Math.cos(way) / 16, Math.sin(way) / 16];
    for (let v = -THICK; v <= THICK; v += THICK / 3) dots.push([Math.round((x - s * v - y - c * v) * 16), Math.round((x - s * v + y + c * v) * 8 - z) - BEAM - h, h]);
  }
  const all = k => dots.map(p => p[k]), left = Math.min(...all(0)), top = Math.min(...all(1)), W = Math.max(...all(0)) - left + 1, H = Math.max(...all(1)) - top + 1, ink = new ImageData(W, H);
  for (const [i, j, h] of dots) ink.data.set([...h ? iron : dim(iron, .55), 255], ((j - top) * W + i - left) * 4);
  const img = Object.assign(document.createElement('canvas'), {width: W, height: H}), z = Math.round(at((a + b) / 2).z) + BEAM, i = left + (W >> 1), j = top + (H >> 1) + z;
  img.getContext('2d', {willReadFrequently: true}).putImageData(ink, 0, 0);
  return {img, ax: W >> 1, ay: H >> 1, x: j / 16 + i / 32, y: j / 16 - i / 32, z};
}

// A pylon stands beside the line and has the shape of a Y: a stem up to the FORK, and two arms to the beam. `at` says for so high above the line where
// along and across it the middle of the arm is, how far across the foot is, and how thick it is there.
export const SIDE = 11, FORK = 9, TIP = [6, 1.4], TOP = BEAM + 1;
export const stem = z => ({u: 0, v: SIDE - 1.2 * Math.max(0, Math.min(1, z / FORK)), r: 1.8 - .5 * Math.max(0, Math.min(1, z / FORK))});
export const arm = z => { const t = (z - FORK) / (TOP - FORK), v = stem(FORK).v; return {u: TIP[0] * t, v: v + (TIP[1] - v) * t, r: 1.2 - .4 * t}; };
const pylons = new Map();
// It faces `turn`, with its foot `deep` below the line and to the right of it.
export function pylon(turn, deep, stone = CONCRETE) {
  const k = Math.round(turn / 2 / Math.PI * 64 + 64) % 64, key = `${k} ${deep} ${stone}`;
  if (!pylons.has(key)) pylons.set(key, carve(k * Math.PI / 32, [20, 2 * SIDE + 7, deep + TOP], (u, v, z) => {
    if (v < 1) return null;
    const {u: x, v: y, r} = z - deep < FORK ? stem(z - deep) : arm(z - deep), a = Math.abs(Math.abs(u) - x);
    if (z < 2) return Math.abs(u) < 3.2 && Math.abs(v - SIDE) < 3.2 ? dim(stone, .75) : null;
    return a <= r && Math.abs(v - y) <= r ? stone : null;
  }));
  return pylons.get(key);
}
// Where they stand, as tiles along the line: evenly from one station to the next, and none by a platform or in a tunnel.
const GAP = 4.6, CLEAR = 2.3;
export function posts({stops, long, step, bores}) {
  const out = [], N = Math.round(long / step), bored = d => bores.some(b => ((Math.round(d / step) - b.from + 6) % N + N) % N <= b.to - b.from + 12);
  stops.forEach((s, n) => {
    const room = (((stops[(n + 1) % stops.length].at - s.at) % long + long) % long || long) - 2 * CLEAR, many = Math.max(1, Math.round(room / GAP));
    for (let k = 0; k <= many; k++) { const d = (s.at + CLEAR + room * k / many) % long; if (!bored(d)) out.push(d); }
  });
  return out;
}
// The way a pylon faces on a line that goes `way`, so that it's behind the train as the map shows it, and its foot is that way too.
export const behind = way => Math.cos(way) > Math.sin(way) ? way + Math.PI : way;

// ---------- stations and tunnels ----------

// The platform is as high as the train, on legs, with a lift in the middle.
export const PROPS = [9, 23], station = (turn, side) => {
  const top = platform(side);
  return carve(turn, [PLATFORM[0], PLATFORM[1], PLATFORM[2] + AIR], (u, v, z) => {
    if (z >= AIR) return top(u, v, z - AIR);
    const a = Math.abs(u), b = Math.abs(v);
    if (a < 3.4 && b < 3) return a > 2.6 || z > 6 ? FRAME : WARM;
    return PROPS.some(p => Math.abs(a - p) < 1.6) && b < 2.2 ? CONCRETE : null;
  });
};
export const TALL = [MOUTH[0], MOUTH[1], MOUTH[2] + AIR], arch = gate(AIR);
export const mouth = turn => carve(turn, TALL, arch);
