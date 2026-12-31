// The glass tunnels of the city under the sea: iron ribs with panes between them, light within, and people walking there. The map, the city close by and
// the railway all have them, each drawn dot by dot as a straight pipe that lies level.
import {BAYER, pen, sheetOf} from '../../ground.js';

const grain = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
export const hex = h => [h >> 16, h >> 8 & 255, h & 255];

// A pipe from one spot to another, both [x, y, z] in tiles and pixels up, `r` tiles thick from its middle: {img, ax, ay}, with ax, ay where the first end is.
// `paint(s, t, i, j)` says what's at a dot, from -1 at the lower edge to 1 at the upper one and `t` tiles along it: [r, g, b] with how solid it is, or null.
export function pipe([x0, y0, z0], [x1, y1, z1], r, paint) {
  const far = Math.hypot(x1 - x0, y1 - y0) || 1e-6, [u, v] = [(x1 - x0) / far, (y1 - y0) / far], [bx, by] = [(x1 - x0 - y1 + y0) * 16, (x1 - x0 + y1 - y0) * 8 - z1 + z0], long = Math.hypot(bx, by) || 1e-6;
  let [nx, ny] = [by / long, -bx / long];
  if (ny > 0 || !ny && nx > 0) nx = -nx, ny = -ny;  // towards the top of the page
  const half = Math.hypot(nx * (-v - u) * 16 + ny * (u - v) * 8, ny * 16) * r;
  const l = Math.floor(Math.min(0, bx) - half) - 1, t = Math.floor(Math.min(0, by) - half) - 1, w = Math.ceil(Math.abs(bx) + 2 * half) + 3, h = Math.ceil(Math.abs(by) + 2 * half) + 3, img = sheetOf(w, h), c = pen(img), image = c.createImageData(w, h), d = image.data;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) {
    const px = i + .5 + l, py = j + .5 + t, along = (px * bx + py * by) / long / long, s = (px * nx + py * ny) / half;
    if (along < 0 || along > 1 || s < -1 || s > 1) continue;
    const ink = paint(s, along * far, i + l, j + t);
    if (ink) d[k] = ink[0], d[k + 1] = ink[1], d[k + 2] = ink[2], d[k + 3] = ink[3] ?? 255;
  }
  c.putImageData(image, 0, 0);
  return {img, ax: -l, ay: -t};
}

const IRON = [0x0a1a20, 0x16313a, 0x2b5058, 0x4f8285].map(hex), GOLD = [0x6b4a24, 0xb5792c, 0xf0b04a, 0xffd884].map(hex), DULL = [0x15282c, 0x1b3438, 0x24454a, 0x2f5a5e].map(hex);
// What people walk through is pale and cold, unlike anything else, so the ways between the buildings are seen at once. Brass is for the railway.
export const ICE = [0x1c3340, 0x4a7f95, 0x76adc0, 0xa3d2de, 0xd8f4f6].map(hex);
// A tunnel to walk through, solid, for what's painted once. `lively` is one with its lights on.
export const tunnel = lively => (s, t, i, j) => {
  const ink = lively ? ICE : DULL;
  if (Math.abs(s) > .84) return ICE[0];
  return s > .3 ? ink[lively ? 4 : 3] : s > -.35 ? ink[lively ? 3 : 2] : ink[1];
};
// Only the glass and its ribs, to lay over what goes through it.
export const over = (every = 1, rib = .14, metal = GOLD) => (s, t) => {
  const bend = Math.sqrt(1 - s * s) * .1, k = (t + bend + 40 * every) % every;
  if (s < -.62) return null;
  if (Math.abs(s) > .88) return [...metal[0], 255];
  if (k < rib) return [...metal[s > .2 ? 2 : 1], 255];
  if (s > .5 && s < .66) return [214, 246, 250, 170];
  return [120, 190, 205, s > .66 ? 70 : 34];
};
// A round dome of glass where tunnels meet, `r` tiles across from its middle: {img, ax, ay}. Garden is what grows in it.
export function dome(r, lively, seed = 0) {
  const a = Math.round(r * 22.6), h = Math.round(a * .92), w = 2 * a + 3, high = h + Math.round(a / 2) + 3, img = sheetOf(w, high), c = pen(img), image = c.createImageData(w, high), d = image.data, mid = a + 1, foot = h + 1;
  for (let j = 0, k = 0; j < high; j++) for (let i = 0; i < w; i++, k += 4) {
    const x = (i - mid) / a, y = (foot - j) / h, low = (j - foot) / (a / 2), b = grain(i, j), up = j < foot, q = up ? x * x + y * y : x * x + low * low;
    if (q > 1) continue;
    let ink;
    const edge = up ? q > .9 : q > .8, turn = Math.acos(Math.max(-1, Math.min(1, x / Math.sqrt(Math.max(.02, 1 - (up ? y * y : 0))))));  // which way round it a spot is
    if (edge) ink = ICE[0];
    else if (up && (turn / Math.PI * 6 + 6.5) % 1 < .16 || Math.abs((up ? y : -low * .4) - .42) < .035) ink = IRON[x < -.1 ? 3 : 2];
    else if ((up ? y : -low) < .3 && lively) ink = (Math.sin(i * 1.9 + seed) + Math.sin(j * 2.3 + i * .7)) > .3 ? hex([0x24704a, 0x4a9a56, 0x8cc86a][Math.floor(b * 3)]) : ICE[up ? 1 : 2];  // plants in the light
    else ink = lively ? ICE[Math.max(1, Math.min(4, Math.floor(2 - x * 1.5 + y * .8 + b * .6)))] : DULL[Math.max(0, Math.min(3, Math.floor(1.4 - x + b)))];
    d[k] = ink[0], d[k + 1] = ink[1], d[k + 2] = ink[2], d[k + 3] = 255;
  }
  c.putImageData(image, 0, 0);
  return {img, ax: mid, ay: foot};
}
