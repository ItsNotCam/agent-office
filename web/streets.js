// The ground of a city with streets: the streets, the parks, the empty blocks and all that's round the city, the bus stops, the
// metro and what moves. `streets(…)` makes a biome's `ground` hook out of what it wants different, and with nothing it's the city of
// the meadow. Also the floors over the street that join two blocks of one building. A worker loads this, so nothing here may touch the
// page while it's loaded.
import {WHERE} from './atlas.js';
import * as metro from './metro.js';
import {CARS, furnish, join} from './parks.js';
import {LOOKS, PITCH, Traffic, clear, dice} from './traffic.js';

const inside = v => (v % PITCH + PITCH) % PITCH, road = v => inside(v) >= 5, near = v => inside(v) === 0 || inside(v) === 4, inner = v => inside(v) > 0 && inside(v) < 4;
const TILES = {road: 'road', zebra: 'zebra', pave: 'pave', grass: 'grass', dirt: 'dirt', water: 'water', bank: 'bank'};
export const lit = (look, k) => look === 'on' ? ['on', 'on2', 'on3'][k % 3] : look;  // so the windows lit aren't the same on every floor

// The upper floors carry on over the street from one block to the other, high enough for a bus.
export function floorsOver(s, {plot, stand, base, floor}, {group, style, a, b, floors}) {
  const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [x, y] = plot(i, j), way = a[0] === b[0] ? 'y' : 'x';
  const over = (name, z, k) => Object.assign(stand(`${style}-over-${way}-${name}`, x, y, z), {group, order: x + y + 8.4 + k * .001});
  over('under', base - 1, 0);
  floors.forEach((f, k) => { over(lit(f, Math.round(i + j) + k + 1), base + 1 + k * floor, k + 1).dark = `${style}-over-${way}-off`; });
  over('roof', base + 1 + floors.length * floor, 50);
}

// ---------- around the city ----------

// What's on a block nobody's chat is on, when it's not part of a park. It depends only on where the block is, so it stays as chats come and go.
// Everything keeps well away from the streets behind it, so it never hides one and can be painted into the ground.
const LOW = ['low-shops', 'low-houses', 'low-school', 'low-flats', 'low-depot', 'low-houses'];
export function block(i, j, from, park, {low = LOW, cars = CARS} = {}) {  // `park`: between the buildings, so only what's low and quiet
  const r = k => dice(`${i + from},${j + from} ${k}`), what = park ? .785 + r(0) * .215 : r(0), put = [], add = (name, x, y, z = 1) => put.push({name, x: i * PITCH + x, y: j * PITCH + y, z});
  const trees = (n, from) => { for (let k = 0; k < 9; k++) if (r(`t${k}`) < n) add(r(`k${k}`) < .75 ? 'tree' : 'bush', from + k % 3 * 1.05 + r(`x${k}`) * .5, from + Math.floor(k / 3) * 1.05 + r(`y${k}`) * .5); };
  if (what < .5) {
    if (low.length) add(low[Math.floor(r(1) * low.length)], 1.5, 1.5);
    return {ground: 'pave', put};
  }
  if (what < .62) {
    add('bays', .25, .25, 0);
    for (let k = 1; k < 6; k++) for (const [y, dir] of [[.4, 'ur'], [3.4, 'dl']]) if (cars.length && r(`${k}${dir}`) < .25) add(`${cars[Math.floor(r(`c${k}${dir}`) * cars.length)]}-${dir}`, .125 + k * .75, y);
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

// Which streets are left when the city ends at `gone` tiles, like `join` says it: one is shut from the block where it ends, and so is one that only leads there.
function through(n, {shut, ...rest}, gone) {
  const ends = new Set(), is = (way, k, b) => shut(way, k, b) || ends.has(`${way} ${k} ${b}`);
  for (const way of ['x', 'y']) for (let k = -2; k <= n; k++) for (let b = -2; b <= n + 1; b++) {
    const across = k * PITCH + 6, along = b * PITCH;
    if ([0, 1, 2, 3, 4].some(v => way === 'x' ? gone(along + v, across) : gone(across, along + v))) ends.add(`${way} ${k} ${b}`);
  }
  for (let more = true; more;) {
    more = false;
    for (let i = -2; i <= n; i++) for (let j = -2; j <= n; j++) {
      const open = [['x', j, i], ['x', j, i + 1], ['y', i, j], ['y', i, j + 1]].filter(arm => !is(...arm));
      if (open.length === 1) ends.add(open[0].join(' ')), more = true;
    }
  }
  return {...rest, shut: is, arms: (i, j) => [is('x', j, i), is('x', j, i + 1), is('y', i, j), is('y', i, j + 1)].filter(gone => !gone).length};
}

// ---------- the ground ----------

// What a biome may want different, each with the meadow's. A name is that of a sprite, and null leaves the thing out.
export function streets({
  tiles = {},  // other names for road, zebra, pave, grass, dirt, water, bank
  props = {},  // other names for what stands about: tree, bush, bench-r, pond, court, bays, low-…, and the metro's metro-…. Or (x, y) => name, by where it is
  low,  // the small buildings on empty blocks and in parks of homes, instead of the meadow's
  outside = block,  // what's on a block that's neither a building's nor in a park
  parks = {},  // {kinds, edge, apart}: which kinds of park there are in the city and past its edge, and which blocks can't be joined, see parks.js
  beyond = null,  // (x, y, past, plan) => another tile for one off the buildings' own, '' to leave it bare, or nothing to keep it. `past` is how many tiles it is past the city's edge, below 0 inside
  vehicles = {...LOOKS, parked: CARS},  // {car, moto, bus, parked}: what drives, and what stands in car parks
  walkers = 'walker',
  trees = 'tree-small',  // by every building
  lamps = 'lamppost',  // the same
  stops = {bay: 'bay', shelter: 'shelter'},
  signals = 'signal',
  metro: rail = 'metro',
} = {}) {
  const names = {...TILES, ...tiles}, prop = (name, x = 0, y = 0) => { const as = name in props ? props[name] : name; return typeof as === 'function' ? as(x, y) : as; }, drives = vehicles ?? {}, cars = drives.parked ?? [];
  const part = what => prop(`${rail}-${what}`);  // a sprite of the metro
  // A tile's own name, or the biome's for it. `road-x` and the like keep their ending where the biome's has one.
  const tile = name => {
    const [stem, end] = name.split('-'), as = names[stem];
    return !(stem in names) ? name : as && end && WHERE[`${as}-${end}`] ? `${as}-${end}` : as;
  };
  let traffic = null, train = null;  // kept when the city is redrawn, so nothing jumps

  return (s, plan) => {
    const {n, dc, used, from, W, mid, to} = plan, stop = rail ? `${metro.station(n)}` : '';
    const sides = v => [Math.floor(v / PITCH), Math.floor((v + 2) / PITCH)], mine = (x, y) => sides(x).some(i => sides(y).some(j => used.has(`${i},${j}`)));  // a street belongs to the blocks on both sides
    // What's there instead, past the city's edge: a tile's name, '' for nothing at all, or null when it's as it would be anyway.
    const over = (x, y) => {
      const other = beyond && !mine(x, y) ? beyond(x, y, Math.max(-x, -y, x - W + 1, y - W + 1), plan) : null;
      return other || other === '' ? other : null;
    };
    const gone = (x, y) => over(Math.floor(x), Math.floor(y)) !== null;  // nothing drives where the city has ended
    const parted = join(n, from, (i, j) => used.has(`${i},${j}`) || `${i},${j}` === stop || gone(i * PITCH + 2, j * PITCH + 2), parks), joined = beyond ? through(n, parted, gone) : parted, key = `${plan.biome} ${n} ${joined.key} ${beyond ? [...used].join(' ') : ''}`;
    if (rail && (train?.n !== n || train.biome !== plan.biome)) train = Object.assign(new metro.Metro(n), {biome: plan.biome});
    if (traffic?.key !== key) traffic = Object.assign(new Traffic(n, joined.shut, {looks: drives, walkers: !!walkers, stops: !!stops}), {key});
    const sim = traffic;
    const lay = (name, x, y) => { if (name) s.lay(name, x, y); };
    const stand = (name, x, y, z) => name && plan.stand(name, x, y, z);
    for (let x = -2; x < W + 2; x++) for (let y = -2; y < W + 2; y++) if (mine(x, y)) lay(tile(street(x, y, joined)), x, y);  // up to and with the streets around it

    // Everything but the blocks with buildings that shows within [l, t, r, b] of the drawing: first what's flat, then what stands on it, back to front.
    const made = new Map();  // what's on each park or block, once it's been in view
    s.land = (l, t, r, b) => {
      const flat = [], put = [], seen = new Set(), get = (key, make) => {
        if (!made.has(key)) {
          const {put: all, ...rest} = make();
          made.set(key, {...rest, put: all.flatMap(p => { const name = prop(p.name, p.x, p.y); return name && over(Math.floor(p.x + .5), Math.floor(p.y + .5)) === null ? [{...p, name}] : []; })});
        }
        if (!seen.has(key)) seen.add(key), put.push(...made.get(key).put);
        return made.get(key);
      };
      // What's on the tile, off the buildings' own.
      const floor = (x, y) => {
        const past = over(x, y);
        if (past !== null) return past;
        const park = joined.on(x, y), i = Math.floor(x / PITCH), j = Math.floor(y / PITCH);
        if (park) return get(park, () => furnish(park, joined.on, {cars, low})).ground(x, y);
        if (beyond && (road(x) && road(y) ? !joined.arms(i, j) : road(x) ? joined.shut('y', i, j) : road(y) && joined.shut('x', j, i))) return 'grass';  // a street that led nowhere
        if (road(x) || road(y)) return street(x, y, joined);
        const {lake, ground} = get(`${i},${j}`, () => `${i},${j}` === stop ? SQUARE(i, j) : outside(i, j, from, Math.min(i, j) >= 0 && Math.max(i, j) < n, {low, cars}));
        return lake && inner(x) && inner(y) ? 'water' : ground;
      };
      const dry = (x, y) => mine(x, y) || floor(x, y) !== 'water';
      const [x0, x1, y0, y1] = [(l - s.left) / 16 - 3, (r - s.left) / 16 + 3, (t - s.top) / 8 - 3, (b - s.top) / 8 + 8];  // the least and most of x - y, then of x + y
      const add = (name, x, y) => { if (name) flat.push({x, y, name}); };
      for (let x = Math.floor((x0 + y0) / 2); x <= (x1 + y1) / 2; x++) for (let y = Math.floor(Math.max(y0 - x, x - x1)); y <= Math.min(y1 - x, x - x0); y++) {
        if (Math.hypot(x + .5 - mid, y + .5 - mid) > to + 1 || mine(x, y)) continue;
        const name = floor(x, y);
        add(tile(name), x, y);
        const sides = name === 'water' ? dry(x - 1, y) + 2 * dry(x, y - 1) + 4 * dry(x - 1, y - 1) : 0;  // the water lies low, so the sides at the back show
        if (sides) add(tile(`bank-${sides}`), x, y);
      }
      return [...flat, ...put.sort((p, q) => !!p.z - !!q.z || (p.z ? p.x + p.y - q.x - q.y : 0))];
    };

    for (const p of used) {
      const [x, y] = p.split(',').map(v => v * PITCH);
      if (lamps) stand(lamps, x + 4.3, y + 4.3), s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: x + 4.8, y: y + 4.8, r: 17});
      stand(trees, x + 3.4, y - .3), stand(trees, x - .3, y + 3.4);
    }

    // What's away from the buildings stays in the background.
    const stopping = sim.stops.filter(({way, k, b}) => used.has(way === 'x' ? `${b},${k}` : `${k},${b}`));
    const mids = [dc, ...plan.blocks.map(b => [b.i, b.j])].map(p => p.map(v => v * PITCH + 2.5));
    const far = (x, y) => Math.max(0, Math.min(1, (Math.min(...mids.map(([u, v]) => Math.hypot(x - u, y - v))) - 4) / 3));
    for (const {way, k, b} of stopping) {
      const at = (u, v) => way === 'x' ? [b * PITCH + u, k * PITCH + v] : [k * PITCH + v, b * PITCH + u], [x, y] = at(way === 'x' ? 2 : 1.1, 4.02);
      if (stops.bay) lay(`${stops.bay}-${way}`, ...at(way === 'x' ? 2 : 1, 5));
      if (stops.shelter) stand(`${stops.shelter}-${way}`, x, y).order = (b + k) * PITCH + 5.1;  // against the building, with everyone in front of it
    }
    if (rail) metro.build(s, n, part, plan.hung);
    const poles = [];
    if (signals) for (const j of sim.junctions.values()) for (const [way, x, y] of [['x', 4.3, 6.75], ['y', 6.75, 4.3]]) {
      const u = j.i * PITCH + x, v = j.j * PITCH + y;
      if (clear(n, u, v) > .6 && far(u, v) < .4 && joined.arms(j.i, j.j) > 2) poles.push([j, way, stand(`${signals}-red`, u, v)]);
    }

    // Everything that moves, as sprites. What's in the haze fades with it.
    const moving = () => {
      for (const [j, way, t] of poles) t.name = `${signals}-${sim.shows(j, way)}`;
      const out = [], add = (name, x, y, z, mid, fade = 1) => out.push({name, x, y, z, order: mid, moves: true, fade});
      for (const l of sim.lanes) for (const v of l.all) {
        const {x, y, dir} = sim.spot(l, v), past = Math.max(-x, -y, x - W, y - W);  // tiles past the chats' part of town, where traffic is dimmed like the rest
        const fade = clear(n, x + .5, y + .5) * (1 - .5 * Math.max(0, Math.min(1, (past - 1) / 4))) * (1 - .6 * far(x + .5, y + .5)), slack = v.kind === 'bus' ? 0 : .06;
        if (fade > .02 && !gone(x + .5, y + .5)) add(`${v.art}-${dir}`, x - (l.way === 'x' ? slack : 0), y - (l.way === 'y' ? slack : 0), 0, x + y + v.long / 2 + .5, fade);
      }
      const walker = (who, x, y, walks, fade) => { if (!gone(x, y)) add(`${walkers}-${who}-${walks ? Math.floor(s.clock * 5 + who) % 2 : 0}`, x - .5, y - .5, road(Math.floor(x)) || road(Math.floor(y)) ? 0 : 1, x + y, fade); };
      for (const p of sim.walkers) walker(p.who, p.x, p.y, !p.waits, 1 - .6 * far(p.x, p.y));
      for (const {way, k, b, people} of stopping) if (walkers) for (const p of people) {
        const u = b * PITCH + (way === 'x' ? 2.5 : 1.6) + p.spot * .5, v = k * PITCH + 4.1 + Math.min(1, p.out) * .35 + Math.max(0, p.out - 1) * .85;
        walker(p.who, ...way === 'x' ? [u, v] : [v, u], p.out !== 1, Math.min(1, p.out * 2));
      }
      if (rail) metro.show(train, s.clock, add, part, walkers, plan.hung);
      return out;
    };
    return {step: dt => { sim.step(dt); if (rail) train.step(dt); }, moving};
  };
}
