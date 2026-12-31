// The light over the moon. There's no air that could turn it red or blue: the sun is white until it's gone, and then only the Earth shines, faint and cool.
import meadow from '../meadow/air.js';

const NIGHT = [.17, .19, .27], hues = [NIGHT, [.36, .35, .43], [.72, .69, .72], [.93, .9, .88], [1, 1, 1]];

export default {...meadow, hues: {dusk: hues, dawn: hues}, clouds: false};
