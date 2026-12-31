// The weather over the map and the cities: which kind it is, and the rain, snow, fog and lightning themselves.
import {BIOMES, biome, picked} from './biomes.js';
import {calm} from './common.js';
import {BAYER, patches, rng, tiled} from './ground.js';
import {dots} from './icons.js';
import * as meteors from './meteors.js';
import {here} from './sun.js';

export const KINDS = [['random', 'Random'], ['real', 'Real time'], ['clear', 'Clear skies'], ['cloudy', 'Cloudy'], ['fog', 'Fog'], ['rain', 'Rain'], ['storm', 'Storm'], ['snow', 'Snow'], ['meteors', 'Meteor shower'], ['meteorstorm', 'Meteor storm']];

// ---------- which of them there are here ----------

// What each kind is made of. `cloud`, `rain`, `snow` and `fog` run from 0 to 1, `wind` is in pixels of the drawing a second, and with `gloomy` the clouds are grey. `thunder` is lightning now and
// then, `meteors` is 1 for a shower and 2 for a storm of them, and `often` says how likely it is when it's left to chance.
const NONE = {cloud: 0, rain: 0, snow: 0, fog: 0, wind: [8, 2], gloomy: false, thunder: false, meteors: 0, often: 1};
const SORTS = {
  off: {often: 0},
  clear: {cloud: .12, often: 3},
  cloudy: {cloud: .75, wind: [10, 2], often: 3},
  fog: {cloud: .4, fog: 1, wind: [6, 1]},
  rain: {cloud: .85, rain: .7, wind: [12, 2], gloomy: true, often: 2},
  storm: {cloud: 1, rain: 1, wind: [26, 5], gloomy: true, thunder: true},
  snow: {cloud: .7, snow: .8, wind: [9, 2], gloomy: true, often: 2},
  meteors: {cloud: .12, meteors: 1},
  meteorstorm: {cloud: .35, wind: [14, 3], gloomy: true, meteors: 2},
};
// A biome that names its `kinds` of weather has no others, neither in the menu nor by chance. Each has a name there, and can have a picture. The real
// weather is one of them, for land that has the same weather as outside. What a kind is made of there can differ, and there can be kinds that no other
// biome has: see `sorts` in docs/BIOMES.md.
const names = () => biome(picked()).air.kinds, own = kind => [names()?.[kind]].flat();
export const kinds = () => [...KINDS.filter(([k]) => k === 'random' || !names() || names()[k]), ...Object.keys(names() ?? {}).filter(k => !KINDS.some(([had]) => had === k)).map(k => [k])].map(([k, name]) => [k, own(k)[0] ?? name]);
const tables = new WeakMap();  // for each biome's air, what all of its kinds are made of
function table() {
  const {air} = biome(picked()), {sorts, kinds} = air;
  if (!tables.has(air)) tables.set(air, Object.fromEntries(['off', ...Object.keys(kinds ?? SORTS)].filter(k => k !== 'real').map(k => [k, {...NONE, ...SORTS[sorts[k]?.as ?? k] ?? SORTS.clear, often: SORTS[k]?.often ?? 1, ...sorts[k]}])));
  return tables.get(air);
}
// What a kind is made of here, which is clear skies where there's no such thing. And whether it ever snows.
export const sort = kind => table()[kind] ?? table().clear;
export const snows = () => Object.values(table()).some(s => s.snow);

// ---------- a small picture of each ----------

const INK = {y: '#f2b63c', o: '#d98324', w: '#f4f8ff', g: '#a9b8cf', d: '#7486a6', b: '#3f8fd8', k: '#2c2a38', r: '#cf4326'};
const PICTURES = {
  random: ['kkkkkkkkk', 'kwwwwwwwk', 'kwkwwwkwk', 'kwwwwwwwk', 'kwwwkwwwk', 'kwwwwwwwk', 'kwkwwwkwk', 'kwwwwwwwk', 'kkkkkkkkk'],
  real: ['  kkkkk  ', ' kwwwwwk ', 'kwwwkwwwk', 'kwwwkwwwk', 'kwwwkkkwk', 'kwwwwwwwk', 'kwwwwwwwk', ' kwwwwwk ', '  kkkkk  '],
  clear: ['    y    ', ' y     y ', '   yyy   ', '  yyyyy  ', 'y yyyyy y', '  yyyyo  ', '   yoo   ', ' y     y ', '    y    '],
  cloudy: ['         ', '   www   ', '  wwwww  ', ' wwwwwww ', 'wwwwwwwww', 'wwwwwwwgg', ' ggggggg ', '         ', '         '],
  fog: ['         ', ' ggggggg ', '         ', 'ggggg ggg', '         ', ' ggg gggg', '         ', 'ggggggg  ', '         '],
  rain: ['   ggg   ', '  ggggg  ', ' ggggggg ', 'ggggggggg', ' ddddddd ', '         ', ' b  b  b ', 'b  b  b  ', '         '],
  storm: ['  ddddd  ', ' ddddddd ', 'ddddddddd', ' ddddddd ', '    yy   ', '   yy    ', '  yyyy   ', '    y    ', '   y     '],
  snow: ['    g    ', ' g  g  g ', '  g g g  ', '   ggg   ', 'ggggwgggg', '   ggg   ', '  g g g  ', ' g  g  g ', '    g    '],
  meteors: ['       bb', '     bbb ', '   y bb  ', '   yb  b ', ' yyyyy b ', '  yyo b  ', '  yoo    ', ' yy oo   ', '         '],
  meteorstorm: ['      r o', '    r oy ', '   royyo ', '  royywyo', '  kkoyyo ', ' kddkoor ', ' kddk r  ', '  kk     ', 'o    r  o'],
};
export const icon = kind => dots(own(kind)[1] ?? PICTURES[kind] ?? PICTURES.clear, INK);

// ---------- which kind it is ----------

const CHANGE = 2;  // seconds from one kind of weather to the next

// How it is right now: which `kind` it is, and as much of all that's in it as there is by now. A number that only this biome's kinds have is in here too.
export const now = {kind: 'clear', ...NONE, ...SORTS.clear};
let wanted = 'clear', aim = '';  // the kind that was picked, which this biome may not have, and what's to be in the air
let until = Infinity;  // when random weather turns into something else
let was = 'clear';  // what it was before it was turned off

const toward = (v, goal, most) => v + Math.max(-most, Math.min(most, goal - v));
// Moves everything towards this kind of weather, by a share of all the way there.
function turn(share) {
  const to = sort(now.kind), {clouds} = biome(picked()).air;
  for (const k in {...now, ...to}) if (typeof (to[k] ?? now[k]) === 'number') now[k] = toward(now[k] ?? 0, to[k] ?? 0, share);
  if (!clouds) now.cloud = 0;
  now.wind = now.wind.map((v, n) => toward(v, to.wind[n], 20 * share));
}
function become(kind) {
  wanted = kind, now.kind = table()[kind] ? kind : 'clear';
  const {gloomy, thunder, meteors, often} = sort(now.kind);
  Object.assign(now, {gloomy, thunder, meteors, often}), aim = JSON.stringify([sort(now.kind), biome(picked()).air.clouds]);
  if (calm()) turn(99);
}
// Random weather holds for 4 to 6 minutes and is then something else.
const hold = () => { until = performance.now() + (4 + Math.random() * 2) * 60_000; };
function chance() {
  const all = Object.entries(table()).flatMap(([k, {often}]) => k === wanted ? [] : Array(often).fill(k));
  hold();
  become(all[Math.floor(Math.random() * all.length)] ?? 'clear');
}
export function pick(kind) {
  if (kind !== 'real' && !SORTS[kind] && !BIOMES.some(([key]) => biome(key).air.kinds?.[kind])) kind = 'random';
  until = Infinity;
  real = kind === 'real';
  document.getElementById('weather')?.removeAttribute('title');
  if (real) look_outside();
  else {
    clearTimeout(again), asked++;
    if (kind !== 'random') become(kind);
    else calm() ? become('clear') : chance();
  }
}

// Another biome has rules of its own, which hold at once.
globalThis.document?.addEventListener('biome', () => {
  const had = aim;
  if (now.kind !== 'off') until < Infinity && !table()[wanted] ? chance() : become(wanted);
  if (aim !== had) turn(99);  // where the same is in the air, it goes on as it was
});

// ---------- the weather there really is ----------

// What Open-Meteo's weather codes, the WMO's, look like here.
export const kindOf = code => code >= 95 || code === 82 ? 'storm' : code >= 85 || code >= 71 && code <= 77 ? 'snow'
  : code >= 51 ? 'rain' : code >= 45 ? 'fog' : code >= 2 ? 'cloudy' : 'clear';
const LOOK = 600_000, RETRY = 60_000;  // ms between looks, and after one that got no answer
let real = false, again = 0, asked = 0;
// Takes on the weather of your time zone's main city, and looks again later. Until there's an answer it stays as it is.
async function look_outside() {
  clearTimeout(again);
  const mine = ++asked, {lat, lon, place} = here();
  if (!place) return become('clear');  // an unlisted zone: there's nowhere to ask about
  let code = null;
  try { code = (await (await fetch(`/api/weather?lat=${lat}&lon=${lon}`)).json()).code; } catch {}
  if (mine !== asked) return;  // something else was picked meanwhile
  again = setTimeout(look_outside, code == null ? RETRY : LOOK);
  if (code == null) return;
  if (now.kind === 'off') was = kindOf(code);
  else become(kindOf(code));
  document.getElementById('weather')?.setAttribute('title', `Weather in ${place}, by Open-Meteo.com`);
}
// Turns the weather off, clouds and lying snow and all, or back on as it was.
export function play(on) {
  if (on === (now.kind !== 'off')) return;
  if (!on) was = wanted;
  else if (until < Infinity && !table()[was]) return chance();  // it was turned off in another biome
  else if (until < Infinity) hold();
  else if (real) look_outside();
  become(on ? was : 'off');
}

// ---------- as time goes by ----------

const POUR = [400, 540, 700], SINK = [24, 38, 58];  // how fast rain and snow come down, far to near, in their own pixels a second
const flown = {rain: [[0, 0], [0, 0], [0, 0]], snow: [[0, 0], [0, 0], [0, 0]], fog: [0, 0]};  // how far it has all moved
const flash = {at: -9, next: 0};
let clock = 0;
export const time = () => clock;  // seconds it has moved on
const lean = () => Math.round(now.wind[0] * .28) / 20;  // how slanted the rain falls

// Moves on the weather, and what falls and drifts over this scene.
export function drift(dt, scene) {
  clock += dt;
  if (now.kind !== 'off' && performance.now() > until) chance();
  turn(dt / CHANGE);
  const move = (at, x, y) => { at[0] += x * dt, at[1] += y * dt; };
  flown.rain.forEach((at, n) => move(at, POUR[n] * lean(), POUR[n]));
  flown.snow.forEach((at, n) => move(at, now.wind[0] * [1, 1.6, 2.6][n], SINK[n]));
  move(flown.fog, now.wind[0] + 4, now.wind[1]);
  if (!now.fog) bank = null;
  if (!now.thunder) flash.next = clock + 5;
  else if (clock > flash.next) flash.at = clock, flash.next = clock + 16 + Math.random() * 34;
  meteors.drift(dt, now.meteors, scene, biome(picked()).air.hits);
}

// ---------- drawing ----------

// Its pixels are `unit` of the canvas's wide, and `u` is the same in whole ones. `part` is what's in view, as [left, top, right, bottom].
const SIDE = [512, 457, 601];  // how far apart the same drop is again, for each distance. They differ, so no pattern shows.
const drops = [320, 150, 54].map((many, n) => { const r = rng(`falls ${n}`); return Array.from({length: many}, () => ({x: r() * SIDE[n], y: r() * SIDE[n], pace: .88 + r() * .24, phase: r() * 6.3, slow: .5 + r()})); });
const wrap = (v, n) => (v % n + n) % n;
// Calls `each` with every place in view where this spot is.
function everywhere([l, t, r, b], x, y, unit, side, each) {
  const wide = Math.round(side * unit), left = l + wrap(Math.round(x * unit) - l, wide), top = t + wrap(Math.round(y * unit) - t, wide);
  for (let v = top; v < b; v += wide) for (let h = left; h < r; h += wide) each(h, v);
}

function snowing(c, part, unit, u) {
  const flakes = [(h, v) => c.fillRect(h, v, u, u), (h, v) => c.fillRect(h, v, 2 * u, 2 * u), (h, v) => { c.fillRect(h, v + u, 4 * u, 2 * u); c.fillRect(h + u, v, 2 * u, 4 * u); }];  // small, square, and round
  drops.forEach((all, n) => {
    const [x, y] = flown.snow[n];
    c.fillStyle = ['#a9b9d3', '#d5dfee', '#f6f9fe'][n];
    for (const d of all.slice(0, Math.round(all.length * now.snow))) everywhere(part, d.x + x * d.pace + Math.sin(clock * d.slow + d.phase) * (n + 2), d.y + y * d.pace, unit, SIDE[n], flakes[n]);
  });
}

// A streak for each distance, as slanted as it falls: [how far right, how far down, how long] for each of its straight pieces.
let streaks = null;
function streaksAt(slant, more) {
  if (streaks?.slant === slant && streaks.more === more) return streaks.all;
  const all = [6, 10, 15].map(v => {
    const pieces = [];
    for (let y = 0; y < Math.round(v * more); y++) {
      const x = Math.round(y * slant);
      pieces.at(-1)?.[0] === x ? pieces.at(-1)[2]++ : pieces.push([x, y, 1]);
    }
    return pieces;
  });
  streaks = {slant, more, all};
  return all;
}
// Where drops hit the ground: a dot that jumps apart.
function splash(c, part, unit, u) {
  c.fillStyle = 'rgba(190,212,238,.7)';
  for (let k = 0; k < 180 * now.rain; k++) {
    const t = clock * 1.7 + k * .618, age = t % 1, n = Math.floor(t);
    if (age > .36) continue;
    const x = Math.imul(k + 1, 48271) + Math.imul(n, 7919) >>> 4, y = Math.imul(k + 7, 16807) + Math.imul(n, 104729) >>> 5;
    everywhere(part, x, y, unit, SIDE[k % 3], (h, v) => {
      if (age < .12) return c.fillRect(h, v, u, u);
      const [out, up] = age < .24 ? [u, u] : [2 * u, 0];
      c.fillRect(h - out, v - up, u, u);
      c.fillRect(h + out, v - up, u, u);
    });
  }
}
function raining(c, part, unit, u) {
  const all = streaksAt(lean(), unit / u);
  splash(c, part, unit, u);
  drops.forEach((list, n) => {
    const [x, y] = flown.rain[n];
    c.fillStyle = ['rgba(132,166,208,.62)', 'rgba(166,196,230,.7)', 'rgba(208,226,246,.76)'][n];
    for (const d of list.slice(0, Math.round(list.length * now.rain))) everywhere(part, d.x + x * d.pace, d.y + y * d.pace, unit, SIDE[n], (h, v) => { for (const [i, j, long] of all[n]) c.fillRect(h + i * u, v + j * u, u, long * u); });
  });
}

// Banks of fog, dithered at their edges, in a picture that fits against itself. It's kept as large as it's drawn, since enlarging it takes long.
const FOG = [512, 256];
let bank = null;
function fogBank(c, u) {
  if (bank?.u === u) return bank.fill;
  const small = Object.assign(document.createElement('canvas'), {width: FOG[0], height: FOG[1]}), k = small.getContext('2d'), image = k.createImageData(...FOG), p = patches();
  for (let y = 0, n = 0; y < FOG[1]; y++) for (let x = 0; x < FOG[0]; x++, n += 4) {
    const v = (p[tiled(x >> 1, y)] + p[tiled(x + 1 >> 1, y)]) / 2;
    if (Math.min(.82, (v - .47) * 2.6) > BAYER[(y & 3) * 4 + (x & 3)]) image.data.set([0xc2, 0xcf, 0xdd, 112], n);
  }
  k.putImageData(image, 0, 0);
  const large = Object.assign(document.createElement('canvas'), {width: FOG[0] * u, height: FOG[1] * u}), big = large.getContext('2d');
  big.imageSmoothingEnabled = false;
  big.drawImage(small, 0, 0, large.width, large.height);
  bank = {u, fill: c.createPattern(large, 'repeat')};
  return bank.fill;
}
function foggy(c, [l, t, r, b], u) {
  const [x, y] = flown.fog;
  c.save();
  c.globalAlpha = now.fog;
  c.fillStyle = fogBank(c, u);
  for (const [pace, dx, dy] of [[1, 0, 0], [-.55, 190, 120]]) {  // two layers that pass each other
    const i = Math.round(x * pace + dx * u), j = Math.round(y * pace + dy * u);
    c.translate(i, j);
    c.fillRect(l - i, t - j, r - l, b - t);
    c.translate(-i, -j);
  }
  c.restore();
}

// How bright the sky is from lightning, in steps.
function lit() {
  const age = clock - flash.at, glow = age < .35 ? age / .35 : 1 - (age - .35) / 1.3;
  return Math.max(0, Math.ceil(glow * 6) / 6 * .2);
}
// Differs whenever it would look different.
export const look = () => calm() ? now.fog : now.rain || now.snow || lit() ? clock : [now.fog, meteors.look(), ...now.fog ? flown.fog.map(v => Math.round(v * 2)) : []].join();
// Draws what falls, and the fog. With reduced motion there's only the fog.
export function draw(c, part, unit) {
  const u = Math.max(1, Math.round(unit));
  c.save();
  c.imageSmoothingEnabled = false;
  if (now.fog > 0) foggy(c, part, Math.max(1, Math.round(unit * 1.3)));
  if (!calm() && now.rain > 0) raining(c, part, unit, u);
  if (!calm() && now.snow > 0) snowing(c, part, unit, u);
  meteors.draw(c, unit);
  c.restore();
}
// Draws what gives light itself: meteors, and now and then a flash of lightning.
export function glow(c, [l, t, r, b], unit) {
  meteors.glow(c, unit);
  const bright = calm() ? 0 : lit();
  if (!bright) return;
  c.fillStyle = `rgba(198,212,248,${bright.toFixed(3)})`;
  c.fillRect(l, t, r - l, b - t);
}
