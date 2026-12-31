// Where the desert's cities are, how its land lies and how the map is painted: long dunes all blown by one wind, rocky plains round red mesas, salt
// pans, oases, and a green river at the bottom of a canyon.
import {hills, rgb, rng} from '../../ground.js';
import * as meadow from '../meadow/land.js';
import {places, wilds} from './wild.js';

const ease = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t;

// ---------- the dunes ----------

// The wind comes from the upper left, so every dune climbs gently that way to a sharp crest, and drops steeply beyond it.
const CREST = .68, WAVE = 62, TALL = 17;  // how far across its dune the crest is, how far it is from one to the next in dots, and how high the tallest get
const wob = hills('dune bends', 75), size = hills('dune sizes', 52), ripple = hills('ripples', 11);
let across = 0, tall = 0;  // what `dune` last found
// How far across its dune a dot of the flat map is, from 0 to 1, and how tall that dune is there, also from 0 to 1.
function dune(i, j) {
  const u = i * .66 + j * .75, q = i * .75 - j * .66, at = (u + wob(i, j) * 74 + Math.sin(q / 33) * 7) / WAVE, n = Math.floor(at);
  across = at - n, tall = ease((size(q + n * 171, n * 47) - .3) / .3);
}
const profile = t => t < CREST ? (t / CREST) ** 1.7 : 1 - ((t - CREST) / (1 - CREST)) ** .62;

// ---------- the lie of it ----------

// The kinds of ground are kept in `green`, in this order, so that where two meet, the one between them shows.
export const SALT = -3, ROCK = -1.7, SAND = 0, EARTH = 1.7, OASIS = 3, POOL = 5;
const BANK = 1.25;  // how far the floor of the canyon reaches past the river, in tiles
// How many dunes a spot with this much `green` has: all of them in open sand, none on anything else.
const dunes = green => Math.max(0, 1 - Math.abs(green) / 1.15);

// How near every cell is to any of these spots, in tiles, up to `reach`.
function near({cols, rows, cells, X, Y, at}, spots, reach) {
  const out = new Float32Array(cells).fill(reach), a = reach * 16 * Math.SQRT2 / 8;
  for (const [x, y] of spots) {
    const [u, v] = at(x, y).map(n => n / 8);
    for (let j = Math.max(0, Math.ceil(v - a / 2)); j <= Math.min(rows - 1, Math.floor(v + a / 2)); j++) {
      for (let i = Math.max(0, Math.ceil(u - a)), k = j * cols + i; i <= Math.min(cols - 1, Math.floor(u + a)); i++, k++) {
        const d = Math.hypot(X[k] - x, Y[k] - y);
        if (d < out[k]) out[k] = d;
      }
    }
  }
  return out;
}

export function lie(g, {clear, rise, pond, green, wet, mean}, {rail}) {
  const {cols, cells, X, Y} = g, line = rail.line.filter((_, n) => n % 4 === 0), rails = near(g, line, 6);
  const found = places(g, {clear, wet, rails}, rail), {mesas, oases, pans} = found;
  const rocky = hills('rocky', 12), rolls = hills('rolls', 9), bump = hills('bumps', 2.6);
  // The rock that mesas stand on spreads out round them, and pans and oases have a ragged shore.
  const ragged = hills('shores', 2.4), stones = near(g, mesas.map(m => [m.x, m.y]), 14);
  for (let k = 0; k < cells; k++) {
    const x = X[k], y = Y[k], town = ease((3.6 - clear[k]) / 2.6), rim = ease((BANK + 2.4 - wet[k]) / 1.6), track = ease((2.8 - rails[k]) / 1.6);
    let kind = mix(SAND, ROCK, Math.max(ease((rocky(x, y) - .63) / .07), ease((4.6 + rocky(x * 3, y * 3) * 4 - stones[k]) / 2.4), rim));
    kind = mix(kind, .75, track * (kind > -.6 ? 1 : 0));
    kind = mix(kind, EARTH, town);
    let flat = 0;  // how much of the lie of the land is left out here, for what has to be level
    for (const p of pans) {
      const d = Math.hypot(x - p.x, (y - p.y) * 1) / p.r + (ragged(x, y) - .5) * .7;
      if (d < 1.35) kind = mix(kind, SALT, ease((1.25 - d) / .4)), flat = Math.max(flat, ease((1.35 - d) / .4));
    }
    for (const o of oases) {
      const d = Math.hypot(x - o.x, y - o.y) / o.r + (ragged(x * 1.7, y * 1.7) - .5) * .55;
      if (d < 1.7) kind = mix(kind, EARTH, ease((1.7 - d) / .35)), flat = Math.max(flat, ease((1.7 - d) / .5));
      if (d < 1.1) kind = mix(kind, OASIS, ease((1.1 - d) / .25));
      if (d < .5) kind = mix(kind, POOL, ease((.5 - d) / .1));
    }
    const i = (k % cols) * 4, j = Math.floor(k / cols) * 4, much = dunes(kind);
    let z = mean(x, y) + (rolls(x, y) - .5) * 22 * ease((clear[k] - 1.5) / 4) * (1 - flat);
    if (much > 0) dune(i, j), z += profile(across) * tall * TALL * much;
    if (kind < -.6 && kind > -2.4) z += (bump(x, y) - .5) * 7 * (1 - flat);
    // The canyon's rim runs level along it, and the river lies `sunk` below that.
    z = mix(z, mean(x, y) + 3, rim * ease((clear[k] - 1) / 2));
    rise[k] = z, green[k] = kind;
    pond[k] = Math.max(-9, Math.min((BANK - wet[k]) * 1.3, (clear[k] - 1.8) * 1.2));
    for (const t of rail.stops) {  // no canyon under a platform
      if (Math.abs(x - t.x) > 7 || Math.abs(y - t.y) > 7) continue;
      const e = Math.hypot(x - t.x, y - t.y);
      if (e < 6.5) pond[k] -= (6.5 - e) * 1.6;
    }
  }
  return {...found, routes: caravans(g, {clear, wet, rails}, found)};
}

// Ways round the open sand, for what travels there: nowhere near anything built, the railway, water or rock. Each is a ring of tiles.
function caravans({W, H, tile, at, edge, field}, {clear, wet, rails}, {mesas, pyramids, oases}) {
  const r = rng('caravans'), out = [], many = Math.round(3 + W * H / 1.6e6);
  const open = (x, y) => {
    const [u, v] = at(x, y);
    return edge(u, v) > .25 && field(clear, u, v) > 2.8 && field(wet, u, v) > 2 && field(rails, u, v) > 1.6 && ![...mesas, ...pyramids].some(m => Math.hypot(m.x - x, m.y - y) < m.wide / 17);
  };
  for (let n = 0; n < 2500 && out.length < many; n++) {
    const [x, y] = tile(r() * W, r() * H), turn = r() * 3.14, long = 2.5 + r() * 5, wide = 1.2 + r() * 2, bend = r() * 6, ring = [];
    const steps = Math.ceil((long + wide) * 7);
    for (let k = 0; k < steps; k++) {
      const a = k / steps * 6.2832, u = Math.cos(a) * long, v = Math.sin(a) * wide + Math.sin(a * 2 + bend) * wide * .3, p = [x + Math.cos(turn) * u - Math.sin(turn) * v, y + Math.sin(turn) * u + Math.cos(turn) * v];
      if (!open(...p)) break;
      ring.push(p);
    }
    if (ring.length === steps && !out.some(q => Math.hypot(q[0][0] - ring[0][0], q[0][1] - ring[0][1]) < 14)) out.push(ring);
  }
  return out;
}

// ---------- its colours ----------

const hex = list => list.map(rgb);
const DUNE = hex([0x8b4a39, 0xa25b3d, 0xb46d42, 0xc27e48, 0xcd8d50, 0xd99f5c, 0xf2c87c]);  // from the foot of a slip face up to the crest
const STONE = hex([0x855641, 0x946248, 0xa16c4d, 0xab7552, 0xbc8862]);
const SOIL = hex([0x8c5d43, 0x9e6b4a, 0xaf7b54, 0x857a42]);  // packed earth round towns, and the dry grass on it
const WHITE = hex([0x9d836d, 0xc6b095, 0xdac9ac, 0xe9dcc2]);
const LEAF = hex([0x2f5133, 0x3f6a35, 0x55833b, 0x7c9d47]);
const WATER = hex([0x104b56, 0x17646a, 0x1f7f76, 0x34a08d, 0x9bdcc2]);
const WALL = hex([0x47202a, 0x692d2b, 0x8a3b2d, 0xa74d32, 0xc2663d, 0xdc9759]);  // the bands of the canyon
const CROPS = [[0x3e6a35, 0x64933f], [0x8a7836, 0xb49b48], [0x386043, 0x52804b], [0x8a5a3d, 0xa06c47]].map(hex);
const GRASS = hex([0x4a5a30, 0x5f6e36, 0x76803f, 0x8f9348]), BLUES = hex([0x17646a, 0x1f7f76, 0x34a08d]);  // for who wants the meadow's greens and blues

const INKS = [...DUNE, ...STONE, ...SOIL, ...WHITE, ...LEAF, ...WATER, ...WALL, ...CROPS.flat()];
const [D, S, E, W, L, A, C, F] = [0, 7, 12, 16, 20, 24, 29, 35];  // where each begins

const speck = hills('grit', 3.2), blot = hills('blots', 17), crack = hills('cracks', 5);
// The far wall of the canyon, `face` dots down from its rim: level bands of rock, broken here and there by a gully.
function wall(i, face, b) {
  if (face <= 1) return C + 5;
  const rib = speck(i * .85, 3), y = face + Math.round(blot(i, 40) * 3 - 1.5), band = [5, 4, 4, 2, 3, 4, 3, 1, 2, 2, 1, 0, 1, 0, 0][Math.min(14, Math.max(0, y))];
  return C + Math.max(0, band - (rib > .71 ? 2 : 0) + (rib < .28 && b > .4 ? 1 : 0));
}
// Sand with dunes on it, `much` of them: a lit back that climbs to a bright crest, the slip face in shadow beyond it, and ripples on the flat.
function sand(i, j, b, much) {
  if (much > .12) {
    dune(i, j);
    const big = tall * much, t = across;
    if (big > .18) {
      if (t >= CREST) {
        const down = (t - CREST) / (1 - CREST);
        if (down < big * .5 + (b - .5) * .12) return D + (down < .2 ? 0 : 1);
        if (down < big * .8 + (b - .5) * .3) return D + 2;
      } else {
        const under = CREST - t;
        if (under < .045 * big + .012) return D + 6;
        if (under < .16 * big + (b - .5) * .09) return D + 5;
        if (under < .36 + (b - .5) * .16) return D + 4;
      }
    }
  }
  const streak = ripple(i * .7 + j * 1.9, j * 3.1 - i * .9);
  return D + (streak > .68 - b * .06 ? 2 : streak < .27 + b * .05 ? 4 : 3);
}
// Which colour a dot has: `deep` and `green` are how far under water and what kind of ground it is, i, v is where it is, and j the row of the flat map.
export function pick(deep, tint, i, v, b, crop, face, j = v) {
  if (face) return wall(i, face, b);
  if (deep > 0) {  // the floor of the canyon: sand and green banks, and the river
    if (deep < .5 + (b - .5) * .2) return S + 1 + +(speck(i, v) > .55);
    if (deep < 1.15 + (blot(i, v) - .5) * .9) return speck(i * 2, v * 2) > .5 - (b - .5) * .3 ? L + 2 + +(b > .75) : L + 1;
    if (deep < 1.35) return A + 3;
    const flow = speck(i * .8 + v * 1.6, v * 5);
    return flow > .76 ? A + 3 : A + Math.max(0, Math.min(2, Math.floor(2.6 - (deep - 1.35) * 2.4 + (b - .5))));
  }
  if (deep > -.3 - b * .12) return C + 5 - +(b > .6);  // the rim of it catches the light
  if (crop) return F + crop - 1;
  if (tint >= 3.8 + (b - .5) * .3) return tint < 4.2 ? A + 4 : speck(i + v * 2, v * 4) > .72 ? A + 3 : A + 1 + +(tint < 4.55 + (b - .5) * .3);
  if (tint >= 2.25 + (b - .5) * .7) { const g = speck(i * 1.6, v * 2.2) + (b - .5) * .35; return L + (g > .68 ? 3 : g > .5 ? 2 : g > .32 ? 1 : 0); }
  if (tint >= 1.15 + (b - .5) * .45) {
    const g = speck(i, v * 1.4), tuft = speck(i * 3 + 40, v * 4 + 9);
    return tuft > .77 ? E + 3 : E + (g > .6 + (b - .5) * .2 ? 2 : g > .4 ? 1 : 0);
  }
  if (tint <= -2.3 + (b - .5) * .4) {  // salt, cracked into plates
    const x = i / 11 + crack(i, j) * 1.6, y = j / 7 + crack(j, i) * 1.6, row = Math.floor(y), shift = row % 2 ? .5 : 0, edge = Math.min(Math.abs((x + shift) % 1 - .5), Math.abs(y - row - .5));
    if (edge > .415) return W + +(b > .6);
    return W + 2 + +(blot(i, v) + (b - .5) * .2 > .55);
  }
  if (tint <= -.85 + (b - .5) * .5) {  // stony ground
    const g = speck(i * 1.3, j * 1.8), pebble = speck(i * 4 + 7, j * 6 + 3);
    if (pebble > .82) return S + 4;
    if (pebble < .12) return S;
    return S + 1 + (g > .57 + (b - .5) * .2 ? 2 : g > .42 ? 1 : 0);
  }
  return sand(i, j, b, dunes(tint));
}
// The same, rough, while the real one is painted.
export function coarse(deep, tint) {
  if (deep > 0) return deep < .9 ? S + 2 : A + 1;
  return tint >= 3.8 ? A + 2 : tint >= 2.25 ? L + 1 : tint >= 1.15 ? E + 1 : tint <= -2.3 ? W + 2 : tint <= -.85 ? S + 2 : D + 3;
}

// Sand that has blown over the track, here and there.
function drifts(c, {line, run, over, bridge, bored, edge}) {
  const r = rng('drifts'), N = line.length;
  for (let n = 0; n < N; n += 7 + Math.floor(r() * 26)) {
    if (bridge[n] || bored[n]) continue;
    const long = 3 + Math.floor(r() * 9), side = r() < .5 ? -1 : 1, ink = DUNE[r() < .5 ? 4 : 5];
    for (let k = 0; k < long && !bridge[(n + k) % N] && !bored[(n + k) % N]; k++) {
      const wide = Math.sin((k + .5) / long * Math.PI);
      for (let w = .55; w > .55 - wide * (.55 + r() * .4); w -= .09) {
        const [u, v] = over((n + k) % N, side * w);
        c.globalAlpha = .92 * edge(u, v), c.fillStyle = `rgb(${ink})`;
        c.fillRect(Math.round(u) - 1, Math.round(v - run[(n + k) % N]) - 1, 2, 2);
      }
    }
  }
  c.globalAlpha = 1;
}

export const towns = {across: 36, down: 28, gap: 0, level: [10, 40], plan: null};
export const land = {
  ...meadow.land, shape: lie, lift: 9, sunk: 22, cut: false, river: true, fields: false,
  tree: r => { const k = r(); return k < .5 ? `dz-palm-${Math.floor(k * 6)}` : k < .66 ? 'dz-acacia-1' : k < .8 ? 'dz-shrub' : k < .9 ? 'dz-agave' : 'dz-cactus'; },
};
export const paint = {
  ...meadow.paint, inks: INKS, pick, coarse, quick: null,
  grass: GRASS, water: BLUES, crops: CROPS,
  // Sandstone slabs, paler ones, a low mud wall round them, and lanes of trodden earth with no line down them: asleep, and awake.
  paving: [[0x8b7064, 0x977c6d, 0x6a5149, 0x8e7059, 0x8e7059], [0xbe9069, 0xcfa478, 0x8f6148, 0xb0845d, 0xb0845d]], dirt: 0xa4724c,
  rails: {sleeper: 0x5c3a29, rail: 0xe6d7bc, cope: 0xf0c98e, ballast: [0x8c684e, 0xa17d5c]},
  bridge: {stone: [0xfbe3b4, 0xe2bd88, 0xb58a63], dim: [0x74473a, 0x59332c]},
  scatter: wilds, grows: ['dz-palm-0', 'dz-palm-1', 'dz-palm-2', 'dz-acacia-0', 'dz-acacia-1', 'dz-cactus', 'dz-agave', 'dz-shrub', 'dz-tuft-0', 'dz-tuft-1', 'dz-boulder-0', 'dz-boulder-1', 'dz-bones', 'dz-tent-0', 'dz-tent-1', 'dz-tent-2', 'dz-well', 'dz-lying-0', 'dz-lying-1', 'dz-lying-2'],
  over: drifts,
};
