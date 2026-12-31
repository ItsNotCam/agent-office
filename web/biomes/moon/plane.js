// What flies over the moon: a rocket out of a cartoon, as there's no air to carry wings or for a propeller to push. It's fat and white, with a pointed red nose, three red
// fins, round windows, and a long flame behind it. Its pilot looks out at the top, in a helmet. See biomes/meadow/plane.js for how it's put together.
const WHITE = [240, 238, 232], FRAMES = 8;
// A round window in its side: discs that stand upright, each a little further out than the last.
const disc = (u, w, r) => [[w - r, u - r * .42, u + r * .42, .2], [w - r * .42, u - r, u + r, .2], [w + r * .42, u - r, u + r, .2], [w + r, u - r * .42, u + r * .42, .2]];
const porthole = (u, v, w, r) => [{fin: disc(u, w, r), v, both: true, ink: 'steel'}, {fin: disc(u, w, r * .68), v: v + .22, both: true, ink: 'glass'}];
// Its fire, as it is in frame n: a long flame that shoots out, falls back and sways, three small ones that lick round it, two sparks that fly off, and a lamp on its fin that blinks.
const {sin, PI} = Math, lick = (n, times, from) => sin((n * times / FRAMES + from) * 2 * PI);  // the last frame goes over into the first
function flame(n) {
  const back = -6.7, long = 6.9 + 1.4 * lick(n, 3, 0) + .5 * lick(n, 1, .3), fat = 1.4 + .18 * lick(n, 3, .45), sway = .4 * lick(n, 2, .1);
  const small = (v, w, from, both) => { const far = 2.7 + 1.4 * lick(n, 3, from); return {tube: [[back - far, .06, .06, w * 1.6], [back - far * .5, .42, .42, w * 1.25], [back, .5, .5, w]], v, both, ink: ['ember', 'fire']}; };
  const spark = (from, v, w) => { const t = (n / FRAMES + from) % 1, r = .3 - .16 * t, box = [back - 4.4 - 4.4 * t, v * (1 + t), w * (1 + t)].map(at => [at - r, at + r]); return {box, ink: t < .4 ? 'fire' : 'ember'}; };
  return [
    {tube: [[back - long, .08, .08, sway * 1.6], [back - long * .72, fat * .52, fat * .52, sway], [back - long * .42, fat * .95, fat * .95, sway * .4], [back - long * .12, fat * 1.06, fat * 1.06, 0], [back, 1, 1, 0]], ink: ['ember', 'fire', 'core', 'core']},
    small(.95, -.35, .3, true), small(0, .95, .7), spark(0, 1.5, .5), spark(.5, -1.4, .9),
    ...n < FRAMES / 2 ? [{box: [[-8.5, -7.7], [-.35, .35], [5.3, 6]], ink: 'tail'}] : [],
  ];
}

export default {
  called: 'rocket',
  ink: {
    white: WHITE, red: [214, 60, 48], deep: [160, 38, 42], glass: [96, 190, 232], bell: [62, 64, 80], core: [255, 240, 176, 1], fire: [255, 178, 62, 1], ember: [240, 98, 44, 1],
    skin: [96, 190, 232], cap: WHITE, scarf: [246, 200, 92], wood: [70, 74, 92],  // a blue visor, a white helmet, a yellow scarf all the same, and a panel of steel
  },
  parts: [
    {tube: [[-5.8, 1.35, 1.35, 0], [-4.6, 1.95, 1.95, 0], [-4, 2.18, 2.18, 0], [-2.4, 2.6, 2.6, 0], [-.4, 2.8, 2.8, 0], [1.8, 2.7, 2.7, 0], [3.6, 2.3, 2.3, 0], [4.1, 2.12, 2.12, 0], [5.8, 1.35, 1.35, 0], [7.4, .5, .5, 0], [8, .16, .16, 0]],
      ink: ['white', 'red', 'white', 'white', 'white', 'white', 'deep', 'red', 'red', 'red']},
    {tube: [[8, .2, .2, 0], [9.2, .1, .1, 0]], ink: 'steel'},
    ...porthole(2.2, 2.45, .3, 1.05),
    ...porthole(-3, 2.3, .3, .7),
    // Its fins: one on top, and one down to each side
    {fin: [[1.5, -5.6, -2.6, .7], [3, -6.6, -3.8, .6], [4.6, -7.8, -5.4, .46], [5.5, -8.5, -6.9, .3]], ink: ['red', 'red', 'deep']},
    {wing: [[1.4, -5.6, -2.4, -.8, .7], [3, -6.6, -3.6, -1.9, .6], [4.7, -7.8, -5.3, -3.1, .46], [5.7, -8.5, -6.8, -3.8, .3]], both: true, ink: ['red', 'red', 'deep']},
    {box: [[-8.1, -7.5], [5.5, 5.8], [-3.9, -3.6]], ink: 'starboard'},
    {box: [[-8.1, -7.5], [-5.8, -5.5], [-3.9, -3.6]], ink: 'port'},
    {tube: [[-6.8, 1.5, 1.5, 0], [-6.4, 1.3, 1.3, 0], [-5.6, .9, .9, 0]], ink: 'bell'},
  ],
  propellers: [], frames: Array.from({length: FRAMES}, (_, n) => flame(n)),
};
