// Round and under the towers of a settlement: the grid of the old streets, cracked and flooded in places, and on every block that nobody lives on a ruin, a wild lot, a camp or a sinkhole.
import {dice} from '../../dice.js';
import {BAYER, hills, pen, rgb, sheetOf} from '../../ground.js';
import {PITCH} from '../../traffic.js';
import {falling, flocks} from './falling.js';
import {FLOOD, INKS, PAVING, STREET, hash, pick} from './soil.js';

const {abs, ceil, floor, hypot, max, min, round} = Math;
const FAR = 27, LOT = 5, DIM = .46, DUSK = .46;  // how many tiles of city there are round the towers before it's dark, how wide a block is, how much light there is out there, and how far what nobody lives in is dimmed, so that the chats stand out
const ink = (h, by = 1) => { const [r, g, b] = (Array.isArray(h) ? h : rgb(h)).map(v => round(v * by)); return (0xff000000 | b << 16 | g << 8 | r) >>> 0; };
const tones = by => ({soil: INKS.map(c => ink(c, by)), street: [0, ...PAVING.flat()].map(c => ink(c, by))}), HOME = tones(1.12), IN = tones(.6), OUT = tones(DIM);
const inside = v => (v % PITCH + PITCH) % PITCH;
export const left = (d, R) => { const t = max(0, min(1, (R + FAR - d) / (FAR - 6))); return t * t * (3 - 2 * t); };  // how much light there is so far out

// ---------- what stands where ----------

const row = (name, n) => Array.from({length: n}, (_, k) => `${name}${k}`);
const RUINS = row('ruin', 27), TOWERS = row('tower', 18), TREES = [...row('tree', 5), 'bloom0', 'pine0', 'tree1'], CARS = row('car', 4);
// The blocks that people use besides their towers, as [piece, x, y] on a block of five by five tiles.
const CAMPS = [
  [['tent', 1.2, 1.2], ['tent', 3.6, 1], ['fire', 2.5, 2.9], ['crates', .9, 3.7], ['barrels', 4.2, 2.8], ['line', 3.6, 4.3]],
  [['beds', 1.2, 1.2], ['beds', 3.4, 1.2], ['beds', 1.2, 3.2], ['beds', 3.4, 3.2], ['barrels', 4.6, 4.4]],
  [['watch', 1.2, 1.2], ['box0', 3.6, 1.2], ['box1', 3.4, 3.5], ['bags', 1.2, 3.9], ['flood', .8, 2.9]],
  [['stall', 1.1, 1], ['stall', 3, 1], ['table', 1.2, 3], ['tarp', 3.6, 3.3], ['horse', 4.4, 4.5], ['crates', .8, 4.3]],
  [['solar', 1, 1], ['solar', 2.8, 1], ['motor', 4.4, 1.2], ['truck', 2.2, 3.4], ['mesh', 4.6, 3.8]],
];
const GREAT = {zone: 'zone0', mall: 'mall0', campus: 'campus0', hospital: 'hospital0', hotel: 'hotel0'};

let last = null;
function layout(plan, kind, key) {
  const {used, from, n} = plan, id = [kind, key, n, from, ...[...used].sort()].join(' ');
  if (last?.id === id) return last;
  const homes = [...used].map(p => p.split(',').map(Number)), mid = k => (min(...homes.map(h => h[k])) + max(...homes.map(h => h[k]))) / 2 * PITCH + LOT / 2, X = mid(0), Y = mid(1);
  const R = max(...homes.map(([i, j]) => hypot(i * PITCH + 2.5 - X, j * PITCH + 2.5 - Y))) + 3.6, put = [], own = new Map();
  const has = (i, j) => used.has(`${i},${j}`), taken = new Set(), add = (name, x, y, more) => put.push({name, x, y, ...more});
  // How many dots something may be high on block i, j, before it covers a tower behind it.
  const room = (i, j) => { for (let k = 1; k < 5; k++) if (has(i - k, j - k)) return k * PITCH * 16 - 10; return 999; };
  // What the place is known for: behind the towers and next to them, on two by two blocks.
  let great = null;
  for (let i = -n - 4; i < n + 2; i++) for (let j = -n - 4; j < n + 2; j++) {
    const four = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]];
    if (four.some(([a, b]) => has(a, b)) || homes.some(([a, b]) => a + b < i + j + 2 && abs(a - b - i + j) < 3)) continue;
    // A tower right in front of it would hide it.
    const hidden = homes.filter(([a, b]) => a + b > i + j + 1 && a + b < i + j + 5 && abs(a - b - i + j) < 2).length, x = i * PITCH + 6, y = j * PITCH + 6, cost = hypot(x - X, y - Y) + hidden * 4;
    if (!great || cost < great.cost) great = {i, j, x, y, cost, four};
  }
  great.four.forEach(p => taken.add(String(p))), add(GREAT[kind].slice(0, -1) + floor(dice(`${key} great`) * 3) * 3, great.x, great.y);
  const lo = k => floor(((k ? Y : X) - R - FAR) / PITCH), hi = k => ceil(((k ? Y : X) + R + FAR) / PITCH);
  let hole = null, camps = floor(dice(`${key} camps`) * 5), left = 3;
  for (let i = lo(0); i <= hi(0); i++) for (let j = lo(1); j <= hi(1); j++) {
    if (has(i, j) || taken.has(`${i},${j}`)) continue;
    const roll = k => dice(`og ${i + from},${j + from} ${k}`), x = i * PITCH, y = j * PITCH, d = hypot(x + 2.5 - X, y + 2.5 - Y), luck = roll('what'), one = (list, k) => list[floor(roll(k) * list.length)], tall = room(i, j);
    if (d > R + FAR + 3) continue;
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => has(i + a, j + b)), edge = () => { for (let k = 0; k < 4; k++) if (roll(`e${k}`) < .5) add(one([...TREES, 'bush0', 'bush1', 'fern'], `t${k}`), x + [.4, 4.7, .3, 4.6][k], y + [4.8, .5, .4, 4.7][k]); };
    if (next && !hole && luck < .3) { hole = [x + 2.5, y + 2.5], own.set(`${i},${j}`, 'hole'); add('hole', ...hole, {order: x + y}), add('reeds', x + 4.4, y + .9), add('tree0', x + .3, y + .3); continue; }
    if (next && left && luck > .35) { own.set(`${i},${j}`, 'camp'); for (const [name, a, b] of CAMPS[camps % 5]) add(name, x + a, y + b); camps++, left--; continue; }
    if (d < R + 5 ? luck < .15 : luck < .07) {  // a lot of tall grass, with what was left in it
      own.set(`${i},${j}`, 'straw');
      for (const [a, b] of [[1.3, 1.3], [3.7, 1.4], [1.3, 3.7], [3.7, 3.7]]) { const s = roll(`s${a}${b}`), da = roll(`a${a}${b}`) - .5, db = roll(`b${a}${b}`) - .5; add(s < .5 ? 'straw0' : s < .72 ? 'straw1' : s < .86 ? 'fern' : 'bush1', x + a + da, y + b + db); }
      if (roll('left') < .6) add(one(['bus', 'truck', 'car3', 'car0', 'tree2', 'dead', 'car1'], 'l'), x + 2.6, y + 2.6);
      edge();
      continue;
    }
    if (luck < .19 && tall > 70) { add(one(['crane', 'heap0', 'heap2'], 'c'), x + 2.4, y + 2.4), add('heap1', x + 4, y + 1), edge(); continue; }
    if (luck < .27) { add('copse' + floor(roll('w') * 3), x + 1.6, y + 1.6), add('copse' + floor(roll('v') * 3), x + 3.8, y + 3.4), add(one(TREES, 'u'), x + 3.8, y + .9), add('bush0', x + .9, y + 3.9); continue; }
    const back = i + j < (X + Y) / PITCH - 1;
    if (back && tall > 230 && luck > .6) add(one(TOWERS, 'n'), x + 2.5, y + 2.5);
    else if (tall > 100) add(one(RUINS, 'n'), x + 2.5, y + 2.5);
    else { add('heap0', x + 2, y + 2), add('heap2', x + 3.8, y + 3.2), add('heap1', x + 1, y + 4); }
    edge();
  }
  // In the streets: wrecks, lamps, and green that has come through.
  for (let i = lo(0); i <= hi(0); i++) for (let j = lo(1); j <= hi(1); j++) for (let k = 0; k < 4; k++) {
    const roll = q => dice(`og street ${i + from},${j + from} ${k} ${q}`), a = roll('at') * PITCH, side = 5.35 + roll('side') * 1.3, [x, y] = k % 2 ? [i * PITCH + a, j * PITCH + side] : [i * PITCH + side, j * PITCH + a], luck = roll('what');
    if (great.four.some(([p, q]) => x > p * PITCH - .5 && x < p * PITCH + 6.5 && y > q * PITCH - .5 && y < q * PITCH + 6.5) || hypot(x - X, y - Y) > R + FAR) continue;
    if (luck < .5) add(luck < .13 ? CARS[floor(roll('car') * 4)] : luck < .16 ? 'lamp' : luck < .18 ? 'signal' : luck < .2 ? 'shelter' : luck < .32 ? 'bush1' : luck < .4 ? 'fern' : luck < .44 ? 'heap1' : luck < .47 ? 'straw1' : 'bush0', x, y);
  }
  return last = {id, kind, key, X, Y, R, put, own, great, homes};
}

// ---------- the floor ----------

// Paints all of it as one picture, in dots of two by two.
function floorOf(s, plan, {X, Y, R, own, great}) {
  const u = s.left + (X - Y) * 16, v = s.top + (X + Y) * 8, far = ceil((R + FAR) * 16 * Math.SQRT2), W = 2 * far, H = far, off = plan.from * PITCH, [cx, cy] = [round(u), round(v)], w = W >> 1, h = H >> 1;
  const small = sheetOf(w, h), c = pen(small), image = c.createImageData(w, h), d = new Uint32Array(image.data.buffer), {slab, pale, kerb, tar, line, crack: gap, worn} = STREET;
  const dull = hills('overgrown ground', 8), dry = hills('overgrown grass', 4), rag = hills('overgrown rags', 1.4), crack = hills('overgrown cracks', 2.2), grown = hills('overgrown streets', 3.2), pool = hills('overgrown pools', 6);
  s.bounds = [cx - far, cy - (far >> 1), cx - far + W, cy - (far >> 1) + H], s.fade = {x: cx, y: cy, r: far, at: f => left(f * (R + FAR), R)};
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const a = (i * 2 + 1 - far) / 16, e = (j * 2 + 1 - (far >> 1)) / 8, x = X + (a + e) / 2, y = Y + (e - a) / 2, away = hypot(x - X, y - Y);
    if (away > R + FAR) continue;
    const b = BAYER[(j & 3) * 4 + (i & 3)], wx = x + off, wy = y + off, p = inside(x), q = inside(y), I = floor(x / PITCH), J = floor(y / PITCH), id = `${I},${J}`;
    const wild = grown(wx, wy) * .75 + hash(i >> 1, j) * .25, split = abs(crack(wx, wy) - .5), wet = pool(wx, wy) + (rag(wx, wy) - .5) * .1, road = max(p, q) - LOT;  // how far into the street it is
    const what = own.get(id), used = plan.used.has(id), to = used && road < .22 ? HOME : away + (b - .5) * 4 < R + 2 ? IN : OUT, of = great.four.some(([m, n]) => m === I && n === J);
    let n = 0, tint = (dull(wx, wy) - .5) * 5 + (dry(wx, wy) - .5) * 4 + (rag(wx, wy) - .5) * 1.4 - .1;
    if (road > 0 && wet > .765) tint = FLOOD + (wet - .765) * 22;
    else if (road > .22) {
      const mid = p > LOT && q > LOT ? 9 : p > LOT ? p - 6 : q - 6, along = p > LOT ? wy : wx;
      n = wild > .7 ? 0 : split < .012 ? gap : abs(mid) < .05 && ((along * 1.2) % 1 + 1) % 1 < .55 && wild < .56 ? line : wild > .52 || hash(i, j) < .03 ? worn : tar;
    }
    else if (road > .1) n = wild > .66 ? 0 : kerb;
    else if (used || of || road > -.45 || p < .45 || q < .45) n = wild > (used ? .62 : .56) ? 0 : (floor(wx * 2) + floor(wy * 2)) % 2 ? hash(floor(wx * 2), floor(wy * 2)) < .2 ? pale : slab : split < .014 ? gap : hash(floor(wx * 2), floor(wy * 2)) < .14 ? worn : slab;
    else if (what === 'straw') tint = 1.2 + rag(wx, wy) * 1.6;
    else if (what === 'camp') tint = -1.7 + rag(wx, wy) * 1.2;
    d[k] = n ? to.street[n] : to.soil[pick(0, tint, i, j, b)];
  }
  c.putImageData(image, 0, 0);
  const sheet = sheetOf(W, H), g = pen(sheet), haze = g.createRadialGradient(far, 0, 0, far, 0, far);
  g.imageSmoothingEnabled = false, g.drawImage(small, 0, 0, W, H);
  for (let f = 0; f <= 1.001; f += .04) haze.addColorStop(min(1, f), `rgba(0,0,0,${1 - left(f * (R + FAR), R)})`);
  g.save(), g.globalCompositeOperation = 'destination-out', g.translate(0, far >> 1), g.scale(1, .5), g.fillStyle = haze, g.fillRect(0, -far * 2, W, far * 4), g.restore();
  sheet.reach = s.bounds, s.backdrop = sheet;
}

// ---------- all of it ----------

export const ground = kind => (s, plan) => {
  const key = plan.own?.group.slice(5) ?? kind, all = layout(plan, kind, key), {X, Y, R, put, homes} = all;
  const u = s.left + (X - Y) * 16, v = s.top + (X + Y) * 8, wide = (R + 3) * 16 * Math.SQRT2, more = (...sides) => sides.map(k => max(0, ceil(k)));
  plan.widen(...more(wide - u, wide * .5 + 60 - v, u + wide - s.w, v + wide * .5 + 34 - s.h));
  floorOf(s, plan, all);
  for (const {name, x, y, order = x + y} of put) {
    const fade = left(hypot(x - X, y - Y), R), far = fade < 1;
    if (fade < .05) continue;
    Object.assign(s.put(`og-m-${name}`, x, y, {solid: false, z: 0}), {order, dim: DUSK, ...far && {moves: true, fade}});
    if (name === 'fire' || name === 'flood') s.lights.push({kind: 'lamp', where: 'floor', flat: true, x, y, r: 56});
  }
  // Chunks come off what's round the towers, and birds go over.
  const spots = put.filter(p => /ruin|tower/.test(p.name) && hypot(p.x - X, p.y - Y) < R + 14).map(p => [`og-m-${p.name}`, p.x, p.y]), falls = falling(spots.sort((p, q) => dice(`${p}`) - dice(`${q}`)).slice(0, 14)), birds = flocks(X - R - 8, Y - R - 8, 2 * R + 16, 150);
  return {step() {}, moving: () => [...falls(s.clock).map(f => ({...f, dim: DUSK})), ...birds(s.clock)]};
};
// Two towers of one chat hang together by a bridge of planks.
export function gangway(s, {plot, stand, roof}, {group, a, b}) {
  const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [k, l] = i === a[0] && j === a[1] ? b : a, [x, y] = plot(i, j), way = i === k ? 'y' : 'x', z = min(roof(i, j), roof(k, l)) - 9;
  Object.assign(stand(`og-gang-${way}`, x + (way === 'x' ? 5 : 1.5), y + (way === 'x' ? 1.5 : 5), z), {group, order: x + y + 6.4});
}
