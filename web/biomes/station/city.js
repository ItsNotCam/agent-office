// The station close by: one wheel fills the view, with the data center in its hub and the towers on gardens round its ring. More chats than fit there get a second
// ring outside the first, and so on, joined by the spokes. In front a capsule of the cable railway comes in at a dock.
import {dice} from '../../dice.js';
import {BAYER, pen, rgb, rng, sheetOf} from '../../ground.js';
import * as metro from '../../metro.js';
import {PITCH, clear} from '../../traffic.js';
import {facing} from '../../voxel.js';
import {CARTS, CREAM, EMBER, LINE, ORANGE, SATELLITE, SHUTTLE, STAND, coach, stand as pier} from './cars.js';
import {CABLE, HUBS, PAVING, stars} from './land.js';
import {INKS, cloud, pick} from './nebula.js';
import {GARDEN, drawn} from './wheel.js';

const {abs, ceil, cos, floor, hypot, max, min, round, sin, PI} = Math, TAU = 2 * PI, clamp = (v, lo = 0, hi = 1) => max(lo, min(hi, v));
const TOWERS = ['stnband', 'stnteal', 'stncoral', 'stnrose', 'stndish', 'stnslate', 'stnamber'], HUB = 3.2;

// ---------- where the buildings stand ----------

// Ring k is this far from the hub to the middle of its plots, in tiles. Its road is inside those.
const far = k => 3 + 12 * k, ringed = k => ({R: far(k), out: far(k) + 2.6, in: far(k) - 3.9, road: far(k) - 3.12});
const across = ([a, b]) => a - b, down = ([a, b]) => a + b, out = ([a, b]) => hypot(a, b) * PITCH;
const near = (p, q) => abs(across(p) - across(q)) < 2 && abs(down(p) - down(q)) < 3;
const ringOf = p => max(1, ceil((out(p) - 9) / 12));  // a block that's joined onto another sticks out by up to 6 tiles
const rings = [[[0, 0]]];  // the places on each ring, as far out as was asked for until now
// First the ends of the spokes, then the front and the back, then wherever there's room, alike on all four sides.
function places(many) {
  for (let k = rings.length; k <= many; k++) {
    rings.push([]);
    for (const turn of [0, 45, -45, ...Array.from({length: 29}, (_, n) => 42 - 3 * n)]) for (let r = far(k) / PITCH; r < far(k) / PITCH + .16; r += 1 / 32) {
      const [a, b] = [cos, sin].map(f => round(f(turn / 180 * PI) * r * 16) / 16), four = [...new Map([[-b, -a], [-a, -b], [a, b], [b, a]].map(p => p.map(v => v + 0)).map(p => [String(p), p])).values()];
      if (four.some((p, n) => [...rings.flat(), ...four.slice(0, n)].some(q => near(p, q)))) continue;
      rings[k].push(...four);
      break;
    }
  }
  return rings.slice(1, many + 1).flat();
}
const plots = {
  near, out,
  slots: rows => places(ceil(rows / 3)),
  size: cells => max(...cells.map(ringOf)) * 1000,
  // A joined block goes along the ring or out from it, but never in over the road.
  beside: ([a, b]) => { const R = far(ringOf([a, b])), off = p => out(p) < R - .4 ? (R - out(p)) * 9 : out(p) - R; return [[a + 1, b], [a, b + 1], [a, b - 1], [a - 1, b]].sort((p, q) => off(p) - off(q)); },
  keeps: p => places(ringOf(p)).some(q => String(q) === String(p)),
  // The hub is always in the middle, and the cable passes a little in front of the outermost ring.
  frame: cells => { const all = max(ceil((far(max(...cells.map(ringOf))) - 1.3) / PITCH), ceil(max(...cells.flat().map(abs)))); return [-all, all]; },
};

// ---------- the walkways ----------

const GLASS = [0x3a6a8c, 0x7fc4dd, 0xc9f0f6, 0x5a9fc0].map(rgb), WARN = [0x7a2f3a, 0xe0735a, 0xffc0a0, 0xb84c4c].map(rgb), FRAME = [0x54607c, 0xe6ddd0, 0xb4a8ac].map(rgb);
const WIDE = 9, HIGH = 10, kept = new Map(), once = (id, make) => kept.get(id) ?? kept.set(id, make()).get(id);
// A box of glass from one tower to the next, `long` sixteenths of a tile along x or y.
const walkway = (way, long, red) => once(`${way} ${long} ${red}`, () => {
  const W = long + WIDE + 2, H = ceil((long + WIDE) / 2) + HIGH + 3, img = sheetOf(W, H), c = pen(img), image = c.createImageData(W, H), ink = red ? WARN : GLASS, ax = way === 'x' ? WIDE : W - WIDE - 1, ay = HIGH + 1;
  const dot = (u, v, z, colour, a = 255) => { const [x, y] = way === 'x' ? [u, v] : [v, u], i = round(x - y) + ax, j = round((x + y) / 2 - z) + ay; if (i >= 0 && j >= 0 && i < W && j < H) image.data.set([...colour, a], (j * W + i) * 4); };
  for (let u = 0; u < long; u += .5) {
    const rib = floor(u) % 9 === 0 || u > long - 1.2;
    for (let v = 0; v <= WIDE; v += .5) dot(u, v, HIGH, v < 1 || v > WIDE - 1 ? FRAME[1] : rib ? FRAME[2] : ink[2], v < 1 || v > WIDE - 1 || rib ? 255 : 200);
    for (let z = 0; z < HIGH; z++) dot(u, WIDE, z, z < 2 ? FRAME[z ? 1 : 0] : rib ? FRAME[2] : ink[z < 4 ? 0 : z > 7 ? 1 : floor(u / 2 + z) % 9 < 2 ? 2 : 3], z < 2 || rib ? 255 : 225);
  }
  c.putImageData(image, 0, 0);
  return {img, ax, ay};
});
// How far the wall of floor k is from the middle of a tower, in sixteenths of a tile.
const SLIM = [21, 21, 18, 18, 15, 15, 12, 12], wall = (style, k) => style === 'stnteal' || style === 'stnslate' ? SLIM[min(7, k)] : 20;
function link(s, {plot, base, floor: storey}, {group, style, a, b, floors}) {
  const [p, q] = a[0] + a[1] < b[0] + b[1] ? [a, b] : [b, a], way = abs(q[0] - p[0]) > abs(q[1] - p[1]) ? 'x' : 'y', [x, y] = plot(...p), all = floors.length;
  for (const k of all > 3 ? [all - 1, floor(all / 2) - 1] : [all - 1]) if (k >= 0) {
    const off = wall(style, k, way) / 16, at = [1.5 + off, 1.5 - WIDE / 32], [u, v] = way === 'x' ? at : [at[1], at[0]];
    s.things.push({...walkway(way, round((PITCH - 2 * off) * 16), floors[k] === 'red'), x: x + u, y: y + v, z: base + storey * k + 1, order: x + y + 5 + k * .001, group});
  }
}

// ---------- the wheel, and what's behind it ----------

let bed = null;  // it's kept for the next drawing of the same city
const flat = ([r, g, b]) => (0xff000000 | b << 16 | g << 8 | r) >>> 0;
function floorOf(s, wheel, [cx, cy], key) {
  if (bed?.key === key) return bed.img;
  const [left, top, right, bottom] = s.bounds, W = right - left, H = bottom - top, img = sheetOf(W, H), c = pen(img), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer), CELL = 16;
  const u0 = round((cx - cy) * 16 + s.left - left), v0 = round((cx + cy) * 8 + s.top - top), thick = cloud(), w = ceil(W / CELL) + 2, much = new Float32Array(w * (ceil(H / CELL) + 2));
  for (let k = 0; k < much.length; k++) much[k] = thick(k % w * CELL - u0 + 1210, floor(k / w) * CELL - v0 + 640);
  const inks = INKS.map(flat);
  for (let q = 0; q < H / 2; q++) for (let p = 0; p < W / 2; p++) {
    const x = p * 2 / CELL, y = q * 2 / CELL, i = floor(x), j = floor(y), f = x - i, g = y - j, m = j * w + i, v = (much[m] * (1 - f) + much[m + 1] * f) * (1 - g) + (much[m + w] * (1 - f) + much[m + w + 1] * f) * g;
    const one = inks[pick(-9, v, p, q, BAYER[(q & 3) * 4 + (p & 3)])], k = q * 2 * W + p * 2;
    d[k] = one, p * 2 + 1 < W && (d[k + 1] = one);
    if (q * 2 + 1 < H) d[k + W] = one, p * 2 + 1 < W && (d[k + W + 1] = one);
  }
  const pave = PAVING[1], ink = [0, pave[0], pave[1], pave[2], pave[3], pave[4], HUBS, pave[3]].map(n => flat(rgb(n))), shade = ink.map((n, k) => k ? flat(rgb([0, 0x9f8877, 0x927b6f, 0xc4ad90, 0x2f3049, 0x4aa9b4, 0x4b4d60, 0x2b2c44][k])) : 0);
  // The towers' shadows fall to the right, away from the light.
  const dark = (x, y) => wheel.towers.some(([a, b, tall]) => { const u = x - a - 1, v = y - b + 1; const t = clamp((u - v) / 2, 0, tall); return abs(u - t) < 1.05 && abs(v + t) < 1.05; });
  drawn(wheel, true, (i, j, what, colour) => {
    const x = u0 + i, y = v0 + j;
    if (x < 0 || y < 0 || x >= W || y >= H || !what && !colour) return;
    const a = (i + .5) / 16, b = (j + .5) / 8;
    d[y * W + x] = what ? (dark((a + b) / 2, (b - a) / 2) ? shade : ink)[what] : flat(colour);
  });
  c.putImageData(image, 0, 0);
  stars(c, {W, H, tile: (u, v) => { const a = (u - u0) / 16, b = (v - v0) / 8; return [(a + b) / 2, (b - a) / 2]; }, edge: () => 1, wheels: [{x: 0, y: 0, ...wheel}]});
  bed = {key, img};
  return img;
}

// ---------- the cable in front ----------

const SIZE = 1.5, larger = ([l, w, h], paint) => facing([l, w, h].map(v => ceil(v * SIZE)), (u, v, z) => paint(u / SIZE, v / SIZE, z / SIZE));
const CAPSULES = [-1, 1].map(end => larger([26, 10, CABLE + 4], coach(end, [ORANGE, EMBER, CREAM]))), SHIP = larger(SHUTTLE.size, SHUTTLE.paint), STAR = larger(SATELLITE.size, SATELLITE.paint);
const AHEAD = 1.6, HANG = CABLE * SIZE + 2, PIECE = 2, STEEL = [0x3a3c52, 0x9da1b5, 0xd3d6e0, 0x7b7e94].map(rgb);  // how far in front of the blocks the cable is, in tiles, how high in pixels, and how long a piece of it
const cable = () => once('cable', () => {
  const W = PIECE * 16 + 1, H = PIECE * 8 + 7, img = sheetOf(W, H), c = pen(img), image = c.createImageData(W, H);
  for (let i = 0; i < W; i++) for (let q = 0; q < 5; q++) image.data.set([...STEEL[[2, 1, 3, 3, 0][q]], 255], ((q + floor(i / 2)) * W + i) * 4);
  c.putImageData(image, 0, 0);
  return {img, ax: 0, ay: 2};
});
// Gives how far out the way to the dock goes.
function railway(s, n, cy) {
  const y = PITCH * n + AHEAD, {mid, to} = s.city, [i] = metro.station(n), x = i * PITCH + 2.5, off = LINE * SIZE / 16;
  for (let u = floor((mid - to) / PIECE) * PIECE; u < mid + to; u += PIECE) {
    const fade = clear(n, u + 1, y);
    if (fade > .03) s.things.push({...cable(), x: u, y, z: HANG, order: 9250, moves: true, fade});
  }
  s.things.push({...once('pier', () => larger(STAND, pier(1))(0)), x, y: y - off, z: 0, order: 9000});
  return y - off - 1 - cy;
}

// ---------- all of it ----------

let life = null;  // what moves goes on from where it was when the city is drawn again
const LOW = ['stn-low-green', 'stn-low-cafe', 'stn-low-crates', 'stn-low-tanks', 'stn-low-vents'];
function ground(s, plan) {
  const {biome, n, dc, blocks, spans, used, mid, to, plot, stand, widen} = plan, [cx, cy] = plot(...dc).map(v => v + 1.5);
  widen(90, 40, 90, 110);
  s.city = {mid, to}, s.outskirts = 'rgba(0,0,0,0)';
  const towers = blocks.map(b => { const [x, y] = plot(b.i, b.j); return [x + 1.5 - cx, y + 1.5 - cy, .8 + b.floors.length * .42]; }), most = max(...[...used].map(p => { const c = p.split(',').map(Number); return ringOf([c[0] - dc[0], c[1] - dc[1]]); }));
  const clash = (x, y, r) => towers.some(([a, b]) => max(abs(a - x), abs(b - y)) < r), roll = id => dice(`station ${id}`);

  // Between the towers are small buildings and parks, and one place has the shuttle that's in.
  const free = [], greens = [], half = 4;
  for (let k = 1; k <= most; k++) {
    const all = [...places(k).slice(places(k - 1).length).map(p => p.map(v => v * PITCH)), ...Array.from({length: round(far(k) * 1.5)}, (_, m) => m / round(far(k) * 1.5) * TAU).map(a => [cos(a) * far(k), sin(a) * far(k)])];
    for (const [x, y] of all) if (!clash(x, y, half) && !free.some(([a, b]) => max(abs(a - x), abs(b - y)) < half + 1.4)) free.push([x, y]);
  }
  const pad = free.filter(([x, y]) => x > y).sort((p, q) => q[0] + q[1] - p[0] - p[1])[0];
  let last = '';
  for (const [k, p] of free.entries()) {
    const [x, y] = p, luck = roll(`lot ${x} ${y}`);
    if (p === pad) greens.push(p), stand('stn-pad', x + cx - 1.5, y + cy - 1.5).order = x + y + cx + cy;
    else if (luck < .55 && last !== 'park') last = 'park', greens.push(p), stand('stn-park', x + cx - 1.5, y + cy - 1.5).order = x + y + cx + cy;
    else last = '', stand(LOW[(k + floor(luck * 50)) % LOW.length], x + cx - 1.3, y + cy - 1.3).order = x + y + cx + cy;
  }
  const reachOut = railway(s, n, cy), rings = Array.from({length: most}, (_, k) => ringed(k + 1));
  // Whatever fits on its ring stands right on it. Only what's joined on beyond the edge has a platform of its own.
  const over = ([x, y]) => [-1.15, 1.15].some(a => [-1.15, 1.15].some(b => { const r = hypot(x + a, y + b); return !rings.some(q => r < q.out - .1 && r > q.in + .1); }));
  const wheel = {rings, hub: HUB, thick: 1.5, towers, plots: [...towers, ...greens, ...spans.map(({a, b}) => [0, 1].map(k => (plot(...a)[k] + plot(...b)[k]) / 2 + 1.5 - [cx, cy][k]))].filter(over), docks: [[0, 1, reachOut]]};
  const put = (name, x, y) => { stand(name, x + cx - .5, y + cy - .5).order = x + y + cx + cy; }, room = (x, y, r) => !clash(x, y, r) && !free.some(([a, b]) => max(abs(a - x), abs(b - y)) < r);
  const spots = [];  // open deck between the plots, where people are
  for (const {R, out: rim, road} of wheel.rings) {
    for (let m = 0, many = round(R * 1.3); m < many; m++) {  // lamps along the outer edge
      const a = (m + .5) / many * TAU, x = cos(a) * (rim - .45), y = sin(a) * (rim - .45);
      if (room(x, y, 2.3) && hypot(x, y - rim) > 1.8) put('stn-lamp', x, y);
    }
    for (let m = 0, many = round(R * 2.4); m < many; m++) {
      const a = m / many * TAU, x = cos(a) * (R - .3), y = sin(a) * (R - .3), luck = roll(`gap ${R} ${m}`);
      if (!room(x, y, 2.8)) continue;
      if (luck < .3) put(luck < .16 ? 'stn-planter' : 'stn-boxes', x, y);
      else if (luck < .72) spots.push([x, y, luck]);
    }
    for (const a of [.25, .75, 1.25, 1.75]) { const x = cos(a * PI) * (road - .62), y = sin(a * PI) * (road - .62); if (room(x, y, 2.2)) put('stn-lamp', x, y); }
  }
  s.backdrop = floorOf(s, wheel, [cx, cy], `${biome} ${n} ${dc} ${s.bounds} ${wheel.plots}`);
  s.wheels = [bed.wheel ??= {x: cx, y: cy, r: wheel.rings.at(-1).out, ...wheel}];  // lightning passes behind it, see air.js. The same one as long as the floor is, so it's cut out once
  s.land = () => [];

  if (life?.n !== n) life = {n, clock: 3, train: new metro.Metro(n)};
  const mine = life, {train} = mine, line = PITCH * n + AHEAD, edge = wheel.rings.at(-1).out;
  const moving = () => {
    const t = mine.clock, all = [], add = (art, way, x, y, z, order, fade = 1) => fade > .02 && all.push({...art(way), x: x + cx, y: y + cy, z, order: order ?? x + y + cx + cy, moves: true, fade});
    for (const [k, {road}] of wheel.rings.entries()) for (let m = 0, many = 3 + 2 * k; m < many; m++) {  // carts keep right, some each way round
      const back = m % 2 ? -1 : 1, r = road + back * .21, a = back * t * (.9 + m * .07) / r + m * 2.1 + k;
      add(CARTS[(m + k) % CARTS.length], a + back * PI / 2, cos(a) * r, sin(a) * r, 1);
    }
    const walk = (who, x, y, moves, fade = 1) => all.push({name: `stn-crew-${who % 4}-${moves ? floor(t * 5 + who) % 2 : 0}`, x: x + cx - .5, y: y + cy - .5, z: 0, order: x + y + cx + cy, moves: true, fade});
    for (const [k, [x, y, luck]] of spots.entries()) for (let m = 0; m < 1 + (luck * 100 & 1); m++) {  // some stand and talk, some stroll about
      const w = t * .25 + k * 2 + m * 1.1, strolls = (k + m) % 3 === 0;
      walk(k + m, x + (strolls ? sin(w) * .8 : m * .5), y + (strolls ? cos(w * .8) * .8 : m * .12), strolls);
    }
    for (const [k, [u, v]] of [[1, 0], [0, 1], [-1, 0], [0, -1]].entries()) for (const [m, q] of wheel.rings.entries()) {  // over the spokes, there and back
      const from = m ? wheel.rings[m - 1].out : HUB, long = q.in + .4 - from, w = (t * .5 + k * 3.7 + m * 2) % (2 * long + 8), d = w < long ? w : w < long + 4 ? -1 : w < 2 * long + 4 ? 2 * long + 4 - w : -1, side = (w < long ? 1 : -1) * .26;
      if (d >= 0) walk(k + m, u * (from + d) - v * side, v * (from + d) + u * side, true, clamp(min(d, long - d) * 3));
    }
    for (let k = 0; k < 2; k++) {  // a shuttle on its round, and a satellite
      const a = t * .055 + k * 3.4 + 5.6, r = edge + 6 + k * 3;
      if (k) add(STAR, .8 + t * .02, -r * .74, -r * .74 + 4 + sin(t * .1), 60 + sin(t * .4) * 4, -1e5, clear(n, cx - r * .74, cy - r * .74));
      else add(SHIP, a + PI / 2, cos(a) * r, sin(a) * r, 44 + sin(t * .3) * 5, cos(a) + sin(a) > 0 ? 9500 : -1e5, clear(n, cx + cos(a) * r, cy + sin(a) * r));
    }
    metro.show(train, t, (name, x, y, z, order, fade) => all.push({...CAPSULES[+name](0), x: x + 1.2, y: line, z: 2, order, moves: true, fade}), part => ({car: '0', front: '1', back: '1'})[part] ?? null, null, false);
    return all;
  };
  return {step(dt) { mine.clock += dt, train.step(dt); }, moving};
}

export default {many: TOWERS, one: TOWERS, low: ['stn-low-green', 'stn-low-crates', 'stn-low-vents', 'stn-low-cafe', 'stn-low-tanks', 'stn-low-pad'], center: 'stnhub', plots, ground, link};
