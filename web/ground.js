// The lie of the land under the map: how high it is, where the water and the fields are, and how high the railway runs.
// It's worked out for every cell of 8 by 8 pixels, and what lies between them is evened out.
import {dice} from './traffic.js';

export const CELL = 8;
export const rgb = h => [h >> 16, h >> 8 & 255, h & 255];
export const STAGE = rgb(0x15111d);  // the dark around the map, which everything fades into
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);  // for a square of 4 by 4 pixels, to mix two colours in a pattern of dots
export const thin = (line, n) => line.filter((_, k) => k % n === 0);
const ease = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };

// Dice that always fall the same way for the same seed.
export function rng(seed) {
  let s = Math.floor(dice(seed) * 2147483645) + 1;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
// Smooth random hills, from 0 to 1. `size` is how far apart they are.
export function hills(seed, size) {
  const N = 64, at = Float32Array.from({length: N * N}, rng(seed)), soft = t => t * t * (3 - 2 * t);
  const one = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = soft(x - i), v = soft(y - j), a = i & 63, b = j & 63, c = a + 1 & 63, d = b + 1 & 63;
    return (at[b * N + a] * (1 - u) + at[b * N + c] * u) * (1 - v) + (at[d * N + a] * (1 - u) + at[d * N + c] * u) * v;
  };
  return (x, y) => one(x / size + 9.3, y / size + 4.1) * .66 + one(x / size * 2.3, y / size * 2.3) * .34;
}

// Smooth random patches in a square of 256 that fits against itself on all sides, with every value from 0 to 1 as common as any other. `tiled` says where in it x, y is.
export const tiled = (x, y) => (y & 255) << 8 | x & 255;
let kept = null;
export function patches() {
  if (kept) return kept;
  const N = 256, r = rng('patches'), sum = new Float32Array(N * N), soft = t => t * t * (3 - 2 * t);
  for (const [n, weight] of [[4, .42], [9, .3], [21, .18], [48, .1]]) {
    const at = Float32Array.from({length: n * n}, r);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x * n / N, v = y * n / N, i = Math.floor(u), j = Math.floor(v), a = soft(u - i), b = soft(v - j), c = (i + 1) % n, d = (j + 1) % n;
      sum[y * N + x] += weight * ((at[j * n + i] * (1 - a) + at[j * n + c] * a) * (1 - b) + (at[d * n + i] * (1 - a) + at[d * n + c] * a) * b);
    }
  }
  const below = new Uint32Array(4097);  // how many are lower than each value, in 4096 steps
  for (const v of sum) below[Math.floor(v * 4096) + 1]++;
  for (let n = 1; n < 4097; n++) below[n] += below[n - 1];
  return kept = sum.map(v => below[Math.floor(v * 4096)] / N / N);
}

// The cells, and the ways between tiles, pixels and cells.
function grid([left, top, right, bottom], [ox, oy]) {
  const W = right - left & ~1, H = bottom - top & ~1, cols = Math.ceil(W / CELL) + 2, rows = Math.ceil(H / CELL) + 2, cells = cols * rows;
  const tile = (px, py) => { const a = (px + left - ox) / 16, b = (py + top - oy) / 8; return [(a + b) / 2, (b - a) / 2]; };
  const at = (x, y) => [(x - y) * 16 + ox - left, (x + y) * 8 + oy - top], dot = (x, y) => at(x, y).map(Math.round);
  const rim = (px, py) => (((px - W / 2) / (W / 2)) ** 4 + ((py - H / 2) / (H / 2)) ** 4) ** .25;  // 1 at the edge of the map, and nearly square
  const edge = (px, py) => ease((1 - rim(px, py)) / .3);  // how much of the world is left: 1 in the middle, 0 at the edge
  // What a value per cell comes to at a pixel.
  const field = (f, px, py) => {
    const u = Math.max(0, Math.min(W, px)) / CELL, v = Math.max(0, Math.min(H, py)) / CELL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * cols + i;
    return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + cols] * (1 - a) + f[k + cols + 1] * a) * b;
  };
  const X = new Float32Array(cells), Y = new Float32Array(cells);
  for (let k = 0; k < cells; k++) [X[k], Y[k]] = tile(k % cols * CELL, Math.floor(k / cols) * CELL);
  return {W, H, cols, rows, cells, X, Y, tile, at, dot, rim, edge, field};
}

// How far every cell is from the nearest of these things, in tiles, and which that is. Every cell asks its neighbours what's nearest to them.
// A thing is [x, y, how far around it still counts as it].
function nearest({cols, rows, cells, X, Y, at}, things) {
  const far = new Float32Array(cells).fill(99), who = new Int32Array(cells).fill(-1);
  const ask = (k, n) => {
    if (n < 0 || n === who[k]) return;
    const o = things[n], d = Math.hypot(X[k] - o[0], Y[k] - o[1]) - o[2];
    if (d < far[k]) far[k] = d, who[k] = n;
  };
  const look = (i, j, di, dj) => { if (i + di >= 0 && i + di < cols && j + dj >= 0 && j + dj < rows) ask(j * cols + i, who[(j + dj) * cols + i + di]); };
  things.forEach(([x, y], n) => {
    const [i, j] = at(x, y).map(v => Math.round(v / CELL));
    if (i >= 0 && j >= 0 && i < cols && j < rows) ask(j * cols + i, n);
  });
  for (let j = 0; j < rows; j++) {  // down the map and up again, every row both ways
    for (let i = 0; i < cols; i++) look(i, j, -1, 0), look(i, j, 0, -1), look(i, j, -1, -1), look(i, j, 1, -1);
    for (let i = cols - 2; i >= 0; i--) look(i, j, 1, 0);
  }
  for (let j = rows - 1; j >= 0; j--) {
    for (let i = cols - 1; i >= 0; i--) look(i, j, 1, 0), look(i, j, 0, 1), look(i, j, -1, 1), look(i, j, 1, 1);
    for (let i = 1; i < cols; i++) look(i, j, -1, 0);
  }
  return {far, who};
}

// How high the railway runs. It climbs gently: where the land drops away or there's water it's on a bridge, and where the land is in the way it's in a cutting.
function grade({at, field}, {line, step, stops, bores}, rise, pond) {
  const N = line.length, near = (n, m) => { const d = Math.abs(n - m) % N; return Math.min(d, N - d); };
  // The pixel at `w` tiles to the side of a point of the line.
  const over = (n, w) => {
    const [x, y] = line[(n + N) % N], [a, b] = line[(n + 2) % N], [c, d] = line[(n + N - 2) % N], l = Math.hypot(a - c, b - d) || 1;
    return at(x - (b - d) / l * w, y + (a - c) / l * w);
  };
  const mean = (f, n, r) => { let t = 0; for (let k = -r; k <= r; k++) t += f[(n + k + N) % N]; return t / (2 * r + 1); };
  const natural = Float32Array.from(line, (_, n) => field(rise, ...over(n, 0)));
  const sea = Uint8Array.from(line, (_, n) => +[-1.2, -.5, 0, .5, 1.2].some(w => field(pond, ...over(n, w)) > -.35));
  const bored = Uint8Array.from(line, (_, n) => +bores.some(b => ((n - b.from) % N + N) % N <= b.to - b.from));
  const stop = stops.map(t => Math.round(t.at / step) % N);

  const pins = new Map();  // points whose height is set. The line runs evenly from one to the next
  for (let n = 0; n < N; n += 60) pins.set(n, mean(natural, n, 40));
  for (let n = 0; n < N; n++) if (sea[n] && !sea[(n + N - 1) % N]) {  // well above the water, from bank to bank
    let m = n;
    while (sea[m % N] && m - n < N) m++;
    const z = Math.max(natural[(n + N - 6) % N], natural[(m + 6) % N]) + 5;
    for (let k = n; k <= m; k += 8) pins.set(k % N, z);
  }
  for (const b of bores) {
    const z = field(rise, ...at(b.x, b.y));
    for (let k = b.from; k <= b.to; k += 10) pins.set((k + N) % N, z);
  }
  for (const n of [...pins.keys()]) if (stop.some(t => near(n, t) < 44)) pins.delete(n);
  for (const t of stop) for (let k = -24; k <= 24; k += 12) pins.set((t + k + N) % N, natural[t]);
  const list = [...pins].sort((a, b) => a[0] - b[0]), rough = new Float32Array(N);
  list.forEach(([n, z], k) => {
    const [m, y] = list[(k + 1) % list.length], d = (m - n + N) % N || N;
    for (let i = 0; i < d; i++) rough[(n + i) % N] = z + (y - z) * i / d;
  });
  const run = Float32Array.from(rough, (_, n) => mean(rough, n, 12));

  const high = Uint8Array.from(line, (_, n) => +(!bored[n] && !stop.some(t => near(n, t) < 26) && (sea[n] || run[n] - natural[n] > 7)));
  const spans = [], bridge = new Uint8Array(N);  // bridges, as [from, to]. A short dip between two of them is one bridge
  for (let n = 0; n < N; n++) if (high[n] && !high[(n + N - 1) % N]) {
    let m = n;
    while (m - n < N && [0, 1, 2, 3, 4, 5, 6, 7, 8].some(g => high[(m + g) % N])) m++;
    if (m - n > 9) spans.push([n - 5, m + 5]);
  }
  for (const [a, b] of spans) for (let n = a; n <= b; n++) bridge[(n + N) % N] = 1;
  return {over, natural, run, bored, spans, bridge};
}

// Fields lie at any angle, where there's room and the land is close to level. Under them it's made quite level.
function plough({W, H, cols, rows, X, Y, tile, at, edge, field}, rise, clear, wet) {
  const r = rng('fields'), fields = [], CROPS = 4;
  for (let tries = 0; tries < 900 && fields.length < 16; tries++) {
    const px = r() * W, py = r() * H, [x, y] = tile(px, py), long = 2.6 + r() * 2.4, wide = 1.8 + r() * 1.6, turn = r() * Math.PI, crop = Math.floor(r() * CROPS);
    const size = Math.hypot(long, wide), room = field(clear, px, py), c = Math.cos(turn), s = Math.sin(turn);
    if (room < size * .85 || room > size + 7 || field(wet, px, py) < size || edge(px, py) < .4) continue;
    if (fields.some(f => Math.hypot(f.x - x, f.y - y) < f.near * .72 + size * .72)) continue;
    const under = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => field(rise, ...at(x + a * long * c - b * wide * s, y + a * long * s + b * wide * c)));
    if (Math.max(...under) - Math.min(...under) > 13) continue;
    const level = under.reduce((a, b) => a + b) / under.length, reach = size + 2.4;
    const [i0, j0] = [px - reach * 23, py - reach * 12].map(v => Math.max(0, Math.floor(v / CELL)));
    const i1 = Math.min(cols - 1, Math.ceil((px + reach * 23) / CELL)), j1 = Math.min(rows - 1, Math.ceil((py + reach * 12) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * cols + i, a = Math.abs((X[k] - x) * c + (Y[k] - y) * s) - long, b = Math.abs((Y[k] - y) * c - (X[k] - x) * s) - wide;
      rise[k] = level + (rise[k] - level) * ease((Math.hypot(Math.max(0, a), Math.max(0, b)) - .7) / 1.7);
    }
    fields.push({x, y, long, wide, near: size, crop, c, s, step: .5 + r() * .25});
  }
  return fields;
}

// The land of a map before anything is known but where its cities are: grass, with every city at its height. It looks like land to whoever draws it.
export function bare(area, origin, levels) {
  const g = grid(area, origin), {cells, X, Y} = g, tone = hills('meadow', 7), none = () => new Float32Array(cells);
  return {...g, rise: none(), clear: none(), pond: none().fill(-9), green: none().map((_, k) => tone(X[k], Y[k]) * 4.6 - .9), yards: [], streets: [], fields: [], spans: [], awake: new Set(),
    high: (x, y) => levels.reduce((p, q) => Math.hypot(x - q[0], y - q[1]) - q[2] < Math.hypot(x - p[0], y - p[1]) - p[2] ? q : p)[3], track: () => 0};
}

// Everything there is to know about the land of a map, in slices. `area` is [left, top, right, bottom] in the drawing's pixels, and `origin` where tile 0, 0 is.
// `yards` are the places built on, as [x, y, how far around], and `streets` are {points, mid: the city's middle, until: how far from it they're paved}.
// `rail` is {line, step, stops, bores}, with points `step` tiles apart, `river` an open line, and `levels` the cities' heights as [x, y, how far around, height].
export function* survey(area, origin, {yards, streets, rail, river, levels}) {
  const g = grid(area, origin), {cols, cells, X, Y, at, field} = g, {line, step, stops, bores} = rail, N = line.length;
  const {far: clear} = nearest(g, [...yards, ...streets.flatMap(s => thin(s.points, 6).map(([x, y]) => [x, y, .4])), ...bores.map(b => [b.x, b.y, b.r])]);
  yield;
  const {far: wet} = nearest(g, thin(river, 3));
  yield;

  // Every city stands on a level of its own, and the land runs smoothly from one to the next, with hills where nothing is built and a valley for the river.
  const rise = new Float32Array(cells), pond = new Float32Array(cells), green = new Float32Array(cells);  // pond: water where it's above 0
  const bump = hills('hills', 6), lake = hills('lakes', 13), tone = hills('meadow', 7);
  for (let k = 0; k < cells; k++) {
    if (k % 20000 === 19999) yield;
    const x = X[k], y = Y[k];
    let sum = 22 * .0006, all = .0006;
    for (const [a, b, r, z] of levels) {
      const e = Math.max(.35, Math.hypot(x - a, y - b) - r), w = 1 / (e * e * e);
      sum += z * w, all += w;
    }
    const valley = 20 * Math.exp(-((Math.max(0, wet[k]) / 2.4) ** 2)) * ease(clear[k] / 2);
    rise[k] = sum / all + (bump(x, y) - .3) * 66 * ease((clear[k] - .8) / 6) - valley;
    pond[k] = Math.max((.34 - lake(x, y)) * 9 - Math.max(0, 3 - clear[k]) * 1.2 - Math.max(0, rise[k] - 46) * .1, -wet[k] * 1.3);
    for (const t of stops) {  // no water by the platforms
      const e = Math.hypot(x - t.x, y - t.y);
      if (e < 6.5) pond[k] -= (6.5 - e) * 1.6;
    }
    green[k] = tone(x, y) * 4.6 - .9;
  }

  yield;
  // Next to the line the land is as high as the line, less and less so towards a bridge.
  const way = grade(g, rail, rise, pond), {run, bored, bridge} = way, track = nearest(g, line.map(([x, y]) => [x, y, 0]));
  const hold = Float32Array.from(bridge, (_, n) => {
    let d = 0;
    while (d < 14 && !bridge[(n + d) % N] && !bridge[(n - d + N) % N]) d++;
    return ease((d - 1) / 12);
  });
  for (let k = 0; k < cells; k++) {
    const n = track.who[k], d = track.far[k];
    if (n >= 0 && d < 3 && !bored[n]) rise[k] += (run[n] - rise[k]) * hold[n] * (1 - ease((d - .55) / 2.45));
    clear[k] = Math.min(clear[k], d - (n >= 0 && bridge[n] ? 1.9 : .6));
  }

  yield;
  const fields = plough(g, rise, clear, wet);
  return {...g, ...way, rise, pond, green, clear, wet, fields, yards, streets, line,
    high: (x, y) => field(rise, ...at(x, y)),  // of the ground at a tile, and of the track so many tiles along the line
    track: d => { const u = (d / step % N + N) % N, n = Math.floor(u), f = u - n; return run[n] * (1 - f) + run[(n + 1) % N] * f; }};
}
