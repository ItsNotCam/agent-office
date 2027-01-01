// The place you zoom into: towers of old tin for all kinds but a shelter, whose rooms are in burrow.js. Which kind has what is in places.js.
import meadow from '../meadow/city.js';
import {gangway, ground} from './yard.js';
import {some} from '../../some.js';

const ALL = ['wastetin', 'wastecrate', 'wastecoach', 'wasteruin', 'wastedrum'];
export default {
  ...some(meadow, 'plots'), many: ALL, one: ALL, low: [0, 2, 4, 6, 8, 10].map(n => `ws-m-shack${n}-on`), center: 'wastepower', ground: ground('settlement'), link: gangway,
};
