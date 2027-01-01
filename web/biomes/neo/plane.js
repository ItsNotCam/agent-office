// Neo Archipelago's plane: a white seaplane on two floats, with coral trim and turquoise wing tips. How one is put together is told in ../meadow/plane.js; seaplane.js has it for the ride.
import {body, frame} from './seaplane.js';

export default {
  called: 'seaplane', solid: {body, frame},
  ink: {white: [244, 240, 230], coral: [232, 112, 92], sea: [54, 164, 160]},
  parts: [
    {tube: [[-7.8, .3, .4, .9], [-5, .85, .95, .55], [-2.2, 1.5, 1.6, .1], [1.4, 1.7, 1.8, 0], [4.4, 1.6, 1.65, 0], [6.5, 1.3, 1.35, 0], [7, .95, 1, 0]], ink: ['white', 'white', 'white', 'white', 'sea', 'dark'], stripe: 'coral'},
    {tube: [[7, .8, .8, 0], [7.6, .6, .6, 0], [8.1, .1, .1, 0]], ink: 'coral'},
    {wing: [[.9, -1.9, 2.8, -.95, .5], [3, -1.8, 2.7, -.8, .42], [5.4, -1.5, 2.3, -.62, .34], [6.8, -1.1, 1.9, -.5, .26], [7.4, -.4, 1.3, -.44, .18]], both: true, ink: ['white', 'white', 'sea', 'coral']},
    {box: [[.2, .9], [7.15, 7.65], [-.66, -.2]], ink: 'starboard'},
    {box: [[.2, .9], [-7.65, -7.15], [-.66, -.2]], ink: 'port'},
    {wing: [[.2, -8, -5.8, 1, .28], [2.2, -7.9, -6.3, 1, .28], [3, -7.6, -6.8, 1, .28]], both: true, ink: ['white', 'sea']},
    {fin: [[1, -8, -5.2, .26], [2.8, -8.4, -6.3, .22], [4.3, -8.4, -7.1, .18]], ink: ['white', 'coral']},
    {box: [[-8.7, -8.3], [-.15, .15], [1.3, 1.7]], ink: 'tail'},
    // Its floats, each on two struts
    {box: [[-1.6, -1.1], [2.54, 2.86], [-3.8, -.9]], both: true, ink: 'steel'},
    {box: [[2.1, 2.6], [2.54, 2.86], [-3.8, -.9]], both: true, ink: 'steel'},
    {tube: [[-6, .15, .2, -3.9], [-4, .6, .6, -4.1], [-.5, .85, .85, -4.3], [3, .8, .8, -4.3], [5.4, .55, .6, -4.1], [6.6, .1, .15, -3.7]], v: 2.7, both: true, ink: ['white', 'white', 'white', 'coral', 'coral']},
  ],
  frames: [0, 1, 2, 3].map(n => [0, 1, 2].map(k => { const v = Math.sin(k * 1.4 - n * Math.PI / 2) * (.12 + k * .1); return {box: [[-9.3 - k, -8.6 - k], [v - .14, v + .14], [.8 - k * .1, 1.2 - k * .1]], ink: k % 2 ? 'yellow' : 'coral'}; })), propellers: [{at: [7.45, 0, 0], blades: 3, blade: [[.4, .16, .12], [1.4, .32, .1], [2.8, .3, .06], [3.4, .14, .04]], ink: ['dark', 'dark', 'yellow']}],
};
