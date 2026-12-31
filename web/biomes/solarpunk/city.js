// The city you zoom into.
import meadow from '../meadow/city.js';

export default {
  ...meadow, many: ['frame', 'terrace', 'lattice', 'villa'], one: ['spire', 'tiers', 'terrace', 'crystal', 'villa', 'frame', 'lattice', 'petal'],
  low: ['sol-rotunda', 'sol-villa', 'sol-row', 'sol-glass', 'sol-market', 'sol-orchard'], center: 'glade',
};
