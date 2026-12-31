// What stands and moves on the map: the glass and the walls of the domes.
import * as meadow from '../meadow/map.js';
import {WALL, domes, glass, wall} from './domes.js';

const AHEAD = 1.4142136;
// A dome is in pieces, as trains pass before its wall and behind it: stretches of the wall, each as near as it stands, and the glass over all that's inside.
function still(land, figure, cities) {
  const out = [], name = d => cities.find(c => Math.hypot(c.x - d.x, c.y - d.y) < .5)?.key ?? null;
  for (const d of domes(land)) {
    const town = d.center ? undefined : `town:${name(d)}`, near = d.x + d.y;
    for (let k = 0; k < 16; k++) {
      const from = -Math.PI / 4 + k / 16 * Math.PI, w = wall(d, from, from + Math.PI / 16, land.high), x = w.x, y = w.y;
      out.push({...figure(w, x, y, w.z, x + y), town});
    }
    out.push({...figure(glass(d), d.x, d.y, d.level + WALL, near + d.R * AHEAD - .05), town});
  }
  return out;
}

export default {...meadow.default, still, autos: []};
