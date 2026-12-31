// A space station: every city is a wheel that floats before a nebula, and capsules on a cable go from one to the next.
import sprites from './sprites.js';  // first, so that the files below find them
import air from './air.js';
import city from './city.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import train from './train.js';

export default {
  key: 'station', name: 'Space station',
  picture: ['nnnnnnnpp', 'nnnntnnnp', 'nnwwtwwnn', 'nwnnttnwn', 'wnnkkknnw', 'nwnnknnwo', 'nywwwwyrn', 'nnyyyyrnn', 'ppnnnnnnn'],
  ink: {n: '#1d1a48', p: '#6b3560', w: '#efe3cf', t: '#4fa6a2', k: '#6a6c80', y: '#ffc861', o: '#e8743b', r: '#c9b7b0'},
  ground: false, sprites, towns, land, paint, map, train, city, looks, air, plane,
};
