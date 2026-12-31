// Where the wasteland's places are, how its land lies and how the map is painted: wide, dull, nearly even ground, a river that has dried up, tracks of sand, and the old road.
import {hills, rgb, rng} from '../../ground.js';
import * as meadow from '../meadow/land.js';
import {way} from './places.js';

const {atan2, ceil, cos, floor, hypot, max, min, PI, round, sin} = Math;
const ease = t => { const v = max(0, min(1, t)); return v * v * (3 - 2 * v); };

// ---------- the lie of it ----------

// `green` says what kind of ground a spot is: dry grass below -.6, bare round 0, a darker bare above that, and from 2.5 on the bed of the river, whose middle is at 4. Grass and dark ground
// are on either side of the bare, so that neither has a rim of the other.
const GRASS = -.6, BED = 2.5;
export function lie(g, {clear, rise, pond, green, wet, mean}, {rail, cities}) {
  const {cells, X, Y} = g, swell = hills('waste swells', 15), dull = hills('waste ground', 9), dry = hills('waste grass', 8);
  const all = cities.map(c => [c.x, c.y, c.ext + 1.5, /^(shelter|shanty)$/.test(c.kind) ? 0 : c.ext + .4]);  // and how far the river's bed keeps from its middle: only a fence or a wall stops it
  for (let k = 0; k < cells; k++) {
    const x = X[k], y = Y[k];
    let off = 9, dam = 9;
    for (const [a, b, r, w] of all) { const d = hypot(x - a, y - b); off = min(off, d - r), w && (dam = min(dam, d - w)); }  // it's level under a place
    const free = ease(off / 7);
    rise[k] = mean(x, y) + (swell(x, y) - .5) * 26 * free, pond[k] = -9;
    const silt = ease(dam / 5);  // it silts up towards a place in its way
    green[k] = wet[k] < .95 && dam > .2 ? 4 - max(0, wet[k]) - 1.9 * (1 - silt) : min(1.1, max(0, (.42 - dull(x, y)) * 9)) - min(1.6, max(0, (dry(x, y) - .58) * 16));
  }
  return {...wilds(g, {clear, wet}, rail, cities), tracks: tracks(rail, cities)};
}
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
// What lies and stands out there, few things and far apart: ridges, glowing craters toward one corner, wrecks, and small scenes to come upon.
function wilds({W, H, tile, at, edge, field}, {clear, wet}, {line, stops}, cities) {
  const r = rng('waste wilds'), taken = [], area = W * H / 1e6, far = line.filter((_, n) => n % 8 === 0);
  const free = (x, y, room) => taken.every(([u, v, d]) => hypot(x - u, y - v) > d + room) && cities.every(c => hypot(c.x - x, c.y - y) > c.ext + room + .8) && far.every(([u, v]) => hypot(u - x, v - y) > room + 1.2);
  // What stands on the map as [u, v, how far to either side, how far up, how far down], and whether something `wide` and `high` at u, v would hide a place, the road or a small scene, or be
  // hidden itself.
  const road = [...far, ...stops.map(s => [s.x, s.y])].map(([x, y]) => at(x, y)), tall = cities.map(c => [...at(c.x, c.y), c.ext * 17, c.kind === 'shelter' ? 230 + c.size * 26 : c.ext * 9, c.ext * 11.4 + 8]);
  const open = (u, v, wide, high) => !(high > 40 && road.some(([a, b]) => Math.abs(a - u) < wide + 14 && b < v + 12 && b > v - high - 10)) && !tall.some(([a, b, w, h, down]) => Math.abs(a - u) < w + wide && v > b - h && v - high < b + down);
  const seek = (many, room, what, near = () => true, tries = 900, rim = .15, wide = 12, high = 30) => {
    const out = [];
    for (let n = 0; n < tries && out.length < many; n++) {
      const u = r() * W, v = r() * H, [x, y] = tile(u, v);
      if (edge(u, v) < rim || field(clear, u, v) < room || field(wet, u, v) < room * .7 + .8 || !near(u / W, v / H) || !free(x, y, room) || !open(u, v, wide, high)) continue;
      taken.push([x, y, room]), out.push({u: round(u), v: round(v), x, y, name: typeof what === 'function' ? what(out.length) : what});
    }
    return out;
  };
  // The small scenes first, on open ground of their own, which nothing tall may stand before.
  const scenes = seek(6, 2.6, n => ['ws-saucer', 'ws-lovers', 'ws-gnomes', 'ws-drive', 'ws-deckchair', 'ws-stargazer'][n], () => true, 1400, .7, 30, 40);
  for (const p of scenes) road.push([p.u, p.v], [p.u - 26, p.v - 20], [p.u + 26, p.v - 20]);
  const peaks = seek(round(3 + area * 3), 5.6, () => `ws-peak${floor(r() * 5)}`, (u, v) => v < .42 || u < .2 || r() < .12, 1600, .8, 100, 210);
  const pits = [...seek(round(1 + area * .8), 2.6, 'ws-pit2', (u, v) => u > .6 && v > .4), ...seek(round(2 + area * 2), 1.7, () => `ws-pit${floor(r() * 2)}`, (u, v) => u > .6 && v > .35 || r() < .06)];
  const wrecks = seek(round(2 + area * 1.6), 1.2, () => `ws-wreck${floor(r() * 3)}`), pylons = seek(round(3 + area * 2), 1.4, 'ws-pylon', () => true, 900, .3, 20, 100), barrels = seek(round(2 + area), .8, () => `ws-barrel${floor(r() * 2)}`);
  const trees = seek(round(10 + area * 11), .9, () => r() < .28 ? `ws-autumn${floor(r() * 2)}` : `ws-dead${floor(r() * 4)}`, () => true, 1800, .15, 16, 54);
  return {pits, wild: [...peaks, ...scenes, ...wrecks, ...pylons, ...barrels, ...trees]};
}

// ---------- its colours ----------

const hex = list => list.map(rgb);
export const GROUND = hex([0x6f654c, 0x807558, 0x918666]), DRY = hex([0x6c643e, 0x80774b]), SAND = hex([0xa3936c, 0xb3a37c]);
const INKS = [...GROUND, ...DRY, ...SAND];
export function pick(deep, tint, i, v, b) {
  if (tint > 1.3) return tint < BED + .5 && b > (tint - 1.6) / 1.4 ? 1 : tint > 3.25 + (b - .5) * .12 ? 6 : 5;
  if (tint < GRASS - b * .3) return 4;
  return tint > .1 + b * .35 ? 0 : 1;
}
export const coarse = (deep, tint) => tint > BED ? 6 : tint < GRASS - .15 ? 4 : tint > .28 ? 0 : 1;

// ---------- the road ----------

const ROAD = .6, LANE = .3;  // how far the road and a track reach to either side, in tiles
// The tracks, on the flat map. There are no streets.
function* streets(land, take, {box}) {
  const {W, H, dot, tracks: all = []} = land, flat = take(Uint8Array, W * H);
  for (const {line} of all) {
    for (const [x, y] of line) {
      const [u, v] = dot(x, y), a = LANE * 22;
      for (let j = -a / 2; j <= a / 2; j += 1) { const w = Math.sqrt(max(0, 1 - (j / a * 2) ** 2)) * a; for (let i = round(u - w); i < u + w; i++) { const q = round(v + j) * W + i; if (i >= 0 && i < W && q >= 0 && q < W * H) flat[q] = 11; } }
    }
    yield;
  }
  return flat;
}
// The old road: grey, cracked, with a worn yellow line down its middle, and bits of it gone at the edges. It takes the place of the railway.
function* railway(land, {spot, glow, pack, grain}) {
  const {field, over, run, line} = land, N = line.length, ink = h => pack(rgb(h)), [TAR, OLD, EDGE, SIDE, YELLOW, CRACK] = [0x6c7174, 0x62676b, 0x858a89, 0x41454b, 0xcab07a, 0x565b60].map(ink), r = rng('waste road');
  const gone = Array.from({length: N}, () => [r() < .1 ? r() * .2 : 0, r() < .1 ? r() * .2 : 0]), split = Array.from({length: N}, (_, n) => n % 26 === 0 && r() < .5);
  const at = (n, w) => { const m = floor(n), f = n - m, [a, b] = over(m, w), [c, d] = over(m + 1, w), i = (m % N + N) % N, j = (i + 1) % N; return [a + (c - a) * f, b + (d - b) * f - run[i] - (run[j] - run[i]) * f]; };
  for (let n = 0; n < N; n += .5) {
    const m = floor(n), near = [gone[floor(m / 3) * 3], gone[(floor(m / 3) * 3 + 3) % N]], f = (m % 3) / 3, from = -ROAD + near[0][0] * (1 - f) + (near[1] ?? near[0])[0] * f, to = ROAD - near[0][1] * (1 - f) - (near[1] ?? near[0])[1] * f;
    for (let w = from; w <= to; w += .035) {
      const [u, v] = at(n, w), x = round(u), y = round(v), rim = w < from + .07 || w > to - .07, dash = Math.abs(w) < .035 && m % 14 < 8, q = field(glow, u, v);
      const colour = dash ? YELLOW : rim ? EDGE : split[m] && Math.abs(w) < .45 ? CRACK : floor(m / 40) % 5 === 2 ? OLD : TAR;
      spot(x, y, colour, q), spot(x + 1, y, colour, q);
    }
    if (n % 256 === 0) yield;
  }
  // The side of it that faces us lies a little higher than the ground.
  for (let n = 0; n < N; n += .5) {
    const m = floor(n), w = over(m, ROAD)[1] >= over(m, -ROAD)[1] ? ROAD : -ROAD;
    if (gone[floor(m / 3) * 3][w > 0 ? 1 : 0]) continue;
    const [u, v] = at(n, w), q = field(glow, u, v);
    for (let k = 1; k < 3; k++) spot(round(u), round(v) + k, SIDE, q), spot(round(u) + 1, round(v) + k, SIDE, q);
  }
}

// What grows and lies out there, and the craters, which are flat enough to be drawn with it.
function* scatter(land) {
  const {pits = [], wild = [], field, rise} = land;
  yield;
  return [...pits, ...wild].map(({u, v, name}) => [u, v, name, field(rise, u, v)]);
}

export const towns = {across: 26, down: 26, gap: 2, level: [10, 14], plan: null, hut: false};
export const land = {...meadow.land, shape: lie, shore: false, lift: 4, sunk: 0, cut: false, river: true, fields: false, bores: () => [], bare: null, tree: () => null};
export const paint = {
  ...meadow.paint, inks: INKS, pick, coarse, quick: null, lights: [.88, .92, .96, 1, 1.03, 1.05, 1.07],
  paving: [[0x6f654c, 0x807558, 0x5d5440, 0x565b60, 0x8d8778], [0x6f654c, 0x807558, 0x5d5440, 0x6c7174, 0xb3a37c]], dirt: 0xa3936c,
  crops: [[0x546638, 0x697d44], [0x80774b, 0x958b5b], [0x40502d, 0x546638], [0x6d584c, 0x54423a]].map(hex), grass: hex([0x595233, 0x6c643e, 0x80774b, 0x958b5b]), water: hex([0x33668f, 0x5b93b6, 0x94c3d6]),
  scatter, grows: [...[0, 1, 2, 3, 4].map(n => `ws-peak${n}`), ...[0, 1, 2].flatMap(n => [`ws-pit${n}`, `ws-wreck${n}`]), ...[0, 1, 2, 3].map(n => `ws-dead${n}`), 'ws-autumn0', 'ws-autumn1', 'ws-pylon', 'ws-barrel0', 'ws-barrel1', 'ws-saucer', 'ws-lovers', 'ws-gnomes', 'ws-drive', 'ws-deckchair', 'ws-stargazer'],
  over: null, streets, lamps: false, railway,
};
