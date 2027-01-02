// A dwarven town round an underground lake. Most cities stand on islands in it, and now and then one hangs from the ceiling.
import sprites from './sprites.js';  // first, so that the files below find them
import air from './air.js';
import city from './city.js';
import {aloft, land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import train from './train.js';

export default {
  key: 'upwell', name: 'The Upwell',
  picture: ['rrrrrrrrr', 'rr rrr rr', 'r   r   r', '    w    ', '   bbb   ', '  bbybb  ', ' rryyyrr ', 'twttyttwt', 'ttwtttwtt'],
  ink: {r: '#1d4f47', b: '#cb9637', y: '#ffd76a', t: '#187767', w: '#63ecd0'},
  sprites, towns, land, paint, map, train, city, looks, air, plane,
  kinds: {lake: {often: 4}, hang: {often: 1, towns: aloft}},
};
