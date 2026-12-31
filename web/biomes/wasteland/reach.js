// How far what stands in the wasteland reaches, for whoever flies over it: whatever is higher than a shack, as the shapes of shapes.js are. tests/test_wasteland.py holds the two against each other.
const {ceil} = Math;
export const DECK = 54, HALF = [142, 134, 52];  // how high the motorway's road is under, in sixteenths of a tile, and how far each length of it reaches from its middle
// The squares that each takes: where the middle of one is from where it stands, how far that reaches to every side, and how high, all in tiles.
const one = (r, tall, x = 0, y = 0) => [[x, y, r, tall]], row = (from, to, r, tall, slant = 0) => { const n = ceil((to - from) / r / 1.6); return Array.from({length: n + 1}, (_, k) => { const x = from + (to - from) * k / n; return [x, x * slant, r, tall]; }); };
const REACH = {
  deck: HALF.map(half => row(-half / 16, half / 16, 1.5, 5.8)),
  tower: [[1.9, 9.5], [2.7, 8.6], [2.9, 8.7], [2.7, 6.8], [2.6, 6], [2.4, 7.3], [3, 2.5], [3, 3.4]].map(([r, tall]) => one(r, tall)),
  ruin: [[2.3, 3.5], [2.5, 2.5], [2.5, 3.9], [2.5, 2.4], [2.7, 3.4], [2.5, 2.6], [2.5, 4.3], [2.3, 4.8]].map(([r, tall]) => one(r, tall)),
  dish: [one(3.2, 8.4, .4, .9)], tank: [one(1.4, 6.5)], mast: [one(1.8, 8.2)], pylon: [one(1.4, 5.8)], crag: [one(4.3, 7)], ridge: [row(-3.6, 3.2, 1.9, 2.8, -.26)],
  plane: [[[0, 4, 2.4, 2.2], [0, 0, 2.4, 2.2], [1, -3.5, 1.7, 2.2], [2, -6, 1.4, 4.4]]],
};
// What stands at x, y by that name, as `map.tall` says it, or nothing if it's low.
export const reach = (name, x, y) => { const [, what, n] = /^(?:ws-m-)?([a-z]+)(\d*)/.exec(name); return (REACH[what]?.[+n] ?? []).map(([u, v, r, tall]) => ({x: x + u, y: y + v, r, tall, name})); };
