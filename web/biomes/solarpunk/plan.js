// How a garden city is laid out under its dome: a square with a fountain, rings of houses round it, a ring of water between the first two, paths that
// wind out between the houses, and lakes and orchards near the glass. The map, the view from a train and the tests all take it from here.
import {far} from '../../dice.js';
import {hills, rng} from '../../ground.js';

const TURN = 2 * Math.PI, STEPS = .16;
export const RINGS = [[4.3, 6], [8.9, 12], [13.4, 18], [17.8, 24]];  // how far out each ring of houses is, and how many it has room for
export const MOAT = 6.55, WALK = 11.15;  // how far out the ring of water is, and the path round the city
const PLOT = 1.9;  // how far a building with what's round it reaches from its middle, in tiles

// Everything about one city turns a little further round the further out it is, so that nothing is a straight spoke.
function swirl(key) {
  const r = rng(`garden ${key}`), first = r() * TURN, bend = .5 + r() * .35, way = r() < .5 ? -1 : 1;
  return {first, at: d => first + way * bend * Math.sin(d * .13)};
}
// The streets and building plots of a city, see `towns` in docs/BIOMES.md.
export function plan(key, r, LOTS) {
  const {at} = swirl(key), lots = [], streets = [], ring = [];
  for (const [d, many] of RINGS) {
    const order = Array.from({length: many}, (_, k) => k).sort((a, b) => a * 5 % many - b * 5 % many), half = d === RINGS[1][0] || d === RINGS[3][0] ? .5 : 0;  // a gap in every ring is where a path goes through
    for (const k of order) {
      if (lots.length === LOTS) break;
      const a = at(d) + (k + half) / many * TURN + (r() - .5) * .05, out = d + (r() - .5) * .5;
      lots.push([Math.cos(a) * out, Math.sin(a) * out]);
    }
  }
  for (const gap of [1 / 12, 3 / 12]) {  // from one side to the other, over the square in the middle
    const line = [];
    for (let t = -22; t <= 22; t += STEPS) { const a = at(Math.abs(t)) + (gap + (t < 0 ? .5 : 0)) * TURN, d = Math.abs(t); line.push([Math.cos(a) * d, Math.sin(a) * d]); }
    streets.push(line);
  }
  const p = r() * 6;
  for (let t = 0; t <= TURN; t += .013) { const d = WALK + Math.sin(t * 3 + p) * .16; ring.push([Math.cos(t) * d, Math.sin(t) * d]); }
  return {streets: [...streets, ring], lots};
}

// ---------- what's round the houses ----------

const lakes = hills('garden lakes', 4.6), shores = hills('garden shores', 1.7);
// Tells for a spot in tiles from the middle of a city how deep the water is there, below 0 on land. `ext` is how far out its houses are, `R` how far its wall is,
// `houses` where they stand, and `keep(x, y)` how far it is to whatever else has to stay dry.
export function water({x: cx, y: cy, key, R, ext}, houses, keep) {
  const {at} = swirl(key ?? 'center'), near = houses.map(([x, y]) => [x - cx, y - cy]);
  return (x, y) => {
    const d = Math.hypot(x, y), rough = shores(x + cx, y + cy) - .5, a = Math.atan2(y, x);
    let deep = -9;
    if (ext > 7) {
      deep = .62 + rough * .7 - Math.abs(d - MOAT);
      // Streams run from it out to the lakes, through two gaps between the houses.
      if (d > MOAT) for (const gap of [2 / 12, 8 / 12]) {
        const off = ((a - at(d) - gap * TURN + 9 * Math.PI) % TURN + TURN) % TURN - Math.PI;
        deep = Math.max(deep, .42 + rough * .4 - Math.abs(off) * d);
      }
    } else deep = .55 + rough * .8 - Math.abs(d - (key === null ? 4.7 : ext + 2.6));  // a small city has it all round
    if (d > ext + 1.4) deep = Math.max(deep, (lakes(x + cx, y + cy) - .54) * 9 + rough);
    let house = 99;
    for (const [u, v] of near) house = Math.min(house, Math.max(Math.abs(u - x), Math.abs(v - y)));
    return Math.min(deep, house - PLOT, R - 1.5 - d, keep(x + cx, y + cy));
  };
}
// The orchards, beds and flower meadows between them: 0 is lawn, 1 long grass, 2 flowers and 3 rows of vegetables.
const tone = hills('garden tone', 3.1), beds = hills('garden beds', 2.6);
export const growing = (x, y) => { const b = beds(x, y); return b > .66 ? 3 : b < .3 ? 2 : tone(x, y) > .56 ? 1 : 0; };
export {far};
