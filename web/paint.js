// Paints the land of a map: meadows, woods, fields and water, and on them the cities' streets and the railway.
import {WHERE} from './atlas.js';
import {BAYER, CELL, STAGE, hills, rgb, rng, thin} from './ground.js';
import {mountain} from './mountain.js';

export const GRASS = [0x23472c, 0x2b5531, 0x356336, 0x42733c].map(rgb), WATER = [0x17406a, 0x1e5080, 0x2c6a9a].map(rgb), SHORE = rgb(0x8a7a4c);
export const CROPS = [[0x5a4227, 0x6b4f2c], [0x3f7038, 0x4e8440], [0x8a6f2e, 0xa1843a], [0x35623a, 0x457a42]].map(p => p.map(rgb));
// From here on colours are packed into one number each, as the picture has them.
const pack = ([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0, packed = list => list.map(h => pack(rgb(h)));
// Streets and paving, as paving stones, paler ones, curb, road and the line on it: dim where every chat is dormant, brighter where any is awake.
export const PAVING = [[0x34333f, 0x393945, 0x474755, 0x23222b, 0x4b4840], [0x56566a, 0x5e5f74, 0x9091a6, 0x3b3b4a, 0xe8c266]], DIRT = 0x4a4234;
const [ASLEEP, AWAKE] = PAVING.map(list => {
  const [pave, paler, curb, road, line] = packed(list);
  return {pave: [pave, paler], curb, road, line};
});
const [TRACK, SLEEPER, RAIL, COPE] = packed([DIRT, 0x64503f, 0xaab0c0, 0xaaa190]), BALLAST = packed([0x3b3841, 0x45414a]);
const STONE = packed([0x8d8577, 0x7b7468, 0x69635a]), DIM = packed([0x4a4640, 0x3f3b37]);  // a bridge's wall in front, and the one behind it

// What's at a spot of the finished picture, for snow to lie on: CLEAR stays bare, which is water, track, and the sides of trees and mountains. TOP is the top
// of a tree or a mountain. BUSY streets have traffic, and QUIET ones are in a city that's asleep.
export const CLEAR = 0, BUSY = 1, QUIET = 2, PAVED = 3, LAND = 4, TOP = 5;
const KINDS = new Map([[ASLEEP, QUIET], [AWAKE, BUSY]].flatMap(([{pave, curb, road, line}, busy]) => [[road, busy], [line, busy], ...[curb, ...pave].map(ink => [ink, PAVED])]));

const ARCH = 20;  // points of the line that an arch of a bridge spans, at most
const grain = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const sheetOf = (width, height) => Object.assign(document.createElement('canvas'), {width, height});

// A coarse picture of the land, to show while the real one is painted. It has the grass and the water, and nothing that people built.
export function sketch({cols, rows, cells, pond, green, edge, W, H}) {
  const small = sheetOf(cols, rows), c = small.getContext('2d'), image = c.createImageData(cols, rows), d = image.data;
  for (let k = 0; k < cells; k++) {
    const ink = pond[k] > 0 ? WATER[1] : GRASS[Math.max(0, Math.min(3, Math.floor(green[k] + .5)))], f = edge(k % cols * CELL, Math.floor(k / cols) * CELL);
    for (let n = 0; n < 3; n++) d[k * 4 + n] = STAGE[n] + (ink[n] - STAGE[n]) * f;
    d[k * 4 + 3] = 255;
  }
  c.putImageData(image, 0, 0);
  const out = sheetOf(Math.ceil(W / CELL), Math.ceil(H / CELL));
  out.getContext('2d').drawImage(small, 0, 0);
  return out;
}

// Paints the real one a slice at a time, so that the page stays quick: step through it until it hands over the picture.
// Its `spots` say what's where, at half its size: {kind, wide, high}.
export function* paint(sheet, land) {
  const {W, H} = land, out = sheetOf(W, H), c = out.getContext('2d'), light = relief(land);
  c.imageSmoothingEnabled = false;
  c.fillStyle = `rgb(${STAGE})`;
  c.fillRect(0, 0, W, H);
  const wide = W / 2, high = H / 2, kind = new Uint8Array(wide * high), {picture, from} = yield* wild(land, light, kind);
  c.drawImage(picture, 0, 0, W, H);
  yield;
  const works = yield* built(land, light, from, kind);
  c.drawImage(works, 0, 0);
  picture.width = works.width = 0;  // their memory goes back right away
  yield;
  yield* grow(c, sheet, land, from, kind);
  return Object.assign(out, {spots: {kind, wide, high}});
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
const lit = (east, south, b) => 1 + Math.max(-.46, Math.min(.45, Math.round((east * .62 - south * .16) * 6 + (b - .5) * .3) / 6));

// ---------- wild land, lifted to its height ----------

// Each of its pixels is two by two of the map's. `from` says which row of the flat map each of them shows, so that later on it's known what's behind a hill.
function* wild({W, H, cols, rows, tile, dot, fields, spans, over, rise, pond, green}, {east, south, glow}, kind) {
  const w = W / 2, h = H / 2, crops = new Map(), shadow = new Uint8Array(w * h);
  for (const q of fields) {
    const [u, v] = dot(q.x, q.y), wide = q.near * 23, high = wide / 2, [furrow, ridge] = CROPS[q.crop];
    for (let j = Math.max(0, v - high & ~1); j < Math.min(H, v + high); j += 2) for (let i = Math.max(0, u - wide & ~1); i < Math.min(W, u + wide); i += 2) {
      const [x, y] = tile(i, j), a = (x - q.x) * q.c + (y - q.y) * q.s, b = (y - q.y) * q.c - (x - q.x) * q.s;
      if (Math.abs(a) < q.long && Math.abs(b) < q.wide + Math.sin(a * .8 + q.x) * .25) crops.set((j >> 1) * w + (i >> 1), (b / q.step % 1 + 1) % 1 < .5 ? furrow : ridge);
    }
  }
  for (const [a, b] of spans) for (let n = a; n <= b; n++) for (let side = -.55; side <= .55; side += .1) {  // under the bridges
    const [u, v] = over(n, side), i = u >> 1, j = v + 3 >> 1;
    if (i >= 0 && j >= 0 && i < w && j < h) shadow[j * w + i] = 1;
  }

  const picture = sheetOf(w, h), c = picture.getContext('2d'), image = c.createImageData(w, h), d = image.data, from = new Int32Array(w * h).fill(-1);
  const maps = [rise, east, south, glow, pond, green], columns = maps.map(() => new Float32Array(rows)), [up, ea, so, br, po, gr] = columns;
  for (let i = 0; i < w; i++) {
    if (i % 32 === 31) yield;
    const cell = i * 2 / CELL, left = Math.floor(cell), part = cell - left;
    maps.forEach((f, m) => { for (let j = 0, k = left; j < rows; j++, k += cols) columns[m][j] = f[k] * (1 - part) + f[k + 1] * part; });
    // From the back to the front, so what's nearer covers what's behind it.
    for (let j = 0, last = -1; j < h; j++) {
      const n = Math.floor(j * 2 / CELL), g = j * 2 / CELL - n, r = 1 - g, row = Math.round(j - (up[n] * r + up[n + 1] * g) / 2);
      if (row <= last && last >= 0) continue;  // hidden behind what's in front of it
      const k = j * w + i, deep = po[n] * r + po[n + 1] * g, tint = gr[n] * r + gr[n + 1] * g, f = br[n] * r + br[n + 1] * g, e = ea[n] * r + ea[n + 1] * g, s = so[n] * r + so[n + 1] * g, crop = crops.get(k);
      for (let v = Math.max(0, last + 1); v <= row && v < h; v++) {
        const b = grain(i, v), m = (v * w + i) * 4;
        const ink = deep > 0 ? WATER[Math.min(2, Math.max(0, Math.floor(2.4 - deep * 2.2 + b)))] : deep > -.28 ? SHORE : crop ?? GRASS[Math.max(0, Math.min(3, Math.floor(tint + b * .5 + .25)))];
        const bright = (deep > 0 ? 1 : lit(e, s, b)) * (shadow[k] ? .66 : 1);
        for (let q = 0; q < 3; q++) d[m + q] = STAGE[q] + (Math.min(255, ink[q] * bright) - STAGE[q]) * f;
        d[m + 3] = 255;
        from[v * w + i] = j, kind[v * w + i] = deep > 0 ? CLEAR : LAND;
      }
      last = Math.max(last, row);
    }
  }
  c.putImageData(image, 0, 0);
  return {picture, from};
}

// ---------- what people built ----------

// The streets and squares on the flat map, as a packed colour for every pixel, or 0 where there's nothing.
function* streetsOf({W, H, dot, yards, streets}) {
  const flat = new Uint32Array(W * H), worn = new Map(), speck = hills('paving', 2);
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
    const at = (py >> 2) * W + (px >> 2);
    if (!worn.has(at)) worn.set(at, speck((px >> 2) / 3.5, (py >> 2) / 1.75) * 1.4 - .2);
    return pave[+(worn.get(at) > grain(px, py))];
  };
  const look = awake => awake ? AWAKE : ASLEEP, squares = {true: slabs(AWAKE), false: slabs(ASLEEP)};
  for (const [n, [x, y, r, awake]] of yards.entries()) {
    disc(x, y, r, squares[!!awake], .34);
    if (n % 32 === 31) yield;
  }
  // Paving, dirt tracks out of town, curbs and roads: [every so many points, on the paved part or outside it, how wide, colour, how rough].
  const layers = [[6, true, 1.5, s => squares[!!s.awake], .3], [2, false, .3, () => TRACK, .5], [2, true, .72, s => look(s.awake).curb], [2, true, .6, s => look(s.awake).road]];
  for (const [step, inside, r, ink, rough] of layers) for (const s of streets) {
    for (const [x, y] of thin(s.points, step)) if (Math.hypot(x - s.mid[0], y - s.mid[1]) < s.until === inside) disc(x, y, r, ink(s), rough);
    yield;
  }
  for (const s of streets) s.points.forEach(([x, y], n) => {  // the line in the middle
    if (n % 8 > 3 || Math.hypot(x - s.mid[0], y - s.mid[1]) >= s.until) return;
    const [u, v] = dot(x, y);
    for (const i of [u, u + 1]) if (i >= 0 && v >= 0 && i < W && v < H) flat[v * W + i] = look(s.awake).line;
  });
  return flat;
}

// The streets lifted to the height of the land, and the railway on top.
function* built(land, {east, south, glow}, from, kind) {
  const {W, H, cols, rise, field, over, run, natural, bored, bridge, spans, line} = land, N = line.length;
  let flat = yield* streetsOf(land);
  yield;
  const works = sheetOf(W, H), c = works.getContext('2d'), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer);
  const blend = (p, bright, f) => {  // a packed colour in this light, faded into the dark
    const one = (v, dark) => Math.max(0, Math.min(255, dark + (Math.min(255, v * bright) - dark) * f)) | 0;
    return (255 << 24 | one(p >> 16 & 255, STAGE[2]) << 16 | one(p >> 8 & 255, STAGE[1]) << 8 | one(p & 255, STAGE[0])) >>> 0;
  };
  for (let j = 0; j < H; j++) {
    if (j % 64 === 63) yield;
    const first = Math.floor(j / CELL) * cols, b = j / CELL % 1;
    for (let i = 0, k = j * W; i < W; i++, k++) {
      if (!flat[k]) continue;
      const q = first + Math.floor(i / CELL), a = i / CELL % 1, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b;
      const here = f => f[q] * w0 + f[q + 1] * w1 + f[q + cols] * w2 + f[q + cols + 1] * w3, v = Math.round(j - here(rise));
      if (v < 0 || v >= H || from[(v >> 1) * (W / 2) + (i >> 1)] * 2 > j + 9) continue;  // a hill is in front of it
      const ink = blend(flat[k], lit(here(east), here(south), grain(i >> 1, v >> 1)), here(glow));
      d[v * W + i] = ink, kind[(v >> 1) * (W / 2) + (i >> 1)] = KINDS.get(flat[k]) ?? LAND;
      if (v + 1 < H && flat[k + W]) d[(v + 1) * W + i] = ink;  // so a slope has no gaps
    }
  }
  flat = null;  // as big as the map, and done with

  const spot = (u, v, p, f) => { if (u >= 0 && v >= 0 && u < W && v < H) d[v * W + u] = blend(p, 1, f), kind[(v >> 1) * (W / 2) + (u >> 1)] = CLEAR; };
  // Bridges: stone arches down to the ground or the water. `t` is how far along its arch a spot is.
  for (const [a, b] of spans) {
    const arches = Math.max(1, Math.round((b - a) / ARCH));
    const wall = (side, near) => {
      for (let n = a; n < b; n += .5) {
        const m = Math.floor(n), [u1, v1] = over(m, side), [u2, v2] = over(m + 1, side), u = Math.round(u1 + (u2 - u1) * (n - m)), v = v1 + (v2 - v1) * (n - m), f = field(glow, u, v);
        const z = run[(m + N) % N], top = Math.round(v - z), floor = Math.round(v - Math.min(z, natural[(m + N) % N])), t = (n - a) / (b - a) * arches % 1, pier = t < .09 || t > .91;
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
  yield;
  c.putImageData(image, 0, 0);
  return works;
}

// ---------- woods, sheep, and mountains at the back and the sides ----------

// What grows and stands out there, as [u, v, sprite or picture, height]. `hidden(u, v, at)` says what's behind a hill, and so left out. A mountain
// fades into the dark at the edge of the map, unless they're to be `plain`.
export function* scatter(land, hidden = () => false, plain = false) {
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
  const dim = dimmed(sheet, ['tree', 'bush', 'sheep']);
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
  const d = k.getImageData(0, 0, w, h).data;
  for (let n = 0; n < kind.length; n++) if (d[n * 4 + 3] > 127) kind[n] = d[n * 4] > 127 ? TOP : d[n * 4 + 1] > 127 ? LAND : CLEAR;
  shape.width = 0;
}
// A picture's shape: red on the upper `part` of each column, green on its lowest `foot` rows, and black in between.
function outline(img, part, foot) {
  const {width: w, height: h} = img, out = sheetOf(w, h), c = out.getContext('2d', {willReadFrequently: true});
  c.drawImage(img, 0, 0);
  const image = c.getImageData(0, 0, w, h), d = image.data;
  for (let i = 0; i < w; i++) {
    const solid = [...Array(h).keys()].filter(j => d[(j * w + i) * 4 + 3] > 127), top = solid[0], low = solid.at(-1);
    for (let j = 0; j < h; j++) d.fill(0, (j * w + i) * 4, (j * w + i) * 4 + 4);
    for (const j of solid) d.set([j - top < (low - top) * part ? 255 : 0, low - j < foot ? 255 : 0, 0, 255], (j * w + i) * 4);
  }
  c.putImageData(image, 0, 0);
  return out;
}

// A few sprites, a bit darker than they are in the city.
const dimmed = (sheet, names) => Object.fromEntries(names.map(name => {
  const [x, y, w, h] = WHERE[name], out = sheetOf(w, h), c = out.getContext('2d');
  c.drawImage(sheet, x, y, w, h, 0, 0, w, h);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(21,17,29,.16)';
  c.fillRect(0, 0, w, h);
  return [name, out];
}));
