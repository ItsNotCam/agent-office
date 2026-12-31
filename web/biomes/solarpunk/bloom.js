// The weather that only this land has: the seed bloom. The domes open at the top and let their seeds out on the wind. They glow at night, and where they come down
// the dead land turns green and flowers. When it's over the green withers again, the furthest first.
import {BAYER, rgb, rng, sheetOf} from '../../ground.js';
import {WALL, lamps, tinted} from './domes.js';

export const BLOOM = 'meteorstorm';  // what it goes by in weather.js, as this land has no such storm
const cap = v => Math.max(0, Math.min(1, v)), TURN = 2 * Math.PI, REACH = 10;  // tiles that the green gets out from a dome

// How many seeds are in the air and how far the green has come, both from 0 to 1. Whoever draws asks, so it goes on in every view.
const state = {flying: 0, grown: 0};
let last = 0, on = false;
export const told = now => { on = now.asked === BLOOM; };
export function bloom() {
  const at = performance.now() / 1000, dt = Math.min(1, Math.max(0, at - last));
  last = at;
  state.flying = cap(state.flying + (on ? dt / 4 : -dt / 6)), state.grown = cap(state.grown + (on ? dt / 45 : -dt / 30));
  return state;
}

// ---------- the green ----------

const WIDE = 64, HIGH = 46, FOOT = 30, KINDS = 6, STEPS = 4;  // a patch: its picture, where its middle is in that, how many kinds there are and in how many steps each grows
const GREENS = ['#33613a', '#3f743f', '#4e8645', '#6b9c50'].map(h => rgb(parseInt(h.slice(1), 16))), PETALS = ['#e58ab4', '#f3c25c', '#f1ece0', '#d9689c'].map(h => rgb(parseInt(h.slice(1), 16))), WOOD = [92, 66, 50];
let sheets = null;
// All patches on one sheet, a row for each kind and a column for each step. Those of the city are darker, as all of its ground is.
function patches(dim = 0) {
  sheets ??= new Map();
  if (sheets.has(dim)) return sheets.get(dim);
  const img = sheetOf(WIDE * STEPS, HIGH * KINDS), c = img.getContext('2d'), image = c.createImageData(img.width, img.height), stage = [21, 17, 29];
  const put = (x, y, ink) => { x = Math.round(x), y = Math.round(y); if (x >= 0 && y >= 0 && x < img.width && y < img.height) image.data.set([...ink.map((v, n) => v * (1 - dim) + stage[n] * dim), 255], (y * img.width + x) * 4); };
  for (let kind = 0; kind < KINDS; kind++) for (let step = 0; step < STEPS; step++) {
    const r = rng(`bloom ${kind}`), size = (step + 1) / STEPS, mx = step * WIDE + WIDE / 2, my = kind * HIGH + FOOT, bumps = [r() * TURN, r() * TURN, r() * TURN];
    for (let j = -15; j < 15; j++) for (let i = -31; i < 31; i++) {
      const a = Math.atan2(j * 2, i), far = Math.hypot(i, j * 2) / 27 / size * (1 + .16 * Math.sin(a * 2 + bumps[0]) + .1 * Math.sin(a * 5 + bumps[1]) + .06 * Math.sin(a * 9 + bumps[2])), b = BAYER[(j & 3) * 4 + (i & 3)];
      if (far < 1.05 - b * .3) put(mx + i, my + j, GREENS[Math.max(0, Math.min(3, Math.floor((1 - far) * 2.2 + b * 1.2 + (i < 0 ? .3 : 0))))]);
    }
    // Flowers from the second step on, and a young tree on every other patch, last of all
    for (let n = 0; n < 16; n++) {
      const a = r() * TURN, far = Math.sqrt(r()) * 23, x = Math.cos(a) * far * size, y = Math.sin(a) * far * size / 2, ink = PETALS[(kind + (r() < .3 ? 1 : 0)) % 4];
      if (step > 0 && n < step * 6) put(mx + x, my + y - 1, ink), put(mx + x + 1, my + y - 1, ink), put(mx + x, my + y, GREENS[0]);
    }
    if (kind % 2 === 0 && step > 1) {
      const tall = step === 2 ? 8 : 14, wide = step === 2 ? 3 : 6, ink = kind === 2 ? [[176, 78, 124], [214, 112, 158], [238, 160, 194]] : [GREENS[1], GREENS[2], GREENS[3]];
      for (let z = 0; z < tall; z++) put(mx, my - z, WOOD), put(mx + 1, my - z, WOOD);
      for (let y = -wide; y <= wide; y++) for (let x = -wide; x <= wide; x++) if (Math.hypot(x, y * 1.1) < wide + .3) put(mx + x, my - tall + y, ink[Math.max(0, Math.min(2, Math.floor(1.4 - (x + y) / wide * .9 + (BAYER[(y & 3) * 4 + (x & 3)] - .5))))]);
    }
  }
  c.putImageData(image, 0, 0);
  const out = tinted(img);
  sheets.set(dim, out);
  return out;
}
// Where seeds may come down round a dome, as [{x, y, z, kind, from}]: `from` is how far on the bloom has to be. `free(x, y)` is null where nothing grows, and else how high the land is.
// Behind a dome they keep further off, as its wall is painted into the ground there.
export function spots(dome, free) {
  const r = rng(`seeds ${Math.round(dome.R * 10)}`), out = [];
  for (let n = 0; n < dome.R * 7; n++) {
    const a = r() * TURN, far = r() ** 1.35, d = dome.R + 1.6 + Math.max(0, -Math.cos(a - Math.PI / 4)) * 1.9 + far * REACH, x = dome.x + Math.cos(a) * d, y = dome.y + Math.sin(a) * d, kind = Math.floor(r() * KINDS), from = .02 + far * .6 + r() * .12, z = free(x, y);
    if (z !== null) out.push({x, y, z, kind, from});
  }
  return out.sort((p, q) => p.x + p.y - q.x - q.y);
}
// All green round a dome, as one thing that lies on the ground.
export const green = (list, dim) => ({draw(c, scene, hour) {
  const {grown} = bloom(), [l, t, r, b] = scene.part;
  if (!grown) return;
  const sheet = patches(dim)(hour);
  for (const {x, y, z, kind, from} of list) {
    const step = Math.min(STEPS, Math.ceil((grown - from) / .06)), u = Math.round(scene.left + (x - y) * 16) - WIDE / 2, v = Math.round(scene.top + (x + y) * 8 - z) - FOOT;
    if (step > 0 && u < r && v < b && u + WIDE > l && v + HIGH > t) c.drawImage(sheet, (step - 1) * WIDE, kind * HIGH, WIDE, HIGH, u, v, WIDE, HIGH);
  }
}});

// ---------- the seeds ----------

const INKS = ['#fff4cc', '#ffe39a', '#f7b6d2', '#f4f1e6'];
// The seeds of a dome, as one thing above its glass. Each goes up from the gardens to the hub, out there, and down on one of the spots.
export function seeds(dome, list) {
  const r = rng(`flight ${Math.round(dome.R * 10)}`), up = dome.wall ?? WALL, all = list.length ? Array.from({length: Math.round(dome.R * 6)}, (_, n) => {
    const a = r() * TURN, far = Math.sqrt(r()) * dome.R * .7;
    return {luck: r(), pace: 1 / (15 + r() * 9), late: r(), sway: r() * TURN, wide: 5 + r() * 9, ink: INKS[Math.floor(r() * 4)], large: r() < .3, from: [(Math.cos(a) - Math.sin(a)) * far * 16, (Math.cos(a) + Math.sin(a)) * far * 8 - 12], to: list[Math.floor(r() * list.length)]};
  }) : [];
  return {draw(c, scene, hour) {
    const {flying} = bloom(), clock = scene.clock, [l, t, r, b] = scene.part, night = lamps(hour), had = c.globalAlpha;
    if (!flying) return;
    const u = scene.left + (dome.x - dome.y) * 16, v = scene.top + (dome.x + dome.y) * 8 - (dome.level ?? 0), top = -up - dome.high;
    if (u + (dome.R + REACH + 3) * 23 < l || u - (dome.R + REACH + 3) * 23 > r) return;
    for (const p of all) {
      if (p.luck > flying) continue;
      const f = (clock * p.pace + p.late) % 1, out = (f - .34) / .66;
      let x, y;
      if (out < 0) { const g = f / .34, s = g * g * (3 - 2 * g); x = p.from[0] * (1 - s), y = p.from[1] + (top - p.from[1]) * g; }
      else { const w = scene.left + (p.to.x - p.to.y) * 16 - u, h = scene.top + (p.to.x + p.to.y) * 8 - p.to.z - v; x = w * out ** .85, y = top + (h - top) * out ** 1.7 - Math.sin(Math.PI * Math.min(1, out * 1.6)) * 22; }
      x = Math.round(u + x + Math.sin(clock * .9 + p.sway) * p.wide * Math.min(1, f * 5, (1 - f) * 8)), y = Math.round(v + y + Math.sin(clock * 1.7 + p.sway) * 2);
      if (x < l - 4 || x > r + 4 || y < t - 6 || y > b + 4) continue;
      const seen = Math.min(1, f * 9, (1 - f) * 12);
      if (night) c.globalAlpha = had * seen * night * .24, c.fillStyle = '#ffd884', c.fillRect(x - 3, y - 2, 7, 5), c.fillRect(x - 2, y - 3, 5, 7);
      c.globalAlpha = had * seen, c.fillStyle = p.ink, c.fillRect(x, y, p.large ? 2 : 1, 2);
      if (p.large) c.fillRect(x - 1, y - 2, 1, 1), c.fillRect(x + 2, y - 2, 1, 1), c.fillRect(x, y - 3, 2, 1);  // with its tuft of down
    }
    c.globalAlpha = had;
  }};
}
