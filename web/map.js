// The map: one city per repo, as big as it has chats, and a railway that runs through all of them. Which chats they are is inside.
import {storeys, top} from './city.js';
import {hall, small, turn} from './datacenter.js';
import {bare, rng, survey} from './ground.js';
import {save, saved} from './mapcache.js';
import {mountain} from './mountain.js';
import {paint, sketch} from './paint.js';
import {STEP, band, even, plan, timetable} from './railway.js';
import {Scene, sheet} from './scene.js';
import {cover, dust} from './snow.js';
import {dice} from './traffic.js';
import {far, settle, toTile} from './towns.js';
import {CAR, autos, mouth, station, train} from './voxel.js';

const PAD = [420, 300];  // pixels of land around it all
const COACH = 1.66;  // tiles from one coach to the next
const LOOK = {needs: 'red', failed: 'red', idle: 'calm', quiet: 'off', dormant: 'off'};
const LIFT = 1, HALL = 1.38;  // pixels that houses stand above the land, and how far each of the data center's halls is from its middle

// ---------- the land ----------

// How far a street gets from its middle before it meets the railway. A ring road only has a gap there.
function untilTrack(line, free, ring) {
  if (ring) return line.filter(free);
  let a = line.length >> 1, b = a;
  while (a > 0 && free(line[a - 1])) a--;
  while (b < line.length - 1 && free(line[b + 1])) b++;
  return line.slice(a, b + 1);
}
// Trees wherever there's a gap between a city's houses, as [name, x, y].
function trees(c, rail, dc) {
  const r = rng(`${c.key} trees`), out = [], road = c.streets.flat().filter((_, n) => n % 3 === 0);
  const taken = (x, y) => c.plots.some(q => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < 1.95) || road.some(p => far(p, [x, y]) < 1);
  const railed = p => rail.line.some((q, n) => n % 3 === 0 && far(q, p) < 1.9) || rail.stops.some(t => far([t.x, t.y], p) < 3.2) || rail.bores.some(b => far([b.x, b.y], p) < b.r) || far([dc.x, dc.y], p) < 6;
  for (let n = 0; n < 160 && out.length < 4 + c.used.length; n++) {
    const a = r() * 6.29, d = Math.sqrt(r()) * (c.ext + 2.2), x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (!taken(x, y) && !railed([c.x + x, c.y + y])) out.push([r() < .75 ? 'tree' : 'bush', c.x + x, c.y + y]);
  }
  return out;
}
// Where these cities are and how large the map is, which is known at once.
function place(cities) {
  const {all, dc, edges} = settle(cities), [l, t, r, b] = edges, size = [Math.ceil(r - l), Math.ceil(b - t)];
  return {all, dc, edges, origin: [Math.round(-l), Math.round(-t)], size, area: [-PAD[0], -PAD[1], size[0] + PAD[0], size[1] + PAD[1]]};
}
const levels = ({all, dc}) => [...all.map(c => [c.x, c.y, c.ext + 3, c.level]), [dc.x, dc.y, 6, dc.level]];
// Everything else about it: the railway, the streets and the land. It pauses between its parts, so the page can go on.
function* lay(map) {
  const {all, dc, edges: [l, t, r, b], origin, area} = map, rail = yield* plan(all, dc), {line, stops, bores} = rail;
  yield;
  const course = [...Array(91)].map((_, k) => toTile(l - PAD[0] + (r - l + 2 * PAD[0]) * k / 90, t + (b - t) * (.86 - k / 90 * .62) + Math.sin(k / 90 * 11 + 1) * 60));
  const banks = [...all.map(c => [c.x, c.y, c.ext + 5.5]), [dc.x, dc.y, 8], ...stops.map(s => [s.x, s.y, 7]), ...bores.map(b => [b.x, b.y, b.r + 3])];
  const river = even(band(course, banks, 120), .3, false).map(([x, y], k) => [x, y, 1 + Math.sin(k * .07) * .3]);
  const close = (p, x, y, r) => (p[0] - x) ** 2 + (p[1] - y) ** 2 < r * r, track = line.filter((_, n) => n % 6 === 0);
  const free = p => !track.some(q => close(p, q[0], q[1], 1.5)) && !bores.some(b => close(p, b.x, b.y, b.r + .6));
  const streets = all.flatMap(c => c.streets.slice(0, c.used.length < 12 ? 2 : 3).map((line, n) => {
    const ring = n === 2, near = line.filter(p => Math.hypot(...p) < c.ext + (ring ? 1.6 : 3.4)).map(([x, y]) => [c.x + x, c.y + y]);
    return {key: c.key, mid: [c.x, c.y], until: c.ext + 1.9, points: untilTrack(near, free, ring)};
  }));
  const yard = (key, x, y, r) => Object.assign([x, y, r], {key});
  const yards = [...all.flatMap(c => c.plots.map(q => yard(c.key, c.x + q.x, c.y + q.y, 2.75))), yard(null, dc.x, dc.y, 4.7), ...stops.map(s => yard(s.key, s.x - s.dir[0], s.y - s.dir[1], 1.7))];
  yield;
  const land = yield* survey(area, origin, {yards, streets, rail, river, levels: levels(map)});
  land.lots = lots(map);
  yield;
  for (const c of all) {
    yield;
    c.trees = trees(c, rail, dc);
    c.drives = c.streets.slice(0, c.used.length < 12 ? 2 : 3).map(line => even(line.filter(p => Math.hypot(...p) < c.ext + 1.4), .2, false).map(([x, y]) => [c.x + x, c.y + y])).filter(line => line.length > 30);
  }
  return {rail, land, hills: bores.map((b, n) => mountain(rng(`tunnel ${n}`), b.wide, b.high, 1))};
}
// Where every building stands, to pave and shade the ground around it: {key, x, y, name, up}, with x, y the tile its sprite stands on.
function lots({all, dc}) {
  const hall = (key, x, y) => ({key, x: x - 1.5, y: y - 1.5, name: 'dc', up: 42});
  return [...all.flatMap(c => [
    ...c.used.map(q => ({key: c.key, x: c.x + q.x - 1.5, y: c.y + q.y - 1.5, name: q.tall ? `${q.style}-base` : q.name, up: q.tall ? 14 + q.tall * 11 : 18})), hall(c.key, c.x + c.hut[0], c.y + c.hut[1]),
  ]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => hall(null, dc.x + a * HALL, dc.y + b * HALL))];
}
// The same land with the streets of the cities in `awake` brighter.
const wake = (land, awake) => ({...land, awake, yards: land.yards.map(y => Object.assign([y[0], y[1], y[2], y.key === null || awake.has(y.key)], {key: y.key})), streets: land.streets.map(s => ({...s, awake: awake.has(s.key)}))});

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
// Everything that has to be done for a map, in slices.
function* make(map, awake) {
  if (!map.all) Object.assign(map, place(map.cities));
  if (!map.land) Object.assign(map, yield* lay(map));
  map.land = wake(map.land, awake);
  yield LAID;
  map.works ??= works(map);
  yield;
  return Object.assign(yield* cover(painted(map), map.land), {reach: map.area});
}
// The land of a map as a picture: the one that was kept, or a new one.
function* painted(map) {
  const key = version && JSON.stringify([version, map.id, map.look, map.all.map(c => [c.x, c.y])]);
  let picture = key && (yield saved(key));  // a promise, which `work` waits for
  if (!picture) {
    picture = yield* paint(sheet, map.land);
    if (key) save(key, picture);
  }
  return picture;
}
// Does it while the page goes on, and then has the map shown.
function work(map, job) {
  const go = got => {
    if (next !== map && kept !== map) return;  // another one is wanted by now
    if (unseen && kept.picture) return void (held = () => go(got));
    const until = performance.now() + (kept.picture ? 8 : 16);  // with only a coarse map to look at, there's less to hold up
    let step = job.next(got);
    while (!step.done && !step.value && performance.now() < until) step = job.next();
    if (step.value === LAID && kept === map && !map.picture) map.rough = dust(sketch(map.land), map.land), show();  // now it has water and trees
    if (!step.done) return void (step.value?.then ? step.value.then(go) : setTimeout(go));
    map.picture = step.value, map.rough = null;
    kept = map, next = null;
    show();
  };
  // With a map already there, more changes may follow, and only the last is painted.
  const start = () => setTimeout(go, kept.picture ? 1200 : 0);
  sheet.complete ? start() : sheet.addEventListener('load', start, {once: true});
}
// The map to show for these cities. When they change, the last finished one stays until the new one is.
function current(cities) {
  if (unseen && kept?.picture) return kept;
  const id = JSON.stringify(cities.map(c => [c.key, c.k])), awake = new Set(cities.filter(c => c.states.some(q => q !== 'dormant')).map(c => c.key)), look = [...awake].join('\n');
  const same = map => map?.id === id && map.look === look;
  if (same(kept)) next = null;
  else if (!same(next)) {
    next = {...[next, kept].find(map => map?.id === id) ?? {}, id, look, cities, picture: null};
    const job = make(next, awake);
    if (!kept?.picture) {  // nothing to look at yet, so the cities stand on plain grass for now, and the rest comes as it's ready
      kept = next;
      if (!kept.all) Object.assign(kept, place(cities));
      for (const c of kept.all) c.trees ??= [], c.drives ??= [];
      const land = kept.land ?? (kept.bare = {...kept.bare ?? bare(kept.area, kept.origin, levels(kept)), awake});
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
  const drives = [], fans = [];
  for (const c of all) {
    const now = cities.find(q => q.key === c.key) ?? map.cities.find(q => q.key === c.key);
    const {hut, sign} = town(s, c, now, land, drives);
    fans.push(hut.spin);
    s.towns[c.key] = {sign, hut: hut.foot};
  }

  // The data center is four halls, two by two. The one in front has the readings on it, and the others follow it.
  const ground = high(dc.x, dc.y), halls = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => { hall(s, dc.x - 1.5 + a * HALL, dc.y - 1.5 + b * HALL); return s.center; }), lead = halls[3];
  for (const h of halls) for (const t of [h.hall, h.cpu, h.gpu, h.ram, h.disk, h.roof, ...h.up]) t.z += ground;
  lead.sign = [dc.x - HALL, dc.y - HALL, halls[0].sign[2] + ground];
  const follow = () => {
    lead.roof.name = `dc-roof-${turn(s)}`;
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
function town(s, c, {key, states, run}, {high}, drives) {
  const group = `town:${key}`, r = rng(`${key} cars`), ground = high(c.x, c.y), awake = states.filter(q => q !== 'dormant').length;
  const stand = (name, x, y, z, more) => Object.assign(s.put(name, x, y, {solid: false, z}), {group, ...more});
  let peak = Infinity;  // the highest spot of all its houses, down from tile 0, 0
  c.used.forEach((q, m) => {
    const x = c.x + q.x - 1.5, y = c.y + q.y - 1.5, order = x + y + 3;
    let z = ground + LIFT;
    if (!q.tall) return stand(q.name, x, y, z, {order});
    for (const [name, up, k, dark] of storeys(q.style, Array(q.tall).fill(LOOK[states[m % states.length]] ?? 'on'), m)) {
      stand(name, x, y, z, {order: order + k * .001, dark});
      z += up;
    }
    peak = Math.min(peak, (x + y + 1) * 8 - z - top(q.style));
  });
  const hut = small(s, c.x + c.hut[0] - 1.5, c.y + c.hut[1] - 1.5, ground + LIFT, group, run), [hx, hy, hz] = hut.sign;
  peak = Math.min(peak, (hx + hy) * 8 - hz);

  for (const [name, x, y] of c.trees) stand(name, x - .5, y - .5, high(x, y));
  if (awake) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x: c.x, y: c.y, z: ground, r: 8 + c.ext * 10});
  for (let n = 0; n < Math.min(9, awake && 1 + awake); n++) drives.push({line: c.drives[n % c.drives.length], art: autos[Math.floor(r() * autos.length)], pace: .8 + r() * .5, from: r() * 60});
  return {hut, sign: [c.x, c.y, (c.x + c.y) * 8 - peak + 8]};
}

// ---------- the railway and the cars ----------

const figure = (what, x, y, z, order) => ({...what, x, y, z, order});
// The spot so many tiles along the line.
const along = ({line, long}, d) => {
  const N = line.length, u = (d % long + long) % long / STEP, n = Math.floor(u), f = u - n, a = line[n % N], b = line[(n + 1) % N];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
};
// What stands by the tracks: `platforms` and `holes` say where trains stop and where they're inside a mountain, and `still` is how it all looks.
function works({rail, land: {high, track}, hills}) {
  const still = [], platforms = rail.stops.map(t => {
    const {dir, along: [u, v]} = t, side = Math.sign(u * dir[1] - v * dir[0]), x = t.x - dir[0] * .98, y = t.y - dir[1] * .98, z = track(t.at), order = x + y, front = Math.sign(dir[0] + dir[1]);
    still.push(figure({...station(Math.atan2(v, u), side), town: `town:${t.key}`}, x, y, z, order));
    for (let n = 0; n < 3; n++) {  // people who wait
      const d = -1.1 + n * .95 + dice(`${t.key} waits ${n}`) * .5, who = Math.floor(dice(`${t.key} who ${n}`) * 4);
      still.push({name: `walker-${who}-0`, x: x + u * d + dir[0] * .22 - .5, y: y + v * d + dir[1] * .22 - .5, z: z + 3, order: order + .05 * front, moves: true, fade: 1, waits: t.key});
    }
    return {at: [t.x, t.y], x, y, z, order, front};
  });
  const holes = rail.bores.map((b, n) => {
    const img = hills[n], order = b.x + b.y, from = b.from * STEP, to = b.to * STEP;
    still.push(figure({img, ax: img.width / 2, ay: img.height - 16}, b.x, b.y, high(b.x, b.y), order));
    const ends = [[from, -1], [to, 1]].map(([d, way]) => {
      const [x, y] = along(rail, d), p = along(rail, d - .4), q = along(rail, d + .4), out = Math.atan2((q[1] - p[1]) * way, (q[0] - p[0]) * way);
      const front = Math.cos(out) + Math.sin(out), o = front > -.35 ? Math.max(order + .01, x + y) : x + y;
      still.push(figure(mouth(out), x - Math.cos(out) * .55, y - Math.sin(out) * .55, track(d) - 1, o));
      return o + Math.sign(front) * .02;
    });
    return {from, deep: to - from, ends};
  });
  for (const f of still) f.stays = true;  // so snow can lie on it
  return {still, platforms, holes};
}

// Returns what gives everything on the tracks and the streets as it is right now.
function moving(s, map, drives) {
  const {rail, land: {high, track}} = map, {stops, long} = rail, {still, platforms, holes} = map.works, at = d => along(rail, d);
  for (const {x, y, z} of platforms) s.lights.push({kind: 'lamp', where: 'floor', flat: true, x, y, z, r: 26});

  // A coach at `d` along the line: what shows of it, as it may be on its way into a tunnel.
  const HALF = CAR / 32;
  const coach = (art, d) => {
    const [x, y] = at(d), a = at(d - .5), b = at(d + .5), stop = platforms.find(t => far(t.at, [x, y]) < 3.6);
    let lo = -99, hi = 99, order = stop ? stop.order + stop.front * .2 + (x + y - stop.order) * .01 : x + y;
    for (const {from, deep, ends} of holes) {
      const u = ((d - from + long / 2) % long + long) % long - long / 2;  // how far past the first mouth
      if (u < -HALF || u > deep + HALF) continue;
      if (u > HALF && u < deep - HALF) return [];
      if (u <= HALF) hi = -u * 16, order = ends[0];
      if (u >= deep - HALF) lo = Math.max(lo, (deep - u) * 16), order = ends[1];
    }
    const way = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return [figure({...unseen ? null : art(way, lo, hi), art, way, beam: art === train.front && hi === 99 ? 1.5 : 0}, x, y, track(d) + 1, order)];
  };
  // A car goes there and back, keeping right.
  const car = ({line, art, pace, from}) => {
    const all = line.length - 4, d = (from + s.clock * pace) / .2 % (2 * all), on = d < all, u = on ? d : 2 * all - d, k = 2 + Math.floor(u), f = u % 1, last = line.length - 1;
    const p = line[k], q = line[Math.min(last, k + 1)], a = line[k - 2], b = line[Math.min(last, k + 2)], way = Math.atan2(b[1] - a[1], b[0] - a[0]) + (on ? 0 : Math.PI);
    const x = p[0] + (q[0] - p[0]) * f - Math.sin(way) * .26, y = p[1] + (q[1] - p[1]) * f + Math.cos(way) * .26;
    return figure({...unseen ? null : art(way), art, way, beam: .75}, x, y, high(x, y) + 1, x + y);
  };
  const times = timetable(rail), trains = Math.max(1, Math.min(stops.length, Math.round(long / 52))), coaches = [train.front, train.middle, train.middle, train.back];
  const when = n => (s.clock + times.total * (n + .13) / trains) % times.total, front = n => times.where(when(n)) + 1.5 * COACH;
  s.trains = {many: trains, coaches, gap: COACH, front, leg: n => times.leg(when(n)), at};
  // Which train is at this spot on the page, measured from the canvas's corner. They're small, so close by will do.
  s.train = (left, top) => {
    const near = t => Math.hypot(s.left + (t.x - t.y) * 16 - left / s.zoom, s.top + (t.x + t.y) * 8 - t.z - 5 - top / s.zoom);
    const best = s.moving.filter(t => t.train !== undefined).reduce((p, q) => !p || near(q) < near(p) ? q : p, null);
    return best && near(best) < Math.max(13, 12 / s.zoom) ? best.train : undefined;
  };
  return () => {
    const running = [...Array(trains).keys()].flatMap(n => coaches.flatMap((art, k) => coach(art, front(n) - k * COACH).map(t => Object.assign(t, {train: n, rim: `train:${n}`}))));
    return [...still, ...running, ...drives.map(car)];
  };
}
