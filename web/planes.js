// What the plane looks like, for each biome. This is the only place to change it: the map carves its pictures from these parts, see plane.js, and the ride builds
// it in 3D from the same ones, see cockpit.js.
//
// To give a biome a plane of its own, add it to PLANES under the biome's name, see biomes.js. It can start from another one, here in blue and with floats:
//   archipelago: {...RED, ink: {red: [60, 120, 180]}, parts: [...RED.parts, {tube: [[-5, .3, .3, -4], [0, .9, .7, -4], [6, .2, .2, -3.6]], v: 2.7, both: true, ink: 'cream'}]},
//
// Everything is counted from the middle of the plane in sixteenths of a tile: u to the front, v to the right and w up. A part is one of these:
//   tube: something round that lies along the plane, as rings from back to front: [u, half as wide, half as high, w of its middle]. `v` is how far to the right it is.
//   wing: something flat, as strips from the middle out: [v, u of its back, u of its front, w, how thick].
//   fin:  something upright, as strips from the bottom up: [w, u of its back, u of its front, how thick]. `v` is how far to the right it is.
//   box:  [u from, u to], [v from, v to], [w from, w to].
// `ink` is a colour by its name, or a list with one for each piece between two rings or strips. With `both` there's the same on the left. What's later in the list covers what's before.
// The first part has to be the body, as the cockpit is cut out of that around u = -1, where it should be at least 2.5 wide. The pilot, the windscreen and the dials come by themselves.
// Wings may reach to v = 7.5, as that's what it keeps clear of the houses, see WING in flight.js.

// Colours that every plane has. One of its own goes in its `ink`, also to change one of these. With a fourth number, 1, it glows.
const INK = {
  red: [200, 66, 54], cream: [236, 226, 200], dark: [46, 48, 62], steel: [170, 176, 190], wood: [150, 98, 60], tire: [36, 36, 46], yellow: [246, 200, 92],
  pane: [150, 190, 210], skin: [226, 178, 140], cap: [112, 70, 44], scarf: [246, 200, 92],  // the windscreen, and the pilot. The edge of the cockpit is like the cap, and its panel is wood
  port: [255, 84, 66, 1], starboard: [90, 240, 150, 1], tail: [255, 246, 214, 1],           // its lights
};

const RED = {
  parts: [
    {tube: [[-7.8, .35, .45, .7], [-5, .95, 1.05, .4], [-2.2, 1.5, 1.6, .1], [1.4, 1.65, 1.75, 0], [4.4, 1.6, 1.65, 0], [6.5, 1.35, 1.4, 0], [7, .95, 1, 0]], ink: ['red', 'red', 'red', 'red', 'cream', 'dark'], stripe: 'cream'},  // a stripe goes along its sides
    {tube: [[7, .8, .8, 0], [7.6, .6, .6, 0], [8.1, .1, .1, 0]], ink: 'steel'},
    {wing: [[.9, -1.8, 2.7, -1, .5], [3, -1.6, 2.5, -.8, .42], [5.4, -1.2, 2.1, -.56, .34], [6.8, -.7, 1.7, -.42, .26], [7.4, 0, 1, -.36, .18]], both: true, ink: ['cream', 'cream', 'red', 'red']},
    {box: [[.2, .9], [7.15, 7.65], [-.56, -.1]], ink: 'starboard'},
    {box: [[.2, .9], [-7.65, -7.15], [-.56, -.1]], ink: 'port'},
    {wing: [[.2, -8, -5.8, .85, .28], [2.2, -7.9, -6.3, .85, .28], [3, -7.6, -6.8, .85, .28]], both: true, ink: ['cream', 'red']},
    {fin: [[.9, -8, -5.4, .24], [2.6, -8.3, -6.4, .2], [3.9, -8.2, -7.1, .16]], ink: ['cream', 'red']},
    {box: [[-8.5, -8.1], [-.15, .15], [1.1, 1.5]], ink: 'tail'},
    // Its wheels, each on a leg and under a cover
    {box: [[1.1, 1.8], [2.54, 2.86], [-2.6, -.83]], both: true, ink: 'steel'},
    {box: [[1.1, 1.9], [2.38, 3.02], [-4.2, -3.6]], both: true, ink: 'tire'},
    {tube: [[-.5, .16, .25, -3.1], [.2, .43, .7, -3.1], [1.6, .53, .85, -3.1], [2.8, .34, .55, -3.1], [3.4, .09, .15, -3.1]], v: 2.7, both: true, ink: 'red'},
  ],
  // `at` is what each turns round, as [u, v, w], and every blade is strips from there out: [how far out, half as wide, half as thick]
  propellers: [{at: [7.45, 0, 0], blades: 2, blade: [[.4, .16, .12], [1.4, .34, .1], [2.8, .32, .06], [3.4, .14, .04]], ink: ['wood', 'wood', 'yellow']}],
};

export const PLANES = {meadow: RED};
// The one that flies over a biome. Those without their own have the first.
export const planeOf = biome => PLANES[biome] ?? PLANES.meadow;

// ---------- for whoever draws them ----------

export const colours = plane => ({...INK, ...plane.ink});
export const inked = (part, n) => Array.isArray(part.ink) ? part.ink[Math.min(n, part.ink.length - 1)] : part.ink;  // the name of its colour on piece `n`
// What a part is like in between two of its rings or strips, by the first number of those, as [which piece, the other numbers]. Null past its ends.
export function between(list, at) {
  if (!(at >= list[0][0] && at <= list.at(-1)[0])) return null;
  const n = Math.max(1, list.findIndex(r => r[0] >= at)), [a, b] = [list[n - 1], list[n]], f = (at - a[0]) / (b[0] - a[0]);
  return [n - 1, a.slice(1).map((v, k) => v + (b[k + 1] - v) * f)];
}
// How far its body reaches to the side and up, and where its middle is, at `u`.
export const body = (plane, u) => between(plane.parts[0].tube, u)[1];
// How much higher the pilot sits than in the first plane, whose body is that high there.
export const seated = plane => { const [, tall, mid] = body(plane, -.9); return mid + tall - 1.72; };
// How far out its wings go.
export const span = plane => Math.max(...plane.parts.flatMap(p => p.wing ? p.wing.map(r => r[0]) : [1]));
