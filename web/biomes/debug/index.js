// A flat grey world with a pink checkered cube wherever a biome is to say what's there. It isn't in the menu. What a biome leaves out comes from here, field by field, so a gap is seen at once.
// To look at it by itself: python3 -B tests/shots.py web OUT --biome debug
import air from './air.js';
import city from './city.js';
import {land, paint, towns} from './land.js';
import looks from './looks.js';
import map from './map.js';
import plane from './plane.js';
import train from './train.js';

const row = k => Array.from({length: 9}, (_, n) => (Math.floor(n / 3) + Math.floor(k / 3)) % 2 ? 'd' : 'p').join('');
export default {
  key: 'debug', name: 'Debug', hidden: true,
  picture: Array.from({length: 9}, (_, k) => row(k)), ink: {p: '#ff5ec8', d: '#541440'},
  ground: true,  // there's land under its cities
  kinds: null,  // its cities are all of one kind
  towns, land, paint, map, train, city, looks, air, plane,
};
