// The light that ripples over everything under water: a web of soft lines that never stands still, drawn as pictures that fit against themselves.
import {BAYER, patches, pen, rng, sheetOf, tiled} from '../../ground.js';

export const WEB = [1024, 512], FRAMES = 48, PACE = 16;  // how large such a picture is, how many there are before the first comes again, and how many go by in a second
const CELLS = 7, [W, H] = WEB.map(v => v / 2), r = rng('ripples'), knots = Array.from({length: CELLS * CELLS}, () => [.28 + r() * .44, .28 + r() * .44, r() * 6.3, r() * 6.3, .12 + r() * .12]), kept = [];
const wave = (many, by) => Float32Array.from({length: many}, (_, n) => Math.sin(n / many * 6.2832 * by));
const [PX2, QX2, PX5, QX5] = [wave(W, 2), wave(H, 2), wave(W, 5), wave(H, 5)];
// One of the pictures. It's as if the bottom were seen from the side, so it's half as high as it's wide. The light is broad and soft and only falls in a few
// patches, with quiet floor between them.
export function web(n) {
  const at = (Math.floor(n) % FRAMES + FRAMES) % FRAMES;
  if (kept[at]) return kept[at];
  const small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer), turn = at / FRAMES * 6.2832, near = new Float64Array(9 * CELLS * CELLS * 2), rough = patches();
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
    const line = Math.max(0, 1 - (Math.sqrt(two) - Math.sqrt(one)) / .2), step = Math.floor(line * line * (3 - 2 * line) * Math.min(1, much) * (.55 + rough[tiled(i * 3, j * 5)] * .9) * 3 + BAYER[(j & 3) * 4 + (i & 3)] * .9);  // rough, and in few steps
    if (step > 0) d[k] = Math.min(3, step) * 32 << 24 | 0xd8f0a0;
  }
  c.putImageData(image, 0, 0);
  kept[at] = c.createPattern(small, 'repeat');
  return kept[at];
}
// How much of what lies over the whole map is seen at each spot, as a picture to draw over that with 'destination-in': all of it, and less and less towards
// where the land ends, or it would stop at a straight line there. A city goes into the dark all round.
const EDGE = 260, FINE = 16, ends = new Map();
export function ending({site, bounds: [l, t, r, b], fade}) {
  const id = [r - l, b - t, !!site].join();
  if (ends.has(id)) return ends.get(id);
  if (ends.size > 4) ends.clear();
  const w = Math.ceil((r - l) / FINE), h = Math.ceil((b - t) / FINE), img = sheetOf(w, h), c = pen(img), image = c.createImageData(w, h), soft = v => { const f = Math.max(0, Math.min(1, v * FINE / EDGE)); return f * f * (3 - 2 * f); };
  for (let y = 0, n = 3; y < h; y++) for (let x = 0; x < w; x++, n += 4) image.data[n] = 255 * soft(Math.min(x, w - 1 - x)) * soft(Math.min(y, h - 1 - y));  // or as scene.js has it for a city
  if (!site) for (let y = 0, n = 3; y < h; y++) for (let x = 0; x < w; x++, n += 4) image.data[n] = 255 * fade.at(Math.min(1, Math.hypot(l + (x + .5) * FINE - fade.x, 2 * (t + (y + .5) * FINE - fade.y)) / fade.r));
  c.putImageData(image, 0, 0), ends.set(id, img);
  return img;
}
// Takes away what's out there from the canvas of `c`, on which a dot of the scene is `k` wide and the scene's `x`, `y` is at the left and the top.
export function end(c, scene, x = 0, y = 0, k = 1) {
  const img = ending(scene), [l, t, r, b] = scene.bounds;
  c.save(), c.globalAlpha = 1, c.globalCompositeOperation = 'destination-in', c.imageSmoothingEnabled = true, c.drawImage(img, (l - x) * k, (t - y) * k, (r - l) * k, (b - t) * k), c.restore();
}
// A canvas to put something together on, `w` by `h` and empty.
const spare = new Map();
export function empty(id, w, h) {
  let img = spare.get(id);
  if (!img || img.width < w || img.height < h) spare.set(id, img = sheetOf(Math.max(w, img?.width ?? 0), Math.max(h, img?.height ?? 0)));
  const c = pen(img);
  c.setTransform(1, 0, 0, 1, 0, 0), c.globalAlpha = 1, c.globalCompositeOperation = 'source-over', c.imageSmoothingEnabled = false, c.clearRect(0, 0, img.width, img.height);
  return {img, c};
}
// The web over the floor of a scene that shows, as a mover that paints itself in one go: `much` is how strong it is, from 0 to 1. Where nothing is drawn
// there's no light, and at night there's less of it.
export const rippling = (clock, much) => ({
  x: 0, y: 0, z: 0, order: -2e6, moves: true, fade: 1,
  draw(c, scene, hour) {
    if (much < .01) return;
    const [red, green] = hour?.light ?? [1, 1], {part: [l, t, r, b], left, top} = scene, x = Math.floor((l - left) / 2), y = Math.floor((t - top) / 2), w = Math.ceil((r - l) / 2) + 1, h = Math.ceil((b - t) / 2) + 1, {img, c: k} = empty('web', w, h);
    k.translate(-x, -y), k.fillStyle = web(clock * PACE), k.fillRect(x, y, w, h), k.setTransform(1, 0, 0, 1, 0, 0), end(k, scene, 2 * x + left, 2 * y + top, .5);
    c.save(), c.globalCompositeOperation = 'source-atop', c.globalAlpha = much * (.25 + .75 * (red + green) / 2), c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0, w, h, 2 * x + left, 2 * y + top, 2 * w, 2 * h), c.restore();
  },
});
