// A city at the bottom of the sea: deco towers full of lit windows, joined by tunnels of glass, on what's left of a far older one.
import sprites from './sprites.js';  // first, so that the files below find them
import meadow from '../meadow/index.js';
import air from './air.js';
import city from './city.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import train from './train.js';

export default {
  ...meadow, key: 'atlantis', name: 'Atlantis',
  picture: ['    y    ', '    b  c ', '   ddd   ', '   ddd c ', ' b dyd   ', 'ddddddd  ', 'dydgdydgg', 'ddddddddd', 'sssssssss'],
  ink: {y: '#ffd884', b: '#e2b04e', d: '#3b6a71', c: '#97ead2', g: '#4dbdae', s: '#1f4e4d'},
  sprites, towns, land, paint, map, looks, air, city, train, plane,
};
