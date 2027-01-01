// What the shapes of a ride are built with: flat faces, each made of something that skins.js draws.
import {MADE} from './skins.js';

const FACE = 11;  // KIND.FACE of cabland.js, which loads the biomes, so they can't load it
const {abs, cos, floor, fround, hypot, max, min, PI, round, sin} = Math, {PLAIN, ROCK} = MADE;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); }, middle = all => [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length), SUN = unit([-.55, .62, .5]);
// Turns places given in sixteenths of a tile from x, y, z, and turned `way`, into tiles.
export const here = (x, y, z, way = 0) => { const c = cos(way) / 16, s = sin(way) / 16; return ([u, v, h]) => [x + u * c - v * s, y + u * s + v * c, z + h / 16]; };
// Builds into `mesh`. A face is four corners of one thing, lit by which way it's turned, away from `from`. Its first side is its foot. What gives light does so from when `wake` says.
// `fine` is how many times smaller its dots are, for what's built that much larger and always seen from close by: the places that `spot` gives are then to be as much smaller.
// With `more` its dots are smaller by that as well, but nothing else.
export function kit(mesh, wake = 0, fine = 1, more = 1) {
  let count = 0;
  const face = (four, ink, from) => {
    let n = cross(sub(four[1], four[0]), sub(four[3], four[0]));
    if (dot(n, n) < 1e-12) n = cross(sub(four[2], four[1]), sub(four[3], four[1]));
    if (dot(n, n) < 1e-14) return;
    const l = dot(n, SUN) / hypot(...n) * (from && dot(n, sub(middle(four), from)) < 0 ? -1 : 1), made = ink[3] ?? PLAIN, light = made === ROCK ? .78 + l * .34 : l > .62 ? 1.08 : l > .25 ? .94 : l > -.1 ? .76 : .56;
    // Where each corner is on it, along its foot and up from there, in sixteenths.
    let a = sub(four[1], four[0]);
    if (dot(a, a) < 1e-10) a = sub(four[2], four[3]);
    a = unit(a);
    let b = unit(cross(n, a));
    if (dot(b, sub(four[3], four[0])) < 0) b = b.map(v => -v);
    let uv = four.map(p => { const d = sub(p, four[0]); return [dot(d, a) * 16 * fine * more, dot(d, b) * 16 * fine * more]; });
    const [l0, b0] = [0, 1].map(k => min(...uv.map(p => p[k])));
    uv = uv.map(([p, q]) => [p - l0, q - b0]);
    const [W, H] = [0, 1].map(k => max(...uv.map(p => p[k]))), square = uv.every(([p, q]) => min(p, W - p) < .4 && min(q, H - q) < .4);
    count = (count + .618034) % 1;
    const own = fround(fine * more + count);  // in 32 bits, as the graphics card would: faces side by side differ by it, and so does from how far off their dots are left out
    mesh.quad(FACE, four, {uv, data: [square ? W : -W, H, floor(own), floor(fround(own % 1 * 97))], wake, ink: [...ink.slice(0, 3).map(v => round(min(255, v))), made], up: light});
  };
  // A block with any eight corners: four below and the four above them.
  const hexa = (low, high, ink, top = ink, under = false) => {
    const from = middle([...low, ...high]);
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; face([low[k], low[m], high[m], high[k]], ink, from); }
    face(high, top, from);
    if (under) face(low, ink, from);
  };
  const box = (spot, [u, U], [v, V], [h, H], ink, top = ink, under = h > 3) => { const at = z => [[u, v, z], [U, v, z], [U, V, z], [u, V, z]].map(spot); hexa(at(h), at(H), ink, top, under); };
  // A sheet from corner to corner, `thick` upwards.
  const sheet = (spot, four, thick, ink, top = ink) => hexa(four.map(spot), four.map(([u, v, h]) => spot([u, v, h + thick])), ink, top, true);
  // As if from a lathe: `rings` are [how far out, how high] from the bottom up, and `ink` a colour or (ring, side) => one, or null where it's open.
  const lathe = (spot, rings, sides, ink, turn = .5) => {
    const at = ([r, h], k) => { const a = (k + turn) / sides * 2 * PI; return spot([cos(a) * r, sin(a) * r, h]); };
    for (let n = 1; n < rings.length; n++) for (let k = 0; k < sides; k++) {
      const [p, q] = [rings[n - 1], rings[n]];
      const of = typeof ink === 'function' ? ink(n - 1, k) : ink;
      if (of) face([at(p, k), at(p, k + 1), at(q, k + 1), at(q, k)], of, spot([0, 0, p[1] === q[1] ? p[1] - 1 : (p[1] + q[1]) / 2]));
    }
  };
  // Skin over ribs one behind another, each a list of as many places [u, v, h], from the bottom on one side over the top to the bottom on the other. `ink` is (rib, strip) => a colour, and the ends are closed in `ends`.
  const loft = (spot, ribs, ink, ends) => {
    const all = ribs.map(rib => rib.map(spot)), mids = ribs.map(rib => spot(middle(rib)));
    for (let n = 1; n < all.length; n++) for (let k = 1; k < all[n].length; k++) {
      const [a, b, c, d] = [all[n - 1][k - 1], all[n][k - 1], all[n][k], all[n - 1][k]], of = ink(n - 1, k - 1);
      if (of) face(k * 2 > all[n].length + 1 ? [d, c, b, a] : [a, b, c, d], of, middle([mids[n - 1], mids[n]]));
    }
    if (ends) for (const [n, m] of [[0, 1], [all.length - 1, all.length - 2]]) { const rib = all[n], L = rib.length; for (let k = 0; k < floor(L / 2); k++) if (L - 2 - k > k) face([rib[k], rib[L - 1 - k], rib[L - 2 - k], rib[k + 1]], ends, mids[m]); }
  };
  // A bar from p to q, `w` thick.
  const bar = (spot, a, b, w, ink) => {
    const [p, q] = [spot(a), spot(b)], d = sub(q, p), s = unit(abs(d[0]) + abs(d[1]) < 1e-4 ? [1, 0, 0] : cross(d, [0, 0, 1])), t = unit(cross(s, d)), four = o => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => o.map((v, k) => v + (s[k] * m + t[k] * n) * w / 32 / fine)), [e, f] = [four(p), four(q)], from = middle([p, q]);
    for (let k = 0; k < 4; k++) face([e[k], f[k], f[(k + 1) % 4], e[(k + 1) % 4]], ink, from);
  };
  // A ring that lies flat, from `r` to `R` out and from `lo` to `hi` up.
  const hoop = (spot, r, R, lo, hi, ink, sides) => {
    const at = (r, h, k) => { const a = k / sides * 2 * PI; return spot([cos(a) * r, sin(a) * r, h]); };
    for (let k = 0; k < sides; k++) {
      const of = typeof ink === 'function' ? ink(k) : ink, mid = middle([at(r, lo, k), at(R, hi, k), at(r, lo, k + 1), at(R, hi, k + 1)]);
      for (const [p, h, q, H] of [[R, lo, R, hi], [r, lo, r, hi], [r, hi, R, hi], [r, lo, R, lo]]) face([at(p, h, k), at(p, h, k + 1), at(q, H, k + 1), at(q, H, k)], of, mid);
    }
  };
  // Something long with four sides that gets thinner from p to q, such as a leg.
  const limb = (spot, p, q, w, W, ink) => { const four = ([u, v, h], w) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => spot([u + m * w, v + n * w, h])); hexa(four(q, W), four(p, w), ink, ink, true); };
  return {face, hexa, box, sheet, lathe, loft, bar, hoop, limb};
}
// `s`, moved by u, v and h, or turned there: `yaw` round what's upright, and `tip` over its own v.
export const by = (s, a, b, c = 0) => ([u, v, h]) => s([u + a, v + b, h + c]);
export const turned = (s, a, b, c, yaw, tip = 0) => { const [p, q, m, n] = [cos(yaw), sin(yaw), cos(tip), sin(tip)]; return ([u, v, h]) => { const w = u * m - h * n; return s([a + w * p - v * q, b + w * q + v * p, c + u * n + h * m]); }; };
