// The map: one city per repo, as big as it has chats, and a railway that runs through all of them, with a plane above it. Which chats they are is inside.
import {biome, named, picked} from './biomes.js';
import {HALL, PAD, lay, levels, wake} from './chart.js';
import {storeys, top} from './city.js';
import {hall, small, turn} from './datacenter.js';
import {plan} from './flight.js';
import {alive, bare, rng, still} from './ground.js';
import {kindsOf} from './kinds.js';
import {save, saved} from './mapcache.js';
import * as monorail from './monorail.js';
import {mountain} from './mountain.js';
import {paint, scatter, sketch} from './paint.js';
import {FALLS, plane, sized} from './plane.js';
import {beat, planeOf} from './planes.js';
import {STEP, timetable} from './railway.js';
import {Scene} from './scene.js';
import {loaded, need, ready as pictured, sheet, sheetFor} from './sheet.js';
import {cover, dust} from './snow.js';
import {dice} from './traffic.js';
import {far, settle} from './towns.js';
import {running as picking} from './trains.js';
import * as rails from './voxel.js';
import {now as weather} from './weather.js';

const {CAR} = rails, COACH = 1.66;  // tiles from one coach to the next
// What trains look like, see `trains` in docs/BIOMES.md. These are today's two types, which a biome has unless it says otherwise.
const USUAL = {
  default: {train: rails.train, station: rails.station, mouth: rails.mouth, up: 0, hung: false},
  futuristic: {train: monorail.train, station: monorail.station, mouth: monorail.mouth, up: monorail.AIR, hung: true},
};
const kit = (key, type) => biome(key).map.trains?.(type) ?? USUAL[type];
const LOOK = {needs: 'red', failed: 'red', idle: 'calm', quiet: 'off', dormant: 'off'};
const LIFT = 1;  // pixels that houses stand above the land
// What a map's name says of its biome: nothing for the one that came first, as with `named`.
const marked = key => named('', key) ? [key] : [];

// Where these cities are and how large the map is, which is known at once.
function place(cities, key) {
  const {all, dc, edges} = settle(cities, key), [l, t, r, b] = edges, size = [Math.ceil(r - l), Math.ceil(b - t)];
  return {all, dc, edges, biome: key, origin: [Math.round(-l), Math.round(-t)], size, area: [-PAD[0], -PAD[1], size[0] + PAD[0], size[1] + PAD[1]]};
}
let kept = null, next = null;  // the map on show, and the one that's being painted to take its place
let show = null;  // draws the map afresh
// While nobody sees the map, as from a train on it, what moves on it isn't carved and the land stays as it is. Making other land, and the view
// from the train after it, would stop the train for a quarter of a second each time a chat comes or a repo falls asleep. `held` goes on with
// what was being made. Whoever shows the map again has to build it afresh.
let unseen = false, held = null;
export function hide(to) {
  unseen = to;
  if (!to && held) setTimeout(held), held = null;
}
let version = null;  // of the installed office. A picture painted by another version isn't used again

const LAID = 'laid';  // the land is known, and it's still to be painted
function begin() {
  try {
    const worker = new Worker(new URL('./maker.js', import.meta.url), {type: 'module'});
    worker.onerror = e => { e.preventDefault(), worker.broken = true; };  // it may be before there's any work for it
    return worker;
  } catch { return null; }
}
let ready = begin();  // the first one, started early, as that takes a while
// Has a worker chart the land and paint it, which would hold up the page. Its two answers are promises, and each is null when there's no worker to
// be had, so the page has to do it.
function hire(map, awake, key) {
  const answers = {}, promised = Object.fromEntries(['laid', 'painted'].map(k => [k, new Promise(done => { answers[k] = done; })])), stop = () => worker?.terminate(), worker = ready ?? begin();
  ready = null;
  try {
    if (worker.broken) throw worker;
    worker.onmessage = ({data: [what, found]}) => answers[what](found);
    worker.onerror = e => { e.preventDefault(); stop(); for (const done of Object.values(answers)) done(null); };
    const {dc, edges, origin, area, land, biome} = map, all = map.all.map(({key, k, kind, size, set, x, y, ext, level, used, plots, streets, hut}) => ({key, k, kind, size, set, x, y, ext, level, used, plots, streets, hut}));
    worker.postMessage({map: {all, dc, edges, origin, area, biome}, land: land && still(land), awake, hung: map.hung, key});
  } catch { for (const done of Object.values(answers)) done(null); }
  return {...promised, stop};
}
// Everything that has to be done for a map, in slices.
function* make(map, awake) {
  const key = version && JSON.stringify([version, map.id, map.look, map.hung, map.all.map(c => [c.x, c.y])]), kept = key && saved(key), job = map.job = hire(map, awake, key);
  yield;
  if (!map.land) {
    const found = yield job.laid, {rail, land, wild} = found ?? (yield* lay(map));
    map.all.forEach((c, n) => Object.assign(c, wild[n]));
    const {hill, peak} = biome(map.biome).map;
    Object.assign(map, {rail, land: found ? alive(land) : land, hills: rail.bores.map((b, n) => (hill ?? mountain)(rng(`tunnel ${n}`), b.wide, b.high, 1, peak ?? undefined))});
  }
  map.land = wake(map.land, awake, map.hung);
  yield LAID;
  map.works ??= yield* works(map);
  yield;
  const picture = yield* cover(painted(map, job, kept, key), map.land), missing = need(standing(map));
  if (missing) yield missing;  // the map there was stays until every place on this one is loaded
  return Object.assign(picture, {reach: map.area});
}
// The names of all that stands in its cities, which are built once more for this, where nobody sees them.
function standing(map) {
  if (!biome(map.biome).sprites?.partOf.size) return [];
  const s = new Scene({getContext() {}}, 1, 1);
  for (const c of map.all) town(s, c, map.cities.find(q => q.key === c.key), map.land, []);
  return s.things.map(t => t.name).filter(Boolean);
}
// The land of a map as a picture: the one that was kept, or a new one.
function* painted(map, job, kept, key) {
  let picture = kept && (yield kept);  // a promise, which `work` waits for
  if (picture) return job.stop(), picture;
  const found = yield job.painted;
  if (found) {
    const {image, spots} = found;
    picture = Object.assign(document.createElement('canvas'), {width: image.width, height: image.height, spots});
    picture.getContext('2d').drawImage(image, 0, 0);
    image.close();
    return picture;
  }
  picture = yield* paint(map.biome === loaded?.key ? sheet : yield sheetFor(map.biome), map.land);
  if (key) save(key, picture);
  return picture;
}
// Calls it as soon as the page has had its turn. A timer would wait 4 ms each time, which adds up to a third of a second for a new map.
const turns = [], line = new MessageChannel();
line.port1.onmessage = () => turns.shift()();
const soon = f => { turns.push(f), line.port2.postMessage(0); };
// Does it while the page goes on, and then has the map shown.
function work(map, job) {
  const go = got => {
    if (next !== map && kept !== map) return map.job?.stop();  // another one is wanted by now
    if (unseen && kept.picture && kept.type === map.type) return void (held = () => go(got));  // other trains show from a train too
    const until = performance.now() + (kept.picture ? 8 : 16);  // with only a coarse map to look at, there's less to hold up
    let step = job.next(got);
    while (!step.done && !step.value && performance.now() < until) step = job.next();
    if (step.value === LAID && kept === map && !map.picture) map.rough = dust(sketch(map.land), map.land), show();  // now it has water and trees
    if (!step.done) return void (step.value?.then ? step.value.then(go) : kept.picture ? setTimeout(go) : soon(go));
    map.picture = step.value, map.rough = null;
    kept = map, next = null;
    show();
  };
  // With a map already there, more changes may follow, and only the last is painted. Whoever picks other trains is waiting for them.
  const start = () => setTimeout(go, kept.picture && kept.type === map.type ? 1200 : 0);
  if (!kept.picture) job.next();  // the worker can begin right away
  loaded ? start() : pictured.then(start);
}
// The map to show for these cities. When they change, the last finished one stays until the new one is.
function current(cities) {
  const type = picking();
  if (unseen && kept?.picture && kept.type === type) return kept;
  const key = picked(), kinds = kindsOf(cities, key), id = JSON.stringify([...marked(key), ...cities.map(c => [c.key, c.k, ...kinds.has(c.key) ? [kinds.get(c.key)] : []])]), awake = new Set(cities.filter(c => c.states.some(q => q !== 'dormant')).map(c => c.key)), look = [...awake].join('\n');
  const same = map => map?.id === id && map.look === look && map.type === type;
  if (same(kept)) next = null;
  else if (!same(next)) {
    const had = [next, kept].find(map => map?.id === id) ?? {};
    next = {...had, id, look, type, hung: kit(key, type).hung, cities, picture: null, works: had.type === type ? had.works : null};
    if (!next.all) Object.assign(next, place(cities, key));
    const job = make(next, awake);
    if (!kept?.picture || kept.biome !== key) {  // nothing to look at yet, or it's of other land, so the cities stand on plain grass for now, and the rest comes as it's ready
      kept = next;
      for (const c of kept.all) c.trees ??= [], c.drives ??= [];
      const land = kept.land ?? (kept.bare = {...kept.bare ?? bare(kept.area, kept.origin, levels(kept), biome(key).land.bare?.(levels(kept)), key), awake});
      kept.rough = dust(sketch(land), land);
    }
    work(next, job);
  }
  return kept;
}

// ---------- the map ----------

// `cities` is [{key, k: how many chats, states: one per chat, run: {busy, failed} of what they run}], in an order that never changes.
// `again` is called once there's more to show, and should build it afresh. With a `ver`, finished maps are kept for the next load.
export function build(canvas, cities, again, ver) {
  show = again, version = ver;
  const map = current(cities), {all, dc, origin, size, area, picture} = map, land = map.land ?? map.bare, {high} = land, s = new Scene(canvas, 1, 1);
  Object.assign(s, {left: origin[0], top: origin[1], w: size[0], h: size[1], bounds: area, part: area, backdrop: picture ?? map.rough, pace: 50, towns: {}, site: map.land ? map : {...map, land, rail: {stops: []}}});
  const drives = [], fans = [], {center} = biome(map.biome).city;
  for (const c of all) {
    const now = cities.find(q => q.key === c.key) ?? map.cities.find(q => q.key === c.key);
    const {hut, sign} = town(s, c, now, land, drives);
    fans.push(hut.spin);
    s.towns[c.key] = {sign, hut: hut.foot};
  }

  // The data center is four halls, two by two. The one in front has the readings on it, and the others follow it.
  const ground = high(dc.x, dc.y), halls = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => { hall(s, dc.x - 1.5 + a * HALL, dc.y - 1.5 + b * HALL, center); return s.center; }), lead = halls[3];
  for (const h of halls) for (const t of [h.hall, h.cpu, h.gpu, h.ram, h.disk, h.roof, ...h.up]) t.z += ground;
  lead.sign = [dc.x - HALL, dc.y - HALL, halls[0].sign[2] + ground];
  const follow = () => {
    lead.roof.name = `${center}-roof-${turn(s)}`;
    for (const h of halls) for (const k in h) {
      if (k === 'up') h.up.forEach((t, n) => { t.name = lead.up[n].name; });
      else if (k !== 'sign') h[k].name = lead[k].name;
    }
  };

  // Whatever belongs on the tracks and the streets only shows once they do.
  const traffic = picture ? moving(s, map, drives) : () => [];
  s.tick = () => {
    follow();
    for (const spin of fans) spin();
    s.moving = traffic();
  };
  s.tick(0);
  return s;
}

// One city's houses, its own data center and its trees. Its cars are added to `drives`.
function town(s, c, {key, states, run}, {high, biome: land}, drives) {
  const {city: {center: sprites}, map: {autos, glow, town: own}} = biome(land, c.kind), group = `town:${key}`, r = rng(`${key} cars`), ground = high(c.x, c.y), awake = states.filter(q => q !== 'dormant').length;
  const stand = (name, x, y, z, more) => Object.assign(s.put(name, x, y, {solid: false, z}), {group, ...more});
  let peak = Infinity, hut = null;  // the highest spot of all its houses, down from tile 0, 0, and its own data center
  const houses = () => c.used.forEach((q, m) => {
    const x = c.x + q.x - 1.5, y = c.y + q.y - 1.5, order = x + y + 3;
    let z = ground + LIFT + q.rise;
    if (!q.tall) return stand(q.name, x, y, z, {order});
    for (const [name, up, k, dark] of storeys(q.style, Array(q.tall).fill(LOOK[states[m % states.length]] ?? 'on'), m)) {
      stand(name, x, y, z, {order: order + k * .001, dark});
      z += up;
    }
    peak = Math.min(peak, (x + y + 1) * 8 - z - top(q.style));
  });
  const center = () => {
    hut = small(s, c.x + c.hut[0] - 1.5, c.y + c.hut[1] - 1.5, ground + LIFT + (c.hut[2] ?? 0), group, run, sprites);
    const [x, y, z] = hut.sign;
    peak = Math.min(peak, (x + y) * 8 - z);
  };
  // A biome may show its chats in another way than by houses, see `town` in docs/BIOMES.md.
  if (own) {
    const looks = states.map(q => LOOK[q] ?? 'on'), show = (art, x, y, z, order, more) => { s.things.push({...art, x, y, z, order, group, ...more}); }, {top: up, hut: at} = own({stand, show, houses, center, group, ground, high}, c, {looks, awake, run}) ?? {};
    if (up !== undefined) peak = Math.min(peak, (c.x + c.y) * 8 - ground - up);
    if (at) hut = {spin: hut?.spin ?? (() => {}), foot: at};
  } else houses(), c.hut && center();
  hut ??= {spin() {}, foot: [c.x, c.y, ground]};

  for (const [name, x, y] of c.trees) stand(name, x - .5, y - .5, high(x, y));
  if (awake && glow !== false) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: c.x, y: c.y, z: ground, r: 8 + c.ext * 10, ink: glow});
  for (let n = 0; c.drives.length && autos.length && n < Math.min(9, awake && 1 + awake); n++) drives.push({line: c.drives[n % c.drives.length], art: autos[Math.floor(r() * autos.length)], pace: .8 + r() * .5, from: r() * 60});
  return {hut, sign: [c.x, c.y, (c.x + c.y) * 8 - peak + 8]};
}

// ---------- the railway and the cars ----------

const figure = (what, x, y, z, order) => ({...what, x, y, z, order});
// The data center, told to a biome the way a city is, so it can put something round it too: four halls, each with the room of a city's own.
const hub = ({x, y, ext, level}) => {
  const plots = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({x: a * HALL, y: b * HALL, up: 96})), wide = 2 * HALL * 16 + 50, high = 2 * HALL * 8;
  return {x, y, ext, level, key: null, plots, box: [-wide, -high - 96 - level, wide, high + 26 - level]};
};
// The spot so many tiles along the line.
const along = ({line, long}, d) => {
  const N = line.length, u = (d % long + long) % long / STEP, n = Math.floor(u), f = u - n, a = line[n % N], b = line[(n + 1) % N];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
};
// What stands by the tracks: `platforms` and `holes` say where trains stop and where they're inside a mountain, and `still` is how it all looks. And the way of the plane.
function* works(map) {
  const {all, dc, rail, hung, type, land, hills, biome: key} = map, still = [], platforms = [], holes = [], {high, track} = land, {station, mouth, up} = kit(key, type), own = biome(key).map;
  for (const t of rail.stops) {
    const {dir, along: [u, v]} = t, side = Math.sign(u * dir[1] - v * dir[0]), x = t.x - dir[0] * .98, y = t.y - dir[1] * .98, z = track(t.at), order = x + y, front = Math.sign(dir[0] + dir[1]);
    still.push(figure({...station(Math.atan2(v, u), side), town: `town:${t.key}`}, x, y, z, order));
    for (let n = 0; n < 3; n++) {  // people who wait
      const d = -1.1 + n * .95 + dice(`${t.key} waits ${n}`) * .5, who = Math.floor(dice(`${t.key} who ${n}`) * 4);
      still.push({name: `${own.walkers ?? 'walker'}-${who}-0`, x: x + u * d + dir[0] * .22 - .5, y: y + v * d + dir[1] * .22 - .5, z: z + 3 + up, order: order + .05 * front, moves: true, fade: 1, waits: t.key});
    }
    platforms.push({at: [t.x, t.y], x, y, z, order, front});
    yield;
  }
  for (const [n, b] of rail.bores.entries()) {
    const img = hills[n], order = b.x + b.y, from = b.from * STEP, to = b.to * STEP;
    still.push(figure({img, ax: img.width / 2, ay: img.height - 16}, b.x, b.y, high(b.x, b.y), order));
    const ends = [[from, -1], [to, 1]].map(([d, way]) => {
      const [x, y] = along(rail, d), p = along(rail, d - .4), q = along(rail, d + .4), out = Math.atan2((q[1] - p[1]) * way, (q[0] - p[0]) * way);
      const front = Math.cos(out) + Math.sin(out), o = front > -.35 ? Math.max(order + .01, x + y) : x + y;
      still.push(figure(mouth(out), x - Math.cos(out) * .55, y - Math.sin(out) * .55, track(d) - 1, o));
      return o + Math.sign(front) * .02;
    });
    holes.push({from, deep: to - from, ends});
    yield;
  }
  const spot = running(rail, track, platforms, holes);
  if (hung) yield* overhead(rail, land, still, spot, kit(key, type));
  for (const f of still) f.stays = !f.bare;  // so snow can lie on it
  const more = own.still?.(land, figure, all, spot, hub(dc), rail.stops) ?? [];  // which says itself what snow can lie on
  still.push(...more.next ? yield* more : more);  // it may work in slices too
  for (const c of all) still.push(...biome(key, c.kind).map.round?.(land, figure, c) ?? []);  // what only cities of one kind have round them
  return {still, platforms, holes, flight: yield* plan(map, yield* scatter(land, undefined, true), (up ?? 0) / 16)};
}
// The beam that trains hang from, a tile at a time, and the pylons that hold it.
export function* overhead(rail, land, still, spot, {iron, stone} = {}) {
  const {long} = rail, {track, high} = land, {SIDE, beam, behind, posts, pylon} = monorail, many = Math.round(long);
  const where = d => { const [x, y] = along(rail, d), a = along(rail, d - .5), b = along(rail, d + .5); return {x, y, z: track(d), way: Math.atan2(b[1] - a[1], b[0] - a[0])}; };
  for (let n = 0; n < many; n++) {
    const d = (n + .5) * long / many, half = long / many / 2, p = spot(d, half), from = p && d + Math.max(-half, p.lo / 16), to = p && d + Math.min(half, p.hi / 16);
    if (p && to - from > 1e-6) still.push({...beam(where, from, to, iron), order: p.order + p.over});  // nothing is left of one that ends right at a tunnel
    if (n % 8 === 7) yield;
  }
  for (const d of posts(rail)) {
    const p = spot(d, .53), way = behind(p.way), x = p.x - Math.sin(way) * SIDE / 16, y = p.y + Math.cos(way) * SIDE / 16;
    const deep = Math.max(0, Math.round(track(d) - high(x, y) + (wet(land, x, y) ? land.sunk : 0)));
    still.push(Object.assign(figure(pylon(way, deep, stone), p.x, p.y, p.z - deep, p.order - (p.over < .1 ? .07 : .6)), {bare: true}));
    yield;
  }
}
const wet = ({field, pond, at}, x, y) => field(pond, ...at(x, y)) > 0;
// Says for something at `d` tiles along the line, and `half` as long as given: where it is, which way it goes, when it's drawn, and what shows of
// it, as it may be on its way into a tunnel. `over` is how much later to draw what's right above it. Null when a mountain hides it.
export function running(rail, track, platforms, holes) {
  const {long} = rail, at = d => along(rail, d);
  return (d, half) => {
    const [x, y] = at(d), a = at(d - .5), b = at(d + .5), stop = platforms.find(t => far(t.at, [x, y]) < 3.6);
    let lo = -99, hi = 99, over = stop ? .07 : .9, order = stop ? stop.order + stop.front * .2 + (x + y - stop.order) * .01 : x + y;
    for (const {from, deep, ends} of holes) {
      const u = ((d - from + long / 2) % long + long) % long - long / 2;  // how far past the first mouth
      if (u < -half || u > deep + half) continue;
      if (u > half && u < deep - half) return null;
      if (u <= half) hi = -u * 16, order = ends[0], over = .01;
      if (u >= deep - half) lo = Math.max(lo, (deep - u) * 16), order = ends[1], over = .01;
    }
    const back = track(d - COACH / 2), front = track(d + COACH / 2);  // a coach on a slope is level with the next one where they meet
    return {x, y, z: (back + front) / 2, climb: (front - back) / COACH / 16, way: Math.atan2(b[1] - a[1], b[0] - a[0]), lo, hi, order, over};
  };
}

// Returns what gives everything on the tracks and the streets as it is right now.
function moving(s, map, drives) {
  const {rail, hung, type, land} = map, {high, track} = land, {stops, long} = rail, {still, platforms, holes} = map.works, {train, up, called = 'train'} = kit(map.biome, type), own = biome(map.biome).map, coaches = Array.isArray(train) ? train : [train.front, train.middle, train.middle, train.back];
  if (own.glow !== false) for (const {x, y, z} of platforms) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x, y, z, r: 26, ink: own.glow});

  // A coach at `d` along the line, as part of train `n`. One that hangs has a shadow on the ground, and that's where its light falls too.
  const spot = running(rail, track, platforms, holes);
  const coach = (art, d, n) => {
    const p = spot(d, CAR / 32);
    if (!p) return [];
    const {x, y, z, climb, way, lo, hi, order} = p, floor = hung ? high(x, y) - (wet(land, x, y) ? land.sunk : 0) : undefined;
    const one = figure({...unseen ? null : art(way, lo, hi, climb), art, way, floor, beam: art === coaches[0] && hi === 99 ? 1.5 : 0, train: n, rim: `train:${n}`}, x, y, z + (up || 1), order);
    const [c, w] = [Math.cos(way) * .7, Math.sin(way) * .7], falls = hung && !unseen ? (high(x + c, y + w) - high(x - c, y - w)) / 1.4 / 16 : 0;
    return hung && !unseen ? [figure({...monorail.shadow(way, lo, hi, falls), moves: true, fade: .34}, x + .5, y - .15, floor, -1e6), one] : [one];
  };
  // A car goes there and back, keeping right.
  const car = ({line, art, pace, from}) => {
    const all = line.length - 4, d = (from + s.clock * pace) / .2 % (2 * all), on = d < all, u = on ? d : 2 * all - d, k = 2 + Math.floor(u), f = u % 1, last = line.length - 1;
    const p = line[k], q = line[Math.min(last, k + 1)], a = line[k - 2], b = line[Math.min(last, k + 2)], way = Math.atan2(b[1] - a[1], b[0] - a[0]) + (on ? 0 : Math.PI);
    const x = p[0] + (q[0] - p[0]) * f - Math.sin(way) * .26, y = p[1] + (q[1] - p[1]) * f + Math.cos(way) * .26;
    return figure({...unseen ? null : art(way), art, way, beam: .75}, x, y, high(x, y) + 1, x + y);
  };
  for (const lamp of own.lights?.(map.land) ?? []) s.lights.push({kind: 'lamp', where: 'floor', flat: true, ...lamp});
  const others = own.moving?.(s, map.land, () => unseen, map.all) ?? (() => []);  // it's told the weather each time
  const times = timetable(rail), trains = Math.max(1, Math.min(stops.length, Math.round(long / 52)));
  const when = n => (s.clock + times.total * (n + .13) / trains) % times.total, front = n => times.where(when(n)) + (coaches.length - 1) / 2 * COACH;
  s.trains = {many: trains, called, coaches, gap: COACH, up: up / 16, climb: d => (track(d + COACH / 2) - track(d - COACH / 2)) / COACH / 16, front, leg: n => times.leg(when(n)), at: d => along(rail, d)};
  // The plane, and its shadow on the ground.
  const {flight} = map.works, flier = plane(planeOf(map.biome)), ground = (x, y) => (high(x, y) - (wet(land, x, y) ? land.sunk : 0)) / 16;
  s.plane = {at: flight.at, over: flight.over, now: () => flight.where(s.clock), ground};
  const flying = () => {
    if (unseen) return [];
    const {x, y, z, way, climb, lean, order} = flight.at(flight.where(s.clock)), high = z - ground(x, y), by = sized(s.zoom), [u, v] = FALLS.map((off, k) => [x, y][k] + off * high * (1 + by) / 2);  // a larger one hides less of its shadow if that's further off
    return [figure({...flier.shadow(way, by), moves: true, fade: .34}, u, v, ground(u, v) * 16, -1e6), figure({...flier.art(way, climb, lean, by, beat(planeOf(map.biome), s.clock)), way, floor: ground(x, y) * 16, plane: true, bright: true, rim: 'train:plane'}, x, y, z * 16, by > 1 ? 1e6 : order)];
  };
  // Which train is at this spot on the page, or 'plane', measured from the canvas's corner. They're small, so close by will do. The plane is above the trains, so it comes first.
  s.train = (left, top) => {
    const near = (t, up) => Math.hypot(s.left + (t.x - t.y) * 16 - left / s.zoom, s.top + (t.x + t.y) * 8 - t.z - up - top / s.zoom), closest = all => all.reduce((p, q) => !p || near(q, 5) < near(p, 5) ? q : p, null);
    const flown = s.moving.find(t => t.plane), best = closest(s.moving.filter(t => t.train !== undefined));
    if (flown && near(flown, 0) < flier.span * sized(s.zoom) + 3) return 'plane';
    return best && near(best, 5) < Math.max(13, 12 / s.zoom) ? best.train : undefined;
  };
  return () => {
    const all = [...Array(trains).keys()].flatMap(n => coaches.flatMap((art, k) => coach(art, front(n) - k * COACH, n)));
    return [...still, ...all, ...drives.map(car), ...others(weather), ...flying()];
  };
}
