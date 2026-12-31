// The place you zoom into: towers of old tin for all kinds but a shelter, whose rooms are in burrow.js. Which kind has what is in places.js.
import meadow from '../meadow/city.js';
import {gangway, ground} from './yard.js';

const ALL = ['wastetin', 'wastecrate', 'wastecoach', 'wasteruin', 'wastedrum'];
export default {
  ...meadow, many: ALL, one: ALL, low: ['ws-house02-on', 'ws-house12-on', 'ws-house22-on', 'ws-house32-on', 'ws-house42-on', 'ws-house01-on'], center: 'wastepower', ground: ground('settlement'), link: gangway,
};
