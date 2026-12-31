// The city you zoom into: domes on platforms, joined by tubes. How that's laid out and drawn is in town.js, and what the buildings look like in pixel/luna.py.
import meadow from '../meadow/city.js';
import {bridge, ground} from './town.js';

const MANY = ['lunahab', 'lunacan', 'lunacross', 'lunafoil'];
export default {
  ...meadow, many: MANY, one: ['lunadisk', 'lunaobs', 'lunagarden', 'lunaspire', ...MANY],
  low: ['luna-low-vault', 'luna-low-green', 'luna-low-homes', 'luna-low-lab', 'luna-low-tanks', 'luna-low-power'],
  center: 'lunavault', ground, link: bridge,
};
