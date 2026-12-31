// The dust: dark seas and pale rough land, craters of every size, a rille, and black shadows with hard edges, as there's no air to soften them. Also what
// stands and lies about out there, and the decks that cities stand on.
import {BAYER, hills, patches, pen, rgb, rng, sheetOf, tiled} from '../../ground.js';
import {domes} from './dome.js';

const ease = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); }, cap = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), {hypot, floor, ceil, round, PI, cos, sin} = Math;

// ---------- how it lies ----------

// What `pond` says here, as there's no water: at LIT and above the sun is on it, below that it's in the shadow, the deeper the lower, and under ICE there's ice too.
const LIT = -5, ICE = -11;
const SUN = {across: 8, down: 2.2, drop: 5.2};  // which way shadows fall, in pixels of the flat map, and how much lower they get over that much

// Places where people work out there, as [kind, how many tiles around it are theirs, how many there are for each million pixels, how far from a city].
const CAMPS = [['pad', 2.9, .24, 6], ['rocket', 2.9, .16, 8], ['solar', 3.4, .3, 6], ['ear', 1.9, .16, 8], ['dig', 2.5, .2, 10], ['drill', 1.8, .16, 9], ['first', 2.2, .1, 14], ['ear', 1.9, .1, 13]];
function camps({W, H, tile, edge, field}, clear, homes, far) {
  const r = rng('camps'), out = [], million = W * H / 1e6;
  const spots = Array.from({length: 2400}, () => { const u = r() * W, v = r() * H, [x, y] = tile(u, v); return {u, v, x, y, rim: edge(u, v), home: Math.min(...homes.map(d => hypot(d[0] - x, d[1] - y) - d[2])), rail: far(x, y)}; });
  for (const [kind, wide, many, away] of CAMPS) for (let n = 0, all = kind === 'first' || kind === 'rocket' ? 1 : Math.max(1, round(many * million)); n < all; n++) {
    const p = spots.filter(p => p.rim > .75 && p.home > wide + 1.4 && p.rail > wide + 1.3 && field(clear, p.u, p.v) > wide && !out.some(q => hypot(q.x - p.x, q.y - p.y) < q.wide + wide + 1)).sort((a, b) => Math.abs(a.home - away - wide) - Math.abs(b.home - away - wide))[floor(r() * 3)];
    if (p) out.push({kind, x: p.x, y: p.y, wide, turn: r()});
  }
  return out;
}

// Finds room for the craters, the largest first. There are few, as the cities are what's looked at: a small one may lie in a large one, or on its rim. `fresh` ones have bright rays all round.
function craters({W, H, tile, edge}, homes, places, far) {
  const r = rng('craters'), all = [], million = W * H / 1e6;
  const size = n => n < million * .75 ? 5.6 + r() * 4.4 : 3.1 + r() ** 1.4 * 2.4;
  for (let n = 0, tries = 0; n < million * 2.5 && tries < 6000; tries++) {
    const u = r() * W, v = r() * H, [x, y] = tile(u, v), s = size(n);
    if (homes.some(d => hypot(d[0] - x, d[1] - y) < d[2] + 3 + s * 1.15) || places.some(p => hypot(p.x - x, p.y - y) < p.wide + s * 1.2)) continue;
    if (all.some(q => { const d = hypot(q.x - x, q.y - y); return s > q.s * .42 ? d < (s + q.s) * 1.12 : d > q.s * .72 && d < q.s * 1.1 + s; })) { if (tries % 40 === 39) n++; continue; }
    all.push({x, y, s, p: r() * 6.28, q: r() * 6.28, fresh: s < 5.4 && r() < .3 && edge(u, v) > .5, old: r() < .3, ice: r() < .3}), n++;
  }
  return all;
}

// A rille, where lava once ran: a winding trench.
function rille({W, H, tile}, homes) {
  const r = rng('rille'), a = r() * 6, b = r() * 6, from = [W * (.02 + r() * .1), H * (.2 + r() * .55)], to = [W * (.9 + r() * .08), H * (.25 + r() * .5)], out = [];
  for (let k = 0; k <= 700; k++) {
    const t = k / 700, w = sin(t * 9 + a) * .1 + sin(t * 31 + b) * .035 + sin(t * 74 + a) * .012;
    const [x, y] = tile(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + w * H), room = Math.min(...homes.map(d => hypot(d[0] - x, d[1] - y) - d[2]));
    out.push([x, y, (.75 + .25 * sin(t * 50)) * ease((room - 3.5) / 2.5) * ease(sin(t * 17 + b) * 2.2 + 1.5)]);  // it ends well before a city, and is buried here and there
  }
  return out;
}

// Lays out the land, and once the cities are level works out where the shadows fall.
export function lie(g, {clear, rise, pond, green, mean}, {levels, streets, rail}) {
  const {cells, cols, rows, X, Y, at} = g, homes = domes(levels), line = rail.line.filter((_, n) => n % 6 === 0);
  // How far the track is. Two points in a row are at most `pace` apart, so from one that's far off the next few can't be the nearest.
  const pace = line.reduce((most, p, n) => n ? Math.max(most, hypot(p[0] - line[n - 1][0], p[1] - line[n - 1][1])) : most, 1e-6);
  const far = (x, y) => { let d = 1e9; for (let n = 0; n < line.length;) { const u = line[n][0] - x, v = line[n][1] - y, e = Math.sqrt(u * u + v * v); if (e < d) d = e; n += Math.max(1, Math.ceil((e - d) / pace - 1e-6)); } return d; };
  const places = camps(g, clear, homes, far), holes = craters(g, homes, places, far), bump = hills('hills', 6.5), swell = hills('swell', 17), sea = hills('seas', 15), tone = hills('tone', 12), wrinkle = hills('wrinkle', 9);
  for (let k = 0; k < cells; k++) {
    const x = X[k], y = Y[k], rough = ease((sea(x, y) - .4) / .12), free = ease((clear[k] - 2) / 7), ridge = Math.max(0, 1 - Math.abs(wrinkle(x, y) - .5) * 26);
    rise[k] = mean(x, y) + ((bump(x, y) - .4) * 15 * rough + (swell(x, y) - .5) * 30 + ridge * ridge * 2 * (1 - rough)) * free;
    green[k] = 1.2 + rough * .9 + (tone(x, y) - .5) * .8;
  }
  const around = (x, y, r, tell) => {  // every cell less than `r` tiles away
    const [u, v] = at(x, y), a = r * 22.7 / 8, i1 = Math.min(cols - 1, floor(u / 8 + a)), j1 = Math.min(rows - 1, floor(v / 8 + a / 2));
    for (let j = Math.max(0, Math.ceil(v / 8 - a / 2)); j <= j1; j++) for (let i = Math.max(0, Math.ceil(u / 8 - a)), k = j * cols + i; i <= i1; i++, k++) { const d = hypot(X[k] - x, Y[k] - y); if (d < r) tell(k, d); }
  };
  const cold = new Uint8Array(cells);  // where ice may be
  for (const q of holes) {
    const deep = Math.min(40, 6.2 * q.s ** .84) * (q.old ? .62 : 1), lip = deep * (q.old ? .16 : .34), flat = q.s > 4.6 ? .5 : .34, top = q.fresh ? 5.5 : 2.1;
    around(q.x, q.y, q.s * top, (k, d) => {
      const a = Math.atan2(Y[k] - q.y, X[k] - q.x), side = ((X[k] - q.x) * .96 - (Y[k] - q.y) * .28) / (d || 1), t = d / q.s / (1 + sin(a * 3 + q.p) * .045 + sin(a * 7 + q.q) * .025);
      if (t < 1) {
        const w = ease((t - flat) / (1 - flat)), step = q.s > 4.6 ? sin(w * PI * 4) * .035 : 0;  // the walls of a large one came down in steps
        rise[k] += -deep + (deep + lip) * (w + step) + (q.s > 4.8 ? deep * .62 * Math.exp(-((t / .15) ** 2)) : 0);
        green[k] += t > .84 ? (q.old ? 1 : 2.4) : side * w * (q.old ? 1 : 2.6) - (1 - w) * 1;
        if (q.ice) cold[k] = 1;
      } else if (t < 2.1) rise[k] += lip * (1 - ease((t - 1) / 1.1)), green[k] += (1 - ease((t - 1) / .8)) * (q.old ? .3 : .9 - side * .9);
      if (q.fresh && t > .9) {  // what flew out of it lies in rays
        const ray = Math.max(0, sin(a * 5 + q.p) * .5 + sin(a * 9 + q.q) * .35 + sin(a * 17 + q.p * 3) * .3);
        green[k] += ray * 1.7 * (1 - ease((t - 1) / (top - 1)));
      }
    });
  }
  for (const [x, y, deep] of rille(g, homes)) if (deep > .05) around(x, y, 1.1, (k, d) => { const w = deep * (1 - ease((d - .3) / .8)); if (w > cold[k] / 200) { const more = w - (g.dug?.[k] ?? 0); if (more > 0) (g.dug ??= new Float32Array(cells))[k] = w, rise[k] -= more * 13; } });
  delete g.dug;
  for (const p of places) {  // they've levelled the ground there
    let z = 0, many = 0;
    around(p.x, p.y, p.wide * .6, k => { z += rise[k], many++; });
    p.z = many ? z / many : 0;
    around(p.x, p.y, p.wide + 2.2, (k, d) => { rise[k] = p.z + (rise[k] - p.z) * ease((d - p.wide * .8) / (p.wide * .2 + 2.2)); });
  }
  return () => {
    for (const [x, y, r, z] of homes) around(x, y, r + 6, (k, d) => { rise[k] = z + (rise[k] - z) * ease((d - r - 3) / 3); });
    for (let k = 0; k < cells; k++) {  // it levels out towards the edge of the map, as the plain beyond is flat
      const c = k % cols, r = floor(k / cols), d = Math.min(c, cols - 1 - c, 2 * r, 2 * (rows - 1 - r));
      if (d < 18) rise[k] *= ease(d / 18);
    }
    dark(g, rise, pond, SUN.drop);
    for (const q of holes) around(q.x, q.y, q.s, (k, d) => {  // the wall towards the sun hides it: a clean crescent
      const x = (X[k] - q.x) / q.s, y = (Y[k] - q.y) / q.s, off = q.old ? .26 : .46, e = hypot(x - .96 * off, y + .28 * off) - 1;
      pond[k] = LIT - cap(e * q.s * 2.4, -3.6, 3.4);
    });
    const ice = hills('ice', 1.6);
    for (let k = 0; k < cells; k++) if (cold[k] && pond[k] < LIT - 1.2 && ice(X[k], Y[k]) > .58) pond[k] = ICE - 4;
    const gates = rail.stops.map(s => ({key: s.key, x: s.x, y: s.y, dir: [...s.dir], along: [...s.along], at: s.at}));
    // Whose each dome is, null being the data center's.
    const owners = homes.map(h => streets.find(q => hypot(q.mid[0] - h[0], q.mid[1] - h[1]) < .01)?.key ?? null), rims = holes.map(({x, y, s, p, q, old}) => ({x, y, s, p, q, old}));
    return {homes: homes.map((h, n) => [...h, owners[n]]), places, gates, rims, trails: trails(g, rise, homes, places, far)};
  };
}
// Shadows: a line from the sun grazes whatever is highest, and all that's under it is dark. `pond` says how far under, or how far above it is.
export function dark({cols, rows, cells}, rise, pond, drop) {
  const over = Float32Array.from(rise.subarray(0, cells)), back = SUN.down / 8;
  for (let i = 0; i < cols; i++) for (let j = 0, k = i; j < rows; j++, k += cols) {
    let from = -1e9;
    if (i) { const q = k - 1, p = j ? q - cols : q; from = over[q] * (1 - back) + over[p] * back - drop; }
    pond[k] = LIT - cap((from - rise[k]) * .4, -3.6, 3.4);
    over[k] = Math.max(rise[k], from);
  }
}

// Where rovers go: from the places out there to the nearest bubble, round the craters and never over the railway.
function trails({cols, rows, cells, X, Y, at, tile}, rise, homes, places, far) {
  const shut = new Uint8Array(cells), out = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i;
    shut[k] = +(i < 3 || j < 3 || i > cols - 4 || j > rows - 4 || Math.abs(rise[k + 1] - rise[k - 1]) > 5.5 || Math.abs(rise[k + cols] - rise[k - cols]) > 6 || homes.some(d => hypot(d[0] - X[k], d[1] - Y[k]) < d[2] + .55) || far(X[k], Y[k]) < 1.1);
  }
  const near = [-1, 1, -cols, cols, -cols - 1, -cols + 1, cols - 1, cols + 1];
  for (const p of places) {
    const [u, v] = at(p.x, p.y + p.wide * .2), start = round(v / 8) * cols + round(u / 8), came = new Int32Array(cells).fill(-1), todo = [start];
    came[start] = start;
    let end = -1;
    for (const q of todo) {
      if (q !== start && homes.some(d => hypot(d[0] - X[q], d[1] - Y[q]) < d[2] + 1.1)) { end = q; break; }
      if (todo.length > 60000) break;
      for (const d of near) { const n = q + d; if (n >= 0 && n < cells && !shut[n] && came[n] < 0) came[n] = q, todo.push(n); }
    }
    if (end < 0) continue;
    let way = [];
    for (let q = end; ; q = came[q]) { way.push([X[q], Y[q]]); if (q === start) break; }
    for (let n = 0; n < 24; n++) way = way.map((p, k) => k && k < way.length - 1 ? [(way[k - 1][0] + p[0] + way[k + 1][0]) / 3, (way[k - 1][1] + p[1] + way[k + 1][1]) / 3] : p);
    const line = [];  // its points .2 tiles apart
    for (let k = 1, left = 0; k < way.length; k++) {
      const [a, b] = way[k - 1], [x, y] = way[k], d = hypot(x - a, y - b);
      for (; left < d; left += .2) line.push([a + (x - a) * left / d, b + (y - b) * left / d]);
      left -= d;
    }
    if (line.length > 14) out.push({kind: p.kind, line});
  }
  return out;
}

// ---------- its colours ----------

export const DUST = [0x504e60, 0x615f72, 0x757386, 0x8b899a, 0xa3a1af, 0xc0bec8, 0xdedce1].map(rgb), SHADE = [0x1a1826, 0x262336].map(rgb), FROST = [0x1d3c5a, 0x3b7ea8, 0xa6e2f2].map(rgb);
export const INKS = [...DUST, ...SHADE, ...FROST], HUES = {DUST, SHADE, FROST};
const NIGHT = 7, COLD = 9, PALEST = 6;
export function pick(deep, tint, i, v, b) {
  const p = patches(), slow = p[tiled(i >> 1, v)];
  if (deep < LIT + (b - .5) * .3) return deep > ICE ? NIGHT : slow > .8 ? COLD + 2 : slow > .5 ? COLD + 1 : COLD;
  return cap(floor(tint + (slow - .5) * .22 + (b - .5) * .3 + .5), 0, PALEST);  // flat patches, that only mix where they meet
}
export const coarse = (deep, tint) => deep < LIT ? NIGHT : cap(round(tint), 0, PALEST);

// ---------- the decks that cities stand on ----------

// Plain paths, `pave` with an edge of `curb`, over a dark floor, `road`, with a few large fields on it, `line`. Nothing here may be louder than an office.
// The fields lie in rings, two out of five places have one, and there's bare floor round each.
const bed = (x, y, d, look) => {
  const ring = floor(d / 2.4), part = Math.max(3, round(d * .8)), a = Math.atan2(y, x) / 2 / PI * part + ring * .37, across = d - ring * 2.4, along = (a - floor(a)) * 2 * PI * d / part;
  return (ring * 3 + floor(a)) % 5 < 2 && across > .3 && across < 2.1 && along > .3 ? look.line : look.road;
};
// What's at each spot of the deck of `home`, given as `ink(x, y, slab)` from its middle, `slab` from 0 to 1 saying which of the two slabs it has.
export function deck({streets, yards}, [cx, cy, r], key, look) {
  const own = streets.filter(s => hypot(s.mid[0] - cx, s.mid[1] - cy) < .01), here = key === null ? [] : yards.filter(y => y.key === key && hypot(y[0] - cx, y[1] - cy) < r - 1), ringed = own.length > 2 ? 3.75 * 1.5 : -9;
  const ways = own.slice(0, 2).map(({points}) => { const a = points[0], b = points.at(-1), l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  return (x, y, slab) => {
    const d = hypot(x, y);
    // How far this is from the nearest edge of what's paved, below 0 on the paving.
    let edge = Math.min(r - 1.05 - d, Math.abs(d - ringed) - .42, key === null ? -1 : 99);
    for (const [c, s] of ways) edge = Math.min(edge, d < 2.2 ? 9 : Math.abs(x * s - y * c) - .4);  // they go round the building in the middle
    for (const q of here) { const f = hypot(q[0] - cx - x, q[1] - cy - y) - 1.86; if (f < edge) edge = f; }
    if (key === null && Math.abs(d - 4.3) < .07) return look.curb;
    return Math.abs(edge) < .055 || d > r - .3 && d < r - .2 ? look.curb : edge < 0 ? look.pave[+(slab > .35)] : bed(x, y, d, look);
  };
}
export function* decks(land, take, {asleep, awake, box, grain}) {
  const {W, H, dot, tile, homes, streets, awake: lively, yards} = land, flat = take(Uint8Array, W * H), noise = patches();
  for (const [n, [cx, cy, r]] of homes.entries()) {
    const key = homes[n][4] ?? streets.find(s => hypot(s.mid[0] - cx, s.mid[1] - cy) < .01)?.key ?? null, ink = deck(land, homes[n], key, key === null || lively?.has(key) ? awake : asleep);
    const [left, top, right, bottom] = box([[cx - r, cy], [cx + r, cy], [cx, cy - r], [cx, cy + r]], .1, dot), wide = r * 22.63, [mx, my] = dot(cx, cy), [x0, y0] = tile(0, 0);
    for (let v = Math.max(0, my - ceil(wide / 2)) & ~1; v < Math.min(H - 1, my + wide / 2); v += 2) for (let u = Math.max(0, mx - ceil(wide)) & ~1; u < Math.min(W - 1, mx + wide); u += 2) {
      const a = (u + 1) / 16, e = (v + 1) / 8, x = x0 + (a + e) / 2 - cx, y = y0 + (e - a) / 2 - cy, d = hypot(x, y);
      if (d > r - .05) continue;
      const b = grain(u >> 1, v >> 1), slab = (floor(u / 8 + v / 4) + floor(v / 4 - u / 8)) & 1;
      const colour = ink(x, y, noise[tiled(u >> 2, v >> 1)] * .7 + slab * .3 - b * .3);
      flat[v * W + u] = flat[v * W + u + 1] = flat[v * W + W + u] = flat[v * W + W + u + 1] = colour;
    }
    if (n % 3 === 2) yield;
  }
  return flat;
}
// The track: a low white deck with a slot in it, that a train floats over. Over a crater it goes straight on, on slim piers.
export function* rails(land, {spot, glow, pack}) {
  const {field, over, run, natural, bridge, line} = land, N = line.length, ink = h => pack(rgb(h)), [DECK, EDGE, SLOT, WALL, LOW, PIER, FOOT, LAMP] = [0xb9bbc9, 0xf0eff2, 0x35354a, 0x7e8096, 0x55566c, 0xc3c5d1, 0x6c6e84, 0x7fe3ea].map(ink);
  const WIDE = .44, at = (n, w) => { const m = floor(n), f = n - m, [a, b] = over(m, w), [c, d] = over(m + 1, w), i = (m % N + N) % N; return [a + (c - a) * f, b + (d - b) * f - run[i] - (run[(i + 1) % N] - run[i]) * f]; };
  const front = n => over(n, WIDE)[1] >= over(n, -WIDE)[1] ? WIDE : -WIDE;
  for (let n = 0; n < N; n++) if (n % 18 === 0) {  // the piers
    let part = true;
    for (let k = -4; k <= 4; k++) part &&= !!bridge[(n + k + N) % N];
    if (!part) continue;
    const [u, v] = at(n, 0), deep = round(run[n] - natural[n]), f = field(glow, u, v + run[n]), x = round(u);
    for (let y = 0; y <= deep; y++) for (let i = -2; i <= 2; i++) spot(x + i, round(v) + y, i < 0 ? PIER : i > 1 ? LOW : WALL, f);
    for (let i = -5; i <= 5; i++) for (let y = 0; y < 3; y++) if (Math.abs(i) + y * 2 < 8) spot(x + i, round(v) + deep + y - 1, y ? LOW : FOOT, f);
  }
  yield;
  for (let n = 0; n < N; n += .5) {  // its side that faces us, deeper on a bridge
    const [u, v] = at(n, front(floor(n))), f = field(glow, u, v), x = round(u), y = round(v), deep = bridge[floor(n)] ? 5 : 2;
    for (let k = 0; k <= deep; k++) for (let i = 0; i < 2; i++) spot(x + i, y + k, k < 2 ? WALL : LOW, f);
    if (n % 256 === 0) yield;
  }
  for (let n = 0; n < N; n += .5) for (let w = -WIDE; w <= WIDE; w += .035) { const [u, v] = at(n, w), x = round(u), y = round(v), f = field(glow, u, v); for (const i of [0, 1]) spot(x + i, y, Math.abs(w) < .1 ? SLOT : DECK, f); if (n % 512 === 511) yield; }
  for (const w of [-WIDE, WIDE]) for (let n = 0; n < N; n += .25) { const [u, v] = at(n, w); spot(round(u), round(v), n % 12 < 1 ? LAMP : EDGE, field(glow, u, v)); spot(round(u), round(v) - 1, n % 12 < 1 ? LAMP : EDGE, field(glow, u, v)); }
}
export const plant = r => { const u = r(); return u < .4 ? 'luna-tree-0' : u < .66 ? 'luna-tree-1' : u < .9 ? 'luna-tree-2' : u < .95 ? 'luna-bed' : 'luna-pool'; };

// ---------- what lies and stands about ----------

const ROCKS = [0, 1, 2, 3, 4, 5].map(n => `luna-rock-${n}`);
export const GROWS = [...ROCKS, 'luna-lander', 'luna-first', 'luna-flag', 'luna-ear', 'luna-panel', 'luna-digger', 'luna-heap', 'luna-drill', 'luna-crates', 'luna-mast'];
// What stands at each kind of place, as [sprite, x, y] from its middle, with the tile under the sprite's back corner at x, y.
export const FURNISH = {
  pad: () => [['luna-lander', -1.45, -1.45], ['luna-crates', 1.9, -1.4], ['luna-mast', -2.9, 1.6], ['luna-mast', 1.6, -2.9]],
  rocket: () => [['luna-mast', -2.9, 1.6], ['luna-mast', 1.6, -2.9], ['luna-crates', -1, 2.1]],
  solar: () => [-2.6, -1, .6, 2.2].flatMap(y => [-2.7, -.5, 1.7].filter(x => hypot(x + 1, y + .5) < 3.3).map(x => ['luna-panel', x, y])),
  ear: () => [['luna-ear', -1.25, -1.25]],
  dig: () => [['luna-digger', -1.9, -1.2], ['luna-heap', .9, -1.9], ['luna-heap', -.6, 1], ['luna-crates', -2.4, 1.2]],
  drill: () => [['luna-drill', -1, -1], ['luna-crates', 1, .2]],
  first: () => [['luna-first', -.8, -.8], ['luna-flag', 1.1, -.9]],
};
const known = new WeakMap();
// Rocks, more of them on the rough land and round the craters, and what people have put there: [u, v, sprite, height].
function lying(land) {
  if (known.has(land.rise)) return known.get(land.rise);
  const {W, H, tile, at, edge, field, rise, pond, clear, green, places = [], homes = []} = land, r = rng('rocks'), all = [], cluster = hills('rocks', 4);
  const level = (u, v) => Math.abs(field(rise, u + 8, v) - field(rise, u - 8, v)) < 7 && field(rise, u, v + 10) - field(rise, u, v - 4) < 6;
  const free = (x, y, more) => !homes.some(d => hypot(d[0] - x, d[1] - y) < d[2] + .8 + more) && !places.some(p => hypot(p.x - x, p.y - y) < p.wide - .4);
  for (let py = 0; py < H; py += 15) for (let px = 0; px < W; px += 28) {
    const u = px + r() * 28, v = py + r() * 15, luck = r(), kind = r(), [x, y] = tile(u, v), much = cluster(x, y) > .72 ? .16 : 0;
    if (luck > much || edge(u, v) < .1 || field(clear, u, v) < 1 || field(pond, u, v) < LIT || !level(u, v) || !free(x, y, .4)) continue;
    all.push([u, v, ROCKS[kind < .4 ? 2 : kind < .62 ? 5 : kind < .8 ? 0 : kind < .92 ? 1 : kind < .97 ? 3 : 4], field(rise, u, v)]);
  }
  for (const p of places) for (const [name, dx, dy] of FURNISH[p.kind](p)) { const [u, v] = at(p.x + dx + .5, p.y + dy + .5); all.push([u, v, name, field(rise, u, v)]); }
  known.set(land.rise, all);
  return all;
}
export function* strewn(land, hidden) {
  const all = lying(land).filter(([u, v, name, z]) => !name.startsWith('luna-rock') || !hidden(u, v, round(v - z) - 2));
  yield;
  return all;
}

// A small crater, `w` dots to either side: a pale rim, a dark crescent where its wall hides the sun, a pale one across from that, and a flat floor.
const pits = new Map();
export function pit(w, kind) {
  const old = kind & 1, turn = w > 5 ? kind : old, key = w * 8 + turn;
  if (pits.has(key)) return pits.get(key);
  const W = 2 * w + 6, H = w + 6, small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = image.data, wild = w > 5 ? .035 : 0, big = w > 12, light = a => [236, 233, 240, a], dim = a => [26, 24, 38, a];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + .5 - W / 2) / w, v = (j + .5 - H / 2) / w * 2, a = Math.atan2(v, u), t = hypot(u, v) * (1 + sin(a * 3 + turn) * wild + sin(a * 7 + turn * 2) * wild * .5), k = (j * W + i) * 4;
    let q = null;
    if (t < 1) {
      const e = hypot(u - (old ? .3 : big ? .42 : .55), v - .1);
      if (e > 1) q = dim(old ? 130 : 255);
      else if (big && !old && hypot(u, v) < .15) q = u < .02 ? light(120) : dim(150);  // a peak in its middle
      else if (hypot(u + (old ? .2 : .32), v + .05) > 1 - (big ? .04 : 0)) q = light(old ? 46 : 120);
      else q = dim(old ? 30 : 62);
    } else if (t < 1 + 1.6 / w) q = u < .2 ? light(old ? 60 : 150) : light(old ? 26 : 60);
    if (q) d.set(q, k);
  }
  c.putImageData(image, 0, 0);
  const out = sheetOf(W * 2, H * 2), k = pen(out);
  k.imageSmoothingEnabled = false, k.drawImage(small, 0, 0, W * 2, H * 2);
  pits.set(key, out);
  return out;
}

const THROWN = {'luna-lander': [18, 30], 'luna-first': [10, 12], 'luna-ear': [16, 34], 'luna-panel': [12, 12], 'luna-digger': [20, 18], 'luna-drill': [10, 36], 'luna-crates': [8, 9], 'luna-flag': [2, 14], 'luna-mast': [2, 14], 'luna-heap': [0, 0]};
// The shadow of what stands at u, v: long and black, and it falls to the right.
export function shadow(c, u, y, name, f) {
  const [w, up] = name.startsWith('luna-rock') ? [[4, 5], [6, 7], [3, 3], [9, 11], [9, 13], [2, 2]][+name.at(-1)] : THROWN[name] ?? [0, 0], long = up * 1.5, far = up * .4;
  if (!w) return;
  c.globalAlpha = f * .82, c.fillStyle = '#1a1826', c.beginPath();
  for (const p of [[u, y - w * .5], [u + long, y - w * .3 + far], [u + long + w * .5, y + far + w * .1], [u + long, y + w * .4 + far], [u, y + w * .5]]) c.lineTo(...p.map(n => round(n / 2) * 2));
  c.fill();
}
// Everything that lies on the dust: small craters, tracks, landing pads, what the bubbles are bedded in, and the shadows of what stands there.
export function over(c, land) {
  const {W, H, at, tile, edge, field, rise, pond, clear, homes = [], places = [], trails: ways = []} = land, r = rng('pits');
  const spot = (x, y) => { const [u, v] = at(x, y); return [u, v - field(rise, u, v), edge(u, v)]; };
  const free = (x, y, w) => !homes.some(d => hypot(d[0] - x, d[1] - y) < d[2] + .7 + w) && !places.some(p => hypot(p.x - x, p.y - y) < p.wide - .3 + w);
  for (const q of land.rims ?? []) for (let a = 0, step = .045 / q.s; a < 6.28; a += step) {  // the rims of the large craters, crisp
    const d = q.s * (1 + sin(a * 3 + q.p) * .045 + sin(a * 7 + q.q) * .025), x = q.x + cos(a) * d, y = q.y + sin(a) * d, [u, v] = at(x, y), sun = -(cos(a) * .96 - sin(a) * .28);
    if (field(rise, u, v + 6) - field(rise, u, v - 6) > 9) continue;
    c.globalAlpha = edge(u, v) * (q.old ? .3 : sun > -.2 ? .85 : .6), c.fillStyle = '#ecebef', c.fillRect(round(u / 2) * 2, round((v - field(rise, u, v)) / 2) * 2 - 2, 2, q.old ? 2 : 4);
  }
  const had = [], large = floor(W * H / 150000), holes = [];
  for (let n = 0, many = W * H / 46000; n < many; n++) {
    const luck = r(), w = n < large ? 13 + floor(r() ** 1.5 * 20) : luck < .5 ? 5 + floor(r() * 3) : 8 + floor(r() * 5), kind = floor(r() * 8);
    for (let tries = n < large ? 12 : 1; tries; tries--) {
      const u = r() * W, v = r() * H, [x, y] = tile(u, v), wide = w / 11.3;
      if (edge(u, v) < .08 || field(clear, u, v) < .4 + wide * 1.05 || field(pond, u, v) < LIT + .4 || !free(x, y, wide)) continue;
      const lean = Math.max(8, w * 1.6), tilt = Math.max(Math.abs(field(rise, u + lean, v) - field(rise, u - lean, v)), field(rise, u, v + lean / 2) - field(rise, u, v - lean / 2));
      if (tilt > (w > 7 ? lean * .5 : 10) || [-1, 1].some(q => field(pond, u + q * lean, v) < LIT) || w > 3 && had.some(q => hypot(q[0] - u, (q[1] - v) * 2) < (q[2] + w) * 1.9)) continue;
      if (w > 3) had.push([u, v, w]);
      holes.push([u, v, w, kind]);
      break;
    }
  }
  for (const [u, v, w, kind] of holes) {
    const img = pit(w, kind);
    c.globalAlpha = edge(u, v), c.drawImage(img, round((u - img.width / 2) / 2) * 2, round((v - field(rise, u, v) - img.height / 2) / 2) * 2);
  }
  const dot = (x, y, ink, a, w = 2) => { const [u, v, f] = spot(x, y); c.globalAlpha = a * f, c.fillStyle = ink, c.fillRect(round(u / 2) * 2, round(v / 2) * 2, w, 2); };
  for (const {line} of ways) for (let k = 1; k < line.length - 1; k++) {  // two tracks, with the marks of the treads
    const [a, b] = line[k - 1], [x, y] = line[k + 1], l = hypot(x - a, y - b) || 1, s = [(b - y) / l, (x - a) / l];
    for (const w of [-.2, .2]) for (const f of [0, .1]) dot(line[k][0] + s[0] * w + (x - a) / l * f, line[k][1] + s[1] * w + (y - b) / l * f, k % 3 ? '#2c2a3a' : '#c9c7d2', k % 3 ? .42 : .2);
  }
  // A ring of trodden dust round every bubble, and its shadow.
  for (const [x, y, d] of homes) for (let a = 0; a < 6.28; a += .8 / d / 22) for (const [e, m] of [[.1, .5], [.2, .42], [.32, .3], [.45, .18], [.6, .1]]) if (BAYER[(floor(a * d * 11) & 3) + (floor(e * 11) & 3) * 4] < m * 1.6) dot(x + cos(a) * (d + e), y + sin(a) * (d + e), '#1a1826', .55);
  for (const p of places) {
    const [u, v, f] = spot(p.x, p.y);
    if (p.kind === 'pad' || p.kind === 'rocket') pad(c, u, v, f);
    if (p.kind === 'ear' || p.kind === 'drill' || p.kind === 'solar') for (let n = 0; n < 900; n++) { const a = r() * 6.28, d = Math.sqrt(r()) * (p.wide - .3); dot(p.x + cos(a) * d, p.y + sin(a) * d, n % 3 ? '#8b899a' : '#615f72', .5); }
  }
  for (const [u, v, name, z] of lying(land)) if (edge(u, v) > .1) shadow(c, u, v - z, name, edge(u, v));
  c.globalAlpha = 1;
}
// A landing pad: a dark round slab with a pale ring, a cross, and lamps.
export function pad(c, mx, my, f) {
  const R = 30, noise = patches();
  c.globalAlpha = f;
  for (let j = -R / 2; j <= R / 2 + 1; j++) for (let i = -R; i <= R; i++) {
    const d = hypot(i, j * 2), low = hypot(i, (j - 1) * 2);
    if (d > R && low > R) continue;
    const x = (i / 2 + j) / R * 2, y = (j - i / 2) / R * 2, a = Math.atan2(j * 2, i) / PI * 6;
    const ink = d > R ? '#1f1d2b' : d > R - 2 ? (Math.abs(a - round(a)) < .06 ? '#ffd58a' : '#e07a34') : Math.abs(d - R * .62) < 1 ? '#c3c6cf' : (Math.abs(x) < .06 && Math.abs(y) < .5) || (Math.abs(y) < .06 && Math.abs(x) < .5) ? '#c3c6cf' : noise[tiled(i * 4 + 99, j * 8 + 99)] > .7 ? '#454357' : '#504e60';
    c.fillStyle = ink, c.fillRect(round(mx / 2) * 2 + i * 2, round(my / 2) * 2 + j * 2, 2, 2);
  }
}
