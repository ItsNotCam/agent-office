// The glowing tide, a weather that there's only down here. The light from above goes out, and what drifts in the water shines blue wherever it's stirred: long
// waves of light roll over the sea floor, and trains, the submarine and all that swims draw a wake that glows for a while.
import {BAYER, patches, pen, rng, sheetOf, tiled} from '../../ground.js';
import {WHERE} from '../../atlas.js';
import {beams} from './life.js';
import {empty, end} from './water.js';

// How strong it is, from 0 to 1. air.js is told of the weather, so it says when it comes and goes, and it takes a few seconds for that.
export const tide = {much: 0};
let at = null;
export function turn(on, clock) {
  const gone = at === null || !clock ? 9 : Math.max(0, clock - at), step = gone / 3;
  at = clock, tide.much += Math.max(-step, Math.min(step, +on - tide.much));
}

// It's all in large dots that keep to a grid of their own, as many screen dots wide at any zoom, so it stays pixel art. This is how many dots of a scene go in one.
const large = zoom => Math.max(2, Math.min(6, Math.round(3.4 / (zoom || 1))));

// ---------- the waves ----------

const [W, H] = [512, 448], PACE = 54, TAIL = .44, TAU = 2 * Math.PI;  // the size of a picture that fits against itself, how fast it rolls in dots a second, and how much of the way to the next wave each goes on shining
const INKS = [0, 0x46c05018, 0x78e06c20, 0xa4ff9230, 0xc8ffc458, 0xe8fff0a8, 0xfffffff0], kept = new Map(), SOFT = 1 / 6;
// How far behind the crest of a wave each large dot is, from 0 to 1, with `many` waves to a picture, and how brightly what's there shines.
function rolling(many) {
  const back = new Float32Array(W * H), much = new Float32Array(W * H), p = patches(), wave = (v, by, n) => Math.sin(TAU * v * by + n);
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
    const u = x / W, v = y / H, q = u - v, rough = p[tiled(x * 3, y * 4)] * .6 + p[tiled(x * 6 + 31, y * 7)] * .4;
    const at = many * (u + v) + .1 * wave(q, 1, wave(u, 1, 0) * .7) + .045 * wave(q, 3, 2 + v * TAU) + .014 * wave(q, 8, 1 + u * TAU) + .012 * (rough - .5) * many;
    back[k] = 1 - (at - Math.floor(at)), much[k] = p[tiled(x, y * 2)] * .6 + p[tiled(x * 2 + 77, y * 4 + 9)] * .4;
  }
  return {back, much};
}
// One of four pictures of them, that only differ in what glitters.
function waves(c, many, n) {
  const id = `${many} ${n}`;
  if (kept.has(id)) return kept.get(id);
  const {back, much} = kept.get(many) ?? kept.set(many, rolling(many)).get(many), img = sheetOf(W, H), k = pen(img), image = k.createImageData(W, H), d = new Uint32Array(image.data.buffer), r = rng(`glitter ${id}`);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const b = back[i], m = much[i], luck = r(), crest = (.5 + 2.6 * m) * many / 512;  // a ragged edge of a few dots, that breaks off here and there
    let step = 0;
    if (b < crest) step = m > .3 ? 5 : 4;
    else if (b < crest * 2.4) step = 4 - (BAYER[(y & 3) * 4 + (x & 3)] > .5);
    else if (b < TAIL) step = Math.floor((1 - b / TAIL) ** 1.7 * (.35 + 1.05 * m) * 3.6 + BAYER[(y & 3) * 4 + (x & 3)] * .95);
    if (b < TAIL * 1.3 ? luck < .012 * (1 - b / TAIL / 1.3) + .0015 : b > .985 && luck < .04) step = luck < .003 ? 6 : 5;  // sparks, and a few that fly ahead
    d[i] = INKS[step];
  }
  k.putImageData(image, 0, 0);
  kept.set(id, c.createPattern(img, 'repeat'));
  return kept.get(id);
}

// ---------- the wakes ----------

// A cloud of the same light, in large dots, half as high as it's wide: `R` of them to either side. Older ones have come apart.
function puff(R, old) {
  const id = `puff ${R} ${old}`;
  if (kept.has(id)) return kept.get(id);
  const img = sheetOf(2 * R, R), c = pen(img), r = rng(id);
  for (let y = 0; y < R; y++) for (let x = 0; x < 2 * R; x++) {
    const v = (1 - Math.hypot((x + .5 - R) / R, (y + .5 - R / 2) / R * 2)) * (1 - old * .2), step = Math.min(3, Math.floor(v * 3.4 + (BAYER[(y & 3) * 4 + (x & 3)] - .5) * .9 - old * .25)), spark = v > .1 && r() < .05;
    if (step > 0 || spark) c.fillStyle = spark ? '#d8fcff' : ['', 'rgba(24,84,200,.3)', 'rgba(36,124,240,.42)', 'rgba(90,190,255,.55)'][step], c.fillRect(x, y, 1, 1);
  }
  kept.set(id, img);
  return img;
}
// ---------- what it covers ----------

const feet = new Map(), flooded = new WeakMap(), pictures = new Map();
// The picture of something in a scene, and the spot in it that stands on the floor. The scene draws those of its own itself, as only it has them all.
function picture(scene, {img, ax, ay, name}) {
  if (img) return {img, ax, ay};
  if (!pictures.has(name)) {
    const [, , w, h, ax, ay] = WHERE[name], own = sheetOf(w, h), alone = Object.assign(Object.create(scene), {c: pen(own), part: [0, 0, w, h], left: ax, top: ay});
    alone.sprite(name, 0, 0), pictures.set(name, {img: own, ax, ay});
  }
  return pictures.get(name);
}
// The lower part of a picture of something that stands on the floor, up to `high` dots over where its walls meet it, as white: what's under the tide of it.
function foot(id, from, high) {
  if (feet.has(id)) return feet.get(id);
  const {width: w, height: h} = from, img = sheetOf(w, h), c = pen(img);
  c.drawImage(from, 0, 0);
  const image = c.getImageData(0, 0, w, h), d = image.data, low = Array.from({length: w}, (_, x) => { for (let y = h - 1; y >= 0; y--) if (d[(y * w + x) * 4 + 3] > 90) return y; return -1; }), base = Math.max(...low), mid = low.reduce(([sum, n], y, x) => y > base - 3 ? [sum + x, n + 1] : [sum, n], [0, 0]).reduce((a, b) => a / b);
  for (let x = 0; x < w; x++) {
    const wall = base - Math.abs(x - mid) / 2, edge = h > 2 * high && low[x] < wall - 14 ? wall : low[x];  // where a roof reaches out over the walls, it isn't its edge that counts
    for (let y = 0; y < h; y++) { const n = (y * w + x) * 4, seen = d[n + 3] > 90 && y > edge - high; d[n] = d[n + 1] = d[n + 2] = 255, d[n + 3] = seen ? 255 : 0; }
  }
  c.putImageData(image, 0, 0), feet.set(id, img);
  return img;
}
// All that stands in a scene and is under the tide where it shows, as one picture in large dots of `u`. What's further in front hides it, so they're put in one by one.
function under(scene, u, high) {
  const {left, top, bounds: [l, t, r, b], things} = scene, had = flooded.get(scene);
  if (had?.u === u && had.many === things.length) return had;
  const x0 = Math.floor((l - left) / u), y0 = Math.floor((t - top) / u), img = sheetOf(Math.ceil((r - l) / u) + 2, Math.ceil((b - t) / u) + 2), c = pen(img), clear = new Set(beams().map(o => o.img));
  c.imageSmoothingEnabled = false;
  for (const o of [...things].sort((p, q) => p.order - q.order)) {
    if (clear.has(o.img) || !o.img && !WHERE[o.name]) continue;
    const {img: from, ax, ay} = picture(scene, o), at = [((o.x - o.y) * 16 - ax) / u - x0, ((o.x + o.y) * 8 - (o.z ?? 0) - ay) / u - y0, from.width / u, from.height / u], up = high - (o.z ?? 0);
    c.globalCompositeOperation = 'destination-out', c.drawImage(from, ...at);
    if (up > 0) c.globalCompositeOperation = 'source-over', c.drawImage(foot(o.img ?? `${o.name} ${up}`, from, up), ...at);
  }
  const made = {u, many: things.length, img, x0, y0};
  flooded.set(scene, made);
  return made;
}

const LASTS = 3, OFTEN = .16;  // seconds that a wake shines, and from one spot of it to the next
// All of it for one scene, as a function of its clock that gives two movers, each of which paints itself in one go. The first lies on the floor, and the second over
// what stands there, up to `high` dots, so that the tide goes round the towers and they stand out of it. `stirs` says for one of the scene's figures how wide a wake
// it draws, or nothing.
export function glowing(high, stirs) {
  let wake = [], last = -9, now = null;
  const rows = clock => ({x: 0, y: 0, z: 0, moves: true, fade: 1, clock});
  // What shines there now, in large dots, for a part of the scene: `x0`, `y0` is its first dot from the middle of the scene.
  function shining(scene, clock) {
    const {part: [l, t, r, b], left, top, zoom} = scene, u = large(zoom), x0 = Math.floor((l - left) / u), y0 = Math.floor((t - top) / u), w = Math.ceil((r - l) / u) + 1, h = Math.ceil((b - t) / u) + 1, {img, c} = empty('tide', w, h);
    const gone = clock * PACE / u, i = Math.floor(gone * .75) % W - x0, j = Math.floor(gone * .65) % H - y0;
    c.translate(i, j), c.fillStyle = waves(c, u > 3 ? 2 : 1, Math.floor(clock * 3) % 4), c.fillRect(-i, -j, w, h), c.setTransform(1, 0, 0, 1, 0, 0);
    end(c, scene, x0 * u + left, y0 * u + top, 1 / u);
    return {img, u, x0, y0, w, h};
  }
  const drawn = (c, {u, x0, y0, w, h}, up, clock) => {
    for (const s of wake) if (s.up === up) {
      const old = (clock - s.at) / LASTS;
      if (old >= 1) continue;
      const R = Math.max(3, Math.round(s.wide * (.6 + Math.floor(old * 4) / 4) / u)), i = Math.round((s.x / u - R) / 2) * 2 - x0, j = Math.round((s.y / u - R / 2) / 2) * 2 - y0;  // on every other dot, so that one's pattern falls in with the next one's
      if (i < w && i + 2 * R > 0 && j < h && j + R > 0) c.drawImage(puff(R, Math.floor(old * 4)), i, j);
    }
  };
  const onto = (c, scene, img) => { const {u, x0, y0, w, h} = now; c.save(), c.imageSmoothingEnabled = false, c.globalCompositeOperation = 'source-atop', c.globalAlpha = Math.ceil(tide.much * 6) * SOFT, c.drawImage(img, 0, 0, w, h, x0 * u + scene.left, y0 * u + scene.top, w * u, h * u), c.restore(); };
  return clock => [{
    ...rows(clock), order: -1.9e6,
    draw(c, scene, hour) {
      now = null;
      if (tide.much < .01) return void (wake = []);
      if (clock < last || clock > last + 9) wake = [], last = -9;
      if (clock - last >= OFTEN) {
        last = clock, wake = wake.filter(s => clock - s.at < LASTS);
        for (const f of scene.moving) { const wide = stirs(f), z = f.z ?? 0; if (wide) wake.push({x: (f.x - f.y) * 16, y: (f.x + f.y) * 8 - z, wide, at: clock, up: z > high}); }
      }
      const [l, t, r, b] = scene.part, [red, green] = hour?.light ?? [1, 1];
      c.save(), c.globalCompositeOperation = 'source-atop', c.globalAlpha = tide.much * (.14 + .23 * (red + green)), c.fillStyle = '#030c26', c.fillRect(l, t, r - l, b - t), c.restore();  // the floor goes dark, and the towers stand out from it
      now = shining(scene, clock), onto(c, scene, now.img);
      const {img, c: k} = empty('low', now.w, now.h);
      drawn(k, now, false, clock), onto(c, scene, img);
    },
  }, {
    ...rows(clock), order: 9e3,
    draw(c, scene) {
      if (!now) return;
      const {u, x0, y0, w, h} = now, all = under(scene, u, high), {img, c: k} = empty('over', w, h);
      k.drawImage(all.img, all.x0 - x0, all.y0 - y0), k.globalCompositeOperation = 'source-in', k.drawImage(now.img, 0, 0), k.globalCompositeOperation = 'source-over';
      drawn(k, now, true, clock), onto(c, scene, img);
    },
  }];
}
