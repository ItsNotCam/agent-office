// The weather that only this land has: the seed storm. Every dome shoots its seeds out at the top, like fireworks. They burst high up into petals, and where they
// come down the dead land turns green, and flowers as tall as a house shoot up, which glow at night. When it's over all of that withers again, the furthest first.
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
  state.flying = cap(state.flying + (on ? dt / 2 : -dt / 3)), state.grown = cap(state.grown + (on ? dt / 18 : -dt / 14));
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
// Where something can grow on this land, for `spots`: out of the water, the domes and the way of the trains.
export const growing = ({field, pond, at, high, line, domes: all}) => (x, y) => field(pond, ...at(x, y)) > -.25 || all.some(d => Math.hypot(x - d.x, y - d.y) < d.R + 1.2) || line.some(([u, v]) => Math.abs(u - x) < 2.2 && Math.abs(v - y) < 2.2) ? null : high(x, y);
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

// ---------- the tall flowers ----------

const FW = 56, FH = 84, FLOOR = 78, SORTS = 4, SIZES = [.12, .3, .5, .72, .92, 1.1, 1.05, 1];  // a flower's picture, where it stands in that, how many sorts there are, and how it shoots up, a bit too far at first
const HEADS = [  // its petals from dark to light, its heart, how many petals, how wide it is, and how flat it lies
  {ink: ['#a83268', '#d4578d', '#f08db4', '#ffc4d8'], heart: ['#e0a02c', '#ffd766'], many: 8, wide: 21, flat: .62},
  {ink: ['#c46a12', '#e89420', '#ffc02e', '#ffe27a'], heart: ['#4a2a1c', '#7a4826'], many: 13, wide: 20, flat: .7},
  {ink: ['#1c8a94', '#38b6b4', '#7fe0d0', '#d6fff0'], heart: ['#f7b6d2', '#ffe3ee'], many: 6, wide: 22, flat: .58},
  {ink: ['#b9b4c8', '#dcd8e4', '#f6f2f2', '#ffffff'], heart: ['#e0a02c', '#ffe39a'], many: 0, wide: 17, flat: 1},  // a dandelion clock
].map(q => ({...q, ink: q.ink.map(h => rgb(parseInt(h.slice(1), 16))), heart: q.heart.map(h => rgb(parseInt(h.slice(1), 16)))}));
let tall = null;
// All of them on one sheet, a row for each sort and a column for each size, and their heads alone on another, for the night.
function flowers(dim) {
  tall ??= new Map();
  if (tall.has(dim)) return tall.get(dim);
  const stage = [21, 17, 29], sheet = () => { const img = sheetOf(FW * SIZES.length, FH * SORTS), c = img.getContext('2d'); return {img, c, image: c.createImageData(img.width, img.height)}; }, all = sheet(), heads = sheet();
  HEADS.forEach(({ink, heart, many, wide, flat}, sort) => SIZES.forEach((size, step) => {
    const mx = step * FW + FW / 2, my = sort * FH + FLOOR, high = 46 * size, r = rng(`stem ${sort}`), bow = (sort % 2 ? 1 : -1) * 5 * size, lit = v => ink[Math.max(0, Math.min(3, Math.floor(v)))];
    const put = (x, y, k, head) => {
      x = Math.round(x), y = Math.round(y);
      if (x < step * FW || x >= (step + 1) * FW || y < sort * FH || y >= (sort + 1) * FH) return;
      const at = (y * all.img.width + x) * 4;
      all.image.data.set([...k.map((v, n) => v * (1 - dim) + stage[n] * dim), 255], at), head && heads.image.data.set([...k, 255], at);
    };
    for (let z = 0; z <= high; z++) { const x = mx + Math.sin(z / high * Math.PI * .8) * bow; put(x, my - z, GREENS[2]), put(x + 1, my - z, GREENS[0]), size > .6 && put(x - 1, my - z, GREENS[3]); }
    for (const [z, way] of [[.22, -1], [.38, 1], [.58, -1]]) for (let k = 0; k < 13 * size; k++) for (let j = -2; j <= 2; j++) if (Math.abs(j) < 2.6 * Math.sin(k / 13 / size * Math.PI) + .3) put(mx + bow * z + way * k, my - high * z - k * .55 + k * k * .035 / size + j, GREENS[way < 0 ? j < 0 ? 3 : 2 : j < 0 ? 2 : 1]);
    const cx = mx + Math.sin(.8 * Math.PI) * bow, cy = my - high, R = wide * size;
    if (!many) {  // a ball of down: a thread for every seed, with a star at its end
      for (let k = 0; k < 64; k++) {
        const v = 1 - 2 * (k + .5) / 64, a = k * 2.39996, q = Math.sqrt(1 - v * v), x = Math.cos(a) * q, y = v;
        for (let f = .15; f < 1; f += .09) if (r() < .55) put(cx + x * R * f, cy + y * R * f, ink[0], true);
        put(cx + x * R, cy + y * R, ink[x + y < 0 ? 3 : 2], true), size > .4 && [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => put(cx + x * R + i, cy + y * R + j, ink[x + y < .3 ? 2 : 1], true));
      }
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y < 6) put(cx + x, cy + y, heart[x + y < 0 ? 1 : 0], true);
      return;
    }
    // Two rings of petals, the inner one turned a little and lighter
    for (const [out, turn, light] of [[1, 0, 0], [.66, Math.PI / many, 1]]) for (let y = -Math.ceil(R); y <= R; y++) for (let x = -Math.ceil(R); x <= R; x++) {
      const a = Math.atan2(y / flat, x) + turn, far = Math.hypot(x, y / flat) / R / out, lobe = Math.abs(Math.cos(a * many / 2)), edge = .62 + .38 * lobe ** .55;
      if (far < edge) put(cx + x, cy + y - light * 2, lit(1.1 + light * .8 - (x + y * 1.4) / R * 1.1 + (lobe - .5) * 1.5 - (far > edge - .12 ? .5 : 0) + (BAYER[(y & 3) * 4 + (x & 3)] - .5) * .9), true);
    }
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (Math.hypot(x, y / flat) < R * .24) put(cx + x, cy + y - 3, heart[x + y < 0 && (x * 3 + y * 5) % 4 ? 1 : 0], true);
  }));
  for (const q of [all, heads]) q.c.putImageData(q.image, 0, 0);
  heads.c.globalCompositeOperation = 'destination-over', heads.c.globalAlpha = .42;  // with their light round them
  HEADS.forEach((_, sort) => SIZES.forEach((size, step) => { const w = FW * Math.min(1, size); heads.c.drawImage(halo(GLOWS[sort]), step * FW + (FW - w) / 2, sort * FH + FLOOR - 46 * size - w / 2, w, w); }));
  const out = {day: tinted(all.img), heads: heads.img};
  tall.set(dim, out);
  return out;
}
// A soft round light in this colour, for bursts and for flowers at night.
const halos = new Map();
function halo(ink) {
  if (halos.has(ink)) return halos.get(ink);
  const img = sheetOf(128, 128), c = img.getContext('2d'), image = c.createImageData(128, 128), k = rgb(parseInt(ink.slice(1), 16));
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const f = Math.max(0, 1 - Math.hypot(x - 63.5, y - 63.5) / 63); image.data.set([...k, Math.floor(f * f * 7 + BAYER[(y & 3) * 4 + (x & 3)]) / 7 * 200], (y * 128 + x) * 4); }
  c.putImageData(image, 0, 0), halos.set(ink, img);
  return img;
}
// The spots of these where a tall flower comes up, well apart from each other.
const chosen = new WeakMap();
export function best(list) {
  if (!chosen.has(list)) { const out = []; for (const p of [...list].sort((a, b) => a.from - b.from)) if (out.length < 8 && !out.some(q => Math.hypot(p.x - q.x, p.y - q.y) < 4.4)) out.push({...p, sort: (p.kind + out.length) % SORTS}); chosen.set(list, out); }
  return chosen.get(list);
}
// How much larger all of this is drawn when you look from far off, so that it still shows.
const grand = scene => Math.max(1, Math.min(2.4, 1 / scene.zoom));
// One of them, as a thing that stands there.
export const flower = (p, dim = 0) => ({x: p.x, y: p.y, z: p.z, draw(c, scene, hour) {
  const {grown} = bloom(), step = Math.min(SIZES.length, Math.ceil((grown - p.from) / .012)) - 1, [l, t, r, b] = scene.part;
  if (step < 0) return;
  const k = Math.max(1, grand(scene) * .8), w = FW * k, h = FH * k, u = Math.round(scene.left + (p.x - p.y) * 16 - w / 2), v = Math.round(scene.top + (p.x + p.y) * 8 - p.z - FLOOR * k), on = lamps(hour), {day, heads} = flowers(dim), had = c.globalAlpha;
  if (u > r || v > b || u + w < l || v + h < t) return;
  c.drawImage(day(hour), step * FW, p.sort * FH, FW, FH, u, v, w, h);
  if (on) c.globalAlpha = had * on * .85, c.drawImage(heads, step * FW, p.sort * FH, FW, FH, u, v, w, h), c.globalAlpha = had;
}});
const GLOWS = ['#ff7fb0', '#ffb84a', '#5fe0d0', '#dfe6ff'];

// ---------- the seeds ----------

const RISE = 1.05, OPEN = 3.4, DOWN = 2.1;  // seconds: up to where it bursts, how long the petals show, and when the first of them are down
const SHOWS = [['#ffd766', '#ff7fb0'], ['#ffffff', '#8fe8ff'], ['#ff9ac4', '#fff0b8'], ['#ffc02e', '#ff6a3c'], ['#9dffb8', '#ffffff'], ['#d79bff', '#ffb3d9']];
const mixed = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
// Which way each of a burst's petals flies, [across, up], by how it's shaped: a ball, a ring, a flower with five petals, and a willow, whose arms hang down.
const BURSTS = [
  Array.from({length: 60}, (_, k) => { const v = 1 - 2 * (k + .5) / 60, a = k * 2.39996, q = Math.sqrt(1 - v * v); return [Math.cos(a) * q, v]; }),
  Array.from({length: 56}, (_, k) => k < 40 ? [Math.cos(k / 40 * TURN), Math.sin(k / 40 * TURN) * .42] : [Math.cos(k / 16 * TURN) * .4, Math.sin(k / 16 * TURN) * .4]),
  Array.from({length: 70}, (_, k) => { const a = k / 70 * TURN, q = .32 + .68 * Math.abs(Math.cos(a * 2.5)); return [Math.sin(a) * q, -Math.cos(a) * q]; }),
  Array.from({length: 54}, (_, k) => { const a = (k % 18) / 18 * TURN, q = .55 + .15 * Math.floor(k / 18); return [Math.cos(a) * q, Math.sin(a) * q * .7 - .25]; }),
];
// What a dome shoots, as one thing above its glass: seeds gather in it and rise to the hub, and go off from there, each to one of the tall flowers. `list` is where those stand.
export function seeds(dome, list) {
  const id = Math.round(dome.R * 10) + dome.x, r = rng(`flight ${id}`), up = dome.wall ?? WALL, much = Math.min(1.5, .7 + dome.high / 260), low = !!dome.wall;  // `low`: in the one city you're in, whose sky hardly shows, they burst lower
  const shots = list.length ? Array.from({length: Math.max(3, Math.round(Math.min(8, dome.R * .55)))}, (_, n) => ({n, luck: r() * .9, long: 6 + r() * 3.5, late: r() * 9})) : [];
  const dust = list.length ? Array.from({length: Math.round(dome.R * 3)}, () => { const a = r() * TURN, far = Math.sqrt(r()) * dome.R * .7; return {luck: r(), pace: 1 / (3 + r() * 3), late: r(), sway: r() * TURN, x: (Math.cos(a) - Math.sin(a)) * far * 16, y: (Math.cos(a) + Math.sin(a)) * far * 8 - 12}; }) : [];
  return {draw(c, scene, hour) {
    const {flying} = bloom(), clock = scene.clock, [l, t, right, b] = scene.part, night = lamps(hour), had = c.globalAlpha;
    if (!flying) return;
    const u = scene.left + (dome.x - dome.y) * 16, v = scene.top + (dome.x + dome.y) * 8 - (dome.level ?? 0), top = -up - dome.high, side = (dome.R + REACH + 3) * 23, big = grand(scene), far = 1 + (big - 1) * .7;
    if (u + side < l || u - side > right || v + side / 2 < t || v + top - 220 > b) return;
    const dot = (x, y, s) => (s *= big, c.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s));
    c.fillStyle = '#ffe39a';
    for (const p of dust) {
      if (p.luck > flying) continue;
      const f = (clock * p.pace + p.late) % 1, s = f * f;
      c.globalAlpha = had * Math.min(1, f * 6, (1 - f) * 6), dot(u + p.x * (1 - s) + Math.sin(clock * 3 + p.sway) * 3 * (1 - f), v + p.y + (top - p.y) * f, 2);
    }
    for (const q of shots) {
      const turn = (clock + q.late) / q.long, nth = Math.floor(turn), s = (turn - nth) * q.long, die = k => mixed(q.n + id * .013, nth % 997 + k * 17.3);
      if (q.luck > flying || s > RISE + OPEN) continue;
      const to = list[Math.floor(die(1) * list.length)], w = scene.left + (to.x - to.y) * 16 - u, h = scene.top + (to.x + to.y) * 8 - to.z - v, [ink, other] = SHOWS[Math.floor(die(2) * SHOWS.length)];
      const bx = w * (low ? .95 : .62), by = low ? h - 90 - die(3) * 90 : Math.min(top - 26, top * .55 + h * .45) - (18 + die(3) * 46) * much * far, age = s - RISE, wide = (46 + die(4) * 34) * much * far;
      if (age < 0) {  // on its way up, with a tail of sparks
        const at = f => { const g = 1 - (1 - f) ** 2; return [bx * f, top + (by - top) * g]; };
        for (let k = 11; k >= 0; k--) { const f = (s - k * .035) / RISE; if (f < 0) continue; const [x, y] = at(f); c.globalAlpha = had * (1 - k / 12), c.fillStyle = k > 5 ? ink : k > 2 ? '#ffe39a' : '#ffffff', dot(u + x + (k > 3 ? Math.sin(k * 7 + clock * 30) * k * .25 : 0), v + y, k < 2 ? 4 : k < 6 ? 3 : 2); }
        if (s < .3) c.globalCompositeOperation = 'lighter', c.globalAlpha = had * (1 - s / .3) * .8, c.drawImage(halo('#ffe39a'), u - 40 * big, v + top - 40 * big, 80 * big, 80 * big), c.globalCompositeOperation = 'source-over';
        continue;
      }
      const x0 = u + bx, y0 = v + by;
      if (age < (night ? 1.1 : .55)) { const f = Math.max(0, 1 - age / .55), much = f * .9 + night * .35 * Math.max(0, 1 - age / 1.1), k = wide * 1.5; if (much > .01) c.globalCompositeOperation = 'lighter', c.globalAlpha = had * Math.min(1, much), c.drawImage(halo(ink), x0 - k, y0 - k, 2 * k, 2 * k), c.globalCompositeOperation = 'source-over'; }
      const shape = Math.floor(die(5) * BURSTS.length), willow = shape === 3, spread = q => wide * (1 - Math.exp(-q * 4.2)), fall = q => (willow ? 15 : 7) * q * q * far, fade = Math.min(1, (OPEN - age) / 1.3);
      BURSTS[shape].forEach(([dx, dy], k) => {
        if (k % 2 === 0 || !k) c.fillStyle = k % 4 ? other : ink;
        for (let n = willow ? 4 : 2; n >= 0; n--) {
          const g = age - n * (willow ? .13 : .07);
          if (g < 0) continue;
          c.globalAlpha = had * fade * (n ? .5 - n * .1 : age > 1.6 && mixed(k, Math.floor(clock * 9)) < .25 ? .35 : 1);
          dot(x0 + dx * spread(g) + Math.sin(g * 2.4 + k) * 5 * Math.min(1, g * .5), y0 + dy * spread(g) + fall(g), n ? 2 : age < 1.8 ? 3 : 2);
        }
      });
      if (age > DOWN) {  // the ground lights up in a ring where it comes down
        const f = (age - DOWN) / (OPEN - DOWN), x = u + w, y = v + h, out = (6 + f * 52) * far;
        c.globalAlpha = had * (1 - f), c.fillStyle = ink;
        for (let k = 0; k < 44; k++) dot(x + Math.cos(k / 44 * TURN) * out, y + Math.sin(k / 44 * TURN) * out / 2, 2);
      }
    }
    c.globalAlpha = had;
  }};
}

// Streams of petals that the wind carries all over the land, `[along, off, which, luck]` each: four of them, one behind the other.
const DRIFT = (r => Array.from({length: 560}, (_, n) => [r(), (r() + r() + r() - 1.5) * 34, n % 4, r()]))(rng('streams')), PINKS = ['#ffb3d1', '#ffe39a', '#ffffff', '#f77fae'];
export function streams(c, [l, t, r, b], unit, clock, inside) {
  const {flying} = bloom(), W = r - l + 160, H = b - t, dot = Math.max(1, Math.round(unit));
  if (!flying) return;
  for (let ink = 0; ink < 4; ink++) {
    c.fillStyle = PINKS[ink];
    for (let n = ink; n < DRIFT.length; n += 4) {
      const [x, off, , luck] = DRIFT[n], row = (n >> 2) % 4;
      if (luck > flying) continue;
      const f = (x + clock * (.045 + row * .008 + luck * .01)) % 1, u = l - 80 + f * W, v = t + H * (.16 + row * .24) + Math.sin(f * 7 + row * 2 + clock * .22) * H * .1 + off * unit * (.7 + .5 * Math.sin(f * 11 + row)) + Math.sin(clock * 2.6 + n) * 4 * unit;
      if (!inside(u, v)) c.fillRect(Math.round(u), Math.round(v), dot * (Math.sin(clock * 5 + n) > 0 ? 2 : 1), dot * (n % 3 ? 1 : 2));
    }
  }
}
