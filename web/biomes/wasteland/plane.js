// What flies over the wasteland: an old warship of the sea, torn out of the water and hung between four rotors in cages of steel. Whoever steers it sits before the bridge, behind a turret.
// What its parts mean is told in ../meadow/plane.js.
const {PI, cos, max, sin, sqrt, tan} = Math;
const ROUND = 2, RING = .4, HIGH = -.3, ROTORS = [-5.4, 3.2], OUT = 5.4;  // how wide a cage is from its middle, how thick, how high up, and where they are along the ship and to either side
// A cage from above: half a ring to the front of its middle and half a ring to the back.
const ring = (at, way) => {
  const inner = ROUND - RING, arc = (r, v) => sqrt(max(0, r * r - v * v));
  return {wing: [-1, -.9, -.7, -.4, 0, .4, .7, .9, 1].map(k => k * ROUND).map(v => { const [a, b] = [way * arc(inner, v), way * arc(ROUND, v)].sort((p, q) => p - q); return [OUT + v, at + a - .06, at + b + .06, HIGH, .5]; }), both: true, ink: 'steel'};
};
// Four blades, turned this far. Each pair is one strip through the middle, as wide across as it takes at that slant.
const blades = (at, turn) => [turn, turn + PI / 2].map(a => {
  const r = ROUND - RING - .1, half = .24, [c, s] = [cos(a), sin(a)];
  if (Math.abs(c) < .1) return {wing: [[OUT - half, at - r, at + r, HIGH, .12], [OUT + half, at - r, at + r, HIGH, .12]], both: true, ink: 'blade'};
  const end = r * Math.abs(c), strip = v => [OUT + v, at + v * tan(a) - half / Math.abs(c), at + v * tan(a) + half / Math.abs(c), HIGH, .12];
  return {wing: [strip(-end), strip(end)], both: true, ink: 'blade'};
});
// Nothing comes out thinner than a sixteenth of a tile on the map, so what's small is left out, and a turret has a single gun.
const turret = (u, w, way) => [
  {box: [[u - 1, u + 1], [-1.1, 1.1], [w, w + 1.1]], ink: 'plate'}, {box: [[u - .7, u + .7], [-.8, .8], [w + 1.1, w + 1.5]], ink: 'hull'},
  {box: [[u + way, u + way * 2.6].sort((a, b) => a - b), [-.2, .2], [w + .3, w + .7]], ink: 'dark'},
];
export default {
  called: 'flying warship', large: 2,
  ink: {
    hull: [94, 95, 93], plate: [128, 125, 115], steel: [78, 72, 66], dark: [44, 40, 42], keel: [106, 50, 36], rust: [122, 72, 46], deck: [100, 86, 66], blade: [58, 52, 50], glass: [235, 169, 59, 1], soot: [36, 31, 34],
    pane: [92, 112, 118], cap: [72, 66, 58], scarf: [112, 54, 38], tail: [226, 200, 140, 1],
  },
  parts: [
    // The hull, sharp at the bow and square at the stern: grey, with patches of rust, and red-brown below
    {tube: [[-9.4, 1.7, 1.6, -.4], [-7.4, 2.2, 1.9, -.5], [-5.6, 2.5, 2, -.55], [-2.6, 2.6, 2.05, -.55], [1.4, 2.6, 2.05, -.55], [3, 2.35, 2, -.5], [5.6, 1.7, 1.9, -.3], [7.8, .9, 1.7, 0], [9.8, .1, 1.2, .5]], ink: ['hull', 'rust', 'hull', 'hull', 'rust', 'hull', 'hull', 'hull']},
    {tube: [[-9, 1, .8, -1.8], [-5, 1.9, 1.1, -2], [2.4, 1.9, 1.1, -2], [6, 1, 1, -1.5], [8.4, .2, .6, -.8]], ink: 'keel'},
    // The deck
    {wing: [[0, -9.2, 9, 1.35, .16], [.7, -9.2, 8, 1.35, .16], [1.5, -9, 6, 1.35, .16], [2.3, -7, 2.8, 1.35, .16]], both: true, ink: 'deck'},
    // A turret at the bow, low enough to see over, and one at the stern
    ...turret(5, 1.4, 1), ...turret(-7.35, 1.4, -1),
    // The bridge behind the pilot, in steps, with lit windows all round its top and a mast on it
    {box: [[-6.4, -2.2], [-1.9, 1.9], [1.4, 2.9]], ink: 'hull'}, {box: [[-4.9, -2.4], [-1.5, 1.5], [2.9, 4.1]], ink: 'plate'}, {box: [[-4.7, -2.5], [-1.3, 1.3], [4.1, 4.7]], ink: 'glass'},
    {box: [[-5, -2.2], [-1.6, 1.6], [4.7, 5.2]], ink: 'steel'}, {box: [[-4.4, -4], [-.2, .2], [5.2, 6.9]], ink: 'dark'},
    // The funnel
    {box: [[-6.4, -5.3], [-.8, .8], [2.9, 4.3]], ink: 'rust'}, {box: [[-6.4, -5.3], [-.8, .8], [4.3, 5]], ink: 'soot'},
    // Four cages on heavy arms
    ...ROTORS.flatMap(u => [{box: [[u - .5, u + .5], [2, OUT + .3], [-1, -.5]], both: true, ink: 'rust'}, ring(u, 1), ring(u, -1), {box: [[u - .35, u + .35], [OUT - .35, OUT + .35], [-.6, .2]], both: true, ink: 'dark'}]),
    // A lamp at its stern
    {box: [[-9.4, -9], [-.2, .2], [.2, .6]], ink: 'tail'},
  ],
  frames: [0, 1, 2, 3].map(k => ROTORS.flatMap((u, n) => blades(u, (n ? -1 : 1) * k * PI / 8))),
  propellers: [],
};
