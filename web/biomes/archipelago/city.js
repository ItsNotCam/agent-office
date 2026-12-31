// A city on an island: a beach round it, the open sea with boats beyond, and a bridge that carries one street on to the next island.
import {BOATS, wake} from '../../boats.js';
import {hills, rng, sheetOf} from '../../ground.js';
import {INKS, pick} from '../../isles.js';
import {station} from '../../metro.js';
import {CARS} from '../../parks.js';
import {streets} from '../../streets.js';
import {PITCH, clear, dice} from '../../traffic.js';
import meadow from '../meadow/city.js';

const ROUND = 11.4, BEACH = 2.7;  // tiles: how far the land reaches from the middle of a building's block, and how wide the beach is
const WET = 11;  // so many of the sea's inks are water. What's round the city is drawn darker, so those start out brighter
const bay = hills('coast', 8), cape = hills('cape', 3.4);
const TREES = ['palm-0', 'palm-1', 'palm-2', 'palm-0', 'palm-1', 'tree'];
// The islands' own small houses, see isles.py. The map takes six of them, from the middle of a city out, and a city you zoom into has all eight.
const LOW = ['shops', 'market', 'veranda', 'chapel', 'bungalows', 'boats'].map(k => `low-isle-${k}`);
const HOMES = [...LOW, 'low-isle-bar', 'low-isle-cottages', 'low-isle-veranda', 'low-isle-cottages'];
// Its office buildings, see pixel/islecity.py. The five that are square can be joined, by footbridges of wood.
const MANY = ['islecolonial', 'isleterrace', 'islestilts', 'islehall', 'isledome'], ONE = ['islerondo', 'islebeacon', 'islesail', 'islewave', ...MANY];
const tree = (x, y) => TREES[Math.floor(dice(`${x} ${y}`) * TREES.length)];

// ---------- where the land ends ----------

// How far a spot is out at sea, in tiles, and below 0 on land. It follows the buildings, and the station has land under it too.
function coast({n, used, from}) {
  const spots = [...used].map(p => p.split(',').map(v => v * PITCH + 2.5)), [i, j] = station(n), stop = [i * PITCH + 2.5, j * PITCH + 1.5];
  const near = spots.reduce((a, b) => Math.hypot(a[0] - stop[0], a[1] - stop[1]) <= Math.hypot(b[0] - stop[0], b[1] - stop[1]) ? a : b), far = Math.hypot(near[0] - stop[0], near[1] - stop[1]);
  for (let d = 0; d < far - 3; d += 5) spots.push([0, 1].map(k => stop[k] + (near[k] - stop[k]) * d / far));
  const at = from * PITCH;  // so the coast stays as the city grows
  return (x, y) => {
    let sum = 0;
    for (const [u, v] of spots) sum += Math.exp(-Math.hypot(x - u, y - v) / 2.2);
    return -2.2 * Math.log(sum + 1e-30) - ROUND + (bay(x + at, y + at) - .5) * 9 + (cape(x + at, y + at) - .5) * 2.4;
  };
}

// The sea and the beach as a picture under the floor, a dot for every two pixels, and `out` for how far out at sea a spot is.
let last = null;  // it's kept for the next drawing of the same city
function shore(plan) {
  if (last?.plan === plan) return last;
  const {n, dc, used, from, mid, to} = plan, key = `${n} ${from} ${[...used].join(' ')}`;
  if (last?.key === key) return last.plan = plan, last;
  const exact = coast(plan), low = Math.floor(mid - to) - 2, many = Math.ceil(to * 2) + 5, at = new Float32Array(many * many);
  for (let j = 0, k = 0; j < many; j++) for (let i = 0; i < many; i++, k++) at[k] = exact(low + i, low + j);
  const out = (x, y) => {
    const u = Math.max(0, Math.min(many - 1.01, x - low)), v = Math.max(0, Math.min(many - 1.01, y - low)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * many + i;
    return (at[k] * (1 - a) + at[k + 1] * a) * (1 - b) + (at[k + many] * (1 - a) + at[k + many + 1] * a) * b;
  };
  const wide = to * Math.SQRT2, W = Math.round(wide * 16), H = W >> 1, sea = sheetOf(W, H), c = sea.getContext('2d'), image = c.createImageData(W, H), d = new Uint32Array(image.data.buffer);
  const inks = INKS.map((ink, n) => ink.reduce((all, v, k) => all | Math.min(255, Math.round(v * (n < WET ? 1.25 : 1))) << k * 8, 0xff000000) >>> 0), deck = dc[1] * PITCH + PITCH;
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) {
    const p = i / W * 2 - 1, q = j / H * 2 - 1;
    if (p * p + q * q > 1) continue;
    const a = p * wide, e = 2 * mid + q * wide, x = (a + e) / 2, y = (e - a) / 2;
    let deep = out(x, y);
    if (deep > 0 && deep < .2 && Math.max(out(x + 1.5, y), out(x - 1.5, y), out(x, y + 1.5), out(x, y - 1.5)) < .45) deep = -.1;  // where it's shallow all over it's wet sand, not foam
    d[k] = inks[pick(deep > 0 && y > deck + 1 && y < deck + 2.6 ? deep + 1.6 : deep > 0 ? deep * 1.3 : Math.max(-.5, deep), 1, i, j)];  // the bridge throws a shadow
  }
  c.putImageData(image, 0, 0);
  return last = {key, plan, out, sea};
}

// ---------- the ground ----------

const bridge = (y, {dc}) => { const v = y - dc[1] * PITCH; return v === 5 || v === 6; };  // the street that goes on over the sea
// What grows: palms most of all, and in between hibiscus and bougainvillea.
const green = (x, y) => { const luck = dice(`green ${x} ${y}`); return luck < .16 ? 'islehibiscus' : luck < .28 ? 'islebougain' : tree(x, y); };
const town = streets({
  tiles: {road: 'isleroad', zebra: 'islezebra', pave: 'cobble', grass: 'lawn', dirt: 'sand', water: 'islewater'},
  props: {tree: green, bush: (x, y) => dice(`bush ${x} ${y}`) < .5 ? 'islehibiscus' : 'islebougain', pond: 'islepool', court: 'islecourt', bays: 'islemarket', 'bench-r': 'islelounger-r'},
  low: HOMES,
  trees: 'palm-2', lamps: 'islelantern', signals: 'islesignal', stops: {bay: 'islebay', shelter: 'isleshelter'},
  parks: {kinds: ['woods', 'lake', 'garden', 'lake', 'green', 'pitch'], edge: ['lake', 'woods', 'homes', 'garden', 'green'], apart: (p, q, from) => p[0] === q[0] && Math.min(p[1], q[1]) + from === 0},
  vehicles: {car: ['islebuggy-white', 'islebuggy-taxi', 'islebuggy-red', 'islebuggy-blue'], moto: ['islescoot-red', 'islescoot-teal'], bus: ['islebus'], parked: []},
  beyond(x, y, past, plan) {
    const {out} = shore(plan), deep = out(x + .5, y + .5);
    if (deep < -BEACH || deep > -BEACH && bridge(y, plan)) return null;
    return Math.max(out(x, y), out(x + 1, y), out(x, y + 1), out(x + 1, y + 1)) < -.5 ? 'sand' : '';
  },
});
// Near the water a street is a boardwalk.
const boards = (f, out) => f.name?.startsWith('isleroad') && out(f.x + .5, f.y + .5) > -BEACH - 2.2 ? {...f, name: 'isleboards'} : f;

// What's on the beach, and the walls of the bridge, within [l, t, r, b] of the drawing.
function beach(s, plan) {
  const {n, dc, from, W, mid, to, used} = plan, {out} = shore(plan), at = from * PITCH, all = [], add = (name, x, y) => all.push({name, x, y, z: 1});
  const mine = (x, y) => [x, x + 1].some(u => [y, y + 1].some(v => [0, 2].some(a => [0, 2].some(b => used.has(`${Math.floor((u + a) / PITCH)},${Math.floor((v + b) / PITCH)}`)))));
  for (let x = Math.floor(mid - to); x < mid + to; x++) {
    if (out(x + .5, dc[1] * PITCH + 7) > -.4) add('span-front', x, dc[1] * PITCH + 6), add('span-back', x, dc[1] * PITCH + 5);
    for (let y = Math.floor(mid - to); y < mid + to; y++) {
      const deep = out(x + .5, y + .5), roll = k => dice(`beach ${x + at} ${y + at} ${k}`);
      if (deep > -.7 || deep < -BEACH + .4 || mine(x, y) || [4, 5, 6, 7].includes(y - dc[1] * PITCH)) continue;
      const luck = roll('what'), u = x + roll('x') * .4 - .2, v = y + roll('y') * .4 - .2;
      if (luck < .17) add(TREES[Math.floor(roll('which') * 5)], u, v);
      else if (luck < .24) add(roll('which') < .5 ? 'parasol-red' : 'parasol-sea', u, v);
      else if (luck < .27 && deep < -1.4) add(roll('which') < .5 ? 'hut-red' : 'hut-sea', x, y);
    }
  }
  return (l, t, r, b) => all.filter(({x, y}) => { const u = s.left + (x - y) * 16, v = s.top + (x + y) * 8; return u > l - 40 && u < r + 40 && v > t - 20 && v < b + 40; });
}

// ---------- the boats ----------

// Some boats that sail round the island, further out one than the other. They're lost from sight where the bridge is.
function fleet(plan) {
  const {n, dc, mid} = plan, {out} = shore(plan), r = rng(`fleet ${n}`), middle = [dc[0] * PITCH + 2.5, dc[1] * PITCH + 2.5], LEGS = 180;
  const most = 2 * plan.to + 20, round = off => {  // how far from the middle it sails, each way: outside all the land there, bays and all
    const reach = Array.from({length: LEGS}, (_, k) => { const a = k / LEGS * 2 * Math.PI, [c, v] = [Math.cos(a), Math.sin(a)]; let d = most; while (d > 6 && out(middle[0] + c * d, middle[1] + v * d) > off) d -= .5; return d; });
    const wide = reach.map((_, k) => Math.max(...[-8, -5, -2, 0, 2, 5, 8].map(m => reach[(k + m + LEGS) % LEGS])));
    return wide.map((_, k) => { let sum = 0; for (let m = -9; m <= 9; m++) sum += wide[(k + m + LEGS) % LEGS]; return sum / 19; });
  };
  const all = [[BOATS[0], 3.2, 1.05], [BOATS[1], 5, .5], [BOATS[2], 7.5, .6], [BOATS[4], 4.2, .45], [BOATS[3], 10, .55]].map(([art, off, pace]) => ({art, way: round(off), pace: r() < .5 ? pace : -pace, a: r() * LEGS}));
  const at = ({way}, a) => { const k = Math.floor(a), f = a - k, d = way[(k + LEGS) % LEGS] * (1 - f) + way[(k + 1) % LEGS] * f, w = a / LEGS * 2 * Math.PI; return [middle[0] + Math.cos(w) * d, middle[1] + Math.sin(w) * d]; };
  return {
    step(dt) { for (const b of all) { const [p, q] = [at(b, b.a), at(b, (b.a + .5) % LEGS)]; b.a = (b.a + b.pace * dt / Math.max(.05, Math.hypot(q[0] - p[0], q[1] - p[1])) / 2 + LEGS) % LEGS; } },
    moving: () => all.flatMap(b => {
      const [x, y] = at(b, b.a), [u, v] = at(b, (b.a + Math.sign(b.pace) * 1.5 + LEGS) % LEGS), way = Math.atan2(v - y, u - x), fade = clear(n, x, y) * Math.max(0, Math.min(1, (Math.abs(y - dc[1] * PITCH - 6) - 2.5) / 3));
      if (fade < .02) return [];
      const boat = {x, y, z: 0, order: x + y, moves: true, fade};
      return [{...boat, ...wake(way), order: x + y - .4, fade: fade * .7}, {...boat, ...b.art(way)}];
    }),
  };
}

let boats = null;  // kept when the city is drawn again, so nothing jumps
function ground(s, plan) {
  const isle = shore(plan), all = town(s, plan), land = s.land, more = beach(s, plan);
  s.floor = s.floor.map(f => boards(f, isle.out));
  s.land = (...part) => { const flat = land(...part).map(f => boards(f, isle.out)), first = flat.findIndex(f => f.z), what = [...first < 0 ? [] : flat.slice(first), ...more(...part)]; return [...first < 0 ? flat : flat.slice(0, first), ...what.sort((p, q) => p.x + p.y - q.x - q.y)]; };
  s.backdrop = isle.sea;
  if (boats?.key !== isle.key) boats = {...fleet(plan), key: isle.key};
  const {step, moving} = boats;
  plan.widen(70, 20, 70, 50);
  return {step(dt) { all.step(dt), step(dt); }, moving: () => [...moving(), ...all.moving()]};
}

export default {...meadow, many: MANY, one: ONE, low: LOW, center: 'isledc', ground};
