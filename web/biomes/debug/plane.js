// A flying cross of pink and dark blocks. See ../meadow/plane.js for how one is put together.
const INK = ['pink', 'plum'];
export default {
  called: 'plane', large: 1, wear: null, solid: null, ink: {pink: [255, 94, 200], plum: [84, 20, 64]},
  parts: [
    {tube: [[-7.5, 1.5, 1.5, 0], [-4.5, 1.6, 1.6, 0], [-1.5, 1.6, 1.6, 0], [1.5, 1.6, 1.6, 0], [4.5, 1.6, 1.6, 0], [7.5, 1.5, 1.5, 0]], ink: ['pink', 'plum', 'pink', 'plum', 'pink']},
    {wing: [[1, -1.5, 1.5, 0, .6], [3, -1.5, 1.5, 0, .6], [5, -1.5, 1.5, 0, .6], [7, -1.5, 1.5, 0, .6]], both: true, ink: ['plum', 'pink', 'plum']},
    {fin: [[1.4, -7.5, -5, .4], [2.6, -7.5, -5, .4], [3.8, -7.5, -5, .4]], ink: ['plum', 'pink']},
  ],
  frames: [], propellers: [],
};
