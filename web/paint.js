// Paints the land of a map: meadows, woods, fields and water, and on them the cities' streets and the railway.
import {WHERE} from './atlas.js';
import {fast, plain} from './fast.js';
import {BANK, BAYER, CELL, STAGE, hills, patches, pen, rgb, rng, sheetOf, thin, tiled} from './ground.js';
import * as isles from './isles.js';
import {mountain} from './mountain.js';
import {solids} from './shapes.js';

export const GRASS = [0x23472c, 0x2b5531, 0x356336, 0x42733c].map(rgb), WATER = [0x17406a, 0x1e5080, 0x2c6a9a].map(rgb), SHORE = rgb(0x8a7a4c);
const EARTH = [0x3d2c22, 0x523b29].map(rgb);  // the side of a bank
export const CROPS = [[0x5a4227, 0x6b4f2c], [0x3f7038, 0x4e8440], [0x8a6f2e, 0xa1843a], [0x35623a, 0x457a42]].map(p => p.map(rgb));
// From here on colours are packed into one number each, as the picture has them.
const pack = ([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0, packed = list => list.map(h => pack(rgb(h)));
// Streets and paving, as paving stones, paler ones, curb, road and the line on it: dim where every chat is dormant, brighter where any is awake.
export const PAVING = [[0x34333f, 0x393945, 0x474755, 0x23222b, 0x4b4840], [0x56566a, 0x5e5f74, 0x9091a6, 0x3b3b4a, 0xe8c266]], DIRT = 0x4a4234;
// The flat map has a byte for every pixel, 0 where there's nothing: in a city that's asleep 1 and 2 are its paving, 3 the curb, 4 the road and 5 the line,
// and in one that's awake the same from 6 on. The dirt tracks out of town are 11.
const [ASLEEP, AWAKE] = [1, 6].map(n => ({pave: [n, n + 1], curb: n + 2, road: n + 3, line: n + 4})), DIRTY = 11, FLAT = [0, ...PAVING.flat(), DIRT];
const [SLEEPER, RAIL, COPE] = packed([0x64503f, 0xaab0c0, 0xaaa190]), BALLAST = packed([0x3b3841, 0x45414a]);
const STONE = packed([0x8d8577, 0x7b7468, 0x69635a]), DIM = packed([0x4a4640, 0x3f3b37]);  // a bridge's wall in front, and the one behind it

// What's at a spot of the finished picture, for snow to lie on: CLEAR stays bare, which is water, track, and the sides of trees and mountains. TOP is the top
// of a tree or a mountain. BUSY streets have traffic, and QUIET ones are in a city that's asleep. SHADE is in a building's shadow, DEEP right at the
// foot of its walls, and DRIFT just beyond, where snow piles up first.
export const CLEAR = 0, BUSY = 1, QUIET = 2, PAVED = 3, LAND = 4, TOP = 5, SHADE = 6, DEEP = 7, DRIFT = 8;
const KINDS = Uint8Array.of(CLEAR, PAVED, PAVED, PAVED, QUIET, QUIET, PAVED, PAVED, PAVED, BUSY, BUSY, LAND);  // for each of those bytes

const ARCH = 20;  // points of the line that an arch of a bridge spans, at most
const grain = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

// A coarse picture of the land, to show while the real one is painted. It has the grass and the water, and nothing that people built.
export function sketch({cols, rows, cells, pond, green, edge, W, H, biome}) {
  const small = sheetOf(cols, rows), c = pen(small), image = c.createImageData(cols, rows), d = image.data;
  for (let k = 0; k < cells; k++) {
    const ink = biome ? isles.INKS[isles.pick(pond[k], green[k], k % cols, Math.floor(k / cols))] : pond[k] > 0 ? WATER[1] : GRASS[Math.max(0, Math.min(3, Math.floor(green[k] + .5)))], f = edge(k % cols * CELL, Math.floor(k / cols) * CELL);
    for (let n = 0; n < 3; n++) d[k * 4 + n] = STAGE[n] + (ink[n] - STAGE[n]) * f;
    d[k * 4 + 3] = 255;
  }
  c.putImageData(image, 0, 0);
  const out = sheetOf(Math.ceil(W / CELL), Math.ceil(H / CELL));
  pen(out).drawImage(small, 0, 0);
  return out;
}

// Paints the real one a slice at a time, so that the page stays quick: step through it until it hands over the picture.
// Its `spots` say what's where, at half its size: {kind, wide, high}.
export function* paint(sheet, land) {
  const {W, H} = land, out = sheetOf(W, H), c = pen(out), light = relief(land), wide = W / 2, high = H / 2, quick = fast(W * H * 10 + land.cells * 56 + (5 << 18)), take = quick?.take ?? plain, kind = take(Uint8Array, wide * high);
  c.imageSmoothingEnabled = false;
  const {dots, from} = yield* wild(land, light, kind, quick);
  const all = take(Uint32Array, W * H);
  if (quick) quick.twice(...quick.at(dots, all), wide, high);
  else for (let j = 0, k = 0; j < high; j++) {  // each of its dots is two by two
    for (let i = 0, n = j * wide; i < wide; i++, n++, k += 2) all[k] = all[k + 1] = dots[n];
    all.copyWithin(k, k - W, k), k += W;
  }
  yield;
  yield* built(land, light, from, kind, all, quick);
  c.putImageData(new ImageData(new Uint8ClampedArray(all.buffer, all.byteOffset, all.byteLength), W, H), 0, 0);
  yield;
  yield* shade(c, land, kind);
  yield;
  yield* grow(c, sheet, land, from, kind);
  return Object.assign(out, {spots: {kind: quick ? kind.slice() : kind, wide, high}});
}

// How steep every cell is to the right and to the front, and how much it has faded into the dark.
function relief({cols, rows, cells, rise, edge}) {
  const east = new Float32Array(cells), south = new Float32Array(cells), glow = new Float32Array(cells);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i;
    glow[k] = edge(i * CELL, j * CELL);
    if (i && j && i < cols - 1 && j < rows - 1) east[k] = (rise[k + 1] - rise[k - 1]) / (2 * CELL), south[k] = (rise[k + cols] - rise[k - cols]) / (4 * CELL);
  }
  return {east, south, glow};
}
// Slopes that face the light, on the left, are brighter, in steps.
const LIGHTS = [-3, -2, -1, 0, 1, 2, 3].map(n => 1 + Math.max(-.46, Math.min(.45, n / 6)));
const lit = (east, south, b) => Math.max(0, Math.min(6, Math.round((east * .62 - south * .16) * 6 + (b - .5) * .3) + 3));  // which of those

// What a loop in WebAssembly has to know, in one place in its memory: whole numbers and where arrays are, and then other numbers.
function packet(quick, whole, more) {
  const n = whole.length + whole.length % 2, all = quick.take(Int32Array, n + more.length * 2);
  all.set(whole.map(v => v.byteOffset ?? v)), new Float64Array(all.buffer, all.byteOffset + n * 4, more.length).set(more);
  return all.byteOffset;
}

// ---------- wild land, lifted to its height ----------

// Each of its pixels is two by two of the map's. `from` says which row of the flat map each of them shows, so that later on it's known what's behind a hill.
const MEADOW = [...WATER, SHORE, ...GRASS, ...CROPS.flat(), ...EARTH], WET = 0, SAND = 3, GREEN = 4, CROP = 8, BARE = 16;
function* wild({W, H, cols, rows, tile, dot, fields, hung, spans, over, rise, pond, green, biome}, {east, south, glow}, kind, quick) {
  const w = W / 2, h = H / 2, take = quick?.take ?? plain, INKS = biome ? isles.INKS : MEADOW, sunk = biome ? 0 : BANK, crops = take(Uint8Array, w * h), shadow = take(Uint8Array, w * h);
  for (const q of fields) {
    const [u, v] = dot(q.x, q.y), wide = q.near * 23, high = wide / 2;
    for (let j = Math.max(0, v - high & ~1); j < Math.min(H, v + high); j += 2) for (let i = Math.max(0, u - wide & ~1); i < Math.min(W, u + wide); i += 2) {
      const [x, y] = tile(i, j), a = (x - q.x) * q.c + (y - q.y) * q.s, b = (y - q.y) * q.c - (x - q.x) * q.s;
      if (Math.abs(a) < q.long && Math.abs(b) < q.wide + Math.sin(a * .8 + q.x) * .25) crops[(j >> 1) * w + (i >> 1)] = CROP + q.crop * 2 + +((b / q.step % 1 + 1) % 1 >= .5);
    }
  }
  if (!hung) for (const [a, b] of spans) for (let n = a; n <= b; n++) for (let side = -.55; side <= .55; side += .1) {  // under the bridges
    const [u, v] = over(n, side), i = u >> 1, j = v + 3 >> 1;
    if (i >= 0 && j >= 0 && i < w && j < h) shadow[j * w + i] = 1;
  }

  const dots = take(Uint32Array, w * h).fill(pack(STAGE)), from = take(Int32Array, w * h).fill(-1), done = {i: 0};
  // Every ink in every light, in the shadow of a bridge and out of it: how it is where nothing has faded, and its three parts.
  const parts = take(Float64Array, INKS.length * 14 * 3), whole = take(Uint32Array, INKS.length * 14), one = new Uint8ClampedArray(3);
  INKS.forEach((ink, n) => LIGHTS.forEach((l, m) => [1, .66].forEach((s, q) => {
    const k = n * 14 + m * 2 + q;
    for (let i = 0; i < 3; i++) parts[k * 3 + i] = Math.min(255, ink[i] * (l * s)), one[i] = STAGE[i] + (parts[k * 3 + i] - STAGE[i]);
    whole[k] = pack(one);
  })));
  const [S0, S1, S2] = STAGE, columns = Array.from({length: 6}, () => new Float32Array(rows)), maps = [rise, east, south, glow, pond, green];
  if (quick) {
    const about = packet(quick, [w, h, cols, rows, ...maps.map(f => take(Float32Array, f)), take(Float32Array, 6 * rows), crops, shadow, kind, dots, from, parts, whole, biome ? take(Float32Array, patches()) : 0], [...STAGE, ...BAYER]);
    for (; done.i < w; done.i += 32) quick.wild(about, done.i, Math.min(w, done.i + 32));
    return {dots, from};
  }
  while (done.i < w) wildly(Math.min(w, done.i + 32)), yield;
  return {dots, from};

  function wildly(to) {
    const [up, ea, so, br, po, gr] = columns;
    for (let i = done.i; i < to; i++) {
      const left = i >> 2, part = (i & 3) / 4;
      for (let m = 0; m < 6; m++) { const f = maps[m], out = columns[m]; for (let j = 0, k = left; j < rows; j++, k += cols) out[j] = f[k] * (1 - part) + f[k + 1] * part; }
      // From the back to the front, so what's nearer covers what's behind it.
      for (let j = 0, last = -1, pool = false; j < h; j++) {
        const n = j >> 2, g = (j & 3) / 4, r = 1 - g, deep = po[n] * r + po[n + 1] * g, row = Math.round(j - (up[n] * r + up[n + 1] * g - (deep > 0 ? sunk : 0)) / 2);
        const hides = pool && deep <= 0;  // the near bank of water, which covers some of what's behind it
        if (row <= last && last >= 0 && !hides) continue;  // hidden behind what's in front of it
        const k = j * w + i, tint = gr[n] * r + gr[n + 1] * g, f = br[n] * r + br[n + 1] * g, slope = (ea[n] * r + ea[n + 1] * g) * .62 - (so[n] * r + so[n + 1] * g) * .16;
        const crop = crops[k], dark = shadow[k], what = deep > 0 ? CLEAR : LAND;
        for (let v = Math.max(0, Math.min(row, last + 1)); v <= (row > last ? row : last) && v < h; v++) {
          const b = BAYER[(v & 3) * 4 + (i & 3)], m = v * w + i;
          const face = !biome && deep > 0 && !pool && last >= 0 && v < row;  // the far bank, seen from across the water
          const ink = biome ? isles.pick(deep, tint, i, v) : face ? BARE + +(v - last > 1 + b) : deep > 0 ? WET + Math.min(2, Math.max(0, Math.floor(2.4 - deep * 2.2 + b))) : deep > -.28 ? SAND : crop || GREEN + Math.max(0, Math.min(3, Math.floor(tint + b * .5 + .25)));
          const q = ink * 14 + (deep > 0 ? 3 : Math.max(0, Math.min(6, Math.round(slope * 6 + (b - .5) * .3) + 3))) * 2 + dark;
          if (f === 1) dots[m] = whole[q];
          else {
            one[0] = S0 + (parts[q * 3] - S0) * f, one[1] = S1 + (parts[q * 3 + 1] - S1) * f, one[2] = S2 + (parts[q * 3 + 2] - S2) * f;
            dots[m] = 0xff000000 | one[2] << 16 | one[1] << 8 | one[0];
          }
          from[m] = j, kind[m] = what;
        }
        if (row > last) last = row, pool = deep > 0;
      }
    }
    done.i = to;
  }
}

// ---------- what people built ----------

// ---------- where buildings stand ----------

// The ground a building covers, as outlines of [x, y] in tiles. A lot is {x, y, name, up}: the tile its sprite stands on, the sprite, and how high it is.
export const footprint = ({x, y, name}) => (solids(name) ?? []).filter(s => !s.z && s.points).map(s => s.points.map(([u, v]) => [x + u / 16, y + v / 16]));
// How far a spot is outside an outline that bulges everywhere, in tiles. Below 0 it's inside.
function outside(points) {
  const n = points.length, mx = points.reduce((t, p) => t + p[0], 0) / n, my = points.reduce((t, p) => t + p[1], 0) / n;
  const sides = points.map(([x, y], k) => {
    const [a, b] = points[(k + 1) % n], long = Math.hypot(a - x, b - y) || 1, way = Math.sign((b - y) * (x - mx) - (a - x) * (y - my)) || 1, u = (b - y) / long * way, v = (x - a) / long * way;
    return [u, v, u * x + v * y];
  });
  const flat = Float64Array.from(sides.flat()), many = flat.length;  // it's asked for every spot near every building, so it's kept quick
  return (x, y) => {
    let d = -99;
    for (let k = 0; k < many; k += 3) {
      const e = flat[k] * x + flat[k + 1] * y - flat[k + 2];
      if (e > d) d = e;
    }
    return d;
  };
}
// The outline around all of these points.
function around(points) {
  const all = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => list.reduce((out, p) => { while (out.length > 1 && turn(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); return out; }, []).slice(0, -1);
  return [...half(all), ...half(all.reverse())];
}
// The box of pixels that an outline takes when it's `grow` tiles wider, where `dot` puts a tile on the picture.
function box(points, grow, dot) {
  const all = points.flatMap(([x, y]) => [[x - grow, y - grow], [x + grow, y - grow], [x - grow, y + grow], [x + grow, y + grow]].map(p => dot(...p)));
  return [Math.min, Math.min, Math.max, Math.max].map((f, n) => f(...all.map(p => p[n % 2])) & ~1);
}

// Light comes from the left, so a shadow falls to the right of what casts it.
const SUN = [.96, -.28], BEAM_THROWS = .75;  // and how far away the shadow of a beam falls, in tiles
// Darkens the ground at the foot of every building and where its shadow falls, and says in `kind` where that is.
function* shade(c, land, kind) {
  const {W, H, dot, tile, rise, field, at, lots = []} = land, w = W / 2, h = H / 2, mask = new Uint8Array(w * h), noise = patches(), rows = new Set(), [x0, y0] = tile(0, 0);
  for (const [n, lot] of lots.entries()) {
    const feet = footprint(lot);
    if (!feet.length) continue;
    const z = field(rise, ...at(lot.x + 1.5, lot.y + 1.5)), long = Math.min(3.4, .6 + lot.up / 16 * .55);
    for (const foot of feet) {
      const thrown = around([...foot, ...foot.map(([x, y]) => [x + SUN[0] * long, y + SUN[1] * long])]), near = outside(foot), cast = outside(thrown);
      const [l, t, r, b] = box(thrown, .5, dot);
      for (let v = Math.max(0, t - Math.round(z / 2) * 2); v < Math.min(H, b - z + 2); v += 2) for (let u = Math.max(0, l); u < Math.min(W, r + 2); u += 2) {
        const a = (u + 1) / 16, e = (v + 1 + z) / 8, x = x0 + (a + e) / 2, y = y0 + (e - a) / 2, d = near(x, y), dots = grain(u >> 1, v >> 1), k = (v >> 1) * w + (u >> 1);
        const level = d < .14 + dots * .16 ? 3 : cast(x, y) < dots * .14 - .03 ? 2 : d < .26 + noise[tiled(u >> 1, v)] * .34 + dots * .14 ? 1 : 0;
        if (level > mask[k]) mask[k] = level, rows.add(v >> 1);
      }
    }
    if (n % 24 === 23) yield;
  }
  const inks = [null, null, 'rgba(21,17,29,.4)', 'rgba(21,17,29,.6)'], says = [null, DRIFT, SHADE, DEEP];
  for (const j of rows) for (let i = 0, k = j * w; i < w; i++, k++) {
    const level = mask[k];
    if (!level) continue;
    if (kind[k] === LAND || kind[k] === PAVED) kind[k] = says[level];
    let n = 1;
    while (i + n < w && mask[k + n] === level) { if (kind[k + n] === LAND || kind[k + n] === PAVED) kind[k + n] = says[level]; n++; }
    if (inks[level]) c.fillStyle = inks[level], c.fillRect(i * 2, j * 2, n * 2, 2);
    i += n - 1, k += n - 1;
  }
}

// The streets and squares on the flat map, as those bytes.
function* streetsOf({W, H, dot, tile, yards, streets, awake: lively, lots = []}, take) {
  const flat = take(Uint8Array, W * H), stones = (W >> 2) + 1, worn = new Float64Array(stones * ((H >> 2) + 1)), speck = hills('paving', 2);
  // Round on the ground, so twice as wide as high on the page. Its rim frays when it's `rough`.
  const disc = (x, y, r, ink, rough = 0) => {
    const [u, v] = dot(x, y), a = r * 16 * Math.SQRT2, b = a / 2, plain = typeof ink === 'number';
    for (let j = Math.max(-Math.ceil(b), -v); j <= b && v + j < H; j++) {
      const q = 1 - (j / b) ** 2, start = (v + j) * W + u;
      if (q < 0) continue;
      const reach = Math.floor(a * Math.sqrt(q)), sure = rough ? Math.floor(a * Math.sqrt(Math.max(0, q - rough))) : reach;
      if (plain && !rough) { flat.fill(ink, start + Math.max(-reach, -u), start + Math.min(reach, W - 1 - u) + 1); continue; }
      for (let i = Math.max(-reach, -u); i <= reach && u + i < W; i++) {
        if (Math.abs(i) <= sure || (i / a) ** 2 <= q - rough * grain(u + i, v + j)) flat[start + i] = plain ? ink : ink(u + i, v + j);
      }
    }
  };
  // Paving stones are four pixels wide, some paler than others.
  const slabs = ({pave}) => (px, py) => {
    const at = (py >> 2) * stones + (px >> 2), v = worn[at] ||= speck((px >> 2) / 3.5, (py >> 2) / 1.75) * 1.4 - .2;
    return pave[+(v > grain(px, py))];
  };
  const look = awake => awake ? AWAKE : ASLEEP, squares = {true: slabs(AWAKE), false: slabs(ASLEEP)};
  for (const [n, [x, y, r, awake]] of yards.entries()) {
    disc(x, y, r * .92, squares[!!awake], .66);  // frayed, so it runs out into the grass
    if (n % 32 === 31) yield;
  }
  // Every building stands on paving of its own with a kerb round it, and has a path from its front to the nearest street.
  function* aprons() {
    const roads = new Map(), [x0, y0] = tile(0, 0);
    for (const s of streets) for (const p of thin(s.points, 4)) if (Math.hypot(p[0] - s.mid[0], p[1] - s.mid[1]) < s.until) (roads.get(s.key) ?? roads.set(s.key, []).get(s.key)).push(p);
    for (const [n, lot] of lots.entries()) {
      const feet = footprint(lot), all = feet.flat(), awake = lot.key === null || !!lively?.has(lot.key), {curb} = look(awake);
      if (!all.length) continue;
      const mx = all.reduce((t, p) => t + p[0], 0) / all.length, my = all.reduce((t, p) => t + p[1], 0) / all.length, front = [mx, Math.max(...all.map(p => p[1]))];
      let to = null, best = 5;
      for (const p of roads.get(lot.key) ?? []) {
        const d = Math.hypot(p[0] - front[0], p[1] - front[1]);
        if (d < best && p[0] + p[1] > mx + my - 1) best = d, to = p;
      }
      for (let d = 0; to && d < best; d += .16) disc(front[0] + (to[0] - front[0]) * d / best, front[1] + (to[1] - front[1]) * d / best, .34, squares[awake]);
      for (const foot of feet) {
        const d = outside(foot), wide = lot.up > 20 ? .5 : .36, [l, t, r, b] = box(foot, wide, dot);
        for (let v = Math.max(0, t); v < Math.min(H - 1, b + 2); v += 2) for (let u = Math.max(0, l); u < Math.min(W - 1, r + 2); u += 2) {
          const a = (u + 1) / 16, e = (v + 1) / 8, out = d(x0 + (a + e) / 2, y0 + (e - a) / 2);
          if (out > wide) continue;
          for (const k of [v * W + u, v * W + u + 1, v * W + W + u, v * W + W + u + 1]) flat[k] = out > wide - .12 ? curb : squares[awake](k % W, k / W | 0);
        }
      }
      if (n % 24 === 23) yield;
    }
  }
  // Paving, dirt tracks out of town, curbs and roads: [every so many points, on the paved part or outside it, how wide, colour, how rough].
  const layers = [[6, true, 1.5, s => squares[!!s.awake], .3], [2, false, .3, () => DIRTY, .5], [2, true, .72, s => look(s.awake).curb], [2, true, .6, s => look(s.awake).road]];
  for (const [m, [step, inside, r, ink, rough]] of layers.entries()) {
    if (m === 2) yield* aprons();  // before the curbs, so a road runs over them
    for (const s of streets) {
      for (const [x, y] of thin(s.points, step)) if (Math.hypot(x - s.mid[0], y - s.mid[1]) < s.until === inside) disc(x, y, r, ink(s), rough);
      yield;
    }
  }
  for (const s of streets) s.points.forEach(([x, y], n) => {  // the line in the middle
    if (n % 8 > 3 || Math.hypot(x - s.mid[0], y - s.mid[1]) >= s.until) return;
    const [u, v] = dot(x, y);
    for (const i of [u, u + 1]) if (i >= 0 && v >= 0 && i < W && v < H) flat[v * W + i] = look(s.awake).line;
  });
  return flat;
}

// The streets lifted to the height of the land, and the railway on top. Of one whose trains are `hung` there's only the shadow of its beam here.
function* built(land, {east, south, glow}, from, kind, d, quick) {
  const {W, H, cols, rise, pond, field, over, run, natural, bored, bridge, spans, line, hung, sunk} = land, N = line.length;
  let flat = yield* streetsOf(land, quick?.take ?? plain);
  yield;
  const blend = (p, f) => {  // a packed colour faded into the dark
    if (f === 1) return p;
    const one = (v, dark) => Math.max(0, Math.min(255, dark + (v - dark) * f)) | 0;
    return (255 << 24 | one(p >> 16 & 255, STAGE[2]) << 16 | one(p >> 8 & 255, STAGE[1]) << 8 | one(p & 255, STAGE[0])) >>> 0;
  };
  // Every colour in every light.
  const [S0, S1, S2] = STAGE, w = W / 2, parts = Float64Array.from(FLAT.flatMap(ink => LIGHTS.flatMap(l => rgb(ink).map(v => Math.min(255, v * l)))));
  const rowsOf = (from0, to) => {
    for (let j = from0; j < to; j++) {
      const first = (j >> 3) * cols, b = (j & 7) / 8;
      for (let i = 0, k = j * W; i < W; i++, k++) {
        const ink = flat[k];
        if (!ink) continue;
        const q = first + (i >> 3), a = (i & 7) / 8, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b, p = q + cols;
        const v = Math.round(j - (rise[q] * w0 + rise[q + 1] * w1 + rise[p] * w2 + rise[p + 1] * w3));
        if (v < 0 || v >= H) continue;
        const m = (v >> 1) * w + (i >> 1);
        if (from[m] * 2 > j + 9) continue;  // a hill is in front of it
        const e = east[q] * w0 + east[q + 1] * w1 + east[p] * w2 + east[p + 1] * w3, s = south[q] * w0 + south[q + 1] * w1 + south[p] * w2 + south[p + 1] * w3, f = glow[q] * w0 + glow[q + 1] * w1 + glow[p] * w2 + glow[p + 1] * w3;
        const n = (ink * 7 + lit(e, s, grain(i >> 1, v >> 1))) * 3, r = S0 + (parts[n] - S0) * f, g = S1 + (parts[n + 1] - S1) * f, u = S2 + (parts[n + 2] - S2) * f;
        const now = (0xff000000 | u << 16 | g << 8 | r) >>> 0;
        d[v * W + i] = now, kind[m] = KINDS[ink];
        if (v + 1 < H && flat[k + W]) d[(v + 1) * W + i] = now;  // so a slope has no gaps
      }
    }
  };
  const about = quick && packet(quick, [W, H, cols, ...[rise, east, south, glow].map(f => quick.take(Float32Array, f)), flat, kind, quick.take(Uint8Array, KINDS), from, d, quick.take(Float64Array, parts)], [...STAGE, ...BAYER]);
  for (let j = 0; j < H; j += 64) quick ? quick.built(about, j, Math.min(H, j + 64)) : rowsOf(j, Math.min(H, j + 64)), yield;
  flat = null;  // as big as the map, and done with
  if (hung) {
    const seen = new Set(), [east, down] = [(SUN[0] - SUN[1]) * 16 * BEAM_THROWS, (SUN[0] + SUN[1]) * 8 * BEAM_THROWS];
    for (let n = 0; n < N; n += .5) if (!bored[Math.floor(n)]) for (let side = -.12; side <= .12; side += .04) {
      const m = Math.floor(n), [u1, v1] = over(m, side), [u2, v2] = over(m + 1, side), u = Math.round((u1 + u2 * (n > m)) / (1 + (n > m)) + east), v = (v1 + v2 * (n > m)) / (1 + (n > m)) + down;
      const y = Math.round(v - field(rise, u, v) + (field(pond, u, v) > 0 ? sunk : 0)), k = y * W + u;
      if (u < 0 || y < 0 || u >= W || y >= H || seen.has(k)) continue;
      seen.add(k), d[k] = pack([0, 1, 2].map(i => Math.round(STAGE[i] + ((d[k] >> 8 * i & 255) - STAGE[i]) * .66)));
    }
    return;
  }

  const spot = (u, v, p, f) => { if (u >= 0 && v >= 0 && u < W && v < H) d[v * W + u] = blend(p, f), kind[(v >> 1) * (W / 2) + (u >> 1)] = CLEAR; };
  // Bridges: stone arches down to the ground or the water. `t` is how far along its arch a spot is.
  for (const [a, b] of spans) {
    const arches = Math.max(1, Math.round((b - a) / ARCH));
    const wall = (side, near) => {
      for (let n = a; n < b; n += .5) {
        const m = Math.floor(n), [u1, v1] = over(m, side), [u2, v2] = over(m + 1, side), u = Math.round(u1 + (u2 - u1) * (n - m)), v = v1 + (v2 - v1) * (n - m), f = field(glow, u, v);
        const z = run[(m + N) % N], top = Math.round(v - z), floor = Math.round(v - Math.min(z, natural[(m + N) % N] - (field(pond, u, v - natural[(m + N) % N]) > 0 ? sunk : 0))), t = (n - a) / (b - a) * arches % 1, pier = t < .09 || t > .91;
        const under = 4 + 10 * (1 - Math.sqrt(Math.max(0, 1 - ((t - .5) / .41) ** 2))), low = pier ? floor : Math.min(floor, Math.round(top + under));
        for (let y = top; y <= low; y++) {
          const joint = (y - top) % 4 === 0 || ((y - top >> 2) * 3 + m) % 6 === 0;
          const ink = !near ? DIM[+(y % 4 === 0)] : y <= top + 1 ? COPE : !pier && y >= low - 1 && low < floor ? STONE[0] : STONE[joint ? 2 : 1];
          spot(u, y, ink, f), spot(u + 1, y, ink, f);
        }
      }
    };
    const mid = Math.round((a + b) / 2), front = over(mid, .5)[1] >= over(mid, -.5)[1] ? .5 : -.5;
    wall(-front, false);
    wall(front, true);
    yield;
  }
  // The track on top is one line all the way, on the ground, over bridges and up to the tunnels.
  const lay = (n, side, ink) => {
    const [u, v] = over(n, side), x = Math.round(u), y = Math.round(v - run[n]), f = field(glow, u, v), p = typeof ink === 'number' ? ink : ink(x, y);
    spot(x, y, p, f), spot(x + 1, y, p, f), spot(x, y - 1, p, f);
  };
  const edging = (n, side, p) => {
    const m = (n + 1) % N, [u1, v1] = over(n, side), [u2, v2] = over(m, side), y1 = v1 - run[n], y2 = v2 - run[m], k = Math.max(1, Math.ceil(Math.max(Math.abs(u2 - u1), Math.abs(y2 - y1)))), f = field(glow, u1, v1);
    for (let i = 0; i < k; i++) {
      const x = Math.round(u1 + (u2 - u1) * i / k), y = Math.round(y1 + (y2 - y1) * i / k);
      spot(x, y, p, f);
      if (p === COPE) spot(x, y - 1, p, f);
    }
  };
  const open = [...line.keys()].filter(n => !bored[n]), grit = (x, y) => BALLAST[+(grain(x, y) > .6)];
  for (const n of open) {
    for (let e = -.5; e <= .5; e += .04) if (bridge[n] || Math.abs(e) < .42 || (n * 7 + Math.round(e * 25) * 3) % 5 < 2) lay(n, e, grit);
    if (n % 256 === 255) yield;
  }
  for (const n of open) if (n % 3 === 0) for (let e = -.36; e <= .36; e += .025) lay(n, e, SLEEPER);
  yield;
  for (const n of open) for (const [side, p] of [...bridge[n] ? [[.5, COPE], [-.5, COPE]] : [], [.2, RAIL], [-.2, RAIL]]) edging(n, side, p);
}

// ---------- woods, sheep, and mountains at the back and the sides ----------

// What grows and stands out there, as [u, v, sprite or picture, height]. `hidden(u, v, at)` says what's behind a hill, and so left out. A mountain
// fades into the dark at the edge of the map, unless they're to be `plain`.
export function* scatter(land, hidden = () => false, plain = false) {
  if (land.biome) return yield* isles.wilds(land, hidden, plain);
  const {W, H, tile, rim, edge, field, rise, pond, clear, wet, fields} = land, r = rng('trees'), woods = hills('woods', 9), dry = (u, v) => field(pond, u, v) < -.3;
  const all = [];
  for (let py = 0; py < H; py += 11) for (let px = 0; px < W; px += 20) {
    const u = px + r() * 20, v = py + r() * 11, bush = r() < .2, luck = r();
    if (luck > .85 || field(clear, u, v) < 1.3 || field(wet, u, v) < .5 || !dry(u, v) || !dry(u, v - 9) || !dry(u - 7, v - 5) || !dry(u + 7, v - 5) || edge(u, v) < .1) continue;
    const [x, y] = tile(u, v), dense = woods(x, y);
    if (luck > (dense > .56 ? .85 : dense > .5 ? .35 : .045) || fields.some(q => Math.hypot(q.x - x, q.y - y) < q.near * .9)) continue;
    const z = field(rise, u, v), at = Math.round(v - z) - 2;
    if (hidden(u, v, at)) continue;
    all.push([u, v, bush ? 'bush' : 'tree', z]);
  }
  yield;
  for (let n = 0; n < 5; n++) {  // a flock or two
    const px = W * (.2 + .6 * r()), py = H * (.2 + .6 * r());
    for (let m = 0; m < 4; m++) {
      const u = px + (r() - .5) * 90, v = py + (r() - .5) * 50;
      if (field(clear, u, v) > 1.5 && field(wet, u, v) > 1 && dry(u, v)) all.push([u, v, 'sheep', field(rise, u, v)]);
    }
  }
  const m = rng('range'), range = hills('range', 11), peaks = [];
  for (let tries = 0; tries < 900 && peaks.length < 42; tries++) {  // in ranges, never in front of a city
    const u = m() * W, v = m() * H * .62, away = rim(u, v), wide = 66 + Math.floor(m() * m() * 74), high = Math.round(wide * (.5 + m() * .24)), [x, y] = tile(u, v);
    if (away < .5 || away > .97 || range(x, y) < .47 || field(clear, u, v) < wide / 22 + .8 || field(clear, u, v - high * 1.4) < 3.4 || field(wet, u, v) < wide / 24) continue;
    if (!dry(u, v) || !dry(u - wide * .7, v) || !dry(u + wide * .7, v) || !dry(u, v - 14)) continue;
    if (peaks.some(q => Math.abs(q.u - u) < (q.wide + wide) * .62 && Math.abs(q.v - v) < 30)) continue;
    peaks.push({u, v, wide});
    all.push([u, v, Object.assign(mountain(m, wide, high, plain ? 1 : edge(u, v - high)), {wide, high}), field(rise, u, v)]);
    yield;
  }
  return all;
}
function* grow(c, sheet, land, from, kind) {
  const {W, H, edge} = land, all = yield* scatter(land, (u, v, at) => at < 0 || at < H && from[(at >> 1) * (W / 2) + (u >> 1)] * 2 > v + 8);
  const dim = dimmed(sheet, land.biome ? isles.GROWS : ['tree', 'bush', 'sheep']);
  if (land.biome) isles.decks(c, land);
  for (const [u, v, what, z] of all.sort((p, q) => p[1] - q[1])) {
    if (what.width) { c.globalAlpha = 1, c.drawImage(what, Math.round(u - what.width / 2), Math.round(v - z - what.height + 16)); continue; }
    const [, , , , ax, ay] = WHERE[what];
    c.globalAlpha = edge(u, v);
    c.drawImage(dim[what], Math.round(u - ax), Math.round(v - z - 8 - ay));
  }
  c.globalAlpha = 1;
  yield;

  // Snow lies on the top of each tree and mountain, and on the grass at a mountain's foot.
  const w = W / 2, h = H / 2, shape = sheetOf(w, h), k = shape.getContext('2d', {willReadFrequently: true}), tops = new Map();
  k.imageSmoothingEnabled = false;
  for (const [u, v, what, z] of all) {
    const own = !!what.width, img = own ? what : dim[what], [ax, ay] = own ? [img.width / 2, img.height - 16] : WHERE[what].slice(4);
    if (!tops.has(what)) tops.set(what, own ? outline(img, .3, 15) : outline(img, .42, 0));
    k.drawImage(tops.get(what), Math.round(u - ax) / 2, Math.round(v - z - (own ? 0 : 8) - ay) / 2, img.width / 2, img.height / 2);
  }
  const d = new Uint32Array(k.getImageData(0, 0, w, h).data.buffer);
  for (let n = 0; n < d.length; n++) if (d[n] >>> 31) kind[n] = d[n] & 128 ? TOP : d[n] & 32768 ? LAND : CLEAR;
  shape.width = 0;
}
// A picture's shape: red on the upper `part` of each column, green on its lowest `foot` rows, and black in between.
function outline(img, part, foot) {
  const {width: w, height: h} = img, out = sheetOf(w, h), c = out.getContext('2d', {willReadFrequently: true});
  c.drawImage(img, 0, 0);
  const image = c.getImageData(0, 0, w, h), d = new Uint32Array(image.data.buffer), solid = k => d[k] >>> 31;
  for (let i = 0; i < w; i++) {
    let top = 0, low = h - 1;
    while (top < h && !solid(top * w + i)) top++;
    while (low > top && !solid(low * w + i)) low--;
    for (let j = 0, k = i; j < h; j++, k += w) d[k] = solid(k) ? 0xff000000 | (low - j < foot ? 0xff00 : 0) | (j - top < (low - top) * part ? 0xff : 0) : 0;
  }
  c.putImageData(image, 0, 0);
  return out;
}

// A few sprites, a bit darker than they are in the city.
const dimmed = (sheet, names) => Object.fromEntries(names.map(name => {
  const [x, y, w, h] = WHERE[name], out = sheetOf(w, h), c = pen(out);
  c.drawImage(sheet, x, y, w, h, 0, 0, w, h);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(21,17,29,.16)';
  c.fillRect(0, 0, w, h);
  return [name, out];
}));
