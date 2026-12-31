// What flies over the desert: a blimp of sand-coloured canvas with a turquoise band, a teak gondola slung under it, and an engine on each side.
// What its parts mean is told in ../meadow/plane.js. The gondola comes first, as that's what the cockpit is cut out of.
export default {
  called: 'blimp',
  ink: {sand: [234, 204, 150], teal: [40, 150, 146], rust: [182, 88, 58], teak: [128, 82, 52]},
  parts: [
    {tube: [[-4.2, .5, .6, -5], [-2.9, 1.4, 1.35, -5.1], [-.9, 1.65, 1.5, -5.1], [1.5, 1.55, 1.45, -5.1], [3.2, .7, .8, -4.9]], ink: 'teak', stripe: 'sand'},
    // The envelope, blunt in front and drawn out behind
    {tube: [[-9.8, .25, .25, 3], [-8.4, 1.3, 1.3, 3], [-5.6, 2.7, 2.7, 3], [-2, 3.65, 3.65, 3], [2, 3.85, 3.85, 3], [5.6, 3.5, 3.45, 3], [8.1, 2.45, 2.45, 3], [9.4, 1.15, 1.15, 3], [9.9, .25, .25, 3]],
      ink: ['sand', 'sand', 'sand', 'sand', 'sand', 'sand', 'sand', 'rust'], stripe: 'teal'},
    // Four tail fins, and the mast and struts that the gondola hangs by: all behind the pilot, who sees past none of them
    {fin: [[4.6, -9.6, -5.4, .25], [6, -9.9, -6.4, .22], [6.95, -9.9, -7.6, .18]], ink: ['rust', 'teal']},
    {fin: [[-1.2, -9.9, -7.6, .18], [-.1, -9.9, -6.4, .22], [1.4, -9.6, -5.4, .25]], ink: ['teal', 'rust']},
    {wing: [[1.4, -9.6, -5.4, 3, .25], [3.2, -9.9, -6.4, 3, .22], [4.8, -9.9, -7.8, 3, .18]], both: true, ink: ['rust', 'teal']},
    {box: [[-3.9, -3.2], [-.35, .35], [-4.4, -.2]], ink: 'teak'},
    {box: [[-3.1, -2.8], [1.35, 1.65], [-4.4, -.2]], both: true, ink: 'dark'},
    // The engines
    {box: [[-2.1, -1.6], [1.4, 2.9], [-5, -4.6]], both: true, ink: 'dark'},
    {tube: [[-3.4, .3, .3, -4.8], [-2.7, .7, .7, -4.8], [-1.2, .7, .7, -4.8], [-.5, .3, .3, -4.8]], v: 3.1, both: true, ink: ['steel', 'teal', 'steel']},
    {box: [[.2, .9], [3.75, 4.15], [2.75, 3.25]], ink: 'starboard'},
    {box: [[.2, .9], [-4.15, -3.75], [2.75, 3.25]], ink: 'port'},
    {box: [[-9.95, -9.55], [-.15, .15], [2.85, 3.35]], ink: 'tail'},
  ],
  frames: [], propellers: [-3.1, 3.1].map(v => ({at: [-3.7, v, -4.8], blades: 2, blade: [[.3, .14, .1], [1.1, .3, .08], [1.9, .14, .05]], ink: 'wood'})),
};
