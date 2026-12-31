// The glass domes: half a ball of glass over every city and over the data center, held up by a frame of white steel. Ribs go from a footing outside the ring
// at its foot up to a hub at the top, and beams tie them all round. A picture of one is in two halves, what's at the back and what's at the front, so the
// houses stand in between. Seen from here half a ball is round above its middle, and half as high as wide below it.
import {BAYER, pen, sheetOf} from '../../ground.js';

export const WIDE = 16 * Math.SQRT2;  // pixels on the page for a tile on the ground, across
export const HIGH = Math.sqrt(3) / 2 * WIDE / 16;  // how high a bubble is for each tile that it reaches out, in tiles
const OVER = 2.9, CENTER = 6.4;  // tiles that it reaches past the middle of the outermost building, and how far it does round the data center
// How far a bubble reaches from its middle, in tiles.
export const round = ({key, ext}) => key === null ? CENTER : ext + OVER;
// The same for the `levels` that `shape` is given, whose last one is the data center's: [x, y, tiles, how high the ground is].
export const domes = levels => levels.map(([x, y, r, z], n) => [x, y, n === levels.length - 1 ? CENTER : r - 3 + OVER, z]);

const [GLASS, PALE, WHITE, GREY, DARK, FLAME, EMBER, STRIP] = [[150, 205, 232], [206, 236, 247], [236, 237, 240], [150, 154, 170], [92, 96, 112], [224, 122, 52], [160, 78, 36], [127, 227, 234]];
export const BASE = 5;  // how high the ring at its foot is, in pixels
export const RIBS = 12, BEAMS = [.42, .76];  // how many ribs it has, and how high up the beams between them are, for a dome 1 high
const kept = new Map();
// The pictures for one that reaches `r` tiles: {back, front, glow}, each {img, ax, ay} with the middle of the ground at ax, ay. Dots are two by two.
export function bubble(r) {
  const R = Math.round(r * WIDE / 2);  // in dots
  if (kept.has(R)) return kept.get(R);
  const pad = 14, W = 2 * (R + pad), H = R + (R >> 1) + 2 * pad, cx = W / 2, cy = R + pad;
  const paint = dot => {
    const small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = image.data;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const q = dot((i + .5 - cx) / R, (j + .5 - cy) / R, BAYER[(j & 3) * 4 + (i & 3)], i, j);
      if (q) d.set([...q[0], Math.round(q[1] * 255)], (j * W + i) * 4);
    }
    c.putImageData(image, 0, 0);
    const img = sheetOf(W * 2, H * 2), k = pen(img);
    k.imageSmoothingEnabled = false, k.drawImage(small, 0, 0, W * 2, H * 2);
    return {img, ax: W, ay: cy * 2};
  };
  const thin = 1 / R, HZ = Math.sqrt(3) / 2;
  // Where the line of sight through a spot meets the ball, nearer to us (`near` 1) or behind (-1): the way out from its middle, as [right, to us, up]. Null under the ground.
  const hit = (u, v, near) => {
    const s = u * u + v * v;
    if (s > 1) return null;
    const w = Math.sqrt(1 - s) * near, y = v * .5 + w * HZ, z = -v * HZ + w * .5;  // the way we look is 30 degrees down
    return z < -.004 ? null : [u, y, z];
  };
  // How far a spot of the ball is from the middle of the nearest rib, and of the nearest beam, in dots.
  const frame = ([x, y, z]) => {
    const flat = Math.hypot(x, y), a = Math.atan2(y, x) / Math.PI / 2 * RIBS + .5;
    return [Math.abs(a - Math.round(a)) * 2 * Math.PI / RIBS * flat * R, Math.min(...BEAMS.map(h => Math.abs(z - h) / Math.max(.3, flat))) * R];
  };
  const foot = (u, v) => Math.hypot(u, v * 2);  // how far out a spot on the ground is
  const ring = (u, v, i, front) => {  // the white ring at its foot, seen from outside in front and from inside at the back
    if (front !== v > 0 && Math.abs(v) > thin) return null;
    const h = BASE / 2 * thin, at = foot(u, v), top = foot(u, v + h), a = Math.atan2(v * 2, u) / Math.PI * RIBS * 2, part = Math.abs(a - Math.round(a));
    const inner = 1 - 3.2 * thin;
    if (top <= 1 + 1.4 * thin && top >= inner) return top > 1 - .4 * thin ? [WHITE, 1] : [part < .07 ? STRIP : GREY, 1];
    if (front && at <= 1 + 1.4 * thin && top > 1) return [Math.round(a) % 4 === 0 && part < .3 ? FLAME : part < .05 ? DARK : u > .35 ? DARK : GREY, 1];
    if (!front && at >= inner && top < inner) return [Math.round(a) % 4 === 0 && part < .3 ? EMBER : DARK, 1];
    return null;
  };
  // A footing under each rib, outside the ring.
  const feet = Array.from({length: RIBS}, (_, k) => { const t = (k + .5) / RIBS * 2 * Math.PI; return [Math.cos(t) * (1 + 3 * thin), Math.sin(t) * (1 + 3 * thin) / 2]; });
  const footing = (u, v, front) => {
    for (const [x, y] of feet) if (y > 0 === front) {
      const a = Math.abs(u - x) * R, h = (v - y) * R;
      if (a < 3.4 && h > -4 && h < 2.4 - a * .45) return h < -2.4 + a * .3 ? [WHITE, 1] : u < x ? [GREY, 1] : [DARK, 1];
    }
    return null;
  };
  const wide = Math.max(1.15, Math.min(1.7, R / 95));  // half of how thick a rib is
  const back = paint((u, v, b, i) => {
    const r = ring(u, v, i, false) ?? footing(u, v, false);
    if (r) return r;
    const p = hit(u, v, -1);
    if (!p) return null;
    const [rib, beam] = frame(p);
    if (p[2] < .994 && rib < wide * .8) return [GREY, .62];
    if (beam < .6) return [GREY, .42];
    return b < .18 + (1 - p[2]) * .25 ? [GLASS, .1] : null;
  });
  const front = paint((u, v, b, i) => {
    const r = footing(u, v, true) ?? ring(u, v, i, true);
    if (r) return r;
    const s = Math.hypot(u, v), over = v < 0;
    if (over && s > 1 - .6 * thin && s < 1 + 1.2 * thin) return [PALE, .8];
    const p = hit(u, v, 1);
    if (!p) return null;
    const [rib, beam] = frame(p), rim = (1 - Math.sqrt(1 - Math.min(1, s * s))) ** 2.2 * (over ? 1 : Math.max(0, 1 - v * 2.2));
    if (p[2] > .994) return [p[2] > .998 ? FLAME : p[0] < .02 ? WHITE : GREY, 1];  // the hub where the ribs meet
    // White on the side of the sun, with a dark edge on the other.
    if (rib < wide) return [p[0] < .35 ? WHITE : GREY, .92];
    if (rib < wide + 1 && p[0] > -.2) return [DARK, .5];
    if (beam < .75) return [p[0] < .35 ? WHITE : GREY, .72];
    // Streaks of light where the sun is, on the left, and a small one across from it.
    const a = Math.atan2(-v, u) / Math.PI * 180, streak = s > .82 && s < .9 - Math.abs(a - 146) * .0012 && a > 118 && a < 172, second = s > .73 && s < .765 && a > 134 && a < 158, far = s > .86 && s < .895 && a > 14 && a < 34;
    if (streak && b < .75) return [[255, 255, 255], .5];
    if (second && b < .65) return [[255, 255, 255], .36];
    if (far && b < .6) return [PALE, .3];
    return b < rim * 1.1 ? [GLASS, .32] : null;
  });
  // Light that leaves the glass at night, just outside it, and a sheen on it.
  const glow = paint((u, v, b) => {
    const s = v < 0 ? Math.hypot(u, v) : foot(u, v), out = (s - 1) * R / 12;
    if (out > 0) return out < 1 && b < (1 - out) ** 1.6 * .8 ? [STRIP, .3] : null;
    const f = (1 - Math.sqrt(Math.max(0, 1 - s * s))) ** 2;
    return v < 0 && b < f ? [STRIP, .3] : null;
  });
  const made = {back, front, glow};
  kept.set(R, made);
  return made;
}
