// The railway that runs through all the cities: its stations, the line between them, the mountains it goes through, and when the trains are where.
import {rng} from './ground.js';
import {far, toPx} from './towns.js';

export const STEP = .12;  // tiles from one point of the line to the next
const END = 2.6;  // tiles that are straight, each way from the middle of a station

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

// An open line that bends like a rubber band around whatever is in the way: `round` is [x, y, how far to stay clear].
export function band(points, round, rounds) {
  const drift = points.map((_, k) => [Math.sin(k * .19) + Math.sin(k * .083 + 2), Math.cos(k * .15 + 1) + Math.sin(k * .061)]);
  for (let n = 0; n < rounds; n++) {
    const was = points.map(p => [...p]), loose = n < rounds * .75 ? .035 : 0;
    for (let k = 1; k < points.length - 1; k++) {
      const p = points[k];
      for (const i of [0, 1]) p[i] += ((was[k - 1][i] + was[k + 1][i]) / 2 - p[i]) * .6 + drift[k][i] * loose;
      for (const [x, y, r] of round) {
        const d = Math.hypot(p[0] - x, p[1] - y), push = d < r ? (r - d) / (d || 1) * .7 : 0;
        p[0] += (p[0] - x) * push, p[1] += (p[1] - y) * push;
      }
    }
  }
  return points;
}
// The same for the railway, a closed line, but like a steel rail: it bends as gently as it can, and goes straight on at its fixed points.
function bend(points, round, rounds) {
  const L = points.length;
  for (let n = 0; n < rounds; n++) {
    const was = points.map(p => [p[0], p[1]]);
    const clear = (p, x, y, r) => {
      const dx = p[0] - x, dy = p[1] - y, d = dx * dx + dy * dy;
      if (d >= r * r) return;
      const push = (r / (Math.sqrt(d) || 1) - 1) * .6;
      p[0] += dx * push, p[1] += dy * push;
    };
    points.forEach((p, k) => {
      if (p.fixed) return;
      const [a, b, c, d] = [-2, -1, 1, 2].map(o => was[(k + o + L) % L]);
      for (const i of [0, 1]) p[i] += ((4 * (b[i] + c[i]) - a[i] - d[i]) / 6 * .8 + (b[i] + c[i]) / 2 * .2 - p[i]) * .7;
      if (n % 5 === 0) was.forEach(([x, y], o) => { const gap = Math.abs(o - k); if (Math.min(gap, L - gap) > 9) clear(p, x, y, 5.5); });  // two stretches of it never crowd each other
      for (const [x, y, r] of round) clear(p, x, y, r);
    });
  }
  return points;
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
function stations(all, dc, way) {
  const mids = all.map(c => [c.x, c.y]), n = way.length, centre = [0, 1].map(k => mids.reduce((s, p) => s + p[k], 0) / n);
  const area = way.reduce((s, i, k) => { const a = mids[i], b = mids[way[(k + 1) % n]]; return s + a[0] * b[1] - a[1] * b[0]; }, 0), hand = area < 0 ? -1 : 1;
  const turn = (a, b) => Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
  return way.map((i, k) => {
    const c = all[i], p = mids[way[(k + n - 1) % n]], q = mids[way[(k + 1) % n]], round = Math.hypot(c.x - centre[0], c.y - centre[1]) || 1;
    let best = null;
    for (let s = 0; s < 32; s++) {
      const a = s / 32 * 2 * Math.PI, dir = [Math.cos(a), Math.sin(a)], out = Math.max(...c.plots.map(b => b.x * dir[0] + b.y * dir[1])) + 3.9, x = c.x + dir[0] * out, y = c.y + dir[1] * out;
      const tight = far([x, y], [dc.x, dc.y]) < 11 || all.some(o => o !== c && o.plots.some(b => far([x, y], [o.x + b.x, o.y + b.y]) < 6.5));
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
  const N = line.length, out = [], homes = [...all.flatMap(c => c.plots.map(q => toPx(c.x + q.x, c.y + q.y))), toPx(dc.x, dc.y), toPx(dc.x, dc.y + 2)], [du, dv] = toPx(dc.x, dc.y), r = rng('tunnels');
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

// The whole railway: its line, the stations in the order the trains reach them, `at` being how far along it, and its tunnels.
export function railway(all, dc) {
  const way = all.length > 2 ? trip(all.map(c => [c.x, c.y])) : all.map((_, k) => k), stops = stations(all, dc, way), points = [];
  stops.forEach((s, k) => {
    const next = stops[(k + 1) % stops.length];
    for (let u = -END; u <= END + .01; u += END / 3) points.push(Object.assign([s.x + s.along[0] * u, s.y + s.along[1] * u], {fixed: true}));
    if (stops.length === 1) {  // round its only city
      const c = all[0], r = Math.hypot(s.x - c.x, s.y - c.y), hand = Math.sign(s.dir[0] * s.along[1] - s.dir[1] * s.along[0]), from = Math.atan2(s.dir[1], s.dir[0]), gap = 3.6 / r, arc = 2 * Math.PI - 2 * gap, many = Math.round(arc * r);
      for (let f = 0; f <= many; f++) { const t = from + hand * (gap + arc * f / many); points.push([c.x + Math.cos(t) * r, c.y + Math.sin(t) * r]); }
      return;
    }
    // A curve that leaves one station and reaches the next going straight on.
    const a = [s.x + s.along[0] * END, s.y + s.along[1] * END], b = [next.x - next.along[0] * END, next.y - next.along[1] * END], d = far(a, b), pull = Math.max(7, d * .9), steps = Math.max(5, Math.round((d + pull * .4) / .95));
    for (let g = 1; g < steps; g++) {
      const f = g / steps, h1 = 2 * f ** 3 - 3 * f * f + 1, h2 = f ** 3 - 2 * f * f + f, h3 = 3 * f * f - 2 * f ** 3, h4 = f ** 3 - f * f;
      points.push([0, 1].map(i => h1 * a[i] + h2 * s.along[i] * pull + h3 * b[i] + h4 * next.along[i] * pull));
    }
  });
  bend(points, [...all.map(c => [c.x, c.y, c.ext + 2]), [dc.x, dc.y, 6]], 160);
  bend(points, [...all.flatMap(c => c.plots.map(b => [c.x + b.x, c.y + b.y, 3])), [dc.x, dc.y, 6]], 120);
  let line = even(points, STEP, true);
  for (let k = 0; k < 2; k++) {  // every point becomes the mean of those around it
    const N = line.length, mean = (n, i) => { let t = 0; for (let o = -5; o <= 5; o++) t += line[(n + o + N) % N][i] / 11; return t; };
    line = even(line.map((_, n) => [mean(n, 0), mean(n, 1)]), STEP, true);
  }
  for (const s of stops) s.at = line.reduce((best, p, k) => far(p, [s.x, s.y]) < far(line[best], [s.x, s.y]) ? k : best, 0) * STEP;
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
  return {total: t, where: now => {
    const l = legs.findLast(l => l.t <= now), u = now - l.go;
    if (u <= 0) return l.from;
    return l.from + (u < l.up ? GAIN * u * u / 2 : u < l.up + l.flat ? l.ramp + (u - l.up) * l.v : l.d - GAIN * Math.max(0, l.end - now) ** 2 / 2);
  }};
}
