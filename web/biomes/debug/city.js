// Pink blocks for buildings and pink streets on a grey floor. Whatever stands about in a city is a small cube.
import {floorsOver, streets} from '../../streets.js';
import meadow from '../meadow/city.js';

const props = new Proxy({}, {has: () => true, get: (_, name) => String(name).startsWith('debug') ? name : 'debug-cube'});  // by whatever name
export default {
  many: ['debug'], one: ['debug'], low: Array(6).fill('debug-low'), center: 'debugdc',
  plots: meadow.plots,  // where buildings stand is no matter of looks
  ground: streets({
    tiles: {road: 'debug-street', zebra: 'debug-street', pave: 'debug-floor', grass: 'debug-floor', dirt: 'debug-floor', water: 'debug-street', bank: 'debug-street'},
    props, low: Array(6).fill('debug-low'), vehicles: null, walkers: 'debug-walker', trees: 'debug-tree', lamps: 'debug-lamp', stops: null, signals: null, metro: null,
  }),
  building: null,
  link: (s, plan, span) => floorsOver(s, plan, {...span, style: 'debug'}),
};
