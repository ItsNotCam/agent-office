// Where the small islands are, and what stands out in the sea. The rest of it is as in isles.js, which asks here.
import {WHERE} from '../../atlas.js';
import {rng} from '../../ground.js';

// Finds room for the small islands: a volcano, what the archipelago is known for, atolls, and plain ones with palms on them, and for the rocks that stand up out of the sea. `peaks` are the pictures of all
// that's large, each {name, u, v, x, y, wide, high}, half as wide and high as its picture and with its foot at u, v. `shoals` have no land, only shallow water round what stands there.
const KARSTS = ['karst1', 'karst2', 'karst4', 'karst3', 'karst0', 'karst6', 'karst0', 'karst5', 'karst2', 'karst7'];
export function spots({W, H, tile, at, edge, field}, clear, line) {
  const r = rng('isles'), all = [], peaks = [], shoals = [], seen = line.map(([x, y]) => at(x, y)), size = name => WHERE[`neo-m-${name}`];
  const places = Array.from({length: 2600}, () => {
    const u = r() * W, v = r() * H, [x, y] = tile(u, v);
    return {u, v, x, y, rim: edge(u, v), room: Math.min(field(clear, u, v) - 4.9, Math.sqrt(line.reduce((m, p) => Math.min(m, (p[0] - x) ** 2 + (p[1] - y) ** 2), 1e9)) - 1.5)};
  });
  const free = (p, size) => Math.min(p.room, ...[...all, ...shoals].map(q => Math.hypot(q.x - p.x, q.y - p.y) - q.r * 1.25 - 1.1)) > size;
  // Whether a picture would stand before a city or the railway, which are drawn over it, close behind one that hides it, `below` its foot, or behind the top of the map.
  const hides = ({u, v}, name, below = 40) => {
    const [, , w, h, ax, ay] = size(name), l = u - ax, t = v - ay;
    for (let b = t + h + below; b > t - 24; b -= 16) for (let a = l - 12; a <= l + w + 12; a += 16) if (field(clear, a, b) < 1.6) return true;
    return t < 20 || seen.some(([a, b]) => a > l - 14 && a < l + w + 14 && b < t + h + 4 && b > t - 20);
  };
  const add = (p, kind, size, more) => { const turn = r() * Math.PI, q = {x: p.x, y: p.y, r: size, kind, turn, gap: r() * 6.28 - 3.14, c: Math.cos(turn), s: Math.sin(turn), long: kind === 'isle' ? 1 + r() * .4 : 1 + r() * .16, ...more}; all.push(q); return q; };
  const rise = ({u, v, x, y}, name) => { const [, , w, h] = size(name); peaks.push({name, u, v, x, y, wide: w / 2, high: h / 2, front: w * .3}); };
  const over = name => size(name)[2] / 45.3;  // half of how many tiles wide it is, corner to corner

  // One volcano, as large as there's room for, in sight and rather at the back. Then what there's one of each, in the open.
  const best = (list, r, aside) => { for (const name of list) { const p = places.filter(p => p.rim > .84 && free(p, r(name)) && !hides(p, name, 90)).sort((a, b) => aside(a) - aside(b))[0]; if (p) return [p, name]; } return null; };
  const fire = best(['volcano2', 'volcano1', 'volcano0'], name => over(name) * .86, p => Math.abs(p.u / W - .5) * .8 + Math.abs(p.v / H - .34) * 1.5);
  if (fire) add(fire[0], 'volcano', over(fire[1]) * .9), rise(...fire);
  for (const [name, land, u, v] of [['light', false, .5, .7], ['heads', true, .2, .6], ['sunken', false, .8, .5], ['serpent', true, .7, .9]]) {
    const found = best([name], name => over(name) * (land ? .98 : .8), p => Math.abs(p.u / W - u) + Math.abs(p.v / H - v));
    if (!found) continue;
    land ? add(found[0], 'isle', over(name) * 1.04, {long: 1}) : shoals.push({...found[0], r: over(name) * .8});
    rise(...found);
  }
  const take = (many, size, kind, ok, then) => {
    for (const p of places) {
      if (!many) return;
      const s = size();
      if (p.rim < .3 || !free(p, s) || !ok(p, s)) continue;
      then(p, s), many--;
    }
  };
  const area = W * H / 1e6;
  // Rocks straight up out of the sea, a few of them close together.
  let many = 0;
  take(Math.round(2 + area * 2), () => 2.1, 'rock', p => p.rim > .55, p => {
    const from = shoals.length, near = [p, ...places.filter(q => q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 8.5)];
    for (const q of near) {
      const name = KARSTS[many % KARSTS.length], s = over(name) * .8;
      if (shoals.length - from > 3) break;
      if (q.room < s || q.rim < .5 || hides(q, name) || all.some(o => Math.hypot(o.x - q.x, o.y - q.y) < o.r * 1.25 + s + 1) || shoals.some((o, n) => Math.hypot(o.x - q.x, o.y - q.y) < (o.r + s) * (n < from ? 1.3 : 1.05))) continue;
      shoals.push({...q, r: s}), rise(q, name), many++;
    }
  });
  take(Math.round(1 + area * .6), () => 2.4 + r() * 1.5, 'atoll', () => true, (p, s) => add(p, 'atoll', s));
  take(Math.round(2 + area), () => 2.8 + r() * 1.6, 'isle', () => true, (p, s) => add(p, 'isle', s));  // a few large ones first
  take(Math.round(2 + area * 1.6), () => .8 + r() ** 2 * 1.8, 'isle', () => true, (p, s) => add(p, 'isle', s));
  const one = of => peaks.find(p => p.name.startsWith(of)) ?? null;
  return {all, peaks, shoals, smoke: one('volcano'), light: one('light')};
}
