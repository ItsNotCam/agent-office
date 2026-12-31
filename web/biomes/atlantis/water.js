// The light that ripples over everything under water: a web of bright lines that never stands still, drawn as pictures that fit against themselves.
import {BAYER, pen, rng, sheetOf} from '../../ground.js';

export const WEB = [256, 128], FRAMES = 40, PACE = 8;  // how large such a picture is, how many there are before the first comes again, and how many go by in a second
const CELLS = 7, DOTS = [WEB[0] / 2, WEB[1] / 2], r = rng('ripples'), knots = Array.from({length: CELLS * CELLS}, () => [.28 + r() * .44, .28 + r() * .44, r() * 6.3, r() * 6.3, .14 + r() * .14]), kept = [];
// One of the pictures. It's as if the bottom were seen from the side, so it's half as high as it's wide.
export function web(n) {
  const at = (Math.floor(n) % FRAMES + FRAMES) % FRAMES;
  if (kept[at]) return kept[at];
  const [w, h] = DOTS, small = sheetOf(w, h), c = pen(small), image = c.createImageData(w, h), d = image.data, turn = at / FRAMES * 2 * Math.PI;
  const spots = knots.map(([x, y, a, b, far]) => [x + Math.cos(turn + a) * far, y + Math.sin(turn + b) * far]);  // each goes round a place of its own
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) {
    const p = i / w * 6.283, q = j / h * 6.283, x = i / w * CELLS + Math.sin(q * 2 + turn + Math.sin(p * 2)) * .3 + Math.sin(q * 5 - p * 2) * .1, y = j / h * CELLS + Math.sin(p * 2 - turn + Math.cos(q * 2)) * .3 + Math.sin(p * 5 + q * 2) * .1, a = Math.floor(x), b = Math.floor(y);
    let one = 9, two = 9, three = 9;  // the three nearest: a line is where two are as near, and it's brightest where three are
    for (let m = b - 1; m <= b + 1; m++) for (let n = a - 1; n <= a + 1; n++) {
      const s = spots[(m % CELLS + CELLS) % CELLS * CELLS + (n % CELLS + CELLS) % CELLS], far = Math.hypot(n + s[0] - x, m + s[1] - y);
      if (far < one) three = two, two = one, one = far; else if (far < two) three = two, two = far; else if (far < three) three = far;
    }
    const calm = .5 + .27 * Math.sin(p + Math.sin(q + turn) * 1.3) + .27 * Math.sin(2 * q - p + Math.cos(p - turn) * 1.1);  // here and there it's hardly there at all
    const line = Math.max(0, 1 - (two - one) / (.07 + .15 * calm)), knot = Math.max(0, 1 - (three - one) / .3), step = Math.floor((line * line * (.25 + calm) + knot * knot * (.3 + calm * 1.1)) * 2.7 + BAYER[(j & 3) * 4 + (i & 3)] * .9);
    if (step > 0) d[k] = 168, d[k + 1] = 250, d[k + 2] = 226, d[k + 3] = [0, 44, 96, 168, 235][Math.min(4, step)];
  }
  c.putImageData(image, 0, 0);
  const large = sheetOf(...WEB), l = pen(large);
  l.imageSmoothingEnabled = false, l.drawImage(small, 0, 0, ...WEB);
  return kept[at] = large;
}
// A part of it, an eighth as wide and as high, for where it has to end softly.
const PARTS = 8, cut = new Map();
function part(n, m) {
  const at = (Math.floor(n) % FRAMES + FRAMES) % FRAMES, id = at * 64 + m;
  if (cut.has(id)) return cut.get(id);
  const [w, h] = WEB.map(v => v / PARTS), img = sheetOf(w, h);
  pen(img).drawImage(web(at), -(m % PARTS) * w, -(m >> 3) * h), cut.set(id, img);
  return img;
}
// The web over a floor, for a scene's `moving`: as many of these pictures side by side as the part in view needs. `left, top` is where tile 0, 0 is in the
// drawing, and `much(x, y)` how strong it is at a spot in tiles, from 0 to 1.
export function rippling({part: [l, t, r, b], left, top, clock}, much, order = -2e6) {
  const n = clock * PACE, out = [], [w, h] = WEB, at = (p, q) => [((p - left) / 16 + (q - top) / 8) / 2, ((q - top) / 8 - (p - left) / 16) / 2];
  const put = (img, u, v, fade) => { if (fade > .02) { const [x, y] = at(u, v); out.push({img, ax: 0, ay: 0, x, y, z: 0, order, moves: true, fade}); } };
  [l, t, r, b] = [l - w, t - h, r + w, b + h];  // a bit more, as the view may move before the next drawing
  for (let v = Math.floor(t / h) * h; v < b; v += h) for (let u = Math.floor(l / w) * w; u < r; u += w) {
    const ends = [0, 1, 2, 3].map(k => much(...at(u + (k & 1) * w, v + (k >> 1) * h))), most = Math.max(...ends);
    if (most - Math.min(...ends) < .04) put(web(n), u, v, most);
    else for (let m = 0; m < PARTS * PARTS; m++) {
      const x = u + m % PARTS * w / PARTS, y = v + (m >> 3) * h / PARTS;
      if (x < r && y < b && x + w / PARTS > l && y + h / PARTS > t) put(part(n, m), x, y, much(...at(x + w / PARTS / 2, y + h / PARTS / 2)));
    }
  }
  return out;
}
// The same over all that shows, high and low, larger and very faint: `unit` is how large a dot is on the canvas.
export function dancing(c, [l, t, r, b], unit, clock, much) {
  const fill = c.createPattern(web(clock * PACE * .8), 'repeat'), u = 2 * unit;
  c.save(), c.globalAlpha = much, c.imageSmoothingEnabled = false, c.scale(u, u), c.fillStyle = fill, c.fillRect(l / u, t / u, (r - l) / u, (b - t) / u), c.restore();
}
