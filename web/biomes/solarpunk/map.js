// What stands and moves on the map: the glass and the walls of the domes, the lights along the paths, and all that flies and sails.
import {BAYER, pen, rng, sheetOf} from '../../ground.js';
import meadow from '../meadow/map.js';
import {BOATS, DRONES, airship, bird, trains} from './craft.js';
import {best, flower, green, growing, seeds, spots} from './bloom.js';
import {WALL, domes, glass, shining, wall} from './domes.js';
import {some} from '../../some.js';

const AHEAD = Math.SQRT2;
const named = (d, cities) => cities.find(c => Math.hypot(c.x - d.x, c.y - d.y) < .5)?.key ?? null;
// The strips of light in the edges of the paths. By day there's nothing to draw, as they're painted into the ground.
function strips(land, d, key) {
  const out = d.R + 3.4, wide = Math.ceil(out * 23), high = Math.ceil(out * 11.5), lit = sheetOf(2 * wide, 2 * high), c = pen(lit);
  // The whole garden glows, and some of that falls through the glass onto the waste round it.
  const glow = c.createImageData(2 * wide, 2 * high), dots = glow.data;
  for (let j = 0, k = 0; j < 2 * high; j++) for (let i = 0; i < 2 * wide; i++, k += 4) {
    const far = Math.sqrt((i - wide) ** 2 + ((j - high) * 2) ** 2) / 22.63, much = far < d.R ? .17 - .05 * far / d.R : .26 * Math.max(0, 1 - (far - d.R) / 3.2);
    if (much > 0) dots[k] = 255, dots[k + 1] = 186, dots[k + 2] = 92, dots[k + 3] = Math.floor(much * 14 + BAYER[(j & 3) * 4 + (i & 3)]) / 14 * 255;
  }
  c.putImageData(glow, 0, 0);
  for (const s of land.streets) if (s.key === key) s.points.forEach(([x, y], n, line) => {
    if (n % 5 > 1 || !n || Math.hypot(x - d.x, y - d.y) > d.R - 2.2) return;
    const [a, b] = line[n - 1], l = Math.hypot(x - a, y - b) || 1;
    if (l > 1) return;
    for (const w of [-.44, .44]) {
      const u = x - (y - b) / l * w - d.x, v = y + (x - a) / l * w - d.y, i = Math.round(wide + (u - v) * 16), j = Math.round(high + (u + v) * 8);
      c.fillStyle = 'rgba(255,206,122,.16)', c.fillRect(i - 6, j - 2, 14, 5), c.fillRect(i - 3, j - 1, 8, 3), c.fillStyle = '#ffe08a', c.fillRect(i, j, 2, 1);
    }
  });
  return shining({lit, ax: wide, ay: high});
}
// A dome is in pieces, as trains pass before its wall and behind it: stretches of the wall, each as near as it stands, and the glass over all that's inside.
// All of that takes a while to draw, so it goes piece by piece, and the page stays quick meanwhile.
// What's done is kept, as the map starts over whenever a city wakes up or falls asleep.
const built = new WeakMap();
function* still(land, figure, cities) {
  const out = [], free = growing(land);
  for (const d of domes(land)) {
    if (!built.has(d)) built.set(d, []);
    const kept = built.get(d);
    let nth = 0;
    const once = make => kept[nth++] ??= make();
    const key = named(d, cities), town = d.center ? undefined : `town:${key}`, near = d.x + d.y;
    for (let k = 0; k < 32; k++) {
      const from = -Math.PI / 4 + k / 32 * Math.PI, w = once(() => shining(wall(d, from, from + Math.PI / 32, land.high)));
      out.push({...figure(w, w.x, w.y, w.z, w.x + w.y), town});
      if (k % 4 === 3) yield;
    }
    if (!d.center) out.push({...figure(once(() => strips(land, d, key)), d.x, d.y, d.level, -1e5), town});
    yield;
    out.push({...figure(once(() => glass(d)), d.x, d.y, d.level + WALL, near + d.R * AHEAD - .05), town});
    const list = once(() => spots(d, free));
    out.push({...figure(once(() => green(list)), d.x, d.y, 0, -1e5 + 1), town}, figure(once(() => seeds(d, best(list))), d.x, d.y, 0, 1e5));
    for (const p of best(list)) out.push(figure(once(() => flower(p)), p.x, p.y, p.z, p.x + p.y));
    yield;
  }
  return out;
}

// What the plane has to fly over, a bit wider than it is, as the wall goes straight up at its foot.
const tall = land => domes(land).map(d => ({x: d.x, y: d.y, r: d.R + .9, tall: (d.high + WALL) / 16, dome: true, order: d.x + d.y + d.R * AHEAD - .05}));

// ---------- what moves ----------

// A round line through these points, asked for how far along it is, from 0 to 1 a lap: [x, y, which way].
function loop(points) {
  const N = points.length, at = t => {
    const u = (t % 1 + 1) % 1 * N, n = Math.floor(u), f = u - n, [a, b, c, d] = [-1, 0, 1, 2].map(k => points[(n + k + N) % N]);
    return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
  };
  const long = points.reduce((sum, p, n) => sum + Math.hypot(p[0] - points[(n + 1) % N][0], p[1] - points[(n + 1) % N][1]), 0);
  return {long, at: t => { const [x, y] = at(t), [u, v] = at(t + .004); return [x, y, Math.atan2(v - y, u - x)]; }};
}
// Where there's water enough for a small boat to go round in, as {x, y, r}.
function basins(land) {
  const {at, field, pond} = land, r = rng('small boats'), out = [], deep = (x, y) => field(pond, ...at(x, y));
  for (const d of domes(land)) if (!d.center) for (let n = 0, got = 0; n < 60 && got < 2; n++) {
    const a = r() * 7, q = (d.ext + 1 + r() * (d.R - d.ext - 2)), x = d.x + Math.cos(a) * q, y = d.y + Math.sin(a) * q, wide = .55 + r() * .5;
    if (out.some(o => Math.hypot(o.x - x, o.y - y) < 3) || ![0, 1, 2, 3, 4, 5].every(k => deep(x + Math.cos(k) * (wide + .35), y + Math.sin(k) * (wide + .35)) > .1)) continue;
    out.push({x, y, r: wide, z: d.level - land.sunk}), got++;
  }
  return out;
}
function moving(s, land, unseen) {
  const all = domes(land), towns = all.filter(d => !d.center), r = rng('up in the air'), {high} = land, spin = 2 * Math.PI;
  const lakes = basins(land).map((q, n) => ({...q, art: BOATS[n % BOATS.length], from: r() * 9, way: r() < .5 ? -1 : 1}));
  // Airships go round between the domes, by way of the gaps.
  const mids = towns.map((d, n) => { const e = towns[(n + 1) % towns.length]; return towns.length < 3 ? [d.x + Math.cos(n * 2.1) * (d.R + 6), d.y + Math.sin(n * 2.1) * (d.R + 6)] : [(d.x + e.x) / 2, (d.y + e.y) / 2]; });
  while (mids.length < 4) { const d = towns[0], a = mids.length * 1.6 + .6; mids.push([d.x + Math.cos(a) * (d.R + 7), d.y + Math.sin(a) * (d.R + 7)]); }
  const line = loop(mids), ships = Array.from({length: Math.min(3, Math.ceil(towns.length / 3))}, (_, n, all) => ({from: n / Math.min(3, Math.ceil(towns.length / 3)), z: 86 + r() * 30}));
  const flocks = towns.filter((_, n) => n % 3 !== 1).map(d => ({d, from: r() * spin, out: d.R * (.3 + r() * .4), z: d.high + 20, many: 5 + Math.floor(r() * 4)}));
  // Each drone has a few spots along the foot of a wall, where it goes down to set out a tree.
  const drones = towns.map(d => { const a = r() * spin, turn = .16 + r() * .1; return {d, from: r() * 40, spots: Array.from({length: 5}, (_, n) => { const b = a + n * turn, q = d.R + 2 + r() * 1.6; return [d.x + Math.cos(b) * q, d.y + Math.sin(b) * q]; })}; });
  // Where an airship is: on its line, but led round any dome in the way.
  const course = u => { let [x, y] = line.at(u); for (const d of all) { const a = x - d.x, b = y - d.y, far = Math.hypot(a, b) || 1, least = d.R + 2.6; if (far < least) x = d.x + a / far * least, y = d.y + b / far * least; } return [x, y]; };
  const show = (art, x, y, z, way, order, more) => ({...unseen() ? null : art(way), art, way, x, y, z, order, ...more});
  // The white towers are softer than in full light, or they'd be glaring next to the ground.
  let soft = false;
  return () => {
    const out = [], t = s.clock;
    if (!soft) { soft = true; for (const o of s.things) if (/^(sunspire|tiers|terrace|crystal|villa|frame|lattice|petal|glade)/.test(o.name)) o.dim = .17; }
    for (const q of lakes) { const a = q.from + t * q.way * .22 / q.r, x = q.x + Math.cos(a) * q.r, y = q.y + Math.sin(a) * q.r; out.push(show(q.art, x, y, q.z, a + q.way * Math.PI / 2, x + y, {ahead: 1})); }
    if (unseen()) return out;
    for (const q of ships) { const u = q.from + t * .8 / line.long, [x, y] = course(u), [a, b] = course(u + .6 / line.long), way = Math.atan2(b - y, a - x); out.push(show(airship, x, y, high(x, y) + q.z + Math.sin(t * .5 + q.from * 9) * 2, way, x + y + 9)); }
    for (const {d, from, spots} of drones) {
      const u = (t + from) / 8, n = Math.floor(u) % (2 * spots.length), f = u % 1, k = n < spots.length ? n : 2 * spots.length - 1 - n, m = n + 1 < spots.length ? n + 1 : Math.min(spots.length - 1, Math.max(0, 2 * spots.length - 2 - n));
      const go = Math.max(0, Math.min(1, (f - .5) / .5)), soft = go * go * (3 - 2 * go), [a, b] = spots[k], [p, q] = spots[m], x = a + (p - a) * soft, y = b + (q - b) * soft, down = Math.sin(Math.min(1, f / .5) * Math.PI);
      out.push(show(DRONES[+(f < .25)], x, y, high(x, y) + 24 - down * 20 + Math.sin(t * 5) * .6, Math.atan2(q - b, p - a) || 0, x + y + .3));
    }
    for (const {d, from, out: far, z, many} of flocks) for (let n = 0; n < many; n++) {
      const a = from + t * .16, row = Math.ceil(n / 2) * (n % 2 ? 1 : -1), x = d.x + Math.cos(a - Math.abs(row) * .05) * (far + row * .5), y = d.y + Math.sin(a - Math.abs(row) * .05) * (far + row * .5);
      out.push({...bird(Math.floor(t * 3 + n * .7) % 4 % 3), x, y, z: d.level + z + Math.sin(t + n) * 2, order: 1e4});
    }
    return out;
  };
}

export default {...some(meadow, 'peak walkers'), still, tall, moving, autos: [], afloat: BOATS, trains};
