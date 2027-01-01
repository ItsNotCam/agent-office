// The settlement you zoom into: towers that the chats have patched up, on the streets of the old city, and the ruins of the rest of it all round them. What's round the towers is in yard.js.
import {some} from '../../some.js';
import meadow from '../meadow/city.js';
import {kinds, NAMES} from './kinds.js';
import {gangway, ground} from './yard.js';

const ALL = ['ogbrick', 'ogpanel', 'ogstone', 'ogladder', 'ogplaster', 'ogpatch'].flatMap(name => [name, `${name}l`, `${name}r`]);  // each as the streets lie, and turned to either side
for (const name of NAMES) kinds[name].city = {ground: ground(name)};
export default {...some(meadow, 'plots'), many: ALL, one: ALL, low: [0, 1, 2, 4, 6, 7].map(n => `og-m-ruin${n}`), center: 'ogpower', ground: ground('mall'), link: gangway};
