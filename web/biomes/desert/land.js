// Where the desert's cities are, how its land lies and how the map is painted: long dunes all blown by one wind, rocky plains round red mesas, salt
// pans, oases, and a green river at the bottom of a canyon.
import {hills, rgb, rng} from '../../ground.js';
import * as meadow from '../meadow/land.js';
import {places, wilds} from './wild.js';
import {some} from '../../some.js';

const ease = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t;

// ---------- the dunes ----------

// The wind comes from the upper left, so every dune climbs gently that way to a sharp crest, and drops steeply beyond it.
const CREST = .68, WAVE = 116, TALL = 6;  // how far across its dune the crest is, how far it is from one to the next in dots, and how high the tallest get
const wob = hills('dune bends', 110), size = hills('dune sizes', 80), field = hills('dune fields', 190);
let across = 0, tall = 0;  // what `dune` last found
// How far across its dune a dot of the flat map is, from 0 to 1, and how tall that dune is there, also from 0 to 1.
function dune(i, j) {
  const u = i * .66 + j * .75, q = i * .75 - j * .66, at = (u + wob(i, j) * 74 + Math.sin(q / 33) * 7) / WAVE, n = Math.floor(at);
  across = at - n, tall = ease((size(q + n * 171, n * 47) - .34) / .3) * ease((field(i, j) - .5) / .14);  // dunes only here and there, and flat between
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
  const rocky = hills('rocky', 12), rolls = hills('rolls', 9);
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
    let z = mean(x, y) + (rolls(x, y) - .5) * 7 * ease((clear[k] - 1.5) / 4) * (1 - flat);
    if (much > 0) dune(i, j), z += profile(across) * tall * TALL * much;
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
const DUNE = hex([0xbfa07c, 0xcaab86, 0xd4b790, 0xddc29c, 0xe3caa4, 0xe8d1ab, 0xedd8b4]);  // nearly even: a dune is only a step or two from the flat
const STONE = hex([0xc2a68a, 0xcaae90, 0xd4ba98, 0xd8bd98, 0xdcc19c]);
const SOIL = hex([0xd4b794, 0xdabd99, 0xdec29e, 0xa3a070]);  // packed earth round towns, and the dry grass on it
const WHITE = hex([0xcdb89c, 0xdcc8a8, 0xe3d2b3, 0xeadcc0]);  // salt, hardly paler than the sand
const LEAF = hex([0x3c5a44, 0x4e7052, 0x66885c, 0x8aa66c]);
const WATER = hex([0x1f6470, 0x2a7a80, 0x3a9090, 0x68b4aa, 0xd2efe0]);
const WALL = hex([0x6e4a46, 0x835a50, 0x98695a, 0xad7d66, 0xc09274, 0xd2a886]);  // the bands of the canyon
const CROPS = [[0x3e6a35, 0x64933f], [0x8a7836, 0xb49b48], [0x386043, 0x52804b], [0x8a5a3d, 0xa06c47]].map(hex);
const GRASS = hex([0x4a5a30, 0x5f6e36, 0x76803f, 0x8f9348]), BLUES = hex([0x17646a, 0x1f7f76, 0x34a08d]);  // for who wants the meadow's greens and blues

const INKS = [...DUNE, ...STONE, ...SOIL, ...WHITE, ...LEAF, ...WATER, ...WALL, ...CROPS.flat()];
const [D, S, E, W, L, A, C, F] = [0, 7, 12, 16, 20, 24, 29, 35];  // where each begins

const speck = hills('grit', 3.2), blot = hills('blots', 17);
// The far wall of the canyon, `face` dots down from its rim: level bands of rock, broken here and there by a gully.
function wall(i, face) {
  if (face <= 1) return C + 5;
  const y = face + Math.round(blot(i, 40) * 3 - 1.5), band = [5, 4, 4, 4, 2, 2, 3, 3, 3, 1, 1, 1, 0, 0, 0][Math.min(14, Math.max(0, y))];
  return C + Math.max(0, band - (speck(i * .5, 3) > .73 ? 1 : 0));
}
// Sand with dunes on it, `much` of them: a slightly paler back up to the crest, and the slip face a little darker beyond it.
function sand(i, j, much) {
  if (much > .12) {
    dune(i, j);
    const big = tall * much, t = across;
    if (big > .3) {
      if (t < CREST) { if (CREST - t < .2 * big) return D + 4; }
      else if ((t - CREST) / (1 - CREST) < .75 * big) return D + 2;
    }
  }
  return D + 3;
}
// Which colour a dot has: `deep` and `green` are how far under water and what kind of ground it is, i, v is where it is, and j the row of the flat map.
export function pick(deep, tint, i, v, b, crop, face, j = v) {
  if (face) return wall(i, face);
  if (deep > 0) {  // the floor of the canyon: sand and green banks, and the river
    if (deep < .5 + (b - .5) * .12) return S + 2;
    if (deep < 1.15 + (blot(i, v) - .5) * .9) return speck(i, v) > .52 ? L + 2 : L + 1;
    if (deep < 1.35) return A + 3;
    return speck(i * .8 + v * 1.6, v * 5) > .83 ? A + 2 : A + Math.max(0, Math.min(1, Math.floor(2.2 - (deep - 1.35) * 2.4 + (b - .5) * .5)));
  }
  if (deep > -.3 - b * .08) return C + 5;  // the rim of it catches the light
  if (crop) return F + crop - 1;
  if (tint >= 3.8) return tint < 4.2 ? A + 4 : A + 1 + +(speck(i, v * 2) > .66);
  if (tint >= 2.25) return L + (speck(i, v * 1.4) > .6 ? 2 : 1);
  if (tint >= 1.15) return E + 1;
  if (tint <= -2.3 + (b - .5) * 1.4) return W + 1;  // salt, which comes and goes at its edge
  if (tint <= -.85) return S + 3;  // stony ground
  return sand(i, j, dunes(tint));
}
// The same, rough, while the real one is painted.
export function coarse(deep, tint) {
  if (deep > 0) return deep < .9 ? S + 2 : A + 1;
  return tint >= 3.8 ? A + 2 : tint >= 2.25 ? L + 1 : tint >= 1.15 ? E + 1 : tint <= -2.3 ? W + 1 : tint <= -.85 ? S + 2 : D + 3;
}


export const towns = {across: 36, down: 28, gap: 0, level: [10, 40], plan: null};
export const land = {
  ...some(meadow.land, 'bores'), shape: lie, lift: 9, sunk: 22, cut: false, river: true, fields: false,
  tree: r => { const k = r(); return k < .3 ? `dz-palm-${Math.floor(k * 10)}` : k < .38 ? 'dz-acacia-1' : null; },  // a few, and often none
};
export const paint = {
  inks: INKS, pick, coarse, quick: null,
  lights: [.9, .93, .96, 1, 1.025, 1.045, 1.06],  // a slope in the sun stays within a step of the sand round it
  grass: GRASS, water: BLUES, crops: CROPS,
  // Paving a little darker than the sand, and lanes of one red-brown earth with no line down them: in a city that's asleep, and in one that's awake.
  paving: [[0xc9b49c, 0xc4ae96, 0xae8f78, 0xa8866e, 0xa8866e], [0xd6bd99, 0xd1b793, 0xbb9474, 0xb78b6c, 0xb78b6c]], dirt: 0xb9987e,
  rails: {sleeper: 0x7d625e, rail: 0xf3e8d6, cope: 0xd9c2a4, ballast: [0x9c837c, 0xa99089]},
  bridge: {stone: [0xeeddc0, 0xd2b695, 0xae8f7a], dim: [0x86655c, 0x6e524c]},
  scatter: wilds, grows: ['dz-palm-0', 'dz-palm-1', 'dz-palm-2', 'dz-acacia-0', 'dz-acacia-1', 'dz-cactus', 'dz-agave', 'dz-shrub', 'dz-tuft-0', 'dz-tuft-1', 'dz-boulder-0', 'dz-boulder-1', 'dz-bones', 'dz-tent-0', 'dz-tent-1', 'dz-tent-2', 'dz-well', 'dz-lying-0', 'dz-lying-1', 'dz-lying-2'],
};
