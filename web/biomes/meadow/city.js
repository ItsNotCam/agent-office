// A city with streets, parks and a metro. This is what the city you zoom into takes from a biome:
//
//   many, one   the building styles for several chats, whose blocks can be joined, and for a single one. Keys of `looks.styles`.
//   low         six small buildings for the map, from the middle of a city out.
//   center      what the sprites of its data centers begin with: `dc`, `dc-hot`, `dc-up-…`, `dc-roof-…`, `dc-cpu-…` and the like.
//   plots       how buildings are spread over the grid of blocks, for plots.js. A block is [a, b] from the data center's.
//                 near(p, q)          whether two buildings there would be too close: one would hide the other, or its sign
//                 slots(rows)         where a building may stand. More rows must give more room
//                 size(cells, tall)   how large the city is with buildings there, in pixels. The smallest plan wins
//                 out(p)              how far a block is from the data center, which decides between plans of one size
//                 beside: null        or p => the four blocks next to p, the best one first, for a building that's joined onto the one there
//                 keeps: null         a building that has a place keeps it. Or p => whether it may, for a biome whose places are others than they were
//                 frame: null         the grid is as large as the buildings need. Or cells => [first, last] row and column of it
//   ground(s, plan)   lays everything that isn't a chat's building: the ground, what stands there and what moves. Here it's
//                     streets.js with one thing said: the greens with ponds keep the dice they've always had, so they
//                     come up where they did. docs/BIOMES.md says what `s` and `plan` are and what it returns.
//   building    null, or (s, plan, b, usual) => ({roof, sign}), which draws what one chat has, in place of an office building
//   link(s, plan, span)   joins two blocks of one building. Here the floors carry on over the street.
//
// Another biome takes what it likes by name: `{...some(meadow, 'plots building'), ground: streets({lamps: null}), link: myTubes}`, see some.js.
import {floorsOver, streets} from '../../streets.js';

const MANY = ['glass', 'sand', 'brick', 'stone', 'white'];

// Buildings in staggered rows. On screen a block is `a - b` half columns across and `a + b` half rows down.
const COLUMN = 112, ROW = 56, SHAPE = {wide: 1.5, tall: .85};  // both in pixels of the drawing, and how much wider than high the city should be
const across = ([a, b]) => a - b, down = ([a, b]) => a + b, cell = (u, v) => [(u + v) / 2, (v - u) / 2];
const plots = {
  near: (p, q) => Math.abs(across(p) - across(q)) < 2 && Math.abs(down(p) - down(q)) < 3,
  slots: rows => [...Array(rows).keys()].flatMap(row => [...Array(2 * rows + 3).keys()].map(k => k - rows - 1).filter(u => (u + row) % 2 === 0).map(u => cell(u, -3 * row))),
  size(cells, tall) {
    const u = cells.map(across), v = cells.map(down);
    return Math.max(((Math.max(...u) - Math.min(...u) + 2) * COLUMN) / SHAPE[tall ? 'tall' : 'wide'], (Math.max(...v) - Math.min(...v) + 3) * ROW);
  },
  out: p => Math.hypot(across(p) * COLUMN, down(p) * ROW),
  beside: null, frame: null, keeps: null,
};

export default {
  many: MANY, one: ['round', 'facet', 'twist', 'curve', 'fan', ...MANY],
  low: ['low-shops', 'low-flats', 'low-houses', 'low-school', 'low-houses', 'low-depot'],
  center: 'dc',
  plots,
  ground: streets({parks: {dicedAs: {green: 'meadow'}}}),
  building: null, link: floorsOver,
};
