// What flies over the wasteland: an old holiday camper that somebody gave wings of tin, two propellers and a tail made of a road sign. A suitcase and a spare wheel are strapped to its roof.
// What its parts mean is told in ../meadow/plane.js.
export default {
  called: 'flying camper',
  ink: {shell: [240, 226, 190], band: [51, 163, 154], tin: [150, 162, 166], patch: [176, 98, 58], sign: [228, 162, 38], case: [150, 84, 60], strap: [226, 200, 150], pale: [120, 180, 196]},
  parts: [
    {tube: [[-6.4, .9, 1, .1], [-5.6, 1.7, 1.8, .1], [-4, 2.1, 2.2, .1], [2.6, 2.1, 2.2, .1], [4.6, 1.8, 1.9, 0], [6, 1.1, 1.2, -.1], [6.5, .5, .6, -.2]], ink: ['band', 'shell', 'shell', 'shell', 'shell', 'band'], stripe: 'band'},
    // Its windows, with curtains
    ...[-4.4, 1.4].flatMap(u => [{box: [[u, u + 1.7], [1.95, 2.2], [.2, 1.2]], both: true, ink: 'pale'}, {box: [[u, u + .4], [1.98, 2.24], [.2, 1.2]], both: true, ink: 'red'}]),
    {wing: [[1.6, -1.9, 2, .9, .4], [3.6, -1.8, 1.9, 1, .36], [5.4, -1.7, 1.7, 1.1, .3], [7.4, -1.4, 1.3, 1.2, .22]], both: true, ink: ['tin', 'patch', 'tin']},
    {box: [[-.8, .2], [2, 2.3], [-.8, .9]], both: true, ink: 'steel'},
    {tube: [[.4, .3, .3, 1.1], [1.2, .8, .8, 1.1], [2.8, .8, .8, 1.1], [3.3, .4, .4, 1.1]], v: 4.4, both: true, ink: ['steel', 'red', 'steel']},
    {box: [[-1.2, -.4], [7.1, 7.5], [1.05, 1.45]], ink: 'starboard'}, {box: [[-1.2, -.4], [-7.5, -7.1], [1.05, 1.45]], ink: 'port'},
    // The tail: a boom, a square sign on its corner, and two boards
    {tube: [[-9, .3, .3, .9], [-5.8, .6, .6, .5]], ink: 'steel'},
    {fin: [[.9, -8.2, -7.6, .24], [2.4, -9.6, -6.2, .24], [3.9, -8.2, -7.6, .24]], ink: 'sign'},
    {wing: [[.2, -9, -7.2, 1, .24], [3, -8.8, -7.4, 1, .22]], both: true, ink: 'tin'},
    {box: [[-9.4, -9], [-.15, .15], [1, 1.4]], ink: 'tail'},
    // On its roof, behind the pilot
    {box: [[-5.2, -3.2], [-1.1, 1.1], [2.1, 3.1]], ink: 'case'}, {box: [[-4.5, -4.2], [-1.2, 1.2], [2.1, 3.2]], ink: 'strap'},
    // Two wheels and their legs
    {box: [[.6, 1.2], [1.7, 2], [-2.9, -1.4]], both: true, ink: 'steel'}, {box: [[.1, 1.7], [1.6, 2.3], [-4, -2.6]], both: true, ink: 'tire'}, {box: [[-5.4, -4.6], [-.3, .3], [-3.2, -1.6]], ink: 'tire'},
  ],
  frames: [],
  propellers: [-4.4, 4.4].map(v => ({at: [3.5, v, 1.1], blades: 3, blade: [[.3, .16, .12], [1.2, .32, .1], [2.5, .28, .06], [2.9, .12, .04]], ink: ['wood', 'wood', 'yellow']})),
};
