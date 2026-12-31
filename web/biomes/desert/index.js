// A caravan desert: dunes, red mesas, a green river in a canyon, and towns of mud brick with turquoise domes and wind towers.
import sprites from './sprites.js';  // first, so that the files below find them
import meadow from '../meadow/index.js';
import {land, paint, towns} from './land.js';
import map from './map.js';
import city from './city.js';
import looks from './looks.js';
import train from './train.js';
import plane from './plane.js';
import air from './air.js';

export default {
  ...meadow, key: 'desert', name: 'Desert',
  picture: ['         ', '      yy ', ' p    yy ', ' pp      ', ' p    s  ', ' p   sss ', 'sp  sssss', 'ssssssddd', 'sssdddddd'],
  ink: {y: '#f8b23c', p: '#6a9139', s: '#ce9756', d: '#8a573c'},
  sprites, towns, land, paint, map, train, city, looks, air, plane,
};
