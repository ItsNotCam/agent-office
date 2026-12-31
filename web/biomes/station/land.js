// Where the station's wheels float, and how the nebula, the wheels and the cable between them are painted. There's no land: everything lies at height 0, with only sky under it.
import {BAYER, STAGE, rgb, rng} from '../../ground.js';
import * as meadow from '../meadow/land.js';
import {INKS, cloud, coarse, pick} from './nebula.js';
import {below, drawn, grown, plain, plan, radius, reach} from './wheel.js';

const {abs, floor, hypot, max, min, round} = Math;
export const CABLE = 15;  // pixels from the floor of a capsule up to the cable it hangs from
const DOCK = 2.05;  // tiles from the line to the end of the way to it

export const towns = {across: 64, down: 34, gap: 5, level: [0, 0], plan, grown, keep: c => radius(c) + 1.2};

function shape({cells, cols}, {pond, green}, {rail, cities, levels}) {
  const thick = cloud();
  for (let k = 0; k < cells; k++) pond[k] = -9, green[k] = thick(k % cols * 8, floor(k / cols) * 8);
  const [dx, dy] = levels.at(-1), wheels = [...cities.map(c => ({key: c.key, x: c.x, y: c.y, size: c.size, plots: c.used.filter(q => q.tall).map(q => [q.x, q.y])})), {key: null, x: dx, y: dy, plots: []}];
  return () => ({wheels: wheels.map(w => ({...plain(w.size), ...w, docks: rail.stops.filter(s => s.key === w.key).map(s => [s.dir[0], s.dir[1], hypot(s.x - w.x, s.y - w.y) - DOCK + .9])}))});
}
export const land = {...meadow.land, shape, shore: false, sunk: 0, cut: false, river: false, fields: false, lift: 0, aloft: 0, bores: () => [], bare: null, tree: () => null};

// ---------- the decks ----------

// What the ground of a wheel looks like, for those who are asleep and those who aren't: plain deck, its seams, the edge, the road and the dashes on it. The hub is of the dirt's colour.
export const PAVING = [[0x6b5f6e, 0x5e5364, 0x8c7c84, 0x292a44, 0x3f6078], [0xc9b199, 0xb79f8d, 0xf5dfb9, 0x3b3d58, 0x62dbe6]], HUBS = 0x5d5f74;
function* streets(land, take, {asleep, awake, dirt}) {
  const {W, H, at, wheels, awake: lively} = land, flat = take(Uint8Array, W * H);
  for (const w of wheels) {
    const look = w.key === null || lively?.has(w.key) ? awake : asleep, inks = [0, look.pave[0], look.pave[1], look.curb, look.road, look.line, dirt, look.road], [u, v] = at(w.x, w.y).map(round);
    drawn(w, true, (i, j, ink) => { if (ink) flat[(v + j) * W + u + i] = inks[ink]; });
    yield;
  }
  return flat;
}

// ---------- their sides, and the cable ----------

const STEEL = [0x3a3c52, 0x9da1b5, 0xd3d6e0, 0x7b7e94].map(rgb);
// Shadows fall on the sky as well, so round a wheel that's painted again.
function over(c, land) {
  const {W, H, at, edge, field, green, wheels = [], awake, line, run} = land;
  for (const w of wheels) {
    const [wide, high] = reach(w), [u, v] = at(w.x, w.y).map(round), l = max(0, u - wide), t = max(0, v - high), r = min(W, u + wide + 1), b = min(H, v + high + below(w) + 1);
    if (r <= l || b <= t) continue;
    const image = c.getImageData(l, t, r - l, b - t), d = image.data, lit = w.key === null || !!awake?.has(w.key);
    drawn(w, lit, (i, j, ink, colour) => {
      const x = u + i, y = v + j;
      if (ink || x < l || y < t || x >= r || y >= b) return;
      const p = x >> 1, q = y >> 1, f = edge(p * 2, q * 2), one = colour ?? INKS[pick(-9, field(green, p * 2, q * 2), p, q, BAYER[(q & 3) * 4 + (p & 3)])], k = ((y - t) * (r - l) + x - l) * 4, dim = colour && !lit ? .72 : 1;
      for (let n = 0; n < 3; n++) d[k + n] = STAGE[n] + (one[n] * dim - STAGE[n]) * f;
    });
    c.putImageData(image, l, t);
  }
  stars(c, land);
  // The cable, one loop from wheel to wheel. It's three dots thick and light on top.
  const N = line.length, spot = n => { const [u, v] = at(...line[n % N]); return [u, v - run[n % N] - CABLE]; };
  for (let n = 0; n < N; n++) {
    const [a, b] = spot(n), [x, y] = spot(n + 1), many = max(1, Math.ceil(max(abs(x - a), abs(y - b))));
    c.globalAlpha = edge(a, b);
    for (let k = 0; k < many; k++) {
      const u = round(a + (x - a) * k / many), v = round(b + (y - b) * k / many), knot = n % 16 === 0;
      STEEL.forEach(([r, g, e], m) => { if (m === 3 || knot || m) c.fillStyle = `rgb(${r},${g},${e})`, c.fillRect(u, v + (m === 0 ? 3 : m === 1 ? 1 : m === 2 ? 0 : 2), 1, 1); });
    }
  }
  c.globalAlpha = 1;
}
// A few stars, the larger with four points. None may be taken for a window, so they keep away from the wheels.
export function stars(c, {W, H, tile, edge, wheels = []}) {
  const r = rng('station stars');
  for (let n = 0, many = W * H / 26000; n < many; n++) {
    const u = floor(r() * W / 2) * 2, v = floor(r() * H / 2) * 2, luck = r(), [x, y] = tile(u, v), big = luck > .9;
    if (wheels.some(w => hypot(w.x - x, w.y - y) < (w.rings.at(-1)?.out ?? w.hub) + 2.5)) continue;
    c.globalAlpha = edge(u, v) * (big ? .95 : .3 + luck * .5), c.fillStyle = luck > .5 ? '#ffe3ad' : '#c5c4ee', c.fillRect(u, v, 2, 2);
    if (big) { c.globalAlpha *= .6; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) c.fillRect(u + a, v + b, 2, 2); }
  }
  c.globalAlpha = 1;
}

export const paint = {
  ...meadow.paint, inks: INKS, pick, coarse, quick: null, paving: PAVING, dirt: HUBS,
  scatter: function* () { return []; }, grows: [], over, streets, lamps: false, railway: function* () {},
};
