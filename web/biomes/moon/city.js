// The city you zoom into, under its dome. How that's laid out and drawn is in town.js, and what the buildings look like in pixel/luna.py.
import meadow from '../meadow/city.js';
import {bridge, ground, plots} from './town.js';

const MANY = ['lunahab', 'lunacan', 'lunacross', 'lunafoil'];
export default {
  ...meadow, many: MANY, one: ['lunadisk', 'lunaobs', 'lunagarden', 'lunaspire', ...MANY],
  low: ['luna-low-vault', 'luna-low-green', 'luna-low-homes', 'luna-low-lab', 'luna-low-tanks', 'luna-low-power'],
  center: 'lunavault', plots, ground, link: bridge,
};
