// The city you zoom into, on the moon. Every building stands on a white platform of its own under a glass dome, and tubes of glass lead from one to the next.
// Where a tube has to turn there's a small dome, a garden or a square, and on the bare dust between them stand landers, solar panels, dishes and diggers.
// Nobody goes outside without a suit, so what moves is in the tubes, or drives.
import {clear, dice, PITCH} from '../../traffic.js';
import {BAYER, hills, patches, pen, sheetOf, tiled} from '../../ground.js';
import * as metro from '../../metro.js';
import {CARTS, rover, truck} from './cars.js';
import {WIDE, glass, tube} from './dome.js';
import {DUST, FURNISH, pad, pit, shadow} from './dust.js';

const {abs, atan2, ceil, cos, floor, hypot, max, min, round, sin, sqrt, PI} = Math, cap = (v, lo, hi) => max(lo, min(hi, v));
const HOME = 3.3, REACH = {home: HOME, green: 2.7, square: 2.7, hub: 1.75}, WALK = {home: 2.66, green: 1.75, square: 1.8, hub: .5};  // tiles: how far a dome reaches, and how far from its middle people walk
const HALF = .62, EDGE = 5;  // half as wide as a tube, and how high a platform stands above the dust, in pixels
const middle = v => v * PITCH + 2.5, spot = (x, y) => [(x - y) * 16, (x + y) * 8];

// ---------- the plan ----------

// Which blocks have a dome and which tubes join them, as {nodes: Map of "i,j", tubes}. Every building can be reached from every other, by as few new blocks
// as it takes. It goes by where a block is, so most of it stays as chats come and go.
function network({n, dc, used, from, spans}) {
  const roll = (i, j, k) => dice(`${i + from},${j + from} ${k}`), nodes = new Map(), tubes = [], joined = new Set(), key = (i, j) => `${i},${j}`;
  const add = (i, j, kind) => { if (!nodes.has(key(i, j))) nodes.set(key(i, j), {i, j, kind, x: middle(i), y: middle(j), r: REACH[kind], walk: WALK[kind], tubes: []}); return nodes.get(key(i, j)); };
  const join = (a, b) => {
    const [p, q] = a.i + a.j < b.i + b.j ? [a, b] : [b, a], id = `${p.i},${p.j} ${q.i},${q.j}`;
    if (joined.has(id)) return;
    joined.add(id);
    const t = {id, a: p, b: q, way: p.j === q.j ? 'x' : 'y'};
    tubes.push(t), p.tubes.push(t), q.tubes.push(t);
  };
  for (const p of used) add(...p.split(',').map(Number), 'home');
  const [stop] = metro.station(n), inside = (i, j) => i >= 0 && j >= 0 && i < n && j < n, near = (i, j) => [[i + 1, j], [i, j + 1], [i - 1, j], [i, j - 1]].filter(p => inside(...p));
  for (const {a, b} of spans) join(nodes.get(key(...a)), nodes.get(key(...b)));
  const last = add(stop, n - 1, used.has(key(stop, n - 1)) ? 'home' : 'square');  // where the way from the metro comes in
  // From what's joined so far, the nearest building that isn't, again and again.
  const reached = new Set(), flood = p => { const todo = [p]; for (const q of todo) if (!reached.has(q)) reached.add(q), todo.push(...q.tubes.map(t => t.a === q ? t.b : t.a)); };
  flood(nodes.get(key(...dc)));
  while ([...nodes.values()].some(p => !reached.has(p))) {
    const cost = new Map(), came = new Map(), todo = [...reached].map(p => [0, p.i, p.j]);
    for (const [, i, j] of todo) cost.set(key(i, j), 0);
    let end = null;
    while (todo.length) {
      todo.sort((p, q) => p[0] - q[0]);
      const [d, i, j] = todo.shift(), here = nodes.get(key(i, j));
      if (here && !reached.has(here)) { end = here; break; }
      for (const [u, v] of near(i, j)) { const e = d + (nodes.has(key(u, v)) ? .6 : 1 + roll(u, v, 'way') * .5); if (e < (cost.get(key(u, v)) ?? 1e9)) cost.set(key(u, v), e), came.set(key(u, v), [i, j]), todo.push([e, u, v]); }
    }
    let at = [end.i, end.j];
    for (let to = came.get(key(...at)); to; at = to, to = came.get(key(...at))) {
      const luck = roll(...to, 'kind'), a = nodes.get(key(...at)), b = add(...to, luck < .4 ? 'green' : luck < .68 ? 'square' : 'hub');
      join(a, b);
    }
    flood(end);
  }
  // More gardens beside them, on blocks that nothing else needs.
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!nodes.has(key(i, j)) && roll(i, j, 'garden') < .3) {
    const to = near(i, j).map(p => nodes.get(key(...p))).find(p => p && p.tubes.length < 4);
    if (to) join(add(i, j, roll(i, j, 'kind') < .7 ? 'green' : 'square'), to);
  }
  return {nodes, tubes, last};
}
// What's on a block without a dome.
function outdoors(i, j, n, from) {
  const luck = dice(`${i + from},${j + from} what`), out = min(i, j) < 0 || max(i, j) >= n ? 0 : -.1;
  return luck < .11 ? 'solar' : luck < .19 ? 'pad' : luck < .24 ? 'ear' : luck < .31 ? 'dig' : luck < .36 ? 'drill' : luck < .47 + out ? 'works' : luck < .72 ? 'crater' : 'rocks';
}
const WORKS = ['luna-low-vault', 'luna-low-tanks', 'luna-low-power', 'luna-low-homes', 'luna-low-lab', 'luna-low-tanks'];

// Everything that's worked out once for a city that hasn't changed: its domes, what stands outside, and the picture of the ground.
let last = null;
function layout(plan) {
  if (last?.plan === plan) return last;
  const {n, dc, used, from, mid, to, spans} = plan, key = `${n} ${from} ${[...used].sort().join(' ')} ${spans.map(s => `${s.a}-${s.b}`).join(' ')}`;
  if (last?.key === key) return last.plan = plan, last;
  const net = network(plan), camps = [], reach = ceil(to / PITCH) + 1, [stop] = metro.station(n), far = [-1.5, 7 * n - .65];
  for (let i = -reach; i < n + reach; i++) for (let j = -reach; j < n + reach; j++) {
    const x = middle(i), y = middle(j), left = clear(n, x, y);
    if (net.nodes.has(`${i},${j}`) || left < .06 || j === n && abs(i - stop) < 2) continue;
    const roll = k => dice(`${i + from},${j + from} ${k}`), what = outdoors(i, j, n, from), twice = [[i - 1, j], [i, j - 1], [i - 1, j - 1], [i + 1, j - 1]].some(p => outdoors(...p, n, from) === what), inner = i >= 0 && j >= 0 && i < n && j < n ? .3 : .8;
    const kind = i === n && j === -1 ? 'rocket' : what !== 'crater' && (j === n || twice) ? 'rocks' : what;  // no two of a kind side by side, and nothing tall in front of the metro
    camps.push({i, j, kind, x: x + (roll('x') - .5) * inner, y: y + (roll('y') - .5) * inner, roll, left});
  }
  const rocket = camps.find(p => p.kind === 'rocket');
  // Rovers go round three sides of the city, and off to one side.
  const [a, b] = far, line = pts => { const out = []; for (let k = 1; k < pts.length; k++) { const [p, q] = [pts[k - 1], pts[k]], d = hypot(q[0] - p[0], q[1] - p[1]); for (let t = 0; t < d; t += .25) out.push([p[0] + (q[0] - p[0]) * t / d, p[1] + (q[1] - p[1]) * t / d]); } for (let m = 0; m < 5; m++) for (let k = 1; k < out.length - 1; k++) out[k] = [0, 1].map(c => (out[k - 1][c] + out[k][c] * 2 + out[k + 1][c]) / 4); return out; };
  const roads = [line([[a, b - 1.4], [a, a + 2.4], [a + 2.4, a], [b - 2.4, a], [b, a + 2.4], [b, b - 1.4]]), line([[a - .75, b - 4], [a - .75, a + 1.4], [a - 3, a - 2.2], [a - 5, a - 9], [a - 5, mid - to * .8]]), line([[b + .75, b - 5], [b + .75, a + 1], [b + 4, a - 1.6], [mid + to * .8, a - 3.4]])];
  return last = {key, plan, ...net, camps, rocket, roads, ground: null, life: last?.life ?? null};
}

// ---------- the ground, as one picture ----------

const [PAVE, SLAB, SEAM, CURB, WALL, FOOT, LINE, BED, LEAF, SOIL, WARN, WATER, SHADE] = [0xb0b2c0, 0xbdbfcb, 0x9a9cad, 0xe3e3ea, 0x7d8096, 0x4a4b60, 0x7fe3ea, 0x36703c, 0x5d9a48, 0x5b4a48, 0xe07a34, 0x5fb4d6, 0x1a1826].map(h => (0xff000000 | (h & 255) << 16 | h & 0xff00 | h >> 16) >>> 0);
function paint(all, plan, [l, t, r, b], [left, top]) {
  const {n, from, mid, to} = plan, W = r - l, H = b - t, sheet = sheetOf(W, H), c = pen(sheet), x0 = l - left, y0 = t - top, at = from * PITCH;  // the spot of the picture's corner, counted from tile 0, 0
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
  const {nodes, camps, roads, tubes} = all, busy = (x, y, more) => [...nodes.values()].some(p => hypot(p.x - x, p.y - y) < p.r + .5 + more) || tubes.some(({a, b, way}) => way === 'x' ? abs(y - a.y) < 1.1 + more && x > a.x && x < b.x : abs(x - a.x) < 1.1 + more && y > a.y && y < b.y);
  const roadside = roads.flatMap(line => line.filter((_, k) => k % 3 === 0)), clearOf = (x, y, more) => !busy(x, y, more) && !roadside.some(p => hypot(p[0] - x, p[1] - y) < more + .6);
  const crater = (x, y, size, kind) => { const img = pit(size, kind), [u, v] = on(x, y); c.drawImage(img, round((u - img.width / 2) / 2) * 2, round((v - img.height / 2) / 2) * 2); };
  for (const p of camps) if (p.kind === 'crater') crater(p.x, p.y, 20 + floor(p.roll('size') * 12), floor(p.roll('look') * 8));
  const had = camps.filter(p => p.kind !== 'rocks').map(p => [p.x, p.y, 2.9]);
  for (let i = floor((mid - to) / 2.6); i * 2.6 < mid + to; i++) for (let j = floor((mid - to) / 2.6); j * 2.6 < mid + to; j++) {
    const roll = m => dice(`pit ${round(i + at / 2.6)} ${round(j + at / 2.6)} ${m}`), x = (i + roll('x')) * 2.6, y = (j + roll('y')) * 2.6, luck = roll('size'), size = luck < .5 ? 3 : luck < .8 ? 4 + floor(roll('s') * 4) : luck < .95 ? 8 + floor(roll('s') * 5) : 14 + floor(roll('s') * 6), wide = size / 11.3;
    if (roll('is') > .62 || !clearOf(x, y, wide) || had.some(p => hypot(p[0] - x, p[1] - y) < p[2] + wide + .2)) continue;
    had.push([x, y, wide]), crater(x, y, size, floor(roll('look') * 8));
  }
  const dot = (x, y, ink, a) => { const [u, v] = on(x, y); c.globalAlpha = a, c.fillStyle = ink, c.fillRect(round(u / 2) * 2, round(v / 2) * 2, 2, 2); };
  for (const line of roads) for (let k = 1; k < line.length - 1; k++) {  // the tracks of rovers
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

  // The platforms and the ways between them, dot for dot.
  const full = c.getImageData(0, 0, W, H), px = new Uint32Array(full.data.buffer), set = (i, j, ink) => { if (i >= 0 && j >= 0 && i < W && j < H) px[j * W + i] = ink; };
  const dim = (i, j, much) => { if (i < 0 || j < 0 || i >= W || j >= H || BAYER[(j >> 1 & 3) * 4 + (i >> 1 & 3)] > much) return; px[j * W + i] = SHADE; };
  const lies = (x, y) => ((floor(x) + floor(y)) & 1 ? SLAB : PAVE), seam = (x, y) => abs(x - round(x)) < .035 || abs(y - round(y)) < .035;
  for (const p of nodes.values()) {  // what each throws on the dust: a dark edge, and a shadow to the right
    const [mx, my] = on(p.x, p.y).map(round), R = (p.r + .12) * WIDE;
    for (let j = -ceil(R / 2) - 3; j <= R / 2 + 14; j++) for (let i = -ceil(R) - 8; i <= R + 26; i++) {
      const e = hypot(i, (j - EDGE) * 2) / R, f = hypot(i - 14, (j - EDGE - 5) * 2) / R;
      if (e < 1.09) dim(mx + i, my + j, e < 1.03 ? 1 : .5);
      else if (f < 1) dim(mx + i, my + j, .7);
    }
  }
  const strips = [];
  for (const {a, b, way} of tubes) {
    const from = a.r - .1, long = PITCH - a.r - b.r + .2, w = HALF + .16;
    strips.push([way, way === 'x' ? a.x + from : a.x, way === 'x' ? a.y : a.y + from, long, w]);
  }
  if (all.lift) strips.push(['y', all.lift.x, all.lift.y, all.lift.long, HALF + .16]);
  for (const [way, x, y, long, w] of strips) {
    const [u, v] = on(x, y), s = way === 'x' ? 1 : -1;
    for (let t = 0; t < long; t += 1 / 32) for (let e = -w; e <= w; e += 1 / 32) {
      const i = round(u + s * (t - e) * 16), j = round(v + (t + e) * 8), d = abs(e);
      if (e > w - 1 / 20) for (let q = 1; q <= EDGE; q++) set(i, j + q, q === EDGE ? FOOT : WALL), q > 2 || dim(i + 3, j + EDGE + q + 1, .6);
      set(i, j, d > w - .06 ? CURB : d > HALF - .16 && d < HALF - .08 ? (floor(t * 4) % 2 ? LINE : SLAB) : seam(t, 0) ? SEAM : lies(t, 0));
    }
  }
  for (const p of nodes.values()) {
    const [mx, my] = on(p.x, p.y).map(round), R = (p.r + .04) * WIDE, ways = p.tubes.map(t => t.way === 'x' ? (t.a === p ? 0 : PI) : t.a === p ? PI / 2 : -PI / 2), kind = p.kind;
    if (p === all.last) ways.push(PI / 2);
    for (let i = -ceil(R); i <= R; i++) {  // its side, where it faces us
      const low = sqrt(max(0, R * R - i * i)) / 2;
      for (let q = 0; q <= EDGE; q++) set(mx + i, my + floor(low) + q, q === EDGE ? FOOT : i > R * .3 ? FOOT : WALL);
    }
    for (let j = -ceil(R / 2); j <= R / 2; j++) for (let i = -ceil(R); i <= R; i++) {
      if (i * i + j * j * 4 > R * R) continue;
      const u = (i + .5) / 16, v = (j + .5) / 8, x = (u + v) / 2, y = (v - u) / 2, d = hypot(x, y), a = atan2(y, x), side = max(abs(x), abs(y));
      const way = ways.some(w => { const q = x * cos(w) + y * sin(w), e = abs(x * sin(w) - y * cos(w)); return q > 0 && e < .5; });
      let ink = seam(x + p.x, y + p.y) ? SEAM : lies(x + p.x, y + p.y);
      const ring = (lo, hi) => d > lo && d < hi, rows = (inner, ink) => (floor(inner * 5) % 2 ? ink : SOIL);
      if (ring(p.r - .3, p.r - .2)) ink = floor(a * p.r * 2.2) % 2 ? LINE : SLAB;  // a strip of light all round
      else if (kind === 'home') {  // beds along the sides that nothing leads to
        const bed = d < p.r - .45 && side > 1.86 && min(abs(x), abs(y)) < 1.15;
        if (side < 1.72) ink = side > 1.62 ? CURB : PAVE;
        else if (bed && !way && !ways.some(w => x * cos(w) + y * sin(w) > 1.7)) ink = side < 1.94 || min(abs(x), abs(y)) > 1.07 || d > p.r - .53 ? CURB : rows(side, floor(min(abs(x), abs(y)) * 9) % 3 ? BED : LEAF);
        else if (way && side > 1.72 && side < 1.95) ink = floor((x - y) * 6) % 2 ? WARN : FOOT;  // the threshold of its lock
      } else if (kind === 'green') {
        const part = floor((a + PI) / (PI / 4)), gap = abs((a + PI) / (PI / 4) - round((a + PI) / (PI / 4))) * PI / 4 * d < .13;
        if (d < 1.35) ink = gap ? SLAB : d > 1.25 || d < .32 ? CURB : rows(d * 1.3, part % 2 ? BED : LEAF);
        else if (ring(2.02, 2.36) && !way) ink = d < 2.08 || d > 2.3 ? CURB : rows(a * 2.6 + 9, part % 3 ? LEAF : BED);
      } else if (kind === 'square') {
        if (d < 1.02) ink = d > .88 ? CURB : (floor(d * 9 + a) % 3 ? WATER : LINE);
        else if (ring(1.12, 1.2)) ink = LINE;
        else if (ring(2, 2.34) && !way && abs(sin(a * 2)) > .5) ink = d < 2.07 || d > 2.27 ? CURB : floor(a * 14) % 3 ? BED : LEAF;
      } else if (ring(.85, .98) || ring(.2, .3)) ink = WARN;
      set(mx + i, my + j, ink);
    }
  }
  if (all.lift) {  // where the stairs of the metro come down
    const {foot: [x, y]} = all.lift, [mx, my] = on(x, y).map(round), R = 1.35 * WIDE;
    for (let j = -ceil(R / 2); j <= R / 2 + EDGE; j++) for (let i = -ceil(R); i <= R; i++) {
      const e = hypot(i, j * 2);
      if (e < R) set(mx + i, my + j, e > R - 2 ? CURB : e > R - 7 && e < R - 5 ? LINE : seam((i / 16 + j / 8) / 2 + .5, (j / 8 - i / 16) / 2 + .5) ? SEAM : SLAB);
      else if (hypot(i, (j - EDGE) * 2) < R) set(mx + i, my + j, hypot(i, (j - EDGE + 1) * 2) < R ? WALL : FOOT);
    }
  }
  c.putImageData(full, 0, 0);

  // Far out it goes into the dark, and there are stars.
  const cx = -x0, cy = mid * 16 - y0, wide = to * 16 * Math.SQRT2, haze = c.createRadialGradient(cx, 0, 0, cx, 0, wide);
  for (let f = 0; f <= 1.001; f += .05) haze.addColorStop(min(1, f), `rgba(0,0,0,${1 - clear(n, mid + f * to, mid)})`);
  haze.addColorStop(1, '#000');
  c.save(), c.globalCompositeOperation = 'destination-out', c.translate(0, cy), c.scale(1, .5), c.fillStyle = haze, c.fillRect(0, -cy * 2, W, H * 2), c.restore();
  c.globalCompositeOperation = 'destination-over';
  for (let k = 0; k < W * H / 5200; k++) { const u = dice(`star ${k} u`) * W, v = dice(`star ${k} v`) * H, luck = dice(`star ${k}`); if (hypot(u - cx, (v - cy) * 2) > wide * .84) c.fillStyle = luck < .12 ? '#ffffff' : luck < .4 ? '#b9b7cc' : '#6d6b84', c.fillRect(floor(u / 2) * 2, floor(v / 2) * 2, 2, 2); }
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

const INSIDE = .7;  // things under a dome are drawn between its two halves, so what's near its edge counts as nearer to its middle
const within = (p, x, y) => p.x + p.y + (x + y - p.x - p.y) * INSIDE;
function domes(s, plan, all) {
  const figure = ({img, ax, ay}, x, y, order, z = 0) => s.things.push({img, ax, ay, x, y, z, order});
  const put = (p, name, x, y) => Object.assign(s.put(name, x - .5, y - .5, {solid: false, z: 0}), {order: within(p, x, y)});
  for (const p of all.nodes.values()) {
    const {x, y, r, kind, i, j} = p, roll = k => dice(`${i + plan.from},${j + plan.from} ${k}`), c = x + y, R = round(r * WIDE), tall = plan.roof(i, j);
    // It's as high as its building needs: the far corner of the roof, and what stands on that, have to fit under the glass.
    const need = tall === null ? 0 : tall + 26, high = sqrt(max(0, max(need / .8, need + 26) ** 2 - R * R / 4)), pull = kind === 'home' ? max(1, high / (R * sqrt(.75))) : kind === 'hub' ? .8 : .86;
    const {back, front} = glass(R, {pull, ribs: kind === 'hub' ? 6 : 8, dot: 1, wide: kind === 'home' ? 1.25 : 1.05, beams: pull > 1.35 ? [.3, .56, .8] : [.42, .76], foot: false});
    figure(back, x, y, c - r * 1.03), figure(front, x, y, c + r * 1.03);
    const ways = p.tubes.map(t => t.way === 'x' ? (t.a === p ? 0 : 2) : t.a === p ? 1 : 3);
    if (p === all.last) ways.push(1);
    if (kind === 'home') {
      for (const side of [2, 3]) if (!ways.includes(side)) for (const e of [-.75, .75]) put(p, `luna-tree-${floor(roll(`tree ${side}${e}`) * 3)}`, x + (side === 2 ? -2.36 : e), y + (side === 2 ? e : -2.36));
      for (const side of [0, 1]) if (!ways.includes(side)) put(p, 'luna-bed', x + (side ? -.3 : 2.36), y + (side ? 2.36 : -.3));
      put(p, `luna-tree-${floor(roll('corner') * 3)}`, x + 1.98, y - 1.98), put(p, `luna-tree-${floor(roll('other') * 3)}`, x - 1.98, y + 1.98);
    }
    if (kind === 'green') for (let k = 0; k < 7; k++) { const a = k * PI / 4 + .39 + roll('turn') * .2, d = k % 2 ? .82 : 2.1; if (roll(`t${k}`) < .85 && !ways.some(w => abs(sin((a - w * PI / 2) / 2)) < .3 && d > 1.5)) put(p, `luna-tree-${floor(roll(`tree ${k}`) * 3)}`, x + cos(a) * d, y + sin(a) * d); }
    if (kind === 'square') { put(p, 'luna-pool', x, y); for (const k of [0, 1, 2, 3]) { const a = k * PI / 2 + PI / 4; put(p, k % 2 ? `luna-tree-${floor(roll(`tree ${k}`) * 3)}` : 'luna-bed', x + cos(a) * 2.05, y + sin(a) * 2.05); } }
    s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: x + (kind === 'home' ? 2 : 0), y: y + (kind === 'home' ? 2 : 0), r: kind === 'hub' ? 22 : 30});
  }
  for (const t of all.tubes) {
    const {a, b, way} = t, long = PITCH - a.r - b.r, x = way === 'x' ? a.x + a.r : a.x, y = way === 'x' ? a.y : a.y + a.r, {back, front} = tube(way, max(.3, long), {half: HALF});
    figure(back, x, y, a.x + a.y + a.r * 1.03 + .04), figure(front, x, y, a.x + a.y + PITCH - b.r * 1.03 - .04);
  }
  for (const p of all.camps) for (const [name, x, y] of standing(p)) Object.assign(s.put(name, x, y, {solid: false, z: 0}), {moves: true, fade: clear(plan.n, x, y)});
  if (all.lift) {
    const {x, y, long, foot: [u, v]} = all.lift, {back, front} = tube('y', long, {half: HALF, ends: [true, true]});
    figure(back, x, y, x + y + .1), figure(front, x, y, x + y + long);
    const small = glass(round(1.35 * WIDE), {pull: 1.15, ribs: 6, dot: 1, wide: 1.05, foot: false});
    figure(small.back, u, v, 9290), figure(small.front, u, v, 9460);
  }
}

// The metro in its tube of glass, on stilts past the front of the city.
const rail = hung => part => ['car', 'front', 'back'].includes(part) && hung ? `lunamag-${part}` : `lunarail-${part}`;
function overhead(s, plan) {
  const {n, mid, to, hung} = plan, y = PITCH * n + .5, [i] = metro.station(n), stop = [i * PITCH + .25, i * PITCH + 4.75], LONG = 3;
  metro.build(s, n, rail(hung), false);
  const put = ({img, ax, ay}, x, y, z, order, fade) => s.things.push({img, ax, ay, x, y, z, order, moves: true, fade});
  const piece = (from, to_, last) => { for (let x = from; x < to_ - .01; x += LONG) { const long = min(LONG, to_ - x), fade = clear(n, x + 1.5, y), {back, front} = tube('x', long, {half: .54, high: 21, hoop: 1.5, ends: [false, last && x + LONG >= to_ - .01], rail: false}); if (fade > .02) put(back, x, y, 26, 9150 + x * .01, fade), put(front, x, y, 26, 9280 + x * .01, fade); } };
  piece(stop[0] - ceil((stop[0] - (mid - to)) / LONG) * LONG, stop[0], true), piece(stop[1], mid + to, false);
  const hall = tube('x', stop[1] - stop[0], {half: 1.02, high: 30, hoop: 1.5, ends: [true, true], rail: false});  // a wider one over the platform
  put(hall.back, stop[0], y + .5, 26, 9080, 1), put(hall.front, stop[0], y + .5, 26, 9450, 1);
}

// ---------- what moves ----------

// People and carts who go from dome to dome: round the building, along a tube, and on. Which way they take is up to the dice.
class Life {
  constructor(all, from) {
    this.all = all, this.from = from, this.trips = 0;
    const nodes = [...all.nodes.values()].filter(p => p.tubes.length);
    this.those = nodes.length ? Array.from({length: min(70, nodes.length * 4)}, (_, k) => { const p = nodes[k % nodes.length], q = {k, cart: k % 5 === 4, who: k % 4, pace: k % 5 === 4 ? 1.15 : .55 + dice(`pace ${k}`) * .2, wait: 0}; this.leave(q, p, null); q.d = dice(`from ${k}`) * q.long; return q; }) : [];
  }
  leave(q, p, by) {  // from dome `p`, to which it came by the tube `by`
    const others = p.tubes.filter(t => t !== by), all = others.length ? others : p.tubes, t = all[floor(dice(`${q.k} ${++this.trips}`) * all.length)], on = t.a === p, next = on ? t.b : t.a, way = (t.way === 'x' ? 0 : PI / 2) + (on ? 0 : PI);
    const old = q.way === undefined ? way + PI : q.way + PI, [c, s] = [cos(way), sin(way)], w = q.cart ? .26 : .3 - q.k % 3 * .12, side = [-s * w, c * w], pts = [];
    let turn = ((way - old + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
    if (abs(turn) > 3) turn = PI * (q.k % 2 ? 1 : -1);
    const steps = max(1, ceil(abs(turn) / .2));
    for (let k = 0; k <= steps; k++) { const a = old + turn * k / steps; pts.push([p.x + cos(a) * p.walk, p.y + sin(a) * p.walk, p]); }
    pts.push([p.x + c * (p.r - .1) + side[0], p.y + s * (p.r - .1) + side[1], p], [p.x + c * (PITCH - next.r + .1) + side[0], p.y + s * (PITCH - next.r + .1) + side[1], t], [next.x - c * next.walk, next.y - s * next.walk, next]);
    let long = 0;
    for (const [k, a] of pts.entries()) a[3] = k ? long += hypot(a[0] - pts[k - 1][0], a[1] - pts[k - 1][1]) : 0;
    Object.assign(q, {pts, long, d: 0, way, to: next, by: t, at: 1});
  }
  step(dt) {
    for (const q of this.those) {
      if (q.wait > 0) { q.wait -= dt; continue; }
      q.d += dt * q.pace;
      if (q.d >= q.long) { this.leave(q, q.to, q.by); if (dice(`stop ${this.trips}`) < .3) q.wait = 1 + dice(`long ${this.trips}`) * 6; }
    }
  }
  moving(clock) {
    return this.those.map(q => {
      while (q.at < q.pts.length - 1 && q.pts[q.at][3] < q.d) q.at++;
      while (q.at > 1 && q.pts[q.at - 1][3] > q.d) q.at--;
      const [a, b] = [q.pts[q.at - 1], q.pts[q.at]], f = cap((q.d - a[3]) / (b[3] - a[3] || 1), 0, 1), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, where = b[2];
      const tunnel = where.way !== undefined, order = tunnel ? where.a.x + where.a.y + where.a.r * 1.03 + .06 + (PITCH - (where.a.r + where.b.r) * 1.03 - .14) * cap((x + y - where.a.x - where.a.y - where.a.r) / (PITCH - where.a.r - where.b.r || 1), 0, 1) : within(where, x, y);
      if (q.cart) { const art = CARTS[q.k % CARTS.length](atan2(b[1] - a[1], b[0] - a[0])); return {...art, x, y, z: 0, order, moves: true, fade: 1}; }
      return {name: `luna-crew-${q.who}-${q.wait > 0 ? 0 : floor(clock * 5 + q.k) % 2}`, x: x - .5, y: y - .5, z: 0, order, moves: true, fade: 1};
    });
  }
}
// Rovers and trucks on their tracks, astronauts by whatever they work on, and a rocket.
export const FLAMES = [0, 1, 2].map(n => () => { const img = sheetOf(12, 26), c = img.getContext('2d'); for (const [w, h, ink] of [[10, 13 + n * 4, '#e07a34'], [6, 10 + n * 3, '#ffd58a'], [3, 6 + n * 2, '#ffffff']]) for (let y = 0; y < h; y++) { const q = max(1, w * (1 - y / h)); c.fillStyle = ink, c.fillRect(floor(6 - q / 2), y, floor(q), 1); } return {img, ax: 6, ay: 0}; });
const puff = n => { const R = 14 + n * 9, img = sheetOf(2 * R, R + 2), c = img.getContext('2d'); for (let k = 0; k < 90; k++) { const a = k * 2.4, d = R * (.62 + .36 * ((k * 37 % 90) / 90)); c.fillStyle = k % 3 ? '#a3a1af' : '#dedce1', c.fillRect(floor((R + cos(a) * d) / 2) * 2, floor((R / 2 + sin(a) * d / 2) / 2) * 2, 4 - (n > 3) * 2, 2); } return {img, ax: R, ay: R / 2}; };
let art = null;  // made when they're first needed, as a worker loads this file as well
// The rocket at x, y: it stands on its pad, leaves, and comes back.
export function launch({x, y}, z, clock) {
  art ??= {flames: FLAMES.map(f => f()), puffs: [0, 1, 2, 3, 4, 5].map(puff)};
  const k = (clock + 20) % 110, up = k < 50 ? 0 : k < 64 ? (k - 50) ** 2 * 3.1 : k < 90 ? 9999 : k < 104 ? (104 - k) ** 2 * 3.1 : 0, lit = k > 47.5 && k < 64 || k > 89 && k < 104.4;
  if (up >= 620) return [];
  const fade = min(1, (620 - up) / 160), over = up > 6 ? 60 : 0, out = [{name: 'luna-rocket', x: x - 1, y: y - 1, z: z + up, order: x + y + 2 + over, moves: true, fade}];
  if (lit) out.push({...art.flames[floor(clock * 14) % 3], x, y, z: z + up + 1, order: x + y + 2.01 + over, moves: true, fade});
  if (lit && up < 90) { const n = floor(clock * 9) % 6; for (const q of [n, (n + 3) % 6]) out.push({...art.puffs[q], x, y, z: z - 2, order: x + y - 3, moves: true, fade: (1 - up / 90) * (1 - q / 7)}); }
  return out;
}
// Astronauts round {x, y, z}: they walk a bit, stand and look, and walk on, in long low hops.
export function stroll({x, y, z = 0, far, who, from, way}, clock) {
  const k = (clock + from) / 9, n = floor(k), f = min(1, (k - n) * 2.2), a = way + n * 2.4, b = a + 2.4, px = cos(a) * far + (cos(b) - cos(a)) * far * f, py = sin(a) * far + (sin(b) - sin(a)) * far * f, hop = f < 1 ? abs(sin((clock + from) * 3.4)) * 3 : 0;
  return {name: `luna-suit-${who}-${f < 1 ? floor((clock + from) * 3.4 / PI) & 1 : 0}`, x: x + px - .5, y: y + py - .5, z: z + hop, order: x + y + px + py, moves: true, fade: 1};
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
  const {n, from, hung, biome} = plan, all = layout(plan), [i] = metro.station(n);
  if (!all.lift) {  // the way from the metro's stairs to the dome of the nearest block: under the track
    const x = i * PITCH + 4.3, p = all.last, y = p.y + sqrt(p.r * p.r - (x - p.x) ** 2), foot = [x, PITCH * n + 4.35];
    all.lift = abs(x - p.x) < p.r - .3 ? {x, y, long: foot[1] - 1.2 - y, foot} : null;
  }
  plan.widen(60, 36, 60, 90);
  const {bounds} = s;
  if (!all.ground) all.ground = paint(all, plan, bounds, [s.left, s.top]);
  all.ground.reach = bounds, s.backdrop = all.ground;
  domes(s, plan, all), overhead(s, plan);
  if (train?.n !== n || train.biome !== biome) train = Object.assign(new metro.Metro(n), {biome});
  if (all.life?.all !== all) all.life = new Life(all, from);
  const {life} = all, trucks = all.roads.flatMap((line, k) => [rover, truck, rover].slice(0, k ? 1 + k % 2 : 3).map((what, m) => ({line, step: .25, what, from: dice(`truck ${k} ${m}`) * 300, pace: .6 + dice(`fast ${k} ${m}`) * .3, wait: 7})));
  const suits = all.camps.filter(p => ['pad', 'solar', 'dig', 'drill', 'ear', 'works'].includes(p.kind) && p.left > .3).flatMap((p, k) => Array.from({length: 1 + k % 2}, (_, m) => ({x: p.x, y: p.y, far: 2 + dice(`far ${k} ${m}`) * .5, who: (k + m) % 4, from: dice(`suit ${k} ${m}`) * 99, way: k + m * 2, left: p.left})));
  return {
    step(dt) { life.step(dt), train.step(dt); },
    moving() {
      const out = life.moving(s.clock), add = (name, x, y, z, order, fade = 1) => out.push({name, x, y, z, order, moves: true, fade});
      for (const t of trucks) { const [x, y, way] = drive(t, s.clock), fade = clear(n, x, y); if (fade > .02) out.push({...t.what(way), x, y, z: 0, order: x + y, moves: true, fade}); }
      for (const q of suits) out.push({...stroll(q, s.clock), fade: q.left});
      if (all.rocket) out.push(...launch(all.rocket, 0, s.clock).map(o => ({...o, fade: o.fade * all.rocket.left})));
      metro.show(train, s.clock, add, rail(hung), 'luna-crew', false);
      return out;
    },
  };
}
// Two buildings of one chat are joined by a bridge high up, from wall to wall and through the glass of both domes. It comes in two halves: one is behind the
// glass of the first dome, the other in front of that of the second.
export function bridge(s, {plot, stand, base}, {group, a, b, floors}) {
  const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [x, y] = plot(i, j), way = a[0] === b[0] ? 'y' : 'x', c = middle(i) + middle(j), looks = ['on', 'on2', 'on3'];
  const levels = floors.length > 3 ? [0, 2] : [0];
  for (const f of levels) for (const half of [0, 1]) {
    const look = looks.includes(floors[f]) ? 'on' : floors[f], name = `luna-bridge-${way}-${look}-${half}`, d = 3 + half * 2;
    Object.assign(stand(name, x + (way === 'x' ? d : 1), y + (way === 'x' ? 1 : d), base + 1 + f * 11), {group, order: c + (half ? PITCH - HOME * 1.03 + .02 : HOME * 1.03 - .02) + f * .001, dark: `luna-bridge-${way}-off-${half}`});
  }
}
