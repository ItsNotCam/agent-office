// What flies elsewhere swims here: a small submarine of brass with bands of riveted iron, a great round window in front, two searchlights and a screw. Whoever steers it sits in the open and
// wears a diver's helmet. How these parts work is said in ../meadow/plane.js.
const HULL = [[-7, .5, .5, .1], [-6.2, .95, .95, .1], [-4.6, 1.75, 1.75, .05], [-4, 2, 2, 0], [-2.4, 2.5, 2.5, 0], [2, 2.74, 2.74, 0], [2.6, 2.72, 2.72, 0], [3.9, 2.6, 2.6, 0], [4.7, 2.4, 2.4, 0], [5.6, 2.15, 2.15, 0]];
// Rivets round a band, `n` of them on this side, at `u` and so far from the middle.
const rivets = (u, r, n) => Array.from({length: n}, (_, k) => { const a = (k + .5) / n * Math.PI - Math.PI / 2, [v, w] = [Math.cos(a) * r, Math.sin(a) * r]; return {box: [[u - .13, u + .13], [v - .13, v + .13], [w - .13, w + .13]], both: true, ink: 'rivet'}; });
export default {
  called: 'submarine',
  ink: {
    brass: [222, 158, 72], copper: [186, 104, 62], iron: [54, 76, 84], rivet: [246, 206, 128], glass: [168, 246, 232, 1], lamp: [255, 240, 196, 1], port: [255, 214, 132, 1],
    steel: [178, 124, 54],  // the frame of its window, and round the dials
    skin: [214, 150, 70], cap: [240, 184, 92], scarf: [70, 100, 108], pane: [150, 226, 220], wood: [48, 68, 74],  // the helmet, its hose, and the panel
  },
  parts: [
    {tube: HULL, ink: ['iron', 'iron', 'iron', 'brass', 'brass', 'iron', 'brass', 'iron', 'brass']},
    ...rivets(2.3, 2.74, 6), ...rivets(4.3, 2.5, 6), ...rivets(-4.3, 1.9, 5),
    // The window: a ring of brass, and glass that bulges out of it with the light on inside
    {tube: [[5.4, 2.1, 2.1, 0], [5.6, 2.45, 2.45, 0], [6.2, 2.45, 2.45, 0], [6.4, 2.05, 2.05, 0]], ink: ['brass', 'rivet', 'brass']},
    {tube: [[6.2, 1.95, 1.95, 0], [6.9, 1.7, 1.7, 0], [7.5, 1.15, 1.15, 0], [7.8, .3, .3, 0]], ink: 'glass'},
    // Small windows along its sides
    ...[-2.6, -.8, 1].flatMap((u, k) => [{box: [[u - .62, u + .62], [2.1, 2.66 + k * .07], [-.2, 1.04]], both: true, ink: 'iron'}, {box: [[u - .36, u + .36], [2.2, 2.78 + k * .07], [.06, .78]], both: true, ink: 'port'}]),
    // Tanks of air under it, and the runners it stands on
    {tube: [[-4.4, .2, .2, -2.1], [-3.8, .72, .72, -2.1], [2.6, .72, .72, -2.1], [3.3, .2, .2, -2.1]], v: 2.15, both: true, ink: 'copper'},
    {box: [[-2.6, -2.1], [1.5, 1.9], [-3.9, -2]], both: true, ink: 'iron'}, {box: [[1.4, 1.9], [1.5, 1.9], [-3.9, -2]], both: true, ink: 'iron'},
    {tube: [[-4.2, .22, .22, -3.9], [-3.6, .3, .3, -4], [3.4, .3, .3, -4], [4.4, .22, .22, -3.5]], v: 1.7, both: true, ink: 'iron'},
    // A searchlight at each side, on an arm
    {box: [[3.1, 3.6], [2.2, 3.5], [.9, 1.3]], both: true, ink: 'iron'},
    {tube: [[2.4, .3, .3, 1.2], [2.9, .62, .62, 1.2], [4.3, .86, .86, 1.2]], v: 3.7, both: true, ink: ['iron', 'brass']},
    {tube: [[4.3, .7, .7, 1.2], [4.6, .5, .5, 1.2], [4.7, .1, .1, 1.2]], v: 3.7, both: true, ink: 'lamp'},
    // What it's steered with
    {wing: [[2.3, .2, 2.4, -.5, .34], [4.4, .5, 2, -.5, .26], [5.3, .8, 1.5, -.5, .2]], both: true, ink: ['copper', 'brass']},
    {wing: [[.6, -6.9, -4.4, .1, .3], [2.7, -7.1, -5.6, .1, .24], [3.3, -7, -6.2, .1, .2]], both: true, ink: ['copper', 'brass']},
    {fin: [[.6, -6.9, -4.2, .26], [2.8, -7.2, -5.6, .22], [3.6, -7.1, -6.3, .18]], ink: ['copper', 'brass']},
    {fin: [[-3, -7.1, -5.8, .2], [-2.2, -7.1, -5.3, .24], [-.6, -6.9, -4.4, .26]], ink: ['brass', 'copper']},
    {box: [[-7.2, -6.8], [-.18, .18], [3.6, 4]], ink: 'tail'},
  ],
  frames: [], propellers: [{at: [-7.7, 0, .1], blades: 4, blade: [[.2, .2, .16], [.9, .5, .14], [1.7, .62, .1], [2.2, .3, .06]], ink: ['rivet', 'brass', 'brass']}],
};
