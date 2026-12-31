// The lighthouse, the volcano's smoke, and what sails between the islands.
import {BOATS, lighthouse, sailors} from '../../boats.js';
import {rng} from '../../ground.js';
import {volcano} from '../../isles.js';
import {GREEN} from '../../mountain.js';
import meadow from '../meadow/map.js';

export default {
  ...meadow, peak: GREEN, afloat: BOATS,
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
