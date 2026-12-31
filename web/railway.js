// The railway that runs through all the cities: its stations, the line between them, the mountains it goes through, and when the trains are where.
import {far, toPx} from './dice.js';
import {fast, plain} from './fast.js';
import {rng} from './ground.js';

export const STEP = .12;  // tiles from one point of the line to the next
const END = 2.6;  // tiles that are straight, each way from the middle of a station
const BY = 1.3, STOP = 2.4;  // tiles between what a biome keeps the line out of and the line, and a station

// The shortest round trip, found by untangling it until that doesn't help any more.
function trip(points) {
  const way = points.map((_, k) => k), N = way.length, at = k => points[way[(k + N) % N]];
  for (let better = true; better;) {
    better = false;
    for (let i = 0; i < N - 1; i++) for (let j = i + 1; j < N; j++) {
      if (i === 0 && j === N - 1 || far(at(i - 1), at(j)) + far(at(i), at(j + 1)) >= far(at(i - 1), at(i)) + far(at(j), at(j + 1)) - 1e-6) continue;
      way.splice(i, j - i + 1, ...way.slice(i, j + 1).reverse());
      better = true;
    }
  }
  return way;
}

// Which of these circles are near each square of the ground, so nobody has to go through them all. The ones of square k are in `who` from `first[k]`
// up to `first[k + 1]`, in their order.
const SQUARE = 6;
function squares(x, y, r) {
  const many = x.length, low = (v, k) => Math.floor((v[k] - r[k]) / SQUARE) | 0, high = (v, k) => Math.floor((v[k] + r[k]) / SQUARE) | 0;
  let left = Infinity, top = Infinity, right = -Infinity, end = -Infinity;
  for (let k = 0; k < many; k++) left = Math.min(left, low(x, k)), right = Math.max(right, high(x, k)), top = Math.min(top, low(y, k)), end = Math.max(end, high(y, k));
  const wide = right - left + 1, deep = end - top + 1, first = new Int32Array(wide * deep + 2);
  for (let k = 0; k < many; k++) for (let i = low(x, k) - left, to = high(x, k) - left; i <= to; i++) for (let q = i * deep + low(y, k) - top, last = i * deep + high(y, k) - top; q <= last; q++) first[q + 2]++;
  for (let q = 2; q < first.length; q++) first[q] += first[q - 1];
  const who = new Int32Array(first[first.length - 1]);
  for (let k = 0; k < many; k++) for (let i = low(x, k) - left, to = high(x, k) - left; i <= to; i++) for (let q = i * deep + low(y, k) - top, last = i * deep + high(y, k) - top; q <= last; q++) who[first[q + 1]++] = k;
  return {x, y, r, left, top, wide, deep, first, who};
}
// Moves point k out of the circles it's in, one after the other. With a `long` line they are every third point of that same line, and those close by along it don't count.
function clear(X, Y, k, {x, y, r, left, top, wide, deep, first, who}, long) {
  let px = X[k], py = Y[k], i = (Math.floor(px / SQUARE) | 0) - left, j = (Math.floor(py / SQUARE) | 0) - top, last = -1;
  if (i < 0 || j < 0 || i >= wide || j >= deep) return;
  let at = i * deep + j;
  for (let m = first[at], end = first[at + 1]; m < end; m++) {
    const n = who[m];
    if (n <= last) continue;
    last = n;
    if (long) { const gap = Math.abs(n * 3 - k); if (gap <= 9 || long - gap <= 9) continue; }
    const dx = px - x[n], dy = py - y[n], d = dx * dx + dy * dy;
    if (d >= r[n] * r[n]) continue;
    const push = (r[n] / (Math.sqrt(d) || 1) - 1) * .6;
    px += dx * push, py += dy * push;
    i = (Math.floor(px / SQUARE) | 0) - left, j = (Math.floor(py / SQUARE) | 0) - top;
    if (i < 0 || j < 0 || i >= wide || j >= deep) break;
    if (i * deep + j === at) continue;
    at = i * deep + j, m = first[at] - 1, end = first[at + 1];  // it goes on with those that come after, where it is now
  }
  X[k] = px, Y[k] = py;
}
// Every point goes toward where it would lie smoothly between its neighbours, as they were in `U` and `V`, and then out of everybody's way.
function ease(X, Y, U, V, fixed, around, others) {
  const L = X.length;
  for (let k = 0; k < L; k++) {
    if (fixed[k]) continue;
    const a = k < 2 ? k + L - 2 : k - 2, b = k ? k - 1 : L - 1, c = k + 1 < L ? k + 1 : 0, d = k + 2 < L ? k + 2 : k + 2 - L;
    X[k] += ((4 * (U[b] + U[c]) - U[a] - U[d]) / 6 * .8 + (U[b] + U[c]) / 2 * .2 - X[k]) * .7;
    Y[k] += ((4 * (V[b] + V[c]) - V[a] - V[d]) / 6 * .8 + (V[b] + V[c]) / 2 * .2 - Y[k]) * .7;
    if (others) clear(X, Y, k, others, L);  // two stretches of it never crowd each other
    clear(X, Y, k, around, 0);
  }
}
// The same for the railway, a closed line, but like a steel rail: it bends as gently as it can, and goes straight on at its fixed points.
function* bend(points, round, rounds) {
  const L = points.length, quick = fast(1 << 22), [X, Y] = [0, 1].map(i => quick ? quick.take(Float64Array, points.map(p => p[i])) : Float64Array.from(points, p => p[i])), fixed = (quick?.take ?? plain)(Uint8Array, points.map(p => +!!p.fixed));
  if (quick) {
    const circles = [0, 1, 2].map(i => quick.take(Float64Array, round.map(p => p[i])));
    quick.bend(...quick.at(X, Y, fixed), L, ...quick.at(...circles), round.length, rounds, ...quick.at(quick.take(Float64Array, 0)));
  } else yield* bent(X, Y, fixed, round, rounds);
  points.forEach((p, k) => { p[0] = X[k], p[1] = Y[k]; });
  return points;
}
function* bent(X, Y, fixed, round, rounds) {
  const L = X.length, around = squares(...[0, 1, 2].map(i => Float64Array.from(round, p => p[i]))), U = new Float64Array(L), V = new Float64Array(L);
  const third = Math.ceil(L / 3), wide = new Float64Array(third).fill(5.5);
  const X3 = new Float64Array(third), Y3 = new Float64Array(third);
  for (let n = 0; n < rounds; n++) {
    if (n % 20 === 19) yield;
    U.set(X), V.set(Y);
    for (let o = 0; o < third; o++) X3[o] = U[o * 3], Y3[o] = V[o * 3];
    ease(X, Y, U, V, fixed, around, n % 5 === 0 ? squares(X3, Y3, wide) : null);
  }
}
// Where two stretches of this closed line run across each other, or false.
export function crosses(line) {
  const p = line.filter((_, k) => k % 8 === 0), N = p.length, X = Float64Array.from(p, q => q[0]), Y = Float64Array.from(p, q => q[1]);
  for (let i = 0; i < N; i++) {
    const n = i + 1 < N ? i + 1 : 0, ax = X[i], ay = Y[i], bx = X[n], by = Y[n], ux = bx - ax, uy = by - ay;
    for (let j = i + 2, to = N - (i ? 0 : 1); j < to; j++) {
      const m = j + 1 < N ? j + 1 : 0, cx = X[j], cy = Y[j], dx = X[m], dy = Y[m], c = ux * (cy - ay) - uy * (cx - ax), d = ux * (dy - ay) - uy * (dx - ax);
      if (!(c < 0 && d > 0 || c > 0 && d < 0)) continue;
      const vx = dx - cx, vy = dy - cy, a = vx * (ay - cy) - vy * (ax - cx), b = vx * (by - cy) - vy * (bx - cx);
      if (a < 0 && b > 0 || a > 0 && b < 0) return p[i];
    }
  }
  return false;
}
// The same line with its points evenly spaced.
export function even(points, step, closed) {
  const all = closed ? [...points, points[0]] : points, out = [];
  let left = 0;
  for (let k = 1; k < all.length; k++) {
    const [a, b] = [all[k - 1], all[k]], d = far(a, b);
    for (; left < d; left += step) out.push([a[0] + (b[0] - a[0]) * left / d, a[1] + (b[1] - a[1]) * left / d]);
    left -= d;
  }
  return out;
}

// Each station goes on the side of its city, and faces the way, where the line has to turn the least. Rather in front of the city than behind it,
// and clear of the data center and the other cities. `dir` points away from the city, and `along` the way the trains go.
function stations(all, dc, way, keep) {
  const mids = all.map(c => [c.x, c.y]), n = way.length, centre = [0, 1].map(k => mids.reduce((s, p) => s + p[k], 0) / n);
  const area = way.reduce((s, i, k) => { const a = mids[i], b = mids[way[(k + 1) % n]]; return s + a[0] * b[1] - a[1] * b[0]; }, 0), hand = area < 0 ? -1 : 1;
  const turn = (a, b) => Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
  return way.map((i, k) => {
    const c = all[i], p = mids[way[(k + n - 1) % n]], q = mids[way[(k + 1) % n]], round = Math.hypot(c.x - centre[0], c.y - centre[1]) || 1;
    let best = null;
    for (let s = 0; s < 32; s++) {
      const a = s / 32 * 2 * Math.PI, dir = [Math.cos(a), Math.sin(a)], out = Math.max(c.set ? 0 : Math.max(...c.plots.map(b => b.x * dir[0] + b.y * dir[1])) + 3.9, (keep?.(c) ?? -STOP) + STOP), x = c.x + dir[0] * out, y = c.y + dir[1] * out;
      const tight = far([x, y], [dc.x, dc.y]) < 11 || all.some(o => o !== c && !o.set && o.plots.some(b => far([x, y], [o.x + b.x, o.y + b.y]) < 6.5)) || !!keep && [...all, dc].some(o => o !== c && far([x, y], [o.x, o.y]) < (keep(o) ?? -9) + 3);
      for (const sign of [1, -1]) {
        const along = [-dir[1] * sign, dir[0] * sign], bends = n > 1 ? turn([x - p[0], y - p[1]], along) ** 2 + turn(along, [q[0] - x, q[1] - y]) ** 2 : 0;
        const cost = bends - (dir[0] + dir[1]) * .45 + (tight ? 9 : 0) - (along[1] * (c.x - centre[0]) - along[0] * (c.y - centre[1])) / round * hand * .25;
        if (!best || cost < best.cost) best = {key: c.key, x, y, dir, along, cost};
      }
    }
    return best;
  });
}

// Mountains right on the line, for the train to go through: up to four, wherever there's room for one between the cities.
// `from` and `to` are the points of the line inside it.
function tunnels(line, all, stops, dc) {
  const N = line.length, out = [], rim = c => [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({x: Math.cos(k * Math.PI / 4) * c.ext, y: Math.sin(k * Math.PI / 4) * c.ext})), homes = [...all.flatMap(c => (c.set ? rim(c) : c.plots).map(q => toPx(c.x + q.x, c.y + q.y))), toPx(dc.x, dc.y), toPx(dc.x, dc.y + 2)], [du, dv] = toPx(dc.x, dc.y), r = rng('tunnels');
  for (const wide of [78, 68, 58, 50, 43, 37]) {
    const high = Math.round(wide * (.56 + r() * .1)), near = wide * .8 / 22.6 + .3;
    for (let n = 0; n < N && out.length < 4; n += 9) {
      const [x, y] = line[n], [u, v] = toPx(x, y);
      const inside = k => { const [a, b] = toPx(...line[(k + 2 * N) % N]); return ((a - u) / (wide * .62)) ** 2 + ((b - v + wide * .04) / (wide * .2)) ** 2 < 1; };
      if (stops.some(s => far([s.x, s.y], [x, y]) < near + 4.4) || out.some(b => far([b.x, b.y], [x, y]) < near + b.r + 7)) continue;
      if (all.some(c => far([c.x, c.y], [x, y]) < c.ext + near + .4) || far([dc.x, dc.y], [x, y]) < near + 5.5) continue;
      if (Math.abs(du - u) < wide + 84 && v > dv && v - 2 * high < dv + 50) continue;  // it would hide the data center
      if (homes.some(([a, b]) => Math.abs(a - u) < wide + 34 && b - 8 < v && b + 24 > v - 2 * high)) continue;  // or a house
      let from = n, to = n;
      while (inside(from - 1) && n - from < 150) from--;
      while (inside(to + 1) && to - n < 150) to++;
      if (to - from > 12) out.push({x, y, r: near, wide, high, from, to});
    }
  }
  return out;
}

// Which way the line goes by the cities, taking them in the order of `way`. Round the back of some: it comes to the city, goes round the side
// that faces away from the others, as far as `extra` on top of what it has to turn anyway, and leaves to go on. The others it just passes,
// on the side that faces them: the ones in `passed`. The station is where it goes by.
function around(all, way, extra, passed, keep) {
  const n = way.length, mids = way.map(i => [all[i].x, all[i].y]), unit = (p, q) => { const d = far(p, q) || 1; return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; };
  const hand = mids.reduce((sum, a, k) => { const b = mids[(k + 1) % n]; return sum + a[0] * b[1] - a[1] * b[0]; }, 0) < 0 ? -1 : 1;
  return way.map((i, k) => {
    const c = all[i], r = rng(`${c.key} round`), into = unit(mids[(k + n - 1) % n], mids[k]), on = unit(mids[k], mids[(k + 1) % n]);
    const turn = n > 2 ? Math.atan2(into[0] * on[1] - into[1] * on[0], into[0] * on[0] + into[1] * on[1]) * hand : Math.PI;
    // Halfway between the two ways out of the city that the line takes, on the other side.
    const back = n > 2 ? Math.atan2(into[1], into[0]) + hand * (turn / 2 - Math.PI / 2) : Math.atan2(mids[k][1] - mids[1 - k][1], mids[k][0] - mids[1 - k][0]);
    const by = passed.has(i), out = [Math.cos(back), Math.sin(back)], dir = by ? [-out[0], -out[1]] : out;
    const own = keep?.(c) ?? null, rad = own !== null ? own + STOP + r() * .6 : Math.max(c.ext + 2.5, Math.max(...c.plots.map(b => b.x * dir[0] + b.y * dir[1])) + 3.9) + r() * 1.5;
    const half = by ? 0 : Math.max(.5, Math.min(2.6, turn / 2 + extra[i] * (.35 + r() * .65)));
    return {key: c.key, x: c.x + dir[0] * rad, y: c.y + dir[1] * rad, dir, along: [-out[1] * hand, out[0] * hand], city: c, at0: i, rad, hand, from: back, half};
  });
}
// A curve from `a` to `b` that leaves going `u` and arrives going `v`, without its two ends.
function curve(points, a, u, b, v) {
  const d = far(a, b), pull = Math.max(7, d * .9), steps = Math.max(5, Math.round((d + pull * .4) / .95));
  for (let g = 1; g < steps; g++) {
    const f = g / steps, h1 = 2 * f ** 3 - 3 * f * f + 1, h2 = f ** 3 - 2 * f * f + f, h3 = 3 * f * f - 2 * f ** 3, h4 = f ** 3 - f * f;
    points.push([0, 1].map(i => h1 * a[i] + h2 * u[i] * pull + h3 * b[i] + h4 * v[i] * pull));
  }
}
// The line through these stations, in their order.
function* lay(all, dc, stops, keep) {
  const points = [], straight = s => { for (let u = -END; u <= END + .01; u += END / 3) points.push(Object.assign([s.x + s.along[0] * u, s.y + s.along[1] * u], {fixed: true})); };
  // Part of the way round a city, from one angle to another: the points of it, and the ways it starts and ends.
  const arc = ({city, rad}, from, to) => {
    const at = t => [city.x + Math.cos(t) * rad, city.y + Math.sin(t) * rad], many = Math.max(2, Math.round(Math.abs(to - from) * rad / .95));
    for (let f = 0; f <= many; f++) points.push(at(from + (to - from) * f / many));
  };
  const spot = ({city, rad}, t) => [city.x + Math.cos(t) * rad, city.y + Math.sin(t) * rad], way = t => [-Math.sin(t), Math.cos(t)];
  stops.forEach((s, k) => {
    const next = stops[(k + 1) % stops.length];
    straight(s);
    const a = [s.x + s.along[0] * END, s.y + s.along[1] * END], b = [next.x - next.along[0] * END, next.y - next.along[1] * END];
    if (stops.length === 1) {  // round its only city, in and out
      const c = all[0], r = rng(`${s.key} to ${s.key}`), rad = Math.hypot(s.x - c.x, s.y - c.y), hand = Math.sign(s.dir[0] * s.along[1] - s.dir[1] * s.along[0]), from = Math.atan2(s.dir[1], s.dir[0]), gap = 3.6 / rad, sweep = 2 * Math.PI - 2 * gap;
      const lobes = 3 + Math.floor(r() * 2), many = Math.round(sweep * (rad + 4));
      for (let f = 0; f <= many; f++) { const t = from + hand * (gap + sweep * f / many), out = rad + Math.sin(Math.PI * lobes * f / many) ** 2 * 8; points.push([c.x + Math.cos(t) * out, c.y + Math.sin(t) * out]); }
    } else {
      const off = q => q.hand * END / q.rad, on = (q, t) => way(t).map(v => v * q.hand);
      let from = a, leaving = s.along, to = b, coming = next.along;
      if (s.half) {
        const out = s.from + s.hand * s.half;
        arc(s, s.from + off(s), out);
        from = spot(s, out), leaving = on(s, out);
      }
      if (next.half) {
        const back = next.from - next.hand * next.half;
        to = spot(next, back), coming = on(next, back);
      }
      curve(points, from, leaving, to, coming);
      if (next.half) arc(next, next.from - next.hand * next.half, next.from - off(next));
    }
  });
  // A city with something round it is kept clear of as a whole, and any other by its buildings in the end.
  const clear = each => [...all, dc].flatMap(c => { const own = keep?.(c) ?? null; return own !== null ? [[c.x, c.y, own + BY]] : c === dc ? [[c.x, c.y, 6]] : each(c); });
  yield* bend(points, clear(c => [[c.x, c.y, c.ext + 2]]), 160);
  yield* bend(points, clear(c => c.plots.map(b => [c.x + b.x, c.y + b.y, 3])), 120);
  let line = even(points, STEP, true);
  for (let k = 0; k < 2; k++) {  // every point becomes the mean of those around it
    const N = line.length;
    line = even(line.map((_, n) => {
      let x = 0, y = 0;
      for (let o = -5; o <= 5; o++) { const p = line[(n + o + N) % N]; x += p[0] / 11, y += p[1] / 11; }
      return [x, y];
    }), STEP, true);
  }
  return line;
}

// The whole railway: its line, the stations in the order the trains reach them, `at` being how far along it, and its tunnels.
export function railway(all, dc, keep) {
  const job = plan(all, dc, keep);
  let step = job.next();
  while (!step.done) step = job.next();
  return step.value;
}
// The same in slices, so that the page can go on meanwhile.
const TRIES = 12;  // a line that still runs across itself after so many hardly ever comes right
// `keep` is null, or says how far from its middle a city, or the data center, has something round it that the line may not cut into, in tiles, or null for one that hasn't: see `towns` in docs/BIOMES.md.
export function* plan(all, dc, keep = null) {
  const way = all.length > 2 ? trip(all.map(c => [c.x, c.y])) : all.map((_, k) => k), extra = all.map(() => 1.6);
  const passed = new Set([...way].sort((i, j) => rng(`${all[i].key} by`)() - rng(`${all[j].key} by`)()).slice(0, Math.max(1, Math.round(all.length * .4))));
  let stops, line = null;
  // It winds round the cities it goes round as far as it can: where it runs across itself, the city next to that gets less of it.
  for (let tries = 0; all.length > 1 && !line && tries <= Math.min(TRIES, all.length * 2); tries++) {
    stops = around(all, way, extra, passed, keep), line = yield* lay(all, dc, stops, keep);
    const at = crosses(line);
    if (!at) break;
    const near = all.map((c, i) => i).filter(i => passed.has(i) || extra[i] > 0).sort((i, j) => far([all[i].x, all[i].y], at) - far([all[j].x, all[j].y], at))[0];
    if (near !== undefined && !passed.delete(near)) extra[near] -= .55;  // one it was only passing gets gone round after all
    line = null;
  }
  if (!line) {  // only one city, or no way to wind round them: the shortest way past
    stops = stations(all, dc, way, keep);
    line = yield* lay(all, dc, stops, keep);
  }
  for (const s of stops) {
    let best = 0, least = Infinity;
    line.forEach(([x, y], k) => { const d = (x - s.x) ** 2 + (y - s.y) ** 2; if (d < least) least = d, best = k; });
    s.at = best * STEP;
  }
  stops.sort((p, q) => p.at - q.at);
  return {line, step: STEP, stops, long: line.length * STEP, bores: tunnels(line, all, stops, dc)};
}

const FAST = 2.7, GAIN = .9, DWELL = 4;  // tiles/s, tiles/s², seconds at a stop
// How long a train takes to go all the way round, and `where` along the line it is so many seconds after it set out.
export function timetable({stops, long}) {
  const legs = [];
  let t = 0;
  stops.forEach((s, n) => {
    const d = ((stops[(n + 1) % stops.length].at - s.at) % long + long) % long || long, ramp = Math.min(d / 2, FAST * FAST / 2 / GAIN), v = Math.sqrt(2 * GAIN * ramp), up = v / GAIN, flat = (d - 2 * ramp) / v;
    legs.push({t, from: s.at, d, ramp, v, up, flat, go: t + DWELL, end: t + DWELL + 2 * up + flat});
    t = legs.at(-1).end;
  });
  // Which stop it's at or was at last, the one after it, and how many seconds until it leaves or gets there.
  const leg = now => {
    const n = legs.findLastIndex(l => l.t <= now), stopped = now <= legs[n].go;
    return {from: stops[n], to: stops[(n + 1) % stops.length], stopped, left: (stopped ? legs[n].go : legs[n].end) - now};
  };
  return {total: t, leg, where: now => {
    const l = legs.findLast(l => l.t <= now), u = now - l.go;
    if (u <= 0) return l.from;
    return l.from + (u < l.up ? GAIN * u * u / 2 : u < l.up + l.flat ? l.ramp + (u - l.up) * l.v : l.d - GAIN * Math.max(0, l.end - now) ** 2 / 2);
  }};
}
