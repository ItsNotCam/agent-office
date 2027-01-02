// How a dwarven town is laid out: like a gear. A round square in the middle, straight streets out from it, a round street about it, and the houses in rings between those. The map and the
// view from a cable car both take it from here.

const {PI, abs, cos, floor, hypot, max, min, round, sin} = Math, STEP = .16;
export const HUB = 2.2, RING = 8.3;  // how far the square reaches from the middle, and how far out the round street is
export const WIDE = .62, RAIL = .26;  // half of how wide a street is, and how far from its middle the rails lie that the carts go on: see `car` in map.js

// See `towns` in docs/BIOMES.md. In one town out of three the streets go crosswise.
export function plan(key, r, LOTS) {
  const turn = r() < .34 ? PI / 4 : 0, lots = [], streets = [0, PI / 2].map(a => { const c = cos(turn + a), s = sin(turn + a), line = []; for (let t = -22; t <= 22.001; t += STEP) line.push([c * t, s * t]); return line; });
  streets.push(Array.from({length: 348}, (_, k) => { const a = k / 347 * 2 * PI; return [cos(a) * RING, sin(a) * RING]; }));
  const road = streets.flat(), fits = (x, y) => !lots.some(([u, v]) => max(abs(u - x), abs(v - y)) < 3.35) && !road.some(([u, v]) => max(abs(u - x), abs(v - y)) < 2.2);
  // Ring by ring, and in each first where the corners between two streets are, then on from there to both sides.
  for (const [far, many] of [[turn ? 4.75 : 4.5, 4], [RING + 3.1, 40], [RING + 6.7, 56], [RING + 10.3, 72]]) {
    const first = turn + PI / 4, all = Array.from({length: many}, (_, k) => { const q = k % 4, n = floor(k / 4), side = n % 2 ? 1 : -1; return first + q * PI / 2 + side * Math.ceil(n / 2) * (PI / 2) / (many / 4); });
    for (const a of all) {
      if (lots.length === LOTS) break;
      const d = many === 4 && !turn ? far : far + (r() - .5) * .3, x = cos(a) * d, y = sin(a) * d;
      if (fits(x, y)) lots.push([x, y]);
    }
  }
  return {streets, lots};
}

// In the middle of every square lies a gear of brass, `x` and `y` tiles from it: 2 is brass, 1 dark bronze and 0 stone. Below 0 it's outside.
export function gear(x, y) {
  const d = hypot(x, y), tooth = ((Math.atan2(y, x) / PI * 5) % 1 + 1) % 1 < .5;
  if (d > HUB) return -1;
  if (d > HUB - .18) return 2;
  if (d > HUB - .5) return 0;
  return d < .5 ? 1 : d < (tooth ? 1.45 : 1.08) ? 2 : 1;
}
