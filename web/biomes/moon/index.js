// The moon: bare dust with craters, black sky, and every city under a bubble of glass.
import sprites from './sprites.js';  // first, so that the files below find them
import air from './air.js';
import city from './city.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import train from './train.js';

export default {
  key: 'moon', name: 'Moon',
  picture: ['   www   ', ' ww   ww ', ' w  o  w ', 'w  oo g w', 'w woo g w', 'w wwo ggw', 'sssssssss', 'dddkdddsd', 'ddkkkddds'],
  ink: {w: '#9cc8dc', o: '#e07a34', g: '#478244', s: '#c0bec8', d: '#8b899a', k: '#383548'},
  sprites, towns, land, paint, map, train, city, looks, air, plane,
};
