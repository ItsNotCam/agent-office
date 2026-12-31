// The city you zoom into, on the moon: all of it under one dome of glass on a frame of steel, as on the map. Its floor is white, with strips of light in it, and
// round the buildings lie gardens, greenhouses, pools and beds of plants. The metro comes in through an airlock in the foot of the dome, and rovers through two
// more. Outside is bare dust, where landers, solar panels, dishes and diggers stand, and nobody goes there without a suit.
import {clear, dice, PITCH} from '../../traffic.js';
import {BAYER, hills, patches, pen, sheetOf, tiled} from '../../ground.js';
import * as metro from '../../metro.js';
import {CARTS, rover, truck} from './cars.js';
import {WIDE, glass, tube} from './dome.js';
import {DUST, FURNISH, pad, pit, shadow} from './dust.js';

const {abs, atan2, ceil, cos, floor, hypot, max, min, round, sin, sqrt, PI} = Math, cap = (v, lo, hi) => max(lo, min(hi, v));
const middle = v => v * PITCH + 2.5, spot = (x, y) => [(x - y) * 16, (x + y) * 8], WAY = 6;  // where the ways between the blocks run, counted from the start of a block
const PULL = .66, RISE = PULL * sqrt(.75) * WIDE;  // the dome is flatter than half a ball, and rises so many pixels for each tile it reaches out
const EDGE = 5, NEAR = 7, FAR = 27;  // how far out the dust starts to go into the dark, and is lost in it, in tiles from the dome

// ---------- the plan ----------

// Where buildings may stand, for plots.js: in staggered rows all round the data center, and rather close together, as a dome is round and as large as whatever
// is furthest out makes it. A block is [a, b] from the data center, which on screen is `a - b` half columns across and `a + b` half rows down.
const DIAGONAL = PITCH / Math.SQRT2;
export const plots = {
  near: ([a, b], [c, d]) => abs(a - b - c + d) < 2 && abs(a + b - c - d) < 3,
  slots(rows) { const out = []; for (let v = -rows; v <= rows; v++) for (let u = -rows - 1; u <= rows + 1; u++) if ((u + v) % 2 === 0) out.push([(u + 3 * v) / 2, (3 * v - u) / 2]); return out; },
  size(cells) {  // the dome round them all, in pixels, from the middle of the room that they and the station of the metro take up
    let [l, t, r, b, lo, hi] = [1e9, 1e9, -1e9, -1e9, 1e9, -1e9];
    for (const [a, b] of cells) lo = min(lo, a, b), hi = max(hi, a, b);
    const all = [...cells, [floor((hi - lo) / 2) + lo + .1, hi + .7]].map(([a, b]) => [(a - b) * DIAGONAL, (a + b) * DIAGONAL]);
    for (const [x, y] of all) l = min(l, x), r = max(r, x), t = min(t, y), b = max(b, y);
    return max(...all.map(([x, y]) => hypot(x - (l + r) / 2, y - (t + b) / 2))) * WIDE;
  },
  out: ([a, b]) => hypot(a, b) * PITCH,
};

// The dome: the smallest one that all buildings stand under, with their roofs clear of the glass, and the station of the metro too.
function over({n, dc, used, roof}) {
  const [stop] = metro.station(n), all = [...used].map(p => { const [i, j] = p.split(',').map(Number), tall = (roof(i, j) ?? 60) + 34; return [middle(i), middle(j), d => max(d + 3.6, sqrt((d + 1.6) ** 2 + (tall / RISE) ** 2))]; });
  for (const [x, y] of [[.4, 4.9], [4.9, 4.9]]) all.push([stop * PITCH + x, n * PITCH + y, d => d + 1.9]);
  const most = (x, y) => all.reduce((best, p) => { const r = p[2](hypot(p[0] - x, p[1] - y)); return r > best.r ? {r, p} : best; }, {r: 0});
  let x = middle(dc[0]), y = middle(dc[1]), best = {r: 1e9};
  for (let k = 0; k < 500; k++) {  // towards whatever is furthest out, in smaller and smaller steps
    const {r, p} = most(x, y);
    if (r < best.r) best = {x, y, r};
    x += (p[0] - x) / (k + 2), y += (p[1] - y) / (k + 2);
  }
  return {x: round(best.x * 4) / 4, y: round(best.y * 4) / 4, r: ceil(best.r * 4 + 1) / 4};
}
// What a block outside has on it.
function outdoors(i, j, from) {
  const luck = dice(`${i + from},${j + from} what`);
  return luck < .11 ? 'solar' : luck < .19 ? 'pad' : luck < .24 ? 'ear' : luck < .31 ? 'dig' : luck < .36 ? 'drill' : luck < .47 ? 'works' : luck < .72 ? 'crater' : 'rocks';
}
const WORKS = ['luna-low-vault', 'luna-low-tanks', 'luna-low-power', 'luna-low-homes', 'luna-low-lab', 'luna-low-tanks'], INNER = ['luna-low-green', 'luna-low-homes', 'luna-low-green', 'luna-low-lab', 'luna-low-vault'];

// Everything that's worked out once for a city that hasn't changed: its dome, what's on each block, what stands outside, and the picture of the ground.
let last = null;
function layout(plan) {
  if (last?.plan === plan) return last;
  const {n, used, from} = plan, dome = over(plan), {x: X, y: Y, r: R} = dome, key = [n, from, X, Y, R, ...[...used].sort()].join(' ');
  if (last?.key === key) return last.plan = plan, last;
  const off = (x, y) => hypot(x - X, y - Y), left = (x, y) => { const t = cap((R + FAR - off(x, y)) / (FAR - NEAR), 0, 1); return t * t * (3 - 2 * t); };
  const [stop] = metro.station(n), track = n * PITCH + .5, chord = y => sqrt(max(0, R * R - (y - Y) ** 2)), reach = ceil((R + FAR) / PITCH) + 1, [ci, cj] = [floor(X / PITCH), floor(Y / PITCH)];
  // The blocks under the dome. One that's only partly in there has beds and trees, as has all that's left between the ways and the foot of the dome.
  const yards = new Map(), camps = [], kinds = new Map();
  const lane = j => j * PITCH + WAY, gate = lane(round((Y - WAY) / PITCH));  // the way that the rovers' locks are at the ends of
  const locks = [{x: X + chord(gate) - .7, y: gate, way: 1}, {x: X - chord(gate) + .7, y: gate, way: -1}], rails = [X - chord(track) + .5, X + chord(track) - .5];
  // Tracks of rovers: from both locks away over the dust.
  const line = pts => { const out = []; for (let k = 1; k < pts.length; k++) { const [p, q] = [pts[k - 1], pts[k]], d = hypot(q[0] - p[0], q[1] - p[1]); for (let t = 0; t < d; t += .25) out.push([p[0] + (q[0] - p[0]) * t / d, p[1] + (q[1] - p[1]) * t / d]); } for (let m = 0; m < 30; m++) for (let k = 1; k < out.length - 1; k++) out[k] = [0, 1].map(c => (out[k - 1][c] + out[k][c] * 2 + out[k + 1][c]) / 4); return out; };
  const [a, b] = locks, S = R * .72, roads = [
    line([[a.x, a.y], [a.x + 5, a.y], [a.x + 7.5, a.y - 3], [X + S + 7, Y - S - 1], [X + S + 3, Y - S - 12], [X + S + 6, Y - R - FAR]]), line([[a.x, a.y], [a.x + 6, a.y], [a.x + 10, a.y + 2.5], [a.x + 26, a.y + 4]]),
    line([[b.x, b.y], [b.x - 5, b.y], [b.x - 7, b.y - 3], [X - S - 5, Y - S - 5], [X - S + 4, Y - R - 12], [X - 4, Y - R - FAR]]), line([[b.x, b.y], [b.x - 6, b.y], [b.x - 9, b.y + 3], [b.x - 24, b.y + 2]])];
  const byroad = (x, y) => min(...roads.flatMap(way => way.filter((_, k) => k % 6 === 0).map(p => hypot(p[0] - x, p[1] - y))));
  for (let i = ci - reach; i <= ci + reach; i++) for (let j = cj - reach; j <= cj + reach; j++) {
    const x = middle(i), y = middle(j), d = off(x, y), roll = k => dice(`${i + from},${j + from} ${k}`);
    if (d < R + 3.4) {
      if (d > R + 1) continue;
      const luck = roll('kind'), whole = [-2.5, 2.5].every(u => [-2.5, 2.5].every(v => off(x + u, y + v) < R - 2.1)), beside = j === n;  // next to the metro nothing tall may stand
      const kind = used.has(`${i},${j}`) ? 'home' : beside && abs(i - stop) < 1 ? 'stop' : !whole ? 'edge' : beside ? (luck < .6 ? 'green' : 'square') : luck < .26 ? 'green' : luck < .46 ? 'square' : luck < .76 ? 'farm' : 'low';
      yards.set(`${i},${j}`, {i, j, x, y, kind, roll});
      continue;
    }
    if (left(x, y) < .06 || abs(y - track) < 3.4 || byroad(x, y) < 3) continue;
    const what = outdoors(i, j, from), twice = [[i - 1, j], [i, j - 1], [i - 1, j - 1], [i + 1, j - 1]].some(p => outdoors(...p, from) === what), kind = what !== 'crater' && twice ? 'rocks' : what;  // no two of a kind side by side
    camps.push({i, j, kind, x: x + (roll('x') - .5) * .8, y: y + (roll('y') - .5) * .8, roll, left: left(x, y)});
  }
  // One of the places behind the dome is where the rocket leaves from.
  const rocket = camps.filter(p => p.kind !== 'crater' && p.x + p.y < X + Y).sort((p, q) => abs(off(p.x, p.y) - R - 7) + abs(p.x - p.y - X + Y) * .1 - abs(off(q.x, q.y) - R - 7) - abs(q.x - q.y - X + Y) * .1)[0] ?? null;
  if (rocket) rocket.kind = 'rocket';
  return last = {key, plan, dome, off, left, chord, yards, camps, rocket, roads, locks, rails, track, stop, ground: null, life: last?.life ?? null};
}
// Which of the ways between the blocks carts drive on. The others are for walking, with beds along them.
const carts = (k, from, side) => dice(`way ${k + from} ${side}`) < .55;

// ---------- the ground, as one picture ----------

const [PAVE, SLAB, SEAM, CURB, FOOT, LINE, BED, LEAF, SOIL, WARN, WATER, SHADE, LIME, FRUIT, LAID] = [0xaaacba, 0xb7b9c5, 0x9597a8, 0xdadbe3, 0x4a4b60, 0x7fe3ea, 0x36703c, 0x5d9a48, 0x4a4450, 0xe07a34, 0x5fb4d6, 0x1a1826, 0x86b954, 0xe8923c, 0x8b8da0].map(h => (0xff000000 | (h & 255) << 16 | h & 0xff00 | h >> 16) >>> 0);
function paint(all, plan, [l, t, r, b], [left, top]) {
  const {from} = plan, {dome: {x: X, y: Y, r: R}, yards, camps, roads, off} = all, W = r - l, H = b - t, sheet = sheetOf(W, H), c = pen(sheet), x0 = l - left, y0 = t - top, at = from * PITCH;  // the spot of the picture's corner, counted from tile 0, 0
  // The dust, in dots of two by two.
  const w = ceil(W / 2), h = ceil(H / 2), small = sheetOf(w, h), k = pen(small), image = k.createImageData(w, h), d = new Uint32Array(image.data.buffer), noise = patches(), sea = hills('seas', 15), tone = hills('tone', 5), swell = hills('hills', 6.5);
  const inks = DUST.map(([r, g, b]) => (0xff000000 | b << 16 | g << 8 | r) >>> 0), STEP = 8, cols = ceil(w / STEP) + 2, coarse = new Float32Array(cols * (ceil(h / STEP) + 2));
  const world = (i, j) => { const u = (x0 + i * 2) / 16, v = (y0 + j * 2) / 8; return [(u + v) / 2, (v - u) / 2]; };
  for (let q = 0; q < coarse.length; q++) {  // worked out for every eighth dot, and in between as they lie
    const [x, y] = world((q % cols) * STEP, floor(q / cols) * STEP), rough = cap((sea(x + at, y + at) - .4) / .12, 0, 1);
    coarse[q] = 1.5 + rough * .9 + (tone(x + at, y + at) - .5) * 1.6 + (swell(x + at - .6, y + at + .3) - swell(x + at + .6, y + at - .3)) * 5;
  }
  for (let j = 0, m = 0; j < h; j++) for (let i = 0; i < w; i++, m++) {
    const q = (j >> 3) * cols + (i >> 3), f = (i & 7) / 8, g = (j & 7) / 8, slow = noise[tiled(i + from * 16, j + from * 8)];
    d[m] = inks[cap(floor((coarse[q] * (1 - f) + coarse[q + 1] * f) * (1 - g) + (coarse[q + cols] * (1 - f) + coarse[q + cols + 1] * f) * g + (slow - .5) * .7 + (BAYER[(j & 3) * 4 + (i & 3)] - .5) * .34 + .5), 0, 6)];
  }
  k.putImageData(image, 0, 0);
  c.imageSmoothingEnabled = false, c.drawImage(small, 0, 0, w * 2, h * 2);
  const on = (x, y) => { const [u, v] = spot(x, y); return [u - x0, v - y0]; };

  // Craters: large ones on blocks of their own, small ones wherever there's room.
  const roadside = roads.flatMap(line => line.filter((_, k) => k % 3 === 0)), clearOf = (x, y, more) => off(x, y) > R + 1.2 + more && !roadside.some(p => hypot(p[0] - x, p[1] - y) < more + .6);
  const crater = (x, y, size, kind) => { const img = pit(size, kind), [u, v] = on(x, y); c.drawImage(img, round((u - img.width / 2) / 2) * 2, round((v - img.height / 2) / 2) * 2); };
  for (const p of camps) if (p.kind === 'crater') crater(p.x, p.y, 20 + floor(p.roll('size') * 12), floor(p.roll('look') * 8));
  const had = camps.filter(p => p.kind !== 'rocks').map(p => [p.x, p.y, 2.9]), out = R + FAR;
  for (let i = floor((X - out) / 2.6); i * 2.6 < X + out; i++) for (let j = floor((Y - out) / 2.6); j * 2.6 < Y + out; j++) {
    const roll = m => dice(`pit ${round(i + at / 2.6)} ${round(j + at / 2.6)} ${m}`), x = (i + roll('x')) * 2.6, y = (j + roll('y')) * 2.6, d = off(x, y);
    if (d < R || d > out) continue;
    const luck = roll('size'), size = luck < .5 ? 3 : luck < .8 ? 4 + floor(roll('s') * 4) : luck < .95 ? 8 + floor(roll('s') * 5) : 14 + floor(roll('s') * 6), wide = size / 11.3;
    if (roll('is') > .62 || !clearOf(x, y, wide) || had.some(p => hypot(p[0] - x, p[1] - y) < p[2] + wide + .2)) continue;
    had.push([x, y, wide]), crater(x, y, size, floor(roll('look') * 8));
  }
  const dot = (x, y, ink, a) => { const [u, v] = on(x, y); c.globalAlpha = a, c.fillStyle = ink, c.fillRect(round(u / 2) * 2, round(v / 2) * 2, 2, 2); };
  for (const line of roads) for (let k = 1; k < line.length - 1; k++) {  // the tracks of rovers
    if (off(...line[k]) < R) continue;
    const [p, q] = [line[k - 1], line[k + 1]], l = hypot(q[0] - p[0], q[1] - p[1]) || 1, s = [(p[1] - q[1]) / l, (q[0] - p[0]) / l];
    for (const w of [-.24, .24]) for (const f of [0, .12]) dot(line[k][0] + s[0] * w + (q[0] - p[0]) / l * f, line[k][1] + s[1] * w + (q[1] - p[1]) / l * f, k % 3 ? '#2c2a3a' : '#c9c7d2', k % 3 ? .42 : .25);
  }
  for (const p of camps) {
    const [u, v] = on(p.x, p.y);
    if (p.kind === 'pad' || p.kind === 'rocket') pad(c, u, v, 1);
    else if (p.kind !== 'crater' && p.kind !== 'rocks') for (let k = 0; k < 420; k++) { const a = p.roll(`a${k}`) * 6.28, d = sqrt(p.roll(`d${k}`)) * 2.7; dot(p.x + cos(a) * d, p.y + sin(a) * d, k % 3 ? '#8b899a' : '#615f72', .5); }
    for (const [name, x, y] of standing(p)) { const [u, v] = on(x + .5, y + .5); shadow(c, u, v, name, .9); }
  }
  c.globalAlpha = 1;

  // The floor under the dome, dot for dot, and the shadow of its foot on the dust.
  const [mx, my] = on(X, Y).map(round), wide = ceil((R + 1.5) * WIDE) + 40, box = [max(0, mx - wide), max(0, my - (wide >> 1))], BW = min(W, mx + wide) - box[0], BH = min(H, my + (wide >> 1) + 20) - box[1], full = c.getImageData(...box, BW, BH), px = new Uint32Array(full.data.buffer), half = R * WIDE;
  const row = new Map(), ways = (k, side) => { const id = k * 2 + side; if (!row.has(id)) row.set(id, carts(k, from, side)); return row.get(id); };
  const rows = (v, ink) => floor(v * 5) & 1 ? ink : SOIL;
  // A way `e` tiles from its middle, `t` along it.
  const lane = (e, t, drive) => {
    const a = abs(e);
    if (drive) return a > .94 ? CURB : a > .74 && a < .82 ? (floor(t * 3) % 3 ? LINE : LAID) : a < .045 && floor(t * 1.5) & 1 ? WARN : LAID;
    return a > .94 || a > .52 && a < .58 ? CURB : a > .58 ? (floor(t * 5) & 1 ? (floor(t * 1.4) & 1 ? BED : LEAF) : SOIL) : a > .4 && a < .46 && floor(t * 3) % 3 ? LINE : null;
  };
  // Beds in rings round the middle of the dome, with paths between them, as on the map.
  const beds = (x, y, d) => {
    const ring = d / 1.3, part = max(3, round(d * 1.5)), a = atan2(y, x) / 2 / PI * part + floor(ring) * .37, across = (ring - floor(ring)) * 1.3, along = (a - floor(a)) * 2 * PI * d / part;
    if (across < .3 || along < .3) return null;
    if (across < .37 || along < .37 || across > 1.24) return CURB;
    const kind = (floor(ring) * 5 + floor(a) * 3) % 7;
    return floor(across * 6.5) & 1 ? SOIL : kind < 3 ? BED : kind < 5 ? LEAF : kind === 5 ? LIME : (floor(along * 5) + floor(across * 3)) % 4 ? BED : FRUIT;
  };
  const yard = (p, x, y, d) => {  // `x`, `y` from the middle of the block
    const a = max(abs(x), abs(y)), e = min(abs(x), abs(y)), f = hypot(x, y), g = atan2(y, x);
    if (p.kind === 'home') {  // the building has a step round it, a way in on every side, and beds on both sides of those
      if (a < 1.72) return a > 1.62 ? CURB : PAVE;
      if (e < .5) return e > .4 ? CURB : a > 1.8 && a < 1.98 ? (floor((x - y) * 7) & 1 ? WARN : FOOT) : null;
      if (a > 1.88 && a < 2.42 && e > .62 && e < 2.42) return a < 1.94 || a > 2.36 || e < .68 || e > 2.36 ? CURB : rows(a * 1.4 + .1, floor(e * 9) % 3 ? BED : LEAF);
      return null;
    }
    if (p.kind === 'green') {
      const part = (g + PI) / (PI / 4), gap = abs(part - round(part)) * PI / 4 * f < .13;
      if (f < 1.35) return gap ? null : f > 1.25 || f < .32 ? CURB : rows(f * 1.3, floor(part) & 1 ? BED : LEAF);
      return f > 1.85 && a < 2.4 && e > .3 ? (f < 1.92 || a > 2.33 || e < .37 ? CURB : rows(f * 1.2, floor(part) % 3 ? LEAF : BED)) : null;
    }
    if (p.kind === 'square') {
      if (f < 1.02) return f > .88 ? CURB : floor(f * 9 + g) % 3 ? WATER : LINE;
      if (f > 1.14 && f < 1.24) return LINE;
      return f > 1.75 && a < 2.4 && e > .5 ? (f < 1.82 || a > 2.33 || e < .57 ? CURB : floor(g * 14) % 3 ? BED : LEAF) : null;
    }
    if (p.kind === 'farm') {  // rows and rows, under two vaults of glass
      const v = abs(abs(y) - 1.22);
      return v < 1 && abs(x) < 2.4 ? (v > .93 || abs(x) > 2.33 ? CURB : v < .1 ? SLAB : floor(v * 7.4) & 1 ? SOIL : (floor(x * 5) + 40) % 5 === 4 ? SOIL : y > 0 ? (floor(x * 9 + v * 30) % 5 ? BED : FRUIT) : floor(v * 7.4) & 2 ? LIME : LEAF) : null;
    }
    if (p.kind === 'low') return a < 1.7 ? a > 1.6 ? CURB : PAVE : a > 1.95 && a < 2.4 && e > .5 ? (a < 2.02 || a > 2.33 || e < .57 ? CURB : rows(a * 1.4 + .1, LEAF)) : null;
    return null;
  };
  for (let j = 0, k = 0; j < BH; j++) for (let i = 0; i < BW; i++, k++) {
    const u = (i + box[0] - mx + .5) / 16, v = (j + box[1] - my + .5) / 8, x = (u + v) / 2, y = (v - u) / 2, d = hypot(x, y);
    if (d > R) {
      const e = d - R, f = hypot(i + box[0] - mx - 20, (j + box[1] - my - 9) * 2) / half;
      if (e < .3 || (e < .9 || f < 1) && BAYER[(j >> 1 & 3) * 4 + (i >> 1 & 3)] < (e < .9 ? 1 - e * .6 : .62)) px[k] = SHADE;
      continue;
    }
    const wx = x + X, wy = y + Y, bi = floor(wx / PITCH), bj = floor(wy / PITCH), p = yards.get(`${bi},${bj}`), lx = wx - bi * PITCH, ly = wy - bj * PITCH, inX = lx >= 5, inY = ly >= 5;
    let ink = null;
    if (d > R - 1.75) ink = d > R - .5 ? FOOT : d > R - .62 ? LINE : d < R - 1.68 ? CURB : null;  // a walk all round, by the glass
    else if (inX && inY) ink = max(abs(lx - WAY), abs(ly - WAY)) > .94 ? CURB : abs(hypot(lx - WAY, ly - WAY) - .55) < .05 ? LINE : null;
    else if (inX) ink = lane(lx - WAY, wy, ways(bi, 0));
    else if (inY) ink = lane(ly - WAY, wx, ways(bj, 1));
    else if (!p || p.kind === 'edge') ink = beds(x, y, d);
    else ink = yard(p, lx - 2.5, ly - 2.5, d);
    px[k] = ink ?? (abs(wx - round(wx)) < .035 || abs(wy - round(wy)) < .035 ? SEAM : (floor(wx) + floor(wy)) & 1 ? SLAB : PAVE);
  }
  c.putImageData(full, ...box);

  // Far out it goes into the dark, and there are stars.
  const reach = (R + FAR) * WIDE, haze = c.createRadialGradient(mx, 0, 0, mx, 0, reach);
  for (let f = 0; f <= 1.001; f += .04) haze.addColorStop(min(1, f), `rgba(0,0,0,${1 - all.left(X + f * (R + FAR), Y)})`);
  c.save(), c.globalCompositeOperation = 'destination-out', c.translate(0, my), c.scale(1, .5), c.fillStyle = haze, c.fillRect(0, -my * 2, W, H * 2), c.restore();
  c.globalCompositeOperation = 'destination-over';
  for (let k = 0; k < W * H / 5200; k++) { const u = dice(`star ${k} u`) * W, v = dice(`star ${k} v`) * H, luck = dice(`star ${k}`); if (hypot(u - mx, (v - my) * 2) > reach * .84) c.fillStyle = luck < .12 ? '#ffffff' : luck < .4 ? '#b9b7cc' : '#6d6b84', c.fillRect(floor(u / 2) * 2, floor(v / 2) * 2, 2, 2); }
  c.globalCompositeOperation = 'source-over';
  return sheet;
}

// What stands on a block outside, as [sprite, x, y].
function standing(p) {
  const r = p.roll;
  if (p.kind === 'works') return [[WORKS[floor(r('which') * WORKS.length)], p.x - 1.5, p.y - 1.5], ...r('more') < .5 ? [['luna-crates', p.x + 1.4, p.y - .6]] : [['luna-mast', p.x - .6, p.y + 1.7]]];
  if (FURNISH[p.kind]) return FURNISH[p.kind](p).map(([name, x, y]) => [name, p.x + x, p.y + y]);
  const out = [];
  for (let k = 0; k < (p.kind === 'crater' ? 3 : 5); k++) if (r(`rock ${k}`) < .6) { const a = r(`a ${k}`) * 6.28, d = p.kind === 'crater' ? 2.9 : 1 + r(`d ${k}`) * 2, luck = r(`k ${k}`); out.push([`luna-rock-${luck < .35 ? 2 : luck < .6 ? 5 : luck < .75 ? 0 : luck < .88 ? 1 : luck < .95 ? 3 : 4}`, p.x + cos(a) * d - .5, p.y + sin(a) * d - .5]); }
  return out;
}

// ---------- what stands ----------

// What's drawn after what. Under the dome it goes by x + y, as in every city. The back of the glass is before all that, and its front after it and after the metro,
// which has orders of its own from 9000 on. What's outside is either behind all of the dome or in front of it.
const BACK = -500, FRONT = 9500, OUTER = 1000;  // the metro's orders are OUTER higher outside
const outside = ({dome: {x: X, y: Y}}, x, y) => x + y + (x + y > X + Y ? 11000 : -1000);
function under(s, plan, all) {
  const {x: X, y: Y, r: R} = all.dome, {from} = plan, figure = ({img, ax, ay}, x, y, order, z = 0, more = {}) => s.things.push({img, ax, ay, x, y, z, order, ...more});
  const put = (name, x, y) => Object.assign(s.put(name, x - .5, y - .5, {solid: false, z: 0}), {order: x + y});
  const {back, front} = glass(round(R * WIDE / 2), {pull: PULL, ribs: R > 17 ? 16 : 12, wide: 1.05, beams: [.4, .74], size: 2, hub: .45});
  figure(back, X, Y, BACK), figure(front, X, Y, FRONT);
  const tree = (roll, k) => `luna-tree-${floor(roll(`tree ${k}`) * 3)}`;
  for (const p of all.yards.values()) {
    const {x, y, kind, roll, i, j} = p;
    if (kind === 'home') for (const [u, v] of [[-2.15, -2.15], [2.15, -2.15], [-2.15, 2.15], [2.15, 2.15], [-2.15, 1.1], [1.1, -2.15]]) { if (roll(`is ${u} ${v}`) < .7) put(u + v > 3 ? 'luna-bed' : tree(roll, u * 9 + v), x + u, y + v); }
    if (kind === 'green') for (let k = 0; k < 8; k++) { const a = k * PI / 4 + .39, d = k % 2 ? .8 : 2.3; if (roll(`t${k}`) < .85) put(tree(roll, k), x + cos(a) * d, y + sin(a) * d); }
    if (kind === 'square') { put('luna-pool', x, y); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; put(k % 2 ? tree(roll, k) : 'luna-bed', x + cos(a) * 2.3, y + sin(a) * 2.3); } }
    if (kind === 'low') { s.put(INNER[floor(roll('which') * INNER.length)], x - 1.5, y - 1.5, {solid: false, z: 0}); for (const [u, v] of [[-2.15, -2.15], [2.15, -2.15], [-2.15, 2.15]]) put(tree(roll, u * 9 + v), x + u, y + v); }
    if (kind === 'farm') for (const v of [-1.22, 1.22]) { const {back, front} = tube('x', 4.7, {half: .98, high: 17, hoop: 1.17, ends: [false, false], rail: false}); figure(back, x - 2.35, y + v, x + y + v - 2.6), figure(front, x - 2.35, y + v, x + y + v + 2.6); }
    for (let k = 0; k < 9; k++) {  // trees in the beds between the last blocks and the glass
      const u = (k % 3 - 1) * 1.7 + (roll(`u${k}`) - .5) * .8, v = (floor(k / 3) - 1) * 1.7 + (roll(`v${k}`) - .5) * .8;
      if (kind === 'edge' && all.off(x + u, y + v) < R - 2.4 && roll(`e${k}`) < .3 && !(j === plan.n && v < -.6)) put(roll(`b${k}`) < .2 ? 'luna-bed' : tree(roll, k), x + u, y + v);
    }
  }
  for (const p of all.camps) for (const [name, x, y] of standing(p)) Object.assign(s.put(name, x, y, {solid: false, z: 0}), {order: outside(all, x + .5, y + .5) + 1, moves: true, fade: all.left(x, y)});
  // The locks that rovers go through, a drum of steel through the foot of the dome each, with a door at its outer end.
  for (const {x, y, way} of all.locks) {
    const long = 3.4, {back, front} = tube('x', long, {half: 1, high: 25, hoop: .85, ends: [true, true], solid: true, door: way > 0, rail: false}), order = way > 0 ? FRONT : BACK;
    figure(back, x - long / 2, y, order + 1), figure(front, x - long / 2, y, order + 2);
  }
}

// The metro: open under the dome, in a tube of glass outside, and between the two through a lock high up in the foot of the dome.
const rail = hung => part => ['car', 'front', 'back'].includes(part) && hung ? `lunamag-${part}` : `lunarail-${part}`;
function overhead(s, plan, all) {
  const {n, hung} = plan, {track: y, rails: [a, b], dome: {x: X, r: R}} = all, LONG = 3, DRUM = 3.4, had = s.things.length;
  metro.build(s, n, rail(hung), false);
  for (const t of s.things.slice(had)) { t.fade = min(t.fade, all.left(t.x + .5, y)); if (t.x + .5 < a || t.x + .5 > b) t.order += OUTER; }
  const put = ({img, ax, ay}, x, order, fade = 1) => s.things.push({img, ax, ay, x, y, z: 26, order, moves: true, fade});
  for (const [from, way, end] of [[a - DRUM / 2 + .1, -1, X - R - FAR], [b + DRUM / 2 - .1, 1, X + R + FAR]]) for (let d = 0; d < abs(end - from); d += LONG) {
    const x = way > 0 ? from + d : from - d - LONG, fade = min(all.left(x + LONG / 2, y), clear(n, x + LONG / 2, y)), {back, front} = tube('x', LONG, {half: .54, high: 21, hoop: 1.5, ends: [false, false], rail: false});
    if (fade > .02) put(back, x, 9150 + OUTER + x * .01, fade), put(front, x, 9280 + OUTER + x * .01, fade);
  }
  const {back, front} = tube('x', DRUM, {half: .8, high: 29, hoop: .85, ends: [true, true], solid: true, rail: false});
  for (const x of [a, b]) put(back, x - DRUM / 2, 9190), put(front, x - DRUM / 2, 9290 + OUTER);
}

// ---------- what moves ----------

// People and carts on the ways between the blocks. At every crossing the dice say where they go next.
class Life {
  constructor(all, plan) {
    const {dome: {r: R}, off} = all, {from} = plan, nodes = new Map();
    Object.assign(this, {all, trips: 0, nodes});
    for (const {i, j} of all.yards.values()) { const x = i * PITCH + WAY, y = j * PITCH + WAY; if (off(x, y) < R - 2.4) nodes.set(`${i},${j}`, {i, j, x, y, ways: []}); }
    for (const p of nodes.values()) for (const [a, u, v] of [[0, 1, 0], [1, 0, 1], [2, -1, 0], [3, 0, -1]]) { const to = nodes.get(`${p.i + u},${p.j + v}`); if (to) p.ways.push({a, to, drive: a % 2 ? carts(p.i, from, 0) : carts(p.j, from, 1)}); }
    const some = [...nodes.values()].filter(p => p.ways.length);
    this.those = some.length ? Array.from({length: min(110, some.length * 5)}, (_, k) => {
      const p = some[k * 7 % some.length], cart = k % 5 === 4 && p.ways.some(w => w.drive), q = {k, cart, who: k % 4, pace: cart ? 1.3 : .5 + dice(`pace ${k}`) * .25, wait: 0, side: cart ? .4 : .66 - k % 3 * .16};
      q.next = this.choose(q, p, null), this.leave(q, p), q.d = dice(`from ${k}`) * q.long;
      return q;
    }) : [];
  }
  choose(q, p, came) {  // which way on from `p`: not back, if there's another
    const all = q.cart && p.ways.some(w => w.drive) ? p.ways.filter(w => w.drive) : p.ways, on = all.filter(w => came === null || w.a !== (came + 2) % 4), of = on.length ? on : all;
    return of[floor(dice(`${q.k} ${++this.trips}`) * of.length)];
  }
  leave(q, p) {  // off to the next crossing, on the right of the way. Where it turns, it does so at the corner
    const {a, to} = q.next, was = q.a ?? a, next = this.choose(q, to, a), dir = a => [round(cos(a * PI / 2)), round(sin(a * PI / 2))], [c, s] = dir(a), corner = (p, a, b) => { const [u, v] = dir(a), [w, z] = dir(b), turned = (b - a) % 2; return [p.x + (turned ? -v - z : -z) * q.side, p.y + (turned ? u + w : w) * q.side]; };
    const start = corner(p, was, a), end = corner(to, a, next.a), back = (was + 2) % 4 === a ? [[p.x - dir(was)[1] * q.side, p.y + dir(was)[0] * q.side]] : [], pts = [...back, start, end].map(v => [...v]);
    let long = 0;
    for (const [k, v] of pts.entries()) v[2] = k ? long += hypot(v[0] - pts[k - 1][0], v[1] - pts[k - 1][1]) : 0;
    Object.assign(q, {pts, long, d: 0, a, to, next, turn: atan2(s, c)});
  }
  step(dt) {
    for (const q of this.those) {
      if (q.wait > 0) { q.wait -= dt; continue; }
      q.d += dt * q.pace;
      if (q.d >= q.long) { this.leave(q, q.to); if (dice(`stop ${this.trips}`) < .22) q.wait = 1 + dice(`long ${this.trips}`) * 5; }
    }
  }
  moving(clock) {
    return this.those.map(q => {
      const k = q.pts.length > 2 && q.d < q.pts[1][2] ? 1 : q.pts.length - 1, [a, b] = [q.pts[k - 1], q.pts[k]], f = cap((q.d - a[2]) / (b[2] - a[2] || 1), 0, 1), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      if (q.cart) return {...CARTS[q.k % CARTS.length](q.turn), x, y, z: 0, order: x + y, moves: true, fade: 1};
      return {name: `luna-crew-${q.who}-${q.wait > 0 ? 0 : floor(clock * 5 + q.k) % 2}`, x: x - .5, y: y - .5, z: 0, order: x + y, moves: true, fade: 1};
    });
  }
}
// Rovers and trucks on their tracks, astronauts by whatever they work on, and a rocket.
export const FLAMES = [0, 1, 2].map(n => () => { const img = sheetOf(12, 26), c = img.getContext('2d'); for (const [w, h, ink] of [[10, 13 + n * 4, '#e07a34'], [6, 10 + n * 3, '#ffd58a'], [3, 6 + n * 2, '#ffffff']]) for (let y = 0; y < h; y++) { const q = max(1, w * (1 - y / h)); c.fillStyle = ink, c.fillRect(floor(6 - q / 2), y, floor(q), 1); } return {img, ax: 6, ay: 0}; });
const puff = n => { const R = 14 + n * 9, img = sheetOf(2 * R, R + 2), c = img.getContext('2d'); for (let k = 0; k < 90; k++) { const a = k * 2.4, d = R * (.62 + .36 * ((k * 37 % 90) / 90)); c.fillStyle = k % 3 ? '#a3a1af' : '#dedce1', c.fillRect(floor((R + cos(a) * d) / 2) * 2, floor((R / 2 + sin(a) * d / 2) / 2) * 2, 4 - (n > 3) * 2, 2); } return {img, ax: R, ay: R / 2}; };
let art = null;  // made when they're first needed, as a worker loads this file as well
// The rocket at x, y: it stands on its pad, leaves, and comes back.
export function height(clock) {  // how high it is, and whether its fire burns
  const k = (clock + 20) % 110;
  return [k < 50 ? 0 : k < 64 ? (k - 50) ** 2 * 3.1 : k < 90 ? 9999 : k < 104 ? (104 - k) ** 2 * 3.1 : 0, k > 47.5 && k < 64 || k > 89 && k < 104.4];
}
export function launch({x, y}, z, clock) {
  art ??= {flames: FLAMES.map(f => f()), puffs: [0, 1, 2, 3, 4, 5].map(puff)};
  const [up, lit] = height(clock);
  if (up >= 620) return [];
  const fade = min(1, (620 - up) / 160), over = up > 6 ? 60 : 0, out = [{name: 'luna-rocket', x: x - 1, y: y - 1, z: z + up, order: x + y + 2 + over, moves: true, fade}];
  if (lit) out.push({...art.flames[floor(clock * 14) % 3], x, y, z: z + up + 1, order: x + y + 2.01 + over, moves: true, fade});
  if (lit && up < 90) { const n = floor(clock * 9) % 6; for (const q of [n, (n + 3) % 6]) out.push({...art.puffs[q], x, y, z: z - 2, order: x + y - 3, moves: true, fade: (1 - up / 90) * (1 - q / 7)}); }
  return out;
}
// Astronauts round {x, y, z}: they walk a bit, stand and look, and walk on, in long low hops.
export function stroll({x, y, z = 0, far, who, from, way}, clock) {
  const k = (clock + from) / 9, n = floor(k), f = min(1, (k - n) * 2.2), a = way + n * 2.4, b = a + 2.4, px = cos(a) * far + (cos(b) - cos(a)) * far * f, py = sin(a) * far + (sin(b) - sin(a)) * far * f, hop = f < 1 ? abs(sin((clock + from) * 3.4)) * 3 : 0;
  return {name: `luna-suit-${who}-${f < 1 ? floor((clock + from) * 3.4 / PI) & 1 : 0}`, x: x + px - .5, y: y + py - .5, z: z + hop, order: x + y + px + py, moves: true, fade: 1, way: atan2(sin(b) - sin(a), cos(b) - cos(a))};
}
// Someone who drives along `line` and back, with a stop at both ends: [x, y, way].
export function drive({line, step = .2, from, pace, wait}, clock) {
  const last = line.length - 1.01, go = last * step / pace, k = (clock + from) % (2 * (go + wait)), back = k > go + wait, f = min(1, (back ? k - go - wait : k) / go), soft = f < .5 ? 2 * f * f : 1 - 2 * (1 - f) ** 2, e = f * .7 + soft * .3;
  const u = (back ? 1 - e : e) * last, N = line.length - 1, n = min(N - 1, floor(u)), g = u - n, [a, b] = line[n], [c, d] = line[n + 1], p = line[max(0, n - 3)], q = line[min(N, n + 4)], way = atan2(q[1] - p[1], q[0] - p[0]) + (back ? PI : 0);
  return [a + (c - a) * g - sin(way) * .22, b + (d - b) * g + cos(way) * .22, way];
}

// ---------- all of it ----------

let train = null;  // kept when the city is drawn again, so nothing jumps
export function ground(s, plan) {
  const {n, hung, biome} = plan, all = layout(plan), {dome: {x: X, y: Y, r: R}, left} = all;
  // Room for the whole dome, and then as much dust round it as there's light.
  const [u, v] = spot(X, Y), wide = R * WIDE, mx = s.left + u, my = s.top + v, more = (...all) => all.map(k => max(0, ceil(k)));
  plan.widen(...more(wide + 40 - mx, wide * .78 + 26 - my, mx + wide + 40 - s.w, my + wide / 2 + 52 - s.h));
  const [cx, cy, far] = [round(s.left + u), round(s.top + v), ceil((R + FAR) * WIDE)];
  s.bounds = [cx - far, cy - (far >> 1), cx + far, cy + (far >> 1)], s.fade = {x: cx, y: cy, r: far, at: f => left(X + f * (R + FAR), Y)};
  all.ground ||= paint(all, plan, s.bounds, [s.left, s.top]);
  all.ground.reach = s.bounds, s.backdrop = all.ground;
  under(s, plan, all), overhead(s, plan, all);
  if (train?.n !== n || train.biome !== biome) train = Object.assign(new metro.Metro(n), {biome});
  if (all.life?.all !== all) all.life = new Life(all, plan);
  const {life, rails: [a, b]} = all, trucks = all.roads.flatMap((line, k) => (k % 2 ? [truck] : [rover, truck, rover]).map((what, m) => ({line, step: .25, what, from: dice(`truck ${k} ${m}`) * 300, pace: .6 + dice(`fast ${k} ${m}`) * .3, wait: 7})));
  const suits = all.camps.filter(p => ['pad', 'solar', 'dig', 'drill', 'ear', 'works'].includes(p.kind) && p.left > .3).flatMap((p, k) => Array.from({length: 1 + k % 2}, (_, m) => ({x: p.x, y: p.y, far: 2 + dice(`far ${k} ${m}`) * .5, who: (k + m) % 4, from: dice(`suit ${k} ${m}`) * 99, way: k + m * 2, left: p.left})));
  return {
    step(dt) { life.step(dt), train.step(dt); },
    moving() {
      const out = life.moving(s.clock);
      for (const t of trucks) { const [x, y, way] = drive(t, s.clock), fade = left(x, y) * cap((all.off(x, y) - R - 1.1) / .7, 0, 1); if (fade > .02) out.push({...t.what(way), x, y, z: 0, order: outside(all, x, y), moves: true, fade}); }
      for (const q of suits) { const p = stroll(q, s.clock); out.push({...p, order: outside(all, p.x + .5, p.y + .5) + 1, fade: q.left}); }
      if (all.rocket) out.push(...launch(all.rocket, 0, s.clock).map(o => ({...o, order: o.order - 1000, fade: o.fade * all.rocket.left})));
      metro.show(train, s.clock, (name, x, y, z, order, fade) => out.push({name, x, y, z, order: order + (order < 9400 && (x + 1.15 < a || x + 1.15 > b) ? OUTER : 0), moves: true, fade: min(fade, left(x + 1, y))}), rail(hung), 'luna-crew', false);
      return out;
    },
  };
}
// Two buildings of one chat are joined by a bridge high up, from wall to wall. It comes in two halves.
export function bridge(s, {plot, stand, base}, {group, a, b, floors}) {
  const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [x, y] = plot(i, j), way = a[0] === b[0] ? 'y' : 'x', c = middle(i) + middle(j), looks = ['on', 'on2', 'on3'];
  const levels = floors.length > 3 ? [0, 2] : [0];
  for (const f of levels) for (const half of [0, 1]) {
    const look = looks.includes(floors[f]) ? 'on' : floors[f], name = `luna-bridge-${way}-${look}-${half}`, d = 3 + half * 2;
    Object.assign(stand(name, x + (way === 'x' ? d : 1), y + (way === 'x' ? 1 : d), base + 1 + f * 11), {group, order: c + (half ? 4.6 : 2.4) + f * .001, dark: `luna-bridge-${way}-off-${half}`});
  }
}
