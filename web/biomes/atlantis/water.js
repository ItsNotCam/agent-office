// The light that ripples over everything under water: a web of soft lines that never stands still, drawn as pictures that fit against themselves.
import {BAYER, pen, rng, sheetOf} from '../../ground.js';

export const WEB = [512, 256], FRAMES = 24, PACE = 10;  // how large such a picture is, how many there are before the first comes again, and how many go by in a second
const CELLS = 9, [W, H] = WEB.map(v => v / 2), r = rng('ripples'), knots = Array.from({length: CELLS * CELLS}, () => [.28 + r() * .44, .28 + r() * .44, r() * 6.3, r() * 6.3, .13 + r() * .13]), kept = [];
const wave = (many, by, fn = Math.sin) => Float32Array.from({length: many}, (_, n) => fn(n / many * 6.2832 * by));
const [PX2, QX2, PX5, QX5] = [wave(W, 2), wave(H, 2), wave(W, 5), wave(H, 5)];
// One of the pictures. It's as if the bottom were seen from the side, so it's half as high as it's wide.
export function web(n) {
  const at = (Math.floor(n) % FRAMES + FRAMES) % FRAMES;
  if (kept[at]) return kept[at];
  const small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer), turn = at / FRAMES * 6.2832, near = new Float64Array(9 * CELLS * CELLS * 2);
  const spots = knots.map(([x, y, a, b, far]) => [x + Math.cos(turn + a) * far, y + Math.sin(turn + b) * far]);  // each goes round a place of its own
  for (let b = 0, k = 0; b < CELLS; b++) for (let a = 0; a < CELLS; a++) for (let v = b - 1; v <= b + 1; v++) for (let u = a - 1; u <= a + 1; u++) { const s = spots[(v + CELLS) % CELLS * CELLS + (u + CELLS) % CELLS]; near[k++] = u + s[0], near[k++] = v + s[1]; }
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) {
    const p = i / W * 6.2832, q = j / H * 6.2832, calm = .5 + .3 * Math.sin(p + Math.sin(q + turn) * 1.3) + .3 * Math.sin(2 * q - p + Math.cos(p - turn) * 1.1) + .2 * Math.sin(3 * p + q * 2 + turn);  // the light comes in patches: here and there it's hardly there at all
    if (calm < .05) continue;
    const x = (i / W * CELLS + Math.sin(q * 2 + turn + PX2[i]) * .3 + QX5[j] * .1 + CELLS) % CELLS, y = (j / H * CELLS + Math.sin(p * 2 - turn + QX2[j]) * .3 + PX5[i] * .1 + CELLS) % CELLS;
    let one = 9, two = 9, three = 9;  // the three nearest: a line is where two are as near, and it's brightest where three are
    for (let m = (Math.floor(y) * CELLS + Math.floor(x)) * 18, end = m + 18; m < end; m += 2) {
      const u = near[m] - x, v = near[m + 1] - y, far = u * u + v * v;
      if (far < one) three = two, two = one, one = far; else if (far < two) three = two, two = far; else if (far < three) three = far;
    }
    one = Math.sqrt(one), two = Math.sqrt(two), three = Math.sqrt(three);
    const line = Math.max(0, 1 - (two - one) / (.12 + .22 * calm)), knot = Math.max(0, 1 - (three - one) / .36), step = Math.floor((line * line * (.2 + calm) + knot * knot * calm * 1.3) * 3.6 + BAYER[(j & 3) * 4 + (i & 3)] * .95);
    if (step > 0) d[k] = [0, 30, 62, 100, 146, 196, 240][Math.min(6, step)] << 24 | 0xe2faa8;
  }
  c.putImageData(image, 0, 0);
  const large = sheetOf(...WEB), l = pen(large);
  l.imageSmoothingEnabled = false, l.drawImage(small, 0, 0, ...WEB);
  return kept[at] = l.createPattern(large, 'repeat');
}
// The web over all of a scene that shows, as a mover that paints itself in one go: `much` is how strong it is, from 0 to 1. It lies on the floor, or, with
// `high`, over all that stands there as well. Where nothing is drawn there's no light, and at night there's less of it.
export const rippling = (clock, much, high = false) => ({
  x: 0, y: 0, z: 0, order: high ? 1e6 : -2e6, moves: true, fade: 1,
  draw(c, {part: [l, t, r, b], left, top}, hour) {
    const [u, v] = high ? [left + 190, top + 70] : [left, top], [red, green] = hour?.light ?? [1, 1];
    c.save(), c.globalCompositeOperation = 'source-atop', c.globalAlpha = much * (.25 + .75 * (red + green) / 2);
    c.translate(u, v), c.fillStyle = web(clock * PACE + (high ? FRAMES / 2 : 0)), c.fillRect(l - u, t - v, r - l, b - t), c.restore();
  },
});
