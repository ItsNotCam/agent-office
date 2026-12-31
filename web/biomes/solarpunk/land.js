// The dead land between the domes, and the gardens in them: how the ground lies, where the water is, what colours it has and what grows there.
import {BAYER, hills, patches, rgb, rng, tiled} from '../../ground.js';
import * as meadow from '../meadow/land.js';
import {behind, domes, round, within} from './domes.js';
import {far, growing, plan, water} from './plan.js';
import {some} from '../../some.js';

const ease = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); }, cap = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const towns = {across: 132, down: 96, gap: 14, level: [32, 6], plan};

// ---------- how it lies ----------

// `green` says what the ground is made of. Outside it's 0 to 5 for ash and dust, dark to pale, and 6 and up for the bed of a dry river. Within a dome it's 20 and
// up: 10 times what grows there, and how lush. Between the two, right at the wall, is where the green gets out.
const INSIDE = 14, BED = 6;
const flats = hills('flats', 7), dust = hills('dust', 3.2), coast = hills('old coast', 13), pools = hills('pools', 2.6), bed = hills('dry bed', 15), side = hills('side bed', 6), tone = hills('lawn', 2.4);
export function shape(g, {clear, rise, pond, green}, {levels, rail}) {
  const {W, H, cols, cells, X, Y, field, at} = g, all = levels.map((c, n) => round(c, n, levels, rail.stops)), inside = within(all), track = rail.line.filter((_, n) => n % 5 === 0);
  // The railway, by the squares it goes through, as every spot asks how near it is.
  const squares = new Map(), square = (x, y) => Math.floor(x / 4) * 4096 + Math.floor(y / 4);
  for (const p of track) { const k = square(...p); squares.has(k) ? squares.get(k).push(p) : squares.set(k, [p]); }
  const railway = (x, y) => { let d = 16; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of squares.get(square(x + i * 4, y + j * 4)) ?? []) d = Math.min(d, (p[0] - x) ** 2 + (p[1] - y) ** 2); return Math.sqrt(d); };
  const lakes = all.map(d => water(d, d.center ? [[d.x, d.y]] : plots(g, clear, d), (x, y) => railway(x, y) - 1.5));
  for (let k = 0; k < cells; k++) {
    const x = X[k], y = Y[k], u = k % cols * 8 / W - .5, v = Math.floor(k / cols) * 8 / H - .5, d = inside(x, y), low = 7 + flats(x, y) * 13 + dust(x, y) * 4, near = railway(x, y);
    if (d > -.4) {  // under the glass it's level, and the wall hides the step down to what's outside
      const n = all.findIndex(q => q.R - Math.hypot(x - q.x, y - q.y) === d), c = all[n], what = growing(x, y);
      rise[k] = low + (c.level - low) * ease((d - .35) / .6);
      pond[k] = d > 1 ? lakes[n](x - c.x, y - c.y) : -9;
      green[k] = d > .2 ? 20 + what * 10 + tone(x, y) * 6 : 11;
      continue;
    }
    const old = Math.abs(bed(x, y) - .5) * 15, arm = Math.abs(side(x, y) - .47) * 7 + Math.max(0, old - 5) * .6, dry = Math.min(old, arm);  // how far it is to the middle of a dry river, about in tiles
    const sea = (u * .9 + v * .75 + (coast(x, y) - .5) * 1.7 - .33) * 13, pool = (pools(x, y) - .73) * 7 - Math.max(0, -sea - 3) * .8;
    pond[k] = Math.min(Math.max(sea, pool), -d - 2.6 + coast(x, y), 9);
    if (near < 1.8) pond[k] = Math.max(pond[k], -.12);  // so that the line crosses on arches all the way, as over water
    const wet = ease((sea + 3.4) / 3.4);
    rise[k] = low * (1 - wet * .75) - 6 * ease((1.5 - dry) / 1.1) * (1 - wet);
    green[k] = -d < 1.1 + tone(x, y) * 2 ? 10.2 - Math.max(0, -d - .4) * 1.2 : dry < 1.15 ? BED + .4 + (1.15 - dry) * 1.5 : cap(1.2 + dust(x, y) * 2.6 + flats(x, y) * 1.6 - wet * 2.2, 0, 5);
  }
  return () => ({domes: all});
}
// The waste at a spot `off` tiles outside a dome, for the city you zoom into: how deep the water is, and what the ground is made of, as `green` says it. `sea` is about how far out at sea it is.
export function outside(x, y, off, sea) {
  const arm = Math.min(Math.abs(bed(x, y) - .5) * 15, Math.abs(side(x, y) - .47) * 7), out = sea + (coast(x, y) - .5) * 16, pool = (pools(x, y) - .73) * 7 - Math.max(0, -out - 3) * .8, wet = ease((out + 3.4) / 3.4);
  const deep = Math.min(Math.max(out, pool), off - 2.6 + coast(x, y), 9);
  return [deep, off < 1.1 + tone(x, y) * 2 ? 10.2 - Math.max(0, off - .4) * 1.2 : arm < 1.15 ? BED + .4 + (1.15 - arm) * 1.5 : cap(1.2 + dust(x, y) * 2.6 + flats(x, y) * 1.6 - wet * 2.2, 0, 5)];
}
// Where the houses of a city stand, which the ground is told by how near to them everything is.
function plots({at, field}, clear, {x, y, ext}) {
  const all = [];
  for (let u = -ext - 1; u <= ext + 1; u += .5) for (let v = -ext - 1; v <= ext + 1; v += .5) if (field(clear, ...at(x + u, y + v)) < -1.9) all.push([x + u, y + v]);
  return all;
}
const waste = levels => { const inside = within(levels.map(([x, y, r]) => ({x, y, R: r + 2.6}))); return () => -9; };  // before the rest is known

// ---------- its colours ----------

// By how light they are: the offices are the brightest things there are, then what joins them, then the small buildings, and the ground is dark and nearly even.
const ASH = [0x4a3f3a, 0x574a42, 0x63554a, 0x6f5f52, 0x7a695a, 0x857361].map(rgb), SUN = [0x968067, 0xa58d6e].map(rgb), MUD = [0x473b35, 0x5a4a3f, 0x6d5a4a].map(rgb), CRACK = rgb(0x38322f), RUST = rgb(0x7d4a33);
const SEA = [0x5c686b, 0x505c60, 0x47535a, 0x3e4a51, 0x37424a].map(rgb), SCUM = [0x7f7c75, 0x6d6e6b].map(rgb), GLINT = [0xa89878].map(rgb);
const CREEP = [0x3f5a3a, 0x4a6e3c, 0x5c8444].map(rgb);  // where green gets out
const LAWN = [0x36703f, 0x3a7741, 0x3f7d43, 0x458446].map(rgb), LONG = [0x30683d, 0x346f3f, 0x3a7741].map(rgb), BLOOM = [0x9c6382, 0xb08097, 0xb9b8ac, 0xaf9f68].map(rgb), EARTH = [0x55473a, 0x5e4e3f].map(rgb), CROP = [0x527f49, 0x628c50, 0x447648].map(rgb);
const LAKE = [0x6fa8a2, 0x4b9191, 0x3b8286, 0x34787e, 0x2e6e76, 0x29656e].map(rgb), LILY = [0x3f7d43, 0xb08097].map(rgb), STONE = [0x99978f, 0x86857f, 0x6d6f70].map(rgb);
// On the map all of it is somewhat lighter, as from far off it would be too dark next to the towers.
const light = ink => ink.map((v, k) => Math.min(255, Math.round(v * 1.16 + [9, 9, 6][k])));
export const INKS = [];   // by the numbers that `pick` gives
const FAR = [];           // the same as the map has them
const at = {};
for (const [name, list] of Object.entries({ASH, SUN, GLINT, MUD, CRACK: [CRACK], RUST: [RUST], SEA, SCUM, CREEP, LAWN, LONG, BLOOM, EARTH, CROP, LAKE, LILY, STONE})) at[name] = INKS.length, INKS.push(...list), FAR.push(...list.map(light));
export const HUES = {ASH, MUD, SEA, SCUM, CREEP, LAWN, LONG, BLOOM, EARTH, CROP, LAKE, STONE, CRACK, RUST};

export function pick(deep, tint, i, v, b = BAYER[(v & 3) * 4 + (i & 3)], crop = 0, face = 0) {
  const p = patches(), slow = p[tiled(i >> 1, v)], quick = p[tiled(i * 2 + 90, v * 4 + 40)], fine = p[tiled(i * 5 + 11, v * 9 + 70)];
  if (tint > INSIDE) {
    if (face) return at.STONE + Math.min(2, face - 1);
    if (deep > 0) {
      if (deep < .14) return at.LAKE;
      if (deep > .22 && deep < .9 && slow > .6 && p[tiled(i * 7 + 5, v * 13 + 9)] > .8) return at.LILY + +(fine > .93);
      if (quick > .86 && b > .4) return at.LAKE + 1;  // a glint
      return at.LAKE + cap(Math.floor(1.4 + deep * 2.2 + (slow - .5) * 1.2 + (b - .5) * .8), 1, 5);
    }
    if (deep > -.09) return at.STONE + +(b > .8);  // a kerb of white stone round the water
    const kind = Math.floor((tint - 20) / 10), lush = tint - 20 - kind * 10;
    if (kind === 3) { const row = (i + 2 * v) % 8; return row < 3 ? at.EARTH + +(b > .6) : at.CROP + ((i * 7 + (i + 2 * v >> 3) * 5) % 9 < 2 ? 1 : ((i + 2 * v) >> 3) % 3 === 0 ? 2 : 0); }
    if (kind === 2 && fine > .88) return at.BLOOM + ((i >> 3) + (v >> 2) * 3) % 4;
    if (kind === 1) return at.LONG + cap(Math.floor(lush * .5 + (b - .5) * 1.2), 0, 2);
    return at.LAWN + cap(Math.floor(lush * .62 + (slow - .5) + (b - .5) * .9), 0, 3);
  }
  if (face) return at.MUD + +(face > 1 + b);
  if (deep > 0) {
    if (quick > .9 && fine > .8 && b > .4) return at.GLINT;  // the low sun on it
    if (deep < .1 + slow * .12) return at.SCUM + +(b > .6);
    if (Math.abs(deep - .5 - slow * .4) < .05 && quick > .5) return at.SCUM + 1;
    return at.SEA + cap(Math.floor(deep * .8 + (slow - .5) * 1.3 + (b - .5) * .8 + .3), 0, 4);
  }
  if (tint > 8.6) return b * .9 + fine * .5 < (tint - 8.6) * .75 ? at.CREEP + cap(Math.floor(slow * 3.4), 0, 2) : at.ASH + 2 + +(b > .6);
  if (tint > BED) {  // cracked mud
    const cell = p[tiled(i * 9, v * 17)];
    return Math.abs(cell - .5) < .05 ? at.CRACK : at.MUD + cap(Math.floor((tint - BED) * 1.1 + (b - .5) * .8 + .4), 0, 2);
  }
  if (deep > -.5 - slow * .8) return at.MUD + +(b > .5);  // wet
  if (fine > .985) return at.RUST;
  if (Math.abs(p[tiled(i * 4 + 60, v * 8 + 20)] - .5) < .012 && slow > .42) return at.CRACK;
  // The sun is low, on the left, so every ridge has a bright side and a dark one.
  const slope = slow - p[tiled((i >> 1) - 3, v - 2)];
  if (slope > .13 + b * .1 && tint > 1.4) return at.SUN + +(slope > .24 + b * .06);
  return at.ASH + cap(Math.floor(tint + .9 + slope * 7 + (b - .5) * .9), 0, 5);
}
const coarse = (deep, tint, i, v) => { const n = pick(deep, tint, i * 4, v * 4, .5); return n === at.EARTH || n === at.EARTH + 1 ? at.CROP : n; };  // rows of crops would be thick stripes there

// ---------- paths ----------

// The square in the middle of each city, a terrace round every house, and flagstone paths that wind between them with a line of light along both edges.
function* paths({W, H, dot, tile, yards, streets, awake, lots, domes: all}, take, {asleep, awake: lively, footprint, outside, box, grain}) {
  const flat = take(Uint8Array, W * H), p = patches();
  const stone = look => (u, v) => { const joint = p[tiled(u >> 1, v)]; return look.pave[+((((u >> 2) * 7 + (v >> 1) * 13) % 11 < 4) !== joint > .7)]; };
  const disc = (x, y, r, ink) => {
    const [u, v] = dot(x, y), a = r * 16 * Math.SQRT2, b = a / 2;
    for (let j = Math.max(-Math.ceil(b), -v); j <= b && v + j < H; j++) {
      const q = 1 - (j / b) ** 2;
      if (q < 0) continue;
      const reach = Math.floor(a * Math.sqrt(q));
      for (let i = Math.max(-reach, -u); i <= reach && u + i < W; i++) flat[(v + j) * W + u + i] = typeof ink === 'number' ? ink : ink(u + i, v + j);
    }
  };
  const [x0, y0] = tile(0, 0), looks = key => awake.has(key) || key === null ? lively : asleep;
  for (const s of yards) if (s[2] < 2) disc(s[0], s[1], 1.5, stone(looks(s.key)));  // by the platforms
  yield;
  const roads = new Map(), thin = (line, n) => line.filter((_, k) => k % n === 0), here = s => s.points.filter(([x, y]) => all.some(d => Math.hypot(d.x - x, d.y - y) < d.R - 2.2));
  for (const s of streets) (roads.get(s.key) ?? roads.set(s.key, []).get(s.key)).push(...thin(here(s), 3));
  for (const [n, lot] of lots.entries()) {
    const feet = footprint(lot), points = feet.flat(), look = looks(lot.key), ink = stone(look);
    if (!points.length) continue;
    const mx = points.reduce((t, q) => t + q[0], 0) / points.length, my = points.reduce((t, q) => t + q[1], 0) / points.length;
    let to = null, best = 5;
    for (const q of roads.get(lot.key) ?? []) { const d = Math.hypot(q[0] - mx, q[1] - my); if (d < best) best = d, to = q; }
    const bend = ((n * 7) % 5 - 2) * .16;
    for (let d = 0; to && d < best; d += .1) { const f = d / best, off = Math.sin(f * Math.PI) * bend; disc(mx + (to[0] - mx) * f - (to[1] - my) / best * off, my + (to[1] - my) * f + (to[0] - mx) / best * off, .3, ink); }
    const foot = points.length ? feet : [], wide = .34;
    for (const f of foot) {
      const far = outside(f), [l, t, r, b] = box(f, wide, dot);
      for (let v = Math.max(0, t); v < Math.min(H - 1, b + 2); v += 2) for (let u = Math.max(0, l); u < Math.min(W - 1, r + 2); u += 2) {
        const a = (u + 1) / 16, e = (v + 1) / 8, out = far(x0 + (a + e) / 2, y0 + (e - a) / 2);
        if (out <= wide) for (const k of [v * W + u, v * W + u + 1, v * W + W + u, v * W + W + u + 1]) flat[k] = out > wide - .1 ? look.curb : ink(k % W, k / W | 0);
      }
    }
    if (n % 24 === 23) yield;
  }
  for (const [r, ink] of [[.56, l => l.curb], [.47, stone]]) for (const s of streets) { const look = looks(s.key); for (const [x, y] of here(s)) disc(x, y, r, ink(look)); yield; }
  for (const s of streets) { const line = here(s); if (line.length) for (const [x, y] of [line[0], line.at(-1)]) if (far(line[0], line.at(-1)) > 3) disc(x, y, .95, looks(s.key).curb), disc(x, y, .86, stone(looks(s.key))); }  // a small terrace where each ends
  for (const s of streets) here(s).forEach(([x, y], n, line) => {  // lights in both edges, a dash at a time
    if (n % 5 > 1 || n < 1) return;
    const [a, b] = line[n - 1], l = Math.hypot(x - a, y - b) || 1;
    if (l > 1) return;
    for (const w of [-.44, .44]) { const [u, v] = dot(x - (y - b) / l * w, y + (x - a) / l * w); for (const i of [u, u + 1]) if (i >= 0 && v >= 0 && i < W && v < H) flat[v * W + i] = looks(s.key).line; }
  });
  for (const d of all) if (!d.center) {  // the square, with rings in its paving
    const key = streets.find(s => Math.hypot(s.mid[0] - d.x, s.mid[1] - d.y) < .1)?.key, look = looks(key), [cu, cv] = dot(d.x, d.y);
    disc(d.x, d.y, 2.05, look.curb), disc(d.x, d.y, 1.95, (u, v) => { const r = Math.hypot(u - cu, (v - cv) * 2) / 22.6; return Math.abs(r - 1.4) < .07 ? look.line : Math.floor(r * 4) % 2 ? look.road : look.pave[+(grain(u >> 1, v >> 1) > .7)]; });
  }
  return flat;
}

// ---------- what stands there ----------

const TREES = ['sol-tree-0', 'sol-tree-1', 'sol-tree-2'], PALMS = ['sol-palm-0', 'sol-palm-1'], PINK = ['sol-blossom-0', 'sol-blossom-1'], DEAD = ['sol-dead-0', 'sol-dead-1', 'sol-dead-2', 'sol-stump-0', 'sol-stump-1'];
const RUINS = ['sol-ruin-0', 'sol-ruin-1', 'sol-ruin-2', 'sol-ruin-3', 'sol-ruin-4'], WRECKS = ['sol-wreck-0', 'sol-wreck-1', 'sol-wreck-2'], RUBBLE = ['sol-rubble-0', 'sol-rubble-1'];
export const GROWS = [...TREES, ...PALMS, ...PINK, 'sol-cypress', 'sol-fruit', 'sol-bush', 'sol-flower', 'sol-sprout', ...DEAD, ...RUINS, ...WRECKS, ...RUBBLE, 'sol-pylon'];
const woods = hills('groves', 2.2), drifts = hills('blossom', 3.4);
export function* wilds(land, hidden, plain) {
  const {W, H, tile, at, edge, field, rise, pond, clear, green, lots} = land, r = rng('gardens'), inside = within(land.domes), all = [], of = list => list[Math.floor(r() * list.length)];
  const house = new Map(), key = (x, y) => Math.floor(x / 3) * 4096 + Math.floor(y / 3);
  for (const q of lots) { const k = key(q.x + 1.5, q.y + 1.5); house.has(k) ? house.get(k).push(q) : house.set(k, [q]); }
  const free = (x, y) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of house.get(key(x + i * 3, y + j * 3)) ?? []) if (Math.abs(q.x + 1.5 - x) < 1.75 && Math.abs(q.y + 1.5 - y) < 1.75) return false; return true; };
  const roads = new Set();
  for (const s of land.streets) s.points.forEach(([x, y]) => { for (const [a, b] of [[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6]]) roads.add(Math.round((x + a) * 2) * 8192 + Math.round((y + b) * 2)); });
  const track = new Set();
  for (const [x, y] of land.line) for (const [a, b] of [[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]]) track.add(Math.round((x + a) * 2) * 8192 + Math.round((y + b) * 2));
  const on = (set, x, y) => set.has(Math.round(x * 2) * 8192 + Math.round(y * 2));
  for (const d of land.domes) for (let y = -d.R; y < d.R; y += .62) for (let x = -d.R; x < d.R; x += .62) {
    const a = d.x + x + r() * .62, b = d.y + y + r() * .62, luck = r(), more = r(), out = Math.hypot(a - d.x, b - d.y);
    if (out > d.R - .75 || out < 2.4 || !free(a, b) || on(roads, a, b) || on(track, a, b)) continue;
    const [u, v] = at(a, b);
    if (field(pond, u, v) > -.32) continue;
    const kind = growing(a, b), belt = out > d.ext + 1.6, z = field(rise, u, v), wet = field(pond, u, v) > -1;
    const wood = woods(a, b), pink = drifts(a, b) > .7;  // they grow in groves, with open lawn between them, and the blossom keeps together
    if (luck > (kind === 3 ? .07 : wood > .57 ? .6 : belt ? .08 : .04)) continue;
    const what = kind === 3 ? 'sol-fruit' : pink && more < .7 ? (more < .5 ? of(PINK) : 'sol-flower') : more < .5 ? of(belt || wood > .6 ? TREES : ['sol-bush', 'sol-flower', TREES[1]]) : more < (wet ? .78 : .56) ? of(PALMS) : more < .84 ? 'sol-cypress' : more < .94 ? 'sol-bush' : 'sol-flower';
    all.push([u, v, what, z]);
  }
  yield;
  const ruined = hills('ruined', 11), burnt = hills('burnt', 5), out = (u, v, need) => { const [x, y] = tile(u, v); return inside(x, y) < -need && field(clear, u, v) > 1.2 && edge(u, v) > .08; };
  const free2 = [], room = (u, v, wide) => !free2.some(q => Math.abs(q[0] - u) < (q[2] + wide) / 2 && Math.abs(q[1] - v) < (q[2] + wide) / 4) && !!free2.push([u, v, wide]);
  // Whether something this wide and high would stand before a dome or the railway.
  const hides = (u, v, wide, high) => { for (let b = v + 8; b > v - high; b -= 14) for (let a = u - wide / 2; a <= u + wide / 2; a += 14) if (inside(...tile(a, b + 20)) > -1.2 || field(clear, a, b) < .9) return true; return false; };
  for (let n = 0, many = W * H / 4200; n < many; n++) {  // what's left of the old city, most of it far off at the back
    const u = r() * W, v = r() * H, what = of(RUINS), back = v < H * .3, high = {'sol-ruin-3': 110, 'sol-ruin-0': 92}[what] ?? 60;
    if (!out(u, v, 2.4) || ruined(...tile(u, v)) < (back ? .5 : .66) || field(pond, u, v) > .25 || hides(u, v, 56, high) || !room(u, v, 56)) continue;
    all.push(plain ? [u, v, {width: 1, kind: what, wide: 56, high}, field(rise, u, v)] : [u, v - 16, what, field(rise, u, v)]);  // from a train they're built, see ride.js
    for (let k = 0; k < 3; k++) { const a = u + (r() - .5) * 90, b = v + (r() - .5) * 44; if (out(a, b, 1.5) && field(pond, a, b) < -.1) all.push([a, b, of(RUBBLE), field(rise, a, b)]); }
  }
  yield;
  for (let n = 0, many = W * H / 9000; n < many; n++) {  // ships that lie where the water left them
    const u = r() * W, v = r() * H, deep = field(pond, u, v), what = of(WRECKS), big = what === 'sol-wreck-2';
    if (deep < -2.6 || deep > .7 || field(green, u, v) > 8 || !out(u, v, 3) || hides(u, v, big ? 130 : 80, 50) || !room(u, v, big ? 220 : 150)) continue;
    all.push(plain ? [u, v, {width: 1, kind: what, wide: big ? 130 : 80, high: 30}, field(rise, u, v)] : [u - (big ? 34 : 19), v - (big ? 18 : 11), what, field(rise, u, v) - 3]);
  }
  for (let py = 0; py < H; py += 12) for (let px = 0; px < W; px += 22) {
    const u = px + r() * 22, v = py + r() * 12, luck = r(), [x, y] = tile(u, v), d = -inside(x, y);
    if (field(pond, u, v) > -.4 || field(clear, u, v) < 1 || edge(u, v) < .08 || d < .9) continue;
    if (d < 3.4) { if (luck < .4) all.push([u, v, luck < .26 ? 'sol-sprout' : 'sol-bush', field(rise, u, v)]); continue; }  // planted by the drones
    if (luck < (burnt(x, y) > .58 ? .5 : .045)) all.push([u, v, of(DEAD), field(rise, u, v)]);
    else if (luck > .985) all.push([u, v, of(RUBBLE), field(rise, u, v)]);
    else if (luck > .982 && !hides(u, v, 24, 50) && room(u, v, 40)) all.push([u, v, 'sol-pylon', field(rise, u, v)]);
  }
  return all.filter(([u, v, , z]) => !hidden(u, v, Math.round(v - z) - 2));
}

export const land = {shape, shore: false, lift: 5, sunk: 3, cut: false, river: false, fields: false, bores: () => [], bare: waste, tree: () => null};
export const paint = {
  ...some(meadow.paint, 'crops grass water'), inks: FAR, pick, coarse, quick: null, scatter: wilds, grows: GROWS, over: behind, streets: paths, lamps: false,
  paving: [[0x6f695e, 0x756e63, 0x7f786c, 0x68625a, 0x857a60], [0x898172, 0x908878, 0x9f9786, 0x7e7668, 0xb3a279]], dirt: 0x6a5a48,
  rails: {sleeper: 0x7d6448, rail: 0x70757f, cope: 0xc9c7c0, ballast: [0x8f8c87, 0x85827e]},
  bridge: {stone: [0xc9c7c0, 0xb9b7b1, 0x98979a], dim: [0x75767f, 0x696a73]},
};
