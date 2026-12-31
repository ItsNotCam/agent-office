// Where the wasteland's places are, how its land lies and how the map is painted: wide, dull, nearly even ground, burnt patches, a river of sludge, and the ruts of a cart path.
import {WHERE} from '../../atlas.js';
import {hills, rgb, rng} from '../../ground.js';
import * as meadow from '../meadow/land.js';
import {way} from './places.js';

const {atan2, ceil, cos, floor, hypot, max, min, PI, round, sin} = Math;
const ease = t => { const v = max(0, min(1, t)); return v * v * (3 - 2 * v); };

// ---------- the lie of it ----------

// `green` says what kind of ground a spot is, from dark to light: soot below -2, burnt, dark earth, earth round 0, dust, and dead straw above 2. Below BED it's the river: mud, and then sludge.
const BED = -3.4;
export function lie(g, {clear, rise, pond, green, wet, mean}, {rail, cities}) {
  const {cells, X, Y} = g, swell = hills('waste swells', 15), dull = hills('waste ground', 11), dry = hills('waste grass', 5), rag = hills('waste rags', 1.6);
  const all = cities.map(c => [c.x, c.y, c.ext + 1.5, /^(shelter|shanty)$/.test(c.kind) ? 0 : c.ext + .4]);  // and how far the river's bed keeps from its middle: only a fence or a wall stops it
  const more = {...wilds(g, {clear, wet}, rail, cities), tracks: tracks(rail, cities)}, path = rail.line.filter((_, n) => n % 3 === 0);
  // Where it burnt, and where many feet go, as [x, y, how far, how much].
  const marks = [...more.burnt, ...cities.map(c => [c.x, c.y, c.ext + 2.2, c.kind === 'shelter' ? .5 : -.7])], near = squares(path, 1.3), by = squares(marks.flatMap(m => cover(m)), 0);
  for (let k = 0; k < cells; k++) {
    const x = X[k], y = Y[k];
    let off = 9, dam = 9;
    for (const [a, b, r, w] of all) { const d = hypot(x - a, y - b); off = min(off, d - r), w && (dam = min(dam, d - w)); }  // it's level under a place
    rise[k] = mean(x, y) + (swell(x, y) - .5) * 26 * ease(off / 7), pond[k] = -9;
    const frayed = rag(x, y) - .5;
    let tint = (dull(x, y) - .5) * 7 + (dry(x, y) - .5) * 4.4 + frayed * 1.3;
    for (const [a, b, r, much] of by.get(key(x, y)) ?? []) { const d = hypot(x - a, y - b) / r + frayed * .9; if (d < 1) tint += much * min(1, (1 - d) * 2.2); }
    if (near.has(key(x, y))) { let d = 9; for (const [a, b] of near.get(key(x, y))) d = min(d, hypot(x - a, y - b)); if (d < 1.1) tint += (.7 - tint) * .55 * (1.1 - d); }  // trodden along the path
    tint = max(-3, min(2.7, tint));
    const silt = ease(dam / 5), deep = 1.5 - wet[k] + frayed * 1.1;  // the river silts up towards a place in its way
    green[k] = deep > 0 && dam > .3 ? BED - .3 - min(4, deep * 2.2) * silt : tint;
  }
  return more;
}
// Points by the square of 2 tiles they're in or next to, so that only a few are asked for each spot.
const key = (x, y) => floor(x / 2) * 1e5 + floor(y / 2);
function squares(points, reach) {
  const out = new Map();
  for (const p of points) {
    const at = p.at ?? p, seen = new Set(reach ? [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => key(at[0] + a * reach, at[1] + b * reach)) : [key(at[0], at[1])]);
    for (const k of seen) out.has(k) ? out.get(k).push(p.of ?? p) : out.set(k, [p.of ?? p]);
  }
  return out;
}
const cover = of => { const out = [], [x, y, r] = of, R = r * 1.5; for (let a = floor((x - R) / 2) * 2 + 1; a <= x + R + 2; a += 2) for (let b = floor((y - R) / 2) * 2 + 1; b <= y + R + 2; b += 2) out.push({at: [a, b], of}); return out; };
// From the way into every place round it to where the wagons stop, and there onto the road.
function tracks({stops}, cities) {
  return cities.flatMap(c => {
    const stop = stops.find(s => s.key === c.key);
    if (!stop) return [];
    const [a, b] = way(c), from = atan2(b, a), to = atan2(stop.y - c.y, stop.x - c.x), turn = atan2(sin(to - from), cos(to - from)), r = max(hypot(a, b), c.ext) + .9, line = [[c.x + a, c.y + b]];
    const n = ceil(Math.abs(turn) * r / .5) || 1;
    for (let k = 0; k <= n; k++) { const t = from + turn * k / n; line.push([c.x + cos(t) * r, c.y + sin(t) * r]); }
    line.push([stop.x, stop.y]);
    const out = [];
    for (let k = 1; k < line.length; k++) { const [p, q] = line[k - 1], [u, v] = line[k], m = max(1, ceil(hypot(u - p, v - q) / .12)); for (let i = 0; i < m; i++) out.push([p + (u - p) * i / m, q + (v - q) * i / m]); }
    for (let k = 0; k < 6; k++) for (let i = 2; i < out.length - 2; i++) out[i] = [0, 1].map(e => (out[i - 2][e] + out[i][e] * 2 + out[i + 2][e]) / 4);
    return [{key: c.key, line: out}];
  });
}
// What stands out there: the dead city at the back, a motorway that fell, suburbs that burnt down, ridges of boulders, a line of pylons, and wrecks and dead trees all over.
const size = name => WHERE[`ws-m-${name}`];
function wilds({W, H, tile, at, edge, field}, {clear, wet}, {line, stops}, cities) {
  const r = rng('waste wilds'), area = W * H / 1e6, far = line.filter((_, n) => n % 6 === 0), wild = [], burnt = [], boxes = [];
  const road = [...far, ...stops.map(s => [s.x, s.y])].map(([x, y]) => at(x, y)), tall = cities.map(c => [...at(c.x, c.y), c.ext * 22.6, c.up ?? c.ext * 14, c.ext * 11.3]);
  const span = hills('waste rim', 3);
  // Whether a picture with its foot at u, v hides no place, path or other picture, and is hidden by none. `loose` ones may stand partly before one another.
  const fits = (u, v, name, {loose = 0, rim = .55, room = 1.1} = {}) => {
    const [, , w, h, ax, ay] = size(name), l = u - ax, t = v - ay, R = l + w, b = t + h, [x, y] = tile(u, v);
    if (l < 30 || t < 20 || R > W - 30 || b > H - 20 || edge(u, v) < rim || edge(l + 20, v) < rim * .5 || edge(R - 20, v) < rim * .5 || field(clear, u, v) < max(room, w / 45 + .6) || field(wet, u, v) < w / 45 + 1.7) return false;
    if (road.some(([a, c]) => a > l - 16 && a < R + 16 && c > t - 6 && c < b + 14)) return false;
    if (tall.some(([a, c, wide, up, down]) => R > a - wide - 6 && l < a + wide + 6 && b > c - up - 18 && t < c + down + 8)) return false;
    return !boxes.some(([l2, t2, R2, b2]) => R > l2 + loose && l < R2 - loose && b > t2 + loose && t < b2 - loose);
  };
  const add = (u, v, name, how) => {
    u = round(u), v = round(v);
    if (!fits(u, v, name, how)) return false;
    const [, , w, h, ax, ay] = size(name), [x, y] = tile(u, v);
    return wild.push({u, v, x, y, name: `ws-m-${name}`}), boxes.push([u - ax, v - ay, u - ax + w, v - ay + h]), burnt.push([x, y, max(.8, w / 45), how?.soot ?? 0]), true;
  };
  const seek = (many, name, how = {}, near = () => true, tries = 500) => { for (let n = 0, k = 0; n < tries && k < many; n++) { const u = r() * W, v = r() * H; if (near(u / W, v / H) && add(u, v, typeof name === 'function' ? name(k) : name, how)) k++; } };
  // The motorway first, as it's the longest: pieces one after another, with what fell between them. A piece that would hide something is one that's gone.
  const DECKS = ['deck1', 'deck0', 'deck1', 'deck2', 'deck0'];
  let best = null;
  for (let n = 0; n < 160; n++) {
    let u = W * (.08 + r() * .5), v = H * (.1 + r() * .32), had = [];
    for (const name of DECKS) { const w = size(name)[2]; u += w / 2, v += w * .185; if (fits(u, v, name)) had.push([u, v, name]); u += w / 2 + 6, v += w * .185 + 3; }
    const score = had.reduce((a, [, , name]) => a + size(name)[2], 0);
    if (!best || score > best.score) best = {score, had};
  }
  for (const [u, v, name] of best.had) add(u, v, name, {soot: -1});
  // The dead city stands close together, some way into the haze at the back.
  const [cu, side] = [.5 + r() * .22, r() < .5 ? -1 : 1];
  for (let n = 0, k = 0; n < 700 && k < 9 + area * 3; n++) { const u = W * (cu + side * (r() - .3) * .42), v = H * (.13 + r() * .14); if (add(u, v, `tower${floor(r() * 8)}`, {loose: 46, rim: .3, room: 2, soot: -2.4})) k++; }
  // Suburbs, a few houses each, in rows.
  for (let k = 0, n = 0; k < round(2 + area * 1.9) && n < 260; n++) {
    const u = W * (.1 + r() * .8), v = H * (.2 + r() * .68), many = 3 + floor(r() * 3), first = floor(r() * 9);
    let had = 0;
    for (let i = 0; i < 6 && had < many; i++) had += add(u + ((i % 3) - (i / 3 | 0)) * 92 + r() * 16, v + ((i % 3) + (i / 3 | 0)) * 46 + r() * 10, `ruin${(first + i * 4) % 9}`, {loose: 22, soot: -2.7});
    if (had) k++;
  }
  seek(1, 'dish', {soot: -1}, (u, v) => v < .5), seek(1, 'tank', {soot: -.6});
  seek(round(1 + area * .4), 'crag'), seek(round(1 + area * .5), 'ridge'), seek(round(2 + area * .7), 'heap');
  // Pylons go in a line, and some have fallen.
  for (let n = 0, k = 0; n < 200 && k < 2; n++) {
    const u = W * (.05 + r() * .6), v = H * (.2 + r() * .7), dv = (r() < .5 ? -1 : 1) * 62, all = Array.from({length: 5}, (_, i) => [u + i * 164, v + i * dv, r() < .3 ? 'fallen' : 'pylon']).filter(p => fits(...p));
    if (all.length > 3) all.forEach(p => add(...p)), k++;
  }
  seek(round(4 + area * 3.4), k => ['bus', 'car0', 'car1', 'tyres', 'board', 'rubble'][k % 6], {soot: -1.3, room: .6}), seek(round(1 + area), 'bones', {}), seek(round(1 + area), 'fence', {});
  seek(round(20 + area * 18), () => r() < .14 ? 'stump' : `dead${floor(r() * 4)}`, {room: .5, rim: .2}, (u, v) => span(u * W / 60, v * H / 40) > .46, 1500);
  return {pits: [], wild, burnt: burnt.filter(b => b[3])};
}

// ---------- its colours ----------

const hex = list => list.map(rgb);
// The ride still has these.
export const GROUND = hex([0x6f654c, 0x807558, 0x918666]), DRY = hex([0x6c643e, 0x80774b]), SAND = hex([0xa3936c, 0xb3a37c]);
const SOIL = hex([0x3f362c, 0x51463a, 0x64573f, 0x766649, 0x867654, 0x958560]), RIVER = hex([0x4e4431, 0x4a4f33, 0x5d6440]);
const INKS = [...SOIL, ...RIVER], LEVELS = [-2, -1.1, -.2, 1, 2];
const least = (tint, soft) => { let n = 0; while (n < 5 && tint > LEVELS[n] + soft) n++; return n; };
// Grit: a dot here and there that's a step darker or lighter, some of them two or three side by side.
const hash = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function pick(deep, tint, i, v, b, crop, face, j) {
  if (tint < BED) return tint < BED - 1.5 - (b - .5) * .3 ? tint < BED - 2.4 - (b - .5) * .8 && hash(i >> 4, v) < .35 ? 8 : 7 : 6;
  const n = least(tint, (b - .5) * .34), grit = hash(i >> 1, v), much = hash(i >> 4, v >> 3);
  if (grit < .012 + much * .05) return max(0, n - 1);
  if (grit > .985) return min(5, n + 1);
  return n;
}
export const coarse = (deep, tint) => tint < BED ? tint < BED - 1.5 ? 7 : 6 : least(tint, 0);

// ---------- the path ----------

// There's none: only where wagons have gone for two hundred years. Two faint ruts, worn away in places, in the colour of the ground they're in, a step darker.
const RUT = .23;
const worn = (n, side) => hash(floor(n / 7) + 5000, side) > .2;
// The tracks to the places, on the flat map: the same ruts, fainter.
function* streets(land, take) {
  const {W, H, dot, tracks: all = []} = land, flat = take(Uint8Array, W * H);
  for (const {line} of all) {
    line.forEach(([x, y], n) => {
      const [p, q] = line[max(0, n - 2)], [g, h] = line[min(line.length - 1, n + 2)], long = hypot(g - p, h - q) || 1;
      for (const side of [-1, 1]) {
        if (hash(floor(n / 6), side + 9) < .35) continue;
        const [u, v] = dot(x - (h - q) / long * RUT * side, y + (g - p) / long * RUT * side), k = (v & ~1) * W + (u & ~1);
        if (u > 1 && v > 1 && u < W - 2 && v < H - 2) flat[k] = flat[k + 1] = flat[k + W] = flat[k + W + 1] = 11;
      }
    });
    yield;
  }
  return flat;
}
// It takes the place of the railway. Where it goes through the river's bed there are planks across.
function* railway(land, {spot, glow, pack}) {
  const {field, over, run, line, green} = land, N = line.length, inks = INKS.map(pack), [PLANK, GAP] = [0x6e5a41, 0x3e2f23].map(h => pack(rgb(h)));
  const dab = (u, v, ink, q) => { const x = u & ~1, y = v & ~1; spot(x, y, ink, q), spot(x + 1, y, ink, q), spot(x, y + 1, ink, q), spot(x + 1, y + 1, ink, q); };
  for (let n = 0; n < N; n++) {
    const [mu, mv] = over(n, 0), kind = coarse(-9, field(green, mu, mv)), up = run[n];
    if (kind > 6) {
      for (let w = -.44; w <= .44; w += .05) { const [u, v] = over(n, w); dab(round(u), round(v - up), n % 3 ? PLANK : GAP, field(glow, u, v)); }
      continue;
    }
    for (const side of [-1, 1]) {
      if (!worn(n, side)) continue;
      const [u, v] = over(n, RUT * side);
      dab(round(u), round(v - up), inks[kind > 5 ? 0 : max(0, kind - 1)], field(glow, u, v));
    }
    // Trodden between them, a dot here and there.
    if (kind < 6 && hash(n, 77) < .3) { const [u, v] = over(n, (hash(n, 78) - .5) * .7); dab(round(u), round(v - up), inks[min(5, kind + 1)], field(glow, u, v)); }
    if (n % 256 === 0) yield;
  }
}

// What stands and lies out there.
function* scatter(land) {
  const {pits = [], wild = [], field, rise} = land;
  yield;
  return [...pits, ...wild].map(({u, v, name}) => [u, v, name, field(rise, u, v)]);
}

export const towns = {across: 26, down: 26, gap: 2, level: [10, 14], plan: null, hut: false};
export const land = {...meadow.land, shape: lie, shore: false, lift: 4, sunk: 0, cut: false, river: true, fields: false, bores: () => [], bare: null, tree: () => null};
export const paint = {
  ...meadow.paint, inks: INKS, pick, coarse, quick: null, lights: [.86, .91, .96, 1, 1.03, 1.06, 1.08],
  paving: [[0x6f654c, 0x807558, 0x5d5440, 0x565b60, 0x8d8778], [0x6f654c, 0x807558, 0x5d5440, 0x6c7174, 0xb3a37c]], dirt: 0x5d5039,
  crops: [[0x546638, 0x697d44], [0x80774b, 0x958b5b], [0x40502d, 0x546638], [0x6d584c, 0x54423a]].map(hex), grass: hex([0x595233, 0x6c643e, 0x80774b, 0x958b5b]), water: hex([0x33668f, 0x5b93b6, 0x94c3d6]),
  scatter, grows: Object.keys(WHERE).filter(name => name.startsWith('ws-m-') && !/-(on|calm|red|off)$/.test(name)),
  over: null, streets, lamps: false, railway,
};
