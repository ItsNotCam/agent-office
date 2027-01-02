// What moves on the sea of an archipelago: ferries from pier to pier, sailing boats, light on the waves, and a volcano's smoke. Also its lighthouse.
import {rng, sheetOf} from './ground.js';
import {carve, facing} from './voxel.js';

const HULL = [226, 224, 216], DECK = [178, 130, 78], DARK = [38, 38, 50], GLASS = [44, 56, 82], WARM = [255, 206, 120, 1];
// Both ends of a ferry are its bow, so it never has to turn round.
const ferry = facing([26, 9, 13], (u, v, z) => {
  const a = Math.abs(u), b = Math.abs(v), half = 4.2 - Math.max(0, a - 7) ** 1.7 * .2;
  if (z < 4) return b > half || a > 13 ? null : z === 3 ? [196, 74, 60] : z ? HULL : DARK;
  if (z === 4) return b > half || a > 12.4 ? null : b > half - .8 ? HULL : DECK;
  if (z < 9) return a > 7.5 || b > 2.8 ? null : z === 8 ? HULL : z > 5 && (u + 40) % 3 < 2 ? WARM : HULL;
  if (z < 12) return a < 1.6 && b < 1.3 ? z === 11 ? DARK : [196, 74, 60] : z === 9 && a < 7 && b < 2.4 ? [176, 180, 194] : a > 4 && a < 6.4 && b < 2 && z < 11 ? GLASS : null;
  return null;
});
const sailing = (sail, hull) => facing([13, 5, 19], (u, v, z) => {
  const b = Math.abs(v), half = 2 - Math.max(0, u - 1) ** 1.6 * .09;
  if (z < 3) return b > half || Math.abs(u) > 6.2 ? null : z === 2 && b < half - .8 ? DECK : hull;
  if (Math.abs(u - .5) < .6 && b < .6) return z < 19 ? [109, 61, 45] : null;
  if (b < .6 && z > 4 && z < 18) {
    const t = (z - 5) / 13;
    if (u < 0 && u > -5.6 * (1 - t)) return sail;
    if (u > 1 && u < 5.4 * (1 - t * 1.15)) return sail.map(n => n * .9);
  }
  return null;
});
const SAILS = [sailing([239, 231, 217], [150, 92, 76]), sailing([224, 115, 90], HULL), sailing([239, 231, 217], [59, 118, 134]), sailing([251, 208, 125], [109, 61, 45])];

export const BOATS = [ferry, ...SAILS];

// The lighthouse: red and white, with a lamp behind glass.
export const BEACON = [[13, 13, 42], (u, v, z) => {
  const d = Math.hypot(u, v);
  if (z < 3) return d < 6 ? [131, 125, 119] : null;
  if (z < 30) return d > 4.6 - z * .05 ? null : z < 9 && u > 3 && Math.abs(v) < 1.2 ? DARK : Math.floor((z - 3) / 5.4) % 2 ? [194, 74, 59] : HULL;
  if (z === 30) return d < 4.6 ? DARK : null;
  if (z < 36) return d < 2.6 ? [255, 236, 180, 1] : null;
  return d < 3.6 - (z - 36) * .8 ? [149, 48, 48] : null;
}];
export const lighthouse = () => carve(0, ...BEACON);

// A few white dots in two lines behind a boat, that way round.
const wakes = [];
export function wake(turn) {
  const k = (Math.round(turn / Math.PI * 16) % 32 + 32) % 32;
  if (wakes[k]) return wakes[k];
  const R = 26, img = sheetOf(2 * R, R + 4), c = img.getContext('2d'), [co, si] = [Math.cos(k * Math.PI / 16), Math.sin(k * Math.PI / 16)];
  for (let d = 5; d < 24; d += 1) for (const s of [-1, 1]) {
    const w = s * (2 + d * .2), x = -d * co - w * si, y = -d * si + w * co;
    c.fillStyle = `rgba(214,238,232,${(.85 * (1 - d / 25)).toFixed(2)})`;
    if ((d + s) % 4) c.fillRect(Math.round((R + x - y) / 2) * 2 - (d > 12 ? 0 : 0), Math.round((R / 2 + 2) + (x + y) / 2), 2, 1);
  }
  return wakes[k] = {img, ax: R, ay: R / 2 + 2};
}
// Light on a wave, as it comes and goes.
const flashes = [3, 7, 5].map((n, k) => { const img = sheetOf(10, 3), c = img.getContext('2d'); c.fillStyle = ['#4f94a6', '#8fc9c4', '#4f94a6'][k], c.fillRect(5 - (n >> 1), k === 1 ? 0 : 1, n, 1); if (k === 1) c.fillRect(1, 1, 3, 1); return {img, ax: 5, ay: 1}; });
// Puffs of smoke, from small and glowing to large and pale.
const puffs = Array.from({length: 7}, (_, n) => {
  const R = 5 + n * 2.5 | 0, img = sheetOf(R * 2 + 4, R * 2 + 4), c = img.getContext('2d'), r = rng(`puff ${n}`), blobs = Array.from({length: 5}, () => [(r() - .5) * R, (r() - .5) * R * .7, R * (.45 + r() * .25)]);
  for (let y = -R; y < R; y += 2) for (let x = -R; x < R; x += 2) {
    const [, dy, s] = blobs.find(([a, b, s]) => (x - a) ** 2 + (y - b) ** 2 < s * s) ?? [];
    if (s) c.fillStyle = n < 1 ? '#c9775a' : y - dy < -s * .3 ? '#b5adb0' : y < R * .2 ? '#8d8790' : '#6d6673', c.fillRect(R + 2 + (x & ~1), R + 2 + (y & ~1), 2, 2);
  }
  return {img, ax: R + 2, ay: R + 2};
});

// Returns what gives all of it as it is right now. `s` is the scene, and `unseen` says whether there's anyone to see it. The last is another ferry and other boats, as BOATS has them.
export function sailors(s, {ferries, sails, glints, smoke, high}, unseen, [ferry, ...craft] = BOATS) {
  const r = rng('boats'), boat = (art, x, y, way, ahead) => ({...unseen() ? null : art(way), art, way, ahead, x, y, z: 0, order: x + y});  // `ahead` is 1, -1 when it goes backwards, or 0 when it lies still
  const on = (line, u) => { const n = Math.floor(u), f = u - n, N = line.length, a = line[n % N], b = line[(n + 1) % N], p = line[(n + N - 3) % N], q = line[(n + 4) % N]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(q[1] - p[1], q[0] - p[0])]; };
  const trail = (x, y, way, fade) => ({...wake(way), x, y, z: 0, order: x + y - .4, moves: true, fade});
  const runs = ferries.map(line => ({line, from: r() * 200, pace: 1.15, wait: 5})), trips = sails.map((line, n) => ({line, art: craft[n % craft.length], from: r() * line.length, pace: .5 + r() * .3}));
  const lights = glints.map(([x, y]) => ({x, y, every: 3.5 + r() * 6, from: r() * 9}));
  return () => {
    const out = [], blind = unseen();  // from a train there's only where the boats are to know
    for (const {line, from, pace, wait} of runs) {  // there and back, with a stop at both piers, and slower near them
      const last = line.length - 5, go = last * .2 / pace, t = (s.clock + from) % (2 * (go + wait)), back = t > go + wait, f = Math.min(1, (back ? t - go - wait : t) / go), soft = f < .5 ? 2 * f * f : 1 - 2 * (1 - f) ** 2, eased = f * .7 + soft * .3;
      const [x, y, way] = on(line, 3 + Math.max(0, Math.min(1, back ? 1 - eased : eased)) * (last - 4));
      if (f < 1 && !blind) out.push(trail(x, y, back ? way + Math.PI : way, .8));
      out.push(boat(ferry, x, y, way, f < 1 ? back ? -1 : 1 : 0));
    }
    for (const {line, art, from, pace} of trips) {
      const [x, y, way] = on(line, (from + s.clock * pace / .2) % line.length);
      if (!blind) out.push(trail(x, y, way, .45));
      out.push(boat(art, x, y, way, 1));
    }
    if (blind) return out;
    for (const {x, y, every, from} of lights) {
      const t = (s.clock + from) % every;
      if (t < 1.2) out.push({...flashes[Math.floor(t / .4)], x, y, z: 0, order: -1e6});
    }
    if (smoke) for (let n = 0; n < 9; n++) {
      const t = (s.clock * .055 + n / 9) % 1, lift = smoke.high * 2 + 8 + t * 120, drift = (t * t * 90 + Math.sin(t * 9 + n) * 3) / 32;
      out.push({...puffs[Math.min(6, Math.floor(t * 8))], x: smoke.x + drift, y: smoke.y - drift, z: lift, order: smoke.x + smoke.y + 3, moves: true, fade: Math.min(1, t * 9) * (1 - t) ** .9 * .95});
    }
    return out;
  };
}
