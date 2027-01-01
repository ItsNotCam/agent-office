// Meadows, woods and fields, with a river through them. It was the first, and what the others say nothing else about they have from here.
import air from './air.js';
import city from './city.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import train from './train.js';

export default {
  key: 'meadow', name: 'Meadow',
  picture: ['         ', '  ggg    ', ' ggggg   ', ' ggggd   ', '  gdd  y ', '   t  yyy', '   t   y ', 'ggggggggg', 'ddddddddd'],
  ink: {g: '#74a850', d: '#3d7a40', t: '#8a5a3c', y: '#f2b63c'},
  ground: true,  // there's land under its cities
  kinds: null,  // its cities are all of one kind
  towns, land, paint, map, train, city, looks, air, plane,
};
