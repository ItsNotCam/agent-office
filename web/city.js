// The main floor as a city: every chat is an office building, with a floor for its main agent and one for each subagent. What a
// building looks like and everything round it is the biome's, see biomes/meadow/city.js.
import {biome, looks, picked} from './biomes.js';
import {Scene} from './scene.js';
import {hall, small, turn} from './datacenter.js';
import {FALLS, plane} from './plane.js';
import {beat, planeOf} from './planes.js';
import {lit} from './streets.js';
import {PITCH, clear, reach} from './traffic.js';
import {hung} from './trains.js';
import {now as weather} from './weather.js';

const FLOOR = 11, BASE = 14, MOST = 7;  // a block is 3 tiles of building and 1 of pavement each side. Taller ones would hide the block behind.
const plot = (i, j) => [i * PITCH + 1, j * PITCH + 1];

// The look of every agent by itself, for a biome that shows each of them.
export const each = agents => agents.map(a => LOOK[a.state] ?? 'on');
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
export function storeys(style, floors, from) {
  const {turn} = looks.styles[style];
  return [[`${style}-base`, BASE, 0],
    ...floors.map((f, k) => [`${style}-${lit(f, from + k)}${turn(k)}`, FLOOR, k + 1, `${style}-off${turn(k)}`]),
    [`${style}-roof${turn(floors.length)}`, 2, 50]];
}
export const top = style => looks.styles[style].above;  // how far a sign clears what's on the roof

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
function overhead(s, of) {
  const flier = plane(of), to = Math.max(s.w, 2 * s.h) / 45 + 9, high = 34 + Math.max(60, s.lid ?? 0, ...Object.values(s.tops).map(t => t.at[2])), every = 2 * to / PACE + AWAY;
  const across = (s.w / 2 - s.left) / 16, down = (s.h / 2 - s.top + high) / 8, [u, v] = [(down + across) / 2, (down - across) / 2];
  const now = () => {
    const k = Math.floor(s.clock / every), far = (s.clock - k * every) * PACE - to, way = k * 2.4 + .5, aside = (k * 7 % 5 - 2) * 1.2;
    return {way, x: u + Math.cos(way) * far - Math.sin(way) * aside, y: v + Math.sin(way) * far + Math.cos(way) * aside, fade: Math.max(0, Math.min(1, (to - Math.abs(far)) / 3))};
  };
  s.train = (left, top) => {
    const p = now(), [x, y] = s.spot(p.x, p.y, high);
    return p.fade > .3 && Math.hypot(x - left, y - top) < (flier.near + 4) * s.zoom ? 'plane' : undefined;
  };
  return () => {
    const {way, x, y, fade} = now(), [u, v] = FALLS.map((off, k) => [x, y][k] + off * high / 16);
    return fade > .02 ? [{...flier.passed(way), x: u, y: v, z: 0, order: -1e6, moves: true, fade: .3 * fade}, {...flier.passing(way, beat(of, s.clock)), x, y, z: high, order: 1e6, moves: true, fade, bright: true, rim: 'train:plane'}] : [];
  };
}

// `blocks` is [{group, style, i, j, floors, looks}] on an n by n grid with the data center on block `dc`, and `spans` [{group, style, a, b, floors}] what joins blocks a and b into one building.
// Everything else is the biome's `ground`, and the scene is cut to where the buildings are. `own` is for the city of one repo, whose data
// center only shows what its chats run: {group, busy, failed}. `key` is the biome's, and `kind` which kind of city it is, where that has several.
export function build(canvas, n, dc, blocks, spans, own = null, key = picked(), kind) {
  const W = PITCH * n - 2, s = new Scene(canvas, W, W, 112), {mid, to} = reach(n), wide = to * 16 * Math.SQRT2, kit = biome(key, kind).city;
  const used = new Set([dc, ...blocks.map(b => [b.i, b.j])].map(String)), roofs = new Map();  // the blocks with buildings, and how high each one's roof is
  crop(s, blocks, dc);
  s.tops = {};
  // How far the drawing reaches and how it goes into the dark, and nothing round the city, until the ground says otherwise.
  s.land = () => [];
  s.bounds = [s.left - wide, s.top + mid * 16 - wide / 2, s.left + wide, s.top + mid * 16 + wide / 2].map(Math.round);
  s.fade = {x: s.left, y: s.top + mid * 16, r: wide, at: f => clear(n, mid + f * to, mid)};

  const stand = (name, x, y, z = 1) => s.put(name, x, y, {solid: false, z});
  const hut = own && small(s, ...plot(...dc), 1, own.group, own, kit.center);
  if (own) s.own = hut.sign;
  else hall(s, ...plot(...dc), kit.center);
  roofs.set(String(dc), (own ? s.own : s.center.sign)[2] - 12);
  // One building as most have it, from the ground up. Gives how high its roof is, and its sign.
  const usual = b => {
    const [x, y] = plot(b.i, b.j), {style} = b;
    let z = 1;
    for (const [name, tall, k, dark] of storeys(style, b.floors, Math.round(b.i + b.j))) {
      Object.assign(stand(name, x, y, z), {group: b.group, order: x + y + 3 + k * .001, dark});
      z += tall;
    }
    return {roof: z - 2, sign: [x + 1.5, y + 1.5, z + top(style)]};
  };

  // Makes room round the buildings for something big, such as a dome: so many pixels more on each side of what's shown when you come in.
  const widen = (left, top = left, right = left, bottom = top) => {
    Object.assign(s, {w: s.w + left + right, h: s.h + top + bottom, left: s.left + left, top: s.top + top, bounds: s.bounds.map((v, k) => v + (k % 2 ? top : left))});
    if (s.fade) s.fade = {...s.fade, x: s.fade.x + left, y: s.fade.y + top};
  };
  const plan = {biome: key, kind, n, dc, blocks, spans, own, used, from: -dc[0], W, mid, to, base: BASE, floor: FLOOR, hung: hung(), plot, stand, roof: (i, j) => roofs.get(`${i},${j}`) ?? null, widen};
  for (const b of blocks) {
    const {roof, sign} = kit.building?.(s, plan, b, () => usual(b)) ?? usual(b), up = (sign[0] + sign[1] - 3) * 8 - sign[2];  // a building's sign goes on its highest roof
    roofs.set(`${b.i},${b.j}`, roof);
    if (!(s.tops[b.group]?.up <= up)) s.tops[b.group] = {up, at: sign};
  }
  for (const span of spans) kit.link(s, plan, span);
  const ground = kit.ground(s, plan);
  s.fade ||= {x: 0, y: 0, r: 1e6, at: () => 1};  // snow reads it, so a ground that wants none gets one that never sets in
  const flying = own && !s.buried ? overhead(s, planeOf(key)) : () => [];  // it's only on the map that you can ride along
  s.tick = dt => {
    if (hut) hut.spin();
    else s.center.roof.name = `${s.center.name}-roof-${turn(s)}`;
    if (dt) ground.step(dt);
    s.moving = [...ground.moving(weather), ...flying()];
  };
  s.tick(0);
  return s;
}
