// The first plane: a small red one with cream wings and an open cockpit. What a plane is made of:
//   called      what the page calls it: "Plane ride", "Ride this plane"
//   large       how many times as large as this one it's drawn on the map. The ride has it as large as its parts say
//   wear        null, or (colour, u, v, w, side) => colour: dents, rust and dirt on it as the map shows it, by where a dot is. `side` is 0 for the top, 1 and 2 for right and left, 3 and 4 for front and back
//   parts       everything but what turns, counted from the middle of the plane in sixteenths of a tile: u to the front, v to the right and w up. Each is one of
//     tube: something round that lies along the plane, as rings from back to front: [u, half as wide, half as high, w of its middle]. `v` is how far to the right it is
//     wing: something flat, as strips from the middle out: [v, u of its back, u of its front, w, how thick]
//     fin:  something upright, as strips from the bottom up: [w, u of its back, u of its front, how thick]. `v` is how far to the right it is
//     box:  [u from, u to], [v from, v to], [w from, w to]
//               With `ink`, a colour by its name, or a list with one for each piece between two rings or strips. With `both` there's the same on the left.
//               What's later in the list covers what's before. The first has to be the body, as the cockpit is cut out of that around u = -1, where it should be
//               at least 2.5 wide. The pilot, the windscreen and the dials come by themselves. Wings may reach to v = 7.5, as that's what it keeps clear of the
//               houses, see WING in flight.js, and nothing may be further than 10 from its middle to the front or back, 9 to a side or 7 up or down
//   propellers  what turns, any number of them, also none
//   frames      what changes all the time, such as a flame: lists of more parts, shown one after the other, twelve a second, or []. They may reach 16 to the back, and have no shadow
//   solid       null, or {body: (mesh, within) => ..., frame: (mesh, n) => ...}: what the ride shows instead of the parts and the frames, for one that needs more detail than parts give. The pilot is up to
//               it, and from `within` all that's before the pilot's eyes
//   ink         colours of its own, or others for the shared ones, see INK in planes.js
// Another biome's can start from this one, here in blue and with floats:
//   {...meadow, ink: {red: [60, 120, 180]}, parts: [...meadow.parts, {tube: [[-5, .3, .3, -4], [0, .9, .7, -4], [6, .2, .2, -3.6]], v: 2.7, both: true, ink: 'cream'}]}
export default {
  called: 'plane', large: 1, wear: null, solid: null, ink: {},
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
  frames: [],
  // `at` is what each turns round, as [u, v, w], and every blade is strips from there out: [how far out, half as wide, half as thick]
  propellers: [{at: [7.45, 0, 0], blades: 2, blade: [[.4, .16, .12], [1.4, .34, .1], [2.8, .32, .06], [3.4, .14, .04]], ink: ['wood', 'wood', 'yellow']}],
};
