// Snow that lies. While it snows it builds up on the land, the streets, the houses and the trees, in patches, and afterwards it melts again.
import {WHERE} from './atlas.js';
import {biome, looks, picked} from './biomes.js';
import {calm} from './common.js';
import {BAYER, STAGE, patches, tiled} from './ground.js';
import {BUSY, CLEAR, DEEP, DRIFT, LAND, PAVED, QUIET, SHADE, TOP} from './paint.js';
import {sheet} from './scene.js';
import {now} from './weather.js';

const cap = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)), grain = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const blank = (width, height) => Object.assign(document.createElement('canvas'), {width, height});

// It comes in this many steps. For every spot there's a byte with the step it turns white at, or 0 if it never does, plus 32 times its ink.
// NEVER is a solid spot that stays bare, so that it covers the snow behind it.
const MOST = 31, NEVER = 32;
const pack = (step, ink) => step > MOST ? NEVER : step | ink << 5;
// From lit to shaded, then slush, the dark at the foot of a wall, and two for what's outside the city you're in.
const INKS = [0xf3f7fd, 0xdfe8f4, 0xc7d3e6, 0xa7b6d1, 0x8a94aa, 0x59637f, 0x8a94ab, 0x6d7892], SLUSH = 4, FOOT = 5, FAR = 6;
// For each kind of spot: when snow starts to stick to it, how much longer the last of it takes, and its ink.
const STICKS = {[TOP]: [.01, .3, 0], [LAND]: [.07, .52, 1], [PAVED]: [.26, .5, 2], [QUIET]: [.3, .52, 3], [BUSY]: [.72, .6, SLUSH], [SHADE]: [.14, .5, SLUSH], [DEEP]: [.24, .52, FOOT], [DRIFT]: [0, .3, 0]}, ROOF = [.16, .46];
// The step a spot turns white at: in patches, with dithered edges.
const turns = ([from, span], patch, b, early = 0) => cap(Math.round((from - early + span * (patch * .8 + b * .2)) * MOST), 1, MOST + 1);
// How the patches lie on the ground, at half its size, seen at a slant like the rest.
const patchAt = (p, x, y) => (p[tiled(x, y * 2)] * 2 + p[tiled(x * 3 + y * 2 >> 2, y * 3 - x >> 1)]) / 3;

let lying = 0;  // how much snow lies, from 0 to 1
export const depth = () => lying;
const goal = () => Math.round(lying * MOST);
// From one step to the next: one at a time as it snows, but in a few strides when there's a lot to catch up with.
const toward = (at, to) => Math.abs(to - at) < 4 ? at + Math.sign(to - at) : at + Math.sign(to - at) * Math.ceil(Math.abs(to - at) / 5);

// Lets snow build up and melt.
export function fall(dt) {
  const instead = biome(picked()).air.weather.snow;
  if (instead && instead !== 'snow') lying = 0;  // where it never snows, none is left lying
  else if (calm()) lying = now.snow ? .6 : 0;
  else lying = cap(lying + dt * (now.kind === 'snow' ? 1 / 150 : now.kind === 'off' ? -1 / 3 : -(1 + now.rain * 1.5) / 110));
}
// Does that, and brings the snow on this scene up to date. With no time passed it only does the latter.
export function step(scene, dt) {
  fall(dt);
  dress(scene, dt);
  settle(scene, dt);
}

// ---------- on the ground ----------

// How the wild land catches the light and how high it is, for a column of the picture. It goes from the back to the front, so that what's nearer covers what's behind it.
function relief({rise, cols, rows, cells}) {
  const slope = new Float32Array(cells), up = new Float32Array(rows), tilt = new Float32Array(rows);
  for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) {
    const k = j * cols + i;
    slope[k] = (rise[k + 1] - rise[k - 1]) / 16 * .62 - (rise[k + cols] - rise[k - cols]) / 32 * .16;
  }
  return (x, high, light, lift) => {
    const cell = x / 4, left = Math.floor(cell), a = cell - left;
    for (let j = 0, k = left; j < rows; j++, k += cols) up[j] = rise[k] * (1 - a) + rise[k + 1] * a, tilt[j] = slope[k] * (1 - a) + slope[k + 1] * a;
    for (let j = 0, last = -1; j < high; j++) {
      const n = j >> 2, g = j / 4 - n, z = up[n] * (1 - g) + up[n + 1] * g, row = Math.round(j - z / 2);
      if (row <= last && last >= 0) continue;
      const lit = tilt[n] * (1 - g) + tilt[n + 1] * g;
      for (let v = last + 1; v <= row && v < high; v++) light[v] = lit, lift[v] = z;
      last = Math.max(last, row);
    }
  };
}
// Works out the byte of every spot, a slice at a time. `land` is for the map, where snow lies earlier on high ground.
function* survey({wide, high, data}, kind, land) {
  const p = patches(), light = new Float32Array(high), lift = new Float32Array(high), fill = land && relief(land);
  for (let x = 0; x < wide; x++) {
    if (x % 24 === 23) yield;
    fill?.(x, high, light, lift);
    for (let y = 0, k = x; y < high; y++, k += wide) {
      const what = kind[k], b = grain(x, y), patch = patchAt(p, x, y), rule = STICKS[what], sides = [k - 1, k + 1, k - wide, k + wide];
      if (what === CLEAR) data[k] = 0;
      else if (what === TOP) data[k] = sides.slice(0, 3).every(n => kind[n] === TOP) ? pack(turns(rule, patch, b), rule[2] + +(b > .55)) : 0;  // so its outline still shows
      else if (what === BUSY) data[k] = [k - 2, k + 2, k - wide, k + wide].some(n => kind[n] === PAVED || kind[n] > TOP) ? pack(turns(rule, patch, b), SLUSH) : 0;  // slush along the curb
      else if (what === LAND) data[k] = pack(turns(rule, patch, b, cap(lift[y] - 20, -20, 60) * .0016), cap(Math.round(1.5 - light[y] * 5 + (b - .5) * .9), 0, 3));
      else if (what === SHADE || what === DEEP) data[k] = pack(turns(rule, patch, b), rule[2]);  // the same all over, so the shadow has a clean shape
      else data[k] = pack(turns(rule, patch, b), Math.max(0, rule[2] - +(patch + b * .7 > 1)));
    }
  }
}

// A bed is the snow on one picture of the ground, `of`: `data` has its bytes, and `canvas` shows it as it is at `step`, at half its size.
// `job` is what it's busy with, and `frost` is what a scene draws. `across` and `down` say together how far a spot is from the middle.
const beds = {map: null, city: null}, BAND = 48;
let stamp = 0;
// The inks with only `f` of their light left. The rest is the dark around the map, or with `clear`, whatever is behind them.
const dimmed = (f, clear) => Uint32Array.from(INKS, (h, k) => {
  const [r, g, b] = [h >> 16, h >> 8 & 255, h & 255].map((v, n) => clear ? v : v * f + STAGE[n] * (1 - f)), solid = Math.round((k === SLUSH ? 190 : 218) * (clear ? f : 1));
  return (solid << 24 | b << 16 | g << 8 | r) >>> 0;
});
function bedOf(of, wide, high, across, down, light) {
  const rim = (n, f) => Float32Array.from({length: n + BAND}, (_, k) => f(k));
  return {of, wide, high, step: 0, frost: null, job: null, data: new Uint8Array(wide * high), canvas: blank(wide, high), across: rim(wide, across), down: rim(high, down), fades: Array.from({length: 256}, (_, k) => light(k / 128))};
}
// Draws a bed's snow as it is at one step, a band at a time.
function* render(bed, step) {
  const {wide, high, data, canvas, across, down, fades} = bed, c = canvas.getContext('2d'), strip = c.createImageData(wide, BAND), out = new Uint32Array(strip.data.buffer);
  for (let y = 0; y < high; y += BAND) {
    for (let j = 0, n = 0; j < BAND; j++) for (let x = 0, k = (y + j) * wide; x < wide; x++, k++, n++) {
      const when = data[k] & 31;
      out[n] = when && when <= step ? fades[Math.min(255, Math.floor((across[x] + down[y + j]) * 128))][data[k] >> 5] : 0;
    }
    c.putImageData(strip, 0, y);
    yield;
  }
  bed.frost = step ? {canvas, stamp: ++stamp} : null;
  bed.step = step;
}
function work(bed, step) { if ((bed.job ??= render(bed, step)).next().done) bed.job = null; }

// The same spots, with those bare that are under a roof, as in a city beneath a dome.
function roofed({kind, wide, high}, land) {
  const dry = biome(land.biome).air.shelter?.ground(land);
  if (!dry) return kind;
  const out = kind.slice();
  for (let j = 0, k = 0; j < high; j++) for (let i = 0; i < wide; i++, k++) if (out[k] && dry(i * 2, j * 2)) out[k] = CLEAR;
  return out;
}
function mapBed(of, land) {
  const {wide, high} = of.spots, kind = roofed(of.spots, land), soft = t => t * t * (3 - 2 * t), bed = bedOf(of, wide, high, x => (x * 2 / wide - 1) ** 4, y => (y * 2 / high - 1) ** 4, d => dimmed(soft(cap((1 - d ** .25) / .3)), false));
  bed.job = survey(bed, kind, land);
  return bed;
}
// What a city's floor is made of, as the biomes say, and everything else is a street.
const MADE = {paved: PAVED, land: LAND, clear: CLEAR, street: BUSY}, INSIDE = 8;
const FLOORS = Object.fromEntries(Object.entries(looks.tiles).filter(([, of]) => of !== 'bare').map(([name, of]) => [name, MADE[of]]));
function cityBed({ground: of, floor, land, left, top, fade, wild}) {
  const [l, t, r, b] = of.reach, wide = Math.ceil((r - l) / 2), high = Math.ceil((b - t) / 2), around = land(l, t, r, b), kinds = new Map();
  for (const {name, x, y} of around.filter(f => f.z === undefined && !f.name.startsWith('bank-'))) kinds.set(`${x},${y}`, FLOORS[name] ?? BUSY);
  for (const {name, x, y} of floor) if (name in FLOORS) kinds.set(`${x},${y}`, FLOORS[name] | INSIDE);
  const spots = [...kinds.keys()].map(k => k.split(',').map(Number)), [x0, y0, x1, y1] = [Math.min, Math.min, Math.max, Math.max].map((f, n) => spots.reduce((m, p) => f(m, p[n % 2]), 0));
  const deep = y1 - y0 + 1, tiles = new Uint8Array((x1 - x0 + 1) * deep);  // the same in one row, since it's looked up for every spot
  for (const [x, y] of spots) if (Number.isInteger(x) && Number.isInteger(y)) tiles[(x - x0) * deep + y - y0] = kinds.get(`${x},${y}`);
  const kind = new Uint8Array(wide * high), inside = new Uint8Array(wide * high);
  for (let j = 0, k = 0; j < high; j++) for (let i = 0; i < wide; i++, k++) {
    const a = (l + i * 2 + 1 - left) / 16, e = (t + j * 2 + 1 - top) / 8, x = Math.floor((a + e) / 2) - x0, y = Math.floor((e - a) / 2) - y0, v = x >= 0 && y >= 0 && y < deep ? tiles[x * deep + y] ?? 0 : 0;
    kind[k] = v ? v & 7 : wild ? MADE[wild(l + i * 2, t + j * 2)] : 0, inside[k] = v & INSIDE;
  }
  const bed = bedOf(of, wide, high, x => ((l + x * 2 - fade.x) / fade.r) ** 2, y => ((t + y * 2 - fade.y) * 2 / fade.r) ** 2, d => dimmed(cap(fade.at(Math.min(1, Math.sqrt(d)))), true)), {data} = bed;
  const outside = v => v & 31 | (v >> 5 > 1 ? FAR + 1 : FAR) << 5;
  bed.job = function* () {
    yield* survey(bed, kind, null);
    for (let k = 0; k < data.length; k++) if (!inside[k] && data[k] & 31) data[k] = outside(data[k]);
    // Houses and trees out there are painted onto the ground, so their snow is too.
    const standing = [...around.filter(f => f.z || f.z === 0 && looks.tiles[f.name] === 'bare'), ...floor.filter(f => looks.tiles[f.name] === 'bare')];
    for (const {name, x, y, z = 0} of standing) {
      const [, , w, h, ax, ay] = WHERE[name], from = mark(name), u = Math.round(left + (x - y) * 16 - ax) - l, v = Math.round(top + (x + y) * 8 - z - ay) - t;
      for (let j = v + 1 >> 1; j * 2 < v + h; j++) for (let i = u + 1 >> 1; i * 2 < u + w; i++) {
        const what = i >= 0 && j >= 0 && i < wide && j < high && from[(j * 2 - v) * w + i * 2 - u];
        if (what) data[j * wide + i] = outside(what);
      }
    }
  }();
  return bed;
}

// Brings the snow on the ground up to date, a little at a time, but all at once in a city that has just come up.
function settle(scene, dt) {
  const which = scene.site ? 'map' : 'city', of = scene.site ? scene.backdrop : scene.ground, to = goal();
  if (!of || scene.site && !of.spots) return;
  if (!to && !beds[which]?.step) return void (beds[which] = scene.frost = null);
  const fresh = beds[which]?.of !== of, bed = fresh ? beds[which] = scene.site ? mapBed(of, scene.site.land) : cityBed(scene) : beds[which];
  const all = calm() || fresh && !scene.site, until = performance.now() + (all ? Infinity : dt ? 2.5 : 0);
  while (performance.now() < until && (bed.job || bed.step !== to)) work(bed, all ? to : toward(bed.step, to));
  scene.frost = bed.frost;
}
// Paints the land and then the snow that lies on it, and hands over the picture of the land.
export function* cover(painting, land) {
  const picture = yield* painting;
  if (!goal()) return picture;
  const bed = mapBed(picture, land);
  while (bed.job || bed.step !== goal()) work(bed, goal()), yield;
  beds.map = bed;
  return picture;
}
// Puts the snow that lies on a coarse picture of the land, which has a pixel for each of its cells.
export function dust(picture, land) {
  const {cols, rows, pond, edge} = land, to = goal(), dry = to && biome(land.biome).air.shelter?.ground(land);
  if (!to) return picture;
  const {width: wide, height: high} = picture, c = picture.getContext('2d'), image = c.getImageData(0, 0, wide, high), d = image.data, p = patches(), ink = [INKS[2] >> 16, INKS[2] >> 8 & 255, INKS[2] & 255];
  for (let j = 0; j < Math.min(rows, high); j++) for (let i = 0; i < Math.min(cols, wide); i++) {
    if (pond[j * cols + i] > 0 || dry && dry(i * 8, j * 8) || turns(STICKS[LAND], patchAt(p, i * 4, j * 4), grain(i, j)) > to) continue;
    const k = (j * wide + i) * 4, f = edge(i * 8, j * 8);
    for (let n = 0; n < 3; n++) d[k + n] += (ink[n] * f + STAGE[n] * (1 - f) - d[k + n]) * .85;
  }
  c.putImageData(image, 0, 0);
  return picture;
}

// ---------- on what stands ----------

// The colours that face up on each kind of building and tree, or null when any may, and how far down from the top of its picture they do.
// The biomes say, see biomes/meadow/looks.js. The longer a beginning of a name, the sooner it counts.
const facing = (is, {snow, part}) => snow === undefined ? [] : [[new RegExp(`^${is}`), snow, part]];
const FACES = [
  ...Object.entries(looks.styles).flatMap(([name, v]) => [...facing(`${name}-roof`, v), ...facing(`${name}-over-.-roof`, {snow: v.bridge})]),
  ...Object.entries(looks.centers).flatMap(([name, v]) => facing(`${name}-roof`, v)),
  ...Object.entries({...looks.low, ...looks.plants, ...looks.others}).sort(([a], [b]) => b.length - a.length).flatMap(([name, v]) => facing(name, v)),
];
const LINE = STAGE[0] << 16 | STAGE[1] << 8 | STAGE[2];  // the dark outline of everything
const marks = new Map(), pad = document.createElement('canvas');
// The bytes of a sprite by its name, or of a picture that isn't from the sheet. Without set colours, snow lies on the upper part of each of its columns, and wherever it's green.
function mark(key) {
  if (marks.has(key)) return marks.get(key);
  const own = typeof key !== 'string', [x, y, w, h] = own ? [0, 0, key.width, key.height] : WHERE[key], [, colours, part = 1] = own ? [0, null, .4] : FACES.find(([is]) => is.test(key)) ?? [0, '', 1];
  const up = colours?.split(' ').filter(Boolean).map(s => parseInt(s, 16)), rule = part < 1 ? STICKS[TOP] : ROOF, data = new Uint8Array(w * h), p = patches();
  Object.assign(pad, {width: w, height: h});
  const c = pad.getContext('2d', {willReadFrequently: true});
  c.drawImage(own ? key : sheet, x, y, w, h, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data, solid = (i, j) => d[(j * w + i) * 4 + 3] > 127;
  for (let i = 0; i < w; i++) {
    let top = 0, low = h - 1;
    if (!up) { while (top < h && !solid(i, top)) top++; while (low > top && !solid(i, low)) low--; }
    for (let j = top; j <= low; j++) {
      const k = j * w + i, [r, g, e] = d.subarray(k * 4, k * 4 + 3), ink = r << 16 | g << 8 | e, b = grain(i, j), grass = !up && g > r * 1.3 && g > e * 1.3;
      if (!solid(i, j)) continue;
      if (ink === LINE || !grass && j - top >= (low - top) * part || up && !up.includes(ink)) { data[k] = NEVER; continue; }
      const shade = g > 150 ? 0 : part < 1 ? +(b > .6) : p[tiled(i * 4 + x, j * 8 + y)] + b * .7 > .85 ? 1 : 2;
      data[k] = pack(turns(grass ? STICKS[LAND] : rule, p[tiled(i * 2 + x, j * 4 + y)], b), shade);
    }
  }
  marks.set(key, data);
  return data;
}

// All caps of snow are on one canvas, and `where` says for each sprite or picture where on it, as [left, top, width, height, anchor].
const caps = {canvas: document.createElement('canvas'), where: new Map(), step: 0, stamp: 0}, SHELF = 512;
const NAMES = Object.keys(WHERE).filter(n => FACES.some(([is, colours]) => colours && is.test(n)));
const INK = INKS.map(h => (232 << 24 | (h & 255) << 16 | (h >> 8 & 255) << 8 | h >> 16) >>> 0);
let pause = 0;  // seconds until the caps may change again
// Finds each picture a place on the canvas, tallest first.
function shelve(all) {
  let x = 0, y = 0, row = 0;
  caps.where = new Map(all.sort((p, q) => q.size[1] - p.size[1]).map(({key, size: [w, h, ax, ay]}) => {
    if (x + w > SHELF) x = 0, y += row, row = 0;
    row = Math.max(row, h), x += w;
    return [key, [x - w, y, w, h, ax, ay]];
  }));
  for (const key of marks.keys()) if (typeof key !== 'string' && !caps.where.has(key)) marks.delete(key);
  Object.assign(caps.canvas, {width: SHELF, height: y + row});
}
// Draws the caps as they are at one step.
function whiten(step) {
  const c = caps.canvas.getContext('2d'), image = c.createImageData(SHELF, caps.canvas.height), out = new Uint32Array(image.data.buffer);
  for (const [key, [x, y, w, h]] of caps.where) mark(key).forEach((v, n) => {
    const when = v & 31;
    if (when && when <= step) out[(y + Math.floor(n / w)) * SHELF + x + n % w] = INK[v >> 5];
  });
  c.putImageData(image, 0, 0);
  caps.step = step, caps.stamp++;
}
// Brings the snow on what stands up to date.
function dress(scene, dt) {
  const to = goal();
  if (!sheet.complete || !sheet.naturalWidth) return;
  if (!to && !caps.step) {
    if (caps.where.size) caps.where.clear(), marks.clear(), caps.canvas.width = 0;
    return void (scene.caps = null);
  }
  const own = scene.moving.filter(t => t.stays && t.img);
  if (!caps.where.size || own.some(t => !caps.where.has(t.img))) {
    const all = [...NAMES.map(key => ({key, size: WHERE[key].slice(2, 6)})), ...new Map(own.map(t => [t.img, {key: t.img, size: [t.img.width, t.img.height, t.ax, t.ay]}])).values()];
    const until = performance.now() + (caps.step || calm() ? Infinity : 2);  // with no snow on anything yet, there's time
    for (const {key} of all) if (!marks.has(key)) { if (performance.now() > until) return; mark(key); }
    shelve(all), whiten(caps.step);
  }
  pause -= dt;
  if (caps.step !== to && (calm() || pause <= 0 && dt)) whiten(calm() ? to : toward(caps.step, to)), pause = .15;
  scene.caps = caps.step ? caps : null;
}
