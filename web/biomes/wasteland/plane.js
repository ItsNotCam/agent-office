// What flies over the wasteland: an old warship of the sea, torn out of the water and hung between four rotors in cages of steel. Whoever steers it sits before the bridge, behind a turret.
// What its parts mean is told in ../meadow/plane.js.
import {body, frame} from './ship.js';

const {PI, abs, cos, floor, max, sin, sqrt, tan} = Math;
const ROUND = 2, RING = .4, HIGH = -.3, ROTORS = [-5.4, 3.2], OUT = 5.4;  // how wide a cage is from its middle, how thick, how high up, and where they are along the ship and to either side
// A cage from above: half a ring to the front of its middle and half a ring to the back.
const ring = (at, way) => {
  const inner = ROUND - RING, arc = (r, v) => sqrt(max(0, r * r - v * v));
  return {wing: [-1, -.9, -.7, -.4, 0, .4, .7, .9, 1].map(k => k * ROUND).map(v => { const [a, b] = [way * arc(inner, v), way * arc(ROUND, v)].sort((p, q) => p - q); return [OUT + v, at + a - .06, at + b + .06, HIGH, .5]; }), both: true, ink: 'steel'};
};
// Four blades, turned this far. Each pair is one strip through the middle, as wide across as it takes at that slant.
const blades = (at, turn) => [turn, turn + PI / 2].map(a => {
  const r = ROUND - RING - .1, half = .24, [c, s] = [cos(a), sin(a)];
  if (abs(c) < .1) return {wing: [[OUT - half, at - r, at + r, HIGH, .12], [OUT + half, at - r, at + r, HIGH, .12]], both: true, ink: 'blade'};
  const end = r * abs(c), strip = v => [OUT + v, at + v * tan(a) - half / abs(c), at + v * tan(a) + half / abs(c), HIGH, .12];
  return {wing: [strip(-end), strip(end)], both: true, ink: 'blade'};
});
// Low and broad, with two long guns.
const turret = (u, w, way) => [
  {box: [[u - 1, u + 1], [-1.05, 1.05], [w, w + .9]], ink: 'plate'}, {box: [[u - .7, u + .5], [-.75, .75], [w + .9, w + 1.25]], ink: 'hull'},
  {box: [[u + way, u + way * 2.7].sort((a, b) => a - b), [.3, .55], [w + .35, w + .6]], both: true, ink: 'dark'},
];
// What years of sand, fire and rain did to it: long plates that differ a little, with seams between them, now and then a rusty one, rust that runs down from the deck, and soot behind the funnel.
// And there are portholes along its sides, a few of them lit.
const dice = (...at) => { const n = sin(at.reduce((sum, v, k) => sum + v * [127.1, 311.7, 74.7][k], 0)) * 43758.5; return n - floor(n); };
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), RUST = [118, 68, 44], DEEP = [70, 42, 34], SOOT = [34, 30, 32], PALE = [150, 146, 134], LIT = [235, 169, 59, 1], DOT = 1 / 5.6;
function wear(ink, u, v, w, side) {
  const own = ink.slice(0, 3), flat = side === 0, hull = !flat && side < 3 && w < 1.1 && abs(v) < 2.7, LONG = 3.4, row = floor((flat ? v + 9 : w + 9) / 1.6), along = u / LONG + (row % 2) * .5, plate = floor(along), luck = dice(plate, row, flat ? 0 : 1);
  if (hull && w > .1 && w < .1 + DOT * 2 && u > -8 && u < 5.6) { const n = floor(u / 1.1); if (u - n * 1.1 < DOT * 2) return dice(n, side) < .35 ? LIT : SOOT; }
  let c = own.map(x => x * (.93 + luck * .14));
  if (hull && luck > .82) c = mix(c, RUST, .55);
  if ((hull || flat) && side < 3 && (along - plate) * LONG < DOT) c = mix(c, SOOT, .35);
  if (hull && w > .95 - dice(floor(u / DOT / 2), side) ** 3 * 2.6) c = mix(c, RUST, .55);
  if (flat && u < -5.4 && dice(floor(u / DOT), floor(v / DOT)) < .35) c = mix(c, SOOT, .45);
  const dot = dice(floor(u / DOT / 2), floor(v / DOT / 2), floor(w / DOT / 2));
  return dot > .97 ? mix(c, PALE, .3) : dot < .05 ? mix(c, DEEP, .5) : c;
}
export default {
  called: 'flying warship', large: 2, wear, solid: {body, frame},
  ink: {
    hull: [94, 95, 93], plate: [128, 125, 115], steel: [78, 72, 66], dark: [44, 40, 42], keel: [106, 50, 36], rust: [122, 72, 46], deck: [100, 86, 66], sand: [139, 122, 88], blade: [58, 52, 50], glass: [235, 169, 59, 1], soot: [36, 31, 34],
    pane: [92, 112, 118], cap: [72, 66, 58], scarf: [112, 54, 38], tail: [226, 200, 140, 1],
  },
  parts: [
    // The hull, sharp at the bow and square at the stern: grey, with patches of rust, and red-brown below
    {tube: [[-9.4, 1.7, 1.6, -.4], [-7.4, 2.2, 1.9, -.5], [-5.6, 2.5, 2, -.55], [-2.6, 2.6, 2.05, -.55], [1.4, 2.6, 2.05, -.55], [3, 2.35, 2, -.5], [5.6, 1.7, 1.9, -.3], [7.8, .9, 1.7, 0], [9.8, .1, 1.2, .5]], ink: ['hull', 'rust', 'hull', 'hull', 'rust', 'hull', 'hull', 'hull']},
    {tube: [[-9, 1, .8, -1.8], [-5, 1.9, 1.1, -2], [2.4, 1.9, 1.1, -2], [6, 1, 1, -1.5], [8.4, .2, .6, -.8]], ink: 'keel'},
    // The deck
    {wing: [[0, -9.2, 9, 1.35, .16], [.7, -9.2, 8, 1.35, .16], [1.5, -9, 6, 1.35, .16], [2.3, -7, 2.8, 1.35, .16]], both: true, ink: 'deck'},
    // A turret at the bow, low enough to see over, and one at the stern
    ...turret(5, 1.4, 1), ...turret(-7.25, 1.4, -1),
    // The bridge behind the pilot, in steps, with lit windows all round its top and a mast on it
    {box: [[-6.4, -2.2], [-1.9, 1.9], [1.4, 2.9]], ink: 'hull'}, {box: [[-4.9, -2.4], [-1.5, 1.5], [2.9, 4.1]], ink: 'plate'}, {box: [[-4.7, -2.5], [-1.3, 1.3], [4.1, 4.7]], ink: 'glass'},
    {box: [[-5, -2.2], [-1.6, 1.6], [4.7, 5.2]], ink: 'steel'},
    // A mast of girders with yards across it, and a dish that no longer turns
    ...[-.45, .45].map(v => ({box: [[-4.2, -4], [v - .1, v + .1], [5.2, 6.3]], ink: 'dark'})), {box: [[-4.2, -4], [-.45, .45], [5.6, 5.8]], ink: 'dark'}, {box: [[-4.2, -4], [-1.3, 1.3], [6.2, 6.4]], ink: 'dark'}, {box: [[-4.2, -4], [-.1, .1], [6.3, 6.95]], ink: 'dark'},
    {box: [[-3.3, -2.6], [-.9, .9], [5.5, 5.9]], ink: 'rust'}, {box: [[-3.1, -2.9], [-.1, .1], [5.2, 5.5]], ink: 'dark'},
    // Rails along the deck, crates on it, and sandbags beside the pilot
    ...[-8.4, -7, -5.8, 1.6, 2.8].map(u => ({box: [[u, u + .18], [u < -6 ? 1.75 : 2.2, u < -6 ? 1.95 : 2.4], [1.4, 2.1]], both: true, ink: 'dark'})), {box: [[1.6, 3], [2.2, 2.4], [2, 2.18]], both: true, ink: 'steel'}, {box: [[-8.4, -5.7], [1.95, 2.15], [2, 2.18]], both: true, ink: 'steel'},
    {box: [[1.7, 2.7], [-1.7, -.5], [1.4, 2.2]], ink: 'rust'}, {box: [[1.8, 2.4], [.5, 1.2], [1.4, 1.95]], ink: 'deck'}, {box: [[2.5, 3], [.9, 1.5], [1.4, 1.75]], ink: 'keel'},
    {box: [[-1.9, -.2], [1.6, 2.1], [1.4, 1.8]], both: true, ink: 'sand'},
    // Plates welded on, and an anchor on its chain
    ...[[-3.6, -2.2], [.2, 1.5]].map(([a, b]) => ({box: [[a, b], [a > 4 ? 1.75 : 2.5, a > 4 ? 1.95 : 2.7], [-.9, .3]], both: true, ink: 'plate'})),
    {box: [[7.2, 7.4], [.5, .7], [-2.5, -.6]], ink: 'dark'}, {box: [[6.9, 7.7], [.45, .75], [-2.8, -2.5]], ink: 'dark'},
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
