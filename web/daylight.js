// Day and night on the map: the light of the hour, and the lamps and windows that come on after sunset.
import {WHERE} from './atlas.js';
import {biome, central, looks, picked} from './biomes.js';
import {calm} from './common.js';
import {BAYER, STAGE} from './ground.js';
import {footprint} from './paint.js';
import {greyed} from './scene.js';
import {loaded, renewed, sheet} from './sheet.js';
import {depth} from './snow.js';
import {light} from './sun.js';
import {dice} from './traffic.js';

export const TIMES = [['real', 'Real time'], ['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night'], ['dawn', 'Dawn']];
const HOLD = {day: {up: 1, rising: true}, dusk: {up: .46, rising: false}, night: {up: 0, rising: false}, dawn: {up: .5, rising: true}};
const cap = v => Math.max(0, Math.min(1, v)), soft = t => t * t * (3 - 2 * t);
const blank = (width, height) => Object.assign(document.createElement('canvas'), {width, height});

// ---------- the light ----------

// What each amount of red, green and blue is multiplied by, from night to day in even steps, unless the biome has `hues` of its own.
const NIGHT = [.30, .45, .80], DAY = [1, 1, 1];
const HUES = {dusk: [NIGHT, [.56, .43, .70], [.92, .58, .56], [1, .82, .62], DAY], dawn: [NIGHT, [.50, .50, .76], [.92, .72, .78], [1, .90, .86], DAY]};
let kind = 'real';
// What the biome on show multiplies the light of any hour by, or null.
const tinted = () => biome(picked()).air.tint;
// The light there should be now, as [red, green, blue, how many of the lamps are on].
function goal() {
  const {up, rising} = kind === 'real' ? light(Date.now()) : HOLD[kind], all = (biome(picked()).air.hues ?? HUES)[rising ? 'dawn' : 'dusk'], at = Math.min(3.999, up * 4), n = Math.floor(at);
  const tint = tinted();
  return [...all[n].map((v, k) => cap((v + (all[n + 1][k] - v) * (at - n)) * (tint?.[k] ?? 1))), cap((.74 - up) / .62)];
}
let state = [...DAY, 0], was = state, gone = 1, made = 0;  // the light there is, what it's easing from, how far that is, and when pictures were last made for it
let inks = null;  // for each amount of red, green and blue what's left of it, or null by day
let shown;  // the biome this light is for
export const now = {tint: '', veil: null, haze: '', light: [...DAY, 0]};  // the colour to multiply a picture by, and a see-through one that does about the same to something pale and is quicker to lay over it, or null by day

export function pick(to) { kind = HOLD[to] ? to : 'real', was = state, gone = 0; }
// What a picture is multiplied by for so much of each colour: see `now`.
function colours(rgb) {
  const least = Math.min(...rgb), day = least === 1 && rgb.every(v => v === 1);
  return {
    tint: `rgb(${rgb.map(v => Math.round(v * 255))})`,
    veil: day ? null : `rgba(${rgb.map((v, k) => Math.round((255 * (v - least) + STAGE[k] * (1 - v)) / (1 - least)))},${(1 - least).toFixed(3)})`,
    haze: `rgb(${STAGE.map((v, k) => Math.round(v * (1 - rgb[k])))})`,  // nothing gets darker than the stage
  };
}
// The same a dot at a time: what each amount of red, green and blue becomes.
const table = rgb => rgb.map((v, k) => Uint8Array.from({length: 256}, (_, n) => Math.min(255, n * v + STAGE[k] * (1 - v))));
// Moves the light on. A change of more than a little takes two seconds.
export function step(dt) {
  const to = goal(), key = picked(), turned = key !== shown && (shown !== undefined || !!tinted());
  shown = key;
  if (turned) state = to, gone = 1, made = -1e9;  // another land has another light, at once
  if (gone >= 1 && to.some((v, k) => Math.abs(v - state[k]) > .05)) was = state, gone = 0;
  gone = calm() ? 1 : Math.min(1, gone + dt / 2);
  state = gone < 1 ? to.map((v, k) => was[k] + (v - was[k]) * soft(gone)) : to;
  now.light = state;
  const rgb = state.slice(0, 3).map(v => Math.round(v * 100) / 100), day = rgb.every(v => v === 1), stamp = day ? '' : [...rgb, Math.round(state[3] * 50)].join(), t = performance.now();
  if (hour.stamp === stamp || gone < 1 && t - made < 100) return;
  hour.stamp = stamp, made = t;
  Object.assign(now, colours(rgb));
  inks = day ? null : table(rgb);
  if (day || turned || pictures.size > 500) behind = false, pictures.clear(), others = new WeakMap(), Object.assign(coat, {width: 0, height: 0, of: null});
}
globalThis.document?.addEventListener('biome', () => step(0));  // before the map is drawn again
// How far something is on that comes on when `at` of the lamps are.
const lit = (at, wide = .2) => cap((state[3] - at * (1 - wide)) / wide);

// ---------- what gives light ----------

const hex = s => { const v = parseInt(s, 16); return (255 << 24 | (v & 255) << 16 | v & 0xff00 | v >> 16) >>> 0; }, set = s => new Set(s.split(' ').filter(Boolean).map(hex));
const WARM = ['e89a45', 'ffc765', 'ffe6a0', 'fff4cf'].map(hex);
const warm = v => { const b = (v & 255) * .3 + (v >> 8 & 255) * .59 + (v >> 16 & 255) * .11; return WARM[b < 100 ? 0 : b < 150 ? 1 : b < 215 ? 2 : 3]; };
const strong = v => (255 << 24 | [16, 8, 0].reduce((all, s) => all | Math.min(255, (v >> s & 255) * 1.3 + 14) << s, 0)) >>> 0;
// What gives light in the sprites is for the biomes to say, see biomes/meadow/looks.js.
const FLOOR = new RegExp(`^(${Object.keys(looks.styles).join('|')})(-over-[xy])?-(on|on2|on3|calm|red)(-\\d)?$`);
const each = (all, what) => Object.entries(all).filter(([, v]) => v[what]).map(([name, v]) => [name, set(v[what])]);
const LOBBY = new Map(each(looks.styles, 'lobby')), LAMP = each(looks.styles, 'lamps'), HALL = new Map(each(looks.centers, 'lights')), GLOW = [...each(looks.plants, 'glow'), ...each(looks.others, 'glow')].sort(([a], [b]) => b.length - a.length);  // the longer a beginning of a name, the sooner it counts
const SHINE = set(looks.shine);  // the lights of trains, cars and stations

const pad = document.createElement('canvas');
// The pixels of a part of a picture, as one number each.
function dots(from, x, y, w, h) {
  Object.assign(pad, {width: w, height: h});
  const c = pad.getContext('2d', {willReadFrequently: true});
  c.drawImage(from, x, y, w, h, 0, 0, w, h);
  return new Uint32Array(c.getImageData(0, 0, w, h).data.buffer);
}
const sprite = (name, from = sheet) => dots(from, ...WHERE[name].slice(0, 4));
// The windows of a small house, two out of three of them lit.
function windows(name, all, w) {
  const [wall, left, right] = looks.low[name].windows.map(s => s && hex(s)), out = new Uint32Array(all.length), seen = new Uint8Array(all.length);
  const pane = k => all[k] === right || all[k] === left && (!wall || [1, 2, 3].some(n => all[k - n] === wall) && [1, 2, 3].some(n => all[k + n] === wall));
  for (let k = 0; k < all.length; k++) if (!seen[k] && pane(k)) {
    const one = [k];
    seen[k] = 1;
    for (const q of one) for (const n of [q - 1, q + 1, q - w, q + w]) if (!seen[n] && pane(n)) seen[n] = 1, one.push(n);
    if (!wall || one.length > 5 && one.length < 25 && dice(`${name} ${k}`) < .66) one.forEach((q, n) => { out[q] = n < 4 ? WARM[2] : WARM[1]; });  // anything smaller or larger is the shade under a roof
  }
  return out;
}
// Only what gives light in a picture, or null.
function lights(key, all, w) {
  // Most of a picture is a few colours or nothing at all, so what was found for one dot is kept for the next.
  const only = ink => {
    const out = new Uint32Array(all.length);
    let any = false, had = 0, got = 0;
    for (let k = 0; k < all.length; k++) {
      const v = all[k];
      if (!v) continue;
      if (v !== had) had = v, got = ink(v);
      if (got) out[k] = got, any = true;
    }
    return any ? out : null;
  };
  if (typeof key !== 'string') return only(v => SHINE.has((v | 0xff000000) >>> 0) ? v : 0);  // however see-through it is
  if (looks.low[key]?.windows) return windows(key, all, w);
  const [, style, over = '', look, turn = ''] = key.match(FLOOR) ?? [];
  if (look) {  // its windows are what's different with everyone out
    const off = sprite(`${style}${over}-off${turn}`);
    return all.map((v, k) => v === off[k] ? 0 : look.startsWith('on') ? warm(v) : strong(v));
  }
  const center = central(key);
  if (center) return HALL.has(center) ? only(v => !HALL.get(center).has(v) ? 0 : key === center || key === `${center}-hot` ? v : strong(v)) : null;
  if (key.endsWith('-base') && LOBBY.has(key.slice(0, -5))) return only(v => LOBBY.get(key.slice(0, -5)).has(v) ? warm(v) : 0);
  const lamp = LAMP.find(([name]) => key.startsWith(`${name}-roof`)) ?? GLOW.find(([name]) => key.startsWith(name));
  return lamp ? only(v => lamp[1].has(v) ? v : 0) : null;
}
// The same for a sprite by its name: its lights as one number a pixel, or null.
export const glowing = name => lights(name, sprite(name), WHERE[name][2]);
// A picture in the light of the hour, without its own lights (`dark`) and with them (`bright`): a sprite by its name, or a picture that isn't from the sheet.
const pictures = new Map();
let others = new WeakMap();  // the ones not from the sheet, for as long as anything still uses them
// Tinting them all at once holds the page up, so a drawing only spends this long on it, in ms. The rest keep the light they had until
// a later one, and the light they're brought to stays the same until all of them that show have it. When it has only just begun to get dark there's none
// to keep yet, and then they look as they do by day, which is about the same: `early` says so.
const SPEND = 6, EARLY = .85;
let want = {stamp: '', inks: null, early: false}, spent = 0, behind = false;
// Null for one that isn't made yet and may wait.
function shaded(key, asleep = false) {
  const id = asleep ? `${key} asleep` : key, all = typeof key === 'string' ? pictures : others;
  let p = all.get(id);
  const t = performance.now();
  if (!p) {
    if (want.early && spent > SPEND && !calm()) return behind = true, null;
    const own = typeof key !== 'string', [w, h] = own ? [key.width, key.height] : WHERE[key].slice(2), from = own ? dots(key, 0, 0, w, h) : sprite(key, asleep ? greyed(key) : sheet), shine = asleep ? null : lights(key, from, w);
    all.set(id, p = {w, h, all: from, shine, dark: blank(w, h), bright: shine && blank(w, h)});
  }
  if (p.stamp === want.stamp) return p;
  if (p.stamp && spent > SPEND && !calm()) return behind = true, p;
  const [r, g, b] = want.inks, {all: from, shine} = p, image = new ImageData(p.w, p.h), out = new Uint32Array(image.data.buffer);
  for (let k = 0; k < from.length; k++) { const v = from[k]; if (v) out[k] = v & 0xff000000 | b[v >> 16 & 255] << 16 | g[v >> 8 & 255] << 8 | r[v & 255]; }
  p.dark.getContext('2d').putImageData(image, 0, 0);
  if (shine) {
    for (let k = 0; k < shine.length; k++) if (shine[k]) out[k] = shine[k];
    p.bright.getContext('2d').putImageData(image, 0, 0);
  }
  p.stamp = want.stamp, spent += performance.now() - t;
  return p;
}

renewed(() => { behind = false, pictures.clear(), blues.clear(); });  // another biome's sprites are on the sheet

// ---------- in a city ----------

// A city is always seen by day, so under a biome with a tint all it gets is the tint. This is what its scene asks for instead of `hour`, below.
const blues = new Map();  // its sprites, tinted
let painted = new WeakMap(), floors = new WeakMap(), frosted = new WeakMap();  // the same of pictures that aren't from the sheet, of its floor, and of the snow on that
// A picture, or the part of it at x, y, in the city's light. Where it's see-through it stays so.
function copied(from, x, y, w, h) {
  const out = blank(w, h), k = out.getContext('2d'), put = how => { k.globalCompositeOperation = how, k.drawImage(from, x, y, w, h, 0, 0, w, h); };
  put('source-over');
  for (const [how, colour] of [['multiply', city.tint], ['lighter', city.haze]]) k.globalCompositeOperation = how, k.fillStyle = colour, k.fillRect(0, 0, w, h);
  put('destination-in');
  return out;
}
function blue(img, asleep) {
  const own = typeof img !== 'string', all = own ? painted : blues, key = asleep ? `${img} asleep` : img;
  let out = all.get(key);
  if (out) return out;
  out = own ? copied(img, 0, 0, img.width, img.height) : copied(asleep ? greyed(img) : sheet, ...WHERE[img].slice(0, 4));
  if (loaded) all.set(key, out);
  return out;
}
// The floor fades out at its edges, where laying a colour over it would leave a halo. So it's done a dot at a time, once for each floor and light.
function floored(ground) {
  let out = floors.get(ground);
  if (out) return out;
  const {width: w, height: h} = ground, data = ground.getContext('2d').getImageData(0, 0, w, h), d = data.data, [r, g, b] = city.inks;
  for (let n = 0; n < d.length; n += 4) d[n] = r[d[n]], d[n + 1] = g[d[n + 1]], d[n + 2] = b[d[n + 2]];
  out = blank(w, h), out.getContext('2d').putImageData(data, 0, 0);
  floors.set(ground, out);
  return out;
}
// The snow on it is pale, so a colour laid over it does. It's the same picture until its `stamp` changes.
function snowed({canvas, stamp}) {
  let had = frosted.get(canvas);
  if (had?.stamp !== stamp) frosted.set(canvas, had = {stamp, img: copied(canvas, 0, 0, canvas.width, canvas.height)});
  return had.img;
}
const forget = () => { blues.clear(), painted = new WeakMap(), floors = new WeakMap(), frosted = new WeakMap(); };
const city = {
  stamp: '', tint: '', veil: null, haze: '', inks: null,
  turn() {},
  // The floor and the snow on it, as `underlay` in scene.js has just drawn them, once more in this light.
  ground(k, scene, l, t) {
    const {width: w, height: h} = k.canvas, z = scene.times, x = l - scene.ground.reach[0], y = t - scene.ground.reach[1];
    k.globalCompositeOperation = 'copy', k.drawImage(floored(scene.ground), x, y, w / z, h / z, 0, 0, w, h), k.globalCompositeOperation = 'source-over';
    if (scene.frost) k.drawImage(snowed(scene.frost), x / 2, y / 2, w / z / 2, h / z / 2, 0, 0, w, h);
  },
  beams() {},
  paint(c, scene, t, u, v) {
    const asleep = !t.img && scene.dusk.get(t.group);
    c.drawImage(blue(t.img ?? t.name), u, v);
    if (asleep) c.globalAlpha = asleep, c.drawImage(blue(t.dark ?? t.name, true), u, v), c.globalAlpha = 1;
  },
  coat(caps) {
    const key = `${city.stamp} ${caps.stamp}`, {width: w, height: h} = caps.canvas;
    if (coat.key === key && coat.of === caps.canvas) return coat;
    Object.assign(coat, {width: w, height: h, of: caps.canvas, key});
    const k = coat.getContext('2d');
    k.fillStyle = city.tint, k.fillRect(0, 0, w, h);
    k.globalCompositeOperation = 'multiply', k.drawImage(caps.canvas, 0, 0);
    k.globalCompositeOperation = 'destination-in', k.drawImage(caps.canvas, 0, 0);
    return coat;
  },
};
// That for a city now, or undefined when the biome has no tint.
export function inCity() {
  const tint = tinted()?.map(cap);
  if (!tint) {
    if (city.stamp) forget(), city.stamp = '';
    return;
  }
  const stamp = `city ${tint}`;
  if (city.stamp !== stamp) forget(), Object.assign(city, colours(tint), {stamp, inks: table(tint)});
  return city;
}

// ---------- on the ground ----------

const DOT = 2, pools = {};
// Light on the ground: rings with dithered edges, twice as wide as high. `deep` is a yellower light. Snow at night is so blue that any light added to it
// turns white, so with `cool` it's what to multiply the snow by first, which takes that blue out.
function pool(r, much, deep = false, cool = false) {
  const id = `${r} ${much} ${deep} ${cool}`;
  if (pools[id]) return pools[id];
  const w = Math.ceil(r / DOT) * 2, h = w / 2, small = blank(w, h), c = small.getContext('2d'), image = c.createImageData(w, h), out = blank(w * DOT, h * DOT), k = out.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = Math.min(3, Math.floor((1 - Math.hypot((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1)) * 3.4 + BAYER[(y & 3) * 4 + (x & 3)] * .9));
    if (v > 0 && cool) image.data.set([255, [0, 240, 212, 184][v], [0, 212, 146, 84][v], 255 * Math.min(1, much / .62)], (y * w + x) * 4);
    else if (v > 0) image.data.set([255, (deep ? 134 : 176) + v * 6, (deep ? 22 : 84) + v * 8, 255 * much * [0, .3, .62, 1][v]], (y * w + x) * 4);
  }
  c.putImageData(image, 0, 0);
  k.imageSmoothingEnabled = false;
  k.drawImage(small, 0, 0, w * DOT, h * DOT);
  return pools[id] = out;
}
// The streets that have lamps along them, if there are any.
export const lamplit = ({biome: key, streets}) => { const {paint} = biome(key); return paint.lamps && paint.streets !== false ? streets : []; };
// Every lamp of the cities that are awake, as {x, y, img, at}, where `at` is when it comes on: street by street, from one end to the other.
const lamps = new WeakMap();
function lampsOf({left, top, site: {biome: key, all: cities, rail, land}}) {
  if (lamps.has(land)) return lamps.get(land);
  const {high, awake} = land, all = [], add = (x, y, r, much, at, deep) => all.push({x: Math.round(left + (x - y) * 16), y: Math.round(top + (x + y) * 8 - high(x, y)), img: pool(r, much, deep), cool: () => pool(r, much, deep, true), at});
  const falls = c => awake.has(c.key) && biome(key, c.kind).map.glow !== false, stops = biome(key).map.glow === false ? [] : rail.stops;
  for (const c of cities) if (falls(c)) add(c.x, c.y, Math.round(30 + c.ext * 19), .2, .1);
  // What the windows and doors throw onto the ground, in front of the two walls that show.
  for (const lot of land.lots ?? []) {
    const spots = awake.has(lot.key) ? footprint(lot).flat() : [];
    if (!spots.length) continue;
    const [l, t, r, b] = [0, 1, 0, 1].map((k, n) => Math[n < 2 ? 'min' : 'max'](...spots.map(p => p[k]))), tall = lot.up > 20, size = tall ? 30 : 22, when = .2 + dice(`${lot.x} ${lot.y}`) * .5;
    add((l + r) / 2, b + .6, size, tall ? .34 : .28, when, true);
    add(r + .6, (t + b) / 2, size, tall ? .22 : .18, when, true);
  }
  lamplit(land).forEach((s, n) => {
    if (!awake.has(s.key)) return;
    const line = s.points.filter(p => Math.hypot(p[0] - s.mid[0], p[1] - s.mid[1]) < s.until), first = dice(`${s.key} street ${n}`) * .7;
    for (let k = 5; k < line.length - 1; k += 13) {  // by turns on either side of the street
      const [x, y] = line[k], [u, v] = [line[k + 1][0] - x, line[k + 1][1] - y], far = (Math.hypot(u, v) || 1) * (k % 2 ? 1.5 : -1.5);
      add(x - v / far, y + u / far, 26, .62, first + k / line.length * .3);
    }
  });
  for (const {x, y, r, much, at} of biome(key).map.pools?.(land) ?? []) add(x, y, r, much, at);
  for (const {key, x, y, dir, along} of stops) if (awake.has(key)) for (const u of [-1.1, 0, 1.1]) add(x - dir[0] * .7 + along[0] * u, y - dir[1] * .7 + along[1] * u, 24, .5, .2);
  lamps.set(land, all);
  return all;
}

// ---------- what a scene asks for as it's drawn ----------

const coat = document.createElement('canvas');
// A thing as it is by day.
function plain(c, t, u, v, asleep) {
  if (t.img) return c.drawImage(t.img, u, v);
  const put = (from, name) => { const [x, y, w, h] = WHERE[name]; c.drawImage(from, x, y, w, h, u, v, w, h); };
  put(sheet, t.name);
  if (asleep) c.globalAlpha = asleep, put(greyed(t.dark ?? t.name), t.dark ?? t.name), c.globalAlpha = 1;
}
export const hour = {
  stamp: '',  // changes with the light, and is empty by day
  get light() { return state; },  // for a mover that paints itself, see scene.js
  // A new drawing begins.
  turn() {
    if (!behind) want = {stamp: hour.stamp, inks, early: Math.min(...state.slice(0, 3)) > EARLY};
    behind = false, spent = 0;
  },
  // Puts the light of the hour over the ground on `k`, and the pools of light of all lamps on it.
  ground(k, scene, l, t) {
    const {width: w, height: h} = k.canvas, z = scene.times;
    for (const [how, colour] of [['multiply', now.tint], ['lighter', now.haze]]) k.globalCompositeOperation = how, k.fillStyle = colour, k.fillRect(0, 0, w, h);
    k.setTransform(z, 0, 0, z, -l * z, -t * z);
    const white = scene.frost ? Math.min(1, depth() * 2.5) : 0;
    if (state[3] && white) {
      k.globalCompositeOperation = 'multiply';
      for (const {x, y, img, cool, at} of lampsOf(scene)) if (k.globalAlpha = lit(at) * white) k.drawImage(cool(), x - img.width / 2, y - img.height / 2);
      k.globalCompositeOperation = 'lighter';
    }
    if (state[3]) for (const {x, y, img, at} of lampsOf(scene)) {
      k.globalAlpha = lit(at);
      if (k.globalAlpha) k.drawImage(img, x - img.width / 2, y - img.height / 2);
    }
    k.globalAlpha = 1, k.globalCompositeOperation = 'source-over';
  },
  // The light in front of whatever drives: `beam` tiles ahead of it, the way it goes. It's on the `floor` under what hangs.
  beams(c, scene) {
    const on = lit(.25);
    if (!on) return;
    c.globalCompositeOperation = 'lighter', c.globalAlpha = on;
    for (const t of scene.moving) if (t.beam) {
      const img = pool(t.beam > 1 ? 22 : 12, .7), x = t.x + Math.cos(t.way) * t.beam, y = t.y + Math.sin(t.way) * t.beam;
      c.drawImage(img, Math.round(scene.left + (x - y) * 16 - img.width / 2), Math.round(scene.top + (x + y) * 8 - (t.floor ?? t.z) - img.height / 2));
    }
    c.globalCompositeOperation = 'source-over', c.globalAlpha = 1;
  },
  // Draws a thing with its corner at u, v. Buildings light up one by one, and not at all in a city that's asleep.
  paint(c, scene, t, u, v) {
    const asleep = scene.dusk.get(t.group ?? t.town) ?? 0, made = shaded(t.img ?? t.name), grey = asleep && !t.img ? shaded(t.dark ?? t.name, true) : null;
    if (!made || asleep && !t.img && !grey) return plain(c, t, u, v, asleep);
    const {dark, bright} = made, on = bright ? lit(t.img ? .25 : t.wake ??= dice(`${t.x} ${t.y}`)) * (1 - asleep) : 0;
    if (on < 1 && (asleep < 1 || t.img)) c.drawImage(dark, u, v);
    if (on) c.globalAlpha = on, c.drawImage(bright, u, v);
    if (asleep && !t.img) c.globalAlpha = asleep, c.drawImage(grey.dark, u, v);
    if (t.night && (c.globalAlpha = lit(.25) * (1 - asleep))) c.drawImage(t.night, u, v);
    c.globalAlpha = 1;
  },
  // The snow on what stands, in the same light.
  coat(caps) {
    const key = `${hour.stamp} ${caps.stamp}`, {width: w, height: h} = caps.canvas;
    if (coat.key === key && coat.of === caps.canvas) return coat;
    Object.assign(coat, {width: w, height: h, of: caps.canvas, key});
    const k = coat.getContext('2d');
    k.fillStyle = now.tint, k.fillRect(0, 0, w, h);
    k.globalCompositeOperation = 'multiply', k.drawImage(caps.canvas, 0, 0);
    k.globalCompositeOperation = 'destination-in', k.drawImage(caps.canvas, 0, 0);
    return coat;
  },
};
