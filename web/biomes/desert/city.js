// The desert's city: an old town of sandy lanes and paved squares inside a wall with gates, and the dunes round it. The wall goes round the blocks
// next to any chat's, so it moves out as chats come, and every building stays where it is.
import {BAYER, rng} from '../../ground.js';
import {dice} from '../../dice.js';
import {floorsOver, streets} from '../../streets.js';
import {PITCH, reach} from '../../traffic.js';
import meadow from '../meadow/city.js';
import {paint, pick} from './land.js';
import {mesa} from './wild.js';
import {some} from '../../some.js';

const SQUARES = ['dzkasbah', 'dzarcade', 'dzwhite', 'dzrose', 'dzsolar'];
const LOW = ['dz-low-souk', 'dz-low-tower', 'dz-low-houses', 'dz-low-riad', 'dz-low-hammam', 'dz-low-caravan'];  // from the middle of a city on the map, out
const PALMS = ['dz-palm-0', 'dz-palm-1', 'dz-palm-2'], BUSHES = ['dz-shrub', 'dz-agave', 'dz-cactus'];
const PARKED = ['dz-jeep-sand', 'dz-couch', 'dz-gap', 'dz-jeep-white', 'dz-couch', 'dz-gap', 'dz-jeep-rust', 'dz-couch', 'dz-gap', 'dz-cart', 'dz-gap'];  // a `gap` leaves its place empty
const inside = v => (v % PITCH + PITCH) % PITCH, block = v => Math.floor(v / PITCH), from = (list, k) => list[Math.floor(k * list.length)];

// ---------- the old town and its wall ----------

// The blocks inside the walls: those with a building or the metro's station and all round them, with the notches filled.
function blocks(used, n) {
  const in_ = new Set(), has = (i, j) => in_.has(`${i},${j}`);
  for (const key of [...used, `${Math.floor((n - 1) / 2)},${n - 1}`]) {
    const [i, j] = key.split(',').map(Number);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) in_.add(`${i + a},${j + b}`);
  }
  for (let more = true; more;) {
    more = false;
    const all = [...in_].map(k => k.split(',').map(Number)), [l, r] = [Math.min(...all.map(p => p[0])), Math.max(...all.map(p => p[0]))], [t, b] = [Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[1]))];
    for (let i = l; i <= r; i++) for (let j = t; j <= b; j++) {
      if (!has(i, j) && (has(i - 1, j) && has(i + 1, j) || has(i, j - 1) && has(i, j + 1) || has(i - 1, j) + has(i + 1, j) + has(i, j - 1) + has(i, j + 1) > 2)) in_.add(`${i},${j}`), more = true;
    }
  }
  return in_;
}

// The town of a plan: the tiles inside the wall, what the wall is made of, and the lanes that lead out of its gates.
const towns = new WeakMap();
function townOf(plan) {
  if (towns.has(plan)) return towns.get(plan);
  const tiles = new Set(), key = (x, y) => `${x},${y}`, has = (x, y) => tiles.has(key(x, y));
  for (const b of blocks(plan.used, plan.n)) {
    const [i, j] = b.split(',').map(Number);
    for (let x = i * PITCH - 3; x <= i * PITCH + 7; x++) for (let y = j * PITCH - 3; y <= j * PITCH + 7; y++) tiles.add(key(x, y));
  }
  // The wall is on the tiles at the edge: along x where there's nothing above or below, along y where there's nothing left or right.
  const edge = new Map();
  for (const k of tiles) {
    const [x, y] = k.split(',').map(Number);
    let rim = false;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) rim ||= !has(x + a, y + b);
    if (!rim) continue;
    const across = !has(x, y - 1) || !has(x, y + 1), down = !has(x - 1, y) || !has(x + 1, y);
    edge.set(k, {x, y, name: across && !down ? 'dz-citywall-x' : down && !across ? 'dz-citywall-y' : 'dz-citytower'});
  }
  // Each long straight stretch has a gate where a street meets it, nearest its middle, and a lane out into the desert.
  const gates = [], lanes = new Set();
  for (const way of ['x', 'y']) {
    const name = `dz-citywall-${way}`, at = p => way === 'x' ? [p.x, p.y] : [p.y, p.x], tile = (u, v) => edge.get(way === 'x' ? key(u, v) : key(v, u));
    for (const p of [...edge.values()]) {
      const [u, v] = at(p);
      if (p.name !== name || tile(u - 1, v)?.name === name) continue;
      let end = u;
      while (tile(end + 1, v)?.name === name) end++;
      const mid = (u + end) / 2, crossings = [];
      for (let c = u + 1; c + 2 <= end; c++) if (inside(c) === 5) crossings.push(c);
      const c = crossings.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
      if (c !== undefined) {
        const out = way === 'x' ? (has(c, v + 1) ? -1 : 1) : (has(v + 1, c) ? -1 : 1);
        for (const d of [0, 1]) edge.delete(way === 'x' ? key(c + d, v) : key(v, c + d));
        for (const d of [-1, 2]) Object.assign(tile(c + d, v), {name: 'dz-citytower'});
        gates.push(way === 'x' ? {name: 'dz-gate-x', x: c, y: v} : {name: 'dz-gate-y', x: v, y: c});
        for (let s = 1; s <= 9; s++) for (const d of [0, 1]) lanes.add(way === 'x' ? key(c + d, v + s * out) : key(v + s * out, c + d));
      }
      for (let c = u + 1; c < end; c++) if (inside(c) === 2 && c - u > 9 && end - c > 9 && tile(c, v)) tile(c, v).name = 'dz-citytower';  // and a tower now and then
    }
  }
  const town = {tiles, has, lanes, walls: [...edge.values(), ...gates]};
  towns.set(plan, town);
  return town;
}

// ---------- what's on a block that's nobody's ----------

// It depends only on where the block is. Among the buildings it's all low: a market, a well, a garden, camels resting.
function outside(i, j, first, park, {low, cars}) {
  const r = k => dice(`${i + first},${j + first} ${k}`), what = r(0), put = [], add = (name, x, y, z = 1) => put.push({name, x: i * PITCH + x, y: j * PITCH + y, z});
  const palms = spots => spots.forEach(([x, y], k) => { if (r(`p${k}`) < .45) add(from(PALMS, r(`q${k}`)), x + r(`x${k}`) * .4 - .2, y + r(`y${k}`) * .4 - .2); });
  if (what < (park ? .2 : .5) && low.length) {
    add(from(low, r(1)), 1.5, 1.5);
    if (r(2) < .5) add('dz-palm-2', 4, 3.6);
    return {ground: 'pave', put};
  }
  const rest = dice(`${i + first},${j + first} rest`);
  if (rest < .2) {  // the market
    add('dz-bazaar', 1, 1, 1);
    palms([[.6, 4], [4, .8]]);
    return {ground: 'pave', put};
  }
  if (rest < .34) {  // a square with a well
    add('dz-well', 2, 2);
    for (const [name, x, y] of [['dz-bench-r', 1.2, 3.4], ['dz-lantern', 3.6, 3.2], ['dz-bench-r', 3.2, 1]]) add(name, x, y);
    palms([[.8, .8], [3.9, 3.9], [3.8, .6], [.6, 3.8]]);
    return {ground: 'pave', put};
  }
  if (rest < .5) {  // where camels and cars wait
    add('dz-stable', .25, .25, 0);
    for (let k = 1; k < 5; k++) for (const [y, dir] of [[.5, 'ur'], [3.3, 'dl']]) if (cars.length && r(`${k}${dir}`) < .4) add(`${from(cars, r(`c${k}${dir}`))}-${dir}`, .125 + k * .85, y);
    return {ground: 'dirt', put};
  }
  if (rest < .7) {  // a garden with a pool where water comes up
    add('dz-oasis', 1, 1, 0);
    palms([[.5, .5], [2.2, .2], [4.1, .6], [.2, 2.3], [4.3, 2.4], [.6, 4.1], [2.4, 4.4], [4.2, 4]]);
    return {ground: 'dirt', put};
  }
  if (rest < .82) {  // the fountain
    add('dz-fountain', 1.5, 1.5, 0);
    for (const [x, y] of [[.7, 2], [2, .7], [3.6, 2.2], [2.2, 3.6]]) add('dz-bench-r', x, y);
    palms([[.6, .6], [4, .6], [.6, 4], [4, 4]]);
    return {ground: 'pave', put};
  }
  for (let k = 0; k < 9; k++) if (r(`t${k}`) < .3) add(r(`k${k}`) < .6 ? from(PALMS, r(`v${k}`)) : from(BUSHES, r(`v${k}`)), .8 + k % 3 * 1.3 + r(`x${k}`) * .5, .8 + Math.floor(k / 3) * 1.3 + r(`y${k}`) * .5);  // a grove
  return {ground: 'dirt', put};
}

const ground = streets({
  tiles: {road: 'dz-lane', zebra: 'dz-track', pave: 'dz-pave', grass: 'dz-sand', dirt: 'dz-sand'},  // no lawns: palms and pools stand on the sand
  props: {
    tree: (x, y) => dice(`${x} ${y}`) < .4 ? from(PALMS, dice(`${y} ${x}`)) : dice(`${x} ${y}`) < .48 ? 'dz-acacia-1' : null,
    bush: (x, y) => dice(`${y} ${x} bush`) < .5 ? from(BUSHES, dice(`${x} ${y} bush`)) : null,
    'bench-r': 'dz-bench-r', court: 'dz-bazaar', bays: 'dz-stable', 'dz-gap-ur': null, 'dz-gap-dl': null,
    pond: (x, y) => inside(x) === 1.5 && inside(y) === 1.5 ? 'dz-oasis' : dice(`${x} ${y} pond`) < .35 ? 'dz-fountain' : null,  // a garden's pool is left as the water made it, a green's is built, now and then
  },
  low: LOW, outside,
  parks: {kinds: ['woods', 'garden', 'green', 'pitch']},  // no lakes, which come out as long straight strips of water, and no car parks, which read as tarmac
  beyond: (x, y, past, plan) => {
    const town = townOf(plan);
    return town.has(x, y) ? null : '';
  },
  vehicles: {car: ['dz-jeep-sand', 'dz-jeep-white', 'dz-jeep-rust', 'dz-cart', 'dz-jeep-sand', 'dz-cart'], moto: ['dz-trot-red', 'dz-trot-blue'], bus: ['dz-bus'], parked: PARKED},
  walkers: 'dz-walker', trees: 'dz-palm-2', lamps: 'dz-lantern', stops: {bay: 'dz-bay', shelter: 'dz-shade'}, signals: null, metro: 'dz-metro',
});

// ---------- the desert round it ----------

const soil = 1.7;  // how much of the ground is packed earth, as in land.js
// How far each tile of a stretch of them is from the town.
function distances(town, l, t, w, h) {
  const d = new Float32Array(w * h).fill(99);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (town.has(l + i, t + j)) d[j * w + i] = 0;
  const step = (k, i, j, a, b, cost) => { if (i + a >= 0 && i + a < w && j + b >= 0 && j + b < h && d[k + b * w + a] + cost < d[k]) d[k] = d[k + b * w + a] + cost; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (const [a, b, c] of [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.4], [1, -1, 1.4]]) step(j * w + i, i, j, a, b, c);
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) for (const [a, b, c] of [[1, 0, 1], [0, 1, 1], [1, 1, 1.4], [-1, 1, 1.4]]) step(j * w + i, i, j, a, b, c);
  return (x, y) => d[Math.max(0, Math.min(h - 1, Math.floor(y) - t)) * w + Math.max(0, Math.min(w - 1, Math.floor(x) - l))];
}

// Paints what lies past the walls as far as the drawing reaches, two dots to a dot, and says what stands on it.
function desert(s, plan, town) {
  const [l, t, r, b] = s.bounds, W = Math.ceil((r - l) / 2), H = Math.ceil((b - t) / 2), k = Object.assign(document.createElement('canvas'), {width: W, height: H});
  const c = k.getContext('2d'), image = c.createImageData(W, H), d = image.data, inks = paint.inks,
     far = s.fade?.r ?? 1e6;
  const tileAt = (X, Y) => { const a = (X - s.left) / 16, v = (Y - s.top) / 8; return [(a + v) / 2, (v - a) / 2]; }, spot = (x, y, z = 0) => [s.left + (x - y) * 16, s.top + (x + y) * 8 - z];
  const corners = [[l, t], [r, t], [l, b], [r, b]].map(p => tileAt(...p)), x0 = Math.floor(Math.min(...corners.map(p => p[0]))) - 1, y0 = Math.floor(Math.min(...corners.map(p => p[1]))) - 1;
  const away = distances(town, x0, y0, Math.ceil(Math.max(...corners.map(p => p[0]))) - x0 + 2, Math.ceil(Math.max(...corners.map(p => p[1]))) - y0 + 2);
  const seen = (X, Y) => !s.fade || Math.hypot(X - s.fade.x, (Y - s.fade.y) * 2) < far;
  // An oasis, a little way out: the spot that's some way past the walls, and nearest the top of the town.
  const r_ = rng(`desert round ${plan.n}`), room = (x, y, much) => away(x, y) > much && seen(...spot(x, y));
  const find = (much, taken, apart, tries = 400) => {
    for (let n = 0; n < tries; n++) {
      const X = l + r_() * (r - l), Y = t + r_() * (b - t), [x, y] = tileAt(X, Y);
      if (room(x, y, much) && taken.every(q => Math.hypot(q[0] - x, q[1] - y) > apart)) return taken.push([x, y]), [x, y];
    }
    return null;
  };
  const taken = [], pools = [find(6, taken, 0), find(6, taken, 14)].filter(Boolean);
  const pool = (x, y) => Math.min(9, ...pools.map(([u, v]) => Math.hypot(x - u, y - v) / 2.4 + (dice(`${Math.floor(x * 2)} ${Math.floor(y * 2)}`) - .5) * .16));
  const rocks = [find(5, taken, 9), find(5, taken, 9), find(8, taken, 9)].filter(Boolean);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const X = l + px * 2 + 1, Y = t + py * 2 + 1;
    if (!seen(X, Y)) continue;
    const [x, y] = tileAt(X, Y), much = away(x, y), grain = BAYER[(py & 3) * 4 + (px & 3)], wet = pool(x, y);
    // Packed earth at the foot of the wall, then flat sand, then the dunes.
    let kind = soil * Math.max(0, Math.min(1, (3.5 - much) / 2.5));
    for (const [u, v] of rocks) { const e = Math.hypot(x - u, y - v); if (e < 7) kind = Math.min(kind, -1.7 * Math.min(1, (7 - e) / 2.5)); }
    if (wet < 1.9) kind = wet < .5 ? 5 : wet < 1.1 ? 3 : soil;
    else if (town.lanes.has(`${Math.floor(x + (dice(`${px >> 2} ${py >> 2}`) - .5))},${Math.floor(y + (dice(`${py >> 2} ${px >> 2}`) - .5))}`)) kind = Math.max(kind, 1.05);  // the way out of a gate, ragged at its sides
    const ink = inks[pick(-9, kind, X / 2.4 | 0, Y / 1.7 | 0, grain, 0, 0, Y / 1.7 | 0)], n = (py * W + px) * 4;
    d[n] = ink[0], d[n + 1] = ink[1], d[n + 2] = ink[2], d[n + 3] = 255;
  }
  c.putImageData(image, 0, 0);
  // Mesas out past it all, and what little stands on the sand.
  c.imageSmoothingEnabled = false;
  for (const [n, [x, y]] of rocks.entries()) {
    const m = mesa(`city mesa ${plan.n} ${n}`, [96, 70, 40][n % 3], [52, 40, 44][n % 3], 1), [X, Y] = spot(x, y);
    c.drawImage(m, (X - l) / 2 - m.width / 4, (Y - t) / 2 - m.height / 2 + 5, m.width / 2, m.height / 2);
  }
  const put = [], add = (name, x, y, z = 0) => put.push({name, x, y, z});
  for (const [u, v] of pools) {
    for (let n = 0; n < 14; n++) {
      const a = r_() * 6.283, e = 2.7 + r_() * 1.8, x = u + Math.cos(a) * e - .5, y = v + Math.sin(a) * e - .5;
      if (away(x, y) > 1.5) add(n < 11 ? from(PALMS, r_()) : 'dz-shrub', x, y);
    }
    for (let n = 0; n < 3; n++) { const a = .3 + n * .7, x = u + Math.cos(a) * 5.2, y = v + Math.sin(a) * 5.2; if (away(x, y) > 2) add(`dz-tent-${n}`, x - .5, y - .5); }
    add('dz-lying-0', u + 2, v + 4.2), add('dz-lying-1', u + 4.4, v + 2.4);
  }
  const rocky = (x, y) => rocks.some(([u, v]) => Math.hypot(x - u, y - v) < 6);
  for (let j = y0; j < y0 + 400; j += 2) for (let i = x0; i < x0 + 400; i += 2) {
    const roll = dice(`sand ${i} ${j}`);
    if (roll > .04) continue;
    const x = i + dice(`${i} ${j} x`) * 1.5, y = j + dice(`${i} ${j} y`) * 1.5;
    if (!room(x, y, 1.6) || pool(x, y) < 2.4 || rocks.some(([u, v]) => Math.abs(x - y - u + v) < 3.4 && Math.abs(x + y - u - v) < 5)) continue;
    const near = away(x, y) < 5 || rocky(x, y);
    add(roll < .03 ? near ? 'dz-tuft-0' : 'dz-tuft-1' : roll < .045 ? rocky(x, y) ? 'dz-boulder-0' : 'dz-tuft-0' : roll < .058 ? near ? 'dz-shrub' : 'dz-tuft-1' : roll < .066 ? 'dz-cactus' : roll < .072 ? 'dz-acacia-0' : roll < .076 ? 'dz-agave' : roll < .08 ? 'dz-boulder-1' : roll < .083 ? 'dz-bones' : near ? 'dz-palm-1' : 'dz-tuft-1', x - .5, y - .5);
  }
  return {picture: k, put: put.sort((p, q) => p.x + p.y - q.x - q.y), away, spot};
}

// A string of camels on its way round the town, out in the sand.
function caravan(s, plan, town) {
  const all = [...town.tiles].map(k => k.split(',').map(Number)), [l, r] = [Math.min(...all.map(p => p[0])) - 5, Math.max(...all.map(p => p[0])) + 6], [t, b] = [Math.min(...all.map(p => p[1])) - 5, Math.max(...all.map(p => p[1])) + 6];
  const legs = [[l, b, r, b, 'dr'], [r, b, r, t, 'ur'], [r, t, l, t, 'ul'], [l, t, l, b, 'dl']], round = legs.reduce((sum, [a, c, d, e]) => sum + Math.abs(d - a) + Math.abs(e - c), 0);
  return () => [...Array(6).keys()].map(n => {
    let at = ((s.clock * .55 - n * 1.5) % round + round) % round;
    for (const [a, c, d, e, dir] of legs) {
      const long = Math.abs(d - a) + Math.abs(e - c);
      if (at <= long) {
        const x = a + (d - a) * at / long, y = c + (e - c) * at / long, step = Math.floor(s.clock * 2.4 + n * .5) % 2;
        return {name: `dz-${n === 0 || n === 3 ? 'rider' : 'camel'}-${dir}-${step}`, x: x - .5, y: y - .5, z: 0, order: x + y, moves: true, fade: .9 * s.fade.at(Math.hypot(x - plan.mid, y - plan.mid) / reach(plan.n).to)};
      }
      at -= long;
    }
    return null;
  }).filter(Boolean);
}

function lay(s, plan) {
  const town = townOf(plan), round = desert(s, plan, town);
  s.outskirts = 'rgba(62,30,44,.06)';  // what's round the blocks stays pale sand: dimmed as a meadow's surroundings are, it turns to mud
  s.backdrop = round.picture;
  for (const {name, x, y} of town.walls) plan.stand(name, x, y, 0);
  // Lanterns strung across the lanes, here and there.
  for (let i = -1; i <= plan.n; i++) for (let j = -1; j <= plan.n; j++) {
    for (const [way, x, y] of [['x', i * PITCH + 5, j * PITCH + 2], ['y', i * PITCH + 2, j * PITCH + 5]]) {
      const by = plan.used.has(`${i},${j}`) || plan.used.has(way === 'x' ? `${i + 1},${j}` : `${i},${j + 1}`);
      if (dice(`string ${way} ${i + plan.from},${j + plan.from}`) < (by ? .16 : .03) && town.has(x + 1, y + 1) && town.has(x - 1, y - 1) && !(way === 'y' && j === plan.n - 1)) plan.stand(`dz-string-${way}`, x, y, 1);
    }
  }
  const base = ground(s, plan), land = s.land, camels = caravan(s, plan, town);
  s.land = (l, t, r, b) => [...land(l, t, r, b), ...round.put.filter(p => { const [X, Y] = round.spot(p.x + .5, p.y + .5); return X > l - 40 && X < r + 40 && Y > t - 30 && Y < b + 60; })];
  return {step: base.step, moving: () => [...base.moving(), ...camels()]};
}

export default {
  ...some(meadow, 'plots'),
  many: SQUARES, one: ['dzdome', 'dzbadgir', 'dzminar', 'dzpigeon', 'dzriad', ...SQUARES],
  low: LOW,
  center: 'dzdc',
  ground: lay,
  link: floorsOver,
};
