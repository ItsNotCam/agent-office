// A solar glider: a slim white pod on a long tail, thin wings full of cells for the sun between gold ribs, and two small electric propellers. See ../meadow/plane.js for how it's made.
const RIBS = [1.1, 2.5, 3.9, 5.2, 6.4], up = v => .9 + v * .075, front = v => 1.9 - v * .13, back = v => -.75 + v * .045;  // where the wing is that far out: a bit higher towards its tips
export default {
  called: 'solar glider',
  ink: {marble: [244, 243, 238], shade: [206, 211, 216], gold: [226, 176, 74], cell: [44, 84, 140], glint: [84, 136, 190], leaf: [96, 168, 92], cap: [82, 128, 92], scarf: [234, 128, 164], pane: [156, 208, 214], wood: [196, 152, 102]},
  parts: [
    {tube: [[-9, .2, .28, 1.1], [-6, .42, .5, .9], [-3.6, .85, .95, .45], [-1.6, 1.42, 1.45, 0], [1.6, 1.5, 1.5, -.1], [4.6, 1.25, 1.2, -.2], [6.8, .75, .75, -.3], [8.2, .15, .15, -.35]], ink: ['marble', 'marble', 'marble', 'marble', 'marble', 'marble', 'gold'], stripe: 'gold'},
    {wing: [0, 1.1, 3.2, 5.4, 6.8, 7.45].map(v => [v, v > 7 ? .3 : back(v), v > 7 ? .8 : front(v), up(v), .3]), both: true, ink: ['marble', 'marble', 'marble', 'marble', 'gold']},
    // The cells lie on top, one field between each two ribs
    ...RIBS.slice(1).map((v, n) => ({wing: [RIBS[n] + .14, v - .14].map(v => [v, back(v) + .2, front(v) - .45, up(v) + .2, .16]), both: true, ink: n % 2 ? 'cell' : 'glint'})),
    ...RIBS.map(v => ({wing: [v - .12, v + .12].map(v => [v, back(v), front(v), up(v) + .22, .2]), both: true, ink: 'gold'})),
    {box: [[.2, .7], [7.2, 7.5], [1.25, 1.65]], ink: 'starboard'},
    {box: [[.2, .7], [-7.5, -7.2], [1.25, 1.65]], ink: 'port'},
    // The tail, with its small wing on top
    {fin: [[1.1, -9.1, -6.9, .3], [3, -9.4, -7.8, .24], [4.1, -9.5, -8.1, .2]], ink: ['marble', 'gold']},
    {wing: [[0, -9.6, -8, 4.1, .26], [2, -9.5, -8.3, 4.1, .24], [2.7, -9.3, -8.6, 4.1, .22]], both: true, ink: ['marble', 'gold']},
    {box: [[-9.7, -9.4], [-.15, .15], [3.2, 3.6]], ink: 'tail'},
    // The motors, one on each wing, and the one wheel under the pod
    {tube: [[-.6, .12, .12, 1.12], [.6, .36, .36, 1.12], [2.5, .4, .4, 1.12], [2.9, .3, .3, 1.12]], v: 3.2, both: true, ink: ['marble', 'marble', 'gold']},
    {box: [[-.4, .9], [-.22, .22], [-2.2, -1.3]], ink: 'tire'},
  ],
  propellers: [-3.2, 3.2].map(v => ({at: [3.05, v, 1.12], blades: 2, blade: [[.2, .1, .08], [1, .18, .07], [1.9, .06, .04]], ink: ['shade', 'gold']})),
};
