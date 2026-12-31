// The garden round the towers of a city: what's on every plot no chat is on, the paths between them, the streams and lakes with their footbridges, and all of
// it as one picture. Everything rolls its dice by where it is counted from the data center, so it stays as chats come and go.
import {hills, patches, rng, sheetOf, tiled} from '../../ground.js';
import {station} from '../../metro.js';
import {PITCH, clear, dice} from '../../traffic.js';
import {domes, inside} from './domes.js';
import {HUES, INKS, outside, pick} from './land.js';

const TURN = 2 * Math.PI, HIGH = 16, WALL = 26;  // how high the metro's rails are, and the wall of the dome
export const LIFT = 3;  // how high a footbridge is over the ground, in pixels
const LOW = ['sol-rotunda', 'sol-villa', 'sol-row', 'sol-glass', 'sol-rotunda', 'sol-villa'];
const flow = hills('garden streams', 8.5), shore = hills('garden shores', 1.7), tone = hills('lawn', 2.4), drift = hills('blossom', 3.4), grove = hills('groves', 2.2);

// ---------- the plan ----------

// The smallest circle round these spots, near enough.
function circle(spots) {
  let [x, y] = [0, 1].map(k => spots.reduce((sum, p) => sum + p[k], 0) / spots.length), far = 0;
  for (let n = 1; n < 160; n++) { const p = spots.reduce((a, b) => Math.hypot(a[0] - x, a[1] - y) > Math.hypot(b[0] - x, b[1] - y) ? a : b); x += (p[0] - x) / (n + 1), y += (p[1] - y) / (n + 1); }
  for (const p of spots) far = Math.max(far, Math.hypot(p[0] - x, p[1] - y));
  return {x, y, far};
}
// Which way to go round, from the middle of one plot to another's, so that it's clear of the houses. Null when there's none.
function wind(a, b, bend, houses) {
  const long = Math.hypot(b.x - a.x, b.y - a.y), [u, v] = [(b.x - a.x) / long, (b.y - a.y) / long];
  for (const off of [bend, -bend, bend * 1.8, -bend * 1.8, 0, .34, -.34]) {
    const p = [(a.x + b.x) / 2 - v * off * long, (a.y + b.y) / 2 + u * off * long], line = [], many = Math.ceil(long / .12);
    for (let n = 0; n <= many; n++) { const t = n / many; line.push([0, 1].map(k => (1 - t) ** 2 * [a.x, a.y][k] + 2 * t * (1 - t) * p[k] + t * t * [b.x, b.y][k])); }
    if (line.every(([x, y]) => houses.every(h => h === a || h === b || Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) > 2.5))) return line.filter(([x, y]) => [a, b].every(h => !h.round || Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) > h.round));
  }
  return null;
}

let last = null;  // it's kept for the next drawing of the same city
export function lay(plan) {
  const {n, used, from, own} = plan, key = `${n} ${from} ${[...used].join(' ')} ${!!own}`;
  if (last?.key === key) return last;
  const at = from * PITCH, track = n * PITCH + .5, [stop] = station(n), roll = (i, j, k) => dice(`garden ${i + from},${j + from} ${k}`);
  const towers = [...used].map(p => p.split(',').map(Number)).map(([i, j]) => ({x: i * PITCH + 2.5, y: j * PITCH + 2.5, i, j, kind: 'tower', round: 2.1}));
  const platform = {x: stop * PITCH + 3.8, y: n * PITCH + 4.6, i: stop, j: n, kind: 'station', round: 1.1}, hold = circle([...towers.map(t => [t.x, t.y]), [platform.x - 1.5, platform.y - 1.6]]);
  const dome = {x: hold.x, y: hold.y, R: Math.max(12.5, hold.far + 5.9), level: 0, wall: WALL, gates: []}, {x: cx, y: cy, R} = dome;
  dome.high = Math.max(R * 11.6, ...towers.map(t => { const q = Math.min(.95, (Math.hypot(t.x - cx, t.y - cy) + 1.6) / R); return 128 / Math.sqrt(1 - q * q); }));
  const across = Math.sqrt(R * R - (track - cy) ** 2);
  for (const side of [-1, 1]) dome.gates.push({x: cx + side * across, y: track, a: Math.atan2(track - cy, side * across), z: HIGH, way: 0});

  // Every other plot within the dome.
  const plots = [], lo = v => Math.floor((v - R) / PITCH), hi = v => Math.ceil((v + R) / PITCH);
  for (let i = lo(cx); i <= hi(cx); i++) for (let j = lo(cy); j <= hi(cy); j++) {
    if (used.has(`${i},${j}`) || i === stop && j === n || i === stop + 1 && j === n) continue;
    const x = i * PITCH + 2.5 + (roll(i, j, 'x') - .5) * 2.2, y = j * PITCH + 2.5 + (roll(i, j, 'y') - .5) * 2.2, room = R - Math.hypot(x - cx, y - cy), what = roll(i, j, 'what'), front = y > track;
    if (room < 2.6 || Math.abs(y - track) < 3 && !front) continue;
    const kind = room < 4.4 ? what < .5 ? 'grove' : 'lake' : front ? what < .4 ? 'lake' : what < .75 ? 'beds' : 'grove' : what < .3 ? 'house' : what < .48 ? 'lake' : what < .6 ? 'square' : what < .71 ? 'market' : what < .83 ? 'beds' : what < .92 ? 'orchard' : 'grove';
    plots.push({x: front ? Math.max(y, track + 3) && x : x, y: front ? Math.max(y, track + 3) : y, i, j, kind, round: {house: 2, square: 1.7}[kind] ?? 0, front});
  }
  // With hardly any chats there's still a square with a fountain to look at.
  if (!plots.some(p => p.kind === 'square')) { const p = plots.filter(p => !p.front && R - Math.hypot(p.x - cx, p.y - cy) > 4.4).sort((a, b) => a.y + a.x - b.y - b.x).at(-1); if (p) Object.assign(p, {kind: 'square', round: 1.7}); }
  const houses = [...towers, platform, ...plots.filter(p => p.kind === 'house' || p.kind === 'square')], ends = [...houses, ...plots.filter(p => p.kind === 'market' || p.kind === 'beds' || p.kind === 'orchard')];

  // The paths: as few as reach them all, by winding ways, and some more to go round by.
  const name = p => `${p.i + from},${p.j + from}`, pairs = [], group = new Map(ends.map(p => [p, p])), top = p => { while (group.get(p) !== p) p = group.get(p); return p; }, paths = [];
  for (const [k, a] of ends.entries()) for (const b of ends.slice(k + 1)) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < 19) pairs.push({a, b, d, luck: dice(`path ${[name(a), name(b)].sort()}`)}); }
  const crosses = line => paths.some(p => p.line.some(([x, y], n) => n % 5 === 0 && n > 12 && n < p.line.length - 12 && line.some(([u, v], m) => m % 5 === 0 && m > 12 && m < line.length - 12 && Math.hypot(u - x, v - y) < .7)));
  for (const p of pairs.sort((p, q) => p.d * (.7 + .6 * p.luck) - q.d * (.7 + .6 * q.luck))) {
    const joined = top(p.a) === top(p.b);
    if (joined && (p.d > 10.5 || p.luck > .3)) continue;
    const line = wind(p.a, p.b, (p.luck * 7 % 1 - .5) * .5, houses);
    if (!line || line.length < 8 || crosses(line)) continue;
    paths.push({line, wide: .5}), group.set(top(p.a), top(p.b));
  }
  // A promenade runs all round along the wall, and a few of the paths lead to it.
  const round = R - 2.3, ring = [];
  for (let a = 0; a <= TURN + 1e-6; a += .1 / round) { const d = round + Math.sin(a * 5 + at) * .25; ring.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]); }
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * TURN + .4, to = {x: cx + Math.cos(a) * round, y: cy + Math.sin(a) * round}, near = [...ends].sort((p, q) => Math.hypot(p.x - to.x, p.y - to.y) - Math.hypot(q.x - to.x, q.y - to.y)).slice(0, 3);
    for (const p of near) { const line = wind(p, to, .14, houses); if (line && line.length > 8 && !crosses(line)) { paths.push({line, wide: .5}); break; } }
  }
  paths.push({line: ring, wide: .56, ring: true});

  // The water, in tiles deep: streams that wind round the houses, and lakes.
  const step = .25, wide = Math.ceil(2 * R / step) + 3, left = cx - R - step, up = cy - R - step, level = new Float32Array(wide * wide), pond = new Float32Array(wide * wide), lakes = plots.filter(p => p.kind === 'lake');
  const dry = plots.filter(p => p.kind !== 'lake' && p.kind !== 'grove');
  for (let j = 0, k = 0; j < wide; j++) for (let i = 0; i < wide; i++, k++) {
    const x = left + i * step, y = up + j * step;
    let v = flow(x + at, y + at);
    for (const h of [...towers, platform, ...dry]) v += .62 * Math.exp(-((x - h.x) ** 2 + (y - h.y) ** 2) / 13);
    level[k] = v - .47;
  }
  for (let j = 1, k; j < wide - 1; j++) for (let i = 1; i < wide - 1; i++) {
    k = j * wide + i;
    const x = left + i * step, y = up + j * step, slope = Math.hypot(level[k + 1] - level[k - 1], level[k + wide] - level[k - wide]) / 2 / step, rough = shore(x + at, y + at) - .5;
    let deep = .78 + rough * .7 - Math.abs(level[k]) / Math.max(.02, slope);
    for (const l of lakes) deep = Math.max(deep, 2.9 + rough * 1.6 - Math.hypot(x - l.x, y - l.y));
    for (const h of houses) deep = Math.min(deep, Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) - (h.round ? 2.45 : 2));
    pond[k] = Math.min(deep, R - 1.3 - Math.hypot(x - cx, y - cy));
  }
  const water = (x, y) => {
    const u = (x - left) / step, v = (y - up) / step, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * wide + i;
    return i < 1 || j < 1 || i > wide - 3 || j > wide - 3 ? -9 : (pond[k] * (1 - a) + pond[k + 1] * a) * (1 - b) + (pond[k + wide] * (1 - a) + pond[k + wide + 1] * a) * b;
  };
  // Where a path comes to water it goes straight on, over a bridge.
  const bridges = [];
  for (const p of paths) {
    const line = p.line.map(q => [...q, 0]), wet = line.map(([x, y]) => water(x, y) > -.2);
    for (let a = 0; a < line.length; a++) if (wet[a]) {
      let b = a;
      while (b + 1 < line.length && (wet[b + 1] || wet[b + 2] || wet[b + 3] || wet[b + 4])) b++;
      const f = Math.max(0, a - 3), t = Math.min(line.length - 1, b + 3), [x, y] = line[f], [u, v] = line[t];
      if (p.ring) {  // it's long, so it keeps to its bend
        for (let k = f; k < t; k += 8) { const m = Math.min(t, k + 8); bridges.push([line[k].slice(0, 2), line[m].slice(0, 2), p.wide]); }
        for (let k = f; k <= t; k++) line[k][2] = LIFT;
      } else {
        for (let k = f; k <= t; k++) { const m = (k - f) / Math.max(1, t - f); line[k] = [x + (u - x) * m, y + (v - y) * m, LIFT]; }
        bridges.push([[x, y], [u, v], p.wide]);
      }
      a = b;
    }
    p.line = line;
  }
  return last = {key, dome, towers, houses, plots, paths, bridges, lakes, water, track, at, stop: platform, roll};
}

// ---------- its picture ----------

const u32 = ([r, g, b], f = 1) => (0xff000000 | Math.min(255, b * f) << 16 | Math.min(255, g * f) << 8 | Math.min(255, r * f)) >>> 0, hex = (s, f) => { const v = parseInt(s, 16); return u32([v >> 16, v >> 8 & 255, v & 255], f); };
const FLAG = ['a39a88', 'a0978a', '9b9280', 'a89f8d', '9e9587'].map(s => hex(s)), JOINT = hex('8d8474'), EDGE = [hex('b7af9e'), hex('aba392')], STRIP = hex('cdb67e'), PLANK = ['a39a88', '9b9280', 'a89f8d'].map(s => hex(s)), GAP = hex('7c7466'), SIDE = [hex('8a8f98'), hex('6f747e')];  // paths and footbridges are one family

// Flagstones of all shapes: which one a spot is on, and whether it's in a joint.
function slabs(x, y) {
  const S = .46, u = x / S, v = y / S, i = Math.floor(u), j = Math.floor(v);
  let one = 9, two = 9, id = 0;
  for (let a = i - 1; a < i + 2; a++) for (let b = j - 1; b < j + 2; b++) {
    const h = Math.imul(a * 374761393 + b * 668265263 ^ 0x5bf03635, 1274126177), p = (h >>> 8 & 255) / 255, q = (h >>> 16 & 255) / 255, d = Math.hypot(a + .2 + p * .6 - u, b + .2 + q * .6 - v);
    if (d < one) two = one, one = d, id = h >>> 24; else if (d < two) two = d;
  }
  return two - one < .13 ? JOINT : FLAG[id % 5];
}
// All of it as a picture as large as the scene, in its place: [left, top, right, bottom] of the drawing, and where tile 0, 0 is in that.
export function picture(garden, plan, [l, t, r, b], left, top) {
  const {dome, water, plots, towers, paths, bridges, at, stop} = garden, {x: cx, y: cy, R} = dome, {n, mid, to} = plan, W = r - l, H = b - t;
  if (garden.made?.size === `${W} ${H}`) return garden.made.img;
  const img = sheetOf(W, H), c = img.getContext('2d'), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer), p = patches(), ox = left - l, oy = top - t, inks = INKS.map(k => u32(k)), dim = [];
  const spot = (x, y, z = 0) => [Math.round(ox + (x - y) * 16), Math.round(oy + (x + y) * 8 - z)], tile = (i, j) => { const a = (i - ox + .5) / 16, e = (j - oy + .5) / 8; return [(a + e) / 2, (e - a) / 2]; };
  const dry = new Uint8Array((W + 1 >> 1) * (H + 1 >> 1));  // where there's land out there, at half its size
  // The waste, two pixels at a time, as it's further off, and darker the further.
  for (let f = 0; f <= 8; f++) dim.push(INKS.map(k => u32(k, .74 - f * .05)));
  for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) {
    const [x, y] = tile(i, j), far = Math.hypot(x - cx, y - cy);
    if (far < R - .6) continue;
    const [deep, green] = outside(x + at, y + at, far - R, ((x - cx) * .8 + (y - cy) * .9) / 9 - R / 9 - 1.1), ink = dim[Math.max(0, Math.min(8, Math.floor((far - R) / 5)))][pick(deep, green, i >> 1, j >> 1)];
    if (deep <= 0 && far > R + .4) dry[(j >> 1) * (W + 1 >> 1) + (i >> 1)] = 1;
    d[j * W + i] = d[j * W + i + 1] = ink;
    if (j + 1 < H) d[(j + 1) * W + i] = d[(j + 1) * W + i + 1] = ink;
  }
  // What's paved: 1 stone, 2 its edge, 3 a light in that, 4 planks.
  const flat = new Uint8Array(W * H), disc = (x, y, size, what) => {
    const [u, v] = spot(x, y), a = size * 22.63, e = a / 2;
    for (let j = -Math.floor(e); j <= e; j++) { const reach = Math.floor(a * Math.sqrt(1 - (j / e) ** 2)); if (v + j >= 0 && v + j < H) flat.fill(what, (v + j) * W + Math.max(0, u - reach), (v + j) * W + Math.min(W - 1, u + reach) + 1); }
  };
  const square = (x, y, half, what, soft = .9) => { for (let a = -half; a <= half; a += .06) for (let e = -half; e <= half; e += .06) { const m = Math.max(0, Math.abs(a) - half + soft), q = Math.max(0, Math.abs(e) - half + soft); if (m * m + q * q > soft * soft) continue; const [i, j] = spot(x + a, y + e); flat[j * W + i] = flat[j * W + i + 1] = what; } };
  for (const [grow, what] of [[.12, 2], [0, 1]]) {
    for (const q of paths) for (const [x, y] of q.line) disc(x, y, q.wide + grow, what);
    for (const h of towers) square(h.x, h.y, 2.1 + grow, what);
    square(stop.x, stop.y + .1, 1.5 + grow, what), square(stop.x - 1.8, stop.y - 1, 1 + grow, what);
    for (const q of plots) {
      if (q.kind === 'house') square(q.x, q.y, 1.75 + grow, what);
      if (q.kind === 'square') disc(q.x, q.y, 2.75 + grow, what);
      if (q.kind === 'market') disc(q.x, q.y, 2.9 + grow, what);
    }
  }
  for (const q of paths) q.line.forEach(([x, y], k) => {  // lights along both edges
    if (k % 8 > 2 || !k) return;
    const [u, v] = q.line[k - 1], long = Math.hypot(x - u, y - v) || 1;
    for (const w of [-1, 1]) { const [i, j] = spot(x - (y - v) / long * w * (q.wide + .05), y + (x - u) / long * w * (q.wide + .05)); if (flat[j * W + i] === 2) flat[j * W + i] = flat[j * W + i + 1] = 3; }
  });
  for (const q of plots) if (q.kind === 'square') for (let a = 0; a < TURN; a += .012) for (const w of [1.95, 2]) { const [i, j] = spot(q.x + Math.cos(a) * w, q.y + Math.sin(a) * w); flat[j * W + i] = Math.floor(a * 14) % 3 ? 2 : 3; }
  // The garden, a pixel at a time.
  const beds = plots.filter(q => q.kind === 'beds'), wide = Math.ceil(R * 22.63), high = Math.ceil(R * 11.32), [mx, my] = spot(cx, cy);
  for (let i = Math.max(0, mx - wide); i < Math.min(W, mx + wide); i++) {
    let bank = -99;  // the last row that was land
    for (let j = Math.max(0, my - high); j < Math.min(H, my + high); j++) {
      const [x, y] = tile(i, j);
      if ((x - cx) ** 2 + (y - cy) ** 2 > R * R) continue;
      const k = j * W + i, deep = water(x, y), what = flat[k];
      if (what && deep <= 0) { d[k] = what === 2 ? EDGE[+(p[tiled(i, j * 3)] > .72)] : what === 3 ? STRIP : slabs(x + at, y + at), bank = j; continue; }
      if (deep <= 0) bank = j;
      let kind = drift(x + at, y + at) > .72 ? 2 : grove(x + at, y + at) > .55 ? 1 : 0;
      for (const q of beds) if (Math.abs(q.x - x) < 2.5 && Math.abs(q.y - y) < 2.5) kind = Math.abs(Math.abs(q.x - x) - .1) < .16 ? 1 : 3;
      d[k] = inks[pick(deep, 20 + kind * 10 + tone(x + at, y + at) * 6, i, j, undefined, 0, deep > 0 && j - bank < 5 ? j - bank : 0)];
    }
  }
  // The footbridges: planks between two kerbs of marble with lights in them, and their shadow on the water.
  const set = (x, y, z, ink) => { const [i, j] = spot(x, y, z); if (i >= 0 && j >= 0 && i < W - 1 && j < H) d[j * W + i] = d[j * W + i + 1] = ink; };
  const bridge = ([[x, y], [u, v], half], part) => {
    const long = Math.hypot(u - x, v - y) || 1, e = [(u - x) / long, (v - y) / long], side = [-e[1], e[0]], near = side[0] + side[1] > 0 ? 1 : -1;  // from the far side to the near one
    for (let w = -half - .1; w <= half + .1; w += .035) for (let s = -.1; s <= long + .1; s += .035) {
      const a = x + e[0] * s + side[0] * w * near, q = y + e[1] * s + side[1] * w * near, rim = Math.abs(w) > half - .06;
      if (part === 0) { if (water(a + .3, q + .3) > 0) { const [i, j] = spot(a + .3, q + .3); d[j * W + i] = inks[inks.length - INKS.length + INKS.indexOf(HUES.LAKE[5])]; } continue; }
      if (w > half) for (let z = 0; z < LIFT; z++) set(a, q, z, SIDE[+(z < 1)]);
      set(a, q, LIFT + (rim ? 1 : 0), rim ? Math.floor(s * 3) % 3 === 0 ? STRIP : EDGE[0] : Math.floor(s * 5.2 + 99) !== Math.floor((s + .05) * 5.2 + 99) ? GAP : PLANK[Math.floor(s * 5.2 + 99) % 3]);
    }
  };
  for (const part of [0, 1]) for (const q of bridges) bridge(q, part);
  c.putImageData(image, 0, 0);
  inside(c, dome, mx, my);
  garden.made = {size: `${W} ${H}`, img, waste: (u, v) => dry[(v - t >> 1) * (W + 1 >> 1) + (u - l >> 1)] ? 'land' : 'clear'};
  return img;
}

// ---------- what stands there ----------

const TREES = ['sol-tree-0', 'sol-tree-1', 'sol-tree-2'], PALMS = ['sol-palm-0', 'sol-palm-1'], PINK = ['sol-blossom-0', 'sol-blossom-1'], DEAD = ['sol-dead-0', 'sol-dead-1', 'sol-dead-2', 'sol-stump-0', 'sol-stump-1'], RUINS = ['sol-ruin-0', 'sol-ruin-1', 'sol-ruin-2', 'sol-ruin-3', 'sol-ruin-4'];
// All of it as {name, x, y, high}, with the middle of its foot at x, y, and `turns` for what has a picture for each moment.
export function growth(garden, plan) {
  const {dome: {x: cx, y: cy, R}, water, plots, towers, houses, paths, track, at, stop, roll} = garden, out = [], add = (name, x, y, high = 12, more) => out.push({name, x, y, high, ...more});
  const walks = new Map(), cell = (x, y) => Math.floor(x) * 4096 + Math.floor(y);
  for (const q of paths) q.line.forEach(([x, y], n) => { if (n % 3 === 0) { const k = cell(x, y); walks.has(k) ? walks.get(k).push([x, y, q.wide]) : walks.set(k, [[x, y, q.wide]]); } });
  // How far it is to the nearest path's edge, and whether a path runs right behind.
  const path = (x, y) => { let d = 9; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (const [u, v, w] of walks.get(cell(x + i, y + j)) ?? []) d = Math.min(d, Math.hypot(u - x, v - y) - w); return d; };
  // Whether something this high would stand before a tower, or in its way.
  const covers = (x, y, high) => towers.some(h => { const u = Math.abs((x - h.x) - (y - h.y)) * 16, v = (x + y - h.x - h.y) * 8; return Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) < 2.5 || u < 62 && v > 0 && v - high < 30 - u / 2; });
  const station = (x, y) => y > track - 1.6 && y < track + 1.4 || Math.abs(x - stop.x + 1.2) < 3.6 && y > track - 1.4 && y < track + 5.2;
  for (const q of plots) {
    const near = (u, v) => [q.x + u, q.y + v], d = k => roll(q.i, q.j, k), put = (name, u, v, high, more) => { const [x, y] = near(u, v); if (water(x, y) < -.1 && !covers(x, y, high ?? 12)) add(name, x, y, high, more); };
    if (q.kind === 'house') { add(LOW[Math.floor(d('low') * LOW.length)], q.x, q.y, 24, {big: true}); if (d('bench') < .7) put('sol-planter', -2.1, 1.6, 7), put('sol-planter', 1.6, -2.1, 7); }
    if (q.kind === 'square') { add('sol-fountain', q.x, q.y, 24, {turns: 3, big: true}); for (const [u, v, n] of [[2.35, -.9, 'sol-planter'], [-.9, 2.35, 'sol-planter'], [2.2, 1.2, 'sol-bench'], [-2.3, -.2, 'sol-table'], [-.4, -2.4, 'sol-table'], [1.1, 2.3, 'sol-bikes']]) put(n, u, v, 12); }
    if (q.kind === 'market') { for (const [k, [u, v]] of [[-1.5, -1.2], [1, -1.7], [-1.7, 1.2], [1.3, 1]].entries()) add(`sol-stall-${Math.floor(d('stall') * 4 + k) % 4}`, q.x + u, q.y + v, 22, {big: true}); put('sol-table', .1, 2.4, 14), put('sol-bikes', 2.5, -.2, 6); }
    if (q.kind === 'beds') { put(d('hive') < .5 ? 'sol-hives' : 'sol-planter', 2.9, -1.4, 9); if (d('glass') < .45 && !q.front) add('sol-glass', q.x, q.y, 22, {big: true}); else put('sol-suntree', -.1, -2.9, 26); }
    if (q.kind === 'orchard') for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const [x, y] = near(i * 1.45, j * 1.45); if (path(x, y) > .3) put('sol-fruit', i * 1.45, j * 1.45, 13); }
    if (q.kind === 'lake') {  // where its far shore is, water comes down over steps
      let s = 0;
      while (s < 5 && water(q.x - s, q.y - s) > -.05) s += .1;
      const [x, y] = [q.x - s + .1, q.y - s + .1];
      if (s < 4.6 && path(x - .4, y - .4) > 1.5 && !covers(x, y, 20) && Math.abs(y - track) > 3.2 && houses.every(h => Math.hypot(h.x - x, h.y - y) > 3.4)) add('sol-fall', x, y, 16, {turns: 3, big: true});
      for (let k = 0; k < 5; k++) { const [a, b] = near((d(`px${k}`) - .5) * 4, (d(`py${k}`) - .5) * 4); if (water(a, b) > .5) add('sol-pad', a, b, 0, {flat: true}); }
    }
  }
  const taken = out.filter(o => !o.flat).map(o => [o.x, o.y, o.big ? 2 : .9]), r = rng(`planted ${at}`);
  for (let j = Math.floor((cy - R + at) / .72); j < (cy + R + at) / .72; j++) for (let i = Math.floor((cx - R + at) / .72); i < (cx + R + at) / .72; i++) {
    const d = k => dice(`grows ${i} ${j} ${k}`), x = i * .72 - at + d('x') * .6, y = j * .72 - at + d('y') * .6, off = Math.hypot(x - cx, y - cy);
    if (off > R - .8) continue;
    const wood = grove(x + at, y + at), pink = drift(x + at, y + at) > .7, luck = d('luck'), what = d('what'), wall = off > R - 1.7;
    if (luck > (wood > .57 ? .55 : wall ? .16 : .03)) continue;  // in groves, with open lawn between them
    const wet = water(x, y), walk = path(x, y);
    if (wet > -.28 || walk < .3 || station(x, y) || plots.some(q => (q.kind === 'beds' || q.kind === 'market' || q.kind === 'orchard') && Math.abs(q.x - x) < 2.7 && Math.abs(q.y - y) < 2.7) || houses.some(h => Math.max(Math.abs(h.x - x), Math.abs(h.y - y)) < h.round + .65) || taken.some(([a, b, w]) => Math.hypot(a - x, b - y) < w)) continue;
    const small = ['sol-bush', 'sol-flower'][+(what > .5)], tall = pink ? PINK[Math.floor(what * 2)] : wet > -1.1 && what < .6 ? PALMS[Math.floor(what * 9) % 2] : what < .7 ? TREES[Math.floor(what * 4.2)] : what < .88 ? 'sol-cypress' : 'sol-fruit';
    const name = luck < .05 || covers(x, y, 26) || Math.abs(y - track) < 2.4 ? small : tall;
    if (!covers(x, y, name === small ? 8 : 26)) add(name, x, y, name === small ? 6 : 22);
  }
  // What's outside: the ruins and burnt trees of the old world, and the first green along the wall.
  const {mid, to} = plan, gone = (x, y) => clear(plan.n, x, y) < .06, all = [], sea = (x, y) => ((x - cx) * .8 + (y - cy) * .9) / 9 - R / 9 - 1.1, rail = y => Math.abs(y - track) < 2.6;
  for (let j = Math.floor((mid - to + at) / 1.5); j < (mid + to + at) / 1.5; j++) for (let i = Math.floor((mid - to + at) / 1.5); i < (mid + to + at) / 1.5; i++) {
    const d = k => dice(`waste ${i} ${j} ${k}`), x = i * 1.5 - at + d('x') * 1.2, y = j * 1.5 - at + d('y') * 1.2, off = Math.hypot(x - cx, y - cy) - R, luck = d('luck');
    if (off < 1.4 || luck > .3 || gone(x, y) || rail(y) || outside(x + at, y + at, off, sea(x, y))[0] > -.35) continue;
    if (off < 3.8) { if (luck < .2) all.push({name: luck < .13 ? 'sol-sprout' : 'sol-bush', x, y, high: 6}); continue; }
    const back = x + y < cx + cy, room = !all.some(o => o.big && Math.hypot(o.x - x, o.y - y) < 6);
    if (luck < (back ? .035 : .012) && off > (back ? 4 : 8) && room) all.push({name: RUINS[Math.floor(d('ruin') * 5)], x, y, high: 90, big: true});
    else if (luck < (back ? .04 : .024) && off > 5 && room) all.push({name: `sol-wreck-${Math.floor(d('ship') * 3)}`, x, y, high: 40, big: true});
    else if (luck < .16) all.push({name: DEAD[Math.floor(d('dead') * 5)], x, y, high: 20});
    else if (luck < .2) all.push({name: `sol-rubble-${+(d('r') < .5)}`, x, y, high: 6});
  }
  return {within: out, beyond: all, path};
}
