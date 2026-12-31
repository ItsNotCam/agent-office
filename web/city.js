// The main floor as a city: every chat is an office building, with a floor for its main agent and one for each subagent.
import {Scene} from './scene.js';
import {picked} from './biomes.js';
import {hall, small, turn} from './datacenter.js';
import * as metro from './metro.js';
import {CARS, furnish, join} from './parks.js';
import {FALLS, plane} from './plane.js';
import {PITCH, Traffic, clear, dice, reach} from './traffic.js';

const FLOOR = 11, BASE = 14, MOST = 7;  // a block is 3 tiles of building and 1 of pavement each side. Taller ones would hide the block behind.
// The looks for a building with several chats, whose square blocks can be joined over the street, and for one with a single chat.
export const MANY = ['glass', 'sand', 'brick', 'stone', 'white'], ONE = ['round', 'facet', 'twist', 'curve', 'fan', ...MANY];
const ABOVE = {glass: 26, brick: 22, sand: 28, stone: 24, white: 7, round: 18, facet: 26, twist: 27, curve: 14, fan: 11};  // how far a sign clears what's on the roof
const storey = (style, k) => MANY.includes(style) ? '' : `-${style === 'twist' ? k : 0}`;  // every floor of the twisted one is turned a bit further
const lit = (look, k) => look === 'on' ? ['on', 'on2', 'on3'][k % 3] : look;  // so the windows lit aren't the same on every floor
const inside = v => (v % PITCH + PITCH) % PITCH, road = v => inside(v) >= 5, near = v => inside(v) === 0 || inside(v) === 4, inner = v => inside(v) > 0 && inside(v) < 4;
const plot = (i, j) => [i * PITCH + 1, j * PITCH + 1];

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

// What a building is stacked from, from the ground up: [sprite, how high it is, its place in the order, the same with its lights out].
export const storeys = (style, floors, from) => [[`${style}-base`, BASE, 0],
  ...floors.map((f, k) => [`${style}-${lit(f, from + k)}${storey(style, k)}`, FLOOR, k + 1, `${style}-off${storey(style, k)}`]),
  [`${style}-roof${storey(style, floors.length)}`, 2, 50]];
export const top = style => ABOVE[style];

// ---------- around the city ----------

// What's on a block nobody's chat is on, when it's not part of a park. It depends only on where the block is, so it stays as chats come and go.
// Everything keeps well away from the streets behind it, so it never hides one and can be painted into the ground.
const LOW = ['low-shops', 'low-houses', 'low-school', 'low-flats', 'low-depot', 'low-houses'];
function outside(i, j, from, park) {  // `park`: between the buildings, so only what's low and quiet
  const r = k => dice(`${i + from},${j + from} ${k}`), what = park ? .785 + r(0) * .215 : r(0), put = [], add = (name, x, y, z = 1) => put.push({name, x: i * PITCH + x, y: j * PITCH + y, z});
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
  if (what < .8) {
    for (const [x, y] of [[1.2, 3.8], [3.9, 3.6], [2.6, 3.95]]) add(r(x) < .6 ? 'tree' : 'bush', x, y);
    return {ground: 'grass', lake: true, put};
  }
  if (what < .9) add('pond', 1.6, 1.4, 0), add('bench-r', 1.4, 3.6);
  trees(what < .9 ? .4 : park ? .5 : .95, 1.2);
  return {ground: 'grass', put};
}

// The block with the metro station is always the same: an open square, where the stairs come down.
const SQUARE = (i, j) => ({ground: 'pave', put: [['tree', .6, 3.5], ['tree', 2.8, 3.5]].map(([name, x, y]) => ({name, x: i * PITCH + x, y: j * PITCH + y, z: 1}))});

// What a tile of street or pavement is called. There are zebras where at least three streets meet.
function street(x, y, {arms, shut}) {
  const i = Math.floor(x / PITCH), j = Math.floor(y / PITCH), crossing = (i, j) => arms(i, j) > 2;
  const along = (v, way) => inside(v) === 5 ? `road-${way}` : 'road';
  if (road(x) && road(y)) return crossing(i, j) || shut('x', j, i) !== shut('x', j, i + 1) ? 'road' : shut('x', j, i) ? along(x, 'y') : along(y, 'x');
  if (road(y)) return near(x) && crossing(inside(x) ? i : i - 1, j) ? 'zebra-y' : along(y, 'x');
  if (road(x)) return near(y) && crossing(i, inside(y) ? j : j - 1) ? 'zebra-x' : along(x, 'y');
  return 'pave';
}

// Everything but the blocks with buildings that shows within [l, t, r, b] of the drawing: first what's flat, then what stands on it, back to front.
// `mine` says which tiles are the buildings', and `from` is where block 0 is, counted from the data center.
function land(s, n, from, parks, mine) {
  const {mid, to} = reach(n), stop = `${metro.station(n)}`, made = new Map();  // what's on each park or block, once it's been in view
  return (l, t, r, b) => {
    const tiles = [], put = [], seen = new Set(), get = (key, make) => {
      if (!made.has(key)) made.set(key, make());
      if (!seen.has(key)) seen.add(key), put.push(...made.get(key).put);
      return made.get(key);
    };
    // What's on the tile, off the buildings' own.
    const floor = (x, y) => {
      const park = parks.on(x, y), i = Math.floor(x / PITCH), j = Math.floor(y / PITCH);
      if (park) return get(park, () => furnish(park, parks.on)).ground(x, y);
      if (road(x) || road(y)) return street(x, y, parks);
      const {lake, ground} = get(`${i},${j}`, () => `${i},${j}` === stop ? SQUARE(i, j) : outside(i, j, from, Math.min(i, j) >= 0 && Math.max(i, j) < n));
      return lake && inner(x) && inner(y) ? 'water' : ground;
    };
    const dry = (x, y) => mine(x, y) || floor(x, y) !== 'water';
    const [x0, x1, y0, y1] = [(l - s.left) / 16 - 3, (r - s.left) / 16 + 3, (t - s.top) / 8 - 3, (b - s.top) / 8 + 8];  // the least and most of x - y, then of x + y
    for (let x = Math.floor((x0 + y0) / 2); x <= (x1 + y1) / 2; x++) for (let y = Math.floor(Math.max(y0 - x, x - x1)); y <= Math.min(y1 - x, x - x0); y++) {
      if (Math.hypot(x + .5 - mid, y + .5 - mid) > to + 1 || mine(x, y)) continue;
      const name = floor(x, y);
      tiles.push({x, y, name});
      const sides = name === 'water' ? dry(x - 1, y) + 2 * dry(x, y - 1) + 4 * dry(x - 1, y - 1) : 0;  // the water lies low, so the sides at the back show
      if (sides) tiles.push({x, y, name: `bank-${sides}`});
    }
    return [...tiles, ...put.sort((p, q) => !!p.z - !!q.z || (p.z ? p.x + p.y - q.x - q.y : 0))];
  };
}

// ---------- the city ----------

// Cuts the scene down to its buildings, with room above them for signs. Buildings of up to four floors all get the same.
function crop(s, blocks, dc) {
  const all = [...blocks, {i: dc[0], j: dc[1], floors: [], style: ''}], mid = b => [(b.i - b.j) * PITCH * 16, (b.i + b.j) * PITCH * 8 + 40];
  const x = all.map(b => mid(b)[0]), top = Math.min(...all.map(b => mid(b)[1] - BASE - FLOOR * Math.max(4, b.floors.length) - 52)), foot = Math.max(...all.map(b => mid(b)[1])) + 40;
  const left = Math.min(...x) - 112;
  Object.assign(s, {w: Math.max(...x) + 112 - left, h: foot - top, left: -left, top: -top});
}

// The plane passes over the middle of what you see again and again, high above the roofs, and each time another way. Between two of those it's out of sight for a while.
const AWAY = 4, PACE = 4;  // seconds, and tiles/s
function overhead(s) {
  const to = Math.max(s.w, 2 * s.h) / 45 + 9, high = 34 + Math.max(60, ...Object.values(s.tops).map(t => t.at[2])), every = 2 * to / PACE + AWAY;
  const across = (s.w / 2 - s.left) / 16, down = (s.h / 2 - s.top + high) / 8, [u, v] = [(down + across) / 2, (down - across) / 2];
  const now = () => {
    const k = Math.floor(s.clock / every), far = (s.clock - k * every) * PACE - to, way = k * 2.4 + .5, aside = (k * 7 % 5 - 2) * 1.2;
    return {way, x: u + Math.cos(way) * far - Math.sin(way) * aside, y: v + Math.sin(way) * far + Math.cos(way) * aside, fade: Math.max(0, Math.min(1, (to - Math.abs(far)) / 3))};
  };
  s.train = (left, top) => {
    const p = now(), [x, y] = s.spot(p.x, p.y, high);
    return p.fade > .3 && Math.hypot(x - left, y - top) < (plane(picked()).near + 4) * s.zoom ? 'plane' : undefined;
  };
  return () => {
    const {way, x, y, fade} = now(), flier = plane(picked()), [u, v] = FALLS.map((off, k) => [x, y][k] + off * high / 16);
    return fade > .02 ? [{...flier.passed(way), x: u, y: v, z: 0, order: -1e6, moves: true, fade: .3 * fade}, {...flier.passing(way), x, y, z: high, order: 1e6, moves: true, fade, bright: true, rim: 'train:plane'}] : [];
  };
}

let traffic = null, train = null;  // kept when the city is redrawn, so nothing jumps

// `blocks` is [{group, style, i, j, floors}] on an n by n grid with the data center on block `dc`, and `spans` [{group, style, a, b, floors}] what joins blocks a and b into one building.
// Everything else is parks, and the scene is cut to where the buildings are. `own` is for the city of one repo, whose data center only shows
// what its chats run: {group, busy, failed}.
export function build(canvas, n, dc, blocks, spans, own = null) {
  const W = PITCH * n - 2, s = new Scene(canvas, W, W, 112), from = -dc[0];
  const used = new Set([dc, ...blocks.map(b => [b.i, b.j])].map(String)), stop = `${metro.station(n)}`;
  const parks = join(n, from, (i, j) => used.has(`${i},${j}`) || `${i},${j}` === stop), key = `${n} ${parks.key}`;
  if (train?.n !== n) train = new metro.Metro(n);
  if (traffic?.key !== key) traffic = Object.assign(new Traffic(n, parks.shut), {key});
  const sim = traffic, {mid, to} = reach(n), wide = to * 16 * Math.SQRT2;
  const sides = v => [Math.floor(v / PITCH), Math.floor((v + 2) / PITCH)], mine = (x, y) => sides(x).some(i => sides(y).some(j => used.has(`${i},${j}`)));  // a street belongs to the blocks on both sides
  crop(s, blocks, dc);
  for (let x = -2; x < W + 2; x++) for (let y = -2; y < W + 2; y++) if (mine(x, y)) s.lay(street(x, y, parks), x, y);  // up to and with the streets around it
  s.land = land(s, n, from, parks, mine);
  s.tops = {};
  s.bounds = [s.left - wide, s.top + mid * 16 - wide / 2, s.left + wide, s.top + mid * 16 + wide / 2].map(Math.round);
  s.fade = {x: s.left, y: s.top + mid * 16, r: wide, at: f => clear(n, mid + f * to, mid)};

  const stand = (name, x, y, z = 1) => s.put(name, x, y, {solid: false, z});
  const hut = own && small(s, ...plot(...dc), 1, own.group, own);
  if (own) s.own = hut.sign;
  else hall(s, ...plot(...dc));
  for (const b of blocks) {
    const [x, y] = plot(b.i, b.j), {style} = b;
    let z = 1;
    for (const [name, tall, k, dark] of storeys(style, b.floors, b.i + b.j)) {
      Object.assign(stand(name, x, y, z), {group: b.group, order: x + y + 3 + k * .001, dark});
      z += tall;
    }
    const over = z + top(style), up = (b.i + b.j) * PITCH * 8 - over;  // a building's sign goes on its highest roof
    if (!(s.tops[b.group]?.up <= up)) s.tops[b.group] = {up, at: [x + 1.5, y + 1.5, over]};
  }
  for (const {group, style, a, b, floors: all} of spans) {  // the upper floors carry on over the street, high enough for a bus
    const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [x, y] = plot(i, j), way = a[0] === b[0] ? 'y' : 'x';
    const over = (name, z, k) => Object.assign(stand(`${style}-over-${way}-${name}`, x, y, z), {group, order: x + y + 8.4 + k * .001});
    over('under', BASE - 1, 0);
    all.forEach((f, k) => { over(lit(f, i + j + k + 1), BASE + 1 + k * FLOOR, k + 1).dark = `${style}-over-${way}-off`; });
    over('roof', BASE + 1 + all.length * FLOOR, 50);
  }
  for (const p of used) {
    const [x, y] = p.split(',').map(v => v * PITCH);
    stand('lamppost', x + 4.3, y + 4.3);
    s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: x + 4.8, y: y + 4.8, r: 17});
    stand('tree-small', x + 3.4, y - .3), stand('tree-small', x - .3, y + 3.4);
  }

  // What's away from the buildings stays in the background.
  const stops = sim.stops.filter(({way, k, b}) => used.has(way === 'x' ? `${b},${k}` : `${k},${b}`));
  const mids = [dc, ...blocks.map(b => [b.i, b.j])].map(p => p.map(v => v * PITCH + 2.5));
  const far = (x, y) => Math.max(0, Math.min(1, (Math.min(...mids.map(([u, v]) => Math.hypot(x - u, y - v))) - 4) / 3));
  for (const {way, k, b} of stops) {
    const at = (u, v) => way === 'x' ? [b * PITCH + u, k * PITCH + v] : [k * PITCH + v, b * PITCH + u], [x, y] = at(way === 'x' ? 2 : 1.1, 4.02);
    s.lay(`bay-${way}`, ...at(way === 'x' ? 2 : 1, 5));
    stand(`shelter-${way}`, x, y).order = (b + k) * PITCH + 5.1;  // against the building, with everyone in front of it
  }
  metro.build(s, n);
  const lamps = [];
  for (const j of sim.junctions.values()) for (const [way, x, y] of [['x', 4.3, 6.75], ['y', 6.75, 4.3]]) {
    const u = j.i * PITCH + x, v = j.j * PITCH + y;
    if (clear(n, u, v) > .6 && far(u, v) < .4 && parks.arms(j.i, j.j) > 2) lamps.push([j, way, stand('signal-red', u, v)]);
  }

  const flying = own ? overhead(s) : () => [];  // it's only on the map that you can ride along
  // Everything that moves, as sprites. What's in the haze fades with it.
  const move = () => {
    const out = [], add = (name, x, y, z, mid, fade = 1) => out.push({name, x, y, z, order: mid, moves: true, fade});
    for (const l of sim.lanes) for (const v of l.all) {
      const {x, y, dir} = sim.spot(l, v), past = Math.max(-x, -y, x - W, y - W);  // tiles past the chats' part of town, where traffic is dimmed like the rest
      const fade = clear(n, x + .5, y + .5) * (1 - .5 * Math.max(0, Math.min(1, (past - 1) / 4))) * (1 - .6 * far(x + .5, y + .5)), slack = v.kind === 'bus' ? 0 : .06;
      if (fade > .02) add(`${v.art}-${dir}`, x - (l.way === 'x' ? slack : 0), y - (l.way === 'y' ? slack : 0), 0, x + y + v.long / 2 + .5, fade);
    }
    const walker = (who, x, y, walks, fade) => add(`walker-${who}-${walks ? Math.floor(s.clock * 5 + who) % 2 : 0}`, x - .5, y - .5, road(Math.floor(x)) || road(Math.floor(y)) ? 0 : 1, x + y, fade);
    for (const p of sim.walkers) walker(p.who, p.x, p.y, !p.waits, 1 - .6 * far(p.x, p.y));
    for (const {way, k, b, people} of stops) for (const p of people) {
      const u = b * PITCH + (way === 'x' ? 2.5 : 1.6) + p.spot * .5, v = k * PITCH + 4.1 + Math.min(1, p.out) * .35 + Math.max(0, p.out - 1) * .85;
      walker(p.who, ...way === 'x' ? [u, v] : [v, u], p.out !== 1, Math.min(1, p.out * 2));
    }
    metro.show(train, s.clock, add);
    return [...out, ...flying()];
  };
  s.tick = dt => {
    if (hut) hut.spin();
    else s.center.roof.name = `dc-roof-${turn(s)}`;
    if (dt) sim.step(dt), train.step(dt);
    for (const [j, way, t] of lamps) t.name = `signal-${sim.shows(j, way)}`;
    s.moving = move();
  };
  s.tick(0);
  return s;
}
