// The lie of the land under the map: how high it is, where the water and the fields are, and how high the railway runs.
// It's worked out for every cell of 8 by 8 pixels, and what lies between them is evened out.
import {dice} from './dice.js';
import {fast, plain} from './fast.js';

export const CELL = 8;
export const rgb = h => [h >> 16, h >> 8 & 255, h & 255];
export const LUSH = 520769709;  // the dice for how green the ground is where. A number, as the name they had is a biome's now.
export const BANK = 8;  // how many pixels water lies below its banks
export const STAGE = rgb(0x15111d);  // the dark around the map, which everything fades into
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);  // for a square of 4 by 4 pixels, to mix two colours in a pattern of dots
// An empty canvas. A worker has no document to make one with.
export const sheetOf = (width, height) => typeof document === 'undefined' ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), {width, height});
// To draw on it. In a worker it's all done by the processor, or the pixels would have to be fetched back from the graphics card.
export const pen = canvas => canvas.getContext('2d', {willReadFrequently: typeof document === 'undefined'});
// Takes away what has been drawn over the map, on a canvas that shows `view` of it, where the land ends: it thins out over the last of it, as past that there's
// only black. In a city, where there's no such end, all of it stays.
const RIM = 260;  // pixels of the drawing
export function ashore(c, [l, t, r, b], {site, part, bounds}) {
  if (!site || !bounds) return;
  const k = (r - l) / (part[2] - part[0]), [x, y, x2, y2] = bounds.map(v => v * k), rim = RIM * k;
  c.save(), c.globalCompositeOperation = 'destination-out', c.globalAlpha = 1;
  // For each side of the land: the line past which all of it goes, the line within which it's whole, and what of the view that's about
  for (const [from, to, left, top, right, bottom] of [
    [[x, 0], [x + rim, 0], l, t, x + rim, b], [[x2, 0], [x2 - rim, 0], x2 - rim, t, r, b],
    [[0, y], [0, y + rim], l, t, r, y + rim], [[0, y2], [0, y2 - rim], l, y2 - rim, r, b],
  ]) {
    if (right <= left || bottom <= top) continue;
    const fade = c.createLinearGradient(...from, ...to);
    fade.addColorStop(0, '#000'), fade.addColorStop(1, 'rgba(0,0,0,0)'), c.fillStyle = fade, c.fillRect(left, top, right - left, bottom - top);
  }
  c.restore();
}
export const thin = (line, n) => line.filter((_, k) => k % n === 0);
const ease = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };

// Dice that always fall the same way for the same seed, which is a name, or the number to start from.
export function rng(seed) {
  let s = typeof seed === 'number' ? seed : Math.floor(dice(seed) * 2147483645) + 1;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
// Smooth random hills, from 0 to 1. `size` is how far apart they are.
export function hills(seed, size) {
  const N = 64, at = Float32Array.from({length: N * N}, rng(seed)), soft = t => t * t * (3 - 2 * t);
  const one = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = soft(x - i), v = soft(y - j), a = i & 63, b = j & 63, c = a + 1 & 63, d = b + 1 & 63;
    return (at[b * N + a] * (1 - u) + at[b * N + c] * u) * (1 - v) + (at[d * N + a] * (1 - u) + at[d * N + c] * u) * v;
  };
  return Object.assign((x, y) => one(x / size + 9.3, y / size + 4.1) * .66 + one(x / size * 2.3, y / size * 2.3) * .34, {at});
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
  const edge = (px, py) => { const u = (px - W / 2) / (W / 2), v = (py - H / 2) / (H / 2), q = u * u * u * u + v * v * v * v; return q < .24 ? 1 : ease((1 - rim(px, py)) / .3); };  // how much of the world is left: 1 in the middle, 0 at the edge
  // What a value per cell comes to at a pixel.
  const field = (f, px, py) => {
    const u = Math.max(0, Math.min(W, px)) / CELL, v = Math.max(0, Math.min(H, py)) / CELL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * cols + i;
    return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + cols] * (1 - a) + f[k + cols + 1] * a) * b;
  };
  const X = new Float32Array(cells), Y = new Float32Array(cells);
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0, b = (j * CELL + top - oy) / 8; i < cols; i++, k++) { const a = (i * CELL + left - ox) / 16; X[k] = (a + b) / 2, Y[k] = (b - a) / 2; }
  return {W, H, cols, rows, cells, X, Y, tile, at, dot, rim, edge, field};
}

// How far every cell is from the nearest of these things, in tiles, and which that is. Every cell asks its neighbours what's nearest to them.
// A thing is [x, y, how far around it still counts as it].
function nearest({cols, rows, cells, X, Y, at}, things, quick) {
  const take = quick?.take ?? plain, far = take(Float32Array, cells).fill(99), who = take(Int32Array, cells).fill(-1), [x, y, r] = [0, 1, 2].map(i => take(Float64Array, things.map(o => o[i])));
  const ask = (k, n) => {
    if (n < 0 || n === who[k]) return;
    const u = X[k] - x[n], v = Y[k] - y[n];
    if (Math.sqrt(u * u + v * v) - r[n] > far[k] + 1e-6) return;  // quicker than the exact one, and it's seldom any nearer
    const d = Math.hypot(u, v) - r[n];
    if (d < far[k]) far[k] = d, who[k] = n;
  };
  things.forEach(([x, y], n) => {
    const [i, j] = at(x, y).map(v => Math.round(v / CELL));
    if (i >= 0 && j >= 0 && i < cols && j < rows) ask(j * cols + i, n);
  });
  if (quick) {
    const all = quick.at(X, Y, x, y, r, far, who), BAND = 32;
    for (let j = 0; j < rows; j += BAND) quick.nearest(cols, j, Math.min(rows, j + BAND), rows, 0, ...all);
    for (let j = rows; j > 0; j -= BAND) quick.nearest(cols, Math.max(0, j - BAND), j, rows, 1, ...all);
    return {far, who};
  }
  for (let j = 0; j < rows; j++) {  // down the map and up again, every row both ways
    const row = j * cols, end = cols - 1;
    for (let i = 0, k = row; i < cols; i++, k++) {
      if (i) ask(k, who[k - 1]);
      if (!j) continue;
      ask(k, who[k - cols]);
      if (i) ask(k, who[k - cols - 1]);
      if (i < end) ask(k, who[k - cols + 1]);
    }
    for (let k = row + end - 1; k >= row; k--) ask(k, who[k + 1]);
  }
  for (let j = rows - 1; j >= 0; j--) {
    const row = j * cols, end = cols - 1;
    for (let i = end, k = row + end; i >= 0; i--, k--) {
      if (i < end) ask(k, who[k + 1]);
      if (j === rows - 1) continue;
      ask(k, who[k + cols]);
      if (i) ask(k, who[k + cols - 1]);
      if (i < end) ask(k, who[k + cols + 1]);
    }
    for (let k = row + 1; k <= row + end; k++) ask(k, who[k - 1]);
  }
  return {far, who};
}

// Cities stand on level ground: under their houses, streets and stations, and `PAD` tiles further. From there the land runs into what lies around it over
// `APRON` tiles. `pads` has the level and the paved spots of each, as [x, y, how far around]. Gives how far every cell is outside the nearest paving,
// and how high the ground is that belongs to it. Between two cities that's somewhere between their levels, so it runs from one to the other.
// On an island, which has a `shore`, it's at the sea by then, however near that is, and the sea doesn't come up to the paving.
const PAD = 1, APRON = 3, REACH = PAD + APRON + 1.5, MOAT = 1.2, STRAND = .8;  // water stays a `MOAT` away from it, and the sea a `STRAND` from the paving
function level({cols, rows, cells, X, Y, at}, pads, rise, shore) {
  const out = new Float32Array(cells).fill(REACH), sum = new Float64Array(cells), all = new Float64Array(cells), far = new Float32Array(cells).fill(REACH);
  for (const {level, spots} of pads) {
    let [l, t, r, b] = [cols, rows, -1, -1];
    for (const [x, y, wide] of spots) {
      const [u, v] = at(x, y).map(q => q / CELL), a = (wide + REACH) * 16 * Math.SQRT2 / CELL, most = (wide + REACH) ** 2;
      const i0 = Math.max(0, Math.ceil(u - a)), i1 = Math.min(cols - 1, Math.floor(u + a)), j0 = Math.max(0, Math.ceil(v - a / 2)), j1 = Math.min(rows - 1, Math.floor(v + a / 2));
      l = Math.min(l, i0), t = Math.min(t, j0), r = Math.max(r, i1), b = Math.max(b, j1);
      for (let j = j0; j <= j1; j++) for (let i = i0, k = j * cols + i; i <= i1; i++, k++) {
        const d = (X[k] - x) ** 2 + (Y[k] - y) ** 2;
        if (d < most) far[k] = Math.min(far[k], Math.sqrt(d) - wide);
      }
    }
    for (let j = t; j <= b; j++) for (let i = l, k = j * cols + i; i <= r; i++, k++) {
      const d = Math.max(0, far[k]);
      if (d >= REACH) continue;
      const w = ((REACH - d) / (d + .05)) ** 4;  // on the paving itself only its own city counts
      out[k] = Math.min(out[k], d), sum[k] += level * w, all[k] += w, far[k] = REACH;
    }
  }
  const own = Float32Array.from(rise, (z, k) => all[k] ? sum[k] / all[k] : z);
  for (let k = 0; k < cells; k++) if (out[k] < PAD + APRON) {
    let t = (out[k] - PAD) / APRON;
    if (shore) {
      shore[k] = Math.min(shore[k], out[k] - STRAND);
      const d = Math.max(0, out[k] - .2), dry = Math.max(0, -shore[k] - .1);
      t = Math.max(t, d / (d + dry));
    }
    rise[k] = own[k] + (rise[k] - own[k]) * ease(t);
  }
  return {out, own};
}

// The pixel at `w` tiles to the side of point `n` of the line.
const beside = (line, at) => (n, w) => {
  const N = line.length, [x, y] = line[(n + N) % N], [a, b] = line[(n + 2) % N], [c, d] = line[(n + N - 2) % N], l = Math.hypot(a - c, b - d) || 1;
  return at(x - (b - d) / l * w, y + (a - c) / l * w);
};
// How high the railway runs. It climbs gently: where the land drops away or there's water it's on a bridge, and where the land is in the way it's in a cutting.
// By a city it's as high as the city. A bridge is straight from end to end, whatever the land under it does.
function grade({at, field}, {line, step, stops, bores}, rise, pond, {out, own}, lift = 5, aloft = 0) {
  const N = line.length, near = (n, m) => { const d = Math.abs(n - m) % N; return Math.min(d, N - d); }, over = beside(line, at);
  const mean = (f, n, r) => { let t = 0; for (let k = -r; k <= r; k++) t += f[(n + k + N) % N]; return t / (2 * r + 1); };
  const natural = Float32Array.from(line, (_, n) => field(rise, ...over(n, 0)));
  const sea = Uint8Array.from(line, (_, n) => +[-1.2, -.5, 0, .5, 1.2].some(w => field(pond, ...over(n, w)) > -.35));
  const bored = Uint8Array.from(line, (_, n) => +bores.some(b => ((n - b.from) % N + N) % N <= b.to - b.from));
  const stop = stops.map(t => Math.round(t.at / step) % N);

  const pins = new Map();  // points whose height is set. The line runs evenly from one to the next
  for (let n = 0; n < N; n += 60) pins.set(n, mean(natural, n, 40) + aloft);
  for (let n = 0; n < N; n++) if (sea[n] && !sea[(n + N - 1) % N]) {  // well above the water, from bank to bank
    let m = n;
    while (sea[m % N] && m - n < N) m++;
    const z = Math.max(natural[(n + N - 6) % N], natural[(m + 6) % N]) + lift;
    for (let k = n; k <= m; k += 8) pins.set(k % N, z);
  }
  for (const b of bores) {
    const z = field(rise, ...at(b.x, b.y));
    for (let k = b.from; k <= b.to; k += 10) pins.set((k + N) % N, z);
  }
  const by = Uint8Array.from(line, (_, n) => +(field(out, ...over(n, 0)) < PAD + 1.2)), beyond = 12;  // as far as it's evened out below
  const town = n => { for (let k = 0; k <= beyond; k++) for (const m of [(n + k) % N, (n - k + N) % N]) if (by[m]) return m; return -1; };
  for (const n of [...pins.keys()]) if (town(n) >= 0 || stop.some(t => near(n, t) < 44)) pins.delete(n);
  for (let n = 0; n < N; n += 3) { const m = town(n); if (m >= 0) pins.set(n, field(own, ...over(m, 0))); }
  for (const t of stop) for (let k = -24; k <= 24; k += 12) pins.set((t + k + N) % N, natural[t]);
  const evenly = () => {
    const list = [...pins].sort((a, b) => a[0] - b[0]), rough = new Float32Array(N);
    list.forEach(([n, z], k) => {
      const [m, y] = list[(k + 1) % list.length], d = (m - n + N) % N || N;
      for (let i = 0; i < d; i++) rough[(n + i) % N] = z + (y - z) * i / d;
    });
    return Float32Array.from(rough, (_, n) => mean(rough, n, 12));
  };
  // Where it's on bridges, as [from, to]. A short dip between two of them is one bridge.
  const bridges = run => {
    const high = Uint8Array.from(line, (_, n) => +(!bored[n] && !stop.some(t => near(n, t) < 26) && (sea[n] || run[n] - natural[n] > 7))), spans = [];
    for (let n = 0; n < N; n++) if (high[n] && !high[(n + N - 1) % N]) {
      if (spans.length && n < spans.at(-1)[1]) continue;  // after a dip in the one before
      let m = n;
      while (m - n < N && [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].some(g => high[(m + g) % N])) m++;
      if (m - n > 9) spans.push([n - 5, m + 5]);
    }
    while (spans.length > 1 && spans[0][0] < spans.at(-1)[1] - N) spans.shift();  // the last one goes on past the start of the line
    return spans;
  };
  // First as the land has it, which tells where the bridges are. Then with nothing in between that holds a bridge down or up. Two with only a little
  // land between them are as straight as one, unless there's a station, a city or a tunnel there. A bridge that goes up can become longer, so it's done again.
  const straighten = rough => {
    const decks = [];
    for (const [a, b] of bridges(rough)) {
      const last = decks.at(-1), gap = last ? a - last[1] : Infinity, blocked = () => { for (let k = last[1]; k <= a; k++) if (bored[(k + N) % N] || by[(k + N) % N] || stop.some(t => near((k + N) % N, t) < 44)) return true; };
      gap < 30 && !blocked() ? last[1] = b : decks.push([a, b]);
    }
    for (let [a, b] of decks) {
      const at = k => (k + N) % N, close = k => by[at(k)] || stop.some(t => near(at(k), t) < 44);
      while (a < b && close(a)) a++;
      while (b > a && close(b)) b--;
      if (b - a < 12) continue;
      const y = rough[at(a)], z = rough[at(b)];
      let up = 0;  // it still has to clear the water, and the land
      for (let k = a; k <= b; k++) pins.delete(at(k)), up = Math.max(up, natural[at(k)] + (sea[at(k)] ? lift : 3) - y - (z - y) * (k - a) / (b - a));
      pins.set(at(a), y + up), pins.set(at(b), z + up);
    }
  };
  for (let pass = 0; pass < 2; pass++) straighten(evenly());
  const run = evenly(), spans = bridges(run), bridge = new Uint8Array(N);
  for (const [a, b] of spans) for (let n = a; n <= b; n++) bridge[(n + N) % N] = 1;
  return {natural, run, bored, spans, bridge};
}

// Cuts the water into the land. It lies all but level, at the height of the lowest ground along it, the land right round it comes down to that, and further
// out the sides of the valley rise from there. A city's ground stays as it was. Whoever draws it puts the water `sunk` lower still, which is `BANK` but for the sea.
function cut({cols, rows, cells}, rise, pond, clear, out) {
  const FALL = .12, SIDE = 3;  // pixels per cell: how steeply water may run, and how steeply a valley's side climbs
  const around = [[-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2]];  // the neighbours that are done already, going down the map
  const sweep = (level, open, cost) => {
    for (let n = 0; n < 4; n++) for (let t = 0; t < rows; t++) for (let s = 0; s < cols; s++) {
      const way = n % 2 ? -1 : 1, i = way > 0 ? s : cols - 1 - s, j = way > 0 ? t : rows - 1 - t, k = j * cols + i;
      if (!open(k)) continue;
      for (const [a, b, d] of around) {
        const u = i + a * way, v = j + b * way;
        if (u >= 0 && v >= 0 && u < cols && v < rows) level[k] = Math.min(level[k], level[v * cols + u] + cost * d);
      }
    }
  };
  const next = (k, f) => {  // a cell and the eight round it
    const i = k % cols, j = Math.floor(k / cols);
    for (let v = Math.max(0, j - 1); v <= Math.min(rows - 1, j + 1); v++) for (let u = Math.max(0, i - 1); u <= Math.min(cols - 1, i + 1); u++) f(v * cols + u);
  };
  const water = new Float32Array(cells).fill(Infinity);
  for (let k = 0; k < cells; k++) if (pond[k] > 0) next(k, q => { water[k] = Math.min(water[k], rise[q]); });
  sweep(water, k => pond[k] > 0, FALL);
  const land = water.slice();
  for (let k = 0; k < cells; k++) if (pond[k] <= 0) next(k, q => { land[k] = Math.min(land[k], water[q]); });
  const shore = land.map((z, k) => +(z !== Infinity));
  sweep(land, k => !shore[k], SIDE);
  for (let k = 0; k < cells; k++) {
    if (land[k] === Infinity) continue;
    if (shore[k]) rise[k] = land[k];
    else if (land[k] < rise[k]) rise[k] += (land[k] - rise[k]) * ease(Math.min((clear[k] - .5) / 2, (out[k] - PAD) / MOAT));
  }
}

// Fields lie at any angle, where there's room and the land is close to level. Under them it's made quite level.
function plough({W, H, cols, rows, X, Y, tile, at, edge, field}, rise, pond, clear, wet, out) {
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
      if (pond[j * cols + i] > -.6) continue;  // water stays level
      const k = j * cols + i, a = Math.abs((X[k] - x) * c + (Y[k] - y) * s) - long, b = Math.abs((Y[k] - y) * c - (X[k] - x) * s) - wide;
      rise[k] = level + (rise[k] - level) * Math.max(ease((Math.hypot(Math.max(0, a), Math.max(0, b)) - .7) / 1.7), 1 - ease(out[k] - PAD));
    }
    fields.push({x, y, long, wide, near: size, crop, c, s, step: .5 + r() * .25});
  }
  return fields;
}

// The land of a map before anything is known but where its cities are: grass, with every city at its height. It looks like land to whoever draws it.
export function bare(area, origin, levels, sea, biome) {
  const g = grid(area, origin), {cells, X, Y} = g, tone = hills(LUSH, 7), none = () => new Float32Array(cells);
  return {...g, rise: none(), clear: none(), biome, pond: sea ? none().map((_, k) => sea(X[k], Y[k])) : none().fill(-9), green: none().map((_, k) => tone(X[k], Y[k]) * 4.6 - .9), yards: [], streets: [], fields: [], spans: [], awake: new Set(),
    high: (x, y) => levels.reduce((p, q) => Math.hypot(x - q[0], y - q[1]) - q[2] < Math.hypot(x - p[0], y - p[1]) - p[2] ? q : p)[3], track: () => 0};
}

// Everything there is to know about the land of a map, in slices. `area` is [left, top, right, bottom] in the drawing's pixels, and `origin` where tile 0, 0 is.
// `yards` are the places built on, as [x, y, how far around], and `streets` are {points, mid: the city's middle, until: how far from it they're paved}.
// `biome` is the key of the land it is, `ground` whether there's any land at all, and the rest is that biome's `land`, see docs/BIOMES.md: `shape` lays the land out instead, `shore` says its water
// comes up to the cities, `lift` is how high the railway crosses water, `aloft` how high it keeps above the land, `sunk` how far below its banks that lies, and `cut` and `fields` say whether it's
// cut into the land and whether there are fields. `rail` is {line, step, stops, bores}, with points `step` tiles apart, `river` an open line, `cities` and `lots` what a `shape` may want to know, `levels` the
// cities' heights as [x, y, how far around, height], and `pads` what has to be level, see level().
export function* survey(area, origin, {yards, streets, rail, river, levels, pads, biome, ground: solid = true, shape, shore, lift, aloft, float = 0, sunk = BANK, cut: sinks = true, fields: ploughed = true, cities, lots}) {
  const g = grid(area, origin), {cells, at, field} = g, {line, step, stops, bores} = rail, N = line.length;
  const built = [...yards, ...streets.flatMap(s => thin(s.points, 6).map(([x, y]) => [x, y, .4])), ...bores.map(b => [b.x, b.y, b.r])];
  const quick = fast(cells * 4 * 11 + (built.length + river.length + N) * 24 + (1 << 20)), take = quick?.take ?? plain;
  if (quick) g.X = take(Float32Array, g.X), g.Y = take(Float32Array, g.Y);
  const {X, Y} = g, {far: clear} = nearest(g, built, quick);
  yield;
  const {far: wet} = nearest(g, thin(river, 3), quick);
  yield;

  // Every city stands on a level of its own, and the land runs smoothly from one to the next, with hills where nothing is built and a valley for the river.
  const rise = take(Float32Array, cells), pond = take(Float32Array, cells), green = take(Float32Array, cells);  // pond: water where it's above 0
  const bump = hills('hills', 6), lake = hills('lakes', 13), tone = hills(LUSH, 7);
  const flat = Float64Array.from(levels.flat()), many = flat.length;
  // The height of the levels around a spot, the nearest counting most.
  const mean = (x, y) => {
    let sum = 22 * .0006, all = .0006;
    for (let n = 0; n < many; n += 4) {
      const u = x - flat[n], v = y - flat[n + 1], e = Math.max(.35, Math.sqrt(u * u + v * v) - flat[n + 2]), w = 1 / (e * e * e);
      sum += flat[n + 3] * w, all += w;
    }
    return sum / all;
  };
  if (!solid) pond.fill(-9);  // no water anywhere
  const rest = shape?.(g, {clear, rise, pond, green, wet, mean}, {levels, streets, rail, cities, lots}, quick);
  if (shape) yield;
  else if (quick) {
    const all = [...quick.at(X, Y, clear, wet, take(Float64Array, flat)), many, ...quick.at(take(Float64Array, stops.flatMap(t => [t.x, t.y]))), stops.length * 2, ...quick.at(take(Float32Array, bump.at), take(Float32Array, lake.at), take(Float32Array, tone.at), rise, pond, green)];
    for (let k = 0; k < cells; k += 20000) quick.lie(k, Math.min(cells, k + 20000), ...all);
  } else for (let k = 0; k < cells; k++) {
    if (k % 20000 === 19999) yield;
    const x = X[k], y = Y[k];
    const valley = 20 * Math.exp(-((Math.max(0, wet[k]) / 2.4) ** 2)) * ease(clear[k] / 2);
    rise[k] = mean(x, y) + (bump(x, y) - .3) * 66 * ease((clear[k] - .8) / 6) - valley;
    pond[k] = Math.max((.34 - lake(x, y)) * 9 - Math.max(0, 3 - clear[k]) * 1.2 - Math.max(0, rise[k] - 46) * .1, -wet[k] * 1.3);
    for (const t of stops) {  // no water by the platforms
      if (Math.abs(x - t.x) > 7 || Math.abs(y - t.y) > 7) continue;
      const e = Math.hypot(x - t.x, y - t.y);
      if (e < 6.5) pond[k] -= (6.5 - e) * 1.6;
    }
    green[k] = tone(x, y) * 4.6 - .9;
  }

  yield;
  const ground = level(g, pads, rise, shore && pond), {out} = ground, more = (typeof rest === 'function' ? rest() : rest) ?? {};
  if (!shape) for (let k = 0; k < cells; k++) {  // the river may come nearer than a lake
    const dry = out[k] < REACH ? (out[k] - PAD - MOAT) * 1.5 : Infinity;
    pond[k] = Math.max(Math.min(pond[k], dry - MOAT * 1.5), Math.min(dry, -wet[k] * 1.3));
  }
  if (sinks) cut(g, rise, pond, clear, out);
  yield;
  // Next to the line the land is as high as the line, less and less so towards a bridge.
  const way = grade(g, rail, rise, pond, ground, lift, aloft), {run, bored, bridge} = way, track = nearest(g, line.map(([x, y]) => [x, y, 0]), quick);
  const hold = Float32Array.from(bridge, (_, n) => {
    let d = 0;
    while (d < 14 && !bridge[(n + d) % N] && !bridge[(n - d + N) % N]) d++;
    return ease((d - 1) / 12);
  });
  for (let k = 0; k < cells; k++) {
    const n = track.who[k], d = track.far[k];
    if (n >= 0 && d < 3 && !bored[n] && pond[k] <= -.3) rise[k] += (run[n] - rise[k]) * hold[n] * (1 - ease((d - .55) / 2.45)) * ease(out[k] - PAD);
    clear[k] = Math.min(clear[k], d - (n >= 0 && bridge[n] ? 1.9 : .6));
  }

  if (float) for (let n = 0; n < N; n++) run[n] += float;  // a line that floats that many pixels over where it would lie
  yield;
  const fields = ploughed ? plough(g, rise, pond, clear, wet, out) : [];
  const own = f => quick ? f.slice() : f;
  return alive({area, origin, sunk, lots, ...more, biome, ...way, rise: own(rise), pond: own(pond), green: own(green), clear: own(clear), wet: own(wet), fields, yards, streets, line, step});
}
// Land can be handed from a worker to the page, but not what it can be asked. So `still` leaves that out, and `alive` puts it back.
export const still = land => Object.fromEntries(Object.entries(land).filter(([k, v]) => typeof v !== 'function' && k !== 'X' && k !== 'Y'));
export function alive(land) {
  const g = grid(land.area, land.origin), {rise, run, line, step} = land, N = line.length;
  return {...g, ...land, over: beside(line, g.at),
    high: (x, y) => g.field(rise, ...g.at(x, y)),  // of the ground at a tile, and of the track so many tiles along the line
    track: d => { const u = (d / step % N + N) % N, n = Math.floor(u), f = u - n; return run[n] * (1 - f) + run[(n + 1) % N] * f; }};
}
