// The overgrown city: one great city, long emptied and taken back by the forest. Those who are left live in patched-up houses round what they made their own: a walled zone, a mall, an old campus, a
// hospital or a flooded hotel, and a badly run down train goes between them over the roofs.
import sprites from './sprites.js';  // first, so that the files below find them
import air from './air.js';
import city from './city.js';
import {kinds} from './kinds.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import train from './ride.js';

export default {
  key: 'overgrowth', name: 'Overgrowth',
  picture: ['    c    ', ' g  cc   ', ' cg cc g ', ' ccgccgg ', ' cycccgc ', 'gccccycgg', 'ggcyccggg', 'ggggggggg', 'bbbbbbbbb'],
  ink: {g: '#4d6b2e', c: '#878678', y: '#ffd571', b: '#33605c'},
  sprites, towns, land, paint, map, train, air, city, looks, kinds, plane,
};
