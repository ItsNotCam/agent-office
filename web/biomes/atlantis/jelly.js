// Jellyfish as pixel art: a bell that one can see through, with ribs, a fringe and a glowing heart, that beats and rises with each beat, and under it frilled
// arms and long threads that trail behind. Each picture is worked out dot by dot, the first time it's wanted.
import {BAYER, pen, rng, sheetOf} from '../../ground.js';

const rgb = h => [h >> 16, h >> 8 & 255, h & 255], TAU = 2 * Math.PI, FRAMES = 24, BEAT = 3.1;  // pictures and seconds to a beat
const HUES = [
  [0x2d2a78, 0x5a4fc0, 0x8f7cf0, 0xc3b2ff, 0xeee4ff, 0xffffff],  // violet
  [0x0f4f6a, 0x1f86a0, 0x47bfcc, 0x8ff0ea, 0xd8fff6, 0xffffff],  // pale blue
  [0x6a2464, 0xb04a96, 0xe67fbe, 0xffb4d8, 0xffe4f0, 0xffffff],  // rose
].map(inks => inks.map(rgb));
// How far the bell has drawn itself in at a point of its beat, from 0 to 1: quickly in, and slowly out again.
const ease = t => t * t * (3 - 2 * t), drawn = p => p < .32 ? ease(p / .32) : 1 - ease((p - .32) / .68);

// One picture of a bell of `R` dots to either side of its middle, that leans by `lean`, a quarter turn being 1.57.
function draw(R, hue, lean, seed, frame) {
  const p = frame / FRAMES, k = drawn(p), w = R * (1 - .2 * k), h = R * (.78 + .2 * k), long = R * 3.1, W = Math.ceil(R * 4.6), H = Math.ceil(R * 5.6), x0 = W / 2, y0 = R * 1.75, [C, S] = [Math.cos(lean), Math.sin(lean)];
  const light = new Float32Array(W * H), much = new Float32Array(W * H), r = rng(`jelly ${seed}`);
  const put = (x, y, l, a) => {  // a dot at a spot of the leaning animal: how light it is, and how little one sees through it
    const i = Math.floor(x0 + x * C - y * S), j = Math.floor(y0 + x * S + y * C), n = j * W + i;
    if (i >= 0 && j >= 0 && i < W && j < H && a > much[n]) light[n] = l, much[n] = a;
  };
  const wave = (d, at, n) => Math.sin(d / R * 2.3 - p * TAU + n) * at * Math.min(1, d / R) * R;  // it runs down from the bell, once with each beat
  // The threads, from all round the rim.
  const many = Math.max(5, Math.round(R * .75));
  for (let n = 0; n < many; n++) {
    const a = (n + .5) / many * 2 - 1, from = w * Math.sin(a * 1.45), end = long * (.6 + .4 * r()), turn = r() * 1.6, top = .2 * w * Math.sqrt(Math.max(0, 1 - (from / w) ** 2));
    for (let d = 0; d < end; d += .5) put(from * (1 - .16 * Math.min(1.5, d / R)) + wave(d, .13 + .05 * Math.abs(a), turn), top + d, .5 - .3 * d / end, .62 * (1 - d / end) ** .8);
  }
  // Four frilled arms, from its middle.
  for (let n = 0; n < 4; n++) {
    const end = R * (1.7 + .5 * r()), turn = r() * 2 + n;
    for (let d = 0; d < end; d += .5) {
      const mid = (n - 1.5) * .17 * w * (1 + .35 * d / end) + wave(d, .16, turn), half = Math.max(.5, R * .15 * (1 - d / end) * (.75 + .25 * Math.sin(d / R * 13 + n * 2)));
      for (let x = -half; x <= half; x += .5) put(mid + x, d + R * .06, .34 + .4 * Math.abs(x) / half, .85 * (1 - .55 * d / end));
    }
  }
  // The bell. One looks at it a little from above, so its rim curves towards the viewer.
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = i + .5 - x0, v = j + .5 - y0, x = (u * C + v * S) / w, y = (v * C - u * S) / h;
    if (Math.abs(x) >= 1) continue;
    const across = Math.sqrt(1 - x * x), a = Math.asin(x), rim = (.23 + .05 * Math.abs(Math.sin(a * 6))) * across, far = Math.hypot(x, Math.min(0, y)), n = j * W + i;
    if (far >= 1 || y > rim) continue;
    const e = y < 0 ? far : Math.abs(x), edge = e ** 4, round = Math.asin(Math.max(-1, Math.min(1, x / Math.sqrt(Math.max(.05, 1 - Math.min(0, y) ** 2))))), fringe = y > rim - 1.6 / h ? 1 : 0;
    const rib = R > 8 && y > -.86 ? Math.max(0, Math.cos(round * 10) - .72) * 1.1 * (1 + Math.min(0, y) * .6) : 0;
    let heart = 0;  // four rings in the middle of it, the brighter two in front
    for (const [cx, cy, s, l] of [[-.3, -.36, .2, .8], [.3, -.36, .2, .8], [-.13, -.56, .15, .5], [.13, -.56, .15, .5]]) { const o = Math.hypot((x - cx), (y - cy) * 1.5) / s; heart = Math.max(heart, l * Math.max(0, 1 - Math.abs(o - .75) * 2.6)); }
    const shine = Math.max(0, 1 - Math.hypot(x + .42, (y + .66) * 1.3) / .2);
    light[n] = Math.min(1, .2 + .14 * -Math.min(0, y) + .55 * edge + rib * .5 + heart * .5 + shine * .9 + fringe * .5), much[n] = Math.min(1, Math.max(much[n] * .55, .34 + .5 * edge + rib * .4 + heart * .4 + shine + fringe * .6));
  }
  const img = sheetOf(W, H), c = pen(img), image = c.createImageData(W, H), inks = HUES[hue];
  for (let j = 0, n = 0; j < H; j++) for (let i = 0; i < W; i++, n++) {
    const b = BAYER[(j & 3) * 4 + (i & 3)], a = much[n];
    if (a > 0) { image.data.set(inks[Math.min(5, Math.floor(light[n] * 5 + b * .75))], n * 4), image.data[n * 4 + 3] = Math.round(Math.ceil(a * 6) / 6 * 235); continue; }
    const step = Math.floor(Math.max(0, 1 - Math.hypot(i - x0, (j - y0 + h * .3) * 1.05) / (R * 1.7)) ** 1.4 * 5 + b);  // the water round it glows too
    if (step > 0) image.data.set(inks[2], n * 4), image.data[n * 4 + 3] = step * 13;
  }
  c.putImageData(image, 0, 0);
  return {img, W, H, x0, y0};
}

// The animals of a swarm. Where one is comes again every SIDE dots.
export const SIDE = 860;
const r = rng('jellies'), SIZES = [15, 8, 11, 7, 20, 9, 7, 12, 8, 10];
const all = SIZES.map((R, n) => ({R, n, hue: [0, 1, 0, 2, 1, 0, 1, 2, 1, 0][n], lean: (r() - .5) * .7, x: ((n * .618) % 1) * SIDE, y: (n + r() * .5) / SIZES.length * SIDE, phase: r() * 40, pace: .85 + r() * .3, kept: []}));
// Calls `each` with every one: its picture now, and where the middle of its bell is. It leaps ahead with each beat, and glides on until the next.
export function jellies(clock, each) {
  for (const o of all) {
    const beats = clock * o.pace / BEAT + o.phase, p = beats - Math.floor(beats), gone = (Math.floor(beats) + (p < .4 ? .62 * ease(p / .4) : .62 + .38 * (p - .4) / .6)) * o.R * 1.5, frame = Math.floor(p * FRAMES);
    each(o.kept[frame] ??= draw(o.R, o.hue, o.lean, o.n, frame), o.x + gone * Math.sin(o.lean) + Math.sin(clock * .21 + o.phase) * 9, o.y - gone * Math.cos(o.lean));
  }
}
