// The city you zoom into. You're under its dome: white towers in a garden with streams, winding paths and footbridges, a metro on a white arcade that leaves
// through gates in the wall, and the glass over all of it. garden.js lays the garden out.
import * as metro from '../../metro.js';
import {lit} from '../../streets.js';
import {rng} from '../../ground.js';
import meadow from '../meadow/city.js';
import {best, flower, green, seeds, spots} from './bloom.js';
import {BOATS, DRONES, airship, bikes, bird} from './craft.js';
import {glass, wall} from './domes.js';
import {LIFT, growth, lay, picture} from './garden.js';
import {some} from '../../some.js';

const TURN = 2 * Math.PI, DUSK = .04, SOFT = .13, PLATFORM = 17, ORDER = {before: 9500, behind: 9650, wall: 9700, glass: 9800, birds: 9900};  // the metro has 9000 to 9400
// How far the middle of a sprite's foot is from where it's put.
const HALF = [['sol-fountain', 1.5], ['sol-fall', 1.4], ['sol-stall', .95], ['sol-bikes', .8], ['sol-hives', .8], ['sol-ruin', 1.3], ['sol-wreck', 1.2], ['sol-rotunda', 1.25], ['sol-villa', 1.25], ['sol-row', 1.25], ['sol-glass', 1.25]], half = name => HALF.find(([n]) => name.startsWith(n))?.[1] ?? .5;

// Gardens over the way, one above the other on arches, join two towers of chats that belong together.
function skybridge(s, {plot, stand, base, floor}, {group, a, b, floors}) {
  const [i, j] = a[0] + a[1] < b[0] + b[1] ? a : b, [x, y] = plot(i, j), way = a[0] === b[0] ? 'y' : 'x';
  const over = (name, z, k) => Object.assign(stand(`sol-sky-${way}-${name}`, x, y, z), {group, order: x + y + 8.4 + k * .001});
  over('under', 1, 0);
  floors.forEach((f, k) => { over(lit(f, i + j + k + 1), base + 1 + k * floor, k + 1).dark = `sol-sky-${way}-off`; });
  over('roof', base + 1 + floors.length * floor, 50);
}

// ---------- who's about ----------

const PACE = .75;
// People who walk the paths, and bikes that go round by the promenade. Each keeps to a path until it ends, goes in somewhere, and comes out by another.
function crowd(garden) {
  const r = rng(`people ${garden.at}`), ways = garden.paths.filter(p => p.line.length > 20), ring = ways.find(p => p.ring), others = ways.filter(p => !p.ring), long = p => p.long ??= p.line.reduce((sum, q, n) => n ? sum + Math.hypot(q[0] - p.line[n - 1][0], q[1] - p.line[n - 1][1]) : 0, 0);
  const total = others.reduce((sum, p) => sum + long(p), 0), people = Array.from({length: Math.min(34, Math.round(total / 5))}, (_, k) => ({who: k % 6, way: others[Math.floor(r() * others.length)], d: r() * 9, dir: r() < .5 ? 1 : -1, pace: PACE * (.8 + r() * .4), side: .12 + r() * .16}));
  if (ring) for (let k = 0; k < 9; k++) people.push({who: k * 5 % 6, way: ring, d: r() * long(ring), dir: k % 2 ? 1 : -1, pace: PACE * (.8 + r() * .4), side: .2});
  const riders = ring ? [0, 1, 2].map(k => ({art: bikes[k], d: (k + r() * .4) / 3 * long(ring), dir: k % 2 ? 1 : -1})) : [];
  const spot = (p, d, dir, side) => {
    const all = p.line, f = Math.max(0, Math.min(.9999, d / long(p))) * (all.length - 1), n = Math.floor(f), t = f - n, [x, y, z] = all[n], [u, v, w] = all[n + 1], far = Math.hypot(u - x, v - y) || 1, e = (u - x) / far * dir, g = (v - y) / far * dir;
    return {x: x + (u - x) * t - g * side, y: y + (v - y) * t + e * side, z: z + (w - z) * t, way: Math.atan2(g, e)};
  };
  return {
    step(dt) {
      for (const p of people) {
        p.d += p.dir * p.pace * dt;
        if (p.way.ring) p.d = (p.d + long(ring)) % long(ring);
        else if (p.d < 0 || p.d > long(p.way)) p.way = others[Math.floor(r() * others.length)], p.dir = r() < .5 ? 1 : -1, p.d = p.dir > 0 ? 0 : long(p.way);
      }
      for (const b of riders) b.d = (b.d + b.dir * 2.1 * dt + long(ring)) % long(ring);
    },
    show(clock, order) {
      const out = [];
      for (const p of people) {
        const {x, y, z} = spot(p.way, p.d, p.dir, p.side), fade = p.way.ring ? 1 : Math.max(0, Math.min(1, Math.min(p.d, long(p.way) - p.d) * 2.5));
        if (fade > .02) out.push({name: `sol-walker-${p.who}-${Math.floor(clock * 5 + p.who) % 2}`, x: x - .5, y: y - .5, z, order: order(x, y), moves: true, fade});
      }
      for (const b of riders) { const {x, y, z, way} = spot(ring, b.d, b.dir, .22); out.push({...b.art(way), x, y, z, order: order(x, y), moves: true, fade: 1}); }
      return out;
    },
  };
}

// ---------- all of it ----------

let kept = null, clock = 0;  // what's kept when the city is drawn again, so nothing jumps
function ground(s, plan) {
  const garden = lay(plan), {dome, track, lakes, bridges, water, plots} = garden, {x: cx, y: cy, R} = dome, {n} = plan;
  // Shows as much of the dome round the towers as leaves those large enough.
  const mid = [s.left + (cx - cy) * 16, s.top + (cx + cy) * 8], need = v => Math.max(0, v), sides = [need(R * 22.63 + 12 - mid[0]), need(Math.hypot(R * 11.32, dome.high) + dome.wall + 14 - mid[1]), need(mid[0] + R * 22.63 + 12 - s.w), need(mid[1] + R * 11.32 + 22 - s.h)];
  const share = [0, 1].map(k => Math.min(1, [s.w, s.h][k] * .5 / (sides[k] + sides[k + 2] || 1)));
  plan.widen(...sides.map((v, k) => Math.round(v * share[k % 2])));
  s.backdrop = picture(garden, plan, s.bounds, s.left, s.top);
  s.lid = dome.high + dome.wall + 14;  // the plane passes above the glass
  s.domes = [dome];  // for the weather, see air.js

  const order = (x, y) => y > track + .6 ? ORDER.before + (x + y) * .01 : x + y, {within, beyond, path} = garden.grown ??= growth(garden, plan), turning = [];
  const back = (a, b) => a.x + a.y - b.x - b.y, put = ({name, x, y, turns}) => {
    const h = half(name), t = plan.stand(turns ? `${name}-0` : name, x - h, y - h, 0);
    t.order = order(x, y), t.dim = DUSK;
    if (turns) turning.push([t, name, turns]);
  };
  const flat = [], lie = o => flat.push({name: o.name, x: o.x - half(o.name), y: o.y - half(o.name), z: 0});  // painted into the ground, which is dimmed with all that's on it, so that the towers stand out
  for (const o of [...beyond.sort(back), ...within.filter(o => o.flat)]) lie(o);
  // Whatever nobody can pass behind is painted into the ground, once.
  for (const o of within.filter(o => !o.flat).sort(back)) if (o.turns || o.y > track + .6 || o.high > 7 && path(o.x - o.high / 26, o.y - o.high / 26) < 1.4 || path(o.x, o.y) < .8 && o.high > 7) put(o); else lie(o);
  s.land = () => flat, s.gloom = DUSK;  // how much darker the garden is than the towers. Its colours are quiet as they are
  for (const q of plots) if (q.kind === 'market' || q.kind === 'square') for (const [k, [u, v]] of [[.2, -.3], [-.5, .7], [2.1, 1.9], [-2.2, 2]].entries()) {
    const [x, y] = q.kind === 'market' ? [q.x + u, q.y + v] : [q.x + (k % 2 ? 1.9 : -1.6), q.y + (k < 2 ? 1.7 : -1.5)];
    if (water(x, y) < -.1) Object.assign(plan.stand(`sol-walker-${(k * 5 + q.i * 3 + q.j + 60) % 6}-0`, x - .5, y - .5, 0), {order: order(x, y), dim: DUSK});
  }

  // The metro, and the wall of the dome in stretches: what stands before the metro and what's behind it.
  const part = name => name === 'pier' ? null : name === 'track' || name === 'station' ? `sol-metro-${name}` : `sol-${plan.hung ? 'mag' : 'metro'}-${name}`;
  const before = s.things.length;
  metro.build(s, n, part, false);
  for (const t of s.things.slice(before)) t.dim = DUSK;
  const figure = (art, x, y, z, order) => s.things.push({...art, x, y, z, order});
  const [west, east] = dome.gates, cuts = [...Array(17).keys()].map(k => -Math.PI / 4 + k / 16 * Math.PI), at = east.a;
  if (at > cuts[0] && at < cuts.at(-1)) cuts.push(at), cuts.sort((a, b) => a - b);
  garden.walls ??= [...cuts.slice(1).map((to, k) => wall(dome, cuts[k], to, () => 0)), ...west.a < 0 || west.a > Math.PI * .75 ? [wall(dome, west.a - 6 / R, west.a, () => 0, true)] : []];
  if (!garden.dusk) for (const w of garden.walls) { const c = w.img.getContext('2d'); c.globalCompositeOperation = 'source-atop', c.fillStyle = `rgba(21,17,29,${DUSK})`, c.fillRect(0, 0, w.img.width, w.img.height), c.globalCompositeOperation = 'source-over'; }
  garden.dusk = true;
  garden.walls.forEach((w, k) => figure(w, w.x, w.y, 0, k === cuts.length - 1 ? ORDER.behind : w.y > track ? ORDER.wall + k * .01 : w.x + w.y));
  figure(garden.glass ??= glass(dome, true), cx, cy, dome.wall, ORDER.glass);
  const list = garden.seeds ??= spots(dome, garden.free);
  figure(garden.green ??= green(list, DUSK + .2), cx, cy, 0, -1e5), figure(garden.flight ??= seeds(dome, best(list).filter(p => p.x + p.y < cx + cy - R * .4)), cx, cy, 0, ORDER.birds + 1);
  for (const [k, p] of best(list).entries()) figure((garden.tall ??= [])[k] ??= flower(p, DUSK), p.x, p.y, 0, p.x + p.y < cx + cy ? -1e5 + 1 + p.x + p.y : ORDER.birds);

  if (kept?.key !== garden.key) {
    const r = rng(`sails ${garden.at}`), boats = lakes.filter(l => !bridges.some(([a, b]) => Math.hypot((a[0] + b[0]) / 2 - l.x, (a[1] + b[1]) / 2 - l.y) < 2.6) && [0, 1, 2, 3, 4, 5].every(k => water(l.x + Math.cos(k) * 1.5, l.y + Math.sin(k) * 1.5) > .1));
    kept = {key: garden.key, crowd: crowd(garden), boats: boats.map((l, k) => ({...l, art: BOATS[k % BOATS.length], way: r() < .5 ? 1 : -1, from: r() * 9}))};
  }
  if (!(kept.train?.n === n)) kept.train = new metro.Metro(n);
  const {train, boats} = kept, people = kept.crowd;
  const moving = () => {
    for (const t of s.things) if (t.group && t.name && !t.dim) t.dim = SOFT;  // white towers in full light would be too bright to look at
    const out = [], add = (name, x, y, z, order, fade = 1) => {
      const out2 = x + 1 < cx && Math.hypot(x + 1 - cx, y + .5 - cy) > R ? Math.max(0, 1 - (Math.hypot(x + 1 - cx, y + .5 - cy) - R) * .5) : 1;  // it's lost from sight behind the far wall
      out.push({name, x, y, z: z > 1 ? 1 + (z - 1) * (PLATFORM - 1) / 28 : z, order, moves: true, fade: fade * out2});
    };
    for (const [t, name, turns] of turning) t.name = `${name}-${Math.floor(clock * 5) % turns}`;
    out.push(...people.show(clock, order));
    for (const b of boats) { const a = b.from + clock * b.way * .3; out.push({...b.art(a + b.way * Math.PI / 2), x: b.x + Math.cos(a), y: b.y + Math.sin(a), z: -1, order: order(b.x + Math.cos(a), b.y + Math.sin(a)), moves: true, fade: 1}); }
    metro.show(train, clock, add, part, 'sol-walker', false);
    // Drones with something for somebody, birds under the glass, and an airship far off.
    for (let k = 0; k < 3; k++) { const a = clock * (.1 + k * .02) + k * 2.2, d = R * (.45 + .2 * Math.sin(a * 1.7 + k)), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; out.push({...DRONES[k % 2](a + Math.PI / 2), x, y, z: 116 + Math.sin(clock * 2 + k) * 2, order: ORDER.birds, moves: true, fade: 1}); }
    for (let k = 0; k < 7; k++) { const row = Math.ceil(k / 2) * (k % 2 ? 1 : -1), a = clock * .14 - Math.abs(row) * .05, d = R * .5 + row * .5; out.push({...bird(Math.floor(clock * 3 + k * .7) % 4 % 3), x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, z: dome.high * .62 + Math.sin(clock + k) * 2, order: ORDER.birds, moves: true, fade: 1}); }
    const a = clock * .035 + 3.4, x = cx + Math.cos(a) * (R + 6), y = cy + Math.sin(a) * (R + 6);
    out.push({...airship(a + Math.PI / 2), x, y, z: 74 + Math.sin(clock * .5) * 2, order: x + y > cx + cy ? ORDER.birds : -1e4, moves: true, fade: 1});
    return out;
  };
  return {step(dt) { clock += dt, train.step(dt), people.step(dt); }, moving};
}

export default {
  ...some(meadow, 'plots'), many: ['frame', 'terrace', 'lattice', 'villa'], one: ['sunspire', 'tiers', 'terrace', 'crystal', 'villa', 'frame', 'lattice', 'petal'],
  low: ['sol-rotunda', 'sol-villa', 'sol-row', 'sol-glass', 'sol-market', 'sol-orchard'], center: 'glade', ground, link: skybridge,
};
