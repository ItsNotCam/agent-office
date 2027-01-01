// The five kinds of settlement in the overgrown city. Each is known for one great building that people moved into, stands on a square plot at the back of a block, and has the houses of the chats
// in rows along the two streets in front of it.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';

const {SQRT1_2, abs, floor, max} = Math;
export const NAMES = ['zone', 'mall', 'campus', 'hospital', 'hotel'];
const STREET = 2.6, HOUSE = 2.9, HOMES = 12;  // tiles between the great building and the houses, and from one house to the next
const SIZES = [[0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [2, 4]];  // which size the great building has, and how many rows of houses there are
const plans = new Map();
// How one is laid out, in tiles from its middle: `half` is how far its streets are, and `spots` where houses go, the first row first.
export function layout(kind, size) {
  const id = `${kind}${size}`;
  if (plans.has(id)) return plans.get(id);
  const [n, rows] = SIZES[size], name = `og-m-${kind}${n}`, [, , w, , , up] = WHERE[name], long = w / 32, side = long + STREET + rows * HOUSE, half = side / 2, spots = [];
  for (let r = 0; r < rows; r++) {
    const d = long + STREET + (r + .5) * HOUSE - half;
    spots.push([d, d, r]);
    for (let k = 1; d - k * HOUSE > -half + 1.1; k++) spots.push([d - k * HOUSE, d, r], [d, d - k * HOUSE, r]);
  }
  const plan = {name, long, half, spots, up, big: long / 2 - half, street: long - half + STREET / 2};
  return plans.set(id, plan), plan;
}
const grown = kind => k => { const n = SIZES.findIndex((_, i) => layout(kind, i).spots.length >= k); return n < 0 ? SIZES.length - 1 : n; };
const REST = ['tree0', 'tree3', 'tent', 'beds', 'stall', 'copse1', 'tree1', 'box1', 'bloom0', 'watch', 'straw1', 'crates'];

const settlement = kind => ({
  often: 1,
  towns: {hut: false, grown: grown(kind), plan: (key, r, most, size) => { const {half, up, big} = layout(kind, size); return {streets: [[], [], []], lots: [], ext: (half + .7) / SQRT1_2, up: up - big * 16 + 10}; }},
  map: {town({stand, ground}, c, {looks}) {
    const {name, spots, big, street, up, half} = layout(kind, c.size), roll = (p, k) => dice(`${c.key} ${p} ${k}`), from = floor(dice(`${c.key} homes`) * HOMES);
    const put = (what, x, y, more) => stand(`og-m-${what}`, c.x + x, c.y + y, ground, {order: c.x + c.y + x + y, ...more});
    // It may be turned to either side, and so may each of the houses: nobody has built here by a ruler.
    put(name.slice(5, -1) + (+name.slice(-1) + floor(roll('great', 'way') * 3) * 3), big, big);
    const all = [...spots].sort((p, q) => p[2] - q[2] || roll(p, 'at') - roll(q, 'at'));
    looks.forEach((look, i) => { const [x, y] = all[i % all.length], off = floor(i / all.length); put(`home${(from + i * 5) % HOMES + floor(roll(i, 'way') * 3) * HOMES}-${look}`, x + off * .5, y + off * .5); });
    // Where nobody lives yet there's a garden, a tent or a stall, and in the street what's been left there.
    all.slice(looks.length).forEach(([x, y], i) => { put(REST[floor(roll(i, 'rest') * REST.length)], x - .5, y - .4), put(REST[floor(roll(i, 'more') * REST.length)], x + .7, y + .6); });
    for (const [what, a, b] of [['fire', street, street], ['car0', street, -half * .5], ['barrels', -half * .3, street + .5], ['bags', street + .4, big]]) put(what, a, b);
    return {top: up - big * 16, hut: [c.x + street, c.y + street - 1.4, ground]};
  }},
});
export const kinds = Object.fromEntries(NAMES.map(name => [name, settlement(name)]));
// Whether a spot is within `more` tiles of the plot of a settlement.
export const within = (c, x, y, more = 0) => max(abs(x - c.x), abs(y - c.y)) < layout(c.kind, c.size).half + more;
