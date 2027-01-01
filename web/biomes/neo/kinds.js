// The five kinds of town on the islands. Each is known for one great place, which stands on a square plot at the back, and has the houses of the chats in rows along the two streets in front of it. Between
// them a lane goes down to the beach, where there's a pier if the water is deep enough.
import {WHERE} from '../../atlas.js';
import {dice} from '../../dice.js';
import {even} from '../../railway.js';

const {SQRT1_2, SQRT2, abs, floor, max} = Math;
export const NAMES = ['harbour', 'lagoon', 'temple', 'fort', 'hilltown'];
const STREET = 2.6, HOUSE = 2.9;  // tiles between the great place and the houses, and from one house to the next
const SIZES = [[0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [2, 4]];  // which size the great place has, and how many rows of houses there are
const plans = new Map();
// How one is laid out, in tiles from its middle: `half` is how far its plot goes, `street` where its two streets are, and `spots` where houses go, the first row first.
export function layout(kind, size) {
  const id = `${kind}${size}`;
  if (plans.has(id)) return plans.get(id);
  const [n, rows] = SIZES[size], name = `neo-m-${kind}${n}`, [, , w, , , up] = WHERE[name], long = w / 32, half = (long + STREET + rows * HOUSE) / 2, spots = [];
  for (let r = 0; r < rows; r++) {
    const d = long + STREET + (r + .5) * HOUSE - half;
    for (let k = 1; d - k * HOUSE > -half + 1.1; k++) spots.push([d - k * HOUSE, d, r], [d, d - k * HOUSE, r]);  // where the two rows would meet is the lane
  }
  const plan = {name, long, half, spots, up, big: long / 2 - half, street: long - half + STREET / 2};
  return plans.set(id, plan), plan;
}
const grown = kind => k => { const n = SIZES.findIndex((_, i) => layout(kind, i).spots.length >= k); return n < 0 ? SIZES.length - 1 : n; };
const WHITE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], WOOD = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const HOMES = {harbour: [...WHITE, 13, 18, 22], lagoon: [...WOOD, 2, 7], temple: WOOD, fort: [...WOOD, ...WHITE], hilltown: WHITE};
const REST = ['palm0', 'mango', 'flame', 'banana', 'bamboo', 'bar', 'fruit', 'fish', 'patch', 'well', 'hammock', 'palm4', 'screw', 'fan'], SMALL = ['flowers', 'hibiscus', 'marigold', 'pots', 'crates', 'scooter', 'bench', 'fern', 'palm3', 'rack'];

const town = kind => ({
  often: 1,
  towns: {
    hut: false, grown: grown(kind),
    plan: (key, r, most, size) => {
      const {half, up, big, street} = layout(kind, size), ext = (half + .9) / SQRT1_2, far = ext + 4;
      return {streets: [even([[-far, street], [street, street], [street, -far]], .16, false), even([[street, street], [far * SQRT1_2, far * SQRT1_2]], .16, false), []], lots: [], ext, up: up - big * 16 + 10};
    },
  },
  map: {town({stand, ground}, c, {looks}) {
    const {name, spots, big, street, up, half} = layout(kind, c.size), roll = (p, k) => dice(`${c.key} ${p} ${k}`), homes = HOMES[kind], from = floor(roll('homes', 0) * homes.length);
    const put = (what, x, y, more) => stand(`neo-m-${what}`, c.x + x, c.y + y, ground, {order: c.x + c.y + x + y, ...more});
    put(name.slice('neo-m-'.length), big, big);
    const all = [...spots].sort((p, q) => p[2] - q[2] || roll(p, 'at') - roll(q, 'at'));
    looks.forEach((look, i) => { const [x, y] = all[i % all.length], off = floor(i / all.length); put(`home${homes[(from + i * 7) % homes.length]}-${look}`, x + off * .5, y + off * .5); });
    // Where nobody lives yet there's a garden, a stall or a well.
    all.slice(looks.length).forEach(([x, y], i) => { put(REST[floor(roll(i, 'rest') * REST.length)], x - .5, y - .5), put(SMALL[floor(roll(i, 'more') * SMALL.length)], x + .7, y + .6); });
    // Torches by the lane, palms at the ends of the streets, and flowers by the way in to the great place.
    for (let d = street + 1.5; d < half + .5; d += 2.2) put('torch', d + .8, d - .8), put('torch', d - .8, d + .8);
    for (const [what, a, b] of [['palm0', -half + .2, street + 1], ['palm4', street + 1, -half + .2], ['flowers', street - 1.05, street - 1.6], ['hibiscus', street - 1.6, street - 1.05]]) put(what, a, b);
    return {top: up - big * 16, hut: [c.x + street, c.y + street - 1.4, ground]};
  }},
});
export const kinds = Object.fromEntries(NAMES.map(name => [name, town(name)]));
// Whether a spot is within `more` tiles of the plot of a town, or on the lane down from it.
export const within = (c, x, y, more = 0) => { const {half} = layout(c.kind, c.size), a = x - c.x, b = y - c.y; return max(abs(a), abs(b)) < half + more || a + b > 0 && a + b < (half + 5) * 2 && abs(a - b) < SQRT2 * (1 + more); };
