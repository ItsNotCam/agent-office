// The lighthouse, the volcano's smoke, and what sails between the islands.
import {BOATS, lighthouse, sailors} from '../../boats.js';
import {rng} from '../../ground.js';
import {volcano} from '../../isles.js';
import {GREEN} from '../../mountain.js';
import {facing} from '../../voxel.js';
import meadow from '../meadow/map.js';
import {some} from '../../some.js';

// Beach buggies, open all round under a striped canvas, in place of cars.
const DARK = [38, 38, 50], CANVAS = [240, 234, 222], WOOD = [150, 98, 62];
const buggy = body => facing([9, 5, 6], (u, v, z) => {
  const side = Math.abs(v) > 1.4;
  if (z === 0) return Math.abs(u) > 2 && Math.abs(u) < 4 ? DARK : null;
  if (z === 1) return Math.abs(u) > 3.9 && Math.abs(v) > 1 ? u > 0 ? [255, 236, 180, 1] : [230, 80, 64, 1] : body;
  if (z === 2) return Math.abs(u) < 1.5 ? WOOD : u > 2.5 ? body : null;
  if (z < 4) return side && Math.abs(Math.abs(u) - 3) < .6 ? CANVAS : null;
  return Math.abs(u) > 4 ? null : (Math.floor(u + 40) % 3 ? body : CANVAS);
});
const autos = [[196, 84, 70], [86, 164, 190], [82, 150, 140], [232, 176, 76], [224, 122, 150]].map(buggy);

export default {
  ...some(meadow, 'trains walkers'), autos, peak: GREEN, afloat: BOATS,
  still({high, light, smoke}, figure) {
    const out = [];
    if (light) out.push(Object.assign(figure(lighthouse(), light.x, light.y, high(light.x, light.y), light.x + light.y), {stays: true}));  // snow can lie on it
    if (smoke) { const img = volcano(rng(smoke.seed), smoke.wide, smoke.high, 1, true); out.push(figure({img, ax: img.width / 2, ay: img.height - 16}, smoke.x, smoke.y, 0, smoke.x + smoke.y)); }
    return out;
  },
  tall: ({light}) => light ? [{x: light.x, y: light.y, r: .6, tall: 3}] : [],
  lights: ({high, light, smoke}) => [...light ? [{x: light.x, y: light.y, z: high(light.x, light.y), r: 40}] : [], ...smoke ? [{x: smoke.x, y: smoke.y, z: smoke.high * 2 + 6, r: 26}] : []],
  moving: (s, land, unseen) => land.ferries ? sailors(s, land, unseen) : () => [],
};
