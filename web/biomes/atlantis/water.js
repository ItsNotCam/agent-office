// The light that ripples over everything under water: a web of soft lines that never stands still, drawn as pictures that fit against themselves.
import {BAYER, pen, rng, sheetOf} from '../../ground.js';

export const WEB = [1024, 512], FRAMES = 24, PACE = 8;  // how large such a picture is, how many there are before the first comes again, and how many go by in a second
const CELLS = 7, [W, H] = WEB.map(v => v / 2), r = rng('ripples'), knots = Array.from({length: CELLS * CELLS}, () => [.28 + r() * .44, .28 + r() * .44, r() * 6.3, r() * 6.3, .12 + r() * .12]), kept = [], twice = globalThis.DOMMatrix && new DOMMatrix().scale(2);
const wave = (many, by) => Float32Array.from({length: many}, (_, n) => Math.sin(n / many * 6.2832 * by));
const [PX2, QX2, PX5, QX5] = [wave(W, 2), wave(H, 2), wave(W, 5), wave(H, 5)];
// One of the pictures. It's as if the bottom were seen from the side, so it's half as high as it's wide. The light is broad and soft and only falls in a few
// patches, with quiet floor between them.
export function web(n) {
  const at = (Math.floor(n) % FRAMES + FRAMES) % FRAMES;
  if (kept[at]) return kept[at];
  const small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer), turn = at / FRAMES * 6.2832, near = new Float64Array(9 * CELLS * CELLS * 2);
  const spots = knots.map(([x, y, a, b, far]) => [x + Math.cos(turn + a) * far, y + Math.sin(turn + b) * far]);  // each goes round a place of its own
  for (let b = 0, k = 0; b < CELLS; b++) for (let a = 0; a < CELLS; a++) for (let v = b - 1; v <= b + 1; v++) for (let u = a - 1; u <= a + 1; u++) { const s = spots[(v + CELLS) % CELLS * CELLS + (u + CELLS) % CELLS]; near[k++] = u + s[0], near[k++] = v + s[1]; }
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) {
    const p = i / W * 6.2832, q = j / H * 6.2832, much = .15 + .5 * Math.sin(p + Math.sin(q) * 1.6 + 1) + .45 * Math.sin(2 * q - p + Math.cos(p) * 1.3) + .3 * Math.sin(3 * p + q + 2);
    if (much < .05) continue;
    const x = (i / W * CELLS + Math.sin(q * 2 + turn + PX2[i]) * .3 + QX5[j] * .1 + CELLS) % CELLS, y = (j / H * CELLS + Math.sin(p * 2 - turn + QX2[j]) * .3 + PX5[i] * .1 + CELLS) % CELLS;
    let one = 9, two = 9;  // the two nearest: a line is where they're as near
    for (let m = (Math.floor(y) * CELLS + Math.floor(x)) * 18, end = m + 18; m < end; m += 2) {
      const u = near[m] - x, v = near[m + 1] - y, far = u * u + v * v;
      if (far < one) two = one, one = far; else if (far < two) two = far;
    }
    const line = Math.max(0, 1 - (Math.sqrt(two) - Math.sqrt(one)) / .3), step = Math.floor(line * line * (3 - 2 * line) * Math.min(1, much) * 6 + BAYER[(j & 3) * 4 + (i & 3)] * .6);
    if (step > 0) d[k] = step * 17 << 24 | 0xd8f0a0;
  }
  c.putImageData(image, 0, 0);
  kept[at] = c.createPattern(small, 'repeat'), kept[at].setTransform(twice);
  return kept[at];
}
// The web over the floor of a scene that shows, as a mover that paints itself in one go: `much` is how strong it is, from 0 to 1. Where nothing is drawn
// there's no light, and at night there's less of it.
export const rippling = (clock, much) => ({
  x: 0, y: 0, z: 0, order: -2e6, moves: true, fade: 1,
  draw(c, {part: [l, t, r, b], left, top}, hour) {
    const [red, green] = hour?.light ?? [1, 1];
    c.save(), c.globalCompositeOperation = 'source-atop', c.globalAlpha = much * (.25 + .75 * (red + green) / 2);
    c.imageSmoothingEnabled = false, c.translate(left, top), c.fillStyle = web(clock * PACE), c.fillRect(l - left, t - top, r - l, b - t), c.restore();
  },
});
