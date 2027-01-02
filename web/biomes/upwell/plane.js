// A small dwarven airship: a fat copper balloon ribbed with brass, a wooden boat with an open cockpit under its nose, and a fan at the back.
export default {
  called: 'airship', large: 1.15, wear: null, solid: null,
  ink: {red: [169, 95, 58], cream: [236, 194, 90], steel: [203, 150, 55], dark: [72, 48, 26], scarf: [59, 181, 166], copper: [205, 136, 87]},
  parts: [
    {tube: [[-7, .5, .6, -2.4], [-5, 1.5, 1.3, -2.6], [-2, 2.1, 1.7, -2.7], [2, 2.1, 1.7, -2.7], [5, 1.4, 1.3, -2.5], [7, .3, .4, -2]], ink: ['dark', 'dark', 'dark', 'dark', 'steel'], stripe: 'cream'},
    {tube: [[-9, .4, .4, 3.6], [-7.6, 1.6, 1.5, 3.6], [-7.2, 1.7, 1.6, 3.6], [-3.6, 2.9, 2.6, 3.7], [-3.1, 3, 2.7, 3.7], [1.6, 3, 2.7, 3.7], [2.1, 2.9, 2.6, 3.7], [6, 1.9, 1.8, 3.6], [6.4, 1.7, 1.6, 3.6], [8.6, .3, .3, 3.6]], ink: ['cream', 'red', 'cream', 'red', 'cream', 'red', 'cream', 'red', 'cream']},
    {fin: [[3.8, -9.4, -6.4, .3], [6.6, -9.8, -7.8, .3]], ink: ['cream']},
    {wing: [[1.2, -9.2, -6.6, 3.6, .3], [5, -9.6, -7.9, 3.6, .3]], both: true, ink: ['cream']},
    {box: [[-4.4, -4], [1.3, 1.7], [-1.6, 1.8]], both: true, ink: 'steel'},
    {box: [[3, 3.4], [1.1, 1.5], [-1.6, 1.8]], both: true, ink: 'steel'},
    {box: [[6.6, 7.4], [-.4, .4], [-3.4, -2.6]], ink: 'yellow'},
  ],
  frames: [],
  propellers: [{at: [-7.6, 0, -2.4], blades: 4, blade: [[.3, .2, .12], [1, .4, .1], [2, .4, .06]], ink: ['steel', 'cream']}],
};
