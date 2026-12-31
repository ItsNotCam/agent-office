// What stands and moves on the map of the wasteland, besides its places: caravans on the road, and those who live out there.
import meadow from '../meadow/map.js';
import {KITS} from './caravan.js';

export default {
  ...meadow, autos: [], afloat: [], carved: [], walkers: 'ws-folk', glow: '255,196,110', trains: type => KITS[type] ?? KITS.default,
};
