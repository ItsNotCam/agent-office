// What stands and moves on the map of the sea floor: the railway's glass tube, its trains and stations, searchlights, submarines, a whale, fish and bubbles.
import {dice} from '../../dice.js';
import {BAYER, pen, sheetOf} from '../../ground.js';
import {CAR, LONG, MOUTH, PLATFORM, WARM, carve, facing} from '../../voxel.js';
import {over, pipe} from './glass.js';
import {peak, vents} from './land.js';
import {rippling} from './water.js';

const rgb = h => [h >> 16, h >> 8 & 255, h & 255], lamp = h => [...rgb(h), 1];
const IRON = [0x0f2027, 0x1d3a42, 0x2f5a62].map(rgb), BRASS = [0x7f5421, 0xb57f2f, 0xe2b04e].map(rgb), MARBLE = [0x3a5759, 0x5b7f7a, 0x88a99d].map(rgb), HEAD = lamp(0xfff0be), TAIL = lamp(0xff5442), CYAN = lamp(0x5fe9e0), PALE = lamp(0x97ead2);

// ---------- the trains ----------

// The usual one is riveted from brass and iron, with round windows and one great lamp in its nose. `end` is 1 at the front and -1 at the back.
const brass = end => facing([CAR, 9, 10], (u, v, z) => {
  const t = end ? Math.max(0, (u * end - CAR / 2 + 8) / 8) : 0, r = 4.7 * Math.sqrt(1 - t * t * .72), h = z - 4.4, d = v * v + h * h;
  if (d > r * r || Math.abs(u) > CAR / 2 - (end ? 0 : .5)) return z === 0 && Math.abs(v) > 1.6 && Math.abs(v) < 3 && Math.abs(Math.abs(u) - 7) < 2.4 ? IRON[0] : null;
  if (t > .74) return v * v + (z - 4) ** 2 < 4.4 ? end > 0 ? HEAD : TAIL : BRASS[1];
  if (t > .2 && t < .42) return BRASS[2];
  if (z < 2) return IRON[0];
  if (z >= 4 && z <= 6 && Math.abs(v) > 2 && (u + 40) % 5 < 2.7 && t < .3) return WARM;
  if (z === 3 || z === 7) return BRASS[1];
  if (z > 7) return Math.abs(v) < 1.2 ? BRASS[2] : BRASS[0];
  return (u + 40) % 5 < 3.4 ? IRON[1] : IRON[2];
});
// The futuristic one is a smooth pearl of a boat, that glides in the same tube on a line of light.
const pearl = end => facing([CAR, 9, 10], (u, v, z) => {
  const t = end ? Math.max(0, (u * end - CAR / 2 + 15) / 15) : 0, r = 4.5 * Math.sqrt(1 - t * t * .9), h = z - 4.6;
  if (v * v + h * h * 1.12 > r * r || Math.abs(u) > CAR / 2 - (end ? 0 : .3)) return null;
  if (z === 1 || z === 2) return CYAN;
  if (t > .9) return end > 0 ? HEAD : TAIL;
  if (z >= 5 && z <= 6 && Math.abs(v) > r - 2.6) return t > .35 && end > 0 ? rgb(0x174f53) : (u + 40) % 12 < 10.6 ? CYAN : MARBLE[2];
  return z > 6 ? [214, 236, 224] : z > 3 ? [168, 206, 196] : MARBLE[1];
});

// ---------- where they stop, and where they go into the rock ----------

const berth = side => (u, v, z) => {  // an airlock: a deck under ribs of brass, round pressure doors along its back, and a sign of light
  const a = Math.abs(u), b = v * side, arch = Math.hypot(b + 5.5, z - 5);
  if (a > LONG / 2 - 1) return z < 3 && a < LONG / 2 ? IRON[0] : null;
  if (z < 3) return b > 5.2 && z === 2 ? BRASS[2] : z === 2 ? (Math.floor(u / 3) + Math.floor(v / 3) + 60) % 2 ? MARBLE[0] : MARBLE[1] : IRON[1];
  if (a > 24) return null;
  if (b < -4.6 && z < 13) {
    const w = (u + 48) % 12 - 6, d = w * w + (z - 7.5) ** 2;
    return d < 9 ? d < 2 ? BRASS[2] : WARM : d < 16 ? BRASS[1] : z === 12 ? BRASS[1] : IRON[2];
  }
  if (arch > 9.8 && arch < 11.4 && z > 5 && b < 4) return (u + 48) % 8 < 1.6 ? BRASS[1] : arch < 10.6 && z > 13 && (u + 48) % 8 < 3 ? PALE : null;
  if (z === 16 && b > -6 && b < -4 && a < 14) return CYAN;
  return null;
};
const bore = (u, v, z) => {  // a round bore in the rock, with a brass collar bolted round it
  const a = Math.abs(v), d = Math.hypot(v, z - 6);
  if (u < 7) {
    const lump = Math.sin(u * .9 + v * .7) * 1.1 + Math.sin(u * .4 - v * 1.3), h = 19 + (u - 7) * .16 - (a / 13.4) ** 2.4 * 17 + lump;
    return z > h ? null : peak[z > h - 2.4 ? 'lit' : (Math.floor(u / 3) + Math.floor(z / 3)) % 3 ? 'shaded' : 'foot'][z > h - 2.4 ? 0 : 1];
  }
  if (d < 6.6) return u < 9 ? [8, 18, 24, 1] : null;
  if (d < 8.4) return Math.floor(Math.atan2(z - 6, v) * 5 + 40) % 2 ? BRASS[2] : BRASS[1];
  if (d < 10.8 && a < 11) return z > 14 ? IRON[2] : IRON[1];
  return null;
};
const kit = coach => ({train: {front: coach(1), middle: coach(0), back: coach(-1)}, station: (turn, side) => carve(turn, PLATFORM, berth(side)), mouth: turn => carve(turn, MOUTH, bore), up: 0, hung: false});
const kits = {default: kit(brass), futuristic: kit(pearl)};

// ---------- the glass tube over the track ----------

const THICK = .56, MIDDLE = 6, WAYS = 128, glass = new Map();  // how far from its middle to the panes in tiles, how high that is above the track, and how many ways a piece may point
function piece(way, climb, long) {
  const n = (Math.round(way / 2 / Math.PI * WAYS) % WAYS + WAYS) % WAYS, up = Math.round(climb * 16 * long), id = `${n} ${up} ${long.toFixed(2)}`;
  if (glass.has(id)) return glass.get(id);
  const turn = n / WAYS * 2 * Math.PI, end = [Math.cos(turn) * long, Math.sin(turn) * long, up], p = pipe([0, 0, 0], end, THICK, over(long / Math.max(1, Math.round(long)), .13));
  glass.set(id, {img: p.img, ax: p.ax + (end[0] - end[1]) * 8, ay: p.ay + (end[0] + end[1]) * 4 - up / 2});
  return glass.get(id);
}

// ---------- light and life ----------

const drawn = (w, h, ax, ay, fn) => { const img = sheetOf(w, h), c = pen(img); fn(c, (x, y, ink, wide = 1, tall = 1) => { c.fillStyle = ink, c.fillRect(x, y, wide, tall); }); return {img, ax, ay}; };
// A searchlight that stands in the water, fainter with height. Its ink is one that stays what it is however see-through, so it's still known to give light at night. `lean` is how far it goes to the side.
const beam = lean => drawn(Math.abs(lean) + 44, 190, lean < 0 ? Math.abs(lean) + 20 : 20, 186, (c, put) => {
  for (let j = 0; j < 180; j++) {
    const t = j / 180, x = (lean < 0 ? -lean + 20 : 20) + lean * t, half = 1.5 + t * 15, much = .5 * (1 - t) ** 1.1;
    for (let i = Math.ceil(x - half); i <= x + half; i++) { const a = Math.floor(much * (1 - .7 * Math.abs(i - x) / half) * 9 + BAYER[(j >> 1 & 3) * 4 + (i >> 1 & 3)]) / 9; if (a > 0) put(i, 186 - j, `rgba(0,255,255,${a})`); }
  }
});
let beams = null, bubble = null;
const swim = (long, wide, high, paint) => facing([long, wide, high], paint, false);
// A whale, dark above and pale below, its tail lying flat behind it.
const whale = swim(66, 26, 15, (u, v, z) => {
  const t = (u + 33) / 66, w = t < .18 ? 1.4 : 8.6 * Math.sin(Math.PI * Math.min(1, (t - .12) / .98)) ** .62, h = w * .74, a = Math.abs(v);
  if (t < .15) return z > 5 && z < 8 && a < 11 * (1 - Math.abs(t - .06) / .1) ? [22, 48, 58] : null;  // the tail
  if (t > .55 && t < .7 && z > 3 && z < 6 && a < w + 9 * (1 - (t - .55) / .15) && a > w - 2) return [28, 58, 68];  // its fins
  if ((v / w) ** 2 + ((z - 7) / h) ** 2 > 1) return null;
  return z < 4 ? [120, 160, 156] : z > 10 ? [30, 62, 72] : [24, 52, 62];
});
const manta = swim(20, 34, 5, (u, v, z) => { const a = Math.abs(v), nose = 8 - a * .52, back = -5 + a * .16 + (a < 3 ? -2 : 0); return a < 1 && u < -4 && z === 2 ? [40, 84, 88] : u > nose || u < back || Math.abs(z - 2 - a * .08) > 1.1 - a * .02 ? null : [36 + z * 6, 78 + z * 8, 84 + z * 8]; });
const boat = swim(24, 9, 13, (u, v, z) => {  // a small brass submarine with a tower and a lamp
  if (z > 7) return Math.abs(v) < 1.6 && Math.abs(u - 1) < 3.4 && z < 11 ? BRASS[1] : z >= 11 && Math.abs(v) < .6 && Math.abs(u - 1) < .6 ? IRON[2] : null;
  const t = Math.abs(u) / 12, r = 4 * Math.sqrt(Math.max(0, 1 - t ** 3)), d = v * v + (z - 4) ** 2;
  if (u < -10 && (Math.abs(v) < .7 && z < 8 || Math.abs(z - 4) < .7 && Math.abs(v) < 4)) return BRASS[0];
  if (d > r * r) return null;
  if (u > 10) return HEAD;
  return z >= 4 && z <= 5 && Math.abs(v) > 2 && (u + 40) % 5 < 2.4 && Math.abs(u) < 8 ? WARM : z > 5 ? BRASS[2] : z > 2 ? BRASS[1] : BRASS[0];
});
const bell = facing([11, 11, 16], (u, v, z) => {  // a bathysphere on its chain
  if (z > 11) return Math.abs(u) < .8 && Math.abs(v) < .8 ? IRON[2] : z < 13 && Math.hypot(u, v) < 2.4 ? BRASS[2] : null;
  const d = u * u + v * v + (z - 6) ** 2;
  if (d > 27) return null;
  const w = Math.atan2(v, u) / Math.PI * 3 + 12;
  return z > 3 && z < 8 && Math.abs(w % 1 - .5) < .26 ? WARM : z === 8 || z === 3 ? BRASS[2] : BRASS[1];
});
// A pod that goes along the tunnels of a city, lit within.
const pod = roof => facing([7, 4, 9], (u, v, z) => z < 4 || Math.abs(u) > 3.4 - (z > 7 ? 1 : 0) || Math.abs(v) > 1.6 ? null : z === 6 ? WARM : z > 6 ? roof : IRON[1], false);

export default {
  peak,
  still(land, figure, cities, spot) {
    const out = [], long = land.line.length * land.step, many = Math.round(long);
    beams ??= [beam(58), beam(-46), beam(26)];
    for (let n = 0; n < many; n++) {
      const d = (n + .5) * long / many, p = spot(d, .5);
      if (!p || p.lo > -8 || p.hi < 8 || p.over < .1) continue;  // not in the rock, nor where a train stops
      out.push(figure(piece(p.way, p.climb, long / many * 1.03), p.x, p.y, p.z + MIDDLE, p.order + p.over));
    }
    for (const c of cities) if (land.awake.has(c.key)) for (let n = 0; n < 2; n++) {
      const a = dice(`${c.key} beam ${n}`) * 2 * Math.PI, x = c.x + Math.cos(a) * (c.ext + 2.4), y = c.y + Math.sin(a) * (c.ext + 2.4);
      out.push(figure(beams[Math.floor(dice(`${c.key} lean ${n}`) * 3)], x, y, c.level + 2, x + y));
    }
    return out;
  },
  lights: land => vents(land).map(([x, y, z]) => ({x, y, z: z + 10, r: 24, ink: '255,110,80'})),
  moving(s, land, unseen, cities) {
    bubble ??= [1, 2, 3].map(r => drawn(r + 1, r + 1, r >> 1, r, (c, put) => { put(0, 0, '#a9fbf0', r, r), put(0, 0, '#f0fffb'); }));
    const hot = vents(land), {W, H, tile, high} = land, [x0, y0] = tile(W * .5, H * .5), span = Math.hypot(...tile(W, H).map((v, k) => v - [x0, y0][k]));
    const swims = (art, x, y, z, way, more) => ({...art(way), art, way, x, y, z, order: x + y + 6 + z / 40, moves: true, fade: 1, ...more});
    return () => {
      if (unseen()) return [];
      const t = s.clock, out = rippling(s, (x, y) => land.edge(...land.at(x, y)) * .5);
      for (const [n, [x, y, z]] of hot.entries()) for (let k = 0; k < 4; k++) {
        const u = (t * .22 + k / 4 + n * .37) % 1;
        out.push({...bubble[k % 3], x: x + Math.sin(u * 9 + n) * .22 * u, y: y - Math.sin(u * 7 + n) * .22 * u, z: z + 18 + u * 74, order: x + y + .4, moves: true, fade: 1 - u * u});
      }
      for (const [n, c] of cities.entries()) {
        for (let k = 0; k < 2; k++) {  // fish go round the towers
          const way = (n + k) % 2 ? 1 : -1, a = way * t * (.09 + k * .03) + n * 2.1 + k * 3, r = c.ext + 1 + k * 2.6, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r, right = way * (-Math.sin(a) - Math.cos(a)) > 0 ? 1 : 0;
          out.push({name: `atl-shoal-${right}-${Math.floor(t * 5 + k) % 2}`, x: x - .5, y: y - .5, z: c.level + 34 + k * 30 + Math.sin(t * .4 + n) * 6, order: x + y + 1.5, moves: true, fade: 1});
        }
        const u = (t * .035 + n * .31) % 1, up = u < .5 ? u * 2 : 2 - u * 2, a = n * 2.4 + 1, x = c.x + Math.cos(a) * (c.ext + 2.6), y = c.y + Math.sin(a) * (c.ext + 2.6);  // a bathysphere comes down and goes up again
        out.push(swims(bell, x, y, c.level + 4 + up * up * 150, n, {order: x + y + .6, fade: Math.min(1, (1 - up) * 4)}));
        if (n % 2 === 0) {  // a submarine on its round
          const b = t * .05 + n, far = c.ext + 5 + n % 3, p = c.x + Math.cos(b) * far, q = c.y + Math.sin(b) * far;
          out.push(swims(boat, p, q, Math.max(high(p, q), c.level) + 30 + Math.sin(t * .3 + n) * 4, b + Math.PI / 2));
        }
      }
      const w = (t / 95 + .3) % 1, turn = Math.floor(t / 95 + .3) * 2.4 + .5, e = (w * 2 - 1) * span, side = Math.sin(turn * 5) * span * .22;  // a whale crosses now and then, high above it all
      out.push(swims(whale, x0 + Math.cos(turn) * e - Math.sin(turn) * side, y0 + Math.sin(turn) * e + Math.cos(turn) * side, 130, turn, {order: 1e4, fade: Math.min(1, 6 * Math.min(w, 1 - w)) * .86}));
      for (let k = 0; k < 2; k++) {
        const m = (t / 60 + k * .47) % 1, b = 2.2 + k * 2 + Math.floor(t / 60 + k * .47), f = (m * 2 - 1) * span;
        out.push(swims(manta, x0 + Math.cos(b) * f + k * 9 - 4, y0 + Math.sin(b) * f - k * 8, 84, b, {fade: Math.min(1, 6 * Math.min(m, 1 - m))}));
      }
      return out;
    };
  },
  autos: [[0x9a, 0x3a, 0x40], [0xb5, 0x7f, 0x2f], [0x37, 0x90, 0x7e]].map(pod), afloat: [], trains: type => kits[type], glow: '96,220,200',
};
