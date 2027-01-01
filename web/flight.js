// The plane's round trip over the map. It passes once through every city, over the low houses and between the towers, in one long flowing line. It never turns,
// leans or climbs hard, as that makes whoever rides along sick. What it can't go around like that it flies over, so it never goes through anything.
// Like the trains it's somewhere for every moment of the map's clock.
import {WHERE} from './atlas.js';
import {biome, looks} from './biomes.js';
import {HALL} from './chart.js';
import {top} from './city.js';
import {far} from './dice.js';
import {STEP as RAIL, even} from './railway.js';

export const STEP = .2;           // tiles from one point of the way to the next
export const WING = .47;          // tiles from the middle of the plane to the tip of a wing
const LOW = 2.6, HIGH = 3.6;      // tiles above the ground: in a city, where only the towers are taller, and over the land
const CLIMB = .16, OVER = .4;     // how steep it gets at most, and how far it stays above what it flies over
const OUT = 2.4;                  // tiles past a city's last building that still count as over it
const WALL = 1.375;               // tiles from the middle of a building to its walls
const BUSY = 2.9, FAST = 4, GAIN = .35;  // tiles/s in a city and over the land, and how fast it gets from one to the other, in tiles/s²
const ROUND = 7, TURN = .3;       // tiles from the middle of its tightest turn, and how many radians it turns in a second at most
const LEAN = .7;                  // radians that it banks for each radian it turns in a second

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };

// ---------- what's in the way ----------

// Everything that stands on the map as {x, y, r, top}: a square that reaches `r` tiles each way from its middle, and how high its top is, in tiles.
// A mountain is `round`, and gets lower towards its foot, and a `dome` does so as half a ball. `order` is where the map draws it, for what it may hide. `wild` is what grows and stands out on the land, see scatter() in paint.js.
// `up` is how much higher than the line trains run.
const grown = name => Math.max(1.9, (WHERE[name]?.[3] ?? 0) / 14);  // tiles that something is high which the biome lets grow
// A data center with all the storeys it can get. One whose looks don't say how far its roof reaches `above` those counts as `least` tiles.
const center = (key, kind, least) => { const above = looks.centers[biome(key, kind).city.center]?.above; return above === undefined ? least : Math.max(least, (31 + 14 * 3 + above) / 16); };
function obstacles({all, dc, land, rail, biome: key}, wild, up) {
  const {high, track} = land, out = [], add = (x, y, r, tall, more) => out.push({x, y, r, top: high(x, y) / 16 + tall, order: x + y, ...more});
  for (const c of all) {
    for (const q of c.used) add(c.x + q.x, c.y + q.y, WALL, q.tall ? (16 + q.tall * 11 + top(q.style)) / 16 : 1.75, {house: true});
    if (c.hut) add(c.x + c.hut[0], c.y + c.hut[1], WALL, center(key, c.kind, 3.6), {house: true});
    for (const [name, x, y] of c.trees) add(x, y, .5, grown(name));
  }
  for (const a of [-HALL, HALL]) for (const b of [-HALL, HALL]) add(dc.x + a, dc.y + b, WALL, center(key, undefined, 4.4), {house: true});
  for (const s of rail.stops) out.push({x: s.x - s.dir[0], y: s.y - s.dir[1], r: 1.9, top: track(s.at) / 16 + 2.2 + up, order: s.x + s.y});
  rail.line.forEach(([x, y], n) => { if (n % 5 === 0) out.push({x, y, r: .8, top: track(n * RAIL) / 16 + 1.75, order: -1e9}); });  // with its wires, or its beam
  for (const b of rail.bores) add(b.x, b.y, b.wide / 22.6 + .9, b.high / 8 * 1.25 + .5, {round: true});
  const told = new Set();  // what of the wild the biome itself says how large it is
  for (const {x, y, r, tall, name, ...more} of biome(key).map.tall?.(land, all, dc) ?? []) add(x, y, r, tall, more), told.add(name);
  for (const [u, v, what] of wild) {
    if (told.has(what)) continue;
    const [x, y] = land.tile(u, v);
    if (what.width) add(x, y, what.wide / (what.kind ? 22.6 : 27) * 1.1 + .6, what.high / (what.kind ? 8.5 : 14 / 1.25) + .5, {round: what.round ?? !what.kind});
    else add(x, y, .5, grown(what));
  }
  // What's under a dome isn't in the way, as it flies over the glass, and going round a tower in there could lead it past the city.
  const roofs = out.filter(o => o.dome).map(d => ({...d, foot: high(d.x, d.y) / 16}));
  if (roofs.length) return out.filter(o => o.dome || !roofs.some(d => { const f = (Math.hypot(o.x - d.x, o.y - d.y) + o.r) / d.r; return f < 1 && o.top < d.foot + (d.top - d.foot) * Math.sqrt(1 - f * f); }));
  return out;
}
// Which of them are within `most` tiles of a spot, asking only those in the squares around it.
function near(all, most) {
  const SQUARE = 6, squares = new Map();
  for (const o of all) {
    const [l, r, t, b] = [o.x - o.r - most, o.x + o.r + most, o.y - o.r - most, o.y + o.r + most].map(v => Math.floor(v / SQUARE));
    for (let i = l; i <= r; i++) for (let j = t; j <= b; j++) { const k = i * 1e4 + j, had = squares.get(k); had ? had.push(o) : squares.set(k, [o]); }
  }
  return (x, y) => squares.get(Math.floor(x / SQUARE) * 1e4 + Math.floor(y / SQUARE)) ?? [];
}
const long = (a, b) => Math.sqrt(a * a + b * b);  // much quicker than Math.hypot, and it's asked for a million times
// How far a spot is from its wall, or from its foot.
const off = ({x, y, r, round, dome}, u, v) => round || dome ? long(u - x, v - y) - r : long(Math.max(0, Math.abs(u - x) - r), Math.max(0, Math.abs(v - y) - r));

// How high it flies where nothing's in the way, and how much higher it has to be there for what stands within `room` tiles of it.
function levels({all, land}, things) {
  const by = near(things, 2), out = (x, y) => { let d = Infinity; for (const c of all) d = Math.min(d, long(x - c.x, y - c.y) - c.ext); return d; }, base = (x, y) => land.high(x, y) / 16 + LOW + (HIGH - LOW) * ease((out(x, y) + 1) / 10);
  const more = (x, y, room, low = base(x, y)) => {
    let z = low;
    for (const o of by(x, y)) {
      const d = off(o, x, y);
      if (d >= room) continue;
      const foot = land.high(x, y) / 16, part = o.dome ? Math.sqrt(Math.max(0, 1 - Math.max(0, 1 + d / o.r) ** 2)) : o.round ? Math.min(1, -d / o.r) : 1;  // how much of its height it has there
      z = Math.max(z, (part < 1 ? foot + (o.top - foot) * part : o.top) + OVER);
    }
    return z - low;
  };
  return {base, more, by};
}

// ---------- the way through the cities ----------

const BY = 1.5;  // tiles from one point to the next, while the way is being looked for
// A curve from `a` to `b` that leaves going `u` and arrives going `v`, without `b`.
function curve(a, u, b, v) {
  const out = [], pull = far(a, b), steps = Math.max(3, Math.round(pull * 1.06 / BY));
  for (let g = 0; g < steps; g++) {
    const f = g / steps, h1 = 2 * f ** 3 - 3 * f * f + 1, h2 = f ** 3 - 2 * f * f + f, h3 = 3 * f * f - 2 * f ** 3, h4 = f ** 3 - f * f;
    out.push([0, 1].map(k => h1 * a[k] + h2 * u[k] * pull + h3 * b[k] + h4 * v[k] * pull));
  }
  return out;
}
// The way it goes at `b`, on the circle through that and the points before and after it.
function through(a, b, c) {
  const p = far(a, b) || 1, q = far(b, c) || 1, v = [0, 1].map(k => (b[k] - a[k]) / p * q + (c[k] - b[k]) / q * p), d = Math.hypot(...v) || 1;
  return v.map(w => w / d);
}
// Where it could pass each of the places it goes to: through their middle, or a bit to one side of it. One or two places alone aren't a round trip yet,
// so there it goes out over the land on both sides of them, and an only city shares its trip with the data center.
function places(cities, dc) {
  const about = ({x, y}, ...reach) => reach.flatMap(r => r ? Array.from({length: 12}, (_, k) => [x + Math.cos(k * Math.PI / 6) * r, y + Math.sin(k * Math.PI / 6) * r]) : [[x, y]]), city = c => about(c, 0, c.ext * .15, c.ext * .3, c.ext * .45, c.ext * .6);
  if (cities.length > 2) return cities.map(city);
  const [a, b] = [cities[0], cities[1] ?? dc], d = far([a.x, a.y], [b.x, b.y]) || 1, side = [(a.y - b.y) / d, (b.x - a.x) / d], land = s => [.36, .44, .52].map(w => [(a.x + b.x) / 2 + side[0] * s * Math.max(12, d * w), (a.y + b.y) / 2 + side[1] * s * Math.max(12, d * w)]);
  return [city(a), land(1), b === dc ? about(b, 4.5, 6) : city(b), land(-1)];
}
// The round trip with the fewest and widest turns, and the least that it has to climb for. Each point also has how far it goes to one side of the way that it
// would, as that's often enough to get between two towers.
function* route(cities, dc, {base, more}) {
  const all = places(cities, dc), N = all.length, now = all.map(p => ({p: p[0], aside: 0})), at = k => now[(k + N) % N];
  const on = k => { const [x, y] = through(at(k - 1).p, at(k).p, at(k + 1).p), c = Math.cos(at(k).aside), s = Math.sin(at(k).aside); return [x * c - y * s, x * s + y * c]; };
  const cost = k => {  // from the point at `k` to the next
    const c = at(k + 1).p, u = on(k + 1), way = [...curve(at(k).p, on(k), c, u), c, [c[0] + u[0] * BY, c[1] + u[1] * BY]];
    let sum = 0;
    for (let i = 1; i < way.length - 1; i++) {
      const [p, q, r] = [way[i - 1], way[i], way[i + 1]], bend = Math.abs(wrap(Math.atan2(r[1] - q[1], r[0] - q[0]) - Math.atan2(q[1] - p[1], q[0] - p[0]))) / BY;
      sum += (bend ** 2 * 2 + Math.max(0, bend - .8 / ROUND) ** 2 * 60 + more(...q, WING + .2) * .3) * BY;
    }
    return sum;
  };
  const pick = (k, list) => { let best = Infinity, one; for (const to of list) { now[k] = to; const c = cost(k - 2) + cost(k - 1) + cost(k) + cost(k + 1); if (c < best) best = c, one = to; } now[k] = one; };
  for (let n = 0; n < 4; n++) for (let k = 0; k < N; k++) {
    const {aside} = now[k];
    pick(k, all[k].map(p => ({p, aside}))), yield;
    pick(k, [-.6, -.45, -.3, -.15, 0, .15, .3, .45, .6].map(aside => ({p: now[k].p, aside}))), yield;
  }
  return now.flatMap(({p}, k) => curve(p, on(k), at(k + 1).p, on(k + 1)));
}
// Eases it past what's taller than it flies, and rounds off every turn that's too tight. That comes first: what it then still meets, it flies over.
function* bend(points, {base, by}) {
  const L = points.length, ROOM = WING + .4, N = 260;
  let now = points;
  for (let n = 0; n < 600; n++) {
    const tight = new Uint8Array(L), at = k => now[(k + L) % L];
    let any = false;
    for (let k = 0; k < L; k++) {
      const [a, b, c] = [at(k - 1), at(k), at(k + 1)], turn = Math.abs(wrap(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])));
      if (turn > far(a, c) / 2 / ROUND) { any = true; for (let i = -5; i <= 5; i++) tight[(k + i + L) % L] = 1; }
    }
    if (!any && n > N) break;
    const push = Math.max(0, 1 - n / (2 * N)) * .5;
    now = now.map((p, k) => {
      if (n > N && !tight[k]) return p;
      const [a, b, c, d] = [at(k - 2), at(k - 1), at(k + 1), at(k + 2)], flat = tight[k] ? .15 : 0;
      let [x, y] = [0, 1].map(i => p[i] + (((4 * (b[i] + c[i]) - a[i] - d[i]) / 6) * (1 - flat) + (b[i] + c[i]) / 2 * flat - p[i]) * .6);
      if (push) for (const o of by(x, y)) {
        if (o.r < 1 || o.dome || o.top + OVER < base(x, y) + .3) continue;  // there's a city under a dome, so it goes over that
        const u = x - o.x, v = y - o.y, p = Math.max(0, Math.abs(u) - o.r) * Math.sign(u), q = Math.max(0, Math.abs(v) - o.r) * Math.sign(v), out = Math.hypot(p, q), d = Math.hypot(u, v) || 1;
        if (o.round || !out) { const lack = o.r + ROOM - d; if (lack > 0) x += u / d * Math.min(.6, lack) * push, y += v / d * Math.min(.6, lack) * push; }
        else if (out < ROOM) x += p / out * (ROOM - out) * push, y += q / out * (ROOM - out) * push;
      }
      return [x, y];
    });
    if (n % Math.max(1, Math.round(1500 / L)) === 0) yield;
  }
  return now;
}

// ---------- how high, how fast, and how it leans ----------

// For a closed row of numbers: the mean, or the most, of those up to `r` places away from each.
const mean = (v, r) => { const N = v.length, out = new Float64Array(N); let sum = 0; for (let k = -r; k <= r; k++) sum += v[(k + N) % N]; for (let k = 0; k < N; k++) out[k] = sum / (2 * r + 1), sum += v[(k + r + 1) % N] - v[(k - r + N) % N]; return out; };
const most = (v, r) => v.map((_, k) => { let m = -Infinity; for (let i = -r; i <= r; i++) m = Math.max(m, v[(k + i + v.length) % v.length]); return m; });
// No two next to each other further apart than `by`, by making the lower one higher.
function gentle(v, by) {
  const N = v.length;
  for (let k = 0; k < 2 * N; k++) v[(k + 1) % N] = Math.max(v[(k + 1) % N], v[k % N] - by);
  for (let k = 2 * N; k > 0; k--) v[(k - 1) % N] = Math.max(v[(k - 1) % N], v[k % N] - by);
  return v;
}
// A number for each spot of the way, in slices.
function* each(line, f) {
  const out = new Float64Array(line.length);
  for (let k = 0; k < line.length; k++) { out[k] = f(line[k], k); if (k % 1500 === 1499) yield; }
  return out;
}
// The least height for each spot of the way, and from that one that's smooth and nowhere less.
function* heights(line, {base, more}) {
  const least = yield* each(line, ([x, y]) => { const low = base(x, y); return low + more(x, y, WING + .1, low); }), R = Math.round(3 / STEP);
  return mean(mean(most(gentle(least, CLIMB * STEP), 2 * R), R), R);
}
// Seconds from the start to each spot. It slows down for turns, and in the cities.
function* pace(turn, z, line, {all}) {
  const N = turn.length, v = yield* each(line, ([x, y], n) => Math.min(BUSY + (FAST - BUSY) * ease(Math.min(...all.map(c => Math.hypot(x - c.x, y - c.y) - c.ext)) / 8), TURN / Math.max(1e-6, Math.abs(turn[n]))));
  for (let k = 0; k < 2 * N; k++) v[(k + 1) % N] = Math.min(v[(k + 1) % N], Math.sqrt(v[k % N] ** 2 + 2 * GAIN * STEP));
  for (let k = 2 * N; k > 0; k--) v[(k - 1) % N] = Math.min(v[(k - 1) % N], Math.sqrt(v[k % N] ** 2 + 2 * GAIN * STEP));
  const speed = mean(v, 8), at = new Float64Array(N + 1);
  for (let k = 0; k < N; k++) at[k + 1] = at[k] + Math.hypot(STEP, z[(k + 1) % N] - z[k]) * 2 / (speed[k] + speed[(k + 1) % N]);
  return {speed, at};
}
// For the map: where in its order to draw the plane, so that whatever's taller and in front of it hides it, and nothing else does.
function* layers(line, z, things) {
  const by = near(things.filter(o => o.r > 1), 9);
  return yield* each(line, ([x, y], k) => Math.min(1e6, ...by(x, y).filter(o => { const ahead = o.x + o.y - x - y; return ahead > 0 && ahead < 2 * (o.top - z[k]) + 1 && Math.abs(o.x - o.y - x + y) < 2 * o.r + 1; }).map(o => o.order - .02)));
}

// All of it, worked out in slices, for a map whose land is known. `where(clock)` is how far along it the plane is by then, and `at(d)` what it's like there:
// x, y and z in tiles, the way it goes, how steep, how far it leans to the right, how fast it is, and `order`. `over(d)` is the city it's in, or the next one.
export function* plan(map, wild, up = 0) {
  const things = obstacles(map, wild, up), cities = map.rail.stops.map(s => map.all.find(c => c.key === s.key)), sky = levels(map, things);
  yield;
  let line = even(yield* bend(yield* route(cities, map.dc, sky), sky), STEP, true);
  for (let n = 0; n < 3; n++) { const [x, y] = [0, 1].map(k => mean(line.map(p => p[k]), 5)); line = even(Array.from(x, (v, k) => [v, y[k]]), STEP, true); }
  yield;
  const N = line.length, z = yield* heights(line, sky), way = new Float64Array(N);
  yield;
  // It goes on past half a turn, so that there's always a way in between two of them.
  for (let k = 0; k < N; k++) { const a = line[(k + N - 1) % N], b = line[(k + 1) % N], w = Math.atan2(b[1] - a[1], b[0] - a[0]); way[k] = k ? way[k - 1] + wrap(w - way[k - 1]) : w; }
  const turn = mean(way.map((w, k) => wrap(way[(k + 1) % N] - way[(k + N - 1) % N]) / 2 / STEP), 3), {speed, at: times} = yield* pace(turn, z, line, map), total = times[N];
  const lean = mean(mean(turn.map((t, k) => t * speed[k] * LEAN), 8), 8), climb = mean(z.map((v, k) => (z[(k + 1) % N] - z[(k + N - 1) % N]) / 2 / STEP), 3), order = yield* layers(line, z, things);
  yield;
  const towns = Array.from(line, ([x, y]) => map.all.find(c => Math.hypot(x - c.x, y - c.y) < c.ext + OUT)?.key ?? null), next = towns.slice();
  for (let k = 2 * N - 1; k >= 0; k--) next[k % N] = towns[k % N] ?? next[(k + 1) % N];
  const place = d => { const u = (d / STEP % N + N) % N, n = Math.floor(u) % N; return [n, (n + 1) % N, u - Math.floor(u)]; };
  return {
    line, z, long: N * STEP, total,
    where(clock) {
      const t = (clock % total + total) % total;
      let lo = 0, hi = N;
      while (hi - lo > 1) { const mid = lo + hi >> 1; times[mid] <= t ? lo = mid : hi = mid; }
      return (lo + (t - times[lo]) / (times[hi] - times[lo])) * STEP;
    },
    at(d) {
      const [a, b, f] = place(d), mix = v => v[a] + (v[b] - v[a]) * f;
      return {x: line[a][0] + (line[b][0] - line[a][0]) * f, y: line[a][1] + (line[b][1] - line[a][1]) * f, z: mix(z), way: way[a] + wrap(way[b] - way[a]) * f, climb: mix(climb), lean: mix(lean), speed: mix(speed), order: order[a]};
    },
    over: d => { const [a] = place(d); return {key: next[a], there: towns[a] !== null}; },
  };
}
