// Open sea, with an island under every city: the archipelago built anew, with towns of five kinds, a teak tram on trestles, and much more in the sea.
import sprites from './sprites.js';  // first, so that the files below find them
import air from '../archipelago/air.js';  // the same mist, rain and hurricane
import city from './city.js';
import {kinds} from './kinds.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import train from './ride.js';

export default {
  key: 'neo', name: 'Neo Archipelago',
  picture: ['    l    ', '   rlk   ', '   rlk   ', '  rrrkk  ', '  grrkd  ', ' ggggddd ', ' sggggds ', 'bsssssssb', 'wbbwwbbww'],
  ink: {g: '#74a850', d: '#3d7a40', l: '#ff8a3c', r: '#8a7468', k: '#54464a', s: '#e2c98a', b: '#3f8fd8', w: '#a5d8ee'},
  sprites, towns, land, paint, map, train, city, looks, kinds, air, plane,
};
