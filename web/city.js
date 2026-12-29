// The main floor as a city: every chat is an office building, with a floor for its main agent and one for each subagent.
import {Scene} from './scene.js';
import {hall, turn} from './datacenter.js';
import * as metro from './metro.js';
import {PITCH, Traffic, clear, dice, reach} from './traffic.js';

const FLOOR = 11, BASE = 14, MOST = 7;  // a block is 3 tiles of building and 1 of pavement each side. Taller ones would hide the block behind.
// The looks for a building with several chats, whose square blocks can be joined over the street, and for one with a single chat.
export const MANY = ['glass', 'sand', 'brick', 'stone', 'white'], ONE = ['round', 'facet', 'twist', 'curve', 'fan', ...MANY];
const ABOVE = {glass: 26, brick: 22, sand: 28, stone: 24, white: 7, round: 18, facet: 26, twist: 27, curve: 14, fan: 11};  // how far a sign clears what's on the roof
const storey = (style, k) => MANY.includes(style) ? '' : `-${style === 'twist' ? k : 0}`;  // every floor of the twisted one is turned a bit further
const lit = (look, k) => look === 'on' ? ['on', 'on2', 'on3'][k % 3] : look;  // so the windows lit aren't the same on every floor
const inside = v => (v % PITCH + PITCH) % PITCH, road = v => inside(v) >= 5, near = v => inside(v) === 0 || inside(v) === 4, inner = v => inside(v) > 0 && inside(v) < 4;
const plot = (i, j) => [i * PITCH + 1, j * PITCH + 1];
export const front = (i, j) => plot(i, j).map(v => v + 3);  // the corner nearest you, where its label goes
export const clearance = tall => 4 * 16 - (tall ? BASE + 2 + tall * FLOOR : 0);  // how much street shows below that corner, when a building this tall stands in front

const LOOK = {needs: 'red', failed: 'red', idle: 'calm', quiet: 'off', dormant: 'off'}, WORST = ['red', 'on', 'calm', 'off'];
// One look per floor from the ground up. A big team shares floors.
export function floors(agents) {
  const n = Math.min(MOST, agents.length), out = [...Array(n)].map(() => 'off');
  agents.forEach((a, k) => {
    const f = Math.floor(k * n / agents.length), look = LOOK[a.state] ?? 'on';
    if (WORST.indexOf(look) < WORST.indexOf(out[f])) out[f] = look;
  });
  return out;
}

// ---------- around the city ----------

// What's on a block nobody's chat is on, past the city's edge. It depends only on where the block is, so it stays as chats come and go.
// Everything keeps well away from the streets behind it, so it never hides one and can be painted into the ground.
const LOW = ['low-shops', 'low-houses', 'low-school', 'low-flats', 'low-depot', 'low-houses'], CARS = ['car-red', 'car-white', 'car-blue', 'car-white'];
function outside(i, j) {
  const r = k => dice(`${i},${j} ${k}`), what = r(0), put = [], add = (name, x, y, z = 1) => put.push({name, x: i * PITCH + x, y: j * PITCH + y, z});
  const trees = (n, from) => { for (let k = 0; k < 9; k++) if (r(`t${k}`) < n) add(r(`k${k}`) < .75 ? 'tree' : 'bush', from + k % 3 * 1.05 + r(`x${k}`) * .5, from + Math.floor(k / 3) * 1.05 + r(`y${k}`) * .5); };
  if (what < .5) {
    add(LOW[Math.floor(r(1) * LOW.length)], 1.5, 1.5);
    return {ground: 'pave', put};
  }
  if (what < .62) {
    add('bays', .25, .25, 0);
    for (let k = 1; k < 6; k++) for (const [y, dir] of [[.4, 'ur'], [3.4, 'dl']]) if (r(`${k}${dir}`) < .25) add(`${CARS[Math.floor(r(`c${k}${dir}`) * 4)]}-${dir}`, .125 + k * .75, y);
    return {ground: 'pave', put};
  }
  if (what < .7) {
    add('court', .7, 1.3, 0);
    add('bench-r', 2, 3.9), add('tree', .9, 3.9), add('tree', 3.9, 3.9);
    return {ground: 'grass', put};
  }
  if (what < .8) {
    for (const [x, y] of [[1.2, 3.8], [3.9, 3.6], [2.6, 3.95]]) add(r(x) < .6 ? 'tree' : 'bush', x, y);
    return {ground: 'grass', lake: true, put};
  }
  if (what < .9) add('pond', 1.6, 1.4, 0), add('bench-r', 1.4, 3.6);
  trees(what < .9 ? .4 : .95, 1.2);
  return {ground: 'grass', put};
}

// The block with the metro station is always the same: an open square, where the stairs come down.
const SQUARE = (i, j) => ({ground: 'pave', put: [['tree', .6, 3.5], ['bench-r', 1.7, 3.7], ['tree', 2.8, 3.5]].map(([name, x, y]) => ({name, x: i * PITCH + x, y: j * PITCH + y, z: 1}))});

// What a tile of street or pavement is called.
const street = (x, y) => road(x) && road(y) ? 'road' : road(y) ? (near(x) ? 'zebra-y' : inside(y) === 5 ? 'road-x' : 'road') : road(x) ? (near(y) ? 'zebra-x' : inside(x) === 5 ? 'road-y' : 'road') : 'pave';

// Everything past the city that shows within [l, t, r, b] of the drawing: first what's flat, then what stands on it, back to front.
const land = (s, n) => (l, t, r, b) => {
  const stop = `${metro.station(n)}`;
  const {mid, to} = reach(n), tiles = [], put = [], blocks = new Map(), W = PITCH * n;
  const [x0, x1, y0, y1] = [(l - s.left) / 16 - 3, (r - s.left) / 16 + 3, (t - s.top) / 8 - 3, (b - s.top) / 8 + 8];  // the least and most of x - y, then of x + y
  for (let x = Math.floor((x0 + y0) / 2); x <= (x1 + y1) / 2; x++) for (let y = Math.floor(Math.max(y0 - x, x - x1)); y <= Math.min(y1 - x, x - x0); y++) {
    if (Math.hypot(x + .5 - mid, y + .5 - mid) > to + 1 || Math.min(x, y) >= -2 && Math.max(x, y) < W) continue;
    let name = street(x, y);
    if (!road(x) && !road(y)) {
      const i = Math.floor(x / PITCH), j = Math.floor(y / PITCH), key = `${i},${j}`;
      if (!blocks.has(key)) blocks.set(key, key === stop ? SQUARE(i, j) : outside(i, j)), put.push(...blocks.get(key).put);
      const {lake, ground} = blocks.get(key);
      name = lake && inner(x) && inner(y) ? 'water' : ground;
    }
    tiles.push({x, y, name});
  }
  return [...tiles, ...put.sort((p, q) => !!p.z - !!q.z || p.x + p.y - q.x - q.y)];
};

// ---------- the city ----------

let traffic = null, train = null;  // kept when the city is redrawn, so nothing jumps

// `blocks` is [{group, style, i, j, floors, sign}] on an n by n grid, and `spans` [{group, style, a, b, floors}] what joins blocks a and b into one building. The nearest plot is always the data center's, so nothing hides it. `free` is the plots nobody has, as [i, j, which].
export function build(canvas, n, blocks, spans, free) {
  const W = PITCH * n - 2, s = new Scene(canvas, W, W, 112), ground = new Map(free.map(([i, j, k]) => [`${i},${j}`, k % 3 === 1 ? 'dirt' : 'grass']));
  if (traffic?.n !== n) traffic = new Traffic(n), train = new metro.Metro(n);
  const sim = traffic, {mid, to} = reach(n), wide = to * 16 * Math.SQRT2;
  for (let x = -2; x < W + 2; x++) for (let y = -2; y < W + 2; y++) {  // up to and with the streets around it
    const g = ground.get(`${Math.floor(x / PITCH)},${Math.floor(y / PITCH)}`), name = street(x, y);
    s.lay(name !== 'pave' || !g ? name : g === 'grass' ? (inner(x) || inner(y) ? 'grass' : 'pave') : inner(x) && inner(y) ? 'dirt' : 'pave', x, y);
  }
  s.land = land(s, n);
  s.bounds = [s.left - wide, s.top + mid * 16 - wide / 2, s.left + wide, s.top + mid * 16 + wide / 2].map(Math.round);
  s.fade = {x: s.left, y: s.top + mid * 16, r: wide, at: f => clear(n, mid + f * to, mid)};

  const stand = (name, x, y, z = 1) => s.put(name, x, y, {solid: false, z});
  hall(s, ...plot(n - 1, n - 1));
  for (const b of blocks) {
    const [x, y] = plot(b.i, b.j), {style} = b;
    let z = 1;
    const stack = (name, tall, k) => {
      const t = Object.assign(stand(name, x, y, z), {group: b.group, order: x + y + 3 + k * .001});
      z += tall;
      return t;
    };
    stack(`${style}-base`, BASE, 0);
    b.floors.forEach((f, k) => { stack(`${style}-${lit(f, b.i + b.j + k)}${storey(style, k)}`, FLOOR, k + 1).dark = `${style}-off${storey(style, k)}`; });
    stack(`${style}-roof${storey(style, b.floors.length)}`, 2, 50);
    if (b.sign) s.people.push({x: x + 1, y: y + 1, mark: b.sign, up: z + (ABOVE[style] ?? 8), look: 'none'});
  }
  for (const {group, style, a, b, floors: all} of spans) {  // the upper floors carry on over the street, high enough for a bus
    const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [x, y] = plot(i, j), way = a[0] === b[0] ? 'y' : 'x';
    const over = (name, z, k) => Object.assign(stand(`${style}-over-${way}-${name}`, x, y, z), {group, order: x + y + 8.4 + k * .001});
    over('under', BASE - 1, 0);
    all.forEach((f, k) => { over(lit(f, i + j + k + 1), BASE + 1 + k * FLOOR, k + 1).dark = `${style}-over-${way}-off`; });
    over('roof', BASE + 1 + all.length * FLOOR, 50);
  }
  for (const [i, j, k] of free) {
    const [x, y] = plot(i, j);
    if (k % 3 === 1) {
      stand('site', x, y, 0);
      s.put('crane', x + 1, y - .3, {solid: false}).order = x + y + 3.2;
      continue;
    }
    if (k % 3 === 0) s.lay('pond', x + .6, y + .4);
    for (const [u, v] of k % 3 ? [[-.4, .2], [1, 1], [2.6, -.4], [.2, 2.6], [2.8, 2.2]] : [[-.6, -.6], [1.2, -.8], [2.8, -.5], [-.8, 1.4], [3, 1.6], [2.4, 2.9]]) stand('tree', x + u, y + v);
    stand('bench-r', x + .4, y + 2.3);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [x, y] = [i * PITCH, j * PITCH];
    stand('lamppost', x + 4.3, y + 4.3);
    s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: x + 4.8, y: y + 4.8, r: 17});
    if (!ground.has(`${i},${j}`)) stand('tree-small', x + 3.4, y - .3), stand('tree-small', x - .3, y + 3.4);
  }

  for (const {way, k, b} of sim.stops) {
    const at = (u, v) => way === 'x' ? [b * PITCH + u, k * PITCH + v] : [k * PITCH + v, b * PITCH + u], [x, y] = at(way === 'x' ? 2 : 1.1, 4.02);
    s.lay(`bay-${way}`, ...at(way === 'x' ? 2 : 1, 5));
    stand(`shelter-${way}`, x, y).order = (b + k) * PITCH + 5.1;  // against the building, with everyone in front of it
  }
  metro.build(s, n);
  const lamps = [];
  for (const j of sim.junctions.values()) for (const [way, x, y] of [['x', 4.3, 6.75], ['y', 6.75, 4.3]]) {
    const u = j.i * PITCH + x, v = j.j * PITCH + y;
    if (clear(n, u, v) > .6) lamps.push([j, way, stand('signal-red', u, v)]);
  }

  // Everything that moves, as sprites. What's in the haze fades with it.
  const move = () => {
    const out = [], add = (name, x, y, z, mid, fade = 1) => out.push({name, x, y, z, order: mid, moves: true, fade});
    for (const l of sim.lanes) for (const v of l.all) {
      const {x, y, dir} = sim.spot(l, v), past = Math.max(-x, -y, x - W, y - W);  // tiles past the chats' part of town, where traffic is dimmed like the rest
      const fade = clear(n, x + .5, y + .5) * (1 - .5 * Math.max(0, Math.min(1, (past - 1) / 4))), slack = v.kind === 'bus' ? 0 : .06;
      if (fade > .02) add(`${v.art}-${dir}`, x - (l.way === 'x' ? slack : 0), y - (l.way === 'y' ? slack : 0), 0, x + y + v.long / 2 + .5, fade);
    }
    const walker = (who, x, y, walks, fade) => add(`walker-${who}-${walks ? Math.floor(s.clock * 5 + who) % 2 : 0}`, x - .5, y - .5, road(Math.floor(x)) || road(Math.floor(y)) ? 0 : 1, x + y, fade);
    for (const p of sim.walkers) walker(p.who, p.x, p.y, !p.waits);
    for (const {way, k, b, people} of sim.stops) for (const p of people) {
      const u = b * PITCH + (way === 'x' ? 2.5 : 1.6) + p.spot * .5, v = k * PITCH + 4.1 + Math.min(1, p.out) * .35 + Math.max(0, p.out - 1) * .85;
      walker(p.who, ...way === 'x' ? [u, v] : [v, u], p.out !== 1, Math.min(1, p.out * 2));
    }
    metro.show(train, s.clock, add);
    return out;
  };
  s.tick = dt => {
    s.center.roof.name = `dc-roof-${turn(s)}`;
    if (dt) sim.step(dt), train.step(dt);
    for (const [j, way, t] of lamps) t.name = `signal-${sim.shows(j, way)}`;
    s.moving = move();
  };
  s.tick(0);
  return s;
}
