// The glass domes: half a ball of glass over every city and over the data center, held up by a frame of dark steel. Ribs go from a footing outside the ring
// at its foot up to a hub at the top, and beams tie them all round. A picture of one is in two halves, what's at the back and what's at the front, so the
// houses stand in between. Seen from here half a ball is round above its middle, and half as high as wide below it. In the city every building has one of
// its own, pulled up as high as the building needs, and tubes of the same glass and steel go from one to the next.
import {BAYER, pen, sheetOf} from '../../ground.js';

export const WIDE = 16 * Math.SQRT2;  // pixels on the page for a tile on the ground, across
export const HIGH = Math.sqrt(3) / 2 * WIDE / 16;  // how high a dome is for each tile that it reaches out, in tiles
const OVER = 2.9, CENTER = 6.4;  // tiles that it reaches past the middle of the outermost building, and how far it does round the data center
// How far a dome reaches from its middle, in tiles.
export const round = ({key, ext}) => key === null ? CENTER : ext + OVER;
// The same for the `levels` that `shape` is given, whose last one is the data center's: [x, y, tiles, how high the ground is].
export const domes = levels => levels.map(([x, y, r, z], n) => [x, y, n === levels.length - 1 ? CENTER : r - 3 + OVER, z]);

// The frame is dark: `EDGE` where the sun is on it, `RIB` elsewhere, and `FAR` at the back.
export const [GLASS, PALE, EDGE, RIB, FAR, WHITE, GREY, DARK, FLAME, EMBER, STRIP] = [[150, 205, 232], [180, 216, 232], [142, 146, 168], [84, 87, 108], [66, 68, 88], [214, 216, 224], [138, 142, 160], [58, 60, 78], [224, 122, 52], [160, 78, 36], [127, 227, 234]];
const WARM = [255, 190, 112], SILL = [172, 176, 193];
export const BASE = 5;  // how high the ring at its foot is, in pixels
export const RIBS = 12, BEAMS = [.42, .76];  // how many ribs it has, and how high up the beams between them are, for a dome 1 high

// A picture W by H dots, each `dot` pixels wide, where `ink(i, j, b)` gives [colour, how solid] or nothing.
export function drawn(W, H, dot, ink) {
  const small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = image.data;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const q = ink(i, j, BAYER[(j & 3) * 4 + (i & 3)]);
    if (q) d.set([...q[0], Math.round(q[1] * 255)], (j * W + i) * 4);
  }
  c.putImageData(image, 0, 0);
  if (dot === 1) return small;
  const img = sheetOf(W * dot, H * dot), k = pen(img);
  k.imageSmoothingEnabled = false, k.drawImage(small, 0, 0, W * dot, H * dot);
  return img;
}

const kept = new Map();
// The pictures for one that reaches `r` tiles: {back, front, glow}, each {img, ax, ay} with the middle of the ground at ax, ay. Dots are two by two on the
// map. `pull` makes it so many times higher than half a ball, `size` its foot and its footings so many times as large, and `hub` the plate at its top.
export const bubble = r => glass(Math.round(r * WIDE / 2));
// Green and violet light that plays over the glass in a storm from the sun, in four turns, like the pictures of `bubble`.
export function shimmer(r, turn) {
  const R = Math.round(r * WIDE / 2), key = `shimmer ${R} ${turn}`;
  if (kept.has(key)) return kept.get(key);
  const made = {img: drawn(2 * R, R, 2, (i, j, b) => {
    const u = (i + .5) / R - 1, v = 1 - (j + .5) / R, s = Math.hypot(u, v), a = Math.atan2(v, u);
    if (s > 1) return null;
    const wave = .5 + .3 * Math.sin(a * 7 + turn * 1.57) + .3 * Math.sin(a * 17 - turn * 3.14), f = s ** 5 * wave + (s > .94 ? .4 : 0);
    return b * .9 + .06 < f ? [v > .56 + b * .3 ? [164, 112, 236] : v > .2 + b * .24 ? [92, 224, 178] : [184, 255, 220], .62] : null;
  }), ax: 2 * R, ay: 2 * R};
  kept.set(key, made);
  return made;
}
export function glass(R, {pull = 1, ribs = RIBS, beams = BEAMS, dot = 2, wide = Math.max(1.05, Math.min(1.5, R / 105)), size = 1, hub = 1} = {}) {  // `R` in dots, and `wide` is half of how thick a rib is
  const key = `${R} ${pull.toFixed(3)} ${ribs} ${dot} ${size}`;
  if (kept.has(key)) return kept.get(key);
  // How the line of sight meets it: we look 30 degrees down. The glass's edge is u² + M v² = 1.
  const HZ = Math.sqrt(3) / 2, p2 = pull * pull, A = .75 + .25 / p2, bend = .5 * HZ * (1 - 1 / p2), M = .25 + .75 / p2 - bend * bend / A, up = 1 / Math.sqrt(M);
  const pad = 14 * size, W = 2 * (R + pad), cy = Math.ceil(R * up) + pad, H = cy + (R >> 1) + pad, cx = W / 2, thin = 1 / R, base = BASE * size / dot * thin, thick = size * thin;
  const paint = ink => ({img: drawn(W, H, dot, (i, j, b) => ink((i + .5 - cx) / R, (j + .5 - cy) / R, b, i, j)), ax: cx * dot, ay: cy * dot});
  // Where the line of sight through a spot meets the glass, nearer to us (`near` 1) or behind (-1): the way out from its middle, as [right, to us, up]. Null under the ground.
  const hit = (u, v, near) => {
    const B = v * bend, D = B * B - A * (u * u + v * v * (.25 + .75 / p2) - 1);
    if (D < 0) return null;
    const t = (-B + near * Math.sqrt(D)) / A, y = v * .5 + t * HZ, z = (-v * HZ + t * .5) / pull;
    return z < -.004 ? null : [u, y, z];
  };
  // How far a spot of the glass is from the middle of the nearest rib, and of the nearest beam, in dots.
  const frame = ([x, y, z]) => {
    const flat = Math.hypot(x, y), a = Math.atan2(y, x) / Math.PI / 2 * ribs + .5;
    return [Math.abs(a - Math.round(a)) * 2 * Math.PI / ribs * flat * R, Math.min(...beams.map(h => Math.abs(z - h) * pull / Math.max(.3, flat))) * R];
  };
  const foot = (u, v) => Math.hypot(u, v * 2);  // how far out a spot on the ground is
  const ring = (u, v, i, front) => {  // the ring at its foot, seen from outside in front and from inside at the back
    if (front !== v > 0 && Math.abs(v) > thin) return null;
    const at = foot(u, v), top = foot(u, v + base), a = Math.atan2(v * 2, u) / Math.PI * ribs * 2, part = Math.abs(a - Math.round(a));
    const inner = 1 - 3.2 * thick;
    if (top <= 1 + 1.4 * thick && top >= inner) return top > 1 - .4 * thick ? [size > 1 ? SILL : WHITE, 1] : [part < .07 ? STRIP : GREY, 1];
    if (front && at <= 1 + 1.4 * thick && top > 1) return [Math.round(a) % 4 === 0 && part < .3 ? FLAME : part < .05 ? DARK : u > .35 ? DARK : RIB, 1];
    if (!front && at >= inner && top < inner) return [Math.round(a) % 4 === 0 && part < .3 ? EMBER : DARK, 1];
    return null;
  };
  // A footing under each rib, outside the ring.
  const feet = Array.from({length: ribs}, (_, k) => { const t = (k + .5) / ribs * 2 * Math.PI; return [Math.cos(t) * (1 + 3 * thick), Math.sin(t) * (1 + 3 * thick) / 2]; });
  const footing = (u, v, front) => {
    for (const [x, y] of feet) if (y > 0 === front) {
      const a = Math.abs(u - x) * R / size, h = (v - y) * R / size;
      if (a < 3.4 && h > -4 && h < 2.4 - a * .45) return h < -2.4 + a * .3 ? [GREY, 1] : u < x ? [RIB, 1] : [DARK, 1];
    }
    return null;
  };
  const back = paint((u, v, b, i) => {
    const r = ring(u, v, i, false) ?? footing(u, v, false);
    if (r) return r;
    const p = hit(u, v, -1);
    if (!p) return null;
    const [rib, beam] = frame(p);
    if (p[2] < 1 - .006 * hub * hub && rib < wide * .8) return [FAR, .72];
    if (beam < .6) return [FAR, .5];
    return b < (size > 1 ? .5 * (Math.hypot(u, v) - .8) : .18 + (1 - p[2]) * .25) ? [GLASS, .1] : null;
  });
  const front = paint((u, v, b, i) => {
    const r = footing(u, v, true) ?? ring(u, v, i, true);
    if (r) return r;
    const s = Math.sqrt(u * u + v * v * (v < 0 ? M : 1)), over = v < 0;
    if (over && s > 1 - .6 * thin && s < 1 + 1.2 * thin) return [PALE, .62];
    const p = hit(u, v, 1);
    if (!p) return null;
    const [rib, beam] = frame(p), rim = (1 - Math.sqrt(1 - Math.min(1, s * s))) ** (size > 1 ? 3.2 : 2.2) * (over ? 1 : Math.max(0, 1 - v * 2.2));
    const top = p[2] > 1 - Math.max(.006, 34 / R / R) * hub * hub;
    if (top && size > 1) return [RIB, .45];  // from close by it would hide an office
    if (top) return [p[2] > 1 - Math.max(.002, 9 / R / R) * hub * hub ? FLAME : p[0] < .02 ? EDGE : RIB, 1];  // the hub where the ribs meet
    // A paler edge on the side of the sun, and a dark one on the other.
    if (rib < wide) return [Math.abs(p[0]) > .04 && p[0] < .3 && rib > wide - 1 && (Math.atan2(p[1], p[0]) / Math.PI / 2 * ribs + 100.5) % 1 < .5 ? EDGE : RIB, size > 1 ? .72 : .95];
    if (beam < .75) return [p[0] < -.2 ? EDGE : RIB, size > 1 ? .34 : .8];
    // Streaks of light where the sun is, on the left, and a small one across from it.
    const a = Math.atan2(-v * Math.sqrt(M), u) / Math.PI * 180, slim = size > 1 ? .4 : 1, streak = s > .9 - .08 * slim && s < .9 - Math.abs(a - 146) * .0012 * slim && a > 118 && a < 172, second = s > .765 - .035 * slim && s < .765 && a > 134 && a < 158 && size === 1, far = s > .895 - .035 * slim && s < .895 && a > 14 && a < 34;
    if (streak && b < .75) return [[255, 255, 255], size > 1 ? .26 : .46];
    if (second && b < .65) return [[255, 255, 255], .32];
    if (far && b < .6) return [PALE, .3];
    return b < rim * 1.1 ? [GLASS, .32] : null;
  });
  // The light of those within at night: a sheen on the glass, most at its edge, a line of lamps along the foot, and a little that leaves it.
  const glow = paint((u, v, b) => {
    const s = v < 0 ? Math.sqrt(u * u + v * v * M) : foot(u, v), out = (s - 1) * R / 12;
    if (out > 0) return out < 1 && b < (1 - out) ** 1.6 * .8 ? [WARM, .3] : null;
    const at = foot(u, v), top = foot(u, v + base), a = Math.atan2(v * 2, u) / Math.PI * ribs * 2;
    if (v > 0 && at <= 1 + 1.4 * thick && top > 1) return Math.abs(a - Math.round(a)) < .06 ? [STRIP, 1] : top < 1 + .8 * thick ? [WARM, .5] : null;
    const f = (1 - Math.sqrt(Math.max(0, 1 - s * s))) ** 1.5 * .9;
    return v < 0 && b < f * .85 - .04 ? [WARM, .16 + .2 * f] : null;  // only along its rim, or dots would lie over the houses
  });
  const made = {back, front, glow};
  kept.set(key, made);
  return made;
}

// Half a tube of glass that lies along x or y, `long` tiles of it: {back, front}, each {img, ax, ay} with the middle of its beginning, on the floor, at ax, ay.
// It's `half` tiles wide to either side and `high` pixels high, with a hoop every `hoop` tiles, and a collar at the `ends` that have an airlock: [first, last].
// A `solid` one is an airlock itself: of steel, with a dark mouth, or a door in it if it has a `door`.
export function tube(way, long, {half = .62, high = 16, hoop = 1, ends = [true, true], rail = true, solid = false, door = false} = {}) {
  const key = `${way} ${long.toFixed(2)} ${half} ${high} ${hoop} ${ends} ${solid} ${door}`;
  if (kept.has(key)) return kept.get(key);
  const sx = way === 'x' ? 1 : -1, reach = Math.ceil(half * 16) + 6, L = Math.ceil(long * 16), W = L + 2 * reach, H = Math.ceil(long * 8) + reach + high + 10, ax = way === 'x' ? reach : L + reach, ay = high + (reach >> 1) + 4;
  const turn = Math.PI - Math.atan2(high, 16 * half), layers = [new Map(), new Map()];  // which spots of its skin face us, from the floor in front to the floor behind
  const set = (front, t, a, more, ink, solid) => {  // `t` tiles along, `a` round it, `more` pixels outside it
    const w = Math.cos(a) * (half + more / 16), z = Math.sin(a) * (high + more), i = Math.round(ax + sx * (t - w) * 16), j = Math.round(ay + (t + w) * 8 - z);
    if (i >= 0 && j >= 0 && i < W && j < H) layers[+front].set(j * W + i, [ink, solid]);
  };
  const steps = Math.ceil(high * 2.6), round = (t, from, to, more, tell, front) => { for (let k = 0; k <= steps; k++) { const a = from + (to - from) * k / steps; set(front, t, a, more, ...tell(a)); } };
  for (let t = 0; t <= long; t += 1 / 32) {
    for (let k = 0; k <= steps; k++) {
      if (solid) {  // bands of steel, lighter towards the top, with an orange one along its shoulder and small round windows
        const a = Math.PI * k / steps, f = a / turn, at = (t + 9) % .8;
        set(a < turn, t, a, 0, a >= turn ? DARK : f > .3 && f < .42 && at > .28 && at < .56 ? STRIP : f > .52 && f < .62 ? FLAME : f > .92 ? EDGE : f > .62 ? GREY : f > .2 ? RIB : DARK, 1);
        continue;
      }
      const a = Math.PI * k / steps, front = a < turn, shine = a > turn - .5 && a < turn - .3, i = Math.round(t * 16), b = BAYER[(k & 3) * 4 + (i & 3)];
      if (!front && b < .3) set(false, t, a, 0, GLASS, .14);
      if (front && shine ? b < .8 : front && b < .34) set(true, t, a, 0, shine ? [255, 255, 255] : GLASS, shine ? .4 : .26);
    }
    if (!solid) set(true, t, turn, .4, PALE, .62);
    if (rail) for (let z = 0; z < 3; z++) set(true, t, Math.asin(z / high), 0, z === 2 ? GREY : RIB, 1), set(false, t, Math.PI - Math.asin(z / high), 0, z === 2 ? GREY : DARK, 1);
  }
  if (solid) for (let w = -half; w <= half; w += 1 / 32) for (let z = 0, top = high * Math.sqrt(1 - (w / half) ** 2); z < top; z += .5) {  // the end that faces us
    const i = Math.round(ax + sx * (long - w) * 16), j = Math.round(ay + (long + w) * 8 - z);
    layers[+door].set(j * W + i, [door ? Math.abs(w) < .04 ? DARK : z > high * .62 && z < high * .74 ? STRIP : Math.floor((z + (w + 9) * 16) / 4) % 2 && z < high * .3 ? FLAME : GREY : DARK, 1]);
  }
  const hoops = Math.max(1, Math.round(long / hoop));
  for (let k = 0; k <= hoops; k++) for (const d of [0, 1 / 16]) {
    const t = Math.min(long, long * k / hoops + d);
    if ((k === 0 && ends[0]) || (k === hoops && ends[1])) continue;
    round(t, turn, Math.PI, 0, () => [FAR, .7], false), round(t, 0, turn, 0, () => [d ? RIB : EDGE, .95], true);
  }
  // A collar: a heavy ring round the tube, striped, with a lamp on top.
  const collar = (from, to) => {
    for (let t = from; t <= to; t += 1 / 32) for (const more of [0, 1, 2, 3]) {
      round(t, turn, Math.PI, more, a => [Math.floor(a * 5) % 2 ? EMBER : DARK, 1], false);
      round(t, 0, turn, more, a => [more === 3 ? GREY : Math.floor(a * 5) % 2 ? FLAME : t > to - .08 && way === 'x' || t < from + .06 && way === 'y' ? DARK : RIB, 1], true);
    }
    for (const d of [-1, 0, 1]) set(true, (from + to) / 2 + d / 16, turn - .35, 5, STRIP, 1), set(true, (from + to) / 2 + d / 16, turn - .35, 4, DARK, 1);
  };
  const thick = Math.min(.2, long / 2);
  if (ends[0]) collar(0, thick);
  if (ends[1]) collar(long - thick, long);
  const [back, front] = layers.map(all => ({img: drawn(W, H, 1, (i, j) => all.get(j * W + i)), ax, ay})), made = {back, front};
  kept.set(key, made);
  return made;
}
