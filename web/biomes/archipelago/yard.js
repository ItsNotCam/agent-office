// Round and under the towers of a town: an island with streets of coral sand, and on every block that nobody lives on a farm, a market, a chapel or a grove. Past the beach there are huts over the water,
// boats at anchor and rocks that stand straight up out of the sea, and one street goes on over a bridge to the next island.
import {BOATS, wake} from '../../boats.js';
import {BAYER, hills, pen, rgb, rng, sheetOf} from '../../ground.js';
import {INKS, pick} from '../../isles.js';
import {station} from '../../metro.js';
import {streets} from '../../streets.js';
import {PITCH, clear, dice} from '../../traffic.js';
import {creatures} from './alive.js';
import {PAVING, hash, slab} from './soil.js';

const {PI, abs, atan2, ceil, cos, exp, floor, hypot, log, max, min, round, sin, sqrt} = Math;
const ROUND = 12.6, BEACH = 2.7;  // tiles: how far the land reaches from the middle of a building's block, and how wide the beach is
const WET = 11;  // so many of the sea's inks are water
const DUSK = .3, HOME = 1.06, LAND = .74, SEA = .9;  // how far what nobody lives in is dimmed, so that the chats stand out, and how much light there is round the towers, on the rest of the island and on the sea
const inside = v => (v % PITCH + PITCH) % PITCH;
const bay = hills('coast', 8), cape = hills('cape', 3.4);

// ---------- where the land ends ----------

// How far a spot is out at sea, in tiles, and below 0 on land. It follows the buildings, and the station and the great place have land under them too.
function coast({n, used, from}, great) {
  const spots = [...used].map(p => p.split(',').map(v => v * PITCH + 2.5)), [i, j] = station(n), stop = [i * PITCH + 2.5, j * PITCH + 1.5];
  for (const at of [stop, [great.x, great.y]]) {
    const near = spots.reduce((a, b) => hypot(a[0] - at[0], a[1] - at[1]) <= hypot(b[0] - at[0], b[1] - at[1]) ? a : b), far = hypot(near[0] - at[0], near[1] - at[1]);
    for (let d = 0; d < far - 3; d += 5) spots.push([0, 1].map(k => at[k] + (near[k] - at[k]) * d / far));
  }
  const at = from * PITCH;  // so the coast stays as the city grows
  return (x, y) => {
    let sum = 0;
    for (const [u, v] of spots) sum += exp(-hypot(x - u, y - v) / 2.2);
    return -2.2 * log(sum + 1e-30) - ROUND + (bay(x + at, y + at) - .5) * 9 + (cape(x + at, y + at) - .5) * 2.4;
  };
}
// The same from a grid, as it's asked for every dot.
function shore(plan, great) {
  const {mid, to} = plan, exact = coast(plan, great), low = floor(mid - to) - 2, many = ceil(to * 2) + 5, at = new Float32Array(many * many);
  for (let j = 0, k = 0; j < many; j++) for (let i = 0; i < many; i++, k++) at[k] = exact(low + i, low + j);
  return (x, y) => {
    const u = max(0, min(many - 1.01, x - low)), v = max(0, min(many - 1.01, y - low)), i = floor(u), j = floor(v), a = u - i, b = v - j, k = j * many + i;
    return (at[k] * (1 - a) + at[k + 1] * a) * (1 - b) + (at[k + many] * (1 - a) + at[k + many + 1] * a) * b;
  };
}

// ---------- what stands where ----------

const PLACES = ['rice', 'market', 'garden', 'chapel', 'shops', 'theatre', 'pool', 'pavilion', 'pottery', 'bungalows', 'shrine', 'boathouse'];
const PALMS = ['palm0', 'palm1', 'palm2', 'palm4', 'palm0', 'palm3'], WOODS = ['jungle0', 'jungle1', 'banyan', 'mango', 'flame', 'bamboo', 'banana', 'jungle0', 'screw'], FLOWERS = ['hibiscus', 'marigold', 'fern', 'fan', 'grass', 'flowers', 'hibiscus'];
const STRAND = ['shade0', 'shade1', 'lounge', 'canoe', 'boards', 'hammock', 'fire', 'rack', 'guard', 'crates', 'lounge', 'shade0', 'bar', 'fish'];
// Blocks without one great thing on them, as [piece, x, y] on a block of five by five tiles.
const YARDS = [
  [['fruit', 1.1, 1.1], ['fish', 3.2, 1.1], ['bar', 1.4, 3.5], ['bench', 3.6, 3], ['crates', 4.3, 4.2], ['pots', 4.4, 1.9]],
  [['well', 2.4, 2.3], ['bench', .9, 2.6], ['flame', 1, .9], ['flowers', 3.9, 1.1], ['hammock', 3.8, 3.8], ['scooter', 1.2, 4.3]],
  [['patch', 1, 1], ['patch', 2.9, 1], ['patch', 1, 2.9], ['patch', 2.9, 2.9], ['pots', 4.4, 1.6], ['crates', 4.3, 3.6], ['banana', .5, 4.5]],
  [['hammock', 1.4, 1.4], ['fire', 2.9, 3], ['lounge', 4, 1.4], ['tiki', 1, 3.4], ['torch', 4.4, 4.2], ['boards', .8, 4.6]],
];
const HARBOUR = ['stilts', 'fishfarm', 'liftnet', 'floating', 'yacht', 'outrigger', 'catamaran', 'trawler', 'rowboat'], OPEN = ['karst2', 'karst1', 'ship', 'karst0', 'karst4', 'sunken', 'karst3', 'freighter', 'karst5', 'light', 'karst6', 'wreck', 'karst0', 'karst7'];
const ROOM = {sunken: 4.6, light: 4.4, ship: 2, freighter: 3, wreck: 3, karst0: 1.3, karst2: 2, karst4: 2};

let last = null;
function layout(plan, kind, key) {
  const {used, from, n, dc, mid} = plan, id = [kind, key, n, from, ...[...used].sort()].join(' ');
  if (last?.id === id) return last;
  const homes = [...used].map(p => p.split(',').map(Number)), X = homes.reduce((t, p) => t + p[0], 0) / homes.length * PITCH + 2.5, Y = homes.reduce((t, p) => t + p[1], 0) / homes.length * PITCH + 2.5, put = [], has = (i, j) => used.has(`${i},${j}`), deck = dc[1] * PITCH + 5, stop = `${station(n)}`, own = new Map();
  const add = (name, x, y, more) => put.push({name, x, y, ...more});
  // What the town is known for: behind the towers and next to them, on two by two blocks.
  let great = null;
  for (let i = -3; i < n + 1; i++) for (let j = -3; j < n; j++) {
    const four = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]];
    if (four.some(([a, b]) => has(a, b) || `${a},${b}` === stop) || j === dc[1] || homes.some(([a, b]) => a + b < i + j + 2 && abs(a - b - i + j) < 3)) continue;
    const hidden = homes.filter(([a, b]) => a + b > i + j + 1 && a + b < i + j + 5 && abs(a - b - i + j) < 2).length, x = i * PITCH + 6, y = j * PITCH + 6, cost = hypot(x - X, y - Y) + hidden * 4;
    if (!great || cost < great.cost) great = {x, y, cost, four: new Set(four.map(String))};
  }
  great ??= {x: -2 * PITCH + 6, y: -2 * PITCH + 6, four: new Set(['-2,-2', '-1,-2', '-2,-1', '-1,-1'])};
  add(`${kind}1`, great.x, great.y);
  const out = shore(plan, great);
  // How many dots something may be high on block i, j, before it covers a tower behind it.
  const room = (i, j) => { for (let k = 1; k < 5; k++) if (has(i - k, j - k)) return k * PITCH * 16 - 10; return 999; };
  const lo = floor((mid - plan.to) / PITCH), hi = ceil((mid + plan.to) / PITCH), order = [];
  for (let i = lo; i <= hi; i++) for (let j = lo; j <= hi; j++) {
    const x = i * PITCH, y = j * PITCH, name = `${i},${j}`;
    if (has(i, j) || great.four.has(name) || name === stop || [[.2, .2], [4.8, .2], [.2, 4.8], [4.8, 4.8], [2.5, 2.5]].some(([a, b]) => out(x + a, y + b) > -1.2)) continue;
    order.push([dice(`isle block ${i + from},${j + from}`), i, j]);
  }
  // Each place comes once before any comes again, so that no two blocks side by side are the same.
  let turn = floor(dice(`${key} places`) * PLACES.length), yards = floor(dice(`${key} yards`) * 4);
  for (const [luck, i, j] of order.sort((p, q) => p[0] - q[0])) {
    const x = i * PITCH, y = j * PITCH, roll = k => dice(`isle ${i + from},${j + from} ${k}`), one = (list, k) => list[floor(roll(k) * list.length)], tall = room(i, j);
    if (luck < .56 && tall > 70) {
      own.set(`${i},${j}`, 'place'), add(PLACES[turn++ % PLACES.length], x + 2.5, y + 2.5);
      [[.3, 4.6], [4.7, .4], [.3, .4], [4.8, 4.8]].forEach(([a, b], k) => { if (roll(`e${k}`) < .8) add(one(k === 3 ? FLOWERS : [...PALMS, ...FLOWERS], `t${k}`), x + a, y + b); });
    }
    else if (luck < .78) { own.set(`${i},${j}`, 'yard'); for (const [what, a, b] of YARDS[yards++ % YARDS.length]) add(what, x + a, y + b); add(one(PALMS, 'p'), x + .3, y + .3), add(one(FLOWERS, 'f'), x + 4.7, y + 4.7); }
    else for (const [k, a, b] of [[0, 1, 1], [1, 2.6, .9], [2, 4.2, 1.2], [3, .9, 2.8], [4, 2.6, 2.7], [5, 4.3, 3], [6, 1.2, 4.4], [7, 2.9, 4.4]]) if (roll(`g${k}`) < .86) add(one(k > 5 ? FLOWERS : roll(`h${k}`) < .3 ? PALMS : WOODS, `w${k}`), x + a + (roll(`x${k}`) - .5) * .7, y + b + (roll(`y${k}`) - .5) * .7);
  }
  // The strand, and green wherever a block is cut off by it.
  const mine = (x, y, more = 1) => homes.some(([i, j]) => x > i * PITCH - more && x < i * PITCH + 5 + more && y > j * PITCH - more && y < j * PITCH + 5 + more), filled = (x, y) => { const k = `${floor(x / PITCH)},${floor(y / PITCH)}`; return own.has(k) || great.four.has(k) || k === stop || order.some(([, i, j]) => `${i},${j}` === k); };
  for (let x = floor(mid - plan.to); x < mid + plan.to; x += 1.5) for (let y = floor(mid - plan.to); y < mid + plan.to; y += 1.5) {
    const at = from * PITCH, roll = k => dice(`strand ${x + at} ${y + at} ${k}`), a = x + roll('x'), b = y + roll('y'), deep = out(a, b), luck = roll('what');
    if (deep > -.6 || mine(a, b, 2.2) || b > deck - .6 && b < deck + 2.8 || abs(b - n * PITCH - .5) < 1.2 && roll('rail') < .8) continue;
    if (deep > -BEACH + .3) { if (luck < .24) add(PALMS[floor(luck * 25)], a, b); else if (luck < .42) add(STRAND[floor(roll('k') * STRAND.length)], a, b); continue; }
    if (filled(a, b) || inside(a) > 4.9 && deep < -BEACH - .4 || inside(b) > 4.9 && deep < -BEACH - .4) continue;
    if (luck < .7) add(luck < .4 ? WOODS[floor(roll('w') * WOODS.length)] : luck < .55 ? PALMS[floor(roll('w') * PALMS.length)] : FLOWERS[floor(roll('w') * FLOWERS.length)], a, b);
  }
  // Out at sea: what belongs to the town close by, rocks and ships further off.
  const stands = [], sea = (list, many, lo, hi, far) => {
    let k = floor(dice(`${key} sea ${lo}`) * list.length), had = 0;
    for (let t = 0; t < 900 && had < many; t++) {
      const roll = w => dice(`${key} sea ${lo} ${t} ${w}`), x = mid + (roll('x') - .5) * 2 * plan.to, y = mid + (roll('y') - .5) * 2 * plan.to, name = list[k % list.length], r = ROOM[name] ?? far, deep = out(x, y);
      if (deep < lo + r * .6 || deep > hi || clear(n, x, y) < .3 || abs(y - deck - 1) < r + 2.2 || abs(y - n * PITCH) < r + 2 || stands.some(s => hypot(s[0] - x, s[1] - y) < s[2] + r)) continue;
      // It may not stand before a tower.
      if (homes.some(([i, j]) => { const a = i * PITCH + 2.5, b = j * PITCH + 2.5; return x + y > a + b && x + y < a + b + 15 && abs(x - y - a + b) < 5; })) continue;
      stands.push([x, y, r]), add(name, x, y, {sea: true}), k++, had++;
    }
  };
  sea(HARBOUR, 9, .5, 2.9, 1.3), sea(OPEN, 13, 7, 99, 2.4);
  return last = {id, kind, key, put, own, great, homes, out, deck, stop};
}

// ---------- the floor ----------

const ink = (h, by) => { const [r, g, b] = (Array.isArray(h) ? h : rgb(h)).map(v => min(255, round(v * by))); return (0xff000000 | b << 16 | g << 8 | r) >>> 0; };
const tones = by => ({land: INKS.map(c => ink(c, by)), street: [0, ...PAVING[1]].map(c => ink(c, by))}), HOMES = tones(HOME), ISLE = tones(LAND), WATER = INKS.map((c, k) => ink(c, k < WET ? SEA * 1.2 : SEA)), DECK = [0x6b4329, 0x8d5f38, 0xa8744a].map(c => ink(c, LAND + .1));
function floorOf(s, plan, {own, great, out, deck, stop}) {
  const {n, mid, to, used, from} = plan, far = ceil(to * 16 * Math.SQRT2), W = 2 * far, H = far, cx = round(s.left), cy = round(s.top + mid * 16), off = from * PITCH, w = W >> 1, h = H >> 1;
  const small = sheetOf(w, h), c = pen(small), image = c.createImageData(w, h), d = new Uint32Array(image.data.buffer), tone = hills('isle lawns', 5), worn = hills('isle paving', 1.6), [SLAB, , KERB, ROAD, WORN] = [1, 2, 3, 4, 5];
  s.bounds = [cx - far, cy - (far >> 1), cx - far + W, cy - (far >> 1) + H], s.fade = {x: cx, y: cy, r: far, at: f => clear(n, mid + f * to, mid)};
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    const a = (i * 2 + 1 - far) / 16, e = (j * 2 + 1 - (far >> 1)) / 8, x = mid + (a + e) / 2, y = mid + (e - a) / 2;
    if (hypot(x - mid, y - mid) > to) continue;
    let deep = out(x, y);
    const b = BAYER[(j & 3) * 4 + (i & 3)], wx = x + off, wy = y + off, over = y - deck;
    if (deep > -.3 && over > 0 && over < 2) { d[k] = over < .2 || over > 1.8 ? DECK[0] : DECK[1 + floor(wx * 3) % 2]; continue; }  // the bridge
    if (deep > 0) {
      if (deep < .2 && max(out(x + 1.5, y), out(x - 1.5, y), out(x, y + 1.5), out(x, y - 1.5)) < .45) deep = -.1;  // where it's shallow all over it's wet sand, not foam
      else { d[k] = WATER[pick(over > 1.9 && over < 3.4 ? deep + 1.6 : deep * 1.15, 1, i, j)]; continue; }  // the bridge throws a shadow
    }
    const p = inside(x), q = inside(y), id = `${floor(x / PITCH)},${floor(y / PITCH)}`, road = max(p, q) - 5, grown = worn(wx, wy) * .8 + hash(i >> 1, j) * .2, homely = used.has(id) || road > -.1 && [[0, 0], [2, 0], [0, 2], [2, 2]].some(([u, v]) => used.has(`${floor((x + u) / PITCH)},${floor((y + v) / PITCH)}`)), to_ = homely ? HOMES : ISLE;
    let m = 0;
    if (deep < -BEACH + (grown - .5) * .9 && !great.four.has(id) || great.four.has(id) && road < 0) {
      if (road > .16) m = p > 5 && q > 5 ? ROAD : grown < .44 ? WORN : ROAD;
      else if (road > 0) m = grown > .76 ? 0 : KERB;
      else if (homely || id === stop) m = grown > .8 ? 0 : slab(wx, wy);
      else if (great.four.has(id)) m = grown > .6 ? 0 : slab(wx, wy);
      else if (road > -.5 || p < .5 || q < .5) m = grown > .5 ? 0 : slab(wx, wy);
      else if (own.get(id) === 'yard') m = grown > .42 ? 0 : SLAB;
    }
    d[k] = m ? to_.street[m] : to_.land[pick(max(-9, min(-.1, deep)), 1.2 + (tone(wx, wy) - .5) * 4.4, i, j)];
  }
  c.putImageData(image, 0, 0);
  const sheet = sheetOf(W, H), g = pen(sheet), haze = g.createRadialGradient(far, 0, 0, far, 0, far);
  g.imageSmoothingEnabled = false, g.drawImage(small, 0, 0, W, H);
  for (let f = 0; f <= 1.001; f += .04) haze.addColorStop(min(1, f), `rgba(0,0,0,${1 - s.fade.at(f)})`);
  g.save(), g.globalCompositeOperation = 'destination-out', g.translate(0, far >> 1), g.scale(1, .5), g.fillStyle = haze, g.fillRect(0, -far * 2, W, far * 4), g.restore();
  sheet.reach = s.bounds, s.backdrop = sheet;
}

// ---------- the boats ----------

// Some boats that sail round the island, further out one than the other. They're lost from sight where the bridge is.
function fleet(plan, {out, deck, put}) {
  const {n, dc} = plan, r = rng(`fleet ${n}`), middle = [dc[0] * PITCH + 2.5, dc[1] * PITCH + 2.5], LEGS = 180, rocks = put.filter(p => p.sea).map(p => [p.x, p.y, (ROOM[p.name] ?? 1.6) + .6]);
  const most = 2 * plan.to + 20, ring = off => {  // how far from the middle it sails, each way: outside all the land there, bays and all
    const reach = Array.from({length: LEGS}, (_, k) => { const a = k / LEGS * 2 * PI, [c, v] = [cos(a), sin(a)]; let d = most; while (d > 6 && out(middle[0] + c * d, middle[1] + v * d) > off) d -= .5; return d; });
    const wide = reach.map((_, k) => max(...[-8, -5, -2, 0, 2, 5, 8].map(m => reach[(k + m + LEGS) % LEGS])));
    return wide.map((_, k) => { let sum = 0; for (let m = -9; m <= 9; m++) sum += wide[(k + m + LEGS) % LEGS]; return sum / 19; });
  };
  const all = [[BOATS[0], 3.8, 1.05], [BOATS[1], 5, .5], [BOATS[2], 6.5, .6], [BOATS[4], 4.4, .45], [BOATS[3], 7.5, .55]].map(([art, off, pace]) => ({art, way: ring(off), pace: r() < .5 ? pace : -pace, a: r() * LEGS}));
  const at = ({way}, a) => { const k = floor(a), f = a - k, d = way[(k + LEGS) % LEGS] * (1 - f) + way[(k + 1) % LEGS] * f, w = a / LEGS * 2 * PI; return [middle[0] + cos(w) * d, middle[1] + sin(w) * d]; };
  return {
    step(dt) { for (const b of all) { const [p, q] = [at(b, b.a), at(b, (b.a + .5) % LEGS)]; b.a = (b.a + b.pace * dt / max(.05, hypot(q[0] - p[0], q[1] - p[1])) / 2 + LEGS) % LEGS; } },
    moving: () => all.flatMap(b => {
      const [x, y] = at(b, b.a), [u, v] = at(b, (b.a + Math.sign(b.pace) * 1.5 + LEGS) % LEGS), way = atan2(v - y, u - x), by = min(9, ...rocks.map(q => hypot(q[0] - x, q[1] - y) - q[2])), fade = clear(n, x, y) * max(0, min(1, (abs(y - deck - 1) - 2.5) / 3, by));
      if (fade < .02) return [];
      const boat = {x, y, z: 0, order: x + y, moves: true, fade};
      return [{...boat, ...wake(way), order: x + y - .4, fade: fade * .7}, {...boat, ...b.art(way)}];
    }),
  };
}

// ---------- all of it ----------

let now = null;  // the layout that the streets' traffic asks for, as it's the same function for every drawing
const drives = streets({
  tiles: Object.fromEntries(['road', 'zebra', 'pave', 'grass', 'dirt', 'water', 'bank'].map(name => [name, ''])),  // the floor is a picture of its own
  low: [], outside: () => ({ground: '', put: []}), parks: {kinds: [], edge: []},
  trees: 'isle-m-palm3', lamps: 'islelantern', signals: null, stops: {bay: null, shelter: 'isleshelter'},
  vehicles: {car: ['islebuggy-white', 'islebuggy-taxi', 'islebuggy-red', 'islebuggy-blue'], moto: ['islescoot-red', 'islescoot-teal'], bus: ['islebus'], parked: []},
  beyond(x, y) { return now.out(x + .5, y + .5) < -BEACH || y === now.deck || y === now.deck + 1 ? null : ''; },
});
let boats = null, sheet = null;  // kept when the city is drawn again, so nothing jumps
export const ground = kind => (s, plan) => {
  const key = plan.own?.group.slice(5) ?? kind, all = now = layout(plan, kind, key), {put, out, deck} = all, {n, mid, to} = plan;
  plan.widen(70, 20, 70, 50);
  const {step, moving} = drives(s, plan);
  s.land = () => [];
  const at = [s.left, s.top, plan.from].join();
  if (sheet?.all === all && sheet.at === at) Object.assign(s, sheet.has); else floorOf(s, plan, all), sheet = {all, at, has: {backdrop: s.backdrop, bounds: s.bounds, fade: s.fade}};
  for (const {name, x, y} of put) {
    const fade = clear(n, x, y);
    if (fade < .05) continue;
    Object.assign(s.put(`isle-m-${name}`, x, y, {solid: false, z: 0}), {order: x + y, dim: DUSK, ...fade < 1 && {moves: true, fade}});
    if (name === 'fire' || name === 'torch') s.lights.push({kind: 'lamp', where: 'floor', flat: true, x, y, r: 48});
  }
  for (let x = floor(mid - to); x < mid + to; x++) if (out(x + .5, deck + 1) > -.5) for (const [name, y, order] of [['span-front', deck + 1, .6], ['span-back', deck, -.6]]) {
    const fade = clear(n, x + .5, y);
    if (fade > .05) Object.assign(s.put(name, x, y, {solid: false, z: 0}), {order: x + y + order, dim: DUSK, ...fade < 1 && {moves: true, fade}});
  }
  if (boats?.all !== all) boats = {...fleet(plan, all), all, alive: creatures(Array.from({length: 400}, (_, k) => [mid + (dice(`${key} whale ${k}`) - .5) * 2 * to, mid + (dice(`${key} whale ${k} y`) - .5) * 2 * to]).filter(([x, y]) => out(x, y) > 8 && clear(n, x, y) > .5 && !put.some(p => p.sea && hypot(p.x - x, p.y - y) < 4)).slice(0, 5), [mid - to * .8, mid - to * .2, to * 1.6], 120)};
  const sails = boats;
  return {step(dt) { step(dt), sails.step(dt); }, moving: () => [...sails.moving(), ...moving(), ...sails.alive(s.clock)]};
};
