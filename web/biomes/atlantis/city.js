// The city under the sea, close by: every building stands on a stage of iron high over the sea floor, and tunnels of glass join them all.
import {dice} from '../../dice.js';
import {BAYER, hills, pen, rgb, sheetOf} from '../../ground.js';
import * as metro from '../../metro.js';
import {PITCH, clear} from '../../traffic.js';
import {facing} from '../../voxel.js';
import meadow from '../meadow/city.js';
import {over, pipe} from './glass.js';
import {beams, bell, boat, bubbles, manta, swims, whale} from './life.js';
import {rippling} from './water.js';

export const DEEP = 78;  // how far below the stages the sea floor is, in pixels, as in pixel/atlantis.py
const TOWERS = ['spire', 'pier', 'drum', 'marquee', 'lantern', 'temple'], LOW = ['atl-garden', 'atl-dock', 'atl-pump', 'atl-shrine', 'atl-farm', 'atl-boiler'];
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), TAU = 2 * Math.PI;

// ---------- where the buildings stand ----------

// In rings round the power house, like the cells of a honeycomb. On screen a block is `a - b` half columns across and `a + b` half rows down, and two
// places in a row are two columns apart, with each row three rows below the last and shifted by one column. So everyone has room, with their sign.
const COLUMN = 112, ROW = 56, SHAPE = {wide: 1.45, tall: .8};
const across = ([a, b]) => a - b, down = ([a, b]) => a + b, cell = (u, v) => [(u + v) / 2, (v - u) / 2];
const near = (p, q) => Math.abs(across(p) - across(q)) < 2 && Math.abs(down(p) - down(q)) < 3;
const slots = rows => { const out = [], many = Math.ceil(rows / 2); for (let n = -many; n <= many; n++) for (let m = -many; m <= many; m++) if (m || n) out.push(cell(2 * m + (n & 1), 3 * n)); return out; };
const plots = {
  near, slots,
  size: (cells, tall) => Math.max(...cells.map(p => Math.hypot(across(p) * COLUMN / SHAPE[tall ? 'tall' : 'wide'], down(p) * ROW))),
  out: p => Math.hypot(across(p) * COLUMN, down(p) * ROW),
};

// ---------- the tunnels ----------

const IRON = [0x0a1a20, 0x16313a, 0x2b5058].map(rgb), GOLD = [0x6b4a24, 0xb5792c, 0xf0b04a, 0xffd884].map(rgb), WATER = [0x123c42, 0x1a5254, 0x24696a].map(rgb), RED = [0x5a1f2a, 0xc92f34, 0xff5442].map(rgb);
const grain = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
// What's behind whoever walks in a tunnel: its lit floor, the ribs and panes at the back, and a line of lamps under the roof.
const hall = (every, rib, warm) => (s, t, i, j) => {
  const k = (t - Math.sqrt(1 - s * s) * .1 + 40 * every) % every, b = grain(i, j);
  if (s < -.86) return IRON[1];
  if (s < -.34) return s > -.42 ? warm[0] : warm[b + (s + .34) * .8 > .2 ? 2 : 1];
  if (k < rib) return IRON[2];
  if (s > .6 && s < .74) return [226, 255, 240];
  return s < -.2 + b * .3 ? warm[0] : WATER[Math.min(2, Math.floor((s + .3) * 1.8 + b))];
};
const WIDE = .56, HIGH = 9, kept = new Map();  // how thick a tunnel is from its middle, in tiles, and how high that is over the floor
const once = (id, make) => kept.get(id) ?? kept.set(id, make()).get(id);
// Lays a straight tunnel from one spot to another at height `z`. It's in short pieces, as something may stand in front of one end and behind the other.
// `lift` moves it later in the order of drawing. Returns where it goes, for those who walk in it.
function lay(s, [x0, y0], [x1, y1], z, {warm = GOLD, lift = .06, r = WIDE} = {}) {
  const long = Math.hypot(x1 - x0, y1 - y0);
  if (long < .3) return null;
  const many = Math.max(1, Math.round(long / 1.1)), e = [(x1 - x0) / many, (y1 - y0) / many], step = long / many, every = step / Math.max(1, Math.round(step / .8)), id = [...e.map(v => v.toFixed(3)), r, warm === RED].join();
  const [back, front] = once(id, () => [hall(every, .12, warm), over(every, .14)].map(paint => pipe([0, 0, 0], [...e, 0], r, paint)));
  for (let k = 0; k < many; k++) {
    const x = x0 + e[0] * k, y = y0 + e[1] * k, order = x + y + (e[0] + e[1]) / 2 + lift;
    s.things.push({...back, x, y, z, order: order - .03}, {...front, x, y, z, order: order + .03});
  }
  return {from: [x0, y0], to: [x1, y1], long, z, lift};
}
// How far the wall of a building is from its middle that way, in tiles.
const ROUND = {drum: 1.32, lantern: 1.36, marquee: 1.5, 'atl-garden': 1.2}, HALF = {'atl-power': 1.42};
const wall = (kind, [u, v]) => { const m = Math.max(Math.abs(u), Math.abs(v)), half = HALF[kind] ?? (kind.startsWith('atl-') ? 1.25 : 1.4); return ROUND[kind] ? Math.min(ROUND[kind], half / m + 9 * (kind === 'marquee')) : Math.min(half / m, half * (HALF[kind] ? 1.42 : 1.28)); };

// Two blocks of one building: a tunnel high up from one to the other, and another half way if there's room. The one on the ground is laid with all the others.
function link(s, {plot, base, floor}, {a, b, floors}) {
  const [p, q] = a[0] + a[1] < b[0] + b[1] ? [a, b] : [b, a], [from, to] = [p, q].map(c => plot(...c).map(v => v + 1.5)), way = [(to[0] - from[0]) / PITCH, (to[1] - from[1]) / PITCH];
  const all = floors.length, warm = floors.includes('red') ? RED : GOLD;
  for (const k of all > 4 ? [all - 1, Math.floor(all / 2) - 1] : [all - 1]) if (k >= 0) {
    const [u, v] = [1.2, 5.8].map(d => [from[0] + way[0] * d, from[1] + way[1] * d]);
    lay(s, u, v, base + floor * k + 7, {warm, lift: .1, r: .46});
  }
}

// ---------- the sea floor ----------

const SILT = [0x0a2a30, 0x0f3a40, 0x174d50, 0x216363, 0x2e7a76, 0x40948b, 0x5cb0a0, 0x84ccb6, 0xb4e6cf].map(rgb), ROCK = [0x0b2027, 0x143138, 0x20474d, 0x316365, 0x4b8884].map(rgb), OLD = [0x2c5f5e, 0x4f8d84].map(rgb);
const dune = hills('city dunes', 6), crest = hills('city crests', 8), where = hills('city rock', 13), gash = hills('city trench', 17), worn = hills('city walls', 2.2);
const RINGS = [12.5, 19, 27];  // the walls of the old city, in rings round where its temple stood
let bed = null;  // it's kept for the next drawing of the same city
// The floor as a picture, a dot for every two pixels. It's as far down as the legs of the stages go, and lit where they stand.
function floor({from, dc, mid, to}, nodes, key) {
  if (bed?.key === key) return bed.img;
  const wide = to * Math.SQRT2, W = Math.round(wide * 16), H = W >> 1, img = sheetOf(W, H), c = pen(img), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer), at = from * PITCH, middle = dc.map(v => v * PITCH + 2.5);
  const inks = [...SILT, ...ROCK, ...OLD].map(ink => ink.reduce((all, v, k) => all | Math.min(255, Math.round(v * 1.45)) << k * 8, 0xff000000) >>> 0);
  const CELL = 4, w = Math.ceil(W / CELL) + 2, light = new Float32Array(w * (Math.ceil(H / CELL) + 2)), spot = (i, j) => { const a = (i / W * 2 - 1) * wide, e = 2 * mid + (j / H * 2 - 1) * wide - DEEP / 8; return [(a + e) / 2, (e - a) / 2]; };
  const rise = (x, y) => (dune(x, y) - .5) * 5 + Math.sin((x * .9 + y * .35) * 2.1 + dune(x, y) * 9) * .45;
  for (let j = 0, k = 0; j * CELL < H + 2 * CELL; j++) for (let i = 0; i < w; i++, k++) {
    const [x, y] = spot(i * CELL, j * CELL);
    let sum = 0;
    for (const n of nodes) { const q = (n.x - x) ** 2 + (n.y - y) ** 2; if (q < 150) sum += (n.low ? .75 : 1) * (3 * Math.exp(-q / 8) + 1.9 * Math.exp(-q / 40)); }
    light[k] = Math.min(5.4, sum);
  }
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) {
    const p = i / W * 2 - 1, q = j / H * 2 - 1;
    if (p * p + q * q > 1.04) continue;
    const [x, y] = spot(i, j), a = x + at, b = y + at, g = grain(i, j), u = i / CELL, v = j / CELL, m = Math.floor(v) * w + Math.floor(u), f = u % 1, h = v % 1;
    const lit = (light[m] * (1 - f) + light[m + 1] * f) * (1 - h) + (light[m + w] * (1 - f) + light[m + w + 1] * f) * h;
    const line = 1 - Math.abs(crest(a, b) - .5) * 2, rock = clamp((line - .78) * 5) * clamp((where(a, b) - .42) * 6), cut = clamp((1 - Math.abs(gash(a, b) - .5) * 13) * 1.6) * clamp((.6 - where(a, b)) * 6), slope = (rise(a, b) - rise(a + .5, b - .15)) * 1.3;
    const ring = RINGS.findIndex(o => Math.abs(Math.hypot(x - middle[0], y - middle[1]) - o) < .5), tint = .7 + lit + slope + (dune(a, b) - .4) * 1.6 - cut * 3.4;
    if (ring >= 0 && worn(a, b) + g * .1 > .56 && cut < .3) d[k] = inks[SILT.length + ROCK.length + +(tint + g > 2.4)];
    else if (rock > .25 + g * .3) d[k] = inks[SILT.length + clamp(Math.floor(rock * 1.6 + tint * .55 - .9 + g), 0, 4)];
    else d[k] = inks[clamp(Math.floor(tint + g * .95), 0, SILT.length - 1)];
  }
  c.putImageData(image, 0, 0), bed = {key, img};
  return img;
}
// What stands and grows down there.
function growth({from, dc, mid, to}, nodes) {
  const all = [], at = from * PITCH, middle = dc.map(v => v * PITCH + 2.5), taken = [], roll = (x, y, k) => dice(`deep ${x + at} ${y + at} ${k}`), hot = [];
  const room = (x, y, r) => !nodes.some(n => far([n.x, n.y], [x, y]) < r) && !taken.some(t => far(t, [x, y]) < t[2] + r * .4), add = (name, x, y, r = 0) => { if (r) taken.push([x, y, r]); all.push({name, x: x - .5, y: y - .5, z: -DEEP}); };
  const big = ['atl-temple', 'atl-wreck', 'atl-colossus', 'atl-ribs', 'atl-temple'];
  for (let n = 0; n < 24; n++) {  // ruins and wrecks, each in a direction of its own
    const a = n * 2.4 + dice(`ruin ${n}`), d = 9 + n * 2.6, x = middle[0] + Math.cos(a) * d, y = middle[1] + Math.sin(a) * d;
    if (far([x, y], [mid, mid]) < to * .8 && room(x, y, 5.6) && !taken.some(t => far(t, [x, y]) < 9)) add(big[n % big.length], x, y, 3);
  }
  for (const r of RINGS) for (let n = 0, many = Math.round(r * 2.2); n < many; n++) {  // columns along the walls of the old city
    const a = n / many * TAU, x = middle[0] + Math.cos(a) * r, y = middle[1] + Math.sin(a) * r, luck = dice(`column ${r} ${n}`);
    if (luck > .45 && room(x, y, 3.4)) add(luck < .75 ? 'atl-column-0' : luck < .9 ? 'atl-column-1' : 'atl-column-2', x, y, .6);
  }
  for (let x = Math.floor(mid - to); x < mid + to; x++) for (let y = Math.floor(mid - to); y < mid + to; y++) {
    if (Math.hypot(x - mid, y - mid) > to) continue;
    const luck = roll(x, y, 'what'), u = x + roll(x, y, 'x') * .8, v = y + roll(x, y, 'y') * .8, wood = dune(x + at + 40, y + at - 17);
    if (wood > .57 && luck < .62) { if (room(u, v, 3.1)) add(`atl-kelp-${clamp(Math.floor((wood - .57) * 17 + roll(x, y, 'k') * 2.4), 0, 3)}`, u, v); }
    else if (luck > .972) { if (room(u, v, 3)) add(`atl-rock-${Math.floor(roll(x, y, 'k') * 3)}`, u, v); }
    else if (luck > .966) { if (room(u, v, 3.4)) hot.push([u, v]), add(`atl-vent-${hot.length % 2}`, u, v, 1); }
    else if (luck > .9 && nodes.some(n => far([n.x, n.y], [u, v]) < 6.5)) { if (room(u, v, 2.9)) add(luck > .955 ? 'atl-weed' : `atl-coral-${Math.floor(roll(x, y, 'k') * 5)}`, u, v); }
  }
  all.sort((p, q) => p.x + p.y - q.x - q.y);
  return {all, hot};
}

// ---------- the city's own railway ----------

// Its cars are brass, with a round nose at either end.
const car = nose => facing([36, 11, 14], (u, v, z) => {
  const t = Math.max(0, (u * nose - 8) / 10), r = 5.6 * Math.sqrt(Math.max(0, 1 - t * t * .8)), h = z - 6, q = v * v + h * h;
  if (q > r * r) return z === 0 && Math.abs(v) < 4 && Math.abs(Math.abs(u) - 11) < 3 ? IRON[0] : null;
  if (t > .82) return v * v + (z - 5) ** 2 < 6 ? [255, 240, 190, 1] : GOLD[1];
  if (t > .1 && t < .25 || Math.abs(u) > 17) return GOLD[2];
  if (z < 3) return IRON[1];
  if (z >= 5 && z <= 8 && Math.abs(v) > 2 && t < .5) { const w = (u + 60) % 6 - 3; return w * w + (z - 6.5) ** 2 < 4.4 ? [255, 206, 120, 1] : GOLD[0]; }
  if (z === 4 || z === 9) return GOLD[2];
  return z > 9 ? Math.abs(v) < 1.4 ? GOLD[2] : GOLD[1] : (u + 60) % 6 < 5 ? IRON[2] : IRON[1];
}, false);
const cars = [car(-1), car(1)], TRACK = 26, PIECE = 2, OFF = 2;  // how high the track is, how long a piece of its tube, and how far it keeps from the stages, in tiles
function rails(s, n) {
  const y = PITCH * n + OFF + .5, {W, to} = s.city, [back, front] = once('metro', () => [hall(.67, .12, GOLD), over(.67, .14)].map(paint => pipe([0, 0, 0], [PIECE, 0, 0], .62, paint))), [i] = metro.station(n);
  for (let x = Math.floor((W / 2 - to) / PIECE) * PIECE; x < W / 2 + to; x += PIECE) {
    const fade = clear(n, x + 1, y);
    if (fade < .03) continue;
    s.things.push({...back, x, y, z: TRACK + 8, order: 9100, moves: true, fade}, {...front, x, y, z: TRACK + 8, order: 9250, moves: true, fade});
    if (x % 6 === 0) Object.assign(s.put('atl-metro-pier', x, y - .5, {solid: false}), {order: 9000, moves: true, fade});
  }
  Object.assign(s.put('atl-metro-station', i * PITCH + .25, PITCH * n + OFF + 1, {solid: false}), {order: 9300});
}

// ---------- all of it ----------

let life = null;  // what moves goes on from where it was when the city is drawn again
function ground(s, plan) {
  const {biome, n, dc, blocks, spans, used, from, W, mid, to, plot, stand, widen} = plan, busy = new Set(blocks.filter(b => b.floors.some(f => f !== 'off')).map(b => b.group));
  widen(76, 34, 76, 110);
  s.city = {W, to};
  const main = new Map(blocks.map(b => [`${b.i},${b.j}`, b])), at = c => { const [x, y] = plot(...c); return {x: x + 1.5, y: y + 1.5}; };
  const nodes = [...used].map(p => { const c = p.split(',').map(Number), b = main.get(p); return {...at(c), cell: c, kind: b?.style ?? 'atl-power', warm: b?.floors.includes('red') ? RED : GOLD, lively: !b || busy.has(b.group)}; });
  // The places that are still free, as far out as the city goes, have a small building each.
  const taken = nodes.map(o => [o.cell[0] - dc[0], o.cell[1] - dc[1]]), out = Math.max(290, ...taken.map(plots.out)) + 30;
  for (const c of slots(40)) if (plots.out(c) < out && c[1] + dc[1] < n + 1 && !(c[1] + dc[1] === n) && !taken.some(o => near(o, c))) {
    const here = [c[0] + dc[0], c[1] + dc[1]], turn = Math.floor(dice(`low ${c}`) * 97), kind = LOW[(turn + slots.length) % LOW.length], [x, y] = plot(...here);
    nodes.push({x: x + 1.3, y: y + 1.3, cell: here, kind, low: true, warm: GOLD, lively: true});
  }
  nodes.sort((p, q) => p.x + p.y - q.x - q.y);

  // Which stages have a tunnel between them: the nearest first, none across another or through a building, and in the end everyone can get everywhere.
  const root = nodes.map((_, k) => k), find = k => root[k] === k ? k : root[k] = find(root[k]), index = new Map(nodes.map((o, k) => [String(o.cell), k])), joined = spans.map(({a, b}) => [index.get(String(a)), index.get(String(b))]), pairs = [];
  for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) { const d = far([nodes[a].x, nodes[a].y], [nodes[b].x, nodes[b].y]); if (d < 26) pairs.push([d, a, b]); }
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)), cross = ([a, b], [c, d]) => a !== c && a !== d && b !== c && b !== d && side(nodes[a], nodes[b], nodes[c]) !== side(nodes[a], nodes[b], nodes[d]) && side(nodes[c], nodes[d], nodes[a]) !== side(nodes[c], nodes[d], nodes[b]);
  const blocked = (a, b, d) => nodes.some((o, k) => { if (k === a || k === b) return false; const p = nodes[a], q = nodes[b], t = clamp(((o.x - p.x) * (q.x - p.x) + (o.y - p.y) * (q.y - p.y)) / d / d); return far([p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t], [o.x, o.y]) < 2.9; });
  const edges = joined.filter(e => e.every(v => v !== undefined)), degree = nodes.map(() => 0);
  for (const [a, b] of edges) root[find(a)] = find(b), degree[a]++, degree[b]++;
  for (const must of [true, false]) for (const [d, a, b] of pairs.sort((p, q) => p[0] - q[0])) {
    if (must ? find(a) === find(b) : d > 16.4 || degree[a] > 3 || degree[b] > 3 || edges.some(e => e.includes(a) && e.includes(b)) || dice(`tunnel ${nodes[a].cell.map((v, k) => v - dc[k])} ${nodes[b].cell.map((v, k) => v - dc[k])}`) < .3) continue;
    if (blocked(a, b, d) || edges.some(e => cross(e, [a, b]))) continue;
    edges.push([a, b]), root[find(a)] = find(b), degree[a]++, degree[b]++;
  }

  // The stages and what holds the tunnels up are part of the floor. They're laid from the back to the front.
  const under = nodes.map((o, k) => ({name: o.low ? 'atl-stage-2' : `atl-stage-${o.kind === 'atl-power' || ROUND[o.kind] ? 1 : 0}`, x: plot(...o.cell)[0], y: plot(...o.cell)[1], order: o.x + o.y})), halls = [], lock = (x, y, late) => Object.assign(stand('atl-lock', x, y), {order: x + y + (late ? .2 : 0)});
  const tunnel = (p, q, warm) => {
    const d = far([p.x, p.y], [q.x, q.y]), way = [(q.x - p.x) / d, (q.y - p.y) / d], a = wall(p.kind, way) + .42, b = d - (q.r ?? wall(q.kind, way) + .42), ends = [a, b].map(v => [p.x + way[0] * v, p.y + way[1] * v]);
    const run = lay(s, ends[0], ends[1], HIGH, {warm});
    lock(...ends[0], true), q.r === undefined && lock(...ends[1], false);
    const edge = [p, q].map(o => o.r ?? (o.low ? 2.3 : 2.75)), many = Math.max(1, Math.round((d - edge[0] - edge[1]) / 4.4));
    for (let k = 0; k < many; k++) { const v = edge[0] + (d - edge[0] - edge[1]) * (k + .5) / many, x = p.x + way[0] * v, y = p.y + way[1] * v; under.push({name: 'atl-pier', x, y, order: x + y}); }
    if (run) halls.push(run);
  };
  for (const [a, b] of edges) { const [p, q] = nodes[a].x + nodes[a].y <= nodes[b].x + nodes[b].y ? [nodes[a], nodes[b]] : [nodes[b], nodes[a]]; tunnel(p, q, p.warm === RED && q.warm === RED ? RED : GOLD); }
  const [i, j] = metro.station(n), lift = {x: i * PITCH + 5, y: j * PITCH + OFF + 1.7, r: .5}, nearest = [...nodes].sort((p, q) => far([p.x, p.y], [lift.x, lift.y]) - far([q.x, q.y], [lift.x, lift.y])).find(o => !blocked(nodes.indexOf(o), nodes.indexOf(o), 1) || true);
  tunnel(nearest, lift, GOLD);
  for (const f of under.sort((p, q) => p.order - q.order)) s.lay(f.name, f.x, f.y);

  // What stands on the stages: the small buildings, and lamps, plants and statues along the edge.
  const ways = nodes.map((o, k) => halls.flatMap(h => [h.from, h.to]).filter(p => far(p, [o.x, o.y]) < 2.8).map(p => Math.atan2(p[1] - o.y, p[0] - o.x)));
  for (const [k, o] of nodes.entries()) {
    const [x, y] = plot(...o.cell), id = o.cell.map((v, m) => v - dc[m]);
    if (o.low) Object.assign(stand(o.kind, x, y), {order: o.x + o.y});
    else for (let m = 0; m < 8; m++) {
      const a = (m + .5) / 8 * TAU, luck = dice(`rim ${id} ${m}`), u = o.x + Math.cos(a) * 2.15, v = o.y + Math.sin(a) * 2.15;
      if (ways[k].some(w => Math.abs(Math.atan2(Math.sin(w - a), Math.cos(w - a))) < .5) || luck > .72) continue;
      Object.assign(stand(luck < .42 ? 'atl-lamp' : luck < .62 ? 'atl-planter' : 'atl-statue', u - .5, v - .5), {order: u + v});
      if (luck < .42) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: u, y: v, r: 22});
    }
    if (o.lively && (o.kind === 'atl-power' || !o.low && dice(`beam ${id}`) < .4)) s.things.push({...beams()[Math.floor(dice(`lean ${id}`) * 3)], x: o.x - 1.8, y: o.y - 1.6, z: 2, order: o.x + o.y - 2.6});
  }
  s.backdrop = floor(plan, nodes, `${biome} ${n} ${from} ${nodes.map(o => [o.cell, o.low])}`);
  const {all, hot} = growth(plan, nodes);
  s.land = (l, t, r, b) => all.filter(({x, y}) => { const u = s.left + (x - y) * 16, v = s.top + (x + y) * 8 + DEEP; return u > l - 70 && u < r + 70 && v > t - 20 && v < b + 90; });
  rails(s, n);

  if (life?.n !== n) life = {n, clock: 3, train: new metro.Metro(n)};
  const mine = life, {train} = mine, bubble = bubbles(), docks = nodes.filter(o => o.kind === 'atl-dock'), big = nodes.filter(o => !o.low), reach = Math.max(12, ...nodes.map(o => far([o.x, o.y], [mid, mid]))) + 5;
  const moving = () => {
    const t = mine.clock, here = {part: s.part, left: s.left, top: s.top, clock: t}, out = [...rippling(here, (x, y) => clear(n, x, y) * .5), ...rippling(here, (x, y) => clear(n, x, y) * .16, 1e6)], add = (name, x, y, z, order, fade = 1) => out.push({name, x: x - .5, y: y - .5, z, order, moves: true, fade});
    for (const [k, h] of halls.entries()) for (let m = 0; m < Math.min(3, Math.ceil(h.long / 4)); m++) {  // people in the tunnels, some each way
      const pace = .55 + dice(`pace ${k} ${m}`) * .3, d = (t * pace + dice(`start ${k} ${m}`) * 40) % (2 * h.long + 6), u = d < h.long ? d : d < h.long + 3 ? -1 : d < 2 * h.long + 3 ? 2 * h.long + 3 - d : -1;
      if (u < 0) continue;
      const x = h.from[0] + (h.to[0] - h.from[0]) * u / h.long, y = h.from[1] + (h.to[1] - h.from[1]) * u / h.long;
      add(`walker-${(k + m) % 4}-${Math.floor(t * 5 + m) % 2}`, x, y, 3, x + y + h.lift, clamp(Math.min(u, h.long - u) * 3));
    }
    for (const [k, o] of big.entries()) if (dice(`diver ${o.cell.map((v, m) => v - dc[m])}`) < .6) {  // divers go round the edge of a stage
      const a = t * .12 * (k % 2 ? 1 : -1) + k * 2, x = o.x + Math.cos(a) * 2.32, y = o.y + Math.sin(a) * 2.32;
      out.push({name: `atl-diver-${Math.floor(t * 2.4 + k) % 2}`, x, y, z: 1, order: x + y, moves: true, fade: 1});
    }
    for (let k = 0; k < big.length; k++) for (let m = 0; m < 2; m++) if ((k + m) % 3 !== 2) {  // fish round the towers
      const o = big[k], way = (k + m) % 2 ? 1 : -1, a = way * t * (.16 + m * .05) + k * 2.1 + m * 3, r = 3 + m * 1.7, x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r;
      add(`atl-shoal-${way * (-Math.sin(a) - Math.cos(a)) > 0 ? 1 : 0}-${Math.floor(t * 5 + k) % 2}`, x, y, 26 + m * 34 + Math.sin(t * .5 + k) * 7, x + y + .4);
    }
    for (const [k, o] of docks.entries()) {  // a bathysphere that comes down to its dock, waits, and goes up again
      const u = (t * .04 + k * .37) % 1, up = u < .4 ? 1 - u / .4 : u < .6 ? 0 : (u - .6) / .4;
      out.push(swims(bell, o.x + 1.6, o.y - .9, 6 + up * up * 190, k, {order: o.x + o.y + 1, fade: clamp((1 - up) * 4)}));
    }
    for (const [k, [x, y]] of hot.entries()) for (let m = 0; m < 4; m++) {
      const u = (t * .16 + m / 4 + k * .37) % 1;
      out.push({...bubble[m % 3], x: x + Math.sin(u * 11 + k) * .3 * u, y: y - Math.sin(u * 8 + k) * .3 * u, z: 18 - DEEP + u * 130, order: u < .5 ? -1e5 : x + y, moves: true, fade: (1 - u * u) * clear(n, x, y)});
    }
    for (let k = 0; k < 2; k++) {  // small submarines go round the city
      const a = t * .045 + k * 3.3, r = reach + k * 3, x = mid + Math.cos(a) * r, y = mid + Math.sin(a) * r;
      out.push(swims(boat, x, y, 20 + Math.sin(t * .3 + k) * 6, a + Math.PI / 2, {fade: clear(n, x, y)}));
    }
    const cruise = (art, long, off, z, way, order) => { const w = (t / long + off) % 1, d = (w * 2 - 1) * (to - 4), a = way + Math.floor(t / long + off) * 2.4, side = Math.sin(a * 5) * to * .3, x = mid + Math.cos(a) * d - Math.sin(a) * side, y = mid + Math.sin(a) * d + Math.cos(a) * side; out.push(swims(art, x, y, z, a, {fade: clear(n, x, y) * clamp(8 * Math.min(w, 1 - w)), ...order && {order}})); };
    cruise(whale, 70, .42, -34, .5, -1e4), cruise(manta, 46, .2, 96, 2.2), cruise(manta, 52, .7, 80, 4.6);
    metro.show(train, t, (name, x, y, z, order, fade) => {
      if (name === '0' || name === '1') return void out.push({...cars[+name](0), x: x + 1.15, y: y + OFF + .5, z: TRACK + 1, order, moves: true, fade});
      if (z > 28) out.push({name, x, y: y + OFF, z, order, moves: true, fade});
    }, part => ({car: '0', front: '1', back: '1'})[part] ?? null, 'walker', false);
    return out;
  };
  return {step(dt) { mine.clock += dt, train.step(dt); }, moving};
}

export default {...meadow, many: TOWERS, one: TOWERS, low: ['atl-pump', 'atl-dock', 'atl-garden', 'atl-farm', 'atl-boiler', 'atl-shrine'], center: 'atl-power', plots, ground, link};
