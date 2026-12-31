// Open sea, with an island under every city.
import air from './air.js';
import city from './city.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from '../meadow/plane.js';
import train from './train.js';

export default {
  key: 'archipelago', name: 'Archipelago',
  picture: ['  gg gg  ', ' gggggdg ', ' g gtg d ', '   gt  d ', '    t    ', '    tt   ', '  sssss  ', 'bsssssssb', 'wbbwwbbww'],
  ink: {g: '#74a850', d: '#3d7a40', t: '#8a5a3c', s: '#e2c98a', b: '#3f8fd8', w: '#a5d8ee'},
  towns, land, paint, map, train, city, looks, air, plane,
};
