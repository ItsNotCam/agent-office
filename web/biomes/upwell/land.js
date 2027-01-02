// The cavern: a lake with an island of rock under every city, and now and then a city on a rock that hangs from the ceiling instead. What it takes to lay out water and islands is in
// isles.js. Here is how high the hanging ones are, what stands in the lake, and how it's all painted.
import * as isles from '../../isles.js';
import * as meadow from '../meadow/land.js';
import {BAYER, STAGE, hills, patches, pen, rgb, rng, sheetOf, tiled} from '../../ground.js';
import {some} from '../../some.js';
import {HUB, RAIL, WIDE, gear, plan} from './plan.js';

const {abs, ceil, floor, hypot, max, min, round, sin, sqrt} = Math, cap = (v, lo, hi) => max(lo, min(hi, v));
export const CABLE = 15;  // pixels from the floor of a cable car up to the cable
export const HUNG = 45;  // a city that lies higher than this hangs
export const towns = {across: 124, down: 74, gap: 10, level: [9, 11], plan};
export const aloft = {across: 130, down: 128, gap: 18, level: [96, 14], plan};  // a hanging one, with room under it for the lake to show

// ---------- where there's land ----------

// Where a hanging rock is in the picture, as an oval: nothing that stands in the lake may be drawn over it.
const veiled = (hung, at) => (u, v) => hung.some(h => { const [a, b] = at(h.x, h.y), r = (h.r + 2) * 22.7; return ((u - a) / r) ** 2 + ((v - b + h.z * .5) / (r / 2 + h.z * .6)) ** 2 < 1; });

// Crags that stand up out of the lake, alone or a few together, and low flat rocks.
function crags({W, H, tile, at, edge, field}, clear, line, hung) {
  const r = rng('crags'), all = [], peaks = [], seen = line.map(([x, y]) => at(x, y)), veil = veiled(hung, at);
  const spots = Array.from({length: 2200}, () => {
    const u = r() * W, v = r() * H, [x, y] = tile(u, v);
    return {u, v, x, y, rim: edge(u, v), room: min(field(clear, u, v) - 4.6, sqrt(line.reduce((m, p) => min(m, (p[0] - x) ** 2 + (p[1] - y) ** 2), 1e9)) - 1.7)};
  });
  const hides = ({u, v}, wide, high) => {
    for (let b = v + 10; b > v - high * 2 - 24; b -= 16) for (let a = u - wide - 12; a <= u + wide + 12; a += 16) if (field(clear, a, b) < 1.6 || veil(a, b)) return true;
    return seen.some(([a, b]) => abs(a - u) < wide + 14 && b < v + 14 && b > v - high * 2 - 30);
  };
  const take = (many, size, kind, ok, then) => {
    for (const p of spots) {
      if (!many) return;
      const s = size();
      if (p.rim < .25 || min(p.room, ...all.map(q => hypot(q.x - p.x, q.y - p.y) - q.r * 1.25 - 1.2)) < s || veil(p.u, p.v) || !ok(p)) continue;
      const turn = r() * Math.PI;
      all.push({x: p.x, y: p.y, r: s, kind, turn, gap: 0, c: Math.cos(turn), s: sin(turn), long: 1 + r() * .3}), then?.(p, s), many--;
    }
  };
  const area = W * H / 1e6;
  take(round(3 + area * 2.6), () => 1.1 + r() * 1.3, 'rock', p => !hides(p, 34, 48), (p, s) => {
    for (let n = 0, many = 1 + floor(r() * 2.8); n < many; n++) {
      const wide = round((n ? 10 : 17) + r() * 9), a = r() * 6.28, d = n * s * .55, [x, y] = [p.x + Math.cos(a) * d, p.y + sin(a) * d], [u, v] = at(x, y);
      peaks.push({u, v, x, y, kind: 'rock', wide, high: round(wide * (1.3 + r() * .9)), seed: `crag ${peaks.length}`});
    }
  });
  take(round(3 + area * 2.2), () => .7 + r() ** 2 * 1.9, 'isle', () => true);
  return {all, peaks, light: null};
}

// How far a spot is outside the brink of a hanging rock, in tiles: it's round and a little ragged, and reaches out to where the cable cars stop.
const ragged = hills('brink', 2.2);
export const brink = ({x, y, r, stops}, a, b) => min(hypot(a - x, b - y) - r - 2.9, ...stops.map(([u, v]) => hypot(a - u, b - v) - 2.3)) - ragged(a, b) * 1.1;
// Where the gantries stand that hold the cable up: every so often, clear of the towns' streets and of where the cars stop.
const APART = 11;
function gantries({at, field}, {line, step, stops}, clear) {
  const out = [], N = line.length, many = round(N * step / APART);
  for (let k = 0; k < many; k++) {
    const n = round(k * N / many), [x, y] = line[n], a = line[(n + N - 4) % N], b = line[(n + 4) % N], long = N * step;
    if (field(clear, ...at(x, y)) < 1.1 || stops.some(s => { const d = abs(s.at - n * step) % long; return min(d, long - d) < 4; })) continue;
    out.push({x, y, d: n * step, way: Math.atan2(b[1] - a[1], b[0] - a[0])});
  }
  return out;
}

function shape(g, maps, about, quick) {
  const {levels, streets, rail} = about, hung = levels.flatMap(([x, y, r, z], n) => { const key = about.cities[n]?.key ?? null; return z > HUNG ? [{x, y, r: r - 3, z, key, stops: rail.stops.filter(s => s.key === key).map(s => [s.x - s.dir[0], s.y - s.dir[1]])}] : []; });
  const above = s => hung.some(h => h.x === s.mid[0] && h.y === s.mid[1]);  // no pier goes out from up there
  const rest = isles.sea(g, maps, {...about, streets: streets.filter(s => !above(s))}, quick, (g, clear, line) => crags(g, clear, line, hung));
  return () => {
    // A rock that hangs is level to its brink, and then there's nothing down to the lake, which is deep there.
    const {clear, rise, pond} = maps, {cells, X, Y} = g;
    for (const h of hung) for (let k = 0; k < cells; k++) {
      if (hypot(X[k] - h.x, Y[k] - h.y) > h.r + 11) continue;
      const out = brink(h, X[k], Y[k]);
      if (out < 0) pond[k] = min(-.25, out), rise[k] = h.z;
      else if (out < 7 && (pond[k] > 0 || out < 4)) pond[k] = max(pond[k], 3 + out), rise[k] = 0;
    }
    return {...rest(), hangs: hung, gantries: gantries(g, rail, clear), light: null, smoke: null};
  };
}
export const land = {shape, shore: true, lift: 20, sunk: 0, cut: false, river: false, fields: false, bores: () => [], bare: isles.open, tree: r => { const n = r(); return n < .52 ? `upw-cap-${floor(r() * 3)}` : n < .74 ? `upw-gem-${floor(r() * 2)}` : n < .9 ? `upw-rock-${1 + floor(r() * 2)}` : null; }};

// ---------- its colours ----------

// The lake from where it's shallow to where it's deep, the line of light along a shore, what glows on the bottom, wet rock, and moss on top of it.
const LAKE = [0x2a9c86, 0x1f8876, 0x187767, 0x13675b, 0x10584f, 0x0d4b45, 0x0b403c].map(rgb), LINE = [0x9cf0da, 0x55c4ab].map(rgb), BED = [0x2fae97, 0x249580].map(rgb);
const WET = [0x17403c, 0x245850, 0x35705f].map(rgb), MOSS = [0x10302f, 0x163f3b, 0x1d4f47, 0x286054, 0x3a7763].map(rgb);
export const HUES = {LAKE, LINE, BED, WET, MOSS};  // for the view from a cable car too
export const INKS = [...LAKE, ...LINE, ...BED, ...WET, ...MOSS];
const [EDGE, GLOW, ROCK, GREEN] = [7, 9, 11, 14];
export function pick(deep, tint, i, v) {
  const b = BAYER[(v & 3) * 4 + (i & 3)], p = patches(), slow = p[tiled(i >> 1, v)], quick = p[tiled(i * 2 + 90, v * 4 + 40)];
  if (deep > 0) {
    if (deep < .09 + slow * .09) return EDGE + +(b > .6);
    if (abs(deep - .5 - slow * .35) < .045 && quick > .5) return EDGE + 1;  // a ring that runs out from the shore
    if (deep > .8 && deep < 3.4 && p[tiled(i * 3 + 30, v * 6 + 70)] > .84 - .1 * b && slow > .5) return GLOW + +(b > .4);
    const tone = deep < 1.2 ? .6 + deep * 1.3 : deep < 3 ? 2.16 + (deep - 1.2) * .6 : 3.24 + (deep - 3) * .3;
    if (deep > 2 && (i * 7 + v * 131 + (v * v * 17 >> 3)) % 223 < 5 && quick > .55) return cap(floor(tone) - 1, 1, 4);  // still water, with a glint here and there
    return cap(floor(tone + (slow - .5) * .9 + (b - .5) * .8 + .25), 0, 6);
  }
  if (deep > -.24 - b * .1) return ROCK;
  if (deep > -.7 - slow * .5 - (b - .5) * .3) return ROCK + 1 + +(b + (quick - .5) * .8 > .66);
  return GREEN + cap(floor(tint * .8 + (b - .5) * .8 + .3), 0, 4);
}
// ---------- the streets ----------

// Streets of large flagstones with a kerb of brass, and along the middle two rails for the carts, on the flat map. Every house stands on flagstones of its own.
function* streets(land, take, {asleep, awake, outside, footprint, box}) {
  const {W, H, dot, tile, streets: all, lots, awake: lively} = land, flat = take(Uint8Array, W * H), [x0, y0] = tile(0, 0), look = on => on ? awake : asleep;
  const each = ([l, t, r, b], paint) => { for (let v = max(0, t & ~1); v < min(H - 1, b + 2); v += 2) for (let u = max(0, l & ~1); u < min(W - 1, r + 2); u += 2) { const a = (u + 1) / 16, e = (v + 1) / 8, ink = paint(x0 + (a + e) / 2, y0 + (e - a) / 2); if (ink) { const k = v * W + u; flat[k] = flat[k + 1] = flat[k + W] = flat[k + W + 1] = ink; } } };
  const about = (x, y, r) => { const [u, v] = dot(x, y); return [u - r * 22.7, v - r * 11.4, u + r * 22.7, v + r * 11.4].map(round); };
  const slab = (x, y, {pave}) => pave[+((floor(x * 1.25) * 7 + floor(y * 1.25) * 13) % 5 < 2)];
  const towns = new Map();
  for (const s of all) { const t = towns.get(s.key) ?? towns.set(s.key, {mid: s.mid, awake: s.awake, until: s.until, lines: []}).get(s.key); t.lines.push(s.points); }
  // Round every house.
  for (const [n, lot] of (lots ?? []).entries()) {
    const ink = look(lot.key === null || lively?.has(lot.key)), feet = footprint(lot);
    for (const foot of feet) { const d = outside(foot); each(box(foot, .55, dot), (x, y) => { const e = d(x, y); return e > .5 ? 0 : e > .36 ? ink.curb : slab(x, y, ink); }); }
    if (n % 24 === 23) yield;
  }
  for (const [, t] of towns) {
    const ink = look(t.awake), {mid: [mx, my]} = t, inside = p => hypot(p[0] - mx, p[1] - my) < t.until;
    for (const [wide, paint] of [[WIDE + .14, () => ink.curb], [WIDE, (x, y) => slab(x, y, ink)]]) for (const line of t.lines) {
      for (const [n, p] of line.entries()) if (n % 2 === 0 && inside(p)) each(about(...p, wide), (x, y) => hypot(x - p[0], y - p[1]) < wide ? paint(x, y) : 0);
      yield;
    }
    // The bed of the rails, and the rails.
    for (const [across, tone] of [[.42, ink.road], [.05, ink.line]]) for (const line of t.lines) for (let n = 0; n < line.length; n++) if (inside(line[n])) {
      const [x, y] = line[n], a = line[max(0, n - 1)], b = line[min(line.length - 1, n + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, c = (b[0] - a[0]) / l, s = (b[1] - a[1]) / l;
      for (let w = -.42; w <= .42; w += .04) if (across > .1 || abs(abs(w) - RAIL) < .03) for (let f = 0; f < .16; f += .05) { const [u, v] = dot(x + c * f - s * w, y + s * f + c * w), i = u & ~1, j = v & ~1, k = j * W + i; if (i >= 0 && j >= 0 && i < W - 1 && j < H - 1) flat[k] = flat[k + 1] = flat[k + W] = flat[k + W + 1] = tone; }
    }
    each(about(mx, my, HUB), (x, y) => { const g = gear(x - mx, y - my); return g < 0 ? 0 : g === 2 ? ink.line : g ? ink.road : slab(x, y, ink); });
    yield;
  }
  return flat;
}
export const PAVING = [[0x47534f, 0x3e4946, 0x2a3330, 0x5a5242, 0x75694e], [0xa3aa98, 0x929a8a, 0xd6a545, 0x85704e, 0xf0cc70]], TRACK = 0x4f5a4c;  // cold while they sleep, pale stone with a kerb of brass when they don't

// ---------- what stands there ----------

const CAPS = ['upw-cap-0', 'upw-cap-1', 'upw-cap-2'], GEMS = ['upw-gem-0', 'upw-gem-1'], STONES = ['upw-rock-0', 'upw-rock-1', 'upw-rock-2'];
function* scattered(land, hidden = () => false, plain = false) {
  const {W, H, tile, edge, field, rise, pond, clear, peaks = []} = land, r = rng('caps'), thick = hills('caps', 4), all = [];
  for (let py = 0; py < H; py += 10) for (let px = 0; px < W; px += 18) {
    const u = px + r() * 18, v = py + r() * 10, luck = r(), kind = r(), which = r();
    if (field(pond, u, v) > -.5 || field(clear, u, v) < 1 || edge(u, v) < .1) continue;
    if (luck > (thick(...tile(u, v)) > .52 ? .5 : .15)) continue;
    const z = field(rise, u, v);
    if (z > HUNG && field(pond, u, v) > -1.3) continue;
    const names = kind < .6 ? CAPS : kind < .76 ? GEMS : STONES;
    if (!hidden(u, v, round(v - z) - 2)) all.push([u, v, names[floor(which * names.length)], z]);
  }
  yield;
  for (const p of peaks) {
    const {u, v, wide, high, seed} = p;
    if (plain) { all.push([u, v, {...p, width: wide}, 0]); continue; }  // who asks for that builds them in 3D
    all.push([u, v, Object.assign(crag(rng(seed), wide, high, edge(u, v - high)), {wide, high}), 0]);
    yield;
  }
  return all;
}

// A few dots of these, each two by two, as a picture.
export function easel(W, H, f = 1) {
  const small = sheetOf(W, H), c = pen(small), image = c.createImageData(W, H), d = image.data;
  const put = (x, y, ink, a = 255) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const k = (y * W + x) * 4;
    for (let n = 0; n < 3; n++) d[k + n] = STAGE[n] + (ink[n] - STAGE[n]) * f;
    d[k + 3] = a;
  };
  const done = () => {
    c.putImageData(image, 0, 0);
    const out = sheetOf(W * 2, H * 2), k = pen(out);
    k.imageSmoothingEnabled = false, k.drawImage(small, 0, 0, W * 2, H * 2);
    return out;
  };
  return {put, done};
}
export const STONE = [0x4f8c7c, 0x3a7165, 0x2a584f, 0x1d423d, 0x13302e].map(rgb), DARK = rgb(0x0a1c1c);  // lit to shaded
// A crag: it stands on a broad foot and narrows in steps to a blunt tip, as if it had been dripped there.
function crag(r, wide, high, f) {
  const W = wide + 6, H = high + 10, {put, done} = easel(W, H, f), mid = W / 2, base = H - 8, top = 2, a = r() * 6, lean = (r() - .5) * wide * .2, steps = 3 + floor(r() * 3);
  const half = t => wide / 2 * (.14 + .86 * ((floor(t * steps) + min(1, t * steps % 1 * 2.2)) / steps) ** 1.25) * (1 + .06 * sin(t * 17 + a));
  for (let y = top; y < H; y++) {
    const t = min(1, (y - top) / (base - top)), w = half(t), m = mid + lean * (1 - t);
    for (let x = ceil(m - w); x <= m + w; x++) {
      const u = (x - m) / (w || 1), g = BAYER[(y & 3) * 4 + (x & 3)];
      if (y > base + 4 * sqrt(max(0, 1 - u * u))) continue;
      const shelf = t * steps % 1 < .16 && t > .1;
      put(x, y, x === ceil(m - w) || x + 1 > m + w || y === top ? DARK : STONE[cap(round(1.5 + u * 1.6 + (g - .5) * .5 - (shelf ? 1.2 : 0) + (y > base ? 1 : 0)), 0, 4)]);
    }
  }
  return done();
}

// ---------- the rocks that hang ----------

// For every second column of the picture: where the near brink of a hanging rock is and where its far one, both on the page, and how far below the near one its underside goes.
const kept = new WeakMap();
export function rocks(land) {
  const {hangs = [], at, tile, rise, W, H} = land;
  if (kept.has(rise)) return kept.get(rise);
  const out = hangs.map(h => {
    const [cu, cv] = at(h.x, h.y), R = (h.r + 4) * 22.7, left = max(0, floor((cu - R) / 2) * 2), right = min(W - 2, cu + R), on = (u, v) => brink(h, ...tile(u, v)) < 0, r = rng(`${h.key} under`), columns = [];
    for (let u = left; u <= right; u += 2) {
      let near = -1, far = -1;
      for (let v = min(H - 1, cv + R / 2); v > max(0, cv - R / 2); v -= 2) if (on(u, v)) { near = v; break; }
      if (near < 0) continue;
      for (let v = max(0, cv - R / 2); v <= near; v += 2) if (on(u, v)) { far = v; break; }
      columns.push({u, near: round((near - h.z) / 2) * 2, far: round((far - h.z) / 2) * 2, foot: near, back: far});
    }
    if (!columns.length) return {...h, columns, cu, cv};
    const a = columns[0].u, wide = columns.at(-1).u - a, spikes = Array.from({length: round(wide / 26)}, () => ({at: a + r() * wide, half: 5 + r() * 9, long: 10 + r() * 26})), lump = hills(`${h.key} under`, 26);
    for (const c of columns) {
      const t = (c.u - a) / wide * 2 - 1, bowl = sqrt(max(0, 1 - t * t));
      c.deep = 8 + h.z * .62 * bowl * (.62 + .55 * lump(c.u, 3)) + max(0, ...spikes.map(s => s.long * (1 - abs(c.u - s.at) / s.half) * (.4 + .6 * bowl)));
      c.deep = round(min(c.deep, h.z * .92) / 2) * 2;
    }
    return {...h, columns, cu, cv, left: a, right: a + wide};
  });
  kept.set(rise, out);
  return out;
}
const UNDER = [0x3a7165, 0x2c5c53, 0x204843, 0x173634, 0x0f2728].map(rgb), BRINK = rgb(0x6aa592), BRASS = [0x4a3216, 0x8a601f, 0xcb9637, 0xfbe59c].map(rgb);
// Paints over what the land painter made of the drop from a hanging rock to the lake: its underside, and below that the lake again, with the rock's shadow on it.
function undersides(c, land) {
  const {edge, field, green, pond, tile, W, H} = land, patch = patches();
  for (const h of rocks(land)) if (h.columns.length) {
    const {columns, left: a, right, cu, cv} = h, SIDE = 64, l = max(0, a - SIDE), t = max(0, min(...columns.map(q => q.far)) - 24), b = min(H, max(...columns.map(q => q.foot)) + 90), w = min(W, right + SIDE) - l, image = c.getImageData(l, t, w, b - t), d = image.data, R = (right - a) / 2;
    const put = (u, v, ink, f, dim = 1) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const x = u - l + i, y = v - t + j, k = (y * w + x) * 4; if (x >= 0 && y >= 0 && x < w && y < b - t) for (let n = 0; n < 3; n++) d[k + n] = STAGE[n] + (ink[n] * dim - STAGE[n]) * f; } };
    const shade = (u, v) => 1 - .42 * cap(1.25 - hypot((u - cu) / (R * .96), (v - cv) / (R * .48)) * 1.05 + (BAYER[((v >> 1) & 3) * 4 + ((u >> 1) & 3)] - .5) * .14, 0, 1);
    const lake = (u, v) => { const i = u >> 1, j = v >> 1; put(u, v, INKS[pick(max(3 + max(0, brink(h, ...tile(u, v))), field(pond, u, v)), 0, i, j)], edge(u, v), shade(u, v)); };
    for (let u = l; u < l + w; u += 2) {
      const q = columns[(u - a) / 2];
      if (!q) { for (let v = cv - h.z - 40 & ~1; v < cv + 80; v += 2) lake(u, v); continue; }  // what the drop left to either side of it
      const {near, far, foot, deep} = q, s = (u - a) / (right - a) * 2 - 1;
      for (let v = far - 22; v < far; v += 2) lake(u, v);
      for (let v = far; v <= near; v += 2) {
        const out = brink(h, ...tile(u, v + h.z));
        if (out > -.8) put(u, v, INKS[pick(min(-.02, out), field(green, u, v + h.z), u >> 1, v >> 1)], edge(u, v));
      }
      for (let v = near; v <= foot + 88 && v < b; v += 2) {
        const i = u >> 1, j = v >> 1, g = BAYER[(j & 3) * 4 + (i & 3)], f = edge(u, v), down = v - near;
        if (down <= deep) {
          const band = patch[tiled(i * 2, j * 7 + 60)], tone = 1 + s * 1.3 + down / max(20, deep) * 1.7 + (band - .5) * 1.5 + (g - .5) * .7;
          put(u, v, down < 2 ? BRINK : down > deep - 2 ? DARK : UNDER[cap(round(tone), 0, 4)], f);
        } else if (v < foot + 14) lake(u, v);
        else { const k = ((v - t) * w + u - l) * 4, q = shade(u, v); if (q < .995) put(u, v, [d[k], d[k + 1], d[k + 2]].map((z, n) => (z - STAGE[n] * (1 - f)) / max(.05, f)), f, q); }
      }
    }
    c.putImageData(image, l, t);
  }
}
// Whether a hanging rock is in front of something at this spot of the page that stands at row `v` of the ground.
export const behind = land => { const all = rocks(land); return (u, row, v) => all.some(h => { if (u < h.left || u > h.right + 1) return false; const q = h.columns[floor((u - h.left) / 2)]; return q && v < q.back + 10 && row >= q.far && row <= q.near + q.deep; }); };

// Whether a spot of the page is on the underside of one.
export const under = land => { const all = rocks(land); return (u, v) => all.some(h => { const q = h.columns[floor((u - h.left) / 2)]; return q && v > q.near && v < q.near + q.deep + 8; }); };

// ---------- the ceiling, the piers and the cable ----------

// Stalactites along the top of the picture, three rows of them, the nearest the darkest. They're only the frame: nothing stands under them.
function ceiling(c, {W, H, edge}) {
  const rows = [[0x1b5a51, .62, 7, .9], [0x123f3b, .8, 10, .72], [0x0b2a29, 1, 14, .55]], most = min(H * .34, 250);
  for (const [n, [ink, , apart, high]] of rows.entries()) {
    const r = rng(`ceiling ${n}`), roof = hills(`ceiling ${n}`, 60), spikes = [], [x, y, z] = rgb(ink);
    for (let u = -20; u < W + 20; u += apart + r() * apart * 3.4) spikes.push([u, 7 + r() * (9 + n * 5), (.25 + r() ** 1.7 * .75) * most * high * .62]);
    const long = new Float32Array(ceil(W / 2) + 1);
    for (const [u, half, l] of spikes) for (let i = max(0, ceil((u - half) / 2)); i <= min(long.length - 1, (u + half) / 2); i++) long[i] = max(long[i], l * (1 - abs(i * 2 - u) / half) ** .8);
    for (let i = 0; i < long.length; i++) {
      const u = i * 2, bottom = round((most * high * (.34 + .5 * roof(u, n * 9)) + long[i]) / 2) * 2, before = long[max(0, i - 1)], lit = long[i] > before + .5;
      for (let v = 0; v < bottom; v += 2) {
        const f = min(1, edge(u, max(v, 40)) * 1.5), k = lit && v > bottom - long[i] ? 1.5 : 1;
        c.fillStyle = `rgb(${[x, y, z].map((q, m) => round(STAGE[m] + (q * k - STAGE[m]) * f))})`, c.fillRect(u, v, 2, 2);
      }
    }
  }
}
// A pier of brass plates on posts, where a street goes on over the water.
const css = ink => `rgb(${ink})`, DECK = 5;
function piers(c, {piers = [], at, field, rise, edge}) {
  for (const {from, to, way} of piers) {
    const long = hypot(to[0] - from[0], to[1] - from[1]), spot = (d, w) => { const [u, v] = at(from[0] + way[0] * d - way[1] * w, from[1] + way[1] * d + way[0] * w); return [round(u), v]; };
    const high = d => max(DECK, field(rise, ...spot(d, 0)) + 1), half = d => d > long - .75 ? .85 : .34, put = (d, w, z, ink, tall = 1) => { const [u, v] = spot(d, w); c.globalAlpha = edge(u, v), c.fillStyle = ink, c.fillRect(u, round(v - z), 2, tall); };
    for (let d = 0; d <= long; d += .05) for (let w = -half(d); w <= half(d); w += .05) put(d, w, -2, 'rgba(6,30,32,.5)');
    for (let d = .3; d <= long; d += .8) for (const s of [-1, 1]) put(d, half(d) * s, high(d), css(BRASS[0]), DECK + 2);
    for (let d = 0; d <= long; d += .035) for (let w = -half(d); w <= half(d); w += .04) put(d, w, high(d), css(BRASS[abs(w) > half(d) - .06 ? 2 : +(floor(d / .2) % 2 === 0)]));
    for (const w of [-.8, .8]) put(long - .06, w, high(long) + 9, css(BRASS[0]), 9), put(long - .06, w, high(long) + 12, css(BRASS[3]), 4);  // a lantern at either corner
  }
  c.globalAlpha = 1;
}
// The cable, one loop through all the cities: a thick rope of brass with a dark edge, a lamp on it now and then, and its shadow on what lies below.
function cable(c, land) {
  const {line, run, at, edge, high} = land, N = line.length, spot = n => { const [x, y] = line[n % N], [u, v] = at(x, y); return [u, v - run[n % N] - CABLE, v, v - max(0, high(x, y))]; }, veil = behind(land), dots = [];
  for (let n = 0; n < N; n++) {
    const [a, b, g, f] = spot(n), [x, y, , e] = spot(n + 1), many = max(1, ceil(max(abs(x - a), abs(y - b))));
    for (let k = 0; k < many; k++) {
      const t = k / many, u = round(a + (x - a) * t), v = round(b + (y - b) * t);
      if (!veil(u, v, g)) dots.push([u, v, round(f + (e - f) * t), edge(a, b), n % 9 === 0 && !k]);
    }
  }
  const draw = (ink, x, y, w, h, row = 1, much = 1) => { c.fillStyle = ink; for (const d of dots) c.globalAlpha = d[3] * much, c.fillRect(d[0] + x, d[row] + y, w, h); };
  const shade = new Set();
  c.fillStyle = '#04161a';
  for (const [u, , f, much] of dots) for (const q of [0, 1, 2]) if (!shade.has(`${u} ${f + q}`)) shade.add(`${u} ${f + q}`), c.globalAlpha = much * .5, c.fillRect(u, f + q, 1, 1);
  draw('#1d120a', -1, -1, 3, 6), draw('#a8742a', 0, 0, 1, 4), draw('#f2c65c', 0, 0, 1, 2);
  for (const [u, v, , much, lamp] of dots) if (lamp) {
    for (const [r, k] of [[7, .1], [5, .16], [3, .3]]) c.globalAlpha = much * k, c.fillStyle = '#ffc85a', c.fillRect(u - r, v + 2 - (r >> 1), 2 * r + 1, r + 1);
    c.globalAlpha = much, c.fillStyle = '#1d120a', c.fillRect(u - 2, v - 2, 5, 8), c.fillStyle = '#ffe9a4', c.fillRect(u - 1, v - 1, 3, 6);
  }
  c.globalAlpha = 1;
}
function over(c, land) { ceiling(c, land), undersides(c, land), piers(c, land), cable(c, land); }

export const paint = {
  ...some(meadow.paint, 'crops grass rails water'), inks: INKS, pick, coarse: pick, quick: null, streets, bridge: null, paving: PAVING, dirt: TRACK,
  scatter: scattered, grows: [...CAPS, ...GEMS, ...STONES], over, railway: function* () {},
};
