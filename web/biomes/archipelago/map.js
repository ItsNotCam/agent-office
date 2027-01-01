// What moves and shines on the map of the islands: boats, whales, dolphins and gulls, buggies on the sand, the lighthouse and the volcano.
import {BOATS, sailors} from '../../boats.js';
import {some} from '../../some.js';
import {facing} from '../../voxel.js';
import meadow from '../meadow/map.js';
import {creatures} from './alive.js';
import {tall} from './reach.js';
import {KIT} from './train.js';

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

function moving(s, land, unseen) {
  const {W, H, tile, at, edge, peaks, ferries, sails, glints} = land, boats = sailors(s, land, unseen), routes = [...ferries, ...sails].flatMap(way => way.filter((_, n) => n % 10 === 0));
  // Whales keep off the boats and off all that stands in the sea.
  const calm = glints.filter(([x, y]) => edge(...at(x, y)) > .9 && !routes.some(([a, b]) => Math.hypot(a - x, b - y) < 2.5) && !peaks.some(p => Math.hypot(p.x - x, p.y - y) < p.wide / 22 + 2)).slice(0, 7);
  const [a, b] = tile(0, H * .4), [c] = tile(W, H * .4), life = creatures(calm, [a, b, c - a], 120);
  return () => unseen() ? boats() : [...boats(), ...life(s.clock)];
}
export default {
  ...some(meadow, 'walkers peak'), autos, afloat: BOATS, moving, tall, trains: () => KIT,
  lights: ({light, smoke}) => [...light ? [{x: light.x - .9, y: light.y + .1, z: 108, r: 40}] : [], ...smoke ? [{x: smoke.x, y: smoke.y, z: smoke.high * 1.28, r: 30}] : []],
};
