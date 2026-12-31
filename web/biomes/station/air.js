import meadow from '../meadow/air.js';
const NIGHT = [.3, .3, .46], hues = [NIGHT, [.46, .44, .6], [.72, .68, .8], [.92, .89, .94], [1, 1, 1]];
export default {...meadow, hues: {dusk: hues, dawn: hues}, clouds: false};
