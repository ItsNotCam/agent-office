// Garden cities of white marble and glass, each under a great dome, in a land that died long ago.
import sprites from './sprites.js';  // first, so that the files below find them
import air from './air.js';
import city from './city.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import train from './train.js';

export default {
  key: 'solarpunk', name: 'Solarpunk',
  picture: ['   sss   ', '  s g s  ', ' s  w  s ', 's  www  s', 's gwowg s', 's gwwwgps', 'cgggbbggc', 'ccccccccc', 'aaaaaaaaa'],
  ink: {s: '#9fc6cf', w: '#faf9f7', o: '#ecc04f', g: '#4a9a48', p: '#ea6cab', b: '#4cc6b6', c: '#8e8c8f', a: '#5b534d'},
  sprites, towns, land, paint, map, train, city, looks, air, plane,
};
